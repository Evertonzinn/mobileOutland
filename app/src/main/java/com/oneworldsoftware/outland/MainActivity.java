package com.oneworldsoftware.outland;

import android.app.Activity;
import android.app.AlertDialog;
import android.app.ActivityManager;
import android.os.Debug;
import android.widget.FrameLayout;
import android.view.Gravity;
import org.json.JSONObject;
import android.content.Intent;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Vibrator;
import android.os.VibrationEffect;
import android.os.SystemClock;
import android.util.Log;
import android.view.View;
import android.view.WindowManager;
import android.webkit.*;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.TextView;
import android.widget.Toast;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.util.Collections;

public final class MainActivity extends Activity {
    private static final String TAG = "OutlandMobile";
    private static final String URL = "https://appassets.androidplatform.net/assets/index.html";
    private static final int IMPORT = 41, EXPORT = 42, MAX_EXPORT = 6 * 1024 * 1024;
    private WebView game;
    private TextView loading;
    private ValueCallback<Uri[]> picker;
    private byte[] pendingExport;
    private boolean foreground;
    private volatile boolean safeBoot;
    private long lastHapticAt;

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        immersive();
        openGame();
    }

    private void immersive() {
        getWindow().getDecorView().setSystemUiVisibility(
            View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
            | View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY);
    }

    private boolean local(Uri uri) {
        return URL.equals(uri.toString());
    }

    private WebResourceResponse blocked() {
        return new WebResourceResponse("text/plain", "UTF-8", 403, "Forbidden",
            Collections.emptyMap(), new ByteArrayInputStream(new byte[0]));
    }

    @SuppressWarnings("SetJavaScriptEnabled")
    private void openGame() {
        game = new WebView(this);
        game.setBackgroundColor(Color.rgb(17,26,25));
        FrameLayout root=new FrameLayout(this);
        root.addView(game,new FrameLayout.LayoutParams(-1,-1));
        loading=new TextView(this);
        loading.setText("OUTLAND\nPreparando o mundo...");
        loading.setTextColor(Color.rgb(228,207,158));loading.setTextSize(23);
        loading.setGravity(Gravity.CENTER);loading.setBackgroundColor(Color.rgb(21,37,31));
        root.addView(loading,new FrameLayout.LayoutParams(-1,-1));setContentView(root);
        WebView.setWebContentsDebuggingEnabled(false);
        WebSettings s = game.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(true); // User-selected SAF documents, no broad storage permission.
        s.setAllowFileAccessFromFileURLs(false);
        s.setAllowUniversalAccessFromFileURLs(false);
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        s.setJavaScriptCanOpenWindowsAutomatically(false);
        s.setSupportMultipleWindows(false);
        s.setSupportZoom(false);
        s.setBuiltInZoomControls(false);
        s.setDisplayZoomControls(false);
        s.setMediaPlaybackRequiresUserGesture(true);
        CookieManager.getInstance().setAcceptCookie(false);
        game.setOverScrollMode(View.OVER_SCROLL_NEVER);
        game.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                return !local(request.getUrl());
            }
            @Override public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                // The offline engine embeds its textures and model as data: URLs.
                // These are local inline bytes, not network requests.
                if (!request.isForMainFrame() && "data".equals(request.getUrl().getScheme())) return null;
                if (!local(request.getUrl()) || !"GET".equals(request.getMethod())) return blocked();
                try {
                    return new WebResourceResponse("text/html","UTF-8",200,"OK",
                        Collections.singletonMap("Cache-Control","no-store"),getAssets().open("index.html"));
                } catch (IOException e) {
                    Log.e(TAG,"Bundled game missing",e);
                    return blocked();
                }
            }
            @Override public void onPageFinished(WebView view, String url) {
                if (URL.equals(url) && view==game) {if(loading!=null)loading.setVisibility(View.GONE);safeBoot=false;lifecycle(foreground);}
            }
            @Override public boolean onRenderProcessGone(WebView view, RenderProcessGoneDetail detail) {
                Log.e(TAG,"WebView renderer stopped; crash="+detail.didCrash());
                if (picker!=null) { picker.onReceiveValue(null); picker=null; }
                if (view==game) { game=null; showRecovery(view); }
                return true;
            }
        });
        game.setWebChromeClient(new WebChromeClient() {
            @Override public boolean onConsoleMessage(ConsoleMessage message) {
                Log.d(TAG, message.messageLevel()+": "+message.message()+" @"+message.lineNumber());
                return true;
            }
            @Override public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback, FileChooserParams params) {
                if (picker!=null || pendingExport!=null) { callback.onReceiveValue(null); return true; }
                picker=callback;
                Intent i=new Intent(Intent.ACTION_OPEN_DOCUMENT);
                i.addCategory(Intent.CATEGORY_OPENABLE);
                // GLB providers often report application/octet-stream; the game validates format/size.
                i.setType("*/*");
                i.putExtra(Intent.EXTRA_ALLOW_MULTIPLE,false);
                try { startActivityForResult(i,IMPORT); }
                catch (RuntimeException e) { picker=null; callback.onReceiveValue(null); notifyUser("Seletor de arquivos indisponível."); }
                return true;
            }
        });
        game.addJavascriptInterface(new SaveExport(), "OutlandAndroid");
        game.loadUrl(URL);
    }

    private void showRecovery(WebView old) {
        LinearLayout root=new LinearLayout(this);
        root.setOrientation(LinearLayout.VERTICAL);root.setPadding(32,32,32,32);
        root.setBackgroundColor(Color.rgb(17,26,25));
        TextView text=new TextView(this);text.setTextColor(Color.WHITE);
        text.setText("O renderizador foi encerrado. Verifique o Android System WebView. Reabra o jogo para recuperar o último save.");
        Button retry=new Button(this);retry.setText("Reabrir no modo seguro");retry.setOnClickListener(v->{safeBoot=true;openGame();});
        root.addView(text);root.addView(retry);setContentView(root);old.destroy();
    }

    private void lifecycle(boolean active) {
        if (game!=null) game.evaluateJavascript(
            "if(window.__outlandMobileLifecycle)window.__outlandMobileLifecycle("+active+");",null);
    }
    @Override protected void onResume() {
        super.onResume();foreground=true;
        if(game!=null) {game.onResume();lifecycle(true);}
        immersive();
    }
    @Override protected void onPause() {
        foreground=false;lifecycle(false);
        try { Vibrator v=(Vibrator)getSystemService(VIBRATOR_SERVICE);if(v!=null)v.cancel(); }catch(RuntimeException ignored){}
        if(game!=null)game.onPause();
        super.onPause();
    }
    @Override public void onWindowFocusChanged(boolean focused) {
        super.onWindowFocusChanged(focused);if(focused)immersive();
    }
    @Override public void onBackPressed() {
        if(game==null){finish();return;}
        game.evaluateJavascript("Boolean(window.__outlandMobileBack&&window.__outlandMobileBack())",result->{
            if(!"true".equals(result)&&!isFinishing())
                new AlertDialog.Builder(this).setTitle("Sair do OUTLAND?")
                    .setNegativeButton("Cancelar",null).setPositiveButton("Sair",(d,w)->finish()).show();
        });
    }

    private final class SaveExport {
        @JavascriptInterface public String diagnosticInfo() {
            try {
                ActivityManager am=(ActivityManager)getSystemService(ACTIVITY_SERVICE);
                ActivityManager.MemoryInfo mem=new ActivityManager.MemoryInfo();
                if(am!=null)am.getMemoryInfo(mem);
                JSONObject j=new JSONObject();
                j.put("androidSdk",Build.VERSION.SDK_INT);
                android.content.pm.PackageInfo web=WebView.getCurrentWebViewPackage();
                if(web!=null)j.put("webViewVersion",web.versionName);
                j.put("systemAvailableBytes",mem.availMem);
                j.put("systemTotalBytes",mem.totalMem);
                j.put("lowMemory",mem.lowMemory);
                j.put("appNativeHeapBytes",Debug.getNativeHeapAllocatedSize());
                return j.toString();
            }catch(Exception e){return "{}";}
        }

        @JavascriptInterface public void haptic(String kind) {
            final int duration;
            if ("hit".equals(kind)) duration=24;
            else if ("hurt".equals(kind)) duration=55;
            else if ("gather".equals(kind)) duration=18;
            else if ("dodge".equals(kind)) duration=12;
            else return;
            runOnUiThread(()->{
                if(!foreground||game==null||isFinishing()||!URL.equals(game.getUrl()))return;
                final long now=SystemClock.elapsedRealtime();
                if(now-lastHapticAt<100)return;
                lastHapticAt=now;
                try {
                    Vibrator vibrator=(Vibrator)getSystemService(VIBRATOR_SERVICE);
                    if(vibrator!=null&&vibrator.hasVibrator())
                        vibrator.vibrate(VibrationEffect.createOneShot(duration,VibrationEffect.DEFAULT_AMPLITUDE));
                }catch(RuntimeException e){Log.d(TAG,"Haptic unavailable");}
            });
        }
        @JavascriptInterface public boolean safeMode() { return safeBoot; }
        @JavascriptInterface public void exportJson(String name, String json) {
            // Only the bundled trusted page may navigate in this WebView.
            if (json==null || json.length()>MAX_EXPORT ||
                !("outland-save.json".equals(name)||"outland-recovery-raw.json".equals(name)||"outland-diagnostics.json".equals(name))) return;
            byte[] bytes=json.getBytes(StandardCharsets.UTF_8);
            if(bytes.length>MAX_EXPORT)return;
            runOnUiThread(()->{
                if(!foreground||game==null||!URL.equals(game.getUrl())||pendingExport!=null||picker!=null)return;
                pendingExport=bytes;
                Intent i=new Intent(Intent.ACTION_CREATE_DOCUMENT);
                i.addCategory(Intent.CATEGORY_OPENABLE);i.setType("application/json");
                i.putExtra(Intent.EXTRA_TITLE,name);
                try{startActivityForResult(i,EXPORT);}
                catch(RuntimeException e){pendingExport=null;notifyUser("Não foi possível abrir o seletor.");}
            });
        }
    }
    @Override protected void onActivityResult(int request,int result,Intent data) {
        super.onActivityResult(request,result,data);
        Uri uri=result==RESULT_OK&&data!=null?data.getData():null;
        if(uri!=null&&!"content".equals(uri.getScheme()))uri=null;
        if(request==IMPORT){
            ValueCallback<Uri[]> cb=picker;picker=null;
            if(cb!=null)cb.onReceiveValue(uri==null?null:new Uri[]{uri});
        }else if(request==EXPORT){
            byte[] bytes=pendingExport;pendingExport=null;
            if(uri!=null&&bytes!=null){
                final Uri destination=uri;
                new Thread(()->{
                    try(OutputStream out=getContentResolver().openOutputStream(destination,"wt")){
                        if(out==null)throw new IOException("No output stream");
                        out.write(bytes);out.flush();runOnUiThread(()->notifyUser("Arquivo exportado."));
                    }catch(IOException|SecurityException e){runOnUiThread(()->notifyUser("Falha ao exportar partida."));}
                },"outland-save-export").start();
            }
        }
    }
    private void notifyUser(String message){if(!isFinishing())Toast.makeText(this,message,Toast.LENGTH_SHORT).show();}
    @Override protected void onDestroy(){
        if(picker!=null){picker.onReceiveValue(null);picker=null;}
        pendingExport=null;
        if(game!=null){game.removeJavascriptInterface("OutlandAndroid");game.destroy();game=null;}
        super.onDestroy();
    }
}
