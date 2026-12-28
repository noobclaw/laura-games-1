# RuneMaze

The game runs from `dist/web/runemaze/index.html` after a web build. The source template `src/visual_proof.html` previews the same output. Run commands in `apps/runemaze` with Python 3.12 and Node 22 or newer. The browser tests need Playwright for Python, Pillow and Chrome.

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
```

Set the NODE environment variable to the Node executable when it is outside PATH. The platform verifier builds web, iOS, Poki, TapTap, XHS, 233 and Android, runs syntax checks, checks archive entries and prints SHA-256 hashes of the production scripts. Android is an HTML5 payload. Poki expects a host-provided PokiSDK. TapTap expects a host-provided tap object. Both remain playable offline.

The browser integration test temporarily builds QA copies of web and TapTap and restores production packages on exit. It uses mock provider callbacks and real pointer inputs. Run the standalone browser plans separately after the tests.

```sh
python tools/build_platform.py --target web --ios-trial --qa
python -m http.server 8131 --bind 127.0.0.1 --directory dist/web/runemaze
```

Run the supplied playtest.mjs from a project with Playwright for Node. Use http://127.0.0.1:8131 as the URL, `--channel chrome`, an absolute `--plan` path to either JSON file under qa, and a fresh absolute `--out` directory. Rebuild web without flags for distribution. QA exposes only a JSON snapshot reader.

The kernel advances in fixed 1/60 second steps. The bot uses the same placement, economy, wave and draft actions as the player. Preview timing reports mean, p99 and maximum so scheduler pauses and garbage collection remain visible.

## Art and iOS

Run `python tools/bake.py` to rebuild the 25 transparent WebGL sprites. The title uses the approved Stage 1 pedestal. The icon source is `assets/concepts/icon-A.png`. Icon B remains a promotional asset.

The iOS web payload is in `dist/ios/www`. The wrapper serves it on loopback and uses verified StoreKit 2 transactions. The unlock is a non-consumable with identifier `com.laura.runemaze.full_unlock`. Its US price should be set to USD 3.99 in App Store Connect. StoreKit provides the localized display price. The macOS workflow builds and launches an iPhone simulator, checks a JavaScript readiness marker and validates a screenshot before any optional upload. Signing and uploading require the repository secrets named in the workflow.
