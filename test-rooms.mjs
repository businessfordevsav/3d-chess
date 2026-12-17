// Smoke test for the room server: npm test
import { spawn } from 'node:child_process';
import assert from 'node:assert/strict';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { rmSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import WebSocket from 'ws';
import { randomBytes, createHash } from 'node:crypto';
import { glicko2 } from './glicko2.js';
import { createServer } from 'node:http';

// the worked example from Glickman's Glicko-2 paper
const ex = glicko2({ rating: 1500, rd: 200, vol: 0.06 }, [[{ rating: 1400, rd: 30 }, 1], [{ rating: 1550, rd: 100 }, 0], [{ rating: 1700, rd: 300 }, 0]]);
assert.deepEqual([ex.rating.toFixed(2), ex.rd.toFixed(2), ex.vol.toFixed(5)], ['1464.05', '151.52', '0.06000']);

const PORT = 3999, BASE = `http://localhost:${PORT}`, DB_FILE = join(tmpdir(), `chess-test-${process.pid}.db`);
// a stand-in for Lichess's daily puzzle: first an illegal one (must be refused), then a real one (after the restart below)
const ILLEGAL = { puzzle: { id: 'bad', fen: '7k/8/8/8/8/8/8/K7 w - - 0 1', solution: ['a1a3'], themes: [] } };
const GOOD = { puzzle: { id: 'qk5tG', rating: 1806, fen: '8/B3bK2/5p1k/6r1/6R1/p7/6p1/8 w - - 1 1', solution: ['g4h4', 'g5h5', 'a7e3', 'h6h7', 'h4h5'], themes: ['mateIn3', 'endgame'] } };
let puzzleCalls = 0;
const lichess = createServer((req, res) => res.end(JSON.stringify(puzzleCalls++ ? GOOD : ILLEGAL))).listen(3998);
let srv;
async function startServer() {
  srv = spawn(process.execPath, ['--no-warnings', 'server.js'], { cwd: import.meta.dirname, env: { ...process.env, PORT, DB_FILE, TRUST_PROXY: '1', PUZZLE_URL: 'http://localhost:3998/' }, stdio: ['ignore', 'pipe', 'inherit'] });
  await new Promise(r => srv.stdout.once('data', r));
}
async function stopServer() {
  const exited = new Promise(r => srv.once('exit', r));
  srv.kill();
  await exited;
}
await startServer();

// each connection gets its own address (the server trusts X-Forwarded-For here): rated games need
// the two players on different networks
let nextIp = 0;
// playing needs an account, so a client without a cookie signs in as a fresh guest account; written straight
// to the database (WAL lets the server read it at once) so client() can stay synchronous
let guestDb, guestSeq = 0;
function guestCookie() {
  if (!guestDb) { guestDb = new DatabaseSync(DB_FILE); guestDb.exec('PRAGMA busy_timeout = 5000'); }
  const raw = randomBytes(32).toString('hex'), now = Date.now();
  const { lastInsertRowid } = guestDb.prepare('INSERT INTO users (name, hash, created, guest) VALUES (?, ?, ?, 1)').run(`Guest_t${process.pid}_${guestSeq++}`, '', now);
  guestDb.prepare('INSERT INTO sessions (token, user_id, created, ua, last_seen) VALUES (?, ?, ?, ?, ?)')
    .run(createHash('sha256').update(raw).digest('hex'), Number(lastInsertRowid), now, null, now);
  return `sid=${raw}`;
}
function client(cookie = guestCookie()) {
  const headers = { 'x-forwarded-for': `10.1.${nextIp >> 8}.${nextIp++ & 255}`, ...(cookie ? { cookie } : {}) };
  const ws = new WebSocket(`ws://localhost:${PORT}/ws`, { headers }), inbox = [], waiting = [];
  ws.on('message', d => {
    const m = JSON.parse(d), i = waiting.findIndex(([t]) => t === m.t);
    i >= 0 ? waiting.splice(i, 1)[0][1](m) : inbox.push(m);
  });
  const next = t => {
    const i = inbox.findIndex(m => m.t === t);
    return i >= 0 ? Promise.resolve(inbox.splice(i, 1)[0]) : new Promise(r => waiting.push([t, r]));
  };
  const opened = new Promise(r => ws.once('open', r));
  return { ws, next, cookie, send: async m => { await opened; ws.send(JSON.stringify(m)); } };
}
const moves = pgn => pgn.replace(/\[.*?\]\s*/g, '').replace(/\s*(\*|1-0|0-1|1\/2-1\/2)$/, '').trim(); // just the moves

try {
  // create, then a friend joins and gets the other colour
  const a = client();
  a.send({ t: 'create', tc: '3+2' });
  const ja = await a.next('joined');
  const sa = await a.next('state');
  assert.equal(sa.tc, '3+2');
  assert.deepEqual(sa.clock, { running: null, w: 180000, b: 180000 });
  const b = client();
  b.send({ t: 'join', room: ja.room });
  const jb = await b.next('joined');
  const s = await b.next('state');
  assert.deepEqual(s.seats, { w: 'here', b: 'here' });
  const aColor = (await a.next('state')).you;
  jb.color = s.you;
  assert.notEqual(jb.color, aColor);
  const [white, black] = aColor === 'w' ? [a, b] : [b, a];

  // moving out of turn and illegal moves change nothing
  black.send({ t: 'move', from: 'e7', to: 'e5' });
  assert.equal(moves((await black.next('state')).pgn), '');
  await white.next('state');
  white.send({ t: 'move', from: 'e2', to: 'e5' });
  assert.equal(moves((await white.next('state')).pgn), '');
  await black.next('state');

  // a legal move reaches both players and starts Black's clock
  white.send({ t: 'move', from: 'e2', to: 'e4' });
  const after = await black.next('state');
  assert.equal(moves(after.pgn), '1. e4');
  assert.equal(after.clock.running, 'b');
  assert.equal(after.clock.w, 180000); // White's first move is free, no increment yet
  await white.next('state');

  // a third person watches: no seat, no token, and can't move or chat
  const c = client();
  c.send({ t: 'join', room: ja.room });
  assert.equal((await c.next('joined')).token, null);
  const watching = await c.next('state');
  assert.equal(watching.you, null);
  assert.equal(watching.watchers, 1);
  await a.next('state'); await b.next('state');
  c.send({ t: 'move', from: 'e7', to: 'e5' });
  c.send({ t: 'chat', text: 'hi from the crowd' });

  // chat from a player reaches both players and the spectator
  white.send({ t: 'chat', text: '  good luck!  ' });
  for (const x of [a, b, c]) {
    let log;
    do log = (await x.next('chat')).log; while (!log.length); // skip the history sent on joining
    assert.deepEqual(log.map(m => [m.from, m.text]), [['w', 'good luck!']]);
    assert.match(log[0].name, /^Guest_/); // guest accounts show their Guest_ name
  }

  // a player who drops can come back to the same seat with their token
  b.ws.close();
  assert.equal((await a.next('state')).seats[jb.color], 'away');
  await c.next('state');
  const b2 = client(b.cookie); // the same guest account comes back
  b2.send({ t: 'join', room: ja.room, token: jb.token });
  await b2.next('joined');
  const back = await b2.next('state');
  assert.equal(back.you, jb.color);
  assert.equal(moves(back.pgn), '1. e4');
  assert.equal((await a.next('state')).seats[jb.color], 'here');
  await c.next('state');

  // draw offer: offering twice from one side does nothing; the other side accepting ends the game
  const both = async () => [await a.next('state'), await b2.next('state')];
  const blackLive = jb.color === 'b' ? b2 : a, whiteLive = jb.color === 'b' ? a : b2;
  whiteLive.send({ t: 'draw' });
  let [x] = await both();
  assert.equal(x.drawOffer, 'w');
  blackLive.send({ t: 'decline' });
  [x] = await both();
  assert.equal(x.drawOffer, null);
  whiteLive.send({ t: 'draw' });
  await both();
  blackLive.send({ t: 'draw' });
  [x] = await both();
  assert.deepEqual(x.result, { winner: null, reason: 'agreement', gameId: x.result.gameId });
  assert.ok(x.result.gameId > 0, 'a finished game tells the players its /game/<id> page');
  assert.equal(x.clock.running, null);

  // moves after the game ends are refused
  blackLive.send({ t: 'move', from: 'e7', to: 'e5' });
  [x] = await both();
  assert.equal(moves(x.pgn), '1. e4');

  // rematch needs both players, then colours swap and the clock resets
  whiteLive.send({ t: 'rematch' });
  [x] = await both();
  assert.deepEqual(x.rematch, ['w']);
  blackLive.send({ t: 'rematch' });
  const [ra, rb] = await both();
  assert.equal(moves(ra.pgn), '');
  assert.equal(ra.result, null);
  assert.equal(ra.clock.w, 180000);
  assert.equal(ra.you, aColor === 'w' ? 'b' : 'w');
  assert.notEqual(ra.you, rb.you);

  // resigning ends the game for the other side
  const newWhite = ra.you === 'w' ? a : b2;
  newWhite.send({ t: 'resign' });
  [x] = await both();
  assert.deepEqual(x.result, { winner: 'b', reason: 'resignation' }); // no moves yet: nothing saved, so no game page

  // matchmaking: two seekers on the same time control get paired; the lobby lists live games
  const lob = client();
  lob.send({ t: 'lobby' });
  await lob.next('lobby');
  const s1 = client(), s2 = client();
  s1.send({ t: 'seek', tc: '10+0' });
  assert.equal((await s1.next('seeking')).tc, '10+0');
  s2.send({ t: 'seek', tc: '10+0' });
  const [p1, p2] = [await s1.next('joined'), await s2.next('joined')];
  assert.equal(p1.room, p2.room);
  const [st1, st2] = [await s1.next('state'), await s2.next('state')];
  assert.notEqual(st1.you, st2.you);
  assert.equal(st1.tc, '10+0');
  let listed;
  do listed = await lob.next('lobby'); while (!listed.games.some(g => g.id === p1.room));
  assert.deepEqual(listed.seeking, []);

  // accounts: sign up, bad input, duplicates, wrong password, JSON-only posts
  const post = (path, body, type = 'application/json') => fetch(BASE + path, { method: 'POST', headers: { 'content-type': type }, body: JSON.stringify(body) });
  const signup = async name => {
    const r = await post('/api/signup', { name, email: `${name}@example.test`, password: 'correct horse' });
    assert.equal(r.status, 201);
    return r.headers.get('set-cookie').split(';')[0];
  };
  const alice = await signup('alice'), bob = await signup('bob');
  assert.equal((await post('/api/signup', { name: 'ALICE', email: 'alice2@example.test', password: 'correct horse' })).status, 409);
  assert.equal((await post('/api/signup', { name: 'x', email: 'x@example.test', password: 'correct horse' })).status, 400);
  assert.equal((await post('/api/signup', { name: 'carol', email: 'carol@example.test', password: 'short' })).status, 400);
  assert.equal((await post('/api/login', { name: 'alice', password: 'wrong password' })).status, 401);
  assert.equal((await post('/api/login', { name: 'alice', password: 'correct horse' }, 'text/plain')).status, 415);
  const login = await post('/api/login', { name: 'alice', password: 'correct horse' });
  assert.equal((await login.json()).user.name, 'alice');
  const me = await (await fetch(BASE + '/api/me', { headers: { cookie: alice } })).json();
  assert.deepEqual({ ...me.user, id: 0 }, { id: 0, name: 'alice', rating: 1500, provisional: true, guest: false, hasEmail: true, emailVerified: false });

  // a rated game between two accounts: names in state, Elo after the result, saved to both profiles
  const ua = client(alice), ub = client(bob);
  ua.send({ t: 'create', tc: 'none' });
  const room = (await ua.next('joined')).room;
  await ua.next('state');
  ub.send({ t: 'join', room });
  await ub.next('joined');
  const st = await ub.next('state');
  await ua.next('state');
  assert.deepEqual(Object.values(st.players).map(p => p.name).sort(), ['alice', 'bob']);
  const [uw, ubk] = st.you === 'w' ? [ub, ua] : [ua, ub];
  let final;
  for (const [who, from, to] of [[uw, 'f2', 'f3'], [ubk, 'e7', 'e5'], [uw, 'g2', 'g4'], [ubk, 'd8', 'h4']]) { // fool's mate
    who.send({ t: 'move', from, to });
    [final] = [await ua.next('state'), await ub.next('state')];
  }
  assert.equal(final.result.reason, 'checkmate');
  assert.deepEqual(final.result.changes, { w: -162, b: 162 }); // Glicko-2: two new, uncertain ratings move a lot
  const loserName = st.you === 'w' ? 'bob' : 'alice';
  const prof = await (await fetch(BASE + '/api/users/' + loserName)).json();
  assert.equal(prof.rating, 1338);
  assert.equal(prof.provisional, true);
  assert.equal(prof.games.length, 1);
  assert.equal(prof.games[0].reason, 'checkmate');
  const saved = await (await fetch(BASE + '/api/games/' + prof.games[0].id)).json();
  assert.match(saved.pgn, /Qh4#/);
  // its public page: who played, the result, the moves; a 2-move game stays out of search
  const page = await fetch(BASE + '/game/' + saved.id), html = await page.text();
  assert.equal(page.status, 200);
  assert.match(html, /<h1>alice vs bob<\/h1>|<h1>bob vs alice<\/h1>/);
  assert.match(html, /Black won by checkmate in 2 moves/);
  assert.match(html, /<span>Qh4#<\/span>/);
  assert.match(html, /<meta name="robots" content="noindex">/);
  assert.equal(final.result.gameId, saved.id);
  assert.equal((await fetch(BASE + '/game/999999')).status, 404);

  // a signed-in player gets their seat back without the tab's token, e.g. after closing the tab
  ua.ws.close();
  const ua2 = client(alice);
  ua2.send({ t: 'join', room });
  await ua2.next('joined');
  assert.equal((await ua2.next('state')).you, st.you === 'w' ? 'b' : 'w');

  // a WebSocket opened from another site's page doesn't get the user's account
  const evil = new WebSocket(`ws://localhost:${PORT}/ws`, { headers: { cookie: bob, origin: 'http://evil.example' } }), evilMsgs = [];
  evil.on('message', d => evilMsgs.push(JSON.parse(d)));
  await new Promise(r => evil.once('open', r));
  evil.send(JSON.stringify({ t: 'join', room }));
  await new Promise(r => setTimeout(r, 300));
  assert.equal(evilMsgs.find(m => m.t === 'state').you, null); // only a spectator, not bob's seat
  for (const x of [ua2, ub]) x.ws.close();
  evil.close();

  // over HTTPS (here: a proxy saying so) the session cookie is marked Secure
  const viaHttps = await fetch(BASE + '/api/signup', { method: 'POST', headers: { 'content-type': 'application/json', 'x-forwarded-proto': 'https' },
    body: JSON.stringify({ name: 'dave', email: 'dave@example.test', password: 'correct horse' }) });
  assert.match(viaHttps.headers.get('set-cookie'), /; Secure/);
  assert.doesNotMatch(alice, /Secure/);

  {
  // games in progress survive a server restart: same moves, same seat, clock paused while down
  const q1 = client(), q2 = client();
  q1.send({ t: 'create', tc: '10+0' });
  const live = await q1.next('joined');
  await q1.next('state');
  q2.send({ t: 'join', room: live.room });
  const live2 = await q2.next('joined');
  const before = await q2.next('state');
  await q1.next('state');
  const [lw, lwTok] = before.you === 'w' ? [q2, live2.token] : [q1, live.token];
  lw.send({ t: 'move', from: 'd2', to: 'd4' });
  let moved; // skip any state queued before the move
  do moved = await lw.next('state'); while (!moved.pgn.includes('d4'));
  q1.ws.close(); q2.ws.close();
  await stopServer();

  // also plant two games whose side to move has 50 ms left, to check both ways of losing on time (FIDE 6.9)
  const plant = (id, fen) => new DatabaseSync(DB_FILE).prepare('INSERT INTO live_rooms VALUES (?, ?, ?)').run(id, JSON.stringify({
    tc: '1+0', pgn: `[SetUp "1"]\n[FEN "${fen}"]\n\n*`, seats: { w: { token: 't1', userId: null }, b: { token: 't2', userId: null } },
    clock: { w: 50, b: 6e4, inc: 0, running: 'w', since: Date.now() }, result: null, drawOffer: null, rematch: [], chat: [], savedAt: Date.now() }), Date.now());
  plant('bare0001', '4k3/8/8/8/8/8/8/4K2Q w - - 0 1');  // Black has only a king: White's flag is a draw
  plant('queen001', '3qk3/8/8/8/8/8/8/4K3 w - - 0 1');  // Black has a queen: White loses on time
  await startServer();

  const back = client(lw.cookie);
  back.send({ t: 'join', room: live.room, token: lwTok });
  await back.next('joined');
  const resumed = await back.next('state');
  assert.equal(moves(resumed.pgn), '1. d4');
  assert.equal(resumed.you, 'w'); // lw is whoever played White
  assert.equal(resumed.clock.running, 'b');
  assert.ok(Math.abs(resumed.clock.b - moved.clock.b) < 1000, 'clock paused during the restart');
  back.ws.close();
  await new Promise(r => setTimeout(r, 300)); // let the planted clocks run out
  for (const [id, result] of [['bare0001', { winner: null, reason: 'timeout vs insufficient material' }], ['queen001', { winner: 'b', reason: 'timeout' }]]) {
    const w = client();
    w.send({ t: 'join', room: id, token: 't1' });
    await w.next('joined');
    assert.deepEqual((await w.next('state')).result, result, id);
    w.ws.close();
  }
  }

  // only the page and the model folder are served
  assert.equal((await fetch(BASE + '/')).status, 200);
  assert.equal((await fetch(BASE + '/g/' + ja.room)).status, 200);
  assert.equal((await fetch(BASE + '/models/chess_set/chess_set_1k.gltf')).status, 200);
  for (const p of ['/icon.svg', '/favicon.ico']) assert.equal((await fetch(BASE + p)).headers.get('content-type'), 'image/svg+xml', p);
  for (const p of ['/server.js', '/package.json', '/models/../server.js', '/models/%2e%2e/server.js']) assert.equal((await fetch(BASE + p)).status, 404, p);

  // the daily puzzle: the illegal one before the restart was refused, the real one since then is stored and shown
  const today = new Date().toISOString().slice(0, 10);
  assert.equal(puzzleCalls, 2, 'one fetch per start while the day has no puzzle');
  const puz = await (await fetch(BASE + '/api/puzzles/' + today)).json();
  assert.deepEqual([puz.fen, puz.solution.length], [GOOD.puzzle.fen, 5]);
  assert.equal((await (await fetch(BASE + '/api/puzzles/latest')).json()).day, today, 'the menu\'s Daily puzzle button');
  const puzPage = await (await fetch(BASE + '/puzzle')).text();
  assert.match(puzPage, /<h1>White to move and mate in 3<\/h1>/);
  const css = puzPage.match(/href="(\/pages\.css\?v=[0-9a-f]{10})"/)?.[1];
  assert.ok(css, 'the stylesheet link is versioned, so a deploy reaches browsers that cached the old one');
  assert.equal((await fetch(BASE + css)).status, 200);
  assert.match(puzPage, /<b>Rh4\+<\/b> <span class="muted">Rh5<\/span>/);
  assert.match(puzPage, new RegExp(`href="/\\?puzzle=${today}"`));
  assert.equal((await fetch(BASE + '/puzzle/' + today, { redirect: 'manual' })).headers.get('location'), '/puzzle');
  assert.equal((await fetch(BASE + '/puzzle/2001-01-01')).status, 404);
  for (const p of ['/play-chess-against-computer', '/play-chess-with-friends']) assert.equal((await fetch(BASE + p)).status, 200, p);
  // IndexNow's proof of ownership: the key, at /<key>.txt
  assert.equal(await (await fetch(BASE + '/9ccd1fee3b1c59007a96b46363ce1eda.txt')).text(), '9ccd1fee3b1c59007a96b46363ce1eda');

  // "Report a bug": stored with the reporter's account and browser, checked and rate-limited per network
  const report = (body, headers = {}) => fetch(BASE + '/api/report', { method: 'POST', headers: { 'content-type': 'application/json', 'x-forwarded-for': '10.77.0.1', ...headers }, body: JSON.stringify(body) });
  const reporter = guestCookie();
  assert.equal((await report({ message: 'The knight jumped to the wrong square', page: '/ (Pass and play)', game: '1. e4 *', errors: 'x is undefined' },
    { cookie: reporter, 'user-agent': 'TestBrowser/1' })).status, 201);
  assert.equal((await report({ message: 'hey' })).status, 400, 'too short');
  assert.equal((await report({ message: 'x'.repeat(2001) })).status, 400, 'too long');
  assert.equal((await report({ message: 42 })).status, 400, 'not a string');
  assert.equal((await fetch(BASE + '/api/report', { method: 'POST', body: 'message=hello+there' })).status, 415, 'a plain form post (CSRF) is refused');
  const rdb = new DatabaseSync(DB_FILE);
  const rep = rdb.prepare('SELECT r.*, u.name FROM reports r LEFT JOIN users u ON u.id = r.user_id').get();
  assert.deepEqual([rep.message, rep.page, rep.game, rep.errors, rep.ua, !!rep.name], ['The knight jumped to the wrong square', '/ (Pass and play)', '1. e4 *', 'x is undefined', 'TestBrowser/1', true]);
  for (let i = 0; i < 4; i++) await report({ message: `report number ${i}` });
  assert.equal((await report({ message: 'one too many' })).status, 429, 'five reports an hour per network');
  // deleting the account keeps the report but drops the link to the account
  const { user: who } = await (await fetch(BASE + '/api/me', { headers: { cookie: reporter } })).json();
  assert.equal((await fetch(BASE + '/api/account/delete', { method: 'POST', headers: { 'content-type': 'application/json', cookie: reporter },
    body: JSON.stringify({ confirm: who.name }) })).status, 200);
  assert.deepEqual({ ...rdb.prepare('SELECT user_id FROM reports WHERE id = ?').get(rep.id) }, { user_id: null });
  rdb.close();

  // analytics: daily totals only; a browser counts once a day, bots not at all
  const CHROME = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0 Safari/537.36';
  const visit = (path, headers = {}) => fetch(BASE + path, { headers: { 'user-agent': CHROME, 'x-forwarded-for': '10.88.0.1', ...headers } }).then(r => r.text());
  await visit('/', { referer: 'https://www.google.com/' });
  await visit('/learn');
  await visit('/?ref=itch');
  await visit('/game/' + saved.id); // grouped as /game/:id
  await visit('/', { 'x-forwarded-for': '104.16.0.9', 'cf-connecting-ip': '10.88.0.2', 'user-agent': 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Mobile/15E148', 'cf-ipcountry': 'IN' }); // through Cloudflare
  await visit('/learn', { 'cf-ipcountry': 'US' }); // not from Cloudflare: a made-up country
  await visit('/', { 'user-agent': 'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)' });
  await visit('/nope'); // a 404 is not a page view
  const ev = name => fetch(BASE + '/api/event', { method: 'POST', headers: { 'content-type': 'application/json', 'user-agent': CHROME }, body: JSON.stringify({ name }) });
  assert.equal((await ev('puzzle_solved')).status, 204);
  await ev('puzzle_solved');
  await ev('drop table'); // not an event we know: ignored
  const sdb = new DatabaseSync(DB_FILE), stat = (kind, key) => sdb.prepare('SELECT SUM(n) AS n FROM stats WHERE kind = ? AND key = ?').get(kind, key).n;
  assert.deepEqual([stat('visitors', 'all'), stat('views', '/'), stat('views', '/learn'), stat('views', '/game/:id'), stat('views', '/nope')], [2, 3, 2, 1, null]);
  assert.deepEqual([stat('source', 'google.com'), stat('source', 'itch'), stat('device', 'desktop'), stat('device', 'mobile'), stat('country', 'IN'), stat('country', 'US')], [1, 1, 1, 1, 1, null]);
  assert.deepEqual([stat('event', 'puzzle_solved'), stat('event', 'drop table'), stat('event', 'friend_game_created') > 0], [2, null, true]);
  for (let i = 0; i < 120; i++) await visit(`/?ref=spam${i}`); // a bot inventing sources: at most 100 a day get their own row
  await visit('/?ref=' + 'x'.repeat(200)); // not a name: not counted
  assert.equal(sdb.prepare("SELECT COUNT(*) AS n FROM stats WHERE kind = 'source' AND key != '(other)'").get().n, 100);
  assert.equal(stat('source', '(other)'), 22); // google.com and itch came first, so spam98..spam119 share one row
  sdb.close();

  console.log('rooms: all checks passed');
  for (const x of [a, b2, c, lob, s1, s2]) x.ws.close();
} finally {
  srv.kill();
  lichess.close();
  for (const f of [DB_FILE, DB_FILE + '-wal', DB_FILE + '-shm']) rmSync(f, { force: true });
}
