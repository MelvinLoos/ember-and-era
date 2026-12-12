'use strict';
// ---------------------------------------------------------------------------
// Input
// ---------------------------------------------------------------------------
const drag = { active: false, id: null, startX: 0, lastX: 0, moved: 0, lastT: 0 };

function worldXAt(clientX) {
    const r = canvas.getBoundingClientRect();
    return view.left + ((clientX - r.left) * view.dpr) / view.S;
}
function siteNear(wx, max = 22) {
    let best = null, bd = max;
    for (const s of Game.sites) { const d = Math.abs(s.x - wx); if (d <= bd) { bd = d; best = s; } }
    return best;
}

canvas.addEventListener('pointerdown', e => {
    if (e.button !== 0) return;
    Sound.init();
    canvas.setPointerCapture(e.pointerId);
    Object.assign(drag, { active: true, id: e.pointerId, startX: e.clientX, lastX: e.clientX, moved: 0, lastT: performance.now() });
    Game.cam.target = null; Game.cam.vx = 0;
});
canvas.addEventListener('pointermove', e => {
    if (drag.active && e.pointerId === drag.id) {
        const dx = e.clientX - drag.lastX;
        const now = performance.now();
        drag.moved += Math.abs(dx);
        drag.lastX = e.clientX;
        if (drag.moved > 6) canvas.classList.add('dragging');
        const wd = dx * view.dpr / view.S;
        Game.cam.x -= wd;
        const dt = Math.max(8, now - drag.lastT) / 1000;
        Game.cam.vx = clamp(-wd / dt, -900, 900);
        drag.lastT = now;
    } else if (e.pointerType === 'mouse') {
        const s = siteNear(worldXAt(e.clientX));
        Game.hoverSiteId = s ? s.id : null;
        canvas.classList.toggle('over-site', !!s);
    }
});
const endDrag = e => {
    if (!drag.active || e.pointerId !== drag.id) return;
    drag.active = false;
    canvas.classList.remove('dragging');
    if (performance.now() - drag.lastT > 80) Game.cam.vx = 0;
    if (drag.moved < 7) {
        Game.cam.vx = 0;
        const s = siteNear(worldXAt(e.clientX), 26);
        if (s) { Sound.tap(); openCard(s); }
        else closeCard();
    }
};
canvas.addEventListener('pointerup', endDrag);
canvas.addEventListener('pointercancel', e => { drag.active = false; canvas.classList.remove('dragging'); });
canvas.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse' && !drag.active) { Game.hoverSiteId = null; canvas.classList.remove('over-site'); } });
canvas.addEventListener('wheel', e => {
    e.preventDefault();
    const d = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
    Game.cam.target = null;
    Game.cam.vx = clamp(Game.cam.vx + d * 1.4, -700, 700);
}, { passive: false });

// route map scrubbing
let routeDrag = false;
const scrub = cx => {
    const r = route.getBoundingClientRect();
    Game.cam.target = null; Game.cam.vx = 0;
    Game.cam.x = clamp((cx - r.left) / r.width, 0, 1) * WORLD_W;
};
route.addEventListener('pointerdown', e => { routeDrag = true; route.setPointerCapture(e.pointerId); scrub(e.clientX); });
route.addEventListener('pointermove', e => { if (routeDrag) scrub(e.clientX); });
route.addEventListener('pointerup', () => { routeDrag = false; });
route.addEventListener('pointercancel', () => { routeDrag = false; });

// meeple drag: lift a tribe member from the board and set it on a site
const ghost = $('dragGhost');
const lift = { el: null, id: null, x0: 0, y0: 0, moving: false };
$('meeples').addEventListener('pointerdown', e => {
    const el = e.target.closest('.meeple:not(.away)');
    if (!el) return;
    e.preventDefault();
    Sound.init();
    Object.assign(lift, { el, id: e.pointerId, x0: e.clientX, y0: e.clientY, moving: false });
    el.setPointerCapture(e.pointerId);
});
window.addEventListener('pointermove', e => {
    if (!lift.el || e.pointerId !== lift.id) return;
    if (!lift.moving && Math.hypot(e.clientX - lift.x0, e.clientY - lift.y0) > 5) {
        lift.moving = true;
        lift.el.classList.add('lifted');
        ghost.style.display = 'block';
        Sound.lift();
    }
    if (!lift.moving) return;
    ghost.style.transform = `translate(${e.clientX - 19}px, ${e.clientY - 40}px)`;
    const r = canvas.getBoundingClientRect();
    const over = document.elementFromPoint(e.clientX, e.clientY) === canvas;
    const s = over ? siteNear(worldXAt(e.clientX), 28) : null;
    Game.dropSiteId = s && siteStats(s).maxWorkers > 0 ? s.id : null;
    // nudge the camera at the edges
    if (over) {
        const edge = 60;
        if (e.clientX < r.left + edge) Game.cam.vx = -160; else if (e.clientX > r.right - edge) Game.cam.vx = 160; else Game.cam.vx = 0;
    }
});
const dropLift = e => {
    if (!lift.el || e.pointerId !== lift.id) return;
    const wasMoving = lift.moving;
    lift.el.classList.remove('lifted');
    ghost.style.display = 'none';
    Game.cam.vx = 0;
    const target = Game.sites.find(s => s.id === Game.dropSiteId);
    Game.dropSiteId = null;
    lift.el = null;
    if (!wasMoving) return; // a plain tap is handled by the click listener below
    if (target) assignWorker(target);
};
window.addEventListener('pointerup', dropLift);
// tap or Enter on an idle meeple: place it on the open site, or explain how to place it
$('meeples').addEventListener('click', e => {
    if (!e.target.closest('.meeple:not(.away)')) return;
    const s = current();
    if (s && siteStats(s).maxWorkers > s.workers.length) { assignWorker(s); return; }
    toast('Drag a worker onto a site', 'Or open a forest, thicket, rockface or river and tap a meeple to place it there.', '');
    flashSupply();
});
window.addEventListener('pointercancel', dropLift);

// keyboard
const keyMap = { KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right' };
window.addEventListener('keydown', e => {
    if (keyMap[e.code]) { Game.keys[keyMap[e.code]] = true; if (e.target === document.body || e.target === canvas) e.preventDefault(); }
    if (e.key === 'Shift') Game.keys.shift = true;
    if (e.repeat) return;
    const inTile = e.target.closest && e.target.closest('.card');
    if (e.code === 'Escape') { closeCard(); return; }
    if (e.code === 'KeyH') { Game.cam.target = HEARTH_X; return; }
    if (e.code === 'KeyQ' || e.code === 'KeyE') {
        const step = e.code === 'KeyE' ? 1 : -1;
        const sorted = Game.sites;
        let i = Game.focusIdx;
        if (i < 0) i = sorted.reduce((bi, s, j) => Math.abs(s.x - Game.cam.x) < Math.abs(sorted[bi].x - Game.cam.x) ? j : bi, 0);
        else i = clamp(i + step, 0, sorted.length - 1);
        Game.focusIdx = i;
        Game.hoverSiteId = sorted[i].id;
        Game.cam.target = sorted[i].x;
        return;
    }
    if ((e.code === 'Enter' || e.code === 'Space') && Game.focusIdx >= 0 && !inTile && e.target === document.body) {
        e.preventDefault();
        openCard(Game.sites[Game.focusIdx]);
        return;
    }
    if (Game.openSiteId && /^Digit[1-4]$/.test(e.code)) {
        const b = document.querySelectorAll('#tiles .tile')[+e.code.slice(5) - 1];
        if (b) b.click();
        return;
    }
    const id = Game.openSiteId || Game.hoverSiteId;
    const site = id && Game.sites.find(s => s.id === id);
    if (!site) return;
    if (e.code === 'KeyR' || e.code === 'Equal' || e.code === 'NumpadAdd') { e.preventDefault(); assignWorker(site); }
    if (e.code === 'KeyF' || e.code === 'Minus' || e.code === 'NumpadSubtract') { e.preventDefault(); removeWorker(site); }
});
window.addEventListener('keyup', e => {
    if (keyMap[e.code]) Game.keys[keyMap[e.code]] = false;
    if (e.key === 'Shift') Game.keys.shift = false;
});
window.addEventListener('blur', () => { Game.keys.left = Game.keys.right = Game.keys.shift = false; });

// board buttons
const current = () => Game.sites.find(s => s.id === Game.openSiteId);
$('btnClose').addEventListener('click', closeCard);
$('btnAdd').addEventListener('click', () => { const s = current(); if (s) assignWorker(s); });
$('btnRemove').addEventListener('click', () => { const s = current(); if (s) removeWorker(s); });
$('cardSlots').addEventListener('click', e => {
    const b = e.target.closest('.slot');
    const s = current();
    if (!b || !s) return;
    if (b.classList.contains('filled')) removeWorker(s); else assignWorker(s);
});
$('btnClear').addEventListener('click', () => { const s = current(); if (s) clearSite(s); });
$('btnRecall').addEventListener('click', () => {
    const before = { ...Game.res };
    let any = false;
    for (const s of Game.sites) while (s.workers.length) { removeWorker(s, true); any = true; }
    if (!any) { toast('Everyone is already home', 'Your whole tribe is idle at the hearth.', ''); return; }
    popupDeltas(Game.cam.x, before);
    Sound.lift();
    toast('Tribe recalled', 'Everyone walked back to the hearth. Their supply stopped with them.', '');
    renderCard();
});
$('btnHearth').addEventListener('click', () => openCard(hearth()));
$('btnAudio').addEventListener('click', () => {
    Sound.muted = !Sound.muted;
    $('icoSoundOn').hidden = Sound.muted;
    $('icoSoundOff').hidden = !Sound.muted;
    $('btnAudio').setAttribute('aria-pressed', String(!Sound.muted));
    $('btnAudio').setAttribute('aria-label', Sound.muted ? 'Sound off' : 'Sound on');
});
let resetTimer = null;
$('btnReset').addEventListener('click', () => {
    const b = $('btnReset');
    if (!b.classList.contains('armed')) {
        b.classList.add('armed');
        b.textContent = 'Tap again to reset';
        clearTimeout(resetTimer);
        resetTimer = setTimeout(() => { b.classList.remove('armed'); b.textContent = 'Reset valley'; }, 3000);
        return;
    }
    clearTimeout(resetTimer);
    b.classList.remove('armed');
    b.textContent = 'Reset valley';
    initWorld();
    toast('A new dawn', 'The valley is wild again, back in Era I.', 'good');
});
$('coachSkip').addEventListener('click', endCoach);
// the board's height settles after fonts and content load, so watch the stage itself, not only the window
new ResizeObserver(() => { resize(); liftValley(); }).observe($('stage'));
