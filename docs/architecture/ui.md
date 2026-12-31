[← Architecture Ludaskia](../ARCHITECTURE.md)

# Rendu & interactions (`src/ui/`)

Modules de **rendu et d'interactions DOM**. Regroupés ici par thème.

## Reprise & chrono

- **`chrono.ts`** — chronomètre croissant de la barre (sessions). `startChrono`
  accepte un temps initial + un drapeau de visibilité (reprise : on continue de
  mesurer **sans afficher** un compteur déjà avancé), `getElapsed()` expose le
  temps actif courant (capture d'une reprise).
- **`resume.ts`** — **couche UI de la reprise** (#63, étendue aux runners #498) :
  `captureResume` tente d'abord un instantané **runner** (`snapshotRunner`, cf.
  `runner-reprise.ts` ci-dessous) ; sans session de runner active, elle lit
  `#sheets` + chrono et sauvegarde une **grille**. `restoreResume` distingue les
  deux natures (`snap.kind`) : un runner se **re-rend lui-même**
  (`restaurerRunner` — instantané orphelin, runner disparu depuis → efface et
  revient à l'accueil), une grille réinjecte l'instantané **sans régénérer** les
  calculs, chrono repris masqué. `renderReprises` (section **« À continuer »** :
  barre de progression visuelle, **« Continuer »** mis en avant, **« Effacer »**
  discret + confirmation), `maybeRelaunch` (à la relance d'un exercice déjà
  commencé : modale **« Continuer / Recommencer »**), et le **contexte de
  reprise** d'une grille posé au lancement (`setResumeCtx`) / nettoyé à la fin
  (`finishResume`).
- **`runner-reprise.ts`** (#498) — **reprise des runners « une question à la
  fois »** : `declarerSessionRunner` (posé par chaque runner au démarrage, neuf
  ou repris, avec un accès paresseux à son état — questions/idx/score relus au
  moment de la photo, pas copiés) et `enregistrerRunner(nom, restaurer)` (le
  runner s'enregistre **au chargement de son module**) alimentent
  `snapshotRunner`/`restaurerRunner` consommés par `resume.ts`. `quitterSessionRunner`
  (appelé par `resetSessionUI`, **après** la capture) clôt la session en cours
  sans effacer l'instantané — sans ça, l'état de module du runner quitté
  survivait à la sortie d'écran et `captureResume` rephotographiait
  indéfiniment une session morte, empêchant l'exercice suivant d'être
  sauvegardé. `finirSessionRunner` (fin d'essai) clôt **et** efface l'instantané
  stocké : plus rien à continuer. **Module FEUILLE, à dessein** (n'importe
  uniquement du `core/` et `./cat-visuals`) : les dix runners s'y enregistrent au
  chargement de leur propre module, donc ce registre doit être prêt avant eux
  quel que soit le point d'entrée. L'avoir hébergé dans un module participant au
  cycle d'imports de l'UI (navigation ↔ runners ↔ resume) produisait un
  `ReferenceError` au démarrage (registre pas encore initialisé, écran blanc) —
  un test verrouille l'invariant (« il s'importe seul, sans qu'aucun autre
  module UI ait été chargé avant »).

## Hors-ligne, mise à jour & rappel de sauvegarde (#306)

- **`app-calme.ts`** — **observateur PARTAGÉ** de « l'application est-elle
  calme ? », la même question que doivent se poser trois mécanismes bien
  distincts : la mise à jour (`mise-a-jour.ts`, qui recharge la page), le
  réchauffement du cache hors-ligne (`pwa.ts`, qui télécharge en fond) et le
  rappel de sauvegarde (`rappel-sauvegarde.ts`, qui affiche un encart).
  `ecranCalme()` (un conteneur « menu » est affiché — pas un exercice),
  `occupe()` (sprint/révision en cours), `inactifDepuisMs()`/`visibleDepuisMs()`
  s'assemblent en `etatCalme(enAttente?, dejaFait?)`, l'état que
  `canReloadNow` (`core/version.ts`, cf. [Build & déploiement](build-et-deploiement.md))
  attend — chaque appelant y applique SES propres seuils. `initAppCalme()`
  (appelé depuis `main.ts`, **avant** ses trois consommateurs) pose les
  écouteurs d'interaction/visibilité ; `onRetourSurOnglet(fn)` abonne un
  callback au retour sur l'onglet (le moment où l'enfant revient jouer).
- **`annonce.ts`** — module feuille, sans import : **`DELAI_ANNONCE`** (350 ms), constante
  unique du délai avant d'écrire dans une région live (créée vide puis remplie, ou résumé
  recalculé à chaque frappe). Utilisée par l'espace encadrant (`encadrant-*`), les sélecteurs
  de leçons et de dictées, `recherche-lecon.ts` et l'annonce du verdict de `session.ts`.
  **Checklist a11y** (#798) : une annonce déclenchée par un **blur** (note « absent du
  dictionnaire » de `ortho-liste.ts`) arrive pendant que le lecteur d'écran lit le champ
  suivant. Vérifier sur NVDA et VoiceOver iOS avant de valider ; ne jamais passer en
  `assertive`. Si VoiceOver la perd, allonger le délai pour ce seul cas plutôt que déplacer
  le focus.
  **`joindreAnnonces`** (#794) : `#orthoStatut` du formulaire de liste reçoit des annonces de
  quatre ORIGINES (« comme dans » d'une frappe, dictionnaire au blur, bilan d'un collage,
  formes ✍️). Dans le même délai, une annonce de même origine remplace la précédente (seul le
  mot fini est dit), des origines différentes sont lues ensemble, dans l'ordre d'arrivée. Sans
  cela, taper un mot puis ouvrir ✍️ aussitôt faisait perdre le « comme dans ».
  **Rejets écrits (relecture accessibilité #794)** : la ligne « plusieurs mots s'écrivent… »
  du panneau ✍️ n'est **pas** reliée aux champs par `aria-describedby` (la phrase serait lue
  quatre fois, et il faudrait la délier à chaque masquage) ; elle est annoncée une fois et
  reste lisible dans le panneau. Les champs remplis par l'appli ne portent **pas** de marque
  propre (aucune exigence WCAG, et une couleur seule serait proscrite) : la ligne
  « n formes ajoutées… : vérifie-les. » en tête du panneau en tient lieu.
- **`pwa.ts`** — enregistrement du service worker (`src/sw.ts`, via
  `virtual:pwa-register`/`workbox-window`) et **réchauffement de fond** du
  cache hors-ligne. `initPwa()` enregistre le worker, relance
  `registration.update()` périodiquement et au retour sur l'onglet (pour qu'un
  onglet resté ouvert longtemps découvre un nouveau déploiement), et programme
  `tourDeRechauffement()` (toutes les 20 s, par tranches de 3 fichiers) tant
  que la couverture n'est pas complète — sous réserve d'un **engagement réel**
  (`core/engagement.ts`), d'une application **calme** (seuils
  `SEUILS_RECHAUFFE`, plus exigeants que ceux de la mise à jour : télécharger
  occupe le réseau, pas juste recharger) et hors `saveData`. `onNeedRefresh`
  (événement `waiting` de `workbox-window` : une nouvelle version est
  installée et attend) relaie à `ui/mise-a-jour.ts:signalerVersionEnAttente` —
  cf. [Build & déploiement](build-et-deploiement.md) pour le mécanisme complet
  de bascule. Demande aussi, best-effort, la persistance du stockage
  (`navigator.storage.persist`, sans effet sur Safari/iOS).
- **`rappel-sauvegarde.ts`** — l'encart **« Pour les parents »** de l'accueil
  (installer sur l'écran d'accueil / exporter une sauvegarde), en **premier
  enfant** de `#home` (prolongement de la barre d'outils, jamais dans la grille
  de cartes), réglé sur le registre visuel de l'espace encadrant — jamais les
  couleurs/icônes d'alerte des exercices, jamais la mascotte, aucun décompte de
  jours visible (ce que ces trois choix pourraient laisser lire par-dessus
  l'épaule d'un enfant est explicitement écarté, cf. commentaire d'en-tête du
  module). `initInstallationPWA()` capte `beforeinstallprompt` (Chromium) pour
  proposer une installation en un geste ; ailleurs (iOS notamment), le bouton
  renvoie vers `guide.html#installer`. `rafraichirRappelSauvegarde()` (appelée
  à chaque arrivée sur l'accueil, **seul** écran où l'encart a le droit
  d'apparaître — ce qui garantit à lui seul le « jamais pendant un exercice »)
  applique la cadence de `core/rappel-sauvegarde.ts` et rend les trois actions
  (`masquer`/`exporter`/`installer`). La fermeture ferme pour le reste de la
  **session** (`sessionStorage`, clé `ludaskia_rappel_ferme`) sans condition, et
  fait monter d'un cran le report **durable** (`localStorage`) — sauf si un
  export a eu lieu entre-temps dans un autre onglet, auquel cas fermer ne
  défait pas la remise à zéro que l'export vient d'obtenir.

## Espace encadrant (rendu)

Découpé par responsabilité (#234, découpage #354 puis #520/#534) en un
**orchestrateur** + dix modules de section, en graphe **étoile** autour du module feuille
`encadrant-commun`, que chaque section importe (+ le core). Deux exceptions, et seulement
deux : `encadrant-profils` dépend d'`encadrant-pin` (referme son sous-panneau au changement
de profil consulté), et `encadrant-progression` — qui fait office de **sous-orchestrateur de
l'onglet Suivi** — importe les sections dont il compose le bloc et à qui il aiguille les
événements (`encadrant-notions`, `encadrant-travail`, `encadrant-erreurs`,
`encadrant-banque`). Aucune de ces quatre n'importe en retour : la dépendance reste à sens
unique. La logique de données (`core/encadrant-stats.ts`,
`core/encadrant-lock.ts`, `core/seance.ts`) est inchangée. Voix « vous », accent
neutre (`encadrant.scss`).

L'orchestrateur compose désormais l'espace en **5 onglets** (#459, **Envois** ajouté par
#734 ; cf. [Espace
encadrant](espace-encadrant.md) pour la répartition détaillée des blocs) plutôt
qu'en une page qui empile toutes les sections : `renderEspace` rend un en-tête
de contexte (profil consulté) + une barre d'onglets + le panneau de l'onglet
actif, en piochant dans les fonctions de rendu exportées par les modules
ci-dessous.

- **`encadrant.ts`** — **orchestrateur** : point d'entrée `enterEncadrant`,
  câblage des listeners délégués posés une fois sur `#encadrantContent` (dispatch
  en chaîne vers les modules de section), `rerender` (aiguille porte / récupération
  / espace via `pinView()` du module pin), `renderEspace` (en-tête de contexte +
  barre d'onglets + panneau de l'onglet actif, #459) et `tabPanelHTML` (répartit
  les fragments des modules ci-dessous par onglet).
- **`encadrant-envois.ts`** (#734) — onglet **Envois** : composer un exercice figé (une
  leçon dans un mode, un bilan de catégorie ou un favori du profil consulté), niveau
  explicite, libellé validé à la frappe sans re-rendu, lien + copie + partage natif, liste
  « Vos envois ». Exporte `envoisHTML` et ses trois gestionnaires (`envoisClick/Change/Input`)
  que l'orchestrateur aiguille. Logique dans `core/partage/composition.ts` et
  `envois-crees.ts` ; détail dans [Liens partagés](liens-partages.md).
- **`encadrant-envois-dictee.ts`** (#734) — la source « Une dictée » de l'onglet Envois,
  extraite d'`encadrant-envois.ts` : dictée prédéfinie (avec son niveau) ou liste du profil
  consulté (sans niveau), composition, et messages des mots écartés / verbes non conjugués
  (`#envoiEcartes`, `#envoiNonConjugues`).
- **`dictee-partage.ts`** et **`partage-voix.ts`** (#734) — la dictée reçue par lien, un
  mot à la fois (`jouerPartageDictee`, sur l'enchaînement de `runner-partage.ts` :
  `JeuSeance` / `SeanceEnchainee`), et la voix qu'elle exige : sans voix française
  l'accueil le dit et la séance ne démarre pas, l'écran se refait quand la voix arrive ou
  part (`#partageVoixStatut`), une voix perdue en séance l'arrête (`#partageSilence`).
- **`partage-resultat.ts`** (#734) — vue `#resultat/<code>` (lecture d'un résultat, import
  derrière le code d'accès de l'espace). Troisième surface adulte, voix « vous ».
- **`lien-partage.ts`** (#734) — ce que **les deux côtés** d'un lien partagé se partagent :
  `urlDuLien`, `copierTexte`, `annoncer` (région `aria-live`) et `causeRefus` (la phrase
  d'un `RaisonRefus`, selon qu'on attendait un envoi ou un résultat). Importé par
  `partage-seance.ts`, `encadrant-envois.ts` et `partage-resultat.ts`.
- **`encadrant-commun.ts`** — module **feuille** (n'importe aucun autre module
  `encadrant-*`) : état de vue partagé (conteneur DOM, profil **consulté**,
  **onglet actif** `EncTab`/`ENC_TABS`, #459) + registre des callbacks
  `rerender`/`renderEspace` (casse le cycle orchestrateur ↔ sections) +
  `telechargerBlob` (export, clé de récupération). Porte aussi le **wording partagé de
  l'échelle d'acquisition** (`MOT_NIVEAU`, `ORDRE_NIVEAUX`/`ORDRE_NIVEAUX_ORTHO`) : depuis
  #496, des sections distinctes (`encadrant-notions.ts`, `encadrant-progression.ts` et
  `encadrant-banque.ts`) affichent la même échelle, d'où son déplacement ici plutôt que dans
  l'une d'elles. Même raison pour **`boutonsImpression(lessonId, label)`** (#534) — les deux
  boutons « Fiche » / « Corrigé » d'une leçon, dont le nom accessible porte la leçon —
  affiché par les lignes de `encadrant-notions.ts` **et** par celles d'`aRevoirHTML`
  (`encadrant-progression.ts`) ; le HANDLER de `imprimer`, lui, reste dans
  `encadrant-progression.ts`, qui compose les deux blocs et a `printScope` sous la main.
  **`badgeClasseOrigine(niveau, infobulle?)`** (#556, révisé #571) — badge « classe
  d'origine » dont l'infobulle est **optionnelle** : fournie, le badge passe en
  `role="img"` + `aria-label` (préfixe, classe ET phrase), `title` conservé pour la souris ;
  absente, il reste **nu** (préfixe `sr-only` seul) pour les sites qui rendent déjà la
  phrase en clair à côté (cf. `encadrant-seance.ts` ci-dessous) — l'annoncer deux fois
  serait redondant.
- **`encadrant-pin.ts`** — **verrou par code** : porte PIN + pavé numérique,
  écran de récupération, bloc « Code d'accès » des réglages ; possède l'état du
  verrou et la vue courante (`pinView()`, lue par l'orchestrateur).
- **`encadrant-progression.ts`** — **récap** par profil (onglet **Suivi**) :
  chiffres-clés, graphe d'activité 7 jours (#319, bascule Total / Par type —
  composant segment partagé, cf. `segment.ts` plus bas), le bloc **« Travaillé
  récemment »** (#520 — module dédié `encadrant-travail.ts` ci-dessous), le bloc **« Notions
  par catégorie »** (#534 — module dédié `encadrant-notions.ts` ci-dessous),
  **historique des erreurs récentes** (#391, filtrable par
  période #476, cf.
  `encadrant-erreurs.ts` ci-dessous), et le bloc **« Dictées »** (#424 — listes de
  dictée d'orthographe, échelle à 3 niveaux) qui porte depuis #496 une **bascule
  « Listes » / « Mots »** : le volet Listes reste ici (`listesOrthoProfil`), le volet
  Mots (la banque du profil, recherche + suppression) est délégué au module dédié
  `encadrant-banque.ts` ci-dessous ; handlers `activite-mode`/`epingler`/`imprimer`/
  `dictees-vue`, plus `erreurs-periode` (délégué à `erreursClick`, exporté par
  `encadrant-erreurs.ts`), `travail-periode` (délégué à `travailClick`, exporté par
  `encadrant-travail.ts`), `deplier-matiere` (délégué à `notionsClick`, exporté par
  `encadrant-notions.ts`) et les actions `banque-*` (délégué à `banqueClick`/`banqueInput`,
  exportées par `encadrant-banque.ts` — même raison : c'est cette section qui compose leur
  bloc). **`epingler` et `imprimer` restent ici** et ne suivent pas leur section : leur
  markup apparaît à la fois sur les lignes de « Notions par catégorie » et sur celles de
  « À revoir ensemble », or un second handler pour la même action renverrait le focus au
  premier des deux boutons de la page (#534). L'événement natif `toggle` des `<details>`
  passe par `progressionToggle`, qui aiguille sur `notionsToggle`. Depuis #545, chaque
  ligne de liste porte en plus une **frise de composition**
  (`compositionHTML` — barre segmentée + dénombrement du jour ; `friseCompositionHTML` — repli
  des 12 dernières semaines, récit en texte visible) qui **remplace** l'affichage de la frise
  d'états sur ces lignes (`friseNotionHTML` reste réservée aux leçons du catalogue ci-dessus) —
  cf. [Espace encadrant](espace-encadrant.md) pour ce que cette frise mesure et les décisions de
  rendu.
  Expose aussi `aRevoirHTML` (file « à revoir ensemble », épinglées + suggestions
  + **retirées automatiquement** #465, ré-épinglables d'un clic) et
  `dicteesProposeesHTML` (dictées prédéfinies épinglables à l'avance), toutes
  deux rendues par l'orchestrateur dans l'onglet **Programme** (#459) plutôt
  qu'ici. Depuis #518, les épinglées portent le même badge d'état d'acquisition
  (`ligneRevoir`, option `etat`) que les suggestions ; depuis #556, une cible d'une autre
  classe que celle suivie porte en plus le badge « classe d'origine » (`origine`, avant
  l'état) et, si elle vient d'une classe AU-DESSUS, un compte-rendu FACTUEL
  (`essai`) plutôt qu'un état d'acquisition — cf. [Espace encadrant](espace-encadrant.md)
  pour les trois régimes. Depuis #571, chaque ligne **retirée automatiquement** porte de
  même son propre motif (`quandRetrait`, `RetraitAuto.motif`) plutôt qu'une phrase d'en-tête
  unique annonçant une maîtrise pour toutes : « de nouveau maîtrisée » / « essai réussi » /
  rien (trace d'avant #571) — cf. [Espace encadrant](espace-encadrant.md). `aRevoirHTML`
  compose enfin le sous-bloc **« Épingler une
  leçon »** (`epinglerHTML`) : le sélecteur de leçon partagé (ci-dessus), même action que
  l'épinglage inline du récap, mais ouvrant TOUT le catalogue — y compris les classes que
  l'enfant ne suit pas. Depuis #723, `ligneRevoir` accepte une **infobulle** de badge
  surchargée et met la **classe dans le nom accessible** du bouton hors classe suivie (deux
  leçons de classes différentes peuvent porter le même libellé) ; la tuile « encore en cours
  en \<classe\> » des chiffres-clés vient de `resteClassePrecedente` (`encadrant-stats.ts`).
- **`encadrant-classe-precedente.ts`** (#723) — sous-bloc **« Encore en cours en \<classe\>
  (\<matière\>) »** de « À revoir ensemble », un par matière : leçons de la classe précédente
  commencées et pas réussies (`RecapProfil.classePrecedente`). Le rendu de ligne lui est
  **injecté** par `aRevoirHTML` (`LigneClassePrecedente`, celui des épingles) : pas de cycle
  d'import, et une ligne identique une fois épinglée ; l'action `epingler` reste aiguillée par
  `encadrant-progression.ts`. Porte sa propre infobulle de badge (celle d'une épingle y serait
  fausse). Extrait en application de la règle de taille ci-dessous (#636) : il faisait passer
  `encadrant-progression.ts` au-dessus des 1000 lignes. Cf. [Espace encadrant](espace-encadrant.md).
- **`encadrant-notions.ts`** (#534) — bloc **« Notions par catégorie »** (onglet **Suivi**),
  composé par `encadrant-progression.ts` (ci-dessus) : couverture par matière
  (`matieresHTML` + étoiles cumulées par classe, #556), **dépliage global par matière**
  (`deplierHTML`, #521) et le détail dépliable d'une catégorie — une ligne par leçon (état,
  suivi, tendance, actions, **frise d'états sur 12 semaines** #521 : un seul `role="img"`
  par ligne, puce d'état omise sur ces lignes). Possède l'état de vue du dépliage
  (`categoriesOuvertes`, **jamais persisté** — on revient replié à la prochaine ouverture
  de l'espace) et expose `notionsHTML`/`notionsClick` (action `deplier-matiere`) plus
  `notionsToggle` (événement natif `toggle`). Détail fonctionnel dans [Espace
  encadrant](espace-encadrant.md).
- **`encadrant-travail.ts`** (#520) — bloc **« Travaillé récemment »** (onglet **Suivi**),
  composé par `encadrant-progression.ts` (ci-dessus) entre le graphe d'activité et
  « Notions par catégorie » : nomme directement les leçons et dictées travaillées sur une
  fenêtre courte, là où le graphe compte des séances sans les nommer — projection pure
  dans `core/encadrant-stats.ts:travailRecent`/`travailRecentProfil` (cf. [Logique
  pure](core.md)), ici l'état de la fenêtre (sélecteur **1 / 2 / 7 jours**, défaut 7, sans
  « Tout »), le rendu groupé par matière et les handlers exportés
  `travailHTML`/`travailClick`. Détail fonctionnel dans [Espace
  encadrant](espace-encadrant.md).
- **`encadrant-banque.ts`** (#496) — volet **« Mots »** du bloc Dictées (onglet **Suivi**),
  composé par `encadrant-progression.ts` (ci-dessus) : la banque d'orthographe du profil
  consulté, mot par mot — projections pures dans `core/orthographe/banque.ts` (cf. [Logique
  pure](core.md)), ici l'état de vue (recherche, filtre « plus dans aucune liste », pagination
  par 50), le rendu et les handlers exportés `banqueClick`/`banqueInput`. Le premier geste
  **irréversible** de l'onglet Suivi : suppression d'un mot confirmée (`uiConfirm` destructif)
  par un message qui **nomme** les listes amputées, jamais un tap unique ; un mot d'une leçon
  prédéfinie n'est pas supprimable (la rejouer le recréerait), une cible de verbe l'est mais
  avec l'avertissement qu'elle reviendra tant que le verbe reste dans sa liste. Écrit sur le
  profil **consulté** par UUID (`saveOrthoFor` + `touchProfile`, cf. [Données &
  profils](donnees-et-profils.md)), jamais de bascule du profil actif. Détail fonctionnel dans
  [Espace encadrant](espace-encadrant.md).
- **`encadrant-dictee-texte.ts`** (#719) — outils posés sur chaque ligne de dictée de l'espace
  encadrant, pour le profil **consulté** (jamais de bascule du profil actif) : sur une liste du
  parent, repli **« Texte de la dictée »** (éditer, « Enregistrer le texte » ; les mots absents
  sont nommés sans rien bloquer) qui **emboîte** le repli du prompt ; sur une dictée prédéfinie
  (onglet **Suivi**, bloc Dictées, ET onglet **Programme**, bloc « Proposer une dictée à
  l'avance »), le repli **« Faire écrire le texte par un assistant IA »** seul — son texte est
  livré avec l'appli, il ne se remplace pas. Le prompt n'est calculé qu'à l'**ouverture** du repli
  (`dicteePromptToggle` : le bloc compte une quarantaine de lignes). Branché par
  `encadrant-progression.ts` (`outilsDicteeHTML`, `dicteeTexteClick`). Le libellé de la liste
  complète le nom accessible en `.sr-only`, jamais par un `aria-label` qui remplacerait le texte
  visible (WCAG 2.5.3). Le regroupement des replis est motivé dans `styles/encadrant.scss`.
- **`dictee-prompt-panneau.ts`** (#719) — contenu **partagé** du panneau « prompt » (formulaire de
  liste et espace encadrant) : champ modifiable, bouton « Copier le prompt » (`copierTexte` de
  `lien-partage.ts`, annonce du résultat), ou message renvoyant aux **Réglages** quand le profil
  n'a pas de classe. Copier n'écrit aucune clé.
- **`ortho-dictee-texte.ts`** (#719) — page **« Lire le texte de la dictée »** (route `#ortho-texte-<id>`,
  cf. [Modes & navigation](modes-et-navigation.md)) : étude **passive**, même famille que
  « Relire mes mots » (`ortho-revoir.ts`). Texte entier par paragraphes ; la bascule « Montrer
  les mots de la liste » met les mots en gras (`segmenterTexte`), jamais par la couleur seule, et
  repart neutre à chaque ouverture ; une région d'annonce dit le nombre de mots marqués. Ce n'est
  **pas** un runner `lecon-*` : ni XP, ni suivi, ni journal d'erreurs (rien à corriger, donc rien à
  capter). Le bouton qui y mène est posé par `ui/ortho-runner.ts` (écran de choix de mode), le
  champ de saisie du texte et son repli prompt par `ui/ortho-liste-dictee.ts`.
- **`ortho-liste-dictee.ts`** (#719) — outils de la dictée de texte dans le **formulaire de
  liste** (`ortho-liste.ts`, qui ne fait que les appeler) : le champ « Texte de la dictée
  (facultatif) », le repli du prompt (`brancherPromptListe`, recalculé à chaque ouverture sur
  les lignes du moment : sans classe, puis sans mot, puis le prompt) et l'alerte des mots absents
  après l'enregistrement (`signalerMotsAbsents`). Sorti de `renderOrthoListeForm`, déjà géante, à
  la relecture qualité.
- **`ortho-liste-formes.ts`** (#794) — remplissage du panneau ✍️ d'une ligne du formulaire de
  liste : `creerRemplissageFormes` cherche les formes à l'ouverture (`ouvert`), les fait suivre
  le mot (`motModifie`, appelé à la frappe et au collage) et dit à l'enregistrement s'il en reste
  d'écrites (`aDesFormesEcrites`). Logique dans `core/orthographe/formes-proposees.ts` (voir
  [core.md](core.md)). Sorti de `ortho-liste.ts` pour la même raison que le module précédent.
- **Enregistrement d'un texte depuis l'encadrant** : `saveOrthoFor` avale un refus d'écriture
  (quota), donc `encadrant-dictee-texte.ts` relit ce qui est STOCKÉ avant d'annoncer « Texte
  enregistré. » ; un écart laisse la saisie et « (aucun) » intacts et dit quoi faire. Tenu par
  `tests/encadrant-dictee-texte.test.ts`.
- **`encadrant-revision.ts`** (#423) — **récap du mode Révision espacée** par profil
  (onglet **Suivi**, #459), affiché juste après le bloc ci-dessus : projette la file de
  répétition espacée (#45, lue par `core/encadrant-stats.ts:revisionProfil`) — palier
  courant + échéance relative par entrée, badge « acquis » pour les entrées sorties de
  rotation. Bascule **« Par catégorie »** (regroupement dépliable, même chrome que
  « Notions par catégorie »), **« Par urgence »** (liste à plat, plus en retard
  d'abord, plafonnée à 20 lignes) et **« Par palier »** (#555 — étages de l'escalier
  de répétition espacée, du moins ancré au plus ancré, en-têtes de section `<h3>` NON
  repliables comptant toujours la liste complète, étages vides omis, chaque étage
  plafonné à 6 lignes) ; les deux vues à plat renvoient leur reliquat dans un repli
  dépliable. Handler `revision-mode` (composant segment partagé — variante `wrap`
  depuis cette 3e option, cf. `segment.ts` plus bas). Détail fonctionnel dans [Espace
  encadrant](espace-encadrant.md).
- **`encadrant-seance.ts`** (#440) — **compositeur** du « programme du jour » du
  profil consulté, en tête de l'onglet **Programme** (#459) : programmes (nom, étapes +
  `count`, récurrence date/hebdo — bascule `seance-rec-type`, composant segment
  partagé — avec garde-fou de conflit `recurrencesEnConflit`), estimation de durée, copie
  vers un autre profil. Une étape « dictée » se cible via une **liste à cocher**
  (`checkboxesDicteeHTML`, handler `seance-dictee-toggle`, #463, cibles filtrées au niveau
  du profil) plutôt qu'un menu mono-valeur : le pool coché (`ciblesEtape`) peut compter 0,
  1 ou plusieurs dictées ; une cible cochée devenue indisponible reste affichée à part
  (« Cible actuelle »), décochable sans être perdue en silence. **Deux refus (#657)**
  empêchent le pool coché de retomber à 0 cible atteignable : choisir « Une dictée » pour
  un profil sans aucune liste refuse l'ajout de l'étape (message dans la carte,
  `alerte` — variable de module renommée depuis qu'elle porte plus qu'un conflit de
  récurrence) ; décocher la dernière case cochée refuse le décochage (la case revient
  cochée, et le message dit comment changer de dictée plutôt que pourquoi il refuse). Le
  repère sous la liste (`hintDictees`) compte les cibles **atteignables**, pas les cases
  cochées, pour rester juste quand une cible cochée a été supprimée depuis.

  **DEUX listes, deux rôles** (#657) : ce qu'on PROPOSE au cochage est filtré au niveau
  suivi (`groupesDictee`), ce sur quoi on JUGE ne l'est pas (`idsDicteesLancables`, même
  règle que le lanceur enfant). Les confondre faisait mentir le composeur dans un cas
  réel : une dictée prédéfinie de la classe suivante, cochée pendant que le profil suivait
  cette classe, sort de la liste filtrée si le niveau de français est ensuite abaissé — le
  composeur annonçait alors « cette activité n'apparaîtra pas dans le programme » et
  l'excluait du décompte, alors que l'enfant la voit et peut la lancer. On ne suggère pas
  la classe d'à côté, mais on ne ment pas sur ce qui est déjà coché.

  **Un refus est rattaché à son contrôle** (#657) : le bandeau `.enc-warn` vit en haut de
  la carte, le contrôle refusé peut être plusieurs activités plus bas dans une liste au
  défilement capé, et le focus y revient en `preventScroll`. Le message est donc AUSSI
  porté par ce que le contrôle désigne en `aria-describedby` — le repère de l'étape pour
  la case, l'id du bandeau pour le menu d'ajout — sans quoi un adulte sans lecteur d'écran
  voit sa case se recocher sans rien qui l'explique. Règle générale de cet écran : **un
  refus se signale par un message plus la réversion de l'état, jamais par un contrôle
  `disabled`** — celui-ci sort de l'ordre de tabulation et n'explique rien (même parti
  pris que `seance-rec-date`/`seance-rec-jour`). Une étape **« une leçon
  précise » (#556)**, elle, cible TOUT le catalogue via le sélecteur de leçon partagé
  (`cibleLeconHTML`/`selecteurEtapeHTML`, cf. `ui/selecteur-lecon.ts` ci-dessus) plutôt
  qu'un menu filtré au niveau du profil : elle NAÎT sans cible (`etapeConfiguree`, cf.
  [Logique pure](core.md)) et affiche, une fois une cible retenue d'une autre classe que
  celle suivie, le badge « classe d'origine » **sans infobulle** (`badgeClasseOrigine`,
  `encadrant-commun.ts` ci-dessus) — ici le badge est seul sur sa ligne, donc la phrase qui
  l'explique est rendue **en clair juste en dessous** (`noteOrigineHTML`, #571) plutôt que
  réservée à une infobulle qu'une tablette n'ouvre pas au doigt. Une cible qui n'est plus au
  catalogue (leçon retirée d'une version à l'autre) reste
  signalée telle quelle plutôt que muette — seul motif restant de ce repli, une cible hors
  de la classe suivie étant désormais légale.

  **Choisir une dictée dans ce même sélecteur TRANSFORME l'étape (#722)** : le sélecteur
  déployé sous une étape « une leçon précise » porte aussi les dictées de mots
  (`data-kind`, cf. `ui/selecteur-lecon.ts` ci-dessus) ; cliquer sur l'une d'elles fait
  passer l'étape en « Une dictée » (`etape.kind = 'dictee'`, `refs = [id]`, l'ancien
  `ref` de leçon effacé) plutôt que de rejeter le choix — l'adulte a cherché, trouvé,
  cliqué, il n'a pas à recommencer dans le bon menu. Rien d'autre ne bouge (nombre de
  fois, place dans le programme). Le focus va à la case cochée du pool de dictées qui
  vient d'apparaître : c'est là que continue le geste (ajouter d'autres cibles au pool).
  Une région live PAR ÉTAPE (`.enc-seance-etape-statut`, `role="status"`) annonce ce
  changement de NATURE après le re-rendu (« Cette activité devient « Une dictée » :
  « nom » cochée. », `annoncerEtape`, différé comme le résumé du sélecteur, #556) : le
  focus posé sur la case ne dit rien, à la voix, de ce qui vient d'arriver à l'ÉTAPE
  elle-même (SC 4.1.3 / 3.2.2 — un changement de contexte non annoncé).

  **Filtre à la frappe du pool de dictées (#722)** — module dédié
  `encadrant-seance-dictees.ts` (groupes de dictées, état du filtre, rendu du corps de la
  liste, handler ; extrait de `encadrant-seance.ts`, qui compose seulement le fieldset) :
  un champ `seance-dictee-filtre` au-dessus de la liste à cocher (état de module
  `filtresDictees`, clé `uuid|defId|etapeId` — l'espace recrée tout son DOM à la moindre
  action, sans état le filtre tomberait à chaque case cochée) filtre les lignes par leur
  libellé (`dicteeVisible`, même normalisation `cleRecherche` que la recherche du
  sélecteur). **Convention reprise du pool #463** : « la recherche masque, la sélection
  reste » — une case COCHÉE reste toujours visible et cochable sous un filtre, jamais
  cachée (même règle que les cibles indisponibles du pool, ci-dessus). À la frappe,
  `seanceInput` **re-rend le seul corps** de la liste (`.enc-seance-dictees-corps`) avec
  la MÊME fonction que le rendu initial (`corpsDicteesHTML`) — même patron que
  `rafraichirCorps` du sélecteur : le champ, hors du corps, garde focus et curseur, les
  cases repartent de la définition stockée, et il n'y a qu'un seul algorithme de
  visibilité à maintenir (un second, qui aurait basculé `hidden` en place, a été écarté
  par la relecture qualité). Une région live DÉDIÉE au filtre
  (`.enc-seance-dictees-filtre-statut`, différée 350 ms comme le résumé du sélecteur)
  annonce combien de dictées restent affichées — **distincte** du repère `hintId` qui
  compte les cibles COCHÉES, les deux mesurant des choses différentes. Une étape
  **« à revoir » (#464)** ne se
  configure pas — sa cible est la file épinglée du profil (`epingleesProfil`) — mais
  affiche un repère (`hintARevoir`) pour que l'adulte sache si elle apparaîtra dans le
  programme (« rien n'est épinglé » / une seule → « ce sera celle-ci » / plusieurs →
  « une au hasard à chaque lancement »). Une étape **« un bilan favori » (#636)** cible un
  **pool** de favoris du profil consulté (`loadBilansFor`, cf. [Logique pure](core.md)) via
  une liste à cases (`checkboxesFavorisHTML`, handler `seance-favori-toggle`), même forme
  que le pool de dictées (une case par favori, MODE affiché en toutes lettres — « Sprint
  5 min » ou « Bilan » — plus le nombre de leçons) mais **sans le plancher « au moins un
  coché »** des dictées (#657) : le critère 18 de #636 admet le pool vidé comme un état
  légitime, que le cœur escamote proprement. Le repère (`hintFavoris`) suit le patron de
  `hintDictees` (compte les cibles atteignables, prévient quand l'activité n'apparaîtra pas)
  et dit explicitement quand le profil n'a **aucun** favori — seul cas des trois où l'adulte
  ne peut rien faire depuis cet écran. Logique + stockage dans `core/seance.ts`
  (cf. [Logique pure](core.md)) : ce module ne fait que le rendu et l'aiguillage des
  interactions, persistance immédiate à chaque action.

  **Tout le favori vit dans `ui/encadrant-favoris.ts` (#636)** — cases à cocher de l'étape
  ET section de gestion ci-dessous. Le bloc a été extrait de `encadrant-seance.ts`, qui
  passait les 1000 lignes en l'accueillant : c'est une sous-vue autonome (rendu propre,
  confirmation propre, nettoyage propre). Le module ne porte **aucun état** — le message
  d'alerte de la carte et le re-rendu restent chez `encadrant-seance.ts`, à qui
  `supprimerFavori` renvoie seulement un booléen « la suppression a eu lieu ».

  **Rejet écrit (#636)** : contrairement au pool de dictées, la liste à cocher des favoris
  n'affiche **pas** de groupe « cibles actuelles (indisponibles) » pour un favori encore
  visé par une étape mais absent du profil. L'asymétrie est voulue. Une dictée orpheline
  désigne une liste qui peut revenir, et l'adulte doit pouvoir la décocher ; un favori
  orphelin, lui, n'est atteignable que par `copierSeances` (la suppression normale nettoie
  déjà les pools, cf. ci-dessous), et afficher le fantôme d'un favori qui n'existe pas pour
  CET enfant donnerait à décocher une case que rien ne peut réactiver. Le cœur escamote
  l'étape proprement (#636, critère 18) ; ne pas « rétablir la parité » sans raison nouvelle.

  **Gestion des bilans favoris du profil (#636)** — `gestionFavorisHTML`, sous les
  programmes de la même carte : liste les favoris du profil consulté (`loadBilansFor`) et
  câble leur suppression (`seance-favori-del` → `supprimerFavori`). La confirmation
  (`uiConfirm`, destructive) NOMME le favori et, si un ou plusieurs programmes le visent
  (`programmesVisant`), le DIT avant d'agir — seule information que l'adulte n'a pas sous
  les yeux au moment de cliquer. `retirerFavoriDesEtapes(uuid, favoriId)` nettoie ensuite
  les pools qui le visaient chez ce profil, pour qu'une étape ne garde jamais une cible
  fantôme (invisible côté enfant, mais toujours cochée côté adulte). La **suppression** vit
  désormais ICI et plus sur l'écran de l'enfant (`ui/bilan.ts:renderFavoris`, ci-dessous) : dès
  qu'une étape de programme peut viser un favori, laisser la corbeille à l'enfant reviendrait
  à lui laisser effacer une consigne de l'adulte sans que personne ne le sache. La
  **création**, elle, reste côté enfant (asymétrie assumée au cadrage).

  **Modification d'un favori (#778)** — chaque ligne porte un bouton « Modifier » (crayon,
  `seance-favori-edit`, nom accessible « Modifier le bilan favori X ») avant « Supprimer ».
  Il appelle `ouvrirEditionFavori(uuid, id)` de **`ui/bilan-edition.ts`**, qui capture
  l'uuid du propriétaire et l'id **en mémoire** (jamais dans l'URL) puis mène à `#bilan-edit`
  (cf. [Modes & navigation](modes-et-navigation.md)). `navigation.ts:showBilanEditView` rend
  alors `renderBilanConfigScreen(el, { edition })` — le composeur de l'enfant en **mode
  édition** (`EditionComposeur`), pré-rempli (nom, mode Tranquille/Sprint, leçons cochées et
  volets dépliés, questions par leçon), avec Enregistrer / Annuler / Imprimer et sans
  lancement. Le composeur ne fait que pré-remplir et valider (mêmes refus qu'à la création) ;
  `bilan-edition.ts` écrit. Invariants :
  - l'écriture va chez le **propriétaire capturé** (`modifierBilanFor`), même si le profil actif
    ou consulté change entre-temps ; le formulaire déjà saisi est **conservé** quand le routeur
    re-rend sur un changement de profil (`AffichageEdition = 'conserve'`) ;
  - si le CONTENU change (`contenuFavoriChange`) alors que l'enfant a une partie en cours de ce
    favori (`hasResumeFor(…, bilanFavoriKey(id))`), `uiConfirm` prévient (titre à l'état :
    « [prénom] a une partie en cours de « X » ») puis la reprise est abandonnée, **après** une
    écriture réussie ; un simple renommage la garde ;
  - retour par `location.replace` sur l'onglet d'origine, profil propriétaire consulté
    (`consulterALaProchaineEntree`) : l'éditeur ne reste pas dans l'historique. Le focus revient
    au crayon du favori édité (ou au titre de la section s'il a disparu) et l'enregistrement est
    annoncé dans une région `status` (`.enc-favoris-statut`) ; « Annuler » n'annonce rien.
    Le dépôt se fait par `preparerRetourEdition`, la consommation par `appliquerRetourEdition`
    (`encadrant-favoris.ts`), même modèle que `consulterALaProchaineEntree` ;
  - un favori supprimé entre-temps, ou une écriture que le stockage a refusée (quota :
    « Le bilan n'a pas pu être enregistré : la mémoire de l'appareil est peut-être pleine. ») →
    message d'erreur dans l'éditeur, qui reste ouvert ; rien n'est écrit et la reprise de
    l'enfant n'est pas supprimée ;
  - **focus à l'arrivée** : c'est `bilan-edition.ts` qui pose le focus sur le titre
    `.bc-edit-title`, au frame suivant et sur un rendu NEUF seulement (un formulaire conservé
    garde le focus où l'adulte l'avait laissé) ; `showBilanEditView` ne le fait plus ;
  - `app-calme.ts:ecranCalme()` tient l'éditeur pour **non calme** (saisie d'adulte non
    enregistrée, qu'un rechargement de mise à jour perdrait).

  **Repère « pas en sprint » (#778)** — dans le composeur, en mode Sprint, toute leçon non
  éligible (`estEligibleSprintHorsNiveau`) porte le repère textuel `.bc-hors-sprint`
  (affiché par la feuille de style en mode Sprint seulement), et un sprint sans aucune leçon
  jouable (`sprintJouable`) est refusé par `lireSelection`, à la création comme à l'édition.

  **Rejets écrits (#778, 22/10/2026)** :
  - le repère « pas en sprint » **n'est pas retesté au zoom texte 200 %** : écarté par le
    mainteneur, enjeu jugé mineur (ne pas le re-remonter) ;
  - le nom accessible d'une leçon (libellé + repère) repose sur l'insertion d'une espace entre
    les enfants d'un `label` en `display:flex` (Chrome, Firefox, WebKit). **Non mesuré sur
    TalkBack** : à vérifier si un retour d'usage l'y signale.

  **Rejet écrit (#778, 23/10/2026)** : la mémoire du retour d'édition (`preparerRetourEdition`)
  n'est consommée que par `renderEspace`, et resterait en attente si le verrou PIN s'affichait
  au retour. **Remontée écartée** : le verrou reste levé pour toute la session de la page
  (`encadrant-pin.ts`, `deverrouille` n'est jamais remis à `false`), et un rechargement efface
  la mémoire du retour en même temps que le déverrouillage.
- **`encadrant-reglages.ts`** — **réglages** sur le profil consulté (onglet
  **Réglages**, #459) : classe de référence + niveau par matière, longueur d'une
  séance de Révision (#439, menu à paliers fixes `REVISION_PLAFOND_CHOIX`),
  aménagements « dys »/attention, **« Leçons déjà vues en classe »** (#478 — cf.
  [Espace encadrant](espace-encadrant.md) et `core/vu-ailleurs.ts`) ; injecte le
  bloc PIN rendu par `encadrant-pin`. Expose `reglagesApresRendu` (hook post-rendu
  appelé par l'orchestrateur après avoir posé le HTML de l'onglet — pose l'état
  « indéterminé » des cases de catégorie, impossible en HTML seul) et
  `reglagesClick` (dépliage d'une catégorie, déclaration groupée) en plus de
  `reglagesChange`.
- **`encadrant-exclusions.ts`** (#821) — **leçons non proposées** : le bloc de l'onglet
  Réglages (liste et sélecteur de leçon partagé), le bouton « Ne plus proposer » composé par
  `encadrant-revision.ts`, et le message de retour avec « Annuler » (état de module, oublié au
  changement d'onglet ou de profil consulté). Le re-rendu conserve les replis `data-pli`
  ouverts et, dans le sélecteur, la position de lecture. Cf. [Espace
  encadrant](espace-encadrant.md).
- **`encadrant-profils.ts`** — sélecteur de profils en **consultation** (≠ bascule)
  + **gestion** réservée à l'adulte (renommer/avatar/réinitialiser/supprimer/créer),
  plus export/import de tous les profils (onglet **Profils**, #459).
- **`a-revoir-card.ts`** (#234) — carte d'accueil `#aRevoir` (modèle « leçon du jour »)
  affichant les leçons épinglées « à revoir » par l'encadrant, masquée si vide. Chaque
  rendu déclenche aussi le **désépinglage automatique** (#465,
  `purgeRevoirSolides`, cf. [Logique pure](core.md)) : les entrées redevenues solides
  sont retirées de la file **persistée**, pas seulement filtrées à l'affichage.
  **Cède le pas à « Ta prochaine leçon » (#516)** : `renderARevoir` évite la tête de
  file quand elle est aussi la leçon du jour, tant qu'une autre entrée épinglée reste
  disponible (`core/accueil-propositions.ts:choisirARevoir`), et **renvoie l'id de la
  leçon retenue** (`null` si carte masquée ou entrée de dictée) pour que l'appelant
  (`render.ts`) le transmette à l'autre carte. Le défilement (« Voir une autre leçon »)
  n'est volontairement **pas** dédupliqué : la file épinglée est courte et entièrement
  voulue par l'encadrant, en faire le tour doit tout montrer.

**Composant segment partagé** — `segment.ts` (hors des sections ci-dessus, consommé par
cinq d'entre elles, plus l'écran de catégorie côté enfant depuis #772) : `segmentHTML(config)` rend un groupe de boutons **choix exclusif**
conforme au patron APG **« Radio Group »** (`role="radiogroup"` + `role="radio"`/
`aria-checked`, **tabindex mobile** — seule l'option cochée est dans l'ordre de
tabulation), en remplacement de l'ancien rendu à la main en `role="group"` +
`aria-pressed` (des bascules indépendantes, contrat inadapté à un choix exclusif).
`segmentKeydown(e)`, câblé une fois dans le `onKeydown` délégué de `encadrant.ts`, déplace
le focus aux flèches/Home/End ; la sélection **suit le focus** (le handler de la section
clique l'option visée, gère l'état et le re-rendu). Consommé par `activite-mode` et
`dictees-vue` (`encadrant-progression.ts`, ce dernier depuis #496), `revision-mode`
(`encadrant-revision.ts`), `seance-rec-type` (`encadrant-seance.ts`), `erreurs-periode`
(`encadrant-erreurs.ts`), `travail-periode` (`encadrant-travail.ts`, #520) et `sel-niveau`
(#556, ci-dessous, composé DANS les deux sections qui montent le sélecteur de leçon) —
**et, côté enfant depuis #772, `choisir-classe`** (sélecteur « Leçons de : » de l'écran de
catégorie, `catalog-nav.ts`, `wrap` au-delà de 3 options) — les
`data-act`/`data-mode`/`data-type`/`data-periode`/`data-vue`/`data-jours`/`data-niveau` de
chaque site restent inchangés (sélecteurs e2e stables).

**Composant sélecteur de leçon partagé** — `selecteur-lecon.ts` (#556, hors des sections
ci-dessus, consommé par DEUX d'entre elles) : `selecteurLeconHTML(opts)` rend l'arbre
`matière → catégorie` du catalogue (`core/catalogue-arbre.ts`, cf. [Logique
pure](core.md)) en `<details>` natifs repliés — même chrome que « Notions par catégorie »
(`.enc-cat-d`/`.enc-cat-sum`), aucun pattern ARIA maison à inventer — précédé d'une barre
de jetons de niveau (`segmentHTML`, ci-dessus) et d'un champ de recherche. Remplace le
`<select>` filtré au niveau du profil qui rendait une leçon d'une autre classe littéralement
inatteignable : ici le niveau est un jeton de FILTRE, l'arbre couvrant tout le catalogue.
Contrat **`ActionLigne`** (`{act, extra?, etat}`) : le consommateur définit ce que fait le
bouton en bout de ligne et son libellé/état pressé (« Choisir » pour la cible d'une étape de
programme, « Épingler »/« Retirer » pour « à revoir ») — le sélecteur ignore ce qu'on fait de
la leçon choisie. État de vue (jeton actif, recherche, plis) en **état de module par
instance** (`Map` clée par `id`), et non dans le DOM : l'espace encadrant recrée tout son DOM
à la moindre action, l'état y serait sinon remis à plat à chaque clic (même parti pris que
`categoriesOuvertes`). La recherche filtre À LA FRAPPE en ne remplaçant QUE le corps de
l'arbre (`rafraichirCorps`, région live `role="status"` mutée avec un délai, même motif que
la banque de mots #496/#527) et déplie d'office ce qui reste. `enregistrerSelecteur(id, f)`
déclare, à CHAQUE rendu du consommateur, comment re-rendre le corps du sélecteur (l'action
de ligne capture un état qui change d'un rendu à l'autre — étape visée, file épinglée) ;
`oublierSelecteur(id)` oublie l'état à la fermeture, et un changement de profil consulté
remet TOUS les sélecteurs à plat (`onChangementProfilConsulte`).

**Résultats de recherche plafonnés (#571)** : sous recherche seulement, le corps est
borné à `PAS_AFFICHAGE` (30) leçons (`core/catalogue-arbre.ts:tronquerArbre`, cf. [Logique
pure](core.md)) — une recherche déplie tout ce qu'elle retient, et un mot courant
alignerait sinon des dizaines de boutons à traverser avant la suite de l'écran (SC 2.4.1,
même motif que le plafond de la banque de mots). Un bouton « Afficher les N leçons
suivantes » (`data-act="sel-plus"`, `.enc-sel-plus`) lève la borne d'un pas, focus rendu au
bouton suivant qui apparaît (ou, à défaut, au dernier bouton de l'arbre, ou au champ de
recherche) ; la troncature est **annoncée** dans le résumé (région live déjà en place) et
remise à zéro à chaque frappe et à chaque changement de jeton de niveau. Hors recherche,
pas de borne : les groupes restent repliés, rien n'est focalisable à traverser.

Deux consommateurs :
la cible d'une étape « une leçon précise » du programme (`encadrant-seance.ts`) et
l'épinglage « à revoir » (`encadrant-progression.ts`, bloc « Épingler une leçon », cf.
[Espace encadrant](espace-encadrant.md) pour le détail fonctionnel des deux).

**Dictées de mots dans l'arbre (#722)** : `vueCourante` fournit toujours
`opts.dictees` (`dicteesDe(consulte)`, prédéfinies + listes du parent du profil
CONSULTÉ, via `listOrthoLecons`/`loadOrthoFor` — jamais filtrées ici, c'est
`core/catalogue-arbre.ts` qui applique le jeton actif) : le groupe « Dictées de mots »
apparaît donc dans les DEUX consommateurs sans code spécifique de leur côté. Chaque
`<li>` et son bouton portent `data-kind` (`lecon` ou `dictee`, en plus de
`data-lesson`) : c'est ce que le consommateur lit pour aiguiller son geste (épingler
sous `ortho:` + id, transformer une étape en « dictée ») — le sélecteur, lui, l'ignore.
**Rejet écrit (a11y)** : le groupe « Dictées de mots » partage l'ARIA de
`categorieHTML` avec les catégories de leçons (même `<details>`, même
`.enc-cat-sum`) — assumé, sans rôle ni `aria-label` dédié : le libellé visible du
groupe suffit à distinguer sa nature, une leçon et une dictée de mots n'étant de
toute façon jamais confondues une fois lues.

**Compte distingué par nature (#722)** : l'arbre mélangeant désormais leçons et
dictées, `compteLabel(n, nature)` (`nature: 'lecon' | 'dictee' | 'mixte'`) rend
« N leçons », « N dictées » ou « N leçons et dictées » selon ce que couvre le
groupe, la catégorie ou la matière comptée (`natureCategorie`/`natureDe`) — un badge
« 12 leçons » sur le groupe « Dictées de mots » lui-même, ou sur une matière mêlant
les deux, tromperait qui l'entend sans voir l'arbre. Le résumé vide côté « aucun
résultat » suit la même règle (« Aucune leçon ni dictée … »).

**Journal des erreurs (#391)** — deux modules distincts, hors des modules de section
ci-dessus, plus `core/erreur-representation.ts` (logique pure, cf. [Logique
pure](core.md)) pour les formats composites :
- **`erreur-capture.ts`** — point d'entrée UNIQUE `capterErreur`, appelé par **tous les
  runners** à la correction d'une réponse fausse (fait respecter par deux gates — un
  **statique** au niveau module, #580, et une **table de couverture par format**
  jouée en e2e, #581 ; cf. [Tests](tests.md)) : met en forme l'énoncé lisible
  (`questionPourJournal` — `@` → « … », marqueur « exercice avec dessin ») et le libellé
  d'un choix QCM (`libelleChoix`, vue riche #200 si elle existe), puis délègue à
  `core/erreurs-journal.ts`. Ignore une erreur sans leçon rattachée ou sans énoncé
  affichable. Option **`sansTentative`** (#467, booléen côté appelant, normalisé en
  marqueur `true` seulement s'il est vrai) : marque l'entrée « passée sans essayer » —
  « Je ne sais pas, montre-moi » ou validation à vide — avec `donnee: ''` (il n'y a pas
  de réponse à montrer côté encadrant). **Une tentative COMMENCÉE n'est pas un « pas
  d'essai »** : quand l'enfant a laissé une trace avant de demander la réponse, le journal
  retient ce qu'il avait proposé. Même règle en trois cas pour les trois formats concernés —
  rien de saisi → entrée `sansTentative` ; saisi et **faux** → **vraie** entrée d'erreur avec
  la réponse donnée ; saisi et **juste** → **aucune** entrée (on ne fabrique pas une erreur
  là où l'enfant avait bon). Elle est écrite **une seule fois**, en logique pure
  (`core/erreur-representation.ts: entreeTentativePassee`) ; les trois appelants ne
  fournissent que les faits, avec leur propre comparaison, et routent l'entrée obtenue :
  sous-questions d'un problème (`core/probleme-etapes.ts: entreesEtapesPassees`), repère déjà
  placé sur la droite graduée (`lecon-droite-graduee.ts:journaliserPasse`, faits lus par
  `tentativePosee`) et cases déjà cochées d'un QCM multi
  (`lecon-qcm-multi.ts:journaliserPasseMulti`, verdict tout-ou-rien via `selectionJuste`).
  Les helpers de ces deux runners reçoivent l'état coché / sélectionné **en paramètre** (et ne
  lisent plus une variable de module) : la même lecture sert à l'écran et au journal, et ne
  peut plus se dédoubler. **Exception assumée** : sur le chemin « Je ne sais pas,
  montre-moi », le tableau de conversion (`lecon-tableau.ts`) reste `sansTentative`
  inconditionnel (`capterPasse`) — un nombre reconstruit sur des cases non remplies ferait
  croire à une conversion fausse jamais proposée. Le chemin « Vérifier », lui, relit les
  cases (`saisiesPourJournal`, `core/tableau-verdict.ts`) : une case vide EXIGÉE par la
  question apparaît comme `_` dans la réponse journalisée, une case vide hors question
  comme `0`. Branché sur la fiche en saisie (`session.ts:verify`), le QCM
  (`lecon-qcm.ts`), le QCM multi-sélection (`lecon-qcm-multi.ts` — une entrée par
  question, propositions cochées listées dans l'ordre d'affichage), le sprint
  (`sprint.ts`), les tuiles de numération (`lecon-tuiles.ts` — libellé de la tuile
  posée via `TuileController.reponse()`), le rangement (`lecon-ordre.ts` —
  `ordreErreur`), le tri par thème (`lecon-tri.ts` — une entrée par mot mal classé via
  `motsMalClasses`), l'appariement (`lecon-appariement.ts` — une entrée par manche
  ratée, restreinte aux paires fausses via `pairesErreur`), le tableau de conversion
  (`lecon-tableau.ts` — le nombre relu dans l'unité cible via `nombreTableauSaisi`), la
  résolution de problèmes (`lecon-probleme.ts` — une entrée par sous-question ratée, énoncé du problème + sous-question),
  « Clique sur le mot » (`lecon-clic-mot.ts` — une entrée par phrase ratée : mots choisis
  vs bon(s) mot(s), joints par `libelleCible` pour qu'une cible non adjacente se lise
  « chien et pomme ») et le **parcours d'orthographe**, ses **trois tâches** confondues —
  tuiles, mot caché, dictée — (`ortho-runner.ts:journalErreurOrtho` — le **premier essai
  raté** d'un mot, quelle que soit la tâche qui l'a produit ; libellé résolu via
  `labelLeconOrtho`, cf. `core/orthographe/lessons.ts`, l'id étant une **liste**
  d'orthographe et non une leçon du catalogue). La **révision espacée** (`revision.ts`) capture elle aussi, sous un mode
  dédié `'revision'`, via un point d'entrée local `capterRev` qui délègue ici (cf.
  [Espace encadrant](espace-encadrant.md) pour le détail de ses 10 formes d'item et la
  limite propre aux mots d'orthographe sans liste). Une opération posée (`session.ts`)
  est agrégée : les cellules-chiffres du RÉSULTAT (`Item.posedResult`) sont regroupées
  par grille et réduites à **une** entrée via `analyserResultatPosee`, jamais une par
  chiffre ; au CE2, les lignes intermédiaires (`Item.posedLigne`) y entrent aussi (#808), et
  leurs entrées comptent pour déclencher le journal même sans case « fausse » (une case vide
  est neutre au score). **Détaché du seuil de 60 %** (`enough`, qui conditionne toujours l'XP) : les
  erreurs d'une fiche sont journalisées même sous ce seuil (c'est là que l'enfant
  décroche), via une garde dédiée `sessionErreursLoggees` (`ui/navigation.ts`),
  indépendante de `sessionRecorded`.
- **`encadrant-erreurs.ts`** — bloc « Ce qui a été difficile récemment » (`erreursHTML`),
  inséré par `encadrant-progression.ts` après les listes de dictée (dernier bloc du récap de
  l'onglet Suivi, juste avant le récap de révision espacée) : groupé par leçon (`<details>`
  repliés), celle avec le **plus d'erreurs** en tête (#519 ; la récence de la dernière
  erreur ne sert qu'à départager une égalité de volume), dédoublonnage « vue N fois », **« Réponse
  attendue »** mise en avant (jamais barrée) — et non « La bonne réponse » (#446) : depuis
  l'intercalation, l'attendu peut être une bande (« un nombre entre 450 et 465 »), formulation
  neutre valable pour toutes les leçons. Une entrée **`sansTentative`** (#467) échange sa ligne
  « Réponse donnée » contre une phrase explicite (`.enc-err-passe`) et prend un liseré neutre
  (`.enc-err-item--passe`) : « passé sans essayer » ne se lit pas comme une faute. Au-delà des **5** erreurs les plus récentes d'une leçon, les
  suivantes rejoignent un second `<details class="enc-err-anciennes">` imbriqué (« N erreurs
  plus anciennes »), plutôt qu'un simple compteur non consultable. Le libellé du groupe résout d'abord une leçon du catalogue, sinon
  une liste d'orthographe (`labelLeconOrtho`), sinon l'id brut. Action « Épingler »
  (`data-act="epingler"`, même mécanique que « à revoir » — leçon du catalogue **ou** liste
  d'orthographe, préfixée `orthoRevoirId`, #424) **masquée** seulement pour un groupe dont
  l'id ne résout ni l'une ni l'autre (groupe orphelin).
  **Filtre de période** (#476, cf. [Espace encadrant](espace-encadrant.md) pour le détail) :
  sélecteur à quatre segments (`data-act="erreurs-periode"`, composant segment partagé —
  `segment.ts` ci-dessus) qui borne les erreurs AVANT le regroupement
  (`filtrerErreursParPeriode`, `core/erreurs-journal.ts`), défaut adaptatif
  (`periodeParDefaut`) ; handler exporté `erreursClick`, routé par `progressionClick`.
  **Prérequis de la classe précédente (#724)** : une ligne « Prérequis : <libellé> » par
  exigence encore OUVERTE (`core/prerequis.ts:prerequisOuverts`, lue au niveau du profil
  CONSULTÉ), travaillée ou non, ajoutée dans le corps du groupe (`prerequisGroupeHTML`) —
  badge « classe d'origine » + bouton « Épingler »/« Retirer » qui vise le PRÉREQUIS, pas
  la leçon du groupe. Signal « N prérequis à revoir » dans le `<summary>` (visible replié),
  et phrase d'aide en tête de bloc, posée une seule fois, seulement si au moins un groupe en
  porte un (cf. [Espace encadrant](espace-encadrant.md) pour le détail des infobulles).

**Récap éphémère de fin de séance (#537)** — `recap-seance.ts` (hors des modules de
section/runner ci-dessus), consommé par `session.ts` (bilans express/complet/
personnalisé), `sprint.ts`, `revision.ts` et `seance.ts` (programme du jour, ci-dessus) :
une phrase qui NOMME les notions traversées, là où le seul retour existant était un
pourcentage ou une étoile. La décision (ce qui est nommé, avec quel gabarit) vit dans
`core/recap-notions.ts` (pure, cf. [Logique pure](core.md)) ; ce module-ci ne fait que la
résolution catalogue, la mémoire de page et le rendu :
- **`notionLecon`/`notionGroupe`/`notionsDepuisPerLesson`** résolvent un id de leçon ou un
  groupe de mots d'orthographe en `NotionRecap` (libellé résolu au niveau JOUÉ,
  `labelLecon`+`niveauLecon`, comme `leconTitreHTML`).
- **`noterNotions`/`notionsNotees`** gardent, en **mémoire de la page** (aucune clé de
  stockage — critère du cadrage), ce qu'un sprint/une révision vient de traverser, pour
  que le programme du jour puisse nommer une étape au titre générique sans relire le
  journal ; perdu au rechargement, l'étape retombe alors sur son titre seul (enrichi
  quand on peut, jamais faux). Rangée **par profil** (`notionsParProfil`, `Map<uuid,
  …>`) : changer de profil ne recharge pas la page (`setActiveProfile` puis `route()`,
  `main.ts`), donc une mémoire globale aurait accolé les notions du sprint d'un enfant à
  l'étape « Sprint » du programme de son frère. Préféré à un effacement déclenché par le
  changement de profil actif, qui a **quatre** points d'entrée (`initProfiles`,
  `setActiveProfile`, `addProfile`, `deleteProfile`) — il aurait suffi d'en oublier un.
- **`recapHTML`/`recapAutonomeHTML`** rendent la phrase (`''` si rien à nommer, jamais de
  bloc vide) ; la seconde s'efface quand un programme du jour actif et non complet
  contient déjà une étape du même type (`recapAutonomeMasque`), pour ne pas se
  contredire sur la forme à deux écrans d'écart. Chaque écran porteur passe sa propre
  classe (`sprint-recap`, `rev-recap` ; `rb-recap`, ancien bilan en page unique, n'est plus portée que par la feuille de style) : une prose continue, sans puce ni
  encadré — la structure en carte/ligne est ce qui fait « relevé pour les parents »,
  pas la couleur (avis `designer-ux-enfant`). Styles dans `styles/recap-seance.scss`,
  **fichier unique pour les trois classes** plutôt qu'un bloc recopié dans chacune des
  trois feuilles d'écran (`sheets.scss`/`sprint.scss`/`revision.scss`) : deux des trois
  copies étaient identiques au caractère près. Les noms de classe restent distincts par
  écran, seules les déclarations sont mutualisées.

**Second cycle d'imports TOLÉRÉ, `seance.ts` ↔ `recap-seance.ts`** (même critère que
`menu.ts` ci-dessous, dans « Menu, préférences, thèmes & accessibilité ») :
`recap-seance.ts` importe `vueProgramme` de `seance.ts` (dans `recapAutonomeHTML`), et
`seance.ts` importe `notionLecon`/`notionsNotees` de `recap-seance.ts` (dans
`notionsEtape`). Les deux imports ne sont utilisés **qu'à l'intérieur d'une fonction**,
jamais au chargement du module — contrairement au cycle `main ↔ navigation` qui avait
motivé l'extraction de `menu.ts`, où l'effet de bord était justement **au chargement**
(`wireDOM()`). Rien à extraire ici.

Deux non-décisions du cadrage, à ne pas re-proposer :
- **Aucun état persistant, aucun cumul consultable côté enfant.** Pas de tuile
  d'accueil, pas d'historique : le récap est un épilogue de séance, pas un carnet de
  devoirs. Un rechargement de page le perd (`tour`/`notionsParProfil` sont des variables
  de module, jamais écrites en `localStorage`), et c'est voulu.
- **`core/encadrant-stats.ts:travailRecent` / `ui/encadrant-travail.ts:travailHTML` ne
  sont PAS réutilisés**, alors qu'ils projettent déjà « ce qui a été travaillé » pour
  l'adulte (cf. [Espace encadrant](espace-encadrant.md)). Ils lisent des **fenêtres de
  plusieurs jours** pour un tableau de suivi ; ce récap-ci nomme une **seule séance**
  côté enfant, à la voix « tu ». Même contenu factuel, registre et fenêtre temporelle
  différents selon qui regarde — d'où deux modules plutôt qu'un partagé.

Deux remontées `relecteur-accessibilite` **écartées** sur ce lot, pour qu'un futur
passage ne les re-remonte pas :
- **Le point médian `·` en séparateur de prose** (ex. « ✓ Sprint 5 min · Numération et
  Calcul mental ») reste **sans marquage sémantique** (pas d'`aria-hidden`, pas de texte
  alternatif) : les lecteurs d'écran l'annoncent de façon inconstante selon le moteur
  vocal, mais la phrase reste juste une fois les deux segments lus bout à bout, et le
  dépôt en a déjà plusieurs occurrences non contestées (`.sprint-done-sub` dans
  `sprint.ts`, la liste de trophées dans `session.ts`). Le marquer ici romprait la
  cohérence avec l'existant sans rien corriger ailleurs.
- **Pas de bouton « Écouter » sur la phrase de récap.** `bindConsigneTts`
  (`consigne-tts.ts`) est scopé aux **consignes actionnables** (`[data-tts]` posé par un
  runner) ; le récap n'en est pas une, et les autres textes d'épilogue du même registre
  (`.rb-warn`, `.rb-goal`, `.rb-rank`, la bulle de mascotte) n'ont pas non plus de TTS.
  En équiper un seul casserait la cohérence sans base dans le cadrage. Étendre le TTS à
  *tous* les textes d'épilogue serait un arbitrage produit
  (`specialiste-troubles-apprentissage` / `pedagogue-primaire`), pas une exigence a11y de
  ce lot.

**Mots qui ont résisté, fin de séance d'orthographe (#618)** — `mots-difficiles-view.ts`,
consommé par `ortho-runner.ts` (bilan, pause) et `revision.ts` (fin de révision espacée) :
remplace un dénombrement par le **nom** des mots passés par la correction guidée. La
décision (dédoublonnage, plafond, bascule vers une formulation groupée, phrase par
contexte) vit dans `core/orthographe/mots-difficiles.ts` (pure, cf. [Logique
pure](core.md)) ; ce module-ci ne fait que le rendu et le câblage :
- **`motsDifficilesHTML(mots, contexte, classe)`** rend VIDE quand il n'y a rien à
  nommer, ou quand l'adulte a coupé l'aménagement
  **`sansMotsDifficiles`** (`ProfilePrefs`, accesseur `motsDifficilesRappeles`, cf.
  [Espace encadrant](espace-encadrant.md)) — jamais de bloc vide. Chaque écran porteur
  passe sa propre classe (`ortho-difficiles`, `rev-difficiles`), même parti pris que le
  récap de #537 ci-dessus.
- **ÉPHÉMÈRE par construction**, comme ce récap : aucune clé de stockage, ce module ne
  garde même pas d'état — la liste des mots vit dans l'état de séance de l'écran
  appelant (variable de module, jamais persistée) et meurt avec elle.
- **Couverture par écran, pas par module** : le mode **tuiles** n'a **par construction** pas
  de branche d'escalade — `essaisAvantCorrection` y vaut `Infinity` (`ortho-taches.ts`, #640,
  qui rend désormais les trois tâches et les partage avec la révision) — donc aucun appel à
  `noterMotDifficile` ne peut s'y produire (rejet écrit sur sa couverture e2e, cf.
  [Tests](tests.md)). Le mot caché et la dictée, eux, l'atteignent : `ortho-runner.ts` note un
  mot au 2ᵉ essai raté (son `onCorrection`, la marge du parcours), `revision.ts` dès le 1er
  (elle n'en laisse qu'un) **et** par « Je ne sais pas, montre-moi » (#467).
- **Bouton « Relire ces mots »** ouvre la relecture restreinte à ces mots via
  `goOrthoRevoirMots` (`navigation.ts`), qui pose la sélection **en mémoire** plutôt que
  dans le hash — jamais persistée, jamais partageable par URL (cf. `ortho-revoir.ts`,
  décrit dans `docs/design-orthographe.md`, § Relecture).

## Modales & effets

- **`modal-a11y.ts`** — **mécanique a11y partagée des modales** (#235, extraite de
  `ui-modal.ts`) : `activateModal(overlay, opts) → release()` pose le **focus-trap**
  (Tab/Maj+Tab bouclent à l'intérieur), l'**arrière-plan `inert`** + scroll-lock, la
  **fermeture Échap** optionnelle (`onEscape` omis = **choix forcé**) et la
  **restauration du focus** au déclencheur. Le scroll-lock est **optionnel**
  (`lockScroll`, défaut `true`) : passer `false` garde focus-trap + `inert` mais laisse
  défiler la page — utilisé par le guide de première visite (#330, `ui/tour.ts`) pour
  amener chaque bloc surligné à l'écran (`scrollIntoView`). Source unique consommée par
  `ui-modal.ts` (uiAlert/Confirm/Prompt) **et** par toutes les modales statiques à contenu
  sur-mesure (`effects.ts`, `unlocks-view.ts`, `onboarding.ts`, `tour.ts`, voile de
  `mise-a-jour.ts`).
  **Le verrou est réentrant** : `lockBackground` tient un **compte de verrous par élément**
  (`WeakMap`) et un verrou de défilement compté ; un élément redevient actif quand le
  **dernier** verrou tombe, quel que soit l'ordre de fermeture, et un `inert` posé hors de
  ces verrous n'est jamais levé. La modale qu'on ouvre est libérée de l'`inert` posé par une
  modale déjà ouverte. Une pile (`pileModales`) désigne la modale **du dessus** : elle seule
  pilote le clavier (Tab, Échap) et restaure le focus. Piège évité : une navigation (geste
  retour) sous la modale de fin de leçon, puis une 2e célébration par-dessus, perdait la
  libération et laissait la page inerte (bouton « Accueil » mort).
- **`ui-modal.ts`** (#230) — modales **custom accessibles** qui remplacent les dialogues
  natifs du navigateur : `uiAlert` → `Promise<void>`, `uiConfirm` → `Promise<boolean>`,
  `uiPrompt` → `Promise<string|null>` (remplacent **1:1** les appels bloquants
  `alert/confirm/prompt`), plus `toast(message)` (notification non bloquante). Centralise
  toute l'a11y (role `dialog`/`alertdialog`, focus-trap, Échap = Annuler **consommé**,
  clic extérieur = Annuler, `inert` + scroll-lock, TTS, confort de lecture) ; jamais
  « OK » en avant sur une action destructive.
- **`effects.ts`** — `sparkline` (SVG), `confetti`, modale `showCelebration`, et
  modale dédiée **passage de niveau** `showLevelUp`/`hideLevelUp` (médaillon doré
  animé ; un `then` optionnel enchaîne sur `showCelebration` s'il y a d'autres
  gains). `announceRewards(niveauGagne, recompensesNiv, celeb)` factorise ce
  gate (niveau → sa modale, puis la générique ; sinon la générique seule). Appelés sur une
  modale **déjà ouverte**, `showCelebration`/`showLevelUp` **ajoutent** (récompenses à la
  liste, déblocages, niveau le plus haut, suites enchaînées) au lieu de la réactiver. Il
  est la porte d'entrée commune des écrans de fin (leçon, bilan, sprint,
  parcours/révision ortho, **révision espacée**, #659) — cf.
  [Gamification](gamification.md) pour le calcul en amont (`recompensesFin` ou
  inline selon le chemin) et pourquoi son libellé diffère.
- **`aide-exercice.ts`** (#272) — couche **UI de l'aide contextuelle** (contenu dans
  `core/aide.ts`) des runners à mécanique non intuitive : `monterBoutonAide(conteneur,
  type)` pose un bouton « ampoule » persistant, `maybeAutoAide(type)` ouvre l'aide **au
  1er lancement** (une fois par profil, **jamais** en mode chronométré). Mini-modale a11y
  (`activateModal`) avec **animation faite-main** du geste (rejouable, figée sous
  `prefers-reduced-motion`) et TTS à la demande.
  L'aide suit le **widget**, pas seulement le runner de leçon : la **révision espacée**
  (`revision.ts`), qui monte les mêmes widgets (#186/#345/#466), pose l'aide du geste de
  l'item courant (`typeAideDuGeste` / `typeAideOrdre`, `core/aide.ts` : `tuiles`, `ordre`/`ordreNombres`, `tri`,
  `appariement`/`appariementEtiquettes` #731, `clicMot`/`segmentMot` ; rien pour une saisie
  ou un QCM, qui n'ont pas de geste à apprendre — et, dans les trois cas à variante, le
  **même** critère qu'en leçon, sinon la révision sert le widget d'un geste avec la notice
  de l'autre). Le
  bouton est reposé à chaque item — `#revStage` est réécrit à chaque rendu, donc le bouton
  ne « colle » pas au type précédent — et la carte porte alors `.rev-stage--aide`, qui
  réserve le couloir latéral du bouton. Sans ce câblage, la révision servait des gestes
  appris des semaines plus tôt sans aucun moyen d'y retrouver **comment se rectifier**
  (retoucher un mot pour le désélectionner, reprendre une tuile posée), et une fausse
  manœuvre devenait une réponse fausse. L'atelier du mot, lui, était déjà couvert : c'est
  `renderAtelier` qui pose son aide, y compris quand la révision l'appelle.

## Accueil, navigation & catalogue

- **`render.ts`** — rendus accueil/sélecteur/profils (`renderHomeStats` — qui
  rend `renderARevoir` **avant** `renderLeconDuJour` (#208) et lui passe son résultat,
  pour que les deux cartes se dédupliquent (#516, cf.
  `core/accueil-propositions.ts` dans [Logique pure](core.md)) — appelle aussi
  `renderProgrammeCard` (carte « programme du jour », #440) — et favoris, badge **niveau + barre** dans
  `renderToolbarProfile`, carte de progression `renderProgression` (sa bulle de
  mascotte porte le **défi du jour** : invitation, puis félicitations une fois
  accompli), `renderObjectives`, `lessonCardHTML` (carte de leçon, rendue par
  `catalog-nav.ts`),
  `renderProfileMenu`, `renderProfiles`, `boardHTML`/`sprintBoardHTML`,
  `pctColor`, config `REGULARITY`). **Rejouée quand le jour change sous un accueil
  affiché (#517)** : l'écouteur `visibilitychange` de `main.ts` (qui porte déjà la
  sauvegarde de reprise en arrière-plan, #63) appelle au retour au premier plan
  `rafraichirAccueilSiJourChange`, qui vit ici avec le rendu. Tout ce que l'accueil dit
  « du jour » (programme, leçon du jour, révisions dues, objectifs) est daté de son
  rendu, et une tablette dort la nuit puis rouvre l'app le lendemain sans jamais
  recharger la page. Le déclencheur est le **changement de jour civil** (mémorisé au
  rendu via `todayStr`), pas la reprise : trois abstentions, jour inchangé, accueil
  masqué (un autre écran occupe la place, la prochaine navigation rendra du frais) et
  accueil `inert` (une modale est ouverte et ne masque pas `#home` : re-rendre dessous
  détruirait le déclencheur mémorisé pour la restauration du focus). **Limite assumée** :
  un onglet qui ne passe JAMAIS par `hidden` (écran qui ne s'éteint pas) ne déclenche
  aucun rafraîchissement, et l'accueil reste périmé jusqu'à la prochaine navigation ; le
  garde-fou du clic de la carte joue quand même, donc aucun clic ne meurt.
  **Activation clavier des cartes (#517)** : la carte entière reste cliquable pour le
  doigt et la souris, mais l'action focusable est sa pastille `.go`, un vrai `<button>`
  (dans `app.html` pour les quatre cartes statiques, dans `seance.ts` /
  `lecon-du-jour.ts` / `a-revoir-card.ts` pour les trois dynamiques). Chaque pastille
  porte un `aria-label` qui reprend son libellé visible ET nomme sa carte
  (« Sprint 5 min : c'est parti ») : « c'est parti » seul ne dit rien hors contexte.
  Pas de `role="button"` sur la carte : il aplatirait son `<h2>` et avalerait les
  boutons `.lj-autre` imbriqués. Corollaire gratuit : une carte `card-inactive` masque
  sa pastille en CSS, donc sort du parcours clavier sans réglage dynamique.
- **`seance.ts`** (#440) — écran `#seance` et carte d'accueil `#cardProgramme` du
  **programme du jour** composé par l'encadrant (cf. [Modes &
  navigation](modes-et-navigation.md)). `vueProgramme()` est la porte d'entrée UNIQUE
  de lecture de la séance côté UI (utilisée aussi par `ui/navigation.ts`) : elle
  construit le `ContexteSeance` via `contexteProgramme()` (#464, enrichi #498 —
  `{aRevoirLecons, aRevoirDictees}`, les ids **par nature** des entrées épinglées
  encore à travailler, tirés de `revoirActives(dicteeDisponible())` de
  `core/encadrant-stats.ts` ; enrichi à nouveau #657 — `dicteesDisponibles`, les ids
  des dictées réellement lançables aujourd'hui, MÊME source que le lanceur d'étape
  et le calcul de la cible tirée plus bas, sans quoi le programme proposerait une
  dictée que le clic ne saurait pas ouvrir ; enrichi une 3e fois #636 —
  `favorisDisponibles()` projette les favoris du profil actif (`loadBilans`) en
  `FavoriDispo[]`, MÊME règle) que le cœur ne peut pas lire seul, puis
  appelle `vueSeanceDuJour`. `renderProgrammeCard` (masquée hors programme applicable ce
  jour) et `renderSeance` (tuiles des étapes restantes en ordre libre, jauge de
  pastilles, bouton « Choisis pour moi », état terminé célébré) en découlent.
  **Récap nommé par étape (#537)** : les lignes « Déjà fait aujourd'hui » (programme en
  cours) et la liste finale (programme terminé) ne s'arrêtent plus au titre générique
  d'une étape (« Sprint 5 min », « Révision ») — `recapListeHTML`/`recapItemHTML` y
  ajoutent les notions réellement traversées, lues dans `notionsNotees` (sprint/révision,
  mémoire de page) ou dans `VueEtape.refs` (#537, `core/seance.ts` — cibles des
  complétions du jour, pour une étape à cible unique tirée au lancement) ; le titre n'est
  jamais répété. Cf. « Récap éphémère de fin de séance » plus bas pour le module partagé.
  **Programme terminé (#517)** : la carte porte alors `programme-card--fini` **et**
  `card-inactive` (même classe que la carte Révision sans rien de dû, posée par
  `render.ts`) — plus de pastille d'action ni de clic, et « Terminé, bravo ! 🎉 »
  (emoji inline `aria-hidden`) là où l'ancien CTA « Revoir → » restait invisible
  faute de contraste. Le listener de clic
  **recalcule** `vueProgramme()` avant de naviguer au lieu de poser `#seance`
  inconditionnellement : la carte peut avoir survécu au programme qui l'a produite
  (onglet resté ouvert, minuit passé, épinglée retirée depuis le dernier rendu) —
  sans ce garde-fou la route renvoyait aussitôt à l'accueil, clic sans effet visible.
  Une étape « à revoir » se présente comme une tuile « À revoir » (icône marque-page) ;
  si une seule entrée est épinglée, son libellé est **nommé** directement (comme la
  carte d'accueil), sinon le titre reste générique et la cible est tirée au
  lancement. Une étape « un bilan favori » (#636) suit le même parti pris — icône
  **« cartes »**, distincte du marque-page déjà pris par « À revoir » — : une seule cible
  ⇒ son libellé est nommé, plusieurs ⇒ titre générique **« Mes bilans favoris »** (même mot
  que celui déjà affiché au-dessus des favoris de l'accueil, jamais « bilan » seul, abstrait
  à cet âge, #230).

  `lancerEtapeProgramme` tire d'abord la cible d'une étape à pool (`tirageEtape` :
  dictée configurée #463 via `core/seance.ts:tirerCible`, favori configuré #636 même
  fonction, ou file épinglée #464 via `tirerParmi` — sans effet pour les autres modes),
  pose le marqueur d'attribution (`marquerEtapeLancee`, avec cette cible) et délègue au
  déclencheur du mode existant (`startSprint`/`startRevisionEspacee`/`startLecon`/
  `startOrthoLecon`/`lancerFavori` — ce dernier depuis #636, cf. `bilan.ts` ci-dessous) —
  aucun runner n'est modifié. Une entrée épinglée porte sa nature dans son id de file
  (préfixe `ortho:`) : on la dépréfixe pour choisir le déclencheur, avec l'origine
  `'programme'` comme les autres lancements de leçon/dictée (#461, `retour-activite.ts`).
  Un pool de 2+ cibles (dictées, épinglées ou favoris) s'affiche sous un titre générique :
  l'enfant ne sait laquelle avant de lancer.
  `rafraichirProgramme` (appelée par la navigation avant l'accueil et l'écran `#seance`)
  délègue **entièrement** à `resoudreProgramme` (#498, remplace l'ancien
  `resoudrePending` + `consoliderCompletion` : un seul appel attribue les sessions
  nouvelles du journal d'activité **et** détecte la complétion, y compris celle
  survenue sans résolution de marqueur — cf. [Modes &
  navigation](modes-et-navigation.md)) ; célèbre (modale + confettis) la complétion
  du programme entier, sans XP.
- **`lecon-du-jour.ts`** — carte **« leçon du jour »** de l'accueil (#208) : `#leconDuJour`
  est la **1re carte** de la rangée `.cards`, sur le **même modèle visuel** que les cartes
  de mode (pastille `.ico`, titre, descriptif, CTA), au contenu **dynamique**.
  `renderLeconDuJour` peint la carte du prochain pas (`core/lecon-du-jour.ts`) — pastille à
  la couleur de la matière, libellé de leçon, « matière · catégorie », « C'est parti → » —
  avec un bouton **« Voir une autre leçon »** (contournement `leconSuivante`, jamais de mur)
  et, tout **franchi** (#485 — étoilé ou réussi à 70 % en mode leçon, y compris les
  leçons mises de côté rendues au fil), une **trace calme + passerelle vers la
  révision** — texte tiré de `core/carte-tour-fait.ts` (#276), en rotation sur le
  jour du mois pour ne pas répéter le même message pendant des mois ; la
  célébration elle-même (modale + confettis) a déjà eu lieu au moment où le tour
  s'est achevé, via le trophée `tour-<matière>-<niveau>` (cf.
  [Gamification](gamification.md)). La carte est cliquable
  (→ `startLecon`/`startRevisionEspacee`) via un listener posé **une seule fois** sur l'élément
  persistant ; l'état (leçon courante, mode) vit dans ses `data-*`, le contournement est
  **éphémère** (revenir sur l'accueil ré-affiche la vraie leçon du jour).
  **Cède à son tour (#516)** quand « À revoir » n'a pas pu éviter la leçon du jour (une
  seule entrée épinglée, et c'est elle) : `renderLeconDuJour` accepte un 3ᵉ paramètre
  `eviterId`, mémorisé sur l'élément en `data-eviter` (le défilement, lui, repasse par
  `cibleId` et perdrait sinon l'évitement), et avance d'un cran dans le fil
  (`core/accueil-propositions.ts:choisirProchaineLecon`) — jamais de carte vidée, repli
  sur la tête du fil si tout est à éviter. « Voir une autre leçon » saute à son tour la
  leçon déjà proposée par « À revoir » (le saut est abandonné s'il ne mène nulle part).
  Arbitrage complet dans `core/accueil-propositions.ts`, cf. [Logique pure](core.md).
- **`eggs.ts`** (#331) — **rendu et déclencheurs** des easter eggs (logique pure dans
  `core/eggs.ts`). Tous ancrés sur l'**accueil**, jamais pendant un exercice / sprint /
  saisie : egg A « chatouiller la mascotte » (`initEggs` pose un listener délégué sur
  `#progression`, 3 taps rapprochés → cabriole `egg-giggle` + plumes), egg B « animal de
  la forêt » (`mountForestEgg` superpose un **hotspot tactile** au SVG décoratif `#homeForet`,
  appelé **après** l'injection du SVG dans `main.ts`, sans dépendre de sa structure), egg C
  « luciole » (`maybeShowAmbient`, apparition ambiante via `decideAmbient`, compteur **éphémère
  en mémoire** pour ne pas bumper la récence du profil). **Album** (`renderEggAlbumNav` peint
  l'accès `#eggAlbumNav` — **masqué tant que rien n'a été trouvé** —, `openEggAlbum`/`hideEggAlbum`
  modale a11y `activateModal`, n'affiche que les trouvailles, rejouables au tap). `onHomeShown`
  (appelé par `renderHomeStats`) rafraîchit l'accès à l'album et tente une apparition ambiante.
  **Garde-fous** : strictement gratuit (aucune XP/étoile/graine) ; visuels `aria-hidden`, jamais
  de vol de focus ; **double garde mouvement réduit** (`anim-reduced` OU `prefers-reduced-motion`,
  `mouvementReduit`) qui dégrade les eggs d'exploration en simple **changement d'état** (pas de
  particules) et **coupe l'ambiant** ; l'ambiant est aussi coupé par l'aménagement encadrant
  `apparitionsSurprises()`. L'egg **« pluie de cookies »** (#336, famille `visible`) fait
  exception au reste : son rendu et son déclencheur vivent dans le module partagé `footer.ts`
  (ci-dessous), `eggs.ts` n'en expose que le versant ALBUM `recordCookieEgg` (range le souvenir
  au 1er clic, **côté app seulement** où l'album existe ; `main.ts` le passe comme callback à
  `initFooterCookie`). Styles dans `styles/eggs.scss`.
- **`footer.ts`** (#336) — **pied de page global**, module **PARTAGÉ** par l'app (`main.ts`)
  ET la vitrine (`vitrine.ts`). VOLONTAIREMENT sans dépendance à la couche stockage / profils /
  eggs (la vitrine est statique) : `fillFooterYear()` renseigne l'année du copyright dans les
  `[data-footer-year]` ; `initFooterCookie(onTrigger?)` câble l'emoji DISCRET `#footerCookie`
  (pas un bouton-CTA) et joue l'easter egg **« pluie de cookies »** `cookieRain()` (averse BORNÉE
  d'emojis 🍪 qui tombent, se posent en bas et **y restent** jusqu'à ce qu'on les croque — miettes
  projetées en gerbe ; idempotente tant qu'une averse est en cours, la couche est retirée quand le
  dernier cookie est croqué, ce qui réarme le déclencheur). `onTrigger` (optionnel) est appelé AVANT la pluie : l'app y passe
  `recordCookieEgg` (album), la vitrine ne passe rien. **Double garde mouvement réduit** lue
  **directement dans le DOM** (`html.anim-reduced` + `prefers-reduced-motion`, pour rester
  indépendant de la couche profils que la vitrine ne charge pas) → version posée sans chute, le
  clic restant récompensé. Couche `aria-hidden`, jamais bloquante (sous les modales). Styles dans
  `styles/footer.scss` (chrome `.site-footer` de l'app + emoji discret `.cookie-egg` partagé + pluie ;
  le `.v-footer` de la vitrine garde son chrome marketing dans `vitrine.scss`).
- **`unlocks-view.ts`** — vitrines de déblocages (issue #28) : barre de l'accueil
  (`renderRewardNav` : boutons « Récompenses » / « Trophées » avec compteurs),
  ouverture des **modales dédiées** `openRecompenses` (paliers de niveau : rangs,
  compagnon, avatars, thèmes — acquis ✓ / à venir 🔒) et `openTrophees` (collection,
  sortie de l'inline ; réutilise le rendu `.trophy`), et la **mascotte accompagnante**
  `mascotteBulleHTML(message, loop)` + `encouragementMascotte()` (bulle de BD). La
  grille de trophées se construit sur `trophiesVisibles()` (#276, `core/rewards.ts`)
  et non `TROPHIES` brut — un tour de matière d'un niveau non atteint y est masqué —, et
  le compteur « N/M » (`acquisVisibles`) intersecte les acquis avec les visibles :
  compter sur `TROPHIES.length` laissait un id acquis puis disparu du catalogue faire
  déborder l'affichage (« 45/44 trophées obtenus »). Chaque cellule de `openTrophees`
  porte aussi `data-trophy-id="<id>"` (#660) — sélecteur stable pour qu'une spec
  Playwright nomme le trophée qu'elle attend plutôt que de compter les cellules
  allumées. La grille de paliers de `openRecompenses` (`tierCell`) ne le porte pas.
- **`tour.ts`** (#330) — **guide de première visite** (couche UI ; contenu pur dans
  `core/tour.ts`). Trois pièces : `ouvrirMotParents(onClose)` — courte modale destinée à
  l'**adulte** qui installe (voix « vous », modale a11y standard) ; `lancerTour(opts)` —
  **tour enfant** guidé par la **mascotte** sur les 3 repères de l'accueil, chaque étape
  amenant le bloc à l'écran (`scrollIntoView`) et l'entourant d'un **halo lumineux**
  (`.tour-cible`) pendant que la mascotte parle dans un **encart fixe** en bas (région
  `aria-live`, TTS à la demande / auto si `lectureConsigneAuto`, bouton **« Passer »**
  visible à chaque étape) ; `maybeOnboarding()` — **orchestration du 1er lancement**. Le
  tour réutilise `activateModal` **sans verrou de défilement** (`lockScroll: false`) pour
  pouvoir faire défiler vers le bloc surligné, restaure le focus sur `#btnGuide`, et n'est
  **jamais réimposé** une fois vu/sauté (drapeau par profil). Styles dans
  `styles/tour.scss`. Rejeu à volonté par le bouton **« ? »** de l'accueil (`#btnGuide`),
  sans toucher au drapeau « déjà vu ».
- **`cat-visuals.ts`** — visuels (icône + teinte de pastille) des matières et
  catégories, **source partagée** par `catalog-nav.ts` et `bilan.ts` (mêmes
  couleurs d'une catégorie d'un écran à l'autre).
- **`icon.ts`** — **icônes Phosphor** (graisse « bold » unique) intégrées en **SVG
  inline** : `icon(name)` renvoie le markup, la couleur suit `currentColor` (tokens
  `--ink`/`--ok`/`--ko`/`--accent`…), seules les icônes utilisées entrent au bundle
  (import `?raw`). Frontière d'usage : remplacent les emojis à **rôle fonctionnel**
  (boutons, navigation, états, pictos) ; le décor expressif (mascotte, avatars, rangs,
  médailles) **reste en emoji**. Noms typés dans `core/icon-names.ts`.
- **`catalog-nav.ts`** — navigation **Matière → Catégorie → Leçons**
  (`renderSubjects`, `renderCategories`, `renderCategorie`) ; l'écran d'une
  catégorie donne accès au bilan express (borné) / complet, au sprint, et à
  « Je choisis mes leçons » (bilan sur mesure scopé à la catégorie). `renderCategorie`
  **regroupe les leçons par `rubrique`** (#109 : titres de section, ordre
  d'apparition ; sans rubrique = rendu à plat). L'écran **sur-mesure** de
  l'orthographe (`renderOrthoCategorie`) **regroupe ses leçons `LessonDef` par
  rubrique** — **« Les accords »** (transformation #109), **« Les homophones »**
  (QCM #110) et **« Les règles »** (m/b/p, QCM #111), lancées par le parcours
  standard saisie/QCM — au-dessus de **« Les dictées de mots »** (mots de base
  prédéfinis + listes du parent, jouées par le runner ortho dédié). L'aperçu au survol
  d'une carte de dictée (`.ortho-apercu`, décoratif) liste ses mots dans l'ordre rendu
  par `motsApercu` (`core/orthographe/lessons.ts`, #441) — **même règle** que celle
  consultée dans l'espace encadrant (cf. [Espace encadrant](espace-encadrant.md), bloc
  « Listes de dictée »), pour que les deux aperçus ne divergent jamais.
  **Sélecteur de classe (#772)** : en tête de l'écran, `classeEnteteHTML` rend un segment
  « Leçons de : » (libellé visible en `aria-hidden`, nom accessible du groupe « Leçons de la
  classe », `brancherClasse` rend le focus à l'option cochée après re-rendu) et, en classe
  SUPÉRIEURE seulement, le bandeau `.classe-bandeau`. Classes proposées par
  `classesProposees` : celles que la catégorie pourvoit + la classe suivie, rien si aucune
  autre ou si l'adulte a retiré l'accès (`autresClassesAutorisees`). Toute la page est rendue
  dans `classeDeCategorie` ; la logique (état, levée, règles de jeu) est dans
  [Niveaux scolaires](niveaux-scolaires.md). La recherche (ci-dessous) y mène aussi : un
  résultat hors classe pose la classe choisie avant de lancer la leçon.
- **`recherche-lecon.ts`** (#718) — **recherche de leçon côté enfant**, greffée sur
  `renderSubjects` (`catalog-nav.ts` ci-dessus) : `rechercheHTML()` rend le champ (au-dessus
  des cartes de matière) + une région live (`#rechercheResume`, `role="status"`,
  `aria-live="polite"`) + un conteneur de résultats ; `brancherRecherche(root)` pose l'état
  initial, la frappe (`input`, jamais `change`) et les clics délégués vers une leçon, une
  catégorie ou une dictée. Logique dans `core/recherche-lecon.ts` (cf. [Logique
  pure](core.md)). Le **texte tapé** vit en **état de module**, ni DOM ni stockage :
  l'écran est re-rendu à chaque passage de route (retour d'une leçon), et le module le
  restitue pour que l'enfant retrouve sa recherche ; `reinitialiserRecherche()` le remet à
  zéro, appelée par la carte d'accueil « Une leçon à la fois » et à chaque changement de
  profil actif (`surveillerProfil`), jamais par un retour arrière. À la frappe, **seul le
  corps des résultats** est re-rendu (recréer le champ perdrait focus et curseur) ; la
  région live est mutée avec un **délai** (350 ms, même motif que le sélecteur adulte
  #556) pour ne pas interrompre une synthèse vocale à chaque lettre. Sous `RECHERCHE_MIN`
  caractères l'écran ne bouge pas ; sans résultat, un message reste affiché et les cartes
  de matière restent le chemin de repli ; avec des résultats, les cartes passent en
  `hidden`. Styles : `styles/recherche-lecon.scss`. Depuis #772, un résultat d'une autre
  classe porte la pastille `.rech-classe` (texte « CE2 » précédé d'un `sr-only` « Classe : »,
  style neutre) et son bouton un `data-classe` : le clic pose `choisirClasse` puis lance la
  leçon dans cette classe (`startLecon(id, 'catalogue', classe)`), une dictée ouvre
  l'orthographe dans la sienne.

  **Rejets écrits (relecture a11y, à ne pas re-remonter)** : le fond de carte des
  boutons de résultat (`--paper` sur `--page-bg`, ≈1,12:1) n'est pas un manquement SC
  1.4.11 — l'affordance de bouton ne repose pas sur cette frontière de couleur (icône,
  texte en gras, bouton pleine largeur) ; l'espacement de 8 px entre boutons de 52 px
  n'appelle pas de compensation — SC 2.5.8 ne l'exige que sous 44 px de cible ; le
  séparateur « · » des titres de groupe (`${g.subjectLabel} · ${g.label}`), lu de façon
  inégale selon le lecteur d'écran, n'est pas une perte d'information — même rejet déjà
  posé pour ce séparateur ailleurs dans le dépôt (cf. « Récap éphémère de fin de
  séance » plus haut).

  **Recette MANUELLE, non automatisable** : focus du champ avec le clavier virtuel
  ouvert (iOS Safari, Android Chrome) sous un titre de barre long qui force deux
  lignes ; retour sur l'écran des matières avec une recherche active sous NVDA/
  VoiceOver — l'annonce initiale ne doit ni rester muette ni doubler.
- **`bilan.ts`** — **bilan personnalisé** : `renderBilanConfigScreen(el, options = {})`, `options = { categoryId?, edition? }`
  (`edition` active le **mode édition** d'un favori, #778, cf. `encadrant-favoris.ts` plus
  haut). La fonction ne fait qu'assembler : `partiesCreation` / `partiesEdition` fournissent
  le gabarit propre à chaque cas (titre, boutons), `brancherCreation` / `brancherEdition`
  câblent leurs boutons, et `brancherSelection`, `brancherMode`, `brancherImpression` câblent
  ce que les deux cas partagent.
  En **global**, les leçons sont organisées **Matière → Catégorie → Rubrique** (#195) :
  matières en **volets repliables** (`<details>`), catégories à pastille/gouttière
  colorée, rubriques reprenant le registre de l'écran de catégorie ; chaque niveau
  porte une **case parent à 3 états** (`.bc-group-check`, cochée/partielle/décochée)
  qui (dé)coche tout son périmètre, et un **compteur « x/y »** (`.bc-group-count`).
  En **scopé** à une catégorie (via `#bilan-cat-<id>`), même regroupement par
  rubrique sans les volets matière. Choix **bilan / sprint** (#64 : `BilanConfig.mode`,
  défaut `bilan`), choix du nombre de questions par intention (cartes verticales
  `.bc-nbq-item`, icône agrandie ; masqué en sprint),
  favoris (`renderFavoris(el, categoryId?)`), exécution (`runBilanConfig`). Le
  mode sprint délègue à `startCustomSprint` (la sélection alimente le tirage).
  Un favori est **rattaché à une catégorie** (#65 : `BilanConfig.categoryId`,
  déduit des leçons cochées via `commonCategoryId` — mono-catégorie, même
  composé depuis l'accueil) : il s'affiche alors aussi sur l'écran de cette
  catégorie (`renderFavoris` filtré), en complément de l'accueil. Multi-catégories
  → accueil seul. Les favoris antérieurs à #65 sont **rattachés par backfill**
  (`bilans.ts:loadBilans` déduit `categoryId` de leurs leçons à la lecture, sans
  réécrire le stockage).
  **`lancerFavori(config)`** (#636) — point d'entrée UNIQUE pour lancer un favori déjà
  enregistré, quel que soit l'appelant (accueil, écran de catégorie, programme du jour) :
  lance selon le MODE du favori (`bilanMode`), sprint via `startCustomSprint(config,
  config.id)` ou bilan via `startBilan`. `runBilanConfig` pose `currentFavoriId`
  (`ui/navigation.ts`) à `config.id || null` — seul un favori ENREGISTRÉ porte un id non
  vide (`genId()` à la sauvegarde) ; un bilan de catégorie (express, complet) ou une
  sélection composée à la volée naît avec `id: ''`, donc `currentFavoriId` reste `null` et
  ne coche rien côté programme du jour. **La suppression d'un favori n'est plus rendue ici**
  (#636) : `renderFavoris` ne câble plus qu'un bouton « Lancer » — la corbeille est passée
  à l'espace encadrant (cf. [Espace encadrant](espace-encadrant.md)), dès qu'une étape de
  programme peut viser un favori. La CRÉATION (`renderBilanConfigScreen`, « Garder pour plus
  tard ») reste côté enfant, la **modification** passe comme la suppression côté adulte
  (#778). **`runBilanConfig` ne rend plus la page unique** : il délègue à
  `lancerParcours` (ci-dessous).
- **`bilan-parcours.ts`, `bilan-parcours-question.ts`, `bilan-parcours-recap.ts`** (#777,
  styles `src/styles/bilan-parcours.scss`, logique pure `core/bilan-parcours.ts`). Un écran =
  un module : `bilan-parcours.ts` porte l'état, le lancement, la reprise, la correction, le
  journal et le crédit ; `-question.ts` l'écran A ; `-recap.ts` les écrans B et C. — **tout bilan joué à l'écran** (configurateur, favoris, programme
  du jour, « Bilan express » / « Bilan complet » de catégorie, réglage « Tout ») est un
  **parcours guidé** dans `#sheets` : (A) **une question par écran**, le vrai exercice de la
  leçon (widgets de la révision, en mode **collecte** : « Valider » lit la réponse et passe à
  la suite sans verdict, « Je passe » laisse la question sans réponse, marquée non-tentative
  par `sansTentative`) ; (B) **fin de partie** : réussites, puis chaque erreur (question,
  réponse donnée, bonne réponse) — c'est là, et là seulement, que la partie est corrigée et
  que ses erreurs partent au **journal du parent** (`capterErreur`, une fois par partie) ;
  (C) **récapitulatif par leçon** (Réussi / Presque / À retravailler + score brut, leçons
  réussies, « Réviser mes erreurs » = rejeu sans crédit, sans journal ni reprise), PUIS les
  modales de récompense habituelles. Le **crédit** (`recordLessonRun`) est unique, à la
  correction de la dernière partie, et soumis à la règle des 60 % (`assezDeReponses`).
  Parties par catégorie, ≤ `PLAFOND_PARTIE` (15) questions, leçon jamais coupée. **Reprise**
  par la nature `runner` (`ResumeParcours`, `core/resume.ts`, `estResumeParcours`) via le
  registre de `runner-reprise.ts` (`enregistrerParcours`, `declarerSessionParcours`). La page
  unique (`buildPrintableDOM`) ne sert plus qu'à **l'impression**.
- **`navigation.ts`** — routing par hash (`route`), vues (`showHomeView`,
  `showMatieresView`/`showMatiereView`/`showCategorieView`,
  `showSprintConfigView`, `showBilanCustomView`, `showProfilesView`,
  `runComplet/Express/Lecon/Revision`), `setToolbar`, `afterStart`, état de
  session. `setToolbar` porte un drapeau **`guide`** (#330) qui affiche le bouton
  **« ? »** (`#btnGuide`, rejeu du guide de 1re visite) — **accueil seulement**, comme
  `print` ne sort qu'en exercice. Il bascule aussi la classe **`body.session-active`**
  (#336 : vraie quand `currentMode !== null` ⇔ une session est en cours — exercice /
  sprint / révision), point de passage commun à tous les écrans ; le CSS masque alors le
  pied de page et une pluie de cookies résiduelle (« rien de distrayant en plein
  effort »). EXCEPTION : le runner d'orthographe (`showOrthoRunView`) est un écran
  d'effort qui **ne pose pas** `currentMode` → il ajoute la classe lui-même après
  `setToolbar`. **Écran de choix de mode** (#69) : `showModeChoice` (catalogue) /
  `showOrthoModeView` (ortho) — affiché quand une leçon expose plusieurs modes.
- **`retour-activite.ts`** (#461) — mémorise l'**origine** du lancement d'une activité
  (`'catalogue' | 'programme'`, état de module **non persisté** : un rechargement ou un
  accès direct à `#lecon-N` repart du catalogue), posée **avec la clé de l'activité visée**
  par chaque déclencheur (`startLecon`/`startOrthoLecon` dans `navigation.ts`, propagée par
  `showModeChoice`, remise à `'catalogue'` par `restoreResume` — une reprise est un
  lancement catalogue). L'écran qui démarre réellement l'activité l'annonce
  (`activiteDemarree(cle)` : `runLecon`, `startOrthoRun`, `renderOrthoRevoir`) ; une clé qui
  ne correspond pas au dernier lancement ⇒ on a été rejoué par le routeur et non par un
  déclencheur (Précédent/Suivant sur l'entrée d'historique d'une activité lancée plus tôt)
  ⇒ retour à la valeur sûre `'catalogue'`, jamais une fausse promesse « Retour au
  programme ». Idempotent : « Recommencer » la même activité garde son origine.
  `retourFinActivite(cible, labelProgramme?)` la relit et rend au bouton « Retour » d'un
  écran de fin d'activité soit la cible **catalogue** de l'appelant, soit une cible
  **« Retour au programme »** routée vers `#seance` quand l'activité vient du
  **programme du jour** (cf. [Modes & navigation](modes-et-navigation.md)). Consommé par
  les écrans de fin — `session.ts` (fiche/saisie, `#btnBackCategorie`),
  `lecon-runner-shared.ts` (runners « une question à la fois », `#leconBack`),
  `ortho-runner.ts` (bilan, révision terminée, pause) et `ortho-revoir.ts` (« Je relis mes
  mots »). INCHANGÉ : le bouton « Quitter » (accueil) et les fins de sprint / révision
  espacée, qui ramènent à l'accueil (lequel re-rend déjà la carte du programme).

## Runners d'exercice

**Aiguillage (#734).** `navigation.ts:runLecon` choisit le runner par la table `RUNNERS`,
typée `Record<TypeRunner, …>`. `TypeRunner` est dérivé de `JEU_PAR_TYPE`
(`core/exercise.ts`, avec `seJoueEnRunner`) : un type déclaré « runner » sans lanceur ne
compile pas. **Un nouveau runner `lecon-*` s'enregistre dans cette table**, et
`tests/couverture-e2e-gate.test.ts` la lit pour exiger qu'une spec le joue. La séance
partagée (`core/partage/passage.ts`) consulte la même `JEU_PAR_TYPE` pour savoir ce qui ne se joue
pas en fiche.

- **`lecon-runner-shared.ts`** (#344) — **squelette commun** des cinq runners
  ci-dessous : `leconProgressHTML(idx, total, libellé?)` (barre de progression, libellé
  surchargeable, ex. « Problème i / n »), **`leconTitreHTML(lesson)`** (#436 — bandeau
  `.sprint-theme` / `.sprint-lesson` du titre de leçon, **libellé résolu au niveau joué**
  via `labelLecon`+`niveauLecon` ; les dix runners rendaient ce markup chacun chez eux, donc
  chacun aurait dû penser à résoudre le niveau), `finishLeconRun(lessonId, ok, total)` (enregistre
  l'essai via `recordLessonRun` et renvoie l'issue) et `renderLeconResult(opts)` (écran de
  résultat commun — score, étoile, mascotte, récompenses de niveau via `announceRewards`).
  **`demarrerRunner({ partage })`** (#734) démarre un runner pour une séance partagée : niveau
  de l'envoi (jamais celui du profil), pas de reprise, ni XP de leçon ni étoile, et
  `leconTitreHTML(lesson, niveau?)` accepte ce niveau explicite. L'API commune de ces séances est dans
  **`runner-partage.ts`** (`SeanceRunner`, `decisionPartageHTML` / `brancherDecisionPartage` :
  « Je ne sais pas » + « Valider », `enchainerPartage`, `erreurPassee`) ; chaque runner y exporte
  son `jouerPartageX`, branché par la table `RUNNERS_PARTAGE` de `partage-seance.ts`. Détail dans
  [Liens partagés](liens-partages.md).
  Chaque runner délègue sa fin de session à ce module au lieu de la dupliquer ;
  `lecon-probleme.ts` passe son lexique (`nom` / `nomPluriel`) via le paramètre optionnel
  `lexique`. `wireNext(actions, feedback, opts)` mutualise aussi la **fin de question**
  commune aux cinq runners : révèle le feedback, pose le bouton « Continuer ▶ » / « Voir
  mon résultat ▶ » (`opts.isLast`) et câble son clic (`opts.onNext`) + le focus. Le bouton
  n'a plus d'id propre (résolu via `actions.querySelector('button')`) — seuls les
  conteneurs `#…Actions` / `#…Feedback` de chaque runner restent des sélecteurs stables
  (repris par les specs e2e).
  **Depuis #505**, `wireNext` porte aussi l'**annonce du verdict** pour un lecteur
  d'écran, posée AVANT que le focus ne parte sur « Continuer ▶ » : `opts.resume`
  (chaîne OBLIGATOIRE, texte brut, un résumé en une phrase — jamais le pavé HTML de
  `.sprint-correction`, qui n'est pas une région live) atterrit dans `opts.statut` s'il
  est fourni (la région FIXE que le runner rend lui-même — `#lqcmStatus`, `#ltuiStatus`,
  `#lordStatus`, `#dgStatus`, `#lqmStatus`, et `#tcVerdict` pour le tableau de conversion,
  distinct de `#tcStatus` qui porte l'écho de saisie au pavé), sinon via la règle
  partagée `annoncerStatut` (`revelation-neutre.ts`), qui trouve la région du WIDGET
  monté. Comme `annoncerStatut` et `sprintAnnonce`, ce chemin direct recolle les classes de
  milliers avant d'écrire dans la région (`sansSeparateurMilliers`, #501) : les **trois**
  points de passage d'un message vers l'oreille sont énumérés dans [Logique pure](core.md),
  à tenir à jour là-bas plutôt qu'ici. `resume: ''` signifie « ma mécanique a déjà annoncé, ne redis rien » : le
  régime des runners à **widget bavard** (`lecon-appariement.ts`, `lecon-clic-mot.ts`,
  `lecon-tri.ts`, `lecon-probleme.ts`, et la révélation de `lecon-passer.ts`), dont la
  région propre porte un message plus riche — c'est aussi ce qui garantit qu'aucun
  runner n'annonce deux fois. Les deux amorces partagées **`VERDICT_OK`** /
  **`verdictKo(suite)`**, exportées ici, évitent que la formulation diverge d'un runner
  à l'autre. Avant #505, `lecon-qcm.ts` (le runner le plus fréquenté) n'avait AUCUNE
  région live et restait muet, `lecon-qcm-multi.ts`/`lecon-tuiles.ts`/`lecon-tableau.ts`
  déclaraient la leur sans que rien ne l'écrive au verdict, et seuls
  `lecon-ordre.ts`/`lecon-droite-graduee.ts` annonçaient déjà à la main — les cinq
  convergent désormais vers ce point unique.
  Pose aussi, pour la leçon en cours, les deux points
  d'entrée AUTOMATIQUE/persistant de l'étayage de la notion (#490) —
  `monterBoutonEtayage` (bouton de l'en-tête) et `maybeEtayageAvantSerie` (exemple au
  retour d'une mise de côté), tous deux no-op sans contenu d'étayage pour la leçon ;
  cf. « Étayage de la notion » plus bas.
- **`revelation-neutre.ts`** (#467) — **fond commun de « Je ne sais pas, montre-moi »**,
  partagé par le mode leçon (`lecon-passer.ts`) et le mode Révision (`revision.ts`) : le
  libellé du lien (`PASSER_LABEL`, `lienPasserHTML(classe, id)` — un `<button>`, jamais un
  `<a>`), le ton du verdict (`REVEAL_LAB`, `ligneRevelation(libelle, solutionHTML?)`,
  `REVELATION_EN_PLACE`), un **3ᵉ état de verdict NEUTRE** — ni ✓ ni ✗, aucune animation,
  l'enfant n'a pas échoué, il a demandé à voir (`.lecon-reveal` côté leçon,
  `.rev-feedback.reveal` côté révision) —, l'entrée de journal marquée « n'a pas essayé »
  (`capterPasse({…, mode})`), le désarmement du widget sans jamais appeler `verify()`
  (par `figerQuestion` en leçon et `figerCarte` en révision, habillages de `figerScene`, cf.
  `figeage.ts` plus bas) et l'**annonce non visuelle**
  (`annoncerRevelation({scope, message, repli?})`). Ne varient que des **sélecteurs DOM** et
  le **mode** du journal, passés en paramètres — les deux écrans sont deux habillages, pas
  deux implémentations. Le choix de la région live vit dans **`annoncerStatut({scope, message,
  repli?})`**, dont `annoncerRevelation` n'est que l'habillage (il préfixe `REVEAL_LAB`) :
  d'abord la live region **du widget** monté (`#ltriStatus`, `#lappStatus`, `#lclicStatus`,
  `#probStatus` — contenu plus riche, et pas de doublon avec ce qu'elle dit déjà), sinon la
  région **fixe** de l'écran (`repli`, exclu de la première recherche pour ne pas dépendre de
  l'ordre du markup). C'est le seul canal d'un lecteur d'écran sur une question révélée (le
  focus part sur « Continuer ▶ ») : les deux copies indépendantes d'origine avaient laissé six
  formats de révision **muets** alors que les runners de leçon étaient déjà corrigés. La même
  fonction porte désormais les verdicts **ORDINAIRES** de la révision (cf.
  `revision.ts: annoncerVerdict` plus bas) — une seule règle de repli, quelle que soit l'issue
  de la question.
- **`figeage.ts`** (#543) — **LE geste de figeage post-réponse** : `figerScene({scene,
  classeFige, apres})`, seul endroit qui désarme le DOM d'un widget répondu. Le widget reste
  visible mais n'est plus manipulable, sur les **deux** chemins (« Vérifier » / « Valider »
  et « Je ne sais pas »). **Contrat : figer APRÈS le dernier rendu de `verify()`**, jamais
  avant, sinon le rendu recréerait des éléments armés. Les binders (`tuile-interaction`,
  `appariement`, `clic-mot-interaction`, `segment-mot-interaction`) ne figent plus : ils
  **marquent** (✓/✗, verdicts en `aria-label`), et leurs drapeaux `frozen` ne sont que des
  gardes logiques. Par sorte d'élément : `disabled` pour un contrôle natif ; `readOnly` +
  `tabindex="-1"` pour un champ texte (pas `disabled`, qui grise la réponse tapée) ; rôle,
  libellé et état ARIA retirés pour un élément non natif à rôle de contrôle (liste fermée
  de rôles, jamais `[role]`, qui ramasserait `role="status"`) ; tout élément sort de l'ordre
  de tabulation, n'est plus déplaçable ni éditable. **Jamais** `inert` ni `aria-hidden`
  (rejet écrit dans [accessibilité](../reference/accessibilite.md)) ; jamais non plus le
  nœud `scene` lui-même (`#revStage` doit survivre). Un verdict ne doit donc pas vivre dans
  l'`aria-label` d'un contrôle non natif. **Épargnes** : la zone d'après-verdict (`apres`),
  le chrome utile (`.consigne-tts`, `.item-tts`, `.aide-btn`, `.etayage-btn`, `.etay-lien`)
  et le brouillon du problème (`.brouillon`) ; le CSS de chaque écran (`.lecon-fige`,
  `.rev-stage--fige`) leur rend le pointeur, les deux listes vont ensemble. **Deux
  habillages** ne fixent que leurs sélecteurs : `figerQuestion` (`lecon-passer.ts`) et
  `figerCarte` (`revision.ts`). Couverture : table `e2e/figeage-couverture.ts` jouée par
  `e2e/figeage.spec.ts`, gardée par `tests/figeage-couverture-gate.test.ts`.
  **Rejets écrits** : (1) un champ texte figé (`.prob-input`) n'est pas rendu différent d'un
  champ éditable, ce qui violerait « aucun changement visuel » ; l'état passe par ✓/✗,
  `#probStatus` et « Continuer ▶ ». (2) Le défilement **au clavier** du tableau de
  conversion figé (`.tc-wrap`, sans enfant focalisable) repose sur les conteneurs défilants
  focalisables par défaut (Firefox, Chromium récent) : non garanti ailleurs, non traité.
  (3) `<summary>` n'est pas couvert par `figerScene` : aucune scène d'exercice ne contient
  de `<details>`. (4) Pas de gate statique qui confronte `EPARGNES` aux deux feuilles de
  figeage (`.lecon-fige`, `.rev-stage--fige`) : la spec e2e mesure le `pointer-events`
  **calculé** de chaque épargne présente après figeage, ce qui garde l'effet réel et non
  l'écriture des sélecteurs. **Checklist de relecture** (aucun test statique ne le voit) :
  un binder qui redessine après `verify()` (observer, minuteur, clavier global) est gardé
  par `frozen` et ne recrée jamais d'élément interactif.
- **`lecon-passer.ts`** (#467) — habillage **mode leçon** du module ci-dessus, partagé par
  les neuf runners d'écran dédié (cinq à widget, quatre à saisie contrainte) : bloc de
  décision `decisionHTML(verifId, opts?)` (« Vérifier » + le lien `#leconPasser` en dessous,
  toujours actif même quand « Vérifier » est `disabled`), `wirePasser`, `figerQuestion`
  (habillage de `figerScene`, appelé après « Vérifier » **et** après « Je ne sais pas »),
  `capterPasse` (mode `'lecon'`) et `revelerSolution(opts)` (verdict NEUTRE, widget
  figé mais visible via `.lecon-fige`, annonce, puis `wireNext`). Une question révélée compte
  au **dénominateur** sans compter au score (0 XP, étoile perdue comme après une erreur) et
  n'est pas rejouée. Côté révision, l'équivalent vit dans `revision.ts` (`decideHTML`,
  `passerItem`, région fixe `#revStatus` posée **hors** de `#revStage`, que le verdict d'une
  RÉUSSITE de saisie ou de QCM remplace en entier — une erreur ou un « Je ne sais pas » garde la
  carte, cf. plus bas). Le figeage y a une contrainte propre : la classe
  `rev-stage--fige` est posée sur **`#revStage`**, qui **survit** d'une question à l'autre
  (seul son contenu est remplacé — c'est ce qui permet de câbler Entrée une seule fois).
  `renderCurrent` doit donc **dégeler** la carte (`degelerStage`) à chaque question ; sans
  quoi le `pointer-events: none` du figeage déteint sur **toute la suite de la séance** :
  plus un choix de QCM ni même le lien de déblocage cliquables, seuls les boutons
  « Écouter » (exclus du figeage) répondant encore. Le mode leçon n'a pas ce besoin, sa
  scène `.sprint-stage` étant reconstruite à chaque question. **Focus de la question**
  (#528) : `#revStage` porte `tabindex="-1"` et `renderCurrent` lui donne le focus
  (`focaliserQuestion`, en `preventScroll`, **avant** `monterAide` dont la modale le prend
  et le rend). Mesuré avant correctif, le focus retombait sur `<body>` à **chaque**
  question, la première comprise : le « Continuer ▶ » qui le portait (`#revNext`, rendu
  dans `#revAfter`, **à l'intérieur** du stage) disparaît avec le contenu, et la révision
  n'a pas d'équivalent du `demarrerRunner` qui focalise `#sheets` à l'ouverture d'un écran
  de leçon. Le coût y est plus élevé qu'en leçon : une séance enchaîne des items de
  **leçons et de formats différents**, donc la consigne change presque à chaque question,
  et `#revStatus` ne rattrape rien (il est **vidé** à chaque question par `viderStatut`,
  exprès). On focalise la **carte** et non la consigne — contrairement au runner, qui vise
  `.lclic-consigne` — parce qu'aucun nœud de consigne n'est commun aux dix mécaniques. Et
  on **respecte un focus déjà posé** par le rendu (`focaliserChamp(#revInput)` en saisie,
  premier `.prob-input` du problème) : le curseur dans le champ vaut mieux que la carte.
  Cette région porte aussi les verdicts
  **ORDINAIRES** de la révision (`revision.ts: annoncerVerdict`, appelé par `grade` et par le
  chemin d'échec d'un mot d'orthographe) : « Bravo, c'est juste. » ou « Ce n'est pas ça. La
  bonne réponse : X. » (« Une réponse possible » sur un item corrigé par intervalle, #446 —
  libellé lu par `labelReponse`, commun au verdict affiché et à son annonce). Les quatre
  formats sans widget — saisie, QCM, mot, opération posée — n'annonçaient rien du tout : le
  focus part sur « Continuer ▶ », donc un enfant qui n'y voit pas ne savait pas s'il avait
  eu juste ou faux. Trou antérieur à #467, corrigé avec lui puisque l'infrastructure était là.
  **La question reste sur la carte après une erreur** (#503) : en saisie, QCM et opération
  posée, `gradeErreur` fige la carte (`figerCarte`, champs en lecture seule et choix
  désactivés, cf. `figeage.ts`) et écrit le verdict dessous
  (`#revAfter`), précédé de « Tu as répondu X. » (`.rev-donnee`, phrase identique au sprint ;
  `rappelDonnee`). Un « Je ne sais pas » garde de même la carte. Seule une **réussite**
  (`grade`) remplace le stage ; le mot d'orthographe ouvre son atelier. La réponse donnée est
  affichée telle quelle (`saisieDonnee` ne nomme que les signes de comparaison, via
  `reponseLisible` de `core/signes.ts`, **partagée avec le sprint**) ; l'annonce dit la même
  chose dans le même ordre (`annoncerVerdict`, `lu`).
  **Le rouge ne marque que l'erreur** (#503) : la marque ✗ (`.rev-marque-ko`) et la réponse
  fausse de l'enfant (`.rev-donnee strong`, `.sprint-donnee strong`) — jamais la question ni
  le texte du message, à l'encre ; la bonne réponse reste en vert gras. Même règle dans les
  neuf runners de leçon (`.lqcm-ko` à l'encre, `strong` en `--ok`) et au sprint. Le ✗ est
  `aria-hidden` : l'annonce dit déjà « Ce n'est pas ça ».
  **QCM de ponctuation** : la bonne réponse s'affiche par son MOT (comme le bouton et le
  rappel), dans le verdict d'erreur comme dans la révélation « Je ne sais pas » ; l'annonce
  d'une révélation de QCM dit aussi le libellé lisible (fractions en toutes lettres).
  **Nom accessible du champ** : `#revInput` porte un `aria-label` dérivé de l'énoncé, comme
  la fiche (`ariaChamp` / `nomChampReponse`, #577, `core/items.ts`), avec le même complément
  de format (ex. chiffres romains) tiré d'une source unique.
  **Opération posée ratée** : chaque case de la grille figée est marquée `.correct` /
  `.wrong`, comme dans la fiche. Les contrôles figés (`.rev-input`, `.rev-choice`, cases
  posées) gardent l'encre et une opacité pleine via `:disabled` (`revision.scss`) ; les cases
  marquées gardent leur couleur de verdict.
  **Texte de révélation variable selon la forme de l'écran, voulu** : voir
  [conventions-redaction.md](conventions-redaction.md). Les formats à widget bavard (tri, appariement, clic-mot,
  problème) gardent leur propre annonce, `annoncerStatut` visant leur région en priorité.
- **`tuile-interaction.ts`** (#345) — **widget « tuiles » mutualisé** pour les trois
  formats interactifs sans clavier. Point d'entrée unique :
  `bindTuileInteraction(root, spec, opts) → TuileController`. `spec` est un `TuileSpec`
  discriminé par `kind` :
  - `'tuile'` — amener **la** bonne tuile (signe `<`/`=`/`>` ou nombre) dans la case `@`
    de l'énoncé ;
  - `'ordre'` — ranger les tuiles dans des **cases numérotées** : mots (ordre alphabétique
    #108) ou nombres (ordre croissant/décroissant #448, champ `nature` — formulation
    seulement) ;
  - `'tri'` — trier les tuiles-mots dans **deux colonnes-thèmes** (champs lexicaux).
  Le binder remplace le placeholder `[data-tuile-mount]` dans `root` (insertion à plat,
  sans wrapper), câble TAP et glisser-déposer, et notifie la complétude via
  `opts.onState(complete)` pour que l'appelant active son bouton « Vérifier ». La méthode
  `verify()` du contrôleur renvoyé fige le widget, applique les marques ✓/✗ (couleur +
  icône, pour le daltonisme) et renvoie la justesse ; elle est **idempotente**. La méthode
  **`reponse()`** (#391) expose l'état final posé/proposé/placé (`TuileReponse`, discriminé
  par le même `kind` — plus une 4e variante `'appariement'` produite par le widget du même nom
  ci-dessous, qui implémente le même contrat sans passer par ce binder) — lue par le runner en
  cas d'échec pour journaliser une réponse lisible (cf. « Journal des erreurs » ci-dessous). La
  variante `opts.variant` (`'lecon'` | `'revision'`) adapte la classe de l'énoncé et
  l'enveloppe `.bignum` des grands nombres (#240). **`juste()`** (#734) rend la même
  justesse que `verify()` **sans rien figer ni marquer** (`verify()` s'en sert) : la séance
  partagée juge ainsi sans verdict visible. Les trois autres widgets mutualisés
  (`appariement.ts`, `clic-mot-interaction.ts`, `segment-mot-interaction.ts`) l'exposent
  aussi ; l'appariement ajoute `liberer()` (déconnecte son `ResizeObserver`).
  **Persistance du focus (#360, étendue au rangement par #448)** : les widgets se
  redessinent par `innerHTML`, ce qui détruit l'élément focalisé — le focus retomberait sur
  `<body>` à chaque interaction, obligeant l'enfant au clavier à retabuler depuis le haut
  de la page 4 à 5 fois par question. `'ordre'` et `'tri'` mémorisent donc la cible
  (`pendingFocus`) et la refocalisent en fin de redraw (`preventScroll`) : après une pose,
  la **tuile suivante encore au bac** ; après un retrait, la **tuile relâchée** ; rangée
  complète, le **bac** lui-même (`tabindex="-1"`), d'où **une** tabulation atteint
  « Vérifier » — le focus n'est jamais posé sur « Vérifier » directement (un enfant qui
  enchaîne les Entrée validerait sans relire, action irréversible). Dans ce seul état, le
  bac prend un **nom accessible** (`role="group"` + `aria-label` « Rangée complète. Vérifie
  ta réponse avant de valider. ») : un conteneur focalisé doit s'annoncer (SC 4.1.2), et
  c'est le moment où l'enfant a besoin de savoir quoi faire ensuite. Nom **dynamique** :
  aucun rôle ni libellé tant que des tuiles restent à poser (le focus est alors sur une
  tuile) ni après validation ; `aria-label` est posé **avec** `role="group"` car ARIA 1.2
  l'interdit sur un élément générique. Le focus ne dépend que de l'interaction, jamais de la
  `nature` (invariant testé). Ce module est **partagé** par les trois
  runners de leçon (`lecon-tuiles.ts`, `lecon-ordre.ts`, `lecon-tri.ts`) et par la
  révision (`revision.ts`), qui délèguent tous leur interaction au lieu d'en garder une
  copie locale — la révision affiche désormais les mêmes marques ✓/✗ que les runners
  (correction de la divergence antérieure à #345). La révision partage de la même façon
  les deux autres widgets d'interaction mutualisés ci-dessous, `appariement.ts` et
  `clic-mot-interaction.ts` (#466) : trois moteurs auparavant dégradés en révision en un
  simple champ texte (repli `genLessonItem`) montent désormais leur vrai widget.
- **`appariement.ts`** (#392) — widget **« relier des paires »** par des LIGNES de
  liaison : deux colonnes de boutons-mots (mélangées **indépendamment**) + un calque
  SVG de courbes reliant les ancres, dessiné derrière les mots. `bindAppariement(root,
  spec, opts)` **ne passe pas par `tuile-interaction.ts`** (mécanique de tracé propre,
  incompatible avec les trois `kind` du binder mutualisé) — il **réutilise seulement**
  son contrat public `TuileController`/`TuileOptions` (mêmes `onState`/`verify()`/
  **`reponse()`** #391, qui renvoie la variante `TuileReponse` `'appariement'` — liens
  posés dans l'ordre d'affichage de la colonne de gauche, `null` pour un mot laissé sans
  lien) et la tuile `.tuile`, pour rester interchangeable côté runner. Interaction : **tap en
  deux temps** (taper un mot à gauche l'arme, taper un mot à droite trace le lien ;
  retaper un mot relié efface son lien) — fiable au doigt et **nativement clavier**
  (de vrais `<button>`, Entrée/Espace passent par `click`) — et **glisser-déposer en
  appoint** (souris, jamais l'unique voie, SC 2.5.7). `verify()` fige le widget et
  marque chaque lien ✓/✗ (couleur + pastille + trait plein/pointillé, jamais la
  couleur seule). Le SVG est `aria-hidden` (décoratif) : toute l'info de liaison est
  portée par les libellés des boutons + une live region ; les coordonnées sont
  mesurées **relativement au conteneur** (indépendantes du défilement) et un
  `ResizeObserver` les recalcule au redimensionnement/zoom (SC 1.4.4/1.4.10). Réutilisé
  tel quel par `lecon-appariement.ts` (runner de leçon) et, depuis #466, par la révision
  (`revision.ts`) — plus de repli en champ texte pour cette dernière.
- **`clic-mot-interaction.ts`** (#466) — **3ᵉ widget d'interaction mutualisé**, aux côtés
  de `tuile-interaction.ts` et `appariement.ts` : sélectionner un ou plusieurs mots d'une
  phrase répondant à une consigne. Extrait du runner `lecon-clic-mot.ts` pour être
  réutilisé à l'identique par la révision. Point d'entrée `bindClicMot(root, spec, opts) →
  ClicMotController` : remplace le placeholder `[data-tuile-mount]` par la phrase
  cliquable (mots en `<button>`, ponctuation en `<span>` inerte) + une live region ;
  sélection **multiple réversible** tant que non figée, notifiée via `opts.onState`.
  `verify()` fige le widget, compare l'ensemble sélectionné à `cibleIndices` par
  **égalité d'ensembles exacte**, marque ✓/✗ (mot-cible non choisi révélé en vert doux),
  annonce le verdict dans la live region et renvoie la justesse ; `selected()` expose les
  indices choisis pour le journal d'erreurs (#391). L'annonce live énonce « La bonne
  réponse : … » **sauf** si l'exercice déclare `explicationNommeCible` (#436) — son
  explication nomme déjà les mots, l'annoncer en plus les ferait entendre **deux fois** ;
  le drapeau vient de la **donnée** et est **ignoré** s'il n'y a pas d'explication à dire
  (la réponse est alors annoncée : jamais de repli silencieux). Consommé par `lecon-clic-mot.ts`
  (runner de leçon) et par la révision (`revision.ts`, #466). **Cible multiple** (#436) :
  les aria-labels énoncent alors l'**appartenance à la réponse** (« ce mot faisait partie
  de la réponse : les noms ») au lieu d'accorder la phrase avec `cibleLabel` — celui-ci
  est au pluriel dès que la cible l'est (tous les noms / déterminants d'une phrase au
  CE2), et la cible peut compter **plus de deux** mots.
- **`segment-mot-interaction.ts`** (#716) — **4ᵉ widget d'interaction mutualisé** :
  délimiter dans une phrase un **segment de mots contigus** par ses **deux bornes**.
  Même contrat que le précédent (`bindSegmentMot(root, spec, opts) →
  SegmentMotController`, `verify()` + `selected()` + `onState`), donc le runner
  `lecon-clic-mot.ts` et la révision montent l'un ou l'autre selon le drapeau
  `segment` de l'exercice, sans rien changer à leur après-coup (journal, score,
  révélation, XP). Classes préfixées `lseg` ; `#lsegReset` (« Recommencer ») et le
  bouton « Écouter » sont placés **avant** les mots dans le DOM, donc avant eux au
  Tab. Taper un mot pose une borne ; taper un second **ferme le bloc**, bornes et
  intermédiaires compris ; taper encore **repart** d'une nouvelle borne ; retaper sa
  propre borne l'annule. `selected()` exclut la ponctuation que le bloc enjambe.
  - **Le geste n'est pas un glissement**, et c'est le point de conception. Le
    glissement existe pourtant (`ortho-atelier.ts`) : il ne tient que parce qu'un mot
    est sur **une** ligne en `nowrap`, avec un calcul à une dimension (`clientX`). Une
    phrase passe à la ligne ; le doigt suivrait un trajet en L au-dessus d'une zone
    vide, et un décrochage (`pointercancel`) annulerait tout sans explication. Deux
    frappes se calculent sur des **indices de tokens** : le retour à la ligne n'existe
    pas pour elles. Conclusion posée séparément par `designer-ux-enfant` et
    `specialiste-troubles-apprentissage`.
  - **Écarté : ajuster la borne la plus proche** quand l'enfant retape un mot. Règle
    invisible, fondée sur une distance que rien à l'écran n'explique.
  - **Le ruban continu ne vient pas de `box-decoration-break: clone`** — proposé, mais
    inapplicable : cette propriété ne concerne qu'un élément **fragmenté** sur
    plusieurs lignes, or chaque mot est un `<button>` distinct. La continuité vient de
    `column-gap: 0`, l'espace inter-mots étant porté par le **padding** ; deux fonds
    voisins se touchent alors, et le retour à la ligne produit une bande par ligne.
    Effet de bord voulu : ce padding agrandit la cible tactile, là où un mistap ne
    coûte pas un mot coché en trop mais une **borne** déplacée, bien moins visible.
- **`phrase-mots.ts`** (#716) — le **substrat commun** aux deux widgets ci-dessus :
  découper la phrase en boutons-mots + ponctuation inerte (`phraseMotsHTML`) et poser
  un verdict sur un mot (`marquerMot` : classe d'état + pastille ✓/✗ + `aria-label`).
  Ce qui reste chez chaque widget, délibérément : la **formulation** des libellés — un
  mot faux se dit « ce n'est pas le verbe conjugué » chez l'un et « ce mot ne fait pas
  partie du groupe » chez l'autre.
  - **Rejet écrit** : la ligne d'**égalité d'ensembles exacte** est dupliquée entre les
    deux `verify()`, et elle y reste. Deux lignes triviales, dans deux fonctions dont
    tout le reste diverge (l'état source n'est pas le même : un `Set` coché à la main
    d'un côté, un intervalle de l'autre) — l'extraire ajouterait une indirection pour
    un gain nul. Ne pas le re-remonter.
- **`lecon-qcm.ts`** — runner **QCM d'une leçon** (#69) : « une question à la
  fois », **feedback immédiat**, barre de progression, **sans chrono** ; enregistre
  via `recordLessonRun` (parité avec la saisie). Réutilise les composants `.sprint-*`.
  Affiche le champ optionnel **`explication`** de l'exercice QCM après la réponse
  (#110 : critère de substitution des homophones). La révision la montre aussi, après une
  erreur ou un « Je ne sais pas » (#756 : elle ne l'affichait jamais, `QuestionRevision`
  ne la portait pas) ; elle n'entre pas dans l'annonce, comme ici (#505). Plusieurs **variantes de
  présentation** : consigne renforcée (#203, `consigne-renforcee.ts`), boutons-symboles
  de ponctuation (#204, `ponctuation-view.ts`), choix riches cliquables (#200,
  `choicesView`).
  **Énoncé à gras d'un seul bloc (#757)** : `.sprint-q` (`.rev-q` en révision, `.bp-enonce` au
  bilan guidé) est un flex ;
  un énoncé à `**gras**` y devenait trois blocs (le texte avant le `<strong>`, le gras, la
  suite), chacun passant à la ligne de son côté à 360 px. `enonceEcranHTML` (`core/items.ts`)
  pose le champ à son `@` et, dès que `enonceTexte` a produit un `<strong>`, enveloppe le
  tout dans un seul `<span class="enonce-bloc">`. Automatique, sans drapeau dans la donnée ;
  un énoncé sans gras garde exactement son HTML, sauf un champ suivi de son unité, groupé
  avec elle (`poserChamp`, #758, cf. [Core](core.md)). Appelé par le runner QCM, par la révision
  (QCM et saisie) et par le bilan guidé (`.bp-enonce`, QCM et saisie). Écran seulement : le papier garde `enonceTexte` nu.
  **Rejet écrit (#757, relecteur-accessibilite)** : la leçon « Remplace le complément par un
  pronom » n'a pas d'écoute choix par choix (`ttsItems`). À l'oreille, certains distracteurs
  s'éliminent seuls (« la obéit »), ce qui viderait la tâche ; la consigne et l'énoncé
  restent lus.
  **Point mort, non actif (#501)** : le feedback (« La bonne réponse était … ») construit
  `String(q.item.answer)` puis `mathInline(...)` **sans** passer par `formatReponseRevelee`
  (`core/nombres.ts`) — un contournement réel de la règle de #501, mais qu'aucune leçon QCM
  n'atteint aujourd'hui : sur les banques QCM numériques inspectées (`ordre-grandeur.ts`,
  `decimaux.ts`, `decimaux-ecritures.ts`, `aire-perimetre.ts`, `angles.ts`, `division.ts`,
  `duree-ecoulee.ts`), les choix décimaux sont déjà pré-formatés à la virgule **à la source**
  (« 0,1 », `` `${ent},5` ``…) et les entiers restent petits (aires de quadrillage, degrés,
  durées) — aucun ne franchit 10 000. Règle pour la suite : la première leçon QCM à produire
  une réponse numérique ≥ 10 000 ou un décimal non pré-formaté devra faire passer ce chemin
  par `formatReponseRevelee`.
- **`lecon-qcm-multi.ts`** (#253) — runner **QCM multi-sélection** d'une leçon
  (« coche TOUTES les propriétés qui s'appliquent ») : une figure codée + **exactement 4**
  affirmations en **boutons-toggles** (`<button aria-pressed>`, case carrée ☐/☑ décorative,
  **toute la ligne** cliquable) empilés pleine largeur (`.sprint-choices--pile`). Bouton
  **« Valider »** désactivé tant que 0 case cochée (hors variante liste, ci-dessous) ; **correction TOUT-OU-RIEN** (juste ⇔
  toutes les bonnes cochées ET aucune mauvaise) contre la liste **stockée** `correctes` de
  l'`Exercise` `type: 'qcmMulti'` (jamais recalculée). **Feedback 4 états** dédié
  (`.lqcm-multi-choice.is-hit`/`.is-missed`/`.is-false`, jamais recyclé de
  `.sprint-choice`) + badge global ambre/vert + synthèse ; ordre des propositions **stable**
  (a11y dyspraxie). Tour de **6 questions** (anti-empilement d'étoile). Routé par `runLecon`
  quand le mode produit un `qcmMulti` ; parité `recordLessonRun` ; TTS via
  `bindConsigneTts`/`bindItemTts`. Utilisé par la leçon `geo-cm1-figures-proprietes` en
  **mode non recommandé** (le mode recommandé reste un vrai/faux mono-réponse sur `lecon-qcm.ts`).
  **Variante LISTE À COCHER** (#802, `math-multiples-2-3-5`), portée par la **donnée** : l'`Exercise`
  porte `liste` (cf. [Core](core.md), `ListeACocher`) et le runner change alors de forme,
  sans autre branchement. **6 à 8 nombres** en **tuiles** (`.lqcm-multi--tuiles`) au lieu de
  4 affirmations, de **zéro à tous** à cocher ; **zéro coché est une réponse** : le bouton
  (« Vérifier ») est **actif dès l'affichage**, sans confirmation (elle ferait deviner
  qu'« aucun » est suspect), et une ligne fixe sous la grille rappelle qu'il peut n'y en avoir
  aucun (`LIGNE_COMBIEN`). La correction sépare **oublis** et **cochés à tort**, chacun avec sa
  preuve stockée (`corrigerListe`, `core/qcm-liste.ts`) ; pas de haut-parleur par tuile (lire
  « 39 » n'aide pas, la consigne lue suffit). Le journal reçoit **une entrée par nombre en
  cause** (`erreursListe`, `core/erreur-representation.ts`), en jeu libre comme en séance
  partagée. Hors runner (fiche, bilan, révision, lien partagé), le crochet
  `ExerciseType.repliListe` ramène la liste à une question oui/non sur un nombre.
  **Rejets écrits (#802, relecteur-accessibilite, variante liste)** : (1) la légende de tuile
  (`.lqm-legende`) reste à 14 px : une tuile fait environ 105 px de large à 360 px d'écran et
  « coché à tort » doit tenir sur une ligne ; la légende double le picto et la ligne de
  preuve, elle n'est pas la seule porteuse du sens ; (2) le verdict lu « Ce n'est pas ça. »
  devant des oublis seuls, plus dur que le badge visible « Presque ! Regarde bien. », est le
  verdict commun de tous les runners (`verdictKo`, #505) : l'adoucir pour cette seule variante
  créerait un écart ; un changement de ton se décide pour tous les runners à la fois.
- **`lecon-tuiles.ts`** — runner **tuiles** d'une leçon de numération (#98) : même
  forme « une question à la fois » que le QCM, mais l'enfant **pose une tuile**
  (signe/nombre) dans l'emplacement par **tap ou glisser-déposer** ; parité
  `recordLessonRun`. Runner d'écran dédié (routé par `runLecon` quand le mode produit
  un `tuilesNombre`) — **n'altère pas** le moteur de tuiles de l'orthographe.
  Délègue l'interaction à `tuile-interaction.ts` (#345, `kind: 'tuile'`).
- **`lecon-ordre.ts`** — runner **« ranger une suite »**, partagé par l'ordre
  alphabétique (#108, vocabulaire) et l'**ordre des nombres** (#448, numération CE2
  `num-ranger` — croissant/décroissant tiré par question). Le runner est **agnostique de
  ce qu'on range** : la `nature` de l'exercice (`'mots'` par défaut / `'nombres'`)
  n'accorde que la **formulation** (consigne du widget, type d'aide `ordre` vs
  `ordreNombres`, aria-labels des tuiles).
  Même forme « une question à la fois » : l'enfant
  **tape** une tuile du bac → elle se place dans la prochaine case **numérotée**
  de la rangée-réponse ; **taper** une tuile posée la renvoie au bac (les suivantes
  se re-tassent) ; glisser-déposer du bac vers la rangée en appoint. Feedback
  immédiat case par case (✓/✗) + bon ordre montré ; parité `recordLessonRun`. Routé
  par `runLecon` quand le mode produit un `tuilesOrdre`. Interaction validée côté
  UX enfant (tap fiable au doigt, drag en appoint). Délègue l'interaction à
  `tuile-interaction.ts` (#345, `kind: 'ordre'`).
  **Diagnostic de l'inversion** (#448, avis `pedagogue-primaire`) : quand la suite posée
  est l'**exact inverse** de la suite attendue, le runner ajoute un message ciblé
  (`messageInversion`, pur et exporté ; `.lord-inverse`) — au CE2 l'erreur typique est un
  **réflexe de sens** (« du plus petit au plus grand » par habitude) et non une erreur de
  comparaison, et les deux ne s'aident pas de la même façon. Le message s'**ajoute** à la
  révélation du bon rangement (`.lqcm-ko strong`, en vert, jamais supprimée : c'est l'information
  la plus utile, et la spec e2e y lit le sens tiré), et l'inversion **reste journalisée**
  comme toute autre erreur. Accordé à la `nature` : sens explicite pour des nombres,
  renvoi à l'ordre alphabétique pour des mots.
- **`lecon-tri.ts`** — runner **« ranger par thème »** d'une leçon de vocabulaire
  (#114, champs lexicaux). « Une question à la fois » : l'enfant trie des
  tuiles-mots **fournies** dans **deux colonnes-thèmes** par **tap en deux temps**
  (taper une tuile la sélectionne, taper une colonne l'y dépose) ou glisser-déposer ;
  **taper** une tuile posée la renvoie au bac. Feedback immédiat tuile par tuile
  (✓/✗) + bon classement montré ; parité `recordLessonRun`. Routé par `runLecon`
  quand le mode produit un `tuilesTri`. Calqué sur `lecon-ordre.ts`. Délègue
  l'interaction à `tuile-interaction.ts` (#345, `kind: 'tri'`).
- **`lecon-tableau.ts`** — runner **« tableau de conversion »** d'une leçon de
  mesures (#394, 2ᵉ mode de longueurs/masses/contenances, jamais les durées) :
  « une question à la fois », l'enfant remplit **une case par chiffre** (colonnes
  `TableauColonne[]` de l'exercice, tête à 2 chiffres déployée en 2 cases) via un
  **pavé de chiffres externe** dédié (jamais de clavier natif ni de tap direct dans
  une case étroite) — case active surlignée, **avance automatique**, navigation
  clavier ← →, « Vérifier » **actif dès l'apparition de la question** et jamais
  désactivé ; corrigé **case par case** (comme la grille posée), sur les seules cases
  que la question exige (voir « Ce que le tableau exige » ci-dessous). Colonnes de transit (unité non étudiée au
  niveau) signalées par un en-tête démoté + case en pointillés (jamais
  grisées/désactivées), et une virgule fixe insérée par l'app pour les paires
  décimales CM1 (`virguleApres`). Parité `recordLessonRun` (XP/étoiles) et aide
  contextuelle (`core/aide.ts`/`aide-exercice.ts`, type `tableau` — `tableauVirgule` en
  mode « virgule » #711 lot 4, l'aide suit le MODE et non le runner : placer la virgule
  n'est pas un geste de plus dans le même tableau, c'est une autre question posée à
  l'enfant) comme les
  autres runners dédiés. Routé par `runLecon` quand `generate(mode).type ===
  'tableauConversion'` ; n'a de sens qu'en complément du mode `saisie`
  (`ui/navigation.ts` propose les deux via `ModeOption`), jamais en remplacement.
  **3ᵉ mode « virgule » (#711 lot 4, CM1 only, `ex.virguleLibre`).** Même écran, même
  correction case par case ; ce qui change : c'est l'enfant qui pose la virgule, à la
  frontière de colonne qui suit la case ACTIVE, via un **12ᵉ bouton du pavé**
  (`data-pave="virgule"`, aria-label « Placer la virgule ») — jamais entre les deux
  chiffres d'une colonne de tête (`virguleCase` est toujours la DERNIÈRE case d'une
  colonne). Une pression au même endroit la retire ; le curseur n'avance pas après la
  pose (elle marque un bord, pas une case). Chaque frontière de colonne porte un
  **emplacement visible** (`.tc-fente`) tant qu'aucune virgule n'est posée — la virgule
  attendue se voit avant toute vérification (avis specialiste-troubles-apprentissage).
  Une virgule non posée n'empêche plus de vérifier : c'est une erreur de virgule comme
  une autre, dite par le même canal.
  **Correction dissociée** (avis pedagogue-primaire / specialiste-troubles-apprentissage) :
  la virgule porte son propre verdict (`.tc-fente--juste/--fausse`, + l'emplacement
  ATTENDU montré après une erreur), distinct de celui des cases — des chiffres tous
  justes ne se repeignent pas en rouge pour une virgule seule fausse, et le feedback le
  dit explicitement (« Tes chiffres sont bons. »). Le clavier physique répond aussi à
  `,` et `.` (le point autant que la virgule : c'est le séparateur décimal d'un pavé
  numérique physique).
  **REJETS ÉCRITS (#711 lot 4)**, pour que le prochain relecteur ne les re-remonte pas :
  - **glisser-déposer la virgule** — charge motrice trop fine pour du CM1, et contraire
    au parti pris du runner où tout passe par un gros bouton qu'on presse ;
  - **une zone tapable entre deux colonnes** — l'écart inter-colonnes fait 12 px, le
    porter à une cible de 44 px suppose de mordre sur les cases voisines, qui sont
    elles-mêmes des boutons : contrainte géométrique dure, pas un réglage de style ;
  - **une pastille sur le bouton virgule tant qu'aucune n'est posée** — sous la règle
    retenue la virgule est attendue sur TOUS les items du mode, donc la pastille serait
    permanente et muette ; sous toute autre règle, elle dirait que la réponse est
    décimale ;
  - **étendre la cascade du bouton « effacer » pour qu'elle traverse aussi la virgule**
    — le va-et-vient sur le bouton virgule suffit à corriger ; faire dépendre
    l'effacement d'un chiffre de la présence d'une virgule ajoutait un état à comprendre
    pour un gain nul ;
  - **poser la virgule entre les deux chiffres d'une colonne de tête** — une tête à deux
    chiffres est un artefact de la tranche fixe (elle encaisse les valeurs jusqu'à 20),
    pas un objet de classe : y autoriser une virgule inventerait une erreur qui n'existe
    pas au tableau noir.
  **Réponse révélée mise en forme (#501)** : les six sites qui affichent ou journalisent la
  réponse (feedback, résumé annoncé, ligne de révélation, annonce, deux entrées de journal)
  partagent désormais une variable unique `attendueTexte` — `` `${formatReponseRevelee(ex.answer)}
  ${ex.answerUnit}` `` (`core/nombres.ts`). Ce runner franchissait le seuil de groupement **par
  construction**, contrairement à `lecon-qcm.ts` ci-dessus : les paires CM1 km→m / m→mm / L→mL
  (`maxBig: 20` × facteur 1000) produisent 11 000 à 20 000 — avant le correctif, « 20000 mL »
  s'affichait brut à l'écran et dans le journal encadrant.
  **Mise en page selon la place (#711 lot 3)** : deux enveloppes neutres (`.tc-zone`,
  `.tc-colonne-tableau`) en `display: contents` — donc sans effet en portrait — deviennent en
  **paysage bas et large** une rangée « tableau | pavé », ce qui sort les 248 px du pavé de
  l'axe vertical. Les plafonds de largeur sont relevés **pour ce seul runner** (`.sprint`, et
  `.sheets` via `:has`), assez pour que les sept colonnes tiennent sans défilement dès qu'un
  écran a la place. Le hors-champ restant, en portrait, est signalé — voir « Un contenu qui
  déborde doit dire qu'il défile » plus bas.
  **À vérifier sur appareil réel, non mécanisable** : `display: contents` a longtemps fait
  disparaître les descendants interactifs de l'arbre d'accessibilité sous WebKit (avant
  Safari 15.4). Les deux enveloppes enrobent des boutons (cases, pavé), et la seule
  configuration où elles cessent d'être neutres est le paysage bas et large — qu'aucune
  spec Playwright (Chromium) ne couvre. À passer au lecteur d'écran sur un iPad ou un
  iPhone tenu à plat avant de considérer le rendu paysage acquis.
  **Cadrage sur la question (#711 lot 5).** À chaque nouvelle question, le cadre défilant
  (`.tc-wrap`) s'ouvre sur l'INTERVALLE de la question (colonne de l'unité donnée à colonne de
  l'unité demandée, intermédiaires comprises), au lieu de sa première colonne. Quand
  l'intervalle ne tient pas dans le cadre, il s'aligne sur l'unité DONNÉE, côté du sens de
  remplissage. Le runner mesure (`offsetLeft`, `clientWidth`), `core/tableau-cadrage.ts`
  (`scrollPourCadrer`) décide. Recalculé par un **`ResizeObserver` sur le cadre**, pas par
  `window.resize` : une barre d'adresse mobile qui se replie émet un `resize` sans que la
  largeur change et effacerait le défilement fait à la main ; l'observateur, lui, voit aussi
  le zoom texte. Le cadrage vaut partout (nul quand le tableau ne déborde pas). Le SCSS du lot,
  lui, est confiné aux petits écrans et à ce seul runner : le cadre sort de la gouttière de la
  scène, les en-têtes de colonne se resserrent (8 → 6 px).
  **Ce que le tableau exige (#711 lot 5) — la règle de correction.** Un tableau de
  conversion **n'exige plus toutes ses cases**, et « Vérifier » n'attend donc plus un tableau
  complet. Seule la **zone obligatoire** compte : de la colonne du premier chiffre non nul
  de la donnée jusqu'à la plus lointaine des colonnes « unité donnée » et « unité demandée »
  (`zoneObligatoire`, `core/tableau-verdict.ts`). Dans la zone, une case vide est fausse.
  Hors zone, **vide et zéro sont tous deux justes** (jamais un ✗). Le cas qui décide : sur
  « 60 mm = ? cm », le `0` des mm est obligatoire (chiffre de la DONNÉE, qui dit 60 et non 6),
  alors que les zéros des km aux dm ne le sont pas. Une case laissée vide hors zone n'a ni ✓
  ni ✗ (`neutre`). Quand la seule erreur est un oubli dans la zone, le retour le nomme
  (`noteOubli` : « Tes chiffres sont bons, mais il en manquait un : pour 60 mm, il fallait
  écrire 6 dans les cm et 0 dans les mm. »). Le journal encadrant distingue le vide exigé (`_`)
  du vide toléré (`0`) via `saisiesPourJournal`.
  **REJET ÉCRIT — la taille des cases (40 × 46 px).** Elle est sous le repère de confort de
  44 px pour un doigt d'enfant, et un relecteur le remonte à chaque passage sur cet écran.
  Ce n'est ni causé ni aggravé par #711 (le critère 14 de l'issue ne demande que de ne pas
  les rétrécir, et l'e2e le tient) ; c'est au-dessus du plancher normatif de SC 2.5.8
  (24 px) ; et l'agrandir coûterait de la largeur au seul écran du dépôt qui en manque déjà.
  Le constat est consigné dans le « hors périmètre » de #711 depuis le cadrage. À rouvrir
  comme un sujet à soi, pas au détour d'une PR de rendu.
- **`lecon-appariement.ts`** (#392) — runner **« appariement »** d'une leçon de
  vocabulaire, « une manche à la fois » (5 manches). `genManches` privilégie
  **`ExerciseType.generateSession`** quand la fabrique l'implémente (session entière
  tirée **sans remise**, garantie portée par la fabrique — cf.
  `data/francais/familles.ts:tirerSessionAppariement`, [Contenu &
  leçons](contenu-et-lecons.md)) ; repli historique sinon (`generate()` en boucle,
  dédupliqué au mieux sur l'ensemble des mots de gauche). Délègue l'interaction au widget mutualisé
  `ui/appariement.ts` (tap en deux temps + glisser en appoint). **Feedback différé** :
  le bouton « Vérifier » fige chaque lien (✓/✗) et révèle les bonnes paires en TEXTE
  sous le widget en cas d'erreur ; parité `recordLessonRun`. Structure calquée sur
  `lecon-tri.ts`. **Exclu du sprint** (`isPairingLesson`, comme la posée/l'ordre/le
  tri/le problème), avec un **repli texte** en bilan/fiche (`genLessonItem` : l'**énoncé de
  la manche**, puis une paire tirée au sort → « **quel mot va avec X ?** » en gras).
  Le repli fournit un `parle` **sans astérisques** (gate `tts-balisage-gate`, cf. [Tests](tests.md)).
  L'énoncé est repris en tête depuis #731 : hors du widget, le mot de gauche est servi seul,
  et « quel mot va avec « le » ? » n'a alors **pas de réponse** (« le » peut être un
  pronom) ; la question de la manche porte le contexte qui manque (le groupe pour #731, la
  consigne de la tâche pour les familles de mots). **En révision**, c'est le **vrai widget**
  `appariement.ts` qui est monté, comme en leçon (#466). Aide contextuelle **choisie sur la
  1re manche** (`aideDuGeste`, #272) : `'appariement'` par défaut, `'appariementEtiquettes'`
  quand `colonneDroite === 'etiquettes'` (#731).
- **`lecon-probleme.ts`** — runner **« Résolution de problèmes »** (#199), un
  problème à la fois. L'énoncé (`Exercise` `type: 'probleme'` : `enonce`, `etapes[]`,
  `parle`, `figure?` #95) reste visible avec **son bouton « Écouter »** (#42, `data-tts` = `parle`) ;
  **une** sous-question (problème simple) ou **deux** (problème à deux étapes —
  l'item multi-`@` arbitré par l'issue : sous-questions affichées d'emblée, étape 1 =
  intermédiaire, étape 2 = réponse finale). Chaque étape a sa réponse numérique
  (`data-answer`), corrigée indépendamment ; problème réussi si **toutes** ses étapes
  le sont. Parité `recordLessonRun`. Routé par `runLecon` via `generate(mode).type ===
  'probleme'` — **aiguillage sensible au mode** (#95) : un type mono-mode passe `mode`
  `undefined` et garde son comportement d'origine. Réponse **révélée** en cas d'erreur
  en **écriture à virgule française** (#255 : quatre leçons ouvrent des réponses
  décimales au CM1 — un entier reste inchangé). **Réutilisé en multi-mode** par la
  leçon de **division avec reste** `math-div-reste` (#95) : mode `saisie` = `probleme` à
  deux sous-questions (quotient + reste), mode `qcm` via `lecon-qcm.ts` ;
  `runLeconProbleme(id, mode?)` transmet le mode à la génération, et le runner adapte ses
  libellés via **`ExerciseType.probLexique`** (« Calcul » au lieu de « Problème », badge
  « Étape » masqué) — le lexique par défaut préserve les libellés #199. Même charpente
  (deux sous-questions, `probLexique`) pour la sœur **CM1** « division euclidienne »
  `math-division-euclidienne` (#251) et pour la **durée écoulée CM1** `mes-duree-ecoulee`
  (#252) : les trois leçons partagent la fabrique `deuxSousQuestionsType(...)`, désormais
  dans le module **`data/maths/_probleme-deux-sous-questions.ts`** ; seuls le libellé de
  saisie, les générateurs et le niveau diffèrent. Le runner rend aussi le champ optionnel
  **`probleme.explication`** après la réponse (stratégie du « pont » de la durée écoulée,
  #252 ; absent = feedback inchangé, comme pour la division).
  Les énoncés sont **générés par gabarits** (structures de Vergnaud) dans
  `data/maths/problemes.ts` : positions d'inconnue variées, pièges « mots-clés »
  loyaux et minoritaires, calibrage CE2 (additifs ≤ 1000, multiplicatifs dans les
  tables, division exacte). **Catégorie `math-problemes`**, **exclue du sprint**
  (`isProblemeLesson`, comme la posée). Repli texte (énoncé + question finale) via
  `genLessonItem` pour le **bilan / la fiche** — **en révision**, le board complet est
  monté (énoncé + toutes les sous-questions + brouillon), corrigé étape par étape via
  **`corrigerEtapesProbleme`** (exportée avec la constante **`PROB_STATUS_HTML`**, live
  region du verdict) : deux exports **partagés** avec ce runner et consommés par
  `revision.ts` (#466), qui mutualisent la correction et l'annonce a11y du verdict entre
  la leçon et la révision. La **question finale en gras** passe par la convention `**…**`
  rendue par `enonceTexte` (`core/items.ts`).
- **`lecon-clic-mot.ts`** (#259, #437, #436) — runner **« Clique sur le mot »**, une
  phrase à la fois, **agnostique de la notation grammaticale ciblée** : il consomme
  `consigne`, `explication`, `cibleIndices` et le `cibleLabel?` optionnel de
  l'`Exercise` `type: 'clicMot'` (`data/francais/grammaire-clic-mot.ts`), sans rien
  savoir du verbe/déterminant/pronom/etc. visé — 10 leçons le partagent (verbe, natures
  CE2 et CM1, groupe nominal #716 et compléments du verbe #757 ; les trois dernières ciblent
  un SEGMENT plutôt qu'un ensemble de mots, cf. [Contenu &
  leçons](contenu-et-lecons.md)). L'`Exercise`
  porte `tokens[]` (la phrase mot à mot), `cibleIndices[]` (l'ensemble EXACT des
  indices-cibles, **stocké** à la génération, **adjacents ou non**), `consigne`,
  `explication`, `parle`. Chaque MOT est un `<button>` cliquable, la **ponctuation** un
  `<span>` inerte (`estPonctuation`). **Sélection multiple réversible** (`.is-selected`,
  aucune correction au 1er tap) ; « Vérifier » (désactivé tant qu'aucun mot n'est choisi)
  compare l'ensemble sélectionné à `cibleIndices` par **égalité d'ensembles exacte** —
  cible multi-mots adjacente (verbe au passé composé, 2 mots) OU **non adjacente**
  (« ni…ni », sujet composé « Paul … Léa » en sautant « et », **tous les noms /
  déterminants** d'une phrase au CE2 : jusqu'à 3 mots). Feedback différé : mots
  marqués `.correct`/`.wrong` + pastille ✓/✗, **bon(s) mot(s) révélé(s)** dans la phrase
  (`.is-cible`, vert doux) même en cas d'erreur, `explication` sous la phrase ; chaque
  mot marqué `.correct` reçoit un flash `reussite-flash` (par mot, pas conditionné à un
  sans-faute global). Les aria-labels de correction nomment la cible via `cibleLabel`
  (repli générique « la bonne réponse » si absent) ; cible **multiple**, ils énoncent
  l'appartenance à la réponse (le libellé peut être au pluriel, cf.
  `clic-mot-interaction.ts`). L'annonce live (`#lclicStatus`), le **repli fiche/bilan** et le
  **journal d'erreurs** énoncent une cible non contiguë via `libelleCible` (source unique) :
  **énumération française** — « Paul et Léa » à deux mots, « cour, enfants et ballon » à
  trois (jamais « Paul Léa », « ni ni » ni « cour et enfants et ballon »).
  Consigne **persistante** + **TTS** (`bindConsigneTts`) sur la consigne ET la phrase
  entière, journal via `capterErreur`. **Exclu du sprint** (`isClicMotLesson`), **repli
  texte** en bilan/fiche (`genLessonItem` : phrase → « Recopie ${cibleLabel} : … »,
  consigne neutre valable pour toutes ces leçons ; sur papier, les compléments du verbe
  s'impriment « à souligner », cf. [Logique pure](core.md)) — **en révision**, c'est désormais le **vrai
  widget** de sélection qui est monté, via `clic-mot-interaction.ts` (#466, extrait de ce
  runner pour être partagé) ou, depuis #716, son homologue `segment-mot-interaction.ts`
  selon `Exercise.segment` (cf. bullet ci-dessus). Structure calquée sur
  `lecon-appariement.ts`/`lecon-probleme.ts` (état de module + `lecon-runner-shared.ts`).
  Aide contextuelle dédiée (`monterBoutonAide`/`maybeAutoAide`, type `'clicMot'` ou
  `'segmentMot'` selon le geste — `aideDuGeste()`, choisi sur la 1re question de la
  série, #716 — #272). **Focus rendu à chaque question** (#528) : `renderQuestion()`
  reconstruit tout `#sheets`, donc le « Continuer ▶ » qui portait le focus disparaît et
  le navigateur le rabat sur `<body>` — rien n'annonçait alors la question suivante. La
  consigne porte `tabindex="-1"` et reçoit le focus en `preventScroll` à chaque rendu
  **sauf le premier**, où `demarrerRunner` focalise `#sheets` juste après (à l'ouverture
  de l'écran, c'est tout le contexte qu'il faut annoncer). C'est la **consigne** et non
  `#sheets` parce que plusieurs leçons font varier la TÂCHE d'un item à l'autre
  (déterminant, pronom, adjectif CM1, compléments du verbe) : sans ce rattrapage, un enfant au lecteur d'écran
  répondait à la consigne précédente.
  **Rejet écrit (#757, relecteur-accessibilite)** : les explications de correction des
  leçons de compléments du verbe font 250 à 300 caractères (jusqu'à ~340 avec deux groupes),
  lus d'un trait dans la région live. On ne les tronque pas : le texte reste affiché sous la
  phrase et se relit à volonté, et c'est la preuve entière (phrase déplacée, puis supprimée)
  qui tranche.
- **`lecon-droite-graduee.ts`** (#256) — runner **« Droite graduée »** (placer un
  nombre), une droite à la fois. Consomme l'`Exercise` `type: 'droiteGraduee'`
  (`data/maths/droite-graduee.ts`) : la droite est une **coquille SVG
  `role="radiogroup"`** (`renderDroiteGradueeInteractif`, `core/figures/droite.ts`)
  où chaque graduation est un `radio` (bandes verticales transparentes qui PAVENT
  l'axe → **tap aimanté** sur la graduation la plus proche) ; le repère mobile corail
  est dessiné dans `.dg-repere` (`repereMarkup`). **Sélection réversible** (aucune
  correction au 1er tap) ; « Vérifier » (`#dgVerify`, désactivé tant qu'aucune
  graduation choisie) compare la graduation choisie à `cible`. **Clavier** (WCAG
  2.1.1) : flèches ← → / Début / Fin déplacent le repère de graduation en graduation,
  Entrée valide ; focus visible sur la bande visée. Feedback différé : la coquille est
  remplacée par une **figure statique de RÉVÉLATION** (`renderDroiteGraduee` : repère
  juste en vert plein ; en cas d'erreur, repère de l'enfant en rouge à tête creuse en
  plus), verdict en **live region** (`#dgStatus`), journal via `capterErreur`. **Exclu
  du sprint** (`isDroiteGradueeLesson`), **repli LECTURE** en bilan/fiche/révision
  (`genLessonItem` : droite avec repère à la cible → « Quel nombre est repéré ? »,
  réponse numérique). Aide contextuelle dédiée (type `'droiteGraduee'` #272). Structure
  calquée sur `lecon-clic-mot.ts` (état de module + `lecon-runner-shared.ts`).
- **`sprint.ts`** — mode sprint 5 min (compte à rebours, questions une par une),
  **filtrable** (toutes matières / une matière / une catégorie / **une sélection
  précise de leçons** via `startCustomSprint`, #64) via un écran de
  configuration ; correction par `checkItemAnswer` (numérique ou texte).
  **`startCustomSprint(config, favoriId?)`** (#636) — second paramètre optionnel, pendant de
  `currentFavoriId` côté bilan (`ui/navigation.ts`) puisque le sprint ne passe pas par
  `recordLessonRun` : `sprintFavoriId` (état de module) est transmis à `recordLessonStats`
  par `finalizeSprint`, et c'est lui qui permet à une étape « bilan favori » du programme du
  jour de se cocher sur un favori lancé en mode sprint. **Invariant** : tout site qui pose
  `sprintFilter` pose aussi `sprintFavoriId` (à `null` sauf lancement explicite d'un favori
  enregistré) — sans quoi un sprint ordinaire hériterait de la référence du favori précédent. La
  génération d'une question (`genSprintQuestion`, choix QCM vs saisie) est
  extraite dans `core/sprint-item.ts`, et le compte à rebours dans
  `core/sprint-decompte.ts` (cf. [Logique pure](core.md)) : deux modules purs,
  testables sans DOM.
  **Éligibilité au sprint** (`estEligibleSprintHorsNiveau`, #630 — vit désormais dans
  `core/catalog.ts`, cf. [Logique pure](core.md)) : exclut par TYPE d'item (posée,
  tuiles ordre/tri, problème, appariement, clic-mot, droite graduée — détecté via
  l'étiquette déclarative **`ExerciseType.exerciseKind`**, #348, via les helpers
  `isPosedLesson`/`isOrderingLesson`/`isTriLesson`/`isProblemeLesson`/`isPairingLesson`/
  `isClicMotLesson`/`isDroiteGradueeLesson`) **et** par le flag déclaratif
  **`LessonDef.excludeFromSprint`** (#104) pour une leçon qui produit un item `text`
  ordinaire mais ne convient pas au chrono (figure de découverte, lecture d'énoncé —
  ex. « Je partage »). `lessonsForFilter` (ici) ne fait plus qu'y ajouter le filtre de
  NIVEAU, qui dépend du profil actif. L'écran de config ne compte que les leçons
  **éligibles** (une catégorie entièrement exclue n'est pas proposée). Le réglage de
  profil **« sans pression temporelle »** (#223) masque le minuteur et le score ici et
  bascule la fin en mode doux — détaillé dans la section Accessibilité. **Bouton
  « Écouter » l'énoncé** (#630) : voir la section dédiée plus bas.
  **Validation à VIDE = réponse fausse assumée** (#467) : `sprintSubmit` ne refuse plus
  un champ vide — `sprintAnswer('', true)` la traite comme n'importe quelle réponse
  fausse (révélation de la solution, question comptée, aucun point ni XP), journalisée
  avec le marqueur `sansTentative` (cf. [Espace encadrant](espace-encadrant.md)). Le
  sprint n'a **délibérément pas** de bouton « Je ne sais pas, montre-moi » (un skip
  gratuit sous chrono gonflerait le record sans coût) : valider sans rien écrire EST sa
  sortie de secours pour l'enfant coincé, au même prix qu'une erreur.
  `sprintShowCorrection` affiche alors un rappel neutre (« Pas de réponse cette fois. »,
  `RAPPEL_SANS_REPONSE`) à la place de « Tu as répondu … ». **Refus de saisie**
  (`sprintRefuse`) : subsiste seulement là où un nombre est attendu (`itemEstNumerique`),
  pour une saisie que `saisieEstNombre` (`core/nombres.ts`) ne reconnaît pas comme un
  nombre (« Ce n'est pas un nombre. Corrige ta réponse, puis valide. », ex. « 3- » — un
  caractère parasite du pavé numérique Android) : `sprintAnswer` n'est **jamais appelé** —
  rien n'est corrigé, compté ni journalisé —, la saisie est **conservée** curseur en fin
  (redemander toute la frappe multiplierait les occasions de la rater), le message
  s'affiche dans `#sprintHint` et est annoncé via la région live `#sprintStatus`
  (`sprintAnnonce`), et se cache dès la retouche du champ (`sprintCacheHint`, sur
  l'événement `input`). **Écho de frappe** (`.sprint-input.frappe`) : un bref rebond CSS
  relance à chaque caractère (utile à l'enfant qui regarde le clavier et valide sans
  relire), neutre (aucune couleur, ce n'est pas un verdict) et coupé sous
  `prefers-reduced-motion`.
  **Appoint de la classe précédente (#724)** : `appointDuFiltre(f)` résout, pour le filtre
  courant (aucun pour un favori, sélection explicite), l'ensemble des leçons fragiles via
  `core/appoint-sprint.ts:fragilesSprint` ; `pickSprintDef` tente d'abord `tirerAppoint`
  (probabilité bornée à 15 %, cf. [Logique pure](core.md)) avant la mini-série de matière
  habituelle — une leçon d'appoint tirée sort donc de la série en cours sans la rompre,
  celle-ci reprenant au tirage suivant.
- **`changement-rang.ts`** (#756, styles `changement-rang.scss`) — correction d'un × / ÷
  par 10 ou 100 : tableau avant/après, sens du déplacement, phrase (donnée et texte dans
  `core/changement-rang.ts`). Une seule fonction, **`correctionRangHTML`** : ouvert en
  révision, ouvert pour la première erreur seulement en fiche et en fin de partie du bilan
  guidé, replié derrière « Pourquoi ? » au sprint (`brancherPourquoi`). En révision, « Je
  ne sais pas » le montre aussi, ouvert. La séance partagée ne le montre pas, et garde
  « ✗ → 25 » : sa fiche est figée après vérification et tous ses boutons sont désactivés,
  donc un « Pourquoi ? » n'y serait pas cliquable, et un tableau ouvert sous chaque erreur
  ferait le mur de tableaux que le designer a écarté. Il est masqué à l'impression. Une feuille concernée prend sa marge
  étroite dès le rendu (`reserverPlaceRang`, classe `rang-place`), pour ne pas sauter à la
  vérification.
- **`session.ts`** (#349) — session d'exercice grille : vérification, saisie clavier,
  impression contextuelle (#40). Quatre exports :
  - **`verify()`** — **bloque d'abord** sur toute saisie non vide qui n'est pas un
    nombre là où un nombre est attendu (`itemEstNumerique` + `saisieEstNombre`,
    `core/items.ts`/`core/nombres.ts`) : AVANT même l'arrêt du chrono, les champs
    concernés sont signalés (`signalerSaisiesIllisibles` — teinte d'attention, jamais
    rouge, ce n'est pas une faute mais une réponse illisible ; message rattaché par
    `aria-describedby`, WCAG 3.3.1 ; le premier champ reçoit le focus) et la
    vérification s'arrête là — rien n'est corrigé, rien n'est compté, rien n'est
    journalisé. Un champ **vide** ne bloque pas (ne pas répondre reste permis). Une
    fois les champs corrigés, lit les champs `.ans` du DOM (dont la fusion « H h MM »
    des saisies d'heure, #88), construit une liste de `ScoredInput` (données pures,
    sans référence DOM), délègue le **calcul du score à `core/scoring.ts`**
    (`scoreItems`), puis marque les champs selon les `statuses` renvoyés (✓/✗ +
    révélation de la réponse) et rend le bandeau de résultats et les récompenses.
    Retire aussi l'astuce ci-dessous (`#astuceReponseVide`) : le verdict posé, elle
    n'a plus d'objet et contredirait l'avertissement des 60 % qui invite à remplir.
    Pose enfin, sous chaque grille posée ratée, le lien d'étayage de la notion (#490,
    `poserLiensEtayagePosee`, cf. « Étayage de la notion » plus bas) — jamais sur un
    simple champ texte/numérique.
    **Correction rédigée d'une saisie** (#758) : quand l'item porte `correction`
    (`CorrectionSaisie`, propagée depuis le format `text`), la marque d'un champ faux
    ajoute, sous `✗ → réponse`, la phrase choisie par `texteCorrection`
    (`core/correction-saisie.ts` : texte ciblé si la saisie vaut une erreur prévue,
    sinon texte général ; rien pour un champ vide), fractions empilées par `mathInline`,
    style `.correction-saisie` partagé avec la règle romaine (#717). Elle est dans la
    marque que le champ référence par `aria-describedby` : le lecteur d'écran l'entend
    avec la bonne réponse. **Surfaces (arbitrage du 29/12/2026)** : la fiche d'une leçon
    (`session.ts`) et la révision (`revision.ts`, sous le verdict d'une saisie fausse, via
    l'option `extra` de `gradeErreur`) seulement. Le **sprint**, la **séance partagée** et
    le **bilan guidé** (complet, express et personnalisé, #777) gardent la révélation
    seule : la séance partagée
    appelle `marquerChamps` sans l'option `correctionRedigee`, et la correction n'y fait
    que voyager dans le lien (schéma de `core/partage/exercices.ts`), sans être affichée.
    **Mise en page (#758, relectures)** : la correction est en 14 px, ses fractions à la
    taille du texte (`.frac` à `1em`, comme dans `.lqcm-expl`). Le champ et son unité
    étant groupés (`.champ-unite`, cf. [Core](core.md), `poserChamp`), une marque qui
    porte une correction passe sous eux, sur toute la largeur (`order: 1`,
    `flex-basis: 100%`) : la phrase de 34ch repoussait sinon l'unité loin du champ. En
    révision, le paragraphe (`#revExpl`) décrit « Continuer ▶ » par `aria-describedby`,
    sans seconde région live (le focus y part après le verdict).
    **Rejet écrit (#758, relecteur-accessibilite)** : « un quart (1/4) » est lu « un quart
    (un quart) » au lecteur d'écran, comme « la moitié (un demi) ». Redondance acceptée :
    les deux écritures servent à l'œil.
    **Verdict annoncé au lecteur d'écran** (#717, `annoncerVerdict`) : valider une
    fiche ne produisait jusque-là aucune annonce (les ✓/✗ et le bandeau sont posés
    sans `aria-live`). Une région `role="status"` unique (`#verdictAnnonce`, créée
    vide puis remplie au tour suivant) énonce une **synthèse**, pas un verdict par
    champ (une fiche porte jusqu'à vingt réponses) : le score, les réponses **vides**
    dites à part (`total` ne compte que les réponses données, cf.
    [Accessibilité](../reference/accessibilite.md)), la présence de réponses révélées
    et l'avertissement des 60 %. Le détail reste atteignable champ par champ :
    chaque champ corrigé porte `aria-invalid`, et un champ faux relie sa marque
    (`✗ → réponse`) par `aria-describedby`. La région est un enfant **direct de
    `<body>`**, marquée `data-annonce-persistante` : `lockBackground`
    (`ui/modal-a11y.ts`) l'épargne alors qu'il inerte tout le reste à l'ouverture d'une
    modale de récompense — sans quoi l'annonce serait muette précisément quand l'enfant
    vient de tout réussir. Cf. la checklist a11y correspondante dans
    [Accessibilité](../reference/accessibilite.md).
  - **`afficherAstuceReponseVide()`** (#467) — pose en tête de `#sheets` un message
    **découvrabilité** du droit de laisser une réponse vide (« Tu ne sais pas quoi
    répondre ? Tu peux laisser la réponse vide et continuer. ») : la fiche/le bilan en
    saisie tolèrent déjà un champ vide (neutre à la correction, essai compté dès 60 %
    de champs remplis), mais rien ne le disait — un enfant pouvait se croire obligé de
    tout remplir et rester bloqué sans autre issue que d'abandonner la séance. Posée
    par `afterStart` (`ui/navigation.ts`), donc lue AVANT le blocage, sur tous les
    écrans à champs qui y passent (leçon en saisie, bilan express/complet, reprise des
    erreurs). Information, pas alerte (ni `role="alert"` ni teinte `--warn`), **non
    collante** (contrairement à `.verify-hint`) et **`screen-only`** (le markup de
    fiche est partagé avec l'impression). **Volontairement sans `data-tts`** — choix
    du mainteneur : `bindConsigneTts` lit le **premier** `[data-tts]` de l'écran en
    lecture auto, et l'astuce placée en tête volerait cette lecture à la vraie
    consigne de l'exercice ; elle reste donc **inaudible** par le bouton « Écouter »,
    contrairement au reste des consignes (#42). Posée **dans** `#sheets` (pas en frère,
    comme `#resultBanner`) : elle est ainsi capturée par l'instantané de reprise
    (`captureResume`) et réapparaît à la reprise d'une fiche interrompue, qui ne
    repasse pas par `afterStart`.
  - **`printAll()`** / **`printScope(scope)`** — impression contextuelle (#40) : chemin A
    imprime l'écran courant vierge (le CSS print met `.ans` en transparent) ; chemin B pose
    un périmètre que `beforeprint` rend via `buildPrintableDOM(scope)`. Le 🖨 de la barre
    n'apparaît qu'en exercice (drapeau `print` de `setToolbar`).
  - **`initSession()`** — câble les cinq écouteurs délégués globaux (effacement du marquage
    sur `input`, navigation clavier `keydown` ×2, impression `beforeprint`/`afterprint`).
    **Appelée une fois par `main.ts/wireDOM()`** (comme `installVisiblePasswordReveal`,
    `installGroupedNumberEcho`, `initEggs`…) : importer `session.ts` ne produit aucun effet
    de bord.
- **`consigne-renforcee.ts`** (#203) — markup partagé d'une **consigne renforcée** (ligne
  en gras + picto décoratif `aria-hidden`, double codage) au-dessus de l'énoncé ; source
  unique réutilisée par `lecon-qcm.ts` **et** la révision (#265), portant la lecture TTS
  globale (consigne + phrase).
- **`ponctuation-view.ts`** (#204) — présentation partagée des signes de ponctuation
  finale : mapping glyphe → mot (`PONCT_MOTS`), vue riche `ponctView` (gros glyphe + mot,
  libellé accessible) pour les **boutons-symboles** de « Quel point à la fin ? » et les
  libellés lisibles en révision.
- **`posee-cm1.ts`** (#800) — comportement des grilles de la **multiplication posée CM1**
  (logique des lignes dans `core/posee-lignes.ts`, cf. [Core](core.md)). Une grille CM1 se
  reconnaît à `data-pose-variante` sur `.posee` (`GRILLE_CM1`, `grilleCm1De`) ; une grille CE2
  n'est jamais touchée. Ce qu'il porte : (1) **ordre de saisie** `ordreSaisieCm1` : ligne après
  ligne (`data-ligne`), de droite à gauche en commençant par les cases de décalage, **jamais
  une retenue** ; (2) **avance automatique** : un chiffre tapé envoie le focus à la case
  suivante de cet ordre (`initGrillesCm1`, écouteurs délégués posés UNE fois sur le document,
  car les grilles sont rendues par `innerHTML` en fiche, révision, bilan et séance partagée) ;
  Retour arrière ne déplace pas le focus ; Entrée sur une retenue reprend à la première case
  vide (`caseApresRetenue`) ; (3) **visibilité** : au focus, `garderCaseVisible` recentre la
  case (`scrollIntoView({ block: 'center' })`, `scroll-margin` côté SCSS), y compris quand le
  clavier natif rétrécit la zone visible (`visualViewport`) ; l'ouverture d'une fiche donne le
  focus SANS défiler (`focaliserSansDefiler`) ; (4) **correction** : `poserBlocsARevoir` pose,
  sous chaque grille CM1 fausse, le bloc `.posee-revoir` (`role="status"`, titre « À revoir »,
  une entrée par message de `diagnostiquerMultiplication`, 4 au plus), marque d'une icône le
  repère des lignes fausses (pas seulement une couleur) et défile vers la première ligne à
  revoir, même vide ; (5) **journal** : `journalGrillesCm1` est le **seul** découpage des champs
  en grilles CM1 corrigées (fiche et séance partagée), cf. `journalMultiplication`.
  **Nom accessible** : la grille est un `role="group"` (« Multiplication posée : 389 × 804 »,
  opérandes seulement, jamais le résultat) ; la marque d'une ligne est un texte visible `×800`
  en `aria-hidden` doublé d'un `.sr-only` « ligne de 389 × 8 » ; chaque case dit son rang
  (« chiffre des centaines, ligne de 389 × 8 ») ; un `aria-label` sur un `span` sans rôle est
  ignoré, donc proscrit. **Tailles (critère 9, toute grille posée, CE2 compris)** : variables
  déclarées sur `.posee` (`--posee-col`, `--posee-case`, `--posee-police`,
  `--posee-retenue-l/h`, `lessons.scss`), pas en dur par cellule ; base à 360 px : colonne
  38 px, case 36 px, retenue 30 × 26 px (8 × 38 + 7 × 3 = 325 px) ; à partir de 600 px :
  colonne 52 px, case 48 px, retenue 36 × 30 px ; jamais sous 36 px.
  **Rejets écrits (#800)** : (1) **retenues** : une rangée partagée + un bouton « effacer »
  est écartée (une retenue périmée de la ligne d'avant reste sous les yeux et fausse la
  suivante, et le bouton est une action de plus), de même qu'une rangée au-dessus de chaque
  ligne (des retenues s'intercalent entre les nombres à additionner, que l'enfant risque de
  compter dans l'addition) ; retenu : `n` rangées empilées au-dessus du multiplicande ;
  (2) **plus de « + » devant la dernière ligne** en CM1 : la colonne de signe porte la marque
  `×4` / `×30` / `×800`, le trait et la rangée de retenues de l'addition suffisent ;
  (3) le message dit « la ligne de 389 × 8 » (le chiffre) alors que la marque montre
  « ×800 » (sa valeur, qui explique les zéros) : écart assumé ; (4) le journal répète
  l'opération et le nom de ligne (« 389 × 804 : ligne de 389 × 8 ») : même nom de ligne
  partout, répétition assumée ; (5) cases de 36 px et retenues de 30 × 26 px à 360 px, sous le
  repère de 44 px : compromis de largeur, au-dessus du minimum WCAG 2.5.8 (24 px), retenues
  facultatives et non notées ; (6) le panneau d'étayage ne rejoue pas une opération CM1 ratée
  dont le déroulé dépasse `PAS_MAX` (12) : il montre l'exemple 307 × 205 ; (7) sous 700 px,
  une feuille qui porte une grille posée a des marges réduites (sinon 204 px utiles pour une
  grille de 325 px) ; (8) corrigé papier : les rangées de retenues restent vides ; (9) repère
  `×800` collé au bord gauche sur papier (environ 14 px) : lisible, laissé tel quel ;
  (10) le nom accessible de groupe et de case (ci-dessus) n'est **pas** appliqué aux grilles
  CE2 : le critère 13 de #800 les gèle (taille de case seulement) ; amélioration possible, à
  proposer au mainteneur comme issue.
- **`potence.ts`** (#801, extrait en #816) — la **potence** de la division posée, montable
  partout. `potenceHTML(d, id?)` la rend ; `brancherPotence(racine, d, { onChange, onFin })`
  rend une instance **`Potence`** (`saisie`, `viser`, `vider`, `poser`, `figer`, `marquer`).
  Tout l'état est dans l'instance et rien ne se cherche par id : plusieurs potences peuvent
  vivre sur la même page. L'enfant touche d'abord le dernier chiffre du premier nombre à
  diviser, puis les étapes apparaissent une à une (la ligne « 0 × d = 0 » est facultative).
  Le module ne corrige rien de lui-même : l'hôte lit `saisie()` et demande ou non les marques
  (`marquer`, et `blocCorrection` pour le bloc « À revoir » ou « juste » suivi de l'égalité,
  `muet` quand l'écran en pose plusieurs). Entrée sur une case ne remonte pas à l'hôte
  (`stopPropagation`), qui trancherait dès la première case. Chaque étape est un
  `role="group"` nommé (« Étape 2 »), les chiffres du dividende un groupe « Dividende 618 ».
  Un seul écouteur `visualViewport` sert toutes les potences : il se retire quand il n'y en a
  plus, ou par `oublierClavier()`.
  **Hôtes** hors de la leçon (#816) : la révision (`revision.ts: renderDivision`, corrigée
  aussitôt), le bilan à l'écran (`bilan-parcours-question.ts: monterDivision`, collecte sans
  verdict, « Valider » actif dès la première case) et le bilan envoyé par lien
  (`partage-seance.ts`, corrigé à la fin). Le lien d'étayage reste propre à la leçon. Le
  sprint exclut la division posée. Les trois partagent `hotePotenceHTML(d)` : un groupe nommé
  « Division 618 divisé par 3 » avec la consigne, l'opération, l'aide et la potence.
  **Entrée** sur la dernière case appelle `onFin(complete)`. Potence complète : la révision et
  le bilan à l'écran valident, le bilan par lien passe à la question suivante. Sinon,
  tous les hôtes, leçon comprise, ramènent à la première case vide attendue (`viser`) ; les
  cases de la ligne facultative « 0 × d = 0 » ne le sont que si elle est commencée (elle est
  alors corrigée comme les autres). Le bouton, lui, accepte une
  potence inachevée. En révision,
  `direStatut` vide `#revStatus` puis l'écrit, pour qu'un même message soit réannoncé.
  **Rejets écrits (#816)** : (1) après « Vérifier », le premier nombre touché n'est pas
  réannoncé : le message « À revoir » le dit déjà ; (2) au bilan à l'écran, « Je passe » sur
  une potence entamée donne une seule entrée « sans tentative » au journal, comme pour les
  autres formats du parcours.
- **`lecon-division-posee.ts`** (#801) — runner d'écran de la **division posée CM1** (une
  division par écran, `runLeconDivisionPosee`). La potence vient de `potence.ts` (ci-dessus).
  Aucune correction avant « Vérifier » ; la correction est `core/division-posee.ts`, avec une
  entrée de journal par erreur (`capterErreur`) et « Je ne sais pas » (`wirePasser`,
  `erreurPassee`). Il gère aussi la **reprise** (`enregistrerRunner`) et la **séance
  partagée** d'une leçon (`runner-partage.ts` : divisions figées, « Valider » note avec la
  même correction). Un seul `role="status"` par verdict : `.posee-revoir` ; `#divStatus` ne
  porte que le rappel du premier geste et la révélation.
  **« Vérifier » sous l'opération (#822)** : `#divVerifier` ici, `#poseeVerifier` dans
  `lecon-posee.ts`, rendus par `decisionHTML` (`lecon-passer.ts`) comme dans les autres leçons
  une question à la fois, actifs dès l'affichage. La barre du haut ne montre « Vérifier » que
  sur les fiches, où l'on corrige toute la page. Comme il est toujours actif, il reste à 24 px
  au moins des cases (tenu par `e2e/verifier-sous-operation.spec.ts`).
  **Vérification déléguée** (`deleguerVerification`, `ui/session.ts`) : un runner qui corrige
  lui-même des champs `.ans` (`lecon-posee.ts`, seul inscrit) y dépose `{ ecran, verifier }` ;
  `verify` lui passe la main **seulement si `ecran.isConnected`**, sinon il oublie l'inscription
  et corrige la fiche (certaines routes changent d'écran sans passer par `resetSessionUI`).
  `resetSessionUI` (`navigation.ts`) appelle `leconPoseeCleanup` (délégué remis à `null`) et
  `leconDivisionCleanup` (`oublierClavier()`).
  **Rejets écrits (#801)** : (R1, « quotient seul en révision et en bilan ») est **levé** par
  #816, qui y monte la potence ; (R2) cases de 36 px à
  360 px : même compromis que le rejet (5) de #800 ; (R3) papier : 8 rangées d'écriture pour
  4 étapes au plus, sans marge (la forme longue tient toujours ; une rangée de plus trahirait
  le nombre d'étapes) ; (R4) pas de `PREREQUIS` : l'ordre CM1 place déjà
  `math-division-euclidienne` avant ; (R5) après un 0 au quotient, le focus saute au chiffre
  abaissé (forme courte, celle de l'étayage), les cases de la ligne facultative gardent leur
  aspect et restent touchables.
- **`lecon-posee.ts`** (#808) — runner des **quatre leçons d'opérations posées**
  (`calc-addition-posee`, `calc-soustraction-posee`, `calc-multiplication-posee`,
  `calc-multiplication-posee-cm1`), calqué sur la division posée : `runLeconPosee`,
  `jouerPartagePosee`, nettoyage `leconPoseeCleanup` (appelé par `resetSessionUI`). Série de
  `OPERATIONS_PAR_SERIE` (4) opérations distinctes (`core/posee-serie.ts`), **une par écran**.
  « Vérifier » corrige l'opération affichée avec la correction de la fiche (`scoreItems`)
  puis la **fige** ; le verdict (`verdictOperation`) est « juste »,
  « Presque : une seule case à revoir » ou « À revoir » ; en cas d'erreur, la « bonne
  opération » s'affiche sous la grille. « Continuer » passe à la suivante. **1 point par
  opération entièrement juste.** Journal : `entreesJournalPosees` (`ui/session.ts`, partagé
  avec la fiche) ; reprise après rechargement sur l'opération en cours, **vide**
  (`enregistrerRunner`) ; lien d'étayage (#490) qui déroule l'opération ratée ; « Je ne sais
  pas, montre-moi » révèle la bonne opération. Séance partagée : une opération par écran
  aussi ; au CM1, une entrée de journal par ligne fausse, comme la fiche. Côté CM1 le runner réutilise
  `ui/posee-cm1.ts` : `marquerLignesARevoir` (marques des lignes fausses, extrait de
  `poserBlocsARevoir`) et le paramètre `titre` de `blocARevoir`. `demarrerRunner` accepte
  l'option `focus` (`lecon-runner-shared.ts`).
  **Checklist (#585)** : un runner dont les cases sont des champs `.ans` GARDE la délégation de
  « Vérifier » (`deleguerVerification`) **après** la correction. Sinon le `verify()` de la
  fiche recompterait les `.ans` comme un second essai. C'est la garde `fige` qui ferme
  `verifier()` : tout `return` ajouté avant `fige = true` rouvre le double comptage. Tenu par
  le test e2e « second Vérifier ne double ni le score ni le journal ».
  **Checklist a11y** : une grille corrigée de démonstration (« bonne opération ») est
  `aria-hidden`, doublée d'une égalité `sr-only` ; une case notée à revoir le dit dans son
  `aria-label` (une couleur ne suffit pas).
  **Rejets écrits (#808)** : (a) **factoriser** `lecon-posee.ts` et `lecon-division-posee.ts`
  maintenant : ils partagent le squelette, pas le rendu ; l'extraction exigerait un
  paramétrage lourd et l'état de module la rend coûteuse (à reconsidérer au troisième runner
  de ce genre) ; (b) **valider l'instantané de reprise** dans le runner : même contrat que
  tous les runners, `runner-reprise` en est garant ; (c) repli du journal CM1 en séance
  partagée sur une entrée pour l'opération quand aucune ligne n'est en cause : voulu, rien
  ne se perd ; (d) **état
  fuyant** entre séance partagée et jeu libre : `demarrer` réaffecte tout l'état à chaque
  entrée et `resetSessionUI` retire la délégation.
- **`brouillon.ts`** (#199) — **ardoise de dessin tactile** repliable (« J'ai besoin d'un
  brouillon ») pour poser un calcul (canvas au doigt/stylet, `touch-action: none`, mise à
  l'échelle `devicePixelRatio`) ; jetable, recréée vierge à chaque problème.
- **`anti-suggestion.ts`** (#67/#123/#139, remasquage sur Firefox tactile constaté en
  séance réelle, septembre 2026) — coupe la **barre de suggestions** prédictives des
  claviers mobiles (qui « souffle » la réponse) : les champs réponse naissent en
  `type="password"` (cf. `TEXT_ANSWER_INPUT_ATTRS`, `core/items.ts`) puis sont
  **démasqués** (`data-unmask`, « mot de passe visible » Android) dès leur insertion dans
  le DOM, par un observateur global. Chrome s'arrête là (le drapeau `hasBeenPasswordField`
  suffit) ; **Firefox à écran tactile** (`remasquageUtile` : UA `Firefox/` + `maxTouchPoints
  > 0`, exclut Firefox iOS/WebKit et les appareils sans écran tactile) recalcule seul le clavier à
  chaque **entrée de focus**, jamais ailleurs — un champ `[data-unmask]` y est donc remis en
  `password` à CHAQUE entrée de focus (tap direct via un `mousedown` délégué, focus
  programmé via `focaliserChamp`) et redémasqué à la microtâche suivante, sélection
  conservée (`basculerType` force la mise en page entre les deux : sans elle, Chrome remet
  le curseur à 0 au rendu suivant un changement de type sur un champ focalisé). Le tap
  direct restaure en plus le curseur lu **sous le doigt** sur le rendu en clair
  (`caretPositionFromPoint`), à la fin du geste : sur un champ qui vient de passer en
  points, le placement de Firefox n'a pas pu être mesuré (Chrome, lui, le place juste).
  Voir la règle de code plus bas (« Accessibilité
  (#42) ») ; le rejet « Tab n'est pas une troisième porte » est documenté dans l'en-tête du
  module.
- **`grand-nombre-echo.ts`** (#327) — **écho groupé des grands nombres à la frappe** sur les
  champs **`.ans-grand`** (fiche) et **`.saisie-groupee`** (`#revInput` de la révision,
  `#bpInput` du bilan guidé) : réponses numériques ≥ 10 000 (leçons « millions » CM1, #240),
  règle unique `saisieGroupee(item)` de `core/items.ts`.
  `installGroupedNumberEcho()` (appelé une fois dans `wireDOM`, modèle de
  `installVisiblePasswordReveal`) pose **deux écouteurs délégués** : `input` regroupe la valeur
  par classes de 3 (U+202F, via `grouperChiffresSaisis` de `core/nombres.ts`), **curseur préservé**
  (position raisonnée en *nombre de chiffres à gauche*, stable au reformatage) ; `beforeinput`
  intercepte Retour arrière / Suppr quand ils tombent sur un séparateur pour effacer le **chiffre
  voisin** (sinon la touche paraît morte). N'agit que sur des entiers (laisse passer une virgule/un
  point). La **correction est inchangée** : `nettoyerSaisieNombre` neutralise déjà les séparateurs.
- **Taille des grands nombres, à la maille de la liste** (#753) : `.bignum` n'a pas de taille
  propre. C'est la liste contenant un grand nombre qui grossit en entier (`lessons.scss`,
  compensée dans `print.scss`), et une liste contenant un `.ans-grand` donne la même largeur à
  tous ses champs numériques (`sheets.scss`), pour que la ligne ne trahisse pas la taille du
  résultat. Ne pas redonner de taille à un nombre ou à un champ isolé.
- **`pave-signes.ts`** (#380) — deux écouteurs **délégués** posés une fois
  (`installPaveSignes()`, appelé dans `wireDOM`, même modèle que `grand-nombre-echo.ts`)
  pour le **pavé de boutons-signes** `< = >` (rendu dans `core/signes.ts`/`core/items.ts`,
  champ `.ans-signe`) : un clic sur `.pave-signe` pose le signe dans le champ associé
  (`data-for`) puis émet un `input` (bulle) pour rejouer le chemin normal d'effacement du
  marquage de `session.ts` ; un second écouteur `input` synchronise `aria-pressed` des
  trois boutons du pavé, y compris à la frappe au clavier physique. Le focus **reste sur
  le bouton tapé** (pas de saut de vue ni d'ouverture de clavier virtuel). Styles dans
  `styles/pave-signes.scss`.
- Les runners d'**orthographe** (`ui/ortho-atelier.ts`, `ortho-liste.ts`, `ortho-revoir.ts`,
  `ortho-runner.ts`) et leur moteur (`core/orthographe/`) sont décrits dans
  `docs/design-orthographe.md`. **`ortho-taches.ts`** (#640) en a été **extrait** :
  les rendus des **trois tâches** (tuiles, affiche/masque, dictée) vivaient dans
  `ortho-runner.ts`, en écrivant dans son état de module ; la révision espacée en avait sa
  propre copie réduite au seul mot caché (une tâche servie hors de son rang, une réussite
  qui ne faisait progresser aucun mot, cf. `docs/design-orthographe.md` § 3). Ce module ne
  connaît plus que son **mot** et son **hôte** (`monterTacheOrtho(mode, mot, options:
  OptionsTache)`) : tout ce que la tâche ne décide pas — quelle marche franchir, où va l'XP,
  ce qui suit une réussite, ce qui se journalise (`onReussite`/`onEchec`/`onCorrection`,
  aucun `capterErreur` ici — le `lessonId` n'appartient qu'à l'hôte) — remonte par rappels,
  ce qui permet de la monter à l'identique sur la feuille du parcours (`ortho-runner.ts`)
  et sur la carte de révision (`revision.ts`). Les identifiants DOM restent ceux du
  parcours **partout** : deux jeux d'ids selon l'hôte auraient reproduit la divergence que
  ce lot corrige. **Portée de la règle, élargie (#636)** : elle était écrite pour
  `ui/*-runner.ts` et `ui/lecon-*.ts`, ce qui la rendait contournable par le nom du fichier.
  Elle vaut pour **tout module de rendu `ui/*.ts`** : un fichier qui franchit ~1000 lignes en
  accueillant un bloc autonome (sa propre vue, ses propres actions) doit voir ce bloc
  extrait. Cas d'application : `encadrant-seance.ts` → `encadrant-favoris.ts` (#636),
  `encadrant-progression.ts` → `encadrant-classe-precedente.ts` (#723).
  **Rejet écrit (#641)** : `renderTuiles` (~260 lignes) reste une fonction
  longue non découpée. Dette **pré-existante** — aucun hunk de #641 n'y tombe, elle a
  seulement changé de fichier avec #640 —, hors périmètre de cette PR, à traiter dans une
  refacto dédiée plutôt qu'au fil d'un changement qui ne la touche pas.
- **Détour vers l'atelier depuis le mot affiché (#817).** `renderMotCache` pose
  `#btnPieges` si l'hôte fournit `onPiegesModifies` (`OptionsTache`) : l'hôte persiste, la
  tâche remonte ensuite telle quelle. Le parcours le fournit toujours, la révision
  seulement pour un mot en banque. Le détour passe par l'option `detour` de `renderAtelier`
  (`ortho-atelier.ts`) : libellé « Revenir à mon mot → », aucune confirmation si rien n'est
  entouré, focus sur la consigne à l'arrivée. L'hôte n'y compte ni activité ni essai.
  Sous 480 px (à l'écran), les marges latérales de `.page.ortho-run` passent à 16 px. Un
  mot encore trop large à la taille plancher de `ajusterTailleMot` est resserré
  (`.is-serre`). Pourquoi un détour : `docs/design-orthographe.md` § *Atelier du mot*.
  **Limite assumée** : à 320 px, les lettres d'un mot de 18 lettres sont plus étroites que la
  cible tactile recommandée. Les élargir ferait sortir le mot de l'écran ; le geste glisse
  d'une lettre à l'autre, se corrige, et l'appareil peut pivoter en paysage.
- **Suite de #640** (commentaire daté du 2026-09-07) aligne deux décisions qui avaient
  divergé entre les deux hôtes du module partagé, chacune couverte par
  `tests/ortho-taches-hotes.test.ts` (les deux hôtes joués pour de vrai, sur le même état
  de banque) :
  - **Un clic « Vérifier » à vide ne coûte plus rien, dans les deux hôtes.**
    `ignorerReponseVide` n'était vrai qu'en révision : au parcours, un mis-clic consommait un
    essai réel et, au clavier, le focus revenait sans qu'aucun message ne soit posé. Le
    message vient de **`messageRienDePose(geste, verbe)`** (`core/orthographe/exercise.ts`,
    pure) et est relié au champ (ou au bouton de validation, pour les tuiles) par
    **`aria-describedby="fb"`** — jamais par une région live sur `#fb` : la carte de révision
    **cède la parole** aux régions live du widget qu'elle monte quand il en a une (dictée,
    silence TTS), et rendre `#fb` live y aurait rendu son **propre** verdict muet.
  - **Le journal d'erreurs du parcours décrit la tâche réellement jouée.**
    **`enonceJournalOrtho(mot, mode)`** (`core/orthographe/exercise.ts`) est désormais
    partagé par `ortho-runner.ts` et `revision.ts` ; avant, le parcours écrivait « Mot à
    écrire sous la dictée » pour les trois tâches, si bien qu'une erreur commise sur les
    TUILES se lisait comme une dictée dans le tableau du parent.
- **Suite de #702** (frictions clavier remontées d'une séance de dictée réelle), jouées
  pour de vrai sur les deux hôtes par `e2e/ortho-clavier-focus.spec.ts` :
  - `renderMotCache` pose le focus sur « Cacher et écrire → » **au montage** : Entrée
    déclenche la marche sans souris, dans le parcours comme sur la carte de révision.
    C'était le seul runner à saisie du dépôt à ne pas poser son focus d'arrivée — le
    sprint, les problèmes et la révision le faisaient déjà.
  - `renderDictee` pose le sien **dans le champ**, la lecture de l'énoncé s'y déclenchant
    toute seule : sans geste préalable, l'enfant doit pouvoir écrire.
  - les trois boutons « Écouter » de l'orthographe passent par
    `rendreLaMainApresEcoute` (`ui/consigne-tts.ts`, voir ci-dessous) — **aucune**
    condition propre à l'orthographe : ce que le mot caché doit NE PAS faire tant que le
    mot est affiché découle de la règle générale.
- **Deuxième essai : la saisie reste dans le champ.** Dans la dictée et l'« affiche/masque »
  (`essaisAvantCorrection` à 2, avant la correction guidée), un premier essai raté **garde**
  la saisie dans `#orthoInput`, curseur en fin de mot (`rendreSaisieACorriger`,
  `ortho-taches.ts`) : l'enfant corrige sa faute de frappe au lieu de tout retaper. Libellés
  « Presque ! … » inchangés. La révision espacée (un seul essai) et les tuiles ne sont pas
  concernées. Le champ n'étant plus vidé, le doublon (double appui sur « Vérifier », double
  Entrée) n'est plus neutralisé par `ignorerReponseVide` : c'est
  `core/orthographe/double-appui.ts` (cf. [Logique pure](core.md)) qui l'ignore, une fois et
  sous 1 s. `brancherEntree` ignore en outre les répétitions d'une touche Entrée maintenue
  (`e.repeat`). Couvert par `e2e/ortho-deuxieme-essai.spec.ts` et
  `tests/double-appui.test.ts`.
  Les deux tâches à saisie passent par **un seul** chemin de correction,
  `brancherVerification` (`ortho-taches.ts`) : champ déjà validé, réponse vide, double appui
  et suite de l'échec n'y sont câblés qu'une fois. Ce qui diffère (message, réénoncé de la
  dictée, dictée muette) passe en options. Une réponse **réussie** est définitive : le champ
  passe en `readOnly`, `verifier` ne fait plus rien (avant, une Entrée dans le champ rappelait
  `onReussite` et recomptait l'XP), et le clavier d'accents n'y écrit plus (`insertAtCursor`).
  **Rejet écrit (relecture accessibilité)** : forcer un `blur()` puis `focus()` au premier
  échec, pour que NVDA/JAWS relisent « Presque ! » quand l'enfant valide par Entrée, est
  **écarté**. Sur la tablette (Firefox Android, clavier logiciel), le `blur` ferme le clavier
  qu'un `focus()` scripté ne rouvre pas toujours, et ce à **chaque** premier échec. Coût
  assumé : en dictée, l'énoncé rejoué relaie l'échec ; en « affiche/masque », rien ne
  l'annonce à NVDA/JAWS après Entrée. C'était déjà le cas quand le champ était vidé (même
  `focus()` sans effet sur un champ focalisé) : le changement ne retire rien. Même raison
  pour la garde, qui rend le focus **sans** `blur`. Le raisonnement est aussi en commentaire
  de `rendreSaisieACorriger`.
  **Rejets écrits (revue de code)** :
  - *Triple appui.* La garde n'ignore qu'**une** revalidation : un triple appui accidentel
    en moins d'une seconde compte au troisième et brûle le deuxième essai. Ignorer toute la
    fenêtre l'aurait évité. Le mainteneur garde « une fois + fenêtre », le triple appui
    accidentel étant jugé marginal.
  - *Horodatage de l'événement.* La fenêtre est mesurée à l'exécution du gestionnaire
    (`performance.now()`), pas à `event.timeStamp`. Un premier gestionnaire lent pourrait
    faire compter un vrai double appui. Écarté : le gestionnaire ne fait qu'une écriture de
    journal et du DOM (l'énoncé TTS est asynchrone), loin des ~700 ms nécessaires ; et
    `event.timeStamp` échappe à l'horloge de `page.clock`, ce qui rendrait les tests de
    fenêtre dépendants du temps réel.

### Grille de déplacement (#762)

- **`deplacement-vue.ts`** — **le** widget de la grille, façade de
  `deplacement-vue-suivre.ts`, `deplacement-vue-programmer.ts` et
  `deplacement-vue-commun.ts`. `hoteDeplacementHTML(ex, prefixe)` rend la scène,
  `bindDeplacement` renvoie un contrôleur (`reponse`, `juste`, `verify`, `reveler`,
  `vider`, `poser`, `viser`) qui marque mais **ne fige jamais** : l'hôte fige.
- **Quatre hôtes**, la vraie grille partout où l'enfant répond à l'écran : le runner
  `lecon-deplacement.ts` (leçon et séance partagée « leçon »), la révision espacée, le
  parcours de bilan (`reponse()` seul, aucune marque avant la fin) et le bilan partagé.
- **`retourAffiche`** (option) : l'hôte écrit lui-même le retour, le widget n'émet alors
  pas la conclusion du trajet après un verdict.
- **Classes, pas d'id** (plusieurs grilles sur une page) ; les seuls id portent le préfixe
  de l'hôte.

**Checklist a11y (#762, jugement)** : une seule description de la grille pour ARIA,
synthèse vocale et journal ; aucune position annoncée avant validation ; tracés juste et
faux distingués par la forme.

**Rejets écrits (#762)**, à ne pas re-remonter :
- Animation du trajet : le tracé est statique (D8).
- Raccourcis flèches globaux et touche Retour arrière pour composer la suite.
- `role="application"` sur la grille ou le widget.
- Remplacer « toucher la case » par un choix parmi quelques cases proposées (D6).
- Cases de moins de 44 px en 6 × 6 **sous 360 px** de large (320 px) : exception acceptée
  (D17.8).
- Pas de bouton « Écouter » par grille au bilan partagé, seulement la consigne du bloc :
  même régime que les autres questions de la fiche.
- La coche « juste » mord sur un coin du robot dans la case d'arrivée : pointe et coche se
  lisent, l'éviter rendrait la coche illisible dans 40 unités.
- Robot (`--accent`) et trajet juste (`--ok`) tous deux verts dans le thème par défaut : la
  forme les distingue.

## Étayage de la notion (#490)

- **`etayage-panneau.ts`** — couche **UI** du socle pur `core/etayage.ts` et de ses six
  moteurs de résolution (cf. [Logique pure](core.md)) : **un seul panneau, six
  points d'entrée**, sur le modèle déjà pris pour la révélation neutre
  (`revelation-neutre.ts`) — un fond commun, des habillages. Forme : la mini-modale
  a11y de l'aide au geste (#272, `activateModal` — piège de focus, arrière-plan
  `inert`, Échap, tap-dehors, mascotte, TTS à la demande), mais un CORPS différent et
  délibéré : l'aide au geste montre trois phrases sans état, une résolution a un
  ÉTAT qui s'accumule (la grille se remplit). D'où un déroulé **pas à pas** piloté
  par l'enfant — jamais un pavé, jamais d'avance automatique — une SEULE colonne
  active à la fois, nommée en mots ET surlignée (jamais la couleur seule), en
  `--accent` (jamais `--ok`/`--ko`, qui disent « ta réponse est juste/fausse » : ce
  panneau EXPLIQUE, il ne corrige rien — aucun nouveau chemin de correction, donc
  aucune obligation côté journal d'erreurs #391).
  **`ouvrirEtayage(demande: EtayageDemande)`** compose l'overlay : le VISUEL de
  démonstration du moteur + le déroulé de ses pas (les deux fournis par
  **`moteurEtayage(exemple)`**, cf. `etayage-visuels.ts` ci-dessous) + une barre de
  progression + le renvoi à la **leçon prérequise** (`prerequisHTML`,
  `core/etayage.ts:leconAvant` — jamais un lien de NAVIGATION, on ne propose pas
  à un enfant de quitter la série qu'il vient de commencer ; il peut en revanche la
  **mettre de côté** : `epinglerPrerequis` l'ajoute à la file « à revoir » du profil
  ACTIF via `toggleRevoirFor`, le même geste que l'épinglage de l'espace encadrant
  mais à l'initiative de l'enfant, cf. [Espace encadrant](espace-encadrant.md)).
  **Depuis #724, `leconAvant` précède la règle de toujours** (`leconPrerequise`, la
  précédente de catégorie) par un prérequis de la classe précédente encore OUVERT
  (`core/prerequis.ts:prerequisOuverts`), travaillé ou non — nommé par son libellé de
  SA classe, sans jamais dire laquelle à l'enfant (`niveauActifMatiere` fournit la
  classe suivie, `loadCartesBrutes()` les cartes brutes).
  **`etayageDisponible(lesson, niveau, mode?)`** conditionne tout affichage — jamais
  sous chronomètre (sprint/express/complet, comme l'aide au geste), jamais sans
  entrée `etayagePour` pour la leçon. Sans contenu pour cette leçon, `ouvrirEtayage`
  n'ouvre RIEN mais appelle quand même `onFerme` : l'appelant n'a pas à savoir si le
  panneau existe.

  **Six points d'entrée**, tous conditionnés par `etayageDisponible`. Les deux qui
  s'attachent à un ÉCRAN d'exercice passent par **`brancherEtayageEcran(conteneur,
  lesson, mode?)`** — un seul appel par écran, qui tient l'ordre (bouton d'abord, puis
  l'exemple, lui-même après l'aide au geste) au lieu de le laisser recopier :
  - le **bouton persistant** de l'en-tête (`monterBoutonEtayage`), posé à la fois par
    `ui/navigation.ts:runLecon` (leçon en fiche, ancré sur `#sheets .fiche`) et par
    `ui/lecon-runner-shared.ts` (les runners d'écran dédié, ancré sur
    `#sheets .sprint-stage`, cf. « Runners d'exercice » ci-dessus) — rouvre la
    méthode à tout moment de la série, pour l'enfant qui a oublié dès la 2ᵉ question ;
  - l'**exemple d'avant-série** (`maybeEtayageAvantSerie`, posé aux MÊMES deux
    endroits) : SEUL point d'entrée AUTOMATIQUE, donc seul à porter une mémoire
    (`core/progress.ts:loadEtayagesVus`/`marquerEtayageVu`) et une borne
    (`core/etayage.ts`) ; ne s'affiche jamais par-dessus l'aide au GESTE (#272) si les
    deux se présentent au même lancement — deux modales empilées avant la question 1
    seraient un péage ;
  - le **lien posé sous une grille posée ratée** de la fiche
    (`poserLiensEtayagePosee`, appelé par `ui/session.ts:verify()` après correction,
    cf. ci-dessous) : une offre par GRILLE plutôt que par chiffre, et déclenchée plus
    largement que le journal d'erreurs (#391, qui n'agrège que les résultats faux) —
    une retenue ou un produit partiel raté est justement ce que l'étayage explique le
    mieux, même quand le résultat final est juste ;
  - le **lien posé sous le verdict d'un runner** (`lecon-runner-shared.ts:wireNext`,
    paramètre optionnel `etayage`) : le pendant, pour les écrans dédiés, du lien de la
    fiche. Fourni SEULEMENT quand l'enfant s'est trompé (on n'explique pas une
    réussite), et avec l'exercice raté quand le runner sait le décrire — le tableau de
    conversion (`conversionDepuisTableau`), la droite graduée (`droiteDepuisExercice`) et
    le problème (son énoncé et ses sous-questions) déroulent ainsi CELUI-LÀ, pas
    l'exemple de la leçon. Le lien vit dans la zone de feedback, donc AVANT
    « Continuer ▶ » dans l'ordre de tabulation, et porte `role="status"` : le focus part
    sur « Continuer », et sans région live un enfant au lecteur d'écran n'apprendrait
    jamais que l'offre existe ;
  - en **révision espacée**, le lien posé au **verdict d'une erreur**
    (`ui/revision.ts:verdictHTML`, `lienEtayageHTML`) : APRÈS la bonne réponse, AVANT
    « Continuer ▶ » — l'enfant lit d'abord ce qu'il cherchait, choisit ensuite
    d'approfondir (un lien aussi lourd que « Continuer » serait cliqué par réflexe) ;
  - toujours en révision, **« Je ne sais pas, montre-moi »** (`ui/revision.ts:passerItem`) :
    seul point d'entrée où le panneau passe **AVANT** le verdict — sinon l'enfant lit
    le résultat neutre de #467 et saute l'explication. Le panneau franchi (ou
    absent), `verdictPasse` reprend le verdict habituel de #467, inchangé. Intégration
    **propre à la révision** : le mode leçon n'a pas de « Je ne sais pas, montre-moi »
    sur une opération posée (elle se joue en fiche, pas dans un runner à widget), donc
    rien à brancher côté `ui/lecon-passer.ts`.

  Libellé **« Comprendre la méthode »** et icône **`brain`**, tous deux NEUTRES quant à
  la matière : le panneau s'ouvre aussi bien sur une conjugaison que sur un calcul, et
  l'ancien « Comprendre ce calcul » sous une icône de signes opératoires devenait faux
  dès qu'il expliquait « nous viendrons ». Distincts, là encore, de l'ampoule de l'aide
  au geste. Styles dans `styles/etayage.scss`.

- **`etayage-visuels.ts`** — un DESSIN par moteur, et le seul endroit à changer quand un
  moteur s'ajoute : **`moteurEtayage(exemple)`** aiguille (un `switch`, pour que chaque
  branche garde le type CONCRET de son moteur — le déroulé de la droite porte un état que
  les autres n'ont pas) et rend `{deroule, visuel(i)}`. Le panneau redessine le visuel EN
  ENTIER à chaque pas plutôt que de le retoucher : les états sont peu nombreux, le rendu
  est pur, et « Précédent » n'a ainsi rien à défaire — donc rien à oublier de défaire.
  Règle commune aux six visuels, plus importante que leur code : la démonstration a la
  MÊME géométrie que l'exercice réel (`.posee-*` du calcul posé, `.tc-*` du tableau de
  conversion, la figure `core/figures/droite.ts`), un enfant en difficulté n'ayant pas à
  réapprendre un format visuel en plus de la méthode. Les cases portent leur clé en
  `data-cible` — pas pour le rendu, mais comme sélecteur stable des specs Playwright.
  Le visuel entier est `aria-hidden` : tout ce qu'il montre est déjà DIT par la
  narration, et l'étiqueter à moitié ferait entendre une grille de chiffres nus en plus
  de l'explication.

  **Lisibilité non visuelle du déroulé** (relecture a11y) : le compteur d'étapes est sa
  propre région live et PRÉCÈDE la phrase — l'enfant qui n'y voit pas entend d'abord où
  il en est, puis quoi faire —, la barre de progression ne fait que le redire en image
  et est donc `aria-hidden`, et la grille de démonstration l'est aussi : ses cellules
  sont des `<span>` qui se remplissent, et tout ce qu'elles montrent est déjà DIT par la
  narration (l'étiqueter à moitié ferait entendre une grille de chiffres nus en plus de
  l'explication). Compteur et première phrase sont rendus **déjà remplis** : une région
  live armée dans le même battement que l'insertion de la modale avale sa première
  annonce, et l'étape 0 est justement celle qu'aucun geste n'annonce. Le préremplissage
  ne suffit pourtant PAS — une région live rendue déjà pleine n'a pas muté, donc n'est en
  général pas annoncée : c'est **`aria-describedby="etayRegle etayPhrase"`** sur le
  dialogue qui fait entendre la règle et la première phrase à l'ouverture, la région live
  ne prenant le relais qu'aux pas suivants. Dans le même esprit, cacher « Précédent » en
  revenant à l'étape 0 lui reprendrait le focus qu'il détient encore (un élément caché le
  rend au `<body>`) : `afficher` le repasse alors explicitement à « Suivant ». Le texte lu passe
  par `core/tts-text.ts:texteParle`, comme toutes les consignes — sans quoi le fait
  numérique qui fait tout l'intérêt du panneau (« 7 × 6 = 42 ») serait rendu au moteur
  vocal avec ses symboles bruts, souvent muets.

  **Cas RÉDIGÉ, sans déroulé** (#490 PR 3, désormais la forme la PLUS fréquente — la
  majorité des leçons de maths n'ont que `regle` + `etapes`, sans `exemple`) : le
  panneau tient sur un seul écran, sans rien de ce qui précède — ni visuel, ni
  compteur ni barre de progression, ni bouton « Précédent » (une seule sortie,
  directe). La mascotte change de phrase en conséquence : `MASCOTTE_DEROULE` (« On y
  va ensemble, étape par étape. ») promet un pas-à-pas qui n'existe QUE si un moteur
  déroule un exemple ; `MASCOTTE_REDIGE` (« Voilà comment on fait, tranquillement. »)
  évite d'annoncer un bouton Suivant introuvable (constat `relecteur-accessibilite`).
  Le bouton « Écouter » lit alors la `regle` ET les `etapes` ensemble
  (`etayage-panneau.ts`) : sur du contenu rédigé, les étapes SONT la méthode, pas un
  supplément qu'on pourrait taire.

  **Contrainte d'écriture** pour tout contenu RÉDIGÉ, quelle que soit la matière
  (maths et français, #490 PR 3/PR 4) — parce que ce texte est lu à voix haute par `texteParle` autant
  qu'à l'œil : les milliers se séparent par l'espace fine insécable U+202F (la seule
  que le moteur vocal recolle en un seul nombre), et jamais de flèche « → » —
  `texteParle` (`core/tts-text.ts`) la rend SILENCIEUSE (elle marque un trou dans
  « X → @ »), ce qui romprait le connecteur d'une phrase énoncée ; on l'écrit en
  toutes lettres.

## Menu, préférences, thèmes & accessibilité

- **`menu.ts`** — liste déroulante de profils (`open/close/toggleProfileMenu`),
  extrait pour éviter un cycle `main ↔ navigation`. Ce cycle-là ne pouvait PAS rester en
  l'état : `main.ts` appelle ces helpers dans son câblage d'événements **au chargement**
  (`wireDOM()`, exécuté au bootstrap), donc une dépendance circulaire aurait fait lire un
  export **avant** qu'il n'existe.

  **Hauteur réelle de la barre, tenue à jour EN CONTINU (#718).** `poserHauteurBarre()`
  pose `--toolbar-h` (hauteur mesurée de `.toolbar`) ; **`surveillerHauteurBarre()`**
  (appelée une fois au démarrage, `main.ts`) y attache un `ResizeObserver` qui la
  rappelle à chaque changement de hauteur, premier appel synchrone compris (valeur
  juste dès la première mise en page). Avant #718, la variable n'était posée qu'à
  l'ouverture du tiroir (`openDrawer`) : tout autre consommateur vivait sur le repli CSS
  de 60 px, faux dès que la barre passe sur deux lignes (zoom texte 200 %, confort de
  lecture, titre de leçon long) — la barre, au `z-index` supérieur, recouvrait alors ce
  qui se croyait collé dessous, dont depuis #718 le champ de recherche de l'écran des
  matières (`position: sticky; top: var(--toolbar-h)`, cf. `recherche-lecon.ts`
  ci-dessus). Constat `relecteur-accessibilite` (SC 2.4.11 / 1.4.10) : l'observer
  corrige la cause pour tous les consommateurs présents et à venir, plutôt que de
  relever le repli chez chacun.

  **Critère qui décide si un cycle d'imports doit être cassé par extraction, ou peut
  rester tel quel** (à appliquer avant de proposer une extraction, cf. `seance.ts` ↔
  `recap-seance.ts` ci-dessus, dans « Récap éphémère de fin de séance », pour le second
  cas, et `navigation.ts` ↔ `catalog-nav.ts` ↔ `recherche-lecon.ts` ci-dessus pour le
  troisième) : un cycle **casse** dès qu'un des deux
  modules **utilise l'import au chargement** — effet de bord de niveau module, comme ici
  (`wireDOM()`), ou constante dérivée d'un export de l'autre module évaluée en haut de
  fichier. Un cycle où l'import n'est **utilisé qu'à l'intérieur d'une fonction** (appelée
  après que les deux modules ont fini de s'évaluer) est **sans risque** : à l'exécution,
  les deux exports existent déjà, peu importe l'ordre d'évaluation initial des modules.

  **Troisième cycle d'imports TOLÉRÉ, `navigation.ts` ↔ `catalog-nav.ts` ↔
  `recherche-lecon.ts` (#718, même critère)** : `navigation.ts` importe
  `renderSubjects`/`renderCategories`/`renderCategorie` de `catalog-nav.ts` (routage) et
  `reinitialiserRecherche` DIRECTEMENT de `recherche-lecon.ts` (dans `startMatieres`) ;
  `catalog-nav.ts` importe `rechercheHTML`/`brancherRecherche` de `recherche-lecon.ts`
  (dans `renderSubjects`) ; `recherche-lecon.ts` importe `startLecon`/`goCategorie`/
  `startOrthoLecon` de `navigation.ts` (dans le handler de clic délégué de
  `brancherRecherche`). Les trois imports ne sont utilisés qu'à l'intérieur d'une
  fonction — `startMatieres`, `renderSubjects`, ce handler — jamais au chargement du
  module : rien à extraire ici.
- **`preferences.ts`** — préférences cosmétiques **par profil** (issue #28) : thème
  d'affichage/couleur (`getTheme`/`setTheme`, gating par niveau) et réduction des animations
  (`animationsReduites`/`setAnimationsReduites`). `applyPreferences()` pose
  `<html data-theme>` + les classes `anim-reduced` / `confort-lecture` (appelé dans
  `route()` → couvre bootstrap et bascules de profil) ; `renderPreferences()` rend le
  bloc de l'écran Profils (thème, animations, **accessibilité**).

### Thèmes d'affichage (#224)

**Thèmes d'affichage (#224)** — un seul attribut `data-theme` porte deux familles
(cf. `core/unlocks.ts` `THEMES`) : les thèmes de **confort** (`confort: true`, `niveau: 1`,
jamais gatés ni récompensés) — **Forêt** (`defaut`, clair), **Nuit** (`nuit`, sombre fixe),
**Clair-obscur** (`auto`, suit le système) — et les thèmes de **couleur** débloqués par palier.
Étant à `niveau: 1`, les confort passent le garde-fou de `getTheme`/`setTheme` sans cas
particulier et `recompensesNiveau` (filtre `niveau > 1`) les ignore. `renderPreferences`
scinde le sélecteur en deux sections (« Apparence » sans cadenas | « Thèmes à débloquer »).
Le **mode sombre** (`styles/themes.scss`, mixins `nuit-palette`/`nuit-overrides`) **réécrit
les tokens de base** (`--paper`, `--ink`, `--ok`/`--ko`…) — assumé, contrairement aux thèmes
de couleur clairs — palette validée **WCAG AA**. Nouveaux tokens sémantiques dans `base.scss`
(`--on-accent`, `--line`, `--track`, `--ok-soft`, `--ko-soft`) pour que les composants suivent
le thème (fonds de cartes en `var(--paper)`, etc.). **Clair-obscur** n'est pas résolu en JS :
`@media (prefers-color-scheme: dark)` applique la palette sombre à `[data-theme='auto']`,
d'où une bascule **en direct** sans rechargement.

**Rampe de gris et contraste AA (#576).** Trois niveaux de texte : `--ink` (principal),
`--grey` (secondaire), `--muted` (discret). `--muted` a longtemps été **sous AA**
(`#9aa1ac` ≈ 2,6:1 sur `--paper`) et se contournait à la main, feuille par feuille — quatre
overrides `--grey` avaient fini par exister, chacun redécouvrant le problème. Corrigé à la
source (`#5c6470`) : la valeur est calée sur la surface la plus **serrée** où ce texte
atterrit vraiment, l'`--accent-soft` du thème « fruit rouge », **pas** sur le blanc — un
token qui ne passe AA que sur `--paper` laisse échouer tout ce qui est posé sur un fond
teinté. Les overrides existants sont **conservés** (y revenir éclaircirait ces textes sans
rien gagner, et deux d'entre eux portent une autre raison : une région live et un alignement
sur les sous-lignes voisines) ; seuls leurs commentaires ont été remis à jour.

Ce paragraphe **est** le rejet écrit de ces quatre overrides, au sens de la règle de sortie
de relecture (#585, cf. `CLAUDE.md`) : ils sont conservés **délibérément**, pas par oubli.
Inutile de les re-remonter en relecture — et c'est précisément ce cas qui a servi de cas
d'école à la règle, puisque le défaut de token avait été constaté trois fois, contourné trois
fois, et corrigé zéro fois.

Piège associé, corrigé au même endroit : **une `opacity` sur un conteneur dilue tout son
contenu**. La carte d'un trophée verrouillé était à `0.55`, ce qui faisait tomber son titre
à 3,9:1 et sa description à 2,6:1 — le « gris `#a1a1a1` » vu par axe n'est écrit nulle part,
c'est `--grey` traversé par l'opacité. Aucun token ne peut corriger ça (même `--ink`, à
17:1, y retombe à 3,9:1) : l'opacité est remontée à `0.85`, la désaturation restant le
signal fort. Les deux règles sont tenues par `tests/contraste-tokens.test.ts`, thème par
thème (cf. [Tests](tests.md)).

**Table de paires de tokens (#582).** Le même test éprouve désormais **tous** les couples
(texte, surface) constatés dans les feuilles — pas seulement la rampe — au seuil 4,5:1 pour
du texte et 3:1 pour un composant d'interface, sur les six thèmes. **Réflexe à avoir avant
de poser une couleur** : la mesurer avec `node tools/contrast/contrast.mjs`, qui partage sa
formule avec le gate ; et si un nouveau couple apparaît, l'**ajouter à la table** — sinon il
n'est gardé par rien. Les défauts connus non corrigés y sont déclarés en dérogation avec
leur issue — il ne reste que #385, les autres (#438, #600, #601) ayant été corrigés et
leur entrée retirée du même coup. Ces dérogations **échouent le jour où le défaut est
corrigé**, pour forcer leur retrait : c'est ce mécanisme, et non une relecture, qui a
signalé que la couleur composée du chronomètre avait bougé quand les accents ont été
assombris (#600 puis #609).

Token associé, introduit à cette occasion : **`--field-line`** (#386), la ligne de base d'un
champ de réponse (`.ans` et dérivés). Elle était en `#333` **codé en dur**, donc jamais
réécrite par les thèmes : en Nuit, `#333` sur `--paper` (`#222a36`) tombait à 1,14:1 et
l'enfant ne voyait plus **où écrire** tant qu'il n'avait pas cliqué dedans (seul le `:focus`
restait visible). À ne pas confondre avec `--line`, qui reste **décoratif** (filets,
séparateurs) et exempté du 3:1 : `--field-line` est le seul indice de l'emplacement de
saisie, donc un composant d'interface. Valeur claire inchangée (`#333333`, rendu identique
sur les cinq thèmes clairs), `#aeb7c4` en Nuit (7,1:1).

Autre token, **`--warn-text`** : la couleur d'un **texte** d'alerte ou d'état « à renforcer »
(`#8a5200` dans `base.scss`, l'ambre clair `#f0b850` en Nuit, la valeur claire rétablie par
`print.scss`). **`--warn` n'est jamais une couleur de texte** (4,24:1 sur blanc, sous AA) : il
reste pour les liserés et les glyphes. Plus aucun `#8a5200` n'est écrit à la main dans les
feuilles ; `.rb-warn` est en `--ink`. Tenu par le gate « Texte d'alerte » de
`tests/contraste-tokens.test.ts`.

### Accessibilité (#42)

**Accessibilité (#42)** — deux aides transverses, réglées **dans la méta de profil**
(`Profile.prefs`, cf. `core/profiles.ts`) pour **survivre à « Réinitialiser »** (qui
n'efface que les clés de données) ; câblées dans `exportProfiles`/`importProfiles` et
bumpent `updatedAt` (`setPref`). (1) **Confort de lecture** (`confortLecture`) — classe
`<html class="confort-lecture">` ; le SCSS (`styles/accessibility.scss`) garde Nunito
mais augmente espacement + taille (figures SVG exclues). (2) **Bouton « Écouter la
consigne »** (TTS) — `ui/consigne-tts.ts` greffe un bouton après chaque consigne portant
un attribut `data-tts` ; le texte parlé est normalisé par `core/tts-text.ts`
(`texteParle`/`ttsAttr` : retire le `@`, traduit `+ − × ÷ =` en mots, strip HTML, et **recolle
les grands nombres** groupés via `sansSeparateurMilliers`, #501, `core/nombres.ts` — sans quoi
le moteur vocal épelle les groupes au lieu de lire un entier ; même règle appliquée aux
régions live d'un verdict, cf. [Logique pure](core.md)). Les sigles **COD** et **COI** sont
épelés (« C O D »), sans quoi la voix lit « code » et « coi » (#757). Les **parenthèses d'un
calcul** sont dites « ouvre la parenthèse … ferme la parenthèse » (#825,
`direParenthesesDeCalcul`) : tues, elles changeraient le calcul à l'oreille. Deux conditions,
pour que les parenthèses de prose gardent leur lecture : le contenu n'est **qu'un calcul**
(nombres séparés par des signes entourés d'espaces, ni « = » ni lettre), et la parenthèse est
**précédée ou suivie d'un signe**. **Rejet écrit (#825**, relecture accessibilité), à ne pas
re-remonter : sur une fiche, seul le bouton « Écouter » de la consigne existe ; l'expression
d'un item n'y est pas lue à voix haute (commun à toutes les fiches de calcul). La lecture des
parenthèses sert au nom du champ, à la révision, au bilan et à l'étayage.
Lecture via `dicterConsigne` (`ui/tts.ts`, débit 0,92). **À la demande** ; **aucun bouton
si pas de voix FR** (`dicteeDisponible`) ; lecture **auto** opt-in (`lectureConsigneAuto`,
1re consigne seulement, **sauf en sprint** — cf. #630 ci-dessous). Branché dans **tous**
les runners d'exercice (QCM, tuiles, ordre, tri, révision, la fiche/bilan via
`afterStart`, et depuis #630 le **sprint chronométré**, seul écran resté sans accès à
l'oral jusque-là — non par décision, par défaut de câblage).

- **Dissociation affiché / lu** : un énoncé télégraphique (« pouvoir · présent — je @ »)
  est illisible tel quel à l'oral. Les générateurs peuvent donc poser un champ
  optionnel **`parle`** (sur `Exercise`, propagé à `Item` et lu en priorité par le bouton ;
  fallback `texteParle`). **Règle d'or** : `parle` ne contient **jamais** la réponse ni un
  indice — homophones et m/b/p y lisent **la consigne seule** (l'intonation/la nasale
  trahiraient la solution) ; comparaison, conjugaison, pronom sujet, accord sujet-verbe,
  classe, article reçoivent une **phrase reconstruite** qui nomme la tâche. Les options de
  QCM ne sont jamais lues (le `data-tts` ne porte que l'énoncé).
- **« Écouter le mot à compléter » (`ecoute`, #799)** : champ optionnel d'un `qcm`, distinct
  de `parle`. Un mot à trou dont la bonne lecture **trahit** la réponse (g / gu / ge) ne peut
  pas être lu automatiquement : `parle` reste la consigne (lisible en auto), et `ecoute` porte
  le **mot complet**, lu seulement quand l'enfant touche un **haut-parleur compact** posé sur
  l'énoncé (`bindEcouteMot`, libellé `LIBELLE_ECOUTE_MOT`, `ui/consigne-tts.ts`, sur
  `bindItemTts`). Jamais automatique. Transporté en leçon (`lecon-qcm.ts`), révision
  (`core/revision-question.ts`, `ui/revision.ts`), séances partagées
  (`core/partage/exercices.ts`) et bilan de parcours (`ui/bilan-parcours-question.ts`).
  **REJET ÉCRIT — pas de haut-parleur du mot au sprint (#799).** Le sprint peut tirer un item
  de `fr-lettre-g`, mais `bindItemTts` ne gèle pas le chrono (contrairement au bouton de
  consigne du sprint, #630) : l'enfant qui écoute perdrait du temps compté. Le mot reste
  lisible à l'écran. À rouvrir si le sprint apprend à geler son chrono pendant la lecture
  d'un item.
- **Trou annoncé au lecteur d'écran** : `trouAnnonceHTML` (`core/items.ts`) accole au repère
  visuel du trou d'un QCM (« ? » `aria-hidden`) un « (trou) » `.sr-only.trou-lu`, en leçon,
  révision et sprint (même marqueur `MARQUE_TROU` que le nom du groupe de choix).
  **Checklist (#799, relecteur-qualite)** : tout écran qui REMPLIT un trou posé par
  `trouAnnonceHTML` (signe de ponctuation choisi, réponse révélée) retire `.trou-lu` dans le
  même geste, sinon le lecteur d'écran annonce « (trou) » à côté de la réponse ; un test le
  vérifie (cas de la ponctuation en leçon, `lecon-qcm.ts`).
- **Consigne de la fiche** : `ExerciseType.consigne` (optionnel) nomme la tâche
  (« Conjugue chaque verbe au présent. ») et remplace le générique « Écris la forme
  correcte. » (`core/build.ts`).
- **Un bouton « Écouter » rend la main au champ qui avait le focus** (#702,
  `rendreLaMainApresEcoute`). Écouter n'est pas une fin : sur un écran où l'enfant écrit,
  c'est le préalable à écrire. Or le navigateur donne le focus au `<button>` dès l'appui,
  si bien qu'il fallait **recliquer dans le champ après chaque écoute** — sur la fiche,
  le problème à étapes, le sprint, la révision espacée et la dictée. Relevé sur une
  séance réelle, où le geste se répète des dizaines de fois.
  - La règle **ne devine rien** : elle restaure l'élément de saisie qui avait le focus
    **juste avant le clic**, mémorisé au `pointerdown` (au `click`, le bouton a déjà pris
    le focus et `activeElement` ne dit plus d'où l'on vient). Aucun champ focalisé avant
    → rien ne bouge. C'est ce qui permet de la poser sur **tous** les boutons, greffe de
    consigne comme haut-parleur d'item, sans câblage par appelant : un QCM ou des tuiles
    n'ont pas à s'en protéger, et sur un écran à plusieurs champs c'est **celui où
    l'enfant était** qui reprend la main, jamais le premier de la page.
  - **Exemptée au clavier** (`MouseEvent.detail === 0` sur Entrée/Espace) : qui navigue
    au clavier vient d'atteindre ce bouton et s'attend à y rester, ne serait-ce que pour
    réécouter. C'est ce qui distingue ce retour de main d'un vol de focus — il ne sert
    que le geste tactile ou souris, qui n'a pas de focus à perdre (WCAG 3.2).
  - Tenue par `tests/tts-retour-au-champ.test.ts` (la primitive elle-même : exemption
    clavier, cible non inventée, champ inerte, cible détachée, types acceptés),
    `e2e/ecouter-rend-la-main.spec.ts` (les quatre écrans, les négatifs) et
    `e2e/ortho-clavier-focus.spec.ts` (les trois marches de l'orthographe).
  - *Rejet écrit :* la primitive **reste** dans `consigne-tts.ts` plutôt que dans un
    `ui/focus.ts` à elle. Le dépôt ne compte que **deux** fabricants de boutons
    « Écouter » — ce module et `ui/ortho-taches.ts`, qui l'importe — et un module dédié
    à un seul concept partagé par deux appelants serait de la généricité anticipée. À
    rouvrir au troisième consommateur, s'il n'a rien à voir avec le TTS.

  *Renversé par un appareil réel :* on avait écarté l'idée qu'un focus posé
  **avant** la microtâche de démasquage (donc sur un champ encore `password`) puisse
  poser problème — sur Chrome, exact, `hasBeenPasswordField` couvre tout focus ultérieur.
  Constat sur tablette **Firefox** (écran tactile, septembre 2026) : GeckoView ne
  recalcule la configuration du clavier qu'à l'**entrée de focus**, jamais au changement
  de type d'un champ déjà focalisé ni au tap sur un champ déjà focalisé. Le focus
  d'arrivée sur un champ **encore masqué** était donc précisément ce qui protégeait la
  dictée ; tout focus posé **plus tard**, une fois le champ redevenu `text` (retour de
  main après « Écouter », « Cacher et écrire », touche d'accent, tap direct), rallumait
  les suggestions. Corrigé par un remasquage à **chaque** entrée de focus (pas seulement à
  l'insertion), restreint à Firefox tactile (`remasquageUtile`) : Chrome n'en a pas besoin
  et y payait un coût mesuré (curseur remis à 0 par Chrome au rendu suivant un changement
  de type sur un champ focalisé) ; le rejet du même cycle au clavier physique/Tab et
  l'annonce possible d'un lecteur d'écran sont documentés dans l'en-tête d'
  `ui/anti-suggestion.ts`, pas recopiés ici.

**Règle de code : tout `.focus()` dont la cible peut être un champ `[data-unmask]` passe
par `focaliserChamp` (`ui/anti-suggestion.ts`)**, jamais un `el.focus()` direct — sinon le
champ garde son type `text` à l'entrée de focus et les suggestions reviennent sur Firefox
tactile. Sur tout autre élément (bouton, tuile…), `el.focus()` reste correct.
*Rejet écrit :* pas de gate statique (règle ESLint ou test façon `erreurs-journal-gate`)
pour cette règle. La cible d'un `.focus()` est rarement déterminable statiquement, et les
appelants sont peu nombreux : tous ont été vérifiés un par un à l'introduction de
`focaliserChamp`. La spec `e2e/anti-suggestion-focus.spec.ts` garde les chemins existants.

**Règle : un bloc inséré AVANT un bouton auto-focalisé porte `role="status"`.** Le motif
revient dans tout le dépôt — le lien d'étayage sous un verdict (#490), le rappel des mots
difficiles en fin de séance d'orthographe (#618) — et il a la même conséquence à chaque
fois : l'écran est rendu d'un coup par `innerHTML`, le focus part sur le bouton d'action
(« Continuer ▶ », « Continuer encore un peu »), et tout ce qui **précède** ce bouton dans
le DOM devient inatteignable en Tab **avant** (seul Shift+Tab y ramène). Ce n'est pas une
violation de 2.4.3 — l'ordre de lecture reste logique — mais sans région live, un enfant
au lecteur d'écran n'apprendrait jamais que le bloc existe. Le correctif retenu est
l'**annonce** (`role="status"` + `aria-atomic="true"` sur le conteneur), **pas** le
réordonnancement du DOM : mettre le contenu après le bouton casserait l'ordre de lecture
pour tout le monde afin de servir la tabulation d'une minorité. La non-atteignabilité en
Tab avant est donc un **compromis assumé, écrit ici pour ne pas être relu comme un
oubli**. Ne pas détourner pour ça la région `#revStatus` de la révision espacée, réservée
au verdict de l'item en cours (annoncé puis vidé) : deux responsabilités dans une même
région finissent par se marcher dessus.

**Règle (checklist) : une région vivante (`role="status"` / `aria-live`) vide ne passe
jamais par `display: none`.** Son premier message n'y est alors pas annoncé de façon
fiable : la région doit rester dans l'arbre d'accessibilité, vide mais présente (la
masquer visuellement sans la retirer, ou ne rien styler quand elle est vide). Cas posé
par `#partageSeuil` et `#partageCopie` (#734).

**Cohérence typographique d'un nombre groupé révélé, à surveiller (avis
`relecteur-accessibilite`, #501).** Tout nombre groupé révélé (`formatReponseRevelee`, cf.
[Logique pure](core.md)) inséré en HTML devrait recevoir le même traitement typographique que
dans l'énoncé (`.bignum` via `wrapGrandsNombres`), pas seulement à la génération de
l'exercice — aujourd'hui absent de `.mark.wrong .sol`, `.sprint-sol`, du verdict de révision
et de `.ans-corrige`. Ce n'est **pas** un blocage WCAG (U+202F est une espace « glue » : les
moteurs de rendu n'y coupent pas de ligne, et aucun nombre ne débordait au viewport Pixel 5,
constat de l'auteur des tests e2e) — une cohérence de style (`tabular-nums`, taille) restée à
faire.

### Décor animé : figer, et décor de saison (#785)

**Figer le décor** arrête la forêt animée et les flocons, **et seulement eux** : l'aide
animée, les effets de réussite, la luciole et la pluie de cookies continuent
(« Réduire les animations », qui coupe tout cela aussi, garde son fonctionnement et **inclut**
« Figer le décor »). Logique pure et stockage dans `core/decor.ts` (trois clés, cf.
[Données & profils](donnees-et-profils.md)) : `decorFigeEffectif(fige, animationsReduites)`.

- **Un seul effet visuel** : la classe **`html.decor-fige`**, posée par `rafraichirDecor`
  (`ui/footer.ts`) et lue par les feuilles (`foret.scss` : `.home-foret .sway` ;
  `decor-saison.scss` : `animation-play-state: paused`, flocons immobilisés sur place, jamais
  cachés).
- **Bouton `#footerDecor` « Arrêter le décor » / « Relancer le décor »** : module **partagé**
  `ui/footer.ts` (`initFooterDecor(reglage)`) dans l'appli, la vitrine et le guide. Il ignore
  **où** le réglage vit : l'appelant fournit `{lire, ecrire}` (profil actif dans `main.ts` ;
  appareil dans `vitrine.ts` et `guide.ts`). C'est le **texte** qui porte l'état (pas
  d'`aria-pressed`) ; une région `role="status"` posée **vide** à l'init annonce
  « Décor arrêté. » / « Décor relancé. » au seul clic (vidée puis réécrite au frame suivant,
  pour que deux clics de suite soient annoncés). Livré `hidden` dans le balisage ; masqué par
  `mouvementReduit()` (case du profil **ou** `prefers-reduced-motion` de l'appareil, écouté
  par `surMouvementReduitChange` : un seul écouteur sur la requête média, qui prévient ses
  abonnés, le bouton ici et la case des Préférences dans `main.ts`).
- **Accueil seulement dans l'appli** : `setToolbar` (`navigation.ts`) pose `body.accueil-actif`,
  et `footer.scss` masque le bouton partout ailleurs (`body:not(.accueil-actif)`).
- **Case `#prefDecor` « Figer le décor »** (`ui/preferences.ts`, juste sous « Réduire les
  animations »), mise à jour **sur place** par `majCaseDecor` (le focus reste sur la case) :
  cochée **et désactivée** quand les animations sont réduites, avec la phrase « Déjà inclus… »
  (profil, sinon appareil, via `mouvementReduitSysteme`). Le réglage mémorisé n'est pas touché :
  décocher « Réduire les animations » rend la case à son état d'avant.
- **Décor de saison** : `core/decor-saison.ts` (`saisonDu(date)` → `'noel'` du 1er au 31
  décembre à l'heure **locale**, `FLOCONS` : 16 flocons à positions/durées fixes, sur quatre
  plans `PlanFlocon` : loin, milieu, devant, premier-plan) ;
  `ui/decor-saison.ts` (`majDecorSaison(repere, date)`) pose un **calque FIXE** qui couvre
  l'écran (`.decor-saison`, `aria-hidden`, `pointer-events: none`), **peint SOUS le contenu**
  (`z-index: -1`, `decor-saison.scss`), inséré avant le repère : `#home > .big` à `render.ts`,
  `.v-hero` sur la vitrine. Il tombe donc sur toute la hauteur de l'écran. **Jamais** sur le
  guide, un autre écran ou à l'impression ; **masqué en couleurs forcées** ; idempotent, et hors
  saison rien dans le DOM. Chaque flocon a un **cristal unique** tiré de sa graine
  (`brancheCristal`, cf. [Core](core.md)). Seul le **premier plan** est flou. Animée en
  `transform`/`opacity` seulement ; couleur par le token `--flocon` (`base.scss`, `themes.scss`),
  plus marqué en `--flocon-proche` pour les plans de devant ; contraste tenu **par plan** par
  `tests/contraste-decor-saison.test.ts`. Liste de motifs **fermée** : flocons,
  sapin, cadeaux, guirlandes, bonnet, aucun motif religieux ; tout autre passe par le mainteneur.
  La forêt continue de bouger en décembre.
- **Forêt de sapins en décembre** : `fichierForet(date)` (`core/decor-saison.ts`) choisit
  `foret-pied-noel.svg` du 1er au 31 décembre, sinon `foret-pied.svg` ; `main.ts` (accueil) et
  `vitrine.ts` l'appellent **au chargement de la page** (une appli restée ouverte au passage du
  1er décembre change de forêt au rechargement, hors périmètre acté). Le guide garde toujours
  `foret-pied.svg`. Les deux SVG sont **générés** par `npm run forest:gen`
  (`tools/forest/generate-forest.mjs`) : `composeForest(seed, n, saison)` compose la même scène
  (mêmes arbres, plus hauts sur les bords), `buildSapin` dessine un sapin en trois étages
  coniques au bord du bas festonné d'un coin à l'autre (demi-cercles tracés dans le contour),
  neige sur les épaules, vert bleuté, **ni fruit ni étoile** ; un sapin sur trois, en nombre
  fixe, porte des guirlandes de boules (`guirlandesSapin`, tirées après le reste du sapin) ;
  en décembre, voile de neige sur la colline et moins de touffes d'herbe.
  Les sapins portent les mêmes classes d'animation que les arbres (`.sway`) : « Figer le décor »
  et « Réduire les animations » les arrêtent. Le fichier de décembre (~89 Ko) est plus léger que
  l'habituel (~437 Ko). Le script ne s'exécute en ligne de commande que lancé directement ;
  `composeForest` est importable par les tests.
- **Vitrine sous la neige** : `.v-hero` et `.v-section` n'ont **plus de fond propre**. Le vert
  des sections `--soft` est peint par un `::before` en `z-index: -2`, sous les flocons. En
  décembre, les blocs de texte posés à même le fond (`.v-texte`, dont quatre enveloppes
  ajoutées dans `index.html`) reposent sur un **panneau de verre dépoli** (`vitrine.scss`,
  bloc « Verre dépoli », sous `@media screen`). Contraste tenu sur le vert et sous le verre.
- **Accueil de l'appli** : la ligne d'aide `#home > .printlink` est dans un **bloc blanc toute
  l'année** (`home.scss`), pour rester lisible sous les flocons.
- **Renvoi côté encadrant** : cf. [Espace encadrant](espace-encadrant.md).
- Trophées de Noël : cf. [Gamification](gamification.md).

**Destins de relecture (#585) :**

- *Rejet écrit :* la case « Figer le décor » change d'état (cochée, désactivée) **sans annonce
  vocale** quand « Réduire les animations » est cochée. C'est un état **dérivé**, porté par la
  case elle-même et par la phrase « Déjà inclus… » lue avec son libellé ; l'annoncer doublerait
  l'annonce de la case qu'on vient de toucher.
- *Rejet écrit :* **pas de repli `MediaQueryList.addListener`** pour l'écoute de
  `prefers-reduced-motion`. Les cibles de build Vite (baseline) excluent Safari < 14, seul
  navigateur à ne connaître que `addListener`.
- *Checklist :* **une case `disabled` ne garde pas `cursor: pointer`** (ni sur l'`input` ni sur
  son `label`) : motif `.pref-toggle:has(input:disabled)` dans `src/styles/profiles.scss`.
- *Rejet écrit (relecture de langue) :* la mention reste « Déjà inclus… », sans sujet
  explicite, alors que « C'est déjà le cas avec… » était proposé comme plus concret pour un
  CE2. Le critère 7 de #785 fixe la mention « déjà inclus », et `e2e/decor-figer.spec.ts` la
  tient. La reformuler demande de rouvrir le critère, pas de corriger le libellé.
- *Rejet écrit (relecture qualité) :* `body.accueil-actif` est posé par `setToolbar`, au
  moyen d'un indicateur `accueil`, plutôt que par un `data-ecran` générique posé par
  `route()`. Accepté tant qu'un seul écran en dépend ; au deuxième, passer au `data-ecran`.
- *Rejet écrit (relecture qualité) :* `.footer-decor-etat` recopie le motif `.sr-only`
  d'`accessibility.scss`, que la vitrine et le guide ne chargent pas. Accepté pour un seul
  besoin ; au troisième, extraire le motif dans `base.scss`, que les trois pages chargent.
- *Rejet écrit (relecture qualité) :* **le flou du verre de la vitrine est recalculé à chaque
  image** (les flocons bougent dessous). Coût accepté. Repli prévu : retirer le flou, puisque le
  voile seul tient 4,5:1. À vérifier sur la tablette avant la mise en prod.
- *Rejet écrit :* **un panneau ajusté (`fit-content`) peut dépasser la fin d'une ligne coupée**
  de la largeur d'un mot. Limite de CSS, tolérée par `e2e/decor-vitrine-verre.spec.ts`.
- *Rejet écrit (relecture qualité) :* **le vert des sections `--soft` est écrit deux fois en
  littéral** (`#c7e2ce`, dans le `::before` de `.v-section--soft` et dans le voile du verre).
  Gardé ainsi : `tests/contraste-decor-saison.test.ts` lit les deux par expression régulière et exige
  qu'ils restent égaux. Une variable SCSS, compilée, serait illisible pour ce test.

### Dessins à choisir et focus d'une fiche à dessins (#826)

- **Mixin `etapes-et-dessins`** (`styles/_choix-dessins.scss`) : mise en page « étapes +
  trois dessins », commune au runner QCM (`lecon-mode.scss`), à la révision
  (`revision.scss`) et au bilan guidé (`bilan-parcours.scss`). Elle garde un dessin d'étape
  et un dessin proposé à la même largeur ; ne pas la recopier écran par écran.
- **En révision**, un dessin proposé se rappelle après une erreur par son texte (« le dessin
  A ») et son libellé complet en `.sr-only`, jamais par le SVG.
- **Pas de focus automatique** quand une suite de dessins (`.motifs`) précède le premier
  champ d'une fiche (le clavier de la tablette couvrirait les dessins) : le focus va au titre
  de la fiche (`ui/navigation.ts`).

**Checklist (#826, jugement)** : une nouvelle vue riche de choix se vérifie sur les quatre
écrans qui la posent : runner, révision, bilan guidé, séance partagée, et dans le rappel de
la réponse donnée après une erreur.

### Checklist a11y issue de #772 (jugement, pas de gate)

- **Un libellé visible en `aria-hidden` voisin d'un groupe** : le nom accessible du groupe
  **commence par ce libellé** (SC 2.5.3, Label in Name). Cas : « Leçons de : » + groupe
  « Leçons de la classe » (`classeEnteteHTML`, `catalog-nav.ts`).
- **Une coche en `::before` avec texte de remplacement `/ ''`** : poser aussi une
  déclaration de repli **sans** la barre (un navigateur qui ne connaît pas `/ ''` ignore
  la déclaration entière, et la coche disparaît), et **vérifier sur la tablette** (Firefox/GeckoView).
- **Un `outline` posé sur un enfant d'un conteneur en `overflow: hidden` est rogné.** Le segment
  partagé l'est, et le sélecteur de classe le surcharge ; tenu par une garde e2e.

### Checklist a11y issue de #719 (dictée de texte, jugement)

- **Une bascule `aria-pressed` garde un libellé CONSTANT** et son état « pressé » se voit
  autrement que par la couleur : un indice de forme (l'œil de « Montrer les mots de la liste »
  devient une coche, `ortho-dictee-texte.ts`). Changer AUSSI le libellé ferait annoncer l'état
  deux fois.
- **Un marquage que le lecteur d'écran tait** (le gras d'un `<strong>`) s'accompagne d'une
  région `role="status"` qui dit ce qui vient de changer (« 2 mots de la liste sont en gras
  dans le texte. »).
- **Un outil répété sur chaque ligne d'une liste** (bouton, champ, `<summary>`) porte le libellé
  de sa ligne dans son nom : en `.sr-only` à la suite du texte visible, jamais en `aria-label`
  qui le remplacerait (SC 2.5.3). Un état affiché dans un `<summary>` (« (aucun) ») vit dans
  son propre `<span>`, seul réécrit ensuite : réécrire le `summary` entier efface le libellé
  `.sr-only`. Tenu par `tests/encadrant-dictee-texte.test.ts`.

**Rejet écrit (décembre 2026)**, à ne pas re-remonter : renommer la bascule en « Mots de la
liste en gras » (un nom d'état plutôt qu'un verbe). Un enfant de CE2 comprend mieux un verbe
d'action ; `aria-pressed` porte l'état, et le libellé reste celui de l'action.

### Checklist a11y issue de #777 (parcours de bilan, jugement)

- **Tout élément `position: sticky`** (barre d'avancement du parcours,
  `src/styles/bilan-parcours.scss`) a son **`scroll-margin-top`** sur les cibles de focus
  (sinon le champ focalisé passe sous la barre) et **se désactive sous 600 px de hauteur**
  (un clavier virtuel ouvert ne laisse plus de place au contenu).
- **Un champ se nomme par l'énoncé** et est **décrit** (`aria-describedby`) par le **numéro de
  question puis la consigne**, dans cet ordre.
- **Une liste à `list-style: none` porte `role="list"`** (WebKit/VoiceOver perd sinon la
  sémantique de liste).
- **Un choix exclusif persistant suit le patron « Radio Group »** (`role="radiogroup"` +
  `role="radio"`/`aria-checked`, tabindex mobile, flèches via `radioVisee` de `segment.ts`),
  jamais `aria-pressed` : c'est la règle du composant segment, appliquée aux choix QCM du
  parcours (`.bp-choice`). Un temps écarté à la relecture de #777, puis aligné sur cette règle.
- **Les phrases d'un écran de parcours vivent dans le noyau** (`TEXTES_PARCOURS`,
  `libelleTitreRecap`…, `core/bilan-parcours.ts`, testables) ; l'écran les importe.
- **Une règle de justesse partagée par un widget et une correction différée** vit dans
  `core/regles-justesse.ts`, jamais recopiée (parité tenue par `tests/widgets-juste.test.ts`).

**Rejets écrits (#777)**, à ne pas re-remonter :
- **L'`aria-label` d'un choix à vue riche (fraction : « trois quarts ») diffère du texte visible (3/4 empilé)** : critère 2.5.3 (Label in Name) non tenu pour la commande vocale ; mesuré sur les seuls choix à vue riche (fractions, terminaisons surlignées), écarté : un libellé visible redondant coûterait plus qu'il n'apporte à ce public.
- **`scrollTo({ behavior: 'smooth' })` ignore `prefers-reduced-motion` et `html.anim-reduced`** (critère 2.3.3, AAA seulement,
  41 occurrences dans 15 fichiers) : écarté ici. Un helper commun `defilerEnHaut()` qui respecte la
  préférence serait un **chantier à part**.

### Un geste à bornes discrètes n'appelle pas le motif `listbox` (#716)

Règle de jugement, issue de la relecture a11y du widget à deux bornes. Quand un widget
fait choisir un **intervalle** d'éléments, le réflexe est d'adopter
`role="listbox" aria-multiselectable="true"` + `aria-selected`, motif standard de la
sélection multiple. Il ne convient que si la sélection **s'étend pas à pas**
(Maj+flèches) : c'est ce qu'il sert, et c'est tout ce qu'il sert. Un geste qui ferme son
intervalle en un nombre **fixe et petit** d'activations n'en a aucun usage — l'adopter
importerait un mode de navigation (tabindex roving, conventions clavier) pour un besoin
inexistant, et casserait le Tab+Entrée que l'enfant a appris sur toutes les autres
leçons. Garder le `<button>` par élément.

Corollaire, et c'est le vrai défaut du bouton simple : **`aria-pressed` porte un contrat
d'activation**, pas seulement un état. Qu'un élément soit « appuyé » sans avoir été
touché n'est pas un mensonge (l'état est calculé, comme après un « tout sélectionner ») ;
ce qui ment, c'est la promesse implicite que le réactiver le décochera. Quand ce n'est pas
le cas, **la règle du geste s'énonce dans la consigne** — affichée *et* lue par la synthèse
vocale — parce que l'ARIA ne peut pas la porter. D'où la consigne de #716 : « Montre le
groupe nominal de la phrase : touche son premier mot, puis son dernier mot. »

### Un contenu qui déborde doit dire qu'il défile (#711)

Règle de jugement, pas mécanisable : dès qu'un composant est plus large que la scène et
s'en remet au défilement horizontal, il doit le **signaler** — texte discret ou indice
visuel. On ne peut pas compter sur la seule avance automatique pour révéler le hors-champ
colonne par colonne : elle couvre le remplissage séquentiel, pas la vue d'ensemble avant
la première saisie, ni une navigation libre au clavier. Sur tablette et smartphone — la
cible du produit — les barres de défilement sont en surimpression et invisibles tant
qu'on n'a pas fait le geste : il n'y a donc **aucun** indice par défaut.

Posé par le tableau de conversion (#711) : sa tranche de colonnes est désormais fixe, sept
colonnes pour les longueurs, alors que `.sprint` plafonne la scène à 600 px. Le
débordement y est la situation normale et non plus un cas limite de petit écran. La case
active, elle, est ramenée dans le champ à chaque déplacement (`garderCaseActiveEnVue`,
`ui/lecon-tableau.ts`).

Le signalement a été traité par le lot 3 de #711, en **deux registres distincts**, et c'est
la partie réutilisable de la règle :

- un **signal permanent et muet** — une **jauge de défilement** sous le cadre (`.tc-jauge`,
  `styles/tableau-conversion.scss`), dont le curseur est piloté par le runner d'après la
  position de défilement **réelle** et non par une media query. Une jauge figée affirmerait
  une suite inexistante, et plus catégoriquement qu'un signal discret ne le ferait ;
- une **phrase à la demande** — l'invitation à tourner l'appareil, rangée dans l'**aide
  contextuelle** du mode (`core/aide.ts`, entrée `tableau`, champ `alternative`), donc
  ouverte au 1er lancement puis rejouable par le bouton « ? ». Elle promet « plus de
  colonnes » et non « tout le tableau » : la rotation suffit sur un téléphone ou une
  tablette courants, pas sur les très petits écrans.

**REJET ÉCRIT, chiffré — le fondu de bord (`mask-image`) ne peut pas servir de signal.**
C'était la première piste, et elle paraît évidente. Un masque ne découpe pas : il multiplie
l'alpha de **tout** le contenu sous la bande — y compris d'un chiffre ou d'un nom d'unité
entièrement visibles, pas seulement de ce qui est déjà coupé — et compose le résultat sur le
fond de scène. Mesuré avec `tools/contrast/wcag.js` sur les six thèmes et les huit couples
présents dans le tableau : le couple contraignant est le nom d'une unité non étudiée
(`--grey` sur `--paper`), qui n'a que **4,54:1** de marge à pleine opacité. Un fondu conforme
à AA doit donc s'arrêter à **0,80** d'opacité au bord, c'est-à-dire ne presque rien estomper.
Il n'y a pas de réglage qui marche : le signal est soit illisible, soit invisible. La règle
se généralise à tout composant qui défile — **un signal de hors-champ ne se prend pas sur
l'opacité du contenu, il se pose à côté.**

**Règle qui en sort, et c'est elle qui se réutilise : le signalement d'un débordement se
fait dans l'écran, l'explication se fait dans l'aide.** Un texte posé dans l'écran
d'exercice se relit à chaque question : le `designer-ux-enfant` relève qu'il devient du
bruit ignoré dès la 3ᵉ lecture, prend de la hauteur là où elle manque, et cadre le
défilement comme un obstacle plutôt que comme la suite du contenu. Le
`specialiste-troubles-apprentissage` ajoute qu'un conseil qui ne tient pas sa promesse coûte
plus qu'il ne rapporte à un enfant qui s'appuie sur des consignes fiables. L'écran garde
donc le signal, muet et toujours vrai ; l'aide garde la phrase, disponible sans être
imposée. Arbitrage du mainteneur sur #711, écart au critère 13 de l'issue tracé par un
commentaire daté.

Corollaire de largeur, valable au-delà de cette leçon : **avant de rétrécir le contenu,
regarder ce que les cadres retiennent**. Ici le vrai plafond n'était pas `.sprint` (600 px)
mais `.sheets` (210 mm ≈ 794 px, la largeur « page A4 » des feuilles d'exercices). Les deux
sont relevés pour ce seul runner (`.sprint.tc-runner`, `.sheets:has(.tc-runner)`), ce qui a
suffi : aucune colonne n'a eu à maigrir, aucun nom d'unité à se couper.

### Sprint sans pression temporelle (#223)

**Sprint sans pression temporelle (#223)** — 3ᵉ préférence de profil
(`ProfilePrefs.sansPressionTemporelle`, accesseur `sansPressionTemporelle()`, toggle
`#prefSansChrono` « Masquer le minuteur » dans le bloc Accessibilité), pour les profils
dys/TDAH chez qui le décompte visible est anxiogène. Vit dans la méta (survit à
« Réinitialiser », exporté/fusionné avec le reste de `prefs`). Quand actif, `runSprint`
**n'affiche ni `#sprintTime` ni `#sprintScore`** (révélés seulement au bilan), recentre
le HUD (`.sprint-hud--calme`, ou pas de HUD du tout sans badge de filtre) et **ne pose
jamais `.low`** (pas de signal d'urgence). Le **temps continue d'être mesuré** : `sprintTick`,
les records/médailles/XP/objectif et `recordRun(…, SPRINT_MS)` sont **inchangés et communs**
(pas de classement séparé ; le temps ne départage jamais, `ms` constant). **Fin douce** :
à l'épuisement des 5 min, `sprintTick` pose `sprintTimeUp` et stoppe le ticker au lieu de
couper net ; la finalisation attend la **fin de la question en cours** (`sprintAnswer` /
`sprintContinue`). Réglage **non transverse** (propre au sprint), d'où un point distinct du
trio #42 ci-dessus.

### Sprint : écouter l'énoncé pendant le chrono (#630)

Le sprint chronométré était le **seul** écran d'exercice sans accès à l'oral — non par
décision (#42 ne l'évoque pas), par défaut de câblage. Il est désormais branché sur la
même greffe que les autres runners (`bindConsigneTts`), posée dans `.sprint-theme` —
la ligne « matière + leçon » commune aux **trois** rendus du mode (saisie, QCM,
correction), pour que le bouton ne se déplace jamais d'une forme de question à
l'autre. Deux réglages propres au chrono (`ConsigneTtsOptions`, cf. Accessibilité #42
ci-dessus) : **`auto: false`** — le mode réécrit son écran à chaque question, la
lecture automatique du profil ferait de CHAQUE question « la première » et
enchaînerait 20 à 60 énoncés en 5 minutes — et **`exclusif: true`** — un second clic
pendant la lecture ne relance pas, pour ne pas empiler un second gel du décompte sur
la fin du premier. Un troisième réglage, **`onLecture(enCours)`**, notifie l'appelant
au démarrage et à la fin de chaque lecture : un seul point de code pose et retire donc
à la fois l'état visuel « ça parle » du bouton et le gel du décompte — deux états tenus
en synchro à la main auraient fini par diverger.

**Décompte à plusieurs causes** (`core/sprint-decompte.ts`, cf. [Logique
pure](core.md)) : le sprint gelait déjà le temps pendant la correction d'une erreur ;
écouter l'énoncé ajoute une SECONDE cause de gel, et les deux peuvent se chevaucher
(écouter pendant qu'une correction est affichée). Une seule notion de pause, le temps
ne repartant que quand la DERNIÈRE cause est retirée. `gelePar('lecture')` distingue
« le temps est arrêté par l'écoute » de « une correction attend Continuer »
(`gelePar('correction')`) : les confondre ferait ignorer une réponse tapée pendant
l'audio, ou pire, sauterait la question sur Entrée (routée vers « Continuer » dès que
le décompte est gelé). L'écoute ne coûte rien à l'enfant (le gel est borné exactement à
la durée de l'audio et se lève tout seul) et ne lui achète rien (réécouter dix fois ne
fait gagner que dix fois le temps d'écouter) ; changer de question coupe toujours la
lecture en cours (`stopTts()` dans `sprintNext`). **Filet de sécurité** : au-delà de
30 s sans `end`/`error` de la synthèse (silence connu de certains moteurs mobiles), la
lecture est considérée terminée d'office — sans lui, ce silence gèlerait le décompte
pour toujours et le sprint ne se terminerait jamais.

**État visible, double codage** : le minuteur porte un liseré pointillé
(`.sprint-time.en-pause`) et un badge à mot (`#sprintPause`, posé VIDE et caché dès le
lancement pour ne pas faire sauter la largeur du HUD au premier clic), tous deux
DÉRIVÉS du décompte (`sprintSyncPause`) plutôt que poussés à la main dans chaque
branche qui gèle ou dégèle — un premier jet qui les poussait en avait oublié une :
après une écoute suivie d'une erreur, le témoin restait allumé pour tout le reste de
la partie. Les deux suivent spécifiquement la cause `'lecture'`, pas la pause en
général : une correction affichée gèle aussi le temps mais se signale déjà par sa
propre présence à l'écran. La couleur seule n'est pas le signal, déjà prise par le
rouge des 30 dernières secondes (`.low`).

**Gate du texte parlé** (`tests/sprint-tts-gate.test.ts`, cf. [Tests](tests.md)) :
échantillonne 40 tirages par (leçon, niveau) du pool éligible (`estEligibleSprintHorsNiveau`,
cf. [Logique pure](core.md)) et échoue si l'une de ses questions ne donne rien à lire
(`texteItemParle` vide) sans que la leçon soit explicitement exclue
(`excludeFromSprint`) ou dotée d'un `parle` non vide — un bouton « Écouter » présent
et muet sur une partie seulement des questions serait vécu comme une panne.

**Deux trous d'accessibilité comblés à cette occasion** : une bonne réponse n'était
annoncée par rien dans la région live (`#sprintStatus`) — seule la branche erreur le
faisait (SC 4.1.3) —, et le focus clavier repartait sur `<body>` à chaque question QCM
au lieu du premier bouton de choix (`Tab` recommençait depuis la barre du haut à
chaque question). Les deux textes qui documentent l'exception « sprint » de la
lecture automatique — le toggle encadrant (`ui/encadrant-reglages.ts`) et la ligne en
lecture seule des préférences enfant (`ui/preferences.ts`) — nomment désormais le
sprint explicitement plutôt que de laisser deviner pourquoi il fait exception.

### Sprint : Entrée et le tableau de correction (#756, rejet écrit)

Au sprint, **Entrée vaut « Continuer » partout sauf sur « Pourquoi ? »** (`onSprintEnter`,
`ui/sprint.ts`) : sur ce bouton, elle déplie ou replie le tableau, et une Entrée maintenue
ne le fait pas clignoter (`e.repeat`). La **zone défilante du tableau** (`.rang-defile`,
focalisable pour qu'on puisse la faire défiler au clavier à 320 px) **n'a pas d'action
propre** : ses flèches la font défiler, et Entrée y garde le sens de tout l'écran de
correction, « Continuer ». La question est venue en relecture d'accessibilité : Entrée
sur cette zone focalisée enchaîne sur la question suivante. **Écartée** : il n'y a rien à activer dans
cette zone, et lui donner une exception de plus ferait d'Entrée une touche dont l'effet
change selon un focus que l'enfant ne voit pas forcément.

### Mode « la virgule est à placer » : trois rejets écrits (#711 lot 4)

Le troisième mode du tableau de conversion a fait remonter trois inquiétudes en relecture
d'accessibilité, toutes **écartées**, avec leur mesure — pour qu'un prochain audit ne les
re-remonte pas à l'identique.

**Les emplacements de virgule ne sont pas des cibles tactiles, et n'ont pas à l'être.**
`.tc-fente` n'a ni listener, ni rôle, ni focus, et porte `aria-hidden` : WCAG 2.5.8 (24 px)
comme 2.5.5 (44 px) ne s'appliquent qu'aux cibles interactives. Le geste passe par le pavé,
dont les boutons font 56 px. La mesure qui ferme le sujet : l'écart inter-colonnes du
tableau fait **12 px**, et le porter à 44 px suppose de mordre sur les cases voisines, qui
sont elles-mêmes des boutons — deux cibles ne peuvent pas se disputer la même zone sans que
l'une vole les taps de l'autre. Contrainte géométrique, pas un réglage de style.

**Une seule région live pour l'écho de saisie et les messages de virgule.** `#tcStatus`
porte les deux, et ce n'est pas le cas de figure que le dépôt s'interdit par ailleurs (cf.
`#revStatus`, plus haut) : là-bas deux responsabilités de **rythmes opposés** se
marchaient dessus ; ici tout message vient d'un geste de l'enfant, un par geste, et
`announce()` remplace le contenu — le dernier gagne, ce qui est le comportement voulu. Le
verdict, lui, garde bien sa région séparée `#tcVerdict`.

**Les raccourcis clavier `,` et `.` ne sont pas un chemin d'accessibilité.** Ils servent la
saisie au clavier physique. Un lecteur d'écran en mode navigation intercepte les touches de
toute façon ; le chemin accessible est le pavé à l'écran. Une touche **maintenue** est en
revanche neutralisée (`e.repeat`) : là où un chiffre maintenu réécrit la même valeur, une
virgule maintenue clignoterait entre posée et retirée.

### Tableau de conversion : une seule recherche des colonnes de la question (#711 lot 5)

**REJET ÉCRIT — réécrire à la main un `findIndex` d'unité.** Les modules `core/tableau-*`
et `ui/lecon-tableau.ts` partagent
`indicesQuestion(colonnes, uniteConnue, uniteDemandee)` (`core/tableau-verdict.ts`), qui rend
la paire **donnée / demandée**. On n'écrit pas sa propre recherche. La raison : une paire
**triée gauche / droite** se substitue sans bruit à une paire donnée / demandée, et tout
continue de marcher sur les conversions vers la droite (le cas le plus fréquent), le défaut
n'apparaissant que sur les conversions vers la gauche. `bornesColonnes` existe pour qui veut
explicitement l'ordre du tableau ; il passe lui-même par `indicesQuestion`.
