'use strict';
// ---------------------------------------------------------------------------
// Sound
// ---------------------------------------------------------------------------
const Sound = {
    ctx: null,
    muted: false,
    init() {
        if (!this.ctx) {
            const AC = window.AudioContext || window.webkitAudioContext;
            if (AC) this.ctx = new AC();
        }
        if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
    },
    tone(freq, type = 'sine', dur = 0.2, vol = 0.1, slideTo = null) {
        if (this.muted) return;
        try {
            this.init();
            if (!this.ctx) return;
            const t = this.ctx.currentTime;
            const o = this.ctx.createOscillator();
            const g = this.ctx.createGain();
            o.type = type;
            o.frequency.setValueAtTime(freq, t);
            if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
            g.gain.setValueAtTime(0.001, t);
            g.gain.linearRampToValueAtTime(vol, t + 0.015);
            g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
            o.connect(g); g.connect(this.ctx.destination);
            o.start(t); o.stop(t + dur + 0.02);
        } catch (e) { /* audio blocked */ }
    },
    place()   { this.tone(196, 'triangle', 0.09, 0.12, 150); setTimeout(() => this.tone(392, 'sine', 0.12, 0.06), 40); },
    lift()    { this.tone(330, 'triangle', 0.1, 0.07, 440); },
    tap()     { this.tone(520, 'sine', 0.06, 0.05); },
    refuse()  { this.tone(220, 'square', 0.12, 0.04, 170); },
    build()   { [262, 330, 392, 523].forEach((n, i) => setTimeout(() => this.tone(n, 'triangle', 0.5, 0.08), i * 70)); },
    clear()   { this.tone(300, 'triangle', 0.25, 0.08, 180); }
};
