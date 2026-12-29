/** Tile codes: 0-8 characters, 9-17 dots, 18-26 bamboo, 27-33 honors. Flowers are handled by the engine. */
export type Tile = number;
export type Level = 'easy' | 'medium' | 'hard';
export type Meld = { type: 'chow' | 'pung' | 'kong'; tiles: Tile[]; concealed?: boolean };

/** Only what this seat is allowed to see. */
export interface View {
  hand: Tile[];    // own concealed tiles, including a freshly drawn one
  melds: Meld[];   // own melds
  seen: Tile[];    // ALL discards and exposed meld tiles of every seat (own included)
  table?: unknown; // winds, flags etc., passed through to the scorer
}

export interface WinContext {
  concealed: Tile[]; // includes winTile
  melds: Meld[];
  winTile: Tile;
  selfDraw: boolean;
  view: View;
}
/** Must return the fan total that counts toward the minimum (exclude flowers). */
export type Scorer = (ctx: WinContext) => number;

export interface Config {
  level: Level;
  minFan?: number;       // default 0; traditional MCR uses 8
  scorer?: Scorer;       // required when minFan > 0
  random?: () => number; // inject a seeded generator for replayable games
}

/** `use` = the tiles taken from the hand (the claimed tile is not included). */
export type Claim = { type: 'chow' | 'pung' | 'kong'; use: Tile[] };

const ORPHANS = [0, 8, 9, 17, 18, 26, 27, 28, 29, 30, 31, 32, 33];

function counts(tiles: Tile[]): number[] {
  const c = new Array<number>(34).fill(0);
  for (const t of tiles) c[t]++;
  return c;
}

function without(hand: Tile[], remove: Tile[]): Tile[] {
  const out = [...hand];
  for (const t of remove) {
    const i = out.indexOf(t);
    if (i < 0) throw new Error(`tile ${t} is not in hand`);
    out.splice(i, 1);
  }
  return out;
}

function standardShanten(c: number[], melds: number): number {
  let best = 8;
  const walk = (i: number, sets: number, partial: number, pair: number) => {
    while (i < 34 && c[i] === 0) i++;
    if (i === 34) {
      const m = sets + melds;
      best = Math.min(best, 8 - 2 * m - Math.min(partial, 4 - m) - pair);
      return;
    }
    const suited = i < 27;
    const r = i % 9;
    const take = (ts: number[], s: number, p: number, h: number) => {
      if (ts.some((t, k) => c[t] < ts.filter((x, j) => x === t && j <= k).length)) return;
      for (const t of ts) c[t]--;
      walk(i, sets + s, partial + p, pair + h);
      for (const t of ts) c[t]++;
    };
    take([i, i, i], 1, 0, 0);
    if (suited && r <= 6) take([i, i + 1, i + 2], 1, 0, 0);
    if (!pair) take([i, i], 0, 0, 1);
    take([i, i], 0, 1, 0);
    if (suited && r <= 7) take([i, i + 1], 0, 1, 0);
    if (suited && r <= 6) take([i, i + 2], 0, 1, 0);
    walk(i + 1, sets, partial, pair); // leave the rest of this tile unused
  };
  walk(0, 0, 0, 0);
  return best;
}

const KNITTED_PERMS = [
  [0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0],
];

function knittedNeed(p: number[]): Tile[] {
  const need: Tile[] = [];
  for (let i = 0; i < 3; i++) {
    const base = p[i] * 9;
    for (let r = 0; r < 9; r += 3) need.push(base + r + i);
  }
  return need;
}

function maxMeldPair(tiles: Tile[]): number {
  const c = counts(tiles);
  const meldTiles = (): number => {
    for (let t = 0; t < 34; t++) {
      if (c[t] >= 3) return 3;
      if (t < 27 && t % 9 <= 6 && c[t] > 0 && c[t + 1] > 0 && c[t + 2] > 0) return 3;
    }
    for (let t = 0; t < 34; t++) {
      if (c[t] >= 2) return 2;
      if (t < 27 && t % 9 <= 7 && c[t] > 0 && c[t + 1] > 0) return 2;
      if (t < 27 && t % 9 <= 6 && c[t] > 0 && c[t + 2] > 0) return 2;
    }
    return 0;
  };
  let best = meldTiles();
  for (let p = 0; p < 34; p++) {
    if (c[p] === 0) continue;
    const use = Math.min(2, c[p]);
    c[p] -= use;
    best = Math.max(best, use + meldTiles());
    c[p] += use;
  }
  return best;
}

function maxPair(tiles: Tile[]): number {
  const c = counts(tiles);
  for (let t = 0; t < 34; t++) if (c[t] >= 2) return 2;
  return tiles.length > 0 ? 1 : 0;
}

function knittedStraightShanten(c: number[], melds: number): number {
  if (melds > 1) return Infinity;
  let best = Infinity;
  for (const p of KNITTED_PERMS) {
    const need = knittedNeed(p);
    const rest = c.slice();
    let k = 0;
    for (const t of need) {
      if (rest[t] > 0) {
        rest[t]--;
        k++;
      }
    }
    const restTiles: Tile[] = [];
    for (let t = 0; t < 34; t++) for (let i = 0; i < rest[t]; i++) restTiles.push(t);
    const matched = melds === 0 ? maxMeldPair(restTiles) : maxPair(restTiles);
    best = Math.min(best, 13 - 3 * melds - (k + matched));
  }
  return best;
}

function knittedHonorsShanten(c: number[]): number {
  let best = Infinity;
  for (const p of KNITTED_PERMS) {
    const need = new Set<Tile>([...knittedNeed(p), 27, 28, 29, 30, 31, 32, 33]);
    let matched = 0;
    for (let t = 0; t < 34; t++) if (c[t] > 0 && need.has(t)) matched++;
    best = Math.min(best, 13 - matched);
  }
  return best;
}

const shantenCache = new Map<string, number>();
const SHANTEN_CACHE_MAX = 200000;

/** -1 = complete, 0 = waiting. */
export function shanten(hand: Tile[], melds = 0): number {
  const c = counts(hand);
  const key = `${melds}|${c.join(',')}`;
  const cached = shantenCache.get(key);
  if (cached !== undefined) return cached;
  let best = standardShanten(c, melds);
  if (melds === 0) {
    // MCR lets four identical tiles count as two pairs.
    const pairs = c.reduce((n, x) => n + Math.floor(x / 2), 0);
    best = Math.min(best, 6 - pairs);
    const kinds = ORPHANS.filter(t => c[t] > 0).length;
    const hasPair = ORPHANS.some(t => c[t] > 1) ? 1 : 0;
    best = Math.min(best, 13 - kinds - hasPair);
    best = Math.min(best, knittedHonorsShanten(c));
  }
  best = Math.min(best, knittedStraightShanten(c, melds));
  if (shantenCache.size >= SHANTEN_CACHE_MAX) shantenCache.clear();
  shantenCache.set(key, best);
  return best;
}

export class Bot {
  private readonly level: Level;
  private readonly minFan: number;
  private readonly scorer?: Scorer;
  private readonly random: () => number;

  constructor(cfg: Config) {
    this.level = cfg.level;
    this.minFan = cfg.minFan ?? 0;
    this.scorer = cfg.scorer;
    this.random = cfg.random ?? Math.random;
    if (this.minFan > 0 && !this.scorer) throw new Error('scorer is required when minFan > 0');
  }

  private fan(view: View, concealed: Tile[], melds: Meld[], winTile: Tile, selfDraw: boolean): number {
    return this.scorer ? this.scorer({ concealed, melds, winTile, selfDraw, view }) : 0;
  }

  shouldWin(view: View, winTile: Tile, selfDraw: boolean): boolean {
    const concealed = selfDraw ? view.hand : [...view.hand, winTile];
    if (shanten(concealed, view.melds.length) !== -1) return false;
    return this.fan(view, concealed, view.melds, winTile, selfDraw) >= this.minFan;
  }

  private remaining(view: View): number[] {
    const known = counts([
      ...view.hand,
      ...view.seen,
      ...view.melds.filter(m => m.concealed).flatMap(m => m.tiles),
    ]);
    return known.map(n => Math.max(0, 4 - n));
  }

  /** Live tiles that improve the hand. When waiting, only wins that reach minFan count. */
  private ukeire(view: View, hand: Tile[], melds: Meld[]) {
    const left = this.remaining(view);
    const now = shanten(hand, melds.length);
    const own = counts(hand);
    let live = 0;
    let value = 0;
    for (let t = 0; t < 34; t++) {
      if (!left[t] || own[t] >= 4) continue;
      const next = [...hand, t];
      if (shanten(next, melds.length) >= now) continue;
      if (now === 0) {
        const fan = this.fan(view, next, melds, t, false);
        if (fan < this.minFan) continue;
        value += left[t] * fan;
      }
      live += left[t];
    }
    return { live, value };
  }

  chooseDiscard(view: View): Tile {
    return this.bestDiscard(view, view.hand, view.melds).tile;
  }

  private bestDiscard(view: View, hand: Tile[], melds: Meld[]) {
    const left = this.remaining(view);
    const options = [...new Set(hand)].map(tile => {
      const rest = without(hand, [tile]);
      return { tile, rest, shanten: shanten(rest, melds.length) };
    });
    if (options.length === 0) return { tile: 0, rest: hand, shanten: 0 };
    const min = Math.min(...options.map(o => o.shanten));
    let best = options.filter(o => o.shanten === min);
    if (this.minFan > 0) {
      const live = best.filter(o => o.shanten !== 0 || this.ukeire(view, o.rest, melds).live > 0);
      if (live.length > 0) best = live;
    }

    // Easy: keeps progress, but picks loosely among the progress-keeping tiles.
    if (this.level === 'easy') return best[Math.floor(this.random() * best.length)];

    const scored = best.map(o => {
      const u = this.ukeire(view, o.rest, melds);
      let score = u.live * 100 + left[o.tile] * -1; // tie: throw the tile with fewer live copies
      if (this.level === 'hard') {
        // Placeholder weights: tune them with simulations.
        score += u.value * 10;
        // Far from winning: lean toward tiles already visible (rough safety).
        if (min >= 2) score += view.seen.filter(t => t === o.tile).length * 150;
      }
      if (this.minFan > 0 && min >= 1) {
        // Keep one suit or honors together: half/full flush routes reach minFan.
        const groups = [0, 0, 0, 0];
        for (const t of o.rest) groups[t < 9 ? 0 : t < 18 ? 1 : t < 27 ? 2 : 3]++;
        score += Math.max(...groups) * (this.level === 'hard' ? 12 : 4);
      }
      return { ...o, score };
    });
    if (scored.length === 0) return best[0];
    return scored.reduce((a, b) => (b.score > a.score ? b : a));
  }

  /** Returns the claim to make, or null to pass. Check shouldWin() first. */
  chooseClaim(view: View, tile: Tile, claims: Claim[]): Claim | null {
    const before = shanten(view.hand, view.melds.length);
    const beforeLive = this.level === 'hard' ? this.ukeire(view, view.hand, view.melds).live : 0;
    let choice: Claim | null = null;
    let choiceScore = -Infinity;

    for (const claim of claims) {
      const hand = without(view.hand, claim.use);
      const melds: Meld[] = [...view.melds, { type: claim.type, tiles: [...claim.use, tile] }];
      const after: View = { ...view, hand, melds, seen: [...view.seen, ...claim.use] };
      // A kong draws a replacement; chow and pung must discard.
      const rest = claim.type === 'kong' ? hand : this.bestDiscard(after, hand, melds).rest;
      const s = shanten(rest, melds.length);
      const live = this.level === 'hard' ? this.ukeire(after, rest, melds).live : 0;

      const accept =
        claim.type === 'kong'
          ? this.level === 'hard' ? s < before || (s === before && live >= beforeLive) : s <= before
          : this.level === 'easy' ? s <= before
          : this.level === 'medium' ? s < before
          : s < before || (s === before && live > beforeLive);
      // Never claim into a waiting hand that cannot reach minFan.
      if (!accept || (s === 0 && this.minFan > 0 && this.ukeire(after, rest, melds).live === 0)) continue;

      const score = -s * 1000 + live;
      if (score > choiceScore) [choice, choiceScore] = [claim, score];
    }
    return choice;
  }

  /** Concealed or added kong on your own turn. */
  shouldSelfKong(view: View, tile: Tile): boolean {
    const added = view.melds.some(m => m.type === 'pung' && m.tiles[0] === tile);
    const used = added ? 1 : 4;
    if (view.hand.filter(t => t === tile).length < used) return false;
    const before = shanten(this.bestDiscard(view, view.hand, view.melds).rest, view.melds.length);
    const rest = without(view.hand, new Array<Tile>(used).fill(tile));
    return shanten(rest, view.melds.length + (added ? 0 : 1)) <= before;
  }
}