# Building Utilities Meter

A responsive, Arabic RTL web app for tracking a building's shared electricity meter, splitting monthly bills among occupied apartments, tracking balances, and recording payments. The frontend is built with React and Vite; Firebase Authentication and Cloud Firestore provide owner sign-in and shared cloud data.

**Live app:** https://building-electric-meter.web.app/

## Features

- Arabic right-to-left interface for desktop, tablet, and mobile.
- Read-only access for residents; signed-in users can edit building information.
- Shared meter readings and monthly bill calculations.
- Configurable apartment names, number of apartments, and price per kWh.
- Per-month occupied/vacant apartment settings and fair bill splitting among occupied apartments.
- Reading history with per-apartment monthly due and payment status.
- Record a monthly payment or undo an assigned monthly payment from History.
- Record general payments from Balances. General payments are applied to the oldest monthly dues first; any remainder continues to later months and then becomes a credit.
- Apartment-level overall balances and payment history.
- Firestore live updates, IndexedDB persistence where supported, and a browser-local snapshot for faster repeat visits.
- In-app payment confirmation dialogs and recoverable loading/error messages.

## Technology and project structure

- React 18, Vite 5, MobX, and `mobx-react-lite`.
- Firebase Web SDK 10: Authentication and Firestore.
- `src/App.jsx` — application shell and active-tab selection.
- `src/store.js` — Firebase startup, local cache, authentication, data model, calculations, and actions.
- `src/firebase.js` — Firebase web configuration and the `buildings/main` Firestore document path.
- `src/components/` — application header, login dialog, home, balances, history, management, navigation, confirmation dialog, and toast components.
- `src/styles.css` — design system and responsive layout.
- `firestore.rules` — Firestore access rules deployed by the Firebase CLI.
- `firebase.json` — Firebase Hosting serves the Vite `dist/` build and points to the Firestore rules file.

The `functions/` and `dataconnect/` folders may contain Firebase CLI scaffolding. The current app does not require Cloud Functions or Data Connect to build or deploy Hosting.

## Requirements

- Node.js 18 or newer (an active LTS release is recommended).
- npm (included with Node.js).
- A Firebase project with a Firestore database and Email/Password Authentication enabled.
- Firebase CLI for deployment: use `npx firebase-tools ...` from this project; global installation is optional.
- Git and a GitHub account only if you plan to publish the source repository.

## Run locally

From the project folder:

```powershell
npm install
npm run dev
```

Open the local URL printed by Vite, usually http://localhost:5173. Use `npm run dev` (not `npm dev`).

To create and inspect a production build locally:

```powershell
npm run build
npm run preview
```

The production output is written to `dist/`. Vite currently prints a large JavaScript chunk advisory; the build can still succeed normally.

## Firebase setup

The deployed app is configured for Firebase project `building-electric-meter`. Its web configuration is in `src/firebase.js`; the web API key and app IDs in that file identify the Firebase project and are not owner credentials. Do not put owner passwords, service-account JSON files, or private keys in source control.

To connect a new Firebase project instead:

1. Open the [Firebase Console](https://console.firebase.google.com/) and create/select a project.
2. Add a Web app in **Project settings → General → Your apps** and copy its Firebase web config into `src/firebase.js`.
3. In **Build → Firestore Database**, create the **(default)** database. An empty database is sufficient; the app creates the `buildings/main` document when the owner signs in if it does not exist.
4. Choose a region close to the building's users. Firestore database location cannot normally be changed after creation.
5. In **Build → Authentication → Sign-in method**, enable **Email/Password**.
6. In **Authentication → Users**, create the owner's account. The email/password are managed by Firebase and are not stored in this repository.
7. Add the deployed site domain to **Authentication → Settings → Authorized domains** if Firebase does not add it automatically. For local use, authorize `localhost` if needed.
8. Deploy the app's Firestore rules (see below).

### Data model

The application stores its shared building data in the Firestore document `buildings/main`:

- `buildingName`: building display name.
- `apartments`: array of apartment names.
- `pricePerKwh`: price used for calculating each bill.
- `readings`: ordered cumulative meter readings. A billable month needs a prior reading; the first reading establishes the baseline.
- `paymentRecords`: payment records indexed by apartment. Month-specific records include a `readingId`. Older/general records without a month assignment are allocated to oldest unpaid dues first for display and balance allocation.

Do not manually create the document unless needed for recovery; signing in as the owner creates the initial defaults when the document is missing and Firestore rules permit writes.

## Firestore security — review before sharing

The current `firestore.rules` intentionally permits anyone to read building data and permits **any authenticated Firebase user** to write it:

```text
allow read: if true;
allow write: if request.auth != null;
```

This lets residents view balances and payments without signing in, but means any person who can create/sign into an account in this Firebase project can edit the building. For a single-owner deployment, restrict writes to the owner's exact Firebase Authentication email before sharing the site. Replace `OWNER_EMAIL@example.com` with the owner's real email in `firestore.rules`:

```text
allow read: if true;
allow write: if request.auth != null
  && request.auth.token.email == "OWNER_EMAIL@example.com";
```

Then deploy the updated rule. Never use a rule that allows all writes publicly. Review whether public access to residents' payment/balance details is acceptable before sharing the app.

Deploy rules only:

```powershell
npx firebase-tools deploy --only firestore:rules
```

## Deploy to Firebase Hosting (Spark/free plan)

Firebase Hosting can serve this static Vite app on the Spark plan within Firebase's current free-tier limits. Avoid deploying Cloud Functions or other paid-plan features if you want to remain on Spark. Service quotas and plan terms can change; check Firebase's current pricing page.

From the project folder:

```powershell
npx firebase-tools login
npx firebase-tools use --add
```

Select the Firebase project that matches `src/firebase.js` and use the `default` alias. Then build and deploy Hosting:

```powershell
npm run build
npx firebase-tools deploy --only hosting
```

Current production URL: https://building-electric-meter.web.app/

For future frontend changes, repeat the build and Hosting deploy commands. For security-rule changes, deploy rules separately with `npx firebase-tools deploy --only firestore:rules`.

## Publish this project to GitHub

GitHub stores the source code; it does not automatically deploy this app. The existing Firebase Hosting site remains the live app unless a separate deployment workflow is configured. The current workspace does not appear to have a Git repository initialized yet.

1. Create a **new empty repository** on GitHub (for example `building-meter-app`). Do not select the options to add a README, `.gitignore`, or license; this README already exists locally.
2. Open PowerShell in the project folder.
3. Check the files Git will include and initialize/commit the source:

```powershell
git status
git init
git branch -M main
git add .
git status
git commit -m "Initial building meter app"
```

4. Before committing, inspect `git status` and confirm that you are not adding secrets, local credentials, or private exports. `.gitignore` excludes `node_modules/`, `dist/`, and `.firebase/`; Firebase web config values are public identifiers, but service-account JSON files and passwords must never be committed.
5. Copy the HTTPS repository URL from GitHub, then connect and push (replace the example URL):

```powershell
git remote add origin https://github.com/YOUR-GITHUB-USERNAME/building-meter-app.git
git remote -v
git push -u origin main
```

GitHub may ask you to authenticate via browser or Git Credential Manager. Do not put a GitHub password or personal access token directly in the remote URL.

After the first push, the usual update workflow is:

```powershell
git status
git add .
git commit -m "Describe the change"
git push
```

Do not commit `node_modules/` or `dist/`; install dependencies with `npm install` and regenerate `dist/` with `npm run build` when deploying.

## Troubleshooting

- **App reports a Firestore connection timeout:** confirm the `(default)` Firestore database exists in the same Firebase project configured in `src/firebase.js`; check internet access and reload.
- **Permission denied:** deploy `firestore.rules` to the same project as the web app and confirm the active rule permits public reads. Owner writes require an authenticated account and, if rules are restricted, the allowed owner email.
- **Owner login fails:** enable Email/Password in Firebase Authentication, verify the account under Authentication → Users, check the authorized domain, and use the Firebase account password (it is not in code).
- **Build works but Hosting shows an old version:** run `npm run build` before `npx firebase-tools deploy --only hosting`, then hard-refresh the browser.
- **History says unpaid after a general payment:** ensure the payment was saved for the same apartment. General payments are applied oldest month first; a month-specific payment is linked to that reading. Partial payments leave a remaining amount.
- **Browser asks for confirmation:** payment confirmation is implemented as an in-app dialog; refresh the latest deployed site if an older browser-cached bundle is still open.
- **`npx firebase login` fails:** use `npx firebase-tools login` (or `npx firebase-tools login --no-localhost` if the browser flow cannot open).

## Notes

- Firestore is the source of truth. IndexedDB and local browser storage improve repeat-load speed but are device/browser-specific and are not backups.
- The first visit on a new browser requires a network request to Firestore.
- Never store owner passwords in this repository. Firebase web configuration is visible in client-side code by design; Firestore rules and Authentication control access.
- The project has no configured automated GitHub deployment workflow. Hosting deployment is currently performed using Firebase CLI commands above.
