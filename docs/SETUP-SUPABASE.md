# Turning on sign-in and the leaderboard

The game runs without any of this (guest mode). These steps connect it to a real
Supabase project (a hosted database plus email sign-in). The free tier is enough.

## Status

Live project `wzihjggnuocsebrwhkws` has the schema and 300 answers loaded (Nov 2026).
End-to-end test passed against it: code sign-in, saving, ranking, one game per day, and
every cheat attempt blocked. Codes from this project are 8 digits; the game accepts 6 to 8.

## 1. Create the project (about 5 minutes, one time)

1. Go to https://supabase.com, sign in, click **New project**. Pick a region near Ithaca (US East).
2. In **Project Settings, API**, copy the **Project URL** and the **anon public** key.
3. Make a `.env` file in this folder (it is git-ignored):

   ```
   VITE_SUPABASE_URL=https://YOUR-PROJECT.supabase.co
   VITE_SUPABASE_ANON_KEY=your-anon-key
   ```

## 2. Load the database

```sh
npx supabase login                     # opens the browser once
npx supabase link --project-ref YOUR-PROJECT-REF
npx supabase db push                   # creates tables, rules, and functions
npm run seed                           # rebuilds supabase/seed.sql from research/prompts/
psql "$(npx supabase status -o env | grep DB_URL)" -f supabase/seed.sql   # or paste seed.sql into the SQL editor
```

The answers table must match what the game ships, so re-run `npm run seed` and reload it
whenever anything in `research/prompts/` changes.

## 3. Email sign-in settings (dashboard)

- **Authentication, URL Configuration:** set Site URL to your real domain and add it to Redirect URLs.
- **Authentication, Email Templates, Magic Link** and **Confirm signup:** paste
  `supabase/templates/code.html` and set the subject to `Your Cornellion code: {{ .Token }}`.
  That puts the 6-digit code in the email.
- **Custom SMTP (important before launch):** Supabase's built-in email sender only allows a few
  emails per hour. For real players, connect an email service (Resend, Postmark, SendGrid)
  under **Project Settings, Auth, SMTP**. Cornell's mail servers also filter bulk mail, so send
  from a real domain with SPF/DKIM set up.

## What protects the leaderboard

- Only `@cornell.edu` emails can create an account. This is enforced by a database trigger,
  so it can't be bypassed from the browser.
- The browser sends only which answer ids you hit. The server looks up the points itself
  (`submit_game`), so nobody can post a made-up score.
- One game per person per day (the first one counts).
- **Known gap:** matching typed text to answers still happens in the browser, and the answer
  list ships with the page. Someone determined could read it and submit rare answers.
  The fix is the `score-answer` edge function (server-side matching with the 25s timer).

## Local testing

`npx supabase start` runs everything locally in Docker. Emails go to Mailpit at
http://127.0.0.1:54324 instead of real inboxes.
