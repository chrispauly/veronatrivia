# Trivia near Verona

A private page showing tonight's pub trivia around Verona, WI, with each company's free answer.
`public/index.html` is the page. `api/trivia.js` reads the four trivia sites when you visit, and Vercel reuses a good result for 30 minutes. There is no database, scheduled job or package to install.

## 1. Put it on GitHub

Create a new **private** repository on github.com. Unzip this project, then upload everything inside the folder, including `api`, `lib` and `public`. `package.json` must be at the top level.

## 2. Import it into Vercel

1. In Vercel, choose Add New, then Project, and pick the repository.
2. Leave the framework as "Other" and the build settings empty. Deploy.
3. Open the `.vercel.app` link and compare it with the trivia sites before you connect the domain.

## 3. Turn on Quizmaster

Quizmaster keeps its schedule in a public Google Calendar, which needs a free Google API key.

1. In console.cloud.google.com, create a project and enable **Google Calendar API**.
2. Under Credentials, create an API key. Restrict it to the Google Calendar API.
3. In Vercel, open the project's Settings, then Environment Variables. Add `GOOGLE_CALENDAR_API_KEY` with the key as its value.
4. Redeploy.

Until then, the page says Quizmaster couldn't be checked. The other three companies work without a key.

## 4. Connect trivia.chrispauly.com

1. In Vercel, open the project's Settings, then Domains, and add `trivia.chrispauly.com`.
2. In Cloudflare, open the DNS page for chrispauly.com and add the record Vercel shows, normally a CNAME named `trivia`.
3. Set that record's proxy status to **DNS only** (grey cloud).

## Search engines

Every response carries a "noindex" instruction. Don't add a robots.txt that blocks the site: search engines would then never see that instruction. Noindex keeps the page out of search results, but anyone with the address can still open it.

## If something breaks

- The page names any company it couldn't read. That usually means the company changed its site. The code for each one is in `lib/`.
- Dream Day posts no addresses, so its bars are listed at the top of `lib/dreamday.js`.
- Distances for known bars and towns are in `lib/util.js`.
- `npm test` checks the parsers against saved samples of each site's format.
