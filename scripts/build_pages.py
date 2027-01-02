"""Stage the worker, interface, Python sources and pinned browser dependency."""
import hashlib
import re
import shutil
import subprocess
import sys
from pathlib import Path

from stage_runtime import stage_runtime

root = Path(__file__).resolve().parents[1]
site = Path(sys.argv[1]).resolve()
site.mkdir(parents=True, exist_ok=True)
(site / "studio").mkdir(exist_ok=True)
assets = root / "studio"
sources = sorted(p for p in assets.iterdir() if p.suffix in {".js", ".css", ".html", ".py", ".json"})
digest = hashlib.sha256()
for path in [*sources, root / "dual_color_wave.py"]:
    digest.update(path.read_bytes())
version = digest.hexdigest()[:12]
asset_ref = re.compile(r'(\./[a-zA-Z0-9_.-]+\.(?:js|css))(?=[\x22\x27])')


def version_links(source):
    return asset_ref.sub(lambda m: f"{m[1]}?v={version}", source)


for path in assets.iterdir():
    if path.suffix in {".js", ".css", ".webp", ".svg"} or path.name.endswith("-LICENSE"):
        if path.name in {"app.js", "workflow.js", "browser-worker.js", "OrbitControls.js", "STLLoader.js"}:
            (site / path.name).write_text(version_links(path.read_text(encoding="utf-8-sig")), encoding="utf-8")
        else:
            shutil.copy2(path, site)
    if path.suffix in {".py", ".json"}:
        shutil.copy2(path, site / "studio")
page = (assets / "index.html").read_text(encoding="utf-8-sig")
(site / "index.html").write_text(version_links(page).replace("<meta charset", '<meta name="static-studio"><meta charset'), encoding="utf-8")
shutil.copy2(root / "dual_color_wave.py", site)
shutil.copy2(root / "LICENSE", site)
subprocess.run([sys.executable, "-m", "pip", "download", "--no-deps",
                "--only-binary=:all:", "trimesh==4.11.2", "-d", str(site)], check=True)
wheel = site / "trimesh-4.11.2-py3-none-any.whl"
if hashlib.sha256(wheel.read_bytes()).hexdigest() != "25e3ab2620f9eca5c9376168c67aabdd32205dad1c4eea09cd45cd4a3edf775a":
    raise ValueError("Unexpected trimesh wheel")
stage_runtime(site)
