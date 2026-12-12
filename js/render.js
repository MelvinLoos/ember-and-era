'use strict';
// ---------------------------------------------------------------------------
// Pixel renderer: the valley is drawn into a low-res buffer and scaled up
// with nearest-neighbour, then crisp overlays are drawn at screen resolution.
// ---------------------------------------------------------------------------
const canvas = $('world');
const ctx = canvas.getContext('2d');
const buf = document.createElement('canvas');
const g = buf.getContext('2d');
const view = { w: 320, h: 190, S: 3, dpr: 1, ground: 150, left: 0 };

function resize() {
    const r = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 3);
    canvas.width = Math.max(1, Math.round(r.width * dpr));
    canvas.height = Math.max(1, Math.round(r.height * dpr));
    const S = Math.max(2, Math.min(Math.round(canvas.height / 158), Math.floor(canvas.width / 200)));
    view.S = S;
    view.dpr = dpr;
    view.w = Math.ceil(canvas.width / S);
    view.h = Math.ceil(canvas.height / S);
    view.ground = view.h - 38;
    buf.width = view.w;
    buf.height = view.h;
}

const hex = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const mixA = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const rgb = a => `rgb(${a[0] | 0},${a[1] | 0},${a[2] | 0})`;
const mix = (a, b, t) => rgb(mixA(hex(a), hex(b), clamp(t, 0, 1)));

const SKY = {
    night: { lush: ['#141429', '#191934', '#1f1e3c', '#272443', '#302949', '#3a2f4f', '#433552'], ash: ['#191314', '#1f1718', '#271c1c', '#2f2220', '#382822', '#422e25', '#4b3428'] },
    twi:   { lush: ['#2b2b52', '#433a66', '#69466e', '#995370', '#c96a66', '#e6905f', '#f2b56c'], ash: ['#33262a', '#4e3330', '#6c4034', '#8c4f36', '#ad6138', '#c87840', '#d8944c'] },
    day:   { lush: ['#3f74ad', '#5a8cc0', '#7ba5cc', '#a3bfd2', '#c9d5cf', '#e8dcbc', '#f4d6a0'], ash: ['#6f6052', '#80705e', '#90806a', '#a08f75', '#ae9b7f', '#bca889', '#c8b393'] }
};

function skyState() {
    const t = Game.dayTime;
    const sh = Math.sin((t - 0.25) * Math.PI * 2);
    const day = clamp((sh - 0.05) / 0.4, 0, 1);
    const night = clamp((-sh - 0.25) / 0.35, 0, 1);
    const twi = Math.max(0, 1 - day - night);
    return { sh, day, night, twi };
}

function R(x, y, w, h, c) { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), w, h); }
function disc(cx, cy, r, c) {
    g.fillStyle = c;
    cx = Math.round(cx); cy = Math.round(cy);
    for (let dy = -r; dy <= r; dy++) {
        const w = Math.round(Math.sqrt(r * r - dy * dy + r * 0.6));
        g.fillRect(cx - w, cy + dy, w * 2 + 1, 1);
    }
}
function tri(cx, top, h, half, c) {
    g.fillStyle = c;
    cx = Math.round(cx); top = Math.round(top);
    for (let i = 0; i < h; i++) {
        const w = Math.round(half * (i + 1) / h);
        g.fillRect(cx - w, top + i, w * 2 + 1, 1);
    }
}

let pal = {};
let lights = [];   // glows drawn after the night tint
let emissive = []; // lit pixels drawn after the night tint

function computePalette(sky) {
    const e = clamp((Game.ecology + 100) / 200, 0, 1);
    const pick = set => set.ash.map((c, i) => mixA(hex(c), hex(set.lush[i]), e));
    const n = pick(SKY.night), tw = pick(SKY.twi), d = pick(SKY.day);
    const bands = n.map((_, i) => {
        const c = [0, 1, 2].map(j => n[i][j] * sky.night + tw[i][j] * sky.twi + d[i][j] * sky.day);
        return c;
    });
    const horizon = bands[6];
    pal = {
        e,
        bands: bands.map(rgb),
        bandsRaw: bands,
        horizon: rgb(horizon),
        far: rgb(mixA(horizon, hex('#4a3f5c'), 0.42)),
        farRim: rgb(mixA(horizon, hex('#6f5f7a'), 0.3)),
        mid: rgb(mixA(horizon, mixA(hex('#5a4934'), hex('#3a5a3c'), e), 0.68)),
        midRim: rgb(mixA(horizon, mixA(hex('#7a6444'), hex('#57784a'), e), 0.55)),
        near: rgb(mixA(horizon, mixA(hex('#4c3d2b'), hex('#30502f'), e), 0.82)),
        nearRim: rgb(mixA(horizon, mixA(hex('#6a5638'), hex('#4f7340'), e), 0.7)),
        leafD: mix('#4b4630', '#2c5530', e),
        leaf: mix('#6d6540', '#447d36', e),
        leafL: mix('#8c8250', '#6ea546', e),
        grassT: mix('#9c8a52', '#9cbd52', e),
        grass: mix('#776a3c', '#5f8f37', e),
        grassD: mix('#5b5030', '#447030', e),
        soil1: mix('#5a3e29', '#523a26', e),
        soil2: '#432e1f',
        soil3: '#33231a',
        soil4: '#261a14',
        water: mix('#4a5a58', '#2f7192', e),
        waterL: mix('#7c8a80', '#86c6d4', e),
        folkSkin: rgb(mixA(hex('#c9a27e'), horizon, 0.5)),
        folkShade: rgb(mixA(hex('#2f4a3a'), horizon, 0.45)),
        folkEmber: rgb(mixA(hex('#d9792b'), horizon, 0.3)),
        folkTunic: ['#8a5a32', '#3f7a6e', '#b06a2a'].map(c => rgb(mixA(hex(c), horizon, 0.5)))
    };
}

function renderWorld() {
    const W = view.w, H = view.h, GY = view.ground;
    const sky = skyState();
    computePalette(sky);
    lights = []; emissive = [];
    g.imageSmoothingEnabled = false;

    // sky: a smooth gradient through the band keys, quantised with an ordered dither (cached)
    drawSky(W, GY);
    drawClouds(W, GY, sky);
    // stars
    if (sky.night > 0.05) {
        g.fillStyle = `rgba(255,244,214,${sky.night * 0.9})`;
        for (let i = 0; i < 46; i++) {
            const sx = ((i * 89 - Game.cam.x * 0.03) % W + W) % W;
            const sy = (i * 37) % Math.floor(GY * 0.55);
            const tw = (Math.sin(Game.time * 2 + i) > 0.85) ? 2 : 1;
            g.fillRect(Math.round(sx), sy, tw, 1);
        }
        if (Game.ecology > 35 && Game.society < -10) {
            for (let x = 0; x < W; x++) {
                const y = 18 + Math.round(Math.sin((x + Game.cam.x * 0.05) * 0.05 + Game.time * 0.3) * 6);
                g.fillStyle = `rgba(110,230,170,${0.16 * sky.night})`;
                g.fillRect(x, y, 1, 10);
            }
        }
    }
    // sun / moon
    const cx = W * (0.15 + ((Game.dayTime + 0.75) % 0.5) * 1.4);
    const up = Math.abs(sky.sh);
    const cy = GY * 0.66 - up * GY * 0.5;
    if (sky.sh > -0.05) {
        disc(cx, cy, 9, 'rgba(255,214,140,0.18)');
        disc(cx, cy, 6, sky.day > 0.5 ? '#fff1c4' : '#ffd48a');
    } else {
        disc(cx, cy, 5, '#e6e2d6');
        R(cx - 2, cy - 1, 2, 2, '#c9c3b6'); R(cx + 1, cy + 2, 1, 1, '#c9c3b6');
    }

    // far ridge
    ridge(0.18, GY - 58, 20, 1.3, pal.far, pal.farRim, true);
    drawBgBuildings(1, 0.18, GY - 58, 20, 1.3);
    // mid hills with forests
    ridge(0.42, GY - 40, 13, 4.1, pal.mid, pal.midRim, false);
    for (const t of Game.bgTrees) {
        const sx = Math.round((t.x - Game.cam.x) * 0.42 + W / 2 + (Game.cam.x * 0.42 - Game.cam.x * 0.42));
        const px = Math.round(t.x * 1 - Game.cam.x * 0.42 + W / 2);
        if (px < -6 || px > W + 6) continue;
        const y = ridgeY(t.x, GY - 40, 13, 4.1);
        bgTree(px, y + 2, t.s, Game.ecology >= t.threshold);
    }
    drawBgBuildings(2, 0.42, GY - 40, 13, 4.1);
    // near meadow
    ridge(BG_RIDGE.f, GY + BG_RIDGE.base, BG_RIDGE.amp, BG_RIDGE.seed, pal.near, pal.nearRim, false);
    if (Game.ecology > -20) for (const d of Game.deer) {
        const lx = Math.round((d.x - Game.cam.x) * 0.7 + W / 2);
        if (lx < -8 || lx > W + 8) continue;
        deer(lx, ridgeY(d.x * BG_RIDGE.f, GY + BG_RIDGE.base, BG_RIDGE.amp, BG_RIDGE.seed) + 1, d.vx > 0 ? 1 : -1, d.phase);
    }
    bgVillagers(W, GY, HEARTH_STAGES[hearth().stageId].era);

    // the play plane
    view.left = Math.round(Game.cam.x - W / 2);
    const L = view.left;
    // ground + cutaway
    R(0, GY, W, H - GY, pal.soil1);
    for (let x = 0; x < W; x++) {
        const wx = x + L;
        const y2 = GY + 8 + Math.round(Math.sin(wx * 0.05) * 1.5 + Math.sin(wx * 0.13) * 1);
        const y3 = GY + 18 + Math.round(Math.sin(wx * 0.03 + 2) * 2);
        const y4 = GY + 28 + Math.round(Math.sin(wx * 0.021 + 4) * 2);
        R(x, y2, 1, H, pal.soil2);
        R(x, y3, 1, H, pal.soil3);
        R(x, y4, 1, H, pal.soil4);
    }
    for (let c = Math.floor(L / 11) - 1; c < (L + W) / 11 + 1; c++) {
        const h = Math.abs(Math.sin(c * 12.9898) * 43758.5453) % 1;
        if (h < 0.45) continue;
        const px = c * 11 + Math.floor(h * 7) - L;
        const py = GY + 6 + Math.floor((h * 97) % 26);
        R(px, py, 2, 1, py > GY + 18 ? '#3f2c20' : '#6b4c34');
        if (h > 0.9) R(px + 1, py - 1, 1, 1, '#7d5c40');
    }
    R(0, GY, W, 1, pal.grassT);
    R(0, GY + 1, W, 2, pal.grass);
    for (let x = 0; x < W; x++) {
        const wx = x + L;
        const h = Math.abs(Math.sin(wx * 7.13) * 1000) % 1;
        if (h > 0.72) R(x, GY - 1, 1, 1, pal.grassT);
        if (h > 0.93) R(x, GY - 2, 1, 1, pal.grass);
        if (h < 0.2) R(x, GY + 3, 1, 1, pal.grassD);
    }

    // underground features per site
    for (const s of Game.sites) {
        const x = s.x - L;
        if (x < -30 || x > W + 30) continue;
        under(s, x, GY);
    }
    // decor
    for (const d of Game.decor) {
        const x = d.x - L;
        if (x < -12 || x > W + 12) continue;
        decor(d, x, GY);
    }
    // sites
    for (const s of Game.sites) {
        const x = s.x - L;
        if (x < -40 || x > W + 40) continue;
        drawSite(s, x, GY);
    }
    // particles (world)
    for (const p of Game.particles) {
        const x = Math.round(p.x - L), y = Math.round(GY + p.y);
        const a = clamp(p.life / p.max, 0, 1);
        if (p.kind === 'smoke') { g.fillStyle = `rgba(150,146,140,${a * 0.35})`; const r = Math.round(1 + (1 - a) * 2); g.fillRect(x - r, y - r, r * 2, r * 2); continue; }
        if (p.kind === 'spark') { emissive.push([x, y, 1, 1, p.color, a]); continue; }
        g.fillStyle = p.color; g.globalAlpha = a; g.fillRect(x, y, 1, 1); g.globalAlpha = 1;
    }
    // foreground grass blades
    g.fillStyle = '#16120f';
    for (let i = 0; i < 18; i++) {
        const wx = i * 97;
        const x = ((wx - Game.cam.x * 1.25) % (W + 60) + (W + 60)) % (W + 60) - 30;
        const sway = Math.round(Math.sin(Game.time * 1.4 + i) * 1);
        g.fillRect(x, H - 6, 1, 6); g.fillRect(x + sway, H - 9, 1, 3); g.fillRect(x + 2, H - 4, 1, 4);
    }

    // night tint and light
    const dark = sky.night * 0.5 + sky.twi * 0.08;
    if (dark > 0.01) { g.fillStyle = `rgba(14,12,36,${dark})`; g.fillRect(0, 0, W, H); }
    const glowK = 0.35 + sky.night * 0.65;
    g.globalCompositeOperation = 'lighter';
    for (const [x, y, r, c] of lights) {
        for (let k = 4; k >= 1; k--) disc(x, y, Math.round(r * 0.7 * k / 4), `rgba(${c},${0.028 * glowK})`);
    }
    g.globalCompositeOperation = 'source-over';
    for (const [x, y, w, h, c, a] of emissive) { g.globalAlpha = a == null ? 1 : a; R(x, y, w, h, c); }
    g.globalAlpha = 1;

    // upscale
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(buf, 0, 0, view.w * view.S, view.h * view.S);
    drawOverlay();
}

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(v => (v + 0.5) / 16);
const skyCache = { c: document.createElement('canvas'), key: '', t: -1 };
function drawSky(W, GY) {
    const key = `${W}x${GY}`;
    if (skyCache.key !== key || Game.time - skyCache.t > 0.4 || Game.time < skyCache.t) {
        const c = skyCache.c;
        c.width = W; c.height = GY + 1;
        const sg = c.getContext('2d');
        const keys = pal.bandsRaw;
        const steps = 18;
        const q = keys.length - 1;
        const at = t => { const f = t * q, i = Math.min(q - 1, Math.floor(f)); return mixA(keys[i], keys[i + 1], f - i); };
        for (let y = 0; y <= GY; y++) {
            const v = (y / GY) * steps;
            const lo = Math.floor(v), frac = v - lo;
            const cLo = rgb(at(Math.min(1, lo / steps))), cHi = rgb(at(Math.min(1, (lo + 1) / steps)));
            sg.fillStyle = cLo; sg.fillRect(0, y, W, 1);
            sg.fillStyle = cHi;
            for (let x = 0; x < W; x++) if (BAYER[(y % 4) * 4 + (x % 4)] < frac) sg.fillRect(x, y, 1, 1);
        }
        skyCache.key = key; skyCache.t = Game.time;
    }
    g.drawImage(skyCache.c, 0, 0);
}

function drawClouds(W, GY, sky) {
    const lit = mixA(hex('#fff6e4'), pal.bandsRaw[6], 0.35 + sky.night * 0.4);
    const shade = mixA(lit, pal.bandsRaw[3], 0.45);
    const top = rgb(lit), bot = rgb(shade);
    for (let i = 0; i < 9; i++) {
        const span = W + 120;
        const x = (((i * 173 + Game.time * (1.2 + (i % 3) * 0.5) - Game.cam.x * 0.06) % span) + span) % span - 60;
        const y = 10 + ((i * 29) % Math.max(20, Math.floor(GY * 0.45)));
        const w = 10 + (i * 7) % 14;
        g.fillStyle = bot;
        g.fillRect(Math.round(x - w), y, w * 2, 3);
        g.fillStyle = top;
        g.fillRect(Math.round(x - w + 2), y - 2, w * 2 - 4, 3);
        g.fillRect(Math.round(x - w * 0.4), y - 4, Math.round(w * 0.9), 3);
        g.fillRect(Math.round(x + w * 0.2), y - 5, Math.round(w * 0.5), 2);
    }
}

function ridgeY(lx, base, amp, seed) {
    return Math.round(base - (Math.sin(lx * 0.011 + seed) * amp * 0.55 + Math.sin(lx * 0.027 + seed * 2) * amp * 0.3 + Math.sin(lx * 0.071 + seed * 3) * amp * 0.15));
}

function ridge(f, base, amp, seed, col, rim, jag) {
    const W = view.w;
    for (let x = 0; x < W; x++) {
        const lx = Game.cam.x * f + (x - W / 2);
        let y = ridgeY(lx, base, amp, seed);
        if (jag) y -= Math.abs(Math.round(Math.sin(lx * 0.31) * 1.6));
        R(x, y, 1, view.ground - y + 1, col);
        R(x, y, 1, 1, rim);
    }
}

function bgTree(x, y, s, alive) {
    const h = Math.round(7 * s);
    if (!alive) { R(x, y - h + 3, 1, h - 3, '#4a3a2c'); R(x - 1, y - h + 4, 1, 1, '#4a3a2c'); return; }
    tri(x, y - h - 2, h, Math.max(1, Math.round(2.5 * s)), pal.leafD);
    R(x, y - 2, 1, 2, '#3b2a1e');
}

function drawBgBuildings(layer, f, base, amp, seed) {
    const W = view.w;
    const sky = skyState();
    for (const b of Game.bgBuildings) {
        if (b.layer !== layer) continue;
        const x = Math.round((b.x - Game.cam.x) * f + W / 2);
        if (x < -20 || x > W + 20) continue;
        const lx = b.x * f;
        const y = ridgeY(lx, base, amp, seed) + 2;
        const s = (layer === 1 ? 0.6 : 1) * b.grow;
        const c = layer === 1 ? pal.far : pal.mid;
        const dk = layer === 1 ? mix('#3a3048', '#3a3048', 0) : '#2e2722';
        const lit = sky.night > 0.2 || b.style === 'citadel';
        const u = v => Math.max(1, Math.round(v * s));
        switch (b.style) {
            case 'farm':
                R(x - u(10), y - u(2), u(20), u(2), mix('#8a8a3a', '#7aa63a', pal.e));
                R(x - u(7), y - u(4), u(14), u(2), mix('#9a9440', '#8cbc44', pal.e));
                R(x - u(4), y - u(6), u(8), u(2), mix('#a8a048', '#a0cc50', pal.e));
                break;
            case 'hut': case 'orchard':
                R(x - u(4), y - u(4), u(8), u(4), dk);
                tri(x, y - u(8), u(4), u(5), b.style === 'orchard' ? pal.leafD : '#5a3a26');
                if (lit) emissive.push([x - 1, y - u(3), 1, 1, '#ffcf6a']);
                break;
            case 'foundry': case 'citadel': {
                const t = b.style === 'citadel' ? 1.5 : 1;
                R(x - u(5), y - u(6 * t), u(10), u(6 * t), dk);
                R(x + u(2), y - u(11 * t), u(2), u(6 * t), '#2a2422');
                if (b.style === 'citadel') { R(x - u(6), y - u(10 * t), u(2), u(5 * t), dk); R(x - u(3), y - u(13 * t), u(3), u(5 * t), dk); }
                if (lit) emissive.push([x - u(3), y - u(3), u(2), 1, '#ff8a3a']);
                if (Math.random() < 0.02) Game.particles.push({ kind: 'smoke', x: Game.cam.x + (x - W / 2), y: y - view.ground - u(12 * t), vx: -2, vy: -4, life: 2.5, max: 2.5 });
                break;
            }
            case 'monolith':
                R(x - u(4), y - u(6), u(2), u(6), '#8a857c'); R(x + u(2), y - u(6), u(2), u(6), '#8a857c'); R(x - u(5), y - u(7), u(10), u(1), '#8a857c');
                if (lit) emissive.push([x, y - u(3), 1, 1, '#7ef0b0']);
                break;
            case 'aqueduct':
                R(x - u(12), y - u(8), u(24), u(2), '#b4ab9c');
                for (let p = -10; p <= 8; p += 6) R(x + u(p), y - u(6), u(2), u(6), '#b4ab9c');
                break;
            case 'dome':
                disc(x, y, u(5), 'rgba(150,230,200,0.55)');
                R(x - u(5), y - u(6), u(11), 1, '#e8c25a');
                break;
            case 'ziggurat':
                R(x - u(10), y - u(4), u(20), u(4), '#9a5a2a'); R(x - u(7), y - u(8), u(14), u(4), '#9a5a2a'); R(x - u(4), y - u(12), u(8), u(4), '#9a5a2a');
                emissive.push([x, y - u(13), 1, 1, '#ffe27a']);
                break;
        }
    }
}

function deer(x, y, dir, ph) {
    const hop = Math.round(Math.abs(Math.sin(ph)) * 1);
    const c = '#3a2c22';
    y -= hop;
    R(x - 3, y - 4, 6, 2, c);
    R(x - 3, y - 2, 1, 2, c); R(x + 2, y - 2, 1, 2, c);
    R(x + (dir > 0 ? 2 : -3), y - 7, 1, 3, c);
    R(x + (dir > 0 ? 2 : -4), y - 7, 2, 1, c);
}

function decor(d, x, GY) {
    const alive = Game.ecology >= d.threshold;
    if (d.kind === 'pine') {
        const h = Math.round(16 * d.s);
        if (!alive) { R(x, GY - 4, 2, 4, '#4b3021'); return; }
        R(x, GY - 3, 2, 3, '#4b3021');
        tri(x, GY - h - 3, Math.round(h * 0.55), Math.round(4 * d.s), pal.leafD);
        tri(x, GY - Math.round(h * 0.7) - 3, Math.round(h * 0.6), Math.round(5 * d.s), pal.leaf);
        R(x - 1, GY - Math.round(h * 0.6), 1, 1, pal.leafL);
    } else if (d.kind === 'oak') {
        const h = Math.round(13 * d.s);
        if (!alive) { R(x, GY - 5, 2, 5, '#4b3021'); R(x + 2, GY - 5, 1, 1, '#4b3021'); return; }
        R(x, GY - h, 2, h, '#4b3021');
        const sw = Math.round(Math.sin(Game.time * 1.2 + d.phase) * 0.6);
        disc(x + 1 + sw, GY - h - 3, Math.round(5 * d.s), pal.leafD);
        disc(x + sw, GY - h - 4, Math.round(4 * d.s), pal.leaf);
        R(x - 1 + sw, GY - h - 6, 2, 1, pal.leafL);
    } else {
        if (!alive) { R(x - 2, GY - 1, 4, 1, '#6b5a3a'); return; }
        disc(x, GY - 2, 3, pal.leafD); R(x - 1, GY - 4, 2, 1, pal.leaf);
    }
}

function under(s, x, GY) {
    if (s.kind === 'env' && s.envType === 'river') {
        const muddy = s.upgradeId === 'clay_dredge';
        const water = muddy ? '#6a5a3e' : pal.water;
        for (let dx = -16; dx <= 16; dx++) {
            const depth = Math.round(11 * (1 - (dx / 17) ** 2));
            R(x + dx, GY, 1, depth, water);
            R(x + dx, GY + depth, 1, 1, '#2b1f17');
        }
        R(x - 15, GY, 31, 1, muddy ? '#8a7a54' : pal.waterL);
        const w = Math.round(Math.sin(Game.time * 2 + s.x) * 3);
        R(x - 8 + w, GY + 3, 6, 1, muddy ? '#7d6c48' : pal.waterL);
        R(x + 2 - w, GY + 6, 4, 1, muddy ? '#7d6c48' : pal.waterL);
        if (s.upgradeId === 'reed_fishery' && Math.sin(Game.time * 1.7 + s.x) > 0.6) R(x - 3 + w, GY + 4, 2, 1, '#e6d8b0');
    } else if (s.kind === 'env' && (s.envType === 'forest' || s.envType === 'thicket')) {
        const reach = 5 + Math.round(pal.e * 12);
        g.fillStyle = mix('#5a4030', '#6a7a3a', pal.e);
        for (const ox of [-6, 0, 6]) {
            for (let i = 0; i < reach; i++) g.fillRect(x + ox + Math.round(ox * i / 9 + Math.sin(i * 0.8 + ox) * 0.8), GY + 3 + i, 1, 1);
        }
    } else if ((s.kind === 'plot' && s.buildingId) || s.kind === 'hearth') {
        for (let i = -3; i <= 2; i++) R(x + i * 5, GY + 3, 4, 2, i % 2 ? '#6e6458' : '#7d7366');
        for (let i = -2; i <= 1; i++) R(x + i * 5 + 2, GY + 6, 4, 2, i % 2 ? '#5e554b' : '#6e6458');
    }
}

// ---- ridge villagers: 3x5 buffer-pixel figures on the near-meadow ridge, integer coords only ----
function ridgeFolk(x, y, n, era, k) {
    const walk = n.state === 'walking', work = n.state === 'working';
    const step = walk && Math.sin(n.phase + k * 2) > 0 ? 1 : 0;
    const f = n.facing || 1;
    R(x - 1 + step, y - 2, 1, 2, pal.folkShade);
    R(x + 1 - step, y - 2, 1, 2, pal.folkShade);
    R(x - 1, y - 4, 3, 2, pal.folkTunic[era - 1] || pal.folkTunic[0]);
    R(x + (f > 0 ? -1 : 1), y - 4, 1, 2, pal.folkShade);
    R(x, y - 5, 1, 1, pal.folkSkin);
    if (work) {
        const site = Game.sites.find(s => s.id === n.siteId);
        const warm = site && (site.kind === 'hearth' || site.buildingId === 'kiln');
        R(x + f * 2, Math.sin(n.swing + k) > 0 ? y - 6 : y - 4, 1, 1, warm ? pal.folkEmber : pal.folkShade);
    } else if (walk && n.siteId) {
        const site = Game.sites.find(s => s.id === n.siteId);
        const yl = site && siteStats(site).yields;
        const r = yl && RES.find(q => yl[q] > 0);
        if (r) R(x - f * 2, y - 4, 1, 1, rgb(mixA(hex(RES_META[r].color), pal.bandsRaw[6], 0.5)));
    }
}

function bgVillagers(W, GY, era) {
    const B = BG_RIDGE;
    for (const n of Game.npcs) {
        const sx = Math.round((n.x - Game.cam.x) * B.f + W / 2);
        if (sx < -12 || sx > W + 12) continue;
        const y = ridgeY(n.x * B.f, GY + B.base, B.amp, B.seed) + 1;
        for (let k = 0; k < BG_VILLAGERS_PER_WORKER; k++) ridgeFolk(sx - k * 4 * (n.facing || 1), y, n, era, k);
    }
}

// ---- sites ----
function drawSite(s, x, GY) {
    const pop = s.buildAnim > 0 ? Math.round(Math.sin(s.buildAnim * Math.PI) * 2) : 0;
    const y = GY - pop;
    if (Game.dropSiteId === s.id || Game.openSiteId === s.id || Game.hoverSiteId === s.id) {
        const c = Game.dropSiteId === s.id ? '#ffd860' : (Game.openSiteId === s.id ? '#f3c94b' : 'rgba(243,201,75,0.6)');
        R(x - 18, GY + 1, 36, 1, c);
        R(x - 20, GY, 2, 3, c); R(x + 18, GY, 2, 3, c);
    }
    if (s.kind === 'hearth') return drawHearth(s, x, y);
    if (s.kind === 'env') return ({ forest: drawForest, thicket: drawThicket, crag: drawCrag, river: drawRiver })[s.envType](s, x, y);
    return drawPlot(s, x, y);
}

function fire(x, y, size) {
    const t = Game.time * 10;
    const cols = ['#ff7a2a', '#ffb347', '#ffe48a'];
    for (let i = -size; i <= size; i++) {
        const h = Math.max(1, Math.round((size + 2 - Math.abs(i)) * 1.6 + Math.sin(t + i * 2.1) * 1.5));
        emissive.push([x + i, y - h, 1, h, cols[0]]);
        if (Math.abs(i) < size) emissive.push([x + i, y - Math.round(h * 0.6), 1, Math.round(h * 0.6), cols[1]]);
        if (Math.abs(i) < size - 1) emissive.push([x + i, y - Math.round(h * 0.3), 1, Math.round(h * 0.3), cols[2]]);
    }
    lights.push([x, y - 4, 28 + size * 4, '255,150,60']);
}

function drawHearth(s, x, y) {
    const st = s.stageId;
    if (st === 'cave_fire') {
        // rock overhang
        disc(x, y - 9, 13, '#5f574e');
        disc(x - 3, y - 12, 9, '#6e665c');
        R(x - 13, y - 9, 27, 9, '#5f574e');
        disc(x, y - 3, 7, '#241c18');
        R(x - 7, y - 3, 15, 3, '#241c18');
        R(x - 10, y - 18, 3, 1, '#857c70'); R(x + 4, y - 20, 4, 1, '#857c70');
    } else if (st === 'neolithic_hall') {
        R(x - 16, y - 12, 32, 12, '#6a4630');
        for (let i = -15; i < 16; i += 4) R(x + i, y - 12, 1, 12, '#563826');
        tri(x, y - 24, 12, 20, '#a8894a');
        tri(x, y - 24, 6, 9, '#c2a25a');
        R(x - 3, y - 7, 6, 7, '#2a1c14');
        emissive.push([x - 2, y - 6, 4, 6, '#ffb04a']);
    } else if (st === 'forge_citadel') {
        R(x - 18, y - 16, 36, 16, '#6a5a50');
        R(x - 20, y - 26, 8, 26, '#5e4f46'); R(x + 12, y - 26, 8, 26, '#5e4f46');
        for (let i = -20; i < 20; i += 3) R(x + i, y - 28 + ((i / 3) % 2 ? 0 : 1), 2, 2, '#5e4f46');
        R(x - 2, y - 34, 4, 18, '#3a302c');
        emissive.push([x - 17, y - 20, 2, 2, '#ff8a3a'], [x + 15, y - 20, 2, 2, '#ff8a3a'], [x - 4, y - 8, 8, 8, '#ff9a4a']);
        lights.push([x, y - 20, 36, '255,120,40']);
        if (Math.random() < 0.1) Game.particles.push({ kind: 'smoke', x: s.x, y: -36, vx: -3, vy: -7, life: 3, max: 3 });
    } else {
        for (let dy = 0; dy < 20; dy++) {
            const w = Math.round(Math.sqrt(400 - dy * dy));
            R(x - w, y - dy, w * 2, 1, dy % 4 === 0 ? 'rgba(232,194,90,0.9)' : 'rgba(150,230,200,0.55)');
        }
        for (let i = -16; i <= 16; i += 8) R(x + i, y - Math.round(Math.sqrt(400 - i * i)), 1, Math.round(Math.sqrt(400 - i * i)), 'rgba(232,194,90,0.8)');
        disc(x - 8, y - 6, 4, pal.leaf); disc(x + 7, y - 7, 5, pal.leafL);
        lights.push([x, y - 12, 34, '180,255,200']);
    }
    // ring of stones and fire, always
    for (let i = -6; i <= 6; i += 3) R(x + i, y - 1, 2, 1, '#8a8276');
    R(x - 4, y - 2, 8, 1, '#5a3a24');
    fire(x, y - 1, 3);
}

function tree(x, y, s, leaf, leafL, fruit) {
    const h = Math.round(18 * s);
    R(x, y - h, 2, h, '#4b3021');
    R(x + 2, y - Math.round(h * 0.6), 2, 1, '#4b3021');
    const sw = Math.round(Math.sin(Game.time * 1.3 + x) * 0.7);
    disc(x + 1 + sw, y - h - 2, Math.round(7 * s), pal.leafD);
    disc(x + sw, y - h - 3, Math.round(6 * s), leaf);
    disc(x - 1 + sw, y - h - 5, Math.round(3 * s), leafL);
    if (fruit) for (const [fx, fy] of [[-3, -1], [3, 0], [0, 2], [4, -4]]) R(x + fx + sw, y - h - 3 + fy, 1, 1, fruit);
}

function drawForest(s, x, y) {
    if (s.upgradeId === 'saw_pit') {
        R(x - 12, y - 14, 2, 14, '#6a4630'); R(x + 10, y - 14, 2, 14, '#6a4630'); R(x - 13, y - 15, 26, 2, '#7a5236');
        R(x - 1, y - 13, 1, 9, '#bdb6aa');
        R(x - 8, y - 3, 4, 3, '#5a3a24'); R(x + 4, y - 4, 4, 4, '#5a3a24'); R(x - 7, y - 3, 2, 1, '#c49a6a'); R(x + 5, y - 4, 2, 1, '#c49a6a');
        for (let i = 0; i < 3; i++) R(x - 16 + i, y - 2 - i * 2, 9, 2, i % 2 ? '#7a5236' : '#8c6240');
        return;
    }
    const lush = s.upgradeId === 'sacred_grove';
    tree(x - 7, y, 1, lush ? '#3f8a3a' : pal.leaf, lush ? '#7ccf58' : pal.leafL, lush ? '#ff7a5a' : null);
    tree(x + 6, y, 0.85, lush ? '#3f8a3a' : pal.leaf, lush ? '#7ccf58' : pal.leafL, lush ? '#ffd35a' : null);
    if (lush) { R(x, y - 4, 1, 3, '#6a4630'); emissive.push([x - 1, y - 6, 3, 2, '#ffe08a']); lights.push([x, y - 5, 10, '255,220,120']); }
}

function drawThicket(s, x, y) {
    if (s.upgradeId === 'plantation') {
        for (let r = -12; r <= 12; r += 4) {
            R(x + r, y - 7, 1, 7, '#7a8a2a');
            R(x + r - 1, y - 8, 3, 2, '#e4c24a');
            R(x + r, y - 4, 2, 1, '#9aaa3a');
        }
        R(x - 14, y - 1, 29, 1, '#5a3e29');
        return;
    }
    if (s.upgradeId === 'wild_orchard') {
        tree(x - 7, y, 0.7, '#4a8f3a', '#86cf5a', '#ff6a4a');
        tree(x + 6, y, 0.65, '#4a8f3a', '#86cf5a', '#ffc04a');
        disc(x, y - 3, 3, pal.leafD);
        return;
    }
    disc(x - 6, y - 5, 5, pal.leafD); disc(x + 1, y - 7, 7, pal.leafD); disc(x + 8, y - 4, 5, pal.leafD);
    disc(x - 5, y - 6, 4, pal.leaf); disc(x + 1, y - 8, 5, pal.leaf); disc(x + 7, y - 5, 4, pal.leaf);
    R(x - 1, y - 12, 3, 1, pal.leafL); R(x - 7, y - 9, 2, 1, pal.leafL);
    for (const [bx, by] of [[-7, -5], [-3, -9], [2, -6], [5, -10], [8, -4], [0, -3], [-4, -3]]) R(x + bx, y + by, 1, 1, '#d94a6a');
}

function drawCrag(s, x, y) {
    const rock = (dx, w, h, c, cL) => {
        for (let i = 0; i < h; i++) {
            const ww = Math.round(w * (0.45 + 0.55 * i / h));
            R(x + dx - ww, y - h + i, ww * 2, 1, c);
        }
        R(x + dx - Math.round(w * 0.3), y - h, Math.round(w * 0.5), 1, cL);
    };
    if (s.upgradeId === 'deep_quarry') {
        rock(-4, 12, 16, '#6a6258', '#8e857a');
        for (let i = 0; i < 4; i++) R(x - 2 + i * 3, y - 4 - i * 3, 12 - i * 3, 3, i % 2 ? '#8e857a' : '#a39a8c');
        R(x + 10, y - 20, 1, 20, '#7a5236'); R(x + 14, y - 20, 1, 20, '#7a5236'); R(x + 9, y - 20, 7, 1, '#7a5236');
        R(x + 12, y - 19, 1, 8, '#bdb6aa');
        return;
    }
    if (s.upgradeId === 'carver_terrace') {
        for (let i = 0; i < 4; i++) R(x - 14 + i * 3, y - 4 - i * 4, 28 - i * 6, 4, i % 2 ? '#8a8276' : '#9c9486');
        R(x - 10, y - 3, 3, 3, '#b8ae9e'); R(x + 6, y - 3, 4, 3, '#b8ae9e');
        R(x - 2, y - 15, 3, 1, '#c26a3a');
        return;
    }
    rock(-5, 11, 20, '#5f574e', '#8a8276');
    rock(6, 8, 13, '#6e665c', '#958c80');
    R(x - 2, y - 14, 1, 4, '#4a443d'); R(x - 9, y - 8, 1, 3, '#4a443d');
}

function drawRiver(s, x, y) {
    const c = s.upgradeId === 'reed_fishery' ? '#6aaa4a' : pal.grass;
    for (const [rx, h] of [[-15, 7], [-13, 9], [13, 8], [15, 6], [11, 5]]) { R(x + rx, y - h, 1, h, c); R(x + rx, y - h - 1, 1, 2, '#8a6a3a'); }
    R(x - 18, y - 2, 3, 2, '#9a5a3a'); R(x + 16, y - 1, 3, 1, '#9a5a3a');
    if (s.upgradeId === 'clay_dredge') {
        const a = Game.time * (s.workers.length ? 2 : 0.3);
        R(x + 8, y - 16, 2, 16, '#6a4630');
        for (let k = 0; k < 4; k++) {
            const ang = a + k * Math.PI / 2;
            R(x + 9 + Math.round(Math.cos(ang) * 6), y - 9 + Math.round(Math.sin(ang) * 6), 2, 2, '#8c6240');
        }
        R(x - 6, y - 4, 8, 3, '#8a6a4a');
    } else if (s.upgradeId === 'reed_fishery') {
        for (let i = -12; i <= 12; i += 3) R(x + i, y - 4, 1, 6, '#a8884a');
        R(x - 12, y - 3, 25, 1, '#c4a25a');
    }
}

function drawPlot(s, x, y) {
    if (!s.buildingId) {
        R(x - 14, y - 4, 2, 4, '#7a5236'); R(x + 12, y - 4, 2, 4, '#7a5236');
        R(x - 14, y - 4, 28, 1, 'rgba(196,160,96,0.55)');
        R(x - 1, y - 14, 2, 14, '#6a4630');
        R(x - 6, y - 15, 12, 6, '#a8784a'); R(x - 6, y - 15, 12, 1, '#c4945a');
        R(x - 3, y - 13, 6, 1, '#5a3a24'); R(x - 3, y - 11, 4, 1, '#5a3a24');
        return;
    }
    const b = s.buildingId, u = s.upgradeId;
    if (b === 'shelter') {
        if (u === 'longhouse') {
            R(x - 17, y - 11, 34, 11, '#9a5a3a');
            for (let i = 0; i < 11; i += 3) R(x - 17, y - 11 + i, 34, 1, '#8a4e32');
            tri(x, y - 19, 8, 19, '#a8894a');
            R(x - 3, y - 7, 5, 7, '#2a1c14'); emissive.push([x - 12, y - 7, 2, 2, '#ffcf6a'], [x + 9, y - 7, 2, 2, '#ffcf6a']);
        } else if (u === 'treelodge') {
            tree(x + 8, y, 1.2, '#3f8a3a', '#7ccf58', '#ff7a5a');
            R(x - 12, y - 10, 16, 10, '#7a5236'); tri(x - 4, y - 16, 6, 10, '#3f8a3a');
            R(x - 6, y - 6, 3, 6, '#2a1c14'); emissive.push([x + 0, y - 8, 2, 2, '#ffcf6a']);
            for (let i = 0; i < 6; i++) R(x - 12 + i * 3, y - 10 + (i % 2), 1, 1, '#6aaa4a');
        } else {
            tri(x, y - 15, 15, 11, '#8a6a46');
            tri(x, y - 15, 15, 5, '#a8845a');
            R(x - 2, y - 6, 4, 6, '#2a1c14');
            R(x - 1, y - 18, 1, 3, '#6a4630'); R(x + 1, y - 17, 1, 2, '#6a4630');
        }
    } else if (b === 'farm') {
        if (u === 'aqueduct') {
            R(x - 18, y - 20, 36, 3, '#b4ab9c'); R(x - 18, y - 21, 36, 1, pal.waterL);
            for (const p of [-16, -4, 8]) { R(x + p, y - 17, 3, 17, '#a39a8c'); R(x + p + 3, y - 17, 9, 1, '#a39a8c'); }
        } else if (u === 'conservatory') {
            for (let dy = 0; dy < 15; dy++) { const w = Math.round(Math.sqrt(225 - dy * dy)) + 3; R(x - w, y - dy, w * 2, 1, dy % 4 === 0 ? 'rgba(232,194,90,0.85)' : 'rgba(170,236,210,0.45)'); }
            lights.push([x, y - 8, 22, '200,255,210']);
        }
        for (let r = -15; r <= 13; r += 5) { R(x + r, y - 2, 4, 2, '#5a3e29'); R(x + r + 1, y - 4, 2, 2, '#6aaa3a'); R(x + r + 1, y - 5, 1, 1, '#8ccc4a'); }
        if (!u) { R(x + 10, y - 9, 8, 7, '#7a5236'); tri(x + 14, y - 13, 4, 6, '#a8894a'); }
    } else if (b === 'kiln') {
        if (u === 'blast_foundry') {
            R(x - 16, y - 12, 18, 12, '#6a4a3a'); R(x + 2, y - 28, 6, 28, '#4a3a32'); R(x + 1, y - 29, 8, 2, '#3a2e28');
            R(x - 13, y - 9, 6, 4, '#2a1c14');
            emissive.push([x - 12, y - 8, 4, 3, '#ff8a3a'], [x + 4, y - 22, 2, 2, '#ffb04a']);
            lights.push([x - 6, y - 8, 22, '255,120,40']);
        } else if (u === 'solar_forge') {
            for (const [mx, my] of [[-16, -10], [-10, -14], [10, -14], [16, -10]]) { R(x + mx, y + my, 4, 2, '#e8c25a'); R(x + mx + 1, y + my + 2, 1, -my - 2, '#6a4630'); }
            disc(x, y - 6, 6, '#b06a3a'); R(x - 2, y - 4, 4, 4, '#2a1c14');
            emissive.push([x - 1, y - 3, 2, 2, '#ffd36a']);
        } else {
            for (let dy = 0; dy < 14; dy++) { const w = Math.round(9 * Math.sqrt(1 - (dy / 15) ** 2)); R(x - w, y - dy, w * 2, 1, dy % 3 ? '#a85a34' : '#94502e'); }
            R(x + 3, y - 20, 4, 8, '#5a4a40');
            R(x - 3, y - 5, 6, 5, '#2a1c14');
            emissive.push([x - 2, y - 4, 4, 4, s.workers.length ? '#ff9a3a' : '#a8501e']);
            if (s.workers.length) lights.push([x, y - 4, 14, '255,130,50']);
        }
    } else if (b === 'monument') {
        if (u === 'sky_ziggurat') {
            R(x - 16, y - 6, 32, 6, '#a0602e'); R(x - 11, y - 12, 22, 6, '#ae6c34'); R(x - 6, y - 18, 12, 6, '#bc783a');
            R(x - 16, y - 6, 32, 1, '#c4864a'); R(x - 11, y - 12, 22, 1, '#d0924e');
            fire(x, y - 18, 1);
        } else if (u === 'stone_shrine') {
            for (const p of [-13, -3, 7]) { R(x + p, y - 15, 5, 15, '#8a8276'); R(x + p, y - 15, 5, 1, '#a8a092'); }
            R(x - 14, y - 18, 13, 3, '#958c80'); R(x + 1, y - 18, 12, 3, '#958c80');
            emissive.push([x - 1, y - 9, 2, 2, '#7ef0b0']); lights.push([x, y - 9, 16, '120,240,170']);
        } else {
            R(x - 2, y - 22, 5, 22, '#7a5236');
            R(x - 3, y - 20, 7, 3, '#c26a3a'); R(x - 3, y - 13, 7, 3, '#2f4a3a'); R(x - 3, y - 7, 7, 2, '#d9a040');
            R(x - 7, y - 18, 4, 2, '#7a5236'); R(x + 4, y - 18, 4, 2, '#7a5236');
            R(x - 1, y - 19, 1, 1, '#1a120c'); R(x + 1, y - 19, 1, 1, '#1a120c');
        }
    }
}

// ---- crisp overlay at screen resolution ----
function drawOverlay() {
    const S = view.S, k = view.dpr;
    const L = Game.cam.x - view.w / 2;
    const sx = wx => Math.round((wx - view.left) * S);
    const GYs = view.ground * S;
    ctx.save();
    ctx.textAlign = 'center';

    for (const s of Game.sites) {
        const x = sx(s.x);
        if (x < -80 || x > canvas.width + 80) continue;
        const st = siteStats(s);
        // worker slots: wooden discs over the site
        if (st.maxWorkers > 0) {
            const r = 4.5 * k, gap = 12 * k;
            const y0 = GYs + 13 * S;
            const total = (st.maxWorkers - 1) * gap;
            for (let i = 0; i < st.maxWorkers; i++) {
                const px = x - total / 2 + i * gap;
                ctx.beginPath(); ctx.arc(px, y0, r, 0, Math.PI * 2);
                ctx.fillStyle = i < s.workers.length ? '#d9792b' : 'rgba(245,236,214,0.85)';
                ctx.fill();
                ctx.lineWidth = 1.5 * k; ctx.strokeStyle = '#2f4a3a'; ctx.stroke();
            }
            if (s.workers.length) {
                const out = siteOutput(s);
                const ent = Object.entries(out)[0];
                let txt = '', col = '#f3c94b';
                if (ent) { txt = `+${ent[1]}`; col = RES_META[ent[0]].color; }
                else if (st.aura) txt = `+${Math.round(s.workers.length * st.aura * 100)}%`;
                if (txt) {
                    ctx.font = `700 ${11 * k}px 'Pixelify Sans', monospace`;
                    const w = ctx.measureText(txt).width + 10 * k;
                    const bx = x + total / 2 + 10 * k, by = y0 - 8 * k;
                    roundRect(bx, by, w, 16 * k, 4 * k);
                    ctx.fillStyle = '#f5ecd6'; ctx.fill();
                    ctx.lineWidth = 1.5 * k; ctx.strokeStyle = '#2f4a3a'; ctx.stroke();
                    ctx.fillStyle = col; ctx.fillRect(bx + 3 * k, by + 4 * k, 3 * k, 8 * k);
                    ctx.fillStyle = '#2f4a3a'; ctx.textAlign = 'left';
                    ctx.fillText(txt, bx + 8 * k, by + 12 * k);
                    ctx.textAlign = 'center';
                }
            }
        }
        // name plate on hover, focus, drop or open
        const active = Game.hoverSiteId === s.id || Game.openSiteId === s.id || Game.dropSiteId === s.id;
        if (active) {
            let label = st.name;
            if (Game.dropSiteId === s.id) label = st.maxWorkers > s.workers.length ? `Place on ${st.name}` : `${st.name} is full`;
            else if (s.kind === 'plot' && !s.buildingId) label = 'Open plot · build here';
            else if (st.maxWorkers) label = `${st.name} · ${s.workers.length}/${st.maxWorkers}`;
            ctx.font = `600 ${13 * k}px Signika, sans-serif`;
            const w = ctx.measureText(label).width + 18 * k;
            const y = GYs - 38 * S - 26 * k;
            roundRect(x - w / 2, y, w, 22 * k, 6 * k);
            ctx.fillStyle = '#f5ecd6'; ctx.fill();
            ctx.lineWidth = 2 * k; ctx.strokeStyle = '#2f4a3a'; ctx.stroke();
            ctx.fillStyle = '#2f4a3a';
            ctx.fillText(label, x, y + 15.5 * k);
        }
    }

    // coach pointer
    if (!Game.coach.done) {
        const t = COACH[Game.coach.step].target();
        if (t && Game.openSiteId !== t.id) {
            const x = sx(t.x);
            const bob = Math.sin(Game.time * 5) * 4 * k;
            const y = GYs - 26 * S - 22 * k + bob;
            ctx.beginPath();
            ctx.moveTo(x, y + 14 * k); ctx.lineTo(x - 9 * k, y); ctx.lineTo(x - 3.5 * k, y); ctx.lineTo(x - 3.5 * k, y - 10 * k);
            ctx.lineTo(x + 3.5 * k, y - 10 * k); ctx.lineTo(x + 3.5 * k, y); ctx.lineTo(x + 9 * k, y); ctx.closePath();
            ctx.fillStyle = '#d9792b'; ctx.fill();
            ctx.lineWidth = 2 * k; ctx.strokeStyle = '#2f4a3a'; ctx.stroke();
        }
    }

    // floating deltas
    ctx.font = `700 ${13 * k}px 'Pixelify Sans', monospace`;
    for (const p of Game.popups) {
        const x = sx(p.x), y = GYs + p.y * S;
        ctx.globalAlpha = clamp(p.life / p.max * 1.5, 0, 1);
        ctx.lineWidth = 3.5 * k; ctx.strokeStyle = '#1b1a26'; ctx.lineJoin = 'round';
        ctx.strokeText(p.text, x, y);
        ctx.fillStyle = p.color === '#8a5a2b' ? '#d9a068' : p.color;
        ctx.fillText(p.text, x, y);
    }
    ctx.globalAlpha = 1;
    ctx.restore();
}

function roundRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}

// ---- valley route map ----
const route = $('route');
const rctx = route.getContext('2d');
function renderRoute() {
    const r = route.getBoundingClientRect();
    if (!r.width) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.round(r.width * dpr), h = Math.round(r.height * dpr);
    if (route.width !== w || route.height !== h) { route.width = w; route.height = h; }
    rctx.clearRect(0, 0, w, h);
    const mx = x => x / WORLD_W * w;
    const gy = h * 0.62;
    rctx.fillStyle = mix('#c2a774', '#a9c47f', pal.e || 0.5);
    rctx.fillRect(0, gy, w, h - gy);
    rctx.fillStyle = '#2f4a3a';
    rctx.fillRect(0, gy, w, Math.max(1, dpr));
    for (const s of Game.sites) {
        const x = mx(s.x);
        if (s.kind === 'hearth') { rctx.fillStyle = '#d9792b'; rctx.fillRect(x - 3 * dpr, gy - 8 * dpr, 6 * dpr, 8 * dpr); continue; }
        if (s.kind === 'plot') {
            rctx.strokeStyle = '#2f4a3a'; rctx.lineWidth = dpr;
            if (s.buildingId) { rctx.fillStyle = '#2f4a3a'; rctx.fillRect(x - 2.5 * dpr, gy - 6 * dpr, 5 * dpr, 6 * dpr); }
            else rctx.strokeRect(x - 2.5 * dpr, gy - 6 * dpr, 5 * dpr, 6 * dpr);
            continue;
        }
        const res = Object.keys(ENV_TYPES[s.envType].yields)[0];
        rctx.fillStyle = RES_META[res].color;
        rctx.fillRect(x - 2 * dpr, gy - 4 * dpr, 4 * dpr, 4 * dpr);
        if (s.workers.length) { rctx.fillStyle = '#d9792b'; rctx.fillRect(x - 1.5 * dpr, gy + 2 * dpr, 3 * dpr, 3 * dpr); }
    }
    const vl = mx(Game.cam.x - view.w / 2), vw = mx(view.w);
    rctx.strokeStyle = '#2f4a3a'; rctx.lineWidth = 2 * dpr;
    rctx.strokeRect(vl + dpr, dpr, Math.max(10 * dpr, vw) - 2 * dpr, h - 2 * dpr);
}
