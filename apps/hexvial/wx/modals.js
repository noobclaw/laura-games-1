const headings={settings:'设置',privacy:'隐私与健康游戏提示',help:'玩法说明',daily:'每日挑战',check:'七日签到',
  relics:'遗物图鉴',rank:'微信好友连胜榜',share:'战绩海报',rule:'本幕规则',inspect:'对手道具',steal:'妙手套',replace:'开启挑战'}
function toggle(key,y){
  label(zh[key],52,y,17,ivory,203,'left')
  button(profile[key]?'已开启':'已关闭',241,y-20,94,40,()=>{profile[key]=!profile[key];save()},profile[key]?'green':'')
}
function slider(key,y){
  const mute=key+'Off'
  label(zh[key],53,y,17,gold)
  const adjust=x=>{
    profile[key]=clamp(Math.round((x-94)*100/148),0,100)
    sound.mix()
  }
  box(94,y-4,148,8,4,'#0c080d','#a47346')
  const width=profile[key]*1.48
  if(width)box(94,y-4,width,8,4,'#dfab4e')
  box(84+width,y-10,20,20,10,gold,'#612614')
  hit(80,y-23,173,46,save,'',adjust)
  button(profile[mute]?'静音':profile[key]+'%',257,y-20,83,40,()=>{
    profile[mute]=!profile[mute];sound.mix();save()
  },profile[mute]?'':'green')
}
function modalBody(m){
  const id=m.id
  switch(id){
    case 'settings':
      slider('music',261);slider('sfx',334)
      toggle('motion',407);toggle('icons',469)
      button('七日签到',56,521,278,46,()=>openPanel('check'))
      button('隐私与健康游戏提示',56,584,278,46,()=>openPanel('privacy'))
      button(zh.home,65,657,260,56,home,'primary')
      break
    case 'privacy':
      lines('本机保存对局进度、偏好设置和签到记录。清除游戏数据会丢失本机进度。\n\n好友榜通过微信云存储提交连胜成绩，在开放数据域中展示好友昵称和成绩。转发由你主动发起，可自行取消。\n\n请合理安排游戏时间，注意休息。游戏金币仅用于装扮桌布，不可兑现。',51,252,286,16,ivory,28)
      button('我知道了',73,638,244,55,popModal,'primary')
      break
    case 'help':
      ;['hex','elixir'].forEach((k,i)=>{
        vial(k.toUpperCase(),86,286+95*i,54)
        label(zh[k],143,267+i*95,20,i?gold:'#edb8ff',150,'left')
        label(zh[k+'Rule'],143,300+i*95,15,ivory,198,'left')
      })
      lines(zh.rules+'洗牌后从最左一瓶开始。\n'+zh.freeItems+'点击对手的道具也可查看说明。\n第三幕起和无尽模式中，剩余两颗宝石时心火禁锢，无法回血。',51,452,289,16,ivory,25)
      button(zh.replayTut,48,642,294,62,()=>enter(start({tutorial:1,practice:true})),'primary')
      break
    case 'check':{
      const got=profile.day>=day(),n=(profile.checks-(got?1:0))%7
      label('金币余额  '+profile.gold,195,252,21,gold)
      for(let i=0;i<7;i++){
        const x=i<4?45+77*i:83+77*(i-4), y=i<4?289:409
        const done=i<n||got&&i===n
        panel(x,y,69,105,11,i===n?'#075145':'#271b25')
        label('第'+(i+1)+'天',x+34,y+21,14)
        icon('daily',x+34,y+50,30)
        label((done?'✓ ':'+')+(i+1)*5,x+34,y+82,17,done?mint:gold)
      }
      label('每日一次 · 累计七天后重新开始',195,551,14)
      if(!got)button('领取金币',69,594,252,59,collect,'primary')
      else {
        label('今日已领取',195,606,21,mint)
        if(ads.adsAvailable&&profile.double!==day())button('观看视频 · 签到双倍',68,646,254,48,doubleCheck,'green')
      }
      break
    }
    case 'daily':
      icon('daily',195,298,111)
      label(day().replace(/-/g,'  ·  '),195,388,24,gold)
      label('每日连胜  '+profile.streak+'  场',195,434,19,mint)
      label('同日同题，四幕全胜计入连胜',195,479,15)
      button('开始挑战',60,536,270,66,()=>launch('daily'),'primary')
      button('七日签到',100,633,190,46,()=>openPanel('check'))
      break
    case 'replace':
      label(zh.replace,195,366,17,ivory,289)
      button('确认开始',71,452,248,62,()=>launch(m.mode,true),'primary')
      button('取消',103,556,184,46,popModal)
      break
    case 'rule':
      portrait(run.act-1,195,307,68)
      label(zh['rule'+(run.act-1)],195,419,24,gold)
      lines(zh['law'+(run.act-1)].replace('🔥','焰印')+'。'+[
        '双方按普通规则对决。','对手每盘额外获得一张星象卷轴。','对手濒危时紫焰伤害再加一。','对手开局带护符，濒危时获得浓缩剂。每三回合双方获得道具。'
      ][run.act-1],55,474,280,16,ivory,27)
      button('继续对局',75,642,240,54,popModal,'primary')
      break
    case 'inspect':
      icon('item'+ITEMS.indexOf(m.item),195,344,149)
      label(zh[m.item],195,476,26,gold)
      label(zh['e'+ITEMS.indexOf(m.item)],195,540,18)
      button('继续对局',75,642,240,54,popModal,'primary')
      break
    case 'steal':
      label('选一件对手的道具，立即使用',195,264,16,gold)
      run.p[1].bag.forEach((v,i)=>{
        const x=53+i%2*149,y=305+Math.floor(i/2)*94
        const ok=v!=='GLOVE'&&available(run,0,v)
        panel(x,y,135,83,9,ok?'#125545':'#281a26')
        icon('item'+ITEMS.indexOf(v),x+67,y+28,43)
        label(ok?zh[v]:'不可用',x+67,y+62,15)
        if(ok)hit(x,y,135,83,()=>{popModal();act('USE',{slot:selected,take:i})})
      })
      break
    case 'share':
      panel(42,246,306,337,12,'#261a22')
      image('share-banner',49,253,292,234)
      label(summary().daily?'每日同题  ·  '+day():'最高连胜  '+profile.best+'  场',195,518,19,gold)
      label('本局 '+run.wins+' 连胜   ·   '+run.turns+' 回合',195,553,16)
      button('转发给好友',64,628,262,61,()=>social.shareRecord(summary()),'primary')
      break
    case 'rank':
    case 'relics':{
      const rank=id==='rank'
      ;(rank?['最高连胜','每日连胜']:['遗物 '+profile.seen.length+'/24','桌布 · '+profile.gold+' 金币']).forEach((s,i)=>{
        button(s,46+i*154,226,143,43,()=>{
          m.tab=i;m.scroll=0
          if(rank)social.post({type:'switch',field:i?'dailyWins':'bestStreak'})
        },(m.tab||0)===i?'green':'')
      })
      if(rank){
        if(social.board)c.drawImage(social.board,45,292,300,376)
        else label('好友战绩暂不可用',195,440)
        label('上下滑动查看更多战绩',195,699,14,gold)
      } else {
        const stride=m.tab?98:92
        m.max=stride*(m.tab?9:24)-432
        c.save()
        rectPath(29,283,332,434,5);c.clip()
        const first=Math.floor(m.scroll/stride),firstHit=hits.length
        for(let i=first;i<Math.min(first+6,m.tab?9:24);i++){
          const y=284+i*stride-m.scroll
          if(!m.tab)relicCard(RELICS[i],y,profile.seen.includes(RELICS[i]))
          else{
            const own=profile.skins.includes(i), ad=!own&&ads.adsAvailable
            panel(42,y+3,306,85,10,cloths[i][1])
            label(cloths[i][0],99,y+46,17,gold)
            button(profile.skin===i?'使用中':own?'铺上':'50 金币',ad?149:199,y+23,ad?90:132,45,()=>skin(i,false))
            if(ad)button('视频解锁',243,y+23,95,45,()=>skin(i,true),'green')
          }
        }
        c.restore()
        // Trimming hit regions mirrors the scroll viewport's canvas clip.
        for(let i=firstHit;i<hits.length;i++){
          const b=hits[i],bottom=Math.min(717,b.y+b.h)
          b.y=Math.max(283,b.y)
          b.h=bottom-b.y
        }
        box(354,284+366*m.scroll/m.max,3,65,1,gold)
      }
      break
    }
  }
}
function drawPanel(){
  const m=modal()
  hits=[]
  shade('rgba(3,3,12,.72)')
  panel(20,146,350,597,20,gradient(146,597,'#163535','#0e1722','#161021'))
  const outside=()=>popModal()
  hit(-500,-500,1500,1500,outside,'outside')
  hit(20,146,350,597,()=>{},'panel')
  label(headings[m.id],179,187,23,gold,260)
  button('×',310,165,43,43,popModal)
  box(43,215,304,1,0,'#b48a52')
  modalBody(m)
}
