[← Architecture Ludaskia](../ARCHITECTURE.md)

# Contenu & leçons (`src/data/`)

Contenus statiques en TypeScript (`as const`-friendly), une arborescence par
matière. L'**ordre pédagogique** des leçons (#208) y vit aussi, à plat :
**`ordre-pedagogique.ts`** (`ORDRE_LECONS[matière][niveau]`, exploité par
`core/ordre.ts`). Dossier `francais` sans cédille pour des chemins d'import ASCII
portables ; le libellé affiché reste « Français ».

Le même fichier porte aussi **`PREREQUIS`** (#724, exploité par `core/prerequis.ts`,
cf. [Logique pure](core.md)) : quand une leçon **CM1-only** dépend d'une leçon **CE2-only**
pour une raison étrangère à ce qu'elle enseigne (pas le simple prolongement d'une notion
déjà couverte par la progression), l'y déclarer — un id, ou un groupe d'ids dont un seul
suffit. Contrairement à `ORDRE_LECONS`, l'absence d'une leçon dans `PREREQUIS` n'est
**jamais** une erreur : la plupart des leçons n'ont aucun prérequis inter-niveaux.

> Les leçons sont regroupées ci-dessous par **Matière → Catégorie**. Le moteur
> partagé (`core/`) et les runners (`ui/`) sont décrits dans
> [Logique pure](core.md) et [Rendu & interactions](ui.md).

## Checklist d'un générateur

- Un générateur qui assemble une `figure` ou une `choicesView[].html` passe par
  `renderFigure`, `fractionInlineHTML`, `surligner`, `aideFigure` ou `suite` ; sinon
  `tests/partage-gate.test.ts` rougit. Ces fabriques attachent à leur fragment la
  recette qui permet de le faire voyager dans un lien partagé
  ([Liens partagés](liens-partages.md)).

## Déclarations mutualisées (`src/data/`)

### `src/data/_shared.ts` (#347)

Centralise deux éléments redéclarés jusqu'ici dans chaque fichier de données :

**Mode QCM** — deux constantes `ModeOption` prêtes à l'emploi, ne différant **que**
par l'icône :

- **`MODE_QCM_POINT`** (`hand-pointing`, « je désigne ») — QCM de **maths** et les
  rares leçons français où l'enfant pointe une proposition (accord-groupe-nominal,
  participe-passe-etre).
- **`MODE_QCM_CHECK`** (`check-circle`, « je valide ») — QCM de **français** (règle
  générale ; 2 exceptions ci-dessus utilisent `hand-pointing`).

Les deux ont `id: 'qcm'`, `label: 'Je choisis la bonne réponse'` et
`recommended: true`. Un fichier qui a besoin d'un libellé différent ou d'un autre
réglage part de la constante et surcharge par diffusion :

```ts
{ ...MODE_QCM_POINT, label: 'Je choisis la bonne fraction' }
{ ...MODE_QCM_CHECK, recommended: false, hint: 'plus facile pour commencer' }
```

La règle maths / français est historique ; l'unifier serait une décision UX distincte.
Le contrat des deux constantes est verrouillé par `tests/data-shared.test.ts`.

**Type source d'une leçon** — **`LessonInput { id; label; exerciseType; etayage?; motsCles? }`** :
forme minimale d'un descripteur de leçon dans `src/data/`, **avant** que `core/catalog.ts`
ne la mappe en `LessonDef` complet — mapping fait, pour la plupart des familles, par
la fabrique **`toLessonDefs(inputs, opts)`** (#373, cf. [Logique pure](core.md)). Les
listes `XXX_LESSONS` sont typées `LessonInput[]`. Un fichier qui porte des champs
propres (rubrique, niveaux, exclusion du sprint) **étend** ce type plutôt que de le
redéclarer : `extends LessonInput`. `ConjLessonDesc` (`conjugaison.ts`, sans
`exerciseType`) reste hors de ce type — et hors de `toLessonDefs`, en conséquence, mais
porte quand même son propre `motsCles?` (recopié à la main, dérivé du verbe et du temps
via `motsClesConjugaison`).
`etayage?` (#490) porte le contenu qui explique la NOTION et remonte tel quel en
`LessonDef` ; absent = pas de panneau pour cette leçon (cf. « Étayage de la notion »).
**`motsCles?: string[]`** (#718) — vocabulaire concret de l'enfant pour la recherche de
leçon (cf. [Modes & navigation](modes-et-navigation.md)), remonté tel quel en `LessonDef`
comme `etayage` ; **`CATEGORIES`** (`core/catalog.ts`) porte le même champ pour ses
propres entrées. Optionnel dans le TYPE, mais toute leçon et toute catégorie du
catalogue réel en porte un en pratique — tenu par `tests/mots-cles-gate.test.ts` (cf.
[Tests](tests.md)). Voir [Conventions rédactionnelles](conventions-redaction.md) pour ce
qui fait un bon mot-clé.

### `src/data/maths/_shared.ts` (#347, #372)

Centralise **`PropQ { q; a; choices }`** : question fermée à choix multiples d'une
propriété géométrique (nombre de faces, de côtés, etc.), ainsi que deux fabriques qui
l'exploitent :

- **`propQExercise(banque)`** — tire une `PropQ` de la banque et la met en forme en
  `Exercise` QCM (propositions mélangées). Sert aussi quand `propQType` ne s'applique pas
  tel quel : `geometrie-cm1.ts` l'appelle pour injecter ~30 % de questions de propriété
  dans le tirage mixte de `geo-cm1-quadrilateres` (leçon par ailleurs orientée
  reconnaissance visuelle) et pour `geo-cm1-polyedre` (QCM à réponses textuelles, dont le
  `check` est `checkAnswer` et non `checkNumeriqueOuTexte`).
- **`propQType(banque, modes = [MODE_QCM_POINT])`** — fabrique d'`ExerciseType` complète
  pour une leçon **entièrement** QCM de propriétés : `generate` délègue à `propQExercise`,
  `check` est `checkNumeriqueOuTexte` (`core/check-helpers.ts`).

Utilisées par `geo-figures-proprietes` (`geometrie.ts`), `geo-solides-proprietes`
(`solides.ts`) et `geo-cm1-triangles-prop` (`geometrie-cm1.ts`) via `propQType` ; par le
tirage mixte de `geo-cm1-quadrilateres` et le QCM `geo-cm1-polyedre` (`geometrie-cm1.ts`)
via `propQExercise`. Ces cinq fabriques recopiaient auparavant la même logique de tirage à
l'identique.

### Graphie d'une valeur : se déclare, ne se devine jamais (#542)

Convention transversale, née de la graphie monétaire (`UniteEtape`, `ProblemeEtape.unite`,
`CalculEtape.uniteA`/`uniteB`, cf. [Logique pure](core.md)) mais valable à toute leçon qui
manipule une valeur à plusieurs écritures possibles : **une graphie se déclare sur la
donnée, à la source — elle ne se devine jamais en inspectant la valeur.** Rien dans `4.5`
ne distingue un prix (« 4,50 € ») d'une longueur (« 4,5 m ») ; un helper qui tenterait de
la reconnaître à sa tête se tromperait sur la première mesure venue. Une leçon qui
introduit une nouvelle écriture étend l'enum fermé `UniteEtape` plutôt que d'ajouter une
heuristique de reconnaissance.

## Français

### Grammaire

#### `francais/grammaire-sujet.ts` (#115)

catégorie **Grammaire**, 2 leçons QCM —
**« Le pronom sujet »** (`fr-gram-pronom-sujet` : « mes amis et moi » → nous) et
**« L'accord du verbe avec le sujet »** (`fr-gram-accord-sujet-verbe` : « les oiseaux
(voir) » → voient). Chaque sujet (`SUJETS`) est mappé à une **personne** (0–5) ; la
forme conjuguée est **lue depuis `VERBS`/`getVerb`** (base de conjugaison, présent),
jamais codée en dur. Paires sujet+verbe curées (animaux limités aux verbes
plausibles), distracteurs d'accord = autres formes réelles du présent.

**CM1 (#755)** : l'accord sujet-verbe est rouvert sur sa propre banque,
`francais/accord-sujet-cm1.ts` (52 phrases), branchée par `calibrated` (la génération
CE2 est extraite telle quelle dans `exerciceAccordCe2`, même ordre d'aléa : empreinte CE2
inchangée, critère 21). Le sujet n'est plus donné : il faut le **trouver**, souvent loin
du verbe — nom suivi d'un complément du nom (« les enfants de la voisine »), deux noms
coordonnés, complément en tête de phrase (« Dans les arbres, le merle »), sujet « qui »
(au plus un item sur cinq, **tenu par série** dans `generateSession`). Temps : présent,
imparfait, futur (environ un item sur cinq). **Jamais de futur avec « qui »** : la
principale de ces phrases est au présent (« … sont mes amis »), et une relative au futur
devant elle sonne faux ; la part de futur est portée par les autres phrases. Trois
propositions au même temps : la bonne,
l'autre nombre (accord avec le leurre) et un **homophone** d'une autre personne (« tu »,
ou « nous » au futur pluriel : la forme juste a toujours un homophone parmi les choix).
Verbes du présent dont le pluriel ne s'entend pas : 1er groupe régulier, plus voir,
courir, rire, ouvrir, cueillir. QCM seul, comme au CE2 : ajouter un mode changerait la
liste `modes`, qui fait partie de l'empreinte CE2. Pas de lecture de la phrase (`parle` =
consigne + infinitif). Étayage CM1 propre (`niveau: 'cm1'`).

**Écarté (#755, relecture)** :
- *Une série de moins de cinq items sans aucun « qui »* : c'est voulu. Le plafond est
  ⌊count / 5⌋ par série (critère 7 lu par série). En tirer un dans une série de trois
  ferait un item sur trois.
- *Le futur unique d'une série de trois* : c'est l'arrondi de un sur cinq.
- *Exclure l'accord CM1 du sprint* : `excludeFromSprint` vaut pour la leçon entière, pas
  pour un niveau. L'exclure retirerait aussi l'accord CE2 du sprint (critère 21). La
  phrase CM1 reste un QCM à trois formes courtes, que l'écran de sprint affiche.

#### `francais/classes-mots.ts` (#116)

catégorie **Grammaire**, leçon **« Classes de
mots, articles, adverbes »** (`fr-gram-classes`). QCM d'étiquetage, 3 sous-types
(classe nom/verbe/adjectif ; article le/la/les ; repérer l'adverbe dans une phrase),
sur une **banque interne étiquetée** (jamais les listes du parent). Un builder unifie
les 3 types en items QCM. Relue par l'agent pédagogue.

**CM1 (#755)** : au CM1, la leçon ne travaille **que les adverbes**
(`francais/adverbes-cm1.ts`), d'où un `labelNiveau` (« Les adverbes » au CM1 ; le
libellé CE2 reste « Classes de mots, articles, adverbes »). Trois tâches : repérer
l'adverbe dans une phrase (63 phrases, adverbes en -ment et sans -ment, noms en -ment en
leurre, **aucune négation** : « ne … jamais » ferait deux adverbes), dire la classe d'un
mot de même forme qu'un adjectif selon la phrase (13 mots : fort, bas, haut, dur…, chacun
en emploi adverbe et en emploi adjectif) et trouver « le mot qui ne change jamais de
forme » (un adverbe parmi un nom, un adjectif et un verbe conjugué **variables**). Génération
CE2 extraite dans `exerciceClassesCe2`, empreinte CE2 inchangée. Étayage CM1 propre.
**Rejet écrit (relecture pédagogue, décembre 2026)**, à ne pas re-remonter : les mots-clés
« déterminant » et « le la les » mènent aussi un enfant de CM1 vers cette leçon, qui n'en
parle plus à ce niveau. `motsCles` est une liste unique par leçon (lue par
`catalogue-arbre.ts` et `recherche-lecon.ts`) ; des mots-clés par niveau demanderaient un
mécanisme nouveau pour un seul cas, et la recherche mène quand même à une leçon de natures de
mots.

#### `francais/nom-ou-verbe.ts` (#755, CM1)

catégorie **Grammaire**, leçon CM1 **« Nom ou verbe ? »**
(`fr-gram-nom-ou-verbe`, programme l.262-263). Le libellé ne dit pas « -s ou -nt » : il
laissait croire qu'il faut toujours ajouter une fin, or « tu » prend -es et un item sur cinq
ne prend rien (même raison pour la consigne, « comme il s'écrit dans cette phrase »). Un mot de même forme comme nom et comme
verbe au singulier (une élève / il élève) s'écrit avec la marque de sa **nature** : -s au
nom pluriel, -s avec « tu », -nt avec un sujet pluriel, aucune marque une fois sur cinq
environ (nom singulier, verbe avec il ou elle). 32 mots fournis par le
`pedagogue-primaire`, vérifiés au lexique (nom ET verbe du 1er groupe de même singulier),
environ 100 phrases ; la marque est **stockée** par cas (`MARQUE`), jamais déduite. Le mot
qui précède le trou tranche toujours (déterminant ou pronom, jamais « leur », « de »,
« sans »). **Deux modes** : saisie conseillée (le mot entier, indice entre parenthèses) et
QCM des trois formes du mot, dans un ordre fixe, fins surlignées ; la correction dit
« nom » ou « verbe ». `generateSession` tire les mots **par couples** (une fois nom, une
fois verbe, mélangés) : critère 11, tenu par série. **Exclue du sprint** : les trois
formes se prononcent pareil. Premier usage de `ExerciseType.consigneAuBilan` : sans
consigne, un bloc de saisie du bilan imprimé (« Tu ____ (place) les verres. ») ne dit pas
quoi écrire.

**Écarté (#755, relecture)** : une correction écrite en mode saisie. Le format `text` ne
porte pas d'`explication`, et l'ajouter toucherait le moteur pour une seule leçon. Le QCM
dit « nom » ou « verbe » ; la saisie montre la forme attendue.
**Revu le 29/12/2026 (#758)** : la raison ne tient plus, le moteur a désormais ce champ.
La fraction d'une grandeur exige une correction qui montre le calcul (critères 6, 8 et 9
de #758, deux leçons), d'où le champ optionnel `correction` du format `text`
(`CorrectionSaisie`, lu par `core/correction-saisie.ts`), affiché par la fiche et la
révision. Pour « Nom ou verbe ? », le refus ne porte donc plus que sur le contenu : la
leçon peut adopter le champ si on lui écrit ses phrases, sans toucher au moteur.

#### `francais/grammaire-clic-mot*.ts` (#259, #437, #436, découpage #530)

catégorie **Grammaire**, brique d'interaction **« clique sur le mot »** : une phrase
est rendue **mot par mot** et l'enfant sélectionne le(s) mot(s) répondant à la
consigne — sauf dans trois leçons (groupe nominal #716, deux leçons de compléments
#757) où il **délimite un segment** par ses deux bornes plutôt que de cocher des mots.
**10 leçons** partagent la mécanique (runner `ui/lecon-clic-mot.ts`, désormais
**agnostique de la notation grammaticale ciblée**, cf. [Rendu & interactions](ui.md)) et
le format d'`Exercise` `type: 'clicMot'` ; seul le GESTE diffère pour ces trois-là, porté
par le champ `segment?: boolean` de l'`Exercise` et par un mode d'id propre (`segment`,
cf. `MODE_SEGMENT`) plutôt que le mode partagé par les sept autres (`MODE_CLIC`, id
`clic`).

**Famille de cinq modules + une entrée** depuis #530 (le fichier unique atteignait
1 964 lignes, le plus gros de `src/data/`) :

- **`grammaire-clic-mot-moteur.ts`** — module **feuille** : modèle `PhraseClicMot`,
  tokenisation (`tokeniser` ; `estPonctuation`, `joindrePhrase` et `separateurAvant`
  vivent dans `core/phrase.ts` depuis #757, réexportés ici), constructeurs à
  garde-fou générique (`phrase`, `phraseMots`, et depuis #716 **`phraseSegment`** —
  cible un segment CONTIGU que l'enfant délimitera par ses deux bornes, drapeau
  `segment: true` posé sur la `PhraseClicMot`), énoncé de la cible (`cibleContigue`,
  `libelleCible`), fabrique `clicMotType`/`itemClicMot`/`MODE_CLIC`/**`MODE_SEGMENT`**
  (#716, id de mode `segment` — **et non** l'id `clic` des sept autres, parce que
  l'id de mode est la maille de couverture e2e, cf. [Tests](tests.md)), **et le
  VOCABULAIRE grammatical partagé entre classes** (`DET_SETS`, `PRON_SUJET`,
  `PRON_COMPL` et leurs variantes strictes, types `SousCatDet`/`RolePron`). Ce
  vocabulaire vit là parce que les garde-fous **CE2** se définissent sur les mêmes
  ensembles de formes que les leçons **CM1** : c'était le couplage qui rendait le
  découpage non mécanique, et le copier par module aurait laissé un garde-fou accepter
  au CE2 ce que l'autre refuse au CM1. Depuis #731 il porte aussi le type
  **`PatronGN`** (`DN` / `DNA` / `DAN`) et le champ **`patron?`** de `PhraseClicMot` :
  le patron était jusque-là *déclaré* à `gn()`, utilisé pour vérifier le nombre de mots,
  puis **jeté** — si bien que la donnée ne disait plus quel mot du groupe était le nom et
  lequel l'adjectif (« la lune » se déduit, « le petit chien » et « un manteau chaud »
  non). Le **retenir** ne change rien à #716, qui ne le lit pas, et évite à la leçon
  « Nomme les mots du groupe » de redériver les rôles avec un lexique d'adjectifs — liste
  finie, donc faillible. Même raison que `DET_SETS` pour l'emplacement : deux banques le
  lisent, il appartient donc au moteur. Depuis #528 il porte de même la part **partagée**
  du vocabulaire de l'adjectif : `ADJ_INTERDITS` (participes passés adjectivaux et
  nationalités substantivables) et `radicalAdj`, que les **deux** banques d'adjectif (CE2
  et CM1) lisent — deux listes qui divergeraient reviendraient à accepter au CM1 ce qu'on
  refuse au CE2. **`DET_TOUS`** (l'union des trois sous-catégories de déterminant) y vit
  pour la même raison, et c'en est le **seul** exemplaire depuis #528 : quatre banques
  recomposaient chacune `new Set([...article, ...possessif, ...demonstratif])`, soit
  quatre listes identiques *par chance*, que rien n'obligeait à le rester.
  **Ce qui n'y est PAS**, et la règle vaut pour le prochain ajout : `FonctionAdj` et
  `VERBES_ETAT_FORMES` y ont vécu un temps alors qu'aucune banque CE2 ne les lit ; ils
  sont descendus dans la banque de l'adjectif. Une règle « vocabulaire **partagé entre
  classes** » ne dit quelque chose sur le contenu de ce module que tant qu'on ne la
  relâche pas au cas par cas.
- **`grammaire-clic-mot-verbe.ts`** — banques CE2/CM1 du verbe + `clicVerbeType` (seule
  leçon dont la banque CM1 **contient** celle du CE2).
- **`grammaire-clic-mot-adjectif.ts`** (#528, CM1) — banque de **l'adjectif épithète ou
  attribut**, sortie de `grammaire-clic-mot-cm1.ts` : des six natures CM1, c'est la seule à
  porter une fabrique à garde-fous (`adj`, `adjPaire`), des **dérivations d'explication** et
  un lexique d'interdits propre, soit ~400 lignes — autant que les cinq autres réunies.
  Même découpe que le verbe, même agrégation par `grammaire-clic-mot.ts`. Elle porte aussi
  `FonctionAdj` et `VERBES_ETAT_FORMES`, qui ne servent qu'à elle. La banque **CE2** de
  l'adjectif, elle, reste dans `grammaire-clic-mot-ce2.ts` : les réunir se défend, mais le
  critère 14 de #528 est gelé sur « aucun diff dans `PHRASES_ADJ_CE2` » et un déplacement
  en est un.
- **`grammaire-clic-mot-cm1.ts`** — les 5 autres natures CM1 (#437) : conjonction,
  sous-catégories de déterminant, pronom sujet/complément, nom noyau, sujet.
- **`grammaire-clic-mot-ce2.ts`** — les 4 natures CE2 (#436) : noms, déterminants,
  adjectif, pronom personnel sujet.
- **`grammaire-groupe-nominal.ts`** (#716, CM1) — banque de **« Repère le groupe
  nominal »**, seule du CM1, décrite avec les autres ci-dessous.
- **`grammaire-clic-mot.ts`** — **entrée** de la famille : étayages, entrées de
  catalogue (`CLIC_MOT_LESSONS`) et **ré-export de l'API publique**. Le découpage est
  INTERNE : catalogue, UI et tests importent toujours d'ici. Aucune banque n'importe
  une autre banque (elles ne dépendent que du moteur).

Les 10 leçons (suivies de la leçon QCM des pronoms, qui complète la série #757) :

- **« Clique sur le verbe »** (`fr-gram-clic-verbe`, #259) — **CE2 + CM1**.
  `generate({level})` tire dans **`PHRASES_CE2`** (~47 phrases, temps simples → cible
  = 1 mot) ou **`PHRASES_CM1`** (~74 : les CE2 revues + passé composé → cible = 2 mots
  adjacents auxiliaire + participe, inversion nominale du sujet, complément
  circonstanciel en tête).
- **« Clique sur le déterminant »** (`fr-gram-clic-det`, #437 CM1, #436 CE2) — au CM1
  article / possessif / démonstratif, consigne et `cibleLabel` **surchargés par item**
  (même phrase réutilisée pour plusieurs sous-catégories comme distracteurs mutuels,
  via `detItems`) ; au CE2 les déterminants **en bloc** (pas de sous-catégorie avant le
  CM1), cible **plurielle** = **tous** ceux de la phrase (`PHRASES_DET_CE2`, 54).
- **« Clique sur la conjonction »** (`fr-gram-clic-conj`, #437, CM1) — coordination
  (mais/ou/et/donc/or/ni/car) ; « ni…ni » = cible **double non adjacente** (les deux
  occurrences de « ni »).
- **« Clique sur le pronom »** (`fr-gram-clic-pron`, #437 CM1, #436 CE2) — au CM1
  personnel sujet vs complément, consigne et `cibleLabel` **surchargés par item**
  (`pronItems`) ; au CE2 le seul pronom personnel **sujet**, cible unique, **aucun
  pronom complément** dans la banque (`PHRASES_PRON_CE2`, 54).
- **« Clique sur le nom »** (`fr-gram-clic-noyau`, #437 CM1, #436 CE2) — au CM1 le nom
  principal d'un groupe nominal développé (un seul GN par phrase, jamais un second nom) ;
  au CE2 **tous** les noms de la phrase, cible **plurielle**, nom propre compris
  (`PHRASES_NOM_CE2`, 55). **Libellé par niveau** (`labelNiveau`, #436) : « Clique sur le
  nom » au CE2, « Clique sur le nom noyau » au CM1 — « noyau » est le mot du programme CM1,
  que le CE2 ne doit pas lire.
- **« Clique sur l'adjectif »** (`fr-gram-clic-adj`, #436 CE2, #528 CM1) — au CE2 l'unique
  adjectif qualificatif de la phrase (`PHRASES_ADJ_CE2`, 60) ; participes passés
  adjectivaux et nationalités substantivables **exclus**. Au CM1 ce n'est plus la
  **nature** mais la **fonction** qui est demandée : épithète ou attribut, consigne et
  `cibleLabel` **surchargés par item** (`PHRASES_ADJ_CM1`, 30 phrases → **60 items**, un
  par fonction, via `adj()`/`adjPaire()`). Programme §5.1 : « distinguer les notions de
  nature et de fonction », « aborder la notion d'épithète » — l'attribut est nommé un an
  avant les repères de progressivité, **décision assumée** (une fonction ne s'aborde pas
  sans son contraire ; cf. l'en-tête de `grammaire-clic-mot-adjectif.ts`).
  **Second libellé par niveau** après le nom : « Clique sur l'adjectif épithète ou
  attribut » au CM1. Garde-fous propres au CM1, tous à la **construction** : chaque phrase
  porte deux adjectifs distracteurs l'un de l'autre, l'attribut réclame un **verbe d'état**
  devant lui (être, sembler, paraître, rester, devenir) et jamais un déterminant,
  l'épithète réclame un **groupe nominal** et jamais un verbe d'état ; adjectifs verbaux en
  -ant, couleurs issues de noms, comparatifs et mots à classe débattue **exclus** en plus
  des interdits partagés. Le dernier mot est un épithète dans dix phrases et un attribut
  dans dix autres : **la position ne départage rien**. L'explication **nomme son
  référent** — le nom qu'un épithète accompagne, le groupe sujet et le verbe d'état qui
  relient un attribut —, et ces trois mots sont **dérivés de la phrase** par les mêmes
  repères que les garde-fous : une phrase dont ils ne se dérivent pas sans ambiguïté est
  **refusée à la construction** (sujet qui n'ouvre pas la phrase, groupe sujet qui n'est
  pas un groupe nominal simple — coordination, négation, clitique —, mot-outil là où un
  nom est attendu, mot non adverbial intercalé entre le verbe d'état et son attribut),
  parce qu'une explication qui nomme le mauvais mot enseigne une fausseté. **Limite
  assumée, et elle ne se rattrape pas sans lexique d'adjectifs** : la dérivation couvre
  les phrases à **sujet simple** et **ne protège pas d'un second adjectif antéposé** —
  « Un vieux petit chien » lui ferait nommer le nom « petit ». Les trente phrases
  n'empilent jamais deux épithètes antéposées, mais c'est la forme de la banque qui
  l'évite, pas le garde-fou ; une phrase future qui en aurait besoin devra **déclarer**
  son nom à l'appel au lieu de le faire dériver.
- **« Repère le groupe nominal »** (`fr-gram-groupe-nominal`, #716, **CM1 seule**) —
  seule leçon de la famille à cibler un **SEGMENT** plutôt qu'un ensemble de mots :
  l'enfant délimite par ses deux bornes le bloc Dét(+Adj)+Nom(+Adj) (widget dédié
  `segment-mot-interaction.ts`, cf. [Rendu & interactions](ui.md)) au lieu de cocher
  des mots un par un. Banque à part (`grammaire-groupe-nominal.ts`, 49 phrases,
  fabrique `gn()` sur `phraseSegment`) : les trois patrons du programme CM1 §5.1
  (Dét+Nom ; Dét+Nom+Adj ; Dét+Adj+Nom), déterminant **toujours** article/possessif/
  démonstratif et jamais élidé (le tokeniseur collerait l'apostrophe au nom, rendant
  le groupe indésignable en mots distincts), **aucune préposition** ne touche le
  groupe (complément du nom, hors programme CM1), et une phrase à **deux** groupes
  nominaux **nomme** celui qu'on attend (option `ancre` de `gn()`) — quatre
  garde-fous qui lèvent à la construction de la banque plutôt qu'à sa relecture. Une
  borne mal posée est diagnostiquée bord par bord, pas par un simple « c'est faux »
  (`core/segment-bornes.ts:ecartBornes`, cf. [Logique pure](core.md)).
- **« Clique sur le sujet »** (`fr-gram-clic-sujet`, #437, CM1) — noyau du groupe
  sujet, **sujet composé de deux noms propres compris** (« Paul et Léa » → cible
  double, en **sautant** « et », donc non adjacente).
- **« Complément d'objet ou circonstanciel »** (`fr-gram-complement-objet-cc`, #757,
  **CM1 seule**) — même geste segment que le groupe nominal, banque
  `complements-banques.ts` (64 phrases), moteur `complements-moteur.ts` (transformations et
  fabriques ; analyse d'une phrase balisée et gardes nommées dans `complements-analyse.ts`,
  verbes admis et exclus dans `complements-verbes.ts`). **Ses compléments d'objet sont des COD
  seulement** (commentaire daté du 28/12/2026 sur l'issue, qui annule l'arbitrage A2 du
  cadrage) : la correction prouve par le déplacement (« Son lapin Léa caresse » ne se dit
  pas d'habitude), et un objet indirect déplacé en tête reste du français correct (« À son
  maître le chien obéit ») : la preuve y serait fausse. Conséquence assumée : en leçon 1,
  un groupe introduit par une préposition est toujours un circonstanciel ; le critère 9
  tient par des circonstanciels sans préposition (« chaque soir ») et des objets de lieu ou
  de moment (« visitent le château »). La garde de `entree` refuse tout verbe à objet
  indirect en leçon 1. Alternative signalée au mainteneur : une « preuve par la
  tournure » (« obéir à quelqu'un »), qui garderait des objets indirects en leçon 1.
- **« COD ou COI »** (`fr-gram-cod-coi`, #757, CM1) — même geste segment, mêmes moteur et
  banques ; la correction passe par la tournure du verbe avec « quelqu'un » ou « quelque
  chose ».
- **« Remplace le complément par un pronom »** (`fr-gram-pronom-objet`, #757, CM1) — **pas un
  `clicMot`** : QCM de quatre phrases (choix empilés), groupe à remplacer en gras ; les trois
  distracteurs portent chacun une erreur typée (`choixPronom` : pronom sujet, genre, nombre,
  position, COD pour COI).

Les trois leçons de compléments sont déclarées dans `complements.ts`
(`COMPLEMENTS_LESSONS`) et **exclues du sprint**. Sur papier, les deux premières font
**souligner** le groupe (`papier: 'souligner'`), la troisième se coche.

**Niveaux** : conjonction, groupe nominal et sujet restent `['cm1']` (câblées après
`fr-gram-clic-verbe` dans `ORDRE_LECONS.francais.cm1`, ordre : déterminant →
conjonction → pronom → **groupe nominal** → **nommer ses mots** (#731,
`fr-gram-gn-nommer`, cf. plus bas) → nom noyau → sujet — le groupe nominal
avant son noyau : l'étayage du nom noyau suppose déjà une frontière de groupe tracée,
que rien n'apprenait avant #716). Les trois leçons de compléments (#757) suivent le sujet :
objet ou circonstanciel → COD ou COI → pronom ;
déterminant, pronom et nom sont `['ce2', 'cm1']` et l'adjectif `['ce2']`. Au CE2
(`ORDRE_LECONS.francais.ce2`), l'ordre est **déterminant → nom → adjectif →
`fr-gram-clic-verbe` → pronom sujet** : le déterminant sert de repère pour trouver le
nom, l'adjectif se définit par rapport au nom, et chercher un sujet pronominal vient
après avoir cherché l'action.

**Cible plurielle au CE2** (décision produit #436) : pour « nom » et « déterminant », la
consigne demande **tous** les noms / **tous** les déterminants et la réponse est
l'**ensemble** de ces mots (2 à 3, non adjacents). On ne peut pas exiger à la fois une
cible unique et une position variée au CE2 : varier la position suppose plusieurs
groupes nominaux, donc plusieurs noms et déterminants. Le runner corrigeait déjà un
ensemble non adjacent (sujet composé, ni…ni).

**Modèle de données** : chaque phrase est autorée (texte + mot(s)-cible) via l'une de
trois fabriques, puis **tokenisée** (mots + ponctuation) — l'ensemble des indices-cibles
est **calculé une fois à la construction** de la banque, jamais recalculé par le
runner :

- **`phrase(texte, verbe)`** — cible **contiguë** (verbe conjugué, 1 ou 2 mots) ;
  garde-fou : le verbe doit apparaître **exactement une fois** dans le texte.
- **`phraseMots(texte, cibles, opts)`** (#437) — cible un **ensemble de mots isolés,
  éventuellement non adjacents** (sujet composé, ni…ni) ; `opts.consigne`/`cibleLabel`
  surchargent, **pour cette phrase**, les valeurs par défaut du type. Garde-fou :
  chaque mot doit apparaître **exactement** autant de fois qu'il est listé dans
  `cibles` (répéter un mot dans `cibles` en cible **toutes** ses occurrences — cas
  « ni », « ni »).
- **`phraseSegment(texte, groupe, opts)`** (#716) — cible un **segment contigu** que
  l'enfant délimitera par ses deux bornes plutôt que de cocher des mots ; pose le
  drapeau `segment: true` sur la `PhraseClicMot` (consommé par le runner pour choisir
  son widget, cf. [Rendu & interactions](ui.md)). Même garde-fou d'unicité que
  `phrase` : le groupe doit apparaître **exactement une fois** dans le texte. Seule
  consommatrice : `grammaire-groupe-nominal.ts` (via sa propre fabrique `gn()`, qui
  ajoute les garde-fous pédagogiques du programme CM1 §5.1, cf. ci-dessus).

**Énoncer une cible de plusieurs mots** : le module **ré-exporte** `enumererFr` de
`core/utils` (« a », « a et b », « a, b et c ») — une seule implémentation dans l'app, pas
une copie locale. En dérivent `libelleCible` (mots nus — lus par la région live, recopiés en
fiche, journalisés pour le parent) et `listeMots` (mots entre guillemets dans les
explications). Le prédicat **`cibleContigue(cibleIndices)`** départage les deux régimes et
sert AUSSI à borner la tolérance de recopie : une cible contiguë comme « a mangé » est UN
groupe (jointure par espace, aucune tolérance de connecteur), une cible dispersée est une
LISTE. Une leçon dont l'explication
énumère déjà la cible pose `explicationNommeCible` sur ses phrases : la région live
n'annonce alors pas la réponse une seconde fois (cf. [Rendu & interactions](ui.md)).

Les banques CE2 (#436) ajoutent leurs **garde-fous de construction** propres, qui lèvent
à l'import plutôt que de laisser passer un item douteux : au moins deux cibles quand la
consigne est au pluriel ; pour le nom, chaque cible **introduite par un déterminant** ou
nom propre **et** réciproquement tout introducteur suivi d'un nom **ciblé** (attrape un
nom oublié dans l'annotation) ; pour le déterminant, indices **dérivés** de la phrase
(aucun oubli possible), partitifs/contractés, `leur` singulier et déterminants non
nommés au CE2 interdits, `ce` jamais suivi d'être/avoir, aucun article collé derrière un
pronom sujet ; pour l'adjectif, un seul mot de la phrase appartient au lexique
d'adjectifs de la banque et aucun mot de même radical (adverbe en `-ment`) ; pour le
pronom, un seul pronom sujet et **aucun** pronom complément ni `il` impersonnel.

**Fabriques d'`ExerciseType`** : `clicVerbeType()` (verbe, CE2+CM1) et la fabrique
**générique** `clicMotType({banque, consigne, consigneEcrite?, cibleLabel?, levels?, ce2?,
modes?, seriePhrasesDistinctes?})` (#437, #436) — paramétrise les leçons sans dupliquer la
mécanique (`levels` par défaut `['cm1']`). **`seriePhrasesDistinctes`** (#757) ajoute un
`generateSession` (`serieSansPhraseRepetee`) : une série (fiche, bilan) ne pose jamais deux
fois la même phrase, quitte à être plus courte. Sert aux banques où une phrase porte
plusieurs cibles. **`modes`** (#716) vaut `MODE_CLIC` par défaut (id `clic`,
partagé par les sept natures au geste historique) ; le groupe nominal et les compléments
du verbe le surchargent par `MODE_SEGMENT` (id `segment`, consigne commune `GESTE_SEGMENT`) — l'id de mode étant la maille de la
couverture e2e (cf. [Tests](tests.md)), un geste neuf servi sous l'id du geste
historique n'aurait réclamé aucune spec. **`ce2`** (`VarianteClicMot` : banque + consigne + `cibleLabel`)
porte la variante CE2 d'une leçon servie aux deux niveaux ; `generate` choisit la variante
en résolvant `opts.level` par **`closestSupported`** (le mécanisme du moteur — repli vers le
bas puis clamp, comme `effectiveLevel`/`labelLecon`), avec **repli sur le plus bas niveau
déclaré** quand aucun niveau n'est transmis. Passer par le moteur plutôt qu'un
`level === 'cm1'` ad hoc est ce qui garantit qu'un niveau non déclaré (CM2) reçoive la
variante vers laquelle le catalogue le replie, et non le contenu d'un niveau que le titre de
la leçon contredirait. Même patron dans `clicVerbeType`. La **même** variante
alimente la **consigne de fiche** (`ExerciseType.consigne` sous sa forme fonction,
`ConsigneFiche` — cf. [Niveaux scolaires](niveaux-scolaires.md)) : sans ça la fiche d'un
niveau affichait la consigne de l'autre (CM1 sous-catégorisée lue par un CE2, et
symétriquement pour le verbe). Les deux posent
`check: () => false` (le runner corrige lui-même) et
`itemClicMot(phrase, consigneDefaut, cibleLabelDefaut?)` fabrique l'`Exercise` en
faisant primer `consigne`/`cibleLabel` de la phrase sur les valeurs par défaut du type.

**`cibleLabel?`** (champ de l'`Exercise` `type: 'clicMot'`, cf. [Logique
pure](core.md)) nomme la cible (« le verbe conjugué », « l'article », « les noms »…) :
alimente les aria-labels de correction du runner et le repli non interactif de
`genLessonItem` (« Recopie ${cibleLabel} : … »). Absent ⇒ repli générique. Sur une cible
**plurielle**, le libellé est au pluriel (le repli doit demander « Recopie les noms »),
donc le widget énonce l'appartenance à la réponse plutôt que d'accorder sa phrase avec
le libellé — cf. [Rendu & interactions](ui.md). Ce repli en **recopie** accepte les mots
attendus séparés par des espaces, des virgules ou « et », et **à la casse près**
(`Item.motsAttendus` + `memeListeDeMots`, #436 — cf. [Logique pure](core.md)) : recopier
« chien gamelle » au lieu de « chien et gamelle », ou « le et sa » là où la phrase ouvrait
sur « Le », n'est pas une erreur de grammaire.

Garde-fous pédagogiques communs aux 8 leçons hors compléments du verbe, qui portent les
leurs dans `complements-analyse.ts` (une seule réponse indiscutable par
phrase — l'**ensemble** des mots quand la cible est plurielle, lexique/longueur du
niveau, interdits d'ambiguïté propres à chaque nature — homographes/homophones exclus,
documentés en tête de chaque section de banque dans le fichier) : arrêtés en 2025 pour
les sept premières, relus par l'agent pédagogue et le rédacteur FR ; le groupe nominal
(#716, 2026) ajoute ses propres garde-fous de construction, documentés en tête de
`grammaire-groupe-nominal.ts` (cf. ci-dessus) et écartés par le rédacteur langue sur un
point : pas de plafond chiffré à la densité lexicale d'une banque (cf. [Conventions
rédactionnelles](conventions-redaction.md)).

#### `francais/grammaire-gn-nommer.ts` (#731, CM1)

catégorie **Grammaire**, **seconde** leçon du groupe nominal : **« Nomme les mots du
groupe »** (`fr-gram-gn-nommer`, **CM1 seule**). #716 fait **délimiter** le groupe ;
celle-ci, le groupe étant donné, fait **nommer** chacun de ses mots — la seconde moitié
de l'attendu du programme CM1 §5.1. Les leçons voisines vont toutes de l'**étiquette
vers le mot** (« clique sur l'adjectif ») : une tâche de **recherche**, réussissable par
élimination. Celle-ci va du **mot vers l'étiquette**, et elle est **exhaustive**.

**Format `appariement`**, pas `clicMot` : l'énoncé porte le groupe (`Relie chaque mot du
groupe « un grand tableau » : est-ce un déterminant, un nom ou un adjectif ?`), la colonne
de gauche ses mots, celle de droite les étiquettes `déterminant` / `nom` / `adjectif`.
**Une paire par mot et aucun `intrus`** — une étiquette en trop à écarter ferait une tâche
de tri, et le nombre d'emplacements soufflerait déjà la taille du groupe. Joué par le
runner partagé `ui/lecon-appariement.ts` (qui journalise l'erreur paire par paire, #391) ;
`exerciseKind: 'appariement'` l'exclut du sprint. **Mode d'id propre `nommer`** (et non
le `relier` des familles de mots) : l'id de mode est la maille de couverture e2e, cf.
[Tests](tests.md).

**La question énumère ses trois réponses**, et c'est un choix : « à ce qu'il est » a été
jugé **flottant** pour cet âge (`redacteur-contenu-francais` — rien n'y dit qu'on parle de
la classe du mot), et « à sa nature », le terme du programme, **prématuré** au CM1 (avis
`pedagogue-primaire` ; l'application ne l'introduit nulle part). La forme retenue est celle
qui tourne déjà dans `classes-mots.ts`.

La manche porte **`colonneDroite: 'etiquettes'`** (#731) : à droite, l'enfant ne touche pas
un mot « qui va avec » mais une **étiquette** qu'il pose sur le mot. Le runner et la
révision en dérivent une **aide contextuelle dédiée** (`appariementEtiquettes`, cf.
[Core](core.md) et [UI](ui.md)) — l'aide d'origine, écrite pour « Familles de mots à
relier », décrivait une colonne de mots qui n'existe pas ici. Le drapeau n'accorde que la
formulation, jamais la correction.

**Les rôles viennent de la donnée**, jamais d'un lexique : la table `ROLES` traduit les
trois patrons du programme en positions (`DN` = Dét+Nom, `DNA` = Dét+Nom+Adj, `DAN` =
Dét+Adj+Nom) et `constituants(groupe)` en dérive l'étiquette de chaque mot. C'est ce qui
a motivé le champ `patron?` de `PhraseClicMot` (cf. plus haut).

**Banque : 78 groupes** = les **48** groupes distincts de `PHRASES_GN` (#716 réutilisée
**en lecture seule** — reprise intégrale, l'enfant doit retrouver ce qu'il vient de
délimiter ; les 49 phrases en visent 48, deux ciblent « les oiseaux ») **+ 30 neufs**.
Répartition servie : **DN 32 / DNA 18 / DAN 28**. Le lot neuf sur-échantillonne
**Dét + Adj + Nom** (18 de ses 30 items), parce que c'est là que l'erreur se produit —
l'enfant qui a retenu « le petit mot, puis le nom » étiquette comme nom le mot qui *suit*
le déterminant. Le seuil « au moins autant de DAN que de DNA » vient du **cadrage** de
#731, pas du `pedagogue-primaire`, qui a dit « sur-échantillonner » sans fixer de rapport
(réserve écrite dans l'issue).

**Garde-fous de construction** (`gnMots`, `gnDepuisPhrase`, `assembler`), qui lèvent à
l'import plutôt qu'en relecture : nombre de mots conforme au patron, déterminant
article/possessif/démonstratif en tête et **jamais élidé**, **aucun second déterminant**
dans le groupe (groupe emboîté — ou, bien plus probable, patron mal déclaré, la faute
que le rôle-par-position rendrait muette), aucun mot répété (le widget indexe par le
texte), et **aucun groupe en double** entre le lot neuf et les reprises. Une phrase sans
`patron` est refusée au lieu d'être devinée.

L'énoncé montre le **groupe seul**, jamais la phrase dont #716 l'avait extrait : l'enfant
n'a aucun mot à étiqueter hors du groupe, et un mot répété dans la phrase rendrait le
groupe montré ambigu. Vocabulaire **proscrit** par l'issue et tenu en test : « nom
noyau » (dans 2 ou 3 mots il n'y a qu'un nom), toute **fonction** (épithète, sujet,
complément — la leçon ne demande que la **nature**) et tout nom de patron montré à
l'enfant (« Dét + Adj + Nom » est un outil d'auteur).

#### `francais/phrases.ts` (#204, CM1 #245)

rubrique **« Les phrases »**, 4 leçons QCM (exclues du sprint), niveaux portés **par
leçon** (`PhraseLessonDef.levels`, branché au catalogue via `d.levels`) :

- **« Quel point à la fin ? »** (`fr-gram-ponctuation`, **CE2** — choisir `.`, `?` ou
  `!` ; variante de présentation `ponctuation` du runner QCM = boutons-symboles glyphe +
  mot, trou final en cadre pointillé, cf. `ui/ponctuation-view.ts`).
- **« Quel type de phrase ? »** (`fr-gram-type-phrase`, **CE2 + CM1** — déclaratif /
  interrogatif / impératif ; l'exclamative est une **forme**, pas un type, B.O. 2025 :
  les **3 types sont inchangés**, la leçon s'ouvre simplement au CM1).
- **« Affirmative ou négative ? »** (`fr-gram-forme`, **CM1**, #245 — QCM 2 options sur
  l'axe **FORME** : `FormePhrase = affirmative | negative`, banque `PHRASES_FORME`,
  libellés `FORME_LABELS`). Identification : les négatives portent un **marqueur
  explicite** (« ne… pas » majoritaire, quelques « ne… plus/jamais/rien »), les
  affirmatives aucun.
- **« Mets à la forme négative »** (`fr-gram-transfo-negative`, **CM1**, #245 — QCM
  3 options de **transformation** affirmative → négative ; banque `PHRASES_TRANSFO`). La
  négative correcte (« ne… pas » seul → **réponse unique**) et les **distracteurs francs
  sont STOCKÉS** (négation mal placée, « pas » orphelin, élision « n' » oubliée), jamais
  une saisie libre ni une négation calculée à la volée. Options empilées
  (`choicesEmpilees`).

**Type et forme sont des axes ORTHOGONAUX, jamais mêlés dans une même question** (avis
pédagogue) : dans ces 4 leçons, l'exclamative reste traitée par le « ! » de F1, jamais
sur l'axe forme (elle a ses propres leçons au CM1, ci-dessous).
Banques relues par l'agent pédagogue : chaque phrase porte un **marqueur explicite**
(de sens pour le type, de négation pour la forme), mélange volontaire point ≠ type
(raisonner sur le sens, pas le symbole), `explication` citant le marqueur **jamais
l'intonation**. Le TTS lit la phrase **sans** la ponctuation finale (la lire avec
l'intonation donnerait la réponse). Ordre pédagogique `francais.cm1` : ces leçons et les
4 suivantes ouvrent la liste, avant la conjugaison (type → interrogative → transformation
interrogative → forme → transformation négative → exclamative → transformation
exclamative).

#### `francais/phrases-interrogative.ts` et `phrases-exclamative.ts` (#759, CM1)

même rubrique **« Les phrases »**, 4 leçons QCM **CM1 seule**, hors sprint, branchées
par `PHRASES_CM1_LESSONS_DEFS` :

- **« Comment la question est-elle posée ? »** (`fr-gram-interrogative` — point seul,
  « est-ce que » ou inversion) et **« Transforme en question »**
  (`fr-gram-transfo-interrogative` — cibles « est-ce que » et inversion seulement). Une
  seule banque, `QUESTIONS_FERMEES` : une déclarative à sujet pronom, son inversion
  **stockée** (le « -t- » ne se déduit pas sans risque) et une variante au sens changé.
- **« Exclamative ou non ? »** (`fr-gram-exclamative`) : la phrase est **stockée avec sa
  ponctuation**, seule source de la réponse, puis affichée, lue et imprimée **sans** elle.
  La banque en découle (mot exclamatif en tête de toute exclamative, ni impératif, ni
  question sans marque). `consigneQcmImprimee` annonce sur le papier que le point est
  caché.
- **« Transforme en exclamative »** (`fr-gram-transfo-exclamative` — « comme », « quel »,
  « que »). La forme en « quel » est stockée.

Les deux transformations proposent une **grille 2 × 2** : (ce qui est demandé / autre
tournure ou autre mot) × (même sens / sens changé), sans aucune forme fautive (règle du
« sens changé » : [Conventions de rédaction](conventions-redaction.md)). Les formes à
règle fixe (« est-ce que », « comme », « que », élision) se **calculent** depuis la
déclarative avec `phrases-outils.ts`.

### Conjugaison

#### `francais/conjugaison.ts` (conjugaison CM1 #239)

tables de 13 verbes (être, avoir,
1er groupe *aimer*, 2e groupe *finir*, aller, faire, venir, voir, dire, pouvoir,
vouloir, prendre, naître) aux 4 temps **présent**, **futur**, **imparfait** et
**passé composé** (les formes du passé composé incluent l'auxiliaire conjugué),
fabrique `conjugationType(verbId, tense)` (un `ExerciseType` à deux modes,
**choisissables depuis la leçon** (#69) : `saisie` **conseillé** — l'enfant écrit
la forme, fiche imprimable — et `qcm` — choix entre plusieurs formes,
**distracteurs dérivés du paradigme** du verbe, toutes de **vraies formes
correctement orthographiées**, jamais une faute affichée) et descripteurs
`CONJ_LESSONS` (une leçon par verbe × temps). **Multi-niveaux** : **tout le corpus**
(13 verbes × 4 temps = 52 leçons) est ouvert **CE2 + CM1** — tag **additif**
`['ce2','cm1']` porté par chaque descripteur (le CE2 n'est jamais retiré). Le passé
simple et le plus-que-parfait (attendus CM2) ne sont **pas** dans le corpus, donc
hors périmètre. `VERB_GROUPE` (groupe de chaque verbe, auxiliaires à part) est exporté
pour les QCM méta ci-dessous.

#### `francais/conjugaison-meta.ts` (#239)

**3 leçons CE2 + CM1** de **reconnaissance** (QCM mono-mode, `levels: ['ce2','cm1']` —
ces notions sont aussi vues au CE2, comme le corpus verbe × temps), regroupées
sous la rubrique **« Reconnaître les verbes »** de la catégorie Conjugaison et
**exclues du sprint** (`excludeFromSprint`, comme les autres QCM à libellés longs).
**« 1er, 2e ou 3e groupe ? »** porte `repere: 'plus-difficile'` (pastille « plus
dur ») et est posée en **fin de programme CE2** (`ordre-pedagogique.ts`) : la notion
de groupe est en retrait au cycle 2 et le 2e groupe (« finir ») y est piégeux ; une
variante CE2 dédiée pourra venir plus tard. Au CM1, « groupe » arrive tôt (après le
présent).
Elles prennent du recul sur le paradigme travaillé verbe par verbe (`CONJ_LESSONS`) :
**« Temps simple ou composé ? »** (`fr-conj-simple-compose`, 2 options empilées, via
l'**indice observable** de l'**auxiliaire** — « avoir »/« être » devant le verbe = composé,
verbe tout seul = simple — plutôt que l'étiquette abstraite ou le nombre de mots),
**« 1er, 2e ou 3e groupe ? »** (`fr-conj-groupe`, 3 vraies étiquettes ; auxiliaires
**exclus** — hors groupes ; `aller` gardé comme **piège enseigné**, -er mais 3e groupe,
explication dédiée) et **« Quel est l'infinitif ? »** (`fr-conj-infinitif`, distracteurs =
**vrais infinitifs** d'autres verbes du corpus). Les banques sont **dérivées de `VERBS`**
(aucune forme écrite en dur ici) ; distracteurs = vraies étiquettes / vraies formes
(invariant du moteur : jamais une faute affichée). Branchées au catalogue via
`CONJ_META_LESSONS` (`core/catalog.ts`).

#### `francais/conjugaison-marques.ts` et `conjugaison-radicaux.ts` (#759, CM1)

5 leçons **CM1 seule**, branchées par `CONJ_CM1_LESSONS_DEFS`. Les formes se **calculent**
par la règle de la leçon, sans passer par les tables de `VERBS`.

- **Les marques du verbe** (`fr-conj-marques-1er-groupe`, `fr-conj-marques-2e-groupe`) :
  QCM hors sprint, rubrique « Reconnaître les verbes » (avec les 3 leçons ci-dessus).
  Présent, imparfait, futur ; chaque item demande soit la **marque de temps**, soit la
  **personne** (forme montrée sans sujet, terminaisons ambiguës écartées). Découpage
  unique, porté par `decoupage` : radical + marque de temps + marque de personne.
- **Le radical qui change** (rubrique du même nom) : `fr-conj-radical-ger-cer` (présent et
  imparfait), `fr-conj-radical-oyer-uyer` et `fr-conj-radical-e-ouvert` (présent). Saisie
  seule, **éligibles au sprint**, `consigneAuBilan`. Environ un tiers des tirages sont des
  **pièges sans changement** (`PART_SANS_CHANGEMENT`), limités aux terminaisons qui
  s'entendent, pour qu'on ne réussisse pas en transformant partout. Corpus sans forme
  touchée par l'orthographe rectifiée (pas de -ayer, pas de futur).

**Rejet écrit (#759)** : les terminaisons et les libellés de temps sont redéclarés dans
ces deux modules face à `etayage-conjugaison.ts`. Ce n'est pas une duplication à réduire :
les critères 21 et 22 de l'issue interdisent de toucher `conjugaison.ts`,
`conjugaison-meta.ts`, `etayage-conjugaison.ts` et `phrases.ts` (empreintes dans
`tests/cm1-759-empreintes.test.ts`), et les découpages diffèrent (ici radical + marque de
temps + marque de personne).

#### `francais/verbs-lookup.ts` + `francais/verbs/` (#261)

bibliothèque de formes
conjuguées tirée du lexique **Grammalecte 7.7** (Dicollecte, **MPL 2.0** ; 8 238 verbes,
28 shards, ~827 Ko), **pré-générée au build** par `tools/verbs/generate-verbs.mjs`
(`npm run verbs:gen`) en **shards JSON** + un **manifeste** de clés-frontières. Au runtime,
`lookupConjugaison(infinitif, temps)` (→ `{ formes, variantes }`) localise le shard par
**dichotomie** puis le charge **paresseusement** via `import.meta.glob('./verbs/verbs-*.json')`
(un seul chunk par requête) ; `lookupConjugatedForms` et `estVerbe` en sont des vues. Sert à
la **détection** d'un verbe et aux **dictées de verbes custom** des listes d'orthographe
(cf. `docs/design-orthographe.md` § Verbes dans les listes). Build-only : le lexique est
téléchargé par `tools/lexique/grammalecte.mjs` (version, adresse et SHA-256 épinglés ;
cache `tools/lexique/.cache/`, ignoré par git ; archive vérifiée avant usage), module
réutilisé par le lexique (#662, ci-dessous). Le générateur (`construireBibliotheque`) est pur et
déterministe ; seules les formes du présent dérivées et shardées partent au client
(notice MPL dans `verbs/ATTRIBUTION.md`). Le chargement (dichotomie, `import()` paresseux,
cache) passe par le mécanisme partagé `francais/shards.ts` (cf. ci-dessous).

#### `francais/lexique-lookup.ts` + `francais/lexique/` (#662)

Le **lexique des formes du français** : **toutes** les formes du lexique Grammalecte 7.7
(MPL 2.0), **noms propres exceptés**, en **orthographe traditionnelle et rectifiée**. Un nom
propre, pour Grammalecte, est une ligne étiquetée `npr`, `prn` (prénom) ou `patr`
(patronyme) : le filtre est **par ligne**, si bien qu'une forme qui a aussi une ligne `nom`
(« Galilée ») reste, par elle, et qu'un homographe en minuscule (« pierre », « rose ») n'est
pas touché. Même
source épinglée que les verbes. **Pré-généré au build** par `tools/lexique/generate-lexique.mjs`
(`npm run lexique:gen`) en shards JSON `lexique-NNN.json` + `manifest.json` + `ATTRIBUTION.md`
(notice MPL). Consommateurs : l'alerte « mot absent du dictionnaire » du formulaire de liste
(#798, cf. `orthographe/dictionnaire.ts` dans [Core](core.md), où le **rejet écrit** de la
tolérance oe ≡ œ, des graphies proches et des suggestions est consigné), le remplissage des
formes ✍️ (#794, `orthographe/formes-proposees.ts`, ibid.) et le gate des banques
(cf. [Tests](tests.md)).

**API** (rien n'est chargé avant la première recherche ; un seul shard par requête) :

- `appartenance(mot)` → `'connu' | 'absent' | 'inconnu'`. **`inconnu` = le lexique n'a pas pu
  être consulté** (hors ligne, chargement en échec ; l'échec n'est pas mis en cache, l'appel
  suivant retente). Ce n'est **jamais** une absence : un appelant n'en conclut rien sur le mot.
  Une saisie vide est `absent`.
- `formesNomAdj(mot)` → `trouve` (`{ ms, fs, mp, fp }`, chaque case un tableau, **forme la plus
  fréquente en tête**, `[]` si vide) | `ambigu` | `aucune` | `inconnu`. Les tables sont
  **regroupées par lemme et catégorie** (`nom`, `adj`, `nom adj`) ; `epi` remplit les deux
  genres, `inv` les deux nombres. Deux tables aux formes identiques n'en font qu'une : une forme
  n'est **`ambigu`** que si ses tables **diffèrent** (« fin » : la fin / fin, fine ; « porte »).
- **Limite : homographes fusionnés en épicène.** Grammalecte range « le livre » et « la livre »
  (ou « rose » nom et adjectif) dans une seule entrée épicène : ce cas n'est **pas détectable**
  et n'est pas signalé `ambigu` (livre, rose). « fin », « porte », « ferme », dont les entrées
  sont distinctes, le sont.
- **Normalisation** (`normaliserForme`) : NFC, apostrophes `’ ‘ ʼ` → `'`, `trim`. Casse et
  ligatures **gardées** (« coeur » ≠ « cœur »). Identique **octet pour octet** à sa jumelle du
  générateur, comme la comparaison de clés (chaînes NFC brutes, jamais `localeCompare`) :
  sinon la dichotomie échoue en silence.
- **`connu` ne veut pas dire « mot ».** Grammalecte contient 29 clés sans aucune lettre
  (« ! », « $ », « ( »…) et 3 885 clés à majuscule initiale qui ne viennent pas d'une ligne de
  nom propre : sigles, symboles, formules (« ZnWO₄ »), et des noms de lieux que Grammalecte
  range parmi les noms communs (« France », « Loire »). Elles sont gardées (critère 1 : toute
  forme, noms propres exceptés). Un appelant qui découpe une saisie en mots doit
  **écarter lui-même les jetons sans lettre**, comme le font le gate des banques et
  `motsAVerifier` (#798).

**Mécanisme partagé** : `tools/lexique/shards.mjs` (build : `comparerCles`, `decouper`,
`ecrireJeu`) et `francais/shards.ts` (runtime : `fichierPour`, `chargeurDeShards`) servent les
deux jeux, lexique et verbes. Un shard est `{ tables, formes }` ; `formes` associe chaque forme
aux indices de ses tables (`[]` pour un verbe, un adverbe, un mot grammatical).

**Poids mesuré** (critère 11) : 468 920 formes, dont 3 166 ambiguës ; 67 701 tableaux
nom/adjectif distincts ; **118 fichiers** de 4 000 formes ; **12,10 Mo bruts** dans le dépôt,
**2,12 Mo gzip** au total, 18 Ko gzip en moyenne, **50,9 Ko gzip** pour le plus gros fichier
(`lexique-000`, qui porte les clés à majuscule).
Génération : ~25 s. Les shards sont **différés** du précache du service worker
(cf. [Build & déploiement](build-et-deploiement.md)).

**Déterminisme : contrôle manuel, rejet assumé du gate automatique (critères 8 et 10).** Les
tests le prouvent sur une fixture à lignes mélangées. Sur la vraie archive, le contrôle est à
la main : relancer `npm run lexique:gen` (ou `npm run verbs:gen`), puis `git status` doit
rester propre (fait le 22/12/2026 : deux générations identiques). La CI n'a pas l'archive
(cache local ignoré par git, téléchargement réseau), donc pas de gate : ne pas le re-remonter.

### Orthographe

#### `francais/accords.ts` (#109, #243)

catégorie **Orthographe**, rubrique « Les
accords » — 2 leçons CE2 de **transformation** (pluriel/féminin) `fr-accords-reguliers`
et `fr-accords-irreguliers` (séparation règle/exception, avis pédagogique) **plus**
une leçon CM1 `fr-accords-cm1` (« Pluriel et féminin — au CM1 », #243, banque plus
exigeante : adjectifs -er/-ère, -f/-ve, -et/-ète sans doublement, -eur/-euse &
-teur/-trice, -al/-aux + noms à pluriel -aux, avec le piège festival/festivals).
`accordType({ banque, listes? })` fabrique un `ExerciseType` **deux modes**
(saisie/QCM, moteur de la conjugaison) à partir d'une **banque** `FormesAccord[]` :
`generate()` tire une transformation (« Mets au pluriel : grand → @ ») dont la
réponse est la **forme stockée** (jamais déduite) ; QCM aux distracteurs = **vraies
formes** (jamais une faute affichée) ; **repli mots longs** = les formes cibles
longues ne sont proposées **qu'en QCM** (chaque mode reste stable en type, contrainte
du routage des runners). Une transformation dont la cible égale la source (« élève » →
« élève ») n'est jamais posée.

**Mots des listes** (#794) : tout mot de la banque du profil qui a des `MotOrtho.formes`
(tapées ou remplies par ✍️). Les deux leçons CE2 les reçoivent, triés **transformation par
transformation** (`estTransfoReguliere`) ; la leçon CM1 garde une banque prédéfinie pure.

- **Régulière** : pluriel = source + « s » ; féminin = source + « e », ou depuis un pluriel
  en « s » le « e » glissé avant (« verts » → « vertes »). Elle va aux **réguliers**, tirée
  comme les natives.
- **Toute autre** va aux **irréguliers**, en **série seulement** (`generateSession`) : au
  plus 40 % des questions (`PART_MAX_PERSO_IRREGULIERS`), hors celles déjà natives. Un
  tirage isolé (`generate()` : révision, sprint, bilan express) n'en met aucune, faute de
  série où tenir le plafond. Sans mot à placer, la série vaut `null` (leçon inchangée).
- **Masculin qui ne marque pas le nombre** (`transfosDesListes`) : finale « s » / « x », ou
  singulier égal au pluriel, la consigne devient « Mets au féminin singulier » ; et si
  singulier et pluriel sont égaux, masculin pluriel → féminin pluriel n'est pas posé.
  Réservé aux mots des listes. **Limite connue** : les banques natives ont le même doublon
  (doux, gros, heureux…), que #794 n'a pas corrigé pour laisser les leçons natives
  inchangées ; à décider par le mainteneur.

#### `francais/participe-passe-etre.ts` (#205)

catégorie **Orthographe**, rubrique
« Les accords » — leçon **« Le participe passé avec être »** (`fr-accords-participe-etre`),
**transformation guidée + QCM 3 options** (« Il est parti. → **Elle** est @ ? »). Module
distinct de `conjugaison.ts` ; **14 verbes exclusivement « être »** (8 d'origine + 6 ajoutés
en #285 : revenir, repartir, retomber, monter, descendre, rentrer ; radical + 4 terminaisons
stockées), 4 patrons d'accord (il→elle, il→ils, elle→elles, il→elles — atteint le féminin
pluriel). Réutilise les **choix riches** `choicesView` (#200) pour **surligner la
terminaison** (`<span class="term">`), sujet en gras via `enonceTexte`, **options empilées**
(nouveau `Exercise.choicesEmpilees` → `.sprint-choices--pile`) et **pas de TTS** (`parle: ''`,
formes homophones). Leçon signalée **« plus dur »** (nouveau `LessonDef.repere`, badge ambre)
et **exclue du sprint** (charge cognitive, notion vue en avance).

**CM1 (#755)** : banque CM1 distincte, `francais/participe-passe-etre-cm1.ts` (50
phrases), branchée par `calibrated`. La phrase est entière et le sujet n'est plus mis en
évidence : il faut le trouver, souvent derrière un complément du nom (« Les filles de la
classe sont @. »). Sujets au genre **lisible** (jamais de pronom, ni de nom épicène sans
indice). Verbes : ceux qui ne prennent jamais « avoir » ; **écartés au CM1** les verbes à
double auxiliaire (monter, descendre, rentrer, entrer, sortir, passer, retourner),
devenir et mourir. Pièges : accord avec le complément du nom, forme amputée de sa dernière
marque, infinitif pour les verbes en -er. Auxiliaire au présent seulement.

#### `francais/accord-groupe-nominal.ts` (#243, CM1)

catégorie **Orthographe**, rubrique « Les accords » — leçon **« Accorder tout le
groupe »** (`fr-accords-groupe-nominal`), **QCM rigoureux** calqué sur le participe
passé : on montre un **groupe nominal** court au singulier (« le petit chat → @ »),
l'enfant choisit le groupe **entièrement accordé** parmi **3 options**. Chaque
distracteur **casse exactement une marque** (déterminant **OU** adjectif **OU** nom)
en laissant un constituant à sa forme de départ — tous les tokens restent de **vraies
formes** (la bonne réponse et les distracteurs sont **dérivés par assemblage** des
formes stockées de chaque constituant, jamais une chaîne mal accordée tapée à la
main). Modèle de données : chaque `GroupeNominal` liste ses `constituants`
(`{ depart, cible, marque }`) dans l'ordre d'affichage (déterminant + nom,
éventuellement + adjectif antéposé **ou** postposé ; 3 max). Accords **réguliers**
seulement (-s / -e ; le/les, la/les, un/des, une/des, **de/des** pour le pluriel
indéfini antéposé) — les irréguliers relèvent de `accords.ts`. UX : **surlignage
`.term`** de la marque sur **chaque** constituant et **uniformément** sur tous les
choix (déterminant entier, suffixe d'adjectif/nom via préfixe commun ; un suffixe
vide reste un span vide, donc ne trahit pas la réponse), **options empilées**, **pas
de TTS** (petit/petits homophones), **explication unique** de la chaîne d'accord.
Leçon **« plus dur »** et **exclue du sprint**.

#### `francais/homophones.ts` (#110)

catégorie **Orthographe**, rubrique « Les
homophones » — une leçon par paire ; 5 paires au CE2 (a/à, et/est, on/ont, son/sont, ou/où).
`homophoneType(paire)` fabrique un `ExerciseType` **QCM mono-mode** : phrase à trou
(`@`), **2 options** = les deux graphies (jamais une forme fautive), et un champ
**`explication`** (critère de substitution) affiché après la réponse par le runner
QCM. Données : 2 listes de phrases par paire (`phrasesA`/`phrasesB` → réponse
implicite, pas de clé erronée possible), ~100 phrases/paire, relues par l'agent
pédagogue (ambiguïté, niveau CE2, « où » de lieu uniquement).

**CM1 (#755)** : les cinq leçons sont ouvertes au CM1 **telles quelles** (même banque, même
libellé, `levels: ['ce2', 'cm1']` au catalogue) : le programme CM1 les remet au travail
sans changer la tâche. Placées en reprise de début d'année, après les accords CM1.

**Paires du CM1 (#828)** : `HOMOPHONE_PAIRS_CM1` (ce/se, leur/leurs, ces/ses) → trois
leçons **CM1 seulement** (`HOMOPHONE_LESSONS_CM1`, `levels: ['cm1']`), même fabrique, même
rubrique, 67 à 71 phrases par paire. Textes (explication, règle, étapes, mots-clés) arrêtés
par `pedagogue-primaire` ; règles de construction des banques en commentaire du fichier
(pas de trou en tête, pas d'élision possible pour ce/se, pas de distributif pour leur/leurs,
noms pluriels et possession imposée par le sens pour ces/ses). La substitution « mot à mot,
même classe » est assouplie pour « se » (le sujet change aussi) et pour ces/ses (« les
siens » remplace le groupe). Placées après « Remplace le complément par un pronom ». Forme des
banques tenue par `tests/cm1-828-homophones.test.ts`, CE2 inchangé par empreinte.

#### `francais/mbp.ts` (#111)

catégorie **Orthographe**, rubrique « Les règles » —
leçon unique **« m devant m, b, p »** (`fr-mbp`). Exercice « m ou n ? » : mot à
trou (`@`), QCM **2 options** (m/n), feedback `explication` selon le type. Banque
combinée : mots réguliers curatés + **mots de `ORTHO_PREDEF` (#106)** contenant
mm/mb/mp (le m de la règle blanchi, **majuscules/noms propres et adverbes en
-mment exclus**) + contre-exemples en « n » + **exceptions** (bonbon, bonbonne,
néanmoins). **`tiragePondere`** (pur, `r` injectable) sur-pondère les exceptions
(poids 3 → ~10-12 % des tirages, calibré avec le pédagogue).

#### `francais/lettre-g.ts` (#799)

catégorie **Orthographe**, rubrique « Les règles » — leçon unique **« La lettre g : g, gu ou
ge »** (`fr-lettre-g`, CE2 et CM1). Mot à trou (`@`), QCM **3 choix à ordre fixe** (g / gu /
ge, positions stables). Banque **curatée** taguée par classe (`bankByLevel`) : mots courants
communs, et au **CM1 seulement** des formes conjuguées de verbes en -ger / -guer (présent,
imparfait ; « nous conjuguons » garde son u). Le **son** (`dur` = « gare », `doux` =
« girafe ») est **dérivé** de la réponse, la réponse reste **stockée** ; `tirerMotLettreG`
tire **d'abord un son** (50/50 par construction), puis un mot. Écartés : mots où un autre
choix est aussi correct (langue/lange…), tréma, mots rares, et les mots repères « gare » /
« girafe » (réservés aux explications). **Étayage par classe** (`etayage: [CE2, CM1]`),
lu tel quel par la synthèse vocale : les écritures y sont nommées, jamais citées seules
(cf. [Conventions](conventions-redaction.md)). Consigne unique et non révélatrice
(`parle` = `consigne`) ; le **mot complet** passe par `ecoute` (voir [Rendu](ui.md),
« Écouter le mot à compléter »). Câblée dans `core/catalog.ts`, placée dans
`data/ordre-pedagogique.ts`.

#### `francais/orthographe.ts` — listes & dictées prédéfinies

La catégorie **Orthographe** ne se limite pas aux leçons « moteur » ci-dessus :
`ORTHO_PREDEF` définit des **leçons de dictée prédéfinies** (`LeconOrthoPredef` :
`id` `fr-ortho-*`, `label`, `niveau`, `mots`, `texte?`) — mots invariables, nombres en lettres,
mots irréguliers, thèmes — proposées **en complément des listes du parent**. Depuis #719 (lot C),
chacune des **45** livre aussi **un texte de dictée** (`texte`), lu par « Lire le texte de la dictée » et
pris pour base par le prompt. Le gate `tests/dictee-textes-predefinis-gate.test.ts` lit
`ORTHO_PREDEF` (une leçon ajoutée est couverte d'office) et exige, par leçon : un texte non vide
et déjà normalisé, **chaque mot de la liste présent** (mêmes règles de comparaison que
l'enregistrement d'une liste), les **bornes de la classe** de la leçon (`BORNES_DICTEE[niveau]` :
phrase la plus longue, 2 mots-cibles par phrase au plus, plancher de phrases et de mots, pas de
plafond de longueur totale), apostrophe droite, **graphie de 1990** (« boite », pas « boîte »,
sauf mot de la liste et exceptions de la réforme), **pas de point-virgule**, et **au plus deux
phrases de suite sans mot de la liste**. La qualité du texte (sens, registre) reste une relecture
(cf. [Conventions de rédaction](conventions-redaction.md) § « Un texte de dictée se comprend à
l'oreille »). Les mots
homophones portent une **phrase d'exemple** (`commeDans`) pour lever l'ambiguïté en
dictée. Ces listes ne passent **pas** par le pipeline `LessonDef`/`genLessonItem` : elles
sont jouées par le **moteur d'orthographe dédié** (`core/orthographe/`, runners
`ui/ortho-*`), via la catégorie dynamique `ORTHO_CATEGORY_ID` et l'écran sur-mesure
`renderOrthoCategorie`. Détail du moteur : `docs/design-orthographe.md`. N'étant pas des
`LessonDef`, ni les listes prédéfinies ni celles du parent ne bénéficient nativement du
suivi de maîtrise/épinglage du catalogue : depuis #424, ils sont recréés à part pour
l'orthographe — cf. [Espace encadrant § Dictées : listes et banque de mots](espace-encadrant.md).

### Vocabulaire

#### `francais/familles.ts` (#113, #244)

catégorie **Vocabulaire**, leçon CE2 **« Familles,
préfixes et suffixes »** (`fr-vocab-familles`). QCM de reconnaissance 3 options, trois
types équilibrés : familles de mots (bonne réponse + **faux-ami** plausible d'une autre
famille + intrus), préfixes (re-, dé-, in-/im-, pré-, sur-, sous-) et suffixes
(-eur/-euse, -tion/-sion, -ment, -able/-ible, -ette) où l'on décode le sens. Un builder
unifie les 3 banques en items `{ question, reponse, distracteurs, explication }`.
Relue par l'agent pédagogue (faux-amis vérifiés au CNRTL : retrait de laitue←lait,
pommade←pomme… qui étaient en réalité de la même famille).
Le moteur **`famillesType(items)`** reçoit un **pool d'items** (#244) ; la leçon CE2 lui
passe le pool combiné `ITEMS_FAMILLES` (familles + préfixes + suffixes). Deux leçons **CM1**
(`levels: ['cm1']`) séparent les axes : **« Familles de mots (CM1) »** (`fr-vocab-familles-cm1`,
pool `ITEMS_FAMILLES_CM1` = familles à dérivation moins transparente) et **« Préfixes et
suffixes (CM1) »** (`fr-vocab-affixes-cm1`, pool `ITEMS_AFFIXES_CM1` = préfixes savants
anti-/trans-/bi-/tri-/inter-/télé- + suffixes nominaux -age, -eur *qualité*, -iste, -ier/-er,
-itude). Les sous-pools CE2 `ITEMS_FAMILLES_SEULES` / `ITEMS_AFFIXES` sont aussi exposés.
Banques CM1 **additives** (CE2 gelé) ; aucune réponse/cible CM1 ne duplique exactement un
item CE2 du même type (vérifié en test).

**Appariement (#392)** — s'ajoute une seconde leçon CE2 sur une banque **partagée**
avec la leçon QCM ci-dessus (base ↔ dérivé), format d'interaction différent :
**« Familles de mots à relier »** (`fr-vocab-familles-relier`), placée dans l'ordre
pédagogique juste après `fr-vocab-familles` (interleaving : varier le format de rappel
renforce la rétention). Le moteur **`appariementType(source)`** produit un `Exercise`
`appariement` {question, paires: {gauche, droite}[], intrus?} : chaque manche tire
4 paires (mot de base ↔ dérivé) **distinctes** entre elles, plus jusqu'à 2 décoys
(les **faux-amis** des familles tirées, ex. « dentelle » pour « dent/dentiste ») en
mots « intrus » côté droite, sans correspondance — neutralise la réussite par
élimination sur la dernière paire. Joué par le runner dédié `ui/lecon-appariement.ts`
(colonnes mélangées indépendamment, lignes de liaison) ; `exerciseKind: 'appariement'`
l'exclut du sprint. N'affecte pas `fr-vocab-familles`, qui reste la leçon QCM
existante.

**Une seule banque de familles, équilibre par la taille (#453)** — `FAMILLES` (exportée,
**54** entrées) = `[...FAMILLES_ORIGINE (30, privée), ...FAMILLES_COMPLEMENT (24, privée)]`,
découpage purement **historique** (le complément vient du correctif anti-répétition #452).
Les **54** alimentent la leçon à relier **et** le pool QCM combiné `ITEMS_FAMILLES` (via
`ITEMS_FAMILLES_SEULES`) : plus aucun sous-ensemble n'est réservé à une leçon. L'équilibre
~⅓ familles / ⅓ préfixes / ⅓ suffixes est désormais tenu par la **taille des banques** :
**54** familles, **55** préfixes, **54** suffixes, soit un pool de **163** items réparti
33 % / 34 % / 33 %. Les banques d'affixes ont été agrandies pour cela **sans introduire de
nouvel affixe** (le programme ne nomme « préfixe / suffixe » comme notion qu'en CM1) : on
multiplie les mots-exemples sur les **11 familles d'affixes déjà en place**, avec une
croissance volontairement **inégale** (re-, dé-, in-, -eur, -tion, -ment sont très
productives ; pré-, sur-, sous-, -ette sont proches de leur plafond CE2).

**Anti-répétition inter-manches** — `appariementType` implémente
**`generateSession(count, opts)`** (cf. [Logique pure](core.md), `ExerciseType`) via la
fonction pure **`tirerSessionAppariement(source, nbManches)`** : tirage **sans remise**
sur la banque, garantissant qu'une même famille n'apparaît dans plusieurs manches de la
session que si la banque compte moins de `nbManches × 4` familles (dégradation propre :
la file est rechargée et remélangée une fois épuisée, jamais de plantage). Le runner
`ui/lecon-appariement.ts` (`genManches`) emprunte `generateSession` en priorité ; le
repli historique (dédup de `generate()` appelé en boucle) ne joue plus que pour un type
`appariement` qui n'implémenterait pas `generateSession`.

#### `francais/sens-figure.ts` (#112)

catégorie **Vocabulaire**, leçon **« Sens
propre / sens figuré »** (`fr-vocab-sens`). QCM 3 options : courte phrase +
« Ici, « X » veut dire : ? ». Données **par mot** (chaque verbe porte ses 3 options
fixes propre/figuré/distracteur ; seules les phrases et le `sens` varient → les
deux sens sont toujours proposés, pas de clé erronée), équilibre propre/figuré.
Feedback `explication` rappelant le sens employé. Relue par l'agent pédagogue.
**Exclue du sprint** (correctif #254) : jugement de sens plutôt qu'automatisme
chronométrable, alignée sur la même politique que les contraires (#203) et
l'homonymie (ci-dessous) — elle n'y figurait auparavant que par oubli.

#### `francais/synonymes-contraires.ts` (#203, #244)

catégorie **Vocabulaire**, rubrique
**« Synonymes et contraires »**. Au CE2, deux leçons dans l'ordre pédagogique **« Les
contraires »** (`fr-vocab-contraires`, antonymes) puis **« Les mots de sens
proche »** (`fr-vocab-sens-proche`, synonymes). QCM 3 options ; le **mot-cible est
en gras** (`**…**` rendu par `enonceTexte`) dans une phrase courte ; distracteurs
**francs** (aucun quasi-synonyme, aucun mot déjà dans la phrase). Le moteur
**`sensType(items)`** reçoit un **pool d'items** ; deux pools CM1 (`ITEMS_CONTRAIRES_CM1`,
`ITEMS_SENS_PROCHE_CM1`) alimentent deux leçons **CM1** (`levels: ['cm1']`) :
**« Les contraires (CM1) »** (`fr-vocab-contraires-cm1`) et **« Les mots de sens proche
(CM1) »** (`fr-vocab-sens-proche-cm1`), lexique un cran au-dessus (généreux/avare,
périlleux, persuasif…), banques **additives** (CE2 gelé) sans doublon de réponse CE2↔CM1
du même type. Le runner QCM affiche une **consigne renforcée** + **picto** (`↔` / `=`) et
greffe un bouton TTS sur le mot-cible et chaque option (champs **`consigne`/`picto`/`ttsItems`**
de la variante `qcm`, `ui/consigne-tts.ts → bindItemTts`). La lecture vocale **nomme** le
mot-cible (le gras est muet à l'oral). **Exclues du sprint** (`excludeFromSprint`).
Banques relues par les agents pédagogue (justesse, distracteurs francs) et langue
(accords, registre).

#### `francais/vocabulaire.ts` (#108)

catégorie **Vocabulaire**, leçons
**« Ordre alphabétique »** (`fr-vocab-alpha-initiale` tri par 1re lettre,
`fr-vocab-alpha-deuxieme` tri par 2e lettre à initiale commune). `ordreType`
fabrique un `ExerciseType` **mono-mode** dont `generate()` produit un `Exercise`
**`tuilesOrdre`** `{question, tuiles (suite mélangée), ordre (suite triée), nature?}` — la
bonne suite est **calculée** par `trierAlpha` (`localeCompare` fr), jamais figée.
Joué par un runner d'écran dédié `ui/lecon-ordre.ts` ; **exclu du sprint**
(`isOrderingLesson`, comme la posée), avec un **repli texte** en bilan/fiche
(genLessonItem : « écris les mots dans l'ordre ») — **en révision**, le vrai widget de
rangement (`tuile-interaction.ts`, `kind: 'ordre'`) est monté, comme le tri ci-dessous.
`nature` (#448) dit **ce qu'on range** — `'mots'` (défaut, ce cas) ou `'nombres'`
(numération CE2 « je range », cf. `maths/ranger-entiers.ts`) : elle n'accorde que la
**formulation** partagée (consigne du widget, aide contextuelle `ordre` vs
`ordreNombres`, aria-labels, séparateur du repli texte), jamais l'interaction ni la
correction.

#### `francais/champs-lexicaux.ts` (#114)

catégorie **Vocabulaire**, rubrique
**« Champs lexicaux »**, deux leçons. Banque `CHAMPS` de mots **précis/rares**
(météo, corps, cuisine, forêt, mer, école, ville, émotions, montagne, jardin),
mots sans article + définition « enfant », relue par l'agent pédagogue. **« Le
mot juste »** (`fr-vocab-champs-mots`) : QCM 4 options alternant **définition →
mot** (distracteurs du même champ) et **intrus** (3 mots d'un champ + 1 d'un
autre). **« Ranger par thème »** (`fr-vocab-champs-tri`) : `Exercise`
**`tuilesTri`** `{question, categories: [t1, t2], mots: [{mot, cat}]}` — l'enfant
trie des tuiles fournies dans 2 thèmes (runner `ui/lecon-tri.ts`), **exclu du
sprint** (`isTriLesson`), repli texte en bilan/fiche (une tuile → son thème). Un
mot pouvant relever de plusieurs champs (relief, plante sauvage…) est marqué
`ambigu` : **conservé dans la banque** et dans « définition → mot », mais **exclu
de l'intrus et du tri** (qui croisent deux champs) via `motsNets` — on ne retire
jamais un mot de la banque, on le flague pour le format concerné.

#### `francais/homonymie.ts` (#254)

catégorie **Vocabulaire**, leçon CM1 **« Les homonymes »**
(`fr-vocab-homonymes-cm1`), **premier usage côté français** du combinateur
**`bankByLevel`** (jusque-là réservé aux maths, cf. `divisibilite.ts` /
`ordre-grandeur.ts` — [Niveaux scolaires](niveaux-scolaires.md)) : chaque
homographe de `MOTS_HOMOGRAPHES` porte `levels: ['cm1']`, le catalogue en dérive
`LessonDef.levels`. QCM : courte phrase + « Ici, « X » veut dire : ? », le nombre
d'options = le nombre de **sens réels** du mot (2 ou 3) — **contrainte dure**,
contrairement à `sens-figure.ts` : jamais un sens inventé en distracteur, toutes
les options sont de vraies définitions du mot. Périmètre **homographes
uniquement** (même graphie, plusieurs sens : glace, carte, pièce…) ; les
homophones à graphie différente (ver/verre/vert) sont différés hors #254
(candidat CM2, format audio/dictée plutôt que QCM texte). TTS : la phrase est lue
(prononciation identique quel que soit le sens, à l'inverse de `homophones.ts`).
**Exclue du sprint** (`excludeFromSprint`, comme les contraires #203 et
sens-figure.ts) : jugement de sens, pas un automatisme à chronométrer. Placée en
fin de fil vocabulaire CM1 dans l'ordre pédagogique (après
`fr-vocab-affixes-cm1`).

#### `francais/polysemie.ts` (#755, CM1)

catégorie **Vocabulaire**, leçon CM1 **« Les mots à plusieurs sens »**
(`fr-vocab-polysemie`, programme l.155-156). Jumelle des homonymes : une phrase citée
« … », le mot en **gras**, et toutes ses définitions courtes (dix mots au plus, toutes de
vrais sens). 22 mots, 50 sens, 100 phrases. Le mot n'apparaît qu'une fois dans sa phrase ;
une définition ne reprend aucun mot plein de la phrase qui pointerait vers un autre sens.
La consigne demande le **sens**, jamais l'emploi (qu'un QCM ne corrige pas). `parle` lit
la phrase à plat (sans `**`) puis nomme le mot. `generateSession` tire des mots différents
et en fait revenir un sur quatre dans une seconde phrase (davantage quand la série dépasse
les 22 mots : elle tient sa longueur jusqu'à 44 items, au-delà des 40 d'un envoi), jamais
juste après la première, par un ordre **construit** (insertion hors des voisins de la
jumelle) plutôt que cherché par mélanges ;
les deux phrases sont tirées parmi toutes celles du mot, sens compris, car imposer deux
sens différents ferait trouver la seconde réponse par élimination (un mot à deux sens n'en
laisse qu'un). **Exclue du sprint** (jugement de
sens, comme les homonymes). Placée juste **avant** les homonymes dans l'ordre CM1.

**Écarté (#755)** : les mots de `fr-vocab-homonymes-cm1` (glace, carte, pièce, note,
souris, feuille, bureau, règle…) ne sont pas repris, pour que les deux leçons CM1 ne se
répondent pas item pour item ; « feuille », cité par l'issue, en sort donc. Si l'on veut le
récupérer, c'est la leçon des homonymes qu'il faut alléger de ses mots polysémiques.

## Maths

> Les leçons de **calcul mental** historiques (`LESSONS`/`bilanQ`) ne vivent pas dans
> `src/data/` mais dans `core/lessons.ts` (cf. [Logique pure](core.md)) ; elles sont
> décrites dans la section « Calcul mental » ci-dessous.

### Numération

#### `maths/numeration.ts` (#98, grands nombres CM1 #240)

3 leçons « situer un nombre » (catégorie
`math-numeration`) — `num-comparer` (placer `<`, `=`, `>`), `num-encadrer-intercaler`
(dizaine/centaine juste avant/après, intercaler par intervalle à écarts variés),
`num-situer-10000` (« Je compare, j'encadre, j'intercale jusqu'à 10 000 » — libellé qui
nomme les **trois** verbes du programme, #446 ; l'ancien « Je compare et j'encadre… »
n'en annonçait que deux) : les trois gestes de la
relation d'ordre — comparer / encadrer au millier / **intercaler** — à parts égales sur la
plage 4 chiffres. **Deux modes** par
leçon (#69) : `saisie` (conseillé, compatible fiche/bilan : on tape le signe ou le
nombre) et `tuiles` (on déplace la bonne tuile parmi des distracteurs). Le mode
tuiles produit un `Exercise` de type **`tuilesNombre`** (`{question, answer, tuiles}`)
rendu par un runner d'écran dédié `ui/lecon-tuiles.ts`. Calibrage CE2 : nombres à
3 chiffres (4 réservés à la leçon « 10 000 »), `=` minoritaire, ~30 % de longueurs
différentes (cas charnière), distracteurs typés sur les erreurs classiques.
**Multi-niveaux** : les **3 leçons** sont `calibrated` et **surfacées en CM1** (plafond
= **le million**, 7 chiffres, max 9 999 999 ; le milliard est réservé au CM2). Les
plages **CE2 sont gelées** (invariant) ; la génération CM1 mêle 5/6/7 chiffres, pondérée
vers les cas formateurs (zéros intercalaires, charnières de classe). `RANG_MOT` est
étendu (dizaine/centaine **de mille**, **million**) et l'encadrement choisit le rang
selon la taille du nombre. **Intercalation** : check **par intervalle** OUVERT (toute
valeur strictement entre les bornes, via le champ `Exercise.intervalle` propagé jusqu'à
l'`Item`/`checkItemAnswer`) — au CM1 entre deux multiples ronds consécutifs (#240), au CE2
(#446) avec des **écarts variés** (~18 % serré 2-4, ~50 % moyen 6-30, ~32 % large 100 à 900
plafonné par la plage), tirés par les **deux** leçons qui couvrent une plage (999 et 9 999).
Une moitié environ du palier moyen est un cas **« charnière »** (`borneAvantCharniere`) : les
bornes encadrent une **centaine** (396 → 405) ou, sur la plage 4 chiffres, un **millier**
(3 987 → 4 002) — sans quoi « borne basse + 1 » suffit toujours et l'ordre de grandeur n'est
jamais interrogé. L'indicateur `Fact.plusieurs` (`intervalleAPlusieursReponses` : au moins
trois entiers dans la bande, écart ≥ 4) déclenche le suffixe « (plusieurs réponses
possibles) » **en SAISIE seulement** (recomposé par `generate()`). En **TUILES**, une seule
tuile est valide → pas de suffixe avant de répondre, mais la correction **ajoute** « D'autres
nombres auraient aussi convenu. » (même seuil de pluriel) : l'enfant qui ne joue qu'en tuiles
ne rencontrerait sinon la pluralité des réponses dans aucun mode. `answer` reste un
**exemple** valide (révélation, mode tuiles) : les **six** chemins de correction le disent de
la même façon — sprint, révision (servie en saisie depuis #770 ; son rendu tuiles garde le
même verdict), leçon en tuiles annoncent « **une**
réponse possible », la fiche révèle la **bande** au lieu de l'exemple (`data-attendue`), le
corrigé **imprimé** ajoute la règle à l'exemple (« 457 ou tout nombre entre 450 et 465 ») et le
journal encadrant enregistre la bande (`attendueItem`/`attendueIntervalle`/
`corrigeIntercalation`, cf. [Logique pure](core.md)), jamais un nombre isolé.
**Saisie** : on ne fait jamais taper > 6 chiffres
(comparaison = signe, encadrement/intercalation = nombres ronds), et le `check` tolère
les espaces de groupement (`nettoyerSaisieNombre`). Le signe de comparaison se pose via
un **pavé de 3 boutons** dédié (`.ans-signe`, sans clavier virtuel) plutôt qu'à la frappe
libre — #380, `core/signes.ts` ; même mécanisme, transverse, pour `num-dec-comparer`
(ci-dessous). Tous les grands nombres affichés sont
groupés via `core/nombres.ts` (`formatNombre`, classe `.bignum`) ; le champ de réponse
« grand nombre » (`.ans-grand` en fiche, `.saisie-groupee` en révision et bilan guidé ; règle
`saisieGroupee`, réponse numérique ≥ 10 000) **regroupe aussi sa saisie à la frappe** (écho
U+202F, `ui/grand-nombre-echo.ts`, #327).

#### `maths/ranger-entiers.ts` (#448, CE2 ; CM1 #753) — « Je range les nombres »

1 leçon `num-ranger` (catégorie `math-numeration`, **CE2 + CM1** depuis #753) : **ordonner** une
série d'entiers, 3ᵉ pilier du paragraphe programme « comparer / encadrer / intercaler /
**ordonner** » (les deux premiers étant `numeration.ts`, #98). L'enfant ne choisit pas
une suite bien rangée, il la **construit** : `generate()` produit un `Exercise`
**`tuilesOrdre`** (`nature: 'nombres'`) joué par le runner **déjà existant**
`ui/lecon-ordre.ts` (celui de l'ordre alphabétique #108) — 4 ou 5 tuiles-nombres à poser
dans des cases numérotées. Aucun nouveau runner, aucun changement pour le QCM des
décimaux CM1 (`num-dec-ranger`, ci-dessous, laissé tel quel). Mono-mode ; le **sens**
(croissant / décroissant) est tiré **par question** et porté par la consigne — ce n'est
pas un mode (#69 : un mode change le moyen de répondre, pas le fait généré).

Calibrage CE2 (programme : nombres jusqu'à 10 000) — pondération unique dans
`tireSerie` : 30 % **même tête** (chiffres de tête communs, deux nombres dans la même
dizaine → comparaison rang par rang ; moitié en base 3 chiffres, moitié en base 4),
15 % **chiffres permutés** (476 / 746 / 674 — le profil qui exerce le plus finement la
valeur positionnelle), 20 % + 20 % **cas charnière** franchissant **99/100** et
**999/1000**, 15 % **longueurs mêlées** (profil LISIBLE : il installe « plus de chiffres
= plus grand » et **garantit des réussites franches** dans une séance de 6 questions).
**La taille de série est COUPLÉE au profil**, jamais tirée à part :
les profils piège (même tête en base 4 chiffres, chiffres permutés, charnières) sont
plafonnés à **4 tuiles**, les deux profils lisibles (longueurs mêlées, même tête en base
3 chiffres) sont les seuls à pouvoir aller à **5** — la charge d'un rangement est le
produit « nombre d'éléments × complexité d'une comparaison » (6 à 10 comparaisons par
question), et ce cumul ne doit pas être maximal des deux côtés à la fois. C'est ce
couplage qui traite la CHARGE ; la pondération ne règle donc que la FRÉQUENCE, d'où
15/15 entre profil lisible et chiffres permutés (arbitrage `pedagogue-primaire`) et non
20/10. Mesuré sur 12 000 tirages (2 000 séances de 6) : **85 %** de séries à 4 tuiles
(15 % à 5), franchissement de 99/100 dans **20,7 %** des tirages et de 999/1000 dans
**19,6 %**, **86,5 %** de séries où le chiffre de tête ne suffit pas ; par séance de 6,
une charnière dans **95,5 %** des cas, un profil lisible dans **87,5 %**, des chiffres
permutés dans **62,5 %**. **Plafond effectif 9 999** :
10 000 est écarté car c'est le seul nombre de la plage que `formatNombre` **groupe**
(espace fine insécable), ce qui rendrait la saisie du **repli texte** ambiguë (cas traité
pour le CM1, ci-dessous). La bonne
suite est **calculée** par tri numérique, jamais figée ; les tuiles sont mélangées avec
la garantie « jamais déjà rangées » (`melangerDifferemment`, `core/utils.ts`, partagé
avec #108). **Exclue du sprint** (`isOrderingLesson`) ; **repli texte** en bilan/fiche
(nombres listés puis suite à écrire, séparateur **`;`** — en français la virgule est le
séparateur décimal — et toutes les formes de séparateur acceptées à la correction,
`SEPARATEURS_SUITE`, pour que le bilan et `ExerciseType.check` disent la même chose) ;
**en révision**, le vrai widget est rejoué. Placée dans `ordre-pedagogique.ts` après
`num-decompose-10000` : c'est la décomposition d'un nombre à 4 chiffres qui explique
*pourquoi* « plus de chiffres = plus grand », le cœur des cas charnière.

**Calibrage CM1 (#753)** : `calibrated({ ce2: tireSerie, cm1: tireSerieCM1 }, rangerType)`,
mêmes cinq profils sur des nombres jusqu'à **999 999** (même tête à 5-6 chiffres, chiffres
permutés à 5-6 chiffres, charnières **9 999/10 000** et **99 999/100 000**, longueurs mêlées
de 4 à 6 chiffres ; pondération 30/15/20/20/15). **Repli texte** : dès qu'un nombre de la
suite est groupé, l'item porte `nombresAttendus` (`core/items.ts`)
et `checkItemAnswer` lit la saisie avec **`memeSuiteDeNombres`** (`core/nombres.ts`) :
un nombre se lit avec ou sans espace des milliers, un `;` ou une virgule sépare deux
nombres, un zéro de tête est refusé, y compris écrit en classes (« 0 617 741 »).
`ExerciseType.check` lit par la même fonction. Au CE2
(aucun nombre groupé), réponse et correction sont inchangées. Ordre CM1 : après
`num-situer-10000`, avant `num-droite-entiers`. **Étayage** : une seule entrée pour les
deux niveaux, comme `num-comparer`. Ses exemples à 2 ou 3 chiffres (62 et 340, 238 et 283)
restent au CM1 : la méthode ne dépend pas de la taille des nombres. Rejet écrit d'une
remontée de relecture (#753), à ne pas re-proposer sans argument nouveau.

#### `maths/position.ts` (#94, grands nombres CM1 #240)

5 leçons de numération positionnelle de la même
catégorie — `num-valeur-position` (« chiffre des X » vs « combien de X en tout »),
`num-decompose-100/1000/10000` (décomposition « en rangs », sens décomposer troué
dominant + composer) et **`num-decompose-multiplicative`** (nouvelle leçon **CM1-only**,
#240). Mono-mode saisie, réponse numérique unique (pas de multi-champs : le `@` reste
unique par item). Calibrage CE2 : « en tout » jamais sur les unités, forme additive
écartée (ambiguïté 6 vs 60), zéro intercalaire inclus, accords singulier/pluriel soignés.
**Multi-niveaux** : `num-valeur-position` et `num-decompose-10000` sont `calibrated`.
Au CM1, la valeur de position va jusqu'au rang du **million** ; la décomposition « en
rangs » s'arrête à **999 999** (six chiffres, borne du programme de CM1 ; #777, critère 26),
sans jamais tirer le rang des millions. La **décomposition multiplicative** (forme
« chiffre × valeur de rang » : `4 × 1000000 + 5 × 100000 + …`, sens décomposer troué
dominant → réponse = 1 chiffre) est une leçon distincte de la décompo « en rangs » CE2 ;
son `levels: ['cm1']` est porté par le descripteur (le catalogue prend
`exerciseType.levels ?? d.levels ?? ['ce2']`). Elle tire **4 à 6 chiffres** (40/35/25 %).
Les trois leçons de décomposition portent le drapeau de présentation **`decomposition`**
(bloc `.decompo` terme par terme, cf. [Core](core.md)). Convention conservée : « 1000 »
s'écrit sans espace.

#### `maths/decimaux.ts` (#246, CM1) — rubrique « Nombres décimaux »

5 leçons **CM1 only** (`levels: ['cm1']` — le CE2 n'est pas retouché, il ne connaît
le décimal que via la monnaie, `maths/monnaie.ts`) : premier contact avec le nombre
décimal général, dans l'ordre position → rôle du zéro → comparer → encadrer →
ranger (capstone de la numération CM1 dans `ordre-pedagogique.ts`, placé après la
géométrie CM1). **Borne dure** (programme 2025, « au plus deux chiffres après la
virgule ») : un décimal est représenté en interne par sa valeur en **centièmes**
(entier) + le nombre de décimales affichées (1 ou 2) — la génération ne peut donc
jamais produire de millième (réservé au CM2).

- **« Le chiffre des dixièmes et des centièmes »** (`num-dec-position`) — saisie
  mono-mode, réponse = un chiffre (0-9), cible le **rôle du zéro** (« Dans 3,04, le
  chiffre des dixièmes ? » → 0).
- **« Le même nombre ? »** (`num-dec-egales`) — QCM oui/non : deux écritures
  désignent-elles la même valeur (zéro **final**, « 3,4 »/« 3,40 ») ou des valeurs
  différentes (zéro **médian** trompeur, « 3,4 »/« 3,04 ») ?
- **« Je compare les nombres décimaux »** (`num-dec-comparer`) et **« J'encadre
  entre deux entiers »** (`num-dec-encadrer`) — deux modes **saisie/tuiles**, calqués
  sur `numeration.ts` (#98) : le mode tuiles produit un `Exercise` `tuilesNombre`,
  rendu par le même runner `ui/lecon-tuiles.ts`. Distracteurs pédagogiques stockés
  (parties entières inversées portant les plus grandes décimales, décimales de
  longueurs différentes, borne avant/après confondue).
- **« Je range les nombres décimaux »** (`num-dec-ranger`) — QCM à 3 nombres,
  **pas de glisser-déposer** : réutilise le runner QCM plutôt qu'une interaction
  motrice nouvelle ; distracteurs = l'ordre « naïf » (décimales lues comme un
  entier) et l'ordre inverse du bon.

Aucune leçon de #246 ne fait **taper** un décimal (réponse = signe / chiffre /
entier) : la correction réutilise `checkNumerique`/`checkNumeriqueOuTexte` (#346,
cf. [Logique pure](core.md)) sans toucher `core/exercise.ts`. (Ce n'est plus vrai de
tout le multi-niveaux CM1 : les conversions `maths/mesures.ts` font taper une
réponse décimale, « 4,56 » — #248, cf. plus bas.) La lecture TTS d'un décimal épelle
sa partie décimale **chiffre à chiffre** (`epelerDecimales`, `core/tts-text.ts`)
pour ne pas « avaler » le zéro médian (« 3,04 » → « trois virgule zéro quatre ») ;
les montants en euros (`monnaie.ts`) restent lus nativement, exclus par ce même
moteur. Branché au catalogue via `DECIMAUX_LESSONS_DEFS` (`core/catalog.ts`).

#### `maths/chiffres-romains.ts` (#717, CM1) — lire et écrire en chiffres romains

1 leçon **CM1 only**, à plat dans la catégorie Numération : **« Les chiffres romains »**
(`num-chiffres-romains`), sur toute l'étendue **1-3999**. Le SYSTÈME (conversion, forme
canonique, paliers, règle enfreinte) vit dans `core/chiffres-romains.ts` ; ce fichier
porte les énoncés, les modes et l'étayage.

**Hors du programme officiel de mathématiques CM1, décision produit assumée.** Les
repères consultés (`docs/reference/programmes/cm1-maths.md`) ne mentionnent les chiffres
romains nulle part au CM1 : la notion apparaît en 6e, comme prolongement culturel côté
maths et comme attendu du programme d'histoire. La proposer ici, et retenir l'étendue
1-3999 plutôt qu'un sous-ensemble plus proche d'un programme, est un choix du
**mainteneur** — pas un dépassement de périmètre à corriger au motif qu'il excède le
programme officiel.

**Deux modes, tous deux en SAISIE** (#69) — c'est la production qui prouve que la règle
est comprise, là où un QCM se réussit en reconnaissant une forme déjà vue :
`ecrire` (« J'écris en chiffres romains », **par défaut** : nombre donné → écriture
romaine, réponse `text` portant `champRomain`) et `lire` (écriture romaine donnée →
nombre, réponse numérique). Les deux se jouent sur le **rendu de fiche** — premier cas
du dépôt où deux modes partagent ce rendu, d'où le `mode` désormais transmis à
`buildLessonFiche`/`genItems`/`genLessonItem` (cf. [Modes & navigation](modes-et-navigation.md)).

**Tirage GRADUÉ** : `generateSession` tire la série entière et en ordonne les paliers
(écritures purement additives → formes soustractives → milliers, `progressionPaliers`) ;
`generate()` isolé tire un palier selon les mêmes poids, pour qu'un item pris seul
(bilan, révision) couvre quand même l'étendue annoncée.

**Correction** : seule la forme **canonique** passe — on compare à la réponse stockée au
lieu de décoder la saisie, sinon `IIII` serait accepté pour 4. La **casse** est repliée
(arbitrage mainteneur) et la saisie est mise en majuscules à la frappe. Après une erreur,
la marque révèle l'écriture attendue **et nomme la règle enfreinte**
(`regleEnfreinte`/`libelleRegleRomaine`, `ui/session.ts`).

**Hors périmètre, assumé** : aucun calcul en chiffres romains, rien au-delà de 3999 (pas
de barre de multiplication), ni siècles ni frise chronologique — c'est une leçon de
numération. **Exclue du sprint** (`excludeFromSprint`) : écrire `MMMCMXCIX` est une
transposition à plusieurs pas, pas un automatisme à chronométrer, et l'écran de sprint ne
sait pas montrer la règle enfreinte. Branchée via `CHIFFRES_ROMAINS_LESSONS_DEFS` ;
insérée dans `ORDRE_LECONS.math.cm1` **après** tout le cluster de numération décimale
(`num-droite-entiers`) : un second système NON POSITIONNEL n'éclaire que si le premier
est stabilisé.

#### `maths/droite-graduee.ts` (#256 CM1, #447 CE2) — placer un nombre sur la droite graduée

2 leçons sur la **brique interactive** « droite graduée » (renderer
`core/figures/droite.ts`, runner `ui/lecon-droite-graduee.ts`) : l'enfant PLACE un
repère sur la graduation correspondant à la valeur demandée (tap aimanté OU flèches
clavier), puis valide (auto-correction). Toujours une **fenêtre zoomée** d'une dizaine
d'intervalles entre deux bornes rondes ; **3 graduations numérotées** (les deux bornes
+ le milieu), les autres muettes ; la **cible tombe toujours sur une graduation non
numérotée** (l'enfant compte des crans depuis un repère chiffré).

- **« Je place un nombre sur la droite graduée »** (`num-droite-entiers`) — entiers,
  **calibrée CE2/CM1** (`calibrated`, #447) : au **CE2** fenêtre de 10 en **unités**
  (21 → 999) ou de 100 en **dizaines** (jusqu'à 9 900) — jamais au-delà de 10 000, jamais
  de décimal ; au **CM1** grands nombres, ordre de grandeur **varié par item** : fenêtre
  de 100 en dizaines, de 1 000 en centaines, de 10 000 en milliers.
- **« Je place un nombre décimal sur la droite graduée »** (`num-droite-decimaux`,
  **CM1 only**,
  rubrique « Nombres décimaux ») — soit `[n ; n+1]` gradué en **dixièmes** (cran =
  0,1), soit un **zoom** sur un dixième `[n,d ; n,d+0,1]` gradué en **centièmes**
  (cran = 0,01). Valeurs internes en **centièmes entiers** (comme `decimaux.ts`) →
  positions/libellés exacts, aucune erreur de flottant.

`check` renvoie `false` (le runner corrige) ; **exclues du sprint**
(`isDroiteGradueeLesson`), **repli LECTURE** en bilan/fiche/révision (droite avec le
repère à la cible → « Quel nombre est repéré ? », réponse numérique). Branchées au
catalogue via `DROITE_GRADUEE_LESSONS_DEFS` (niveaux **dérivés du moteur**,
`exerciseType.levels ?? ['cm1']`) ; insérées dans `ORDRE_LECONS.math.cm1` (entiers après
`num-situer-10000`, décimaux après `num-dec-ranger`) et, pour les entiers, dans
`ORDRE_LECONS.math.ce2` juste après `num-encadrer-intercaler` (#447).

#### `maths/decimaux-ecritures.ts` (#247, CM1) — rubrique « Nombres décimaux »

4 leçons **CM1 only**, dans la **même rubrique** « Nombres décimaux » que #246 (juste
après, dans `ordre-pedagogique.ts`) : elles relient les trois écritures d'un décimal —
**fraction décimale** (n/10, n/100), **écriture à virgule** et **décomposition**. Même
**borne dure** (centièmes au plus ; dénominateur ∈ {10, 100}).

- **« Une fraction, une écriture à virgule »** (`num-dec-grille`) — QCM avec une
  **figure grille 10×10** (`FigureSpec` `grilleCentiemes`, `core/figures/decimaux.ts`) :
  `parts` cases coloriées ligne par ligne (1 ligne = 1 dixième). On demande la fraction
  **ou** l'écriture à virgule. Porte le **piège du zéro** (4/100 → 0,04 et non 0,4) et la
  **confusion de rang** (n/100 lu n/10).
- **« Une fraction décimale plus grande que 1 »** (`num-dec-frac-superieure`) — QCM
  symbolique dans les **deux sens** (42/10 ↔ 4,2 ; 342/100 ↔ 3,42) ; distracteur ciblé =
  la confusion de rang (même numérateur sur l'autre dénominateur).
- **« Je décompose un nombre décimal »** (`num-dec-decomposer`) — **saisie** « un terme
  troué » sur le modèle de `decomposeFact` (`position.ts`) : `E,dc = E + d/10 + c/100`,
  un rang troué (dixième/centième dominant, entier en appoint), réponse = un **entier**
  (rôle du zéro inclus). Un trou de rang décimal (`@/10`, `@/100`) se rend **empilé** — le
  champ noté (`.ans` + `.frac-num-input`) dans le numérateur, homogène avec les fractions
  montrées ; cf. `renderItem` (`core/items.ts`) qui détecte ce motif et `.frac-num-input`
  (`sprint.scss`). Le trou de la partie entière (`@ + …`) reste un `.ans` normal.
- **« Je recompose un nombre décimal »** (`num-dec-recomposer`) — **QCM** réciproque
  (programme §1.3, « … et réciproquement ») : on montre une somme de fractions décimales
  (`42 + 4/10 + 8/100 = ?`, zéro de cadrage explicite `3 + 0/10 + 5/100`, ou 2 termes
  faciles `3 + 5/100`) et on choisit l'écriture à virgule. Distracteurs ciblés : rang
  inversé (42,84), numérateurs additionnés (4 + 8 → 42,12), un rang oublié (42,4 / 42,08).

Comme #246, **aucun décimal n'est tapé** : les décimaux vivent en énoncé ou en choix de
QCM (virgule maîtrisée), jamais comme réponse d'un item numérique — qui, révélé,
s'afficherait avec un **point** (`String(answer)` d'un item `num`). Le sens « composer →
écriture à virgule » est donc un **QCM** (leçon 4), symétrique de la leçon 3 « décomposer »
(saisie). Correction : `checkAnswer` (QCM) et `checkNumerique` (décomposition), sans
réécrire de correction ; les choix de QCM sont dédupliqués **par valeur** (jamais « 0,7 »
et « 0,70 », ni une écriture égale à la réponse). Le mot « centième » est ajouté à
`NOM_DEN` (`core/fraction-text.ts`) pour le rendu empilé et le TTS des fractions n/100.
Branché via `DECIMAUX_ECRITURES_LESSONS_DEFS` (`core/catalog.ts`).

#### `maths/decimaux-arrondi.ts` (#756, CM1) — rubrique « Nombres décimaux »

« La partie entière et l'arrondi » (`num-dec-arrondi`) : une demande par item, partie entière
ou arrondi à l'entier le plus proche ; saisie (recommandée) et QCM. En QCM, **seuls les items
d'arrondi disent le seuil** dans leur explication (« Le chiffre des dixièmes est 3 (moins de
5) » / « … est 7 (5 ou plus) ») ; une partie entière n'en a pas, les dixièmes n'y comptent
pas. Un x,5 dit « 5 ou plus » et garde « juste au milieu » en plus (avis pédagogue, décembre
2026 ; tenu par `tests/cm1-756-arrondi.test.ts`).

#### `maths/decimaux-fractions-usuelles.ts` (#756, CM1) — rubrique « Nombres décimaux »

« Un demi, un quart : l'écriture à virgule » (`num-dec-fractions-usuelles`) : 1/2, 1/4,
3/4 et 1/10 ↔ 0,5 ; 0,25 ; 0,75 ; 0,1. **QCM seul**, dans les deux sens, à quatre choix
dont trois mauvaises réponses **figées** par fraction et par sens (`CONFUSIONS_FRACTION`).

**Rejet écrit (arbitrage du 28/12/2026, après avis pédagogue)**, à ne pas re-remonter : une
**saisie** du sens « fraction → écriture à virgule » est écartée. Ce sens n'a que **quatre
faits** : une série de 8 (fiche, QCM) les poserait chacun deux fois, et l'enfant recopierait
de mémoire la réponse de trois lignes plus haut au lieu de convertir. Le QCM des deux sens
donne huit faits distincts, une fois chacun.

#### `maths/fractions.ts` (#200, #249 CM1) — rubrique « Fractions »

9 leçons. Les **6 leçons de base** restent fractions **toujours < 1** (numérateur
< dénominateur), dénominateur ≤ 12, dans l'ordre pédagogique (avis pédagogue) :
**« Lire une fraction »** (`num-frac-sens`, QCM, barre divisée), **« Fraction
d'une collection »** (`num-frac-collection`, saisie numérique, jetons groupés),
**« Fraction sur une bande »** (`num-frac-bande`, QCM, bande 0→1), **« Fractions
égales »** (`num-frac-egalites`, QCM oui/non), **« Comparer des fractions »**
(`num-frac-comparaison`, QCM), **« Additionner des fractions »**
(`num-frac-addition`, QCM, même dénominateur — attendu de fin de CE2 2025). La
fraction s'affiche **empilée** (barre horizontale, numérateur au-dessus) via
`core/fraction-text.ts`, jamais « 6/8 ». **Multi-niveaux** (#287) : 3 leçons
(collection, bande, addition) sont `calibrated` { ce2, cm1 } (le CM1 élargit les
dénominateurs) ; la leçon « sens » n'est pas calibrée (figure plafonnée à 8 parts,
contenu identique aux deux niveaux).

**Surfaçage CM1** (#249) : le catalogue (`FRACTIONS_LESSONS_DEFS`, `core/catalog.ts`)
dérive `levels` du moteur — `d.exerciseType.levels ?? ['ce2', 'cm1']` — au lieu d'un
`['ce2']` fixe. Les 3 leçons calibrées exposent `['ce2', 'cm1']` via `calibrated`, et
les 3 non calibrées (sens, égalités, comparaison) reçoivent le même défaut faute de
`levels` propre : **les 6 leçons de base sont donc désormais toutes visibles au CM1**,
y compris « sens ». ⚠ Le commentaire d'en-tête de `fractions.ts` (hérité de #287) dit
encore que « sens » reste CE2-only « derrière `levels: ['ce2']` » : c'est **le code qui
fait foi** (`getLessonById('num-frac-sens').levels === ['ce2', 'cm1']`, couvert par
`tests/fractions.test.ts`), ce commentaire est à corriger côté leçon.

**3 nouvelles leçons « fractions comme nombres »** (#249, CM1-only) — programme 2025
§1.2, fractions ≥ 1 (impropres). Marquées CM1-only par le helper local
`cm1Only(exerciseType)` (`{...exerciseType, levels: ['cm1']}`), donc absentes du CE2 :

- **« Une fraction plus grande que 1 »** (`num-frac-superieure`) — QCM, figure
  **« aire itérée »** (`renderFractionSuperieure`, `core/figures/fractions.ts`) : des
  barres pleines empilées (une par unité entière) surmontées de la barre partielle du
  reste. Fraction impropre 1 < f < 3, dénominateurs {2,3,4,5,6,8} ; distracteurs =
  erreurs classiques du passage à l'impropre (partie fractionnaire seule sans les
  unités, une unité/part en trop ou en moins…).
- **« Je décompose une fraction »** (`num-frac-decomposer`) — saisie à trou sur le
  modèle de la décomposition décimale (#247) : `27/5 = @ + 2/5` (partie entière) OU
  `27/5 = 5 + @/5` (numérateur du reste), réponse toujours un **entier**
  (`checkNumerique`) ; réutilise le rendu « fraction à trou » de `core/items.ts`
  (champ `.frac-num-input` empilé au numérateur). Dénominateurs {2,3,4,5,6,8,10},
  partie entière ≤ 6 (calcul dans les tables) ; figure d'appui (même
  `fractionSuperieure`) seulement si la partie entière ≤ 2, sinon symbolique.
- **« Encadrer une fraction »** (`num-frac-encadrer`) — QCM, figure **demi-droite
  graduée 0→3** (`renderFractionDemiDroite`), choix texte « entre X et Y » (pas de vue
  riche fraction). Dénominateurs {2,3,4,5,6,8}, fraction impropre dans (1,3) ;
  distracteurs = bornes voisines et un encadrement non consécutif.

Plafond figure commun aux deux leçons à barre empilée : num < 3·den (≤ 2 unités
entières, ≤ 3 barres).

#### `maths/fraction-grandeur.ts` (#758, CM1) — rubrique « Fractions »

La fraction comme **opérateur** sur une grandeur avec son unité, sans figure (programme
CM1 l.57-59 et l.74) : « Combien fait un quart de 20 € ? @ € ». **Deux leçons distinctes**
(lecture des critères du 28/12/2026), famille à part de `FRACTIONS_LESSONS`
(`FRACTION_GRANDEUR_LESSONS_DEFS`, qui transmet l'exclusion du sprint) :

- **« Une fraction d'une grandeur »** (`num-frac-grandeur`) — fraction **unitaire**,
  dénominateur 2 à 10, attendu du programme ; dans le sprint. Ordre CM1 : juste après
  `num-frac-collection`.
- **« Plusieurs parts d'une grandeur »** (`num-frac-grandeur-parts`) — fraction
  **irréductible** de numérateur ≥ 2 (2/3, 3/4, 3/10…, jamais 2/4), approfondissement :
  le programme limite la fraction-opérateur aux fractions unitaires. **Exclue du sprint**
  (deux étapes à garder en tête). Ordre CM1 : juste après `num-frac-addition`, à la fin
  des fractions inférieures à 1 et avant la chaîne des fractions ≥ 1 ; donc proposée après
  le palier 1, sans verrou : la table `PREREQUIS` ne porte que des paires entre deux
  classes. La place après `num-frac-encadrer` revient à `num-dec-fractions-usuelles`
  (#756).

Cinq unités (€, m, kg, L, min) avec leur plage (`UNITES_GRANDEUR`, avis
`pedagogue-primaire` du 28/12/2026). La quantité est toujours **construite**
`den × part` (part ≥ 2), donc divisible et à réponse entière par construction : un repère
(60 min, 100 m, 1000 m…) une fois sur trois, sinon une part de 2 à 12, parfois ronde.
L'unité suit le `@` (patron de `monnaie.ts`) : elle s'affiche à côté du champ. Palier 1
en mots ou en notation empilée à parts égales, palier 2 surtout en notation ; le
dénominateur 2 s'écrit **toujours** « la moitié de », la notation 1/2 étant lue « un
demi » par l'`aria-label` de la fraction empilée. Accord : « Combien **fait** un quart »,
« Combien **font** trois quarts ». `parle` dit tout en mots (unités comprises : la table
TTS ne lit ni « m » ni « L »). Tout l'aléa passe par le `r` injecté de
`tirerFractionGrandeur(palier, r = randFloat)` ; `exerciceFractionGrandeur(tirage)` est
pure.

**Correction rédigée** (premier usage de `correction` sur le format `text`, cf. plus bas
la note de #755) : texte général et texte ciblé, construits à la génération par
`correctionFractionGrandeur`. Palier 1 : l'action puis la division (« Prendre un quart
(1/4) de 20 €, c'est partager 20 € en 4 parts égales et en garder une : 20 ÷ 4 = 5, donc
5 €. »), et un texte ciblé sur « multiplier au lieu de diviser » (80 €). Palier 2 : les
deux étapes, division puis multiplication (« Trois quarts (3/4), c'est 3 fois plus qu'un
quart : 5 × 3 = 15, donc 15 €. » : « fois plus » dit toujours plus que quoi), et un texte
ciblé sur l'arrêt à la division (5 €), qui rappelle la division faite avant l'étape
manquante. La correction emploie « c'est partager 60 min
en 4 » plutôt que « partagées », pour n'avoir aucun accord à faire selon l'unité.

### Calcul (opérations posées)

#### `maths/posee.ts` (#97)

3 leçons d'**opérations posées** au CE2 (catégorie
`math-calcul`) — `calc-addition-posee`, `calc-soustraction-posee` (a ≥ b garanti),
`calc-multiplication-posee` (×1 chiffre et ×2 chiffres avec produits partiels). Le
générateur produit un `Exercise` `posed` (op + opérandes) ; le catalogue en fait un
**Item `kind: 'posed'`** que `renderItem` déploie en **grille de colonnes**
(posedGridHTML) : chaque chiffre du résultat (et des produits partiels) est un champ
`.ans` noté individuellement, des cellules de retenue `.ans-free` servent d'aide.
verify() corrige chaque cellule (sans-faute = toutes justes) : c'est la correction de la
**fiche papier**, des bilans et de la révision. Exclu du sprint (multi-cellules).

**Jeu libre en runner (#808).** Ces trois leçons et `calc-multiplication-posee-cm1` ne se
jouent plus en fiche de 8 grilles corrigées ensemble mais dans **`ui/lecon-posee.ts`**
(`JEU_PAR_TYPE.posed = 'runner'`) : **4 opérations distinctes par série**
(`tirerOperations`, `core/posee-serie.ts`), **une par écran**. « Vérifier » corrige
l'opération affichée et la fige ; verdict « juste », « Presque » (une seule case fausse ou
vide) ou « À revoir », avec la « bonne opération » sous la grille en cas d'erreur ;
« Continuer » passe à la suivante. **Barème : 1 point par opération entièrement juste**
(4 par série, donc moins d'XP que l'ancienne fiche). Pas de chronomètre ni de 🖨 dans la
barre (comme tout runner) ; l'impression reste dans le catalogue (`.lz-print`), et feuille
imprimée, bilans et révision gardent la grille de fiche. Reprise, séance partagée, étayage
et « Je ne sais pas, montre-moi » : cf. [Rendu & interactions](ui.md).

**Quatrième leçon, CM1 seulement (#800) : `calc-multiplication-posee-cm1`**
(« La multiplication posée : grands nombres », `levels: ['cm1']`). Le générateur tire un
multiplicande et un multiplicateur de 1 à 3 chiffres (répartition 20 / 40 / 40 %, un 0 dans
le multiplicateur dans au moins 25 % des tirages) et produit un `Exercise` `posed` portant
`variante: 'cm1'` (champ optionnel de `PosedSpec`, absent au CE2 : c'est lui qui aiguille
`dispositionPosee` vers la disposition CM1). Même consigne qu'au CE2 (« Pose la
multiplication et calcule. ») : elle ne souffle pas les zéros du décalage. Méthode :
**une ligne par chiffre NON NUL du multiplicateur**, un 0 du multiplicateur ne donne pas de
ligne mais décale la suivante d'un rang de plus, et l'enfant **écrit lui-même les zéros de
décalage** (au CE2 la grille les fournit). Une rangée de retenues par ligne (non corrigée),
plus celle de l'addition. Étayage : exemple fixe **307 × 205** (`EXEMPLE_MULTIPLICATION_CM1`,
jamais tiré). Logique des lignes : `core/posee-lignes.ts` ; rendu et clavier :
`ui/posee-cm1.ts` (cf. [Core](core.md) et [Rendu & interactions](ui.md)).

**Cinquième leçon, CM1 seulement (#801) : `calc-division-posee`** (« La division posée »,
`levels: ['cm1']`, `maths/division-posee.ts`). Type d'exercice **`divisionPosee`** (dividende +
diviseur), joué dans **son propre runner d'écran** (`ui/lecon-division-posee.ts`), non par la
grille `posed`. La même potence (`ui/potence.ts`) sert en révision et en bilan (#816) ; le
sprint exclut la leçon. Le générateur (`tirerDivision`) tire un diviseur de 2 à 9 et un dividende de
2 / 3 / 4 chiffres (15 / 50 / 35 %), avec un premier dividende partiel à 1 et à 2 chiffres (20 %
au moins chacun), un 0 au quotient ciblé (20 % au moins) et un reste nul comme non nul (30 % au
moins). Consigne : « Pose la division et calcule. ». Méthode : la **potence en version longue**,
l'enfant choisit d'abord le premier nombre à diviser, puis les étapes (chiffre du quotient,
produit, reste, chiffre abaissé) apparaissent une à une ; corrigée **sur ses propres valeurs**
(`core/division-posee.ts`). Étayage **rédigé** (non mécanisé) : exemple fixe **618 ÷ 3**
(`EXEMPLE_DIVISION_POSEE`, jamais tiré). Sur papier, `core/division-papier.ts`. Restent
différés : diviseur à deux chiffres et quotient décimal (cf. `docs/perimetre/cm1.md`).

**Étayage de la notion** (#490, cf. [Logique pure](core.md) et [Rendu &
interactions](ui.md)) : ces 3 leçons portent un champ `etayage` (idée-force en une
phrase + un exemple canonique **fixe**, un par leçon — deux retenues franches pour
l'addition, deux emprunts nets pour la soustraction, un déroulé complet à deux produits
partiels pour la multiplication). La méthode elle-même n'est pas rédigée ici : elle est
**calculée** colonne par colonne par `core/etayage-posee.ts` à partir de l'exemple (ou
de l'opération que l'enfant vient de rater).

**Les autres leçons qui portent un déroulé MÉCANISÉ**, avec le moteur qui les anime :

| Leçons | Moteur | Ce que l'exemple montre |
| --- | --- | --- |
| `mes-longueurs`, `mes-masses`, `mes-contenances` (mode `tableau` ; le mode `saisie` a son **texte rédigé**, cf. plus bas) | `conversion` | une conversion grande → petite unité, celle où les colonnes intermédiaires sont vides (le 0 qui tient un rang) |
| `num-droite-entiers` (une entrée **par niveau**), `num-droite-decimaux` | `droite` | une fenêtre dont un cran ne vaut pas 1 — au CM1 l'échelle n'est jamais l'unité, d'où l'entrée dédiée |
| `num-valeur-position`, `num-decompose-100/1000/10000` (deux entrées : CE2 et CM1), `num-decompose-multiplicative` | `position` | le geste « combien EN TOUT » opposé au « chiffre des », et le zéro intercalaire |
| les 52 `fr-conj-<verbe>-<temps>`, **moins les 11 présents irréguliers** | `conjugaison` | l'assemblage en deux morceaux, dérivé du corpus verbe par verbe (aucun texte écrit à la main) |
| les 6 `math-prob-*` | `probleme` | rien de canonique : une règle de STRUCTURE seulement, le déroulé se faisant sur le problème que l'enfant vient de rater |

**Les 70 leçons de maths qui n'avaient ni l'un ni l'autre portent désormais un panneau
RÉDIGÉ** (#490 PR 3, `etayageRedige`, cf. [Logique pure](core.md)) : un titre, une
`regle` en une phrase, ≤ 3 `etapes` — et aucun exemple à dérouler. C'est le cas,
notamment, des trois familles longtemps citées ici comme dépourvues de panneau :
`mes-durees` (base 60, pas de tableau décimal), les divisions avec reste
(`math-div-reste`, `math-division-euclidienne`) et la durée écoulée
(`mes-duree-ecoulee`) ont chacune la leur — simplement sans déroulé mécanisé, leur
calcul ne s'écrivant pas en une opération générique. **Plus aucune leçon de maths n'est
sans panneau.**

Les trois conversions à tableau portent **deux** entrées, une par mode : le déroulé en
mode `tableau`, un texte rédigé partout ailleurs (`etayageConversion`, `mesures.ts`).
Sans cette seconde entrée, le mode **conseillé** de ces leçons — `saisie` — n'aurait eu
aucun panneau, soit six situations (3 leçons × 2 niveaux) muettes là où les enfants
travaillent le plus. Ce qui reste sans déroulé mécanisé, ce sont les onze présents à
radical supplétif (« je vais / nous allons » ne se fabrique pas) : ils gardent malgré
tout un panneau RÉDIGÉ (`etayagePresentRedige`, `conjugaison.ts`), qui pointe vers la
récupération en mémoire (réciter le verbe depuis le début) plutôt que vers une
méthode de fabrication — sans jamais donner une forme qui répondrait à la question
posée.

**Le français porte désormais un panneau sur chacune de ses leçons** (#490 PR 4) :
53 leçons qui n'en avaient aucun — les quatre catégories (grammaire, conjugaison,
orthographe, vocabulaire), 17 modules de `src/data/francais/` — reçoivent un contenu
RÉDIGÉ (`etayageRedige`) : titre, `regle` en une phrase, ≤ 3 `etapes`, aucun exemple à
dérouler. **Plus aucune leçon du catalogue, toutes matières confondues, n'est sans
étayage.** Les listes de dictée de l'atelier d'orthographe (`ORTHO_PREDEF`,
`orthographe.ts`) restent hors de ce compte : ce ne sont pas des `LessonDef` du
catalogue (cf. `core/orthographe/lessons.ts`), mais des mots à mémoriser, sans méthode
à expliquer.

Quatre leçons servies aux deux niveaux (`fr-gram-clic-verbe`, `fr-gram-clic-det`,
`fr-gram-clic-pron`, `fr-gram-clic-noyau`, `grammaire-clic-mot.ts`) portent **deux**
entrées d'étayage plutôt qu'une : la tâche change avec la classe (tous les
noms/déterminants d'une phrase au CE2, le seul nom noyau ou une sous-catégorie
demandée au CM1), donc le texte qui l'explique aussi. Sans entrée, il n'y a pas de
panneau — jamais de repli sur l'exemple d'une leçon voisine.

### Calcul mental

Catégorie `math-calcul-mental`. Quatre origines :

- **15 leçons CE2 historiques** (`core/lessons.ts`, `LESSONS`/`bilanQ` — tables d'addition,
  compléments à 10/100/1000, doubles, moitiés, ajouter/soustraire 9·19, tables de ×,
  multiples de 25, décompo. de 60, ×10·×100, ×4·×8, ×20·30·40, décomposer…). **Un seul
  nom par leçon (#722)** : le `label` de chacune, dans `core/catalog.ts`, EST le `title`
  correspondant de `core/lessons.ts` — les deux ont divergé jusqu'à #722 (l'écran de
  catégorie affichait le second, tout le reste de l'appli le premier), `tests/libelle-
  affiche.test.ts` tient désormais l'égalité comme un **gate** (cf. [Tests](tests.md)) :
  renommer l'un sans l'autre fait échouer `npm test`. **Deux rejets écrits** sur des
  libellés remontés en relecture puis gardés tels quels : « Soustraire 9, 19, 29, 39 et
  un petit nombre » décrit le contenu réel du générateur (8 soustractions de 9/19/29/39
  plus 4 d'un petit nombre), pas une formule à raccourcir ; « Décompositions
  multiplicatives de 60 » garde son vocabulaire mathématique voulu (à revoir avec le
  pédagogue si un jour contesté). **Rouvertes au CM1 (#753)** : ajouter et soustraire
  9·19·29, ×10·×100, ×4·×8, ×20·30·40 et décomposer passent à `levels: ['ce2','cm1']`.
  Leur version CM1 (`VERSIONS_CM1`, `core/lessons-cm1-rouvertes.ts`) a ses plages, sa fiche et, si le
  titre CE2 devient faux, son libellé (`labelNiveau`) et sa consigne
  (`consigneParNiveau`) ; le `label` de base reste le titre CE2 (gate #722). Voir
  `bilanQ(k, niveau?)` et `ficheCalculMental` dans [core](core.md).
- **2 leçons CM1** (#241, `core/lessons.ts`, tableau **`LESSONS_CM1`** + cas `bilanQ`
  16/17) : **« Multiples de 50 »** (`math-multiples-50`, clone CM1 des multiples de 25,
  50×2 → 50×12) et **« Diviser par 10, par 100 »** (`math-diviser-10-100`, symétrique de
  « ×10, ×100 » : 6 items ÷10 puis 6 ÷100). **Quotients ENTIERS uniquement** — le
  dividende est toujours un multiple exact (finit par `0` / `00`), jamais de reste ni de
  virgule (les décimaux sont différés au chantier dédié) ; quotient ≤ 2 chiffres.
  `levels: ['cm1']` + ordre pédagogique `math.cm1`. **Convention multi-niveaux du
  moteur historique** : `LESSONS` reste l'ensemble **CE2** consommé par les vues legacy
  « toutes les leçons » (`buildFiches`, `bilanBlocks`, `bilanHTML`) ;
  les leçons CM1 vivent dans `LESSONS_CM1` ; **`LESSONS_CALCUL_MENTAL`** (= `LESSONS` +
  `LESSONS_CM1`) est le **lookup combiné** utilisé par `buildLessonFiche` et la carte de
  catégorie pour retrouver le rendu riche d'une leçon par `id` (tous niveaux).
- **`maths/division.ts` (#104, #95, CM1 #251) — division par le sens** (jamais posée
  au CE2), 3 leçons CE2 (`DIVISION_LESSONS`) : **« Moitié et quart d'une collection »**
  (`math-div-moitie-quart`, fraction-opérateur, résultat entier ; `calibrated` CE2
  X ≤ 50 / CM1 X ≤ 100), **« Je partage »** (`math-div-partage`, division **exacte**
  dans les tables, deux sens partage/groupement, figure « situation de départ »
  `renderGroupes` sur les items de découverte, **exclue du sprint**) et **« Je
  découvre le reste »** (`math-div-reste`, quotient **+ reste**, deux modes : saisie
  via le runner « problème » et QCM, **exclue du sprint**).

  **Leçon CM1 séparée** (`DIVISION_EUCLIDIENNE_LESSONS`, #251) : **« Quotient et
  reste »** (`math-division-euclidienne`) — **distincte** de la sœur CE2 (celle-ci ne
  bouge pas), pas un recalibrage. Registre **abstrait-numérique** (à l'opposé du
  concret/narratif « jetons-paniers » du CE2) : trois formes d'énoncé — « Dans 58,
  combien de fois 7 ? » (cœur), égalité à trous « 58 = 7 × ? + ? », et un contexte
  court d'appoint (« boîtes de N objets », minoritaire) — **sans figure**. Diviseur
  ∈ [2,9], dividende à **2 chiffres** (10..99, jamais 3 chiffres = territoire de la
  posée), quotient **pouvant dépasser 9** (marqueur CM1, ~40 % des items le forcent
  quand c'est possible), ~1/3 de restes nuls. Même charpente que la sœur CE2 : runner
  « problème » à deux sous-questions (quotient puis reste, correction indépendante
  champ par champ) + variante QCM accessible, distracteur prioritaire = piège
  « reste ≥ diviseur ». Les deux leçons partagent la fabrique **`deuxSousQuestionsType(...)`**
  (scaffolding commun : modes, `probLexique`, `check`), seuls le libellé de saisie, les
  générateurs et `levels: ['cm1']` (fixe, posé sur l'`ExerciseType` — pas `bankByLevel`,
  pas `calibrated`) distinguent les deux. **Exclue du sprint.** Câblée au bloc « Calcul
  mental CM1 » de `core/catalog.ts` (à la suite de #250), insérée dans
  `ORDRE_LECONS.math.cm1` juste après `math-ordre-grandeur-produit`.

  > `deuxSousQuestionsType(...)` vit dans **`maths/_probleme-deux-sous-questions.ts`**
  > (module partagé, #252), et non plus dans `division.ts` : la **durée écoulée CM1**
  > (`mes-duree-ecoulee`, voir Grandeurs et mesures) en est le **3ᵉ client**.
- **`maths/divisibilite.ts` + `maths/ordre-grandeur.ts` (#250) — 2 leçons QCM CM1**
  (`CALCUL_MENTAL_CM1_LESSONS_DEFS`, `core/catalog.ts`), **premier usage réel du
  combinateur `bankByLevel`** (#225) : chaque item de banque porte `levels: ['cm1']`,
  la fabrique d'`ExerciseType` expose `bank.levels`, le catalogue en dérive
  `LessonDef.levels` (comme `calibrated`). Réponse **calculée puis STOCKÉE** dans
  l'item (jamais recalculée au `check`), banques **construites déterministiquement à
  l'import** (aucun aléa → corrigé/galerie stables).
  - **« Divisible par 2, 5 et 10 »** (`math-divisibilite-2-5-10`) : QCM oui/non mêlant
    les trois critères (~1/3 chaque diviseur, ~50/50 oui/non), cas frontière
    équilibrés (fin 0 / 5 / pair non nul / impair ≠ 5), minorité formulée côté
    diviseur (« d est-il un diviseur de N ? »), grands nombres à 5-6 chiffres
    (~19 %) groupés via `formatNombre`. Corrigé nommant les **trois** critères.
    **Exclue du sprint** (oui/non devinable à 50 %).
  - **« Ordre de grandeur d'un produit »** (`math-ordre-grandeur-produit`) : QCM
    « dans quelle classe tombe le résultat ? » (« 48 × 21, le résultat sera… »),
    3 choix libellés par **classe** de nombres + nombre de chiffres (« dans les
    centaines (3 chiffres) » / « milliers (4 chiffres) » / …), espacés ×10. Formulation
    par appartenance de classe et non par proximité (« à peu près » serait faux en haut
    de classe : 5994 ≈ 6000 mais reste « dans les milliers »). Ordre = 10^(nb de
    chiffres − 1) ; un couple est retenu ssi (1) ordre ≥ 100 et (2) l'estimation par
    arrondi au chiffre significatif donne la **même classe** — voir la règle
    d'admissibilité en tête de `ordre-grandeur.ts`.

- **`maths/estimer-somme-difference.ts` (#824) — « Estimer une somme ou une différence »**
  (`math-estimer-somme-difference`, CM1, `ESTIMER_SOMME_DIFFERENCE_LESSONS` dans
  `CALCUL_MENTAL_CM1_LESSONS_DEFS`) : QCM « 6182 + 315, c'est environ… » à **4 choix**, tous
  à 4 chiffres. Chaque mauvais choix vise une erreur (ici bonne réponse 6300) :
  - l'**autre opération** sur les mêmes arrondis (5700) ;
  - le **mauvais rang** : le petit nombre arrondi puis lu au rang du grand (9000) ;
  - le **mauvais sens** : le grand nombre arrondi au millier de l'autre côté (7300), erreur
    de qui garde le premier chiffre. Sans lui, l'item se réussissait sans arrondir (écarter
    le millier rond, puis prendre la plus grande valeur d'une somme) ; il tombe tantôt
    au-dessus, tantôt au-dessous de la bonne réponse.

  Un nombre de **4 chiffres et un de 3** : seul cas où le mauvais rang existe sans être plus
  proche du résultat exact que la bonne réponse. **Bornes** (`estAdmissible`) : reste du grand
  sur le millier dans [1, 200] ∪ [800, 999], reste du petit sur la centaine dans [1, 40] ∪
  [60, 99] ; avec M milliers et C centaines arrondis, C ≥ 3, somme M ≥ 2 et M + C ≤ 9,
  différence M > C ; quatre valeurs distinctes, résultat exact jamais proposé, bonne réponse
  strictement la plus proche. Somme dans les deux ordres, différence grand nombre d'abord.
  **Ordre** (`math.cm1`) : après `math-soustraire-9-19-29`, avant la chaîne multiplicative et
  l'ordre de grandeur d'un produit (qui réutilise l'arrondi). **Étayage** : définit
  « estimer », puis déroule 4870 + 230 en trois étapes (exemple hors des bornes, donc jamais
  tiré). Après une erreur, l'explication nomme le rang de chaque arrondi. Sur papier, consigne
  propre (`consigneQcmImprimee`, cf. [Logique pure](core.md)).

  **Rejet écrit (#824)**, à ne pas re-proposer : les items **4 + 4 et 3 + 3 chiffres** sont
  écartés. Le mauvais rang (critère 6 de l'issue) y serait plus proche du résultat exact que
  la bonne réponse, ou changerait le nombre de chiffres.

- **`maths/multiples.ts` (#802) — « Multiples de 2, de 3 et de 5 »**
  (`math-multiples-2-3-5`, CM1, `MULTIPLES_LESSONS` dans `CALCUL_MENTAL_CM1_LESSONS_DEFS`,
  placée après `math-division-euclidienne` dans `math.cm1`) : **liste à cocher** (`qcmMulti`
  avec `liste`, mode unique `coche`, cf. [Rendu & runners](ui.md)) de 6 à 8 nombres entre 10 et
  1 000 (au moins un à 2 chiffres et un à 3), **un seul diviseur par liste** (3 sur la moitié
  des listes, 2 et 5 sur le reste, cas faciles en contraste). De **zéro à tous** les nombres à
  cocher, sans compte qui domine (`tirerCompte`) ; dans toute liste mêlée, le **piège** du
  diviseur (`piegeDe` : par 3 un non-multiple fini par 3/6/9 ou un multiple fini autrement ; par
  2 un nombre fini par 5 ; par 5 un pair). Environ une liste sur cinq formulée **côté diviseur**
  (« Coche les nombres dont 3 est un diviseur. »). Preuve de chaque nombre par la multiplication
  ou la division avec quotient et reste (« 52 = 3 × 17 + 1. Il reste 1. »), **jamais la somme
  des chiffres** (critère par 3 = CM2) ; rappel du dernier chiffre pour 2 et 5 seulement. Distincte de
  `math-divisibilite-2-5-10` (#250), qui reconnaît un multiple à son écriture, un nombre à la fois.
  **Exclue du sprint** (une liste entière ne se joue pas sous chrono). Tour de 6 questions.
  Hors runner, repli en question oui/non (`repliListe`) ; sur papier, consigne « Entoure… ».

- **`maths/calcul-parentheses.ts` (#825) — « Calculs avec des parenthèses »**
  (`math-calcul-parentheses`, CM1, `CALCUL_PARENTHESES_LESSONS` dans
  `CALCUL_MENTAL_CM1_LESSONS_DEFS`) : saisie de la valeur d'un calcul à deux opérations (`+`,
  `-`, `×`) dont une entre parenthèses, consigne « Calcule. Commence par les parenthèses. »,
  signe `-` ASCII. Six formes : parenthèse **en fin** `a × (b + c)`, `a × (b - c)`,
  `a - (b + c)`, `a - (b - c)` ; parenthèse **en tête** `(a - b) × c`, `(a + b) × c` (environ un
  item sur quatre, `nbParenthesesEnTete`).
  - **Bornes** (`estAdmissible`) : nombres de 2 à 99, parenthèse de 2 à 100, résultat de 0 à
    1 000, un facteur au plus 10 dans la multiplication finale (parenthèse calculée comprise).
    Retirer les parenthèses doit changer le résultat, avec la priorité de la multiplication
    (critère 6, toutes les formes). Le calcul de gauche à droite doit aussi donner un autre
    résultat (critère 5), **pour les parenthèses en fin seulement** : en tête, de gauche à
    droite est le bon calcul.
  - **Correction** : les deux étapes, une par phrase (« D'abord la parenthèse : 4 + 3 = 7.
    Ensuite : 6 × 7 = 42. »). **Ciblée** quand la saisie vaut le calcul fait de gauche à
    droite (parenthèse en fin, et résultat non négatif).
  - **Série** (`tirerSerieParentheses`) : les formes en tournante puis un mélange ; jamais deux
    fois le même calcul à commutation près, ni la même clé de fiche. L'exemple de l'étayage
    (`5 × (2 + 6)` et ses jumeaux) n'est jamais tiré.
  - **Place** : `math.cm1`, après `math-multiples-2-3-5`, avant
    `math-decomposer-multiplication`. **Exclue du sprint** (deux étapes à garder en tête).
  - **Étayage** : la parenthèse se calcule d'abord, au début comme à la fin, déroulé sur
    `5 × (2 + 6)`.
  - Lecture vocale des parenthèses : [Rendu & runners](ui.md).

- **`maths/decimaux-10-100.ts` (#756) — « Par 10, par 100 avec les nombres à virgule »**
  (`math-decimaux-10-100`, CM1, dans `CALCUL_MENTAL_CM1_LESSONS_DEFS`). Leçon distincte de
  `math-diviser-10-100`, qui ne bouge pas. Après une erreur, la correction montre un tableau
  de numération avant/après et une phrase (`core/changement-rang.ts`, rendu
  `ui/changement-rang.ts`).

  **Rejet écrit (relecture langue, décembre 2026)**, à ne pas re-remonter : « 1 unité devient
  1 dizaine » est gardé **sans article**, en parallèle du pluriel (« les 5 dixièmes deviennent
  5 unités »). « L'unité devient une dizaine » romprait le parallèle chiffre par chiffre que
  la phrase suit, colonne après colonne.

### Algèbre

Catégorie `math-algebre` (« Algèbre », icône `puzzle-piece`, affichée après « Calcul
mental »), **5 leçons CM1 seul** (#826, programme CM1 § 1.7) ; sous un profil CE2 la carte
ouvre sur « Bientôt disponible » (automatique). Saisies numériques sur le chemin générique
et QCM de dessins sur le runner QCM : **aucun runner dédié**. Seule `math-nombre-manquant`
entre au **sprint**. Les cinq ont un étayage, dont l'exemple n'est jamais tiré (#490). Elles
ne comptent pas dans `CALCUL_MENTAL_CM1_INPUTS`.

- **`maths/egalites-trous.ts`** — un générateur, deux leçons : « Je trouve le nombre
  manquant » (`math-nombre-manquant`, `□ + 25 = 80`) et « La lettre qui cache un nombre »
  (`math-lettre-inconnue`, `7 × n = 56`, lettres `n`, `a`, `b`, jamais `x`).
  - Texte linéaire `□ + 25 = 80, donc □ = @` (journal, nom du champ) ; l'écran et le papier
    le dessinent autrement (indice `egalite`).
  - Domaine (`estEgaliteAdmissible`) : trois nombres de 2 à 1 000, `+` et `-` « de tête »
    (tous ≤ 100, ou tous multiples de 10), `×` avec réponse dans les tables et facteur donné
    jusqu'à 10 ou 20, 25, 50, `÷` avec diviseur et quotient de 2 à 9.
  - Une égalité sur trois est retournée en tirage isolé. La correction ne contient jamais
    « □ » ; correction ciblée sur `+` et `-` (l'opération écrite faite au lieu de l'inverse).
- **`maths/programme-calcul.ts`** — « J'applique un programme de calcul »
  (`math-programme-calcul`) : départ de 2 à 20, deux ou trois étapes dont exactement une
  multiplication, jamais de division, valeurs de 1 à 200 (indice `programme`).
- **`maths/suites-motifs.ts`** — « Je continue les dessins » (`math-suite-motifs`) : suite
  de dessins qui grandissent (+ 1, + 2, + 3, carré, escalier), boîte de 5 × 5. Deux modes :
  `qcm` (conseillé, trois dessins) et `saisie` (nombre de formes ; c'est le mode de la fiche
  et du bilan imprimé). Au QCM, une proposition « disposition » (bon nombre, mauvaise place)
  est toujours là : compter ne suffit pas.
- **`maths/suites-nombres.ts`** — « Je continue la suite de nombres » (`math-suite-nombres`) :
  quatre termes, le cinquième demandé ; `+` ou `-` un même nombre, `× 2` ou `× 3`, termes de
  1 à 1 000. Quand les deux premiers termes admettent deux règles, le troisième départage et
  la correction le dit (indice `suite`).

Place dans `ORDRE_LECONS.math.cm1` : les deux égalités puis le programme après
`calc-division-posee` ; la suite de dessins puis la suite de nombres après
`donnees-tableau-lire`, avant la géométrie. La première n'a donc pas de leçon prérequise
dans le panneau d'aide.

### Grandeurs et mesures

#### `maths/mesures.ts` (#89, multi-niveaux #287, décimaux CM1 #248, tableau de conversion #394, virgule à placer #711)

moteur de **conversions d'unités** partagé par
4 leçons de « Grandeurs et mesures » — `mes-longueurs`, `mes-masses`, `mes-contenances`,
`mes-durees` (h↔min + fractions d'heure). `conversionType(config)` fabrique un
`ExerciseType` dont `generate()` produit une question texte avec `@`
(emplacement du champ) et une réponse **numérique** ; `MESURE_LESSONS` liste les
descripteurs, chacun `calibrated` { ce2, cm1 } (niveaux dérivés au catalogue,
`core/catalog.ts`). Calibrage CE2 (avis pédagogique, **inchangé** par #248) :
facteur grande→petite ≤ 9, sens inverse sur multiples exacts (réponse entière),
pondération ~60/40 vers le sens ×, réponses **toujours entières** ; mL (L↔mL) et
conversion min↔s écartés (CM1 / surcharge base 60).

**Second mode « tableau de conversion » (#394).** Proposé (2 modes : `saisie`
conseillé + `tableau`, `ui/navigation.ts` → `ModeOption`) dès que la famille a une
`echelle` décimale — **longueurs, masses, contenances**, aux deux niveaux CE2 et
CM1 (l'`echelle` est portée par le niveau CE2 du `calibrated`, exposée aux deux) ;
**absente pour les durées** (base 60, un tableau décimal y donnerait des réponses
fausses) qui restent mono-mode. `generateTableau` part de la **même instance
tirée** que la saisie (`pickConversionInstance`, aucune duplication de la logique
sens/décimal) et affiche une **tranche FIXE par couple (leçon, niveau)** : elle
couvre toutes les unités nommées par les `conversions` du niveau, quelle que soit la
paire tirée (longueurs : km→mm aux deux niveaux ; masses : kg→g au CE2, kg→mg au CM1 ;
contenances : L→cL au CE2, hL→mL au CM1). Jusqu'à #711 l'empan était **variable**,
taillé sur la paire : l'unité connue et l'unité cible étaient donc toujours les deux
bords, et « recopier les chiffres puis compléter de zéros jusqu'à l'autre bord »
répondait juste à 100 % des items sans lire un seul nom d'unité. Avec une tranche fixe,
l'enfant doit décider lui-même **où commencer à écrire** et **où lire la réponse**. La
quantité s'étale un chiffre par colonne **à son rang**, la colonne de tête absorbant les
chiffres de poids fort (1-2 chiffres) et valant « 0 » quand la quantité n'atteint pas ce
rang. Depuis le lot 5 de #711, le tableau n'exige **que les cases de la question**
(de la donnée à la colonne demandée) : hors de cette zone, vide et zéro sont tous deux
justes — règle dans [Rendu & interactions](ui.md), « Ce que le tableau exige ». Un **bord subsiste** sur une seule
leçon-niveau, assumé et écrit dans le code : les masses au CE2 n'ont qu'une relation au
programme (1 kg = 1 000 g), donc la tranche s'y réduit à la paire. Les unités de la
tranche non étudiées au niveau sont des **colonnes de transit** (en-tête démoté + case
pointillés, mais saisissables) — elles ne vivent plus qu'au **CE2**. **Invariant** :
zéro de transit et virgule ne coexistent **jamais** dans un même exercice ; il tient
désormais parce que le CM1 n'a plus aucune colonne démotée et que le CE2 n'a aucun
décimal.

**REJET ÉCRIT — masquer `hm` et `dam` au CE2 (#711 lot 3).** L'avis revient
régulièrement, et il a de bons arguments : le programme CE2 ne nomme que km, m, dm, cm,
mm ; deux symboles jamais manipulés au milieu de la tâche coûtent de l'attention ; et ce
sont ces deux colonnes qui poussent les colonnes utiles hors du champ de vision sur un
téléphone en portrait. Il est écarté, pour deux raisons qui ne se compensent pas.
D'abord, c'est **impossible sans casser le tableau** : le tableau de conversion EST le
tableau de numération, chaque colonne vaut sa voisine ×10, et `chiffresParColonne`
répartit un chiffre par rang. Retirer hm et dam rendrait « 3 km = 3 000 m » inécrivable,
et laisserait un trou dans la logique même que l'enfant essaie de comprendre. Ensuite,
c'est un **choix acté du mainteneur** : ces rangs s'affichent, mais avec une mise en
valeur différenciée (en-tête démoté, case en pointillés) qui dit « il y a quelque chose
ici, et on ne te demande pas de le connaître ». Consigné une fois ici pour que le
prochain audit pédagogique ne le re-remonte pas une troisième fois.
Rendu et interaction (pavé de chiffres externe, avance automatique) dans
[Rendu & interactions](ui.md).

Le CM1 élargit les plages (1–20) et ajoute des unités déjà au programme (dm, g↔mg,
min↔s…) et, depuis #248 (programme 2025 §1.3, au plus 2 chiffres après la virgule),
ouvre des **résultats décimaux** sur les paires ×10 et ×100 concernées : chaque
`Conversion` porte un flag optionnel `decimal?: 'deux-sens' | 'vers-grande'` —
`'deux-sens'` pour les paires ×10 (cm↔mm, dm↔cm, m↔dm, L↔dL, décimal dans les deux
sens, 1 décimale), `'vers-grande'` pour les paires ×100 (m↔cm, L↔cL, décimal
seulement petite→grande — « 456 cm = 4,56 m » — le sens grande→petite restant
entier, « 3 m = 300 cm »). Les paires ×1000 et les durées restent entières (décimal
< 1 hors programme). Le helper `ecritureDecimale` construit l'écriture à virgule à
partir des parties entière/fractionnaire (aucun calcul flottant, pas de zéro final
inutile) ; la réponse décimale est stockée en écriture française (« 4,56 »),
comparée via `checkNumerique`/`parseNombreFr` (cf. [Logique pure](core.md)). Les
masses n'ont pas de paire ×10/×100 : le CM1 y ancre plutôt des **repères décimaux
mémorisés** (0,5 kg = 500 g, 0,25 kg = 250 g) via `facts`, plutôt qu'une génération
décimale générique. Les 4 leçons, jusqu'ici CE2-only au catalogue, sont désormais
surfacées au CM1 et insérées dans `ORDRE_LECONS.math.cm1` après le bloc décimaux
(#246/#247) — transfert pédagogique volontaire (écriture à virgule et valeur de
position décimale tout juste stabilisées).

Depuis #711 le CM1 nomme en outre **toute sa chaîne de rangs** — hm/dam pour les
longueurs, hg/dag/dg/cg pour les masses, hL/daL pour les contenances (programme :
« du millimètre au kilomètre », « du milligramme au kilogramme », « du millilitre à
l'hectolitre ») —, ce qui fait disparaître toute colonne de transit à ce niveau et a
demandé d'allonger `ECHELLE_CONTENANCE` jusqu'à `hL`. Ces relations de rang portent
`consolidation: true` : **entières** (jamais de décimal — « 4,5 kg » existe dans la vie
d'un enfant, « 4,5 dag » nulle part) et tirées **une fois sur trois** par
`tirerConversion`, pour ne pas diluer les relations d'ancrage (km↔m, m↔cm, kg↔g,
L↔mL…) qui resservent partout ailleurs. Sans marquage `consolidation` — tout le CE2 —
le tirage reste strictement uniforme. Effet de bord **assumé** : le mode saisie partage
les mêmes `conversions`, donc un CM1 voit aussi apparaître « 3 km = ? hm » hors du
tableau.

**Troisième mode « la virgule est à placer » (#711 lot 4, `MODE_VIRGULE`, CM1 only).**
Le mode `tableau` ne change pas : l'application continue d'y DESSINER la virgule, et
seulement sur une réponse décimale. `virgule` est un mode À PART qui s'ajoute (jamais un
remplacement, arbitrage mainteneur : un enfant qui découvre le tableau ne doit pas perdre
la marche qu'il vient de monter) : c'est l'enfant qui place la virgule, à la frontière de
colonne qui suit la case active, via un 12ᵉ bouton du pavé (rendu et interaction dans
[Rendu & interactions](ui.md)). Décrit par **`ModeOption.levels: ['cm1']`** (#711, cf.
[Logique pure](core.md) pour le mécanisme générique) sur la seule entrée `MODE_VIRGULE_OPTION` ;
le générateur (`config.virguleLibre`, distinct de l'affichage) refuse lui-même le mode au
CE2, pour qu'une URL directe ou une reprise périmée n'y ramène pas l'écriture décimale.
**Déclaration scindée en deux niveaux, et c'est délibéré** : `conversionType(config, {
virgulePlacable })` ajoute `MODE_VIRGULE_OPTION` à la FAMILLE (`mes-longueurs`,
`mes-contenances` le passent à `true`), tandis que `config.virguleLibre` — posé sur le SEUL
palier CM1 de chaque famille — pilote la génération. Nécessaire parce que `calibrated`
étale les métadonnées du niveau le plus bas (le CE2) : une liste de modes déduite de la
configuration reçue ne ferait donc jamais apparaître le mode, quel que soit le CM1.
**Déclaré seulement par les familles qui ouvrent une conversion décimale au CM1** —
longueurs et contenances — **jamais les masses** : aucune paire ×10/×100 n'y est ouverte au
décimal (« 4,5 dag » n'a pas de référent réel, décision actée plus haut), donc le mode y
serait un écran de choix menant à un tirage vide.

`pickConversionInstance(conversions, decimalImpose)` restreint alors le VIVIER aux seules
relations `decimal` et impose le sens petite→grande (`versPetite = false`), qui est
justement la définition d'une réponse décimale : le mode ne tire QUE des conversions dont
la réponse porte une virgule, donc `virguleApres` est défini sur **100 % de ses items**, et
c'est précisément ce qui retire l'indice — dans ce mode, l'enfant n'apprend jamais de
l'interface s'il lui faut une virgule ou non, puisqu'il lui en faut toujours une. La
position ATTENDUE ne change pas par rapport au mode `tableau` (juste après la colonne de
l'unité cible) ; seul QUI la pose change. Prix assumé, tracé par un commentaire daté sur
l'issue : les deux modes ne tirent plus le même exercice à graine égale.

**REJET ÉCRIT — une virgule attendue sur TOUS les items, décimaux ou entiers (#711 lot 4,
avis pedagogue-primaire, correction de spécification actée en cours de lot).** La version
initiale du cadrage demandait la virgule à chaque item, y compris une réponse entière, la
position de la colonne cible suffisant à la placer. Écartée : une virgule sans chiffre
significatif derrière elle n'est pas une écriture de nombre (« 3000, » n'existe dans aucun
manuel), et une conversion vers une unité plus petite donne toujours un entier — aucune
graphie à virgule n'y a de sens, quelle que soit la position de la colonne cible dans le
tableau. Le bon critère est donc le **SENS** de la conversion, pas la position de la
colonne, d'où la restriction du vivier ci-dessus plutôt qu'une virgule inconditionnelle.

**Grandes unités de temps (#252, CM1).** La config CM1 de `mes-durees` ajoute, EN PLUS
de h↔min / min↔s, les relations **EXACTES** entre unités de temps : **1 siècle = 100 ans,
1 an = 12 mois, 1 semaine = 7 jours, 1 jour = 24 h** (`maxBig: 9` ; pas de 1 an = 365
jours ni 52 semaines, non exactes). Comme le moteur affiche « valeur + unité » sans
accord, une petite **table de pluriels** (`PLURIELS_UNITE`) + `uniteAccordee(unite,
valeur)` accordent chaque unité-**mot** à SA valeur (pluriel dès 2 ; « mois » invariable),
côté connu ET côté réponse — les deux valeurs sont connues à la génération. Les unités-
**symboles** (h, min, s, cm, kg, L…) sont absentes de la table → **jamais** de pluriel
(`buildQuestion` prend désormais la valeur cible `answerValue` ; le CE2 est
**byte-identique**, `uniteAccordee` renvoyant tout symbole tel quel). TTS : les mots se
lisent tels quels (pas le souci du « h »).

#### `maths/choisir-unite.ts` (#754, CE2 et CM1)

leçon **« Je choisis l'unité qui convient »** (`mes-choisir-unite`, Grandeurs et
mesures), QCM mono-mode (`MODE_QCM_POINT`), `calibrated` : une liste d'unités **par
classe**. CE2 : cm, m, km, g, kg, L ; 3 propositions ; grandeurs tirées 45/40/15 %. CM1 :
mm, cm, m, km, mg, g, kg, t, mL, cL, L, hL ; 4 propositions ; 40/35/25 %. Jamais dam, hm,
dg, cg ni dL. Tirage grandeur → unité → objet ; la réponse est **stockée** avec l'objet
(une banque par unité, avis `pedagogue-primaire` ; la banque CM1 reprend la banque commune
et ajoute la sienne). Chaque objet peut exclure des leurres **défendables** pour lui
(`exclus` : pas de cL pour une grande bouteille, pas de hL pour un tonneau ou un
chauffe-eau, pas de kg pour un autocar…). Un leurre d'une autre grandeur n'est ajouté
**volontairement** que dans `partIntrus` % des items (0 % au CE2, 10 % au CM1) ; il vient
surtout quand la grandeur n'offre pas assez de leurres (au CE2, le litre est la seule
contenance : ses deux leurres sont d'une autre grandeur). Propositions au format
« centimètre (cm) », `explication` par unité. Consigne « Choisis l'unité qui convient. ».
*Rejet écrit (relecture langue #754)* : les propositions gardent le nom complet suivi de
l'abréviation, « centimètre (cm) », pour faire le lien entre les deux ; les énoncés
(étayage, explications, autres leçons de mesure) gardent l'abréviation seule, comme sur une
règle ou une étiquette. *Rejet écrit (relecture des tests #754)* : le mL reste un leurre
pour la brique de lait (son étiquette dit « 1 L » ; « 1 000 mL » ne se dit pas).
`generateSession` : pas d'objet répété, au moins deux grandeurs par série. Objets écartés
(liste noire du critère 25 et avis) : arbre, stylo, enfant, baignoire, éléphant, yaourt,
pièce de monnaie, piscine, biberon, petite bouteille d'eau, porte, voiture, vache, cheval.

#### `maths/duree-ecoulee.ts` (#252, CM1)

leçon **« Je calcule une durée »** (`mes-duree-ecoulee`, CM1-only, hors sprint),
distincte de la conversion h↔min (`mes-durees`, inchangée). Sur la charpente partagée
**`deuxSousQuestionsType(...)`** (runner « problème » à deux champs numériques corrigés
indépendamment ; mode **saisie** conseillé + variante **QCM**). **Sans figure** (rendu
« deux horloges » **différé**, texte seul). Deux formes tirées aléatoirement (programme
2025 §2.6) : **A « durée écoulée »** (« De 8 h 20 à 10 h 50, combien de temps s'est
écoulé ? » → étapes « Combien d'heures ? » / « Combien de minutes de plus ? ») et
**B « instant + durée → instant »** (« Il est 8 h 20. 2 h 30 plus tard… » → étapes
**« Les heures ? » / « Les minutes ? »**). Les libellés de B évitent volontairement
« Quelle heure ? » (qui, comme dans `heure.ts`, ferait attendre une saisie composée
« 9h30 » → `NaN` sur un champ à un seul nombre). Calibrage (pédagogue +
spécialiste-troubles) : minutes **multiples de 5**, **jamais de passage de midi/minuit**
(même demi-journée), départ < arrivée, durée ≠ 0, amplitude **≤ 4 h** ; la **retenue**
(minutes d'arrivée < minutes de départ) est **dosée** (~1/3 des cas, jamais bannie).
`parle` **100 % en toutes lettres** (`nombreEnMots`, « heures/minutes » écrits : le TTS
n'étend pas le « h »). Champ **`explication`** = stratégie du **« pont »** (« de 8 h 40
à 9 h = 20 min ; de 9 h à 9 h 10 = 10 min ; total 30 min »), rendu après la réponse dans
les **deux** modes (le runner problème affiche désormais `probleme.explication` optionnel,
comme le QCM). Distracteurs QCM = **vraies formes** (jamais une faute affichée), erreurs
classiques (oubli de retenue = ±1 h, minute mal lue), pool redondant garantissant 4 choix
uniques. Résultats **CALCULÉS puis STOCKÉS**. Insérée dans `ORDRE_LECONS.math.cm1` juste
après `mes-durees` (clôture des mesures CM1). _NB_ : les grandes unités de temps (siècle /
an / mois / semaine / jour) sont, elles, traitées par `mes-durees` (voir plus haut), pas
ici.

#### `maths/monnaie.ts` (#96)

2 leçons de monnaie de la même catégorie
(`mes-monnaie-calcul` : prix total / reste en € ou en centimes ; `mes-monnaie-rendu` :
rendu = billet − prix). Même chemin « math moderne » (item `num`). Calibrage CE2 :
réponse **toujours entière**, unité (€ ou c) collée au champ, pas de décimaux ni de
mélange €/c franchissant l'euro, billets 5/10/20/50 € (#287), centimes par pas de 10 sous 1 €.

#### `maths/heure.ts` (#88)

leçon **« Je lis l'heure »** (`mes-lecture-heure`,
catégorie « Grandeurs et mesures »), **première cliente du moteur de figures SVG**
(`core/figures/`) — chaque question affiche une **horloge** générée. Deux modes
(#69) : `saisie` (conseillé, fiche imprimable ; réponse « H h MM » au **parsing
tolérant** — `10h15`, `10:15`, `8`/`8h`/`8h00` pour les heures pile, déclaré via
`answers`) et `qcm` (4 propositions, **distracteurs = erreurs classiques** :
inversion des aiguilles, ±5 min, confusion quart/demi, ±1 h). Calibrage CE2 (avis
pédagogique) : horloge **12 h** uniquement, 4 plages pondérées (heures pile, demi,
quarts, multiples de 5), positions d'aiguilles quasi superposées (dont 12 h 00)
écartées.

**CM1 (#754) — à la minute près.** `calibrated` (`CONFIG_CE2` / `CONFIG_CM1`, CE2
byte-identique) ; `labelNiveau` CM1 « Je lis l'heure à la minute près ». Minutes **jamais
multiples de 5** (sinon l'item serait déjà tirable au CE2), en quatre familles pondérées
(`genHeureCm1`, tirage sur 80) : à 1 minute d'un gros trait (30/80), petite aiguille près du
chiffre suivant (51–58, 20/80), minutes 02–08 à écrire avec leur zéro (10/80), autres
(20/80) ; 59 exclue,
aiguilles superposées toujours écartées. Distracteurs QCM par priorité
(`distracteursCm1`) : heure suivante aux mêmes minutes, m ± 1, **chiffre pointé lu comme
des minutes**, m ± 5. Le cadran affichait déjà les 60 graduations ; au CM1 elles sont
renforcées (`minutesMarquees: true` sur la figure `horloge` : traits de minute plus longs et
plus épais, relecture accessibilité #754), le CE2 garde son cadran. Étayage CM1 dédié
(compter de 5 en 5 puis de 1 en 1, exemple travaillé 2 h 39, piège de la petite aiguille
presque sur le chiffre suivant). *Rejet écrit (relecture accessibilité #754)* : la
description accessible de l'horloge reste neutre (« Cadran d'horloge à aiguilles : lis
l'heure indiquée… »), sans l'heure :
la dire donnerait la réponse (exception d'exercice, WCAG 1.1.1). Le prérequis
`mes-duree-ecoulee` → `mes-lecture-heure` a été retiré de `PREREQUIS` (les deux leçons
sont au CM1 ; l'ordre pédagogique les enchaîne).

#### `maths/perimetre.ts` (#99)

**3 leçons** de périmètre (catégorie « Grandeurs
et mesures »), clientes du moteur SVG, mono-mode saisie, réponse **numérique**
(unité « cm » affichée par l'app) — découpage en 3 compétences distinctes (avis
pédagogique) : `mes-perimetre-cotes` (additionner les côtés d'un rectangle /
triangle isocèle / figure en L cotés — `renderPolygoneCote`), `mes-perimetre-quadrillage`
(compter les **côtés de carreaux** du contour sur grille — `renderQuadrillage` +
`boundaryEdges`), `mes-perimetre-formule` (déduire : carré `4 × côté`, rectangle
`2 × (L + l)`). La définition (« le périmètre, c'est le tour ») est rappelée dans
chaque énoncé. Calibrage CE2 : côtés 2–15, périmètre ≤ ~50 ; figures à l'échelle
(triangle isocèle, L cohérent) ; quadrillage ≤ 6×6, périmètre 8–20.

**`mes-perimetre-cotes` au CM1 (#754).** Seule des trois leçons à être `calibrated`
(les deux autres restent CE2) ; `label` neutre « Je calcule avec le périmètre »,
`labelNiveau` CE2 « Je calcule le périmètre » (inchangé) / CM1 « Je calcule un périmètre
ou une longueur », consigne par niveau (`consigneParNiveau`). Générateur `cotesFactCm1`,
dans son propre module **`maths/perimetre-cm1.ts`** (`perimetre.ts` garde la déclaration
des trois leçons, le CE2, et réexporte les noms que les tests y importent) :
côté manquant d'un polygone à côtés entiers (25 %, trapèzes, quadrilatère convexe,
maison, rectangle à coin coupé ; un côté marqué « ? », que l'énoncé appelle « le côté
marqué d'un point d'interrogation » ; P ≤ 120), largeur d'un rectangle sans
figure (25 %), figure en L à angles droits codés avec un côté horizontal et un vertical
non cotés (25 %), côtés égaux **codés** (15 %) et leur inverse, un côté « ? » à déduire du
périmètre (10 %). Le cas « côté d'un carré ou d'un triangle équilatéral, périmètre donné »
de l'avis pédagogique n'est pas repris, ni avec figure ni en texte seul (relecture #754) :
le critère 5 lit tout item inverse sans figure exploitable comme « longueur N » et attend
P/2 − N. L'étayage CM1 tient en trois étapes (plafond du gate) : l'astuce du côté sans
mesure (côtés marqués pareil, petits côtés d'en face) passe dans la règle.
`renderPolygoneCote` gagne cinq options **désactivées par défaut** (CE2 octet pour
octet), déclarées dans `core/figures/cotes.ts` : `enrichi` (placement enrichi, posé par
les figures CM1), `marques` (petits traits d'égalité par côté, plus courts que sur les figures
planes), `anglesDroits` (carré de codage par sommet), `desc` (description accessible) et
`libelle` (nom accessible de l'item : mesures dans l'ordre du tour, « côté inconnu »
jamais « ? », côtés sans mesure, côtés codés égaux, angles droits ; construit par
`libelleFigureCm1`). En rendu enrichi, les cotes passent du côté extérieur d'après l'aire
signée, reculent quand le coin de leur texte frôlerait le trait ou les traits d'égalité
(côté oblique), et deux cotes qui se gênent (coin rentrant d'un L aux petits côtés, ou une
cote sur un carré d'angle droit) cherchent la place la plus proche de l'habituelle, sans
quitter la zone où elles se lisent comme celles de leur côté. Le placement seul ne suffit
pas sur un L dont un côté intérieur ne mesure que 3 ou 4 cm sur une grande figure (une
vingtaine de pixels) : sa cote tombe plus près du milieu du côté voisin que du sien, ou sur
la cote voisine. Le **générateur** le garantit donc : `cotesLisibles(points, labels, opts)`
(`core/figures/cotes.ts`, pure) rejoue le placement du rendu et refuse une figure dont
une cote est au moins aussi près du milieu d'un autre côté que du sien, ou dont deux cotes
se chevauchent. `figureEnLCm1` retire alors (environ 5 % des L) ; les trois autres familles
à figure appellent le même garde-fou, jamais déclenché à ce jour. Le CE2 ne l'appelle pas.
**Tous les retirages sont bornés** (50 essais pour le L, 200 pour les autres), puis une
**figure de secours** fixe et lisible : la génération finit même si l'aléa est figé
(`Math.random` constant, où chaque essai rejoue le même tirage). Les quatre secours sont
exposés par `itemsDeSecoursCm1()` (`figureEnLDeSecours()` pour le L) pour qu'un test les
vérifie. Le problème inverse tire son gabarit directement parmi les trois qui s'y prêtent
(isocèle, cerf-volant, trapèze isocèle) ; les sept gabarits codés sont une fonction chacun
(`GABARITS_CODES`) (#754).

#### `maths/aire-perimetre.ts` (#253, CM1)

leçon **« Aire et périmètre »** (`mes-aire-perimetre`, Grandeurs et mesures,
`levels: ['cm1']`, **hors sprint**), QCM mono-réponse (`lecon-qcm.ts`) sur quadrillage.
**100 % comptage, ZÉRO formule** (pas de `L × l`, réservé CM2) : l'aire se compte en
**carreaux** (unité non conventionnelle, **jamais « cm² »** — ni annonce « 1 cm de côté »),
le périmètre en **côtés de carreaux** (comme `mes-perimetre-quadrillage`). Figures ≤ 6×6,
rectilignes (rectangle ou L) — sauf la **comparaison**, bornée à ≤ 5×5 (taille de case
commune aux deux figures d'une paire). **Pool** (comparaisons minoritaires ~25 %) : compter l'aire
seule (choix = nombres, **distracteur = le périmètre** de la même figure), rappel du
périmètre seul, **vrai/faux** sur l'aire OU le périmètre d'une même figure, et **comparer
deux figures** (« même aire ? » / « même périmètre ? », `renderQuadrillagePaire`) — paires
choisies pour attaquer la **confusion aire ↔ périmètre** (même aire ≠ même périmètre).
**Grammaire visuelle** (`renderQuadrillage` mode `aire`/`perimetre`) : grille visible sur
fond teinté = compter des **cases** ; trait corail épais = compter des **côtés**. Réponses
**calculées et stockées** à la génération (comptage), jamais recalculées au check.

### Géométrie

#### `maths/geometrie.ts` (#100)

**2 leçons** de « Géométrie » (figures planes),
clientes du moteur SVG. `geo-figures-reconnaitre` — identification **visuelle** :
nommer une figure affichée (`renderFigurePlane`) ou compter les figures d'une forme
dans une scène (`renderSceneFigures`) ; deux modes (#69) `qcm` (conseillé, écran) et
`saisie` (on écrit le nom / le nombre, fiche imprimable). `geo-figures-proprietes` —
propriétés et vocabulaire (nombre de côtés, angles droits, côtés égaux) en **QCM
textuel** (mono-mode, sans figure). Calibrage CE2 (avis pédagogique + designer) :
figures carré/rectangle/triangle/triangle rectangle/losange/cercle (pas le
parallélogramme comme réponse) ; carré incliné ≤ 40° (jamais 45° = indécidable vs
losange), losange à diagonales inégales ; scène ≤ 6 figures, réponse 1–4, monochrome
(la couleur n'est pas un indice) ; propriétés sans inclusion (« un carré est-il un
rectangle ? ») ni double négation. **« Clique sur les rectangles » (multi-sélection)
hors périmètre pour CETTE leçon** (son runner QCM reste mono-réponse) — un runner
multi-sélection existe désormais (#253, `ui/lecon-qcm-multi.ts`, cf. [Rendu &
interactions](ui.md)), mais réservé à la leçon CM1 `geo-cm1-figures-proprietes`
(`maths/figures-proprietes.ts`, plus bas).

#### `maths/cercle.ts` (#102)

leçon **« Le cercle »** (`geom-cercle`, Géométrie),
deux modes `qcm` (conseillé) / `saisie`. Trois familles : rayon → diamètre (d = 2 r),
diamètre → rayon (r = d / 2) et vocabulaire (centre / rayon / diamètre). Le cercle
SVG (`renderCercle`) met en évidence le segment concerné (coté pour le calcul, « ? »
pour le vocabulaire). Calibrage CE2 : rayon **2–20**, distracteurs = confusion
rayon/diamètre (×2 oublié/ajouté).

**CM1 (#754) — le cercle et le disque.** Surfacée au CM1 (niveaux dérivés, mappée à
part au catalogue) ; `labelNiveau` CM1 « Le cercle et le disque », consigne par niveau.
Aucun item CE2 n'est repris. **QCM** : situer un point d'après sa distance au centre
(40 % ; rayon 3–30, sur le cercle 35 % / à l'intérieur 35 % / à l'extérieur 30 % ; 30 %
des énoncés donnent le diamètre, le point étant alors souvent entre rayon et diamètre),
cercle **ou** disque (20 % : quatre énoncés à varier, « le centre fait-il partie… ? »,
distance au centre d'un point du cercle), rayon ↔ diamètre avec un rayon **21–50** (40 %).
Les choix de position sont « à l'intérieur, sans toucher le cercle » / « sur le cercle »
/ « à l'extérieur » (jamais « dans le disque » : un point du cercle y est aussi),
empilés (`choicesEmpilees`), avec une `explication` qui compare la distance au rayon
(« plus petite que le rayon », « égale au rayon », « plus grande que le rayon ») ; consigne
CM1 « Réponds aux questions. ».
**Saisie** : rayon ↔ diamètre (60 %), distance d'un point du cercle (15 %), le mot
« cercle » ou « disque » à écrire (25 %) ; situer un point reste au QCM, donc absent de la
fiche imprimée (la fiche suit le chemin de la saisie). Ni π, ni
longueur du cercle, ni compas.
**Rejet écrit (relecture impression, décembre 2026)**, à ne pas re-remonter : imprimer
« situer un point » sur la fiche CM1 en QCM à cocher. La fiche et l'écran de saisie
partagent le tirage sans mode, et l'écran se choisit sur le type d'un seul item tiré :
mêler des QCM à ce tirage enverrait au hasard la saisie sur un écran QCM. Le point se
travaille en QCM à l'écran ; la fiche garde rayon ↔ diamètre, distance et cercle/disque. `renderCercle` accepte un nom de centre (`centre: 'O'`),
absent au CE2.

#### `maths/solides.ts` (#103)

**2 leçons** de Géométrie (schémas SVG générés, pas
d'images statiques). `geo-solides-reconnaitre` — nommer un solide affiché en
perspective (`renderSolide`), modes `qcm` (conseillé) / `saisie` (« pavé » accepté
pour « pavé droit »). `geo-solides-proprietes` — propriétés **mémorisées** en QCM
textuel (sans figure). Calibrage CE2 (avis pédagogique) : 6 solides (cube, pavé
droit, cylindre, cône, pyramide, boule) ; comptage **exact réservé aux polyèdres**
(cube/pavé 6 faces, 8 sommets, cube 12 arêtes ; pyramide 5 faces / 5 sommets) ;
cylindre/cône/boule **jamais comptés** (ambigu) → propriétés qualitatives (« roule »,
« une pointe », « 2 disques »). **Hors périmètre** : compter faces/arêtes/sommets sur
le dessin 3D (faces cachées).

#### `maths/geometrie-cm1.ts` (#242)

**6 leçons** de Géométrie **CM1** (contenu **additif**, ids `geo-cm1-*`, `levels: ['cm1']`
— le **CE2 est gelé**, ces leçons ne touchent pas les banques/plages de `geometrie.ts` et
`solides.ts`). **Figures planes** : **« Je reconnais les triangles »** (`geo-cm1-triangles`,
qcm/saisie — équilatéral / isocèle / rectangle / quelconque, figure tirée **de** la réponse →
quand la réponse est « isocèle » on dessine un isocèle **franc**, jamais d'ambiguïté
équilatéral/isocèle), **« Les propriétés des triangles »** (`geo-cm1-triangles-prop`, QCM
textuel ; les choix d'une question de **côtés égaux** ne mêlent jamais « équilatéral » et
« isocèle » → pas d'inclusion), **« Je reconnais les quadrilatères »** (`geo-cm1-quadrilateres`,
qcm/saisie — carré / rectangle / losange / **parallélogramme** comme réponse à part entière ;
**aucune inclusion**, rotation 0° pour le parallélogramme). **Solides** : **« Je reconnais les
solides »** (`geo-cm1-solides`, qcm/saisie — les 6 solides CE2 + le **prisme**), **« Polyèdre
ou non ? »** (`geo-cm1-polyedre`, QCM — le contenu le plus **structurant** : faces planes ⇒
polyèdre cube/pavé/pyramide/prisme, surface courbe ⇒ non cône/cylindre/boule) et **« Compter
faces, arêtes et sommets »** (`geo-cm1-solides-comptage`, QCM **DE MÉMOIRE**, **sans figure** et
**uniquement sur les polyèdres** — jamais « compte sur le dessin », qui n'a pas les arêtes
cachées). Distracteurs = **vraies formes** / valeurs voisines réelles. Ordre pédagogique
`math.cm1` (#208) : figures planes avant solides, triangles (quelconque en contre-exemple)
avant quadrilatères, parallélogramme en dernier des planes, solides reconnaissance →
polyèdre/non-polyèdre → comptage. Cliente du moteur SVG : triangles particuliers et prisme
ajoutés à `core/figures/` (module `polygones.ts`, cf. [Logique pure](core.md)). **Codage des figures (#326)** : les
deux leçons de reconnaissance de figures planes (`geo-cm1-triangles`, `geo-cm1-quadrilateres`)
passent `codage: true` au renderer → les figures portent leur codage géométrique (carrés d'angle
droit, tirets de côtés égaux, longueurs/largeurs distinguées par un double tiret), attendu B.O.
2025. Le codage est **opt-in** : il **rend la reconnaissance équitable** (losange vs
parallélogramme, carré vs losange ne sont plus indécidables « à l'œil ») sans curer les
distracteurs, et **n'affecte que le CM1** — le CE2 partage le moteur mais ne demande pas le
codage, ses figures restent non codées.

#### `maths/figures-proprietes.ts` (#253, CM1)

leçon **« Reconnaître une figure par ses propriétés »** (`geo-cm1-figures-proprietes`,
Géométrie, `levels: ['cm1']`, **hors sprint**). On montre une figure **NON nommée** avec son
**codage** (`renderFigurePlane`, `codage: true` + `parallelisme: true`, répertoire partagé) et
on juge des propriétés **directement lisibles** sur ce codage. **INVARIANTS** (pédagogue) :
**jamais** de nom de figure dans un énoncé/une proposition (« est un carré… » interdit →
réintroduirait l'**inclusion**, écartée deux fois dans le projet) ; **jamais** de propriété
**non codée** (les **diagonales** sont exclues) ; pas de double négation (affirmations
positives). Familles de propositions livrées : **au moins un angle droit** (carré de codage),
**côtés de même longueur / au moins deux de longueurs différentes / au moins deux égaux**
(tirets), **côtés opposés parallèles** (chevrons `›` / `»`, **quadrilatères seulement** — jamais
proposé sur un triangle), **nombre de côtés** (dénombrable). **Répertoire** : les 4
quadrilatères réguliers + les 4 triangles (dont `triangleQuelconque`) + un **`quadrilatereQuelconque`**
ajouté au moteur (#253, aucun angle droit / côté égal / côté parallèle → **aucune marque** ;
c'est le contre-exemple indispensable de « côtés opposés parallèles », sans lui toujours vrai
sur le pool). Table de vérité du parallélisme : carré / rectangle / losange / parallélogramme =
**vrai**, quadrilatère quelconque = **faux**. **Deux modes** : `qcm` **(recommandé, défaut)** =
**vrai/faux mono-propriété** sur `lecon-qcm.ts` (choix Vrai/Faux à positions stables) ; `coche`
**(non recommandé)** = **multi-sélection** « coche toutes les propriétés qui sont vraies » sur
`lecon-qcm-multi.ts` (exactement 4 propositions, ≥ 1 vraie **et** ≥ 1 fausse, nombre de vraies
varié 1→3, jamais « côtés opposés parallèles » sur un triangle ; **tout-ou-rien**, réponse
`correctes` **stockée**). _À faire valider (rendu)_ : rectangle/parallélogramme portent
**deux marques par côté** (tiret d'égalité + chevron) — densité assumée, à confirmer sur petite
figure (designer).

#### `maths/symetrie-axiale.ts` (#201)

leçon **« Le miroir magique »** (`geo-symetrie-axiale`,
Géométrie), **reconnaissance seule** (jamais tracer, attendu CE2). QCM mono-mode mêlant
trois formats : amorce « a-t-elle un axe ? » (oui/non), « ce trait est-il un axe ? »
(oui/non, avec le **piège diagonale-du-rectangle**, source de vérité `AXES`/`axeEstDeSymetrie`),
et le cœur (~60 %) « quel est le reflet ? » — **choix QCM riches** (`choicesView`, #200) :
chaque proposition est une **scène cliquable** (figure de départ + miroir + image), où l'image
est le vrai reflet, un **glissé** (translation) ou un **tourné** (demi-tour). Distracteurs et
scène complète par choix validés par le pédagogue (l'enfant **vérifie le pliage**, il n'imagine
pas le reflet). Reflet calculé par réflexion **exacte** des points (`renderSymMiroir` /
`renderSymImage`). **Exclue du sprint chronométré** (tâche visuo-spatiale). _Accessibilité_ :
comme l'horloge ou les solides, c'est une **tâche purement visuelle** — le format « quel reflet ? »
n'est **pas résoluble au lecteur d'écran** par conception (verbaliser l'orientation donnerait la
réponse) ; publics servis = clavier et basse vision (figures agrandies, libellés positionnels).

**CM1 (#754) — les axes de symétrie.** `calibrated` (CE2 byte-identique, piège de la
diagonale compris) ; `labelNiveau` CM1 « Les axes de symétrie ». Deux formats, aucun reflet :
« combien d'axes ? » (65 %, choix fixes 0 à 4 ; 0 axe 25 %, 1 axe 25 %, 2 axes 25 %,
3 axes 10 %, 4 axes 15 % ; jamais de cercle ni de figure à plus de 4 axes) et « le trait
en pointillé est-il un axe ? » (35 %, dont les **vraies** diagonales du rectangle (non) et
du losange (oui)). Figure dédiée `symAxes` (`renderSymAxes`, `core/figures/symetrie.ts`) :
dix polygones aux proportions franches, tournés (l'axe n'est pas toujours vertical), un
trait facultatif (`diag02`, `milieux13`, `sommet2`…). La réponse est **calculée** sur les
sommets (`nombreAxesForme`, `traitEstAxe`, par réflexion des sommets), jamais lue dans une
table, et ce calcul suppose une figure **convexe** (toutes les formes du répertoire le
sont). Lettres et étoiles (facultatives selon l'avis) non reprises. *Rejet écrit (relecture
accessibilité #754)* : la description de la figure ne dit pas où sont les axes ni combien
il y en a ; elle donnerait la réponse (exception d'exercice, WCAG 1.1.1).

#### `maths/angles.ts` (#202, extension CM1 #252)

leçon **« Les angles »** (`geo-angles`, Géométrie), **calibrée par niveau** (#225,
combinateur `calibrated` { ce2, cm1 } ; niveaux dérivés au catalogue). **QCM mono-mode**,
cliente du moteur SVG (`renderAngle` / `renderAnglePair` / `renderAngleNomme`).

**CE2 (inchangé, byte-identique).** Six familles d'énoncés (`genAngle`) selon une
pondération (Oui/Non ≤ 45 % / 3 termes ≥ 55 %) : reconnaître l'angle droit (Oui/Non),
**comparer** à l'angle droit (plus petit / égal / plus grand), puis **nommer** (aigu /
droit / obtus, avec une **bulle d'aide** `.angle-aide`). Calibrage (programme 2025,
avis pédagogue + designer) : jugement **à l'œil, SANS degrés** (aigu ~30–60°, obtus
~115–150°, marge nette autour de 90° ; zone indécidable ~80–100° et quasi-plats >170°
bannis) ; le **carré de codage** est posé d'office sur tout angle droit ; orientations
variées (bissectrice). Champ `explication` après réponse.

**CM1 (#252) — comparer DEUX angles entre eux + notation** (`genAngleCM1`, la vraie
nouveauté du niveau, le CE2 ne comparant qu'à l'angle droit ; pondération ≈ 45/25/15/15) :
**`plusOuvert`** (« quel angle est le plus ouvert ? », QCM « Angle A » / « Angle B »,
majoritaire), **`egaux`** (« ces deux angles sont-ils égaux ? », Oui/Non), **`notation`**
(voir ci-dessous) et **`nommer`** en appoint (réutilise `genNommer`, consolidation
aigu/droit/obtus). `plusOuvert`/`egaux` affichent deux angles côte à côte via
**`renderAnglePair(a, b, labels)`** (`FigureSpec` `anglePair`), chaque cadran étiqueté
**A / B** hors du SVG (lettre + `aria-label`, jamais info par la seule position ni la
seule couleur). Écart d'ouverture **NET** (≥ 25°) garanti quand la réponse en dépend
(loyal à l'œil, sans rapporteur). **Piège pédagogique** : la **longueur des demi-droites**
(`AngleSpec.ray`) varie par angle → le plus ouvert a parfois les traits les plus courts
(« la taille du trait n'est pas l'ouverture »). Vocabulaire unifié sur « ouverture ».

**Notation « angle AÔB »** (`notation`, B.O. 2025 §2.5) : figure d'UN angle aux **trois
points nommés** (**`renderAngleNomme(spec, points)`**, `FigureSpec` `angleNomme`) — un
point marqué à chaque extrémité + le sommet ; les lettres de points sont des `<text>` SVG
(**seul** cas où `<text>` est admis sur une figure d'angle : ce sont des NOMS, pas des
cotes/degrés — l'invariant « aucune mesure affichée » tient). Question « quel point est
le sommet de l'angle XŶZ ? », le sommet **au milieu** coiffé du circonflexe ; l'enfant
**désigne** la lettre (QCM, pas de saisie du Ô). Sommet tiré dans {A,E,I,O,U} (formes
précomposées **Â/Ê/Î/Ô/Û**), points extérieurs dans un pool **disjoint** de consonnes →
la notation varie (le sommet n'est pas toujours O). Toutes les réponses **STOCKÉES**.
Insérée dans `ORDRE_LECONS.math.cm1` en clôture du cluster géométrie. Mesure au
rapporteur (degrés) toujours **différée**.

### Résolution de problèmes

Catégorie `math-problemes`, **6 leçons** de structure (`maths/problemes.ts`, plus 2 leçons
CM1 de proportionnalité décrites plus bas, `maths/proportionnalite.ts`), une par structure de
Vergnaud, dans l'ordre du concret à l'abstrait : **« Parties et tout »**
(`math-prob-composition`), **« Gagner ou perdre »** (`math-prob-transformation`),
**« Des groupes égaux »** (`math-prob-multiplication`), **« Partager et grouper »**
(`math-prob-partage`), **« Comparer (plus ou moins) »** (`math-prob-comparaison`) et
**« Problèmes en deux étapes »** (`math-prob-deux-etapes`). Énoncés **générés par
gabarits** (positions d'inconnue variées, pièges « mots-clés » loyaux et minoritaires,
calibrage CE2 : additifs ≤ 1000, multiplicatifs dans les tables, division exacte).
Mono-mode, réponse(s) numérique(s), **exclues du sprint** (`isProblemeLesson`). Jouées
par le runner dédié `ui/lecon-probleme.ts` (cf. [Rendu & interactions](ui.md)).

**Extension CM1 décimale (#255).** Les **4 structures à une seule sous-question**
(composition, transformation, multiplication, comparaison — pas « Partager et
grouper », ni « Problèmes en deux étapes ») déclarent `levels: ['ce2','cm1']` sur leur
`ExerciseType` (dérivés au catalogue comme les autres leçons multi-niveaux) et sont
**rouvertes au CM1 avec des nombres décimaux « à une étape »** : argent en euros
(centimes en interne) et mesures au dixième (m/kg/L). `generate` branche lui-même sur
`opts.level` : niveau absent/`ce2` → chemin CE2 **inchangé** (byte-identique) ; `cm1` →
tirage ~50 % entier (chemin CE2, pièges « mots-clés » compris) / ~50 % décimal
**loyal** (aucun piège sur la variante décimale). L'arithmétique décimale reste
**entière** en interne (centimes/dixièmes) ; la division par 100 ou 10 n'intervient
qu'au tout dernier moment pour produire la réponse `number`. **« Partager et
grouper »** (quotient décimal = programme CM2) et **« Problèmes en deux étapes »**
(hors périmètre « à une étape ») restent **CE2-only**. Les 4 ids sont insérés en
clôture de `ORDRE_LECONS.math.cm1` (réinvestissement, après les décimaux et les
mesures CM1). Le repli texte du bilan/de la fiche (`catalog.ts`), la correction par
étapes en révision (`corrigerEtapesProbleme`, `ui/lecon-probleme.ts`, #466 — la révision
monte désormais le board complet plutôt que ce repli) et la réponse révélée en cas
d'erreur dans le runner de leçon affichent tous la valeur mise en forme par
**`attenduEtapeTexte`** (`core/probleme-etapes.ts`, #542, cf. [Logique pure](core.md)) :
virgule française pour une mesure, mais **deux décimales dès qu'il y a des centimes,
aucune sur un montant entier** pour l'argent (`4,50 €`, jamais `4,5`), la sous-question
déclarant son unité plutôt que la laissant se deviner à l'inspection de la valeur.

> Recalibrage par **branchement manuel** sur `opts.level`, pas par le combinateur
> `calibrated` — voir [Niveaux scolaires](niveaux-scolaires.md#modules).

**Proportionnalité CM1 (#258).** Deux leçons **CM1-only** (`maths/proportionnalite.ts`,
`PROPORTIONNALITE_LESSONS`, rangées dans la même catégorie `math-problemes` par
`core/catalog.ts`), sur des moteurs **existants** (aucun nouveau runner ni `type`
d'`Exercise`), insérées dans `ORDRE_LECONS.math.cm1` juste après « Des groupes égaux »
(programme CM1 §5 : identifier, puis résoudre) :
- **« Est-ce proportionnel ? »** (`math-prob-proportion-identifier`) : QCM Oui/Non sur une
  banque figée de situations chiffrées, étayage « 2 fois, 3 fois plus ? ». **Exclue du
  sprint** (devinable à 50 %). Les mots de liaison (« chaque », « même », « de plus »…) et
  de contenu (carré, aire, taxi, cinéma, pommes…) sont **croisés** entre Oui et Non pour
  qu'aucun ne devienne un indice ; chaque famille est d'un seul côté, ce que le type
  garantit (`oui()` / `non()`).
- **« Problèmes de proportionnalité »** (`math-prob-proportion-resoudre`) : runner
  « problème », **une** sous-question, linéarité **multiplicative** (un couple connu, ×k ou
  ÷k) ou **additive** (deux couples connus, somme ou différence), jamais combinées. Garde-fous
  tenus par les tests : **×2 exclu** (k de 3 à 10 : l'addition répétée y donne le même
  nombre), **valeur ≠ quantité** (sinon l'erreur additive « reporter l'écart » tombe juste),
  **aucune quantité égale à 1** (le passage par l'unité, CM2, n'est ni donné ni suggéré),
  et **constance énoncée** (« tous… ont le même prix », « toujours la même recette ») dans
  chaque énoncé. Réponses calculées puis **stockées** à la construction, banques figées
  (aucun aléa à l'import). Étayage : règle seule.

*Limite assumée (avis pédagogue).* Un item à **deux couples connus** relève toujours de la
procédure additive : la présence de deux couples peut donc **annoncer** l'addition. Les items
à deux couples dont **un seul sert** relèvent de la procédure mixte, **CM2**, et restent
hors périmètre.

*Rejet écrit (relecture qualité #258)* : les deux banques cohabitent dans un seul fichier de
données (`maths/proportionnalite.ts`, ~1 150 lignes de données, sans fonction longue). On ne
le scinde pas tant qu'il reste sous ~1 500 lignes ; au-delà, ou si une troisième banque
arrive, on l'éclate en `proportionnalite-identifier.ts` / `proportionnalite-resoudre.ts`,
sur le modèle des deux fichiers de test.

*Rejet écrit — pas de tableau de proportionnalité (critère 10).* Aucune des deux leçons ne
propose de **tableau de proportionnalité**, ni à remplir ni à lire. Source : la ressource
eduscol « Résoudre des problèmes de proportionnalité au cycle 3 » : « Les tableaux de
proportionnalité ne doivent pas être conçus comme des objets d'enseignement ; [...] les
opérations à réaliser pour résoudre un problème de proportionnalité au cycle 3 ne doivent pas
se faire par un raisonnement sur des lignes ou des colonnes d'un tableau mais uniquement sur
des cardinaux ou des grandeurs. » (issue #258). Mécanisme de **contournement** :
sur une grille du type « 2, 4, 6, 8 / 3, ?, 9, ? », l'enfant complète en **répétant l'écart
entre** les nombres visibles (une suite numérique) sans jamais relier les deux grandeurs ; la
réussite ne prouve rien. Raison technique : le widget multi-cellules existant (tableau de
conversion, `ui/lecon-tableau.ts`) ne s'y prête pas. Le raisonnement porte donc sur des
quantités **nommées** (« 4 cahiers », « 10 € »), jamais sur des lignes ou des colonnes ; un
test (`tests/proportionnalite-identifier.test.ts`, critère 12) refuse toute figure ou grille
dans les items. À ne pas re-remonter en relecture.

Le journal encadrant d'une sous-question de ces problèmes porte l'**énoncé complet** (cf.
[Logique pure](core.md), `enonceEtapeLisible`) : sans les données, un adulte ne distingue
pas une erreur de calcul d'une erreur de raisonnement.

### Organisation et gestion de données

Catégorie `math-donnees` (icône `table`), **2 leçons CM1-only** (`maths/donnees.ts`,
programme 2025 §4.1 « lire et interpréter les données ») de **LECTURE de données en
saisie chiffrée** : **« Je lis un diagramme en barres »** (`donnees-barres-lire`) et
**« Je lis un tableau à double entrée »** (`donnees-tableau-lire`). Ce sont de **simples
exercices `text` portant une `figure`** (variants `FigureSpec` `diagrammeBarres` /
`tableauDonnees`, moteur `figures/graphiques.ts`) : **aucun runner ni `exerciseKind`
dédié**, ils routent vers le chemin de saisie générique du catalogue et sont **corrigés
par `checkNumerique`** (réponse = valeur d'une barre lue sur l'axe / d'une cellule au
croisement ligne × colonne). Mono-mode (pas d'écran de choix de mode) avec une
`ExerciseType.consigne` propre (« Lis le diagramme en barres… » / « Lis le tableau… »,
en-tête de fiche + « Écouter »), **exclues du sprint** (`excludeFromSprint`, comme
aire-perimetre : lecture de figure + énoncé, incompatible avec le chrono). Générateurs
déterministes (petites valeurs ≤ 50, pas d'axe ∈ {1, 2, 5, 10} pour que les sommets
tombent pile sur une graduation avec 4-6 graduations, 4-6 barres, 3-4 colonnes ×
3-4 lignes ; banque de prénoms/objets pour varier, élision « de » → « d' »). La catégorie n'ayant
de leçons qu'en CM1, elle affiche **« Bientôt disponible »** sous un profil CE2
(automatique). Les 2 ids sont insérés dans `ORDRE_LECONS.math.cm1` juste après la
droite graduée entiers (la lecture d'une hauteur sur un axe gradué prolonge « lire une
valeur sur une graduation »).
