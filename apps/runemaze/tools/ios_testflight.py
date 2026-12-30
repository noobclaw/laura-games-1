"""Prepare native resources, verify the StoreKit trial and sign on macOS."""
from pathlib import Path
from PIL import Image
import argparse,base64,json,os,plistlib,secrets,shutil,subprocess,tempfile

ROOT=Path(__file__).resolve().parents[1]
IOS=ROOT/'platforms/ios'
APP=IOS/'App'
WEB=ROOT/'dist/ios/www'
CAT=APP/'Assets.xcassets'
ICON=CAT/'AppIcon.appiconset'
LANGS='en zh-Hans zh-Hant ja ko de fr es pt-BR it'.split()
def write_json(folder,**data):
    folder.mkdir(exist_ok=True,parents=True)
    data['info']=dict(author='xcode',version=1)
    (folder/'Contents.json').write_text(json.dumps(data,indent=2)+'\n','utf8')

def prepare(qa=False):
    write_json(CAT)
    write_json(ICON,images=[dict(idiom='universal',platform='ios',size='1024x1024',filename='icon-1024.png')])
    write_json(CAT/'Midnight.colorset',colors=[dict(idiom='universal',color={'color-space':'srgb',
        'components':dict(red='0x06',green='0x0C',blue='0x19',alpha='1.000')})])

    for lang in LANGS:
        path=APP/(lang+'.lproj')
        path.mkdir(exist_ok=True)
        (path/'InfoPlist.strings').write_text('"CFBundleDisplayName" = "RuneMaze";\n','utf8')
    verify(qa)

def verify(qa=False):
    workflow=(ROOT.parents[1]/'.github/workflows/runemaze-testflight.yml').read_text('utf8')
    gates=['actions/setup-python@v5', 'Select newest Xcode', 'sudo xcode-select -s',
           'xcrun --sdk iphoneos --show-sdk-version', 'Prepare buyout',
           'simctl boot ', '-sdk iphonesimulator', 'simctl launch "$UDID" com.laura.runemaze',
           'grep -q runemaze-ready', 'check_sim_launch.py sim-launch.png', 'ios_testflight.py upload']
    positions=[workflow.index(g) for g in gates]
    assert positions==sorted(positions)
    info=plistlib.loads((APP/'Info.plist').read_bytes())
    assert info['ITSAppUsesNonExemptEncryption'] is False
    assert info['UIRequiresFullScreen'] is True
    assert info['UISupportedInterfaceOrientations']==['UIInterfaceOrientationPortrait']
    assert set(info['UISupportedInterfaceOrientations~ipad'])=={
        'UIInterfaceOrientationPortrait','UIInterfaceOrientationPortraitUpsideDown',
        'UIInterfaceOrientationLandscapeLeft','UIInterfaceOrientationLandscapeRight'}
    assert info['NSAppTransportSecurity']['NSAllowsLocalNetworking'] is True
    assert not info['NSAppTransportSecurity'].get('NSAllowsArbitraryLoads')
    assert not plistlib.loads((APP/'PrivacyInfo.xcprivacy').read_bytes())['NSPrivacyTracking']
    project=(IOS/'project.yml').read_text('utf8')
    version = json.loads((ROOT / 'package.json').read_text('utf8'))['version']
    assert f'MARKETING_VERSION: "{version}"' in project
    assert 'com.laura.runemaze' in project
    family=[line for line in project.splitlines() if line.strip().startswith('TARGETED_DEVICE_FAMILY:')]
    assert family==['    TARGETED_DEVICE_FAMILY: "1"','        TARGETED_DEVICE_FAMILY: "1"'], 'Expected iPhone-only project and target settings'
    # Xcode copies folder references into the same directory as the executable.
    resources=[line.strip() for line in project.splitlines() if line.strip().startswith('- path: ../../dist/ios/')]
    assert WEB.name=='www' and resources==['- path: ../../dist/ios/www'], 'Expected exactly one iOS web folder named www'
    code=(APP/'RuneMazeApp.swift').read_text('utf8')
    for token in ('isOpaque = false','#060C19','.ignoresSafeArea()', 'runemaze-ready','didFail','retry()', 'didFailProvisionalNavigation'):
        assert token in code,token
    server=(APP/'Loopback.swift').read_text('utf8')
    assert 'Bundle.main.resourceURL!.appendingPathComponent("www", isDirectory: true).standardizedFileURL' in server, 'Loopback must serve the bundled www directory'
    assert 'appendingPathComponent(name).standardizedFileURL' in server
    assert '127.0.0.1' in server and 'file.path.hasPrefix(self.root.path + "/")' in server
    assert (WEB/'index.html').exists() and (WEB/'render3d/scene3d.js').is_file()
    assert '<script type="module" src="game.js"></script>' in (WEB/'index.html').read_text('utf8')
    for name in ['three.module.min.js','three.core.min.js']:
        assert (WEB/'vendor'/name).read_bytes()==(ROOT/'vendor'/name).read_bytes()
    js=(WEB/'game.js').read_text('utf8')
    assert "BUILD_MODE='buyout'" in js and 'runemaze-ready' in js and "type:'ready'" in js
    assert 'const IOS_FREE_TRIAL=true' in js and '$3.99' not in js and 'storePrice' in js and 'PokiSDK' not in js and 'window.tap' not in js
    assert ('render_game_to_text' in js)==qa
    assert 'const QA_HOOK='+json.dumps(qa) in js
    store=(APP/'StoreManager.swift').read_text('utf8')
    assert 'AppTransaction.shared' not in store
    assert 'AppTransaction.shared' not in code
    assert 'case "haptic":' in code and 'UIImpactFeedbackGenerator' in code
    assert "type:'haptic'" in js and 'showcase' in js and 'profile.reduced' in js
    assert (ICON/'icon-1024.png').read_bytes()==(ROOT/'assets/concepts/icon-A.png').read_bytes()
    for token in ('Transaction.currentEntitlements','Transaction.updates',
                  '#if targetEnvironment(simulator)','sandboxReceipt','hasProductionReceipt',
                  'AppStore.sync()','com.laura.runemaze.full_unlock',
                  'product.purchase()', 'product?.displayPrice', 'tx.revocationDate'):
        assert token in store,token
    for token in ('"storeInit"', '"purchase"', '"restore"', 'window.__runemazeStore'):
        assert token in code,token
    for term in ('SKPayment','SKProducts','createRewardedVideoAd','adUnitId','getOnlineBattleManager'):
        assert term not in js+code+store,term
    for lang in LANGS:assert (APP/(lang+'.lproj')/'InfoPlist.strings').is_file()
    with Image.open(ICON/'icon-1024.png') as im:assert im.size==(1024,1024) and im.mode=='RGB'
    print('PASS TestFlight configuration: Xcode selection and SDK check before build, iPhone-only device family, full screen, orientations, export compliance')
    print('PASS iOS static verification: local ATS, WKWebView, retry, ready, privacy, icon, 10 locales, StoreKit trial, no ads, QA='+str(qa))
    return version

def signing_credentials(source):
    # PowerShell 5.1 can prepend a UTF-8 BOM to exported secrets.
    names=('IOS_DEV_CERT_P12','ASC_API_KEY_P8','APPLE_TEAM_ID','ASC_API_ISSUER_ID',
           'ASC_API_KEY_ID','IOS_CERT_PASSWORD')
    values={name:source[name].lstrip('\ufeff').strip() for name in names}
    values['IOS_DEV_CERT_P12']=base64.b64decode(values['IOS_DEV_CERT_P12'])
    raw=values['ASC_API_KEY_P8'].replace('\\n','\n')
    values['ASC_API_KEY_P8']=raw.encode() if 'BEGIN PRIVATE KEY' in raw else base64.b64decode(raw)
    return values

def upload():
    version = verify()
    assert os.environ.get('RUNNER_OS')=='macOS' and os.environ.get('GITHUB_ACTIONS')=='true'
    assert (IOS/'sim-launch.png').is_file()
    subprocess.run(['python3',str(ROOT/'tools/check_sim_launch.py'),str(IOS/'sim-launch.png')],check=True)
    env=signing_credentials(os.environ)
    def run(*cmd):subprocess.run(cmd,cwd=IOS,check=True)
    with tempfile.TemporaryDirectory() as td:
        temp=Path(td)
        cert=temp/'dev.p12'
        cert.write_bytes(env['IOS_DEV_CERT_P12'])
        pw=secrets.token_hex(20)
        kc=str(temp/'build.keychain-db')
        key=temp/('AuthKey_'+env['ASC_API_KEY_ID']+'.p8')
        key.write_bytes(env['ASC_API_KEY_P8'])
        key.chmod(0o600)
        auth=['-allowProvisioningUpdates','-authenticationKeyPath',str(key),
              '-authenticationKeyIssuerID',env['ASC_API_ISSUER_ID'],'-authenticationKeyID',env['ASC_API_KEY_ID']]
        run('security','create-keychain','-p',pw,kc)
        try:
            run('security','set-keychain-settings','-lut','21600',kc)
            run('security','unlock-keychain','-p',pw,kc)
            run('security','import',str(cert),'-k',kc,'-P',env['IOS_CERT_PASSWORD'],'-T','/usr/bin/codesign')
            run('security','set-key-partition-list','-S','apple-tool:,apple:,codesign:','-s','-k',pw,kc)
            run('security','list-keychains','-d','user','-s',kc)
            run('security','default-keychain','-d','user','-s',kc)
            archive=str(temp/'RuneMaze.xcarchive')
            build=str(max(100,int(os.environ['GITHUB_RUN_NUMBER'])*100+int(os.environ['GITHUB_RUN_ATTEMPT'])))
            run('xcodebuild','archive','-scheme','RuneMaze','-project','RuneMaze.xcodeproj','-configuration','Release',
                '-destination','generic/platform=iOS','-archivePath',archive,'DEVELOPMENT_TEAM='+env['APPLE_TEAM_ID'],
                'CURRENT_PROJECT_VERSION='+build,'MARKETING_VERSION='+version,*auth)
            options=temp/'Export.plist'
            options.write_bytes(plistlib.dumps(dict(method='app-store-connect',destination='upload',signingStyle='automatic',
                teamID=env['APPLE_TEAM_ID'],manageAppVersionAndBuildNumber=False,uploadSymbols=True)))
            run('xcodebuild','-exportArchive','-archivePath',archive,'-exportOptionsPlist',str(options),
                '-exportPath',str(temp/'export'),*auth)
        finally:run('security','delete-keychain',kc)
if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('command',choices=['prepare','verify','upload'])
    parser.add_argument('--qa',action='store_true')
    args=parser.parse_args()
    if args.command=='upload':
        if args.qa: parser.error('QA builds cannot be uploaded')
        upload()
    else:
        dict(prepare=prepare,verify=verify)[args.command](args.qa)
