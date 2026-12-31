[← Architecture Ludaskia](../ARCHITECTURE.md)

# Conventions rédactionnelles

## Voix des libellés (« tu » / « je », #278)

Parti pris de rédaction de l'interface, fondé sur **qui parle** (acté #278 ;
avis `redacteur-contenu-francais` + `pedagogue-primaire`). Quatre cas, à appliquer
dès la création d'un libellé :

- **(a) L'app parle À l'enfant → « tu »** (voix par défaut) : titres d'écran et de
  section, questions de réglage, consignes, encouragements, messages d'état.
  Ex. « Ta prochaine leçon », « Dans quelle matière ? », « Sur quoi veux-tu
  t'entraîner ? », « Tu as fait toutes les leçons proposées ici. ».
- **(b) Le libellé EST la voix de l'enfant → « je / mon / mes »** (conservé
  volontairement, **ne pas tutoyer**) : (1) **boutons d'action/de choix** que
  l'enfant « prononce » en cliquant (« J'ai compris », « Je choisis mes leçons »,
  « Non, je garde », « J'ai besoin d'un brouillon ») ; (2) **possessifs de
  collections** qui portent la fierté/appropriation (« Mes trophées »,
  « Mes objectifs », « Mes récompenses », « Mes listes »).
- **(c) La mascotte / l'app se décrit → « je »** (conservé) : la mascotte est le
  sujet du verbe. Ex. « Je me mets à jour… je reviens tout de suite ! »,
  « Un instant, je prépare tes mots… ». Les tutoyer serait un contresens.
- **(d) L'app parle à un ADULTE → « vous »** (#234) : **uniquement** dans l'**espace
  encadrant** (`ui/encadrant*.ts`, découpé #354), qui n'est pas destiné à l'enfant. Ex. « Entrez
  votre code à 4 chiffres », « Vous regardez les progrès de Léa », « Conservez bien
  cette clé ». Ce basculement « tu → vous » est, avec le retrait du vert de marque,
  le principal signal de rupture « on a quitté l'espace de l'enfant ». Le vouvoiement
  ne déborde **jamais** hors de cet espace — à une exception près, relevée en
  mesurant #586 : **« Un mot pour les parents »** (`ui/tour.ts`, #330), la fenêtre du
  premier lancement, est une **seconde surface adulte** et vouvoie donc elle aussi.
  C'est la seule ; elle est déclarée comme telle dans
  `tests/voix-libelles-gate.test.ts`, qui fait échouer `npm test` sur tout autre
  débordement.

  **Depuis #717, un gate tient cette règle bien au-delà de l'espace encadrant** :
  `tests/langue-enfant.test.ts` balaie tout ce que l'enfant lit ailleurs (libellés du
  catalogue, consignes résolues par niveau, aides contextuelles, trophées, phrase qui
  nomme une règle enfreinte) et refuse le vouvoiement qui s'y glisserait. Détecteurs
  partagés dans `tests/gardes-langue.ts`, cf. [Tests](tests.md).

  **L'apostrophe droite, elle, ne pèse pas le même poids des deux côtés, et confondre les
  deux fait sacrifier la mauvaise.** Sur un texte que l'enfant **lit**, la forme du
  caractère est une simple cohérence : elle ne change ni la correction, ni ce que le TTS
  prononce. Sur une **réponse attendue**, c'est la correction elle-même qui en dépend :
  `normalizeText` (`core/utils.ts`) ne fait que `trim` + espaces + NFC, il ne replie pas
  « ’ » vers « ' ». Une réponse attendue écrite avec l'apostrophe typographique compterait
  donc **faux** un enfant qui tape celle de son clavier — la seule qu'il ait — sans qu'il
  puisse comprendre pourquoi. C'est là que la garde mord vraiment ; le balayage des textes
  lus la double par cohérence, et parce qu'il ne coûte rien.

  **Le vouvoiement se porte aussi par le SUJET du verbe (#636).** Le gate ne traque que
  les pronoms et possessifs (`tu`/`vous`), et laisse donc passer un « on » impersonnel,
  qui a par ailleurs des usages légitimes en prose — impossible à mécaniser sans faux
  positifs. Or « c'est ici qu'**on** les supprime » dit, dans l'espace encadrant, ce que
  la phrase voisine dit déjà en « **vous pouvez** les supprimer ici » : deux états du
  même écran s'adressaient différemment à la même personne. Quand un repère de l'espace
  encadrant peut dire « vous » directement, il le dit.

Le défaut à corriger = un cas (a) **déguisé en (b)** : un titre/une question posés
par l'interface mais rédigés en « je ». Règle mnémotechnique : si on peut préfixer
par « [La mascotte te demande :] » → cas (a), « tu » ; par « [L'enfant clique et
pense :] » → cas (b), « je ». Ne **pas** réécrire les cas (b)/(c) en « tu » : on
perdrait la chaleur (possessifs froids, boutons agrammaticaux, mascotte absurde).

## Titres sémantiques & hiérarchie (#277)

Chaque **écran** (`.screen-only`) porte **son propre `<h1>`** identifiant la page :
soit la promotion du titre visuel `.big` en `<h1 class="big">` (le style reste sur
la classe, rendu inchangé), soit — quand l'écran n'a pas de titre texte (accueil) —
un `<h1 class="sr-only">` réservé au lecteur d'écran. Les écrans cachés étant en
`display:none` (retirés de l'arbre a11y), un seul `<h1>` est exposé à la fois.
Le **branding « Ludaskia »** de la barre n'est **plus un `<h1>`** mais un **lien
vers l'accueil** (`<a class="toolbar-brand">`) dans l'en-tête `<header class="toolbar">`
(landmark `banner`) ; son `aria-label` garde un nom accessible même quand le texte
est masqué (< 600 px). Les sous-titres de réglage (config sprint) sont des `<h2>`
portant l'`id` cible de l'`aria-labelledby` du `radiogroup` (un seul nœud). **Tout
nouvel écran doit suivre ce schéma** (un `<h1>` propre, jamais réintroduire un titre
global dans la barre).

## Énumérations elliptiques : toujours porter le sujet (#545)

Une énumération affichée dans l'espace encadrant, quand elle omet le sujet grammatical à
chaque terme pour ne pas l'alourdir (un dénombrement du type « 1 découvert et 1 réussi aux
tuiles »), doit porter ce sujet **au moins une fois**. Sans lui, l'antécédent est déjà loin dans
l'ordre de lecture au moment où l'oreille (lecteur d'écran) ou l'œil l'attend — surtout quand
d'autres éléments (badge d'état, bouton d'action) s'intercalent dans le DOM entre le sujet réel et
l'énumération. Cas corrigé (avis `redacteur-contenu-francais`) : « 1 découvert et 1 réussi aux
tuiles » → « 1 mot découvert et 1 réussi aux tuiles » (`motsColonne`, frise de composition des
listes de dictée, #545). Le mot-sujet se pose sur le **premier** terme seulement — le français
sous-entend le reste — jamais sur chacun (alourdit une ligne déjà dense) ni en `sr-only` (ne
règle rien : l'antécédent reste loin dans l'ordre de lecture, y compris pour un lecteur d'écran).

## Résumé d'un repli `<details>` : ne pas redire ce que le contenu annonce (#545)

Le texte visible d'un `<summary>` ne répète pas un compte ou une constante que le contenu déplié
annonce lui-même une fois ouvert — la valeur vit dans le code, pas dans deux endroits à tenir
synchrones. Convention observée deux fois : « Voir les mots » (le nombre de mots figure déjà dans
la méta juste au-dessus de la ligne, pas dans le résumé du repli) et « Voir les étapes semaine par
semaine » (`friseCompositionHTML`, #545) — pas « … des 12 dernières semaines » : la constante
(`SEMAINES_FRISE`) vit dans le code, et le récit l'annonce une fois le repli ouvert.

## « Récemment » pour la fraîcheur d'un état, jamais « tout juste » (#536)

Pour dater un changement d'état sans afficher de date (un cap franchi, une notion
maîtrisée), l'adverbe est **« récemment »** — déjà celui du bandeau de chiffres-clés
(« N maîtrisées récemment »). Pas **« tout juste »** : le mot a deux sens en français, l'un
temporel (« à l'instant ») et l'autre restrictif (« à peine, de justesse »), et ce second
sens se lit comme un jugement sur la solidité de l'acquisition — l'inverse de ce qu'une
mention de progrès veut dire. Cas posé par la mention de cap de « Travaillé récemment »
(`MOT_CAP`, `ui/encadrant-travail.ts`, cf. [Espace encadrant](espace-encadrant.md)).

## Franchir « en cours » se dit « passée en cours », jamais « commencée » (#536)

Sur une échelle qui compte un palier **« à renforcer » entre « à découvrir » et « en
cours »** (celle d'une leçon du catalogue), franchir « en cours » n'est pas un
commencement : la notion peut être travaillée depuis des semaines sans y être encore
entrée. « Commencée » ne redevient exact que sur une échelle à trois crans sans « à
renforcer » (celle d'une liste de dictée). Quand un même libellé doit valoir pour les deux
familles sans les distinguer (`MOT_CAP`), c'est donc le mot qui reste vrai des deux côtés
qu'il faut retenir : « passée en cours », déjà celui d'`EVENEMENT_CELLULE` pour ce même
fait.

## Le sujet implicite d'une frise d'états est la LEÇON, pas la notion

Le bloc s'intitule « Notions par catégorie » et parle de « notions » quand il désigne
l'objet pédagogique, mais dès qu'un texte porte sur la **frise** elle-même, le sujet
implicite est la **leçon** : c'est déjà la convention de `MOT_CELLULE`
(`ui/encadrant-notions.ts`), où « acquise » s'accorde parce que la frise parle d'une
leçon. Rédiger « où en est la notion » juste après une phrase qui vient de dire « épingler
une leçon, et suivre son évolution » ouvre deux antécédents féminins pour le pronom
suivant, et laisse croire que les deux mots désignent des objets différents. Cas posé par
la phrase d'aide du décrochage de dernière colonne, ajoutée avec le correctif
« état du jour » de la frise.

## `meta description` : ne jamais finir sur la clause qui conditionne une promesse (#631)

Viser **~155 caractères** (au-delà, Google tronque l'affichage dans les résultats de
recherche) — mais la longueur n'est **pas** ce qui compte vraiment : la troncature se
mesure en pixels, pas en caractères, donc ce n'est pas mécanisable, d'où sa place ici
plutôt que dans un gate. La règle qui tient réellement : **ne jamais terminer la
description sur la clause qui conditionne une promesse**, parce que c'est
précisément ce qu'une troncature coupe en premier. Cas corrigé (#631) : la
description de `app.html` disait « … utilisable sans connexion une fois installée »
(196 caractères) ; tronquée, elle devenait « utilisable sans connexion », l'inverse
de la prudence que le projet tient partout ailleurs sur le hors-ligne (cf.
[Build & déploiement](build-et-deploiement.md)). Réécrite « Installable pour
travailler sans connexion » (153 caractères) : la condition est portée par
l'adjectif en tête, elle ne peut plus être amputée par une coupe en fin de phrase.

## Ligne d'aménagement lue par l'enfant : dire ce qui reste, pas seulement ce qui change (#630)

Quand un réglage posé par l'adulte **retire** quelque chose à l'enfant dans un contexte
précis (un mode, un écran), la ligne qui le lui annonce — lue par l'enfant, donc en
« tu » — ne s'arrête pas à l'exception : elle nomme aussi ce qui **reste** possible à sa
place, sans quoi le retrait se lit comme une privation sèche. Cas corrigé (avis
`redacteur-contenu-francais`, #630) : la ligne en lecture seule des préférences enfant
annonçait « Les consignes sont lues à voix haute automatiquement, sauf pendant les
sprints » — vrai, mais silencieux sur le fait que le bouton « Écouter » y reste
disponible, l'enfant déclenchant lui-même la lecture. Réécrite « … sauf pendant les
sprints, où le bouton « Écouter » reste disponible » (`ui/preferences.ts`). Ne
s'applique qu'aux lignes **lues par l'enfant** : le toggle de l'espace encadrant
(`ui/encadrant-reglages.ts`), lu par l'adulte, peut se contenter de nommer la portée du
réglage sans reformuler ce que l'enfant retrouve ailleurs.

## JSON-LD `FAQPage` : fusionner des paragraphes visibles ne doit perdre aucune clause (#631)

Quand la réponse à une question de FAQ fusionne plusieurs `<p>` de la page en un seul
`Answer.text`, vérifier qu'aucune clause ne disparaît dans la couture — un renvoi vers
une autre page, une condition, une exception. Le risque est concentré sur les liens
hypertextes : un `<a>` du HTML visible n'a pas d'équivalent naturel en JSON-LD, donc il
est tentant de le retirer avec son contenu plutôt que de le reformuler en texte. Cas
corrigé (#631) : la réponse « Ça marche sans connexion ? » de la vitrine avait perdu le
renvoi « le guide pour les parents explique comment, selon l'appareil » en retirant le
lien qui le portait. Pas mécanisable (cf. [Tests](tests.md), rejet écrit du gate
`seo-decouvrabilite` sur le contenu des réponses) : un rappel est posé en commentaire au
point d'édition réel, juste avant `<div class="v-faq-list">` dans `index.html` et
`guide.html`.

## Neutralité d'un écran à choix : ne pas reprendre la formule du bouton (#618)

Sur un écran qui doit laisser **deux options également valables** (la pause d'une séance
d'orthographe propose « Continuer encore un peu » et « Revenir une autre fois »), un texte
neutre ne doit reprendre **aucune formule d'un libellé voisin, bouton compris**. Le
premier jet du rappel des mots difficiles disait « Ce mot te demande encore **un peu** de
travail » : lexicalement neutre, sans impératif ni verbe d'incitation, mais le trigramme
« encore un peu » se retrouvait **trois fois** sur le même écran, dont une sur le bouton
principal placé juste dessous. L'incitation ne vient alors pas des mots mais de leur
voisinage, et **aucune liste de mots interdits ne peut la voir** — d'où une règle de
jugement plutôt qu'un test. Corrigé en « encore du travail », qui aligne au passage la
phrase sur les deux autres écrans porteurs.

Corollaire, posé par le `pedagogue-primaire` sur la même tranche : sur ce genre d'écran,
**la connotation pèse autant que l'impératif**. Une formule sans le moindre verbe
d'incitation (« ce mot te résiste », « ce mot est difficile pour toi ») fait quand même
pencher le choix par sa seule charge affective — on ne quitte pas un écran sur un constat
pareil. La règle de neutralité vaut donc pour le **registre**, pas seulement pour la
syntaxe. Et la difficulté s'attribue à la **tâche**, jamais à l'enfant : « ce mot demande
du travail » (l'objet) et non « ce mot est difficile **pour toi** » (un trait personnel),
qui personnalise un déficit au moment précis où le sentiment de compétence est le plus
exposé.

## Deux verbes avant un deux-points révélateur : scinder la phrase (#618)

Une phrase qui fait porter un référent sur **deux verbes avant** de le nommer par un
deux-points final oblige un lecteur CE2 fragile à tenir ce référent en mémoire sur toute
la longueur — précisément le public d'un écran qui parle des mots qui lui ont résisté.
Scinder en deux phrases courtes, **révélation d'abord**. Cas corrigé (#618) : « Ce mot t'a
demandé du travail, et maintenant tu sais l'écrire : bateau. » est devenu « Ce mot t'a
demandé du travail : bateau. Maintenant, tu sais l'écrire ! ».

## Deux gestes possibles : la finalité se dit une fois, à la fin (#711)

Un message qui propose **deux actions alternatives** pour le même but ne les enchaîne pas
d'un trait. Scinder le constat de la proposition, et placer la finalité **après les deux
gestes**, séparée par une virgule : sinon elle se lit comme ne portant que sur le dernier
cité, et l'enfant croit que l'autre geste ne sert à rien. Cas posé par #711 (aide du tableau
de conversion) : « Le tableau est plus large que l'écran : fais-le glisser, ou tourne
l'écran pour voir plus de colonnes. » est devenu « Le tableau dépasse de l'écran ? Fais-le
glisser, ou tourne l'appareil, pour voir plus de colonnes. » — la répétition d'« écran »
tombe au passage, et « appareil » couvre le téléphone comme la tablette.

## Le suivi parental se dit « le suivi », au singulier (#618)

Le terme établi dans tout l'espace encadrant est **« le suivi »** (bouton « Voir le
suivi », « le suivi des notions », « le suivi d'orthographe »). Jamais « les suivis » ni
« vos suivis » : le pluriel n'existe nulle part ailleurs dans `src/` et se lit comme un
autre objet que celui que le parent connaît. Cas corrigé (#618) dans l'aide du réglage
« Ne pas rappeler les mots difficiles en fin de séance ».

## Passage au pluriel d'un message à variantes : l'accord mécanique peut ouvrir une seconde lecture (#641)

Quand un message existe en deux variantes accordées selon un compte (singulier /
pluriel), pluraliser **mécaniquement** chaque nom de la phrase peut faire apparaître un
second nom pluriel de même genre qui n'existait pas au singulier. Une reprise
pronominale plus loin (« les », « ils »), sans ambiguïté au singulier faute d'un second
antécédent possible, devient alors équivoque : rien ne dit sur lequel des deux noms
pluriels elle porte. L'accord mécanique seul ne le détecte pas — c'est une question de
lecture de la phrase entière, pas de grammaire locale du mot qui change. Cas corrigé
(`messageModesTerminesHTML`, `ui/ortho-runner.ts`, #641) : la variante plurielle disait
« Tu as fini **tous les mots** de cette liste avec **ces modes** ! La prochaine fois, tu
**les** retrouveras… », où « les » pouvait se lire aussi bien sur « les mots » que sur
« ces modes » — lecture d'autant plus plausible que l'écran de choix propose justement
de retrouver des mots plus bas. Réécrite « Tu as fini **toute cette liste** avec ces
modes ! … tu les retrouveras… » : en passant le premier terme au singulier, un seul nom
pluriel — « modes » — reste disponible pour la reprise.

## Le libellé d'un bouton dit ce qu'il fait, le badge dit pourquoi (#658)

Quand un même bouton change de rôle selon une condition (le bouton de tête de l'écran
de choix d'orthographe sert soit le parcours complet, soit — sur une liste déjà
acquise — un tour de révision ciblé sur un seul mode), son **libellé** reprend le nom
de l'activité réellement lancée, pas une formule inventée pour ce contexte précis ; le
**contexte** (pourquoi ce bouton est mis en avant, ce qu'il rapporte) se porte par le
**badge**, à côté. Les deux ne se substituent pas l'un à l'autre : un libellé qui
absorberait le contexte (« Ton tour de révision ») désignerait une activité de plus au
lieu de nommer celle qui existe déjà ailleurs sous un autre nom. Cas posé par `teteHTML`
(`ui/ortho-runner.ts`, #658) : sur une liste acquise, le bouton porte le libellé du mode
réellement servi (« J'écoute et j'écris », « Je regarde puis j'écris »…) et le badge
redevient « conseillé », sans rien y ajouter de propre à ce tour.

## Un trophée qu'on ne peut pas gagner aujourd'hui ne se décrit pas à l'infinitif (#660)

Les descriptions de trophées à l'infinitif de consigne — « Terminer un premier bilan. »,
« Réussir un objectif du jour. », « Décrocher l'étoile de toutes les leçons. » — décrivent
**toutes** des trophées faisables le jour même. La forme grammaticale est donc devenue,
pour l'enfant qui parcourt la grille, le signal « voilà quelque chose à faire ». Un trophée
dont le compteur ne peut PAS bouger aujourd'hui — les deux familles adossées à la
répétition espacée (#660), où un élément met au minimum 137 jours à atteindre le sommet —
évite cette construction et lui préfère une phrase d'état (« Un mot d'orthographe encore
connu, des mois plus tard. »). Sans quoi la description promet une prise que la mécanique
refuse. Remontée `redacteur-contenu-francais` ; le versant mécanisable est tenu par un gate
(`tests/trophees-ancres.test.ts`, critère 8), qui refuse l'impératif et l'infinitif de
consigne en tête de phrase — le reste (registre, justesse) reste du ressort de la relecture.

La règle vaut aussi pour un trophée **saisonnier** : les trophées de Noël (#785) sont visibles
toute l'année et ne se gagnent qu'en décembre. Leur description dit donc un état (« Un jour
d'entraînement en décembre. »), pas une consigne (« S'entraîner un jour de décembre. »,
première version, relevée en relecture).

## Une description répétée sur plusieurs paliers reste courte (#660)

Une famille de trophées répète sa description à l'identique, seul le nombre changeant
(« 100 calculs résolus. », « 500 calculs résolus. »…). Le procédé tient tant que la phrase
est brève : au-delà de six ou sept mots après le chiffre, relire quatre fois la même longue
phrase dans une même grille pèse. C'est ce qui a fait raccourcir les libellés de #660
(« 150 mots d'orthographe encore connus, des mois plus tard. » plutôt que « … encore
connus, plusieurs mois après les avoir appris. ») : la subordonnée finale redisait ce que
« encore » portait déjà.

## Un compte de synthèse répété à plusieurs granularités doit rester non ambigu tout seul (#690)

Un libellé de compte qui apparaît à plusieurs endroits d'un même écran — synthèse du
bloc entier, résumé d'une catégorie repliée, sous-compte d'un étage — ne se lit pas
toujours à côté du paragraphe qui l'explique : un résumé de catégorie se lit **replié**,
sans la phrase de synthèse à proximité. Chaque occurrence doit donc rester non ambiguë
seule, pas seulement la première. Cas posé par #690 : « en attente » nu connote, en
français courant, l'imminence (« en attente de livraison »), alors qu'ici l'élément peut
attendre plusieurs semaines — le contresens exact que la fonctionnalité corrige.
D'où « en attente d'une première rencontre » (synthèse du bloc) et « en attente de
rencontre » (résumé de catégorie, sous-compte d'étage) : nommer ce qu'on attend, plutôt
que l'attente elle-même (`ui/encadrant-revision.ts`).

## Un mot déjà employé sur l'écran ne peut pas y prendre un second sens (#691)

Avant de réutiliser un terme du domaine dans un libellé, vérifier qu'il n'est pas **déjà
affiché ailleurs sur le même écran avec une autre acception** : le lecteur est amorcé par
la première, et la seconde passe inaperçue. Cas posé par #691 : la phrase-cadre du bloc
Révision énumère l'escalier (« 1 jour, 3 jours, 7 jours… »), ce qui installe
« intervalle » = « échelon ». Les tranches de retard, deux paragraphes plus bas,
l'employaient pour un **multiplicateur** du délai propre à l'échelon courant : « 2
intervalles de retard » se lisait « deux échelons plus tard que prévu », faux, puisque
2 jours de retard à J+1 et 14 jours à J+7 tombent dans la même tranche. D'où « délai
prévu » dans les tranches, « intervalle » réservé à l'escalier. La collision ne se voit
pas en relisant le libellé seul — seulement en le relisant **à sa place dans la page**.

## Deux-points d'un libellé d'interface : espace normale, pas d'insécable (#691)

Écrire `Libellé : valeur`, jamais `Libellé&nbsp;: valeur`. C'est une convention de fait,
tenue par les 57 occurrences de `src/ui` ; l'insécable typographiquement correct y est
resté absent parce que le rendu est du HTML fluide où la coupure avant deux-points ne
s'observe pas, et parce qu'une exception isolée se voit à la relecture d'un diff. #691
avait introduit la seule occurrence contraire du dépôt, à trois lignes d'un libellé de la
même fonction qui suivait la règle.

## Un mot à charge scolaire se vérifie sur tout l'espace encadrant, pas sur le seul écran (#689)

Élargissement de la règle de #691 ci-dessus : pour un mot qui porte une **connotation
d'évaluation** (contrôle, interro, examen, note, épreuve), la portée de la vérification
n'est pas l'écran mais l'**espace encadrant entier**. Le parent circule entre ses écrans
en quelques clics, et un terme déjà chargé ailleurs arrive chargé ici. Cas posé par
#689 : le sous-compte des acquis à revérifier allait s'appeler « dont N à recontrôler »,
alors que « contrôle » désigne déjà une évaluation notée réelle dans le formulaire de
liste de dictée (« Date du contrôle (facultatif) », `ui/ortho-liste.ts`) — c'est-à-dire
exactement l'enjeu scolaire que ce compte n'a pas. Retenu : « dont N à reconfirmer ».
Écarté aussi, « à revérifier » : il rime avec « à réviser » et rapproche à l'oreille les
deux sous-comptes au moment précis où ils doivent se distinguer.

Le vocabulaire INTERNE, lui, garde « contrôle » (`REVISION_CONTROLE_ACQUIS`,
`estDuControle`, `enControle`) : c'est le mot de l'issue et du domaine, il ne s'affiche
nulle part, et le renommer éloignerait le code de son cadrage.

## Énoncé imprimé terminé par « … : @ » : espace insécable avant le deux-points (#756)

Dans un **énoncé** terminé par « … : @ », l'espace avant le deux-points est **insécable**
(U+00A0, écrit `\u00a0` dans la donnée). La règle vaut pour les énoncés **imprimés** : la
saisie, mode de référence de la fiche. Sur papier, une espace ordinaire laisse le « : »
partir seul en tête de ligne, devant le champ. Les questions de QCM, qui ne s'impriment
pas, ne sont pas visées, et les libellés d'interface gardent la règle de #691 ci-dessus.
Cas d'origine : `num-dec-arrondi` (relecture impression, décembre 2026), tenu par
`tests/impression-libelles.test.ts`, section 9.

## Correction ciblée : un nombre n'« est » pas un calcul (#825)

Une correction ciblée ne dit pas qu'un nombre « est » un calcul : c'est le résultat qu'on
trouve en calculant de telle façon. Retenu : « Tu trouves 27 si tu calcules de gauche à
droite… », et non « 27, c'est le calcul fait de gauche à droite ». Règle de jugement, donc
checklist et non gate.

## Un libellé qui distingue deux éléments jumeaux le fait avec un mot, pas avec de la ponctuation (#702)

Un `aria-label` (et son `title`) est **entendu** avant d'être lu : un lecteur d'écran
n'énonce ni guillemets ni parenthèses, il n'en fait au mieux qu'une pause (seule la synthèse
de l'appli, `texteParle`, dit les parenthèses d'un **calcul**, #825, cf. [Rendu &
runners](ui.md)). Dès qu'un
libellé doit désigner un élément parmi plusieurs **jumeaux**, la distinction doit donc
tenir à un marqueur **verbal**.

Cas posé par #702 : la page « Je relis mes mots » affiche une carte par cible verbe, et un
parent qui demande « manger, présent, je et il » obtient deux cartes portant la même forme
« mange », séparées par leur seule phrase. Les deux crayons de correction s'appelaient donc
« Corriger les pièges de mange » — identiques, alors que `Tab` ne s'arrête que sur eux (ni
le mot ni la phrase ne sont focalisables) et qu'une liste de boutons de lecteur d'écran les
énumère hors de tout contexte visuel. Retenu : **« Corriger les pièges de « mange » dans la
phrase « il mange une pomme » »**, avec les guillemets gardés à l'écrit (le `title` visuel
en profite) mais sans rien leur confier : « dans la phrase » porte seul la transition.

Écartés, tous muets une fois la ponctuation tue : « … de mange, dans « il mange une
pomme » » (la virgule ne sépare plus rien à l'oreille), « … de mange (il mange une
pomme) » (« mange il mange une pomme »), et « … du verbe de « il mange une pomme » », qui
cesse de nommer le mot cible et oblige à écouter toute la phrase avant de savoir de quoi
on parle. La redondance mange/mange est assumée : c'est elle qui lève l'ambiguïté.

## Libellé lu par un lecteur d'écran : l'état d'abord, puis le jugement (#543)

Un verdict porté par un `aria-label` (bouton figé après la réponse) dit l'**état**, puis le
**jugement**, sans participe accordé à un nom que l'enfant n'entend pas : le lecteur d'écran
n'énonce que le libellé, pas la proposition voisine à laquelle l'accord renverrait. Exemple,
QCM multiple (`lecon-qcm-multi.ts`) : « tu as coché, c'est juste » / « pas coché, il fallait
cocher », pas un « cochée, juste » qui s'accorde avec un mot absent. Règle de jugement, donc
checklist et non gate.

## Une option de QCM ne laisse pas un verbe transitif sans son complément (#500)

Écrire « porter quelque chose de lourd », pas « porter très lourd » ; « l'action d'adoucir
quelque chose », pas « l'action d'adoucir ». Un verbe d'ordinaire transitif employé seul
sonne inachevé, et le lecteur cherche le mot manquant au lieu de juger l'option. Le piège
vient de la pression à raccourcir : une option de QCM se veut brève, et le complément est
la première chose qu'on coupe. Les locutions figées (`peser lourd`, `sentir bon`,
`coûter cher`) sont l'exception qui trompe — `porter lourd` n'en fait pas partie.

Cas posé par #500, sur deux distracteurs de `PREFIXES_CM1` / `SUFFIXES_CM1`. La faute y
était invisible parce que l'option est lue seule, jamais dans une phrase : c'est en la
relisant à voix haute qu'elle s'entend.

Vaut aussi pour une **correction** (#759) : « La phrase demande sans montrer d'émotion
forte » laissait « demande » sans complément. Écrit « C'est une question : elle sert à
demander quelque chose. ».

## Une formule qui ouvre la bonne réponse doit ouvrir aussi un distracteur (#500)

Quand plusieurs items d'une même banque partagent une formule d'ouverture (« la qualité de
ce qui est … », « l'action de … »), vérifier qu'au moins un **distracteur** la porte
également. Sinon la formule cesse d'être un contenu à comprendre et devient un **mot de
passe** : l'enfant qui la repère coche juste sans rien mobiliser de la notion.

Trois conditions rendent le raccourci apprenable, et une banque de leçon les réunit
presque toujours : un pool réduit, rejoué en révision espacée pendant des semaines ; un
signal sans exception (la formule est sur toutes les bonnes réponses, sur aucun leurre) ;
et le « correct ! » qui renforce le raccourci à chaque passage sans jamais solliciter le
raisonnement visé. Repérer une régularité coûte moins cher que d'analyser un suffixe.

Cas posé par #500 : dans `SUFFIXES_CM1`, « la qualité de ce qui est … » ouvrait la bonne
réponse de `grandeur`, `douceur`, `fraîcheur` et `exactitude`, et aucun distracteur des
deux banques d'affixes. C'est précisément le sous-ensemble qui porte l'intention la plus
fine de la banque (« -eur » nomme une qualité, pas la personne comme au CE2) : l'endroit
où l'enfant doit désapprendre une généralisation était devenu celui où il n'était jamais
mis à l'épreuve.

Écarté : **varier la formule** des bonnes réponses. Cette paraphrase stable n'est pas une
négligence de rédaction, c'est la règle du suffixe énoncée sous forme de patron
réutilisable — ce qui permet de la transférer à un mot hors banque. La fragmenter en
quatre tournures réduirait la leçon à quatre définitions apprises par cœur. Retenu :
faire porter la formule à un distracteur, avec un adjectif **proche mais faux** (gros pour
grand, lisse pour doux, froid pour frais, complet pour exact) — discriminer redemande
alors de lire l'adjectif, donc de relier le dérivé à son mot de base.

Garde-fou en sens inverse, à vérifier au cas par cas : l'adjectif choisi ne doit pas être
un quasi-synonyme dans l'usage de l'enfant. « Mou » a été écarté pour `douceur` (un doudou
« tout mou » et « tout doux », c'est la même chose à 9 ans) au profit de « lisse ».

Un mot classique n'a pas de phrase et reste au patron court (« Corriger les pièges de
aujourd'hui ») : le patron long n'est qu'une extension pour la cible qui en a besoin.
Remontée `redacteur-contenu-francais` sur alerte `relecteur-accessibilite` ; le versant
mécanisable — deux cartes de même forme ont des noms accessibles distincts — est tenu par
un test.

## Toutes les options font le geste demandé : la question dit « correctement » (#757)

Si toutes les réponses proposées font le geste demandé (remplacer, choisir…), la question
dit « correctement » ou « bien ». Cas posé par #757 : les quatre phrases de « Remplace le
complément par un pronom » remplacent toutes le groupe par un pronom ; « Quelle phrase
remplace « … » par un pronom ? » admettait donc quatre réponses. Le versant mécanisable
de cette leçon est tenu par `tests/cm1-757-relecture.test.ts` (B3) ; la règle générale
relève du jugement (checklist #585).

## Pas de règle absolue affichée à l'enfant sans contre-exemple vérifié (#757)

Pas de règle absolue affichée à l'enfant (« jamais », « toujours ») sans contre-exemple
vérifié par le pédagogue. Cas posé par #757 : « il, elle, ils, elles ne remplacent jamais
un complément » est faux (« Je pense à elle »). Retenu : la règle restreinte (« ne
remplacent pas un COD ») dans l'étayage, et une correction ancrée dans la phrase jouée
(« Ici, « il » est un pronom sujet »). Checklist #585 ; le cas de #757 est tenu par
`tests/cm1-757-relecture.test.ts` (B1).

## Un refus réversible dit COMMENT réussir, pas seulement pourquoi il refuse (#657)

Quand une action est refusée mais que le geste reste possible et sans perte (l'état se
remet tout seul), le message gagne à donner la manœuvre plutôt que le motif. Cas mesuré :
décocher la dernière dictée cochée d'une activité du programme du jour. Le vrai piège est
un **ordre de clics** (il faut cocher la nouvelle avant de décocher l'ancienne), et le
code se le disait déjà en commentaire sans jamais le dire à l'adulte.

Écarté : « Gardez au moins une dictée cochée : sans cible, cette activité n'apparaîtrait
pas dans le programme. » Retenu : « Gardez au moins une dictée cochée. Pour en changer,
cochez d'abord la nouvelle. » Le second est plus court de vingt-cinq caractères et répond
à « que dois-je faire maintenant » au lieu de « pourquoi ça vient d'échouer », que l'écran
montre déjà en remettant la case comme elle était.

Ne vaut PAS pour un refus destructif ou coûteux à défaire : là, le motif prime, parce que
l'adulte doit pouvoir décider s'il insiste.

## Un message d'action dit OÙ se fait l'action, ou il ne la nomme pas (#657)

Un impératif qui désigne une action impossible depuis l'écran affiché est moins utile
qu'un simple constat : il envoie chercher sans dire où. Cas mesuré : « Aucune dictée n'est
disponible pour ce profil : créez une liste de mots avant d'ajouter cette activité. »,
affiché dans l'espace encadrant, qui ne fait que **lire** les listes d'orthographe. La
création vit dans l'écran enfant « Les dictées de mots » (bouton « Ajouter une liste »).
Retenu : « … créez d'abord une liste dans « Les dictées de mots ». », qui nomme un titre
d'écran réellement affiché, donc trouvable.

Vérification à faire avant d'écrire un impératif : l'action nommée est-elle atteignable
depuis l'écran où le message apparaît ? Sinon, nommer l'endroit, ou retomber sur un
constat.

## Une activité sans cible se signale toujours du même patron (#657)

Le programme du jour a trois natures d'activité à cible facultative. Toutes trois disent
la même chose à l'adulte, et doivent la dire pareil :

> Tant qu'aucun·e X n'est Y, cette activité n'apparaîtra pas dans le programme.

Posé par l'étape « une leçon précise » (#556, « Tant qu'aucune leçon n'est choisie… »),
repris tel quel par l'étape « Une dictée » (#657, « Tant qu'aucune dictée cochée n'est
disponible… ») puis par l'étape « un bilan favori » (#636, « Tant qu'aucun bilan favori
coché n'est disponible… ») — celle-ci sans le plancher « au moins un coché » des deux
autres (le pool vide y est un état légitime), mais avec le MÊME message une fois qu'un
favori coché a disparu. La variante écartée disait la même chose en phrase déclarative suivie
d'une subordonnée (« Aucune des dictées cochées n'est disponible : cette activité
n'apparaîtra pas dans le programme tant qu'elle n'aura pas de cible. ») : trente-huit
caractères de plus pour la même information, et une seconde tournure à retenir sans
raison. Condition en tête, conséquence ensuite, objet concret nommé.

**Rejet écrit, pour ne pas le re-remonter** : le mot « cible » est du vocabulaire de code
et ne paraît plus dans aucun de ces messages. Il subsiste dans le seul intitulé de groupe
« Cibles actuelles (indisponibles) » (#463), où il est adossé à la liste qu'il désigne,
juste au-dessus des cases concernées — c'est ce voisinage qui le rend lisible, et c'est
la raison de l'exception. Ne pas l'employer ailleurs sans le même appui.

**Rejet écrit (#657), sur le guide parents** : `guide.html` décrit « Composer le programme
du jour » AVANT « La dictée de la semaine », donc avant d'avoir expliqué comment créer une
liste. Un parent qui suit la page dans l'ordre peut se heurter au refus d'ajout. On ne
réordonne pas le guide pour autant : il est organisé par intention et non par ordre
d'écran, et le message de refus nomme désormais lui-même l'endroit où créer une liste.

## Énumération d'unités adressée à l'enfant : courte entre parenthèses, sinon détachée (#711)

Une parenthèse qui énumère des noms d'unités reste lisible à **deux ou trois** noms ;
au-delà, elle coupe la phrase à l'endroit même où l'enfant doit tenir le fil du
raisonnement. Passer alors à un **deux-points en fin de phrase**, ou à deux phrases
courtes. Cas posé par #711 : le tableau de conversion affichant désormais une tranche de
colonnes fixe, le pas d'étayage qui groupe les colonnes restantes peut en nommer **cinq**
d'un coup — terrain nouveau, là où la convention en place (`explicationRangVide`) n'en
avait jamais plus de deux.

Corollaire tiré du même cas : un pas d'un déroulé ne peut pas présumer de **ce qui le
précède**. « Il n'y a rien **non plus** dans les colonnes qui restent » suppose un pas
antérieur de même nature ; sur « 250 cm = ? m » la colonne cible est déjà dans l'ancrage,
le chemin est vide, et ce pas est le PREMIER à parler de rangs vides. Le « non plus »
renvoyait alors à un référent inexistant. Un déroulé se compose de pas **conditionnels** :
chaque phrase doit se tenir seule.

## Mots-clés de recherche : le vocabulaire de l'enfant, pas celui du programme (#718)

Un `motsCles` (`LessonDef`/`Category`, cf. [Contenu & leçons](contenu-et-lecons.md)) ne
recopie pas le vocabulaire du programme, ni le libellé déjà affiché — le gate
(`tests/mots-cles-gate.test.ts`) ne vérifie que la PRÉSENCE d'un mot-clé, jamais son
utilité. Il porte le mot qu'un CE2 emploierait pour désigner la notion sans en connaître
le nom savant : « fois » plutôt que « multiplication », « a ou à » plutôt que
« homophones grammaticaux », « les tables » plutôt que « calcul mental ». En minuscules
(la recherche est déjà insensible à la casse) et absent du libellé affiché — sinon il ne
rend rien trouvable de plus qu'une recherche sur le seul titre.

**Rejet écrit** : deux leçons voisines peuvent légitimement partager les mêmes mots-clés
(« Ordre alphabétique — 1re lettre » / « 2e lettre » ; « Les contraires » CE2 / CM1 ;
« Les mots de sens proche » CE2 / CM1) — même notion à deux paliers jamais visibles au
même niveau, que le libellé affiché distingue déjà. Le gate n'exige donc **pas**
l'unicité des mots-clés, et ce n'est pas à re-remonter.

## Densité lexicale d'une banque de phrases : pas de plafond chiffré (#716)

**Rejet écrit.** La relecture langue de la banque « Repère le groupe nominal » a compté
un même nom commun jusqu'à **quatre fois sur 49 phrases** (« chien »), avec le risque
réel qu'un enfant finisse par reconnaître le mot au lieu d'analyser la phrase. Les cas
les plus denses ont été corrigés dans la PR — mais la règle générale qui s'en déduisait
(« pas plus de deux occurrences d'un même nom dans une banque ») est **écartée**.

Raison : le lexique dont on dispose est déjà borné par le niveau. Une banque CM1 doit
rester dans les mots qu'un enfant de 9-10 ans lit sans buter, et les contraintes
grammaticales propres à chaque leçon (ici : trois patrons de groupe, aucune préposition,
un seul adjectif) réduisent encore le champ. Un plafond chiffré pousserait à aller
chercher des mots plus rares uniquement pour le satisfaire — ce qui déplacerait la
difficulté de la notion vers le décodage, exactement l'inverse du but. La densité reste
un **jugement de relecture**, item par item, pas un seuil.

## Un étayage rédigé se dicte tel quel : pas de « ? » en milieu d'étape, « Exemple : » en phrase séparée (#528)

Le texte d'un panneau d'étayage est lu par la synthèse vocale **sans retouche** : `lire()`
passe après `texteParle`, qui ne touche ni aux guillemets ni aux deux-points. Les « … » sont
donc **muets**. Deux conséquences, qui relèvent du jugement (pas de test) :

- **Pas de point d'interrogation en milieu d'étape.** Il se dicte comme une fin de phrase
  montante, puis l'étape continue. Tourner en « Si …, c'est … ».
- **Un exemple cité s'annonce par « Exemple : » en phrase séparée.** Sans cela, « C'est
  l'attribut : « Le pain devient dur » » s'entend « c'est l'attribut le pain devient dur » :
  l'exemple se fond dans la conclusion. Gabarit retenu : « Si …, c'est l'attribut. Exemple :
  « … ». »
- **Un mot cité seul s'annonce par « le mot ».** « Avec « qui », c'est le nom placé juste
  avant » s'entend « avec qui, c'est le nom… », qui se lit comme une question. On écrit
  « Si le verbe suit le mot « qui », … » (relecture #755).

Le versant mécanisable (un exemple ne donne pas la réponse d'une banque) est tenu par
`tests/clic-mot-etayage-gate.test.ts`, cf. [Tests](tests.md).

## Un étayage annonce le calcul d'exemple avant de le transformer (#753)

Un étayage de calcul suit **un seul** exemple, nommé dès la première étape puis déroulé
jusqu'au bout : « Pour 412 - 18, monte au nombre rond juste au-dessus : 18 devient 20. »,
puis « 412 - 20 = 392 », puis la compensation. Sans cette annonce, l'enfant lit
« 396 + 30 = 426 » sans savoir qu'on cherchait 396 + 29, ou découvre au troisième pas
que l'exemple portait sur 18 alors que le titre parlait de 29. Le nombre transformé est
le même dans le titre, les étapes et le résultat. Relève du jugement (pas de test).

## « Estimer » se définit par un nombre proche du résultat (#824)

Définir « estimer » comme « trouver un nombre proche du résultat », jamais « un résultat
proche » sans dire de quoi : l'enfant ne sait pas si on attend un autre résultat ou une
valeur voisine de celui du calcul. Relève du jugement (checklist #585, relecture
`redacteur-contenu-francais` du 29/12) ; modèle : l'étayage de
`data/maths/estimer-somme-difference.ts`.

## Une phrase de banque reste plausible lue à voix haute (#528)

Une phrase de banque ne contredit pas son propre contenu (« le ciel gris reste noir ») et ne
tourne pas à la tautologie (« la nuit devient sombre » : l'attribut redit ce que le sujet
contient déjà). L'enfant qui lit ou écoute une phrase absurde cherche le sens, pas la fonction
grammaticale demandée. Aucun test n'en juge : c'est un contrôle de **relecture**
(`redacteur-contenu-francais`), au même titre que la densité lexicale ci-dessus.

Même exigence pour un **groupe nominal fabriqué pour la règle** (#755) : il doit se dire dans
la vie courante. Ni redondance (« la pomme du pommier »), ni parenté détournée (« le frère de
mes cousines », qui est mon cousin), ni tournure qui ne se dit pas (« le garçon des
voisines »). Une banque d'accord en a besoin de beaucoup ; c'est là qu'elles dérapent.

## Une définition convient à chacune des phrases de son sens (#755)

Dans une leçon où l'on choisit le sens d'un mot (polysémie, homonymes), substituer la
définition au mot, **phrase par phrase** : elle doit convenir à toutes les phrases rangées sous
ce sens. « Petit circuit caché dans un appareil électronique » ne convient pas à « Ma carte de
cantine a une puce » (une carte n'est pas un appareil). Le versant mécanisable (une définition
ne reprend aucun mot plein de ses phrases, sinon le bon sens se repère sans comprendre) est
tenu par un test (`tests/cm1-755-*`).

## Un texte lu à voix haute ne cite pas seule une graphie qui se prononce autrement qu'elle ne s'écrit (#799)

Une consigne ou un étayage dicté qui écrit « gu » ou « ge » seul est lu comme une syllabe
(« ge » devient « je ») : l'enfant n'entend pas la lettre dont on parle. Nommer les lettres :
« un g suivi d'un e », « un g suivi d'un u ». Même réflexe pour toute graphie à lettres
muettes ou à son changeant (« ph », « ain »). Relève du jugement (checklist #585, pas de
test) ; modèle : l'étayage de `data/francais/lettre-g.ts`.

## Une reprise anaphorique doit couvrir TOUTES les natures introduites par « ou » (#722)

Quand une phrase introduit deux natures coordonnées par « ou » (« une leçon **ou** une
dictée de mots »), toute reprise plus loin dans la même phrase (« ce choix », « celle-ci »)
doit encore couvrir les DEUX, pas la seule première nommée. Cas corrigé : le sélecteur de
leçon partagé proposant désormais aussi des dictées de mots (#722), la phrase d'aide qui
l'introduit disait « Choisissez n'importe quelle leçon du catalogue ou dictée de mots… seule
**cette leçon** est proposée » — la reprise oubliait la dictée pourtant nommée juste avant.
Réécrite « … seul **ce choix** est proposé » (`ui/encadrant-progression.ts`), qui redevient
vrai pour les deux natures sans les renommer.

## Pas de « / » pour dire « ou » dans un libellé de leçon de maths : ambigu avec la division (#722)

Un « / » entre deux valeurs, dans une leçon de calcul, se lit d'abord comme une division —
le symbole porte déjà ce sens ailleurs dans la même catégorie. L'employer pour dire « ou »
(« Ajouter 9, 19, 29 / 8, 18, 28 », en tête de leçon de calcul mental) fait lire un instant
« neuf, dix-neuf, vingt-neuf divisé par huit… » avant de comprendre qu'il s'agit de deux
séries distinctes. Réécrite « Ajouter 9, 19, 29 (et 8, 18, 28) » (`core/catalog.ts` /
`core/lessons.ts`, gate d'égalité `tests/libelle-affiche.test.ts`, cf. [Tests](tests.md)) :
la parenthèse ne laisse aucune place à un symbole d'opération.

## Liste de nombres après une préposition : la répéter devant chacun, sans mélange (#722)

Une préposition qui introduit une liste de nombres (« par 20, 30, 40 ») ne se pose qu'une
fois par défaut en français, mais un enfant qui décroche en cours de lecture (ou une
synthèse vocale qui marque une pause) peut alors détacher le dernier nombre de la série et
le lire seul, hors de la préposition. La répéter devant CHAQUE nombre lève l'ambiguïté, à
condition de ne jamais la mélanger avec l'ellipse dans la MÊME famille de leçons (les deux
graphies cohabitant selon la leçon lue le jour même se liraient comme deux règles). Cas
corrigé : « Multiplier par 20, 30, 40 » devenu « Multiplier par 20, par 30, par 40 »
(`core/catalog.ts` / `core/lessons.ts`, même gate que ci-dessus).

## Un chiffre 0 se dit « du multiplicateur » (ou « du diviseur »), jamais « un chiffre est 0 » seul (#800)

Dans un message d'opération posée, « Quand un chiffre est 0, on n'écrit pas de ligne » laisse
croire que le 0 peut être celui du multiplicande, du résultat ou d'un produit : l'enfant ne
sait pas quel chiffre regarder. Le chiffre est toujours nommé avec son nombre : « Quand un
chiffre du multiplicateur est 0, on n'écrit pas de ligne : on décale la suivante d'un rang de
plus » (`core/posee-lignes.ts`, `RAPPEL_ZERO_SAUTE`). Même règle pour la division posée
(« du diviseur »).

## Division posée : un verbe par notion, une consigne d'action, les mêmes termes partout (#801)

- **Un seul verbe par notion** : « 3 tient dans 6 », « un groupe de 3 ». Jamais « paquet »,
  « partager », « contient », « combien de fois » dans l'écran, l'étayage ni le journal.
- **Un message à l'enfant est une consigne d'action, pas un constat d'absence** : « Écris le
  résultat de 4 × 3 » et non « Il manque le calcul q × v ».
- **Mêmes termes à l'écran, dans l'étayage et dans le journal** (« premier nombre à diviser »,
  non « à partager »). Tenu par un test sur `core/division-posee.ts` et l'étayage de
  `maths/division-posee.ts`.

## Titre d'un verdict affiché avec sa correction : pas de « il reste » (#808)

Quand la bonne réponse est déjà sous les yeux de l'enfant, il n'y a plus rien à faire :
« Presque : il reste une seule erreur » promet un effort à venir qui n'existe pas. Le titre dit
ce qui est faux ou à revoir : « Presque : une seule case à revoir » (`ui/lecon-posee.ts`).
« À revoir » couvre aussi la case laissée vide, ce que « fausse » ne fait pas.

Écarté : unifier « calcul » (« Calcul 1 / 4 », « Ton calcul est juste ») et « opération » (« La
bonne opération ») sur le même écran. Les deux mots désignent la même chose pour un CE2, et
aucun ne prend un second sens.

## Un message sur des éléments précis les nomme, sans « ce » sans référent (#797)

« Ce verbe ne se conjugue pas avec ce pronom. », placé sous six puces dont trois sont
barrées, ne dit ni lequel ni pourquoi ; lu au lecteur d'écran depuis une puce, « ce
pronom » ne renvoie à rien. Nommer : « « falloir » ne se conjugue pas avec : je, tu, nous,
vous, ils. » (`messagePersonnesSansForme`, `core/orthographe/verbes.ts`). Même règle pour
dire QUI est concerné : « L'enfant peut aussi écrire : il étiquète » plutôt que « Accepté
aussi : … », qui laisse le parent deviner de quelle saisie on parle.

## Un message sur un mot absent du dictionnaire ne dit pas qu'il est faux (#798)

Un message qui signale un mot absent du dictionnaire ne dit jamais que le mot est faux, et
dit que le parent peut le garder s'il est juste : un mot rare ou récent peut manquer au
lexique. « « ecole » n'est pas dans le dictionnaire : vérifie l'orthographe, ou garde-le
s'il est juste. » (`texteNote`, `core/orthographe/dictionnaire.ts`). La note et l'annonce
partagent la même tournure, pour qu'un lecteur d'écran n'entende pas deux informations.

## Un titre de leçon cité porte « La leçon », un renvoi porte le titre vu par l'enfant (#821)

Un titre de leçon cité dans une phrase est précédé de « La leçon » : « La leçon « X » est
écartée. » L'accord reste juste, que le titre soit masculin ou pluriel. Un renvoi vers un
écran de l'enfant reprend le titre que l'enfant voit (« À revoir »), pas celui du bloc adulte
(« À revoir ensemble »).

## Jamais d'article genré devant un libellé de classe (#723)

Un libellé de classe (`LEVEL_LABEL` : « CE2 », « CM1 »…) ne prend pas d'article accolé dans
un gabarit : « que le ${classe} ne reprend pas » est juste pour tous les niveaux d'aujourd'hui,
et faux le jour où « 6e » existe (« la 6e »), sans que rien ne le signale à l'écran. Passer par
une tournure au genre fixe : « la classe de CM1 », « en CM1 » (`ui/encadrant-classe-precedente.ts`).

## Espace encadrant : une relative double se scinde (#723)

Deux relatives coordonnées sur le même antécédent (« Leçons de CE2 que X a commencées…, et que
le CM1 ne reprend pas ») sont correctes mais lourdes en tête d'un paragraphe d'aide. Quand un
pronom peut reprendre l'antécédent, écrire deux phrases courtes : « Leçons de CE2 que X a
commencées sans les réussir jusqu'au bout. La classe de CM1 ne les reprend pas : elles restent
ici. »

## Aide d'un réglage de l'espace encadrant : deux phrases courtes, pas une longue parenthèse (#772)

L'aide d'une case à cocher se lit mal quand elle tient dans une seule phrase longue, où
s'empilent ce que fait le réglage, un exemple et sa conséquence, séparés par des
points-virgules. Écrire deux phrases courtes, et laisser l'exemple de côté s'il ne couvre
qu'une partie des cas. Modèle : la case « Autoriser les autres classes », dont l'aide dit en
deux phrases ce que l'enfant peut faire, puis où l'adulte le voit. L'aide reste entre
parenthèses dans le `<small>` du libellé, comme les autres cases du bloc (cf. le rejet écrit
de [Niveaux scolaires](niveaux-scolaires.md)).

## Un renvoi vers un réglage de l'enfant dit que l'enfant peut le changer (#785)

Dans l'espace encadrant, les aménagements voisins sont posés par l'adulte, et l'enfant ne
les voit pas. Un renvoi vers un réglage que l'enfant règle lui-même (case « Figer le
décor », dans ses Préférences) doit le dire : sinon le parent croit l'avoir verrouillé
comme le reste du bloc. Le renvoi garde aussi un verbe d'action (« cochez… »), plutôt
qu'une ligne télégraphique (« case « Figer le décor », dans… »).

## « Franchie » est un terme interne, pas un mot de l'écran (#723)

« Franchie » (étoilée, ou réussie au seuil sur une leçon complète, `core/report-lecon.ts`)
nomme la porte d'avancement du fil de la leçon du jour. L'espace encadrant ne le montre nulle
part : il traduit en « acquise », « maîtrisée » ou « commencée » selon ce qu'il décrit. Quand
c'est la franchise elle-même qu'il faut dire au parent, écrire « réussie en faisant la leçon
complète », ou « réussi » quand la phrase d'aide voisine l'a déjà expliqué. Ce n'est pas
« acquise » : une leçon franchie sans étoile n'est pas « acquise » sur l'échelle de maîtrise.

## Une infobulle reprend le qualificatif déjà employé pour le même état, jamais une paraphrase (#724)

Quand deux endroits de l'interface exposent la même situation sous une forme voisine (deux
badges, deux lignes d'épingle), leur infobulle emploie le **même qualificatif** plutôt que
d'en varier la formulation : un mot différent laisse croire à un état différent, même quand
la phrase autour le dément. Cas posé par les prérequis de la classe précédente signalés dans
l'historique des erreurs (#724, `ui/encadrant-erreurs.ts`) : l'infobulle d'un prérequis déjà
épinglé reprend mot pour mot « épinglée volontairement », déjà celui de l'infobulle d'une
épingle hors classe suivie (`ui/encadrant-progression.ts`) — le même état (une leçon hors de
la classe suivie, remise en jeu par un geste explicite de l'adulte) se dit de la même façon,
qu'on l'atteigne depuis « À revoir ensemble » ou depuis l'historique des erreurs.

## Une infobulle de badge décrit l'état présent, jamais sa durée de vie (#724)

Une infobulle attachée à un badge d'état dit ce qui est vrai **maintenant** (« épinglée, elle
revient sur l'accueil ») ; elle ne s'engage pas sur combien de temps ça le restera. Cas posé
par #724 : l'infobulle d'un prérequis épinglé aurait pu ajouter « … jusqu'à ce qu'elle soit
réussie » — vrai, mais l'extinction au franchissement est un **comportement d'architecture**
(`estFranchie`, cf. [Logique pure](core.md)), pas une promesse à documenter dans l'UI. Une
mécanique qui change (le seuil, la condition de sortie) ne doit pas obliger à rouvrir un
libellé qui ne la décrivait pas.

## Un libellé de carte de choix se comprend SEUL, sans sa voisine (#711)

Les cartes d'un écran de choix se lisent d'un coup d'œil, et leur ordre n'est pas garanti
dans le temps. Un libellé qui renvoie à une autre carte (« aussi », « encore », « comme
avant ») n'a donc de sens que pour qui les a lues dans l'ordre. Cas posé par le troisième
mode du tableau de conversion (#711 lot 4) : « Je place **aussi** la virgule » supposait
qu'on venait de lire « Je remplis le tableau », et se laissait même lire comme « moi aussi
je la place ». Devenu « Je place la virgule moi-même », qui se tient seul.

Corollaire sur le sous-titre : il dit **comment on procède**, pas l'étendue de la tâche,
comme ses voisins (« au clavier », « un chiffre par case »). « Le tableau en entier » ne
disait ni l'un ni l'autre ; « chiffres et virgule » distingue au premier regard.

## Un geste sur l'écran s'écrit avec un seul verbe, jamais « retoucher » (#711)

Pour une action tactile, employer **« touche »** ou **« appuie »**, et s'y tenir dans toute
une aide. « Retoucher » est à écarter : le verbe veut dire « corriger » autant que « toucher
de nouveau », et un enfant de CM1 peut lire les deux. Cas posé par l'aide du mode « virgule »
(#711 lot 4), dont la réparation disait « Va sur la bonne colonne et retouche « , » ».

## Un bouton se NOMME dans un texte lu à voix haute, il ne se cite pas par son glyphe (#711)

Un texte destiné au TTS (consigne, aide, légende) qui désigne un bouton par le signe qu'il
porte — « le bouton « , » », « le bouton « = » » — est muet à l'oreille : la ponctuation
n'est pas prononcée. La voix dit « touche le bouton, la virgule se pose », sans jamais dire
lequel. Le glyphe est en plus presque invisible à l'écran entre deux guillemets. Nommer le
bouton (« le bouton virgule du pavé »), quitte à ce que le bouton, lui, n'affiche que son
signe. Cas posé par l'aide du mode « virgule » (#711 lot 4).

## Un écran qui fait transmettre quelque chose (#734)

Sept lignes de checklist, les deux premières posées par l'écran de fin de la séance
partagée, les trois suivantes par l'onglet Envois et la vue de résultat, les deux dernières
par les dictées envoyées :

- **Un seul verbe pour l'action de transmettre**, et une action concrète plutôt qu'un
  état : « renvoie ton lien à la personne qui t'a donné cet exercice », pas « dernière
  étape ». L'enfant ne sait pas ce qu'on attend de lui avec un état.
- **Un signe de ponctuation n'est jamais cité seul dans un libellé** : il s'écrit en mots
  (« des apostrophes et des tirets »), pour la même raison que le glyphe d'un bouton
  (voir plus haut).
- **Les options d'un même segment sont construites en parallèle** : « Un bilan de
  catégorie » / « Un bilan favori », pas « Un bilan de catégorie » / « Favori ».
- **Côté adulte aussi, un seul verbe de transmission** : « envoyer » (« Envoyez-le à
  l'enfant »), pas « transmettre » ici et « partager » là.
- **« de » s'élide devant un prénom à initiale vocalique** (« le suivi d'Élodie ») : passer
  par `elisionDe` de `core/utils`, jamais « de » + prénom concaténé.
- **Un même fait garde une même formule d'un écran à l'autre.** La règle des caractères
  admis dans un lien (libellé, pseudo, mot de dictée) se dit pareil dans l'onglet Envois,
  dans le refus du lien et dans la liste des mots écartés : deux formules pour une règle
  laissent croire à deux règles.
- **Une consigne d'enfant est à l'actif, au « tu », et affirme.** « Écoute le mot, puis
  écris-le », pas « Le mot est à écrire » ni une négation rassurante (« Ne t'inquiète
  pas… », « Il n'y a pas de piège »), qui oblige à se représenter ce qu'on nie.

## Le retour d'un tableau de conversion : quoi écrire, quoi ne pas ancrer (#711 lot 5)

Trois lignes de checklist pour tout retour de correction qui décrit ce que l'enfant devait
poser dans le tableau (`ecritureAttendue`, `noteOubli`, `core/tableau-verdict.ts`) :

- **Dire ce qu'il fallait écrire DANS une colonne** (« il fallait écrire 6 dans les cm »),
  jamais ce qu'un nombre « s'écrit **en** » (« 60 mm s'écrit 6 en cm »). La seconde forme
  affirme quelque chose de faux sur le nombre (c'est la ligne du tableau qui s'écrit ainsi,
  pas la quantité), et « en » se lit déjà « converti en » dans tout l'exercice.
- **Pas d'adverbe d'ancrage (« Ici, ») en tête d'un appoint de retour.** Il n'ancre rien :
  l'enfant ne sait pas s'il désigne la case, la question ou le tableau.
- **REJET ÉCRIT — les symboles d'unité (`cm`) restent dans les phrases lues, pas les noms
  entiers.** L'énoncé et la réponse révélée les emploient déjà, l'enfant les lit dans
  l'en-tête de chaque colonne, et la forme à quatre rangs dépasserait vingt-cinq mots en
  toutes lettres.

## Libellé adulte qui nomme deux versions d'une leçon : jamais de pronom seul (#573)

Depuis #573, une même leçon peut apparaître sur une ligne de l'espace encadrant sous ses
deux classes (« Clique sur le nom » au CE2, « Clique sur le nom noyau » au CM1). Dès qu'un
libellé en nomme deux, **chaque reprise nomme la version** (« la version CE2 »), jamais un
pronom seul. Cas posé par la trace d'une tentative CM1 non réussie : « … mais « Clique sur
le nom noyau » (CM1) n'est pas encore réussie. Elle ne lui est plus proposée » laissait
l'adulte se demander laquelle ne revenait plus, alors que l'écart entre les deux est
justement ce qu'on lui dit. Retenu : « La version CE2 ne sera pas reproposée ». Même règle
pour un participe en tête de phrase (« Réussie en CE2 ») : son sujet implicite est la
leçon du LIBELLÉ de la ligne, donc la phrase suivante repart d'un sujet explicite (« Sa
version de CM1… »).

## Périmètre par classe : pas de mot de coût dans une raison A ou C (#260)

Dans `docs/perimetre/*`, une notion rangée en **A** (hors format par nature) ou en **C**
(faux-ami) l'est pour une raison de **nature** ou de **fidélité**, jamais de coût. Sa raison
n'emploie donc aucun mot de coût, d'effort ou de niveau (« lourd », « plus tard »,
« prolongement », « peu rentable ») : il ferait douter du classement, et un motif de coût
range la notion en **B**. Cas posé à la relecture de #260 : « la construction d'angle est un
prolongement » se lisait comme un motif de programme ; la raison retenue est le geste de
report. Même vigilance pour une entrée A trop large, qui fermerait à tort une notion voisine
couvrable (« mesurer à la règle graduée, dont le périmètre » fermait le calcul du périmètre
sur des longueurs données).

## Consignes d'action : un verbe par tâche, vrai sur son support (#777)

Checklist de **jugement** (la présence d'une consigne, elle, est tenue par
`tests/consignes-gate.test.ts`, et l'absence de geste d'écran sur papier par
`tests/impression-gate.test.ts`). Relue par `pedagogue-primaire` et
`redacteur-contenu-francais` ; le rendu papier par `relecteur-impression`.

- **Une tâche = un verbe.** « Indique » pour un oui/non, « Trouve » pour une réponse à
  produire, « Calcule », « Complète ». « de tête » vient après « Calcule ».
- **Rangs dans l'ordre décroissant** quand une consigne énumère des rangs (milliers,
  centaines, dizaines, unités).
- **Consigne vraie sur son support.** Aucun geste d'écran (clique, touche, glisse, relie…)
  sur papier ; à l'écran, pas de « recopie » ni « écris » pour un exercice qui se fait au
  toucher. Les libellés et consignes propres au papier sont portés par la leçon
  (`labelImpression`, `labelImpressionLecon`, `consigneEcrite`).
- **Une famille de leçons, un même verbe et un même nombre** dans ses consignes écrites.
- **Pas de terme de métier** (« produit partiel »…) dans un texte affiché à l'enfant sans
  l'avis du `pedagogue-primaire`.
- **Un cas « sans réponse » passe par `sansTentative`**, jamais par un libellé entre
  parenthèses qui se confondrait avec une réponse.
- **Un score nu** (« 4 sur 5 ») a un texte accessible qui dit ce qu'on compte
  (`libelleScoreLu`, `core/bilan-parcours.ts`).
- **Une formule d'accompagnement** (« ensemble ») seulement si un adulte est présent.
- **Le verbe de validation d'une consigne reprend le bouton de son écran** (#802) :
  « vérifie » dans un runner de leçon (bouton « Vérifier »), « valide » seulement là où le
  bouton s'appelle « Valider » (bilan guidé). Une consigne « puis valide » sous un bouton
  « Vérifier » envoie l'enfant chercher un bouton qui n'existe pas.

**Rejets écrits (#802, liste à cocher)** : (1) l'annonce de révélation « La réponse :
Multiples de 3 : 12, 39 et 51. » (deux deux-points de suite) est gardée : le préfixe est le
gabarit commun de #503 et la suite est la phrase de corrigé de la leçon, telle qu'imprimée ;
(2) le journal parent écrit « 39 coché » / « 39 non coché » en réponses donnée et attendue,
pas « à cocher » : sous les intitulés « Réponse donnée » / « Réponse attendue », la forme
courte se lit sans ambiguïté.

**Rejets écrits (#777)** : (1) le verbe de geste des boutons est « touche » (application
pensée d'abord pour la tablette), pas « clique » ni « appuie » ; (2) « Je passe » (1re
personne) à côté de « Valider » (infinitif) est assumé : le premier est la voix de l'enfant,
le second l'action du bouton. Ne pas les re-remonter.

## Révéler la réponse attendue : le texte varie selon la forme de l'écran, c'est voulu (#503)

Après une erreur, chaque écran enfant donne la réponse attendue dans la forme qui convient
à sa mise en page, et ces formes ne sont **pas harmonisées** :

- panneau (leçons, sprint) : phrase verbale à l'imparfait, « La bonne réponse était Y. » ;
- carte (révision) : « libellé : valeur », « La bonne réponse : Y » ;
- grille (fiche) : marqueur, « ✗ → Y » ;
- placement (droite graduée) : action, « Il fallait placer Y » ;
- plusieurs réponses acceptées : singulier indéfini, « Une réponse possible » (#446).

**Constant** : la réponse attendue est toujours donnée, en gras et en vert ; le ton n'est
jamais punitif. **Ponctuation** : une phrase porte un point final (« Tu as répondu X. »,
« La bonne réponse était Y. »), un libellé « : valeur » n'en porte pas (« ✗ La bonne réponse :
Y ») ; les deux lignes successives de la carte de révision suivent chacune leur logique, ce
n'est pas une incohérence.

**Écarté dans #503** : unifier ces formulations. Harmoniser alourdirait les formats compacts
(carte, grille) ou appauvrirait les panneaux, pour un gain nul. Avis concordant de
`pedagogue-primaire`, `redacteur-contenu-francais`, `specialiste-troubles-apprentissage` et
`designer-ux-enfant`. Ne pas le re-remonter comme un oubli.

**Portée** : écrans enfant. L'espace encadrant garde « Réponse attendue » (#446).

**Laissé ouvert** : la flèche de la fiche (« ✗ → Y ») est gardée en attendant un essai avec
l'enfant.

## Titre de confirmation : l'ÉTAT, pas un événement passé (#778)

Une confirmation qui prévient d'une perte nomme **ce qui est vrai maintenant**, pas ce qui
s'est passé : « Léa a une partie en cours de « X » », pas « Léa a commencé « X » ». Le passé
composé raconte un épisode que l'adulte n'a pas vu et laisse entendre qu'il a déjà eu lieu
ailleurs ; l'état dit pourquoi la question se pose, ici et maintenant (cas posé par
`ui/bilan-edition.ts`, reprise abandonnée à l'enregistrement d'un favori).

**Rejets écrits (#778, 22/10/2026)**, à ne pas re-remonter :
- **Guillemets « » sans espace insécable** dans les libellés de `src/ui` : c'est la convention
  de fait du projet (la même que pour les deux-points, cf. #691 plus haut). On ne la change pas
  libellé par libellé : une correction isolée créerait deux typographies côte à côte.
- **Ponctuation seule en début de ligne dans un énoncé** (#757, 28/12/2026,
  relecteur-impression) : un « ? » ou un « » » fermant peut tomber seul à la ligne, à l'écran
  à 360 px comme sur papier (question de « Remplace le complément par un pronom »). C'est la
  conséquence de la même convention d'espace normale, que suivent tous les énoncés du
  catalogue : pas de correction leçon par leçon. Une règle posée au rendu pour tout le
  catalogue (insécable avant « ? », « ! », « : » et à l'intérieur des guillemets) serait un
  chantier à part, proposé au mainteneur. Seule exception, posée au rendu depuis #758 : après
  un symbole d'unité, la ponctuation haute reste sur la ligne de l'unité (« 60 min ? »), avec
  le nombre et l'unité insécables (`lierNombresUnites`, `core/nombres.ts`).
- **« pas en sprint »** (repère d'une leçon qui ne se joue pas en sprint) : compris tel quel,
  puisque le mode s'appelle « Sprint » à l'écran. Pas de périphrase.

## Une consigne de fiche couvre TOUS les sens des items qu'elle chapeaute

Une consigne unique s'affiche au-dessus de tous les items d'une fiche, et sert aussi sur papier,
au bilan et à la lecture vocale. Si la leçon mélange deux sens (décomposer, où l'on complète un
rang, et composer, où l'on écrit le nombre entier), la consigne doit dire vrai pour les deux. Une
consigne qui ne décrit que le sens dominant fait mal lire les autres items (cas d'origine : les
cinq leçons de décomposition, « Complète la décomposition… » au-dessus de « 4 centaines + 7
dizaines + 6 unités = ___ », relecture impression de novembre 2026).

À vérifier à chaque leçon dont le générateur tire plusieurs formes d'item. La consigne nomme
**ce qu'on écrit** (« le chiffre ou le nombre qui manque »), pas ce avec quoi on complète :
« complète chaque égalité avec les dizaines » se lit comme « ajoute des dizaines ». Pas
d'énumération de rangs que les items montrent déjà.

**Rejet écrit (novembre 2026)**, à ne pas re-remonter : un gate « ni parenthèse, ni
deux-points, ni × dans une consigne, 90 caractères au plus ». Le deux-points se lit comme une
pause en TTS et reste admis (consigne CM1 des décompositions) ; une règle mécanique sur la
ponctuation ne dirait rien de la seule chose qui compte ici, que la consigne soit vraie pour
chaque item. Écarté aussi (relecture qualité) : un test qui fige le texte des consignes de
décomposition. Il ne verrouillerait que leur factorisation en constantes, pas leur justesse,
qui relève de cette règle et des relectures pédagogue et rédacteur.

## Un texte de dictée se comprend à l'oreille, sans revenir en arrière (#719)

Les textes livrés avec les dictées prédéfinies, comme ceux que le prompt fait écrire à un
assistant, sont **dictés** : l'enfant n'a que l'oreille pour lever une ambiguïté, et il recopie
ce qu'il entend. Contrôles de relecture (`pedagogue-primaire` + `redacteur-contenu-francais`,
critère 22 de #719), relevés sur le premier jet des 45 textes :

- **Un seul antécédent par pronom.** « son », « il », « les » renvoient sans hésitation à
  quelqu'un déjà nommé. Un personnage nouveau se présente (« Sa petite-fille Mila… ») ; il
  n'arrive pas par son seul prénom.
- **Pas de changement de référent muet.** La terrasse ne devient pas « cette tour », ni le
  seigneur « ce voisin ».
- **Un connecteur logique suit un fait qui le justifie** (« par conséquent », « donc »,
  « pourtant ») : la liste impose le mot, pas une logique bancale.
- **Le texte s'ouvre sur une scène**, pas au milieu d'une histoire (« Une reine… », pas
  « Cette reine… ») ni sur une maxime.
- **Une parole rapportée porte son locuteur et ses guillemets** (« Lina murmure : « … » »).
- **Deux antécédents du même genre : le nom, pas le pronom.** Après « un entraineur » et
  « le cheval », « avec lui » ne se tranche qu'après coup ; on écrit « avec l'entraineur ».
- **Pas de nombre que l'oreille ne distingue pas.** « leur bateau » / « leurs bateaux »
  s'entendent pareil et sont justes tous deux : la correction pénaliserait l'un des deux.
  Tourner la phrase au singulier non ambigu (« un pêcheur monte dans son bateau »).
- **Un mot de liste s'emploie dans le sens et la nature de sa leçon.** Dans une leçon de
  mots INVARIABLES, « suivant » est la préposition (« suivant les conseils »), pas l'adjectif
  (« le jour suivant »), qui enseignerait une fausse règle.
- **Pas de fait faux** (en brasse on relève la tête) **ni de saison incohérente** (un orage
  d'été suivi de gel).
- **Un mot de liste à charge** (« tabac », « parier ») se tourne de façon à ne rien banaliser
  pour un enfant de 8 ans (« le bureau de tabac du village », « parier une glace »).

Les versants mécanisables sont tenus par `tests/dictee-textes-predefinis-gate.test.ts` :
graphie de la réforme de 1990 dans les textes comme dans les listes (« boite » à côté de
« gouter »), pas de point-virgule (il ne s'entend pas à la dictée, et se confond avec une
virgule), pas plus de deux phrases de suite sans mot de la liste. Le prompt
(`core/orthographe/dictee-prompt.ts`) porte les règles du pronom et du point-virgule, pour
que l'assistant n'y retombe pas.

**Rejets écrits (décembre 2026)**, à ne pas re-remonter :

- *Répéter un prénom ou un nom (« son oncle », « Léo ») plutôt que de le pronominaliser.*
  Assumé dans un texte dicté : le nom répété lève l'ambiguïté du référent, ce qui prime sur
  le confort de lecture. Seule une répétition qui alourdit sans rien lever se retouche.
- *Plafonner un texte de CE2 à 70 mots.* Écarté par le mainteneur (amendement du critère 13
  de #719, 2026-12-08) : toujours UN texte, qui s'allonge avec la liste (au moins ⌈n / 2⌉
  phrases). Une liste de 16 mots donne donc 75 à 100 mots en CE2. C'est le prix d'une dictée
  unique, et elle se dicte phrase par phrase.
- *« 1 ou 2 mots de la liste par phrase » interdit les phrases de transition.* Le prompt
  garde la règle du critère 14 pour l'assistant. Les textes livrés admettent des phrases de
  transition, car elles travaillent les accords (programme CE2), bornées par le gate à deux
  de suite au plus.

## Un message d'aide nomme ce dont il parle quand deux objets sont en jeu (#719)

« Copie ce prompt et colle-le dans l'assistant IA : il lui demande un texte… » se lit de
travers : « il » est le prompt, « lui » l'assistant. De même, « L'enfant pourra le lire » sous
un champ ne dit pas ce qu'est « le ». Dès qu'une aide met deux objets en scène, nommer le
référent (« ce texte », « ce prompt ») plutôt qu'un pronom.

## Une explication assemblée par morceaux se relit dans chacune de ses variantes (#754)

Quand une explication se construit par fragments (un comparatif « plus petite que » /
« égale à » / « plus grande que », un nom de figure masculin ou féminin, un singulier ou un
pluriel), chaque assemblage est une phrase à part entière. On relit **chaque variante**, pas
seulement celle qu'on a sous les yeux en écrivant. Cas d'origine : « situer un point » dans la
leçon du cercle au CM1, où « OA mesure 7 cm : c'est plus petite que le rayon » accordait le
comparatif avec « la distance » alors que le sujet était devenu « c'est » (relecture rédacteur,
décembre 2026). On écrit « elle est plus petite que le rayon ».

Même réflexe pour un **étayage qui couvre plusieurs variantes** d'une même tâche (#759) : on
l'applique en pensée à chacune. « Place le mot exclamatif au début et range les autres mots
derrière » marchait avec « comme » et « que », mais faisait écrire « Quel ce jardin est
beau ! ». Écrit « Mets-le au début. Après « comme » ou « que », garde la phrase ; après
« quel », mets le nom. ».

## Une lettre de point ou un pronom n'arrive qu'après son référent (#754)

« O », « A », « ses côtés », « les autres » ne se comprennent que si le texte ou la figure a
déjà présenté ce dont il s'agit. Un énoncé qui s'ouvre sur « Le point O fait-il partie du
cercle ? » suppose que l'enfant sait déjà que O est le centre : on écrit « O est le centre
d'un cercle. Le point O fait-il partie de ce cercle ? ». Vaut aussi pour une explication de
correction, qui se lit sans l'énoncé à côté (bilan, journal d'erreurs).

## Une consigne de leçon se lit aussi en tête d'une fiche de plusieurs questions (#754)

La consigne d'une leçon s'affiche une seule fois, au-dessus d'une série d'items, à l'écran comme
sur papier. Une consigne écrite pour un item isolé (« Où est le point A ? ») ne chapeaute pas
dix questions différentes. Quand les items posent eux-mêmes leur question, la consigne reste
générique (« Réponds aux questions. ») ; elle ne reprend pas le texte d'un item particulier.
Voir aussi « Une consigne de fiche couvre TOUS les sens des items qu'elle chapeaute ».

## Ne pas confondre chiffre et valeur (#756)

On n'écrit pas « un dixième, c'est le chiffre… » : un dixième est une **part** (l'unité
partagée en 10), il **s'écrit** à un rang. On écrit « Un dixième s'écrit avec un 1 au premier
rang après la virgule ». Même vigilance pour « centième », « dizaine » : la valeur se dit, le
chiffre s'écrit. Cas d'origine : l'explication de 1/10 = 0,1 dans « Un demi, un quart :
l'écriture à virgule » (relecture rédacteur, décembre 2026).

## « Écris » reste légitime dans une consigne de leçon à mode QCM (#756)

**Rejet écrit**, pour ne pas le re-remonter : la consigne d'une leçon sert à la fiche et à
l'impression, où l'enfant écrit. « Écris » y reste donc légitime même quand la leçon a aussi un
mode QCM (sept leçons sont dans ce cas). Pas de règle générale. `num-dec-arrondi` passe à
« Donne » parce que sa réponse est un choix autant qu'un nombre, pas pour suivre une règle.

## Une consigne nomme ce que l'enfant cherche (#758)

Une consigne nomme ce que l'enfant cherche (la valeur d'une part, pas le nombre de parts,
qui est donné). « Nombre du haut / du bas » ne s'emploie que si la notation est affichée à
côté : devant « un quart de 20 € », écrit en mots, il n'y a ni haut ni bas. Cas d'origine :
« Trouve d'abord une part, puis le nombre de parts demandé. » (fraction d'une grandeur,
relecture rédacteur de décembre 2026), devenu « Trouve d'abord la valeur d'une part, puis
prends autant de parts que demandé. ». Relève du jugement (checklist #585) ; le cas de #758
est tenu par `tests/fraction-grandeur.test.ts`.

## La consigne d'un type à plusieurs modes vaut pour tous (#826)

La consigne d'un type à plusieurs modes vaut pour tous : elle ne nomme ni le geste ni la
nature de la réponse d'un seul mode (nombre, dessin, case à cocher). Cas d'origine : la
consigne de « Je continue les dessins » parlait d'un nombre de formes, faux en mode QCM.
Relève du jugement (checklist #585).

## Suite de nombres : le séparateur reste « ; » avec une espace simple (#826)

**Rejet écrit**, pour ne pas le re-remonter : pas d'insécable avant le point-virgule dans
`separateurSuite('nombres')`. `'\u00a0; '` ferait échouer le gate typographique #578 (aucun
U+00A0 dans une réponse stockée) et le critère 22 de #753 (CE2 inchangé). Le retour à la
ligne est réglé par le rendu (indice `suite`).

## Un étayage reprend les mots de la correction pour le même geste (#826)

Un étayage reprend les mots de la correction pour le même geste ; chaque phrase dit sur quoi
porte l'action (le nombre, pas la lettre ; pas d'ellipse « comme celui de ») et reste vraie
pour toutes les étapes qu'elle couvre. Cas d'origine (relecture langue et arbitrage du
pédagogue, décembre 2026) : l'aide de la suite de nombres disait « Le nombre 16 permet de
choisir » quand la correction dit « Regarde le troisième nombre : 16. » ; celle de la lettre
disait « on le trouve comme celui d'une case » ; celle du programme, « chaque étape part du
nombre que tu viens de trouver », faux pour la première étape. Relève du jugement
(checklist #585), sans gate ; seule la conclusion « Donc la lettre n vaut 7. » est tenue par
`tests/egalites-trous.test.ts`.

## Banque à trou entre deux graphies : aucun indice de surface d'un seul côté (#828)

Dans une leçon où l'enfant choisit entre deux graphies (homophones), tout ce qui distingue
les deux côtés de la banque **sans être la notion** donne la réponse sans raisonner. Cas
d'origine (relecture `pedagogue-primaire` du 30/12/2026, homophones ces/ses) : les 33
phrases « ses » avaient un sujet nominal à la 3e personne et parlaient du corps ou de la
famille, presque toutes les phrases « ces » avaient un sujet je, tu, nous, vous ou un
impératif et parlaient de la nature. L'enfant pouvait répondre à la personne du verbe.
Checklist de **jugement** (#585), relue par `pedagogue-primaire` et
`redacteur-contenu-francais` :

- **Chaque indice de surface se retrouve des deux côtés** : personne du sujet, champ
  lexical, mot qui précède le trou, mot-signal (« Regarde », « là-bas », « ! »).
- **ce/se : relire chaque phrase « se » avec « je … me ».** Écarter les verbes réciproques
  (« se battre », « se ressembler ») et les compléments qui supposent un pluriel (« deux par
  deux ») : « redis avec je » y donne une phrase sans sens.
- **« ses » + partie du corps : un adjectif** (« ses petites mains », « ses longues
  jambes »). Sans lui, le français attendrait « les » (« il se lave les mains », « il ferme
  les yeux »).

Les versants mécanisables (au moins quatre « ce » + moment, au moins six « ses » à la 1re
ou 2e personne, au moins six « ces » à la 3e personne, mot-signal dans la moitié des
« ces » au plus) sont tenus par `tests/cm1-828-homophones.test.ts`.

**Rejets écrits (#828)**, à ne pas re-remonter :

- *« ces » grammatical mais sans référent plausible* (« Lina écrit une lettre à @
  grands-parents ») : distracteur accepté. C'est ce qu'on attend d'un distracteur.
- *Nom homographe d'un verbe derrière le trou* (« la maîtresse qui @ lit une histoire ») :
  accepté quand l'accord exclut l'autre lecture (« leurs lit » est impossible).

## Transformer une phrase parmi des propositions : le « sens changé » doit vraiment changer le sens (#759)

Dans « Transforme en question » et « Transforme en exclamative », quatre propositions
croisent la tournure (ou le mot exclamatif) demandée avec une autre, et le même sens avec un
sens changé ; une seule réunit les deux. Checklist de **jugement** (#585), relue par
`redacteur-contenu-francais` et `pedagogue-primaire` :

- **Une variante au sens changé ne doit pas pouvoir se lire comme le même sens.** Pas de
  « tu » devenu « vous » : « vous » peut être le vouvoiement de la même personne, et deux
  propositions se défendent alors. Pas de présent devenu futur quand le présent annonce déjà
  l'avenir (« Il arrive bientôt. » / « Il arrivera bientôt. », « Nous partons en
  vacances. »). Le versant tu/vous est tenu par `tests/cm1-759-phrases.test.ts`.
- **La correction d'une transformation dit la règle appliquée**, pas seulement la bonne
  réponse : « La bonne question est : « … ». « Est-ce que » se place au début, et le sens ne
  change pas. », et non « La question demandée est : « … ». ».

**Rejets écrits (#759)**, à ne pas re-remonter :

- *« Exclamative ou non ? » se réussit souvent au mot de tête* : « commence par quel, que
  ou comme » donne la bonne réponse sur 36 phrases sur 42 (relecture `pedagogue-primaire` du
  31/12/2026). C'est la conséquence du point final caché, sans lequel le « ! » donnerait
  toutes les réponses : une exclamative sans mot exclamatif devient indécidable, donc toutes
  en portent un. Le piège enseigné est celui des questions qui commencent par « quel » ou
  « que » (« Quel âge as-tu »), que l'étayage vise.
- *« Le point final est caché » alors que le signe caché peut être « ! » ou « ? »* : gardé.
  Les trois signes sont des « points » (point d'exclamation, point d'interrogation), et la
  consigne est celle du `pedagogue-primaire`.

## Corriger ou étayer une conjugaison : la cause dite, la même personne, tous les cas (#759)

Checklist de **jugement** (#585), relue par `redacteur-contenu-francais` et
`pedagogue-primaire` (leçons « Les marques du verbe » et « Le radical qui change ») :

- **Une correction dit le lien de cause.** « on entend la terminaison « -ons », donc le y
  reste », et non deux propositions juxtaposées (« …, le y reste »), où la règle, qui est la
  leçon, reste implicite.
- **Un étayage garde la même personne d'une étape à l'autre.** Après « garde le radical de
  l'infinitif », on écrit « Sinon, pour appeler et jeter, double la consonne. Pour les autres
  verbes, mets un accent grave. », et non « appeler et jeter doublent la consonne ».
- **Une règle d'étayage vaut pour chaque temps que la leçon tire.** Au 2e groupe, le radical
  finit par i au futur, mais aussi au présent avec je, tu, il (« choisi- + -s »). L'étape qui
  ne parlait que du futur était fausse au présent. Une étape fusionnée (le panneau en admet
  trois) ne perd aucun cas : on la confronte à chaque case du tableau de conjugaison.
- **Un radical cité garde son trait d'union**, comme dans le découpage qui précède
  (« « choisiss- » est le radical »). Sans lui, « choisi » se lit comme un participe passé.
  Tenu par `tests/cm1-759-conjugaison.test.ts`.

**Rejets écrits (#759)**, à ne pas re-remonter :

- *« le son « s » » plutôt que « le son « se » »* : écarté. « se » répond à « je » (le g) ;
  les deux nomment une syllabe qu'on prononce, alors que « s » seul se lit « esse ». Les
  crochets phonétiques restent exclus.
- *« Tout le début est le radical »* : écarté. L'étape suit l'ordre de l'étayage (la marque de
  personne, puis la marque de temps, puis « ce qui reste devant »).
- *Une gate « pas de « Écris » dans la consigne d'une leçon QCM seule »* : écartée. Cinq leçons
  QCM seules l'emploient, dont trois gelées par le critère 22 de #759 ; voir « « Écris » reste
  légitime dans une consigne de leçon à mode QCM (#756) ». La consigne des marques garde
  « Écris », sans deux « ou » de suite.

## Distracteurs d'un QCM d'analyse : aucun choix ne se devine sans regarder la forme (#759)

Checklist de **jugement** (#585) pour toute banque de QCM dont les choix sont des étiquettes
(marque, nature, fonction). Le cas de #759 est tenu par `tests/cm1-759-conjugaison.test.ts`.

- **Une étiquette qui n'apparaît qu'avec la bonne réponse se devine.** « aucune » n'était
  proposée qu'au présent : l'enfant qui la cochait dès qu'il la voyait avait toujours juste.
  Elle est proposée à tous les temps.
- **Un piège n'est proposé que là où il est plausible.** « -iss- » trompe sur « nous
  choisissons », pas sur « il choisit » ni « nous choisirons », où il s'élimine sans réfléchir
  et laisse deux réponses au lieu de quatre.
- **Un tirage équilibre ce qu'on demande, pas les formes disponibles.** En tirant parmi les
  formes sans ambiguïté, « je » ne sortait qu'une fois sur quatorze, et les cas faciles
  (-ons, -ez, -ent) dominaient. On tire la personne, puis la forme.
- **Dans une leçon de radical, une forme « sans changement » est un piège**, celle où l'enfant
  appliquerait la transformation à tort (« nous mangions », « vous lanciez »). Une forme que
  personne ne rate (« je mange ») ne teste rien.
