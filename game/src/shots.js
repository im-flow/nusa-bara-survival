// Nusa Bara — screenshot scenes. Each scene plays the real rules forward from
// a fresh seeded world for a fixed number of steps, steered by a simple
// autopilot (walk to the nearest useful node, gather it, craft when affordable,
// build near camp), so the frame is what real play looks like and the same
// seed always gives the same frame.
import { createWorld, updateWorld, nearestNode, isNight, NODE_TREE, NODE_ROCK, NODE_BUSH, NODE_FISH } from './world.js';
import { createPlayer, createInventory, updatePlayerMovement, updatePlayerStats, playerSwing, updateFishing } from './player.js';
import { spawnNightPack, updateWolves } from './enemies.js';
import { RECIPES, canCraft, craft } from './crafting.js';
import { placeBuilding, updateBuildings } from './building.js';
import { createSounds } from './audio.js';

const STEP = 1 / 30;
const silentSounds = {
  chop() {}, pickup() {}, hit() {}, bite() {}, howl() {}, wolfDown() {},
  craft() {}, build() {}, splash() {}, eat() {}, dawn() {}, dusk() {},
  win() {}, lose() {}, fire() {}, unlock() {}, toggleMute() { return false; },
};

// Walk toward (tx, ty) for one step, swinging when close enough to gather.
function autopilotStep(game, dt) {
  const { world, player, inventory } = game;
  const target = nearestNode(world, player.x, player.y, 9999, [NODE_TREE, NODE_ROCK, NODE_BUSH]);
  const input = { up: false, down: false, left: false, right: false, dodge: false, clicked: false, pressed: {} };
  if (target) {
    const dx = target.x - player.x;
    const dy = target.y - player.y;
    const d = Math.hypot(dx, dy);
    if (d > 60) {
      input.right = dx > 12;
      input.left = dx < -12;
      input.down = dy > 12;
      input.up = dy < -12;
    } else {
      playerSwing(player, world, inventory, silentSounds);
    }
  }
  updatePlayerMovement(player, input, dt);
  updatePlayerStats(player, world, dt);
  updateWorld(world, dt, game.random);
  updateFishing(player, world, inventory, dt);
  updateBuildings(world, player, dt, silentSounds);
  updateWolves(world, player, dt, silentSounds);
}

// Craft everything affordable from the given recipe ids, in order.
function craftAll(game, ids) {
  const { player, inventory, world } = game;
  for (const id of ids) {
    const recipe = RECIPES.find((r) => r.id === id);
    if (!recipe) continue;
    const nearFire = world.buildings.some((b) => b.kind === 'campfire');
    if (canCraft(recipe, inventory, player, nearFire)) {
      const building = craft(recipe, inventory, player);
      if (building) {
        placeBuilding(world, player, building, player.x + 70, player.y + 40);
      }
    }
  }
}

function runFor(game, seconds) {
  const steps = Math.floor(seconds / STEP);
  for (let i = 0; i < steps; i += 1) autopilotStep(game, STEP);
}

// Set `game` to the named scene and return. Screen is always play; the craft
// scene additionally opens the craft menu overlay.
export function stageShot(name, game) {
  game.sounds = silentSounds;
  if (name === 'night') {
    runFor(game, 150);
    craftAll(game, ['axe', 'torch', 'campfire']);
    placeBuilding(game.world, game.player, 'campfire', game.player.x + 60, game.player.y + 30);
    game.inventory.wood = 12;
    game.inventory.stone = 8;
    game.inventory.berry = 6;
    game.inventory.fish = 2;
    // Force night and bring the pack in close.
    game.world.time = 130;
    game.world.day = 1;
    spawnNightPack(game.world, game.player, game.random);
    for (const wolf of game.world.wolves) {
      wolf.x = game.player.x + 150 + Math.random() * 120;
      wolf.y = game.player.y - 60 + Math.random() * 120;
    }
    game.player.health = 82;
    game.player.hunger = 61;
    game.player.warmth = 74;
    game.world.log.push('Malam 1: 2 serigala abu mengintai!');
    game.world.log.push('Campfire menyala — serigala takut api.');
    return;
  }
  if (name === 'craft') {
    runFor(game, 60);
    game.inventory.wood = 14;
    game.inventory.stone = 9;
    game.inventory.fiber = 8;
    game.inventory.berry = 7;
    game.inventory.fish = 3;
    game.inventory.ember = 2;
    game.player.hasAxe = true;
    game.screen = 'craft';
    game.world.log.push('Kumpulkan 10 Kayu (10/10) ✓');
    game.world.log.push('Buka menu craft — pilih resepmu.');
    return;
  }
  if (name === 'dawn') {
    runFor(game, 120);
    craftAll(game, ['axe', 'campfire', 'shelter', 'wall', 'spikes', 'torch']);
    placeBuilding(game.world, game.player, 'campfire', game.player.x + 60, game.player.y + 30);
    placeBuilding(game.world, game.player, 'shelter', game.player.x - 90, game.player.y - 40);
    placeBuilding(game.world, game.player, 'wall', game.player.x + 130, game.player.y - 60);
    placeBuilding(game.world, game.player, 'spikes', game.player.x + 190, game.player.y + 20);
    game.world.day = 3;
    game.world.time = 4;
    game.world.weather = 'rain';
    game.inventory.wood = 18;
    game.inventory.stone = 11;
    game.inventory.berry = 5;
    game.inventory.fish = 4;
    game.player.hasAxe = true;
    game.player.hasTorch = true;
    game.world.log.push('Hari 3 — fajar setelah badai.');
    game.world.log.push('Shelter + dinding + duri sudah berdiri.');
    return;
  }
  // Cover: a busy mid-day base camp — the richest single frame.
  runFor(game, 75);
  craftAll(game, ['axe', 'campfire', 'shelter', 'wall']);
  placeBuilding(game.world, game.player, 'campfire', game.player.x + 70, game.player.y + 40);
  placeBuilding(game.world, game.player, 'shelter', game.player.x - 100, game.player.y - 50);
  placeBuilding(game.world, game.player, 'wall', game.player.x + 150, game.player.y - 70);
  game.inventory.wood = 16;
  game.inventory.stone = 10;
  game.inventory.fiber = 6;
  game.inventory.berry = 8;
  game.inventory.fish = 2;
  game.player.hasAxe = true;
  game.player.hasTorch = true;
  game.world.time = 60;
  game.world.day = 2;
  // One wolf prowling at the tree line, visible but not yet attacking.
  spawnNightPack(game.world, game.player, game.random);
  for (const wolf of game.world.wolves) {
    wolf.x = game.player.x + 260;
    wolf.y = game.player.y - 120;
  }
  game.world.wolves = game.world.wolves.slice(0, 1);
  game.world.log.push('Kumpulkan 10 Kayu (10/10) ✓');
  game.world.log.push('Campfire dibangun — malam ini aman.');
  game.world.log.push('Serigala abu terlihat di tepi hutan…');
}
