# CHaaril — Kerala Temple Wedding Invitation

A scroll-controlled 3D invitation built with Next.js, React, TypeScript, React Three Fiber and GSAP ScrollTrigger.

## Run
Needs Node 20.9 or newer.

    npm install
    npm run dev        # http://localhost:3000
    npm run build && npm start
    npm run typecheck && npm run lint

Deploys as a static page on any Next.js host.

## Before publishing
Edit `src/components/wedding/config/weddingConfig.ts`:
- Names, date, time, venue (the current values are examples). Update `startsAt` with the date: it drives "Add to Calendar".
- `rsvp`: set `url`, `whatsapp` (with country code) or `email`. Until then the RSVP button only copies the reply text.
- `event.locationUrl`: an exact map pin. Otherwise a Google Maps search is used.
- `enableMusic` + `musicUrl`: add a licensed track under `public/` to get a play button.

## Themes
`experience.template` in `weddingConfig.ts` selects `"kerala-temple"` (current) or `"royal-palace"`.

## Kerala temple
Gatehouse (gopuram), compound wall, chuttambalam with vilakkumadam lamp galleries, flagstaff (dhvajasthambham), lamp towers, kalyana mandapam, round sreekovil, temple pond and coconut palms. It is an artistic composition, not a survey of a real temple: ask someone who knows Kerala temple custom to check it, including showing a wedding mandapam inside the walls.

| Feature | How it is done |
|---|---|
| Modelling | `tools/blender/build_temple.py`; banana plants and coconut palms in `tools/blender/plants.py` |
| PBR textures | `tools/blender/textures.py`, generated in code, not photographed |
| GPU instancing | roof tiles, lamps, palms, banana plants, flames; procedural undergrowth, stones, litter and lotus (`temple/Undergrowth.tsx`) |
| Wind and leaf translucency | `temple/foliage.ts` |
| Global illumination | lamp light baked to lightmaps in Cycles (static; sunlight is real-time) |
| Clouds | raymarched volumetric clouds |
| Volumetric light, god rays, heat haze | `objects/cinematic/passes.ts`, sources listed in `temple/templeFx.ts` (screen-space and analytic approximations) |
| Motion blur | camera blur from depth, plus per-object and per-instance velocity for doors, petals, birds, envelope and card |
| Planar reflections | pond; on `high` also rain pools on the path and the mandapam floor |
| Grade | lift/gamma/gain, vibrance, halation, vignette, grain (`objects/Effects.tsx`) |

The effects chain is off on `low`, which phones use by default.

Rebuild the model, textures and lightmaps:

    python3.13 -m venv .bvenv && .bvenv/bin/pip install bpy==5.1.2 numpy pillow
    .bvenv/bin/python tools/blender/textures.py
    .bvenv/bin/python tools/blender/build_temple.py     # about 20 minutes; --resume keeps finished lightmaps

## URL switches
`?view=simple` non-3D invitation · `?quality=low|medium|high` force a tier.

## Structure (`src/components/wedding/`)
| Folder | Contents |
|---|---|
| `config/` | customer config, template config (timing, captions, model slots), template registry |
| `camera/` | keyframes (landscape and portrait) and controller |
| `animations/` | master timeline, door, camera and text animation |
| `scenes/`, `objects/` | 3D world |
| `overlays/` | DOM text, buttons, dialogs, loader, fallback |

**New theme:** write a `TemplateConfig` and a World component, register both in `config/templates.ts`, and set `experience.template`.

## Features and behaviour
- Finale: the sacred fire surges, an envelope rises and opens, and a floral card flies to fill the screen; details and actions appear on it as the visitor scrolls. The card art is drawn in `utils/cardArt.ts` and shared by the 3D and DOM card.
- Realism: photographed HDR lighting, soft shadows, relief (normal) maps, shader fire with embers, bloom and film grade.
- One pinned, scrubbed GSAP timeline (positions are percentages in `royalPalaceConfig.ts`); reverses naturally.
- Monotone cubic camera spline with a separate portrait composition.
- Non-3D fallback for: no WebGL2, lost context, render error, reduced motion (with opt-in), or the visitor's choice on a slow load.

## Performance
- Static architecture merged by material, repeats instanced.
- The realism pass raised GPU cost (shadows, bloom, denser flowers). Test on a real mid-range phone before publishing.
- Three tiers: `high` adds contact shading and four shadow-casting lamps; `medium` keeps two; `low` drops shadows and post effects. Pixel ratio also steps down automatically.
- Temple at the opening view, all passes: about 10M triangles / 540 draw calls (`high`), 1.5M / 125 (`low`). `high` needs a good desktop GPU; if frames stay slow the path and floor reflections switch themselves off. Roof tiles are the next thing to reduce.
- Palace at the opening view: about 1.7M / 1.2M / 0.8M triangles.
- Devices reporting 4 or fewer CPU cores start one tier lower.
- No React state changes while scrolling; 3D code is lazy-loaded; rendering stops when the tab is hidden.

## Assets still wanted
Temple and palace geometry and textures are generated by scripts. They are stylised, not photorealistic. The table below covers the palace model slots.

| Asset | Slot | Notes |
|---|---|---|
| Palace GLB | `models.palace` | Facade at z=0 facing +Z, ~36 m wide, centre doorway 6 m wide, 9.6 m high |
| Door GLB | `models.doors` | Nodes `DoorLeft`, `DoorRight`, origins on hinges at x=∓3, z=1.12 |
| Mandap GLB | `models.mandap` | Origin at floor centre, ~13.6 m square |
| HDR environment | `environmentHdr` | Included: Poly Haven sunset (CC0), see `public/environments/LICENSE.txt` |
| Music | `musicUrl` | Licensed for commercial use |

Paths go in `config/royalPalaceConfig.ts`. Use only assets licensed for commercial use. Draco (decoder in `public/draco`) and Meshopt GLBs load directly; **KTX2 textures need a `KTX2Loader` added** to `utils/assetLoader.ts`. A model that fails to load falls back to the built-in one. The temple loads through its own component (`temple/TempleModel.tsx`), not these slots.

## Known limits
- Tested in Chrome with software rendering at desktop, tablet and phone sizes. Frame rate, Safari/iOS and real touch scrolling are untested.
- `THREE.Clock` deprecation warning in the console comes from React Three Fiber.
- Page title and description come from `weddingConfig` imported in `app/layout.tsx`; no social preview image yet.
