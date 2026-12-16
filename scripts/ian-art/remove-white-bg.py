# Removes the solid white background from a design-team PNG (used once, for Edge Ranger; see
# inspiration/design-team-2026-12-16/edits/README.md). Works on PAM files, so convert around it:
#   cwebp -quiet -lossless "<orig>.png" -o src.webp && dwebp -quiet -pam src.webp -o src.pam
#   python3 -I scripts/ian-art/remove-white-bg.py src.pam out.pam preview.pam
#   cwebp -quiet -lossless -exact out.pam -o out.webp && sips -s format png out.webp --out "edits/<orig>.png"
# preview.pam is the result over the app's dark navy, for checking by eye.
import sys
from collections import deque
src, out, comp = sys.argv[1], sys.argv[2], sys.argv[3]
d = open(src, 'rb').read()
i = d.index(b'ENDHDR\n') + 7
hdr = d[:i].decode()
w = int(hdr.split('WIDTH ')[1].split()[0]); h = int(hdr.split('HEIGHT ')[1].split()[0])
px = bytearray(d[i:])
N = w * h
mn = bytearray(N)
for k in range(N):
    j = k * 4
    mn[k] = min(px[j], px[j+1], px[j+2])
HARD, SOFT = 238, 170          # >=HARD is background; SOFT..HARD is an anti-aliased edge
bg = bytearray(N)
q = deque()
for x in range(w):
    for y in (0, h-1):
        k = y*w+x
        if mn[k] >= HARD and not bg[k]: bg[k] = 1; q.append(k)
for y in range(h):
    for x in (0, w-1):
        k = y*w+x
        if mn[k] >= HARD and not bg[k]: bg[k] = 1; q.append(k)
while q:
    k = q.popleft(); x = k % w; y = k // w
    for nk in ((k-1) if x else -1, (k+1) if x < w-1 else -1, (k-w) if y else -1, (k+w) if y < h-1 else -1):
        if nk >= 0 and not bg[nk] and mn[nk] >= HARD:
            bg[nk] = 1; q.append(nk)
# enclosed pockets of background: connected areas of exactly pure white (255,255,255) that are either
# large (the gap between the legs) or the size and shape of a "0" glyph's hole (~8x13 px).
# Ian's fur is off-white with only tiny pure specks (< 100 px), which this leaves alone.
seen = bytearray(N)
def pure(k):
    j=k*4; return px[j]==255 and px[j+1]==255 and px[j+2]==255
for s0 in range(N):
    if bg[s0] or seen[s0] or not pure(s0): continue
    members=[s0]; seen[s0]=1; q=deque([s0]); x0=y0=10**9; x1=y1=-1
    while q:
        k=q.popleft(); x=k%w; y=k//w
        x0=min(x0,x);x1=max(x1,x);y0=min(y0,y);y1=max(y1,y)
        for nk in ((k-1) if x else -1,(k+1) if x<w-1 else -1,(k-w) if y else -1,(k+w) if y<h-1 else -1):
            if nk>=0 and not bg[nk] and not seen[nk] and pure(nk):
                seen[nk]=1; q.append(nk); members.append(nk)
    n=len(members)
    if n >= 5000 or (n >= 100 and x1-x0 <= 10 and y1-y0 <= 16):
        for k in members: bg[k]=1
# edge band: non-background light pixels touching background (up to 2 px deep)
edge = bytearray(N)
for k in range(N):
    if bg[k]:
        px[k*4+3] = 0
        x = k % w; y = k // w
        for dy in (-2,-1,0,1,2):
            yy = y+dy
            if 0 <= yy < h:
                for dx in (-2,-1,0,1,2):
                    xx = x+dx
                    if 0 <= xx < w:
                        nk = yy*w+xx
                        if not bg[nk] and mn[nk] >= SOFT: edge[nk] = 1
for k in range(N):
    if edge[k]:
        j = k*4
        a = (255 - mn[k]) / (255 - SOFT)
        a = max(0.0, min(1.0, a))
        if a <= 0.02:
            px[j+3] = 0; continue
        for c in range(3):
            v = (px[j+c] - (1-a)*255) / a
            px[j+c] = int(max(0, min(255, round(v))))
        px[j+3] = int(round(a*255))
open(out, 'wb').write(d[:i] + bytes(px))
# preview: composite over the app's dark navy
bgc = (16, 24, 48)
cp = bytearray(N*4)
for k in range(N):
    j = k*4; a = px[j+3]/255
    for c in range(3): cp[j+c] = int(px[j+c]*a + bgc[c]*(1-a))
    cp[j+3] = 255
open(comp, 'wb').write(d[:i] + bytes(cp))
print('bg px', sum(bg), 'edge px', sum(edge))
