import UIKit
import WebKit

@main
class AppDelegate: UIResponder, UIApplicationDelegate {
    var window: UIWindow?

    func application(
        _ application: UIApplication,
        didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]?
    ) -> Bool {
        let win = UIWindow(frame: UIScreen.main.bounds)
        win.backgroundColor = UIColor(red: 8/255.0, green: 9/255.0, blue: 20/255.0, alpha: 1.0)
        win.rootViewController = ServisoftWebViewController()
        win.makeKeyAndVisible()
        self.window = win
        return true
    }
}

final class ServisoftWebViewController: UIViewController, WKNavigationDelegate {
    private let appURL = URL(string: "https://servisoft-gsm.vercel.app/")!
    private let allowedHost = "servisoft-gsm.vercel.app"
    private var webView: WKWebView!

    override var preferredStatusBarStyle: UIStatusBarStyle {
        return .lightContent
    }

    override func viewDidLoad() {
        super.viewDidLoad()
        let bgColor = UIColor(red: 8/255.0, green: 9/255.0, blue: 20/255.0, alpha: 1.0)
        view.backgroundColor = bgColor

        let config = WKWebViewConfiguration()
        config.allowsInlineMediaPlayback = true

        webView = WKWebView(frame: .zero, configuration: config)
        webView.navigationDelegate = self
        webView.isOpaque = false
        webView.backgroundColor = bgColor
        webView.scrollView.backgroundColor = bgColor
        webView.translatesAutoresizingMaskIntoConstraints = false

        view.addSubview(webView)
        NSLayoutConstraint.activate([
            webView.topAnchor.constraint(equalTo: view.safeAreaLayoutGuide.topAnchor),
            webView.bottomAnchor.constraint(equalTo: view.bottomAnchor),
            webView.leadingAnchor.constraint(equalTo: view.leadingAnchor),
            webView.trailingAnchor.constraint(equalTo: view.trailingAnchor),
        ])

        webView.load(URLRequest(url: appURL))
    }

    func webView(
        _ webView: WKWebView,
        decidePolicyFor navigationAction: WKNavigationAction,
        decisionHandler: @escaping (WKNavigationActionPolicy) -> Void
    ) {
        if let url = navigationAction.request.url {
            let host = url.host?.lowercased() ?? ""
            let scheme = url.scheme?.lowercased() ?? ""
            if (scheme == "https" || scheme == "http") && host == allowedHost {
                decisionHandler(.allow)
                return
            }
            if navigationAction.navigationType == .linkActivated || scheme == "mailto" || scheme == "tel" {
                UIApplication.shared.open(url, options: [:], completionHandler: nil)
                decisionHandler(.cancel)
                return
            }
        }
        decisionHandler(.allow)
    }
}
