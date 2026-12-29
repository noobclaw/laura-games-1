"""Fail closed on unexpected output, incompatible syntax or prohibited APIs."""
from collections import Counter
from pathlib import Path
import json
import re
import shutil
import subprocess
import sys
from PIL import Image

ROOT=Path(__file__).resolve().parents[1]
NODE=shutil.which('node') or str(Path.home()/'.cache/codex-runtimes/codex-primary-runtime/dependencies/node/bin/node')
LIMIT=3670016
BANS={
    'DOM':r'\b(?:document|window|localStorage|sessionStorage|innerHTML|createElement|querySelector(?:All)?|WebAssembly|eval)\b|\bnew\s+Function\b',
    '文案':r'hexvial|alchemist\s*duel|轮盘|赌|老虎机|拉霸|奖金|taptap|app\s*store|storekit|恢复购买|256btc',
    '外链':r'(?:https?|wss?|ftp):|\b(?:fetch|XMLHttpRequest|WebSocket)\b|wx\s*\.\s*(?:request|uploadFile|downloadFile|connectSocket)',
    '诱导分享':r'(?:分享|转发)(?:给好友)?[，、\s]*(?:即可|有机会|就能|可|后|就)?(?:领|得|免费|送|获|有礼|奖励|复活|解锁)',
    '自由输入':r'<\s*(?:input|textarea)\b|\bshowKeyboard\b'
}


def check(ok,msg):
    if not ok:
        raise SystemExit('FAIL '+msg)


def audit(out):
    def read(name):
        return json.loads((out/name).read_text())
    sizes=Counter()
    files={}
    scripts=[]
    for path in sorted(out.rglob('*')):
        check(not path.is_symlink(),str(path))
        if not path.is_file():
            continue
        key=path.relative_to(out).as_posix()
        files[key]=path.stat().st_size
        sizes[key.split('/')[0] if '/' in key else 'root']+=files[key]
        check(files[key]>0,'空文件 '+key)
        if path.suffix in ('.js','.json'):
            text=path.read_text()
            if path.suffix=='.json':
                read(key)
            else:
                scripts.append(str(path))
            for tag,pattern in BANS.items():
                match=re.search(pattern,text,re.I)
                check(not match,key+' '+tag+' '+(match.group() if match else ''))
        if path.suffix in ('.jpg','.png'):
            with Image.open(path) as im:
                check(im.format==('JPEG' if path.suffix=='.jpg' else 'PNG'),key)
                if 'boss' in key: check(im.size==(320,320),key)
                if 'share-banner' in key: check(im.size==(500,400),key)
                im.verify()
    total=sum(sizes.values())
    print(dict(sizes),'total',total,'/',LIMIT,flush=True)
    check(total<=LIMIT,'包体超限')
    expected={'game.js','game.json','project.config.json','openDataContext/index.js','art/icons.json'}
    for prefix,ext,names in [('art','jpg','title portrait victory hall share-banner'),
         ('art','png','boss0 boss1 boss2 boss3 brass vials logo-cn icons'),
         ('audio','mp3','bgm click glass elixir hex item win lose bell seal')]:
        expected.update(prefix+'/'+n+'.'+ext for n in names.split())
    check(expected==set(files),'文件差异 '+str(expected.symmetric_difference(files)))
    bgm=files['audio/bgm.mp3']
    check(bgm<=180000 and sizes['audio']-bgm<=120000 and sizes['audio']<=300000,'音频超限')
    game=read('game.json')
    check(game['openDataContext']=='openDataContext' and game['deviceOrientation']=='portrait'
          and game['showStatusBar'] is False and game['networkTimeout'],'game.json')
    cfg=read('project.config.json')
    check(cfg['appid'] and cfg['compileType']=='game' and cfg['setting']['es6'] is False
          and cfg['setting']['minified'] is False and re.fullmatch('[一-鿿]+',cfg['projectname']),'project.config')
    atlas=read('art/icons.json')
    ids=set('heart heartGreen hex elixir bell settings tutorial daily relics endless goblet rival share lucky title0 gameplay0 gameplay1 victory0 victory1'.split())
    for name,count in [('crest',4),('item',10),('relic',3)]:
        ids.update(name+str(i) for i in range(count))
    check(ids<=atlas.keys(),'图集缺项')
    im=Image.open(out/'art/icons.png').convert('RGBA')
    for name,(x,y,w,h) in atlas.items():
        check(x>=0 and y>=0 and x+w<=im.width and y+h<=im.height and w>=96 and h>=96
              and im.crop((x,y,x+w,y+h)).getbbox(),name)
    subprocess.run([NODE,'-e',"""
      const acorn=require('./wx/toolchain.cjs').dependency('acorn')
      for(const file of process.argv.slice(1)){
        acorn.parse(require('node:fs').readFileSync(file,'utf8'),{ecmaVersion:2017,sourceType:'script'})
      }
      console.log('Acorn',acorn.version,'ES2017 PASS',process.argv.length-1)
    """,*scripts],cwd=ROOT,check=True)
    print('PASS',len(files),'files,',len(atlas),'sprites, BGM',bgm,'SFX',sizes['audio']-bgm,
          'JSON / DOM / 文案 / 外链 / 诱导分享 / 自由输入')


if __name__=='__main__':
    audit(Path(sys.argv[1]).resolve() if len(sys.argv)>1 else ROOT/'dist/wx-minigame')
