"""Refresh the station's vendored core, artwork and offline audio. No platform packaging."""
import json
import os
from pathlib import Path
import runpy
import shutil
import subprocess
import sys
from tempfile import TemporaryDirectory

sys.dont_write_bytecode = True
ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'douyin-station'
runtime = Path.home() / '.cache/codex-runtimes/codex-primary-runtime/dependencies'
node = shutil.which('node') or runtime / 'node/bin/node'
ffmpeg = os.environ.get('FFMPEG') or shutil.which('ffmpeg')
if not ffmpeg:
    import imageio_ffmpeg
    ffmpeg = imageio_ffmpeg.get_ffmpeg_exe()

for name in ['game', 'ai', 'profile']:
    shutil.copyfile(ROOT / f'src/core/{name}.js', OUT / f'core/{name}.js')
for path in (ROOT / 'assets/hd').glob('*.png'):
    shared = path.stem in ('portrait', 'boss0', 'vials', 'brass')
    shutil.copyfile(path, OUT / ('art' if shared else 'detail/assets') / path.name)

# Reuse the project's native logo renderer and SVG sprite exporter on the build host.
art = OUT / 'art'
runpy.run_path(str(ROOT / 'tools/build_wx.py'))['logo']('魔药酒馆对决').save(art / 'logo-cn.png')
with TemporaryDirectory(dir=os.environ.get('HEX_BUILD_TMP')) as tmp:
    subprocess.run([node, 'wx/atlas.cjs', tmp], cwd=ROOT, check=True)
    shutil.copyfile(Path(tmp) / 'icons.png', art / 'icons.png')
    atlas = (Path(tmp) / 'icons.json').read_text()
# Bake the four round avatar frames for all scenes into one shared sprite atlas.
subprocess.run([node, '-e', """
const {createCanvas,loadImage} = require('./wx/toolchain.cjs').dependency('@napi-rs/canvas')
const out=createCanvas(1280,320), ctx=out.getContext('2d')
Promise.all([0,1,2,3].map(i=>loadImage('assets/hd/boss'+i+'.png'))).then(images=>{
  images.forEach((img,i)=>{
    ctx.beginPath()
    ctx.arc(160+320*i,160,160,0,2*Math.PI)
    ctx.fill()
  })
  ctx.globalCompositeOperation='source-in'
  const row=createCanvas(1280,320), r=row.getContext('2d')
  images.forEach((img,i)=>r.drawImage(img,320*i,0,320,320))
  ctx.drawImage(row,0,0)
  require('fs').writeFileSync(process.argv[1],out.toBuffer('image/png'))
})
""", art / 'heads.png'], cwd=ROOT, check=True)
rows = (ROOT / 'src/i18n/translations.js').read_text().split('`')[1].strip().splitlines()
exclude = 'share online create join match offline rate demo language privacy video revive reroll noReward'.split()
zh = {k: v for k, _, v, *_ in (r.split('|') for r in rows if r.strip()) if k not in exclude}
(OUT / 'data.js').write_text(f'export const atlas = {atlas}\nexport const zh = ' +
                              json.dumps(zh, ensure_ascii=False, indent=2) + '\n')
scenes = (ROOT / 'wx/scenes.js').read_text()
details = scenes.split('const relicDetails=')[1].split('function relicCard')[0]
colors = (ROOT / 'wx/paint.js').read_text().split('const cloths=')[1].split('const tau')[0]
(OUT / 'scenes/catalog.js').write_text('export const relicDetails = ' + details + 'export const cloths = ' + colors)

# Preserve the oscillator, noise and reflection timings of the supplied 24 kHz recipe.
try:
    import numpy
    python = sys.executable
except ImportError:
    python = runtime / 'python/bin/python3'
subprocess.run([python, '-B', '-c', """
import runpy, subprocess, sys
from pathlib import Path
s = runpy.run_path('wx/synth.py')
for name, samples in [('bgm',s['music']()), *s['effects']()]:
    subprocess.run([sys.argv[1], '-v','error','-y','-f','f32le','-ar',str(s['RATE']),
        '-ac','1','-i','-','-ar','44100','-b:a','128k' if name=='bgm' else '80k',
        '-map_metadata','-1',str(Path(sys.argv[2])/(name+'.mp3'))],
        check=True,input=samples.astype('<f4').tobytes())
""", ffmpeg, OUT / 'audio'], cwd=ROOT, check=True)
