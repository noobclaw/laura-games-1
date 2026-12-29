"""Concept utilities and Chrome visual checks against the offline ES modules."""
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from functools import partial
from threading import Thread
import argparse
import base64
import io
from build_platform import build
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'assets' / 'concepts'
OUT.mkdir(exist_ok=True, parents=True)


def bake(page, name, size, icon=False):
    fn = 'icon' if icon else 'render'
    url = page.evaluate(f"() => {fn}('{name}', {size})" + ('' if icon else '.toDataURL()'))
    im = Image.open(io.BytesIO(base64.b64decode(url.split(',')[1])))
    if icon:
        im = im.convert('RGB').resize((min(1024, size),)*2, Image.Resampling.LANCZOS)
        name = 'icon-' + name
    else:
        im = im.resize((size//2,)*2, Image.Resampling.LANCZOS)
    im.save(OUT / (name + '.png'))
    print(name, im.size, flush=True)


def audit():
    sheet = Image.new('RGB', (1360, 492))
    for i, (top, bottom, ink) in enumerate([
        ((247,249,255), (200,216,235), '#233047'),
        ((28,41,65), (7,12,27), '#ebf2ff')
    ]):
        paper = Image.new('RGB',(1,2))
        paper.putdata([top,bottom])
        sheet.paste(paper.resize((680,492)),(680*i,0))
        draw = ImageDraw.Draw(sheet)
        for j, name in enumerate('AB'):
            x = 680*i + 182 + 316*j
            caption = ['A    Arcane Maze Pedestal','B    Solar Prism Fortress'][j]
            draw.text((x,39),caption,font=ImageFont.truetype('segoeuib.ttf',18),fill=ink,anchor='mm')
            icon = Image.open(OUT / f'icon-{name}.png')
            for side, y in [(256,75),(60,357)]:
                s = side*4
                mask = Image.new('L',(s,s))
                ImageDraw.Draw(mask).rounded_rectangle((0,0,s-1,s-1),radius=s*.226,fill=255)
                sheet.paste(icon.resize((side,side), Image.Resampling.LANCZOS),
                            (x-side//2,y), mask.resize((side,side), Image.Resampling.LANCZOS))
            draw.text((x,450),'256 × 256   /   60 × 60',font=ImageFont.truetype('segoeui.ttf',15),fill=ink,anchor='mm')
    sheet.save(OUT/'icon-audit-sheet.png')


def capture(browser,url):
    for name,w,h in [('title',390,844),('battle',390,844),('battle',1280,720)]:
        page=browser.new_page(viewport={'width':w,'height':h},device_scale_factor=2)
        page.goto(url+'/src/visual_proof.html')
        page.wait_for_selector('#play')
        if name=='battle':
            page.click('#play')
            page.click('#skip')
        page.screenshot(path=ROOT/'qa'/f'ui-{name}-{w}x{h}.png')
        page.close()


def check_interaction(browser,url):
    page=browser.new_page(viewport={'width':390,'height':844})
    errors=[]
    page.on('pageerror',lambda exc: errors.append(str(exc)))
    page.goto(url+'/src/visual_proof.html')
    page.click('#play')
    page.click('#skip')
    page.click('#pause')
    page.click('#resume')
    page.click('#rotate')
    page.set_viewport_size({'width':1280,'height':720})
    page.wait_for_function("document.querySelector('#dock').getBoundingClientRect().x>innerWidth/2")
    assert not errors,errors
    page.close()


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('tasks', nargs='*', default=['ui','test'])
    parser.add_argument('--size', type=int, choices=(2048,3072,4096), default=2048)
    args = parser.parse_args()
    if 'ui' in args.tasks or 'test' in args.tasks:build('web')
    ThreadingHTTPServer.request_queue_size=64
    server=ThreadingHTTPServer(('127.0.0.1',0),partial(SimpleHTTPRequestHandler,directory=str(ROOT)))
    Thread(target=server.serve_forever,daemon=True).start()
    url='http://127.0.0.1:'+str(server.server_port)
    with sync_playwright() as p:
        browser = p.chromium.launch(channel='chrome', headless=True, args=['--enable-unsafe-swiftshader'])
        page = browser.new_page()
        page.add_script_tag(path=str(ROOT / 'tools/forge.js'))
        if 'icons' in args.tasks:
            for name in 'AB':
                bake(page, name, args.size, True)
            audit()
            for name in 'AB':
                with Image.open(OUT / f'icon-{name}.png') as im:
                    assert im.size == (1024,1024) and im.mode == 'RGB'
        if 'sprites' in args.tasks:
            for name in ['A','core','fire','ice','arc','acid','boss','foe']:
                bake(page, name, 1536 if name=='A' else 384)
        if 'ui' in args.tasks:
            capture(browser,url)
        if 'test' in args.tasks:
            check_interaction(browser,url)
        browser.close()
    server.shutdown()


if __name__ == '__main__':
    main()

