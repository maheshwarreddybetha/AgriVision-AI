# AYVAM AI

**Agricultural Yield & Vision Assistance Management**  
AI-Powered Smart Farming 🌱

## Onboarding authentication setup

The onboarding wizard supports email OTP for new accounts, Firebase Authentication for Google and phone OTP, and username/password sign-in for returning users. New accounts set a password after verification so they can sign in later with their username. Before deployment:

1. Configure SMTP in the backend environment (`SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, and optionally `SMTP_FROM` / `SMTP_SECURE`) to deliver email verification codes. For local testing without SMTP, set `EMAIL_OTP_DEV_MODE=true`; codes print to the backend terminal. This setting is ignored when `NODE_ENV=production`.
2. To enable Google and phone OTP as additional choices, create a Firebase project, enable Google and Phone in Authentication, and add the development and production web domains to Authorized domains.
3. Copy `website/.env.example` to `website/.env.local` and set the Firebase web app values. Configure the backend with `FIREBASE_SERVICE_ACCOUNT_JSON` or Google Application Default Credentials, and set `FIREBASE_PROJECT_ID` to the same Firebase project. Restart services after changing configuration; never commit service-account credentials.
4. Deploy the website and backend with credentialed API requests enabled. Phone OTP requires Firebase's reCAPTCHA flow and may incur carrier charges.

Farm location choices come from the `india-pincode-lookup` postal directory, so some mandal/village names and administrative boundaries may differ from current local usage. GPS lookup sends coordinates to OpenStreetMap Nominatim; users can instead select each location manually.

## WhatsApp farm alerts

The authenticated **WhatsApp Alerts** settings save opt-in status, an E.164 phone number, alert categories, and frequency in the backend SQLite database. To send real messages, set `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, and `TWILIO_WHATSAPP_NUMBER` in the backend environment. In local development, leaving Twilio credentials unset enables mock delivery; test messages are logged in the backend terminal and identified as mock in the UI. Mock delivery is disabled in production, where missing Twilio credentials return a configuration error. The test-message button sends only after the user has enabled alerts and saved consent.
