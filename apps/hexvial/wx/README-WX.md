# 魔药酒馆对决

在仓库的 `apps/hexvial` 下运行。微信开发者工具导入整个 `dist/wx-minigame/` 目录。默认是游客项目，使用本地单机内容。正式扫码和提审前需传入对应小游戏的 AppID。

## 构建与验收

```sh
python3 tools/build_wx.py
python3 tools/audit_wx.py
node tests/kernel.test.mjs
node tools/verify_wx.mjs
```

本机没有全局 Node 时，可在当前终端使用以下路径。

```sh
export PATH="$HOME/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/bin:$PATH"
```

依赖包括 Python 3、Pillow、NumPy、FFmpeg 或 imageio-ffmpeg、Node 22 或更高版本、Playwright 和 Chromium、Sharp、Acorn 8。脚本优先使用可解析的模块，也支持本机已有的运行时缓存。可通过 `WX_FONT` 指定支持简体中文的粗体字体，默认用 macOS 宋体的特粗字重。可用 `CHROMIUM` 和 `FFMPEG` 指定可执行文件。构建不自动安装依赖。

```sh
python3 tools/build_wx.py --title '魔药酒馆对决' --appid touristappid
python3 tools/build_wx.py --appid "$WX_APPID" --rewarded-ad "$WX_REWARDED" --interstitial-ad "$WX_INTERSTITIAL"
```

标题支持 1 至 12 个汉字，同步生成浮雕字、分享图、分享文案和项目名。未传广告位时两项均为空，两个广告能力独立开启。仅在第三幕及之后的自然结算尝试插屏，最短间隔 180 秒。完整观看只认可布尔值 true。战绩转发不改变档案。

## 源码和数据

- 构建期按顺序拼接只读的 `src/core/game.js`、`ai.js`、`profile.js`，抽取 `src/i18n/translations.js` 的简体列。主包只有一个经典脚本作用域，新增顶层名字需避免冲突。主域与开放域均按 ES2017 校验。
- 高清图来自本项目 `assets/hd`。图标和雕花边框来自 `assets` 的 SVG，四枚徽记读取 `src/main.js` 中的路径。只在构建机上用 Chromium 栅格化。图集坐标为左、上、宽、高。立绘和标题保留全彩，瓶阵、黄铜盘和图集用透明调色板。音频合成器沿用项目小红书分支的原创合成方案，增加铃声、火漆和紧凑的单声道编码。
- `wx-sdk` 的五个文件只依赖平台与标准 JS 能力。以 `readViewport` 获取缩放和触点转换，`localSlot` 接收存档键与恢复函数，`soundBank` 接收偏好读取函数，`adService` 接收广告配置与暂停回调，`socialService` 接收中文标题和战绩读取函数。复用时一起提供资源目录、开放数据域与对应配置。
- `app.js` 处理存档、回合与奖励，`paint.js` 提供绘制原语，`scenes.js` 与 `modals.js` 生成场景和命中区域，`loop.js` 管理触摸、生命周期与唯一游戏帧循环。所有显示与点击共用 390 × 844 逻辑坐标。胶囊下方至底部安全区等比缩放，背景单独覆盖全屏。
- 每日同题和签到采用北京时间零点换日，以本机时钟为准。签到从 5 到 35 金币，漏签保留进度，七次回绕。领取标记与金币同次写入 `tavern.v1`。练习不会覆盖正式进度。桌布每套 50 金币。四幕通关逐级开放进阶，最高十级。
- 排行榜用 `bestStreak` 与 `dailyWins`，开放域独立读取、排序并绘制。主域只读取共享画布。没有自建服务器、自由文本输入或双人房间。

## 如何看证据

先生成默认空广告位包再运行验收。报告是 `qa/wx-verify-report.json`，截图在 `qa/wx-shots/`。脚本按原文执行两个产物脚本，屏蔽浏览器全局变量。测试壳注入模拟微信服务、固定时间、可复现随机源和可推进的帧时钟。通过 Playwright 鼠标输入触发触摸回调。自动玩家使用项目内核的 `choose` 选择策略并比对动作后的存档，未给产物插入改局或跳关接口。

默认包与含测试广告位的临时包分开构建。临时目录在验收退出时清理。重开测试记录强制垃圾回收后的堆大小，要求十次后增长低于 512 KiB，同时检查帧、定时器、监听和音频上下文数量。短时测量只能识别明显的资源累积。

截图中的微信胶囊和游戏圈为尺寸模拟，排行榜是开放域脚本绘制的模拟好友。仍需在微信开发者工具与实际 iOS、Android 客户端检查原生按钮、音频静音与前后台、真实好友数据权限、转发图、广告回调和长时间性能。测试没有发布、提审或写入真实云存储。
