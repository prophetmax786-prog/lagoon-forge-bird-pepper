package app.containerbrowser.plugin

import android.view.ViewGroup
import android.webkit.CookieManager
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.webkit.ProfileStore
import androidx.webkit.WebViewCompat
import androidx.webkit.WebViewFeature
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin
import okhttp3.Credentials
import okhttp3.OkHttpClient
import okhttp3.Request
import java.net.InetSocketAddress
import java.net.Proxy
import java.util.concurrent.TimeUnit

/**
 * One Android System WebView per container, bound to its own WebView profile.
 * Profiles do not share cookies, local storage, IndexedDB, or HTTP auth.
 * setDataDirectorySuffix is process-wide and cannot isolate tabs, so it is not used.
 */
@CapacitorPlugin(name = "ContainerWebView")
class ContainerWebViewPlugin : Plugin() {
    private val views = HashMap<String, WebView>()

    @PluginMethod
    fun open(call: PluginCall) {
        val containerId = call.getString("containerId")
        val url = call.getString("url")
        if (containerId.isNullOrBlank() || url.isNullOrBlank()) {
            call.reject("containerId and url are required")
            return
        }
        if (!WebViewFeature.isFeatureSupported(WebViewFeature.MULTI_PROFILE)) {
            call.reject("Android System WebView is too old for isolated profiles. Update WebView from the Play Store.")
            return
        }
        activity.runOnUiThread {
            try {
                val created = !views.containsKey(containerId)
                val webView = views.getOrPut(containerId) {
                    WebView(context).apply {
                        isVerticalScrollBarEnabled = true
                    }
                }
                if (created) {
                    val parent = bridge.webView.parent as ViewGroup
                    parent.addView(
                        webView,
                        ViewGroup.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT),
                    )
                    WebViewCompat.setProfile(webView, containerId)
                    val settings = webView.settings
                    settings.javaScriptEnabled = true
                    settings.domStorageEnabled = true
                    settings.mixedContentMode = WebSettings.MIXED_CONTENT_COMPATIBILITY_MODE
                    val acceptThirdParty = call.getBoolean("acceptThirdPartyCookies", false) == true
                    ProfileStore.getInstance().getOrCreateProfile(containerId).cookieManager
                        .setAcceptThirdPartyCookies(webView, acceptThirdParty)
                }
                place(webView, call)
                webView.visibility = android.view.View.VISIBLE
                webView.settings.userAgentString = call.getString("userAgent")
                val desktop = call.getBoolean("desktop", false) == true
                webView.settings.useWideViewPort = desktop
                webView.settings.loadWithOverviewMode = desktop
                webView.webViewClient = clientFor(call, containerId)
                if (webView.url != url) webView.loadUrl(url)
                val result = JSObject()
                result.put("ok", true)
                result.put("profile", containerId)
                result.put("isolated", true)
                call.resolve(result)
            } catch (error: Exception) {
                call.reject(error.message ?: "Could not open the container")
            }
        }
    }

    @PluginMethod
    fun hide(call: PluginCall) {
        activity.runOnUiThread {
            views.values.forEach { it.visibility = android.view.View.GONE }
            call.resolve()
        }
    }

    @PluginMethod
    fun clear(call: PluginCall) {
        val containerId = call.getString("containerId") ?: return call.reject("containerId required")
        activity.runOnUiThread {
            val profile = ProfileStore.getInstance().getOrCreateProfile(containerId)
            profile.cookieManager.removeAllCookies(null)
            profile.webStorage.deleteAllData()
            views[containerId]?.clearCache(true)
            call.resolve()
        }
    }

    @PluginMethod
    fun close(call: PluginCall) {
        val containerId = call.getString("containerId") ?: return call.reject("containerId required")
        val privateMode = call.getBoolean("privateMode", false) == true
        activity.runOnUiThread {
            views.remove(containerId)?.let { view ->
                (view.parent as? ViewGroup)?.removeView(view)
                view.destroy()
            }
            if (privateMode) {
                ProfileStore.getInstance().deleteProfile(containerId)
            }
            call.resolve()
        }
    }

    private fun place(webView: WebView, call: PluginCall) {
        val density = context.resources.displayMetrics.density
        val x = ((call.getFloat("x") ?: 0f) * density).toInt()
        val y = ((call.getFloat("y") ?: 0f) * density).toInt()
        val width = ((call.getFloat("width") ?: 0f) * density).toInt().coerceAtLeast(1)
        val height = ((call.getFloat("height") ?: 0f) * density).toInt().coerceAtLeast(1)
        val params = webView.layoutParams as? ViewGroup.MarginLayoutParams
            ?: ViewGroup.MarginLayoutParams(width, height)
        params.width = width
        params.height = height
        params.leftMargin = x
        params.topMargin = y
        webView.layoutParams = params
    }

    private fun clientFor(call: PluginCall, containerId: String): WebViewClient {
        val proxy = call.getObject("proxy")
        if (proxy == null) return WebViewClient()
        val type = proxy.getString("type") ?: "HTTP"
        val host = proxy.getString("host") ?: return WebViewClient()
        val port = proxy.getInteger("port") ?: return WebViewClient()
        val username = proxy.optString("username", "")
        val password = proxy.optString("password", "")
        val javaType = if (type == "SOCKS") Proxy.Type.SOCKS else Proxy.Type.HTTP
        val client = OkHttpClient.Builder()
            .proxy(Proxy(javaType, InetSocketAddress(host, port)))
            .connectTimeout(15, TimeUnit.SECONDS)
            .readTimeout(20, TimeUnit.SECONDS)
            .apply {
                if (username.isNotBlank()) {
                    proxyAuthenticator { _, response ->
                        response.request.newBuilder()
                            .header("Proxy-Authorization", Credentials.basic(username, password))
                            .build()
                    }
                }
            }
            .build()
        val cookies: CookieManager = ProfileStore.getInstance().getOrCreateProfile(containerId).cookieManager
        return object : WebViewClient() {
            override fun shouldInterceptRequest(view: WebView, request: WebResourceRequest): WebResourceResponse? {
                if (request.url.scheme != "http" && request.url.scheme != "https") return null
                return try {
                    val builder = Request.Builder().url(request.url.toString())
                    request.requestHeaders.forEach { (key, value) ->
                        if (!key.equals("Cookie", true)) builder.header(key, value)
                    }
                    cookies.getCookie(request.url.toString())?.let { builder.header("Cookie", it) }
                    val method = request.method.ifBlank { "GET" }
                    val okRequest = builder.method(method, if (method == "GET" || method == "HEAD") null else okhttp3.RequestBody.create(null, ByteArray(0))).build()
                    val response = client.newCall(okRequest).execute()
                    val type = response.header("Content-Type") ?: "text/plain"
                    val mime = type.substringBefore(";").trim()
                    val encoding = type.substringAfter("charset=", "utf-8").substringBefore(";").trim()
                    response.headers("Set-Cookie").forEach { cookies.setCookie(request.url.toString(), it) }
                    cookies.flush()
                    WebResourceResponse(mime, encoding, response.body?.byteStream())
                } catch (_: Exception) {
                    null
                }
            }
        }
    }
}
