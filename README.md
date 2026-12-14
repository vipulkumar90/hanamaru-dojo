# Hanamaru Dojo 花丸

Class score tracker for a Japanese-language sensei. Enter a day's test scores in seconds; each student opens their own board with a level, score trend, hanamaru stamps and achievements, plus a friendly rivalry with their classmate.

![Student board](docs/screenshot.jpg)

Live: https://hanamaru-dojo.career-bloom.workers.dev

## How it works
- **Sensei** signs in with a PIN (set on first visit), taps circles to score the day's test (Kanji 5, Vocabulary 5, Speaking 10 as 0/1/2 per word), and saves. Nothing to set up each day; unfinished entries survive a closed tab.
- **Students** each get a generated 6-digit PIN and see only their own board, plus partner XP and totals.
- XP, levels, achievements and stamps are computed from the saved scores, so rule changes apply retroactively.

## Run locally
```
npm i
cp .dev.vars.example .dev.vars   # set SESSION_SECRET and SETUP_CODE
npm run db:local
npx vite
```
Open http://localhost:5173 (use `localhost`, not 127.0.0.1).

## Deploy
```
npx wrangler d1 create hanamaru          # put the id in wrangler.jsonc
npm run db:remote
npx wrangler secret put SESSION_SECRET
npx wrangler secret put SETUP_CODE        # needed once, to set the sensei PIN
npm run deploy
```

## Tech
Vite, React, TypeScript (strict), Cloudflare Workers with static assets, D1 (SQLite), Vitest. Charts and stamps are hand-written SVG.
