'use strict';
// ---------------------------------------------------------------------------
// Loop
// ---------------------------------------------------------------------------
let last = performance.now();
function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    update(dt);
    renderWorld();
    renderRoute();
    requestAnimationFrame(frame);
}

function boot() {
    resize();
    initWorld();
    renderCoach();
    last = performance.now();
    requestAnimationFrame(frame);
}
if (document.fonts && document.fonts.load) {
    Promise.all([document.fonts.load("700 16px 'Pixelify Sans'"), document.fonts.load('600 14px Signika')]).finally(boot);
} else boot();
