import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import {
  existsSync,
  mkdirSync,
  readFileSync,
  writeFileSync,
  statSync,
  mkdtempSync,
  rmSync,
} from 'node:fs'
import { join } from 'node:path'
import { homedir } from 'node:os'
import { chromium } from 'playwright-core'
import { serve, shots, mockSdk, act, state } from './crazygames-browser.mjs'

const out = 'dist/crazygames-media'
const binary = join(
  homedir(),
  'Library/Python/3.9/lib/python/site-packages/imageio_ffmpeg/binaries/ffmpeg-macos-aarch64-v7.1',
)
const ffmpeg = existsSync(binary) ? binary : 'ffmpeg'
const report = { covers: [], videos: [], passed: false }
const fingerprint = (file) => ({
  file,
  bytes: statSync(file).size,
  sha256: createHash('sha256').update(readFileSync(file)).digest('hex'),
})
mkdirSync(out, { recursive: true })
mkdirSync(shots, { recursive: true })
const temp = mkdtempSync(join(out, '.record-'))
// The cached headless shell records the whole viewport without Chrome window insets.
const browser = await chromium.launch()
const server = await serve('dist-crazygames-qa')

// Draw at double resolution. The central illustration blends into the arena
// through a feathered ellipse. Character layers use the game's transparent art.
async function covers() {
  const page = await browser.newPage()
  await page.route(server.url + 'art', (route) =>
    route.fulfill({ contentType: 'text/html', body: '<!doctype html><canvas></canvas>' }),
  )
  await page.goto(server.url + 'art')
  for (const [shape, w, h] of [
    ['landscape', 1920, 1080],
    ['portrait', 800, 1200],
    ['square', 800, 800],
  ]) {
    const uri = await page.evaluate(
      async ([shape, w, h]) => {
        const canvas = document.querySelector('canvas')
        canvas.width = w * 2
        canvas.height = h * 2
        const c = canvas.getContext('2d')
        c.scale(2, 2)
        c.imageSmoothingQuality = 'high'
        const [arena, hero, archerArt, boss, coin, owl] = await Promise.all(
          [
            'arena-bg.webp',
            'icon-1024.png',
            'sprites/ally_gale_volley.webp',
            'sprites/boss_furnace.webp',
            'sprites/coin.webp',
            'sprites/sir_rivet.webp',
          ].map(async (file) => {
            const im = new Image()
            im.src = './assets/' + file
            await im.decode()
            return im
          }),
        )
        // Only the crossbow openings in the 256px sprite have a white matte.
        // Key before scaling and remove the white contribution at antialiased edges.
        const archer = document.createElement('canvas')
        archer.width = archerArt.width
        archer.height = archerArt.height
        const ctx = archer.getContext('2d')
        ctx.drawImage(archerArt, 0, 0)
        for (const [x, y, width, height] of [
          [158, 73, 58, 71], // inside the bowstring
          [222, 96, 10, 16], // between the three arrowheads
        ]) {
          const bow = ctx.getImageData(x, y, width, height)
          const pixels = bow.data
          for (let i = 0; i < pixels.length; i += 4) {
            const white = Math.min(pixels[i], pixels[i + 1], pixels[i + 2])
            if (white <= 120) continue
            const alpha = Math.max(0, (244 - white) / (244 - 120))
            pixels[i + 3] *= alpha
            if (!alpha) continue
            for (let j = i; j < i + 3; j++) pixels[j] = 255 - (255 - pixels[j]) / alpha
          }
          ctx.putImageData(bow, x, y)
        }
        const tall = shape === 'portrait',
          wide = shape === 'landscape'
        const unit = Math.min(w, h),
          cx = w / 2
        const scale = Math.max(w / arena.width, h / arena.height)
        const aw = arena.width * scale,
          ah = arena.height * scale
        c.drawImage(arena, (w - aw) / 2, (h - ah) / 2, aw, ah)
        function gradient(g, stops) {
          for (const [i, color] of stops) g.addColorStop(i, color)
          return g
        }
        function wash(fill) {
          c.fillStyle = fill
          c.fillRect(0, 0, w, h)
        }
        wash(
          gradient(c.createLinearGradient(0, 0, w, 0), [
            [0, '#073551ad'],
            [0.46, '#39244033'],
            [1, '#921b0a96'],
          ]),
        )
        wash(
          gradient(c.createLinearGradient(0, 0, 0, h), [
            [0, '#070825b3'],
            [0.35, '#30102615'],
            [1, '#08091fee'],
          ]),
        )
        function glow(x, y, r, color) {
          c.save()
          c.globalCompositeOperation = 'lighter'
          c.fillStyle = gradient(c.createRadialGradient(x, y, 0, x, y, r), [
            [0, color],
            [1, '#00000000'],
          ])
          c.fillRect(x - r, y - r, r * 2, r * 2)
          c.restore()
        }
        const side = wide ? 0.19 : tall ? 0.14 : 0.135
        const sideY = tall ? 0.61 : wide ? 0.44 : 0.52
        const size = wide ? 0.63 : tall ? 0.59 : 0.56
        function sprite(img, x, y, d, rotation = 0, flip = false) {
          c.save()
          c.translate(x * w, y * h)
          c.rotate(rotation)
          c.scale(flip ? -1 : 1, 1)
          c.shadowBlur = unit * 0.025
          c.shadowColor = '#100b21'
          c.shadowOffsetY = unit * 0.02
          c.drawImage(img, (-d * unit) / 2, (-d * unit) / 2, d * unit, d * unit)
          c.restore()
        }
        const d = unit * (wide ? 0.928 : tall ? 1.12 : 0.855)
        const y = tall ? h * 0.418 : wide ? h * 0.463 : h * 0.431
        const layer = document.createElement('canvas')
        layer.width = layer.height = hero.width
        const a = layer.getContext('2d')
        a.drawImage(hero, 0, 0)
        a.globalCompositeOperation = 'destination-in'
        a.translate(hero.width / 2, hero.height / 2)
        a.scale(hero.width / 2, hero.height / 2)
        a.fillStyle = gradient(a.createRadialGradient(0, 0, 0, 0, 0, 1), [
          [0, 'black'],
          [0.74, 'black'],
          [0.87, '#000d'],
          [1, 'transparent'],
        ])
        a.fillRect(-1, -1, 2, 2)
        glow(cx, y, d * 0.77, '#ffc332af')
        c.drawImage(layer, cx - d / 2, y - d / 2, d, d)
        glow(w * side, h * sideY, unit * 0.48, '#1dbffba0')
        glow(w * (1 - side), h * sideY, unit * 0.46, '#ff4200cc')
        sprite(boss, 1 - side, sideY, size * 1.05, -0.13)
        sprite(archer, side, sideY, size, 0.105)
        const base = tall ? 0.814 : wide ? 0.81 : 0.825
        if (wide) sprite(owl, 0.331, 0.63, 0.244, -0.21)
        wash(
          gradient(c.createLinearGradient(0, 0, 0, h), [
            [0, '#08062100'],
            [base - 0.15, '#0b062500'],
            [base + 0.07, '#0a0627d9'],
            [1, '#080a21'],
          ]),
        )
        for (const [x, yy, r, angle] of [
          [0.074, 0.158, 0.112, -0.41],
          [0.918, 0.16, 0.087, 0.65],
          ...(wide
            ? [
                [0.035, 0.79, 0.105, 0.57],
                [0.966, 0.69, 0.105, -0.64],
              ]
            : []),
        ]) {
          sprite(coin, x, yy, r, angle)
        }
        let seed = 16
        const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647
        c.save()
        c.globalCompositeOperation = 'lighter'
        for (let i = 0; i < 220; i++) {
          const x = rand() * w,
            y = rand() * h
          if (Math.abs(x - cx) < unit * 0.28 && y > h * 0.12 && y < h * 0.7) continue
          c.fillStyle = i % 4 ? '#ff9220ae' : '#75ffffad'
          c.beginPath()
          const rad = unit * (0.00045 + 0.0028 * rand() ** 3)
          c.ellipse(x, y, rad, rad * (1 + rand() * 2.6), x < cx ? -0.6 : 0.6, 0, Math.PI * 2)
          c.fill()
        }
        c.restore()
        // Each letter follows a shallow arch, with a dark extrusion and a
        // hard highlight across the middle of the gold face.
        const title = 'REELLEGION'
        const fontSize = unit * (wide ? 0.211 : tall ? 0.183 : 0.172)
        c.font = '900 ' + fontSize + 'px "Georgia",serif'
        c.textBaseline = 'alphabetic'
        const widths = [...title].map((t) => c.measureText(t).width)
        const total = widths.reduce((a, b) => a + b)
        const sx = (w * (wide ? 0.835 : 0.888)) / total
        const cap = c.measureText('E').actualBoundingBoxAscent
        c.translate(cx, base * h + cap * 0.51)
        c.scale(sx, 1)
        c.lineJoin = 'round'
        function lettering(dy, stroke, color) {
          let x = -total / 2
          for (let i = 0; i < title.length; i++) {
            const u = ((x + widths[i] / 2) * 2) / total
            c.save()
            c.translate(x + widths[i] / 2, dy + cap * 0.23 * u * u)
            c.rotate(Math.atan((u * cap * 0.92) / total))
            c.scale(1, i === 0 || i === title.length - 1 ? 1.16 : 1)
            if (stroke) {
              c.lineWidth = stroke * cap
              c.strokeStyle = color
              c.strokeText(title[i], -widths[i] / 2, 0)
            } else {
              c.fillStyle = color
              c.fillText(title[i], -widths[i] / 2, 0)
            }
            c.restore()
            x += widths[i]
          }
        }
        lettering(cap * 0.121, 0.18, '#100821')
        lettering(0, 0.18, '#100821')
        lettering(cap * 0.066, 0.096, '#80300c')
        lettering(0, 0.087, '#401724')
        lettering(0, 0.033, '#ffe998')
        lettering(
          0,
          0,
          gradient(c.createLinearGradient(0, -cap, 0, 0), [
            [0, '#fffde4'],
            [0.2, '#fff299'],
            [0.46, '#ffca4a'],
            [0.495, '#ffb020'],
            [0.51, '#e4770d'],
            [0.76, '#ffae14'],
            [1, '#ffe970'],
          ]),
        )
        const output = document.createElement('canvas')
        output.width = w
        output.height = h
        const final = output.getContext('2d')
        final.imageSmoothingQuality = 'high'
        final.drawImage(canvas, 0, 0, w, h)
        return output.toDataURL().split(',')[1]
      },
      [shape, w, h],
    )
    const file = out + '/cover-' + shape + '-' + w + 'x' + h + '.png'
    const bytes = Buffer.from(uri, 'base64')
    assert.deepEqual([bytes.readUInt32BE(16), bytes.readUInt32BE(20)], [w, h])
    writeFileSync(file, bytes)
    report.covers.push({ ...fingerprint(file), width: w, height: h })
  }
  await page.close()
}

// Record the live compositor. Only the run seed is fixed. There are no
// synthetic battle frames, injected saves, or manual clock advances here.
async function record(width, height) {
  const page = await browser.newPage({
    viewport: { width, height },
    deviceScaleFactor: 1,
  })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  page.on('response', (r) => {
    if (r.status() >= 400) errors.push(r.url())
  })
  page.setDefaultTimeout(10000)
  await mockSdk(page, 1)
  await page.addInitScript(() => {
    const paint = CanvasRenderingContext2D.prototype.fillText
    CanvasRenderingContext2D.prototype.fillText = function (text, ...args) {
      if (/^CRIT/i.test(text) && !window.critAt) window.critAt = Date.now()
      return paint.call(this, text, ...args)
    }
  })
  await page.goto(server.url + '?useLocalSdk=true')
  await page.waitForFunction(() => window.events.includes('loadingStop'))
  await act(page, 'play')
  const client = await page.context().newCDPSession(page)
  const frames = []
  client.on('Page.screencastFrame', ({ data, metadata, sessionId }) => {
    void client.send('Page.screencastFrameAck', { sessionId }).catch(() => {})
    frames.push({
      width: metadata.deviceWidth,
      height: metadata.deviceHeight,
      at: metadata.timestamp * 1000,
      bytes: Buffer.from(data, 'base64'),
    })
  })
  await client.send('Page.startScreencast', {
    format: 'jpeg',
    quality: 95,
    maxWidth: width,
    maxHeight: height,
    everyNthFrame: 1,
  })
  await page.waitForTimeout(500)
  const start = Date.now() - 180
  const at = async (ms) => page.waitForTimeout(Math.max(0, start + ms - Date.now()))
  const click = (id) => act(page, id)
  await click('spin')
  await page.waitForSelector('.beams.overdrive')
  await page.waitForSelector('.flyingCoin')
  await page.waitForSelector('.summon')
  const paid = await state(page)
  assert.equal(paid.army.length, 4)
  await at(2530)
  await click('nudge:1:-1')
  await at(4450)
  await click('bench:0')
  await at(5010)
  await click('cell:5')
  assert.equal((await state(page)).army[0].level, 2)
  await at(6500)
  await click('battle')
  await page.waitForFunction(() => window.critAt)
  const critical = (await page.evaluate(() => window.critAt)) - start
  const midpointFrames = Math.round((critical + 125) * 0.06)
  assert(midpointFrames >= 420 && midpointFrames <= 540, 'Critical occurred at ' + critical + 'ms')
  const frameCount = Math.min(16 * 30, midpointFrames)
  await page.waitForFunction(() => JSON.parse(window.render_game_to_text()).wave === 2)
  const wave2 = await state(page)
  await page.waitForTimeout(320)
  const shopAt = Date.now() - start
  await click('shop')
  await page.waitForTimeout(850)
  await click('tile:4')
  await page.waitForTimeout(560)
  await click('forge')
  const spent = wave2.gold - (await state(page)).gold
  assert.equal(spent, 10)
  await page.waitForTimeout(880)
  await click('next')
  await page.waitForTimeout(300)
  await click('spin')
  await at((frameCount * 1000) / 30 + 200)
  await client.send('Page.stopScreencast')
  await page.close()
  assert.deepEqual(errors, [])
  assert(
    frames.every((f) => f.width === width && f.height === height),
    'Cropped screencast',
  )
  assert(
    frames.length > frameCount / 2 &&
      frames[0].at <= start &&
      frames.at(-1).at >= start + (frameCount * 1000) / 30 - 100,
  )
  // Resample wall-clock timestamps to a 30 fps video without speeding up play.
  let cursor = 0
  for (let n = 0; n < frameCount; n++) {
    const time = start + (n * 1000) / 30
    while (cursor + 1 < frames.length && frames[cursor + 1].at <= time) cursor++
    writeFileSync(join(temp, 'live-' + String(n).padStart(4, '0') + '.jpg'), frames[cursor].bytes)
  }
  return {
    channel: 'dist-crazygames-qa',
    width,
    height,
    seed: 1,
    chrome: browser.version(),
    liveFrames: frames.length,
    outputFrames: frameCount,
    fps: 30,
    overdrive: true,
    coins: true,
    summoned: paid.army.length - 1,
    critical,
    shopAt,
    spent,
    errors,
  }
}
function encode(shape, capture) {
  const { width: w, height: h, outputFrames } = capture
  console.log(capture)
  const file = out + '/preview-' + shape + '-' + w + 'x' + h + '.mp4'
  const frame = shots + '/video-' + shape + '-frame.png'
  execFileSync(ffmpeg, [
    '-hide_banner',
    '-loglevel',
    'error',
    '-y',
    '-framerate',
    '30',
    '-i',
    join(temp, 'live-%04d.jpg'),
    '-frames:v',
    String(outputFrames),
    '-vf',
    'scale=iw:ih:in_range=full:out_range=tv,setsar=1',
    '-an',
    '-c:v',
    'libx264',
    '-crf',
    '16',
    '-preset',
    'fast',
    '-pix_fmt',
    'yuv420p',
    '-color_range',
    'tv',
    '-movflags',
    '+faststart',
    file,
  ])
  const probe = spawnSync(ffmpeg, ['-i', file, '-map', '0', '-c', 'copy', '-f', 'null', '-'], {
    encoding: 'utf8',
  })
  assert.equal(probe.status, 0, probe.stderr)
  const info = probe.stderr.split('Output #')[0]
  const duration = Number(info.match(/Duration: 00:00:([\d.]+)/)?.[1])
  const audioStreams = (info.match(/Stream #.*Audio:/g) || []).length
  assert(duration >= 14 && duration <= 16)
  assert.equal(audioStreams, 0)
  assert.match(info, new RegExp('Video: h264.*yuv420p.*' + w + 'x' + h + '\\b'))
  assert(statSync(file).size < 50_000_000)
  const bytes = readFileSync(file)
  assert(bytes.indexOf('moov') >= 0 && bytes.indexOf('moov') < bytes.indexOf('mdat'))
  execFileSync(ffmpeg, [
    '-loglevel',
    'error',
    '-y',
    '-ss',
    String(duration / 2),
    '-i',
    file,
    '-frames:v',
    '1',
    frame,
  ])
  // Verify the actual MP4 track handlers as a second check even on hosts
  // where the standalone ffprobe executable is unavailable.
  const handlers = []
  function walkBoxes(start, end) {
    for (let pos = start; pos < end;) {
      const size = bytes.readUInt32BE(pos)
      const kind = bytes.toString('ascii', pos + 4, pos + 8)
      assert(size >= 8 && pos + size <= end)
      if (['moov', 'trak', 'mdia'].includes(kind)) walkBoxes(pos + 8, pos + size)
      if (kind === 'hdlr') handlers.push(bytes.toString('ascii', pos + 16, pos + 20))
      pos += size
    }
  }
  walkBoxes(0, bytes.length)
  assert.deepEqual(handlers, ['vide'])
  const tracks = spawnSync(
    'ffprobe',
    [
      '-v',
      'error',
      '-show_entries',
      'stream=codec_type,width,height,pix_fmt:format=duration,size',
      '-of',
      'json',
      file,
    ],
    { encoding: 'utf8' },
  )
  let ffprobe = 'not installed'
  if (tracks.error?.code !== 'ENOENT') {
    assert.equal(tracks.status, 0)
    ffprobe = JSON.parse(tracks.stdout)
    assert.deepEqual(
      ffprobe.streams.map((s) => s.codec_type),
      ['video'],
    )
  }
  const video = {
    ...fingerprint(file),
    handlers,
    ffprobe,
    width: w,
    height: h,
    duration,
    audioStreams,
    frame: fingerprint(frame),
    ffmpeg: probe.stderr,
  }
  report.videos.push(video)
  console.log(info.slice(info.indexOf('Input #0')), video.bytes, 'bytes')
}
try {
  await covers()
  report.capture = await record(1920, 1080)
  encode('landscape', report.capture)
  // Record the native stacked arena and reels so all 1620 rows are live gameplay.
  report.portraitCapture = await record(1080, 1620)
  encode('portrait', report.portraitCapture)
  report.passed = true
} catch (error) {
  report.error = error.message
  throw error
} finally {
  await browser.close()
  server.close()
  rmSync(temp, { recursive: true, force: true })
  writeFileSync(out + '/media-report.json', JSON.stringify(report, null, 2))
}
