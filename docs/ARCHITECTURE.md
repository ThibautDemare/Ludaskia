# Architecture — Ludaskia

> Document **« état courant »** : il décrit l'architecture telle qu'elle est
> aujourd'hui, et se met à jour **sur place** à chaque évolution. L'historique
> des décisions vit dans les commits, les PR et les issues — pas ici.
>
> Ce fichier est le **sommaire** : le détail est réparti par thème dans
> [`docs/architecture/`](architecture/). Quand l'architecture évolue, on met à
> jour le **sous-fichier** concerné (et ce sommaire si on ajoute/retire une
> section).

## Vue d'ensemble

Mini-application web d'entraînement **multi-matières** (CE2, et **début de CM1**). Côté
**maths**, le catalogue suit le découpage du manuel CE2 en **Numération** (dont les
**fractions**), **Calcul** (opérations posées), **Calcul mental** (dont la **division par
le sens**), **Grandeurs et mesures**, **Géométrie** et **Résolution de problèmes**
(#92) — toutes peuplées —, complétées par deux catégories **CM1 seules** (« Bientôt
disponible » sous un profil CE2) : **Algèbre** (#826, nombre manquant, lettre, programme de
calcul, suites) et **Organisation et gestion de données** (#257, lecture de
tableaux/diagrammes). Côté
**français**, le catalogue suit les 4 catégories du manuel CE2 dans l'ordre
canonique — **grammaire**, **conjugaison**, **orthographe**, **vocabulaire**
(#107) ; **grammaire** porte le **pronom sujet et l'accord sujet-verbe** (#115)
et les **classes de mots / articles / adverbes** (#116), les **compléments du verbe**
(#757, CM1) et **les phrases**
(ponctuation, types, #204 ; interrogatives et exclamatives au CM1, #759),
**conjugaison** ajoute au CM1 les marques du verbe et les radicaux qui changent (#759),
**vocabulaire** accueille
l'ordre alphabétique (#108), le **sens propre / figuré** (#112), les
**familles de mots / préfixes / suffixes** (#113) et les **champs lexicaux**
(#114), **orthographe** réunit les dictées de mots, les
**accords** (pluriel/féminin, #109), les **homophones grammaticaux**
(a/à, et/est…, #110) et les **règles** (m devant m/b/p, #111 ; la lettre g, #799). Génération aléatoire
d'exercices, correction instantanée, chronomètre, et une couche de gamification
(records, médailles, trophées, objectifs, XP) avec gestion de profils. 100 %
**côté client** (aucun serveur) ; la progression est stockée en `localStorage`.

Le contenu est organisé en hiérarchie **Matière → Catégorie → Leçon**
(`src/core/catalog.ts`). Une leçon peut porter une **`rubrique`** facultative
(sous-section affichée groupée dans l'écran de catégorie — #109 : conjugaison par
temps, orthographe « Les accords » / « Les dictées »). Chaque leçon porte un
**`ExerciseType`** (`src/core/exercise.ts`) qui encapsule la **génération** et la
**vérification** d'un exercice — c'est ce qui rend le moteur agnostique de la matière. Le
**niveau scolaire** est un réglage de contenu **par matière** (CE2 et CM1, le CM1
n'ouvrant qu'une partie des leçons) — voir [Niveaux scolaires](architecture/niveaux-scolaires.md). Le document
de conception initial est `docs/design-multi-subject.md`.

## Sommaire

### Code & structure

- [Structure des sources (`src/`)](architecture/structure-du-code.md) —
  arborescence, `main.ts`, état de module partagé.
- [Contenu & leçons (`src/data/`)](architecture/contenu-et-lecons.md) — toutes les
  leçons, par **Matière → Catégorie** (français : grammaire / conjugaison /
  orthographe / vocabulaire ; maths : numération / calcul / calcul mental / algèbre /
  grandeurs & mesures / géométrie / problèmes / organisation et gestion de données).
- [Logique pure (`src/core/`)](architecture/core.md) — modules `core/` regroupés par
  thème : fondations (dont **`figures/`**, moteur de figures SVG découpé par
  famille), catalogue, progression, révision, gamification, encadrant.
- [Rendu & interactions (`src/ui/`)](architecture/ui.md) — modules `ui/`, runners
  d'exercice, thèmes d'affichage, **Accessibilité (#42)**.
- [Rendu & échappement HTML (#614)](architecture/rendu-et-echappement.md) — le
  gabarit `html`, le type `SafeHtml`, l'échappement **par position d'insertion**, la
  règle ESLint sur `.innerHTML` / `.outerHTML` / `insertAdjacentHTML`, la CSP, et la
  limite assumée du moteur de figures SVG.
- [Liens partagés (#734)](architecture/liens-partages.md) — `src/core/partage/` :
  séance figée dans un lien (format binaire versionné, schémas bidirectionnels,
  recettes de fragments), un lien étant traité comme une donnée hostile ; côté
  enfant, le passage d'un envoi (`#envoi/<code>`), en fiche ou dans un runner « une question
  à la fois » (`ui/runner-partage.ts`) ou, pour une dictée, un mot à la fois
  (`ui/dictee-partage.ts`, qui exige une voix française) ; côté encadrant, l'onglet Envois
  (composer une leçon, un bilan ou une dictée, « Vos envois ») et la lecture d'un résultat (`#resultat/<code>`) avec son
  import dans le suivi d'un profil.

### Fonctionnement

- [Modes & navigation](architecture/modes-et-navigation.md) — routage par hash,
  **onboarding du 1er lancement** (classe → mot parents → guide, #225/#330), modes
  d'exercice, choix de mode (#69), reprise (#63), **programme du jour** composé par
  l'encadrant (#440), **Pipeline multi-matières**.
- [Données & profils](architecture/donnees-et-profils.md) — clés `localStorage`,
  cycle de vie des profils.
- [Gamification](architecture/gamification.md) — médailles, trophées, objectifs de
  régularité, XP & niveaux, déblocages.
- [Espace encadrant (#234)](architecture/espace-encadrant.md) — **organisée en
  onglets** (#459), consultation sans bascule, récap d'accompagnement,
  **composition du programme du jour** (#440), **assignation d'une leçon d'une autre
  classe** (#556), verrou PIN optionnel.
- [Niveaux scolaires (#225)](architecture/niveaux-scolaires.md) — classe par
  matière, namespacing de progression `@niveau`, leçons d'une autre classe (#772).

### Périmètre pédagogique

Ce que Ludaskia ne fait pas, par classe, dans `docs/perimetre/` (un fichier par classe) :
notions hors format par nature, écartées pour le moment, ou faisables mais faux-amis.

- [Périmètre CM1 (#260)](perimetre/cm1.md).

### Conventions & outillage

- [Conventions rédactionnelles](architecture/conventions-redaction.md) — voix
  « tu / je » (#278), titres sémantiques & hiérarchie (#277).
- [Stack & outillage](architecture/outillage.md) — TypeScript / Vite / SCSS,
  commandes, intégration continue.
- [Tests](architecture/tests.md) — Vitest (logique pure), smoke Playwright (e2e).
- [Build & déploiement](architecture/build-et-deploiement.md) — GitHub Pages,
  service worker hors-ligne (#306), auto-actualisation, découvrabilité par les
  moteurs de recherche (#631).
- [Piste d'évolution](architecture/pistes-d-evolution.md) — chantiers à explorer.
