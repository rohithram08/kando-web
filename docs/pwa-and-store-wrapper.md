# PWA & App Store Wrapper Guide

## 1. Android Play Store (Trusted Web Activity / Bubblewrap)

Kando Japanese ships ready for an Android **Trusted Web Activity (TWA)** wrapper:
- Web App Manifest: `public/manifest.json` (`192x192`, `512x512`, `512x512 maskable` PNGs in `public/icons/`)
- Digital Asset Links: `public/.well-known/assetlinks.json` (served with `Content-Type: application/json; charset=utf-8` via `vercel.json`)
- Bubblewrap Config: `twa-manifest.json` (`packageId: com.kandojapanese.app`, `host: www.kandojapanese.cyou`)

### Steps to Build & Publish on Google Play
1. **Prerequisites:** Install JDK 17+, Android SDK build-tools, and `@bubblewrap/cli` (`npm i -g @bubblewrap/cli`).
2. **Generate upload keystore & get SHA-256 fingerprint:**
   ```bash
   bubblewrap update
   bubblewrap build
   ```
   (When prompted, create `android-upload-keystore.jks` — **never commit `.jks` or key passwords to git**.)
3. **Update `public/.well-known/assetlinks.json`:**
   - Replace `REPLACE_WITH_PLAY_APP_SIGNING_SHA256_FINGERPRINT` with the **Google Play App Signing** SHA-256 certificate fingerprint from **Play Console → Setup → App integrity** (and optionally your local upload key fingerprint for local testing).
   - Deploy `kando-web` and verify `curl -sI https://www.kandojapanese.cyou/.well-known/assetlinks.json` returns `200` and `application/json`.
4. **Google Play Console:** One-time `$25` USD developer registration fee; upload the signed `.aab` (`app-release-bundle.aab`).

---

## 2. Apple App Store (Capacitor / Native Considerations)

- **Important Apple App Review Guideline 4.2 (Minimum Functionality):** Apple routinely rejects apps that are only a thin web wrapper around a website without native iOS value.
- If targeting iOS App Store, wrap with **Capacitor** (`@capacitor/core`, `@capacitor/ios`) and add genuine native integrations (e.g., native Push Notifications / local study reminders via `@capacitor/local-notifications`, native Haptics via `@capacitor/haptics`, and offline audio/SRS caching), plus Apple's `$99/year` Developer Program membership.

---

## 3. Pre-Submission Asset & Licence Checklist

Before submitting to either store, resolve the remaining items tracked in `docs/data-licences.md` and `docs/data-provenance.md`:
- [ ] **`public/models/hana-sensei.glb`:** Exported via `Khronos glTF Blender I/O v4.2.57` without VRM license metadata (`VRM`/`VRMC_vrm` absent). Confirm original VRoid Studio / BOOTH commercial-use receipt or replace with a verified VRoid default sample.
- [ ] **Legacy N1/N2 Vocabulary (`content/vocabulary/n{1,2}.json`):** POS tags normalized on `2026-12-14`; regenerate word list from an official JMdict XML snapshot (`ftp.edrdg.org`) if upstream list provenance cannot be verified.
- [ ] **Koe Lab & Beta Translations:** Confirm Groq data-handling / minors policy (`docs/koe-lab.md`) and native-teacher review for `koeLabTips.json` (`KOE_TIPS_REVIEWED`).
