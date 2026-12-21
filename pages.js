import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { Chess } from 'chess.js';
import { ARTICLES } from './learn.js';

// The pages beside the game: learn articles, how to play, about, privacy, terms, the leaderboard and public player profiles.
// Rendered on the server as plain HTML with no scripts (so the default CSP applies), styled by /pages.css,
// so they load fast and search engines can read them in full.
const UPDATED = '17 December 2026'; // privacy and terms: change when their text changes
// pages.css is cached for a day, so its link carries a hash of its contents: a changed file is a new URL
const CSS_VERSION = createHash('sha256').update(readFileSync(new URL('./pages.css', import.meta.url))).digest('hex').slice(0, 10);
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const day = ms => new Date(ms).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
const NAV = [['/puzzle', 'Daily puzzle'], ['/learn', 'Learn'], ['/leaderboard', 'Leaderboard'], ['/how-to-play', 'How to play'], ['/about', 'About']];
const FOOT = [...NAV, ['/play-chess-against-computer', 'Play the computer'], ['/play-chess-with-friends', 'Play a friend'], ['/privacy', 'Privacy'], ['/terms', 'Terms'], ['/?report', 'Report a bug']];
const GLYPH = { k: '♚', q: '♛', r: '♜', b: '♝', n: '♞', p: '♟' };
// a position as a plain SVG board (no scripts, so the strict CSP holds), White at the bottom unless flipped
export function boardSvg(fen, { flip = false, label = 'Chess position' } = {}) {
  const rows = new Chess(fen).board(), sq = [];
  for (let r = 0; r < 8; r++) for (let f = 0; f < 8; f++) {
    const x = (flip ? 7 - f : f) * 10, y = (flip ? 7 - r : r) * 10, p = rows[r][f];
    sq.push(`<rect x="${x}" y="${y}" width="10" height="10" fill="${(r + f) % 2 ? '#a7835a' : '#ead9b8'}"/>`);
    if (p) sq.push(`<text x="${x + 5}" y="${y + 8.4}" class="${p.color === 'w' ? 'pw' : 'pb'}">${GLYPH[p.type]}&#xFE0E;</text>`);
  }
  return `<svg class="board" viewBox="0 0 80 80" role="img" aria-label="${esc(label)}">${sq.join('')}</svg>`;
}
// full moves in a PGN, counted from its move numbers (cheap enough for the sitemap)
const fullMoves = pgn => (pgn.replace(/^\[.*\]$/gm, '').match(/\d+\.(?!\.)/g) ?? []).length;
const TC_NAME = tc => tc === 'none' ? 'No clock' : `${({ '1+0': 'Bullet', '3+2': 'Blitz', '5+3': 'Blitz', '10+0': 'Rapid', '15+10': 'Rapid' })[tc] ?? 'Game'} ${tc}`;
const HOW = { checkmate: 'by checkmate', resignation: 'by resignation', timeout: 'on time' };

export function sitePages(db, APP_URL, CONTACT_EMAIL, ADS, SUPPORT_URL) {
  const foot = SUPPORT_URL ? [...FOOT, [SUPPORT_URL, 'Support 3D Chess']] : FOOT;
  // ads go where a page body says <!--ad-->: only on content pages (not legal or error pages), never in the game
  const AD = ADS?.page && `<aside class="ad" aria-label="Advertisement"><span>Advertisement</span>` +
    `<ins class="adsbygoogle" data-ad-client="${ADS.client}" data-ad-slot="${ADS.page}" data-ad-format="auto" data-full-width-responsive="true"></ins></aside>`;
  const withAds = body => AD && body.includes('<!--ad-->');
  const contact = CONTACT_EMAIL
    ? `email <a href="mailto:${esc(CONTACT_EMAIL)}">${esc(CONTACT_EMAIL)}</a>`
    : 'use the contact details given by the operator of this site';
  const link = ([href, text], path) => `<a href="${href}"${href === path ? ' aria-current="page"' : ''}>${text}</a>`;
  const layout = ({ path, title, description, body, noindex }) => `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)} – 3D Chess</title>
<meta name="description" content="${esc(description)}">
<link rel="canonical" href="${APP_URL}${path}">
${noindex ? '<meta name="robots" content="noindex">\n' : ''}${ADS ? `<meta name="google-adsense-account" content="${ADS.client}">\n` : ''}<meta name="theme-color" content="#0e0f12">
<link rel="icon" href="/icon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<link rel="manifest" href="/site.webmanifest">
<meta property="og:type" content="website">
<meta property="og:site_name" content="3D Chess">
<meta property="og:title" content="${esc(title)} – 3D Chess">
<meta property="og:description" content="${esc(description)}">
<meta property="og:url" content="${APP_URL}${path}">
<meta property="og:image" content="${APP_URL}/og-image.jpg">
<meta name="twitter:card" content="summary_large_image">
<link rel="preload" href="/fonts/inter-latin.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="/fonts/cormorant-garamond-latin.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="/pages.css?v=${CSS_VERSION}">
${withAds(body) ? `<script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${ADS.client}" crossorigin="anonymous"></script>
<script src="/ads.js" defer></script>
` : ''}</head>
<body>
<header class="top">
  <a class="brand" href="/" aria-label="3D Chess, play"><span class="brand-mark" aria-hidden="true">♞</span><span class="brand-name">3D Chess</span></a>
  <nav aria-label="Site">${NAV.map(l => link(l, path)).join('')}<a class="play" href="/">Play</a></nav>
</header>
<main>
${body.replaceAll('<!--ad-->', AD || '')}
</main>
<footer><div>${foot.map(l => link(l, path)).join('')}<span>© ${new Date().getFullYear()} 3D Chess</span></div></footer>
</body>
</html>
`;

  const STATIC = {
    '/how-to-play': {
      title: 'How to Play Chess Online in 3D',
      description: 'How to start a game, move pieces and use the 3D board, plus the chess rules, draws, time controls and ratings used on 3D Chess.',
      body: `<p class="eyebrow">Guide</p>
<h1>How to play</h1>
<p class="lede">Everything you need to start a game, move the pieces and understand the rules, clocks and ratings.</p>

<h2>Start a game</h2>
<p>Open <a href="/">the game</a> and press <b>Menu</b>:</p>
<ul>
  <li><b>Quick pairing</b>: pick a time control and you're paired with the next player looking for the same one.</li>
  <li><b>Play a friend</b>: you get a private link. Send it to them and the game starts once they open it. Anyone else with the link can watch.</li>
  <li><b>Play the computer</b>: Stockfish at four levels, Easy, Medium, Hard and Max.</li>
  <li><b>Pass and play</b>: two players take turns on one screen.</li>
</ul>
<p>You can sign in to keep a rating and a game history, or continue as a guest.</p>

<!--ad-->
<h2>Using the 3D board</h2>
<ul>
  <li><b>Move a piece</b>: click it, then click the square to move to. Legal squares light up.</li>
  <li><b>Look around</b>: drag on the board to rotate the camera, scroll or pinch to zoom.</li>
  <li><b>Flip</b> turns the board to the other side. In pass-and-play you can have it turn after every move.</li>
  <li>The <b>☰</b> button opens the move list, chat (in online games) and settings such as board themes and sound.</li>
</ul>

<h2>The rules in brief</h2>
<p>White moves first and players take turns. The goal is to <b>checkmate</b>: attack the enemy king so that it has no way out.</p>
<ul>
  <li><b>King</b>: one square in any direction. It may never move into check.</li>
  <li><b>Queen</b>: any distance along a row, column or diagonal.</li>
  <li><b>Rook</b>: any distance along a row or column.</li>
  <li><b>Bishop</b>: any distance along a diagonal.</li>
  <li><b>Knight</b>: an L shape, two squares one way and one to the side. It jumps over other pieces.</li>
  <li><b>Pawn</b>: one square forward, or two from its starting square, and captures one square diagonally forward.</li>
</ul>
<h3>Special moves</h3>
<ul>
  <li><b>Castling</b>: the king moves two squares towards a rook and the rook jumps to its other side. Neither piece may have moved, the squares between must be empty, and the king may not be in check, pass through check or land in check.</li>
  <li><b>En passant</b>: when a pawn moves two squares and lands beside an enemy pawn, that pawn may capture it as if it had moved one square, but only on the very next move.</li>
  <li><b>Promotion</b>: a pawn reaching the last row becomes a queen, rook, bishop or knight. You choose.</li>
</ul>

<h2>How a game ends</h2>
<ul>
  <li><b>Checkmate</b> wins. So does your opponent <b>resigning</b> or <b>running out of time</b>, unless you don't have enough pieces left to ever checkmate, in which case it's a draw.</li>
  <li><b>Stalemate</b> (no legal move but not in check) and <b>insufficient material</b> are draws straight away.</li>
  <li><b>Threefold repetition</b> and the <b>fifty-move rule</b> (fifty moves each with no capture or pawn move) let either player claim a draw with the <b>Claim draw</b> button. Play continues until someone does.</li>
  <li><b>Fivefold repetition</b> and the <b>75-move rule</b> end the game as a draw automatically, as in FIDE rules.</li>
  <li>You can <b>offer a draw</b>, and your opponent can accept or decline.</li>
  <li>If a player doesn't make their first move within 30 seconds, the game is <b>aborted</b>: no result and no rating change.</li>
</ul>

<h2>Time controls</h2>
<p>Each player has their own clock, which runs only on their turn. "3+2" means 3 minutes each, plus 2 seconds added after every move.</p>
<ul>
  <li><b>Bullet</b>: 1+0</li>
  <li><b>Blitz</b>: 3+2 and 5+3</li>
  <li><b>Rapid</b>: 10+0 and 15+10</li>
  <li><b>No clock</b>: take as long as you like.</li>
</ul>

<h2>Ratings</h2>
<p>Signed-in players have a rating, calculated with the Glicko-2 system, as used by many chess sites. Everyone starts at 1500. A <b>?</b> after a rating means it is still provisional: it moves quickly until you've played a few rated games.</p>
<p>To keep ratings fair, some games are played unrated: games with a guest, games between two accounts on the same network, and more than three games a day between the same two players.</p>
<p>See where you stand on the <a href="/leaderboard">leaderboard</a>.</p>
<!--ad-->
<a class="cta" href="/">Play now</a>`,
    },
    // landing pages for the two most-searched ways to play; their buttons go straight into that kind of game
    '/play-chess-against-computer': {
      title: 'Play Chess Against the Computer: Free, Online, in 3D',
      description: 'Play chess against the computer for free in your browser: Stockfish at four levels from beginner to full strength, on a realistic 3D board. No download, no sign-up.',
      body: `<p class="eyebrow">Play the computer</p>
<h1>Play chess against the computer</h1>
<p class="lede">Free, in your browser, on a realistic 3D board. Pick a level and make your first move. No download and no account needed.</p>
<a class="cta" href="/?play=computer">Play the computer now</a>

<h2>Four levels, one engine</h2>
<p>The computer is <b>Stockfish</b>, one of the strongest chess engines in the world, running right in your browser. You choose how hard it tries:</p>
<div class="grid">
  <div class="card"><h3>Easy</h3><p>Plays quickly and makes real mistakes. Right for beginners and for learning how the pieces work together.</p></div>
  <div class="card"><h3>Medium</h3><p>Punishes loose pieces and simple blunders. A good test once you know the basic tactics.</p></div>
  <div class="card"><h3>Hard</h3><p>Thinks for longer and rarely gives anything away. Club players will have to work for a draw.</p></div>
  <div class="card"><h3>Max</h3><p>Full strength. Stronger than any human player: try to survive, or study how it wins.</p></div>
</div>
<p>You can play White or Black, take back moves, and switch level at any time from the panel beside the board. Your game is saved in the browser, so you can close the tab and carry on later.</p>
<!--ad-->
<h2>How to beat the computer</h2>
<ul>
  <li><b>Start on Easy and move up</b> when you win two games in a row. Beating a level you find hard teaches more than losing quickly at Max.</li>
  <li><b>Check every capture and check before you move.</b> Engines never miss a hanging piece, so most games are lost to one-move blunders. Our guide to <a href="/learn/common-mistakes">common mistakes</a> has a routine for it.</li>
  <li><b>Play solid openings.</b> Develop your knights and bishops, castle early and fight for the centre. See <a href="/learn/opening-principles">opening principles</a>.</li>
  <li><b>Trade into endgames you know.</b> Lower levels misplay simple endgames: learn the <a href="/learn/basic-checkmates">basic checkmates</a> and <a href="/learn/pawn-endgames">pawn endgames</a>.</li>
  <li><b>Use the take-back button to learn,</b> not to win: when a move loses, go back and find out what the computer saw.</li>
</ul>

<h2>Questions</h2>
<h3>Is it free?</h3>
<p>Yes. Playing the computer is free and unlimited, and it works without an account.</p>
<h3>Does it work on my phone?</h3>
<p>Yes. It runs in any modern browser on phones, tablets and computers. Drag to turn the board and pinch to zoom.</p>
<h3>Can I play a person instead?</h3>
<p>Yes: <a href="/play-chess-with-friends">send a friend a link</a>, or get paired with a random opponent from the menu, with clocks and ratings.</p>
<a class="cta" href="/?play=computer">Play the computer now</a>`,
    },
    '/play-chess-with-friends': {
      title: 'Play Chess with Friends Online: Just Send a Link',
      description: 'Play chess online with a friend for free: make a game, send the link, and play on a realistic 3D board. No sign-up needed. Clocks, chat, rematches and spectators.',
      body: `<p class="eyebrow">Play a friend</p>
<h1>Play chess with a friend online</h1>
<p class="lede">Make a game, send the link, and you're playing. No sign-up, no download: your friend just opens the link in their browser.</p>
<a class="cta" href="/?play=friend">Create a game link</a>

<h2>How it works</h2>
<ol>
  <li><b>Choose a clock</b>: bullet (1+0), blitz (3+2 or 5+3), rapid (10+0 or 15+10), or no clock at all.</li>
  <li><b>Send the link</b> by WhatsApp, Discord, text or email. Colours are drawn at random.</li>
  <li><b>Play.</b> The game starts as soon as your friend opens it. Anyone else with the link can watch.</li>
</ol>
<p>When the game ends, press <b>Rematch</b> to play again with colours swapped. Every finished game gets its own page, so you can share the result and replay it move by move.</p>
<!--ad-->
<h2>Made for playing together</h2>
<div class="grid">
  <div class="card"><h3>Chat</h3><p>Talk during the game in the side panel.</p></div>
  <div class="card"><h3>Fair clocks</h3><p>The server runs the clocks and checks every move, so a slow connection can't cheat anyone.</p></div>
  <div class="card"><h3>Reconnects</h3><p>Lost your connection? Open the same link and you're back in your seat.</p></div>
  <div class="card"><h3>Spectators</h3><p>Share the link with friends who want to watch.</p></div>
</div>

<h2>Questions</h2>
<h3>Does my friend need an account?</h3>
<p>No. Anyone who opens the link can play as a guest. Sign in if you'd like a rating and a game history; games with a guest are casual, not rated.</p>
<h3>How long does the link work?</h3>
<p>Until the game is over and everyone has left. A game nobody joins expires after about ten minutes without activity, so make a new one if that happens.</p>
<h3>No friend around?</h3>
<p>Get paired with a random opponent from the menu, or <a href="/play-chess-against-computer">play the computer</a>.</p>
<a class="cta" href="/?play=friend">Create a game link</a>`,
    },
    '/about': {
      title: 'About 3D Chess',
      description: '3D Chess is a free chess game in realistic 3D: play friends by link, random opponents with clocks and ratings, or the Stockfish computer, right in your browser.',
      body: `<p class="eyebrow">About</p>
<h1>Chess, in realistic 3D</h1>
<p class="lede">3D Chess is a free chess game that runs in your browser, on a realistic marble board you can turn and zoom.</p>
<div class="grid">
  <div class="card"><h3>Play a friend</h3><p>Make a private link and send it. No sign-up needed.</p></div>
  <div class="card"><h3>Play online</h3><p>Get paired with a random opponent, with clocks, chat and ratings.</p></div>
  <div class="card"><h3>Play the computer</h3><p>Stockfish at four levels, from beginner-friendly to full strength.</p></div>
  <div class="card"><h3>Fair and secure</h3><p>The server checks every move and runs the clocks, so games can't be tampered with.</p></div>
</div>
<h2>Features</h2>
<ul>
  <li>A photorealistic chess set and board, plus wood, marble, green and night themes.</li>
  <li>Bullet, blitz and rapid time controls, or no clock at all.</li>
  <li>Glicko-2 ratings, a <a href="/leaderboard">leaderboard</a> and a public profile with your recent games.</li>
  <li>Full chess rules: castling, en passant, promotion, and FIDE draw rules.</li>
  <li>Spectators, rematches, draw offers and in-game chat.</li>
  <li>Sign in with email or Google, or play as a guest.</li>
</ul>
<!--ad-->
<h2>Credits</h2>
<ul>
  <li>The chess set and board are the <a href="https://polyhaven.com/a/chess_set" rel="noopener">Chess Set</a> model by Riley Queen, from Poly Haven (CC0).</li>
  <li>The computer opponent is <a href="https://stockfishchess.org/" rel="noopener">Stockfish</a> (GPL-3.0), in the <a href="https://github.com/nmrugg/stockfish.js" rel="noopener">stockfish.js</a> build.</li>
  <li>3D rendering by <a href="https://threejs.org/" rel="noopener">three.js</a> (MIT); move rules by <a href="https://github.com/jhlywa/chess.js" rel="noopener">chess.js</a> (BSD-2-Clause).</li>
</ul>
<h2>Contact</h2>
<p>Found a bug? Use <a href="/?report">Report a bug</a> (also in the game's menu and settings); it sends us what went wrong along with the game on screen. Questions or ideas? Please ${contact}.</p>
${SUPPORT_URL ? `<h2>Support 3D Chess</h2>
<p>3D Chess is free, with no paywalls. If you enjoy it, you can <a href="${esc(SUPPORT_URL)}">support it here</a>: it pays for the server and new features.</p>
` : ''}<a class="cta" href="/">Play now</a>`,
    },
    '/privacy': {
      title: 'Privacy Policy',
      description: 'What 3D Chess collects, why, how long it is kept, and how to delete your account.',
      body: `<p class="eyebrow">Legal</p>
<h1>Privacy policy</h1>
<p class="muted">Last updated ${UPDATED}</p>
<p>This policy explains what 3D Chess ("we") collects when you use this site, and why. We collect only what the game needs, we count visits without cookies (see <a href="#stats">Visit statistics</a>), and we don't sell your data.${ADS ? ' The site shows ads from Google AdSense: see <a href="#ads">Advertising</a>.' : ' There are no ads and no tracking.'}</p>

<h2>What we collect</h2>
<h3>If you play without an account</h3>
<p>Games against the computer and pass-and-play games happen entirely in your browser. For online games we keep the game itself (moves, clocks and chat) on the server while it is in progress.</p>
<h3>Accounts</h3>
<ul>
  <li><b>Username</b>, shown to other players and on your public profile.</li>
  <li><b>Email address</b>, used to confirm your account and send password-reset links. It is never shown to other players.</li>
  <li><b>Password</b>, stored only as a salted scrypt hash. We can't see it.</li>
  <li><b>Rating and finished games</b> (players, moves, result, time control and date), shown on your public profile and the leaderboard.</li>
  <li><b>Sessions</b>: for each device you're signed in on, when it signed in, when it was last used and its browser name, so you can review and sign out devices in your account settings.</li>
</ul>
<h3>Sign in with Google</h3>
<p>If you use Google, we receive your Google account's ID, email address and name. We use them only to sign you in and to suggest a username. We don't get access to anything else in your Google account.</p>
<h3>Guest accounts</h3>
<p>Continuing as a guest creates a temporary account with a generated name and no email. It is deleted when you sign out, or after 30 days, unless you save it as a full account.</p>
<h3>Bug reports</h3>
<p>If you use "Report a bug", we keep what you write, the page you were on, your browser's name and version, your account name if you're signed in, recent script errors and, if you leave the box ticked, the moves of the game on screen. Reports are read only to fix problems and are deleted after 90 days.</p>
<h3 id="stats">Visit statistics</h3>
<p>To see which pages and features are used, we keep daily totals: views per page, how many different visitors came that day, the site that linked to us, the type of device (phone, tablet or computer), the country (as reported by our network provider) and how often actions happen, such as starting a game or solving the puzzle. To count a visitor once per day, your IP address and browser name are combined with a random value that changes every day and is never stored, and only a short hash of that is kept, in memory, until the day ends. No cookie is set, nothing is stored in your browser, and no record about you is kept: only the day's totals.</p>
<h3>Network addresses</h3>
<p>We use your IP address to limit abuse (for example, too many sign-ups or connections) and to play games between two accounts on the same network unrated. Addresses are kept in memory for these limits, and with a game room while it is in progress, not in your account.</p>

<h2>Cookies</h2>
<p>We use one cookie, <code>sid</code>, to keep you signed in, and a short-lived one, <code>g_oauth</code>, during Google sign-in. Both are essential, can't be read by scripts and are never used for tracking. Your browser's session storage also remembers your seat in a game you're playing, so you can reload the page without losing it.${ADS ? ' Google sets its own advertising cookies when ads are shown; see below.' : ''}</p>
${ADS ? `
<h2 id="ads">Advertising</h2>
<p>The menu and some pages (never a game in progress) show ads from <b>Google AdSense</b>. Google and its partners use cookies and similar technology to show ads, measure them and, where you allow it, personalise them based on your visits to this and other sites. Google receives your IP address and browser details when an ad loads.</p>
<ul>
  <li>Visitors in the EEA, UK and Switzerland are asked for consent first, through Google's consent message, and can change their choice at any time from the "Privacy and cookie settings" link it adds.</li>
  <li>Elsewhere, you can turn off personalised ads in <a href="https://adssettings.google.com" rel="noopener">Google's ad settings</a>, or for many companies at <a href="https://www.aboutads.info/choices" rel="noopener">aboutads.info</a>.</li>
  <li>Learn more in <a href="https://policies.google.com/technologies/partner-sites" rel="noopener">how Google uses information from sites that use its services</a>.</li>
</ul>
<p>We don't share your account details with advertisers.</p>
` : ''}
<h2>Other services</h2>
<ul>
  <li><b>Google</b>, if you choose to sign in with it.</li>${ADS ? '\n  <li><b>Google AdSense</b>, which shows the ads (see Advertising).</li>' : ''}
  <li><b>Email delivery</b>: account emails are sent through our mail provider.</li>
</ul>

<h2>How long we keep it</h2>
<p>Your account and games are kept until you delete your account. Sign-in sessions end 30 days after you sign in, or when you sign out. One-time email links expire within 24 hours. Unsaved guest accounts are deleted after 30 days.</p>

<h2>Your choices</h2>
<ul>
  <li>Change your email or password, see your signed-in devices and sign them out in <b>Account settings</b>.</li>
  <li><b>Delete your account</b> from Account settings at any time. Your account, rating and sign-in details are removed. Finished games stay in your opponents' histories without your name.</li>
  <li>To ask what we hold about you, or anything else about your data, ${contact}.</li>
</ul>

<h2>Children</h2>
<p>3D Chess is suitable for all ages, but you need to be at least 13, or have a parent's permission, to create an account.</p>

<h2>Changes</h2>
<p>If we change this policy we'll update the date at the top. Significant changes will be announced on the site.</p>`,
    },
    '/terms': {
      title: 'Terms of Use',
      description: 'The rules for using 3D Chess: accounts, fair play, chat and liability.',
      body: `<p class="eyebrow">Legal</p>
<h1>Terms of use</h1>
<p class="muted">Last updated ${UPDATED}</p>
<p>By using 3D Chess you agree to these terms. If you don't agree, please don't use the site.</p>

<h2>Your account</h2>
<ul>
  <li>You need to be at least 13, or have a parent's permission, to create an account.</li>
  <li>Keep your password to yourself. You're responsible for what happens on your account.</li>
  <li>One account per person. Usernames must not impersonate others, be offensive, or look like staff or system names.</li>
</ul>

<h2>Fair play</h2>
<ul>
  <li>Don't use chess engines, other people or any other outside help during rated games.</li>
  <li>Don't manipulate ratings, for example by playing your own second account or losing on purpose.</li>
  <li>Don't interfere with the site: no attacks, scraping at volume, automated play, or attempts to get around limits.</li>
</ul>
<p>We may make games unrated, adjust ratings, or suspend or delete accounts that break these rules.</p>

<h2>Chat and behaviour</h2>
<p>Be respectful. No harassment, hate, threats, spam or sharing other people's personal information.</p>

<h2>The service</h2>
<p>3D Chess is free and provided "as is", without warranties of any kind. We do our best to keep it running and keep your data safe, but we can't promise it will always be available or error-free, and games may occasionally be lost, for example during maintenance. To the extent the law allows, we aren't liable for any loss arising from using the site.</p>
<p>We may change or discontinue features, and update these terms. The date at the top shows when they last changed. Continuing to use the site means you accept the updated terms.</p>

<h2>Open-source parts</h2>
<p>The site includes Stockfish (GPL-3.0), three.js (MIT), chess.js (BSD-2-Clause) and a chess set model from Poly Haven (CC0). Their licenses apply to those parts. See <a href="/about">About</a> for details.</p>

<h2>Contact</h2>
<p>Questions about these terms? Please ${contact}.</p>`,
    },
  };
  // /learn lists the articles by level; each article links on to the next two
  const LEVELS = [...new Set(ARTICLES.map(a => a.level))];
  STATIC['/learn'] = {
    title: 'Learn Chess: Free Guides to Openings, Tactics and Endgames',
    description: 'Free chess guides for beginners and club players: notation, opening principles, tactics, checkmate patterns, endgames, strategy and how to improve.',
    body: `<p class="eyebrow">Learn</p>
<h1>Learn chess</h1>
<p class="lede">Guides to every stage of the game, from reading notation to winning rook endgames. Each one ends with something to try on the board.</p>
${LEVELS.map((level, i) => `<h2>${level}</h2>
<div class="grid">
${ARTICLES.filter(a => a.level === level).map(a => `  <a class="card" href="/learn/${a.slug}"><h3>${esc(a.title)}</h3><p>${esc(a.description)}</p></a>`).join('\n')}
</div>${i === 1 ? '\n<!--ad-->' : ''}`).join('\n')}
<a class="cta" href="/">Play now</a>`,
  };
  ARTICLES.forEach((a, i) => {
    const next = [1, 2].map(n => ARTICLES[(i + n) % ARTICLES.length]);
    STATIC[`/learn/${a.slug}`] = { title: a.title, description: a.description, body: `<p class="eyebrow"><a href="/learn">Learn</a> · ${a.level}</p>
<h1>${esc(a.title)}</h1>
<p class="lede">${esc(a.description)}</p>
${a.body}
<h2>Keep learning</h2>
<ul>${next.map(n => `<li><a href="/learn/${n.slug}">${esc(n.title)}</a></li>`).join('')}<li><a href="/learn">All guides</a></li></ul>
<a class="cta" href="/">Practise on the board</a>` };
  });

  const leaders = db.prepare(`SELECT u.name, u.rating, (SELECT COUNT(*) FROM games g WHERE g.rated = 1 AND (g.white = u.id OR g.black = u.id)) AS played
    FROM users u WHERE u.guest = 0 AND u.banned = 0 AND u.rd <= 110 ORDER BY u.rating DESC LIMIT 100`); // rd <= 110: provisional ratings aren't ranked
  const player = db.prepare('SELECT id, name, rating, rd, guest, created FROM users WHERE name = ?'); // name is COLLATE NOCASE
  const record = db.prepare(`SELECT COUNT(*) AS played,
      SUM((white = :id AND winner = 'w') OR (black = :id AND winner = 'b')) AS won,
      SUM(winner IS NULL) AS drawn FROM games WHERE rated = 1 AND (white = :id OR black = :id)`);
  const recent = db.prepare(`SELECT g.id, g.tc, g.winner, g.reason, g.rated, g.ended, g.white_change, g.black_change,
      wu.name AS white, bu.name AS black FROM games g LEFT JOIN users wu ON wu.id = g.white LEFT JOIN users bu ON bu.id = g.black
    WHERE g.white = ? OR g.black = ? ORDER BY g.ended DESC LIMIT 30`);
  const profiled = db.prepare(`SELECT u.name, MAX(g.ended) AS last FROM users u JOIN games g ON g.rated = 1 AND (g.white = u.id OR g.black = u.id)
    WHERE u.guest = 0 GROUP BY u.id ORDER BY last DESC LIMIT 5000`);
  const playerLink = name => name ? `<a href="/u/${esc(name)}">${esc(name)}</a>` : 'Anonymous';

  function leaderboard() {
    const rows = leaders.all();
    return {
      title: 'Chess Leaderboard: Top Rated Players',
      description: 'The top rated players on 3D Chess, ranked by their Glicko-2 rating from online games.',
      noindex: !rows.length, // an empty table says nothing: out of search until someone is ranked
      body: `<p class="eyebrow">Rankings</p>
<h1>Leaderboard</h1>
<p class="lede">The top rated players. Ratings use Glicko-2 and appear here once they're no longer provisional, after a few rated games.</p>
${rows.length ? `<div class="scroll"><table class="table">
<thead><tr><th class="rank">#</th><th>Player</th><th class="num">Rating</th><th class="num hide-sm">Rated games</th></tr></thead>
<tbody>
${rows.map((r, i) => `<tr><td class="rank">${i + 1}</td><td>${playerLink(r.name)}</td><td class="num">${Math.round(r.rating)}</td><td class="num hide-sm">${r.played}</td></tr>`).join('\n')}
</tbody></table></div>` : '<div class="card"><p>No ranked players yet. Play a few rated games online to be the first.</p></div>'}
<!--ad-->
<a class="cta" href="/">Play a rated game</a>`,
    };
  }

  function profile(u) {
    const rec = record.get({ id: u.id });
    const games = recent.all(u.id, u.id);
    const rating = `${Math.round(u.rating)}${u.rd > 110 ? '?' : ''}`;
    return {
      title: `${u.name}: ${rating} rated chess player`,
      description: `${u.name} plays chess on 3D Chess, rated ${rating}, with ${rec.played} rated game${rec.played === 1 ? '' : 's'}. See their recent games and results.`,
      noindex: !!u.guest || !rec.played, // guests are temporary; a profile with no rated games is an empty page
      body: `<p class="eyebrow">${u.guest ? 'Guest player' : 'Player'}</p>
<h1>${esc(u.name)}</h1>
<p class="muted">Joined ${day(u.created)}</p>
<div class="stats">
  <div class="stat"><b>${rating}</b><span>${u.rd > 110 ? 'Rating, provisional' : 'Rating'}</span></div>
  <div class="stat"><b>${rec.played}</b><span>Rated games</span></div>
  <div class="stat"><b>${rec.won ?? 0} / ${rec.drawn ?? 0} / ${rec.played - (rec.won ?? 0) - (rec.drawn ?? 0)}</b><span>Won / drawn / lost</span></div>
</div>
<h2>Recent games</h2>
${games.length ? `<div class="scroll"><table class="table">
<thead><tr><th>Result</th><th>Opponent</th><th class="hide-sm">Game</th><th class="num">Rating</th><th class="num hide-sm">Date</th></tr></thead>
<tbody>
${games.map(g => {
    const mine = g.white === u.name ? 'w' : 'b', outcome = !g.winner ? 'draw' : g.winner === mine ? 'win' : 'loss';
    const change = g[mine === 'w' ? 'white_change' : 'black_change'];
    return `<tr><td class="${outcome}"><a href="/game/${g.id}">${outcome[0].toUpperCase() + outcome.slice(1)}</a></td><td>${playerLink(mine === 'w' ? g.black : g.white)}</td>` +
      `<td class="hide-sm muted">${g.tc === 'none' ? 'No clock' : esc(g.tc)} · ${esc(g.reason)}</td>` +
      `<td class="num">${g.rated ? (change >= 0 ? '+' : '') + change : '<span class="muted">unrated</span>'}</td><td class="num hide-sm muted">${day(g.ended)}</td></tr>`;
  }).join('\n')}
</tbody></table></div>` : '<div class="card"><p>No finished games yet.</p></div>'}
<!--ad-->
<a class="cta" href="/">Play now</a>`,
    };
  }

  // --- /game/<id>: a finished game, to share and replay. Indexed when it's a real contest: rated and 10+ moves.
  const gameRow = db.prepare(`SELECT g.*, wu.name AS wname, wu.guest AS wguest, bu.name AS bname, bu.guest AS bguest
    FROM games g LEFT JOIN users wu ON wu.id = g.white LEFT JOIN users bu ON bu.id = g.black WHERE g.id = ?`);
  const sharedGames = db.prepare('SELECT id, ended, pgn FROM games WHERE rated = 1 ORDER BY ended DESC LIMIT 5000');
  function gamePage(g) {
    const chess = new Chess();
    chess.loadPgn(g.pgn);
    const moves = chess.history(), n = Math.ceil(moves.length / 2);
    const name = c => (c === 'w' ? g.wname : g.bname) ?? 'Anonymous';
    const who = c => (c === 'w' ? g.wname : g.bname) && !(c === 'w' ? g.wguest : g.bguest) ? playerLink(name(c)) : esc(name(c));
    const outcome = g.winner ? `${g.winner === 'w' ? 'White' : 'Black'} won ${HOW[g.reason] ?? `by ${g.reason}`}` : `Draw by ${g.reason}`;
    const summary = `${outcome} in ${n} move${n === 1 ? '' : 's'}`;
    const change = c => g[c === 'w' ? 'white_change' : 'black_change'];
    const side = c => `<div class="stat"><b>${who(c)}</b><span>${c === 'w' ? 'White' : 'Black'}${g.rated ? ` · rating ${change(c) >= 0 ? '+' : ''}${change(c)}` : ''}</span></div>`;
    return {
      title: `${name('w')} vs ${name('b')}: ${summary}`,
      description: `${name('w')} (White) vs ${name('b')} (Black), ${TC_NAME(g.tc).toLowerCase()} on 3D Chess, ${day(g.ended)}. ${summary}. Replay every move in 3D.`,
      noindex: !(g.rated && n >= 10),
      body: `<p class="eyebrow">${g.rated ? 'Rated' : 'Casual'} game · ${esc(TC_NAME(g.tc))} · ${day(g.ended)}</p>
<h1>${esc(name('w'))} vs ${esc(name('b'))}</h1>
<p class="lede">${esc(summary)}.</p>
<div class="stats">${side('w')}${side('b')}</div>
<div class="game">
${boardSvg(chess.fen(), { label: `Final position: ${summary}` })}
<ol class="moves">${Array.from({ length: n }, (_, i) => `<li><span>${esc(moves[2 * i])}</span><span>${esc(moves[2 * i + 1] ?? '')}</span></li>`).join('')}</ol>
</div>
<p><a class="cta" href="/?game=${g.id}">Replay in 3D</a> <a class="cta ghost" href="/">Play a game</a></p>
<details class="card"><summary>PGN</summary><pre>${esc(g.pgn)}</pre></details>
<!--ad-->`,
    };
  }

  // --- /puzzle: today's puzzle, /puzzle/<day>: the archive. The page shows it; "Solve it in 3D" plays it in the game.
  const puzzleOn = db.prepare('SELECT * FROM puzzles WHERE day = ?'), latestPuzzle = db.prepare('SELECT * FROM puzzles ORDER BY day DESC LIMIT 1');
  const puzzleDays = db.prepare('SELECT day, rating, themes FROM puzzles ORDER BY day DESC LIMIT ?');
  const theme = t => t.replace(/([a-z])([A-Z0-9])/g, '$1 $2').toLowerCase(); // mateIn3 -> mate in 3
  const longDay = d => new Date(d + 'T12:00Z').toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
  function puzzlePage(p, today) {
    const chess = new Chess(p.fen), side = chess.turn() === 'w' ? 'White' : 'Black';
    const sans = JSON.parse(p.solution).map(m => chess.move({ from: m.slice(0, 2), to: m.slice(2, 4), promotion: m[4] }).san);
    const themes = (p.themes ?? '').split(' ').filter(t => t && !['short', 'long', 'veryLong', 'oneMove', 'master', 'masterVsMaster'].includes(t)).map(theme);
    const mate = themes.find(t => t.startsWith('mate in'));
    const task = mate ? `${side} to move and ${mate}` : `${side} to move and win`;
    const archive = puzzleDays.all(31).filter(d => d.day !== p.day).slice(0, 30);
    return {
      title: today ? `Daily Chess Puzzle: ${task}` : `Chess Puzzle, ${day(Date.parse(p.day))}: ${task}`,
      description: `${task}. A new chess puzzle every day${p.rating ? `, this one rated ${p.rating}` : ''}${themes.length ? ` (${themes.slice(0, 3).join(', ')})` : ''}. Solve it on a 3D board, free.`,
      body: `<p class="eyebrow">${today ? 'Daily puzzle' : '<a href="/puzzle">Daily puzzle</a>'} · ${longDay(p.day)}</p>
<h1>${esc(task)}</h1>
<p class="lede">${p.rating ? `Rated ${p.rating}. ` : ''}${themes.length ? `Themes: ${esc(themes.join(', '))}.` : ''}</p>
<div class="game">
${boardSvg(p.fen, { flip: side === 'Black', label: `Puzzle position, ${side} to move` })}
<div>
<p>Find the best move for ${side}, then keep finding the best moves until the puzzle is solved. The board is shown from ${side}'s side.</p>
<p><a class="cta" href="/?puzzle=${p.day}">Solve it in 3D</a></p>
<details class="card"><summary>Show the solution</summary><p>${sans.map((m, i) => i % 2 ? `<span class="muted">${esc(m)}</span>` : `<b>${esc(m)}</b>`).join(' ')}</p>
<p class="muted">Bold moves are yours, the others are the replies.</p></details>
</div>
</div>
<p class="muted">Puzzles come from the <a href="https://database.lichess.org/#puzzles" rel="noopener">Lichess puzzle database</a> (CC0). A new one arrives every day.</p>
<!--ad-->
${archive.length ? `<h2>Earlier puzzles</h2>
<ul>${archive.map(d => `<li><a href="/puzzle/${d.day}">${longDay(d.day)}</a>${d.rating ? ` <span class="muted">· rated ${d.rating}</span>` : ''}</li>`).join('')}</ul>` : ''}`,
    };
  }
  const noPuzzle = { title: 'Daily Chess Puzzle', description: 'A new chess puzzle every day, to solve on a 3D board.', noindex: true,
    body: '<p class="eyebrow">Daily puzzle</p>\n<h1>Daily chess puzzle</h1>\n<p class="lede">Today\'s puzzle is on its way. Check back in a few minutes.</p>\n<a class="cta" href="/">Play a game meanwhile</a>' };

  // --- /admin: the owner's dashboard (server.js checks the admin login before rendering it) ---
  // ponytail: full scans of users/games on each view; add an index on games(ended) if it ever gets slow
  const counts = db.prepare(`SELECT
      (SELECT COUNT(*) FROM users WHERE guest = 0) AS accounts, (SELECT COUNT(*) FROM users WHERE guest = 1) AS guests,
      (SELECT COUNT(*) FROM users WHERE guest = 0 AND created > :d1) AS signups1, (SELECT COUNT(*) FROM users WHERE guest = 0 AND created > :d7) AS signups7,
      (SELECT COUNT(*) FROM users WHERE guest = 0 AND created > :d30) AS signups30,
      (SELECT COUNT(*) FROM users WHERE guest = 0 AND email_verified = 1) AS verified, (SELECT COUNT(*) FROM users WHERE google_sub IS NOT NULL) AS google,
      (SELECT COUNT(DISTINCT user_id) FROM sessions WHERE last_seen > :d1) AS active1, (SELECT COUNT(DISTINCT user_id) FROM sessions WHERE last_seen > :d7) AS active7,
      (SELECT COUNT(*) FROM games) AS games, (SELECT COUNT(*) FROM games WHERE rated = 1) AS rated,
      (SELECT COUNT(*) FROM games WHERE ended > :d1) AS games1, (SELECT COUNT(*) FROM games WHERE ended > :d7) AS games7,
      (SELECT COUNT(*) FROM games WHERE ended > :d30) AS games30`);
  const perDay = (table, col) => db.prepare(`SELECT date(${col} / 1000, 'unixepoch') AS day, COUNT(*) AS n FROM ${table}
    WHERE ${col} > ? ${table === 'users' ? 'AND guest = 0' : ''} GROUP BY day`);
  const gamesPerDay = perDay('games', 'ended'), signupsPerDay = perDay('users', 'created');
  const breakdown = col => db.prepare(`SELECT ${col} AS k, COUNT(*) AS n FROM games GROUP BY k ORDER BY n DESC LIMIT 12`);
  const byTc = breakdown('tc'), byReason = breakdown('reason'), byWinner = breakdown('winner');
  const statTop = db.prepare('SELECT key AS k, SUM(n) AS n FROM stats WHERE kind = ? AND day >= ? GROUP BY key ORDER BY n DESC LIMIT ?');
  const statDays = db.prepare(`SELECT day, SUM(CASE WHEN kind = 'visitors' THEN n ELSE 0 END) AS visitors, SUM(CASE WHEN kind = 'views' THEN n ELSE 0 END) AS views
    FROM stats WHERE day >= ? AND kind IN ('visitors', 'views') GROUP BY day`);
  const reports = db.prepare(`SELECT r.*, u.name, p.name AS player_name, p.banned AS player_banned FROM reports r
    LEFT JOIN users u ON u.id = r.user_id LEFT JOIN users p ON p.name = r.player ORDER BY r.created DESC LIMIT 50`);
  const banned = db.prepare('SELECT name FROM users WHERE banned = 1 ORDER BY name');
  // suspends or restores an account (see /admin/ban in server.js)
  const banForm = (name, isBanned) => `<form class="inline" method="post" action="/admin/ban"><input type="hidden" name="name" value="${esc(name)}">` +
    `<input type="hidden" name="ban" value="${isBanned ? 0 : 1}"><button type="submit">${isBanned ? 'Unban' : 'Ban'} ${esc(name)}</button></form>`;
  const newest = db.prepare('SELECT name, created, email_verified, google_sub IS NOT NULL AS google FROM users WHERE guest = 0 ORDER BY created DESC LIMIT 15');

  function admin({ online, rooms }) {
    const now = Date.now(), DAY = 864e5;
    const c = counts.get({ d1: now - DAY, d7: now - 7 * DAY, d30: now - 30 * DAY });
    const since = now - 14 * DAY, toMap = rows => Object.fromEntries(rows.map(r => [r.day, r.n]));
    const g = toMap(gamesPerDay.all(since)), s = toMap(signupsPerDay.all(since));
    const days = Array.from({ length: 14 }, (_, i) => new Date(now - i * DAY).toISOString().slice(0, 10));
    const peak = Math.max(1, ...days.map(d => g[d] ?? 0));
    const stat = (v, label) => `<div class="stat"><b>${v}</b><span>${label}</span></div>`;
    const table = (head, rows) => `<div class="scroll"><table class="table"><thead><tr>${head}</tr></thead><tbody>\n${rows.join('\n')}\n</tbody></table></div>`;
    const counted = (title, rows, name) => `<h2>${title}</h2>` + (rows.length
      ? table('<th>' + title.split(' ')[0] + '</th><th class="num">Games</th>', rows.map(r => `<tr><td>${esc(name(r.k))}</td><td class="num">${r.n}</td></tr>`))
      : '<p class="muted">No games yet.</p>');
    // traffic: the daily totals in the stats table (see countView in server.js)
    const iso = ms => new Date(ms).toISOString().slice(0, 10), d30 = iso(now - 29 * DAY);
    const perDay = Object.fromEntries(statDays.all(d30).map(r => [r.day, r]));
    const days30 = Array.from({ length: 30 }, (_, i) => iso(now - i * DAY));
    const visitors = n => days30.slice(0, n).reduce((a, d) => a + (perDay[d]?.visitors ?? 0), 0);
    const views30 = days30.reduce((a, d) => a + (perDay[d]?.views ?? 0), 0), v30 = visitors(30), vPeak = Math.max(1, ...days30.map(d => perDay[d]?.visitors ?? 0));
    const ev = Object.fromEntries(statTop.all('event', d30, 50).map(r => [r.k, r.n])), e = k => ev[k] ?? 0;
    const pct = (a, b) => b ? `${Math.round(a / b * 100)}%` : '—';
    const funnel = [
      ['Visitors', v30, `${e('no_webgl')} couldn't run 3D (no WebGL)`],
      ['Started a game', e('play_computer') + e('pass_and_play') + e('friend_game_created') + e('seek'), 'computer, pass and play, friend link or quick pairing'],
      ['Played the computer', e('play_computer'), ''],
      ['Pass and play', e('pass_and_play'), ''],
      ['Made a friend link', e('friend_game_created'), `${pct(e('friend_joined'), e('friend_game_created'))} of links were opened by a friend`],
      ['Searched quick pairing', e('seek'), `${pct(2 * e('paired'), e('seek'))} found an opponent`],
      ['Finished a game on this device', e('local_game_finished'), ''],
      ['Finished an online game', c.games30, ''],
      ['Started the daily puzzle', e('puzzle_started'), `${pct(e('puzzle_solved'), e('puzzle_started'))} solved it`],
      ['Replayed a game', e('replay'), ''],
      ['Shared a game', e('share'), ''],
      ['Clicked Support', e('support_click'), ''],
      ['Became a guest', e('guest_account'), ''],
      ['Signed up', e('signup'), ''],
    ];
    const top = (title, kind, label = k => k, n = 15) => { const rows = statTop.all(kind, d30, n); return `<div><h3>${title}</h3>` + (rows.length
      ? table(`<th>${title}</th><th class="num">${{ views: 'Views', source: 'Visits' }[kind] ?? 'Visitors'}</th>`, rows.map(r => `<tr><td>${esc(label(r.k))}</td><td class="num">${r.n}</td></tr>`))
      : '<p class="muted">Nothing yet.</p>') + '</div>'; };
    return {
      title: 'Admin', description: 'Site stats.', noindex: true,
      body: `<p class="eyebrow">Admin</p>
<h1>Stats</h1>
<p class="muted">As of ${new Date(now).toISOString().slice(0, 16).replace('T', ' ')} UTC · <a href="/admin">Refresh</a></p>
<form class="signout" method="post" action="/admin/logout"><button type="submit">Sign out</button></form>
<h2>Traffic</h2>
<p class="muted">Counted without cookies; a visitor is counted once a day. Bots are left out.</p>
<div class="stats">${stat(visitors(1), 'Visitors today')}${stat(visitors(7), 'Visitors, 7 days')}${stat(v30, 'Visitors, 30 days')}${stat(views30, 'Page views, 30 days')}</div>
<h2>What players do</h2>
<p class="muted">Last 30 days, with each action per 100 visitors.</p>
${table('<th>Action</th><th class="num">Count</th><th class="num">Per 100 visitors</th><th class="hide-sm"></th>', funnel.map(([label, n, note]) =>
  `<tr><td>${label}</td><td class="num">${n}</td><td class="num">${v30 ? Math.round(n / v30 * 100) : '—'}</td><td class="hide-sm muted">${esc(note)}</td></tr>`))}
<h2>Last 30 days</h2>
${table('<th>Day (UTC)</th><th class="num">Visitors</th><th></th><th class="num">Views</th>', days30.map(d =>
  `<tr><td>${d}</td><td class="num">${perDay[d]?.visitors ?? 0}</td><td><span class="bar" style="width:${Math.round((perDay[d]?.visitors ?? 0) / vPeak * 100)}%"></span></td><td class="num">${perDay[d]?.views ?? 0}</td></tr>`))}
<div class="split">
${top('Page', 'views')}
${top('Source', 'source')}
${top('Device', 'device', k => k[0].toUpperCase() + k.slice(1))}
${top('Country', 'country', k => { try { return new Intl.DisplayNames(['en'], { type: 'region' }).of(k); } catch { return k; } })}
</div>
<h2>Now</h2>
<div class="stats">${stat(online, 'Connected players')}${stat(rooms, 'Live rooms')}${stat(c.active1, 'Active, last 24 h')}${stat(c.active7, 'Active, last 7 days')}</div>
<h2>Accounts</h2>
<div class="stats">${stat(c.accounts, 'Accounts')}${stat(c.guests, 'Guests')}${stat(`${c.signups1} / ${c.signups7} / ${c.signups30}`, 'Sign-ups, 1 / 7 / 30 days')}${stat(c.verified, 'Verified email')}${stat(c.google, 'Google linked')}</div>
<h2>Games</h2>
<div class="stats">${stat(c.games, 'Games')}${stat(c.rated, 'Rated')}${stat(`${c.games1} / ${c.games7} / ${c.games30}`, 'Games, 1 / 7 / 30 days')}</div>
<h2>Last 14 days</h2>
${table('<th>Day (UTC)</th><th class="num">Games</th><th></th><th class="num">Sign-ups</th>', days.map(d =>
  `<tr><td>${d}</td><td class="num">${g[d] ?? 0}</td><td><span class="bar" style="width:${Math.round((g[d] ?? 0) / peak * 100)}%"></span></td><td class="num">${s[d] ?? 0}</td></tr>`))}
${counted('Results', byWinner.all(), k => ({ w: 'White won', b: 'Black won' })[k] ?? 'Draw')}
${counted('Clock', byTc.all(), k => k === 'none' ? 'No clock' : k)}
${counted('Ending', byReason.all(), k => k)}
<h2 id="reports">Reports</h2>
<p class="muted">Bug reports, and players reported by their opponent. Before banning, open the player's games: look for engine-like play across several games, not one good game. A ban signs them out, stops them signing in or playing, and takes them off the leaderboard.</p>
${(() => { const rs = reports.all(); return rs.length ? rs.map(r => `<details class="report"><summary>${r.player ? '<span class="tag">Player</span> ' : ''}<b>${esc(r.message.slice(0, 90))}${r.message.length > 90 ? '…' : ''}</b> <span class="muted">· ${r.name ? esc(r.name) : 'signed out'} · ${new Date(r.created).toISOString().slice(0, 16).replace('T', ' ')} UTC</span></summary>
${r.player ? `<p>Reported player: ${r.player_name ? `${playerLink(r.player_name)}${r.player_banned ? ' <span class="tag">banned</span>' : ''} ${banForm(r.player_name, r.player_banned)}` : `${esc(r.player)} (account no longer exists)`}</p>` : ''}
<p>${esc(r.message)}</p>
<p class="muted">Page: ${esc(r.page || '—')}<br>Browser: ${esc(r.ua || '—')}</p>
${r.game ? `<pre>${esc(r.game)}</pre>` : ''}${r.errors ? `<p class="muted">Script errors:</p><pre>${esc(r.errors)}</pre>` : ''}</details>`).join('\n') : '<p class="muted">No reports. Reports are deleted after 90 days.</p>'; })()}
<h3>Banned players</h3>
${(() => { const b = banned.all(); return b.length ? `<p>${b.map(u => `${playerLink(u.name)} ${banForm(u.name, true)}`).join('<br>')}</p>` : '<p class="muted">None.</p>'; })()}
<h2>Newest accounts</h2>
${table('<th>Player</th><th class="hide-sm">Sign-in</th><th class="num">Joined</th>', newest.all().map(u =>
  `<tr><td>${playerLink(u.name)}</td><td class="hide-sm muted">${[u.email_verified && 'verified email', u.google && 'Google'].filter(Boolean).join(', ') || '—'}</td><td class="num muted">${day(u.created)}</td></tr>`))}`,
    };
  }

  const adminLogin = error => ({
    title: 'Admin sign in', description: 'Sign in to the 3D Chess admin.', noindex: true,
    body: `<div class="card login">
<p class="eyebrow">Admin</p>
<h1>Sign in</h1>
<p class="muted">Site stats for the owner. This isn't your game account.</p>
${error ? `<p class="form-error" role="alert">${esc(error)}</p>\n` : ''}<form method="post" action="/admin/login">
<label>Username<input name="username" autocomplete="username" autocapitalize="none" spellcheck="false" maxlength="100" required autofocus></label>
<label>Password<input name="password" type="password" autocomplete="current-password" maxlength="200" required></label>
<button class="cta" type="submit">Sign in</button>
</form>
</div>`,
  });

  const notFound = { title: 'Page not found', description: 'This page does not exist.', noindex: true,
    body: '<p class="eyebrow">404</p>\n<h1>Page not found</h1>\n<p class="lede">That page doesn\'t exist, or the player has deleted their account.</p>\n<a class="cta" href="/">Back to the game</a>' };

  return {
    // { status, html, noindex } for a page, { redirect } to its canonical address, or null when the path isn't a page
    render(path) {
      if (STATIC[path]) return { status: 200, html: layout({ path, ...STATIC[path] }) };
      if (path === '/leaderboard') { const lb = leaderboard(); return { status: 200, noindex: lb.noindex, html: layout({ path, ...lb }) }; }
      if (path === '/puzzle') {
        const p = latestPuzzle.get();
        return { status: 200, noindex: !p, html: layout({ path, ...(p ? puzzlePage(p, true) : noPuzzle) }) };
      }
      const pm = path.match(/^\/puzzle\/(\d{4}-\d{2}-\d{2})$/);
      if (pm) {
        const p = puzzleOn.get(pm[1]);
        if (!p) return { status: 404, html: layout({ path, ...notFound }) };
        if (p.day === latestPuzzle.get().day) return { redirect: '/puzzle' }; // today's lives at /puzzle until tomorrow
        // past puzzles: short pages, one more every day; kept out of search so the site is judged on its guides
        return { status: 200, noindex: true, html: layout({ path, ...puzzlePage(p, false), noindex: true }) };
      }
      const gm = path.match(/^\/game\/(\d{1,12})$/);
      if (gm) {
        const g = gameRow.get(Number(gm[1]));
        if (!g) return { status: 404, html: layout({ path, ...notFound }) };
        const pg = gamePage(g);
        return { status: 200, noindex: pg.noindex, html: layout({ path, ...pg }) };
      }
      const m = path.match(/^\/u\/([A-Za-z0-9_]{1,40})$/);
      if (!m) return null;
      const u = player.get(m[1]);
      if (!u) return { status: 404, html: layout({ path, ...notFound }) };
      if (u.name !== m[1]) return { redirect: `/u/${u.name}` }; // one address per player, whatever the capitalisation
      const pg = profile(u);
      return { status: 200, noindex: pg.noindex, html: layout({ path, ...pg }) };
    },
    notFound: path => layout({ path, ...notFound }),
    admin: live => layout({ path: '/admin', ...admin(live) }),
    adminLogin: error => layout({ path: '/admin', ...adminLogin(error) }),
    // /llms.txt (llmstxt.org): what the site is and its main pages, in Markdown, for AI assistants and agents
    llmsTxt: () => {
      const item = p => `- [${STATIC[p].title}](${APP_URL}${p}): ${STATIC[p].description}`;
      return `# 3D Chess

> Free chess in the browser on a realistic 3D board: play anyone online (clocks, Glicko-2 ratings), play a friend by link, play the Stockfish computer at four levels, pass and play on one screen, and solve a daily puzzle. No download; the game itself needs JavaScript and WebGL.

## Play

- [Play now](${APP_URL}/): the 3D board and menu
${['/play-chess-against-computer', '/play-chess-with-friends', '/how-to-play'].map(item).join('\n')}
- [Daily puzzle](${APP_URL}/puzzle): a new chess puzzle every day, solved on the 3D board
- [Leaderboard](${APP_URL}/leaderboard): the top rated players, by Glicko-2 rating from online games

## Learn

${['/learn', ...ARTICLES.map(a => `/learn/${a.slug}`)].map(item).join('\n')}

## Optional

${['/about', '/privacy', '/terms'].map(item).join('\n')}
`;
    },
    // for sitemap.xml: the pages and every registered player with a rated game, as [path, lastmod ms or null]
    sitemap: () => [['/', null], ...(leaders.all().length ? [['/leaderboard', null]] : []), ...puzzleDays.all(1).map(p => ['/puzzle', Date.parse(p.day)]), ...Object.keys(STATIC).map(p => [p, null]),
      ...profiled.all().map(r => [`/u/${r.name}`, r.last]),
      ...sharedGames.all().filter(g => fullMoves(g.pgn) >= 10).map(g => [`/game/${g.id}`, g.ended])],
  };
}
