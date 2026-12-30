package com.laura.hexvial;

import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.util.Base64;
import android.webkit.*;
import android.view.WindowInsets;
import androidx.core.content.FileProvider;
import java.io.*;

public final class MainActivity extends Activity {
    private WebView board;
    private PlayBillingManager billing;
    private static final String HOME = "file:///android_asset/hexvial/index.html";
    @Override public void onCreate(Bundle saved) {
        super.onCreate(saved);
        board = new WebView(this);
        board.setBackgroundColor(0xff0a1614);
        board.setOnApplyWindowInsetsListener((v,insets) -> {
            if (android.os.Build.VERSION.SDK_INT >= 30) {
                android.graphics.Insets edges = insets.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout());
                v.setPadding(edges.left, edges.top, edges.right, edges.bottom);
            }
            return insets;
        });
        WebSettings prefs = board.getSettings();
        prefs.setJavaScriptEnabled(true);
        prefs.setDomStorageEnabled(true);
        prefs.setAllowContentAccess(false);
        prefs.setAllowFileAccess(false);
        prefs.setBlockNetworkLoads(true);
        billing = new PlayBillingManager(this, board);
        board.addJavascriptInterface(new Cards(), "HexVialAndroid");
        board.setWebViewClient(new WebViewClient() {
            @Override public void onPageFinished(WebView v, String url) {
                if (HOME.equals(url)) billing.publish();
            }
            @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
                if (HOME.equals(r.getUrl().toString())) return false;
                if ("https".equals(r.getUrl().getScheme())) {
                    try { startActivity(new Intent(Intent.ACTION_VIEW, r.getUrl())); }
                    catch (android.content.ActivityNotFoundException ignored) {}
                }
                return true;
            }
        });
        setContentView(board);
        if (android.os.Build.VERSION.SDK_INT >= 33) {
            getOnBackInvokedDispatcher().registerOnBackInvokedCallback(
                android.window.OnBackInvokedDispatcher.PRIORITY_DEFAULT, this::handleBack);
        }
        board.loadUrl(HOME);
        billing.start();
    }
    public final class Cards {
        @JavascriptInterface public void store(String action) {
            runOnUiThread(() -> {
                if ("purchase".equals(action)) billing.purchase();
                else if ("restore".equals(action)) billing.restore();
            });
        }
        @JavascriptInterface public void share(String data) {
            if (data.length() > 12000000) return;
            File dir = new File(getCacheDir(), "cards");
            dir.mkdirs();
            File file = new File(dir, "HexVial.png");
            try (FileOutputStream out = new FileOutputStream(file)) {
                out.write(Base64.decode(data, Base64.DEFAULT));
            } catch (IOException | IllegalArgumentException e) { return; }
            Uri card = FileProvider.getUriForFile(MainActivity.this, getPackageName() + ".fileprovider", file);
            Intent send = new Intent(Intent.ACTION_SEND).setType("image/png")
                .putExtra(Intent.EXTRA_STREAM, card).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            runOnUiThread(() -> startActivity(Intent.createChooser(send, "HexVial")));
        }
    }
    @Override public void onBackPressed() { handleBack(); }

    private void handleBack() {
        board.evaluateJavascript("window.__hexvialBack && window.__hexvialBack()", handled -> {
            if (!"true".equals(handled) && !isDestroyed()) finishAfterTransition();
        });
    }

    @Override protected void onPause() { board.onPause(); super.onPause(); }
    @Override protected void onResume() {
        super.onResume();
        board.onResume();
        billing.refresh();
    }
    @Override protected void onDestroy() {
        billing.endConnection();
        board.removeJavascriptInterface("HexVialAndroid");
        board.destroy();
        super.onDestroy();
    }
}
