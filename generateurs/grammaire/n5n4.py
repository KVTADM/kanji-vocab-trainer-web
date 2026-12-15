from lib import *
section('n5', 'JLPT N5', 'jlpt', 'Grammaire du niveau N5')
t = theme('n5-1', 'N5 · Particules de base')
cloze(t, 'Particules de base', "は thème, が sujet, を objet, に lieu d'existence, heure ou destination, で lieu d'action ou moyen, へ direction, と avec, も aussi, から〜まで de… à, の possession.", [
 ('これ___私の本です。','は',"C'est mon livre."), ('あそこに猫___います。','が','Il y a un chat là-bas.'),
 ('毎朝コーヒー___飲みます。','を','Je bois du café tous les matins.'), ('七時___起きます。','に','Je me lève à 7 h.'),
 ('図書館___勉強します。','で',"J'étudie à la bibliothèque."), ('バス___学校へ行きます。','で',"Je vais à l'école en bus."),
 ('友だち___映画を見ました。','と',"J'ai vu un film avec un ami."), ('私___学生です。','も',"Moi aussi, je suis étudiant."),
 ('駅___銀行の間に郵便局があります。','と','Il y a une poste entre la gare et la banque.'), ('九時___五時まで働きます。','から','Je travaille de 9 h à 17 h.'),
 ('来月、東京___行きます。','へ/に','Le mois prochain, je vais à Tokyo.'), ('これは日本語___本です。','の',"C'est un livre de japonais."),
 ('机の上に本___ペンがあります。','や/と','Il y a des livres et des stylos sur le bureau.'), ('誰___来ましたか。','が','Qui est venu ?'),
 ('毎朝、公園___散歩します。','を','Je me promène dans le parc tous les matins.')])
t = theme('n5-2', 'N5 · Verbes et adjectifs')
conj(t, "Poli : 〜ます, 〜ません, 〜ました, 〜ませんでした. い-adj : 〜くない, 〜かった, 〜くなかった (いい→よくない). な-adj : 〜じゃない, 〜だった, 〜じゃなかった.", [
 ('食べる','たべる','Négatif poli','食べません','たべません','manger'), ('行く','いく','Passé poli','行きました','いきました','aller'),
 ('飲む','のむ','Passé négatif poli','飲みませんでした','のみませんでした','boire'), ('書く','かく','Forme polie','書きます','かきます','écrire'),
 ('来る','くる','Forme polie','来ます','きます','venir'), ('する','する','Passé poli','しました','しました','faire'),
 ('見る','みる','Passé négatif poli','見ませんでした','みませんでした','voir'), ('高い','たかい','Négatif','高くない','たかくない','cher'),
 ('高い','たかい','Passé','高かった','たかかった','cher'), ('いい','いい','Négatif','よくない','よくない','bien'),
 ('いい','いい','Passé','よかった','よかった','bien'), ('寒い','さむい','Passé négatif','寒くなかった','さむくなかった','froid'),
 ('静かだ','しずかだ','Négatif','静かじゃない','しずかじゃない','calme'), ('静かだ','しずかだ','Passé','静かだった','しずかだった','calme'),
 ('元気だ','げんきだ','Passé négatif','元気じゃなかった','げんきじゃなかった','en forme')])
t = theme('n5-3', 'N5 · Demander, proposer, souhaiter')
cloze(t, 'Demander et proposer', "〜てください (demande), 〜ませんか (invitation), 〜ましょう (proposition), 〜たい (envie), 〜がほしい (vouloir un objet), 〜てもいい (permission), 〜てはいけない (interdiction).", [
 ('ここに名前を書い___ください。','て','Écrivez votre nom ici, s\'il vous plaît.'), ('一緒に映画を見___か。','ません','Tu ne veux pas voir un film avec moi ?'),
 ('少し休み___。','ましょう','Reposons-nous un peu.'), ('日本へ行き___です。','たい',"J'ai envie d'aller au Japon."),
 ('新しいかばん___ほしいです。','が',"Je voudrais un nouveau sac."), ('ここで写真を撮っ___いいですか。','ても','Puis-je prendre des photos ici ?'),
 ('ここでタバコを吸っ___いけません。','ては',"Il est interdit de fumer ici."), ('窓を開け___もいいですか。','て','Puis-je ouvrir la fenêtre ?'),
 ('何を食べ___ですか。','たい','Qu\'est-ce que tu as envie de manger ?'), ('ゆっくり話し___ください。','て','Parlez lentement, s\'il vous plaît.'),
 ('駅で会い___ょう。','まし','Retrouvons-nous à la gare.'), ('もう少し待っ___ください。','て','Attendez encore un peu, s\'il vous plaît.'),
 ('誕生日に何が___ですか。','ほしい',"Que voudrais-tu pour ton anniversaire ?"), ('一緒に昼ご飯を食べ___。','ましょう','Déjeunons ensemble.'),
 ('授業中に携帯電話を使っ___いけません。','ては',"Il est interdit d'utiliser son téléphone en cours.")])
t = theme('n5-4', "N5 · Ordre des actions")
cloze(t, "Ordre des actions", "〜てから : après avoir. 〜前に (dictionnaire ou nom の) : avant. 〜後で (forme en た ou nom の) : après. 〜ながら : en même temps. 〜たり〜たりする : entre autres. もう / まだ〜ていない.", [
 ('ご飯を食べ___から、歯をみがきます。','て','Je me brosse les dents après avoir mangé.'), ('寝る___に本を読みます。','まえ','Je lis avant de dormir.'),
 ('授業の___で、図書館へ行きます。','あと','Après le cours, je vais à la bibliothèque.'), ('音楽を聞き___勉強します。','ながら',"J'étudie en écoutant de la musique."),
 ('週末は掃除をし___、洗濯をしたりします。','たり','Le week-end, je fais le ménage, la lessive…'), ('宿題は___終わりましたか。','もう','As-tu déjà fini tes devoirs ?'),
 ('いいえ、___終わっていません。','まだ',"Non, je n'ai pas encore fini."), ('シャワーを浴び___から、寝ます。','て','Je me couche après avoir pris une douche.'),
 ('食事の___に手を洗います。','まえ','Je me lave les mains avant le repas.'), ('映画を見た___で、レストランへ行きました。','あと','Après le film, nous sommes allés au restaurant.'),
 ('テレビを見___ご飯を食べます。','ながら','Je mange en regardant la télévision.'), ('日本に来___から、三年になります。','て',"Cela fait trois ans que je suis arrivé au Japon."),
 ('まだ昼ご飯を食べて___。','いません',"Je n'ai pas encore déjeuné."), ('朝、起きて___、何をしますか。','から','Que fais-tu le matin après t\'être levé ?'),
 ('休みの日は本を読ん___、寝たりします。','だり','Les jours de congé, je lis, je dors…')])
t = theme('n5-5', 'N5 · Comparaison et quantité')
cloze(t, 'Comparaison et quantité', "AはBより〜 : A est plus… que B. AよりBのほうが〜. 〜の中で〜が一番. どちら (entre deux). ぐらい (environ), だけ (seulement), ほど〜ない (pas autant que).", [
 ('東京は大阪___大きいです。','より',"Tokyo est plus grand qu'Osaka."), ('犬と猫と、どちら___好きですか。','が','Tu préfères les chiens ou les chats ?'),
 ('猫___ほうが好きです。','の','Je préfère les chats.'), ('果物の中___りんごが一番好きです。','で',"Parmi les fruits, c'est la pomme que je préfère."),
 ('クラスで誰が___背が高いですか。','いちばん','Dans la classe, qui est le plus grand ?'), ('駅まで十分___かかります。','ぐらい/くらい','Il faut environ dix minutes jusqu\'à la gare.'),
 ('りんごを一つ___買いました。','だけ',"Je n'ai acheté qu'une pomme."), ('電車___バスのほうが安いです。','より','Le bus est moins cher que le train.'),
 ('一年で___月が一番寒いですか。','なん',"Quel est le mois le plus froid de l'année ?"), ('コーヒーと紅茶と、___がいいですか。','どちら/どっち','Café ou thé, que préférez-vous ?'),
 ('このかばんはあのかばん___高くないです。','ほど',"Ce sac n'est pas aussi cher que celui-là."), ('スポーツの中で何___一番好きですか。','が','Quel sport préfères-tu ?'),
 ('家から学校まで一時間___かかります。','ぐらい/くらい',"Il faut environ une heure de la maison à l'école."), ('ケーキを___食べました。','ぜんぶ',"J'ai mangé tout le gâteau."),
 ('私は兄___背が高いです。','より','Je suis plus grand que mon grand frère.')])
section('n4', 'JLPT N4', 'jlpt', 'Grammaire du niveau N4')
t = theme('n4-1', 'N4 · Formes verbales')
conj(t, "Potentiel (書ける), volitif (書こう), impératif (書け), ば (書けば), passif (書かれる), factitif (書かせる), factitif passif (書かされる). Groupe 2 : 食べられる, 食べよう, 食べろ, 食べれば, 食べさせる.", [
 ('書く','かく','Forme potentielle','書ける','かける','écrire'), ('来る','くる','Forme potentielle','来られる','こられる','venir'),
 ('飲む','のむ','Forme volitive','飲もう','のもう','boire'), ('見る','みる','Forme volitive','見よう','みよう','voir'),
 ('待つ','まつ','Forme impérative','待て','まて','attendre'), ('寝る','ねる','Forme impérative','寝ろ','ねろ','dormir'),
 ('触る','さわる','Forme prohibitive','触るな','さわるな','toucher'), ('読む','よむ','Forme en ば','読めば','よめば','lire'),
 ('来る','くる','Forme en ば','来れば','くれば','venir'), ('呼ぶ','よぶ','Forme passive','呼ばれる','よばれる','appeler'),
 ('褒める','ほめる','Forme passive','褒められる','ほめられる','féliciter'), ('行く','いく','Forme factitive','行かせる','いかせる','aller'),
 ('覚える','おぼえる','Forme factitive','覚えさせる','おぼえさせる','retenir'), ('歌う','うたう','Factitif passif','歌わされる','うたわされる','chanter'),
 ('掃除する','そうじする','Factitif passif','掃除させられる','そうじさせられる','faire le ménage')])
t = theme('n4-2', 'N4 · Conditions と, ば, たら, なら')
cloze(t, 'Les quatre conditions', "と : conséquence naturelle. ば : hypothèse, condition nécessaire. たら : si ou quand, la plus souple. なら : si c'est le cas (conseil à propos d'un thème).", [
 ('右に曲がる___、駅が見えます。','と','En tournant à droite, vous verrez la gare.'), ('お金があれ___、車を買いたいです。','ば',"Si j'avais de l'argent, j'achèterais une voiture."),
 ('仕事が終わっ___、飲みに行きましょう。','たら',"Quand le travail sera fini, allons boire un verre."), ('北海道へ行く___、冬がいいですよ。','なら',"Si tu vas à Hokkaidô, l'hiver c'est bien."),
 ('この薬を飲め___、すぐ治ります。','ば','Si tu prends ce médicament, tu guériras vite.'), ('冬になる___、雪が降ります。','と',"Quand vient l'hiver, il neige."),
 ('宝くじが当たっ___、何をしますか。','たら','Que ferais-tu si tu gagnais à la loterie ?'), ('眠い___、早く寝なさい。','なら','Si tu as sommeil, couche-toi tôt.'),
 ('安けれ___安いほどいいです。','ば',"Plus c'est bon marché, mieux c'est."), ('窓を開ける___、海が見えます。','と',"Quand on ouvre la fenêtre, on voit la mer."),
 ('雨だっ___、行きません。','たら',"S'il pleut, je n'irai pas."), ('ラーメン___、あの店が一番です。','なら','Pour les ramen, ce restaurant est le meilleur.'),
 ('練習すれ___、上手になります。','ば','Si tu t\'entraînes, tu progresseras.'), ('日本に着い___、連絡します。','たら',"Je te contacterai quand je serai arrivé au Japon."),
 ('このスイッチを押す___、電気がつきます。','と','Si on appuie sur cet interrupteur, la lumière s\'allume.')])
t = theme('n4-3', 'N4 · Expressions en て')
cloze(t, 'Expressions en て', "〜ている (en cours, état), 〜てある (résultat voulu), 〜ておく (à l'avance), 〜てしまう (fini, regret), 〜てみる (essayer), 〜ていく / 〜てくる (direction, évolution).", [
 ('今、雨が降って___。','います','Il pleut en ce moment.'), ('窓が開けて___。','あります','La fenêtre a été ouverte (exprès).'),
 ('テストの前に復習して___。','おきます','Je révise avant le contrôle.'), ('財布を落として___。','しまいました',"J'ai perdu mon portefeuille."),
 ('この靴をはいて___もいいですか。','みて','Je peux essayer ces chaussures ?'), ('姉は結婚して___。','います','Ma grande sœur est mariée.'),
 ('お弁当を作って___ました。','き',"J'ai préparé un bentô et je l'ai apporté."), ('会議の資料が用意して___。','あります','Les documents de la réunion sont prêts.'),
 ('出かける前に電気を消して___ください。','おいて','Éteins la lumière avant de sortir.'), ('一度着物を着て___たいです。','み',"J'aimerais essayer de porter un kimono une fois."),
 ('子どもが大きくなって___。','きました','Les enfants ont grandi.'), ('これから人口は減って___でしょう。','いく','La population va diminuer à partir de maintenant.'),
 ('ケーキを全部食べて___ました。','しまい',"J'ai mangé tout le gâteau."), ('お客さんが来る前に部屋をきれいにして___。','おきました',"J'ai nettoyé la pièce avant l'arrivée des invités."),
 ('壁に絵がかけて___。','あります','Un tableau est accroché au mur.')])
t = theme('n4-4', 'N4 · Intention, apparence, probabilité')
cloze(t, 'Intention et apparence', "つもり, 〜ようと思う : intention. 〜そうだ : aspect (radical) ou ouï-dire (forme neutre). 〜ようだ / 〜みたいだ : impression. 〜らしい : il paraît. 〜かもしれない : peut-être. はずだ : normalement.", [
 ('来年、引っ越す___です。',"つもり","J'ai l'intention de déménager l'an prochain."), ('明日から運動しよう___思います。','と',"Je pense me mettre au sport à partir de demain."),
 ('このりんごはおいし___です。','そう','Cette pomme a l\'air bonne.'), ('ニュースによると、地震があった___です。','そう',"D'après les informations, il y a eu un séisme."),
 ('誰か来た___です。','よう/みたい',"On dirait que quelqu'un est venu."), ('彼は来ない___しれない。','かも',"Il ne viendra peut-être pas."),
 ('荷物は今日着く___です。','はず',"Le colis devrait arriver aujourd'hui."), ('あの二人は付き合っている___。','らしい','Il paraît que ces deux-là sortent ensemble.'),
 ('雨が降り___ですね。傘を持っていきましょう。','そう',"On dirait qu'il va pleuvoir. Prenons un parapluie."), ('鈴木さんは忙し___ですね。','そう','M. Suzuki a l\'air occupé.'),
 ('この部屋は誰も使っていない___だ。','みたい/よう',"On dirait que personne n'utilise cette pièce."), ('明日は晴れる___しれません。','かも','Il fera peut-être beau demain.'),
 ('大学を卒業したら、日本で働く___です。','つもり',"Après l'université, j'ai l'intention de travailler au Japon."), ('彼女は甘い物が好きな___です。','よう',"On dirait qu'elle aime les sucreries."),
 ('そんなはずは___。','ない',"C'est impossible.")])
t = theme('n4-5', 'N4 · But, cause, changement')
cloze(t, 'But, cause, changement', "ために (but voulu), ように (pour que, sans volonté directe), ようにする (faire en sorte), ようになる (devenir capable), のに (pour, servir à), ので (parce que), 〜すぎる, 〜やすい, 〜にくい.", [
 ('日本へ留学する___に、お金をためています。','ため',"J'économise pour partir étudier au Japon."), ('よく見える___に、前に座ります。','よう','Je m\'assois devant pour bien voir.'),
 ('毎日早く寝る___にしています。','よう','Je fais en sorte de me coucher tôt tous les jours.'), ('漢字が読める___になりました。','よう','Je suis devenu capable de lire les kanji.'),
 ('この道具は野菜を切る___便利です。','のに','Cet ustensile est pratique pour couper les légumes.'), ('雨が降っている___、タクシーで行きます。','ので','Comme il pleut, je prends un taxi.'),
 ('食べ___て、お腹が痛いです。','すぎ',"J'ai trop mangé, j'ai mal au ventre."), ('このペンは書き___です。','やすい','Ce stylo écrit bien.'),
 ('この字は小さくて読み___です。','にくい',"Ces caractères sont petits, difficiles à lire."), ('健康の___に、野菜を食べます。','ため','Je mange des légumes pour ma santé.'),
 ('忘れない___に、手帳に書きます。','よう',"Je l'écris dans mon agenda pour ne pas oublier."), ('子どもでも使える___に、説明を簡単にしました。','よう',"J'ai simplifié l'explication pour que même un enfant puisse l'utiliser."),
 ('このかばんは重___ます。','すぎ','Ce sac est trop lourd.'), ('道が込んでいた___、遅れました。','ので',"Je suis en retard parce que la route était encombrée."),
 ('日本語で話せる___になりたいです。','よう','Je voudrais devenir capable de parler japonais.')])
