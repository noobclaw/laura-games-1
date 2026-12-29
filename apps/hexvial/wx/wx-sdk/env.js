export function readViewport() {
  let w, rect
  try { w = wx.getWindowInfo() } catch (_) {}
  if (!w || !w.windowWidth) w = wx.getSystemInfoSync()
  const width = w.windowWidth, height = w.windowHeight, safe = w.safeArea || {}
  const top = safe.top || w.statusBarHeight || 0
  try { rect = wx.getMenuButtonBoundingClientRect() } catch (_) {}
  if (!rect || !rect.bottom) rect = {left:width-104, right:width-6, top:top+4, bottom:top+40}
  const capsule = {left:rect.left-8,right:rect.right+8,top:rect.top-6,bottom:rect.bottom+6}
  const safeTop = Math.max(top+4,capsule.bottom), safeBottom = Math.max(0,height-(safe.bottom||height))+4
  // Interactive content spans y=96..804 in the 390 x 844 reference frame.
  const scale = Math.min(width/390,(height-safeBottom-safeTop)/708)
  const x = (width-390*scale)/2, y = (safeTop+height-safeBottom)/2-450*scale
  const dpr = Math.min(w.pixelRatio||1,2)
  return {width,height,dpr,x,y,scale,capsule,safeTop,safeBottom,
    point(t){return {x:(t.clientX-x)/scale, y:(t.clientY-y)/scale}},
    box(a,b,size){return {left:x+a*scale,top:y+b*scale,width:size*scale,height:size*scale}}}
}
