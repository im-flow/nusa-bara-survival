// Nusa Bara — crafting. Every recipe spends one resource to answer a danger:
// fire answers cold and wolves, food answers hunger, tools answer slow gathering.
export const RECIPES = [
  {
    id: 'axe', name: 'Kapak Batu', cost: { stone: 2, wood: 2 },
    desc: 'Gather 2x lebih cepat. Senjata jarak dekat.',
    apply: (player) => { player.hasAxe = true; },
  },
  {
    id: 'spear', name: 'Tombak', cost: { wood: 3, stone: 1 },
    desc: 'Damage 22 vs serigala. Jangkauan lebih jauh.',
    apply: (player) => { player.hasSpear = true; },
  },
  {
    id: 'torch', name: 'Obor', cost: { wood: 1, fiber: 2 },
    desc: 'Cahaya + hangat di malam hari. Serigala menjauh.',
    apply: (player) => { player.hasTorch = true; },
  },
  {
    id: 'campfire', name: 'Campfire', cost: { stone: 4, wood: 4 },
    desc: 'Api unggun: hangat, cahaya, dan tempat memasak.',
    apply: () => {},
    building: 'campfire',
  },
  {
    id: 'shelter', name: 'Shelter', cost: { wood: 8, fiber: 4 },
    desc: 'Gubuk: pulihkan HP di dekatnya, selamat dari hujan.',
    apply: () => {},
    building: 'shelter',
  },
  {
    id: 'wall', name: 'Dinding Kayu', cost: { wood: 3 },
    desc: 'Penghalang — serigala tidak bisa lewat.',
    apply: () => {},
    building: 'wall',
  },
  {
    id: 'spikes', name: 'Jebakan Duri', cost: { wood: 2, stone: 2 },
    desc: 'Melukai serigala yang menginjaknya.',
    apply: () => {},
    building: 'spikes',
  },
  {
    id: 'cookedFish', name: 'Ikan Bakar', cost: { fish: 1 },
    desc: 'Butuh campfire di dekatmu. Hunger +42.',
    apply: () => {},
    needsFire: true,
    gives: { cookedFish: 1 },
  },
  {
    id: 'bandage', name: 'Perban', cost: { fiber: 2, berry: 1 },
    desc: 'Pakai dari hotbar. Health +35.',
    apply: () => {},
    gives: { bandage: 1 },
  },
  {
    id: 'cloak', name: 'Jubah Pelt', cost: { pelt: 2, fiber: 2 },
    desc: 'Warmth turun 2x lebih lambat di malam hari.',
    apply: (player) => { player.hasCloak = true; },
  },
];

export function canCraft(recipe, inventory, player, nearFire) {
  if (recipe.id === 'axe' && player.hasAxe) return false;
  if (recipe.id === 'spear' && player.hasSpear) return false;
  if (recipe.id === 'torch' && player.hasTorch) return false;
  if (recipe.id === 'cloak' && player.hasCloak) return false;
  if (recipe.needsFire && !nearFire) return false;
  for (const [key, amount] of Object.entries(recipe.cost)) {
    if ((inventory[key] || 0) < amount) return false;
  }
  return true;
}

export function craft(recipe, inventory, player) {
  for (const [key, amount] of Object.entries(recipe.cost)) {
    inventory[key] -= amount;
  }
  if (recipe.gives) {
    for (const [key, amount] of Object.entries(recipe.gives)) {
      inventory[key] = (inventory[key] || 0) + amount;
    }
  }
  recipe.apply(player);
  return recipe.building || null;
}

export function recipeById(id) {
  return RECIPES.find((r) => r.id === id) || null;
}
