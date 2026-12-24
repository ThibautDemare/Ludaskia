[← Architecture Ludaskia](../ARCHITECTURE.md)

# Stack & outillage

- **TypeScript** (`strict`) en **modules ES**, bundlé par **Vite**.
- Styles en **SCSS** (compilés par Vite).
- Tests : **Vitest** (logique pure, `happy-dom`, + **fast-check** pour le harnais
  d'invariants du catalogue #410) + **Playwright** (smoke e2e navigation/rendu,
  dossier `e2e/`, #129), complété par des **snapshots visuels** du catalogue
  (`toHaveScreenshot`, #412, baselines ancrées sur l'environnement CI — **bloquantes**
  depuis #458, qui a levé leur instabilité en capturant sans défilement) et un
  **scan d'accessibilité automatique axe-core** (`@axe-core/playwright`, #411)
  sur un échantillon de 14 vues — ce dernier **bloquant** depuis #583, avec des
  dérogations déclarées par couple de couleurs (issue + mesure + date) qui
  échouent dès qu'elles n'excusent plus rien. Détail dans `e2e/README.md`.
- Qualité : **ESLint** (flat config + `typescript-eslint`) et **Prettier**.
  ESLint porte aussi les **contraintes d'architecture** du projet (#579), pour
  qu'une régression casse la CI au lieu d'attendre une relecture : `src/core/**`
  et `src/data/**` ne peuvent pas importer `src/ui/**` ni toucher
  `document`/`window`, et `localStorage` est réservé à `src/core/storage.ts`
  (accès direct comme `window.localStorage`). Seule exception, déclarée dans
  `eslint.config.js` et non par un `eslint-disable` isolé : `src/vitrine.ts`, qui
  lit brutalement la clé des profils sans charger la couche stockage de l'app.
- Déploiement : **GitHub Pages** via GitHub Actions (build Vite → `dist/`).

## Commandes

| Commande | Rôle |
|----------|------|
| `npm install` | installer les dépendances |
| `npm run dev` | serveur de dev + HMR |
| `npm run build` | build de production → `dist/` |
| `npm test` | tests Vitest |
| `npm run typecheck` | `tsc --noEmit` (strict) **+** `tsc --noEmit -p tsconfig.sw.json` (le service worker, #306 — projet séparé, globales worker) |
| `npm run lint` | ESLint |
| `npm run format` / `format:check` | Prettier |
| `npm run test:e2e` | smoke tests Playwright (`e2e/`) |

En complément, des **scripts de génération** d'assets/données (hors cycle de dev courant) :
`npm run verbs:gen` (shards de conjugaison Grammalecte, cf. `verbs-lookup.ts`), `npm run lexique:gen` (shards du lexique des formes, même source, cf. `lexique-lookup.ts`, #662), `npm run forest:gen`
(SVG de la forêt d'accueil : `public/foret-pied.svg` et la variante de décembre `public/foret-pied-noel.svg`, sapins enneigés, `tools/forest/generate-forest.mjs`), `npm run og:gen` (image Open Graph de la vitrine) et
`npm run pwa:icons` (icônes du manifeste PWA dans `public/`, #306 —
`tools/pwa-icons/generate.mjs`, à relancer après un changement de logo ou de
couleur d'accent).

**Checklist d'un générateur d'asset tiré au sort** (relecture qualité, #785) :

- une silhouette se découpe en sous-fonctions nommées (tronc, étage, neige) et ses
  proportions en constantes nommées ; une boucle de plus de 40 lignes se découpe ;
- une même courbe sert à toutes les parties qui la suivent : la neige des sapins lit la
  pente du cône (`pointDePente`), elle ne la recalcule pas ;
- ce qui se lit sur l'axe d'une silhouette (calotte du sommet) se pose SUR l'axe, et un
  bord qui part d'un coin part du coin exact : la lumière passe par la couleur, jamais par
  un décalage de position. Un pixel de travers se voit sur une forêt entière (revue du
  mainteneur, #785 : calotte décalée à gauche, festons qui débordaient des coins) ;
- l'ordre des tirages de la graine est fixe et écrit en commentaire : le changer change
  tout le dessin ;
- un test compare la sortie au fichier commité dans `public/` (cf.
  `tests/foret-saison.test.ts`) : un générateur modifié sans régénérer, ou l'inverse,
  fait échouer `npm test`.

**`npm run apercu:impression -- <id-leçon>… [--niveau ce2|cm1]`** (#777,
`tools/impression/apercu.mjs`) : captures **papier** d'une liste de leçons, pour juger ce
qu'imprime vraiment l'application sans imprimer. Trois PNG pleine page par leçon, en média
`print`, produits par le chemin réel de l'impression (`printScope` → `beforeprint` →
`buildPrintableDOM`) : `<id>-<niveau>-fiche`, `-bilan` (3 questions) et `-corrige` (mêmes
questions que ce bilan, réponses révélées). La fenêtre a la hauteur d'une page A4 imprimable
(269 mm à 96 dpi) : une fenêtre basse déclencherait la règle « paysage » des figures
(`max-height: 44vh`) et les rapetisserait (#754). Serveur Vite à lui sur un port isolé (≥ 4190),
sortie dans un dossier temporaire du système (un dossier DANS le dépôt est refusé) ; code de
sortie non nul pour un id inconnu à ce niveau ou une erreur de page. Outil de l'agent
`relecteur-impression`, cité dans la checklist d'`integrateur-lecon`.

## Intégration continue (CI)

La CI (`.github/workflows/ci.yml`) enchaîne deux vérifications, sur chaque PR et push
`main` :
- `test` : `format:check → lint → typecheck → test` (bloquant) ;
- les smoke tests Playwright (**bloquants** depuis #413 ; #129), joués en DEUX moitiés
  parallèles (`e2e-shard`, `--shard=1/2` et `2/2`), dont un dernier job, `e2e`, rend le
  verdict. C'est lui que la protection de `main` exige, sous ce nom. Découpage du
  10/10/2026 : en un seul job, la suite dépassait sa borne de 25 min.

Un workflow séparé, `.github/workflows/update-snapshots.yml` (#412), régénère et
recommite les baselines de screenshots de la galerie (`e2e/galerie.spec.ts`) sur
l'environnement ubuntu — déclenché manuellement (`workflow_dispatch`) ou par un
commit dont le message contient `[update-snapshots]` (hors `main`). Après une
régénération, compter **deux** runs de `ci.yml` avant de conclure : l'instabilité fermée
par #458 ne se voyait pas sur un run unique. Détail : `e2e/README.md`.
