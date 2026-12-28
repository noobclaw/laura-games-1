export const shapes={
 DOT:[[0,0]],I2:[[0,0],[0,1]],I3:[[0,0],[0,1],[0,2]],
 L:[[0,0],[0,1],[0,2],[1,2]],J:[[1,0],[1,1],[1,2],[0,2]],
 T:[[0,0],[1,0],[2,0],[1,1]],S:[[1,0],[2,0],[0,1],[1,1]],
 Z:[[0,0],[1,0],[1,1],[2,1]],O:[[0,0],[1,0],[0,1],[1,1]],
 PLUS:[[1,0],[1,1],[0,1],[2,1],[1,2]]
}
export const runes=['PYRO','CRYO','VENOM','STORM','ARCANE','GOLD']
export const buffs=['DMG','SPD','RNG','CRIT','GOLD']
export const relics='corner_ambush long_road elemental_harmony chameleon_stone cryo_shatter molten_shrapnel twin_draft rune_surge boss_slayer aether_aegis full_salvage arc_capacitor venom_bloom prism_lens architect_haste gold_interest seismic_mortar stellar_crit'.split(' ')
export const targets=['FIRST','STRONG','LOWEST','LAST']
function spec(cost,element,range,damage,cooldown,size=1){
 return {cost,element,range,damage,cooldown,size}
}
export const towers={
 spark:spec(35,'physical',2.7,5,.36),solar:spec(45,'PYRO',2.55,4,.13),
 frost:spec(60,'CRYO',2.35,18,1.05),blight:spec(55,'VENOM',3.2,29,1.45),
 arc:spec(75,'STORM',2.95,27,.85),prism:spec(70,'ARCANE',3.3,5,.1),
 blade:spec(65,'physical',4,46,.94),beacon:spec(80,'support',2,0,1),
 railgun:spec(140,'ARCANE',16,193,2.2,2),caldera:spec(135,'PYRO',5,105,1.95,2),
 tempest:spec(150,'STORM',4,64,1.35,2),cauldron:spec(145,'VENOM',3.6,14,.44,2)
}
export const enemies=['grunt','sprinter','shield','splitter','mender','swarm']
export const bosses=['juggernaut','titan','hydra','colossus']
export const maps=[
 [],[[2,3],[5,8]],[[3,3],[5,3],[3,8],[5,8]],
 [[4,4],[4,8]],[[1,5],[2,5],[6,5],[7,5]],[[2,3],[6,3],[4,6],[3,9],[5,9]],
 [[3,2],[5,5],[2,7],[6,9]],[[1,3],[2,3],[6,3],[3,8],[4,8],[7,9]],
 [[2,3],[6,3],[3,5],[5,5],[4,7],[2,9],[6,9]],
 [[4,2],[2,4],[6,4],[4,8],[5,8],[6,8]],
 [[2,2],[6,2],[4,4],[1,6],[3,6],[5,6],[7,6],[4,10]],
 [[3,2],[5,2],[1,4],[7,4],[3,6],[4,6],[5,6],[2,8],[6,8],[3,10],[5,10]]
]
