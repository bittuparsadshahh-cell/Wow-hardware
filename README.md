# WOW Hardware (वाओ हार्डवेयर) — Bihar

PWA, no build step. Open `index.html` via any static host (`npx serve .`, Firebase Hosting, Netlify).

## Demo logins
- Admin: `admin` / `wow@12345` (change in Admin → सेटिंग)
- Seller (approved + tick): mobile `9000000001`, OTP is shown on screen
- Sign up as new user/seller with any 10-digit number starting 6–9
- Open two tabs (one seller, one user) — bookings, messages, notices sync live.

## What works in this prototype
Splash, role choice, OTP flow, seller KYC (Aadhaar+PAN, compressed to ≤200KB WebP/JPEG) with admin approval gate,
WOW Verified tick (verified-first ranking), 38 Bihar districts, paginated + debounced (350ms) search,
posts (search/create/edit/fulfil/delete, seller quotes), cart + Parchi photo booking, WOW-BR tracking IDs,
Start/Completion 4-digit OTP, first-accept-wins claim, call/WhatsApp/in-app chat, ratings, digital bill,
admin audit log, listing removal, suspend, reassign, broadcast, commission rules, WOW Sahayak (voice in/out), PWA offline shell.

## NOT production yet — you must do these
1. **Backend**: data currently lives in the browser (localStorage). Replace the `DB` section of `app.js` with Firebase/Supabase.
   `firestore.rules` is provided; deploy with custom claims `role` and `approved`.
2. **Real OTP**: use Firebase Phone Auth or an SMS provider (MSG91/Twilio). The on-screen OTP is demo-only.
3. **Admin auth**: move to Firebase Auth with an `admin` custom claim; never ship a password in client code.
4. **KYC privacy**: Aadhaar/PAN are sensitive. Store in a private bucket (signed URLs, admin-only), get consent, follow DPDP Act rules; do not store full Aadhaar numbers.
5. **Sahayak**: currently keyword matching + browser speech. For human-like neural voice and real understanding, route text to an LLM endpoint and TTS (Google/Azure neural, hi-IN). Bhojpuri is best-effort.
6. **Payments**: UPI is recorded only, no gateway integrated.
7. **Scale to 20k users**: use paginated Firestore queries (`limit(12)` + `startAfter`), the indexes in `firestore.rules`, CDN for images, and load test before launch.

## Android APK
`npm i @capacitor/core @capacitor/cli @capacitor/android && npx cap init "WOW Hardware" in.wowhardware.app --web-dir=.`
then `npx cap add android && npx cap sync && npx cap open android`.
