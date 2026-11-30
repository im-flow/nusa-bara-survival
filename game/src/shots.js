// Nusa Bara — screenshot scenes. Each scene plays the real rules forward from
// a fresh seeded world for a fixed number of steps, steered by a simple
// autopilot (walk to the nearest useful node, gather it, craft when affordable,
// build near camp), then frames the camp at a fixed, scenic spot so the
// player, the buildings, the threat and the HUD are all in frame. The same
// seed always gives the same frame.
import { createWorld, updateWorld, nearestNode, isNight, NODE_TREE, NODE_ROCK, NODE_BUSH, NODE_FISH } from './world.js';
import { createPlayer, createInventory, trackTotals, updatePlayerMovement, updatePlayerStats, playerSwing, updateFishing } from './player.js';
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
  trackTotals(game);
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

// Put the player and the camp at a fixed scenic spot (the grove, centre of
// the island), clear the log, and leave the frame composed: campfire and
// shelter beside the player, a wall and spikes at the edge, a wolf prowling
// at the tree line. `wolves` is how many wolves to stage in frame.
function frameCamp(game, { day, time, weather, wolves }) {
  const { world, player } = game;
  world.buildings = [];
  world.wolves = [];
  world.rainDrops = [];
  world.particles = [];
  world.floats = [];
  world.log = [];
  world.day = day;
  world.time = time;
  world.weather = weather;
  player.x = 800;
  player.y = 900;
  player.facing = 1;
  placeBuilding(world, player, 'campfire', 880, 950);
  placeBuilding(world, player, 'shelter', 690, 830);
  placeBuilding(world, player, 'wall', 960, 820);
  placeBuilding(world, player, 'spikes', 1010, 920);
  for (let i = 0; i < wolves; i += 1) {
    spawnNightPack(world, player, game.random);
  }
  world.wolves = world.wolves.slice(0, wolves);
  const spots = [[1060, 780], [560, 1020], [1120, 1060]];
  world.wolves.forEach((wolf, i) => {
    wolf.x = spots[i][0];
    wolf.y = spots[i][1];
  });
  // The pack-spawn calls log their own lines; the scene writes its own log
  // after this, so start it clean here.
  world.log = [];
}

// Set `game` to the named scene and return. Screen is always play; the craft
// scene additionally opens the craft menu overlay.
export function stageShot(name, game) {
  game.sounds = silentSounds;
  game.screen = 'play';
  if (name === 'night') {
    runFor(game, 150);
    craftAll(game, ['axe', 'torch', 'campfire']);
    game.inventory.wood = 12;
    game.inventory.stone = 8;
    game.inventory.berry = 6;
    game.inventory.fish = 2;
    game.player.hasAxe = true;
    game.player.hasTorch = true;
    frameCamp(game, { day: 1, time: 150, weather: 'clear', wolves: 2 });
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
    frameCamp(game, { day: 1, time: 70, weather: 'clear', wolves: 0 });
    game.screen = 'craft';
    game.world.log.push('Kumpulkan 10 Kayu (10/10) ✓');
    game.world.log.push('Buka menu craft — pilih resepmu.');
    return;
  }
  if (name === 'dawn') {
    runFor(game, 120);
    craftAll(game, ['axe', 'campfire', 'shelter', 'wall', 'spikes', 'torch']);
    game.inventory.wood = 18;
    game.inventory.stone = 11;
    game.inventory.berry = 5;
    game.inventory.fish = 4;
    game.player.hasAxe = true;
    game.player.hasTorch = true;
    frameCamp(game, { day: 3, time: 6, weather: 'rain', wolves: 0 });
    game.world.log.push('Hari 3 — fajar setelah badai.');
    game.world.log.push('Shelter + dinding + duri sudah berdiri.');
    return;
  }
  // Cover: a busy mid-day base camp — the richest single frame.
  runFor(game, 75);
  craftAll(game, ['axe', 'campfire', 'shelter', 'wall']);
  game.inventory.wood = 16;
  game.inventory.stone = 10;
  game.inventory.fiber = 6;
  game.inventory.berry = 8;
  game.inventory.fish = 2;
  game.player.hasAxe = true;
  game.player.hasTorch = true;
  frameCamp(game, { day: 2, time: 60, weather: 'clear', wolves: 1 });
  game.world.log.push('Kumpulkan 10 Kayu (10/10) ✓');
  game.world.log.push('Campfire dibangun — malam ini aman.');
  game.world.log.push('Serigala abu terlihat di tepi hutan…');
}
