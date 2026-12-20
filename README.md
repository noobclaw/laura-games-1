# laura-games-1 — 买断制单机游戏研发与云端出包仓 #1（`AppleID-1` + Steam）

本仓库为 **`AppleID-1`（`tao wen` / Team `5D7Q94WC2A`）** 专属买断制单机游戏研发与 GitHub Actions CI 打包仓（与工具 App 仓 `noobclaw/laura_12_18` 及第二苹果账号游戏仓彻底分离）。

## 唯一真相源与规范入口（统一维护在中央调度仓 `noobclaw/laura`）

- **唯一游戏总账与多机抢锁表**：https://github.com/noobclaw/laura/blob/main/GAME_MATRIX.md
- **买断制双仓执行计划与开新会话模板**：https://github.com/noobclaw/laura/blob/main/GAME_PLAN.md
- **共享游戏赛道调研与 1–3★ 差评库**：https://github.com/noobclaw/laura/tree/main/research-games
- **统一游戏类 Skill 汇总索引**：https://github.com/noobclaw/laura/blob/main/skills/GAME-SKILLS-INDEX.md

## 本仓库作业规矩

1. **先抢锁再建分支**：任何新研发会话开工前，必须先在 `noobclaw/laura/GAME_MATRIX.md` 将目标编号（如 `G11`）改为 `[IN_PROGRESS YYYY-MM-DD]` 并 `push` 抢锁成功，再回到本仓从 `main` 切出 `game/<slug>` 分支开发。
2. **目录约定**：
   - 每个游戏独立存放于 `apps/<slug>/`；
   - 配套云端流水线位于 `.github/workflows/<slug>-ci.yml`、`<slug>-testflight.yml` 与 `<slug>-steam.yml`；
   - 所有 iOS / Steam 出包一律通过 GitHub Actions CI 构建，严禁本机打包交付。
3. **本仓账号与隐私边界**：
   - 绑定苹果开发者账号：`AppleID-1`（`com.laura.<slug>`）；
   - 离线无数据收集游戏隐私政策默认共用 `https://256btc.com/privacy/`；
   - 本仓为公开仓，严禁提交任何密钥（`.p8/.p12/.jks/.env`）、原版 APK/反编译材料或竞品素材本体。
