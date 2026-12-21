import base64
import html
from pathlib import Path
import re

root = Path(__file__).resolve().parent

def inline(name):
    mime = "image/svg+xml" if name.endswith(".svg") else "font/woff2"
    data = base64.b64encode((root / name).read_bytes()).decode("ascii")
    return f"data:{mime};base64,{data}"


def read(name):
    return (root / name).read_text(encoding="utf-8")


def stylesheet(match):
    css = read(match[1])
    css = re.sub(r"""url\(['"]?([^'")]+)['"]?\)""", lambda m: f"url({inline(m[1])})", css)
    return f"<style>{css}</style>"


def build():
    page = read("index.html")
    page = re.sub(r'<link rel="stylesheet" href="(.*?)" />', stylesheet, page)
    scripts = re.findall(r'<script defer src="(.*?)"></script>', page)
    page = re.sub(r'<script defer src=".*?"></script>', "", page)
    page = page.replace("</body>", "".join(f"<script>{read(s)}</script>" for s in scripts) + "</body>")
    notices = [read("CREDITS.md")]
    notices.extend(p.read_text(encoding="utf-8") for p in sorted((root / "fonts").glob("*-OFL.txt")))
    credits = '<template id="credits">' + html.escape("\n\n".join(notices)) + "</template>"
    return page.replace("</body>", credits + "</body>")


if __name__ == "__main__":
    Path("ILY.html").write_text(build(), encoding="utf-8")
