import {launch,serve,controls,qa,sharp,readSave,playToResult,standalone,fingerprint} from './browser_233.mjs'
import {execFileSync,spawnSync} from 'node:child_process'
import fs from 'node:fs'
import assert from 'node:assert/strict'
const out='dist/p233-media/'
fs.mkdirSync(out,{recursive:true})
const shareOnly=process.argv.includes('--share-only')
const server=shareOnly?null:await serve(),browser=await launch()
const ff=shareOnly?null:process.env.FFMPEG||execFileSync('python3',['-c','import imageio_ffmpeg;print(imageio_ffmpeg.get_ffmpeg_exe())'],{encoding:'utf8'}).trim()
const encode=(...args)=>execFileSync(ff,['-hide_banner','-loglevel','error','-y',...args],{stdio:'inherit'})
const errors=[]
const report={...fingerprint(),files:{},errors}
const jpeg=(page,file)=>page.screenshot({path:out+file+'.jpg',type:'jpeg',quality:95})
const art=id=>'data:image/png;base64,'+fs.readFileSync('assets/hd/'+id+'.png','base64')
async function shareCard(){
  const viewport={width:1000,height:800}
  const page=await browser.newPage({viewport,deviceScaleFactor:2})
  try{
    await page.setContent(`<!doctype html><html lang="zh-Hans"><meta charset="utf-8"><style>
      body{margin:0;background:#071719 url(${art('hall')}) left center/auto 100vh;color:#ffe5ae}
      body:before{content:"";position:fixed;inset:0;background:linear-gradient(90deg,#05131a60,#06161ce8 43%,#061018 64%),
        linear-gradient(#180b170d,#06181cee 30%,#091219bd 70%,#1708076e)}
      img{position:fixed;width:550px;right:0;top:-141px;mask-image:linear-gradient(90deg,transparent,#000 20%)}
      main{position:fixed;left:48px;top:0;width:450px;height:100%;display:grid;place-content:center;
        text-align:center;white-space:nowrap;font-family:"Songti SC","STSong",serif;filter:drop-shadow(0 6px 10px #160609)}
      h1{margin:12px 0 28px;font:900 100px/1.27 "Songti SC","STSong",serif}
      span{display:block;background:linear-gradient(#fffbd3 15%,#ffd883 42%,#ec9b3f 65%,#ffe799 87%);
        background-clip:text;color:transparent;-webkit-text-stroke:1.6px #ffdf90;
        filter:drop-shadow(0 3px #914812) drop-shadow(0 5px #381508)}
      span+span{font-size:154px;line-height:1.12;letter-spacing:14px;text-indent:14px}
      footer{font-size:41px;line-height:1.55;font-weight:900;color:#fff1ca;text-indent:14px;
        -webkit-text-stroke:.45px #fff1ca;text-shadow:0 2px 4px #14090a}
      svg{margin:auto;display:block;filter:drop-shadow(0 0 6px #f6924866)}
      aside{position:fixed;inset:23px;border:1px solid #f5c57b9c;outline:4px solid #180b072e}
    </style><img src="${art('title')}"><main>
    <svg viewBox="0 0 360 56" width="360" fill="#ffda8b">
      <path d="M18 28L140 27V29Z M342 28L220 27V29Z M148 28l6-6 6 6-6 6Z M200 28l6-6 6 6-6 6Z"/>
      <path d="M180 3Q182 26 196 28Q182 30 180 53Q178 30 164 28Q178 26 180 3"/>
    </svg><h1><span>魔药酒馆</span><span>对决</span></h1><footer>这瓶甘露，你敢喝吗？</footer></main><aside></aside></html>`)
    await page.evaluate(async()=>{await document.fonts.ready;await document.images[0].decode()})
    const lines=await page.locator('span,footer').evaluateAll(els=>els.map(el=>{
      const r=document.createRange()
      r.selectNodeContents(el)
      const {left,top,right,bottom}=r.getBoundingClientRect()
      return {text:el.textContent,left,top,right,bottom}
    }))
    assert.deepEqual(lines.map(l=>l.text),['魔药酒馆','对决','这瓶甘露，你敢喝吗？'])
    assert(lines.every(l=>l.left>=50 && l.right<=500 && l.top>=50 && l.bottom<=750))
    const jpg=await sharp(await page.screenshot()).resize(1000,800).jpeg({quality:95,chromaSubsampling:'4:4:4'}).toBuffer()
    const {width,height,format}=await sharp(jpg).metadata()
    assert.deepEqual([width,height,format],[1000,800,'jpeg'])
    assert(jpg.length<1000000)
    fs.writeFileSync(out+'share-card.jpg',jpg)
    report.files['share-card.jpg']={width,height,format,size:jpg.length,lines}
  }finally{await page.close()}
}
async function cover(){
  await sharp('assets/hd/icon-1024.png').resize(512,512).png({compressionLevel:9}).toFile(out+'icon.png')
  const page=await browser.newPage({viewport:{width:1920,height:1080}})
  await page.setContent(`<!doctype html><html lang="zh-Hans"><meta charset="UTF-8"><style>
    body{margin:0;color:#ffd991;background:#101312 url(${art('hall')}) center/cover}
    section,main,aside{position:fixed;inset:0}
    aside{background:linear-gradient(90deg,#070e13c9,#0a1419bf 35%,#080f1800 80%),linear-gradient(#090e17a1,transparent 40%,#10071691)}
    section{left:41%;background:url(${art('title')}) center 46%/cover;-webkit-mask-image:linear-gradient(90deg,transparent,black 29%)}
    main{width:990px;display:grid;place-content:center;text-align:center;filter:drop-shadow(0 6px 16px #120708)}
    h1{font:900 168px/1.26 "Songti SC","STSong",serif;margin:24px 0 52px;letter-spacing:8px;
      color:transparent;background:linear-gradient(#fff7c2 14%,#f2b151 47%,#fff7cc 56%,#e69740 94%);background-clip:text;-webkit-background-clip:text;
      -webkit-text-stroke:3px #ffdd88;filter:drop-shadow(0 5px #853d12) drop-shadow(0 8px #371811)}
    h1 strong{font-size:214px;letter-spacing:32px;padding-left:30px;line-height:1.04}
    header,footer{font:700 42px "Songti SC",serif;letter-spacing:11px;display:flex;align-items:center;justify-content:center}
    header:before,header:after{content:"";height:2px;width:138px;background:linear-gradient(90deg,transparent,#efbe67);margin:20px}
    header:after{transform:scaleX(-1)}
    footer{font-size:39px;color:#fff1c6;letter-spacing:6px}
    div{position:fixed;inset:26px;border:2px solid #ffdc8c88;box-shadow:0 0 0 6px #190b043d}
    </style><aside></aside><section></section><main><header>✦　暗夜开局　✦</header><h1>魔药酒馆<br><strong>对决</strong></h1><footer>这瓶甘露，你敢喝吗？</footer></main><div></div></html>`)
  await page.evaluate(()=>document.fonts.ready)
  await jpeg(page,'cover2')
  await page.close()
}
async function capture(){
  const viewport={width:720,height:1280}
  const context=await browser.newContext({viewport,hasTouch:true,isMobile:true,recordVideo:{dir:qa+'takes',size:viewport}})
  const page=await context.newPage()
  page.on('pageerror',e=>errors.push(e.message)).on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  page.on('requestfailed',r=>errors.push(r.url())).on('response',r=>{if(r.status()>=400)errors.push(r.status())})
  await standalone(page)
  await page.goto(server.url)
  const {tap,step,wait}=controls(page)
  const hold=ms=>page.waitForTimeout(ms) // dwell for the recorded shot
  const snap=async n=>{
    assert.equal(await page.isVisible('#errorCard'),false)
    assert.equal(await page.locator('html').getAttribute('lang'),'zh-Hans')
    await jpeg(page,'snap-'+n)
  }
  await page.waitForFunction(()=>window.ready)
  await hold(350)
  await snap(1)
  await hold(1000)
  await tap('play');await hold(500);await tap('seal2');await hold(450);await tap('sealPact')
  await step(1);await hold(650);await snap(2);await hold(900)
  await tap('mixNow');await step(2);await hold(550)
  await tap('item0');await wait('.notice .spot');await hold(720)
  await tap('use');await step(3);await hold(1050);await tap('drink')
  await step(4);await hold(550);await tap('item0');await hold(760);await tap('use')
  await step(5);await hold(950);await tap('force')
  await page.waitForFunction(()=>JSON.parse(localStorage.getItem('hexvial.233.ad.v1')).done)
  await wait('main[data-step="0"] [data-do="force"]:enabled')
  await tap('item1');await wait('[data-do="use"]:enabled')
  await hold(400)
  await snap(3)
  await tap('use')
  await playToResult(page,{tap,wait})
  report.result=(await readSave(page)).run.phase
  if(report.result==='RELIC_PICK'){
    await tap('pick1')
    await hold(450)
    await snap(4)
    await tap('share')
    await wait('.panel canvas')
    await hold(400)
    await snap(5)
  }else{
    await tap('home');await tap('day');await snap(4);await tap('close')
    await tap('share');await snap(5)
  }
  assert.deepEqual(errors,[])
  const video=page.video()
  await context.close()
  const file=await video.path()
  const metadata=spawnSync(ff,['-i',file],{encoding:'utf8'}).stderr
  const [,m,s]=metadata.match(/Duration: 00:(\d+):([\d.]+)/)
  assert(+m*60+Number(s)>18.3)
  encode('-ss','0.32','-i',file,'-vf','fps=25,setpts=PTS-STARTPTS','-frames:v','450','-an','-c:v','libx264','-pix_fmt','yuv420p','-crf','17','-preset','medium','-movflags','+faststart',out+'video.mp4')
  encode('-ss','0.4','-i',out+'video.mp4','-frames:v','1','-q:v','2',out+'video-cover.jpg')
  encode('-i',out+'video.mp4','-vf','fps=1,scale=180:320,tile=6x3','-frames:v','1',qa+'video-check.jpg')
}
async function storeMedia(){
  await cover()
  await capture()
  for(const name of ['icon.png','cover2.jpg','video-cover.jpg',...[1,2,3,4,5].map(i=>'snap-'+i+'.jpg')]){
    const {width,height,format}=await sharp(out+name).metadata()
    const size=fs.statSync(out+name).size
    const icon=name==='icon.png'
    assert.deepEqual([width,height,format],icon?[512,512,'png']:name==='cover2.jpg'?[1920,1080,'jpeg']:[720,1280,'jpeg'])
    assert(size<(icon?1:2)*1000000)
    report.files[name]={width,height,format,size}
  }
  const mp4=fs.readFileSync(out+'video.mp4')
  assert(mp4.indexOf('moov')>0 && mp4.indexOf('moov')<mp4.indexOf('mdat'))
  const probe=spawnSync(ff,['-i',out+'video.mp4'],{encoding:'utf8'}).stderr
  assert.match(probe,/Video: h264.*yuv420p.*720x1280/)
  const seconds=Number(probe.match(/Duration: 00:00:([\d.]+)/)[1])
  assert(seconds>=16 && seconds<=20)
  encode('-xerror','-i',out+'video.mp4','-f','null','-')
  report.files['video.mp4']={size:mp4.length,faststart:true,metadata:probe.split('\n').filter(l=>/Duration:|Video:/.test(l))}
}
try{
  await shareCard()
  if(!shareOnly) await storeMedia()
  fs.mkdirSync(qa,{recursive:true})
  fs.writeFileSync(qa+(shareOnly?'share-card.json':'media.json'),JSON.stringify(report,null,2))
  console.log(report)
}finally{await browser.close();server?.close()}
