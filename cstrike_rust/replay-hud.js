// Timeline state is a function of recorded messages, independent of seek direction.
const blank = () => ({
  teams: {},
  scores: {},
  stats: {},
  health: {},
  accounts: {},
  fov: {},
  attrs: {},
  roundEnd: null,
});
const clone = (s) => ({
  teams: { ...s.teams },
  scores: { ...s.scores },
  stats: { ...s.stats },
  health: { ...s.health },
  accounts: { ...s.accounts },
  fov: { ...s.fov },
  attrs: { ...s.attrs },
  roundEnd: s.roundEnd,
});
const byTime = (a, b) => a.time - b.time;
function upper(events, t) {
  let lo = 0,
    hi = events.length;
  while (lo < hi) {
    const mid = (lo + hi) >>> 1;
    if (events[mid].time <= t) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}
function apply(s, e) {
  if (e.kind === "team") s.teams[e.slot] = e.team;
  else if (e.kind === "score") s.scores[e.team] = e.score;
  else if (e.kind === "playerScore") s.stats[e.slot] = e;
  else if (e.kind === "health" || e.kind === "fov") {
    const m = e.kind === "health" ? s.health : s.fov,
      value = e[e.kind];
    if (e.slot === 0) for (let i = 1; i <= 32; i++) m[i] = value;
    else m[e.slot] = value;
  } else if (e.kind === "account") s.accounts[e.slot] = e.money;
  else if (e.kind === "attributes") s.attrs[e.slot] = e.flags;
  else if (e.kind === "roundTime" && e.seconds >= 0)
    s.roundEnd = e.time + e.seconds;
}
export class HudTimeline {
  constructor(events = []) {
    this.events = events.filter((e) => e.kind !== "death").sort(byTime);
    this.deaths = events.filter((e) => e.kind === "death").sort(byTime);
    this.checkpoints = [blank()];
    this.block = 256;
    // Small bounded checkpoints avoid re-scanning the full recording on rewind.
    let s = blank();
    for (let i = 0; i < this.events.length; i++) {
      apply(s, this.events[i]);
      if ((i + 1) % this.block === 0) this.checkpoints.push(clone(s));
    }
    this.state = blank();
    this.index = 0;
    this.rounds = [];
    const last = {},
      lastOutcome = {};
    for (const e of this.events) {
      if (e.kind === "roundOutcome" && e.result !== "RESTART") {
        if (
          lastOutcome[e.result] === undefined ||
          e.time - lastOutcome[e.result] >= 2
        )
          this.rounds.push({
            time: e.time,
            result: e.result,
            source: "message",
          });
        lastOutcome[e.result] = e.time;
      } else if (e.kind === "score") {
        if (
          last[e.team] !== undefined &&
          e.score === last[e.team] + 1 &&
          ["TERRORIST", "CT"].includes(e.team)
        )
          this.rounds.push({
            time: e.time,
            result: e.team,
            source: "team score",
          });
        last[e.team] = e.score;
      }
    }
    // Merge duplicate message/score reports within two seconds; retain actual
    // recorded outcome time rather than inventing a round start.
    this.rounds.sort(byTime);
    this.rounds = this.rounds.filter(
      (r, i, a) =>
        !a
          .slice(Math.max(0, i - 3), i)
          .some((p) => p.result === r.result && r.time - p.time < 2),
    );
  }
  at(now) {
    const target = upper(this.events, now);
    if (target < this.index || target - this.index > this.block) {
      const block = Math.floor(target / this.block);
      this.index = block * this.block;
      this.state = clone(this.checkpoints[block]);
    }
    while (this.index < target) apply(this.state, this.events[this.index++]);
    const d = upper(this.deaths, now);
    return {
      ...this.state,
      deaths: this.deaths
        .slice(Math.max(0, d - 4), d)
        .filter((e) => now - e.time < 6),
    };
  }
}
export function eventIndex(events = []) {
  const m = new Map();
  for (const e of events) {
    if (!m.has(e.slot)) m.set(e.slot, []);
    m.get(e.slot).push(e);
  }
  for (const list of m.values()) list.sort(byTime);
  return m;
}
export function latestEvent(index, slot, t) {
  const list = index.get(slot) || [],
    i = upper(list, t);
  return i > 0 ? list[i - 1] : null;
}
const IDs = {
  p228: 1,
  scout: 3,
  hegrenade: 4,
  xm1014: 5,
  c4: 6,
  mac10: 7,
  aug: 8,
  smokegrenade: 9,
  elite: 10,
  fiveseven: 11,
  ump45: 12,
  sg550: 13,
  galil: 14,
  famas: 15,
  usp: 16,
  glock18: 17,
  awp: 18,
  mp5: 19,
  m249: 20,
  m3: 21,
  m4a1: 22,
  tmp: 23,
  g3sg1: 24,
  flashbang: 25,
  deagle: 26,
  sg552: 27,
  ak47: 28,
  knife: 29,
  p90: 30,
};
const GAP = [
  4, 8, 4, 5, 8, 9, 6, 9, 3, 8, 4, 8, 6, 5, 4, 4, 8, 8, 8, 6, 6, 8, 4, 7, 6, 8,
  8, 5, 4, 7, 7,
];
const DELTA = [
  3, 3, 3, 3, 3, 4, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 2, 3, 6, 3, 3, 4, 3,
  3, 3, 4, 3, 3,
];
// The classic spectator view: native crosshair shape and zoom cutoff, excluding
// unknown client-only flags and RNG. No made-up clip or armour on HLTV.
export function drawClassicAim(
  canvas,
  player,
  viewSize,
  now,
  eventList = [],
  clean = false,
) {
  if (canvas.width !== viewSize.width) canvas.width = viewSize.width;
  if (canvas.height !== viewSize.height) canvas.height = viewSize.height;
  const c = canvas.getContext("2d"),
    w = canvas.width,
    h = canvas.height;
  c.clearRect(0, 0, w, h);
  canvas.dataset.aim = "none";
  if (
    clean ||
    !player ||
    player.solid === 0 ||
    (typeof player.health === "number" && player.health === 0)
  )
    return;
  const fov = player.fov ?? 90,
    cx = Math.floor(w / 2),
    cy = Math.floor(h / 2);
  if (fov <= 44) {
    // Native scope_arc asset is absent from the stock catalog. Approximate the
    // original arc by a circular cutout, keeping native cross/opening geometry.
    c.fillStyle = "black";
    c.beginPath();
    c.rect(0, 0, w, h);
    c.arc(cx, cy, (h * 7) / 16, 0, Math.PI * 2);
    c.fill("evenodd");
    const open = Math.floor((10 * h) / 480);
    c.fillRect(cx, 0, 1, cy - open);
    c.fillRect(cx, cy + open, 1, h - cy - open);
    c.fillRect(0, cy + 1, cx - open, 1);
    c.fillRect(cx + open, cy + 1, w - cx - open, 1);
    canvas.dataset.aim = "scope";
    return;
  }
  const short = player.weapon?.replace(/^models\/p_/, "").replace(/\.mdl$/, ""),
    id = IDs[short];
  if (!id || fov <= 54 || [3, 13, 18, 24].includes(id)) {
    canvas.dataset.aim = "none";
    return;
  }
  let gap = GAP[id],
    dist = gap;
  const vel = player.velocity;
  // Only movement conditions observable in the demo; don't infer airborne flags.
  if ([1, 11, 26, 16, 17].includes(id) && player.hull === 1)
    gap = Math.trunc(gap * 0.5);
  else if (
    vel &&
    [8, 14, 15, 20, 22, 27, 28, 30].includes(id) &&
    Math.hypot(vel[0], vel[1]) > (id === 30 ? 170 : 140)
  )
    gap = Math.trunc(gap * 1.5);
  dist = gap;
  let shots = 0,
    latest = upper(eventList, now);
  // Deterministic approximation of the native recoil decay at 60 Hz. Only
  // actual recorded shots of the currently held weapon contribute.
  for (let i = latest - 1; i >= 0 && now - eventList[i].time < 0.8; i--) {
    const e = eventList[i];
    if (e.weapon === short && e.sound) {
      dist += DELTA[id] * Math.exp(-5 * (now - e.time));
      shots++;
    }
  }
  dist = Math.min(15, Math.max(gap, dist));
  let len = Math.floor((dist - gap) * 0.5) + 5;
  const base = w <= 640 ? 1024 : w <= 1023 ? 800 : 640;
  dist = Math.max(1, Math.floor((dist * w) / base));
  len = Math.max(2, Math.floor((len * w) / base));
  c.fillStyle =
    "rgba(50,250,50," + Math.min(1, Math.max(0.47, 1 - shots * 0.07)) + ")";
  c.fillRect(cx - dist - len + 1, cy, len, 1);
  c.fillRect(cx + dist, cy, len, 1);
  c.fillRect(cx, cy - dist - len + 1, 1, len);
  c.fillRect(cx, cy + dist, 1, len);
  canvas.dataset.aim = "crosshair";
}
