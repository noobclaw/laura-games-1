export function shareCard(t,actLabel,s,streak) {
  const card=document.createElement('canvas')
  card.width=1080
  card.height=1350
  const g=card.getContext('2d')
  g.fillStyle='#0A1614'
  g.fillRect(0,0,1080,1350)
  const art=document.getElementById('trophy')
  if(art && art.complete && art.naturalWidth>0) g.drawImage(art,0,0,art.naturalWidth,art.naturalHeight*.49,0,0,1080,1145)
  const fade=g.createLinearGradient(0,640,0,1150)
  fade.addColorStop(0,'rgba(10,22,20,0)')
  fade.addColorStop(1,'#0A1614')
  g.fillStyle=fade
  g.fillRect(0,640,1080,515)
  g.strokeStyle='#D8A84E'
  g.lineWidth=5
  g.strokeRect(25,25,1030,1300)
  g.textAlign='center'
  function line(txt,y,size,color='#F7D783') {
    g.fillStyle=color
    g.font='bold '+size+'px Georgia, serif'
    g.fillText(txt,540,y,950)
  }
  line('HexVial',810,145)
  line('✦  A L C H E M I S T   D U E L  ✦',884,44)
  line(s.act?actLabel(s.act)+'   ·   '+t('win'):t('best')+' · '+streak,1045,83,'#FBF3E4')
  line(s.turns+' '+t('turns')+'   ✧   '+streak+' '+t('streak'),1170,58)
  line('☾    ✧    ☼',1270,52)
  return card
}
export async function distribute(canvas,native) {
  if(window.HexVialAndroid) return window.HexVialAndroid.share(canvas.toDataURL().split(',')[1])
  if(native) return native.postMessage({type:'share',png:canvas.toDataURL().split(',')[1]})
  const blob=await new Promise(resolve=>canvas.toBlob(resolve))
  const file=new File([blob],'HexVial.png',{type:'image/png'})
  try {
    if(navigator.canShare && navigator.canShare({files:[file]})) return await navigator.share({files:[file]})
  } catch(e) {if(e.name==='AbortError')return}
  const a=document.createElement('a')
  a.href=URL.createObjectURL(blob)
  a.download=file.name
  a.click()
  setTimeout(()=>URL.revokeObjectURL(a.href),5000)
}
