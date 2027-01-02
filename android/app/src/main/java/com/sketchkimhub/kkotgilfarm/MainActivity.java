package com.sketchkimhub.kkotgilfarm;

import android.os.Bundle;
import android.webkit.WebView;

import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        // Register before the bridge starts so the web layer can call InAppReview.requestReview.
        registerPlugin(InAppReviewPlugin.class);
        registerPlugin(InstallReferrerPlugin.class);
        super.onCreate(savedInstanceState);
    }

    @Override
    public void onPause() {
        // AdMob 전면 광고는 별도 Activity 를 띄운다. KeepRunning=true 이면 WebView JS 가
        // 계속 돌아 배경음악이 광고와 겹치므로, pause 직전에 웹 쪽에 무음을 알린다.
        notifyGameAudio("pause");
        super.onPause();
    }

    @Override
    public void onResume() {
        super.onResume();
        notifyGameAudio("resume");
    }

    private void notifyGameAudio(String state) {
        try {
            if (getBridge() == null) return;
            WebView webView = getBridge().getWebView();
            if (webView == null) return;
            webView.evaluateJavascript(
                "window.__flowerFarmNativeAudio&&window.__flowerFarmNativeAudio('" + state + "')",
                null
            );
        } catch (Throwable ignored) {
            // 오디오 알림 실패가 액티비티 전환을 막으면 안 된다.
        }
    }
}
