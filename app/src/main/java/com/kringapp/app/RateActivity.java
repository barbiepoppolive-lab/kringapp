package com.kringapp.app;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;

import com.google.android.play.core.review.ReviewInfo;
import com.google.android.play.core.review.ReviewManager;
import com.google.android.play.core.review.ReviewManagerFactory;

/**
 * vc14 (24 Dec 2026): the web app's Rate button (only shown by the website after a daily claim etc.) opens
 * kringrate://rate. This shows Google's own star sheet (Play In-App Review API) over Kring and closes again.
 * Google decides whether the sheet appears (quota); we can't see if a member rated. If Play can't give a sheet
 * at all, the Play Store page opens instead, so the tap is never wasted.
 */
public class RateActivity extends Activity {
    private boolean finished;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        if (savedInstanceState != null) { done(); return; }
        try {
            ReviewManager manager = ReviewManagerFactory.create(this);
            manager.requestReviewFlow().addOnCompleteListener(req -> {
                if (!req.isSuccessful()) { openStore(); return; }
                ReviewInfo info = req.getResult();
                manager.launchReviewFlow(this, info).addOnCompleteListener(r -> done());
            });
        } catch (Throwable t) {
            openStore();
        }
    }

    private void openStore() {
        String id = getPackageName();
        try {
            startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse("market://details?id=" + id)).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
        } catch (ActivityNotFoundException e) {
            try { startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse("https://play.google.com/store/apps/details?id=" + id))); } catch (Throwable ignored) { }
        }
        done();
    }

    private void done() {
        if (finished) return;
        finished = true;
        finish();
        overridePendingTransition(0, 0);
    }
}
