[← Architecture Ludaskia](../ARCHITECTURE.md)

# Données & profils

## Données (`localStorage`)

Tout passe par `lsGet/lsSet`. Les clés sont **préfixées par le profil actif**
(`<uuid>/ludaskia_…`) sauf la méta globale `ludaskia_profiles`. Clés par profil :
`ludaskia_runs_{complet,express,sprint,revision-espacee}` (le dernier non classé,
décompte d'objectif seul ; clé réellement **namespacée par niveau** :
`ludaskia_runs_<mode>@<niveau>`, cf. [Niveaux scolaires](niveaux-scolaires.md)),
`ludaskia_streak`, `ludaskia_stars`,
`ludaskia_lessonStats`, `ludaskia_lessonFirstSeen` (date du 1er passage par
leçon, objectif « nouvelle leçon »), `ludaskia_lessonVuAilleurs` (#478 :
leçons déclarées « vues en classe » par l'adulte, hors de l'application —
`Record<'lessonId@niveau', true>`, namespacée par niveau comme les autres
cartes de progression, écrite **par UUID** depuis l'espace encadrant sans
changer le profil actif, `core/vu-ailleurs.ts` — carte **dédiée** qui ne
remplace PAS `ludaskia_lessonFirstSeen` : l'union des deux ne se fait que dans
`core/sprint-scope.ts`, pour le périmètre « déjà vues » du sprint, cf. [Logique
pure](core.md) ; depuis #690, une déclaration met la leçon **en attente**
d'entrée en rotation — voir `ludaskia_revisionFile` plus bas — au lieu d'y
entrer directement), `ludaskia_paliers` (#397 : journal daté des
**premiers** franchissements de palier par notion — `PaliersNotion {enCours?, acquis?}`,
namespacée `lessonId@niveau` comme stats/étoiles, 2 horodatages max donc bornée par le
catalogue — depuis PR #540 journalisé par `recordLessonStats` **lui-même** (en
`queueMicrotask`, une fois l'étoile écrite par l'appelant : aucun appelant applicatif
n'appelle plus `recordMonteesPalier`) ; base de la
frise d'évolution de l'espace encadrant, cf. [Espace encadrant](espace-encadrant.md)),
`ludaskia_paliersDepuis` (#521 : **mise en service**, par profil, du journal ci-dessus — un
horodatage **unique**, posé par `marquerDebutSuivi` (PR #540), appelée
**synchroniquement** par TOUTE session finalisée (`recordActivity` — donc aussi révision
espacée et dictée, qui n'écrivent pourtant aucune stat de leçon) et par
`recordMonteesPalier` pour le seul cas qu'aucun point d'activité ne couvre (la session sans
aucune question) ; base de la borne
`debutSuiviPaliers` qui uniformise la frise d'états entre toutes les leçons d'un même profil
— avant elle, une leçon était jugée « connue de bout en bout » dès qu'une
`ludaskia_lessonFirstSeen` existait, si bien que deux leçons voisines travaillées la même
semaine pouvaient suivre deux règles différentes, cf. [Logique pure](core.md)),
`ludaskia_lessonRevision` (état SR par leçon, namespacée `lessonId@niveau` — la vue scopée
lit le niveau actif, sauf pour l'entretien du niveau immédiatement inférieur en révision
espacée, #232, cf. [Logique pure](core.md)),
`ludaskia_revisionFile` (#690 : file d'attente d'**entrée** en rotation —
`{attente: Record<'lessonId@niveau', number>; promues: number[]}`. `EtatRevision` ne
porte aucune date d'entrée en rotation, et `avancerEtat` écrase l'échéance dès le
premier re-test (J+1, donc **dans** la fenêtre de 7 jours que le budget doit mesurer) :
`attente` date donc, à part, la mise en attente de chaque élément différé ; `promues`
horodate les déclarations effectivement entrées (bornée à 30 jours **et** 200 entrées,
comme `ludaskia_activity`). Les rencontres réelles n'y sont pas journalisées : elles
sont déjà datées ailleurs (`franchissements.atelier` d'un mot, `ludaskia_lessonFirstSeen`
d'une leçon). `attente`, elle, n'a **pas** de borne de taille dédiée — écarté
volontairement : une fois les orphelins purgés à chaque passe (une clé sortie par une
rencontre réelle), son contenu légitime est majoré par le nombre de paires leçon × niveau
déclarables du catalogue, donc fini et indépendant de l'usage — à la différence de
`promues`, qui croît avec le temps et a donc besoin de ses deux bornes. Voir « Entrée en
rotation bornée par un budget hebdomadaire » dans [Logique pure](core.md)),
`ludaskia_leconsExclues` (#821 : `string[]` d'ids de leçon **nus**, toutes classes —
leçons que l'appli ne propose plus d'elle-même ; écrite **par UUID** par
`core/profiles.ts:exclureLeconFor`, qui marque le profil modifié ; lecture défensive,
`core/lecons-exclues.ts`, cf. [Espace encadrant](espace-encadrant.md)),
`ludaskia_leconReport` (#485 : avancement/report de la **leçon du jour** —
`Record<'lessonId@niveau', EtatReport>`, namespacée par niveau comme les étoiles et
les stats — `EtatReport {jours, dernierJour, reporteLe, reprendreLe, meilleurPct}` ;
`meilleurPct` = meilleur score obtenu sur un essai **complet en mode leçon**, écrit
UNIQUEMENT depuis ce mode (jamais le sprint ni les bilans) et servant de critère
d'avancement du fil ; `jours`/`reporteLe`/`reprendreLe` pilotent la mise de côté
temporaire d'une leçon sur laquelle l'enfant bute — voir `core/report-lecon.ts` et
[Logique pure](core.md)),
`ludaskia_etayageVu` (#490 : mémoire, namespacée par niveau comme la clé
précédente, de l'ÉPISODE de blocage déjà couvert par l'exemple d'avant-série du
panneau d'étayage — `Record<'lessonId@niveau', number>`, la valeur étant
l'horodatage `reporteLe` de `EtatReport` qui a ouvert l'épisode ; voir
`core/etayage.ts` et [Logique pure](core.md)),
`ludaskia_goal`, `ludaskia_goalsDone`, `ludaskia_trophies`, `ludaskia_xp`,
`ludaskia_bilans` (configs de bilans favoris — lu/écrit sur le profil **actif** côté enfant
par `loadBilans`/`saveBilan`/`deleteBilan` ; depuis #636, lu **et écrit par UUID sans
bascule** côté espace encadrant, `loadBilansFor`/`deleteBilanFor`, cf. [Logique
pure](core.md) — seul l'encadrant y **supprime**, cf. [Espace
encadrant](espace-encadrant.md)), `ludaskia_resume` (exercices **en
cours**, repris ou abandonnés — #63 ; deux natures d'instantané depuis #498, une
**grille** — leçon en saisie — ou un **runner** — l'état logique d'un des
dix runners « une question à la fois », ou d'un bilan en parcours (`ResumeParcours`, #777),
cf. `core/resume.ts`), `ludaskia_activity`
(#234 : journal borné des sessions finalisées — base du graphe d'activité de
l'espace encadrant, plus complet que les `runs` car il couvre aussi les leçons
jouées seules ; **entrées typées**
`{t: number; k: 'lecon' | 'bilan' | 'sprint' | 'revision' | 'dictee' | 'inconnu'; ref?: string}`
depuis #319, alimentées par `recordLessonStats` (leçons/bilans/sprints) et
`recordSessionActivity` (révision espacée, dictée d'orthographe) — **migration lazy**
depuis l'ancien `number[]` : un horodatage nu est lu en `'inconnu'` puis réécrit au
format objet au prochain passage, sans perte ; **`ref`** (#498) = id de la leçon ou de
la liste d'orthographe travaillée, uniquement quand la session en vise UNE seule
— absente pour un bilan/sprint/tour de révision — base de l'attribution du
programme du jour à ce qui a été réellement fait, cf. [Modes &
navigation](modes-et-navigation.md)), `ludaskia_revoir`
(#234 : ids épinglés « à revoir » par l'encadrant → carte d'accueil de l'enfant — un
`string[]` mêlant des ids de leçon du catalogue — **scopés par classe `lessonId@niveau`
depuis #573**, `core/revoir-cible.ts` ; un id nu d'avant est joué à la classe suivie — et, depuis #424, des entrées de **liste
de dictée** d'orthographe **préfixées `ortho:`** — `orthoRevoirId`/`isOrthoRevoirId`,
`core/revoir-file.ts` — id opaque pour une liste du parent, `fr-ortho-*` pour une
dictée prédéfinie ; rétro-compatible, la nature de chaque entrée tient au seul préfixe ;
depuis #490, l'ENFANT peut aussi y ajouter une entrée — la leçon prérequise que lui
propose de mettre de côté le panneau d'étayage (`ui/etayage-panneau.ts:epinglerPrerequis`,
même `toggleRevoirFor`) — et la file ne distingue pas la provenance d'une entrée : cf.
[Espace encadrant](espace-encadrant.md)),
`ludaskia_revoirFragile` (#465 : mémoire des entrées de `ludaskia_revoir` **vues
fragiles depuis qu'elles sont épinglées** — seules celles-là sont candidates au retrait
automatique ; clé **ABSENTE** = jamais encore purgée pour ce profil, ce qui déclenche
l'adoption de toute la file existante au premier passage, cf.
`core/revoir-file.ts:purgeRevoirSolides`), `ludaskia_revoirAuto` (#465 : journal
**daté** des retraits automatiques de la file « à revoir », borné à 10 entrées et 30
jours, libellé figé à l'instant du retrait, avec son motif — dont `'version-suivie'` et
`versionSuivie` depuis #573 — base du bloc « Retirées automatiquement »
de l'espace encadrant, cf. [Espace encadrant](espace-encadrant.md)), `ludaskia_erreurs` (#391 : journal des erreurs commises — question posée,
réponse donnée, réponse attendue, leçon, mode, horodatage, et depuis #573 la **classe jouée**
`niveau` (optionnelle ; absente = CE2) — plafonné aux 150 entrées
les plus récentes ; base du bloc « Ce qui a été difficile récemment » de l'espace
encadrant, voir `core/erreurs-journal.ts`), `ludaskia_retards`
(#691 : journal du **retard** avec lequel un rendez-vous de révision espacée a été
servi — capturé par `journaliserRetard` avant qu'`avancerEtat` (`core/revision.ts`)
n'écrase l'échéance, donc à l'intérieur des deux seuls avanceurs
(`avancerMotRevision`/`avancerLessonRevision`), jamais côté interface ; `RetardEntry
{ts, kind, id, palier, retardRelatif, reussi}`, plafonné à `MAX_RETARDS` (1000,
volontairement bien au-dessus des 150 de `ludaskia_erreurs` — la fenêtre visée se
compte en semaines, cf. `core/retard-journal.ts`). **Distinct** de `ludaskia_erreurs` :
aucun énoncé (seulement des nombres et deux identifiants), garde aussi les
**réussites** (sans elles aucun taux n'est calculable), et sert à juger la
**planification** de la révision plutôt qu'à comprendre une erreur précise ; base du
taux de réussite par tranche de retard de l'espace encadrant, cf. [Espace
encadrant](espace-encadrant.md)), `ludaskia_partagesRecus` (#734 : premiers passages
des envois reçus par lien, par identifiant d'envoi, 30 au plus, cf. [Liens
partagés](liens-partages.md)), `ludaskia_resultatsImportes` (#734 : ids des résultats
reçus **déjà ajoutés au suivi** de ce profil, 500 au plus, pour qu'un second import
n'ajoute rien), `ludaskia_aide_vue` (#272 : aides d'exercice déjà vues, une par type de
runner — voir `core/aide.ts`), `ludaskia_eggs` (#331 : ids des **easter eggs** trouvés,
album de l'accueil — clé **dédiée et disjointe** de l'XP et des trophées, les eggs étant
hors de l'économie de jeu, cf. `core/eggs.ts`), `ludaskia_tour_seen` et `ludaskia_parents_seen`
(#330 : deux drapeaux booléens **indépendants** du guide de première visite —
tour enfant vu/sauté, mot aux parents affiché ; voir `core/tour.ts` — l'enchaînement
automatique ne se déclenche qu'**une fois par profil**, le bouton « ? » rejoue le tour
sans les toucher), `ludaskia_seance` (#440 : **programmes du jour** composés par
l'encadrant pour ce profil — `SeanceDef[]`, cf. [Modes &
navigation](modes-et-navigation.md) et [Espace encadrant](espace-encadrant.md)),
`ludaskia_seanceJour` (état du programme du jour **en cours** — reset **paresseux**
à minuit, calculé à la lecture comme le défi du jour, `core/seance.ts:etatSeanceJour`),
`ludaskia_seanceJournal` (journal **borné** des réalisations, y compris **partielles**,
base d'un futur récap encadrant « durée des séances », visuel encore différé) et
`ludaskia_seancesDone` (compteur **cumulé**, jamais remis à zéro, base du trophée
dédié, cf. [Gamification](gamification.md)). Un `LessonStat` porte aussi `recents?` (#541 : fenêtre glissante d'`EssaiRecent {ok, total}`,
bornée à `FENETRE_QUESTIONS` = 40 QUESTIONS et non plus 5 essais — base de la performance
**récente** `Σok/Σtotal`, distincte du cumul historique de `lessonAvgPct` ; remplace
l'ancienne forme `recentPct?`, un % par essai non pondérable, qui n'est plus jamais écrite
mais reste lue en repli et convertie, cf. `core/maitrise.ts`) et `lastAt?` (horodatage ms de
la dernière session travaillée, écrit par `recordLessonStats` — base du « dernière fois
travaillée » et de la tendance par notion de l'espace encadrant, cf.
[Espace encadrant](espace-encadrant.md)). **Clés GLOBALES** (non préfixées profil), comme
`ludaskia_profiles` : `ludaskia_encadrant_lock` (#234 : `{pinHash, recoveryHash}`
du verrou optionnel de l'espace encadrant — verrou de l'ESPACE, pas d'un profil,
donc non exporté et survit à la réinitialisation/suppression d'un profil),
`ludaskia_envois` (#734 : les **envois créés** par l'encadrant, « Vos envois » — le code
de chaque lien, 50 au plus ; propre à l'adulte, donc non exporté et hors suppression d'un
profil, cf. [Liens partagés](liens-partages.md)) et
`ludaskia_sauvegarde` (#306 : état du rappel de sauvegarde de l'accueil —
`EtatRappel {depuis?, dernierExport?, palier, prochain?}` — global comme
l'export dont il dépend (il couvre TOUS les profils), donc lui aussi non
exporté et survivant à la suppression d'un profil ; horodaté par `exportProfiles`
à chaque export réussi qui couvre l'intégralité des profils, cf. `core/rappel-sauvegarde.ts`
et [Logique pure](core.md)).
**Décor (#785)**, trois clés `ludaskia_…` : `ludaskia_decorFige` (booléen, **par profil** via
`lsGet/lsSet` — réglage « Figer le décor » de l'appli, donc **exporté** avec le profil),
`ludaskia_joursDecembre` (`{annee, jours: 'AAAA-MM-JJ'[]}`, **par profil**, exporté aussi —
base des trophées de Noël, 31 dates au plus, repart de zéro à un décembre d'une autre année,
cf. [Gamification](gamification.md)) et `ludaskia_decorFigeSite` (booléen **brut**, sans
préfixe de profil, via `lsGetRaw/lsSetRaw` : réglage de l'**appareil** pour la vitrine et le
guide, qui ne chargent aucun profil ; il n'appartient à aucun profil, n'est donc **pas**
exporté et ne marque aucun profil modifié). Les deux mémoires ne se voient jamais : son nom
diffère exprès de celui du profil. Cf. [Rendu](ui.md) (décor de saison) et `core/decor.ts`.

Une **liste** du parent (`ListeOrtho`, même clé `ludaskia_ortho`) porte depuis #719 un champ
facultatif **`texte`** : le texte de la dictée, multi-paragraphes, stocké **normalisé**
(`normaliserTexteDictee`, NFC, fins de ligne `\n`). Un texte vide n'est **jamais** stocké : le
champ disparaît. `parseOrtho` écarte à la lecture toute valeur non-chaîne d'un import. Aucune
clé nouvelle, donc rien de plus dans l'export de sauvegarde que ce que `ludaskia_ortho` y met déjà.
Le texte d'une dictée **prédéfinie** n'est pas stocké : il est livré avec l'appli
(`LeconOrthoPredef.texte`, cf. [Contenu & leçons](contenu-et-lecons.md)). Lecture unifiée :
`texteDeLecon`.

L'état SR des **mots**
d'orthographe vit dans `ludaskia_ortho` (`MotOrtho.revision`). Un `MotOrtho`
porte aussi des **formes fléchies** optionnelles (`formes?: FormesAccord` — masc/fém
× sing/plur, #109), tapées par le parent ou remplies par ✍️ (#794) dans l'éditeur de listes et
exploitées par les leçons d'accords. Il porte un « comme dans » **actuel** (`commeDans?`) et,
depuis #793, `dernierCommeDans?` : la dernière valeur non vide, mise de côté quand on vide
l'actuel (champ facultatif, aucune migration ; cf. `core/orthographe/comme-dans.ts`). Le même `MotOrtho` (`atelierFait` + `validation`)
alimente, depuis #424, l'**avancement par liste** (« à découvrir/en cours/acquis »)
affiché dans l'espace encadrant — calculé en lecture seule par
`core/orthographe/progression.ts`, lu par UUID via `loadOrthoFor` (cf.
[Espace encadrant](espace-encadrant.md)). Depuis #496, `loadOrthoFor` a un pendant en
**écriture** par UUID, `saveOrthoFor` — primitive **brute et silencieuse** (elle contourne
le préfixe actif, donc le hook `onDataWrite`). On ne l'appelle pas directement depuis l'UI :
la **suppression définitive d'un mot** passe par `supprimerMotFor` (`core/encadrant-stats.ts`),
opération **atomique** lire → `supprimerMot` → écrire → `touchProfile`, sur le modèle de
`toggleRevoirFor` — c'est elle qui est testée, et la vue n'a pas à recomposer la séquence.
Les étoiles et stats sont désormais indexées par **id de leçon (chaîne)**.

Pendant du journal des paliers pour les **listes** de dictée (#541, `core/orthographe/paliers.ts`) :
`ludaskia_paliersOrtho` (même forme `PaliersNotion` que `ludaskia_paliers`, mais namespacée
par id de LISTE plutôt que de leçon) et `ludaskia_paliersOrthoDepuis` (borne de mise en
service, sur le modèle de `ludaskia_paliersDepuis`, mais **propre à ce journal** : celle des
leçons est posée par toute session finalisée — dictée et révision comprises — et la reprendre
ici ferait croire une liste suivie depuis une séance de maths qui n'a jamais touché ce
journal-ci). Écrits en fin de dictée (`ui/ortho-runner.ts`) et de révision espacée
(`ui/revision.ts`, qui rejoue aussi des mots) ; ce journal ne date que l'ÉTAT d'une liste (« en
cours », « acquis ») et n'alimente plus, depuis #545, qu'une date de méta sur la ligne — cf.
[Espace encadrant](espace-encadrant.md).

**Troisième borne**, propre au datage PAR MOT (#545, distincte des deux journaux « par liste »
ci-dessus, plus récente qu'eux) : `ludaskia_orthoEtapesDepuis` (`ORTHO_ETAPES_DEBUT_KEY`,
`core/orthographe/paliers.ts:debutSuiviEtapes`) date la mise en service, par profil, du champ
`franchissements?: Franchissements` (`Partial<Record<EtapeOrtho, number>>`) d'un `MotOrtho` — la
date du PREMIER franchissement de CE mot à chaque étape de son parcours (atelier, tuiles,
affiche/masque, dictée), MONOTONE, écrite **structurellement** par `marquerAtelierFait`/
`validerMode` (`core/orthographe/runner.ts`). Depuis la suite de #640, ce champ peut aussi être
complété **à la lecture** par `reparerEscalier` (appelée depuis `parseOrtho`, donc à toute
lecture de `ludaskia_ortho`) : un mot dont l'escalier est troué (hérité d'avant #641) voit ses
marches manquantes comblées, datées de la marche qui les prouve — jamais du jour, et jamais
inventées quand la source n'en porte aucune. Base de la frise de COMPOSITION d'une liste
(répartition de ses mots entre les étapes, semaine par semaine), cf. [Logique pure](core.md) et
[Espace encadrant](espace-encadrant.md).

## Profils

- Chaque profil a un **UUID stable** (id inter-appareils) et un **`updatedAt`**
  (ms) bumpé à chaque écriture via le hook `onDataWrite`.
- **Bascule** du profil actif = **liste déroulante de la barre d'outils**
  (`renderProfileMenu`) ; ses items basculent l'actif. Le menu propose aussi
  **« Mon espace »** (→ `#profils`) et **« Espace encadrants »** (→ `#encadrant`,
  gris + cadenas) — #234.
- **`addProfile(nom, emoji?, { activer })`** : par défaut le profil créé **devient actif** ;
  `{ activer: false }` (#734) le crée sans toucher au profil actif. L'import d'un résultat
  reçu par lien l'utilise (`creerProfilImporte`) : l'appareil reste à l'enfant qui jouait.
  Les écritures par UUID de cet import (`journaliserErreursFor`, `recordActivitePartageFor`)
  suivent le modèle de `getXPFor` : clés brutes `uuid/ludaskia_…`, jamais le préfixe actif.
- **Écran enfant `#profils` = « Mon espace »** (#234) : l'enfant ne gère que **son**
  profil (avatar + prénom) + thème + « Mon confort ». **La gestion des AUTRES profils**
  (créer / renommer / avatar / réinitialiser / **supprimer**) **et l'export/import**
  vivent dans l'**espace encadrants** (un enfant ne touche pas aux profils des autres).
- **Export/import par profil** (`exportProfiles`/`importProfiles`, dans l'espace
  encadrants) : fusion par **UUID**, écrase un profil existant **seulement si la
  sauvegarde est plus récente** (`updatedAt`), ajoute si l'UUID est inconnu.
  Depuis #306, `exportProfiles` horodate aussi le dernier export **réussi**
  (`ludaskia_sauvegarde`, cf. ci-dessus) — mais seulement quand l'export couvre
  TOUS les profils, condition que respectent ses deux appelants actuels
  (l'espace encadrants et l'encart de rappel de l'accueil).
- **Réglages par UUID** (#234) : l'encadrant règle un profil CONSULTÉ via
  `setNiveauReferenceFor`/`setNiveauMatiereFor`/`setPrefFor` (jamais `m.active`).
- **`touchProfile(uuid)`** (#440) : bump `updatedAt` d'un profil **donné** sans
  passer par une écriture de clé de données. Réservé aux écritures **par UUID** qui
  contournent le préfixe actif (donc le hook `onDataWrite`, qui ne bumpe que le
  profil actif) mais doivent quand même compter pour la fusion par récence de
  l'export/import.
  **Règle** (une écriture `lsSetRaw` sur un profil doit trancher) : une modification
  **voulue par l'adulte** bumpe — `enregistrerSeancesFor` (composer un programme du
  jour), `toggleRevoirFor` (épingler/désépingler une leçon ou une dictée),
  `declarerVuAilleursFor` (déclarer « vu en classe »), `supprimerMotFor` (supprimer un
  mot de la banque, #496, cf. [Espace encadrant](espace-encadrant.md)), `deleteBilanFor`
  (#636, supprimer un bilan favori), `modifierBilanFor` (#778, modifier un favori ; seulement si la relecture confirme l'écriture,
  un stockage plein renvoie `false` sans bumper ;
  `removeResumeFor`, qui l'accompagne, ne bumpe pas : l'écriture du favori l'a déjà fait) ; un effet
  **automatique** reste
  silencieux — `purgeRevoirSolides` (désépinglage auto #465) tourne à chaque ouverture
  de l'espace, bumper y ferait passer une simple **consultation** pour une
  modification et fausserait la fusion dans l'autre sens. Les deux sens sont
  verrouillés par `tests/profil-modifie-encadrant.test.ts`. Cf. [Espace
  encadrant](espace-encadrant.md).
- Pas de migration de données prévue (on part de profils vierges).
