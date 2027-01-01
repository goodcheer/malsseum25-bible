package app.malsseum25.bible;

import android.annotation.SuppressLint;
import android.content.Intent;
import android.graphics.Color;
import android.net.Uri;
import android.util.DisplayMetrics;
import android.view.Gravity;
import android.view.ViewGroup;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/**
 * Native Android SplitWebView Plugin for 말씀25
 *
 * Displays any external church worship-order webpage (including sites sending
 * X-Frame-Options: SAMEORIGIN / DENY that browsers block in iframes) inside a
 * dedicated native Android WebView docked to the upper portion of the screen,
 * leaving the lower companion bar / Bible & Hymn drawer interactive underneath.
 */
@CapacitorPlugin(name = "SplitWebView")
public class SplitWebViewPlugin extends Plugin {
    private WebView overlayWebView;

    private int dpToPx(int dp) {
        DisplayMetrics metrics = getContext().getResources().getDisplayMetrics();
        return Math.round(dp * metrics.density);
    }

    private boolean isSafeHttpUrl(String rawUrl) {
        if (rawUrl == null || rawUrl.trim().isEmpty()) return false;
        Uri uri = Uri.parse(rawUrl.trim());
        String scheme = uri.getScheme();
        if (!"http".equalsIgnoreCase(scheme) && !"https".equalsIgnoreCase(scheme)) return false;
        String host = uri.getHost();
        if (host == null || host.isEmpty()) return false;
        String lower = host.toLowerCase();
        return !(lower.equals("localhost")
                || lower.equals("127.0.0.1")
                || lower.startsWith("10.")
                || lower.startsWith("192.168.")
                || lower.startsWith("169.254.")
                || lower.endsWith(".local")
                || lower.endsWith(".internal"));
    }

    @SuppressLint("SetJavaScriptEnabled")
    @PluginMethod
    public void open(PluginCall call) {
        String url = call.getString("url", "");
        if (!isSafeHttpUrl(url)) {
            call.reject("Invalid external URL");
            return;
        }
        int topOffsetDp = call.getInt("topOffsetPx", 54);
        int bottomHeightDp = call.getInt("bottomHeightPx", 64);

        getActivity().runOnUiThread(() -> {
            ViewGroup root = getActivity().findViewById(android.R.id.content);
            if (overlayWebView == null) {
                overlayWebView = new WebView(getContext());
                overlayWebView.setBackgroundColor(Color.WHITE);
                WebSettings settings = overlayWebView.getSettings();
                settings.setJavaScriptEnabled(true);
                settings.setDomStorageEnabled(true);
                settings.setBuiltInZoomControls(true);
                settings.setDisplayZoomControls(false);
                settings.setUseWideViewPort(true);
                settings.setLoadWithOverviewMode(true);
                settings.setAllowFileAccess(false);
                settings.setAllowContentAccess(false);

                overlayWebView.setWebViewClient(new WebViewClient() {
                    @Override
                    public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                        Uri target = request.getUrl();
                        String scheme = target.getScheme();
                        if ("http".equalsIgnoreCase(scheme) || "https".equalsIgnoreCase(scheme)) {
                            return false;
                        }
                        try {
                            getContext().startActivity(new Intent(Intent.ACTION_VIEW, target));
                        } catch (Exception ignored) {
                        }
                        return true;
                    }
                });
                root.addView(overlayWebView);
            }

            applyBounds(topOffsetDp, bottomHeightDp);
            overlayWebView.loadUrl(url);
            overlayWebView.setVisibility(WebView.VISIBLE);
            call.resolve(new JSObject().put("opened", true));
        });
    }

    @PluginMethod
    public void setBounds(PluginCall call) {
        int topOffsetDp = call.getInt("topOffsetPx", 54);
        int bottomHeightDp = call.getInt("bottomHeightPx", 64);
        getActivity().runOnUiThread(() -> {
            if (overlayWebView != null) {
                applyBounds(topOffsetDp, bottomHeightDp);
            }
            call.resolve();
        });
    }

    @PluginMethod
    public void close(PluginCall call) {
        getActivity().runOnUiThread(() -> {
            if (overlayWebView != null) {
                ViewGroup parent = (ViewGroup) overlayWebView.getParent();
                if (parent != null) parent.removeView(overlayWebView);
                overlayWebView.stopLoading();
                overlayWebView.destroy();
                overlayWebView = null;
            }
            call.resolve();
        });
    }

    private void applyBounds(int topOffsetDp, int bottomHeightDp) {
        if (overlayWebView == null) return;
        FrameLayout.LayoutParams params = new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT,
                Gravity.TOP
        );
        params.topMargin = dpToPx(Math.max(0, topOffsetDp));
        params.bottomMargin = dpToPx(Math.max(0, bottomHeightDp));
        overlayWebView.setLayoutParams(params);
    }
}
