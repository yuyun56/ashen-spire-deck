// Ashen Spire — presentation layer: screens, sprites, input, sound, staging.
// All rules live in logic.js; this file only renders state and forwards intent.
import { CARDS, ENEMIES, RELICS, EVENTS } from './data.js';
import {
  newRun, reachableNodes, nodeById, draftChoices, randomRelic, gainRelic,
  makeCard, cardDef, startCombat, playCard, endTurn, canPlay, needsTarget,
  intentText, intentKind, combatReward,
} from './logic.js';

const stage = document.getElementById('stage');
const params = new URLSearchParams(location.search);
const shot = params.get('shot');
let seed = Number(params.get('seed')) || 0;

let run = null;          // current run state (logic.js)
let combat = null;       // current combat or null
let screen = 'title';
let selected = -1;       // hand index awaiting a target
let busy = false;        // animation lock
let pending = null;      // reward/shop/event scratch state
let soundOn = true;
let audioCtx = null;

// ------------------------------------------------------------ tiny helpers
const el = (html) => { const d = document.createElement('div'); d.innerHTML = html.trim(); return d.firstElementChild; };
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
let toastTimer = 0;
function toast(msg) {
  const t = document.getElementById('toast');
  t.textContent = msg; t.classList.add('show');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), 2600);
}
function sfx(kind) {
  if (!soundOn) return;
  try {
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    const notes = { play: [520, 0.07], hit: [180, 0.12], block: [320, 0.09], hurt: [120, 0.16],
      gold: [880, 0.1], win: [660, 0.22], lose: [90, 0.4], click: [440, 0.05], power: [740, 0.14] };
    const [freq, dur] = notes[kind] || notes.click;
    const o = audioCtx.createOscillator(); const g = audioCtx.createGain();
    o.type = kind === 'hit' || kind === 'hurt' ? 'sawtooth' : 'triangle';
    o.frequency.setValueAtTime(freq, audioCtx.currentTime);
    o.frequency.exponentialRampToValueAtTime(Math.max(40, freq * 0.6), audioCtx.currentTime + dur);
    g.gain.setValueAtTime(0.12, audioCtx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + dur);
    o.connect(g).connect(audioCtx.destination); o.start(); o.stop(audioCtx.currentTime + dur);
  } catch { /* sound is decoration; never break the game for it */ }
}
function floater(targetEl, text, cls) {
  if (!targetEl) return;
  const r = targetEl.getBoundingClientRect();
  const f = el(`<div class="floater ${cls}">${esc(text)}</div>`);
  f.style.left = `${r.left + r.width / 2 + (Math.random() * 36 - 18)}px`;
  f.style.top = `${r.top + r.height * 0.32}px`;
  document.getElementById('floaters').appendChild(f);
  setTimeout(() => f.remove(), 1100);
}

// ------------------------------------------------------------ sprites
// Hand-drawn inline SVG creatures; hue shifts each species' palette.
function creature(shape, hue, size) {
  const c = (l, s = 55) => `hsl(${hue} ${s}% ${l}%)`;
  const eye = `<circle cx="42" cy="46" r="4.5" fill="#ffd9a0"/><circle cx="58" cy="46" r="4.5" fill="#ffd9a0"/>`;
  const bodies = {
    imp: `<polygon points="28,34 18,8 40,26" fill="${c(30)}"/><polygon points="72,34 82,8 60,26" fill="${c(30)}"/>
      <ellipse cx="50" cy="58" rx="27" ry="32" fill="${c(38)}"/><ellipse cx="50" cy="68" rx="16" ry="19" fill="${c(52)}"/>${eye}
      <path d="M40 62 Q50 70 60 62" stroke="#2a1408" stroke-width="3" fill="none"/>
      <polygon points="24,84 10,96 30,96" fill="${c(28)}"/><polygon points="76,84 90,96 70,96" fill="${c(28)}"/>`,
    hound: `<ellipse cx="50" cy="66" rx="34" ry="20" fill="${c(30, 35)}"/><circle cx="80" cy="50" r="17" fill="${c(36, 35)}"/>
      <polygon points="70,38 64,20 80,32" fill="${c(24, 35)}"/><polygon points="88,40 92,22 98,40" fill="${c(24, 35)}"/>
      <circle cx="86" cy="48" r="3.6" fill="#ffb35c"/><path d="M92 58 Q100 62 94 68" stroke="#ffd9a0" stroke-width="3" fill="none"/>
      <rect x="26" y="80" width="8" height="18" fill="${c(24, 35)}"/><rect x="62" y="80" width="8" height="18" fill="${c(24, 35)}"/>
      <path d="M18 60 Q4 48 10 34" stroke="${c(30, 35)}" stroke-width="6" fill="none"/>
      <path d="M34 52 Q50 44 66 52" stroke="#ff8a3c" stroke-width="3" fill="none" opacity=".8"/>`,
    acolyte: `<path d="M50 8 Q82 30 78 92 L22 92 Q18 30 50 8" fill="${c(26, 40)}"/>
      <ellipse cx="50" cy="44" rx="17" ry="20" fill="#120a18"/>${eye}
      <path d="M30 92 Q50 78 70 92" stroke="${c(48, 60)}" stroke-width="4" fill="none"/>
      <circle cx="50" cy="72" r="6" fill="#ffb35c"/>`,
    brute: `<ellipse cx="50" cy="60" rx="36" ry="34" fill="${c(30, 45)}"/><circle cx="50" cy="34" r="19" fill="${c(38, 45)}"/>
      <polygon points="34,22 28,6 44,16" fill="#e8dcc8"/><polygon points="66,22 72,6 56,16" fill="#e8dcc8"/>${eye}
      <path d="M38 52 L62 52 L56 60 L44 60 Z" fill="#2a1408"/>
      <ellipse cx="14" cy="66" rx="11" ry="22" fill="${c(26, 45)}"/><ellipse cx="86" cy="66" rx="11" ry="22" fill="${c(26, 45)}"/>
      <path d="M32 78 Q50 70 68 78" stroke="#ff8a3c" stroke-width="3.5" fill="none"/>`,
    spider: `<g stroke="${c(30, 40)}" stroke-width="5" stroke-linecap="round">
      <path d="M34 56 L8 40"/><path d="M32 66 L6 66"/><path d="M36 76 L14 92"/>
      <path d="M66 56 L92 40"/><path d="M68 66 L94 66"/><path d="M64 76 L86 92"/></g>
      <ellipse cx="50" cy="66" rx="24" ry="21" fill="${c(34, 45)}"/><circle cx="50" cy="44" r="14" fill="${c(42, 45)}"/>
      <circle cx="44" cy="42" r="3.4" fill="#c8ffd9"/><circle cx="56" cy="42" r="3.4" fill="#c8ffd9"/>
      <polygon points="43,54 47,54 45,62" fill="#e8f5e9"/><polygon points="53,54 57,54 55,62" fill="#e8f5e9"/>
      <circle cx="50" cy="70" r="7" fill="${c(58, 70)}"/>`,
    wisp: `<path d="M50 10 Q78 34 74 62 Q70 84 58 74 Q52 90 44 76 Q32 88 28 64 Q24 34 50 10" fill="${c(62, 70)}" opacity=".92"/>
      <circle cx="41" cy="46" r="5" fill="#10202e"/><circle cx="59" cy="46" r="5" fill="#10202e"/>
      <ellipse cx="50" cy="62" rx="6" ry="8" fill="#10202e"/>`,
    knight: `<path d="M26 96 L32 44 Q50 34 68 44 L74 96 Z" fill="${c(30, 30)}"/>
      <path d="M34 40 Q34 12 50 10 Q66 12 66 40 L60 52 L40 52 Z" fill="${c(48, 22)}"/>
      <rect x="40" y="34" width="20" height="5" rx="2" fill="#160a10"/>
      <path d="M50 10 Q58 0 70 4 Q60 10 56 16" fill="#e5484d"/>
      <path d="M74 50 L92 22" stroke="#d9dee6" stroke-width="6" stroke-linecap="round"/>
      <path d="M20 58 Q10 76 22 90 Q34 76 30 58 Z" fill="${c(40, 45)}"/>
      <circle cx="50" cy="66" r="7" fill="#ffb35c"/>`,
    hag: `<path d="M28 96 Q34 52 50 48 Q66 52 72 96 Z" fill="${c(28, 40)}"/>
      <circle cx="50" cy="40" r="16" fill="${c(58, 35)}"/>
      <polygon points="24,34 76,34 54,8 62,2 44,10" fill="${c(22, 45)}"/>
      <circle cx="44" cy="40" r="3.2" fill="#1c2a16"/><circle cx="56" cy="40" r="3.2" fill="#1c2a16"/>
      <path d="M42 52 Q50 47 58 52" stroke="#1c2a16" stroke-width="2.5" fill="none"/>
      <circle cx="78" cy="66" r="9" fill="#f5c451"/><circle cx="78" cy="66" r="4" fill="#8a6414"/>`,
    golem: `<rect x="24" y="34" width="52" height="56" rx="10" fill="${c(30, 30)}"/>
      <rect x="36" y="12" width="28" height="26" rx="7" fill="${c(38, 30)}"/>
      <rect x="42" y="24" width="16" height="5" rx="2" fill="#ffb35c"/>
      <rect x="38" y="52" width="24" height="24" rx="4" fill="#1c0f08"/>
      <path d="M42 72 Q50 56 58 72 Q50 66 42 72" fill="#ff8a3c"/>
      <rect x="8" y="42" width="15" height="42" rx="7" fill="${c(24, 30)}"/>
      <rect x="77" y="42" width="15" height="42" rx="7" fill="${c(24, 30)}"/>
      <rect x="30" y="88" width="14" height="10" fill="${c(22, 30)}"/><rect x="56" y="88" width="14" height="10" fill="${c(22, 30)}"/>`,
    warden: `<path d="M18 98 Q26 40 50 34 Q74 40 82 98 Z" fill="${c(18, 45)}"/>
      <path d="M32 44 Q34 14 50 12 Q66 14 68 44 L60 56 L40 56 Z" fill="${c(34, 30)}"/>
      <polygon points="34,16 28,0 42,10 50,-2 58,10 72,0 66,16" fill="#f5c451"/>
      <circle cx="42" cy="38" r="4" fill="#ff8a3c"/><circle cx="58" cy="38" r="4" fill="#ff8a3c"/>
      <path d="M80 54 L96 16" stroke="#e8dcc8" stroke-width="7" stroke-linecap="round"/>
      <circle cx="50" cy="72" r="11" fill="#ff8a3c"/><circle cx="50" cy="72" r="6" fill="#ffd9a0"/>
      <path d="M26 62 Q50 52 74 62" stroke="#f5c451" stroke-width="3.5" fill="none"/>`,
    player: `<path d="M28 98 Q32 46 50 40 Q68 46 72 98 Z" fill="hsl(24 45% 26%)"/>
      <path d="M34 42 Q36 14 50 12 Q64 14 66 42 L58 52 L42 52 Z" fill="hsl(28 40% 38%)"/>
      <ellipse cx="50" cy="38" rx="11" ry="13" fill="#1c0f14"/>
      <circle cx="45" cy="37" r="2.8" fill="#ffd9a0"/><circle cx="55" cy="37" r="2.8" fill="#ffd9a0"/>
      <path d="M70 56 L90 26" stroke="#e8dcc8" stroke-width="6" stroke-linecap="round"/>
      <path d="M30 60 Q18 72 24 86" stroke="hsl(24 45% 32%)" stroke-width="9" fill="none" stroke-linecap="round"/>
      <circle cx="24" cy="88" r="7" fill="#ffb35c"/><circle cx="24" cy="88" r="3.5" fill="#fff2d8"/>
      <path d="M36 78 L64 78" stroke="#f5c451" stroke-width="4"/>`,
  };
  return `<svg class="sprite" width="${size}" height="${size}" viewBox="0 0 100 100" role="img" aria-label="${esc(shape)}">${bodies[shape] || bodies.imp}</svg>`;
}

// ------------------------------------------------------------ top bar
function renderTop() {
  const stats = document.getElementById('run-stats');
  if (!run) { stats.innerHTML = ''; document.getElementById('deck-count').textContent = '0'; return; }
  const relics = run.relics.map((id) =>
    `<span class="relic-ic" title="${esc(RELICS[id].name)} — ${esc(RELICS[id].text)}">${RELICS[id].glyph}</span>`).join('');
  stats.innerHTML = `
    <span class="stat hp"><span class="ic">♥</span> ${Math.max(0, run.hp)} / ${run.maxHp}</span>
    <span class="stat gold"><span class="ic">◉</span> ${run.gold}</span>
    <span class="stat floor"><span class="ic">▲</span> Floor ${run.floor} / 9</span>
    <span class="stat floor">Seed ${run.seed}</span>
    ${relics ? `<span class="relic-row">${relics}</span>` : ''}`;
  document.getElementById('deck-count').textContent = run.deck.length;
}

// ------------------------------------------------------------ cards (DOM)
function cardEl(card, opts = {}) {
  const def = cardDef(card);
  const d = el(`<div class="card school-${def.school} rarity-${def.rarity}${opts.cls ? ' ' + opts.cls : ''}" role="button" tabindex="0"
      aria-label="${esc(def.name)}: ${esc(def.text)}">
    <div class="cost">${def.unplayable ? '—' : def.cost}</div>
    ${opts.key ? `<div class="key-hint">${opts.key}</div>` : ''}
    <div class="cname">${esc(def.name)}${card.up ? ' <span class="upgraded-tag">+</span>' : ''}</div>
    <div class="cart">${def.glyph}</div>
    <div class="ctype">${def.type} · ${def.rarity}</div>
    <div class="ctext">${esc(def.text)}</div>
    ${opts.price !== undefined ? `<div class="price-tag">◉ ${opts.price}</div>` : ''}
  </div>`);
  if (opts.onClick) d.addEventListener('click', opts.onClick);
  return d;
}

// ------------------------------------------------------------ title
function showTitle() {
  screen = 'title'; combat = null; selected = -1;
  renderTop();
  stage.innerHTML = '';
  const s = el(`<div class="screen">
    <h1 class="title">ASHEN SPIRE</h1>
    <div class="subtitle">a roguelike deckbuilder — climb, draft, and face the Warden</div>
    <div class="title-card">
      <p>Nine floors of ash and ember stand between you and the <b>Ashen Warden</b>.
      Every room is a choice: fight, rest, shop, gamble on an event — or brave an <b>elite</b> for a relic.
      Read each enemy's <b>intent</b>, spend your <b>3 energy</b> wisely, and draft a deck that can survive the top.</p>
      <div class="seed-row">
        <label for="seed-input">RUN SEED</label>
        <input id="seed-input" type="number" value="${seed || Math.floor(Math.random() * 90000 + 1000)}">
        <button class="chip-btn" id="seed-random" type="button">Random</button>
      </div>
      <button class="big-btn" id="btn-start" type="button">▶ &nbsp;BEGIN THE CLIMB</button>
      <div class="keys-hint">
        <kbd>1</kbd>–<kbd>9</kbd> play card &nbsp;·&nbsp; <kbd>Q</kbd><kbd>W</kbd><kbd>E</kbd> choose target &nbsp;·&nbsp;
        <kbd>Enter</kbd>/<kbd>Space</kbd> end turn &nbsp;·&nbsp; <kbd>D</kbd> deck &nbsp;·&nbsp; <kbd>H</kbd> help &nbsp;·&nbsp; tap works too
      </div>
    </div>
  </div>`);
  stage.appendChild(s);
  s.querySelector('#seed-random').addEventListener('click', () => {
    s.querySelector('#seed-input').value = Math.floor(Math.random() * 90000 + 1000);
  });
  const begin = () => {
    seed = Math.abs(Math.floor(Number(s.querySelector('#seed-input').value))) || 1;
    startRun(seed);
  };
  s.querySelector('#btn-start').addEventListener('click', begin);
  s.querySelector('#seed-input').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') begin();
  });
}

function startRun(s) {
  run = newRun(s); combat = null; pending = null; selected = -1;
  sfx('win');
  showMap('Choose your first room. The Warden waits at the top.');
}

// ------------------------------------------------------------ map
const NODE_ICON = { battle: '⚔', elite: '♞', rest: '♨', shop: '◉', event: '?', boss: '♛' };
const NODE_NAME = { battle: 'Battle', elite: 'Elite', rest: 'Rest', shop: 'Shop', event: 'Event', boss: 'The Warden' };

function showMap(note) {
  screen = 'map'; combat = null; selected = -1;
  renderTop();
  const reach = new Set(reachableNodes(run).map((n) => n.id));
  const W = 880, H = 560;
  const pos = (n) => ({ x: n.x * W, y: H - 34 - (n.layer / 8) * (H - 78) });
  let paths = '';
  for (const layer of run.map) for (const n of layer) for (const nextId of n.next) {
    const a = pos(n), b = pos(nodeById(run.map, nextId));
    const active = n.id === run.at && reach.has(nextId);
    const walked = n.done && nodeById(run.map, nextId).done;
    paths += `<line x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}"
      stroke="${active ? '#ff8a3c' : walked ? 'rgba(245,196,81,.55)' : 'rgba(255,255,255,.16)'}"
      stroke-width="${active ? 3.5 : 2}" stroke-dasharray="${active || walked ? '0' : '5 6'}"/>`;
  }
  stage.innerHTML = '';
  const s = el(`<div class="screen" style="justify-content:flex-start">
    <div class="map-head"><h2>THE CLIMB</h2><p>${esc(note || 'Choose the next room.')}</p></div>
    <div class="map-wrap">
      <svg class="paths" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none">${paths}</svg>
    </div>
    <div class="map-legend">
      <span><b>⚔</b> Battle</span><span><b>♞</b> Elite (relic)</span><span><b>♨</b> Rest</span>
      <span><b>◉</b> Shop</span><span><b>?</b> Event</span><span><b>♛</b> The Ashen Warden</span>
    </div>
  </div>`);
  const wrap = s.querySelector('.map-wrap');
  for (const layer of run.map) for (const n of layer) {
    const p = pos(n);
    const cls = ['map-node', n.type, n.done ? 'done' : '', n.id === run.at ? 'current' : '',
      reach.has(n.id) ? 'reachable' : ''].join(' ');
    const node = el(`<div class="${cls}" style="left:${(p.x / W) * 100}%;top:${(p.y / H) * 100}%"
        title="${NODE_NAME[n.type]} — floor ${n.layer + 1}">${NODE_ICON[n.type]}
        <span class="node-label">${NODE_NAME[n.type]}</span></div>`);
    if (reach.has(n.id)) node.addEventListener('click', () => enterNode(n));
    wrap.appendChild(node);
  }
  stage.appendChild(s);
}

function enterNode(node) {
  if (busy) return;
  run.at = node.id; run.floor = node.layer + 1; node.done = true;
  sfx('click'); renderTop();
  if (node.type === 'battle' || node.type === 'elite' || node.type === 'boss') {
    combat = startCombat(run, node);
    run.stats.fights++; if (node.type === 'elite') run.stats.elites++;
    showCombat();
    toast(node.type === 'boss' ? 'The Ashen Warden rises from the pyre…' :
      node.type === 'elite' ? 'An elite blocks the stairs!' : 'Battle!');
  } else if (node.type === 'rest') showRest();
  else if (node.type === 'shop') showShop();
  else showEvent();
}

// ------------------------------------------------------------ combat
function statusChips(unit, isPlayer) {
  const chips = [];
  if (unit.str) chips.push(`<span class="status-chip str">▲ ${unit.str} Strength</span>`);
  if (unit.weak) chips.push(`<span class="status-chip weak">▼ ${unit.weak} Weak</span>`);
  if (unit.vuln) chips.push(`<span class="status-chip vuln">✦ ${unit.vuln} Vulnerable</span>`);
  if (unit.poison) chips.push(`<span class="status-chip poison">☠ ${unit.poison} Poison</span>`);
  if (isPlayer) for (const p of combat.powers)
    chips.push(`<span class="status-chip power">${esc(p.name)}</span>`);
  return chips.join('');
}
const INTENT_ICON = { attack: '⚔', block: '⛨', buff: '▲', debuff: '▼', poison: '☠' };

function showCombat(events = []) {
  screen = 'combat';
  renderTop();
  const p = combat.player;
  const targeting = selected >= 0;
  stage.innerHTML = '';
  const wrap = el(`<div class="combat">
    <div class="arena">
      <div class="ground"></div>
      <div class="turn-banner">TURN ${combat.turn}${combat.node.type === 'boss' ? ' — THE WARDEN' : combat.node.type === 'elite' ? ' — ELITE' : ''}</div>
      ${targeting ? '<div class="targeting-note">Choose a target — click an enemy, or press Q / W / E. Esc cancels.</div>' : ''}
      <div class="combat-log">${combat.log.slice(-4).map(esc).join('<br>')}</div>
      <div class="fighter" id="fighter-player">
        ${p.block > 0 ? `<div class="block-badge">${p.block}</div>` : ''}
        ${creature('player', 24, 196)}
        <div class="nameplate">
          <div class="fname">THE CLIMBER</div>
          <div class="hpbar player"><div class="fill" style="width:${Math.max(0, (run.hp / run.maxHp) * 100)}%"></div>
            <div class="hptext">${Math.max(0, run.hp)} / ${run.maxHp}</div></div>
          <div class="status-row">${statusChips(p, true)}</div>
        </div>
      </div>
      <div class="enemies"></div>
    </div>
    <div class="hand-zone">
      <div class="energy-orb"><span class="e-num">${combat.energy}</span><span class="e-lab">ENERGY</span></div>
      <button class="pile draw" id="pile-draw" type="button">DRAW<span class="pile-n">${combat.drawPile.length}</span></button>
      <div class="hand"></div>
      <button class="pile discard" id="pile-discard" type="button">DISCARD<span class="pile-n">${combat.discard.length}</span></button>
      <button class="end-turn" id="btn-end" type="button" ${busy || combat.over ? 'disabled' : ''}>END TURN ⏎</button>
    </div>
  </div>`);

  const enemiesBox = wrap.querySelector('.enemies');
  combat.enemies.forEach((enemy, i) => {
    const size = enemy.boss ? 248 : enemy.elite ? 216 : 182;
    const f = el(`<div class="fighter enemy ${enemy.hp <= 0 ? 'dead' : ''} ${targeting && enemy.hp > 0 ? 'targetable' : ''}" id="fighter-${i}">
      ${enemy.hp > 0 && enemy.intent ? `<div class="intent ${intentKind(enemy)}"><span class="intent-ic">${INTENT_ICON[intentKind(enemy)] || '?'}</span>${esc(intentText(enemy))}</div>` : '<div class="intent" style="visibility:hidden">·</div>'}
      ${enemy.block > 0 ? `<div class="block-badge">${enemy.block}</div>` : ''}
      ${creature(enemy.shape, enemy.hue, size)}
      <div class="nameplate">
        <div class="fname ${enemy.boss ? 'boss' : enemy.elite ? 'elite' : ''}">${esc(enemy.name)}</div>
        <div class="hpbar"><div class="fill" style="width:${Math.max(0, (enemy.hp / enemy.maxHp) * 100)}%"></div>
          <div class="hptext">${Math.max(0, enemy.hp)} / ${enemy.maxHp}</div></div>
        <div class="status-row">${statusChips(enemy, false)}</div>
      </div>
    </div>`);
    f.addEventListener('click', () => { if (targeting && enemy.hp > 0) playSelected(i); });
    enemiesBox.appendChild(f);
  });

  const hand = wrap.querySelector('.hand');
  const n = combat.hand.length;
  combat.hand.forEach((card, i) => {
    const playable = canPlay(combat, card) && !busy && !combat.over;
    const c = cardEl(card, {
      key: i + 1 <= 9 ? i + 1 : '',
      cls: `${playable ? '' : 'unplayable'} ${i === selected ? 'selected' : ''}`,
      onClick: () => chooseCard(i),
    });
    const rot = n > 1 ? (i - (n - 1) / 2) * 3.4 : 0;
    const lift = n > 1 ? Math.abs(i - (n - 1) / 2) * 5 : 0;
    c.style.transform = `rotate(${rot}deg) translateY(${lift}px)`;
    hand.appendChild(c);
  });

  wrap.querySelector('#btn-end').addEventListener('click', doEndTurn);
  wrap.querySelector('#pile-draw').addEventListener('click', () => showPile('Draw pile', combat.drawPile));
  wrap.querySelector('#pile-discard').addEventListener('click', () => showPile('Discard pile', combat.discard));
  stage.appendChild(wrap);

  // Floaters + hit reactions for whatever just happened.
  for (const ev of events) {
    if (ev.kind === 'hit' || ev.kind === 'poison') {
      const idx = combat.enemies.indexOf(ev.target);
      const node = document.getElementById(`fighter-${idx}`);
      if (node) { node.classList.add('hurt'); floater(node, ev.amount > 0 ? `-${ev.amount}` : 'Blocked', ev.kind === 'poison' ? 'status' : 'dmg'); }
      sfx('hit');
    } else if (ev.kind === 'playerHit') {
      const node = document.getElementById('fighter-player');
      const src = document.getElementById(`fighter-${combat.enemies.indexOf(ev.source)}`);
      if (src) src.classList.add('lunge');
      if (node) { node.classList.add('hurt'); floater(node, ev.amount > 0 ? `-${ev.amount}` : 'Blocked', 'dmg'); }
      sfx(ev.amount > 0 ? 'hurt' : 'block');
    } else if (ev.kind === 'block') { floater(document.getElementById('fighter-player'), `+${ev.amount} Block`, 'block'); sfx('block'); }
    else if (ev.kind === 'heal' && ev.amount > 0) { floater(document.getElementById('fighter-player'), `+${ev.amount} HP`, 'heal'); sfx('power'); }
    else if (ev.kind === 'status') {
      const idx = combat.enemies.indexOf(ev.target);
      floater(document.getElementById(`fighter-${idx}`), `${ev.amount} ${ev.label}`, 'status');
    } else if (ev.kind === 'power') { floater(document.getElementById('fighter-player'), ev.label, 'status'); sfx('power'); }
  }
}

function chooseCard(i) {
  if (busy || !combat || combat.over) return;
  const card = combat.hand[i];
  if (!card) return;
  if (!canPlay(combat, card)) {
    toast(cardDef(card).unplayable ? 'Sootlung cannot be played.' : 'Not enough energy.');
    return;
  }
  const def = cardDef(card);
  const alive = combat.enemies.filter((e) => e.hp > 0);
  if (needsTarget(def) && alive.length > 1) {
    selected = selected === i ? -1 : i;
    sfx('click'); showCombat();
    return;
  }
  selected = i;
  playSelected(combat.enemies.indexOf(alive[0]));
}

function playSelected(targetIndex) {
  if (selected < 0 || busy) return;
  const events = playCard(run, combat, selected, targetIndex);
  selected = -1;
  if (!events) { showCombat(); return; }
  sfx('play');
  showCombat(events);
  afterAction();
}

function doEndTurn() {
  if (busy || !combat || combat.over) return;
  selected = -1; busy = true;
  showCombat();
  const banner = stage.querySelector('.turn-banner');
  if (banner) banner.textContent = 'ENEMY TURN';
  setTimeout(() => {
    const events = endTurn(run, combat);
    busy = false;
    showCombat(events);
    afterAction();
  }, 620);
}

function afterAction() {
  if (!combat.over) return;
  busy = true;
  setTimeout(() => {
    busy = false;
    if (!combat.won) { sfx('lose'); showEnd(false); return; }
    sfx('win');
    if (combat.node.type === 'boss') { run.won = true; run.over = true; showEnd(true); return; }
    const gold = combatReward(run, combat.node);
    let relic = null;
    if (combat.node.type === 'elite') {
      relic = randomRelic(run);
      if (relic) gainRelic(run, relic);
    }
    showReward({ gold, relic, choices: draftChoices(run.rng, 3, combat.node.type === 'elite' ? 0.1 : 0),
      title: combat.node.type === 'elite' ? 'ELITE SLAIN' : 'VICTORY' });
  }, 950);
}

// ------------------------------------------------------------ reward / draft
function showReward({ gold, relic, choices, title, free = false }) {
  screen = 'reward'; combat = null; selected = -1;
  renderTop();
  stage.innerHTML = '';
  const s = el(`<div class="screen"><div class="panel">
    <h2>${esc(title)}</h2>
    ${gold ? `<div class="reward-gold">◉ +${gold} gold</div>` : ''}
    ${relic ? `<div class="relic-banner"><span class="relic-ic">${RELICS[relic].glyph}</span>
      <span><b>${esc(RELICS[relic].name)}</b> — ${esc(RELICS[relic].text)}</span></div>` : ''}
    <p class="panel-sub">${free ? 'The merchant bows. Take one card for your deck.' : 'Draft one card into your deck — or skip to keep it lean.'}</p>
    <div class="draft-row"></div>
    <button class="ghost-btn" id="btn-skip" type="button">Skip — take nothing</button>
  </div></div>`);
  const row = s.querySelector('.draft-row');
  for (const id of choices) {
    row.appendChild(cardEl(makeCard(id), { cls: 'static choosable', onClick: () => {
      run.deck.push(makeCard(id));
      sfx('gold'); toast(`${CARDS[id].name} added to your deck.`);
      showMap('The stairs continue upward…');
    } }));
  }
  s.querySelector('#btn-skip').addEventListener('click', () => { sfx('click'); showMap('You climb on, deck unchanged.'); });
  stage.appendChild(s);
}

// ------------------------------------------------------------ rest / shop / event
function showRest() {
  screen = 'rest'; renderTop();
  const healAmt = Math.floor(run.maxHp * 0.3);
  const upgradable = run.deck.filter((c) => !c.up && CARDS[c.id].up);
  stage.innerHTML = '';
  const s = el(`<div class="screen"><div class="panel">
    <span class="event-glyph">♨</span>
    <h2>REST SITE</h2>
    <p class="panel-sub">A brazier of slow embers. Above you, the spire breathes smoke.<br>
    HP ${run.hp} / ${run.maxHp} · Deck ${run.deck.length} cards</p>
    <div class="choice-row">
      <button class="choice" id="rest-heal" type="button"><span class="ch-glyph">♥</span>
        <span class="ch-title">Rest</span><span class="ch-detail">Heal ${healAmt} HP (30% of max).</span></button>
      <button class="choice" id="rest-smith" type="button" ${upgradable.length ? '' : 'disabled'}><span class="ch-glyph">⚒</span>
        <span class="ch-title">Smith</span><span class="ch-detail">${upgradable.length ? 'Upgrade one card permanently.' : 'Every card is already upgraded.'}</span></button>
    </div>
  </div></div>`);
  s.querySelector('#rest-heal').addEventListener('click', () => {
    run.hp = Math.min(run.maxHp, run.hp + healAmt);
    sfx('power'); toast(`Healed ${healAmt} HP.`);
    showMap('Rested. The climb resumes.');
  });
  s.querySelector('#rest-smith').addEventListener('click', () => chooseUpgrade(() => showMap('Your card gleams. Onward.')));
  stage.appendChild(s);
}

function chooseUpgrade(done) {
  openOverlay(`<h2>UPGRADE A CARD</h2><p class="panel-sub" style="color:var(--dim)">Choose one card to upgrade permanently.</p>
    <div class="deck-grid" id="upgrade-grid"></div>`);
  const grid = document.getElementById('upgrade-grid');
  for (const card of run.deck.filter((c) => !c.up && CARDS[c.id].up)) {
    grid.appendChild(cardEl(card, { cls: 'static choosable', onClick: () => {
      card.up = true; closeOverlay(); sfx('power');
      toast(`${CARDS[card.id].name} upgraded!`);
      done();
    } }));
  }
}

function showShop() {
  screen = 'shop';
  if (!pending || pending.node !== run.at) {
    const prices = { common: 50, uncommon: 80, rare: 130 };
    pending = {
      node: run.at,
      cards: draftChoices(run.rng, 3, 0.06).map((id) => ({ id, price: prices[CARDS[id].rarity] + run.rng.int(-8, 12), sold: false })),
      relic: randomRelic(run), relicPrice: 150, relicSold: false,
      removePrice: 75, removed: false,
    };
  }
  renderTop();
  stage.innerHTML = '';
  const s = el(`<div class="screen"><div class="panel">
    <span class="event-glyph">◉</span>
    <h2>THE ASH MARKET</h2>
    <p class="panel-sub">“Gold for steel, climber. No refunds past the fire line.” &nbsp;·&nbsp; You carry <b style="color:var(--gold)">◉ ${run.gold}</b></p>
    <div class="shop-grid"></div>
    <div class="choice-row" style="margin-top:6px">
      <button class="choice" id="shop-remove" type="button" style="width:250px"><span class="ch-glyph">✂</span>
        <span class="ch-title">Remove a card — ◉ ${pending.removePrice}</span>
        <span class="ch-detail">${pending.removed ? 'Already used this visit.' : 'Thin your deck. One removal per shop.'}</span></button>
      <button class="choice" id="shop-leave" type="button" style="width:250px"><span class="ch-glyph">▲</span>
        <span class="ch-title">Leave</span><span class="ch-detail">Climb to the next floor.</span></button>
    </div>
  </div></div>`);
  const grid = s.querySelector('.shop-grid');
  for (const item of pending.cards) {
    const cell = el('<div class="shop-item"></div>');
    if (item.sold) cell.innerHTML = '<div class="sold-tag" style="padding:84px 30px">— sold —</div>';
    else cell.appendChild(cardEl(makeCard(item.id), {
      cls: `static choosable ${run.gold < item.price ? 'cant-afford' : ''}`, price: item.price,
      onClick: () => {
        if (run.gold < item.price) { toast('Not enough gold.'); return; }
        run.gold -= item.price; item.sold = true;
        run.deck.push(makeCard(item.id)); sfx('gold');
        toast(`${CARDS[item.id].name} added to your deck.`);
        showShop();
      },
    }));
    grid.appendChild(cell);
  }
  if (pending.relic && !pending.relicSold) {
    const cell = el('<div class="shop-item"></div>');
    const btn = el(`<button class="choice" type="button" style="width:196px;height:198px">
      <span class="ch-glyph" style="color:var(--gold)">${RELICS[pending.relic].glyph}</span>
      <span class="ch-title">${esc(RELICS[pending.relic].name)}</span>
      <span class="ch-detail">${esc(RELICS[pending.relic].text)}</span>
      <span class="ch-detail" style="color:var(--gold);font-weight:800;font-size:16px">◉ ${pending.relicPrice}</span></button>`);
    btn.addEventListener('click', () => {
      if (run.gold < pending.relicPrice) { toast('Not enough gold.'); return; }
      run.gold -= pending.relicPrice; pending.relicSold = true;
      gainRelic(run, pending.relic); sfx('gold');
      toast(`${RELICS[pending.relic].name} claimed!`);
      showShop();
    });
    cell.appendChild(btn); grid.appendChild(cell);
  }
  const removeBtn = s.querySelector('#shop-remove');
  removeBtn.disabled = pending.removed || run.gold < pending.removePrice;
  removeBtn.addEventListener('click', () => {
    openOverlay(`<h2>REMOVE A CARD</h2><p class="panel-sub" style="color:var(--dim)">Choose one card to burn from your deck (◉ ${pending.removePrice}).</p>
      <div class="deck-grid" id="remove-grid"></div>`);
    const g = document.getElementById('remove-grid');
    for (const card of run.deck) {
      g.appendChild(cardEl(card, { cls: 'static choosable', onClick: () => {
        run.deck.splice(run.deck.indexOf(card), 1);
        run.gold -= pending.removePrice; pending.removed = true;
        closeOverlay(); sfx('gold'); toast(`${CARDS[card.id].name} removed.`);
        showShop();
      } }));
    }
  });
  s.querySelector('#shop-leave').addEventListener('click', () => { pending = null; sfx('click'); showMap('The market fades into smoke behind you.'); });
  stage.appendChild(s);
}

function showEvent() {
  screen = 'event'; renderTop();
  const ev = run.rng.pick(EVENTS);
  stage.innerHTML = '';
  const s = el(`<div class="screen"><div class="panel">
    <span class="event-glyph">${ev.glyph}</span>
    <h2>${esc(ev.title).toUpperCase()}</h2>
    <p class="panel-sub" style="max-width:560px;margin-left:auto;margin-right:auto">${esc(ev.body)}</p>
    <div class="choice-row"></div>
  </div></div>`);
  const row = s.querySelector('.choice-row');
  for (const choice of ev.choices) {
    const fx = choice.fx;
    const disabled = (fx.gold && fx.gold < 0 && run.gold < -fx.gold) ||
      (fx.upgrade && !run.deck.some((c) => !c.up && CARDS[c.id].up));
    const b = el(`<button class="choice" type="button" ${disabled ? 'disabled' : ''}>
      <span class="ch-title">${esc(choice.label)}</span>
      <span class="ch-detail">${esc(choice.detail)}${disabled && fx.gold < 0 ? ' (not enough gold)' : ''}</span></button>`);
    b.addEventListener('click', () => applyEvent(choice));
    row.appendChild(b);
  }
  stage.appendChild(s);
}

function applyEvent(choice) {
  const fx = choice.fx;
  if (fx.gold) run.gold = Math.max(0, run.gold + fx.gold);
  if (fx.maxhp) { run.maxHp = Math.max(10, run.maxHp + fx.maxhp); run.hp = Math.min(run.hp, run.maxHp); }
  if (fx.hp) run.hp = Math.min(run.maxHp, run.hp + fx.hp);
  if (fx.curse) run.deck.push(makeCard('soot'));
  let note = 'The spire keeps its secrets.';
  if (fx.relic) {
    const relic = randomRelic(run);
    if (relic) { gainRelic(run, relic); note = `You found the ${RELICS[relic].name}! (Sootlung added to your deck.)`; }
  }
  sfx('gold'); renderTop();
  if (run.hp <= 0) { run.over = true; showEnd(false); return; }
  if (fx.upgrade) { chooseUpgrade(() => showMap(note)); return; }
  if (fx.draft) {
    showReward({ gold: 0, relic: null, choices: draftChoices(run.rng, 3, 0.05), title: 'A GIFT OF FATE', free: true });
    return;
  }
  toast(choice.detail);
  showMap(note);
}

// ------------------------------------------------------------ end screen
function showEnd(won) {
  screen = 'end'; combat = null;
  renderTop();
  const st = run.stats;
  const score = run.floor * 100 + st.fights * 40 + st.elites * 120 + st.damageDealt +
    run.deck.length * 5 + run.relics.length * 60 + (won ? 1000 : 0);
  stage.innerHTML = '';
  const s = el(`<div class="screen"><div class="panel" style="max-width:720px">
    <span class="event-glyph">${won ? '♛' : '☠'}</span>
    <h2>${won ? 'THE SPIRE FALLS SILENT' : 'ASHES TO ASHES'}</h2>
    <p class="panel-sub">${won
      ? 'The Ashen Warden crumbles, and dawn breaks over a cold, quiet spire. You climbed it all, one card at a time.'
      : `Your climb ends on floor ${run.floor}. The spire keeps your deck — but the next climber inherits your seed.`}</p>
    <div class="end-stats">
      <div class="end-stat"><span class="v">${score}</span><span class="k">Score</span></div>
      <div class="end-stat"><span class="v">${run.floor} / 9</span><span class="k">Floor reached</span></div>
      <div class="end-stat"><span class="v">${st.fights}</span><span class="k">Battles</span></div>
      <div class="end-stat"><span class="v">${st.elites}</span><span class="k">Elites slain</span></div>
      <div class="end-stat"><span class="v">${run.deck.length}</span><span class="k">Deck size</span></div>
      <div class="end-stat"><span class="v">${run.relics.length}</span><span class="k">Relics</span></div>
      <div class="end-stat"><span class="v">${st.damageDealt}</span><span class="k">Damage dealt</span></div>
      <div class="end-stat"><span class="v">${st.cardsPlayed}</span><span class="k">Cards played</span></div>
    </div>
    <p class="panel-sub">Seed ${run.seed} · ${st.turns} turns · ◉ ${st.goldEarned} gold earned</p>
    <div class="choice-row">
      <button class="big-btn" id="btn-again" type="button">↻ &nbsp;CLIMB AGAIN</button>
      <button class="ghost-btn" id="btn-title" type="button">Title screen</button>
    </div>
  </div></div>`);
  s.querySelector('#btn-again').addEventListener('click', () => startRun(Math.floor(Math.random() * 90000 + 1000)));
  s.querySelector('#btn-title').addEventListener('click', showTitle);
  stage.appendChild(s);
}

// ------------------------------------------------------------ overlays
function openOverlay(html) {
  document.getElementById('overlay-body').innerHTML = html;
  document.getElementById('overlay').classList.remove('hidden');
}
function closeOverlay() { document.getElementById('overlay').classList.add('hidden'); }
const overlayOpen = () => !document.getElementById('overlay').classList.contains('hidden');

function showDeck() {
  if (!run) { toast('Start a climb first — your deck awaits.'); return; }
  const sorted = run.deck.slice().sort((a, b) => CARDS[a.id].name.localeCompare(CARDS[b.id].name));
  openOverlay(`<h2>YOUR DECK (${run.deck.length})</h2>
    <p class="panel-sub" style="color:var(--dim)">${run.relics.length
      ? 'Relics: ' + run.relics.map((id) => `<b style="color:var(--gold)">${RELICS[id].glyph} ${esc(RELICS[id].name)}</b>`).join(' · ')
      : 'No relics yet — elites carry them.'}</p>
    <div class="deck-grid" id="deck-grid"></div>`);
  const grid = document.getElementById('deck-grid');
  for (const card of sorted) grid.appendChild(cardEl(card, { cls: 'static' }));
}
function showPile(title, cards) {
  openOverlay(`<h2>${esc(title).toUpperCase()} (${cards.length})</h2><div class="deck-grid" id="pile-grid"></div>`);
  const grid = document.getElementById('pile-grid');
  if (!cards.length) grid.innerHTML = '<p style="color:var(--dim)">Empty.</p>';
  for (const card of cards) grid.appendChild(cardEl(card, { cls: 'static' }));
}
function showHelp() {
  openOverlay(`<h2>HOW TO CLIMB</h2><div class="help-body">
    <p><b>Goal.</b> Climb 9 floors of the Ashen Spire and defeat <b>The Ashen Warden</b>.
    Each floor you pick one room from the map: battles, elites, rests, shops and strange events.</p>
    <p><b>Combat.</b> You draw 5 cards and get <b>3 energy</b> each turn. Cards cost energy (the orange orb).
    The bubble above each enemy is its <b>intent</b> — exactly what it will do when you end your turn.
    <b>Block</b> absorbs damage and expires at the start of your next turn.</p>
    <p><b>Statuses.</b> <b>Weak</b> = deal 25% less damage. <b>Vulnerable</b> = take 50% more.
    <b>Poison</b> ticks down through block each turn. <b>Strength</b> adds damage to every hit.
    <b>Powers</b> last the whole fight. Exhausted cards leave the fight.</p>
    <p><b>Deckbuilding.</b> After each battle, draft 1 of 3 cards (or skip — a lean deck draws its best cards more often).
    Elites drop <b>relics</b>. Rests heal or upgrade a card. Shops sell cards, relics and card removal.</p>
    <p><b>Controls.</b> Click/tap a card, then click a target if asked.
    Keys <kbd>1</kbd>–<kbd>9</kbd> play cards, <kbd>Q</kbd>/<kbd>W</kbd>/<kbd>E</kbd> pick targets,
    <kbd>Enter</kbd> ends the turn, <kbd>D</kbd> shows your deck, <kbd>Esc</kbd> closes dialogs.
    Add <b>?seed=N</b> to the address to replay the same spire.</p>
  </div>`);
}

document.getElementById('btn-deck').addEventListener('click', showDeck);
document.getElementById('btn-help').addEventListener('click', showHelp);
document.getElementById('overlay-close').addEventListener('click', closeOverlay);
document.getElementById('overlay').addEventListener('click', (e) => { if (e.target.id === 'overlay') closeOverlay(); });
document.getElementById('btn-sound').addEventListener('click', (e) => {
  soundOn = !soundOn;
  e.currentTarget.textContent = soundOn ? 'Sound on' : 'Sound off';
  if (soundOn) sfx('click');
});

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    if (overlayOpen()) closeOverlay();
    else if (selected >= 0) { selected = -1; showCombat(); }
    return;
  }
  if (overlayOpen()) return;
  const k = e.key.toLowerCase();
  if (k === 'd') { showDeck(); return; }
  if (k === 'h') { showHelp(); return; }
  if (screen !== 'combat' || !combat || busy) return;
  if (e.key >= '1' && e.key <= '9') { chooseCard(Number(e.key) - 1); return; }
  if (selected >= 0 && ['q', 'w', 'e'].includes(k)) {
    const idx = 'qwe'.indexOf(k);
    if (combat.enemies[idx] && combat.enemies[idx].hp > 0) playSelected(idx);
    return;
  }
  if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); doEndTurn(); }
});

// Ambient embers drifting up the backdrop.
(() => {
  const box = document.getElementById('embers');
  for (let i = 0; i < 26; i++) {
    const p = document.createElement('i');
    const size = 2 + Math.random() * 4;
    p.style.cssText = `left:${Math.random() * 100}%;width:${size}px;height:${size}px;
      animation-duration:${7 + Math.random() * 9}s;animation-delay:${-Math.random() * 12}s`;
    box.appendChild(p);
  }
})();

// ------------------------------------------------------------ screenshot staging
// ?shot=combat|map|reward|boss&seed=N renders a deterministic mid-run scene.
function stageShot(kind) {
  run = newRun(seed || 7);
  run.hp = 54; run.gold = 137; run.floor = 4;
  run.deck.push(makeCard('cleave', true), makeCard('twin'), makeCard('expose'),
    makeCard('flurry'), makeCard('bulwark'), makeCard('venom'));
  gainRelic(run, 'emberheart'); gainRelic(run, 'warbanner'); gainRelic(run, 'lantern');
  const fakeEnemy = (id, hpFrac, intent, extra = {}) => {
    const def = ENEMIES[id];
    const maxHp = Math.round((def.hp[0] + def.hp[1]) / 2);
    return { id, name: def.name, shape: def.shape, hue: def.hue, hp: Math.round(maxHp * hpFrac),
      maxHp, block: 0, str: 0, weak: 0, vuln: 0, poison: 0,
      elite: !!def.elite, boss: !!def.boss, moveIdx: 0, intent, ...extra };
  };
  const stageCombat = (node, enemies, handIds, turn) => {
    combat = startCombat(run, node);
    combat.enemies = enemies;
    combat.hand = handIds.map(([id, up]) => makeCard(id, up));
    combat.turn = turn; combat.energy = 3;
    combat.player.block = 8; combat.player.str = 1;
    combat.log = ['The spire groans above you.', 'Ember Heart: +6 Block.'];
    showCombat();
  };
  if (kind === 'map') {
    // Walk a plausible path so the map shows progress + choices.
    let node = run.map[0][1];
    for (let l = 0; l < 3; l++) {
      node.done = true; run.at = node.id;
      node = nodeById(run.map, node.next[0]);
    }
    run.floor = 3;
    showMap('Floor 3 cleared. Choose the next room — an elite guards a relic nearby.');
  } else if (kind === 'reward') {
    run.floor = 5; run.gold = 184;
    gainRelic(run, 'thornmail');
    showReward({ gold: 47, relic: 'thornmail', choices: ['meteor', 'rally', 'plague'], title: 'ELITE SLAIN' });
  } else if (kind === 'boss') {
    run.hp = 41; run.floor = 9; run.gold = 96;
    const node = run.map[8][0];
    stageCombat(node,
      [fakeEnemy('warden', 0.62, { kind: 'attack', dmg: 7, hits: 3 }, { vuln: 2, poison: 4, str: 2, block: 12 })],
      [['execution', true], ['guard', false], ['flurry', false], ['adrenaline', false], ['brace', true]], 5);
  } else { // combat (cover)
    const node = { ...run.map[3][1], type: 'battle' };
    stageCombat(node,
      [fakeEnemy('brute', 0.78, { kind: 'attack', dmg: 12 }, { vuln: 2 }),
       fakeEnemy('wisp', 1, { kind: 'debuff', vuln: 1 }, { poison: 3 })],
      [['cleave', true], ['twin', false], ['guard', false], ['expose', false], ['kindle', false]], 3);
  }
}

if (shot) stageShot(shot);
else showTitle();
