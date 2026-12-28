import assert from 'node:assert/strict'
import {createServer} from 'node:http'
import {execFileSync} from 'node:child_process'
import {mkdirSync,mkdtempSync,readFileSync,rmSync,readdirSync} from 'node:fs'
import {extname,resolve} from 'node:path'
import {createHash} from 'node:crypto'
import {dependency,sdkUrl,zip,configName} from './playgama_common.mjs'

export const shots = 'qa/playgama-shots'
export const sha256 = path => createHash('sha256').update(readFileSync(path)).digest('hex')
export const sdkPath = process.env.PLAYGAMA_BRIDGE_JS

export async function withGame(run) {
  const tmp = mkdtempSync(resolve('dist/.pg-'))
  const dir = resolve(tmp,'game')
  const old = process.env.TMPDIR
  process.env.TMPDIR = tmp
  let browser,server
  try {
    execFileSync('python3',['-m','zipfile','-e',zip,dir])
    const files = readdirSync(dir,{recursive:true})
    assert(files.includes('index.html') && files.includes(configName))
    const art = files.filter(name=>name.endsWith('.webp'))
    assert.equal(art.length,10)
    const types = {'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.webp':'image/webp'}
    server = createServer((req,res)=>{
      const name = new URL(req.url,'http://localhost').pathname.slice(1) || 'index.html'
      if (!files.includes(name) || !types[extname(name)]) return res.writeHead(404).end()
      res.setHeader('Content-Type',types[extname(name)])
      res.end(readFileSync(resolve(dir,name)))
    })
    await new Promise((ok,fail)=>server.once('error',fail).listen(0,'127.0.0.1',ok))
    browser = await dependency('playwright-core').chromium.launch({
      executablePath:process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true})
    await run({browser,art,url:'http://127.0.0.1:'+server.address().port})
  } finally {
    await browser?.close()
    server?.close()
    if (old) process.env.TMPDIR=old
    else delete process.env.TMPDIR
    rmSync(tmp,{recursive:true,force:true})
  }
}

// Only the mock replaces the host and supplies a repeatable deal. Storage lives
// in the test process across navigations, independent of browser storage APIs.
function mockBridge({language,seed,rewarded,audio,initial}) {
  const listeners = {}, log = [], buses = []
  const on = (key,fn)=>{ (listeners[key] ||= []).push(fn) }
  const qa = window.qa = {log,buses,initial,emit:(key,value)=>{
    for (const fn of listeners[key+'_state_changed'] || []) fn(value)
  }}
  const sdk = window.bridge = {
    version:'2.5.3',
    initialize:async()=>log.push(['initialize',sdk.engine,sdk.gameVersion]),
    setGameLoadingProgress:n=>log.push(['progress',n]),
    storage:{
      async get(keys,parse) {
        log.push(['get',keys,parse])
        return keys.map(k=>initial[k]??null)
      },
      async set(...args) {
        if(args.length!==2 || typeof args[0]!=='string') throw Error('storage.set signature')
        const [key,value]=args
        initial[key]=value
        log.push(['set',key])
        await window.persist(key,value)
      },
      flush:async()=>log.push(['flush'])
    },
    platform:{language,isAudioEnabled:audio,isPaused:false,on,sendMessage:async(...args)=>log.push(args)},
    advertisement:{isRewardedSupported:rewarded,isInterstitialSupported:true,on,
      showInterstitial:id=>log.push(['showInterstitial',id]),showRewarded:id=>log.push(['showRewarded',id])}
  }
  const random=crypto.getRandomValues.bind(crypto)
  crypto.getRandomValues=a=>a instanceof Uint32Array && a.length===1 ? a.fill(seed) : random(a)
  window.AudioContext=class extends AudioContext {
    constructor(...args){super(...args);qa.audio=this}
    createGain(){const g=super.createGain();if(buses.length<2)buses.push(g);return g}
  }
}

export async function openGame({browser,url,art},width,height,options={}) {
  const {real=false,touch=false,language='en',seed=7,rewarded=true,audio=true}=options
  if(real) assert(sdkPath,'Set PLAYGAMA_BRIDGE_JS to the Bridge JS file')
  const page=await browser.newPage({viewport:{width,height},isMobile:touch,hasTouch:touch,
    locale:'en-US',deviceScaleFactor:1,serviceWorkers:'block'})
  page.setDefaultTimeout(10000)
  const errors=[],config=[],storage={},requests=[],steps=[]
  page.on('pageerror',e=>errors.push('pageerror '+e.stack))
  page.on('console',m=>{if(m.type()==='error') errors.push('console.error '+m.text())})
  page.on('requestfailed',r=>errors.push('failed '+r.url()+' '+r.failure()?.errorText))
  page.on('response',r=>{
    if(r.status()>=400) errors.push(r.status()+' '+r.url())
    if(r.url()===url+'/'+configName) config.push(r.status())
  })
  if(!real) await page.exposeFunction('persist',(key,value)=>{storage[key]=value})
  else await page.addInitScript(()=>{
    window.overlayEvents=[]
    new MutationObserver(records=>{
      for(const r of records) for(const n of r.addedNodes)
        if(n.id==='loading-overlay') window.overlayEvents.push('shown')
      if(window.overlayEvents.at(-1)==='shown' && !document.getElementById('loading-overlay'))
        window.overlayEvents.push('removed')
    }).observe(document,{childList:true,subtree:true})
  })
  await page.route('**/*',route=>{
    const address=route.request().url()
    if(address===sdkUrl) {
      requests.push(address)
      return route.fulfill({contentType:'text/javascript',...(real ? {path:sdkPath} :
        {body:'('+mockBridge.toString()+')('+JSON.stringify({language,seed,rewarded,audio,initial:storage})+')'})})
    }
    if(new URL(address).origin!==url) return route.abort()
    return route.continue()
  })
  const wait = selector=>page.waitForSelector(selector)
  const button = k=>page.locator('[data-do="'+k+'"]')
  async function click(k) {
    await page.waitForTimeout(125)
    if (touch) await button(k).tap()
    else await button(k).click()
  }
  async function boot(reload=false) {
    if(reload) await page.reload()
    else await page.goto(url)
    await wait('html[data-ready="hexvial-ready"] main.title')
    await page.locator('#loading-overlay').waitFor({state:'hidden'})
    await page.evaluate(()=>document.fonts.ready)
    await page.evaluate(files=>Promise.all(files.map(src=>Object.assign(new Image(),{src}).decode())),art)
    assert.deepEqual(errors,[])
  }
  try {await boot()} catch(e) {
    console.error(errors,await page.evaluate(()=>[window.bridge?.version,document.body?.innerText,window.overlayEvents]))
    throw e
  }
  return {page,wait,click,button,errors,config,requests,steps,storage,real,rewarded,boot,
    size:width+'x'+height,touch,profile:()=>JSON.parse(storage['hexvial.v1']),
    log:()=>page.evaluate(()=>qa.log),
    emit:(key,value)=>page.evaluate(([key,value])=>qa.emit(key,value),[key,value])}
}
