from pathlib import Path

import numpy as np
from PIL import Image

src = Path(
    r"C:\Users\Miguel Lopez\.cursor\projects\c-Users-Miguel-Lopez-Desktop-SLAM-DOVANE\assets\Logotipo_minimalista_DOVANE-e8407538-6d59-4193-9cc6-21ee4f2149ae.png"
)
out = Path(r"C:\Users\Miguel Lopez\Desktop\SLAM\DOVANE\mobile\assets\dovane-wordmark.png")

im = Image.open(src).convert("RGBA")
arr = np.array(im)
gray = arr[:, :, 0]
bright = gray > 200

rows = np.where(bright.any(axis=1))[0]
cols = np.where(bright.any(axis=0))[0]
print("content rows", rows[0], rows[-1])
print("content cols", cols[0], cols[-1])

gaps = []
in_gap = False
start = None
for y in range(int(rows[0]), int(rows[-1]) + 1):
    if bright[y].sum() < 8:
        if not in_gap:
            in_gap = True
            start = y
    elif in_gap:
        gaps.append((start, y - 1, y - start))
        in_gap = False
print("gaps", gaps)

# Largest internal gap separates icon from wordmark; take content below it.
if gaps:
    main_gap = max(gaps, key=lambda g: g[2])
    text_top = main_gap[1] + 1
else:
    text_top = int(rows[0] + (rows[-1] - rows[0]) * 0.62)

text_rows = np.where(bright[text_top:].any(axis=1))[0] + text_top
text_cols = np.where(bright[text_top:].any(axis=0))[0]
print("text rows", text_rows[0], text_rows[-1], "cols", text_cols[0], text_cols[-1])

pad = 24
top = max(0, int(text_rows[0]) - pad)
bottom = min(arr.shape[0], int(text_rows[-1]) + pad + 1)
left = max(0, int(text_cols[0]) - pad)
right = min(arr.shape[1], int(text_cols[-1]) + pad + 1)

crop = im.crop((left, top, right, bottom))

# Make black background transparent so it sits clean on the app.
pixels = np.array(crop)
luma = pixels[:, :, 0].astype(np.float32)
alpha = np.clip((luma - 25) / 200.0, 0, 1) * 255
pixels[:, :, 3] = alpha.astype(np.uint8)
# Keep white letters
pixels[:, :, 0] = 255
pixels[:, :, 1] = 255
pixels[:, :, 2] = 255

result = Image.fromarray(pixels, "RGBA")
out.parent.mkdir(parents=True, exist_ok=True)
result.save(out)
print("saved", out, result.size)
