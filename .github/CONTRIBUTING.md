Users interested in contributing to this repository should read this document before making changes.

# Running the Server

You can run the whole site locally, database included. No credentials are needed.

You will need [Node.js](https://nodejs.org/) 22.12 or newer and [Docker](https://docs.docker.com/desktop/) (running).

1. Clone the repository and navigate to its root directory.
   e.g. `git clone https://github.com/btfcookies/qbdata && cd qbdata`
2. Run `npm install`.
3. Run `npm run local`.
   The website is at localhost:5173

If you change `supabase/schema.sql` or `supabase/seed.sql`, run `npm run local:reset` (this erases local data).
To stop the database, run `npm run local:stop`.
To use a hosted Supabase project instead, copy `.env.example` to `.env.local`, fill it in, and run `npm run dev`.

To test the admin page, sign up on the local site, then run
`update public.profiles set is_admin = true where username = 'yourname';` (lowercase) in the SQL Editor at
http://127.0.0.1:54323. The admin page is at localhost:5173/admin and the admin secret is `local`.

# Code Structure

All code that is sent to the **client** is located in `src/`.

All code that defines the **database** is located in `supabase/`.

All **server-side** code is located in `api/`. Do not import anything from it into `src/` except types.

- The browser talks to Supabase directly, so permissions must be enforced in `supabase/schema.sql`.
- All page writes go through the `save_guide` function.
- Guide content is user input, so `src/doc.tsx` must not trust its shape.

# Style Guide

Your code must pass `npm run build`.

- The site is black and white only.
- The levels and categories in `src/taxonomy.ts` must match the constraints in `supabase/schema.sql`.

# Importing NAQT Articles

[You Gotta Know](https://www.naqt.com/you-gotta-know/) articles are NAQT's. Do **not** edit their text, paste it into an
AI tool, or commit it.

1. Save each article from your browser as **HTML only** into `naqt/<category>/`, e.g. `naqt/history/`.
2. Run `node scripts/import-naqt.js` (Node.js 22.18 or newer).
3. Run `naqt/import.sql` in the Supabase SQL Editor. Older databases need `supabase/add-guide-source.sql` run first.

# Deploying a Clone

1. Create a [Supabase](https://supabase.com) project and run `supabase/schema.sql`, then `supabase/seed.sql`, in the
   SQL Editor.
2. In **Authentication > Sign In / Providers**, keep **Email** on, turn **Confirm email** off, and set the minimum
   password length to 8.
3. Change the `qbdata.vercel.app` email domain to your own in `src/auth.tsx` and `supabase/schema.sql`. It must resolve,
   and changing it after people sign up locks them out.
4. Import the repository into [Vercel](https://vercel.com) and set `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`,
   `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, and `ADMIN_SECRET`.
