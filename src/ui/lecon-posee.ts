/* ============================================================
   Runner « Opération posée » (#808) : une opération par écran, corrigée avant la suivante.
   ------------------------------------------------------------
   Les quatre leçons d'opérations posées (addition, soustraction, multiplication CE2,
   multiplication CM1) se jouaient sur une fiche de huit grilles corrigées d'un seul
   « Vérifier » : une erreur de méthode se répétait sur toute la page avant d'être signalée.
   Elles se jouent ici comme la division posée (#801) : `OPERATIONS_PAR_SERIE` opérations
   distinctes, une à la fois.

   La GRILLE est celle de la fiche, rendue par le même code (`renderItem` → `posedGridHTML`) :
   mêmes cases notées, mêmes retenues non notées, même parcours au clavier (écouteurs
   délégués de `ui/session.ts` et `ui/posee-cm1.ts`). Rien n'est corrigé avant « Vérifier »
   (critère 4), le bouton de la BARRE, délégué à cet écran comme pour la division.

   « Vérifier » corrige l'opération affichée :
   - une opération sans aucune case notée remplie n'est pas corrigée : on redit quoi faire
     (critère 5) ;
   - sinon, verdict pur (`core/posee-serie.ts`) : juste (1 point), presque (une seule case
     fausse ou vide), à revoir. Les cases fausses et vides sont marquées dans la grille de
     l'enfant, et la BONNE OPÉRATION s'affiche dessous, entière, les chiffres qui diffèrent
     soulignés (critère 6 ; avis `designer-ux-enfant` : ni chiffre en coin, illisible dans
     une case de 34 px, ni égalité seule, muette sur les lignes d'une multiplication) ;
   - journal encadrant : les MÊMES entrées que la fiche (`entreesJournalPosees`, critère 11) ;
   - « Continuer » ne vient qu'au geste de l'enfant (critère 6).

   « Je ne sais pas, montre-moi » (#467) : la bonne opération, sur le verdict neutre commun,
   journalisée « sans tentative » si rien n'était écrit, avec ses erreurs sinon.

   Séance partagée (#734, `runner-partage.ts`) : les opérations FIGÉES d'un envoi, sans
   verdict avant la fin ; « Valider » note l'opération avec la même correction.
   ============================================================ */
import { getLessonById, itemDepuisExercice } from '../core/catalog';
import type { LessonDef } from '../core/catalog';
import { niveauLecon } from '../core/niveau-actif';
import { consignePourNiveau, type ExerciseMode } from '../core/exercise';
import {
	createRenderContext,
	dispositionPosee,
	renderItem,
	withLessonId,
	type Item,
	type PosedSpec,
	type RenderContext,
} from '../core/items';
import { scoreItems, type ItemStatus, type ScoredInput } from '../core/scoring';
import { statutItem } from '../core/partage/passage';
import { tirerOperations, verdictOperation, type VerdictOperation } from '../core/posee-serie';
import { formatNombre } from '../core/nombres';
import { attribut, brut, html, VIDE, type SafeHtml } from '../core/html';
import { goHome, setToolbar } from './navigation';
import {
	demarrerRunner,
	finishLeconRun,
	leconProgressHTML,
	leconTitreHTML,
	renderLeconResult,
	wireNext,
} from './lecon-runner-shared';
import { enregistrerRunner } from './runner-reprise';
import { capterErreur } from './erreur-capture';
import {
	capterPasse,
	figerQuestion,
	ligneRevelation,
	PASSER_ID,
	revelerSolution,
	wirePasser,
} from './lecon-passer';
import { lienPasserHTML } from './revelation-neutre';
import {
	champsIllisibles,
	deleguerVerification,
	entreesJournalPosees,
	lireSaisies,
	signalerSaisiesIllisibles,
} from './session';
import {
	blocARevoir,
	caseApresRetenue,
	caseSuivanteCm1,
	diagnosticGrilleCm1,
	focaliserSansDefiler,
	grilleCm1De,
	marquerLignesARevoir,
	premiereCaseCm1,
} from './posee-cm1';
import {
	etayageDisponible,
	exemplePoseeRejouable,
	lienEtayageHTML,
	ouvrirEtayage,
} from './etayage-panneau';
import { bindConsigneTts } from './consigne-tts';
import { icon } from './icon';
import {
	brancherDecisionPartage,
	decisionPartageHTML,
	enchainerPartage,
	erreurPassee,
	type DecisionPartage,
	type ReponseRunner,
	type SeanceRunner,
} from './runner-partage';

/* Nom du runner dans le registre de reprise (#498) — stable, il vit dans les instantanés. */
const RUNNER = 'posee';

/* Rappel d'une opération validée vide (critère 5). */
const AIDE_VIDE = 'Écris ton calcul dans les cases, puis appuie sur « Vérifier ».';

/* Titres du verdict. « Presque » n'est pas « À revoir » (critère 8) : une seule case
   manque ou est fausse, l'enfant doit le lire du premier coup d'œil. */
const TITRE_PRESQUE = 'Presque : une seule case à revoir.';
const MESSAGE_ERREUR = 'Regarde les cases marquées, puis la bonne opération.';

let lesson: LessonDef;
let mode: ExerciseMode | undefined;
let questions: PosedSpec[] = [];
let idx = 0;
let score = 0;
let fige = false; // vrai après « Vérifier » / « Valider » / « montre-moi » : plus aucune saisie
// Contexte de rendu de l'opération affichée : ses cases notées (id → Item).
let ctx: RenderContext = createRenderContext();
// Séance partagée (#734) : la séance de l'écran partagé et le bloc de décision de
// l'opération affichée. `null` en jeu libre.
let partage: SeanceRunner | null = null;
let decision: DecisionPartage | null = null;
// Annonce du rappel en vol dans `#poseeStatus` : un jeton périmé n'écrit plus rien.
let jetonStatut = 0;

function sheets(): HTMLElement {
	return partage?.scene ?? document.getElementById('sheets')!;
}
function zoneGrille(): HTMLElement {
	return sheets().querySelector<HTMLElement>('#poseeGrille')!;
}
/* La grille de l'ENFANT (la bonne opération, rendue après correction, est hors de cette zone). */
function grille(): HTMLElement {
	return zoneGrille().querySelector<HTMLElement>('.posee')!;
}
/* Les cases NOTÉES, dans l'ordre de la grille (jamais une retenue). */
function casesNotees(): HTMLInputElement[] {
	return [...zoneGrille().querySelectorAll<HTMLInputElement>('input.posee-input')];
}

const resultat = (q: PosedSpec): number =>
	q.op === '+' ? q.a + q.b : q.op === '-' ? q.a - q.b : q.a * q.b;
const operationLisible = (q: PosedSpec): string => dispositionPosee(q).operation;
const egalite = (q: PosedSpec): string =>
	`${operationLisible(q).replace(/\d+/g, (n) => formatNombre(Number(n)))} = ${formatNombre(resultat(q))}`;

/* ---------- Lancement, reprise, séance partagée ---------- */

/* Chemin COMMUN au lancement neuf, à la reprise et à la séance partagée. */
function demarrer(
	l: LessonDef,
	m: ExerciseMode | undefined,
	qs: PosedSpec[],
	depart = 0,
	pts = 0,
	seancePartagee: SeanceRunner | null = null,
): void {
	partage = seancePartagee;
	lesson = l;
	mode = m;
	questions = qs;
	idx = depart;
	score = pts;
	demarrerRunner({
		runner: RUNNER,
		lesson: l,
		mode: m ?? null,
		etat: () => ({ questions, idx, score }),
		render: renderQuestion,
		// Le curseur dans la grille, comme à l'ouverture de la fiche (critère 14) — et non sur
		// le conteneur de l'écran, focus par défaut des runners.
		focus: focaliserPremiereCase,
		partage: seancePartagee ?? undefined,
	});
}

export function runLeconPosee(lessonId: string, m?: ExerciseMode): void {
	const l = getLessonById(lessonId);
	if (!l) {
		goHome();
		return;
	}
	const qs = tirerOperations(() => l.exerciseType.generate({ mode: m, level: niveauLecon(l) }));
	if (!qs.length) {
		goHome();
		return;
	}
	demarrer(l, m, qs);
}

/** Séance partagée (#734) : les opérations figées de l'envoi, jouées sans verdict. */
export function jouerPartagePosee(s: SeanceRunner): void {
	const qs = s.exercices.flatMap((ex): PosedSpec[] =>
		ex.type === 'posed'
			? [{ op: ex.op, a: ex.a, b: ex.b, ...(ex.variante ? { variante: ex.variante } : {}) }]
			: [],
	);
	demarrer(s.lesson, s.mode, qs, 0, 0, s);
}

/* Reprise (#498) : les opérations DÉJÀ TIRÉES, à l'index sauvegardé ; l'opération en cours
   repart vide (critère 12). */
enregistrerRunner(RUNNER, (snap) => {
	const l = getLessonById(snap.relaunch.lessonId);
	const qs = snap.questions as PosedSpec[];
	if (!l || !qs.length) {
		goHome();
		return;
	}
	demarrer(l, (snap.exerciseMode as ExerciseMode) ?? undefined, qs, snap.idx, snap.score);
});

/* ---------- Rendu ---------- */

/* La grille de l'opération, par le rendu de la fiche : l'Item « conteneur » d'une opération
   posée, déployé par `renderItem`. `corrige` : la bonne opération (chiffres écrits). */
function grilleHTML(q: PosedSpec, c: RenderContext): SafeHtml {
	const item: Item = itemDepuisExercice(lesson, { type: 'posed', ...q });
	return withLessonId(c, lesson.id, () => renderItem(item, c));
}

function renderQuestion(): void {
	fige = false;
	decision = null;
	const s = partage;
	const q = questions[idx];
	ctx = createRenderContext();
	const niveau = s?.niveau ?? niveauLecon(lesson);
	const consigne = consignePourNiveau(lesson.exerciseType, niveau) ?? 'Calcule.';
	sheets().innerHTML = html`
    <div class="sprint sprint-lecon posee-runner">
      ${leconProgressHTML(idx, questions.length, 'Calcul')}
      <div class="sprint-stage posee-stage">
        <div class="posee-col">
          ${leconTitreHTML(lesson, s?.niveau)}
          <p class="posee-consigne"${attribut('data-tts', consigne)}>${consigne}</p>
          <p class="posee-aide" id="poseeAide" hidden>${AIDE_VIDE}</p>
          <div class="posee-zone" id="poseeGrille">${grilleHTML(q, ctx)}</div>
          ${s ? decisionPartageHTML('poseeValider') : html`<div class="lecon-decide">${lienPasserHTML('lecon-passer', PASSER_ID)}</div>`}
          <p class="sr-only" id="poseeStatus" role="status" aria-live="polite" aria-atomic="true"></p>
          <div class="sprint-correction" id="poseeFeedback" hidden></div>
          <div class="sprint-actions" id="poseeActions" hidden></div>
        </div>
      </div>
    </div>`.balisage;
	brancherGrille(zoneGrille());
	bindConsigneTts(sheets()); // bouton « Écouter » sur la consigne (#42)
	if (s) {
		decision = brancherDecisionPartage(sheets(), {
			validerId: 'poseeValider',
			repondu: () => casesNotees().some((c) => c.value.trim() !== ''),
			onValider: () => validerPartage(s),
		});
	} else {
		// « Vérifier » de la barre, présent dès le début, délégué à cet écran.
		setToolbar({ verify: true, home: true, profile: false });
		deleguerVerification({ ecran: zoneGrille(), verifier });
		wirePasser(sheets(), passer); // « Je ne sais pas, montre-moi » (#467)
		// Opération suivante (après « Continuer ») : le curseur revient dans la grille. Au
		// lancement, c'est `demarrerRunner` qui l'y pose, après son propre focus.
		if (idx > 0) focaliserPremiereCase();
	}
	window.scrollTo({ top: 0, behavior: 'smooth' });
}

/* Même première case que la fiche (critère 14, `afterStart`) : le premier champ de la
   grille, sauf au CM1, où c'est la première case à calculer (jamais une retenue). En
   séance partagée, aucun champ ne prend le focus : le clavier virtuel s'ouvrirait avant la
   lecture de la question (`enchainerPartage`). */
function focaliserPremiereCase(): void {
	if (partage) return;
	const premier = zoneGrille().querySelector<HTMLInputElement>('input');
	const cm1 = grilleCm1De(premier);
	const cible = (cm1 && premiereCaseCm1(cm1)) || premier;
	if (cible) focaliserSansDefiler(cible);
}

/* Entrée suit le parcours de la fiche — l'ordre du calcul au CM1, l'ordre de la grille
   sinon — et vaut « Vérifier » (ou « Valider ») sur la dernière case. Géré ici plutôt que
   par l'écouteur de la fiche, qui ne connaît pas le « Valider » de la séance partagée.
   Les autres gestes (flèches, avance automatique au CM1, case visible au-dessus du
   clavier natif) restent ceux des écouteurs délégués de la fiche. */
function brancherGrille(zone: HTMLElement): void {
	zone.addEventListener('keydown', (e) => {
		const t = e.target;
		if (e.key !== 'Enter' || !(t instanceof HTMLInputElement)) return;
		e.preventDefault();
		e.stopPropagation();
		const suivante = champSuivant(t);
		if (suivante) suivante.focus();
		else if (decision) validerAuClavier();
		else verifier();
	});
	zone.addEventListener('input', () => {
		decision?.widgetTouche();
		masquerRappel();
	});
}

function champSuivant(t: HTMLInputElement): HTMLInputElement | null {
	const cm1 = grilleCm1De(t);
	if (cm1) return t.classList.contains('posee-input') ? caseSuivanteCm1(t) : caseApresRetenue(cm1);
	const champs = [...zoneGrille().querySelectorAll<HTMLInputElement>('input')];
	return champs[champs.indexOf(t) + 1] ?? null;
}

/** Sortie de l'écran (`resetSessionUI`, ui/navigation.ts, et fin de série) : « Vérifier »
    rendu à la fiche. */
export function leconPoseeCleanup(): void {
	deleguerVerification(null);
}

/* ---------- Lecture et correction ---------- */

interface Lecture {
	scored: ScoredInput[];
	statuses: Record<string, ItemStatus>;
	verdict: VerdictOperation | null;
}

function lire(): Lecture {
	const scored = lireSaisies(casesNotees(), ctx.items);
	const { statuses } = scoreItems(scored);
	const verdict = verdictOperation(
		scored.map((s) => ({ saisie: s.saisie, correct: statuses[s.id] === 'correct' })),
	);
	return { scored, statuses, verdict };
}

function masquerRappel(): void {
	sheets().querySelector('#poseeAide')?.setAttribute('hidden', '');
}

/* La question est tranchée (vérifiée ou révélée) : « Vérifier » quitte la barre, rappel
   retiré. La délégation, elle, RESTE à cet écran jusqu'à la question suivante, à
   l'inverse de la division : les cases de la grille sont des champs `.ans`, qu'une
   correction de fiche rendue à la main recompterait et enregistrerait comme un second
   essai (critère 17). `verifier` ne fait plus rien une fois l'opération figée. */
function quitterSaisie(): void {
	setToolbar({ verify: false, home: true, profile: false });
	masquerRappel();
	jetonStatut++; // annule une annonce du rappel encore en vol
	const statut = sheets().querySelector('#poseeStatus');
	if (statut) statut.textContent = '';
}

/* Annonce du rappel dans `#poseeStatus` : région vidée, puis réécrite un instant après,
   pour qu'un second « Vérifier » à vide soit relu (un texte identique ne l'est pas). Même
   motif que `bilan-parcours-question.ts`. */
function annoncerRappel(): void {
	const region = sheets().querySelector<HTMLElement>('#poseeStatus');
	if (!region) return;
	const jeton = ++jetonStatut;
	region.textContent = '';
	window.setTimeout(() => {
		if (jeton === jetonStatut && region.isConnected) region.textContent = AIDE_VIDE;
	}, 50);
}

function verifier(): void {
	if (fige) return;
	const cases = casesNotees();
	// Même refus que la fiche pour une saisie qui n'est pas un chiffre.
	const illisibles = champsIllisibles(cases, ctx.items);
	if (illisibles.length) {
		signalerSaisiesIllisibles(illisibles);
		return;
	}
	const { scored, statuses, verdict } = lire();
	// Rien d'écrit : ni verdict, ni point, ni journal (critère 5). On redit quoi faire, à
	// l'écran et à l'oreille, et on ramène le curseur dans la grille.
	if (verdict === null) {
		sheets().querySelector('#poseeAide')?.removeAttribute('hidden');
		annoncerRappel();
		focaliserPremiereCase();
		return;
	}
	fige = true;
	quitterSaisie();
	if (verdict === 'juste') score++;
	marquerCases(statuses);
	for (const e of entreesJournalPosees(scored, statuses, lesson.id))
		capterErreur({ ...e, mode: 'lecon' });
	poserVerdict(verdict, statuses);
	// Après le dernier rendu de la question (marques et verdict), avant « Continuer ▶ ».
	figerQuestion(sheets());
	wireNext(
		sheets().querySelector('#poseeActions') as HTMLElement,
		sheets().querySelector('#poseeFeedback') as HTMLElement,
		{
			feedbackHTML:
				verdict === 'juste'
					? html`<span class="lqcm-ok">Bravo ! 🎉</span>`
					: html`<span class="lqcm-ko">Lis ce qui est à revoir sous ton calcul, puis continue.</span>`,
			// Le bloc posé sous la grille est la SEULE région qui annonce ce verdict, comme
			// pour la division : résumé vide = « déjà annoncé ».
			resume: '',
			isLast: idx >= questions.length - 1,
			onNext: () => {
				idx++;
				if (idx >= questions.length) finish();
				else renderQuestion();
			},
		},
	);
}

/* Les cases notées de la grille de l'enfant : justes, fausses, ou laissées vides
   (`manquante`) — une case vide d'une opération corrigée est une erreur (critère 8), à
   montrer comme telle. Une case à revoir le dit aussi dans son nom (« chiffre du résultat,
   à revoir ») : `aria-invalid` seul annonce « non valide » sans le relier au verdict. Appelé
   une fois par opération (elle est figée ensuite). */
function marquerCases(statuses: Record<string, ItemStatus>): void {
	for (const c of casesNotees()) {
		const st = statuses[c.id];
		c.classList.remove('correct', 'wrong', 'manquante');
		if (st === 'correct') {
			c.classList.add('correct');
			c.setAttribute('aria-invalid', 'false');
		} else {
			c.classList.add(st === 'wrong' ? 'wrong' : 'manquante');
			c.setAttribute('aria-invalid', 'true');
			c.setAttribute('aria-label', `${c.getAttribute('aria-label') ?? 'chiffre'}, à revoir`);
		}
	}
}

/* La bonne opération : la même grille, chiffres écrits, en lecture seule. Les retenues de
   la grille corrigée ne sont que des emplacements vides (ce sont des aides, jamais notées,
   et un champ y serait une cible morte). `diff` : les chiffres où la grille de l'enfant
   diffère sont soulignés (rangs des cases notées non justes, dans l'ordre de la grille).
   À l'oreille, la grille se lirait chiffre par chiffre, sans l'opération : elle est masquée
   aux lecteurs d'écran, qui lisent l'égalité à la place. Les chiffres soulignés n'y ont pas
   d'équivalent : les cases fausses de l'enfant portent déjà « à revoir » dans leur nom. */
function bonneOperation(q: PosedSpec, diff: readonly boolean[] = []): HTMLElement {
	const bloc = document.createElement('div');
	bloc.className = 'posee-corrigee';
	bloc.setAttribute('role', 'group');
	bloc.setAttribute('aria-labelledby', 'poseeCorrigeeTitre');
	bloc.innerHTML =
		html`<p class="posee-corrigee-titre" id="poseeCorrigeeTitre">La bonne opération</p><p class="sr-only">${egalite(q)}.</p>${grilleHTML(q, createRenderContext({ corrigeMode: true }))}`.balisage;
	const g = bloc.querySelector<HTMLElement>('.posee')!;
	g.removeAttribute('role');
	g.removeAttribute('aria-label');
	g.setAttribute('aria-hidden', 'true');
	for (const r of g.querySelectorAll('input')) {
		const vide = document.createElement('span');
		vide.className = 'posee-cell posee-carry posee-carry-vide';
		r.replaceWith(vide);
	}
	g.querySelectorAll('.posee-corrige').forEach((c, i) => {
		if (diff[i]) c.classList.add('posee-diff');
	});
	return bloc;
}

/* Le verdict SOUS la grille, seule région live : « juste » ; ou « presque » / « À revoir »,
   avec ce qui est faux (au CM1, la ligne fautive nommée, comme sur la fiche), la bonne
   opération, puis le lien d'étayage (#490) sur CETTE opération. */
function poserVerdict(verdict: VerdictOperation, statuses: Record<string, ItemStatus>): void {
	const q = questions[idx];
	let bloc: HTMLDivElement;
	if (verdict === 'juste') {
		bloc = document.createElement('div');
		bloc.className = 'posee-verdict posee-reussite';
		bloc.setAttribute('role', 'status');
		bloc.innerHTML =
			html`<p class="posee-reussite-titre">${icon('check')}<span>Ton calcul est juste : ${egalite(q)}.</span></p>`.balisage;
		zoneGrille().insertAdjacentElement('afterend', bloc);
		return;
	}
	const g = grille();
	const d = diagnosticGrilleCm1(g);
	if (d) marquerLignesARevoir(g, d);
	const messages = [
		...(d ? [...d.lignes.map((l) => l.message), ...(d.addition ? [d.addition.message] : [])] : []),
		MESSAGE_ERREUR,
	];
	const niveau = niveauLecon(lesson);
	const etayage = etayageDisponible(lesson, niveau)
		? lienEtayageHTML('etay-lien', 'poseeEtayage')
		: VIDE;
	const classe = `posee-verdict ${verdict === 'presque' ? 'posee-presque' : 'posee-a-revoir'}`;
	bloc = blocARevoir(messages, etayage, classe, verdict === 'presque' ? TITRE_PRESQUE : undefined);
	const diff = casesNotees().map((c) => statuses[c.id] !== 'correct');
	bloc
		.querySelector('.posee-revoir-liste')
		?.insertAdjacentElement('afterend', bonneOperation(q, diff));
	const lien = bloc.querySelector<HTMLButtonElement>('#poseeEtayage');
	const exemple = exemplePoseeRejouable(q);
	lien?.addEventListener('click', () =>
		ouvrirEtayage({ lesson, niveau, ...(exemple ? { exemple } : {}), trigger: lien }),
	);
	zoneGrille().insertAdjacentElement('afterend', bloc);
}

/* ---------- « Je ne sais pas, montre-moi » (jeu libre, #467) ----------
   Verdict NEUTRE : ni marque rouge ni « À revoir », la bonne opération et « Continuer ▶ ».
   Journal : rien d'écrit → une entrée « sans tentative » ; sinon les erreurs de ce qui était
   écrit, comme « Vérifier » les aurait relevées (aucune si c'était juste). L'opération
   compte au dénominateur, sans point. */
function passer(): void {
	if (fige) return;
	fige = true;
	const q = questions[idx];
	const { scored, statuses, verdict } = lire();
	if (verdict === null)
		capterPasse({ text: operationLisible(q), attendue: String(resultat(q)), lessonId: lesson.id });
	else
		for (const e of entreesJournalPosees(scored, statuses, lesson.id))
			capterErreur({ ...e, mode: 'lecon' });
	quitterSaisie();
	const solution = egalite(q);
	// L'index avance AVANT tout affichage : la photo de reprise (#498) ne doit jamais
	// reposer une opération déjà révélée.
	idx++;
	revelerSolution({
		root: sheets(),
		feedback: sheets().querySelector('#poseeFeedback') as HTMLElement,
		actions: sheets().querySelector('#poseeActions') as HTMLElement,
		repHTML: ligneRevelation('la réponse', html`${solution}`),
		// Balisage produit ici même (`bonneOperation`), d'un rendu de l'application.
		extraHTML: brut(bonneOperation(q).outerHTML),
		annonce: `La réponse : ${solution}.`,
		isLast: idx >= questions.length,
		onNext: () => {
			if (idx >= questions.length) finish();
			else renderQuestion();
		},
	});
}

/* ---------- Séance partagée ---------- */

/* Entrée sur la dernière case déclenche « Valider » s'il est actif, comme « Vérifier » en
   jeu libre. */
function validerAuClavier(): void {
	const valider = sheets().querySelector<HTMLButtonElement>('#poseeValider');
	if (valider && !valider.disabled) valider.click();
}

/* La réponse notée pour l'adulte, comme la fiche partagée la notait : juste si TOUTES les
   cases notées le sont ; la réponse lue est le RÉSULTAT écrit (les lignes d'une
   multiplication n'en font pas partie), avec au CE2 la mention d'une ligne fausse sous un
   résultat juste (#808, critère 11) ; journal : les entrées de la fiche
   (`entreesJournalPosees`), une par opération fausse, ou, au CM1, une par ligne fausse et
   pour l'addition. */
function validerPartage(s: SeanceRunner): void {
	const q = questions[idx];
	const attendue = String(resultat(q));
	const text = operationLisible(q);
	const { scored, statuses, verdict } = lire();
	let reponse: ReponseRunner;
	if (decision?.jnsp() || verdict === null) {
		reponse = {
			statut: 'jnsp',
			saisie: '',
			attendue,
			erreurs: [erreurPassee({ text, attendue, lessonId: lesson.id })],
		};
	} else {
		const champsResultat = scored.flatMap((x) => {
			const pos = x.item?.posedResult?.pos;
			return pos === undefined
				? []
				: [{ saisie: x.saisie, correct: statuses[x.id] === 'correct', pos }];
		});
		const juste = verdict === 'juste';
		const entrees = juste ? [] : entreesJournalPosees(scored, statuses, lesson.id);
		const lue = statutItem(champsResultat, false).saisie || '(incomplet)';
		const saisie = q.variante !== 'cm1' && entrees[0] ? entrees[0].donnee : lue;
		reponse = {
			statut: juste ? 'juste' : 'faux',
			saisie,
			attendue,
			erreurs: juste
				? []
				: entrees.length
					? entrees.map((e) => ({ ...e, lessonId: lesson.id }))
					: [{ text, donnee: saisie, attendue, lessonId: lesson.id }],
		};
	}
	fige = true;
	enchainerPartage(s, idx, reponse, () => {
		idx++;
		renderQuestion();
	});
}

function finish(): void {
	leconPoseeCleanup();
	renderLeconResult({
		out: finishLeconRun(lesson.id, score, questions.length),
		score,
		total: questions.length,
		category: lesson.category,
		onAgain: () => runLeconPosee(lesson.id, mode),
	});
}
