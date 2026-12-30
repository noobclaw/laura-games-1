"""Execute the checked-in touch and mouse plans on a local QA build."""
from run_e2e_browser import *
from PIL import ImageStat

def play(browser,url,platform):
    plan=json.loads((OUT/('playtest-'+platform+'.json')).read_text('utf8'))
    folder=OUT/platform
    folder.mkdir(exist_ok=True)
    w,h=plan['viewport']
    p=browser.new_page(viewport=dict(width=w,height=h),has_touch=plan['touch'])
    p.set_default_timeout(30000)
    errors=[]
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.on('console',lambda m:errors.append(m.text) if m.type=='error' or 'GL_INVALID' in m.text else None)
    p.on('request',lambda r:errors.append(r.url) if not r.url.startswith(url) else None)
    p.on('response',lambda r:errors.append(r.url) if r.status>=400 else None)
    cdp=p.context.new_cdp_session(p)
    def touch(kind,pos=None):
        points=[] if pos is None else [dict(x=pos[0],y=pos[1])]
        cdp.send('Input.dispatchTouchEvent',dict(type=kind,touchPoints=points))
    def pos(v):
        sel,x,y=(v,.5,.5) if isinstance(v,str) else v
        b=p.locator(sel).bounding_box()
        return b['x']+b['width']*x,b['y']+b['height']*y
    p.goto(url+'/web/runemaze/')
    results=[]
    for step in plan['steps']:
        [(op,v)]=step.items()
        if op=='visible':p.wait_for_selector(v)
        elif op=='expectState':
            print(platform,v,flush=True)
            a=state(p,**v)
            results.append(dict(expected=v,draws=a['draws'],glError=a['glError']))
        elif op=='capture':
            visible(p)
            capture=folder/(v+'.png')
            p.screenshot(path=capture)
            with Image.open(capture) as image:
                board=image.crop((round(w*.24),round(h*.26),round(w*.55),round(h*.56)))
                assert ImageStat.Stat(board.convert('L')).stddev[0]>8,('blank battlefield',v)
        elif op=='tap':p.touchscreen.tap(*pos(v))
        elif op=='click':p.mouse.click(*pos(v))
        elif op=='hold':
            p.keyboard.down(v[0]);p.wait_for_timeout(v[1]);p.keyboard.up(v[0])
        elif op=='holdTouch':
            touch('touchStart',pos(v[:3]));p.wait_for_timeout(v[3]);touch('touchEnd')
        elif op=='drag':
            a,b=map(pos,v['path'])
            if plan['touch']:touch('touchStart',a)
            else:p.mouse.move(*a);p.mouse.down()
            for i in range(1,9):
                xy=[x+(y-x)*i/8 for x,y in zip(a,b)]
                if plan['touch']:touch('touchMove',xy)
                else:p.mouse.move(*xy)
                p.wait_for_timeout(v['ms']/8)
            if plan['touch']:touch('touchEnd')
            else:p.mouse.up()
        elif op=='reload':p.reload()
        else:raise ValueError(step)
        require(errors,[])
        if op=='expectState':require(a['portraits'],26)
    p.close()
    sheet=browser.new_page(viewport=dict(width=1292 if plan['touch'] else 1284,height=1))
    sheet.goto((OUT/(platform+'-sheet.html')).as_uri())
    sheet.screenshot(path=OUT/(platform+'-sheet.png'),full_page=True)
    sheet.close()
    (folder/'plan.json').write_text(json.dumps(plan,indent=2)+'\n')
    (folder/'report.json').write_text(json.dumps(dict(checks=results,errors=errors),indent=2)+'\n')
    print('PASS',platform,len(plan['steps']),'steps, 14 captures, zero errors',flush=True)

if __name__=='__main__':
    build('web',True,True)
    server=ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=str(ROOT/'dist')))
    threading.Thread(target=server.serve_forever,daemon=True).start()
    try:
        with sync_playwright() as pw:
            browser=pw.chromium.launch(channel='chrome',args=['--enable-webgl','--enable-unsafe-swiftshader','--ignore-gpu-blocklist',*graphics_args()])
            for name in sys.argv[1:] or ['mobile','desktop']:
                play(browser,'http://127.0.0.1:'+str(server.server_port),name)
            browser.close()
    finally:
        server.shutdown()
        build('web')
