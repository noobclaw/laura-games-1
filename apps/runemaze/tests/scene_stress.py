"""Exercise all models and switch chapter ownership without reloading WebGL."""
from run_e2e_browser import *

def stress(browser,url,hide_adapter=False):
    page=browser.new_page(viewport=dict(width=390,height=844))
    if hide_adapter:
        # Browsers with the optional adapter fingerprint extension disabled
        # use fully lit materials. Exercise that path even on a software host.
        page.add_init_script("""const proto=WebGL2RenderingContext.prototype, extension=proto.getExtension
          proto.getExtension=function(name){
           return name==='WEBGL_debug_renderer_info'?null:extension.call(this,name)
          }""")
    print('Lighting', 'full' if hide_adapter else 'automatic')
    errors=[]
    page.on("pageerror",lambda e:errors.append(str(e)))
    page.on("console",lambda m:errors.append(m.text) if m.type=="error" or "GL_INVALID" in m.text else None)
    page.on("request",lambda r:errors.append(r.url) if not r.url.startswith(url) else None)
    page.on("response",lambda r:errors.append(r.url) if r.status>=400 else None)
    page.route('**/favicon.ico',lambda route:route.fulfill(status=204))
    page.goto(url+"/src/core/")
    page.set_content('<style>body{margin:0}canvas{width:390px;height:844px}</style><canvas></canvas><div id="labels"></div>')
    page.evaluate("""async()=>{
      const E=await import('/src/core/engine.js')
      const D=await import('/src/core/data.js')
      const V=await import('/dist/web/runemaze/render3d/scene3d.js')
      window.sceneSample=stage=>{
        const s=E.create({stage})
        s.gold=10000
        for(const id of Object.keys(D.towers).reverse()){
          let placed=false
          for(let y=0;y<13&&!placed;y++)for(const x of [2,5,0,7,1,3,4,6,8]){
            s.hand=[{id:D.towers[id].size===2?'O':'DOT',rune:'PYRO'}]
            if(E.placeBlock(s,0,x,y)){
              placed=E.build(s,id,x,y)
              if(!placed)throw Error(id)
              break
            }
          }
          if(!placed)throw Error('no room for '+id)
        }
        for(const [i,t] of s.towers.entries()){
          if(!E.upgrade(s,t)||!E.upgrade(s,t,i%2?'A':'B'))throw Error(t.id)
        }
        s.wave=s.waves-1
        E.startWave(s)
        E.tick(s,.01)
        const boss=s.units[0]
        s.units.push(...D.enemies.map((id,i)=>({...boss,id,boss:false,x:4,y:i+2,walk:i+2,uid:i+2,burn:1,chill:1,poison:1,stacks:12,immuneUntil:2,mudUntil:2,shredUntil:2,stun:1,fragile:1,flash:s.clock})))
        const opts={points:[],theme:0}
        V.sizeView(s); V.draw(s,opts,.01,16)
        for(const t of s.towers){
          t.fire=s.clock
          V.effect({kind:t.id,branch:t.branch,range:t.stats.range,x:t.cx,y:t.cy,to:[[4,4],[3,6],[6,5]],ramp:2.4})
        }
        for(const kind of ['charge','rally','pulse','death','surge','fission','meteor','drop','treasure'])
          V.effect({kind,x:3,y:6,id:'sapper'})
        V.effect({kind:'death',boss:true,x:5,y:6,id:boss.id})
        s.pools.push({x:4,y:5,line:true,life:.2,angle:1,landed:true})
        for(const type of ['melt','echo','toxic','conduct'])V.effect({kind:'reaction',x:3,y:6,type,caption:type,to:[[4,5]]})
        s.pools.push(...[true,false].map(lava=>({x:4,y:lava?5:7,lava,r:1.5,landed:true})))
        s.clock+=.1
        V.draw(s,opts,.1,16)
        return V.measure()
      }
    }""")
    readings=[]
    for stage in [3,6,9,12]*3:
        result=page.evaluate('stage=>sceneSample(stage)',stage)
        print('Stage',stage,result,flush=True)
        assert result['portraits']==26
        assert result['version']=='174' and result['glError']==0 and result['draws']<=105 and result['dpr']<=2
        readings.append((result['geometries'],result['textures']))
        require(errors,[])
    require(readings[-4:],readings[-8:-4])
    page.close()
    print('PASS 12 towers, 10 enemies, 4 bosses, stable geometry and texture counts')

if __name__=='__main__':
    server=ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=str(ROOT)))
    threading.Thread(target=server.serve_forever,daemon=True).start()
    try:
        with sync_playwright() as pw:
            browser=pw.chromium.launch(channel='chrome',args=['--enable-webgl','--enable-unsafe-swiftshader','--ignore-gpu-blocklist',*graphics_args()])
            for hidden in [False,True]:stress(browser,'http://127.0.0.1:'+str(server.server_port),hidden)
            browser.close()
    finally:
        server.shutdown()
