// Deterministic world generation: seeded terrain heightfield, gate courses,
// lighthouse towns, boats, balloons, birds and landing strips. The same seed
// always builds the same world, so a route is identical for every pilot.

export function hashSeed(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

export function makeRng(seed) {
  let state = (seed >>> 0) || 1;
  return function rng() {
    state ^= state << 13; state ^= state >>> 17; state ^= state << 5;
    return ((state >>> 0) % 100000) / 100000;
  };
}

function smoothNoise(x, y, seed) {
  const xi = Math.floor(x), yi = Math.floor(y);
  const xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const corner = (a, b) => {
    let h = seed ^ Math.imul(a, 374761393) ^ Math.imul(b, 668265263);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
  };
  const top = corner(xi, yi) + (corner(xi + 1, yi) - corner(xi, yi)) * u;
  const bottom = corner(xi, yi + 1) + (corner(xi + 1, yi + 1) - corner(xi, yi + 1)) * u;
  return top + (bottom - top) * v;
}

// Height in metres. Water sits at 0; islands and fjord walls rise above it.
// A winding channel is carved so every biome reads as coast, not random hills.
export function terrainHeight(x, y, seed) {
  const channel = Math.sin(y * 0.0016 + seed * 0.00001) * 900 + Math.sin(y * 0.00041) * 1600;
  const distChannel = Math.abs(x - channel);
  const coast = Math.min(1, Math.max(0, (distChannel - 950) / 2400));
  let h = 0;
  h += smoothNoise(x * 0.00045, y * 0.00045, seed) * 620;
  h += smoothNoise(x * 0.0016, y * 0.0016, seed + 7) * 240;
  h += smoothNoise(x * 0.006, y * 0.006, seed + 13) * 55;
  h = h * coast * coast - 42 * (1 - coast);
  // Offshore island chains away from the channel.
  const island = smoothNoise(x * 0.0009 + 40, y * 0.0009 - 25, seed + 29);
  if (island > 0.72) h += (island - 0.72) * 900 * coast;
  return h;
}

export function isWater(x, y, seed) { return terrainHeight(x, y, seed) <= 2; }

export function buildCourse(route, mode) {
  const seed = hashSeed(route.id + ':' + mode.id);
  const rng = makeRng(seed);
  const gates = [];
  let heading = -0.12 + rng() * 0.24;
  let x = 0, y = 0;
  const count = mode.id === 'rings' ? 60 : route.legs;
  for (let i = 0; i < count; i++) {
    const step = 1500 + rng() * 900;
    heading += (rng() - 0.5) * 0.55;
    heading = Math.max(-1.15, Math.min(1.15, heading));
    x += Math.sin(heading) * step;
    y += Math.cos(heading) * step;
    const ground = Math.max(0, terrainHeight(x, y, seed));
    gates.push({
      index: i, x, y, heading,
      altitude: ground + 260 + rng() * 520,
      radius: mode.id === 'rescue' ? 130 : 95 + rng() * 45,
      kind: i === count - 1 ? 'finish' : (i % 9 === 8 ? 'bonus' : 'gate'),
      passed: false, split: null,
    });
  }
  return { seed, gates, start: { x: 0, y: -2600, heading: 0, altitude: 620 } };
}

export function buildScenery(route, course) {
  const rng = makeRng(course.seed + 101);
  const items = [];
  const span = course.gates.length ? course.gates[course.gates.length - 1].y + 6000 : 60000;
  const kinds = ['lighthouse', 'town', 'boat', 'balloon', 'pine', 'rock', 'buoy', 'windmill'];
  for (let i = 0; i < 900; i++) {
    const y = -3000 + rng() * span;
    const channel = Math.sin(y * 0.0016 + course.seed * 0.00001) * 900 + Math.sin(y * 0.00041) * 1600;
    const side = rng() < 0.5 ? -1 : 1;
    const x = channel + side * (350 + rng() * 5200);
    const ground = terrainHeight(x, y, course.seed);
    let kind = kinds[Math.floor(rng() * kinds.length)];
    if (ground <= 2 && !['boat', 'buoy', 'balloon'].includes(kind)) kind = rng() < 0.6 ? 'boat' : 'buoy';
    if (ground > 40 && ['boat', 'buoy'].includes(kind)) kind = rng() < 0.7 ? 'pine' : 'town';
    items.push({
      kind, x, y, ground: Math.max(0, ground),
      size: 0.7 + rng() * 1.1, phase: rng() * Math.PI * 2,
      hue: Math.floor(rng() * 360),
      altitude: kind === 'balloon' ? 420 + rng() * 700 : Math.max(0, ground),
    });
  }
  // A landmark beside every gate, so no stretch of route ever looks empty:
  // lighthouses and towns on the shore, boats and balloons over the water.
  const gateKinds = ['lighthouse', 'balloon', 'town', 'boat', 'windmill', 'buoy'];
  course.gates.forEach((gate, i) => {
    const side = i % 2 === 0 ? -1 : 1;
    const kind = gateKinds[i % gateKinds.length];
    const x = gate.x + Math.cos(gate.heading) * side * (650 + (i % 5) * 160);
    const y = gate.y - Math.sin(gate.heading) * side * (650 + (i % 5) * 160);
    const ground = Math.max(0, terrainHeight(x, y, course.seed));
    items.push({
      kind, x, y, ground, size: 1.25 + (i % 3) * 0.22, phase: i * 0.9,
      hue: (i * 47) % 360,
      altitude: kind === 'balloon' ? gate.altitude + 160 : ground,
    });
  });
  // Guaranteed landmarks near the start so the first view is never empty.
  items.push({ kind: 'lighthouse', x: -780, y: 900, ground: 60, size: 1.5, phase: 0, hue: 8, altitude: 60 });
  items.push({ kind: 'town', x: 1050, y: 1500, ground: 45, size: 1.4, phase: 1, hue: 35, altitude: 45 });
  items.push({ kind: 'balloon', x: 620, y: 2600, ground: 0, size: 1.2, phase: 2, hue: 320, altitude: 780 });
  items.push({ kind: 'boat', x: -420, y: 1900, ground: 0, size: 1.1, phase: 3, hue: 200, altitude: 0 });
  return items;
}

export function buildStrip(course) {
  const last = course.gates[course.gates.length - 1];
  return {
    x: last.x, y: last.y + 2400, heading: last.heading,
    length: 1800, width: 190, water: true,
    name: 'Lighthouse water strip',
  };
}

export function buildBirdFlocks(course) {
  const rng = makeRng(course.seed + 777);
  const flocks = [];
  for (let i = 0; i < 26; i++) {
    flocks.push({
      x: (rng() - 0.5) * 9000, y: rng() * 70000,
      altitude: 380 + rng() * 650, phase: rng() * Math.PI * 2,
      count: 5 + Math.floor(rng() * 8), drift: 18 + rng() * 30,
    });
  }
  return flocks;
}

export function buildThermals(course) {
  const rng = makeRng(course.seed + 4242);
  const thermals = [];
  for (let i = 0; i < 34; i++) {
    thermals.push({
      x: (rng() - 0.5) * 11000, y: rng() * 75000,
      radius: 420 + rng() * 520, lift: 2.2 + rng() * 4.5,
    });
  }
  return thermals;
}

export function nearestGate(course, index) {
  return course.gates[Math.min(index, course.gates.length - 1)] || null;
}

export function courseLength(course) {
  let total = 0, px = course.start.x, py = course.start.y;
  for (const g of course.gates) { total += Math.hypot(g.x - px, g.y - py); px = g.x; py = g.y; }
  return total;
}
