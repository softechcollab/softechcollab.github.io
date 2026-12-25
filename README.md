# Stackfall

A falling-block puzzle game site built with Next.js, TypeScript and Node.js.

- **Intro page** (`/`) with game modes, how to play and the online leaderboard
- **Play** (`/play`), open to everyone:
  - vs the bot (4 levels, stages get harder): no account needed
  - 2 players on one keyboard: no account needed
  - online vs another player (quick match or a private room code): **account needed**
- **Sign up** (`/signup`): username, email, country, date of birth (13 or older), password + confirm.
  **Sign in** (`/signin`) with username or email. Accounts are stored in SQLite (built into Node 24)
  with scrypt-hashed passwords and an httpOnly session cookie.
- **Admin** (`/admin`, admins only): live players and matches, all accounts with search,
  ban / unban, make or remove admin, delete account, recent online matches

## Make yourself an admin

Sign up on the site, then run (with the same `DATA_DIR` the server uses):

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
| `DATA_DIR` | `./data` | Folder for the SQLite database (`stackfall.db`) |

Hosting needs a Node.js server that supports WebSockets and keeps files between restarts (for the database). Static hosts such as GitHub Pages cannot run it.

### Deploy on Render

`render.yaml` sets everything up: Node 24, build and start commands, a 1 GB disk at `/var/data` for the database, and the custom domain.

1. Sign in at https://render.com with GitHub.
2. **New > Blueprint**, pick this repository, press **Apply**.
3. When the deploy finishes, open the service's **Settings > Custom Domains** and copy the DNS record Render shows for `softechcollaboration.dpdns.org`.
4. In the DigitalPlat DNS panel, replace the four GitHub Pages A records (185.199.108–111.153) with Render's record, then press **Verify** in Render.
5. Make yourself admin: open the service's **Shell** in Render and run `npm run make-admin -- <username>`.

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
