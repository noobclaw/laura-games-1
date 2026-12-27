import { chromium } from 'playwright-core'
import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { extname, resolve, sep } from 'node:path'
import { once } from 'node:events'

export const shots = 'qa/crazygames-shots'
const chrome = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
export function launchBrowser() {
  return chromium.launch({ executablePath: existsSync(chrome) ? chrome : undefined })
}
export async function serve(dir) {
  const root = resolve(dir)
  const types = {
    '.html': 'text/html',
    '.js': 'text/javascript',
    '.png': 'image/png',
    '.wav': 'audio/wav',
    '.webp': 'image/webp',
    '.css': 'text/css',
  }
  const server = createServer(async (req, res) => {
    try {
      const name = new URL(req.url, 'http://localhost').pathname.slice(1) || 'index.html'
      const file = resolve(root, name)
      if (!file.startsWith(root + sep)) throw Error()
      const data = await readFile(file)
      res.writeHead(200, { 'Content-Type': types[extname(file)] || 'application/octet-stream' })
      res.end(data)
    } catch {
      res.writeHead(404)
      res.end()
    }
  })
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  return { url: 'http://127.0.0.1:' + server.address().port + '/', close: () => server.close() }
}
export async function mockSdk(page, seed = 1) {
  await page.route('https://sdk.crazygames.com/crazygames-sdk-v3.js', (route) =>
    route.fulfill({ contentType: 'text/javascript', body: '/* SDK provided by local test */' }),
  )
  await page.addInitScript((seed) => {
    const random = crypto.getRandomValues.bind(crypto)
    crypto.getRandomValues = (arr) =>
      arr instanceof Uint32Array && arr.length === 1 ? arr.fill(seed) : random(arr)
    const events = (window.events = [])
    const game = {
      settings: { muteAudio: false },
      addSettingsChangeListener(fn) {
        window.settingsChange = fn
      },
    }
    for (const name of [
      'loadingStart',
      'loadingStop',
      'gameplayStart',
      'gameplayStop',
      'happytime',
    ])
      game[name] = () => events.push(name)
    window.CrazyGames = {
      SDK: {
        async init() {
          events.push('init')
        },
        environment: 'local',
        game,
        data: sessionStorage,
        ad: {
          requestAd(type, callbacks) {
            events.push(type)
            window.ad = callbacks
          },
        },
      },
    }
    const connect = AudioNode.prototype.connect
    window.buses = []
    AudioNode.prototype.connect = function (...args) {
      if (this instanceof GainNode && args[0] instanceof DynamicsCompressorNode)
        window.buses.push(this)
      return connect.apply(this, args)
    }
  }, seed)
}
export const act = (page, id) =>
  page
    .locator('[data-act="' + id + '"]:visible')
    .first()
    .click()
export const state = (page) => page.evaluate(() => JSON.parse(window.render_game_to_text()))
export const advance = (page, ms) => page.evaluate((ms) => window.advanceTime(ms), ms)
