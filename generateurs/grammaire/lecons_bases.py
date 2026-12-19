from lec import *
L('b-nombres', "Les nombres japonais se construisent comme un calcul : 23 = deux dizaines et trois (にじゅうさん). Il suffit de connaître 1 à 10, puis 百 (100), 千 (1 000) et 万 (10 000).", [
 P("De 1 à 10", "Chaque chiffre a une lecture « chinoise » utilisée pour compter. 4, 7 et 9 ont deux lectures : on préfère よん, なな et きゅう, plus sûres à l'oral.",
   (['Chiffre', 'Lecture', 'Chiffre', 'Lecture'], [['1 一', 'いち', '6 六', 'ろく'], ['2 二', 'に', '7 七', 'なな / しち'], ['3 三', 'さん', '8 八', 'はち'], ['4 四', 'よん / し', '9 九', 'きゅう / く'], ['5 五', 'ご', '10 十', 'じゅう']]),
   [('電話番号は四七九です。', 'Le numéro de téléphone, c’est 479.')]),
 P("Les dizaines et les centaines", "On dit le multiplicateur puis l'unité : 30 = さん + じゅう, 400 = よん + ひゃく. Certains mots changent de son pour être plus faciles à dire.",
   (['Nombre', 'Lecture', 'Ce qui change'], [['300', 'さんびゃく', 'ひゃく devient びゃく'], ['600', 'ろっぴゃく', 'ろく + ひゃく → ろっぴゃく'], ['800', 'はっぴゃく', 'はち + ひゃく → はっぴゃく'], ['3 000', 'さんぜん', 'せん devient ぜん'], ['8 000', 'はっせん', 'はち + せん → はっせん']]),
   [('このかばんは三千円です。', 'Ce sac coûte 3 000 yens.'), ('六百人が来ました。', '600 personnes sont venues.')],
   ["100 et 1 000 se disent ひゃく et せん tout seuls : pas de いち devant (いちまん pour 10 000, en revanche)."]),
 P("万 : compter par 10 000", "Le japonais groupe les grands nombres par 4 chiffres. 10 000 = いちまん, 100 000 = じゅうまん, 1 000 000 = ひゃくまん.",
   (['Nombre', 'Lecture'], [['10 000', 'いちまん'], ['50 000', 'ごまん'], ['100 000', 'じゅうまん'], ['1 000 000', 'ひゃくまん']]),
   [('この車は百万円です。', 'Cette voiture coûte un million de yens.')],
   ["Ne pas traduire « cent mille » mot à mot : c'est じゅうまん (dix « dix-mille »)."]),
], ["1 à 10, puis 百, 千, 万 : tout se combine.", "Sons qui changent : さんびゃく, ろっぴゃく, はっぴゃく, さんぜん, はっせん.", "4, 7, 9 : よん, なな, きゅう sont les plus courants."],
[('四', "4 a deux lectures : よん (la plus courante) et し (évitée car elle se prononce comme « mort »)."), ('七', "7 : なな ou しち, les deux sont justes."), ('九', "9 : きゅう ou く (く surtout pour l'heure : 九時 くじ)."),
 ('十四', "14 = じゅう (10) + よん (4). On peut aussi dire じゅうし."), ('二十', "20 = に (2) × じゅう (10) : にじゅう."), ('三十七', "37 = さん × じゅう + なな : さんじゅうなな (ou さんじゅうしち)."),
 ('百', "100 se dit ひゃく tout seul, sans いち devant."), ('三百', "Après 3, ひゃく devient びゃく : さんびゃく."), ('六百', "ろく + ひゃく se contracte : ろっぴゃく (petit っ et ぴ)."), ('八百', "はち + ひゃく se contracte : はっぴゃく."),
 ('千', "1 000 se dit せん tout seul."), ('三千', "Après 3, せん devient ぜん : さんぜん."), ('八千', "はち + せん se contracte : はっせん."), ('一万', "10 000 = いちまん : ici on dit bien いち devant まん."), ('百万', "1 000 000 = 100 × 10 000 : ひゃくまん.")])

L('b-compteurs1', "En japonais, on ne dit pas « trois crayons » mais « crayon, trois-objets-longs » : le nombre est suivi d'un compteur qui dépend de la forme de la chose comptée.", [
 P("Quel compteur pour quoi ?", "Le compteur se choisit selon la forme ou la nature de l'objet.",
   (['Compteur', 'Pour', 'Exemples'], [['本 ほん', 'objets longs et fins', 'stylos, bouteilles, arbres'], ['枚 まい', 'objets plats', 'feuilles, tickets, T-shirts'], ['冊 さつ', 'livres, cahiers', 'romans, magazines'], ['台 だい', 'machines, véhicules', 'voitures, ordinateurs'], ['匹 ひき', 'petits animaux', 'chats, poissons, insectes']]),
   [('ペンが三本あります。', 'Il y a trois stylos.'), ('切手を五枚ください。', 'Cinq timbres, s’il vous plaît.'), ('猫が二匹います。', 'Il y a deux chats.')]),
 P("Les sons qui changent", "Avec 1, 3, 6, 8 et 10, le compteur ou le nombre se modifie. Le petit っ apparaît avec 1, 6, 8, 10 ; avec 3, le son devient voisé (ぼん, びき).",
   (['', '本', '匹', '冊'], [['1', 'いっぽん', 'いっぴき', 'いっさつ'], ['3', 'さんぼん', 'さんびき', 'さんさつ'], ['6', 'ろっぽん', 'ろっぴき', 'ろくさつ'], ['8', 'はっぽん', 'はっぴき', 'はっさつ'], ['10', 'じゅっぽん', 'じゅっぴき', 'じゅっさつ']]),
   [('ビールを六本買いました。', "J'ai acheté six bières.")],
   ["枚 et 台 ne changent jamais : いちまい, さんまい, いちだい, はちだい.", "Avec 2, 4, 5, 7, 9 : rien ne change (にほん, よんほん, ごほん…)."]),
], ["Nombre + compteur : 三本, 二枚, 一冊.", "本 long, 枚 plat, 冊 livre, 台 machine, 匹 petit animal.", "1, 3, 6, 8, 10 : vérifier le son (いっぽん, さんぼん, ろっぽん)."],
[('一本', "いち + ほん se contracte : いっぽん (っ + ぽ)."), ('三本', "Après 3, ほん devient ぼん : さんぼん."), ('六本', "ろく + ほん se contracte : ろっぽん."), ('九本', "Avec 9, rien ne change : きゅうほん."),
 ('二枚', "枚 ne change jamais de son : にまい."), ('五枚', "枚 ne change jamais : ごまい."), ('一冊', "いち + さつ se contracte : いっさつ."), ('八冊', "はち + さつ se contracte : はっさつ."), ('十冊', "じゅう + さつ : じゅっさつ (ou じっさつ)."),
 ('一台', "台 ne change jamais : いちだい."), ('四台', "4 se lit よん devant un compteur : よんだい."), ('一匹', "いち + ひき : いっぴき (っ + ぴ)."), ('三匹', "Après 3, ひき devient びき : さんびき."), ('六匹', "ろく + ひき : ろっぴき."), ('十匹', "じゅう + ひき : じゅっぴき (ou じっぴき).")])

L('b-compteurs2', "Certains compteurs ont des formes à apprendre par cœur, surtout pour les personnes (ひとり, ふたり) et pour compter « en général » (ひとつ, ふたつ…).", [
 P("Compter les personnes : 人", "1 et 2 personnes ont des mots à part. À partir de 3, c'est le nombre + にん. 4 personnes : よにん (pas よんにん).",
   (['Nombre', 'Lecture'], [['1 人', 'ひとり'], ['2 人', 'ふたり'], ['3 人', 'さんにん'], ['4 人', 'よにん'], ['7 人', 'ななにん / しちにん']]),
   [('家族は四人です。', 'Nous sommes quatre dans la famille.'), ('一人で行きました。', 'J’y suis allé seul.')]),
 P("Compter les choses en général : つ", "Pour des objets sans compteur précis (fruits, idées, questions), on utilise la série japonaise, de 1 à 9. Au-delà de 10, on revient aux nombres simples.",
   (['1', '2', '3', '4', '5', '6', '7', '8', '9', '10'], [['ひとつ', 'ふたつ', 'みっつ', 'よっつ', 'いつつ', 'むっつ', 'ななつ', 'やっつ', 'ここのつ', 'とお']]),
   [('りんごを三つください。', 'Trois pommes, s’il vous plaît.')]),
 P("個, 回, 階, 歳", "個 (こ) petits objets ronds ou compacts, 回 (かい) nombre de fois, 階 (かい) étages, 歳 (さい) âge. Mêmes règles de petit っ avec 1, 6, 8, 10.",
   (['Compteur', '1', '3', '8'], [['個', 'いっこ', 'さんこ', 'はっこ'], ['回', 'いっかい', 'さんかい', 'はっかい'], ['階', 'いっかい', 'さんがい', 'はっかい / はちかい'], ['歳', 'いっさい', 'さんさい', 'はっさい']]),
   [('週に三回運動します。', 'Je fais du sport trois fois par semaine.'), ('事務所は三階です。', 'Le bureau est au 2e étage (3e niveau).')],
   ["20 ans se dit はたち, une forme spéciale.", "階 : さんがい (voisé) mais 回 : さんかい."]),
], ["ひとり, ふたり, puis 〜にん (よにん).", "ひとつ… ここのつ pour compter en général.", "階 après 3 : さんがい ; 20 ans : はたち."],
[('一人', "1 personne : mot spécial ひとり."), ('二人', "2 personnes : mot spécial ふたり."), ('四人', "4 personnes : よにん (on n'entend jamais よんにん)."), ('七人', "7 personnes : ななにん (ou しちにん)."),
 ('一つ', "Série japonaise pour compter en général : ひとつ."), ('四つ', "Série japonaise : よっつ."), ('九つ', "Série japonaise : ここのつ."), ('一個', "いち + こ : いっこ."), ('六個', "ろく + こ : ろっこ."),
 ('一回', "いち + かい : いっかい."), ('三回', "回 ne devient pas voisé : さんかい."), ('三階', "階 (étage) devient voisé après 3 : さんがい."), ('八階', "はちかい ou はっかい : les deux s'entendent."), ('二十歳', "20 ans a une lecture spéciale : はたち."), ('八歳', "はち + さい : はっさい.")])

L('b-heure', "Pour dire l'heure : nombre + 時 (じ) pour les heures, nombre + 分 (ふん/ぷん) pour les minutes, 半 (はん) pour la demie.", [
 P("Les heures", "Trois heures ont une lecture à retenir : 4 h よじ, 7 h しちじ, 9 h くじ.",
   (['Heure', 'Lecture'], [['1 時', 'いちじ'], ['4 時', 'よじ'], ['7 時', 'しちじ'], ['9 時', 'くじ'], ['10 時半', 'じゅうじはん']]),
   [('毎朝七時に起きます。', 'Je me lève tous les matins à 7 h.'), ('会議は四時半からです。', 'La réunion commence à 16 h 30.')],
   ["午前 (ごぜん) = matin, 午後 (ごご) = après-midi, placés avant l'heure : 午後三時."]),
 P("Les minutes", "分 se lit ふん après 2, 5, 7, 9, et ぷん après 1, 3, 4, 6, 8, 10 (avec un petit っ pour 1, 6, 8, 10).",
   (['Minutes', 'Lecture', 'Minutes', 'Lecture'], [['1', 'いっぷん', '6', 'ろっぷん'], ['2', 'にふん', '7', 'ななふん'], ['3', 'さんぷん', '8', 'はっぷん'], ['4', 'よんぷん', '9', 'きゅうふん'], ['5', 'ごふん', '10', 'じゅっぷん']]),
   [('駅まで五分です。', 'La gare est à cinq minutes.'), ('三時十分に会いましょう。', 'Retrouvons-nous à 3 h 10.')]),
], ["4 h よじ, 7 h しちじ, 9 h くじ.", "ふん après 2, 5, 7, 9 ; ぷん après 1, 3, 4, 6, 8, 10.", "半 = et demie ; 午前 / 午後 devant l'heure."],
[('一時', "Régulier : いち + じ."), ('四時', "4 h se lit よじ (ni よんじ ni しじ)."), ('七時', "7 h se lit しちじ."), ('九時', "9 h se lit くじ."), ('十時半', "半 (はん) = et demie : じゅうじはん."),
 ('一分', "Après 1 : いっぷん (っ + ぷ)."), ('二分', "Après 2 : ふん, sans changement : にふん."), ('三分', "Après 3 : ぷん : さんぷん."), ('四分', "Après 4 : よんぷん."), ('五分', "Après 5 : ふん : ごふん."), ('六分', "Après 6 : ろっぷん."), ('八分', "Après 8 : はっぷん (ou はちふん)."), ('十分', "10 minutes : じゅっぷん (ou じっぷん)."),
 ('午前九時', "午前 (ごぜん) = matin, avant l'heure ; 9 h = くじ."), ('午後四時', "午後 (ごご) = après-midi ; 4 h = よじ.")])

L('b-dates', "Les jours du 1er au 10 du mois (et le 14, le 20, le 24) ont des lectures japonaises à apprendre par cœur. Les autres se lisent simplement nombre + にち.", [
 P("Du 1er au 10", "Ces lectures servent aussi à compter les jours (ふつか = 2 jours).",
   (['Jour', 'Lecture', 'Jour', 'Lecture'], [['1er', 'ついたち', '6', 'むいか'], ['2', 'ふつか', '7', 'なのか'], ['3', 'みっか', '8', 'ようか'], ['4', 'よっか', '9', 'ここのか'], ['5', 'いつか', '10', 'とおか']]),
   [('五月五日は子どもの日です。', 'Le 5 mai, c’est la fête des enfants.')]),
 P("Les autres jours et la semaine", "11 じゅういちにち, 14 じゅうよっか, 20 はつか, 24 にじゅうよっか. Les jours de la semaine : 月曜日 lundi, 火曜日 mardi, 水曜日 mercredi, 木曜日 jeudi, 金曜日 vendredi, 土曜日 samedi, 日曜日 dimanche.",
   None, [('誕生日は三月二十日です。', 'Mon anniversaire est le 20 mars.'), ('木曜日は休みです。', 'Jeudi, je suis en congé.')],
   ["Le 1er (ついたち) ne sert pas à compter : « un jour » se dit いちにち.", "曜日 se lit ようび (voisé)."]),
], ["1er au 10 : ついたち, ふつか, みっか… とおか.", "14 じゅうよっか, 20 はつか, 24 にじゅうよっか.", "Jours de la semaine : 〜曜日 (ようび)."],
[('一日', "Le 1er du mois : ついたち."), ('二日', "Le 2 : ふつか."), ('三日', "Le 3 : みっか."), ('四日', "Le 4 : よっか."), ('五日', "Le 5 : いつか."), ('六日', "Le 6 : むいか."), ('七日', "Le 7 : なのか."), ('八日', "Le 8 : ようか."), ('九日', "Le 9 : ここのか."), ('十日', "Le 10 : とおか."),
 ('十四日', "Le 14 reprend よっか : じゅうよっか."), ('二十日', "Le 20 a une lecture spéciale : はつか."), ('二十四日', "Le 24 reprend よっか : にじゅうよっか."), ('月曜日', "月 (lune) + 曜日 : げつようび, lundi."), ('木曜日', "木 (arbre) + 曜日 : もくようび, jeudi.")])

L('b-mois', "Les mois se forment avec 〜がつ (avril = 4月 しがつ). Pour une durée, on ajoute 〜かげつ (mois), 〜しゅうかん (semaines), 〜じかん (heures) ou 〜ねん (ans).", [
 P("Les mois", "Le numéro du mois + がつ. Trois lectures à retenir : 4 しがつ, 7 しちがつ, 9 くがつ.",
   (['Mois', 'Lecture'], [['4月', 'しがつ'], ['7月', 'しちがつ'], ['9月', 'くがつ'], ['12月', 'じゅうにがつ']]),
   [('日本の学校は四月に始まります。', 'Au Japon, l’école commence en avril.')]),
 P("Les durées", "On ajoute 間 (かん) pour insister sur la durée : 一週間 (une semaine), 三時間 (trois heures), 二日間 (deux jours). Pour les mois : 〜か月 (かげつ).",
   (['Durée', 'Lecture'], [['1 か月', 'いっかげつ'], ['6 か月', 'ろっかげつ'], ['1 週間', 'いっしゅうかん'], ['3 時間', 'さんじかん'], ['4 年', 'よねん']]),
   [('日本に一年住んでいました。', 'J’ai vécu un an au Japon.'), ('毎日二時間勉強します。', 'J’étudie deux heures par jour.')],
   ["四月 (しがつ) est le mois d'avril ; « quatre mois » se dit 四か月 (よんかげつ)."]),
 P("Repères dans le temps", "毎 (まい) = chaque : 毎朝, 毎日. 来 (らい) = prochain : 来年, 来週. 先 (せん) = dernier : 先週, 先月. L'an dernier : 去年 (きょねん).", None,
   [('先週、京都へ行きました。', 'La semaine dernière, je suis allé à Kyôto.')]),
], ["Mois : 〜がつ (しがつ, しちがつ, くがつ).", "Durées : かげつ, しゅうかん, じかん, ねん (よねん).", "毎 chaque, 来 prochain, 先 dernier, 去年 l'an dernier."],
[('四月', "Avril : しがつ (4 se lit し ici)."), ('七月', "Juillet : しちがつ."), ('九月', "Septembre : くがつ."), ('十二月', "Décembre : じゅうにがつ."), ('一か月', "Durée d'un mois : いっかげつ (っ)."), ('六か月', "Six mois : ろっかげつ."),
 ('一年', "Un an : いちねん."), ('四年', "Quatre ans : よねん."), ('一週間', "Une semaine : いっしゅうかん."), ('二日間', "Deux jours : ふつか + かん."), ('三時間', "Trois heures (durée) : さんじかん."),
 ('毎朝', "毎 (まい) = chaque + 朝 (あさ) matin."), ('来年', "来 (らい) = prochain : らいねん."), ('先週', "先 (せん) = dernier : せんしゅう."), ('去年', "L'an dernier : きょねん.")])

L('b-couleurs', "Six couleurs existent comme adjectifs en い (赤い, 青い, 白い, 黒い, 黄色い, 茶色い). Les autres sont des noms et se relient avec の.", [
 P("Les couleurs de base", "Ces mots s'emploient comme noms (le rouge) ou, avec い, comme adjectifs (rouge).",
   (['Nom', 'Adjectif', 'Sens'], [['赤 あか', '赤い あかい', 'rouge'], ['青 あお', '青い あおい', 'bleu'], ['白 しろ', '白い しろい', 'blanc'], ['黒 くろ', '黒い くろい', 'noir'], ['黄色 きいろ', '黄色い きいろい', 'jaune'], ['茶色 ちゃいろ', '茶色い ちゃいろい', 'marron']]),
   [('赤い車がほしいです。', 'Je voudrais une voiture rouge.'), ('空が青いです。', 'Le ciel est bleu.')]),
 P("Les autres couleurs : の", "緑 (vert), 紫 (violet), 灰色 (gris), 水色 (bleu clair), 金色 (doré) n'ont pas de forme en い : on dit 緑の + nom.", None,
   [('緑のシャツを着ています。', 'Il porte une chemise verte.')],
   ["On ne dit pas 緑い : c'est 緑の."]),
], ["赤い, 青い, 白い, 黒い, 黄色い, 茶色い : adjectifs.", "Les autres couleurs : nom + の (緑の車)."],
[('赤', "Rouge : あか (adjectif : 赤い)."), ('青', "Bleu : あお (adjectif : 青い)."), ('白', "Blanc : しろ."), ('黒', "Noir : くろ."), ('黄色', "Jaune : き + いろ (couleur) : きいろ."), ('茶色', "Marron : ちゃ (thé) + いろ : la couleur du thé."),
 ('緑', "Vert : みどり (pas de forme en い)."), ('紫', "Violet : むらさき."), ('灰色', "Gris : はい (cendre) + いろ."), ('水色', "Bleu clair : みず (eau) + いろ."), ('金色', "Doré : きん (or) + いろ."),
 ('赤い', "Adjectif en い : あかい."), ('青い', "Adjectif en い : あおい."), ('黄色い', "黄色 + い : きいろい."), ('茶色い', "茶色 + い : ちゃいろい.")])
