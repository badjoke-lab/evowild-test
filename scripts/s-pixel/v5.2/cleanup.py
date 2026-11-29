"""Conservative voxel cleanup candidate for S-type v5.2.

This is a NON-ADOPTED, geometry-and-palette experiment. Source is v5.1's
indexed 128-layer voxel volume, NOT a GLB or conventional 3D mesh.

Operate only on torso/shoulder/pelvis. Crest, tail, legs and hoof contacts
are outside the edit mask. First run --stage idle and inspect real renders;
do not expand to all poses unless the reference comparison is better.
"""
import argparse
import copy
import gzip
import hashlib
import json
from pathlib import Path

import numpy as np
from scipy import ndimage as ndi

ROOT = Path(__file__).resolve().parents[3]
LAB = ROOT / "public/s-pixel-lab"
SOURCE = LAB / "v5.1/assets/voxels"
DEST = LAB / "v5.2/assets/voxels"
EVIDENCE = LAB / "v5.2/evidence"
CANON = ROOT / "art/s-creature/references/00_s_type_modeling_image_v1.png"
CANON_SHA = "93befcfdbe8863abd3140ec6b92d9f06ca2dcbf70bb551334eb063831b9831f6"
SOURCE_INDEX_SHA = "717ed8e49729a6d4fddd49317b57ae91de61e2e5cfd6d3081a2b49bfe5034e59"

# Original indexing is [y,z,x], and x runs from nose to tail.
ys = 502 - (np.arange(128, dtype=np.float32) + .5) * 3.625
xs = -35 + (np.arange(283, dtype=np.float32) + .5) * 3.0
# Two narrow bands on the trunk: shoulder/rib and proximal pelvis.
EDIT = (
    ((xs[None,None,:] >= 260) & (xs[None,None,:] <= 435)
     & (ys[:,None,None] >= 230) & (ys[:,None,None] <= 308))
    | ((xs[None,None,:] >= 474) & (xs[None,None,:] <= 564)
       & (ys[:,None,None] >= 222) & (ys[:,None,None] <= 296))
)
NEIGHBORS = np.ones((3, 3, 3), dtype=np.uint8)
PALE = (7, 8, 9, 10)


def digest(data):
    return hashlib.sha256(data).hexdigest()


def clean(src):
    solid = src != 0
    # No broad blur, silhouette shrink, global voxelization, or mesh remeshing.
    # Eliminate only unambiguously isolated single-cell protrusions; fill only
    # nearly enclosed one-cell holes. Limit all edits to the two anatomy bands.
    count = ndi.convolve(solid.astype(np.uint8), NEIGHBORS, mode="constant", cval=0)
    remove = solid & EDIT & (count <= 5)
    add = ~solid & EDIT & (count >= 24)
    dst = src.copy()
    dst[remove] = 0
    if np.any(add):
        nearest = ndi.distance_transform_edt(~solid, return_distances=False,
                                             return_indices=True)
        copied = src[tuple(nearest)]
        dst[add] = copied[add]

    # Strong-consensus palette cleanup on exterior pale planes only. Protect
    # dark anatomy seams, bright Cue Band, crest, tail, limbs and contact cells.
    filled = dst != 0
    skin = filled & ~ndi.binary_erosion(filled, structure=ndi.generate_binary_structure(3, 1))
    supports = np.stack([
        ndi.convolve(((dst == ink) & skin).astype(np.uint8),
                     NEIGHBORS, mode="constant", cval=0)
        for ink in PALE
    ], axis=0)
    best_idx = np.argmax(supports, axis=0)
    best_count = np.max(supports, axis=0)
    own_count = np.zeros(dst.shape, dtype=np.uint8)
    for i, ink in enumerate(PALE):
        own_count[dst == ink] = supports[i][dst == ink]
    pale = np.isin(dst, PALE)
    repaint = EDIT & skin & pale & (own_count <= 2) & (best_count >= 7)
    replacements = np.array(PALE, dtype=np.uint8)[best_idx]
    repaint &= replacements != dst
    dst[repaint] = replacements[repaint]

    # This pass cannot remove/add a cell outside the permitted torso bands.
    assert np.array_equal(dst[~np.broadcast_to(EDIT, dst.shape)],
                          src[~np.broadcast_to(EDIT, src.shape)])
    # Preserve floor and lower-leg cell occupancy exactly.
    floor_mask = ys < 195
    assert np.array_equal((dst != 0)[floor_mask, :, :],
                          (src != 0)[floor_mask, :, :])
    n_before = int(solid.sum())
    geom = int(remove.sum() + add.sum())
    if geom > max(250, n_before * .015):
        raise ValueError(f"Geometry change too large: {geom} / {n_before}")
    return dst, {"removed": int(remove.sum()), "added": int(add.sum()),
                 "paleRepainted": int(repaint.sum()), "sourceOccupied": n_before,
                 "candidateOccupied": int(np.count_nonzero(dst))}


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--stage", choices=("idle", "all"), required=True)
    args = parser.parse_args()
    assert digest(CANON.read_bytes()) == CANON_SHA
    assert digest((SOURCE / "index.json").read_bytes()) == SOURCE_INDEX_SHA
    meta = json.loads((SOURCE / "index.json").read_text())
    assert meta["shape"] == [128, 60, 283]
    out = copy.deepcopy(meta)
    out["revision"] = "v5.2-conservative-torso-cleanup-candidate"
    out["parentSource"] = "v5.1/assets/voxels"
    out["parentIndexSHA256"] = SOURCE_INDEX_SHA
    out["shapeInput"] = "saved v5.1 indexed voxels only; no GLB or mesh"
    out["poses"] = []
    rows = []
    for pose in meta["poses"][:1 if args.stage == "idle" else 25]:
        raw = gzip.decompress((SOURCE / pose["file"]).read_bytes())
        assert digest(raw) == pose["sha256"]
        src = np.frombuffer(raw, dtype=np.uint8).reshape(meta["shape"])
        dst, stats = clean(src)
        result = dst.tobytes()
        out["poses"].append({**pose, "parentSHA256": pose["sha256"],
                             "sha256": digest(result),
                             "occupied": int(np.count_nonzero(dst))})
        rows.append({"pose": pose["name"], **stats})
        DEST.mkdir(parents=True, exist_ok=True)
        (DEST / pose["file"]).write_bytes(gzip.compress(result, mtime=0))
        print(pose["name"], stats, flush=True)
    EVIDENCE.mkdir(parents=True, exist_ok=True)
    (DEST / "index.json").write_text(json.dumps(out, indent=2) + "\n")
    (EVIDENCE / "cleanup-report.json").write_text(json.dumps(rows, indent=2) + "\n")


if __name__ == "__main__":
    main()
