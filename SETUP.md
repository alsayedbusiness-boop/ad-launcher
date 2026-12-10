# Ad Launcher: setup guide

A private web app that only you can log into. It connects your Meta Business Manager and Google Drive and launches ads in bulk without downloading anything.

You need 5 free accounts/tools: **GitHub** (stores the code), **Supabase** (database), **Vercel** (hosts the app), **Google Cloud** (Drive access) and your existing **Meta developer app**.
Set aside about 45 minutes. Do the steps in order.

> Never paste keys into a chat, email or document. They only go into Vercel's "Environment Variables" screen and the app's Settings page.

---

## 1. Supabase (the database)

1. Go to supabase.com → **New project**. Name it `ad-launcher` and pick a region close to you (e.g. Frankfurt). Save the database password somewhere safe (you won't need it often).
2. When it's ready: left menu → **SQL Editor** → **New query**. Open `supabase/schema.sql` from this repository, copy everything, paste it in and click **Run**. You should see "Success".
3. Left menu → **Project Settings** → **API** (or **API Keys**). Note:
   - **Project URL** → this is `SUPABASE_URL`
   - **service_role** key (or **secret** key) → this is `SUPABASE_SERVICE_ROLE_KEY`. Keep it secret: it has full access.

## 2. Vercel (hosting)

1. Go to vercel.com → sign up **with GitHub**.
2. **Add New… → Project** → import the `ad-launcher` repository → don't deploy yet: open **Environment Variables** first.
3. Add these (see `.env.example`):

| Name | Value |
|---|---|
| `APP_PASSWORD` | the password you'll use to log in (long!) |
| `SESSION_SECRET` | a random 64-character string* |
| `ENCRYPTION_KEY` | another random 64-character string* |
| `SUPABASE_URL` | from step 1 |
| `SUPABASE_SERVICE_ROLE_KEY` | from step 1 |
| `CRON_SECRET` | another random string* |
| `META_API_VERSION` | `v24.0` (or the newest version shown in your Meta app dashboard) |

\* To make a random string: go to https://www.random.org/strings/ (length 20, ×4 joined together), or any password manager's generator with 64 characters, letters and digits only.

4. Click **Deploy**. When it finishes, copy your app's address (e.g. `https://ad-launcher-abc.vercel.app`).
5. Add one more variable `APP_URL` = that address (no slash at the end), then **Deployments → ⋯ → Redeploy**.
6. Open the address and log in with your `APP_PASSWORD`.

## 3. Meta: connect your Business Manager

**Recommended: a System User token.** It never expires and sees every client ad account shared into your Business Manager.

1. In your Meta app (developers.facebook.com → My Apps → your app): make sure the **Marketing API** product is added. Note **App ID** and **App Secret** (App settings → Basic) and add them to Vercel as `META_APP_ID` and `META_APP_SECRET`.
2. business.facebook.com → **Business Settings** → **Users → System users** → **Add** (name: `ad-launcher`, role: Admin).
3. With the system user selected → **Assign assets**: add every ad account and Facebook Page you want to launch for (client accounts shared into your Business Manager are listed here too). Give **Full control / Manage**.
4. **Apps** (in Business Settings → Accounts → Apps): make sure your Meta app is connected to the business, and assign the system user to the app.
5. Back on the system user → **Generate new token** → choose your app → token expiration **Never** → tick: `ads_management`, `ads_read`, `business_management`, `pages_show_list`, `pages_read_engagement`, `pages_manage_ads` → **Generate**. Copy the token.
6. In the Ad Launcher app → **Settings → Option B** → paste the token → **Save**. It shows "Connected as ad-launcher".

When you onboard a new client later: assign their ad account and Page to the same system user (step 3). No new token needed.

*(Alternative: "Connect with Facebook" in Settings uses your personal login and must be renewed about every 60 days. For it, in the Meta app add the **Facebook Login** product and add `https://YOUR-APP/api/meta/callback` under Valid OAuth Redirect URIs.)*

## 4. Google Drive

1. console.cloud.google.com → create a project `ad-launcher`.
2. **APIs & Services → Library** → search **Google Drive API** → **Enable**.
3. **APIs & Services → OAuth consent screen** (also called "Google Auth Platform"):
   - User type **External** → app name `Ad Launcher`, your email as support and developer contact.
   - Scopes: add `.../auth/drive.readonly`.
   - Audience/Test users: add your Google email.
   - Then click **Publish app** ("In production"). You stay the only user, but this stops Google from logging you out every 7 days. Google will show an "unverified app" warning when you connect; click **Advanced → Go to Ad Launcher**. That's expected for a private app.
4. **APIs & Services → Credentials → Create credentials → OAuth client ID** → type **Web application**:
   - Authorized redirect URI: `https://YOUR-APP-ADDRESS/api/google/callback`
   - Copy **Client ID** and **Client secret** → add to Vercel as `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` → **Redeploy**.
5. In the app → **Settings → Connect Google Drive** → choose your account → allow. If your creatives are in a client's Drive, make sure that folder is shared with this Google account (Viewer is enough).

## 5. Add your first client

**Clients → Add client**: name, ad account, Facebook Page (Instagram is detected from the Page), Drive folder, website link, naming template, UTM template, and which Advantage+ enhancements to keep off.

## 6. Launch

**Launch** → pick the client → tick ad sets (or duplicate one) → **Add from Drive** → select files → write copy → **Preview** → **Launch**. Ads are created **Paused** by default. The batch page lists every ad ID and has a button to open them in Ads Manager.

**File naming tip:** `hook1_9x16.mp4` + `hook1_4x5.mp4` (+ `hook1_1x1.jpg`) become **one ad** with the right version for Stories/Reels and Feed. Tags understood: `9x16 4x5 1x1 16x9 story reel feed square`.

## 7. Scheduler (scheduled launches, "go live at", automation rules)

1. Supabase → **SQL Editor** → open `supabase/cron.sql` from this repo, replace `YOUR-APP-URL` with your app's address without `https://` (e.g. `ad-launcher-abc.vercel.app`) and `YOUR-CRON-SECRET` (the `CRON_SECRET` value from Vercel), paste and **Run**.
2. Every 5 minutes it will: start scheduled batches, continue running launches, activate ads at their "go live" time, and run automation rules (each rule at most once an hour).

---

## Troubleshooting

- **"(#100) Invalid parameter" on a launch**: open the batch → Log tab shows Meta's exact message. Common causes: the ad set's objective doesn't allow the CTA or link; the Page isn't connected to the ad account; an Advantage+ enhancement name Meta no longer accepts. For the last one, turn off "Send these settings to Meta" in Launch settings and try again.
- **Video stuck "processing"**: Meta can take a few minutes for long videos. Keep the batch page open, or let the scheduler finish it.
- **Google says access expired**: Settings → Reconnect Google Drive (and check step 4.3 "Publish app").
- **Meta API version**: Meta retires versions about every 2 years. If you see "version deprecated", change `META_API_VERSION` in Vercel to the newest one and redeploy.

## Run it on your computer (optional)

```bash
npm install
DEMO_MODE=1 npm run dev
```
Open http://localhost:3000. Password: `demo`. Meta and Drive are simulated.

## Creative analysis (Claude)

The **Creative analysis** page and the **Pre-score** button in the launcher use Claude.

1. Go to https://platform.claude.com → **API keys** → **Create key**.
2. In Vercel → your project → **Settings → Environment Variables**, add `ANTHROPIC_API_KEY` with that key (never paste it anywhere else).
3. **Redeploy**.

Analyses, client notes and the playbook are stored per client in the `settings` table (key `analysis:<client id>`), so no extra SQL is needed.
