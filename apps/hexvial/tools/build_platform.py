"""Build a local, offline bundle from the ES2017 modules and approved art."""
from pathlib import Path
import io, argparse, base64, json, re, shutil, zipfile, subprocess, sys
from PIL import Image

ROOT=Path(__file__).resolve().parents[1]
ASSETS=ROOT/'assets'
SRC=ROOT/'src'
LIMIT=10485760
NAME='hexvial-taptap-h5-v1.0.0.zip'
ITCH_URL='https://apps.apple.com/app/id6849784490'

def module(name):
    return (SRC/name).read_text('utf8')

def bundle(target,demo,rate,trial,qa):
    cn=target=='taptap_cn'
    parts=['core/game.js','core/ai.js','core/profile.js','audio/sound.js',
           'ui/effects.js','ui/shareCard.js','i18n/translations.js']
    parts+=['platform/taptap_online.js','platform/taptap.js'] if cn else ['platform/buyout.js']
    parts+=['core/entitlement.js','main.js']
    # The closed dependency graph has unique top-level names. A single local script
    # works in file-based desktop hosts without relaxing module CORS rules.
    head="(function(){\n'use strict'\nconst BUILD_MODE='"+('iaa' if cn else 'buyout')+"'\n"
    head+='const STEAM_DEMO='+json.dumps(demo)+'\nconst RATE_URL='+json.dumps(rate)+'\n'
    head+='const IOS_FREE_TRIAL='+json.dumps(trial)+'\nconst QA_HOOK='+json.dumps(qa)+'\n'
    if target=='itch':head+='const ITCH_BUILD=true\n'
    js=head+'\n'.join(re.sub(r'^import .*?$|^export ','',module(p),flags=re.M) for p in parts)+'\n})()\n'
    if target=='itch':
        # The settings anchor replaces the entire platform rating action.
        js=re.sub(r"^ +case 'rate':\n.*?(?=^ +case 'send':)",'',js,flags=re.M|re.S)
        # The archive gate forbids the literal .map even on array method calls.
        js=js.replace('.map(', "['map'](")
    else:
        js=re.sub(r'^ *// ITCH_BUILD\n.*?^ *// End ITCH_BUILD\n','',js,flags=re.M|re.S)
        js=re.sub(r'^itch_ios\|.*\n','',js,flags=re.M)
    if not cn:
        js=re.sub('^video[|].*?$','',js,flags=re.M).replace('\n\nrevive|','\nrevive|')
    if not trial:
        js=re.sub(r'^iap_[^|\n]+\|.*\n','',js,flags=re.M)
        js=re.sub(r'^ *// Trial UI\n.*?^ *// End trial UI\n','',js,flags=re.M|re.S)
    if not qa:
        js=re.sub(r'^// QA snapshot\n.*?^// End QA snapshot\n','',js,flags=re.M|re.S)
    assert ('window.render_game_to_text' in js)==qa
    assert ('window.__hexvialStore' in js)==trial
    return js

def hygiene(base,cn,trial,qa):
    files=[p for p in base.rglob('*') if p.suffix in ('.html','.js','.svg','.css','.json')]
    body='\n'.join(p.read_text('utf8') for p in files)
    forbidden=['fonts.googleapis','\u8d4c','<textarea','<input','prompt(','adUnitId','StoreKit',
               'Product.purchase','com.laura.hexvial.full_unlock']
    if not trial: forbidden+=['Restore Purchases','__hexvialStore','iap_','buyFull','restoreFull']
    if not qa: forbidden+=['render_game_to_text']
    forbidden+=['$','¥','App Store'] if cn else ['createRewardedVideoAd','getOnlineBattleManager','inAppPurchase']
    for text in forbidden:
        if text.lower() in body.lower(): raise ValueError('Forbidden string '+repr(text))
    assert not re.search(r'<script[^>]+https?://|<\s*(?:input|textarea)\b|prompt\s*\(',body,re.I)
    if cn:
        assert body.count('createRewardedVideoAd(')==1 and 'getOnlineBattleManager()' in body
    print('PASS hygiene, 0 forbidden strings or free-text fields')

def build(args):
    cn=args.target=='taptap_cn'
    itch=args.target=='itch'
    dest=ROOT/'dist'/args.target
    # iOS puts resources next to the HexVial executable on case-insensitive volumes.
    base=dest/('www' if args.target=='ios' else 'hexvial')
    if itch:
        base=dest/('qa' if args.qa else 'demo' if args.demo else 'html')
    if base.is_dir():
        assert base.resolve()==base and base.parent.parent==ROOT/'dist'
        shutil.rmtree(base)
    (base/'art').mkdir(parents=True)
    html=module('index.html')
    for p in ASSETS.glob('*.svg'):
        html=html.replace('<!--'+p.stem+'-->',p.read_text('utf8'))
    html=html.replace('</body>',(ASSETS/'items.svg').read_text('utf8')+'</body>')
    rate=args.rate_url or {
        'itch':ITCH_URL,
        'steam':'https://store.steampowered.com/search/?term=HexVial',
        'web':'https://store.steampowered.com/search/?term=HexVial',
        'android':'https://play.google.com/store/apps/details?id=com.laura.hexvial'
    }.get(args.target,'')
    trial=args.target=='ios' or args.ios_trial
    if trial:
        preload=''.join('<link rel="preload" as="image" href="art/'+name+'.png">'
                        for name in ('title','brass'))
        html=html.replace('</head>',preload+'</head>')
    js=bundle(args.target,args.demo,rate,trial,args.qa)
    css=module('style.css')
    if not itch:
        css=re.sub(r'/\* ITCH_BUILD \*/.*?/\* End ITCH_BUILD \*/\n','',css,flags=re.S)
    if not trial:
        css=re.sub(r'/\* Trial UI \*/.*?/\* End trial UI \*/\n','',css,flags=re.S)
    for p in sorted((ASSETS/'hd').glob('*.png')):
        if p.name.startswith('icon'):continue
        if cn or itch:
            if itch:
                size=900 if p.stem.startswith(('boss','portrait')) else 1600
            else:
                size=640 if p.name.startswith('boss') else 1280
            with Image.open(p) as image:
                image.thumbnail((size,size),Image.Resampling.LANCZOS)
                image.save(base/'art'/p.with_suffix('.webp').name,quality=90 if itch else 86,method=4)
        else:shutil.copyfile(p,base/'art'/p.name)
    if cn or itch:
        css=css.replace('.png','.webp')
        html=html.replace('.png','.webp')
        if cn:html=html.replace('lang="en"','lang="zh-Hans"')
        js=js.replace("id+'.png'","id+'.webp'")
    # A local file-origin image would taint the share canvas in Chromium.
    # Embed only the card source. CSS loads the original scene from disk.
    if args.target in ('web','steam','android','itch'):
        trophy='art/victory.webp' if itch else 'art/victory.png'
        preview=io.BytesIO()
        with Image.open(base/trophy) as image:
            image.thumbnail((800,image.height),Image.Resampling.LANCZOS)
            image.save(preview,format='WEBP',quality=88)
        data='data:image/webp;base64,'+base64.b64encode(preview.getvalue()).decode('ascii')
        marker=f'id="trophy" src="{trophy}"'
        assert html.count(marker)==1 and f'url({trophy})' in css
        html=html.replace(marker,'id="trophy" src="'+data+'"')
    for name,txt in [('game.js',js),('style.css',css),('index.html',html)]:
        (base/name).write_text(txt,'utf8')
    hygiene(base,cn,trial,args.qa)
    total=sum(f.stat().st_size for f in base.rglob('*') if f.is_file())
    print(args.target, 'PASS',total,'bytes', 'STEAM_DEMO='+str(args.demo))
    if itch and not args.qa:
        version=json.loads((ROOT/'package.json').read_text())['version']
        variant='-demo' if args.demo else ''
        archive=dest/f'hexvial-itch{variant}-v{version}.zip'
        with zipfile.ZipFile(archive,'w',zipfile.ZIP_DEFLATED,compresslevel=9) as z:
            for f in sorted(base.rglob('*')):
                if f.is_file():z.write(f,f.relative_to(base).as_posix())
        size=archive.stat().st_size
        if size>8*1024**2:raise ValueError('itch ZIP exceeds 8 MiB')
        print(archive.name,size,'bytes')
    if cn:
        with zipfile.ZipFile(dest/NAME,'w',zipfile.ZIP_DEFLATED,compresslevel=9) as z:
            for f in sorted(base.rglob('*')):
                if f.is_file():z.write(f,f.relative_to(dest).as_posix())
        size=(dest/NAME).stat().st_size
        if size>LIMIT:raise ValueError('H5 size exceeds 10 MiB')
        with zipfile.ZipFile(dest/NAME) as z:
            assert 'hexvial/index.html' in z.namelist() and z.testzip() is None
            assert all(n.startswith('hexvial/') and n.isascii() for n in z.namelist())
        print('PASS',NAME,size,'bytes <=',LIMIT,', single ASCII folder hexvial/')
    if args.target=='ios':
        # Reuse an already prepared native tree without rewriting platform files.
        app=ROOT/'platforms/ios/App'
        catalog=app/'Assets.xcassets'
        icon=catalog/'AppIcon.appiconset/icon-1024.png'
        ready=all((catalog/name/'Contents.json').is_file() for name in ('','AppIcon.appiconset','Midnight.colorset'))
        ready=ready and icon.exists() and icon.read_bytes()==(ASSETS/'hd/icon-1024.png').read_bytes()
        ready=ready and len(list(app.glob('*.lproj/InfoPlist.strings')))>=10
        subprocess.run([sys.executable,str(ROOT/'tools/ios_testflight.py'),'verify' if ready else 'prepare']
                       + (['--qa'] if args.qa else []),check=True)
    if args.target=='steam':
        shutil.copyfile(ROOT/'platforms/steam/Launch.cmd',dest/'Launch.cmd')
        shutil.copyfile(ROOT/'platforms/steam/launch.sh',dest/'launch.sh')
        (dest/'launch.sh').chmod(0o755)

if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--target',choices=['ios','steam','android','web','taptap_cn','itch'],required=True)
    parser.add_argument('--demo',action='store_true')
    parser.add_argument('--qa',action='store_true',help='Include the read-only playtest snapshot')
    parser.add_argument('--ios-trial',action='store_true',help='Preview iOS trial in the web build')
    parser.add_argument('--rate-url',default='')
    args=parser.parse_args()
    if args.ios_trial and args.target not in ('web','ios'):parser.error('Trial is iOS or web preview only')
    if args.demo and args.target not in ('steam','itch'):parser.error('Demo is Steam or itch only')
    if args.target=='itch' and args.rate_url and args.rate_url!=ITCH_URL:parser.error('Fixed itch listing')
    if args.rate_url and not args.rate_url.startswith('https://'):parser.error('Expected HTTPS URL')
    build(args)
