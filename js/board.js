'use strict';
const MEEPLE_PATH = 'M12 1.2a4.7 4.7 0 0 0-4.7 4.7c0 1.6.8 3 2 3.9C5.6 10.5 1.4 11.8 1.4 14.4c0 1.5 1.6 2 3.9 2.1L3.9 26a1 1 0 0 0 1 1.1h5.2L12 22l1.9 5.1h5.2a1 1 0 0 0 1-1.1l-1.4-9.5c2.3-.1 3.9-.6 3.9-2.1 0-2.6-4.2-3.9-7.9-4.6 1.2-.9 2-2.3 2-3.9A4.7 4.7 0 0 0 12 1.2z';
const meepleSVG = () => `<svg viewBox="0 0 24 28" aria-hidden="true"><path d="${MEEPLE_PATH}"/></svg>`;


// ---------------------------------------------------------------------------
// Board rendering
// ---------------------------------------------------------------------------
const $ = id => document.getElementById(id);

function trackScale() {
    let max = 0;
    const pv = Game.preview && Game.preview.cost || {};
    for (const k of RES) max = Math.max(max, Game.incoming[k], Game.allocated[k] + (pv[k] || 0));
    for (const k of [1, 2, 3, 5, 10, 20]) if (max <= k * 20) return k;
    return 50;
}

function renderBoard() {
    const k = trackScale();
    const pv = Game.preview && Game.preview.cost || {};
    let html = '';
    for (const r of RES) {
        const inc = Game.incoming[r], alc = Game.allocated[r], av = Game.res[r];
        const incC = Math.round(inc / k), useC = Math.round(alc / k), pvC = Math.round((alc + (pv[r] || 0)) / k);
        let cells = '';
        for (let i = 0; i < 20; i++) {
            let cls = '';
            if (i < Math.min(useC, incC)) cls = 'us';
            else if (i < incC) cls = 'av';
            else if (i < useC) cls = 'sh';
            if (pv[r] && i >= useC && i < pvC) cls += ' pv';
            cells += `<i class="${cls}"></i>`;
        }
        let meta = `<span class="long"><b>${inc}</b> in · <b>${alc}</b> used</span>`;
        if (pv[r]) {
            const left = av - pv[r];
            meta = `<span class="after ${left < 0 ? 'bad' : ''}">${left < 0 ? 'short ' + (-left) : left + ' left'}</span><span class="long"> after</span>`;
        } else if (av < 0) {
            meta = `<span class="after bad">short ${-av}</span>`;
        }
        html += `<div class="trow" style="--c:${RES_META[r].color}" title="${RES_META[r].name}: ${inc} incoming − ${alc} committed = ${av} available">
            <span class="tname"><span class="cube"></span>${RES_META[r].name}</span>
            <span class="tval ${av < 0 ? 'short' : ''}">${av}</span>
            <span class="cells" aria-hidden="true">${cells}</span>
            <span class="tmeta">${meta}</span></div>`;
    }
    html += `<div class="legend"><span><i style="background:linear-gradient(90deg,var(--food) 0 33%,var(--wood) 33% 66%,var(--clay) 66%)"></i>Available</span><span><i style="background:var(--spent)"></i>Committed to structures</span><span><i style="background:var(--short)"></i>Short</span><span>1 space = ${k}</span></div>`;
    $('tracks').innerHTML = html;

    // tribe
    const idle = idleNPCs().length;
    const total = Game.npcs.length;
    $('tribeCount').innerHTML = `<b>${idle}</b> idle of ${total}`;
    let mh = '';
    const sorted = [...Game.npcs].sort((a, b) => (a.siteId ? 1 : 0) - (b.siteId ? 1 : 0));
    for (const n of sorted) {
        mh += n.siteId
            ? `<span class="meeple away" title="At work">${meepleSVG()}</span>`
            : `<button type="button" class="meeple" data-uid="${n.uid}" aria-label="Idle tribe member. Drag onto a site.">${meepleSVG()}</button>`;
    }
    $('meeples').innerHTML = mh;
    const mult = Math.round(globalMult() * 100);
    $('supplyNote').textContent = idle
        ? `Drag a worker onto a forest, thicket, rockface or river. Output ${mult}%.`
        : `Everyone is working. Output ${mult}%. Build a shelter for more hands.`;

    // era
    const st = HEARTH_STAGES[hearth().stageId];
    $('eraNum').textContent = ['I', 'II', 'III'][st.era - 1];
    $('eraName').textContent = { cave_fire: 'Caveman Dawn', neolithic_hall: 'Settled Tribe', forge_citadel: 'Bronze Empire', sun_sanctuary: 'Living Sun Age' }[hearth().stageId];

    renderMeters();
}

function renderMeters() {
    const pos = v => `${(v + 100) / 2}%`;
    $('ecoMark').style.left = pos(Game.ecology);
    $('socMark').style.left = pos(Game.society);
    $('ecoPhase').textContent = ECO_PHASES[phaseIdx(Game.ecology)];
    $('socPhase').textContent = SOC_PHASES[phaseIdx(Game.society)];
    const p = Game.preview;
    const eg = $('ecoGhost'), sg = $('socGhost');
    if (p && p.ecoDelta) { eg.style.left = pos(clamp(Game.ecology + p.ecoDelta, -100, 100)); eg.classList.add('on'); } else eg.classList.remove('on');
    if (p && p.socDelta) { sg.style.left = pos(clamp(Game.society + p.socDelta, -100, 100)); sg.classList.add('on'); } else sg.classList.remove('on');
    if (p) {
        if (p.ecoDelta) $('ecoPhase').textContent = `→ ${ECO_PHASES[phaseIdx(clamp(Game.ecology + p.ecoDelta, -100, 100))]}`;
        if (p.socDelta) $('socPhase').textContent = `→ ${SOC_PHASES[phaseIdx(clamp(Game.society + p.socDelta, -100, 100))]}`;
    }
}

const ICONS = {
    leaf: '<svg viewBox="0 0 16 16" fill="#3c6a35"><path d="M14 2C7 2 2 5 2 11c0 1 .2 2 .6 3 .6-3 3-6.2 7.4-7.6-3.4 2-5.3 4.6-6 7.6 1 .6 2 1 3 1 6 0 7-6 7-13z"/></svg>',
    smoke: '<svg viewBox="0 0 16 16" fill="#7b3f2a"><path d="M2 15V8l3 2V8l3 2V8l3 2V2h3v13z"/></svg>',
    eco: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2"><path d="M8 14V6M4 8l4-4 4 4"/></svg>'
};

function siteBadge(site) {
    const cube = r => `<span class="cube" style="--c:${RES_META[r].color};width:18px;height:18px"></span>`;
    if (site.kind === 'hearth') return `<svg viewBox="0 0 10 12" shape-rendering="crispEdges"><rect x="3" y="1" width="3" height="2" fill="#d9792b"/><rect x="2" y="3" width="6" height="3" fill="#d9792b"/><rect x="1" y="6" width="8" height="4" fill="#d9792b"/><rect x="3" y="6" width="4" height="4" fill="#f3c94b"/><rect x="0" y="10" width="10" height="2" fill="#2f4a3a"/></svg>`;
    const st = siteStats(site);
    const ks = Object.keys(st.yields || {});
    if (ks.length) return cube(ks[0]);
    if (site.kind === 'plot' && !site.buildingId) return '<svg viewBox="0 0 16 16" fill="none" stroke="#2f4a3a" stroke-width="2" stroke-dasharray="3 2"><rect x="2" y="2" width="12" height="12" rx="2"/></svg>';
    return `<svg viewBox="0 0 24 28" width="20" height="24" fill="#d9792b" stroke="#8e4714"><path d="${MEEPLE_PATH}"/></svg>`;
}

function renderCard() {
    const site = Game.sites.find(s => s.id === Game.openSiteId);
    if (!site) { closeCard(); return; }
    const st = siteStats(site);
    $('cardTitle').textContent = st.name;
    $('cardSub').textContent = st.sub;
    $('cardDesc').textContent = st.desc;
    $('cardBadge').innerHTML = siteBadge(site);
    $('miniRes').innerHTML = RES.map(r => `<span class="${Game.res[r] < 0 ? 'short' : ''}"><span class="cube" style="--c:${RES_META[r].color}"></span>${Game.res[r]} ${RES_META[r].name.toLowerCase()}</span>`).join('');

    // workers
    const work = $('cardWork');
    if (st.maxWorkers > 0) {
        work.hidden = false;
        let slots = '';
        for (let i = 0; i < st.maxWorkers; i++) {
            const filled = i < site.workers.length;
            slots += `<button type="button" class="slot ${filled ? 'filled' : ''}" data-slot="${i}" aria-label="${filled ? 'Worker. Tap to recall.' : 'Empty slot. Tap to place a worker.'}">${filled ? meepleSVG() : ''}</button>`;
        }
        $('cardSlots').innerHTML = slots;
        const now = siteOutput(site);
        let out = '';
        if (Object.keys(st.yields).length) out = `Each worker brings in <b>${list(st.yields)}</b>`;
        if (st.aura) out += `${out ? ' and ' : 'Each worker adds '}<b>+${Math.round(st.aura * 100)}% to all output</b>`;
        if (site.workers.length && Object.keys(now).length) out += `. Now: <b>${list(now)}</b> a turn of the valley.`.replace(' a turn of the valley', '');
        else if (!site.workers.length) out += '. Nobody is working here yet.';
        else out += '.';
        $('cardOut').innerHTML = out;
        $('btnAdd').disabled = site.workers.length >= st.maxWorkers || !idleNPCs().length;
        $('btnRemove').disabled = !site.workers.length;
    } else work.hidden = true;

    // choices
    const choices = st.upgrades || [];
    const sec = $('cardChoices');
    const tiles = $('tiles');
    if (choices.length) {
        sec.hidden = false;
        $('choicesTitle').textContent = st.mode === 'build' ? 'Choose a structure' : st.mode === 'era' ? (choices.length > 1 ? 'Choose your Era III wonder' : 'Advance the era') : 'Choose a branch. You can restore it later.';
        let ordered = choices;
        let layout = 'list';
        if (choices.length === 2) {
            ordered = [...choices].sort((a, b) => (b.socDelta || 0) - (a.socDelta || 0));
            layout = 'pair';
        } else if (choices.length === 1) layout = 'single';
        if (Game.preview && !choices.includes(Game.preview)) Game.preview = null;
        tiles.className = `tiles ${layout}`;
        tiles.innerHTML = '';
        ordered.forEach((c, i) => {
            if (layout === 'pair' && i === 1) {
                const ax = document.createElement('span');
                ax.className = 'axis';
                ax.setAttribute('aria-hidden', 'true');
                tiles.appendChild(ax);
            }
            tiles.appendChild(tileEl(site, c, i, layout));
        });
    } else {
        sec.hidden = site.kind !== 'hearth';
        if (site.kind === 'hearth') {
            $('choicesTitle').textContent = 'Era III reached';
            tiles.className = 'tiles single';
            tiles.innerHTML = '<p class="final-note">Your valley has reached its last era in this build. Keep reshaping it: clear and rebuild sites to see where ecology and path settle.</p>';
        }
    }

    // clear / restore
    const isPlot = site.kind === 'plot' && site.buildingId;
    const isEnv = site.kind === 'env' && site.upgradeId;
    const foot = $('cardFoot');
    foot.hidden = !(isPlot || isEnv);
    if (isPlot || isEnv) {
        $('footText').textContent = isPlot ? 'Clearing returns every committed resource and frees its workers.' : 'Restoring returns the committed resources and keeps the wild site.';
        $('btnClear').textContent = isPlot ? 'Clear plot' : 'Restore wild land';
    }
    liftValley();
}

function tileEl(site, c, i, layout) {
    const ok = canAfford(c.cost);
    const el = document.createElement('button');
    el.type = 'button';
    el.className = `tile ${ok ? '' : 'locked'}`;
    el.dataset.choiceId = c.id;
    const side = layout === 'pair' ? (i === 0 ? 'Industrial' : 'Symbiotic') : '';
    const world = [];
    if (c.ecoDelta) world.push(`<span>Ecology ${c.ecoDelta > 0 ? '+' : '−'}${Math.abs(c.ecoDelta)}</span>`);
    if (c.socDelta) world.push(`<span>${c.socDelta > 0 ? 'Industrial' : 'Solarpunk'} +${Math.abs(c.socDelta)}</span>`);
    const cost = Object.entries(c.cost || {}).map(([k, v]) => {
        const have = Game.res[k];
        return `<span class="need ${have >= v ? '' : 'no'}"><span class="cube" style="--c:${RES_META[k].color}"></span>${v} ${RES_META[k].name.toLowerCase()}</span>`;
    }).join('');
    const verb = site.kind === 'plot' && !site.buildingId ? 'Build' : (site.kind === 'hearth' ? 'Raise' : 'Upgrade');
    el.innerHTML = `
        <span class="tile-top"><span class="tile-name">${c.name}</span><span class="key">${i + 1}</span></span>
        <ul class="effects">${effectLines(c).map(l => `<li>${l}</li>`).join('')}</ul>
        <p class="tile-desc">${c.desc}</p>
        ${world.length || side ? `<span class="tile-world">${side ? `<span>${side === 'Industrial' ? ICONS.smoke : ICONS.leaf}${side} path</span>` : ''}${world.join('')}</span>` : ''}
        <span class="tile-cost"><span class="lbl">Commits</span>${cost}<span class="tile-cta">${ok ? verb : 'Not enough'}</span></span>`;
    el.setAttribute('aria-label', `${verb} ${c.name}. ${effectLines(c).join('. ')}. Commits ${Object.entries(c.cost).map(([k, v]) => `${v} ${RES_META[k].name}`).join(', ')}.${ok ? '' : ' Not enough supply.'}`);
    const show = () => { Game.preview = c; renderBoard(); };
    const hide = () => { if (Game.preview === c) { Game.preview = null; renderBoard(); } };
    el.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') show(); });
    el.addEventListener('pointermove', e => { if (e.pointerType === 'mouse' && Game.preview !== c) show(); });
    el.addEventListener('pointerleave', hide);
    el.addEventListener('focus', show);
    el.addEventListener('blur', hide);
    el.addEventListener('click', () => applyChoice(site, c.id));
    return el;
}

function openCard(site) {
    Game.openSiteId = site.id;
    Game.preview = null;
    $('card').hidden = false;
    renderCard();
    renderBoard();
    // keep the site visible beside the card
    const wide = window.innerWidth > 760;
    Game.cam.target = wide ? site.x + view.w * 0.22 : site.x;
    coachEvent('open', site);
    requestAnimationFrame(liftValley);
}

function closeCard() {
    Game.openSiteId = null;
    Game.preview = null;
    const c = $('card');
    if (c) c.hidden = true;
    liftValley();
    if ($('tracks')) renderMeters();
}

// On phones the card is a sheet over the lower screen: slide the valley up so the open site stays in sight.
function liftValley() {
    const c = $('card');
    const w = $('world');
    if (!c || !w) return;
    let lift = 0;
    if (!c.hidden && window.innerWidth <= 760) {
        const groundY = w.getBoundingClientRect().top - (parseFloat(w.dataset.lift) || 0) + view.ground * view.S / view.dpr;
        lift = Math.max(0, Math.round(groundY + 16 - c.getBoundingClientRect().top));
    }
    w.dataset.lift = lift;
    w.style.transform = lift ? `translateY(${-lift}px)` : '';
}

function toast(title, msg, tone = '') {
    const el = document.createElement('div');
    el.className = `toast ${tone}`;
    el.innerHTML = `<b></b><span></span>`;
    el.querySelector('b').textContent = title;
    el.querySelector('span').textContent = msg;
    const box = $('toasts');
    box.appendChild(el);
    while (box.children.length > 3) box.firstChild.remove();
    setTimeout(() => el.remove(), 3700);
}

function flashSupply() {
    const s = $('supply');
    s.classList.add('calling');
    setTimeout(() => s.classList.remove('calling'), 1200);
}

// ---------------------------------------------------------------------------
// First run: four steps taught in place
// ---------------------------------------------------------------------------
const nearestThicket = () => Game.sites.filter(s => s.kind === 'env' && s.envType === 'thicket').sort((a, b) => Math.abs(a.x - HEARTH_X) - Math.abs(b.x - HEARTH_X))[0];
const COACH = [
    { text: '<strong>Tap the berry thicket</strong> left of the fire. Every site in the valley opens a card on your board.', target: nearestThicket },
    { text: '<strong>Place a worker.</strong> Drag a meeple from your tribe onto the thicket, or tap an empty slot on its card. Watch the food track fill.', target: nearestThicket },
    { text: 'Supply is a flow: it lasts while people work. <strong>Staff the forest, then build on an open plot.</strong> Building commits part of a track; clearing gives it all back.', target: () => Game.sites.filter(s => s.kind === 'plot' && !s.buildingId).sort((a, b) => Math.abs(a.x - HEARTH_X) - Math.abs(b.x - HEARTH_X))[0] },
    { text: 'Most upgrades fork. <strong>Industrial sits on the left, Symbiotic on the right.</strong> Hover or focus one to see what it does to your tracks, ecology and path.', target: () => null }
];

function renderCoach() {
    const box = $('coach');
    if (Game.coach.done) { box.hidden = true; return; }
    box.hidden = false;
    const i = Game.coach.step;
    $('coachCount').textContent = `Step ${i + 1} of ${COACH.length}`;
    $('coachText').innerHTML = COACH[i].text;
    [...$('coachDots').children].forEach((d, j) => d.classList.toggle('on', j <= i));
    $('supply').classList.toggle('calling', i === 1);
}

function coachEvent(kind, site) {
    if (Game.coach.done) return;
    // steps only move forward, and a player who is ahead skips what they already did
    const reached = { open: site && site.kind !== 'hearth' ? 1 : 0, assign: 2, build: 3, upgrade: 4 }[kind] || 0;
    if (reached <= Game.coach.step) return;
    Game.coach.step = reached;
    if (Game.coach.step >= COACH.length) endCoach(); else renderCoach();
}

function endCoach() {
    Game.coach.done = true;
    $('supply').classList.remove('calling');
    $('coach').hidden = true;
}
