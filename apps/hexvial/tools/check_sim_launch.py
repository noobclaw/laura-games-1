"""Reject solid dark launch views, white screens and small status-bar-only images."""
import sys
from PIL import Image,ImageStat

def check(path):
    with Image.open(path) as source:
        w,h=source.size
        assert w>=320 and h>=600 and h>w,'Expected an iPhone portrait screenshot'
        image=source.convert('RGB').crop((w//12,h//7,w*11//12,h*9//10)).resize((128,200))
        pixels=[image.getpixel((x,y)) for y in range(image.height) for x in range(image.width)]
        sigma=ImageStat.Stat(image.convert('L')).stddev[0]
        bright=sum(min(p)>238 for p in pixels)/len(pixels)
        warm=sum(r>140 and r>1.3*b and g>70 for r,g,b in pixels)/len(pixels)
        assert sigma>22 and bright<.65 and warm>.018, (sigma,bright,warm)
        print('PASS nonblank',path,w,h,'luma deviation %.2f, warm %.1f%%'%(sigma,warm*100))

if __name__=='__main__':check(sys.argv[1])
