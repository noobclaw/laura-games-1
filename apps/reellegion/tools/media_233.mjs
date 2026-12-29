import { launch, serve, controls, out } from './browser_233.mjs'
import { execFileSync, spawnSync } from 'node:child_process'
import { copyFileSync, mkdirSync, statSync, readFileSync, writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { setTimeout as delay } from 'node:timers/promises'
import { createHash } from 'node:crypto'
const dest = 'dist/p233-media'
mkdirSync(dest, { recursive: true })
const shareOnly = process.argv.includes('--share-card')
function findFfmpeg() {
  return (
    process.env.FFMPEG ||
    (spawnSync('ffmpeg', ['-version']).status === 0
      ? 'ffmpeg'
      : execFileSync(
          'python3',
          ['-c', 'import imageio_ffmpeg; print(imageio_ffmpeg.get_ffmpeg_exe())'],
          {
            encoding: 'utf8',
          },
        ).trim())
  )
}
const server = await serve(),
  browser = await launch()
const errors = []
const assets = async (p) =>
  p.evaluate(async () => {
    await document.fonts.ready
    await Promise.all(Array.from(document.images, (img) => img.decode()))
  })
const watch = (p) => {
  p.on('pageerror', (e) => errors.push(e.message))
  p.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text().slice(0, 140))
  })
}
async function cover() {
  const p = await browser.newPage({ viewport: { width: 1920, height: 1080 } })
  watch(p)
  await p.setContent(`<!doctype html><html lang="zh-Hans"><head><base href="${server.url}">
  <style>
  *{margin:0;box-sizing:border-box}
  body{overflow:hidden;background:#221532 url(assets/arena-bg.webp) center/cover;font-family:"PingFang SC",system-ui;height:100vh}
  body:before{position:fixed;inset:0;content:"";background:radial-gradient(ellipse at 24% 40%,#ffb62a88,transparent 46%),linear-gradient(108deg,#69391000 29%,#2d143386 49%,#0f1127a6 73%,#13122670),linear-gradient(0deg,#100e23 1%,transparent 27%,transparent 73%,#24132788)}
  .knight{position:absolute;left:-70px;top:-45px;width:1160px;mask-image:radial-gradient(ellipse,#000 50%,#000b 60%,transparent 71%);filter:saturate(1.13)}
  .title{position:absolute;left:840px;top:195px;width:1030px;text-align:center;transform:skewY(-4deg) skewX(-6deg);filter:drop-shadow(0 16px 0 #361b27) drop-shadow(0 8px 15px #140b1e)}
  h1{font:1000 162px/1.2 system-ui;letter-spacing:-11px;color:transparent;background:linear-gradient(#fffbd9 15%,#ffe99a 41%,#ffb533 46%,#ff9d1f 61%,#ff6917 84%);background-clip:text;-webkit-text-stroke:4px #552008;white-space:nowrap;paint-order:stroke fill}
  .tag{font-size:60px;letter-spacing:20px;font-weight:900;color:#ffefc1;text-shadow:2px 3px #9a4312;display:flex;align-items:center;justify-content:center;gap:34px;margin-top:22px}
  .tag:before,.tag:after{content:"";height:4px;width:124px;background:linear-gradient(90deg,transparent,#ffca58);box-shadow:0 9px #f59b4044}
  .tag:after{transform:scaleX(-1)}
  .army{position:absolute;display:flex;bottom:85px;left:739px;align-items:end;filter:drop-shadow(0 20px 10px #130815ba)}
  .army img{width:298px;margin-left:-78px;filter:drop-shadow(0 0 13px #ffaf5544)}
  .army img:nth-child(3){width:348px;z-index:3;margin-bottom:-34px}
  .army img:nth-child(2),.army img:nth-child(4){z-index:2;margin-bottom:-12px}
  .army img:nth-child(n+4){transform:scaleX(-1)}
  i{position:absolute;border-radius:50%;background:#ffe09e;box-shadow:0 0 8px 2px #fc621f;transform:rotate(28deg)}
  </style></head><body>
  <img class="knight" src="assets/taptap-icon-512.png">
  <div class="title"><h1>齿轮铸炉军团</h1><div class="tag">兵符与召唤</div></div>
  <div class="army">${['bolt_marksman', 'ember_weaver', 'bastion_golem', 'sun_cleric', 'clockwork_blade'].map((id) => '<img src="assets/sprites/ally_' + id + '.webp">').join('')}</div>
  ${Array.from({ length: 107 }, (_, i) => '<i style="left:' + ((i * 1237) % 1919) + 'px;top:' + ((i * i * 359) % 1079) + 'px;width:' + (2 + (i % 4)) + 'px;height:' + (4 + (i % 10)) + 'px;opacity:' + (0.2 + (i % 7) * 0.1) + '"></i>').join('')}
  </body></html>`)
  await assets(p)
  assert(!/[a-z]/i.test(await p.locator('body').innerText()))
  await p.screenshot({ path: dest + '/cover2.jpg', quality: 95 })
  await p.close()
}
async function shareCard() {
  const viewport = { width: 1000, height: 800 }
  const p = await browser.newPage({ viewport, locale: 'zh-CN' })
  watch(p)
  const heroes = ['bolt_marksman', 'ember_weaver', 'sun_cleric', 'clockwork_blade']
  await p.setContent(`<!doctype html><html lang="zh-Hans"><head><base href="${server.url}">
    <style>
    *{margin:0;box-sizing:border-box}
    body{height:100vh;text-align:center;background:#241424 url(assets/arena-bg.webp) center/cover;
      font-family:"PingFang SC",system-ui,sans-serif}
    body:before,body:after{content:"";position:absolute;inset:0}
    body:before{background:linear-gradient(#100c20 0%,#261525f7 23%,#67290844 62%,#090c24ed),
      radial-gradient(ellipse at 50% 63%,#ffba41 0%,#873b12b0 46%,#0a0b21c9 80%)}
    body:after{inset:24px;border:2px solid #fac57977;
      pointer-events:none}
    .forge{position:absolute;top:220px;left:190px;width:620px;
      mask-image:radial-gradient(ellipse,#000 52%,#000e 58%,transparent 72%)}
    .squad{position:absolute;inset:0;background:linear-gradient(transparent 80%,#130e21cc 96%,#130e21)}
    .squad img{position:absolute;width:232px;bottom:105px;filter:drop-shadow(0 12px 8px #100615dd)}
    .squad img:nth-child(1){left:51px}
    .squad img:nth-child(4){right:51px;transform:scaleX(-1)}
    .squad img:nth-child(2),.squad img:nth-child(3){width:258px;bottom:54px;z-index:1}
    .squad img:nth-child(2){left:207px}
    .squad img:nth-child(3){right:207px;transform:scaleX(-1)}
    header{position:relative;padding-top:52px}
    h1{display:inline-block;font-size:119px;font-weight:1000;letter-spacing:5px;line-height:1.18;
      background:linear-gradient(#fffde0 18%,#ffd979 50%,#ffae22 51%,#ff8221 88%);
      color:transparent;background-clip:text;-webkit-text-stroke:3px #63280e;paint-order:stroke fill;
      filter:drop-shadow(0 5px #8b3408) drop-shadow(0 5px 6px #0c0718)}
    p{font-size:36px;line-height:1.5;font-weight:800;letter-spacing:2px;color:#fff0c4;
      margin-top:8px;text-shadow:0 3px 5px #240b03}
    span{color:#ffbd46;font-size:41px;font-weight:900}
    h1,p{white-space:nowrap}
    p:before,p:after{content:"";display:inline-block;vertical-align:middle;height:3px;width:65px;
      margin:0 13px;background:linear-gradient(90deg,transparent,#ffb84c)}
    p:after{transform:scaleX(-1)}
    </style></head><body>
    <img class="forge" src="assets/taptap-icon-512.png">
    <div class="squad">${heroes.map((id) => '<img src="assets/sprites/ally_' + id + '.webp">').join('')}</div>
    <header><h1>齿轮铸炉军团</h1><p>兵符连阵征召 · 冲破 <span>20</span> 波首领防线！</p></header>
    </body></html>`)
  await assets(p)
  for (const selector of ['h1', 'p']) {
    const bounds = await p.locator(selector).evaluate((el) => {
      const range = document.createRange()
      range.selectNodeContents(el)
      return range.getBoundingClientRect().toJSON()
    })
    assert(bounds.left >= 60 && bounds.right <= 940 && bounds.top >= 36 && bounds.bottom <= 270)
  }
  const jpg = await p.screenshot({ path: dest + '/share-card.jpg', quality: 95 })
  assert(jpg.length < 1000000)
  assert.deepEqual(
    await p.evaluate(
      async (data) => {
        const img = new Image()
        img.src = data
        await img.decode()
        return [img.naturalWidth, img.naturalHeight]
      },
      'data:image/jpeg;base64,' + jpg.toString('base64'),
    ),
    [1000, 800],
  )
  assert.deepEqual(errors, [])
  console.log('share-card.jpg 1000x800', jpg.length, 'bytes')
  await p.close()
}
async function record(ff) {
  const viewport = { width: 720, height: 1280 }
  const ctx = await browser.newContext({
    viewport,
    hasTouch: true,
    isMobile: true,
    locale: 'zh-CN',
    recordVideo: { dir: out, size: viewport },
  })
  const p = await ctx.newPage()
  const video = p.video()
  const start = Date.now(),
    time = () => (Date.now() - start) / 1000
  const { hit, begin, summon, wait, save } = controls(p)
  const snap = async (i) => {
    await assets(p)
    assert.equal(
      await p
        .locator('input,textarea,#errorCard:visible,#playLimit:visible,output:visible:not(:empty)')
        .count(),
      0,
    )
    await p.screenshot({ path: dest + '/snap-' + i + '.jpg', quality: 96 })
  }
  watch(p)
  try {
    await p.goto(server.url, { waitUntil: 'domcontentloaded' })
    await p.waitForFunction(() => window.ready)
    await assets(p)
    const a = time()
    await snap(1)
    await delay(1300)
    await begin()
    await delay(700)
    await summon()
    await p.waitForFunction(
      () => !document.querySelector('.beams,.burstStats,.summon,.flyingCoin,.owl small'),
    )
    await snap(2)
    await delay(700)
    await hit('battle')
    await wait('.combat')
    const b = time()
    await delay(1050)
    await wait('.combat')
    await snap(3)
    await p.waitForSelector('.prepare', { timeout: 45000 })
    assert.equal((await save()).wave, 2)
    await delay(650)
    await hit('shop')
    await wait('.shopTop')
    const c = time()
    await snap(4)
    await delay(2200)
    await hit('close')
    await hit('pause')
    await hit('home')
    await hit('codex')
    await wait('dialog[open][data-panel=codex]')
    const d = time()
    await snap(5)
    await delay(2600)
    await hit('close')
    await delay(1400)
    await p.waitForLoadState('load')
    const end = time()
    console.log({ a, b, c, d, end })
    await ctx.close()
    const raw = await video.path()
    const duration = Math.max(16, Math.min(19.6, end - a - 0.35))
    execFileSync(ff, [
      '-loglevel',
      'error',
      '-y',
      '-ss',
      String(a),
      '-i',
      raw,
      '-t',
      duration.toFixed(3),
      '-an',
      '-vf',
      'fps=25,setsar=1',
      '-c:v',
      'libx264',
      '-preset',
      'medium',
      '-crf',
      '16',
      '-pix_fmt',
      'yuv420p',
      '-movflags',
      '+faststart',
      dest + '/video.mp4',
    ])
    execFileSync(ff, [
      '-loglevel',
      'error',
      '-y',
      '-ss',
      String(b - a + 2.3),
      '-i',
      dest + '/video.mp4',
      '-frames:v',
      '1',
      '-q:v',
      '2',
      dest + '/video-cover.jpg',
    ])
  } finally {
    await ctx.close()
  }
}
try {
  await shareCard()
  if (!shareOnly) {
    copyFileSync('public/assets/taptap-icon-512.png', dest + '/icon.png')
    await cover()
  }
  if (!shareOnly && !process.argv.includes('--cover')) {
    const ff = findFfmpeg()
    await record(ff)
    const manifest = {
      zip: createHash('sha256').update(readFileSync('dist/g16-reellegion-233.zip')).digest('hex'),
      files: {},
    }
    const names = [
      'icon.png',
      'cover2.jpg',
      'video-cover.jpg',
      ...Array.from({ length: 5 }, (_, i) => 'snap-' + (i + 1) + '.jpg'),
    ]
    const check = await browser.newPage()
    for (const name of names) {
      const bytes = statSync(dest + '/' + name).size
      const size = await check.evaluate(
        async (data) => {
          const img = new Image()
          img.src = data
          await img.decode()
          return [img.naturalWidth, img.naturalHeight]
        },
        'data:image/' +
          (name.endsWith('jpg') ? 'jpeg' : 'png') +
          ';base64,' +
          readFileSync(dest + '/' + name).toString('base64'),
      )
      assert.deepEqual(
        size,
        name === 'cover2.jpg' ? [1920, 1080] : name === 'icon.png' ? [512, 512] : [720, 1280],
      )
      assert(bytes < (name === 'icon.png' ? 1000000 : 2000000))
      manifest.files[name] = { bytes, size }
    }
    const video = readFileSync(dest + '/video.mp4')
    assert(video.indexOf('moov') > 0 && video.indexOf('moov') < video.indexOf('mdat'))
    const info = spawnSync(ff, ['-i', dest + '/video.mp4', '-f', 'null', '-'], { encoding: 'utf8' })
    assert.equal(info.status, 0)
    assert.match(info.stderr, /Video: h264.*yuv420p.*720x1280/)
    const duration = Number(info.stderr.match(/Duration: 00:00:([\d.]+)/)[1])
    assert(duration >= 16 && duration <= 20 && video.length < 500000000)
    manifest.files['video.mp4'] = {
      bytes: video.length,
      duration,
      format: 'H.264 yuv420p 720x1280 faststart',
    }
    assert.deepEqual(errors, [])
    writeFileSync(out + '/media.json', JSON.stringify(manifest, null, 2))
    console.log(manifest.files)
  }
} finally {
  await browser.close()
  server.close()
}
