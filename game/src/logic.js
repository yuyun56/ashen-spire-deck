// Ashen Spire — deterministic engine: seeded RNG, branching map, combat rules.
// No DOM in here, so the same code can be exercised headlessly under Node.
import { CARDS, ENEMIES, RELICS, STARTER_DECK } from './data.js';

export function makeRng(seed) {
  let s = (seed >>> 0) || 1;
  const next = () => {
    s |= 0; s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    next,
    int: (lo, hi) => lo + Math.floor(next() * (hi - lo + 1)),
    pick: (arr) => arr[Math.floor(next() * arr.length)],
    shuffle(arr) {
      const a = arr.slice();
      for (let i = a.length - 1; i > 0; i--) {
        const j = Math.floor(next() * (i + 1));
        [a[i], a[j]] = [a[j], a[i]];
      }
      return a;
    },
    chance: (p) => next() < p,
  };
}

// ---------------------------------------------------------------- map
// 9 layers climb to the boss. Each layer holds 3-4 rooms; every room links
// to the 1-2 nearest rooms above it, so the map always reaches the boss.
export const MAP_LAYERS = 9;

export function generateMap(rng) {
  const layers = [];
  for (let l = 0; l < MAP_LAYERS; l++) {
    const isBoss = l === MAP_LAYERS - 1;
    const count = isBoss ? 1 : rng.int(3, 4);
    const nodes = [];
    for (let i = 0; i < count; i++) {
      let type = 'battle';
      if (isBoss) type = 'boss';
      else if (l === 0) type = 'battle';
      else if (l === MAP_LAYERS - 2) type = rng.chance(0.6) ? 'rest' : 'shop';
      else {
        const r = rng.next();
        if (r < 0.46) type = 'battle';
        else if (r < 0.58) type = 'elite';
        else if (r < 0.72) type = 'event';
        else if (r < 0.86) type = 'rest';
        else type = 'shop';
      }
      nodes.push({
        id: `${l}-${i}`, layer: l, index: i, type,
        x: count === 1 ? 0.5 : 0.14 + (0.72 * i) / (count - 1) + (rng.next() - 0.5) * 0.05,
        next: [], done: false,
      });
    }
    layers.push(nodes);
  }
  // Guarantee at least one elite, shop, rest and event on the climb.
  const flat = layers.slice(1, -2).flat();
  for (const wanted of ['elite', 'shop', 'rest', 'event']) {
    if (!flat.some((n) => n.type === wanted)) {
      const cand = flat.filter((n) => n.type === 'battle' || n.type === 'event');
      if (cand.length) rng.pick(cand).type = wanted;
    }
  }
  for (let l = 0; l < MAP_LAYERS - 1; l++) {
    for (const node of layers[l]) {
      const above = layers[l + 1]
        .map((n) => ({ n, d: Math.abs(n.x - node.x) }))
        .sort((a, b) => a.d - b.d);
      node.next.push(above[0].n.id);
      if (above[1] && above[1].d < 0.34 && rng.chance(0.75)) node.next.push(above[1].n.id);
    }
    // Every room above must be reachable from below.
    for (const up of layers[l + 1]) {
      if (!layers[l].some((n) => n.next.includes(up.id))) {
        const nearest = layers[l].slice().sort((a, b) => Math.abs(a.x - up.x) - Math.abs(b.x - up.x))[0];
        nearest.next.push(up.id);
      }
    }
  }
  return layers;
}

export function nodeById(map, id) {
  for (const layer of map) for (const n of layer) if (n.id === id) return n;
  return null;
}

// ---------------------------------------------------------------- run state
let uidCounter = 1;
export const makeCard = (id, upgraded = false) => ({ uid: uidCounter++, id, up: upgraded });
export const cardDef = (card) => {
  const base = CARDS[card.id];
  return card.up && base.up ? { ...base, ...base.up } : base;
};

export function newRun(seed) {
  const rng = makeRng(seed);
  return {
    seed, rng,
    hp: 80, maxHp: 80, gold: 60,
    deck: STARTER_DECK.map((id) => makeCard(id)),
    relics: [],
    map: generateMap(rng),
    at: null, // current node id (null = before layer 0)
    floor: 0,
    stats: { fights: 0, elites: 0, cardsPlayed: 0, damageDealt: 0, damageTaken: 0, goldEarned: 0, turns: 0 },
    over: false, won: false,
  };
}

export function reachableNodes(run) {
  if (!run.at) return run.map[0];
  const cur = nodeById(run.map, run.at);
  return cur.next.map((id) => nodeById(run.map, id));
}

export function draftChoices(rng, count = 3, bonusRare = 0) {
  const pool = { common: [], uncommon: [], rare: [] };
  for (const [id, c] of Object.entries(CARDS)) if (pool[c.rarity]) pool[c.rarity].push(id);
  const out = [];
  let guard = 0;
  while (out.length < count && guard++ < 200) {
    const r = rng.next();
    const rarity = r < 0.08 + bonusRare ? 'rare' : r < 0.42 + bonusRare ? 'uncommon' : 'common';
    const id = rng.pick(pool[rarity]);
    if (!out.includes(id)) out.push(id);
  }
  return out;
}

export function randomRelic(run) {
  const owned = new Set(run.relics);
  const pool = Object.keys(RELICS).filter((id) => !owned.has(id));
  return pool.length ? run.rng.pick(pool) : null;
}

export function gainRelic(run, id) {
  if (!id || run.relics.includes(id)) return false;
  run.relics.push(id);
  if (id === 'ironlung') { run.maxHp += 12; run.hp = Math.min(run.maxHp, run.hp + 12); }
  return true;
}

// ---------------------------------------------------------------- combat
const NORMAL_FIGHTS = [
  ['imp'], ['hound'], ['imp', 'wisp'], ['acolyte'], ['spider'],
  ['brute'], ['hound', 'imp'], ['wisp', 'wisp'], ['acolyte', 'spider'],
  ['brute', 'wisp'], ['hound', 'acolyte'],
];
const ELITE_FIGHTS = [['knight'], ['hag'], ['golem']];

export function encounterFor(run, node) {
  const rng = run.rng;
  let ids;
  if (node.type === 'boss') ids = ['warden'];
  else if (node.type === 'elite') ids = rng.pick(ELITE_FIGHTS).slice();
  else {
    const tier = Math.min(NORMAL_FIGHTS.length - 1, Math.floor(node.layer * 1.4) + rng.int(0, 2));
    ids = NORMAL_FIGHTS[Math.max(0, tier - rng.int(0, 2))].slice();
    if (node.layer <= 1) ids = [rng.pick(['imp', 'hound', 'acolyte', 'wisp'])];
  }
  return ids.map((id) => spawnEnemy(run, id, node.layer));
}

function spawnEnemy(run, id, layer) {
  const def = ENEMIES[id];
  const scale = def.boss ? 1 : 1 + layer * 0.035;
  const hp = Math.round(run.rng.int(def.hp[0], def.hp[1]) * scale);
  return {
    id, name: def.name, shape: def.shape, hue: def.hue,
    hp, maxHp: hp, block: 0, str: 0, weak: 0, vuln: 0, poison: 0,
    elite: !!def.elite, boss: !!def.boss, moveIdx: run.rng.int(0, def.moves.length - 1),
    intent: null,
  };
}

export function startCombat(run, node) {
  const combat = {
    node, enemies: encounterFor(run, node),
    drawPile: run.rng.shuffle(run.deck), hand: [], discard: [], exhaustPile: [],
    energy: 3, maxEnergy: 3, turn: 0,
    player: { block: 0, str: 0, weak: 0, vuln: 0, poison: 0 },
    powers: [], firstAttackBonus: run.relics.includes('whetstone') ? 6 : 0,
    log: [], over: false, won: false,
  };
  if (run.relics.includes('emberheart')) combat.player.block += 6;
  if (run.relics.includes('warbanner')) combat.player.str += 1;
  if (run.relics.includes('lantern')) for (const e of combat.enemies) e.vuln += 2;
  beginPlayerTurn(run, combat, true);
  return combat;
}

export function drawCards(run, combat, n) {
  for (let i = 0; i < n; i++) {
    if (combat.hand.length >= 10) return;
    if (!combat.drawPile.length) {
      if (!combat.discard.length) return;
      combat.drawPile = run.rng.shuffle(combat.discard);
      combat.discard = [];
      combat.log.push('Discard pile reshuffled into the draw pile.');
    }
    combat.hand.push(combat.drawPile.pop());
  }
}

function beginPlayerTurn(run, combat, first = false) {
  combat.turn++;
  run.stats.turns++;
  const p = combat.player;
  p.block = 0;
  if (p.poison > 0) { damagePlayer(run, combat, p.poison, true); p.poison--; }
  for (const power of combat.powers) {
    if (power.kind === 'rally') p.str += power.amt;
    if (power.kind === 'aegis') gainBlock(run, combat, power.amt);
    if (power.kind === 'phoenix') run.hp = Math.min(run.maxHp, run.hp + power.amt);
  }
  combat.energy = combat.maxEnergy + (first && run.relics.includes('coil') ? 1 : 0);
  drawCards(run, combat, 5 + (first && run.relics.includes('swiftboots') ? 1 : 0));
  for (const e of combat.enemies) rollIntent(run, combat, e);
  checkCombatEnd(run, combat);
}

function rollIntent(run, combat, enemy) {
  if (enemy.hp <= 0) { enemy.intent = null; return; }
  const moves = ENEMIES[enemy.id].moves;
  enemy.moveIdx = (enemy.moveIdx + run.rng.int(1, moves.length - 1 || 1)) % moves.length;
  if (combat.turn === 1) enemy.moveIdx = run.rng.int(0, moves.length - 1);
  enemy.intent = { ...moves[enemy.moveIdx] };
}

export function intentText(enemy) {
  const m = enemy.intent;
  if (!m) return '';
  if (m.kind === 'attack') {
    const dmg = Math.max(0, Math.floor((m.dmg + enemy.str) * (enemy.weak > 0 ? 0.75 : 1)));
    return m.hits > 1 ? `${dmg} × ${m.hits}` : `${dmg}`;
  }
  if (m.kind === 'block') return `+${m.amt} Block`;
  if (m.kind === 'buff') return `+${m.str} Strength`;
  if (m.kind === 'poison') return `${m.amt} Poison`;
  if (m.kind === 'debuff') return [m.weak && `${m.weak} Weak`, m.vuln && `${m.vuln} Vulnerable`].filter(Boolean).join(', ');
  return '';
}
export const intentKind = (enemy) => (enemy.intent ? enemy.intent.kind : '');

function gainBlock(run, combat, amt) {
  combat.player.block += amt;
  const jug = combat.powers.find((p) => p.kind === 'juggernaut');
  if (jug) {
    const alive = combat.enemies.filter((e) => e.hp > 0);
    if (alive.length) damageEnemy(run, combat, run.rng.pick(alive), jug.amt, true);
  }
}

// Returns the HP actually lost (after block), for floaters/stats.
export function damageEnemy(run, combat, enemy, raw, ignoreVuln = false) {
  if (enemy.hp <= 0) return 0;
  let dmg = raw;
  if (!ignoreVuln && enemy.vuln > 0) dmg = Math.floor(dmg * 1.5);
  const blocked = Math.min(enemy.block, dmg);
  enemy.block -= blocked;
  const lost = Math.min(enemy.hp, dmg - blocked);
  enemy.hp -= lost;
  run.stats.damageDealt += lost;
  if (enemy.hp <= 0) { enemy.intent = null; combat.log.push(`${enemy.name} crumbles to ash.`); }
  return lost;
}

export function damagePlayer(run, combat, raw, pierce = false) {
  const p = combat.player;
  let dmg = raw;
  if (!pierce && p.vuln > 0) dmg = Math.floor(dmg * 1.5);
  let lost = dmg;
  if (!pierce) {
    const blocked = Math.min(p.block, dmg);
    p.block -= blocked;
    lost = dmg - blocked;
  }
  lost = Math.min(run.hp, lost);
  run.hp -= lost;
  run.stats.damageTaken += lost;
  return lost;
}

export function canPlay(combat, card) {
  const def = cardDef(card);
  return !combat.over && !def.unplayable && def.cost <= combat.energy;
}

export function needsTarget(def) {
  return !def.aoe && (def.dmg !== undefined || def.weak || def.vuln || def.poison);
}

// Plays hand[index] at enemies[targetIndex]. Returns an event list for the UI
// ({kind:'hit'|'block'|'heal'|..., target, amount}) or null if illegal.
export function playCard(run, combat, handIndex, targetIndex = 0) {
  const card = combat.hand[handIndex];
  if (!card || !canPlay(combat, card)) return null;
  const def = cardDef(card);
  combat.energy -= def.cost;
  combat.hand.splice(handIndex, 1);
  run.stats.cardsPlayed++;
  const events = [];
  const alive = combat.enemies.filter((e) => e.hp > 0);
  const targets = def.aoe ? alive : [combat.enemies[targetIndex]].filter((e) => e && e.hp > 0);
  if (def.dmg !== undefined) {
    let bonus = combat.player.str;
    if (def.type === 'Attack' && combat.firstAttackBonus > 0) {
      bonus += combat.firstAttackBonus;
      combat.firstAttackBonus = 0;
    }
    const per = Math.max(0, Math.floor((def.dmg + bonus) * (combat.player.weak > 0 ? 0.75 : 1)));
    for (const t of targets) {
      for (let h = 0; h < (def.hits || 1); h++) {
        if (t.hp <= 0) break;
        events.push({ kind: 'hit', target: t, amount: damageEnemy(run, combat, t, per) });
      }
    }
  }
  for (const t of targets) {
    if (def.weak) { t.weak += def.weak; events.push({ kind: 'status', target: t, amount: def.weak, label: 'Weak' }); }
    if (def.vuln) { t.vuln += def.vuln; events.push({ kind: 'status', target: t, amount: def.vuln, label: 'Vulnerable' }); }
    if (def.poison) { t.poison += def.poison; events.push({ kind: 'status', target: t, amount: def.poison, label: 'Poison' }); }
  }
  if (def.block) { gainBlock(run, combat, def.block); events.push({ kind: 'block', amount: def.block }); }
  if (def.draw) drawCards(run, combat, def.draw);
  if (def.energy) combat.energy += def.energy;
  if (def.heal) {
    const healed = Math.min(run.maxHp - run.hp, def.heal);
    run.hp += healed;
    events.push({ kind: 'heal', amount: healed });
  }
  if (def.selfWeak) combat.player.weak += def.selfWeak;
  if (def.power) {
    const amt = def.powerAmt || { rally: 1, aegis: 4, phoenix: 3, juggernaut: 4 }[def.power] || 1;
    combat.powers.push({ kind: def.power, amt, name: def.name });
    events.push({ kind: 'power', amount: amt, label: def.name });
  }
  (def.exhaust || def.type === 'Power' ? combat.exhaustPile : combat.discard).push(card);
  checkCombatEnd(run, combat);
  return events;
}

export function endTurn(run, combat) {
  if (combat.over) return [];
  const events = [];
  combat.discard.push(...combat.hand);
  combat.hand = [];
  const p = combat.player;
  for (const enemy of combat.enemies) {
    if (enemy.hp <= 0 || run.hp <= 0) continue;
    if (enemy.poison > 0) {
      events.push({ kind: 'poison', target: enemy, amount: damageEnemy(run, combat, enemy, enemy.poison, true) });
      enemy.poison--;
      if (enemy.hp <= 0) continue;
    }
    enemy.block = 0;
    const m = enemy.intent;
    if (!m) continue;
    if (m.kind === 'attack') {
      const per = Math.max(0, Math.floor((m.dmg + enemy.str) * (enemy.weak > 0 ? 0.75 : 1)));
      for (let h = 0; h < (m.hits || 1); h++) {
        const lost = damagePlayer(run, combat, per);
        events.push({ kind: 'playerHit', source: enemy, amount: lost });
        if (lost > 0 && run.relics.includes('thornmail')) {
          events.push({ kind: 'hit', target: enemy, amount: damageEnemy(run, combat, enemy, 3, true) });
        }
        if (run.hp <= 0) break;
      }
    } else if (m.kind === 'block') enemy.block += m.amt;
    else if (m.kind === 'buff') enemy.str += m.str;
    else if (m.kind === 'poison') p.poison += m.amt;
    else if (m.kind === 'debuff') {
      if (m.weak) p.weak += m.weak;
      if (m.vuln) p.vuln += m.vuln;
    }
    if (enemy.weak > 0) enemy.weak--;
    if (enemy.vuln > 0) enemy.vuln--;
  }
  if (p.weak > 0) p.weak--;
  if (p.vuln > 0) p.vuln--;
  checkCombatEnd(run, combat);
  if (!combat.over) beginPlayerTurn(run, combat);
  return events;
}

function checkCombatEnd(run, combat) {
  if (combat.enemies.every((e) => e.hp <= 0)) { combat.over = true; combat.won = true; }
  if (run.hp <= 0) { combat.over = true; combat.won = false; run.over = true; run.won = false; }
}

export function combatReward(run, node) {
  let gold = node.type === 'boss' ? 0 : node.type === 'elite' ? run.rng.int(38, 52) : run.rng.int(14, 26);
  if (run.relics.includes('goldtooth')) gold = Math.round(gold * 1.4);
  run.gold += gold;
  run.stats.goldEarned += gold;
  if (run.relics.includes('bloodvial')) run.hp = Math.min(run.maxHp, run.hp + 4);
  return gold;
}
