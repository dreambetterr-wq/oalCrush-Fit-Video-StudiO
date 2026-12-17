"""Data for the push-up iris-wipe test (src/reels/pushup-types/data.json).

  python3 -I scripts/dev/pushup-types-data.py <track.npz> <elbowR.json> <elbowL.json>

anatomy: the skill's push-up clip (24 fps, 241 frames, 1244x1660): elbow angle per frame and label anchors in clip px
         (the elbow's centre of rotation; a point on the triceps belly and one far out along the upper arm, both carried
         by the upper arm's tracked similarity HUM). coach: pushup.anim.json measured on the rig at 30 fps.
"""
import json
import sys

import numpy as np

track, er, el = sys.argv[1:4]
d = np.load(track)
H = d["HUM"]
tri = [(H[i] @ np.array([1000.0, 735.0, 1.0]))[:2].round(1).tolist() for i in range(len(H))]
arm = [(H[i] @ np.array([1400.0, 835.0, 1.0]))[:2].round(1).tolist() for i in range(len(H))]
R, L = json.load(open(er)), json.load(open(el))
out = {
    "anatomy": {"fps": 24, "n": int(len(d["elbow"])), "w": 1244, "h": 1660, "angle": d["elbow"].round(2).tolist(),
                "centre": d["centre"].round(1).tolist(), "triceps": tri, "upperArmOut": arm},
    "coach": {"fps": R["fps"], "duration": R["duration"], "angle": R["angle"], "elbow": R["elbow"], "wrist": R["wrist"],
              "shoulderR": R["shoulder"], "shoulderL": L["shoulder"]},
}
json.dump(out, open("src/reels/pushup-types/data.json", "w"), separators=(",", ":"))
print("ok", len(tri))
