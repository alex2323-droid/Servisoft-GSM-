package com.servisoftgsm.app;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.app.Dialog;
import android.content.Intent;
import android.graphics.Color;
import android.net.Uri;
import android.os.Bundle;
import android.os.Message;
import android.view.View;
import android.webkit.CookieManager;
import android.webkit.DownloadListener;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

public class MainActivity extends Activity {

    private static final String APP_URL = "https://servisoft-gsm.vercel.app/";
    private static final String ALLOWED_HOST = "servisoft-gsm.vercel.app";
    private WebView webView;

    private boolean isInAppHost(String host) {
        if (host == null) return false;
        String lower = host.toLowerCase();
        return ALLOWED_HOST.equals(lower)
                || (lower.startsWith("servisoft-gsm-") && lower.endsWith(".vercel.app"))
                || lower.endsWith(".firebaseapp.com")
                || lower.endsWith(".web.app")
                || lower.equals("accounts.google.com")
                || lower.equals("apis.google.com")
                || lower.endsWith(".google.com");
    }

    @SuppressLint("SetJavaScriptEnabled")
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        getWindow().setStatusBarColor(Color.parseColor("#080914"));
        getWindow().setNavigationBarColor(Color.parseColor("#080914"));

        webView = new WebView(this);
        webView.setBackgroundColor(Color.parseColor("#080914"));
        webView.setOverScrollMode(View.OVER_SCROLL_NEVER);

        WebSettings settings = webView.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setDatabaseEnabled(true);
        settings.setCacheMode(WebSettings.LOAD_DEFAULT);
        settings.setUseWideViewPort(true);
        settings.setLoadWithOverviewMode(true);
        settings.setSupportZoom(false);
        settings.setBuiltInZoomControls(false);
        settings.setDisplayZoomControls(false);
        settings.setAllowFileAccess(false);
        settings.setSupportMultipleWindows(true);
        settings.setJavaScriptCanOpenWindowsAutomatically(true);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        settings.setUserAgentString(settings.getUserAgentString() + " ServisoftGSM-Android/1.0.0");

        CookieManager.getInstance().setAcceptCookie(true);
        CookieManager.getInstance().setAcceptThirdPartyCookies(webView, true);

        webView.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onCreateWindow(WebView view, boolean isDialog, boolean isUserGesture, Message resultMsg) {
                WebView.HitTestResult result = view.getHitTestResult();
                String extra = result != null ? result.getExtra() : null;
                if (extra != null) {
                    Uri uri = Uri.parse(extra);
                    if (!isInAppHost(uri.getHost())) {
                        try {
                            startActivity(new Intent(Intent.ACTION_VIEW, uri));
                        } catch (Exception ignored) {
                        }
                        return false;
                    }
                }

                if (resultMsg == null || !(resultMsg.obj instanceof WebView.WebViewTransport)) {
                    return false;
                }

                final Dialog authDialog = new Dialog(MainActivity.this, android.R.style.Theme_Black_NoTitleBar_Fullscreen);
                final WebView popupWebView = new WebView(MainActivity.this);
                popupWebView.setBackgroundColor(Color.parseColor("#080914"));

                WebSettings popupSettings = popupWebView.getSettings();
                popupSettings.setJavaScriptEnabled(true);
                popupSettings.setDomStorageEnabled(true);
                popupSettings.setDatabaseEnabled(true);
                popupSettings.setSupportMultipleWindows(true);
                popupSettings.setJavaScriptCanOpenWindowsAutomatically(true);
                CookieManager.getInstance().setAcceptThirdPartyCookies(popupWebView, true);

                popupWebView.setWebViewClient(new WebViewClient() {
                    @Override
                    public boolean shouldOverrideUrlLoading(WebView pView, WebResourceRequest request) {
                        Uri uri = request.getUrl();
                        if (uri == null) return false;
                        String scheme = uri.getScheme() != null ? uri.getScheme().toLowerCase() : "";
                        String host = uri.getHost() != null ? uri.getHost().toLowerCase() : "";
                        if (("https".equals(scheme) || "http".equals(scheme)) && isInAppHost(host)) {
                            return false;
                        }
                        try {
                            startActivity(new Intent(Intent.ACTION_VIEW, uri));
                        } catch (Exception ignored) {
                        }
                        authDialog.dismiss();
                        return true;
                    }
                });

                popupWebView.setWebChromeClient(new WebChromeClient() {
                    @Override
                    public void onCloseWindow(WebView window) {
                        if (authDialog.isShowing()) {
                            authDialog.dismiss();
                        }
                        window.destroy();
                    }
                });

                authDialog.setContentView(popupWebView);
                authDialog.setOnDismissListener(d -> popupWebView.destroy());
                authDialog.show();

                WebView.WebViewTransport transport = (WebView.WebViewTransport) resultMsg.obj;
                transport.setWebView(popupWebView);
                resultMsg.sendToTarget();
                return true;
            }
        });

        webView.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                Uri uri = request.getUrl();
                if (uri == null) return false;

                String scheme = uri.getScheme() != null ? uri.getScheme().toLowerCase() : "";
                String host = uri.getHost() != null ? uri.getHost().toLowerCase() : "";

                if (("https".equals(scheme) || "http".equals(scheme)) && isInAppHost(host)) {
                    return false;
                }

                try {
                    Intent externalIntent = new Intent(Intent.ACTION_VIEW, uri);
                    startActivity(externalIntent);
                } catch (Exception ignored) {
                }
                return true;
            }

            @Override
            public void onReceivedError(WebView view, WebResourceRequest request, WebResourceError error) {
                if (request != null && request.isForMainFrame()) {
                    String offlineHtml = "<!doctype html><html lang='es'><head><meta charset='utf-8'/>"
                            + "<meta name='viewport' content='width=device-width,initial-scale=1'/>"
                            + "<style>body{margin:0;background:#080914;color:#fff;font-family:sans-serif;"
                            + "display:flex;align-items:center;justify-content:center;min-height:100vh;padding:24px}"
                            + ".box{max-width:360px;background:#0E1028;border:1px solid rgba(255,255,255,.12);border-radius:16px;padding:26px}"
                            + "h1{font-size:20px;margin:0 0 8px}p{font-size:14px;color:#cbd5e1;margin:0 0 14px;line-height:1.5}"
                            + "ul{margin:0 0 18px;padding-left:18px;font-size:13px;color:#cbd5e1;line-height:1.6}"
                            + "a{display:block;text-align:center;background:#3535D9;color:#fff;text-decoration:none;padding:12px 20px;border-radius:10px;font-weight:600}</style>"
                            + "</head><body><div class='box'><h1>Servisoft GSM</h1>"
                            + "<p>Sin conexión a Internet. Checklist rápido de laboratorio GSM (modo sin conexión):</p>"
                            + "<ul><li>Verifica drivers USB firmados (Qualcomm HS-USB 9008, MTK VCOM, Samsung USB).</li>"
                            + "<li>Usa cable de datos certificado conectado al puerto trasero de la PC.</li>"
                            + "<li>Confirma batería superior al 50% antes de flasheo o diagnóstico.</li></ul>"
                            + "<a href='" + APP_URL + "'>Reintentar conexión</a></div></body></html>";
                    view.loadDataWithBaseURL(null, offlineHtml, "text/html", "utf-8", null);
                }
            }
        });

        webView.setDownloadListener(new DownloadListener() {
            @Override
            public void onDownloadStart(String url, String userAgent, String contentDisposition, String mimetype, long contentLength) {
                try {
                    Intent intent = new Intent(Intent.ACTION_VIEW, Uri.parse(url));
                    startActivity(intent);
                } catch (Exception ignored) {
                }
            }
        });

        setContentView(webView);
        if (savedInstanceState != null) {
            webView.restoreState(savedInstanceState);
        } else {
            webView.loadUrl(APP_URL);
        }
    }

    @Override
    protected void onSaveInstanceState(Bundle outState) {
        super.onSaveInstanceState(outState);
        if (webView != null) {
            webView.saveState(outState);
        }
    }

    @Override
    public void onBackPressed() {
        if (webView != null && webView.canGoBack()) {
            webView.goBack();
        } else {
            super.onBackPressed();
        }
    }
}
