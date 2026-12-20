"""Offline validation and explicit App Store Connect release commands."""
import argparse
import json
import os
from pathlib import Path
import plistlib
import subprocess
import tempfile
import time
from urllib.parse import urlencode
from urllib.request import Request, urlopen
from urllib.error import HTTPError
from zipfile import ZipFile

ROOT = Path(__file__).resolve().parents[1]
BUNDLE = 'com.laura.reellegion'
LANGS = 'en zh-Hant zh-Hans ja ko de fr es pt-BR it'.split()
API = 'https://api.appstoreconnect.apple.com/v1/'


def require(value, name):
    if not value:
        raise ValueError('Failed verification: ' + name)


def verify(app, project=False):
    info = plistlib.loads((app / 'Info.plist').read_bytes())
    require(info.get('NSAppTransportSecurity', {}).get('NSAllowsLocalNetworking') is True,
            'NSAllowsLocalNetworking')
    require(info.get('ITSAppUsesNonExemptEncryption') is False, 'ITSAppUsesNonExemptEncryption')
    privacy = plistlib.loads((app / 'PrivacyInfo.xcprivacy').read_bytes())
    require(privacy['NSPrivacyTracking'] is False and not privacy['NSPrivacyTrackingDomains']
            and any(x['NSPrivacyAccessedAPIType'] == 'NSPrivacyAccessedAPICategoryUserDefaults'
                    and 'CA92.1' in x['NSPrivacyAccessedAPITypeReasons']
                    for x in privacy['NSPrivacyAccessedAPITypes']), 'PrivacyInfo.xcprivacy')
    require(info.get('UIRequiresFullScreen') is True, 'UIRequiresFullScreen')
    for key in ('UISupportedInterfaceOrientations', 'UISupportedInterfaceOrientations~ipad'):
        orientations = info.get(key)
        require(isinstance(orientations, list) and len(orientations) == 2 and
                set(orientations) == {'UIInterfaceOrientationLandscapeLeft',
                                      'UIInterfaceOrientationLandscapeRight'}, key)
    resources = app
    if project:
        import yaml
        target = yaml.safe_load((app / 'project.yml').read_text())['targets']['ReelLegion']
        settings = target['settings']['base']
        require(target['deploymentTarget'] == '15.0' and settings['PRODUCT_BUNDLE_IDENTIFIER'] == BUNDLE
                and settings['MARKETING_VERSION'] == '1.0.0' and settings['CURRENT_PROJECT_VERSION'] == '1'
                and settings['TARGETED_DEVICE_FAMILY'] == '1,2' and settings['DEVELOPMENT_TEAM'] == '5D7Q94WC2A',
                'project.yml')
        require(info['CFBundleIdentifier'] == '$(PRODUCT_BUNDLE_IDENTIFIER)', 'Bundle ID')
        resources /= 'Resources'
    else:
        require(info.get('CFBundleIdentifier') == BUNDLE, 'Bundle ID')
    for lang in LANGS:
        strings = (resources / (lang+'.lproj') / 'InfoPlist.strings').read_bytes()
        if strings.startswith((b'bplist', b'<?xml')):
            require(plistlib.loads(strings).get('NSPhotoLibraryAddUsageDescription'), lang)
        else:
            text = strings.decode('utf-16' if strings.startswith((b'\xff\xfe', b'\xfe\xff')) else 'utf8')
            require('NSPhotoLibraryAddUsageDescription' in text and '= "";' not in text, lang)
    require((app / 'WebBundle/index.html').is_file(), 'WebBundle/index.html')
    return info


def verify_path(path, codesign=False):
    with tempfile.TemporaryDirectory() as tmp:
        if path.suffix == '.ipa':
            if codesign:
                subprocess.run(['ditto', '-x', '-k', path, tmp], check=True)
            else:
                with ZipFile(path) as z:
                    z.extractall(tmp)
            path, = Path(tmp).glob('Payload/*.app')
        if codesign:
            subprocess.run(['codesign', '--verify', '--deep', '--strict', '--verbose=2', path], check=True)
        return verify(path)


def api(path, data=None):
    import jwt
    now = int(time.time())
    token = jwt.encode({'iss': os.environ['ASC_API_ISSUER_ID'], 'aud': 'appstoreconnect-v1',
                        'iat': now, 'exp': now + 600}, Path(os.environ['ASC_KEY_PATH']).read_bytes(),
                       algorithm='ES256', headers={'kid': os.environ['ASC_API_KEY_ID']})
    url = path if path.startswith(API) else API + path
    req = Request(url, data=json.dumps({'data': data}).encode() if data else None,
                  headers={'Authorization': 'Bearer ' + token, 'Content-Type': 'application/json'})
    with urlopen(req, timeout=60) as response:
        return json.loads(response.read() or b'{}')


def rows(path, **params):
    if params:
        path += '?' + urlencode({'filter['+k+']': v for k, v in params.items()})
    while path:
        page = api(path)
        yield from page['data']
        path = page.get('links', {}).get('next')


def register():
    if not list(rows('bundleIds', identifier=BUNDLE)):
        api('bundleIds', {'type': 'bundleIds', 'attributes': {
            'identifier': BUNDLE, 'name': 'ReelLegion', 'platform': 'IOS'}})


def check_app(*, register_missing=True):
    app = next(rows('apps', bundleId=BUNDLE), None)
    if app is None:
        require(register_missing, 'App Store Connect app record')
        register()
        return 'MISSING'
    require(app['id'].isdigit(), 'numeric Apple ID')
    return app['id']


def assign(group, build):
    path = f'betaGroups/{group}/relationships/builds'

    def member():
        return any(item['id'] == build for item in rows(path))
    if not member():
        try:
            api(path, [{'type': 'builds', 'id': build}])
        except HTTPError as err:
            if err.code not in (409, 422) or not member():
                raise


def distribute(ipa):
    info = verify_path(ipa, True)
    app_id = check_app()
    if app_id == 'MISSING':
        print(f'::warning::App record {BUNDLE} not yet created in App Store Connect. '
              f'Bundle ID {BUNDLE} is registered; create the App in ASC and re-run with upload=true.')
        raise SystemExit(2)
    env = dict(os.environ, API_PRIVATE_KEYS_DIR=str(Path(os.environ['ASC_KEY_PATH']).parent))
    subprocess.run(['xcrun', 'altool', '--upload-app', '-f', ipa, '-t', 'ios',
                    '--apiKey', env['ASC_API_KEY_ID'], '--apiIssuer', env['ASC_API_ISSUER_ID']],
                   env=env, check=True)
    for _ in range(80):
        for build in rows('builds', app=app_id, version=info['CFBundleVersion'],
                          **{'preReleaseVersion.version': info['CFBundleShortVersionString'],
                             'preReleaseVersion.platform': 'IOS'}):
            status = build['attributes']['processingState']
            if status == 'VALID':
                group = next((g for g in rows('betaGroups', app=app_id, name='Internal')
                              if g['attributes']['isInternalGroup']), None)
                if group is None:
                    print('::warning::Build uploaded and VALID in TestFlight! Create an Internal testing '
                          'group in App Store Connect -> TestFlight and add your tester email to receive the invite.')
                    return
                assign(group['id'], build['id'])
                return
            require(status == 'PROCESSING', status)
        time.sleep(30)
    raise TimeoutError('TestFlight processing')


def prepare_asc():
    import atexit
    import base64

    for name in ('ASC_API_KEY_ID', 'ASC_API_ISSUER_ID'):
        os.environ[name] = os.environ[name].lstrip('\ufeff').strip()
    key = os.environ.pop('ASC_API_KEY_P8', '').lstrip('\ufeff').strip()
    if 'ASC_KEY_PATH' in os.environ:
        return
    require(key, 'ASC_API_KEY_P8')
    keydir = tempfile.TemporaryDirectory()
    atexit.register(keydir.cleanup)
    path = Path(keydir.name) / ('AuthKey_' + os.environ['ASC_API_KEY_ID'] + '.p8')
    path.write_bytes(key.replace('\\n', '\n').encode() if key.startswith('-----BEGIN')
                     else base64.b64decode(key))
    os.environ['ASC_KEY_PATH'] = str(path)


if __name__ == '__main__':
    cli = argparse.ArgumentParser()
    cli.add_argument('command', choices=['verify', 'verify-project', 'register', 'distribute', 'app-id', 'check-app'])
    cli.add_argument('path', nargs='?', type=Path)
    cli.add_argument('--codesign', action='store_true')
    args = cli.parse_intermixed_args()
    if args.command in ('register', 'app-id', 'check-app', 'distribute'):
        prepare_asc()
    if args.command in ('app-id', 'check-app'):
        print(check_app(register_missing=args.command == 'check-app'))
        raise SystemExit
    if args.command == 'verify-project':
        verify(ROOT / 'ios', project=True)
    elif args.command == 'register':
        register()
    elif not args.path:
        cli.error('Supply an .app or .ipa path')
    elif args.command == 'verify':
        verify_path(args.path, args.codesign)
    else:
        distribute(args.path)
    print(args.command, 'OK')
