package app.malsseum25.bible;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.Intent;
import android.graphics.Color;
import android.net.Uri;
import android.os.CancellationSignal;
import android.util.DisplayMetrics;
import android.view.Gravity;
import android.view.ViewGroup;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;

import androidx.annotation.NonNull;
import androidx.core.content.ContextCompat;
import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.credentials.Credential;
import androidx.credentials.CredentialManager;
import androidx.credentials.CredentialManagerCallback;
import androidx.credentials.CustomCredential;
import androidx.credentials.GetCredentialRequest;
import androidx.credentials.GetCredentialResponse;
import androidx.credentials.exceptions.GetCredentialCancellationException;
import androidx.credentials.exceptions.GetCredentialException;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.google.android.libraries.identity.googleid.GetSignInWithGoogleOption;
import com.google.android.libraries.identity.googleid.GoogleIdTokenCredential;
import com.google.android.libraries.identity.googleid.GoogleIdTokenParsingException;

/**
 * Native Android SplitWebView & In-App Google Sign-In Plugin for 말씀25
 *
 * - Displays external worship-order webpages inside a dedicated top-level
 *   native Android WebView docked between the app header and bottom
 *   Bible/Hymn dock, respecting Android 15 edge-to-edge system bar insets.
 * - Provides native in-app Google Sign-In via Android Credential Manager
 *   (no external browser redirect), with system browser fallback.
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

    private boolean isAllowedAuthBridgeUrl(String rawUrl) {
        if (rawUrl == null || rawUrl.trim().isEmpty()) return false;
        Uri uri = Uri.parse(rawUrl.trim());
        if (!"https".equalsIgnoreCase(uri.getScheme())) return false;
        String host = uri.getHost();
        if (host == null) return false;
        String lower = host.toLowerCase();
        return lower.equals("rem-yh.cloud.run")
                || lower.endsWith(".run.app");
    }

    @PluginMethod
    public void signInWithGoogle(PluginCall call) {
        String serverClientId = call.getString("serverClientId", "");
        if (serverClientId == null || serverClientId.trim().isEmpty()) {
            call.reject("Missing serverClientId", "MISSING_CLIENT_ID");
            return;
        }
        Activity activity = getActivity();
        if (activity == null) {
            call.reject("Activity unavailable", "NO_ACTIVITY");
            return;
        }

        activity.runOnUiThread(() -> {
            GetSignInWithGoogleOption googleOption = new GetSignInWithGoogleOption.Builder(serverClientId.trim())
                    .build();
            GetCredentialRequest request = new GetCredentialRequest.Builder()
                    .addCredentialOption(googleOption)
                    .build();

            CredentialManager credentialManager = CredentialManager.create(activity);
            credentialManager.getCredentialAsync(
                    activity,
                    request,
                    new CancellationSignal(),
                    ContextCompat.getMainExecutor(activity),
                    new CredentialManagerCallback<GetCredentialResponse, GetCredentialException>() {
                        @Override
                        public void onResult(GetCredentialResponse result) {
                            Credential credential = result.getCredential();
                            if (credential instanceof CustomCredential
                                    && GoogleIdTokenCredential.TYPE_GOOGLE_ID_TOKEN_CREDENTIAL.equals(credential.getType())) {
                                try {
                                    GoogleIdTokenCredential googleCred = GoogleIdTokenCredential.createFrom(credential.getData());
                                    JSObject ret = new JSObject();
                                    ret.put("idToken", googleCred.getIdToken());
                                    ret.put("email", googleCred.getId());
                                    ret.put("displayName", googleCred.getDisplayName());
                                    call.resolve(ret);
                                } catch (GoogleIdTokenParsingException err) {
                                    call.reject("Failed to parse Google ID token", "PARSE_ERROR", err);
                                }
                            } else {
                                call.reject("Unexpected credential type", "UNEXPECTED_TYPE");
                            }
                        }

                        @Override
                        public void onError(@NonNull GetCredentialException e) {
                            boolean cancelled = e instanceof GetCredentialCancellationException;
                            String code = cancelled ? "CANCELLED" : (e.getType() != null ? e.getType() : e.getClass().getSimpleName());
                            call.reject(e.getMessage() != null ? e.getMessage() : code, code, e);
                        }
                    }
            );
        });
    }

    @SuppressLint("SetJavaScriptEnabled")
    @PluginMethod
    public void open(PluginCall call) {
        String url = call.getString("url", "");
        if (!isSafeHttpUrl(url)) {
            call.reject("Invalid external URL");
            return;
        }
        int topOffsetDp = call.getInt("topOffsetPx", 56);
        int bottomHeightDp = call.getInt("bottomHeightPx", 76);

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
                settings.setMixedContentMode(WebSettings.MIXED_CONTENT_COMPATIBILITY_MODE);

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

            applyBounds(root, topOffsetDp, bottomHeightDp);
            overlayWebView.loadUrl(url);
            overlayWebView.setVisibility(WebView.VISIBLE);
            call.resolve(new JSObject().put("opened", true));
        });
    }

    @PluginMethod
    public void setBounds(PluginCall call) {
        int topOffsetDp = call.getInt("topOffsetPx", 56);
        int bottomHeightDp = call.getInt("bottomHeightPx", 76);
        getActivity().runOnUiThread(() -> {
            if (overlayWebView != null) {
                ViewGroup root = getActivity().findViewById(android.R.id.content);
                applyBounds(root, topOffsetDp, bottomHeightDp);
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

    @PluginMethod
    public void openAuthBrowser(PluginCall call) {
        String url = call.getString("url", "");
        if (!isAllowedAuthBridgeUrl(url)) {
            call.reject("Invalid auth bridge URL");
            return;
        }
        getActivity().runOnUiThread(() -> {
            try {
                Intent intent = new Intent(Intent.ACTION_VIEW, Uri.parse(url));
                intent.addCategory(Intent.CATEGORY_BROWSABLE);
                getActivity().startActivity(intent);
                call.resolve(new JSObject().put("opened", true));
            } catch (Exception err) {
                call.reject("Unable to launch system browser", err);
            }
        });
    }

    private void applyBounds(ViewGroup root, int topOffsetDp, int bottomHeightDp) {
        if (overlayWebView == null) return;
        int insetTopPx = 0;
        int insetBottomPx = 0;
        if (root != null) {
            WindowInsetsCompat insets = ViewCompat.getRootWindowInsets(root);
            if (insets != null) {
                Insets bars = insets.getInsets(WindowInsetsCompat.Type.systemBars());
                insetTopPx = bars.top;
                insetBottomPx = bars.bottom;
            }
        }
        FrameLayout.LayoutParams params = new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT,
                Gravity.TOP
        );
        params.topMargin = insetTopPx + dpToPx(Math.max(0, topOffsetDp));
        params.bottomMargin = insetBottomPx + dpToPx(Math.max(0, bottomHeightDp));
        overlayWebView.setLayoutParams(params);
    }
}
