# Kring Android shell (versionCode 12+)

A Trusted Web Activity that opens the live web app at https://kringapp.com/app/. No web files are bundled,
so the Play Store app always shows the current site. Package `com.kringapp.app`.

Built by `.github/workflows/android.yml` (unsigned). Signing happens off GitHub with the upload key; the key is never stored here.
Full-screen (no browser bar) depends on https://kringapp.com/.well-known/assetlinks.json listing the Play signing key.

## versionCode 13 (1.4.0): invite codes survive a Play install
The launcher icon opens `StartActivity` first. On the first launch only it reads the Google Play Install Referrer
(max 1.5 s), keeps only `ref`, `join`, `src`, `utm_medium`, `utm_campaign` (+ the link's `utm_source` as `utm_content=play_<source>`),
each with a strict pattern (`ReferrerParser`), adds them to the start URL and opens the usual TWA launcher.
`utm_source=twa` is never replaced. Store link for invites:
`https://play.google.com/store/apps/details?id=com.kringapp.app&referrer=ref%3D<CODE>%26utm_source%3Dinvite`

## versionCode 14 (1.5.0): one-tap star rating
Start URL now carries `kv=14`. The web app's Rate button (playApp.ts, branch rate-nudge-24dec) opens
`intent://rate#Intent;scheme=kringrate;package=com.kringapp.app;end` when kv>=14. `RateActivity` (see-through) shows Google's
Play In-App Review star sheet over Kring and closes. Google may not show it (quota); if Play can't make a sheet the Play page opens.
Older shells (no kv) keep the Play Store page link.
