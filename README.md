# Ember & Era
Pixel-art valley city-builder prototype: a worker-placement player board under a side-on valley.

**Play:** https://melvinloos.github.io/ember-and-era/

## Run locally
Open `index.html` in a browser. No build step required.

## Files
- `index.html`: markup for the valley stage, player board and site card
- `css/game.css`: the board's look, with fonts from `fonts/`
- `js/`: classic scripts, loaded in order: `sound`, `catalog` (buildings and upgrades), `economy`, `board` (UI and first-run steps), `simulation`, `render` (pixel valley), `input`, `main`

## Controls
Drag or scroll the valley to pan (A/D or arrow keys too; Q/E steps between sites, Enter opens one). Tap a site to open its card. Drag a meeple from the Tribe area onto a site, or tap an empty slot on the card. R/F add or remove a worker on the open or hovered site; 1–4 pick a tile; H returns to the hearth; Esc closes the card.
