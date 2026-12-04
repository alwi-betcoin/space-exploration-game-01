// Starlight Survey — drawing only.
// One job: paint the sector, the ship, the HUD and the screens from world state.
// Nothing here changes the simulation; it only reads it.

import {
  FIELD_HEIGHT,
  FIELD_WIDTH,
  PALETTE,
  SCAN_RANGE,
  STATION_RANGE,
  WORLD_HEIGHT,
  WORLD_WIDTH,
} from './config.js';
import { formatClock, nearestPlanet, totalCargo } from './world.js';

export function cameraFor(world) {
  const ship = world.ship;
  const zoom = 0.92;
  const viewW = FIELD_WIDTH / zoom;
  const viewH = FIELD_HEIGHT / zoom;
  const cx = Math.max(viewW / 2, Math.min(WORLD_WIDTH - viewW / 2, ship.x));
  const cy = Math.max(viewH / 2, Math.min(WORLD_HEIGHT - viewH / 2, ship.y));
  return { zoom, cx, cy, left: cx - viewW / 2, top: cy - viewH / 2 };
}

function toScreen(cam, x, y) {
  return { x: (x - cam.left) * cam.zoom, y: (y - cam.top) * cam.zoom };
}

export function render(ctx, world) {
  ctx.clearRect(0, 0, FIELD_WIDTH, FIELD_HEIGHT);
  const cam = cameraFor(world);
  drawSpace(ctx, world, cam);
  drawStation(ctx, world, cam);
  for (const p of world.planets) drawPlanet(ctx, world, cam, p);
  drawAsteroids(ctx, world, cam);
  drawShip(ctx, world, cam);
  drawScan(ctx, world, cam);
  drawNavTarget(ctx, world, cam);
  if (world.status === 'playing' || world.status === 'paused' || world.status === 'title') drawHud(ctx, world);
  drawMinimap(ctx, world);
  drawLog(ctx, world);
  drawBanner(ctx, world);
  if (world.status === 'title') drawTitle(ctx, world);
  if (world.status === 'paused') drawPaused(ctx);
  if (world.status === 'complete' || world.status === 'failed') drawEnd(ctx, world);
}

function drawSpace(ctx, world, cam) {
  const g = ctx.createLinearGradient(0, 0, 0, FIELD_HEIGHT);
  g.addColorStop(0, PALETTE.spaceEdge);
  g.addColorStop(1, PALETTE.space);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, FIELD_WIDTH, FIELD_HEIGHT);
  for (const n of world.nebulas) {
    const s = toScreen(cam, n.x, n.y);
    const r = n.radius * cam.zoom;
    if (s.x < -r || s.x > FIELD_WIDTH + r || s.y < -r || s.y > FIELD_HEIGHT + r) continue;
    const colors = [PALETTE.nebulaA, PALETTE.nebulaB, PALETTE.nebulaC];
    const grad = ctx.createRadialGradient(s.x, s.y, 0, s.x, s.y, r);
    grad.addColorStop(0, colors[n.hue] + '55');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(s.x, s.y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const st of world.stars) {
    const s = toScreen(cam, st.x, st.y);
    if (s.x < 0 || s.x > FIELD_WIDTH || s.y < 0 || s.y > FIELD_HEIGHT) continue;
    const tw = 0.55 + 0.45 * Math.sin(world.time * 1.4 + st.twinkle);
    ctx.globalAlpha = tw;
    ctx.fillStyle = PALETTE.star;
    ctx.fillRect(s.x, s.y, st.size, st.size);
  }
  ctx.globalAlpha = 1;
}

function drawPlanet(ctx, world, cam, p) {
  const s = toScreen(cam, p.x, p.y);
  const r = p.radius * cam.zoom;
  if (s.x < -r - 90 || s.x > FIELD_WIDTH + r + 90 || s.y < -r - 90 || s.y > FIELD_HEIGHT + r + 90) return;
  if (p.ring) {
    ctx.strokeStyle = 'rgba(238,243,255,0.35)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(s.x, s.y, r * 1.7, r * 0.45, -0.35, 0, Math.PI * 2);
    ctx.stroke();
  }
  const grad = ctx.createRadialGradient(s.x - r * 0.35, s.y - r * 0.35, r * 0.1, s.x, s.y, r);
  grad.addColorStop(0, p.color2);
  grad.addColorStop(1, p.color);
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(s.x, s.y, r, 0, Math.PI * 2);
  ctx.fill();
  // Surface marks so each world reads as a place, not a ball.
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.beginPath();
  ctx.arc(s.x + r * 0.3, s.y + r * 0.25, r * 0.28, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(s.x - r * 0.4, s.y - r * 0.15, r * 0.18, 0, Math.PI * 2);
  ctx.fill();
  if (p.scanned) {
    ctx.strokeStyle = PALETTE.green;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(s.x, s.y, r + 6, 0, Math.PI * 2);
    ctx.stroke();
  }
  // Name label, always legible.
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  const label = p.scanned ? `${p.name} ✓` : p.name;
  ctx.fillText(label, s.x + 1, s.y - r - 9);
  ctx.fillStyle = p.scanned ? PALETTE.green : PALETTE.text;
  ctx.fillText(label, s.x, s.y - r - 10);
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillStyle = PALETTE.textDim;
  ctx.fillText(p.scanned ? p.resource : 'Uncharted', s.x, s.y - r - 26);
}

function drawStation(ctx, world, cam) {
  const s = toScreen(cam, world.station.x, world.station.y);
  const r = world.station.radius * cam.zoom;
  ctx.strokeStyle = PALETTE.hud;
  ctx.lineWidth = 2;
  ctx.setLineDash([8, 6]);
  ctx.beginPath();
  ctx.arc(s.x, s.y, STATION_RANGE * cam.zoom, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = '#c8a24a';
  ctx.fillRect(s.x - r * 0.7, s.y - 4, r * 1.4, 8);
  ctx.fillRect(s.x - 4, s.y - r * 0.7, 8, r * 1.4);
  ctx.fillStyle = PALETTE.hud;
  ctx.beginPath();
  ctx.arc(s.x, s.y, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.font = 'bold 14px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.hud;
  ctx.fillText('SURVEY STATION — REFUEL', s.x, s.y - r - 14);
}

function drawAsteroids(ctx, world, cam) {
  ctx.fillStyle = '#7a7268';
  ctx.strokeStyle = '#4c463e';
  ctx.lineWidth = 1.5;
  for (const a of world.asteroids) {
    const s = toScreen(cam, a.x, a.y);
    const r = a.radius * cam.zoom;
    if (s.x < -r || s.x > FIELD_WIDTH + r || s.y < -r || s.y > FIELD_HEIGHT + r) continue;
    ctx.beginPath();
    for (let i = 0; i < 7; i++) {
      const ang = a.rot + (i / 7) * Math.PI * 2;
      const rr = r * (0.8 + 0.25 * Math.sin(i * 2.7 + a.rot));
      const px = s.x + Math.cos(ang) * rr;
      const py = s.y + Math.sin(ang) * rr;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
}

function drawShip(ctx, world, cam) {
  const s = toScreen(cam, world.ship.x, world.ship.y);
  const ship = world.ship;
  ctx.save();
  ctx.translate(s.x, s.y);
  ctx.rotate(ship.angle);
  if (ship.thrusting) {
    const flick = 14 + Math.random() * 10;
    const grad = ctx.createLinearGradient(-10, 0, -10 - flick, 0);
    grad.addColorStop(0, '#ffd76a');
    grad.addColorStop(1, 'rgba(255,90,40,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(-10, -5);
    ctx.lineTo(-10 - flick, 0);
    ctx.lineTo(-10, 5);
    ctx.closePath();
    ctx.fill();
  }
  // Distinct survey-ship silhouette: dart nose, swept wings, survey dish.
  ctx.fillStyle = '#e8eefc';
  ctx.beginPath();
  ctx.moveTo(18, 0);
  ctx.lineTo(-8, -11);
  ctx.lineTo(-4, -4);
  ctx.lineTo(-12, -3);
  ctx.lineTo(-12, 3);
  ctx.lineTo(-4, 4);
  ctx.lineTo(-8, 11);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = PALETTE.cyan;
  ctx.beginPath();
  ctx.arc(6, 0, 3.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#9fb2d8';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(-6, 0, 6, Math.PI * 0.4, Math.PI * 1.6);
  ctx.stroke();
  ctx.restore();
}

function drawNavTarget(ctx, world, cam) {
  if (!world.navTarget) return;
  const s = toScreen(cam, world.navTarget.x, world.navTarget.y);
  ctx.strokeStyle = 'rgba(110,231,255,0.8)';
  ctx.lineWidth = 2;
  const r = 12 + 2 * Math.sin(world.time * 4);
  ctx.beginPath();
  ctx.arc(s.x, s.y, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(s.x - r - 6, s.y);
  ctx.lineTo(s.x - r + 2, s.y);
  ctx.moveTo(s.x + r - 2, s.y);
  ctx.lineTo(s.x + r + 6, s.y);
  ctx.moveTo(s.x, s.y - r - 6);
  ctx.lineTo(s.x, s.y - r + 2);
  ctx.moveTo(s.x, s.y + r - 2);
  ctx.lineTo(s.x, s.y + r + 6);
  ctx.stroke();
}

function drawScan(ctx, world, cam) {
  if (!world.scanTarget) return;
  const p = world.scanTarget;
  const s = toScreen(cam, p.x, p.y);
  const r = (p.radius + SCAN_RANGE * world.scanProgress) * cam.zoom;
  ctx.strokeStyle = `rgba(110,231,255,${0.9 - world.scanProgress * 0.4})`;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(s.x, s.y, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = PALETTE.cyan;
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`SCANNING ${p.name}… ${Math.round(world.scanProgress * 100)}%`, s.x, s.y + p.radius * cam.zoom + 24);
  if (world.scanPulse > 0) {
    ctx.strokeStyle = `rgba(125,255,158,${world.scanPulse})`;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(s.x, s.y, (p.radius + 30 + (1 - world.scanPulse) * 90) * cam.zoom, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = PALETTE.panel;
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 8);
  ctx.fill();
  ctx.stroke();
}

function drawHud(ctx, world) {
  const ship = world.ship;
  panel(ctx, 12, 10, FIELD_WIDTH - 24, 52);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  hudCell(ctx, 28, 'FUEL', `${Math.round(ship.fuel)}`, ship.fuel < 25 ? PALETTE.red : PALETTE.hud);
  hudCell(ctx, 168, 'HULL', `${Math.round(ship.hull)}%`, ship.hull < 30 ? PALETTE.red : PALETTE.green);
  hudCell(ctx, 308, 'ORE', `${totalCargo(world)}`, PALETTE.cyan);
  hudCell(ctx, 448, 'CREDITS', `${world.credits} cr`, PALETTE.hud);
  hudCell(ctx, 620, 'WORLDS', `${world.scannedCount}/${world.planets.length}`, PALETTE.text);
  hudCell(ctx, 780, 'TIME', formatClock(world.timeLeft), world.timeLeft < 60 ? PALETTE.red : PALETTE.text);
  // Fuel bar under the numbers.
  ctx.fillStyle = '#1c2745';
  ctx.fillRect(28, 48, 120, 6);
  ctx.fillStyle = ship.fuel < 25 ? PALETTE.red : PALETTE.hud;
  ctx.fillRect(28, 48, 120 * (ship.fuel / 100), 6);
  ctx.fillStyle = PALETTE.textDim;
  ctx.font = '12px system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText('WASD / arrows fly · hold SPACE to scan · click to set course · P pause', FIELD_WIDTH - 28, 44);
}

function hudCell(ctx, x, label, value, color) {
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.fillStyle = PALETTE.textDim;
  ctx.fillText(label, x, 28);
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillStyle = color;
  ctx.fillText(value, x, 46);
}

function drawMinimap(ctx, world) {
  const w = 190;
  const h = 138;
  const x = FIELD_WIDTH - w - 14;
  const y = 74;
  panel(ctx, x, y, w, h);
  const sx = w / WORLD_WIDTH;
  const sy = h / WORLD_HEIGHT;
  ctx.fillStyle = '#0a1026';
  ctx.fillRect(x + 4, y + 4, w - 8, h - 8);
  for (const p of world.planets) {
    ctx.fillStyle = p.scanned ? PALETTE.green : p.color;
    ctx.beginPath();
    ctx.arc(x + 4 + p.x * sx, y + 4 + p.y * sy, p.scanned ? 4 : 3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = PALETTE.hud;
  ctx.fillRect(x + 4 + world.station.x * sx - 3, y + 4 + world.station.y * sy - 3, 6, 6);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(x + 4 + world.ship.x * sx, y + 4 + world.ship.y * sy, 4, 0, Math.PI * 2);
  ctx.stroke();
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.fillStyle = PALETTE.textDim;
  ctx.textAlign = 'left';
  ctx.fillText('SECTOR MAP', x + 8, y + h - 8);
}

function drawLog(ctx, world) {
  const w = 300;
  const entries = world.log.slice(-6);
  const h = 30 + entries.length * 20;
  const x = FIELD_WIDTH - w - 14;
  const y = 224;
  panel(ctx, x, y, w, h);
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.fillStyle = PALETTE.hud;
  ctx.textAlign = 'left';
  ctx.fillText('DISCOVERY LOG', x + 12, y + 20);
  ctx.font = '12px system-ui, sans-serif';
  entries.forEach((e, i) => {
    ctx.fillStyle = i === entries.length - 1 ? PALETTE.text : PALETTE.textDim;
    ctx.fillText(truncate(ctx, e.text, w - 24), x + 12, y + 42 + i * 20);
  });
  if (entries.length === 0) {
    ctx.fillStyle = PALETTE.textDim;
    ctx.fillText('Nothing surveyed yet — fly to a planet.', x + 12, y + 42);
  }
}

function truncate(ctx, text, maxWidth) {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let t = text;
  while (t.length > 4 && ctx.measureText(`${t}…`).width > maxWidth) t = t.slice(0, -1);
  return `${t}…`;
}

function drawBanner(ctx, world) {
  if (world.status === 'complete' || world.status === 'failed') return;
  if (!world.banner || world.time > world.banner.until) return;
  const b = world.banner;
  ctx.textAlign = 'center';
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillText(b.text, FIELD_WIDTH / 2 + 2, 132);
  ctx.fillStyle = PALETTE.green;
  ctx.fillText(b.text, FIELD_WIDTH / 2, 130);
  if (b.sub) {
    ctx.font = '16px system-ui, sans-serif';
    ctx.fillStyle = PALETTE.text;
    ctx.fillText(b.sub, FIELD_WIDTH / 2, 156);
  }
}

function drawTitle(ctx, world) {
  ctx.fillStyle = 'rgba(4, 7, 18, 0.58)';
  ctx.fillRect(0, 0, FIELD_WIDTH, FIELD_HEIGHT);
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.hud;
  ctx.font = 'bold 54px system-ui, sans-serif';
  ctx.fillText('STARLIGHT SURVEY', FIELD_WIDTH / 2, 170);
  ctx.fillStyle = PALETTE.cyan;
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillText('Chart all nine worlds of the Kestrel Sector before the clock runs out', FIELD_WIDTH / 2, 206);
  ctx.fillStyle = PALETTE.text;
  ctx.font = '16px system-ui, sans-serif';
  const lines = [
    'WASD / arrow keys — thrust your survey ship (fuel burns while you thrust)',
    'Hold SPACE near a planet — scan it and log what it hides',
    'Click anywhere — set a course and let the autopilot fly there',
    'Dock at the amber-ringed SURVEY STATION to refuel — free, but it costs time',
    'Asteroids hurt. The mission clock does not stop.',
  ];
  lines.forEach((line, i) => ctx.fillText(line, FIELD_WIDTH / 2, 268 + i * 30));
  ctx.fillStyle = PALETTE.green;
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillText('Press ENTER or click to launch', FIELD_WIDTH / 2, 470);
  ctx.fillStyle = PALETTE.textDim;
  ctx.font = '14px system-ui, sans-serif';
  ctx.fillText(`Best survey so far: ${world.best} credits`, FIELD_WIDTH / 2, 506);
}

function drawPaused(ctx) {
  ctx.fillStyle = 'rgba(4, 7, 18, 0.6)';
  ctx.fillRect(0, 0, FIELD_WIDTH, FIELD_HEIGHT);
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.text;
  ctx.font = 'bold 40px system-ui, sans-serif';
  ctx.fillText('PAUSED', FIELD_WIDTH / 2, FIELD_HEIGHT / 2);
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillText('Press P to resume', FIELD_WIDTH / 2, FIELD_HEIGHT / 2 + 36);
}

function drawEnd(ctx, world) {
  ctx.fillStyle = 'rgba(4, 7, 18, 0.78)';
  ctx.fillRect(0, 0, FIELD_WIDTH, FIELD_HEIGHT);
  ctx.textAlign = 'center';
  const won = world.status === 'complete';
  ctx.fillStyle = won ? PALETTE.green : PALETTE.red;
  ctx.font = 'bold 44px system-ui, sans-serif';
  ctx.fillText(won ? 'SECTOR SURVEY COMPLETE' : 'MISSION FAILED', FIELD_WIDTH / 2, 130);
  if (!won) {
    ctx.fillStyle = PALETTE.text;
    ctx.font = '18px system-ui, sans-serif';
    ctx.fillText(world.failReason, FIELD_WIDTH / 2, 164);
  }
  ctx.fillStyle = PALETTE.text;
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillText(
    `Worlds surveyed ${world.scannedCount}/${world.planets.length} · Cargo ${totalCargo(world)} · Credits ${world.credits} · Time ${formatClock(world.timeLeft)} left`,
    FIELD_WIDTH / 2,
    210,
  );
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillStyle = PALETTE.hud;
  ctx.fillText('DISCOVERY LOG', FIELD_WIDTH / 2, 252);
  ctx.font = '15px system-ui, sans-serif';
  ctx.textAlign = 'left';
  const entries = world.log.slice(-8);
  entries.forEach((e, i) => {
    ctx.fillStyle = PALETTE.text;
    ctx.fillText(`• ${e.text}`, FIELD_WIDTH / 2 - 330, 282 + i * 24);
  });
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.textDim;
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillText('Press ENTER to fly again', FIELD_WIDTH / 2, 520);
}
