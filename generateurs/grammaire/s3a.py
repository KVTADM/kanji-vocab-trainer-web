from lib import *
section('s3', 'Semestre 3 (L2)', 'cursus', 'Fascicule de grammaire L2, semestre 3 : keigo, oral, discours')
t = theme('s3-u1t1', 'Keigo 1 · Rendre visite (sonkeigo)')
conj(t, "Sonkeigo : お + radical + になる (お読みになる), passif honorifique (使われる), ou verbe spécifique : いらっしゃる, おっしゃる, 召し上がる, ご覧になる, なさる, くださる.", [
 ('行く','いく','Forme honorifique','いらっしゃる','いらっしゃる','aller'), ('いる','いる','Forme honorifique','いらっしゃる','いらっしゃる','être là'),
 ('言う','いう','Forme honorifique','おっしゃる','おっしゃる','dire'), ('食べる','たべる','Forme honorifique','召し上がる','めしあがる','manger'),
 ('見る','みる','Forme honorifique','ご覧になる','ごらんになる','regarder'), ('する','する','Forme honorifique','なさる','なさる','faire'),
 ('知っている','しっている','Forme honorifique','ご存じだ','ごぞんじだ','savoir'), ('くれる','くれる','Forme honorifique','くださる','くださる','me donner'),
 ('寝る','ねる','Forme honorifique','お休みになる','おやすみになる','dormir'), ('書く','かく','Forme honorifique','お書きになる','おかきになる','écrire'),
 ('読む','よむ','Forme honorifique','お読みになる','およみになる','lire'), ('待つ','まつ','Forme honorifique','お待ちになる','おまちになる','attendre'),
 ('帰る','かえる','Forme honorifique','お帰りになる','おかえりになる','rentrer'), ('使う','つかう','Passif honorifique','使われる','つかわれる','utiliser'),
 ('来る','くる','Passif honorifique','来られる','こられる','venir')])
t = theme('s3-u1t2', 'Keigo 2 · Saluer (kenjôgo)')
conj(t, "Kenjôgo (modestie) : お + radical + する (お持ちする) ou verbe spécifique : 参る, おる, 申す, いたす, いただく, 拝見する, 伺う, 存じる, お目にかかる, 差し上げる.", [
 ('行く','いく','Forme de modestie','参る','まいる','aller'), ('いる','いる','Forme de modestie','おる','おる','être là'),
 ('言う','いう','Forme de modestie','申す','もうす','dire'), ('食べる','たべる','Forme de modestie','いただく','いただく','manger'),
 ('見る','みる','Forme de modestie','拝見する','はいけんする','regarder'), ('する','する','Forme de modestie','いたす','いたす','faire'),
 ('知っている','しっている','Forme de modestie','存じている','ぞんじている','savoir'), ('会う','あう','Forme de modestie','お目にかかる','おめにかかる','rencontrer'),
 ('聞く','きく','Forme de modestie','伺う','うかがう','demander, écouter'), ('訪ねる','たずねる','Forme de modestie','伺う','うかがう','rendre visite'),
 ('あげる','あげる','Forme de modestie','差し上げる','さしあげる','donner'), ('もらう','もらう','Forme de modestie','いただく','いただく','recevoir'),
 ('持つ','もつ','Forme de modestie','お持ちする','おもちする','porter'), ('待つ','まつ','Forme de modestie','お待ちする','おまちする','attendre'),
 ('来る','くる','Forme de modestie','参る','まいる','venir')])
t = theme('s3-u1t3', 'Keigo 3 · Inviter')
cloze(t, 'Inviter poliment', "Inviter : 〜ませんか, いかがですか, よろしければ. Questionner l'intention : ご予定ですか, おつもりですか. Forme durative modeste : 〜ております. Rassurer : お気になさらないでください.", [
 ('来週の土曜日、よろしければ、うちにいらっしゃい___か。','ません',"Samedi prochain, si cela vous convient, ne viendriez-vous pas chez nous ?"),
 ('お茶でも___ですか。','いかが',"Que diriez-vous d'un thé ?"),
 ('週末は何をなさる___ですか。','ごよてい','Que prévoyez-vous de faire ce week-end ?'),
 ('夏休みはどちらへいらっしゃる___ですか。','おつもり','Où comptez-vous aller pendant les vacances ?'),
 ('皆様のお越しをお待ちして___。','おります','Nous attendons votre venue.'),
 ('父は今、出かけて___。','おります','Mon père est sorti en ce moment.'),
 ('よろしかったら、ご一緒し___か。','ません','Si vous le souhaitez, voulez-vous vous joindre à nous ?'),
 ('ぜひ___ください。','いらして/いらっしゃって/おいで','Venez donc, je vous en prie.'),
 ('また___お越しください。','ぜひ','Revenez nous voir sans faute.'),
 ('ご都合___よろしければ、お越しください。','が','Si cela vous convient, venez donc.'),
 ('残念ですが、また今度___。','ぜひ','Dommage. Une autre fois, avec plaisir.'),
 ('お気になさら___ください。','ないで','Ne vous en faites pas.'),
 ('私どもも楽しみにして___。','おります','Nous nous en réjouissons aussi.'),
 ('何時ごろ___になりますか。','おつき','À quelle heure arriverez-vous ?'),
 ('ご家族の皆様にもよろしくお伝え___。','ください','Transmettez mes amitiés à toute votre famille.')])
t = theme('s3-u1t4', 'Keigo 4 · Demander')
cloze(t, 'Formuler une demande', "Introduire : すみませんが, 恐れ入りますが, 申し訳ないんですが. Demander : 〜ていただけませんか, 〜ていただきたいんですが, 〜ていただけるとありがたいんですが.", [
 ('恐れ入りますが、もう一度説明して___ませんか。','いただけ',"Je suis désolé, pourriez-vous l'expliquer encore une fois ?"),
 ('この書類を見て___たいんですが。','いただき',"J'aimerais que vous jetiez un œil à ce document."),
 ('明日までにお返事をいただける___ありがたいんですが。','と',"Je vous serais reconnaissant de me répondre d'ici demain."),
 ('___が、窓を閉めていただけませんか。','おそれいります','Excusez-moi, pourriez-vous fermer la fenêtre ?'),
 ('申し訳___んですが、少し静かにしていただけますか。','ない',"Je suis désolé, pourriez-vous faire un peu moins de bruit ?"),
 ('お名前をこちらに書いて___。','ください/いただけますか','Inscrivez votre nom ici, s\'il vous plaît.'),
 ('推薦状を書いて___でしょうか。','いただけない','Pourriez-vous me rédiger une lettre de recommandation ?'),
 ('ちょっとお願いが___んですが。','ある',"J'aurais une petite faveur à vous demander."),
 ('お忙しいところ___ありませんが、少しよろしいですか。','もうしわけ',"Désolé de vous déranger alors que vous êtes occupé, auriez-vous un moment ?"),
 ('これ、ちょっと貸して___ない？','くれ/もらえ','Tu peux me prêter ça ?'),
 ('そこを何とか___できませんか。','おねがい',"Ne pourriez-vous pas faire quelque chose, je vous en prie ?"),
 ('もう一度だけ考えて___ませんか。','いただけ','Pourriez-vous y réfléchir encore une fois ?'),
 ('ペンをお借りし___もよろしいですか。','て',"Puis-je vous emprunter un stylo ?"),
 ('お手数___おかけしますが、よろしくお願いします。','を','Désolé pour le dérangement, je compte sur vous.'),
 ('少々お待ち___。','ください','Veuillez patienter un instant.')])
t = theme('s3-u1t5', 'Keigo 5 · Refuser')
cloze(t, 'Décliner poliment', "Décliner : せっかくですが, あいにく, 残念ですが. Raison elliptique : 〜まして / 〜でして. Refus : 遠慮させていただきます. Rassurer : また誘ってください, 次の機会にぜひ.", [
 ('___ですが、その日は都合が悪いんです。','せっかく',"C'est très gentil, mais ce jour-là ne me convient pas."),
 ('___、明日は予定が入っておりまして。','あいにく',"Malheureusement, j'ai déjà quelque chose de prévu demain."),
 ('その日はちょっと用事があり___……。','まして',"C'est que ce jour-là, j'ai une affaire à régler…"),
 ('母が病気___、今日は伺えません。','でして','Ma mère est malade, je ne pourrai pas venir aujourd\'hui.'),
 ('残念ですが、今回は遠慮___いただきます。','させて','C\'est dommage, mais cette fois je me permets de décliner.'),
 ('せっかく誘っていただいたのに、申し訳___。','ありません/ございません',"Je suis désolé, alors que vous m'aviez gentiment invité."),
 ('また次の機会に___誘ってください。','ぜひ','Invitez-moi sans faute à la prochaine occasion.'),
 ('今回は___させていただきます。','えんりょ','Je me permets de décliner cette fois-ci.'),
 ('ありがたいお話ですが、お断り___いただきます。','させて',"C'est une offre généreuse, mais je me permets de refuser."),
 ('行きたいのは___なんですが、仕事がありまして。','やまやま',"J'aimerais beaucoup y aller, mais j'ai du travail."),
 ('お気持ちだけ___いただきます。','ありがたく',"Je n'en retiens que l'intention, merci beaucoup."),
 ('ご期待に___ず、申し訳ありません。','そえ','Je suis désolé de ne pas répondre à vos attentes.'),
 ('今日は先約が___、また今度お願いします。','ありまして',"J'ai un engagement antérieur aujourd'hui, une autre fois s'il vous plaît."),
 ('また___をかけてくださいね。','こえ',"N'hésitez pas à me reproposer."),
 ('またの機会を楽しみに___おります。','して',"Je me réjouis d'avance d'une prochaine occasion.")])
t = theme('s3-u1t6', 'Keigo 6 · Proposer son aide')
cloze(t, "Proposer son aide", "Proposer : お／ご + radical + しましょうか (お持ちしましょうか). Demande modeste : 〜させていただけませんか, 〜させてください (factitif + もらう, いただく).", [
 ('荷物をお持ち___ましょうか。','し','Voulez-vous que je porte vos bagages ?'),
 ('駅までお送り___ましょうか。','いたし','Voulez-vous que je vous raccompagne à la gare ?'),
 ('会場まで私がご案内___。','します/いたします',"Je vais vous guider jusqu'à la salle."),
 ('このパソコンを使わ___いただけませんか。','せて','Me permettriez-vous d\'utiliser cet ordinateur ?'),
 ('今日は早く帰ら___もらえませんか。','せて',"Pourriez-vous me laisser rentrer tôt aujourd'hui ?"),
 ('ぜひ私に___ください。','やらせて',"Laissez-moi m'en charger, je vous en prie."),
 ('資料をお送り___か。','しましょう','Voulez-vous que je vous envoie les documents ?'),
 ('何かお手伝いできる___はありますか。','こと','Y a-t-il quelque chose que je puisse faire pour vous aider ?'),
 ('傘をお貸し___ましょうか。','し','Voulez-vous que je vous prête un parapluie ?'),
 ('少し休ま___いただきます。','せて','Je me permets de me reposer un peu.'),
 ('ここで写真を撮らせて___よろしいでしょうか。','いただいても','Puis-je prendre des photos ici ?'),
 ('お茶をお入れ___ましょうか。','し','Voulez-vous que je vous serve du thé ?'),
 ('その件については、私から説明さ___いただきます。','せて',"Permettez-moi d'expliquer moi-même ce point."),
 ('タクシーをお呼び___ましょうか。','し','Voulez-vous que j\'appelle un taxi ?'),
 ('何でも___ってください。','おっしゃ',"N'hésitez pas à me demander quoi que ce soit.")])
