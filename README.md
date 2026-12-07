# AYVAM AI

**Agricultural Yield & Vision Assistance Management**  
AI-Powered Smart Farming 🌱

## Onboarding authentication setup

The onboarding wizard supports email OTP for new accounts, Firebase Authentication for Google and phone OTP, and username/password sign-in for returning users. New accounts set a password after verification so they can sign in later with their username. Before deployment:

1. Configure email delivery in the backend environment. On Render, use Resend's HTTPS API with `RESEND_API_KEY` and a verified `RESEND_FROM` sender; SMTP is also supported through `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, and optionally `SMTP_FROM` / `SMTP_SECURE` on hosts that permit SMTP egress. For local testing without a provider, set `EMAIL_OTP_DEV_MODE=true`; codes print to the backend terminal. This setting is ignored when `NODE_ENV=production`.
2. To enable Google and phone OTP as additional choices, create a Firebase project, enable Google and Phone in Authentication, and add the development and production web domains to Authorized domains.
3. Copy `website/.env.example` to `website/.env.local` and set the Firebase web app values. Configure the backend with `FIREBASE_SERVICE_ACCOUNT_JSON` or Google Application Default Credentials, and set `FIREBASE_PROJECT_ID` to the same Firebase project. Restart services after changing configuration; never commit service-account credentials.
4. Deploy the website and backend with credentialed API requests enabled. Phone OTP requires Firebase's reCAPTCHA flow and may incur carrier charges.

Farm location choices come from the `india-pincode-lookup` postal directory, so some mandal/village names and administrative boundaries may differ from current local usage. GPS lookup sends coordinates to OpenStreetMap Nominatim; users can instead select each location manually.

## WhatsApp farm alerts

The authenticated **WhatsApp Alerts** settings save opt-in status, an E.164 phone number, alert categories, and frequency in the backend SQLite database. To send real messages, set `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, and `TWILIO_WHATSAPP_NUMBER` in the backend environment. In local development, leaving Twilio credentials unset enables mock delivery; test messages are logged in the backend terminal and identified as mock in the UI. Mock delivery is disabled in production, where missing Twilio credentials return a configuration error. The test-message button sends only after the user has enabled alerts and saved consent.

## Offline crop disease screening

The mobile app and web app can use the on-device Rice, Cotton, and Chilli classifiers without a backend connection. Convert the deployed Keras models with the model environment:

```powershell
.\ml-model\venv\Scripts\python.exe .\ml-model\convert_to_tflite.py
```

The converter verifies each model’s image shape, class labels, and a TFLite smoke inference, then writes quantized `.tflite` files and a manifest under `website/public/models/`. The website build copies the LiteRT.js WASM runtime into `public/litert-wasm/`; for Android, build the website and run `npx cap copy android` from `website` so Capacitor copies these assets into the native app. Production web installs cache the models and WASM runtime with the service worker for subsequent offline visits. Offline logs contain diagnosis metadata only (no image or audio), remain in local storage until authenticated sync succeeds, and are idempotently stored by the backend.

Regional symptom matching supports English (India), Telugu, Hindi, and Tamil. Browser speech recognition availability and offline support depend on the browser/operating system; the transcript can always be entered manually. Image confidence is not calibrated, and combined image/symptom scores are advisory screening signals only.

## Government schemes and fertilizer store

The authenticated Government Schemes directory matches the saved farmer location and selected local farm area against a small set of national and state programmes. Eligibility tags are preliminary only; check current rules, deadlines, notified crops/districts, and applications with the official portal or local agriculture office. Required-document checklists are stored in browser local storage.

The Agri Store provides a sample catalogue for government-depot and partner listings, with server-validated checkout and farmer-scoped order history. Product prices and outlet availability are illustrative demo data, not official MRP, live subsidy quotes, verified sellers, or a connected payment gateway. UPI orders remain pending confirmation; orders saved while offline remain on the device until the backend can accept them. Crop AI can generate a crop-specific fertilizer guide and pass matched products and dosage notes into the cart; confirm the dose against the product label and qualified local advice.
