"""Photo beside the real 3D wall, plus the described openings drawn over the photo, all to the same scale.
usage: compare.py form.json straightened.jpg out.jpg [u0,v0,u1,v1]     (the optional box, in metres, zooms in)
Set CAM=u,v,distance (metres) to draw the 3D wall as seen from the photographer's place, so parts standing forward shift as in the photo.
The straightened photo must span the whole width, with the pavement at its bottom edge (as straighten.py writes it)."""
import sys, json, subprocess, os, tempfile, numpy as np, cv2
form, photo, out = sys.argv[1:4]; d = json.load(open(form)); ph = cv2.imread(photo); W = float(d['width_m']); s = ph.shape[1] / W; Hm = ph.shape[0] / s
u0, v0, u1, v1 = map(float, sys.argv[4].split(',')) if len(sys.argv) > 4 else (0, 0, W, Hm); k = min(110, 1000 / (u1 - u0), 1300 / (v1 - v0)); w, h = round((u1 - u0) * k), round((v1 - v0) * k)
M = np.float32([[k / s, 0, -u0 * k], [0, k / s, v1 * k - ph.shape[0] * k / s]]); P = cv2.warpAffine(ph, M, (w, h), flags=cv2.INTER_AREA, borderValue=(205, 205, 205))
t = tempfile.mkdtemp(); r = subprocess.run(['node', os.path.join(os.path.dirname(os.path.abspath(__file__)), 'preview.mjs'), form, t + '/r.png', str(k), '0', f'{u0},{v0},{u1},{v1}'], env={**os.environ, 'OUTLINES': t + '/o.json'}, capture_output=True, text=True)
if r.returncode: sys.exit(r.stderr[-1500:])
R = cv2.resize(cv2.imread(t + '/r.png'), (w, h)); O = P.copy(); B = json.load(open(t + '/o.json')); q = lambda u, v: (round((u - u0) * k), round((v1 - v) * k))
for a, b in B['masses']: cv2.rectangle(O, q(a[0], b[1]), q(a[1], b[0]), (255, 120, 0), 2)
for o in B['openings']: cv2.polylines(O, [np.array([q(*p) for p in o['path']])], True, (0, 0, 255), 2)
step = 1 if max(u1 - u0, v1 - v0) < 12 else 2
for I in (P, R, O):
    for m in np.arange(np.ceil(u0 / step) * step, u1, step): cv2.line(I, (q(m, 0)[0], h - 9), (q(m, 0)[0], h), (0, 0, 0), 2); cv2.putText(I, f'{m:g}', (q(m, 0)[0] + 3, h - 3), 0, .42, (255, 255, 255), 3); cv2.putText(I, f'{m:g}', (q(m, 0)[0] + 3, h - 3), 0, .42, (0, 0, 0), 1)
    for m in np.arange(np.ceil(v0 / step) * step, v1, step): cv2.line(I, (0, q(0, m)[1]), (9, q(0, m)[1]), (0, 0, 0), 2); cv2.putText(I, f'{m:g}', (11, q(0, m)[1] + 4), 0, .42, (255, 255, 255), 3); cv2.putText(I, f'{m:g}', (11, q(0, m)[1] + 4), 0, .42, (0, 0, 0), 1)
g = np.full((h, 8, 3), 255, np.uint8); a = np.hstack([P, g, R, g, O]); f = min(1, 2400 / a.shape[1]); cv2.imwrite(out, cv2.resize(a, None, fx=f, fy=f, interpolation=cv2.INTER_AREA)); print(r.stdout.strip(), 'openings', len(B['openings']))
