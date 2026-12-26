# Step 4: what the ground is, one class for every metre. See ../classify-ground.py for what the numbers mean.
import json
import sys

import numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import binary_dilation, distance_transform_edt, gaussian_filter, label

from common import MARGIN, STRIP, R, window

MAP = json.load(open('map.json'))
OUTSIDE, GREEN, YARD, PAVED, BARE, LOOSE, WOOD = range(7)


def draw(box, lines=(), outlines=(), wider=0):
    x0, z0, w, h = window(box)
    im = Image.new('L', (w, h))
    d = ImageDraw.Draw(im)
    at = lambda p: [((a - x0) * R - .5, (b - z0) * R - .5) for a, b in p]
    for q in lines:
        wide = (q['width'] + wider) * R
        if q['width'] <= 0:
            continue
        p = at(q['p'])
        d.line(p, fill=1, width=max(1, round(wide)))
        for a, b in p:
            d.ellipse([a - wide / 2, b - wide / 2, a + wide / 2, b + wide / 2], fill=1)
    for q in outlines:
        d.polygon(at(q['rings'][0]), fill=1)
        for hole in q['rings'][1:]:
            if len(hole) > 2:
                d.polygon(at(hole), fill=0)
    return np.array(im) > 0


def spread(v, w, s):
    """the mean of v around each cell, counting only cells with weight w"""
    return gaussian_filter(v * w, s, mode='nearest'), gaussian_filter(w, s, mode='nearest')


def grow(m, r):
    """r in metres, below zero to shrink"""
    if not m.any():
        return m
    return distance_transform_edt(~m) <= r * R if r > 0 else distance_transform_edt(m) > -r * R


def opened(m, r):
    """without everything narrower than 2 r metres"""
    return grow(grow(m, -r), r) & m


def large(m, size):
    """without pieces of less than so many square metres"""
    n, k = label(m)
    if not k:
        return m
    return (np.bincount(n.ravel()) >= size * R * R)[n] & m


def lines(*kinds, **also):
    return [q for q in MAP['lines'] if q['kind'] in kinds and all(q[k] == v for k, v in also.items())]


def outlines(*kinds):
    return [q for q in MAP['outlines'] if q['kind'] in kinds]


def look(b, box):
    """green (above 0) or not, and loose (above 0) or firm, for every half metre"""
    p = np.load(f'pic{b}.npy').astype('f4')
    s = np.load(f'las{b}.npz')
    nir, red = p[..., 0], p[..., 1]
    light = p[..., 3:].mean(-1)
    index = (nir - red) / (nir + red + 1)  # plants throw back infrared and take red light
    warm = (p[..., 3] - p[..., 5]) / (light + 1)
    # in shadow only the blue light of the sky arrives, and everything looks a little like a plant
    least = .055 + .11 * np.clip((88 - light) / 25, 0, 1)
    green = np.clip((index - least) / .05, -1, 1)
    # what stands above the ground hides it: crowns of trees and roofs. A bare crown that lets asphalt through counts as seen
    house = draw(box, outlines=outlines('building', 'roof'))
    roof = grow(house | (s['roof'] > 0), .5)
    tree = gaussian_filter((s['tree'] > 0).astype('f4'), 1) > .12
    seen = np.where(roof, 0, np.where(tree & (green > -.6), .0, 1)).astype('f4')
    near, n1 = spread(green, seen, 1.4)
    far, n2 = spread(green, seen, 7)
    wide, n3 = spread(green, seen, 16)
    # under crowns and roofs the surroundings decide, and in doubt it is green
    guess = (near * 6 + far * 1.5 + wide * .5 + .06) / (n1 * 6 + n2 * 1.5 + n3 * .5 + .06)
    green = np.where(n1 > .35, near / np.maximum(n1, .01), guess)
    # sand, gravel and soil throw the laser back much better than asphalt, and are yellow rather than blue
    got = s['n'] > 0
    strong, m = spread(np.where(got, s['sum'] / np.maximum(s['n'], 1), 0), (got & ~tree).astype('f4'), 2)
    strong = np.where(m > .02, strong / np.maximum(m, .001), 75)
    hue, m = spread(warm, seen, 2)
    hue = np.where(m > .02, hue / np.maximum(m, .001), 0)
    loose = np.clip((strong - 92) / 22, -1.5, 1.5) + np.clip((hue - .03) / .05, -1, 1) * .7
    crowns = gaussian_filter((s['tree'] > 0).astype('f4'), 8)
    # large halls that stand on the map but not yet in the picture nor in the laser scan: the ground around them has changed as well
    n, k = label(house)
    size = np.maximum(np.bincount(n.ravel()), 1)
    share = np.bincount(n.ravel(), ((index > least) & (s['roof'] == 0)).ravel()) / size
    newer = ((size > 1500 * R * R) & (share > .5))[n] & (n > 0)
    return green, loose, crowns, newer, index, strong


def fields(bare, near, index, strong):
    """ploughed land: large, far from roads and houses, with a trace of green, which sand and asphalt do not have. It counts as green, as it is in summer"""
    n, k = label(grow(bare, -3))
    if not k:
        return bare
    size = np.maximum(np.bincount(n.ravel()), 1)
    mean = lambda v: np.bincount(n.ravel(), v.ravel()) / size
    field = (size > 1000 * R * R) & (mean(~grow(near, 28)) > .5) & (mean(index) > .01) & (mean(strong) > 80)
    field[0] = False
    return grow(field[n], 4) & bare


def classes(b, box):
    green, loose, crowns, newer, index, strong = look(b, box)
    wood = outlines('wood')
    houses = draw(box, outlines=outlines('building'))
    water = draw(box, outlines=outlines('water'))
    flat = [q for q in lines('service', 'street', 'main', 'track') if not q['up']]
    road = draw(box, [q for q in flat if q['kind'] != 'track'])
    street = draw(box, [q for q in flat if q['kind'] == 'street'])
    main = draw(box, [q for q in flat if q['kind'] == 'main'])
    walk = draw(box, [q for q in lines('walk') if not q['up']])
    side = draw(box, lines('walk', side=True, up=False))
    parking = draw(box, outlines=outlines('parking'))
    unpaved = draw(box, [q for q in flat if q['loose']], [q for q in outlines('parking') if q['loose']], wider=2)
    firm = draw(box, [q for q in flat if not q['loose'] and (q['surface'] or q['kind'] in ('main', 'street'))], wider=3)
    loose = loose + unpaved * 1.5 - firm * .8 - (parking * ~unpaved | grow(newer, 12)) * 3

    hard = (green < 0) & ~houses & ~water
    hard |= parking & ~houses  # the map is newer than the picture
    hard |= grow(newer, 12) & ~houses & ~water & ~draw(box, outlines=outlines('grass', 'wood', 'park'))
    hard &= ~fields(hard & ~road, road | houses | parking, index, strong)
    free = hard & ~road
    # wide places are yards, level with the road; narrow ones along streets pavements; other narrow ones paths or edges of roads, which the map draws
    wide = opened(free, 1.5)
    core = grow(opened(free, 3), 1.5)
    along = grow(street, 5) & ~core
    between = grow(grow(street | side, 1.6), -1.6) & ~road
    pavement = hard & ~road & (along & (wide | opened(free, .7)) | between)
    pavement = opened(grow(grow(pavement, .8), -.8) & ~road & ~houses, .7)
    pavement = large(pavement, 30) | (large(pavement, 8) & grow(side, 1.5))
    yard = wide & ~pavement
    yard = large(yard, 45)
    yard |= grow(grow(yard | road, .8), -.8) & ~road & ~pavement & hard & grow(yard, 2)
    # shoulders and worn spots along a main road are drawn as verge, so that the road has a straight edge. Narrow gaps between two carriageways may be paved
    verge = grow(main, 10) & ~grow(grow(main, 2.5), -2.5) & ~parking
    yard &= ~verge | opened(yard, 5)
    pavement &= ~(grow(main, 4) & ~grow(side, 2)) | grow(grow(main, 2.5), -2.5)
    # even outlines
    solid = gaussian_filter((yard | road | houses | pavement).astype('f4'), 1.6 * R) > .5
    yard = large((yard & solid) | (solid & grow(yard, 3) & ~road & ~houses & ~pavement & ~water & ~verge), 45)
    # a small one far from every road is a terrace or a bare spot
    n, k = label(yard)
    reached = np.zeros(k + 1, bool)
    reached[np.unique(n[grow(road, 3)])] = True
    yard &= (reached | (np.bincount(n.ravel()) > 400 * R * R))[n]
    rest = hard & ~road & ~yard & ~pavement & ~grow(main, 10)
    path = large(opened(rest, .7) & ~grow(road, .8) & ~grow(main, 4) & ~grow(walk, 2), 25)

    out = np.full(green.shape, GREEN, 'u1')
    soft = loose > 0
    n, k = label(yard)
    if k:  # a yard is one thing or the other, unless it is large
        size = np.bincount(n.ravel())
        share = np.bincount(n.ravel(), np.clip(loose, -1, 1).ravel()) / np.maximum(size, 1)
        small = size < 900 * R * R
        soft = np.where(yard & small[n], share[n] > 0, soft)
    soft = gaussian_filter(soft.astype('f4'), 5) > .5
    soft = large(soft & yard, 150) | (soft & ~yard)
    soft |= yard & ~large(yard & ~soft, 150) & large(yard, 150) & grow(soft & yard, 2)
    out[pavement] = PAVED
    out[path] = np.where(soft[path], BARE, PAVED)
    out[yard] = np.where(soft[yard], LOOSE, YARD)
    trees = (crowns > .5) | (draw(box, outlines=wood) & (crowns > .25))
    out[(out == GREEN) & large(trees, 600)] = WOOD
    # tracks of trams and trains beside the street lie in gravel
    out[draw(box, [q for q in lines('rail') if not q['up']]) & ~road] = BARE
    # what the map draws itself gets the class of its surroundings, so that nothing shows at its edges
    known = ~(road | houses | water)
    i = distance_transform_edt(~known, return_distances=False, return_indices=True)
    out = out[i[0], i[1]]
    out[draw(box, outlines=outlines('airfield'))] = OUTSIDE
    return out


def metres(c):
    """the class that most of each square metre has"""
    h, w = c.shape
    q = c.reshape(h // R, R, w // R, R)
    n = np.stack([(q == k).sum((1, 3)) for k in range(7)])
    return n.argmax(0).astype('u1')


if __name__ == '__main__':
    only = [int(v) for v in sys.argv[1:]] or range(1, len(STRIP) + 1)
    for b in only:
        c = classes(b, STRIP[b - 1])
        np.save(f'fine{b}.npy', c)
        m = MARGIN
        c = metres(c)[m:-m, m:-m]
        np.save(f'class{b}.npy', c)
        print(b, c.shape, dict(zip('outside green yard paved bare loose wood'.split(), (np.bincount(c.ravel(), minlength=7) / c.size).round(3))), flush=True)
