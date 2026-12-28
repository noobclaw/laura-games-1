import assert from 'node:assert/strict'
import {mkdirSync,readFileSync,rmSync} from 'node:fs'
import {read,json,zip} from './playgama_common.mjs'
import {withGame,openGame,sha256} from './playgama_browser.mjs'

const dir='dist/playgama-media',report=dir+'/media-report.json',files=[]
mkdirSync(dir,{recursive:true})
rmSync(report,{force:true})

async function capture(page,name,details) {
  const {width,height}=page.viewportSize()
  const file=dir+'/'+name+'-'+width+'x'+height+'.png'
  const data=await page.screenshot({path:file,type:'png'})
  assert.equal(data.toString('hex',0,8),'89504e470d0a1a0a')
  assert.equal(data.readUInt32BE(16),width)
  assert.equal(data.readUInt32BE(20),height)
  files.push({file,width,height,bytes:data.length,sha256:sha256(file),...details})
  await page.close()
}

// Render each composition at its delivery size using only the project's HD art
// and original vector lettering. The square keeps the title and face on axis.
async function covers(browser) {
  const art={}
  for(const key of ['hall','title','vials','brass'])
    art[key]='data:image/png;base64,'+readFileSync('assets/hd/'+key+'.png').toString('base64')
  const logo=read('assets/logo.svg').replace(/<text[\s\S]*?<\/text>/,'').replace(/<path d="M61 145[^>]*>/,'')
  for(const [name,width,height] of [['square',800,800],['landscape',1920,1080],['portrait',1080,1920]]) {
    const page=await browser.newPage({viewport:{width,height}})
    await page.setContent(`<style>
      body{margin:0;overflow:hidden;background:#041815}
      img,section,div{position:absolute}
      img{width:100%;height:100%;object-fit:cover}
      #hall{filter:brightness(.73)}
      #hero{right:0;width:54%;object-position:50% 53%;mask-image:linear-gradient(90deg,transparent,black 23%)}
      #shade{inset:0;background:radial-gradient(ellipse at 24% 36%,#001417ed,transparent 49%),
        linear-gradient(0deg,#0f001c88,transparent 14%)}
      #logo{width:48%;left:3.5%;top:10%;filter:drop-shadow(0 10px 6px #170605) drop-shadow(0 0 28px #fdad403d)}
      #logo svg{width:100%;height:auto}
      #stand{width:39%;left:8%;bottom:3%;height:36%;object-fit:fill}
      .vial{width:11%;aspect-ratio:2/3;bottom:17%;background-size:304% 100%;
        filter:drop-shadow(0 0 32px #ab36ff96) drop-shadow(0 16px 10px #090109)}
      #violet{left:15%;transform:rotate(-10deg)}
      #amber{left:29%;background-position:center;transform:rotate(10deg);
        filter:drop-shadow(0 0 32px #ffaf21ab) drop-shadow(0 16px 10px #090109)}
      @media(max-aspect-ratio:1/1){
        #hero{width:100%;object-position:50% 43%;mask-image:none}
        #logo{width:86%;left:7%;top:4%}
        #shade{background:linear-gradient(#00101bea,transparent 30%,transparent 92%,#100717aa)}
        #stand,.vial{display:none}
      }
      @media(aspect-ratio:1/1){
        #hero{width:71%;right:14.5%;object-position:50% 37%;
          mask-image:linear-gradient(90deg,transparent,black 13% 87%,transparent)}
        #logo{width:59%;left:20.5%;top:4%}
        #shade{background:linear-gradient(#00101bf5,transparent 35%,transparent 88%,#10071799)}
      }
    </style>${read('assets/library.svg')}<img id="hall"><img id="hero"><div id="shade"></div>
      <img id="stand"><div class="vial" id="violet"></div><div class="vial" id="amber"></div>
      <section id="logo">${logo}</section>`)
    await page.evaluate(async art=>{
      for(const [id,key] of [['hall','hall'],['hero','title'],['stand','brass']])
        document.getElementById(id).src=art[key]
      const sheet=Object.assign(new Image(),{src:art.vials})
      await Promise.all([...document.images,sheet].map(img=>img.decode()))
      for(const node of document.querySelectorAll('.vial'))node.style.backgroundImage='url('+sheet.src+')'
    },art)
    const box=await page.locator('#logo').boundingBox()
    if(name==='square') {
      assert(Math.abs(box.x+box.width/2-width/2)<1)
      assert(box.x>=width*.1 && box.y>=height*.04)
    }
    await capture(page,'cover-'+name,{wordmark:'HEXVIAL',box,source:'assets/hd + assets/logo.svg'})
  }
}

async function duel(env,width,height,touch) {
  const g=await openGame(env,width,height,{touch,seed:7})
  const {page,click,wait,profile}=g
  await click('play');await click('skipPact');await click('mixNow')
  await wait('[data-step="2"]')
  await click('item0');await click('use');await click('drink')
  await wait('[data-step="4"]');await click('item0');await click('use');await click('force')
  await wait('[data-do=drink]:enabled');await click('drink')
  await wait('main.game[data-phase=REVEAL_RACK]:not(:has(.stamp))')
  await page.waitForTimeout(200)
  const {act,round,phase}=profile().run
  assert.equal(round,2)
  assert.equal(phase,'REVEAL_RACK')
  assert.equal(await page.locator('.rack .bottle').count(),7)
  await capture(page,touch?'screenshot-mobile':'screenshot-desktop',{source:zip,act,round,phase,touch})
  assert.deepEqual(g.errors,[])
}
await withGame(async env=>{
  await covers(env.browser)
  await Promise.all([duel(env,1920,1080,false),duel(env,1080,1920,true)])
})
json(report,{zip,sha256:sha256(zip),files})
console.log('PASS',files.length,'PNGs',report)
