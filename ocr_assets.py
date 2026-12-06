"""Pinned, offline Tesseract assets for the standalone Paper Studio build."""
from base64 import b64encode
from hashlib import sha256
from pathlib import Path
from functools import lru_cache
import json
import tarfile

PACKAGES = {
    'tesseract.js-6.0.1.tgz': '4a208f2560a527ea9fc339ba2fdf125c13bca6638c194a149379601a1418d0ed',
    'tesseract.js-core-6.0.0.tgz': '197b53b6bc42b7270c99b079e438992096d71a2b9b8237c6349491bd22fbd5a0',
    'tesseract.js-data-eng-1.0.0.tgz': 'c9bddf2e2f0a214ac7918f3f4a3caf45e09ce8674fe26662ae7787ac8927f7bb',
}


@lru_cache(maxsize=12)
def _members(directory, package, *paths):
    package_path = Path(directory) / package
    if not package_path.is_file():
        raise FileNotFoundError(
            f'{package_path} is missing. See the offline OCR dependency commands in the README.'
        )
    if sha256(package_path.read_bytes()).hexdigest() != PACKAGES[package]:
        raise ValueError(f'Unexpected SHA-256 for {package}; use the exact pinned npm tarball.')
    # Read known package entries only; do not extract arbitrary archive paths.
    with tarfile.open(package_path, 'r:gz') as archive:
        return tuple(archive.extractfile('package/' + p).read() for p in paths)


def assets_json(directory):
    js_package, core_package, eng_package = PACKAGES
    (worker,) = _members(directory, js_package, 'dist/worker.min.js')
    core, wasm = _members(directory, core_package, 'tesseract-core-lstm.js', 'tesseract-core-lstm.wasm')
    (eng,) = _members(directory, eng_package, '4.0.0_best_int/eng.traineddata.gz')
    asset = {
        'worker': worker.decode().split('//# sourceMappingURL=')[0],
        'core': core.decode(),
        'wasm': b64encode(wasm).decode(),
        'eng': b64encode(eng).decode(),
    }
    # HTML RAWTEXT must not be able to see a literal script end tag.
    return json.dumps(asset, ensure_ascii=True, separators=(',', ':')).replace('<', r'\u003c')


def license_text(directory):
    js_package, core_package, _ = PACKAGES
    license_, notices = _members(directory, js_package, 'LICENSE.md', 'dist/worker.min.js.LICENSE.txt')
    (core_license,) = _members(directory, core_package, 'LICENSE')
    return '\n'.join((
        'Offline image text recognition',
        'Tesseract.js 6.0.1 (Apache-2.0): https://github.com/naptha/tesseract.js/tree/v6.0.1',
        license_.decode(),
        'Bundled worker notices:', notices.decode(),
        'Tesseract.js-core 6.0.0 (Apache-2.0): https://github.com/naptha/tesseract.js-core/tree/v6.0.0',
        core_license.decode(),
        'English language data: @tesseract.js-data/eng 1.0.0 (npm package metadata: MIT);',
        '4.0.0_best_int/eng.traineddata.gz, https://github.com/naptha/tessdata',
        'Tesseract trained models upstream: https://github.com/tesseract-ocr/tessdata_best (Apache-2.0).',
        'Paper Studio preloads the core and language from embedded bytes instead of creating network requests.',
    ))
