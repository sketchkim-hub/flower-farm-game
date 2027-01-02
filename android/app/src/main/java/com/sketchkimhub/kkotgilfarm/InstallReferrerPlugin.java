package com.sketchkimhub.kkotgilfarm;

import com.android.installreferrer.api.InstallReferrerClient;
import com.android.installreferrer.api.InstallReferrerStateListener;
import com.android.installreferrer.api.ReferrerDetails;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/**
 * Google Play Install Referrer. Returns the raw referrer string from the
 * Play Store listing (for example "ref=KKATG2"). Never grants a reward.
 */
@CapacitorPlugin(name = "InstallReferrer")
public class InstallReferrerPlugin extends Plugin {

    @PluginMethod
    public void getReferrer(PluginCall call) {
        InstallReferrerClient client;
        try {
            client = InstallReferrerClient.newBuilder(getContext()).build();
        } catch (Throwable ignored) {
            resolveEmpty(call);
            return;
        }
        try {
            client.startConnection(new InstallReferrerStateListener() {
                @Override
                public void onInstallReferrerSetupFinished(int responseCode) {
                    JSObject ret = new JSObject();
                    try {
                        if (responseCode == InstallReferrerClient.InstallReferrerResponse.OK) {
                            ReferrerDetails details = client.getInstallReferrer();
                            String referrer = details != null ? details.getInstallReferrer() : "";
                            ret.put("ok", true);
                            ret.put("referrer", referrer == null ? "" : referrer);
                        } else {
                            ret.put("ok", false);
                            ret.put("referrer", "");
                        }
                    } catch (Throwable ignored) {
                        ret.put("ok", false);
                        ret.put("referrer", "");
                    } finally {
                        try { client.endConnection(); } catch (Throwable ignored) { /* 연결 종료 실패는 무시 */ }
                        call.resolve(ret);
                    }
                }

                @Override
                public void onInstallReferrerServiceDisconnected() {
                    // Play가 다시 붙을 수 있다. 이번 호출은 이미 끝났거나 곧 끝난다.
                }
            });
        } catch (Throwable ignored) {
            try { client.endConnection(); } catch (Throwable ignored2) { /* 무시 */ }
            resolveEmpty(call);
        }
    }

    private void resolveEmpty(PluginCall call) {
        JSObject ret = new JSObject();
        ret.put("ok", false);
        ret.put("referrer", "");
        call.resolve(ret);
    }
}
