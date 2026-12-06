"""為大型 PNG 產生 WebP 衍生檔（保留原 PNG）。用法: python3 -I tools/make_webp.py"""
import glob, os
from PIL import Image
n=0
for f in glob.glob('assets/**/*.png', recursive=True):
    if '/reference/' in f: continue
    im=Image.open(f)
    big = im.size[0]*im.size[1] > 150_000
    if not big or "/minigames/cave/" in f: continue
    out=f[:-4]+'.webp'
    if im.mode=='RGBA':
        im.save(out,'WEBP',quality=90,alpha_quality=100,method=4)
    else:
        im.convert('RGB').save(out,'WEBP',quality=88,method=4)
    n+=1
print('webp generated:',n)
