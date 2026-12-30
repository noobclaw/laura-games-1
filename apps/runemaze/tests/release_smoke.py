"""Boot production bundles in Chrome without the QA state bridge or a network."""
import sys,statistics,threading,functools
from pathlib import Path
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(root/'tools'))
from build_platform import TARGETS

def graphics_args():
    import os
    # Optional software ANGLE backend for constrained Windows runners.
    return ['--use-angle=swiftshader','--disable-gpu-compositing'] if os.environ.get('RUNEMAZE_SWIFTSHADER')=='1' else []
ThreadingHTTPServer.request_queue_size=64
class Static(SimpleHTTPRequestHandler):
    def log_message(self,*args):pass

def smoke(browser,url):
    errors=[]
    for target in TARGETS:
        folder='www' if target=='ios' else 'runemaze'
        page=browser.new_page(viewport={'width':390,'height':844})
        page.set_default_timeout(20000)
        page.on('console',lambda msg:errors.append(msg.text) if msg.type=='error' or 'GL_INVALID' in msg.text or 'WebGL: CONTEXT_LOST' in msg.text else None)
        page.on('requestfailed',lambda r:errors.append(r.url))
        page.on('pageerror',lambda ex:errors.append(str(ex)))
        page.on('request',lambda r:errors.append(r.url) if not r.url.startswith(url) else None)
        page.on('response',lambda r:errors.append(r.url) if r.status>=400 else None)
        page.goto(url+'/'+target+'/'+folder+'/')
        page.wait_for_selector('#play')
        assert page.evaluate("document.querySelector('canvas').getContext('webgl2').getError()===0")
        assert page.evaluate("typeof window.render_game_to_text==='undefined'")
        assert page.locator('.mode-lock').count()==(2 if target=='ios' else 0)
        page.click('#play');page.click('#skip');page.click('#pause');page.click('#home')
        page.click('#play');page.click('#stage-1')
        page.wait_for_selector('#card0')
        for deck in [1,2,3]:
            page.click('#tab'+str(deck))
            assert page.locator('#deck .card img').count()==4
            assert page.locator('#deck .card').filter(has_text='🔒').count()==([0,2,3][deck-1] if target=='ios' else 0)
        page.click('#tab0')
        if target=='web':
            page.click('#start')
            gaps=page.evaluate("""()=>new Promise(resolve=>{
              let last,times=[]
              function sample(t){
                if(last)times.push(t-last)
                last=t
                if(times.length<120)requestAnimationFrame(sample)
                else resolve(times)
              }
              requestAnimationFrame(sample)
            })""")
            print('Chrome wave 1, 120 frames, median interval %.2f ms, average %.1f fps'%(statistics.median(gaps),1000/statistics.mean(gaps)))
        assert page.evaluate("document.querySelector('canvas').getContext('webgl2').getError()===0")
        assert not errors,(target,errors)
        print('PASS production launch and replay',target,flush=True)
        page.close()

if __name__=='__main__':
    server=ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Static,directory=str(root/'dist')))
    threading.Thread(target=server.serve_forever,daemon=True).start()
    try:
        with sync_playwright() as pw:
            b=pw.chromium.launch(channel='chrome',args=['--enable-webgl','--enable-unsafe-swiftshader','--ignore-gpu-blocklist',*graphics_args()])
            smoke(b,'http://127.0.0.1:'+str(server.server_port))
            b.close()
    finally:
        server.shutdown()
