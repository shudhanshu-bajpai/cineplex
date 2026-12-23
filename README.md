# CineVerse

A React and Vite trailer browser with Firebase Authentication, Firestore profiles, and a server-side TMDB catalog. The player embeds YouTube trailers. Search and language filters cover the loaded catalog. Visitors can browse titles and play trailers. Signing in unlocks a watchlist and diary saved per account in the current browser.

## Plan a movie night

Open **Movie night**, choose a format and mood, then use **Add a friend** to combine two preferences on one screen. A shared match comes first. If none exists, the page identifies the closest match. **Pick again** cycles through unseen titles. Sign in and save a few titles to filter matches to your watchlist.

Use **Rate** to log a movie or show, with an optional one-to-five-star rating and note. Open **Library → Diary** to edit or remove a record and see genre counts and your average rating. A title can contribute to more than one genre. The library uses local browser storage. Clearing site data removes it.

The recommendation code in [recommendations.js](src/recommendations.js) excludes diary entries and upcoming releases with known future dates. It scores remaining titles by mood overlap, catalog rating, watchlist membership and genre preferences from your ratings. Unrated watches count toward the genre chart without affecting the rating average. Personal notes are excluded from recommendations and bookmarks.

## Run with Firebase

Use Node.js 22 or 24. Run `npm ci`. If you do not have a local `.env`, copy `.env.example` to `.env` and fill in the values.

- Set the Firebase web app values, enable Email/Password authentication and create the default Firestore database.
- Sign-up stores the display name and email in Firebase Authentication and copies the profile to Firestore at `users/{uid}`. Sign-in retries missing profiles. The account menu uses Firebase Authentication. The file `firestore.rules` allows users to create and read their own profile. Merge it with existing rules before deployment to preserve access to unrelated collections.
- Set `TMDB_READ_TOKEN` to the TMDB API read access token without the Bearer prefix. Keep this variable server-side. Without it, the browser shows a small selection of bundled picks.

Run `npm run dev` and open the displayed URL. Restart Vite after changing environment variables. The same process serves the UI and `/api/catalog`.

## Run with isolated local accounts

With Java 21 installed, start the Firebase emulators in one terminal.

```sh
npx firebase-tools@14 emulators:start --only auth,firestore --project demo-cineverse
```

Run `npm run dev:local` in a second terminal. This mode uses local Auth on port 9099 and Firestore on port 8080. It works without production Firebase credentials. Use test accounts only. Reset links appear in the emulator terminal.

## Checks and deployment

- `npm test` checks the catalog handler, player URLs, watchlist privacy and recommendation scoring without network access.
- `npm run test:firebase` checks profile creation and access using the running local emulators.
- `npm run lint` checks JavaScript, JSX and React hooks.
- `npm run build` followed by `npm run preview` serves a production build with the catalog endpoint.

For Vercel, configure the variables in `.env.example` and authorize the deployment domain in Firebase Authentication. Deploy the repository including `api/catalog.js` and `vercel.json`. A static copy of `dist` alone cannot serve the live catalog. Firebase rules are managed separately.
