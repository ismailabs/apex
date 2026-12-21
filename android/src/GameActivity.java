package my.ismailstudio.apexgp.playtest;

import android.app.Activity;
import android.content.Intent;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.View;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.view.WindowManager;
import android.webkit.*;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.Collections;

public final class GameActivity extends Activity {
    private static final String ORIGIN = "https://appassets.androidplatform.net";
    private static final String HOME = ORIGIN + "/index.html";
    private static final String PROJECT = "risraghcgwcokqqrqkkx.supabase.co";
    private static final String POLICY = "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; "
        + "img-src 'self' data: blob:; font-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'; "
        + "connect-src https://" + PROJECT + " wss://" + PROJECT + " https://0.peerjs.com wss://0.peerjs.com";
    private WebView game;
    private WebMessagePort channel;
    private Login login;
    private final Updates updates = new Updates(this);

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        game = new WebView(this);
        game.setBackgroundColor(Color.rgb(16, 18, 24));
        WebSettings settings = game.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        settings.setCacheMode(WebSettings.LOAD_NO_CACHE);
        settings.setSupportMultipleWindows(false);
        settings.setGeolocationEnabled(false);
        CookieManager.getInstance().setAcceptThirdPartyCookies(game, false);
        game.setWebChromeClient(new WebChromeClient());
        game.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest req) {
                String url = req.getUrl().toString();
                if (req.isForMainFrame() && req.hasGesture() && url.equals("https://www.openstreetmap.org/copyright")) {
                    try { startActivity(new Intent(Intent.ACTION_VIEW, req.getUrl())); }
                    catch (android.content.ActivityNotFoundException ignored) {}
                }
                if (req.hasGesture() && url.equals(ORIGIN + "/CIRCUIT-LICENSE.md")) showCredits();
                return !url.equals(HOME);
            }

            @Override public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest req) {
                Uri uri = req.getUrl();
                if (!"https".equals(uri.getScheme())) return missing();
                if (PROJECT.equals(uri.getAuthority()) || "0.peerjs.com".equals(uri.getAuthority()))
                    return req.isForMainFrame() ? missing() : null;
                if (!"appassets.androidplatform.net".equals(uri.getAuthority()) || !"GET".equals(req.getMethod()))
                    return missing();
                String path = uri.getPath();
                if (path == null || !path.matches("/(assets/|vendor/)?[A-Za-z0-9_-]+(\\.min)?\\.[a-z0-9]+")) return missing();
                String type;
                switch (path.substring(path.lastIndexOf('.') + 1)) {
                    case "html": type = "text/html"; break;
                    case "css": type = "text/css"; break;
                    case "js": type = "text/javascript"; break;
                    case "svg": type = "image/svg+xml"; break;
                    case "png": type = "image/png"; break;
                    case "woff2": type = "font/woff2"; break;
                    default: return missing();
                }
                try {
                    return new WebResourceResponse(type, type.startsWith("text/") ? "UTF-8" : null, 200, "OK",
                        Collections.singletonMap("Content-Security-Policy", POLICY), getAssets().open(path.substring(1)));
                } catch (IOException e) { return missing(); }
            }
            @Override public void onPageStarted(WebView view, String url, android.graphics.Bitmap icon) {
                disconnect();
            }
            @Override public void onPageFinished(WebView view, String url) {
                if (!HOME.equals(url) || !HOME.equals(view.getUrl()) || channel != null) return;
                WebMessagePort[] ports = view.createWebMessageChannel();
                channel = ports[0];
                channel.setWebMessageCallback(new WebMessagePort.WebMessageCallback() {
                    @Override public void onMessage(WebMessagePort port, WebMessage message) {
                        if (port != channel || !HOME.equals(game.getUrl())) return;
                        String data = message.getData();
                        if ("check".equals(data) || data.startsWith("install:")) {
                            updates.request(data, value -> {
                                if (port == channel) port.postMessage(new WebMessage("update:"+value));
                            });
                        } else onLogin(data);
                    }
                });
                view.postWebMessage(new WebMessage("apexgp-login", new WebMessagePort[]{ports[1]}), Uri.parse(ORIGIN));
            }
        });
        setContentView(game);
        if (Build.VERSION.SDK_INT >= 28) {
            game.setOnApplyWindowInsetsListener((v, insets) -> {
                android.view.DisplayCutout cut = insets.getDisplayCutout();
                if (cut == null) v.setPadding(0,0,0,0);
                else v.setPadding(cut.getSafeInsetLeft(), cut.getSafeInsetTop(), cut.getSafeInsetRight(), cut.getSafeInsetBottom());
                return insets;
            });
        }
        immersive();
        game.loadUrl(HOME);
    }

    private void onLogin(String challenge) {
        if ("cancel".equals(challenge)) {
            if (login != null) login.cancel();
            return;
        }
        if (login != null || !HOME.equals(game.getUrl())) return;
        login = new Login(challenge, new Login.Events() {
            @Override public void launch(Login source, String url) {
                runOnUiThread(() -> {
                    if (source != login || !HOME.equals(game.getUrl())) return;
                    try {
                        startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(url)).addCategory(Intent.CATEGORY_BROWSABLE));
                    } catch (RuntimeException e) { source.cancel(); }
                });
            }
            @Override public void finish(Login source, String result) {
                runOnUiThread(() -> {
                    if (source != login) return;
                    login = null;
                    if (channel != null) channel.postMessage(new WebMessage(result));
                });
            }
        });
        login.start();
    }
    private void disconnect() {
        Login previous = login;
        login = null;
        if (previous != null) previous.cancel();
        if (channel != null) channel.close();
        channel = null;
    }
    private static WebResourceResponse missing() {
        return new WebResourceResponse("text/plain", "UTF-8", 404, "Not Found", Collections.emptyMap(),
            new ByteArrayInputStream(new byte[0]));
    }
    private void showCredits() {
        try (java.io.InputStream in = getAssets().open("CIRCUIT-LICENSE.md")) {
            java.util.Scanner text = new java.util.Scanner(in, StandardCharsets.UTF_8.name()).useDelimiter("\\A");
            new android.app.AlertDialog.Builder(this).setTitle("Circuit credits").setMessage(text.next())
                .setPositiveButton("Close", null).show();
        } catch (IOException ignored) {}
    }
    private void immersive() {
        if (Build.VERSION.SDK_INT >= 30) {
            WindowInsetsController c = getWindow().getInsetsController();
            if (c != null) {
                c.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
                c.hide(WindowInsets.Type.systemBars());
            }
        } else {
            game.setSystemUiVisibility(View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_FULLSCREEN |
                View.SYSTEM_UI_FLAG_HIDE_NAVIGATION);
        }
    }
    @Override public void onWindowFocusChanged(boolean focus) {
        super.onWindowFocusChanged(focus);
        if (focus && game != null) immersive();
    }
    @Override public void onBackPressed() {
        game.evaluateJavascript("window.androidBack && window.androidBack()", handled -> {
            if (!"true".equals(handled)) moveTaskToBack(true);
        });
    }
    @Override protected void onPause() { game.onPause(); super.onPause(); }
    @Override protected void onResume() { super.onResume(); game.onResume();
        if (HOME.equals(game.getUrl())) game.evaluateJavascript("dispatchEvent(new Event('apexresume'))",null); }
    @Override protected void onDestroy() {
        disconnect();
        game.destroy();
        super.onDestroy();
    }
}
