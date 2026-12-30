"""Render the original combat mix into stereo PCM in Chrome, with no output device."""
from pathlib import Path
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
sound=(root/'src/audio/sound.js').read_text('utf8')
events='unlockOK click undo error leak boss_leak boss spark solar frost blight arc prism blade beacon railgun caldera tempest cauldron hit death crit reaction upgrade sell rotate reroll wave meteor surge heal pulse fission win loss fusion draft'.split()
with sync_playwright() as pw:
    browser=pw.chromium.launch(channel='chrome',headless=True)
    page=browser.new_page()
    errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.on('console',lambda m:errors.append(m.text) if m.type=='error' else None)
    result=page.evaluate("""async events=>{
      const {min,max,floor}=Math, profile={music:65,sfx:80}
      let s={chapter:0,phase:'build'},modal=''
      const rate=24000
      let offline,pannerCount=0,sendRoutes=[]
      // Offline contexts queue their graph before the first render quantum.
      // Bypass only the suspended-device guard. All nodes and DSP run natively.
      class AudioContext {
        constructor(){
          offline=new OfflineAudioContext(2,rate*2,rate)
          return new Proxy(offline,{get(ctx,key){
            if(key==='state')return 'running'
            if(key==='createStereoPanner')return ()=>{
              pannerCount++
              return ctx.createStereoPanner()
            }
            const val=ctx[key]
            return typeof val==='function'?val.bind(ctx):val
          }})
        }
      }
      """+sound+"""
      // Check allocations and graph routing independently of the PCM energy tests.
      wake()
      const fixed=pannerCount
      if(!fixed||fixed>10)throw Error('unbounded stereo pool')
      const wet=['win','loss','fusion','draft','boss','meteor','surge','railgun','frost','reaction']
      const intercept=pan=>new Proxy(pan,{get(nodes,i){
        if(Number.isInteger(Number(i)))sendRoutes.push(pan===wetPans)
        return nodes[i]
      }})
      const wetPans=pans[1]
      pans=pans.map(intercept)
      for(const k of events){
        sound(k,4)
        if(sendRoutes.pop()!==wet.includes(k))throw Error('incorrect send for '+k)
      }
      const before=sendRoutes.length
      sounded.set('solar',-.18);sound('solar')
      if(before!==sendRoutes.length)throw Error('solar hiss stacking')
      for(let i=0;i<200;i++){sounded.delete('spark');sound('spark',i%9)}
      if(pannerCount!==fixed)throw Error('per-shot panner allocation')
      async function measure(event,x){
        audio=null;beat=0;intensity=0;nextNote=0;sounded.clear()
        wake()
        if(event==='music')music()
        else sound(event,x)
        const pcm=await offline.startRendering()
        const energy=[]
        for(const i of [0,1]){
          const samples=pcm.getChannelData(i)
          if(!samples.every(Number.isFinite))throw Error(event+' invalid PCM')
          energy.push(samples.reduce((sum,v)=>sum+v*v,0))
        }
        if(energy[0]+energy[1]<1e-6)throw Error(event+' silent')
        return energy
      }
      for(const event of events)await measure(event,4)
      const left=await measure('spark',0),right=await measure('spark',8)
      const musicPower=[]
      for(s.chapter=0;s.chapter<4;s.chapter++){
        s.phase='build';const a=await measure('music',4)
        s.phase='wave';s.bossWave=true;const b=await measure('music',4)
        musicPower.push([a[0],b[0]])
      }
      return {musicPower,left,right}
    }""",events)
    assert not errors,errors
    assert result['left'][0]>result['left'][1] and result['right'][0]<result['right'][1],result
    assert all(a!=b for a,b in result['musicPower'])
    assert len(set(a for a,b in result['musicPower']))==4
    print('PASS',len(events),'audible cues, fixed panners, wet/dry routing, solar cooldown, stereo positioning, four biome mixes, build and boss layers')
    print(result)
    browser.close()
