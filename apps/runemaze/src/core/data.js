export const shapes={
 DOT:[[0,0]],I2:[[0,0],[0,1]],I3:[[0,0],[0,1],[0,2]],
 L:[[0,0],[0,1],[0,2],[1,2]],J:[[1,0],[1,1],[1,2],[0,2]],
 T:[[0,0],[1,0],[2,0],[1,1]],S:[[1,0],[2,0],[0,1],[1,1]],
 Z:[[0,0],[1,0],[1,1],[2,1]],O:[[0,0],[1,0],[0,1],[1,1]],
 PLUS:[[1,0],[1,1],[0,1],[2,1],[1,2]]
}
export const runes=['PYRO','CRYO','VENOM','STORM','ARCANE','GOLD']
export const buffs=['DMG','SPD','RNG','CRIT','GOLD','HIGH']
export const relics='corner_ambush long_road elemental_harmony chameleon_stone cryo_shatter molten_shrapnel twin_draft rune_surge boss_slayer aether_aegis full_salvage arc_capacitor venom_bloom prism_lens architect_haste gold_interest seismic_mortar stellar_crit reaction_catalyst spellweaver thorny_labyrinth twin_meteor overclocked_conduit treasure_hunter'.split(' ')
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
export const enemies=['grunt','sprinter','shield','splitter','mender','swarm','wisp','sapper','banner','phantom']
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

export const traits=['SPIKED','CONDUIT','VAULT']
export const rarity=k=>['twin_meteor','reaction_catalyst','spellweaver','elemental_harmony','twin_draft','stellar_crit'].includes(k)?'mythic':relics.indexOf(k)%2?'rare':'common'
export const vitals={
 grunt:[42,0],sprinter:[29,0],shield:[68,.46],splitter:[55,0],mender:[48,0],swarm:[19,0],
 wisp:[26,0],sapper:[74,.38],banner:[52,.12],phantom:[38,.08],
 // Boss entries include base movement speed after HP and armor.
 juggernaut:[760,.28,.88],titan:[960,.20,.74],hydra:[820,.12,.96],colossus:[1120,.24,.80]
}
// Each letter selects a formation. Repeated ranks preserve escorts and attack order.
export const formations={
 G:'grunt grunt grunt',R:'sprinter grunt sprinter',S:'swarm swarm swarm grunt',
 A:'shield grunt grunt shield',H:'shield mender grunt grunt',X:'splitter grunt swarm',
 W:'wisp grunt wisp sprinter',B:'grunt banner grunt shield',P:'phantom swarm sprinter',
 I:'sapper grunt sapper swarm',F:'shield splitter mender swarm grunt'
}
const river=(y,...bridges)=>Array.from({length:9},(_,x)=>[x,y]).filter(([x])=>!bridges.includes(x))
const cut=(x,a,b)=>Array.from({length:b-a+1},(_,i)=>[x,a+i])
// Portal columns, core column, channels, caches, wave score, dais.
export const realms=[
 [[4],4,[[0,8],[0,9],[1,9]],[[7,7]],'GGRSAX',[6,5]],
 [[2],6,[...cut(4,2,6),[3,6],[2,6]],[[0,4]],'GRSAHXRA',[5,7]],
 [[5],3,river(6,2,6),[[1,2],[7,9]],'GSRAXHRSAF',[4,5]],
 [[1,7],4,[...river(5,1,7),[4,6]],[[2,7]],'WGRWASH',[4,9]],
 [[0,6],3,[...cut(3,2,7),...cut(5,5,9)],[[7,4]],'SGWAHIWSX',[4,4]],
 [[1,8],4,[...river(3,1,7),...river(9,1,7),...cut(0,4,8),...cut(8,4,8)],[[2,6],[6,6]],'GWASIWHSXAF',[1,6]],
 [[6],2,[...cut(3,3,7),...cut(6,4,7),[4,7],[5,7]],[[1,8]],'GSBWPXHA',[4,3]],
 [[0],7,[...river(5,2),...river(9,6)],[[1,7],[7,3]],'RBPHSWXIBA',[4,6]],
 [[4],5,[...cut(1,4,8),...cut(7,4,8),[2,4],[6,4],[2,8],[6,8]],[[1,2],[7,10]],'XGWHBPSXIWAF',[4,5]],
 [[2,8],4,[...river(3,1,7),...river(7,3)],[[1,8],[7,8]],'ABSWPIHXF',[4,5]],
 [[0,7],5,[...cut(2,3,8),...cut(6,3,8),[3,8],[5,8]],[[4,6],[0,9]],'IWBPHSAXWBF',[4,7]],
 [[1,7],3,[...river(4,2,6),...river(8,1,7),...cut(0,5,7),...cut(8,5,7)],[[2,9],[6,9]],'BWIPASXHWPBIF',[4,9]]
]
