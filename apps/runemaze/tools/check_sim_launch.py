import sys
from PIL import Image,ImageStat

def validate(im):
    im=im.convert('RGB').resize((200,400))
    lum=ImageStat.Stat(im.convert('L'))
    def fraction(region,predicate):
        part=im.crop(region)
        pixels=list(part.get_flattened_data() if hasattr(part,'get_flattened_data') else part.getdata())
        return sum(predicate(*pixel) for pixel in pixels)/len(pixels)
    gold=fraction((0,0,200,125),lambda r,g,b:r>158 and g>96 and r>b*1.35 and g>b*1.12)
    sky=fraction((0,0,200,400),lambda r,g,b:b>148 and g>131 and g>r*1.38)
    emerald=fraction((10,130,190,275),lambda r,g,b:g>88 and g>r*1.15 and g>b*1.15)
    blank=fraction((32,145,168,255),lambda r,g,b:max(r,g,b)-min(r,g,b)<14)
    contrast=ImageStat.Stat(im.crop((32,145,168,255)).convert('L')).stddev[0]
    summary=f'gold={gold:.2%} sky={sky:.2%} emerald={emerald:.2%} neutral={blank:.2%} contrast={contrast:.1f}'
    if not (22<lum.mean[0]<220 and lum.stddev[0]>28 and gold>.006 and sky>.006
            and emerald>.025 and blank<.32 and contrast>26):
        raise ValueError('Invalid launch frame '+summary)
    return summary

if __name__=='__main__':
    print('Visible 3D launch frame',validate(Image.open(sys.argv[1])))
