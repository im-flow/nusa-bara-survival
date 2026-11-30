// Nusa Bara — the castaway. Movement, dodge-roll, gathering, attacking, eating
// and the four survival stats: health, hunger, stamina and warmth.
import {
  PLAYER_SPEED, PLAYER_RADIUS, DODGE_SPEED, DODGE_SECONDS, DODGE_STAMINA,
  GATHER_RANGE, GATHER_SECONDS, GATHER_STAMINA, ATTACK_RANGE, ATTACK_SECONDS,
  AXE_DAMAGE, SPEAR_DAMAGE, HUNGER_DRAIN, WARMTH_NIGHT_DRAIN, WARMTH_RAIN_DRAIN,
  WARMTH_FIRE_REGEN, HEALTH_STARVE_DPS, HEALTH_FREEZE_DPS, HEALTH_FED_REGEN,
  TREE_WOOD, ROCK_STONE, BUSH_FIBER, BUSH_BERRY, EMBER_SHARD, FISH_PER_CATCH,
  BERRY_FOOD, COOKED_FISH_FOOD, RAW_FISH_FOOD, BANDAGE_HEAL,
} from './config.js';
import { NODE_TREE, NODE_ROCK, NODE_BUSH, NODE_EMBER, NODE_FISH, nearestNode, addFloat, burst, isNight } from './world.js';

export function createPlayer() {
  return {
    x: 1200, y: 950, vx: 0, vy: 0, facing: 1,
    health: 100, hunger: 100, stamina: 100, warmth: 100,
    actionTimer: 0, actionKind: null, actionTarget: null,
    dodgeTimer: 0, dodgeX: 0, dodgeY: 0,
    hurtTimer: 0, fishTimer: 0, hasAxe: false, hasSpear: false, hasTorch: false,
    kills: 0, gathered: 0, built: 0,
  };
}

export function createInventory() {
  return { wood: 0, stone: 0, fiber: 0, berry: 4, fish: 0, cookedFish: 0, ember: 0, pelt: 0, bandage: 0 };
}

// Cumulative gathering totals, for the objectives checklist. Call once per
// frame (live play) or once per autopilot step (screenshot scenes): positive
// inventory deltas are what the player actually gathered.
export function trackTotals(game) {
  const inv = game.inventory;
  const prev = game.prevInventory;
  for (const key of ['wood', 'stone', 'fiber']) {
    const gained = inv[key] - prev[key];
    if (gained > 0) game.stats[`${key}Total`] += gained;
    prev[key] = inv[key];
  }
}

// Move with WASD/arrows, dodge with Space. Returns nothing; mutates player.
export function updatePlayerMovement(player, input, dt) {
  if (player.dodgeTimer > 0) {
    player.dodgeTimer -= dt;
    player.x += player.dodgeX * DODGE_SPEED * dt;
    player.y += player.dodgeY * DODGE_SPEED * dt;
  } else {
    let mx = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    let my = (input.down ? 1 : 0) - (input.up ? 1 : 0);
    const len = Math.hypot(mx, my);
    if (len > 0) {
      mx /= len;
      my /= len;
      if (mx !== 0) player.facing = mx > 0 ? 1 : -1;
      player.x += mx * PLAYER_SPEED * dt;
      player.y += my * PLAYER_SPEED * dt;
      player.stamina = Math.min(100, player.stamina + 4 * dt);
    }
    if (input.dodge && player.stamina >= DODGE_STAMINA) {
      player.stamina -= DODGE_STAMINA;
      player.dodgeTimer = DODGE_SECONDS;
      player.dodgeX = len > 0 ? mx : player.facing;
      player.dodgeY = len > 0 ? my : 0;
      input.dodge = false;
    }
  }
  player.x = Math.max(90, Math.min(2310, player.x));
  player.y = Math.max(90, Math.min(1710, player.y));
  if (player.hurtTimer > 0) player.hurtTimer -= dt;
  if (player.actionTimer > 0) player.actionTimer -= dt;
}

// Distance to the nearest campfire, or Infinity when there is none lit.
export function nearestFireDistance(world, x, y) {
  let best = Infinity;
  for (const b of world.buildings) {
    if (b.kind !== 'campfire') continue;
    best = Math.min(best, Math.hypot(b.x - x, b.y - y));
  }
  return best;
}

// Hunger, warmth and health tick once per frame. Fire, food and shelter are
// the only answers; standing still in the rain at night will kill you.
export function updatePlayerStats(player, world, dt) {
  player.hunger = Math.max(0, player.hunger - HUNGER_DRAIN * dt);
  const night = isNight(world);
  const raining = world.weather === 'rain';
  const nearFire = nearestFireDistance(world, player.x, player.y) < 220 || player.hasTorch;
  if (nearFire) {
    player.warmth = Math.min(100, player.warmth + WARMTH_FIRE_REGEN * dt);
  } else {
    if (night) player.warmth -= WARMTH_NIGHT_DRAIN * dt;
    if (raining) player.warmth -= WARMTH_RAIN_DRAIN * dt;
    if (!night && !raining) player.warmth = Math.min(100, player.warmth + 6 * dt);
  }
  player.warmth = Math.max(0, player.warmth);
  if (player.hunger <= 0) player.health -= HEALTH_STARVE_DPS * dt;
  if (player.warmth <= 0) player.health -= HEALTH_FREEZE_DPS * dt;
  if (player.hunger > 55 && player.warmth > 40 && player.health > 0) {
    player.health = Math.min(100, player.health + HEALTH_FED_REGEN * dt);
  }
  player.health = Math.max(0, player.health);
  player.stamina = Math.min(100, player.stamina + 9 * dt);
}

export function hurtPlayer(player, world, damage, fromX, fromY) {
  if (player.dodgeTimer > 0) return false;
  player.health = Math.max(0, player.health - damage);
  player.hurtTimer = 0.5;
  const dx = player.x - fromX;
  const dy = player.y - fromY;
  const len = Math.hypot(dx, dy) || 1;
  player.x += (dx / len) * 26;
  player.y += (dy / len) * 26;
  addFloat(world, player.x, player.y - 26, `-${damage}`, '#ff6b5e');
  return true;
}

// One gather/attack swing. Returns a short text for the log, or null.
export function playerSwing(player, world, inventory, sounds) {
  if (player.actionTimer > 0) return null;
  const wolf = nearestWolf(world, player.x, player.y, ATTACK_RANGE);
  if (wolf) {
    player.actionTimer = ATTACK_SECONDS;
    player.actionKind = 'attack';
    const damage = player.hasSpear ? SPEAR_DAMAGE : AXE_DAMAGE;
    wolf.hp -= damage;
    wolf.flash = 0.18;
    burst(world, wolf.x, wolf.y, '#ff8a7a', 8, 160);
    addFloat(world, wolf.x, wolf.y - 24, `-${damage}`, '#ffd166');
    sounds.hit();
    if (wolf.hp <= 0) {
      wolf.dead = true;
      inventory.pelt += 1;
      player.kills += 1;
      addFloat(world, wolf.x, wolf.y - 40, 'Pelt +1', '#e8c07a');
      world.log.push('Serigala abu tumbang — Pelt +1!');
      sounds.wolfDown();
    }
    return null;
  }
  const node = nearestNode(world, player.x, player.y, GATHER_RANGE);
  if (!node) {
    player.actionTimer = ATTACK_SECONDS * 0.6;
    player.actionKind = 'swing';
    return null;
  }
  if (player.stamina < GATHER_STAMINA) return 'Stamina habis — istirahat sebentar!';
  player.stamina -= GATHER_STAMINA;
  player.actionTimer = GATHER_SECONDS;
  player.actionKind = 'gather';
  player.actionTarget = node;
  const gain = player.hasAxe ? 2 : 1;
  node.hits -= gain;
  player.gathered += 1;
  let text = null;
  if (node.kind === NODE_TREE) {
    inventory.wood += TREE_WOOD;
    text = `Kayu +${TREE_WOOD}`;
    burst(world, node.x, node.y - 20, '#b08954', 10, 150);
    sounds.chop();
  } else if (node.kind === NODE_ROCK) {
    inventory.stone += ROCK_STONE;
    text = `Batu +${ROCK_STONE}`;
    burst(world, node.x, node.y - 10, '#9aa3ad', 10, 150);
    sounds.chop();
  } else if (node.kind === NODE_BUSH) {
    inventory.fiber += BUSH_FIBER;
    inventory.berry += BUSH_BERRY;
    text = `Serat +${BUSH_FIBER} · Berry +${BUSH_BERRY}`;
    burst(world, node.x, node.y - 10, '#7ec850', 10, 130);
    sounds.pickup();
  } else if (node.kind === NODE_EMBER) {
    inventory.ember += EMBER_SHARD;
    text = `Ember Shard +${EMBER_SHARD}`;
    burst(world, node.x, node.y - 10, '#ff9a3d', 12, 170);
    sounds.pickup();
  } else if (node.kind === NODE_FISH) {
    player.fishTimer = 1.6;
    text = 'Memancing…';
    sounds.splash();
    return text;
  }
  if (node.hits <= 0 && node.kind !== NODE_FISH) {
    burst(world, node.x, node.y - 20, '#ffe9a3', 14, 200);
    world.log.push(text + ' — sumber habis.');
  }
  if (text) addFloat(world, node.x, node.y - 34, text, '#ffe9a3');
  return text;
}

// Finish a fishing channel started by playerSwing on a fish spot.
export function updateFishing(player, world, inventory, dt) {
  if (player.fishTimer <= 0) return;
  player.fishTimer -= dt;
  if (player.fishTimer <= 0) {
    inventory.fish += FISH_PER_CATCH;
    addFloat(world, player.x, player.y - 30, `Ikan +${FISH_PER_CATCH}`, '#8fd3ff');
    world.log.push('Dapat ikan! Masak di campfire.');
  }
}

export function eatBerry(player, inventory) {
  if (inventory.berry <= 0) return false;
  inventory.berry -= 1;
  player.hunger = Math.min(100, player.hunger + BERRY_FOOD);
  return true;
}

export function eatCookedFish(player, inventory) {
  if (inventory.cookedFish <= 0) return false;
  inventory.cookedFish -= 1;
  player.hunger = Math.min(100, player.hunger + COOKED_FISH_FOOD);
  return true;
}

export function eatRawFish(player, inventory) {
  if (inventory.fish <= 0) return false;
  inventory.fish -= 1;
  player.hunger = Math.min(100, player.hunger + RAW_FISH_FOOD);
  return true;
}

export function useBandage(player, inventory) {
  if (inventory.bandage <= 0) return false;
  inventory.bandage -= 1;
  player.health = Math.min(100, player.health + BANDAGE_HEAL);
  return true;
}

function nearestWolf(world, x, y, maxDist) {
  let best = null;
  let bestDist = maxDist;
  for (const wolf of world.wolves) {
    if (wolf.dead) continue;
    const d = Math.hypot(wolf.x - x, wolf.y - y);
    if (d < bestDist) {
      bestDist = d;
      best = wolf;
    }
  }
  return best;
}

export { PLAYER_RADIUS };
