/* ============================================================
   Runner « Division posée » (CM1, #801) : la potence, une division par écran.
   ------------------------------------------------------------
   L'enfant choisit d'abord le PREMIER DIVIDENDE PARTIEL en touchant le dernier chiffre qu'il
   prend (critère 3) : rien d'autre que le dividende, le diviseur et la potence vide avant ce
   choix. Les étapes apparaissent ensuite une à une (critère 4) : chiffre du quotient, produit
   à soustraire, reste, chiffre abaissé ; l'étape suivante se montre quand la précédente est
   remplie (ou, pour un 0 au quotient, dès le chiffre abaissé : la ligne « 0 × d = 0 » est
   facultative, critère 5). Aucune correction ni aucun blocage avant « Vérifier ».

   La correction est pure (`core/division-posee.ts`, `corrigerDivision`) et juge chaque étape
   sur les valeurs de l'enfant (critère 6) ; l'écran ne fait que la poser : `.wrong` sur la
   case fautive de chaque erreur, le bloc « À revoir » SOUS la potence (un message par erreur,
   puis l'égalité de la division, critère 8), et une entrée de journal encadrant par erreur
   (#391, critère 9).

   « Vérifier » est SOUS la potence (`decisionHTML`), comme dans les autres leçons une question
   à la fois (#822), et actif dès l'affichage. Une potence vide VALIDÉE ne compte pas : on
   redit de choisir le premier nombre.

   « Je ne sais pas, montre-moi » (#467), sous la potence comme dans les autres runners à
   widget : la division passée est révélée par son égalité, sur le verdict neutre commun
   (`revelerSolution`), et journalisée « sans tentative » si rien n'était écrit, avec les
   erreurs de ce qui l'était sinon (règle de `entreeTentativePassee`).

   Une seule région live par verdict : le bloc « À revoir » (ou « juste ») sous la potence,
   gabarit commun avec la grille posée (#800, `blocARevoir`). Le lien d'étayage y loge,
   pour être annoncé avec lui ; `#divStatus` ne porte que le rappel du premier geste et
   l'annonce d'une révélation.

   Séance partagée (#734, `runner-partage.ts`) : les divisions FIGÉES d'un envoi, sans
   verdict avant la fin ; « Valider » note la potence avec la même correction.
   ============================================================ */
import { getLessonById } from '../core/catalog';
import type { LessonDef } from '../core/catalog';
import { niveauLecon } from '../core/niveau-actif';
import type { Exercise, ExerciseMode } from '../core/exercise';
import {
	attendueDivision,
	corrigerDivision,
	egaliteDivision,
	operationDivision,
	potenceVide,
	saisieDivisionLisible,
	type CorrectionDivision,
	type Division,
} from '../core/division-posee';
import { html, VIDE } from '../core/html';
import { goHome } from './navigation';
import {
	demarrerRunner,
	remonterEtayage,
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
	decisionHTML,
	figerQuestion,
	ligneRevelation,
	revelerSolution,
	wirePasser,
} from './lecon-passer';
import {
	AIDE_PREMIER,
	blocCorrection,
	brancherPotence,
	oublierClavier,
	potenceHTML,
	type Potence,
} from './potence';
import { etayageDisponible, lienEtayageHTML, ouvrirEtayage } from './etayage-panneau';
import {
	brancherDecisionPartage,
	decisionPartageHTML,
	enchainerPartage,
	erreurPassee,
	type DecisionPartage,
	type ReponseRunner,
	type SeanceRunner,
} from './runner-partage';

/* Quatre potences par série : une potence de 4 chiffres demande jusqu'à quinze cases, une
   série de huit serait une fiche entière d'un seul souffle. */
const NB_DIVISIONS = 4;

/* Nom du runner dans le registre de reprise (#498) — stable, il vit dans les instantanés. */
const RUNNER = 'divisionPosee';

let lesson: LessonDef;
let mode: ExerciseMode | undefined;
let questions: Division[] = [];
let idx = 0;
let score = 0;
let potence: Potence | null = null; // celle de la division affichée
let fige = false; // vrai après « Vérifier » / « Valider » : plus aucune saisie
// Séance partagée (#734) : la séance de l'écran partagé et le bloc de décision de la
// division affichée. `null` en jeu libre.
let partage: SeanceRunner | null = null;
let decision: DecisionPartage | null = null;

function sheets(): HTMLElement {
	return partage?.scene ?? document.getElementById('sheets')!;
}
/* ---------- Lancement, reprise, séance partagée ---------- */

/* Jusqu'à n divisions DISTINCTES. `m` : le mode DEMANDÉ (l'état de module n'est posé
   qu'ensuite, par `demarrer`). */
function genQuestions(l: LessonDef, m: ExerciseMode | undefined, n: number): Division[] {
	const out: Division[] = [];
	const vues = new Set<string>();
	let rates = 0;
	while (out.length < n && rates < 80) {
		const ex = l.exerciseType.generate({ mode: m, level: niveauLecon(l) });
		if (ex.type !== 'divisionPosee') break; // ce runner n'a de sens que pour ce type
		const cle = `${ex.dividende}|${ex.diviseur}`;
		if (vues.has(cle)) {
			rates++;
			continue;
		}
		vues.add(cle);
		out.push({ dividende: ex.dividende, diviseur: ex.diviseur });
		rates = 0;
	}
	return out;
}

/* Chemin COMMUN au lancement neuf, à la reprise et à la séance partagée. */
function demarrer(
	l: LessonDef,
	m: ExerciseMode | undefined,
	qs: Division[],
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
		partage: seancePartagee ?? undefined,
	});
}

export function runLeconDivisionPosee(lessonId: string, m?: ExerciseMode): void {
	const l = getLessonById(lessonId);
	if (!l) {
		goHome();
		return;
	}
	const qs = genQuestions(l, m, NB_DIVISIONS);
	if (!qs.length) {
		goHome();
		return;
	}
	demarrer(l, m, qs);
}

/** Séance partagée (#734) : les divisions figées de l'envoi, jouées sans verdict. */
export function jouerPartageDivisionPosee(s: SeanceRunner): void {
	const qs = s.exercices.flatMap((ex: Exercise) =>
		ex.type === 'divisionPosee' ? [{ dividende: ex.dividende, diviseur: ex.diviseur }] : [],
	);
	demarrer(s.lesson, s.mode, qs, 0, 0, s);
}

/* Reprise (#498) : les divisions DÉJÀ TIRÉES, à l'index sauvegardé ; la potence en cours
   repart vide. */
enregistrerRunner(RUNNER, (snap) => {
	const l = getLessonById(snap.relaunch.lessonId);
	const qs = snap.questions as Division[];
	if (!l || !qs.length) {
		goHome();
		return;
	}
	demarrer(l, (snap.exerciseMode as ExerciseMode) ?? undefined, qs, snap.idx, snap.score);
});

/* ---------- Rendu ---------- */

function renderQuestion(): void {
	fige = false;
	decision = null;
	const s = partage;
	const q = questions[idx];
	sheets().innerHTML = html`
    <div class="sprint sprint-lecon div-runner">
      ${leconProgressHTML(idx, questions.length, 'Division')}
      <div class="sprint-stage div-stage">
        <div class="div-col">
          ${leconTitreHTML(lesson, s?.niveau)}
          <p class="div-consigne">Calcule le quotient et le reste de <span class="div-op">${operationDivision(q.dividende, q.diviseur)}</span>.</p>
          <p class="div-aide" id="divAide">${AIDE_PREMIER}</p>
          ${potenceHTML(q, 'divPotence')}
          ${s ? decisionPartageHTML('divValider') : decisionHTML('divVerifier', { actif: true })}
          <p class="sr-only" id="divStatus" role="status" aria-live="polite" aria-atomic="true"></p>
          <div class="sprint-correction" id="divFeedback" hidden></div>
          <div class="sprint-actions" id="divActions" hidden></div>
        </div>
      </div>
    </div>`.balisage;
	remonterEtayage(); // bouton d'étayage dans l'écran neuf (#760)
	const pot = brancherPotence(sheets().querySelector<HTMLElement>('#divPotence')!, q, {
		onChange: surGeste,
		// Entrée sur une potence incomplète mène à la case vide (#816, critère 17) ; le bouton,
		// lui, accepte toujours une potence inachevée.
		onFin: (complete) => {
			if (!complete) pot.viser();
			else if (decision) validerAuClavier();
			else verifier();
		},
	});
	potence = pot;
	if (s) {
		decision = brancherDecisionPartage(sheets(), {
			validerId: 'divValider',
			repondu: () => pot.saisie().k !== null,
			onValider: () => validerPartage(s),
		});
	} else {
		sheets().querySelector('#divVerifier')!.addEventListener('click', verifier);
		wirePasser(sheets(), passer); // « Je ne sais pas, montre-moi » (#467)
	}
	window.scrollTo({ top: 0, behavior: 'smooth' });
}

/* Premier nombre choisi ou case remplie : le rappel du premier geste est servi. */
function surGeste(): void {
	sheets().querySelector('#divAide')?.classList.remove('div-aide--rappel');
	viderStatut();
	decision?.widgetTouche();
}

/** Sortie de l'écran (`resetSessionUI`, ui/navigation.ts, et fin de série) : écouteur du
    clavier natif retiré. */
export function leconDivisionCleanup(): void {
	oublierClavier();
}

/* `#divStatus` ne porte qu'un rappel ou une révélation, jamais le verdict d'une potence
   validée : il est vidé dès que ce qu'il disait est dépassé. */
function viderStatut(): void {
	const statut = sheets().querySelector('#divStatus');
	if (statut) statut.textContent = '';
}

/* Rappel du premier geste : région vidée, puis réécrite un instant après, pour qu'un second
   « Vérifier » à vide soit relu (un texte identique ne l'est pas). Même motif que
   `lecon-posee.ts`. Un premier nombre choisi entre-temps l'annule. */
function annoncerRappel(pot: Potence): void {
	viderStatut();
	const statut = sheets().querySelector<HTMLElement>('#divStatus');
	window.setTimeout(() => {
		if (statut?.isConnected && !fige && pot.saisie().k === null) statut.textContent = AIDE_PREMIER;
	}, 50);
}

/* ---------- Correction (jeu libre) ---------- */

function verifier(): void {
	if (fige || !potence) return;
	const q = questions[idx];
	const saisie = potence.saisie();
	// Rien de choisi : ni verdict ni journal (une potence vide n'est pas une réponse). On
	// redit par où commencer, à l'écran et à l'oreille.
	if (saisie.k === null) {
		sheets().querySelector('#divAide')?.classList.add('div-aide--rappel');
		annoncerRappel(potence);
		potence.viser();
		return;
	}
	const c = corrigerDivision(q.dividende, q.diviseur, saisie);
	fige = true;
	potence.figer();
	quitterSaisie();
	if (c.juste) score++;
	potence.marquer(c);
	poserBilan(potence, c);
	for (const e of c.erreurs) capterErreur({ ...e.journal, lessonId: lesson.id, mode: 'lecon' });
	// Après le dernier rendu de la potence (marques et bilan), avant « Continuer ▶ ».
	figerQuestion(sheets());
	wireNext(
		sheets().querySelector('#divActions') as HTMLElement,
		sheets().querySelector('#divFeedback') as HTMLElement,
		{
			feedbackHTML: c.juste
				? html`<span class="lqcm-ok">Bravo ! 🎉</span>`
				: html`<span class="lqcm-ko">Lis ce qui est à revoir sous la potence, puis continue.</span>`,
			// Le bloc posé sous la potence est la SEULE région qui annonce ce verdict (#801,
			// G6) : résumé vide = « déjà annoncé », sinon le lecteur d'écran l'entendrait deux fois.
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

/* La question est tranchée (vérifiée ou révélée) : le rappel du premier geste part. */
function quitterSaisie(): void {
	viderStatut();
	sheets().querySelector('#divAide')?.setAttribute('hidden', '');
}

/* Le bilan SOUS la potence, seule région live du verdict (`blocCorrection`). Après une
   erreur, le lien d'étayage (#490, la méthode rédigée sur 618 ÷ 3) ferme le bloc : annoncé
   avec lui, sans seconde région. */
function poserBilan(pot: Potence, c: CorrectionDivision): void {
	const niveau = niveauLecon(lesson);
	const suite = etayageDisponible(lesson, niveau)
		? lienEtayageHTML('etay-lien', 'divEtayage')
		: VIDE;
	const bloc = blocCorrection(c, { suite });
	const lien = bloc.querySelector<HTMLButtonElement>('#divEtayage');
	lien?.addEventListener('click', () => ouvrirEtayage({ lesson, niveau, trigger: lien }));
	pot.racine.insertAdjacentElement('afterend', bloc);
}

/* ---------- « Je ne sais pas, montre-moi » (jeu libre, #467) ----------
   Verdict NEUTRE : ni marque rouge ni « À revoir », l'égalité de la division et
   « Continuer ▶ ». Journal : rien d'écrit → une entrée « sans tentative » ; sinon les
   erreurs de ce qui était écrit, comme « Vérifier » les aurait relevées (aucune si c'était
   juste). La division compte au dénominateur, sans point. */
function passer(): void {
	if (fige || !potence) return;
	fige = true;
	potence.figer();
	const q = questions[idx];
	const saisie = potence.saisie();
	const text = operationDivision(q.dividende, q.diviseur);
	const attendue = attendueDivision(q.dividende, q.diviseur);
	if (potenceVide(saisie)) capterPasse({ text, attendue, lessonId: lesson.id });
	else
		for (const e of corrigerDivision(q.dividende, q.diviseur, saisie).erreurs)
			capterErreur({ ...e.journal, lessonId: lesson.id, mode: 'lecon' });
	quitterSaisie();
	const egalite = egaliteDivision(q.dividende, q.diviseur);
	// L'index avance AVANT tout affichage : la photo de reprise (#498) ne doit jamais
	// reposer une division déjà révélée.
	idx++;
	revelerSolution({
		root: sheets(),
		feedback: sheets().querySelector('#divFeedback') as HTMLElement,
		actions: sheets().querySelector('#divActions') as HTMLElement,
		repHTML: ligneRevelation('la réponse', html`<span class="div-egalite">${egalite}</span>`),
		annonce: `La réponse : ${egalite}.`,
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
	const valider = sheets().querySelector<HTMLButtonElement>('#divValider');
	if (valider && !valider.disabled) valider.click();
}

function validerPartage(s: SeanceRunner): void {
	const q = questions[idx];
	const attendue = attendueDivision(q.dividende, q.diviseur);
	const saisie = potence!.saisie();
	const text = operationDivision(q.dividende, q.diviseur);
	let reponse: ReponseRunner;
	if (decision?.jnsp() || saisie.k === null) {
		reponse = {
			statut: 'jnsp',
			saisie: '',
			attendue,
			erreurs: [erreurPassee({ text, attendue, lessonId: lesson.id })],
		};
	} else {
		const c = corrigerDivision(q.dividende, q.diviseur, saisie);
		reponse = {
			statut: c.juste ? 'juste' : 'faux',
			// Premier nombre choisi sans rien écrire : validé quand même, donc à montrer.
			saisie: saisieDivisionLisible(saisie, q) || 'quotient …, reste …',
			attendue,
			erreurs: c.erreurs.map((e) => ({ ...e.journal, lessonId: lesson.id })),
		};
	}
	fige = true;
	potence?.figer();
	enchainerPartage(s, idx, reponse, () => {
		idx++;
		renderQuestion();
	});
}

function finish(): void {
	leconDivisionCleanup();
	renderLeconResult({
		out: finishLeconRun(lesson.id, score, questions.length),
		score,
		total: questions.length,
		category: lesson.category,
		onAgain: () => runLeconDivisionPosee(lesson.id, mode),
	});
}
