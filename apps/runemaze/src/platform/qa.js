window.render_game_to_text=()=>JSON.stringify({
 ...view.measure(),deck,spell,selected,reactions:s?.reactions||0,totalKills:s?.totalKills||0,spawned:s?.spawned,count:s?.count,branch:s?.towers[0]?.branch,meteor:s?.cooldowns.meteor,surge:s?.cooldowns.surge,wisp:s?.units.some(u=>u.id==='wisp'),hover,difficulty,sparks:profile.sparks,talents:profile.talents,keystones:s?.keystonesLeft,
 charging:s?.units.some(u=>u.shieldUntil>s.clock),boss:s?.units.some(u=>u.boss),damage:s?.towers[0]?.damage,checkpoint:!!checkpoint,
 phase:s?.phase||'title',modal,guide,practice,lang:profile.lang,completed:profile.tutorial,
 stage:s?.stage||0,wave:s?.wave||0,hp:s?.hp||0,gold:s?.gold||0,
 towers:s?.towers.length||0,level:s?.towers[0]?.level||0,mode:s?.towers[0]?.mode||0,
 blocks:s?.grid.flat().filter(v=>v===1).length||0,pads:s?find2x2Pads(s.grid).length:0,
 delta:preview()?.deltaSteps??null,range:!!inspect,rotation,
 relics:s?.relics.length||0,alive:s?.units.length||0,locked:!access(flags,'daily'),
 seals:profile.seals,ready:!!document.body.dataset.ready
})

window.projectCell=(x,y)=>view.project(x,y)
