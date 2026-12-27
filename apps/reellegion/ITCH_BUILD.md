# ReelLegion · itch.io HTML5

在 `apps/reellegion` 执行。使用已有的锁定依赖、可加载 Rollup 原生模块的独立 Node、npm、Chrome 和带 Pillow 的 Python 3。本机验证使用 Node 26.11.1、npm 11.20.0、Pillow 11.3.0。可用 `CHROME`、`PYTHON` 和 `ITCH_FONT` 覆盖浏览器、解释器和 Arial Black 字体路径。

```sh
export PATH="$HOME/.opengame/runtime/node-v26.11.1-darwin-arm64/bin:$PATH"
# 仅当新工作树没有 node_modules 时，复用本机已有依赖并隔离缓存
if [ ! -d node_modules ]; then
  base="$(cd ../../../laura-games-1/apps/reellegion/node_modules && pwd)" || exit 1
  mkdir node_modules && ln -s "$base"/* "$base"/.bin node_modules/
fi

npm run check && npm test && npm run check:i18n && node scripts/check-channel-purity.mjs
npm run build:itch && npm run verify:itch && /usr/bin/python3 tools/gen_itch_media.py
shasum -a 256 dist-itch/reellegion-itch-v1.0.0.zip
```

- `build:itch` 设置 `VITE_CHANNEL=itch_web` 和 `VITE_QA=0`，构建到 `dist-itch/prod/`。生成器只打包这个目录，并检查实际 ZIP 的路径、体积、入口、禁用内容和图标。输出目录内自动生成忽略规则。
- `verify:itch` 先拒绝三个损坏的 ZIP，再将正式包解压到临时目录并挂到 `/html/9999999/`。Chrome 通过真实点击或触摸运行，独立构建的 `qa/` 仅用来读取对局。额外的 1280×720 沙盒嵌在 1280×960 宿主页中。宿主允许匿名跨域资源请求，禁用本地存储的会话刷新后会丢失进度。
- 检查 `dist-itch/qa-evidence/itch-verify-report.json` 的 `passed` 和 ZIP 摘要。素材脚本比对 ZIP 与截图摘要后写入 `dist-itch/store-kit/`。手机为 Chrome 触摸模拟，线上嵌入和真机需另测。

## 后续上传

仅在获得发布授权后执行。先确认 Itch-1 的 `chrisevan1992.itch.io/reellegion` 草稿存在，项目类型选 HTML。按 [butler 手册](https://itch.io/docs/butler/pushing.html) 上传单个已验收 ZIP，保留相同的 html 渠道。

```sh
butler login
butler push dist-itch/reellegion-itch-v1.0.0.zip chrisevan1992/reellegion:html --userversion 1.0.0
butler status chrisevan1992/reellegion
```

按 [itch.io HTML5 指南](https://itch.io/docs/creators/html5) 将该文件标记为浏览器运行。按 `store-kit/ITCH_STORE_COPY.md` 设置 1280×720、点击启动、移动端、全屏与 AI 披露。上传封面和截图后，在草稿预览中检查加载、续局和外链。不要上传整个 dist-itch 目录。官方文档核对日期为 2026-12-27。
