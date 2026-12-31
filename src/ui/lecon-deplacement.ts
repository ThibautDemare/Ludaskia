/* ============================================================
   Runner « Déplacements sur grille » (#762) — suivre ou programmer un trajet.
   Une grille à la fois, huit par série (`generateSession`). La scène est le widget
   partagé `deplacement-vue.ts` : ici, seulement la consigne, le bloc de décision, la
   région d'annonce (UNE seule, `#dplStatus` : composition et verdict) et le verdict.

   « Vérifier » s'active dès que la réponse est posée (une case choisie, ou au moins
   une instruction). Il appelle `verify()` (tracés, marques, trajet en texte), puis
   fige la scène par le geste commun `figerQuestion` : le widget ne fige jamais lui-même.
   « Je ne sais pas, montre-moi » révèle le trajet réel ou l'exemple (`reveler()`).

   Séance partagée « leçon » (#734) : les grilles figées de l'envoi, sans trajet ni
   verdict. « Valider » note la réponse par la même correction (`corrigerDeplacement`).
   ============================================================ */
import { getLessonById } from '../core/catalog';
import type { LessonDef } from '../core/catalog';
import { niveauLecon } from '../core/niveau-actif';
import type { Exercise, ExerciceDeplacement, ExerciseMode } from '../core/exercise';
import {
	consigneEcran,
	corrigerDeplacement,
	enonceJournal,
	figureGrille,
	parleExercice,
	type ReponseDeplacement,
} from '../core/deplacement-lecon';
import { entreeTentativePassee } from '../core/erreur-representation';
import { ttsAttr } from '../core/tts-text';
import { attribut, brut, html, type SafeHtml } from '../core/html';
import { bindConsigneTts } from './consigne-tts';
import { goHome } from './navigation';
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
	decisionHTML,
	figerQuestion,
	ligneRevelation,
	revelerSolution,
	wirePasser,
} from './lecon-passer';
import {
	brancherDecisionPartage,
	decisionPartageHTML,
	enchainerPartage,
	erreurPassee,
	type DecisionPartage,
	type ErreurRunner,
	type ReponseRunner,
	type SeanceRunner,
} from './runner-partage';
import {
	annoncerDans,
	bindDeplacement,
	hoteDeplacementHTML,
	type DeplacementController,
} from './deplacement-vue';

const NB_QUESTIONS = 8;
/* Nom du runner dans le registre de reprise (#498) — stable, il vit dans les instantanés. */
const RUNNER = 'deplacement';

let lesson: LessonDef;
let mode: ExerciseMode | undefined;
let questions: ExerciceDeplacement[] = [];
let idx = 0;
let score = 0;
let fige = false;
let ctrl: DeplacementController | null = null;
let partage: SeanceRunner | null = null;
let decision: DecisionPartage | null = null;

function sheets(): HTMLElement {
	return partage?.scene ?? document.getElementById('sheets')!;
}

const estDeplacement = (ex: Exercise): ex is ExerciceDeplacement => ex.type === 'deplacement';

/* Série du jeu libre : la fabrique tire la session d'un coup (paliers, virages imposés,
   pas de doublon) ; à défaut, des tirages indépendants. `m` : le mode DEMANDÉ (l'état de
   module n'est posé qu'ensuite par `demarrer`). */
function genQuestions(l: LessonDef, m: ExerciseMode | undefined): ExerciceDeplacement[] {
	const level = niveauLecon(l);
	const session = l.exerciseType.generateSession?.(NB_QUESTIONS, { mode: m, level });
	if (session) return session.filter(estDeplacement);
	const out: ExerciceDeplacement[] = [];
	for (let k = 0; k < NB_QUESTIONS; k++) {
		const ex = l.exerciseType.generate({ mode: m, level });
		if (!estDeplacement(ex)) break;
		out.push(ex);
	}
	return out;
}

/* Lancement neuf, reprise et séance partagée passent par le même démarrage. */
function demarrer(
	l: LessonDef,
	m: ExerciseMode | undefined,
	qs: ExerciceDeplacement[],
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

export function runLeconDeplacement(lessonId: string, m?: ExerciseMode): void {
	const l = getLessonById(lessonId);
	if (!l) {
		goHome();
		return;
	}
	const qs = genQuestions(l, m);
	if (!qs.length) {
		goHome();
		return;
	}
	demarrer(l, m, qs);
}

/** Séance partagée (#734) : les grilles figées de l'envoi, jouées sans verdict. */
export function jouerPartageDeplacement(s: SeanceRunner): void {
	demarrer(s.lesson, s.mode, s.exercices.filter(estDeplacement), 0, 0, s);
}

/* Reprise (#498) : les grilles DÉJÀ TIRÉES, à l'index sauvegardé. */
enregistrerRunner(RUNNER, (snap) => {
	const l = getLessonById(snap.relaunch.lessonId);
	const qs = snap.questions as ExerciceDeplacement[];
	if (!l || !qs.length) {
		goHome();
		return;
	}
	demarrer(l, (snap.exerciseMode as ExerciseMode) ?? undefined, qs, snap.idx, snap.score);
});

function renderQuestion(): void {
	fige = false;
	decision = null;
	const s = partage;
	const ex = questions[idx];
	const consigne = consigneEcran(ex);
	sheets().innerHTML = html`
    <div class="sprint sprint-lecon dpl-runner">
      ${leconProgressHTML(idx, questions.length)}
      <div class="sprint-stage dpl-scene">
        <div class="dpl-col" role="group" tabindex="-1"${attribut('aria-label', `Question ${idx + 1} sur ${questions.length}`)}>
          ${leconTitreHTML(lesson, s?.niveau)}
          <p class="dpl-consigne" id="dplConsigne"${ttsAttr(`${consigne} ${parleExercice(ex)}`)}>${consigne}</p>
          ${hoteDeplacementHTML(ex, 'dpl')}
          ${s ? decisionPartageHTML('dplVerify') : decisionHTML('dplVerify')}
          <p class="sr-only" id="dplStatus" role="status" aria-live="polite" aria-atomic="true"></p>
          <div class="sprint-correction" id="dplFeedback" hidden></div>
          <div class="sprint-actions" id="dplActions" hidden></div>
        </div>
      </div>
    </div>`.balisage;
	const verif = sheets().querySelector<HTMLButtonElement>('#dplVerify')!;
	const widget = sheets().querySelector<HTMLElement>('.dpl-widget')!;
	ctrl = bindDeplacement(widget, ex, {
		onState: (pret) => {
			if (decision) decision.widgetTouche();
			else verif.disabled = !pret;
		},
		annoncer: annoncerDans(sheets().querySelector<HTMLElement>('#dplStatus')),
		retourAffiche: true, // #dplFeedback écrit le retour : la conclusion du trajet le redirait
	});
	if (s) {
		const c = ctrl;
		decision = brancherDecisionPartage(sheets(), {
			validerId: 'dplVerify',
			repondu: () => !corrigerDeplacement(ex, c.reponse()).vide,
			onValider: () => validerPartage(s, ex, c.reponse()),
		});
	} else {
		verif.addEventListener('click', verifier);
		wirePasser(sheets(), passer);
	}
	bindConsigneTts(sheets());
	// Après « Continuer », le bouton qui avait le focus a disparu avec la question : le focus
	// irait sur <body>. On le pose sur la nouvelle question, qui se nomme (A4). La première
	// question garde le focus d'ouverture du runner ; la séance partagée garde le sien.
	if (!s && idx > 0)
		sheets().querySelector<HTMLElement>('.dpl-col')?.focus({ preventScroll: true });
	window.scrollTo({ top: 0, behavior: 'smooth' });
}

/* Figure du journal : la grille sans trajet, telle que l'enfant l'a vue. */
function figureJournal(ex: ExerciceDeplacement): SafeHtml {
	// Fragment SVG du moteur de figures (frontière typée) : construit de nombres et de
	// textes fixes de la leçon, jamais d'une saisie.
	return brut(figureGrille(ex));
}

function erreurDeplacement(
	ex: ExerciceDeplacement,
	donnee: string,
	attendue: string,
): ErreurRunner {
	return {
		text: enonceJournal(ex),
		figure: figureJournal(ex),
		donnee,
		attendue,
		lessonId: lesson.id,
	};
}

const modeDe = (ex: ExerciceDeplacement): string => ex.tache.nature;

function verifier(): void {
	if (fige || !ctrl) return;
	const ex = questions[idx];
	const r = corrigerDeplacement(ex, ctrl.reponse());
	if (r.vide) return;
	fige = true;
	ctrl.verify();
	// Dernier rendu de la question (tracés, noms de case) AVANT le figeage commun (#543).
	figerQuestion(sheets());
	if (r.juste) score++;
	else capterErreur({ ...erreurDeplacement(ex, r.donnee, r.attendue), mode: 'lecon' });
	wireNext(
		sheets().querySelector<HTMLElement>('#dplActions')!,
		sheets().querySelector<HTMLElement>('#dplFeedback')!,
		{
			feedbackHTML: html`${
				r.juste
					? html`<span class="lqcm-ok">Bravo ! 🎉</span>`
					: html`<span class="lqcm-ko">Ce n'est pas ça.</span>`
			}<p class="lqcm-expl">${r.message}</p>`,
			resume: r.resume,
			statut: '#dplStatus',
			isLast: idx >= questions.length - 1,
			...(r.juste ? {} : { etayage: { lesson, niveau: niveauLecon(lesson), mode: modeDe(ex) } }),
			onNext: () => {
				idx++;
				if (idx >= questions.length) finish();
				else renderQuestion();
			},
		},
	);
}

/* « Je ne sais pas, montre-moi » (#467) : le trajet réel ou un chemin possible, sans croix.
   Une réponse déjà posée et fausse est une tentative (journal d'erreur) ; rien de posé,
   « n'a pas essayé » ; posée et juste, rien. Score inchangé. */
function passer(): void {
	if (fige || !ctrl) return;
	fige = true;
	const ex = questions[idx];
	const r = corrigerDeplacement(ex, ctrl.reponse());
	const entree = entreeTentativePassee({ tentee: !r.vide, juste: r.juste, donnee: r.donnee });
	if (entree?.sansTentative)
		capterPasse({
			text: enonceJournal(ex),
			figure: figureJournal(ex),
			attendue: r.attendue,
			lessonId: lesson.id,
		});
	else if (entree)
		capterErreur({ ...erreurDeplacement(ex, entree.donnee, r.attendue), mode: 'lecon' });
	ctrl.reveler();
	// L'index avance AVANT tout affichage : une grille révélée n'est jamais reposée (#498).
	idx++;
	revelerSolution({
		root: sheets(),
		feedback: sheets().querySelector<HTMLElement>('#dplFeedback')!,
		actions: sheets().querySelector<HTMLElement>('#dplActions')!,
		repHTML: ligneRevelation('la réponse', html`${r.attendue}`),
		annonce: `La réponse : ${r.attendue}.`,
		isLast: idx >= questions.length,
		onNext: () => {
			if (idx >= questions.length) finish();
			else renderQuestion();
		},
	});
}

/* Séance partagée : note la réponse (même correction qu'en jeu libre), sans trajet ni
   verdict, puis passe à la grille suivante. */
function validerPartage(s: SeanceRunner, ex: ExerciceDeplacement, rep: ReponseDeplacement): void {
	const r = corrigerDeplacement(ex, rep);
	let reponse: ReponseRunner;
	if (decision?.jnsp() || r.vide)
		reponse = {
			statut: 'jnsp',
			saisie: '',
			attendue: r.attendue,
			erreurs: [
				erreurPassee({
					text: enonceJournal(ex),
					figure: figureJournal(ex),
					attendue: r.attendue,
					lessonId: lesson.id,
				}),
			],
		};
	else
		reponse = {
			statut: r.juste ? 'juste' : 'faux',
			saisie: r.donnee,
			attendue: r.attendue,
			erreurs: r.juste ? [] : [erreurDeplacement(ex, r.donnee, r.attendue)],
		};
	enchainerPartage(s, idx, reponse, () => {
		idx++;
		renderQuestion();
	});
}

function finish(): void {
	renderLeconResult({
		out: finishLeconRun(lesson.id, score, questions.length),
		score,
		total: questions.length,
		category: lesson.category,
		onAgain: () => runLeconDeplacement(lesson.id, mode),
	});
}
