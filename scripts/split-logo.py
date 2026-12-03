"""
Split the GOALCRUSH FIT mark (assets/brand/goalcrush-mark-source.png, 800×800
on #07090A) into transparent layers so the end card can animate it:
  public/brand/mark-g.png      white G ring + crossbar
  public/brand/mark-c.png      lime inner C
  public/brand/mark-arrow.png  lime arrow with its dark separating outline
Colours are kept exactly; alpha is recovered by un-mixing against the
background, so anti-aliased edges stay clean on any dark backdrop.

    python3 scripts/split-logo.py
"""
import numpy as np
from PIL import Image

src = np.array(Image.open('assets/brand/goalcrush-mark-source.png').convert('RGB')).astype(float)
H, W, _ = src.shape
bg = np.array([7, 9, 10.0])
white = np.array([242, 245, 239.0])
lime = np.array([139, 210, 63.0])
outline = np.array([16, 23, 19.0])
cx, cy = 391.0, 409.0  # ring centre (measured)

yy, xx = np.mgrid[0:H, 0:W]
dx, dy = xx - cx, yy - cy
r = np.hypot(dx, dy)
# arrow axis: from the centre toward the upper right (45°)
along = (dx - dy) / np.sqrt(2)
perp = np.abs(dx + dy) / np.sqrt(2)
in_arrow = (along > -5) & (perp < 62) & ((r > 90) | (perp < 26)) & (yy < 425)

def unmix(fg):
    # alpha such that pixel ≈ bg + a (fg - bg), least squares per pixel
    d = fg - bg
    a = ((src - bg) @ d) / (d @ d)
    return np.clip(a, 0, 1)

aW = unmix(white)
aL = unmix(lime)
lum = src.mean(2)
is_white = (src[:, :, 0] > src[:, :, 1] * 0.8) & (lum > 30) & ~(in_arrow & (aL > aW))
is_lime = (src[:, :, 1] - src[:, :, 0] > 25)

def save(name, rgb, a):
    out = np.dstack([np.broadcast_to(rgb, (H, W, 3)) if rgb.ndim == 1 else rgb, a * 255]).astype(np.uint8)
    Image.fromarray(out, 'RGBA').save(f'public/brand/{name}')

g_alpha = np.where(is_white, aW, 0)
save('mark-g.png', white, g_alpha)
c_alpha = np.where(is_lime & ~in_arrow & (r < 95), aL, 0)
save('mark-c.png', lime, c_alpha)
# arrow: original pixels (lime + dark outline) wherever they differ from bg
diff = np.abs(src - bg).max(2)
a_alpha = np.where(in_arrow & (r > 8), np.clip(diff / 6.0, 0, 1), 0)
a_alpha = np.where(in_arrow & is_white, 0, a_alpha)
save('mark-arrow.png', src, a_alpha)
print('ok', g_alpha.sum() / 255, c_alpha.sum(), a_alpha.sum())
