// @ts-nocheck
/**
 * Trading journal and position size calculator: the page logic.
 * This is the journal exactly as designed, mounted inside a container. Two things differ from the standalone version:
 *  - trades are saved to the signed-in member's account through /api/journal/trades (instead of the Claude artifact database)
 *  - everything looks elements up inside its own container, so it cannot touch the rest of the page
 * Signed out, trades stay in this browser (localStorage), as before.
 */
export function mountJournal(root: HTMLElement): () => void {
const ac = new AbortController();
const sig = {signal: ac.signal};
let alive = true;
const $ = (s) => root.querySelector('#' + s);
let trades = [], remote = false, touched = false;
let mode = 'week'; try { mode = localStorage.getItem('bj_mode') || 'week'; } catch (e) {}
const pd = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const iso = d => new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
function monday(s) { const d = pd(s); d.setDate(d.getDate() - (d.getDay() + 6) % 7); return d; }
function gkey(s) { s = s || today(); return mode === 'month' ? s.slice(0, 7) : iso(monday(s)); }
function glabel(k) {
  if (mode === 'month') return pd(k + '-01').toLocaleDateString(undefined, {month: 'long', year: 'numeric'});
  const a = pd(k), b = new Date(a); b.setDate(a.getDate() + 6); const o = {day: 'numeric', month: 'short'};
  return 'Week of ' + a.toLocaleDateString(undefined, o) + ' to ' + b.toLocaleDateString(undefined, Object.assign({year: 'numeric'}, o));
}
function syncSeg() { $('bWeek').setAttribute('aria-pressed', mode === 'week'); $('bMonth').setAttribute('aria-pressed', mode === 'month'); }
function setMode(m) { mode = m; try { localStorage.setItem('bj_mode', m); } catch (e) {} syncSeg(); list(sorted()); }
$('bWeek').onclick = () => setMode('week');
$('bMonth').onclick = () => setMode('month');
const LS = 'bj_trades';
const fmt = v => (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v).toLocaleString(undefined, {maximumFractionDigits: 2});
const cls = v => v > 0 ? 'win' : v < 0 ? 'loss' : 'be';
const sum = a => a.reduce((s, x) => s + x.pnl, 0);
const today = () => { const d = new Date(); return new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); };

function loadLocal() { try { return JSON.parse(localStorage.getItem(LS) || '[]'); } catch (e) { return []; } }
function saveLocal() { try { localStorage.setItem(LS, JSON.stringify(trades)); } catch (e) {} }
function say(t) { $('msg').textContent = t; }

async function init() {
  $('date').value = today();
  // Signed in: the journal lives in the member's account. Otherwise it stays in this browser.
  try {
    const res = await fetch('/api/journal/trades', {cache: 'no-store', signal: AbortSignal.timeout(6000)});
    if (res.ok) { const j = await res.json(); remote = true; trades = j.trades || []; }
  } catch (e) {}
  if (alive && remote) {
    $('status').textContent = 'Saved to your account. Sign in on your phone to see the same journal.';
  } else if (alive) {
    trades = loadLocal();
    $('status').textContent = 'Saved on this device only. Sign in to sync across devices.';
  }
  if (alive) render();
}

function sorted() { return [...trades].sort((a, b) => (b.date || '').localeCompare(a.date || '') || (b.created || 0) - (a.created || 0)); }

function render() {
  const t = sorted();
  const w = t.filter(x => x.pnl > 0), l = t.filter(x => x.pnl < 0), n = t.length, be = n - w.length - l.length;
  const gw = sum(w), gl = Math.abs(sum(l)), net = sum(t);
  $('sTotal').textContent = n;
  $('sWin').textContent = n ? Math.round(w.length / n * 100) + '%' : '–';
  $('sNet').textContent = fmt(net); $('sNet').className = cls(net);
  $('sPF').textContent = gl ? (gw / gl).toFixed(2) : gw ? '∞' : '–';
  equity(t); donut(w.length, l.length, be); list(t);
}

function equity(t) {
  const el = $('equity');
  if (!t.length) { el.innerHTML = '<div class="empty">Log your first trade to see your equity curve.</div>'; return; }
  let c = 0; const vals = [0, ...[...t].reverse().map(x => c += x.pnl)];
  const W = 600, H = 200, P = 10; let mn = Math.min(...vals), mx = Math.max(...vals);
  if (mn === mx) { mn -= 1; mx += 1; }
  const X = i => P + i * (W - 2 * P) / Math.max(vals.length - 1, 1), Y = v => H - P - (v - mn) / (mx - mn) * (H - 2 * P);
  const pts = vals.map((v, i) => X(i).toFixed(1) + ',' + Y(v).toFixed(1)).join(' ');
  const col = vals[vals.length - 1] >= 0 ? 'var(--win)' : 'var(--loss)';
  const dots = vals.length < 40 ? vals.map((v, i) => `<circle cx="${X(i).toFixed(1)}" cy="${Y(v).toFixed(1)}" r="3" style="fill:${col}"/>`).join('') : '';
  el.innerHTML = `<svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="Cumulative profit and loss over time"><line x1="${P}" x2="${W - P}" y1="${Y(0)}" y2="${Y(0)}" style="stroke:var(--line)" stroke-dasharray="4 4"/><polyline points="${pts}" fill="none" stroke-width="2.5" stroke-linejoin="round" style="stroke:${col}"/>${dots}</svg>
  <div class="legend"><span>Trade 0 to ${vals.length - 1}</span><span>Now: <b class="${cls(c)}">${fmt(c)}</b></span></div>`;
}

function donut(w, l, b) {
  const n = w + l + b, parts = [[w, 'var(--win)', 'Wins'], [l, 'var(--loss)', 'Losses'], [b, 'var(--be)', 'Break-even']];
  let off = 25, arcs = '<circle cx="21" cy="21" r="15.9155" fill="none" stroke-width="5" style="stroke:var(--line)"/>';
  if (n) parts.forEach(([v, col]) => { if (!v) return; const p = v / n * 100; arcs += `<circle cx="21" cy="21" r="15.9155" fill="none" stroke-width="5" stroke-dasharray="${p} ${100 - p}" stroke-dashoffset="${off}" style="stroke:${col}"/>`; off -= p; });
  $('donut').innerHTML = `<svg viewBox="0 0 42 42" role="img" aria-label="Wins, losses and break-even trades">${arcs}<text x="21" y="23.5" text-anchor="middle" font-size="8" font-weight="600" style="fill:var(--ink)">${n ? Math.round(w / n * 100) + '%' : '–'}</text></svg>`;
  $('legend').innerHTML = parts.map(([v, col, name]) => `<span><i style="background:${col}"></i>${name}: ${v}</span>`).join('');
}

function list(t) {
  const root = $('list'); root.innerHTML = '';
  if (!t.length) { root.innerHTML = '<div class="empty">No trades yet. Log today\'s trade above.</div>'; return; }
  const groups = [];
  t.forEach(x => { const k = gkey(x.date); let g = groups[groups.length - 1]; if (!g || g.k !== k) { g = {k, items: []}; groups.push(g); } g.items.push(x); });
  groups.forEach(g => {
    const net = sum(g.items), wins = g.items.filter(x => x.pnl > 0).length, n = g.items.length;
    const head = document.createElement('div'); head.className = 'ghead';
    const lb = document.createElement('b'); lb.textContent = glabel(g.k);
    const st = document.createElement('span'); st.append(`${n} ${n === 1 ? 'trade' : 'trades'} · ${Math.round(wins / n * 100)}% wins · net `);
    const nt = document.createElement('b'); nt.className = cls(net); nt.textContent = fmt(net); st.append(nt);
    head.append(lb, st);
    const el = document.createElement('div'); root.append(head, el);
    g.items.forEach(x => {
    const d = document.createElement('div'); d.className = 'entry';
    const top = document.createElement('div'); top.className = 'row';
    const left = document.createElement('div');
    const nm = document.createElement('span'); nm.className = 'name'; nm.textContent = x.inst;
    const tg = document.createElement('span'); tg.className = 'tag'; tg.textContent = x.dir;
    left.append(nm, tg);
    const right = document.createElement('div'); right.className = 'row';
    const p = document.createElement('span'); p.className = 'pnl ' + cls(x.pnl); p.textContent = fmt(x.pnl);
    const del = document.createElement('button'); del.className = 'ghost'; del.textContent = 'Delete';
    del.onclick = () => { if (!del.classList.contains('arm')) { del.classList.add('arm'); del.textContent = 'Tap to confirm'; setTimeout(() => { del.classList.remove('arm'); del.textContent = 'Delete'; }, 3000); } else remove(x.id); };
    right.append(p, del); top.append(left, right);
    const m = document.createElement('div'); m.className = 'meta'; m.textContent = `${x.date} · ${x.entry} to ${x.exit} · size ${x.size}${x.risk ? ` · risked ${x.risk.toFixed(2)} (${(x.pnl / x.risk).toFixed(2)}R)` : ''}`;
    d.append(top, m);
    const ln = document.createElement('div'); ln.className = 'links';
    [['Chart before', x.shotBefore], ['Chart after', x.shotAfter]].forEach(([k, u]) => {
      if (!u || !/^https?:\/\//i.test(u)) return;
      const a = document.createElement('a'); a.href = u; a.target = '_blank'; a.rel = 'noopener noreferrer'; a.textContent = k + ' ↗'; ln.append(a);
    });
    if (ln.children.length) d.append(ln);
    [['Reasoning', x.why], ['How it played out', x.out]].forEach(([k, v]) => { if (!v) return; const q = document.createElement('div'); q.className = 'txt'; const s = document.createElement('small'); s.textContent = k; q.append(s, document.createTextNode(v)); d.append(q); });
    el.append(d);
    });
  });
}

async function remove(id) {
  if (remote) {
    try {
      const res = await fetch('/api/journal/trades?id=' + encodeURIComponent(id), {method: 'DELETE'});
      if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || 'Request failed');
      trades = trades.filter(x => x.id !== id); render();
    } catch (e) { say('Could not delete: ' + (e.message || e.code)); }
  }
  else { trades = trades.filter(x => x.id !== id); saveLocal(); render(); }
}

function autoPnl() {
  if (touched) return;
  const e = parseFloat($('entry').value), x = parseFloat($('exit').value), s = parseFloat($('size').value);
  if ([e, x, s].every(isFinite)) $('pnl').value = ((x - e) * s * ($('dir').value === 'Short' ? -1 : 1)).toFixed(2);
}
['entry', 'exit', 'size', 'dir'].forEach(i => $(i).addEventListener('input', autoPnl, sig));
$('pnl').addEventListener('input', () => touched = true, sig);

$('f').addEventListener('submit', async ev => {
  ev.preventDefault();
  const tr = {date: $('date').value, inst: $('inst').value.trim().toUpperCase(), dir: $('dir').value, entry: parseFloat($('entry').value), exit: parseFloat($('exit').value), size: parseFloat($('size').value), pnl: parseFloat($('pnl').value), shotBefore: $('before').value.trim(), shotAfter: $('after').value.trim(), why: $('why').value.trim(), out: $('out').value.trim(), created: Date.now()};
  if (plan) { tr.risk = +plan.risk.toFixed(2); tr.riskPct = +plan.riskPct.toFixed(2); plan = null; }
  try {
    if (remote) {
      const res = await fetch('/api/journal/trades', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(tr)});
      const j = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(j.error || 'Request failed');
      trades.push(j.trade); render();
    }
    else { tr.id = 'l' + tr.created; trades.push(tr); saveLocal(); render(); }
  } catch (e) { say('Could not save: ' + (e.message || e.code)); return; }
  ['inst', 'entry', 'exit', 'size', 'pnl', 'before', 'after', 'why', 'out'].forEach(i => $(i).value = ''); touched = false;
  say('Saved.'); setTimeout(() => say(''), 2500);
}, sig);

/* ---------- Position size calculator ---------- */
const PRE = {'EURUSD': [1e5, .0001, 1], 'GBPUSD': [1e5, .0001, 1], 'AUDUSD': [1e5, .0001, 1], 'USDJPY': [1e5, .01, 0], 'USDCHF': [1e5, .0001, 0], 'USDCAD': [1e5, .0001, 0], 'XAUUSD (Gold)': [100, .1, 1], 'US30 / NAS100 / SPX': [1, 1, 1], 'BTCUSD': [1, 1, 1], 'NSE share': [1, .01, 1], 'Custom / cross': [1e5, .0001, 1]};
const CORE = [['cBal', 'Account balance', 1000], ['cRisk', 'Risk per trade (%)', 1], ['cCap', 'Risk cap (%)', 1], ['cEntry', 'Entry price', ''], ['cStop', 'Stop-loss price', ''], ['cATR', 'ATR (optional, sets the stop)', ''], ['cMul', 'ATR multiplier', 1.5], ['cRR', 'Target reward : risk', 2], ['cOpen', 'Open risk already on (%)', 0], ['cDD', 'Current drawdown (%)', 0], ['cDay', 'Lost today (%)', 0], ['cW', 'Win rate (%) for Kelly', '']];
const ADV = [['cCon', 'Contract size', 1e5], ['cPip', 'Pip size', .0001], ['cQ', 'Quote to account rate', 1], ['cLev', 'Leverage (1:x)', 100], ['cStep', 'Lot step', .01], ['cMin', 'Minimum lot', .01], ['cFee', 'Cost per lot, round trip', 0], ['cPct', 'Cost per side (% of value)', 0], ['cHeat', 'Heat cap (%)', 6], ['cLim', 'Daily loss limit (%)', 3]];
const mk = a => a.map(([id, l, v]) => `<div><label for="${id}">${l}</label><input id="${id}" type="number" step="any" value="${v}"></div>`).join('');
$('cCore').innerHTML = mk(CORE); $('cAdv').innerHTML = mk(ADV);
$('cInst').innerHTML = Object.keys(PRE).map(k => `<option>${k}</option>`).join('');
const SAVE = ['cBal', 'cRisk', 'cCap', 'cLev', 'cHeat', 'cLim', 'cStep', 'cMin', 'cPct', 'cFee'];
let qTouched = false, plan = null, cur = null;
try { const s = JSON.parse(localStorage.getItem('bj_calc') || '{}'); SAVE.forEach(k => { if (s[k] != null) $(k).value = s[k]; }); if (PRE[s.inst]) $('cInst').value = s.inst; } catch (e) {}
const nv = id => parseFloat($(id).value);
const m2 = v => v.toLocaleString(undefined, {maximumFractionDigits: 2});
function preset() { const p = PRE[$('cInst').value]; $('cCon').value = p[0]; $('cPip').value = p[1]; qTouched = false; }

function calc() {
  const out = $('cOut'), bal = nv('cBal'), e = nv('cEntry'), sh = $('cDir').value === 'Short';
  const con = nv('cCon') || 1, pip = nv('cPip') || 1, step = nv('cStep') || .01, min = nv('cMin') || step, lev = nv('cLev') || 1;
  let stop = nv('cStop'); const atr = nv('cATR');
  if (atr > 0 && e > 0) { stop = sh ? e + atr * (nv('cMul') || 1) : e - atr * (nv('cMul') || 1); $('cStop').value = +stop.toPrecision(7); }
  if (!qTouched) $('cQ').value = PRE[$('cInst').value][2] ? 1 : (e > 0 ? +(1 / e).toPrecision(5) : 1);
  cur = null;
  if (!(bal > 0 && e > 0 && stop > 0) || e === stop) { out.innerHTML = '<div class="empty">Enter balance, entry and stop to see your size.</div>'; return; }
  const q = nv('cQ') || 1, dist = Math.abs(e - stop), val = con * q;
  const req = nv('cRisk') || 0, cap = nv('cCap') || Infinity, dd = nv('cDD') || 0;
  const f = dd >= 15 ? .25 : dd >= 10 ? .5 : dd >= 5 ? .75 : 1;
  const rp = Math.min(req, cap) * f, budget = bal * rp / 100;
  const costLot = (nv('cFee') || 0) + 2 * (nv('cPct') || 0) / 100 * e * val;
  const perLot = dist * val + costLot, dec = Math.max(0, Math.ceil(-Math.log10(step)));
  const lots = +(Math.floor(budget / perLot / step + 1e-9) * step).toFixed(dec);
  const wrong = sh ? stop < e : stop > e, ok = lots >= min - 1e-12 && !wrong;
  const risk = lots * perLot, riskPct = risk / bal * 100, rr = nv('cRR') || 0;
  const tp = sh ? e - dist * rr : e + dist * rr, reward = lots * (dist * rr * val - costLot);
  const notional = lots * con * e * q, margin = notional / lev;
  const heat = (nv('cOpen') || 0) + riskPct, day = (nv('cDay') || 0) + riskPct, w = nv('cW') / 100;
  const W = [];
  if (wrong) W.push('Your stop is on the wrong side of entry for a ' + $('cDir').value.toLowerCase() + '.');
  if (req > cap) W.push(`You asked for ${req}% risk, so it was cut to your ${cap}% cap.`);
  if (f < 1) W.push(`Drawdown rule: risk reduced to ${f * 100}% of normal while you are ${dd}% down.`);
  if (!wrong && lots < min - 1e-12) W.push(`The smallest lot (${min}) would risk more than your budget of ${m2(budget)}. Skip this trade or use a tighter stop.`);
  if (heat > (nv('cHeat') || 6)) W.push(`Total open risk would be ${heat.toFixed(2)}%, above your ${nv('cHeat') || 6}% heat cap.`);
  if (day > (nv('cLim') || 3)) W.push(`A loss here would take today to ${day.toFixed(2)}%, past your ${nv('cLim') || 3}% daily limit.`);
  if (margin > bal) W.push('Margin needed is more than your balance.'); else if (margin > bal / 2) W.push('This position ties up over half your balance as margin.');
  const c = (k, v, big) => `<div class="${big ? 'big' : ''}"><span>${k}</span><b>${v}</b></div>`;
  let kl = 'Add a win rate to see Kelly sizing.';
  if (w > 0 && w < 1 && rr > 0) { const k = w - (1 - w) / rr; kl = k > 0 ? `Kelly at ${(w * 100).toFixed(0)}% wins and ${rr}R: full ${(k * 100).toFixed(1)}%, half ${(k * 50).toFixed(1)}%, quarter ${(k * 25).toFixed(1)}%. Treat full Kelly as a ceiling, never a target.` : 'Kelly says no edge at this win rate and reward:risk, so do not size up.'; }
  out.innerHTML = W.map(x => `<div class="warn">${x}</div>`).join('') + `<div class="res">` +
    c('Position size (lots)', ok ? lots : '0', 1) + c('Units', m2(lots * con)) + c('Risk', `${m2(risk)} (${riskPct.toFixed(2)}%)`) + c('Stop distance', `${m2(dist / pip)} pips`) +
    c('Pip value per lot', m2(pip * val)) + c('Target price', +tp.toPrecision(7)) + c('Profit at target', m2(reward)) + c('Break-even win rate', (100 / (1 + rr)).toFixed(0) + '%') +
    c('Margin needed', m2(margin)) + c('Position value', m2(notional)) + c('Heat after trade', heat.toFixed(2) + '%') + c('Today if stopped', day.toFixed(2) + '%') + `</div><div class="note">${kl}</div>`;
  cur = {ok, lots, e, risk, riskPct};
}
$('calc').addEventListener('input', ev => {
  if (ev.target.id === 'cQ') qTouched = true;
  try { const s = {inst: $('cInst').value}; SAVE.forEach(k => s[k] = $(k).value); localStorage.setItem('bj_calc', JSON.stringify(s)); } catch (e) {}
  calc();
}, sig);
$('cInst').addEventListener('change', () => { preset(); calc(); }, sig);
$('cWj').onclick = () => { if (trades.length) { $('cW').value = Math.round(trades.filter(x => x.pnl > 0).length / trades.length * 100); calc(); } };
$('cUse').onclick = () => {
  if (!cur || !cur.ok) return;
  const nm = $('cInst').value; $('inst').value = /^Custom/.test(nm) ? '' : nm.split(/[ \/]/)[0];
  $('dir').value = $('cDir').value; $('entry').value = cur.e; $('size').value = cur.lots; plan = cur; autoPnl();
  $('f').scrollIntoView({behavior: 'smooth'});
};
preset(); calc();
syncSeg(); render(); init();
return () => { alive = false; ac.abort(); };
}
