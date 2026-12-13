# GFX-M01 — Mobile material refinement

Base mobile.9: 7078941f90bebd55bebd63625d90e0e29a237f42. Engine lock 482321d0748c2ef09b2594a625f20e0d5af63d8e unchanged. Experimental version 0.21.0-alpha-mobile.10, versionCode 10.

- Mobile balanced/performance: terrain normal mapping within 20 m, one dominant tile normal fetch and weight fade; architecture normal detail within 12 m; character clothing relief within 7 m; water detail within 28 m.
- Mobile economy and Potato retain the lightweight paths. Medium gains near architecture/clothing and water detail; High/Ultra retain their original distances. Water reflections remain analytic sky approximations, not scene captures. Shadow maps remain limited to Medium/High/Ultra. No new geometry, assets, dependencies or passes.
- Changes are applied in the temporary pinned engine checkout by prepare_game.py using exact unique anchors. No upstream writes. Package ID, saves, controls and signature configuration unchanged.

Validation: all 8 replacement anchors verified exactly once against the pinned source through repository reads. No actual shader compilation, Android build, FPS or visual benchmark was performed in this session. Run the existing build/regression checks and compare the same save/scene on real Android, Mobile balanced vs economy, Medium, daytime/night, rain, terrain blends, buildings, clothing, lake and river. Check for shader errors, context loss, temperature and frame time over 15 min. Revert to economy/Potato if needed; do not uninstall without exporting saves. For an APK rollback retain the same signing key and use a higher versionCode build based on the previous commit.
