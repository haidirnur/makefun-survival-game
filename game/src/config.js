// LAST EMBER — tuning constants for the whole game.
// One place holds every number a designer would tweak: the day length, the drain
// rates, the crafting costs and the wolves. Nothing here is read from anywhere else.
export const VIEW = { width: 1280, height: 720 };
export const WORLD = { width: 2400, height: 1800 };

// A full day is 120 seconds: 75 s of light, then dusk, then 45 s of night.
export const DAY_LENGTH = 120;
export const DAYLIGHT = { dawnEnd: 8, duskStart: 70, nightStart: 88, nightEnd: 118 };

export const PLAYER = {
  radius: 14,
  speed: 175,
  gatherRange: 70,
  throwRange: 380,
  maxHealth: 100,
  maxHunger: 100,
};

export const HUNGER = {
  drainPerSecond: 0.65,
  berry: 18,
  mushroom: 10,
  cookedBerry: 35,
  cookedMushroom: 28,
  meat: 12,
  cookedMeat: 45,
  starveDamagePerSecond: 2,
  regenPerSecond: 1.2,
};

export const COSTS = {
  campfireWood: 5,
  campfireStone: 3,
  torchWood: 2,
  fireFuelPerWood: 60,
  campfireFuel: 150,
};

export const WOLF = {
  hp: 3,
  speed: 132,
  chaseRange: 330,
  biteRange: 32,
  biteDamage: 12,
  biteCooldown: 1.4,
  fireFleeRange: 230,
  meatDrop: 2,
};

export const WORLD_GEN = {
  trees: 48,
  bushes: 18,
  rocks: 16,
  mushrooms: 14,
  flowers: 70,
  grassTufts: 320,
  pond: { x: 1780, y: 420, rx: 230, ry: 130 },
  clearings: [
    { x: 1200, y: 900, r: 190 },
    { x: 480, y: 480, r: 140 },
    { x: 1980, y: 1320, r: 150 },
  ],
};

export const ITEMS = [
  { id: 'wood', name: 'Wood', key: '1' },
  { id: 'stone', name: 'Stone', key: '2' },
  { id: 'berry', name: 'Berries', key: '3' },
  { id: 'mushroom', name: 'Mushroom', key: '4' },
  { id: 'meat', name: 'Wolf Meat', key: '5' },
  { id: 'cooked', name: 'Cooked Meal', key: '6' },
  { id: 'torch', name: 'Torch', key: '7' },
];
