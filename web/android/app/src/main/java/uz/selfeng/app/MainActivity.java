package uz.selfeng.app;

import android.os.Bundle;
import android.webkit.CookieManager;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        // Local plugin: must be registered before the bridge is built in super.onCreate.
        registerPlugin(SelfSpeechPlugin.class);
        super.onCreate(savedInstanceState);
        // The bundled app runs on https://localhost while the API lives on the backend domain,
        // so the session cookie is third-party; media elements need it too (listening audio).
        CookieManager cookies = CookieManager.getInstance();
        cookies.setAcceptCookie(true);
        cookies.setAcceptThirdPartyCookies(getBridge().getWebView(), true);
    }

    @Override
    public void onPause() {
        super.onPause();
        // Persist the session so learners stay signed in after the app is killed.
        CookieManager.getInstance().flush();
    }
}
