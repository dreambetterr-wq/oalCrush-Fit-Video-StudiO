"""Extract the elbow angle over time from a curl reference video with MediaPipe Pose.

  /opt/mpenv/bin/python scripts/extract-curl-angle.py refs/youssef/IMG_4777.mov out.json --model /opt/mpmodels/pose_landmarker_heavy.task

Output: {fps, duration, side, frames: [{t, angle, vis}]} with angle in degrees
(180 = arm straight, smaller = more flexed), measured in the image plane.
"""
import json
import sys

import cv2
import mediapipe as mp
import numpy as np
from mediapipe.tasks.python import BaseOptions
from mediapipe.tasks.python import vision

src, out = sys.argv[1], sys.argv[2]
model = sys.argv[sys.argv.index('--model') + 1] if '--model' in sys.argv else '/opt/mpmodels/pose_landmarker_heavy.task'

opts = vision.PoseLandmarkerOptions(
    base_options=BaseOptions(model_asset_path=model),
    running_mode=vision.RunningMode.VIDEO,
    num_poses=1,
    min_pose_detection_confidence=0.3,
    min_pose_presence_confidence=0.3,
    min_tracking_confidence=0.3,
)
cap = cv2.VideoCapture(src)
fps = cap.get(cv2.CAP_PROP_FPS)
W = cap.get(cv2.CAP_PROP_FRAME_WIDTH)
H = cap.get(cv2.CAP_PROP_FRAME_HEIGHT)
rows = []
ARMS = {'left': (11, 13, 15), 'right': (12, 14, 16)}
with vision.PoseLandmarker.create_from_options(opts) as lm:
    i = 0
    while True:
        ok, frame = cap.read()
        if not ok:
            break
        t = i / fps
        img = mp.Image(image_format=mp.ImageFormat.SRGB, data=cv2.cvtColor(frame, cv2.COLOR_BGR2RGB))
        res = lm.detect_for_video(img, int(t * 1000))
        row = {'t': round(t, 4)}
        if res.pose_landmarks:
            L = res.pose_landmarks[0]
            for side, (s, e, w) in ARMS.items():
                P = [np.array([L[k].x * W, L[k].y * H]) for k in (s, e, w)]
                v1, v2 = P[0] - P[1], P[2] - P[1]
                ang = np.degrees(np.arccos(np.clip(v1 @ v2 / (np.linalg.norm(v1) * np.linalg.norm(v2) + 1e-9), -1, 1)))
                vis = min(L[k].visibility for k in (s, e, w))
                row[side] = {'angle': round(float(ang), 2), 'vis': round(float(vis), 3),
                             'pts': [[round(float(c), 1) for c in p] for p in P]}
        rows.append(row)
        i += 1
cap.release()

det = [r for r in rows if 'left' in r]
side = max(ARMS, key=lambda s: np.mean([r[s]['vis'] for r in det]) if det else 0)
frames = [{'t': r['t'], 'angle': r[side]['angle'] if side in r else None, 'vis': r[side]['vis'] if side in r else 0,
           'pts': r[side]['pts'] if side in r else None} for r in rows]
json.dump({'src': src.split('/')[-1], 'fps': fps, 'width': W, 'height': H, 'duration': len(rows) / fps,
           'side': side, 'detected': len(det), 'frames': frames}, open(out, 'w'))
print(f'{len(rows)} frames, detected {len(det)}, arm={side}, mean vis={np.mean([f["vis"] for f in frames]):.2f}')
