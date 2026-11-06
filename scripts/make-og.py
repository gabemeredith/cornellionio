"""Makes the link preview image and the favicons.

Run with the dev server up:  python3 scripts/make-og.py
Writes public/og.png (1200x630), public/favicon.png (32x32), public/apple-touch-icon.png (180x180).
"""
import os
from PIL import Image

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
PUB = os.path.join(ROOT, "public")
URL = os.environ.get("OG_URL", "http://localhost:5173")


def make_og():
    from playwright.sync_api import sync_playwright

    with sync_playwright() as p:
        b = p.chromium.launch()
        page = b.new_page(viewport={"width": 1200, "height": 630})
        page.goto(URL, wait_until="networkidle")
        page.wait_for_selector("h1")
        page.wait_for_timeout(1500)  # let the pop-in animation and fonts settle
        page.screenshot(path=os.path.join(PUB, "og.png"))
        b.close()


def make_icons():
    sheet = Image.open(os.path.join(PUB, "sprites", "bear.png")).convert("RGBA")
    frame = sheet.crop((96, 0, 120, 24))  # frame 4, "idle"
    # The head sits in the top right of the frame. Fixed box so it is easy to tweak.
    head = frame.crop((6, 0, 22, 14))
    side = max(head.width, head.height) + 4
    tile = Image.new("RGBA", (side, side), (0xB3, 0x1B, 0x1B, 255))
    tile.alpha_composite(head, ((side - head.width) // 2, (side - head.height) // 2))
    for size, name in ((32, "favicon.png"), (180, "apple-touch-icon.png")):
        tile.resize((size, size), Image.NEAREST).save(os.path.join(PUB, name))


if __name__ == "__main__":
    make_icons()
    make_og()
