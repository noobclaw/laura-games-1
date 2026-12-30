"""Assemble an offline module, retaining only the target's catalog and adapters."""
import argparse,json,re,shutil,zipfile
from pathlib import Path
from check_l10n import catalogs,ROOT
SRC=ROOT/'src'
TARGETS='web ios poki taptap_cn xhs 233 android'.split()
def load(file):
    return (SRC/file).read_text('utf8')
def script(name):
    return re.sub('^import .*','',load(name+'.js'),flags=re.M).replace('export ','')
def build(target,trial=False,qa=False):
    assert target in TARGETS
    trial=target=='ios' or target=='web' and trial
    cn=target in ['xhs','233','taptap_cn']
    offline=cn or target=='poki'
    dest=ROOT/'dist'/target
    root=dest/('www' if target=='ios' else 'runemaze')
    root.mkdir(parents=True,exist_ok=True)
    if (root/'sprites').exists():shutil.rmtree(root/'sprites')
    for folder in ['render3d','vendor']:
        (root/folder).mkdir(exist_ok=True)
        for p in (SRC/folder if folder=='render3d' else ROOT/folder).iterdir():
            if p.suffix in ['.js','.txt']:shutil.copyfile(p,root/folder/p.name)
    languages,words=catalogs()
    if offline:
        lang='zh-Hans' if cn else 'en'
        languages={lang:languages[lang]}
        words={lang:words[lang]}
    if not trial:
        for d in words.values():
            for k in ['unlock','trial','restore','pending','unlockOK','restoreEmpty']:
                d.pop(k)
    parts=["'use strict'", "const PLATFORM='"+target+"'",
           'const IOS_FREE_TRIAL='+json.dumps(trial),'const QA_HOOK='+json.dumps(qa),
           'const languages='+json.dumps(languages,ensure_ascii=False),
           'const words='+json.dumps(words,ensure_ascii=False)]
    for file in ['core/data','core/engine','core/entitlement','audio/sound','platform/base']:
        parts.append('function access(){return true}' if file=='core/entitlement' and not trial else script(file))
    parts.append(script('platform/sliders' if cn else 'platform/volume'))

    if trial: parts.append(script('platform/ios'))
    if target in ('poki','taptap_cn'):
        parts.extend([script('platform/boost'),script('platform/'+('tap' if cn else 'poki'))])
    parts.append(script('main'))
    if qa: parts.append(script('platform/qa'))
    js="import * as view from './render3d/scene3d.js'\n"+'(function(){\n'+';\n'.join(parts)+'\n})();\n'
    funcs=re.findall(r'^function (\w+)\(',js,re.M)
    assert len(funcs)==len(set(funcs)),[k for k in funcs if funcs.count(k)>1]
    page=load('visual_proof.html').replace('<base href="../dist/web/runemaze/">','').replace('lang="en"','lang="'+next(iter(words))+'"').replace('<title>RuneMaze','<title>'+next(iter(words.values()))['name'])
    files={'index.html':page,'game.js':js,'game.css':load('game.css')}
    for name,body in files.items():(root/name).write_text(body,'utf8')
    combined=''.join(files.values())+''.join(p.read_text('utf8') for p in (root/'render3d').glob('*.js'))
    if offline:
        assert not re.search(r'https?://|fetch\b|storekit|purchase|iap\b|adUnitId|AppStore',combined,re.I)
        if cn:
            assert not re.search('[a-zA-Z]', ''.join(words['zh-Hans'].values()))
        else:assert not re.search('[\u3400-\u9fff]',combined)
    if cn:
        for pat in [r'[$¥￥]|<input',r'gambl|casino|dice|slot|roulette|lottery|赌博|抽奖|赌|骰|博彩|老虎机']:
            match=re.search(pat,combined,re.I)
            assert not match,combined[match.start()-24:match.end()+24]
    assert ('render_game_to_text' in combined)==qa
    paths=sorted(p for p in root.rglob('*') if p.is_file())
    size=sum(p.stat().st_size for p in paths)
    assert len(paths)<=200 and size<=6*1024**2
    if cn:
        folder='taptap-h5' if target=='taptap_cn' else target
        archive=dest/('runemaze-'+folder+'-v1.0.0.zip')
        with zipfile.ZipFile(archive,'w',zipfile.ZIP_DEFLATED) as z:
            for p in paths:z.write(p,p.relative_to(dest if target=='taptap_cn' else root).as_posix())
        assert archive.stat().st_size<=5*1024**2
    print(target,len(paths),'files',size,'bytes','QA' if qa else 'production')
if __name__=='__main__':
    args=argparse.ArgumentParser()
    args.add_argument('--target',choices=TARGETS,required=True)
    args.add_argument('--ios-trial',action='store_true')
    args.add_argument('--qa',action='store_true')
    a=args.parse_args()
    build(a.target,a.ios_trial,a.qa)
