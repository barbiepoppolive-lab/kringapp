#!/usr/bin/env python3
"""Contact sheet: sheet.py out.jpg "Title" cols cellw  label=path label=path ...   (English labels above each picture)"""
import sys
from PIL import Image, ImageDraw, ImageFont
out, title, cols, cw = sys.argv[1], sys.argv[2], int(sys.argv[3]), int(sys.argv[4])
items = [a.split('=', 1) for a in sys.argv[5:]]
def font(sz):
    for f in ('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', '/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf'):
        try: return ImageFont.truetype(f, sz)
        except Exception: pass
    return ImageFont.load_default()
F, FT = font(max(13, cw // 20)), font(max(18, cw // 12))
ims = []
for lab, p in items:
    im = Image.open(p).convert('RGB'); im = im.resize((cw, round(im.height * cw / im.width)), Image.LANCZOS); ims.append((lab, im))
ch = max(im.height for _, im in ims); lab_h = F.size + 12; pad = 12; top = FT.size + 22
rows = (len(ims) + cols - 1) // cols
W, H = pad + cols * (cw + pad), top + rows * (ch + lab_h + pad) + pad
sheet = Image.new('RGB', (W, H), '#0b0b14'); d = ImageDraw.Draw(sheet)
d.text((pad, 10), title, fill='#ffffff', font=FT)
for i, (lab, im) in enumerate(ims):
    x, y = pad + (i % cols) * (cw + pad), top + (i // cols) * (ch + lab_h + pad)
    d.text((x, y), lab, fill='#ff8ac4', font=F); sheet.paste(im, (x, y + lab_h))
sheet.save(out, quality=86)
print(out, sheet.size)
