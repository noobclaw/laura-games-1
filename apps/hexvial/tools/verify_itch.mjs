import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import {mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync} from 'node:fs'
import {createServer} from 'node:http'
import {createRequire} from 'node:module'
import {extname, resolve} from 'node:path'
import {fileURLToPath} from 'node:url'

process.chdir(fileURLToPath(new URL('../', import.meta.url)))
const local = createRequire(import.meta.url)
const shared = createRequire(resolve('../../../laura-games-1/apps/reellegion/package.json'))
let playwright
try { playwright = local.resolve('playwright-core') }
catch (error) {
  if (error.code !== 'MODULE_NOT_FOUND') throw error
  playwright = shared.resolve('playwright-core')
}
const {chromium} = local(playwright)
const python = process.env.PYTHON || 'python3'
const chrome = process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
const out = 'dist/itch', evidence = out + '/qa-evidence'
const archive = out + '/hexvial-itch-v' + local('../package.json').version + '.zip'
const store = 'https://apps.apple.com/app/id6849784490'
const privacy = 'https://256btc.com/privacy/'
const prod = '/html/9999999/', qa = '/html/9999998/'
const report = {started: new Date(), passed: false, archive, cases: []}
mkdirSync(evidence, {recursive:true})

// Use the standard ZIP reader for CRC validation and the same gate for all fixtures.
function zipGate(directory) {
  const script = String.raw`
import io, json, re, sys, zipfile
from pathlib import Path
from PIL import Image
path, dest = Path(sys.argv[1]), Path(sys.argv[2])
art = {'art/'+p.stem+'.webp' for p in Path('assets/hd').glob('*.png') if not p.name.startswith('icon')}
expected = art | {'index.html','game.js','style.css'}
banned = """TapTap|createRewardedVideoAd|getOnlineBattleManager|inAppPurchase|StoreKit|Restore Purchases|__hexvialStore|iap_|buyFull|restoreFull|render_game_to_text|fonts.googleapis|<textarea|<input|prompt(|adUnitId|.map|SharedArrayBuffer""".split('|')
def check(ok, reason):
    if not ok: raise ValueError(reason)

def gate(source):
    with zipfile.ZipFile(source) as z:
        names = z.namelist()
        check('index.html' in names, 'missing root index.html')
        check(len(names) <= 1000 and len(set(names)) == len(names), 'count or duplicates')
        check(all(n.isascii() and len(n)<=240 for n in names), 'invalid path')
        check(set(names)==expected, 'unexpected or missing entries')
        sizes = [f.file_size for f in z.infolist()]
        check(max(sizes)<=200_000_000 and sum(sizes)<=500_000_000, 'itch size limit')
        check(sum(sizes)<=15_000_000, 'project unpacked size limit')
        check(z.testzip() is None, 'CRC check failed')
        files = {n:z.read(n) for n in names}
        for n, data in files.items():
            lower = data.lower()
            for word in banned:
                check(word.lower().encode() not in lower, 'forbidden '+word+' in '+n)
            if n in art:
                with Image.open(io.BytesIO(data)) as im:
                    cap = 900 if n.startswith(('art/boss','art/portrait')) else 1600
                    check(im.format=='WEBP' and max(im.size)<=cap, 'bad WebP '+n)
                    im.load()
        html, css, js = [files[n].decode() for n in ('index.html','style.css','game.js')]
        for token in ('const IOS_FREE_TRIAL=false','const STEAM_DEMO=false','const QA_HOOK=false',
                      'const RATE_URL="'+sys.argv[3]+'"'):
            check(token in js, 'missing '+token)
        check('id="trophy" src="data:image/webp;base64,' in html, 'embedded trophy')
        urls = re.findall(r'''(?:src|href)\s*=\s*["']([^"']+)''',html,re.I)
        urls += re.findall(r'''url\(\s*["']?([^"')\s]+)''',css+'\n'+html,re.I)
        check(all(u.startswith(('#','data:')) or u in expected for u in urls), 'non-relative or missing asset')
        check('game.js' in urls and 'style.css' in urls, 'missing entry references')
        check("'art/'+id+'.webp'" in js, 'dynamic art path')
        stripped = js.replace(sys.argv[3],'').replace(sys.argv[4],'')
        check(not re.search(r"""["'\x60](?:/[a-zA-Z_.-]|//|https?://)""",stripped), 'absolute JS asset')
        return dict(files=len(names),uncompressed=sum(sizes),largest=max(sizes),crc='pass')

check(path.stat().st_size <= 8*1024**2, 'ZIP exceeds 8 MiB')
negative = []
with zipfile.ZipFile(path) as z:
    for mode, reason in [('missing','missing root index.html'),('hook','forbidden render_game_to_text in game.js'),
                         ('absolute','non-relative or missing asset')]:
        bad = io.BytesIO()
        with zipfile.ZipFile(bad,'w',zipfile.ZIP_DEFLATED) as other:
            for n in z.namelist():
                if mode=='missing' and n=='index.html': continue
                data = z.read(n)
                if mode=='hook' and n=='game.js': data += b'\nwindow.render_game_to_text=()=>{}'
                if mode=='absolute' and n=='index.html': data = data.replace(b'src="game.js"',b'src="/game.js"')
                other.writestr(n,data)
        try: gate(bad)
        except ValueError as exc:
            check(str(exc)==reason, 'unexpected rejection '+str(exc))
            negative.append(str(exc))
        else: raise RuntimeError('accepted invalid package '+mode)
    result = gate(path)
    z.extractall(dest)
print(json.dumps(dict(result,bytes=path.stat().st_size,rejected=negative)))
`
  const result = JSON.parse(execFileSync(python, ['-c',script,archive,directory,store,privacy]))
  result.sha256 = createHash('sha256').update(readFileSync(archive)).digest('hex')
  console.log('PASS ZIP', result)
  return result
}

function host(directory) {
  const mime = {'.html':'text/html','.js':'text/javascript','.css':'text/css','.webp':'image/webp'}
  return createServer((req,res) => {
    const url = req.url
    if (url === '/sandbox') {
      res.setHeader('Content-Type','text/html')
      return res.end('<link rel="icon" href="data:,"><iframe sandbox="allow-scripts" style="position:fixed;inset:0;border:0;width:100%;height:100%" src="'+prod+'index.html"></iframe>')
    }
    const prefix = url.startsWith(prod) ? prod : url.startsWith(qa) ? qa : ''
    const file = url.slice(prefix.length)
    if (prefix && /^(index\.html|style\.css|game\.js|art\/\w+\.webp)$/.test(file)) {
      try {
        const data = readFileSync((prefix===prod ? directory : out+'/qa')+'/'+file)
        res.setHeader('Content-Type',mime[extname(file)])
        res.setHeader('Cache-Control',file.endsWith('.webp') ? 'public, max-age=3600' : 'no-store')
        return res.end(data)
      } catch { /* Report missing files to the browser. */ }
    }
    res.writeHead(404).end()
  })
}

const screens = [
  ['desktop_1280',1280,720,false],
  ['laptop_1024',1024,600,false],
  ['mobile_390',390,844,true],
]
async function play(browser, origin, [id,width,height,touch], build) {
  const blocked = build==='sandbox', snapshot = build==='qa'
  const viewport = {width,height}
  const context = await browser.newContext({locale:'en-US',viewport,isMobile:touch,hasTouch:touch,deviceScaleFactor:1})
  const page = await context.newPage()
  page.setDefaultTimeout(12000)
  const errors = [], states = [], actions = [], shots = []
  const entry = {build,id,viewport,touch,errors,states,actions,shots}
  report.cases.push(entry)
  page.on('pageerror', e=>errors.push('pageerror '+e.message))
  page.on('console', m=>{ if(m.type()==='error') errors.push('console '+m.text()) })
  page.on('requestfailed', r=>errors.push('failed '+r.url()+' '+r.failure()?.errorText))
  page.on('response', r=>{ if(r.status()>=400) errors.push(r.status()+' '+r.url()) })
  const prefix = snapshot ? qa : prod
  page.on('request', r=>{
    if(!r.url().startsWith(origin+prefix) && r.url()!==origin+'/sandbox') errors.push('outside mount '+r.url())
  })
  try {
    await page.goto(origin+(blocked ? '/sandbox' : prefix+'index.html'))
    const game = blocked ? page.frames().find(f=>f.url()===origin+prod+'index.html') : page
    assert(game,'missing sandbox game frame')
    const wait = selector=>game.locator(selector).first().waitFor({state:'visible'})
    const button = key=>game.locator('[data-do="'+key+'"]')
    // Let a newly rendered rack finish fetching its images before navigating away.
    async function settleArt() {
      await game.waitForFunction(()=>Array.from(document.images).every(im=>im.complete && im.naturalWidth>0))
      await page.waitForLoadState('networkidle')
    }
    async function act(key) {
      await page.waitForTimeout(120) // game debounces consecutive inputs for 95 ms
      if(touch) await button(key).tap()
      else await button(key).click()
      actions.push(key)
    }
    async function phase(expected, props={}) {
      await wait('main[data-phase="'+expected+'"]')
      const state = snapshot ? await game.evaluate(()=>JSON.parse(window.render_game_to_text())) :
        await game.locator('main').evaluate(el=>({phase:el.dataset.phase,scene:el.className.split(' ')[0]}))
      states.push(state)
      assert.equal(state.phase,expected)
      if (snapshot) {
        for(const [k,v] of Object.entries({freeTrial:false,locked:false,entitled:true,...props})) assert.equal(state[k],v,k)
      }
    }
    async function shot(label) {
      if(build!=='production') return
      const file = id+'_'+label+'.png'
      await page.mouse.move(1,1)
      await page.screenshot({path:evidence+'/'+file})
      shots.push(file)
    }
    async function checkLink(container) {
      const link = game.locator(container+' a.ios-link')
      await link.waitFor()
      assert.equal(await link.getAttribute('href'),store)
      assert.equal(await link.getAttribute('target'),'_blank')
      assert.deepEqual((await link.getAttribute('rel')).split(/\s+/).sort(),['noopener','noreferrer'])
      assert.equal(await link.innerText(),'iOS App Store ↗')
      assert(await link.evaluate(a=>{
        const r=a.getBoundingClientRect()
        return r.top>=0 && r.bottom<=innerHeight && a.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))
      }))
    }
    await game.locator('html[data-ready="hexvial-ready"]').waitFor({state:'attached'})
    assert.equal(await game.evaluate(()=>typeof window.render_game_to_text),snapshot?'function':'undefined')
    await phase('TITLE',{scene:'title'})
    assert.equal(await button('play').innerText(),'PLAY')
    await wait('h1[aria-label="HexVial"]')
    await wait('[data-do=daily]:enabled')
    await wait('[data-do=endless]:enabled')
    assert.equal(await game.locator('.mode-lock').count(),0)
    if(blocked) {
      entry.storage = await game.evaluate(()=>{
        try { return localStorage.getItem('hexvial.v1') } catch(e) { return e.name }
      })
      assert.equal(entry.storage,'SecurityError')
      await act('play')
      await phase('PACT')
      await act('sealPact')
      await phase('REVEAL_RACK')
      await settleArt()
      return
    }
    await shot('title')
    await act('settings')
    await checkLink('.panel')
    assert.equal(await game.locator('.panel a:not(.ios-link)').getAttribute('href'),privacy)
    await wait('.panel a:not(.ios-link)')
    await shot('settings')
    if (snapshot && id==='desktop_1280') {
      entry.languages = []
      for (const index of [1,2,3,4,5,6,7,8,9,0]) {
        await act('language')
        await act('lang'+index)
        await act('settings')
        const label = game.locator('.panel a.ios-link')
        assert.equal(await label.getAttribute('href'),store)
        assert(await label.evaluate(a=>a.scrollWidth<=a.clientWidth && a.getBoundingClientRect().bottom<=innerHeight))
        entry.languages.push(await label.innerText())
      }
      assert.equal(new Set(entry.languages).size,10)
      await checkLink('.panel')
    }
    await act('share')
    await wait('.panel canvas')
    assert(await game.locator('.panel canvas').evaluate(c=>c.toDataURL().startsWith('data:image/png;base64,')))
    await act('close')
    await act('play')
    await phase('PACT',{scene:'contract'})
    await act('seal1')
    assert.equal(await button('seal1').getAttribute('aria-pressed'),'true')
    await shot('pact')
    await act('sealPact')
    await phase('REVEAL_RACK',{act:1,round:1,hp:4,rivalHp:3})
    assert.equal(await game.locator('.vials .bottle.hex').count(),2)
    assert.equal(await game.locator('.vials .bottle.elixir').count(),2)
    await shot('reveal')
    await act('mixNow')
    await phase('PLAYER_TURN',{act:1,round:1})
    await act('item0')
    await act('use')
    await wait('.vials .bottle.elixir')
    await act('drink')
    await phase('RESOLVING')
    await wait('main[data-step="4"] .spot[data-do=item0]')
    const saved = ()=>game.evaluate(()=>JSON.parse(localStorage.getItem('hexvial.v1')))
    const before = await saved()
    assert(before.signed && before.seal===1 && before.run.turns===1 && before.run.p[0].bag[0]==='CATALYST')
    await settleArt()
    await page.reload()
    assert.equal(await button('play').innerText(),'RESUME')
    await act('play')
    await phase('PLAYER_TURN',{act:1,round:1,hp:4,rivalHp:3})
    assert.deepEqual((await saved()).run,before.run)
    entry.persistence = 'resumed after drink'
    await act('item0')
    await act('use')
    await wait('.boost')
    await act('force')
    await phase('RIVAL_TURN',{act:1,rivalHp:1})
    await wait('.stamp.critical')
    assert.equal((await saved()).run.p[1].hp,1)
    await wait('main[data-step="0"] .drink:enabled')
    await act('drink')
    await phase('REVEAL_RACK',{round:2})
    await wait('main:not(.struck) .rack')
    await game.locator('.flight').waitFor({state:'detached'})
    await shot('gameplay')
    await act('skip')
    await phase('PLAYER_TURN',{round:2})
    await shot('turn')
    if(id==='desktop_1280' && !snapshot) {
      for(const mode of ['daily','endless']) {
        await settleArt()
        await page.reload()
        await act(mode)
        if(mode==='daily') await act('goDaily')
        await act('replaceRun')
        await phase('REVEAL_RACK')
        assert.equal((await saved()).run.mode,mode)
      }
      await act('skip')
      for(let turn=0; turn<5; turn++) {
        await wait('.game .force:enabled, .victory')
        if(await game.locator('.victory').count()) break
        await act('force')
      }
      await checkLink('.victory')
      if(await button('cash').count()) await act('cash')
      await phase('END')
      await checkLink('.victory')
      await shot('end')
    }
    await settleArt()
  } catch (error) {
    await page.screenshot({path:evidence+'/'+id+'_'+build+'_failure.png'}).catch(()=>{})
    throw error
  } finally {
    await context.close()
    assert.deepEqual(errors,[])
  }
}

async function verify() {
  writeFileSync(evidence+'/itch-verify-report.json', JSON.stringify(report)+'\n')
  const directory = mkdtempSync(out+'/verify-')
  const server = host(directory)
  let browser
  try {
    report.zip = zipGate(directory)
    execFileSync(python,['tools/build_platform.py','--target','itch','--qa'],{stdio:'inherit'})
    // A stale release must not borrow a passing run from unrelated QA sources.
    const qaJS = readFileSync(out+'/qa/game.js','utf8')
    const releaseJS = qaJS.replace('const QA_HOOK=true','const QA_HOOK=false')
      .replace(/^\/\/ QA snapshot\n[\s\S]*?^\/\/ End QA snapshot\n/m,'')
    assert(releaseJS===readFileSync(directory+'/game.js','utf8'),'QA and release JS differ beyond snapshot')
    for (const file of ['index.html','style.css']) {
      assert(readFileSync(out+'/qa/'+file).equals(readFileSync(directory+'/'+file)),file+' is stale')
    }
    await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve))
    const origin = 'http://127.0.0.1:'+server.address().port
    browser = await chromium.launch({executablePath:chrome,headless:true})
    report.chrome = browser.version()
    for(const build of ['production','qa','sandbox']) {
      for(const screen of screens) {
        console.log('Testing',build,screen[0])
        await play(browser,origin,screen,build)
      }
    }
    // Rasterize the project's own vector logo for the Pillow compositor.
    const logo = await browser.newPage({viewport:{width:358,height:165},deviceScaleFactor:3})
    await logo.setContent('<style>body{margin:0}</style>'+readFileSync('assets/library.svg','utf8')+
      readFileSync('assets/logo.svg','utf8'))
    await logo.screenshot({path:evidence+'/logo.png',omitBackground:true})
    const stats = String.raw`
import json, sys
from PIL import Image, ImageStat
result={}
for case in json.load(sys.stdin):
    for file in case['shots']:
        with Image.open(sys.argv[1]+'/'+file) as im:
            if im.size != (case['viewport']['width'],case['viewport']['height']): raise ValueError(file+' size')
            var=ImageStat.Stat(im.convert('L')).var[0]
            if var<100: raise ValueError(file+' blank')
            result[file]=round(var,2)
print(json.dumps(result))
`
    report.lumaVariance = JSON.parse(execFileSync(python,['-c',stats,evidence],{input:JSON.stringify(report.cases)}))
    assert.equal(report.cases.length,9)
    assert.equal(Object.keys(report.lumaVariance).length,19)
    report.passed = true
  } finally {
    await browser?.close()
    server.close()
    rmSync(directory,{recursive:true,force:true})
  }
}
try { await verify() }
catch(error) { report.error = String(error.stack); throw error }
finally {
  report.finished = new Date()
  writeFileSync(evidence+'/itch-verify-report.json',JSON.stringify(report,null,2)+'\n')
}
console.log('PASS',report.cases.length,'cases,',Object.keys(report.lumaVariance).length,'screenshots')
