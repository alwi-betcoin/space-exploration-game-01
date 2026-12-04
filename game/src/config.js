// Starlight Survey — tuning numbers, palette and sector tables.
// One job: every number the rest of the game reads, in one place.

export const FIELD_WIDTH = 1280;
export const FIELD_HEIGHT = 720;

export const WORLD_WIDTH = 2600;
export const WORLD_HEIGHT = 1900;

export const MISSION_TIME = 480; // seconds on the mission clock
export const SCAN_TIME = 3.2; // seconds of holding scan to survey a planet
export const SCAN_RANGE = 110; // extra reach beyond a planet's edge
export const STATION_RANGE = 150; // docking ring around the survey station
export const REFUEL_RATE = 30; // fuel units per second while docked
export const THRUST_ACCEL = 170; // pixels per second squared
export const MAX_SPEED = 280;
export const DRAG = 0.35; // velocity damping per second
export const FUEL_BURN = 5.5; // fuel units per second of thrust
export const ASTEROID_HIT = 9; // hull lost per asteroid collision
export const COLLISION_COOLDOWN = 0.6; // seconds between asteroid hits

export const PALETTE = {
  space: '#070b1a',
  spaceEdge: '#0d1330',
  nebulaA: '#1b2a5e',
  nebulaB: '#3b1d5e',
  nebulaC: '#0e3a44',
  star: '#ffffff',
  hud: '#ffc857',
  hudDim: '#8a7a52',
  cyan: '#6ee7ff',
  green: '#7dff9e',
  red: '#ff6b6b',
  panel: 'rgba(8, 14, 34, 0.82)',
  panelEdge: '#2c3f6e',
  text: '#eef3ff',
  textDim: '#aab6d8',
};

export const PLANET_TYPES = {
  ocean: { color: '#2f7fd0', color2: '#7cc7ff', resource: 'Water ice', unit: 'ICE' },
  desert: { color: '#d9a05b', color2: '#f2d49b', resource: 'Rare ore', unit: 'ORE' },
  ice: { color: '#cfe8f5', color2: '#8fc3e8', resource: 'Frozen volatiles', unit: 'ICE' },
  lava: { color: '#e8542f', color2: '#ffb347', resource: 'Magma metals', unit: 'ORE' },
  crystal: { color: '#b678f0', color2: '#e3c2ff', resource: 'Shard crystals', unit: 'CRYSTAL' },
  gas: { color: '#e8b45a', color2: '#f7e0a3', resource: 'Helium gas', unit: 'GAS' },
  rock: { color: '#9a8f85', color2: '#c9bfb4', resource: 'Iron ore', unit: 'ORE' },
  forest: { color: '#3fae6a', color2: '#9be8b6', resource: 'Bio samples', unit: 'BIO' },
  anomaly: { color: '#ff7ad9', color2: '#c9f0ff', resource: 'Anomaly relics', unit: 'RELIC' },
};

// Nine named worlds, one per sector. Names are invented for this game.
export const PLANET_NAMES = [
  ['AURELIA', 'ocean'],
  ['BOREAS', 'ice'],
  ['CALDARA', 'lava'],
  ['DRAKO', 'rock'],
  ['EREBUS', 'anomaly'],
  ['FJORD', 'forest'],
  ['GALEN', 'gas'],
  ['HALCYON', 'crystal'],
  ['ILYA', 'desert'],
];

export const DISCOVERY_LINES = [
  'Rich deposit — survey value doubled',
  'Derelict probe found in orbit',
  'Strange signal from the surface',
  'Ancient ruins under the ice',
  'Dense ore veins mapped',
  'Rare crystal bloom located',
];
