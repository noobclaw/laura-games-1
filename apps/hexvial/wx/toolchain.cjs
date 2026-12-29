// Host-only dependencies. Normal installations use the local package resolver.
const fs = require('node:fs')
const path = require('node:path')
const home = require('node:os').homedir()
const cache = path.join(home,'.cache')
function dependency(name) {
  const roots = [__dirname, path.join(cache,'codex-runtimes/codex-primary-runtime/dependencies/node')]
  for (const dir of (fs.existsSync(cache)?fs.readdirSync(cache,{withFileTypes:true}):[]).filter(d=>d.name.startsWith('cocos-creator-'))) {
    roots.push(path.join(cache,dir.name,'editor/CocosCreator.app/Contents/Resources/resources/3d/engine/node_modules/terser'))
  }
  return require(require.resolve(name,{paths:roots}))
}
function browser() {
  const {chromium} = dependency('playwright')
  const cached=path.join(home,'Library/Caches/ms-playwright/chromium_headless_shell-1194/chrome-mac/headless_shell')
  return chromium.launch({headless:true, executablePath:process.env.CHROMIUM || (fs.existsSync(cached)?cached:undefined)})
}
module.exports={dependency,browser}
