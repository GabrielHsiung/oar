package app.paipai.social;

import com.getcapacitor.BridgeActivity;

/**
 * 相機權限：網頁呼叫 getUserMedia 時，Capacitor 的 BridgeWebChromeClient 會自動
 * 要求 Android 執行期 CAMERA 權限（Manifest 已宣告），所以這裡不需要額外程式碼。
 */
public class MainActivity extends BridgeActivity {}
