package com.sketchkimhub.kkotgilfarm;

import androidx.appcompat.app.AppCompatActivity;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.google.android.play.core.review.ReviewManager;
import com.google.android.play.core.review.ReviewManagerFactory;

/**
 * Google Play In-App Review (Play Core review 2.x).
 * Play decides whether the sheet is shown. This plugin never asks a
 * pre-screen question, never grants a reward, and never surfaces a failure.
 */
@CapacitorPlugin(name = "InAppReview")
public class InAppReviewPlugin extends Plugin {

    @PluginMethod
    public void requestReview(PluginCall call) {
        AppCompatActivity activity;
        try {
            activity = getActivity();
        } catch (Throwable ignored) {
            finishQuietly(call);
            return;
        }
        if (activity == null) {
            finishQuietly(call);
            return;
        }
        activity.runOnUiThread(() -> startReviewFlow(activity, call));
    }

    private void startReviewFlow(AppCompatActivity activity, PluginCall call) {
        try {
            if (activity.isFinishing() || activity.isDestroyed()) {
                finishQuietly(call);
                return;
            }
            ReviewManager manager = ReviewManagerFactory.create(activity);
            manager.requestReviewFlow().addOnCompleteListener(task -> {
                try {
                    if (!task.isSuccessful() || task.getResult() == null || activity.isFinishing() || activity.isDestroyed()) {
                        finishQuietly(call);
                        return;
                    }
                    manager.launchReviewFlow(activity, task.getResult()).addOnCompleteListener(flow -> finishQuietly(call));
                } catch (Throwable ignored) {
                    finishQuietly(call);
                }
            });
        } catch (Throwable ignored) {
            finishQuietly(call);
        }
    }

    private void finishQuietly(PluginCall call) {
        try {
            if (call != null && !call.isReleased()) call.resolve();
        } catch (Throwable ignored) {
            // The review sheet is optional. Never show an error.
        }
    }
}
