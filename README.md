# Round Trip

Scheduled rides with a driver you know, at a price that never surges. A phone web app for riders and families, drivers, and the Round Trip team.

## What it does

- **Riders and families** book weekly rides by voice or by typing ("Mom has therapy at Sentara Martha Jefferson every Thursday at 10"), see a calendar of every upcoming ride, skip single dates, browse driver profiles, and watch today's ride live.
- **Drivers** see today's rides with the rider's needs and phone number, tap "I'm on my way", "I'm at the door", "Picked up" and "Dropped off" (the rider sees each step live), and see their weekly earnings.
- **The team** sees every ride, reassigns drivers, approves new drivers and connects them to a profile.

Fares are $3 a mile plus a $2.50 booking fee. Distances are estimated from Charlottesville-area map points.

## One-time setup

1. **Firebase settings.** Paste your project's `firebaseConfig` into `public/firebase-config.js`:
   `window.FIREBASE_CONFIG = { apiKey: "...", authDomain: "...", projectId: "...", storageBucket: "...", messagingSenderId: "...", appId: "..." };`
2. **Security rules.** In the Firebase console, go to Firestore Database > Rules, replace everything with the contents of `firestore.rules`, and click Publish.
3. **Allow your web address to sign in.** Firebase console > Authentication > Settings > Authorized domains > Add domain: `<your-github-username>.github.io`.
4. **Turn on GitHub Pages.** On GitHub, open the repository > Settings > Pages > Source: **GitHub Actions**. Every push to `main` then publishes the app.
5. **Make yourself a team admin.** Sign up in the app, then in the Firebase console open Firestore Database > `users` > your document, and change `role` from `rider` to `admin`. Reload the app. Go to Drivers and tap "Add the pilot drivers".

## Approving a driver

The driver signs up and picks "Driver". After checking their background and driving record, open People in the team view and choose their profile in "Connect to…". They see their rides immediately.

## Working on the code

```bash
npm install
npm run build
npm run serve
```

Then open http://localhost:5173. To test without touching real data, run the Firebase emulators (`firebase emulators:start --only auth,firestore --project demo-roundtrip`) and set `useEmulator: true` in `public/firebase-config.js`.

## Not built yet

- Automatic texts to families (Twilio)
- Card payments (Stripe)
- Exact driving distances (Google Maps)
