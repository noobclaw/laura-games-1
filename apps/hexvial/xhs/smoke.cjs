const {chromium}=require('playwright')
const fs=require('fs'),path=require('path'),{pathToFileURL}=require('url')
const dir='dist/xhs-smoke/',root=path.resolve('dist/xhs-minitool/')
fs.mkdirSync(dir,{recursive:true})
const report={...JSON.parse(fs.readFileSync('dist/xhs-audit.json')),host:'window.xhs + AI Mock',device:'Headless Chrome',passed:[],consoleErrors:[],pageErrors:[],failedRequests:[],shots:[]}
function ok(value,name){
  if(!value)throw Error(name)
  report.passed.push(name)
  console.log('✓',name)
}
function instrument(){
  window.events=[]
  const play=HTMLMediaElement.prototype.play
  HTMLMediaElement.prototype.play=function(){
    if(window.blockMusic && this.id==='bgm')return Promise.reject(new Error('autoplay'))
    const p=play.call(this)
    p.then(()=>events.push([this.src.split('/').pop(),this.muted,this.paused]),()=>{})
    return p
  }
}
function inject({data,opts}){
  window.saved=data
  window.guideSeen=opts.seen
  window.giftClaimed=opts.gift
  window.calls=[]
  window.response='success'
  window.aiMode=opts.ai
  window.split=false
  const launch={miniToolEnv:{buildVersion:opts.version||9560000},miniToolSnapshotInfo:opts.snapshot}
  const mt={}
  window.xhs={miniTool:mt,launchOptions:opts.async?{}:launch,AI:{createModel(model){
    calls.push(['model',model])
    return {generateText:async()=>{
      if(aiMode==='deny')throw Error('AI_NOT_ALLOWED')
      if(aiMode==='timeout')return new Promise(()=>{})
      return {choices:[{message:{content:'酒馆的杯子都比你会躲紫焰。'}}]}
    }}
  }}}
  const track=(name,fn)=>mt[name]=async arg=>{
    calls.push([name,name==='writeTempFile'?arg.data.slice(0,25):arg,performance.now()])
    return fn?fn(arg):{errMsg:name+':ok'}
  }
  track('getLaunchOptions',()=>launch)
  track('getWindowInfo',()=>{
    if(opts.insets){
      const top=innerWidth<innerHeight?48:9
      return {safeArea:{top:top-4,bottom:innerHeight-21,left:0,right:innerWidth},
        menuButtons:{capsule:{left:innerWidth-111,width:96,top,height:36}}}
    }
    const rect={top:6,bottom:48,left:innerWidth-95,width:84,height:42}
    return {safeArea:{top:18,bottom:innerHeight-10,left:5,right:innerWidth-5},
      windowHeight:innerHeight,windowWidth:innerWidth,menuButtons:split?{back:rect,share:{...rect,bottom:57}}:{capsule:rect}}
  })
  const slots={'hexvial.xhs.v1':'saved',xhs_follow_guide_seen_v1:'guideSeen',xhs_follow_gift_claimed_v1:'giftClaimed'}
  track('getStorage',o=>{
    if(opts.readFail)throw {errCode:2001}
    return {data:window[slots[o.key]]}
  })
  track('setStorage',async o=>{
    if(window.writeFail)throw {errCode:2001}
    if(opts.delay)await new Promise(resolve=>setTimeout(resolve,opts.delay))
    window[slots[o.key]]=o.data
    return {errMsg:'setStorage:ok'}
  })
  track('queryCloudStorage',()=>{if(opts.cloudDeny)throw {errCode:1006};return {items:opts.cloud?[{id:'abc',content:opts.cloud}]:[]}})
  track('addCloudStorage',()=>({data:[{id:'abc',status:'SUCCESS'}]}))
  track('updateCloudStorage',()=>({data:[{id:'abc',status:'SUCCESS'}]}))
  track('submitScore')
  track('getRankList',o=>{
    if(window.rankError){const code=rankError;window.rankError=null;throw {errCode:code}}
    return {data:[{rank:1,nickname:'药剂师',score:o.board===1?4:2040}]}
  })
  track('getMyRank',o=>({rank:2,status:({all:'EXACT',week:'OVER_LIMIT',month:'NO_SCORE',day:'NOT_PARTICIPATING'})[o.period]}))
  track('writeTempFile',o=>{
    const png=atob(o.data.split(',')[1].slice(0,32))
    const header=new DataView(Uint8Array.from(png,c=>c.charCodeAt(0)).buffer)
    window.pixels=[header.getUint32(16),header.getUint32(20)]
    return {filePath:'xhsfile://temp/card.png'}
  })
  for(const name of ['rewardAuthor','setCloseRetentionEnabled','vibrateShort','setKeepScreenOn','saveImageToPhotosAlbum'])track(name)
  track('saveMediaToPhotosAlbum',()=>({results:[{index:0,errCode:window.denied?101:0}]}))
  for(const name of ['postNote','share','interactionOpenApi'])track(name,()=>{
    if(typeof response==='object')return response
    if(response==='reject')throw {errCode:15502}
    if(response==='timeout')return new Promise(resolve=>setTimeout(()=>resolve({shared:true}),21000))
    if(response==='cancel')return {errMsg:name+':ok',cancelled:true}
    if(response==='draft')return {errMsg:name+':ok',status:'draft'}
    if(name==='interactionOpenApi')return {routed:true,savedToAlbum:false}
    if(name==='postNote'||response==='ambiguous')return {errMsg:name+':ok'}
    return {errMsg:'share:ok',cancelled:false,shared:true}
  })
}
let b,p
const wait=ms=>p.waitForTimeout(ms)
const get=k=>p.locator('[data-do="'+k+'"]').last()
async function click(k){
  await wait(115)
  await get(k).click({timeout:4500})
}
async function shot(name){
  await p.evaluate(async()=>{
    await Promise.all([...document.images].filter(img=>img.checkVisibility()).map(img=>img.decode()))
    await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))
  })
  await p.screenshot({path:dir+name+'.png'})
  report.shots.push(name+'.png')
}
const state=()=>p.evaluate(()=>JSON.parse(window.saved))
const called=(name)=>p.evaluate(name=>calls.filter(x=>x[0]===name).map(x=>x[1]),name)
async function open(opts={},data=null){
  if(p)await p.close()
  p=await b.newPage({viewport:{width:390,height:844},hasTouch:true,deviceScaleFactor:opts.hd?3:1})
  p.setDefaultTimeout(7000)
  p.on('pageerror',e=>{console.log(e);report.pageErrors.push(String(e))})
  p.on('console',m=>{if(m.type()==='error')report.consoleErrors.push(m.text())})
  p.on('requestfailed',r=>report.failedRequests.push(r.url()))
  p.on('request',r=>{if(!r.url().startsWith('file:')&&!r.url().startsWith('data:'))report.failedRequests.push(r.url())})
  await p.addInitScript(instrument)
  if(!opts.offline)await p.addInitScript(inject,{data:data&&JSON.stringify(data),opts})
  await p.goto(pathToFileURL(root+'/index.html').href)
  await get('play').waitFor()
}
async function inside(minY=53){
  return p.evaluate(min=>[...document.querySelectorAll('#overlay:not(:empty) button,body:not(:has(#overlay:not(:empty))) main button:not(:disabled)')]
    .filter(n=>n.checkVisibility()).every(n=>{const r=n.getBoundingClientRect()
      return r.top>=min-1 && r.left>=4 && r.bottom<=innerHeight-9 && r.right<=innerWidth-4}),minY)
}
async function loadDuel(){
  await click('challenge')
  await click('sealPact')
  await click('mixNow')
  await p.waitForSelector('.game[data-step="2"]')
}
async function test(){
  b=await chromium.launch({channel:'chrome',headless:true})
  report.browser=b.version()
  await socialTests()
  await followGiftTests()
  await clubTests()
  await open()
  ok(await inside() && await p.locator('html').getAttribute('lang')==='zh-CN','首页简中及胶囊')
  await shot('01-home')
  for(const event of ['touchstart','touchend','pointerdown','click','keydown']){
    await p.evaluate(e=>{bgm.pause();window.events.length=0;document.body.dispatchEvent(new Event(e,{bubbles:false}))},event)
    await p.waitForFunction(()=>events.some(e=>e[0]==='bgm.mp3') && !bgm.paused)
    ok(await p.evaluate(()=>bgm.loop && bgm.readyState>=2),'捕获播放 '+event)
  }
  await p.evaluate(()=>{bgm.pause();window.blockMusic=true})
  await click('settings')
  ok(await p.evaluate(()=>bgm.paused),'拒绝解锁')
  await p.evaluate(()=>window.blockMusic=false)
  await p.keyboard.press('Shift')
  await p.waitForFunction(()=>!bgm.paused && bgm.currentTime>0 && events.some(e=>e[0]==='click.wav'&&!e[1]))
  ok(await p.evaluate(()=>!bgm.paused && bgm.currentTime>0 && events.some(e=>e[0]==='click.wav'&&!e[1])),'重试 BGM 和实际点击音效')
  await click('music')
  ok(await p.evaluate(()=>bgm.paused),'音乐即时关闭')
  await click('sfx')
  await p.evaluate(()=>window.events.length=0)
  await click('music')
  await p.waitForFunction(()=>!bgm.paused && bgm.readyState>=2)
  ok(await p.evaluate(()=>!bgm.paused && !events.some(x=>x[0].endsWith('.wav'))),'音效静音与音乐分离')
  await click('sfx')
  await click('close')
  await p.evaluate(()=>window.dispatchEvent(new Event('pagehide')))
  ok(await p.evaluate(()=>bgm.paused),'后台暂停')
  await p.evaluate(()=>window.dispatchEvent(new Event('pageshow')))
  await p.waitForFunction(()=>!bgm.paused && bgm.readyState>=2)
  ok(await p.evaluate(()=>!bgm.paused),'切回恢复')
  await click('ladder')
  for(const result of ['cancel','reject','ambiguous','draft']){
    await p.evaluate(x=>window.response=x,result)
    await click(result==='draft'?'note':'friend')
    await wait(150)
    ok((await state()).count===0,result+' 不计次')
  }
  await p.evaluate(()=>window.response='success')
  await click('friend')
  ok((await state()).supply===1 && (await state()).count===1,'学徒补给')
  await wait(2400)
  await shot('03-share-ladder')
  await click('note')
  ok((await state()).life===1 && (await state()).count===2,'晒图续命甘露')
  await click('friend')
  const gifts=await state()
  ok(gifts.glow && gifts.brass && gifts.rare===1 && gifts.count===3,'稀有遗物及星辉黄铜')
  await click('friend')
  ok((await state()).count===3 && (await state()).rare===1,'每日上限')
  ok((await called('addCloudStorage')).length===1,'分钟合并云备份')
  await open({async:true,cloudDeny:true,snapshot:JSON.stringify({mode:'story',tutorial:true,seed:1,date:'2026-12-22',level:0})},gifts)
  ok(await get('ladder').innerText().then(x=>x.includes('3/3')) && (await called('queryCloudStorage')).length===1,'异步版本、1006 降级、重启保留')
  await loadDuel()
  const game=(await state()).run
  ok(game.relics.length===1 && game.p[0].bag.length===5 && (await state()).supply===0 && (await state()).rare===0,'补给和秘宝实际消耗，教学顺序正常')
  await click('item0');await click('use')
  ok((await state()).run.p[0].known[0]==='ELIXIR','验真镜')
  await click('drink')
  await p.waitForSelector('.game[data-step="4"]')
  ok((await state()).run.turns===1,'自饮甘露再行动')
  await click('item0');await click('use')
  ok((await state()).run.power===2,'浓缩剂加倍')
  await click('force')
  await p.waitForFunction(()=>JSON.parse(saved).run.turns===2)
  ok((await state()).run.p[1].hp<=1,'强喂紫焰')
  await wait(2400)
  ok(await p.evaluate(()=>['glass','elixir','item','hex'].every(n=>events.some(e=>e[0]===n+'.wav'&&!e[1]))),'四种战斗音效真实播放')
  await exerciseResults(game)
  await variants(gifts)
  await checkpoints()
  ok(!report.consoleErrors.length&&!report.pageErrors.length&&!report.failedRequests.length,'无控制台错误、页面异常、请求失败')
}
test().then(()=>report.status='passed').catch(async e=>{
  report.status='failed';report.failure=String(e);console.error(e);process.exitCode=1
  if(p && !p.isClosed()){console.log(await p.evaluate(()=>[bgm.paused,bgm.currentTime,events.slice(-12)]));console.log(await p.locator('body').innerText());await shot('failure')}
}).finally(async()=>{
  if(b)await b.close()
  if(report.status==='passed' && fs.existsSync(dir+'failure.png'))fs.unlinkSync(dir+'failure.png')
  report.assertions=report.passed.length
  fs.writeFileSync(dir+'report.json',JSON.stringify(report,null,2))
  console.log(report.status,report.assertions)
})

async function exerciseResults(game){
  await get('claim').waitFor()
  ok((await state()).run.wins===1 && await inside(),'第一幕胜利和遗物页')
  await shot('07-relics')
  await click('claim')
  await p.waitForSelector('.game[data-phase="PLAYER_TURN"] .drink:enabled')
  ok((await state()).run.act===2 && (await state()).run.relics.length===2 && await inside(),'第二幕竖屏')
  await checkDock('对局竖屏')
  await shot('02-duel-portrait')
  await p.setViewportSize({width:844,height:390})
  await wait(350)
  ok(await inside() && await p.locator('body.wide').count(),'对局横屏胶囊')
  await checkDock('对局横屏')
  await shot('06-duel-landscape')
  await p.evaluate(()=>{window.split=true;window.dispatchEvent(new Event('resize'))})
  await wait(150)
  ok(await inside(62),'分散按钮避让')
  await click('item0')
  ok(await p.locator('.notice .ladder').isVisible(),'道具弹窗显示阶梯')
  await shot('08-item')
  await click('ladder')
  await click('close')
  await p.evaluate(()=>window.split=false)
  await p.setViewportSize({width:390,height:844})
  // Deliberately lose by taking poison. All transitions are real UI input.
  for(let i=0;i<36;i++){
    await p.waitForSelector('.game .drink:enabled, .victory .verdict, .game[data-phase="REVEAL_RACK"] .rack',{timeout:30000})
    if(await p.locator('.verdict').count())break
    const s=(await state()).run
    if(s.phase==='REVEAL_RACK'){await click('skip');continue}
    await click(s.q[0]==='HEX'?'drink':'force')
  }
  await get('revive').waitFor()
  await wait(200)
  await p.waitForSelector('.followCard')
  ok(await p.evaluate(()=>guideSeen==='1') && (await state()).xhs_follow_guide_seen_v1,'首局结束自动引导并保存标记')
  await click('close')
  const end=await state()
  await checkBroadcast()
  ok(end.run.winner===1 && await inside(),'真实点击战败结算')
  ok(await p.locator('.follow').innerText()==='作者主页还有更多免下载小游戏，点右上角可关注追更','角落软提醒')
  ok((await called('model'))[0]==='DeepSeek-V4.1-Flash-1017' && (await p.locator('.verdict').innerText()).includes('杯子'),'AI 评语')
  await shot('04-result-ai')
  ok(await p.evaluate(()=>['win','lose'].every(n=>events.some(e=>e[0]===n+'.wav'&&!e[1]))),'胜负音效')
  ok((await called('submitScore')).map(x=>x.board).join()==='1,2','双榜上报')
  ok((await called('setKeepScreenOn')).map(x=>x.keepScreenOn).join()==='true,false' && (await called('setCloseRetentionEnabled'))[0].enabled,'常亮和关闭挽留')
  ok(await p.evaluate(()=>{const a=calls.filter(x=>x[0]==='vibrateShort');return a.length>1&&a.every((v,i)=>!i||v[2]-a[i-1][2]>=65)}),'震动节流')
  await click('tip')
  ok((await called('rewardAuthor')).length===1 && JSON.stringify(end)===JSON.stringify(await state()),'赞赏无权益')
  await click('poster')
  const pixels=()=>p.locator('.print canvas').evaluate(c=>[c.width,c.height,c.toDataURL().length])
  let size=await pixels()
  ok(size[0]===1080 && size[1]===1350 && size[2]>120000,'指定像素海报可导出')
  await click('format')
  size=await pixels()
  ok(size[0]===1080 && size[1]===1440,'标准 3:4 海报')
  ok(await inside(),'海报及四个分享操作安全区')
  await shot('05-poster')
  await p.locator('.print canvas').evaluate(c=>c.toDataURL()).then(url=>fs.writeFileSync(dir+'poster-3x4.png',Buffer.from(url.split(',')[1],'base64')))
  await click('note')
  await click('friend')
  await click('comment')
  await click('album')
  const msg=(await called('interactionOpenApi'))[0]
  ok((await called('postNote'))[0].mediaInfo.image_resources[0].url.includes('card.png') && (await called('share'))[0].type==='image','笔记和图片分享')
  const snapshot=msg.payload.miniToolSnapshotInfo
  ok(msg.payload.action==='post_comment' && JSON.parse(snapshot).seed===game.origin && Buffer.byteLength(snapshot)<2048,'评论挑战携带初始种子')
  ok((await called('saveMediaToPhotosAlbum'))[0].items[0].type==='image','相册保存')
  await p.evaluate(()=>window.denied=true)
  await click('album')
  await wait(180)
  ok((await p.locator('.feedback').innerText()).includes('未保存') && !(await called('saveImageToPhotosAlbum')).length,'拒绝授权不重复请求')
  await p.evaluate(()=>delete xhs.miniTool.saveMediaToPhotosAlbum)
  await click('album')
  ok((await called('saveImageToPhotosAlbum')).length===1,'兼容相册回退')
  await click('close')
  await click('revive')
  const back=await state()
  ok(back.run.p[0].hp===back.run.p[0].max && back.run.revived && back.life===0 && back.run.phase!=='END','满血复活并扣除一次')
  await open({snapshot},back)
  await click('challenge');await click('replaceRun');await click('mixNow');await p.waitForSelector('.game[data-step="2"]')
  ok((await state()).run.origin===game.origin && (await state()).run.seed===game.seed && (await state()).run.q.join()===game.q.join() && (await state()).run.act===1,'评论回流同种子')
  await open({ai:'deny'},end)
  await click('play')
  ok((await p.locator('.verdict').innerText()).includes('验真镜'),'AI 未加白使用本地评语')
  await p.setViewportSize({width:844,height:390})
  await wait(250)
  ok(await inside(),'横屏结算避让')
  ok(!await p.locator('.followCard').count(),'重启进入结算不重复引导')
  await checkBroadcast()
  await shot('09-result-wide')
  await click('comment')
  await click('note')
  ok((await called('interactionOpenApi')).length===1 && (await called('postNote')).length===1,'结算双主按钮直达原评论与笔记接口')
  await click('home')
  await click('daily');await click('goDaily')
  const daily=(await state()).run
  await click('settings');await click('home')
  await click('daily');await click('goDaily');await click('replaceRun')
  ok((await state()).run.seed===daily.seed && daily.origin>0,'同日固定种子')
  await click('settings');await click('home')
  await click('endless');await click('replaceRun')
  ok((await state()).run.mode==='endless','无尽开局')
}
async function variants(gifts){
  const old={...gifts,shareDay:'2025-01-01'}
  await open({cloud:old,snapshot:'bad'})
  ok(await get('ladder').innerText().then(x=>x.includes('0/3')) && !await get('challenge').count(),'跨日重置和损坏快照回首页')
  await click('day');await click('collect')
  ok((await state()).glow && (await state()).gold===old.gold+5 && await get('collect').isDisabled(),'云端恢复、外观永久、签到防重复')
  await click('close')
  await p.evaluate(()=>window.rankError=2002)
  await click('ranks')
  await p.waitForSelector('.ranking:has-text("药剂师")')
  ok((await called('getRankList')).length===2 && (await p.locator('.ranking').innerText()).includes('第 2 名'),'2002 退避和 EXACT')
  await click('board2')
  ok((await p.locator('.ranking').innerText()).includes('2040'),'炼金积分榜')
  await click('board1')
  ok((await called('getRankList')).length===3,'榜单缓存')
  for(const [period,status] of [['day','未参与'],['week','500+'],['month','本期暂无成绩']]){
    await click('rank-'+period)
    ok((await p.locator('.ranking').innerText()).includes(status),period+' 排行状态')
  }
  ok((await called('updateCloudStorage')).length===1,'云档整行更新')
  await p.evaluate(()=>window.rankError=2009)
  await click('board2');await click('rank-day')
  ok((await called('getRankList')).length===7,'2009 降频')
  await open({readFail:true})
  await click('settings');await click('sfx');await click('close')
  ok(!(await called('setStorage')).length,'读取失败不覆盖')
  await p.evaluate(()=>window.rankError=1005)
  await click('ranks')
  ok(!await get('ranks').count(),'1005 隐藏榜单')
  await open({version:9450000})
  await click('settings');await click('music');await click('close')
  ok(!(await called('getStorage')).length && !(await called('setStorage')).length && !await get('ranks').count(),'低版本降级')
  await open({},gifts)
  await click('settings')
  await click('music')
  await click('sfx')
  await open({},await state())
  await click('settings')
  ok(await p.evaluate(()=>bgm.paused && !events.length),'重启保留静音设置')
  await open({offline:true})
  await click('endless')
  await get('drink').waitFor()
  ok(await p.locator('.game').count()===1,'无宿主免费开局')
  await open({},{...gifts,count:0})
  await p.clock.install()
  await click('ladder')
  await p.evaluate(()=>window.response='timeout')
  await click('friend')
  await p.clock.fastForward(20500)
  await p.clock.fastForward(1000)
  ok((await state()).count===0 && await get('friend').isEnabled() && (await get('ladder').innerText()).includes('0/3'),'超时及迟到回调不发奖，按钮解锁')
}

async function checkpoints(){
  const rounds=require('./rounds.cjs')
  report.rules={}
  for(const [mode,out] of Object.entries(rounds)){
    const {checkpoint,...summary}=out
    report.rules[mode]=summary
  }
  const base={version:1,done:true,signed:true,motion:true}
  await open({seen:'1',ai:'timeout',version:9532000},{...base,run:rounds.story.checkpoint})
  await click('play')
  ok((await state()).run.act===4,'交付内核四幕对局存档恢复')
  await click('force')
  await get('ending').waitFor()
  ok((await state()).run.wins===4 && (await state()).unlocked===1 && await inside(),'第四幕胜利和进阶')
  ok(!await get('tip').count() && !(await called('setCloseRetentionEnabled')).length,'9.53.2 隐藏赞赏且不挽留')
  await wait(3600)
  ok((await p.locator('.verdict').innerText()).includes('手稳'),'AI 超时保留本地评语')
  await shot('10-finale')
  await click('ending')
  await shot('13-epilogue')
  ok(await p.locator('.ending img.vanquished').evaluateAll(nodes=>nodes.length===4 && nodes.every(img=>img.complete && img.naturalWidth>0)),'终章四位大师头像全部解码')
  await open({seen:'1',version:9533000},{...base,run:rounds.endless.checkpoint})
  await click('play')
  ok((await state()).run.stake===10 && await inside(),'无尽加倍选择')
  await shot('11-stake')
  await click('stake')
  for(let i=0;i<16;i++){
    await p.waitForSelector('.game .drink:enabled, .victory .choices, .game[data-phase="REVEAL_RACK"] .rack',{timeout:30000})
    const s=(await state()).run
    if(s.phase==='STAKE')break
    if(s.phase==='RELIC_PICK'){await click('claim');continue}
    if(s.phase==='REVEAL_RACK'){await click('skip');continue}
    await click(s.q[0]==='HEX'?'force':'drink')
  }
  ok((await state()).run.stake===20,'无尽筹码翻倍')
  await click('cash')
  ok((await state()).gold>=20 && await get('tip').count() && (await called('setCloseRetentionEnabled')).length===1,'无尽收取及 9.53.3 赞赏挽留')
  await open({offline:true})
  await p.setViewportSize({width:667,height:375})
  await wait(180)
  await shot('12-home-wide')
  await click('play');await click('skipPact');await click('mixNow')
  await p.waitForSelector('.game[data-step="2"]')
  await click('item0');await click('use')
  ok(await p.locator('.drink.spot').count()===1,'无 SDK 横屏教学使用道具')
}

async function checkDock(label){
  ok(await p.evaluate(async()=>{
    const c=(await xhs.miniTool.getWindowInfo()).menuButtons.capsule
    const all=[...document.querySelectorAll('.dock button,main button')].filter(n=>n.checkVisibility())
    return all.filter(n=>n.closest('.dock')).every(n=>{
      const r=n.getBoundingClientRect()
      return r.left>=5 && r.right<c.left && r.top>=18 && r.bottom<=document.querySelector('#stage').getBoundingClientRect().top &&
        all.every(m=>{const b=m.getBoundingClientRect()
          return m===n || r.bottom<=b.top || r.right<=b.left || r.left>=b.right || r.top>=b.bottom})
    }) && document.querySelector('[data-do=more]').checkVisibility()
  }),label+' 更多游戏避让原生胶囊、设置与 HUD')
}
async function checkBroadcast(){
  ok(await p.evaluate(()=>{
    const buttons=[...document.querySelectorAll('main .broadcast button')]
    if(buttons.map(n=>n.textContent).join('|')!=='评论区晒战报|分享笔记' || buttons.some(n=>n.disabled))return false
    const [a,b]=buttons.map(n=>n.getBoundingClientRect())
    return a.right<b.left && a.top===b.top && a.height>30 && document.elementFromPoint(a.x+10,a.y+10).dataset.do==='comment' &&
      document.elementFromPoint(b.x+10,b.y+10).dataset.do==='note'
  }),'评论和笔记并排可点击')
}
async function followGiftTests(){
  const key='xhs_follow_gift_claimed_v1'
  const primary=()=>p.locator('.followCard .amber')
  const claimed='见面礼已领取'
  const live=()=>p.evaluate(()=>JSON.parse(render_game_to_text()))
  for(const wide of [false,true]){
    const label=wide?'横屏':'竖屏'
    await open({hd:true})
    if(wide)await p.setViewportSize({width:844,height:390})
    await click('follow')
    const third=p.locator('.perks>div').nth(2)
    ok((await third.textContent())==='🎁 关注就送100金币+随机道具' &&
      await primary().innerText()==='我已点右上角关注 · 领见面礼' &&
      (await p.locator('.giftLinks button').allInnerTexts()).join('|')==='输入主页兑换码|稍后关注',label+' 关注就送、主按钮及双轻链')
    const before=await live()
    await click('followGift')
    await p.waitForSelector('.followCard .received')
    const after=await live(),local=await state()
    ok(after.gold===before.gold+100 && after.supply===before.supply+1 && after.shares===before.shares &&
      local.gold===after.gold && local.supply===after.supply && local[key]===true &&
      (await p.locator('.giftBalance').innerText()).includes('100') && (await p.locator('.giftBalance').innerText()).includes('×1') &&
      await primary().innerText()===claimed && !(await called('rewardAuthor')).length,label+' 实际金币 +100、下局道具 +1、HUD 刷新，独立于赞赏和分享')
    ok(await inside() && await p.locator('.followCard').evaluate(n=>n.scrollHeight<=n.clientHeight+1 && n.scrollWidth<=n.clientWidth+1 &&
      [...n.querySelectorAll('button')].every(b=>{const r=b.getBoundingClientRect();return document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)===b})),label+' 已领取状态无滚动、无遮挡')
    await shot(wide?'follow-gift-claimed-wide':'follow-gift-claimed')
    await p.waitForFunction(()=>giftClaimed==='1' && calls.some(c=>c[0]==='addCloudStorage'))
    const cloud=(await called('addCloudStorage'))[0].items[0].content
    ok(cloud[key] && cloud.gold===100 && cloud.supply===1 && !cloud.claims.length,label+' 独立本地标记和完整云端存档')
    await click('close');await click('follow')
    ok(await primary().innerText()===claimed,label+' 再开显示已领')
    ok(await primary().isDisabled(),label+' 已领取主按钮禁用')
    await click('redeem')
    ok(await p.locator('.redeemCard').isVisible() && (await live()).gold===100 && (await live()).supply===1 &&
      (await called('setStorage')).length===2,label+' 已领后保留兑换入口且不重发')
    if(wide)continue
    await exchange('LAURA666')
    ok((await state()).gold===220 && (await state()).supply===2 && (await state())[key],'兑换码与关注礼可叠加')
    for(const [name,opts,data] of [['本地',{},local],['仅云档',{cloud},null],['独立标记',{gift:'1'},{version:1,gold:7}],
      ['旧云档已领',{cloud},{version:1,gold:7,stamp:cloud.stamp+1}]]){
      await open(opts,data)
      await click('follow')
      ok(await primary().innerText()===claimed && (await live()).gold===(data||cloud).gold &&
        (await live()).supply===((data||cloud).supply||0),name+' 恢复领取记录且不重复入账')
      if(name==='仅云档'){
        const restored=await state()
        ok(restored && restored[key] && await p.evaluate(()=>giftClaimed==='1'),'云端领取记录和余额自动保存到本机')
        await open({cloudDeny:true},restored)
        await click('follow')
        ok(await primary().innerText()===claimed && (await live()).gold===100 && (await live()).supply===1,'云档恢复后离线重启仍有原奖励且不能重领')
      }
      if(name==='本地'){
        const synced=(await called('addCloudStorage'))[0].items[0].content
        ok(synced[key] && synced.gold===100 && synced.supply===1,'本地已领且云档缺失时自动补传')
      }
    }
    await open({},local)
    await click('play');await click('skipPact')
    const item=(await state()).run.extraItem
    await click('mixNow');await p.waitForSelector('.game[data-step="2"]')
    const next=await state()
    ok(item && next.run.p[0].bag.length===5 && next.run.p[0].bag[4]===item && next.supply===0 && next[key],'下局多发一件随机道具，扣除一份库存')
    await open({cloud},next);await click('follow')
    ok(await primary().innerText()===claimed && (await live()).supply===0,'用后重启不补发')
  }
  await open({delay:350},{version:1,gold:17,supply:2})
  await click('follow');await click('followGift')
  ok(await get('followGift').isDisabled() && (await live()).gold===17,'写入中防连点，不提前显示到账')
  await click('close');await click('follow')
  await p.waitForSelector('.followCard .received')
  ok((await state()).gold===117 && (await state()).supply===3,'慢写入关闭重开只增发一次')
  await open()
  await p.evaluate(()=>window.writeFail=true)
  await click('follow');await click('followGift')
  ok(!(await state()) && (await live()).gold===0 && (await live()).supply===0 && await get('followGift').isEnabled() &&
    !(await called('addCloudStorage')).length,'存档失败不发奖、不标记，可重试')
  await p.evaluate(()=>window.writeFail=false)
  await click('followGift')
  ok((await state()).gold===100 && (await state()).supply===1,'存档恢复后重试仅到账一次')
  await open({delay:650,cloud:{version:1,gold:10}})
  await click('follow');await click('followGift');await click('redeem');await exchange('LAURA666')
  await p.waitForFunction(()=>saved && JSON.parse(saved).claims.includes('starter'))
  await p.waitForFunction(()=>calls.some(c=>c[0]==='updateCloudStorage' && c[1].items[0].content.claims.includes('starter')))
  const merged=(await called('updateCloudStorage')).pop().items[0].content
  ok((await state()).gold===230 && (await state()).supply===2 && merged.gold===230 && merged.supply===2 && merged[key],
    '领取写入期间兑换，排队存档和已有云档均保留两份奖励')
}
async function clubTests(){
  for(const wide of [false,true]){
    const label=wide?'横屏':'竖屏'
    await open({hd:true})
    if(wide){await p.setViewportSize({width:844,height:390});await p.waitForSelector('body.wide')}
    await checkDock(label+'首页')
    await click('more')
    ok(await p.locator('.book > div').nth(6).textContent()==='超级变色龙躲猫猫涂鸦鸦游戏 · 横屏3D单机捉迷藏',label+' 第七项名称和副标')
    ok(await p.locator('.book').count()===8 && await p.locator('.current b').innerText()==='当前在玩' &&
      (await p.locator('.current').innerText()).includes('炼金魔药轮盘') && await inside() &&
      await p.locator('.moreCard').evaluate(n=>n.scrollHeight<=n.clientHeight+1),label+' 八款与唯一当前标记，整卡可见')
    await shot(wide?'more-wide':'08-more-games-redeem')
    await click('follow')
    ok(await p.evaluate(async()=>{
      const c=(await xhs.miniTool.getWindowInfo()).menuButtons.capsule
      const r=document.querySelector('.halo').getBoundingClientRect(),a=document.querySelector('.arc path')
      const point=a.getPointAtLength(0).matrixTransform(a.getScreenCTM())
      const near=(a,b)=>Math.abs(a-b)<.8
      return near(r.left+r.width/2,c.left+c.width*.27) && near(r.top+r.height/2,c.top+c.height*.5) &&
        near(point.x,c.left+c.width*.27) && near(point.y,r.bottom) && a.getBoundingClientRect().width>90 &&
        getComputedStyle(document.querySelector('.halo'),'::after').animationName==='beckon'
    }),label+' 脉冲圆环中心、SVG 箭尖精确对齐胶囊和环下沿')
    ok(await inside() && await p.evaluate(()=>{
      const n=document.querySelector('.followCard'),card=n.getBoundingClientRect()
      return n.scrollHeight<=n.clientHeight+1 && [...document.querySelectorAll('.aim strong,.arc')].every(el=>{
        const r=el.getBoundingClientRect()
        return r.x>=0 && r.right<=innerWidth && r.bottom<=innerHeight && (r.bottom<=card.top || r.left>=card.right)
      })
    }),label+' 关注卡全显且不挡箭头和旁白')
    await shot(wide?'follow-wide':'07-follow-guide')
    await click('close')
    ok(!await p.locator('.followCard').count() && await get('play').isVisible(),label+' 稍后关注关闭')
    await click('follow');await click('redeem')
    ok(await p.getByPlaceholder('输入作者主页获取的兑换码').count()===1 && !/laura|vip666|xhs2026|gift2026/i.test(await p.locator('body').innerText()),label+' 主页入口与隐藏码值')
    await exchange(' laura666 ')
    const first=await state()
    ok(first.gold===120 && first.supply===1 && /成功/.test(await message()) && (await p.locator('.wallet').innerText()).includes('120'),label+' 兑换金币与下局道具到账')
    await shot(wide?'redeem-wide':'redeem-success')
    await exchange('LAURA666')
    ok(/已领取/.test(await message()) && (await state()).gold===120 && (await state()).supply===1,label+' 重复兑换无奖励')
    await exchange('BAD')
    ok(/兑换码错误/.test(await message()) && (await state()).gold===120,label+' 错误码反馈')
    if(wide)continue
    for(const [code,total] of [['LAURA888',320],['XHS2026',470],['VIP666',620],['GIFT2026',870]]){
      await exchange(code)
      ok((await state()).gold===total && /成功/.test(await message()),'累计金币 '+total)
    }
    const updated=await state()
    ok(updated.life===1 && updated.rare===1 && updated.night && updated.nightUnlocked && updated.count===0,'甘露、稀有遗物、外观与分享独立')
    await p.waitForFunction(()=>calls.some(c=>c[0]==='updateCloudStorage' && c[1].items[0].content.claims.length===5))
    const cloud=(await called('updateCloudStorage')).pop().items[0].content
    await open({},updated)
    await click('more');await click('redeem');await exchange('laura666')
    ok(/已领取/.test(await message()) && (await state()).gold===870,'本地重启限领')
    await open({cloud})
    await click('more');await click('redeem');await exchange('laura666')
    ok(/已领取/.test(await message()) && (await p.locator('.wallet').innerText()).includes('870'),'仅云档恢复限领与余额')
    await click('close');await click('settings');await click('skin')
    ok(await get('night').isEnabled(),'外观可选')
    await click('skin0');await click('night');await click('close')
    await click('play');await click('skipPact');await click('mixNow')
    await p.waitForSelector('.game[data-step="2"]')
    const next=await state()
    ok(next.run.p[0].bag.length===5 && next.run.relics.length===1 && next.supply===0 && next.rare===0 && next.life===1 &&
      await p.locator('body.night .game .tray').count()===1,'下局多一件道具、稀有遗物生效、甘露保留、暗夜金纹上桌')
    await shot('night-table')
  }
  await open({insets:true})
  await click('follow')
  for(const [width,height] of [[320,568],[375,667],[667,375],[740,390],[844,390],[894,401],[932,430],[1280,720]]){
    await p.setViewportSize({width,height})
    await wait(180)
    ok(await p.evaluate(()=>{
      const card=document.querySelector('.followCard'),r=card.getBoundingClientRect()
      const ring=document.querySelector('.halo').getBoundingClientRect()
      const target=innerWidth-111+96*.27
      return Math.abs(ring.x+ring.width/2-target)<.8 && card.scrollHeight<=card.clientHeight+1 &&
        [...document.querySelectorAll('.aim strong,.arc')].every(n=>{
          const b=n.getBoundingClientRect()
          return b.x>=0 && b.right<=innerWidth && (b.left>=r.right || b.bottom<=r.top)
        })
    }),width+'×'+height+' 旋转重算及不同胶囊位置下引导无重叠、无滚动')
  }
  await open({offline:true})
  await click('follow')
  ok(await p.locator('.halo').evaluate(n=>{const r=n.getBoundingClientRect();return r.right<innerWidth && r.left>innerWidth-110 && r.top>=0 && r.bottom<70}),'无宿主安全位')
}
async function exchange(code){
  await p.locator('.redeemCard input').fill(code)
  await click('exchange')
}
function message(){return p.locator('.redeemCard [role=status]').innerText()}

async function socialTests(){
  const live=()=>p.evaluate(()=>JSON.parse(render_game_to_text()))
  const wallet=async()=>{
    const {gold,supply,life,rare,shares}=await live()
    return [gold,supply,life,rare,shares].join(',')
  }
  const respond=r=>p.evaluate(x=>window.response=x,r)
  const cloudRow=async name=>(await called(name)).pop().items[0].content
  const cycle=async (event,ms)=>{
    const toggle=hidden=>p.evaluate(({event,hidden})=>{
      if(event==='visibility'){
        Object.defineProperty(document,'hidden',{configurable:true,value:hidden})
        document.dispatchEvent(new Event('visibilitychange'))
      }else window.dispatchEvent(new Event(hidden?'blur':'focus'))
    },{event,hidden})
    await toggle(true);await wait(ms);await toggle(false)
  }
  await open()
  await checkBroadcast()
  ok(await inside() && await p.locator('meta[name=version]').getAttribute('content')==='1.0.2','竖屏首页版本与安全区')
  await shot('v102-home')
  for(const [k,r] of [['note','cancel'],['comment',{routed:true,data:{isCanceled:true}}],['note','draft'],
    ['note',{errMsg:'postNote:ok',status:'opened'}],['comment',{routed:false}],['comment',{}],['note','reject'],['note',{errMsg:'postNote:ok',data:{success:false}}]]){
    await respond(r);await click(k)
    ok(await wallet()==='0,0,0,0,0' && !await state(),k+' 未发奖 '+JSON.stringify(r))
  }
  await respond('success')
  await p.evaluate(()=>window.writeFail=true)
  await click('comment')
  ok(await wallet()==='0,0,0,0,0' && !await state(),'分享存档失败无虚增')
  await p.evaluate(()=>window.writeFail=false)
  await click('comment')
  const {payload,saveToAlbum}=(await called('interactionOpenApi')).pop()
  ok(payload.action==='post_comment' && payload.content && !saveToAlbum && payload.media_bean[0].media_type==='image' &&
    payload.media_bean[0].cover_image_url==='xhsfile://temp/card.png' && JSON.parse(payload.miniToolSnapshotInfo).mode==='daily' &&
    await wallet()==='0,1,0,0,1','首页评论携带图片及有效挑战，第一档补给')
  await click('note')
  const note=(await called('postNote')).pop()
  ok(note.pageType==='photo_publish' && note.title && note.content && note.mediaInfo.image_resources[0].url==='xhsfile://temp/card.png' &&
    await wallet()==='0,1,1,0,2','首页笔记带标题、正文及临时图片，第二档甘露')
  await click('comment')
  await p.waitForFunction(()=>calls.some(([k,v])=>k==='updateCloudStorage' && v.items[0].content.count===3))
  const full=await state(),cloud=await cloudRow('updateCloudStorage')
  ok(await wallet()==='0,1,1,1,3' && /^\d{4}-\d\d-\d\d$/.test(full.shareDay) && cloud.shareDay===full.shareDay &&
    cloud.count===3 && cloud.rare===1,'第三档秘宝，日期与三次上限写入本地和云档')
  await click('note')
  ok(JSON.stringify(full)===JSON.stringify(await state()) && await wallet()==='0,1,1,1,3','第四次成功分享增量为 0')
  await open({cloud},{...full,count:1,stamp:full.stamp+10})
  await click('comment')
  ok((await state()).count===3 && await wallet()==='0,1,1,1,3','旧云档较高次数合并后不重发')
  await open({cloud:{...cloud,stamp:full.stamp+10,count:1}},full)
  await click('note')
  ok((await cloudRow('updateCloudStorage')).count===3 && await wallet()==='0,1,1,1,3','新云档较低次数自动修复')
  await open({},{...full,shareDay:'2099-01-01'})
  await click('note')
  ok(await wallet()==='0,1,1,1,3','系统日期回退不重新开放奖励')
  await open({snapshot:payload.miniToolSnapshotInfo},{...full,shareDay:'2025-01-01'})
  ok(await get('challenge').isVisible() && (await live()).shares===0,'首页评论回流快照有效，跨日重置')
  await click('note')
  ok(await wallet()==='0,2,1,1,1','跨日重新从第一档发奖')
  await open({version:9480000})
  await checkBroadcast()
  await click('comment')
  ok(!(await called('interactionOpenApi')).length && (await called('saveImageToPhotosAlbum')).length===1 &&
    await p.evaluate(()=>pixels.join('x')==='1080x1350') && (await p.locator('.feedback').innerText()).includes('评论区贴图') &&
    await wallet()==='0,0,0,0,0','9.48 评论保存 1080×1350 并提示贴图，不计次')
  await p.evaluate(()=>delete xhs.miniTool.postNote)
  await click('note')
  ok((await called('saveImageToPhotosAlbum')).length===2 && await wallet()==='0,0,0,0,0','缺笔记接口存相册不计次')
  await open()
  await p.evaluate(()=>delete xhs.miniTool.interactionOpenApi)
  await checkBroadcast()
  await click('comment')
  ok((await called('saveImageToPhotosAlbum')).length===1 && !await state(),'新版本缺评论接口自动保存不发奖')
  await p.evaluate(()=>delete xhs.miniTool.writeTempFile)
  await click('note')
  ok((await called('saveImageToPhotosAlbum'))[1].filePath.startsWith('data:image/png;base64,') &&
    !await state(),'缺临时文件接口直接保存 PNG 不发奖')
  await open({offline:true})
  await checkBroadcast()
  await click('note')
  ok(await p.locator('.previewPanel img').evaluate(async n=>{await n.decode();return n.naturalWidth===1080 && n.naturalHeight===1350}),'无 SDK 可预览 4:5 战报')
  await open({delay:250})
  await cycle('blur',1250)
  await click('follow')
  await cycle('blur',300)
  ok(!await state() && await wallet()==='0,0,0,0,0','蒙层外切回及短暂失焦不发奖')
  await cycle('blur',1250)
  await p.evaluate(()=>{
    for(let i=0;i<8;i++){
      window.dispatchEvent(new Event('focus'))
      document.querySelector('[data-do=followGift]').click()
    }
  })
  await p.waitForSelector('.followCard .received')
  await p.waitForFunction(()=>calls.some(c=>c[0]==='addCloudStorage'))
  const gift=await state(),remote=await cloudRow('addCloudStorage')
  ok(gift.followGiftClaimed && remote.followGiftClaimed && await wallet()==='100,1,0,0,0' &&
    (await p.locator('.feedback').innerText()).includes('到账') && await get('followGift').isDisabled() &&
    await get('followGift').innerText()==='见面礼已领取','失焦 ≥1.2 秒自动到账，连点、重复 focus 只发一次')
  await cycle('visibility',1250)
  await wait(1150)
  await shot('v102-follow')
  ok(JSON.stringify(await state())===JSON.stringify(gift) && (await called('setStorage')).length===2 &&
    await wallet()==='100,1,0,0,0','二次切回增量及额外写入为 0')
  await open({cloud:remote},gift)
  await click('follow')
  await cycle('blur',1250)
  ok(await wallet()==='100,1,0,0,0' && await get('followGift').isDisabled() && !(await called('setStorage')).length,'重启及云同步后切回增量为 0')
  await open()
  await click('follow')
  await cycle('visibility',1250)
  await p.waitForSelector('.followCard .received')
  ok(await wallet()==='100,1,0,0,0','仅 visibilitychange 切回同样到账')
  const base={version:1,signed:true,done:true,motion:true,run:require('./rounds.cjs').story.checkpoint}
  await open({seen:'1'},base)
  await click('play');await click('force');await get('ending').waitFor()
  await checkBroadcast()
  await shot('v102-result')
  const end=await state()
  await click('comment');await click('note')
  ok((await state()).count===2 && (await state()).supply===1 && (await state()).life===1 &&
    JSON.parse((await called('interactionOpenApi'))[0].payload.miniToolSnapshotInfo).seed===end.run.origin &&
    (await called('postNote'))[0].content.includes('第 4 幕'),'竖屏结算双按钮直达并共享奖励')
  await open({version:9480000,seen:'1'},end)
  await click('play')
  await checkBroadcast()
  await click('comment')
  ok((await called('saveImageToPhotosAlbum')).length===1 && (await state()).count===0,'低版本结算双入口保留并降级')
}
