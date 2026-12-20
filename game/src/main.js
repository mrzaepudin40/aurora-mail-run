// Aurora Mail Run — game orchestration: state machine, input (keyboard +
// mouse), mission logic, scoring, rival regatta board and screenshot poses.
// The world, physics, rendering, menus and sound live in their own modules.

import { AIRCRAFT, ROUTES, MODES, WEATHER, RIVALS, CARGO, BIOMES, aircraftById, routeById, modeById } from './data.js';
import { buildCourse, buildScenery, buildStrip, buildBirdFlocks, buildThermals, terrainHeight, courseLength } from './world.js';
import { createPlane, stepPlane, gatePassed, landingScore, dropAccuracy, rivalProgress, clamp, wrapAngle } from './physics.js';
import { Renderer } from './render.js';
import { Menus } from './menus.js';
import { SoundDeck } from './audio.js';

const canvas = document.getElementById('game');
const renderer = new Renderer(canvas);
const menus = new Menus();
const sound = new SoundDeck();
renderer.resize();
window.addEventListener('resize', () => renderer.resize());

const params = new URLSearchParams(location.search);

const state = {
  screen: 'title',
  aircraft: AIRCRAFT[0],
  route: ROUTES[0],
  mode: MODES[0],
  weather: WEATHER[1],
  liveryIndex: 0,
  camera: 'chase',
  time: 0,
  elapsed: 0,
  score: 0,
  gateIndex: 0,
  message: '',
  messageUntil: 0,
  flash: 0,
  terrainWarning: false,
  muted: false,
  hideHud: true,
  windLabel: 'NW 8 kt',
  results: null,
  combo: 1,
  splits: [],
  crates: [],
  finished: false,
  crashTimer: 0,
};

let course = null;
let scenery = [];
let strip = null;
let flocks = [];
let thermals = [];
let plane = null;
let prevPlane = null;
let courseMetres = 1;

const keys = new Set();
let mouseSteer = { x: 0, y: 0, active: false, until: 0 };

function say(text, seconds = 2.6) {
  state.message = text;
  state.messageUntil = state.time + seconds;
}

function weatherForMode() {
  if (state.mode.id === 'storm') return WEATHER[3];
  if (state.mode.id === 'nightpost') return WEATHER[4];
  if (state.mode.id === 'airshow' || state.mode.id === 'formation') return WEATHER[0];
  if (state.route.biome === 'aurora') return WEATHER[4];
  if (state.route.wind > 0.75) return WEATHER[2];
  if (state.route.wind > 0.4) return WEATHER[1];
  return WEATHER[0];
}

function setupFlight() {
  course = buildCourse(state.route, state.mode);
  scenery = buildScenery(state.route, course);
  strip = buildStrip(course);
  flocks = buildBirdFlocks(course);
  thermals = buildThermals(course);
  courseMetres = courseLength(course);
  plane = createPlane(state.aircraft, course.start);
  prevPlane = { ...plane };
  state.weather = weatherForMode();
  state.elapsed = 0;
  state.score = 0;
  state.gateIndex = 0;
  state.splits = [];
  state.crates = [];
  state.finished = false;
  state.combo = 1;
  state.crashTimer = 0;
  state.results = null;
  const windDeg = Math.round((state.route.wind * 140 + 40) % 360);
  state.windLabel = `${['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'][Math.round(windDeg / 45) % 8]} ${Math.round(4 + state.route.wind * 22)} kt`;
}

function viewState() {
  return {
    plane, aircraft: state.aircraft, route: state.route, mode: state.mode,
    biome: BIOMES[state.route.biome], course, scenery, strip, flocks, thermals,
    gateIndex: state.gateIndex, camera: state.camera, time: state.time,
    weather: state.weather, score: state.score, elapsed: state.elapsed,
    message: state.message, messageUntil: state.messageUntil,
    flash: state.flash, terrainWarning: state.terrainWarning,
    windLabel: state.windLabel, hideHud: state.hideHud, combo: state.combo,
  };
}

function startFlight() {
  setupFlight();
  state.screen = 'flying';
  state.hideHud = false;
  sound.ensure();
  say(`✉ ${state.route.name} — deliver the ${CARGO[Math.floor(Math.random() * CARGO.length)]}!`, 3.4);
}

function toTitle() {
  setupFlight();
  state.screen = 'title';
  state.hideHud = true;
  state.camera = 'chase';
}

function finishFlight(landing) {
  if (state.finished) return;
  state.finished = true;
  const gates = state.course ? state.gateIndex : state.gateIndex;
  const total = course.gates.length;
  const timeBonus = Math.max(0, Math.round(2400 - state.elapsed * 4));
  const hullBonus = Math.round(plane.hull * 6);
  const landingPoints = landing ? landing.score : 0;
  state.score += timeBonus + hullBonus + landingPoints;
  const ratio = total ? gates / total : 0;
  const stars = ratio >= 0.98 && (!landing || landing.score > 600) ? 3 : ratio >= 0.7 ? 2 : 1;
  const rivals = RIVALS.map((r) => ({
    name: `${r.name} (${r.call})`,
    score: Math.round(courseMetres * 0.028 * r.skill + r.skill * 2600),
    you: false,
  }));
  rivals.push({ name: 'YOU — lighthouse mail pilot', score: state.score, you: true });
  rivals.sort((a, b) => b.score - a.score);
  const place = rivals.findIndex((r) => r.you) + 1;
  state.results = {
    title: plane.crashed ? '💦 SPLASHDOWN!' : '✉ DELIVERY COMPLETE!',
    subtitle: `${state.route.name} · ${state.mode.name} · ${state.aircraft.name}`,
    score: state.score,
    stars,
    lines: [
      `Gates threaded: ${gates} / ${total}   ·   Time ${Math.floor(state.elapsed / 60)}:${String(Math.floor(state.elapsed % 60)).padStart(2, '0')}`,
      landing ? `Landing: ${landing.grade} (${landing.score} pts, sink ${landing.sink} m/s, ${landing.alignDeg}° off line)` : 'Landing: not attempted',
      `Time bonus ${timeBonus} · Hull bonus ${hullBonus} · Regatta place #${place} of ${rivals.length}`,
      plane.crashed ? 'The mail is wet, but the lighthouse keeper still waves. Fly again!' : 'The lighthouse keeper signs for the mail with a grin. ✉',
    ],
    rivals: rivals.slice(0, 5),
  };
  state.screen = 'results';
  state.hideHud = true;
  if (!plane.crashed) sound.fanfare();
  try {
    const key = `aurora-best-${state.route.id}-${state.mode.id}`;
    const best = Number(localStorage.getItem(key) || 0);
    if (state.score > best) localStorage.setItem(key, String(state.score));
  } catch { /* private mode: best scores are optional */ }
}

function dropCargo() {
  if (state.screen !== 'flying' || plane.cargo <= 0) return;
  plane.cargo -= 1;
  sound.dropWhistle();
  const gate = course.gates[state.gateIndex];
  if (gate && state.mode.id === 'rescue') {
    const result = dropAccuracy(plane, gate);
    if (result.bullseye) {
      state.score += 900; state.flash = 1; sound.gateChime(true);
      say('🎯 BULLSEYE DROP! +900', 3);
      advanceGate(gate, true);
      return;
    }
    if (result.hit) {
      state.score += 550; state.flash = 0.7; sound.gateChime(false);
      say('✚ Supplies delivered! +550', 3);
      advanceGate(gate, false);
      return;
    }
    say(`Crate splashed ${Math.round(result.distance)} m from the ring`, 2.6);
  } else {
    say('✉ Mail crate away!', 1.8);
    state.score += 25;
  }
  state.crates.push({ x: plane.x, y: plane.y, altitude: plane.altitude, vx: Math.sin(plane.heading) * plane.speed, vy: Math.cos(plane.heading) * plane.speed, vz: 0 });
}

function advanceGate(gate, centre) {
  gate.passed = true;
  gate.split = state.elapsed;
  state.splits.push(state.elapsed);
  state.gateIndex += 1;
  if (state.gateIndex >= course.gates.length) {
    say('🏁 Final gate! Land on the ⚓ water strip ahead', 4.5);
    state.score += 600;
  }
}

function updateFlying(dt) {
  state.elapsed += dt;
  prevPlane = { x: plane.x, y: plane.y, altitude: plane.altitude };
  let pitch = 0, roll = 0, throttleDelta = 0;
  if (keys.has('KeyW') || keys.has('ArrowUp')) pitch -= 1;
  if (keys.has('KeyS') || keys.has('ArrowDown')) pitch += 1;
  if (keys.has('KeyA') || keys.has('ArrowLeft')) roll -= 1;
  if (keys.has('KeyD') || keys.has('ArrowRight')) roll += 1;
  if (keys.has('ShiftLeft') || keys.has('ShiftRight')) throttleDelta += 1;
  if (keys.has('ControlLeft') || keys.has('ControlRight')) throttleDelta -= 1;
  if (mouseSteer.active && state.time < mouseSteer.until) {
    roll += mouseSteer.x;
    pitch += mouseSteer.y;
  }
  const ground = Math.max(0, terrainHeight(plane.x, plane.y, course.seed));
  const aheadX = plane.x + Math.sin(plane.heading) * 900;
  const aheadY = plane.y + Math.cos(plane.heading) * 900;
  const groundAhead = Math.max(0, terrainHeight(aheadX, aheadY, course.seed));
  state.terrainWarning = plane.altitude < groundAhead + 130 && plane.vertical < 6;
  let thermalLift = 0;
  for (const t of thermals) {
    if (Math.hypot(plane.x - t.x, plane.y - t.y) < t.radius) thermalLift = Math.max(thermalLift, t.lift);
  }
  const windSpeed = state.route.wind * 9;
  stepPlane(plane, state.aircraft, { pitch: clamp(pitch, -1, 1), roll: clamp(roll, -1, 1), throttleDelta, brake: keys.has('KeyB') }, {
    time: state.time,
    gust: state.weather.gust * (0.4 + state.route.wind),
    thermalLift,
    groundHeight: ground,
    waterBelow: ground <= 2,
    windX: Math.sin(state.route.wind * 5) * windSpeed,
    windY: Math.cos(state.route.wind * 5) * windSpeed * 0.4,
  }, dt);
  if (plane.stalled && Math.floor(state.time * 2) % 2 === 0) sound.warning();

  // Falling crates.
  for (const crate of state.crates) {
    crate.vz -= 9.8 * dt;
    crate.altitude += crate.vz * dt;
    crate.x += crate.vx * dt; crate.y += crate.vy * dt;
    crate.vx *= 0.995; crate.vy *= 0.995;
  }
  state.crates = state.crates.filter((c) => c.altitude > 0);

  // Gate logic.
  const gate = course.gates[state.gateIndex];
  if (gate && state.mode.id !== 'free') {
    const check = gatePassed(plane, gate, prevPlane);
    if (check.passed) {
      state.combo = check.centre ? Math.min(8, state.combo + 1) : Math.max(1, state.combo);
      const points = (check.centre ? 420 : 260) * state.combo;
      state.score += points + (gate.kind === 'bonus' ? 240 : 0);
      state.flash = check.centre ? 1 : 0.55;
      sound.gateChime(check.centre);
      say(check.centre ? `◎ CENTRE ×${state.combo}! Gate ${gate.index + 1} +${points}` : `◎ Gate ${gate.index + 1} clear +${points}`, 2.2);
      advanceGate(gate, check.centre);
    }
  }

  // Landing / finish.
  if (state.gateIndex >= course.gates.length && state.mode.id !== 'free') {
    const distStrip = Math.hypot(plane.x - strip.x, plane.y - strip.y);
    if (plane.onWater && distStrip < 1500 && plane.speed < 16) {
      const landing = landingScore(plane, strip);
      sound.splash();
      finishFlight(landing);
      return;
    }
  }
  if (state.mode.id === 'landing' && plane.onWater && plane.speed < 12 && state.elapsed > 8) {
    finishFlight(landingScore(plane, strip));
    return;
  }
  if (plane.crashed) {
    state.crashTimer += dt;
    if (state.crashTimer > 1.4) finishFlight(null);
  }
  sound.update(plane.throttle, plane.speed, true);
}

function updateDemo(dt) {
  // Menu backdrop: the mailplane cruises itself over the fjord.
  plane.heading = Math.sin(state.time * 0.07) * 0.35;
  plane.roll = Math.cos(state.time * 0.07) * 0.22;
  plane.pitch = Math.sin(state.time * 0.16) * 0.05;
  plane.altitude = 680 + Math.sin(state.time * 0.22) * 70;
  plane.speed = 54;
  plane.throttle = 0.66;
  plane.x += Math.sin(plane.heading) * plane.speed * dt;
  plane.y += Math.cos(plane.heading) * plane.speed * dt;
  if (plane.y > 42000) { plane.y = -2000; plane.x = 0; }
  sound.update(0, 0, false);
}

function handleAction(action) {
  if (!action) return;
  sound.ensure();
  if (action === 'fly' || action === 'restart') startFlight();
  else if (action === 'resume') { state.screen = 'flying'; state.hideHud = false; }
  else if (action === 'title') toTitle();
  else if (action === 'hangar') state.screen = 'hangar';
  else if (action === 'routes') state.screen = 'routes';
  else if (action === 'modes') state.screen = 'modes';
  else if (action === 'help') state.screen = 'help';
  else if (action === 'mute') { state.muted = sound.toggleMute(); }
  else if (action === 'livery-prev') {
    state.liveryIndex = (state.liveryIndex + 1) % 48;
    say('Livery changed', 1.2);
  } else if (action.startsWith('aircraft:')) {
    state.aircraft = aircraftById(action.slice(9));
    setupFlight();
  } else if (action.startsWith('route:')) {
    state.route = routeById(action.slice(6));
    setupFlight();
  } else if (action.startsWith('mode:')) {
    state.mode = modeById(action.slice(5));
    setupFlight();
  }
}

window.addEventListener('keydown', (event) => {
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) event.preventDefault();
  keys.add(event.code);
  sound.ensure();
  if (event.code === 'Space') dropCargo();
  if (event.code === 'KeyC' && state.screen === 'flying') {
    state.camera = state.camera === 'chase' ? 'cockpit' : state.camera === 'cockpit' ? 'wing' : 'chase';
    say(`📷 ${state.camera} camera`, 1.4);
  }
  if (event.code === 'KeyM') state.muted = sound.toggleMute();
  if (event.code === 'KeyR' && (state.screen === 'flying' || state.screen === 'results' || state.screen === 'pause')) startFlight();
  if (event.code === 'Enter' && state.screen !== 'flying') startFlight();
  if ((event.code === 'KeyP' || event.code === 'Escape')) {
    if (state.screen === 'flying') { state.screen = 'pause'; state.hideHud = true; }
    else if (state.screen === 'pause') { state.screen = 'flying'; state.hideHud = false; }
    else if (state.screen !== 'title') toTitle();
  }
});
window.addEventListener('keyup', (event) => keys.delete(event.code));

canvas.addEventListener('mousemove', (event) => {
  if (state.screen !== 'flying') return;
  mouseSteer = {
    x: clamp((event.clientX / window.innerWidth - 0.5) * 2.4, -1, 1),
    y: clamp((event.clientY / window.innerHeight - 0.52) * 2.2, -1, 1),
    active: true,
    until: state.time + 1.6,
  };
});
canvas.addEventListener('wheel', (event) => {
  if (state.screen !== 'flying') return;
  plane.throttle = clamp(plane.throttle - Math.sign(event.deltaY) * 0.06, 0, 1);
}, { passive: true });
canvas.addEventListener('click', (event) => {
  sound.ensure();
  if (state.screen === 'flying') return;
  handleAction(menus.click(event.clientX, event.clientY));
});
canvas.addEventListener('touchmove', (event) => {
  if (state.screen !== 'flying' || !event.touches.length) return;
  const t = event.touches[0];
  mouseSteer = {
    x: clamp((t.clientX / window.innerWidth - 0.5) * 2.6, -1, 1),
    y: clamp((t.clientY / window.innerHeight - 0.52) * 2.4, -1, 1),
    active: true, until: state.time + 1.2,
  };
  event.preventDefault();
}, { passive: false });

// Screenshot poses: real in-game moments, posed deterministically so the
// cover shots show chase/cockpit/wing views, gates, strip and lit HUD.
function poseForShot(shot) {
  const poses = {
    1: { route: 'r22', mode: 'formation', aircraft: 'comet', camera: 'chase', gate: 4, back: 820, score: 1840, elapsed: 96 },
    2: { route: 'r18', mode: 'nightpost', aircraft: 'auroraqueen', camera: 'cockpit', gate: 7, back: 780, score: 3260, elapsed: 171 },
    3: { route: 'r17', mode: 'formation', aircraft: 'merlin', camera: 'wing', gate: 5, back: 860, score: 2480, elapsed: 128 },
    4: { route: 'r19', mode: 'treasure', aircraft: 'treasurehunter', camera: 'chase', gate: 18, back: 840, score: 5120, elapsed: 264 },
  };
  const pose = poses[shot] || poses[1];
  state.route = routeById(pose.route);
  state.mode = modeById(pose.mode);
  state.aircraft = aircraftById(pose.aircraft);
  state.camera = pose.camera;
  setupFlight();
  state.screen = 'flying';
  state.hideHud = false;
  state.score = pose.score;
  state.elapsed = pose.elapsed;
  state.gateIndex = Math.min(pose.gate, course.gates.length - 1);
  for (let i = 0; i < state.gateIndex; i++) course.gates[i].passed = true;
  if (pose.stripApproach) {
    plane.x = strip.x - Math.sin(strip.heading) * 2700;
    plane.y = strip.y - Math.cos(strip.heading) * 2700;
    plane.heading = strip.heading;
    plane.altitude = 540;
    state.gateIndex = course.gates.length;
  } else {
    const gate = course.gates[state.gateIndex];
    plane.x = gate.x - Math.sin(gate.heading) * pose.back;
    plane.y = gate.y - Math.cos(gate.heading) * pose.back;
    plane.heading = gate.heading;
    plane.altitude = gate.altitude + 30;
  }
  plane.speed = 58;
  plane.throttle = 0.78;
  plane.roll = shot === 3 ? -0.34 : 0.18;
  plane.pitch = shot === 4 ? -0.03 : 0.04;
  plane.fuel = 76;
  state.combo = 4;
  state.time = 42.5;
  say(pose.stripApproach ? '⚓ Final approach — lighthouse water strip' : `◎ Gate ${state.gateIndex + 1} ahead — thread the ring!`, 30);
}

setupFlight();
if (params.get('shot')) { poseForShot(Number(params.get('shot')) || 1); state.frozen = true; }

let last = performance.now();
function frame(now) {
  const dt = clamp((now - last) / 1000, 0, 0.05);
  last = now;
  if (!state.frozen) state.time += dt;
  state.flash = Math.max(0, state.flash - dt * 1.8);
  if (state.screen === 'flying' && !state.frozen) updateFlying(dt);
  else if (state.screen !== 'pause' && !state.frozen) updateDemo(dt);
  renderer.draw(viewState());
  if (state.screen !== 'flying') {
    menus.draw(renderer.ctx, renderer.W, renderer.H, {
      ...state, aircraft: state.aircraft, route: state.route, mode: state.mode,
    });
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// Exposed for automated play-tests and screenshot tooling.
window.__aurora = { state, startFlight, poseForShot, get plane() { return plane; }, get course() { return course; } };
