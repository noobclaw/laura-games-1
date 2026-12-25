"""Build the offline mini-tool in isolation. Run after npm ci --ignore-scripts."""
import hashlib, json, os, re, shutil, subprocess, sys, tempfile, zipfile
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
os.chdir(ROOT)
HOME = Path.home()
NODE = shutil.which('node') or str(HOME/'.cache/codex-runtimes/codex-primary-runtime/dependencies/node/bin/node')
AUDIT = Path(os.environ.get('XHS_AUDIT', HOME/'.local/share/xhs-minitool-skill/minitool-zip-builder/scripts'))
FF = os.environ.get('FFMPEG', str(HOME/'Library/Python/3.9/lib/python/site-packages/imageio_ffmpeg/binaries/ffmpeg-macos-aarch64-v7.1'))
DIST = ROOT/'dist'
OUT = DIST/'xhs-minitool'
ZIP = DIST/'reellegion-xhs-1.0.3.zip'
ASSETS = Path('public/assets')
X = Path('xhs')


def sources(src):
    shutil.copytree('src',src,ignore=shutil.ignore_patterns('platform','i18n','benefits.ts','treasury.ts',
        'iap.ts','channel.ts','growth.ts','poster.ts','audio.ts','session.ts'))
    (src/'i18n').mkdir()
    for dest in ['host.ts','stage.ts','ui/social.ts','ui/community.ts','ui/session.ts','ui/poster.ts','engine/audio.ts','i18n/index.ts']:
        shutil.copy(X/('i18n.ts' if dest.startswith('i18n') else Path(dest).name),src/dest)
    zh=json.loads(Path('src/i18n/zh-Hans.json').read_text())
    zh={k:re.sub(r'(?<=\d)G','金',v) for k,v in zh.items() if not k.startswith(('gift.','iap.')) and
        k not in ('rate','feedback','privacy','upgrade','video','lang','hide','mute')}
    # The gold-bounty relic is unrelated to the removed storefront of the same name.
    zh['item.gold_vault']=zh.pop('item.treasury')
    # No index operations. Patch only the private scratch tree, never this checkout.
    for patch in ['port.patch', 'landscape.patch']:
        subprocess.run(['git','apply','--no-index','--whitespace=error',ROOT/'xhs'/patch],
                       cwd=src, check=True)
    zh.update(title='拉霸召唤军团',sub='转动齿轮，召唤援军',emblem='拉霸召唤军团',keys='下拉转动 · 上滑微调',supply='七日补给 · 每天八点（北京时间）')
    (src/'i18n/zh.json').write_text(json.dumps(zh,ensure_ascii=False))
    shutil.copy(X/'compat.js',src/'compat.js')
    css=(src/'ui/style.css').read_text().split('.offers {')[0].replace("url('/assets","url('./assets")
    # Logical width is always the long axis. Keep the game's vmin/vmax units unchanged.
    css += (X/'style.css').read_text()
    css = re.sub(r'(?<=\d)vw\b', 'vmax', css)
    css = re.sub(r'(?<=\d)d?vh\b', 'vmin', css)
    assert 'backdrop-filter' not in css and 'aspect-ratio:1/1' not in css
    (OUT/'game.css').write_text(css)
    subprocess.run([NODE,'node_modules/typescript/bin/tsc','--target','es2020','--module','esnext',
        '--moduleResolution','Bundler','--skipLibCheck','--noEmit','--strict','--noUnusedLocals',
        '--resolveJsonModule',src/'main.ts'],check=True)
    subprocess.run([NODE,'-e',"""require('esbuild').buildSync({entryPoints:[process.argv[1]],bundle:true,minify:true,charset:'utf8',format:'iife',target:['es2017','chrome61'],outfile:process.argv[2]})""",src/'main.ts',OUT/'game.js'],check=True)

def transcode():
    target=OUT/'audio'
    target.mkdir()
    def ff(source,*args):
        return subprocess.run([FF,'-hide_banner','-nostats','-y','-i',source,*args],
            stderr=subprocess.PIPE,text=True,check=True).stderr
    def peak(f):
        log=ff(f,'-af','volumedetect','-f','null','-')
        return float(re.search(r'max_volume: ([-.0-9]+)',log)[1])
    bg=target/'bgm.mp3'
    ff(ASSETS/'audio/bgm_warforge.wav','-af','volume=12.75dB,alimiter=limit=0.68:level=false:latency=true',
        '-ar','24000','-b:a','56k',bg)
    stats=json.loads(re.search(r'\{[^{}]+"input_i"[^{}]+\}',ff(bg,'-af','loudnorm=print_format=json','-f','null','-'))[0])
    lufs,dbtp=float(stats['input_i']),float(stats['input_tp'])
    decoded=subprocess.check_output([FF,'-loglevel','error','-i',bg,'-f','s16le','-'])
    import wave
    with wave.open(str(ASSETS/'audio/bgm_warforge.wav')) as raw:
        assert len(decoded)==raw.getnframes()*raw.getsampwidth()*raw.getnchannels()
    print('Music',lufs,dbtp,bg.stat().st_size)
    assert -17<=lufs<=-15 and dbtp<=-2 and bg.stat().st_size<=260000
    peaks={}
    for name in 'lever reel_tick reel_stop jackpot win_line hit_melee hit_crit evolve forge_anvil coin victory defeat'.split():
        src=ASSETS/('audio/'+name+'.wav')
        dst=target/(name+'.mp3')
        gain=-4.5-peak(src)
        for _ in range(3):
            ff(src,'-af',f'volume={gain}dB','-ar','24000','-b:a','80k',dst)
            peaks[name]=peak(dst)
            if -6<=peaks[name]<=-3: break
            gain+=-4.5-peaks[name]
        assert -6<=peaks[name]<=-3
    size=sum(f.stat().st_size for f in target.iterdir() if f!=bg)
    assert size<=220000
    return dict(lufs=lufs,dBTP=dbtp,bgmBytes=bg.stat().st_size,sfxBytes=size,peaks=peaks)


def build():
    DIST.mkdir(exist_ok=True)
    if OUT.exists():
        if OUT.is_symlink() or subprocess.check_output(['git','ls-files','--','dist/xhs-minitool']):
            raise ValueError('Unsafe build destination')
        shutil.rmtree(OUT)
    OUT.mkdir()
    shutil.copy(X/'index.html',OUT)
    with tempfile.TemporaryDirectory() as d:sources(Path(d)/'src')
    meta=transcode()
    for f in sorted(ASSETS.rglob('*')):
        if f.suffix not in ('.webp','.png'):continue
        dest=OUT/'assets'/('crest.webp' if f.suffix=='.png' else f.relative_to(ASSETS))
        dest.parent.mkdir(exist_ok=True,parents=True)
        Image.open(f).save(dest,quality=89,method=4)
    files=sorted(f for f in OUT.rglob('*') if f.is_file())
    assert len(files)<=150 and all(f.stat().st_size<1.5*1024**2 for f in files)
    forbidden=r'https?://|\bfetch\b|XMLHttpRequest|WebSocket|EventSource|RTCPeerConnection|WebAssembly|\bwasm\b|\beval\b|new Function|localStorage|sessionStorage|indexedDB|navigator\.(clipboard|share)|window\.(open|prompt)|javascript:|<iframe|taptap|storekit|\biap\b|treasury|transactionId|rewardedVideo|GRANT_VIDEO|adCount|purchase|联机|内购|(?<!持续更新零)广告|购买'
    for f in files:
        if f.suffix in ['.html','.js','.css']:
            hit=re.search(forbidden,f.read_text(),re.I)
            if hit:raise ValueError((f,hit))
    subprocess.run([NODE,'-e',"""for (const path of process.argv.slice(1))
      require('acorn').parse(require('fs').readFileSync(path,'utf8'),{ecmaVersion:2017,sourceType:'script'})""",
      *OUT.rglob('*.js')],check=True)
    with zipfile.ZipFile(ZIP,'w') as z:
        for f in files:z.writestr(zipfile.ZipInfo(f.relative_to(OUT).as_posix()),f.read_bytes(),zipfile.ZIP_DEFLATED,9)
    with zipfile.ZipFile(ZIP) as z:
        assert not z.testzip() and z.namelist().count('index.html')==1
        assert all(z.read(n)==(OUT/n).read_bytes() for n in z.namelist())
    audits=[]
    for cmd,target in [([NODE,AUDIT/'audit_artifact.mjs'],OUT),([NODE,AUDIT/'audit_artifact.mjs'],ZIP),([sys.executable,AUDIT/'audit_artifact.py'],ZIP)]:
        result=subprocess.check_output([*cmd,target],text=True)
        print(result)
        assert 'PASS:' in result and '0 warning(s)' in result and 'WARN:' not in result
        audits.append(result.strip())
    assert ZIP.stat().st_size<=6.5*1024**2
    meta.update(version='1.0.3',files=len(files),bytes=ZIP.stat().st_size,sha256=hashlib.sha256(ZIP.read_bytes()).hexdigest(),
        largest=max(f.stat().st_size for f in files),audits=audits,acorn='ES2017 script')
    print(meta)
    (DIST/'xhs-build.json').write_text(json.dumps(meta,indent=2))

if __name__=='__main__':build()
