"""Exercise a built static site in Chromium. Requires Playwright only for this check."""

import argparse
import functools
import http.server
import json
from pathlib import Path
import threading
import zipfile

from playwright.sync_api import expect, sync_playwright


class QuietHandler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def copyfile(self, source, outputfile):
        try:
            super().copyfile(source, outputfile)
        except (ConnectionAbortedError, ConnectionResetError, BrokenPipeError):
            # Cancelling the first export intentionally aborts the runtime download.
            pass


def check(browser, url):
    page = browser.new_page(locale="en-US", viewport={"width": 1280, "height": 780})
    errors, requests = [], []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("request", lambda req: requests.append((req.method, req.url)))
    page.goto(url, wait_until="domcontentloaded")
    expect(page.locator("#save")).to_be_enabled(timeout=30000)
    page.locator("#image").set_input_files(Path(__file__).resolve().parents[1] / "studio" / "print-crew.webp")
    expect(page.locator("#pn")).to_have_text("print-crew.webp")
    page.locator("#templates button").nth(2).click()
    for shape, dimensions, layers in [
        ("slim", "72 × 72 × 150 mm", 536),
        ("bloom", "74 × 74 × 164 mm", 586),
        ("quilt", "60.4 × 60.4 × 157 mm", 561),
    ]:
        button = page.locator(f'#vaseOptions [data-shape="{shape}"]')
        button.click()
        expect(button).to_have_attribute("aria-pressed", "true")
        expect(page.locator("#dims")).to_have_text(dimensions)
        expect(page.locator("#estimate")).to_contain_text(str(layers))
        expect(page.locator("#pn")).to_have_text("print-crew.webp")
    assert not any("browser-worker.js" in u or "pyodide-" in u for _, u in requests)
    assert not any(m == "POST" and "/cdn-cgi/rum" not in u and "cloudflareinsights.com" not in u
                   for m, u in requests)
    page.locator("#galleryOpen").click()
    for i in range(4):
        page.locator("#sampleTabs button").nth(i).click()
        page.wait_for_function("document.getElementById('printPhoto').naturalWidth === 1200")
        page.locator("#inspectPhoto").click()
        expect(page.locator("#inspectPhoto")).to_have_attribute("aria-pressed", "true")
    page.locator("#sampleTabs button").first.click()
    page.keyboard.press("ArrowRight")
    page.locator("#tryPrint").click()
    expect(page.locator("#templates button").nth(1)).to_have_attribute("aria-pressed", "true")
    expect(page.locator("#pn")).to_have_text("print-crew.webp")
    page.set_viewport_size({"width": 360, "height": 720})
    for pane in ("colors", "texture", "print", "model", "image"):
        button = page.locator(f'#panes [data-pane="{pane}"]')
        button.click()
        expect(button).to_have_attribute("aria-pressed", "true")
        assert page.evaluate("document.body.scrollWidth <= innerWidth")
    page.locator("#language").click()
    expect(page.locator("html")).to_have_attribute("lang", "zh-CN")
    # Release the desktop WebGL context before starting the mobile export test.
    page.close()
    page = browser.new_page(locale="zh-CN", viewport={"width": 375, "height": 800}, has_touch=True)
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.goto(url + "?sample=chart", wait_until="domcontentloaded")
    expect(page.locator("#estimate")).to_contain_text("165", timeout=30000)
    expect(page.locator("#length")).to_have_value("60 mm")
    expect(page.locator("#color1")).to_have_value("#ffffff")
    page.locator("#save").click()
    page.locator("#cancelWork").click()
    expect(page.locator("#info")).to_contain_text("已取消")
    expect(page.locator("#mesh")).to_be_disabled()
    with page.expect_download(timeout=150000) as download:
        page.locator("#save").click()
        page.wait_for_selector("#save:enabled", timeout=135000)
        message = page.locator("#info").inner_text()
        assert "165" in message, message
    with zipfile.ZipFile(download.value.path()) as z:
        assert z.testzip() is None
        assert z.read("3D/3dmodel.model").count(b"<component ") == 2
        settings = json.loads(z.read("Metadata/project_settings.config"))
        assert float(settings["layer_height"]) == 0.28
        assert float(settings["initial_layer_print_height"]) == 0.2
        assert settings["filament_colour"] == ["#ffffff", "#111111"]
    page.locator("#mesh").click()
    expect(page.locator("#mesh")).to_have_attribute("aria-pressed", "true", timeout=30000)
    assert not errors, errors
    page.close()
    print("PASS: photo, gallery, mobile controls, localization, cancel, 165-layer chart, 3MF and mesh.")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--site", default="_site")
    parser.add_argument("--url", help="Optional deployed site instead of local build")
    parser.add_argument("--channel", help="For example, chrome for an installed Chrome browser")
    args = parser.parse_args()
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel=args.channel, args=[
            "--enable-unsafe-swiftshader", "--disable-background-networking",
            "--disable-extensions", "--renderer-process-limit=2",
        ])
        if args.url:
            check(browser, args.url.rstrip("/") + "/")
        else:
            handler = functools.partial(QuietHandler, directory=args.site)
            with http.server.ThreadingHTTPServer(("127.0.0.1", 0), handler) as server:
                threading.Thread(target=server.serve_forever, daemon=True).start()
                try:
                    check(browser, f"http://127.0.0.1:{server.server_port}/")
                finally:
                    server.shutdown()
        browser.close()


if __name__ == "__main__":
    main()
