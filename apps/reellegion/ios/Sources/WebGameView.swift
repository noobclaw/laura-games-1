import SwiftUI
import WebKit
import StoreKit
import SafariServices

struct WebGameView: UIViewRepresentable {
    let host: GameHost
    func makeUIView(context: Context) -> WKWebView { host.web }
    func updateUIView(_ uiView: WKWebView, context: Context) {}
}

@MainActor
private final class Handler: NSObject, WKScriptMessageHandler {
    weak var owner: GameHost?
    func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage) {
        owner?.handle(message)
    }
}

@MainActor
final class GameHost: NSObject, ObservableObject, WKNavigationDelegate {
    @Published var ready = false
    @Published var failed = false
    let web: WKWebView
    private let server = LocalStaticServer(root: Bundle.main.bundleURL.appendingPathComponent("WebBundle"))
    private lazy var store = StoreKitManager { [weak self] payload in
        self?.web.callAsyncJavaScript(
            "window.dispatchEvent(new CustomEvent('reellegion-iap', {detail: payload}))",
            arguments: ["payload": payload], in: nil, in: .page, completionHandler: nil)
    }
    private var address: URL?
    private var retries = 0
    private var generation = 0
    private var active = true
    private var watchdog: DispatchWorkItem?
    private static let cache = FileManager.default.urls(for: .cachesDirectory, in: .userDomainMask)[0]

    override init() {
        let config = WKWebViewConfiguration()
        let handler = Handler()
        config.userContentController.add(handler, name: "reellegion")
        web = WKWebView(frame: .zero, configuration: config)
        super.init()
        handler.owner = self
        _ = store
        web.navigationDelegate = self
        web.isOpaque = false
        web.backgroundColor = UIColor(red: 17/255, green: 21/255, blue: 44/255, alpha: 1)
        web.scrollView.contentInsetAdjustmentBehavior = .never
        web.scrollView.isScrollEnabled = false
    }

    static func log(_ message: String) {
        let url = cache.appendingPathComponent("reellegion-diag.log")
        let line = Data("\(Date()) pid=\(ProcessInfo.processInfo.processIdentifier) \(message)\n".utf8)
        if let file = try? FileHandle(forWritingTo: url) {
            defer { try? file.close() }
            _ = try? file.seekToEnd()
            try? file.write(contentsOf: line)
        } else { try? line.write(to: url) }
    }

    func start() {
        watchdog?.cancel()
        generation += 1
        let current = generation
        ready = false
        failed = false
        try? FileManager.default.removeItem(at: Self.cache.appendingPathComponent("reellegion-ready"))
        Self.log("start attempt \(retries)")
        let timer = DispatchWorkItem { [weak self] in
            guard let self, !self.ready, current == self.generation else { return }
            Self.log("ready timeout")
            if self.retries >= 3 { self.failed = true; return }
            self.retries += 1
            self.start()
        }
        watchdog = timer
        DispatchQueue.main.asyncAfter(deadline: .now() + 25, execute: timer)
        if let address { web.load(URLRequest(url: address)); return }
        server.start { [weak self] url in
            DispatchQueue.main.async {
                guard let self, current == self.generation else { return }
                guard let url else { Self.log("bind failed"); return }
                self.address = url
                Self.log("listening \(url.absoluteString)")
                self.web.load(URLRequest(url: url))
            }
        }
    }
    func retry() { retries = 0; address = nil; start() }
    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) { start() }
    func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction,
                 decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        guard let url = action.request.url, url.scheme == "http", url.host == "127.0.0.1",
              url.port == address?.port else { decisionHandler(.cancel); return }
        decisionHandler(.allow)
    }

    func setActive(_ value: Bool) {
        active = value
        let phase = value ? "active" : "background"
        web.evaluateJavaScript("window.dispatchEvent(new CustomEvent('reellegion-phase',{detail:'\(phase)'}))")
    }

    func handle(_ message: WKScriptMessage) {
        let origin = message.frameInfo.securityOrigin
        guard message.frameInfo.isMainFrame, origin.host == "127.0.0.1", origin.port == address?.port,
              let payload = message.body as? [String: Any], let action = payload["action"] as? String else { return }
        let value = payload["value"] as? String ?? ""
        switch action {
        case "purchaseIap": Task { await store.purchase(value) }
        case "restoreIap": Task { await store.restore() }
        case "ackIap": Task { await store.acknowledge(value) }
        case "ready":
            Task { await store.ready() }
            watchdog?.cancel()
            ready = true
            retries = 0
            setActive(active)
            let viewport = "\(Int(web.bounds.width))x\(Int(web.bounds.height))"
            Self.log("ready viewport=\(viewport)")
            do {
                try viewport.write(
                    to: Self.cache.appendingPathComponent("reellegion-viewport"), atomically: true, encoding: .utf8)
                try String(ProcessInfo.processInfo.processIdentifier).write(
                    to: Self.cache.appendingPathComponent("reellegion-ready"), atomically: true, encoding: .utf8)
            } catch { Self.log("marker failed") }
        case "haptic": UIImpactFeedbackGenerator(style: .light).impactOccurred()
        case "requestReview":
            if active, let scene = web.window?.windowScene { SKStoreReviewController.requestReview(in: scene) }
        case "openPrivacy":
            guard let url = URL(string: value), url.scheme == "https",
                  ["256btc.com","apps.apple.com"].contains(url.host ?? "") else { return }
            if url.host == "apps.apple.com" { UIApplication.shared.open(url) }
            else { web.window?.rootViewController?.present(SFSafariViewController(url: url), animated: true) }
        case "shareImage":
            let prefix = "data:image/png;base64,"
            guard value.hasPrefix(prefix), let data = Data(base64Encoded: String(value.dropFirst(prefix.count))),
                  let image = UIImage(data: data) else { return }
            let sheet = UIActivityViewController(activityItems: [image], applicationActivities: nil)
            sheet.popoverPresentationController?.sourceView = web
            sheet.popoverPresentationController?.sourceRect = CGRect(x: web.bounds.midX, y: web.bounds.midY, width: 1, height: 1)
            web.window?.rootViewController?.present(sheet, animated: true)
        default: break
        }
    }
}
