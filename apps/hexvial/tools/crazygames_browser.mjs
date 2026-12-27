import {createServer} from 'node:http'
import {readFileSync,mkdirSync,mkdtempSync,rmSync} from 'node:fs'
import {resolve,extname,sep} from 'node:path'
import {dependency,sdkUrl} from './crazygames_common.mjs'

export const shots='qa/crazygames-shots'
export async function withBrowser(run) {
  mkdirSync(shots,{recursive:true})
  mkdirSync('dist',{recursive:true})
  const tmp=mkdtempSync(resolve('dist/.cg-'))
  process.env.TMPDIR=tmp
  const {chromium}=dependency('playwright-core')
  const server=createServer((req,res)=>{
    const {pathname}=new URL(req.url,'http://localhost')
    const file=resolve('dist','.'+pathname+(pathname.endsWith('/')?'index.html':''))
    try {
      if(!file.startsWith(resolve('dist')+sep)) throw Error()
      const data=readFileSync(file)
      res.setHeader('Content-Type',({'.js':'text/javascript','.css':'text/css','.html':'text/html','.webp':'image/webp'})[extname(file)]||'application/octet-stream')
      res.end(data)
    } catch {res.writeHead(404);res.end()}
  })
  let browser
  try {
    await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve))
    browser=await chromium.launch({executablePath:process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true})
    await run(browser,'http://127.0.0.1:'+server.address().port,tmp)
  } finally {
    await browser?.close()
    server.close()
    rmSync(tmp,{recursive:true,force:true})
  }
}

function mockSDK({muted,seed,hz}) {
  const log=[],storage=new Map()
  const qa=window.qa={log,ads:[],storage}
  if(hz) {
    let queue=[],now=1000
    window.requestAnimationFrame=fn=>queue.push(fn)
    performance.now=()=>now
    qa.nextFrame=()=>{
      const callbacks=queue
      queue=[]
      now+=1000/hz
      for(const fn of callbacks) fn(now)
    }
  }
  const game={settings:{muteAudio:muted},addSettingsChangeListener(fn){qa.settings=fn}}
  for(const event of ['loadingStart','loadingStop','gameplayStart','gameplayStop','happytime'])
    game[event]=()=>log.push(event)
  window.CrazyGames={SDK:{init:async()=>{log.push('init')},game,
    data:{getItem(k){log.push('data.getItem');return storage.get(k)??null},
      setItem(k,v){log.push('data.setItem');storage.set(k,v);qa.profile=JSON.parse(v)}},
    ad:{requestAd(type,callbacks){qa.ads.push(type);qa.ad=callbacks}}
  }}
  // Supply a reproducible deal through the same entropy input as an ordinary new run.
  if(seed) {
    const random=crypto.getRandomValues.bind(crypto)
    crypto.getRandomValues=a=>a instanceof Uint32Array && a.length===1?a.fill(seed):random(a)
  }
  window.AudioContext=class extends AudioContext {
    constructor(...args){super(...args);qa.audio=this;qa.buses=[]}
    createGain(){const g=super.createGain();if(qa.buses.length<2)qa.buses.push(g);return g}
  }
}
export async function openGame(browser,url,width,height,options={}) {
  const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:options.scale||1,
    hasTouch:width<height,locale:'zh-CN',serviceWorkers:'block'})
  page.setDefaultTimeout(8500)
  const errors=[]
  page.on('pageerror',e=>errors.push('pageerror: '+e.stack))
  page.on('console',msg=>{if(msg.type()==='error')errors.push('console.error: '+msg.text())})
  page.on('response',r=>{if(r.status()>=400)errors.push(r.status()+' '+r.url())})
  page.on('requestfailed',r=>errors.push('failed: '+r.url()))
  await page.route('**/*',route=>{
    const request=route.request().url()
    if(request===sdkUrl)return route.fulfill({contentType:'text/javascript',body:''})
    if(new URL(request).origin!==new URL(url).origin)return route.abort()
    if(options.localOrigin) return route.fulfill({path:resolve(options.localOrigin,'.'+new URL(request).pathname)})
    return route.continue()
  })
  await page.addInitScript(mockSDK,options)
  await page.goto(url)
  try {
    await page.waitForSelector(options.blocked?'body:has-text("Available only on CrazyGames")':'html[data-ready] main.title')
    await page.evaluate(()=>document.fonts.ready)
  } catch(e) {throw Error(errors.join('\n')||e.message)}
  const button=k=>page.locator('[data-do="'+k+'"]')
  async function click(k,delay=135) {
    await page.waitForTimeout(delay)
    const b=button(k)
    if(width<height) await b.tap()
    else await b.click()
  }
  return {page,button,click,errors}
}
