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
    assert not list(root.rglob('*.png'))
    assert '<script type="module" src="game.js"></script>' in (root/'index.html').read_text('utf8')
    for name in ('three.module.min.js','three.core.min.js','THREE-LICENSE.txt'):
        assert (root/'vendor'/name).read_bytes()==(ROOT/'vendor'/name).read_bytes()
    for module in root.rglob('*.js'):
        if module!=js:subprocess.run([os.environ.get('NODE','node'),'--check',str(module)],check=True)
    assert len(list((root/'render3d').glob('*3d.js')))==7
    assert ('PokiSDK' in body)==(target=='poki')
    assert 'https://' not in body and 'adUnitId' not in body
    runtime=body+'\n'.join(m.read_text('utf8') for m in (root/'render3d').glob('*.js'))
    assert 'http://' not in runtime and 'https://' not in runtime
    for term in ['createDynamicsCompressor','createStereoPanner','createDelay','function earlyWave','function cast','function orbit']:
        assert term in runtime,(target,term)
    assert ("type:'haptic'" in body)==(target=='ios')
    if target=='poki':
        import re
        assert not re.search('[\u3400-\u9fff]',runtime)
    if target=='taptap_cn':
        assert body.count('createRewardedVideoAd')==1
        assert body.index('platformInit=()=>{')<body.index('createRewardedVideoAd')
        assert "orientation:'portrait'" in body and 'window.tap?.getStorage' in body
        assert 'if(flight||!video)' in body and body.count('video.load()')==1
        assert 'video.show().catch(' in body and 'Number(err?.errCode ?? err?.errno)' in body
        assert body.count('.onClose(')==body.count('.onError(')==1
    if target in ['taptap_cn','xhs','233']:
        archive,=dest.glob('*.zip')
        assert archive.stat().st_size<=5*1024**2
        print(archive.name,archive.stat().st_size,'bytes')
        prefix='runemaze/' if target=='taptap_cn' else ''
        with zipfile.ZipFile(archive) as z:
            files={prefix+p.relative_to(root).as_posix():p for p in root.rglob('*') if p.is_file()}
            assert sorted(z.namelist())==sorted(files)
            assert all(z.read(k)==p.read_bytes() for k,p in files.items())
            assert z.testzip() is None
            assert prefix+'index.html' in z.namelist()
            assert all(n.isascii() and n.startswith(prefix) for n in z.namelist())
            assert len(z.namelist())<=200
            assert z.read(prefix+'game.js')==js.read_bytes()
    print(target,hashlib.sha256(js.read_bytes()).hexdigest())
