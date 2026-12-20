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
    p.screenshot(path=OUT/(name+'.png'))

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
    with Image.open(OUT/(name+'.png')) as shot_image:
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

def audit_screens(browser,web,cn):
    for url in (web,cn):
        p=watch(browser.new_page(viewport=portrait,locale='en-US'))
        p.goto(url)
        click(p,'play')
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
        assert p.locator('.vials .bottle').count()==8 and p.locator('.tray .slot').count()==8
        for pair in [('.health','.bell'),('.notice','.bell'),('.tray','.moves'),('.tray','.moves .medal')]:
            layout(p,*pair)
        shot(p,'tap_stress_zh' if url==cn else 'stress_8vials_8items')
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
    # Fixed entropy, normal game rules and normal UI. The first rack is gold, violet x3.
    p.add_init_script('crypto.getRandomValues=a=>{a[0]=11003;return a}')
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
    phase(p,'REVEAL_RACK')
    shot(p,'portrait_reveal')
    assert p.locator('.bottle.hex').count()==3
    click(p,'skip')
    phase(p,'PLAYER_TURN')
    shot(p,'portrait_tutorial')
    assert p.locator('.bottle.hex,.bottle.elixir').count()==0
    click(p,'item0')
    click(p,'use')
    assert p.locator('.bottle.elixir').count()==1
    click(p,'drink')
    p.evaluate("""for(let i=0;i<5;i++)document.querySelector('[data-do=drink]').click()""")
    phase(p,'PLAYER_TURN')
    assert stored(p)['run']['turns']==1
    p.wait_for_timeout(950)
    shot(p,'portrait_gameplay')
    p.set_viewport_size(landscape)
    shot(p,'landscape_gameplay')
    p.set_viewport_size(portrait)
    fps=p.evaluate("""()=>new Promise(resolve=>{
      const frames=[]
      function measure(t){frames.push(t)
       if(t-frames[0]<2200)requestAnimationFrame(measure)
       else resolve(1000*(frames.length-1)/(t-frames[0]))}
      requestAnimationFrame(measure)
    })""")
    print('Chrome rAF %.2f fps'%fps,flush=True)
    click(p,'bell')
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
    for _ in range(2):
        click(p,'item0')
        click(p,'use')
    click(p,'force')
    phase(p,'PLAYER_TURN')
    assert stored(p)['run']['p'][1]['hp']==1
    click(p,'force')
    phase(p,'RELIC_PICK')
    p.wait_for_timeout(850)
    shot(p,'portrait_victory')
    assert p.evaluate("nativeEvents.filter(v=>v==='ready').length")==1
    assert p.locator('.card').count()==3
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
    return fps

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
    target=OUT/'exported_card.png'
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
    phase(guest,'REVEAL_RACK')
    guest.close()
    print('PASS missing SDK fallback to solo')
    print('PASS two clients, login despite denied profile, create/keypad join, emote, turns, sync, throttle, disconnect, matchmaking',flush=True)

signing_bom()
with tempfile.TemporaryDirectory(dir=ROOT/'dist') as folder,sync_playwright() as engine:
    with zipfile.ZipFile(next((ROOT/'dist/taptap_cn').glob('*.zip'))) as z:z.extractall(folder)
    server=ThreadingHTTPServer(('127.0.0.1',0),partial(Static,directory=str(ROOT/'dist')))
    Thread(target=server.serve_forever,daemon=True).start()
    url='http://127.0.0.1:'+str(server.server_port)+'/'
    browser=engine.chromium.launch(channel='chrome',headless=True)
    print('Chrome',browser.version,flush=True)
    try:
        dynamic_island(browser,url)
        fps=story(browser,url)
        local_card(browser)
        tap_url=url+Path(folder).name+'/'
        tap_test(browser,tap_url)
        audit_screens(browser,url+'web/hexvial/',tap_url+'hexvial/')
    finally:
        browser.close()
        server.shutdown()
        print('console/page errors:',len(errors),errors,flush=True)
    assert not errors
    assert fps>=55,fps
    print('PASS browser E2E')
