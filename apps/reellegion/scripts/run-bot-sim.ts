import { mkdirSync, writeFileSync } from 'node:fs'
import { progression, simulate, verifyTutorial } from './bots'
import { metaTree } from '../src/core'

const count = 500
const [greedy, random] = simulate(count)
const tutorial = Array.from({ length: count }, (_, i) => verifyTutorial(i + 1)).filter(
  Boolean,
).length
const curve = progression(),
  last = curve[curve.length - 1]
const waves = curve.reduce((sum, r) => sum + r.wave, 0)
const cost = metaTree.reduce((sum, t) => sum + t[1], 0)
const hours = (seconds: number) => (waves * seconds) / 3600
const rate = (n: number) => ((100 * n) / count).toFixed(1)
const delta = greedy.wins[20] - random.wins[20]
const gate =
  tutorial === count &&
  greedy.wins[1] === count &&
  random.wins[1] === count &&
  greedy.wins[5] >= 0.88 * count &&
  greedy.wins[20] >= 0.4 * count &&
  greedy.wins[20] <= 0.68 * count &&
  random.wins[20] < 0.15 * count &&
  delta >= 0.3 * count &&
  last.nodes === 24 &&
  curve[2].nodes > 0 &&
  curve[9].nodes < 24 &&
  curve.every((r) => r.earned > 0) &&
  hours(40) >= 15 &&
  hours(40) <= 30
const lines = [
  '# ReelLegion · M7 战役模拟',
  '',
  '在 apps/reellegion 运行 npm run sim 可重新生成本报告。所有数值读取 src/core/data。机器人只提交玩家可用的操作，胜负取自同一战斗回放。',
  '',
  '## 普通战役',
  '',
  '两种策略各跑种子 1–500，固定均衡铸炉、无天赋、无教学、进阶 0。分母始终为 500，提前出局计为未胜。普通波失守可扣心继续，审判波失败立即结束。另对相同种子单独运行首局教学。',
  '',
  '两种策略均通过候补融合获得铭刻，不主动合并已上阵单位。贪心策略比较六种拨轮结果，自动上阵后优先强化前排、圣愈师和连弩手，神殿优先安全金币、核心、复制或开宝箱，按存款安排付费旋转和改符。随机策略使用独立随机流选择 1–5 次可负担的旋转、微调、可用神殿选项、吞噬、觉醒、购物和法令。',
  '',
  '| 波次 | 贪心胜局 | 贪心胜率 | 随机胜局 | 随机胜率 |',
  '|---:|---:|---:|---:|---:|',
  ...[1, 5, 10, 15, 20].map(
    (w) =>
      `| ${w} | ${greedy.wins[w]} | ${rate(greedy.wins[w])}% | ${random.wins[w]} | ${rate(random.wins[w])}% |`,
  ),
  '',
  `通关率相差 ${rate(delta)} 个百分点。三线及以上大满贯共计贪心 ${greedy.jackpots} 次、随机 ${random.jackpots} 次，每局分别为 ${greedy.average.toFixed(3)} 和 ${random.average.toFixed(3)} 次。教学三线后微调四线、吞噬并取胜共 ${tutorial}/${count} 局。`,
  '',
  '## 永久成长',
  '',
  '从空档开始，使用贪心策略，种子为 5000 加局号。每三局提升一阶直至进阶 10，按配置顺序买入所有负担得起的节点。收入含结算和审判里程碑，不计签到。下表列前 30 局，模拟继续至全部解锁。',
  '',
  '| 局 | 进阶 | 最后波次 | 碎片收入 | 购买后余额 | 累计节点 |',
  '|---:|---:|---:|---:|---:|---:|',
  ...curve
    .slice(0, 30)
    .map(
      (r) => `| ${r.run} | ${r.ascension} | ${r.wave} | ${r.earned} | ${r.balance} | ${r.nodes} |`,
    ),
  '',
  `第 ${last.run} 局共经历 ${waves} 波后解锁 ${last.nodes}/24，花费 ${cost} 碎片。最低单局收入 ${Math.min(...curve.map((r) => r.earned))}。第 30 局累计 ${curve[29].nodes} 个节点。`,
  '',
  `按每波备战和战斗合计 40 秒估算，全树约 ${hours(40).toFixed(2)} 小时。若每波为 30 或 55 秒，则为 ${hours(30).toFixed(2)} 或 ${hours(55).toFixed(2)} 小时。时长取决于操作和播放速度，未经真人计时。机器人收益不能直接预测玩家胜率。`,
  '',
  `M7 数值门槛${gate ? '通过' : '未通过'}。第 5 波按 M4 目标 88% 核验。`,
  '',
]
mkdirSync('qa', { recursive: true })
writeFileSync('qa/SIMULATION.md', lines.join('\n'))
console.log(lines.join('\n'))
if (!gate) process.exitCode = 1
