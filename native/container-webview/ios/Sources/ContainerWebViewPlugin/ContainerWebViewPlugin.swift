import Capacitor
import WebKit

@objc(ContainerWebViewPlugin)
public class ContainerWebViewPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "ContainerWebViewPlugin"
    public let jsName = "ContainerWebView"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "open", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "hide", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "clear", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "close", returnType: CAPPluginReturnPromise),
    ]

    private var views: [String: WKWebView] = [:]

    @objc func open(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            guard let containerId = call.getString("containerId"),
                  let rawId = call.getString("dataStoreId"),
                  let uuid = UUID(uuidString: rawId),
                  let urlString = call.getString("url"),
                  let url = URL(string: urlString) else {
                call.reject("containerId, dataStoreId, and url are required")
                return
            }
            let webView: WKWebView
            if let existing = self.views[containerId] {
                webView = existing
            } else {
                let config = WKWebViewConfiguration()
                if call.getBool("privateMode") == true {
                    config.websiteDataStore = .nonPersistent()
                } else if #available(iOS 17.0, *) {
                    config.websiteDataStore = WKWebsiteDataStore(forIdentifier: uuid)
                } else {
                    call.reject("iOS 17 or newer is required so each container gets its own data store")
                    return
                }
                config.defaultWebpagePreferences.allowsContentJavaScript = true
                let created = WKWebView(frame: .zero, configuration: config)
                created.customUserAgent = call.getString("userAgent")
                self.bridge?.webView?.superview?.addSubview(created)
                self.views[containerId] = created
                webView = created
            }
            let x = CGFloat(call.getFloat("x") ?? 0)
            let y = CGFloat(call.getFloat("y") ?? 0)
            let width = max(CGFloat(call.getFloat("width") ?? 1), 1)
            let height = max(CGFloat(call.getFloat("height") ?? 1), 1)
            webView.frame = CGRect(x: x, y: y, width: width, height: height)
            webView.isHidden = false
            if call.getBool("desktop") == true {
                webView.customUserAgent = call.getString("userAgent")
            }
            if webView.url?.absoluteString != url.absoluteString {
                webView.load(URLRequest(url: url))
            }
            call.resolve(["ok": true, "profile": containerId, "isolated": true])
        }
    }

    @objc func hide(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            self.views.values.forEach { $0.isHidden = true }
            call.resolve()
        }
    }

    @objc func clear(_ call: CAPPluginCall) {
        guard let containerId = call.getString("containerId"),
              let view = views[containerId] else {
            call.resolve()
            return
        }
        let types = WKWebsiteDataStore.allWebsiteDataTypes()
        view.configuration.websiteDataStore.removeData(ofTypes: types, modifiedSince: Date(timeIntervalSince1970: 0)) {
            call.resolve()
        }
    }

    @objc func close(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            guard let containerId = call.getString("containerId") else {
                call.reject("containerId required")
                return
            }
            if let view = self.views.removeValue(forKey: containerId) {
                view.removeFromSuperview()
            }
            call.resolve()
        }
    }
}
