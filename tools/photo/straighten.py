"""Straighten a facade from one photo and work out its real height.
usage: straighten.py photo.jpg "x,y x,y x,y x,y" width_m out.jpg
Corners in photo pixels, in this order: ground-left, ground-right, eave-right, eave-left. They must span the FULL facade width given.
Height comes from the camera geometry: a flat wall of known width seen through a known lens has only one possible height."""
import sys, os, json, numpy as np, cv2
from PIL import Image
def focal(path, W, H):
    try:
        x = Image.open(path).getexif().get_ifd(0x8769); f35 = x.get(41989)
        if f35 and 10 < float(f35) < 400: return float(f35) / 43.2666 * np.hypot(W, H), 'EXIF 35mm'
    except Exception: pass
    return None, None
def height(P, W, H, width, f):
    Q = np.array([[0, 0], [1, 0], [1, 1], [0, 1]], float); M, _ = cv2.findHomography(Q, np.array(P, float)); K = np.array([[f, 0, W / 2], [0, f, H / 2], [0, 0, 1]]); h = np.linalg.inv(K) @ M; a, b = h[:, 0], h[:, 1]
    skew = abs(a @ b) / np.linalg.norm(a) / np.linalg.norm(b); return width * np.linalg.norm(b) / np.linalg.norm(a), skew
def lens(path, W, H):
    """Lens from the photo itself, else from lens.json beside the photo folder (original camera records, kept when the copy lost them)."""
    f, src = focal(path, W, H)
    if f: return f, src, True
    try: r = json.load(open(os.path.join(os.path.dirname(os.path.abspath(path)), '..', 'lens.json'))).get(os.path.splitext(os.path.basename(path))[0])
    except Exception: r = None
    return (r['f35'] / 43.2666 * np.hypot(W, H), r['how'], r['uncropped']) if r else (None, None, False)
if __name__ == '__main__':
    path, cs, width, out = sys.argv[1], sys.argv[2], float(sys.argv[3]), sys.argv[4]; im = cv2.imread(path); H, W = im.shape[:2]; P = [[float(v) for v in c.split(',')] for c in cs.split()]
    fs = min((height(P, W, H, width, s * max(W, H))[1], s * max(W, H)) for s in np.geomspace(.45, 4, 160))[1]; hs = height(P, W, H, width, fs)[0]; f, src, whole = lens(path, W, H)
    if f: h, skew = height(P, W, H, width, f); a, b = [height(P, W, H, width, f * k)[0] for k in (.9, 1.1)]; swing = abs(a - b) / h
    else: h, skew, src, swing = hs, 0, 'none: height is a guess from perspective alone', 1
    # with the true lens the wall's corners must come out square; if not, the photo was cropped or straightened, or a corner is off
    why = [t for c, t in [(not f, 'no lens record'), (f and not whole, 'photo was cropped or reshaped'), (f and skew > .035, 'corners not square with the recorded lens: photo edited, or a corner is wrong'), (f and swing > .12, 'height depends strongly on the lens value')] if c]
    s = min(1500 / width, 60); w2, h2, pad = int(width * s), int(h * s), int(2.5 * s); T = np.array([[0, h2], [w2, h2], [w2, 0], [0, 0]], np.float32) + np.array([0, pad], np.float32)
    r = cv2.warpPerspective(im, cv2.getPerspectiveTransform(np.array(P, np.float32), T), (w2, h2 + pad)); g = r.copy()
    for m in range(0, int(h + 2.5) + 1): cv2.line(g, (0, int(h2 + pad - m * s)), (w2, int(h2 + pad - m * s)), (0, 255, 255) if m % 5 == 0 else (120, 120, 0), 1); m % 5 == 0 and cv2.putText(g, f'{m} m', (4, int(h2 + pad - m * s) - 4), 0, .6, (0, 255, 255), 2)
    for m in range(0, int(width) + 1, 5): cv2.line(g, (int(m * s), 0), (int(m * s), h2 + pad), (0, 255, 255), 1)
    cv2.imwrite(out, r); cv2.imwrite(out.replace('.jpg', '_grid.jpg'), g); print(json.dumps(dict(height_m=round(h, 2), height_without_lens_m=round(hs, 2), width_m=width, lens=src, corner_error=round(float(skew), 3), px_per_m=round(s, 1), size=[w2, h2 + pad], reliable=not why, why_not=why)))
