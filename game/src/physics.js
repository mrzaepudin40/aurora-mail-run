// Flight model: a forgiving arcade seaplane with real-feeling energy.
// Throttle feeds speed, pitch trades speed for altitude, banking turns the
// nose, stalls mush and drop, thermals lift, gusts shove, water landings
// are scored on sink rate and alignment.

export const KNOTS = 1.94384;
export const FEET = 3.28084;

export function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
export function lerp(a, b, t) { return a + (b - a) * t; }
export function wrapAngle(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}
export function headingDegrees(heading) {
  const deg = ((heading * 180) / Math.PI) % 360;
  return (deg + 360) % 360;
}
export function compassPoint(deg) {
  const points = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  return points[Math.round(deg / 45) % 8];
}

export function createPlane(aircraft, start) {
  return {
    x: start.x, y: start.y, altitude: start.altitude,
    heading: start.heading, pitch: 0.02, roll: 0,
    speed: 46, throttle: 0.62, vertical: 0,
    fuel: 100, hull: 100, cargo: aircraft.cargo,
    stalled: false, onWater: false, crashed: false,
    gForce: 1, turnRate: 0,
  };
}

// controls: { pitch: -1..1, roll: -1..1, throttleDelta, brake }
// env: { windX, windY, gust, thermalLift, groundHeight }
export function stepPlane(plane, aircraft, controls, env, dt) {
  if (plane.crashed) return plane;
  const agility = 0.55 + aircraft.agility * 0.75;
  plane.throttle = clamp(plane.throttle + (controls.throttleDelta || 0) * dt * 0.55, 0, 1);
  const targetRoll = clamp(controls.roll || 0, -1, 1) * 1.05;
  plane.roll = lerp(plane.roll, targetRoll, 1 - Math.exp(-dt * 3.4 * agility));
  const targetPitch = clamp(controls.pitch || 0, -1, 1) * 0.52;
  plane.pitch = lerp(plane.pitch, targetPitch, 1 - Math.exp(-dt * 2.6 * agility));

  const maxSpeed = 38 + aircraft.speed * 62; // m/s, roughly 74–195 knots
  const thrust = plane.throttle * (maxSpeed - 14);
  const drag = plane.speed * 0.62 + Math.abs(plane.roll) * 9 + Math.max(0, plane.pitch) * 26;
  const gravityTrade = -Math.sin(plane.pitch) * 34;
  plane.speed = clamp(plane.speed + (thrust - drag + gravityTrade) * dt * 0.55, 9, maxSpeed + 26);

  plane.stalled = plane.speed < 24 && plane.altitude > env.groundHeight + 30;
  const liftFactor = clamp((plane.speed - 18) / 30, 0, 1);
  plane.vertical = Math.sin(plane.pitch) * plane.speed * 0.82 * liftFactor
    - (1 - liftFactor) * 13 + (env.thermalLift || 0);
  plane.altitude += plane.vertical * dt;

  plane.turnRate = Math.tan(plane.roll) * 0.42 * clamp(plane.speed / 55, 0.4, 1.5);
  plane.heading = wrapAngle(plane.heading + plane.turnRate * dt);
  plane.gForce = 1 / Math.max(0.35, Math.cos(plane.roll));

  const gustX = Math.sin(env.time * 1.7 + plane.y * 0.001) * (env.gust || 0) * 7;
  const gustY = Math.cos(env.time * 1.3 + plane.x * 0.001) * (env.gust || 0) * 5;
  plane.x += (Math.sin(plane.heading) * plane.speed + (env.windX || 0) + gustX) * dt;
  plane.y += (Math.cos(plane.heading) * plane.speed + (env.windY || 0) + gustY) * dt;

  plane.fuel = Math.max(0, plane.fuel - dt * (0.11 + plane.throttle * 0.34));
  if (plane.fuel <= 0) plane.throttle = Math.max(0, plane.throttle - dt * 0.4);

  const floor = env.groundHeight;
  plane.onWater = false;
  if (plane.altitude <= floor + 2) {
    plane.altitude = floor + 2;
    if (env.waterBelow && plane.vertical > -7 && Math.abs(plane.roll) < 0.42) {
      plane.onWater = true;
      plane.vertical = 0;
      plane.speed = Math.max(0, plane.speed - dt * (controls.brake ? 26 : 9));
      plane.pitch = lerp(plane.pitch, 0.03, dt * 3);
      plane.roll = lerp(plane.roll, 0, dt * 3);
    } else if (plane.vertical < -11 || Math.abs(plane.roll) > 0.85) {
      plane.crashed = true;
      plane.hull = Math.max(0, plane.hull - 65);
    } else {
      plane.hull = Math.max(0, plane.hull - Math.abs(plane.vertical) * 1.6);
      plane.vertical = Math.abs(plane.vertical) * 0.22; // a forgiving bounce
      plane.altitude = floor + 9;
    }
  }
  plane.altitude = Math.min(plane.altitude, 4200);
  return plane;
}

export function landingScore(plane, strip) {
  const dx = plane.x - strip.x, dy = plane.y - strip.y;
  const along = dx * Math.sin(strip.heading) + dy * Math.cos(strip.heading);
  const across = dx * Math.cos(strip.heading) - dy * Math.sin(strip.heading);
  const align = Math.abs(wrapAngle(plane.heading - strip.heading));
  const sink = Math.abs(Math.min(0, plane.vertical));
  let score = 1000;
  score -= Math.abs(across) * 1.4;
  score -= Math.max(0, Math.abs(along) - strip.length / 2) * 0.8;
  score -= align * 620;
  score -= sink * 95;
  score -= Math.max(0, plane.speed - 34) * 9;
  return {
    score: Math.max(0, Math.round(score)),
    across: Math.round(across), along: Math.round(along),
    alignDeg: Math.round((align * 180) / Math.PI),
    sink: Math.round(sink * 10) / 10,
    grade: score > 850 ? 'Silk' : score > 650 ? 'Smooth' : score > 420 ? 'Firm' : score > 180 ? 'Splashy' : 'Boat ride',
  };
}

export function gatePassed(plane, gate, prev) {
  // Distance from the gate centre in 3D, plus a crossing check so a fast
  // plane cannot tunnel through the ring between frames.
  const dNow = Math.hypot(plane.x - gate.x, plane.y - gate.y, plane.altitude - gate.altitude);
  if (dNow < gate.radius) return { passed: true, centre: dNow < gate.radius * 0.38, distance: dNow };
  if (prev) {
    const steps = 6;
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      const x = lerp(prev.x, plane.x, t), y = lerp(prev.y, plane.y, t);
      const a = lerp(prev.altitude, plane.altitude, t);
      if (Math.hypot(x - gate.x, y - gate.y, a - gate.altitude) < gate.radius) {
        return { passed: true, centre: false, distance: dNow };
      }
    }
  }
  return { passed: false, centre: false, distance: dNow };
}

export function dropAccuracy(plane, target) {
  // A dropped crate keeps the plane's forward speed and falls with drag;
  // predict where it lands so the rescue ring can judge the drop fairly.
  const fallTime = Math.sqrt(Math.max(0, plane.altitude) / 4.9);
  const drift = plane.speed * fallTime * 0.55;
  const landX = plane.x + Math.sin(plane.heading) * drift;
  const landY = plane.y + Math.cos(plane.heading) * drift;
  const distance = Math.hypot(landX - target.x, landY - target.y);
  return { landX, landY, distance, hit: distance < target.radius, bullseye: distance < target.radius * 0.35 };
}

export function rivalProgress(rival, elapsed, courseMetres) {
  const pace = 44 + rival.skill * 34;
  const wobble = Math.sin(elapsed * 0.11 + rival.skill * 40) * 260;
  return clamp((elapsed * pace + wobble) / Math.max(1, courseMetres), 0, 1);
}
