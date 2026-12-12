// Ashen Spire — all game content: cards, enemies, relics and events.
// Cards are plain data; the engine in logic.js interprets the effect fields.
// Effect vocabulary: dmg (per hit), hits, block, draw, energy, str (strength),
// weak / vuln / poison applied to the target, selfWeak, heal, exhaust,
// aoe (hits every enemy), power (a lasting combat effect, see logic.js).

export const CARDS = {
  // ---- starter deck ----
  strike:    { name: 'Ember Strike', cost: 1, type: 'Attack', rarity: 'starter', school: 'ember', glyph: '✦', dmg: 6,
               text: 'Deal 6 damage.', up: { dmg: 9, text: 'Deal 9 damage.' } },
  guard:     { name: 'Ashen Guard', cost: 1, type: 'Skill', rarity: 'starter', school: 'ash', glyph: '◆', block: 5,
               text: 'Gain 5 Block.', up: { block: 8, text: 'Gain 8 Block.' } },
  kindle:    { name: 'Kindle', cost: 0, type: 'Skill', rarity: 'starter', school: 'ember', glyph: '☀', draw: 1, exhaust: true,
               text: 'Draw 1 card. Exhaust.', up: { draw: 2, text: 'Draw 2 cards. Exhaust.' } },
  // ---- common ----
  twin:      { name: 'Twin Cinders', cost: 1, type: 'Attack', rarity: 'common', school: 'ember', glyph: '✧', dmg: 4, hits: 2,
               text: 'Deal 4 damage twice.', up: { dmg: 6, text: 'Deal 6 damage twice.' } },
  sweep:     { name: 'Cinder Sweep', cost: 1, type: 'Attack', rarity: 'common', school: 'ember', glyph: '≋', dmg: 5, aoe: true,
               text: 'Deal 5 damage to ALL enemies.', up: { dmg: 8, text: 'Deal 8 damage to ALL enemies.' } },
  brace:     { name: 'Stonebrace', cost: 2, type: 'Skill', rarity: 'common', school: 'ash', glyph: '⬢', block: 11,
               text: 'Gain 11 Block.', up: { block: 15, text: 'Gain 15 Block.' } },
  jab:       { name: 'Smoke Jab', cost: 1, type: 'Attack', rarity: 'common', school: 'smoke', glyph: '➤', dmg: 5, weak: 1,
               text: 'Deal 5 damage. Apply 1 Weak.', up: { dmg: 7, weak: 2, text: 'Deal 7 damage. Apply 2 Weak.' } },
  expose:    { name: 'Expose', cost: 1, type: 'Skill', rarity: 'common', school: 'smoke', glyph: '◎', vuln: 2,
               text: 'Apply 2 Vulnerable.', up: { vuln: 3, text: 'Apply 3 Vulnerable.' } },
  venom:     { name: 'Venom Needle', cost: 1, type: 'Attack', rarity: 'common', school: 'venom', glyph: '✚', dmg: 3, poison: 4,
               text: 'Deal 3 damage. Apply 4 Poison.', up: { dmg: 4, poison: 6, text: 'Deal 4 damage. Apply 6 Poison.' } },
  surge:     { name: 'Surge', cost: 0, type: 'Skill', rarity: 'common', school: 'ember', glyph: '⚡', energy: 1, exhaust: true,
               text: 'Gain 1 Energy. Exhaust.', up: { energy: 2, text: 'Gain 2 Energy. Exhaust.' } },
  focus:     { name: 'Deep Breath', cost: 1, type: 'Skill', rarity: 'common', school: 'ash', glyph: '○', draw: 2,
               text: 'Draw 2 cards.', up: { draw: 3, text: 'Draw 3 cards.' } },
  shove:     { name: 'Shove', cost: 1, type: 'Attack', rarity: 'common', school: 'ash', glyph: '➜', dmg: 7, block: 4,
               text: 'Deal 7 damage. Gain 4 Block.', up: { dmg: 10, block: 6, text: 'Deal 10 damage. Gain 6 Block.' } },
  // ---- uncommon ----
  flurry:    { name: 'Flurry of Sparks', cost: 2, type: 'Attack', rarity: 'uncommon', school: 'ember', glyph: '✺', dmg: 3, hits: 4,
               text: 'Deal 3 damage 4 times.', up: { dmg: 4, text: 'Deal 4 damage 4 times.' } },
  cleave:    { name: 'Pyre Cleave', cost: 2, type: 'Attack', rarity: 'uncommon', school: 'ember', glyph: '⚔', dmg: 13,
               text: 'Deal 13 damage.', up: { dmg: 18, text: 'Deal 18 damage.' } },
  bulwark:   { name: 'Bulwark', cost: 2, type: 'Skill', rarity: 'uncommon', school: 'ash', glyph: '⬣', block: 8, draw: 1,
               text: 'Gain 8 Block. Draw 1 card.', up: { block: 11, draw: 2, text: 'Gain 11 Block. Draw 2 cards.' } },
  hex:       { name: 'Withering Hex', cost: 1, type: 'Skill', rarity: 'uncommon', school: 'smoke', glyph: '☾', weak: 2, vuln: 1, exhaust: true,
               text: 'Apply 2 Weak and 1 Vulnerable. Exhaust.', up: { weak: 3, vuln: 2, text: 'Apply 3 Weak and 2 Vulnerable. Exhaust.' } },
  plague:    { name: 'Plague Vial', cost: 1, type: 'Skill', rarity: 'uncommon', school: 'venom', glyph: '⚗', poison: 7,
               text: 'Apply 7 Poison.', up: { poison: 10, text: 'Apply 10 Poison.' } },
  rally:     { name: 'Rally', cost: 1, type: 'Power', rarity: 'uncommon', school: 'ember', glyph: '♞', power: 'rally',
               text: 'Power: gain 1 Strength at the start of each turn.', up: { powerAmt: 2, text: 'Power: gain 2 Strength at the start of each turn.' } },
  aegis:     { name: 'Ember Aegis', cost: 1, type: 'Power', rarity: 'uncommon', school: 'ash', glyph: '⛨', power: 'aegis',
               text: 'Power: gain 4 Block at the start of each turn.', up: { powerAmt: 6, text: 'Power: gain 6 Block at the start of each turn.' } },
  gamble:    { name: 'Fool’s Bargain', cost: 0, type: 'Skill', rarity: 'uncommon', school: 'smoke', glyph: '⚄', draw: 3, selfWeak: 1, exhaust: true,
               text: 'Draw 3 cards. Gain 1 Weak. Exhaust.', up: { draw: 4, text: 'Draw 4 cards. Gain 1 Weak. Exhaust.' } },
  mend:      { name: 'Cauterize', cost: 1, type: 'Skill', rarity: 'uncommon', school: 'ember', glyph: '✿', heal: 4, exhaust: true,
               text: 'Heal 4 HP. Exhaust.', up: { heal: 7, text: 'Heal 7 HP. Exhaust.' } },
  // ---- rare ----
  meteor:    { name: 'Meteor Brand', cost: 3, type: 'Attack', rarity: 'rare', school: 'ember', glyph: '☄', dmg: 24, aoe: true, exhaust: true,
               text: 'Deal 24 damage to ALL enemies. Exhaust.', up: { dmg: 32, text: 'Deal 32 damage to ALL enemies. Exhaust.' } },
  execution: { name: 'Executioner’s Arc', cost: 2, type: 'Attack', rarity: 'rare', school: 'smoke', glyph: '☠', dmg: 16, vuln: 2,
               text: 'Deal 16 damage. Apply 2 Vulnerable.', up: { dmg: 22, vuln: 3, text: 'Deal 22 damage. Apply 3 Vulnerable.' } },
  phoenix:   { name: 'Phoenix Heart', cost: 2, type: 'Power', rarity: 'rare', school: 'ember', glyph: '♨', power: 'phoenix',
               text: 'Power: heal 3 HP at the start of each turn.', up: { powerAmt: 5, text: 'Power: heal 5 HP at the start of each turn.' } },
  juggernaut:{ name: 'Juggernaut', cost: 2, type: 'Power', rarity: 'rare', school: 'ash', glyph: '♜', power: 'juggernaut',
               text: 'Power: whenever you gain Block, deal 4 damage to a random enemy.', up: { powerAmt: 6, text: 'Power: whenever you gain Block, deal 6 damage to a random enemy.' } },
  adrenaline:{ name: 'Adrenaline', cost: 0, type: 'Skill', rarity: 'rare', school: 'smoke', glyph: '↯', energy: 1, draw: 2, exhaust: true,
               text: 'Gain 1 Energy. Draw 2 cards. Exhaust.', up: { energy: 2, text: 'Gain 2 Energy. Draw 2 cards. Exhaust.' } },
  // ---- curse (events / boss) ----
  soot:      { name: 'Sootlung', cost: 9, type: 'Curse', rarity: 'curse', school: 'smoke', glyph: '☁', unplayable: true,
               text: 'Unplayable. Clogs your hand with ash.', up: null },
};

export const STARTER_DECK = ['strike', 'strike', 'strike', 'strike', 'strike',
  'guard', 'guard', 'guard', 'guard', 'kindle'];

// Enemy move vocabulary: {kind:'attack', dmg, hits} {kind:'block', amt}
// {kind:'buff', str} {kind:'debuff', weak/vuln} {kind:'poison', amt}
export const ENEMIES = {
  imp:     { name: 'Cinder Imp', hp: [24, 30], hue: 18, shape: 'imp',
             moves: [{ kind: 'attack', dmg: 6 }, { kind: 'attack', dmg: 4, hits: 2 }, { kind: 'buff', str: 2 }] },
  hound:   { name: 'Ash Hound', hp: [30, 38], hue: 28, shape: 'hound',
             moves: [{ kind: 'attack', dmg: 8 }, { kind: 'attack', dmg: 5, hits: 2 }, { kind: 'attack', dmg: 11 }] },
  acolyte: { name: 'Smoke Acolyte', hp: [26, 34], hue: 265, shape: 'acolyte',
             moves: [{ kind: 'attack', dmg: 5 }, { kind: 'debuff', weak: 1 }, { kind: 'block', amt: 9 }, { kind: 'attack', dmg: 9 }] },
  brute:   { name: 'Slag Brute', hp: [48, 58], hue: 8, shape: 'brute',
             moves: [{ kind: 'attack', dmg: 12 }, { kind: 'block', amt: 10 }, { kind: 'attack', dmg: 7, hits: 2 }] },
  spider:  { name: 'Glass Spider', hp: [28, 36], hue: 160, shape: 'spider',
             moves: [{ kind: 'poison', amt: 3 }, { kind: 'attack', dmg: 6 }, { kind: 'attack', dmg: 4, hits: 3 }] },
  wisp:    { name: 'Pale Wisp', hp: [20, 26], hue: 200, shape: 'wisp',
             moves: [{ kind: 'attack', dmg: 7 }, { kind: 'debuff', vuln: 1 }, { kind: 'attack', dmg: 10 }] },
  knight:  { name: 'Cinder Knight', hp: [56, 66], hue: 350, shape: 'knight', elite: true,
             moves: [{ kind: 'attack', dmg: 13 }, { kind: 'block', amt: 14 }, { kind: 'attack', dmg: 6, hits: 3 }, { kind: 'buff', str: 2 }] },
  hag:     { name: 'Bell Hag', hp: [52, 62], hue: 120, shape: 'hag', elite: true,
             moves: [{ kind: 'debuff', weak: 1, vuln: 1 }, { kind: 'attack', dmg: 11 }, { kind: 'poison', amt: 5 }, { kind: 'attack', dmg: 8, hits: 2 }] },
  golem:   { name: 'Furnace Golem', hp: [70, 82], hue: 35, shape: 'golem', elite: true,
             moves: [{ kind: 'attack', dmg: 16 }, { kind: 'buff', str: 3 }, { kind: 'attack', dmg: 9, hits: 2 }, { kind: 'block', amt: 16 }] },
  warden:  { name: 'THE ASHEN WARDEN', hp: [148, 148], hue: 16, shape: 'warden', boss: true,
             moves: [{ kind: 'attack', dmg: 14 }, { kind: 'debuff', weak: 1, vuln: 1 }, { kind: 'attack', dmg: 7, hits: 3 },
                     { kind: 'block', amt: 18 }, { kind: 'buff', str: 2 }, { kind: 'attack', dmg: 20 }] },
};

export const RELICS = {
  emberheart: { name: 'Ember Heart', glyph: '♥', text: 'Start each combat with 6 Block.' },
  warbanner:  { name: 'War Banner', glyph: '⚑', text: 'Start each combat with 1 Strength.' },
  swiftboots: { name: 'Swift Boots', glyph: '»', text: 'Draw 1 extra card on the first turn of combat.' },
  bloodvial:  { name: 'Blood Vial', glyph: '⚱', text: 'Heal 4 HP after each combat.' },
  goldtooth:  { name: 'Gold Tooth', glyph: '◉', text: 'Gain 40% more gold from combat.' },
  thornmail:  { name: 'Thornmail', glyph: '✜', text: 'Attackers take 3 damage when they hit you.' },
  ironlung:   { name: 'Iron Lung', glyph: '⬟', text: '+12 Max HP. Heal 12 HP now.' },
  whetstone:  { name: 'Whetstone', glyph: '◇', text: 'The first Attack each combat deals +6 damage.' },
  lantern:    { name: 'Ash Lantern', glyph: '✦', text: 'Start each combat: apply 2 Vulnerable to all enemies.' },
  coil:       { name: 'Storm Coil', glyph: 'ϟ', text: 'Gain 1 extra Energy on the first turn of combat.' },
};

export const EVENTS = [
  { id: 'shrine', title: 'The Drowned Shrine', glyph: '⛩',
    body: 'A shrine sinks into black water. Coins glint beneath the surface, and something below is breathing slowly.',
    choices: [
      { label: 'Dive for the coins', detail: 'Gain 55 gold. Lose 6 HP.', fx: { gold: 55, hp: -6 } },
      { label: 'Pray at the shrine', detail: 'Heal 14 HP.', fx: { hp: 14 } },
      { label: 'Walk away', detail: 'Nothing happens.', fx: {} },
    ] },
  { id: 'smith', title: 'The Blind Smith', glyph: '⚒',
    body: 'A smith with ember-red eyes holds out a hand. “One card,” she rasps. “I will make it sing — for a price.”',
    choices: [
      { label: 'Pay 40 gold: upgrade a card', detail: 'Choose a card to upgrade.', fx: { gold: -40, upgrade: true } },
      { label: 'Offer blood instead', detail: 'Lose 8 HP. Upgrade a card.', fx: { hp: -8, upgrade: true } },
      { label: 'Decline', detail: 'Nothing happens.', fx: {} },
    ] },
  { id: 'pit', title: 'The Ash Pit', glyph: '♨',
    body: 'Warm ash fills a pit, and buried shapes promise treasure. The ash smells faintly of soot and old curses.',
    choices: [
      { label: 'Dig with both hands', detail: 'Gain a random relic. Add Sootlung (curse) to your deck.', fx: { relic: true, curse: true } },
      { label: 'Sift carefully', detail: 'Gain 30 gold.', fx: { gold: 30 } },
      { label: 'Leave it buried', detail: 'Nothing happens.', fx: {} },
    ] },
  { id: 'merchant', title: 'The Masked Merchant', glyph: '♠',
    body: 'A merchant in a porcelain mask fans out three cards like a hand of fate. “One is yours, climber. Choose well.”',
    choices: [
      { label: 'Take a card', detail: 'Draft 1 of 3 cards, free.', fx: { draft: true } },
      { label: 'Sell your strength', detail: 'Lose 5 Max HP. Gain 80 gold.', fx: { maxhp: -5, gold: 80 } },
      { label: 'Bow and leave', detail: 'Nothing happens.', fx: {} },
    ] },
];
