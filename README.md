# QBData

A community-maintained quiz bowl study guide. React, TypeScript, Vite, Bootstrap and Supabase.

Live at https://qbdata.vercel.app. Pushes to `main` deploy automatically.

Guides are split into Middle School, High School and College, then by category. Signed-in users write and edit
them in a document-style editor; every publish is kept in history and can be compared or restored. Usernames and
passwords can be changed under **Settings**.

## Set up Supabase (once)

1. Create a project at https://supabase.com.
2. Open **SQL Editor**, run `supabase/schema.sql`, then run `supabase/seed.sql` (sample guides).
3. Open **Authentication > Sign In / Providers**. Under **User Signups** at the top, turn **Confirm email** off and save.
   Keep the **Email** provider on, and set its minimum password length to 8. Accounts are username and password only,
   so no mail is ever sent.
4. Copy the project URL and the anon (publishable) key from **Project Settings > API**.

## Run locally

```sh
cp .env.example .env.local   # paste in the URL and key
npm install
npm run dev
```

`npm run build` type-checks and builds.

## Deploy to Vercel

```sh
vercel link
vercel env add VITE_SUPABASE_URL production
vercel env add VITE_SUPABASE_ANON_KEY production
vercel deploy --prod
```

## Moderation

- Vandalism: open the guide's **History**, view a good version, **Restore this version**.
- Removing a guide or a user: delete the row in the Supabase dashboard (`guides`, or **Authentication > Users**).
  A deleted user's page edits stay; their comments, and any replies to them, are removed.

## Limits

- Passwords cannot be reset, since accounts have no email address.
- Accounts use an address at `EMAIL_DOMAIN` (`src/auth.tsx`). A fork must set it to its own domain; Supabase rejects
  domains that do not resolve. Changing it after people sign up locks them out.
- The sample guides have not been independently fact-checked.
