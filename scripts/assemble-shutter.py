"""Swap motion-blur windows into a render, frame by frame, and encode the master.

usage: assemble-shutter.py base.mp4 out.mp4 a:b=window.mp4 [...]
Each window holds 9 shutter samples for every frame a..b of the base; their mean is the blurred frame.
"""
import subprocess
import sys
import numpy as np
W, H = 1080, 1920
N = W * H * 3
base, out, wins = sys.argv[1], sys.argv[2], {}
for w in sys.argv[3:]:
    r, f = w.split('='); a, b = map(int, r.split(':')); wins[a] = (b, f)
dec = lambda f: subprocess.Popen(['ffmpeg', '-v', 'error', '-i', f, '-an', '-sws_flags', 'bicubic+accurate_rnd+full_chroma_int+full_chroma_inp', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], stdout=subprocess.PIPE, bufsize=N)
enc = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{W}x{H}', '-r', '30', '-i', '-',
    '-vf', 'scale=out_color_matrix=bt709:out_range=tv:flags=bicubic+accurate_rnd+full_chroma_int+full_chroma_inp,format=yuv420p', '-c:v', 'libx264', '-preset', 'medium', '-b:v', '14M', '-minrate', '14M', '-maxrate', '14M', '-bufsize', '28M',
    '-x264-params', 'nal-hrd=cbr', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv', out], stdin=subprocess.PIPE)
src, cur, end, n, blurred = dec(base), None, -1, 0, 0
while len(frame := src.stdout.read(N)) == N:
    if n in wins:
        end, cur = wins[n][0], dec(wins[n][1])
    if n <= end:
        s = np.zeros(N, np.uint16)
        for _ in range(9):
            x = cur.stdout.read(N); assert len(x) == N, f'window ends early at frame {n}'
            s += np.frombuffer(x, np.uint8)
        frame = ((s + 4) // 9).astype(np.uint8).tobytes(); blurred += 1
        if n == end:
            assert not cur.stdout.read(1), f'window longer than expected at {n}'
    enc.stdin.write(frame); n += 1
enc.stdin.close(); assert enc.wait() == 0
print(n, 'frames,', blurred, 'with motion blur')
