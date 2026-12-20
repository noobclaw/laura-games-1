import plistlib
import shutil
import sys
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'tools'))
import check_sim_launch as sim
import ios_testflight as ios


class LaunchTests(unittest.TestCase):
    def test_bad_images(self):
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp) / 'test.png'
            for color in ('white', 'black', 'red'):
                Image.new('RGB', (844, 390), color).save(path)
                with self.assertRaises(ValueError):
                    sim.measure(path)
                with self.assertRaisesRegex(ValueError, 'Launch image failed'):
                    sim.measure(path, viewport='844x390')

    def test_png_landscape(self):
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp) / 'launch.png'
            with Image.open(ROOT / 'public/assets/arena-bg.webp') as scene:
                scene.save(path)
                self.assertGreater(sim.measure(path)['rgbStd'], 18)
                scene.transpose(Image.Transpose.ROTATE_90).save(path)
                with self.assertRaisesRegex(ValueError, 'landscape'):
                    sim.measure(path)

    def test_viewport_overrides_framebuffer_orientation(self):
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp) / 'launch.png'
            with Image.open(ROOT / 'public/assets/arena-bg.webp') as scene:
                scene.save(path)
                for viewport in ('390x844', '390x390'):
                    with self.subTest(viewport=viewport), self.assertRaisesRegex(ValueError, 'landscape'):
                        sim.measure(path, viewport=viewport)
                for viewport in ('', '844x0', '844x390px'):
                    with self.subTest(viewport=viewport), self.assertRaisesRegex(ValueError, 'WxH'):
                        sim.measure(path, viewport=viewport)
                scene.transpose(Image.Transpose.ROTATE_90).save(path)
                stats = sim.measure(path, viewport='844x390')
                self.assertEqual(stats['viewport'], '844x390')
                self.assertLess(stats['width'], stats['height'])

    def test_simulators(self):
        def device(n, state='Shutdown'):
            return dict(name='iPhone '+str(n), udid=str(n), state=state)
        devices = {'com.apple.CoreSimulator.SimRuntime.iOS-18-9': [device(14)],
                   'com.apple.CoreSimulator.SimRuntime.iOS-18-10':
                       [device(16), device(17, 'Booted'), dict(device(18), isAvailable=False)]}
        self.assertEqual(sim.newest(devices), ('17', 'Booted'))


class BundleTests(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.app = Path(tmp.name)/'ReelLegion.app'
        shutil.copytree(ROOT/'ios/Resources', self.app)
        shutil.copy(ROOT/'ios/PrivacyInfo.xcprivacy', self.app)
        info = plistlib.loads((ROOT/'ios/Info.plist').read_bytes())
        info['CFBundleIdentifier'] = ios.BUNDLE
        self.info = self.app/'Info.plist'
        self.info.write_bytes(plistlib.dumps(info))
        (self.app/'WebBundle').mkdir()
        (self.app/'WebBundle/index.html').write_text('<main></main>')

    def test_verify(self):
        ios.verify_path(self.app)

    def test_bad_info(self):
        info = plistlib.loads(self.info.read_bytes())
        for key, value in [('UIRequiresFullScreen', False),
                           ('UISupportedInterfaceOrientations', ['UIInterfaceOrientationPortrait']),
                           ('UISupportedInterfaceOrientations~ipad',
                            info['UISupportedInterfaceOrientations~ipad'] + ['UIInterfaceOrientationPortrait']),
                           ('UISupportedInterfaceOrientations', ['UIInterfaceOrientationLandscapeLeft'] * 2),
                           ('CFBundleIdentifier', 'wrong'), ('ITSAppUsesNonExemptEncryption', True),
                           ('NSAppTransportSecurity', {'NSAllowsLocalNetworking': False})]:
            self.info.write_bytes(plistlib.dumps({**info, key: value}))
            with self.assertRaises(ValueError):
                ios.verify(self.app)

    def test_missing_resources(self):
        for name in ['PrivacyInfo.xcprivacy', 'WebBundle/index.html', 'ja.lproj/InfoPlist.strings']:
            p = self.app/name
            content = p.read_bytes()
            p.unlink()
            with self.assertRaises((ValueError, FileNotFoundError)):
                ios.verify(self.app)
            p.write_bytes(content)

    def test_skip_existing_membership(self):
        with patch.object(ios, 'api', return_value={'data': [{'id': '123'}]}) as api:
            ios.assign('g', '123')
            api.assert_called_once_with('betaGroups/g/relationships/builds')

    def test_assign_once(self):
        with patch.object(ios, 'api', return_value={'data': []}) as api:
            ios.assign('g', '123')
            self.assertEqual(api.call_count, 2)
            api.assert_called_with('betaGroups/g/relationships/builds', [{'type': 'builds', 'id': '123'}])


if __name__ == '__main__':
    unittest.main()
