// Aurora Mail Run test suite: catalogue scale, deterministic world building,
// flight model behaviour, gate/drop/landing scoring and rival pacing.
import test from 'node:test';
import assert from 'node:assert/strict';
import { AIRCRAFT, ROUTES, MODES, LIVERIES, RIVALS, totalLegs, catalogueSummary } from '../game/src/data.js';
import { buildCourse, buildScenery, buildStrip, terrainHeight, courseLength, hashSeed } from '../game/src/world.js';
import { createPlane, stepPlane, gatePassed, landingScore, dropAccuracy, headingDegrees, compassPoint, rivalProgress } from '../game/src/physics.js';

test('catalogue is large and complete', () => {
  assert.equal(AIRCRAFT.length, 16);
  assert.equal(ROUTES.length, 22);
  assert.equal(MODES.length, 10);
  assert.equal(LIVERIES.length, 48);
  assert.equal(RIVALS.length, 16);
  assert.ok(totalLegs() >= 1250, `total gates ${totalLegs()}`);
  assert.match(catalogueSummary(), /16 aircraft/);
  const ids = new Set([...AIRCRAFT, ...ROUTES, ...MODES].map((x) => x.id));
  assert.equal(ids.size, AIRCRAFT.length + ROUTES.length + MODES.length);
});

test('every route builds a deterministic course', () => {
  for (const route of ROUTES) {
    const a = buildCourse(route, MODES[0]);
    const b = buildCourse(route, MODES[0]);
    assert.deepEqual(a.gates, b.gates);
    assert.equal(a.gates.length, route.legs);
    assert.equal(a.gates[a.gates.length - 1].kind, 'finish');
    assert.ok(courseLength(a) > 60000);
  }
});

test('ring trial always has sixty gates', () => {
  const course = buildCourse(ROUTES[0], MODES.find((m) => m.id === 'rings'));
  assert.equal(course.gates.length, 60);
});

test('scenery and strip are populated and placed', () => {
  const course = buildCourse(ROUTES[1], MODES[0]);
  const scenery = buildScenery(ROUTES[1], course);
  assert.ok(scenery.length > 850);
  assert.ok(scenery.some((s) => s.kind === 'lighthouse'));
  assert.ok(scenery.some((s) => s.kind === 'balloon'));
  const strip = buildStrip(course);
  assert.ok(strip.length > 1000 && strip.width > 100);
});

test('terrain has water, coast and high ground', () => {
  const seed = hashSeed('terrain-check');
  let water = 0, high = 0;
  for (let x = -8000; x <= 8000; x += 400) {
    for (let y = 0; y <= 60000; y += 2000) {
      const h = terrainHeight(x, y, seed);
      if (h <= 2) water++;
      if (h > 400) high++;
    }
  }
  assert.ok(water > 40, `water samples ${water}`);
  assert.ok(high > 20, `high samples ${high}`);
});

test('flight model accelerates, turns and climbs', () => {
  const plane = createPlane(AIRCRAFT[0], { x: 0, y: 0, heading: 0, altitude: 800 });
  const env = { time: 0, gust: 0, thermalLift: 0, groundHeight: 0, waterBelow: true, windX: 0, windY: 0 };
  for (let i = 0; i < 240; i++) stepPlane(plane, AIRCRAFT[0], { pitch: 0.3, roll: 0.7, throttleDelta: 1 }, env, 1 / 60);
  assert.ok(plane.speed > 55, `speed ${plane.speed}`);
  assert.ok(Math.abs(plane.heading) > 0.2, `heading ${plane.heading}`);
  assert.ok(plane.altitude > 800, `altitude ${plane.altitude}`);
  assert.ok(plane.fuel < 100);
  assert.equal(plane.crashed, false);
});

test('stall is flagged at low speed', () => {
  const plane = createPlane(AIRCRAFT[0], { x: 0, y: 0, heading: 0, altitude: 900 });
  plane.speed = 15; plane.throttle = 0;
  stepPlane(plane, AIRCRAFT[0], { pitch: 0.8, roll: 0, throttleDelta: -1 },
    { time: 1, gust: 0, thermalLift: 0, groundHeight: 0, waterBelow: true, windX: 0, windY: 0 }, 1 / 60);
  assert.equal(plane.stalled, true);
});

test('gentle water touchdown floats instead of crashing', () => {
  const plane = createPlane(AIRCRAFT[0], { x: 0, y: 0, heading: 0, altitude: 4 });
  plane.speed = 30; plane.vertical = -2; plane.pitch = -0.05;
  stepPlane(plane, AIRCRAFT[0], { pitch: -0.1, roll: 0, throttleDelta: -1 },
    { time: 2, gust: 0, thermalLift: 0, groundHeight: 0, waterBelow: true, windX: 0, windY: 0 }, 1 / 30);
  assert.equal(plane.crashed, false);
});

test('gate pass, centre bonus and tunnelling check', () => {
  const gate = { x: 0, y: 1000, altitude: 600, radius: 110 };
  assert.equal(gatePassed({ x: 0, y: 1000, altitude: 600 }, gate, null).centre, true);
  assert.equal(gatePassed({ x: 0, y: 1250, altitude: 600 }, gate, { x: 0, y: 760, altitude: 600 }).passed, true);
  assert.equal(gatePassed({ x: 900, y: 1000, altitude: 600 }, gate, null).passed, false);
});

test('landing score rewards alignment and gentle sink', () => {
  const strip = { x: 0, y: 0, heading: 0, length: 1800, width: 190 };
  const good = landingScore({ x: 4, y: 60, heading: 0.01, vertical: -1.2, speed: 30 }, strip);
  const bad = landingScore({ x: 260, y: 60, heading: 0.5, vertical: -6, speed: 55 }, strip);
  assert.ok(good.score > 800, `good ${good.score}`);
  assert.ok(bad.score < good.score - 300);
  assert.equal(good.grade, 'Silk');
});

test('rescue drop prediction lands ahead of the plane', () => {
  const plane = { x: 0, y: 0, heading: 0, altitude: 300, speed: 50 };
  const target = { x: 0, y: 430, radius: 130 };
  const result = dropAccuracy(plane, target);
  assert.ok(result.landY > 180);
  assert.equal(typeof result.hit, 'boolean');
});

test('compass helpers and rival pacing', () => {
  assert.equal(Math.round(headingDegrees(0)), 0);
  assert.equal(Math.round(headingDegrees(Math.PI / 2)), 90);
  assert.equal(compassPoint(0), 'N');
  assert.equal(compassPoint(180), 'S');
  const early = rivalProgress(RIVALS[0], 30, 90000);
  const late = rivalProgress(RIVALS[0], 600, 90000);
  assert.ok(late > early && late <= 1);
});
