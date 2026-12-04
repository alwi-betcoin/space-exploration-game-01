// Starlight Survey — boot and fixed-step loop.
// One job: wire the canvas, the input and the simulation together, and
// stage a screenshot when the page is opened with ?shot=...&seed=N.

import { FIELD_HEIGHT, FIELD_WIDTH } from './config.js';
import { createInput } from './input.js';
import { cameraFor, render } from './render.js';
import { stageShot } from './shots.js';
import { STEP, createWorld, startMission, stepWorld } from './world.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusLine = document.getElementById('status');
canvas.width = FIELD_WIDTH;
canvas.height = FIELD_HEIGHT;

const params = new URLSearchParams(window.location.search);
const seed = Number(params.get('seed')) || 7;
const shot = params.get('shot');
const world = createWorld(seed);

const BEST_KEY = 'starlight-survey-best';
try {
  world.best = Number(window.localStorage.getItem(BEST_KEY)) || 0;
} catch {
  world.best = 0;
}
function saveBest() {
  if (world.credits > world.best) {
    world.best = world.credits;
    try {
      window.localStorage.setItem(BEST_KEY, String(world.best));
    } catch {
      // Best score is a nicety; the game plays fine without storage.
    }
  }
}

const input = createInput(canvas);
let last = 0;
let accumulator = 0;

function worldPoint(clientX, clientY) {
  const rect = canvas.getBoundingClientRect();
  const lx = ((clientX - rect.left) / rect.width) * FIELD_WIDTH;
  const ly = ((clientY - rect.top) / rect.height) * FIELD_HEIGHT;
  const cam = cameraFor(world);
  return { x: cam.left + lx / cam.zoom, y: cam.top + ly / cam.zoom };
}

function frame(now) {
  requestAnimationFrame(frame);
  if (last === 0) last = now;
  const elapsed = Math.min(0.25, (now - last) / 1000);
  last = now;
  accumulator += elapsed;

  if (input.pausePressed) {
    input.pausePressed = false;
    if (world.status === 'playing') world.status = 'paused';
    else if (world.status === 'paused') world.status = 'playing';
  }
  if (input.startPressed) {
    input.startPressed = false;
    if (world.status === 'title') startMission(world);
    else if (world.status === 'complete' || world.status === 'failed') {
      const fresh = createWorld(seed);
      fresh.best = world.best;
      Object.assign(world, fresh);
    }
  }
  if (input.clicked) {
    input.clicked = false;
    if (world.status === 'title') startMission(world);
    else if (world.status === 'playing') input.target = worldPoint(input.clickX, input.clickY);
  }

  if (input.target) {
    world.navTarget = input.target;
    const d = Math.hypot(input.target.x - world.ship.x, input.target.y - world.ship.y);
    if (d < 30) {
      input.target = null;
      world.navTarget = null;
    }
  }

  while (accumulator >= STEP) {
    stepWorld(world, input, STEP);
    accumulator -= STEP;
  }
  if (world.status === 'complete' || world.status === 'failed') saveBest();
  render(ctx, world);
  if (statusLine) {
    statusLine.textContent =
      world.status === 'playing'
        ? `Fuel ${Math.round(world.ship.fuel)}, hull ${Math.round(world.ship.hull)} percent, ` +
          `${world.credits} credits, ${world.scannedCount} of ${world.planets.length} worlds surveyed.`
        : `Starlight Survey: ${world.status}.`;
  }
}

if (shot) {
  // Staging mode: play the real rules forward, paint twice, signal ready.
  stageShot(shot, world);
  render(ctx, world);
  render(ctx, world);
  window.__shotReady = true;
} else {
  requestAnimationFrame(frame);
}
