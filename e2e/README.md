# Tests e2e (Playwright)

Smoke tests de **navigation et de rendu réel**, complémentaires des tests
**Vitest** (`tests/`, logique pure sans DOM). Ils pilotent l'application dans un
navigateur (profil mobile Chromium — cœur de cible tablette/smartphone) pour
attraper les régressions que la logique pure ne voit pas : crash de rendu au
lancement d'un exercice, navigation par hash cassée, écran d'une catégorie
vide, etc.

## Lancer

```bash
npm run test:e2e            # tout le harnais (démarre un serveur Vite tout seul)
npx playwright test --ui    # mode interactif (debug)
```

Au premier usage, installer le navigateur : `npx playwright install chromium`.

Playwright démarre **deux** serveurs (`webServer` dans `playwright.config.ts`),
l'app étant servie sous `/Ludaskia/` dans les deux cas. En local, un serveur déjà
lancé sur le port visé est réutilisé.

| Port | Quoi | Pour qui |
| --- | --- | --- |
| **4173** | `npm run dev` | toutes les specs, via `gotoHash` |
| **4174** | `npm run build` + `vite preview` (export `PROD_URL`) | `offline.spec.ts` |

Pourquoi deux : le **service worker est volontairement désactivé sous le serveur
de dev** (#306). Un SW enregistré là sert d'un test à l'autre les assets mis en
cache par le précédent, et les échecs qui en découlent sont différés et
incompréhensibles. La spec hors-ligne a pourtant besoin d'un vrai worker : elle
vise donc le **build de production**, où elle exerce le vrai précache et non une
approximation. Elle navigue en URL absolue (`PROD_URL`), pas via `gotoHash`.

⚠️ `reuseExistingServer` est actif hors CI : si un serveur de dev tourne déjà sur
4173 **depuis un autre dépôt ou un autre worktree**, Playwright le réutilise et
vous testez du code périmé (404 inexplicables). Vérifier que le port est libre,
sinon lancer avec une config temporaire sur des ports isolés.

**Symptôme qui trompe** : ce n'est pas toujours un 404. Un test peut échouer sur une
assertion qui semble juste au vu du code qu'on vient d'écrire — le réflexe naturel est
alors de chercher le bug dans sa propre logique, alors que la suite entière tourne
silencieusement contre le build **d'avant** ce changement, servi par le serveur oublié
d'un autre worktree. Aucun avertissement de Playwright ne signale la réutilisation.
**Réflexe avant de creuser son propre code** : vérifier qui écoute sur 4173
(`netstat -ano | findstr :4173` sous PowerShell, `lsof -i :4173` sous POSIX) et
rapprocher le PID du bon worktree, ou dans le doute couper ce serveur avant de relancer
`npm run test:e2e`.

## Conventions

- **Tester le contenu de la branche** : les leçons **ajoutées dans la même PR**
  ont leur spec (ex. `numeration.spec.ts`, #98) — elle atterrit sur `main` avec
  la leçon. Ne pas tester une leçon vivant sur une **autre** branche ouverte. Un
  smoke test ne doit pas devenir rouge parce qu'une leçon d'un autre lot a bougé.
- Naviguer via `gotoHash` (helpers) ; vérifier l'absence d'erreur de rendu via
  `watchErrors` (exceptions non rattrapées + `console.error` applicatifs).
- **Un test vert dès son écriture doit dire ce qui le ferait rougir.** Un test
  rouge se justifie seul : il décrit ce qui manque. Un test vert d'emblée (critère
  négatif, garde de non-régression, comportement déjà livré) ne garde rien tant
  qu'on n'a pas nommé la mutation qui le casse — et **vérifié** cette mutation en la
  jouant, pas seulement raisonné. Cas mesuré (#702) : un négatif « une activation
  clavier ne déplace pas le focus » posé sur un écran SANS champ de saisie, où il
  n'y a jamais de cible à restaurer. Il passait avec ou sans la garde qu'il
  prétendait tenir, alors qu'il avait été écrit avant le code et par un auteur
  distinct : ni l'antériorité ni l'indépendance ne protègent de ce défaut-là. Écrire
  la mutation en commentaire du test est le minimum ; l'avoir jouée est la règle.
- **Aucun test ne dépend de la date du jour (#785).** Depuis le décor de Noël, décembre change
  ce que voit l'accueil (des flocons tombent sur l'écran) et la 1re partie du mois peut annoncer
  un trophée dans `#celebrate`, dont la modale intercepte les clics. Une spec dont le propos
  n'est **pas** la saison pose donc **`horsDecembre(page)`** (`helpers.ts` : `setSystemTime` au
  14/07/2026, l'horloge continue de s'écouler pour les gardes de double appui et les minuteurs),
  **avant** `addInitScript` pour que les seeds lisant `Date.now()` voient la même date. Une spec
  qui a besoin de décembre fixe **sa** date avec `e2e/decor-aide.ts` (pas une spec : `DATES`
  avec décalage Paris explicite + `timezoneId: 'Europe/Paris'` ; `setFixedTime`, qui fige
  `Date` mais laisse tourner timers et animations CSS). Un échec qui n'apparaît qu'en décembre
  (ou en novembre) est donc un défaut de spec : lui ajouter `horsDecembre`.
  Une fois l'horloge épinglée, une assertion qui compare une date produite par la page à
  `Date.now()` de Node échoue (des mois d'écart) : la comparer à `DATE_HORS_DECEMBRE`
  (cas des deux specs de partage, #719).
- **Une fabrique de seed recopiée une troisième fois part dans un module partagé.**
  Recopier un seed d'un fichier à l'autre est normal tant que ça reste anecdotique ;
  au troisième exemplaire, ce n'est plus un emprunt, c'est une source de vérité
  diffuse — et le jour où le modèle de donnée bouge, les copies divergent en silence.
  Trois cas constatés à la relecture de #706 : `seedListeMaitrisee` entre
  `dictee-comptage.spec.ts` et `dictee-revision-plafond.spec.ts`, `motVierge` entre
  `ortho-choix-mode.spec.ts` et `ortho-liste-acquise.spec.ts`, et `completerEntretien`
  repris d'`ortho-revision.spec.ts`. Ce dernier assume la copie **par un commentaire
  explicite** : c'est le minimum acceptable quand on ne partage pas. Le premier partage
  est fait (`e2e/ortho-liste-maitrisee.ts`, #706) : c'est là qu'iront les suivants. Règle de jugement, pas de gate — rien ne
  mesure « la même fabrique » de façon fiable, et un gate trop zélé interdirait la
  copie délibérée, qui reste parfois le bon choix dans un test.
- **Navigation : `gotoHash`, jamais `page.goto` — parce qu'un `goto` vers l'URL
  courante ne recharge pas.** Sous Chromium, `page.goto` vers l'URL déjà affichée
  (même hash) est un **no-op silencieux** : ni navigation, ni re-rendu. Une boucle
  « je relance jusqu'à tomber sur le bon tirage » ne tire alors qu'**une** fois et
  revoit indéfiniment le premier écran — elle échoue au hasard, et surtout elle
  **ne teste pas ce qu'elle annonce** : la variante qu'elle prétend couvrir n'est
  jamais rencontrée, donc une régression dessus passerait inaperçue. `gotoHash`
  détecte ce cas et force un `.reload()` ; le motif avait été redécouvert trois
  fois (`clic-verbe`, `intercaler-ce2`, `mesures-decimaux`) avant d'être tenu par
  un gate. Tenu par `tests/e2e-navigation-gate.test.ts` (#511) : une spec neuve
  qui écrit `page.goto` vers `app.html` fait échouer `npm test`. Les specs
  antérieures figurent dans sa **liste d'exemptions**, qui décroît PR par PR —
  y ajouter une ligne n'est pas une option pour du code neuf.
  - Une navigation **à froid délibérée** reste légitime : `gotoHash` injecte
    `ENSURE_NIVEAU` (profil CE2, onboardings marqués « vus »), ce qui effacerait
    justement ce que testent `niveau.spec.ts`, `tour.spec.ts` et
    `modales-statiques.spec.ts`. Ces cas s'écrivent dans la liste
    `NAVIGATION_A_FROID_DELIBEREE` du gate, **avec leur raison**.
- **Après une navigation, lire la page avec une lecture qui RETENTE — pas un
  `count()`.** `networkidle` ne veut pas dire « dessiné » : sous charge parallèle,
  le rendu du SPA arrive après. `count()`, `innerText()` et `getAttribute()` sont
  des lectures **one-shot** — elles répondent « 0 » / « vide » à l'instant même,
  sans retenter — là où `expect(locator).toHaveCount()` / `.toBeVisible()` et
  `locator.waitFor()` retentent jusqu'au timeout. Dans une boucle de relance, un
  one-shot juste après le rechargement brûle une tentative sur un écran qui allait
  s'afficher. Intercaler l'attente du rendu :

  ```ts
  await gotoHash(page, 'lecon-...');
  await page.reload({ waitUntil: 'networkidle' });
  await page.locator('.ans').first().waitFor({ state: 'visible' }); // ← le rendu
  trouve = (await page.locator('.ans[data-answer*=","]').count()) > 0;
  ```

  Attendre un marqueur présent dans **tous** les tirages, pas celui qu'on cherche :
  attendre la variante visée exclurait d'emblée les tirages qu'on veut pouvoir
  rejeter (cf. `#revValidate` dans `intercaler-ce2.spec.ts`, présent quel que soit
  le mode de la révision). Tenu par le même gate (#511).
- **Un cas précis dans un tirage à plusieurs branches se BOUCLE, ne se garde jamais
  sous un `if`.** Quand un générateur mélange plusieurs branches au hasard (~50/50
  argent/mesure, encadrement/intercalation…) et qu'un test ne vérifie qu'**une**
  d'entre elles, poser l'assertion sous `if (bonneBranche) { expect(...) }` la rend
  **optionnelle** : sur un run qui tire l'autre branche, l'assertion ne s'exécute
  jamais et le test reste vert sans avoir rien vérifié — il ne dit plus « la règle
  tient » mais « elle tient si le hasard nous y amène ». Boucler à la place jusqu'à
  obtenir la branche visée (relance avec un **plafond** de tentatives, comme les
  autres boucles de ce fichier), puis échouer **explicitement** avec un message
  (`expect(x, 'raison').not.toBeNull()`) si elle ne sort jamais sur le plafond —
  jamais un silence, jamais un `waitForTimeout`. Exemple : la double boucle
  « item d'encadrement ET item d'intercalation » de `reponse-revelee.spec.ts`
  (#501), qui reprend chaque tentative jusqu'à tenir les deux formes sur la même
  fiche avant d'asserter quoi que ce soit sur l'une ou l'autre.
- Rester **ciblé et robuste** : peu de tests, des sélecteurs stables
  (`#btnVerify`, `.cat-empty`, `.lesson-item`…), pas de suite exhaustive fragile.
- **Pas d'import de `src/` dans une spec** : une spec reste une boîte noire du rendu,
  elle ne doit pas rougir parce qu'un module interne a été renommé (l'exactitude du
  catalogue est éprouvée côté Vitest). Un id de leçon connu s'écrit **en dur**. Seule
  exception, centralisée dans `helpers.ts` : `leconsDuNiveau(matiere, niveau)`, pour
  les scénarios qui doivent amorcer le **programme entier** (ex. « toutes les leçons
  mises de côté », #485) — impossible à figer à la main sans pourrir à chaque ajout.
- **Jouer un bilan en parcours (#777)** : amorcer un favori dans `localStorage`
  (`e2e/ludaskia_bilans`, `mode: 'bilan'`) puis le lancer ; l'écran est `#sheets
  .bilan-parcours`. Sélecteurs stables : `#bpStage` (question), `#bpInput` (saisie,
  `data-answer`), `#bpValider` / `#bpPasser`, `#bpPartieSuivante` / `#bpVoirBilan`,
  `.bp-fin-partie`, `.bp-recap`. Les libellés ne sont pas figés : lire les `data-*`. Chaque
  spec recopie son jeu du parcours (`bilan-parcours*.spec.ts`), une spec ne partage pas
  ses helpers de jeu.
- **Sprint déterministe** : le tirage du sprint est aléatoire par nature. Pour tester le
  rendu d'un type de question précis sous sprint, passer par le **composeur de bilan
  personnalisé** scopé à une seule leçon plutôt que mocker l'aléatoire : `bilan-cat-<id>`
  → `#bcSelectNone` → cocher la leçon visée (`.bc-lesson-check[value=…]`) → mode `sprint`
  (`.bc-mode-radio[value="sprint"]`) → `#bcRun` (#64, `ui/bilan.ts`). Le sprint ne tire
  plus que sur cette leçon. Exemple : `e2e/pave-signes.spec.ts`.
- **Atteindre le bilan du sprint sans attendre 5 minutes réelles** : le chrono du sprint
  tourne sur `Date.now()` + `setInterval`, donc rien de plus fiable qu'une horloge
  truquée pour le faire s'écouler — jamais un `waitForTimeout` (non déterministe, et
  bien trop long pour un smoke test). Utiliser l'API `page.clock` de Playwright :
  `await page.clock.install()` **avant** de lancer le sprint (avant le clic sur
  `#scLaunch`/l'appel à `runSprint`, donc avant la création du `setInterval` qui décrémente
  le temps restant), puis `await page.clock.fastForward('05:01')` une fois la dernière
  question répondue pour atteindre `.sprint-done`. Installer l'horloge APRÈS le lancement
  ne fonctionne pas (l'intervalle déjà créé tourne sur l'horloge réelle). Exemple :
  `e2e/je-ne-sais-pas.spec.ts` (« Sprint : valider un champ vide… »).
- **Stubber `speechSynthesis` pour tester le bouton « Écouter »** : Chromium headless
  n'expose **aucune voix** par défaut (`dicteeDisponible()` répond alors `false`, aucun
  bouton n'est greffé), donc une spec qui exerce le TTS doit poser son propre
  `speechSynthesis`/`SpeechSynthesisUtterance` via `page.addInitScript`, **avant**
  `gotoHash`. Pour un scénario qui n'a besoin que du bouton présent/cliquable, un stub
  minimal suffit (`ortho-atelier-ecouter.spec.ts`, `revision-ortho.spec.ts`). Pour
  observer un état PENDANT la lecture puis APRÈS (le gel du décompte du sprint, #630),
  le stub doit rester **sous contrôle du test** : mémoriser l'utterance courante et
  exposer sur `window` une fonction qui déclenche `end` (fin normale) — jamais un vrai
  délai, non déterministe. Exemple enrichi : `e2e/sprint-ecouter.spec.ts`.
- **Semer une clé de données dans `localStorage` : préfixer par le profil actif.**
  `storage.ts` scope toute clé applicative par l'uuid du profil actif
  (`<uuid>/ludaskia_…`, cf. [docs/architecture/donnees-et-profils.md](../docs/architecture/donnees-et-profils.md)),
  sauf `ludaskia_profiles` lui-même. Un `localStorage.setItem('ludaskia_stars', …)`
  posé nu dans un `addInitScript` est donc **silencieusement ignoré** (aucune
  erreur, la clé réelle attendue est `e2e/ludaskia_stars` avec le profil `e2e` par
  défaut d'`ENSURE_NIVEAU`) — un piège qui ne se voit qu'à l'échec de l'assertion
  suivante, sans piste. Exemples : `seedAideVueScript(uuid)` ci-dessus,
  ou `e2e/compteur-etoiles.spec.ts` (`e2e/ludaskia_stars`).
  **`seedAideVueScript` est une copie MANUELLE de `TypeAide` (`core/aide.ts`)** : un
  type d'aide contextuelle ajouté côté code doit être ajouté à sa chaîne JSON, sinon
  `npm test` échoue (`tests/aide-vue-seed-gate.test.ts`, #711 — détails dans
  [docs/architecture/tests.md](../docs/architecture/tests.md)) plutôt que de laisser un
  futur test ouvrir l'overlay d'aide au premier lancement du mode concerné.
- **Forcer une fenêtre de course de façon déterministe** : un scénario qui ne reproduit un bug
  que si une action retardée (un `setTimeout` de débounce, par ex.) retombe **pendant** un
  autre événement ne doit pas dépendre du temps réel écoulé entre deux clics Playwright — ce
  temps varie avec la machine, et le test ne perd la course qu'une fois sur N. Enchaîner les
  gestes qui doivent tomber dans la même fenêtre au sein d'un **seul `page.evaluate`** (même
  tour de boucle d'évènements JS : leurs suites en microtâche se rejouent à temps réel quasi
  nul, forcément avant qu'une macrotâche de type `setTimeout` ne puisse se déclencher), puis
  avancer une horloge truquée (`page.clock`) pour faire retomber le minuteur en vol soi-même.
  La fenêtre du bug est ainsi heurtée à chaque run. Exemple : `e2e/encadrant-banque.spec.ts`
  (« un re-rendu complet pendant la fenêtre d'annonce… », #527).

- **Quand l'application REFUSE un geste, l'ordre des clics devient porteur — et un refus ne
  fait pas échouer la spec, il la rend silencieusement non déterministe.** Cas mesuré
  (#657/#636) : le compositeur refuse depuis #657 de décocher la **dernière** dictée d'une
  étape. Une aide qui composait son programme en décochant le défaut **puis** en cochant sa
  propre liste voyait donc le refus laisser deux cibles au pool ; le tirage redevenait
  aléatoire, et `retour-programme.spec.ts` ne passait plus qu'une fois sur deux. Elle n'est
  pas tombée pour autant : elle a eu de la chance pendant toute la livraison de #657, qui
  avait adapté l'autre site d'appel (`ortho-choix-mode.spec.ts`) et manqué celui-là. Deux
  réflexes : **cocher la nouvelle cible avant de retirer l'ancienne** (l'ordre que le message
  de refus conseille lui-même à l'adulte), et **affirmer l'état obtenu** après coup
  (`toHaveCount(1)` sur les cases cochées) plutôt que de le supposer — c'est cette assertion,
  et elle seule, qui transforme un refus silencieux en rouge franc.

## Couverture du journal d'erreurs (#581)

`journal-couverture.ts` (une **table**, pas une spec) déclare pour chaque format
d'exercice une leçon, un mode et le geste qui produit une erreur ;
`journal-couverture.spec.ts` boucle dessus et rejoue le même round-trip pour chacun
(produire l'erreur par une vraie interaction → la retrouver dans l'espace encadrant).
**Ajouter un format d'exercice = ajouter son entrée**, sinon `npm run typecheck` et
`npm test` échouent (le gate est côté Vitest, `tests/journal-couverture.test.ts` —
détails dans [docs/architecture/tests.md](../docs/architecture/tests.md)).

Deux points de méthode si tu touches à cette table :

- **Elle importe `src/`, et c'est délibéré** (dérogation à la règle ci-dessus) : elle
  n'importe que des **types** (`Exercise['type']`, `SchoolLevel`, `ModeOrtho`), et
  c'est justement ce couplage qui fait le gate — une union d'exercices qui s'étend
  sans que la table suive doit rougir. Le fichier n'est pas une spec : il est lu par
  la spec **et** par le test Vitest, d'où sa position à part.
- **Aucun `expect` dans les gestes** : la table est importée par Vitest, donc rien de
  `@playwright/test` ne doit y entrer à l'exécution (`import type` seulement). Un
  geste utilise `Page`/`Locator` (`waitFor`, `click`, `fill`) et lève une `Error`
  explicite s'il ne peut pas produire l'erreur attendue ; les assertions vivent dans
  la spec.

## Couverture du figeage post-réponse (#543)

`figeage-couverture.ts` (une **table**, comme `journal-couverture.ts`, mêmes contraintes
d'import : `import type` seulement de `@playwright/test`, aucun `expect` dans les gestes)
déclare, par runner qui emprunte le chemin « Je ne sais pas », le geste qui amène le widget
à un bouton de validation. `figeage.spec.ts` joue chaque entrée par les **deux** chemins
(« Vérifier » / « Valider », puis « Je ne sais pas ») et mesure que plus rien n'est
manipulable. Le gate est côté Vitest (`tests/figeage-couverture-gate.test.ts`) : **un
runner à révélation sans entrée fait échouer `npm test`**. Détails dans
[docs/architecture/tests.md](../docs/architecture/tests.md).

## Couverture par surface de rendu (#598)

La règle « pas de fonctionnalité visuelle sans sa spec » est tenue par un gate Vitest,
`tests/couverture-e2e-gate.test.ts`, qui lit `e2e/*.spec.ts` comme du texte : chaque **id
de mode** du catalogue et chaque **runner** `src/ui/lecon-*.ts` doit être exercé.
L'inventaire est dérivé du catalogue à chaque exécution, jamais recopié ici : inutile de
tenir un compte à jour dans cette page. Deux conséquences pour qui écrit une spec ici :

- **Un mode compte comme couvert** s'il est cliqué via `.mode-btn[data-mode="…"]` dans une
  spec, ou déclaré dans `journal-couverture.ts`. Un mode qu'on se contente de laisser par
  défaut ne compte pas — c'est précisément le trou visé.
- **Un runner sans aiguillage par type** (`lecon-du-jour`, `lecon-passer`,
  `lecon-runner-shared`) est prouvé couvert par une **signature CSS** que le gate cherche
  dans les specs (`.lj-title`, `.lecon-reveal`, `.lqcm-progress-lab`). Renommer une de ces
  classes sans toucher la spec fait échouer `npm test` : c'est voulu, la spec ne testerait
  plus rien.

Le gate garde l'**existence** d'un chemin, pas sa qualité. Détails et raisons :
[docs/architecture/tests.md](../docs/architecture/tests.md).

## Scan a11y automatique (axe-core, #411)

`a11y-axe.spec.ts` injecte **axe-core** (`@axe-core/playwright`) dans les vues
pilotées et remonte les violations **WCAG 2.0/2.1/2.2 niveaux A + AA** (contraste,
libellés de formulaire, `<title>`/`<desc>` des figures SVG, rôles ARIA, ordre des
titres, `target-size` des cibles tactiles…). C'est un **signal automatisé** qui
**complète** l'agent-conseil `relecteur-accessibilite` (jugement sémantique,
qualité du TTS, pertinence contextuelle) sans le remplacer. Helper réutilisable :
`e2e/axe.ts` (`scanA11y` pour lancer le scan, `formatA11yReport` pour le rapport
lisible). On écarte les règles « best-practice » (bruit non normatif).

- **Échantillon scanné** (représentatif des grandes familles de rendu, pas
  exhaustif) : **accueil / grille des leçons** (navigation principale), une
  **leçon maths avec figure SVG** (libellés de figure + contraste des tracés),
  une **leçon français en saisie** (consigne + champ de formulaire), une **leçon
  à tuiles** (ARIA sur-mesure : rôles, zone de dépôt — la famille la plus à
  risque), l'**espace encadrant** (écran adulte dense), une **modale de saisie**
  et une **modale de gamification** (dialogs superposés, scan restreint au
  sous-arbre de la modale). On couvre un exemplaire de chaque famille plutôt que
  toutes les leçons : les régressions a11y sont quasiment toujours structurelles
  (un composant, un thème), donc un représentant par famille suffit à les
  attraper sans suite fragile.
- **Attente avant scan** : chaque vue attend un élément repère **puis la fin des
  animations d'entrée** (`settleAnimations`) — scanner une modale à mi-fondu
  (`modal-pop`, opacité 0→1) donnerait un contraste non déterministe. La boucle
  de `a11y-axe.spec.ts` attend désormais elle-même la fin des animations finies de
  toute la page (`settleAnimations(page, 'body')`) avant chaque scan : laissée à
  chaque vue, la règle a été oubliée sur le bilan en parcours, dont la 3e carte
  d'erreur, encore à mi-fondu, a fait échouer la CI (#719).
- **Rapport** : groupé **par règle puis par élément**, trié par sévérité, avec le
  `failureSummary` d'axe (ratio et couleurs mesurés pour le contraste) et les
  règles `incomplete` (qu'axe n'a pas pu trancher). Imprimé dans les logs
  (exploitable tel quel par un agent) ; le détail JSON complet est **attaché** au
  rapport Playwright (`axe-<hash>.json`).
- **Gate BLOQUANT** (#583) : toute violation fait échouer le build. Le scan avait
  atterri non bloquant (#411) pour ne pas figer le merge sur la dette existante ;
  celle-ci est soldée (#576, #577, #386) ou déclarée. Le drapeau `A11Y_GATE` n'existe
  plus — un gate qu'il faut penser à activer n'est pas un gate.
- **Dérogations par CAUSE, pas par élément** : ce qui reste est déclaré dans le
  fichier par **couple de couleurs** (celles que mesure axe, composition alpha
  comprise), avec son issue, sa mesure et sa date, et la liste des vues où il se
  manifeste. C'est la bonne maille : les 38 éléments signalés en août ne
  correspondaient qu'à **4 causes racines**, et une liste par sélecteur aurait grossi
  à chaque vue ajoutée sans rien dire de plus.
  Une dérogation qui **n'excuse plus rien** fait échouer le test : corriger le défaut
  oblige à retirer l'entrée, sinon l'allow-list survit à ce qu'elle justifiait.
- **`incomplete` reste informatif** : axe y dit qu'il n'a pas su trancher (ex.
  `target-size` sur un élément partiellement masqué). Faire échouer un build sur un
  « je ne sais pas » ne se corrige pas, ça se contourne.
- **Ajouter une vue** : lui donner un **repère stable** à attendre (pas un
  `waitForTimeout`), et vérifier ensuite quelles dérogations elle déclenche — chacune
  doit lister cette vue, sinon le scan échoue. Deux vues ont été **écartées**
  délibérément (« Révision espacée », « Séance ») : leur contenu dépend de
  l'historique du profil et, sur un profil neuf, elles rendent un écran vide. Un gate
  sur un écran vide ne garde rien.

## Sobriété réseau des trois pages (#631)

`aucune-ressource-tierce.spec.ts` est la contrepartie non négociable de la
déclaration Search Console / Bing Webmaster Tools qu'introduit le balisage SEO
(#631, cf. [docs/architecture/build-et-deploiement.md](../docs/architecture/build-et-deploiement.md)) :
se déclarer aux moteurs ne doit rien ajouter dans la page que voit l'enfant.
Sur les **trois** pages (vitrine, guide, application), elle écoute les
requêtes **réseau réelles** (`page.on('request')`) et les cookies posés, et
refuse tout hôte hors origine (`data:`/`blob:` acceptés, ce sont des
ressources inline, pas un domaine tiers). Écouter le réseau plutôt que lire le
seul HTML est volontaire : un tracker posé par du JS après coup, ou un `fetch`
déclenché en cours de vie de la page, ne se verrait pas à la seule lecture du
source. Rougit le jour où quelqu'un ajoute un tracker, une police Google
Fonts, un CDN de script ou un pixel de vérification en JavaScript.

## Snapshots visuels de la galerie (#412)

> ⚠️ **Le viewport est agrandi avant les captures, et ce n'est pas un détail (#458).**
> **185 des 189 éléments capturés** — 179 des 183 fiches, plus les 6 écrans de runner
> — sont **plus hauts que le viewport** du profil mobile (393×727). Playwright ne sait
> capturer un élément plus grand que le viewport qu'en **défilant et en assemblant**
> plusieurs prises, et cet assemblage n'est **pas reproductible** : deux captures
> consécutives de la même fiche diffèrent, animations désactivées et hauteur stable au
> centième. Mesuré : **178 fiches instables sur 183** au viewport nominal, **0 sur
> 183** dès que le viewport dépasse la plus grande fiche. C'est ce qui a de-gaté la
> comparaison pendant des mois — pas un arrondi sous-pixel des figures SVG, pas un
> écart entre le rendu local et celui de la CI.
>
> La spec mesure donc les hauteurs, **agrandit le viewport une seule fois**, puis
> **vérifie l'invariant dont elle dépend** : plus aucune capture ne déborde. Rien du
> rendu n'est épinglé ni arrondi (la largeur ne change pas). **Contrepartie** : ce
> régime ne voit plus ce qui ne s'exprime qu'à viewport court — règles en `vh`,
> `position: sticky`, media queries de hauteur. Aucune ne s'applique à la galerie
> aujourd'hui (barre d'outils et pied de page y sont masqués) et ces régressions
> relèvent des specs de leçon.

`galerie.spec.ts` compare le rendu du catalogue à des
**baselines de screenshots** commitées, pour attraper les régressions purement
**graphiques** (mise en page cassée, figure SVG mal rendue, couleur qui change) que
les smoke tests (absence d'erreur JS + interaction) ne voient pas. Complète — sans le
remplacer — le jugement esthétique/émotionnel de l'agent `designer-ux-enfant` : on
n'attrape ici que les régressions **mécaniques**.

- **Route galerie** (`src/ui/galerie.ts`) : la route **DEV** `#galerie` rend en une
  page la **fiche de chaque leçon**, groupée par catégorie. Elle est **absente du
  build de production** : le handler est gardé par `import.meta.env.DEV` et importe
  le module galerie dynamiquement → en prod (`vite build`, `DEV=false`) Rollup
  supprime la branche **et** l'import ⇒ ce code n'est pas dans le bundle exposé. La
  CI e2e tourne, elle, sur le serveur Vite `npm run dev` (`DEV=true`) → route dispo.
- **Rendu déterministe** : toute la galerie est construite sous `withSeed` (graine
  fixe) et chaque leçon calibrée à son premier niveau (`levels[0]`), donc contenu
  **identique d'un run à l'autre**, indépendant du profil/niveau actif — condition
  d'une comparaison de pixels stable.
- **Une capture par LEÇON** (`toHaveScreenshot` sur chaque `[data-gallery-lesson]`),
  plus une par écran de runner, `animations: 'disabled'`. Pas par catégorie : une
  section catégorie empile toutes ses fiches (des dizaines de milliers de pixels pour
  la numération), impossible à stabiliser au screenshot. Un article de leçon est
  petit, et le diff est localisé à la leçon fautive.
- **Périmètre** : les **fiches** (saisie, QCM en cases à cocher, opérations posées,
  **figures SVG**, listes) **et**, depuis #419, un exemplaire de chaque écran de
  **runner** interactif (tuiles, ordre, tri, appariement, problème, tableau de
  conversion). Ces écrans sont rendus par le **même code** que le runner live, pas par
  une maquette — cf. `docs/architecture/tests.md`.

### Baselines : ancrées sur la CI, jamais générées en local

Le **moteur de rendu de texte** dépend de l'OS (FreeType sous Linux, DirectWrite
sous Windows, CoreText sous macOS) : même police (Nunito est auto-hébergée,
identique partout), l'anti-crénelage diffère → une baseline générée sous
Windows/macOS ne correspondrait jamais au rendu **ubuntu + Chromium** du runner CI.
Les baselines sont donc **ancrées sur l'environnement de la CI**.

Conséquence directe : **lancer `galerie.spec.ts` en local échoue**, et c'est voulu.
Playwright cherche un fichier suffixé `-win32` / `-darwin` qui n'existe pas, et
`updateSnapshots: 'none'` interdit de l'écrire au passage (sinon un run sur une
branche sans baseline passerait au vert après retry). Pour vérifier la galerie en
local, s'en tenir au **premier** test de la spec, qui ne dépend d'aucune baseline.

### Régénérer les baselines (rendu volontairement modifié)

**Quand** : uniquement après une **évolution VOLONTAIRE du rendu** (nouvelle leçon,
refonte d'un composant, changement de couleur/figure assumé). Un diff **inattendu**
est une **régression** → corriger le code, **ne pas** régénérer pour masquer.

**Comment** : via le workflow CI `.github/workflows/update-snapshots.yml`, qui
régénère dans l'environnement du runner (ubuntu + Chromium) — seul moyen d'obtenir
des pixels identiques à ceux comparés par le job `e2e`. Il recommite les PNG
modifiés sur la branche via le `GITHUB_TOKEN`. Il rejoue les specs à capture listées
dans son étape de régénération (`galerie`, `impression-bilan` depuis #777) : une nouvelle
spec à `toHaveScreenshot` doit y être ajoutée, sinon sa baseline n'est jamais générée.

- **Workflow déjà sur `main`** : onglet **Actions → « Mettre à jour les snapshots
  visuels » → Run workflow**, choisir la branche. Il régénère et recommite les
  baselines. ⚠ Ce push (par `GITHUB_TOKEN`) **ne redéclenche aucun workflow** : pour
  relancer la comparaison (`ci.yml`), pousser ensuite un commit **normal** (ou
  ouvrir/rouvrir la PR).
- **Amorçage** (workflow pas encore sur `main`, ou 1re génération d'une branche) :
  pousser sur la branche un commit dont le **message contient `[update-snapshots]`**.
  Le déclencheur `push` du workflow s'exécute, régénère et recommite les baselines.
  Ordre propre pour éviter une CI rouge : pousser la branche (commit
  `[update-snapshots]`) **avant** d'ouvrir la PR ; une fois les baselines commitées
  par le bot (`git fetch`), ouvrir la PR → `ci.yml` compare avec les baselines en
  place.
- **Une nouvelle leçon fait bouger presque toutes les baselines, et c'est attendu** : la
  galerie tire dans UN seul flux aléatoire, dans l'ordre du catalogue (`src/ui/galerie.ts`,
  note #717). Insérer une leçon décale le tirage de toutes celles qui la suivent. Garder
  TOUT le commit du bot, jamais seulement les nouvelles baselines. Restaurer les autres
  laisse des baselines périmées, que la comparaison rejette dès que l'écart dépasse le
  seuil (vécu sur #258 : 105 fichiers restaurés à tort, puis `donnees-barres-lire` rouge à
  4 %).

**Ne jamais** régénérer en local : sur une machine Linux le rendu diffère encore du
runner CI, et ailleurs le moteur de texte n'est même pas le même.

**Un seul run vert ne suffit pas à valider une régénération.** Ce qui a de-gaté la
comparaison pendant des mois n'était pas reproductible d'un run à l'autre (#458) :
après une régénération, faire tourner `ci.yml` **deux fois** avant de conclure.

## CI

Jobs e2e séparés dans `.github/workflows/ci.yml`, **bloquants** (#413) : la suite
est fiabilisée (exécution en série `workers=1`, `retries: 1`, `trace:
on-first-retry`) et gèle le merge en cas d'échec.

**Deux moitiés en parallèle.** Le job `e2e-shard` joue la suite en deux moitiés
(`npm run test:e2e -- --shard=1/2`, puis `2/2`), chacune sur son runner, avec son propre
rapport (`playwright-report-1`, `playwright-report-2`). `fullyParallel: true` répartit
les tests, et non les fichiers, donc les moitiés restent équilibrées. Le job `e2e`
attend les deux et rend leur verdict : c'est le check que la protection de `main` exige,
sous ce nom. Pour rejouer localement une moitié qui a échoué en CI, lancer la même
commande avec son `--shard`.

**Installation du navigateur : `npx playwright install chromium`, sans `--with-deps`.**
Mesure du 19/08/2026 : sur l'image `ubuntu-latest`, toutes les bibliothèques de Chromium
sont déjà présentes (y compris `fonts-noto-color-emoji`, donc les emojis de l'appli
s'affichent pareil). `--with-deps` n'installait réellement que **21 Mo de polices**
japonaises, chinoises, thaï et X11 historiques — sans usage pour une appli française dont
la police d'interface est embarquée dans le dépôt. Et le cache Playwright ne couvre que le
**binaire du navigateur**, jamais les paquets apt : ces 21 Mo se retéléchargeaient à chaque
run. Le jour où le miroir Ubuntu a ralenti, l'étape est passée à **24 min** (pour 11 min de
tests) et trois jobs sont morts au timeout de 6 h.

⚠ Les **deux** workflows qui lancent Playwright (`ci.yml` et `update-snapshots.yml`)
doivent installer le navigateur de la **même façon** : le second GÉNÈRE les baselines que
le premier COMPARE au pixel près. Des polices système présentes d'un côté et absentes de
l'autre suffiraient à faire échouer une comparaison sur un rendu pourtant inchangé.

**Garde-fou de durée.** Chaque job porte un `timeout-minutes` (15 pour `test`, 25 pour
chaque moitié de la suite e2e, 30 pour la régénération des baselines). Sans limite explicite, GitHub laisse tourner
un job **six heures** : c'est ce qui est arrivé le 19/08/2026 à trois jobs gelés sur un
téléchargement apt, qui affichaient « pending » tout du long sans jamais signaler qu'il
fallait relancer. Une étape bloquée doit échouer vite et bruyamment. Si une moitié
s'approche un jour de sa borne, découper davantage, pas relever le nombre. C'est ce qui a
été fait le 10/10/2026 : en un seul job, la suite durait 19 à 23 min et a fini par être
coupée à 25 min.

### Rejet écrit : la dérivation de la colonne cible est recopiée DEUX fois (#711 lot 4)

`colonneCibleIndex` (`tableau-conversion.spec.ts`) et `colonneCibleTableau`
(`journal-couverture.ts`) font la même chose : retrouver la colonne de l'unité demandée à
partir du `.tc-enonce` et des `.tc-sym`. Les deux copies sont assumées, pas oubliées.

La position attendue de la virgule n'est pas exposée dans le DOM avant correction (ce
serait donner la réponse), donc les deux fichiers doivent la **dériver**. Les factoriser
suppose un helper commun dans `helpers.ts`, alors que ce module n'a aujourd'hui aucun
helper propre au tableau. Le seuil de ce dossier est **la troisième copie** : à deux, le
partage coûte plus que la répétition. Les noms diffèrent en plus (`…Index` / `…Tableau`),
donc un grep sur le nom ne les rapproche pas — d'où cette note, qui les nomme toutes les
deux. Une troisième copie est le signal de factoriser, pas une quatrième relecture.
