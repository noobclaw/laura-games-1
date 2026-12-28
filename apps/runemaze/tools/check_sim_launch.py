import sys
from PIL import Image,ImageStat
im=Image.open(sys.argv[1]).convert('RGB').resize((200,400))
lum=ImageStat.Stat(im.convert('L'))
pixels=list(im.get_flattened_data() if hasattr(im,'get_flattened_data') else im.getdata())
gold=sum(r>158 and g>96 and r>b*1.35 and g>b*1.12 for r,g,b in pixels)/len(pixels)
cyan=sum(b>148 and g>131 and g>r*1.38 for r,g,b in pixels)/len(pixels)
if not (22<lum.mean[0]<220 and lum.stddev[0]>28 and gold>.006 and cyan>.006):
    raise SystemExit(f'Invalid launch frame {lum.mean} {lum.stddev} gold={gold} cyan={cyan}')
print(f'Visible launch frame gold={gold:.2%} cyan={cyan:.2%}')
