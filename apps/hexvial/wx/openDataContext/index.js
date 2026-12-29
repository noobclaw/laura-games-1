(function(){
  'use strict'
  const canvas=wx.getSharedCanvas(), c=canvas.getContext('2d')
  let rows=[], field='bestStreak', scroll=0, status='正在读取好友战绩…', version=0
  function draw(){
    c.setTransform(canvas.width/300,0,0,canvas.height/376,0,0)
    c.fillStyle='#160f1c'
    c.fillRect(0,0,300,376)
    c.textBaseline='middle'
    c.textAlign='center'
    c.font='bold 15px sans-serif'
    if(!rows.length){
      c.fillStyle='#ffdf9a'
      c.fillText(status,150,170)
      c.font='13px sans-serif'
      c.fillText('完成一场对决后，再来查看好友战绩',150,207)
    }
    rows.forEach((row,i)=>{
      const y=6+52*i-scroll
      if(y<-48||y>376)return
      c.fillStyle=i<3?'#edd094':'#3b2832'
      c.fillRect(3,y,294,46)
      c.strokeStyle='#c4914b'
      c.strokeRect(4,y+1,292,44)
      c.fillStyle=i<3?'#422011':'#ffdfa1'
      c.fillText(String(i+1),24,y+24)
      c.fillText(row.name,130,y+24,153)
      c.fillText(row[field]+' 场',254,y+24,62)
    })
    c.strokeStyle='#d8a75e'
    c.strokeRect(1,1,298,374)
  }
  function sort(){
    scroll=0
    rows.sort((a,b)=>b[field]-a[field])
    draw()
  }
  function fetchRows(){
    const id=++version
    wx.getFriendCloudStorage({keyList:['bestStreak','dailyWins'],success(res){
      if(id!==version)return
      rows=(res.data||[]).map(user=>{
        const row={name:user.nickname||'酒馆好友',bestStreak:0,dailyWins:0}
        for(const kv of user.KVDataList||[]) if(kv.key==='bestStreak'||kv.key==='dailyWins')
          row[kv.key]=Math.max(0,parseInt(kv.value,10)||0)
        return row
      })
      status='暂无好友战绩'
      sort()
    },fail(){if(id===version){rows=[];status='好友战绩暂不可用';draw()}}})
  }
  wx.onMessage(m=>{
    if(m.type==='refresh'||m.type==='open')fetchRows()
    if(m.field){field=m.field==='dailyWins'?'dailyWins':'bestStreak';sort()}
    if(m.type==='scroll')scroll=Math.max(0,Math.min(52*rows.length-368,scroll+m.delta))
    draw()
  })
})()
