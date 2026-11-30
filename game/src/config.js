// Nusa Bara — tuning constants. One place for every number the game balances on,
// so a balance pass touches this file and nothing else.
export const VIEW_W = 1280;
export const VIEW_H = 720;
export const WORLD_W = 2400;
export const WORLD_H = 1800;

// Day cycle, in seconds of play. Dawn and dusk are short; day is for gathering,
// night is when the ash-wolves hunt.
export const DAY_SECONDS = 90;
export const DUSK_SECONDS = 20;
export const NIGHT_SECONDS = 70;
export const DAWN_SECONDS = 20;
export const CYCLE_SECONDS = DAY_SECONDS + DUSK_SECONDS + NIGHT_SECONDS + DAWN_SECONDS;
export const WIN_DAY = 5;

// Player
export const PLAYER_SPEED = 210;
export const PLAYER_RADIUS = 16;
export const DODGE_SPEED = 520;
export const DODGE_SECONDS = 0.22;
export const DODGE_STAMINA = 22;
export const GATHER_RANGE = 78;
export const GATHER_SECONDS = 0.55;
export const GATHER_STAMINA = 6;
export const ATTACK_RANGE = 86;
export const ATTACK_SECONDS = 0.42;
export const AXE_DAMAGE = 14;
export const SPEAR_DAMAGE = 22;

// Stats drain, per second
export const HUNGER_DRAIN = 100 / 260;
export const WARMTH_NIGHT_DRAIN = 100 / 150;
export const WARMTH_RAIN_DRAIN = 100 / 110;
export const WARMTH_FIRE_REGEN = 26;
export const HEALTH_STARVE_DPS = 1.6;
export const HEALTH_FREEZE_DPS = 2.2;
export const HEALTH_FED_REGEN = 1.4;

// Wolves
export const WOLF_SPEED = 165;
export const WOLF_HP = 30;
export const WOLF_DAMAGE = 9;
export const WOLF_ATTACK_SECONDS = 1.1;
export const WOLF_FLEE_FIRE_RADIUS = 190;

// Resources gathered per node hit
export const TREE_WOOD = 3;
export const ROCK_STONE = 3;
export const BUSH_FIBER = 2;
export const BUSH_BERRY = 2;
export const EMBER_SHARD = 1;
export const FISH_PER_CATCH = 1;

// Food values
export const BERRY_FOOD = 14;
export const COOKED_FISH_FOOD = 42;
export const RAW_FISH_FOOD = 8;
export const BANDAGE_HEAL = 35;

// Inventory
export const HOTBAR_SLOTS = 8;
export const HOTBAR_ITEMS = ['axe', 'spear', 'torch', 'berry', 'fish', 'bandage', 'wood', 'stone'];
