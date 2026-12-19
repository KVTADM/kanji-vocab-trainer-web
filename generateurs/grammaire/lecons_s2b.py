from lec import *
L('s2-c05', "L'impératif (書け) et le prohibitif (書くな) sont des ordres très directs : panneaux, sport, urgence, entre hommes très proches. かもしれない exprime une simple possibilité : « peut-être ».", [
 P("Impératif et prohibitif", "Impératif : groupe 1 u → e (書け, 急げ), groupe 2 る → ろ (食べろ), する → しろ, 来る → 来い (こい). Prohibitif : dictionnaire + な (走るな).",
   (['Verbe', 'Impératif', 'Prohibitif'], [['書く', '書け', '書くな'], ['止まる', '止まれ', '止まるな'], ['食べる', '食べろ', '食べるな'], ['する', 'しろ', 'するな'], ['来る', '来い (こい)', '来るな']]),
   [('止まれ！', 'Stop ! (panneau)'), ('危ないから、ここで遊ぶな。', 'C’est dangereux, ne jouez pas ici.')],
   ["Dans la vie courante, on préfère 〜てください ou 〜ないでください : l'impératif peut être très brutal."]),
 P("かもしernai", "", None, []),
], ["Impératif : u → e, る → ろ, しろ, こい. Prohibitif : dictionnaire + な.", "かもしれない : peut-être (nom et な-adj sans だ)."],
[('降る___。', "Possibilité : forme neutre + かもしれません, « il va peut-être pleuvoir »."), ('病気___しれ', "Nom + かもしれません, sans だ : 病気かもしれません."), ('本当___しれない', "Nom + かもしれない : 本当かもしれない."),
 ('遅れる___から', "かもしれない + から : comme le train sera peut-être en retard."), ('忘れた___。', "Possibilité au passé : 忘れたかもしれません."),
 ('危ない！___', "Impératif de 止まる (groupe 1) : る → れ, 止まれ !"), ('車を___', "Prohibitif : dictionnaire 止める + な, « ne vous garez pas »."), ('早く___！', "Impératif de 急ぐ : ぐ → げ, 急げ !")])
LECONS['s2-c05']['points'][1] = P("かもしれない : peut-être", "Après la forme neutre d'un verbe ou d'un adjectif en い ; après un nom ou un な-adj, sans だ. Poli : かもしれません. La probabilité est d'environ 50 %, moins sûre que でしょう.", None,
   [('明日は雪が降るかもしれません。', 'Il va peut-être neiger demain.'), ('あの人は先生かもしれない。', 'Cette personne est peut-être professeur.')],
   ["Jamais 先生だかもしれない : pas de だ devant かもしれない."])

L('s2-c06', "Trois mots pour situer une action : はず (ça devrait être ainsi, par raisonnement), ところ (le moment précis de l'action), ばかり (juste après, ou « rien que »).", [
 P("はずだ : normalement", "Une conclusion logique à partir de ce qu'on sait. はずがない = c'est impossible. Nom + のはず, な-adj + なはず.", None,
   [('彼は十年も日本にいたから、日本語が上手なはずです。', 'Il a vécu dix ans au Japon, il doit bien parler japonais.'), ('彼が負けるはずはない。', 'Il ne peut pas perdre.')]),
 P("ところだ : le moment de l'action", "La forme du verbe devant ところ dit où on en est.",
   (['Forme', 'Sens', 'Exemple'], [['dictionnaire + ところ', 'sur le point de', '今から出かけるところです'], ['〜ている + ところ', 'en train de', '今、食べているところです'], ['〜た + ところ', 'venir (tout juste) de', '今、着いたところです']]),
   [('ちょうど君のことを話していたところだ。', 'On était justement en train de parler de toi.')]),
 P("ばかり : juste après, et « rien que »", "〜たばかり : venir de (le temps écoulé paraît court, même s'il s'agit de semaines). Nom + ばかり ou 〜てばかりいる : ne faire que, rien que.", None,
   [('この靴は先週買ったばかりです。', 'J’ai acheté ces chaussures la semaine dernière (elles sont toutes neuves).'), ('弟は漫画ばかり読んでいます。', 'Mon petit frère ne lit que des mangas.')],
   ["たところ = l'instant même ; たばかり = récemment, selon mon ressenti."]),
], ["はずだ : normalement ; はずがない : impossible.", "dict. + ところ sur le point, ている + ところ en train, た + ところ venir de.", "たばかり : venir de ; ばかり : rien que."],
[('届く___です', "Déduction : d'après ce qu'on sait, le colis devrait arriver demain (はず)."), ('上手な___です', "な-adj + なはず : il doit bien parler, il a vécu dix ans au Japon."), ('ある___なのに', "はずなのに : il devrait y être, et pourtant non."),
 ('そんな___はありません', "そんなはずはない : c'est impossible."), ('出かける___です', "Dictionnaire + ところ : sur le point de sortir."), ('食べている___です', "〜ている + ところ : en train de manger."),
 ('駅に着いた___です', "〜た + ところ : je viens tout juste d'arriver."), ('来た___なので', "〜たばかり : je viens d'arriver au Japon (récemment)."), ('ゲーム___し', "Nom + ばかり : il ne fait que jouer."),
 ('甘い物___食べ', "Nom + ばかり : ne mange que des sucreries."), ('買った___の傘', "たばかり + の + nom : le parapluie que je venais d'acheter."), ('思っていた___です', "〜ていた + ところ : j'étais justement en train de penser à t'appeler."),
 ('来ない___がない', "はずがない : il est impossible qu'elle ne vienne pas."), ('泣いて___いないで', "〜てばかりいる : ne faire que pleurer."), ('始まった___です', "Déduction : à cette heure, la réunion a dû commencer (はず).")])

L('s2-c07', "〜てある décrit un état laissé exprès par quelqu'un (la fenêtre a été ouverte). 〜ておく dit qu'on fait quelque chose à l'avance, ou qu'on laisse les choses en l'état.", [
 P("〜てある : un état voulu", "Verbe transitif en て + ある. La chose prend が : 窓が開けてある (quelqu'un l'a ouverte, et elle est restée ouverte).", None,
   [('壁にカレンダーがかけてあります。', 'Un calendrier est accroché au mur.'), ('もう切符は買ってあります。', 'Les billets sont déjà achetés.')],
   ["Comparer : 窓が開いている (simple état) / 窓が開けてある (quelqu'un l'a ouverte exprès)."]),
 P("〜ておく : à l'avance, ou laisser tel quel", "Forme en て + おく. Préparation (旅行の前に調べておく) ou laisser une situation telle quelle (開けておいてください). À l'oral : 〜とく (買っとく).", None,
   [('お客さんが来る前に、部屋を掃除しておきます。', 'Je nettoie la pièce avant l’arrivée des invités.'), ('そのままにしておいてください。', 'Laissez-le comme ça, s’il vous plaît.')]),
], ["〜てある : état résultant d'une action voulue (が).", "〜ておく : faire à l'avance, laisser tel quel (〜とく à l'oral)."],
[('はって___', "〜てある : la carte a été collée au mur (état voulu)."), ('飾って___', "〜てある : quelqu'un a mis des fleurs, elles y sont."), ('買って___', "〜ておく : acheter les boissons à l'avance, avant la fête."),
 ('予約して___', "〜ておく : réserver à l'avance, avant le voyage."), ('名前はもう書いて___', "〜てある : le nom est déjà écrit (état)."), ('戻して___ください', "〜ておく : remets-le à sa place (et laisse-le là)."),
 ('開けて___ください', "〜ておく : laisse la fenêtre ouverte."), ('冷やして___', "〜てある : la bière a été mise au frais (état prêt)."), ('読んで___ください', "〜ておく : lire à l'avance, avant le cours."),
 ('かけて___', "〜てある : la porte a été fermée à clé (état)."), ('コピーして___', "てあります (état prêt) ou ておきました (fait à l'avance)."), ('置いて___', "〜ておく : laisse-le là, je le lirai plus tard."),
 ('注文して___', "〜てある : le gâteau est déjà commandé."), ('セットして___', "〜ておく : régler le réveil à l'avance."), ('何と書いて___', "〜てある : qu'est-ce qui est écrit au tableau ?")])

L('s2-c08', "〜てみる veut dire « essayer pour voir ». 〜てしまう dit qu'une action est complètement terminée, ou qu'elle est arrivée malgré soi (regret). À l'oral, 〜てしまう devient 〜ちゃう.", [
 P("〜てみる : essayer", "Forme en て + みる, qui se conjugue comme 見る (みたい, みてください, みましょう…). On découvre le résultat en le faisant.", None,
   [('この料理、食べてみてください。', 'Goûtez ce plat, pour voir.'), ('一度富士山に登ってみたいです。', 'J’aimerais essayer de monter au Fuji une fois.')]),
 P("〜てしまう : complètement, ou malheureusement", "Forme en て + しまう. Deux sens : action menée jusqu'au bout (全部読んでしまった) ou action regrettée (財布を忘れてしまった). Oral : 〜ちゃう / 〜じゃう (忘れちゃった, 飲んじゃった).",
   (['Écrit', 'Oral'], [['食べてしまった', '食べちゃった'], ['読んでしまった', '読んじゃった'], ['なくしてしまった', 'なくしちゃった']]),
   [('バスに手袋を忘れてしまいました。', 'J’ai oublié mes gants dans le bus (zut).'), ('宿題はもう全部やってしまった。', 'J’ai déjà fini tous mes devoirs.')]),
], ["〜てみる : essayer pour voir (〜てみたい, 〜てみてください).", "〜てしまう : terminé, ou regret ; oral 〜ちゃう / 〜じゃう."],
[('着て___もいい', "〜てみる : essayer le vêtement (着てみてもいいですか)."), ('行って___たい', "〜てみたい : j'aimerais essayer d'y aller."), ('食べて___ください', "〜てみてください : goûte pour voir."),
 ('聞いて___たら', "〜てみたらどうですか : et si tu essayais de demander ?"), ('全部やって___', "〜てしまう : complètement fini."), ('傘を忘れて___', "〜てしまう : oubli regretté."),
 ('割って___', "〜てしまう : j'ai cassé la tasse (malheureusement)."), ('読んで___', "〜てしまう : j'ai lu le livre jusqu'au bout en un jour."), ('遅刻して___', "〜てしまう : en retard, malgré moi."),
 ('なくし___', "Oral : なくしてしまった → なくしちゃった."), ('行って___ましょう', "〜てみましょう : essayons d'aller dans ce restaurant."), ('全部食べ___', "Oral : 食べてしまった → 食べちゃった."),
 ('書いて___ました', "〜てみました : j'ai essayé d'écrire."), ('ひいて___よ', "〜てしまう : tu vas attraper froid (conséquence non voulue)."), ('やって___と', "〜てみると : en essayant, j'ai vu que c'était simple.")])
