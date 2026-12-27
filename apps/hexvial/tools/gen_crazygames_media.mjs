import assert from 'node:assert/strict'
import {execFileSync,spawnSync} from 'node:child_process'
import {homedir} from 'node:os'
import {resolve,join} from 'node:path'
import {existsSync,mkdirSync,readFileSync,writeFileSync,rmSync,statSync} from 'node:fs'
import {withBrowser,openGame,shots} from './crazygames_browser.mjs'

const media='dist/crazygames-media'
const report=media+'/media-report.json'
const ffmpeg=process.env.FFMPEG || join(homedir(),'Library/Python/3.9/lib/python/site-packages/imageio_ffmpeg/binaries/ffmpeg-macos-aarch64-v7.1')
const probe=process.env.FFPROBE || 'ffprobe'
const transcode=(...args)=>execFileSync(ffmpeg,['-loglevel','error','-y',...args],{stdio:'inherit'})
const files=[]
mkdirSync(media,{recursive:true})
rmSync(report,{force:true})
function png(file,width,height) {
  const bytes=readFileSync(file)
  assert.equal(bytes.toString('ascii',1,4),'PNG')
  assert.equal(bytes.readUInt32BE(16),width)
  assert.equal(bytes.readUInt32BE(20),height)
  return {file,width,height,bytes:bytes.length}
}

// Compose at output resolution from the original HD layers and the game's vector wordmark.
async function covers(browser) {
  const svg=name=>readFileSync('assets/'+name+'.svg','utf8')
  const logo=svg('logo').replace(/<text[\s\S]*?<\/text>/g,'').replace(/<path d="M61 145[^>]*>/,'')
  assert(!logo.includes('<text'))
  const sources={}
  for(const name of ['title','hall','vials','icon-1024','boss0'])
    sources[name]='data:image/png;base64,'+readFileSync('assets/hd/'+name+'.png').toString('base64')
  for (const [name,width,height] of [['landscape',1920,1080],['portrait',800,1200],['square',800,800]]) {
    const page=await browser.newPage({viewport:{width,height}})
    await page.setContent(`<style>
    *{box-sizing:border-box}body{margin:0;background:#031917;overflow:hidden}
    img,section,main{position:absolute}img{width:100%;height:100%;object-fit:cover}
    .hall{filter:brightness(.7)}
    .hero{width:55%;right:0;object-position:center 55%;mask-image:linear-gradient(90deg,transparent,black 22%)}
    main{inset:0;background:radial-gradient(ellipse at 24% 36%,#021b22eb,transparent 47%),linear-gradient(0deg,#13041277,transparent 14%)}
    .logo{width:49%;left:3%;top:9%;filter:drop-shadow(0 10px 6px #170605) drop-shadow(0 0 28px #fdad403d)}
    .logo svg{width:100%;height:auto}
    .bottle{width:11%;aspect-ratio:2/3;bottom:11%;background-size:304% 100%;filter:drop-shadow(0 0 28px #ab36ffa8) drop-shadow(0 18px 12px #090109)}
    .boss{width:28%;height:auto;bottom:-4%;left:-1%;mask-image:radial-gradient(ellipse,black 47%,transparent 72%)}
    .violet{left:21%;transform:rotate(-14deg)}
    .amber{left:40%;background-position:center;transform:rotate(14deg);filter:drop-shadow(0 0 32px #ffaf21ab) drop-shadow(0 18px 12px #090109)}
    .moon{width:17%;height:auto;left:27.5%;bottom:6%;mask-image:radial-gradient(ellipse,black 50%,transparent 71%)}
    @media(max-aspect-ratio:1/1){
      .hero{width:100%;object-position:center 47%;mask-image:none}
      .logo{width:86%;left:7%;top:2%}
      main{background:linear-gradient(#00101be0,transparent 32%,transparent 94%,#10071799)}
      .bottle,.moon,.boss{display:none}
    }
    @media(aspect-ratio:1/1){
      .hero{width:76%;right:12%;object-position:center 44%;mask-image:linear-gradient(90deg,transparent,black 12% 88%,transparent)}
      .logo{width:61%;left:19.5%;top:2%}
      main{background:linear-gradient(#00101bea,transparent 33%,transparent 90%,#10071799)}
    }
  </style>
  ${svg('library')}<img class="hall"><img class="hero"><main></main><img class="boss">
  <section class="bottle violet"></section><section class="bottle amber"></section>
  <img class="moon"><section class="logo">${logo}</section>`)
  await page.evaluate(async src=>{
    for(const [selector,key] of [['.hero','title'],['.hall','hall'],['.moon','icon-1024'],['.boss','boss0']])
      document.querySelector(selector).src=src[key]
    const image=new Image()
    image.src=src.vials
    await Promise.all([...document.images,image].map(img=>img.decode()))
    for(const n of document.querySelectorAll('.bottle'))n.style.backgroundImage='url('+src.vials+')'
  },sources)
    const file=media+'/cover-'+name+'-'+width+'x'+height+'.png'
    await page.screenshot({path:file})
    files.push({...png(file,width,height),title:'HEXVIAL'})
    await page.close()
  }
}

async function record(browser,url,tmp,name,width,height,scale) {
  const {page,click,errors}=await openGame(browser,url+'/crazygames-qa/?useLocalSdk=true&muteAudio=true',
    width/scale,height/scale,{muted:true,scale,seed:7})
  await click('play')
  await click('skipPact')
  await page.waitForSelector('[data-do="mixNow"]')
  await page.waitForTimeout(400)
  const cdp=await page.context().newCDPSession(page)
  const dir=resolve(tmp,name)
  mkdirSync(dir)
  const frames=[],actions=[]
  cdp.on('Page.screencastFrame',({data,sessionId,metadata})=>{
    cdp.send('Page.screencastFrameAck',{sessionId}).catch(()=>{})
    const file=frames.length+'.jpg'
    writeFileSync(join(dir,file),Buffer.from(data,'base64'))
    frames.push({file,time:metadata.timestamp})
  })
  await cdp.send('Page.startScreencast',{format:'jpeg',quality:96,everyNthFrame:1,maxWidth:width,maxHeight:height})
  const start=performance.now()
  const elapsed=()=>Math.round(performance.now()-start)
  async function at(ms,key) {
    await click(key,Math.max(115,ms-elapsed()))
    actions.push({ms:elapsed(),key})
  }
  try {
    await at(850,'mixNow')
    await at(1950,'item0')
    await at(2830,'use')
    await page.waitForSelector('.bottle.elixir.next')
    await at(3950,'drink')
    await page.waitForSelector('.stamp.gold')
    await at(5770,'item0')
    await at(6520,'use')
    await at(7450,'force')
    await page.waitForSelector('.stamp.critical')
    actions.push({ms:elapsed(),event:'critical hex'})
    await at(12550,'drink')
    await page.waitForSelector('main[data-phase="REVEAL_RACK"]')
    await page.waitForSelector('.stamp',{state:'detached'})
    await at(14650,'skip')
    await at(15500,'force')
    await page.waitForSelector('.stamp.blast')
    await page.waitForTimeout(Math.max(450,17100-elapsed()))
    assert.deepEqual(errors,[])
  } finally {
    await cdp.send('Page.stopScreencast')
    await page.close()
  }
  console.log(name,frames.length,actions)
  const duration=frames.at(-1).time-frames[0].time
  assert(duration>=14 && frames.length>140,'capture too short')
  // Preserve actual frame timestamps even if the compositor skipped a refresh.
  const manifest=frames.slice(0,-1).map(({file,time},i)=>
    'file '+file+'\noption framerate 1000\nduration '+(frames[i+1].time-time).toFixed(6)).join('\n')
  writeFileSync(join(dir,'live.ffconcat'),manifest+'\nfile '+frames.at(-1).file+'\noption framerate 1000\n')
  const file=media+'/preview-'+name+'-'+width+'x'+height+'.mp4'
  transcode('-f','concat','-safe','0','-i',join(dir,'live.ffconcat'),'-t','17','-vf','fps=30,scale=in_range=full:out_range=tv,format=yuv420p','-color_range','tv',
    '-an','-c:v','libx264','-preset','fast','-crf','17','-pix_fmt','yuv420p','-movflags','+faststart',file)
  const info=inspect(file)
  assert.deepEqual([info.width,info.height],[width,height])
  assert(info.duration>=14 && info.duration<=18 && info.bytes<50000000)
  assert.equal(info.audioStreams,0)
  const frame=shots+'/video-'+name+'-frame.png'
  transcode('-ss',String(info.duration/2),'-i',file,'-frames:v','1',frame)
  png(frame,width,height)
  files.push({file,...info,frame,actions,capturedFrames:frames.length})
}
function inspect(file) {
  const bytes=statSync(file).size
  const binary=readFileSync(file)
  assert(binary.indexOf('moov')>0 && binary.indexOf('moov')<binary.indexOf('mdat'))
  try {
    const {streams,format}=JSON.parse(execFileSync(probe,['-v','error','-show_streams','-show_format','-of','json',file]))
    const video=streams.find(s=>s.codec_type==='video')
    assert.equal(video.codec_name,'h264')
    assert.equal(video.pix_fmt,'yuv420p')
    return {probe:'ffprobe',width:video.width,height:video.height,duration:Number(format.duration),bytes,
      audioStreams:streams.filter(s=>s.codec_type==='audio').length}
  } catch(e) {
    if(e.code!=='ENOENT')throw e
    // Without ffprobe, verify the actual track table and dimensions with FFmpeg.
    const {stderr}=spawnSync(ffmpeg,['-hide_banner','-i',file],{encoding:'utf8'})
    const [,w,h]=stderr.match(/Video: h264[^\n]+yuv420p[^\n]*?, (\d+)x(\d+)/)
    return {probe:'ffmpeg',width:+w,height:+h,duration:+stderr.match(/Duration: 00:00:([\d.]+)/)[1],bytes,
      audioStreams:(stderr.match(/Stream #.*Audio:/g)||[]).length}
  }
}
// Use a native-size headless surface so the macOS toolbar cannot trim the screencast.
const shell=join(homedir(),'Library/Caches/ms-playwright/chromium_headless_shell-1194/chrome-mac/headless_shell')
if (!process.env.CHROME && existsSync(shell)) process.env.CHROME=shell
await withBrowser(async(browser,url,tmp)=>{
  await covers(browser)
  await record(browser,url,tmp,'landscape',1920,1080,1)
  await record(browser,url,tmp,'portrait',1080,1620,1)
})
writeFileSync(report,JSON.stringify({source:'dist/crazygames-qa',files},null,2)+'\n')
console.log('PASS',report)
