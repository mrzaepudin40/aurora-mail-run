// Menu screens drawn over the live flight scene: title, hangar (aircraft +
// liveries), route board, mode select, help, pause and results. Every button
// registers a click region; keyboard shortcuts mirror the same actions.

import { AIRCRAFT, ROUTES, MODES, LIVERIES, BIOMES, catalogueSummary, GAME_TITLE, GAME_TAGLINE } from './data.js';
import { roundRect } from './render.js';

export class Menus {
  constructor() { this.regions = []; }

  button(ctx, x, y, w, h, label, action, opts = {}) {
    const { fill = 'rgba(10,34,54,0.88)', stroke = '#3ef2c5', text = '#ffffff', font = 20 } = opts;
    roundRect(ctx, x, y, w, h, 14);
    ctx.fillStyle = fill; ctx.fill();
    ctx.strokeStyle = stroke; ctx.lineWidth = opts.strong ? 3.5 : 2; ctx.stroke();
    ctx.fillStyle = text;
    ctx.font = `800 ${font}px system-ui, sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(label, x + w / 2, y + h / 2 + 1);
    ctx.textBaseline = 'alphabetic';
    this.regions.push({ x, y, w, h, action });
  }

  panel(ctx, W, H, title, subtitle) {
    ctx.fillStyle = 'rgba(4,16,28,0.62)';
    ctx.fillRect(0, 0, W, H);
    const pw = Math.min(1080, W * 0.92), ph = Math.min(640, H * 0.9);
    const px = (W - pw) / 2, py = (H - ph) / 2;
    roundRect(ctx, px, py, pw, ph, 26);
    ctx.fillStyle = 'rgba(7,26,43,0.94)'; ctx.fill();
    ctx.strokeStyle = '#3ef2c5'; ctx.lineWidth = 2.5; ctx.stroke();
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd166';
    ctx.font = '900 40px system-ui, sans-serif';
    ctx.fillText(title, W / 2, py + 58);
    if (subtitle) {
      ctx.fillStyle = '#bfe3f2';
      ctx.font = '600 18px system-ui, sans-serif';
      ctx.fillText(subtitle, W / 2, py + 88);
    }
    return { px, py, pw, ph };
  }

  draw(ctx, W, H, state) {
    this.regions = [];
    if (state.screen === 'title') this.drawTitle(ctx, W, H, state);
    else if (state.screen === 'hangar') this.drawHangar(ctx, W, H, state);
    else if (state.screen === 'routes') this.drawRoutes(ctx, W, H, state);
    else if (state.screen === 'modes') this.drawModes(ctx, W, H, state);
    else if (state.screen === 'help') this.drawHelp(ctx, W, H, state);
    else if (state.screen === 'pause') this.drawPause(ctx, W, H, state);
    else if (state.screen === 'results') this.drawResults(ctx, W, H, state);
  }

  drawTitle(ctx, W, H, state) {
    ctx.textAlign = 'center';
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.65)'; ctx.shadowBlur = 18; ctx.shadowOffsetY = 5;
    ctx.fillStyle = '#ffffff';
    ctx.font = `900 ${Math.min(96, W * 0.078)}px system-ui, sans-serif`;
    ctx.fillText('✉ ' + GAME_TITLE, W / 2, H * 0.2);
    ctx.shadowBlur = 10;
    ctx.fillStyle = '#ffd166';
    ctx.font = '700 25px system-ui, sans-serif';
    ctx.fillText(GAME_TAGLINE, W / 2, H * 0.2 + 46);
    ctx.fillStyle = '#dff6ff';
    ctx.font = '800 20px system-ui, sans-serif';
    ctx.fillText(catalogueSummary(), W / 2, H * 0.2 + 84);
    ctx.restore();
    const bw = 340, bx = W / 2 - bw / 2;
    let by = H * 0.46;
    this.button(ctx, bx, by, bw, 62, '▶  FLY THE MAIL RUN', 'fly', { fill: '#0d7a5f', stroke: '#3ef2c5', font: 24, strong: true });
    by += 76;
    this.button(ctx, bx, by, bw, 54, `🛩  Hangar — ${state.aircraft.name}`, 'hangar');
    by += 66;
    this.button(ctx, bx, by, bw, 54, `🗺  Route — ${state.route.name}`, 'routes');
    by += 66;
    this.button(ctx, bx, by, bw, 54, `${state.mode.icon}  Mode — ${state.mode.name}`, 'modes');
    by += 66;
    this.button(ctx, bx, by, bw, 54, '⌨  Controls & help', 'help');
    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    ctx.font = '700 17px system-ui, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('WASD / arrows or mouse to fly · Shift/Ctrl throttle · C camera · Space drop cargo · P pause', W / 2, H - 30);
  }

  drawHangar(ctx, W, H, state) {
    const { px, py, pw, ph } = this.panel(ctx, W, H, '🛩 THE HANGAR', 'Twelve seaplanes, thirty-six liveries — pick your mailplane');
    const cols = 4, cardW = (pw - 70) / cols, cardH = 130;
    AIRCRAFT.forEach((plane, i) => {
      const x = px + 26 + (i % cols) * (cardW + 6);
      const y = py + 104 + Math.floor(i / cols) * (cardH + 9);
      const selected = plane.id === state.aircraft.id;
      roundRect(ctx, x, y, cardW, cardH, 16);
      ctx.fillStyle = selected ? 'rgba(13,90,70,0.95)' : 'rgba(16,44,68,0.95)'; ctx.fill();
      ctx.strokeStyle = selected ? '#ffd60a' : 'rgba(142,202,230,0.6)';
      ctx.lineWidth = selected ? 3.5 : 2; ctx.stroke();
      // Mini plane portrait.
      ctx.save(); ctx.translate(x + cardW / 2, y + 40); ctx.scale(0.78, 0.78);
      ctx.fillStyle = plane.paint.wing;
      ctx.beginPath(); ctx.moveTo(-74, 6); ctx.lineTo(74, 6); ctx.lineTo(58, 22); ctx.lineTo(-58, 22); ctx.closePath(); ctx.fill();
      ctx.fillStyle = plane.paint.body;
      ctx.beginPath(); ctx.ellipse(0, 4, 22, 34, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = plane.paint.accent;
      ctx.beginPath(); ctx.ellipse(0, -26, 13, 9, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = plane.paint.glass;
      ctx.beginPath(); ctx.ellipse(0, -8, 13, 17, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = plane.paint.accent;
      ctx.fillRect(-52, 34, 30, 10); ctx.fillRect(22, 34, 30, 10);
      ctx.restore();
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ffffff'; ctx.font = '900 19px system-ui, sans-serif';
      ctx.fillText(plane.name, x + cardW / 2, y + 88);
      ctx.fillStyle = '#ffd166'; ctx.font = '700 14px system-ui, sans-serif';
      ctx.fillText(plane.role, x + cardW / 2, y + 106);
      ctx.fillStyle = '#bfe3f2'; ctx.font = '600 13px system-ui, sans-serif';
      ctx.fillText(`SPD ${Math.round(plane.speed * 100)} · AGI ${Math.round(plane.agility * 100)} · CARGO ${plane.cargo}`, x + cardW / 2, y + 122);
      this.regions.push({ x, y, w: cardW, h: cardH, action: 'aircraft:' + plane.id });
    });
    const ly = py + ph - 76;
    ctx.fillStyle = '#ffffff'; ctx.font = '800 18px system-ui, sans-serif'; ctx.textAlign = 'left';
    ctx.fillText(`Livery: ${LIVERIES[state.liveryIndex]}`, px + 30, ly + 34);
    this.button(ctx, px + pw - 430, ly, 180, 52, '◀ Livery', 'livery-prev');
    this.button(ctx, px + pw - 236, ly, 206, 52, '✔ Done', 'title', { fill: '#0d7a5f', strong: true });
  }

  drawRoutes(ctx, W, H, state) {
    const { px, py, pw, ph } = this.panel(ctx, W, H, '🗺 ROUTE BOARD', 'Eighteen lighthouse routes — dawn fjords to the aurora crown');
    const cols = 2, cardW = (pw - 64) / cols, cardH = 45;
    ROUTES.forEach((route, i) => {
      const x = px + 24 + (i % cols) * (cardW + 16);
      const y = py + 102 + Math.floor(i / cols) * (cardH + 6);
      const selected = route.id === state.route.id;
      roundRect(ctx, x, y, cardW, cardH, 13);
      ctx.fillStyle = selected ? 'rgba(13,90,70,0.95)' : 'rgba(16,44,68,0.92)'; ctx.fill();
      ctx.strokeStyle = selected ? '#ffd60a' : 'rgba(142,202,230,0.55)';
      ctx.lineWidth = selected ? 3 : 1.8; ctx.stroke();
      // Biome sky swatch.
      const biome = BIOMES[route.biome];
      const grad = ctx.createLinearGradient(x, y, x, y + cardH);
      grad.addColorStop(0, biome.sky[0]); grad.addColorStop(0.6, biome.sky[1]); grad.addColorStop(1, biome.water);
      roundRect(ctx, x + 10, y + 9, 52, cardH - 18, 9);
      ctx.fillStyle = grad; ctx.fill();
      ctx.beginPath(); ctx.arc(x + 42, y + 22, 7, 0, Math.PI * 2);
      ctx.fillStyle = biome.sun; ctx.fill();
      ctx.textAlign = 'left';
      ctx.fillStyle = '#ffffff'; ctx.font = '900 18px system-ui, sans-serif';
      ctx.fillText(route.name, x + 76, y + 20);
      ctx.fillStyle = '#bfe3f2'; ctx.font = '600 13.5px system-ui, sans-serif';
      ctx.fillText(`${route.from} → ${route.to} · ${route.legs} gates · ${biome.label}`, x + 76, y + 38);
      this.regions.push({ x, y, w: cardW, h: cardH, action: 'route:' + route.id });
    });
    this.button(ctx, px + pw - 236, py + ph - 70, 206, 52, '✔ Done', 'title', { fill: '#0d7a5f', strong: true });
  }

  drawModes(ctx, W, H, state) {
    const { px, py, pw, ph } = this.panel(ctx, W, H, '✉ CHOOSE YOUR DUTY', 'Eight ways to earn your wings on the lighthouse line');
    const cols = 4, cardW = (pw - 88) / cols, cardH = 196;
    MODES.forEach((mode, i) => {
      const x = px + 26 + (i % cols) * (cardW + 12);
      const y = py + 118 + Math.floor(i / cols) * (cardH + 14);
      const selected = mode.id === state.mode.id;
      roundRect(ctx, x, y, cardW, cardH, 18);
      ctx.fillStyle = selected ? 'rgba(13,90,70,0.95)' : 'rgba(16,44,68,0.95)'; ctx.fill();
      ctx.strokeStyle = selected ? '#ffd60a' : 'rgba(142,202,230,0.6)';
      ctx.lineWidth = selected ? 3.5 : 2; ctx.stroke();
      ctx.textAlign = 'center';
      ctx.font = '54px system-ui, sans-serif';
      ctx.fillText(mode.icon, x + cardW / 2, y + 72);
      ctx.fillStyle = '#ffffff'; ctx.font = '900 23px system-ui, sans-serif';
      ctx.fillText(mode.name, x + cardW / 2, y + 112);
      ctx.fillStyle = '#bfe3f2'; ctx.font = '600 15px system-ui, sans-serif';
      wrapText(ctx, mode.desc, x + cardW / 2, y + 140, cardW - 36, 20);
      this.regions.push({ x, y, w: cardW, h: cardH, action: 'mode:' + mode.id });
    });
    this.button(ctx, px + pw - 236, py + ph - 70, 206, 52, '✔ Done', 'title', { fill: '#0d7a5f', strong: true });
  }

  drawHelp(ctx, W, H, state) {
    const { px, py, pw, ph } = this.panel(ctx, W, H, '⌨ CONTROLS', 'Keyboard and mouse, no install, works offline');
    const rows = [
      ['W / S or ↑ / ↓', 'Pitch down / up (mouse move also steers)'],
      ['A / D or ← / →', 'Bank left / right — banking turns the plane'],
      ['Shift / Ctrl', 'Throttle up / down (or mouse wheel)'],
      ['Space', 'Drop a mail crate (Rescue Drop target ring)'],
      ['C', 'Camera: chase → cockpit → wing'],
      ['B', 'Water brake while floating'],
      ['M', 'Mute / unmute the sound deck'],
      ['P or Esc', 'Pause'],
      ['R', 'Restart the route'],
      ['Enter', 'Take off from any menu'],
    ];
    ctx.textAlign = 'left';
    rows.forEach(([key, desc], i) => {
      const y = py + 142 + i * 40;
      roundRect(ctx, px + 70, y - 26, 230, 34, 9);
      ctx.fillStyle = 'rgba(255,209,102,0.16)'; ctx.fill();
      ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 1.6; ctx.stroke();
      ctx.fillStyle = '#ffd166'; ctx.font = '800 17px system-ui, sans-serif';
      ctx.fillText(key, px + 88, y - 3);
      ctx.fillStyle = '#eaf6ff'; ctx.font = '600 18px system-ui, sans-serif';
      ctx.fillText(desc, px + 330, y - 3);
    });
    ctx.fillStyle = '#bfe3f2'; ctx.font = '600 16px system-ui, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('Thread the glowing gates in order, ride golden thermals to climb, then land gently on the lighthouse water strip.', W / 2, py + ph - 92);
    this.button(ctx, W / 2 - 110, py + ph - 72, 220, 52, '✔ Back', 'title', { fill: '#0d7a5f', strong: true });
  }

  drawPause(ctx, W, H, state) {
    const { py } = this.panel(ctx, W, H, '⏸ PAUSED', `${state.route.name} · gate ${state.gateIndex + 1} · score ${state.score.toLocaleString('en-US')}`);
    const bw = 340, bx = W / 2 - bw / 2;
    let by = py + 150;
    this.button(ctx, bx, by, bw, 58, '▶ Resume flight', 'resume', { fill: '#0d7a5f', strong: true, font: 22 });
    by += 74;
    this.button(ctx, bx, by, bw, 54, '↻ Restart route', 'restart');
    by += 68;
    this.button(ctx, bx, by, bw, 54, '🛩 Change aircraft / route', 'title');
    by += 68;
    this.button(ctx, bx, by, bw, 54, state.muted ? '🔇 Sound: off' : '🔊 Sound: on', 'mute');
  }

  drawResults(ctx, W, H, state) {
    const r = state.results || {};
    const { py, ph } = this.panel(ctx, W, H, r.title || '✉ DELIVERY COMPLETE', r.subtitle || '');
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd60a';
    ctx.font = '900 64px system-ui, sans-serif';
    ctx.fillText('★ ' + (r.score || 0).toLocaleString('en-US'), W / 2, py + 176);
    ctx.font = '44px system-ui, sans-serif';
    ctx.fillText('★★★'.slice(0, r.stars || 1) + '☆☆☆'.slice(0, 3 - (r.stars || 1)), W / 2, py + 228);
    ctx.fillStyle = '#eaf6ff'; ctx.font = '600 20px system-ui, sans-serif';
    (r.lines || []).forEach((line, i) => ctx.fillText(line, W / 2, py + 282 + i * 34));
    if (r.rivals && r.rivals.length) {
      ctx.fillStyle = '#ffd166'; ctx.font = '900 19px system-ui, sans-serif';
      ctx.fillText('— REGATTA BOARD —', W / 2, py + 282 + (r.lines || []).length * 34 + 16);
      ctx.font = '600 17px system-ui, sans-serif';
      r.rivals.forEach((row, i) => {
        ctx.fillStyle = row.you ? '#3ef2c5' : '#bfe3f2';
        ctx.fillText(`${i + 1}. ${row.name} — ${row.score.toLocaleString('en-US')}`, W / 2,
          py + 282 + (r.lines || []).length * 34 + 48 + i * 26);
      });
    }
    const bw = 300;
    this.button(ctx, W / 2 - bw - 12, py + ph - 76, bw, 56, '↻ Fly it again', 'restart', { fill: '#0d7a5f', strong: true, font: 21 });
    this.button(ctx, W / 2 + 12, py + ph - 76, bw, 56, '🗺 Route board', 'routes', { font: 21 });
  }

  click(x, y) {
    for (let i = this.regions.length - 1; i >= 0; i--) {
      const r = this.regions[i];
      if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) return r.action;
    }
    return null;
  }
}

export function wrapText(ctx, text, cx, y, maxWidth, lineHeight) {
  const words = text.split(' ');
  let line = '', yy = y;
  for (const word of words) {
    const test = line ? line + ' ' + word : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      ctx.fillText(line, cx, yy);
      line = word; yy += lineHeight;
    } else line = test;
  }
  if (line) ctx.fillText(line, cx, yy);
  return yy;
}
