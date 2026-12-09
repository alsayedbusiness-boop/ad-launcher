# Ad Launcher

Private bulk ad launcher for Meta (Facebook & Instagram), with creatives pulled straight from Google Drive.

- **Launch:** pick Drive files → auto-group 9:16 / 4:5 / 1:1 versions into one ad → multiple primary texts & headlines → naming & UTM templates → Advantage+ enhancements locked off → paused, active, or "go live at" → launch into many ad sets at once
- **Ad sets:** duplicate an ad set or a whole campaign before launching
- **Existing posts:** launch ads from post IDs to keep likes and comments
- **Review:** feed and story previews, one share link for client approval, per-ad edits in table mode, custom video thumbnails
- **History:** every batch with ad IDs, errors, logs, retry failed, reuse as draft, scheduling
- **Reports:** creative leaderboard per client (spend, CTR, CPM, hook rate, hold rate, CPA, ROAS)
- **Automations:** hourly rules that pause losing ads, with a dry-run test
- **Clients:** one workspace per client with saved defaults; copy library

Setup: see **SETUP.md**. Stack: Next.js on Vercel, Supabase Postgres, Meta Marketing API, Google Drive API.
