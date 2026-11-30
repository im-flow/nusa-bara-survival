// Nusa Bara — building. Blueprints are placed with F at the ghost preview;
// campfires warm and light, shelters heal, walls block, spikes wound wolves.
import { addFloat, burst } from './world.js';

export const BUILDINGS = {
  campfire: { name: 'Campfire', radius: 46, light: 260, blocks: false },
  shelter: { name: 'Shelter', radius: 64, light: 90, blocks: true },
  wall: { name: 'Dinding Kayu', radius: 34, light: 0, blocks: true },
  spikes: { name: 'Jebakan Duri', radius: 30, light: 0, blocks: false },
};

export function placeBuilding(world, player, kind, x, y) {
  const def = BUILDINGS[kind];
  if (!def) return false;
  for (const b of world.buildings) {
    if (Math.hypot(b.x - x, b.y - y) < def.radius + 30) return false;
  }
  world.buildings.push({ kind, x, y, hp: kind === 'wall' ? 60 : 999, lit: kind === 'campfire' });
  player.built += 1;
  burst(world, x, y, '#ffb347', 12, 140);
  addFloat(world, x, y - 40, `${def.name} dibangun!`, '#ffe9a3');
  world.log.push(`${def.name} dibangun.`);
  return true;
}

// Shelter slowly heals a player standing under it; spikes wound wolves that
// step on them. Called once per frame from the main loop.
export function updateBuildings(world, player, dt, sounds) {
  for (const b of world.buildings) {
    if (b.kind === 'shelter') {
      const d = Math.hypot(player.x - b.x, player.y - b.y);
      if (d < 110 && player.health > 0 && player.health < 100) {
        player.health = Math.min(100, player.health + 2.5 * dt);
      }
    }
    if (b.kind === 'spikes') {
      for (const wolf of world.wolves) {
        if (wolf.dead) continue;
        if (Math.hypot(wolf.x - b.x, wolf.y - b.y) < 34) {
          wolf.hp -= 12 * dt;
          if (world.random() < dt * 6) burst(world, wolf.x, wolf.y, '#c9a06a', 4, 90);
          if (wolf.hp <= 0) {
            wolf.dead = true;
            player.kills += 1;
            world.log.push('Serigala kena jebakan duri!');
            sounds.wolfDown();
          }
        }
      }
    }
  }
}

// Walls are solid: keep the player and the wolves out of their circles.
export function collideWalls(world, entity, radius) {
  for (const b of world.buildings) {
    if (!BUILDINGS[b.kind].blocks) continue;
    const dx = entity.x - b.x;
    const dy = entity.y - b.y;
    const d = Math.hypot(dx, dy);
    const min = BUILDINGS[b.kind].radius * 0.7 + radius;
    if (d > 0 && d < min) {
      entity.x = b.x + (dx / d) * min;
      entity.y = b.y + (dy / d) * min;
    }
  }
}
