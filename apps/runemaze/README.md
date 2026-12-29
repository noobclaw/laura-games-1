# RuneMaze

After a web build, serve the ES modules with `python -m http.server 8131 --bind 127.0.0.1 --directory dist/web/runemaze` and open `http://127.0.0.1:8131/`. The source template `src/visual_proof.html` previews the same output. Run commands in `apps/runemaze` with Python 3.12 and Node 22 or newer. The browser tests need Playwright for Python, Pillow and Chrome.

## Build and audit

```sh
python tools/build_platform.py --target web
node tests/entitlement.test.mjs
node tests/kernel.test.mjs
python tools/check_l10n.py
python tools/verify_builds.py
python tools/ios_testflight.py prepare
python tools/ios_testflight.py verify
python tests/release_smoke.py
python tests/run_e2e_browser.py
python tests/launch_frames.py
python tests/playtest_plans.py
python tests/scene_stress.py
```

Set the NODE environment variable to the Node executable when it is outside PATH. The platform verifier builds web, iOS, Poki, TapTap, XHS, 233 and Android, runs syntax checks, checks archive entries and prints SHA-256 hashes of the production scripts. Android is an HTML5 payload. Poki expects a host-provided PokiSDK. TapTap expects a host-provided tap object. Both remain playable offline.

The browser integration test temporarily builds QA copies of web and TapTap and restores production packages on exit. It uses mock provider callbacks and real pointer inputs. Run `python tests/launch_frames.py` after the browser suite to check the screenshot gate and `python tests/playtest_plans.py` to replay both JSON plans. Run these suites sequentially because they share the build directory.

Continue restores the most recent build or relic draft. Leaving a wave in progress restarts that wave from its build checkpoint. The checkpoint retains the talents equipped when the run began. Standard, heroic and mythic modes award 5, 7 and 9 sparks per wave. Boss and stage bonuses use the same difficulty multiplier. Each rank of Artisan grants one extra free redraw per wave. Split-route stages start with two guard posts and Aurelia receives a square block.

The kernel advances in fixed 1/60 second steps. The bot uses the same placement, economy, wave and draft actions as the player. Preview timing reports mean, p99 and maximum so scheduler pauses and garbage collection remain visible.

## Art and iOS

The seven scene modules in `src/render3d` use vendored Three.js r174 and a procedural texture library. The runtime renders card portraits to a multisampled atlas. Software WebGL uses vertex lighting and caches the terrain pass while the world camera is fixed. The source icon and native icon are verified byte for byte during iOS preparation.

The iOS web payload is in `dist/ios/www`. The wrapper serves it on loopback and uses verified StoreKit 2 transactions. The unlock is a non-consumable with identifier `com.laura.runemaze.full_unlock`. Its US price should be set to USD 3.99 in App Store Connect. StoreKit provides the localized display price. The macOS workflow builds and launches an iPhone simulator, checks a JavaScript readiness marker and validates a screenshot before any optional upload. Signing and uploading require the repository secrets named in the workflow.
