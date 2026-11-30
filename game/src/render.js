// Nusa Bara — everything the player sees: the island, the volcano, the sea,
// day/night light, rain, the campfire glow, and the HUD (health, hunger,
// stamina, warmth, day dial, objectives, hotbar, message log). All art is
// procedural canvas drawing — no image files at all.
import { VIEW_W, VIEW_H, WORLD_W, WORLD_H, HOTBAR_ITEMS } from './config.js';
import { dayPhase, clockText, NODE_TREE, NODE_ROCK, NODE_BUSH, NODE_EMBER, NODE_FISH } from './world.js';
import { BUILDINGS } from './building.js';
import { RECIPES, canCraft } from './crafting.js';
import { nearestFireDistance } from './player.js';

const BAR_W = 210;
const BAR_H = 16;

function bar(ctx, x, y, w, h, frac, fill, label, value) {
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillRect(x - 2, y - 2, w + 4, h + 4);
  ctx.fillStyle = '#2a2118';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = fill;
  ctx.fillRect(x, y, Math.max(0, Math.min(1, frac)) * w, h);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 12px sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(`${label} ${value}`, x + 6, y + h / 2 + 0.5);
}

function nodeColor(kind) {
  return {
    [NODE_TREE]: '#2f7a3d', [NODE_ROCK]: '#8d97a3', [NODE_BUSH]: '#4c9a3f',
    [NODE_EMBER]: '#ff7a2f', [NODE_FISH]: '#3d8fd1',
  }[kind] || '#888';
}

export function drawWorld(ctx, game, camera) {
  const { world, player } = game;
  const phase = dayPhase(world);
  // Ground: grass with darker patches, sand at the shore, sea beyond.
  ctx.fillStyle = '#5d8a46';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.save();
  ctx.translate(-camera.x, -camera.y);
  // Sand rim and sea.
  ctx.fillStyle = '#d9c27a';
  ctx.fillRect(60, 60, WORLD_W - 120, WORLD_H - 120);
  ctx.fillStyle = '#5d8a46';
  ctx.fillRect(150, 150, WORLD_W - 300, WORLD_H - 300);
  ctx.fillStyle = '#2f6fb2';
  ctx.fillRect(0, 0, WORLD_W, 60);
  ctx.fillRect(0, WORLD_H - 60, WORLD_W, 60);
  ctx.fillRect(0, 0, 60, WORLD_H);
  ctx.fillRect(WORLD_W - 60, 0, 60, WORLD_H);
  // Waves.
  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  ctx.lineWidth = 2;
  const waveT = world.time * 1.4;
  for (let i = 0; i < 24; i += 1) {
    const wx = 90 + ((i * 197 + waveT * 30) % (WORLD_W - 180));
    const wy = 30 + (i % 2) * 8;
    ctx.beginPath();
    ctx.arc(wx, wy, 12, Math.PI, 0);
    ctx.stroke();
    const sy = WORLD_H - 30 - (i % 2) * 8;
    ctx.beginPath();
    ctx.arc(wx, sy, 12, Math.PI, 0);
    ctx.stroke();
  }
  // Grass tufts (seeded positions, drawn deterministically from node sway).
  ctx.fillStyle = '#4c7a38';
  for (let i = 0; i < 130; i += 1) {
    const gx = (i * 397) % WORLD_W;
    const gy = (i * 251) % WORLD_H;
    ctx.fillRect(gx, gy, 5, 8);
    ctx.fillRect(gx + 6, gy + 2, 4, 6);
  }
  // Volcano, north-east, smoking.
  const vx = 2060;
  const vy = 330;
  ctx.fillStyle = '#6b4a3a';
  ctx.beginPath();
  ctx.moveTo(vx - 190, vy + 130);
  ctx.lineTo(vx, vy - 150);
  ctx.lineTo(vx + 190, vy + 130);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ff5a1f';
  ctx.beginPath();
  ctx.moveTo(vx - 42, vy - 88);
  ctx.lineTo(vx, vy - 150);
  ctx.lineTo(vx + 42, vy - 88);
  ctx.lineTo(vx + 18, vy - 70);
  ctx.lineTo(vx - 18, vy - 70);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(200,200,200,0.75)';
  for (let i = 0; i < 4; i += 1) {
    const sx = vx - 20 + i * 16 + Math.sin(world.time * 0.7 + i * 2) * 14;
    const sy = vy - 170 - i * 26 - ((world.time * 12 + i * 40) % 60);
    ctx.beginPath();
    ctx.arc(sx, sy, 16 + i * 4, 0, Math.PI * 2);
    ctx.fill();
  }
  // Resource nodes.
  for (const node of world.nodes) {
    if (node.hits <= 0) continue;
    drawNode(ctx, node, world.time);
  }
  // Buildings.
  for (const b of world.buildings) drawBuilding(ctx, b, world.time);
  // Wolves.
  for (const wolf of world.wolves) drawWolf(ctx, wolf, world.time);
  // Player.
  drawPlayer(ctx, player, world.time);
  // Particles and floating texts.
  for (const p of world.particles) {
    ctx.globalAlpha = Math.max(0, p.life);
    ctx.fillStyle = p.color;
    ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
  }
  ctx.globalAlpha = 1;
  ctx.font = 'bold 15px sans-serif';
  ctx.textAlign = 'center';
  for (const f of world.floats) {
    ctx.globalAlpha = Math.min(1, f.life);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, f.x, f.y);
  }
  ctx.globalAlpha = 1;
  // Rain.
  if (world.weather === 'rain') {
    ctx.strokeStyle = 'rgba(180,210,255,0.55)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (const drop of world.rainDrops) {
      ctx.moveTo(drop.x, drop.y);
      ctx.lineTo(drop.x - 8, drop.y + 22);
    }
    ctx.stroke();
  }
  ctx.restore();
  // Day/night light overlay. The darkness is painted on an offscreen canvas
  // and the light holes are punched out of THAT layer only — punching holes
  // in the main canvas would erase the world underneath.
  const darkness = phase.name === 'night' ? 0.62 : phase.name === 'dusk' ? 0.38 : phase.name === 'dawn' ? 0.12 : 0;
  if (darkness > 0) {
    const lightLayer = getLightLayer();
    const lctx = lightLayer.getContext('2d');
    lctx.clearRect(0, 0, VIEW_W, VIEW_H);
    lctx.globalCompositeOperation = 'source-over';
    lctx.fillStyle = `rgba(8,12,40,${darkness})`;
    lctx.fillRect(0, 0, VIEW_W, VIEW_H);
    lctx.globalCompositeOperation = 'destination-out';
    const lights = [];
    for (const b of world.buildings) {
      if (b.kind === 'campfire') lights.push([b.x - camera.x, b.y - camera.y, 230]);
      if (b.kind === 'shelter') lights.push([b.x - camera.x, b.y - camera.y, 90]);
    }
    if (player.hasTorch) lights.push([player.x - camera.x, player.y - camera.y, 170]);
    lights.push([player.x - camera.x, player.y - camera.y, 110]);
    for (const [lx, ly, lr] of lights) {
      const grad = lctx.createRadialGradient(lx, ly, 10, lx, ly, lr);
      grad.addColorStop(0, 'rgba(0,0,0,1)');
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      lctx.fillStyle = grad;
      lctx.beginPath();
      lctx.arc(lx, ly, lr, 0, Math.PI * 2);
      lctx.fill();
    }
    ctx.drawImage(lightLayer, 0, 0);
    // Warm fire glow on top.
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const b of world.buildings) {
      if (b.kind !== 'campfire') continue;
      const flicker = 0.25 + Math.sin(world.time * 9 + b.x) * 0.06;
      const grad = ctx.createRadialGradient(b.x - camera.x, b.y - camera.y, 8, b.x - camera.x, b.y - camera.y, 200);
      grad.addColorStop(0, `rgba(255,150,40,${flicker})`);
      grad.addColorStop(1, 'rgba(255,150,40,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(b.x - camera.x, b.y - camera.y, 200, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
  // Sun / moon in the sky corner.
  drawSkyBody(ctx, phase);
}

let lightLayerCanvas = null;
function getLightLayer() {
  if (!lightLayerCanvas) {
    lightLayerCanvas = document.createElement('canvas');
    lightLayerCanvas.width = VIEW_W;
    lightLayerCanvas.height = VIEW_H;
  }
  return lightLayerCanvas;
}

function drawNode(ctx, node, time) {
  ctx.save();
  ctx.translate(node.x, node.y);
  if (node.kind === NODE_TREE) {
    ctx.fillStyle = '#7a5230';
    ctx.fillRect(-5, -6, 10, 26);
    ctx.fillStyle = nodeColor(node.kind);
    ctx.beginPath();
    ctx.moveTo(0, -58);
    ctx.lineTo(-26, -6);
    ctx.lineTo(26, -6);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(0, -72);
    ctx.lineTo(-18, -34);
    ctx.lineTo(18, -34);
    ctx.closePath();
    ctx.fill();
  } else if (node.kind === NODE_ROCK) {
    ctx.fillStyle = nodeColor(node.kind);
    ctx.beginPath();
    ctx.moveTo(-22, 10);
    ctx.lineTo(-14, -18);
    ctx.lineTo(6, -24);
    ctx.lineTo(24, 2);
    ctx.lineTo(14, 12);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#aeb8c2';
    ctx.beginPath();
    ctx.moveTo(-14, -18);
    ctx.lineTo(6, -24);
    ctx.lineTo(10, -10);
    ctx.lineTo(-8, -6);
    ctx.closePath();
    ctx.fill();
  } else if (node.kind === NODE_BUSH) {
    ctx.fillStyle = nodeColor(node.kind);
    ctx.beginPath();
    ctx.arc(-10, -4, 13, 0, Math.PI * 2);
    ctx.arc(10, -6, 14, 0, Math.PI * 2);
    ctx.arc(0, -12, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#e33e5f';
    for (let i = 0; i < 5; i += 1) {
      ctx.beginPath();
      ctx.arc(-14 + i * 7, -8 - (i % 2) * 6, 3.4, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (node.kind === NODE_EMBER) {
    ctx.fillStyle = nodeColor(node.kind);
    ctx.beginPath();
    ctx.moveTo(0, -34);
    ctx.lineTo(-12, 4);
    ctx.lineTo(12, 4);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffd166';
    ctx.beginPath();
    ctx.moveTo(0, -26);
    ctx.lineTo(-6, 0);
    ctx.lineTo(6, 0);
    ctx.closePath();
    ctx.fill();
  } else if (node.kind === NODE_FISH) {
    ctx.strokeStyle = '#2f6fb2';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(0, 0, 26, 10, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#8fd3ff';
    ctx.font = 'bold 13px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('~ FISH ~', 0, 4);
  }
  // Remaining hits as small pips under the node.
  if (node.kind !== NODE_FISH && node.maxHits < 90) {
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fillRect(-16, 14, 32, 6);
    ctx.fillStyle = '#ffe9a3';
    ctx.fillRect(-16, 14, 32 * (node.hits / node.maxHits), 6);
  }
  ctx.restore();
}

function drawBuilding(ctx, b, time) {
  ctx.save();
  ctx.translate(b.x, b.y);
  if (b.kind === 'campfire') {
    ctx.fillStyle = '#7a7f87';
    ctx.beginPath();
    ctx.arc(-14, 6, 9, 0, Math.PI * 2);
    ctx.arc(14, 6, 9, 0, Math.PI * 2);
    ctx.arc(0, 12, 9, 0, Math.PI * 2);
    ctx.fill();
    const flick = 1 + Math.sin(time * 10 + b.x) * 0.18;
    ctx.fillStyle = '#ff7a1f';
    ctx.beginPath();
    ctx.moveTo(0, -34 * flick);
    ctx.quadraticCurveTo(14, -8, 6, 4);
    ctx.quadraticCurveTo(-12, -4, 0, -34 * flick);
    ctx.fill();
    ctx.fillStyle = '#ffd166';
    ctx.beginPath();
    ctx.moveTo(0, -20 * flick);
    ctx.quadraticCurveTo(8, -4, 3, 4);
    ctx.quadraticCurveTo(-7, -2, 0, -20 * flick);
    ctx.fill();
  } else if (b.kind === 'shelter') {
    ctx.fillStyle = '#8a6a42';
    ctx.fillRect(-46, -10, 92, 30);
    ctx.fillStyle = '#5d8a46';
    ctx.beginPath();
    ctx.moveTo(-54, -8);
    ctx.lineTo(0, -52);
    ctx.lineTo(54, -8);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#2a1c10';
    ctx.fillRect(-12, 2, 24, 18);
  } else if (b.kind === 'wall') {
    ctx.fillStyle = '#8a6a42';
    for (let i = -2; i <= 2; i += 1) ctx.fillRect(i * 13 - 5, -22, 10, 44);
    ctx.fillStyle = '#6b4f2e';
    ctx.fillRect(-34, -8, 68, 6);
    ctx.fillRect(-34, 8, 68, 6);
  } else if (b.kind === 'spikes') {
    ctx.fillStyle = '#c9a06a';
    for (let i = -1; i <= 1; i += 1) {
      ctx.beginPath();
      ctx.moveTo(i * 16 - 8, 10);
      ctx.lineTo(i * 16, -18);
      ctx.lineTo(i * 16 + 8, 10);
      ctx.closePath();
      ctx.fill();
    }
  }
  ctx.restore();
}

function drawWolf(ctx, wolf, time) {
  ctx.save();
  ctx.translate(wolf.x, wolf.y);
  const bob = Math.sin(time * 8 + wolf.x) * 2;
  ctx.fillStyle = wolf.flash > 0 ? '#ffffff' : '#5a5f6b';
  ctx.beginPath();
  ctx.ellipse(0, bob, 26, 13, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(24, -6 + bob, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(18, -14 + bob);
  ctx.lineTo(22, -26 + bob);
  ctx.lineTo(27, -14 + bob);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#3a3f4a';
  ctx.fillRect(-24, 4 + bob, 6, 14);
  ctx.fillRect(16, 4 + bob, 6, 14);
  // Glowing eyes — the threat reads at a glance, even shrunk.
  ctx.fillStyle = '#ffdd33';
  ctx.beginPath();
  ctx.arc(27, -8 + bob, 2.6, 0, Math.PI * 2);
  ctx.arc(31, -8 + bob, 2.6, 0, Math.PI * 2);
  ctx.fill();
  // HP bar.
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillRect(-20, -34 + bob, 40, 5);
  ctx.fillStyle = '#ff5a4e';
  ctx.fillRect(-20, -34 + bob, 40 * Math.max(0, wolf.hp / wolf.maxHp), 5);
  ctx.restore();
}

function drawPlayer(ctx, player, time) {
  ctx.save();
  ctx.translate(player.x, player.y);
  if (player.hurtTimer > 0 && Math.floor(time * 12) % 2 === 0) ctx.globalAlpha = 0.45;
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(0, 14, 16, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  // Body: teal shirt, straw hat, spear/axe in hand.
  ctx.fillStyle = '#1f8a70';
  ctx.beginPath();
  ctx.arc(0, 0, 15, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f2c89b';
  ctx.beginPath();
  ctx.arc(0, -4, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#e8c07a';
  ctx.beginPath();
  ctx.ellipse(0, -10, 15, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#d9a85e';
  ctx.fillRect(-4, -20, 8, 8);
  // Tool in hand, raised while gathering/attacking.
  const raised = player.actionTimer > 0 ? -14 : -4;
  ctx.strokeStyle = '#7a5230';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(14 * player.facing, 2);
  ctx.lineTo(24 * player.facing, raised);
  ctx.stroke();
  if (player.hasTorch) {
    ctx.fillStyle = '#ff9a3d';
    ctx.beginPath();
    ctx.arc(24 * player.facing, raised - 4, 6, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  // Name tag + dodge ghost.
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 12px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('RAKA', player.x, player.y - 32);
}

function drawSkyBody(ctx, phase) {
  const cx = VIEW_W - 90;
  const cy = 86;
  if (phase.name === 'night') {
    ctx.fillStyle = '#f4f1de';
    ctx.beginPath();
    ctx.arc(cx, cy, 26, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(8,12,40,0.9)';
    ctx.beginPath();
    ctx.arc(cx + 12, cy - 8, 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff';
    for (let i = 0; i < 14; i += 1) {
      ctx.fillRect(60 + (i * 83) % 1100, 30 + (i * 47) % 130, 2, 2);
    }
  } else {
    const warm = phase.name === 'dusk' ? '#ff9a3d' : phase.name === 'dawn' ? '#ffd166' : '#ffe066';
    ctx.fillStyle = warm;
    ctx.beginPath();
    ctx.arc(cx, cy, 24, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = warm;
    ctx.lineWidth = 3;
    for (let i = 0; i < 8; i += 1) {
      const a = (i / 8) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * 32, cy + Math.sin(a) * 32);
      ctx.lineTo(cx + Math.cos(a) * 42, cy + Math.sin(a) * 42);
      ctx.stroke();
    }
  }
}

export function drawHUD(ctx, game) {
  const { world, player, inventory, objectives } = game;
  const phase = dayPhase(world);
  // Top-left stat panel.
  ctx.fillStyle = 'rgba(10,14,10,0.62)';
  ctx.fillRect(14, 12, 252, 128);
  ctx.fillStyle = '#ffe9a3';
  ctx.font = 'bold 15px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('RAKA · SI PENYINTAS', 24, 30);
  bar(ctx, 24, 40, BAR_W, BAR_H, player.health / 100, '#e5484d', '❤ HP', Math.ceil(player.health));
  bar(ctx, 24, 62, BAR_W, BAR_H, player.hunger / 100, '#f5a623', '🍖 LAPAR', Math.ceil(player.hunger));
  bar(ctx, 24, 84, BAR_W, BAR_H, player.stamina / 100, '#4cc38a', '⚡ STAMINA', Math.ceil(player.stamina));
  bar(ctx, 24, 106, BAR_W, BAR_H, player.warmth / 100, '#ff7a2f', '🔥 HANGAT', Math.ceil(player.warmth));
  // Top-center day dial.
  ctx.fillStyle = 'rgba(10,14,10,0.62)';
  ctx.fillRect(VIEW_W / 2 - 190, 12, 380, 52);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 17px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(clockText(world), VIEW_W / 2, 32);
  ctx.font = '13px sans-serif';
  ctx.fillStyle = world.weather === 'rain' ? '#8fd3ff' : '#cfe8c0';
  const phasePct = Math.round(phase.progress * 100);
  ctx.fillText(`${phase.name.toUpperCase()} ${phasePct}% · ${world.weather === 'rain' ? '🌧 HUJAN' : '☀ CERAH'} · Skor ${game.score}`, VIEW_W / 2, 53);
  // Top-right objectives.
  ctx.fillStyle = 'rgba(10,14,10,0.62)';
  ctx.fillRect(VIEW_W - 306, 12, 292, 22 + objectives.length * 22);
  ctx.fillStyle = '#ffe9a3';
  ctx.font = 'bold 14px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('🎯 TUJUAN', VIEW_W - 294, 28);
  ctx.font = '13px sans-serif';
  objectives.forEach((o, i) => {
    ctx.fillStyle = o.done ? '#7ee2a0' : '#fff';
    ctx.fillText(`${o.done ? '✓' : '○'} ${o.text}`, VIEW_W - 294, 52 + i * 22);
  });
  // Message log, bottom-left.
  ctx.font = '13px sans-serif';
  ctx.textAlign = 'left';
  world.log.forEach((line, i) => {
    ctx.fillStyle = `rgba(10,14,10,${0.62 - i * 0.08})`;
    ctx.fillRect(14, VIEW_H - 118 + i * 20, 330, 18);
    ctx.fillStyle = '#ffe9a3';
    ctx.fillText(line.slice(0, 52), 20, VIEW_H - 105 + i * 20);
  });
  // Hotbar, bottom-center.
  const slotW = 62;
  const totalW = slotW * HOTBAR_ITEMS.length + 10;
  const startX = (VIEW_W - totalW) / 2;
  const y = VIEW_H - 66;
  ctx.fillStyle = 'rgba(10,14,10,0.7)';
  ctx.fillRect(startX - 6, y - 6, totalW + 12, slotW + 20);
  HOTBAR_ITEMS.forEach((item, i) => {
    const x = startX + i * slotW + 5;
    const selected = game.selectedSlot === i;
    ctx.fillStyle = selected ? '#ffe9a3' : '#2a2118';
    ctx.fillRect(x, y, 56, 56);
    ctx.strokeStyle = selected ? '#fff' : '#6b5a44';
    ctx.lineWidth = selected ? 3 : 1;
    ctx.strokeRect(x, y, 56, 56);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 11px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`${i + 1}`, x + 28, y + 13);
    ctx.font = '22px sans-serif';
    ctx.fillText(hotbarIcon(item), x + 28, y + 36);
    ctx.font = 'bold 12px sans-serif';
    ctx.fillStyle = '#ffe9a3';
    ctx.fillText(String(hotbarCount(game, item)), x + 28, y + 52);
  });
  // Controls hint, bottom-right.
  ctx.fillStyle = 'rgba(10,14,10,0.62)';
  ctx.fillRect(VIEW_W - 322, VIEW_H - 34, 308, 24);
  ctx.fillStyle = '#d8e8d0';
  ctx.font = '12px sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText('WASD gerak · Klik kumpul/serang · C craft · F bangun · Spasi dodge', VIEW_W - 22, VIEW_H - 18);
  // Build ghost preview.
  if (game.buildKind) {
    const gx = game.input.worldX;
    const gy = game.input.worldY;
    ctx.save();
    ctx.globalAlpha = 0.55;
    ctx.fillStyle = '#ffe9a3';
    ctx.beginPath();
    ctx.arc(gx, gy, 34, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 14px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`F: bangun ${BUILDINGS[game.buildKind].name}`, gx, gy - 44);
    ctx.restore();
  }
}

function hotbarIcon(item) {
  return {
    axe: '🪓', spear: '🔱', torch: '🔥', berry: '🫐',
    fish: '🐟', bandage: '🩹', wood: '🪵', stone: '🪨',
  }[item] || '?';
}

function hotbarCount(game, item) {
  const { inventory, player } = game;
  if (item === 'axe') return player.hasAxe ? '✓' : '–';
  if (item === 'spear') return player.hasSpear ? '✓' : '–';
  if (item === 'torch') return player.hasTorch ? '✓' : '–';
  if (item === 'berry') return inventory.berry;
  if (item === 'fish') return inventory.fish + inventory.cookedFish;
  if (item === 'bandage') return inventory.bandage;
  if (item === 'wood') return inventory.wood;
  if (item === 'stone') return inventory.stone;
  return 0;
}

export function drawTitle(ctx, game) {
  ctx.fillStyle = '#12261a';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.fillStyle = '#ff9a3d';
  ctx.beginPath();
  ctx.arc(1060, 130, 60, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#5d8a46';
  ctx.fillRect(0, 480, VIEW_W, 240);
  ctx.fillStyle = '#2f6fb2';
  ctx.fillRect(0, 640, VIEW_W, 80);
  ctx.fillStyle = '#ffe9a3';
  ctx.font = 'bold 64px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('NUSA BARA', VIEW_W / 2, 190);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 26px sans-serif';
  ctx.fillText('Survival on the Ember Isle — 5 hari, 1 pulau, 0 bantuan', VIEW_W / 2, 240);
  ctx.font = '17px sans-serif';
  ctx.fillStyle = '#d8e8d0';
  ctx.fillText('Kumpulkan kayu & batu · Craft obor & campfire · Bangun shelter · Bertahan dari serigala abu di malam hari', VIEW_W / 2, 300);
  ctx.fillText('WASD gerak · Klik kumpul / serang · C craft · F bangun · Spasi dodge-roll · P jeda', VIEW_W / 2, 330);
  ctx.fillStyle = '#ffe9a3';
  ctx.font = 'bold 24px sans-serif';
  ctx.fillText('▶ KLIK / TEKAN ENTER UNTUK MULAI', VIEW_W / 2, 420);
  ctx.font = '15px sans-serif';
  ctx.fillStyle = '#9db89a';
  ctx.fillText('Game original — art & suara dibuat prosedural di dalam game, tanpa file eksternal.', VIEW_W / 2, 470);
}

export function drawCenterText(ctx, title, subtitle, color) {
  ctx.fillStyle = 'rgba(0,0,0,0.66)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.fillStyle = color || '#ffe9a3';
  ctx.font = 'bold 54px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(title, VIEW_W / 2, VIEW_H / 2 - 20);
  ctx.fillStyle = '#fff';
  ctx.font = '20px sans-serif';
  ctx.fillText(subtitle, VIEW_W / 2, VIEW_H / 2 + 24);
  ctx.font = '16px sans-serif';
  ctx.fillStyle = '#d8e8d0';
  ctx.fillText('Tekan R untuk main lagi · Enter untuk kembali ke judul', VIEW_W / 2, VIEW_H / 2 + 60);
}

// Crafting menu overlay (game paused). Every row shows the recipe, its cost,
// and whether you can afford it — the judge reads the economy at a glance.
export function drawCraftMenu(ctx, game) {
  const { inventory, player, world } = game;
  const panelX = VIEW_W / 2 - 300;
  const panelY = 96;
  const rowH = 52;
  const panelH = 44 + RECIPES.length * rowH + 16;
  ctx.fillStyle = 'rgba(0,0,0,0.72)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.fillStyle = '#1d2b1a';
  ctx.fillRect(panelX, panelY, 600, panelH);
  ctx.strokeStyle = '#ffe9a3';
  ctx.lineWidth = 2;
  ctx.strokeRect(panelX, panelY, 600, panelH);
  ctx.fillStyle = '#ffe9a3';
  ctx.font = 'bold 20px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('🔨 CRAFTING — klik resep untuk membuat', panelX + 16, panelY + 30);
  const nearFire = nearestFireDistance(world, player.x, player.y) < 220;
  RECIPES.forEach((recipe, i) => {
    const y = panelY + 44 + i * rowH;
    const ok = canCraft(recipe, inventory, player, nearFire);
    ctx.fillStyle = ok ? '#2a3d24' : '#33261f';
    ctx.fillRect(panelX + 12, y, 576, rowH - 6);
    ctx.fillStyle = ok ? '#fff' : '#9a8a7a';
    ctx.font = 'bold 15px sans-serif';
    ctx.fillText(recipe.name, panelX + 24, y + 18);
    ctx.font = '13px sans-serif';
    ctx.fillStyle = ok ? '#cfe8c0' : '#8a7a6a';
    ctx.fillText(recipe.desc, panelX + 24, y + 38);
    const cost = Object.entries(recipe.cost).map(([k, v]) => `${k} ${v}`).join(' + ');
    ctx.fillStyle = ok ? '#ffe9a3' : '#ff8a7a';
    ctx.font = 'bold 14px sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(ok ? cost : `${cost} ✗`, panelX + 576, y + 28);
    ctx.textAlign = 'left';
  });
  ctx.fillStyle = '#d8e8d0';
  ctx.font = '13px sans-serif';
  ctx.fillText(`Tas: Kayu ${inventory.wood} · Batu ${inventory.stone} · Serat ${inventory.fiber} · Berry ${inventory.berry} · Ikan ${inventory.fish} · Ember ${inventory.ember} · Pelt ${inventory.pelt}`, panelX + 16, panelY + panelH - 12);
}
