"""Real Chrome tests, including a two-page mock of the TapTap transport."""
from pathlib import Path
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread
import base64, os, runpy, shlex, subprocess, sys, tempfile, zipfile
from PIL import Image,ImageStat
from playwright.sync_api import sync_playwright

ROOT=Path(__file__).resolve().parents[1]
OUT=ROOT/'qa/evidence'
OUT.mkdir(parents=True,exist_ok=True)
portrait=dict(width=390,height=844)
landscape=dict(width=1280,height=720)
errors=[]
class Static(SimpleHTTPRequestHandler):
    def log_message(self,*args):pass

def watch(page):
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.on('console',lambda m:errors.append(m.text) if m.type=='error' else None)
    page.set_default_timeout(7000)
    return page

def click(p,k):
    p.wait_for_timeout(135)
    p.locator('[data-do="'+k+'"]').first.click()

def phase(p,name):
    p.wait_for_selector('main[data-phase="'+name+'"]')

def shot(p,name):
    p.wait_for_timeout(240)
    # Keep earlier release evidence intact while checking fresh regression captures.
    folder=OUT if name.startswith('v11_') else regression
    p.screenshot(path=folder/(name+'.png'))

def frame_rate(p,label):
    # Measure steady play after the viewport and backdrop have settled.
    p.wait_for_timeout(450)
    fps=p.evaluate("""()=>new Promise(resolve=>{
      const frames=[]
      function measure(t){frames.push(t)
       if(t-frames[0]<2200)requestAnimationFrame(measure)
       else resolve(1000*(frames.length-1)/(t-frames[0]))}
      requestAnimationFrame(measure)
    })""")
    print('Chrome rAF %s %.2f fps'%(label,fps),flush=True)
    return fps

def signing_bom():
    def wrapped(value):
        return '\ufeff \t'+value+'\r\n'
    def encoded(data):
        text=base64.b64encode(data).decode('ascii')
        return text[:8]+'\r\n'+text[8:]
    cert=b'\x00\xffsynthetic-certificate\x00'
    pem='-----BEGIN PRIVATE KEY-----\nsynthetic\n-----END PRIVATE KEY-----'
    # Exercise the actual Python command embedded in the Mac packaging script.
    shell=(ROOT/'platforms/steam/package_mac.sh').read_text('utf8')
    command=shlex.split(next(line for line in shell.splitlines() if 'base64.b64decode' in line))
    assert command[:2]==['python3','-c']
    with tempfile.TemporaryDirectory(dir=ROOT/'dist') as folder:
        path=Path(folder)/'identity.p12'
        subprocess.run([sys.executable,'-c',command[2],str(path)],check=True,
                       env=dict(os.environ,MAC_DEVID_P12=wrapped(encoded(cert))))
        assert path.read_bytes()==cert
    decode=runpy.run_path(str(ROOT/'tools/ios_testflight.py'))['signing_credentials']
    ids=dict(APPLE_TEAM_ID='team',ASC_API_ISSUER_ID='issuer',ASC_API_KEY_ID='key',IOS_CERT_PASSWORD='test pass')
    for key in (pem,pem.replace('\n','\\n'),encoded(pem.encode())):
        raw=dict(ids,IOS_DEV_CERT_P12=encoded(cert),ASC_API_KEY_P8=key)
        assert decode({k:wrapped(v) for k,v in raw.items()})==dict(ids,IOS_DEV_CERT_P12=cert,ASC_API_KEY_P8=pem.encode())
    print('PASS synthetic BOM + CRLF: Mac and iOS P12, PEM/escaped/base64 P8, IDs and password',flush=True)

def dynamic_island(browser,url):
    p=watch(browser.new_page(viewport=dict(width=393,height=852),locale='en-US'))
    payload='ios/www/' if (ROOT/'dist/ios/www/index.html').exists() else 'web/hexvial/'
    p.goto(url+payload)
    p.wait_for_selector('html[data-ready="hexvial-ready"] main.title')
    p.wait_for_timeout(1300)  # Past startup frames, load and the ready fallback.
    before=p.locator('main').bounding_box()
    assert before['height']>840,before
    p.evaluate("""() => {
      window.resizeCount=0
      window.addEventListener('resize',()=>window.resizeCount++)
      document.querySelector('#stage').style.inset='59px 0 34px 0'
    }""")
    p.wait_for_function("document.querySelector('main').getBoundingClientRect().height <= 759.1")
    shot(p,'iphone_dynamic_island')
    assert p.evaluate('window.resizeCount')==0
    assert p.locator('nav span').all_text_contents()==['Daily','Relics','Endless']
    boxes=p.evaluate("""() => Object.fromEntries(['main','.help','.gear','nav'].map(s=>{
      const {top,bottom,width,height}=document.querySelector(s).getBoundingClientRect()
      return [s,{top,bottom,width,height}]
    }))""")
    board=boxes['main']
    assert abs(board['height']-759)<.1 and abs(board['width']-390*759/844)<.1,boxes
    assert boxes['nav']['bottom']<=818 and min(boxes[k]['top'] for k in ('.help','.gear'))>=59,boxes
    assert p.locator('nav span').evaluate_all("""els=>els.every(e=>{
      const r=e.getBoundingClientRect()
      return r.height>0 && r.bottom<=818 && r.left>=0 && r.right<=393
    })""")
    assert p.evaluate("document.body.dataset.scene==='title' && getComputedStyle(document.body).backgroundImage.includes('title.png')")
    check_fit(p)
    if payload=='ios/www/':
        assert p.locator('.mode-lock').count()==2
        for selector in ('.trial-offer','[data-do="unlockModal"]'):
            offer=p.locator(selector)
            assert offer.is_visible(),selector
            box=offer.bounding_box()
            assert box and box['y']>=59 and box['y']+box['height']<=818,(selector,box)
            assert box['x']>=0 and box['x']+box['width']<=393,(selector,box)
            layout(p,selector,'.play')
            layout(p,selector,'nav')
        click(p,'daily')
        dialog=p.get_by_role('dialog')
        assert dialog.locator('[data-do="buyFull"]').is_visible()
        assert dialog.locator('[data-do="restoreFull"]').is_visible()
        check_fit(p)
        click(p,'close')
        assert dialog.count()==0 and p.locator('main.title .play').is_visible()
        print('PASS iOS trial locks, safe-area offer and Daily unlock dialog with purchase and restore',flush=True)
    p.close()
    print(f"PASS Dynamic Island {payload} 393x852, 0 window resizes, main {board['width']:.2f}x{board['height']:.2f}, "
          f"help/gear top {boxes['.help']['top']:.2f}/{boxes['.gear']['top']:.2f}, nav bottom {boxes['nav']['bottom']:.2f}",flush=True)

def stored(p):
    return p.evaluate('JSON.parse(localStorage.getItem("hexvial.v1"))')

def settings(p,index):
    click(p,'settings')
    click(p,'language')
    click(p,'lang'+str(index))

def check_fit(p):
    bad=p.evaluate("""Array.from(document.querySelectorAll('.fit,.info b,.card strong,.count,.winhead h1'))
      .filter(e=>e.scrollWidth>e.clientWidth+2 || e.getBoundingClientRect().right>innerWidth+1)
      .map(e=>e.textContent)""")
    assert not bad,bad

def chalice(name):
    with Image.open(regression/(name+'.png')) as shot_image:
        crop=shot_image.convert('RGB').crop((58,40,332,197))
        light=ImageStat.Stat(crop.convert('L')).mean[0]
        gold=sum(r>185 and g>110 and r>b*1.45 for r,g,b in zip(*[band.tobytes() for band in crop.split()]))/(crop.width*crop.height)
        assert light>70 and gold>.06,(name,light,gold)

def layout(p,first,second,gap=0):
    a=p.locator(first).first.bounding_box()
    b=p.locator(second).first.bounding_box()
    assert a and b,(first,second,a,b)
    dx=max(b['x']-a['x']-a['width'],a['x']-b['x']-b['width'])
    dy=max(b['y']-a['y']-a['height'],a['y']-b['y']-b['height'])
    assert max(dx,dy)+.1>=gap,(first,second,a,b)

def rival_tray(p,count):
    assert p.locator('.foe-bag button').count()==count
    for other in ('.rival','.gear','.tally','.rack'):
        layout(p,'.foe-bag',other,3)
    assert p.evaluate("""() => {
      const box=s=>document.querySelector(s).getBoundingClientRect()
      const b=box('.foe-bag'), stage=box('#stage')
      if(b.left<stage.left || b.right>stage.right || b.top<stage.top || b.bottom>stage.bottom)return false
      return Array.from(document.querySelectorAll('.foe-bag button')).every(btn=>{
        const r=btn.getBoundingClientRect()
        return r.width>28 && r.height>28 && r.top>=b.top && r.bottom<=b.bottom &&
          r.left>=b.left && r.right<=b.right && btn.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))
      })
    }"""),p.viewport_size

def track_impacts(p):
    p.evaluate("""() => {
      const main=document.querySelector('main')
      window.impacts=[]
      let lift=null,frames=0,stopped=false
      function count(){if(stopped){frames++;requestAnimationFrame(count)}}
      new MutationObserver(()=>{
        const vial=main.querySelector('.lift'),stamp=main.querySelector('.stamp')
        if(vial && !lift) lift={start:performance.now(),classes:vial.className}
        if(stamp && lift){
          stopped=main.classList.contains('still')
          frames=0
          if(stopped)requestAnimationFrame(count)
          impacts.push({...lift,ms:performance.now()-lift.start,stamp:stamp.textContent,
            shake:main.className,frames:0})
          lift=null
        }
        if(stopped && !main.classList.contains('still')){
          stopped=false
          impacts[impacts.length-1].frames=frames
        }
      }).observe(main,{attributes:true,attributeFilter:['class'],childList:true})
    }""")

def check_impacts(p,reduced):
    a,b=p.evaluate('impacts.slice(0,2)')
    assert 'self' in a['classes'] and '✦' in a['stamp'],a
    assert 'foe overcharged' in b['classes'] and '−2' in b['stamp'],b
    for entry in [a,b]:
        assert entry['ms']>=(195 if reduced else 655),entry
    if reduced:
        assert 'shake' not in b['shake'] and b['frames']==0 and b['ms']<700,b
    else:
        # The observer starts counting after the first frozen frame has been painted.
        assert 'shake-heavy' in b['shake'] and 11<=b['frames']<=12,b
    print('PASS suspense, charged critical, hitstop', 'reduced' if reduced else 'normal',
          round(a['ms']),round(b['ms']),'ms',flush=True)

def guided(p,step,target):
    p.wait_for_selector(f'main[data-step="{step}"] .spot[data-do="{target}"]')
    p.wait_for_function("document.querySelector('.pointer').getAnimations().length===0")
    failures=p.evaluate("""() => {
      const get=s=>document.querySelector(s), rect=s=>get(s).getBoundingClientRect()
      const errors=[], stage=rect('#stage'), spot=rect('.spot'), arrow=rect('.pointer svg')
      for(const s of ['.coach','.skipTut','.spot','.pointer svg','.count','.boost','.spot .medal']) {
        if(!get(s)) continue
        const r=rect(s)
        if(!r.width || !r.height || r.top<stage.top-.5 || r.left<stage.left-.5 ||
           r.bottom>stage.bottom+.5 || r.right>stage.right+.5) errors.push('clipped '+s)
      }
      for(const s of ['.coach','.spot','.skipTut']) {
        const el=get(s),r=rect(s)
        if(!el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))) errors.push('covered '+s)
      }
      if(Math.abs(arrow.left+arrow.width/2-spot.left-spot.width/2)>1 ||
         arrow.bottom>(get('.spot .medal')?rect('.spot .medal'):spot).top) errors.push('arrow')
      if(document.querySelectorAll('main button:enabled').length!==2 || get('.spot').disabled ||
         get('.skipTut').disabled) errors.push('lock')
      for(const label of document.querySelectorAll('.coach p span,.coach em'))
        if(label.getClientRects().length!==1) errors.push('wrapped action label')
      if(get('.spot').dataset.do==='use' && (!get('.coach em') || !get('.coach em').textContent.includes(get('.spot').textContent)))
        errors.push('wrong action highlighted')
      for(const s of ['.spot','.pointer svg','.count','.spot .medal','.vials .bottle:first-child']) {
        if(!get(s))continue
        const c=rect('.coach'),r=rect(s)
        if(Math.min(c.bottom,r.bottom)>Math.max(c.top,r.top) &&
           Math.min(c.right,r.right)>Math.max(c.left,r.left)) errors.push('coach overlaps '+s)
      }
      return errors
    }""")
    assert not failures,(p.viewport_size,step,target,failures)

def replay_tutorial(browser,url):
    p=watch(browser.new_page(viewport=portrait,reduced_motion='reduce'))
    p.add_init_script(path=ROOT/'tests/fake_tap.js')
    p.goto(url)
    assert p.locator('html').get_attribute('lang')=='zh-Hans'
    click(p,'play')
    click(p,'skipPact')
    assert not stored(p)['signed']
    guided(p,1,'mixNow')
    click(p,'skipTut')
    assert stored(p)['done'] and not stored(p)['run']['tutorial']
    click(p,'skip')
    phase(p,'PLAYER_TURN')
    click(p,'settings')
    click(p,'home')
    previous=stored(p)
    assert previous['run']['phase']=='PLAYER_TURN'
    click(p,'tutorial')
    shot(p,'tutorial_help_zh')
    click(p,'replayTut')
    click(p,'skipTut')
    phase(p,'TITLE')
    assert stored(p)==previous
    click(p,'tutorial')
    click(p,'replayTut')
    track_impacts(p)
    for step,target in [(1,'mixNow'),(2,'item0'),(2,'use'),(3,'drink'),(4,'item0'),(4,'use'),(5,'force')]:
        guided(p,step,target)
        assert p.locator('.pointer svg').evaluate("e=>getComputedStyle(e).animationName")=='none'
        if target!='use':shot(p,'tutorial_step'+str(step)+'_zh')
        else:shot(p,'tutorial_use'+str(step)+'_zh')
        p.set_viewport_size(landscape)
        p.wait_for_selector('body.wide')
        guided(p,step,target)
        if step in (1,5):shot(p,'landscape_tutorial'+str(step)+'_zh')
        p.set_viewport_size(dict(width=393,height=852))
        p.evaluate("document.getElementById('stage').style.inset='59px 0 34px 0'")
        p.wait_for_function("Math.abs(document.querySelector('main').getBoundingClientRect().height-759)<.1")
        guided(p,step,target)
        if step==3:shot(p,'iphone_tutorial3_zh')
        p.evaluate("document.getElementById('stage').style.inset=''")
        p.set_viewport_size(portrait)
        p.wait_for_function("document.querySelector('main').getBoundingClientRect().height===844")
        assert stored(p)==previous and p.evaluate("JSON.parse(stats['hexvial.v1'])")==previous
        click(p,target)
    p.wait_for_selector('.game.struck')
    assert '−2' in p.locator('.stamp').inner_text()
    check_impacts(p,True)
    phase(p,'TITLE')
    assert stored(p)==previous and p.evaluate("JSON.parse(stats['hexvial.v1'])")==previous
    click(p,'play')
    phase(p,'PLAYER_TURN')
    assert stored(p)['run']==previous['run']
    p.close()
    print('PASS zh-Hans replay, skip, save isolation, reduced motion and all 7 targets in portrait, landscape and late safe area',flush=True)

def audit_screens(browser,web,cn):
    for url in (web,cn):
        p=watch(browser.new_page(viewport=portrait,locale='en-US'))
        p.goto(url)
        click(p,'play')
        click(p,'skipPact')
        initial=stored(p)
        game=initial['run']
        game.update(act=4,mode='endless',tutorial=0,turn=0,phase='PLAYER_TURN',
                    q=['ELIXIR','HEX']*4,history=[],turns=9,wins=3)
        for side in game['p']:
            side.update(known=[None]*8,max=7,hp=6,ward=2)
        game['p'][0].update(frozen=True,bag=['GLOVE','WARD','CATALYST','CORK','LENS','HONEY','ORACLE','TRANSMUTE'])
        game['p'][1].update(bag=[])
        def resume(lang):
            initial['lang']=lang
            p.evaluate("x=>localStorage.setItem('hexvial.v1',JSON.stringify(x))",initial)
            p.reload()
            click(p,'play')
            phase(p,game['phase'])
        resume('zh-Hans' if url==cn else 'en')
        click(p,'item0')
        assert p.locator('.notice button').is_disabled()
        game['p'][1]['bag']=['GLOVE','WARD','CATALYST','SHACKLES','LENS','HONEY','ORACLE','CORK']
        resume('zh-Hans' if url==cn else 'en')
        rival_tray(p,8)
        click(p,'item4')
        assert p.locator('.vials .bottle').count()==8 and p.locator('.tray .slot').count()==8
        for pair in [('.health','.bell'),('.notice','.bell'),('.tray','.moves'),('.tray','.moves .medal')]:
            layout(p,*pair)
        shot(p,'tap_stress_zh' if url==cn else 'stress_8vials_8items')
        before=stored(p)
        click(p,'foe2')
        inspect=p.locator('.notice .fit')
        assert ('浓缩剂' if url==cn else 'Catalyst') in inspect.inner_text()
        assert inspect.evaluate("e=>e.scrollWidth<=e.clientWidth+1 && e.getClientRects().length===1")
        assert stored(p)==before
        if url==web:shot(p,'portrait_inspect')
        p.set_viewport_size(dict(width=393,height=852))
        p.evaluate("document.getElementById('stage').style.inset='59px 0 34px 0'")
        p.wait_for_function("Math.abs(document.querySelector('main').getBoundingClientRect().height-759)<.1")
        rival_tray(p,8)
        if url==web:shot(p,'iphone_rival_tray')
        p.evaluate("document.getElementById('stage').style.inset=''")
        p.set_viewport_size(landscape)
        p.wait_for_selector('body.wide')
        rival_tray(p,8)
        click(p,'item0')
        assert p.locator('.foe-bag .stealable').count()==7
        assert p.locator('[data-do=foe0]').is_disabled() and p.locator('[data-do=foe3]').is_enabled()
        for view in (landscape,portrait):
            p.set_viewport_size(view)
            p.wait_for_selector('body.wide' if view==landscape else 'body:not(.wide)')
            assert p.locator('.notice.steal button').evaluate_all("""els=>els.length===8 && els.every(e=>{
              const r=e.getBoundingClientRect(),i=e.querySelector('svg').getBoundingClientRect()
              const text=e.querySelector('.fit').getBoundingClientRect()
              return i.top>=r.top && i.bottom<=text.top+.5 && text.bottom<=r.bottom+.5
            })""")
            if url==web:shot(p,'landscape_glove' if view==landscape else 'portrait_glove')
        click(p,'foe2')
        after=stored(p)['run']
        assert after['power']==2 and after['turns']==game['turns']
        assert after['p'][0]['bag']==game['p'][0]['bag'][1:]
        assert after['p'][1]['bag']==game['p'][1]['bag'][:2]+game['p'][1]['bag'][3:]
        resume('zh-Hans' if url==cn else 'en')
        click(p,'item0')
        click(p,'take2')
        assert stored(p)['run']==after
        if url==web:
            game.update(phase='RIVAL_TURN',turn=1)
            resume('en')
            assert p.locator('.foe-bag .using').get_attribute('data-do')=='foe5'
            assert 'Honey' in p.locator('.speech').inner_text()
            shot(p,'portrait_telegraph')
            p.wait_for_function("document.querySelectorAll('.foe-bag button').length===7")
            assert 'HONEY' not in stored(p)['run']['p'][1]['bag']
            game['turn']=0
        print('PASS rival tray 8/8, portrait + safe area + landscape, inspect, direct Glove and picker',url,flush=True)
        game.update(phase='STAKE',stake=40)
        resume('en')
        layout(p,'.winhead','.cards',12)
        if url==web:shot(p,'endless_stake')
        game.update(phase='END',winner=1,act=3)
        game['p'][0].update(hp=0)
        for lang in ['en','de','zh-Hans','zh-Hant','ja','ko','es','pt-BR','fr','it']:
            resume(lang)
            layout(p,'.winhead','.cards',12)
            check_fit(p)
            assert p.locator('.winhead h1').evaluate("e=>e.clientHeight<=parseFloat(getComputedStyle(e).lineHeight)+1")
            if url==web and lang=='de':shot(p,'endless_defeat')
        if url==cn:
            game.update(phase='RELIC_PICK',mode='story',winner=0,offers=['funnel','monocle','glass'])
            game['p'][0].update(hp=4)
            game['p'][1].update(hp=0)
            resume('zh-Hans')
            layout(p,'.winhead','.cards',12)
            layout(p,'.cards .reroll','.loot',12)
            shot(p,'tap_victory_zh')
            chalice('tap_victory_zh')
        p.close()
    print('PASS chalice, 10 defeat headings, dense tray, bell clearance, stake and TapTap reroll')

def story(browser,url):
    p=watch(browser.new_page(viewport=portrait,locale='en-US'))
    # Only the rival deal and subsequent racks use this seed during the lesson.
    p.add_init_script('crypto.getRandomValues=a=>{a[0]=10;return a}')
    p.add_init_script("""window.nativeEvents=[]
    window.webkit={messageHandlers:{hexvial:{postMessage:m=>nativeEvents.push(m.type)}}}
    localStorage.setItem("hexvial.v1",JSON.stringify({version:1,installed:Date.now()-4*86400000}))""")
    p.goto(url+'web/hexvial/')
    p.wait_for_function("nativeEvents.includes('ready')")
    p.wait_for_selector('html[data-ready="hexvial-ready"]',state='attached')
    assert p.locator('button').count()<=10
    shot(p,'portrait_title')
    click(p,'tutorial')
    click(p,'close')
    click(p,'play')
    click(p,'skipPact')
    phase(p,'REVEAL_RACK')
    track_impacts(p)
    guided(p,1,'mixNow')
    shot(p,'portrait_reveal')
    assert p.locator('.vials .bottle.hex').count()==p.locator('.vials .bottle.elixir').count()==2
    click(p,'mixNow')
    phase(p,'PLAYER_TURN')
    guided(p,2,'item0')
    shot(p,'portrait_tutorial')
    assert p.locator('.pointer svg').evaluate("e=>getComputedStyle(e).animationName")=='point'
    guided_fps=frame_rate(p,'tutorial')
    assert p.locator('.bottle.hex,.bottle.elixir').count()==0
    click(p,'item0')
    guided(p,2,'use')
    click(p,'use')
    guided(p,3,'drink')
    assert p.locator('.bottle.elixir').count()==1
    click(p,'drink')
    p.evaluate("""for(let i=0;i<5;i++)document.querySelector('[data-do=drink]').click()""")
    guided(p,4,'item0')
    assert stored(p)['run']['turns']==1 and stored(p)['run']['p'][0]['hp']==4
    click(p,'item0')
    guided(p,4,'use')
    click(p,'use')
    guided(p,5,'force')
    assert '67%' in p.locator('.coach').inner_text() and p.locator('.boost').is_visible()
    assert p.locator('.vials .bottle.hex,.vials .bottle.elixir').count()==0
    click(p,'force')
    phase(p,'RIVAL_TURN')
    p.wait_for_selector('.game.struck:not(.still) .stamp.critical')
    assert p.locator('.portrait .face.hit').is_visible() and p.locator('.speech').is_visible()
    check_impacts(p,False)
    shot(p,'portrait_impact')
    assert stored(p)['done'] and not stored(p)['run']['tutorial']
    assert 'Tutorial complete' in p.locator('.notice').inner_text()
    assert stored(p)['run']['p'][1]['hp']==1
    phase(p,'PLAYER_TURN')
    p.wait_for_selector('.game:not(.struck) .drink:enabled')
    assert p.locator('.coach').count()==0
    click(p,'drink')
    phase(p,'REVEAL_RACK')
    p.wait_for_selector('.flight',state='detached')
    click(p,'skip')
    phase(p,'PLAYER_TURN')
    rival_tray(p,len(stored(p)['run']['p'][1]['bag']))
    shot(p,'portrait_gameplay')
    p.set_viewport_size(landscape)
    p.wait_for_selector('body.wide')
    rival_tray(p,len(stored(p)['run']['p'][1]['bag']))
    shot(p,'landscape_gameplay')
    p.set_viewport_size(portrait)
    p.wait_for_selector('body:not(.wide) .vials')
    assert p.locator('.vials .bottle').count()==8
    fps=frame_rate(p,'8 vials')
    click(p,'bell')
    assert p.locator('.speech').is_visible()
    click(p,'settings')
    shot(p,'portrait_settings')
    click(p,'home')
    click(p,'tutorial')
    click(p,'close')
    click(p,'play')
    before=stored(p)['run']
    for i in [1,5,3,2,4,6,7,8,9,0]:
        settings(p,i)
        check_fit(p)
        assert before==stored(p)['run']
        if i in [5,3]:shot(p,'de_gameplay' if i==5 else 'ja_gameplay')
    click(p,'item4')
    click(p,'use')
    assert p.locator('.vials .bottle.hex').count()==1
    assert stored(p)['run']['p'][1]['hp']==1
    click(p,'force')
    phase(p,'RELIC_PICK')
    p.wait_for_selector('.victory .card')
    shot(p,'portrait_victory')
    assert p.evaluate("nativeEvents.filter(v=>v==='ready').length")==1
    assert p.locator('.card').count()==3
    assert 'screw' in p.locator('.farewell').inner_text()
    layout(p,'.farewell','.winhead')
    chalice('portrait_victory')
    layout(p,'.winhead','.cards',12)
    assert p.evaluate("nativeEvents.filter(v=>v==='review').length")==1
    check_fit(p)
    click(p,'share')
    assert p.locator('.panel canvas').evaluate('x=>[x.width,x.height]')==[1080,1350]
    shot(p,'portrait_share_card')
    click(p,'send')
    assert p.evaluate("nativeEvents.includes('share')")
    click(p,'close')
    click(p,'pick1')
    click(p,'claim')
    phase(p,'REVEAL_RACK')
    assert stored(p)['run']['act']==2
    phase(p,'PLAYER_TURN')
    assert 'ORACLE' in stored(p)['run']['p'][1]['bag']
    click(p,'settings')
    click(p,'music')
    click(p,'motion')
    click(p,'day')
    click(p,'collect')
    assert p.locator('[data-do=collect]').is_disabled()
    assert stored(p)['musicOff'] and stored(p)['motion'] and stored(p)['checks']==1
    p.close()
    print('PASS tutorial, peek, drink, duplicate guard, force, victory, relic, card, settings and 10 languages',flush=True)
    return min(fps,guided_fps)

def v11(browser,url):
    p=watch(browser.new_page(viewport=portrait,locale='en-US'))
    p.goto(url)
    langs=['en','zh-Hans','zh-Hant','ja','ko','de','fr','es','pt-BR','it']
    def load(data):
        p.evaluate("x=>localStorage.setItem('hexvial.v1',JSON.stringify(x))",data)
        p.reload()
        click(p,'play')
    def bounds(selector):
        bad=p.locator(selector).evaluate_all("""els=>els.filter(el=>{
          const r=el.getBoundingClientRect(),stage=document.querySelector('#stage').getBoundingClientRect()
          return !r.width || r.top<stage.top-1 || r.bottom>stage.bottom+1 || r.left<stage.left-1 ||
            r.right>stage.right+1 || (!el.matches('.parchment,.ending') && el.scrollWidth>el.clientWidth+2)
        }).map(el=>el.outerHTML.slice(0,110))""")
        assert not bad,(lang,bad)
        check_fit(p)
    for lang in langs:
        load(dict(version=1,lang=lang,done=True))
        phase(p,'PACT')
        assert p.locator('.signet').count()==4 and p.locator('input,textarea').count()==0
        bounds('.decree,.decree p,.press,.signet,.skipPact')
        layout(p,'.skipPact','.decree')
        if lang in ('en','zh-Hans'):
            click(p,'seal2')
            shot(p,'v11_contract_'+('en' if lang=='en' else 'zh'))
            p.set_viewport_size(landscape)
            p.wait_for_selector('body.wide')
            bounds('.decree,.signet,.skipPact')
            layout(p,'.quill','.signets')
            if lang=='en':shot(p,'v11_landscape_contract')
            p.set_viewport_size(portrait)
            p.evaluate("document.querySelector('#stage').style.inset='59px 0 34px'")
            p.wait_for_function("!document.body.classList.contains('wide') && document.querySelector('main').clientHeight<=752")
            bounds('.decree,.press,.skipPact')
    for i in range(4):
        click(p,'seal'+str(i))
        assert p.locator('.signet.selected').get_attribute('data-do')=='seal'+str(i)
    click(p,'sealPact')
    assert p.locator('.signing').count()==1
    phase(p,'REVEAL_RACK')
    initial=stored(p)
    assert initial['signed'] and initial['seal']==3 and initial['run']['act']==1
    assert p.locator('.speech').is_visible()
    load(dict(version=1,lang='en',signed=True,seal=3,done=True))
    phase(p,'REVEAL_RACK')
    print('PASS 10 pact layouts, safe area, landscape, 4 selectable seals, stamp and signed replay',flush=True)
    game=initial['run']
    game.update(phase='PLAYER_TURN',q=['HEX','HEX','ELIXIR','HEX','ELIXIR'],turns=8)
    for side in game['p']:
        side.update(hp=6,max=6,ward=0,known=[None]*5)
    me,foe=game['p']
    me.update(bag=['LENS','WARD','HONEY','WILDBREW'])
    foe.update(bag=['ORACLE','CATALYST','SHACKLES','WARD'])
    initial.update(lang='en',motion=False)
    game.update(act=2,phase='REVEAL_RACK',marks=[None,'STAR',None,None,None])
    load(initial)
    assert p.locator('.speech').inner_text()=='I read your fate in the dregs.'
    assert p.locator('.STAR').count()==1 and p.locator('.VOLATILE').count()==0
    shot(p,'v11_act2_astral')
    click(p,'actRule')
    assert 'draw' in p.locator('.notice').inner_text()
    game.update(act=3,phase='PLAYER_TURN',marks=[None,None,'VOLATILE',None,None])
    foe.update(hp=3)
    load(initial)
    click(p,'force')
    p.wait_for_selector('.soul-lock:not(.still) .stamp.lock')
    assert 'SOUL LOCKED' in p.locator('.stamp').inner_text() and stored(p)['run']['p'][1]['locked']
    assert p.locator('.portrait.dying').count()==1 and 'forge' in p.locator('.speech').inner_text()
    assert p.locator('.VOLATILE').count()==1 and p.locator('.green.locked').count()==1
    shot(p,'v11_act3_soullock')
    game.update(act=4,marks=['STAR',None,'VOLATILE',None,None])
    me.update(hp=2)
    foe.update(hp=2)
    for lang in langs:
        initial.update(lang=lang)
        load(initial)
        assert p.locator('.soul-lock[data-act="4"] .locked').count()==2
        assert p.locator('.STAR,.VOLATILE').count()==2
        click(p,'actRule')
        bounds('.notice,.act-rule,.info,.health')
        layout(p,'.act-rule','.info')
        if lang=='en':
            shot(p,'v11_act4_arcane')
            p.set_viewport_size(landscape)
            p.wait_for_selector('body.wide')
            for other in ('.count','.foe-bag','.info'):
                layout(p,'.act-rule',other)
            p.set_viewport_size(portrait)
            p.wait_for_selector('body:not(.wide)')
            for slot in (2,3):
                click(p,'item'+str(slot))
                assert p.locator('[data-do=use]').is_disabled()
            click(p,'bell')
            assert 'waiter' in p.locator('.speech').inner_text()
            click(p,'force')
            p.wait_for_selector('.stamp.blast')
            assert len(stored(p)['run']['p'][0]['bag'])==5
    # Follow the live planner, its visible telegraphs and the resulting reaction.
    initial.update(lang='en',motion=True)
    game.update(turn=1,phase='RIVAL_TURN',marks=[None,'STAR','VOLATILE',None,None])
    game['q'][0]='ELIXIR'
    foe.update(hp=6,bag=['TRANSMUTE','CATALYST'],known=['ELIXIR']+[None]*4)
    me.update(hp=6)
    load(initial)
    assert p.locator('.foe-bag .using').get_attribute('data-do')=='foe0'
    p.wait_for_function("document.querySelectorAll('.foe-bag button').length===1")
    assert stored(p)['run']['q'][0]=='HEX'
    assert 'Catalyst' in p.locator('.speech').inner_text()
    p.wait_for_selector('.boost')
    p.wait_for_selector('.portrait.smug')
    assert stored(p)['run']['p'][0]['hp']==4
    assert 'perfect reaction' in p.locator('.speech').inner_text()
    me.update(hp=4)
    load(initial)
    p.wait_for_selector('.health .locked')
    assert 'pulse' in p.locator('.speech').inner_text()
    assert stored(p)['run']['p'][0]['hp']==2
    print('PASS live Malakor Transmute, Catalyst, Force, smug reaction and player lock taunt',flush=True)
    game.update(turn=0,phase='PLAYER_TURN')
    game['q'][0]='HEX'
    foe.update(hp=1,known=[None]*5)
    for lang in langs:
        game.update(mode='daily' if lang=='fr' else 'story',level=10 if lang=='zh-Hans' else 0,wins=3)
        initial.update(lang=lang)
        load(initial)
        click(p,'force')
        p.wait_for_selector('.victory .ending')
        assert p.locator('.portrait.defeated').count()==1 and p.locator('.portrait.vanquished').count()==4
        assert p.locator('.tier.secret').count()==int(game['level']==10)
        assert stored(p)['unlocked']==min(10,game['level']+1)
        bounds('.ending,.tier,.scroll,.farewell,.honor')
        layout(p,'.ending small','.loot')
        layout(p,'.scroll','.farewell')
        if lang in ('zh-Hans','en'):
            assert ('Thornbinder' if lang=='en' else '缚棘师') in p.locator('.honor').inner_text()
            shot(p,'v11_true_ending_'+('en' if lang=='en' else 'zh'))
        click(p,'home')
        assert not stored(p)['run']
    p.close()
    print('PASS Astral, Forge lock impact, Arcane, healing blocks, 10 epilogues, Daily and Ascension 10',flush=True)

def device_preferences(browser,url):
    p=watch(browser.new_page(viewport=portrait,locale='en-US'))
    p.add_init_script("""Object.defineProperty(navigator,'languages',{
      get:()=>['xx-ZZ','zh-HK','en-US']})""")
    p.goto(url+'web/hexvial/')
    assert stored(p)['lang']=='zh-Hant'
    settings(p,5)
    p.reload()
    assert stored(p)['lang']=='de'
    p.close()
    print('PASS first supported browser language and saved override',flush=True)

def foley(browser):
    # Render the production synth offline in Chrome, without audio devices or recordings.
    p=watch(browser.new_page())
    synth=(ROOT/'src/audio/sound.js').read_text('utf8').replace('export function orchestra','function orchestra')
    p.add_script_tag(content=synth)
    levels=p.evaluate("""async () => {
      const peaks={}
      for(const name of ['hex','crit','elixir','tension','catalyst','ice','cork','ward','seal','lock']) {
        const ctx=new OfflineAudioContext(1,48000,48000)
        let buffers=0
        const make=ctx.createBuffer.bind(ctx)
        ctx.createBuffer=(...args)=>{buffers++;return make(...args)}
        // Offline contexts start explicitly below.
        ctx.resume=async()=>{}
        window.AudioContext=function(){return ctx}
        const audio=orchestra(()=>({sfx:100,music:0}))
        audio.unlock()
        audio.unlock()
        audio.sound(name)
        const samples=(await ctx.startRendering()).getChannelData(0)
        if(buffers!==1)throw Error('Noise buffer count '+buffers)
        let peak=0
        for(const v of samples)peak=Math.max(peak,Math.abs(v))
        peaks[name]=peak
      }
      return peaks
    }""")
    assert all(.01<v<1 for v in levels.values()),levels
    p.close()
    print('PASS WebAudio single noise buffer, 10 audible unclipped offline renders, peaks',
          {name:round(v,3) for name,v in levels.items()},flush=True)

def local_card(browser):
    p=watch(browser.new_page(viewport=landscape))
    page=ROOT/'dist/steam/hexvial/index.html'
    if not page.exists():page=ROOT/'dist/web/hexvial/index.html'
    p.add_init_script("Object.defineProperty(navigator,'canShare',{value:undefined})")
    p.goto(page.resolve().as_uri())
    click(p,'settings')
    click(p,'share')
    with p.expect_download() as pending:
        click(p,'send')
    target=regression/'exported_card.png'
    pending.value.save_as(target)
    with Image.open(target) as image:
        assert image.size==(1080,1350)
        image.verify()
    p.close()
    print('PASS offline desktop PNG export 1080x1350',flush=True)

def tap_test(browser,url):
    context=browser.new_context(viewport=portrait,locale='en-US')
    context.add_init_script(path=ROOT/'tests/fake_tap.js')
    p,q=[watch(context.new_page()) for _ in range(2)]
    for tab in [p,q]:
        tab.goto(url+'hexvial/')
        assert tab.locator('html').get_attribute('lang')=='zh-Hans'
        assert tab.locator('input,textarea').count()==0
    for tab,token in [(p,'alice'),(q,'bob')]:
        tab.evaluate('v=>crypto.getRandomValues=a=>{a[0]=v;return a}',int(token,36))
    shot(p,'tap_title_zh')
    click(p,'relics')
    click(p,'skin')
    click(p,'skin1')
    p.wait_for_function('JSON.parse(stats["hexvial.v1"]).skins.includes(1)')
    data=p.evaluate('stats')
    assert data['creates']==1 and not data['destroys'] and data['options']=={'orientation':'portrait'}
    assert data['attempts']==data['loads']==2
    p.evaluate('stats.end=false')
    click(p,'skin2')
    p.wait_for_timeout(250)
    assert p.evaluate('stats.attempts')==3
    assert p.evaluate('JSON.parse(stats["hexvial.v1"]).skins')==[0,1]
    print('PASS rewarded singleton, 2004 retry, completed grant, mirrored save, early close denied',flush=True)
    click(p,'close')
    click(p,'online')
    click(p,'create')
    p.wait_for_selector('[data-do=invite]')
    code=p.locator('.panel h2').last.inner_text().split()[0]
    assert code=='12346041'
    click(q,'online')
    click(q,'join')
    for digit in code:click(q,'num'+digit)
    shot(q,'taptap_cn_online')
    click(q,'enter')
    for tab in [p,q]:
        phase(tab,'REVEAL_RACK')
        click(tab,'skip')
        assert tab.evaluate('stats.login && stats.denied')
    phase(p,'PLAYER_TURN')
    phase(q,'PLAYER_TURN')
    click(p,'emotes')
    click(p,'emoji1')
    click(p,'item3')
    click(p,'use')
    assert p.locator('.bottle.elixir').count()==1
    assert q.locator('.bottle.elixir').count()==0
    click(p,'force')
    for tab in (p,q):
        tab.wait_for_function("document.querySelectorAll('.history .hex,.history .elixir').length>=1")
    click(q,'item1')
    click(q,'use')
    click(q,'force')
    for tab in (p,q):
        tab.wait_for_function("document.querySelectorAll('.history .hex,.history .elixir').length>=2")
    p.wait_for_timeout(1000)
    def signature(tab):
        return tab.evaluate("""()=>[document.querySelector('.count').innerText,
          Array.from(document.querySelectorAll('.history i')).map(e=>e.className),
          Array.from(document.querySelectorAll('.hp')).map(e=>e.getAttribute('aria-label'))]""")
    a,b=signature(p),signature(q)
    assert p.locator('.green small').inner_text()==q.locator('.health small').inner_text()
    assert a[:2]==b[:2] and a[2]==b[2][::-1],(a,b)
    for tab in [p,q]:
        sent=tab.evaluate('stats.messages')
        assert any(m['data'].get('action',{}).get('type')=='USE' for m in sent)
        assert all(y['at']-x['at']>=249 for x,y in zip(sent,sent[1:]))
        tab.evaluate('disconnect()')
        assert tab.evaluate('stats.removed')
        click(tab,'close')
        click(tab,'online')
        click(tab,'match')
    for tab in [p,q]:
        phase(tab,'REVEAL_RACK')
        assert tab.evaluate('stats.rooms.includes("match")')
    context.close()
    guest=watch(browser.new_page(viewport=portrait))
    guest.goto(url+'hexvial/')
    click(guest,'online')
    click(guest,'match')
    click(guest,'solo')
    click(guest,'skipPact')
    phase(guest,'REVEAL_RACK')
    guest.close()
    print('PASS missing SDK fallback to solo')
    print('PASS two clients, login despite denied profile, create/keypad join, emote, turns, sync, throttle, disconnect, matchmaking',flush=True)

signing_bom()
with tempfile.TemporaryDirectory(dir=ROOT/'dist') as folder,sync_playwright() as engine:
    regression=Path(folder)
    with zipfile.ZipFile(next((ROOT/'dist/taptap_cn').glob('*.zip'))) as z:z.extractall(folder)
    server=ThreadingHTTPServer(('127.0.0.1',0),partial(Static,directory=str(ROOT/'dist')))
    Thread(target=server.serve_forever,daemon=True).start()
    url='http://127.0.0.1:'+str(server.server_port)+'/'
    browser=engine.chromium.launch(channel='chrome',headless=True)
    print('Chrome',browser.version,flush=True)
    try:
        dynamic_island(browser,url)
        v11(browser,url+'web/hexvial/')
        fps=story(browser,url)
        device_preferences(browser,url)
        foley(browser)
        local_card(browser)
        tap_url=url+Path(folder).name+'/'
        tap_test(browser,tap_url)
        replay_tutorial(browser,tap_url+'hexvial/')
        audit_screens(browser,url+'web/hexvial/',tap_url+'hexvial/')
    finally:
        browser.close()
        server.shutdown()
        print('console/page errors:',len(errors),errors,flush=True)
    assert not errors
    assert fps>=55,fps
    print('PASS browser E2E')
