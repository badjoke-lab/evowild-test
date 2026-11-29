"""Synthetic safety checks for the v5.2 isolated voxel-cleanup prototype."""
import importlib.util
from pathlib import Path

import numpy as np

src = Path(__file__).with_name("cleanup.py")
spec = importlib.util.spec_from_file_location("cleanup", src)
mod = importlib.util.module_from_spec(spec)
spec.loader.exec_module(mod)

# Full-size fixture exercises actual S volume coordinates and mandatory locks.
a = np.zeros((128, 60, 283), dtype=np.uint8)
a[58:72, 21:39, 110:135] = 8
a[65, 29, 119] = 0       # Enclosed single-voxel hole inside chest
a[58, 21, 135] = 8       # Weakly supported boundary pixel
a[20, 29, 65] = 12      # Paired-crest-like pixel: strictly protected
a[112, 29, 220] = 3     # Hoof-like pixel: strictly protected

candidate, stats = mod.clean(a)
assert candidate[65, 29, 119] != 0, stats
assert candidate[20, 29, 65] == 12, stats
assert candidate[112, 29, 220] == 3, stats
assert np.array_equal(candidate[~np.broadcast_to(mod.EDIT, a.shape)],
                      a[~np.broadcast_to(mod.EDIT, a.shape)]), stats
assert candidate.shape == a.shape
assert set(np.unique(candidate)).issubset(set(np.unique(a)))
print("PASS: isolated body edit, protected appendages, palette, volume shape", stats)
