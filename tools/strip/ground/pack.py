# Step 5: one byte per square metre, box after box and row after row, squeezed into data/strip-ground.bin for tools/cover.mjs.
import os
import zlib

import numpy as np

from common import ROOT, STRIP

data = b''.join(np.load(f'class{i + 1}.npy').tobytes() for i in range(len(STRIP)))
assert len(data) == sum(w * h for _, _, w, h in STRIP)
squeezed = zlib.compress(data, 9)
open(os.path.join(ROOT, 'data', 'strip-ground.bin'), 'wb').write(squeezed)
print(len(data), 'square metres in', len(squeezed), 'bytes')
