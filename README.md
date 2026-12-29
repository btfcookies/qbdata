# btfcookies/qbdata

A community maintained quiz bowl study guide, with guides for Middle School, High School, and College by category.
Inspired by [QBReader](https://www.qbreader.org/).
Live at [qbdata.vercel.app](https://qbdata.vercel.app).

## Running the Server

Please read the [contributing guidelines](.github/CONTRIBUTING.md#running-the-server) for instructions on how to run the server.

## Contributing

Pull requests and Github issues are welcome!
Please read the [contributing guidelines](.github/CONTRIBUTING.md) before making changes.

### Study Guides

Guides are not stored in this repository. To write or fix one, sign up on [the site](https://qbdata.vercel.app) and edit it there.

## Credits

Some guides are [You Gotta Know](https://www.naqt.com/you-gotta-know/) articles,
© [National Academic Quiz Tournaments, LLC](https://www.naqt.com/) (NAQT). NAQT allows each article to be
distributed as long as its appropriate-use paragraph is kept and the article is not sold or changed, so these guides
are read-only and link to the original. Their notice also forbids putting an article into AI tools. The articles are
not covered by anything else in this repository. qbdata is not affiliated with or endorsed by NAQT.

## Tech Stack

qbdata uses:

- [Vercel](https://vercel.com/) to host the site and the admin function
- [Supabase](https://supabase.com/) (Postgres) to store accounts, guides, and comments
- [React](https://react.dev/), [TypeScript](https://www.typescriptlang.org/), and [Vite](https://vite.dev/) for the frontend
- [Bootstrap](https://getbootstrap.com/) for styling
- [Tiptap](https://tiptap.dev/) for the guide editor
