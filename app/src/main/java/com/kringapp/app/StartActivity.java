package com.kringapp.app;

import android.app.Activity;
import android.content.Intent;
import android.content.SharedPreferences;
import android.net.Uri;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;

import com.android.installreferrer.api.InstallReferrerClient;
import com.android.installreferrer.api.InstallReferrerStateListener;
import com.google.androidbrowserhelper.trusted.LauncherActivity;

/**
 * vc13: the launcher icon opens this first. On the first launch after install it asks Google Play for the install
 * referrer (at most 1.5 s), adds the allowed keys (ref, join, src, utm_*) to the start URL, then hands over to the
 * usual Trusted Web Activity launcher. Every later launch hands over at once. Shows only the app's background colour.
 */
public class StartActivity extends Activity {
    static final String PREFS = "kring_start";
    static final String KEY_DONE = "referrer_done";
    static final String KEY_TRIES = "referrer_tries";
    static final long TIMEOUT_MS = 1500;
    static final int MAX_TRIES = 3;

    private final Handler main = new Handler(Looper.getMainLooper());
    private InstallReferrerClient client;
    private boolean handedOver;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        SharedPreferences p = getSharedPreferences(PREFS, MODE_PRIVATE);
        if (savedInstanceState != null || p.getBoolean(KEY_DONE, false)) { handOver(null); return; }

        // Count the try up front, so a crash inside the referrer library can never block the app on every launch.
        int tries = p.getInt(KEY_TRIES, 0) + 1;
        p.edit().putInt(KEY_TRIES, tries).putBoolean(KEY_DONE, tries >= MAX_TRIES).apply();

        main.postDelayed(() -> handOver(null), TIMEOUT_MS);   // slow or missing Play services: open normally
        try {
            client = InstallReferrerClient.newBuilder(this).build();
            client.startConnection(new InstallReferrerStateListener() {
                @Override public void onInstallReferrerSetupFinished(int code) {
                    String raw = null;
                    if (code == InstallReferrerClient.InstallReferrerResponse.OK) {
                        try { raw = client.getInstallReferrer().getInstallReferrer(); } catch (Throwable ignored) { /* open normally */ }
                        markDone();
                    } else if (code == InstallReferrerClient.InstallReferrerResponse.FEATURE_NOT_SUPPORTED
                            || code == InstallReferrerClient.InstallReferrerResponse.DEVELOPER_ERROR) {
                        markDone();   // not a Play install / no Play Store: nothing will ever come
                    }
                    final String r = raw;
                    main.post(() -> handOver(r));
                }
                @Override public void onInstallReferrerServiceDisconnected() { main.post(() -> handOver(null)); }
            });
        } catch (Throwable t) {
            handOver(null);
        }
    }

    private void markDone() {
        getSharedPreferences(PREFS, MODE_PRIVATE).edit().putBoolean(KEY_DONE, true).apply();
    }

    private void handOver(String rawReferrer) {
        if (handedOver) return;
        handedOver = true;
        main.removeCallbacksAndMessages(null);
        if (client != null) { try { client.endConnection(); } catch (Throwable ignored) { } }

        Intent i = new Intent(this, LauncherActivity.class);
        String base = getString(R.string.start_url);
        String url = ReferrerParser.merge(base, rawReferrer);
        if (url != null && !url.equals(base)) { i.setAction(Intent.ACTION_VIEW); i.setData(Uri.parse(url)); }
        i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        startActivity(i);
        overridePendingTransition(0, 0);
        finish();
    }
}
