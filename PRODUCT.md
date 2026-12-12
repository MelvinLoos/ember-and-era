# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users
- **Target:** strategy and city-builder fans. They enjoy optimizing an economy and reading what each choice did to it.
- **Current:** playtesters only. The game is in early development, and the job right now is to judge whether the core loop holds up.
- **Devices:** desktop and mobile browsers. Mobile must work fully, with touch as a primary input, not just display correctly.

## Product Purpose
Ember & Era is a 2.5D browser city-builder. The player grows a tribe in a valley from Era I (Caveman Dawn) to a defining Era III civilization. They place buildings, assign workers to manage resource flow, and upgrade and unlock structures.

At this stage, success means playtesters understand the loop without help, make deliberate tradeoffs, and want to see where their valley ends up.

## Positioning
*Inferred from code; confirm.* Two mechanics set Ember & Era apart, and a typical builder could not truthfully claim them:
1. **The economy is a flow, not a stockpile.** Each resource is an incoming rate from assigned workers. Building a structure commits part of that rate, and what remains is the available supply (available = incoming − allocated). Clearing a structure frees all of its allocation, so the city can be reshaped without loss.
2. **Choices shape the world.** Most upgrades branch into a pair. One option leans industrial: higher output, but ecology drops and society moves toward Industry. The other leans symbiotic: wildlife, clean water and passive food, and society moves toward Harmony. Two axes track the result: ecology (from Ash Wastes to Lush Harmony) and society (from Solarpunk to Industrial). The valley's look changes to match. The run ends with a choice of Era III wonder: Citadel of the Eternal Forge (industrial) or Sanctuary of the Living Sun (solarpunk).

## Operating Context
- The game is a playtest prototype hosted on GitHub Pages at https://melvinloos.github.io/ember-and-era/. Playtesters reach it by link.
- Sessions are short and happen in the browser.
- The player sees the valley through a free-panning diorama camera with a minimap. There is no player avatar: the player directs NPC workers, who animate as small figures along the background meadow ridge behind their sites; worker-slot discs in the soil cutaway mark each assignment.

## Capabilities and Constraints
- **Resources:** Food, Wood, Stone, Clay and Bronze. Bronze comes from smiths and is needed for advanced upgrades and Era III wonders.
- **Sites:**
  - Natural sites (forest grove, berry thicket, craggy rockface, riverbank reed-pool) produce resources when staffed. Each can be upgraded down one of two branches.
  - Building plots take a chosen structure: shelter, farmstead, kiln, sanctuary and others. Each structure has its own branching upgrades.
  - The central hearth advances the era: Cave Campfire, then Neolithic Timber Hall, then one of the two Era III wonders.
- **Workforce:** shelters and their upgrades increase the number of tribe workers. The count of idle workers versus total population is always visible.
- **Other features:** sound effects toggle, a "Reset Valley" command, toast feedback, and an onboarding tip.
- **Stack:** static files: `index.html`, `css/game.css`, classic scripts in `js/` (no ES modules, so `file://` keeps working) and self-hosted fonts in `fonts/`. The valley is drawn on canvas. There is no build step, and it must keep opening directly from the file system.
- **Undecided:**
  - **Saving:** there is none yet (no `localStorage`).
  - **Win or end state:** none is defined beyond Era III.
  - **Monetization:** none.
  - **Final audience scope:** undecided.

## Brand Commitments
- **Name:** "Ember & Era", with a flame mark and a warm ember accent in the current build.
- **Naming voice:** building and upgrade names are evocative and grounded in each era, for example "Symbiotic Canopy Lodge" or "Open-Pit Strip Quarry".
- **Era structure:** the game moves through numbered eras (Era I, II, III).

## Evidence on Hand
- A playable prototype exists (`index.html`) and is deployed.
- There are no playtest results, testimonials, metrics or press yet. Do not fabricate any.

## Product Principles
- **The loop is the product.** Placing, assigning and upgrading must stay fast, clear and satisfying on every device.
- **Flow must stay legible.** The player should always see incoming, allocated and available supply, and what a choice will change, before committing.
- **Tradeoffs are meaningful and visible.** Branching choices should feel different in output and in how the valley looks, with neither branch an obvious trap.
- **Mobile is first-class.** Touch targets, panning and menus must work one-handed on a phone.
- **Stay shippable.** Keep plain static files with no build step, so playtest builds can go out instantly.

## Accessibility & Inclusion
No standard has been set. Baseline expectations: touch-friendly hit targets, resource state that does not rely on color alone (each resource pill also has a text label), and sound that can be turned off.
