# Listing kit: 3D Chess

Copy-paste text and images for getting 3D Chess listed on other sites. Each listing brings players directly
and gives tridimensionalchess.io a link from a well-known domain, which is what search ranking needs most
right now (Bing: "not enough inbound links"; Google: average position ~31 for "3d chess").

Suggested order: **AlternativeTo** (10 minutes) → **itch.io** (20 minutes) → **r/WebGames** → **Product Hunt**
(plan a weekday; it's a one-shot launch).

Images are in `images/`. Screenshots are from the live site.

| File | Use |
|---|---|
| `itch-cover-630x500.jpg` | itch.io cover image |
| `01-board.jpg` … `04-puzzle-page.jpg` | screenshots (1300×703) for itch.io, AlternativeTo, Reddit |
| `ph-*-1270x760.jpg` | Product Hunt gallery (first one is the hero) |
| `ph-thumbnail-240.png` | Product Hunt thumbnail |

---

## The basics (reuse everywhere)

**Name:** 3D Chess
**URL:** https://tridimensionalchess.io
**One line (≤ 60 characters):** Free online chess on a realistic 3D marble board

**Short description (≤ 160 characters):**
Play chess in realistic 3D in your browser: send a friend a link, get paired online with clocks and ratings, or play Stockfish. Free, no download.

**Long description:**
3D Chess is a free chess game in your browser, played on a photorealistic marble board you can turn and zoom.

- **Play a friend:** make a game, send the link, and they're in. No sign-up needed.
- **Play online:** get paired with a random opponent at bullet, blitz or rapid, with Glicko-2 ratings and a leaderboard.
- **Play the computer:** Stockfish at four levels, from beginner-friendly to full strength.
- **Daily puzzle:** a new puzzle every day, solved on the 3D board.
- Every finished game gets its own page to share and replay move by move.
- Full chess rules (castling, en passant, promotion, FIDE draw rules), chat, rematches and spectators.
- Works on phones, tablets and computers. Wood, marble, green and night board themes.

**Keywords / tags:** chess, 3d chess, online chess, multiplayer, board game, strategy, stockfish, chess puzzles, browser game, free

---

## AlternativeTo (alternativeto.net)

Sign up, confirm your email, then use **Suggest new application** (under your user icon, top right).
New apps go through moderation, so it can take a few days to appear.

- **Name:** 3D Chess
- **Website:** https://tridimensionalchess.io
- **Alternative to:** Chess.com, Lichess, Chess Titans
- **Platforms:** Online / Web-based (also works on Android and iPhone browsers)
- **License:** Free
- **Tags:** chess, 3d, multiplayer-online, board-game, chess-engine, puzzles
- **Short description:** use the one above.
- **Description:** use the long description above.
- **Images:** `01-board.jpg`, `02-menu.jpg`, `03-puzzle-3d.jpg`

Afterwards, open the Chess.com and Lichess pages on AlternativeTo and make sure 3D Chess shows as an alternative ("Suggest alternative" there if it doesn't).

---

## itch.io

1. Build the upload: `npm run itch` → `dist/3d-chess-itch.zip` (7 MB). It's the game without its server:
   **play the computer** and **pass and play** work right on itch.io; the menu links to the site for online play.
2. itch.io → **Upload new project**:
   - **Title:** 3D Chess
   - **Project URL:** `3d-chess` (or similar)
   - **Short description or tagline:** Chess on a realistic 3D marble board. Play Stockfish here, or friends online.
   - **Classification:** Games · **Kind of project:** HTML
   - **Release status:** Released · **Pricing:** No payments
   - **Uploads:** `dist/3d-chess-itch.zip`, tick **This file will be played in the browser**
   - **Embed options:** viewport 1280 × 720, tick **Mobile friendly** and **Fullscreen button**, tick **Automatically start on page load**
   - **Description:** paste the block below
   - **Genre:** Strategy · **Tags:** chess, 3d, board-game, singleplayer, multiplayer, strategy, turn-based, ai
   - **Cover image:** `images/itch-cover-630x500.jpg` · **Screenshots:** `01`–`04`
   - **Community:** Comments
3. Save as draft, open the page, check the game starts and you can beat Easy, then set **Visibility: Public**.

**itch.io description:**

> Chess on a photorealistic marble board you can turn and zoom.
>
> **Here on itch.io:** play Stockfish at four levels (Easy to Max), or pass and play with someone next to you.
>
> **Online at [tridimensionalchess.io](https://tridimensionalchess.io):** send a friend a game link (no sign-up), get paired with random opponents at bullet, blitz or rapid with ratings and a leaderboard, solve the daily puzzle, and share your games.
>
> Controls: click a piece, then a square. Drag to turn the board, scroll or pinch to zoom.
>
> Credits: chess set by Riley Queen (Poly Haven, CC0) · Stockfish (GPL-3.0) · three.js · chess.js

---

## Reddit: r/WebGames

Read the subreddit rules first (they change; some subs want a flair or a minimum account age). Post as a link post to
https://tridimensionalchess.io, and reply to comments for the first few hours.

- **Title:** 3D Chess: chess on a realistic marble board, play friends by link or Stockfish, no sign-up
- **First comment:**
  > I made this as a chess game that looks like a real board. You can send a friend a link and play right away without an account, get paired with random people, or play Stockfish at four levels. There's also a daily puzzle you solve on the 3D board. It works on phones too. Feedback welcome, especially on the board controls.

r/chess allows self-promotion only in specific threads; check its rules before posting there.

---

## Product Hunt

Launch on a Tuesday, Wednesday or Thursday. Launches go live at 12:01 am Pacific; be around that day to answer comments.

- **Name:** 3D Chess
- **Tagline (≤ 60):** Free online chess on a realistic 3D marble board
- **Description (≤ 260):** Play chess in your browser on a photorealistic 3D board. Send a friend a link and play with no sign-up, get paired online with clocks and ratings, play Stockfish at four levels, or solve the daily puzzle. Free, works on any device.
- **Topics:** Games, Web App, Free Games
- **Pricing:** Free
- **Thumbnail:** `images/ph-thumbnail-240.png`
- **Gallery:** `ph-01-board`, `ph-02-menu`, `ph-03-puzzle-3d`, `ph-04-puzzle-page` (all 1270×760)
- **Maker's first comment:**
  > Hi Product Hunt! I built 3D Chess because the free chess sites are great to play on but flat to look at. This one uses a photorealistic chess set on a marble board you can turn and zoom.
  >
  > What you can do: send a friend a link and play straight away (no account needed), get paired with random opponents with Glicko-2 ratings, play Stockfish from Easy to Max, and solve a new puzzle every day on the 3D board. Every finished game gets a page you can share.
  >
  > It's free and runs in any browser, phones included. I'd love feedback on the board controls and what you'd want next.

---

## Later: CrazyGames, Poki

These portals bring the most players, but they need their own build: CrazyGames requires its SDK, and a full
launch needs ads through it instead of AdSense ([requirements](https://docs.crazygames.com/requirements/intro/)).
Worth doing once the listings above are live and the site has some momentum.
