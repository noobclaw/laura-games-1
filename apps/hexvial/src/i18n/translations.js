export const codes = ['en','zh-Hans','zh-Hant','ja','ko','de','fr','es','pt-BR','it']
export const names = ['English','简体中文','繁體中文','日本語','한국어','Deutsch','Français','Español','Português','Italiano']
const rows = `
iap_unlock|Unlock Full Game|解锁完整版|解鎖完整版|完全版を解放|전체 게임 잠금 해제|Vollversion freischalten|Débloquer le jeu complet|Desbloquear juego completo|Desbloquear jogo completo|Sblocca il gioco completo
iap_tag|Act 1 Free · Zero Ads|第1幕免费 · 零广告|第1幕免費 · 零廣告|第1幕は無料 · 広告なし|1막 무료 · 광고 없음|Akt 1 gratis · Keine Werbung|Acte 1 gratuit · Sans pub|Acto 1 gratis · Sin anuncios|Ato 1 grátis · Sem anúncios|Atto 1 gratis · Senza pubblicità
iap_desc|Act 1 is free forever with zero ads. One purchase unlocks Acts 2–4, the True Ending, Daily Duel, Endless Mode and Ascension 1–10.|第1幕永久免费，零广告。一次购买即可解锁第2–4幕、真结局、每日对决、无尽模式和进阶1–10级。|第1幕永久免費，零廣告。購買一次即可解鎖第2–4幕、真結局、每日對決、無盡模式和進階1–10級。|第1幕はずっと無料、広告なし。一度の購入で第2～4幕、真の結末、デイリー対決、無限モード、昇格1～10を解放できます。|1막은 광고 없이 평생 무료입니다. 한 번 구매하면 2~4막, 진정한 결말, 일일 결투, 무한 모드, 승급 1~10단계가 열립니다.|Akt 1 bleibt für immer gratis und werbefrei. Ein einmaliger Kauf schaltet Akt 2–4, das wahre Ende, das tägliche Duell, den Endlosmodus und Aufstieg 1–10 frei.|L’acte 1 reste gratuit à vie et sans pub. Un seul achat débloque les actes 2 à 4, la fin véritable, le duel du jour, le mode infini et l’ascension 1 à 10.|El acto 1 es gratis para siempre y sin anuncios. Un solo pago desbloquea los actos 2–4, el final verdadero, el duelo diario, el modo infinito y el ascenso 1–10.|O ato 1 é grátis para sempre, sem anúncios. Uma única compra libera os atos 2–4, o final verdadeiro, o duelo diário, o modo infinito e a ascensão 1–10.|L’atto 1 è gratis per sempre, senza pubblicità. Un solo acquisto sblocca gli atti 2–4, il vero finale, il duello giornaliero, la modalità infinita e l’ascesa 1–10.
iap_buy|Unlock Forever|一次永久解锁|一次永久解鎖|永久に解放|영구 잠금 해제|Dauerhaft freischalten|Débloquer à vie|Desbloquear para siempre|Desbloquear para sempre|Sblocca per sempre
iap_restore|Restore Purchases|恢复购买|回復購買項目|購入を復元|구매 복원|Käufe wiederherstellen|Restaurer les achats|Restaurar compras|Restaurar compras|Ripristina acquisti
iap_replay|Replay Act 1|重玩第1幕|重玩第1幕|第1幕をやり直す|1막 다시 하기|Akt 1 erneut spielen|Rejouer l’acte 1|Repetir el acto 1|Jogar o ato 1 de novo|Rigioca l’atto 1
iap_owned|Full Game Unlocked|已解锁完整版|已解鎖完整版|完全版解放済み|전체 게임 잠금 해제됨|Vollversion freigeschaltet|Jeu complet débloqué|Juego completo desbloqueado|Jogo completo desbloqueado|Gioco completo sbloccato
iap_busy|Connecting to App Store…|正在连接商店…|正在連線至商店…|ストアに接続中…|스토어에 연결 중…|Verbindung zum App Store…|Connexion à l’App Store…|Conectando al App Store…|Conectando à App Store…|Connessione all’App Store…
iap_ok|Full Game Unlocked!|完整版已解锁！|完整版已解鎖！|完全版を解放しました！|전체 게임이 열렸습니다!|Vollversion freigeschaltet!|Jeu complet débloqué !|¡Juego completo desbloqueado!|Jogo completo desbloqueado!|Gioco completo sbloccato!
iap_none|No previous purchase found|未找到可恢复的购买记录|找不到可回復的購買紀錄|購入履歴がありません|이전 구매 내역이 없습니다|Kein früherer Kauf gefunden|Aucun achat trouvé|No se encontraron compras|Nenhuma compra encontrada|Nessun acquisto trovato
iap_pending|Purchase pending approval|购买待审批|購買等待核准|購入の承認待ちです|구매 승인 대기 중|Kauf wartet auf Freigabe|Achat en attente d’autorisation|Compra pendiente de aprobación|Compra aguardando aprovação|Acquisto in attesa di approvazione
iap_err|Unable to complete purchase. Try again.|购买未完成，请重试。|購買未完成，請重試。|購入できませんでした。もう一度お試しください。|구매하지 못했습니다. 다시 시도하세요.|Kauf fehlgeschlagen. Bitte erneut versuchen.|Achat impossible. Réessayez.|No se pudo completar la compra. Reinténtalo.|Não foi possível concluir a compra. Tente de novo.|Acquisto non riuscito. Riprova.
play|PLAY|开始游戏|開始遊戲|プレイ|시작|SPIELEN|JOUER|JUGAR|JOGAR|GIOCA
resume|RESUME|继续游戏|繼續遊戲|つづき|계속|WEITER|REPRENDRE|SEGUIR|CONTINUAR|RIPRENDI
daily|Daily|每日挑战|每日挑戰|デイリー|일일|Täglich|Défi du jour|Diario|Diário|Sfida
relics|Relics|遗物|遺物|秘宝|유물|Relikte|Reliques|Reliquias|Relíquias|Reliquie
endless|Endless|无尽|無盡|無限|무한|Endlos|Infini|Infinito|Infinito|Infinito
tutorial|How to play|玩法说明|玩法說明|遊び方|게임 방법|Spielregeln|Règles|Cómo jugar|Como jogar|Come si gioca
settings|Settings|设置|設定|設定|설정|Optionen|Réglages|Ajustes|Ajustes|Impostazioni
language|Language|语言|語言|言語|언어|Sprache|Langue|Idioma|Idioma|Lingua
privacy|Privacy policy|隐私政策|隱私政策|プライバシー|개인정보 처리방침|Datenschutz|Confidentialité|Privacidad|Privacidade|Privacy
itch_ios|iOS App Store|获取 iOS 版|取得 iOS 版|iOS 版を入手|iOS 버전 받기|iOS-Version laden|Version iOS|Versión para iOS|Versão para iOS|Versione iOS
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
intro0|Mind the cogs! I just oiled them.|小心齿轮！我刚上过油。|小心齒輪！我剛上過油。|歯車に触るなよ。油を差したばかりだ！|톱니 조심해! 막 기름칠했어.|Vorsicht, die Zahnräder sind frisch geölt!|Gaffe aux rouages, je viens de les huiler !|¡Cuidado con los engranajes recién engrasados!|Cuidado! Acabei de lubrificar as engrenagens.|Occhio agli ingranaggi! Li ho appena oliati.
smug0|Ha! Who needs a manual?|嘿！谁还看说明书啊？|嘿！誰還看說明書啊？|へへっ、説明書なんて要るかい！|하! 설명서가 왜 필요해?|Ha! Wer braucht schon eine Anleitung?|Ha ! Pas besoin de mode d’emploi !|¡Ja! ¿Quién necesita un manual?|Ha! Quem precisa de manual?|Ah! A chi serve il manuale?
hit0|Ow! That was my good eye!|哎哟！那是我好使的那只眼！|哎喲！那是我好使的那隻眼！|痛っ！見える方の目だぞ！|악! 그쪽은 잘 보이는 눈인데!|Au! Das war mein gutes Auge!|Aïe ! C’était mon bon œil !|¡Ay! ¡Ese era mi ojo bueno!|Ai! Esse era meu olho bom!|Ahi! Era il mio occhio buono!
low0|Quick, where’s my spare spring?|快，我的备用发条呢？|快，我的備用發條呢？|替えのゼンマイはどこだっけ？|내 여분 태엽 어디 갔지?|Wo ist bloß meine Ersatzfeder?|Vite, mon ressort de rechange !|¿Dónde dejé el muelle de repuesto?|Cadê minha mola reserva?|Dov’è la molla di scorta?
defeat0|You win. If you find a screw, it’s mine.|你赢了。捡到螺丝记得还我。|你贏了。撿到螺絲記得還我。|負けたよ。ネジを拾ったら返してね。|네가 이겼어. 나사 주우면 돌려줘.|Du gewinnst. Falls du eine Schraube findest, die ist von mir.|Tu gagnes. Si tu trouves une vis, elle est à moi.|Ganaste. Si encuentras un tornillo, es mío.|Você ganhou. Se achar um parafuso, é meu.|Hai vinto. Se trovi una vite, è mia.
taunt0|You’re rattling worse than my cart!|你抖得比我的破车还厉害！|你抖得比我的破車還厲害！|僕の荷車よりガタガタだね！|내 수레보다 더 덜덜 떠네!|Du klapperst mehr als mein Karren!|Tu trembles plus que ma carriole !|¡Tiemblas más que mi carro!|Você treme mais que minha carroça!|Tremi più del mio carretto!
intro1|I read your fate in the dregs.|杯底残渣里，写着你的命数。|杯底殘渣裡，寫著你的命數。|杯の澱に、あなたの運命が見えるわ。|잔 밑 찌꺼기에 그대의 끝이 보이는군요.|Im Bodensatz lese ich dein Schicksal.|Je lis ton destin au fond du verre.|Leo tu destino en los posos.|Leio seu destino no fundo da taça.|Leggo il tuo destino nei fondi.
smug1|Right on cue, little star.|分秒不差，小星星。|分秒不差，小星星。|時間どおりね、小さな星。|때맞춰 왔군요, 작은 별.|Pünktlich, mein Sternchen.|Pile à l’heure, petite étoile.|Puntual como siempre, estrellita.|Bem na hora, estrelinha.|Puntuale, stellina.
hit1|That moon was a decoy!|那轮月亮竟是幻影！|那輪月亮竟是幻影！|あの月は幻だったの？|저 달이 눈속임이었다니!|Dieser Mond war nur ein Trugbild!|Cette lune était un leurre !|¡Esa luna era un espejismo!|Aquela lua era uma ilusão!|Quella luna era un miraggio!
low1|An eclipse? Tonight of all nights?|月蚀？偏偏是今夜？|月蝕？偏偏是今夜？|月食ですって？ よりによって今夜？|월식이라니, 하필 오늘 밤에?|Eine Finsternis? Ausgerechnet heute?|Une éclipse ? Ce soir, vraiment ?|¿Un eclipse? ¿Justo esta noche?|Um eclipse? Logo esta noite?|Un’eclissi? Proprio stanotte?
defeat1|One star escaped my charts. You.|我的星图漏了一颗星。是你。|我的星圖漏了一顆星。是你。|星図にない星が一つ。あなたよ。|별자리에서 별 하나를 놓쳤군요. 바로 그대예요.|Ein Stern fehlte auf meiner Karte. Du.|Il manquait une étoile sur ma carte. Toi.|Faltaba una estrella en mi mapa. Tú.|Faltou uma estrela no meu mapa. Você.|Alla mia mappa mancava una stella. Tu.
taunt1|Your constellation is fading.|你的星座，快要熄灭了。|你的星座，快要熄滅了。|あなたの星座が消えかけてるわ。|그대의 별자리가 희미해지네요.|Dein Sternbild verblasst.|Ta constellation pâlit.|Tu constelación se apaga.|Sua constelação está se apagando.|La tua costellazione si spegne.
intro2|Let’s see what you’re forged from!|让我瞧瞧你是哪块料！|讓我瞧瞧你是哪塊料！|どれ、お前の鋼を試してやろう！|어디, 얼마나 단단한지 보자고!|Mal sehen, aus welchem Stahl du bist!|Voyons de quel métal tu es fait !|¡Veamos de qué metal estás hecho!|Vamos ver de que aço você é feito!|Vediamo di che tempra sei!
smug2|Hear that anvil sing!|听，铁砧在唱歌！|聽，鐵砧在唱歌！|聞け、金床が歌っとるぞ！|들리나? 모루가 노래한다!|Hörst du den Amboss singen?|Écoute chanter l’enclume !|¡Oye cómo canta el yunque!|Ouça a bigorna cantar!|Senti come canta l’incudine!
hit2|Hotter than it looks!|嘶，比看着烫！|嘶，比看著燙！|熱っ！見かけによらんな！|앗 뜨거! 보기와 다르군!|Heißer als gedacht!|Ça chauffe plus que prévu !|¡Quema más de lo que parece!|Mais quente do que parece!|Scotta più di quanto sembri!
low2|Now the forge is hot enough!|好！这炉火才够劲！|好！這爐火才夠勁！|やっと炉が温まったわい！|이제야 화로가 달아올랐군!|Jetzt glüht die Esse richtig!|Enfin, la forge est à point !|¡Ahora sí arde la fragua!|Agora sim a forja esquentou!|Ora sì che la forgia scotta!
defeat2|You broke my hammer. Keep the steel.|锤子都叫你砸断了。这块钢，归你。|錘子都叫你砸斷了。這塊鋼，歸你。|わしの槌を砕くとはな。鋼は持っていけ。|내 망치를 부수다니. 강철은 자네 몫일세.|Mein Hammer ist entzwei. Der Stahl gehört dir.|Tu as brisé mon marteau. Garde l’acier.|Rompiste mi martillo. Quédate el acero.|Quebrou meu martelo. Pode ficar com o aço.|Hai spezzato il mio martello. Tieni l’acciaio.
taunt2|One more blow and you’ll crack!|再来一锤，你就裂了！|再來一錘，你就裂了！|あと一打で真っ二つだ！|한 방이면 쩍 갈라지겠군!|Noch ein Schlag und du brichst!|Un coup de plus et tu craques !|¡Otro golpe y te partes en dos!|Mais um golpe e você racha!|Un altro colpo e vai in pezzi!
intro3|Every soul has a boiling point.|每个灵魂都有沸点。|每個靈魂都有沸點。|魂にも沸点がある。|영혼에도 끓는점이 있지.|Jede Seele hat einen Siedepunkt.|Toute âme a son point d’ébullition.|Toda alma tiene un punto de ebullición.|Toda alma tem um ponto de ebulição.|Ogni anima ha un punto di ebollizione.
smug3|A perfect reaction.|反应，分毫不差。|反應，分毫不差。|完璧な反応だ。|완벽한 반응이군.|Eine perfekte Reaktion.|Réaction parfaite.|Una reacción perfecta.|Uma reação perfeita.|Una reazione perfetta.
hit3|An impurity in my formula?|我的配方里竟有杂质？|我的配方裡竟有雜質？|私の調合に不純物だと？|내 배합에 불순물이?|Ein Fremdstoff in meiner Mixtur?|Une impureté dans ma formule ?|¿Una impureza en mi fórmula?|Uma impureza na minha fórmula?|Un’impurità nella mia formula?
low3|Then I shall burn my own soul.|那就以我的灵魂为薪。|那就以我的靈魂為薪。|ならば我が魂を燃やそう。|그렇다면 내 영혼을 태우겠다.|Dann verbrenne ich meine eigene Seele.|Alors je brûlerai ma propre âme.|Entonces quemaré mi propia alma.|Então queimarei minha própria alma.|Allora brucerò la mia stessa anima.
defeat3|I spent a lifetime distilling immortality. You poured it away in a single night.|我穷尽一生提炼永生，你却用一夜将它倒尽。|我窮盡一生提煉永生，你卻用一夜將它倒盡。|生涯をかけて蒸留した不死を、お前は一夜で流し去った。|평생을 바쳐 불멸을 증류했건만, 네가 하룻밤에 다 쏟아 버렸구나.|Ein Leben lang destillierte ich Unsterblichkeit. In einer Nacht hast du sie vergossen.|J’ai passé ma vie à distiller l’immortalité. Tu l’as répandue en une nuit.|Pasé la vida destilando la inmortalidad. Tú la derramaste en una sola noche.|Passei a vida destilando a imortalidade. Você a derramou em uma só noite.|Una vita per distillare l’immortalità. Tu l’hai versata via in una notte.
taunt3|Your pulse is counting down.|你的脉搏在倒数。|你的脈搏在倒數。|その鼓動が残り時間を刻む。|네 맥박이 끝을 알리는군.|Dein Puls zählt die Sekunden.|Ton pouls égrène tes dernières secondes.|Tu pulso marca la cuenta atrás.|Seu pulso marca a contagem regressiva.|Il tuo battito scandisce la fine.
pact|The Midnight Pact|暗夜酒馆契约|暗夜酒館契約|真夜中の契約|한밤의 서약|Mitternachtspakt|Le pacte de minuit|El pacto de medianoche|Pacto da meia-noite|Il patto di mezzanotte
oath|By moonlight I pledge to face four masters and carry the last flame home.|今夜以月为证，我愿挑战四位大师，带最后一缕心火归来。|今夜以月為證，我願挑戰四位大師，帶最後一縷心火歸來。|月に誓う。四人の達人に挑み、最後の炎を故郷へ持ち帰ると。|달빛 아래 맹세한다. 네 명의 대가에게 도전해 마지막 불꽃을 되찾아 오리라.|Im Mondlicht schwöre ich, vier Meistern zu trotzen und die letzte Flamme heimzutragen.|Sous la lune, je jure de défier quatre maîtres et de ramener la dernière flamme au foyer.|Bajo la luna juro desafiar a cuatro maestros y llevar la última llama a casa.|Sob a lua, juro desafiar quatro mestres e levar a última chama para casa.|Al chiaro di luna giuro di sfidare quattro maestri e riportare a casa l’ultima fiamma.
chooseSeal|Choose your seal|选择炼金徽记|選擇煉金徽記|紋章を選ぶ|인장 선택|Wähle dein Siegel|Choisissez votre sceau|Elige tu sello|Escolha seu selo|Scegli il tuo sigillo
seal0|Starweaver|织星者|織星者|星紡ぎ|별을 엮는 자|Sternenweber|Tisseur d’astres|Tejeestrellas|Tecelão de astros|Tessitore di stelle
seal1|Moonwarden|守月人|守月人|月の番人|달의 수호자|Mondwächter|Gardien de la lune|Guardián lunar|Guardião lunar|Custode lunare
seal2|Flamekeeper|执火使|執火使|火守り|불꽃지기|Flammenhüter|Gardien du feu|Guardián del fuego|Guardião do fogo|Custode del fuoco
seal3|Thornbinder|缚棘师|縛棘師|茨使い|가시술사|Dornenbinder|Maître des ronces|Tejeespinas|Mestre dos espinhos|Signore dei rovi
skipPact|Skip|跳过|跳過|スキップ|건너뛰기|Überspringen|Passer|Omitir|Pular|Salta
sealPact|Seal the pact|按下火漆封印|按下火漆封印|封蝋を押す|인장 찍기|Pakt besiegeln|Sceller le pacte|Sellar el pacto|Selar o pacto|Sigilla il patto
ending|True Ending|真结局|真結局|真の結末|진정한 결말|Wahres Ende|Fin véritable|Final verdadero|Final verdadeiro|Vero finale
grand|Grand Alchemist|炼金大公|煉金大公|錬金大公|연금 대공|Großalchemist|Grand alchimiste|Gran alquimista|Grande alquimista|Grande alchimista
epilogue|At dawn you tip the last flame into the tavern hearth. For the first time in a hundred years, the valley wakes to warm bread.|破晓时，你将最后一缕心火送入酒馆壁炉。百年来，山谷第一次在热面包的香气中醒来。|破曉時，你將最後一縷心火送入酒館壁爐。百年來，山谷第一次在熱麵包的香氣中醒來。|夜明け、最後の炎を酒場の炉にくべた。百年ぶりに、谷は焼きたてのパンの香りで目を覚ます。|새벽녘, 당신은 마지막 불꽃을 선술집 화덕에 옮긴다. 백 년 만에 처음으로 계곡이 갓 구운 빵 냄새에 깨어난다.|Bei Tagesanbruch trägst du die letzte Flamme zum Herd der Schenke. Nach hundert Jahren weckt der Duft von frischem Brot das Tal.|À l’aube, tu déposes la dernière flamme dans l’âtre de la taverne. Après cent ans, la vallée s’éveille enfin au parfum du pain chaud.|Al alba dejas la última llama en el hogar de la taberna. Por primera vez en cien años, el valle despierta con olor a pan caliente.|Ao amanhecer, você leva a última chama ao forno da taverna. Pela primeira vez em cem anos, o vale acorda com o cheiro de pão quentinho.|All’alba porti l’ultima fiamma al focolare della taverna. Per la prima volta in cent’anni la valle si sveglia al profumo del pane caldo.
unlockedTier|Ascension # unlocked|已解锁进阶 #|已解鎖進階 #|昇格 # 解放|승급 # 해금|Aufstieg # freigeschaltet|Ascension # débloquée|Ascenso # desbloqueado|Ascensão # desbloqueada|Ascesa # sbloccata
secret|Tenfold Ascension · The Undying Flame|十重进阶 · 不灭心火|十重進階 · 不滅心火|十段昇格・不滅の炎|승급 10단계 · 불멸의 불꽃|Zehn Aufstiege · Ewige Flamme|Dix ascensions · Flamme éternelle|Diez ascensos · Llama inmortal|Dez ascensões · Chama imortal|Dieci ascese · Fiamma immortale
soulLock|Soul Locked!|心火禁锢！|心火禁錮！|魂の封印！|영혼 봉인!|Seelensperre!|Âme scellée !|¡Alma sellada!|Alma selada!|Anima sigillata!
noHeal|Healing sealed|禁锢期间无法回血|禁錮期間無法回血|回復不可|회복 불가|Heilung gesperrt|Soins bloqués|Curación bloqueada|Cura bloqueada|Cure bloccate
rule0|Fair Play|公平酒馆|公平酒館|正々堂々|정정당당|Fairplay|Jeu loyal|Juego limpio|Jogo limpo|Gioco leale
rule1|Astral|星辉映照|星輝映照|星の光|별빛|Astral|Astres|Astral|Astral|Astrale
rule2|Forge|烈火熔炉|烈火熔爐|灼熱炉|용광로|Esse|Forge|Forja|Forja|Forgia
rule3|Arcane|秘法终局|秘法終局|秘術|비전|Arkan|Arcanes|Arcano|Arcano|Arcano
law0|Hex hurts · Drink Elixir to act again|紫焰扣血，自己喝甘露再行动|紫焰扣血，自己喝甘露再行動|呪薬でダメージ、霊薬を飲むと再行動|저주는 피해 · 영약을 마시면 한 번 더|Fluch schadet · Elixier trinken für Extrazug|Sort nocif · Boire l’élixir pour rejouer|Maleficio daña · Bebe elixir y repite|Feitiço causa dano · Beba elixir e repita|Maleficio ferisce · Bevi elisir e rigioca
law1|✦ Drink or force to draw an item|✦ 饮用或强喂，行动者抽 1 件道具|✦ 飲用或強餵，行動者抽 1 件道具|✦ 飲んでも飲ませても道具＋1|✦ 마시거나 먹이면 아이템 +1|✦ Trinken oder einflößen für 1 Gegenstand|✦ Boire ou faire boire donne 1 objet|✦ Bebe u obliga a beber y roba 1 objeto|✦ Beba ou force a beber e ganhe 1 item|✦ Bevi o fai bere per ottenere 1 oggetto
law2|🔥 Hex +1 damage · Elixir +1 Ward|🔥 紫焰伤害 +1，甘露使饮者护符 +1|🔥 紫焰傷害 +1，甘露使飲者護符 +1|🔥 呪薬ダメージ＋1・霊薬で護符＋1|🔥 저주 피해 +1 · 영약 수호 +1|🔥 Fluch +1 Schaden · Elixier +1 Schutz|🔥 Sort +1 dégât · Élixir +1 garde|🔥 Maleficio +1 daño · Elixir +1 escudo|🔥 Feitiço +1 dano · Elixir +1 escudo|🔥 Maleficio +1 danno · Elisir +1 egida
law3|✦ Draw 1 item · 🔥 Hex +1 damage / Elixir +1 Ward|✦ 行动者抽 1 件道具 · 🔥 紫焰伤害或甘露护符 +1|✦ 行動者抽 1 件道具 · 🔥 紫焰傷害或甘露護符 +1|✦ 道具＋1・🔥 呪薬ダメージか霊薬の護符＋1|✦ 아이템 +1 · 🔥 저주 피해 또는 영약 수호 +1|✦ 1 Gegenstand · 🔥 +1 Schaden oder Schutz|✦ 1 objet · 🔥 +1 dégât ou garde|✦ 1 objeto · 🔥 +1 daño o escudo|✦ 1 item · 🔥 +1 dano ou escudo|✦ 1 oggetto · 🔥 +1 danno o egida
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
