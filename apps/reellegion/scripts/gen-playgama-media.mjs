import assert from 'node:assert/strict'
import { mkdirSync, writeFileSync, statSync } from 'node:fs'
import { withGame, openGame, check } from './playgama-browser.mjs'
import { zip, sha256, json } from './playgama-common.mjs'

const out = 'dist/playgama-media'
const report = { zip, zipSHA256: sha256(zip), covers: [], screenshots: [], passed: false }
const fingerprint = (file) => ({ file, bytes: statSync(file).size, sha256: sha256(file) })
mkdirSync(out, { recursive: true })
// Draw at double resolution. The central illustration blends into the arena
// through a feathered ellipse. Character layers use the game's transparent art.
async function covers({ browser, url }) {
  const page = await browser.newPage()
  await page.route(url + '/art', (route) =>
    route.fulfill({ contentType: 'text/html', body: '<!doctype html><canvas></canvas>' }),
  )
  await page.goto(url + '/art')
  for (const [shape, w, h] of [
    ['landscape', 1920, 1080],
    ['portrait', 1080, 1920],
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
        const side = wide ? 0.19 : tall ? 0.21 : 0.135
        const sideY = tall ? 0.61 : wide ? 0.44 : 0.52
        const size = wide ? 0.63 : tall ? 0.54 : 0.56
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
        const d = unit * (wide ? 0.928 : tall ? 1.18 : 0.855)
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
        const base = tall ? 0.8 : wide ? 0.81 : 0.825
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

async function screenshot(env, device, width, height) {
  const g = await openGame(env, width, height, {
    touch: device === 'mobile',
    seed: 1,
    rewarded: false,
  })
  const { page, click } = g
  await click('play')
  await click('spin')
  await g.wait('.arrows.show')
  await click('nudge:1:-1')
  await click('bench:0')
  await click('cell:5')
  await page.waitForTimeout(2100)
  await check(g, 'media-' + device)
  assert.equal(g.profile().army.length, 6)
  const file = out + '/screenshot-' + device + '-' + width + 'x' + height + '.png'
  const bytes = await page.screenshot({ path: file })
  assert.deepEqual([bytes.readUInt32BE(16), bytes.readUInt32BE(20)], [width, height])
  assert.deepEqual(g.errors, [])
  report.screenshots.push({
    ...fingerprint(file),
    width,
    height,
    seed: 1,
    source: 'extracted ZIP, Bridge test host, real inputs',
  })
  await page.close()
}
try {
  await withGame(async (env) => {
    await covers(env)
    await screenshot(env, 'desktop', 1920, 1080)
    await screenshot(env, 'mobile', 1080, 1920)
  })
  assert.equal(sha256(zip), report.zipSHA256)
  report.passed = true
} finally {
  json(out + '/media-report.json', report)
}
