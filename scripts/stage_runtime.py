"""Build a same-origin Pyodide runtime for the static exporter, never for initial preview."""
from concurrent.futures import ThreadPoolExecutor
import hashlib
import json
from pathlib import Path
import time
from urllib.request import urlopen


# Pinned against the matching Pyodide npm distribution. Its lock pins all wheels.
RELEASE = "0.28.3"
BASE = f"https://cdn.jsdelivr.net/pyodide/v{RELEASE}/full/"
CORE = {
    "pyodide.js": "24a458425dcb4ea9836eb5ce26701d18cb769374e2b79247602ba605bf093278",
    "pyodide.asm.js": "b22e5831eade9ff10e6fe2c811c68688cd91f10154377b4f80debcf5bafa1e56",
    "pyodide.asm.wasm": "5effb6a1a6cc4a1a85bec4622701aa797c031e1de923cbbaf2ad47abdc4ab325",
    "python_stdlib.zip": "71fee17f88a6260ec8c9c7c063533ee59c021fdc88a1ce76247378d3c4a35f4c",
    "pyodide-lock.json": "f6e6f42f451f42affbbcddb00e8c9a3278dcbf399f57aab9f3f568839a7ff4a6",
}


def fetch(directory, name, digest):
    path = directory / name
    if path.is_file() and hashlib.sha256(path.read_bytes()).hexdigest() == digest:
        return
    for attempt in range(3):
        try:
            with urlopen(BASE + name, timeout=90) as response:
                data = response.read()
            break
        except OSError:
            if attempt == 2:
                raise
            time.sleep(2 ** attempt)
    if hashlib.sha256(data).hexdigest() != digest:
        raise ValueError(f"Unexpected digest for {name}")
    path.write_bytes(data)


def stage_runtime(site: Path):
    directory = site / f"pyodide-{RELEASE}"
    directory.mkdir(exist_ok=True)
    lock = "pyodide-lock.json"
    fetch(directory, lock, CORE[lock])
    packages = json.loads((directory / lock).read_text(encoding="utf-8"))["packages"]
    files = dict(CORE)
    for package in ("numpy", "pillow", "shapely", "networkx"):
        entry = packages[package]
        files[entry["file_name"]] = entry["sha256"]
    with ThreadPoolExecutor(max_workers=4) as pool:
        jobs = [pool.submit(fetch, directory, name, digest) for name, digest in files.items()]
        for job in jobs:
            job.result()
    (directory / "NOTICE.txt").write_text(
        f"Pyodide {RELEASE} (MPL 2.0), unmodified binaries and Python packages.\n"
        f"Source, build recipes and licenses: https://github.com/pyodide/pyodide/tree/{RELEASE}\n"
        "https://www.mozilla.org/MPL/2.0/\n"
        "Individual package licenses are included in the wheel archives.\n",
        encoding="utf-8",
    )
