---
version: 1
slug: "index-html"
primary_target: "index.html"
related_targets: []
---

# Surface brief: index.html (the game)

- Scope: whole game surface (valley art + interface), redesign replacing the incumbent world.
- Mode: Experience (the valley leads; the board must stay Operate-legible).
- Audience: strategy and city-builder fans; playtesters arriving by link on desktop and phone.
- Job: understand the loop without help, make deliberate tradeoffs, read what each choice did.
- Constraints: single static index.html, no build step, opens from file://, touch first-class. Fonts embedded in the file.
- Pinned by user: valley art in the pixel-art side-scroller genre (in the user's words: "the art style of summerhouse or kingdom two crowns"), translated as genre traits only, never either game's assets or signature layout.

## Direction contract

THESIS: The interface is the player board of a worker-placement game. The flow economy is printed resource tracks with wooden markers, workers are meeples placed on site slots, and choices are die-cut tiles. It refuses the genre default of gold-trimmed wood panels, glossy pills and coin icons.

OWN-WORLD: Linen cardboard (#eadcbf) as the board, pine-green print ink (#2f4a3a) for every rule and label, ember-orange wooden meeples (#d9792b), resource cubes in dyed-wood colours, rust (#7b3f2a) for committed supply, mustard (#f3c94b) for the live highlight. Printed tracks, dashed placement areas, punched tiles with die-cut corners. Above it, a low-res pixel valley at a warm dusk that greens or ashes with ecology.

STORY: The player sees idle meeples in the tribe supply, taps a site in the valley, and its card lands on the board. Placing a meeple fills a slot and moves the incoming marker along that resource track. Building commits part of the track (rust). What is left is available. Branch upgrades sit as a mirrored pair, industrial left and symbiotic right, and hovering one previews both the track and the ecology/society markers before committing.

FIRST VIEWPORT: Desktop 1440x900: pixel valley across the top ~62%, hearth centred; the board fixed along the bottom with a printed strip (mark, era, ecology and society tracks, valley route map) over five resource tracks (left two-thirds) and the meeple supply (right third). An open site swaps the supply for its card and widens it while the tracks stay visible. Phone 390x844: valley top ~40%, board below with compact tracks and supply; a site card rises as a sheet carrying its own resource readout.

FORM: Impeccable's pick (board game player board), direction round position: pick card; seed:e80c5f67db970f4d

FINISH: "unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance"

## Open decisions
- Saving, end state: still undecided (PRODUCT.md).
