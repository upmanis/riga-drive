"""Works out data/airfield.json: where the airfield of the airport is paved, with what, and every line that is painted on it.

Sources: orthophoto of Latvia, 6th cycle, 25 cm (LĢIA, CC BY 4.0), laser scan (LĢIA, CC BY 4.0), OpenStreetMap contributors (ODbL 1.0).
Lines, panels, edges, PAPI, windsocks and glide path masts are where the orthophoto shows them. The numbers of the runway markings in tools/streets/airfield.mjs were
measured on it too. Typical, not surveyed: the places of the taxiway lights and signs, the words on the signs, stand numbers (gates of the map, at the nearest lead-in line).
The picture is older than the map; where they differ, the map has the surfaces (southern apron, helipads).

Usage: LIDAR=folder of .las files python tools/strip/trace-airfield.py WORK
WORK/orto must hold sheets 4222-25_2, 4222-25_4 and 4222-35_2 as .tif and .tfw. Needs numpy, scipy, scikit-image, shapely 2, pillow, pyproj and laspy, about 4 GB
of disk and ten minutes. The steps are in tools/strip/airfield/.
"""
import os, shutil, subprocess, sys

here = os.path.dirname(os.path.abspath(__file__))
work = sys.argv[1]
root = os.path.join(here, '..', '..')
env = {**os.environ, 'OSM': os.path.join(root, 'data', 'osm.json'), 'PYTHONPATH': os.path.join(here, 'airfield')}
steps = """orto
intens
yel
whi
outline
surface
polys
trace yel 1.6 4.5 40
trace red 1.6 4.5 60
trace whi 5 13 80
clean yel:3:5 red:1:6 whi:1:9
join
write"""
for step in steps.splitlines():
    name, *rest = step.split()
    print(step, flush=True)
    subprocess.run([sys.executable, os.path.join(here, 'airfield', name + '.py'), *rest], cwd=work, env=env, check=True)
shutil.copy(os.path.join(work, 'airfield.json'), os.path.join(root, 'data', 'airfield.json'))
