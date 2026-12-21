/* ============================================================
   Galerie visuelle (#412, #419) — DEV UNIQUEMENT.

   Rend en UNE page la fiche de CHAQUE leçon du catalogue, regroupée par
   catégorie, PUIS un exemplaire de chaque ÉCRAN DE RUNNER interactif (#419).
   Sert de surface unique aux snapshots visuels Playwright (e2e/galerie.spec.ts) :
   une régression purement graphique (mise en page cassée, figure SVG mal rendue,
   couleur qui change) y devient visible sans multiplier les specs. Complète — sans
   le remplacer — le jugement esthétique/émotionnel de l'agent `designer-ux-enfant` :
   on n'attrape ici que les régressions MÉCANIQUES de rendu.

   Ce module est importé DYNAMIQUEMENT derrière `import.meta.env.DEV`
   (ui/navigation.ts) : en build de production, la branche est morte, Rollup
   élimine l'import et ce code N'EST PAS dans le bundle exposé aux utilisateurs
   (critère #412 : galerie absente de la prod).

   DÉTERMINISME (indispensable pour des baselines stables) : toute la
   construction tourne sous `withSeed(SEED, …)`. L'aléa de génération passe par
   `randFloat` (invariant #41, cf. core/utils), donc une graine fixe ⇒ contenu
   identique d'un run à l'autre. Chaque leçon est calibrée à son PREMIER niveau
   (`levels[0]`) plutôt qu'au profil actif : couverture stable de tout le
   catalogue (CE2 comme CM1), indépendante de l'état local. ⚠ Le câblage des
   widgets (bindTuileInteraction/bindAppariement) reste DANS le `withSeed` :
   `bindAppariement` re-mélange ses colonnes via `sample()` AU BIND (#419).

   PÉRIMÈTRE FICHES (#412) : les FICHES en rendu PAPIER (`printMode`) — saisie
   texte/numérique, QCM en cases à cocher, opérations posées, figures SVG, listes.
   Le mode papier est indispensable ici : à l'écran, les choix d'un QCM sont rendus
   par son runner interactif, PAS par `renderItem` (un item QCM sans `@` s'y rendrait
   sans champ ni choix).

   PÉRIMÈTRE RUNNERS (#419) : les 6 types d'écran de runner (tuiles, ordre, tri,
   appariement, problème, tableau de conversion), un exemplaire chacun. Rendus par
   le MÊME code que le runner live — les widgets partagés (ui/tuile-interaction.ts,
   ui/appariement.ts) et les fonctions de board extraites des runners
   problème/tableau (renderProblemeBoardHTML, renderTableauBoardHTML) — de sorte
   qu'un snapshot détecte les régressions du VRAI rendu. AUCUN effet de bord ici :
   on N'appelle PAS les entrées `runLeconXxx` (elles mutent la toolbar, ouvrent
   l'aide, écrivent en storage) — juste les widgets/markups. Le runner tableau
   attache un `keydown` sur `document` via `wireInteraction` : NON appelé ici (seul
   le markup pur l'est), donc pas de listener résiduel.
   ============================================================ */
import '../styles/galerie.scss';
import { getAllLessons, getLessonById, CATEGORIES, SUBJECTS } from '../core/catalog';
import type { LessonDef, SchoolLevel } from '../core/catalog';
import { labelLecon } from '../core/levels';
import { buildLessonFiche } from '../core/build';
import { createRenderContext } from '../core/items';
import { withSeed } from '../core/utils';
import type { Exercise } from '../core/exercise';
import { bindTuileInteraction } from './tuile-interaction';
import type { TuileOptions, TuileSpec } from './tuile-interaction';
import { bindAppariement } from './appariement';
import type { AppariementSpec } from './appariement';
import { renderProblemeBoardHTML } from './lecon-probleme';
import { renderTableauBoardHTML, buildCells } from './lecon-tableau';
import { html, type SafeHtml, joindre, VIDE } from '../core/html';

/* Graine fixe : le rendu doit être identique à chaque exécution pour que la
   comparaison aux baselines soit stable. Valeur arbitraire (date de l'issue). */
const SEED = 20260713;

/* CONSÉQUENCE À CONNAÎTRE AVANT DE S'INQUIÉTER (#717) : toute la galerie tire dans UN SEUL
   flux aléatoire, dans l'ordre du catalogue. Insérer une leçon consomme des tirages à sa
   position et décale donc le flux pour TOUTES celles qui la suivent : leurs cartes montrent
   un autre exemple, aussi valide, mais d'autres pixels. Ajouter une leçon de numération a
   ainsi fait bouger 166 baselines sur 167, français compris — ce qui ressemble à une
   régression globale et n'en est pas une. Symptômes qui le confirment : dimensions
   INCHANGÉES, écarts répartis sur toutes les matières, et aucun changement dans le rendu
   partagé. Ne pas chercher ailleurs, et ne pas « corriger » en graines par leçon sans
   mesurer ce qu'on y gagne : la graine unique est ce qui rend la galerie reproductible. */

/* Fiches rendues en DEUX captures (#801). La spec agrandit le viewport à la plus haute
   capture, sous la limite de texture de Chromium (16 384 px physiques, soit ~5 950 px au
   DPR 2,75 du profil mobile). Une fiche dont la hauteur dépend du TIRAGE peut franchir
   cette limite quand le flux décale (cf. ci-dessus) : le miroir magique mêle des questions
   « oui / non » et des questions à trois images, et un tirage riche en images l'a portée à
   6 158 px quand la division posée est entrée au catalogue. Sa seconde moitié de questions
   passe donc dans un article `<id>--suite`, capturé à part : le rendu de chaque question
   reste celui de la fiche, seul le découpage en captures change. */
const FICHES_DECOUPEES: ReadonlySet<string> = new Set(['geo-symetrie-axiale']);

function decouperFiche(container: HTMLElement, lessonId: string): void {
	const art = container.querySelector<HTMLElement>(`[data-gallery-lesson="${lessonId}"]`);
	const ops = art ? [...art.querySelectorAll<HTMLElement>('.conj-list > .conj-op')] : [];
	// Échec bruyant plutôt qu'une capture géante silencieuse : la leçon a changé de forme.
	if (!art || ops.length < 2)
		throw new Error(`Galerie : fiche « ${lessonId} » introuvable ou indécoupable.`);
	art.insertAdjacentHTML(
		'afterend',
		html`<article class="gal-lesson" data-gallery-lesson="${lessonId}--suite">
    <p class="gal-lesson-meta"><code>${lessonId}</code> · suite de la fiche</p>
    <div class="page"><div class="conj-list"></div></div>
  </article>`.balisage,
	);
	const liste = art.nextElementSibling!.querySelector('.conj-list')!;
	for (const op of ops.slice(Math.ceil(ops.length / 2))) liste.appendChild(op);
}

/* Options de widget « inertes » : on ne joue pas la galerie, on ne fait que la
   RENDRE — `onState` est un no-op (aucun bouton « Vérifier » à (dé)activer). */
const OPTS_INERTES: TuileOptions = { variant: 'lecon', onState: () => {} };

/* Un exemplaire de runner à rendre : sa section (`data-gallery` → capture dédiée),
   son titre, et une closure qui GÉNÈRE + rend le board dans le conteneur fourni.
   La closure tourne sous `withSeed` (cf. renderGalerie). */
interface RunnerExemple {
	gallery: string;
	titre: string;
	render(host: HTMLElement): void;
}

/* Génère l'Exercise d'une leçon à son premier niveau (comme les fiches), pour le
   mode demandé. Lève si la leçon a disparu du catalogue (signal de maintenance en
   dev — la galerie est DEV-only). */
/* `niveau` par défaut = le PREMIER niveau de la leçon (le CE2 pour la quasi-totalité du
   catalogue). Le forcer sert aux cas où c'est un niveau SUPÉRIEUR qui produit le rendu le
   plus exigeant : le tableau de conversion des masses, par exemple, ne montre ses sept
   colonnes — et les noms d'unité les plus longs du projet — qu'au CM1 (#711). */
function genExemple(
	lessonId: string,
	mode?: string,
	niveau?: SchoolLevel,
): { lesson: LessonDef; ex: Exercise; niveau: SchoolLevel } {
	const lesson = getLessonById(lessonId);
	if (!lesson) throw new Error(`Galerie (#419) : leçon inconnue « ${lessonId} ».`);
	const level = niveau ?? lesson.levels[0];
	return { lesson, ex: lesson.exerciseType.generate({ mode, level }), niveau: level };
}

/* Enveloppe « scène » commune aux runners à WIDGET (tuiles/ordre/tri/appariement) :
   même structure que le renderQuestion du runner live (sprint-stage + libellé de
   leçon + éventuelle consigne), avec le placeholder `[data-tuile-mount]` que le
   widget remplace au bind. `consigneHTML` reproduit le paragraphe d'énoncé des
   runners ordre/tri/appariement (le runner tuiles n'en a pas : le widget rend
   lui-même l'énoncé avec le `@`). */
function sceneWidget(label: string, consigneHTML: SafeHtml): SafeHtml {
	return html`<div class="sprint sprint-lecon">
    <div class="sprint-stage">
      <div class="sprint-theme"><span class="sprint-lesson">${label}</span></div>
      ${consigneHTML}
      <div data-tuile-mount></div>
    </div>
  </div>`;
}

/* Section de galerie autour d'un board (titre + contenu). `data-gallery` la rend
   capturable un-à-un par e2e/galerie.spec.ts (une nouvelle section = une capture). */
function runnerSection(gallery: string, titre: string, boardHTML: SafeHtml): SafeHtml {
	return html`<section class="gal-section gal-runner" data-gallery="${gallery}">
    <h2 class="gal-section-title">${titre}</h2>
    ${boardHTML}
  </section>`;
}

/* Les 6 exemplaires (#419), un par type d'écran de runner. Le mode retenu est celui
   qui, pour la leçon choisie, PRODUIT le type d'écran visé (cf. modes du catalogue) :
   - tuiles      → `num-comparer` (numération), mode « tuiles » : comparer deux nombres ;
   - ordre       → `fr-vocab-alpha-initiale` (vocabulaire), mode « tuiles » : rangement alpha ;
   - tri         → `fr-vocab-champs-tri` (champs lexicaux), mode « tri » : deux thèmes ;
   - appariement → `fr-vocab-familles-relier` (familles), mode « relier » : relier des paires ;
   - problème    → `math-prob-deux-etapes` : le board le plus riche (deux étapes + badges) ;
   - tableau     → `mes-longueurs` (mesures), mode « tableau » : colonnes + pavé de chiffres. */
const RUNNER_EXEMPLES: RunnerExemple[] = [
	{
		gallery: 'runner-tuiles',
		titre: 'Runner — déplacer une tuile (numération)',
		render(host) {
			const { lesson, ex } = genExemple('num-comparer', 'tuiles');
			if (ex.type !== 'tuilesNombre') throw new Error('Galerie : type tuilesNombre attendu.');
			const spec: TuileSpec = {
				kind: 'tuile',
				question: ex.question,
				answer: ex.answer,
				tuiles: ex.tuiles,
				parle: ex.parle,
			};
			host.innerHTML = sceneWidget(labelLecon(lesson, lesson.levels[0]), VIDE).balisage;
			bindTuileInteraction(host, spec, OPTS_INERTES);
		},
	},
	{
		gallery: 'runner-ordre',
		titre: 'Runner — ranger une suite (ordre alphabétique)',
		render(host) {
			const { lesson, ex } = genExemple('fr-vocab-alpha-initiale', 'tuiles');
			if (ex.type !== 'tuilesOrdre') throw new Error('Galerie : type tuilesOrdre attendu.');
			const spec: TuileSpec = {
				kind: 'ordre',
				question: ex.question,
				ordre: ex.ordre,
				tuiles: ex.tuiles,
			};
			const consigne = html`<p class="sprint-q lord-consigne">${ex.question}</p>`;
			host.innerHTML = sceneWidget(labelLecon(lesson, lesson.levels[0]), consigne).balisage;
			bindTuileInteraction(host, spec, OPTS_INERTES);
		},
	},
	{
		gallery: 'runner-tri',
		titre: 'Runner — ranger par thème (champs lexicaux)',
		render(host) {
			const { lesson, ex } = genExemple('fr-vocab-champs-tri', 'tri');
			if (ex.type !== 'tuilesTri') throw new Error('Galerie : type tuilesTri attendu.');
			const spec: TuileSpec = {
				kind: 'tri',
				question: ex.question,
				categories: ex.categories,
				mots: ex.mots,
			};
			const consigne = html`<p class="sprint-q lord-consigne">${ex.question}</p>`;
			host.innerHTML = sceneWidget(labelLecon(lesson, lesson.levels[0]), consigne).balisage;
			bindTuileInteraction(host, spec, OPTS_INERTES);
		},
	},
	{
		gallery: 'runner-appariement',
		titre: 'Runner — relier des paires (familles de mots)',
		render(host) {
			const { lesson, ex } = genExemple('fr-vocab-familles-relier', 'relier');
			if (ex.type !== 'appariement') throw new Error('Galerie : type appariement attendu.');
			const spec: AppariementSpec = {
				question: ex.question,
				paires: ex.paires,
				intrus: ex.intrus,
			};
			const consigne = html`<p class="sprint-q lapp-titre">${ex.question}</p>`;
			host.innerHTML = sceneWidget(labelLecon(lesson, lesson.levels[0]), consigne).balisage;
			// bindAppariement re-mélange les colonnes via sample() AU BIND → doit rester
			// dans le withSeed de renderGalerie (garanti : render() y est appelé). La
			// géométrie SVG se calcule après insertion (host est dans #sheets, donc en page).
			bindAppariement(host, spec, OPTS_INERTES);
		},
	},
	{
		gallery: 'runner-probleme',
		titre: 'Runner — résolution de problèmes',
		render(host) {
			const { lesson, ex } = genExemple('math-prob-deux-etapes');
			if (ex.type !== 'probleme') throw new Error('Galerie : type probleme attendu.');
			// Board pur PARTAGÉ avec le runner live (renderProblemeBoardHTML) → fidélité.
			host.innerHTML = html`<div class="sprint sprint-lecon">
    <div class="sprint-stage prob-stage">
      <div class="prob-col">
        <div class="sprint-theme"><span class="sprint-lesson">${labelLecon(lesson, lesson.levels[0])}</span></div>
        ${renderProblemeBoardHTML(ex)}
      </div>
    </div>
  </div>`.balisage;
		},
	},
	/* DEUX tableaux capturés, et pas un seul : la tranche fixe (#711) fait varier la largeur
	   du tableau avec la leçon ET le niveau, or `genExemple` prend par défaut le premier
	   niveau de la leçon. Les longueurs montrent sept colonnes dès le CE2 ; les masses ne les
	   montrent qu'au CM1, avec les noms d'unité les plus longs du catalogue
	   (« hectogrammes », « centigrammes »). Sans la seconde entrée, le cas le plus défavorable
	   du projet n'était comparé à aucune baseline (constat relecteur-accessibilite). */
	{
		gallery: 'runner-tableau',
		titre: 'Runner — tableau de conversion (longueurs, CE2)',
		render(host) {
			const { lesson, ex, niveau } = genExemple('mes-longueurs', 'tableau');
			if (ex.type !== 'tableauConversion') throw new Error('Galerie : type tableau attendu.');
			// Markup pur PARTAGÉ avec le runner live (renderTableauBoardHTML) SANS
			// wireInteraction : pas de listener `document`, aucun effet de bord.
			const cells = buildCells(ex);
			host.innerHTML = html`<div class="sprint sprint-lecon tc-runner">
    <div class="sprint-stage">
      <div class="sprint-theme"><span class="sprint-lesson">${labelLecon(lesson, niveau)}</span></div>
      ${renderTableauBoardHTML(ex, cells)}
    </div>
  </div>`.balisage;
		},
	},
	{
		gallery: 'runner-tableau-masses',
		titre: 'Runner — tableau de conversion (masses, CM1 : le plus large)',
		render(host) {
			const { lesson, ex, niveau } = genExemple('mes-masses', 'tableau', 'cm1');
			if (ex.type !== 'tableauConversion') throw new Error('Galerie : type tableau attendu.');
			// Markup pur PARTAGÉ avec le runner live (renderTableauBoardHTML) SANS
			// wireInteraction : pas de listener `document`, aucun effet de bord.
			const cells = buildCells(ex);
			host.innerHTML = html`<div class="sprint sprint-lecon tc-runner">
    <div class="sprint-stage">
      <div class="sprint-theme"><span class="sprint-lesson">${labelLecon(lesson, niveau)}</span></div>
      ${renderTableauBoardHTML(ex, cells)}
    </div>
  </div>`.balisage;
		},
	},
];

/* Construit la galerie et l'injecte dans `container`. `printMode: true` : rendu
   PAPIER des fiches (QCM en cases à cocher, ligne d'écriture garantie) — sinon un
   item QCM sans `@` ressortirait sans champ ni choix (cf. en-tête). Un SEUL
   contexte partagé par toutes les fiches ⇒ identifiants uniques dans toute la
   page (groupes de boutons radio, `for`/`id`), comme un document imprimé (#352). */
export function renderGalerie(container: HTMLElement): void {
	const lessons = getAllLessons();
	const ctx = createRenderContext({ printMode: true });

	withSeed(SEED, () => {
		// 1. Fiches par catégorie (périmètre #412).
		const fichesHTML = joindre(
			CATEGORIES.map((cat) => {
				const catLessons = lessons.filter((l) => l.category === cat.id);
				// Catégories sans leçon LessonDef (orthographe dynamique, catégories à venir) :
				// rien à rendre ici (leurs runners/listes sortent du périmètre fiche v1).
				if (!catLessons.length) return VIDE;
				const subject = SUBJECTS.find((s) => s.id === cat.subject);
				const fiches = joindre(
					catLessons.map((l) => {
						const fiche = buildLessonFiche(l.id, l.levels[0], ctx);
						return html`<article class="gal-lesson" data-gallery-lesson="${l.id}">
    <p class="gal-lesson-meta"><code>${l.id}</code> · ${l.levels.join('/')}</p>
    <div class="page">${fiche}</div>
  </article>`;
					}),
				);
				return html`<section class="gal-section" data-gallery="${cat.id}">
    <h2 class="gal-section-title">${subject?.label ?? cat.subject} — ${cat.label}</h2>
    ${fiches}
  </section>`;
			}),
		);

		// 2. Sections des écrans de runner (#419) : hôtes VIDES d'abord — on génère et on
		//    câble les widgets JUSTE APRÈS l'insertion (le DOM doit exister pour le bind et
		//    la mesure de layout SVG de l'appariement).
		const runnersHTML = joindre(
			RUNNER_EXEMPLES.map((r) =>
				runnerSection(r.gallery, r.titre, html`<div data-runner-host></div>`),
			),
		);

		container.innerHTML = html`<div class="galerie">
    <h1 class="gal-h1">Galerie visuelle — rendu du catalogue (dev)</h1>
    <p class="gal-intro">Une fiche par leçon, puis un écran de runner par type. Surface des snapshots visuels (#412, #419).</p>
    ${fichesHTML}
    ${runnersHTML}
  </div>`.balisage;
		for (const id of FICHES_DECOUPEES) decouperFiche(container, id);

		// 3. Génération + rendu des boards de runner (toujours DANS le withSeed).
		for (const r of RUNNER_EXEMPLES) {
			const host = container.querySelector<HTMLElement>(
				`[data-gallery="${r.gallery}"] [data-runner-host]`,
			);
			if (host) r.render(host);
		}
	});
}
