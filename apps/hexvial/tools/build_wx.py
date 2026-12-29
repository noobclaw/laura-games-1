"""Local-only Canvas mini game build, run from any directory."""
import argparse
import json
import os
import re
import shutil
import subprocess
import sys
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont, ImageFilter, ImageOps

ROOT = Path(__file__).resolve().parents[1]
SRC = ROOT / 'wx'
HD = ROOT / 'assets/hd'
RUNTIME = Path.home()/'.cache/codex-runtimes/codex-primary-runtime/dependencies'
NODE = shutil.which('node') or str(RUNTIME/'node/bin/node')


def logo(title):
    canvas = Image.new('RGBA', (1080, 372))
    fontfile = os.getenv('WX_FONT', '/System/Library/Fonts/Supplemental/Songti.ttc')
    text = ImageFont.truetype(fontfile, min(178, 1010//len(title)))
    small = ImageFont.truetype(fontfile, 44)
    mask = Image.new('L', canvas.size)
    ImageDraw.Draw(mask).text((540, 177), title, anchor='mm', font=text, fill=255)
    top, bottom = mask.getbbox()[1::2]
    d = ImageDraw.Draw(canvas)
    for y, col, width in [(197,'#190b11',12),(192,'#502012',9),(185,'#b06222',7),
                          (179,'#622707',6),(174,'#fffac4',3)]:
        d.text((540,y), title, font=text, anchor='mm', fill=col, stroke_width=width, stroke_fill=col)
    layer = Image.new('RGB', canvas.size)
    ink = ImageDraw.Draw(layer)
    stops = [(0,(255,230,134)),(.24,(255,254,208)),(.53,(255,207,94)),
             (.59,(205,118,29)),(.84,(255,217,100)),(1,(255,249,188))]
    for (a,c),(b,e) in zip(stops,stops[1:]):
        for y in range(int(a*(bottom-top)),int(b*(bottom-top))+1):
            t=(y/(bottom-top)-a)/(b-a)
            ink.line((0,top+y,1080,top+y),tuple(round(x+(z-x)*t) for x,z in zip(c,e)))
    canvas.paste(layer, mask=mask)
    d.text((540,317),'  '.join('暗夜炼金心理博弈'), font=small, anchor='mm', fill='#ffe2a1',
           stroke_width=4, stroke_fill='#281013')
    for sign in (-1,1):
        for y,offset,length in [(50,62,225),(317,283,173)]:
            x=540+sign*offset
            d.polygon([(x,y-3),(x+sign*length,y),(x,y+3)], fill='#ffcc70')
            for dist,r in [(0,11),(24,5),(length+12,5)]:
                p=x+sign*dist
                d.polygon([(p,y-1.6*r),(p+r*.4,y-r*.4),(p+r,y),(p+r*.4,y+r*.4),
                           (p,y+1.6*r),(p-r*.4,y+r*.4),(p-r,y),(p-r*.4,y-r*.4)],fill='#fff0ab')
    d.ellipse((512,16,568,72),fill='#ffe190')
    d.ellipse((523,9,569,55),fill=(0,0,0,0))
    shadow = Image.new('RGBA',canvas.size,'#110812')
    shadow.putalpha(canvas.getchannel('A').filter(ImageFilter.GaussianBlur(10)))
    return Image.alpha_composite(shadow,canvas)


def art(folder, title):
    for name,width in [('title',840),('portrait',816),('victory',780),('hall',1080)]:
        im=Image.open(HD/(name+'.png')).convert('RGB')
        im.thumbnail((width,1920),Image.Resampling.LANCZOS)
        im.save(folder/(name+'.jpg'),quality=89,optimize=True)
    for name,w in [('brass',840),('vials',900)]+[('boss'+str(i),320) for i in range(4)]:
        im=Image.open(HD/(name+'.png'))
        im.thumbnail((w,w),Image.Resampling.LANCZOS)
        im.save(folder/(name+'.png'),optimize=True)
    emblem=logo(title)
    emblem.resize((864,298),Image.Resampling.LANCZOS).save(folder/'logo-cn.png',optimize=True)
    poster=ImageOps.fit(Image.open(HD/'title.png'),(500,400),centering=(.5,.43))
    shade=Image.new('RGBA',poster.size,'#0e0a17')
    shade.putalpha(Image.linear_gradient('L').resize(poster.size).point(lambda x:max(0, min(235,4*x-600))))
    poster.paste(shade,mask=shade)
    badge=emblem.resize((420,145),Image.Resampling.LANCZOS)
    poster.paste(badge,(40,250),badge)
    poster.save(folder/'share-banner.jpg',quality=93,optimize=True)
    subprocess.run([NODE,'wx/atlas.cjs',str(folder)],cwd=ROOT,check=True)
    return json.loads((folder/'icons.json').read_text())


def audio(folder):
    ff=os.getenv('FFMPEG') or shutil.which('ffmpeg')
    if not ff:
        import imageio_ffmpeg
        ff=imageio_ffmpeg.get_ffmpeg_exe()
    try:
        import numpy
        python=sys.executable
    except ImportError:
        python=str(RUNTIME/'python/bin/python3')
    subprocess.run([python,'-B',str(SRC/'synth.py'),str(folder),ff],check=True)


def bundle(out, args, atlas):
    def js(obj):
        return json.dumps(obj,ensure_ascii=False,separators=(',',':'))
    rows=(ROOT/'src/i18n/translations.js').read_text().split('`')[1].strip().splitlines()
    zh={k:v for k,_,v,*rest in (r.split('|') for r in rows if r.strip())
        if k not in ('online','create','join','match','offline','rate','demo','language')}
    units=dict(rewardedVideo=args.rewarded_ad,interstitial=args.interstitial_ad)
    parts=["(function(){'use strict'",'const TITLE='+js(args.title),'const AD_UNITS='+js(units),
           'const atlas='+js(atlas),'const zh='+js(zh)]
    for name in ('game','ai','profile'):
        raw=(ROOT/('src/core/'+name+'.js')).read_text()
        parts.append(re.sub(r'^import .*?$|^export ', '', raw, flags=re.M))
    for name in ('env','storage','audio','ads','social'):
        parts.append((SRC/'wx-sdk'/(name+'.js')).read_text().replace('export ',''))
    for name in ('app','paint','scenes','modals','loop'):
        parts.append((SRC/(name+'.js')).read_text())
    (out/'game.js').write_text('\n;\n'.join(parts)+'\n})();\n')
    config=json.loads((SRC/'project.config.json').read_text())
    config.update(appid=args.appid,projectname=args.title)
    (out/'project.config.json').write_text(js(config))
    shutil.copyfile(SRC/'game.json',out/'game.json')
    shutil.copyfile(SRC/'openDataContext/index.js',out/'openDataContext/index.js')


def main():
    p=argparse.ArgumentParser()
    p.add_argument('--title',default='魔药酒馆对决')
    p.add_argument('--appid',default='touristappid')
    p.add_argument('--rewarded-ad',default='')
    p.add_argument('--interstitial-ad',default='')
    p.add_argument('--test-ads',help='isolated verification directory under dist')
    args=p.parse_args()
    if not re.fullmatch('[一-鿿]{1,12}',args.title):
        p.error('请使用一至十二个汉字')
    out=ROOT/'dist/wx-minigame'
    if args.test_ads:
        out=Path(args.test_ads).resolve()
        if out.parent!=ROOT/'dist' or not out.name.startswith('wx-ad-test-'):
            p.error('invalid temporary directory')
    for sub in ('audio','art','openDataContext'):
        (out/sub).mkdir(parents=True,exist_ok=True)
    os.environ['TMPDIR']=str(ROOT/'dist')
    atlas=art(out/'art',args.title)
    audio(out/'audio')
    bundle(out,args,atlas)
    subprocess.run([sys.executable,'-B',str(ROOT/'tools/audit_wx.py'),str(out)],check=True)


if __name__=='__main__':
    main()
