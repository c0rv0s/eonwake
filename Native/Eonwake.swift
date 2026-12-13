import SwiftUI
import WebKit

@main
struct Eonwake: App {
    @StateObject private var game = LocalGame()
    var body: some Scene {
        #if os(macOS)
        Window("Eonwake", id: "game") {
            Board(game: game)
                .frame(minWidth: 800, minHeight: 540)
        }
        .defaultSize(width: 1280, height: 840)
        .commands {
            CommandGroup(replacing: .newItem) {
                Button("New Campaign…") { game.command("new") }
                    .keyboardShortcut("n", modifiers: [.command])
                Button("Field Guide") { game.command("help") }
                    .keyboardShortcut("?", modifiers: [.command])
            }
            CommandMenu("Orders") {
                Button("End Turn") { game.command("end") }
                    .keyboardShortcut(.return, modifiers: [.command])
                Button("Research") { game.command("tech") }
                    .keyboardShortcut("r", modifiers: [.command])
                Button("Star System") { game.command("system") }
                    .keyboardShortcut("o", modifiers: [.command])
                Button("Star Chart") { game.command("space") }
                    .keyboardShortcut("g", modifiers: [.command])
            }
        }
        #else
        WindowGroup {
            Board(game: game)
                .ignoresSafeArea()
                .persistentSystemOverlays(.hidden)
                .statusBarHidden()
        }
        #endif
    }
}

@MainActor
final class LocalGame: NSObject, ObservableObject, WKScriptMessageHandler, WKNavigationDelegate {
    private weak var board: WKWebView?
    private var saveURL: URL {
        URL.applicationSupportDirectory.appending(path: "Eonwake/campaign-v2.json")
    }
    func command(_ value: String) {
        board?.callAsyncJavaScript("window.gameCommand(action)", arguments: ["action": value],
                                   in: nil, in: .page, completionHandler: nil)
    }
    func makeBoard() -> WKWebView {
        let config = WKWebViewConfiguration()
        config.websiteDataStore = .nonPersistent()
        config.userContentController.add(self, name: "saveGame")
        #if os(iOS)
        config.userContentController.add(self, name: "tap")
        #endif
        let view = WKWebView(frame: .zero, configuration: config)
        view.navigationDelegate = self
        board = view
        #if os(iOS)
        view.scrollView.bounces = false
        view.scrollView.contentInsetAdjustmentBehavior = .never
        view.scrollView.isScrollEnabled = false
        view.isOpaque = false
        #endif
        view.underPageBackgroundColor = .black
        load(view)
        return view
    }
    private func load(_ view: WKWebView) {
        guard let url = Bundle.main.url(forResource: "Eonwake", withExtension: "html"),
              let html = try? String(contentsOf: url, encoding: .utf8) else {
            view.loadHTMLString("Missing game resources. Rebuild the game bundle.", baseURL: nil)
            return
        }
        let saved = (try? Data(contentsOf: saveURL))?.base64EncodedString() ?? ""
        let controller = view.configuration.userContentController
        controller.removeAllUserScripts()
        controller.addUserScript(WKUserScript(source: "window.gameArchive='\(saved)'",
                                              injectionTime: .atDocumentStart, forMainFrameOnly: true))
        view.loadHTMLString(html, baseURL: nil)
    }
    func userContentController(_ userContentController: WKUserContentController,
                               didReceive message: WKScriptMessage) {
        guard message.frameInfo.isMainFrame else { return }
        if message.name == "saveGame", let json = message.body as? String {
            do {
                try FileManager.default.createDirectory(at: saveURL.deletingLastPathComponent(),
                                                        withIntermediateDirectories: true)
                try Data(json.utf8).write(to: saveURL, options: .atomic)
            } catch {
                board?.evaluateJavaScript("window.gameSaveFailed()")
            }
        }
        #if os(iOS)
        if message.name == "tap" { UIImpactFeedbackGenerator(style: .light).impactOccurred() }
        #endif
    }
    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) { load(webView) }
    func webView(_ webView: WKWebView, decidePolicyFor navigationAction: WKNavigationAction,
                 decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        decisionHandler(navigationAction.request.url?.scheme == "about" ? .allow : .cancel)
    }
}
#if os(macOS)
struct Board: NSViewRepresentable {
    let game: LocalGame
    func makeNSView(context: Context) -> WKWebView { game.makeBoard() }
    func updateNSView(_ view: WKWebView, context: Context) {}
}
#else
struct Board: UIViewRepresentable {
    let game: LocalGame
    func makeUIView(context: Context) -> WKWebView { game.makeBoard() }
    func updateUIView(_ view: WKWebView, context: Context) {}
}
#endif
