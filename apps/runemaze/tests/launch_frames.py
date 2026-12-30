"""Exercise the native screenshot gate with a real title and synthetic bad frames."""
from pathlib import Path
import sys
from PIL import Image,ImageDraw
root=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(root/'tools'))
from check_sim_launch import validate

title=Image.open(root/'qa/title.png').convert('RGB')
print(validate(title))
assert title.size==(390,844)
print(validate(Image.open(root/'qa/continue.png').convert('RGB')))
popup=title.copy()
ImageDraw.Draw(popup).rounded_rectangle((44,320,346,538),18,fill='#ededee')
for bad in [popup,*(Image.new('RGB',title.size,c) for c in ['white','black','gray','skyblue'])]:
    try: validate(bad)
    except ValueError: continue
    raise AssertionError('Accepted invalid simulator frame')
print('PASS title accepted, popup and four blank frames rejected')
