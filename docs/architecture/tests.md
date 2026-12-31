[← Architecture Ludaskia](../ARCHITECTURE.md)

# Tests

## Tests unitaires (Vitest)

Le dossier `tests/` regroupe une **trentaine de fichiers** `*.test.ts` (Vitest), un par
domaine (`ordre-pedagogique`, `niveau`, `mesures`, `level-combinators`, `encadrant-stats`…),
`logic.test.ts` couvrant le cœur historique. Ils importent directement les modules de
`src/core/` (et quelques-uns de `src/ui/`) et couvrent la **logique pure** (génération,
persistance, récompenses, profils), pas le rendu DOM. L'environnement DOM/`localStorage`
est fourni par `happy-dom`.

L'état des modules ES étant un singleton, un `beforeEach` reproduit la fraîcheur
de l'ancien runner : `localStorage.clear()`, rebranchement du hook
(`setOnDataWrite`), remise à zéro de l'état du module `items`, puis
`initProfiles()`. **Lancer `npm test` après toute modif de logique.**

### Harnais d'invariants du catalogue (#410)

`tests/catalogue-invariants.test.ts` balaie **tout** `getAllLessons()` et éprouve,
pour chaque leçon et chaque niveau déclaré, un socle d'invariants communs à tout
`ExerciseType` : `generate()` ne lève pas, `genLessonItem()` (le point d'entrée
catalogue, y compris le math hérité `bilanQ`) produit une réponse non vide, le
round-trip `checkItemAnswer(item, réponse canonique)` — et chaque forme
équivalente déclarée — est accepté, un QCM contient bien la réponse dans ≥ 2 choix
sans doublon, et le générateur n'est pas figé sur un unique item. Le pilotage se
fait sous des graines variées via **`fast-check`** (devDependency, property-based)
et `withSeed` (#41) : un échec nomme la leçon (`$id`) et affiche, grâce au
shrinking de fast-check, la graine minimale qui reproduit le problème.

Ce socle est **générique** : ajouter une leçon n'impose pas de réécrire ces
vérifications à la main, mais reste soumis aux tests **spécifiques** à sa propre
logique (cf. les fichiers dédiés existants — `fractions.test.ts`,
`mesures.test.ts`…) et à sa spec e2e si elle est visuelle.

**Linter métier — typographie des réponses attendues (#578).** Le même harnais
refuse toute réponse générée (`answer`, `answers`) qui porte une apostrophe
typographique (`’`), une espace insécable hors séparateur de milliers, un double
espace, ou une espace en tête/fin — sur les **deux** chemins éprouvés, donc pour
tous les niveaux et tous les modes. Seule la règle de l'apostrophe garde la
**correction** : `normalizeText` ne replie pas `’` vers `'`, donc une réponse
attendue qui en contient est incorrigible dès qu'un enfant la saisit au clavier.
Les trois autres verrouillent la **forme affichée** (réponse révélée, corrigé
imprimé, journal d'erreurs de l'espace encadrant). Exemption documentée : l'espace
fine U+202F **entre deux chiffres** reste légale — c'est le séparateur de milliers
de `formatNombre`, et le mode « tuiles » de la numération stocke volontairement sa
réponse groupée pour qu'elle corresponde au libellé de la tuile. Le texte
**affiché** (énoncés, explications) n'est pas concerné : il est lu, pas tapé.

**Hors périmètre, volontairement** : le plancher « 50-100 items distincts par
banque » n'est **pas** mécanisable en gate. Environ la moitié du catalogue produit,
par conception, moins de 50 items distincts (conjugaison = un verbe × un temps =
6 formes, ~4 types de triangles…), et rien ne distingue automatiquement ces
leçons-là d'une banque simplement trop courte. Ça n'en fait pas une exigence
réservée à quelques familles : c'est la **cible de toute banque dont la notion
permet de l'atteindre** (vocabulaire, homophones, mais aussi banques de phrases de
grammaire et toute liste d'items rédigés à la main). Seules les leçons dont la
notion borne elle-même le nombre d'items distincts y échappent.

### Gates de l'impression et des consignes (#777)

La version papier ne se voit presque jamais (personne n'imprime en développant), donc ses
défauts durent : quatre gates la tiennent, avec l'agent `relecteur-impression` pour ce qui
exige de regarder la feuille (`npm run apercu:impression`, cf. [Outillage](outillage.md)).

- **`tests/impression-gate.test.ts`** — balayage de **chaque leçon × chaque niveau qu'elle
  couvre × quelques graines**, sur de vrais documents (`buildPrintableDOM` : un bilan de 3
  questions et une fiche, chacun avec corrigé) : (19) aucun **geste d'écran** (verbes de
  `tests/gardes-gestes.ts`, partagés avec `impression-libelles.test.ts`) ni marqueur
  technique dans le texte imprimé, hors contenu cité entre « » et libellés de choix ;
  (20) chaque question a de **quoi répondre** ; (21) un titre « jusqu'à N » ne coiffe aucun
  nombre supérieur à N ; (22) le **corrigé** reprend les mêmes questions, dans le même
  ordre, chacune avec sa réponse. Une exception à (19) s'écrit par (leçon, radical, raison).
  Chaque détecteur a ses **témoins** sur un rendu fabriqué (un cas à signaler, un voisin à
  laisser passer).
- **`tests/impression-libelles.test.ts`** — libellés et consignes **propres au papier**
  (`labelImpressionLecon`, `consigneEcrite`), repli d'un « relier » (`repliAppariement`),
  plages CM1 (`num-decompose-10000`), repli du groupe nominal (`ancre`).
- **`tests/impression-couverture.test.ts`** — chaque format que le catalogue produit a une
  entrée non vide dans `FORMES_IMPRIMEES` (`src/core/impression-couverture.ts` ; le
  `Record` sur l'union `Exercise` fait déjà échouer `typecheck` pour un format sans entrée).
- **`tests/consignes-gate.test.ts`** — **toute leçon déclare une consigne d'action à chaque
  niveau** (lue par `consignePourNiveau` ; un repli générique « Complète. » ne compte pas).
  Helpers de déclaration : `avecConsigne`, `consigneParNiveau`. Il ne juge pas la justesse
  de la consigne (checklist de `conventions-redaction.md`).

**Mémoire, mesuré (22/10/2026)** : sous happy-dom, `querySelectorAll` retient environ
**2,5 Mo par document parsé**, jamais rendus ; sur ~2 000 documents le processus tombe à
court de tas. Un gate qui balaie le catalogue **parcourt donc l'arbre à la main** (sur
`classList`, sans sélecteur CSS) et fait **un seul balayage** qui ne garde que les fautes
(des chaînes). À reproduire pour tout nouveau gate de ce type.

### Gate du texte parlé du sprint (#630)

`tests/sprint-tts-gate.test.ts` garde l'invariant du bouton « Écouter » ajouté au
sprint : **toute** question tirable par le mode doit donner quelque chose à lire à
voix haute. Deux leçons du catalogue sont délibérément **muettes**
(`parle: ''` — homophones, participes en `-é`/`-és`/`-ée`/`-ées`, où l'entendre
donnerait la réponse) ; rien ne liait mécaniquement « énoncé muet » à « exclue du
sprint » avant ce gate, `estEligibleSprintHorsNiveau` ne regardant pas `parle`. Il interroge
donc le **prédicat réel** du tirage (`estEligibleSprintHorsNiveau`, `core/catalog.ts`) et le
**générateur réel** de la question (`genSprintQuestion`, `core/sprint-item.ts`) —
pas une liste recopiée à la main, qui aurait divergé au premier format ajouté — et
échantillonne **40 tirages par (leçon, niveau)** éligible : la mutité peut ne
toucher qu'une partie des tirages d'une banque (seuls quelques items portant
`parle: ''`), un tirage unique la manquerait une fois sur deux. Deux témoins
prouvent que le gate a des dents (il resterait vert par construction sans eux) :
un énoncé à `parle` vide rend bien un texte parlé vide, et les deux leçons muettes
assumées restent bien hors du pool. **Ce qu'il ne prouve pas** : que le bouton est
réellement greffé à l'écran, ni qu'il parle — c'est l'objet d'`e2e/sprint-ecouter.spec.ts`.

### Gate statique du journal d'erreurs (#580)

`tests/erreurs-journal-gate.test.ts` fait respecter la règle « pas de correction sans
sa capture » (#391) au lieu de la laisser à la mémoire de qui écrit le code. Il lit les
fichiers de `src/ui` comme du **texte** (pas de DOM, pas de rendu — quelques
millisecondes) et exige que chaque module correctif importe `capterErreur` : tous les
`src/ui/lecon-*.ts`, plus `session.ts`, `sprint.ts`, `revision.ts`, `ortho-runner.ts`
et `revelation-neutre.ts`. Les exceptions sont **écrites dans le test avec leur
raison** (`lecon-du-jour.ts` et `lecon-runner-shared.ts` ne corrigent rien ;
`lecon-passer.ts` journalise par délégation à `revelation-neutre.ts`, ce qu'un test
dédié vérifie), et le test rejette une exception devenue caduque — un module exempté
qui se met à capturer doit sortir de la liste.

Un dernier test croise la convention de nommage avec l'**aiguillage réel** : chaque
`runLeconXxx` appelé dans `navigation.ts` doit venir d'un module du périmètre. Un
runner branché sous un nom hors convention échoue au lieu de passer inaperçu.

**Ce que ce gate ne prouve pas** : que l'appel est au bon endroit, avec un énoncé
lisible et un `lessonId` (sans l'un des deux, `capterErreur` ignore l'entrée en
silence). C'est l'objet de la table de couverture ci-dessous.

### Couverture du journal par format d'exercice (#581)

Le gate précédent travaille au niveau **module** ; celui-ci travaille au niveau
**format d'exercice**. `e2e/journal-couverture.ts` déclare, pour chaque `type` de
l'union `Exercise` (`src/core/exercise.ts`), une leçon d'exemple, le mode joué et le
**geste** qui produit une erreur — source unique de deux vérifications :

- `tests/journal-couverture.test.ts` (Vitest) est le **gate**. Un format sans entrée
  fait échouer le build **deux fois** : à la compilation (la table est typée
  `Record<Exercise['type'], …>`, et l'import depuis `tests/` la fait entrer dans le
  programme TypeScript alors que `e2e/` n'est pas dans `tsconfig.include`) et à
  l'exécution, par relecture du source. Le test confronte en plus chaque entrée au
  catalogue réel : la leçon existe, le mode est déclaré, et elle produit bien **ce**
  format sous 24 graines — sans quoi une leçon renommée laisserait une entrée qui
  rassure sans rien couvrir. Une exception doit s'écrire (`{ couvert: false, raison }`)
  et sa raison être substantielle ; il n'y en a aucune aujourd'hui.
- `e2e/journal-couverture.spec.ts` est la **preuve par l'usage** : une seule spec
  paramétrée (la suite tourne en `workers: 1`, un fichier par format coûterait cher)
  qui joue chaque entrée dans le navigateur et vérifie le round-trip complet. Elle
  verrouille ce qu'aucune analyse statique ne voit : la capture a lieu **au bon
  moment**, avec un énoncé lisible (sinon l'entrée est ignorée en silence, donc zéro
  carte côté encadrant) et des réponses **non vides des deux côtés** — une entrée
  « Réponse attendue : » suivie de rien ne dit rien au parent.

**Rejet écrit (#802, relecteur-qualite)** : la table ne déclare qu'un exemple par format,
et l'entrée `qcmMulti` reste `geo-cm1-figures-proprietes`. La variante liste
(`math-multiples-2-3-5`) n'y est pas ajoutée : son journal (une entrée par nombre en cause,
« Valider » et « Je ne sais pas », jeu libre et séance partagée) est joué par
`e2e/multiples.spec.ts`, avec énoncé et deux réponses non vides.

C'est ce fichier qui porte les round-trips de correction ; `erreurs-encadrant.spec.ts`
ne garde que l'**affichage** (regroupement, période, tri, dépliage) plus les deux
scénarios hors couverture-par-format (seuil détaché, révision espacée).

**Énoncé d'une étape de problème (#258, critère 8).** Une erreur sur une étape porte
l'énoncé suivi de la sous-question. Les cinq sites qui la journalisent (jeu libre faux et
« je ne sais pas », séance partagée, révision faux et passé) passent par la fonction pure
`enonceEtapeLisible`, testée en Vitest (`tests/erreur-representation.test.ts`), et
`e2e/proportionnalite.spec.ts` joue les deux chemins du jeu libre. *Rejet écrit (relecture
qualité #258)* : pas de spec dédiée par chemin restant (séance partagée, révision). Ils
appellent le même helper, et la couverture par format ci-dessus vérifie déjà qu'ils
journalisent un énoncé non vide. Une spec de plus par chemin dupliquerait la preuve sans en
apporter.

**Un format peut porter plusieurs entrées, une par GESTE distinct (#716).** Chaque
`CouvertureFormat.entrees` est un TABLEAU depuis l'origine, pas une entrée unique : un
même `type` d'`Exercise` peut être produit par deux mécaniques d'écran différentes, et
c'est le cas depuis que « Repère le groupe nominal » (mode `segment`) partage le format
`clicMot` avec les sept leçons « clique sur le mot » historiques (mode `clic`) sans en
partager le geste — délimiter un bloc par ses deux bornes plutôt que cocher des mots un
par un. Les deux tests paramétrés (`it.each(ENTREES)`) tournent déjà sur l'ensemble des
entrées d'un format, donc rien à changer côté gate : une entrée de plus s'ajoute au
tableau et suit le même contrôle que les autres. Ce qui en dépend, en revanche, c'est le
gate de couverture des MODES (#598, ci-dessous) : il lit chaque `mode: '…'` de la table
tel quel, donc un geste neuf réutilisant l'id de mode du geste historique serait réputé
couvert par la spec de l'autre — c'est précisément pour l'éviter que l'id de mode d'un
geste neuf doit être PROPRE (cf. [Contenu & leçons](contenu-et-lecons.md)).

### Voix des libellés : tu à l'enfant, vous à l'adulte (#586)

`tests/voix-libelles-gate.test.ts` tient la part **mécanisable** de la convention #278
(cf. [Conventions rédactionnelles](conventions-redaction.md)) : pas de tutoiement dans
`**/encadrant*.ts`, pas de vouvoiement ailleurs. Le basculement tu → vous est, avec le
retrait du vert de marque, le signal de rupture « on a quitté l'espace de l'enfant » ; un
« votre » égaré l'abîme sans rien casser.

C'est le seul gate **heuristique** du lot, et sa forme découle de cet aveu :

- **Pronoms et possessifs seulement, jamais la conjugaison.** L'impératif d'un écran
  enfant (« Choisis », « Clique ») est lexicalement indistinguable d'autre chose. Le
  défaut qui a motivé #278 — un titre posé par l'interface mais rédigé à la première
  personne — relève du jugement et n'est **pas** attrapé ; l'étendre pour l'attraper
  reviendrait à écrire un correcteur grammatical.
- **`src/data/` hors périmètre, mesure à l'appui** : 47 occurrences de « vous/votre/vos »
  y vivent, toutes légitimes (leçons de conjugaison, pronoms sujets, phrases de
  grammaire). Ce sont des contenus d'exercice, pas la voix de l'interface — les inclure
  demanderait 47 exceptions, et un gate à 47 exceptions ne garde plus rien.
- **Les commentaires sont retirés** avant analyse : le dépôt discute abondamment la
  convention dans ses commentaires, et les lire comme des libellés punirait exactement le
  bon réflexe.
- **Un littéral qui vaut exactement un pronom est écarté par une RÈGLE**, pas par une
  exception : sans sujet ni verbe, il n'y a personne à qui parler. C'est ce qui dispense
  d'exempter la liste des six personnes de la conjugaison.
- **Les exceptions sont ancrées sur un littéral ET sur un compte.** Excuser un fichier
  laisserait passer la faute suivante au même endroit ; excuser un littéral sans compter
  laisserait absorber une occurrence de plus glissée dans le même bloc. Vérifié par
  mutation : ajouter « Tes » dans le bloc déjà excusé fait échouer le compte.

Deux exceptions aujourd'hui, quatre occurrences : l'espace encadrant **cite** un libellé
enfant entre guillemets (« ce que tu connais déjà »), et « Un mot pour les parents »
(`ui/tour.ts`, #330) est une **seconde surface adulte** hors espace encadrant — nuance que
la mesure a fait apparaître, et que la convention mentionne désormais.

### Libellés cités par le guide parents et la vitrine (#599)

`tests/libelles-cites-gate.test.ts` s'attaque à la surface la plus périssable du dépôt.
`guide.html` décrit des parcours en citant des libellés entre guillemets français
(« allez dans Français, puis Orthographe, puis "Les dictées de mots" »). Un bouton renommé
rend ces phrases **fausses** sans rien casser, et l'écart ne se voit qu'au moment où un
parent cherche un bouton qui n'existe plus.

Les deux pistes suggérées par l'issue ont été **écartées après mesure** :

- « restreindre aux citations dans `<strong>` » : sur les 56 `<strong>` du guide, **un
  seul** contient une citation — le `<strong>` sert à l'emphase, pas à marquer un libellé.
  Le filtre aurait couvert 1 citation sur 22.
- « vérifier que la chaîne existe dans `src/` » : trop faible pour les mots courts.
  « vous », « dys », « arbre », « vent » se trouvent tous dans `src/` sans rapport avec un
  libellé — un gate qui les valide rassure sans rien garder.

Trois choix à la place :

- **Les commentaires HTML sont retirés** avant extraction. Les en-têtes du guide et de la
  vitrine documentent leurs arbitrages en citant abondamment : **19 des 41** citations du
  dépôt vivent là. Un commentaire n'est pas une promesse faite au lecteur.
- **Chaque citation restante doit être classée**, en libellé d'interface (vérifié contre
  `src/`) ou en citation de langue (avec sa raison). C'est le cœur du gate : le classement
  ne peut pas s'automatiser — « à revoir » est un état affiché, « il a du mal en
  conjugaison » est une phrase de parent — mais l'**oubli** de classer, si. Une citation
  ajoutée demain ne peut plus passer inaperçue.
- **La présence d'un libellé se prouve par sa POSITION** : il doit terminer le texte d'un
  élément ou la valeur d'un attribut (`>Mes listes<`, `aria-label="Écouter"`). La règle
  passe sur les 15 libellés actuels et réduit fortement le bruit — « Fiche » tombe de 10
  fichiers à 1, et ce fichier est bien celui que le guide décrit.

Éprouvé par mutation, l'**élargissement** d'un libellé est bien attrapé (« Mes listes » →
« Mes listes de mots », « Fiche » → « Fiche à imprimer »). Ce qui passe encore : le
**déplacement** (le libellé existe, mais plus là où le guide l'annonce — le parcours n'est
pas vérifié) et le renommage d'**un** porteur quand il y en a plusieurs.

### Couverture du figeage post-réponse par runner (#543)

Même forme que #581. `e2e/figeage-couverture.ts` (table, importée par Vitest : aucun
`expect`, `import type` seulement de `@playwright/test`) déclare, par **module de runner**
qui emprunte le chemin de révélation, un geste jusqu'à un bouton de validation cliquable.
`tests/figeage-couverture-gate.test.ts` est le **gate** : un module de `src/ui/` qui appelle
`revelerSolution(` ou `figerScene(` sans entrée fait échouer `npm test` ; le QCM de
leçon, sans « Je ne sais pas », est exigé nommément et porte `sansRevelation`. Le même gate
tient l'unicité du geste (critère 1) : chaque runner de leçon déclaré appelle
`figerQuestion(`, la révision `figerCarte(`, et aucun runner ni binder ne désactive plus
lui-même ses éléments. `e2e/figeage.spec.ts` joue chaque entrée par les **deux** chemins et
mesure le figeage. `tests/figeage.test.ts` et `tests/figeage-geste.test.ts` éprouvent
`figerScene` lui-même. Le gate garde la déclaration et l'unicité, pas la qualité du figeage.
**Rejet écrit** : la spec e2e recopie la liste des épargnes (`EPARGNES`) au lieu de
l'importer. C'est voulu : importée, elle suivrait le code et un retrait d'épargne ne ferait
plus rougir le critère 9.

### Couverture e2e par surface de rendu (#598)

`tests/couverture-e2e-gate.test.ts` fait respecter « pas de fonctionnalité visuelle sans sa
spec » (CLAUDE.md), qui ne tenait jusque-là qu'au réflexe de qui écrivait le code.

**Le choix de la maille décide de tout.** Sur ~170 ids de leçon, 47 seulement apparaissent
en dur dans un `gotoHash` de spec : un gate « une spec par leçon » demanderait une centaine
d'exceptions et mourrait sur son propre critère. C'est aussi la mauvaise unité — une 172ᵉ
leçon de vocabulaire sur un moteur déjà couvert ne risque rien ; un runner neuf, si. Trois
surfaces, énumérables et petites :

- **Les modes** (`type.modes`, #69) — une poignée d'ids dans tout le catalogue (treize au
  moment d'écrire ces lignes, #711 lot 4 y ayant ajouté `virgule`), tous couverts, zéro
  exception. Le compte est indicatif et se périme : l'inventaire du gate est **dérivé du
  catalogue** à chaque exécution, il n'est jamais recopié ici. C'est le trou que le CLAUDE.md
  nommait explicitement : la table de #581 ne
  déclarant qu'**un** mode par format, rien ne garantissait que le second mode d'un type
  soit joué un jour. Un mode compte comme couvert s'il est cliqué
  (`.mode-btn[data-mode="…"]`) dans une spec, ou déclaré dans la table de #581.
- **Les runners** (`src/ui/lecon-*.ts`, 13 fichiers) — dix sont aiguillés par
  `navigation.ts` selon le type d'exercice, donc couverts via leur type. Les trois autres
  (`lecon-du-jour`, `lecon-passer`, `lecon-runner-shared`) portent chacun une **signature
  CSS** que le test exige de retrouver **à la fois dans le module** (sinon la preuve ne
  prouve rien) **et dans au moins une spec** (sinon le runner n'est pas exercé).
- **Les types** — **délégués** à la table de #581, qui fait mieux qu'un scan de texte :
  typée `Record<Exercise['type'], …>`, elle casse la compilation sur un type neuf, et sa
  spec paramétrée *joue* chaque entrée. Ce gate ne la recopie pas, il **vérifie que la
  délégation est réelle** : chaque type aiguillé par `navigation.ts` doit y avoir son
  entrée. En reconstruire une version par scan aurait donné une garde plus faible avec
  l'apparence du contraire.

Le critère « exclure les specs qui amorcent tout le programme via `leconsDuNiveau()` » est
satisfait **par construction** : aucun signal de couverture ne vient d'une énumération d'ids
de leçon, seulement de gestes ciblés. Un test le vérifie tout de même, en refusant qu'un
mode n'ait pour seuls témoins ces quatre specs.

Détail appris en éprouvant le gate par mutation : la présence d'une signature se teste **au
token près** (`lqcm-progress-lab(?![\w-])`). En simple sous-chaîne, renommer
`.lqcm-progress` restait « prouvé » par `.lqcm-progress-lab`.

**Ce qu'il ne prouve pas** : que la spec soit bonne. Un `data-mode` cliqué sans rien vérifier
derrière satisfait le gate ; il garde l'**existence** d'un chemin e2e par surface, la
profondeur du round-trip restant l'affaire de `e2e/journal-couverture.spec.ts`.

**Une mention ajoutée à une ligne existante n'a, elle, aucun gate (#536, rejet écrit.)**
Ce gate accroche sur des surfaces **structurelles** : un id de mode, un type d'`Exercise`,
un runner. Le champ `capFranchi` de « Travaillé récemment » (cf. [Espace
encadrant](espace-encadrant.md)) n'en crée aucune — même composant, même route, un champ
optionnel de plus sur une structure déjà rendue. Rien de mécanisable n'attrape « une
mention ajoutée à une ligne existante doit avoir sa spec e2e » ; un gate textuel cherchant
la classe `.enc-trav-cap` se contournerait par un simple renommage. Contrepartie posée en
**checklist** plutôt qu'en test : une ligne dans le prompt de `relecteur-qualite`
(`.claude/agents/relecteur-qualite.md`).

### Nom accessible des champs de réponse (#577)

`tests/champs-libelles.test.ts` balaie le catalogue et exige qu'aucun `<input class="ans…">`
d'une fiche ne parte **sans `aria-label`** — un champ anonyme est annoncé « zone de saisie »
par un lecteur d'écran, et axe le classe `critical`. Ce balayage vaut mieux qu'un scan axe
seul : celui-ci ne visite que **9 vues** échantillons, et c'est le gate qui a trouvé la
leçon `math-decomposer-multiplication`, qui construit ses champs à la main hors de
`renderItem` et n'était couverte par aucune vue scannée.

Il verrouille aussi ce qu'axe **ne sait pas voir** : huit champs tous nommés « signe de
comparaison » satisfont la règle `label` sans rien résoudre. Les tests exigent donc que les
champs d'une même fiche se **distinguent** (conjugaison : un pronom par champ ; comparaison :
les deux nombres comparés). Cf. `nomChampReponse` dans [Cœur logique](core.md).

### Parité du nom accessible entre les trois tâches d'orthographe (#640, suite de #577)

`tests/ortho-taches-libelles.test.ts` couvre un angle mort du gate précédent : celui-ci
balaie les champs `class="ans…"` du rendu de FICHE (`core/items.ts`), alors que les trois
tâches d'orthographe (`ui/ortho-taches.ts`, #640) montent leur propre champ
(`class="ortho-input"`), hors de son périmètre. Défaut attrapé : `renderMotCache` portait
`aria-label="Écris le mot"` EN DUR, alors que `renderDictee` adaptait déjà en « Écris le
verbe » sur une cible conjuguée (#261) — un enfant au lecteur d'écran entendait donc « Écris
le mot » sur une tâche de conjugaison, sans rien pour s'en apercevoir (la consigne visible,
elle, était déjà correcte). L'assertion porte sur le NOM ACCESSIBLE du champ, pas sur une
formulation figée, et sur la PARITÉ entre les trois marches — balayage piloté par
`ORDRE_MODES` : une quatrième marche ajoutée à l'escalier y entre d'elle-même.

### Préfixe `ludaskia_` des clés de stockage (#597)

`tests/cles-stockage-gate.test.ts` lit `src/` comme du texte. Le préfixe n'est pas une
préférence de nommage : `appKeys()` filtre sur lui, donc c'est **lui qui décide** qu'une
donnée entre dans l'export de sauvegarde du parent et disparaît avec le profil supprimé.
Une clé hors convention fonctionne pourtant parfaitement — `lsGet`/`lsSet` la préfixent par
le profil comme les autres — si bien que l'oubli ne se voit qu'au moment où un parent
restaure une sauvegarde amputée, des mois plus tard.

Deux filets qui se rattrapent l'un l'autre :

- **Les déclarations** — toute constante nommée comme une clé (`*_KEY`, `CLE_*`, listes
  `CLES_*`) doit valoir un littéral préfixé. Attrape la clé écrite hors convention avant
  même qu'elle soit branchée. S'en tenir au suffixe `_KEY` aurait laissé passer
  `CLE_GLOBALE` et `CLES_PROFIL`, qui sont exactement des clés de stockage.
- **Les sites d'appel** — le premier argument de chaque appel aux huit helpers de
  `storage.ts` doit se ramener à une clé conforme : littéral préfixé, ou constante
  conforme mentionnée dans l'expression (`uuid + '/' + STARS_KEY`). Attrape la clé écrite
  en dur au vol, que le premier filet ne voit pas.

Deux détails de méthode qui font la différence entre un gate et une illusion de gate :

- **Les indirections sont listées avec une PREUVE.** Là où la clé passe par une variable
  locale ou une fonction constructrice (`runsKey`, la boucle de `engagement.ts`, les clés
  issues d'`appKeys()`), l'exception porte une expression régulière que le fichier doit
  encore satisfaire. Réécrire `runsKey` sans le préfixe fait tomber la preuve : le silence
  ne gagne pas par défaut.
- **Le gate vérifie sa propre raison d'être.** Un test relit `appKeys()` et exige qu'il
  filtre toujours sur `ludaskia_`. Si ce filtre change, ce n'est plus la même convention
  qu'on garde, et mieux vaut relire le gate que le laisser vérifier une règle morte.

Le seuil anti-liste-vide est double (≥ 30 clés, ≥ 60 sites d'appel) : un scan cassé rendrait
sinon le gate vert en n'examinant plus rien.

### Échappement HTML par construction (#614)

Cinq fichiers, cinq niveaux.

`tests/html-positions-gate.test.ts` attrape deux fautes de rendu qui compilent
proprement, passent ESLint et passent les tests unitaires : une interpolation à une
position que le gabarit **refuse** (elle lève, donc l'écran ne se rend plus) et du
**balisage écrit en chaîne** (il sera échappé et lu en clair par l'enfant). Il garde
aussi la frontière du moteur de figures — chaque point d'entrée doit être marqué
`brut()` à l'appel (cf. [Rendu & échappement](rendu-et-echappement.md)).

Deux choix de méthode y sont structurants. Il interroge le **typechecker**, pas les noms :
une première version reconnaissait les fabriques par leur nom (`html`, `attribut`,
`brut`…) et criait sur **45 sites sains**, faute de savoir que `ttsAttr(…)` ou
`marqueCase(…)` rendent déjà un fragment — un gate qui se trompe trois fois sur quatre
finit contourné. Et il rejoue `analyserPositions`, **la fonction du moteur**, plutôt
qu'une copie de l'automate qui divergerait au premier changement. Coût ~3 s, en
environnement `node`. Anti-liste-vide : ≥ 300 gabarits et ≥ 1000 interpolations examinés.

**Il tenait autrefois une troisième faute — le fragment sorti de son gabarit —, et
elle a fui en production** (release `v2026.08.28`) : cinq sites affichaient
« [object Object] » (résultat du sprint, résultat de toute leçon, pastilles du
« programme du jour »). Le détecteur ne testait que la forme `a + frag` (`PlusToken`)
; le motif réel de ces cinq sites était l'accumulateur `extra += html\`…\``
(`PlusEqualsToken`) — un seul jeton d'écart, et rien ne vérifiait que ce détecteur
détectait encore quelque chose : sur un arbre sain, un détecteur troué rend le même
vert qu'un détecteur correct. La classe a donc migré, en plus large, vers le fichier
suivant ; son numéro reste **vacant** dans [Rendu & échappement](rendu-et-echappement.md),
qui cite les classes par numéro — renuméroter ferait mentir ces renvois. Trois autres
sites (runner QCM de leçon, deux écrans de révision) affichaient le mot `html` nu,
une forme que `html-positions-gate` n'avait jamais eu vocation à voir : c'est une
détection entièrement nouvelle, pas un trou dans une détection existante.

`tests/fuites-gabarit-html-gate.test.ts` reprend la classe migrée en mieux : **exhaustif
sur `src/`** par construction (là où l'e2e n'échantillonne que quelques écrans),
**typé** (il attrape `x += fabriqueUnFragment()`, qu'aucune regex ne voit), et
couvrant `+`, `+=`, gabarit non balisé, `.join()`, `String()`, `.toString()` — plus la
seconde forme, nouvelle : un jeton technique (`html`, `balisage`…) resté collé dans le
balisage **statique** du gabarit, comme le mot « html » nu avant le backtick fermant
en production. ~3-4 s au `npm test`.

Sa particularité, et c'est la leçon de l'incident : il est **vérifié contre un
échantillon fautif** tenu dans un fichier virtuel (jamais écrit sur le disque,
jamais compilé ni linté par le projet), qui rejoue les deux formes — témoins
légitimes compris (un lien `guide.html` coupé par une interpolation, un fragment
joint par `joindre()`) — et exige que le détecteur les signale **toutes**, sans
faux positif. Cette auto-vérification a servi dès l'écriture : elle a démasqué une
première version qui ratait un jeton collé juste après un nœud texte. Sans elle, un
trou dans ce détecteur serait, à nouveau, indiscernable d'un arbre sain.

**Rejet écrit** — les deux gates construisent chacun leur programme TypeScript sur
`src/`, et cette duplication ne sera **pas** factorisée. Elle se limite à la lecture
du `tsconfig` et au filtrage des racines ; au-delà, les deux constructions divergent
pour de bon : le second a besoin d'un `host` qui sert un **fichier virtuel** (celui de
l'échantillon fautif), que le premier n'a pas, et leurs aides de type ne se recouvrent
pas non plus. Un helper partagé devrait donc porter le cas le plus complexe pour deux
sites d'appel : il coûterait plus qu'il ne rapporterait. Consigné ici pour qu'un
troisième gate du même genre ne rouvre pas la question sans trace.

`tests/html-injection-balayage.test.ts` prend le problème par l'autre bout : au lieu
d'une liste de caractères choisie à la main (donc ceux auxquels l'auteur a pensé), il
balaie les codes **1 à 255** plus les espaces Unicode, sur les trois positions, et laisse
l'**analyseur DOM** juger — « la balise porte-t-elle encore exactement un attribut, avec
la valeur d'origine ». Cette forme a trouvé son premier défaut à l'écriture : l'attribut
non quoté échappait par une **table** de sept caractères avec un repli `?? c`, alors que
la regex qui la pilotait capturait bien plus large ; le repli ne rattrapait rien, en
silence. Ses trois **contrôles négatifs** ne sont pas décoratifs : ils vérifient que
l'oracle sait voir une injection quand on la laisse délibérément passer, sans quoi le
balayage passerait tout aussi bien si l'analyseur ne voyait rien du tout.

`tests/html-gabarit.test.ts` éprouve le **contrat du gabarit** `html`
([Rendu & échappement](rendu-et-echappement.md)), position par position : texte,
valeur d'attribut quotée, valeur d'attribut NUE (où l'espace suffit à ouvrir un
attribut voisin, ce que `escapeHTML` seul laisserait passer), URL (schéma
`javascript:` / `data:` **refusé**, pas échappé — le danger n'y est pas dans les
caractères). Plus la composition : un `SafeHtml` traverse sans **double
échappement**, un tableau se joint, `false` / `null` / `undefined` rendent du vide.

`tests/echappement-chemins-sensibles.test.ts` prend la chaîne complète, de la donnée
au fragment rendu, sur les quatre chemins que l'issue nommait : nom de profil, valeur
de tuile saisie par l'enfant, libellés de leçon, `aria-label`. Il lit le **DOM
produit**, pas la chaîne : « l'élément `<img>` n'existe pas » dit ce qui compte, là où
un test sur la chaîne se satisferait d'un `&lt;` obtenu par hasard. Ces chemins étaient
déjà échappés avant #614 — c'est le point : la conversion ne devait rien dé-échapper.

Côté e2e, `e2e/echappement-rendu.spec.ts` (11 tests) ferme le risque symétrique,
invisible aux gates statiques : un fragment **doublement** échappé ne casse ni la
compilation ni un sélecteur, il s'affiche simplement en clair à l'enfant. La spec lit
le TEXTE VISIBLE de neuf familles de rendu et refuse toute ouverture de balise, plus
« [object Object] » et le mot `html` nu — marques des deux oublis symétriques. Le
**chevron seul** n'est pas testé, délibérément : les leçons de comparaison affichent
« 3 < 5 ». Elle n'en couvrait que quatre (fiche, runner à widget, espace encadrant,
sprint) quand les huit sites ci-dessus ont fui en production : aucun n'était sur les
six écrans qu'elle traversait alors, malgré un en-tête qui nommait déjà les deux
symptômes cherchés. Cinq tests de plus depuis, un par écran qui avait réellement fui
(runner QCM de leçon — question et résultat —, résultat du sprint, « programme du
jour », révision QCM et problème) : c'est la limite propre à un gate par
échantillon, qui ne prouve que les écrans qu'il visite.

La règle ESLint, elle, vit dans `eslint.config.js` et exige que toute affectation à
`.innerHTML` ou `.outerHTML`, et tout second argument d'`insertAdjacentHTML`, soit de
la forme `X.balisage`.

### Séance partagée par lien (#734)

Gardes détaillés dans [Liens partagés](liens-partages.md).

Côté enfant (PR 2) : `tests/partage-passage.test.ts` (Vitest : préparation et refus,
capture lisible, statuts, seuil de 60 %, premier passage figé et son stockage, plafond
`MAX_PASSAGES_GARDES`, critère 26 par instantané du stockage) et
`e2e/partage-seance.spec.ts` (Playwright, liens fabriqués par `e2e/partage-fixtures.ts`
avec le vrai encodeur : dérogation assumée à « pas d'import de `src/` dans une spec », comme
`journal-couverture.ts`). Trois gardes existants sont adaptés :
`couverture-e2e-gate` lit désormais l'aiguillage dans la table `RUNNERS` de
`navigation.ts` ; `revision-marche-due` (critère 22, « une bonne réponse = un point »)
déclare l'exception `addXP(XP_PARTICIPATION)` de `passage.ts` (participation fixe, sans
lien avec les bonnes réponses) ; `contraste-tokens` garde le couple `--cat-partage` sur
`--paper` (segment du graphe d'activité, 3:1).

- `tests/partage-gate.test.ts` : (1) les clés des tables `exercices.ts` / `figures.ts`
  sont **exactement** celles des unions `Exercise['type']` et `FigureSpec['kind']`, lues
  dans le **source** (il survit à un `as`, un `Partial<>` ou un `@ts-expect-error` posé
  sur la table) ; (2) **aller-retour de tout le catalogue** : chaque leçon × niveau ×
  mode proposable, trois tirages à graines fixes, encodés puis décodés, doivent revenir
  identiques (comparés après `JSON.parse(JSON.stringify(…))`, l'attendu figé **avant**
  l'encodage). Un générateur qui assemble sa `figure` ou son `choicesView[].html` à la
  main y rougit. Les échecs sont collectés et signalés en une assertion, une ligne par
  combinaison.
- `tests/partage-references.test.ts` : un **lien de référence commité** par format, qui
  doit décoder à l'identique. Le code est commité, jamais régénéré par le test. Un rouge
  se traite par une nouvelle `VERSION_FORMAT`, pas en recopiant un code neuf.
- `tests/securite-liens-gate.test.ts` : la règle ESLint voit `outerHTML` et
  `insertAdjacentHTML` (extraits lintés avec la configuration réelle, sous `src/ui/` et
  `src/core/`), et la CSP de `app.html` est présente, bien placée et sans
  `'unsafe-inline'`. Chaque détecteur a ses témoins (un cas refusé, un cas accepté).
- `e2e/csp.spec.ts` : la CSP **mord** pour de vrai (une injection brute ne s'exécute
  pas et le navigateur relève une violation `script-src*`), sur le serveur de dev
  **et** sur le build de production.

Côté encadrant (PR 3) : `tests/partage-composition.test.ts` (garantie `preparerPassage`,
niveau explicite, bilans express/complet/favori, libellé), `tests/partage-envois-crees.test.ts`
(plafond, entrées corrompues, refus du stockage), `tests/partage-import.test.ts` (ce qui
entre dans le profil et rien d'autre, doublon, import défait si le stockage refuse,
`profilCorrespondant`, `creerProfilImporte` sans changer le profil actif),
`tests/ecritures-par-uuid.test.ts` (les trois primitives qui écrivent dans un profil par
UUID : `journaliserErreursFor`, `recordActivitePartageFor`, `passageJoueIci`),
`e2e/partage-encadrant.spec.ts` (composer, retrouver, lire, importer ; chaînes fiche et
bilan de bout en bout, sur de vrais liens) et `e2e/partage-encadrant-suite.spec.ts` (bilan
favori, changement de profil consulté, libellé refusé, retrait d'un envoi, « Voir le suivi »,
bascule du panneau d'import, aucune modale d'accueil sur un lien partagé). `e2e/a11y-axe.spec.ts` couvre deux vues de
plus (onglet Envois, vue d'un résultat) et `e2e/encadrant-onglets.spec.ts` compte
maintenant **5** onglets. `voix-libelles-gate` admet la vue de résultat comme **troisième
surface adulte** ; `contraste-tokens` garde `--field-line` sur `--paper` pour `.enc-input` /
`.enc-select-niveau` (leur bordure passe de `--line` à `--field-line`) et `--admin-accent` sur
`--paper` en non-texte.

Runners en séance partagée (PR 4) : `tests/partage-runners-passage.test.ts` (Vitest :
`preparerPassage` rend `runner: { type, mode }` pour un envoi d'un seul type runner, refuse
`format` un envoi mêlé, jamais de `runner` pour une fiche ou un bilan ; `modesEnvoyables` /
`niveauxEnvoyables` ; garantie « envoyable ⇒ composé, préparé, joué dans le bon runner » sur
tout le catalogue), `tests/widgets-juste.test.ts` (`juste()` de chaque widget : même verdict que
`verify()` sans rien figer, rangée vide ou incomplète refusée, `AppariementController.liberer()`,
`liensLisibles` / `pairesErreur`), `e2e/partage-runners.spec.ts` (un format par runner : trois
questions juste / fausse / « Je ne sais pas », aucun verdict avant la fin, résultat et journal ;
double clic sur « Valider », quitter en cours, premier passage et entraînement) et
`e2e/partage-runners-chaine.spec.ts` (créer, jouer, lire, importer, par format).
`tests/runner-partage.test.ts` (bloc de décision et enchaînement communs), `tests/tableau-lecture.test.ts`
(verdict et relecture d'un tableau, virgule posée, groupement de la réponse donnée comme
l'attendue). QCM sans trou d'une fiche ou d'un bilan en boutons radio : `tests/qcm-fiche.test.ts`
(rendu écran / impression / QCM à trou, libellés lisibles, balayage du catalogue : la bonne
réponse est le seul choix juste), `tests/qcm-fiche-session.test.ts` (radio → champ caché, marque
rattachée au groupe), `tests/champs-libelles.test.ts` (un champ caché n'est exempté de nom que
s'il a son groupe de choix nommé) et `e2e/bilan-qcm.spec.ts` (QCM sans trou rejoué dans la séance
partagée : révélation du libellé, journal ; les gestes « changer de radio après correction »,
reprise d'un radio coché et défilement vers l'erreur n'existent plus depuis #777, le parcours
les porte). **Bilan en parcours (#777)** : `tests/bilan-parcours.test.ts` (tirage, découpage en
parties, correction, verdict, phrases à compteur), `-recap`, `-reprise`, `-ecran` ;
`e2e/bilan-parcours.spec.ts` (une question par écran, parties, correction en fin de partie,
récapitulatif), `bilan-parcours-suivi.spec.ts` (crédit unique, journal par partie, reprise,
programme du jour) et `bilan-parcours-a11y.spec.ts` (focus nommé, annonces, Entrée bloquée,
modales de récompense après le récapitulatif).
Dictées envoyées (PR 5) : `tests/partage-dictees.test.ts` (format avec `lecon` facultatif et
borné, `preparerPassage` d'une dictée, `composerDictee`, libellé de repli
`libelleOrthoIntrouvable`) et `tests/partage-dictees-sources.test.ts` (`motDicteeDepuis`,
dictées prédéfinies, `motsDicteeListe` : mots puis verbes, `ecartes`, `nonConjugues`, rien
d'écrit dans le stockage). Deux gates absorbent le nouveau module :
`erreurs-journal-gate` (`dictee-partage.ts` entre dans `NOTES_POUR_LA_SEANCE` : il note ses
erreurs dans la réponse rendue à la séance, que `partage-seance.ts` journalise) et
`couverture-e2e-gate` (une spec doit jouer la dictée partagée). `e2e/partage-dictees.spec.ts`
(séance de l'enfant : un mot à la fois, sans voix, voix perdue) et
`e2e/partage-dictees-chaine.spec.ts` (encadrant et chaîne créer, jouer, lire, importer).
`contraste-tokens` garde `--warn-text` (« Texte d'alerte ») sur les six thèmes.
Les schémas, le codec, la capture et le tirage ont leurs tests unitaires
(`tests/partage-codec`, `-schemas`, `-resultat`, `-tirage`). `tests/recette-balisage.test.ts`
fige le balisage des trois producteurs migrés vers les fabriques à recette, comparé à la
formule d'avant la migration : la recette ne doit rien changer à ce que voit l'enfant.

### Commentaires SCSS qui avalent du code (36bf465)

`tests/scss-commentaires-gate.test.ts` répond à un défaut qui a traversé toute la chaîne
existante sans un mot : un commentaire SCSS fermé par « * / » (avec une espace) au lieu du
terminateur laisse Sass chercher plus loin, trouver celui d'un commentaire **suivant**, et avaler
entre les deux une règle CSS complète — qui cesse simplement d'exister dans la sortie. Le cas réel
(`.enc-compo-frise` dans `encadrant.scss`) passait `prettier --check` (qui avait même
**reformaté** la prose avalée, la rendant illisible sans jamais rien signaler), le build, et
`npm test`/`lint`/`typecheck`. Rien dans l'outillage ne remarquait une règle CSS qui disparaît.

**Le déséquilibre d'ouvertures/fermetures n'est PAS le signal** : le défaut d'origine était
parfaitement équilibré (deux `/*`, deux `*/`) — c'est le VOL de terminateur qui compte, pas un
comptage global.

Trois filets, sans aucune exemption à maintenir :

1. **Mécanisme.** Un commentaire fautif contient forcément le `/*` de celui dont il a volé le
   terminateur (0 faux positif sur les 911 commentaires bloc du dépôt, mesure du 26/08/2026).
2. **Contenu.** Une ligne de code reconnaissable, seule sur sa ligne, à l'intérieur d'un
   commentaire (ouverture de règle, fermeture de bloc, déclaration `propriété: valeur;`,
   directive `@include …;`).
3. **Oracle Sass.** Chaque feuille est réellement **compilée**, et les deux filets textuels
   rejoués sur le CSS produit — Sass conserve les commentaires « loud » dans sa sortie, donc une
   règle avalée s'y retrouve verbatim, à l'intérieur d'un commentaire. Ce filet ferme un trou que
   même #614 laissait ouvert : rien dans `npm test` ne compilait les feuilles avant lui.

**Ce qu'il ne voit pas**, à ne pas surestimer : « la règle existe dans le CSS produit » n'est pas
« la règle s'applique à l'élément visé ». Passent donc inaperçus un mixin plus jamais inclus, une
branche `@if` jamais prise, un sélecteur qui ne correspond à aucun HTML, et une règle écrasée plus
loin par une autre. Il ne vérifie **aucune valeur** : `flex-basis: 100%` devenu `flex-basis: 10%`
est invisible ici (domaine du e2e et de la relecture). Portée limitée aux `.scss` de `src/` : ni
le CSS inline d'`index.html`, ni celui d'un futur composant.

### Contraste AA des tokens de couleur (#576, #582)

`tests/contraste-tokens.test.ts` lit les tokens dans `base.scss`/`themes.scss` et éprouve
leur contraste WCAG **thème par thème** — les six (cinq clairs + Nuit ; « Clair-obscur »
n'est pas résolu en JS et applique la palette Nuit, déjà couverte), en quelques
millisecondes. Complète le scan axe qui, même devenu bloquant (#583), ne visite que 14 vues
et ne voit qu'**un** thème — celui rendu.

**La rampe de gris (#576)** — `--ink`, `--grey`, `--muted` sur `--paper`, `--page-bg`,
`--accent-soft` — avec deux gardes de plus, qui font la différence entre un gate utile et un
gate contournable :

- **`--muted` doit rester visiblement plus clair que `--grey`.** Sans elle, la façon la plus
  simple de faire passer le test serait d'aligner les deux tokens — ce qui supprimerait un
  niveau de hiérarchie visuelle au lieu de corriger le contraste.
- **L'opacité d'un trophée verrouillé est recalculée, pas figée.** Le test compose la couleur
  comme le fait le navigateur et vérifie le résultat ; un nombre magique (« ≥ 0,85 ») ne
  dirait pas pourquoi et se périmerait au premier changement de palette.

**La table de paires (#582)** étend le principe à tous les autres couples : ~18 paires de
**texte** (4,5:1, SC 1.4.3) et 4 paires **non textuelles** (3:1, SC 1.4.11), soit ~130 cas.
Trois choix de conception structurent la table :

- **On ne teste que les couples qu'on peut montrer du doigt.** Chaque entrée porte l'endroit
  où le couple existe vraiment dans les feuilles. Un couple plausible mais inexistant produit
  soit une garde vide, soit une dérogation à justifier — du bruit qui décrédibilise le gate.
  Deux couples ont ainsi été **écartés après mesure** : `--on-accent` sur `--admin-fill` (les
  boutons de l'espace encadrant écrivent `#fff` en dur) et `--accent` sur `--page-bg`.
- **Le décoratif est explicitement hors périmètre**, avec la raison écrite : `--line` et
  `--track` sur `--paper` (~1,2:1), `--warn-bd` sur `--warn-bg`. SC 1.4.11 ne vise que les
  composants d'interface et les objets graphiques porteurs d'information ; soumettre les
  filets aux 3:1 obligerait à tout déroger, donc à ne plus rien garder.
- **Un même couple peut relever des deux régimes.** `--accent` sur `--paper` est du texte
  (4,5:1) quand c'est un libellé et un composant (3:1) quand c'est une bordure de bouton : la
  nature fait partie de l'identité d'un cas, sinon une dérogation posée sur l'un déborde en
  silence sur l'autre.

**Le texte d'alerte a son token (décision du 10 octobre 2026).** `--warn` (4,24:1 sur
`--paper`, 3,84:1 sur `--warn-bg`) n'est plus jamais une couleur de texte : le texte ambre
passe par `--warn-text`, mesuré sur ses deux surfaces dans la table de paires. Le gate
« Texte d'alerte » de `tests/contraste-tokens.test.ts` refuse `color: var(--warn)` hors d'une
liste blanche motivée (un glyphe qu'on ne lit pas), refuse tout `#8a5200` écrit à la main
hors de la définition du token, et exige que la palette Nuit et la palette d'impression
(`print.scss`) redéfinissent `--warn-text`.

**Les dérogations s'auto-périment.** Un défaut connu mais non corrigé (#385 est le seul
qui reste ; #438, #600 et #601 sont tombés) est déclaré avec son issue et son motif, et le test correspondant est **inversé** : il
exige que le couple soit *encore* en échec. Le jour où quelqu'un corrige la couleur, `npm
test` échoue tant que l'entrée n'est pas retirée. C'est volontaire : une allow-list qui
survit à ce qu'elle justifiait finit par masquer une vraie régression.

**La palette d'IMPRESSION est vérifiée comme un miroir** de la palette claire (#601).
`print.scss` force une quinzaine de tokens en `!important` pour rétablir les couleurs claires
sur papier quel que soit le thème d'affichage — un thème Nuit rendrait un corrigé illisible.
C'est une **copie à la main**, et une copie ne suit pas sa source : elle forçait encore
`--muted: #9aa1ac`, la valeur d'avant #576, celle qui plafonnait à 2,6:1. Le token avait été
corrigé à la source, sa copie non, et rien ne pouvait le voir — le gate ne lisait que
`base.scss` et `themes.scss`. Le papier n'est pourtant pas moins exigeant que l'écran : c'est
même là que le parent lit le corrigé. Chaque token forcé doit désormais valoir la valeur
claire, et toute divergence voulue s'écrit avec sa raison (`--page-bg`, blanc sur papier —
imprimer un aplat teinté gâcherait de l'encre pour rien). Le test échoue **aussi** si une
divergence déclarée cesse d'en être une.

**La formule vit dans `tools/contrast/wcag.js`**, partagé avec l'outil interactif
`tools/contrast/contrast.mjs` (qui n'en est plus que l'habillage CLI). Celui qu'on lance pour
**choisir** une couleur et celui qui fait **échouer** `npm test` mesurent la même chose par
construction. Le module a ses propres ancres testées (21:1, 1:1, les deux gris qui encadrent
le seuil AA à un cran près) : si la formule dérive, ce sont elles qui tombent d'abord. C'est
le seul JS du programme TypeScript (`allowJs`), parce que le CLI s'exécute sans build.

### Cohérence explication ↔ drapeau d'annonce (#529)

`tests/clic-mot-annonce-cible.test.ts` tient une règle qu'aucun type ne peut exprimer :
sur le moteur « clique sur le mot », une explication qui **cite déjà** ses mots-cibles
doit porter `explicationNommeCible`, faute de quoi la région live y ajoute son « La bonne
réponse : … » et l'enfant au lecteur d'écran entend deux fois la même énumération.

Pourquoi un gate et pas une relecture : le drapeau vit dans la donnée, l'explication juste
au-dessus, et **rien ne relie les deux**. #436 l'avait posé sur les deux banques qu'elle
livrait ; les huit autres fabriques citaient leur cible sans le porter, et le défaut a
survécu jusqu'à #529 — non par inattention, mais parce que rédiger une explication et
poser un drapeau sont deux gestes séparés. Le test les rend inséparables : écrire
l'explication suffit, il réclame le drapeau.

Il vérifie les **deux sens**. Une explication qui nomme sans drapeau, c'est la double
annonce ; un drapeau sans explication qui nomme, c'est le pire des deux — se taire sur la
réponse. Piloté par le **catalogue** (`getAllLessons` × `lesson.levels`), jamais par une
liste de banques écrite à la main : une liste reproduirait exactement l'oubli dont l'issue
est faite, une banque neuve et une ligne oubliée.

Ce qu'il a fallu arbitrer pour qu'il soit juste, et qui vaut d'être gardé : la comparaison
porte sur des **mots entiers**. « or » est contenu dans « alors », « ni » dans « niant » —
une sous-chaîne naïve aurait exigé le drapeau sur des leçons dont l'explication ne dit
PAS la réponse, donc **introduit** le défaut grave que le second sens existe pour
empêcher. Insensible à la casse (« Je », « Paul » en tête de phrase), **sensible aux
accents** (« mangé » n'est pas « mange » pour une voix de synthèse), par **occurrence**
(les deux « ni », les deux mots d'un passé composé, les deux noms d'un sujet composé), et
la cible doit être **citée entre guillemets** — sans quoi la prose fixe de `noyau()`
(« nom », « groupe », « mots ») suffirait à déclarer nommée une cible qu'elle ne désigne
pas.

Deux gardes contre le test à vide : toute leçon déclarée doit être atteinte par la
sélection, et un test de **saturation** échoue si l'échantillon (1200 tirages par couple
leçon/niveau) cesse de couvrir toute la banque — le message dit alors quoi faire.

### Étayage « clique sur le mot » : ce que le panneau promet reste vrai de sa banque (#528)

`tests/clic-mot-etayage-gate.test.ts` tient deux défauts trouvés en relecture, que la règle
de sortie veut gate plutôt que correction silencieuse.

- **A. Une liste fermée dans un panneau doit suivre sa banque.** Le panneau CM1 de l'adjectif
  énumère les verbes d'état ; le gate **dérive** ceux que la banque emploie (y compris
  « avoir l'air », « demeurer ») et exige que chacun soit nommé. Le panneau suit la banque,
  jamais l'inverse.
- **B. Aucun mot d'un exemple d'étayage n'est une réponse de sa banque** (règle de #490, que rien
  ne tenait). Appliqué à **toute la famille clic-mot**, chaque couple (leçon, niveau), sur la
  banque **réellement servie** par `generate({level})` (échantillon sous graine, saturation
  vérifiée) et non sur une table écrite à la main. La règle porte sur les **mots**, pas sur la
  phrase : « Le vieux loup hurle » n'était pas dans la banque, mais « vieux » en était la
  réponse. Comparaison par radical grossier pour attraper la variante d'accord (« grandes » /
  « grands »). Frontière mécanique de « exemple » : une **citation entre guillemets « … »** ; les
  classes fermées énoncées en texte courant (sept conjonctions, neuf pronoms sujets) restent
  hors gate, exception assumée en tête de la section d'étayage de `grammaire-clic-mot.ts`.

Un troisième test exige que le panneau CM1 **montre** un exemple (phrase d'au moins trois mots)
pour chacune des deux fonctions : énoncer la règle ne suffit pas à une notion qui a un an
d'avance sur le programme. Chaque détecteur est éprouvé sur une violation **fabriquée** et un
témoin qui ne doit pas être signalé (`tests/gardes-adjectif-cm1.ts`, détecteurs partagés avec
`clic-mot-adjectif-cm1.test.ts`, eux-mêmes éprouvés par `gardes-adjectif-cm1.test.ts`).
**Ce qu'il ne prouve pas** : qu'un exemple est pédagogiquement bon, ni que l'étayage se
**dit** bien (cf. [Conventions rédactionnelles](conventions-redaction.md)).

### Découvrabilité par les moteurs — balisage des trois pages (#631)

`tests/seo-decouvrabilite.test.ts` (27 tests) éprouve le balisage SEO des trois
pages contre les **attendus de l'issue**, pas contre le code : URL canonique
absolue par page (avec la répartition assumée — vitrine et guide sur
elles-mêmes, `app.html` sur la vitrine), `meta description` propre à
`app.html`, validité et contenu de `public/sitemap.xml` (deux URL exactement,
`app.html` exclue, chaque `<loc>` correspondant à une page qui existe et se
déclare canonique), JSON-LD `WebApplication`/`FAQPage` fidèle au contenu
visible, et le critère négatif « une seule URL présentée comme page
d'accueil » (pas de doublon de canonical, pas de repli par `meta robots
noindex`).

**Le seul test qui lit le dépôt plutôt que l'issue est le critère 5** : les
classes scolaires annoncées dans le `WebApplication` (`educationalLevel`) sont
comparées à `availableLevels(getAllLessons())` — la même source que le choix
de classe au démarrage de l'application. Ouvrir l'application à un nouveau
niveau scolaire sans mettre à jour le JSON-LD de la vitrine fait donc échouer
`npm test`.

**Critère 8 (3 tests) — preuve de propriété Search Console / Bing Webmaster
Tools.** Les deux `<meta>` de vérification (`google-site-verification`,
`msvalidate.01`) doivent être présentes dans le `<head>` de la vitrine avec le
jeton **exact** (une lettre altérée ou une valeur tronquée fait échouer le
test — c'est le cas le plus vicieux, où la balise a l'air en place et ne
vérifie plus rien), chaque jeton ne doit apparaître **qu'une fois** et jamais
dans un `<script>` (aucun script n'est ajouté par cette ouverture de compte),
et aucun des deux ne doit être recopié sur `app.html` ni `guide.html`. Cf.
[Build & déploiement](build-et-deploiement.md) pour ce que ces jetons sont
(et ne sont pas) et pourquoi les retirer casserait la propriété en silence.

**Chaque règle prouve son mordant avant d'être appliquée à la page réelle** :
un gate qui ne trouve rien serait indiscernable d'un gate qui ne cherche rien,
donc chaque fonction de règle (canonical, écart de FAQ…) est d'abord soumise à
du balisage fautif fabriqué à la main — canonical relatif, canonical vers une
autre page, deux canonicals concurrents, question de FAQ oubliée — avant
d'être appliquée aux trois pages.

**Rejet écrit : le contenu des réponses de FAQ n'est pas comparé au texte
visible.** Le gate compare les **questions** (libellés exacts, inventaire dans
les deux sens, cf. critère 6 ci-dessus) mais ne vérifie du côté des
**réponses** que leur non-vacuité. Une comparaison littérale casserait sur
tout lien, tout `<strong>` et toute fusion de plusieurs `<p>` du HTML visible
absents du texte `Answer.text` — des éditions de forme, pas de fond — pour un
mauvais rapport coût/fragilité sur les 14 réponses au total, qui changent
rarement. Ce qui tient la fidélité à la place : le comptage des questions
(mécanisé, ci-dessus) et un rappel posé au point d'édition réel, en
commentaire juste avant `<div class="v-faq-list">` dans `index.html` et
`guide.html` — vérifier qu'aucune clause (renvoi, condition, exception) ne
disparaît en fusionnant plusieurs paragraphes dans une réponse JSON-LD, cf.
[Conventions rédactionnelles](conventions-redaction.md).

Cf. [Build & déploiement](build-et-deploiement.md) pour ce que ce balisage dit
(et pour les pistes écartées ou différées, consignées là-bas plutôt qu'ici).

### Contexte de séance : le défaut prudent escamote, il ne neutralise pas (#657)

`vueSeanceDuJour(now, ctx = CONTEXTE_VIDE)` et `resoudreProgramme(now, ctx = CONTEXTE_VIDE)`
ont un contexte PAR DÉFAUT, et ce défaut n'est pas neutre : il déclare qu'il n'y a rien
d'épinglé ET aucune dictée proposable, donc il **escamote** les étapes « à revoir » (#464)
et « Une dictée » (#657). Un test qui exerce une de ces deux natures doit fournir le
contexte correspondant, sinon il n'éprouve pas ce qu'il croit.

Le piège est silencieux dans un sens et bruyant dans l'autre. Mesuré pendant #657 : un
test de `seance-dictee-pool.test.ts` qui demandait deux passages de dictée voyait son
programme se déclarer **terminé à mi-chemin**, parce qu'une étape non applicable voit son
exigence ramenée à ce qui a déjà été fait (`requisJour`, règle de #498). Il a rougi, donc
il s'est signalé ; mais un test qui n'assère que le CRÉDIT d'une session (`etapesCreditees`)
serait passé sans rien dire, l'appariement ne regardant pas la disponibilité.

En production, tous les appels fournissent le contexte réel (`ui/seance.ts`,
`ui/encadrant-seance.ts`) : le défaut prudent n'existe que pour ne pas alourdir les tests
qui ne touchent ni aux épinglées ni aux dictées. C'est un compromis assumé, pas un oubli.

### Le texte narratif d'une frise se vérifie en e2e, pas en Vitest (#545)

Précédent établi deux fois désormais — la frise d'états (`friseNotionHTML`, #521) puis la frise
de composition des listes de dictée (`friseCompositionHTML`, #545) : le CALCUL (quelles cellules,
quelles dates, quel changement) est couvert en Vitest sur les fonctions pures de `core/` ; la
PHRASE réellement rendue (le récit lu par un lecteur d'écran ou affiché en clair) n'est vérifiée
qu'en e2e, sur le DOM produit par le vrai runner (`e2e/frise-composition-listes.spec.ts`,
critère 12 par exemple). Ce n'est pas un trou de couverture : dupliquer l'assertion de texte dans
les deux couches ferait dériver l'une sans l'autre, et cette suite Vitest reste sur `src/core/`
(cf. en tête de page) — elle n'appelle pas les fonctions de rendu de `src/ui/` qui composent la
phrase finale. Le premier précédent (la frise d'états) n'avait
jamais été écrit noir sur blanc, ce qui a fait rouvrir la question à la frise suivante — d'où cette
note, pour qu'un futur relecteur ne redemande pas « où est le test Vitest du texte de la frise ? ».

### Annonce des récompenses en fin de session (#659)

La révision espacée faisait avancer XP, trophées et niveau **sans jamais rien
annoncer** — le seul écran de fin de run à ne jamais appeler `evaluateTrophies`.
Le calcul commun (trophées nouvellement débloqués + paliers de niveau franchis)
est désormais factorisé dans `core/recompenses-fin.ts:recompensesFin`, consommé
par `ui/revision.ts` et par `ui/ortho-runner.ts` (qui refaisait le même calcul à
la main dans une fonction privée). Trois filets, chacun sur ce que les autres ne
voient pas :

- `tests/recompenses-fin.test.ts` tient le **calcul** : trophée(s) et niveau
  franchis pendant une session, plusieurs paliers d'un coup, rien quand aucun
  seuil n'est approché, et le critère négatif « jamais deux fois » (un second
  appel avec le `niveauApres` rendu ne retrouve plus rien — `evaluateTrophies`
  est **destructif**, un trophée rendu ne ressort plus). Un dernier test fige le
  refus assumé : `core/lesson-run.ts` garde son propre calcul inline et son
  libellé distinct (« Nouveau trophée : … », contre « Trophée : … » pour le
  chemin factorisé) — l'issue **gèle** ce comportement plutôt que de
  l'harmoniser au passage (critère 9), cf. [Gamification](gamification.md).
- `tests/annonce-recompenses-gate.test.ts` tient le **câblage**, ce que le test
  de calcul ne peut pas voir (il ne sait pas qui l'appelle) : `revision.ts`
  importe bien `announceRewards` (`ui/effects.ts`), et ni lui ni
  `ortho-runner.ts` ne recalculent `evaluateTrophies`/`recompensesEntre` à la
  main. Un écran de fin qui n'annonce rien ne casse RIEN de visible (compteurs
  qui avancent, CI verte) — d'où un contrôle qui ne dépend pas de la vigilance
  de qui écrit l'écran suivant.
- `e2e/revision-recompenses.spec.ts` tient le **moment** : un trophée et un
  niveau (avec son déblocage) gagnés au premier item d'une session qui en
  compte deux ne s'affichent **qu'à l'écran de fin**, jamais entre-temps, puis
  s'enchaînent (modale de niveau → modale de célébration) ; une session sans
  rien gagner ne laisse aucune modale ni trace textuelle sur l'écran de fin.

### Trophées « ce qui tient dans le temps » (#660)

`tests/trophees-ancres.test.ts` (Vitest, critères 1-5, 8, 11-13) écrit AVANT
l'implémentation : au moment où il est posé, ni `notionsAncrees()` ni les huit
trophées n'existent, donc tout est rouge. Couvre le **calcul** — deux familles
distinctes, un mot compte quelle que soit son origine (liste parent/livrée, cible
verbe), une notion compte par paire leçon × niveau, le compte lu sur l'état SR BRUT
plutôt que la vue scopée (une matière passée au CM1 ne fait pas baisser le compteur),
les quatre seuils de chaque famille éprouvés au bord (n-1/n), aucun trophée ne se
reverrouille (changement de niveau, leçon retirée du catalogue, mot supprimé de la
banque) — **et le critère 8** (les libellés situent l'accomplissement dans la durée,
jamais dans l'effort du jour), mécanisé en **propriété** (`situeDansLaDuree` :
aucune phrase ne commence par un verbe d'action, aucun ancrage sur l'instant
présent, au moins un marqueur de durée), pas en comparaison de chaînes — les titres
et descriptions restent libres de changer sans casser le test. L'état « ancré » est
toujours obtenu par les CHEMINS réels (`avancerMotRevision`, l'escalier pur de
`revision.ts`), jamais par un littéral `{ palier: 6 }` : si l'escalier change, la
fixture suit au lieu de mentir.

`e2e/revision-trophees-ancres.spec.ts` couvre ce qui reste hors de portée de Vitest
(critères 6, 7, 9, 10) : un palier franchi PENDANT une session de révision espacée
est annoncé sur l'écran de fin, par le même chemin que les autres récompenses
(`#celebrateList`) ; la galerie affiche la famille comme les autres, sans grille ni
compteur séparés (comptage `.trophy.on` avant/après, dénominateur inchangé) ; rien
n'est annoncé au milieu de la session, sur l'item qui vient précisément de franchir
le palier (pas le dernier de la session) ; et le feedback affiché à l'enfant sur cet
item ne laisse rien filtrer de l'état interne (palier/« ancré »/« acquis » —
best-effort, ce filet n'attrape qu'une fuite directement écrite à cet endroit).
Périmètre volontairement restreint à la famille NOTIONS : la famille MOTS partage le
même mécanisme de bout en bout (`evaluateTrophies` → `recompensesFin` →
`announceRewards`), seule la métrique de `GSnapshot` change.

### Rendez-vous très en retard : crédit et non-débit (#688)

`tests/revision-retard.test.ts` (Vitest) écrit AVANT l'implémentation, à partir des
critères gelés de l'issue (reproduits en tête du fichier, avec l'arbitrage retenu sur un
point ambigu du critère 2 et ses conséquences mesurables sur ce qui suit). Couvre le
**calcul** d'`avancerEtat` sur les six paliers déjà testés (`dernierTest` non nul, montés
par le chemin réel, jamais un littéral) : réussite/échec servis à l'heure strictement
inchangés, crédit d'une réussite très tardive au palier que le délai écoulé démontre
(plafonné au palier 3, jamais au-delà de l'avancement normal), aucun crédit sans mesure
antérieure (`dernierTest` nul), non-débit d'un échec très tardif (conserve le palier,
repose l'échéance à l'intervalle conservé) contre le débit habituel d'un échec à l'heure
ou en retard modéré, et le critère négatif « aucun échec ne fait jamais monter un
palier ».

**Le plancher temporel (137 jours) est CHERCHÉ, pas recopié.** `plancherAncre()` rejoue
`avancerEtat` sur tous les chemins de réussites possibles depuis l'entrée en rotation
(retard compris, au pas d'un jour), mémoïsé par état visité et borné par
`LIMITE_EXPLORATION` — motif réutilisable pour prouver un extremum de trajectoire plutôt
que de dériver un calcul qui recopierait la donnée, cf. `tests/README.md`. Un dernier test
**gate les cinq endroits qui annoncent ce plancher** (`src/core/rewards.ts` — deux
mentions —, `src/core/progress.ts`, [Logique pure](core.md), [Gamification](gamification.md)
et [Conventions rédactionnelles](conventions-redaction.md)) par lecture de texte : chacun
doit annoncer exactement 137 via le motif « N jours sans échec » ou « N jours à
atteindre » — modifier le plancher sans mettre à jour l'un d'eux fait échouer `npm test`.
C'est la règle du projet appliquée à la doc elle-même : une valeur annoncée que rien ne
tient est exactement le défaut que cette issue corrige. La version précédente de ce test se contentait de sommer
`REVISION_INTERVALLES` : elle décrivait la donnée au lieu de garder l'exigence, et
laissait passer n'importe quel raccourci de l'escalier.

**Rejet écrit** sur la non-factorisation d'`intervalleDe` (`revision.ts`) et
`libellePalier` (`encadrant-stats.ts`), qui calculent le même clamp d'index pour deux
usages distincts : cf. [Logique pure](core.md).

Hors périmètre (spec Playwright) : « retard »/« rattrapage » sont déjà des libellés
légitimes de l'espace encadrant, rien ne distingue statiquement une vue enfant d'une vue
adulte (critère 12) ; et la moitié « aucune réécriture au montage d'un écran » du
critère 10 — l'autre moitié, « aucune migration au chargement », est éprouvée ici au
niveau du store des leçons.

### Révision espacée : servir la marche due (#640)

`tests/revision-marche-due.test.ts` (Vitest, critères 1-3, 5-10, 13, 16-18, 22-24) et
`e2e/revision-marche-due.spec.ts` (Playwright, critères 4, 11, 12, 14, 15, 19, 21) couvrent
ensemble le défaut d'origine : la révision servait invariablement le **mot caché** à tout mot
dû, quel que soit son rang réel sur l'escalier du parcours (§ 2 de `docs/design-orthographe.md`),
et une réussite n'y faisait progresser que le compteur d'espacement — jamais
`validation`/`franchissements`. Les deux suites sont écrites AVANT l'implémentation, à partir
des critères gelés de l'issue.

Côté logique (happy-dom, même pattern que `dictee-voix.test.ts`) : la tâche réellement servie
est classée par ce que l'enfant peut FAIRE (les lettres sont-elles toutes fournies ? le mot
est-il lisible avant la saisie ? faut-il l'entendre ?), jamais par un id DOM — la
mutualisation des rendus (`ortho-taches.ts`) fait justement bouger les ids d'aujourd'hui. Cas
le plus délicat, tranché et testé à l'époque de ce lot : un escalier **troué** hérité d'avant
#641 (ex. `{ tuiles: false, motCache: true }`) reçoit en révision la marche la plus **basse non
validée**, jamais une lecture qui traiterait la marche haute comme preuve des marches
manquantes ; une réussite comble alors le trou sans rien dé-franchir — seule lecture
compatible à la fois avec « la révision ne crée jamais de trou » (critère 16) et « un aveu
d'ignorance ne valide rien » (critère 9). Décision **consolidée par la suite** : un tel trou
est désormais réparé **à la lecture**, avant même d'atteindre cette logique (cf. « Escaliers
troués hérités, et parité des deux hôtes (suite de #640) » ci-dessous, et
`docs/design-orthographe.md` § 3).

Côté écran, la spec couvre ce qu'un test Vitest ne voit pas : la consigne affichée correspond
à la tâche réellement servie (critère 4), la dégradation dictée → mot caché sans voix ne fait
JAMAIS sortir de la session multi-matières (critère 19 — contrairement à l'écran « Travailler
autrement » du parcours), une ou plusieurs listes qui deviennent acquises PENDANT la révision
sont annoncées sur l'écran de fin (critères 11-12), et une tâche ratée en révision journalise
puis se retrouve nommée « mot difficile » (#618) même si son format n'a jamais été joué en
séance d'orthographe (critères 14-15).

### Révision espacée : la forme de la question servie (#770)

`tests/revision-question.test.ts` (Vitest) garde l'exigence « la forme de la question
affichée va avec sa réponse » de `questionDeRevision` (`src/core/revision-question.ts`,
cf. [Logique pure](core.md)) : un signe `<`/`=`/`>` se sert en tuiles (non saisissable au
clavier numérique sur mobile), un nombre en saisie. Chaque tirage est rejoué sous graine
fixe (`withSeed`, `GRAINE + i`) : un échec cite les graines fautives, rejouables à
l'identique. **300 tirages par couple (leçon, niveau)**.

- **Leçon mixte `num-situer-10000`**, ce2 et cm1 : un signe n'est jamais servi en saisie, un
  nombre jamais en tuiles ; les deux sortes restent servies (négatif : le correctif ne
  doit pas tout basculer d'un côté).
- **Gate catalogue** : les couples sont dérivés de `getAllLessons()` + `hasMode(type,
  'tuiles')`, donc une leçon ajoutée plus tard entre sans toucher au test ; garde-fou de
  non-vacuité (liste non vide, contient la leçon mixte).
- **Négatifs, aussi dérivés du catalogue** : une leçon sans mode tuiles n'est jamais servie
  en tuiles. Parmi les leçons à mode tuiles, chaque couple est **classé d'après son
  générateur** (`type.generate({ level })`, mêmes graines, prédicat de signe propre au
  test) : tout en `text` sans signe → toujours servi en saisie ; tout en signes → toujours
  en tuiles ; mixte ou autre forme → hors de ce gate. Garde-fous : chaque branche contient
  sa leçon témoin (`num-encadrer-intercaler`, `num-comparer`), et la leçon mixte n'entre
  dans aucune des deux.

**Limite connue** : le gate suit `hasMode`, pas `modesPourNiveau` ; il suppose donc qu'aucun
mode tuiles n'est restreint par niveau (vrai aujourd'hui). Le jour où l'un l'est, le gate
éprouvera des couples (leçon, niveau) où les tuiles ne sont pas servies.

### Escaliers troués hérités, et parité des deux hôtes (suite de #640)

Trois suites, écrites depuis le commentaire daté du 2026-09-07 sur #640 (qui fait foi comme
les critères gelés), jamais depuis le code.

**`tests/escalier-troue-migration.test.ts`** — un mot dont l'état de validation comporte un
« trou » hérité d'avant #641 (ex. `{ tuiles: false, motCache: true }`) est désormais réparé **À
LA LECTURE** (`reparerEscalier`, appelée par `parseOrtho`) plutôt que seulement contourné au
moment de servir la marche : la lecture littérale du critère 18 (« aucune marche validée sans
les précédentes ») était sinon intenable, combler sans réussite violant le critère 16 et
dé-valider le critère 9. Éprouvé : le trou est comblé (§ 1) ; la marche comblée reprend la date
de la marche haute qui la prouve et jamais celle du jour — « le point le plus important du
lot », vérifié aussi sur la frise de composition que lit le parent (§ 2) ; rien n'est perdu et
deux lectures successives ne dérivent pas, y compris via `loadOrthoFor` (l'espace encadrant voit
le même état réparé, § 3) ; un échantillon de 64 mots (les 8 états de `validation` croisés avec
4 profils de datage réellement rencontrés et l'atelier fait ou non) tient l'invariant du
critère 18 au sens littéral (§ 4) ; et une réussite qui SUIT une réparation ne date que ce
qu'elle fait elle-même franchir (§ 5) — sans cette garde côté `validerMode`, la première
réussite suivante aurait redaté d'aujourd'hui une marche que la réparation avait sciemment
laissée sans date.

**`tests/ortho-taches-hotes.test.ts`** — les deux hôtes du module partagé (`ortho-taches.ts`,
#640) jouent réellement les trois tâches (happy-dom), sur le même état de banque, pour prouver
deux parités que le lot précédent avait laissées diverger : **Gate B**, un clic « Vérifier » à
vide (`ignorerReponseVide`) ne coûte ni état, ni XP, ni entrée de journal dans AUCUN des deux
hôtes, et laisse la tâche jouable (la bonne réponse qui suit compte normalement) ; **Gate C**,
le journal d'une faute décrit la MÊME tâche de la MÊME façon dans les deux hôtes, et les trois
tâches ne se confondent jamais entre elles. Les attendus sont dérivés du cadrage, jamais des
chaînes du code — Gate C ne cite aucun libellé, elle compare ce que les deux hôtes écrivent
l'un à l'autre, si bien qu'un jour où les trois phrases changent les tests restent justes. La
disponibilité des voix est stubée (jamais celles de la machine de test, qui peut voir apparaître
des voix SAPI en cours de session).

**`tests/double-appui.test.ts`** — la garde pure `creerGardeDoubleAppui`
(`core/orthographe/double-appui.ts`), horloge injectée : doublon ignoré une seule fois, plus
compté au-delà de `DELAI_DOUBLE_APPUI_MS` ou à la deuxième revalidation, égalité après
`normalizeText`. **`e2e/ortho-deuxieme-essai.spec.ts`** joue le geste pour de vrai : la saisie
reste dans `#orthoInput` après le premier échec (dictée, affiche/masque), le doublon ne brûle
pas le second essai (une fois, sous 1 s ; compté à la deuxième revalidation ou après 1 s), la
répétition d'Entrée maintenue est ignorée, un remasquage `password` → `text` (UA Firefox
Android) conserve la saisie, et une réponse réussie reste acquise (Entrée dans le champ en
lecture seule : XP stable, pas de « Presque » ; touche d'accent : champ inchangé). Chaque
critère qui touche un garde-fou est paramétré sur les **deux** modes.

**`e2e/motcache-pieges.spec.ts`** (#817) — le détour du mot affiché vers l'atelier, au
parcours, en séance ciblée et en révision. Le stockage est comparé avant et après : seuls
les entourages (et l'horodatage du profil) peuvent changer. Couvre aussi l'absence de
débordement à 320 px et le contraste du bouton sur les six thèmes.

**Checklist issue de relecture** (jugement, pas gate) : tout garde-fou qui ignore un geste
(doublon, réponse vide, répétition de touche) est testé dans **chaque** mode qui le branche,
pas seulement dans le premier.

**`tests/revision-marche-due.test.ts`** amendé : la réparation à la lecture change ce qu'un
mot « à escalier troué » présente une fois relu par l'appli (le mot caché validé sans les
tuiles arrive déjà avec les tuiles prouvées) — la marche qui manque le plus bas n'est donc plus
forcément celle que le stockage montrait avant réparation, et les assertions (et un commentaire
explicite) ont été réécrites pour porter sur l'état LU plutôt que sur l'état semé. Une séance
sur appareil sans TTS (gate #541) sème désormais un mot cohérent (tuiles validées) plutôt que
troué, pour la même raison : un mot troué y arriverait déjà maîtrisé une fois réparé, ce qui
n'éprouverait plus la bascule que ce gate vise.

### Dictée de texte (#719)

Tests écrits **avant** le code, à partir des critères de l'issue (rouges à l'arrivée).
**Vitest** : `tests/dictee-texte.test.ts` (normalisation, comparaison texte ↔ mots : casse,
accents comptés, apostrophes, pas de mot dans un mot plus long ni dans un composé, formes
fléchies, segmentation), `tests/dictee-cibles.test.ts` et `tests/dictee-cibles-lexique-echec.test.ts`
(cibles avec verbes résolus, lexique qui ne se charge pas), `tests/dictee-prompt.test.ts`
(bornes par classe, un seul texte, repères stables du prompt, aucune donnée de l'enfant),
`tests/ortho-liste-texte.test.ts` (stockage via `createListe`/`updateListe`/`definirTexteListe`,
import non fiable, texte vide retiré), `tests/encadrant-dictee-texte.test.ts` (replis de
l'espace encadrant, noms accessibles, prompt rempli à l'ouverture, enregistrement refusé par le stockage) et le **gate** `tests/dictee-textes-predefinis-gate.test.ts` (les 45 textes
livrés, cf. [Contenu & leçons](contenu-et-lecons.md)). **Playwright** :
`e2e/dictee-texte.spec.ts` (formulaire, « Lire le texte de la dictée », bascule en gras, **aucune clé
`localStorage` écrite** en lisant, texte vidé) et `e2e/dictee-texte-prompt.spec.ts` (copie depuis
une liste du parent, une prédéfinie, le formulaire ; profil sans classe ; le prompt n'identifie pas
l'enfant). Pas de ligne dans `e2e/journal-couverture.ts` : la page est une étude passive qui ne
corrige rien (et n'est pas un runner `lecon-*`, donc hors du gate #598).

### Borner l'entrée en rotation (#690)

Trois fichiers Vitest, écrits AVANT l'implémentation à partir des critères gelés de
l'issue (`notes/_issue690.md`) et de deux décisions du mainteneur qui les ont fait
évoluer en cours de route (la soupape des 4 semaines est débitée du budget, et un slot
réservé garantit une entrée par fenêtre à l'élément le plus ancien).

**`tests/revision-entree-rotation.test.ts`** couvre le comportement de
`mettreEnAttenteFor`/`promouvoirEntreesEnAttente` (critères 1-3, 7-11, 13-14) : une
déclaration n'ouvre plus d'échéance et reste retrouvable telle quelle (101 déclarations
restent 101) ; elle entre à sa première rencontre réelle, datée du **passage**, jamais
de la déclaration ; l'attente de 4 semaines donne la **priorité** entre déclarations et
ouvre le slot réservé quand le budget de la fenêtre n'a rien laissé passer ; un élément
différé n'apparaît nulle part comme dû, y compris pour l'accueil (qui ne doit pas non
plus annoncer « tout est révisé » sur un profil qui n'a que ça) ; l'annulation d'une
déclaration jamais rencontrée retire la file sans toucher un progrès réel ; aucune
migration ne touche les états déjà en rotation (y compris la seule leçon jamais jouée du
profil mesuré). Un bloc dédié couvre la **purge des orphelins** (une clé de la file dont
l'état a démarré par ailleurs, cas qui ne peut venir que d'une donnée importée) : purgée
qu'une promotion ait lieu ou non à la même passe, y compris pour un état acquis.

**`tests/revision-budget-entree.test.ts`** couvre `budgetEntreesRotation` et la
hiérarchie du budget (critères 4-6, 12) : la formule `max(2, round(plafond/3))` sur les
sept paliers et toute la plage admissible ; le budget compte **toutes** les sources
(mots découverts, leçons jouées, déclarations) et la passe est idempotente à l'intérieur
d'une même journée ; une rencontre réelle entre toujours, y compris quand elle dépasse le
budget, sans jamais retarder son propre J+1 ; une semaine chargée ne fait entrer aucune
déclaration, dans l'ordre d'ancienneté. Un bloc couvre le **changement de plafond en
cours de fenêtre** (le budget se recalcule à chaque passe depuis le plafond courant,
sans allocation mémorisée) ; un autre la **fenêtre glissante** de 7 jours (la frontière du
lundi ne libère rien, le dépassement d'une semaine ne rogne pas la suivante) et la borne
`budget + 1` par fenêtre glissante que la décision du mainteneur garantit sur le lot des
101 déclarations mesurées.

**`tests/encadrant-synthese-revision.test.ts`** tient `syntheseRevision`, `resumeGroupe`
et `resumeEtage` (`ui/encadrant-revision.ts`) : aucun compte NUL n'est jamais prononcé
(le défaut d'origine — cent leçons déclarées ouvrant la phrase sur « 0 entrée en
révision », un résumé de catégorie entièrement muet) et, à l'inverse, un ensemble non
vide ne se résume jamais par du vide. Les trois fonctions n'ont pas le même invariant :
les deux premières énumèrent des parts disjointes d'un tout (rotation, acquis, attente),
la troisième annonce un tout puis ses sous-comptes inclus (dues, en attente) — chaque
bloc de test dit le sien, plus un test croisé qui vérifie que la synthèse du bloc et le
résumé de catégorie ne divergent jamais sur les mêmes chiffres. Assertions volontairement
indépendantes de la formulation (comptes prononcés, accord singulier/pluriel, bonne
formation de la phrase), pour rester vraies si le libellé est un jour reformulé.

**`e2e/revision-entree-attente.spec.ts`** couvre ce que ces ~100 tests Vitest ne
peuvent pas voir : le **rendu** (le compte « en attente » apparaît bien dans les trois
vues du récap, avec le libellé dédié et sans échéance vide) et surtout le
**déclenchement réel** de la passe de promotion — elle n'est appelée que depuis
`profiles.ts:applyActive`, donc sans un test qui charge vraiment l'app, la logique pure
pourrait rester verte pendant que la file ne se vide jamais en production. Vérifié en
semant l'état brut de `ludaskia_revisionFile` puis en chargeant l'app une seule fois
(premier `gotoHash` = vraie navigation depuis `about:blank`, donc `main.ts` s'exécute en
entier). Couvre aussi le critère 14 côté enfant (leçon en attente toujours visible dans
le catalogue et jouable de bout en bout) et le garde-fou de régression sur l'accueil
(`aDesRevisions` comptait autrefois toute clé présente, donc un profil qui n'a QUE des
déclarations en attente affichait « tout révisé » sans qu'aucune leçon ait été jouée).

**`tests/vu-en-classe.test.ts` amendé** : quatre assertions qui verrouillaient l'ancien
comportement (déclaration → `etatNeuf`, échéance à J+1) sont réécrites pour l'état HORS
ROTATION (`etatHorsRotation`) que #690 pose désormais — la déclaration est mise en
attente, plus jamais en rotation directe.

### Journal du retard en révision, et son gate structurel (#691)

Quatrième et dernière tranche de la milestone « Révision espacée soutenable » :
capturer, avant qu'il soit écrasé, le retard avec lequel un rendez-vous a été servi —
sans cette mesure, l'hypothèse portée par #688 (« un rendez-vous très en retard fait
échouer l'enfant, pas la file ») restait ni vérifiable ni réfutable.

**`tests/retard-journal.test.ts`** couvre `src/core/retard-journal.ts` de bout en bout,
écrit AVANT l'implémentation depuis les critères de l'issue : le retard relatif
(`retardRelatif`, rapporté à l'intervalle du PALIER DE DÉPART, jamais au premier de
l'escalier — un même retard absolu vaut 14 intervalles au palier 0 et 2 au palier 2),
les trois tranches half-open (`trancheRetard`, bascule pile à 1 et à 2, retard négatif
rangé avec « à l'heure »), la forme d'une entrée (aucun champ textuel hors
`kind`/`id`), la borne et l'éviction (`ajouterRetard`), la persistance par profil
(`journaliserRetard`/`chargerRetardsFor` : écrit sur le profil actif, se relit par
UUID, disparaît avec le profil supprimé, entre dans l'export de sauvegarde) et la
pureté de `tauxParTranche` (rend toujours les trois tranches, `taux: null` SSI la
tranche est vide — jamais confondu avec un taux de 0). Un dernier bloc
**comportemental** prouve le critère « ce journal n'entre dans aucun calcul » en
comparant XP et sélection des éléments dus, journal vide puis saturé d'échecs très en
retard sur les leçons sélectionnées : résultat identique.

**`tests/retard-journal-gate.test.ts`** tient le pendant STATIQUE du même critère, et
il est d'une nature différente des gates précédents (#580, #581, #598) — plus forte, et
le fichier le revendique lui-même en tête. Là où #580 surveille des fichiers qui
*ressemblent* à un chemin de correction (convention de nommage `lecon-*.ts` + liste
tenue à la main, limite que son propre commentaire assume), celui-ci surveille **la
fonction qui détruit l'information** : `avancerEtat` (`core/revision.ts`) n'a que deux
appelants dans tout le dépôt, `avancerMotRevision` et `avancerLessonRevision`, eux-mêmes
appelés depuis un point unique de l'interface (`recordGrade`, `ui/revision.ts`). La
liste des appelants est donc énumérable MÉCANIQUEMENT, pas devinée par convention. Trois
tests rouges si l'invariant casse : (1) la liste des fichiers qui font avancer
l'escalier est CLOSE — un nouveau mode de révision, ajouté depuis un fichier non
déclaré, la fait échouer ; (2) côté interface, la correction reste un point unique
(`recordGrade`) ; (3) toute fonction qui avance journalise le retard AVANT d'écraser
l'échéance — l'ordre compte, une journalisation après coup mesurerait le PROCHAIN
rendez-vous, pas celui qui vient d'être servi. Le même fichier tient aussi les critères
de LECTURE : seul l'espace encadrant importe
`chargerRetardsFor`/`tauxParTranche`/`TRANCHES_RETARD` (aucune vue enfant), personne
d'autre que la chaîne d'écriture et l'encadrant n'importe le module, et `RetardEntry` ne
peut pas se remettre à porter du texte (`question`, `mot`, `enonce`… explicitement
interdits). **Ce qu'il ne fixe pas**, écrit dans son en-tête : l'endroit précis de
l'appel (dans `recordGrade` ou dans l'un des deux avanceurs — les deux satisfont le test
3) et la justesse de l'entrée (palier, retard), qui reste à
`tests/retard-journal.test.ts` et à l'e2e.

**`tests/encadrant-synthese-revision.test.ts` (extension)** ajoute `syntheseTauxRetard`
(`ui/encadrant-revision.ts`) aux trois fonctions de phrase déjà couvertes — avec un
invariant INVERSE des trois autres : un taux à 0 % doit s'AFFICHER (« tout a été raté »
est une information), c'est l'ABSENCE de mesure (tranche vide) qui doit disparaître sans
laisser de séparateur orphelin. Un bloc final enchaîne pour de vrai `tauxParTranche` puis
`syntheseTauxRetard`, pour ne pas se contenter des deux moitiés testées séparément.

**`e2e/retard-journal.spec.ts` (nouveau)** rejoue une vraie session de révision sur
chacun des deux avanceurs — une leçon, un mot d'orthographe — et relit
`ludaskia_retards` dans `localStorage` : le gate statique prouve qu'un appel précède
l'écrasement, cette spec prouve que le chemin s'exécute réellement depuis l'interface,
avec un `palier` de DÉPART et un `retardRelatif` positif et fini.

**`e2e/encadrant-revision.spec.ts` (extension)** sème directement `ludaskia_retards` et
vérifie le texte exact de la ligne « Réussite selon le retard du rendez-vous » sur deux
tranches mesurées, puis, critère NÉGATIF explicite, son ABSENCE totale quand le journal
ne contient encore aucune entrée — le cas d'un profil qui vient de migrer sur cette
version.

### Le sommet de l'escalier n'est plus une sortie définitive (#689)

Dernière tranche de la milestone « Révision espacée soutenable » (#688, #690, #691
ci-dessus) : `avancerEtat` posait `prochaineRevision: null` au sommet, sortant un acquis
de la rotation pour de bon — `rewards.ts` affirmait pourtant l'inverse (cf.
[Gamification](gamification.md)).

**`tests/revision-controle-acquis.test.ts`** (21 cas, écrit AVANT l'implémentation
depuis les critères gelés de l'issue) couvre l'**état et l'escalier seuls** : la montée
au sommet pose 365 jours et jamais `null`, y compris via le crédit de retard de #688
(qui ne doit pas laisser fuiter l'intervalle d'escalier à 75 jours) ; un contrôle réussi
reconduit le sommet avec une NOUVELLE échéance ; un contrôle raté — même des mois après
l'échéance — redescend TOUJOURS d'un cran, piège explicite du fichier : l'exemption
« servi très en retard » de #688 ne doit pas couvrir le sommet, sans quoi tout contrôle
raté au-delà de 150 jours serait exempté et annulerait le critère ; le repli de lecture
d'un acquis d'ancienne forme (`prochaineRevision: null`, `echeanceControle` retombe sur
`dernierTest + 365 j`, ou `null` sans `dernierTest`) est **pur, jamais une migration**
(critère 11), prouvé en relisant l'état brut du stockage avant/après ; `estDu` reste
réservé aux non-acquis même très en retard sur leur contrôle (#478) ; et `estAcquis`
cesse de compter un acquis redescendu (critère 7, base d'`orthoMotsAncres`/
`notionsAncrees`, #660).

**`tests/revision-selection-controle.test.ts`** (22 cas) couvre la **sélection en
séance et les comptes annoncés**, sans re-tester l'escalier isolément : les acquis en
contrôle ne servent QUE le reliquat de plafond laissé par le niveau actif et l'entretien
du niveau inférieur (zéro reliquat ⇒ zéro contrôle servi, même avec des candidats très en
retard) ; tri « le plus longtemps sans test réel d'abord », départage par id (comme
`collectBasNiveau` — **rejet écrit** sur l'écart de clé de tri, consigné dans
[Logique pure](core.md) plutôt que ré-instruit ici) ; `countDue`/`selectDueGroups`
s'accordent sur tous les plafonds réglables, contrôle compris (#478) ; critère négatif —
aucun acquis ne prend le slot d'un fragile, même à 205 éléments non acquis dus ; et une
charge **journalière calculée**, pas mesurée après coup : simulation jour par jour au
stock maximal du contenu livré (466 mots + 264 paires leçon × niveau, cf.
[Gamification](gamification.md) § Ancrage) qui converge vers ~2 contrôles servis par
jour — moins de 20 % d'une séance de 11 — et jamais plus de 4 en une seule séance. Côté
encadrant, `revisionProfil` compte `RecapRevision.enControle` (sous-ensemble
d'`acquises`, jamais un 4e terme de `total`) sur les deux formes d'échéance (neuve et
ancienne, via le même repli de lecture) sans jamais gonfler `dues` — un contrôle en
retard n'est pas un fragile.

**Trois suites existantes amendées**, qui figeaient l'ancien invariant (« acquis ⇒
`prochaineRevision: null` pour toujours ») dans leurs propres fixtures ou assertions :
`tests/logic.test.ts` (la montée au sommet pose désormais 365 jours, plus jamais `null`),
`tests/revision-retard.test.ts` (son helper `etatAttendu`, qui prédit l'état après un
passage — y compris tardif — prédit désormais le contrôle au sommet plutôt que `null`)
et `tests/trophees-ancres.test.ts` (l'accroche « ancré » ne se lit plus sur l'ABSENCE
d'échéance, seulement sur `estAcquis`, le palier). `tests/encadrant-synthese-revision.test.ts`
est **étendu**, pas amendé sur un invariant ancien : `syntheseRevision` gagne
`enControle` comme paramètre supplémentaire balayé par le test de propriété déjà en
place (aucun compte nul jamais prononcé), plus un bloc dédié qui vérifie que le segment
« dont M à reconfirmer » reste un sous-ensemble d'« acquises », jamais un compte
disjoint.

**`e2e/revision-controle-acquis.spec.ts`** (nouveau, 2 tests) couvre ce que les ~96
tests Vitest ci-dessus ne peuvent pas établir en logique pure : un contrôle échu est
réellement SERVI dans une vraie séance (annoncé par la carte d'accueil, proposé par
l'écran de révision), et y répondre laisse en stockage un état toujours au sommet dont
`prochaineRevision - dernierTest` vaut EXACTEMENT `REVISION_CONTROLE_ACQUIS` (365
jours). Le second test rejoue cet aller-retour sur un acquis d'**ancienne forme**
(`prochaineRevision: null`, `dernierTest` vieux de plus d'un an) et prouve en plus
l'**absence de migration** : le stockage est relu tel quel juste après le chargement,
avant toute interaction, sur l'accueil puis sur l'écran de révision — c'est le seul
endroit où le critère 11 est éprouvé en conditions réelles, un test Vitest ne prouvant
que la pureté des fonctions de lecture, jamais qu'aucun chemin de chargement de page ne
réécrit le profil.

**`e2e/encadrant-revision.spec.ts` (extension, 2 tests)** vérifie le texte exact de la
synthèse avec le sous-compte — « 3 déjà acquises, dont 2 à reconfirmer. » — puis, cas
négatif explicite, son ABSENCE quand aucun contrôle n'est échu (« 2 déjà acquises. »,
sans clause « dont »). Seeds **distincts** de ceux déjà en tête de fichier
(`SEED_REVISION`/`SEED_PALIER`/`SEED_RETARDS`) : plusieurs tests existants assertent déjà
le texte exact de la même phrase de synthèse, et y introduire un acquis en contrôle les
ferait rougir sans rapport avec ce qu'ils couvrent.

Le rendu de `entreeHTML`, lui, ne change PAS pour une entrée en contrôle (seul son
compte remonte, cf. [Espace encadrant](espace-encadrant.md)) — aucune des deux specs ne
teste donc le détail d'une ligne, seulement la carte d'accueil, la séance, le stockage
et la phrase de synthèse.

### Tirage du mode ciblé en orthographe (séance réelle, septembre 2026)

`tests/ortho-tirage-cible.test.ts` (Vitest, 8 groupes de critères, écrits AVANT
l'implémentation) couvre `indiceProchainMotCible` (`core/orthographe/runner.ts`) :
ordre cyclique à partir de `depuis` (milieu de liste, rebouclage en fin de liste) ;
un mot déjà validé pour le mode est sauté tant qu'il reste un mot progressif
(`activiteProgressive`) ; mode terminé pour tous les mots de la liste ⇒ `depuis % n`
(la séance continue en entretien) ; liste vide ⇒ `-1` ; cumul des marches hérité de
#641 (escalier troué compris) ; `dicteeDispo` transmis tel quel ; un scénario de
séance à 10 mots sur deux séances de 8 activités qui rejoue le bug d'origine ;
pureté et déterminisme. `e2e/ortho-mode-cible-tirage.spec.ts` rejoue ce même scénario
en conditions réelles : une liste de plus de 8 mots en mode ciblé ne ressert plus
les mêmes premiers mots (déjà validés) à la séance suivante.

Bug corrigé : le tirage reprenait l'indice 0 à chaque séance ciblée ; sur une liste
plus longue que la pause de séance (`SEANCE_MAX = 8`), les mêmes mots — déjà validés
pour ce mode — étaient resservis en boucle et les suivants n'étaient jamais atteints,
alors que l'écran de choix continuait d'annoncer le mode comme restant à faire.

### Remasquage clavier à l'entrée de focus sur Firefox tactile (#67/#123/#139)

`e2e/anti-suggestion-focus.spec.ts` (Playwright, écrit AVANT le correctif à partir du
défaut constaté sur tablette) mesure le TYPE réel du champ au moment de l'**entrée de
focus** (`focusin` posé en phase de capture avant toute navigation) : c'est la seule
fenêtre où lire le `type="password"` compte, elle ne dure que jusqu'à la microtâche de
démasquage, et la relire après coup via `getAttribute` la manquerait systématiquement.
Couvre le focus d'arrivée en dictée (déjà correct avant le correctif : le
`MutationObserver` de démasquage n'a pas encore joué), les focus ultérieurs qui
rallumaient la barre de suggestions (retour de main après « Écouter », « Cacher et
écrire », touche d'accent, tap direct), et deux négatifs (rien ne masque un champ hors
`[data-unmask]`, ou déjà focalisé). Le détail du correctif — remasquage restreint à
Firefox à écran tactile (`remasquageUtile`), curseur restauré sous le doigt, mise en
page forcée dans `basculerType` — est documenté dans l'en-tête d'`ui/anti-suggestion.ts`
et dans [Rendu & interactions](ui.md).

### La langue de ce que l'enfant lit, au-delà des seuls panneaux d'étayage (#717)

`tests/langue-enfant.test.ts` ferme le trou laissé entre trois gates existants qui
tenaient chacun un morceau des deux règles de langue du projet (apostrophe droite,
tutoiement) : `catalogue-invariants.test.ts` (#578, réponses attendues seulement),
`voix-libelles-gate.test.ts` (#586, littéraux de `src/ui`/`src/core`, tutoiement
seul) et `etayage-redige.test.ts` (#490, panneaux d'étayage seulement). Restaient
tenus par rien : le libellé d'une leçon ou d'un mode, la consigne de fiche **résolue
par niveau** (`consignePourNiveau`), l'aide contextuelle (#272), le titre et la
description d'un trophée, et la phrase qui nomme la règle enfreinte après une
écriture romaine fautive (`libelleRegleRomaine`, #717 lui-même — la famille qui a
motivé le gate).

Il n'attrape pas des chaînes dans des fichiers : il **interroge le catalogue et les
tables de texte par leurs entrées publiques** (`getAllLessons`, `consignePourNiveau`,
`AIDES`, `TROPHIES`) et ne retient que les champs dont la fonction est d'être du
vocabulaire d'interface — ce qui lui permet d'entrer dans `src/data/` là où #586
devait renoncer (un `label` de leçon et une `phrase` d'item de grammaire vivent dans
le même fichier, seul le champ dit lequel s'adresse à l'enfant). Les **consignes
d'action générées** (#265) sont lues sur un item réellement **tiré**, sous graine
fixe, puis réduites à leur **gabarit** (nombres et citations entre guillemets
remplacés par un jeton) : sans ça l'inventaire ne convergerait jamais, une consigne
qui interpole sa valeur produisant une chaîne neuve à chaque tirage.

Les deux détecteurs (`vouvoiements`, `apostrophesCourbes`) sont **partagés**
(`tests/gardes-langue.ts`, éprouvés sur des phrases fabriquées dans
`tests/gardes-langue.test.ts`) et désormais **consommés aussi par
`etayage-redige.test.ts`**, qui portait jusque-là sa propre copie des deux règles —
une règle de langue recopiée dans deux fichiers finit par diverger.

**Hors périmètre, et c'est un refus motivé** : le **contenu** des exercices (énoncés,
phrases à lire, définitions, distracteurs — #578 en compte 280 pour la seule
apostrophe, déclarées légitimes), les **surfaces adultes** (espace encadrant, guide
parents, « Un mot pour les parents » — qui vouvoient à raison), et les **textes
assemblés à l'affichage** plutôt que lus depuis une entrée publique du catalogue. Un
inventaire par source, plutôt qu'un total global, garde chaque défaillance nommable :
un test dédié exige que chaque leçon, chaque type d'aide, chaque classe de faute
romaine et chaque trophée apporte encore son texte, sans quoi une source tarie (export
renommé, champ déplacé) resterait verte en n'ayant plus rien regardé.

### Édition d'un favori depuis l'espace encadrant (#778)

Trois fichiers, un par versant :
- `tests/edition-favori.test.ts` — la **donnée** : `modifierBilanFor` écrit chez le
  propriétaire sous le même id (jamais de doublon chez le profil actif, un favori de même id
  chez un autre profil n'est pas touché), `categoryId` recalculé, `contenuFavoriChange`
  (renommage ≠ changement de contenu), reprise adressée par uuid (`hasResumeFor`,
  `removeResumeFor`).
- `tests/app-calme-edition.test.ts` — `ecranCalme()` tient l'éditeur pour non calme (une mise
  à jour automatique perdrait la saisie), mais pas le composeur de création, ni un formulaire
  d'édition resté dans le DOM sous un autre écran.
- `e2e/favori-edition-encadrant.spec.ts` — le **parcours** (crayon, pleine page, pré-remplissage,
  repère « pas en sprint », confirmation de reprise, retour et focus, accès direct renvoyé à
  l'espace encadrant, aucun bouton de modification côté enfant). Les titres reprennent les
  numéros des critères de l'issue, pour qu'un échec dise lequel n'est plus tenu.

## Smoke tests e2e (Playwright)

**Smoke tests e2e (`e2e/`, Playwright, #129).** Complémentaires : ils pilotent
l'app dans un navigateur (profil mobile Chromium) pour couvrir ce que la logique
pure ne voit pas — navigation par hash, rendu d'un exercice, écran d'une
catégorie vide, démarrage du sprint, **absence d'erreur de rendu**
(`watchErrors`). Restent **ciblés et stables** : on teste le contenu présent sur
`main`, pas une leçon en cours de PR. `vitest` est restreint à `tests/` pour ne
pas ramasser les specs Playwright. Détails : `e2e/README.md`.

**Deux serveurs webServer** (`playwright.config.ts`, #306) : le serveur de dev
habituel (`npm run dev`, port 4173), et un second qui sert le **build de
production** via `npm run build && npm run preview` (port 4174, export
`PROD_URL`). Le service worker est volontairement **désactivé** sous le serveur
de dev — enregistré, il servirait d'un test à l'autre les assets mis en cache
par le précédent, avec des échecs différés et incompréhensibles. Seule
`e2e/offline.spec.ts` cible le second serveur, où elle exerce le **vrai**
précache du build plutôt qu'une approximation.

À part, `a11y-axe.spec.ts` fait tourner un **scan axe-core** (WCAG A/AA) sur un
échantillon de **14 vues** plutôt que des assertions de rendu ciblées — signal
automatisé et **bloquant** depuis #583, complémentaire du jugement de l'agent
`relecteur-accessibilite`. Détails : `e2e/README.md`.

**La bascule s'est faite sur mesure, pas sur intention.** Le scan avait atterri non
bloquant (#411) pour ne pas figer le merge sur la dette existante : 6 vues en échec sur 9,
2 règles (`color-contrast`, `label`), le 19/08/2026. Après #576 (token `--muted`), #577
(champs sans nom accessible), #386 (ligne de champ invisible en Nuit) et le gate de paires
de tokens #582 : **2 vues, 1 règle**, la règle `label` ayant entièrement disparu. Ce qui
restait est **déclaré en dérogation** — par couple de couleurs, avec issue, mesure et date
— plutôt que corrigé à la va-vite, parce que les deux causes restantes (#600, #609) sont
des décisions de design.

Deux choix qui font la différence entre ce gate et une allow-list qui s'endort :

- **La maille est la cause, pas l'élément.** Les 38 éléments signalés en août ne
  correspondaient qu'à 4 causes racines ; une liste par sélecteur aurait grossi à chaque
  vue ajoutée sans rien dire de plus. Une dérogation déclare le couple de couleurs
  **mesuré par axe** — donc la couleur réellement rendue, composition alpha comprise. C'est
  ce qui permet de nommer `#4f8d6a`, qui n'est écrit dans aucune feuille : c'est un voile
  blanc à 16 % posé sur l'accent (la pastille du chronomètre, #609).
- **Une dérogation qui n'excuse plus rien fait échouer le test.** Corriger le défaut oblige
  à retirer l'entrée. Sans ça, l'allow-list survit à ce qu'elle justifiait et finit par
  couvrir une vraie régression.

L'échantillon est passé de 9 à 14 vues, **décidé sur mesure** : sept candidates scannées,
cinq retenues, deux écartées (« Révision espacée », « Séance » rendent un écran vide sur un
profil neuf — un gate sur un écran vide ne garde rien). Les cinq ajoutées n'ont apporté
**aucune cause racine nouvelle** : élargir était de la couverture gratuite. Elles ont en
revanche montré que `--accent` sur `--page-bg` est un couple **réel**, alors que le gate de
#582 l'avait écarté au motif que « l'accent en texte est toujours posé sur une carte » — le
couple a été ajouté à la table, et l'erreur consignée là-bas.

**`e2e/aucune-ressource-tierce.spec.ts` (#631)** est un gate transversal du même
genre, sur les trois pages cette fois : il écoute le **réseau réel**
(`page.on('request')`) et les cookies posés plutôt que le seul HTML servi — un
tracker posé par du JS après coup ne se verrait pas à la seule lecture du
source — et refuse tout hôte hors origine (`data:`/`blob:` acceptés, ce sont
des ressources inline). C'est la contrepartie non négociable de la
déclaration Search Console / Bing Webmaster Tools qu'introduit #631 : se
déclarer aux moteurs ne doit rien ajouter dans la page que voit l'enfant.

Autre famille, `galerie.spec.ts` (#412) compare le rendu du catalogue à des
**baselines de screenshots** (`toHaveScreenshot`) via la route **DEV-only**
`#galerie` (`src/ui/galerie.ts`, gardée par `import.meta.env.DEV` — absente du
bundle de production) qui affiche, groupée par catégorie, la fiche de chaque
leçon sous `withSeed`, **puis un exemplaire de chaque écran de runner
interactif** (#419 : tuiles, ordre, tri, appariement, problème, tableau de
conversion). Ces boards sont rendus par le **même code que le runner live** —
les widgets partagés (`ui/tuile-interaction.ts`, `ui/appariement.ts`) et deux
fonctions de rendu **pures** extraites des runners pour être réutilisées
(`renderProblemeBoardHTML` de `ui/lecon-probleme.ts`, `renderTableauBoardHTML`
de `ui/lecon-tableau.ts`) — de sorte qu'un snapshot détecte les régressions du
**vrai** rendu ; la galerie n'appelle **jamais** les entrées `runLeconXxx` (qui
portent les effets de bord : toolbar, aide, storage, listener `document` du
tableau).

**REJET ÉCRIT — une entrée de galerie pour le mode « virgule » (#711 lot 4).** La galerie
tourne entièrement sous **un seul germe** (`withSeed`) : insérer une entrée décale le
tirage de TOUTES celles qui suivent dans la liste, donc fait regénérer des dizaines de
baselines pour un mode qui n'en changeait aucune. La spec Playwright
(`tableau-conversion.spec.ts`) couvre le mode fonctionnellement ; consigné ici pour que
le prochain ajout de mode ne rouvre pas la question sans en peser le coût.

**La comparaison de pixels agrandit le viewport avant de capturer, et c'est la seule
chose à comprendre de cette spec (#458).** **185 des 189 éléments capturés** — 179 des
183 fiches, plus les 6 écrans de runner — sont **plus hauts que le viewport** du profil
mobile (393×727). Playwright ne sait capturer un élément plus grand que le viewport
qu'en **défilant et en assemblant** plusieurs prises, et cet assemblage n'est pas
reproductible : deux captures consécutives de la même fiche diffèrent, animations
désactivées et hauteur stable au centième de pixel. Mesuré : **178 fiches instables sur
183** au viewport nominal, **0 sur 183** dès que le viewport dépasse la plus grande
fiche.

C'est ce qui a de-gaté ce test pendant des mois. Le diagnostic d'origine — arrondi
sous-pixel du scaling SVG `width:100%/height:auto` — était **faux**, et l'a envoyé
chercher au mauvais endroit : les hauteurs sont stables (3562,25 px sur douze prises
sur `num-dec-grille`), le DPR fractionnaire du profil mobile n'y est pour rien (sonde
CI à `deviceScaleFactor: 1` : même leçon en échec), et ce n'est pas un écart local ↔ CI
(l'échec se reproduit dans un seul run, sur une seule machine). Trace de la
rectification : commentaire daté sur #458.

La spec mesure donc les hauteurs, agrandit le viewport **une seule fois**, puis
**vérifie l'invariant dont elle dépend** — plus aucune capture ne déborde —, avec la
liste des fautives en message d'échec, un garde-fou contre la limite de texture du
compositeur, et un refus de passer sur un sélecteur vide. Rien du rendu n'est épinglé
ni arrondi : la largeur ne change pas, donc la mise en page des fiches non plus.

Quand le garde-fou de texture saute, on **découpe** la fiche fautive au lieu d'agrandir :
`FICHES_DECOUPEES` (`src/ui/galerie.ts`) rend la seconde moitié de ses questions dans un
article `<id>--suite`, capturé à part. Cas d'origine (#801) : la division posée, entrée au
catalogue, a décalé le flux de tirage, et la fiche du miroir magique (hauteur qui dépend
du nombre de questions à trois images tirées) est passée à 6 158 px pour un plafond
d'environ 5 950 px au DPR 2,75.

**Ce que ce régime ne voit plus, écrit noir sur blanc** : tout ce qui ne s'exprime qu'à
viewport court — règles en `vh`, `position: sticky`, media queries de hauteur
(`@media (orientation: landscape) and (max-height: 540px)` sur `.figure-svg`). Aucune
ne s'applique aujourd'hui à la galerie (barre d'outils et pied de page y sont masqués,
cf. `galerie.scss`) et ces régressions relèvent des specs de leçon, pas de la galerie.

Les baselines restent **ancrées sur l'environnement CI** (ubuntu + Chromium, le moteur
de texte différant d'un OS à l'autre) et régénérées via
`.github/workflows/update-snapshots.yml`. Corollaire retenu de #458 : après une
régénération, **deux runs CI** avant de conclure — l'instabilité qu'on vient de fermer
ne se voyait justement pas sur un run unique. Détails et procédure : `e2e/README.md`.

### Décor animé et trophées de Noël (#785) — aucun test ne dépend de la date du jour

Critère 33 : la suite donne le même résultat le 30 novembre et le 15 décembre.
- **Vitest** : `tests/decor-fige.test.ts` (réglages, deux mémoires disjointes,
  `decorFigeEffectif`), `tests/decor-saison.test.ts` (`saisonDu` aux bords 30/11, 1/12, 31/12,
  1/1 ; bornes de `FLOCONS` et critère 12 par plan ; `brancheCristal` : déterminisme, symétrie, familles), `tests/jours-decembre.test.ts` (déduplication, jour de fin, remise à
  zéro d'une année à l'autre), `tests/foret-saison.test.ts` (`fichierForet` aux bords de
  décembre ; `composeForest` : sapins sans fruit ni étoile en décembre, guirlandes sur un
  sapin sur cinq à un sur deux, festons qui ne débordent pas des coins de leur étage, forêt habituelle
  inchangée hors saison), `tests/trophees-noel.test.ts` (paliers, sans XP, `partage` exclu).
  Les dates sont **passées en argument** ; rien ne lit l'horloge.
- **e2e** : `decor-figer`, `decor-noel-flocons`, `decor-noel-trophees`, `decor-guide`,
  `decor-noel-foret` (le 15 décembre : sapins sur l'accueil et la vitrine, forêt habituelle
  sur le guide ; hors décembre, forêt habituelle),
  `decor-vitrine-verre` (le 15 décembre : aucun texte nu sur la neige, panneau ajusté à son
  texte et dans la fenêtre ; le 14 juillet : ni fond ni flou), avec leurs dates fixées par
  `e2e/decor-aide.ts`. Son helper `pileDesFlocons` donne l'**ordre de peinture** (flocons sous
  le contenu) ; il remplace `recouvrements`. Toutes les **autres** specs que Noël perturberait posent
  `horsDecembre` (`e2e/helpers.ts`), cf. `e2e/README.md`.
- Les couples de couleur `--flocon` / `--flocon-proche` et fond sont tenus **par plan** sur les
  six thèmes par `tests/contraste-decor-saison.test.ts` (fourchette 1,5:1 à 3:1 du critère 15), sur le
  vert de la vitrine, et le texte est tenu **sous le verre** dépoli.
- **Gates de rédaction et de périmètre** :
  - `tests/decor-fige.test.ts` lit toutes les feuilles SCSS : chaque sélecteur qui porte
    `decor-fige` doit viser une cible de sa liste blanche, la forêt et les flocons (critère 25).
    Ajouter une cible, c'est décider que le réglage la fige. Ce gate ne voit pas une lecture du
    réglage côté TypeScript, et son en-tête le dit.
  - `tests/trophees-noel.test.ts` refuse une condition de trophée de Noël qui commence par une
    consigne (impératif, infinitif, y compris réfléchi : « S'entraîner… »). Même motif que
    `tests/trophees-ancres.test.ts` ; les deux copies évoluent ensemble.
- **`tests/aide-scss.ts`** (pas une suite) : lecture des feuilles SCSS partagée par
  `contraste-tokens`, `contraste-decor-saison` et `decor-fige` (commentaires retirés, listes de
  sélecteurs, imbrication `&` résolue, déclarations et leurs `@media`).
- **`tests/aide-couleurs.ts`** (pas une suite) : palettes des six thèmes lues dans
  `base.scss`/`themes.scss`, et vert des sections `--soft` de la vitrine, partagés par
  `contraste-tokens` et `contraste-decor-saison` (extrait en #785 : le contraste du décor de
  saison, avec ses propres types et parseurs, faisait passer `contraste-tokens` à 1 790 lignes).

### Rappel des mots difficiles (#618) — deux volets NON rejoués en e2e, et pourquoi

`e2e/mots-difficiles.spec.ts` couvre la pause du runner d'orthographe, le bouton
« Relire ces mots » et sa restriction, la non-fuite du filtre de relecture (Précédent
**et** rechargement), le réglage encadrant et la fin de révision espacée. Deux volets du
cadrage en sont **volontairement absents**, écrits ici pour qu'ils ne soient pas
re-remontés à chaque relecture :

- **La dictée lancée en mode ciblé** (critère 3). Sa branche d'escalade est la copie
  structurelle de celle du mot caché — mêmes appels `noterMotDifficile` / `diffCorrect` /
  `renderAtelier` — et la rendre observable demanderait de **simuler une voix TTS** (cf.
  `ortho-dictee-muette.spec.ts`) **en plus** de rejouer les huit activités d'une séance.
  Le mot caché, lui, est bien joué de bout en bout : c'est le chemin qui prouve la
  mécanique.
- **Le volet NÉGATIF « une séance ciblée sur les tuiles ne nomme jamais rien »**
  (critère 3). Ce que ce volet garde est une **absence de point d'appel** : le mode tuiles
  n'a aucune branche de correction guidée — `essaisAvantCorrection` y vaut `Infinity`
  (`ortho-taches.ts`, #640), donc `onCorrection` n'y est jamais invoqué. C'est vérifiable
  par lecture (aucun appel à `noterMotDifficile`, posé dans le seul `onCorrection` de
  `ortho-runner.ts`, hors des marches `motCache` / `dictee`) alors qu'un test e2e devrait
  poser huit grilles de tuiles pour ne rien observer — le coût est celui d'un scénario
  complet, la preuve est plus faible que celle du call-site.

Corollaire à tenir : si un jour le mode tuiles gagne une correction guidée, ce n'est pas
ce fichier qu'il faudra relire mais la décision 1 de #618, qui l'exclut explicitement du
dispositif.

### Annonce partagée de la correction (#505)

`e2e/annonce-correction.spec.ts` (8 tests) est **transversale**, pas la spec d'une
leçon : elle garde la garantie que `wireNext` (`ui/lecon-runner-shared.ts`, cf.
[Rendu & interactions](ui.md)) apporte à **six runners**, pas le contenu pédagogique
d'une leçon précise. Elle couvre : la région live qui n'existait pas du tout avant
#505 (QCM, `#lqcmStatus` — le runner le plus fréquenté), celles qui existaient mais
restaient muettes au verdict (tuiles, QCM multi-sélection, tableau de conversion — et
au passage la séparation `#tcVerdict`/`#tcStatus` de ce dernier, verdict vs écho de
saisie au pavé), celles qui annonçaient déjà à la main et doivent le rester en
passant désormais par `wireNext` (ordre, droite graduée), et un widget bavard
(clic-mot) dont la région doit rester la **seule** non vide après correction — la
preuve que `resume: ''` ne double pas son annonce plutôt que de l'écraser. Un
dernier test verrouille une régression trouvée en relecture : une fraction annoncée
en valeur brute (« 3/4 », prononcée « trois slash quatre ») plutôt qu'en toutes
lettres.

### Gate des mots-clés de recherche (#718)

`tests/mots-cles-gate.test.ts` fait respecter « toute leçon et toute catégorie porte au
moins un mot-clé de recherche » (`LessonDef.motsCles`/`Category.motsCles`, consommés par
la recherche enfant `core/recherche-lecon.ts`, cf. [Logique pure](core.md)). Le défaut est
**invisible au développement** : une leçon sans mot-clé se lance, se corrige et se trouve
encore par son libellé exact — elle ne devient introuvable qu'à l'usage, pour l'enfant qui
tape le mot qu'il connaît et n'obtient rien, sans que personne ne remarque une absence
dans une liste de résultats. Le gate balaie `getAllLessons()` (tous niveaux confondus) et
`CATEGORIES`, et prouve au passage que `toLessonDefs` recopie bien le champ vers
`LessonDef`.

**Ce qu'il ne prouve pas** : que le mot-clé est rédigé dans le vocabulaire de l'ENFANT
plutôt que celui du programme (jugement `pedagogue-primaire`, cf. [Conventions
rédactionnelles](conventions-redaction.md), pas mécanisable) ; qu'il apporte quelque
chose (un mot-clé qui recopie le libellé passe le gate sans rendre rien de plus
trouvable) ; rien sur les dictées de mots, qui ne sont pas des leçons du catalogue et
sont cherchées par leur nom.

**Vocabulaire réservé à une classe : écarté, et il ne se re-remonte pas (#528).** Un gate avait
été écrit pour interdire qu'un mot que le `labelNiveau` d'une leçon multi-niveaux cache au
niveau bas (« épithète », « attribut », « noyau ») soit posé en `motsCles`, ces derniers n'étant
pas scopés par niveau. **Arbitrage du mainteneur, 2026-10-08 : ce n'est pas un défaut, et le
gate a été retiré.** Un mot-clé n'est jamais AFFICHÉ, contrairement au libellé : il ne porte le
vocabulaire du niveau haut qu'à l'enfant qui le tape déjà, donc il n'enseigne rien à personne.
Et l'interdire coûte quelque chose de réel, parce que la recherche indexe le libellé **par
niveau** : un CE2 qui connaît « épithète » ne trouverait plus `fr-gram-clic-adj`, dont le
libellé CE2 reste « Clique sur l'adjectif ». Le critère 7 de #528 porte sur ce que l'enfant
LIT, pas sur ce qu'il peut chercher. C'est pourquoi `fr-gram-clic-adj` et `fr-gram-clic-noyau`
gardent tous deux ces mots-clés.

### Gate des banques de français contre le lexique (#662)

`tests/lexique-banques-gate.test.ts` exige que chaque mot écrit dans une banque de
`src/data/francais/` existe dans le lexique Grammalecte (`appartenance`, cf. [Contenu &
leçons](contenu-et-lecons.md)). Une coquille de banque est montrée comme modèle ou acceptée
comme bonne réponse, sans que la CI ni l'exercice ne bronchent. Il a trouvé dès sa première
exécution une vraie coquille, **« drangon »** dans `mbp.ts` (corrigé en « danger ») : le test de
forme de `logic.test.ts` ne la voyait pas, la lettre après le trou étant juste.

- **Ce qu'il balaie** : toutes les valeurs **exportées** des modules `src/data/francais/*.ts`,
  récursivement (tableaux, objets, `Set`, `Map` ; fonctions ignorées), chaque chaîne découpée en
  jetons (lettres, chiffres, `_`, apostrophe, trait d'union). Un jeton absent est recoupé après
  élision (« l'école ») et sur ses traits d'union (« dis-moi »).
- **Règles d'exclusion, par NOM DE CLÉ ou forme précise, jamais par fichier entier ni liste de
  jetons** : clés structurelles (`id`, `icon`, `type`, `exerciseKind`), clés propres à un
  fichier (`sens` dans `accord-groupe-nominal.ts`…), jetons à majuscule initiale, jetons à
  chiffre ou `_`, affixes (« -eur »). Deux règles **reconstruisent** le mot : `{ mot, reponse }`
  à trou `@` (« froma@e » + « g »), `{ base, terminaisons }` (participe passé avec être).
- **Exceptions écrites avec leur raison**, par fichier (« ge » est un groupe de lettres dans
  `lettre-g.ts`, une coquille ailleurs).
- **Garde-fous** : une règle ou une exception qui ne sert plus fait échouer le gate ; un
  **témoin** (banque factice fautive) prouve qu'il a des dents ; un **plancher de couverture**
  empêche un balayage qui n'examinerait plus rien.
- **Ce qu'il ne prouve pas** : un mot juste mais faux dans son contexte (« ces » pour « ses ») ;
  une forme qui existe mais est mal accordée (« il manges ») ; un mot à majuscule initiale ; un
  composé de morceaux existants (« porte-feuille ») ; ce qu'un générateur assemble à l'exécution.

**Checklist** (jugement, pas gate) : le gate ne lit que les valeurs **exportées**. Une banque
gardée dans une `const` non exportée, ou fabriquée par un générateur, lui échappe. Une nouvelle
banque doit donc être **exportée**, directement ou via une valeur exportée qui la contient.

### Gate d'égalité label/titre du calcul mental (#722)

`tests/libelle-affiche.test.ts` tient « un seul nom par leçon » (option 1 du mainteneur,
cf. [Logique pure](core.md) pour `libelle-affiche.ts`) : jusqu'à #722, les 17 leçons de
calcul mental du moteur historique portaient deux noms — le `label` court de
`core/catalog.ts` (affiché partout hors l'écran de catégorie) et le `title` de
`core/lessons.ts` (affiché là, et seulement là). Une recherche indexée sur le premier
ratait ce que l'enfant avait sous les yeux (critère 3 de #718). Le gate parcourt
`LESSONS_CALCUL_MENTAL`, vérifie que les 17 `id` existent au catalogue, et surtout que
`label` et `title` sont désormais **identiques** pour chacune — écrit AVANT le module
(la prémisse inverse, « ils doivent différer », était l'ancien test).

**Ce qu'il ne prouve pas** : que le nom retenu est le bon (choix de rédaction, hors
mécanisable) ; rien sur le reste du catalogue, où `libelleAffiche` n'a jamais eu ce
cas particulier à résoudre (couvert par un second `describe`, sans gate — juste la
non-régression de `labelLecon`/#436).

### Gate du semis d'aides des specs e2e (#711)

`e2e/helpers.ts` expose `seedAideVueScript`, qui marque **toutes** les bulles d'aide
contextuelle comme « déjà vues » avant qu'une spec n'ouvre un écran (sinon l'overlay
d'aide s'ouvre au 1er lancement du mode et intercepte le clic suivant, faisant échouer la
spec loin de la cause). Sa chaîne JSON est une **copie manuelle** de `TypeAide`
(`core/aide.ts`) — une spec e2e n'importe pas `src/` — et une copie manuelle se périme :
mesuré à l'ajout de `tableauVirgule` (#711 lot 4), la liste était déjà périmée de **deux**
entrées (`segmentMot`, `droiteGraduee`), la règle du lot précédent n'ayant pas survécu à
deux runners neufs.

`tests/aide-vue-seed-gate.test.ts` lit `e2e/helpers.ts` **en texte** (comme
`couverture-e2e-gate.test.ts` : une spec e2e importe `@playwright/test`, qu'on ne charge
pas dans Vitest) et vérifie que chaque type d'`AIDES` y est semé à `true`, qu'aucune entrée
semée n'est orpheline (faute de frappe côté clé — le cas le plus traître : la chaîne
« a l'air » complète et pourtant rien n'est semé pour ce type), et que la clé de stockage
semée est bien celle que relit `core/aide.ts` (`AIDE_VUE_KEY`). Fichier **séparé** de
`e2e-navigation-gate.test.ts` (même famille de défaut : « la page n'est pas dans l'état
que la spec croit ») pour que le nom du fichier, seul lu au premier coup d'œil sur un
échec, nomme directement ce qui est cassé.

**Ce qu'il ne prouve pas** : qu'un runner qui omettrait le filet `fermerAideSiPresente`
(cf. `e2e/README.md`) ouvre bien l'overlay à couvrir — seulement que la liste manuelle est
à jour vis-à-vis du code.

### Gate du balisage lu à voix haute (#731)

`tests/tts-balisage-gate.test.ts` fait respecter « **ce que le moteur vocal reçoit ne contient
aucun marqueur d'affichage** ». Le défaut : un repli de fiche ou de bilan peut mettre un
énoncé en **gras** avec des astérisques (`**…**`). `texteParle` (`core/tts-text.ts`) nettoie
les balises HTML, les entités et le `@`, mais **pas** les astérisques, parce que le gras n'est
posé qu'en aval, par `enonceTexte` (`core/items.ts`) : à l'instant où le texte est nettoyé, il
est encore balisé. Un item qui ne fournit pas de texte parlé propre fait donc dicter à
l'enfant la ponctuation du balisage, et la colle aussi dans l'`aria-label` de son champ de
réponse. Le défaut est **muet** (rien ne casse, l'écran est correct) ; il ne s'entend que sur
l'appareil, par l'enfant qui utilise « Écouter ».

La surface est plus large qu'il n'y paraît : **184 items répartis sur 16 leçons** servent un
énoncé en gras (problèmes, division euclidienne, durées, synonymes et contraires, participe
passé avec « être », appariements). Tous sont conformes aujourd'hui ; la dix-septième qui
oubliera doit rougir.

Le gate vérifie la **propriété**, non le mécanisme : il lit le texte via `texteItemParle`, le
point unique qui dit ce qu'un item donne à lire (#630), donc il couvre aussi l'`aria-label` du
champ de réponse, et il balaie chaque leçon × niveau × mode (`genLessonItem` et
`genLessonSession`, graines fixes). Il accepte les **trois remèdes** existants sans en imposer
un : un `parle` propre, un `parle` vide (homophones, muets à dessein), ou un énoncé sans gras.
Un `parle` qui recopie le balisage est, lui, signalé.

Deux témoins le tiennent honnête : un marqueur n'est inscrit dans la table que s'il est
**interprété** par le rendu **et ignoré** par `texteParle` (si `texteParle` se mettait à
retirer les astérisques, le gate le dit au lieu de rester vert à vide) ; et retirer le `parle`
de chacun des items réellement balisés doit les faire signaler.

**Ce qu'il ne prouve pas** : que le texte lu est *bien dit* (une prononciation, une fraction
en valeur brute relèvent d'autres gardes) ; seuls les marqueurs de la table sont surveillés,
un nouveau marqueur d'affichage doit y être ajouté.

### Repli texte des appariements (#731)

`tests/appariement-repli.test.ts` tient la règle **partagée** du repli non interactif d'une
manche d'appariement (fiche, bilan) : hors du widget, le mot de gauche est servi seul, et
« Quel mot va avec « le » ? » n'a pas de réponse (« le » peut être un pronom). Le repli doit
donc reprendre l'**énoncé de la manche**, le placer **avant** le champ de réponse, et poser la
question sur la **même paire** que la réponse attendue. L'inventaire est **lu du catalogue**
(`isPairingLesson`) : une troisième leçon d'appariement est couverte sans que personne y pense.
Les trois propriétés sont jouées aussi sur des replis fabriqués (dont la forme d'avant #731)
pour montrer qu'elles mordent. **Ce qu'il ne prouve pas** : qu'un énoncé suffit à un enfant de
CM1 (jugement `pedagogue-primaire`).

## Rejet écrit : la galerie capture un RUNNER, pas chaque mode (#711 lot 4)

Le mode « la virgule est à placer » n'a pas d'entrée dans la galerie visuelle, et n'en aura
pas. Deux raisons, dans cet ordre.

La galerie tourne sous **un seul germe** : insérer une entrée décale le tirage de toutes
celles qui la suivent, donc fait regénérer des dizaines de baselines. Le coût est mesuré,
pas supposé — l'insertion d'une leçon en #716 en a modifié **91**. Et la régénération ne
passe que par le workflow dédié, dont le push ne relance pas la CI : c'est un aller-retour
manuel à chaque fois.

Surtout, ce n'est pas ce que la galerie garde. Elle existe pour qu'un **runner** ait un
rendu de référence, pas pour couvrir la combinatoire de ses modes ; le tableau de
conversion y a déjà deux entrées, choisies pour leur GÉOMÉTRIE (la plus étroite et la plus
large), pas pour leurs modes. Ce que le mode `virgule` ajoute au rendu — un bouton de plus
au pavé, des repères au bord des colonnes — est tenu par `e2e/tableau-conversion.spec.ts`,
qui lit le contenu calculé des pseudo-éléments, donc plus finement qu'une comparaison de
pixels ne le ferait.

## Un test dérive ses attendus à la main, il ne réimplémente pas la règle (#711 lot 5)

**REJET ÉCRIT — l'oracle qui recopie la règle.** Un test qui recalcule son attendu avec la
même règle que le code éprouvé recopie l'erreur des deux côtés : il passe, et ne prouve
rien. Les attendus s'écrivent à la main, cas par cas, dérivés de l'énoncé (« 60 mm = ? cm :
le `0` des mm est exigé, celui des dm ne l'est pas »).

Cas constaté par `relecteur-qualite` : `verdictAttendu` dans `tests/tableau-verdict.test.ts`
reprend les règles de `verdictsCases` (`core/tableau-verdict.ts`). Il est **laissé en place**,
les cas écrits à la main autour de lui portant l'essentiel de la preuve, mais le motif ne
doit pas se propager à un nouveau test.

## Un test sur un inventaire l'énumère depuis la source, il ne le recopie pas (#731)

**RÈGLE.** Un test qui porte sur un inventaire (types d'aide, formats d'exercice, leçons,
modes, clés) lit cet inventaire **dans le code** (`Object.keys(AIDES)`, `getAllLessons()`,
`isPairingLesson`…), jamais dans une liste écrite à la main. Une liste recopiée ne bouge pas
quand la source bouge, et le test reste vert en ne regardant plus que ce qu'il a recopié.

**Cas constaté.** `tests/aide.test.ts` portait depuis sa création (#272) une liste de cinq types
d'aide écrite à la main. `TypeAide` est passé à treize : le test ne regardait plus que le tiers
des aides, et **aucune** de celles rédigées depuis (ni la règle des trois étapes, ni les
autres). Il était vert **parce qu'il ne regardait pas**. Les deux autres fichiers qui lisent le
même inventaire énuméraient déjà `Object.keys(AIDES)` (`langue-enfant.test.ts`,
`aide-vue-seed-gate.test.ts`) ; celui-là était l'exception, et c'est ce qui rendait l'écart
invisible.

**Garde-fou associé.** Une énumération qui s'effondrerait (inventaire vide) rendrait le test
vert à vide : on pose un **plancher sur la taille de l'inventaire** (ici ≥ 10 types), plus un
témoin qui nomme quelques entrées récentes pour qu'on ne re-fige pas la liste en silence. Le
plancher attrape l'effondrement de la détection, pas le retrait d'une entrée.

## Rejet écrit : un fichier de test long n'est pas découpé pour sa seule longueur (#759)

`tests/cm1-759-conjugaison.test.ts` dépasse 1800 lignes, dont près de 600 de lecteurs et
d'oracles (lire une question de marque, analyser une forme contre le lexique, refaire une
forme de radical). `relecteur-qualite` proposait de les sortir dans un module, sur le modèle
de `tests/cm1-755-lecture.ts`. **Écarté** : ce module existe parce que plusieurs fichiers de
test le partagent (#755, puis #759 pour les phrases), alors que ces lecteurs n'ont qu'un seul
consommateur. Les sortir déplacerait la longueur sans rien partager, et éloignerait chaque
oracle des tests qui en dépendent. Le découpage se fera le jour où un second fichier en aura
besoin.
