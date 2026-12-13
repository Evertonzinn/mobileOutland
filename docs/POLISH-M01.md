# POLISH-M01 — Integration audit

Base 14638f0837f5719585b810a7a03e644404ef4790, pinned upstream 482321d0748c2ef09b2594a625f20e0d5af63d8e, experimental mobile.12. Main unchanged.

Implemented: 40 distinct SVG icons for existing catalogue entries, reused in inventory/crafting/hotbar; sorting by name, quantity or type; actual recipe costs in inventory; immediate save after consumable use; cosmetic failure isolation and counter; one-time loading dismissal; avoid copying settings in new rendering/FX paths; version corrected in diagnostics. No new gameplay stats, recipes, world geometry or dependencies.

Audit: sequential runtime and shell adapter anchors checked against pinned source; adapted runtime template parses; mobile scope and environmental regression scripts executed with mocked DOM/world/VM in JS. This is not an actual Gradle/Node/WebGL execution, shader compilation or device test. Full rendering, FPS, collisions, textures and playthrough remain unverified.

The separate V2 character pack and V3 animated GLB are not in this branch. Upstream engine/assets/glb.js explicitly rejects skins, animations and morph targets; current importModel applies static assets to monuments. Do not replace player/NPC meshes with those GLBs until an animated renderer, rig/attachments, asset licensing, visual collision checks and fallback exist. New items, structures, expanded map, facial expressions and photo mode concepts are not implemented by this patch. Existing mechanics retained.

Gate: NO-GO for complete scope/commercial release; conditional GO for experimental device testing after successful Android build. Export save first, use identical signing key; for APK rollback build previous source with higher versionCode. Test all existing gameplay, UI, environmental modes, save/load, background/resume, WebGL recovery, long sessions and device temperatures before merging.
