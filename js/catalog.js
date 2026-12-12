'use strict';
// ---------------------------------------------------------------------------
// Catalog
// ---------------------------------------------------------------------------
const RES = ['food', 'wood', 'stone', 'clay', 'bronze'];
const RES_META = {
    food:   { name: 'Food',   color: '#5f9a3a' },
    wood:   { name: 'Wood',   color: '#8a5a2b' },
    stone:  { name: 'Stone',  color: '#9c978f' },
    clay:   { name: 'Clay',   color: '#c4602f' },
    bronze: { name: 'Bronze', color: '#d4a227' }
};

const HEARTH_STAGES = {
    cave_fire: {
        name: 'Cave Campfire', era: 1,
        desc: 'Where idle tribe members gather. Commit supply here to move the tribe into a new era.',
        upgrades: [
            { id: 'neolithic_hall', name: 'Neolithic Timber Hall', cost: { wood: 6, stone: 5, food: 5 },
              popBonus: 3, yieldMultBonus: 0.10, ecoDelta: 0, socDelta: 8, macroStyle: 'hut', macroCount: 3,
              desc: 'The camp settles into a timber hall. Opens Era II.' }
        ]
    },
    neolithic_hall: {
        name: 'Neolithic Timber Hall', era: 2,
        desc: 'A settled tribe with +10% output on every worker. Choose the wonder that defines Era III.',
        upgrades: [
            { id: 'forge_citadel', name: 'Citadel of the Eternal Forge', cost: { stone: 9, clay: 7, bronze: 6 },
              popBonus: 4, yieldMultBonus: 0.25, ecoDelta: -24, socDelta: 35, macroStyle: 'citadel', macroCount: 4,
              desc: 'A bronze empire: blast furnaces and towers rise across the hills.' },
            { id: 'sun_sanctuary', name: 'Sanctuary of the Living Sun', cost: { wood: 8, food: 8, bronze: 5 },
              popBonus: 3, passiveYields: { food: 6 }, yieldMultBonus: 0.20, ecoDelta: 32, socDelta: -30, macroStyle: 'dome', macroCount: 4,
              desc: 'A symbiotic golden age: botanical domes bloom and felled forests regrow.' }
        ]
    },
    forge_citadel: { name: 'Citadel of the Eternal Forge', era: 3, desc: 'An industrial Era III civilization. Every worker produces +35%.', upgrades: [] },
    sun_sanctuary: { name: 'Sanctuary of the Living Sun', era: 3, desc: 'A solarpunk Era III civilization. +6 food without workers, and every worker produces +30%.', upgrades: [] }
};

const ENV_TYPES = {
    forest: {
        name: 'Wild Forest Grove', kind: 'Forest', maxWorkers: 2, yields: { wood: 3 }, cycleEcoDrift: -0.35,
        desc: 'Lumberjacks bring in wood for as long as they work here.',
        upgrades: [
            { id: 'saw_pit', name: 'Clear-Cut Saw Pit', cost: { wood: 3, stone: 3 }, maxWorkers: 3, yields: { wood: 5 },
              cycleEcoDrift: -0.8, ecoDelta: -16, socDelta: 15, macroStyle: 'hut',
              desc: 'Heavy timber rigs. More wood, and the hillside woods turn to stumps.' },
            { id: 'sacred_grove', name: 'Forester’s Living Grove', cost: { wood: 3, food: 2 }, maxWorkers: 3, yields: { wood: 4, food: 1 },
              cycleEcoDrift: 0.45, ecoDelta: 18, socDelta: -14, macroStyle: 'orchard',
              desc: 'Careful forestry that feeds the tribe and heals the canopy.' }
        ]
    },
    thicket: {
        name: 'Wild Berry Thicket', kind: 'Thicket', maxWorkers: 2, yields: { food: 3 }, cycleEcoDrift: 0,
        desc: 'Foragers bring in food while they work here. Food pays for shelters and upgrades.',
        upgrades: [
            { id: 'plantation', name: 'Cleared Crop Rows', cost: { wood: 3, clay: 2 }, maxWorkers: 3, yields: { food: 5 },
              cycleEcoDrift: -0.2, ecoDelta: -8, socDelta: 8, macroStyle: 'farm',
              desc: 'Wild brush cleared for dense rows of a single crop.' },
            { id: 'wild_orchard', name: 'Permaculture Orchard', cost: { wood: 3, stone: 2 }, maxWorkers: 3, yields: { food: 4, wood: 1 },
              cycleEcoDrift: 0.35, ecoDelta: 16, socDelta: -12, macroStyle: 'farm',
              desc: 'Fruit trees mixed with wild flora. Wildlife moves back in.' }
        ]
    },
    crag: {
        name: 'Craggy Rockface', kind: 'Rockface', maxWorkers: 2, yields: { stone: 3 }, cycleEcoDrift: -0.2,
        desc: 'Miners bring in stone for masonry and kilns.',
        upgrades: [
            { id: 'deep_quarry', name: 'Open-Pit Strip Quarry', cost: { wood: 3, stone: 2 }, maxWorkers: 3, yields: { stone: 5 },
              cycleEcoDrift: -0.7, ecoDelta: -16, socDelta: 16, macroStyle: 'foundry',
              desc: 'Deep excavation. More stone, and dust hangs over the valley.' },
            { id: 'carver_terrace', name: 'Terraced Stone-Carvers', cost: { wood: 3, clay: 2 }, maxWorkers: 3, yields: { stone: 4, clay: 1 },
              cycleEcoDrift: 0.1, ecoDelta: 6, socDelta: 4, macroStyle: 'monolith',
              desc: 'Stepped stone-cutting that also turns up hillside clay.' }
        ]
    },
    river: {
        name: 'Riverbank Reed-Pool', kind: 'River', maxWorkers: 2, yields: { clay: 2, food: 1 }, cycleEcoDrift: 0,
        desc: 'River workers dig clay and catch a little food.',
        upgrades: [
            { id: 'clay_dredge', name: 'Silt & Clay Dredger', cost: { wood: 3, stone: 2 }, maxWorkers: 3, yields: { clay: 5 },
              cycleEcoDrift: -0.45, ecoDelta: -12, socDelta: 14, macroStyle: 'hut',
              desc: 'Timber dredging wheels. Plenty of clay, and the water turns to mud.' },
            { id: 'reed_fishery', name: 'Reed Fishery & Weir', cost: { wood: 3, food: 2 }, maxWorkers: 3, yields: { food: 3, clay: 3 },
              cycleEcoDrift: 0.35, ecoDelta: 15, socDelta: -10, macroStyle: 'farm',
              desc: 'Woven reed weirs that keep the river clear.' }
        ]
    }
};

const PLOT_BUILDINGS = [
    { id: 'shelter', name: 'Tribe Shelter', cost: { wood: 3, food: 2 }, popBonus: 2, maxWorkers: 0, yields: {},
      ecoDelta: -2, socDelta: 4, macroStyle: 'hut',
      desc: 'Houses two more tribe members, so you can staff more sites at once.',
      upgrades: [
          { id: 'longhouse', name: 'Mudbrick Longhouse', cost: { wood: 4, clay: 3, stone: 3 }, popBonus: 3, maxWorkers: 0, yields: {},
            ecoDelta: -6, socDelta: 12, macroStyle: 'hut', desc: 'A sturdy masonry hall. Villages spread up the hillside.' },
          { id: 'treelodge', name: 'Symbiotic Canopy Lodge', cost: { wood: 4, clay: 2 }, popBonus: 2, passiveYields: { food: 3 }, maxWorkers: 0, yields: {},
            ecoDelta: 16, socDelta: -14, macroStyle: 'orchard', desc: 'A living timber lodge woven with fruit vines.' }
      ] },
    { id: 'farm', name: 'Irrigated Farmstead', cost: { wood: 3, stone: 2, clay: 2 }, popBonus: 0, maxWorkers: 2, yields: { food: 5 },
      ecoDelta: 10, socDelta: -6, macroStyle: 'farm',
      desc: 'Farmers bring in more food than foragers. Terraces appear on the hills.',
      upgrades: [
          { id: 'aqueduct', name: 'Valley Aqueduct Farm', cost: { stone: 5, clay: 4, bronze: 2 }, maxWorkers: 3, yields: { food: 7, clay: 2 },
            ecoDelta: 16, socDelta: 8, macroStyle: 'aqueduct', desc: 'Stone aqueduct arches carry water across the valley.' },
          { id: 'conservatory', name: 'Sun-Glass Conservatory', cost: { clay: 4, bronze: 3, food: 3 }, maxWorkers: 3, yields: { food: 9 },
            cycleEcoDrift: 0.5, ecoDelta: 26, socDelta: -22, macroStyle: 'dome', desc: 'Glass houses that feed the tribe and heal bare hills.' }
      ] },
    { id: 'kiln', name: 'Smelting Kiln', cost: { wood: 3, stone: 3, clay: 2 }, popBonus: 0, maxWorkers: 2, yields: { bronze: 2 },
      cycleEcoDrift: -0.4, ecoDelta: -14, socDelta: 18, macroStyle: 'foundry',
      desc: 'Smiths make bronze, needed for advanced upgrades and the Era III wonders.',
      upgrades: [
          { id: 'blast_foundry', name: 'Great Blast Foundry', cost: { stone: 5, clay: 4, bronze: 2 }, maxWorkers: 3, yields: { bronze: 4, stone: 2 },
            cycleEcoDrift: -0.9, ecoDelta: -26, socDelta: 30, macroStyle: 'citadel', desc: 'Towering furnaces under amber skies.' },
          { id: 'solar_forge', name: 'Artisan Mirror Forge', cost: { stone: 4, bronze: 2, food: 3 }, maxWorkers: 3, yields: { bronze: 4 },
            cycleEcoDrift: 0.15, ecoDelta: 12, socDelta: 6, macroStyle: 'dome', desc: 'Polished bronze mirrors smelt with sunlight, without soot.' }
      ] },
    { id: 'monument', name: 'Tribal Totem', cost: { stone: 3, wood: 3, clay: 1 }, popBonus: 0, maxWorkers: 2, speedAuraPerWorker: 0.25, yields: {},
      ecoDelta: 6, socDelta: 0, macroStyle: 'monolith',
      desc: 'Elders here raise the output of every worker in the valley.',
      upgrades: [
          { id: 'stone_shrine', name: 'Standing Stone Sanctuary', cost: { stone: 5, food: 3, bronze: 2 }, maxWorkers: 2, speedAuraPerWorker: 0.35, yields: { food: 2 },
            cycleEcoDrift: 0.45, ecoDelta: 24, socDelta: -22, macroStyle: 'monolith', desc: 'Megalith circles on the ridges, and auroras at night.' },
          { id: 'sky_ziggurat', name: 'Grand Sky Ziggurat', cost: { stone: 6, clay: 4, bronze: 3 }, popBonus: 2, maxWorkers: 2, speedAuraPerWorker: 0.40, yields: { bronze: 1 },
            ecoDelta: -8, socDelta: 28, macroStyle: 'ziggurat', desc: 'A stepped pyramid crowning the far peak.' }
      ] }
];
