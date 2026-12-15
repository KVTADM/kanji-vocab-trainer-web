from lib import *
section('s4', 'Semestre 4 (L2)', 'cursus', 'Fascicule de grammaire L2, semestre 4 : japonais formel et académique')
t = theme('s4-t1', 'Académique 1 · Style である, cause, conséquence')
conj(t, "Style である : です→である, でした→であった, ではありません→ではない, でしょう→であろう ; les adjectifs en い restent tels quels (高いです→高い).", [
 ('学生です','がくせいです','Style écrit (である)','学生である','がくせいである','être étudiant'),
 ('静かです','しずかです','Style écrit (である)','静かである','しずかである','être calme'),
 ('学生でした','がくせいでした','Style écrit (である)','学生であった','がくせいであった',"avoir été étudiant"),
 ('学生ではありません','がくせいではありません','Style écrit (である)','学生ではない','がくせいではない',"ne pas être étudiant"),
 ('問題でしょう','もんだいでしょう','Style écrit (である)','問題であろう','もんだいであろう',"ce doit être un problème"),
 ('高いです','たかいです','Style écrit (である)','高い','たかい','être élevé')])
cloze(t, 'Cause, conséquence, questions', "Cause : なぜなら〜からである, 〜ため. Conséquence : したがって, そのため. Démonstratifs : 前者 / 後者, 以上. Question rhétorique : 〜だろうか, 〜のではないだろうか.", [
 ('人口が減少している。___、労働力が不足している。','そのため/したがって',"La population diminue. C'est pourquoi la main-d'œuvre manque."),
 ('この結果は重要である。___、従来の説を否定するからである。','なぜなら',"Ce résultat est important, car il contredit la théorie admise."),
 ('雨の___、試合は中止された。','ため','Le match a été annulé en raison de la pluie.'),
 ('AとBを比べると、___の方が効果的である。','ぜんしゃ/こうしゃ',"Si l'on compare A et B, le premier (ou le second) est plus efficace."),
 ('___の理由から、本研究ではこの方法を用いる。','いじょう',"Pour les raisons exposées ci-dessus, cette étude emploie cette méthode."),
 ('この方法は本当に有効なのだろう___。','か','Cette méthode est-elle réellement efficace ?'),
 ('この考え方は誤っているのではない___ろうか。','だ',"Cette façon de penser n'est-elle pas erronée ?"),
 ('条件が同じなら、結果も同じになるはずである。___、実際には異なっていた。','しかし','À conditions égales, le résultat devrait être identique. Pourtant, il a été différent.'),
 ('以上のことから、次のように結論___ことができる。','づける',"D'après ce qui précède, on peut conclure ainsi.")])
t = theme('s4-t2', 'Académique 2 · Exposer un sujet')
cloze(t, 'Exposer et développer un sujet', "Introduire : 本稿では〜について論じる. Objectif : 〜を目的とする. Antécédents : 先行研究では. Définir : 〜とは〜を指す. Catégoriser : 〜に分けられる. Méthode : 〜を対象に.", [
 ('本稿では、日本の少子化___論じる。','について',"Dans cet article, nous traitons de la baisse de la natalité au Japon."),
 ('本研究は、その原因を明らかにすること___目的とする。','を',"Cette étude a pour objectif d'en éclaircir les causes."),
 ('先行研究___、この点はまだ議論されていない。','では','Les travaux antérieurs n\'ont pas encore discuté ce point.'),
 ('「若者言葉」とは、若い世代が使う言葉___指す。','を',"Le « wakamono kotoba » désigne le langage des jeunes générations."),
 ('調査は大学生百人___対象に行った。','を',"L'enquête a été menée auprès de cent étudiants."),
 ('日本語の敬語は、尊敬語、謙譲語、丁寧語の三つに___。','わけられる','Le keigo se divise en trois catégories : sonkeigo, kenjôgo et teineigo.'),
 ('ここで問題に___のは、方言の扱いである。','なる',"Ce qui pose problème ici, c'est le traitement des dialectes."),
 ('まず、調査の方法___述べる。','について',"Nous exposerons d'abord la méthode de l'enquête."),
 ('次に、結果を分析し、考察___加える。','を','Nous analyserons ensuite les résultats et les commenterons.'),
 ('AとBの違いは、主に次の二点に___。','まとめられる',"Les différences entre A et B se résument principalement à deux points."),
 ('この問題は、教育の問題と___関係している。','ふかく',"Ce problème est étroitement lié à celui de l'éducation."),
 ('実験は、以下の手順___行った。','で',"L'expérience a été réalisée selon la procédure suivante."),
 ('本章の目的は、言語と文化の関係を考察する___にある。','こと',"L'objectif de ce chapitre est d'examiner le lien entre langue et culture."),
 ('「ストレス」___、外部からの刺激に対する心身の反応のことである。','とは',"Le « stress » est la réaction du corps et de l'esprit à une stimulation extérieure."),
 ('ここでは、二つの例を___に考えたい。','もと','Nous voudrions réfléchir ici à partir de deux exemples.')])
t = theme('s4-t3', 'Académique 3 · Lire des chiffres')
cloze(t, 'Lire et interpréter des chiffres', "〜割 (dixièmes), 〜％を占める, 約・およそ, 〜倍, 〜を上回る / 下回る. Tendance : 増加, 減少, 横ばい, 〜傾向にある. Déduire : 〜ことがわかる, 〜と考えられる.", [
 ('回答者の約六___が「はい」と答えた。','わり','Environ 60 % des personnes interrogées ont répondu « oui ».'),
 ('女性が全体の45％を___いる。','しめて','Les femmes représentent 45 % du total.'),
 ('売り上げは去年の二___に増えた。','ばい',"Les ventes ont doublé par rapport à l'an dernier."),
 ('出生数は年々減少する___にある。','けいこう',"Le nombre de naissances tend à diminuer d'année en année."),
 ('今年の気温は平年を___。','うわまわった','Les températures de cette année ont dépassé la normale.'),
 ('参加者は___三百人であった。','およそ/やく','Les participants étaient environ trois cents.'),
 ('この表から、若者の読書時間が減っている___がわかる。','こと','Ce tableau montre que le temps de lecture des jeunes diminue.'),
 ('失業率はここ数年、___である。','よこばい','Le taux de chômage est stable ces dernières années.'),
 ('結果は予想を大きく___。','したまわった','Le résultat a été largement inférieur aux prévisions.'),
 ('この結果から、運動は健康に良い影響を与えると考え___。','られる',"D'après ce résultat, on peut penser que le sport a un effet positif sur la santé."),
 ('グラフ___示すように、輸出が急増している。','が','Comme le montre le graphique, les exportations augmentent fortement.'),
 ('人口の三分の一___高齢者である。','が','Un tiers de la population est âgé.'),
 ('調査によると、半数以___の人が満足している。','じょう',"D'après l'enquête, plus de la moitié des gens sont satisfaits."),
 ('この十年で、外国人観光客は大幅に___した。','ぞうか','En dix ans, le nombre de touristes étrangers a fortement augmenté.'),
 ('このデータ___、次のことが言える。','から','À partir de ces données, on peut affirmer ce qui suit.')])
t = theme('s4-t4', 'Académique 4 · Se référer à un auteur')
cloze(t, 'Se référer à un auteur', "Citer : 〜によれば, 〜は〜と述べている, 〜が指摘するように. Accord : 同感である. Désaccord : 〜とは言えない, 疑問が残る. Conclure : 以上のように. Reformuler : つまり, 言い換えれば. Ajouter : さらに.", [
 ('山田（2020）に___、日本人の読書量は減っている。','よれば/よると',"Selon Yamada (2020), les Japonais lisent de moins en moins."),
 ('鈴木は、この現象を社会の変化の結果だと述べ___。','ている',"Suzuki affirme que ce phénomène résulte de changements sociaux."),
 ('田中が指摘する___に、この方法には限界がある。','よう','Comme le souligne Tanaka, cette méthode a ses limites.'),
 ('この点については、筆者の意見に___である。','どうかん',"Sur ce point, je partage l'avis de l'auteur."),
 ('この主張は必ずしも正しいとは___。','いえない',"Cette affirmation n'est pas forcément juste."),
 ('その結論には___が残る。','ぎもん','Des doutes subsistent quant à cette conclusion.'),
 ('以上の___に、本稿では三つの点を明らかにした。','よう','Comme nous l\'avons vu, cet article a mis en lumière trois points.'),
 ('___、問題は教育制度にあるということだ。','つまり','Autrement dit, le problème réside dans le système éducatif.'),
 ('言い___ば、量より質が大切だということである。','かえれ',"En d'autres termes, la qualité importe plus que la quantité."),
 ('___、経済的な要因も考えられる。','さらに/また','En outre, des facteurs économiques sont envisageables.'),
 ('佐藤も同様の見解を___いる。','しめして','Sato présente un point de vue similaire.'),
 ('この点については、筆者の考えに___できない。','さんせい',"Sur ce point, je ne peux pas approuver l'idée de l'auteur."),
 ('結論___言えば、この仮説は正しかった。','から','Pour conclure, cette hypothèse était juste.'),
 ('これは、伊藤が「言葉は文化である」と述べている___だ。','とおり',"C'est exactement ce que dit Ito : « la langue, c'est la culture »."),
 ('その上、費用の問題も___。','ある','De plus, il y a aussi la question du coût.')])
t = theme('s4-t5', 'Académique 5 · Conjonctions et adverbes')
cloze(t, 'Conjonctions et adverbes', "しかし / ところが (opposition), それに / さらに (ajout), そこで (alors), すなわち (c'est-à-dire), 一方 (en revanche), むしろ (plutôt), 必ずしも〜ない (pas forcément), ただし (toutefois).", [
 ('努力した。___、結果は出なかった。','しかし/ところが',"J'ai fait des efforts. Pourtant, il n'y a pas eu de résultat."),
 ('駅から近い。___、家賃も安い。','それに/さらに','C\'est près de la gare. En plus, le loyer est bas.'),
 ('問題が見つかった。___、方法を変えることにした。','そこで','Un problème a été découvert. Nous avons donc décidé de changer de méthode.'),
 ('日本の首都、___東京は人口が多い。','すなわち','La capitale du Japon, c\'est-à-dire Tokyo, est très peuplée.'),
 ('都市の人口は増えている。___、地方では減っている。','いっぽう','La population des villes augmente. En revanche, elle diminue en province.'),
 ('高い物が___良い物だとは限らない。','かならずしも',"Ce qui est cher n'est pas forcément de bonne qualité."),
 ('それは失敗ではなく、___成功への一歩だ。','むしろ',"Ce n'est pas un échec, c'est plutôt un pas vers la réussite."),
 ('彼はこの町の、___父親のような存在だ。','いわば','Il est pour ainsi dire le père de cette ville.'),
 ('雨が降ってきた。___、試合は続けられた。','それでも','Il s\'est mis à pleuvoir. Le match a malgré tout continué.'),
 ('予算が足りない。___、計画は延期された。','したがって/そのため','Le budget est insuffisant. Par conséquent, le projet a été reporté.'),
 ('この方法は簡単だ。___、時間がかかる。','ただし','Cette méthode est simple. Elle prend toutefois du temps.'),
 ('結果は___予想通りだった。','ほぼ','Le résultat a été à peu près conforme aux prévisions.'),
 ('___言えば、彼の意見には賛成だ。','どちらかと',"Je serais plutôt d'accord avec son avis."),
 ('この問題は___解決されていない。','いまだに',"Ce problème n'est toujours pas résolu."),
 ('まず原因を調べ、___対策を考える。','つぎに',"D'abord on examine les causes, ensuite on réfléchit aux mesures.")])
