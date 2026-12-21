"""Package two ad-hoc macOS playtests on Windows; no publisher credentials."""
import hashlib, json, os, plistlib, re, shutil, stat, struct, subprocess, tempfile, zipfile
from pathlib import Path

here = Path(__file__).resolve().parent
root = here.parent
cache = Path(os.environ.get('APEX_TOOLS', Path(os.environ['LOCALAPPDATA']) / 'ApexGP-Playtest-Tools'))
rc = cache / 'apple-codesign-0.29.0-x86_64-pc-windows-msvc' / 'rcodesign.exe'
build, dist = here / 'build', here / 'dist'
build.mkdir(exist_ok=True)
dist.mkdir(exist_ok=True)
work = Path(tempfile.mkdtemp(dir=build))
checksums = json.loads((root/'windows/node_modules/electron/checksums.json').read_bytes())
app_id = 'my.ismailstudio.apexgp.playtest'
version = '0.4.0'

def digest(file):
    with file.open('rb') as f:
        return hashlib.file_digest(f, 'sha256').hexdigest()

def rename(name):
    return name.replace('Electron.app/', 'ApexGP.app/').replace('Electron Helper', 'ApexGP Helper').replace('/MacOS/Electron', '/MacOS/ApexGP')

def brand(bundle):
    info = bundle / 'Contents/Info.plist'
    p = plistlib.loads(info.read_bytes())
    p['CFBundleExecutable'] = p['CFBundleName'] = p['CFBundleDisplayName'] = bundle.stem
    p['CFBundleVersion'] = p['CFBundleShortVersionString'] = version
    if bundle.name == 'ApexGP.app':
        p['CFBundleIdentifier'] = app_id
        p['LSApplicationCategoryType'] = 'public.app-category.racing-games'
        p['ElectronAsarIntegrity'] = {'Resources/app.asar': {
            'algorithm':'SHA256', 'hash':(work/'header.sha256').read_text().strip()}}
        p.pop('NSAppTransportSecurity', None)
        for key in list(p):
            if key.endswith('UsageDescription'):
                del p[key]
    else:
        suffix = re.sub('[^a-z]', '', bundle.stem.lower().replace('apexgp', ''))
        p['CFBundleIdentifier'] = app_id + '.' + suffix
    info.write_bytes(plistlib.dumps(p))

def verify(bundle, cpu):
    checked = 0
    for seal in bundle.rglob('CodeResources'):
        contents = seal.parent.parent
        files = plistlib.loads(seal.read_bytes())['files2']
        for name, data in files.items():
            file = contents / name
            if 'hash2' in data:
                assert data['hash2'].hex() == digest(file), name
            if 'cdhash' in data:
                if file.suffix == '.framework':
                    file = file/'Versions/A'/file.stem
                if file.suffix == '.app':
                    file = file/'Contents/MacOS'/file.stem
                details = subprocess.check_output([rc,'print-signature-info',file], text=True)
                assert 'ADHOC' in details and 'sha256: ' + data['cdhash'].hex() in details, name
                checked += 1
    assert checked >= 8
    main = bundle / 'Contents/MacOS/ApexGP'
    details = subprocess.check_output([rc,'print-signature-info',main],text=True)
    assert 'ADHOC' in details and app_id in details
    with main.open('rb') as f:
        assert struct.unpack('<II',f.read(8)) == (0xfeedfacf, cpu)

def package(arch):
    archive = cache / ('mac-' + arch + '.zip')
    assert digest(archive) == checksums['electron-v45.8.2-darwin-' + arch + '.zip']
    folder = work / arch
    bundle = folder / 'ApexGP.app'
    resources = bundle / 'Contents/Resources'
    frameworks = bundle / 'Contents/Frameworks'
    modes, links = {}, {}
    with zipfile.ZipFile(archive) as original:
        for item in original.infolist():
            if item.is_dir() or item.filename.endswith('default_app.asar'): continue
            name = rename(item.filename)
            if not name.startswith('ApexGP.app/'): continue
            mode = item.external_attr >> 16
            if stat.S_ISLNK(mode):
                links[name] = original.read(item)
                continue
            modes[name] = mode
            dest = folder / name
            dest.parent.mkdir(parents=True, exist_ok=True)
            with original.open(item) as src, dest.open('wb') as out:
                shutil.copyfileobj(src, out, 1024*1024)
        for file in ['LICENSE','LICENSES.chromium.html']:
            (resources/file).write_bytes(original.read(file))
    brand(bundle)
    for helper in frameworks.glob('*.app'): brand(helper)
    shutil.copyfile(work/'app.asar',resources/'app.asar')
    png = (root/'icons/icon-512.png').read_bytes()
    (resources/'electron.icns').write_bytes(struct.pack('>4sI4sI',b'icns',len(png)+16,b'ic09',len(png)+8)+png)

    # Windows may not permit symlink creation. Provide the two framework
    # lookups required by the signer, then write the original POSIX links.
    aliases = set()
    for fw in frameworks.glob('*.framework'):
        for rel in ('Resources/Info.plist',fw.stem):
            link = fw / rel
            link.parent.mkdir(exist_ok=True)
            os.link(fw/'Versions/A'/rel, link)
            aliases.add(link)
    with (folder/'sign.log').open('w') as log:
        subprocess.run([rc,'sign',bundle], stdout=log, stderr=subprocess.STDOUT, check=True)
    verify(bundle, 0x0100000c if arch=='arm64' else 0x01000007)
    target = dist / ('ApexGP-macOS-' + arch + '-' + version + '.zip')
    with zipfile.ZipFile(target,'w',compression=zipfile.ZIP_DEFLATED,compresslevel=5) as out:
        for f in sorted(bundle.rglob('*')):
            if not f.is_file() or f in aliases: continue
            name = f.relative_to(folder).as_posix()
            entry = zipfile.ZipInfo.from_file(f,name)
            entry.create_system = 3
            entry.compress_type = zipfile.ZIP_DEFLATED
            entry.external_attr = modes.get(name,0o100644) << 16
            with f.open('rb') as src, out.open(entry,'w') as dest:
                shutil.copyfileobj(src,dest,1024*1024)
        for name, dest in links.items():
            entry = zipfile.ZipInfo(name)
            entry.create_system = 3
            entry.external_attr = 0o120777 << 16
            out.writestr(entry,dest)
    with zipfile.ZipFile(target) as z:
        assert z.testzip() is None
        assert set(modes).issubset(z.namelist())
        assert z.read('ApexGP.app/Contents/Resources/app.asar') == (work/'app.asar').read_bytes()
        for name, dest in links.items():
            assert stat.S_ISLNK(z.getinfo(name).external_attr >> 16) and z.read(name) == dest
        for name, mode in modes.items():
            if mode & 0o111: assert z.getinfo(name).external_attr >> 16 & 0o111
    print(target, digest(target), flush=True)

subprocess.run(['node',here/'pack.cjs',work], check=True)
for architecture in ['arm64','x64']: package(architecture)
