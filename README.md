# Philippines Golf Tour 2027 — tour app

A mobile web app for the 20–26 February 2027 golf trip. It was built from the original slide deck and adds:

- **Itinerary**: a dashboard that changes with the trip. Before it: the countdown, who still needs to add flights, and the journey. During it: the next tee time and today's plan. After it: the leaderboard. Pick any day to see its timeline; tap an activity for directions, who's on a flight, or your tee group. **View all** shows the whole trip.
- **eTravel reminder**: until you land, the dashboard reminds everyone to register on the free, official [etravel.gov.ph](https://etravel.gov.ph) (or the eGovPH app) within 72 hours before arriving in Manila, and to save the QR code. The window is worked out from your own flight into MNL (or the first trip day); the card turns urgent once it opens. **I've done it** is remembered on that phone.
- **Currency**: pesos to and from Australian dollars or Indian rupees, using the European Central Bank's daily rate (from frankfurter.dev, no key needed). Each phone remembers its currency and the last rate, so it works without signal.
- **Group chat**: realtime messages with a 📍 button that sends your current location as a map card.
- **Scorecard**: hole-by-hole entry for rounds R1–R3. It works out course handicap (WHS: index × slope/113 + CR − par), strokes per hole by stroke index, net score and Stableford points. A live leaderboard shows Stableford or net totals across all three rounds. Any member can mark any player’s card.
- **Map**: a live Google Map of everyone who turns on location sharing, plus links to every trip venue.
- **Sign in** with an emailed magic link or a 6-digit code, through Supabase Auth.
- You can install it to your phone’s home screen.

Design tokens (colours, type, radii, motion) are at the top of `src/styles.css`; icons are Lucide, through `src/components/Icon.tsx`. Trip facts such as nights and rounds are worked out from `src/data/itinerary.ts` in `src/lib/trip.ts`.

Stack: Vite + React + TypeScript, Supabase (Auth, Postgres, Realtime), Google Maps, hosted on Vercel.

## 1. Supabase

1. Create a project at supabase.com.
2. In **SQL Editor**, paste and run `supabase/migrations/0001_init.sql`.
3. In **Authentication → URL Configuration**, set the Site URL to your Vercel URL, e.g. `https://philippines2027.vercel.app`. Add `http://localhost:5173` to the Redirect URLs.
4. **Sign-in codes (important for the home-screen app):** in **Authentication → Emails**, add `{{ .Token }}` to both the **Magic Link** and **Confirm signup** templates. Email links open in the phone's browser, not the installed app, so people need to type the code.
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
2. Under **Environment Variables**, add `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `GOOGLE_MAPS_API_KEY` and optionally `GOOGLE_MAPS_MAP_ID`.
3. Click Deploy. Then put the production URL into the Supabase Site URL (step 1.3).

## Signing in: tour password

Members sign in with their email and a password. There are no emails or codes.

- **Joining:** on the sign-in screen, enter your email and the shared **tour password**. `api/join` checks the tour password on the server and creates the account. You then have to choose your own password, and after that you set your name and handicap.
- **Afterwards:** sign in with your email and your own password. You can change it any time on the **Me** tab.
- **Forgotten password:** an admin taps **Reset password** on the Admin screen. That sets it back to the tour password, and the member chooses a new one at their next sign-in.

Setup:

1. In Vercel, add `TOUR_JOIN_PASSWORD`, then redeploy. Make it something people can't guess, and share it only in your group chat. It's server-only, so never give it a `VITE_` or `NEXT_PUBLIC_` prefix.
2. In Supabase → **Authentication → Sign In / Providers**, turn **off** "Allow new users to sign up". New accounts can then only be created through the tour-password check. Keep the **Email** provider enabled.
3. Anyone who signed up earlier with an email code should set a password now under **Me → Change password**. Otherwise, reset them from the Admin screen.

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

## Tee times & groups

Run `supabase/migrations/0003_teetimes_push.sql` in the Supabase SQL Editor (after `0002`).

As admin, go to **Me → Admin → Set tee times & groups**. For each round:

1. **Add group.** Each new group defaults to 10 minutes after the previous one.
2. Set its tee time and starting hole (1 or 10), and add notes if you like.
3. Add up to four players.
4. **Notify everyone.** Each person gets a push notification telling them their group and tee time.

Players see their group and tee time on that day's itinerary card and at the top of the scorecard. **Score my group** lets the marker enter every player's score for a hole on one screen. **Full card** switches back to one player's 18-hole card.

## Push notifications

New chat messages and shared locations notify everyone except the sender. Publishing a tee sheet notifies the whole group.

1. Generate keys with `npx web-push generate-vapid-keys`.
2. In Vercel, add `VAPID_PUBLIC_KEY` and `VAPID_PRIVATE_KEY`, then redeploy. The private key is server-only, so never give it a `VITE_` or `NEXT_PUBLIC_` prefix. Sending also needs `SUPABASE_SERVICE_ROLE_KEY`.
3. Each person turns notifications on under **Me → Notifications**.
   - **iPhone:** first add the app to the Home Screen (Share → Add to Home Screen) and open it from there. iOS only allows web push for home-screen apps.
   - **Android/desktop:** works straight from the browser.

## Flights, documents, polls and Today

Run `supabase/migrations/0004_logistics.sql` in the Supabase SQL Editor (after `0003`). It also creates the private `documents` storage bucket.

- **Today card**, at the top of the itinerary:
  - Before the trip: a countdown and your outbound flight.
  - During the trip: today's plan, your tee time and group, any flight you have that day, and the weather forecast for Manila or Angeles City from Open-Meteo, which needs no key. It moves to the very top of the screen while you're away.
  - To preview a trip day, add `?today=2027-02-22` to the URL.
- **Flights** (✈️): each person adds their own flights. One tap adds QF 97 or PR 224. Everyone sees an arrivals board and a "going home" board, and the day-1 card shows who's on each group flight. Admins can delete anyone's entry.
- **Docs** (📄): upload PDFs and photos up to 10 MB each, under Flights, Hotels, Golf, Transport or Other. Shared files are visible to all members; files marked **Only me** are visible to the uploader alone. Files are served through short-lived signed links.
- **Polls** (📊, also next to the chat box): a new poll is posted into the group chat, where people vote in the message, and everyone gets a notification. The creator or an admin can close or delete a poll.

## Course data

`src/data/courses.ts` holds the par and stroke index from each club's card. Three values are still missing, and the scorecard shows a warning until they're filled in:

- **Vista and Mimosa:** course rating and slope. Until you add them, course handicap is just the player's handicap index.
- **Hann Reserve:** stroke index. The current values are placeholders, so shots received per hole will be wrong until you replace them.

When you add a missing value, remove it from that course's `unconfirmed` list.

## Editing the itinerary

All trip content is in `src/data/itinerary.ts`. Photos are in `public/img/`. The return flights are still marked as to be confirmed.

## Shared costs

Run `supabase/migrations/0005_expenses.sql` in the Supabase SQL Editor (after `0004`). Until it's run, the Costs page stays empty and adding a cost shows a message saying so.

- **Costs** (the wallet tile on the dashboard): anyone adds what they spent (green fees, dinners, drinks, transport, tips) in pesos, Australian dollars or rupees, who paid, and who it's split between.
- **Splits:** equally, by shares (e.g. 2 shares for someone who had double, ½ for someone who skipped drinks), or exact amounts that must add up to the total. Shortcuts pick everyone or, on a round day, your tee group.
- **Balances** are added up in pesos using the rate on the day each cost was entered, and shown in each phone's chosen currency (set on the Currency page).
- **Settle up** lists the fewest payments that square everyone. Either person can mark one as paid, and whoever recorded it (or an admin) can undo it.
- The person who added a cost, the person who paid, or an admin can edit or delete it.
- Costs and repayments entered without signal are kept on the phone and sent when it reconnects.
