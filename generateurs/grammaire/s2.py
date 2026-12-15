from lib import *
section('s2', 'Semestre 2 (L1)', 'cursus', 'Fascicule de grammaire L1, semestre 2')
t = theme('s2-c01', 'Cours 1 · Donner, recevoir, bénéfactif')
cloze(t, 'Donner, recevoir, bénéfactif', "あげる : je donne (vers l'extérieur). くれる : on me donne. もらう : je reçois (に/から). Formes polies : さしあげる, くださる, いただく. Avec て : rendre un service.", [
 ('友だちに誕生日プレゼントを___。','あげました',"J'ai offert un cadeau d'anniversaire à un ami."),
 ('姉が私に本を___。','くれました','Ma grande sœur m\'a donné un livre.'),
 ('先生___辞書をもらいました。','に/から',"J'ai reçu un dictionnaire du professeur."),
 ('社長にお土産を___。','さしあげました',"J'ai offert un souvenir au directeur."),
 ('先生が私に手紙を___。','くださいました','Le professeur m\'a donné une lettre.'),
 ('部長からお菓子を___。','いただきました',"J'ai reçu des gâteaux de mon chef de service."),
 ('弟の宿題を手伝って___。','あげました/やりました',"J'ai aidé mon petit frère à faire ses devoirs."),
 ('友だちが駅まで送って___。','くれました','Mon ami m\'a raccompagné jusqu\'à la gare.'),
 ('母に髪を切って___。','もらいました','Ma mère m\'a coupé les cheveux.'),
 ('先生が作文を直して___。','くださいました','Le professeur a corrigé ma rédaction.'),
 ('先輩に道を教えて___。','いただきました',"Un ancien de l'université m'a montré le chemin."),
 ('花に水を___。','やりました',"J'ai arrosé les fleurs."),
 ('そのペン、貸して___ませんか。','くれ/もらえ','Tu veux bien me prêter ce stylo ?'),
 ('もう少しゆっくり話して___ませんか。','いただけ/ください','Pourriez-vous parler un peu plus lentement ?'),
 ('妹に絵本を読んで___。','あげました/やりました',"J'ai lu un livre d'images à ma petite sœur.")])
t = theme('s2-c02', 'Cours 2 · Conditions たら, ば, と')
conj(t, "Forme en ば : groupe 1 u → e + ば (行けば), groupe 2 る→れば (食べれば), する→すれば, 来る→くれば, い-adj い→ければ (高ければ).", [
 ('行く','いく','Forme en ば','行けば','いけば','aller'), ('食べる','たべる','Forme en ば','食べれば','たべれば','manger'),
 ('する','する','Forme en ば','すれば','すれば','faire'), ('来る','くる','Forme en ば','来れば','くれば','venir'),
 ('高い','たかい','Forme en ば','高ければ','たかければ','être cher')])
cloze(t, 'Conditions : たら, ば, と', "たら : si, quand (le plus général, aussi pour une découverte au passé). ば : condition hypothétique. と : conséquence automatique ou habituelle (押すと開く).", [
 ('雨が降っ___、出かけません。','たら',"S'il pleut, je ne sortirai pas."),
 ('駅に着い___、電話してください。','たら',"Appelle-moi quand tu arrives à la gare."),
 ('このボタンを押す___、ドアが開きます。','と','Si on appuie sur ce bouton, la porte s\'ouvre.'),
 ('春になる___、桜が咲きます。','と','Quand vient le printemps, les cerisiers fleurissent.'),
 ('安けれ___、買います。','ば',"Si c'est bon marché, j'achète."),
 ('時間があれ___、手伝います。','ば',"Si j'ai le temps, je t'aiderai."),
 ('家に帰っ___、手紙が来ていました。','たら',"Quand je suis rentré, une lettre était arrivée."),
 ('まっすぐ行く___、右に銀行があります。','と','En allant tout droit, il y a une banque sur la droite.'),
 ('どうすれ___いいですか。','ば','Que faut-il faire ?'),
 ('わからなかっ___、聞いてください。','たら',"Si tu ne comprends pas, demande.")])
t = theme('s2-c03', 'Cours 3 · なら, ても, のに, し')
cloze(t, 'なら, ても, のに, し', "なら : si c'est le cas, à propos de (京都なら秋). ても / でも : même si. のに : alors que (regret, surprise). し : et en plus (raisons).", [
 ('京都へ行く___、秋がいいですよ。','なら',"Si tu vas à Kyoto, l'automne c'est bien."),
 ('日本料理___、あの店がおいしいです。','なら','Pour la cuisine japonaise, ce restaurant-là est bon.'),
 ('雨が降っ___、試合はあります。','ても',"Même s'il pleut, le match a lieu."),
 ('高く___、この辞書を買います。','ても',"Même s'il est cher, j'achète ce dictionnaire."),
 ('いくら考え___、わかりません。','ても',"J'ai beau réfléchir, je ne comprends pas."),
 ('静か___、眠れません。','でも',"Même au calme, je n'arrive pas à dormir."),
 ('たくさん勉強した___、試験に落ちました。','のに',"Alors que j'avais beaucoup étudié, j'ai raté l'examen."),
 ('約束した___、彼は来ませんでした。','のに',"Alors qu'il avait promis, il n'est pas venu."),
 ('日曜日な___、仕事があります。','のに',"Alors que c'est dimanche, j'ai du travail."),
 ('この店は安い___、おいしいし、よく来ます。','し',"Ce restaurant est bon marché et en plus c'est bon, alors j'y viens souvent."),
 ('雨も降っている___、今日は家にいます。','し',"En plus il pleut, alors aujourd'hui je reste à la maison."),
 ('時間もない___、お金もありません。','し',"Je n'ai pas le temps, et en plus pas d'argent."),
 ('暑い___、窓を開けないんですか。','のに',"Il fait chaud, et tu n'ouvres pas la fenêtre ?"),
 ('パソコンを買う___、これがおすすめです。','なら',"Si tu achètes un ordinateur, je te conseille celui-ci."),
 ('子ども___、この本は読めます。','でも','Même un enfant peut lire ce livre.')])
t = theme('s2-c04', 'Cours 4 · Volitif, つもり, だろう')
conj(t, "Volitif : groupe 1 u → o + う (行こう), groupe 2 る→よう (食べよう), する→しよう, 来る→こよう. 〜ようと思う : avoir l'intention de.", [
 ('行く','いく','Forme volitive','行こう','いこう','aller'), ('食べる','たべる','Forme volitive','食べよう','たべよう','manger'),
 ('待つ','まつ','Forme volitive','待とう','まとう','attendre'), ('する','する','Forme volitive','しよう','しよう','faire'),
 ('来る','くる','Forme volitive','来よう','こよう','venir'), ('休む','やすむ','Forme volitive','休もう','やすもう','se reposer')])
cloze(t, 'Intention et conjecture', "〜ようと思う / つもりだ : intention (dictionnaire ou ない + つもり). だろう : conjecture (forme neutre de でしょう), souvent avec たぶん, きっと.", [
 ('夏休みに日本へ行こう___思っています。','と',"Je pense aller au Japon pendant les vacances d'été."),
 ('来年、大学院に進む___です。','つもり',"J'ai l'intention de poursuivre en master l'année prochaine."),
 ('もうタバコは吸わない___です。','つもり',"J'ai l'intention de ne plus fumer."),
 ('明日はたぶん雪が降る___。','だろう/でしょう','Demain, il neigera sans doute.'),
 ('彼はきっと来る___と思います。','だろう','Je pense qu\'il viendra sûrement.'),
 ('週末は何をする___ですか。','つもり',"Qu'as-tu l'intention de faire ce week-end ?"),
 ('疲れたね。少し休___。','もう','On est fatigués. Reposons-nous un peu.'),
 ('試験は難しかった___。','だろう/でしょう',"L'examen a dû être difficile."),
 ('結婚する___はありません。','つもり',"Je n'ai pas l'intention de me marier.")])
t = theme('s2-c05', 'Cours 5 · Impératif, prohibitif, かもしれない')
conj(t, "Impératif : groupe 1 u → e (書け), groupe 2 る→ろ (食べろ), する→しろ, 来る→こい. Prohibitif : dictionnaire + な (走るな). Très direct : panneaux, sport, ordres.", [
 ('書く','かく','Forme impérative','書け','かけ','écrire'), ('止まる','とまる','Forme impérative','止まれ','とまれ',"s'arrêter"),
 ('急ぐ','いそぐ','Forme impérative','急げ','いそげ','se dépêcher'), ('食べる','たべる','Forme impérative','食べろ','たべろ','manger'),
 ('来る','くる','Forme impérative','来い','こい','venir'), ('する','する','Forme impérative','しろ','しろ','faire'),
 ('走る','はしる','Forme prohibitive','走るな','はしるな','courir')])
cloze(t, 'かもしれない (possibilité)', "かもしれない : peut-être (une chance sur deux). Après la forme neutre ; nom et な-adj sans だ (病気かもしれない). Poli : かもしれません.", [
 ('午後から雨が降る___。','かもしれません/かもしれない',"Il va peut-être pleuvoir cet après-midi."),
 ('彼は病気___しれません。','かも','Il est peut-être malade.'),
 ('その話は本当___しれない。','かも','Cette histoire est peut-être vraie.'),
 ('電車が遅れる___から、早く出かけましょう。','かもしれない','Le train sera peut-être en retard, partons tôt.'),
 ('財布を家に忘れた___。','かもしれません/かもしれない',"J'ai peut-être oublié mon portefeuille à la maison."),
 ('危ない！___！','とまれ','Attention ! Arrête-toi !'),
 ('ここに車を___。','とめるな','Interdiction de stationner ici !'),
 ('早く___！遅れるぞ。','いそげ',"Dépêche-toi ! On va être en retard !")])
t = theme('s2-c06', 'Cours 6 · はずだ, ところだ, ばかり')
cloze(t, 'はず, ところ, ばかり', "はずだ : normalement, ça doit être (déduction). ところだ : sur le point de (dict.), en train de (ている), venir de (た). たばかり : venir juste de. ばかり : ne faire que.", [
 ('荷物は明日届く___です。','はず','Le colis devrait arriver demain.'),
 ('十年も日本に住んでいたから、日本語が上手な___です。','はず',"Il a vécu dix ans au Japon, il doit bien parler japonais."),
 ('鍵はかばんの中にある___なのに、ありません。','はず',"La clé devrait être dans le sac, mais elle n'y est pas."),
 ('そんな___はありません。','はず',"Ce n'est pas possible."),
 ('今から出かける___です。','ところ','Je suis sur le point de sortir.'),
 ('今、ご飯を食べている___です。','ところ','Je suis en train de manger.'),
 ('たった今、駅に着いた___です。','ところ','Je viens tout juste d\'arriver à la gare.'),
 ('日本に来た___なので、まだ友だちがいません。','ばかり',"Je viens d'arriver au Japon, je n'ai pas encore d'amis."),
 ('弟はゲーム___しています。','ばかり','Mon petit frère ne fait que jouer aux jeux vidéo.'),
 ('この子は甘い物___食べています。','ばかり','Cet enfant ne mange que des sucreries.'),
 ('買った___の傘をなくしました。','ばかり',"J'ai perdu le parapluie que je venais d'acheter."),
 ('ちょうど電話しようと思っていた___です。','ところ',"J'allais justement t'appeler."),
 ('彼女が来ない___がない。','はず',"Il est impossible qu'elle ne vienne pas."),
 ('泣いて___いないで、話してください。','ばかり','Ne fais pas que pleurer, parle-moi.'),
 ('会議はもう始まった___です。','はず','La réunion a normalement déjà commencé.')])
t = theme('s2-c07', 'Cours 7 · 〜てある, 〜ておく')
cloze(t, '〜てある, 〜ておく', "〜てある : état qui résulte d'une action faite exprès (窓が開けてある). 〜ておく : faire à l'avance, en préparation, ou laisser tel quel (〜とく à l'oral).", [
 ('壁に地図がはって___。','あります','Une carte est affichée au mur.'),
 ('机の上に花が飾って___。','あります','Des fleurs sont disposées sur le bureau.'),
 ('パーティーの前に飲み物を買って___。','おきます',"J'achète les boissons à l'avance, avant la fête."),
 ('旅行の前にホテルを予約して___。','おきました',"J'ai réservé l'hôtel avant le voyage."),
 ('名前はもう書いて___。','あります','Le nom est déjà écrit.'),
 ('使ったら、元の場所に戻して___ください。','おいて','Après usage, remettez-le à sa place.'),
 ('暑いので、窓は開けて___ください。','おいて','Il fait chaud, laissez la fenêtre ouverte.'),
 ('冷蔵庫にビールが冷やして___。','あります','Il y a de la bière au frais dans le réfrigérateur.'),
 ('授業の前に教科書を読んで___ください。','おいて','Lisez le manuel avant le cours.'),
 ('ドアに鍵がかけて___。','あります','La porte est fermée à clé.'),
 ('明日の会議の資料はもうコピーして___。','あります/おきました','Les documents de la réunion de demain sont déjà photocopiés.'),
 ('その本はあとで読むから、そこに置いて___。','おいて','Je le lirai plus tard, laisse ce livre là.'),
 ('誕生日のケーキはもう注文して___。','あります',"Le gâteau d'anniversaire est déjà commandé."),
 ('寝る前に目覚まし時計をセットして___。','おきます','Je règle le réveil avant de dormir.'),
 ('黒板に何と書いて___か。','あります',"Qu'est-ce qui est écrit au tableau ?")])
t = theme('s2-c08', 'Cours 8 · 〜てみる, 〜てしまう')
cloze(t, '〜てみる, 〜てしまう', "〜てみる : essayer pour voir. 〜てしまう : action menée jusqu'au bout, ou regret (〜ちゃう à l'oral : 忘れちゃった).", [
 ('この服、着て___もいいですか。','みて','Je peux essayer ce vêtement ?'),
 ('日本の温泉に一度行って___たいです。','み',"J'aimerais aller une fois dans un onsen au Japon."),
 ('おいしいかどうか、食べて___ください。','みて','Goûte pour voir si c\'est bon.'),
 ('わからないなら、先生に聞いて___たらどうですか。','み',"Si tu ne comprends pas, pourquoi ne pas demander au professeur ?"),
 ('宿題はもう全部やって___。','しまいました',"J'ai déjà fini tous mes devoirs."),
 ('電車に傘を忘れて___。','しまいました',"J'ai oublié mon parapluie dans le train."),
 ('大切なコップを割って___。','しまいました',"J'ai cassé un verre auquel je tenais."),
 ('この本は一日で読んで___。','しまいました',"J'ai lu ce livre en entier en une journée."),
 ('寝坊して、遅刻して___。','しまいました/しまった',"Je ne me suis pas réveillé et je suis arrivé en retard."),
 ('あ、財布をなくし___。','ちゃった',"Zut, j'ai perdu mon portefeuille."),
 ('新しいレストランに行って___ましょう。','み','Essayons le nouveau restaurant.'),
 ('そのケーキ、全部食べ___。','ちゃった',"J'ai mangé tout le gâteau."),
 ('日本語で手紙を書いて___ました。','み',"J'ai essayé d'écrire une lettre en japonais."),
 ('早く寝ないと、風邪をひいて___よ。','しまいます','Si tu ne te couches pas tôt, tu vas attraper un rhume.'),
 ('一度やって___と、簡単でした。','みる',"Quand j'ai essayé, c'était facile.")])
t = theme('s2-c09', 'Cours 9 · ていく/てくる, とおり, ように')
cloze(t, 'ていく/てくる, とおり, ように', "〜ていく : s'éloigner, évoluer vers l'avenir. 〜てくる : venir vers soi, évoluer jusqu'à maintenant. とおり / どおり : comme, conformément à. ように : pour que, de façon à.", [
 ('鳥が南へ飛んで___。','いきました',"Les oiseaux se sont envolés vers le sud."),
 ('急に雨が降って___ました。','き',"Il s'est mis à pleuvoir d'un coup."),
 ('これから寒くなって___でしょう。','いく','Il va faire de plus en plus froid à partir de maintenant.'),
 ('ちょっとコンビニへ行って___ます。','き',"Je fais un saut à la supérette (et je reviens)."),
 ('最近、日本語が面白くなって___ました。','き',"Ces derniers temps, le japonais devient intéressant."),
 ('先生が言った___にやってください。','とおり','Faites comme le professeur a dit.'),
 ('予定___に着きました。','どおり','Je suis arrivé comme prévu.'),
 ('説明書の___、組み立てました。','とおり',"Je l'ai monté comme indiqué dans la notice."),
 ('後ろの人にも聞こえる___に、大きな声で話してください。','よう','Parlez fort pour que les gens du fond entendent aussi.'),
 ('毎日野菜を食べる___にしています。','よう','Je fais en sorte de manger des légumes tous les jours.'),
 ('日本語が話せる___になりました。','よう','Je suis devenu capable de parler japonais.'),
 ('忘れない___に、メモしておきます。','よう','Je le note pour ne pas oublier.'),
 ('風邪をひかない___に気をつけてください。','よう','Fais attention à ne pas attraper froid.'),
 ('思った___、簡単な試験でした。','とおり',"Comme je le pensais, c'était un examen facile."),
 ('子どもが走って___ました。','き','Un enfant est arrivé en courant.')])
t = theme('s2-c10', 'Cours 10 · ようだ, ように, みたいだ')
cloze(t, 'ようだ, みたいだ (ressemblance)', "ようだ : on dirait que (d'après ce que l'on observe). のような + nom, のように + verbe : comme. みたいだ : équivalent oral, directement après un nom.", [
 ('誰もいない___です。','よう',"On dirait qu'il n'y a personne."),
 ('彼は疲れている___ですね。','よう/みたい',"On dirait qu'il est fatigué."),
 ('まるで夢の___です。','よう','On croirait un rêve.'),
 ('子ども___に泣いている。','のよう/みたい','Il pleure comme un enfant.'),
 ('雪の___に白い肌。','よう','Une peau blanche comme la neige.'),
 ('田中さん___な人になりたいです。','のよう/みたい','Je voudrais devenir quelqu\'un comme M. Tanaka.'),
 ('外は雨が降っている___だ。','みたい/よう',"On dirait qu'il pleut dehors."),
 ('このケーキはお店で買った___だね。','みたい/よう',"Ce gâteau a l'air d'avoir été acheté en pâtisserie."),
 ('風邪をひいた___です。熱があります。','よう/みたい',"J'ai l'impression d'avoir attrapé un rhume. J'ai de la fièvre."),
 ('あの雲は魚の___形をしています。','ような','Ce nuage a une forme de poisson.'),
 ('先生が言った___に書いてください。','よう','Écrivez comme le professeur l\'a dit.'),
 ('部屋の中は冷蔵庫___に寒い。','みたい/のよう','Il fait froid dans la pièce, comme dans un frigo.'),
 ('この話は本当の___ですね。','よう','Cette histoire a l\'air vraie.'),
 ('彼女は日本人___に日本語を話します。','のよう/みたい','Elle parle japonais comme une Japonaise.'),
 ('道が混んでいる___ですから、電車で行きましょう。','よう/みたい',"On dirait que la route est encombrée, allons-y en train.")])
t = theme('s2-c11', 'Cours 11 · そうだ, らしい')
cloze(t, 'そうだ et らしい', "そうだ (aspect) : radical + そう (おいしそう, 降りそう, よさそう, なさそう). そうだ (ouï-dire) : forme neutre + そうだ (降るそうだ). らしい : il paraît, il semble ; ou typique de (春らしい).", [
 ('このケーキはおいし___ですね。','そう','Ce gâteau a l\'air bon.'),
 ('空が暗いですね。雨が降り___です。','そう',"Le ciel est sombre. On dirait qu'il va pleuvoir."),
 ('彼は元気が___です。','なさそう',"Il n'a pas l'air en forme."),
 ('この本は面白___ですね。','そう','Ce livre a l\'air intéressant.'),
 ('天気予報によると、明日は雪が降る___です。','そう','D\'après la météo, il neigera demain.'),
 ('田中さんは来月結婚する___です。','そう','Il paraît que M. Tanaka se marie le mois prochain.'),
 ('あの店はとてもおいしい___ですよ。','そう/らしい',"Il paraît que ce restaurant est très bon."),
 ('彼女は会社を辞めた___。','らしい/そうだ',"Il semblerait qu'elle ait quitté son entreprise."),
 ('今日は春___暖かい日ですね。','らしい',"C'est une journée douce, vraiment printanière."),
 ('もっと大人___しなさい。','らしく','Comporte-toi davantage en adulte.'),
 ('この服は高___に見えるけど、安かったです。','そう',"Ce vêtement a l'air cher, mais il était bon marché."),
 ('荷物が落ち___ですよ。','そう','Ton bagage va tomber !'),
 ('犯人はまだ近くにいる___。','らしい','Il semblerait que le coupable soit encore dans les parages.'),
 ('それはよ___な考えですね。','さそう','Ça a l\'air d\'être une bonne idée.'),
 ('先生の話では、試験は難しい___です。','そう',"D'après le professeur, l'examen sera difficile.")])
