"""Generate DOVANE app icons from assets/logo.png."""
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
ASSETS = ROOT / "assets"
LOGO = ASSETS / "logo.png"


def fit_on_canvas(src: Image.Image, size: int, scale: float = 0.72) -> Image.Image:
    canvas = Image.new("RGBA", (size, size), (0, 0, 0, 255))
    logo = src.convert("RGBA")
    max_side = int(size * scale)
    ratio = min(max_side / logo.width, max_side / logo.height)
    w = max(1, int(logo.width * ratio))
    h = max(1, int(logo.height * ratio))
    resized = logo.resize((w, h), Image.Resampling.LANCZOS)
    x = (size - w) // 2
    y = (size - h) // 2
    canvas.alpha_composite(resized, (x, y))
    return canvas


def main() -> None:
    logo = Image.open(LOGO)
    icon = fit_on_canvas(logo, 1024, 0.78)
    icon.convert("RGB").save(ASSETS / "icon.png", "PNG")
    icon.convert("RGB").save(ASSETS / "splash-icon.png", "PNG")
    fit_on_canvas(logo, 1024, 0.62).save(ASSETS / "android-icon-foreground.png", "PNG")
    Image.new("RGB", (1024, 1024), (0, 0, 0)).save(ASSETS / "android-icon-background.png", "PNG")
    mono = fit_on_canvas(logo, 1024, 0.62).convert("L")
    mono = Image.merge("RGBA", (mono, mono, mono, mono.point(lambda p: 255 if p > 20 else 0)))
    mono.save(ASSETS / "android-icon-monochrome.png", "PNG")
    fav = fit_on_canvas(logo, 192, 0.82)
    fav.convert("RGB").save(ASSETS / "favicon.png", "PNG")
    print("Icons updated from logo.png")


if __name__ == "__main__":
    main()
