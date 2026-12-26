# Building Fish Out for Google Play Store (APK / AAB)

Fish Out is fully PWA-compliant and configured for offline Android packaging. Because Google Play `.apk` / `.aab` signing requires **Java JDK 17+ and the Android SDK**, run one of these two methods on your local machine (or CI runner) after exporting the project.

## Option 1: Capacitor (Recommended for Offline Standalone APK / AAB)

```bash
# 1. Install dependencies & build production web bundle
npm install
npm run build

# 2. Install Capacitor Android platform
npm install @capacitor/core @capacitor/cli @capacitor/android
npx cap add android
npx cap sync android

# 3. Open in Android Studio to sign and export APK / AAB
npx cap open android
```

Inside Android Studio:
1. Go to **Build → Generate Signed Bundle / APK...**
2. Select **Android App Bundle (.aab)** for Google Play Console (or **APK** for direct phone testing).
3. Create/choose your release keystore and keep it backed up safely.
4. Upload the `.aab` to Google Play Console (Internal Testing → Production).

## Option 2: Bubblewrap (Trusted Web Activity / TWA from Hosted URL)

If you host Fish Out at an HTTPS URL, Bubblewrap wraps the live PWA directly:

```bash
npm install -g @bubblewrap/cli
bubblewrap init --manifest=https://YOUR_DOMAIN/manifest.webmanifest
bubblewrap build
```

Then upload the generated `app-release-bundle.aab` to Google Play Console and copy the SHA-256 fingerprint into `public/.well-known/assetlinks.json`.

## Included Play Store Readiness Assets
- `public/pwa-192x192.png` (192×192, `purpose: "any"`)
- `public/pwa-512x512.png` (512×512, `purpose: "any"`)
- `public/pwa-maskable-512x512.png` (512×512 with Android safe-zone padding, `purpose: "maskable"`)
- `public/apple-touch-icon.png` (180×180)
- `public/icon.svg` and `public/favicon.ico`
- `capacitor.config.json` (`com.fishout.aquarium`)
- Automatic offline Workbox service worker via `vite-plugin-pwa`
- In-app Install button + Save Backup Export/Restore + WebGL context recovery
