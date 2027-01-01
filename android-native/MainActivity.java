package app.malsseum25.bible;

import android.graphics.Color;
import android.os.Bundle;
import android.view.View;
import android.view.Window;

import androidx.activity.OnBackPressedCallback;
import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;

import com.getcapacitor.BridgeActivity;
import com.getcapacitor.PluginHandle;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(SplitWebViewPlugin.class);
        super.onCreate(savedInstanceState);

        Window window = getWindow();
        if (window != null) {
            WindowCompat.setDecorFitsSystemWindows(window, false);
            applySystemBarTheme(false);
        }

        View content = findViewById(android.R.id.content);
        if (content != null) {
            ViewCompat.setOnApplyWindowInsetsListener(content, (v, windowInsets) -> {
                Insets sys = windowInsets.getInsets(
                        WindowInsetsCompat.Type.systemBars() | WindowInsetsCompat.Type.displayCutout()
                );
                Insets ime = windowInsets.getInsets(WindowInsetsCompat.Type.ime());
                int bottom = Math.max(sys.bottom, ime.bottom);
                v.setPadding(sys.left, sys.top, sys.right, bottom);
                return WindowInsetsCompat.CONSUMED;
            });
            ViewCompat.requestApplyInsets(content);
        }

        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                SplitWebViewPlugin plugin = getSplitWebViewPlugin();
                if (plugin != null && plugin.dispatchBackGesture()) {
                    return;
                }
                if (plugin != null && plugin.closeOverlayIfOpen()) {
                    return;
                }
                finish();
            }
        });
    }

    private SplitWebViewPlugin getSplitWebViewPlugin() {
        if (getBridge() == null) return null;
        PluginHandle handle = getBridge().getPlugin("SplitWebView");
        if (handle != null && handle.getInstance() instanceof SplitWebViewPlugin) {
            return (SplitWebViewPlugin) handle.getInstance();
        }
        return null;
    }

    @SuppressWarnings("deprecation")
    public void applySystemBarTheme(boolean dark) {
        int bg = Color.parseColor(dark ? "#0f1012" : "#fbfaf8");
        Window window = getWindow();
        if (window != null) {
            window.setStatusBarColor(Color.TRANSPARENT);
            window.setNavigationBarColor(Color.TRANSPARENT);
            window.getDecorView().setBackgroundColor(bg);
            View content = findViewById(android.R.id.content);
            if (content != null) content.setBackgroundColor(bg);
            WindowInsetsControllerCompat controller =
                    WindowCompat.getInsetsController(window, window.getDecorView());
            if (controller != null) {
                controller.setAppearanceLightStatusBars(!dark);
                controller.setAppearanceLightNavigationBars(!dark);
            }
        }
    }
}
