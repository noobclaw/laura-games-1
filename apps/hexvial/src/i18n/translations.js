export const codes = ['en','zh-Hans','zh-Hant','ja','ko','de','fr','es','pt-BR','it']
export const names = ['English','简体中文','繁體中文','日本語','한국어','Deutsch','Français','Español','Português','Italiano']
const rows = `
play|PLAY|开始游戏|開始遊戲|プレイ|시작|SPIELEN|JOUER|JUGAR|JOGAR|GIOCA
resume|RESUME|继续游戏|繼續遊戲|つづき|계속|WEITER|REPRENDRE|SEGUIR|CONTINUAR|RIPRENDI
daily|Daily|每日挑战|每日挑戰|デイリー|일일|Täglich|Défi du jour|Diario|Diário|Sfida
relics|Relics|遗物|遺物|秘宝|유물|Relikte|Reliques|Reliquias|Relíquias|Reliquie
endless|Endless|无尽|無盡|無限|무한|Endlos|Infini|Infinito|Infinito|Infinito
tutorial|How to play|玩法说明|玩法說明|遊び方|게임 방법|Spielregeln|Règles|Cómo jugar|Como jogar|Come si gioca
settings|Settings|设置|設定|設定|설정|Optionen|Réglages|Ajustes|Ajustes|Impostazioni
language|Language|语言|語言|言語|언어|Sprache|Langue|Idioma|Idioma|Lingua
privacy|Privacy policy|隐私政策|隱私政策|プライバシー|개인정보 처리방침|Datenschutz|Confidentialité|Privacidad|Privacidade|Privacy
rate|Rate us|给我们评分|給我們評分|評価する|평가하기|Bewerten|Donner un avis|Valorar|Avaliar|Valutaci
music|Music|音乐|音樂|音楽|음악|Musik|Musique|Música|Música|Musica
sfx|Sound effects|音效|音效|効果音|효과음|Effekte|Effets sonores|Efectos|Efeitos|Effetti
motion|Reduce motion|减少动态|減少動態|動きを減らす|동작 줄이기|Weniger Bewegung|Réduire les animations|Reducir movimiento|Reduzir movimento|Riduci movimento
icons|Colorblind symbols|色觉辅助图标|色覺輔助圖示|色覚補助マーク|색각 보조 기호|Farbhilfen|Symboles daltonisme|Iconos para daltonismo|Símbolos de daltonismo|Simboli daltonismo
close|Close|关闭|關閉|閉じる|닫기|Schließen|Fermer|Cerrar|Fechar|Chiudi
home|Tavern|返回酒馆|返回酒館|酒場へ|선술집|Taverne|Taverne|Taberna|Taverna|Taverna
day|Check in|签到|簽到|ログイン特典|출석|Tagesbonus|Prime du jour|Premio diario|Bônus diário|Bonus giornaliero
best|Best streak|最高连胜|最高連勝|最高連勝|최고 연승|Rekordserie|Record|Mejor racha|Recorde|Record
streak|Streak|连胜|連勝|連勝|연승|Serie|Série|Racha|Sequência|Serie
turns|Turns|回合|回合|ターン|턴|Züge|Tours|Turnos|Turnos|Turni
act|Act|幕|幕|幕|막|Akt|Acte|Acto|Ato|Atto
you|YOU|你|你|あなた|나|DU|VOUS|TÚ|VOCÊ|TU
hero|Rival|对手|對手|相手|상대|Rivale|Adversaire|Rival|Rival|Rivale
usePlan|Time for my {item}…|该用{item}了！|該用{item}了！|ここで{item}だ！|이제 {item} 차례야!|Zeit für {item}…|Place à mon objet… {item} !|¡Ahora usaré {item}!|Hora de usar {item}!|Ora uso {item}!
hex|Hex|紫焰|紫焰|呪薬|저주|Fluch|Sort|Maleficio|Feitiço|Maleficio
elixir|Elixir|甘露|甘露|霊薬|영약|Elixier|Élixir|Elixir|Elixir|Elisir
drink|DRINK SELF|自己干杯|自己乾杯|自分で飲む|직접 마시기|TRINKEN|BOIRE|BEBER|BEBER|BEVI
force|FORCE FOE|强喂对手|強餵對手|相手に飲ます|상대에게 주기|EINFLÖSSEN|FAIRE BOIRE|DAR AL RIVAL|DAR AO RIVAL|DAI AL RIVALE
extra|EXTRA TURN!|再来一回合！|再來一回合！|もう一度！|한 번 더!|EXTRAZUG!|REJOUEZ !|¡OTRO TURNO!|MAIS UM!|ALTRO TURNO!
use|USE|使用|使用|使う|사용|NUTZEN|UTILISER|USAR|USAR|USA
full|Tray full|托盘已满|托盤已滿|満杯|가득 참|Tablett voll|Plateau plein|Bandeja llena|Bandeja cheia|Vassoio pieno
select|Choose a relic|选择遗物|選擇遺物|秘宝を選ぶ|유물 선택|Relikt wählen|Choisir une relique|Elige una reliquia|Escolha uma relíquia|Scegli una reliquia
claim|CLAIM & CONTINUE|领取并继续|領取並繼續|獲得して進む|받고 계속|NEHMEN & WEITER|PRENDRE ET CONTINUER|TOMAR Y SEGUIR|PEGAR E SEGUIR|PRENDI E AVANTI
win|Cleared!|胜利！|勝利！|クリア！|승리!|Geschafft!|Victoire !|¡Victoria!|Vitória!|Vittoria!
lose|Out of magic|魔力耗尽|魔力耗盡|魔力切れ|마력 소진|Magie erschöpft|Magie épuisée|Sin magia|Sem magia|Magia esaurita
share|Share|分享|分享|シェア|공유|Teilen|Partager|Compartir|Compartilhar|Condividi
bell|Tavern bell|酒馆铃|酒館鈴|酒場のベル|종|Glocke|Cloche|Campana|Sino|Campana
cash|Cash out|收下金币|收下金幣|精算|정산|Auszahlen|Encaisser|Cobrar|Receber|Incassa
stake|Double or nothing|加倍挑战|加倍挑戰|倍に挑戦|두 배 도전|Doppelt oder nichts|Quitte ou double|Doble o nada|Dobro ou nada|Raddoppia
level|Ascension|进阶|進階|昇格|승급|Aufstieg|Ascension|Ascenso|Ascensão|Ascesa
skin|Table finish|桌布|桌布|卓の装飾|탁자 장식|Tischdekor|Décor|Mesa|Mesa|Tavolo
replace|Start a new run and end the saved duel?|结束存档对局并开始新挑战？|結束存檔對局並開始新挑戰？|保存した対戦を終了しますか？|저장된 대결을 끝낼까요?|Gespeichertes Duell beenden?|Terminer le duel sauvegardé ?|¿Terminar el duelo guardado?|Encerrar o duelo salvo?|Terminare il duello salvato?
demo|Demo complete|试玩结束|試玩結束|体験版終了|체험판 완료|Demo beendet|Fin de la démo|Fin de la demo|Fim da demo|Fine demo
tip1|Vial types|认识药水|認識藥水|薬の種類|두 가지 물약|Zwei Tränke|Deux potions|Dos pociones|Duas poções|Due pozioni
tip2|Items don’t end your turn. Tap Truth Lens, then USE to peek at the first vial.|道具不耗回合！点【验真镜】再点【使用】，偷看最左边的第 1 瓶。|道具不耗回合！點【驗真鏡】再點【使用】，偷看最左邊的第 1 瓶。|道具は手番を消費しません。「真実鏡」→「使う」で左端の瓶を確認！|도구는 턴을 쓰지 않아요! 진실 렌즈를 누르고 ‘사용’으로 첫 병을 확인하세요.|Gegenstände kosten keinen Zug! Tippe auf Lupe und dann auf NUTZEN. So siehst du den ersten Trank.|Les objets ne coûtent aucun tour ! Touchez Loupe puis UTILISER pour voir la première fiole.|¡Los objetos no gastan turno! Toca Lupa y luego USAR para ver el primer frasco.|Itens não gastam turno! Toque em Lupa e depois em USAR para ver o primeiro frasco.|Gli oggetti non consumano il turno! Tocca Lente e poi USA per vedere la prima fiala.
tip3|The first vial is golden Elixir! Tap DRINK SELF for an extra turn with no damage.|第 1 瓶是金色甘露！点【自己干杯】，不扣血，还能再来一回合！|第 1 瓶是金色甘露！點【自己乾杯】，不扣血，還能再來一回合！|最初は金色の霊薬！「自分で飲む」ならダメージなしでもう一度！|첫 병은 황금 영약이에요! ‘직접 마시기’를 누르면 피해 없이 한 번 더 행동해요!|Der erste Trank ist ein goldenes Elixier! Tippe auf TRINKEN für einen Extrazug ohne Schaden.|C’est un élixir doré ! Touchez BOIRE pour rejouer sans subir de dégâts.|¡El primer frasco es un elixir dorado! Toca BEBER para repetir turno sin sufrir daño.|O primeiro é um elixir dourado! Toque em BEBER para jogar de novo sem sofrer dano.|La prima fiala è un elisir dorato! Tocca BEVI per giocare ancora senza subire danni.
tip4|Extra turn! Tap Catalyst, then USE. A Hex in the next vial will deal 2 damage.|再来一回合！点【浓缩剂】→【使用】，下一瓶若是紫焰，就能扣 2 血！|再來一回合！點【濃縮劑】→【使用】，下一瓶若是紫焰，就能扣 2 血！|もう一度！「触媒」→「使う」で、次が呪薬ならダメージが倍の 2 に！|한 번 더! 촉매를 누르고 ‘사용’을 누르세요. 다음 병이 저주라면 피해가 2로 늘어요!|Extrazug! Tippe auf Katalysator und dann auf NUTZEN. Ist der nächste Trank ein Fluch, macht er 2 Schaden.|À vous de rejouer ! Touchez Catalyse puis UTILISER. Si la prochaine fiole est un sort, il infligera 2 dégâts.|¡Otro turno! Toca Catalizador y luego USAR. Si sigue un maleficio, causará 2 de daño.|Mais um turno! Toque em Catalisador e em USAR. Se vier um feitiço, ele causará 2 de dano.|Altro turno! Tocca Catalisi e poi USA. Se la prossima fiala è un maleficio, infliggerà 2 danni.
tip5|2 Hex, 1 Elixir. That’s a 67% chance of a Hex! Tap FORCE FOE to hit Pip for 2.|剩 2 瓶紫焰、1 瓶甘露，紫焰概率 67%！点【强喂对手】，让皮普尝尝双倍伤害！|剩 2 瓶紫焰、1 瓶甘露，紫焰機率 67%！點【強餵對手】，讓皮普嚐嚐雙倍傷害！|呪薬 2 本、霊薬 1 本。呪薬の確率は 67%！「相手に飲ます」でピップに 2 ダメージを狙おう！|저주 2병, 영약 1병. 저주 확률은 67%! ‘상대에게 주기’로 핍에게 피해 2를 노리세요!|2 Flüche, 1 Elixier. 67 % Chance auf einen Fluch! Tippe auf EINFLÖSSEN für 2 Schaden gegen Pip.|2 sorts, 1 élixir. 67 % de chances de tirer un sort ! Touchez FAIRE BOIRE pour infliger 2 dégâts à Pip.|2 maleficios y 1 elixir. ¡67 % de probabilidad de maleficio! Toca DAR AL RIVAL para hacerle 2 de daño a Pip.|2 feitiços e 1 elixir. Chance de feitiço de 67%! Toque em DAR AO RIVAL para causar 2 de dano a Pip.|2 malefici e 1 elisir. Probabilità di maleficio del 67%! Tocca DAI AL RIVALE per infliggere 2 danni a Pip.
skipTut|Skip tutorial|跳过教学|跳過教學|スキップ|건너뛰기|Überspringen|Passer|Omitir guía|Pular tutorial|Salta guida
tutDone|Tutorial complete! Finish Pip off!|教学完成！自由发挥击败皮普吧！|教學完成！自由發揮擊敗皮普吧！|練習完了！あとはピップに勝とう！|튜토리얼 완료! 이제 핍을 이기세요!|Tutorial geschafft! Besiege jetzt Pip!|Bravo ! À vous de vaincre Pip !|¡Guía completada! ¡Ahora vence a Pip!|Tutorial concluído! Agora vença Pip!|Guida completata! Ora sconfiggi Pip!
practiceDone|Practice complete!|练习完成！|練習完成！|練習完了！|연습 완료!|Übung geschafft!|Entraînement terminé !|¡Práctica completada!|Treino concluído!|Allenamento completato!
replayTut|Play interactive tutorial|进入手把手新手教学|進入互動式新手教學|チュートリアルを遊ぶ|튜토리얼 시작|Tutorial spielen|Jouer au tutoriel interactif|Jugar al tutorial interactivo|Jogar o tutorial interativo|Prova il tutorial interattivo
mixNow|Mix Vials|开始洗牌|開始洗牌|薬を混ぜる|물약 섞기|Tränke mischen|Mélanger|Mezclar frascos|Misturar frascos|Mescola le fiale
hexRule|−1 ♥ · Give it to your rival!|扣 1 血，强喂对手！|扣 1 血，強餵對手！|−1 ♥　相手に飲ませよう！|−1 ♥ · 상대에게 주세요!|−1 ♥ · Gib ihn deinem Gegner!|−1 ♥ · Donnez-le à votre rival !|−1 ♥ · ¡Dáselo al rival!|−1 ♥ · Dê ao rival!|−1 ♥ · Dallo al rivale!
elixirRule|Safe! Drink it for an extra turn.|安全！自己干杯，再来一回合！|安全！自己乾杯，再來一回合！|安全！自分で飲むともう一度！|안전해요! 직접 마시면 한 번 더!|Sicher! Trink es für einen Extrazug.|Sans danger ! Buvez pour rejouer.|¡Seguro! Bébelo para repetir turno.|Seguro! Beba para jogar de novo.|È sicuro! Bevilo per un altro turno.
freeItems|Items are free to use. You keep your turn.|使用道具不耗回合，可以连续用。|使用道具不耗回合，可以連續用。|道具を使っても手番は続きます。|도구를 사용해도 턴이 끝나지 않아요.|Gegenstände kosten keinen Zug.|Les objets ne coûtent aucun tour.|Usar objetos no gasta tu turno.|Usar itens não gasta seu turno.|Usare gli oggetti non consuma il turno.
rules|Empty your rival’s gems to win. Only drinking Elixir yourself keeps your turn.|让对手的宝石归零就赢了。只有自己喝到甘露才能继续行动。|讓對手的寶石歸零就贏了。只有自己喝到甘露才能繼續行動。|相手の宝石をゼロにすれば勝利。自分で霊薬を飲む以外は手番交代です。|상대 보석을 모두 없애면 승리! 영약을 직접 마셔야 턴이 이어져요.|Nimm deinem Gegner alle Edelsteine. Nur wenn du selbst Elixier trinkst, bleibst du am Zug.|Épuisez les gemmes du rival pour gagner. Seul un élixir bu par vous permet de rejouer.|Agota las gemas del rival para ganar. Solo repites turno si bebes el elixir.|Acabe com as gemas do rival para vencer. Só quem bebe o elixir joga de novo.|Esaurisci le gemme del rivale per vincere. Solo bevendo l’elisir puoi giocare ancora.
b0|Pip the Tinker|齿轮侏儒皮普|齒輪侏儒皮普|細工師ピップ|땜장이 핍|Tüftler Pip|Pip le bricoleur|Pip el Manitas|Pip, o Inventor|Pip il fabbro
b1|Lady Vespera|星象夫人维斯佩拉|星象夫人維斯佩拉|星詠みヴェスペラ|베스페라 부인|Lady Vespera|Dame Vespera|Lady Vespera|Lady Vespera|Dama Vespera
b2|Barnaby Ironbeard|铁须巴纳比|鐵鬚巴納比|鉄髭のバーナビー|강철수염 바나비|Barnaby Eisenbart|Barnaby Barbefer|Barnaby Barbaférrea|Barnaby Barbaferro|Barnaby Barbaferro
b3|Arch-Alchemist Malakor|秘法大公马拉科|秘法大公馬拉科|大錬金術師マラコル|대연금술사 말라코르|Erzalchemist Malakor|Grand maître Malakor|Gran maestro Malakor|Grão-mestre Malakor|Arcialchimista Malakor
p0|Fair play|公平对决|公平對決|正々堂々|정정당당|Fairplay|Loyal|Juego limpio|Jogo limpo|Leale
p1|Star sight|星盘窥视|星盤窺視|星読み|별의 눈|Sternblick|Vision astrale|Visión astral|Visão astral|Vista astrale
p2|Fury|烈酒加压|烈酒加壓|激怒|분노|Wut|Furie|Furia|Fúria|Furia
p3|Trickery|炼金诡计|煉金詭計|策略|속임수|List|Ruse|Astucia|Astúcia|Astuzia
q0|That bell owes me rent!|这铃还欠我房租！|這鈴還欠我房租！|ベルの家賃が未払いだ！|종이 월세를 안 냈어!|Die Glocke schuldet mir Miete!|La cloche me doit un loyer !|¡La campana me debe alquiler!|O sino me deve aluguel!|La campana mi deve l’affitto!
q1|I foresaw that. Mostly.|早就算到了。大概。|早就算到了。大概。|予見してたわ。多分。|예상했지. 아마도.|Das sah ich kommen. Fast.|Je le savais. Enfin, presque.|Lo sabía. Más o menos.|Eu previ. Quase.|L’avevo previsto. Quasi.
q2|My beard is still fizzing!|胡子还在冒泡！|鬍子還在冒泡！|髭がまだ泡立つ！|수염에 거품이!|Mein Bart sprudelt noch!|Ma barbe pétille encore !|¡Mi barba burbujea!|Minha barba borbulha!|La barba frizza ancora!
q3|Who summoned the waiter?|谁召唤了侍者？|誰召喚了侍者？|給仕を呼んだのは誰だ？|누가 종업원을 소환했지?|Wer beschwor den Kellner?|Qui a invoqué le serveur ?|¿Quién invocó al camarero?|Quem invocou o garçom?|Chi ha evocato il cameriere?
smug|A fine vintage!|好年份！|好年份！|いい年だ！|좋은 연도군!|Feiner Jahrgang!|Excellent cru !|¡Gran cosecha!|Bela safra!|Ottima annata!
ouch|Ribbit… pardon me!|呱……失礼了！|呱……失禮了！|ゲコッ…失礼！|개굴… 실례!|Quak… Verzeihung!|Coâ… pardon !|Croac… ¡perdón!|Coax… perdão!|Cra… scusa!
LENS|Truth Lens|验真镜|驗真鏡|真実鏡|진실 렌즈|Lupe|Loupe|Lupa|Lupa|Lente
SHACKLES|Shackles|寒冰锁链|寒冰鎖鏈|氷の鎖|빙결 사슬|Fesseln|Entraves|Grilletes|Grilhões|Catene
CATALYST|Catalyst|浓缩剂|濃縮劑|触媒|촉매|Katalysator|Catalyse|Catalizador|Catalisador|Catalisi
WARD|Ward|护符|護符|護符|수호|Schutz|Garde|Escudo|Escudo|Egida
CORK|Drain Cork|泄气塞|洩氣塞|排出栓|마개|Korken|Bouchon|Corcho|Rolha|Tappo
TRANSMUTE|Transmute|逆转|逆轉|逆転|반전|Wandler|Inversion|Invertir|Inversão|Inverti
GLOVE|Glove|妙手套|妙手套|手袋|장갑|Handschuh|Gant|Guante|Luva|Guanto
HONEY|Honey|蜂蜜露|蜂蜜露|蜂蜜|꿀|Honig|Miel|Miel|Mel|Miele
ORACLE|Oracle|星象卷轴|星象卷軸|予言書|예언서|Orakel|Oracle|Oráculo|Oráculo|Oracolo
WILDBREW|Wildbrew|未知秘药|未知秘藥|秘薬|비약|Wildtrank|Breuvage|Pócima|Poção|Infuso
e0|Peek at the next vial|偷看下一瓶|偷看下一瓶|次の瓶を見る|다음 병 확인|Nächste Flasche ansehen|Voir la prochaine fiole|Ver el próximo frasco|Ver o próximo frasco|Vedi la prossima fiala
e1|Skip one rival turn|跳过对手下回合|跳過對手下回合|相手の手番を飛ばす|상대 한 턴 건너뜀|Gegner setzt einmal aus|Passe le tour adverse|Salta un turno rival|Rival perde um turno|Salta il turno rivale
e2|Next vial only · Hex deals 2|仅下一瓶 · 紫焰伤害为2|僅下一瓶 · 紫焰傷害為2|次の瓶のみ・呪薬なら2ダメージ|다음 병만 · 저주 피해 2|Nur nächste Flasche · Fluch trifft doppelt|Fiole suivante · 2 si sort|Próximo frasco · 2 si es maleficio|Próximo frasco · 2 se for feitiço|Prossima fiala · 2 se maleficio
noReward|No reward this time|本次未获得奖励|本次未獲得獎勵|今回は報酬なし|이번에는 보상 없음|Keine Belohnung|Aucune récompense|Sin recompensa|Sem recompensa|Nessun premio
e3|Block 1 Hex damage|抵消1点紫焰伤害|抵消1點紫焰傷害|呪薬を1軽減|저주 피해 1 방어|1 Fluchschaden abwehren|Bloque 1 dégât de sort|Bloquea 1 de daño|Bloqueia 1 de dano|Blocca 1 danno
e4|Discard the next vial|倒掉下一瓶|倒掉下一瓶|次の瓶を捨てる|다음 병 버리기|Nächste Flasche leeren|Vider la prochaine fiole|Descarta un frasco|Descarte um frasco|Scarta la prossima fiala
e5|Swap Hex and Elixir in vial 1|反转下一瓶属性|反轉下一瓶屬性|次の瓶の種類を反転|첫 병 효과 반전|Erste Flasche umkehren|Inverser la première fiole|Invierte el primer frasco|Inverta o primeiro frasco|Inverti la prima fiala
e6|Steal and use a rival item|偷取并使用对手道具|偷取並使用對手道具|相手の道具を奪い使う|상대 도구 훔쳐 사용|Gegenstand stehlen und nutzen|Voler et utiliser un objet|Roba y usa un objeto|Roube e use um item|Ruba e usa un oggetto
e7|Restore 1 gem|恢复1颗宝石|恢復1顆寶石|宝石を1回復|보석 1 회복|1 Stein heilen|Récupérer 1 gemme|Recupera 1 gema|Recupere 1 gema|Recupera 1 gemma
e8|Reveal a future vial|预知未来一瓶|預知未來一瓶|先の瓶を1本見る|미래의 한 병 확인|Spätere Flasche sehen|Révéler une fiole future|Revela un frasco futuro|Revele um frasco futuro|Rivela una fiala futura
e9|50% +2 HP / 50% -1 HP|50% +2 生命 / 50% -1 生命|50% +2 生命 / 50% -1 生命|50% +2 HP / 50% -1 HP|50% +2 HP / 50% -1 HP|50% +2 LP / 50% -1 LP|50% +2 PV / 50% -1 PV|50% +2 PS / 50% -1 PS|50% +2 PV / 50% -1 PV|50% +2 PS / 50% -1 PS
rack|Each rack|每盘|每盤|毎ラウンド|매 라운드|Pro Runde|Par manche|Cada ronda|Por rodada|Ogni giro
item|Item|道具|道具|道具|도구|Objekt|Objet|Objeto|Item|Oggetto
first|First vial|第一瓶|第一瓶|最初の瓶|첫 병|Erste Flasche|Première fiole|Primer frasco|Primeira dose|Prima fiala
last|Last vial|最后一瓶|最後一瓶|最後の瓶|마지막 병|Letzte Flasche|Dernière fiole|Último frasco|Última dose|Ultima fiala
funnel|Copper Funnel|铜漏斗|銅漏斗|銅の漏斗|구리 깔때기|Kupfertrichter|Entonnoir|Embudo|Funil|Imbuto
monocle|Cracked Monocle|裂纹单片镜|裂紋單片鏡|割れた片眼鏡|깨진 단안경|Bruchmonokel|Monocle fêlé|Monóculo roto|Monóculo partido|Monocolo rotto
glass|Volatile Glass|易爆琉璃|易爆琉璃|揮発瓶|폭발 유리|Glutglas|Verre volatil|Vidrio volátil|Vidro volátil|Vetro volatile
cup|Royal Chalice|王室金杯|王室金杯|王の杯|왕의 잔|Königskelch|Calice royal|Copa real|Cálice real|Calice reale
bracer|Steady Bracer|稳手护腕|穩手護腕|安定の腕輪|안정 팔찌|Armschiene|Brassard|Brazalete|Braçadeira|Bracciale
thorn|Briar Cork|荆棘瓶塞|荊棘瓶塞|棘の栓|가시 마개|Dornkorken|Bouchon épineux|Corcho espinoso|Rolha de espinhos|Tappo spinoso
heart|Ruby Heart|红宝石之心|紅寶石之心|紅玉の心|루비 심장|Rubinherz|Cœur rubis|Corazón rubí|Coração rubi|Cuore rubino
dawn|Dawn Shield|晨曦盾|晨曦盾|暁の盾|새벽 방패|Morgenschild|Écu de l’aube|Escudo del alba|Escudo da aurora|Scudo dell’alba
map|Star Map|星图|星圖|星図|별 지도|Sternkarte|Carte astrale|Carta astral|Mapa astral|Mappa stellare
lock|Ice Key|寒冰钥匙|寒冰鑰匙|氷の鍵|얼음 열쇠|Eisschlüssel|Clé de glace|Llave helada|Chave de gelo|Chiave di gelo
prism|Double Prism|双棱镜|雙稜鏡|二重プリズム|이중 프리즘|Doppelprisma|Prisme double|Prisma doble|Prisma duplo|Prisma doppio
nectar|Royal Jelly|蜂王浆|蜂王漿|王乳|로열젤리|Königsgelee|Gelée royale|Jalea real|Geleia real|Pappa reale
mirror|Moon Mirror|月镜|月鏡|月鏡|달 거울|Mondspiegel|Miroir lunaire|Espejo lunar|Espelho lunar|Specchio lunare
coin|Mint Seal|铸币印章|鑄幣印章|金印|금화 인장|Münzsiegel|Sceau doré|Sello de oro|Selo dourado|Sigillo d’oro
ember|Live Ember|余烬|餘燼|残り火|불씨|Glutkern|Braise|Ascua|Brasa|Brace
tonic|Spring Water|山泉|山泉|泉水|샘물|Quellwasser|Eau de source|Manantial|Água da fonte|Acqua di fonte
veil|Frost Veil|寒霜面纱|寒霜面紗|霜の衣|서리 장막|Frostschleier|Voile de givre|Velo helado|Véu gelado|Velo gelato
star|Lucky Star|幸运星|幸運星|幸運の星|행운의 별|Glücksstern|Bonne étoile|Buena estrella|Boa estrela|Buona stella
charm|Twin Charm|双生符|雙生符|双子の護符|쌍둥이 부적|Doppelamulett|Charme double|Amuleto doble|Amuleto duplo|Amuleto doppio
amber|Amber Drop|琥珀滴|琥珀滴|琥珀の雫|호박 방울|Bernsteintropfen|Goutte d’ambre|Gota de ámbar|Gota de âmbar|Goccia d’ambra
clock|Brass Clock|黄铜钟|黃銅鐘|真鍮時計|황동 시계|Messinguhr|Horloge|Reloj|Relógio|Orologio
index|Sky Atlas|天书|天書|天の書|하늘 도감|Himmelsatlas|Atlas céleste|Atlas celeste|Atlas celeste|Atlante celeste
feather|Raven Plume|渡鸦羽|渡鴉羽|鴉の羽|까마귀 깃털|Rabenfeder|Plume de corbeau|Pluma de cuervo|Pena de corvo|Piuma di corvo
spark|Chest Spark|宝箱火花|寶箱火花|宝箱の火花|보물 불꽃|Truhenfunke|Étincelle|Chispa|Faísca|Scintilla
online|2P Duel|联机对战|連線對戰|対人戦|대전|Duell|Duel|Duelo|Duelo|Duello
create|Create room|创建房间|建立房間|部屋を作る|방 생성|Raum erstellen|Créer un salon|Crear sala|Criar sala|Crea stanza
join|Join room|加入房间|加入房間|参加する|참가|Beitreten|Rejoindre|Entrar|Entrar|Entra
match|Quick match|快速匹配|快速配對|すぐに対戦|빠른 매칭|Schnellsuche|Partie rapide|Partida rápida|Partida rápida|Partita rapida
offline|Offline · play solo|暂时离线 · 单人游戏|暫時離線 · 單人遊戲|オフライン・一人用|오프라인 · 혼자|Offline · Solo|Hors ligne · Solo|Sin conexión · Solo|Offline · Solo|Offline · Solo
video|Watch video|观看视频|觀看影片|動画を見る|영상 보기|Video ansehen|Voir la vidéo|Ver vídeo|Ver vídeo|Guarda video
revive|Revive|复活|復活|復活|부활|Wiederbeleben|Ressusciter|Revivir|Reviver|Rianima
reroll|Redraw|重选|重選|再抽選|다시 뽑기|Neu ziehen|Relancer|Repetir|Sortear|Ripesca
`.trim().split('\n')
export const translations = {}
for (const row of rows) {
  if(!row.trim()) continue
  const cells=row.split('|')
  translations[cells.shift()]=cells
}
export function locale(tags) {
  for(const tag of Array.isArray(tags)?tags:[tags]) {
    const parts=String(tag||'').toLowerCase().split(/[-_]/)
    if(parts[0]==='zh') {
      if(parts.includes('hans')) return 1
      return parts.some(x=>['hant','tw','hk','mo'].includes(x))?2:1
    }
    const i=codes.findIndex(c=>c.slice(0,2)===parts[0])
    if(i>=0) return i
  }
  return 0
}
