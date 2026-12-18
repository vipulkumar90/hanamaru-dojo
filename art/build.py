# Chroma-key the green-screen layers and write optimized web assets to public/scene2/ (per mood).
import numpy as np
from PIL import Image
S='art/src/'; O='public/scene2/'
def key(path):
    a=np.asarray(Image.open(path).convert('RGB')).astype(np.int32)
    r,g,b=a[...,0],a[...,1],a[...,2]
    gr=g-np.maximum(r,b)                      # pure key ~255; art px (pink, bark, cloud) are well below 0..30
    solid=gr<30                               # hard pixel-art edges, no semi-transparent halo
    # drop one ring of mixed key/art pixels that still lean green
    pad=np.pad(solid,1,constant_values=False)
    nb=pad[:-2,1:-1]&pad[2:,1:-1]&pad[1:-1,:-2]&pad[1:-1,2:]
    solid&=~(~nb&(gr>-12))
    g2=np.where(gr>0,np.maximum(r,b),g)       # any residual green lean is pulled back
    return Image.fromarray(np.dstack([r,g2,b,np.where(solid,255,0)]).astype(np.uint8),'RGBA')
for mood,sfx in (('night',''),('dusk','-dusk')):
    bg=S+('bgclean.png' if mood=='night' else 'bgclean-dusk.png')
    Image.open(bg).convert('RGB').save(O+f'bg-{mood}.webp',quality=92,method=6)
    t=key(S+f'tree{sfx}.png'); c=key(S+f'clouds{sfx}.png')
    t.save(O+f'tree-{mood}.webp',quality=92,method=6); c.save(O+f'clouds-{mood}.webp',quality=92,method=6)
    Image.open(S+f'watermask{sfx}.png').convert('L').point(lambda v:255 if v>128 else 0).save(O+f'water-{mood}.png',optimize=True)
    still=Image.open(bg).convert('RGBA'); still.alpha_composite(c); still.alpha_composite(t)
    still.convert('RGB').resize((1280,720),Image.LANCZOS).save(O+f'still-{mood}.webp',quality=85,method=6)
print('ok')
