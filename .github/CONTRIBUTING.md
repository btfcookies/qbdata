Users interested in contributing to this repository should read this document before making changes.

# Running the Server

You can run the whole site, database included, on your own computer. No accounts or credentials are needed, and
nothing you do locally reaches qbdata.vercel.app.

1. Install [Node.js](https://nodejs.org/) 22.12 or newer and [Docker Desktop](https://docs.docker.com/desktop/)
   (or another Docker runtime, such as OrbStack or Colima). Start Docker.
2. Clone the repository and navigate to its root directory.
   e.g. `git clone https://github.com/btfcookies/qbdata && cd qbdata`
3. Run `npm install`.
4. Run `npm run local`.
   The website is at localhost:5173

The first run downloads the database images, so it takes a few minutes. It creates the tables and adds sample guides.
Sign up on the local site with any username to try editing and commenting.

Changes to files in `src/` show up as soon as you save.

| Command | What it does |
| --- | --- |
| `npm run local` | Start the database and the site. Ctrl+C stops the site; the database keeps running. |
| `npm run local:reset` | Erase local data and reload `supabase/schema.sql` and `seed.sql`. Run it after changing either. |
| `npm run local:stop` | Stop the database. Local data is kept. |
| `npm run build` | Type-check and build. Run it before opening a pull request. |

## Testing the Admin Page

1. Sign up on the local site.
2. Open the database dashboard at http://127.0.0.1:54323, go to **SQL Editor**, and run
   `update public.profiles set is_admin = true where username = 'yourname';` with your username in lowercase.
3. Go to localhost:5173/admin. The admin secret is `local`.

# Importing NAQT Articles

NAQT's notice on each [You Gotta Know](https://www.naqt.com/you-gotta-know/) article permits copies only if that
paragraph is kept and nothing is changed, and forbids putting the article into AI tools. NAQT's site also refuses
automated downloads, so save the pages yourself:

1. Open an article in your browser and press Ctrl+S (Cmd+S on a Mac). Choose **HTML only**.
2. Put the file in `naqt/<category>/`, using a category from `src/taxonomy.ts`, such as `naqt/history/`.
3. Run `node scripts/import-naqt.js` (Node.js 22.18 or newer). It writes `naqt/import.sql` only if every page converts
   with its text intact.
4. Once, on a database created before this feature, run `supabase/add-guide-source.sql` in the SQL Editor.
5. Run `naqt/import.sql` in the SQL Editor. Articles already imported are skipped.

Imported guides are High School level and read-only. Do not paste their text into an AI tool, or commit it.

# Code Structure

All code that is sent to the **client** is located in `src/`, with one file per screen in `src/pages/` and shared
pieces in `src/components/`. All text styling is in `src/styles.css`.

All code that defines the **database** is located in `supabase/`. `schema.sql` holds the tables, functions, and access
rules; `seed.sql` holds the sample guides.

All **server-side** code is located in `api/`. It runs as a Vercel function and holds the service role key, so nothing
in it may be imported into `src/` except types.

- The browser talks to Supabase directly, so permissions must be enforced in `schema.sql`, never only in the interface.
- All page writes go through the `save_guide` function.

# Style Guide

- `npm run build` must pass.
- The site is black and white only.
- The levels and categories in `src/taxonomy.ts` must match the constraints in `supabase/schema.sql`.
- Guide content comes from any signed-in user. `src/doc.tsx` must not trust its shape.

# Deploying a Clone

1. Create a project at [supabase.com](https://supabase.com). In **SQL Editor**, run `supabase/schema.sql`, then
   `supabase/seed.sql`.
2. In **Authentication > Sign In / Providers**, turn **Confirm email** off, keep the **Email** provider on, and set the
   minimum password length to 8.
3. Change the `qbdata.vercel.app` email domain to your own in `src/auth.tsx` and `supabase/schema.sql`. Supabase rejects
   domains that do not resolve, and changing it after people sign up locks them out.
4. Import the repository into [Vercel](https://vercel.com) and set `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`,
   `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, and `ADMIN_SECRET`.

To run `npm run dev` against a hosted project instead of a local one, copy `.env.example` to `.env.local` and fill in
the project URL and anon key.
