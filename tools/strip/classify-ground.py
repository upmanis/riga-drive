"""Works out data/strip-ground.bin: what the ground of the strip to the airport is, one number for every square metre of the boxes of tools/places.mjs but the first.

0 nothing said (the airfield, which has data/airfield.json), 1 grass and other green, 2 yard of asphalt or concrete, 3 narrow paved ground such as pavements,
4 bare soil or gravel, 5 yard of gravel or sand, 6 ground under trees that stand close.

Sources: orthophoto of Latvia, 6th cycle, 25 cm, in infrared and in colour (LĢIA, CC BY 4.0), laser scan of 2016 (LĢIA, CC BY 4.0), OpenStreetMap contributors (ODbL 1.0).
Only these classes are kept, never the picture. Plants are told from everything else by infrared and red light, gravel from asphalt by the strength of the echo of the
laser and by colour. Under trees and roofs nothing can be seen: there the ground is what lies around it, in doubt green. The picture is a few years older than the map:
parking places of the map are asphalt whatever the picture shows, and round large halls that are not in the picture 12 m of asphalt are a guess.

Usage: LIDAR=folder of .las files python tools/strip/classify-ground.py WORK
WORK/cir and WORK/rgb must hold the sheets 4222-25_2, 4222-25_4, 4222-35_2, 4311-21_3, 4311-21_4, 4311-22_3 and 4311-31_1 as .tif and .tfw, from
https://s3.storage.pub.lvdc.gov.lv/lgia-opendata/ortofoto_cir_v6/ and .../ortofoto_rgb_v6/ (4.4 GB). Needs numpy, scipy, pillow, pyproj, laspy and node, 3 GB of memory
and ten minutes. The steps are in tools/strip/ground/.
"""
import os
import subprocess
import sys

here = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'ground')
work = sys.argv[1]
env = {**os.environ, 'PYTHONPATH': here, 'PYTHONDONTWRITEBYTECODE': '1'}
for step in ['pictures.py', 'laser.py', 'map.mjs', 'classify.py', 'pack.py']:
    print(step, flush=True)
    tool = ['node', os.path.join(here, step), 'map.json'] if step.endswith('.mjs') else [sys.executable, os.path.join(here, step)]
    subprocess.run(tool, cwd=work, env=env, check=True)
