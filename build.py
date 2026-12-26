"""Create all three browser packages from the shared source."""
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED
import json

root = Path(__file__).resolve().parent
browsers = ('Brave', 'Chrome', 'Firefox')
names = {}
for browser in browsers:
    target = browser.lower()
    data = json.loads((root / 'manifests' / (target + '.json')).read_text())
    if not names:
        version = data['version']
    if data['version'] != version or data.get('version_name', version) != version:
        raise ValueError('All browser versions must match')
    names[target] = f'Browser-Killer-v{version}-{browser}.zip'
for target, filename in names.items():
    out = root / 'dist' / filename
    out.parent.mkdir(exist_ok=True)
    with ZipFile(out, 'w', ZIP_DEFLATED) as archive:
        archive.write(root / 'manifests' / (target + '.json'), 'manifest.json')
        for path in sorted((root / 'src').iterdir()):
            if path.is_file():
                archive.write(path, path.name)
    with ZipFile(out) as archive:
        assert archive.testzip() is None
        manifest = json.loads(archive.read('manifest.json'))
        assert manifest['action']['default_popup'] in archive.namelist()
        for icon in manifest['icons'].values():
            assert icon in archive.namelist()
        background = manifest['background']
        for script in background.get('scripts',[background.get('service_worker')]):
            assert script in archive.namelist()
    print(out.name)

# Keep Windows diagnostics separate from the browser extensions.
script = root / 'tools' / 'Browser-Killer-Benchmark.cmd'
payload = script.read_text(encoding='ascii').replace('\n', '\r\n').encode('ascii')
out = root / 'dist' / 'Browser-Killer-Benchmark.zip'
with ZipFile(out, 'w', ZIP_DEFLATED) as archive:
    archive.writestr(script.name, payload)
with ZipFile(out) as archive:
    if archive.namelist() != [script.name] or archive.read(script.name) != payload:
        raise ValueError('Invalid Windows benchmark package')
print(out.name)
