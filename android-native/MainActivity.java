package app.malsseum25.bible;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(SplitWebViewPlugin.class);
        super.onCreate(savedInstanceState);
    }
}
