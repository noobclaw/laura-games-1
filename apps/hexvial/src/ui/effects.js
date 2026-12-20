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
  function tick(dt,reduced,wide) {
    c.clearRect(0,0,width,height)
    if(reduced) return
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
  return {tick,burst,resize}
}
