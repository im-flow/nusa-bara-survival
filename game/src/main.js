// Nusa Bara — the game loop: screens, camera, objectives, hotbar, crafting,
// building, night packs, win/lose. One frame at a time, no dead time: the
// island always has something to gather, build, or run from.
import { VIEW_W, VIEW_H, WORLD_W, WORLD_H, WIN_DAY, HOTBAR_ITEMS, CYCLE_SECONDS } from './config.js';
import { createWorld, updateWorld, dayPhase, isNight } from './world.js';
import { createPlayer, createInventory, updatePlayerMovement, updatePlayerStats, playerSwing, updateFishing, eatBerry, eatCookedFish, eatRawFish, useBandage, nearestFireDistance } from './player.js';
import { spawnNightPack, updateWolves } from './enemies.js';
import { RECIPES, canCraft, craft, recipeById } from './crafting.js';
import { placeBuilding, updateBuildings, collideWalls } from './building.js';
import { createSounds } from './audio.js';
import { createInput, consumePress, clearPresses } from './input.js';
import { drawWorld, drawHUD, drawTitle, drawCenterText, drawCraftMenu } from './render.js';
import { stageShot } from './shots.js';
import { mulberry32 } from './random.js';

export function createGame(seed) {
  const world = createWorld(seed);
  const player = createPlayer();
  const inventory = createInventory();
  return {
    seed,
    world, player, inventory,
    screen: 'title',
    selectedSlot: 0,
    buildKind: null,
    score: 0,
    camera: { x: 0, y: 0 },
    nightSpawnedDay: 0,
    lastPhase: 'dawn',
    stats: { woodTotal: 0, stoneTotal: 0, fiberTotal: 0 },
    prevInventory: { ...inventory },
    won: false,
    sounds: createSounds(),
    input: null,
    random: mulberry32(seed + 77),
  };
}

function computeObjectives(game) {
  const { player, inventory, world, stats } = game;
  const hasCampfire = world.buildings.some((b) => b.kind === 'campfire');
  const hasShelter = world.buildings.some((b) => b.kind === 'shelter');
  return [
    { text: `Kumpulkan 10 Kayu (${Math.min(10, stats.woodTotal)}/10)`, done: stats.woodTotal >= 10 },
    { text: 'Craft Kapak Batu (C)', done: player.hasAxe },
    { text: 'Bangun Campfire', done: hasCampfire },
    { text: 'Bangun Shelter', done: hasShelter },
    { text: `Bertahan sampai Hari ${WIN_DAY + 1}`, done: world.day > WIN_DAY },
  ];
}

function trackTotals(game) {
  const inv = game.inventory;
  const prev = game.prevInventory;
  for (const key of ['wood', 'stone', 'fiber']) {
    const gained = inv[key] - prev[key];
    if (gained > 0) game.stats[`${key}Total`] += gained;
    prev[key] = inv[key];
  }
}

function updateCamera(game) {
  const { player, camera } = game;
  camera.x = Math.max(0, Math.min(WORLD_W - VIEW_W, player.x - VIEW_W / 2));
  camera.y = Math.max(0, Math.min(WORLD_H - VIEW_H, player.y - VIEW_H / 2));
}

function useSelectedSlot(game) {
  const item = HOTBAR_ITEMS[game.selectedSlot];
  const { player, inventory, sounds } = game;
  let ok = false;
  if (item === 'berry') ok = eatBerry(player, inventory);
  else if (item === 'fish') ok = inventory.cookedFish > 0 ? eatCookedFish(player, inventory) : eatRawFish(player, inventory);
  else if (item === 'bandage') ok = useBandage(player, inventory);
  else if (item === 'torch' && player.hasTorch) {
    game.world.log.push('Obor sudah menyala di tanganmu.');
    return;
  } else if (item === 'axe' && player.hasAxe) {
    game.world.log.push('Kapak siap — klik pohon atau batu.');
    return;
  } else if (item === 'spear' && player.hasSpear) {
    game.world.log.push('Tombak siap — klik serigala.');
    return;
  }
  if (ok) {
    sounds.eat();
    game.world.log.push(`Memakai ${item}.`);
  } else {
    game.world.log.push(`Tidak ada ${item} di inventory.`);
  }
}

function tryPlaceBuild(game) {
  const { player, world, input, sounds } = game;
  if (!game.buildKind) return;
  const ok = placeBuilding(world, player, game.buildKind, input.worldX, input.worldY);
  if (ok) {
    sounds.build();
    game.buildKind = null;
  } else {
    world.log.push('Tidak bisa dibangun di sini — terlalu dekat bangunan lain.');
  }
}

function handleKeys(game) {
  const { input, sounds } = game;
  if (consumePress(input, 'KeyP')) {
    game.screen = game.screen === 'play' ? 'pause' : game.screen === 'pause' ? 'play' : game.screen;
  }
  if (consumePress(input, 'KeyM')) {
    const muted = sounds.toggleMute();
    game.world.log.push(muted ? 'Suara dimatikan.' : 'Suara dinyalakan.');
  }
  if (consumePress(input, 'KeyC')) {
    if (game.screen === 'play') game.screen = 'craft';
    else if (game.screen === 'craft') game.screen = 'play';
  }
  if (consumePress(input, 'KeyE')) useSelectedSlot(game);
  if (consumePress(input, 'KeyF')) tryPlaceBuild(game);
  if (consumePress(input, 'Escape')) {
    if (game.screen === 'craft') game.screen = 'play';
    else if (game.buildKind) game.buildKind = null;
  }
  for (let i = 0; i < HOTBAR_ITEMS.length; i += 1) {
    if (consumePress(input, `Digit${i + 1}`)) game.selectedSlot = i;
  }
}

function updatePlay(game, dt) {
  const { world, player, inventory, input, sounds } = game;
  handleKeys(game);
  if (game.screen !== 'play') return;
  updatePlayerMovement(player, input, dt);
  collideWalls(world, player, 16);
  updatePlayerStats(player, world, dt);
  updateWorld(world, dt, game.random);
  updateFishing(player, world, inventory, dt);
  updateBuildings(world, player, dt, sounds);
  updateWolves(world, player, dt, sounds);
  for (const wolf of world.wolves) collideWalls(world, wolf, 14);
  // Night pack + phase stingers.
  const phase = dayPhase(world);
  if (phase.name !== game.lastPhase) {
    if (phase.name === 'night' && game.nightSpawnedDay !== world.day) {
      game.nightSpawnedDay = world.day;
      spawnNightPack(world, player, game.random);
      sounds.dusk();
    }
    if (phase.name === 'dawn') sounds.dawn();
    game.lastPhase = phase.name;
  }
  // Campfire crackle when near one.
  if (nearestFireDistance(world, player.x, player.y) < 260) sounds.fire(dt);
  // Mouse: gather / attack.
  if (input.clicked) {
    const text = playerSwing(player, world, inventory, sounds);
    if (text) world.log.push(text);
  }
  trackTotals(game);
  game.objectives = computeObjectives(game);
  game.score = (world.day - 1) * 100 + player.gathered * 2 + player.kills * 15 + player.built * 20;
  updateCamera(game);
  if (player.health <= 0) {
    game.screen = 'over';
    sounds.lose();
  } else if (world.day > WIN_DAY && !game.won) {
    game.won = true;
    game.screen = 'win';
    sounds.win();
  }
}

function drawGame(ctx, game) {
  const { screen } = game;
  if (screen === 'title') {
    drawTitle(ctx, game);
    return;
  }
  drawWorld(ctx, game, game.camera);
  drawHUD(ctx, game);
  if (screen === 'craft') drawCraftMenu(ctx, game);
  if (screen === 'pause') drawCenterText(ctx, 'JEDA', 'Tekan P untuk lanjut', '#ffe9a3');
  if (screen === 'over') {
    drawCenterText(ctx, 'KAMU TIDAK BERTAHAN', `Hari ${game.world.day} · Skor ${game.score} · ${game.player.kills} serigala tumbang`, '#ff6b5e');
  }
  if (screen === 'win') {
    drawCenterText(ctx, 'SELAMAT! KAMU BERTAHAN', `5 hari di Nusa Bara · Skor ${game.score} — mode endless terus berjalan`, '#7ee2a0');
  }
}

export function startGame() {
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  const params = new URLSearchParams(window.location.search);
  const shot = params.get('shot');
  const seed = Number(params.get('seed') || 1);
  const game = createGame(shot ? 1 : (Date.now() % 100000));
  game.input = createInput(canvas);
  game.objectives = computeObjectives(game);
  window.__nusaBara = game;

  if (shot) {
    // Deterministic screenshot scene: play the real rules forward, then
    // render exactly one frame. No loop, no timers — same seed, same pixels.
    stageShot(shot, game);
    game.objectives = computeObjectives(game);
    updateCamera(game);
    drawGame(ctx, game);
    document.title = `Nusa Bara — shot ${shot}`;
    return game;
  }

  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    const { input, sounds } = game;
    // Mouse position in world coordinates (for the build ghost).
    input.worldX = game.camera.x + (input.mouseX * VIEW_W) / canvas.clientWidth;
    input.worldY = game.camera.y + (input.mouseY * VIEW_H) / canvas.clientHeight;
    if (game.screen === 'title') {
      if (input.clicked || consumePress(input, 'Enter')) {
        game.screen = 'play';
        sounds.unlock();
        game.world.log.push('Hari 1 — kumpulkan kayu sebelum malam!');
      }
      clearPresses(input);
      drawGame(ctx, game);
      requestAnimationFrame(frame);
      return;
    }
    if (game.screen === 'craft') {
      handleCraftClick(game, ctx);
      handleKeys(game);
      drawGame(ctx, game);
      clearPresses(input);
      requestAnimationFrame(frame);
      return;
    }
    if (game.screen === 'over' || game.screen === 'win') {
      if (consumePress(input, 'KeyR')) {
        const fresh = createGame(Date.now() % 100000);
        Object.assign(game, fresh, { input: game.input, sounds: game.sounds });
        game.screen = 'play';
      } else if (consumePress(input, 'Enter')) {
        const fresh = createGame(Date.now() % 100000);
        Object.assign(game, fresh, { input: game.input, sounds: game.sounds });
        game.screen = 'title';
      }
      clearPresses(input);
      drawGame(ctx, game);
      requestAnimationFrame(frame);
      return;
    }
    updatePlay(game, dt);
    drawGame(ctx, game);
    clearPresses(input);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  return game;
}

function handleCraftClick(game, ctx) {
  const { input, inventory, player, world, sounds } = game;
  if (!input.clicked) return;
  const mx = input.mouseX;
  const my = input.mouseY;
  const panelX = VIEW_W / 2 - 300;
  const panelY = 120;
  const rowH = 52;
  for (let i = 0; i < RECIPES.length; i += 1) {
    const y = panelY + 44 + i * rowH;
    if (mx >= panelX + 12 && mx <= panelX + 588 && my >= y && my <= y + rowH - 6) {
      const recipe = RECIPES[i];
      const nearFire = nearestFireDistance(world, player.x, player.y) < 220;
      if (!canCraft(recipe, inventory, player, nearFire)) {
        world.log.push(`${recipe.name}: bahan kurang${recipe.needsFire && !nearFire ? ' / butuh campfire' : ''}.`);
        game.screen = 'play';
        return;
      }
      const building = craft(recipe, inventory, player);
      sounds.craft();
      if (building) {
        game.buildKind = building;
        world.log.push(`${recipe.name} siap — arahkan mouse, tekan F untuk membangun.`);
      } else {
        world.log.push(`${recipe.name} selesai dibuat!`);
      }
      game.screen = 'play';
      return;
    }
  }
  // Clicked outside the list: close the menu.
  if (mx < panelX || mx > panelX + 600 || my < panelY || my > panelY + 44 + RECIPES.length * rowH) {
    game.screen = 'play';
  }
}

if (typeof document !== 'undefined') {
  document.addEventListener('DOMContentLoaded', startGame);
}
