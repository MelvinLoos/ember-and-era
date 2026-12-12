'use strict';
// ---------------------------------------------------------------------------
// World state
// ---------------------------------------------------------------------------
const SITE_GAP = 67;
const WORLD_W = 1415;
const BASE_POP = 4;
const SITE_ORDER = ['env:forest', 'env:crag', 'plot', 'env:river', 'env:forest', 'plot', 'env:crag', 'env:thicket', 'plot', 'hearth',
                    'env:forest', 'plot', 'env:river', 'plot', 'env:crag', 'plot', 'env:forest', 'env:river', 'plot', 'env:thicket'];
const HEARTH_X = 70 + SITE_ORDER.indexOf('hearth') * SITE_GAP;

const Game = {
    time: 0,
    dayTime: 0.69,
    res: {}, incoming: {}, allocated: {},
    ecology: 18,
    society: 0,
    sites: [],
    npcs: [],
    decor: [], bgTrees: [], bgBuildings: [], deer: [], popups: [], particles: [],
    openSiteId: null, hoverSiteId: null, focusIdx: -1, dropSiteId: null,
    preview: null,
    cam: { x: HEARTH_X, vx: 0, target: null },
    keys: { left: false, right: false, shift: false },
    coach: { step: 0, done: false }
};
const zero = () => ({ food: 0, wood: 0, stone: 0, clay: 0, bronze: 0 });

function initWorld() {
    Object.assign(Game, {
        time: 0, dayTime: 0.69, res: zero(), incoming: zero(), allocated: zero(),
        ecology: 18, society: 0, sites: [], npcs: [], decor: [], bgTrees: [], bgBuildings: [],
        deer: [], popups: [], particles: [], openSiteId: null, hoverSiteId: null, focusIdx: -1, preview: null
    });
    Game.cam = { x: HEARTH_X - SITE_GAP, vx: 0, target: null }; // frame the hearth and the first thicket
    closeCard();

    SITE_ORDER.forEach((code, i) => {
        const x = 70 + i * SITE_GAP;
        const base = { workers: [], buildAnim: 0, macroTags: [], x };
        if (code === 'hearth') Game.sites.push({ ...base, id: 'hearth', kind: 'hearth', stageId: 'cave_fire' });
        else if (code === 'plot') Game.sites.push({ ...base, id: `plot_${i}`, kind: 'plot', buildingId: null, upgradeId: null });
        else Game.sites.push({ ...base, id: `env_${i}`, kind: 'env', envType: code.split(':')[1], upgradeId: null });
    });

    let seed = 7;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let x = 14; x < WORLD_W - 10; x += 9 + Math.floor(rnd() * 12)) {
        if (Game.sites.some(s => Math.abs(s.x - x) < 24)) continue;
        Game.decor.push({ x, kind: rnd() < 0.55 ? 'pine' : (rnd() < 0.5 ? 'oak' : 'bush'), s: 0.75 + rnd() * 0.45, threshold: -70 + rnd() * 140, phase: rnd() * 6 });
    }
    for (let i = 0; i < 120; i++) Game.bgTrees.push({ x: i * 7.5 + rnd() * 6, s: 0.7 + rnd() * 0.6, threshold: -80 + rnd() * 160 });
    for (let i = 0; i < 5; i++) Game.deer.push({ x: 120 + i * 210, vx: (i % 2 ? -1 : 1) * 5, phase: rnd() * 6 });
    for (let i = 0; i < BASE_POP; i++) spawnNPC(HEARTH_X + (i - 1.5) * 8);

    recalc();
}

function spawnNPC(x) {
    Game.npcs.push({
        uid: 'n' + Math.random().toString(36).slice(2, 8), x, home: (Math.random() - 0.5) * 34,
        siteId: null, slot: 0, state: 'idle', facing: Math.random() < 0.5 ? -1 : 1,
        phase: Math.random() * 6, swing: 0
    });
}

// ---------------------------------------------------------------------------
// Economy
// ---------------------------------------------------------------------------
function siteStats(site) {
    if (site.kind === 'hearth') {
        const st = HEARTH_STAGES[site.stageId];
        return { name: st.name, sub: `Hearth · Era ${['I', 'II', 'III'][st.era - 1]}`, desc: st.desc, maxWorkers: 0, yields: {}, cycleEcoDrift: 0, aura: 0, upgrades: st.upgrades, mode: 'era' };
    }
    if (site.kind === 'env') {
        const base = ENV_TYPES[site.envType];
        const u = site.upgradeId && base.upgrades.find(x => x.id === site.upgradeId);
        if (u) return { name: u.name, sub: `${base.kind} · specialised`, desc: u.desc, maxWorkers: u.maxWorkers, yields: u.yields, cycleEcoDrift: u.cycleEcoDrift || 0, aura: 0, upgrades: [], mode: 'done' };
        return { name: base.name, sub: `${base.kind} · wild`, desc: base.desc, maxWorkers: base.maxWorkers, yields: base.yields, cycleEcoDrift: base.cycleEcoDrift || 0, aura: 0, upgrades: base.upgrades, mode: 'branch' };
    }
    if (!site.buildingId) {
        return { name: 'Open Plot', sub: 'Building plot', desc: 'Commit supply to raise a structure here. You can clear it later and get all of it back.', maxWorkers: 0, yields: {}, cycleEcoDrift: 0, aura: 0, upgrades: PLOT_BUILDINGS, mode: 'build' };
    }
    const b = PLOT_BUILDINGS.find(x => x.id === site.buildingId);
    const u = site.upgradeId && b.upgrades.find(x => x.id === site.upgradeId);
    if (u) return { name: u.name, sub: `${b.name} · upgraded`, desc: u.desc, maxWorkers: u.maxWorkers ?? b.maxWorkers, yields: u.yields || {}, cycleEcoDrift: u.cycleEcoDrift || 0, aura: u.speedAuraPerWorker || 0, upgrades: [], mode: 'done' };
    return { name: b.name, sub: 'Structure', desc: b.desc, maxWorkers: b.maxWorkers, yields: b.yields || {}, cycleEcoDrift: b.cycleEcoDrift || 0, aura: b.speedAuraPerWorker || 0, upgrades: b.upgrades, mode: 'branch' };
}

function globalMult() {
    let m = 1;
    const h = hearth();
    if (h.stageId === 'neolithic_hall') m += 0.10;
    else if (h.stageId === 'forge_citadel') m += 0.35;
    else if (h.stageId === 'sun_sanctuary') m += 0.30;
    for (const s of Game.sites) {
        if (!s.workers.length) continue;
        const a = siteStats(s).aura;
        if (a) m += s.workers.length * a;
    }
    return m;
}

function siteOutput(site, mult = globalMult()) {
    const out = {};
    if (!site.workers.length) return out;
    for (const [k, v] of Object.entries(siteStats(site).yields || {})) out[k] = Math.round(site.workers.length * v * mult);
    return out;
}

const hearth = () => Game.sites.find(s => s.kind === 'hearth');
const idleNPCs = () => Game.npcs.filter(n => !n.siteId);

function committedChoices(site) {
    // Every choice currently standing on a site: its cost stays allocated while it stands.
    if (site.kind === 'hearth') {
        const list = [];
        if (site.stageId !== 'cave_fire') list.push(HEARTH_STAGES.cave_fire.upgrades[0]);
        if (site.stageId === 'forge_citadel' || site.stageId === 'sun_sanctuary') list.push(HEARTH_STAGES.neolithic_hall.upgrades.find(u => u.id === site.stageId));
        return list;
    }
    if (site.kind === 'env') return site.upgradeId ? [ENV_TYPES[site.envType].upgrades.find(u => u.id === site.upgradeId)] : [];
    if (!site.buildingId) return [];
    const b = PLOT_BUILDINGS.find(x => x.id === site.buildingId);
    const list = [b];
    if (site.upgradeId) list.push(b.upgrades.find(u => u.id === site.upgradeId));
    return list;
}

function recalc() {
    const inc = zero(), alloc = zero();
    const mult = globalMult();
    for (const s of Game.sites) {
        for (const c of committedChoices(s)) {
            for (const [k, v] of Object.entries(c.cost || {})) alloc[k] += v;
            for (const [k, v] of Object.entries(c.passiveYields || {})) inc[k] += v;
        }
        for (const [k, v] of Object.entries(siteOutput(s, mult))) inc[k] += v;
    }
    Game.incoming = inc;
    Game.allocated = alloc;
    for (const k of RES) Game.res[k] = inc[k] - alloc[k];
    renderBoard();
}

const canAfford = cost => Object.entries(cost || {}).every(([k, v]) => (Game.res[k] || 0) >= v);

function popupDeltas(x, before) {
    const list = [];
    for (const k of RES) {
        const d = Game.res[k] - before[k];
        if (d) list.push({ text: `${d > 0 ? '+' : '−'}${Math.abs(d)} ${RES_META[k].name}`, color: d > 0 ? RES_META[k].color : '#e36a52' });
    }
    list.forEach((p, i) => Game.popups.push({ x, y: -22 - i * 9, text: p.text, color: p.color, life: 1.6, max: 1.6 }));
}

function assignWorker(site) {
    const st = siteStats(site);
    if (st.maxWorkers <= 0) return false;
    if (site.workers.length >= st.maxWorkers) {
        Sound.refuse();
        toast('This site is full', `${st.name} holds ${st.maxWorkers} workers.`, 'warn');
        return false;
    }
    const idle = idleNPCs();
    if (!idle.length) {
        Sound.refuse();
        toast('Nobody is idle', 'Build a Tribe Shelter for two more workers, or recall someone from another site.', 'warn');
        flashSupply();
        return false;
    }
    const before = { ...Game.res };
    idle.sort((a, b) => Math.abs(a.x - site.x) - Math.abs(b.x - site.x));
    const npc = idle[0];
    npc.siteId = site.id;
    npc.slot = site.workers.length;
    npc.state = 'walking';
    site.workers.push(npc.uid);
    recalc();
    popupDeltas(site.x, before);
    burst(site.x, -16, '#f3c94b', 6);
    Sound.place();
    if (Game.openSiteId === site.id) renderCard();
    coachEvent('assign');
    return true;
}

function removeWorker(site, silent = false) {
    if (!site.workers.length) return;
    const before = { ...Game.res };
    const npc = Game.npcs.find(n => n.uid === site.workers.pop());
    if (npc) { npc.siteId = null; npc.state = 'idle'; }
    recalc();
    if (!silent) { popupDeltas(site.x, before); Sound.lift(); }
    if (Game.openSiteId === site.id) renderCard();
}

function choicesFor(site) {
    const st = siteStats(site);
    return st.upgrades || [];
}

function applyChoice(site, id) {
    const choice = choicesFor(site).find(c => c.id === id);
    if (!choice) return;
    if (!canAfford(choice.cost)) {
        Sound.refuse();
        const missing = Object.entries(choice.cost).filter(([k, v]) => Game.res[k] < v).map(([k, v]) => `${v - Math.max(0, Game.res[k])} ${RES_META[k].name.toLowerCase()}`);
        toast('Not enough supply', `Short by ${missing.join(', ')}. Put more workers on sites that bring it in.`, 'warn');
        return;
    }
    const before = { ...Game.res };
    let count = 2;
    if (site.kind === 'hearth') { site.stageId = choice.id; count = choice.macroCount || 3; }
    else if (site.kind === 'env') site.upgradeId = choice.id;
    else if (!site.buildingId) site.buildingId = choice.id;
    else { site.upgradeId = choice.id; count = 3; }

    for (let i = 0; i < (choice.popBonus || 0); i++) spawnNPC(site.x + (i - (choice.popBonus - 1) / 2) * 6);
    Game.ecology = clamp(Game.ecology + (choice.ecoDelta || 0), -100, 100);
    Game.society = clamp(Game.society + (choice.socDelta || 0), -100, 100);

    const tag = `${site.id}:${choice.id}`;
    site.macroTags.push(tag);
    spawnMacro(choice.macroStyle, count, site.x, tag);

    Game.preview = null;
    recalc();
    popupDeltas(site.x, before);
    site.buildAnim = 1;
    Sound.build();
    burst(site.x, -20, '#f3c94b', 14);
    toast(choice.name, effectSummary(choice), (choice.ecoDelta || 0) >= 10 ? 'good' : '');
    renderCard();
    coachEvent(site.kind === 'plot' && !site.upgradeId ? 'build' : 'upgrade');
}

function clearSite(site) {
    const isPlot = site.kind === 'plot' && site.buildingId;
    const isEnv = site.kind === 'env' && site.upgradeId;
    if (!isPlot && !isEnv) return;
    const before = { ...Game.res };
    if (isPlot) {
        const b = PLOT_BUILDINGS.find(x => x.id === site.buildingId);
        const u = site.upgradeId && b.upgrades.find(x => x.id === site.upgradeId);
        while (site.workers.length) removeWorker(site, true);
        let drop = Math.min((b.popBonus || 0) + ((u && u.popBonus) || 0), Math.max(0, Game.npcs.length - BASE_POP));
        while (drop-- > 0) {
            let i = Game.npcs.findIndex(n => !n.siteId);
            if (i === -1) {
                const busy = Game.sites.find(s => s.workers.length);
                if (busy) removeWorker(busy, true);
                i = Game.npcs.findIndex(n => !n.siteId);
            }
            if (i !== -1) Game.npcs.splice(i, 1);
        }
        site.buildingId = null;
        site.upgradeId = null;
    } else {
        site.upgradeId = null;
        while (site.workers.length > ENV_TYPES[site.envType].maxWorkers) removeWorker(site, true);
    }
    Game.bgBuildings = Game.bgBuildings.filter(b => !site.macroTags.includes(b.tag));
    site.macroTags = [];
    site.buildAnim = 1;
    recalc();
    popupDeltas(site.x, before);
    Sound.clear();
    toast(isPlot ? 'Plot cleared' : 'Wild land restored', 'Everything it held is back in your available supply.', '');
    renderCard();
}

function spawnMacro(style, count, x, tag) {
    if (!style) return;
    for (let i = 0; i < count; i++) {
        Game.bgBuildings.push({
            layer: i % 2 ? 1 : 2, style, tag, seed: Math.random(), grow: 0.05,
            x: clamp(x + (i - (count - 1) / 2) * 60 + (Math.random() - 0.5) * 30, 40, WORLD_W - 40)
        });
    }
}

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// ---------------------------------------------------------------------------
// Words for effects (generated from the data, so they never drift from it)
// ---------------------------------------------------------------------------
const list = obj => Object.entries(obj || {}).map(([k, v]) => `+${v} ${RES_META[k].name.toLowerCase()}`).join(', ');

function effectLines(c) {
    const out = [];
    if (c.maxWorkers) out.push(`${c.maxWorkers} worker slots`);
    if (c.yields && Object.keys(c.yields).length) out.push(`${list(c.yields)} per worker`);
    if (c.popBonus) out.push(`+${c.popBonus} tribe members`);
    if (c.passiveYields) out.push(`${list(c.passiveYields)} with no workers`);
    if (c.speedAuraPerWorker) out.push(`+${Math.round(c.speedAuraPerWorker * 100)}% all output per worker`);
    if (c.yieldMultBonus) out.push(`+${Math.round(c.yieldMultBonus * 100)}% all output`);
    if (c.cycleEcoDrift > 0.05) out.push('Heals the land while worked');
    if (c.cycleEcoDrift < -0.05) out.push('Wears the land while worked');
    return out;
}

function effectSummary(c) {
    return effectLines(c).slice(0, 3).join(' · ') || 'The valley changes around your choice.';
}

const ECO_PHASES = ['Ash Wastes', 'Scarred', 'Balanced', 'Thriving', 'Lush Harmony'];
const SOC_PHASES = ['Solarpunk', 'Symbiotic', 'Tribal', 'Industrious', 'Industrial'];
const phaseIdx = v => clamp(Math.floor((v + 100) / 40), 0, 4);
