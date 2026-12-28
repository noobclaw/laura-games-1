"""Chrome integration suite. Read-only snapshots, genuine pointer events, isolated platform mocks."""
import json,sys,threading,functools,io
from pathlib import Path
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from PIL import Image
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT/'tools'))
from build_platform import build
from check_l10n import catalogs
OUT=ROOT/'qa'
OUT.mkdir(exist_ok=True)
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*args):pass

def require(actual,want):
    if not actual==want:raise AssertionError((actual,want))

def state(p,**expected):
    p.wait_for_function('w=>{const a=JSON.parse(window.render_game_to_text());return Object.keys(w).every(k=>a[k]===w[k])}',arg=expected,timeout=18000)
    a=json.loads(p.evaluate('render_game_to_text()'))
    for k,v in expected.items():require(a[k],v)
    return a

def point(p,x,y,wide=False):
    b=p.locator('canvas').bounding_box()
    return (b['x']+b['width']*((23+(y+.5)*64)/1150 if wide else (19.5+(x+.5)*39)/390),
            b['y']+b['height']*((77+(8.5-x)*64)/680 if wide else (74+(y+.5)*39)/790))
def visible(p):
    bad=p.evaluate("""()=>[...document.querySelectorAll('#controls button,#panel button,#panel select,#panel a,#guide')].filter(e=>{
      const b=e.getBoundingClientRect()
      return b.width&&(e.scrollWidth>e.clientWidth+2||e.scrollHeight>e.clientHeight+2||b.left<-.1||b.right>innerWidth+.1||!e.closest('#panel')&&(b.y<0||b.bottom>innerHeight+.1))
    }).map(e=>[e.id,e.textContent,e.scrollWidth,e.clientWidth,e.scrollHeight,e.clientHeight])""")
    require(bad,[])
def snap(p,name):
    p.screenshot(path=OUT/(name+'.png'))
def run(browser,url):
    errors=[]
    def open_game(target='web',w=393,h=852,mock=''):
        p=browser.new_page(viewport={'width':w,'height':h},has_touch=w<600)
        p.set_default_timeout(5500)
        p.on('pageerror',lambda exc:errors.append(str(exc)))
        p.on('console',lambda msg:errors.append(msg.text) if msg.type=='error' else None)
        p.on('response',lambda r:errors.append(r.url) if r.status>=400 else None)
        p.add_init_script('window.resizes=0; window.addEventListener("resize",()=>resizes++);'+mock)
        p.goto(url+'/'+target+'/runemaze/')
        p.wait_for_selector('body[data-ready]')
        return p
    try:
        p=open_game(mock="""document.addEventListener('DOMContentLoaded',()=>{
          document.documentElement.style.setProperty('--top','59px')
          document.documentElement.style.setProperty('--bottom','34px')
        })""")
        state(p,locked=True,phase='title',completed=False)
        require(p.locator('.mode-lock').count(),2)
        snap(p,'title')
        for k in ['help','settings','daily','endless']:
            b=p.locator('#'+k).bounding_box()
            assert b['y']>=59 and b['y']+b['height']<=818.1,b
        p.tap('#daily');state(p,modal='unlock');p.tap('#close')
        p.tap('#play');state(p,guide=1,delta=2)
        visible(p);snap(p,'guide')
        p.touchscreen.tap(*point(p,0,0));state(p,guide=1,blocks=0)
        p.touchscreen.tap(*point(p,4,4));state(p,guide=2,blocks=4)
        p.touchscreen.tap(*point(p,4,4));state(p,guide=3,towers=1,gold=110)
        p.tap('#start');state(p,phase='wave',wave=1)
        p.wait_for_function('JSON.parse(render_game_to_text()).alive>=3')
        snap(p,'combat')
        state(p,phase='build',guide=4)
        p.touchscreen.tap(*point(p,5,4));state(p,pads=2,guide=5)
        p.tap('#start');state(p,phase='draft',modal='draft',wave=2)
        snap(p,'draft')
        require(p.locator('[id^=choose-]').count(),3)
        p.locator('[id^=choose-]').first.tap();state(p,guide=0,completed=True,relics=1)
        p.touchscreen.tap(*point(p,4,4));state(p,range=True,level=1)
        p.tap('#upgrade');state(p,level=2)
        p.tap('#target');state(p,mode=1)
        snap(p,'inspector')
        p.tap('#clear')
        p.tap('#tab3');p.tap('#pick-railgun')
        p.touchscreen.tap(*point(p,4,5))
        state(p,towers=2,range=True)
        p.tap('#clear')
        snap(p,'colossal')
        p.tap('#pause');p.tap('#settings')
        languages,_=catalogs()
        for lang in languages:
            p.select_option('#language',lang)
            state(p,lang=lang,wave=2,level=2)
            visible(p)
            p.tap('#close');visible(p);p.tap('#resume');visible(p)
            for tab in range(4):
                p.tap(f'#tab{tab}');visible(p)
                require(p.locator(f'#tab{tab}.chosen').count(),1)
                if tab:
                    require(p.locator('#deck button[id^="pick-"]').count(),4)
                bad=p.locator('#deck button').evaluate_all("""cards=>cards.filter(e=>
                  e.scrollWidth>e.clientWidth||e.scrollHeight>e.clientHeight
                ).map(e=>[document.documentElement.lang,e.id,e.textContent,e.scrollWidth,e.clientWidth,e.scrollHeight,e.clientHeight])""")
                require(bad,[])
            p.tap('#pause');p.tap('#settings')
        p.select_option('#language','en')
        with p.expect_download() as dl:p.tap('#share')
        data=dl.value.path().read_bytes()
        im=Image.open(io.BytesIO(data));require(im.size,(1080,1350));require(im.format,'PNG')
        (OUT/'share.png').write_bytes(data)
        p.tap('#close');p.tap('#help');p.tap('#replay')
        state(p,practice=True,guide=1,wave=0)
        p.tap('#skip');p.tap('#pause');p.tap('#home')
        state(p,practice=False,wave=2,level=2)
        require(p.evaluate('resizes'),0)
        p.tap('#resume');p.tap('#start');state(p,phase='wave',wave=3)
        p.tap('#pause');p.tap('#settings')
        p.select_option('#language','de')
        state(p,phase='wave',lang='de',wave=3,towers=2)
        p.select_option('#language','en')
        p.tap('#close');p.tap('#resume')
        p.wait_for_function('JSON.parse(render_game_to_text()).gold>46')
        snap(p,'wave3')
        p.reload();state(p,completed=True,phase='title')
        print('PASS safe area, tutorial, combat, draft, inspector, languages, share, practice, reload',flush=True)
        p.close()
        p=open_game(w=1280,h=720)
        p.click('#play');p.click('#skip')
        p.mouse.move(*point(p,4,0,True));p.mouse.click(*point(p,4,0,True));state(p,blocks=0)
        start=p.locator('#card0').bounding_box()
        p.mouse.move(start['x']+16,start['y']+16);p.mouse.down()
        p.mouse.move(*point(p,4,4,True),steps=12)
        state(p,delta=2);snap(p,'drag');p.mouse.up();state(p,blocks=4)
        p.click('#undo');state(p,blocks=0)
        p.mouse.click(*point(p,4,4,True));state(p,blocks=4)
        p.click('#tab1');p.click('#pick-solar');p.mouse.click(*point(p,4,4,True))
        state(p,towers=1,range=True);p.click('#upgrade');state(p,level=2);visible(p)
        snap(p,'desktop');p.close()
        p=open_game('taptap_cn',mock="""
        window.counts={created:0,shown:0,reload:0,saves:0}
        window.tap={setStorage({key,data}){counts.saves++;window.mirror=data},
          createRewardedVideoAd(o){
            if('adUnitId' in o)throw Error('unexpected argument')
            counts.created++
            return {onClose(f){this.close=f},onError(f){this.error=f},load(){counts.reload++;return Promise.resolve()},
              show(){counts.shown++
                if(counts.shown===1)return Promise.reject({errCode:'2004'})
                this.close({isEnded:counts.shown===3});return Promise.resolve()
              }}
          }}
        """)
        p.tap('#play');p.tap('#skip');state(p,gold=155,locked=False,lang='zh-Hans')
        p.tap('#boost');state(p,gold=155);require(p.evaluate('counts.shown'),2)
        p.tap('#boost');state(p,gold=190)
        require(p.evaluate('[counts.created,counts.shown,counts.reload]'),[1,3,1])
        require(p.evaluate("mirror===localStorage.getItem('runemaze.v1')&&counts.saves>=3"),True)
        p.tap('#pause');p.tap('#settings');visible(p)
        require(p.locator('input').count(),0)
        slider=p.locator('[data-volume=music]')
        bar=slider.bounding_box()
        p.touchscreen.tap(bar['x']+bar['width']*.72,bar['y']+14)
        p.wait_for_function("Math.abs(JSON.parse(mirror).music-72)<=1")
        assert abs(int(slider.get_attribute('aria-valuenow'))-72)<=1
        snap(p,'tap');p.close()
        p=open_game(mock="""window.webkit={messageHandlers:{runemaze:{postMessage(m){
          if(m.type==='storeInit')window.__runemazeStore({entitled:false,busy:false,price:'3.99',event:''})
          if(['restore','purchase'].includes(m.type))window.__runemazeStore({entitled:true,busy:false,price:'3.99',event:m.type})
        }}}}""")
        p.tap('#daily');p.tap('#purchase');state(p,locked=False)
        require(p.locator('.mode-lock').count(),0)
        p.reload();p.tap('#settings');p.tap('#restore');state(p,locked=False)
        p.tap('#close');p.tap('#hero');p.tap('#hero-bram');p.tap('#stage-12')
        state(p,stage=12)
        snap(p,'chapter4')
        p.close()
        require(errors,[])
        print('PASS drag, undo, TapTap retry/early close/reward/storage. Zero browser errors.')
    except Exception:
        print('Browser errors',errors,flush=True)
        if 'p' in locals() and not p.is_closed():
            snap(p,'failure')
            print(p.evaluate('window.render_game_to_text?.()'))
        raise
if __name__=='__main__':
    build('web',True,True);build('taptap_cn',qa=True)
    server=ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=str(ROOT/'dist')))
    threading.Thread(target=server.serve_forever,daemon=True).start()
    try:
        with sync_playwright() as pw:
            b=pw.chromium.launch(channel='chrome',headless=True)
            run(b,'http://127.0.0.1:'+str(server.server_port))
            b.close()
    finally:
        server.shutdown()
        build('taptap_cn')
        build('web')
