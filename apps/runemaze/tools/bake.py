"""Supersample the WebGL forge into transparent production sprites."""
import base64,io
from pathlib import Path
from PIL import Image
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
out=root/'assets/sprites'
out.mkdir(exist_ok=True)
with sync_playwright() as p:
    browser=p.chromium.launch(channel='chrome',args=['--enable-unsafe-swiftshader'])
    for name in 'core portal pedestal spark solar frost blight arc prism blade beacon railgun caldera tempest cauldron grunt sprinter shield splitter mender swarm juggernaut titan hydra colossus'.split():
        page=browser.new_page()
        page.add_script_tag(path=str(root/'tools/forge.js'))
        url=page.evaluate('(id)=>render(id,480).toDataURL()',name)
        im=Image.open(io.BytesIO(base64.b64decode(url.split(',')[1])))
        if not im.getbbox(): raise ValueError(name)
        im.resize((192,192),Image.Resampling.LANCZOS).save(out/(name+'.png'))
        print(name,im.getbbox(),flush=True)
        page.close()
    browser.close()
