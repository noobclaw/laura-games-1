import os
import shutil
import subprocess
from ios_testflight import ROOT, verify


def prepare():
    ios = ROOT / 'ios'
    subprocess.run(['npm', 'run', 'build'], cwd=ROOT, check=True,
                   env=dict(os.environ, VITE_CHANNEL='buyout_ios'))
    bundle = ios / 'WebBundle'
    if bundle.exists():
        shutil.rmtree(bundle)
    shutil.copytree(ROOT / 'dist', bundle)
    shutil.copyfile(ROOT / 'public/assets/icon-1024.png',
                    ios / 'Assets.xcassets/AppIcon.appiconset/icon-1024.png')
    verify(ios, project=True)
    print('WebBundle, icon, project and 10 locales verified')


if __name__ == '__main__':
    prepare()
