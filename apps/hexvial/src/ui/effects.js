export function effects(canvas) {
  const c=canvas.getContext('2d')
  const glow=document.createElement('canvas')
  glow.width=glow.height=64
  const ctx=glow.getContext('2d')
  const gradient=ctx.createRadialGradient(32,32,0,32,32,32)
  gradient.addColorStop(0,'#ffb548')
  gradient.addColorStop(1,'rgba(250,125,24,0)')
  ctx.fillStyle=gradient
  ctx.fillRect(0,0,64,64)
  let width,height,cursor=0,clock=0
  const points=Array.from({length:120},()=>({life:0}))
  // Impacts are serialized, so a single reusable wave covers every target.
  const wave={life:0}
  function ring(x,y,hex,heavy) {
    wave.x=x
    wave.y=y
    wave.hex=hex
    wave.heavy=heavy
    wave.life=1
  }
  function ripple(dt) {
    const x=width*wave.x,y=height*wave.y
    const radius=Math.min(width,height)*(wave.heavy?.47:.34)*(1-wave.life*wave.life)+12
    c.save()
    c.translate(x,y)
    c.rotate((1-wave.life)*.45)
    c.globalCompositeOperation='lighter'
    c.strokeStyle=wave.hex?'#b84dff':'#ffad38'
    c.globalAlpha=.36*wave.life
    c.lineWidth=wave.heavy?17:10
    c.beginPath()
    c.arc(0,0,radius,0,Math.PI*2)
    c.stroke()
    c.globalAlpha=wave.life
    c.strokeStyle=wave.hex?'#ff557c':'#ffed94'
    c.lineWidth=wave.heavy?4:2
    c.stroke()
    c.strokeStyle=wave.hex?'#ebbeff':'#fff6bd'
    c.beginPath()
    for(let i=0;i<12;i++) {
      c.moveTo(0,radius*.84)
      c.lineTo(0,radius*(i%3?1.04:1.18))
      c.rotate(Math.PI/6)
    }
    c.stroke()
    c.restore()
    wave.life-=dt/(wave.heavy?.55:.42)
  }
  function resize() {
    width=canvas.width=innerWidth
    height=canvas.height=innerHeight
  }
  function burst(x,y,n,hex) {
    for(let i=0;i<n;i++) {
      const p=points[cursor++%points.length]
      const a=Math.random()*6.28,v=60+Math.random()*240
      Object.assign(p,{life:.35+Math.random()*.45,x:x*width,y:y*height,vx:v*Math.sin(a),vy:v*Math.cos(a)-80,
        smoke:hex && i%4===0,color:hex?(i%2?'#cf80ff':'#ff6088'):'#ffe47e'})
    }
  }
  function tick(dt,reduced,wide,locked) {
    c.clearRect(0,0,width,height)
    if(reduced) {wave.life=0;return}
    clock+=dt
    for(let i=0;i<35;i++){
      const x=width*((i*0.619)%1)+9*Math.sin(i+clock)
      const y=height-((i*149+clock*(9+i%7))%height)
      c.fillStyle=i%4?'#ffd770':'#6fffe6'
      c.globalAlpha=.4+.35*Math.sin(clock*1.6+i)
      c.fillRect(x,y,i%2+1,i%2+1)
    }
    for(const x of [.07,.94]) {
      const y=height*(wide?.11:.17),r=width*.10*(1+.08*Math.sin(clock*10+x))
      c.globalAlpha=.20+.09*Math.sin(clock*14+x*20)
      c.drawImage(glow,x*width-r,y-r,r*2,r*2)
    }
    if(locked) for(let i=0;i<28;i++) {
      const x=width*(i%2?.94:.06)+28*Math.sin(i*2+clock)
      const y=height-(i*91+clock*(46+i))%height
      c.globalAlpha=.55+.4*Math.sin(i+clock*3)
      c.fillStyle=i%3?'#ff4625':'#ffbc69'
      c.fillRect(x,y,2,4)
    }
    if(wave.life>0) ripple(dt)
    for(const p of points) if(p.life>0) {
      p.life-=dt
      p.x+=p.vx*dt
      p.y+=p.vy*dt
      p.vy+=320*dt
      c.globalAlpha=Math.min(1,Math.max(0,p.life*(p.smoke?.55:1.6)))
      c.fillStyle=p.color
      if(p.smoke) {
        c.beginPath()
        c.arc(p.x,p.y,26-p.life*16,0,Math.PI*2)
        c.fill()
      } else {
        c.fillRect(p.x-4,p.y,9,2)
        c.fillRect(p.x,p.y-4,2,9)
      }
    }
    c.globalAlpha=1
  }
  return {tick,burst,ring,resize}
}
