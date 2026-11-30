// Nusa Bara — the ash-wolves. They sleep by day, hunt by night, chase the
// player, and flee from campfire light. A pack grows by one wolf each night.
import { WOLF_SPEED, WOLF_HP, WOLF_DAMAGE, WOLF_ATTACK_SECONDS, WOLF_FLEE_FIRE_RADIUS } from './config.js';
import { hurtPlayer, nearestFireDistance } from './player.js';
import { isNight } from './world.js';

export function createWolf(x, y, random) {
  return {
    x, y, hp: WOLF_HP, maxHp: WOLF_HP, dead: false,
    attackTimer: 0, flash: 0, howled: false, wander: (random ? random() : 0.5) * Math.PI * 2,
  };
}

// Spawn tonight's pack at the tree line, away from the player's camp.
export function spawnNightPack(world, player, random) {
  const count = 1 + world.day;
  for (let i = 0; i < count; i += 1) {
    const angle = random() * Math.PI * 2;
    const dist = 620 + random() * 260;
    const x = Math.max(120, Math.min(2280, player.x + Math.cos(angle) * dist));
    const y = Math.max(120, Math.min(1680, player.y + Math.sin(angle) * dist));
    world.wolves.push(createWolf(x, y, random));
  }
  world.log.push(`Malam ${world.day}: ${count} serigala abu mengintai!`);
}

export function updateWolves(world, player, dt, sounds) {
  const night = isNight(world);
  for (const wolf of world.wolves) {
    if (wolf.dead) continue;
    if (wolf.flash > 0) wolf.flash -= dt;
    if (wolf.attackTimer > 0) wolf.attackTimer -= dt;
    const distPlayer = Math.hypot(player.x - wolf.x, player.y - wolf.y);
    const fireDist = nearestFireDistance(world, wolf.x, wolf.y);
    const scared = fireDist < WOLF_FLEE_FIRE_RADIUS;
    let tx;
    let ty;
    let speed = WOLF_SPEED;
    if (!night) {
      // By day the pack melts back into the trees.
      tx = wolf.x + Math.cos(wolf.wander) * 40;
      ty = wolf.y + Math.sin(wolf.wander) * 40;
      speed = WOLF_SPEED * 0.35;
      wolf.wander += (world.random() - 0.5) * dt * 2;
    } else if (scared) {
      tx = wolf.x + (wolf.x - player.x);
      ty = wolf.y + (wolf.y - player.y);
      speed = WOLF_SPEED * 1.15;
    } else {
      tx = player.x;
      ty = player.y;
      if (distPlayer < 420 && !wolf.howled) {
        wolf.howled = true;
        sounds.howl();
        world.log.push('Serigala melolong di kegelapan…');
      }
    }
    const dx = tx - wolf.x;
    const dy = ty - wolf.y;
    const len = Math.hypot(dx, dy) || 1;
    wolf.x += (dx / len) * speed * dt;
    wolf.y += (dy / len) * speed * dt;
    wolf.x = Math.max(90, Math.min(2310, wolf.x));
    wolf.y = Math.max(90, Math.min(1710, wolf.y));
    if (night && !scared && distPlayer < 44 && wolf.attackTimer <= 0) {
      wolf.attackTimer = WOLF_ATTACK_SECONDS;
      if (hurtPlayer(player, world, WOLF_DAMAGE, wolf.x, wolf.y)) {
        sounds.bite();
        world.log.push(`Serigala menggigit! -${WOLF_DAMAGE} HP`);
      }
    }
  }
  world.wolves = world.wolves.filter((w) => !w.dead || w.flash > -1);
  // Remove corpses after they have been looted (pelt is granted on the kill).
  world.wolves = world.wolves.filter((w) => !w.dead);
}
