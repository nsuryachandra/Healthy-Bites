# Healthy Bites — Android (Capacitor) & Google Play Readiness

- **Application ID:** `com.airussolutions.healthybites`
- **App Name:** `Healthy Bites`
- **Developer / Publisher:** `AiRus Solutions`

## Local Build Prerequisites
- **Node.js** 20+ (verified `v24.13.1`)
- **Java JDK 17** (verified Eclipse Adoptium JDK 17)
- **Android Studio + Android SDK** (`ANDROID_HOME` must be set to compile APK/AAB locally)

## Generate & Sync Android Project
```bash
npm run build
npx cap add android   # Run once if android/ folder has not yet been generated
npx cap sync android
npx cap open android
```

## Native Features Integrated
- Status bar color & style synchronized with Light/Dark theme (`@capacitor/status-bar`)
- Branded splash screen hide lifecycle (`@capacitor/splash-screen`)
- Hardware back-button navigation handling (`@capacitor/app`)
- Deep link listener for `com.airussolutions.healthybites://auth/callback` & password recovery
- Keyboard resize handling (`@capacitor/keyboard`)
- External UPI app intent launcher (`upi://pay?...`)
- Opt-in push notifications (`@capacitor/push-notifications`) — **never** prompted on first launch

## Signed Android App Bundle (AAB) Checklist
1. Create a secure upload keystore outside the repository (never commit `.jks` / `.keystore`).
2. Configure signing in `android/app/build.gradle` via environment variables / local keystore properties.
3. Generate adaptive app icon & splash screen assets from `public/favicon.svg` (or final official logo when supplied).
4. In Android Studio: **Build → Generate Signed Bundle / APK → Android App Bundle**.
5. Test on real Android devices across supported API levels: install, login, email deep link, back button, dark mode, QR display, UPI app handoff, receipt upload, offline error banner, push opt-in, logout, account deletion.

## Play Store Listing Template
- **Short description:** Curated 26-day healthy food subscriptions with transparent UPI verification.
- **Full description:** Healthy Bites makes structured 26-day healthy food subscriptions simple. Browse Fruit Boxes, Fresh Juice, and Chicken Bowls, pay directly via UPI, track owner verification in real time, and view confirmed delivery dates inside your personal calendar. Developed and published by AiRus Solutions.
- **Privacy Policy URL:** `https://YOUR_PRODUCTION_DOMAIN/privacy`
- **Account Deletion URL:** `https://YOUR_PRODUCTION_DOMAIN/account-deletion`
- **Data Safety disclosure:** Name, email, phone, delivery addresses, UPI transaction reference (UTR), optional receipt uploads, push token (if opted in). Never collects banking passwords or UPI PINs.
- **Note:** Google Play Store approval is subject to Google's review policies at the submission date and is never guaranteed.
