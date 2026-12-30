import SwiftUI
import WebKit
import StoreKit
import AVFoundation

@main
struct RuneMazeApp: App {
    init() {
        try? AVAudioSession.sharedInstance().setCategory(.ambient, mode: .default, options: [.mixWithOthers])
    }
    var body: some Scene {
        WindowGroup {
            TableView().ignoresSafeArea().statusBarHidden(true)
        }
    }
}

struct TableView: UIViewRepresentable {
    func makeCoordinator() -> Host { Host() }
    func makeUIView(context: Context) -> WKWebView {
        let config = WKWebViewConfiguration()
        let host = context.coordinator
        config.userContentController.add(host, name: "runemaze")
        config.allowsInlineMediaPlayback = true
        let view = WKWebView(frame: .zero, configuration: config)
        view.isOpaque = false
        // #060C19
        view.backgroundColor = UIColor(red: 6/255, green: 12/255, blue: 25/255, alpha: 1)
        view.scrollView.backgroundColor = view.backgroundColor
        view.scrollView.contentInsetAdjustmentBehavior = .never
        view.scrollView.isScrollEnabled = false
        view.navigationDelegate = host
        view.uiDelegate = host
        host.view = view
        host.boot()
        return view
    }
    func updateUIView(_ uiView: WKWebView, context: Context) {}
    static func dismantleUIView(_ uiView: WKWebView, coordinator: Host) {
        uiView.configuration.userContentController.removeScriptMessageHandler(forName: "runemaze")
    }
}

@MainActor
final class Host: NSObject, WKNavigationDelegate, WKUIDelegate, WKScriptMessageHandler {
    weak var view: WKWebView?
    private lazy var store = StoreManager { [weak self] jsonString in
        guard let view = self?.view else { return }
        view.evaluateJavaScript("window.__runemazeStore&&window.__runemazeStore(\(jsonString))")
    }
    private var server: Loopback?
    private let home = URL(string: "http://127.0.0.1:\(Loopback.port)/index.html")!
    private var attempt = 0
    private var ready = false
    private var generation = 0

    func boot() {
        generation += 1
        let current = generation
        ready = false
        server?.stop()
        server = nil
        let local = Loopback()
        server = local
        do {
            try local.start { [weak self] in
                guard let self, self.generation == current else { return }
                self.view?.load(URLRequest(url: self.home))
            }
        } catch { retry(); return }
        DispatchQueue.main.asyncAfter(deadline: .now()+12) { [weak self] in
            guard let self, self.generation == current, !self.ready else { return }
            self.retry()
        }
    }
    private func retry() {
        guard view != nil else { return }
        attempt += 1
        generation += 1
        let token = generation
        DispatchQueue.main.asyncAfter(deadline: .now()+min(4, Double(attempt)*0.5)) { [weak self] in
            if self?.generation == token { self?.boot() }
        }
    }
    func webView(_ webView: WKWebView, didFail navigation: WKNavigation!, withError error: Error) { retry() }
    func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error) { retry() }
    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) { retry() }
    func webView(_ webView: WKWebView, createWebViewWith configuration: WKWebViewConfiguration,
                 for action: WKNavigationAction, windowFeatures: WKWindowFeatures) -> WKWebView? {
        if let url = action.request.url, url.scheme == "https" { UIApplication.shared.open(url) }
        return nil
    }
    func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction, decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        if let url = action.request.url, url == home {
            decisionHandler(.allow)
        } else {
            if let url = action.request.url, url.scheme == "https" { UIApplication.shared.open(url) }
            decisionHandler(.cancel)
        }
    }
    private let impacts: [String: UIImpactFeedbackGenerator] = {
        let generators = ["light": UIImpactFeedbackGenerator(style: .light),
                          "medium": UIImpactFeedbackGenerator(style: .medium),
                          "heavy": UIImpactFeedbackGenerator(style: .heavy)]
        for generator in generators.values { generator.prepare() }
        return generators
    }()
    private var lastImpact: TimeInterval = -1
    private func impact(_ style: String?) {
        let now = ProcessInfo.processInfo.systemUptime
        guard now - lastImpact >= 0.055, let generator = impacts[style ?? "light"] else { return }
        lastImpact = now
        generator.impactOccurred()
        generator.prepare()
    }

    func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage) {
        guard message.frameInfo.isMainFrame, message.frameInfo.securityOrigin.host == "127.0.0.1",
              let data = message.body as? [String: String], let kind = data["type"] else { return }
        switch kind {
        case "haptic":
            impact(data["style"])
        case "storeInit": store.start()
        case "purchase": Task { await store.purchase() }
        case "restore": Task { await store.restore() }
        case "ready":
            ready = true
            attempt = 0
            NSLog("runemaze-ready")
            #if targetEnvironment(simulator)
            let marker = FileManager.default.urls(for: .documentDirectory, in: .userDomainMask)[0].appendingPathComponent("runemaze-ready")
            try? Data("runemaze-ready".utf8).write(to: marker, options: .atomic)
            #endif
        case "review":
            if let scene = view?.window?.windowScene { SKStoreReviewController.requestReview(in: scene) }
        case "rate":
            let lookup = URL(string: "https://itunes.apple.com/lookup?bundleId=com.laura.runemaze")!
            URLSession.shared.dataTask(with: lookup) { bytes,_,_ in
                guard let bytes, let json = try? JSONSerialization.jsonObject(with: bytes) as? [String: Any],
                      let rows = json["results"] as? [[String: Any]], let id = rows.first?["trackId"] as? Int,
                      let url = URL(string: "https://apps.apple.com/app/id\(id)?action=write-review") else { return }
                DispatchQueue.main.async { UIApplication.shared.open(url) }
            }.resume()
        case "share":
            guard let png = data["png"], let bytes = Data(base64Encoded: png), let image = UIImage(data: bytes),
                  let root = view?.window?.rootViewController else { return }
            let share = UIActivityViewController(activityItems: [image], applicationActivities: nil)
            share.popoverPresentationController?.sourceView = root.view
            share.popoverPresentationController?.sourceRect = CGRect(x: root.view.bounds.midX, y: root.view.bounds.midY, width: 1, height: 1)
            root.present(share, animated: true)
        default: break
        }
    }
}
