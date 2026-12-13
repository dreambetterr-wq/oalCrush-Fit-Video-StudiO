"""Named poses for the 3D coach."""

POSES = {
    'stand': dict(face=dict(smile=0.6)),
    'curl_top': dict(
        armL=dict(flex=0.12, abd=0.08, elbow=2.05, pron=0.0), gripL='fist', act=1.0,
        armR=dict(flex=0.02, abd=0.12, elbow=0.15, pron=0.9),
        lean=-0.03, head_pitch=-0.04, head_yaw=0.12,
        face=dict(smile=0.15, effort=0.7, brow=-0.2, look=(0.25, -0.05)),
    ),
    'curl_mid': dict(
        armL=dict(flex=0.06, abd=0.08, elbow=1.25, pron=0.0), gripL='fist', act=0.8,
        face=dict(smile=0.3, effort=0.4),
    ),
    'sleep': dict(face=dict(smile=0.1, blink=1.0)),
    'smile': dict(face=dict(smile=1.0, brow=0.4)),
}
