function volumeControl(k){
 return '<div role="slider" tabindex="0" aria-label="'+tr(k)+'" aria-valuemin="0" aria-valuemax="100" aria-valuenow="'+profile[k]+'" data-volume="'+k+'" style="width:56%;height:36px;touch-action:none;display:grid;align-items:center;cursor:pointer"><div style="height:8px;border-radius:6px;background:#304562"><div style="background:#43f3cc;height:100%;width:'+profile[k]+'%;border-radius:6px"><b style="float:right;margin:-6px -10px 0 0;width:20px;height:20px;background:#ffe398;border:2px solid #956632;border-radius:50%"></b></div></div></div>'
}
function adjust(el,value){
 const k=el.dataset.volume
 profile[k]=max(0,min(100,Math.round(value)))
 el.setAttribute('aria-valuenow',profile[k])
 el.firstChild.firstChild.style.width=profile[k]+'%'
 levels()
}
function slide(e){
 const el=e.target.closest('[data-volume]')
 if(!el)return
 if(e.type==='pointerdown')el.setPointerCapture(e.pointerId)
 if(!el.hasPointerCapture(e.pointerId))return
 const b=el.getBoundingClientRect()
 adjust(el,100*(e.clientX-b.left)/b.width)
}
function initSliders(){
 panel.addEventListener('pointerdown',slide)
panel.addEventListener('pointermove',slide)
panel.addEventListener('lostpointercapture',e=>{if(e.target.dataset.volume)save()})
panel.addEventListener('keydown',e=>{
 const k=e.target.dataset.volume
 if(k&&['ArrowLeft','ArrowRight'].includes(e.key)){
  adjust(e.target,profile[k]+(e.key==='ArrowLeft'?-5:5));save()
 }
})
}
