from lib import *
section('s1', 'Semestre 1 (L1)', 'cursus', 'Fascicule de grammaire L1, semestre 1')
t = theme('s1-c01', 'Cours 1 · Groupes verbaux, forme en て')
R = "Groupe 1 : う・つ・る→って, む・ぶ・ぬ→んで, く→いて, ぐ→いで, す→して (行く→行って). Groupe 2 : る→て. する→して, 来る→きて."
conj(t, R, [
 ('書く','かく','Forme en て','書いて','かいて','écrire'), ('泳ぐ','およぐ','Forme en て','泳いで','およいで','nager'),
 ('話す','はなす','Forme en て','話して','はなして','parler'), ('待つ','まつ','Forme en て','待って','まって','attendre'),
 ('死ぬ','しぬ','Forme en て','死んで','しんで','mourir'), ('遊ぶ','あそぶ','Forme en て','遊んで','あそんで','jouer'),
 ('読む','よむ','Forme en て','読んで','よんで','lire'), ('帰る','かえる','Forme en て','帰って','かえって','rentrer'),
 ('買う','かう','Forme en て','買って','かって','acheter'), ('行く','いく','Forme en て','行って','いって','aller'),
 ('見る','みる','Forme en て','見て','みて','voir'), ('来る','くる','Forme en て','来て','きて','venir'),
 ('勉強する','べんきょうする','Forme en て','勉強して','べんきょうして','étudier'),
 ('飲む','のむ','Forme en ます','飲みます','のみます','boire'),
 ('起きます','おきます','Forme du dictionnaire','起きる','おきる','se lever')])
t = theme('s1-c02', 'Cours 2 · Forme en ない, emplois de て')
conj(t, "Groupe 1 : u → a + ない (書く→書かない, 会う→会わない). Groupe 2 : る→ない. する→しない, 来る→こない, ある→ない.", [
 ('書く','かく','Forme en ない','書かない','かかない','écrire'), ('会う','あう','Forme en ない','会わない','あわない','rencontrer'),
 ('待つ','まつ','Forme en ない','待たない','またない','attendre'), ('食べる','たべる','Forme en ない','食べない','たべない','manger'),
 ('する','する','Forme en ない','しない','しない','faire'), ('来る','くる','Forme en ない','来ない','こない','venir'),
 ('ある','ある','Forme en ない','ない','ない','y avoir')])
cloze(t, 'Emplois de ない et de て', "なければならない : devoir. なくてもいい : pas besoin de. ないでください : veuillez ne pas. ないで : sans, au lieu de. て ou なくて : cause.", [
 ('あしたは早く起き___。','なければなりません/なくてはいけません/なければならない','Demain, je dois me lever tôt.'),
 ('今日は宿題をし___いいです。','なくても',"Aujourd'hui, tu n'as pas besoin de faire tes devoirs."),
 ('ここで写真を撮ら___ください。','ないで','Veuillez ne pas prendre de photos ici.'),
 ('砂糖を入れ___コーヒーを飲みます。','ないで','Je bois mon café sans sucre.'),
 ('バスに乗ら___、歩いて行きました。','ないで',"Au lieu de prendre le bus, j'y suis allé à pied."),
 ('道がわから___、困りました。','なくて',"Je ne connaissais pas le chemin, j'étais bien embêté."),
 ('ニュースを聞い___、びっくりしました。','て',"J'ai été surpris en apprenant la nouvelle."),
 ('朝ご飯を食べ___、学校へ行きました。','ないで',"Je suis allé à l'école sans prendre de petit-déjeuner.")])
t = theme('s1-c03', 'Cours 3 · Qualificatifs, phrase は〜が')
cloze(t, 'Qualificatifs et は〜が', "い-adj : 〜かった, 〜くない, 〜くて. な-adj : 〜でした, 〜じゃない, 〜で, な devant un nom. Goût et compétence : AはBが好き・上手. Comparaison : より, のほう, ほど〜ない.", [
 ('昨日はとても寒___です。','かった','Hier, il faisait très froid.'),
 ('この映画はあまり面白___です。',"くない","Ce film n'est pas très intéressant."),
 ('この町は前は静か___。','でした/だった','Avant, cette ville était calme.'),
 ('あの店はあまり有名___。','じゃないです/ではありません/じゃありません',"Ce magasin n'est pas très connu."),
 ('姉は料理___上手です。','が','Ma grande sœur est douée en cuisine.'),
 ('私は犬___好きです。','が',"J'aime les chiens."),
 ('象は鼻___長いです。','が','Les éléphants ont une longue trompe.'),
 ('弟は兄___背が高いです。','より','Mon petit frère est plus grand que mon grand frère.'),
 ('電車とバスと、どちら___速いですか。','が','Entre le train et le bus, lequel est le plus rapide ?'),
 ('バス___電車のほうが速いです。','より','Le train est plus rapide que le bus.'),
 ('今日は昨日___寒くないです。','ほど',"Aujourd'hui, il ne fait pas aussi froid qu'hier."),
 ('このかばんは軽___て、便利です。','く','Ce sac est léger et pratique.'),
 ('あの公園は静か___、きれいです。','で','Ce parc est calme et joli.'),
 ('一番好き___食べ物はチーズです。','な',"Mon aliment préféré, c'est le fromage."),
 ('クラスで誰が一番背___高いですか。','が','Dans la classe, qui est le plus grand ?')])
t = theme('s1-c04', 'Cours 4 · Potentiel, しか, perception')
conj(t, "Groupe 1 : u → e + る (書く→書ける). Groupe 2 : る→られる. 来る→こられる, する→できる. L'objet prend souvent が : 日本語が話せる.", [
 ('書く','かく','Forme potentielle','書ける','かける','écrire'), ('泳ぐ','およぐ','Forme potentielle','泳げる','およげる','nager'),
 ('話す','はなす','Forme potentielle','話せる','はなせる','parler'), ('読む','よむ','Forme potentielle','読める','よめる','lire'),
 ('食べる','たべる','Forme potentielle','食べられる','たべられる','manger'), ('来る','くる','Forme potentielle','来られる','こられる','venir'),
 ('する','する','Forme potentielle','できる','できる','faire')])
cloze(t, 'しか, perception, adverbes', "しか + négation : seulement. 見える・聞こえる : être visible, audible (sans volonté). Forme adverbiale : い→く (早く), な→に (静かに).", [
 ('財布に千円___ありません。','しか',"Je n'ai que mille yens dans mon portefeuille."),
 ('この店は日曜日___開いていません。','しか',"Ce magasin n'est ouvert que le dimanche."),
 ('窓から富士山___見えます。','が','On voit le mont Fuji depuis la fenêtre.'),
 ('隣の部屋から音楽が___。','きこえます',"On entend de la musique dans la pièce d'à côté."),
 ('メガネがないと、黒板の字がよく___。','みえません','Sans lunettes, je ne vois pas bien le tableau.'),
 ('もう少し早___歩いてください。','く','Marche un peu plus vite, s\'il te plaît.'),
 ('図書館では静か___してください。','に','Sois silencieux à la bibliothèque.'),
 ('部屋をきれい___掃除しました。','に',"J'ai bien nettoyé la chambre.")])
t = theme('s1-c05', 'Cours 5 · Style neutre')
conj(t, "ます→辞書形, ません→ない, ました→た, ませんでした→なかった. です→だ (nom, な-adj), mais い-adj sans だ : 高いです→高い.", [
 ('行きます','いきます','Style neutre','行く','いく','aller'), ('行きません','いきません','Style neutre','行かない','いかない','ne pas aller'),
 ('行きました','いきました','Style neutre','行った','いった','être allé'), ('行きませんでした','いきませんでした','Style neutre','行かなかった','いかなかった',"ne pas être allé"),
 ('食べました','たべました','Style neutre','食べた','たべた','avoir mangé'), ('来ません','きません','Style neutre','来ない','こない','ne pas venir'),
 ('しました','しました','Style neutre','した','した','avoir fait'), ('高いです','たかいです','Style neutre','高い','たかい','être cher'),
 ('高くなかったです','たかくなかったです','Style neutre','高くなかった','たかくなかった',"ne pas avoir été cher"),
 ('静かです','しずかです','Style neutre','静かだ','しずかだ','être calme'), ('静かでした','しずかでした','Style neutre','静かだった','しずかだった','avoir été calme'),
 ('学生です','がくせいです','Style neutre','学生だ','がくせいだ','être étudiant'),
 ('学生じゃありません','がくせいじゃありません','Style neutre','学生じゃない','がくせいじゃない',"ne pas être étudiant"),
 ('雨でした','あめでした','Style neutre','雨だった','あめだった',"c'était la pluie (il a plu)"),
 ('待っています','まっています','Style neutre','待っている','まっている',"être en train d'attendre")])
t = theme('s1-c06', 'Cours 6 · Forme neutre, と, でしょう, のだ')
cloze(t, 'Citation, でしょう, のだ', "Devant と思う・と言う, でしょう et のだ : forme neutre. Nom et な-adj : だ devant と, rien devant でしょう, な devant のだ (静かなんです).", [
 ('明日は雨が降る___思います。','と','Je pense qu\'il pleuvra demain.'),
 ('先生はあした休み___と言いました。','だ','Le professeur a dit que demain serait jour de congé.'),
 ('あの人はたぶん学生___。','でしょう/だろう','Cette personne est sans doute étudiante.'),
 ('明日はたぶん晴れる___。','でしょう/だろう','Demain, il fera sans doute beau.'),
 ('どうして遅れた___ですか。','ん/の','Pourquoi es-tu en retard ?'),
 ('頭が痛い___です。','ん/の',"C'est que j'ai mal à la tête."),
 ('この町は静か___んです。','な',"C'est que cette ville est calme."),
 ('彼は来ない___思います。','と',"Je pense qu'il ne viendra pas."),
 ('田中さんは日本へ行く___言っていました。','と','M. Tanaka disait qu\'il allait au Japon.'),
 ('この問題は簡単___と思います。','だ','Je pense que ce problème est simple.'),
 ('姉は昨日、病気___んです。','だった',"C'est que ma sœur était malade hier."),
 ('もう少し待ちましょう。彼はすぐ来る___。','でしょう/だろう','Attendons encore un peu. Il va sûrement arriver bientôt.'),
 ('これは誰の傘な___ですか。','ん/の','À qui est ce parapluie, au juste ?'),
 ('友だちは試験が難しかった___言いました。','と',"Mon ami a dit que l'examen était difficile."),
 ('日本語の勉強は楽しい___思いませんか。','と',"Tu ne trouves pas que l'étude du japonais est amusante ?")])
t = theme('s1-c07', 'Cours 7 · Transitif/intransitif, factitif')
conj(t, "Factitif (faire faire, laisser faire). Groupe 1 : u → a + せる (書かせる). Groupe 2 : る→させる. する→させる, 来る→こさせる.", [
 ('書く','かく','Forme factitive','書かせる','かかせる','écrire'), ('読む','よむ','Forme factitive','読ませる','よませる','lire'),
 ('待つ','まつ','Forme factitive','待たせる','またせる','attendre'), ('食べる','たべる','Forme factitive','食べさせる','たべさせる','manger'),
 ('来る','くる','Forme factitive','来させる','こさせる','venir'), ('する','する','Forme factitive','させる','させる','faire'),
 ('休む','やすむ','Forme factitive','休ませる','やすませる','se reposer')])
cloze(t, 'Transitif et intransitif', "Transitif : を + action (ドアを開ける). Intransitif : が + changement d'état (ドアが開く). Paires : 開ける/開く, 閉める/閉まる, つける/つく, 消す/消える, 入れる/入る.", [
 ('風でドア___開きました。','が',"La porte s'est ouverte à cause du vent."),
 ('暑いので窓___開けましょう。','を','Il fait chaud, ouvrons la fenêtre.'),
 ('部屋の電気が___います。','ついて','La lumière de la chambre est allumée.'),
 ('寝る前に電気を___ください。','けして','Éteins la lumière avant de dormir.'),
 ('あの店は八時に___。','しまります','Ce magasin ferme à 8 h.'),
 ('かばんに本を___。','いれました',"J'ai mis le livre dans mon sac."),
 ('母は子どもに野菜を食べ___。','させました','La mère a fait manger des légumes à son enfant.'),
 ('今日は早く帰ら___ください。','せて',"Laissez-moi rentrer tôt aujourd'hui, s'il vous plaît.")])
t = theme('s1-c08', 'Cours 8 · Relatives, noms formels')
cloze(t, 'Relatives, とき, 場合, 前, 後', "La proposition déterminante se place avant le nom, à la forme neutre (が peut devenir の). とき, 場合 ; 前に après le dictionnaire, 後で après la forme en た.", [
 ('これは母___作ったケーキです。','が/の',"C'est le gâteau que ma mère a fait."),
 ('昨日___映画はとても面白かったです。','みた',"Le film que j'ai vu hier était très intéressant."),
 ('日本で___写真を見せてください。','とった','Montre-moi les photos que tu as prises au Japon.'),
 ('あそこで本を読んでいる___は私の兄です。','ひと',"La personne qui lit là-bas, c'est mon grand frère."),
 ('子どもの___、よくこの公園で遊びました。','とき',"Quand j'étais enfant, je jouais souvent dans ce parc."),
 ('暇___とき、何をしますか。','な','Que fais-tu quand tu as du temps libre ?'),
 ('雨の___は、試合は中止です。','ばあい','En cas de pluie, le match est annulé.'),
 ('寝る___に歯をみがきます。','まえ','Je me brosse les dents avant de dormir.'),
 ('食事の___で薬を飲んでください。','あと','Prenez le médicament après le repas.'),
 ('授業が___後で、図書館へ行きます。','おわった','Après le cours, je vais à la bibliothèque.'),
 ('日本へ___前に、ひらがなを覚えました。','いく',"Avant d'aller au Japon, j'ai appris les hiragana."),
 ('わからない___は先生に聞いてください。','とき/ばあい','Quand tu ne comprends pas, demande au professeur.'),
 ('髪が___人は誰ですか。','ながい','Qui est la personne aux cheveux longs ?'),
 ('これは私がいつも___道です。','とおる',"C'est le chemin que je prends toujours."),
 ('静か___ところで勉強したいです。','な','Je veux étudier dans un endroit calme.')])
t = theme('s1-c09', 'Cours 9 · Passif, factitif passif')
conj(t, "Passif : groupe 1 u→a+れる (書かれる), groupe 2 る→られる, する→される, 来る→こられる. Factitif passif (être forcé de) : 待たされる, 食べさせられる.", [
 ('書く','かく','Forme passive','書かれる','かかれる','écrire'), ('呼ぶ','よぶ','Forme passive','呼ばれる','よばれる','appeler'),
 ('叱る','しかる','Forme passive','叱られる','しかられる','gronder'), ('食べる','たべる','Forme passive','食べられる','たべられる','manger'),
 ('見る','みる','Forme passive','見られる','みられる','voir'), ('する','する','Forme passive','される','される','faire'),
 ('来る','くる','Forme passive','来られる','こられる','venir'),
 ('待つ','まつ','Factitif passif','待たされる','またされる','attendre (être forcé d\'attendre)'),
 ('飲む','のむ','Factitif passif','飲まされる','のまされる','boire (être forcé de boire)'),
 ('食べる','たべる','Factitif passif','食べさせられる','たべさせられる','manger (être forcé de manger)')])
cloze(t, 'Phrase passive', "Au passif, l'auteur de l'action prend に : 先生に叱られた. Passif de gêne : 雨に降られた (j'ai été surpris par la pluie).", [
 ('弟は先生___叱られました。',"に","Mon petit frère s'est fait gronder par le professeur."),
 ('電車で足を___。','ふまれました',"Je me suis fait marcher sur le pied dans le train."),
 ('昨日、雨___降られました。','に',"Hier, j'ai été surpris par la pluie."),
 ('この本はたくさんの人に___います。','よまれて','Ce livre est lu par beaucoup de gens.'),
 ('子どものころ、母に毎日ピアノを___。','れんしゅうさせられました','Enfant, ma mère me forçait à faire du piano tous les jours.')])
t = theme('s1-c10', 'Cours 10 · Subordination, focalisation')
cloze(t, 'かどうか, interrogatif + か, のは', "Question incluse : mot interrogatif + か (何時に来るか) ; oui ou non : かどうか. Focalisation : 〜のは X です ; cause : 〜のは〜からです.", [
 ('明日来る___どうか、まだわかりません。','か','Je ne sais pas encore si je viendrai demain.'),
 ('彼が何時に来る___知っていますか。','か','Sais-tu à quelle heure il vient ?'),
 ('このパソコンが使える___どうか確認してください。','か','Vérifie si cet ordinateur fonctionne.'),
 ('どこで会う___決めましょう。','か','Décidons où nous nous retrouvons.'),
 ('試験に合格した___どうか、教えてください。','か',"Dis-moi si tu as réussi l'examen."),
 ('私が一番好きな___は夏です。','の',"Ce que je préfère, c'est l'été."),
 ('日本語を勉強している___は、アニメが好きだからです。','の',"Si j'étudie le japonais, c'est parce que j'aime l'animation."),
 ('遅れたのは、電車が止まった___です。','から','Si je suis en retard, c\'est parce que le train s\'est arrêté.'),
 ('この写真を撮った___は兄です。','の',"C'est mon grand frère qui a pris cette photo."),
 ('ここに来た___は初めてです。','の',"C'est la première fois que je viens ici."),
 ('誰がやった___わかりません。','か','Je ne sais pas qui l\'a fait.'),
 ('おいしい___どうか、食べてみてください。','か','Goûte pour voir si c\'est bon.'),
 ('私が生まれた___は東京です。','の',"C'est à Tokyo que je suis né."),
 ('何を買えばいい___わかりません。','か','Je ne sais pas quoi acheter.'),
 ('休んだのは、熱があった___です。','から',"Si j'ai été absent, c'est parce que j'avais de la fièvre.")])
t = theme('s1-c11', 'Cours 11 · Nominalisation の, こと')
cloze(t, 'Nominalisation : の ou こと', "の avec les verbes de perception (見る, 聞こえる) et d'attente. こと avec です, ができる, にする, になる, がある (ことがある + た : il m'est déjà arrivé de).", [
 ('私の趣味は本を読む___です。','こと',"Mon passe-temps, c'est la lecture."),
 ('子どもたちが遊んでいる___が見えます。','の','On voit les enfants jouer.'),
 ('ピアノを弾く___ができます。','こと','Je sais jouer du piano.'),
 ('日本へ行った___があります。','こと',"Je suis déjà allé au Japon."),
 ('隣の人が歌っている___が聞こえます。','の',"J'entends le voisin chanter."),
 ('毎日運動する___にしました。','こと',"J'ai décidé de faire du sport tous les jours."),
 ('絵を描く___が好きです。','の/こと',"J'aime dessiner."),
 ('彼が来る___を待っています。','の',"J'attends qu'il vienne."),
 ('漢字を覚える___は大変です。','の/こと',"Mémoriser les kanji, c'est dur."),
 ('来月から東京で働く___になりました。','こと',"Il a été décidé que je travaillerai à Tokyo à partir du mois prochain."),
 ('鍵をかける___を忘れました。','の',"J'ai oublié de fermer à clé."),
 ('納豆を食べた___がありません。','こと',"Je n'ai jamais mangé de natto."),
 ('雨が降っている___に気がつきました。','の',"Je me suis rendu compte qu'il pleuvait."),
 ('時々、朝ご飯を食べない___があります。','こと',"Il m'arrive de ne pas prendre de petit-déjeuner."),
 ('彼が泣いている___を初めて見ました。','の',"C'est la première fois que je le vois pleurer.")])
