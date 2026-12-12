'use strict';
// ---------------------------------------------------------------------------
// Simulation
// ---------------------------------------------------------------------------
let meterClock = 0;
function update(dt) {
    Game.time += dt;
    Game.dayTime = (Game.dayTime + dt / 420) % 1;

    // camera
    const half = view.w / 2;
    const minX = half, maxX = Math.max(half, WORLD_W - half);
    const dir = (Game.keys.right ? 1 : 0) - (Game.keys.left ? 1 : 0);
    if (dir) {
        Game.cam.target = null;
        const sp = Game.keys.shift ? 380 : 220;
        Game.cam.vx += (dir * sp - Game.cam.vx) * Math.min(1, dt * 10);
    } else if (!drag.active) {
        Game.cam.vx *= Math.pow(0.004, dt);
        if (Math.abs(Game.cam.vx) < 2) Game.cam.vx = 0;
    }
    if (Game.cam.target !== null && !drag.active) {
        const t = clamp(Game.cam.target, minX, maxX);
        Game.cam.x += (t - Game.cam.x) * Math.min(1, dt * 6);
        if (Math.abs(t - Game.cam.x) < 0.5) { Game.cam.x = t; Game.cam.target = null; }
    } else if (!drag.active) Game.cam.x += Game.cam.vx * dt;
    Game.cam.x = clamp(Game.cam.x, minX, maxX);

    // workers
    const speed = hearth().stageId === 'cave_fire' ? 42 : 52;
    for (const n of Game.npcs) {
        if (!n.siteId) {
            const goal = HEARTH_X + n.home;
            const d = goal - n.x;
            if (Math.abs(d) > 2) { n.facing = Math.sign(d); n.x += n.facing * 20 * dt; n.phase += dt * 9; n.state = 'walking'; }
            else { n.state = 'idle'; n.phase += dt * 2; if (Math.random() < 0.004) n.home = (Math.random() - 0.5) * 40; }
        } else {
            const site = Game.sites.find(s => s.id === n.siteId);
            if (!site) { n.siteId = null; continue; }
            const off = [-9, 9, -15, 15][n.slot % 4];
            const goal = site.x + off;
            const d = goal - n.x;
            if (Math.abs(d) > 2) { n.state = 'walking'; n.facing = Math.sign(d); n.x += n.facing * speed * dt; n.phase += dt * 12; }
            else { n.state = 'working'; n.facing = off < 0 ? 1 : -1; n.swing += dt * 5; }
        }
    }

    // ecology drift from active work
    for (const s of Game.sites) {
        if (s.buildAnim > 0) s.buildAnim = Math.max(0, s.buildAnim - dt * 1.6);
        if (!s.workers.length) continue;
        const d = siteStats(s).cycleEcoDrift;
        if (d) Game.ecology = clamp(Game.ecology + d * s.workers.length * 0.22 * dt, -100, 100);
    }
    meterClock += dt;
    if (meterClock > 0.5) { meterClock = 0; renderMeters(); }

    for (let i = Game.popups.length - 1; i >= 0; i--) {
        const p = Game.popups[i];
        p.y -= 9 * dt;
        p.life -= dt;
        if (p.life <= 0) Game.popups.splice(i, 1);
    }
    for (const b of Game.bgBuildings) if (b.grow < 1) b.grow = Math.min(1, b.grow + dt * 0.6);
    if (Game.ecology > -20) for (const d of Game.deer) {
        d.x += d.vx * dt; d.phase += dt * 3;
        if (d.x < 60 || d.x > WORLD_W - 60) d.vx *= -1;
    }
    updateParticles(dt);
}

function burst(x, y, color, count) {
    for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2, sp = 10 + Math.random() * 30;
        Game.particles.push({ kind: 'spark', x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 14, life: 0.5 + Math.random() * 0.4, max: 0.9, color });
    }
}

function updateParticles(dt) {
    if (Game.particles.length < 70) {
        const x = Game.cam.x + (Math.random() - 0.5) * (view.w + 40);
        if (Game.ecology >= 35 && Math.random() < 0.25) Game.particles.push({ kind: 'pollen', x, y: -20 - Math.random() * 90, vx: 4 + Math.random() * 5, vy: -1 + Math.random() * 3, life: 4, max: 4, color: '#e8f0a0' });
        else if (Game.ecology <= -35 && Math.random() < 0.35) Game.particles.push({ kind: 'ash', x, y: -view.ground, vx: -10 - Math.random() * 8, vy: 12 + Math.random() * 8, life: 5, max: 5, color: Game.ecology <= -65 ? '#cfc8c0' : '#e9a56a' });
    }
    if (Math.abs(HEARTH_X - Game.cam.x) < view.w && Math.random() < 0.35) {
        Game.particles.push({ kind: 'spark', x: HEARTH_X + (Math.random() - 0.5) * 5, y: -9, vx: (Math.random() - 0.5) * 6, vy: -14 - Math.random() * 12, life: 0.9, max: 0.9, color: '#ffb35a' });
    }
    for (const s of Game.sites) {
        if (!s.workers.length || Math.abs(s.x - Game.cam.x) > view.w) continue;
        const smoky = (s.buildingId === 'kiln' && s.upgradeId !== 'solar_forge') || (s.kind === 'env' && s.upgradeId === 'deep_quarry');
        if (smoky && Math.random() < 0.08) Game.particles.push({ kind: 'smoke', x: s.x + 3, y: -30, vx: -3 + Math.random() * 2, vy: -6, life: 3, max: 3, color: '#8d8a86' });
    }
    for (let i = Game.particles.length - 1; i >= 0; i--) {
        const p = Game.particles[i];
        p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt;
        if (p.kind === 'pollen') p.y += Math.sin(Game.time * 3 + i) * 3 * dt;
        if (p.life <= 0) Game.particles.splice(i, 1);
    }
}
