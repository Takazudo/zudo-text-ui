"""Read the reviewed regular files only, without extracting archives."""
import json
import sys
import tarfile

expected = json.loads(sys.argv[2])
seen = set()
with tarfile.open(sys.argv[1], 'r:gz') as archive:
    for entry in archive:
        path = entry.name
        if (entry.type not in (tarfile.REGTYPE, tarfile.AREGTYPE)
                or path not in expected or path in seen or entry.linkname
                or entry.pax_headers or not (0 if path == 'package/dist/contract.js' else 1) <= entry.size < 16_000_000):
            raise ValueError(f'Unexpected archive entry {path!r}')
        seen.add(path)
        data = archive.extractfile(entry).read()
        if sys.argv[3] == 'real' and any(marker in data for marker in (
                b'fixtures/tooling', b'Disposable tooling fixture', b'ztui-disposable-tooling-fixture',
                b'No implementation or public version yet')):
            raise ValueError('Fixture or incomplete package')
        if path == 'package/package.json':
            print(data.decode())
if seen != set(expected):
    raise ValueError('Missing files')
