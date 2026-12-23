"""Draw a facade description as a flat elevation beside the straightened photo, so mistakes are easy to see.
usage: draw.py facade.json straightened.jpg out.jpg"""
import sys, json, numpy as np, cv2
d = json.load(open(sys.argv[1])); ph = cv2.imread(sys.argv[2]); Wm = float(d['width_m']); s = ph.shape[1] / Wm; pad = 2.5; Hp = ph.shape[0]; im = np.full((Hp, ph.shape[1], 3), 235, np.uint8); ov = ph.copy()
col = lambda c, k=(150, 170, 190): tuple(int(c[i:i + 2], 16) for i in (5, 3, 1)) if isinstance(c, str) and len(c) == 7 else k
cuts = lambda w, L: np.concatenate([[0], np.cumsum(w)]) / sum(w) * L
E_, U, V = d['eave_m'], cuts(d['bays'], Wm), cuts([f['h'] for f in d['floors']], d['eave_m']); X = lambda u: int(round(u * s)); Y = lambda v: int(round(Hp - v * s)); nb = len(d['bays'])
box = lambda u0, v0, u1, v1, c, t=-1: (cv2.rectangle(im, (X(u0), Y(v1)), (X(u1), Y(v0)), c, t), cv2.rectangle(ov, (X(u0), Y(v1)), (X(u1), Y(v0)), (0, 0, 255), 2))
cell = lambda f, b: (f.get('cells') or [{'type': 'blank'}])[min(b, len(f.get('cells') or [1]) - 1)]
for k, f in enumerate(d['floors']):
    for b in range(nb):
        q = cell(f, b); cv2.rectangle(im, (X(U[b]), Y(V[k + 1])), (X(U[b + 1]), Y(V[k])), col(q.get('wall') or f.get('wall') or d['wall']), -1)
for p in d.get('projections') or []: a, b = p['bays']; k, l = p['floors']; cv2.rectangle(im, (X(U[a]), Y(V[l + 1])), (X(U[b + 1]), Y(V[k])), (90, 60, 30), 3)
at = lambda A, x: float(A[min(int(x), len(A) - 2)] + (x - min(int(x), len(A) - 2)) * (A[min(int(x), len(A) - 2) + 1] - A[min(int(x), len(A) - 2)]))
for p in d.get('pilasters') or []: c = at(U, p['x']); box(c - p['w_m'] / 2, V[p['floors'][0]], c + p['w_m'] / 2, V[p['floors'][1] + 1], col(p.get('colour') or d['trim']))
for p in d.get('panels') or []: c, y = at(U, p['x']), at(V, p['y']); box(c - p['w_m'] / 2, y - p['h_m'] / 2, c + p['w_m'] / 2, y + p['h_m'] / 2, col(p.get('colour') or d['trim']))
for k, f in enumerate(d['floors']):
    if f.get('cornice_above') not in (None, 'none'): cv2.line(im, (0, Y(V[k + 1])), (X(Wm), Y(V[k + 1])), col(d['trim']), {'string': 3, 'band': 8}.get(f['cornice_above'], 16)); cv2.line(ov, (0, Y(V[k + 1])), (X(Wm), Y(V[k + 1])), (0, 255, 0), 1)
    for b in range(nb):
        q = cell(f, b)
        if q['type'] == 'blank' or not q.get('w'): continue
        c, w, h, n = (U[b] + U[b + 1]) / 2, q['w'] * (U[b + 1] - U[b]), V[k + 1] - V[k], int(q.get('group', 1) or 1); v0, v1 = V[k] + q.get('sill', .25) * h, V[k] + q.get('top', .8) * h
        for i in range(n):
            ww = w / n - (.16 if n > 1 else 0); cc = c - w / 2 + w * (i + .5) / n; ri = min(q.get('arch', 0) * ww / 2, (v1 - v0) * .7); box(cc - ww / 2, v0, cc + ww / 2, v1 - ri, (70, 50, 40)); ri > .03 and cv2.ellipse(im, (X(cc), Y(v1 - ri)), (X(ww / 2), max(1, X(ri))), 0, 180, 360, (70, 50, 40), -1)
        if q.get('balcony') not in (None, 'none'): box(c - w / 2 - .4, V[k], c + w / 2 + .4, V[k] + 1, (30, 30, 160), 2)
A = d.get('attic') or {}
for g in A.get('gables') or []: c = at(U, g['x']); pts = np.array([[X(c - g['w_m'] / 2), Y(E_)], [X(c), Y(E_ + g['h_m'])], [X(c + g['w_m'] / 2), Y(E_)]]); cv2.fillPoly(im, [pts], col(g.get('colour') or d['wall'])); cv2.polylines(ov, [pts], True, (0, 0, 255), 2)
for g in A.get('turrets') or []: c = at(U, g['x']); box(c - g['w_m'] / 2, E_, c + g['w_m'] / 2, E_ + g['h_m'], (90, 100, 60))
o = np.hstack([ph, im, ov]); cv2.imwrite(sys.argv[3], cv2.resize(o, None, fx=min(1, 2400 / o.shape[1]), fy=min(1, 2400 / o.shape[1]), interpolation=cv2.INTER_AREA))
