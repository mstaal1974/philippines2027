# Philippines Golf Tour 2027 — tour app

A mobile web app for the 20–26 February 2027 golf trip. It was built from the original slide deck and adds:

- **Itinerary**: day-by-day cards with flights, hotels, nights out and the three rounds, plus a Directions button for each place.
- **Group chat**: realtime messages with a 📍 button that sends your current location as a map card.
- **Scorecard**: hole-by-hole entry for rounds R1–R3. It works out course handicap (WHS: index × slope/113 + CR − par), strokes per hole by stroke index, net score and Stableford points. A live leaderboard shows Stableford or net totals across all three rounds. Any member can mark any player’s card.
- **Map**: a live Google Map of everyone who turns on location sharing, plus links to every trip venue.
- **Sign in** with an emailed magic link or a 6-digit code, through Supabase Auth.
- You can install it to your phone’s home screen.

Stack: Vite + React + TypeScript, Supabase (Auth, Postgres, Realtime), Google Maps, hosted on Vercel.

## 1. Supabase

1. Create a project at supabase.com.
2. In **SQL Editor**, paste and run `supabase/migrations/0001_init.sql`.
3. In **Authentication → URL Configuration**, set the Site URL to your Vercel URL, e.g. `https://philippines2027.vercel.app`. Add `http://localhost:5173` to the Redirect URLs.
4. Optional, so people can type the code: in **Authentication → Email Templates → Magic Link**, add `{{ .Token }}` to the template. Typing the code helps when the link opens in a different browser from the home-screen app.
5. Keep it to the touring party. Once everyone has signed in, turn off **Authentication → Sign In / Providers → Allow new users to sign up**. You can also invite people from **Authentication → Users → Invite**.
6. In **Project Settings → API**, copy the Project URL and the `anon` public key.

## 2. Google Maps

In Google Cloud, enable the **Maps JavaScript API** (the live map) and the **Maps Static API** (map previews in chat). Create a browser API key and restrict it to your Vercel domain under HTTP referrers. A Map ID is optional.

Without a key the app still works. Locations then appear as “Open in Google Maps” links instead of maps.

## 3. Run locally

```bash
cp .env.example .env.local   # fill in the values
npm install
npm run dev
```

`npm test` runs the handicap and Stableford tests.

## 4. Deploy on Vercel

1. In vercel.com → **Add New → Project**, import this GitHub repo. Vercel detects the Vite framework, and `vercel.json` sets up the single-page-app routing.
2. Under **Environment Variables**, add `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_GOOGLE_MAPS_API_KEY` and optionally `VITE_GOOGLE_MAPS_MAP_ID`.
3. Click Deploy. Then put the production URL into the Supabase Site URL (step 1.3).

## Admin

Admins see an **Admin: manage members** button on the Me tab. On the Admin screen they can invite people by email, edit anyone's name and handicap, remove members, and delete any chat message. In the chat, admins can also double-tap any message to delete it.

To set it up:

1. In Supabase → SQL Editor, run `supabase/migrations/0002_admin.sql`.
2. Sign in to the app once, then make yourself admin (use your own email):
   ```sql
   update public.profiles set is_admin = true
   where id = (select id from auth.users where email = 'you@example.com');
   ```
3. In Vercel → Settings → Environment Variables, add `SUPABASE_SERVICE_ROLE_KEY`. Copy it from Supabase → Project Settings → API (the `service_role` secret). Then redeploy. Inviting and removing members run through `api/admin/*`, which needs this key. Never give it a `VITE_` prefix, because that would expose it in the browser.

Admin rights can only be given in SQL. Nobody can make themselves admin from the app.

## Course data

`src/data/courses.ts` holds the par and stroke index from each club's card. Three values are still missing, and the scorecard shows a warning until they're filled in:

- **Vista and Mimosa:** course rating and slope. Until you add them, course handicap is just the player's handicap index.
- **Hann Reserve:** stroke index. The current values are placeholders, so shots received per hole will be wrong until you replace them.

When you add a missing value, remove it from that course's `unconfirmed` list.

## Editing the itinerary

All trip content is in `src/data/itinerary.ts`. Photos are in `public/img/`. The return flights are still marked as to be confirmed.
