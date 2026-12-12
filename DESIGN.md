---
name: Ember & Era
description: A pixel valley above a worker-placement player board.
colors:
  board: "#eadcbf"
  board-deep: "#dfcda6"
  board-light: "#f5ecd6"
  board-edge: "#c4ad80"
  pine-ink: "#2f4a3a"
  pine-ink-soft: "#4d6455"
  pine-ink-faint: "#8f9884"
  ember: "#d9792b"
  ember-deep: "#8e4714"
  spent: "#bba67c"
  mustard: "#f3c94b"
  short: "#a8321f"
  res-food: "#5f9a3a"
  res-wood: "#8a5a2b"
  res-stone: "#9c978f"
  res-clay: "#c4602f"
  res-bronze: "#d4a227"
  night: "#1b1a26"
typography:
  display:
    fontFamily: "'Pixelify Sans', ui-monospace, monospace"
    fontSize: "25px"
    fontWeight: 700
    lineHeight: 1.05
  numeral:
    fontFamily: "'Pixelify Sans', ui-monospace, monospace"
    fontSize: "26px"
    fontWeight: 700
    lineHeight: 1
    fontFeature: "'tnum'"
  tile-title:
    fontFamily: "'Pixelify Sans', ui-monospace, monospace"
    fontSize: "18px"
    fontWeight: 700
    lineHeight: 1.1
  body:
    fontFamily: "'Signika', 'Trebuchet MS', system-ui, sans-serif"
    fontSize: "14.5px"
    fontWeight: 400
    lineHeight: 1.45
  label:
    fontFamily: "'Signika', 'Trebuchet MS', system-ui, sans-serif"
    fontSize: "13px"
    fontWeight: 600
    lineHeight: 1.3
rounded:
  cell: "3px"
  button: "10px"
  tile: "12px"
  card: "14px"
  pill: "999px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "12px"
  lg: "16px"
  xl: "18px"
components:
  button:
    backgroundColor: "{colors.board-light}"
    textColor: "{colors.pine-ink}"
    rounded: "{rounded.button}"
    padding: "0 14px"
    height: "40px"
  button-ink:
    backgroundColor: "{colors.pine-ink}"
    textColor: "{colors.board-light}"
    rounded: "{rounded.button}"
    padding: "0 14px"
    height: "40px"
  button-armed:
    backgroundColor: "{colors.short}"
    textColor: "#fff6ea"
    rounded: "{rounded.button}"
  choice-tile:
    backgroundColor: "{colors.board}"
    textColor: "{colors.pine-ink}"
    rounded: "{rounded.tile}"
    padding: "11px 12px 12px"
  site-card:
    backgroundColor: "{colors.board-light}"
    textColor: "{colors.pine-ink}"
    rounded: "{rounded.card}"
  track-cell:
    backgroundColor: "{colors.board-light}"
    rounded: "{rounded.cell}"
    height: "20px"
  era-pill:
    backgroundColor: "{colors.board-light}"
    textColor: "{colors.pine-ink}"
    rounded: "{rounded.pill}"
---

# Design System: Ember & Era

## Overview

The game is a printed player board from a worker-placement game, laid under a low-resolution pixel valley at warm dusk. The board carries every number and decision. The valley carries consequence: it greens or ashes with ecology, grows smoke or domes with the society path, and shows each worker as a small hazed figure on the meadow ridge behind the sites, while worker-slot discs in the soil cutaway mark each assignment. The two never blur. The valley is drawn pixel by pixel into a small buffer and scaled with nearest-neighbour. The board is crisp vector print.

The valley art belongs to the side-on pixel-art builder genre the owner pinned. It takes the genre's traits (layered ridges with aerial haze, banded light, a cozy pace) and none of any specific game's assets. Its own signature is the earth cutaway under the ground line: soil strata, roots under living sites, river basins and foundations, with worker-slot discs printed into the soil.

## Colors

- **Board** (`board`, `board-light`, `board-deep`) is linen cardboard. It owns the whole lower screen and every card, toast and tile.
- **Pine ink** (`pine-ink`) is the single print colour for rules, borders and text. Soft and faint inks are for secondary text and empty cells only.
- **Ember** (`ember`) belongs to the wooden meeples, the era and meter markers, and the tutorial pointer. It is the brand accent and stays a piece, never a surface.
- **Resource dyes** (`res-*`) colour available supply on tracks and cubes. They always sit beside a text label.
- **Spent** marks supply committed to structures. **Short** marks a shortfall and the reset confirmation. **Mustard** is the live highlight: drop targets, selection brackets, focus halo.
- Primary buttons are pine ink with board text. Ember never carries small text (white on ember fails contrast).

## Typography

Pixelify Sans is the voice of the valley on the board: site names, tile titles, the tribe heading, and track numerals. Signika is the printed rule text: descriptions, labels, effects and costs. Numerals on tracks use tabular figures. The canvas draws name plates in Signika and floating deltas in Pixelify, at screen resolution.

## Layout

The stage (valley) takes all height the board leaves. The board is fixed at the bottom: a strip (mark, era, ecology and path meters, valley route map, tools) above a two-column play area, resource tracks at about two-thirds and the tribe supply at one-third. A site card floats over the valley's right side on desktop, so the board stays fully visible while choosing. At 760px and below the strip wraps, tracks compress, and the card becomes a bottom sheet capped at 58dvh while the valley slides up to keep the site in view.

Resource tracks always have 20 cells on one global scale (1, 2, 3, 5, 10 or 20 units per cell, stated in the legend), with a small gap every five cells. Order of fill: spent, then available, then short.

## Elevation & Depth

The board sits flat. Lift comes from soft offset shadows only: buttons and tiles `0 2px 4px`, the card and coach `0 8–16px 22–40px`, toasts `0 6px 18px`. Pressing moves a control down 1px. The board's top edge is a 4px pine rule with an upward shadow onto the valley.

## Shapes

Cells 3px, buttons 10px, tiles 12px, cards 14px, era pill fully round. Wooden pieces are authored shapes (the meeple SVG path, the pixel flame), never generic icons.

## Components

- **Resource track row:** cube and name, available numeral, 20 cells, meta (`in · used`, or `N left after` / `short N` during a preview).
- **Choice tile:** title with keycap, effect lines generated from the data, description, world line (path side, ecology and path deltas), cost row with cubes and the verb. A branch pair sits mirrored: the higher-industry option on the left, the other on the right, a pine axis with an ember diamond between. Hover or focus previews cost on the tracks and moves ghost markers on the meters.
- **Meeple:** ember wood with a soft drop shadow when idle, a dashed outline when at work. Drag onto a site, or tap to place on the open site.
- **Meter:** five named phase cells (Ash Wastes to Lush Harmony; Solarpunk to Industrial) with an ember marker. The phase name is always printed, so colour is never the only signal.
- **Coach card:** four steps, the step count and dots, one instruction, a skip link. A bouncing ember arrow in the valley points at the target site.

## Do's and Don'ts

- Do keep every number on the board and every consequence in the valley.
- Do generate effect text from the catalog data, so the copy cannot drift from the numbers.
- Do draw valley art at integer pixels in the buffer; draw text and slot discs on the screen-resolution overlay.
- Don't put ember behind small text, or use it as a panel fill.
- Don't use hard offset shadows or CSS bevels to fake cardboard or wood thickness.
- Don't print eyebrow labels above headings; side labels sit in a tile's world line.
- Don't add gold trim, coin icons or glossy pills: that is the genre default this world refuses.
