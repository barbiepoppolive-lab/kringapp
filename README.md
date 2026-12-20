# Kring Android shell (versionCode 12+)

A Trusted Web Activity that opens the live web app at https://kringapp.com/app/. No web files are bundled,
so the Play Store app always shows the current site. Package `com.kringapp.app`.

Built by `.github/workflows/android.yml` (unsigned). Signing happens off GitHub with the upload key; the key is never stored here.
Full-screen (no browser bar) depends on https://kringapp.com/.well-known/assetlinks.json listing the Play signing key.
