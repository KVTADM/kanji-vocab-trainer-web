from lib import *
section('bases', 'Bases (Débutant)', 'cursus', 'Nombres, compteurs, heure, dates et couleurs')
t = theme('b-nombres', 'Nombres')
lect(t, 'Lire les nombres', "Attention aux sons qui changent : 300 さんびゃく, 600 ろっぴゃく, 800 はっぴゃく, 3000 さんぜん, 8000 はっせん. 4 et 7 ont deux lectures (よん/し, なな/しち).", [
 ('四', 'よん/し', 'quatre (4)'), ('七', 'なな/しち', 'sept (7)'), ('九', 'きゅう/く', 'neuf (9)'),
 ('十四', 'じゅうよん/じゅうし', 'quatorze (14)'), ('二十', 'にじゅう', 'vingt (20)'),
 ('三十七', 'さんじゅうなな/さんじゅうしち', 'trente-sept (37)'), ('百', 'ひゃく', 'cent (100)'),
 ('三百', 'さんびゃく', 'trois cents (300)'), ('六百', 'ろっぴゃく', 'six cents (600)'),
 ('八百', 'はっぴゃく', 'huit cents (800)'), ('千', 'せん', 'mille (1 000)'), ('三千', 'さんぜん', 'trois mille (3 000)'),
 ('八千', 'はっせん', 'huit mille (8 000)'), ('一万', 'いちまん', 'dix mille (10 000)'), ('百万', 'ひゃくまん', 'un million (1 000 000)')])
t = theme('b-compteurs1', 'Compteurs 1 (objets, animaux)')
lect(t, "Compteurs d'objets", "本 objets longs, 枚 objets plats, 冊 livres, 台 machines et véhicules, 匹 petits animaux. Avec 1, 3, 6, 8 et 10, le son change : いっぽん, さんぼん, ろっぽん, いっぴき…", [
 ('一本', 'いっぽん', 'un (objet long : stylo, bouteille)'), ('三本', 'さんぼん', 'trois (objets longs)'),
 ('六本', 'ろっぽん', 'six (objets longs)'), ('九本', 'きゅうほん', 'neuf (objets longs)'),
 ('二枚', 'にまい', 'deux (objets plats : feuilles, timbres)'), ('五枚', 'ごまい', 'cinq (objets plats)'),
 ('一冊', 'いっさつ', 'un (livre, cahier)'), ('八冊', 'はっさつ', 'huit (livres)'), ('十冊', 'じゅっさつ/じっさつ', 'dix (livres)'),
 ('一台', 'いちだい', 'un (machine, véhicule)'), ('四台', 'よんだい', 'quatre (machines, véhicules)'),
 ('一匹', 'いっぴき', 'un (petit animal)'), ('三匹', 'さんびき', 'trois (petits animaux)'),
 ('六匹', 'ろっぴき', 'six (petits animaux)'), ('十匹', 'じゅっぴき/じっぴき', 'dix (petits animaux)')])
t = theme('b-compteurs2', 'Compteurs 2 (personnes, fois, étages)')
lect(t, 'Compteurs courants', "人 : ひとり, ふたり, puis 〜にん (よにん). つ : de ひとつ à ここのつ. 個 petits objets, 回 fois, 階 étages (さんがい), 歳 âge (20 ans : はたち).", [
 ('一人', 'ひとり', 'une personne'), ('二人', 'ふたり', 'deux personnes'), ('四人', 'よにん', 'quatre personnes'),
 ('七人', 'ななにん/しちにん', 'sept personnes'), ('一つ', 'ひとつ', 'une chose'), ('四つ', 'よっつ', 'quatre choses'),
 ('九つ', 'ここのつ', 'neuf choses'), ('一個', 'いっこ', 'un (petit objet : pomme, œuf)'), ('六個', 'ろっこ', 'six (petits objets)'),
 ('一回', 'いっかい', 'une fois'), ('三回', 'さんかい', 'trois fois'), ('三階', 'さんがい', 'troisième niveau (étage)'),
 ('八階', 'はちかい/はっかい', 'huitième niveau (étage)'), ('二十歳', 'はたち', 'vingt ans (âge)'), ('八歳', 'はっさい', 'huit ans (âge)')])
t = theme('b-heure', "L'heure")
lect(t, "Dire l'heure", "4 h よじ, 7 h しちじ, 9 h くじ. Minutes : ふん après 2, 5, 7, 9 (にふん) ; ぷん après 1, 3, 4, 6, 8, 10 (いっぷん, さんぷん, よんぷん…). Demie : はん.", [
 ('一時', 'いちじ', 'une heure (1 h)'), ('四時', 'よじ', 'quatre heures (4 h)'), ('七時', 'しちじ', 'sept heures (7 h)'),
 ('九時', 'くじ', 'neuf heures (9 h)'), ('十時半', 'じゅうじはん', 'dix heures et demie'), ('一分', 'いっぷん', 'une minute'),
 ('二分', 'にふん', 'deux minutes'), ('三分', 'さんぷん', 'trois minutes'), ('四分', 'よんぷん', 'quatre minutes'),
 ('五分', 'ごふん', 'cinq minutes'), ('六分', 'ろっぷん', 'six minutes'), ('八分', 'はっぷん/はちふん', 'huit minutes'),
 ('十分', 'じゅっぷん/じっぷん', 'dix minutes'), ('午前九時', 'ごぜんくじ', '9 h du matin'), ('午後四時', 'ごごよじ', '4 h de l\'après-midi')])
t = theme('b-dates', 'Jours et dates')
lect(t, 'Les jours du mois', "Du 1er au 10 : lectures japonaises (ついたち, ふつか, みっか… とおか). À retenir aussi : 14日 じゅうよっか, 20日 はつか, 24日 にじゅうよっか.", [
 ('一日', 'ついたち', 'le 1er (du mois)'), ('二日', 'ふつか', 'le 2 (du mois)'), ('三日', 'みっか', 'le 3'),
 ('四日', 'よっか', 'le 4'), ('五日', 'いつか', 'le 5'), ('六日', 'むいか', 'le 6'), ('七日', 'なのか', 'le 7'),
 ('八日', 'ようか', 'le 8'), ('九日', 'ここのか', 'le 9'), ('十日', 'とおか', 'le 10'), ('十四日', 'じゅうよっか', 'le 14'),
 ('二十日', 'はつか', 'le 20'), ('二十四日', 'にじゅうよっか', 'le 24'), ('月曜日', 'げつようび', 'lundi'), ('木曜日', 'もくようび', 'jeudi')])
t = theme('b-mois', 'Mois, années, durées')
lect(t, 'Mois et durées', "Mois : 〜がつ (4 しがつ, 7 しちがつ, 9 くがつ). Durées : 〜かげつ (mois), 〜しゅうかん (semaines), 〜じかん (heures), 〜ねん (4 ans : よねん).", [
 ('四月', 'しがつ', 'avril'), ('七月', 'しちがつ', 'juillet'), ('九月', 'くがつ', 'septembre'), ('十二月', 'じゅうにがつ', 'décembre'),
 ('一か月', 'いっかげつ', 'un mois (durée)'), ('六か月', 'ろっかげつ', 'six mois (durée)'), ('一年', 'いちねん', 'un an (durée)'),
 ('四年', 'よねん', 'quatre ans (durée)'), ('一週間', 'いっしゅうかん', 'une semaine (durée)'), ('二日間', 'ふつかかん', 'deux jours (durée)'),
 ('三時間', 'さんじかん', 'trois heures (durée)'), ('毎朝', 'まいあさ', 'chaque matin'), ('来年', 'らいねん', "l'année prochaine"),
 ('先週', 'せんしゅう', 'la semaine dernière'), ('去年', 'きょねん', "l'année dernière")])
t = theme('b-couleurs', 'Couleurs')
lect(t, 'Les couleurs', "Seules quelques couleurs ont une forme adjectif en い : 赤い, 青い, 白い, 黒い, 黄色い, 茶色い. Les autres s'emploient avec の : 緑の車.", [
 ('赤', 'あか', 'rouge (nom)'), ('青', 'あお', 'bleu (nom)'), ('白', 'しろ', 'blanc (nom)'), ('黒', 'くろ', 'noir (nom)'),
 ('黄色', 'きいろ', 'jaune (nom)'), ('茶色', 'ちゃいろ', 'marron (nom)'), ('緑', 'みどり', 'vert'), ('紫', 'むらさき', 'violet'),
 ('灰色', 'はいいろ', 'gris'), ('水色', 'みずいろ', 'bleu clair'), ('金色', 'きんいろ', 'doré'), ('赤い', 'あかい', 'rouge (adjectif)'),
 ('青い', 'あおい', 'bleu (adjectif)'), ('黄色い', 'きいろい', 'jaune (adjectif)'), ('茶色い', 'ちゃいろい', 'marron (adjectif)')])
