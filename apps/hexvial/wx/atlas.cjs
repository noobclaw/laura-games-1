const fs=require('node:fs')
const read=f=>fs.readFileSync(f,'utf8')
async function atlas(page,out){
  let defs=['library','items'].map(n=>read('assets/'+n+'.svg').split('<defs>')[1].split('</defs>')[0]).join('')
  const crests=read('src/main.js').split('const crests=[')[1].split(']')[0].match(/M[^']+/g)
  crests.forEach((d,i)=>{defs+='<symbol id="crest'+i+'" viewBox="0 0 48 48"><path fill-rule="evenodd" fill="url(#label)" d="'+d+'"/></symbol>'})
  const map={}
  let i=0, body=''
  const ids=Array.from(defs.matchAll(/<symbol id="(\w+)"/g),m=>m[1]).concat('heartGreen')
  for(const id of ids){
    const x=(i%8)*128,y=Math.floor(i/8)*128
    map[id]=[x,y,128,128]
    const green=id==='heartGreen'
    const color=id==='hex'?'#edbaff':'#ffe17a'
    body+='<use x="'+x+'" y="'+y+'" width="128" height="128" color="'+color+'" '+(green?'filter="url(#green)" ':'')+'href="#'+(green?'heart':id)+'"/>'
    i++
  }
  let y=Math.ceil(i/8)*128
  for(const id of ['title0','gameplay0','gameplay1','victory0','victory1']){
    const svg=read('assets/'+id+'.svg')
    const [w,h]=svg.match(/width="(\d+)" height="(\d+)"/).slice(1).map(n=>2*n)
    map[id]=[0,y,w,h]
    body+='<svg y="'+y+'" width="'+w+'" height="'+h+'" viewBox="0 0 '+w/2+' '+h/2+'">'+svg.slice(svg.indexOf('>')+1)
    y+=h
  }
  await page.setViewportSize({width:1024,height:y})
  await page.setContent('<body style="margin:0"><svg width="1024" height="'+y+'"><defs>'+defs+
    '<filter id="green"><feColorMatrix type="hueRotate" values="158"/></filter></defs>'+body+'</svg>')
  await page.screenshot({omitBackground:true,path:out+'/icons.png'})
  const sharp=require('./toolchain.cjs').dependency('sharp')
  for (const file of fs.readdirSync(out).filter(f=>['icons.png','brass.png','vials.png'].includes(f))) {
    const p=out+'/'+file
    const data=await sharp(p).png({palette:true,colours:256,effort:7,dither:0.65}).toBuffer()
    fs.writeFileSync(p,data)
  }
  fs.writeFileSync(out+'/icons.json',JSON.stringify(map))
}
require('./toolchain.cjs').browser().then(async b=>{
  try{await atlas(await b.newPage(),process.argv[2])}finally{await b.close()}
}).catch(e=>{console.error(e);process.exitCode=1})
