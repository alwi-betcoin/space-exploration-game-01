// Starlight Survey — staged screenshots.
// One job: play the real rules forward from a fresh world with a simple
// autopilot, so each screenshot is what a real game looks like.
// Same seed = same frame. No cheats: the autopilot only uses the same
// input the player has (thrust direction, scan hold, nav target).

import { SCAN_RANGE, STATION_RANGE } from './config.js';
import { STEP, distanceToStation, nearestPlanet, startMission, stepWorld } from './world.js';

function autopilotInput(world) {
  const ship = world.ship;
  const nearStation = distanceToStation(world) < STATION_RANGE;
  let dest = null;
  let wantScan = false;

  if (ship.fuel < 40 && !nearStation) {
    dest = { x: world.station.x, y: world.station.y, arrive: 40 };
  } else if (nearStation && ship.fuel < 96) {
    dest = { x: world.station.x, y: world.station.y, arrive: 20 };
  } else {
    const { planet } = nearestPlanet(world, ship.x, ship.y);
    const unscanned = world.planets.filter((p) => !p.scanned);
    const target = planet && !planet.scanned ? planet : unscanned[0];
    if (target) {
      const d = Math.hypot(target.x - ship.x, target.y - ship.y) - target.radius;
      dest = { x: target.x, y: target.y, arrive: 30 };
      const speed = Math.hypot(ship.vx, ship.vy);
      if (d < SCAN_RANGE - 6 && speed < 80) wantScan = true;
    }
  }

  let thrustX = 0;
  let thrustY = 0;
  if (dest) {
    const dx = dest.x - ship.x;
    const dy = dest.y - ship.y;
    const d = Math.hypot(dx, dy);
    const desiredSpeed = Math.min(210, Math.max(0, (d - dest.arrive) * 0.9));
    const dvx = (d > 0 ? (dx / d) * desiredSpeed : 0) - ship.vx;
    const dvy = (d > 0 ? (dy / d) * desiredSpeed : 0) - ship.vy;
    const m = Math.hypot(dvx, dvy);
    if (m > 12) {
      thrustX = dvx / m;
      thrustY = dvy / m;
    }
  }
  if (wantScan) {
    // Hold still in the scan ring: brake, then scan.
    const speed = Math.hypot(ship.vx, ship.vy);
    if (speed > 40) {
      thrustX = -ship.vx / speed;
      thrustY = -ship.vy / speed;
    } else {
      thrustX = 0;
      thrustY = 0;
    }
  }
  return { thrustX, thrustY, scanHeld: wantScan, target: null };
}

function runAutopilot(world, maxSeconds, stopWhen) {
  const maxSteps = Math.floor(maxSeconds / STEP);
  for (let i = 0; i < maxSteps; i++) {
    if (world.status === 'complete' || world.status === 'failed') break;
    if (stopWhen && stopWhen(world)) break;
    stepWorld(world, autopilotInput(world), STEP);
  }
  return world;
}

// Stage one named scene. Returns the world, ready to render.
export function stageShot(name, world) {
  if (name === 'start') {
    // Title over a live sector: park the camera on a scenic stretch of
    // the sector (away from the station, so its label never collides
    // with the title text) and let the stars twinkle a little.
    world.ship.x = 1300;
    world.ship.y = 950;
    world.time = 5;
    return world;
  }
  startMission(world);
  if (name === 'play') {
    runAutopilot(world, 150, (w) => w.scannedCount >= 4);
    return world;
  }
  if (name === 'scan') {
    runAutopilot(world, 240, (w) => w.scanTarget && w.scanProgress > 0.35 && w.scanProgress < 0.85);
    return world;
  }
  if (name === 'end') {
    runAutopilot(world, 2400, (w) => w.status === 'complete');
    return world;
  }
  return world;
}
