// Only the host below touches the DOM. No game code instrumentation or test entry points.
import {readFileSync,writeFileSync,mkdirSync,readdirSync,mkdtempSync,rmSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import path from 'node:path'
import {execFileSync} from 'node:child_process'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {apply} from '../src/core/game.js'
import {checkIn,restore} from '../src/core/profile.js'
import {choose} from '../src/core/ai.js'
import {soundBank} from '../wx/wx-sdk/audio.js'
import chain from '../wx/toolchain.cjs'

const root=fileURLToPath(new URL('../',import.meta.url))
process.chdir(root)
const shots='qa/wx-shots', output='qa/wx-verify-report.json'
mkdirSync(shots,{recursive:true})
process.env.TMPDIR=path.join(root,'dist')
const report={status:'failed',date:new Date().toISOString(),screens:[],checks:[],errors:[],realWeChat:'not_run'}
const save=()=>writeFileSync(output,JSON.stringify(report,null,2)+'\n')
const ok=name=>{console.log('PASS',name);report.checks.push(name);save()}
const read=name=>readFileSync(name,'utf8')
const main='dist/wx-minigame'
const digest=dir=>createHash('sha256').update(read(dir+'/game.js')).digest('hex')
const iphone={width:390,height:844,top:47,bottom:34,capsule:{left:296,top:51,right:383,bottom:83}}
const android={width:360,height:780,top:26,bottom:20,capsule:{left:267,top:30,right:352,bottom:62}}
function checkSoundBank(){
  const names='click glass elixir hex item win lose bell seal'.split(' ')
  const prefs={music:40,sfx:60},contexts=[]
  let hide,show
  const previous=globalThis.wx
  globalThis.wx={
    onHide:f=>hide=f,onShow:f=>show=f,
    createInnerAudioContext(){
      const a={
        calls:[],active:false,
        set src(value){assert.equal(this.path,undefined,'禁止重写 '+this.path);this.path=value},
        stop(){this.calls.push('stop');this.active=false},
        seek(t){this.calls.push('seek:'+t)},
        play(){this.calls.push('play');this.active=true},
        pause(){this.calls.push('pause');this.active=false}
      }
      contexts.push(a)
      return a
    }
  }
  try{
    const bank=soundBank(()=>prefs)
    assert.equal(contexts.length,0)
    names.forEach(bank.play)
    const [music,...effects]=contexts
    assert.deepEqual(contexts.map(a=>a.path),['bgm',...names].map(n=>'audio/'+n+'.mp3'))
    const replay=()=>{
      names.forEach(bank.play)
      assert.equal(contexts.length,10)
      for(const a of effects){
        assert(a.active)
        assert.deepEqual(a.calls.slice(-3),['stop','seek:0','play'])
      }
    }
    const muted=musicOn=>{
      names.forEach(bank.play)
      assert.equal(music.active,musicOn)
      assert(effects.every(a=>!a.active))
    }
    replay()
    prefs.sfx=23;bank.mix()
    assert(effects.every(a=>a.volume===.23))
    prefs.sfxOff=true;bank.mix();muted(true)
    prefs.sfxOff=false;bank.mix();replay()
    prefs.sfx=0;bank.mix();muted(true)
    prefs.sfx=60;bank.mix();replay()
    hide();muted(false)
    show();assert(music.active);replay()
    bank.advertising(true);muted(false)
    hide();show();muted(false)
    bank.advertising(false);assert(music.active);replay()
    assert.equal(music.calls.filter(c=>c==='play').length,3)
    report.soundBank={effects:names,contexts:contexts.length}
    ok('九种固定音源懒加载、停止归零重播、全池音量与静音、前后台及广告重叠恢复')
  }finally{
    if(previous===undefined)delete globalThis.wx
    else globalThis.wx=previous
  }
}
function host({code,open,art,atlas,device,storage,seed}){
  const {width,height,top,bottom,capsule}=device
  const pad=capsule.bottom+6
  const scale=Math.min(width/390,(height-bottom-4-pad)/708)
  const x=(width-390*scale)/2, y=(pad+height-bottom-4)/2-450*scale
  document.body.style.margin='0'
  const make=()=>document.createElement('canvas')
  const main=make(),board=make(),cap=make()
  for(const canvas of [main,cap]){
    document.body.appendChild(canvas)
    canvas.style.cssText='position:absolute;left:0;top:0;width:100%;height:100%;touch-action:none'
  }
  cap.style.pointerEvents='none'
  cap.width=width*2;cap.height=height*2
  const pen=cap.getContext('2d')
  pen.scale(2,2)
  const l=capsule.left,r=capsule.right,mid=(capsule.top+capsule.bottom)/2
  pen.fillStyle='#15151ad9';pen.strokeStyle='#ddd9';pen.lineWidth=.7
  pen.beginPath();pen.roundRect(l,capsule.top,r-l,32,16);pen.fill();pen.stroke()
  pen.fillStyle='#fff'
  for(let i=0;i<3;i++){pen.beginPath();pen.arc(l+15+i*6,mid,i===1?2.3:1.6,0,7);pen.fill()}
  pen.fillRect(l+43,mid-9,.6,18)
  pen.beginPath();pen.arc(r-21,mid,9,0,7);pen.strokeStyle='#fff';pen.lineWidth=1.7;pen.stroke()
  pen.beginPath();pen.arc(r-21,mid,4,0,7);pen.fill()
  const trace={overlap:[],video:0,loads:0,shows:0,inter:0,interShows:0,club:false,share:[],cloud:[],audio:[],inputs:[0,0,0],
    draws:0,adLabels:[],friendCalls:0,sandbox:[],writes:0}
  let drawn=[],friends=[],listeners={},message,videoError,videoClose,interClose,failWrite=false,empty=false
  let closeDuringShow=false,resolveShow
  const c=main.getContext('2d'),g=board.getContext('2d')
  const originalArcTo=c.arcTo.bind(c)
  c.arcTo=(...args)=>{
    // Rounded button outlines, including Skip and Close, in physical screen coordinates.
    const m=c.getTransform()
    if(m.a>0&&m.b===0){
      const [a,b]=args
      collide((a*m.a+m.e)/2-1,(b*m.d+m.f)/2-1,2,2,'border')
    }
    originalArcTo(...args)
  }
  const transform=c.setTransform.bind(c)
  c.setTransform=(...args)=>{drawn=[];transform(...args)}
  const fill=c.fillText.bind(c),friendFill=g.fillText.bind(g),gTransform=g.setTransform.bind(g)
  const collide=(a,b,w,h,name)=>{
    if(a<r&&a+w>l&&b<capsule.bottom&&b+h>capsule.top)trace.overlap.push(name)
  }
  c.fillText=(s,a,b,max)=>{
    const m=c.getTransform(),size=parseFloat(c.font.replace('bold ','')),w=Math.min(c.measureText(s).width,max||width)
    const px=(a*m.a+m.e)/2,py=(b*m.d+m.f)/2
    if(m.a>0&&Math.abs(m.b)<.001)collide(px-(c.textAlign==='center'?w/2:0)*m.a/2,py-size*m.d/4,w*m.a/2,size*m.d/2,s)
    drawn.push(String(s))
    if(/视频|广告/.test(s)&&!trace.adLabels.includes(s))trace.adLabels.push(s)
    fill(s,a,b,max)
  }
  const draw=c.drawImage.bind(c)
  c.drawImage=(...args)=>{
    trace.draws++
    if(args.length===9){
      for(const key of ['tutorial','settings']){
        const [a,b]=atlas[key]
        if(args[1]===a&&args[2]===b&&args[3]===128){
          const m=c.getTransform()
          collide(((args[5]+args[7]/2)*m.a+m.e)/2-24,((args[6]+args[8]/2)*m.d+m.f)/2-24,48,48,key)
        }
      }
    }
    draw(...args)
  }
  g.setTransform=(...args)=>{friends=[];gTransform(...args)}
  g.fillText=(s,...args)=>{friends.push(s);friendFill(s,...args)}
  let now=0,serial=0,epoch=Date.UTC(2026,11,28,9)
  const frames=new Map(),timers=new Map()
  const raf=f=>{frames.set(++serial,f);return serial}
  const later=(f,delay,repeat)=>{timers.set(++serial,{f,at:now+delay,repeat});return serial}
  const step=ms=>{
    do{
      const dt=Math.min(100,ms)
      now+=dt;ms-=dt
      for(const [key,t] of timers)if(t.at<=now){
        if(t.repeat)t.at+=t.repeat
        else timers.delete(key)
        t.f()
      }
      const list=Array.from(frames.values());frames.clear()
      list.forEach(f=>f(now))
    }while(ms>0)
  }
  const on=k=>f=>{(listeners[k]||(listeners[k]=[])).push(f)}
  const fire=(key,e)=>(listeners[key]||[]).forEach(f=>f(e))
  ;['pointerdown','pointermove','pointerup'].forEach((event,i)=>main.addEventListener(event,e=>{
    if(i===1&&!e.buttons)return
    const t={clientX:e.clientX,clientY:e.clientY,identifier:e.pointerId}
    trace.inputs[i]++
    fire(['start','move','end'][i],{touches:i===2?[]:[t],changedTouches:[t]})
  }))
  const context={canvas:board,postMessage:m=>message(m)}
  const wx={
    createCanvas:()=>main,
    createImage(){
      const img=new Image()
      Object.defineProperty(img,'src',{set(src){
        if(!art[src])throw Error('unknown asset '+src)
        img.setAttribute('src',art[src])
      }})
      return img
    },
    getWindowInfo:()=>({windowWidth:width,windowHeight:height,pixelRatio:3,safeArea:{top,bottom:height-bottom}}),
    getMenuButtonBoundingClientRect:()=>capsule,
    getStorageSync:k=>storage[k],setStorageSync(k,v){if(failWrite)throw Error('quota');storage[k]=v;trace.writes++},
    onTouchStart:on('start'),onTouchMove:on('move'),onTouchEnd:on('end'),onTouchCancel:on('cancel'),
    onHide:on('hide'),onShow:on('show'),onWindowResize:on('resize'),
    setInnerAudioOption(o){trace.mute=o.obeyMuteSwitch},
    createInnerAudioContext(){
      const a={play(){this.active=true},pause(){this.active=false},stop(){this.active=false}}
      trace.audio.push(a)
      return a
    },
    showShareMenu(o){trace.menu=o},onShareAppMessage:on('share'),onShareTimeline:on('timeline'),
    shareAppMessage(o){trace.share.push(o)},
    createGameClubButton({style}){
      collide(style.left,style.top,style.width,style.height,'club')
      const {left,top,width:w}=style
      if(top<y+244*scale)throw Error('club overlaps logo')
      return {style,show(){
        trace.club=true
        pen.beginPath();pen.arc(left+w/2,top+w/2,w/2,0,7);pen.fillStyle='#131c23d9';pen.fill()
        pen.strokeStyle='#ffe399';pen.lineWidth=1;pen.stroke()
        pen.fillStyle='#ffe399';pen.font='bold 10px sans-serif';pen.textAlign='center'
        pen.fillText('游戏圈',left+w/2,top+w/2+4,w-3)
      },hide(){trace.club=false;pen.clearRect(left-2,top-2,w+4,w+4)}}
    },
    setUserCloudStorage({KVDataList,success}){trace.cloud.push(KVDataList);success()},
    getOpenDataContext:()=>context,
    createRewardedVideoAd({adUnitId}){
      trace.video++;trace.videoId=adUnitId
      return {onError:f=>videoError=f,onClose:f=>videoClose=f,load(){trace.loads++;return Promise.resolve()},
        show(){
          trace.shows++
          if(trace.shows===1){videoError({errCode:'1004'});return Promise.reject({errCode:'1004'})}
          if(closeDuringShow){
            closeDuringShow=false
            videoClose({isEnded:true})
            return new Promise(resolve=>{resolveShow=resolve})
          }
          return Promise.resolve()
        }}
    },
    createInterstitialAd({adUnitId}){
      trace.inter++;trace.interId=adUnitId
      return {onError(){},onClose:f=>interClose=f,show(){trace.interShows++;return Promise.resolve()}}
    }
  }
  const openWx={getSharedCanvas:()=>board,onMessage:f=>message=f,
    getFriendCloudStorage({keyList,success}){
      trace.friendCalls++;trace.keys=keyList
      success({data:empty?[]:Array.from({length:13},(_,i)=>({nickname:['星河','松风','静夜'][i]||'酒友'+i,
        KVDataList:[{key:'bestStreak',value:String(20-i)},{key:'dailyWins',value:String(i+1)}]}))})
    }}
  const random=Object.create(Math)
  random.random=()=>seed/4294967296
  class SimDate extends Date{static now(){return epoch+now}}
  function execute(source,api){
    const params=['wx','requestAnimationFrame','cancelAnimationFrame','setTimeout','clearTimeout',
      'setInterval','clearInterval','performance','console','Date','Math','document','window','localStorage','globalThis','self']
    const args=[api,raf,k=>frames.delete(k),(f,d)=>later(f,d,0),k=>timers.delete(k),
      (f,d)=>later(f,d,d),k=>timers.delete(k),{now:()=>now},console,SimDate,random]
    trace.sandbox.push(Function(...params,'return [typeof document, typeof window, typeof localStorage]')(...args))
    Function(...params,source)(...args)
  }
  execute(open,openWx)
  execute(code,wx)
  window.test={
    step,storage,trace,fire,point:(a,b)=>[x+scale*a,y+scale*b],
    close:(flag,n)=>{for(let i=0;i<n;i++)videoClose({isEnded:flag})},
    earlyClose:()=>{closeDuringShow=true},
    resolveShow:()=>{resolveShow();resolveShow=null},
    closeInter:()=>interClose(),fail:v=>failWrite=v,empty:v=>empty=v,day:()=>epoch+=86400000,
    adError:()=>videoError({errno:1004}),
    zeroCode:()=>videoError({errCode:0,get errno(){throw Error('errCode=0 不应回退到 errno')}}),
    timeout:()=>{now+=120001;step(0)},
    state:()=>({drawn,friends,frame:frames.size,timers:timers.size,listenerCount:Object.values(listeners).reduce((t,v)=>t+v.length,0),
      audio:trace.audio.map(a=>[a.src,a.active,a.volume]),w:main.width,h:main.height,club:trace.club,
      profile:trace.writes?JSON.parse(storage['tavern.v1']):null})
  }
}
let browser,page
const state=()=>page.evaluate(()=>test.state())
const profile=async()=>(await state()).profile
const trace=()=>page.evaluate(()=>JSON.parse(JSON.stringify(test.trace)))
const advance=ms=>page.evaluate(ms=>test.step(ms),ms)
const click=async(x,y)=>{
  const [a,b]=await page.evaluate(([x,y])=>test.point(x,y),[x,y])
  await page.mouse.click(a,b)
}
const drag=async(x,y,X,Y)=>{
  const [[a,b],[d,e]]=await page.evaluate(p=>[test.point(...p.slice(0,2)),test.point(...p.slice(2))],[x,y,X,Y])
  await page.mouse.move(a,b);await page.mouse.down();await page.mouse.move(d,e,{steps:7});await page.mouse.up()
  await advance(100)
}
async function expectText(...words){
  const {drawn}=await state()
  for(const s of words)assert(drawn.includes(s),s+' missing from '+drawn.join('|'))
}
async function shot(file){
  await page.screenshot({path:shots+'/'+file+'.png'})
  report.screens.push(path.resolve(shots,file+'.png'))
}
async function boot(device=iphone,dir=main,storage={},seed=7){
  if(page)await page.close()
  page=await browser.newPage({viewport:{width:device.width,height:device.height},deviceScaleFactor:2})
  page.on('pageerror',e=>{report.errors.push(e.stack);console.error(e)})
  page.on('console',m=>{if(m.type()==='error')report.errors.push(m.text())})
  page.on('request',r=>{if(!r.url().startsWith('data:'))report.errors.push('unexpected request '+r.url())})
  await page.setContent('<!doctype html><body></body>')
  const art={}
  for(const f of readdirSync(dir+'/art').filter(n=>/\.(jpg|png)$/.test(n)))
    art['art/'+f]='data:image/'+(f.endsWith('jpg')?'jpeg':'png')+';base64,'+readFileSync(dir+'/art/'+f).toString('base64')
  await page.evaluate(host,{code:read(dir+'/game.js'),open:read(dir+'/openDataContext/index.js'),
    art,atlas:JSON.parse(read(dir+'/art/icons.json')),device,storage,seed})
  await page.waitForFunction(()=>test.state().drawn.includes('开始游戏')||test.state().drawn.includes('继续游戏'),null,{timeout:7000})
  await advance(300)
  const s=await state()
  assert.equal(s.w,device.width*2);assert.equal(s.h,device.height*2);assert(s.club)
  assert.deepEqual((await trace()).sandbox,Array(2).fill(['undefined','undefined','undefined']))
}
async function inspect(name,ads=false){
  const t=await trace()
  assert.deepEqual(t.overlap,[])
  assert.deepEqual(report.errors,[])
  assert.equal(t.video,+ads);assert.equal(t.inter,+ads)
  if(!ads)assert.deepEqual(t.adLabels,[])
  assert(t.draws>15&&t.inputs[0]===t.inputs[2])
  assert(t.mute)
  assert.deepEqual(t.menu,{withShareTicket:true,menus:['shareAppMessage','shareTimeline']})
  report[name]={input:t.inputs,video:t.video,loads:t.loads,shows:t.shows,interShows:t.interShows,adLabels:t.adLabels,
    drawCalls:t.draws,overlap:t.overlap,friendCalls:t.friendCalls,storageWrites:t.writes}
}
async function tutorial(capture){
  await click(190,660)
  assert(!(await state()).club)
  await expectText('暗夜酒馆契约')
  await click(232,470);await advance(300)
  if(capture)await shot('02-pact')
  await click(194,584);await advance(700)
  assert.equal((await profile()).seal,2)
  for(let i=1;i<=5;i++){
    const s=(await profile()).run
    assert.equal(s.tutorial,i)
    await expectText('✦  '+i+' / 5')
    if(i===1){
      if(capture)await shot('03-tutorial-step1')
      await click(195,651);await advance(700)
    }else if(i===2||i===4){
      await click(62,641)
      await expectText('使用')
      await click(313,510)
      const next=(await profile()).run
      assert.equal(next.p[0].bag.length,s.p[0].bag.length-1)
      if(i===2)assert.equal(next.p[0].known[0],'ELIXIR')
      else assert.equal(next.power,2)
      await advance(700)
    }else{
      await click(i===3?105:287,757)
      assert.equal((await profile()).run.phase,'RESOLVING')
      await advance(1000)
      if(i===5){
        assert.equal((await profile()).run.p[1].hp,1)
        assert((await state()).drawn.some(t=>t.includes('−2 ♥')))
        if(capture)await shot('05-impact-fx')
      }else await advance(700)
    }
  }
  assert((await profile()).done)
  await advance(600)
}
// The base reducer provides the expected state. Every action still has to land on a live touch target.
async function playToEnd({capture=false,endless=false,ads=false}={}){
  const counts={acts:[],drink:0,force:0,use:0,glove:0,relic:0,stake:0}
  for(let guard=0;guard<250;guard++){
    const s=(await profile()).run
    if(!counts.acts.includes(s.act))counts.acts.push(s.act)
    if(['RELIC_PICK','STAKE','END'].includes(s.phase)){
      await advance(1600)
      if(ads&&s.act<3)assert.equal((await trace()).interShows,0)
      if(ads&&(await state()).timers)await page.evaluate(()=>test.closeInter())
      if(s.phase==='END'){
        await expectText('返回酒馆','分享战绩')
        if(capture)await shot('07-result-end')
        if(endless)await expectText('第 '+s.act+' 幕  ·  魔力耗尽')
        break
      }
      if(s.phase==='STAKE'){
        counts.stake++
        await expectText('加倍挑战','无尽 · 本轮金币','继续挑战，落败将失去本轮暂存金币')
        if(counts.stake===1&&!ads)await shot('13-endless-stake')
        await click(195,591)
      }else{
        counts.relic++
        await expectText('领取并继续')
        if(capture&&counts.relic===1){
          await click(183,506);await advance(300);await shot('06-relic-pick')
          await click(183,410)
        }
        await click(196,752)
      }
      assert.notEqual((await profile()).run.phase,s.phase)
    }else if(s.phase==='PLAYER_TURN'){
      await advance(1500)
      const a=choose(s),expected=apply(s,a).state
      if(a.type==='USE'){
        counts.use++
        const bag=s.p[0].bag,n=Math.max(4,bag.length)
        await click(195+344/n*(a.slot+.5-n/2),649)
        await click(312,510)
        if(bag[a.slot]==='GLOVE'){
          counts.glove++
          await expectText('选一件对手的道具，立即使用')
          await click(120+a.take%2*149,342+Math.floor(a.take/2)*94)
        }
      }else{
        counts[a.type.toLowerCase()]++
        await click(a.type==='DRINK'?105:281,759)
      }
      assert.deepEqual((await profile()).run,expected)
    }else{
      if(s.phase==='REVEAL_RACK'){
        await advance(1000)
        if(capture&&s.round===1&&s.act>1)await shot('act-'+s.act)
        await click(195,427)
      }
      await advance(700)
    }
  }
  assert.equal((await profile()).run.phase,'END')
  return counts
}
async function story(){
  await boot()
  await expectText('开始游戏','每日挑战','好友排行')
  await shot('01-home')
  await tutorial(true)
  ok('契约与五步教学，验真镜、自饮、浓缩剂、强喂、两点伤害')
  for(let i=0;i<40&&(await profile()).run.phase!=='PLAYER_TURN';i++)await advance(400)
  await advance(1600)
  const before=await profile()
  assert.equal(before.run.phase,'PLAYER_TURN')
  await shot('04-duel-portrait')
  await click(176,249);await expectText('对手道具')
  await click(331,184)
  await click(348,565);await expectText('这铃还欠我房租！')
  await click(336,210);await expectText('本幕规则');await click(332,185)
  await inspect('iosBeforeReload')
  const storage=await page.evaluate(()=>test.storage)
  await boot(iphone,main,storage)
  await expectText('继续游戏')
  await click(191,663)
  assert.deepEqual(await profile(),before)
  ok('重建浏览器页面，仅带回微信存档，完整档案和局面逐字段相等')
  const stats=report.story=await playToEnd({capture:true})
  assert.deepEqual(stats.acts,[1,2,3,4]);assert.equal(stats.relic,3)
  assert(stats.drink&&stats.force&&stats.glove&&stats.use)
  assert.equal((await profile()).unlocked,1)
  await expectText('✦   真结局   ✦')
  await click(289,750);await expectText('战绩海报')
  await shot('12-poster')
  const p=await profile()
  await click(195,659)
  assert.deepEqual(await profile(),p)
  const t=await trace()
  assert.equal(t.share[0].imageUrl,'art/share-banner.jpg')
  assert.deepEqual(t.cloud.at(-1),[{key:'bestStreak',value:'4'},{key:'dailyWins',value:'0'}])
  await click(330,185);await click(111,748)
  await click(317,594)
  assert.equal((await profile()).level,1)
  await inspect('storyDefault')
  ok('四幕实操、道具偷取、三次遗物、真结局、进阶及转发不发奖')
}
async function panels(){
  await boot(android)
  await shot('10-android-360x780')
  await click(38,120);await expectText('玩法说明')
  assert(!(await state()).club)
  await click(8,360);assert((await state()).club)
  await click(351,122)
  await advance(300)
  await expectText('设置','隐私与健康游戏提示','七日签到')
  await shot('15-settings')
  await drag(97,261,163,261)
  assert(Math.abs((await profile()).music-47)<=1)
  await drag(98,334,236,334)
  assert(Math.abs((await profile()).sfx-96)<=1)
  await click(294,261);assert((await profile()).musicOff)
  assert(!(await state()).audio[0][1])
  await click(294,261)
  await click(294,335);assert((await profile()).sfxOff)
  await click(294,335)
  await click(285,409);await click(285,471)
  assert((await profile()).motion&&!(await profile()).icons)
  await click(285,409);await click(285,471)
  await click(195,609);await expectText('隐私与健康游戏提示','我知道了')
  await advance(300)
  await shot('16-privacy')
  await click(190,661);await expectText('设置')
  await click(330,184)
  await page.evaluate(()=>test.fire('hide'))
  assert.equal((await state()).frame,0)
  assert((await state()).audio.every(a=>!a[1]))
  await page.evaluate(()=>test.fire('show'))
  assert((await state()).audio[0][1])
  await click(61,753);await expectText('每日挑战','开始挑战')
  await click(187,659);await expectText('七日签到','领取金币')
  await page.evaluate(()=>test.fail(true))
  await click(195,622);await expectText('写入失败，请稍后重试','领取金币')
  assert.equal((await profile()).gold,0)
  await page.evaluate(()=>test.fail(false))
  await click(195,622);await click(195,622)
  assert.equal((await profile()).gold,5)
  await advance(1600)
  await expectText('今日已领取','✓ 5')
  await shot('08-modals-checkin-relics')
  await click(330,184);await click(330,184)
  await click(151,757);await expectText('遗物图鉴','铜漏斗')
  await drag(202,686,202,325)
  assert(!(await state()).drawn.includes('铜漏斗'))
  for(let i=0;i<5;i++)await drag(205,692,206,322)
  await expectText('宝箱火花')
  await shot('11-relics')
  await click(273,247);await expectText('胡桃木','50 金币')
  await drag(191,680,193,306);await drag(190,680,193,305)
  await expectText('黑曜石')
  await click(9,400)
  await click(329,761)
  await expectText('微信好友连胜榜')
  assert((await state()).friends.includes('星河'))
  assert.deepEqual((await trace()).keys,['bestStreak','dailyWins'])
  await shot('09-rank-share')
  await click(266,246)
  assert((await state()).friends.includes('酒友12'))
  await drag(196,631,196,326)
  assert(!(await state()).friends.includes('酒友12'))
  await click(332,188)
  await page.evaluate(()=>test.empty(true))
  await click(330,756);assert((await state()).friends.includes('暂无好友战绩'))
  await click(331,184)
  await inspect('android')
  ok('安卓弹窗、音量、静音、前后台、嵌套隐私、存储失败和签到、图鉴滚动、双榜及空榜')
  const storage=await page.evaluate(()=>test.storage)
  await boot(android,main,storage)
  await click(70,596);await expectText('今日已领取','金币余额  5')
  await click(331,184)
  for(let i=1;i<=7;i++){
    await page.evaluate(()=>test.day())
    await click(73,594);await click(195,621);await click(330,186)
    assert.equal((await profile()).checks,i+1)
  }
  assert.equal((await profile()).gold,145)
  await click(144,754);await click(262,246);await click(259,426)
  assert.equal((await profile()).skin,1)
  assert.equal((await profile()).gold,95)
  await click(331,187)
  await click(55,753);await click(196,557)
  const first=(await profile()).run
  assert.equal(first.mode,'daily')
  await click(351,120);await click(192,680)
  await click(57,755);await click(198,569);await expectText('确认开始')
  await click(191,479)
  assert.deepEqual((await profile()).run,first)
  await advance(3000)
  await shot('14-daily-android')
  await click(350,124);await click(189,678)
  await inspect('daily')
  ok('存档重载、签到七日回绕、金币解锁桌布、每日挑战同日重开同题')
  await leakCheck()
}
async function leakCheck(){
  const cdp=await page.context().newCDPSession(page)
  const sample=async()=>{
    await cdp.send('HeapProfiler.collectGarbage')
    const {usedSize}=await cdp.send('Runtime.getHeapUsage')
    const s=await state()
    return {usedSize,frames:s.frame,timers:s.timers,listeners:s.listenerCount,contexts:s.audio.length}
  }
  const data=report.restart=[await sample()]
  for(let i=0;i<10;i++){
    await click(238,749);await click(193,481)
    assert.equal((await profile()).run.mode,'endless')
    await advance(3000)
    assert.equal((await profile()).run.phase,'PLAYER_TURN')
    await click(350,119);await click(193,681)
    assert((await state()).club)
    const s=await sample()
    assert.equal(s.timers,0);assert.equal(s.frames,1)
    assert.equal(s.listeners,data[0].listeners);assert(s.contexts<=5)
    data.push(s)
  }
  assert(data.at(-1).usedSize-data[0].usedSize<512*1024)
  await click(39,120);await click(195,667);await expectText('✦  1 / 5')
  const resume=(await profile()).run
  await click(312,132)
  assert.deepEqual((await profile()).run,resume)
  await inspect('restartDefault')
  ok('连续十次重开，强制回收后堆增量低于 512 KiB，帧、定时器、监听及音频池检查')
}
async function playUntilPick(){
  // A second run uses another tutorial-free opening. Stop after the first real reroll.
  for(let i=0;i<70;i++){
    await advance(1600)
    const s=(await profile()).run
    if(s.phase==='RELIC_PICK'){
      await expectText('观看视频 · 重选')
      await click(190,682)
      await page.evaluate(()=>test.close(true,2))
      await advance(100)
      assert.deepEqual((await profile()).run,apply(s,{type:'REROLL'}).state)
      assert(!(await state()).drawn.includes('观看视频 · 重选'))
      await inspect('rerollAds',true)
      ok('遗物重选实操，重复关闭回调只重选一次')
      return
    }
    if(s.phase==='PLAYER_TURN'){
      const a=choose(s)
      if(a.type==='USE'){
        const n=Math.max(s.p[0].bag.length,4)
        await click(195+344/n*(a.slot+.5-n/2),649)
        await click(310,509)
        if(a.take!==undefined)await click(120+a.take%2*149,342+Math.floor(a.take/2)*94)
      }else await click(a.type==='FORCE'?281:105,759)
    }
  }
  throw Error('reroll unreachable')
}
async function adTest(dir){
  await boot(iphone,dir,{},7)
  const ad=await trace()
  assert.equal(ad.videoId,'test-reward')
  assert.equal(ad.interId,'test-interval')
  assert.equal(ad.video,1);assert.equal(ad.loads,1);assert.equal(ad.shows,0)
  await click(67,596);await click(194,620)
  await expectText('观看视频 · 签到双倍')
  const initial=await profile()
  await click(195,673)
  const retry=await trace()
  assert.equal(retry.shows,2);assert.equal(retry.loads,2)
  assert((await state()).audio.every(a=>!a[1]))
  await page.evaluate(()=>test.close(false,2))
  assert.deepEqual(await profile(),initial)
  await click(195,673)
  await page.evaluate(()=>test.close('true',1))
  assert.deepEqual(await profile(),initial)
  const afterCancel=(await profile()).gold
  await click(195,673)
  await page.evaluate(()=>test.adError())
  assert.deepEqual(await profile(),initial)
  await click(195,673)
  await page.evaluate(()=>test.zeroCode())
  assert.equal((await state()).timers,0)
  assert.deepEqual(await profile(),initial)
  await click(195,673)
  await page.evaluate(()=>test.timeout())
  assert.equal((await state()).timers,0)
  assert.deepEqual(await profile(),initial)
  await page.evaluate(()=>test.earlyClose())
  await click(195,673)
  const early=await state()
  assert.equal(early.profile.gold,10,'同步 onClose 必须在 show() 兑现前发奖')
  assert.equal(early.timers,0)
  assert(early.audio[0][1])
  await page.evaluate(()=>test.resolveShow())
  await page.evaluate(()=>test.close(true,2))
  await advance(50)
  assert.equal((await profile()).gold,10)
  assert.equal((await profile()).double,initial.day)
  assert(!(await state()).drawn.includes('观看视频 · 签到双倍'))
  assert.equal((await state()).timers,0)
  assert((await state()).audio[0][1])
  await click(330,185)
  await click(141,758);await click(263,249);await expectText('视频解锁')
  const shows=(await trace()).shows
  await click(286,427)
  assert.equal((await trace()).shows,shows+1)
  await page.evaluate(()=>test.close(true,2))
  assert.equal((await profile()).skin,1)
  assert.equal((await profile()).gold,10)
  await click(332,185)
  report.reward={initial:initial.gold,afterCancel,afterDuplicate:(await profile()).gold,
    earlyClose:{gold:early.profile.gold,timers:early.timers,music:early.audio[0][1]},
    firstClick:{shows:retry.shows,loads:retry.loads}}
  ok('同步 onClose 先于 show() 兑现，签到只加倍一次，定时器清除且可再次展示广告')
  await tutorial(false)
  await playToEnd({ads:true})
  const t=await trace()
  assert.equal(t.interShows,1)
  assert(t.adLabels.includes('观看视频 · 重选'))
  await inspect('adsEnabled',true)
  await click(104,743)
  await click(183,656)
  await playUntilPick()
  ok('视频单例、首点同步报错和拒绝、重试、未完整观看及非布尔值拒奖、重复回调、桌布、插屏前两幕禁用与冷却')
}
async function endless(dir,ads){
  await boot(android,dir,{},2)
  await click(239,756)
  const stats=await playToEnd({endless:true,ads})
  assert(stats.stake>0)
  if(ads){
    await expectText('观看视频 · 复活')
    const end=await profile()
    await click(192,570);await page.evaluate(()=>test.close(true,2))
    const after=await profile()
    assert(after.run.revived&&after.run.p[0].hp===2)
    assert.equal(after.gold,end.gold-end.run.gold)
  }else report.endless=stats
  await inspect(ads?'endlessAds':'endlessDefault',ads)
  ok(ads?'无尽复活只回滚一次结算':'无尽加倍、遗物选择与落败，全程无广告按钮')
}

async function verify(){
  save()
  checkSoundBank()
  report.mainSHA256=digest(main)
  report.bytes=readdirSync(main,{recursive:true,withFileTypes:true}).filter(e=>e.isFile())
    .reduce((n,e)=>n+readFileSync(path.join(e.parentPath,e.name)).length,0)
  execFileSync('python3',['tools/audit_wx.py'],{stdio:'inherit'})
  browser=await chain.browser()
  report.chromium=browser.version()
  report.devices=[iphone,android]
  report.seeds={story:7,endless:2}
  const blank=restore('not-json',0)
  const one=checkIn(blank,'2026-12-12')
  assert.deepEqual(checkIn(one,'2026-12-12'),one)
  assert.equal(checkIn(one,'2026-12-16').gold,15)
  await boot(android,main,{'tavern.v1':'not-json'})
  await expectText('开始游戏')
  await click(65,596);await click(196,622)
  assert.equal((await profile()).gold,5)
  await inspect('corruptStorage')
  ok('损坏档案可重新签到，同日幂等、漏签保留累计进度')
  await story()
  await panels()
  await endless(main,false)
  const dir=mkdtempSync('dist/wx-ad-test-')
  try{
    execFileSync('python3',['tools/build_wx.py','--test-ads',dir,'--rewarded-ad','test-reward','--interstitial-ad','test-interval'],{stdio:'inherit'})
    report.testSHA256=digest(dir)
    assert.notEqual(report.mainSHA256,report.testSHA256)
    await adTest(dir)
    await endless(dir,true)
  }finally{rmSync(dir,{recursive:true,force:true})}
  assert.equal(report.mainSHA256,digest(main))
  assert.deepEqual(report.errors,[])
  assert.equal(new Set(report.screens).size,report.screens.length)
  for(let i=1;i<=16;i++)assert(report.screens.some(f=>path.basename(f).startsWith(String(i).padStart(2,'0')+'-')))
  for(let i=2;i<=4;i++)assert(report.screens.some(f=>path.basename(f)==='act-'+i+'.png'))
  report.screens.sort()
  report.restartHeapDelta=report.restart.at(-1).usedSize-report.restart[0].usedSize
  report.status='passed'
}
try{await verify()}catch(e){
  report.failure=e.stack
  if(page&&!page.isClosed())console.error((await state()).drawn)
  throw e
}finally{save();if(browser)await browser.close()}
