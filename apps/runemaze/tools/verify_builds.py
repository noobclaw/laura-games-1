import hashlib,os,subprocess,zipfile
from build_platform import TARGETS,ROOT,build

for target in TARGETS:
    build(target)
    dest=ROOT/'dist'/target
    root=dest/('www' if target=='ios' else 'runemaze')
    js=root/'game.js'
    subprocess.run([os.environ.get('NODE','node'),'--check',str(js)],check=True)
    body=js.read_text('utf8')
    assert 'render_game_to_text' not in body
    assert 'const QA_HOOK=false' in body
    assert ('const IOS_FREE_TRIAL=true' in body)==(target=='ios')
    assert ('createRewardedVideoAd' in body)==(target=='taptap_cn')
    assert ('__runemazeStore' in body)==(target=='ios')
    assert len(list((root/'sprites').glob('*.png')))==26
    if target in ['taptap_cn','xhs','233']:
        archive,=dest.glob('*.zip')
        prefix='runemaze/' if target=='taptap_cn' else ''
        with zipfile.ZipFile(archive) as z:
            assert z.testzip() is None
            assert prefix+'index.html' in z.namelist()
            assert all(n.isascii() and n.startswith(prefix) for n in z.namelist())
            assert len(z.namelist())<=200
            assert z.read(prefix+'game.js')==js.read_bytes()
    print(target,hashlib.sha256(js.read_bytes()).hexdigest())
