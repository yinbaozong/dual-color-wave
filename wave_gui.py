#!/usr/bin/env python
# -*- coding: utf-8 -*-
"""
wave_gui.py - dual_color_wave 的本地网页界面（只用 Python 标准库，不需要 tkinter）

    python wave_gui.py
    python dual_color_wave.py --gui

启动后会自动在浏览器打开 http://127.0.0.1:<端口>/，
选择模型 / 灰度图、调参数、点「生成」，日志和波形预览实时显示。
服务只监听 127.0.0.1，不对外网开放。
"""

from __future__ import annotations

import json
import mimetypes
import os
import re
import subprocess
import sys
import threading
import traceback
import webbrowser
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs, urlparse

from dual_color_wave import DEFAULT_PARAMS, generate

STATE = {
    "running": False,
    "logs": [],
    "result": None,
    "error": None,
    "out_dir": None,
}
LOCK = threading.Lock()
ALLOWED_FILES = {
    "preview_wave.png", "demo_gray.png", "demo_cylinder.stl",
    "wave_white.stl", "wave_black.stl", "run_info.json",
}
MAX_UPLOAD_MB = 100          # 本地回环上传上限，防止误传超大文件拖死服务


import io
import tempfile
from pathlib import Path
import trimesh
from studio import vase, grayscale

ROOT = Path(__file__).parent / "studio"
ALLOWED_FILES.add("Wave.3mf")


def _parse_multipart(handler):
    """
    解析 multipart/form-data，返回 (字段 dict, 上传文件 dict)。
    直接按 bytes 边界切分，避免 email 模块把二进制 STL/PNG 当文本解码而损坏数据。
    """
    ctype = handler.headers.get("Content-Type", "")
    length = int(handler.headers.get("Content-Length", 0))
    body = handler.rfile.read(length)
    fields, files = {}, {}
    if "boundary=" not in ctype:
        fields = {k: v[-1] for k, v in parse_qs(body.decode("utf-8", "replace")).items()}
        return fields, files

    boundary = ctype.split("boundary=", 1)[1].split(";", 1)[0].strip().strip('"')
    delim = b"--" + boundary.encode("ascii", "ignore")
    for chunk in body.split(delim)[1:]:
        if chunk.startswith(b"--"):                       # 结束标记 --boundary--
            break
        if chunk.startswith(b"\r\n"):
            chunk = chunk[2:]
        head, sep, data = chunk.partition(b"\r\n\r\n")
        if not sep:
            continue
        if data.endswith(b"\r\n"):
            data = data[:-2]
        head_txt = head.decode("utf-8", "replace")
        m_name = re.search(r'name="([^"]*)"', head_txt)
        if not m_name:
            continue
        name = m_name.group(1)
        m_file = re.search(r'filename="([^"]*)"', head_txt)
        if m_file is not None:
            fname = os.path.basename(m_file.group(1).replace("\\", "/"))
            if fname and data:
                files[name] = (fname, data)
        else:
            fields[name] = data.decode("utf-8", "replace").strip()
    return fields, files


def _coerce(fields):
    p = dict(DEFAULT_PARAMS)
    floats = ["line_width", "nozzle", "smoothing", "demo_radius", "demo_height", "layer_height", "wavelength",
              "max_amplitude", "min_amplitude", "sample_step",
              "angle_offset", "tilt", "fuzz", "roundness", "droop", "gamma", "first_height", "contrast", "scale_u", "scale_v", "rotation", "offset_v"]
    ints = ["layers_per_color"]
    strs = ["wrap_mode", "wall_generator", "format", "machine", "process", "texture", "color1", "color2", "mapping", "planar_axis"]
    for k in floats:
        if k in fields and fields[k] != "":
            p[k] = float(fields[k])
    for k in ints:
        if k in fields and fields[k] != "":
            p[k] = int(float(fields[k]))
    for k in strs:
        if k in fields:
            p[k] = fields[k].strip() or None
    p["photo_frame"] = "photo_frame" in fields
    p["gap_filter"] = "gap_filter" in fields
    p["brim"] = fields.get("brim", "1" if p["photo_frame"] else "0") != "0"
    p["frame_braces"] = fields.get("frame_braces", "1") != "0"
    p["skip_overhang"] = fields.get("skip_overhang") == "1"
    p["prime_tower"] = fields.get("prime_tower", "1") != "0"
    p["invert"] = "invert" in fields
    p["flip_u"] = "flip_u" in fields
    p["flip_v"] = "flip_v" in fields
    p["preview"] = "preview" in fields
    demo = "demo_check" in fields
    if demo:
        p["model"] = None
        p["image"] = None
    return p


def _job(params):
    def log(msg):
        with LOCK:
            STATE["logs"].append(str(msg))

    try:
        res = generate(params, log=log)
        with LOCK:
            STATE["result"] = res
            STATE["out_dir"] = res.get("output_dir")
    except Exception as exc:
        with LOCK:
            STATE["error"] = f"{type(exc).__name__}: {exc}"
            STATE["logs"].append(traceback.format_exc())
    finally:
        with LOCK:
            STATE["running"] = False


class Handler(BaseHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def _send(self, code, data, ctype="application/json; charset=utf-8"):
        if isinstance(data, str):
            data = data.encode("utf-8")
        self.send_response(code)
        self.send_header("Content-Type", ctype)
        self.send_header("Content-Length", str(len(data)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(data)

    def do_GET(self):
        u = urlparse(self.path)
        name = "index.html" if u.path == "/" else u.path[1:]
        if name == "studio/vase-profile.json":
            self._send(200, (ROOT / "vase-profile.json").read_bytes())
            return
        if name in {"print-crew.webp", "print-twins.webp", "print-portrait.webp", "print-cup.webp", "mark.svg"}:
            self._send(200, (ROOT / name).read_bytes(),
                       "image/svg+xml" if name.endswith(".svg") else "image/webp")
            return
        if name in {"index.html", "style.css", "app.js", "swatch.js", "templates.js", "language.js", "workflow.js", "three.module.min.js", "STLLoader.js", "OrbitControls.js"}:
            mime = "text/javascript" if name.endswith(".js") else mimetypes.guess_type(name)[0]
            self._send(200, (ROOT/name).read_bytes(), mime + "; charset=utf-8")
            return
        if u.path == "/vase":
            style = parse_qs(u.query).get("style", ["slim"])[0]
            if style not in {"slim", "bloom", "quilt"}:
                self._send(400, "Unknown vase style", "text/plain")
                return
            self._send(200, vase(style).export(file_type="stl"), "application/octet-stream")
            return
        if u.path == "/profiles":
            from studio.profiles import catalog
            self._send(200, json.dumps(catalog(), ensure_ascii=False))
            return
        if u.path == "/status":
            with LOCK:
                snap = {k: (list(v) if isinstance(v, list) else v)
                        for k, v in STATE.items()}
            self._send(200, json.dumps(snap, ensure_ascii=False))
            return
        if u.path == "/file":
            name = parse_qs(u.query).get("name", [""])[0]
            with LOCK:
                out_dir = STATE["out_dir"]
            if not out_dir or name not in ALLOWED_FILES:
                self._send(404, json.dumps({"error": "not found"}))
                return
            path = os.path.realpath(os.path.join(out_dir, name))
            if not path.startswith(os.path.realpath(out_dir) + os.sep) or not os.path.isfile(path):
                self._send(404, json.dumps({"error": "not found"}))
                return
            ctype = mimetypes.guess_type(path)[0] or "application/octet-stream"
            with open(path, "rb") as fh:
                self._send(200, fh.read(), ctype)
            return
        self._send(404, json.dumps({"error": "not found"}))

    def do_POST(self):
        if self.path == "/open":
            try:
                length = int(self.headers.get("Content-Length", 0))
                payload = json.loads(self.rfile.read(length) or b"{}")
                with LOCK:
                    state_dir = STATE["out_dir"]
                out = state_dir or "output_wave"
                path = os.path.abspath(str(out))
                os.makedirs(path, exist_ok=True)
                if os.name == "nt":
                    os.startfile(path)
                elif sys.platform == "darwin":
                    subprocess.Popen(["open", path])
                else:
                    subprocess.Popen(["xdg-open", path])
                self._send(200, json.dumps({"ok": True, "path": path}, ensure_ascii=False))
            except Exception as exc:
                self._send(400, json.dumps({"ok": False, "error": str(exc)}))
            return
        if self.path in ("/model", "/image"):
            try:
                size = int(self.headers["Content-Length"])
                if not 0 < size <= MAX_UPLOAD_MB*1048576:
                    raise ValueError("文件应小于 100 MB")
                data = io.BytesIO(self.rfile.read(size))
                if self.path == "/image":
                    out = io.BytesIO()
                    grayscale(data).save(out, "PNG")
                    self._send(200, out.getvalue(), "image/png")
                else:
                    ext = self.headers["Format"].lower()
                    if ext not in ("stl", "obj", "3mf"):
                        raise ValueError("请选择 STL、OBJ 或 3MF")
                    mesh = trimesh.load(data, file_type=ext, force="mesh")
                    self._send(200, mesh.export(file_type="stl"), "application/octet-stream")
            except Exception as exc:
                self._send(400, str(exc))
            return
        if self.path != "/run":
            self._send(404, json.dumps({"error": "not found"}))
            return
        with LOCK:
            if STATE["running"]:
                self._send(409, json.dumps({"ok": False, "error": "已有任务正在运行"}))
                return
        try:
            fields, files = _parse_multipart(self)
            oversized = [n for n, (fn, data) in files.items() if len(data) > MAX_UPLOAD_MB * 1048576]
            if oversized:
                self._send(400, json.dumps(
                    {"ok": False,
                     "error": f"上传文件超过 {MAX_UPLOAD_MB} MB 上限：{', '.join(oversized)}"},
                    ensure_ascii=False))
                return
            params = _coerce(fields)
            os.makedirs("output_wave", exist_ok=True)
            out_dir = tempfile.mkdtemp(dir=os.path.abspath("output_wave"))
            params["output"] = out_dir
            for key, ext in [("model", ".stl"), ("image", ".png")]:
                target = Path(out_dir)/(key+ext)
                target.write_bytes(files[key+"_file"][1])
                params[key] = str(target)
            with LOCK:
                if STATE["running"]:
                    self._send(409, json.dumps({"error": "生成中"}))
                    return
                STATE.update(running=True, logs=[], result=None, error=None,
                             out_dir=out_dir)
            threading.Thread(target=_job, args=(params,), daemon=True).start()
            self._send(200, json.dumps({"ok": True}))
        except Exception as exc:
            self._send(400, json.dumps({"ok": False, "error": str(exc)}))


def launch(open_browser: bool = True, port: int = 8765) -> None:
    try:
        server = ThreadingHTTPServer(("127.0.0.1", port), Handler)
    except OSError:                                   # 端口被占用则换随机端口
        server = ThreadingHTTPServer(("127.0.0.1", 0), Handler)
    url = f"http://127.0.0.1:{server.server_address[1]}/"
    print("双色波浪工具 UI 已启动:", url)
    print("在浏览器里上传模型和图案即可使用；按 Ctrl+C 退出。")
    if open_browser:
        try:
            webbrowser.open(url)
        except Exception:
            pass
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\n已退出。")
    finally:
        server.server_close()


if __name__ == "__main__":
    # Redirected Windows output can default to a legacy code page.
    if hasattr(sys.stdout, "reconfigure") and not sys.stdout.isatty():
        sys.stdout.reconfigure(encoding="utf-8")
    import argparse
    ap = argparse.ArgumentParser(description="双色波浪混色工具的本地 UI 界面")
    ap.add_argument("--port", type=int, default=8765, help="监听端口，默认 8765")
    ap.add_argument("--no-browser", action="store_true", help="不自动打开浏览器")
    args = ap.parse_args()
    launch(open_browser=not args.no_browser, port=args.port)
