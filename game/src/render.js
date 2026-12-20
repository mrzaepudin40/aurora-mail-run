// Canvas renderer: pseudo-3D chase / cockpit / wing views over a projected
// heightfield. Terrain quads, lighthouse towns, boats, balloons, gates and
// the water strip are all projected from world coordinates each frame, so
// screenshots are real renders of the same code the pilot flies.

import { terrainHeight } from './world.js';
import { clamp, headingDegrees, compassPoint, KNOTS, FEET } from './physics.js';

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function mix(hexA, hexB, t) {
  const a = parseInt(hexA.slice(1), 16), b = parseInt(hexB.slice(1), 16);
  const r = Math.round(((a >> 16) & 255) + (((b >> 16) & 255) - ((a >> 16) & 255)) * t);
  const g = Math.round(((a >> 8) & 255) + (((b >> 8) & 255) - ((a >> 8) & 255)) * t);
  const bl = Math.round((a & 255) + ((b & 255) - (a & 255)) * t);
  return `rgb(${r},${g},${bl})`;
}

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.W = 1280; this.H = 720;
  }

  resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    this.W = window.innerWidth; this.H = window.innerHeight;
    this.canvas.width = Math.round(this.W * dpr);
    this.canvas.height = Math.round(this.H * dpr);
    this.canvas.style.width = this.W + 'px';
    this.canvas.style.height = this.H + 'px';
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  // Project a world point into screen space relative to the plane.
  project(state, wx, wy, alt) {
    const p = state.plane;
    const dx = wx - p.x, dy = wy - p.y;
    const sin = Math.sin(p.heading), cos = Math.cos(p.heading);
    const forward = dx * sin + dy * cos;
    const right = dx * cos - dy * sin;
    if (forward < 30) return null;
    const focal = this.H * 1.18;
    const scale = focal / forward;
    return {
      x: this.W / 2 + right * scale,
      y: this.horizonY - (alt - p.altitude) * scale,
      scale, forward, right,
    };
  }

  draw(state) {
    const ctx = this.ctx;
    const p = state.plane;
    this.horizonY = this.H * 0.44 + p.pitch * this.H * 0.62;
    ctx.save();
    this.drawSky(state);
    // Roll the world opposite the bank so the horizon tilts like a real turn.
    ctx.translate(this.W / 2, this.H * 0.52);
    ctx.rotate(-p.roll * 0.52);
    ctx.translate(-this.W / 2, -this.H * 0.52);
    this.drawTerrain(state);
    this.drawStrip(state);
    this.drawScenery(state);
    this.drawLanterns(state);
    this.drawThermals(state);
    this.drawRivalPlanes(state);
    this.drawFormationTeam(state);
    this.drawWhales(state);
    this.drawSearchlights(state);
    this.drawFireworks(state);
    this.drawGates(state);
    this.drawBirds(state);
    ctx.restore();
    if (state.weather.rain > 0.1) this.drawRain(state);
    if (state.camera === 'cockpit') this.drawCockpit(state);
    else if (state.camera === 'wing') this.drawWingView(state);
    else this.drawChasePlane(state);
    if (!state.hideHud) this.drawHud(state);
    if (state.flash > 0) {
      ctx.fillStyle = `rgba(255,240,180,${state.flash * 0.25})`;
      ctx.fillRect(0, 0, this.W, this.H);
    }
  }

  drawSky(state) {
    const ctx = this.ctx, b = state.biome, W = this.W, H = this.H;
    const grad = ctx.createLinearGradient(0, 0, 0, H * 0.75);
    grad.addColorStop(0, b.sky[0]); grad.addColorStop(0.55, b.sky[1]); grad.addColorStop(1, b.sky[2]);
    ctx.fillStyle = grad; ctx.fillRect(0, 0, W, H);
    const night = state.route.biome === 'aurora' || state.route.biome === 'lagoon' || state.route.biome === 'volcano';
    if (night) {
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      for (let i = 0; i < 170; i++) {
        const sx = ((i * 7919) % 1600) / 1600 * W;
        const sy = ((i * 104729) % 700) / 700 * H * 0.5;
        const tw = 0.5 + 0.5 * Math.sin(state.time * 2 + i);
        ctx.globalAlpha = 0.25 + tw * 0.6;
        ctx.fillRect(sx, sy, i % 7 === 0 ? 2.4 : 1.4, i % 7 === 0 ? 2.4 : 1.4);
      }
      ctx.globalAlpha = 1;
    }
    if (state.route.biome === 'aurora' || state.route.biome === 'arctic') this.drawAurora(state);
    if (['fjord', 'tropic', 'autumn'].includes(state.route.biome)) this.drawRainbow(state);
    if (['aurora', 'lagoon', 'arctic', 'volcano'].includes(state.route.biome)) this.drawShootingStars(state);
    // Sun / moon with halo, drifting against heading.
    const sunX = W * 0.72 - Math.sin(state.plane.heading) * W * 0.18;
    const sunY = H * 0.2 + state.plane.pitch * H * 0.3;
    const halo = ctx.createRadialGradient(sunX, sunY, 4, sunX, sunY, H * 0.42);
    halo.addColorStop(0, b.sun); halo.addColorStop(0.12, b.fog); halo.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = halo; ctx.fillRect(0, 0, W, H * 0.8);
    ctx.beginPath(); ctx.arc(sunX, sunY, H * 0.045, 0, Math.PI * 2);
    ctx.fillStyle = b.sun; ctx.fill();
    // Layered clouds, parallaxed by heading.
    for (let layer = 0; layer < 3; layer++) {
      ctx.fillStyle = night ? 'rgba(180,200,255,0.07)' : `rgba(255,255,255,${0.34 - layer * 0.09})`;
      for (let i = 0; i < 6; i++) {
        const cx = (((i * 331 + layer * 197 - state.plane.heading * 260 * (layer + 1)) % (W + 420)) + W + 420) % (W + 420) - 210;
        const cy = H * (0.08 + layer * 0.11) + Math.sin(i * 2.7 + layer) * 16 + state.plane.pitch * H * 0.2;
        const s = 34 + layer * 26 + (i % 3) * 14;
        for (const [ox, oy, r] of [[0, 0, 1], [-0.8, 0.18, 0.66], [0.85, 0.14, 0.72], [0.2, -0.3, 0.6]]) {
          ctx.beginPath();
          ctx.ellipse(cx + ox * s, cy + oy * s * 0.4, s * r, s * r * 0.34, 0, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
    // Distant mountain silhouette.
    ctx.beginPath();
    ctx.moveTo(-80, this.horizonY + 4);
    for (let x = -80; x <= W + 80; x += 40) {
      const n = Math.sin(x * 0.004 + state.plane.heading * 2.2) * 0.5
        + Math.sin(x * 0.011 - state.plane.heading * 3.7) * 0.32
        + Math.sin(x * 0.027 + 4) * 0.18;
      ctx.lineTo(x, this.horizonY - H * (0.05 + Math.abs(n) * 0.13));
    }
    ctx.lineTo(W + 80, this.horizonY + 4); ctx.closePath();
    ctx.fillStyle = mix(b.sky[0], b.high, 0.45);
    ctx.globalAlpha = 0.75; ctx.fill(); ctx.globalAlpha = 1;
  }

  drawAurora(state) {
    const ctx = this.ctx, W = this.W, H = this.H;
    for (let band = 0; band < 3; band++) {
      ctx.beginPath();
      for (let x = 0; x <= W; x += 24) {
        const y = H * (0.05 + band * 0.055)
          + Math.sin(x * 0.004 + state.time * 0.35 + band * 1.7) * H * 0.045
          + Math.sin(x * 0.013 - state.time * 0.2) * H * 0.02;
        if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      for (let x = W; x >= 0; x -= 24) {
        const y = H * (0.17 + band * 0.055)
          + Math.sin(x * 0.004 + state.time * 0.35 + band * 1.7) * H * 0.05;
        ctx.lineTo(x, y);
      }
      ctx.closePath();
      const grad = ctx.createLinearGradient(0, H * 0.05, 0, H * 0.36);
      const colours = [['rgba(80,255,170,0.5)', 'rgba(80,255,170,0)'],
        ['rgba(90,200,255,0.4)', 'rgba(90,200,255,0)'],
        ['rgba(200,120,255,0.32)', 'rgba(200,120,255,0)']][band];
      grad.addColorStop(0, colours[0]); grad.addColorStop(1, colours[1]);
      ctx.fillStyle = grad; ctx.fill();
    }
  }


  drawShootingStars(state) {
    const ctx = this.ctx;
    for (let i = 0; i < 3; i++) {
      const cycle = (state.time * 0.14 + i * 0.37) % 1;
      const x = this.W * (0.15 + cycle * 0.7);
      const y = this.H * (0.06 + i * 0.07 + cycle * 0.12);
      const tail = ctx.createLinearGradient(x, y, x - 130, y - 46);
      tail.addColorStop(0, 'rgba(255,255,255,0.95)');
      tail.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.strokeStyle = tail; ctx.lineWidth = 3; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 130, y - 46); ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(x, y, 3.2, 0, Math.PI * 2); ctx.fill();
    }
  }

  drawRainbow(state) {
    const ctx = this.ctx;
    const cx = this.W * 0.3 - Math.sin(state.plane.heading) * this.W * 0.1;
    const cy = this.horizonY + this.H * 0.06;
    const bands = ['rgba(255,70,70,0.34)', 'rgba(255,160,60,0.34)', 'rgba(255,230,90,0.34)',
      'rgba(90,220,120,0.32)', 'rgba(80,170,255,0.32)', 'rgba(170,110,255,0.3)'];
    bands.forEach((colour, i) => {
      ctx.beginPath();
      ctx.arc(cx, cy, this.H * (0.52 - i * 0.022), Math.PI * 1.02, Math.PI * 1.98);
      ctx.strokeStyle = colour;
      ctx.lineWidth = this.H * 0.021;
      ctx.stroke();
    });
  }

  drawLanterns(state) {
    const night = ['aurora', 'lagoon', 'volcano'].includes(state.route.biome) || state.mode.id === 'nightpost';
    if (!night) return;
    const ctx = this.ctx;
    for (let i = 0; i < 70; i++) {
      const gate = state.course.gates[(state.gateIndex + (i % 14)) % state.course.gates.length];
      const wx = gate.x + Math.sin(i * 12.9898) * 1700;
      const wy = gate.y + Math.cos(i * 78.233) * 1700;
      const alt = 120 + ((i * 37) % 420) + Math.sin(state.time * 0.7 + i) * 18;
      const pt = this.project(state, wx, wy, alt);
      if (!pt || pt.forward < 400 || pt.forward > 9000) continue;
      const r = Math.max(2.5, pt.scale * 42);
      const glow = ctx.createRadialGradient(pt.x, pt.y, 0, pt.x, pt.y, r * 3.2);
      glow.addColorStop(0, 'rgba(255,210,110,0.85)');
      glow.addColorStop(0.35, 'rgba(255,160,70,0.35)');
      glow.addColorStop(1, 'rgba(255,140,60,0)');
      ctx.fillStyle = glow;
      ctx.beginPath(); ctx.arc(pt.x, pt.y, r * 3.2, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fff3c4';
      roundRect(ctx, pt.x - r * 0.55, pt.y - r * 0.75, r * 1.1, r * 1.5, r * 0.4);
      ctx.fill();
      ctx.strokeStyle = 'rgba(160,80,20,0.7)'; ctx.lineWidth = Math.max(1, r * 0.12); ctx.stroke();
    }
  }

  drawRivalPlanes(state) {
    if (state.mode.id === 'free') return;
    const ctx = this.ctx;
    const rivals = [
      { name: 'FREYA · AURORA QUEEN', colour: '#80ffdb', lateral: -520, ahead: 0.55, lift: 90 },
      { name: 'MARen · LANTERN-1'.toUpperCase(), colour: '#ffd166', lateral: 560, ahead: 0.8, lift: -60 },
      { name: 'ILYA · NORTHWIND', colour: '#4cc9f0', lateral: 240, ahead: 1.25, lift: 170 },
    ];
    const gate = state.course.gates[Math.min(state.gateIndex, state.course.gates.length - 1)];
    if (!gate) return;
    for (const rival of rivals) {
      const wx = state.plane.x + (gate.x - state.plane.x) * rival.ahead
        + Math.cos(state.plane.heading) * rival.lateral;
      const wy = state.plane.y + (gate.y - state.plane.y) * rival.ahead
        - Math.sin(state.plane.heading) * rival.lateral;
      const pt = this.project(state, wx, wy, gate.altitude + rival.lift);
      if (!pt || pt.forward < 350 || pt.forward > 8000) continue;
      const s = clamp(pt.scale * 58, 8, 42);
      ctx.save(); ctx.translate(pt.x, pt.y);
      ctx.rotate(Math.sin(state.time * 1.3 + rival.lateral) * 0.24);
      // Smoke trail.
      ctx.strokeStyle = rival.colour; ctx.globalAlpha = 0.55;
      ctx.lineWidth = Math.max(1.5, s * 0.09);
      ctx.beginPath(); ctx.moveTo(-s * 0.2, s * 0.24);
      ctx.quadraticCurveTo(-s * 1.5, s * 0.55, -s * 2.9, s * 0.4 + Math.sin(state.time * 3 + rival.lateral) * s * 0.14);
      ctx.stroke(); ctx.globalAlpha = 1;
      // Mini seaplane, rear view.
      ctx.fillStyle = rival.colour;
      ctx.beginPath(); ctx.moveTo(-s * 1.55, -s * 0.12); ctx.lineTo(s * 1.55, -s * 0.12);
      ctx.lineTo(s * 1.34, s * 0.16); ctx.lineTo(-s * 1.34, s * 0.16); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#f8f9fa';
      ctx.beginPath(); ctx.ellipse(0, 0, s * 0.3, s * 0.46, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = rival.colour;
      ctx.fillRect(-s * 0.72, s * 0.42, s * 0.44, s * 0.16);
      ctx.fillRect(s * 0.28, s * 0.42, s * 0.44, s * 0.16);
      ctx.beginPath(); ctx.moveTo(-s * 0.5, s * 0.34); ctx.lineTo(s * 0.5, s * 0.34);
      ctx.lineTo(s * 0.36, s * 0.5); ctx.lineTo(-s * 0.36, s * 0.5); ctx.closePath(); ctx.fill();
      ctx.restore();
      if (s > 22) {
        ctx.font = `800 ${clamp(s * 0.34, 11, 19)}px system-ui, sans-serif`;
        ctx.textAlign = 'center';
        const w = ctx.measureText(rival.name).width + 18;
        roundRect(ctx, pt.x - w / 2, pt.y - s * 1.05, w, 24, 8);
        ctx.fillStyle = 'rgba(6,22,36,0.72)'; ctx.fill();
        ctx.strokeStyle = rival.colour; ctx.lineWidth = 1.6; ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.fillText(rival.name, pt.x, pt.y - s * 1.05 + 17);
      }
    }
  }


  drawFormationTeam(state) {
    if (!['formation', 'airshow', 'mail'].includes(state.mode.id)) return;
    const ctx = this.ctx;
    const gate = state.course.gates[Math.min(state.gateIndex, state.course.gates.length - 1)];
    if (!gate) return;
    const offsets = [[-1, 1], [1, 1], [-2, 2], [2, 2]];
    const colours = ['#ff5d8f', '#3ef2c5', '#ffd60a', '#4cc9f0'];
    offsets.forEach(([side, row], i) => {
      const ahead = 0.34 + row * 0.1;
      const lateral = side * (300 + row * 210);
      const wx = state.plane.x + (gate.x - state.plane.x) * ahead + Math.cos(state.plane.heading) * lateral;
      const wy = state.plane.y + (gate.y - state.plane.y) * ahead - Math.sin(state.plane.heading) * lateral;
      const pt = this.project(state, wx, wy, gate.altitude + 40 - row * 30);
      if (!pt || pt.forward < 300) return;
      const s = clamp(pt.scale * 52, 7, 36);
      ctx.save(); ctx.translate(pt.x, pt.y);
      ctx.rotate(Math.sin(state.time * 1.6 + i) * 0.3);
      ctx.strokeStyle = colours[i]; ctx.globalAlpha = 0.8; ctx.lineWidth = Math.max(2, s * 0.16);
      ctx.beginPath(); ctx.moveTo(0, s * 0.3);
      ctx.quadraticCurveTo(-side * s * 1.2, s * 1.1, -side * s * 2.4, s * 2.2);
      ctx.stroke(); ctx.globalAlpha = 1;
      ctx.fillStyle = colours[i];
      ctx.beginPath(); ctx.moveTo(-s * 1.5, -s * 0.1); ctx.lineTo(s * 1.5, -s * 0.1);
      ctx.lineTo(s * 1.3, s * 0.18); ctx.lineTo(-s * 1.3, s * 0.18); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.ellipse(0, 0, s * 0.3, s * 0.48, 0, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    });
  }

  drawWhales(state) {
    if (!['tropic', 'lagoon', 'fjord'].includes(state.route.biome)) return;
    const ctx = this.ctx;
    for (let i = 0; i < 4; i++) {
      const gate = state.course.gates[(state.gateIndex + i * 3) % state.course.gates.length];
      const wx = gate.x + Math.sin(i * 4.7) * 1900;
      const wy = gate.y + Math.cos(i * 3.9) * 1900;
      const breach = Math.max(0, Math.sin(state.time * 0.55 + i * 1.9));
      const pt = this.project(state, wx, wy, 10 + breach * 130);
      if (!pt || pt.forward < 500 || pt.forward > 9000) continue;
      const s = clamp(pt.scale * 210, 12, 110);
      ctx.save(); ctx.translate(pt.x, pt.y); ctx.rotate(-breach * 0.5);
      ctx.fillStyle = '#355070';
      ctx.beginPath(); ctx.ellipse(0, 0, s * 1.15, s * 0.34, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#6d8ea0';
      ctx.beginPath(); ctx.ellipse(s * 0.08, s * 0.14, s * 0.95, s * 0.2, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#355070';
      ctx.beginPath(); ctx.moveTo(-s * 1.05, 0); ctx.lineTo(-s * 1.55, -s * 0.42);
      ctx.lineTo(-s * 1.42, s * 0.05); ctx.lineTo(-s * 1.6, s * 0.38); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(s * 0.78, -s * 0.1, Math.max(1.6, s * 0.05), 0, Math.PI * 2); ctx.fill();
      // Spout.
      ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = Math.max(1.5, s * 0.045);
      for (let d = -2; d <= 2; d++) {
        ctx.beginPath(); ctx.moveTo(s * 0.55, -s * 0.3);
        ctx.quadraticCurveTo(s * (0.55 + d * 0.16), -s * 0.95, s * (0.55 + d * 0.3), -s * 0.55);
        ctx.stroke();
      }
      ctx.restore();
      // Splash ring.
      ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(pt.x, pt.y + s * 0.42, s * (1.25 + breach * 0.4), s * 0.2, 0, 0, Math.PI * 2); ctx.stroke();
    }
  }

  drawSearchlights(state) {
    const night = ['aurora', 'lagoon', 'volcano', 'arctic'].includes(state.route.biome)
      || ['nightpost', 'airshow', 'formation'].includes(state.mode.id);
    if (!night) return;
    const ctx = this.ctx;
    for (let i = 0; i < 5; i++) {
      const gate = state.course.gates[(state.gateIndex + i * 2) % state.course.gates.length];
      const wx = gate.x + Math.sin(i * 6.1) * 2200;
      const wy = gate.y + Math.cos(i * 5.3) * 2200;
      const base = this.project(state, wx, wy, 30);
      if (!base || base.forward < 600 || base.forward > 10000) continue;
      const sweep = Math.sin(state.time * 0.45 + i * 1.7) * this.W * 0.16;
      const topX = base.x + sweep;
      const topY = base.y - this.H * 0.62;
      const beam = ctx.createLinearGradient(base.x, base.y, topX, topY);
      beam.addColorStop(0, 'rgba(255,244,190,0.34)');
      beam.addColorStop(1, 'rgba(255,244,190,0)');
      ctx.fillStyle = beam;
      ctx.beginPath();
      ctx.moveTo(base.x - 5, base.y); ctx.lineTo(topX - this.W * 0.045, topY);
      ctx.lineTo(topX + this.W * 0.045, topY); ctx.lineTo(base.x + 5, base.y);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#fff6cf';
      ctx.beginPath(); ctx.arc(base.x, base.y, 4.5, 0, Math.PI * 2); ctx.fill();
    }
  }

  drawFireworks(state) {
    const show = state.mode.id === 'airshow' || state.route.biome === 'lagoon' || state.gateIndex >= state.course.gates.length;
    if (!show) return;
    const ctx = this.ctx;
    const colours = ['#ffd60a', '#ff5d8f', '#3ef2c5', '#4cc9f0', '#ff8500', '#c77dff'];
    for (let burst = 0; burst < 5; burst++) {
      const cycle = (state.time * 0.32 + burst * 0.23) % 1;
      const gate = state.course.gates[Math.min(state.gateIndex + burst, state.course.gates.length - 1)];
      if (!gate) continue;
      const wx = gate.x + Math.sin(burst * 2.4) * 1500;
      const wy = gate.y + Math.cos(burst * 1.7) * 1200;
      const pt = this.project(state, wx, wy, gate.altitude + 520);
      if (!pt || pt.forward < 600 || pt.forward > 11000) continue;
      const radius = cycle * clamp(pt.scale * 620, 30, 190);
      ctx.save(); ctx.translate(pt.x, pt.y);
      ctx.globalAlpha = Math.max(0, 1 - cycle * 1.15);
      for (let i = 0; i < 26; i++) {
        const a = (i / 26) * Math.PI * 2 + burst;
        ctx.strokeStyle = colours[(i + burst) % colours.length];
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * radius * 0.55, Math.sin(a) * radius * 0.55 + cycle * cycle * 42);
        ctx.lineTo(Math.cos(a) * radius, Math.sin(a) * radius + cycle * cycle * 58);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(Math.cos(a) * radius, Math.sin(a) * radius + cycle * cycle * 58, 2.6, 0, Math.PI * 2);
        ctx.fillStyle = colours[(i + burst) % colours.length]; ctx.fill();
      }
      ctx.restore();
    }
    ctx.globalAlpha = 1;
  }

  terrainColour(state, height, shade, wx, wy) {
    const b = state.biome;
    let base;
    if (height <= 2) {
      const sparkle = Math.sin(wx * 0.02 + wy * 0.013 + state.time * 1.6) > 0.86;
      base = sparkle ? mix(b.water, '#ffffff', 0.45) : b.water;
      return base;
    }
    if (height < 26) base = mix(b.water, '#e8d8a8', clamp(height / 26, 0, 1) * 0.75);
    else if (height < 90) base = mix(b.low, b.mid, (height - 26) / 64);
    else if (height < 260) base = mix(b.low, b.mid, (height - 60) / 200);
    else if (height < 560) base = mix(b.mid, b.high, (height - 260) / 300);
    else base = mix(b.high, b.peak, clamp((height - 560) / 420, 0, 1));
    if (shade < 0) base = mix(base.startsWith('#') ? base : b.mid, '#101820', clamp(-shade, 0, 0.42));
    return base;
  }

  drawTerrain(state) {
    const ctx = this.ctx, p = state.plane;
    const sin = Math.sin(p.heading), cos = Math.cos(p.heading);
    const rows = [];
    let z = 130;
    while (z < 15000) { rows.push(z); z *= 1.24; }
    const cols = 34;
    const grid = [];
    for (const rz of rows) {
      const halfWidth = rz * 1.55;
      const row = [];
      for (let c = 0; c <= cols; c++) {
        const rx = -halfWidth + (2 * halfWidth * c) / cols;
        const wx = p.x + sin * rz + cos * rx;
        const wy = p.y + cos * rz - sin * rx;
        const h = terrainHeight(wx, wy, state.course.seed);
        const focal = this.H * 1.18;
        const scale = focal / rz;
        row.push({
          sx: this.W / 2 + rx * scale,
          sy: this.horizonY - (h - p.altitude) * scale,
          h, wx, wy,
        });
      }
      grid.push(row);
    }
    // Sea base under everything, so gaps at the horizon read as water.
    ctx.fillStyle = mix(state.biome.water, state.biome.sky[2], 0.45);
    ctx.fillRect(-this.W * 0.4, this.horizonY - 2, this.W * 1.8, this.H * 1.6);
    for (let r = grid.length - 2; r >= 0; r--) {
      const fogT = clamp(rows[r] / 15000, 0, 1);
      for (let c = 0; c < cols; c++) {
        const a = grid[r][c], bq = grid[r][c + 1], cq = grid[r + 1][c + 1], d = grid[r + 1][c];
        const height = (a.h + bq.h + cq.h + d.h) / 4;
        const shade = clamp(((bq.h - a.h) + (cq.h - d.h)) / 320, -1, 1);
        ctx.beginPath();
        ctx.moveTo(a.sx, a.sy); ctx.lineTo(bq.sx, bq.sy);
        ctx.lineTo(cq.sx, cq.sy); ctx.lineTo(d.sx, d.sy);
        ctx.closePath();
        ctx.fillStyle = this.terrainColour(state, height, shade, a.wx, a.wy);
        ctx.fill();
        if (fogT > 0.25) {
          ctx.fillStyle = state.biome.fog;
          ctx.globalAlpha = fogT * 0.8;
          ctx.fill();
          ctx.globalAlpha = 1;
        }
      }
    }
  }

  drawStrip(state) {
    const ctx = this.ctx, s = state.strip;
    const sin = Math.sin(s.heading), cos = Math.cos(s.heading);
    const corner = (along, across) => this.project(state,
      s.x + sin * along + cos * across, s.y + cos * along - sin * across, 4);
    const pts = [corner(-s.length / 2, -s.width / 2), corner(-s.length / 2, s.width / 2),
      corner(s.length / 2, s.width / 2), corner(s.length / 2, -s.width / 2)];
    if (pts.some((pt) => !pt)) return;
    ctx.beginPath();
    pts.forEach((pt, i) => (i === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y)));
    ctx.closePath();
    ctx.fillStyle = 'rgba(16,42,67,0.88)'; ctx.fill();
    ctx.strokeStyle = '#ffd166'; ctx.lineWidth = Math.max(1.5, pts[0].scale * 7); ctx.stroke();
    // Centreline dashes and threshold bars.
    ctx.strokeStyle = 'rgba(255,255,255,0.92)';
    for (let i = 0; i < 6; i++) {
      const a = corner(-s.length / 2 + i * (s.length / 9) + 40, 0);
      const b = corner(-s.length / 2 + i * (s.length / 9) + 130, 0);
      if (a && b) {
        ctx.lineWidth = Math.max(1, a.scale * 9);
        ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
      }
    }
    // Edge lights, blinking in sequence toward the touchdown zone.
    for (let i = 0; i <= 10; i++) {
      for (const side of [-1, 1]) {
        const pt = corner(-s.length / 2 + i * (s.length / 10), side * s.width / 2);
        if (!pt) continue;
        const on = Math.floor(state.time * 2.4 + i) % 3 !== 0;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, Math.max(1.6, pt.scale * 11), 0, Math.PI * 2);
        ctx.fillStyle = on ? '#ffe66d' : '#8a6d1f'; ctx.fill();
      }
    }
    const label = corner(s.length / 2 + 260, 0);
    if (label && label.forward < 9000) {
      ctx.font = `700 ${clamp(label.scale * 90, 12, 30)}px system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ffffff';
      ctx.fillText('⚓ ' + s.name.toUpperCase(), label.x, label.y);
    }
  }

  drawScenery(state) {
    const visible = [];
    for (const item of state.scenery) {
      const pt = this.project(state, item.x, item.y, item.altitude);
      if (!pt || pt.forward < 650 || pt.forward > 12500 || Math.abs(pt.x - this.W / 2) > this.W * 0.85) continue;
      visible.push({ item, pt });
    }
    visible.sort((a, b) => b.pt.forward - a.pt.forward);
    for (const { item, pt } of visible) this.drawSceneryItem(state, item, pt);
  }

  drawSceneryItem(state, item, pt) {
    const ctx = this.ctx;
    const s = pt.scale * item.size;
    if (s < 0.6) return;
    const x = pt.x, y = pt.y;
    ctx.save();
    ctx.translate(x, y);
    if (item.kind === 'lighthouse') {
      const h = 150 * s, w = 34 * s;
      ctx.fillStyle = 'rgba(0,0,0,0.22)';
      ctx.beginPath(); ctx.ellipse(0, 2, w * 1.5, w * 0.32, 0, 0, Math.PI * 2); ctx.fill();
      for (let i = 0; i < 5; i++) {
        ctx.fillStyle = i % 2 ? '#e63946' : '#f8f9fa';
        const y0 = -h + (h / 5) * i, y1 = -h + (h / 5) * (i + 1);
        const w0 = w * (0.62 + 0.38 * (i / 5)), w1 = w * (0.62 + 0.38 * ((i + 1) / 5));
        ctx.beginPath();
        ctx.moveTo(-w0 / 2, y1); ctx.lineTo(w0 / 2, y1); ctx.lineTo(w1 / 2, y0); ctx.lineTo(-w1 / 2, y0);
        ctx.closePath(); ctx.fill();
      }
      ctx.fillStyle = '#14213d';
      ctx.fillRect(-w * 0.42, -h - 22 * s, w * 0.84, 24 * s);
      const beamAngle = state.time * 0.7 + item.phase;
      const beam = ctx.createLinearGradient(0, -h - 10 * s, Math.cos(beamAngle) * 340 * s, -h - 10 * s + Math.sin(beamAngle) * 60 * s);
      beam.addColorStop(0, 'rgba(255,240,170,0.55)'); beam.addColorStop(1, 'rgba(255,240,170,0)');
      ctx.fillStyle = beam;
      ctx.beginPath();
      ctx.moveTo(0, -h - 10 * s);
      ctx.lineTo(Math.cos(beamAngle) * 360 * s, -h - 46 * s + Math.sin(beamAngle) * 70 * s);
      ctx.lineTo(Math.cos(beamAngle) * 360 * s, -h + 26 * s + Math.sin(beamAngle) * 70 * s);
      ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.arc(0, -h - 10 * s, 11 * s, 0, Math.PI * 2);
      ctx.fillStyle = '#fff3b0'; ctx.fill();
    } else if (item.kind === 'town') {
      for (let i = 0; i < 6; i++) {
        const hx = ((i * 53 + item.hue) % 150 - 75) * s;
        const hh = (38 + ((i * 37 + item.hue) % 55)) * s;
        const hw = 42 * s;
        ctx.fillStyle = `hsl(${(item.hue + i * 24) % 360} 42% ${34 + (i % 3) * 9}%)`;
        ctx.fillRect(hx - hw / 2, -hh, hw, hh);
        ctx.fillStyle = '#3d2b23';
        ctx.beginPath();
        ctx.moveTo(hx - hw * 0.62, -hh); ctx.lineTo(hx, -hh - 20 * s); ctx.lineTo(hx + hw * 0.62, -hh);
        ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#ffe66d';
        for (let wy = 0; wy < 3; wy++) for (let wx = 0; wx < 2; wx++) {
          if ((i + wy + wx) % 3 !== 0) ctx.fillRect(hx - hw * 0.3 + wx * hw * 0.36, -hh + (10 + wy * 18) * s, 7 * s, 9 * s);
        }
      }
    } else if (item.kind === 'boat') {
      const bob = Math.sin(state.time * 1.4 + item.phase) * 3 * s;
      ctx.translate(0, bob);
      ctx.fillStyle = 'rgba(255,255,255,0.5)';
      ctx.beginPath(); ctx.ellipse(0, 4 * s, 62 * s, 9 * s, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = `hsl(${item.hue} 55% 38%)`;
      ctx.beginPath();
      ctx.moveTo(-52 * s, 0); ctx.lineTo(52 * s, 0); ctx.lineTo(36 * s, 20 * s); ctx.lineTo(-36 * s, 20 * s);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#5a4632'; ctx.lineWidth = Math.max(1, 4 * s);
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -86 * s); ctx.stroke();
      ctx.fillStyle = '#f8f9fa';
      ctx.beginPath(); ctx.moveTo(3 * s, -84 * s); ctx.lineTo(3 * s, -6 * s); ctx.lineTo(44 * s, -6 * s); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#e63946';
      ctx.beginPath(); ctx.moveTo(-3 * s, -78 * s); ctx.lineTo(-3 * s, -6 * s); ctx.lineTo(-34 * s, -6 * s); ctx.closePath(); ctx.fill();
    } else if (item.kind === 'balloon') {
      const bob = Math.sin(state.time * 0.6 + item.phase) * 12 * s;
      ctx.translate(0, bob);
      const r = 58 * s;
      for (let i = 0; i < 7; i++) {
        ctx.fillStyle = `hsl(${(item.hue + i * 42) % 360} 78% 58%)`;
        ctx.beginPath();
        ctx.ellipse(0, -r, r * (1 - Math.abs(i - 3) * 0.16), r * 1.14, 0, Math.PI * (0.5 + (i - 3) * 0.14), Math.PI * (0.5 + (i - 2) * 0.14));
        ctx.fill();
      }
      ctx.beginPath(); ctx.arc(0, -r, r, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(20,20,40,0.35)'; ctx.lineWidth = Math.max(1, 2 * s); ctx.stroke();
      ctx.strokeStyle = '#5a4632'; ctx.lineWidth = Math.max(1, 2.4 * s);
      ctx.beginPath();
      ctx.moveTo(-r * 0.45, -r * 0.25); ctx.lineTo(-13 * s, 26 * s);
      ctx.moveTo(r * 0.45, -r * 0.25); ctx.lineTo(13 * s, 26 * s);
      ctx.stroke();
      ctx.fillStyle = '#8a5a33'; ctx.fillRect(-16 * s, 24 * s, 32 * s, 24 * s);
      ctx.fillStyle = '#ffd166'; ctx.fillRect(-16 * s, 24 * s, 32 * s, 6 * s);
    } else if (item.kind === 'pine') {
      ctx.fillStyle = '#4a3521'; ctx.fillRect(-3 * s, -22 * s, 6 * s, 22 * s);
      for (let i = 0; i < 4; i++) {
        const w = (44 - i * 9) * s, y0 = -(18 + i * 26) * s;
        ctx.fillStyle = `hsl(140 42% ${20 + i * 6}%)`;
        ctx.beginPath(); ctx.moveTo(-w / 2, y0); ctx.lineTo(w / 2, y0); ctx.lineTo(0, y0 - 42 * s); ctx.closePath(); ctx.fill();
      }
    } else if (item.kind === 'windmill') {
      ctx.fillStyle = '#e9e4d8';
      ctx.beginPath(); ctx.moveTo(-20 * s, 0); ctx.lineTo(20 * s, 0); ctx.lineTo(9 * s, -104 * s); ctx.lineTo(-9 * s, -104 * s); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#b08968';
      ctx.beginPath(); ctx.moveTo(-16 * s, -104 * s); ctx.lineTo(16 * s, -104 * s); ctx.lineTo(0, -132 * s); ctx.closePath(); ctx.fill();
      ctx.save(); ctx.translate(0, -112 * s); ctx.rotate(state.time * 0.9 + item.phase);
      ctx.fillStyle = '#f4f1e6';
      for (let i = 0; i < 4; i++) {
        ctx.rotate(Math.PI / 2);
        ctx.fillRect(-3.5 * s, -48 * s, 11 * s, 48 * s);
      }
      ctx.restore();
    } else if (item.kind === 'castle') {
      ctx.fillStyle = '#8d99ae';
      ctx.fillRect(-38 * s, -104 * s, 76 * s, 104 * s);
      ctx.fillRect(-58 * s, -138 * s, 34 * s, 138 * s);
      ctx.fillRect(24 * s, -138 * s, 34 * s, 138 * s);
      ctx.fillStyle = '#5a189a';
      for (const tx of [-58, 24]) {
        ctx.beginPath(); ctx.moveTo(tx * s - 5 * s, -138 * s);
        ctx.lineTo((tx + 17) * s, -182 * s); ctx.lineTo((tx + 39) * s, -138 * s); ctx.closePath(); ctx.fill();
      }
      ctx.fillStyle = '#ffd60a';
      for (const [wx, wy] of [[-46, -112], [36, -112], [-8, -84], [12, -58], [-24, -40]]) {
        ctx.fillRect(wx * s, wy * s, 11 * s, 15 * s);
      }
      ctx.fillStyle = '#3a2e39';
      ctx.beginPath(); ctx.arc(0, 0, 17 * s, Math.PI, 0); ctx.fill();
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = Math.max(1.4, 2.4 * s);
      ctx.beginPath(); ctx.moveTo(-41 * s, -182 * s); ctx.lineTo(-41 * s, -214 * s); ctx.stroke();
      ctx.fillStyle = '#ef476f';
      ctx.beginPath(); ctx.moveTo(-41 * s, -214 * s); ctx.lineTo(-8 * s, -204 * s);
      ctx.lineTo(-41 * s, -194 * s); ctx.closePath(); ctx.fill();
    } else if (item.kind === 'buoy') {
      const bob = Math.sin(state.time * 1.8 + item.phase) * 3 * s;
      ctx.translate(0, bob);
      ctx.fillStyle = '#e63946';
      ctx.beginPath(); ctx.moveTo(-16 * s, 0); ctx.lineTo(16 * s, 0); ctx.lineTo(6 * s, -30 * s); ctx.lineTo(-6 * s, -30 * s); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.arc(0, -38 * s, 7 * s, 0, Math.PI * 2);
      ctx.fillStyle = Math.floor(state.time * 1.6 + item.phase) % 2 ? '#ffe66d' : '#7a5c00'; ctx.fill();
    } else { // rock
      ctx.fillStyle = '#6c757d';
      ctx.beginPath();
      ctx.moveTo(-38 * s, 0); ctx.lineTo(-18 * s, -34 * s); ctx.lineTo(8 * s, -48 * s);
      ctx.lineTo(34 * s, -22 * s); ctx.lineTo(42 * s, 0); ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      ctx.beginPath(); ctx.moveTo(-8 * s, -42 * s); ctx.lineTo(8 * s, -48 * s); ctx.lineTo(18 * s, -34 * s); ctx.lineTo(2 * s, -30 * s); ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  }

  drawThermals(state) {
    const ctx = this.ctx;
    for (const t of state.thermals) {
      const pt = this.project(state, t.x, t.y, state.plane.altitude);
      if (!pt || pt.forward > 7000) continue;
      const r = t.radius * pt.scale;
      if (r < 8) continue;
      ctx.save();
      ctx.translate(pt.x, pt.y);
      ctx.strokeStyle = 'rgba(255,230,160,0.35)';
      for (let i = 0; i < 3; i++) {
        const yy = -((state.time * 46 + i * 90) % 270) * pt.scale * 2.2;
        ctx.beginPath();
        ctx.ellipse(0, yy, r * (0.35 + i * 0.16), r * 0.13, 0, 0, Math.PI * 2);
        ctx.lineWidth = Math.max(1, pt.scale * 5);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  drawGates(state) {
    const ctx = this.ctx;
    const upcoming = state.course.gates.slice(state.gateIndex, state.gateIndex + 6).reverse();
    for (const gate of upcoming) {
      const pt = this.project(state, gate.x, gate.y, gate.altitude);
      if (!pt || pt.forward > 14000) continue;
      const isNext = gate.index === state.gateIndex;
      const r = gate.radius * pt.scale;
      const pulse = isNext ? 1 + Math.sin(state.time * 4.2) * 0.045 : 1;
      const colour = gate.kind === 'finish' ? '#ffffff' : gate.kind === 'bonus' ? '#ffd60a' : '#3ef2c5';
      ctx.save();
      ctx.translate(pt.x, pt.y);
      ctx.globalAlpha = isNext ? 1 : 0.55;
      ctx.shadowColor = colour; ctx.shadowBlur = isNext ? 26 : 8;
      ctx.strokeStyle = colour;
      ctx.lineWidth = Math.max(2, r * 0.075);
      ctx.beginPath(); ctx.ellipse(0, 0, r * pulse, r * 0.92 * pulse, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.strokeStyle = 'rgba(255,255,255,0.9)';
      ctx.lineWidth = Math.max(1, r * 0.028);
      ctx.beginPath(); ctx.ellipse(0, 0, r * 0.86 * pulse, r * 0.79 * pulse, 0, 0, Math.PI * 2); ctx.stroke();
      // Rotating chevrons point the way through.
      ctx.fillStyle = colour;
      for (let i = 0; i < 4; i++) {
        const a = state.time * (isNext ? 1.5 : 0.6) + (i * Math.PI) / 2;
        const cx = Math.cos(a) * r * 1.08, cy = Math.sin(a) * r;
        ctx.save(); ctx.translate(cx, cy); ctx.rotate(a + Math.PI / 2);
        const cs = Math.max(4, r * 0.13);
        ctx.beginPath(); ctx.moveTo(0, -cs); ctx.lineTo(cs * 0.7, cs * 0.7); ctx.lineTo(-cs * 0.7, cs * 0.7); ctx.closePath(); ctx.fill();
        ctx.restore();
      }
      if (gate.kind === 'finish') {
        for (let i = 0; i < 12; i++) {
          ctx.fillStyle = i % 2 ? '#111' : '#fff';
          const a = (i / 12) * Math.PI * 2;
          ctx.fillRect(Math.cos(a) * r - r * 0.06, Math.sin(a) * r * 0.92 - r * 0.06, r * 0.12, r * 0.12);
        }
      }
      if (r > 26) {
        ctx.font = `800 ${clamp(r * 0.34, 13, 44)}px system-ui, sans-serif`;
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillStyle = 'rgba(6,24,38,0.55)';
        ctx.beginPath(); ctx.arc(0, 0, r * 0.3, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.fillText(String(gate.index + 1), 0, 1);
      }
      ctx.restore();
    }
  }

  drawBirds(state) {
    const ctx = this.ctx;
    ctx.strokeStyle = 'rgba(18,28,42,0.85)';
    for (const flock of state.flocks) {
      const fx = flock.x + Math.sin(state.time * 0.05 + flock.phase) * 600;
      const fy = flock.y + state.time * flock.drift % 4000;
      for (let i = 0; i < flock.count; i++) {
        const row = Math.floor((i + 1) / 2), side = i === 0 ? 0 : (i % 2 ? 1 : -1);
        const pt = this.project(state, fx + side * row * 55, fy - row * 70, flock.altitude + Math.sin(state.time + i) * 8);
        if (!pt || pt.forward > 6000) continue;
        const s = clamp(pt.scale * 26, 2, 26);
        const flap = Math.sin(state.time * 9 + flock.phase + i * 0.7) * s * 0.55;
        ctx.lineWidth = Math.max(1, s * 0.14);
        ctx.beginPath();
        ctx.moveTo(pt.x - s, pt.y - flap);
        ctx.quadraticCurveTo(pt.x - s * 0.4, pt.y + s * 0.22, pt.x, pt.y);
        ctx.quadraticCurveTo(pt.x + s * 0.4, pt.y + s * 0.22, pt.x + s, pt.y - flap);
        ctx.stroke();
      }
    }
  }

  drawRain(state) {
    const ctx = this.ctx;
    ctx.strokeStyle = 'rgba(190,225,255,0.5)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    const n = Math.floor(150 * state.weather.rain);
    for (let i = 0; i < n; i++) {
      const x = ((i * 613 + state.time * 900) % (this.W + 200)) - 100;
      const y = ((i * 389 + state.time * 1500) % (this.H + 120)) - 60;
      ctx.moveTo(x, y); ctx.lineTo(x - 9, y + 30);
    }
    ctx.stroke();
  }

  // Detailed rear three-quarter seaplane for the chase camera.
  drawChasePlane(state) {
    const ctx = this.ctx, p = state.plane, paint = state.aircraft.paint;
    const cx = this.W / 2, cy = this.H * 0.72 + Math.sin(state.time * 2.1) * 3;
    const s = Math.min(this.W, this.H * 1.7) / 1280;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(p.roll * 0.82);
    ctx.scale(s, s);
    // Spray / wake when skimming water.
    if (p.altitude < 60) {
      ctx.fillStyle = 'rgba(255,255,255,0.55)';
      for (let i = 0; i < 26; i++) {
        const a = (i / 26) * Math.PI - Math.PI / 2;
        ctx.beginPath();
        ctx.ellipse(Math.cos(a) * (120 + (i % 5) * 26), 118 + Math.abs(Math.sin(a)) * 26, 26, 7, a * 0.3, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    // Golden sparkles in the slipstream.
    for (let i = 0; i < 26; i++) {
      const t = ((state.time * 0.9 + i / 26) % 1);
      const sx = Math.sin(i * 12.9898) * 150 * t;
      const sy = 60 + t * 230;
      const r = 2 + (1 - t) * 5;
      ctx.save(); ctx.translate(sx, sy); ctx.rotate(state.time * 3 + i);
      ctx.fillStyle = `rgba(255,214,10,${0.9 - t * 0.8})`;
      ctx.beginPath();
      ctx.moveTo(0, -r * 1.8); ctx.lineTo(r * 0.45, -r * 0.45); ctx.lineTo(r * 1.8, 0);
      ctx.lineTo(r * 0.45, r * 0.45); ctx.lineTo(0, r * 1.8); ctx.lineTo(-r * 0.45, r * 0.45);
      ctx.lineTo(-r * 1.8, 0); ctx.lineTo(-r * 0.45, -r * 0.45); ctx.closePath(); ctx.fill();
      ctx.restore();
    }
    // Contrails streaming from both wingtips.
    for (const side of [-1, 1]) {
      const trail = ctx.createLinearGradient(side * 320, -20, side * 520, 190);
      trail.addColorStop(0, 'rgba(255,255,255,0.75)');
      trail.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.strokeStyle = trail; ctx.lineCap = 'round';
      for (let i = 0; i < 3; i++) {
        ctx.lineWidth = 7 - i * 2;
        ctx.beginPath();
        ctx.moveTo(side * 326, -18 + i * 5);
        ctx.quadraticCurveTo(side * (420 + i * 26), 70 + i * 22, side * (500 + i * 44), 196 + i * 30);
        ctx.stroke();
      }
    }
    // Tailplane and fin.
    ctx.fillStyle = paint.wing;
    ctx.beginPath(); ctx.moveTo(-118, 34); ctx.lineTo(118, 34); ctx.lineTo(88, 58); ctx.lineTo(-88, 58); ctx.closePath(); ctx.fill();
    ctx.fillStyle = paint.accent;
    ctx.beginPath(); ctx.moveTo(-13, 44); ctx.lineTo(13, 44); ctx.lineTo(20, -58); ctx.lineTo(-6, -72); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 30px system-ui, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('✉', 4, -18);
    // Main wing with dihedral, ailerons and roundels.
    const wingGrad = ctx.createLinearGradient(-330, 0, 330, 0);
    wingGrad.addColorStop(0, paint.wing); wingGrad.addColorStop(0.5, paint.body); wingGrad.addColorStop(1, paint.wing);
    ctx.fillStyle = wingGrad;
    ctx.beginPath();
    ctx.moveTo(-338, -34); ctx.lineTo(-52, -58); ctx.lineTo(52, -58); ctx.lineTo(338, -34);
    ctx.lineTo(322, 2); ctx.lineTo(52, -16); ctx.lineTo(-52, -16); ctx.lineTo(-322, 2);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(10,25,40,0.35)'; ctx.lineWidth = 3; ctx.stroke();
    ctx.fillStyle = paint.accent;
    ctx.fillRect(-338, -36, 58, 36); ctx.fillRect(280, -36, 58, 36);
    for (const side of [-1, 1]) {
      ctx.beginPath(); ctx.arc(side * 208, -30, 27, 0, Math.PI * 2);
      ctx.fillStyle = paint.accent; ctx.fill();
      ctx.beginPath(); ctx.arc(side * 208, -30, 17, 0, Math.PI * 2);
      ctx.fillStyle = '#ffffff'; ctx.fill();
      ctx.beginPath(); ctx.arc(side * 208, -30, 8, 0, Math.PI * 2);
      ctx.fillStyle = paint.accent; ctx.fill();
      // Navigation lights.
      const blink = Math.floor(state.time * 1.6) % 2 === 0;
      ctx.beginPath(); ctx.arc(side * 334, -20, blink ? 8 : 5, 0, Math.PI * 2);
      ctx.fillStyle = side < 0 ? '#ff2e4d' : '#2eff8f'; ctx.fill();
    }
    // Fuselage.
    const bodyGrad = ctx.createLinearGradient(-58, 0, 58, 0);
    bodyGrad.addColorStop(0, mix(paint.body.startsWith('#') ? paint.body : '#eeeeee', '#223044', 0.34));
    bodyGrad.addColorStop(0.5, paint.body);
    bodyGrad.addColorStop(1, mix(paint.body.startsWith('#') ? paint.body : '#eeeeee', '#223044', 0.3));
    ctx.fillStyle = bodyGrad;
    ctx.beginPath();
    ctx.moveTo(-34, 58);
    ctx.bezierCurveTo(-62, 10, -58, -52, -34, -96);
    ctx.bezierCurveTo(-16, -128, 16, -128, 34, -96);
    ctx.bezierCurveTo(58, -52, 62, 10, 34, 58);
    ctx.bezierCurveTo(14, 76, -14, 76, -34, 58);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(10,25,40,0.3)'; ctx.lineWidth = 3; ctx.stroke();
    // Cheatline and registration.
    ctx.fillStyle = paint.accent;
    ctx.beginPath();
    ctx.moveTo(-56, -6); ctx.quadraticCurveTo(0, 12, 56, -6); ctx.lineTo(52, 16);
    ctx.quadraticCurveTo(0, 32, -52, 16); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 21px system-ui, sans-serif';
    ctx.fillText(state.aircraft.name.toUpperCase(), 0, 14);
    // Canopy glass with sky reflection and pilot silhouette.
    const glass = ctx.createLinearGradient(0, -124, 0, -52);
    glass.addColorStop(0, '#e8fbff'); glass.addColorStop(0.5, paint.glass); glass.addColorStop(1, '#2c5f7c');
    ctx.fillStyle = glass;
    ctx.beginPath();
    ctx.moveTo(-34, -58);
    ctx.bezierCurveTo(-36, -108, -16, -126, 0, -126);
    ctx.bezierCurveTo(16, -126, 36, -108, 34, -58);
    ctx.quadraticCurveTo(0, -44, -34, -58);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(10,25,40,0.55)'; ctx.lineWidth = 4; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, -126); ctx.lineTo(0, -52); ctx.stroke();
    ctx.fillStyle = 'rgba(20,32,48,0.72)';
    ctx.beginPath(); ctx.arc(0, -88, 15, 0, Math.PI * 2); ctx.fill();
    ctx.fillRect(-17, -76, 34, 24);
    ctx.fillStyle = 'rgba(255,255,255,0.65)';
    ctx.beginPath(); ctx.ellipse(-15, -102, 13, 22, 0.5, 0, Math.PI * 2); ctx.fill();
    // Engine cowling and blurred propeller disc ahead of the nose.
    ctx.fillStyle = paint.accent;
    ctx.beginPath(); ctx.ellipse(0, -132, 30, 15, 0, 0, Math.PI * 2); ctx.fill();
    ctx.save();
    ctx.translate(0, -140);
    ctx.globalAlpha = 0.34;
    ctx.beginPath(); ctx.ellipse(0, 0, 118, 15, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#dfe9f2'; ctx.fill();
    ctx.globalAlpha = 0.32;
    ctx.rotate(state.time * 31);
    ctx.fillStyle = '#263238';
    ctx.beginPath(); ctx.ellipse(0, -58, 9, 58, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(0, 58, 9, 58, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    ctx.beginPath(); ctx.arc(0, -140, 11, 0, Math.PI * 2);
    ctx.fillStyle = '#ffd166'; ctx.fill();
    // Floats and struts.
    ctx.strokeStyle = '#334155'; ctx.lineWidth = 7;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(side * 34, 30); ctx.lineTo(side * 86, 92);
      ctx.moveTo(side * 20, -8); ctx.lineTo(side * 86, 92);
      ctx.stroke();
      const floatGrad = ctx.createLinearGradient(side * 60, 0, side * 112, 0);
      floatGrad.addColorStop(0, paint.accent); floatGrad.addColorStop(1, paint.body);
      ctx.fillStyle = floatGrad;
      ctx.beginPath();
      ctx.moveTo(side * 58, 92);
      ctx.quadraticCurveTo(side * 86, 76, side * 114, 92);
      ctx.quadraticCurveTo(side * 116, 118, side * 88, 124);
      ctx.quadraticCurveTo(side * 60, 120, side * 58, 92);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(10,25,40,0.35)'; ctx.lineWidth = 3; ctx.stroke();
    }
    ctx.restore();
  }

  drawWingView(state) {
    const ctx = this.ctx, paint = state.aircraft.paint;
    const W = this.W, H = this.H;
    ctx.save();
    ctx.translate(W * 0.02, H * 1.06);
    ctx.rotate(-0.17 + state.plane.roll * 0.3);
    const grad = ctx.createLinearGradient(0, 0, W * 0.95, 0);
    grad.addColorStop(0, paint.body); grad.addColorStop(0.75, paint.wing); grad.addColorStop(1, paint.accent);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(0, 0); ctx.lineTo(W * 0.92, -H * 0.1); ctx.lineTo(W * 0.98, -H * 0.02);
    ctx.lineTo(W * 0.3, H * 0.14); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(10,25,40,0.4)'; ctx.lineWidth = 4; ctx.stroke();
    ctx.beginPath(); ctx.arc(W * 0.62, H * 0.015, H * 0.055, 0, Math.PI * 2);
    ctx.fillStyle = paint.accent; ctx.fill();
    ctx.beginPath(); ctx.arc(W * 0.62, H * 0.015, H * 0.034, 0, Math.PI * 2);
    ctx.fillStyle = '#fff'; ctx.fill();
    ctx.fillStyle = '#14213d';
    ctx.font = `800 ${Math.round(H * 0.035)}px system-ui, sans-serif`;
    ctx.fillText(state.aircraft.name.toUpperCase() + '  ✉  MAIL', W * 0.18, H * 0.055);
    ctx.restore();
    // Float strut in the lower right.
    ctx.strokeStyle = '#334155'; ctx.lineWidth = 10;
    ctx.beginPath(); ctx.moveTo(W * 0.78, H * 0.72); ctx.lineTo(W * 0.9, H * 0.98); ctx.stroke();
    ctx.fillStyle = paint.accent;
    roundRect(ctx, W * 0.82, H * 0.94, W * 0.17, H * 0.045, 18); ctx.fill();
  }

  gauge(ctx, x, y, r, label, valueText, fraction, colour) {
    ctx.save(); ctx.translate(x, y);
    ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fillStyle = '#0b1622'; ctx.fill();
    ctx.strokeStyle = '#8ecae6'; ctx.lineWidth = 3; ctx.stroke();
    for (let i = 0; i <= 10; i++) {
      const a = Math.PI * 0.75 + (i / 10) * Math.PI * 1.5;
      ctx.strokeStyle = i > 8 ? '#ff5964' : '#cfe8f5';
      ctx.lineWidth = i % 5 === 0 ? 3 : 1.6;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * r * 0.78, Math.sin(a) * r * 0.78);
      ctx.lineTo(Math.cos(a) * r * 0.92, Math.sin(a) * r * 0.92);
      ctx.stroke();
    }
    const needle = Math.PI * 0.75 + clamp(fraction, 0, 1) * Math.PI * 1.5;
    ctx.strokeStyle = colour; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(needle) * r * 0.72, Math.sin(needle) * r * 0.72); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, 0, r * 0.1, 0, Math.PI * 2);
    ctx.fillStyle = '#ffd166'; ctx.fill();
    ctx.fillStyle = '#9fd8e8';
    ctx.font = `700 ${Math.max(10, r * 0.24)}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText(label, 0, r * 0.52);
    ctx.fillStyle = '#ffffff';
    ctx.font = `800 ${Math.max(12, r * 0.34)}px system-ui, sans-serif`;
    ctx.fillText(valueText, 0, r * 0.86);
    ctx.restore();
  }

  drawCockpit(state) {
    const ctx = this.ctx, p = state.plane, W = this.W, H = this.H;
    const paint = state.aircraft.paint;
    // Nose and propeller through the windscreen.
    ctx.save();
    ctx.translate(W / 2, H * 0.66);
    ctx.rotate(p.roll * 0.25);
    ctx.fillStyle = paint.accent;
    ctx.beginPath();
    ctx.moveTo(-W * 0.09, H * 0.2); ctx.quadraticCurveTo(0, -H * 0.1, W * 0.09, H * 0.2);
    ctx.closePath(); ctx.fill();
    ctx.globalAlpha = 0.3;
    ctx.beginPath(); ctx.ellipse(0, -H * 0.055, W * 0.21, H * 0.035, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#e8f4fa'; ctx.fill();
    ctx.globalAlpha = 0.85;
    ctx.save(); ctx.translate(0, -H * 0.055); ctx.rotate(state.time * 29);
    ctx.fillStyle = '#263238';
    ctx.beginPath(); ctx.ellipse(0, -H * 0.13, 9, H * 0.13, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(0, H * 0.13, 9, H * 0.13, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    ctx.beginPath(); ctx.arc(0, -H * 0.055, 13, 0, Math.PI * 2);
    ctx.fillStyle = '#ffd166'; ctx.fill();
    ctx.restore();
    // Windscreen frame pillars.
    ctx.fillStyle = '#101c28';
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(W * 0.09, 0); ctx.lineTo(W * 0.21, H * 0.78); ctx.lineTo(0, H); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(W, 0); ctx.lineTo(W * 0.91, 0); ctx.lineTo(W * 0.79, H * 0.78); ctx.lineTo(W, H); ctx.closePath(); ctx.fill();
    ctx.fillRect(0, 0, W, H * 0.045);
    ctx.fillRect(W * 0.492, 0, W * 0.016, H * 0.62);
    ctx.strokeStyle = 'rgba(160,220,255,0.35)'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(W * 0.09, H * 0.045); ctx.lineTo(W * 0.21, H * 0.78); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(W * 0.91, H * 0.045); ctx.lineTo(W * 0.79, H * 0.78); ctx.stroke();
    // Instrument panel, lit.
    const panelY = H * 0.76;
    const panelGrad = ctx.createLinearGradient(0, panelY, 0, H);
    panelGrad.addColorStop(0, '#1d2b3a'); panelGrad.addColorStop(1, '#0a141f');
    ctx.fillStyle = panelGrad;
    ctx.beginPath();
    ctx.moveTo(W * 0.08, H); ctx.lineTo(W * 0.14, panelY);
    ctx.quadraticCurveTo(W / 2, panelY - H * 0.055, W * 0.86, panelY);
    ctx.lineTo(W * 0.92, H); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#3ef2c5'; ctx.lineWidth = 2.5; ctx.stroke();
    const knots = Math.round(p.speed * KNOTS);
    const feet = Math.round(p.altitude * FEET);
    const heading = Math.round(headingDegrees(p.heading));
    const r = H * 0.082;
    const gy = H * 0.9;
    this.gauge(ctx, W * 0.27, gy, r, 'KNOTS', String(knots), knots / 220, '#3ef2c5');
    this.gauge(ctx, W * 0.395, gy, r, 'ALT FT', feet.toLocaleString('en-US'), feet / 12000, '#ffd166');
    // Artificial horizon in the middle.
    ctx.save(); ctx.translate(W * 0.5, gy);
    ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.clip();
    ctx.rotate(-p.roll);
    ctx.fillStyle = '#3a86c8'; ctx.fillRect(-r, -r + p.pitch * r * 1.4, r * 2, r);
    ctx.fillStyle = '#7a5230'; ctx.fillRect(-r, p.pitch * r * 1.4, r * 2, r);
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(-r, p.pitch * r * 1.4); ctx.lineTo(r, p.pitch * r * 1.4); ctx.stroke();
    ctx.restore();
    ctx.beginPath(); ctx.arc(W * 0.5, gy, r, 0, Math.PI * 2);
    ctx.strokeStyle = '#8ecae6'; ctx.lineWidth = 3; ctx.stroke();
    ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(W * 0.5 - r * 0.62, gy); ctx.lineTo(W * 0.5 - r * 0.2, gy);
    ctx.lineTo(W * 0.5, gy + r * 0.16); ctx.lineTo(W * 0.5 + r * 0.2, gy);
    ctx.lineTo(W * 0.5 + r * 0.62, gy); ctx.stroke();
    this.gauge(ctx, W * 0.605, gy, r, 'HEADING', String(heading).padStart(3, '0') + '°', heading / 360, '#4cc9f0');
    this.gauge(ctx, W * 0.73, gy, r, 'FUEL', Math.round(p.fuel) + '%', p.fuel / 100, p.fuel < 20 ? '#ff5964' : '#95d5b2');
    // Yoke.
    ctx.save();
    ctx.translate(W * 0.5, H * 1.02);
    ctx.rotate(p.roll * 0.9);
    ctx.strokeStyle = '#0b0f14'; ctx.lineWidth = H * 0.028; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(0, 0, W * 0.085, Math.PI * 1.12, Math.PI * 1.88); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, -H * 0.01); ctx.lineTo(0, H * 0.1); ctx.stroke();
    ctx.restore();
    // Warning lamps.
    const lamps = [
      ['STALL', p.stalled, '#ff5964'],
      ['TERRAIN', state.terrainWarning, '#ffb703'],
      ['GEAR·FLOATS', true, '#3ef2c5'],
      ['MAIL', p.cargo > 0, '#ffd166'],
    ];
    lamps.forEach(([label, on, colour], i) => {
      const x = W * (0.335 + i * 0.11), y = H * 0.785;
      roundRect(ctx, x - 52, y - 13, 104, 26, 7);
      ctx.fillStyle = on ? colour : 'rgba(70,90,110,0.55)'; ctx.fill();
      ctx.fillStyle = on ? '#10202f' : '#9db4c4';
      ctx.font = '800 13px system-ui, sans-serif'; ctx.textAlign = 'center';
      ctx.fillText(label, x, y + 4.5);
    });
  }

  tape(ctx, x, y, w, h, title, value, unit, colour) {
    roundRect(ctx, x, y, w, h, 14);
    ctx.fillStyle = 'rgba(6,22,36,0.72)'; ctx.fill();
    ctx.strokeStyle = colour; ctx.lineWidth = 2; ctx.stroke();
    ctx.textAlign = 'center';
    ctx.fillStyle = colour;
    ctx.font = '800 14px system-ui, sans-serif';
    ctx.fillText(title, x + w / 2, y + 24);
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 40px system-ui, sans-serif';
    ctx.fillText(value, x + w / 2, y + 68);
    ctx.fillStyle = '#bfe3f2';
    ctx.font = '700 15px system-ui, sans-serif';
    ctx.fillText(unit, x + w / 2, y + 92);
  }

  drawHud(state) {
    const ctx = this.ctx, p = state.plane, W = this.W, H = this.H;
    const knots = Math.round(p.speed * KNOTS);
    const feet = Math.round(p.altitude * FEET);
    const heading = headingDegrees(p.heading);
    // Compass tape across the top.
    const tapeW = Math.min(620, W * 0.52), tapeX = (W - tapeW) / 2;
    roundRect(ctx, tapeX, 14, tapeW, 52, 14);
    ctx.fillStyle = 'rgba(6,22,36,0.72)'; ctx.fill();
    ctx.strokeStyle = '#3ef2c5'; ctx.lineWidth = 2; ctx.stroke();
    ctx.save();
    roundRect(ctx, tapeX, 14, tapeW, 52, 14); ctx.clip();
    ctx.textAlign = 'center';
    for (let d = -70; d <= 70; d += 5) {
      const deg = ((Math.round((heading + d) / 10) * 10) % 360 + 360) % 360;
      const offset = ((deg - heading + 540) % 360) - 180;
      if (Math.abs(offset) > 65) continue;
      const x = W / 2 + offset * (tapeW / 130);
      ctx.strokeStyle = 'rgba(200,235,255,0.8)'; ctx.lineWidth = deg % 30 === 0 ? 3 : 1.5;
      ctx.beginPath(); ctx.moveTo(x, 48); ctx.lineTo(x, deg % 30 === 0 ? 30 : 40); ctx.stroke();
      if (deg % 30 === 0) {
        ctx.fillStyle = '#ffffff';
        ctx.font = '800 17px system-ui, sans-serif';
        ctx.fillText(deg % 90 === 0 ? compassPoint(deg) : String(deg / 10).padStart(2, '0'), x, 27);
      }
    }
    ctx.restore();
    ctx.fillStyle = '#ffd60a';
    ctx.beginPath(); ctx.moveTo(W / 2 - 10, 66); ctx.lineTo(W / 2 + 10, 66); ctx.lineTo(W / 2, 80); ctx.closePath(); ctx.fill();
    roundRect(ctx, W / 2 - 62, 82, 124, 34, 9);
    ctx.fillStyle = 'rgba(6,22,36,0.8)'; ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 22px system-ui, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(`HDG ${String(Math.round(heading)).padStart(3, '0')}°`, W / 2, 107);
    // Speed and altitude tapes.
    this.tape(ctx, 18, H * 0.3, 128, 104, 'AIRSPEED', String(knots), 'KNOTS', '#3ef2c5');
    this.tape(ctx, W - 146, H * 0.3, 128, 104, 'ALTITUDE', feet.toLocaleString('en-US'), 'FEET', '#ffd166');
    const vs = Math.round(p.vertical * FEET * 60 / 100) * 100;
    roundRect(ctx, W - 146, H * 0.3 + 114, 128, 40, 10);
    ctx.fillStyle = 'rgba(6,22,36,0.72)'; ctx.fill();
    ctx.fillStyle = vs >= 0 ? '#95d5b2' : '#ffb703';
    ctx.font = '800 17px system-ui, sans-serif';
    ctx.fillText(`${vs >= 0 ? '▲' : '▼'} ${Math.abs(vs).toLocaleString('en-US')} fpm`, W - 82, H * 0.3 + 140);
    // Throttle bar under the speed tape.
    roundRect(ctx, 18, H * 0.3 + 114, 128, 22, 8);
    ctx.fillStyle = 'rgba(6,22,36,0.72)'; ctx.fill();
    roundRect(ctx, 22, H * 0.3 + 118, 120 * p.throttle, 14, 6);
    ctx.fillStyle = p.throttle > 0.85 ? '#ff8500' : '#3ef2c5'; ctx.fill();
    ctx.fillStyle = '#ffffff'; ctx.font = '800 13px system-ui, sans-serif';
    ctx.fillText(`THR ${Math.round(p.throttle * 100)}%`, 82, H * 0.3 + 129);
    if (state.camera !== 'cockpit') {
    // Route / gate progress, bottom left.
    const total = state.course.gates.length;
    roundRect(ctx, 18, H - 118, 372, 100, 16);
    ctx.fillStyle = 'rgba(6,22,36,0.74)'; ctx.fill();
    ctx.strokeStyle = 'rgba(142,202,230,0.7)'; ctx.lineWidth = 2; ctx.stroke();
    ctx.textAlign = 'left';
    ctx.fillStyle = '#ffd166'; ctx.font = '900 19px system-ui, sans-serif';
    ctx.fillText(`${state.mode.icon} ${state.mode.name.toUpperCase()}`, 36, H - 88);
    ctx.fillStyle = '#ffffff'; ctx.font = '700 15px system-ui, sans-serif';
    ctx.fillText(`${state.route.name} · ${state.route.from} → ${state.route.to}`, 36, H - 64);
    roundRect(ctx, 36, H - 52, 336, 14, 7);
    ctx.fillStyle = 'rgba(255,255,255,0.18)'; ctx.fill();
    roundRect(ctx, 36, H - 52, 336 * clamp(state.gateIndex / Math.max(1, total), 0, 1), 14, 7);
    ctx.fillStyle = '#3ef2c5'; ctx.fill();
    ctx.fillStyle = '#dff6ff'; ctx.font = '800 14px system-ui, sans-serif';
    ctx.fillText(state.mode.id === 'free' ? 'Free flight — explore!' : `Gate ${Math.min(state.gateIndex + 1, total)} / ${total}`, 36, H - 26);
    // Score block, bottom right.
    roundRect(ctx, W - 348, H - 118, 330, 100, 16);
    ctx.fillStyle = 'rgba(6,22,36,0.74)'; ctx.fill();
    ctx.strokeStyle = 'rgba(142,202,230,0.7)'; ctx.stroke();
    ctx.textAlign = 'right';
    ctx.fillStyle = '#ffd166'; ctx.font = '900 24px system-ui, sans-serif';
    ctx.fillText(`★ ${state.score.toLocaleString('en-US')}`, W - 36, H - 84);
    ctx.fillStyle = '#ffffff'; ctx.font = '700 16px system-ui, sans-serif';
    const mins = Math.floor(state.elapsed / 60), secs = Math.floor(state.elapsed % 60);
    ctx.fillText(`⏱ ${mins}:${String(secs).padStart(2, '0')}   ✉ cargo ${p.cargo}   ⛽ ${Math.round(p.fuel)}%`, W - 36, H - 58);
    ctx.fillStyle = '#bfe3f2'; ctx.font = '700 14px system-ui, sans-serif';
    ctx.fillText(`${state.aircraft.name} · ${state.weather.name} · wind ${state.windLabel}${state.combo > 1 ? ` · COMBO ×${state.combo}` : ''}`, W - 36, H - 34);
    }
    // Next-gate target marker with distance.
    const gate = state.course.gates[state.gateIndex];
    if (gate && state.mode.id !== 'free') {
      const pt = this.project(state, gate.x, gate.y, gate.altitude);
      const dist = Math.hypot(p.x - gate.x, p.y - gate.y);
      const mx = pt ? clamp(pt.x, 90, W - 90) : W / 2;
      const my = pt ? clamp(pt.y, 140, H - 170) : H * 0.4;
      ctx.save(); ctx.translate(mx, my); ctx.rotate(Math.PI / 4);
      ctx.strokeStyle = '#3ef2c5'; ctx.lineWidth = 4;
      ctx.strokeRect(-15, -15, 30, 30);
      ctx.restore();
      ctx.fillStyle = '#ffffff'; ctx.font = '900 19px system-ui, sans-serif'; ctx.textAlign = 'center';
      ctx.fillText(`${(dist / 1000).toFixed(1)} km`, mx, my + 44);
    }
    // Warnings and centre message.
    if (p.stalled) this.banner('⚠ STALL — nose down, add power', '#ff5964');
    else if (state.terrainWarning) this.banner('⚠ TERRAIN — climb!', '#ffb703');
    if (state.message && state.time < state.messageUntil) {
      ctx.font = '900 34px system-ui, sans-serif'; ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(6,22,36,0.65)';
      const w = ctx.measureText(state.message).width + 56;
      roundRect(ctx, W / 2 - w / 2, H * 0.17, w, 56, 16); ctx.fill();
      ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.fillText(state.message, W / 2, H * 0.17 + 39);
    }
    // Minimap, top right.
    this.drawMinimap(state);
  }

  banner(text, colour) {
    const ctx = this.ctx;
    if (Math.floor(performance.now() / 420) % 2 === 0) return;
    ctx.font = '900 26px system-ui, sans-serif'; ctx.textAlign = 'center';
    const w = ctx.measureText(text).width + 48;
    roundRect(ctx, this.W / 2 - w / 2, this.H * 0.24, w, 46, 13);
    ctx.fillStyle = 'rgba(60,8,16,0.82)'; ctx.fill();
    ctx.strokeStyle = colour; ctx.lineWidth = 3; ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.fillText(text, this.W / 2, this.H * 0.24 + 32);
  }

  drawMinimap(state) {
    const ctx = this.ctx, W = this.W;
    const size = 168, x = W - size - 18, y = 14;
    roundRect(ctx, x, y, size, size, 16);
    ctx.fillStyle = 'rgba(6,26,42,0.78)'; ctx.fill();
    ctx.strokeStyle = 'rgba(142,202,230,0.8)'; ctx.lineWidth = 2; ctx.stroke();
    ctx.save();
    roundRect(ctx, x, y, size, size, 16); ctx.clip();
    const p = state.plane;
    const range = 16000;
    const toMap = (wx, wy) => {
      const dx = wx - p.x, dy = wy - p.y;
      const sin = Math.sin(p.heading), cos = Math.cos(p.heading);
      const fwd = dx * sin + dy * cos, right = dx * cos - dy * sin;
      return [x + size / 2 + (right / range) * size, y + size * 0.72 - (fwd / range) * size];
    };
    // Course line and gates.
    ctx.strokeStyle = 'rgba(62,242,197,0.55)'; ctx.lineWidth = 2.5;
    ctx.beginPath();
    state.course.gates.forEach((g, i) => {
      const [gx, gy] = toMap(g.x, g.y);
      if (i === 0) ctx.moveTo(gx, gy); else ctx.lineTo(gx, gy);
    });
    ctx.stroke();
    state.course.gates.forEach((g, i) => {
      const [gx, gy] = toMap(g.x, g.y);
      ctx.beginPath(); ctx.arc(gx, gy, i === state.gateIndex ? 6 : 3, 0, Math.PI * 2);
      ctx.fillStyle = i < state.gateIndex ? '#3ef2c5' : i === state.gateIndex ? '#ffd60a' : 'rgba(255,255,255,0.75)';
      ctx.fill();
    });
    const [sx, sy] = toMap(state.strip.x, state.strip.y);
    ctx.fillStyle = '#ffd166'; ctx.font = '16px system-ui, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('⚓', sx, sy + 5);
    // Plane arrow.
    ctx.save();
    ctx.translate(x + size / 2, y + size * 0.72);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.moveTo(0, -13); ctx.lineTo(9, 10); ctx.lineTo(0, 4); ctx.lineTo(-9, 10); ctx.closePath(); ctx.fill();
    ctx.restore();
    ctx.restore();
    ctx.fillStyle = '#bfe3f2'; ctx.font = '800 12px system-ui, sans-serif'; ctx.textAlign = 'left';
    ctx.fillText('ROUTE MAP', x + 12, y + 20);
  }
}
