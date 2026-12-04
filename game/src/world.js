// Starlight Survey — sector generation and mission simulation.
// One job: pure game logic. No drawing, no browser, no input devices.
// Fixed 1/60 s step; every number here is deterministic from the seed.

import {
  ASTEROID_HIT,
  COLLISION_COOLDOWN,
  DISCOVERY_LINES,
  DRAG,
  FUEL_BURN,
  MAX_SPEED,
  MISSION_TIME,
  PLANET_NAMES,
  PLANET_TYPES,
  REFUEL_RATE,
  SCAN_RANGE,
  SCAN_TIME,
  STATION_RANGE,
  THRUST_ACCEL,
  WORLD_HEIGHT,
  WORLD_WIDTH,
} from './config.js';
import { makeRng } from './random.js';

export const STEP = 1 / 60;

export function createWorld(seed) {
  const rng = makeRng(seed);
  const planets = PLANET_NAMES.map(([name, type], i) => {
    const def = PLANET_TYPES[type];
    const rich = rng.next() < 0.35;
    return {
      id: i,
      name,
      type,
      resource: def.resource,
      unit: def.unit,
      x: 220 + rng.range(0, WORLD_WIDTH - 440),
      y: 200 + rng.range(0, WORLD_HEIGHT - 400),
      radius: rng.range(34, 58),
      color: def.color,
      color2: def.color2,
      value: rng.int(90, 170) * (rich ? 2 : 1),
      amount: rng.int(12, 38),
      rich,
      scanned: false,
      found: '',
      ring: rng.next() < 0.4,
    };
  });
  // Keep planets apart so every world reads as a map, not a pile.
  for (let pass = 0; pass < 24; pass++) {
    for (let i = 0; i < planets.length; i++) {
      for (let j = i + 1; j < planets.length; j++) {
        const a = planets[i];
        const b = planets[j];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const d = Math.hypot(dx, dy);
        const min = a.radius + b.radius + 190;
        if (d > 0 && d < min) {
          const push = (min - d) / 2;
          const nx = dx / d;
          const ny = dy / d;
          a.x = clamp(a.x - nx * push, 160, WORLD_WIDTH - 160);
          a.y = clamp(a.y - ny * push, 150, WORLD_HEIGHT - 150);
          b.x = clamp(b.x + nx * push, 160, WORLD_WIDTH - 160);
          b.y = clamp(b.y + ny * push, 150, WORLD_HEIGHT - 150);
        }
      }
    }
  }
  const asteroids = [];
  for (let i = 0; i < 42; i++) {
    asteroids.push({
      x: rng.range(80, WORLD_WIDTH - 80),
      y: rng.range(80, WORLD_HEIGHT - 80),
      vx: rng.range(-14, 14),
      vy: rng.range(-10, 10),
      radius: rng.range(9, 22),
      rot: rng.range(0, Math.PI * 2),
      vr: rng.range(-0.4, 0.4),
    });
  }
  const stars = [];
  for (let i = 0; i < 260; i++) {
    stars.push({
      x: rng.range(0, WORLD_WIDTH),
      y: rng.range(0, WORLD_HEIGHT),
      size: rng.range(0.6, 2.2),
      twinkle: rng.range(0, Math.PI * 2),
    });
  }
  const nebulas = [];
  for (let i = 0; i < 7; i++) {
    nebulas.push({
      x: rng.range(0, WORLD_WIDTH),
      y: rng.range(0, WORLD_HEIGHT),
      radius: rng.range(220, 460),
      hue: i % 3,
    });
  }
  return {
    seed,
    time: 0,
    timeLeft: MISSION_TIME,
    status: 'title', // title | playing | paused | complete | failed
    failReason: '',
    ship: {
      x: WORLD_WIDTH / 2,
      y: WORLD_HEIGHT - 180,
      vx: 0,
      vy: 0,
      angle: -Math.PI / 2,
      fuel: 100,
      hull: 100,
      thrusting: false,
    },
    station: { x: WORLD_WIDTH / 2, y: WORLD_HEIGHT - 180, radius: 46 },
    planets,
    asteroids,
    stars,
    nebulas,
    cargo: { ORE: 0, ICE: 0, CRYSTAL: 0, GAS: 0, BIO: 0, RELIC: 0 },
    credits: 0,
    scannedCount: 0,
    scanTarget: null,
    scanProgress: 0,
    scanPulse: 0,
    collisionCooldown: 0,
    banner: null,
    log: [],
    best: 0,
  };
}

export function clamp(v, min, max) {
  return v < min ? min : v > max ? max : v;
}

export function nearestPlanet(world, x, y) {
  let best = null;
  let bestD = Infinity;
  for (const p of world.planets) {
    const d = Math.hypot(p.x - x, p.y - y) - p.radius;
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  return { planet: best, distance: bestD };
}

export function distanceToStation(world) {
  return Math.hypot(world.station.x - world.ship.x, world.station.y - world.ship.y);
}

export function addLog(world, text) {
  world.log.push({ time: world.time, text });
  if (world.log.length > 7) world.log.shift();
}

export function showBanner(world, text, sub) {
  world.banner = { text, sub: sub || '', until: world.time + 2.6 };
}

function discoverPlanet(world, planet) {
  planet.scanned = true;
  world.scannedCount += 1;
  world.cargo[planet.unit] += planet.amount;
  world.credits += planet.value;
  const rng = makeRng(world.seed * 1000 + planet.id * 77 + 13);
  const line = planet.rich
    ? DISCOVERY_LINES[0]
    : DISCOVERY_LINES[1 + Math.floor(rng.next() * (DISCOVERY_LINES.length - 1))];
  planet.found = line;
  addLog(world, `${planet.name} surveyed — ${planet.amount} ${planet.unit} · +${planet.value} cr`);
  addLog(world, `${planet.name}: ${line}`);
  showBanner(world, `DISCOVERED: ${planet.name}`, `${line} · +${planet.value} credits`);
  world.scanPulse = 1;
  if (world.scannedCount === world.planets.length) {
    world.status = 'complete';
    world.credits += 250;
    addLog(world, `SECTOR SURVEY COMPLETE — bonus +250 cr`);
    showBanner(world, 'SECTOR SURVEY COMPLETE', `All ${world.planets.length} worlds charted · +250 credits`);
  }
}

function failMission(world, reason) {
  if (world.status !== 'playing') return;
  world.status = 'failed';
  world.failReason = reason;
  addLog(world, `MISSION FAILED — ${reason}`);
}

// One fixed step. `input` is { thrustX, thrustY, scanHeld, target }.
// thrustX/thrustY are a direction (-1..1); target is {x,y} or null (click-to-fly).
export function stepWorld(world, input, dt) {
  if (world.status === 'title' || world.status === 'paused') return;
  if (world.status === 'complete' || world.status === 'failed') {
    world.time += dt;
    return;
  }
  world.time += dt;
  world.timeLeft = Math.max(0, MISSION_TIME - world.time);
  if (world.timeLeft <= 0) {
    failMission(world, 'Mission clock ran out');
    return;
  }
  const ship = world.ship;
  world.collisionCooldown = Math.max(0, world.collisionCooldown - dt);
  if (world.scanPulse > 0) world.scanPulse = Math.max(0, world.scanPulse - dt * 0.8);

  // Steering: manual thrust wins; otherwise a click target flies the ship.
  let tx = input.thrustX || 0;
  let ty = input.thrustY || 0;
  if (tx === 0 && ty === 0 && input.target) {
    const dx = input.target.x - ship.x;
    const dy = input.target.y - ship.y;
    const d = Math.hypot(dx, dy);
    if (d > 24) {
      tx = dx / d;
      ty = dy / d;
    }
  }
  const mag = Math.hypot(tx, ty);
  ship.thrusting = false;
  if (mag > 0.01 && ship.fuel > 0) {
    const nx = tx / Math.max(1, mag);
    const ny = ty / Math.max(1, mag);
    ship.vx += nx * THRUST_ACCEL * dt;
    ship.vy += ny * THRUST_ACCEL * dt;
    ship.angle = Math.atan2(ny, nx);
    ship.fuel = Math.max(0, ship.fuel - FUEL_BURN * dt);
    ship.thrusting = true;
  }
  const damp = Math.max(0, 1 - DRAG * dt);
  ship.vx *= damp;
  ship.vy *= damp;
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > MAX_SPEED) {
    ship.vx = (ship.vx / speed) * MAX_SPEED;
    ship.vy = (ship.vy / speed) * MAX_SPEED;
  }
  ship.x = clamp(ship.x + ship.vx * dt, 24, WORLD_WIDTH - 24);
  ship.y = clamp(ship.y + ship.vy * dt, 24, WORLD_HEIGHT - 24);

  // Docking: the station refuels the ship for free.
  if (distanceToStation(world) < STATION_RANGE) {
    if (ship.fuel < 100) {
      ship.fuel = Math.min(100, ship.fuel + REFUEL_RATE * dt);
      if (ship.fuel >= 99.9) addLogOnce(world, 'Tanks full — depart when ready');
    }
  }

  // Scanning: hold the scan key inside a planet's scan ring.
  const { planet, distance } = nearestPlanet(world, ship.x, ship.y);
  if (planet && !planet.scanned && distance < SCAN_RANGE && input.scanHeld) {
    if (world.scanTarget !== planet) {
      world.scanTarget = planet;
      world.scanProgress = 0;
    }
    world.scanProgress += dt / SCAN_TIME;
    if (world.scanProgress >= 1) {
      world.scanProgress = 0;
      world.scanTarget = null;
      discoverPlanet(world, planet);
    }
  } else {
    world.scanTarget = null;
    world.scanProgress = 0;
  }

  // Asteroids drift and hurt.
  for (const a of world.asteroids) {
    a.x += a.vx * dt;
    a.y += a.vy * dt;
    a.rot += a.vr * dt;
    if (a.x < 20 || a.x > WORLD_WIDTH - 20) a.vx *= -1;
    if (a.y < 20 || a.y > WORLD_HEIGHT - 20) a.vy *= -1;
    const d = Math.hypot(a.x - ship.x, a.y - ship.y);
    if (d < a.radius + 14 && world.collisionCooldown <= 0) {
      ship.hull = Math.max(0, ship.hull - ASTEROID_HIT);
      world.collisionCooldown = COLLISION_COOLDOWN;
      const nx = (ship.x - a.x) / Math.max(1, d);
      const ny = (ship.y - a.y) / Math.max(1, d);
      ship.vx += nx * 170;
      ship.vy += ny * 170;
      addLog(world, `Hull hit by asteroid — hull ${Math.round(ship.hull)}%`);
      showBanner(world, 'HULL IMPACT', `Hull down to ${Math.round(ship.hull)}% — steer clear of the belt`);
      if (ship.hull <= 0) {
        failMission(world, 'Hull destroyed by asteroids');
        return;
      }
    }
  }

  // Out of fuel far from the station is a slow end, not a sudden one.
  if (ship.fuel <= 0 && distanceToStation(world) > STATION_RANGE * 2 && speed < 12) {
    failMission(world, 'Out of fuel, adrift far from the station');
  }
}

const onceFlags = new WeakMap();
function addLogOnce(world, text) {
  let seen = onceFlags.get(world);
  if (!seen) {
    seen = new Set();
    onceFlags.set(world, seen);
  }
  if (seen.has(text)) return;
  seen.add(text);
  addLog(world, text);
}

export function startMission(world) {
  if (world.status !== 'title') return;
  world.status = 'playing';
  addLog(world, 'Survey launched — chart every world before the clock runs out');
  addLog(world, 'Dock at the station (amber ring) to refuel');
}

export function totalCargo(world) {
  return Object.values(world.cargo).reduce((a, b) => a + b, 0);
}

export function formatClock(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  const m = Math.floor(s / 60);
  return `${String(m).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

// Deterministic snapshot for headless tests: same seed + same inputs = same bytes.
export function snapshotWorld(world) {
  const round = (v) => Math.round(v * 1000) / 1000;
  return JSON.stringify({
    seed: world.seed,
    time: round(world.time),
    status: world.status,
    credits: world.credits,
    scanned: world.scannedCount,
    fuel: round(world.ship.fuel),
    hull: round(world.ship.hull),
    ship: { x: round(world.ship.x), y: round(world.ship.y) },
    cargo: world.cargo,
    planets: world.planets.map((p) => ({
      name: p.name,
      type: p.type,
      x: round(p.x),
      y: round(p.y),
      scanned: p.scanned,
      value: p.value,
      amount: p.amount,
    })),
    log: world.log.map((e) => e.text),
  });
}
