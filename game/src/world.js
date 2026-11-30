// Nusa Bara — the island itself: terrain, resource nodes, fishing spots, the
// volcano, the day/night clock and the weather. Everything here is data the
// renderer draws and the player interacts with; nothing here reads input.
import {
  WORLD_W, WORLD_H, DAY_SECONDS, DUSK_SECONDS, NIGHT_SECONDS, DAWN_SECONDS,
  CYCLE_SECONDS,
} from './config.js';
import { mulberry32, range, rangeInt } from './random.js';

export const NODE_TREE = 'tree';
export const NODE_ROCK = 'rock';
export const NODE_BUSH = 'bush';
export const NODE_EMBER = 'ember';
export const NODE_FISH = 'fishspot';

export function createWorld(seed) {
  const random = mulberry32(seed);
  const nodes = [];
  const addNode = (kind, x, y, hits) => {
    nodes.push({ kind, x, y, hits, maxHits: hits, sway: random() * Math.PI * 2 });
  };
  // Trees cluster in the west grove and the south palm belt.
  for (let i = 0; i < 46; i += 1) {
    const grove = random() < 0.6;
    const x = grove ? range(random, 120, 900) : range(random, 300, 2200);
    const y = grove ? range(random, 300, 1400) : range(random, 1150, 1650);
    addNode(NODE_TREE, x, y, 3);
  }
  // Rocks ring the volcano in the north-east and dot the centre.
  for (let i = 0; i < 26; i += 1) {
    const nearVolcano = random() < 0.55;
    const x = nearVolcano ? range(random, 1750, 2280) : range(random, 500, 1900);
    const y = nearVolcano ? range(random, 160, 620) : range(random, 500, 1300);
    addNode(NODE_ROCK, x, y, 3);
  }
  // Berry bushes near the shore and the grove.
  for (let i = 0; i < 22; i += 1) {
    addNode(NODE_BUSH, range(random, 200, 2150), range(random, 250, 1600), 2);
  }
  // Ember crystals only grow in the volcano's heat.
  for (let i = 0; i < 8; i += 1) {
    addNode(NODE_EMBER, range(random, 1850, 2250), range(random, 220, 560), 2);
  }
  // Fishing spots along the south and west shore.
  for (let i = 0; i < 6; i += 1) {
    addNode(NODE_FISH, range(random, 260, 2100), range(random, 1560, 1700), 99);
  }
  return {
    seed,
    random,
    nodes,
    buildings: [],
    wolves: [],
    particles: [],
    floats: [],
    log: [],
    time: 8, // seconds into the cycle; the game opens in the morning
    day: 1,
    weather: 'clear',
    weatherTimer: range(random, 45, 90),
    rainDrops: [],
    volcanoSmoke: rangeInt(random, 0, 40),
  };
}

// Phase of the day cycle: dawn, day, dusk or night, plus 0..1 progress inside it.
export function dayPhase(world) {
  const t = world.time % CYCLE_SECONDS;
  if (t < DAWN_SECONDS) return { name: 'dawn', progress: t / DAWN_SECONDS };
  if (t < DAWN_SECONDS + DAY_SECONDS) {
    return { name: 'day', progress: (t - DAWN_SECONDS) / DAY_SECONDS };
  }
  if (t < DAWN_SECONDS + DAY_SECONDS + DUSK_SECONDS) {
    return { name: 'dusk', progress: (t - DAWN_SECONDS - DAY_SECONDS) / DUSK_SECONDS };
  }
  return { name: 'night', progress: (t - DAWN_SECONDS - DAY_SECONDS - DUSK_SECONDS) / NIGHT_SECONDS };
}

export function isNight(world) {
  return dayPhase(world).name === 'night';
}

export function clockText(world) {
  const phase = dayPhase(world);
  const labels = { dawn: 'Fajar', day: 'Siang', dusk: 'Senja', night: 'Malam' };
  return `${labels[phase.name]} · Hari ${world.day}`;
}

// Advance the clock, roll weather, and age particles and floating texts.
export function updateWorld(world, dt, random) {
  world.time += dt;
  if (world.time >= CYCLE_SECONDS) {
    world.time -= CYCLE_SECONDS;
    world.day += 1;
  }
  world.weatherTimer -= dt;
  if (world.weatherTimer <= 0) {
    world.weather = world.weather === 'clear' ? 'rain' : 'clear';
    world.weatherTimer = world.weather === 'rain' ? range(random, 25, 45) : range(random, 60, 120);
    if (world.weather === 'rain') {
      world.log.push('Hujan turun — cari api atau shelter!');
    }
  }
  if (world.weather === 'rain') {
    for (let i = 0; i < 3; i += 1) {
      world.rainDrops.push({ x: range(random, 0, WORLD_W), y: -10, speed: range(random, 620, 900) });
    }
  }
  for (let i = world.rainDrops.length - 1; i >= 0; i -= 1) {
    const drop = world.rainDrops[i];
    drop.y += drop.speed * dt;
    drop.x -= drop.speed * 0.18 * dt;
    if (drop.y > WORLD_H) world.rainDrops.splice(i, 1);
  }
  for (let i = world.particles.length - 1; i >= 0; i -= 1) {
    const p = world.particles[i];
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += p.gravity * dt;
    if (p.life <= 0) world.particles.splice(i, 1);
  }
  for (let i = world.floats.length - 1; i >= 0; i -= 1) {
    const f = world.floats[i];
    f.life -= dt;
    f.y -= 34 * dt;
    if (f.life <= 0) world.floats.splice(i, 1);
  }
  if (world.log.length > 5) world.log.splice(0, world.log.length - 5);
}

export function addFloat(world, x, y, text, color) {
  world.floats.push({ x, y, text, color: color || '#ffe9a3', life: 1.4 });
}

export function burst(world, x, y, color, count, speed) {
  for (let i = 0; i < count; i += 1) {
    const angle = world.random() * Math.PI * 2;
    const v = speed * (0.4 + world.random() * 0.6);
    world.particles.push({
      x, y, vx: Math.cos(angle) * v, vy: Math.sin(angle) * v - 40,
      gravity: 260, life: 0.5 + world.random() * 0.5, color,
      size: 2 + world.random() * 3,
    });
  }
}

export function nearestNode(world, x, y, maxDist, kinds) {
  let best = null;
  let bestDist = maxDist;
  for (const node of world.nodes) {
    if (node.hits <= 0) continue;
    if (kinds && !kinds.includes(node.kind)) continue;
    const dx = node.x - x;
    const dy = node.y - y;
    const d = Math.hypot(dx, dy);
    if (d < bestDist) {
      bestDist = d;
      best = node;
    }
  }
  return best;
}
