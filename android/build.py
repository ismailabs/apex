"""Build the private Android playtest without installing a system-wide SDK."""
import hashlib, os, secrets, shutil, struct, subprocess, tempfile, zipfile
from pathlib import Path

here = Path(__file__).resolve().parent
root = here.parent
tools = Path(os.environ.get('APEX_TOOLS', Path(os.environ['LOCALAPPDATA']) / 'ApexGP-Playtest-Tools'))
jdk = tools / 'jdk-21.0.13.1+2' / 'bin'
platform = tools / 'android.jar'
dist = here / 'dist'
dist.mkdir(exist_ok=True)
build = here / 'build'
build.mkdir(exist_ok=True)
work = Path(tempfile.mkdtemp(dir=build))
apk = dist / 'ApexGP-Android-0.4.0.apk'

def run(*args, **opts):
    subprocess.run(list(map(str, args)), cwd=work, check=True, **opts)

def digest(file):
    with file.open('rb') as f:
        return hashlib.file_digest(f, 'sha256').hexdigest()

for name, sha in {
    'android.jar': 'ee568219aa3754977207a8fd849fdbf3a299658dd26dd0907d39ca830587f8aa',
    'aapt2.jar': '0cca28660dd8f8ac75c28023c14e929392e6d094ddac1564945d6ceca8fc6df8',
    'r8.jar': '1b6a1ae2e088c7821256c71e1e5df7b0d0b1e4ed397bede779bfe116754895ac',
    'apksig.jar': '7ae2e5980c77d853e3513074ee7c822bbdcdcde1668889d17faa7fe8bc8aa821'
}.items():
    if digest(tools / name) != sha:
        raise RuntimeError('Check build dependency ' + name)
with zipfile.ZipFile(tools / 'aapt2.jar') as aapt:
    aapt.extract('aapt2.exe', work)
aapt = work / 'aapt2.exe'
run('node', root / 'windows/stage.cjs')
assets = work / 'assets'
shutil.copytree(root / 'windows/game', assets)
shutil.copyfile(here / 'bridge.js', assets / 'bridge.js')
html = (assets / 'index.html').read_text(encoding='utf8')
html = html.replace('</head>', '<script src="bridge.js"></script>\n</head>', 1)
html = html.replace('id="fsBtn"', 'id="fsBtn" hidden')
(assets / 'index.html').write_text(html, encoding='utf8')
entry = next(f for f in assets.glob('entry-*.js') if 'function inFullscreen()' in f.read_text(encoding='utf8'))
js = entry.read_text(encoding='utf8')
# The Activity already owns immersive mode. Keep touch and tilt in the game.
js = js[:js.index('function inFullscreen(){')] + 'function inFullscreen(){return true}\n' + js[js.index('function tryMobileFullscreen()'):]
js = js[:js.index('function syncFsUI(){')] + "function syncFsUI(){$('fsBtn').hidden=$('fsSettingsBtn').hidden=true}\n" + js[js.index('async function toggleFullscreen()'):]
entry.write_text(js, encoding='utf8')
res = work / 'res/drawable-nodpi'
res.mkdir(parents=True)
shutil.copyfile(root / 'icons/icon-512.png', res / 'icon.png')
run(aapt, 'compile', '--dir', 'res', '-o', 'resources.zip')
run(aapt, 'link', '-I', platform, '--manifest', here / 'AndroidManifest.xml',
    '-o', 'base.apk', 'resources.zip')
classes = work / 'classes'
classes.mkdir()
run(jdk / 'javac.exe', '-encoding', 'UTF-8', '--release', '8', '-classpath', platform,
    '-d', classes, *sorted((here / 'src').glob('*.java')))
run(jdk / 'java.exe', '-Xmx512m', '-cp', tools / 'r8.jar', 'com.android.tools.r8.D8',
    '--release', '--min-api', '26', '--lib', platform, '--output', work, *classes.rglob('*.class'))
with zipfile.ZipFile(work / 'base.apk', 'a') as z:
    for asset in sorted(assets.rglob('*')):
        if asset.is_file():
            z.write(asset, asset.relative_to(work).as_posix(), compress_type=zipfile.ZIP_DEFLATED)
    z.write(work / 'classes.dex', 'classes.dex', compress_type=zipfile.ZIP_DEFLATED)

# Keep this throwaway identity out of the repo, install directory and APK.
keystore = tools / 'android-playtest.p12'
password = tools / 'android-playtest.pass'
if not keystore.exists() and not password.exists():
    password.write_text(secrets.token_hex(32), encoding='ascii')
env = dict(os.environ, APEX_TEST_KEY_PASS=password.read_text(encoding='ascii').strip())
if not keystore.exists():
    run(jdk / 'keytool.exe', '-genkeypair', '-alias', 'playtest', '-keyalg', 'RSA', '-keysize', '3072',
        '-validity', '3650', '-dname', 'CN=ApexGP Local Playtest', '-storetype', 'PKCS12',
        '-keystore', keystore, '-storepass:env', 'APEX_TEST_KEY_PASS', env=env)
run(jdk / 'java.exe', '-cp', tools / 'apksig.jar', here / 'SignTest.java', keystore, 'base.apk', apk, env=env)
with zipfile.ZipFile(apk) as z, apk.open('rb') as f:
    assert z.testzip() is None
    assert z.read('classes.dex').startswith(b'dex\n')
    for file in assets.rglob('*'):
        if file.is_file():
            assert z.read(file.relative_to(work).as_posix()) == file.read_bytes(), file
    for item in z.infolist():
        if item.compress_type == 0 and not item.is_dir():
            f.seek(item.header_offset + 26)
            assert (item.header_offset + 30 + sum(struct.unpack('<HH', f.read(4)))) % 4 == 0, item.filename
    assert z.getinfo('resources.arsc').compress_type == 0
    print('Verified packaged assets and alignment', len(z.namelist()), 'entries')
run(aapt, 'dump', 'badging', apk, stdout=(work / 'badging.txt').open('wb'))
print(apk, digest(apk))
