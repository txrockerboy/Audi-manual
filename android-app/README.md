# Android app

A small Android app that opens the manual site (https://txrockerboy.github.io/Audi-manual/) full screen,
with its own icon. It's built with [Capacitor](https://capacitorjs.com/). The password lock, encryption
and offline saving all come from the website itself, so nothing about them changes here.

## Getting the app

Every change in this folder is built by GitHub Actions (`.github/workflows/android.yml`) and published
as a release. The newest APK is always at:

https://github.com/txrockerboy/Audi-manual/releases/latest/download/AudiManual.apk

1. Open that link on the Android phone (Chrome is fine) and let it download.
2. Tap the downloaded file. If Android says installs from this source aren't allowed, tap **Settings**,
   turn on **Allow from this source**, then go back.
3. Tap **Install**. If Play Protect warns about an unknown app, tap **More details → Install anyway**.
4. Open **Audi Manual** and unlock with the usual password.

To update, install a newer APK the same way; it replaces the old one and keeps saved manuals.

## Notes

- `www/` only holds a fallback page shown when the phone is offline on the very first launch.
- Builds are signed with `android/app/sideload.keystore` so updates install over each other. To use a
  private key instead, add repository secrets and pass them as `ANDROID_KEYSTORE_FILE`,
  `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS` and `ANDROID_KEY_PASSWORD` in the workflow.
- Keep this private: the manuals are copyrighted, so it isn't meant for the Play Store.
