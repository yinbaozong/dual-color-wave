"""Stage the worker, interface, Python sources and pinned browser dependency."""
import shutil
import subprocess
import sys
from pathlib import Path

root = Path(__file__).resolve().parents[1]
site = Path(sys.argv[1]).resolve()
site.mkdir(parents=True, exist_ok=True)
(site / "studio").mkdir(exist_ok=True)
assets = root / "studio"
for path in assets.iterdir():
    if path.suffix in {".js", ".css"} or path.name.endswith("-LICENSE"):
        shutil.copy2(path, site)
    if path.suffix == ".py":
        shutil.copy2(path, site / "studio")
page = (assets / "index.html").read_text(encoding="utf-8-sig")
(site / "index.html").write_text(page.replace("<meta charset", '<meta name="static-studio"><meta charset'), encoding="utf-8")
shutil.copy2(root / "dual_color_wave.py", site)
shutil.copy2(root / "LICENSE", site)
subprocess.run([sys.executable, "-m", "pip", "download", "--no-deps",
                "--only-binary=:all:", "trimesh==4.11.2", "-d", str(site)], check=True)
