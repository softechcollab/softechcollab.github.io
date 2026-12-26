# Stackfall

A falling-block puzzle game site built with Next.js, TypeScript and Node.js.

- **First page** (`/`): welcome text, live numbers, and two games anyone can play straight away
  (they open full screen over the page): vs the bot (4 levels, stages get harder) and 2 players on one keyboard
- **Online lobby** (`/play`, **account needed**): everyone online with their photo, **Challenge** a player
  (they accept or decline), quick match, private room codes, and a live **chat** with a **General** room
  (saved; admins can delete messages) and **private messages (DM)** (💬 next to a player, or on their profile;
  unread counts, history kept). WebSockets: `/ws` for play, `/chat-ws` for chat.
- **Ranking** (`/ranking`): every player ordered by points from online matches: **win +1, loss −1**
  (equal points: more wins first). Top 3 podium, your own rank card and your row highlighted.
- **Profiles** (`/u/<name>`, click any name or photo): name, country, age, member since, rank, points, record.
- **My page** (`/me`, click your photo in the header): your rank, points and record, change your profile photo,
  change your password (needs the current one; signs you out on other devices)
- **News** (`/news`): list of news, click a title for the full story (`/news/<id>`). Admins write, edit and
  delete news in the **News** section of the admin page; publishing also shows a notice in the lobby chat.
- **Give up** button in every game (online it counts as a loss)
- **Sign up** (`/signup`): profile photo (**required**, cropped and shrunk in the browser), username, email,
  country, date of birth (13 or older), password + confirm. **Sign in** (`/signin`) with username or email.
  Accounts are stored in Turso / libSQL with scrypt-hashed passwords and an httpOnly session cookie.
- **Admin** (`/admin`, admins only): live players and matches, all accounts with search,
  ban / unban, make or remove admin, delete account, recent online matches

## Make yourself an admin

Easiest: sign up on the site, then set the server variable `ADMIN_USERNAMES` to your username
(comma-separate several) and restart. Those accounts are always admins (shown as **Owner**) and
can't be banned, deleted or demoted from the admin page.

Or give admin rights in the database (with the same `DATA_DIR` the server uses):

```bash
npm run make-admin -- <username>
npm run make-admin -- <username> --remove   # take admin rights away
```

Sign in and open `/admin` (an **Admin** link appears in the header and in the game menu).

## Run it on your computer

Needs **Node.js 24 or newer**.

Double-click `run.bat`, or:

```bash
npm install
npm run dev
```

Then open http://localhost:3000. To test online play locally, open a second browser (or a private window), sign up as a different user, and join the first player's room code.

## Production

```bash
npm run build
npm start          # node server.ts, listens on $PORT (default 3000)
```

Environment variables:

| Variable | Default | Meaning |
|---|---|---|
| `PORT` | `3000` | Port to listen on |
| `HOST` | `0.0.0.0` | Interface to bind |
| `TURSO_DATABASE_URL` | (none) | Turso database URL. When set, accounts are stored there |
| `TURSO_AUTH_TOKEN` | (none) | Turso database token |
| `ADMIN_USERNAMES` | (none) | Comma-separated usernames that are always admins |
| `DATA_DIR` | `./data` | Folder for the local database file when Turso is not set |

Hosting needs a Node.js server that supports WebSockets. Static hosts such as GitHub Pages cannot run it.

### Deploy for free (Render + Turso)

1. **Database:** sign in at https://turso.tech with GitHub, create a database (any name, e.g. `stackfall`),
   then copy its **URL** (`libsql://…`) and create a **token** for it.
2. **Server:** sign in at https://render.com with GitHub, choose **New > Blueprint**, pick this repository,
   paste the two Turso values when asked, and press **Apply**. `render.yaml` sets up the rest (free plan, Node 24, custom domain).
3. **Domain:** in Render open the service's **Settings > Custom Domains** and copy the DNS record shown for
   `softechcollaboration.dpdns.org`. In the DigitalPlat DNS panel, replace the four GitHub Pages A records
   (185.199.108–111.153) with it, then press **Verify** in Render.
4. **Admin:** sign up on the live site, then in Render open the service's **Environment**, set
   `ADMIN_USERNAMES` to your username and save (Render redeploys). Sign in again and click **Admin**.

The free Render plan sleeps after 15 minutes without visitors; the next visit takes about a minute to wake it.

## Project layout

| Path | What it does |
|---|---|
| `server.ts` | Node server: runs Next.js and the `/ws` WebSocket endpoint |
| `server/realtime.ts` | Online play: quick match queue, room codes, relaying moves, recording wins |
| `lib/server/db.ts`, `lib/server/auth.ts` | Database, accounts, sessions, leaderboard |
| `lib/server/admin.ts`, `app/admin`, `app/api/admin` | Admin page and actions |
| `scripts/make-admin.ts` | Command to give admin rights |
| `lib/countries.ts` | Country list for sign-up |
| `lib/server/routes.ts`, `app/api/auth/*` | Sign-up, sign-in and sign-out endpoints |
| `lib/online/` | Message types and the browser's WebSocket client |
| `app/page.tsx` | Intro page |
| `app/signin`, `app/signup`, `app/play` | Pages |
| `components/Stackfall.tsx` | Game screen: boards, menus, online lobby |
| `lib/stackfall/*` | Game engine: board, bot, effects, match (all modes) |

## Controls

| Key | Action |
|---|---|
| A / D or ← → | Move |
| S or ↑ | Rotate |
| Z | Rotate back |
| ↓ | Soft drop |
| Ctrl or Space | Drop |
| C / Shift | Hold |
| P / Esc | Pause (not online) |

Two players on one keyboard: Player 1 uses A/D, W (rotate), E (back), S, Space (drop), Q (hold). Player 2 uses ← →, ↑, /, ↓, Enter (drop), Right Shift (hold).
