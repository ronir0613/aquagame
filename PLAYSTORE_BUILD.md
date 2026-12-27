# Building **Fish Out** (by LastVector Game Studio) for Google Play Store (APK / AAB)

This guide covers every step needed to package **Fish Out** into a signed **Android APK** (for direct phone testing) or **Android App Bundle (`.aab`)** (required for Google Play Store publishing), along with every Android technical detail and Google Play policy requirement specific to this game.

---

## 1. Project Snapshot

| Property | Value |
|---|---|
| **Studio** | LastVector Game Studio |
| **App Name** | Fish Out |
| **Android Package ID (`appId`)** | `com.fishout.aquarium` (in `capacitor.config.json`) |
| **Web Output Directory (`webDir`)** | `dist/` |
| **Stack** | React 19, TypeScript, Vite 8, Three.js / React Three Fiber 9, Zustand, Tailwind CSS v4, `vite-plugin-pwa` |
| **Backend (Optional)** | Firebase Authentication (Google Sign-In) + Cloud Firestore (`ai-studio-fishout-5341ffdb-2a0e-4122-9a90-c5d6e87af42a`) |
| **Offline Storage** | `localStorage` (`fish_out_save_v1`, schema v1) + JSON backup export/restore |
| **3D Assets (Bundled Offline)** | `public/models/calico-cat.glb`, `orange-tabby-cat.glb`, `ragdoll-cat.glb`, `tuxedo-cat.glb` (CC0, see `public/models/ATTRIBUTION.md`) |
| **Audio** | Synthesized Web Audio API (no external MP3s required; unlocked on **Enter Aquarium** tap) |
| **Notifications** | In-app toasts + optional Browser `Notification` API (note native Android setup below) |

---

## 2. Prerequisites (Local Machine or CI)

Google Play `.apk` / `.aab` compilation and signing cannot run inside a browser sandbox—you need a local machine (Windows, macOS, or Linux) or CI runner (e.g., GitHub Actions) with:

1. **Node.js 20 LTS or 22 LTS** (with `npm`)
2. **Java JDK 17** (JDK 17 or 21 recommended for modern Gradle / Android Gradle Plugin)
3. **Android Studio** (latest stable) with:
   - Android SDK Platform **35** (Android 15) — *always check Play Console's latest required target API level*
   - Android SDK Build-Tools (matching API 35+)
   - Android SDK Platform-Tools (`adb`)
   - Android SDK Command-line Tools
4. **Google Play Console Developer Account** ($25 one-time registration fee)
5. *(Optional for Method B / TWA)* An **HTTPS production hosting URL** (Firebase Hosting, Vercel, Netlify, or Cloudflare Pages)

Verify your environment:

```bash
node -v       # v20+ or v22+
java -version # 17+
```

---

## 3. Step 0 — Export & Verify the Web Build

After pulling your project from GitHub, run the full verification suite before wrapping for Android:

```bash
npm install
npm test          # Runs all 15 simulation/physics/chemistry/save unit tests
npm run lint      # Runs TypeScript type checking (tsc --noEmit)
npm run build     # Builds production bundle into dist/ (includes icons, Workbox SW, and .glb cat models)
```

Confirm `dist/` contains:
- `dist/index.html`
- `dist/manifest.webmanifest`
- `dist/models/*.glb` (all 4 cat models + `ATTRIBUTION.md`)
- `dist/pwa-192x192.png`, `dist/pwa-512x512.png`, `dist/pwa-maskable-512x512.png`
- `dist/assets/` (JS/CSS chunks)

---

## 4. Choose Your Packaging Method

| Feature | Method A: **Capacitor** (Standalone Native Wrapper) | Method B: **Bubblewrap TWA** (Hosted PWA Wrapper) |
|---|---|---|
| **Works 100% offline immediately on install** | Yes (all assets inside APK/AAB) | First open needs internet (then Workbox caches) |
| **File size** | Larger (bundles `dist/` + `.glb` models) | Very small (~1–3 MB wrapper) |
| **Google Sign-In (`signInWithPopup`)** | **Needs native plugin** (Google blocks OAuth popups in WebViews) | **Works out of the box** (runs in real Chrome) |
| **Push / local notifications** | Needs `@capacitor/local-notifications` for background/native | Works via Chrome Web Notifications |
| **Instant web updates without Play review** | No (requires new `.aab` upload for code changes) | Yes (updating your website updates the app) |
| **Recommended when…** | You want a true standalone Play Store game bundle | You want fastest updates + working web Google Sign-In |

---

## 5. Method A — Capacitor (Standalone Offline APK / AAB)

### 5.1 Install Capacitor & Generate the Android Project

```bash
npm install @capacitor/core @capacitor/cli @capacitor/android
npm install @capacitor/splash-screen @capacitor/status-bar
npx cap add android
npx cap sync android
```

Your existing `capacitor.config.json` already configures:
- `appId`: `com.fishout.aquarium`
- `appName`: `Fish Out`
- `webDir`: `dist`
- `android.allowMixedContent`: `false` (required by Play Store security standards)
- `android.webContentsDebuggingEnabled`: `false` (production safe)
- Splash color `#1d615c` and background `#e6e1d6`

### 5.2 Important Android-Specific Integrations for Fish Out

#### A. Google Sign-In inside Capacitor WebView (Critical!)
Google **blocks** `signInWithPopup` inside standard Android WebViews with a `disallowed_useragent` / popup error. If you ship the Capacitor build with optional Google Sign-In enabled:

1. Install the native Firebase Auth plugin:
   ```bash
   npm install @capacitor-firebase/authentication
   npx cap sync android
   ```
2. In **Firebase Console → Project Settings → Your apps → Add app (Android)**:
   - Package name: `com.fishout.aquarium`
   - Add **all three** SHA-1 (and SHA-256) fingerprints:
     - **Debug keystore** (for local testing)
     - **Release upload keystore** (created in Section 5.5)
     - **Google Play App Signing key** (copied from Play Console → *App integrity → App signing* after first `.aab` upload)
   - Download `google-services.json` and place it in `android/app/google-services.json`.
3. In `src/lib/firebase.ts`, use `@capacitor-firebase/authentication` when running on native Android (`Capacitor.isNativePlatform()`), passing the returned Google `idToken` into `signInWithCredential(auth, GoogleAuthProvider.credential(idToken))`. On web/TWA, continue using `signInWithPopup`.

> If you prefer not to add a native auth plugin yet, use **Method B (Bubblewrap TWA)** where `signInWithPopup` works natively inside Chrome.

#### B. Native Android Notifications (Android 13+ / API 33+)
The browser `Notification` API inside Capacitor WebView may return `unsupported`. To trigger real OS notification shade alerts from the Settings toggles:
1. Install:
   ```bash
   npm install @capacitor/local-notifications
   npx cap sync android
   ```
2. Ensure `android/app/src/main/AndroidManifest.xml` includes:
   ```xml
   <uses-permission android:name="android.permission.POST_NOTIFICATIONS" />
   ```
3. Only request notification permission when the user explicitly toggles **Browser Pop-ups / Device Alerts** inside Settings (matches Google Play's runtime permission UX rule).

#### C. WebGL / 3D Rendering & Hardware Acceleration
Inside `android/app/src/main/AndroidManifest.xml`, verify `<application>` includes:
```xml
android:hardwareAccelerated="true"
android:allowBackup="true"
android:usesCleartextTraffic="false"
```
And on `<activity>`:
```xml
android:screenOrientation="unspecified"
android:configChanges="orientation|keyboardHidden|keyboard|screenSize|locale|smallestScreenSize|screenLayout|uiMode"
```
*(Setting `configChanges` prevents Android from reloading the WebGL scene when the user rotates between portrait and landscape.)*

### 5.3 Update SDK Targets & App Versioning

Open `android/variables.gradle` and `android/app/build.gradle`:

- **`android/variables.gradle`** (check latest Play Console requirement each year):
  ```gradle
  ext {
      minSdkVersion = 24       // Android 7.0+ (good WebGL 2 coverage)
      compileSdkVersion = 35   // Android 15
      targetSdkVersion = 35    // Android 15 (required for Play Store submission)
  }
  ```
- **`android/app/build.gradle`**:
  ```gradle
  android {
      namespace "com.fishout.aquarium"
      defaultConfig {
          applicationId "com.fishout.aquarium"
          versionCode 1        // Must increment by +1 on EVERY Play Store upload
          versionName "1.0.0"  // Human-readable version shown to players
      }
      buildTypes {
          release {
              minifyEnabled false  // Safe default for Capacitor WebView bridges
              shrinkResources false
              proguardFiles getDefaultProguardFile('proguard-android.txt'), 'proguard-rules.pro'
          }
      }
  }
  ```

### 5.4 Replace Launcher Icons & Splash Screen

Generate Android adaptive icons (`mipmap-*` foreground/background) and splash screens from your existing `public/pwa-maskable-512x512.png` and LastVector Game Studio mark:

```bash
npm install -D @capacitor/assets
# Place icon.png (1024x1024), icon-foreground.png, icon-background.png, splash.png (2732x2732) in assets/
npx capacitor-assets generate --android
```

Recommended styling:
- **App icon**: `Fish Out` icon with safe-zone padding (66% inner circle clear).
- **Splash screen**: Pure `#000000` background with your crisp white **LASTVECTOR — GAME STUDIO** logo (matching `StudioIntro.tsx`), or `#1d615c` teal to match `capacitor.config.json`.

### 5.5 Create a Release Keystore (Upload Key)

Create your keystore **once** and store it in a secure backup (password manager + encrypted offline drive). Never commit `.jks` / `.keystore` files or passwords to GitHub!

```bash
keytool -genkey -v \
  -keystore fishout-upload-key.jks \
  -keyalg RSA -keysize 2048 -validity 10000 \
  -alias fishout-key
```

Add `*.jks`, `*.keystore`, and `keystore.properties` to `.gitignore`.

To print your SHA-1 and SHA-256 fingerprints (needed for Firebase Google Sign-In and Asset Links):

```bash
keytool -list -v -keystore fishout-upload-key.jks -alias fishout-key
```

### 5.6 Build Signed APK or AAB

#### Option 1 — Via Android Studio (Easiest)
```bash
npm run build
npx cap sync android
npx cap open android
```
1. Wait for Gradle sync to finish.
2. Go to **Build → Generate Signed Bundle / APK…**
3. Choose:
   - **Android App Bundle (.aab)** → Required for **Google Play Console**.
   - **APK (.apk)** → For sideloading directly onto an Android phone for testing.
4. Select `fishout-upload-key.jks`, enter your passwords and alias (`fishout-key`), select **release**, and click **Create**.
5. Output files:
   - AAB: `android/app/release/app-release.aab`
   - APK: `android/app/release/app-release.apk`

#### Option 2 — Via Gradle CLI (CI / Automated)
Configure signing in `android/app/build.gradle` reading from an untracked `android/keystore.properties`, then run:

```bash
cd android

# Debug APK (quick USB install testing)
./gradlew assembleDebug

# Signed Release APK (direct phone testing)
./gradlew assembleRelease

# Signed Release AAB (Google Play Store upload)
./gradlew bundleRelease
```

Verify the signature before uploading:

```bash
jarsigner -verify -verbose -certs android/app/build/outputs/bundle/release/app-release.aab
# Or for APK:
$ANDROID_HOME/build-tools/35.0.0/apksigner verify --verbose android/app/build/outputs/apk/release/app-release.apk
```

Test installing the release APK directly on a real phone:

```bash
adb install -r android/app/build/outputs/apk/release/app-release.apk
```

---

## 6. Method B — Bubblewrap TWA (Hosted PWA → AAB)

Use this if you host **Fish Out** at an HTTPS domain (e.g., `https://fishout.example.com`). Google Sign-In (`signInWithPopup`) and Web Notifications work natively inside Chrome without extra native plugins.

```bash
# 1. Install Bubblewrap CLI
npm install -g @bubblewrap/cli

# 2. Initialize from your live HTTPS manifest
bubblewrap init --manifest=https://YOUR_DOMAIN/manifest.webmanifest

# 3. Build signed APK & AAB
bubblewrap build
```

This outputs:
- `app-release-bundle.aab` (upload to Google Play Console)
- `app-release-signed.apk` (test on phone)

### Hide the Browser Address Bar (Digital Asset Links)
1. Upload `app-release-bundle.aab` to Play Console (Internal Testing) and let **Play App Signing** generate your app signing key.
2. Copy the **SHA-256 certificate fingerprint** from **Play Console → Setup / Test and release → App integrity → App signing**.
3. Create `public/.well-known/assetlinks.json` and deploy it so it loads at `https://YOUR_DOMAIN/.well-known/assetlinks.json` with HTTP 200 and `Content-Type: application/json`:

```json
[
  {
    "relation": ["delegate_permission/common.handle_all_urls"],
    "target": {
      "namespace": "android_app",
      "package_name": "com.fishout.aquarium",
      "sha256_cert_fingerprints": [
        "AA:BB:CC:DD:...:ZZ"
      ]
    }
  }
]
```

4. Also add `YOUR_DOMAIN` to **Firebase Console → Authentication → Settings → Authorized domains** so Google Sign-In succeeds.

---

## 7. Google Play Store Listing Assets

Prepare these exact assets before submitting in Play Console → **Main store listing**:

| Asset | Exact Requirements | Notes for Fish Out |
|---|---|---|
| **App Icon** | `512 × 512 px`, 32-bit PNG, no transparency, max 1 MB | Use `public/pwa-512x512.png` (verify full-bleed background, no rounded corners pre-cut) |
| **Feature Graphic** | `1024 × 500 px`, PNG or JPEG (no alpha), max 15 MB | Showcase the lit 3D tank, schooling fish, room cat, and clean `Fish Out` + `LastVector Game Studio` mark |
| **Phone Screenshots** | 2–8 screenshots, PNG/JPEG, `16:9` or `9:16`, 320–3840 px | Capture via **Photo Mode** (`P` key or View menu → 2× HD / 4K), plus 1–2 showing Shop / Sculpting / Care |
| **Tablet Screenshots** *(optional)* | 7-inch & 10-inch screenshots (same aspect ratio rules) | Recommended since the responsive layout supports tablets cleanly |
| **Short Description** | Max **80 characters** | e.g., *"Care for a cozy 3D aquarium with live chemistry, sculpting, music & a studio cat."* |
| **Full Description** | Max **4,000 characters** | Highlight live nitrogen/O₂/pH physics, 14 species, free-roam terrain sculpting, 4 real 3D cats, soothing soundscapes, offline play, optional Google cloud backup |
| **Category** | **Games → Simulation** (or Casual) | Matches `manifest.categories` |

---

## 8. Required Google Play Policies & Compliance Checklist

### 8.1 Target API Level & 64-bit / AAB Requirement
- Google Play requires uploading **`.aab` (Android App Bundle)** for all new apps.
- Target the latest required **Android API level** (API **35** / Android 15 as of 2025–2026; check the banner inside Play Console for any newer deadline).
- Keep your `versionCode` strictly increasing on every upload (`1`, `2`, `3`, …).

### 8.2 Closed Testing Requirement (Personal Developer Accounts)
- Personal Play Console accounts created after **November 13, 2023** must run a **Closed Testing** track with at least **12 opted-in testers continuously for 14 days** before applying for **Production** access. *(Check the current requirement inside your Play Console Dashboard; organization accounts are exempt.)*

### 8.3 Privacy Policy (Mandatory)
Host a public, non-editable HTTPS Privacy Policy URL (e.g., GitHub Pages or your studio site) covering:
1. Local device storage (`localStorage`) for offline aquarium saves, preferences, and notification choices.
2. Optional **Google Sign-In / Firebase Authentication** (name, email, user ID, photo URL) and **Cloud Firestore** storage of aquarium save snapshots strictly readable/writable by the signed-in owner.
3. No ads, no analytics trackers, no third-party data selling or sharing.
4. Optional device notification permissions (only requested if enabled in Settings).
5. Contact email for support & data deletion requests (`LastVector Game Studio` support email).

### 8.4 Data Safety Form (Exact Answers for Fish Out)

In Play Console → **App content → Data safety**:

- **Does your app collect or share any of the required user data types?** → **Yes** *(because optional Google Sign-In + Cloud Save stores profile/save data in Firebase)*.
- **Is all user data encrypted in transit?** → **Yes** (HTTPS / TLS via Firebase).
- **Do you provide a way for users to request that their data be deleted?** → **Yes** (see Section 8.5 below).
- **Data types collected (all marked _Optional_ — users can play fully offline without signing in, and _Not shared_ with third parties)**:
  - **Personal info → Name**: Collected, Optional, Purpose: *App functionality, Account management*
  - **Personal info → Email address**: Collected, Optional, Purpose: *App functionality, Account management*
  - **Personal info → User IDs**: Collected, Optional, Purpose: *App functionality, Account management*
  - **App info and performance / Saved game data → Other app activity (or User account save state)**: Collected, Optional, Purpose: *App functionality* (cloud backup/restore)
- **Not collected**: Location, Contacts, Health/Fitness, Financial info, Messages, Photos/Videos, Audio recordings, Files/Docs, Calendar, Advertising ID.

### 8.5 Account & Data Deletion Policy (Required Because of Google Sign-In!)
Google Play **requires** any app that allows account creation/sign-in to provide **both**:
1. An **in-app** way to delete the user's cloud account/data (currently Settings has *Reset aquarium* for local data — before Production submission, add a **Delete Cloud Account & Data** button when signed in that deletes `users/{uid}/aquariums/primary`, `users/{uid}`, and calls `deleteUser(auth.currentUser)`), **AND**
2. A **public web URL** entered in Play Console where users can request deletion of their account and associated Firebase data without reinstalling the app.

### 8.6 Content Rating (IARC), Ads & Target Audience
- **Content Rating Questionnaire**: No violence, no gambling, no profanity, no user-to-user chat, no location sharing. *(Note: fish can die if neglected and enter the Memorial log—this is mild/non-graphic and normally rates **Everyone / PEGI 3 / E**.)*
- **Ads**: Declare **No, my app does not contain ads**.
- **In-app Purchases**: Declare **No** (all coins are earned strictly in-game; no real-money billing).
- **Target Audience**: Recommended **13+** (or **13–15, 16–17, 18+**) unless you specifically intend to complete Google Play **Designed for Families** review (which adds strict restrictions around Google Sign-In and third-party SDKs).
- **Government / News / Financial / Health Apps**: Answer **No** to all.

### 8.7 Android Permissions Audit
Fish Out uses only minimal permissions:
- `android.permission.INTERNET` — optional Google Sign-In, Firebase Cloud Save, and Google Fonts fallback.
- `android.permission.POST_NOTIFICATIONS` *(only if adding `@capacitor/local-notifications`)* — optional aquarium water, feeding, and daily reward reminders on Android 13+.
- **Zero restricted/dangerous permissions**: no Camera, Microphone, Location, Contacts, SMS, Call Log, or External Storage access.

### 8.8 Third-Party Attribution & Licensing
Keep `public/models/ATTRIBUTION.md` in your bundle and optionally link it in Settings or your store description / credits:
- **4 Cat 3D Models (`.glb`)**: CC0 licensed (see `public/models/ATTRIBUTION.md`).
- **Core Open-Source Libraries**: React (MIT), Three.js / React Three Fiber / Drei (MIT), Zustand (MIT), Lucide Icons (ISC), Tailwind CSS (MIT), Firebase JS SDK (Apache-2.0).

---

## 9. Firestore & Play Store Security Verification

Before publishing a live build that connects to Firebase:

1. **Firestore Rules**: Already hardened and deployed from `firestore.rules` (default-deny catch-all, strict owner-only isolation on `/users/{userId}` and `/users/{userId}/aquariums/{tankId}`, verified email check, schema validation, size bounds, `request.time` timestamp integrity).
2. **Authorized Domains & SHA Fingerprints**:
   - In **Firebase Console → Authentication → Settings → Authorized domains**, verify your production web domain (if using TWA) is listed.
   - In **Firebase Console → Project Settings → General**, add Android app `com.fishout.aquarium` with debug, release upload, and Play App Signing SHA-1 & SHA-256 fingerprints (if using Capacitor native auth).
3. **Never commit secrets**: `firebase-applet-config.json` contains public client Firebase identifiers (safe in client bundles), but **never** commit service account JSON keys, `.jks` keystores, or keystore passwords.

---

## 10. Pre-Submission QA Checklist

Test your **release build** (`.apk` from the same code as your `.aab`) on at least one physical Android phone:

- [ ] **LastVector Game Studio intro** displays crisply on pure black and transitions smoothly into **Take care of your aquarium**
- [ ] **Enter Aquarium** unlocks audio immediately (filter hum, water trickle, ambient bubbles, music, and satisfying button click SFX)
- [ ] **Enter silently** keeps the app muted cleanly
- [ ] **Settings → Button Click Sounds** and **Notifications** toggles respond immediately and persist after app restart
- [ ] **3D aquarium & cat `.glb` models** render smoothly with no blank black screen (verify `Eco` graphics quality toggle works well on older phones)
- [ ] **Orientation & Safe Areas**: Top bar and bottom dock respect Android notch, punch-hole camera, and gesture navigation bar in both portrait and landscape
- [ ] **Free-roam terrain sculpting & decoration placement** work cleanly with touch drag (does not conflict awkwardly with camera orbit)
- [ ] **Offline / Airplane Mode**: Force-close app, enable Airplane Mode, reopen — aquarium loads, simulates, and saves locally with zero crashes
- [ ] **Save Backup Export/Restore**: Export JSON and restore works cleanly
- [ ] **Optional Google Sign-In**: Sign in, Save to Cloud, Load from Cloud, and Sign out all succeed (verify **no** popup block!)
- [ ] **App switcher / backgrounding**: Backgrounding pauses simulation/saves cleanly; returning resumes WebGL without losing context (or recovers gracefully)
- [ ] **Performance**: No ANR dialogs, no severe thermal throttling, reasonable memory usage

---

## 11. Releasing Future Updates

1. Increment `versionCode` (e.g., `1` → `2`) and `versionName` (e.g., `"1.0.0"` → `"1.0.1"`) in `android/app/build.gradle`.
2. Run:
   ```bash
   npm test
   npm run lint
   npm run build
   npx cap sync android
   ```
3. Build a new signed `app-release.aab` using the **same upload keystore** (`fishout-upload-key.jks`).
4. Upload to Play Console → **Internal Testing** → verify on a device → promote to **Closed Testing** / **Production** (consider a staged rollout like 20% → 50% → 100%).

---

## 12. Play Store Readiness Assets Already Included

- `capacitor.config.json` (`com.fishout.aquarium`)
- `public/pwa-192x192.png` (192×192, `purpose: "any"`)
- `public/pwa-512x512.png` (512×512, `purpose: "any"`)
- `public/pwa-maskable-512x512.png` (512×512 maskable safe-zone icon)
- `public/apple-touch-icon.png` (180×180)
- `public/icon.svg` and `public/favicon.ico`
- `public/models/*.glb` + `public/models/ATTRIBUTION.md` (offline-bundled CC0 cat models)
- `firestore.rules` + `firebase-blueprint.json` (hardened owner-isolated cloud save rules)
- Automatic Workbox offline caching via `vite-plugin-pwa`
- In-app JSON Save Backup Export/Restore + WebGL context recovery + Eco graphics mode
