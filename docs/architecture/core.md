[← Architecture Ludaskia](../ARCHITECTURE.md)

# Logique pure (`src/core/`)

Modules **testables sans DOM** (aucun accès DOM au chargement). Regroupés ici par
thème ; le détail du dossier `src/data/` est dans [Contenu & leçons](contenu-et-lecons.md),
et les modules `levels.ts` / `level-combinators.ts` / `niveau-actif.ts` dans
[Niveaux scolaires](niveaux-scolaires.md). Le **moteur d'orthographe**
(`core/orthographe/` : `store`, `exercise`, `lessons`, `diff`, `types`, `entourages`
— bascule et couleur des entourages de l'atelier du mot —, verbes, `banque` —
projection de la banque d'un profil pour l'espace encadrant, #496 —, `etapes` —
lecture de l'escalier DATÉ d'un mot (#545), cf. « Frise de composition d'une liste »
plus bas —, plus `runner`, `choix-mode`, `progression`, `paliers`,
`mots-difficiles` et `dictee-texte`/`dictee-cibles`/`dictee-prompt` (#719, texte de dictée
et prompt ; détaillés plus bas, à leur bullet propre), cf. [Espace
encadrant](espace-encadrant.md)) a sa propre
doc de conception : `docs/design-orthographe.md` (§ Atelier du mot pour
`entourages`).

## Fondations

**Sens des imports `core` → `data`.** Aucun gate ESLint ne l'interdit : `core` importe
légitimement des données (le catalogue, les tables d'orthographe, l'ordre pédagogique).
Mais un **utilitaire générique** dont `core` a besoin n'est pas pris dans une banque : il
vit dans `core` et la banque l'importe. Cas posé par #757 : les utilitaires de phrase
(`estPonctuation`, `separateurAvant`, `joindrePhrase`, `PONCT_ESPACE_AVANT`) sont passés
du moteur « Clique sur le mot » à **`core/phrase.ts`**, qui sert `items.ts` (corrigé
imprimé qui souligne) et `erreur-representation.ts` (journal d'erreurs) ; le moteur les
réexporte pour ses banques, sa façade et les tests.

- **`utils.ts`** — aléatoire (`rnd`, `choice`, `sample` — source d'aléa injectable
  `sample(arr, n, r = randFloat)`, #824 : une fabrique qui tire son item avec un `r` reçu
  mélange ses choix avec le même —, **`indice(r, n)`** / **`piocher(r, t)`** (#825) : indice
  ou élément tiré par un `r` injecté, protégé d'un `r` qui rendrait 1, à utiliser plutôt
  qu'une copie locale —, **`entre(r, min, max)`** et **`entierDans(n, min, max)`** (#826),
  **`tirerOuEnumerer(brouillon, accepte, candidats, secours?)`** (#826 : tirage par rejet qui
  termine même avec un `r` constant, 50 brouillons puis les candidats dans un ordre fixe,
  puis ceux que `secours` accepte ; lève si le domaine est vide) —,
  **`melangerDifferemment`** —
  mélange garanti **différent** de la suite d'origine, partagé par les rangements de
  suites #108/#448 : un exercice « déjà rangé » n'aurait aucun intérêt), déduplication
  (`uniqueComm/Exact`, `commKey`), réordonnancement pur d'un tableau d'index
  (`insertAt`/`removeAt`/`moveAt`, #374 — utilisés par les tuiles d'orthographe
  `ui/ortho-taches.ts`, logique agnostique du DOM), **`escapeHTML`** — les **cinq**
  caractères qui changent le sens du markup (`& < > " '`), donc bon en contenu comme en
  **valeur d'attribut**, où un `"` refermerait l'attribut et laisserait en écrire de
  nouveaux sans avoir besoin d'un `<`. Depuis #614 il n'est plus appelé directement par
  le rendu : c'est la **brique du contexte texte** du gabarit `html`
  ([Rendu & échappement](rendu-et-echappement.md)), qui choisit l'échappement selon la
  position d'insertion. Reste le **seul** échappement du projet —, `fmt` (mm:ss), et
  `normalizeText` (normalisation **partagée** des réponses texte : trim + espaces
  internes réduits + NFC). **`cleRecherche(s)`** (#496, partagée #556, #718) — clé de
  recherche d'un texte libre **insensible casse/accents/apostrophes** (minuscules,
  ligatures dépliées, diacritiques retirés, apostrophe typographique `’`/`‘` repliée sur
  l'apostrophe droite depuis #718) — DISTINCTE de `normalizeText`, qui sert la
  **correction** et doit, elle, exiger les accents : partagée par la banque de mots
  d'orthographe (`core/orthographe/banque.ts`, cf. [Espace encadrant](espace-encadrant.md)),
  par l'arbre de sélection de leçon de l'espace encadrant (`core/catalogue-arbre.ts`, #556,
  ci-dessous) et par la recherche de leçon côté enfant (`recherche-lecon.ts`, #718,
  ci-dessous).
  **`startOfDay(ts)`** — début du jour LOCAL (via `setHours`,
  robuste au changement d'heure) — est le socle **unique** de tout raisonnement en
  jours calendaires de l'app : consommé par `progress.ts` (`startOfWeek`),
  `encadrant-stats.ts` (délai avant échéance, jalons), `ui/render.ts` (`quandRevision`)
  et le filtre de période du journal d'erreurs (`erreurs-journal.ts`, cf. [Espace
  encadrant](espace-encadrant.md)). **`debutJourLocal(ts, joursAvant)`** — début du jour LOCAL,
  `joursAvant` jours plus tôt (borne basse INCLUSIVE d'une fenêtre « N derniers jours ») —
  remontée ici depuis `erreurs-journal.ts` (#520), qui en portait jusque-là une copie privée :
  son filtre de période et la fenêtre de `travailRecent` (`encadrant-stats.ts`, cf. [Espace
  encadrant](espace-encadrant.md)) partagent désormais la MÊME définition du jour calendaire
  local.
  **RNG seedable (#41)** : tout l'aléa passe par `randFloat()` (source déroutable) ;
  `withSeed(seed, fn)` la rend déterministe le temps de `fn`, `randomSeed()` tire une
  graine. **Invariant** : les générateurs d'exercices ne doivent JAMAIS appeler
  `Math.random` directement (sinon le corrigé imprimable diverge de la feuille).
- **`storage.ts`** — `lsGet/lsSet` (clés préfixées par profil), lecture d'une clé
  réelle par UUID sans changer de profil actif (`lsGetRaw` — JSON tolérant ;
  `lsGetItemRaw` — chaîne brute sans `JSON.parse`, pour recopier telle quelle une
  valeur lors d'un export), accès bruts (`lsKeysRaw/lsRemoveRaw/lsSetRaw`,
  `appKeys`), `setActivePrefix`, constante `PROFILES_KEY`, et `setOnDataWrite(fn)`
  (hook appelé après chaque écriture de donnée de profil — branché depuis
  `main.ts`).
  **Toute clé doit commencer par `ludaskia_`** — pas une préférence de nommage : c'est
  le filtre d'`appKeys()`, donc ce qui décide qu'une donnée entre dans l'export de
  sauvegarde du parent et disparaît avec le profil supprimé. Une clé hors convention
  fonctionne parfaitement à l'usage, ce qui rend l'oubli invisible ; d'où le gate
  `tests/cles-stockage-gate.test.ts` (#597), cf. [Tests](tests.md).
- **`profiles.ts`** — profils (UUID, préfixe, `updatedAt`), `initProfiles`,
  export/import. La **méta de profil** porte aussi `prefs` (a11y #42, dont
  `sansApparitionsSurprises` #331 — accesseur `apparitionsSurprises()`, vrai par défaut,
  et `revisionPlafond` #439 — accesseur **`getRevisionPlafond()`**, qui applique le
  fallback (`REVISION_PLAFOND`, 12) ET le bornage `[REVISION_PLAFOND_MIN,
  REVISION_PLAFOND_MAX]` **à la lecture**, jamais à l'écriture, pour rester robuste aux
  données importées), `niveauReference` et `niveauParMatiere` (classe scolaire #225) —
  champs **additifs** (format export `v2` inchangé), emportés par l'export, survivent à
  « Réinitialiser ».
  `applyActive()` déclenche les migrations idempotentes (`migrateNiveauNamespacing`
  **avant** `migrateRevisions`). ⚠️ Plus d'effet de bord au chargement :
  `initProfiles()` et le branchement du hook sont appelés par `main.ts`.
- **`lecons-exclues.ts`** (#821) — leçons que l'appli ne propose plus d'elle-même, par profil
  (ids **nus**). Module **feuille** (n'importe que le stockage) : `progress.ts` le lit, et
  `profiles.ts`, qui importe `progress.ts`, porte l'écriture (`exclureLeconFor`). Lu par les
  chemins qui **proposent** (vues de révision et promotion de `progress.ts`,
  `lecon-du-jour.ts`, `sprint-scope.ts:sansExclues`, `appoint-sprint.ts`,
  `rewards.ts:weakLessons`, `etayage.ts`, `encadrant-stats.ts`), jamais par ceux d'un choix
  explicite. **Invariant** : les vues de révision filtrées sont des vues de **lecture** ; les
  réenregistrer effacerait le palier des leçons exclues. Cf. [Espace
  encadrant](espace-encadrant.md).
- **`items.ts`** — item de rendu `{text, answer, answers?, kind?, figure?}` (`@` = champ).
  **`clavierDecimal(item)`** (#756) est la seule source du choix du clavier à virgule
  (fiche, bilan guidé, révision, sprint) : réponse à virgule, ou `saisieDecimale` (posé par
  `champDecimal` de l'exercice) quand la réponse est entière mais que le clavier ne doit pas
  le souffler.
  Fabriques math (`add/sub/mul/dbl/half/comp/facteur`), `renderItem` (champ
  numérique, **texte**, ou **grille posée** selon `kind` ; à l'écran, un QCM **sans
  trou** passe par **`qcmChoixHTML`** : boutons radio dans un `fieldset.fiche-choix` qui
  alimentent un champ `.ans` caché, câblé par `initSession`, et dont la marque est
  rattachée au groupe ; un QCM **à trou** passe par **`qcmTrouHTML`** (#777) : mêmes
  boutons radio et même `.ans` caché — seule clé de correction, de journal et de reprise —,
  mais la phrase garde un **trou** `.fiche-trou[data-for]` où `afficherChoixAuTrou`
  (`ui/session.ts`) recopie le choix coché ; un item à trou **sans** choix garde son champ
  au trou, et l'impression ses cases à cocher ; **au corrigé imprimé** (`qcmCheckboxHTML`,
  #799) le trou d'un QCM à trou est **rempli** par la réponse en gras (`.cloze-filled`,
  `print.scss`), pour tous les QCM à trou ; fiche et bilan non corrigés gardent le cadre
  vide ; à l'écran, `trouAnnonceHTML` annonce le trou « (trou) » aux lecteurs d'écran),
  `checkItemAnswer`
  (correction numérique **ou** texte via `normalizeText`), `gridHTML`,
  `ficheHTML`/`ficheHTMLGeneric`, `lessonAttr(ctx)`. **`Item.souligner`** (#757) : en
  impression seulement, « Souligne le … : » puis la phrase, mots-cibles soulignés au corrigé ;
  la consigne de la fiche vient alors d'`ExerciseType.consigneSouligner`
  (`build.ts:consigneFiche`). Même seam pour un **QCM imprimé** : « Coche la bonne réponse. »
  (`CONSIGNE_QCM_IMPRIMEE`), sauf si le type déclare **`consigneQcmImprimee`** (#824), quand
  la manière de répondre compte (estimer sans calculer) ; elle doit garder le geste
  « coche ».
  **`itemEstNumerique(it)`** — source UNIQUE de « cet item se corrige-t-il
  numériquement ? » (`!!it.intervalle` ou `kind` hors `'text'`/`'heure'`) —
  partagée par `checkItemAnswer` (quelle branche de comparaison) et par les
  runners `ui/sprint.ts`/`ui/session.ts`, qui s'en servent, combinée à
  **`saisieEstNombre`** (`nombres.ts` ci-dessous), pour **refuser** — sans la
  compter fausse — une saisie qui n'est pas un nombre là où un nombre est
  attendu (cf. [Rendu & interactions](ui.md) pour le comportement côté écran).
  **`nomChampReponse(it)` / `ariaChamp(it, role?)`** (#577) — nom accessible du champ,
  posé en `aria-label` par **toute** branche de `renderItem` qui rend un `<input>`.
  Sans lui, un lecteur d'écran annonçait « zone de saisie » six fois de suite sur une
  fiche de conjugaison, sans jamais dire la personne. Le nom est dérivé de
  **`texteParle`** (`tts-text.ts`) appliqué à `parle ?? text` — donc le MÊME énoncé que
  celui du bouton « Écouter », jamais un libellé écrit à la main par leçon (qui
  divergerait). `role` ajoute, APRÈS l'énoncé, le format attendu quand le champ n'accepte
  pas n'importe quoi (« signe de comparaison », « chiffre manquant »). Deux exceptions
  assumées : les champs d'heure gardent « heures »/« minutes » (le nom doit y distinguer
  les deux champs entre eux, et ce qui change d'une horloge à l'autre est dans le dessin),
  et les cellules d'une grille posée gardent « chiffre du résultat » / « retenue ». Gate :
  `tests/champs-libelles.test.ts` balaie tout le catalogue et échoue en nommant la leçon.
  Le `kind: 'posed'` (#97) est un
  item « conteneur » (`posed: {op, a, b}`) que **`posedGridHTML`** déploie en grille
  de colonnes — plusieurs champs `.ans` (chiffres de résultat / produits partiels,
  notés un à un) + cellules de retenue `.ans-free`. Un champ optionnel
  **`posedResult`** (#391, `{groupe, operation, attendue, pos}`) tague les seules
  cellules du RÉSULTAT (pas les retenues ni les produits partiels) : `posedGridHTML`
  y pose un `groupe` stable (id de grille dérivé du compteur de rendu) que le journal
  d'erreurs (`ui/session.ts`) regroupe en **une** entrée par opération plutôt qu'une
  par chiffre (cf. `erreur-representation.ts` ci-dessous). Au CE2, les cases des lignes
  intermédiaires d'une multiplication portent **`posedLigne`** (#808, `{groupe}`) : elles
  rejoignent l'entrée de leur opération (une ligne fausse ou vide sous un résultat juste la
  rend fausse). **Disposition extraite**
  (#490) : `dispositionPosee(spec)` calcule cette grille par RÔLE de cellule
  (`CellulePosee`/`RangeePosee`/`DispositionPosee`, sans une ligne de HTML) et
  **`poseeGrilleHTML`** l'enveloppe — factorisation qui permet au panneau d'étayage
  de rendre une grille de DÉMONSTRATION rigoureusement alignée sur la grille jouable
  (cf. « Étayage de la notion » plus bas). `poseeGrilleHTML` pose aussi, sur la
  grille jouable, les attributs `data-pose-op/a/b` : c'est par eux que l'étayage
  d'une erreur retrouve l'opération que l'enfant vient de rater, sans alourdir
  chaque cellule d'une copie de l'opération. Le champ **`figure`** (#88) porte
  un fragment SVG (moteur `figures/`) que **`figureBlock`** affiche AU-DESSUS de la
  question ; `renderItem` l'ajoute, et les runners « une question à la fois » (QCM,
  sprint, révision) appellent `figureBlock` au même endroit pour un rendu identique
  partout. **`enonceTexte`** échappe puis enrichit l'énoncé : gras `**…**`, fractions
  empilées (`stackFractions`) et **grands nombres groupés** enveloppés en `.bignum`
  (`wrapGrandsNombres`, #240) — transformations disjointes, sans effet de bord.
  **Nombre et unité insécables (#758, correctif commun)** : avant échappement,
  `lierNombresUnites` (`core/nombres.ts`) remplace l'espace entre un nombre et son symbole
  d'unité (« 10 € », « 60 min », « 3 cm² », table `SYMBOLES_UNITE`, l'are écarté) par une
  insécable, et celle qui sépare l'unité d'un « ? ! : ; » qui la suit. Aussi appliqué par
  `mathInline` (sprint, explications, correction rédigée). Une insécable ne suffit pas
  ENTRE un champ et son unité : les lignes d'item sont des flex à retour à la ligne, et le
  champ, la marque et le texte qui suit y sont des éléments distincts. **`poserChamp`**
  pose donc un `@` suivi d'un symbole (« @ € », « @ cm ») dans
  `<span class="champ-unite">` (champ + marque ✓/✗ + unité, `inline-flex` `nowrap`,
  `sheets.scss`). Règle générique (#826) : sans symbole, un champ suivi du **dernier mot de
  l'énoncé** (« … ? @ formes ») est posé avec lui de la même façon, sans que ce mot entre dans
  `SYMBOLES_UNITE` ; elle touche aussi les durées, la décomposition en rangs et les articles.
  Sinon, il revient à `poserAuTrou`. Appelé par la fin générique de
  `renderItem` (fiche, bilan, corrigé) et par `enonceEcranHTML` (QCM, révision, bilan
  guidé). Leçons touchées au 29/12/2026 : monnaie, longueurs, masses, contenances, durées,
  périmètres, cercle, fraction d'une grandeur (groupe champ + unité), et les problèmes CM1
  et `mes-duree-ecoulee` (insécable seule). Tenu par `tests/nombre-unite-insecable.test.ts`.
  À l'impression, le champ posé dans une ligne de texte (`.op`, `.conj-op`, `.bop`,
  `.champ-unite`, `.programme-reponse`) repose sur la ligne de base (règle commune de
  `print.scss`, hors lignes d'écriture `.ans-grand` / `.ans-suite` et cases).
  **Énoncés à mise en forme dédiée** : **`enonceMisEnFormeHTML`** est l'aiguillage unique
  (fiche et impression, révision, bilan guidé) selon les indices de l'item (`decomposition`,
  `egalite`, `programme`, `suite`) ; chaque rendu renvoie `null` sur une forme inattendue et
  l'appelant garde alors la ligne simple.
  **Case d'une égalité (#826)** : **`dessinerCasesInconnues`** (dans `enonceTexte`, et là où
  l'énoncé du journal se réaffiche : récapitulatif de bilan, encadrant, résultat partagé)
  remplace « □ » par un cadre CSS `.case-inconnue` dit « case » au lecteur d'écran (la police
  n'a pas le glyphe) ; **`nommerCasesInconnues`** fait de même dans un `aria-label`.
  `texteParle` lit « □ » comme « combien ». Le journal garde le caractère brut.
  **Figure révélée** : `figureBlock(figure, revelee)` pose `figure--revelee` au corrigé
  imprimé, qui montre ce que la figure cachait.
  **`RenderContext`** (#352) — interface `{counter, items, lessonId, printMode,
  corrigeMode}` créée par **`createRenderContext(init?)`** : regroupe l'état de rendu
  passé **explicitement** à `renderItem`, `gridHTML`, `posedGridHTML`, `nextInputId`,
  `lessonAttr`. Plus d'état de module implicite dans ce fichier ; le contexte de la
  session interactive vit dans `ui/navigation.ts` (`getRenderCtx`/`setRenderCtx`),
  celui de l'impression est créé localement dans `lessons.ts:buildPrintableDOM`.
- **`figures/`** — **moteur de figures SVG génératives (#88)**, découpé **par
  famille** sous `core/figures/` (#353 ; ex-monolithe `figures.ts`, 1741 lignes) ;
  chaque module reste **PUR** (renvoie une chaîne de balisage, aucun accès DOM).
  L'import public est inchangé (`'…/core/figures'` résout vers `figures/index.ts`).
  - **`primitives.ts`** — bas niveau **partagé par toutes les familles** :
    `svgCanvas` (viewBox carré + `role="img"` + `<title>`/`<desc>` + `aria-label` ;
    `decorative` rend un SVG **décoratif** — `aria-hidden`, sans role/label — quand
    un parent déjà nommé porte le sens, ex. une figure DANS un bouton-choix QCM),
    `line`, `circle`, `ellipse`, `rect`, `polygon`, `polyline`, `text`,
    `pointOnCircle`, `polar`/`r2` (utilitaires géométriques) et
    **`arc(cx, cy, r, deg1, deg2)`** (path d'arc, #202) ; tokens de style
    **réutilisés d'une famille à l'autre** : `SHAPE_FILL` (remplissage des figures
    pleines) et `ANGLE_MARK` (trait de codage d'un angle droit, partagé par
    `angles.ts` et le codage de `polygones.ts`, #326), avec la géométrie du carré de
    codage, **`coinAngleDroitPoints(V, P, N)`** (partagée par le codage des figures
    planes et le placement des cotes, qui l'évite). **`enveloppeSvg(options, corps)`** (#826)
    est l'enveloppe `<svg>` sous `svgCanvas`, pour les dessins hors boîte carrée standard.
  - **`suite-motifs.ts`** (#826) — sortes **`suiteMotifs`** (étapes en `<ol class="motifs">`,
    puis la carte « ? » qui porte sa solution cachée par le CSS) et **`motifPropose`** (dessin
    d'un bouton-choix : lettre, SVG décoratif, compte « N formes » montré après la réponse).
    **`estDessinPropose`** (`index.ts`) reconnaît ce second fragment (rappel de la révision).
    Toutes les étapes et propositions partagent la même boîte, donc la même échelle ;
    `decrireMotif` calcule le libellé accessible (nombre et disposition) depuis les cases.
    **Rejets écrits (#826)**, à ne pas re-remonter : la cible de 17 px par case à 360 px
    supposait de réduire la marge de page, **15 px est retenu**, le gain passe par l'écart
    entre formes ; le **grand vide en haut des cartes est voulu** (même boîte 5 × 5 partout,
    pour que la taille ne trahisse pas la réponse).
  - **`cotes.ts`** (#754) — **placement des cotes** du polygone coté, pur et sans
    balisage, partagé par le rendu (`renderPolygoneCote`) et le contrôle de lisibilité :
    `mettreEnPlace(points, labels, opts)` (mise à l'échelle, géométrie des côtés, carrés
    d'angle droit, position de chaque cote), le type **`PolygoneCoteOptions`** (`enrichi`,
    `marques`, `anglesDroits`, `desc`, `libelle`) et **`cotesLisibles(points, labels,
    opts)`** (faux si une cote est au moins aussi près du milieu d'un autre côté que du
    sien, ou en chevauche une autre ; appelé par les générateurs CM1 de
    `perimetre-cm1.ts`). Seuls `cotesLisibles` et `PolygoneCoteOptions` sont réexportés
    par `index.ts`. Le **placement enrichi** se demande par `enrichi: true` ; sans lui, il
    se déduit encore de `marques` ou `anglesDroits` (contrat tenu par
    `tests/polygone-cote-options.test.ts`), jamais de `desc` ni de `libelle` : un texte
    d'accessibilité ne déplace pas les cotes.
  - **`horloge.ts`** — **`renderHorloge(h, m, opts?)`** (cadran, graduations, chiffres,
    deux aiguilles distinctes — la petite/heures **proportionnelle aux minutes**) ;
    `opts.minutesMarquees` renforce les traits de minute (lecture à la minute près, CM1
    #754), absent au CE2. **Rejet écrit (relecture impression, décembre 2026)**, à ne pas
    re-remonter : les aiguilles passent sur les chiffres (1, 8, 11…). C'est ce que fait une
    vraie horloge, et la lecture se fait sur les graduations ; décaler les chiffres ou
    raccourcir les aiguilles éloignerait le cadran de celui que l'enfant doit lire.
  - **`polygones.ts`** — figures planes cotées, quadrillage, reconnaissance/codage
    et cercle ; **c'est le socle réutilisable** des figures de « Grandeurs et
    mesures » / « Géométrie ». **`renderPolygoneCote(points, labels)`** (#99 —
    polygone dessiné **à l'échelle** depuis ses sommets, chaque côté coté à
    l'extérieur ; un label vide = côté non coté ; options CM1 de `cotes.ts`, #754 ; le
    module n'en fait que le dessin) et **`renderQuadrillage(cols,
    rows, cells, mode?, opts?)`** (#99/#253 — figure rectiligne sur grille ; le
    helper **`boundaryEdges(cells)`** donne les côtés unitaires du tour, sa
    longueur = le périmètre en côtés de carreaux). **Deux modes de dessin**
    (grammaire visuelle) : `perimetre` (défaut, CE2 — **contour corail** épais,
    grille interne masquée sous le remplissage → compter des CÔTÉS) et `aire`
    (#253, CM1 — cases teintées **avec la grille interne visible par-dessus** et
    contour d'accent → compter des CARREAUX). **`renderQuadrillagePaire(a, b,
    mode?, labels?)`** (#253) dessine **deux figures à comparer** côte à côte
    (aire ↔ périmètre), étiquetées A/B, à **taille de case commune** (SVG à taille
    intrinsèque via `svgCanvas(..., intrinsic)` — une 6×6 paraît plus grande qu'une
    3×3, plafonnée en CSS `.quad-pair-item`). Côté géométrie (#100) :
    **`renderFigurePlane(shape, rotation, codage?, parallelisme?)`** (figure pleine à
    reconnaître, rotation pour varier l'orientation), **`renderSceneFigures(cells)`**
    (scène de plusieurs figures à compter, grille monochrome) et
    **`renderCercle(segment?, label?)`** (#102 — cercle + centre, rayon ou
    diamètre surligné et coté, ou marqué « ? » pour le vocabulaire). `PlaneShape`
    couvre carré, rectangle, triangle (générique), triangle rectangle, losange,
    cercle, parallélogramme et — **CM1 (#242)** — les **triangles particuliers**
    `triangleEquilateral` / `triangleIsocele` (FRANC, apex ~40°) /
    `triangleQuelconque` (scalène ~3:4:5,5, sans angle droit), plus — **CM1 (#253)** —
    le **`quadrilatereQuelconque`** (4 côtés irréguliers, aucun angle droit / côté
    égal / côté parallèle → aucune marque ; contre-exemple du parallélisme). Sommets canoniques
    mis à l'échelle de façon **uniforme** (angles et égalités de longueur
    préservés). **Codage des figures (#326, CM1) — opt-in.** Le paramètre
    **`codage`** (défaut `false`) ajoute à la forme le **codage géométrique**
    attendu au CM1 (« coder un angle droit, des longueurs égales ») : **tirets de
    côté égal** (`SHAPE_MARQUES_COTES` → chaque côté marqué porte **1 ou 2**
    tirets `--ink` perpendiculaires à son milieu via `marqueEgal(a, b, tirets)` ;
    1 et 2 distinguent deux familles de longueurs — carré/losange 4 côtés à
    1 tiret, rectangle/parallélogramme longueurs à 1 tiret et largeurs à 2,
    triangles équilatéral/isocèle leurs côtés égaux) et **carrés d'angle droit**
    (`SHAPE_ANGLES_DROITS` → `coinAngleDroit(V, P, N)`, équerre logée dans le coin
    et **orientée le long des côtés adjacents** donc elle **suit la rotation** ;
    carré/rectangle = 4 angles, triangle rectangle = 1). Le marquage est
    **concordant** avec le tracé (côtés réellement égaux, angles réellement
    droits). **Point d'architecture : le codage est `opt-in`**, activé **par la
    donnée de la leçon** (CM1 le passe à `true`, cf.
    `data/maths/geometrie-cm1.ts`) ; le **CE2 partage le même moteur** mais ne le
    demande pas, donc ses figures **restent non codées** (rendu CE2
    gelé/inchangé). Le tracé du **parallélogramme** est calibré CM1 (#242) : côté
    oblique incliné ~28° de la verticale, ratio longueur/largeur ~1,9 (rectangle
    penché allongé). **Codage du parallélisme (#253, CM1) — 2ᵉ opt-in `parallelisme`
    (défaut `false`)** : ajoute des **chevrons** `›` / `»` le long des côtés
    parallèles (`SHAPE_MARQUES_PARALLELES` → `marqueParallele(a, b, chevrons)`,
    même style `--ink` que les tirets, **décalés du milieu** pour ne pas heurter le
    tiret d'égalité), **quadrilatères réguliers seulement** (jamais un triangle ni le
    `quadrilatereQuelconque`). Orthogonal à `codage` ; utilisé par
    `data/maths/figures-proprietes.ts`.
  - **`solides.ts`** — **`renderSolide(solid, orient?)`** (#103 — schéma d'un
    solide en **perspective cavalière sans arêtes cachées** : cube, pavé droit,
    cylindre, cône, pyramide, boule ; + **CM1 (#242)** le **prisme** droit à base
    triangulaire — face triangulaire pleine + arêtes de fuite, même style ;
    primitive `ellipse` ajoutée).
  - **`fractions.ts`** — renderers de fractions (barre, bande, paire, somme,
    collection groupée, #200) consommés par les leçons de numération/fractions ;
    + **CM1 (#249)** — **`renderFractionSuperieure`** (fraction ≥ 1 en « aire
    itérée » : barres pleines empilées, une par unité entière, surmontées de la
    barre partielle du reste) et **`renderFractionDemiDroite`** (demi-droite
    graduée 0→N, statut de nombre). Les deux tracés d'axe (bande CE2 0→1 et
    demi-droite CM1 0→N) partagent désormais un traceur interne unique
    (`dessinerAxeGradue`) ; le rendu CE2 (`unites = 1`) est inchangé.
  - **`droite.ts`** — **droite graduée générique (#256)** : `renderDroiteGraduee`
    (figure STATIQUE `role="img"`, repli/révélation/`FigureSpec`) et
    `renderDroiteGradueeInteractif` (coquille `role="radiogroup"` : une graduation =
    un `radio`, bandes verticales aimantées) sur une fenêtre `[min, max]` d'un `pas`,
    avec bornes numérotées et repère(s) corail (état neutre / correct / faux, double
    codage forme + couleur). Agnostique de la matière (valeurs + libellés fournis par
    le client) ; helpers PURS `valeursGraduations` / `xDeValeur` / `nbIntervalles` /
    `indexDepuisX` / `repereMarkup`. Consommé par les leçons « placer un nombre » de
    numération (entiers, décimaux) via le runner `lecon-droite-graduee.ts`.
    **Précédent d'architecture** : première figure du moteur `figures/` où le SVG
    porte lui-même la sémantique ARIA d'un widget interactif (`role="radiogroup"` +
    `radio`), à distinguer des figures STATIQUES `role="img"` du reste du moteur et
    du calque SVG `aria-hidden` (décoratif) de `ui/appariement.ts` — motif réutilisable
    pour une prochaine figure interactive. **Invariant de densité** : `n` (nombre
    d'intervalles) plafonné à ~11 pour la fenêtre `DG_W = 320`, sous peine de bandes
    tactiles `.dg-hit` sous le plancher WCAG 2.5.8 (24 px) sur petit écran ; élargir
    `DG_W` si une leçon a besoin de plus de crans. **Parité a11y des graduations
    muettes** : leur `aria-label` ne révèle jamais la valeur (ce serait souffler la
    réponse) — elles s'annoncent par position relative (« N graduations après {borne
    chiffrée} »), le même comptage de crans que fait l'enfant voyant.
    **Deux repères sur la même droite** (#467 — correction d'une erreur, ou révélation
    gardant visible le repère que l'enfant avait posé) : `renderDroiteGraduee` gère seul
    leur cohabitation, aucun runner n'a de cas particulier à écrire. Un repère à **une
    seule graduation** du repère `correct` voit sa **tige raccourcie** (`repereMarkup(…,
    abaisse)`) : sa tête retombe plus bas, jamais de côté — l'abscisse EST l'information
    de valeur. Et quand **deux têtes PLEINES** coexistent (`correct` + `neutre`), la
    figure est enveloppée dans `.figure-avec-legende` avec une **légende** « ton repère /
    le bon repère » (moule `.clock-legend` / `.cl-dot` de l'horloge) : deux disques pleins
    ne se distingueraient que par la couleur. Le couple `correct` + `faux` n'en a pas
    besoin (tête creuse vs pleine).
  - **`decimaux.ts`** — **`renderGrilleCentiemes(parts)`** (#247 — grille 10×10 des
    centièmes : `parts` cases coloriées **contiguës, ligne par ligne** depuis le
    haut-gauche (1 ligne pleine = 1 dixième) ; maillage des centièmes, séparateurs de
    dixièmes plus marqués, cadre = l'unité, et **frontière `--accent`** entre zone
    coloriée et vide — une FORME, pas la seule couleur, SC 1.4.1 ; le `<desc>` décrit la
    structure, jamais le compte). Sans classe CSS dédiée (viewBox ~236, tient dans
    `.figure-svg`).
  - **`symetrie.ts`** — **`renderSymJuger`**, **`renderSymMiroir(motif, axis)`** /
    **`renderSymImage(motif, axis, t)`** (#201 — symétrie axiale : figure devant
    un miroir, et scène-choix « figure + miroir + image » où l'image est un
    reflet/glissé/tourné ; reflet par réflexion exacte des points).
  - **`angles.ts`** — **`renderAngle(opening, bisector)`** (#202 — deux
    demi-droites depuis un sommet net : un **arc** matérialise l'ouverture d'un
    aigu/obtus, le **carré de codage** marque l'angle droit (jamais les deux),
    orientation variée par la bissectrice ; **aucune mesure affichée** et
    invariant « 90° ⇒ carré » garanti par `opening === 90`) ; + **CM1 (#252)** —
    **`renderAnglePair(a, b, labels?)`** (deux angles **côte à côte** pour les
    comparer, chacun étiqueté **A/B** hors du SVG, longueur des demi-droites
    réglable **par angle** via `AngleSpec.ray` — dissocie taille du trait et
    ouverture) et **`renderAngleNomme(spec, points)`** (un angle à **trois
    points nommés**, seul cas où un `<text>` SVG est admis sur une figure
    d'angle : ce sont des noms de points, pas des cotes/degrés).
  - **`groupes.ts`** — **`renderGroupes(paniers, total)`** (#104 — division par le
    sens : `total` jetons en vrac + `paniers` contenants **vides** ; montre la
    SITUATION, jamais le résultat → l'enfant calcule, il ne compte pas une réponse
    déjà posée).
  - **`graphiques.ts`** — **organisation et gestion de données (#257)** :
    **`renderDiagrammeBarres(spec)`** (diagramme en barres SVG `role="img"` sur
    `svgCanvas`, viewBox 320×200 ; **axe vertical gradué** au pas ∈ {1, 2, 5, 10} avec
    lignes de repère `--line`, sommets de barres **pile sur une graduation** — aucune
    interpolation —, 4-6 barres `SHAPE_FILL`, étiquettes de catégories SOUS les barres
    en `--ink` ; la valeur **n'est jamais imprimée** sur/au-dessus des barres, la
    hauteur reste à lire ; `<desc>` = structure seulement, jamais une valeur ; helpers
    PURS `graduationsAxe` / `yDeValeur` / `emplacementBarre`) et
    **`renderTableauDonnees(spec)`** (**tableau à double entrée HTML SÉMANTIQUE** —
    `<table>` + `<caption>` + `<th scope="col/row">` + `<td>`, PAS de SVG : le lecteur
    d'écran navigue cellule par cellule ; classe `figure-tableau-donnees`, filets fins
    `--line`, en-têtes `--accent-soft`/`--ink`). **Précédent** : comme
    `renderDroiteGradueeInteractif`, ce renderer HTML **ne passe pas** par `svgCanvas`
    (le slot `figure` accepte un markup arbitraire).
  - **`index.ts`** — point d'entrée : réexporte les primitives publiques et
    toutes les familles, et porte le dispatch par données **`FigureSpec`**
    (union `horloge | polygoneCote | quadrillage | quadrillagePaire | figurePlane |
    sceneFigures | cercle | solide | groupes | fraction* | grilleCentiemes |
    symJuger | symMiroir | symImage | angle | anglePair | angleNomme |
    diagrammeBarres | tableauDonnees` — le variant
    `figurePlane` porte le `codage?` ci-dessus, `quadrillage`/`quadrillagePaire`
    portent le `mode?` aire/périmètre — **point d'extension**) /
    **`renderFigure(spec)`**.

  - **`grille-deplacement.ts`** (#762) — **`renderGrilleDeplacement(spec)`** (grille
    repérée, cases interdites, départ, étoile, robot, puis tracés et marques après
    validation), `pictoInstruction(i)` et `geometrieGrille` (proportions pour superposer les
    boutons de case). **Pas** une variante de `FigureSpec` : un widget la monte. Ordre des
    couches, à ne pas changer sans le regarder : robot, marque « juste », tracé « exemple »,
    trajet de l'enfant et ses pastilles, croix. Un tracé s'arrête au bord du robot, **sauf
    l'exemple décalé** (montré avec le trajet de l'enfant), dessiné entier par-dessus.

  On compose avec les primitives, on ajoute un `renderXxx` dans le module de sa
  famille (+ variant `FigureSpec` au besoin), jamais de SVG « à la main » dans
  une leçon. Tokens de couleur dédiés (`--clock-min`…) ; styles dans
  `src/styles/figures.scss`.
- **`exercise.ts`** — abstraction d'exercice : type `Exercise`
  (`text` (champ optionnel **`correction?: CorrectionSaisie`** #758 : `{generale, ciblees?:
  {reponse, texte}[]}`, phrases qui montrent le calcul après une saisie fausse, **calculées
  puis stockées** à la génération ; propagé jusqu'à l'`Item` par `genLessonItem` dans ses
  deux retours, lu par **`correction-saisie.ts`**, affiché par la fiche et la révision
  seulement, cf. [Rendu](ui.md)) | `qcm` (champ optionnel `ecoute?` #799 : mot complet d'un mot à trou, lu à la
  demande seulement, distinct de `parle`, cf. [Rendu](ui.md)) | `qcmMulti` (multi-sélection #253 : `{question, propositions:
  string[]` — EXACTEMENT 4, ordre stable —, `correctes: string[]` — sous-ensemble
  vrai **stocké**, ≥ 1 et < 4 —, `figure?`, `parle?}` ; correction TOUT-OU-RIEN par
  son runner `lecon-qcm-multi.ts`, `checkAnswer` renvoie `false`. **`liste?: ListeACocher`**
  (#802) en fait une **liste à cocher** : 6 à 8 nombres, de **zéro à tous** corrects (le
  « ≥ 1 et < 4 » ne vaut plus), `{justifications[] (alignées sur `propositions`, la preuve
  de chaque nombre), bravo, consignePapier, corrigePapier}`, tout **calculé puis stocké** à la
  génération. Correction pure **`corrigerListe`** dans **`qcm-liste.ts`** (oublis / cochés à
  tort, `LIGNE_COMBIEN`, `estListe`) ; journal via **`erreursListe`**
  (`erreur-representation.ts`). Hors runner, le crochet **`ExerciseType.repliListe`**
  (`RepliListe`, déclaré par la leçon sur le modèle de `questionRelier`) donne une question
  oui/non sur un nombre à l'écran (fiche, bilan, révision, séance partagée) et une consigne
  de fiche imprimée) | `tuilesNombre`
  (numération #98) | `tuilesOrdre` (rangement d'une suite : ordre
  alphabétique #108, ordre des nombres #448 — suite mélangée + suite triée, plus
  `nature?: 'mots' | 'nombres'` qui n'accorde que la **formulation** partagée
  du widget / de l'aide / des listes écrites — séparateur via **`separateurSuite(nature)`**,
  source unique du repli texte du catalogue ET du journal d'erreurs) | `tuilesTri` (champs
  lexicaux #114 : tuiles + thème correct de chacune) | `appariement` (relier des
  paires #392 : `{question, paires: {gauche, droite}[], intrus?, parle?, colonneDroite?}` —
  `paires` porte les correspondances correctes, `intrus?` des mots décoys côté droite sans
  correspondance ; **`colonneDroite?: 'mots' | 'etiquettes'`** (#731) dit ce qu'on relie à
  droite — des mots qui « vont avec » (défaut) ou des **étiquettes** qu'on pose sur eux
  (déterminant / nom / adjectif) —, et n'accorde, comme `nature` pour `tuilesOrdre`, que
  la **formulation** de l'aide contextuelle, en leçon comme en révision ; jamais la
  correction) | `posed` (calcul posé #97 : op + opérandes ; joué une opération par écran dans
`ui/lecon-posee.ts` depuis #808, fiche papier inchangée) | `tableauConversion`
  (tableau de conversion #394 : colonnes **`TableauColonne[]`** —
  `{unite, nom, transit, chiffres, tete?}`, TOUJOURS grande→petite unité —,
  `virguleApres?` (position de la virgule) et `virguleLibre?` (#711 lot 4, DEUX régimes) :
  sans lui (mode `tableau`) la virgule est DESSINÉE par l'app, seulement sur une réponse
  décimale ; avec lui (mode `virgule`, CM1 only) c'est l'ENFANT qui la place, et
  `virguleApres` porte alors la position ATTENDUE sur 100 % des items (le vivier tiré ne
  contient que des conversions décimales, cf. [Contenu & leçons](contenu-et-lecons.md)) ;
  corrigé **colonne par colonne** par
  son runner, comme `posed`) | `probleme` (résolution de problèmes #199 :
  `enonce`, `etapes[]` — 1 ou 2 sous-questions corrigées indépendamment —,
  `parle`, `figure?` #95, `explication?` #252 — stratégie affichée APRÈS la
  réponse, ex. le « pont » d'un calcul de durée) ; chaque étape porte aussi un
  `unite?: UniteEtape` optionnel qui commande sa GRAPHIE (#542, enum fermé à ce jour
  réduit à `'euro'` — cf. `core/probleme-etapes.ts:attenduEtapeTexte` plus bas) et un
  `calcul?: CalculEtape` optionnel (`{op, a, b, uniteA?, uniteB?}`, dans les valeurs
  AFFICHÉES de l'énoncé, ajouté pour l'étayage de la notion #490) : RENSEIGNÉ
  seulement quand le résultat de l'étape EST `a op b`, et **absent par refus
  explicite** pour une division avec reste ou une durée décomposée en
  heures/minutes, qui n'entrent pas dans ce moule ; l'unité de CHAQUE opérande se
  déclare SÉPARÉMENT (#542) — une multiplication mélange par nature une quantité et
  un montant (« 3 stylos à 3,20 € ») —, et `deA`/`deB` y déclarent l'étape d'où
  PROVIENT un opérande quand il n'est pas un nombre de l'énoncé mais le résultat
  d'une sous-question précédente
  (cf. « Étayage de la notion » plus bas) | `clicMot` (« clique sur le mot »
  #259, généralisé #437 : `{tokens: string[]` — phrase mot à mot, ponctuation comprise —,
  `cibleIndices: number[]` — ensemble EXACT des indices-cibles, **stockés**, adjacents
  ou non (verbe au passé composé = 2 mots adjacents ; « ni…ni »/sujet composé = cible
  double non adjacente ; **tous** les noms / déterminants d'une phrase au CE2 #436 = 2 à
  3 mots) —, `consigne`, `explication`, `parle`, `cibleLabel?` — nomme la
  cible (« le verbe conjugué », « l'article », « les noms »…), alimente les aria-labels
  de correction du runner et le repli `genLessonItem` ; absent ⇒ repli générique —,
  `explicationNommeCible?` (#436) — l'`explication` énonce DÉJÀ les mots-cibles, la région
  live de correction n'y ajoute donc pas son « La bonne réponse : … » ; drapeau porté par la
  **donnée** (jamais deviné en comparant des textes), absent ⇒ la réponse **est** annoncée
  (aucun repli silencieux), `papier?: 'souligner'` (#757) — la forme écrite reste « Recopie »
  à l'écran, la fiche imprimée fait **souligner** (`Item.souligner`, cf. `items.ts`)`}` ;
  corrigé par son runner `lecon-clic-mot.ts` par égalité d'ensembles, `checkAnswer`
  renvoie `false`, runner **agnostique de la notation grammaticale ciblée** — voir les
  leçons dans [Contenu & leçons](contenu-et-lecons.md))
  | `droiteGraduee` (droite graduée #256 : `{min, max, pas, graduations[]` — toutes les
  graduations sélectionnables `{valeur, label}` —, `bornes[]` — sous-ensemble numéroté —,
  `cible` **stockée** ∈ graduations, `cibleLabel`, `consigne`, `explication`, `parle`,
  `pasLabel` — ce que vaut UNE graduation, déjà écrit comme l'enfant l'écrirait (« 1 »,
  « 0,1 ») ; stocké plutôt que recalculé (`pas` est en unité interne, centièmes entiers
  pour les décimaux), et repris tel quel par l'étayage de la notion (#490) comme premier
  pas de son déroulé, cf. « Étayage de la notion » plus bas`}` ;

  corrigé par son runner `lecon-droite-graduee.ts` — placer un repère, `check` renvoie
  `false` — ; repli LECTURE de `genLessonItem` : lire le nombre repéré)
  | interactions ortho), interface
  **`ExerciseType`** :
  `modes?`
  (descripteurs **`ModeOption`** `{id, label, hint, icon, recommended, levels?}` — `levels?`
  (#711) réserve ce MODE à certains niveaux, sans passer par un type ou une leçon dédiés
  (mode « virgule » du tableau de conversion, CM1 seulement), dans
  l'ordre d'affichage), `generate(opts? : {mode?, level?})` (le `level` #225 calibre
  une leçon multi-niveaux), `check()`, et **`exerciseKind?`** (#348, type
  `ExerciseKind = 'posed' | 'tuilesOrdre' | 'tuilesTri' | 'probleme' | 'appariement' | 'clicMot' | 'droiteGraduee'`)
  — étiquette **déclarative statique** portée par les fabriques à runner dédié ;
  permet aux helpers `isPosedLesson` / `isOrderingLesson` / `isTriLesson` /
  `isProblemeLesson` / `isPairingLesson` / `isClicMotLesson` / `isDroiteGradueeLesson` de classer une leçon **sans appeler
  `generate()`** (supprime tout appel à l'aléatoire global au moment du filtrage).
  Absent = format standard (texte/QCM) éligible au sprint. L'appariement, le clic-mot et
  la droite graduée sont **corrigés par leur runner** (lien par lien / égalité
  d'ensembles / graduation choisie === cible), pas par `checkAnswer` : comme
  `posed`/`tuilesOrdre`/`tuilesTri`/`probleme`, leur `check()` renvoie toujours
  `false`.
  Helpers **`hasMode`**, **`defaultMode`** et **`modesPourNiveau(type, niveau)`** (#711 :
  les modes réellement PROPOSABLES à une classe — la liste déclarée, moins ceux qu'exclut
  un `ModeOption.levels` ; **filtre d'AFFICHAGE seul**, le générateur concerné devant
  refuser lui-même un mode masqué, encore atteignable par une URL directe ou une reprise
  périmée) — les écrans dérivent leurs choix d'ici, **jamais en dur** (#69) —, et
  `checkAnswer` (normalisation partagée `normalizeText` ; **accents et apostrophes
  exigés**).
  **Règle qui accompagne `levels` : un mode restreint à un niveau ne doit JAMAIS être
  `recommended`.** `defaultMode` et `hasMode` ne filtrent pas par niveau — ils n'ont pas le
  niveau sous la main, et le leur donner obligerait tous leurs appelants à le porter. Tant
  qu'un mode `levels` n'est pas le mode conseillé, la non-filtration est sans effet : le
  défaut retombe sur un mode ouvert à tous. Un mode restreint ET conseillé serait servi par
  défaut à une classe qui ne doit pas le voir. Tenu par un test du catalogue (#711).
  **`generateSession?(count, opts)`** (correctif des répétitions de « Familles de mots
  à relier ») — méthode **optionnelle** qui tire une **session entière** de `count`
  manches en un seul appel, au lieu de `count` appels indépendants à `generate()` :
  pour les fabriques qui veulent garantir une propriété **globale** de la série
  (tirage **sans remise** de l'appariement, paliers gradués, plafond de mots des listes
  des irréguliers d'accords #794). La garantie est portée par la fabrique (seule à
  connaître sa banque), pas par l'appelant. Méthode absente, ou qui rend **`null`** (rien
  à garantir pour CET appel) ⇒ repli sur des `generate()` indépendants, dédup au mieux.
  L'empruntent en priorité : `core/build.ts:genItems` (fiche),
  `ui/lecon-qcm.ts:genQcmQuestions` et `ui/lecon-appariement.ts:genManches` (voir
  [Contenu & leçons](contenu-et-lecons.md)).
  Le type `text` porte aussi un drapeau de **présentation** **`decomposition`** (énoncé
  « N = t1 + … », propagé à l'`Item` par `genLessonItem`/`catalog.ts`, accepté par le schéma de
  partage `core/partage/exercices.ts`) : **`decompositionHTML`** (`items.ts`) rend un bloc
  `.decompo` (cible sur sa ligne, termes insécables, coupure seulement entre deux termes) ;
  appelé par `renderItem`, `ui/revision.ts` et `ui/bilan-parcours-question.ts`. Renvoie `null`
  si la forme n'est pas « un `=`, un champ » : l'appelant garde alors le rendu simple.
  Trois autres drapeaux de présentation suivent le même régime (#826), schéma de partage
  compris : **`egalite`** (case à la place du « □ », ou « n = [case] »), **`programme`**
  (étapes en liste numérotée) et **`suite`** (dernier terme et champ insécables).
  **`saisieGroupee(item)`** : règle unique « réponse numérique ≥ 10 000 » (champ large +
  écho groupé), cf. [UI](ui.md).
  Le type `text` porte un champ optionnel **`intervalle`**
  (intercalation par intervalle OUVERT — #240 au CM1, #446 au CE2) : quand il est présent, la
  correction accepte **toute valeur strictement comprise** entre les deux bornes (et non plus
  la seule `answer`) ; absent, comportement de réponse unique **inchangé** — la donnée de
  l'exercice porte ainsi la règle, le `check` partagé (via `calibrated`, pris sur le plus bas
  niveau) reste unique. Ce champ est **propagé jusqu'à l'`Item`** par `genLessonItem`, et
  **`checkItemAnswer`** (`items.ts`, la vraie correction fiche/sprint/révision) applique la
  **même** règle d'intervalle — sans ça, la correction par intervalle serait ignorée hors du
  `check` de l'`ExerciseType` (non appelé par l'appli en jeu). Le type `tuilesNombre` porte le
  même champ à titre **INFORMATIF** (#446) : la correction y reste « le libellé posé ===
  `answer` » (une seule tuile est dans la bande), mais le runner de tuiles a besoin de savoir
  que la question admettait d'autres nombres, pour le dire à l'enfant après coup et
  journaliser la bande.
  **`memeListeDeMots(raw, mots)`** (`items.ts`, #436) applique le même parti pris — la règle
  de correction portée par la DONNÉE de l'item — à une réponse **liste de mots** : l'`Item`
  porte **`motsAttendus?: string[]`**, posé par `genLessonItem` sur un `clicMot` à cible
  plurielle **NON CONTIGUË** (tous les noms/déterminants d'une phrase au CE2, sujet composé,
  ni…ni), et `checkItemAnswer` accepte alors les mots **dans l'ordre** avec un connecteur
  **libre** — espaces, virgules ou « et » indifféremment (« chien et gamelle » = « chien
  gamelle » = « chien, gamelle »). Une cible **contiguë** en est exclue (même prédicat
  `cibleContigue` que la jointure) : « a mangé » est un groupe verbal, pas une liste — il n'a
  aucun connecteur à ne pas exiger, et la tolérance y accepterait « a et mangé ».
  La comparaison **replie la casse** — seule exception du moteur, assumée : les mots sont
  prélevés dans une phrase, dont le premier porte la majuscule initiale (« Le et sa »), qui
  relève de la phrase source et non de la compétence évaluée. Accents et apostrophes restent
  exigés. La compétence évaluée est de trouver les bons mots, pas de reproduire la mise en
  forme ; l'`answer` garde la forme **lisible** (`libelleCible`) et reste la seule affichée,
  imprimée et journalisée. Tolérance **bornée** aux items qui portent le champ : aucune autre
  leçon n'est relâchée, ni sur la casse ni sur les séparateurs.
  Enfin, **`intervalleAPlusieursReponses([min, max])`** (`items.ts`)
  tranche le seuil du **pluriel** — au moins trois entiers dans la bande, écart ≥ 4 : « deux
  réponses » n'est pas « plusieurs ». C'est ce prédicat (et non la simple présence du champ)
  qui déclenche le suffixe de consigne « (plusieurs réponses possibles) » et la mention
  « d'autres nombres auraient aussi convenu » du mode tuiles ; la **présence** du champ, elle,
  suffit aux tournures indéfinies des écrans de correction (« une réponse possible était X »),
  qui ne s'engagent sur aucun nombre de solutions.
  **`depuisTuilesNombre(ex)` / `TuilesSpec`** (#446) — conversion **UNIQUE** d'un exercice
  `tuilesNombre` vers l'état local d'un runner : `TuilesSpec = Omit<ExerciseTuiles, 'type'>`
  (dérivé du type, jamais re-déclaré) et un mappeur qui renvoie tout sauf `type`, **sans
  énumérer les champs**. Les deux runners qui gardent un état local — `ui/lecon-tuiles.ts`
  (série de questions) et `revision-question.ts` (`QuestionRevision` `'tuile'`, rendu par
  `ui/revision.ts:renderTuile`) — l'**étalent** (`...`) au lieu
  de recopier champ par champ. Motif : cette recopie dispersée est ce qui avait fait tomber
  l'`intervalle` en révision (verdict « LA bonne réponse » et journal à nombre isolé, en
  contradiction avec la même leçon hors révision) ; désormais un champ ajouté à `tuilesNombre`
  atteint les deux runners sans rien toucher. Ne concerne pas la conversion vers
  `ui/tuile-interaction.ts:TuileSpec` (spec du **widget**), volontairement plus étroite : le
  widget rend et fige des tuiles, il n'a pas à connaître la règle de correction — `TuileSpec`
  ignore `intervalle` **délibérément** (frontière de responsabilité, pas un oubli à
  « rétablir »), et c'est aussi pourquoi la galerie visuelle (`ui/galerie.ts`) construit ce
  spec-là, et non celui-ci. Le portage plus radical (les états locaux **portent** l'exercice au
  lieu d'en extraire des champs, pour toutes les familles) est suivi par **#507**.
- **`check-helpers.ts`** (#346) — helpers de correction **réutilisables**, module **pur**
  (sans DOM). Centralise la logique jusqu'ici recopiée dans une dizaine de fabriques
  `src/data/maths/` (cercle, division, fractions, géométrie, géométrie-cm1, mesures,
  monnaie, périmètre, position, solides). Deux exports :
  **`checkNumerique(exercise, input)`** compare la saisie à `answer` comme des nombres
  via **`parseNombreFr`** (`nombres.ts` : tolère la virgule décimale française et les
  espaces de groupement) appliqué **symétriquement des deux côtés** — saisie ET
  `answer` — ce qui valide aussi bien une réponse stockée en virgule (conversions
  décimales CM1 `mesures.ts`, « 4,56 », #248) qu'une saisie groupée ; faux si
  l'exercice n'a pas de réponse unique ou si la saisie n'est pas un nombre.
  **`checkNumeriqueOuTexte(exercise, input)`** est numérique quand
  `answer` est un entier (côtés, angles, comptages), sinon délègue à `checkAnswer`
  (`exercise.ts`) pour la correction texte normalisée — couvre les leçons de géométrie
  dont la réponse est tantôt un nombre, tantôt un nom. `numeration.ts` conserve son check
  intervalle/signe propre (#240, hors scope).
- **`correction-saisie.ts`** (#758) — module **pur** : **`texteCorrection(correction,
  saisie)`** choisit la phrase à montrer après une saisie FAUSSE parmi celles stockées
  sur l'exercice (`CorrectionSaisie`) : le texte **ciblé** dont la `reponse` vaut la
  saisie, comparées comme des nombres (`parseNombreFr`, donc « 05 » ou « 10 000 »
  visent la même erreur), sinon le texte général ; `undefined` sans correction ou sur un
  champ vide. Seul point de lecture de `correction` (fiche `ui/session.ts`, révision
  `ui/revision.ts`). Ne connaît pas la bonne réponse : l'appelant ne l'invoque que sur
  une réponse comptée fausse.
- **`fraction-text.ts`** (#42/#200, #249) — module **pur** : libellé verbal d'une
  fraction (**`nomFraction`** : « trois quarts » ; numérateurs impropres > 9 dits en
  toutes lettres via `nombreEnMots`, #249 — « vingt-sept cinquièmes », jamais « 27
  cinquièmes ») et **rendu typographique empilé** (barre horizontale, numérateur
  au-dessus) via `mathInline`. **`nomDenominateur(den, pluriel)`** (nom seul :
  « demi », « cinquièmes »…) est exporté séparément et réutilisé par le libellé TTS
  de la décomposition (#249, `data/maths/fractions.ts`). La donnée garde la clé
  plate « num/den » ; ce module la transforme en affichage au rendu (l'oblique
  « 6/8 » se confondrait avec une division — avis pédagogue).
- **`nombres.ts`** (#240) — module **pur** : formatage UNIQUE des grands nombres
  (numération CM1 « millions »). **`formatNombre(n)`** groupe les chiffres par classes de
  3 avec une **espace fine insécable U+202F** (via `Intl.NumberFormat('fr-FR')`) — JAMAIS
  de virgule (séparateur décimal en français) — mais **seulement à partir de 5 chiffres
  (≥ 10 000)** : en deçà (≤ 9 999, plage CE2), le nombre reste sans séparateur, l'affichage
  CE2 est inchangé. **`nettoyerSaisieNombre`** retire tous les
  espaces d'une saisie (normal, U+202F, U+00A0) **sans** toucher la virgule : un enfant qui
  recopie « 1 002 050 » n'est pas pénalisé. **`parseNombreFr(valeur)`** (#248) enchaîne
  `nettoyerSaisieNombre` puis convertit la virgule décimale en point avant `Number(...)` —
  utilisée **symétriquement** sur la saisie ET sur la réponse stockée par
  `checkNumerique`/`checkItemAnswer` (cf. `check-helpers.ts` ci-dessus), pour valider une
  réponse stockée en écriture à virgule (conversions décimales CM1 `mesures.ts`, « 4,56 »)
  sans jamais passer par un `Number("4,56")` qui vaudrait `NaN`. **`saisieEstNombre(saisie)`**
  répond à une question différente de `parseNombreFr` : pas « combien vaut cette saisie »,
  mais « est-ce un nombre EXPLOITABLE » (calé sur `parseNombreFr` : une saisie vide, ou dont
  le parse vaut `NaN`, n'est pas un nombre — tout ce qui est aujourd'hui accepté par la
  correction reste donc accepté ici). Sert les runners (`ui/sprint.ts`, `ui/session.ts`, via
  `items.ts:itemEstNumerique` ci-dessus) à **refuser** une saisie illisible (« 3- », un
  caractère parasite du pavé numérique Android) au lieu de la compter fausse : une erreur de
  FORMAT n'est pas une erreur de CALCUL. **`wrapGrandsNombres(fragment)`** enveloppe les
  nombres groupés (≥ 10 000) d'un texte **déjà échappé** (`SafeHtml`, #614) dans `<span
  class="bignum">` (rendu
  identique partout : `tabular-nums`, `nowrap`, et la taille de son texte : plus de
  `font-size` propre depuis #753, c'est la LISTE entière qui grossit quand elle contient un
  grand nombre — cf. `styles/lessons.scss`) ;
  appelé par `items.ts → enonceTexte`, donc partagé par tous les rendus (fiche, sprint,
  révision, impression). **`grouperChiffresSaisis(chiffres)`** (#327) groupe une **chaîne de
  chiffres bruts** par classes de 3 depuis la droite (U+202F, même seuil ≥ 5 chiffres que
  `formatNombre`) sans passer par `Number` — pour l'**écho de saisie à la frappe** des grands
  nombres (`ui/grand-nombre-echo.ts`) : restitue exactement les chiffres tapés (zéros de tête
  compris) en n'insérant que des séparateurs. On n'écrit jamais le caractère U+202F en clair dans
  le source (échappements `U+202F`/`U+00A0`). Réutilisé par `data/maths/numeration.ts` et
  `position.ts`. **`sansSeparateurMilliers(texte)`** (#501) fait l'inverse de `formatNombre`
  sur un texte ENTIER : recolle les classes de milliers (U+202F, U+00A0) pour qui va
  **entendre** ce texte plutôt que le lire — remontée ici depuis `core/tts-text.ts`, qui en
  gardait une copie **privée**, le jour où un second canal en a eu besoin. Deux familles de
  consommateurs partagent désormais la même règle. La synthèse vocale du bouton « Écouter »
  (`tts-text.ts:texteParle`, sans quoi le moteur épelle les groupes au lieu de lire un entier)
  d'une part. D'autre part, **trois points de passage** — et seulement trois, la liste
  COMPLÈTE des messages envoyés à une région live `role="status"`, à tenir à jour ICI plutôt
  qu'à la reconstituer runner par runner : la règle de repli d'annonce
  **`ui/revelation-neutre.ts:annoncerStatut`** (leçon et révision), **`ui/sprint.ts:sprintAnnonce`**
  (sprint), et le chemin **direct** de **`ui/lecon-runner-shared.ts:wireNext`** (#505) qu'emprunte
  un runner qui NOMME sa propre région (`opts.statut` — `#tcVerdict`, `#dgStatus`, `#lordStatus`,
  `#ltuiStatus`, `#lqcmStatus`, `#lqmStatus`, cf. [Rendu & interactions](ui.md)) sans passer par
  `annoncerStatut`. Toutes lues par le lecteur d'écran de l'enfant, pipeline que le projet ne
  maîtrise pas et où le séparateur n'a donc rien à faire — un futur runner qui nomme sa région
  hérite de la règle sans rien réimplémenter.
  **`formatReponseRevelee(valeur)`** (#501) est la mise en forme UNIQUE d'une réponse
  RÉVÉLÉE à un enfant : le marqueur ✗ de la grille de fiche (`ui/session.ts`), la correction du
  sprint (`ui/sprint.ts`), le verdict de révision (`ui/revision.ts`/`ui/revelation-neutre.ts`),
  la réponse attendue du journal encadrant (`attendueItem`, cf. `erreur-representation.ts`
  plus bas) et le corrigé imprimé (`items.ts`, ci-dessus) lisaient tous jusque-là la valeur
  BRUTE (`String(answer)`) — un grand nombre révélé sans son groupement, à deux lignes d'un
  encadrement groupé, ou un décimal avec un point que l'école n'enseigne pas. Deux règles,
  aucune troisième : un ENTIER suit `formatNombre` (donc la graphie des énoncés) ; un DÉCIMAL
  s'écrit à la virgule française, partie entière groupée, décimales **recopiées caractère par
  caractère** — jamais relues par un `Number`, pour n'en perdre ni arrondir aucune (« 3.60 » →
  « 3,60 », pas « 3,6 »). Tout le reste (texte, conjugaison, signes, une SUITE de nombres
  « 104 100 98 94 », une durée « 2 h 30 min », une fraction « 8/10 », une bande d'intercalation
  déjà rédigée) ressort **inchangé** : le motif d'entrée est ancré aux deux bouts et n'admet
  aucun espace, précisément pour ne pas fondre une suite de plusieurs nombres en un seul.
  Ne connaît pas les unités (« 3,5 » ne devient pas « 3,50 » ici) : une notation monétaire se
  déclare à la source, sur la donnée. **`nombreEnMots(n)`** (#249) écrit un entier de 0 à 99 en toutes
  lettres (conventions FR scolaires : « et » à 21/31…/51/61/71, traits d'union
  ailleurs, « quatre-vingts » invariable) — repli sur les chiffres au-delà de 99
  (jamais atteint en pratique, les numérateurs de fractions plafonnent à ~69) ; sert
  `fraction-text.ts` pour les numérateurs impropres > 9. **`NOMS_RANGS`** (#490) —
  table UNIQUE des noms de rang de la numération décimale, de l'unité au million :
  singulier, pluriel, GENRE. **`nomRang(rang, pluriel?)`** (`undefined` au-delà de la
  table plutôt que d'inventer un mot), **`quantiteRang(n, rang)`** (« 1 dizaine », « 7
  dizaines », accordé), **`genreRang(rang)`** (« aucune dizaine » mais « aucun
  millier »). Table PARTAGÉE par les moteurs de résolution de l'étayage de la notion
  qui nomment des rangs — le calcul posé (`core/etayage-posee.ts:nomColonne`) et la
  numération (`core/etayage-position.ts`, cf. « Étayage de la notion » plus bas) —,
  jamais redéduite par index chez le consommateur : elle divergerait au premier rang
  ajouté (constat du `redacteur-contenu-francais`, sur le pluriel de « dizaine de
  mille », invariable sur « mille »).
- **`signes.ts`** (#380) — module **pur** : signes de comparaison `< = >`
  (`SIGNES_COMPARAISON`, type `SigneComparaison`), **`estSigneComparaison(answer)`** (une
  réponse texte est-elle un signe ? — aiguille `items.ts` et `ui/sprint.ts`),
  **`signeView(signe)`** (vue riche glyphe + mot-légende, mêmes classes `lqcm-sym-*` que
  les boutons-symboles de ponctuation #204 — un seul langage visuel « symbole ambigu »)
  et **`paveSignesHTML(forId)`** (pavé de 3 boutons `.pave-signe`, ordre FIGÉ « < = > »,
  `screen-only`, jamais imprimé). `items.ts` (`renderItem`) pose un champ dédié
  **`.ans-signe`** (`inputmode="none"` : pas de clavier virtuel, la frappe au clavier
  physique reste possible) suivi du pavé quand la réponse d'un item texte est un signe ;
  ni l'un ni l'autre à l'impression/corrigé. `ui/sprint.ts` consomme
  `SIGNES_COMPARAISON`/`signeView` directement pour poser ces questions en **QCM à 3
  choix** (tap direct) plutôt qu'en champ texte — le clavier virtuel n'expose pas ces
  signes, et sous chrono un QCM valide plus vite qu'une saisie. Le comportement du pavé
  (clic → remplissage, synchro `aria-pressed`) vit dans `ui/pave-signes.ts`.
- **`chiffres-romains.ts`** (#717) — module **pur** : le système de numération romain,
  borné à **1-3999**. Conversion dans les deux sens (**`enRomain(n)`**, **`enNombre(s)`**
  qui ne rend une valeur que pour la **forme canonique** — `IIII`, `VX`, `IC`, `MMMM`
  renvoient `undefined`), **`normaliserRomain`** (espaces retirés, MAJUSCULES — la seule
  tolérance du moteur, cf. ci-dessous), **`lireRomainNaif`** (décodage permissif, qui sert
  au seul diagnostic d'erreur), les **paliers** de difficulté (`palierDe`,
  `tirerNombreRomain`, `tirerPalierRomain`, **`progressionPaliers(count)`** = la suite
  ORDONNÉE additif → soustractif → milliers d'une série) et la **règle enfreinte**
  (**`regleEnfreinte(saisie, cible)`** → identifiant stable `RegleRomaine`,
  **`libelleRegleRomaine`** → la phrase montrée). Trois surfaces en dépendent, d'où le
  module à part plutôt qu'une fonction dans le fichier de données : la génération
  (`data/maths/chiffres-romains.ts`), la **correction** (`items.ts` : un item porteur de
  `saisieRomaine` est corrigé par comparaison à la forme canonique **casse repliée** —
  arbitrage mainteneur, parce que la révision, le bilan et un collage dans le champ
  atteignent la même réponse hors de la frappe) et le **feedback** (`ui/session.ts`, qui
  nomme la règle après une erreur). `items.ts` (`renderItem`) pose un champ dédié
  **`.ans-romain`** ; la mise en MAJUSCULES de la **valeur** saisie est faite en JS
  (`ui/session.ts`) — un `text-transform` CSS ne changerait que l'affiché.
- **`aide.ts`** (#272) — **aide contextuelle** des runners à interaction non intuitive,
  module **pur** : porte le **contenu** des aides (`AIDES` : titre + étapes courtes ≤ 3 +
  voie alternative + filet anti-erreur) pour 13 types (`tuiles`, `ordre`, `ordreNombres`
  #448 — même geste que `ordre`, formulation accordée aux nombres —, `tri`, `atelier`,
  `lettres`, `tableau` #394, `tableauVirgule` #711 lot 4 — aide DISTINCTE du mode « la
  virgule est à placer », et non une phrase de plus dans celle de `tableau` : c'est elle
  qui porte la règle (« juste après la colonne de l'unité demandée »), jamais la légende
  permanente sous le tableau —, `appariement` #392, `appariementEtiquettes` #731 — même
  runner et même geste, mais la colonne de droite porte des **étiquettes** et non des
  mots : « touche le mot qui va avec » y décrirait une colonne qui n'existe pas ; choisi
  sur `colonneDroite` de la 1re manche (`aideDuGeste`), comme `segmentMot` l'est sur
  `segment` —, `clicMot`, `segmentMot` #716 —
  délimiter un segment par ses deux bornes plutôt que cocher des mots —, `droiteGraduee`
  #256) et la
  **mémoire « aide déjà vue »** par profil (`ludaskia_aide_vue`, via `lsGet/lsSet`). Le
  rendu vit dans `ui/aide-exercice.ts`.
- **`tour.ts`** (#330) — **guide de première visite**, module **pur** (aucun accès DOM) :
  porte le **contenu** du tour enfant (`TOUR_ETAPES` : 3 grands repères de l'accueil —
  `.cards` / `#progression` / `#rewardNav` — chacun `{cible, titre, texte}`, ton
  « invitation » du registre des aides) et le **texte TTS par étape** (`texteTtsEtape`),
  plus la **mémoire « déjà vu » par profil** via `lsGet/lsSet` — **deux drapeaux booléens
  indépendants** sous clés préfixées profil : `ludaskia_tour_seen` (tour enfant,
  `tourVu`/`marquerTourVu`) et `ludaskia_parents_seen` (mot aux parents,
  `motParentsVu`/`marquerMotParentsVu`). Le rendu (encart mascotte, surlignage, mot aux
  parents, orchestration) vit dans `ui/tour.ts`.
- **`icon-names.ts`** — type **pur** `IconName` : noms **sémantiques** (rôle, pas dessin)
  des icônes Phosphor, pour que les modules `core/`/données typent leur champ `icon` sans
  dépendre du rendu. L'association nom → SVG est dans `ui/icon.ts`.
- **`scoring.ts`** (#349) — correction **pure** d'une feuille de réponses, **sans DOM**.
  `scoreItems(inputs: ScoredInput[]): ScoreResult` corrige une liste de champs déjà réduits
  à leurs données (id, `Item | null`, saisie normalisée, leçon), et renvoie :
  `ok`/`total`/`vides` (champs non remplis, non comptés dans `total` mais envoyés en
  révision), `errors` (items faux ou vides, pour la révision), `perLesson` (agrégat par
  leçon `id → {ok, total}`, pour les stats), et `statuses` (`Record<id, ItemStatus>` —
  `'correct'|'wrong'|'empty'` — pour le marquage DOM par l'appelant). `ui/session.ts`
  (`verify()`) lit le DOM, construit la liste `ScoredInput`, délègue à `scoreItems`, puis
  pose les marques ✓/✗ selon les `statuses` renvoyés.
- **`recap-notions.ts`** (#537, pur) — **récap éphémère de fin de séance** : décide CE QUI
  est nommé à l'enfant après un bilan, un sprint, une révision ou une étape du programme
  du jour, à partir de notions déjà résolues en libellés par l'appelant (`NotionRecap
  {id, label, categorie}` — ce module ne connaît ni le catalogue ni le stockage, ce qui le
  rend testable seul). **`contenuRecap(notions)`** dédoublonne (par `id` puis par
  `label`, deux ids pouvant porter le même libellé) et nomme jusqu'à
  **`MAX_NOTIONS_NOMMEES`** (5) notions distinctes ; au-delà, il **agrège par catégorie**
  (plafonnée au même nombre) — une liste de douze leçons ne se retient pas, et un bilan
  complet de maths peut traverser sept catégories. **`phraseRecap(contenu, tour)`** choisit
  parmi **trois gabarits** (`GABARITS_RECAP`) par rotation **déterministe** (jamais deux
  fois le même à la suite), aucun ne portant de participe accordable (le genre de l'enfant
  n'est pas connu). **`recapAutonomeMasque(kind, programme)`** éteint le récap autonome
  d'un sprint/d'une révision quand un programme du jour **actif et non complet** contient
  déjà une étape du même type — il la nommera lui-même, un double récap se contredirait
  sur la forme à deux écrans d'écart. Volontairement **sans** compte ni pourcentage
  (`NotionRecap` n'a ni `ok` ni `total`) : ce module dit ce qui a été travaillé, jamais
  comment ça s'est passé. Résolution catalogue, mémoire de page (aucune persistance) et
  rendu dans `ui/recap-seance.ts` (cf. [Rendu & interactions](ui.md)).
- **`orthographe/choix-mode.ts`** (#641, pur) — ce que l'écran de choix d'une liste a
  encore à proposer. **`modeEpuise(mots, mode)`** = tous les mots de la liste ont validé ce
  mode (une liste vide n'épuise rien) ; **`modesEpuises(mots, dicteeDispo)`** les liste dans
  l'ordre de l'escalier, bornés aux modes **requis** ; **`modesEpuisesPendant(avant, apres)`**
  isole ce qui a basculé **pendant** une séance, seule chose dont l'écran de fin doive
  parler. Le mot « épuisé » vit ICI et **nulle part à l'écran** : côté enfant il se lit « à
  bout », donc « bouton mort », exactement la lecture qu'un mode terminé ne doit pas
  provoquer (il rapporte toujours de l'XP). Répartition à l'écran dans `ui/ortho-runner.ts`.
- **`orthographe/mots-difficiles.ts`** (#618, pur) — décide ce qu'un écran de fin de
  séance d'orthographe **NOMME** parmi les mots passés par la correction guidée, plutôt
  qu'un dénombrement (« tu as bien travaillé les 10 mots de cette liste »). **Modèle
  explicite** de `recap-notions.ts` ci-dessus, qu'il ne remplace pas : l'unité pertinente
  en orthographe lexicale est le MOT, pas la notion. **`contenuMotsDifficiles(mots)`**
  dédoublonne (par forme, dans l'ordre de rencontre) et bascule sur une formulation
  **groupée non nominative** au-delà de **`MAX_MOTS_NOMMES`** (3, plus bas que les 5
  notions de #537 : un échec ne se nomme pas comme une notion travaillée).
  **`phraseMotsDifficiles(contenu, contexte)`** choisit la phrase selon l'écran porteur
  (**`ContexteMotsDifficiles`** : `pause` — mots encore en travaux, registre neutre pour
  ne pas peser sur le choix « Continuer »/« Revenir » — ; `bilan` — mots désormais
  acquis, sous l'angle de l'effort — ; `revision` — fin de révision espacée) ; le plafond
  y est **revérifié**, pas seulement dans `contenuMotsDifficiles`. Aucune quantité
  affichée, ni en chiffres ni en lettres (« Plusieurs mots », jamais « 4 mots ») : un
  compteur de fin de séance fonctionnerait comme un score inversé. Rendu et câblage dans
  `ui/mots-difficiles-view.ts` (cf. [Rendu & interactions](ui.md)).
  **Rejet écrit** (revue #618) : l'accumulateur de séance n'est PAS factorisé ici. Il
  existe en deux exemplaires — `motsDifficiles` dans `ui/ortho-runner.ts` (des `MotOrtho`)
  et dans `ui/revision.ts` (des `MotDifficile`) — avec la même garde de trois lignes
  contre les doublons. Ce sont deux **états de séance de deux runners distincts**, qui
  n'ont ni le même cycle de vie ni le même type d'élément ; les mutualiser créerait un
  couplage entre deux boucles indépendantes pour économiser un `some(…)`. Écarté
  sciemment, pour que la remontée ne revienne pas à chaque relecture.
- **`orthographe/double-appui.ts`** (pur, horloge injectable) — garde du **deuxième essai**
  de la dictée et du mot caché, puisque la saisie fausse y reste dans le champ (cf.
  [Rendu & interactions](ui.md)). **`creerGardeDoubleAppui(maintenant?)`** rend, pour UN mot
  affiché, une fonction qui reçoit chaque réponse FAUSSE avant comptage et dit `true` s'il
  faut l'ignorer : même réponse (égalité après `normalizeText`, la normalisation de la
  correction), **une seule fois** par référence, et seulement dans les
  **`DELAI_DOUBLE_APPUI_MS`** (1000 ms) qui suivent l'essai compté. Au-delà, ou à la
  deuxième revalidation, la réponse compte : sans cette borne, un enfant sûr de lui
  tournerait sur « Presque ! » sans jamais atteindre la correction guidée. **Effet de bord
  assumé** : quand elle rend `false`, la fonction enregistre la réponse comme l'essai
  compté. Elle s'appelle donc **une seule fois** par réponse fausse, juste avant de la
  compter, et jamais pour « simplement vérifier ».
- **`orthographe/dictee-*`** (#719, dictée de texte) — le **texte** facultatif attaché à une
  liste (`ListeOrtho.texte`, stocké normalisé : jamais de chaîne vide, le champ disparaît) et le
  **prompt** pour un assistant IA. Trois modules, aucun appel réseau :
  - **`dictee-texte.ts`** (pur, sans DOM) — `normaliserTexteDictee`, et la comparaison texte ↔
    mots de la liste : `cibleDeMot`/`cibleDeVerbe` (`CibleTexte` = libellé + formes admises),
    `ciblesAbsentes` + `messageMotsAbsents` (nomment les mots manquants à l'enregistrement, sans
    jamais bloquer), `segmenterTexte` (paragraphes en segments « cible » / « autour », pour la
    mise en gras), `decouperPhrases`/`compterMots`/`compterOccurrencesCibles` (mesures du gate).
    Règles : casse et ponctuation collée ignorées, **accents comptés**, apostrophe typographique =
    droite, jamais un mot dans un mot plus long ni dans un composé à trait d'union, une forme de
    plusieurs mots l'emporte sur la plus courte.
  - **`dictee-cibles.ts`** — cibles d'une liste/leçon avec **verbes résolus** (formes conjuguées
    demandées, via `lookupConjugatedForms`, asynchrone, variantes comprises ; lexique qui ne charge pas =
    verbe absent, donc repli sur l'infinitif) : `ciblesDeListe`, `ciblesDeLecon`, `listePromptDeLecon`. Ne
    matérialise **rien** en banque : une prédéfinie se lit dans `ORTHO_PREDEF`.
  - **`dictee-prompt.ts`** — `promptDictee(liste, classe)` et **`BORNES_DICTEE`** (phrases, mots,
    mots par phrase, **par classe**, `cp`→`6e`). `bornesTexte(classe, n)` : toujours **UN seul
    texte** ; la fourchette de la classe tient tant que la liste y rentre à 2 mots-cibles par
    phrase au plus, au-delà le texte **s'allonge** (au moins ⌈n/2⌉ phrases, mots par phrase
    inchangés). `classeFrancais(profil)` = ajustement par matière, sinon classe de référence,
    **`null` sans classe** (pas de classe de repli : l'UI renvoie aux Réglages). Le prompt ne porte
    que les mots, leurs indices (« comme dans », homophone, formes, verbes) et la classe : ni
    prénom ni identifiant de profil, ni URL, ni nom de fournisseur.
  Le texte lui-même ne se lit que par `texteDeLecon(state, id)` (`orthographe/lessons.ts` : liste du
  profil, sinon texte livré avec la prédéfinie) ; il s'écrit par `definirTexteListe` et les
  paramètres `texte` de `ajouterListe`/`majListe` (`orthographe/store.ts`), `parseOrtho` écartant à
  la lecture toute valeur non-chaîne d'un import.
- **`orthographe/comme-dans.ts`** (#793, pur) — le « comme dans » d'un mot : UN **actuel**
  (`MotOrtho.commeDans`) plus un **défaut** qui survit à son vidage. Défaut =
  **`commeDansNatif(mot)`** (valeur de la première leçon native `ORTHO_PREDEF` qui contient le
  mot), sinon le dernier « comme dans » non vide saisi pour ce mot dans la banque **du profil
  passé en argument** (champ facultatif `MotOrtho.dernierCommeDans`, posé au vidage, sans
  migration). **`commeDansParDefaut`**, **`commeDansPropose`** (actuel puis défaut : ce que le
  formulaire des listes propose à la frappe et au collage, annoncé par `#orthoStatut`) et
  **`commeDansLeconNative`** (ce que dicte une leçon native, `estLeconNative` dans
  `lessons.ts`, et ce qu'affiche sa page de relecture). Listes et révision ne lisent que
  l'actuel. `store.ts` : une leçon native ne réécrit plus le « comme dans » d'un mot existant ;
  vider un « comme dans » (ou les formes) l'efface. Les verbes de la liste se préremplissent
  sur « il » et « ils » (`ui/ortho-liste.ts`).
  **Rejet écrit** (#793) : sur une ligne chargée dont le parent change le mot, l'exemple non
  retouché est remplacé par la proposition du **nouveau** mot, ou **vidé** s'il n'en a pas ;
  on ne garde jamais l'ancien exemple. Une phrase fausse dictée à l'enfant ne se voit pas,
  un champ vide se voit.
- **`orthographe/dictionnaire.ts`** (#798, pur ; rendu dans `ui/ortho-liste.ts`) — **alerte
  « mot absent du dictionnaire »** du formulaire de liste. L'enfant est corrigé contre la saisie
  **exacte** du parent : « ecole » fait compter faux celui qui écrit « école ». Le formulaire
  consulte donc le lexique (`appartenance`, #662) et pose une note sous le champ, **sans rien
  bloquer** : la liste s'enregistre telle quelle, la correction de l'enfant ne change pas.
  - **Quand** : le parent QUITTE (blur) le champ « Mot » (infinitif d'un verbe compris) ou l'un
    des quatre champs de forme ✍️. Texte : « « ecole » n'est pas dans le dictionnaire : vérifie
    l'orthographe, ou garde-le s'il est juste. » (`texteNote`, 0,9 rem, `overflow-wrap: anywhere`).
    Elle ne dit jamais que le mot est faux : un mot juste mais rare peut manquer.
  - **Jamais notés** : un mot à **majuscule initiale** (nom propre supposé), un jeton **sans
    lettre**, le « comme dans » (phrase libre, hors périmètre).
  - **Découpage** (`motsAVerifier`, `motsHorsDictionnaire`) : mot par mot, ponctuation de bord retirée,
    sans doublon. Un mot absent tel quel est **recoupé** avant d'être déclaré absent : après
    l'élision (« l'école » → « l' » + « école ») et sur les traits d'union (« dis-moi »).
  - **Rouverture d'une liste** : les notes sont posées d'emblée, **sans annonce**. **Collage**
    multi-lignes (`onPasteMot`) : **une seule annonce**, qui compte et nomme (« 2 mots ne sont pas
    dans le dictionnaire : … », `annonceIntrouvables`), fusionnée avec celle des exemples proposés.
    **Limites assumées** (relecture qualité #798, ne pas re-remonter) : cette annonce unique
    attend la réponse du dictionnaire, donc les exemples proposés sont dits plus tard qu'avant
    #798 sur un réseau lent ; c'est le prix d'une seule annonce (critère 10) plutôt que deux qui
    se chevauchent. Et si le parent quitte la 1re ligne collée avant la réponse, son blur
    l'annonce à part : deux annonces au lieu d'une, cas rare, sans perte d'information (les
    notes sont justes).
  - **Dictionnaire injoignable** : `appartenance` rend `inconnu`, jamais une absence ;
    `motsHorsDictionnaire` rend alors `null`, aucune note n'est posée, et la valeur est
    **revérifiée au blur suivant**, y compris une valeur déjà vérifiée avant la panne. Un blur
    sans changement de valeur ne réannonce rien ; un champ retiré du formulaire pendant la
    vérification n'annonce rien.
  - **A11y** : la note est reliée au champ par `aria-describedby` tant qu'elle est visible ;
    l'annonce passe par `#orthoStatut` (`DELAI_ANNONCE`) ; le **focus n'est jamais déplacé**.
  **Rejet écrit** (#798, règle #585) : la tolérance **oe ≡ œ**, les **graphies proches** et les
  **suggestions de correction** ont été **refusées par le mainteneur le 11/12/2026**. La
  correction compare à la saisie exacte du parent : s'il a tapé « coeur », c'est peut-être son
  clavier, et l'enfant aura le même. Ne pas le re-proposer en relecture.
- **`orthographe/formes-proposees.ts`** (#794, pur ; rendu dans `ui/ortho-liste-formes.ts`) — les
  formes masculin/féminin × singulier/pluriel dont **✍️ remplit les champs vides**.
  `formesProposees(state, mot)` : la **banque du profil** d'abord, le lexique
  (`formesNomAdj`, #662) sinon ; n'importe quelle forme du mot suffit. La priorité est **par
  mot, pas par champ** : une case laissée vide en banque n'est pas complétée par le lexique.
  Un mot à plusieurs tableaux différents est `ambigu` (rien n'est rempli). Ne rejette
  jamais : lexique injoignable = `inconnu`. S'y ajoutent `champsARemplir` (jamais une case
  déjà remplie) et les textes d'annonce.
  - **Quand** : seulement à l'**ouverture** du panneau par le parent (ligne en mode mot), jamais
    à la frappe, au collage, au blur ni à la réouverture d'une liste. Saisir une liste sans
    ouvrir ✍️ ne cherche aucune forme.
  - **Une tentative par ligne et par mot** : refermer puis rouvrir ne remplit pas ce que le
    parent a vidé. Une ligne chargée qui a déjà des formes compte comme tentée. `inconnu`
    n'est pas retenu. Une réponse périmée (mot changé, panneau refermé, ligne retirée) est
    ignorée.
  - Les formes remplies sont **enregistrées** même sans retouche du parent.
  - **Elles suivent le mot**, comme le « comme dans » de #793 : changer le mot (frappe ou
    collage) vide les champs que l'appli a remplis et que le parent n'a pas retouchés, et
    oublie la tentative. Ce vidage ne compte pas comme une modification du parent :
    enregistrer n'efface pas les formes que la banque a déjà pour le nouveau mot.
  - Un champ vide qui a le **focus** à l'arrivée de la réponse n'est pas rempli : la frappe du
    parent s'ajouterait à la forme.
  - **Signes** : deux lignes en tête du panneau, jamais live. « n formes ajoutées… : vérifie-les. »
    (`.ortho-formes-info`, le même texte que l'annonce, pour le parent qui ne l'entend pas) ou
    « Plusieurs mots différents s'écrivent… » (`.ortho-formes-ambigu`). Elles restent tant que le
    mot ne change pas. Le texte est aussi annoncé par `#orthoStatut`, origine « formes » (voir
    `ui/annonce.ts` dans `ui.md`).
- **`compteur-etoiles.ts`** (#559, pur) — texte du compteur `#recLecon` (carte accueil
  « Une leçon à la fois ») : **`compteurEtoilesHTML(état)`** choisit entre deux
  formulations selon que le cumul **tous niveaux** (`starsCumul`) dépasse ou non les
  étoiles du niveau actif — **multi-niveaux** : le cumul reste le chiffre mis en
  avant (formulation gelée, #225), l'objectif de la classe passant en sous-ligne ;
  **mono-niveau** : la progression scopée, nommant toujours le mot « étoile ». Jamais
  de « 0 sur N » brut dans aucune branche (un zéro se lit comme une note). Extrait de
  `ui/render.ts`, qui ne fait plus qu'assembler l'état (`starsEarned`,
  `starsEarnedAll`, catalogue du niveau actif) et l'injecter — le texte était jusque-là
  inline et hors de portée des tests.
- **`carte-tour-fait.ts`** (#276, pur) — texte de la carte d'accueil quand plus rien
  n'est à travailler (même découpage que `compteur-etoiles.ts` ci-dessus, et pour la
  même raison : un texte isolé dans un module pur est testable). **`VARIANTES_TOUR_FAIT`**
  — trois formulations strictement SYNONYMES (jamais des angles différents, qui
  laisseraient croire à un changement d'état à un enfant qui recroise la carte des
  semaines plus tard) — et **`varianteTourFait(tour)`** choisit par rotation
  déterministe sur un entier quelconque (l'appelant, `ui/lecon-du-jour.ts`, passe le
  jour du mois : aucun état gardé ici). Le texte nomme le **périmètre réel** (« ici »,
  « cet écran »), jamais « ta classe » ni « fini » sans borne — l'app ne couvre ni
  l'oral, ni la lecture, ni la production d'écrit. **`TEXTE_ENTRETIEN_TOUR`** est la
  phrase fixe d'entretien qui suit (« garder tout ça bien en tête »). Cette carte n'est
  qu'une TRACE calme : la célébration (modale + confettis) a déjà eu lieu au moment où
  le tour s'est achevé, via le trophée de tour (`rewards.ts`, cf. « Enregistrement,
  catalogue & ordre pédagogique » ci-dessous, et [Gamification](gamification.md)).
- **`segment-bornes.ts`** (#716, pur) — diagnostic d'un **segment mal délimité** (widget
  « Repère le groupe nominal », cf. [Rendu & interactions](ui.md)) : un enfant qui
  délimite un bloc par deux bornes se trompe presque toujours sur un **bord**, jamais
  au milieu. **`intervalleDe(indices)`** réduit un ensemble d'indices à ses deux
  extrêmes (`null` si vide) ; **`ecartBornes(choisi, attendu)`** compare l'intervalle
  choisi à l'intervalle attendu et rend la phrase qui nomme l'écart — « pas de
  recouvrement » (chercher ailleurs), **un** bord qui a glissé, ou les **deux**
  (propositions jointes par « et », chacune AUTOSUFFISANTE plutôt que factorisée :
  un enfant reprend ses bornes une à une). `null` quand les deux segments coïncident
  (rien à dire) ou quand rien n'a été choisi. Ne nomme jamais la notion travaillée
  (« le groupe nominal ») : c'est le widget appelant qui porte ce vocabulaire, pour que
  la fonction reste valable au jour où un autre exercice fera délimiter un segment
  d'une autre nature.

## Déplacements sur grille (#762)

Format d'exercice **`deplacement`** (`ExerciceDeplacement`, `exercise.ts`) : famille
d'instructions (`absolue` | `relative`), grille, départ, orientation, et une
`tache` `suivre` (suite + `arrivee`) ou `programmer` (cible, `max`, `exemple`).
`arrivee` et `exemple` sont **stockés** au tirage et revérifiés par le schéma du partage.

- **`deplacement.ts`** — moteur **pur et générique** (aucun import de catalogue, de
  journal ni d'UI, aucun texte français) : `simuler`, `issueVersCible`, `plusCourtChemin`.
  Les **primitives de grille** y vivent et ne se recopient pas : `memeCase`, `estVirage`,
  `lettreColonne`, `nomCase`, `caseDepuisNom`.
- **`deplacement-lecon.ts`** — logique de la leçon : textes, description unique de la
  grille (écrite et parlée), erreurs simulées, journal, item de repli et
  **`corrigerDeplacement`**, la seule correction de tous les chemins. `selonNature`
  aiguille sur `tache.nature` de façon **exhaustive** (une nature nouvelle ne compile pas).
- **`deplacement-papier.ts`** — face imprimée et **`CONSIGNE_FICHE`** (les règles, une fois
  en tête de fiche, une par famille).
- **`ExerciseType.ficheImprimee?: { mode, consigne }`** — fiche imprimée tirée dans un
  autre mode que l'écran (sans effet à l'écran ni sur le bilan imprimé). Convention : un
  **`\n` dans une consigne de fiche devient un saut de ligne** (`items.ts`).
- **`Item.deplacement?`** — porte l'exercice : `renderItem` en tire la face papier, le
  bilan partagé y monte le widget. Le `text` de l'item de repli n'est affiché nulle part à
  l'écran, il sert au journal et aux invariants du catalogue.
- **Partage** : schéma et vérificateur dans `partage/exercices.ts` ; `partage/passage.ts`
  porte `statutDeplacement` et **refuse** un bilan contenant un « programmer ».
- **Hors leçon** : `QuestionRevision` a un `kind: 'deplacement'` et `ReponseQuestion`
  (parcours de bilan) aussi.

## Enregistrement, catalogue & ordre pédagogique

- **`lesson-run.ts`** — **`recordLessonRun()`** : enregistrement d'un essai
  (série, stats par leçon, XP, montée de niveau, étoile, objectif, trophées),
  **commun à tous les rendus** (fiche en saisie *et* runner QCM) pour garantir la
  **parité** entre modes — aucun mode n'est plus rentable qu'un autre (#69). En mode
  `'lecon'`, appelle aussi **`recordEssaiLecon`** (#485, avancement/report de la leçon
  du jour, cf. `report-lecon.ts`) : **seul** point d'entrée qui enregistre un essai
  COMPLET en mode leçon, jamais le sprint ni les bilans. Transmet aussi à
  `recordLessonStats` la **référence** (#498) de la leçon jouée en mode `'lecon'` ; pour un
  bilan, cette référence est depuis #636 l'id du **BILAN FAVORI** dont la session est le
  lancement (`LessonRunInput.favoriId`, posé par `ui/navigation.ts:setCurrentFavoriId` au
  seul chemin d'un bilan, `ui/bilan.ts:runBilanConfig`) — absente pour un bilan de catégorie
  (express/complet) ou une sélection composée à la volée, qui n'ont pas de cible unique à
  désigner pour l'attribution du programme du jour (cf. `core/seance.ts` ci-dessous). Le
  calcul trophées/niveau qu'il fait ici (`evaluateTrophies` + `recompensesEntre`)
  reste **volontairement** local, non délégué au module partagé
  `recompenses-fin.ts` (ci-dessous, #659) : le libellé d'un trophée y diffère
  (« Nouveau trophée » ici, « Trophée » pour le chemin factorisé), et l'issue
  **gèle** ce comportement plutôt que de l'harmoniser au passage — cf.
  [Gamification](gamification.md).
- **`catalog.ts`** — hiérarchie `SUBJECTS` / `CATEGORIES` / `LessonDef`
  (`id, label, subject, category, levels: SchoolLevel[], exerciseType` — #225). La
  plupart des familles de leçons passent par **`toLessonDefs(inputs, opts)`** (#373) :
  fabrique qui mappe une liste `LessonInput` (#347, cf. [Contenu & leçons](contenu-et-lecons.md))
  en `LessonDef[]` — `opts.subject`/`category` fixes, et `levels`/`rubrique`/
  `excludeFromSprint`/`repere` optionnels, chacun soit une valeur fixe soit une fonction
  `(input) => valeur` quand il dérive de la donnée ; un champ résolu à `undefined` est
  omis. `labelNiveau`, `labelImpression` et `labelImpressionNiveau` (#777) sont remontés
  TELS QUELS depuis `LessonInput`, comme l'étayage : ils nomment UNE leçon.
  **`etayage?: EtayageEntree[]`** (#490) est remonté TEL QUEL depuis
  `LessonInput` — aucune résolution fixe/fonction comme les champs ci-dessus, juste le
  contenu d'étayage rédigé au plus près de la leçon (cf. « Étayage de la notion »
  plus bas) ; absent = pas de panneau pour cette leçon. **`motsCles?: string[]`** (#718,
  même régime que `etayage` : remonté TEL QUEL) — mots-clés de recherche côté enfant,
  portés aussi par `CATEGORIES` ; optionnel dans le TYPE mais **exigé en pratique** sur
  tout le catalogue réel par `tests/mots-cles-gate.test.ts` (cf. [Tests](tests.md)), qui
  échoue en nommant la leçon ou la catégorie sans mot-clé. **`labelNiveau?: Partial<Record<SchoolLevel, string>>`** (#436) est le **surcroît
  optionnel** qui permet à une leçon multi-niveaux de se **nommer** différemment selon la
  classe (« Clique sur le nom » au CE2, « Clique sur le nom noyau » au CM1, « noyau » étant
  du vocabulaire CM1) : `label` reste le libellé par défaut et **doit rester juste à tous les
  niveaux** (les rares écrans sans niveau sous la main l'affichent tel quel — perte de
  précision, jamais contresens). Résolution à la LECTURE via **`labelLecon(lesson, niveau)`**
  (`levels.ts`), au seam qui connaît le niveau : `niveauLecon` en UI (helper partagé
  `leconTitreHTML` pour les runners, cf. [Rendu & interactions](ui.md)), niveau du profil
  **consulté** dans l'espace encadrant et à l'impression. **`labelImpression?` /
  `labelImpressionNiveau?`** (#777, critère 19) sont le surcroît symétrique pour le
  **papier** : un libellé d'écran qui décrit un geste (« Clique sur le verbe », « Familles
  de mots à relier ») ment sur une feuille. Résolus par **`labelImpressionLecon(lesson,
  niveau)`** (`levels.ts` : par niveau, sinon `labelImpression`, sinon le libellé d'écran),
  lus par les SEULS chemins d'impression (titre de fiche en `printMode`, `themeImpression`
  des blocs de `bilanBlocksForIds`). Tenu par `tests/impression-gate.test.ts`. Un bloc du
  bilan n'a pas de consigne, sauf « Coche la bonne réponse. » pour un QCM (#289), remplacée
  par **`ExerciseType.consigneQcmImprimee`** si le type en déclare une (#824) ; un type
  peut demander la sienne avec **`ExerciseType.consigneAuBilan`** (#755, opt-in), que
  `bilanBlocksForIds` résout au niveau du bloc (`consigne`) : réservé aux saisies dont
  l'énoncé seul ne dit pas quoi écrire (premier usage : `fr-gram-nom-ou-verbe`).
  **`repliAppariement`** (#777, critères 2 et 20) replie une manche « relier » hors de son
  widget en question **à choix**, sur une paire choisie par une **empreinte** de la manche
  (fonction pure : la séance partagée doit retrouver le repli de la fiche ordinaire) : à
  étiquettes, « Dans « son vélo », quelle est la nature du mot « son » ? » avec **toutes** les
  étiquettes de la leçon en choix, dans son ordre (`ExerciseType.etiquettesRelier` :
  « déterminant, nom, adjectif », même quand la manche n'en porte que deux) ; à mots, la
  question de `ExerciseType.questionRelier` (déclarée par la leçon) avec **quatre** choix
  en ordre alphabétique — la réponse, un intrus de la manche (faux-ami) et deux autres mots
  de sa colonne de droite, choisis par la même empreinte (`choixRelierAMots`).
  Le repli « clique sur le mot » d'une phrase à **deux cibles possibles** (deux groupes
  nominaux) cite le repère de la consigne d'écran, porté par l'exercice (`ancre` du
  `clicMot`, #777 critère 27) : « Recopie le groupe nominal qui contient le mot « oiseaux » :
  … », à l'écrit comme au texte lu.
  Seule la conjugaison (`FRENCH_LESSONS`) reste hors du helper : son `exerciseType`
  est **calculé** (`conjugationType(verbId, tense)`), pas porté par l'entrée, donc son
  descripteur n'est pas un `LessonInput`. Helpers
  `getAllLessons/getLessonById/getLessonsBySubject/getLessonsByCategory` (ces deux
  derniers acceptent un `niveau?` optionnel : avec un niveau, ils **filtrent ET trient
  selon l'ordre pédagogique** #208, cf. `ordre.ts` ; sans niveau, ordre de déclaration),
  `MATH_LESSON_NUM` (pont id→`bilanQ`), et **`genLessonItem(lesson, level?)`** qui produit
  un `Item` pour n'importe quelle matière. Trois chemins, départagés par
  **`isLegacyMathLesson`** : maths **hérités** (calcul mental, dans
  `MATH_LESSON_NUM`) → `bilanQ` ; maths **modernes** (conversions #89, monnaie #96,
  numération #98…, moteur `ExerciseType`) → item depuis `generate()` (le `@` place
  le champ), `kind` déduit de la réponse via `answerEstNumerique` (nombre → `num`,
  signe `<`/`=`/`>` → `text`) ; autres matières → item **texte**. Ajouter une leçon
  math hors calcul mental ne touche donc plus à `bilanQ`/`LESSONS`.
  Catégories maths (#92) : `math-numeration`, **`math-calcul`** (opérations
  **posées**, à ne pas confondre avec **`math-calcul-mental`**, les 15 leçons de
  calcul mental historiques), `math-grandeurs-mesures`, `math-geometrie`. Les
  catégories sans `LessonDef` sont **légitimes** : la navigation affiche un écran
  « Bientôt disponible », les trophées de catégorie ne sont générés que pour les
  catégories peuplées (`rewards.ts`), et le sprint/bilan d'une catégorie vide ne
  tire rien (retour accueil / no-op) plutôt que de planter.
  **`estEligibleSprintHorsNiveau(lesson)`** (#630) réunit, en un seul prédicat, l'exclusion
  déclarative (`excludeFromSprint`) et les sept helpers `exerciseKind` ci-dessus
  (posée, ordre, tri, problème, appariement, clic-mot, droite graduée) : `ui/sprint.ts`
  (tirage) et `tests/sprint-tts-gate.test.ts` l'appellent tous deux, pour que le gate du
  texte parlé du sprint interroge exactement le même pool que ce qui est tiré — un
  pool reconstitué à la main dans le test aurait divergé au premier format ajouté.
  **`sprintJouable(lessonIds)`** (#778) dit si une sélection peut alimenter un sprint : au moins
  une leçon connue et éligible, soit le pool que tire `startCustomSprint` pour un favori. Le
  composeur de bilan (`ui/bilan.ts:lireSelection`) s'en sert pour refuser un sprint sans leçon
  jouable, à la création comme à l'édition.
- **`ordre.ts`** — **ordre pédagogique** des leçons (#208). Consomme la table de
  données `data/ordre-pedagogique.ts` (`ORDRE_LECONS[matière][niveau]` = liste d'`id`
  **ordonnée** = progression de l'année, validée avec `pedagogue-primaire`) et expose
  `ordreLecons` / `positionLecon` / `trierParOrdre`. Le tri est **stable et TOTAL** :
  une leçon absente de l'ordre est reléguée **en queue** (ordre de déclaration), jamais
  perdue. `getLessonsBySubject/ByCategory` trient via lui dès qu'un `niveau` est fourni.
  **Invariant gardé par test** (`tests/ordre-pedagogique.test.ts`) : toute leçon figure
  dans l'ordre de chacun de ses niveaux → **ajouter une leçon impose de l'insérer dans
  `ORDRE_LECONS`** (sinon le test échoue ; cf. agent `integrateur-lecon`).
- **`lecon-du-jour.ts`** — la **« leçon du jour »** (#208), pure : le prochain pas à
  travailler, mis en avant sur l'accueil. Entrelace les séquences par matière — chacune
  à **son** niveau actif (`niveauActifMatiere` → multi-niveau natif) — en **alternance
  1:1 sur les leçons restant à franchir** (`sequenceLeconDuJour`), et renvoie la
  **première franchissable** (`leconDuJour`). **« Franchie » (#485)** = étoilée au
  niveau actif (`loadStars`) **OU** réussie à `SEUIL_FRANCHIE` (70 %, cf.
  `report-lecon.ts`) sur un essai **complet en mode leçon** (`loadLessonReports`) : le
  sans-faute exigé pour AVANCER bloquait indéfiniment un enfant qui n'atteignait jamais
  l'étoile sur une leçon donnée ; la MAÎTRISE durable, elle, reste portée par la révision
  espacée (`revision.ts`), pas par cet avancement. **Report** : une leçon travaillée sans
  être franchie est mise de côté (`enReport`) — au plus `MAX_REPORTEES_MATIERE` (2) à la
  fois par matière, la plus anciennement reportée revenant d'office au-delà — et compte
  quand même comme de l'« avancement » de sa matière pour l'alternance (sinon la matière
  garderait la main et proposerait aussitôt la suite, à l'opposé de l'intérêt du
  report). Si tout ce qui reste à franchir est reporté, `sequenceLeconDuJour` **replie**
  sur les leçons mises de côté (la plus anciennement reportée d'abord) plutôt que
  d'annoncer un programme terminé. Le round-robin **part de la matière la moins avancée**
  (leçons franchies + reportées dans sa séquence ; égalité → ordre du catalogue) : comme
  l'accueil n'affiche que la **tête** du fil, c'est ce tri qui fait réellement alterner
  la leçon proposée — sans lui, la tête restait celle de la 1re matière déclarée jusqu'à
  épuisement de son programme (#484). `leconSuivante` = contournement « voir une autre
  leçon » (jamais de mur). Reste **distinct** de la révision espacée (avancer vers le
  neuf ↔ entretenir l'acquis) et du défi du jour.
  **Classe précédente (#724)** : chaque file peut s'ouvrir sur une leçon d'en dessous
  (`insertionsClassePrecedente`), lue dans les cartes BRUTES `bas` — 4e paramètre ajouté à
  `sequenceLeconDuJour`/`leconDuJour`/`leconSuivante`, défaut `loadCartesBrutes()` — jamais
  dans l'avancement qui ordonne les matières, ni dans le tour : seule la classe suivie
  avance. Deux sources, **jamais cumulées** : (1) les **PRÉREQUIS** de la tête
  (`core/prerequis.ts:prerequisOuverts`) déjà **travaillés** en dessous sans être franchis,
  dans l'ordre pédagogique de leur classe — un prérequis jamais travaillé n'est jamais
  inséré d'office (il se propose ailleurs, cf. `etayage.ts`/l'historique des erreurs) ;
  (2) sinon l'**APPOINT** : la plus fragile des leçons commencées en dessous (même ensemble
  et même tri que #723), une fois `APPOINT_SUIVIES_ENTRE_DEUX` (3) leçons de la classe
  suivie **ACQUITTÉES** (franchies ou mises de côté) depuis le dernier **franchissement
  daté** d'une leçon d'en dessous (`EtatReport.franchieLe`, cf. `report-lecon.ts`
  ci-dessous) — et seulement tant qu'il reste au moins `APPOINT_SUIVIES_RESTANTES_MIN` (3)
  leçons à franchir dans la classe suivie, sinon celle-ci garde la main en fin de
  programme. Le franchissement d'un prérequis remet aussi ce compte à zéro : il tient lieu
  de leçon d'en dessous pour sa fenêtre. Rien de tout ça ne verrouille (le report ordinaire
  s'applique à une leçon d'en dessous mise de côté, « voir une autre leçon » y passe aussi).
  *Rejet écrit* : le rythme « une classe suivie sur quatre » se **suspend**, sans jamais
  remettre le compte à zéro, tant qu'**aucune** fragile n'est **proposable** (`find(proposable)`
  renvoie `undefined` — les candidates identifiées sont toutes actuellement mises de côté) ;
  « tant qu'il en reste » s'entend donc des fragiles proposables, pas de l'ensemble brut. Même
  logique que la trêve de report de la leçon du jour (#485) et que le critère 5 des
  prérequis (une exigence sans candidat proposable ne s'insère pas non plus).
  *Checklist* : `stars`, `reports` et `bas` sont rechargés par CHAQUE appelant par défaut
  (`loadStars()`/`loadLessonReports()`/`loadCartesBrutes()`) — l'accueil, à lui seul, en
  déclenche plusieurs lectures indépendantes (leçon du jour, « à revoir », étayage). Négligeable
  aujourd'hui (lecture `localStorage` synchrone, petit volume) ; à reprendre en chargeant une
  fois par rendu d'accueil puis en injectant, si le catalogue grossit au point de le faire sentir.
  **Leçons exclues (#821)** : hors du fil (classe précédente comprise), mais toujours comptées
  dans l'avancement qui ordonne les matières — exclure n'est pas un travail de l'enfant.
  **`tourMatiereFait(subject, stars?, reports?, exclues?)`** (#276, pure) répond à une question
  différente de `leconDuJour` : reste-t-il quelque chose à franchir dans **une seule**
  matière, à **son** niveau actif ? Même barre que le fil (`estFranchie` : étoilée OU
  réussie au seuil), volontairement **plus lâche** que `starsAll` (« Sans faute
  partout », qui exige l'étoile sur chaque leçon) — c'est justement le chemin franchi
  au score, jamais étoilé, que rien ne fêtait avant #276. Une matière sans aucune leçon
  à son niveau ne compte **pas** comme achevée (sinon un catalogue vide déclencherait le
  diplôme à froid) ; une leçon mise de côté ne compte pas non plus (différée, pas
  faite). Une leçon **exclue** (#821), elle, sort du compte ; une matière entièrement exclue
  n'est pas achevée. Consommée par `rewards.ts:gSnapshot` pour peupler `toursMatiere` — cf.
  [Gamification](gamification.md) et [Niveaux scolaires](niveaux-scolaires.md) pour la
  maille matière × niveau et le calcul en direct.
- **`prerequis.ts`** (#724, pur) — lit la table **`PREREQUIS`** (`data/ordre-pedagogique.ts`,
  `Record<id, ExigencePrerequis[]>`) : une leçon **CM1-only** associée à ses leçons
  **CE2-only** prérequises, chaque exigence étant un id ou un groupe d'ids dont **un seul
  suffit**. **`anomaliesPrerequis(table?)`** (vide = table saine, testée par
  `tests/prerequis.test.ts`) valide la table : id inconnu (dépendante ou prérequis),
  exigence vide, prérequis d'une autre matière, prérequis qui n'est pas d'une classe
  **strictement inférieure** à la plus basse de la dépendante (écarte une leçon à deux
  niveaux qui couvrirait déjà la classe de la dépendante), cycle dans le graphe
  dépendante → prérequis (détecté indépendamment de la règle de niveau, pour qu'un
  assouplissement futur ne le laisse pas passer). **`prerequisOuverts(lesson, niveauActif,
  cartes)`** — une entrée par exigence dont **aucun** membre n'est franchi à SON niveau (le
  niveau juste en dessous de `niveauActif`, `niveauInferieurImmediat`), triées dans l'ordre
  pédagogique de ce niveau ; vide hors de la classe juste en dessous (au CM2, plus rien du
  CE2) et pour une leçon absente de la table. Chaque entrée porte aussi `travaillee`
  (au moins une question posée à ce niveau, tous modes) : c'est à l'appelant de filtrer.
  **Trois consommateurs, qui n'en font pas le même usage** : `lecon-du-jour.ts` n'insère
  qu'un prérequis DÉJÀ TRAVAILLÉ (cf. ci-dessus — l'insertion sur échec se déclencherait à
  chaque échec sans prouver que le prérequis manque, 27/09/2026) ; `etayage.ts:leconAvant`
  le nomme, travaillé ou non ; l'historique des erreurs (`ui/encadrant-erreurs.ts`, cf.
  [Espace encadrant](espace-encadrant.md)) le signale au parent, travaillé ou non. Entrée
  : toujours les cartes **BRUTES** (`CartesBrutes`, jamais une vue scopée qui exclurait
  précisément ce qu'on cherche) — mêmes bornes d'extinction que la consolidation de la
  classe précédente (#723) : un seul niveau d'écart, sortie définitive au franchissement
  (`estFranchie`, monotone).
- **`accueil-propositions.ts`** (#516) — arbitrage **pur** qui déduplique les deux
  cartes « à faire » de l'accueil, rendues indépendamment mais capables de proposer
  la MÊME leçon (une entrée épinglée « à revoir » n'est montrée que tant que la notion
  est faible, donc encore présente dans le fil de `lecon-du-jour.ts`, dont elle peut
  très bien être la tête). Deux sélecteurs, dans l'ordre où ils s'appliquent :
  **`choisirARevoir(entrees, leconDuJourId, cibleId?)`** (consommé par
  `ui/a-revoir-card.ts`) renvoie la première entrée qui n'est **pas** la leçon du jour
  (repli sur la tête de file si aucune alternative ; `cibleId` — bouton « voir une
  autre » — force une entrée et court-circuite la règle) ; **`choisirProchaineLecon(sequence,
  eviterId)`** (consommé par `ui/lecon-du-jour.ts`) renvoie la première leçon du fil qui
  n'est pas `eviterId` (même repli). « À revoir » cède donc la première (ses entrées sont
  toutes des consignes de l'encadrant, aucune ne prime) ; « Ta prochaine leçon » n'avance
  que si « À revoir » n'a pas pu céder (une seule entrée épinglée, et c'est la leçon du
  jour). Le doublon ne subsiste que si l'épingle est aussi la DERNIÈRE leçon restante du
  fil : mieux vaut le doublon qu'une carte qui félicite l'enfant d'avoir « fait le tour »
  alors qu'il lui reste cette leçon. Seules les entrées `kind === 'lecon'` peuvent entrer
  en collision (une liste de dictée `kind === 'ortho'` n'est pas dans le catalogue, son id
  ne se compare pas à une leçon). Les deux sélecteurs vivent ici plutôt que dans chacune
  des deux cartes, pour que l'arbitrage s'énonce en un seul endroit.
- **`report-lecon.ts`** (#485) — socle **pur** (sans stockage, même rôle que
  `maitrise.ts`) de l'avancement/report ci-dessus. `EtatReport {jours, dernierJour,
  reporteLe, reprendreLe, meilleurPct, franchieLe?}` : une entrée par leçon, créée au
  1er essai en mode leçon et vivant indéfiniment (structure bornée par le catalogue,
  aucune rétention à gérer). **`franchieLe`** (#724) date le **PREMIER** franchissement,
  **jamais réécrite** ensuite : `apresEssaiLecon` ne la pose que si l'état n'était pas
  déjà franchi avant l'essai (un franchissement legacy, antérieur à ce champ, reste sans
  date plutôt que d'être daté du jour où on rejoue la leçon). Lue par
  `lecon-du-jour.ts:insertionsClassePrecedente` pour ORDONNER les franchissements de la
  classe précédente et doser son appoint : deux compteurs de progression ne suffisaient
  pas à dater un franchissement, et une leçon à deux prérequis aurait sinon placé une CE2
  juste derrière la CM1 qui vient d'être franchie (écart tracé par un commentaire daté du
  27/09/2026 — la note de cadrage disait « pas d'état nouveau »).
  **`estFranchie(etat, etoilee)`** teste étoile OU `meilleurPct ≥
  SEUIL_FRANCHIE` (= `SEUIL_REVOIR` de `maitrise.ts`, 70 % — un seul seuil de « plus
  besoin d'insister » réutilisé plutôt qu'un second qui aurait fallu maintenir en
  synchronisation). **`apresEssaiLecon(etat, pct, now, etoilee)`** (pure, appelée depuis
  `progress.ts:recordEssaiLecon`) : franchie (score ou étoile) → garde le meilleur
  score, efface un report en cours **et REMET LE COMPTEUR DE JOURS DE BLOCAGE À ZÉRO**
  (#490 : `jours`/`dernierJour` repartent à `0`/`''`) — ce compteur pilote l'escalier
  de report ET le signal à l'adulte (`BLOCAGES_SIGNAL_ADULTE` ci-dessous) ; cumulé à
  vie, il rendait ce signal définitif, une notion butée puis maîtrisée restant
  signalée « point dur » le reste de l'année (constat `pedagogue-primaire`) : il
  décrit une difficulté COURANTE, pas un passé ; même jour civil qu'un blocage déjà
  compté → pas d'escalade (retenter dans la même séance est sain, seul le score peut
  monter) ; sinon +1 **jour** de blocage et `delaiReport(jours, pct)` calcule le délai à appliquer.
  **L'escalade compte des JOURS, pas des tentatives** ; `JOURS_AVANT_REPORT` (2) laisse
  le 1er jour de blocage sans conséquence (distraction, découverte). `delaiReport`
  réutilise l'escalier de la révision espacée (`REVISION_INTERVALLES`, 1/3/7 j via
  `CRAN_REPORT_MAX = 2`) — un seul modèle d'espacement dans l'app, pas une échelle
  parallèle à maintenir ; un score `< SEUIL_NON_ACQUIS` (40 %) fait sauter un cran de
  plus (la notion n'est pas installée, la marteler tout de suite n'aiderait pas — elle
  continue par ailleurs de revenir en révision espacée). **`enReport(etat, now)`** dit
  si la mise de côté court encore à cet instant. `BLOCAGES_SIGNAL_ADULTE` (3) est le
  seuil de jours de blocage à partir duquel l'espace encadrant signale la leçon (cf.
  [Espace encadrant](espace-encadrant.md)) — c'est aussi le même seuil qui éteint
  l'exemple d'étayage automatique (#490, `core/etayage.ts:episodeEtayable` ci-dessous) :
  passé ce point, l'appli cesse de s'auto-expliquer au moment même où l'espace
  encadrant se met à signaler la leçon, l'un et l'autre lisant le même `EtatReport`.
  Consommé par `lecon-du-jour.ts` (sélection et report), `progress.ts` (persistance)
  et `core/etayage.ts` (déclencheur de l'exemple d'avant-série), jamais directement
  par l'UI.
- **`sprint-scope.ts`** — **périmètre du sprint** (#208, pure) : `all` (toutes les
  leçons éligibles du niveau) ou `seen` (uniquement les leçons **déjà rencontrées**,
  `loadRencontrees` — pas « acquises » : le sprint consolide, y compris le fragile).
  « Rencontrée » (#478) = union de `loadLessonFirstSeen` (jouée dans l'appli) **et**
  de `vu-ailleurs.ts:loadVuAilleurs` (déclarée « vue en classe » par l'adulte, cf.
  [Espace encadrant](espace-encadrant.md)) — **seul endroit** où les deux cartes sont
  réunies : les autres consommateurs de la date de 1er passage (objectif « découvre une
  nouvelle leçon », récap encadrant « notions maîtrisées récemment ») restent aveugles
  aux déclarations. `appliquerScope` filtre, `scopeParDefaut` donne le défaut
  **adaptatif** (« déjà vues » tant qu'il reste du non-rencontré, sinon « tout »),
  `perimetreChoisissable` dit si le choix a un sens. Consommé par `ui/sprint.ts`
  (sélecteur dans l'écran de config, options vides au périmètre courant désactivées) ;
  un favori (`lessons`) ignore le périmètre. **`sansExclues`** (#821) retire les leçons
  écartées par l'encadrant, sauf d'un favori ; le bouton de sprint d'une catégorie
  entièrement exclue n'est pas affiché (`ui/sprint.ts:sprintCategorieExclu`).
- **`appoint-sprint.ts`** (#724, pur) — part **bornée** d'un sprint tirée dans les leçons
  de la classe précédente **commencées sans être franchies** : l'ensemble et le tri de
  `consolidationBasNiveau` (#723), restreints à ce que le sprint sait jouer
  (`estEligibleSprintHorsNiveau`). **`PART_APPOINT_SPRINT_MAX`** (15 %) plafonne
  **`partAppointSprint(k, n)`** = min(15 % ; k/(n+k)) : proportionnelle au nombre de
  leçons fragiles `k` tant qu'il y en a peu (pour qu'une seule ne revienne pas une
  question sur sept), plafonnée pour que le sprint reste celui de la classe suivie.
  **`fragilesSprint(filtre, cartes)`** résout cet ensemble pour un filtre tout / matière /
  catégorie, chaque matière lue à SON niveau actif. **`tirerAppoint(r, n, fragiles)`**
  (`r` injecté, tirage testable par échantillon) renvoie une leçon d'appoint avec la
  probabilité `partAppointSprint`, sinon `null`. Branché dans `ui/sprint.ts` :
  `appointDuFiltre` résout `fragilesSprint` pour le filtre courant, sauf pour un
  **favori** (sélection explicite de leçons, jamais touchée par l'appoint) ; `pickSprintDef`
  tente l'appoint avant la mini-série de matière habituelle. Les questions d'appoint se
  génèrent et se journalisent au niveau de STOCKAGE de la leçon (`niveauLecon`,
  `recordLessonStats`), sans rien changer au chemin du sprint — y compris le **record**,
  qui reste stocké à la classe active malgré cette dose de questions d'une autre classe
  (*rejet écrit*, critère 19 de #724 : la dose est bornée à 15 %, le sprint reste celui du
  catalogue de la classe suivie).
- **`sprint-decompte.ts`** (#630, pur) — le **compte à rebours du sprint**, à
  PLUSIEURS causes de gel (`CauseGel = 'correction' | 'lecture'`) qui peuvent se
  chevaucher (écouter l'énoncé pendant qu'une correction est affichée) : un seul
  concept de pause, le temps ne repart que quand la DERNIÈRE cause est retirée.
  `geler`/`degeler`/`tic` reçoivent l'heure **en paramètre** (jamais lue via
  `Date.now()` en interne, pour rester testable sans faux timers) et soldent
  d'abord le temps couru depuis le dernier relevé — sans ce solde, l'intervalle
  entre deux battements (250 ms) serait offert gratuitement à chaque écoute.
  `gelePar(cause)` distingue « le temps est arrêté » de « une correction attend
  Continuer », ce que `ui/sprint.ts` interroge pour ne jamais ignorer une réponse
  tapée pendant une lecture.
- **`sprint-item.ts`** (#630, pur) — **`genSprintQuestion(def, level)`**, extrait de
  `ui/sprint.ts` : la décision QCM/saisie et la fabrique de l'`Item` d'une question
  de sprint, pour que `tests/sprint-tts-gate.test.ts` (cf. [Tests](tests.md))
  interroge EXACTEMENT la question vue par l'enfant plutôt qu'une reconstitution
  qui aurait divergé au premier format ajouté.
- **`rubriques.ts`** (#109, extrait #718, pur) — regroupement par **rubrique** :
  `grouperParRubrique(lessons, sansTitre?)` groupe dans l'ordre d'apparition (chaque
  rubrique à la place de sa PREMIÈRE leçon), `ordreEcran(lessons)` aplatit le même
  résultat — l'ordre que l'écran de catégorie affiche (`ui/catalog-nav.ts`) et que la
  recherche (`recherche-lecon.ts` ci-dessous) doit reproduire À L'IDENTIQUE (critère 9,
  #718 : deux copies du même regroupement auraient fini par diverger sans que rien ne
  rougisse). Ne trie pas : l'appelant fournit déjà la liste dans l'ordre pédagogique
  (`trierParOrdre`/`getLessonsByCategory`). Stable, sans mutation.
- **`libelle-affiche.ts`** (#718, révisé #722, pur) — **`libelleAffiche(lesson, niveau)`** :
  le libellé qu'un enfant lit RÉELLEMENT sur sa carte. Jusqu'à #722, deux noms
  coexistaient pour les 17 leçons de calcul mental du moteur historique : le `label`
  court du catalogue (« × 4, × 8 »), affiché partout ailleurs, et le `title` de
  `core/lessons.ts` (« Multiplier par 4, par 8 »), que seul l'écran de catégorie
  montrait — une recherche indexée sur le premier ratait ce que l'enfant avait sous les
  yeux. Depuis #722 (option 1 du mainteneur : **un seul nom par leçon**), le `label` du
  catalogue **EST** ce `title` (les 17 `label` de `core/catalog.ts` reprennent
  désormais les titres de `core/lessons.ts`), et la fonction devient une pure
  **identité** sur `labelLecon` (#436, résolu au niveau) : plus de cas particulier
  calcul mental à résoudre ici. `tests/libelle-affiche.test.ts` **tient l'égalité comme
  un gate** (cf. [Tests](tests.md)) — une leçon dont le catalogue et `lessons.ts`
  diraient deux choses fait échouer `npm test`. Reste le seul point qui répond à
  « voilà ce que l'enfant lit » : `ui/catalog-nav.ts` (titre de carte),
  `recherche-lecon.ts` ET le sélecteur adulte (`catalogue-arbre.ts`, ci-dessous)
  l'appellent tous, pour garder un seul endroit à corriger si un libellé d'affichage
  devait un jour diverger à nouveau du catalogue.
- **`recherche-lecon.ts`** (#718, pur) — **`rechercherLecons(requete, source)`** : la
  recherche de leçon côté ENFANT de l'écran des matières (cf. [Modes &
  navigation](modes-et-navigation.md), [Rendu & interactions](ui.md)). Sous-chaîne sur
  `cleRecherche` (ci-dessus), inactive sous **`RECHERCHE_MIN`** (2) caractères. Le texte
  cherché est le libellé AFFICHÉ (`libelleAffiche` ci-dessus) plus les **mots-clés** de
  la leçon ET de sa catégorie, jamais le seul `label` ; les dictées de mots (pas des
  `LessonDef`) sont cherchées par leur nom, déjà filtrées au niveau par l'appelant
  (cumulatif, #243). Les leçons trouvées sont groupées par catégorie, dans l'ordre de
  l'ÉCRAN de la catégorie (`ordreEcran` ci-dessus). Pur : ni DOM ni stockage — le texte
  tapé et le débounce d'annonce vivent côté UI (`ui/recherche-lecon.ts`, cf. [Rendu &
  interactions](ui.md)).

  **Depuis #772**, `SourceRecherche.autresClasses` (absent/`false` = la recherche d'avant, à
  l'identique : adulte ayant retiré l'accès) étend la recherche aux **autres classes** :
  `ResultatLecon.niveau` / `DicteeRecherche.niveau` ne sont posés que HORS de la classe
  suivie. Règle d'unicité (`autresVersions`) : une leçon de la classe suivie n'apporte une
  autre version que si son libellé y diffère ; une leçon absente sort une fois, dans la
  classe la plus proche (`classeLaPlusProche`, `levels.ts`). Ordre : classe suivie d'abord,
  puis de la plus proche à la plus lointaine, chaque classe dans l'ordre de SON écran. Détail
  dans [Niveaux scolaires](niveaux-scolaires.md).

  **Depuis #722, le sélecteur adulte (`catalogue-arbre.ts`, ci-dessous) reprend ces
  mêmes règles de recherche** (même normalisation, mêmes mots-clés, même libellé
  affiché) — avant #722 il cherchait selon des règles propres, désormais unifiées.
  **Deux différences SEULEMENT subsistent** (documentées dans l'en-tête de
  `catalogue-arbre.ts`, pas ici pour éviter que les deux s'éloignent encore) : le
  classe suivie passe EN TÊTE côté enfant (les autres classes suivent, marquées, si
  l'accès est autorisé, #772) contre un FILTRE par jeton côté adulte ; et une
  catégorie qui correspond est ici un RÉSULTAT à part entière qui ouvre son écran SANS
  entraîner ses leçons (« conjug » ne doit pas aligner 55 boutons, critère 5), quand le
  sélecteur adulte, lui, les entraîne toutes (l'arbre EST le résultat, il n'a rien
  d'équivalent à une « carte de catégorie » seule à proposer).

## Contenu maths & génération de fiches/bilans

- **`lessons.ts`** — contenu **maths** : `LESSONS` (15 leçons CE2 constructibles
  isolément), `LESSONS_CM1` (leçons CM1, #241), `LESSONS_CALCUL_MENTAL` (lookup combiné
  CE2+CM1 pour le rendu par `id`), `bilanQ` (générateur réutilisé par le catalogue).
  **`THEMES`** (bilans express, libellé de chaque thème par numéro `bilanQ`) est
  **dérivé** de `LESSONS_CALCUL_MENTAL.map(l => l.title)` : depuis #722 (un seul nom par
  leçon, cf. `libelle-affiche.ts` ci-dessus), ce `title` **est** le `label` du catalogue,
  donc `THEMES` ne peut plus diverger de ce que l'enfant lit ailleurs. La
  **fiche imprimable** (`build()`) et la **génération interactive** (`bilanQ`,
  sprint/bilan) doivent tirer dans les **mêmes plages** — c'est `bilanQ` qui pilote
  l'anti-répétition de l'entraînement. Quand une plage n'est pas une simple borne
  numérique (cibles de **moitiés** `CIBLES_MOITIES` / `CIBLES_MOITIE_PAIR`,
  décomposition `CIBLES_DECOMPO_MULT`, dividendes exacts `DIVIDENDES_DIV_10/100`), elle
  est **centralisée en constante exportée** en tête du module et **partagée** par les
  deux chemins (#287). **Niveau (#753)** : `bilanQ(k, niveau?)` sert la **version CM1**
  d'une leçon CE2 rouverte (`VERSIONS_CM1`, module **`core/lessons-cm1-rouvertes.ts`**,
  importé par `lessons.ts` et qui n'en importe rien ; même `num`, plages et fiche propres) quand le
  niveau joue le CM1 ; sans niveau, ou au CE2, le tirage CE2 est inchangé. Les trois
  chemins passent le niveau effectif (`effectiveLevel`) : `genLessonItem`,
  `mathType(...).generate({ level })` et `buildLessonFiche`, qui retrouve la fiche par
  **`ficheCalculMental(id, niveau)`** (version CM1 si elle existe, sinon
  `LESSONS_CALCUL_MENTAL`). Une notion CM1 **nouvelle** reste une leçon distincte dans
  `LESSONS_CM1` (`levels: ['cm1']`). Les vues legacy « toutes les leçons » (`buildFiches`,
  `bilanBlocks`, `bilanHTML`) itèrent le seul `LESSONS` (CE2). Côté
  impression : `PrintScope` + **`buildPrintableDOM(scope)`** (contextuel,
  **multi-matières** via `buildLessonFiche`/`bilanBlocksForIds`), `coverHTML(scope)`
  (garde dynamique), pagination 2 fiches/A4. (`buildFiches`/`bilanHTML` historiques
  conservés.) **Corrigé (#41)** : `scope.corrige` rend le corps DEUX fois — feuille
  vierge puis réponses révélées — sur les MÊMES items (graine commune via `withSeed`),
  avec `corrigeCoverHTML` en intercalaire. Chaque passe crée un `RenderContext` frais
  (`createRenderContext({ printMode: true, corrigeMode: <bool> })`) ; `printMode` et
  `corrigeMode` sont des champs du contexte, pas un état de module (#352).
  **Rejet écrit (#753, relecture langue)** : la consigne de la fiche « Soustraire 9, 19,
  29, 39… » (« Calcule chaque soustraction. ») diffère de celle de la fiche d'addition ;
  l'écart est conservé, l'harmoniser changerait la fiche CE2 (critère 22 de #753).
- **`build.ts`** — construction **générique multi-matières** : `genItems`,
  `buildLessonFiche` (calcul mental → rendu riche via `ficheCalculMental(…).build()` ; maths
  modernes & autres matières → liste de questions, consigne « Complète. » pour les
  maths, « Écris la forme correcte. » pour le texte ; même discriminant
  `isLegacyMathLesson`), `bilanBlocksForIds` (bilans persos imprimés).
  La consigne de fiche (`ExerciseType.consigne`) est celle de la **forme écrite** : pour
  les leçons « clique sur le mot », `consigneEcrite` de la variante (« Recopie le verbe
  conjugué de chaque phrase. »), l'exercice gardant la consigne du geste pour le runner.
- **`impression-couverture.ts`** (#777, critère 23, pur) — **`FORMES_IMPRIMEES`** :
  `Record<Exercise['type'], { forme }>`, la forme imprimée de chaque format en une phrase.
  Un `type` ajouté sans entrée casse `npm run typecheck` ; `tests/impression-couverture.test.ts`
  exige une entrée non vide pour chaque format que le catalogue produit. Une liste à cocher
  (`qcmMulti` avec `liste`, #802) s'imprime avec sa consigne papier (« Entoure… ») et **tous**
  ses nombres en rangée ; le corrigé entoure les bons et écrit la phrase de corrigé.
  **Rejets écrits (#802, relecteur-impression)** : (1) le « ; » entre deux nombres reste
  collé au nombre qui le précède et peut finir une ligne (« 600 ; » puis « 720 ») : c'est la
  coupure normale d'une énumération, et le séparateur est ce qui empêche « 41 696 » de se
  lire comme un seul nombre ; (2) la phrase de corrigé côté diviseur (« Nombres dont 3 est
  un diviseur : 63, 855, 45 et 615. ») peut passer à la ligne : on ne la raccourcit pas
  (« Diviseur 3 : … » ne dit plus la relation) ; (3) au bilan imprimé d'UNE seule leçon, la
  règle à deux colonnes `.bilan-grid:has(.qcm-print-choices)` (`print.scss`), que la liste
  déclenche en reprenant la classe `qcm-print-choices`, laisse la moitié droite de la page
  vide : constaté à l'identique sur le bilan de `fr-mbp` (18/12/2026), donc commun aux
  leçons à choix et hors du périmètre d'une leçon.
- **`bilan-express.ts`** — express **borné** (~20 q, cible ~10 min CE2) :
  `expressQuestionsPerLesson` (≤ 3, 1 quand il y a beaucoup de leçons),
  `sampleExpressLessons` (tirage **pondéré** — leçons fragiles/jamais vues
  prioritaires — et **tournant** — évite le tirage précédent), et
  `buildExpressConfig` qui en fait un `BilanConfig`. Branché sur l'express de
  catégorie ; le bilan personnalisé reste explicite (non borné).
- **`bilans.ts`** — persistance des `BilanConfig` favoris (`ludaskia_bilans`) : `loadBilans`/
  `saveBilan`/`deleteBilan` sur le profil ACTIF. Depuis #636, deux accès **par UUID sans
  bascule** (sur le modèle de `chargerSeancesFor`/`enregistrerSeancesFor` de `seance.ts`
  ci-dessous), pour l'espace encadrant : **`loadBilansFor(uuid)`** (même `backfillCategory`
  que `loadBilans` — invariant à tenir, `loadBilansFor(uuidActif)` = `loadBilans()`) et
  **`deleteBilanFor(uuid, id)`** (écrit la seule clé de ce profil + `touchProfile`, comme
  `enregistrerSeancesFor`). **`modifierBilanFor(uuid, config)`** (#778) remplace un favori
  EXISTANT à la même place et sous le même id (une étape de programme qui le visait le vise
  toujours), chez ce seul profil ; ne crée jamais (id ou profil inconnu → `false`) ; recalcule
  le `categoryId` depuis les leçons (`commonCategoryId`) au lieu de reprendre l'ancien ; recopie
  les autres favoris tels que stockés ; **relit la clé après écriture** (`lsSetRaw` avale
  l'erreur d'un stockage plein) et renvoie `false` si elle n'a pas pris, sans `touchProfile`.
  **`contenuFavoriChange(avant, après)`** dit si le
  CONTENU a changé (ensemble de leçons sans l'ordre, mode effectif, questions par leçon — ni
  nom ni catégorie) : c'est ce qui décide d'abandonner une reprise.

- **`regles-justesse.ts`** (#777, pur) — **règle de justesse unique** de chaque widget :
  `tuileJuste`, `ordreJuste`, `triJuste`, `appariementJuste`, `motsChoisisJustes`,
  `chiffrePoseJuste`, `grillePoseeJuste`. Appelée par le `juste()` des widgets ET par
  `corrigerQuestion` (correction différée du bilan), donc jamais deux copies ; parité tenue par
  `tests/widgets-juste.test.ts`. **`aide.ts`** : `typeAideDuGeste` / `typeAideOrdre` donnent le
  type d'aide d'un item (révision et parcours).
- **`bilan-parcours.ts`** (#777, pur, sans DOM ; écrans : `ui/bilan-parcours*.ts`) — tout ce
  que le **bilan en parcours** décide sans écran : **`questionsDuBilan`** (tirage par
  `questionDeRevision`, donc même forme qu'en révision, sans doublon),
  **`construireParcours`** / **`planifierParties`** (catégories dans l'ordre de `CATEGORIES`,
  leçons dans l'ordre de l'écran, une leçon jamais coupée, nombre de parties **minimal** puis
  **équilibré** sous `PLAFOND_PARTIE` = 15 — une leçon seule plus grosse le dépasse),
  **`corrigerQuestion`** (réutilise les règles en place : `checkItemAnswer`, `ordreErreur`,
  `pairesErreur`, `motsMalClasses`… ; chaque `ErreurCorrigee` est déjà mise en forme pour
  l'écran de fin de partie ET pour le journal ; **`entreesJournal(c)`** rend
  `Correction.journal` quand il est plus fin que `erreurs` : division posée, #816, une erreur
  à l'écran mais une entrée de journal par étape fautive ; une division répondue au seul
  quotient, dans un bilan commencé avant #816, reste jugée sur lui), **`verdictLecon`** (≤ 3 questions : tout juste
  = « Réussi », sinon « À retravailler » ; dès 4 : réussi à ⌈0,8 N⌉, à retravailler sous la
  moitié, « Presque » entre les deux, en arithmétique entière), `syntheseParLecon` /
  `trierParVerdict`, la règle des 60 % (`minimumReponses`, `assezDeReponses`) et les
  **phrases à compteur** (`libelleScoreLu` : un score nu dit ce qu'il compte) ; tous les
  textes de l'écran (`TEXTES_PARCOURS`, `libelleTitreRecap`, `libelleTitreParcours`, `PASSE`)
  vivent ici, plus `figureDeQuestion` (`resultatsDe`, qui lit l'état de l'écran, reste dans
  `ui/bilan-parcours.ts`). La reprise
  passe par la nature `runner` de `resume.ts` : **`ResumeParcours`** (`estResumeParcours`).

## Reprise & révision espacée

- **`resume.ts`** — **reprise d'un exercice en cours** (#63, étendue aux runners
  #498), brique **pure** : stockage par profil (`ludaskia_resume`) d'instantanés
  **`ResumeSnapshot`**, union discriminée par `kind` — **`grille`** (leçon en
  saisie, seule nature des fiches : les bilans, joués en parcours depuis #777, se reprennent par `runner` ; `sheetsHTML`/`items`/`answers`/
  `activeId`/`elapsedMs`, l'état tient dans le DOM qu'on rejoue tel quel) ou
  **`runner`** (#498 : `questions`/`idx`/`score`, l'état LOGIQUE des dix runners
  « une question à la fois », qui se re-rendent eux-mêmes — granularité : la
  question **entamée**, jamais celles déjà validées) — `loadResumes`/`getResume`/
  `upsertResume`/`removeResume`/`clearResumes`, **clés stables** par identité
  d'exercice (`leconKey`, `bilanCategoryKey`, `bilanCustomKey`, `bilanFavoriKey(id)` — un slot
  par favori, seule source de cette clé : l'écran qui lance le favori l'écrit, l'éditeur de
  l'espace encadrant l'efface ; relancer écrase),
  **validation versionnée** (un instantané d'une autre version ou mal formé est
  ignoré proprement ; un instantané D'AVANT #498, sans `kind`, est lu comme une
  `grille` — seule nature qui existait alors, aucune reprise en cours perdue à la
  mise à jour), **expiration silencieuse** (`RESUME_TTL_MS`, 7 j) et **plafond**
  de stockage (`RESUME_MAX_STORED`). `now` passé en paramètre (testable sans
  horloge). Sprint et révision espacée **hors périmètre** (le sprint est un défi
  borné ; la révision est déjà persistée item par item, comme l'orthographe).
  Accès **par UUID** (#778), sans basculer le profil actif : **`hasResumeFor(uuid, key, now)`**
  (même verdict que `hasResume`, lecture SANS purge) et **`removeResumeFor(uuid, key)`**
  (n'efface que cette reprise, n'écrit rien si la clé est absente, ne fait pas `touchProfile`).
- **`revision.ts`** — **révision espacée** (#45), brique **pure** : escalier
  d'intervalles CE2 (`etatNeuf`, `avancerEtat`, `estDu`/`estAcquis` ; `now` passé
  en paramètre). État `EtatRevision` partagé par les mots d'orthographe et les
  leçons maths/conjugaison. **Hors rotation (#641)** : `etatHorsRotation()` /
  `estHorsRotation(e)` décrivent un élément qui existe mais dont le compteur d'espacement
  n'a **pas démarré** (`prochaineRevision: null` au palier 0). C'est
  l'état d'un **mot d'orthographe à l'ajout** : il n'entre en rotation qu'à sa première
  rencontre réelle (`marquerAtelierFait`), sans quoi une liste saisie par le parent et
  ouverte trois semaines plus tard arrivait avec trois semaines de dette. **Depuis #689
  (cf. plus bas), `avancerEtat` ne pose plus JAMAIS `null`** : `prochaineRevision: null`
  ne peut donc plus désigner qu'un état hors rotation, jamais un sommet « sorti pour de
  bon » comme avant — désambiguïsation dont `estHorsRotation` profite sans rien changer
  à son propre code. Cette file est aussi **consultable côté encadrant**
  (par profil, sans bascule) via `encadrant-stats.ts:revisionProfil` — cf.
  [Espace encadrant](espace-encadrant.md). **Plafond d'une session réglable par profil**
  (#439) : `REVISION_PLAFOND` (12) reste la valeur **par défaut** pour un profil non
  réglé (comportement historique inchangé) ; `REVISION_PLAFOND_MIN`/`_MAX` (6/24) et
  `REVISION_PLAFOND_CHOIX` (paliers du menu déroulant) bornent le réglage exposé dans
  l'espace encadrant (`ui/encadrant-reglages.ts`, cf. [Espace
  encadrant](espace-encadrant.md)) ; fallback + bornage appliqués à la lecture par
  `profiles.ts:getRevisionPlafond`, consommé par `ui/revision.ts:runRevisionEspacee` au
  lieu de la valeur par défaut figée.
  **Entrée en rotation bornée par un budget hebdomadaire (#690)** : le hors-rotation
  ci-dessus protège une leçon déclarée « vue en classe » (#478) contre une échéance
  prématurée, mais ne bornait pas *combien* d'éléments pouvaient démarrer leur cascade
  J+1/J+3 la même semaine — mesuré sur un profil réel, 101 déclarations groupées
  avaient posé 101 échéances à J+1, congestion dont le profil n'est jamais sorti.
  `budgetEntreesRotation(plafond)` dérive un budget de `max(2, round(plafond / 3))`
  (même principe que `plafondBasNiveau` : une dose, pas un curseur de plus), mesuré sur
  une **fenêtre glissante de 7 jours sans report du déficit** (`REVISION_FENETRE_ENTREES`
  — reporter rendrait le blocage cumulatif). `progress.ts:promouvoirEntreesEnAttente(uuid,
  now, plafond)` fait entrer trois niveaux, dans cet ordre : (1) les **rencontres
  réelles** (mot travaillé à l'atelier, leçon jouée) entrent **toujours** immédiatement et
  consomment le budget — leur J+1 à chaud ne doit jamais être retardé, le rater
  reviendrait à annuler la séance d'apprentissage ; (2) au-delà de `REVISION_ATTENTE_MAX`
  (4 semaines), un élément en attente passe devant les autres et entre **quoi qu'il
  arrive**, même budget épuisé — ce **slot réservé** est un PLANCHER et non une
  allocation (il ne s'ouvre que si aucune déclaration n'est passée par le budget normal),
  donc la charge d'une semaine ne dépasse jamais `budget + 1` ; sans lui, un enfant
  découvrant plus de mots par semaine que le budget ne verrait jamais entrer son stock
  déclaré ; (3) les autres déclarations, par ancienneté, sur le reliquat de budget. La
  file (`REVISION_FILE_KEY`, `ludaskia_revisionFile`, cf. [Données &
  profils](donnees-et-profils.md)) date chaque mise en attente et journalise les
  promotions ; ses entrées **orphelines** (sorties par une rencontre réelle sans passer
  par la promotion) sont purgées à chaque passe, `attente` n'ayant pas de borne de taille
  propre contrairement à `promues`. Appelée **uniquement à l'activation d'un profil**
  (`profiles.ts:applyActive`), jamais au montage d'un écran : l'invariant « annoncé =
  proposé » (#478) l'exige, sans quoi la carte d'accueil annoncerait zéro dû qu'une
  séance révélerait ensuite. L'algorithme d'équilibrage entre sources
  (`selectionEquilibree`, `revision-select.ts`) a été **adapté** au passage : son budget
  de vidage suit désormais le plafond pour qu'un plafond bas (6/8) n'affame plus une
  source pourtant due (cf. ci-dessous).
  **Entretien du niveau INFÉRIEUR (#232)** : une séance peut aussi ressortir, en dose
  plafonnée, des notions encore en rotation à un niveau immédiatement inférieur (un CM1
  qui entretient son CE2 — le cycle 3 REPREND explicitement des compétences du cycle 2 :
  technique opératoire posée, faits numériques mémorisés, conjugaison d'être/avoir et du
  1er groupe). **`plafondBasNiveau(plafond)`** dérive la dose du **plafond de séance**,
  pas d'un pourcentage (avis pédagogue : l'objet est « ne pas laisser tomber à zéro », pas
  « représenter le passé à proportion ») : `< 8 → 0` (entretien SUSPENDU sur la plus petite
  séance — le coût du changement de registre y pèserait plus que le bénéfice), `8-11 → 1`,
  `12-19 → 2`, `≥ 20 → REVISION_BAS_NIVEAU_MAX` (3, plafond dur). Ces éléments prennent des
  slots **DANS** le plafond, jamais en plus (la charge d'une séance ne change pas).
  Périmètre borné à **un seul niveau d'écart** — **`niveauInferieurImmediat(reference)`**
  (`levels.ts`) : rien au-dessus du niveau actif (dormant), rien à deux niveaux d'écart ou
  plus (dette gardée en stock, jamais plus retirée). Le producteur de ces entrées
  (`progress.ts:loadLessonRevisionsBasNiveau`, seul à savoir lire la clé namespacée
  `lessonId@niveau` du profil) et leur consommation (`revision-select.ts`) sont détaillés
  ci-dessous. La réécriture de l'état après une réponse — **`avancerLessonRevision(lessonId,
  reussi, now, niveau?)`** — prend ce niveau explicitement : sans lui, une réussite
  d'entretien s'inscrirait sur la clé du niveau actif et l'entrée basse resterait due à
  jamais. Le décompte partagé par les trois écrans qui posent « y a-t-il à réviser ? »
  (carte d'accueil, tuile de séance, rappel de navigation) — **`progress.ts:countDusSeance`**
  — inclut cette dose depuis #232, pour rester d'accord avec ce que la séance sert
  vraiment.
  **Rendez-vous servi TRÈS en retard (#688)** : `avancerEtat` fait deux exceptions à
  l'escalier ci-dessus, réservées à un retard réel d'au moins `REVISION_RETARD_FACTEUR`
  (2) fois l'intervalle du palier — mesuré sur un profil réel (retard médian de 10 fois
  l'intervalle du palier, 148 des 233 éléments en rotation bloqués aux paliers 0 et 1).
  Une **réussite** monte alors au palier que le délai réellement écoulé DÉMONTRE (le plus
  haut palier dont l'intervalle a été tenu en entier, fonction privée `palierDemontre`)
  plutôt que d'un seul cran, plafonné à `REVISION_CREDIT_PALIER_MAX` (palier 3) — le
  plafond borne le CRÉDIT, jamais l'avancement normal : un palier 3 réussi tardivement
  monte quand même au palier 4. Aucun crédit sans mesure antérieure (`dernierTest` nul) :
  une leçon « vue en classe » puis réussie à son premier passage n'a rien démontré. Un
  **échec** servi aussi tard CONSERVE son palier au lieu de reculer (l'échéance est
  simplement reposée à l'intervalle du palier conservé) — imputer à l'enfant un retard qui
  vient de la file n'aurait aucun sens ; un échec à l'heure ou en retard modéré recule
  toujours d'un cran, comme avant. Mécanisme totalement INERTE sur une file saine : rien ne
  change sans une correction réelle (aucune migration, rien au chargement). Le plancher
  temporel entre l'entrée en rotation et l'ancre reste de **137 jours sans échec** malgré
  le crédit — l'escalier est SUR-ADDITIF (chaque intervalle dépasse la somme des deux
  précédents), donc attendre pour se faire créditer un cran coûte toujours plus cher que
  le gagner en deux rendez-vous à l'heure ; propriété vérifiée par exploration EXHAUSTIVE
  (mémoïsée) des chemins de réussite dans `tests/revision-retard.test.ts`, pas recalculée
  à la main sur `REVISION_INTERVALLES`. Cette phrase est l'un des cinq endroits tenus par
  le gate du plancher (cf. [Tests](tests.md)). **Rejet écrit** : la fonction privée `intervalleDe` (le clamp
  d'index sur `REVISION_INTERVALLES` qu'utilise le crédit, en millisecondes brutes) et
  `libellePalier` (`encadrant-stats.ts`, ci-dessous — même clamp, pour un libellé humain)
  calculent le même bornage sans le partager : usages distincts (durée brute vs texte
  affiché), non-factorisation délibérée, dette mineure assumée.
  **Le sommet n'est plus une sortie définitive (#689)** : atteindre `PALIER_ACQUIS`
  posait jusque-là `prochaineRevision: null`, et `estDu` exigeant un palier inférieur, un
  acquis n'était donc plus jamais retesté — `rewards.ts` justifiait pourtant la prudence
  des libellés du trophée #660 par l'affirmation inverse (« un élément au sommet peut
  redescendre »), qui n'était vraie nulle part dans le code (cf.
  [Gamification](gamification.md)). `avancerEtat` pose désormais au sommet un
  rendez-vous de **contrôle** à `REVISION_CONTROLE_ACQUIS` (365 jours) au lieu de
  `null` : il ne produit donc plus JAMAIS d'échéance nulle (cf. « Hors rotation »
  ci-dessus). **`echeanceControle(e)`** / **`estDuControle(e, now)`** lisent cette
  échéance de contrôle, **distincte** d'`estDu` qui reste réservé aux non-acquis — le
  parent doit pouvoir distinguer trois notions fragiles de trois vieux contrôles de
  routine (cf. [Espace encadrant](espace-encadrant.md)). **Repli de LECTURE, jamais de
  migration** (critère 11) : un acquis d'avant ce changement porte encore `null` en
  base et se lit daté à `dernierTest + REVISION_CONTROLE_ACQUIS` au moment
  d'`echeanceControle`, sans jamais réécrire le stockage ; sans `dernierTest`,
  l'échéance rendue est `null` plutôt qu'un 1970 implicite qui rendrait tout le stock dû
  d'un coup. **Garde dans `palierApresPassage`** : l'exemption « servi très en retard »
  de #688 (qui conserve le palier d'un échec très tardif au lieu de le faire reculer) ne
  s'applique **pas** au sommet — sans ce garde, l'intervalle de référence qu'y prend
  `intervalleDe` (le dernier de l'escalier, 75 jours) ferait passer « très en retard »
  dès 150 jours après l'échéance de contrôle (365 jours), donc bien avant qu'un contrôle
  raté soit jamais rendu redescendant, ce qui annulerait le mécanisme et laisserait un
  acquis raté rester acquis pour toujours.
- **`revision-question.ts`** (#770, pur) — **`questionDeRevision(lesson, level):
  QuestionRevision | null`** : décide la **FORME** de la question servie en révision
  espacée pour une leçon due (QCM, tuiles de nombre, rangement `ordre`/`tri`, widgets
  riches `appariement`/`probleme`/`clicMot`, ou saisie `num`). `QuestionRevision` (les
  variantes de leçon, avec `lessonId`) vit ici ; `ui/revision.ts` n'y ajoute que
  `groupLabel`, `consigne` et `niveau` dans son `RevItem`. **Invariant** : la question
  servie vient du tirage qui a décidé de sa forme (en saisie, le premier tirage est
  réutilisé via `itemDepuisExercice`, sauf moteur hérité `isLegacyMathLesson` →
  `genLessonItem`). Une **comparaison** (réponse `<`/`=`/`>`, `estSigneComparaison`) sur
  une leçon à mode tuiles est retirée **en tuiles** jusqu'à obtenir un signe
  (`comparaisonEnTuiles`, borne 50 ; épuisée → dernier tirage en tuiles : un nombre en
  tuiles se joue, un signe en saisie non). Gate catalogue dans
  `tests/revision-question.test.ts` : toute leçon à mode tuiles, tout niveau, ne sert
  jamais un signe en saisie. Il tient aussi le seul trou restant : un type qui déclare le
  mode tuiles et pose des signes **doit** rendre `tuilesNombre` dans ce mode, sinon
  `comparaisonEnTuiles` rend `null` et le signe retombe en saisie.
- **`revision-select.ts`** — sélection des éléments **dus** (mots + leçons),
  **regroupés par catégorie** et plafonnés (`selectDueGroups`, `countDue`) ;
  `prochaineEcheance`/`aDesRevisions` alimentent l'état « rien à réviser » de
  l'accueil (carte conservée mais non actionnable, message valorisant + horizon).
  Un mot dont l'**atelier n'est pas fait** est écarté des **quatre** (#641,
  prédicat `motEnRevision`) : ne le faire qu'à l'entrée en rotation laisserait les
  banques DÉJÀ constituées proposer des mots jamais rencontrés, et filtrer une seule
  de ces lectures rouvrirait l'écart entre ce que la carte d'accueil annonce et ce que
  la séance sert (invariant « annoncé = proposé », #478).
  La composition de la session est **équilibrée par SOURCE** (`categoryId`) via
  `selectionEquilibree` (#45) : une « source » = une catégorie de leçon (maths,
  conjugaison…) ou l'orthographe entière (tous les mots confondus). **Phase 1
  (vidage)** : jusqu'à `REVISION_MAX_VIDAGES_SOURCES` (= 2) petites sources
  (≤ `REVISION_SEUIL_SOURCE_VIDABLE` = 4 éléments dus) sont prises intégralement,
  les plus en retard d'abord — pour permettre de « finir » une petite leçon en un
  jet — **mais dans la limite d'un budget** qui réserve un slot à chaque source du
  round-robin. **Phase 2 (round-robin)** : les slots restants sont répartis à tour de
  rôle entre les sources restantes (grosses + petites non vidées), chacune cédant son
  item le plus en retard. **Deux garde-fous** contre la famine d'une source : le vidage
  est plafonné à 2 sources **et** son budget de slots est plafonné pour laisser une
  place au round-robin — ce second garde-fou est indispensable depuis que le plafond est
  réglable et peut descendre bas (#439), sinon une session courte serait entièrement
  raflée par le vidage. `countDue` reste sur le total non plafonné (base du décompte) ;
  **l'affichage de la carte d'accueil, lui, ne l'est plus depuis #478** : au-delà d'une
  séance, il annonce l'EFFORT DU JOUR (le plafond, ce que la séance proposera vraiment)
  plutôt que ce total — une déclaration massive « vu en classe » peut rendre des
  dizaines de leçons dues d'un coup, et un compteur à trois chiffres qui ne descend pas
  malgré le travail serait décourageant (`ui/render.ts:fillRevisionRecord`).
  **Entretien du niveau inférieur (#232)** : `selectDueGroups`/`countDue`/`prochaineEcheance`/
  `aDesRevisions` prennent tous un dernier paramètre optionnel **`bas: LeconBasNiveau[]`**
  (`{lessonId, niveau, etat}`, contrat porté ici, produit par
  `progress.ts:loadLessonRevisionsBasNiveau`) — absent ou vide ⇒ comportement V1 strictement
  inchangé (niveau actif seul). **`budgetEntretien(nbActifs, plafond)`** borne la dose de
  `plafondBasNiveau` par ce que le NIVEAU ACTIF apporte vraiment (jamais plus que son nombre
  d'éléments dus, sauf s'il n'y en a aucun : la dose est alors bornée à 2, pour qu'une séance
  ne RÉTRÉCISSE jamais le jour où la dette active augmente). **`collectBasNiveau`** sélectionne
  les éléments dus du lot : ni équilibrage entre sources (le budget, ≤ 3, est trop petit pour
  un round-robin), ni compétition de retard avec le niveau actif — après des mois au-dessus,
  une échéance basse est systématiquement plus en retard et raflerait tout sur un tri commun,
  le retard n'est donc JAMAIS comparé entre niveaux — mais un tri interne par « le plus
  longtemps SANS TEST RÉEL » (`dernierTest`), pour faire tourner le stock plutôt que laisser
  un élément moisir (jamais testé passe d'abord). **`insererAppoint`** (ex-`insererEntretien`,
  renommée depuis #689 pour servir les deux appoints ci-dessous) glisse chaque élément
  dans la séance déjà GROUPÉE (jamais avant : une insertion à plat serait de toute façon
  recollée au bloc de sa catégorie une fois groupée, donc ne déciderait de rien) selon deux
  règles ordonnées : **jamais en clôture de séance** (un échec recule d'un palier — clore sur
  une notion presque acquise la ferait échouer par fatigue, pas par méconnaissance) prime sur
  **après les éléments actifs de sa catégorie** sinon. Cas assumé : avec une seule catégorie
  active, un entretien d'une AUTRE catégorie ouvre forcément la séance (il ne peut être ni
  premier ni dernier d'une liste de deux) — préféré à une clôture, au prix d'un lot
  identifiable en tête.
  **Contrôle des acquis (#689)** : `collectControle` sélectionne les acquis dont
  `estDuControle` est vrai — mots, leçons du niveau actif, et leçons du niveau inférieur
  (`bas`, symétriquement à l'entretien) —, dans la limite d'un budget qui n'est **jamais**
  un curseur propre mais le **reliquat** de plafond laissé par le niveau actif et
  l'entretien (`plafond - actifs.length - entretien.length`, servi en dernier) : un acquis
  ne prend donc jamais le slot d'un élément fragile. Tri identique à `collectBasNiveau`
  (le plus longtemps sans TEST RÉEL d'abord ; jamais sur le retard du contrôle, qui ne
  discriminerait plus rien — un contrôle est en général dépassé de jours quand un élément
  actif l'est d'heures). **Départage par `kind|id|niveau` et non par le seul `id`** comme
  `collectBasNiveau` — écart délibéré, **rejet écrit (règle #585)** consigné ici pour ne
  pas être re-signalé comme une violation du critère 4 de l'issue : ce pool-ci mélange trois sources (mots,
  leçons du niveau actif, leçons du niveau inférieur) là où `collectBasNiveau` n'en a
  qu'une, si bien qu'un mot et une leçon peuvent partager un id et qu'une même leçon
  acquise au niveau actif ET au niveau inférieur porte forcément le même id ; sans ce
  complément, leur ordre relatif dépendrait de l'ordre d'énumération du stockage —
  exactement ce que le départage stable existe pour éviter. `insererAppoint` place ces
  éléments avec les deux mêmes règles que l'entretien. `countDue`/`selectDueGroups`
  bornent le contrôle EXACTEMENT au même reliquat que ce qui sera servi (invariant #478).
  **`prochaineEcheance`, lui, EXCLUT volontairement les contrôles de l'horizon annoncé à
  l'accueil** (« Bravo, tu es à jour ! Prochaine révision… ») : annoncer à un enfant qui
  vient de tout ancrer que son prochain rendez-vous est dans 11 mois remplacerait une
  félicitation par une échéance décourageante — le contrôle n'apparaît que le jour où il
  est réellement dû, via `countDue`.
- **`revision-migrate.ts`** — **reprise** de l'historique vers la révision : à
  l'activation d'un profil (`applyActive`), les leçons déjà notées et les mots
  déjà en banque sans état SR entrent en rotation, **datés J-1** → dus dès le jour
  même (`migrateRevisions` ; backfills idempotents dans `progress.ts` /
  `orthographe/store.ts`). Rattrape l'activité antérieure à #45.

## Progression, gamification & déblocages

- **`decor.ts`, `decor-saison.ts`, `jours-decembre.ts`** (#785, purs ou stockage seul) —
  **`decor.ts`** : réglage « Figer le décor », une clé **par profil** (`decorFigeProfil`) et une
  clé **brute par appareil** pour la vitrine et le guide (`decorFigeSite`), `decorFigeEffectif`
  (figé si le réglage le demande **ou** si les animations sont réduites) ; module léger, importé
  par la vitrine. **`decor-saison.ts`** : `saisonDu(date)` (`'noel'` du 1er au 31 décembre, heure
  locale), `fichierForet(date)` (`foret-pied-noel.svg` en décembre, sinon `foret-pied.svg` ; lu au chargement de la page par `main.ts` et `vitrine.ts`, le guide garde `foret-pied.svg`) et `FLOCONS` (`FloconSpec` : positions fixes, `plan` `PlanFlocon` loin / milieu / devant / premier-plan, et `graine`), ainsi que `brancheCristal(graine, simple)` : le dessin SVG d'un cristal, tiré de la graine (mulberry32, déterministe), en familles étoile / plaque / fougère, symétrie d'ordre 6 par construction ; sans autre dépendance que
  **`date-locale.ts`** (pur : `jourLocal(d)`, format `AAAA-MM-JJ` partagé avec
  `progress.ts:todayStr`, et `DECEMBRE`). **`jours-decembre.ts`** :
  jours de travail distincts du dernier mois de décembre (`noterJourDecembre`,
  `compterJoursDecembre`), alimentés par `progress.ts:recordActivity` (tout type sauf
  `partage`), base de la métrique `joursDecembre` de `rewards.ts:gSnapshot` (trophées
  `noel1/5/10`). Détails : [Rendu](ui.md), [Gamification](gamification.md),
  [Données & profils](donnees-et-profils.md).

- **`maitrise.ts`** (#397, fenêtre recomptée en QUESTIONS par #541) — socle **pur** (sans
  stockage) de l'échelle de maîtrise d'une notion (type LSU) : forme `LessonStat`,
  `lessonAvgPct` (moyenne cumulée) / `recentAvgPct` (perf **récente** `Σok/Σtotal`, fenêtre
  glissante `LessonStat.recents: EssaiRecent[]` — un couple `{ok, total}` par essai, PONDÉRÉ
  par son nombre de questions plutôt que moyenné à poids égal — bornée à `FENETRE_QUESTIONS`
  = 40 questions, pas 5 essais : une question isolée de sprint ne pèse plus autant qu'une série
  complète de huit). L'ancienne forme `recentPct?` (un % par essai, impondérable) n'est **plus
  jamais écrite** mais reste lue en repli et CONVERTIE (`essaisRecents`, questions par essai
  estimées depuis `questions / attempts`), pour ne pas remettre à zéro l'historique des
  profils existants. `perfRecente` renvoie perf + taille d'échantillon ensemble (repli sur
  `lessonAvgPct` si la fenêtre est vide). Seuils d'acquisition (`SEUIL_NON_ACQUIS`/
  `SEUIL_REVOIR`, inchangés), plancher d'échantillon **`MIN_QUESTIONS_ETAT_BAS`** (6
  questions, calé sur la plus petite série de leçon) sous lequel `niveauNotion` ne descend
  plus à « non acquis » faute de matière, et seuils de tendance comptés en questions
  (`TENDANCE_MIN_QUESTIONS` = 24 + `TENDANCE_MIN_MOITIE` = 8, remplacent l'ancien
  `TENDANCE_MIN_ESSAIS`) / `TENDANCE_SEUIL`, `niveauNotion`/`tendanceNotion`. Extrait de
  `progress.ts`/`encadrant-stats.ts` pour **casser le cycle d'import** entre les deux : ce
  module ne dépend d'aucun autre module de l'app. `progress.ts` (écriture) et
  `encadrant-stats.ts` (lecture) le réexportent pour les imports historiques.
- **`consolidation-bas-niveau.ts`** (#723, pur) — **ce qui reste de la classe juste en
  dessous** pour UNE matière : **`consolidationBasNiveau(subject, niveauActif, cartes)`** →
  `{ niveau, fragiles, nbTravaillees }` ou `undefined` (pas de classe en dessous, ou aucune
  leçon propre à cette classe). Lit des **cartes BRUTES** (`CartesBrutes` : étoiles, stats,
  reports, clés `lessonId@niveau`), jamais une vue scopée, qui exclut par construction ce qu'on
  cherche. Trois bornes, qui sont aussi les conditions d'extinction : **un seul niveau d'écart**
  (`niveauInferieurImmediat`, même règle que l'entretien #232) ; leçons **propres** à la classe
  précédente (une leçon aussi disponible à la classe suivie est servie dans cette version-là) ;
  **travaillées** à ce niveau et **pas franchies** (`estFranchie`, `report-lecon.ts`). Sortie
  sur « franchie » et non sur « solide » (`estNotionSolide`, fenêtre glissante) : elle doit
  être à **sens unique**, un mauvais sprint ne ramène rien (décision du 27/09/2026). Tri :
  « non acquis », puis perf récente croissante (inconnue en dernier), puis ordre pédagogique.
  `nbTravaillees` compte les franchies aussi, pour distinguer « tout est réussi » de « rien
  n'a été fait ». Consommé par l'espace encadrant (`RecapProfil.classePrecedente`,
  `encadrant-stats.ts`, cf. [Espace encadrant](espace-encadrant.md)) et, côté enfant, par
  les mêmes fragiles que reprennent `lecon-du-jour.ts:insertionsClassePrecedente` et
  `appoint-sprint.ts:fragilesSprint` (#724, ci-dessous).
- **`progress.ts`** — records de bilans **scopés par niveau** (`recordRun` → `RunResult`
  `{rank, total, medal, isRecord}`,
  `cmpRun` « score puis temps », `loadRuns` = niveau actif / `loadRunsAll` = tous
  niveaux pour l'effort — #233), série (`updateStreak`, `streakSuffix`), étoiles
  (`recordLessonResult`, `starsEarned`), stats par leçon (`recordLessonStats` ; l'échelle
  de maîtrise `lessonAvgPct`/`recentAvgPct`/`niveauNotion` vit désormais dans
  `maitrise.ts`, réexportée ici), **journal daté des paliers franchis** (`ludaskia_paliers`,
  `PaliersNotion {enCours?, acquis?}`, namespacée `lessonId@niveau` — `recordMonteesPalier
  (lessonIds, now)`, #397) : marque le **premier** franchissement vers « en cours » puis
  « acquis » par notion — modèle **monotone** (2 horodatages max, structure bornée par le
  catalogue, pas de rétention à gérer).
  **Câblage STRUCTUREL, plus porté par la vigilance de chaque appelant** : depuis le
  câblage PR #540, c'est `recordLessonStats` **lui-même** qui appelle
  `recordMonteesPalier`, en `queueMicrotask` — `lesson-run.ts:recordLessonRun` et le sprint
  (`ui/sprint.ts`) n'appellent plus rien. Le report en microtâche laisse l'étoile s'écrire
  d'abord (l'appelant l'écrit APRÈS le retour de `recordLessonStats`, dont dépend l'état
  « acquis ») ; les microtâches s'exécutent avant toute I/O, donc rien ne se perd entre les
  deux. Raison d'être : la frise déduit l'état d'une semaine de l'ABSENCE d'horodatage, ce
  qui n'est vrai que si TOUT chemin écrivant des stats de leçon journalise aussi les
  paliers — les deux appels étaient jusqu'ici côte à côte chez chaque appelant, sans rien
  pour les lier, et un futur runner qui aurait oublié le second aurait fait mentir la frise
  sans que rien ne le signale. Deux limites à connaître avant de bâtir dessus : un lecteur
  du journal situé dans la MÊME tâche que la session y verrait l'état d'AVANT (aucun
  consommateur aujourd'hui — l'espace encadrant s'atteint par navigation, donc dans une
  autre tâche) ; et la marche porte l'instant du DÉBUT de `recordLessonStats`, le même que
  `lastAt` et le journal d'activité, plutôt qu'un `Date.now()` relu en fin de session comme
  le faisaient les appelants. **Les clés `lessonId@niveau` sont résolues au moment de la
  session**, pas dans la microtâche (`monteesPalierCles`, #573) : un niveau imposé peut avoir
  été levé entre-temps, et la montée « acquis » d'une épingle jouée en CE2 aurait sinon été
  relue en CM1 et perdue — source de la frise d'évolution de l'espace encadrant (cf.
  [Espace encadrant](espace-encadrant.md)).
  **Avancement/report de la leçon du jour** (#485, `ludaskia_leconReport`) :
  **`recordEssaiLecon(lessonId, pct, now, etoilee)`** enregistre un essai complet en
  mode leçon (appelé uniquement par `lesson-run.ts`, jamais par le sprint/les bilans) et
  renvoie l'`EtatReport` obtenu ; **`loadLessonReports()`** expose la vue scopée au
  niveau actif (`Record<lessonId, EtatReport>`, comme `loadStars`), consommée par
  `lecon-du-jour.ts` et `rewards.ts:weakLessons`. Logique pure dans `report-lecon.ts`
  ci-dessus.
  Les lecteurs du report d'un prérequis ou d'une leçon d'appoint (#724) ne passent pas
  par cette vue scopée : ils lisent les cartes BRUTES ci-dessous, rangées à `@<classe>`.
  **`loadCartesBrutes()`** / **`loadCartesBrutesFor(uuid)`**
  (#724) renvoient les trois cartes BRUTES du profil `{stars, stats, reports}` (clés
  `lessonId@niveau`, jamais scopées) qu'attendent `consolidationBasNiveau`,
  `prerequisOuverts` et `fragilesSprint` (ci-dessus) — la seconde pour un profil DÉSIGNÉ
  par UUID (espace encadrant, profil CONSULTÉ), consommée par `ui/encadrant-erreurs.ts`.
  **Mémoire de l'exemple d'avant-série** (#490, `ludaskia_etayageVu`) :
  **`loadEtayagesVus()`**/**`marquerEtayageVu(lessonId, episode)`** — namespacée par
  niveau comme `ludaskia_leconReport`, dont elle dépend (l'épisode mémorisé est
  l'horodatage `reporteLe` du report en cours, cf. `core/etayage.ts:episodeEtayable`
  ci-dessous) ; consommée par `ui/etayage-panneau.ts:maybeEtayageAvantSerie`, jamais
  directement par l'UI.
  **Journal d'activité** (`ludaskia_activity`, `loadActivity` — une session finalisée pour
  la plupart des types, un **bloc de travail** pour la dictée d'orthographe depuis #706 (voir
  plus bas), #234 ; **entrées typées** `ActivityEntry = {t, k, ref?, progressive?}` avec
  `ActivityKind = 'lecon' | 'bilan' | 'sprint' | 'revision' | 'dictee'` (+ `'inconnu'`
  pour l'ancien format), #319). **`ref`** (#498) = id de la leçon (`'lecon'`) ou de la
  liste d'orthographe (`'dictee'`) travaillée, **quand la session en vise UNE seule** —
  absente pour une session multi-cibles (bilan, sprint, tour de révision espacée) : c'est
  cette référence que le programme du jour consomme pour attribuer une session à une
  étape (`core/seance.ts:etapeSatisfaite`, cf. [Modes & navigation](modes-et-navigation.md)),
  sans quoi l'attribution ne pouvait s'appuyer que sur le TYPE de session, donc sur un
  marqueur posé au lancement (ignorant le travail fait depuis une autre porte).
  `recordLessonStats(perLesson, kind = 'lecon', ref?)` journalise les leçons/bilans/sprints
  (`ref` transmis seulement en mode `'lecon'`, cf. `lesson-run.ts` ci-dessus) ; **depuis #541,
  la révision espacée l'appelle aussi** (`ui/revision.ts`, `kind = 'revision'`) dès qu'elle a
  rejoué au moins un item du catalogue — une session composée UNIQUEMENT de mots
  d'orthographe n'a, elle, aucune stat de leçon à écrire. La dictée d'orthographe
  (`ui/ortho-runner.ts`), qui ne porte jamais de leçon du catalogue, et une révision
  purement lexicale appellent alors **`recordSessionActivity(kind, ref?, progressive?)`**.
  Pour la dictée, cet appel se produit au premier écran terminal atteint (bilan, révision
  terminée, pause), et l'unité qu'il journalise est le **bloc de travail** courant (#706,
  plafonné à `SEANCE_MAX` activités), pas la session dans son ensemble : « Continuer encore
  un peu » rouvre un nouveau bloc (le témoin de journalisation ainsi que `progressive`
  ci-dessous repartent à zéro), donc une même visite peut écrire plusieurs points.
  **`progressive`** (#641) = ce bloc (ou, pour les autres types, la séance) a-t-il comporté
  au moins une activité qui POUVAIT faire progresser un mot (la réussite n'entre pas dans
  le calcul) ; écrit **uniquement
  quand la réponse est `false`**, donc son **absence vaut « oui »** — c'est ce qui empêche
  la mise à jour de décréditer les entrées déjà en stockage. Lu par la seule lecture
  autorisée, `sessionProgressive(entry)`, et consommé par l'étape `dictee` du programme du
  jour (cf. `etapeSatisfaite` ci-dessous).
  `normalizeActivity` lit **tolérant** l'ancien
  `number[]` (chaque horodatage nu → `'inconnu'`, sans `ref`) et le réécrit au format objet
  au prochain passage (migration **lazy, sans perte**).
  **Borne de mise en service du journal des paliers, posée par TOUTE session** (PR #540) :
  `recordActivity`, le point commun à `recordLessonStats` et `recordSessionActivity`,
  appelle `marquerDebutSuivi(now)`, qui pose `PALIERS_DEBUT_KEY` (`ludaskia_paliersDepuis`)
  si elle manque encore, **jamais deux fois**. Sans ça, un enfant qui ne ferait que des
  dictées et des révisions purement lexicales (chemins qui n'écrivent aucune stat de leçon,
  cf. #541 ci-dessous) n'aurait aucune borne, et l'espace encadrant afficherait « aucun suivi »
  sur toutes ses leçons alors qu'il travaille — la déduction reste juste, l'étoile ne
  s'obtenant que par celui qui écrit des stats. Contrairement aux franchissements de palier ci-dessus, cette borne est
  posée **synchroniquement** (elle ne dépend pas de l'étoile). `recordMonteesPalier` la pose
  aussi, pour le seul cas qu'aucun point d'activité ne couvre : la session sans aucune
  question. **XP global** (`getXP`/`addXP`,
  `ludaskia_xp`) et **niveaux dérivés** (`niveauDepuisXP`, `progressionNiveau`,
  `xpVersSuivant`, `xpPourNiveau`, `NIVEAU_MAX`), périodes calendaires (`startOfWeek/Month`,
  `countSince`).
- **`rewards.ts`** — défi du jour contextuel (`CHALLENGES`, `getGoal` → `Goal`
  `{date, target, progress, done, type, label, lesson?}`, `updateGoal(ev: GoalEvent)`)
  et trophées (`TROPHIES`, `tiers()`, `evaluateTrophies`,
  `gSnapshot` — type exporté `GSnapshot`), dont des groupes **par matière** et **par
  catégorie** générés depuis le catalogue. **`weakLessons()`** (vivier du défi
  « remédiation », perf < 70 %) exclut une leçon actuellement **en report** (#485,
  `report-lecon.ts:enReport`) : la proposer irait à l'encontre du répit que la leçon du
  jour vient de lui accorder ; elle continue de revenir via la révision espacée.
  **`tourMatiereTrophies()`** (#276) génère la famille `tour-<matière>-<niveau>` pour
  les seuls couples matière × niveau **peuplés** (même garde-fou que `categoryTrophies`),
  testée sur `g.toursMatiere[matière@niveau]` (rempli par `tourMatiereFait`, cf.
  `lecon-du-jour.ts` ci-dessus) ; aucun XP n'y est attaché. **`trophiesVisibles()`**
  filtre `TROPHIES` pour la galerie : un trophée de tour d'un niveau **au-dessus** du
  niveau de référence reste masqué tant qu'il n'est pas acquis (jamais un trophée déjà
  acquis). Détails de la maille (ni scopée, ni globale — le niveau est porté par l'id)
  dans [Niveaux scolaires](niveaux-scolaires.md) ; mécanique et garde-fous côté jeu dans
  [Gamification](gamification.md).
  **Deux familles adossées à la répétition espacée (#660)** — `orthoAncres`/`notionsAncrees`,
  métriques `orthoMotsAncres` (`loadOrtho`, mots au sommet de l'escalier) et
  `notionsAncrees()` (`progress.ts`, paires leçon × niveau au sommet, lues sur l'état SR
  BRUT et non la vue scopée) — reconnaissent ce qui a **tenu** dans la durée
  (`PALIER_ACQUIS`, `core/revision.ts`), avec des seuils hors de la convention `tiers()`
  habituelle ; détail et raison dans [Gamification](gamification.md).
- **`eggs.ts`** (#331) — **easter eggs**, module **PUR** (aucun accès DOM, testable
  comme `unlocks.ts`) : catalogue déclaratif `EGGS` (4 eggs v1, familles `EggFamily` =
  `exploration` / `ambient` / **`visible`** — ce dernier (#336) = déclencheur OUVERT et
  assumé, p. ex. l'icône cookie du pied de page ; `getEgg`), **album** des trouvailles
  persisté par profil (clé **dédiée**
  `ludaskia_eggs`, **disjointe** de l'XP/étoiles/trophées) — `markEggFound` **idempotent**
  (renvoie `true` à la 1re découverte), `foundEggIds`/`foundEggs` (ordre de découverte,
  **filtrent les ids orphelins** d'un egg retiré du catalogue), `hasFoundEgg` —, et la
  **décision d'apparition ambiante** `decideAmbient(ambientSince, roll)` (fonction **pure**,
  `roll` injecté → aucun `Math.random` dans `core`, conforme #41) : **plancher** anti-malchance
  (`AMBIENT_PITY`, apparition forcée au plus tard) + **cooldown** (`AMBIENT_MIN_GAP`, anti-spam) +
  tirage `AMBIENT_CHANCE` entre les deux. **Strictement hors économie de jeu** (aucune XP /
  étoile / graine) — cf. [Gamification](gamification.md). Rendu et déclencheurs : `ui/eggs.ts`.
- **`unlocks.ts`** — déblocages cosmétiques **dérivés du niveau** (issue #28),
  module **pur** sans stockage ni migration : **rangs** (`RANGS`, `titreDuNiveau`),
  **mascotte évolutive** (`MASCOTTE` à 9 formes œuf→aigle, `mascotteDuNiveau` ; chaque
  forme porte une catégorie `oeuf|oisillon|oiseau` qui pilote l'animation), **avatars
  « forêt »** débloqués par palier (`AVATARS_FORET`, `niveauRequisAvatar`,
  `avatarsForetDebloques` — gamme forêt seule ; la combinaison avec les 12 de base se
  fait dans `profiles.ts` pour éviter un cycle), **thèmes de couleur** (`THEMES`,
  `themesDebloques` — tous clairs, débloqués par palier), et récompenses de palier
  (`recompensesNiveau`, `recompensesEntre` qui agrège un saut de plusieurs niveaux).
- **`recompenses-fin.ts`** (#659) — **`recompensesFin(niveauAvant, celebBase?)`**
  factorise le calcul commun à un écran de fin de session : trophées nouvellement
  débloqués (`evaluateTrophies`, libellé `Trophée : <titre>`) + paliers de niveau
  franchis (`recompensesEntre`, sur `niveauDepuisXP(getXP())`). Logique **pure**
  (aucun import de `src/ui`) ; l'annonce à l'écran reste côté rendu
  (`ui/effects.ts:announceRewards`, cf. [Rendu & interactions](ui.md)). Consommée
  par `ui/ortho-runner.ts` (qui refaisait le même calcul à la main dans une
  fonction privée) et par `ui/revision.ts`, qui n'annonçait rien du tout avant ce
  lot. `evaluateTrophies` étant **destructif** (un trophée rendu ne ressort plus),
  l'appel n'a de sens qu'**une fois** par écran de fin, jamais « pour voir ».
  `lesson-run.ts` (ci-dessus) garde volontairement son propre calcul inline plutôt
  que de passer par ce module : cf. [Gamification](gamification.md) pour la raison
  et le détail par chemin.

## Étayage de la notion (#490)

L'aide au geste (#272, `aide.ts` ci-dessus) explique la MANIPULATION d'un widget
(glisser une tuile, où saisir) ; elle ne dit rien du SAVOIR en jeu. Un enfant qui n'a
pas compris la retenue refera la même erreur avec d'autres nombres — « varier la
surface » (items régénérés) ne suffit pas. Deux modules purs portent ce second
niveau, sans DOM ni stockage :

- **`etayage.ts`** — socle : la **sélection** du contenu d'une leçon
  (**`etayagePour(lesson, niveau, mode)`**), qui cherche l'entrée `LessonDef.etayage`
  la plus SPÉCIFIQUE (niveau puis mode ; une entrée qui précise un niveau/mode
  DIFFÉRENT est écartée, jamais dégradée) et renvoie `undefined` en son absence —
  **invariant central du module** : sans entrée pour CETTE leçon, il n'y a **pas** de
  panneau, jamais de repli sur un exemple générique de la même famille de moteur (un
  exemple « clique sur un nom, CE2 » servi sur « clique sur l'adjectif, CM1 » serait
  pire que rien). La granularité de la clé est donc **(leçon, niveau, mode)**, jamais
  « famille de moteur » — les moteurs sont réutilisés par plusieurs leçons et
  plusieurs niveaux. `EtayageContenu` porte un `titre`, une `regle?` (l'idée-force en
  UNE phrase, affichée en PERMANENCE pendant tout le déroulé — ce qu'un enfant à
  faible mémoire de travail retient d'un écran à l'autre, avis
  `specialiste-troubles-apprentissage`), des `etapes?` rédigées (≤ 3) et/ou un
  `exemple?` (`EtayageExemple`, une branche par famille MÉCANISABLE : `posee`,
  `conversion`, `droite`, `position`, `conjugaison`, `probleme`).

  **Cas RÉDIGÉ** (#490 PR 3, de loin le plus fréquent — une notion dont la méthode
  s'écrit, faute d'algorithme à dérouler) : le raccourci
  **`etayageRedige(titre, regle, etapes, niveau?)`** (`src/data/_shared.ts`, cf.
  [Contenu & leçons](contenu-et-lecons.md)) construit l'entrée sans `exemple`. Charte
  CONTRAIGNANTE, celle des aides au geste (#272) : `regle` en UNE phrase (le sens, pas
  le geste), `etapes` à l'impératif et au plus TROIS, exemples chiffrés CANONIQUES
  (toujours les mêmes — un enfant qui rouvre le panneau doit y retrouver ce qu'il a
  déjà lu). **Exception de rangement** : les 17 leçons de calcul mental du moteur
  historique (`bilanQ`, `core/lessons.ts`) n'ont pas de module `src/data/` où loger
  leur entrée — ce sont des `LessonDef` littéraux de `core/catalog.ts` — ; leurs
  étayages vivent regroupés dans `src/data/maths/calcul-mental-etayage.ts` et sont
  posés après coup, par id, par `avecEtayage()` (`core/catalog.ts`).

  Le module expose aussi **`leconPrerequise(lesson, niveau)`** — la leçon PRÉCÉDENTE de sa catégorie dans
  l'ordre pédagogique (`ordre.ts`/`getLessonsByCategory`, déjà trié) —, seul contenu
  entièrement MÉCANISABLE, donc affichable même sans rien de rédigé.
  **`leconAvant(lesson, niveau, niveauActif, cartes)`** (#724) précède cette règle par
  défaut : un prérequis de la classe précédente encore OUVERT (`prerequisOuverts`,
  `core/prerequis.ts` ci-dessus), travaillé ou non, passe devant la précédente de
  catégorie — c'est la compétence qui manque, et le panneau est l'un des deux endroits (avec l'historique
  des erreurs, cf. [Espace encadrant](espace-encadrant.md)) où il se PROPOSE, sans jamais
  avoir été inséré d'office dans le fil de la leçon du jour. Le libellé nommé est celui de
  SA classe (`niveau` renvoyé avec la leçon), sans jamais dire laquelle à l'enfant.
  **`leconAvantJouee(lesson, niveauJoue, niveauSuivi, cartes)`** (#772) en est la version
  pour une leçon jouée dans une classe qui peut ne pas être la classe suivie : jouée
  AU-DESSUS, la référence est la classe jouée (prérequis de la classe juste en dessous d'ELLE) ;
  sinon `leconAvant` à l'identique.
  `leconPrerequise` reste le repli quand aucun prérequis n'est ouvert. Enfin,
  **`episodeEtayable(etat, now)`** identifie l'ÉPISODE de blocage dont l'enfant
  REVIENT (signature stable : l'horodatage `reporteLe` du report qui l'a ouvert, `0` =
  aucun) — un report ÉCHU (`reprendreLe` passé) signe le retour dans le fil, le
  moment où l'exemple d'avant-série a sa place — et **`doitEtayerAvantSerie(etat, vu,
  now)`** compare cet épisode à celui déjà couvert (`vu`, mémorisé par
  `progress.ts:loadEtayagesVus`, cf. ci-dessus) : relancer la même leçon dix fois le
  même jour ne redonne pas dix panneaux. **Ce que le calibrage actuel rend
  atteignable est plus étroit que cette mécanique** : il faut un report (`jours ≥ 2`)
  et `jours < 3`, soit exactement `jours = 2`, or `jours` ne redescend qu'au
  franchissement — lequel interdit tout report ultérieur. En pratique, **un seul
  exemple d'avant-série par leçon et par niveau, à vie**, et la mémoire d'épisode se
  comporte comme un booléen. Conservateur par construction (les autres points d'entrée
  restent, eux, toujours offerts et sans mémoire) ; élargir demanderait de bouger la
  borne, pas ce module — d'où la mécanique laissée générale.
  **Borne haute partagée avec le signal encadrant** : dès
  `BLOCAGES_SIGNAL_ADULTE` (`report-lecon.ts` ci-dessus, 3 jours) atteint,
  `episodeEtayable` renvoie `0` — l'appli cesse de s'auto-expliquer au moment même
  où l'espace encadrant se met à signaler la leçon (cf. [Espace
  encadrant](espace-encadrant.md)) : un dispositif auto-corrigé ne répare pas une
  incompréhension persistante par la répétition, c'est alors à l'adulte de prendre
  le relais.
- **`etayage-deroule.ts`** — le CONTRAT que remplit chaque moteur de résolution, et la
  seule chose que le panneau connaisse d'eux. Un **`DerouleEtayage`** = un `titre` et une
  suite de **`PasEtayage`** : une `phrase` (ce qu'on dit), des `ecritures?`
  (`{cible, texte}` — ce que le pas écrit, désigné par une CLÉ stable, jamais par une
  géométrie d'écran : la géométrie appartient au rendu, et un moteur pur reste testable
  sans DOM) et des `actifs?` (ce qu'on met en avant). **`PAS_MAX`** (12) borne la
  longueur : ce que la charte des « trois étapes » borne, c'est le texte d'une RÈGLE, pas
  une résolution dont la longueur est dictée par la donnée — le volume à l'écran, lui, est
  réglé par le déroulé pas à pas lui-même. **`derouleMontrable(d)`** refuse un déroulé
  vide ou plus long que le plafond, et l'abandonne EN ENTIER plutôt que de le tronquer
  (une méthode qui s'arrête au milieu vaut moins que la règle seule, servie à sa place).
  Un moteur qui a besoin d'un état plus riche qu'une écriture étend `PasEtayage` chez lui
  (la droite graduée porte un repère et un chemin, la numération des cases masquées) :
  ce sont des DONNÉES pures, le panneau n'a jamais à en savoir plus.
- **`etayage-posee.ts`** — l'un des deux contenus possibles d'une notion (cf.
  `etayage.ts`) : la **résolution GÉNÉRÉE** d'une opération posée, du CODE et non de
  l'éditorial (la méthode est mécanique). **`resolutionPosee(spec: PosedSpec)`**
  découpe le calcul en `LignePosee[]` (une addition/soustraction/multiplication ×1
  chiffre n'en a qu'une ; une multiplication à 2 chiffres en a trois — les deux
  produits partiels puis leur addition, `role: 'produit-partiel' |
  'produit-partiel-dizaines' | 'somme-partiels'`), chacune en `EtapePosee[]` — une
  étape = **une colonne**, l'unité de décision de l'algorithme posé (chiffres lus,
  retenue entrante/sortante, chiffre écrit, `emprunt?` en soustraction).
  **`phrasePosee(etape, op, ligne)`** met une étape en mots : ce qu'on lit (retenue
  comprise), le FAIT NUMÉRIQUE isolé (« 3 + 8 + 1 = 12 »), puis ce qu'on écrit et
  **pourquoi** — la VALEUR DE POSITION (« 12, c'est 1 dizaine et 2 unités ») plutôt
  que le seul geste (« écris 2, retiens 1 »), qui enseignerait la
  manipulation sans la notion (avis `specialiste-troubles-apprentissage`).
  **Soustraction : la retenue se NOTE en case** (méthode par emprunt, celle des
  manuels CE2 et celle que la grille sait écrire), jamais en barrant le chiffre du
  haut — **point laissé ouvert par le mainteneur**, pas une méthode validée à
  l'exclusion des autres. `chapeauLigne(ligne, spec)` annonce une ligne quand il y en
  a plusieurs (« D'abord, je multiplie… »), posée en tête de sa première colonne, pas
  comme une étape de plus (le volume d'une multiplication à deux chiffres est déjà à
  la limite haute du suivable). Testable seul, utilisable indifféremment sur
  l'opération que l'enfant vient de rater ou sur l'exemple canonique **fixe** d'une
  leçon (`data/maths/posee.ts`, cf. [Contenu & leçons](contenu-et-lecons.md)) —
  jamais un tirage, qui donnerait tantôt un cas sans retenue qui ne montre rien,
  tantôt le pire cas au pire moment. **`deroulePosee(spec)`** met tout ça au format
  commun (une colonne = un pas, l'annonce de ligne en tête de sa première colonne).
  **Variante CM1 (#800)** : `PosedSpec.variante?: 'cm1'` (porté aussi par l'`Exercise`
  `posed`) fait lire la multiplication par ses LIGNES (`posee-lignes.ts`), pas par les deux
  produits partiels du CE2. L'exemple fixe de la leçon est 307 × 205 ; le panneau d'étayage
  relit `variante` dans `data-pose-*` pour rejouer l'opération RATÉE avec la bonne
  disposition. **`exemplePoseeRejouable`** (`ui/etayage-panneau.ts`) renvoie `undefined` quand
  le déroulé dépasse `PAS_MAX` (12 pas, ex. 9999 × 999) : le panneau montre alors l'exemple
  307 × 205 au lieu de rejouer l'opération ratée.
- **`posee-lignes.ts`** (#800, pur, sans DOM) — la multiplication posée CM1 par lignes.
  `lignesMultiplication(a, b)` : une `LigneMultiplication` par chiffre NON NUL du
  multiplicateur (valeur attendue avec ses zéros de décalage, `libelle` « la ligne de
  389 × 8 », `marque` « ×800 » pour la marge, `apresZeroSaute`). `dispositionMultiplicationCm1`
  range ces lignes dans la grille : `n` rangées de retenues empilées au-dessus du
  multiplicande (une par ligne), le multiplicande, le multiplicateur, un trait, la rangée de
  retenues de l'addition, les lignes (zéros de décalage compris, tous à saisir), un trait, le
  résultat ; une seule ligne EST le résultat. `decouperSaisieMultiplication` redécoupe les
  cases lues en lignes et résultat ; `diagnostiquerMultiplication` nomme la ligne fautive en
  mots d'enfant (nature `vide` / `decalage` / `calcul`, puis l'addition seulement si elle est
  fausse **en soi** : des lignes fausses additionnées juste ne comptent qu'une fois). Jamais
  « produit partiel » dans les messages. Noms accessibles : `nomLigne`, `nomColonne`
  (« unités de mille »… « unités de million »), `nomOperationCm1`. Importé à l'exécution par
  `items.ts` ; il n'en reprend que des types (aucun cycle).
- **`posee-serie.ts`** (#808, pur, sans DOM) — la série d'opérations posées jouée une par
  écran. `OPERATIONS_PAR_SERIE` (4) ; `tirerOperations(tirer, n?, essais?)` tire des
  opérations **distinctes** (`cleOperation` : opérateur, nombres, dans l'ordre ; variante CM1
  conservée ; série plus courte plutôt que boucle sans fin) ; `verdictOperation(cases)` rend
  `juste` / `presque` (une seule case notée fausse ou vide) / `aRevoir`, ou `null` si rien
  n'est écrit (opération non corrigée). Les retenues ne sont jamais des cases notées.
- **`division-posee.ts`** (#801, pur, sans DOM) — la division posée CM1 (potence, diviseur à
  un chiffre). `resolutionDivision(D, v)` donne le déroulé attendu (`premierPartiel`,
  `nombreEtapes`) ; `corrigerDivision(D, v, saisie)` juge **chaque étape sur les valeurs de
  l'enfant** (la ligne facultative « 0 × d = 0 » est admise) et renvoie des `ErreurDivision` (`nature` :
  `premier-court`, `zero-oublie`, `quotient-petit`, `produit`…, `champ` : `k | q | p | r | b`)
  avec leur message en mots d'enfant ; `partielsSaisis` relit les
  nombres à diviser saisis (robuste à un `k` faux). Géométrie de la grille : `colonnePartiel`,
  `colonnesNombre`, `rangeesEtape`, `colonneBarre`, `colonneQuotient`. Hors leçon (#816) :
  type **`Division`**, **`potenceVide`** (rien d'écrit = non tentée, jamais fausse),
  **`attendueDivision`** (« quotient 52, reste 1 »), **`saisieDivisionLisible`** (ce que
  l'enfant a écrit, « … » pour une case vide). Le repli d'item reste une question sur le
  quotient (`Item.division` porte dividende et diviseur) : révision, bilan et papier y lisent
  ce qu'il faut pour monter la potence. Vocabulaire unique
  (« tenir dans », « groupe de »), cf. [conventions de rédaction](conventions-redaction.md).
- **`division-papier.ts`** (#801) — `potencePapierHTML(D, v, corrige)` : la potence imprimée
  (fiche, bilan, corrigé). Fiche vide à **nombre FIXE de rangées** (`ETAPES_PAPIER` = 4),
  identique pour toutes les divisions, pour ne pas trahir le nombre d'étapes.
- **`changement-rang.ts`** (#756) — la correction d'un × / ÷ par 10 ou 100 : la DONNÉE
  **`OperationRang`** (opérande en centièmes entiers, facteur) et ce qui s'en dérive :
  tableau de numération avant/après (`casesChangementRang`, une forme par chiffre déplacé)
  et phrase par la valeur des chiffres (`explicationChangementRang`), jamais « on ajoute un
  zéro » ni « on déplace la virgule ». L'opération voyage par `Exercise` `text`
  (`changementRang`) puis `Item.changementRang` ; la correction juste/faux n'en dépend pas.
  Le schéma de partage la refuse si le tableau ne sait pas la montrer (résultat non entier
  en centièmes, opérande ou résultat dès 10 000). Rendu : [Rendu & interactions](ui.md).
  Rejet écrit (relecture qualité) : `decimales` se déduit de `centiemes` (`decimalesDe`) ;
  gardé comme contrôle de cohérence du lien de partage.
- **`etayage-conversion.ts`** — le tableau de conversion, frère du calcul posé : des
  RANGS, un chiffre par case, et un zéro qui tient une place. Un pas = **une colonne**.
  **`lireDansUnite(colonnes, i)`** porte la notion entière en une fonction (le même
  tableau donne « 3 » en kilomètres et « 3 000 » en mètres) et sert autant à retrouver le
  nombre donné qu'à énoncer la réponse ; **`conversionDepuisTableau(ex)`** tire la
  spécification de l'exercice RATÉ. L'unité de départ y est **portée par l'exercice**
  (`uniteConnue`, #711), non plus déduite de sa géométrie : la tranche fixe a supprimé
  l'invariant « le tableau couvre l'empan de la paire, donc l'unité cherchée est l'une de
  ses deux extrémités », et la déduction se serait alors trompée en SILENCE — soit plus
  aucun étayage (cible à l'intérieur), soit un déroulé qui démontre la conversion d'un
  autre exercice. La narration nomme l'unité de chaque colonne vide et ne dit JAMAIS
  « on ajoute des zéros » ni « on décale la virgule » — raccourcis qui marchent sur les
  entiers et cassent au premier décimal.
- **`tableau-virgule.ts`** (#711 lot 4) — la traduction case ↔ colonne du mode « virgule »
  du tableau de conversion : **`derniereCaseDe`**, **`colonneDeCase`**, **`caseVirguleAttendue`**.
  `virguleApres` est un index de COLONNE, la position du runner un index de CASE, et les
  confondre décale la virgule d'un rang sur les seules têtes à deux chiffres. Piège :
  `caseVirguleAttendue` rend `-1` sans virgule attendue, ne jamais l'enchaîner à
  `colonneDeCase` sans garde.
- **`tableau-lecture.ts`** (#734) — **verdict et relecture d'un tableau de conversion
  saisi**, sorties du runner pour que la séance partagée juge sans rien peindre :
  **`jugerTableau`** (chiffres et virgule, deux verdicts séparés), **`attendueTableau`**,
  **`saisieTableau`** (la réponse telle que le journal la relit), **`unitesDesCases`**.
  Le jeu libre et la séance partagée utilisent les mêmes fonctions.
- **`tableau-cadrage.ts`** (#711 lot 5) — **`scrollPourCadrer(donnee, demandee,
  largeurVisible, largeurTotale, marge)`** : le `scrollLeft` qui ouvre le cadre du tableau sur
  l'intervalle de la question (segments en pixels, mesurés par le runner). L'intervalle tient
  entièrement dans le cadre quand c'est possible (la marge de 8 px cède devant cette
  contrainte) ; sinon le cadre s'aligne sur l'unité DONNÉE, selon le sens du remplissage.
  Résultat toujours borné à `[0, largeurTotale - largeurVisible]`.
- **`tableau-verdict.ts`** (#711 lot 5) — **ce que le tableau de conversion exige et
  comment il juge**. Un tableau **n'exige plus toutes ses cases** : **`zoneObligatoire`** /
  **`casesObligatoires`** bornent la zone (écriture de la donnée, du premier chiffre non nul
  à la colonne de l'unité donnée, étendue jusqu'à la colonne demandée) ; **`verdictsCases`**
  rend `juste` / `faux` / `neutre` par case (vide hors zone = `neutre`, ni ✓ ni ✗ ; vide dans
  la zone = `faux` ; zéro hors zone reste juste) et tout `neutre` si une unité de l'énoncé
  manque à la tranche (défaut du catalogue, pas de l'enfant). **`noteOubli`** compose le
  retour quand la seule erreur est un oubli dans la zone ; **`ecritureAttendue`** en fournit
  la phrase (« pour 60 mm, il fallait écrire 6 dans les cm et 0 dans les mm ») ;
  **`saisiesPourJournal`** relit le vide exigé comme `_` (`TROU`) et le vide toléré comme `0`
  pour l'espace encadrant. **`indicesQuestion`** / **`bornesColonnes`** sont l'unique recherche
  des colonnes donnée / demandée, cf. [Rendu & interactions](ui.md). Règle et rendu dans
  ui.md, « Ce que le tableau exige ».
- **`etayage-droite.ts`** — le placement sur la droite graduée. Trois pas, jamais plus :
  la tâche est une décision perceptive, pas une accumulation, et la découper davantage
  produirait du bavardage (avis `pedagogue-primaire`). L'ordre est celui du raisonnement
  réel : ce que vaut une graduation (le fait numérique isolé de cette famille — l'échelle
  CHANGE à chaque item), d'où l'on part (**`borneAvant`**, le nombre écrit juste avant la
  cible, pas la borne de gauche), puis le comptage des sauts, avec son piège nommé. Le
  pas porte l'état de la FIGURE (`repere`, `parcours`), la droite n'ayant pas de case qui
  se remplit.
- **`etayage-position.ts`** — les quatre questions de numération, que le déroulé doit
  SÉPARER parce que les confondre est l'erreur même que ces leçons testent : `chiffre`
  (une lecture), `entout` (on masque tout ce qui est à droite du rang et on lit ce qui
  reste — dans 3 472, 34 centaines, et non 4), `rangs` et `multiplicative`. Le zéro
  intercalaire a sa phrase. Le générateur ne rendant qu'une chaîne déjà formatée (ni le
  nombre, ni le rang troué, ni le geste demandé n'en ressortent), ces leçons déroulent
  leur exemple CANONIQUE et non l'item raté — un exemple juste vaut mieux qu'un item
  deviné.
- **`etayage-conjugaison.ts`** — la forme conjuguée. Le risque propre à cette famille
  n'est pas de mal expliquer mais de **mentir** : le corpus ne stocke que des formes
  pleines, et découper au jugé fabriquerait des radicaux inventés (« pouvoir » en a trois
  au présent). Règle du module : **on ne raconte que ce qu'on a vérifié sur les six
  personnes** (`radicalCommun`, `decoupePasseCompose`) ; sinon le déroulé est vide.
  Aucune liste de verbes en dur — c'est le corpus qui décide. **Au présent**, un
  déroulé vide n'est plus synonyme de « pas de panneau » :
  `data/francais/conjugaison.ts:etayagePresentRedige` y substitue un texte RÉDIGÉ pour
  les onze verbes à radical supplétif (« je vais / nous allons » ne se fabrique pas —
  ce qui aide, c'est la mémorisation, pas une méthode) ; aux autres temps, un déroulé
  vide laisse encore la leçon sans rien (cas non rencontré dans le corpus actuel).
  Passé composé : uniforme (auxiliaire + participe ; un participe qui varie signale
  l'accord avec « être », qu'on nomme). Imparfait : terminaisons communes à tous, radical
  retrouvé par le « nous » du présent — « être » sort de la règle sans mystère (« nous
  sommes » ne finit pas par -ons) et on le dit. Futur : terminaison invariable, radical
  « à connaître » quand il ne se déduit pas de l'infinitif. Présent : rien à dérouler
  hors 1er et 2ᵉ groupes réguliers (croisés avec la terminaison de l'infinitif, un verbe
  en -ir conjugué comme le 1er groupe n'étant pas du 1er groupe).
- **`etayage-probleme.ts`** — le problème à étapes, seule famille dont la DONNÉE a dû
  s'élargir : `ProblemeEtape` ne portait qu'un intitulé et une réponse, de quoi réciter
  ce que la révélation (#467) montre déjà. Le `calcul?` ajouté (cf. `exercise.ts`
  ci-dessus) permet d'énoncer l'opération qui répond à chaque sous-question ; sans aucun
  calcul, le déroulé reste vide. Ce que le module ne prétend PAS faire : justifier le
  CHOIX de l'opération, qui demanderait la structure sémantique de l'énoncé (absente, et
  non déductible). Ce qu'il sait vraiment expliquer, il le dit — le **chaînage**
  (`etapeSource`) : quand une sous-question reprend le résultat d'une précédente, il le
  nomme, et c'est précisément ce qui se perd dans un problème à deux étapes. Ce lien est
  **déclaré** par le générateur (`deA`/`deB` sur `CalculEtape`), jamais retrouvé en
  comparant les valeurs : un opérande de l'énoncé qui vaudrait par hasard la réponse
  précédente serait annoncé comme en venant, et un résultat réutilisé transformé ne serait
  pas reconnu du tout.

Deux contenus, à ne pas confondre : les résolutions **générées** ci-dessus (du code) et
le texte **RÉDIGÉ** de la notion, écrit à la main dans le module de données de sa
leçon (`etayage?: EtayageEntree[]` sur `LessonInput`, remonté tel quel en `LessonDef`
par `toLessonDefs`, cf. `catalog.ts` ci-dessus) — pas de table centrale à cent
entrées, qui dériverait de la leçon qu'elle décrit et serait un nid de conflits.

**La dégradation est une propriété du dispositif, pas un manque.** Elle joue à trois
niveaux : pas d'entrée pour la leçon → pas de panneau ; entrée sans exemple montrable →
panneau réduit à sa règle et ses étapes rédigées (renvoi vers la leçon prérequise en
prime) ; et, dans chaque moteur, refus de raconter ce qui n'a pas été vérifié — c'est ce
refus qui prive de déroulé MÉCANISÉ les divisions avec reste, les durées (leur calcul ne
s'écrit pas en une opération : « 17 ÷ 5 » ne fait pas 3) et les onze présents à radical
supplétif (« je vais / nous allons » ne se fabrique pas). Ces trois familles gardent
malgré tout leur panneau, RÉDIGÉ plutôt que déroulé — jamais sans rien.

`core/items.ts` (Fondations ci-dessus) porte le tiers restant, PARTAGÉ par la grille
jouable et par la grille de DÉMONSTRATION du panneau : `dispositionPosee(spec)` /
`poseeGrilleHTML` et les attributs `data-pose-op/a/b` qu'elle pose sur la grille
jouable. La couche UI (`ui/etayage-panneau.ts` et les visuels par moteur de
`ui/etayage-visuels.ts`) est décrite dans [Rendu & interactions](ui.md).

## Hors-ligne, engagement & rappel de sauvegarde (#306)

- **`pwa-cache.ts`** — arithmétique **pure** du précache du service worker
  (`src/sw.ts`, cf. [Build & déploiement](build-et-deploiement.md)) :
  `cleCache` (clé de cache = URL + révision Workbox pour les fichiers à nom
  stable), `normaliserManifeste` (rebase des URL sous la base de publication +
  dédoublonnage des entrées du manifeste), `partitionner` (coquille immédiate
  vs shards de verbes et du lexique différés : `estDiffere`, motifs `RE_VERBES` et
  `RE_LEXIQUE` **ancrés sur le chiffre du numéro de shard**, pour ne jamais différer un chunk de
  CODE (`verbs-lookup-<hash>.js`, `lexique-lookup-<hash>.js`) qui, hors ligne, répond
  « inconnu »), `manques`/`obsoletes` (ce qui manque encore au
  cache, ce qui n'appartient plus au build courant — seul mécanisme de purge)
  et `couverture` (present/total/complet). Aucune API navigateur : testable
  sans service worker, et importé **tel quel** par `src/sw.ts` — le seul module
  `core/` consommé par un contexte worker plutôt qu'une page, d'où son propre
  projet TypeScript `tsconfig.sw.json`.
- **`engagement.ts`** — `engagementReel()` répond à « quelqu'un se sert-il
  VRAIMENT de l'application ? », tous profils confondus. Piège explicitement
  évité : ne pas se fier à la simple existence d'un profil ou aux drapeaux du
  premier lancement (`ludaskia_tour_seen`, `ludaskia_parents_seen`,
  `ludaskia_eggs`), qui sont présents chez le visiteur de passage qu'on veut
  justement exclure. La détection cherche une **trace de travail** — l'enfant a
  répondu (`ludaskia_lessonStats`/`ludaskia_activity`), l'adulte a posé une
  décision (`ludaskia_revoir`/`ludaskia_seance`/`ludaskia_lessonVuAilleurs`, un
  aménagement de profil, une liste de dictée créée, ou la clé globale
  `ludaskia_encadrant_lock`). Consommé par le réchauffement du cache hors-ligne
  (`ui/pwa.ts`, cf. [Rendu & interactions](ui.md) — ne pas imposer les données différées
  (~150 Ko gzip de verbes, et ~2,1 Mo de lexique dès qu'un écran l'importera) à un
  visiteur qui ne reviendra pas) et par le rappel de sauvegarde ci-dessous.
- **`rappel-sauvegarde.ts`** — cadence de l'encart **« Pour les parents »** de
  l'accueil (rendu dans `ui/rappel-sauvegarde.ts`, cf. [Rendu &
  interactions](ui.md)). `doitAfficherRappel` cumule TROIS verrous : du risque
  réellement accumulé (`MIN_ACTIVITES` = 3 activités terminées, tous profils,
  depuis le dernier export), un délai depuis la première installation
  (`DELAI_PREMIER_JOUR_MS`, 48 h — laisse respirer le « mot aux parents » du
  premier lancement) et depuis le dernier export (`DELAI_MIN_EXPORT_MS`,
  7 jours — protège justement l'utilisateur ponctuel que la purge iOS menace).
  Par-dessus, un **report** croissant à chaque fermeture
  (`REPORTS_JOURS = [1, 3, 7, 14, 30]`, `reporter`/`delaiReportMs`) qui plafonne
  sans jamais désactiver le message — volontairement **aucune minuterie fixe**,
  le déclencheur reste le risque, le report n'est qu'un plancher.
  `apresExport` remet le compteur d'activités à zéro et le report au premier
  cran ; `compterActivites` lit `ludaskia_activity` par UUID sur tous les
  profils. État persisté sous la clé **globale** `ludaskia_sauvegarde`
  (`EtatRappel`, cf. [Données & profils](donnees-et-profils.md)), écrit par
  `enregistrerExport` (appelé depuis `core/profiles.ts:exportProfiles`).
  Module **feuille** (n'importe que `storage`) : les UUID de profils lui sont
  passés par l'appelant, jamais lus en important `profiles.ts`.

## Espace encadrant (logique pure)

- **`erreurs-journal.ts`** (#391, pur) — **journal des erreurs par profil**. Écriture sur
  le profil ACTIF (`journaliserErreur`, clé préfixée `ludaskia_erreurs`) ; lecture côté
  encadrant **par UUID sans bascule** (`chargerErreursFor`, même pattern brut que
  `loadRevoirFor` ci-dessous). `ErreurEntry` = `{ts, lessonId, mode, question, donnee,
  attendue}` (déjà des chaînes LISIBLES — le journal ignore les items/exercices), plus
  le marqueur **optionnel** `sansTentative?: true` (#467) : l'enfant a demandé à voir la
  réponse (« Je ne sais pas, montre-moi ») ou validé à vide, au lieu de répondre. Écrit
  **seulement** quand il est vrai (absent ⇒ tentative faite), pour que les journaux déjà
  stockés restent valides — `estErreurValide` ne l'**exige** pas, il n'en valide le type
  que s'il est présent.
  **Classe jouée (#573)** : `ErreurEntry.niveau?: SchoolLevel` est la classe où la leçon a été
  JOUÉE (celle de la matière à l'instant de l'erreur, ou la classe imposée par une épingle,
  cf. `niveauLecon`/`niveau-actif.ts` ; pour une séance partagée, la classe de l'envoi).
  `journaliserErreur` la pose pour toute leçon du catalogue, jamais pour une liste
  d'orthographe (non scopée). Deux versions d'une même leçon peuvent être deux notions
  (« Clique sur le nom » / « Clique sur le nom noyau ») : sans ce champ leurs erreurs
  tombaient dans un seul groupe, titré d'après la classe suivie à la LECTURE.
  **`niveauErreur(e)`** est l'unique lecture : `null` hors catalogue, sinon la classe
  enregistrée, ou **CE2 pour une entrée d'avant #573** (ou au champ illisible), toujours
  ramenée aux classes de la leçon (`effectiveLevel`) ; `estErreurValide` ne contrôle pas le
  champ (un niveau illisible ne coûte pas l'entrée).
  **Rétention** `MAX_ERREURS` (150) : purge des plus anciennes, la plus récente en tête
  (`ajouterErreur`, pur, testable sans stockage). **`grouperErreursParLecon`** regroupe par
  **(leçon, classe)** — `GroupeErreursLecon.niveau`, `null` hors catalogue — (triée par **volume d'erreurs décroissant**, la récence de la dernière erreur ne
  départageant que les égalités, #519) et **dédoublonne** (même question + même
  réponse donnée + même `sansTentative`) en une entrée « vue N fois » — les banques QCM se
  répètent, pas la peine d'afficher N lignes identiques. Le marqueur entre dans la clé (et
  est propagé dans `ErreurAffichee`) : un item **passé** et le même item **raté** ne
  fusionnent pas en « vue 2 fois », ce qui mentirait au parent. Le total compté n'est que celui de la **période filtrée**
  (ci-dessous) : le classement se recalcule à chaque changement de fenêtre.
  **`filtrerErreursParPeriode(liste, periode, now)`** (#476)
  borne la liste sur `ts` AVANT ce regroupement, en jours CALENDAIRES locaux, aujourd'hui
  inclus (`PeriodeErreurs` : `'jour' | 'deux-jours' | 'semaine' | 'tout'`, ce dernier sans
  borne — seule la rétention `MAX_ERREURS` joue) ; **`periodeParDefaut`** choisit la fenêtre
  la plus serrée qui contient au moins une erreur, avec repli sur `'semaine'`
  (`PERIODES_REPLI`) si le journal est vide ou plus ancien. Consommé par
  `ui/encadrant-erreurs.ts` ; la capture au moment de la correction (mise en forme de
  l'énoncé) vit dans `ui/erreur-capture.ts`.
  **Couvre tous les runners** (fiche/QCM/QCM multi-sélection/sprint, tuiles de numération,
  rangement, tri, appariement, tableau de conversion, résolution de problèmes, « Clique sur
  le mot », dictée d'orthographe) **et la révision espacée** (`ui/revision.ts`, mode dédié
  `'revision'`, ses 10 formes d'item) — cf. [Espace encadrant](espace-encadrant.md).
- **`retard-journal.ts`** (#691, pur) — **journal du RETARD** avec lequel un rendez-vous
  de révision espacée a été servi, capturé AVANT qu'`avancerEtat` (ci-dessus) n'écrase
  l'échéance : `journaliserRetard` vit à l'intérieur des deux seuls appelants
  d'`avancerEtat` — `avancerMotRevision` (`core/orthographe/store.ts`) et
  `avancerLessonRevision` (`progress.ts`) — jamais côté interface, ce qui rend « aucun
  chemin de correction ne peut l'oublier » STRUCTUREL plutôt que conventionnel (gate
  dédié, cf. [Tests](tests.md)). `RetardEntry {ts, kind: 'mot' | 'lecon', id, palier,
  retardRelatif, reussi}`, clé `ludaskia_retards` (plafonnée à `MAX_RETARDS` = 1000, cf.
  [Données & profils](donnees-et-profils.md)). **`retardRelatif(e, now)`** rapporte le
  retard à l'intervalle du PALIER DE DÉPART (`REVISION_INTERVALLES[e.palier]`, jamais le
  premier de l'escalier), `null` si rien n'est mesurable (hors rotation, palier hors
  escalier). **Distinct du journal d'erreurs (#391) ci-dessus** : aucun énoncé, garde
  aussi les RÉUSSITES (sans elles aucun taux n'est calculable), et sert à juger la
  PLANIFICATION plutôt qu'à comprendre une erreur précise. **`TRANCHES_RETARD`** (3
  tranches half-open sur le retard relatif — à l'heure `[0,1[`, retard modéré `[1,2[`,
  retard fort `[2,+∞[`) et **`tauxParTranche(entries)`** (pur, rend TOUJOURS les trois
  tranches ; `taux: number | null`, `null` seulement si la tranche est vide, jamais
  confondu avec un taux de 0) alimentent `encadrant-stats.ts:tauxRetardProfil` et la ligne
  « Réussite selon le retard du rendez-vous » de l'espace encadrant (mise en pourcentage
  dans `ui/encadrant-revision.ts:syntheseTauxRetard` — le noyau ne rend qu'une fraction),
  cf. [Espace encadrant](espace-encadrant.md). **N'entre dans AUCUN calcul du moteur**
  (XP, trophée, objectif, sélection des éléments à réviser) : c'est une mesure, pas une
  entrée du moteur — le retirer ne change rien au comportement, propriété vérifiée
  (journal vide ou saturé) par `tests/retard-journal.test.ts`.
- **`erreur-representation.ts`** (#391, pur) — mise en forme de la « réponse donnée /
  attendue » pour les formats **composites**, à partir des données brutes du runner
  (indépendant de `erreurs-journal.ts`) : **`analyserResultatPosee(cells)`** agrège les
  cellules-chiffres du RÉSULTAT d'UNE opération posée en une seule entrée (rien si la
  grille est vierge ou entièrement juste ; `donnee` reconstruit le nombre dans l'ordre
  des positions, ou `'(incomplet)'` si des cellules manquent). Second argument `lignes`
  (#808) : les lignes intermédiaires d'une multiplication CE2 ; fausses ou vides sous un
  résultat juste, elles donnent une entrée « 408 (une ligne du calcul est fausse) »
  (`LIGNE_DU_CALCUL_FAUSSE`, même formule que le parcours de bilan), et des lignes écrites
  sous un résultat vide une entrée « (incomplet) ». Consommé par `ui/session.ts`
  (`entreesJournalPosees`, fiche et runner) et par la fiche de bilan partagée ; **`journalMultiplication(a, b, saisie)`** (#800) fait l'inverse au
  CM1 : **une entrée par ligne fausse** (« 389 × 804 : ligne de 389 × 8 », réponse donnée
  qualifiée « décalage faux » / « calcul faux ») plus une pour l'addition si elle est fausse,
  À LA PLACE de l'entrée unique du résultat ; le CE2 est inchangé. Un seul helper, appelé par
  les **quatre chemins** qui corrigent une grille : la fiche et la séance partagée via
  `journalGrillesCm1` (`ui/posee-cm1.ts`, un seul découpage des champs en grilles), la
  révision (`ui/revision.ts`, `journaliserPosee`) et le bilan-parcours
  (`core/bilan-parcours.ts`, `corrigerPosee`). Chaque chemin a son test.
  **`donneeDivisionFausse(division, saisie)`** (#816) est la réponse donnée d'une potence
  fausse : si le quotient et le reste écrits sont justes, elle ajoute « (une ligne du calcul
  est fausse) ». **`ordreErreur(propose, ordre, nature?)`** joint une suite
  proposée/attendue par le séparateur de sa **nature** (#448, `separateurSuite` de
  `exercise.ts` : « , » pour des mots, « ; » pour des nombres — sinon le parent lisait
  « donné : 95, 104, 98 », avec l'ambiguïté virgule-décimale que le repli texte évite) —
  consommé par `ui/lecon-ordre.ts` ; **`motsMalClasses(mots,
  categories, placement)`** ne renvoie que les mots MAL classés d'un tri (colonne
  choisie vs bonne colonne, une entrée par mot) — consommé par `ui/lecon-tri.ts` ;
  **`nombreTableauSaisi(cells, answerUnit, virguleApresCase?)`** relit les cases d'un
  tableau de conversion **dans l'unité cible** (chiffres jusqu'à la colonne demandée =
  partie entière, ceux d'après = partie décimale, virgule insérée à la bonne place). Le 3ᵉ
  paramètre (#711 lot 4, mode « virgule ») fait primer la virgule POSÉE PAR L'ENFANT sur
  l'unité demandée : sans lui, une virgule posée un cran trop loin se relirait à la bonne
  valeur, et le parent verrait un tableau juste là où l'écran en affichait un faux.
  *Contrat du 3ᵉ paramètre, et rejet écrit :* c'est un index de CASE (pas de colonne), et
  son absence s'écrit `undefined`, jamais `null` — d'où le `virguleCase ?? undefined` chez
  l'appelant. Élargir le type à `number | null` serait plus propre à l'appel, et a été
  écarté : `??` traite déjà correctement l'index `0`, la verrue tient en trois caractères
  chez l'unique appelant, et changer la signature d'une fonction que six formats appellent
  coûte plus que ce qu'elle rapporte — consommé par
  `ui/lecon-tableau.ts` ; **`pairesErreur(liens, paires)`** restreint la réponse
  donnée/attendue d'un appariement aux **paires fausses** (jamais les correctes, même
  parti pris que `motsMalClasses`) — consommé par `ui/lecon-appariement.ts`. Les quatre
  formats composites (posée, ordre, tri, appariement) sont aussi rejoués par la révision
  espacée (`ui/revision.ts`), seule consommatrice à réutiliser cette mise en forme depuis
  DEUX runners distincts (leçon et révision).
  **Intercalation** (#446) : **`attendueIntervalle([min, max])`** rend la BANDE acceptée
  (« un nombre entre 450 et 465 », bornes exclues, grands nombres groupés) et
  **`attendueItem(item)`** l'applique dès qu'un `Item` porte `intervalle`, sinon renvoie la
  réponse mise en forme par **`formatReponseRevelee`** (#501, `core/nombres.ts` ci-dessus) —
  un seul point de vérité pour les trois chemins qui journalisent un
  `Item` (`ui/session.ts:verify`, `ui/sprint.ts`, `ui/revision.ts:renderNum`). Sans ça le
  parent lisait « La bonne réponse : 457 » là où douze valeurs étaient acceptées, et croyait
  son enfant plus loin du but qu'il ne l'est. Les DEUX runners qui journalisent depuis une
  `RevItem`/`Exercise` de tuiles plutôt qu'un `Item` — `ui/lecon-tuiles.ts` (leçon en tuiles)
  et `ui/revision.ts:renderTuile` (révision en mode tuiles) — appellent directement
  `attendueIntervalle` (leur réponse est un libellé de tuile, pas un `Item`).
  **`items.ts:renderItem`** consomme la MÊME fonction pour poser **`data-attendue`** sur le
  champ dès que l'item porte un `intervalle` : le marqueur ✗ de la fiche
  (`ui/session.ts`) le préfère alors à `data-answer` et révèle la bande (« → un nombre entre
  450 et 465 ») au lieu d'un exemple isolé — dans le mode le plus joué. `data-answer` reste
  intact (clé de correction de repli quand l'item n'est plus en session, point d'appui des
  specs e2e). Enfin **`corrigeIntercalation(exemple, intervalle)`** rend la variante du
  **corrigé IMPRIMÉ** — « 457 ou tout nombre entre 450 et 465 », exemple groupé comme les
  bornes — posée par `renderItem` en `corrigeMode` : l'exemple seul faisait **barrer des
  réponses justes** par l'adulte qui corrige sur papier, alors que la fiche annonce
  « (plusieurs réponses possibles) ». Les trois formulations dérivent d'une seule
  mise en forme de la bande (fonction privée du module).
  **Question PASSÉE** (#467) : **`entreeTentativePassee({tentee, juste, donnee})`** décide
  s'il y a une entrée à écrire, et avec quel drapeau — rien de posé → `{donnee: '',
  sansTentative: true}` ; posé et faux → `{donnee, sansTentative: false}` ; posé et juste →
  `null` (on ne fabrique pas une erreur là où l'enfant avait bon). L'**ordre** des deux tests
  fait partie de la règle (« rien de posé » l'emporte sur « juste »). Les appelants ne
  fournissent que les **faits**, chacun avec SA comparaison : `core/probleme-etapes.ts`
  (`entreesEtapesPassees`, une case de problème), `ui/lecon-droite-graduee.ts`
  (`tentativePosee` + `journaliserPasse`, un repère placé) et `ui/lecon-qcm-multi.ts`
  (`journaliserPasseMulti`, une grille tout-ou-rien). La règle avait été **recopiée** dans
  ces deux runners — exactement la divergence que l'extraction du module problème devait
  empêcher.
- **`probleme-etapes.ts`** (#467/#542, pur) — verdict d'**UNE sous-question** de problème, extrait
  de la correction DOM `ui/lecon-probleme.ts:corrigerEtapesProbleme` le jour où un second
  chemin en a eu besoin. **`etatEtape(saisie, attendu)`** rend trois états — `'vide'`, `'juste'`, `'faux'` — le test du
  VIDE passant **avant** la comparaison (`Number('')` vaut 0 : sans lui, une case vide serait
  « juste » sur une étape dont la réponse est 0), et la saisie relue par **`parseNombreFr`**
  (`core/nombres.ts` ci-dessus) plutôt qu'un `Number` nu (#542) : virgule française tolérée
  (réponses décimales CM1, #255) ET séparateurs de milliers neutralisés, comme
  `checkItemAnswer`/`checkNumerique` — c'était le SEUL correcteur numérique du projet à relire
  autrement, ce qui rendait faux ce que l'affichage venait d'apprendre à l'enfant : la réponse
  révélée s'écrit « 12 345,50 » (groupée), et `Number('12 345,50')` vaut `NaN`. **`etapeJuste`**
  est le raccourci du chemin de correction ordinaire (deux issues à peindre).
  **`attenduEtapeTexte(attendu, unite?)`** (#542) écrit la réponse attendue, ou l'un de ses
  OPÉRANDES, comme l'enfant l'a lue dans l'énoncé. Sans `unite` : la règle générale des
  décimaux de l'app — virgule française et grands nombres groupés (`formatReponseRevelee`,
  #501). Avec `unite: 'euro'` (seul membre à ce jour de l'enum fermé **`UniteEtape`**,
  `core/exercise.ts`) : **`formatEuros`** (`core/nombres.ts` ci-dessus) — deux décimales dès
  qu'il y a des centimes, aucune sur un montant entier, jamais un arrondi caché. `unite` se
  **DÉCLARE** sur la donnée — `ProblemeEtape.unite` pour la réponse de l'étape,
  `CalculEtape.uniteA`/`uniteB` pour CHAQUE opérande **séparément** — plutôt que de se deviner à
  l'inspection : rien dans `4.5` ne distingue un prix de 4,50 € d'une longueur de 4,5 m. Une
  unité par ÉTAPE (et non par opérande) aurait suffi tant que les deux opérandes partagent la
  même, mais une MULTIPLICATION mélange par nature une quantité et un montant (« 3 stylos à
  3,20 € ») : uniformiser aurait écrit « 3,00 × 3,20 » (constat de l'auteur-tests-logique, qui a
  refusé cette forme plus simple).
  Sert **six chemins**, qui écrivaient chacun la réponse à sa façon avant #542 — tous sauf le
  repli fiche en `String(etape.answer)` brut, donc « 4.5 » avec un point dans ce que lit le
  parent : la marque de correction et son `aria-label` (`ui/lecon-probleme.ts:corrigerEtapesProbleme`),
  la révélation « Je ne sais pas, montre-moi » et le sien (`revelerEtapesProbleme`), le panneau
  d'étayage de la notion — résultat ET opérandes de chaque calcul (`core/etayage-probleme.ts`,
  cf. « Étayage de la notion » plus bas), le repli fiche du bilan/catalogue (`core/catalog.ts`,
  qui recopiait la règle à la main), et les entrées de journal encadrant de la leçon et de la
  révision (`ui/lecon-probleme.ts`, `ui/revision.ts`).
  **`entreesEtapesPassees(etapes, saisies)`** en dérive ce qu'un problème **passé**
  (« Je ne sais pas, montre-moi ») laisse au journal encadrant, sous-question par
  sous-question (l'énoncé de chaque entrée est celui du problème **suivi** de la
  sous-question, via **`enonceEtapeLisible(enonce, question)`** de `erreur-representation.ts`,
  #258 : sans les données de la situation, la réponse attendue ne se lit pas ; même chose sur
  les quatre chemins — jeu libre, révélation, séance partagée, révision) : case vide → entrée `sansTentative` sans réponse donnée, case remplie et
  fausse → **vraie** entrée d'erreur avec ce que l'enfant avait écrit, case remplie et juste →
  **aucune** entrée. Journaliser « n'a pas essayé » sur toutes les cases d'un problème
  partiellement rempli était faux — et le journal est ce que le parent lit. La règle des trois
  cas elle-même n'est PAS écrite ici : elle vient de `erreur-representation.ts:
  entreeTentativePassee` (ci-dessus), partagée avec la droite graduée et le QCM multi ; ce
  module ne traduit que l'état d'une CASE en faits. Consommé par
  `ui/lecon-probleme.ts` (`corrigerEtapesProbleme`, `revelerEtapesProbleme`), donc par le
  runner de leçon ET par la révision espacée, qui appellent ces deux fonctions.
- **`catalogue-arbre.ts`** (#556, pur) — **arbre du catalogue pour la SÉLECTION d'une
  leçon côté adulte**, sans stockage ni DOM (le rendu vit dans `ui/selecteur-lecon.ts`).
  `arbreCatalogue(profile, opts)` → `MatiereArbre[]` (matière → catégorie → leçons)
  applique un **`FiltreNiveau`** (`'sa-classe' | SchoolLevel` — « sa classe » n'est pas un
  niveau pré-résolu : elle se lit PAR MATIÈRE via `niveauProfilMatiere`, un enfant pouvant
  suivre des classes différentes selon la matière) et une recherche (`cleRecherche`
  ci-dessus, sur le libellé de la leçon ET celui de sa catégorie). Contrairement aux points
  d'exposition existants (`getLessonsBySubject`, `lessonsForLevel`), qui filtrent
  STRICTEMENT sur le niveau du profil, cette vue ne filtre pas par défaut : le niveau y est
  un FILTRE qu'on choisit, jamais une frontière. `jetonsNiveau(profile, lessons?)` calcule
  la barre de jetons du sélecteur — « Sa classe » puis un jeton par niveau **pourvu en
  contenu** (dérivé de `availableLevels`, jamais d'une liste de classes en dur), dédupliqué
  seulement pour un profil MONO-niveau (sinon « Sa classe » et un jeton nommé diraient tous
  deux « CM1 » alors que retirer ce dernier rendrait le CE2 d'une autre matière
  inatteignable). **Rejet écrit** : un profil MONO-niveau n'a donc aucun jeton pour sa
  propre classe (règle de dédoublonnage ci-dessus) — pas de vue « prédéfinies de ma classe
  seule » possible pour lui, remonté puis écarté : « Sa classe » montre déjà ce que
  l'enfant voit, ce jeton n'ajouterait rien. La classe D'ORIGINE d'une leçon pour un profil
  (`origineLecon`), elle, vit dans `niveau-profil.ts` ci-dessous (ré-exportée par
  `encadrant-stats.ts`) : l'y déplacer créerait un cycle d'imports entre les deux modules.
  **`tronquerArbre(arbre, limite)`** (#571) borne
  un arbre déjà construit aux `limite` premières leçons, dans l'ordre où il les présente, et
  renvoie à part le nombre laissé de côté (`restant`) ; catégories et matières vidées par la
  borne ne sont pas rendues, et `total` est recalculé sur ce qui reste — le compte affiché
  doit décrire ce qu'on voit, pas ce que la recherche a trouvé. Réservé à l'usage **sous
  recherche** du sélecteur (`ui/selecteur-lecon.ts`, ci-dessous), où l'arbre est déplié
  d'office et chaque leçon rendue est un bouton dans l'ordre de tabulation (SC 2.4.1, même
  motif que la banque de mots) : hors recherche, les groupes restent repliés et rien n'a
  besoin d'être borné. `limite <= 0` vaut « pas de borne ».

  **Depuis #722, la recherche du sélecteur est celle de l'enfant** (`recherche-lecon.ts`
  ci-dessus) : même normalisation, mêmes MOTS-CLÉS des leçons ET des catégories, même
  libellé cherché et affiché (`libelleAffiche`). Ce qui reste propre à l'adulte : une
  catégorie qui correspond ENTRAÎNE toutes ses leçons (l'arbre est le résultat, pas de
  « carte de catégorie » seule à proposer) — cf. `recherche-lecon.ts` ci-dessus pour le
  détail des deux différences qui subsistent, volontairement, entre les deux recherches.

  **Dictées de mots (#722)** : `opts.dictees` (type `DicteeArbreEntree {id, label,
  source, niveau?}`, fourni par l'appelant, non filtré) ajoute un groupe **« Dictées de
  mots »** (`DICTEES_ARBRE_ID`/`DICTEES_ARBRE_LABEL`, PAS une catégorie du catalogue —
  son id ne doit jamais être résolu comme tel) sous Français, à la place qu'occupe
  Orthographe dans `CATEGORIES` (juste après, qu'elle soit retenue ou non par le filtre
  courant). **Rejet écrit** : les 9 leçons d'Orthographe passent donc avant ce groupe dès
  qu'un mot-clé de la catégorie matche, et le premier écran de 30 lignes (`tronquerArbre`
  ci-dessus) peut n'en montrer que 21 — remonté puis écarté, « Afficher la suite » suffit,
  on n'altère pas l'ordre du catalogue pour une recherche. Chaque ligne porte
  `LeconArbre.kind: 'lecon' | 'dictee'` (le consommateur choisit le geste d'après ce
  champ — épingler sous `ortho:` + id, transformer une étape en « dictée » — le sélecteur
  ne le sait pas). Filtre de niveau d'une dictée (`dicteeSousFiltre`) : une liste du
  parent passe toujours (jamais taguée) ; une dictée PRÉDÉFINIE sous « Sa classe » suit la
  règle **cumulative** de l'enfant (#243, un CM1 garde les listes CE2), sous un jeton de
  classe précis elle est filtrée à **cette classe seule** (`levels.includes`, comme les
  leçons). `LeconOrthoRef.niveau?` (`core/orthographe/lessons.ts`) porte la classe d'une
  prédéfinie ; absent pour une liste du parent. `libelleOrthoIntrouvable(id)` (#734) est le
  **libellé de repli** d'un id que ni le catalogue ni `labelLeconOrtho` ne résolvent :
  `LABEL_LISTE_ABSENTE` (« Liste de dictée absente de ce profil ») pour `ID_DICTEE_ENVOYEE`
  et pour tout id en forme d'id de liste (UUID, ou `o` + au moins 12 caractères), `null`
  sinon. Il sert au titre d'un groupe du journal de l'encadrant et à la vue de résultat d'un
  lien partagé ; les dictées envoyées par lien sont décrites dans
  [Liens partagés](liens-partages.md) (`core/partage/dictees.ts`).
- **`niveau-profil.ts`** (#556, #573, pur) — niveau scolaire d'un profil **désigné par
  UUID** (`niveauProfilMatiere`) et position d'une leçon par rapport à sa classe suivie
  (`origineLecon`, `OrigineLecon`, `DirectionNiveau`). Sorti d'`encadrant-stats` pour être
  partagé avec `revoir-file.ts` sans cycle d'imports ; `encadrant-stats` le ré-exporte.
- **`revoir-file.ts`** (#234, #465, #556, #573, pur + persistance) — la **file « à revoir »**
  d'un profil : `REVOIR_KEY`, `loadRevoir`/`loadRevoirFor`/`toggleRevoirFor`, préfixe
  `ortho:` (`orthoRevoirId`/`isOrthoRevoirId`/`orthoIdFromRevoir`), `lireEpingleLecon`,
  `revoirActives`/`RevoirEntry`, `epingleesProfil`/`EpingleEntry`/`EtatEpingle`,
  `purgeRevoirSolides` (`REVOIR_AUTO_KEY`/`REVOIR_FRAGILE_KEY`, `RetraitAuto`,
  `MotifRetrait`), `cloreSondesRevoir`, `retraitsAutoProfil`. Sorti d'`encadrant-stats`
  (#573, pur déplacement) ; `lesson-run.ts` l'importe directement, `encadrant-stats` le
  ré-exporte. Les paragraphes ci-dessous décrivent ce bloc.
- **`encadrant-stats.ts`** (#234, pur) — lecture de la progression **par UUID sans
  bascule** (`progressionProfil`) ; réexporte l'échelle de maîtrise
  (`niveauNotion`/`tendanceNotion`, définie dans `maitrise.ts`) pour les imports
  historiques, **activité**, et, pour les importeurs existants, `niveau-profil.ts` et
  `revoir-file.ts` (ci-dessus). Lit les clés brutes du profil consulté.
  **Position d'une leçon par rapport à la classe suivie (#556)** : `origineLecon(lesson,
  profile)` → `OrigineLecon {niveau, direction}` — `niveau` est celui où la leçon sera
  RÉELLEMENT jouée et stockée pour ce profil (`effectiveLevel` sur la classe suivie de sa
  matière, le même que `niveauStockage` côté `progress.ts`), **`direction: DirectionNiveau`**
  (`'en-dessous' | 'classe-suivie' | 'au-dessus'`) compare ce niveau à la classe suivie et
  commande le RÉGIME d'affichage de la ligne — jamais écrit en toutes lettres à l'écran (cf.
  [Espace encadrant](espace-encadrant.md) pour les trois régimes).
  **`RecapProfil.etoilesParNiveau`** (#556) ajoute au récap les étoiles cumulées PAR CLASSE
  (`progress.ts:etoilesParNiveau` appliqué à la carte brute d'étoiles du profil, cf.
  [Niveaux scolaires](niveaux-scolaires.md)) — contrepartie adulte du « trésor » unique de
  l'enfant, sans lecture de plus (la carte brute est déjà en main).
  **État affiché sur une épinglée (#518, révisé #556)** : `EpingleEntry` porte
  **`origine: OrigineLecon | null`** (`null` pour une liste de dictée du parent, non taguée
  par niveau) et **`etat: EtatEpingle`** — `{kind:'acquisition', niveau}` pour une cible de
  la classe suivie ou d'une classe EN DESSOUS (lue au niveau de STOCKAGE de la cible via
  `etatLeconAuNiveau`, un état d'acquisition ordinaire), `{kind:'essai', essaye, at, reussi}`
  pour une classe AU-DESSUS (compte-rendu FACTUEL — essayée/réussie ou non — jamais un cran
  d'acquisition, qui mentirait sur une notion pas encore enseignée), ou `null` faute d'état
  disponible. Les deux sont calculés par `epingleesProfil`, là où le niveau de la cible est
  déjà connu — jamais déduits d'un état absent, qui pourrait diverger en silence. Une
  épingle hors classe n'est plus INERTE comme avant #556 (l'ancien champ `horsNiveau` et la
  fonction `niveauEpingle` ont disparu) : `revoirActives` ci-dessous la traite désormais
  normalement.
  **`revoirActives(dicteeDispo)`** ne filtre plus sur le niveau (#556, ferme #535 comme
  sous-cas) : une leçon d'une autre classe que celle suivie y est rendue comme les autres,
  lue à son niveau de STOCKAGE (depuis #573, dans les cartes brutes du profil, à la classe de
  l'épingle ; #556 passait par `scopeStockage`/`loadStarsStockage`/`loadLessonStatsStockage`,
  cf. [Niveaux scolaires](niveaux-scolaires.md)) plutôt que via la vue scopée `scopeActif`
  habituelle — sans ce changement de lecture, une
  leçon assignée hors classe paraîtrait éternellement « jamais travaillée » et ne
  quitterait jamais la boucle. `epingleesProfil(profile, dicteeDispo)` lit la MÊME vue.
  **Désépinglage automatique** (#465) : `purgeRevoirSolides(profile, dicteeDispo, now)`
  retire pour de bon de `ludaskia_revoir` les entrées redevenues solides, avec
  EXACTEMENT le critère de `revoirActives` (leçon étoilée ou perf récente ≥
  `SEUIL_REVOIR`, liste de dictée « acquise » — cette dernière exigeant en plus
  `dicteeDispo`, sans quoi l'« acquis » serait trop facile pour justifier un retrait
  définitif ; le filtre d'affichage, réversible, peut se permettre ce laxisme, pas la
  purge). Une entrée n'est candidate que si elle a été **vue fragile depuis qu'elle est
  épinglée** (mémoire `ludaskia_revoirFragile`) : une leçon épinglée alors qu'elle était
  **déjà** solide n'est jamais retirée d'office — sinon « épingler n'importe quelle
  leçon, même acquise » deviendrait intenable et un ré-épinglage manuel ne tiendrait
  pas. Clé de marques **ABSENTE** (premier passage) → toute la file existante est
  candidate, ce qui purge d'un coup les fantômes accumulés avant #465. Chaque retrait
  est journalisé (`ludaskia_revoirAuto`, borné à 10 entrées et 30 jours, libellé **figé**
  à l'instant du retrait) et relu par `retraitsAutoProfil(profile, now)` (une entrée
  ré-épinglée depuis n'y figure plus). Écritures **brutes** (`lsSetRaw`, sans bump
  `updatedAt` — cf. [Données & profils](donnees-et-profils.md)) : un nettoyage
  automatique ne doit pas fausser la fusion par récence de l'export/import. Appelée par
  `ui/a-revoir-card.ts` (accueil enfant) et `ui/encadrant.ts:tabPanelHTML` (AVANT le
  calcul du récap, pour tous les onglets) — cf. [Espace
  encadrant](espace-encadrant.md).
  **Motif du retrait (#571)** : `RetraitAuto` porte en plus **`motif?: MotifRetrait`**
  (`'maitrise' | 'essai'`), calculé par `etatEpingle` (la même fonction interne qui juge la
  solidité) et FIGÉ à l'instant du retrait, pour la même raison que `label` : la trace
  explique un événement PASSÉ, décidé sous la classe suivie de ce moment-là, pas à recalculer
  au fil des changements de classe. `'essai'` quand la cible venait d'une classe SUIVANTE
  (leçon : `origineLecon(...).direction === 'au-dessus'` ; dictée prédéfinie : absente du
  filtrage cumulatif au niveau du profil), `'maitrise'` sinon — **le prédicat de retrait
  reste identique dans les deux cas** (même `solide`), seul ce que la trace ANNONCE diffère
  (cf. [Espace encadrant](espace-encadrant.md)). Un troisième motif, **`'version-suivie'`**
  (#573), ne vient pas de la purge mais de la fin de sonde (ci-dessous) ; `MotifRetrait` le
  porte, la purge ne produit que les deux autres (`Exclude<…>`), et `RetraitAuto.versionSuivie
  {niveau, label, reussie}` l'accompagne (présent si et seulement si ce motif ; une trace
  `'version-suivie'` sans lui est écartée à la lecture).
  **Épingle d'une leçon scopée par classe (#573)** : une épingle de leçon est un id de file
  **`lessonId@niveau`** (module pur **`revoir-cible.ts`** : `revoirLeconId`, `lireRevoirLecon`
  → `{lessonId, niveau|null}`, `niveauEntreeLecon`, `entreeEpinglee`). Un id NU d'avant #573,
  ou au suffixe inconnu, se joue à la classe SUIVIE (une épingle est une intention vivante :
  la relire en CE2 changerait ce que l'enfant reçoit demain ; asymétrie voulue avec le
  journal d'erreurs, où une entrée sans classe se lit en CE2 — une erreur est un fait daté).
  `entreeEpinglee(file, lesson, niveau, suivi)` retrouve l'id qui épingle la leçon À cette
  classe (l'id scopé exact passe devant un id nu qui se résoudrait pareil) : c'est lui que les
  boutons « Épingler »/« Retirer » portent dans `data-entry`. `RevoirEntry` (kind `'lecon'`)
  gagne `entryId` (id de file, seul à désigner UNE entrée quand une leçon est épinglée dans
  deux classes) et `niveau` (classe où jouer) ; `id` reste l'id nu, pour le lancement et la
  comparaison avec la leçon du jour. Les deux versions se jouent, se lisent (cartes BRUTES du
  profil, état à SA classe) et se purgent indépendamment ; deux entrées qui se joueraient
  pareil sont dédoublonnées, l'épingle ordinaire l'emportant sur la sonde.
  **Sonde (#573)** — `lireEpingleLecon`, lecture unique pour les quatre lecteurs (accueil
  enfant `revoirActives`, liste adulte `epingleesProfil`, `purgeRevoirSolides`,
  `cloreSondesRevoir`) : une épingle d'une classe STRICTEMENT antérieure à la classe suivie,
  devenue solide, **candidate** au retrait (vue fragile depuis l'épinglage) et dont la leçon
  existe aussi dans la classe suivie, n'est pas retirée tout de suite : `revoirActives` propose
  UNE fois la version de la classe suivie (`EpingleEntry.sonde {niveau, label}` côté adulte).
  Raison (avis pédagogue) : les deux versions sont deux notions, la seconde s'appuyant sur la
  première ; réussir la CE2 ne prouve rien sur la CM1. Elle prend fin par
  **`cloreSondesRevoir(lessonId, niveauJoue, reussie, now)`**, appelée par
  `lesson-run.ts:recordLessonRun` après l'écriture de l'essai : au premier essai COMPLET en
  mode leçon à la classe de la sonde, réussi ou non, l'épingle sort de la file et de la
  mémoire de fragilité, avec une trace `motif: 'version-suivie'` dans `ludaskia_revoirAuto`
  (affichée dans « Retirées automatiquement »). Un sprint, un bilan ou une session jouée à une
  autre classe (niveau imposé) ne clôt rien. Écriture brute, sans `touchProfile`, comme la
  purge. `loadRetraitsAuto` tolère l'absence de
  `motif` (entrées d'avant #571) mais écarte l'entrée entière si sa valeur est inconnue,
  plutôt que de la lire comme `'maitrise'` par défaut.
  Le graphe d'activité (#319) repose sur **`activiteParJourParType(activity, now, n)`** → `JourActivite[]`
  (`{total, lecon, bilan, sprint, revision, dictee, inconnu}`, index `n-1` = aujourd'hui ; `normalizeActivity`
  y est l'**unique frontière de normalisation** de l'ancien/nouveau format) ; `activiteParJour`
  en est **dérivé** (totaux seuls) et `echelleActivite(max)` calcule une échelle Y « ronde »
  (`{top, step, ticks}`). `RecapProfil.activite7j` est désormais un `JourActivite[]`.
  **Frise d'états par leçon** (#521, remplace la frise par matière de #397) :
  `friseNotion(paliers, firstSeen, niveau, debutSuivi, now)` → `FriseNotion | null`
  (`{semaines: CelluleFrise[], enCoursDepuis, acquisDepuis}`) reconstruit, semaine par
  semaine sur **12 semaines** (`SEMAINES_FRISE`), l'état atteint par **une** leçon depuis
  son journal `PaliersNotion` (`ludaskia_paliers`) ; `CelluleFrise` = `'inconnu' |
  'a-decouvrir' | 'non-acquis' | 'en-cours' | 'acquis'`. Une cellule PASSÉE ne vaut que
  **l'état le plus haut atteint à cette date** (`PaliersNotion` ne date que les montées,
  jamais les redescentes) ; la **DERNIÈRE** vaut l'**état du jour** — le `niveau` reçu en
  argument, celui-là même que porte `RecapNotion.niveau` et le mot de la ligne. Forçage
  appliqué par `finaliserFrise`, helper partagé avec `friseListeOrtho` : les deux frises
  d'états ne peuvent pas diverger sur ce point. Il est placé **après** le garde
  « aucune semaine connue → `null` », sans quoi il ferait apparaître une frise d'une seule
  marche sur toute ligne dont rien n'est déductible. Le contrat se résume donc en deux
  invariants : le préfixe est croissant, et la dernière cellule EST l'état du jour (les
  deux sont tenus par échantillonnage large dans `tests/frise-etats.test.ts`, avec un
  compte minimal de rangées qui décrochent pour qu'un retour à l'ancienne monotonie ne
  puisse pas passer le test). Renvoie `null` seulement pour une leçon jamais travaillée
  (`niveau === 'a-decouvrir'` ET aucun cap daté) : rien à tracer.

  Ce forçage est le correctif « état du jour ». Avant lui, la rangée ne pouvait que croître
  et le recul se lisait comme un ÉCART entre la frise et le mot d'état voisin — un design
  qui faisait mesurer deux choses différentes à deux widgets voisins du même écran, sans que
  rien ne le signale : une leçon retombée sous 40 % gardait une dernière cellule bleue sous
  un mot disant « à renforcer », pendant que la barre de sa catégorie la comptait orange.

  **`debutSuivi`** (`debutSuiviPaliers(depuis, paliers)`) est une borne calculée **UNE
  fois par profil**, pas par leçon : le plus ancien entre `PALIERS_DEBUT_KEY`
  (`ludaskia_paliersDepuis`, posée par `marquerDebutSuivi` — appelée par TOUTE session
  finalisée via `recordActivity`, donc aussi révision espacée et dictée, et par
  `recordMonteesPalier` pour la session sans aucune question, cf. `progress.ts` ci-dessus)
  et le franchissement daté le plus ancien du profil (qui PROUVE
  que le journal tournait déjà, et fait donc foi contre une borne posée tardivement) ;
  `Infinity` si le profil n'a ni l'un ni l'autre. Appliquée à toutes les leçons de la même
  façon, elle remplace l'ancienne règle (avant cette correction) qui jugeait une leçon
  « connue de bout en bout » dès qu'une `LESSON_FIRST_SEEN_KEY` (#178) existait : #178
  précédant le journal des paliers (#397), deux leçons voisines travaillées la même
  semaine pouvaient alors suivre deux règles différentes, départagées par la version de
  l'appli au moment du premier passage. Désormais une première rencontre ne vaut
  `'a-decouvrir'` que si sa **semaine** (`debutSemaine`) tombe à `debutSuivi` ou après ;
  sinon, ou sans borne connue, les semaines correspondantes restent `'inconnu'`.

  **« à renforcer » (`'non-acquis'`) n'est jamais daté** (entrer sous 40 % n'est pas un
  progrès de maîtrise, cf. `maitrise.ts`) mais se **DÉDUIT**, ce qui repose sur un
  invariant : depuis `debutSuivi`, **tout** chemin qui écrit des stats de leçon journalise
  aussi ses franchissements — depuis PR #540 c'est `recordLessonStats` qui s'en charge
  **lui-même** (cf. ci-dessus), l'invariant est donc STRUCTUREL et non plus laissé à la
  vigilance de chaque appelant — un horodatage absent signifie donc « aucune montée
  observée »,
  et les semaines suivies sans cap daté valent `'non-acquis'`. C'est le second défaut
  corrigé : la version précédente escamotait ce palier, laissant sans frise les leçons
  n'ayant jamais dépassé 40 % — les plus fragiles, donc celles qui intéressent le plus
  l'adulte. Sans aucun cap daté du tout, l'état COURANT (`niveau`) tient lieu de plancher
  depuis `debutSuivi` (l'échelle ne redescend jamais d'elle-même), ce qui donne aussi une
  frise à une leçon acquise **avant** la mise en service du journal.

  **La révision espacée alimente désormais les stats de leçon** (#541) : dès qu'une session
  rejoue au moins un item du catalogue (distinct des mots d'orthographe, cf. ci-dessous),
  `ui/revision.ts` appelle `recordLessonStats(perLesson, 'revision')` en fin de session,
  exactement comme une leçon jouée seule — étoile, performance récente ET franchissement de
  palier en découlent donc de la même façon, la frise rattrapant la semaine sans attendre
  qu'une leçon soit relancée ailleurs. Une session composée UNIQUEMENT de mots d'orthographe
  n'a aucune stat de leçon à écrire (`recordSessionActivity('revision')` journalise alors
  seule l'activité) ; ces mots suivent leur propre trajectoire, cf. « Frise d'une LISTE de
  dictée » ci-dessous. Ce câblage n'était possible qu'une fois la fenêtre comptée en
  questions (ci-dessus) : un item de révision, isolé, aurait sinon pesé un essai entier.

  **Invariant** : les cellules `'inconnu'` forment TOUJOURS un préfixe de la rangée (une
  rangée commence par `'a-decouvrir'` ou par `'inconnu'`, jamais les deux) — une cellule
  sans rang au milieu dessinerait un creux que la hauteur ferait lire comme une régression.
  Et une frise dont **toutes** les semaines seraient `'inconnu'` n'est pas rendue du tout
  (`null`, donc la ligne retombe sur sa puce d'état et son mot) : douze blocs creux
  n'apprennent rien et se lisent comme un défaut d'affichage. Le cas n'est pas théorique,
  c'est l'état de toutes les listes de dictée d'un profil existant le jour où leur journal
  entre en service (#541).

  `lundiDecale(now, semainesAvant)` décale en **jours calendaires** (`debutJourLocal`)
  plutôt que par pas fixe de 7 × 24 h, qui dérivait d'une heure autour d'un changement
  d'heure. `aChangeRecemment(frise)` dit si la frise montre un changement : ≥ 2 états
  distincts **lus sur les cellules** — donc, depuis que la dernière cellule porte l'état du
  jour, les BAISSES comme les montées —, OU un seul état connu précédé de semaines `'inconnu'`
  **si son franchissement est daté** (`enCoursDepuis`/`acquisDepuis` non nuls) — sans cap
  daté, ce qui a changé est le SUIVI et non l'enfant. **Ce compteur ne se lit donc plus
  entièrement sur le dessin** (les cellules `'inconnu'` étant rendues comme « à découvrir »,
  cf. `styles/encadrant.scss`) : deux rangées au tracé identique (semaines `'inconnu'` puis
  un seul état) peuvent répondre différemment selon qu'un cap est daté ou non, un dessin ne
  pouvant pas montrer un franchissement dont les semaines antérieures restent inconnues.

  Nouveaux champs `RecapNotion.frise`, `RecapListeOrtho.frise` (#541, cf. ci-dessous) et
  `RecapMatiere.changementsRecents` (compte de notions ayant changé, roll-up par matière) ;
  `RecapProfil.frises` a disparu. Détail du rendu dans [Espace encadrant](espace-encadrant.md).

  **Frise d'une LISTE de dictée** (#541, pendant du bloc ci-dessus) :
  `friseListeOrtho(paliers, niveau, debutSuivi, now, premiereSeance)` réutilise la même boucle
  de cellules (`cellulesFrise`, factorisée avec `friseNotion`) sur un journal DÉDIÉ
  (`ORTHO_PALIERS_KEY`/`ORTHO_PALIERS_DEBUT_KEY`, `core/orthographe/paliers.ts`, cf. [Données
  & profils](donnees-et-profils.md)), écrit par `journaliserPaliersOrtho(dicteeDispo, now)` en
  fin de dictée (`ui/ortho-runner.ts`) ET de révision espacée (`ui/revision.ts`, qui rejoue
  aussi des mots — toutes les listes contenant un mot rejoué sont réévaluées, pas seulement
  celle jouée). Déduction propre aux listes : l'échelle n'a que 3 niveaux (pas de « à
  renforcer », cf. `orthographe/progression.ts`), donc une semaine suivie avant le 1er cap
  « en cours » ne peut avoir été que « à découvrir » — la frise d'une liste ne montre de creux
  (`'inconnu'`) qu'AVANT sa borne de suivi, jamais après, à la différence de celle d'une leçon
  qui reste dans le doute sur ses semaines non datées.

  **Amorçage par l'historique de dictée** (#541) : sans lui, un profil déjà actif au moment où
  ce journal entre en service n'a AUCUNE donnée datée pour ses listes déjà travaillées — le
  cas qui déclenche justement l'invariant « toutes `'inconnu'` → pas de frise » ci-dessus, pour
  chacune de ses listes. `premieresSeancesDictee(activityRaw)` (pure) relit `ludaskia_activity`
  et rend, par id de liste, l'horodatage de sa 1re séance `{k: 'dictee', ref}` (#498) — une
  PREUVE que la liste était « en cours » à cette date, déjà stockée, pas une reconstitution.
  `friseListeOrtho` s'en sert comme cap « en cours » quand le journal n'en a pas de plus
  ANCIEN (l'amorce prime, sinon la première séance jouée sur la nouvelle version écraserait
  l'histoire connue) et comme BORNE DE SUIVI propre à cette ligne (avant cette séance, rien
  n'est prouvable) — à la condition que le sommet accessible soit « en cours » ou un « acquis »
  déjà daté par le journal (`sommetAtteignable`) : l'amorçage ne date **jamais** une
  acquisition, faute de le pouvoir depuis le seul stockage, et une liste maîtrisée avant ce
  journal reste donc sans frise jusqu'à sa PROCHAINE séance. Deux limites supplémentaires : le
  journal d'activité est borné aux `ACTIVITY_MAX` (200) dernières séances et ne porte de `ref`
  que depuis #498 ; une liste travaillée seulement en révision espacée n'y a aucune entrée à
  son nom (un tour de révision ne référence aucune cible unique, cf. `progress.ts` ci-dessus).
  Consommée par `listesOrthoProfil` → `RecapListeOrtho.frise`. **Depuis #545, ce champ n'est
  plus dessiné en frise sur une ligne de liste** (`friseNotionHTML` reste réservée aux leçons du
  catalogue) : il ne sert plus qu'à dater la méta de la ligne (« acquise le… » / « commencée
  le… »), cf. « Frise de composition d'une liste » ci-dessous et [Espace
  encadrant](espace-encadrant.md).

  **Frise de COMPOSITION d'une liste** (#545, module `core/orthographe/etapes.ts` + fonction
  `friseComposition` ci-dessous) : mesure **autre chose** que la frise d'états qui précède, et
  la remplace à l'écran pour cette raison. L'état d'une liste (à découvrir/en cours/acquis) ne
  bouge qu'à deux moments (premier mot commencé, dernier mot maîtrisé) : entre les deux, des
  semaines de travail réel ne changent rien à l'écran. `etapes.ts` porte le PARCOURS d'un mot,
  un escalier strictement ordonné et exclusif (`ORDRE_ETAPES = ['atelier', ...ORDRE_MODES]`) :
  **`rangMot(mot, dicteeDispo, at?)`** lit le rang atteint (`'neuf'` ou la dernière étape
  franchie) à une date donnée — lecture DU PARCOURS (s'arrête à la première marche manquante),
  pas « la plus haute étape franchie », pour rester cohérente avec `statutMot` sur un état
  incohérent (mode validé sans son précédent) ; **`composition(mots, dicteeDispo, at?)`**
  répartit un ensemble de mots entre les rangs `paliersComposition(dicteeDispo)` à cette date —
  la somme des comptes vaut toujours `mots.length`, ce qui autorise l'UI à dessiner une barre
  pleine sans jamais se demander où passe le reste.

  **`friseComposition(mots, dicteeDispo, debutSuivi, now)`** (`core/encadrant-stats.ts`) projette
  cette répartition sur les mêmes **12 colonnes hebdomadaires** (`SEMAINES_FRISE`) que les frises
  d'états, aux mêmes frontières de semaine (`cellulesFrise`) — un cap franchi le dimanche soir ne
  doit pas tomber dans une semaine ici et dans l'autre à côté. Deux différences structurelles
  avec la frise d'états : la **dernière colonne** (semaine en cours) est lue **sans date**, sur
  les seuls booléens du mot — elle échappe donc à toute borne, ce qui rend la frise utile dès le
  1er jour, là où une frise d'états sans borne n'a que des cellules creuses et n'est pas
  dessinée ; et la répartition d'AUJOURD'HUI, pas datée, **grandit rétrospectivement** une liste
  à laquelle un mot vient d'être ajouté (les colonnes anciennes le comptent aussi, faute d'un
  historique d'appartenance qui n'existe pas — assumé, la seule alternative étant de produire un
  chiffre faux). `null` si la liste n'a aucun mot attendu, ou si rien n'est commencé (un mot ne
  redescend jamais l'escalier, donc les 12 colonnes vaudraient toutes la même chose).

  **Datage PAR MOT** (#545, distinct des deux journaux « par liste » ci-dessus) :
  `MotOrtho.franchissements?: Franchissements` (`Partial<Record<EtapeOrtho, number>>`) date le
  PREMIER passage de CE mot à chaque étape, MONOTONE (un mot rejoué ne réécrit pas sa date).
  Écrit **structurellement** par `marquerAtelierFait`/`validerMode` (`core/orthographe/runner.ts`)
  — la date est posée À L'INTÉRIEUR de ces deux fonctions plutôt que par leurs appelants, ce qui
  rend impossible une étape franchie sans date (contrairement au rappel en commentaire qui protège
  `journaliserPaliersOrtho`, lui non structurel). **Le cumul de #641 vit au même endroit et pour
  la même raison** : `validerMode(mot, mode)` valide le mode **et tous ceux qui le précèdent**
  (`modesJusqua`), en datant chacun — aucun appelant ne peut donc faire monter un mot en sautant
  une marche, et `rangMot` ne rencontre jamais d'escalier incohérent. Pendant en lecture :
  **`activiteProgressive(mot, activite, dicteeDispo)`**, qui dit si une activité pouvait encore
  faire monter ce mot (base de l'attribution de l'étape « dictée » du programme du jour).
  **`indiceProchainMotCible(mots, mode, dicteeDispo, depuis)`** s'appuie dessus pour le
  **tirage d'une séance ciblée** (`ui/ortho-runner.ts:prochainNonMaitrise`) : indice du
  premier mot, en tournant cycliquement depuis `depuis`, que ce `mode` peut encore faire
  monter ; une fois tous les mots validés pour ce mode, rend `depuis % n` et la séance
  continue en entretien sur tous les mots (`-1` si la liste est vide). Corrige un tirage
  antérieur qui repartait de l'indice 0 à chaque séance ciblée : sur une liste plus
  longue que `SEANCE_MAX`, les mêmes premiers mots — déjà validés — étaient resservis en
  boucle, les suivants jamais atteints.
  **`prochaineActivite`/`marcheLaPlusHaute`** (mêmes fonctions, cf. « Reprise & révision
  espacée » ci-dessus) décident de la marche à servir — **la révision espacée les réutilise
  telles quelles depuis #640** (`ui/revision.ts:renderMotOrtho`), au lieu d'y servir
  invariablement le mot caché comme avant ce lot : une réussite en révision fait donc
  désormais franchir la marche jouée (`validerMode`, sous garde d'`activiteProgressive` — un
  mot d'entretien n'a plus rien à gagner, et daterait sinon D'AUJOURD'HUI des marches
  franchies bien avant), tandis que l'échéance d'espacement (`core/revision.ts`) reste un
  état à part, qui n'écrit pas au même endroit. Un escalier **troué** hérité d'avant #641
  (ex. `{ tuiles: false, motCache: true }`, cohérent avec la lecture « DU PARCOURS » de
  `rangMot` ci-dessus) n'est plus laissé à la charge du runtime depuis le **lot de suite de
  #640** (commentaire daté du 2026-09-07) : **`reparerEscalier(mot)`** (`core/orthographe/
  runner.ts`) applique RÉTROACTIVEMENT le cumul de #641 à un état hérité — un mot qui a
  validé une marche haute a de fait prouvé les marches du dessous, donc les combler n'est
  pas « franchir sans réussite » (critère 16) mais reconnaître une réussite déjà survenue.
  Appelée par **`parseOrtho`** (`core/orthographe/store.ts`), donc à TOUTE lecture (`loadOrtho`
  comme `loadOrthoFor`, pour que l'espace encadrant voie le même état réparé) :
  `prochainModeAValider`/`prochaineActivite` ne rencontrent donc plus, en pratique, d'escalier
  troué — la branche « marche la plus basse non validée » qu'ils gardent reste un filet, pas
  ce qui referme le trou. La marche comblée reprend la date de la marche qui la prouve,
  **jamais celle du jour**, et aucune date n'est inventée quand la source n'en a pas (banque
  d'avant #545) ; rien n'est jamais dé-franchi (critère 9). Corollaire : `validerMode` ne date
  désormais QUE ce qu'une réussite fait effectivement franchir — sans cette garde, la première
  réussite suivant une réparation aurait redaté d'aujourd'hui une marche que la réparation
  avait sciemment laissée sans date. Rend le **critère 18** de #640 tenable au sens littéral
  (cf. `docs/design-orthographe.md` § 3 et [Tests](tests.md)). `debutSuiviEtapes(depuis, banque)`
  (`core/orthographe/paliers.ts`) calcule la borne de mise en service **une fois par profil**
  (même principe que `debutSuiviPaliers`) sur une TROISIÈME clé, `ORTHO_ETAPES_DEBUT_KEY`
  (`ludaskia_orthoEtapesDepuis`) : distincte des deux journaux « par liste » (`ludaskia_paliers`/
  `ludaskia_paliersOrtho`) parce qu'elle date des franchissements PAR MOT, journal plus récent que
  les deux autres — les reprendre ferait croire connues des semaines qu'aucune date de mot ne
  couvre. Cf. [Espace encadrant](espace-encadrant.md) pour le rendu et les décisions de palette/
  cible tactile, et [Données & profils](donnees-et-profils.md) pour la clé.

  **Travaillé récemment** (#520) : `travailRecent(statsRaw, activityRaw, ortho, jours, now)`
  → `GroupeTravail[]` (`{subject, label, cibles: CibleTravaillee[]}`, un groupe par matière
  dans l'ordre de `SUBJECTS`) et son lecteur de stores `travailRecentProfil(profile, jours,
  now)` (mêmes clés brutes par UUID que `progressionProfil`). Chaque `CibleTravaillee`
  combine deux sources : l'**appartenance** à la fenêtre vient de `lastAt` (tous chemins
  confondus, leçon seule/bilan/sprint), le **compte de séances** (`seances`) vient de la
  `ref` du journal d'activité posée depuis #498, et vaut `null` (jamais `0`) quand la leçon
  n'a été vue qu'en bilan ou en sprint, qui ne référencent pas une cible unique. Les dictées
  sont collectées depuis le SEUL journal d'activité (`kind: 'dictee'` sur `CibleTravaillee`,
  une DONNÉE plutôt qu'un libellé dérivé). **Aucun filtre de niveau** — à la différence des
  notions par catégorie (et de leur frise) ci-dessus, scopées au niveau actif de la matière :
  ce qui a été travaillé doit être nommé quel que soit le
  niveau où c'est rangé (`@niveau`) ; **depuis #772, une leçon travaillée sous deux classes
  fait DEUX lignes**, une par classe jouée (`CibleTravaillee.niveau`, lue de la clé de stats,
  absente pour une dictée). Les séances se ventilent par classe grâce à `ActivityEntry.n`
  (`progress.ts`, classe jouée, absente des entrées d'avant #772 et de tout `ref` qui n'est
  pas une leçon). Le 7ᵉ paramètre optionnel `classeSuivie(subject)` sert à juger une ligne
  « au-dessus » de la classe suivie : elle ne porte alors **jamais de cap** (régime factuel
  de #556). Détail du rendu dans [Espace encadrant](espace-encadrant.md).
  **Récap du mode Révision espacée** (#423) : `revisionProfil(profile, now)` → `RecapRevision`
  projette la file de répétition espacée (`revision.ts`, #45) du profil consulté — palier
  courant + échéance relative par entrée (`libellePalier`/`libelleEcheanceRevision`), groupée
  par catégorie (`GroupeRevision`), triée par urgence (`parUrgence`) et regroupée **par palier**
  (`parPalier: PalierRevision[]`, #555 — les étages de l'escalier de répétition espacée, du
  moins ancré au plus ancré, étages vides omis) ; même filtre de niveau actif que la frise.
  `etagePalier` **borne et TRONQUE** (`Math.floor`, pas `Math.round`) l'index de chaque entrée
  vers son étage — c'est ce qui rend l'étage sommital strictement équivalent à `estAcquis`
  (un arrondi rangerait une entrée à 5,5 sous « Acquis » tout en la laissant en rotation) ;
  `libellePalier` borne aussi son index, pour ne plus produire « Palier : NaN mois » sur un
  palier corrompu en stockage (négatif, fractionnaire, hors plage). Détail dans [Espace
  encadrant](espace-encadrant.md).
- **`encadrant-lock.ts`** (#234) — verrou optionnel de l'espace encadrant : PIN haché
  (SHA-256 `crypto.subtle`) + récupération par secret (GUID) ; clé GLOBALE
  `ludaskia_encadrant_lock` (`pinActif`/`definirPin`/`verifierPin`/`reinitViaRecuperation`/
  `desactiverPin`).
- **`seance.ts`** (#440, pur) — **programme du jour** composé par l'encadrant : modèle
  (`SeanceDef`/`SeanceEtape`/`SeanceRecurrence`, cf. [Modes &
  navigation](modes-et-navigation.md)), stockage **par profil actif** côté enfant
  (`chargerSeances`) et **par UUID sans bascule** côté encadrant
  (`chargerSeancesFor`/`enregistrerSeancesFor`, qui bumpe `updatedAt` via
  `profiles.ts:touchProfile` puisqu'il contourne le hook `onDataWrite`),
  **résolution de la définition applicable** aujourd'hui (`defApplicable`, une date
  ponctuelle l'emporte sur l'hebdo) et **reset paresseux** de l'état du jour à minuit
  (`etatSeanceJour`, calculé à la lecture, comme le défi du jour) — un état périmé est
  **archivé** avant d'être remis à zéro (`chargerJournalSeances`/
  `ludaskia_seanceJournal`, y compris une réalisation **partielle**). **Étape « dictée »
  en pool** (#463) : `SeanceEtape.refs?: string[]` porte un pool de dictées visées (l'ancien
  `ref?: string` — une cible unique — reste lu pour la rétrocompat des programmes déjà
  configurés) ; `ciblesEtape(etape)` normalise les deux formes, `ciblesValides(etape,
  disponibles)` écarte les cibles devenues introuvables (liste supprimée, hors niveau) et
  `tirerParmi(pool, rand?)` (généralisé #464, `rand` injectable pour un tirage
  déterministe en test) tire un élément au hasard dans un pool déjà filtré ;
  `tirerCible(etape, disponibles, rand?)` l'applique au pool de dictées d'une étape — 1
  cible ⇒ toujours la même, 2+ ⇒ tirage à chaque lancement.

  **Une étape « une leçon précise » NAÎT SANS CIBLE (#556)** : depuis que la cible se
  choisit dans tout le catalogue (cf. `catalogue-arbre.ts`/`ui/selecteur-lecon.ts`
  ci-dessus/[`ui/`](ui.md)), il n'y a plus de « première leçon » évidente à présélectionner
  — ce serait poser une consigne que l'adulte n'a pas donnée. **Une étape « une dictée »
  PERD LES SIENNES (#657)**, et **une étape « un bilan favori » PERD LES SIENS (#636)** de
  la même façon : pool jamais posé faute de liste/favori au moment de l'ajout, cases
  toutes décochées, liste/favori supprimé après coup, ou programme copié vers un profil qui
  n'a pas ces listes/favoris — mêmes chemins vers le même écran mort. **`etapeConfiguree(etape,
  ctx: ContexteSeance = CONTEXTE_VIDE)`** (pure sur la DÉFINITION plus ce contexte,
  contrairement à `etapeApplicable` ci-dessous qui regarde aussi le contexte du jour ;
  `estimationDureeMin` suit la même signature) répond `!!etape.ref` pour une leçon, et pour
  une dictée ou un favori `ciblesValides(etape, ctx.dicteesDisponibles / ctx.favorisDisponibles.map(id)).length > 0`
  (selon la nature) — UNE cible encore atteignable suffit,
  `true` pour toute autre nature : une étape non configurée ne compte ni dans le nombre
  d'activités du composeur ni dans `estimationDureeMin` (elle disparaîtra au lancement, la
  compter promettrait un temps que l'enfant ne passera pas), et `etapeApplicable` l'escamote
  du programme au même titre qu'un « à revoir » sans rien d'épinglé — un programme ne peut
  pas porter une étape VIDE qui bloquerait sa complétion (#464). **Signature refondue par
  #636** : la version #657 ne passait que `dicteesDisponibles` en second paramètre ; une
  deuxième nature à cible contextuelle en aurait fait un deuxième tableau, puis un
  troisième — le `ContexteSeance` devient donc le point d'extension unique, et toutes les
  fonctions qui en dépendaient (`etapeApplicable`, `estimationDureeMin`, `resoudreProgramme`,
  `vueSeanceDuJour`) prennent désormais ce même contexte. Dictée et favori sont les deux
  natures dont la configuration ne se lit pas dans la seule définition :
  `dicteesDisponibles`/`favorisDisponibles` — champs de `ContexteSeance` ci-dessous, même
  défaut prudent — portent ce que le profil peut réellement lancer aujourd'hui, fournis par
  l'UI (`ui/seance.ts:contexteProgramme`, MÊME source que le lanceur) ou par l'espace
  encadrant (ses propres listes/favoris). Rien n'est réécrit en stockage : une référence
  orpheline reste dans `refs`/`ref` et revient d'elle-même dès que sa liste/son favori
  redevient disponible.

  **Étapes CONDITIONNELLES « à revoir » (#464)** : le mode `aRevoir` puise dans la file
  épinglée par l'encadrant (`ludaskia_revoir`, cf. [Espace encadrant](espace-encadrant.md)),
  que le cœur ne peut pas lire seul (l'« acquis » d'une dictée dépend de la disponibilité
  du TTS, connue de l'UI seule) : l'appelant fournit un `ContexteSeance` (enrichi #498 :
  `{aRevoirLecons: string[], aRevoirDictees: string[]}` — ids BRUTS des entrées épinglées
  encore à travailler, **par nature** plutôt qu'un simple compte ; `CONTEXTE_VIDE` =
  défaut PRUDENT « rien d'épinglé »). Un troisième champ, `dicteesDisponibles: string[]`
  (#657, même défaut prudent `[]`), sert à `etapeConfiguree`/`etapeApplicable` pour la
  nature `dictee` — cf. ci-dessus. Un quatrième, **`favorisDisponibles: FavoriDispo[]`**
  (#636, `FavoriDispo = {id, nbLecons, mode: 'bilan' | 'sprint'}` — volontairement pauvre,
  ni libellé ni liste de leçons, qui n'appartiennent qu'au rendu), joue le même rôle pour la
  nature `favori`, et porte en plus de quoi **estimer sa durée** (`dureeEtapeMin`, ci-dessous)
  — un id seul n'aurait pas suffi, la durée d'un bilan favori dépendant de ce qu'il contient.
  Ces deux premières listes servent autant à l'**applicabilité** de l'étape
  (`etapeApplicable(etape, ctx)`) qu'à **reconnaître, dans le journal d'activité, quelle
  épinglée vient d'être travaillée** (`etapeSatisfaite` ci-dessous). Trois natures sont donc
  conditionnelles au contexte du jour, chacune sur son champ : `aRevoir` sur ces deux
  listes, `dictee` sur `dicteesDisponibles` (#657), `favori` sur `favorisDisponibles` (#636).

  **Durée d'une étape « bilan favori », variable (#636)** : `dureeEtapeMin(etape, ctx)`
  calcule la durée d'UNE étape, constante par nature (le forfait de `SEANCE_MODE_INFOS`)
  sauf pour `favori` — deux favoris n'occupent pas le même temps selon ce qu'ils
  contiennent. Un favori en mode SPRINT dure le forfait du sprint (5 min) quel que soit son
  nombre de leçons ; un favori en mode BILAN se chiffre à `2,5 min × nbLecons`, plancher
  3 min (repère annoncé à l'adulte, jamais contraignant). Un pool de plusieurs favoris se
  chiffre à la MOYENNE de ses cibles atteignables — l'attente d'un tirage au hasard, plus
  honnête que le minimum (qui flatterait) ou le maximum (qui dissuaderait) ;
  `estimationDureeMin` en hérite via ce même `ctx`.

  **Une étape déjà travaillée reste comptée (#498)** : `etapesEnJeu(def, jour, ctx)`
  garde, en plus des étapes applicables aujourd'hui, celles **déjà faites** dans la
  journée même si elles ont cessé de s'appliquer depuis (une épinglée réussie quitte
  aussitôt la file épinglée) — sans quoi l'enfant lisait « rien de fait » juste après
  avoir fait. Une définition dont **aucune** étape n'est en jeu vaut « pas de programme »
  (`vueSeanceDuJour` renvoie `null`), jamais une étape vide affichée. `requisJour(etape,
  jour, ctx)` en tire l'exigence du jour : une étape non applicable mais déjà faite voit
  son exigence ramenée à ce qu'elle a reçu, pour que le programme puisse se terminer.

  **Attribution sur ce qui a été fait, pas sur le bouton pris (#498)** :
  `etapeSatisfaite(etape, activite, epinglees)` est la SOURCE UNIQUE de « ce que vaut »
  une entrée du journal d'activité (`ActivityEntry`, cf. `progress.ts` ci-dessus) pour
  chaque mode — un sprint/une révision vaut son étape par le seul TYPE ; une leçon/dictée
  dont l'`ActivityEntry.ref` correspond vaut l'étape `lecon`/`dictee` — pour `dictee`, à
  la condition SUPPLÉMENTAIRE (#641) que la séance ait pu faire progresser un mot
  (`sessionProgressive`), sans quoi huit tuiles sur une liste dont tous les mots avaient
  déjà validé les tuiles cochaient l'étape du jour sans qu'aucun mot ne monte d'un cran ;
  une session `bilan` OU `sprint` dont l'`ActivityEntry.ref` désigne un favori de l'étape
  vaut « un bilan favori » (#636) — la RÉFÉRENCE, posée uniquement quand la session vient
  du lancement d'un favori ENREGISTRÉ (`ui/navigation.ts:currentFavoriId`,
  `ui/sprint.ts:sprintFavoriId`), est ce qui distingue un bilan favori d'un bilan de
  catégorie (express, complet) ou d'une sélection composée à la volée, qui n'en portent
  aucune et ne cochent donc rien ; n'importe quelle
  leçon vaut « Leçon du jour » (elle change dès qu'elle est réussie, incomparable après
  coup) ; une leçon/dictée dont la référence figure dans `epinglees` vaut « à revoir » —
  la **dictée** y porte la MÊME condition `sessionProgressive` que l'étape `dictee` (#641) :
  une file épinglée qui se coche sur du travail ne faisant monter aucun mot dirait exactement
  ce que #641 corrige à côté. La branche **leçon** d'« à revoir » est inchangée, comme
  `lecon`, `leconDuJour`, `sprint` et `revision` : le drapeau ne concerne que les sessions
  d'orthographe.
  `resoudreProgramme(now, ctx?)` (remplace l'ancien `resoudrePending`) relit, à chaque
  appel, les sessions du journal **postérieures à un curseur** (`SeanceJour.vuTs`, avancé
  à chaque passe — idempotent), et attribue chacune à la meilleure étape restante
  candidate via `etapeSatisfaite`, arbitrée **du plus spécifique au plus large**
  (constante `SPECIFICITE` : `lecon`/`dictee`/`favori` > `aRevoir` > `leconDuJour` >
  `sprint`/`revision` — `favori` au même rang que `lecon`/`dictee` depuis #636, un pool
  fixé par l'adulte comme les deux autres) si plusieurs conviendraient — sauf si le
  marqueur `pending`
  désigne explicitement l'une des candidates, auquel cas il tranche. Le marqueur posé par
  `marquerEtapeLancee(etapeId, now, ref?)` au lancement d'une étape depuis le programme
  n'est donc plus ce qui ouvre le droit au crédit : il ne sert qu'à **dater** l'étape
  (durée réelle, métrique) et à **lever une ambiguïté**. Le mémo `SeanceJour.aRevoirVus`
  (union des contextes observés au fil de la journée) garde la trace des épinglées
  **vues** aujourd'hui, y compris après qu'une session les a fait sortir de la file
  courante — sans lui, une notion réussie via « à revoir » redeviendrait méconnaissable
  dès l'instant suivant.

  `VueSeance.complete` reste **dérivé** (« plus rien à faire » parmi les étapes en jeu),
  tandis que `SeanceJour.complete` reste la mémoire **monotone** de la récompense déjà
  attribuée (ne redescend jamais, même si une étape réapparaît en cours de journée) ;
  `acterCompletion` (interne, appelée à chaque passage de `resoudreProgramme`) l'acte dès
  que toutes les étapes en jeu sont satisfaites — qu'une session vienne tout juste d'être
  créditée ou que ce soit le **contexte** qui ait fait disparaître la dernière étape
  restante (#464). Un seul appel couvre donc les deux cas : `consoliderCompletion` et
  `etapesApplicables` ont disparu. `seancesCompletees` (compteur cumulé) alimente le
  trophée dédié (cf. [Gamification](gamification.md)). **`VueEtape.refs`** (#537) — les
  références (`ActivityEntry.ref`) des complétions du jour qui satisfont l'étape : seul
  moyen de nommer après coup la cible réellement tirée d'une étape à pool (dictée,
  épinglée, leçon précise, bilan favori #636) sans relire le journal une seconde fois — consommé par le récap
  de fin de séance (« Récap éphémère de fin de séance », `ui/seance.ts`, cf.
  [`ui/`](ui.md)). Consommé côté enfant par
  `ui/seance.ts` (porte d'entrée unique `vueProgramme`, cf. [`ui/`](ui.md)) et côté
  encadrant par `ui/encadrant-seance.ts`.
- **`vu-ailleurs.ts`** (#478, pur) — l'adulte déclare, pour le profil **consulté**,
  une leçon travaillée **hors de l'application** (rattrapage à l'arrivée sur l'appli,
  notions vues en classe après un changement de niveau). Carte **dédiée**
  `ludaskia_lessonVuAilleurs` (`Record<'lessonId@niveau', true>`, cf. [Données &
  profils](donnees-et-profils.md)), namespacée par niveau comme les autres cartes de
  progression : `declarerVuAilleursFor(uuid, entrées, vu, now)` écrit par UUID (jamais
  le profil actif) et bumpe `updatedAt` via `touchProfile` (l'écriture par UUID
  court-circuite `onDataWrite`). ⚠️ Cette carte NE remplace PAS
  `progress.ts:LESSON_FIRST_SEEN_KEY` (date de 1er passage) — deux sources distinctes,
  réunies **uniquement** dans `sprint-scope.ts` (cf. ci-dessus). Effet sur la révision
  espacée (#690) : `declarerVuAilleursFor` appelle `progress.ts:mettreEnAttenteFor`, qui
  met l'élément **hors rotation, en attente** — plus d'entrée immédiate en rotation ; la
  leçon démarre son escalier à sa première rencontre réelle ou via la passe de
  promotion bornée par budget (cf. « Entrée en rotation bornée par un budget
  hebdomadaire » ci-dessus) ; à l'annulation, `progress.ts:retirerRevisionsDeclareesFor`
  retire la clé de la file d'attente **inconditionnellement**, et ne retire l'état SR
  **que** s'il n'a jamais été re-testé (`dernierTest === null`) **et** que la leçon n'a
  aucune statistique dans l'appli — on ne détruit jamais un progrès issu d'un vrai
  passage, on ne défait que ce que la déclaration avait créé. **Modèle de l'écran adulte**
  (`categoriesDeclarables(uuid, niveauDe)`, aucun DOM) : parcourt `CATEGORIES` comme
  le récap de progression et donne, par catégorie, chaque leçon avec son état
  (`declaree`/`jouee`) et trois compteurs (`declarables`, `declarees`, `rencontrees` =
  jouées ∪ déclarées, comptées une seule fois) ; une leçon déjà **jouée** dans l'appli
  est exclue des `declarables` (la déclarer n'ajouterait rien). Consommé par
  `ui/encadrant-reglages.ts` (cf. [Espace encadrant](espace-encadrant.md)).
