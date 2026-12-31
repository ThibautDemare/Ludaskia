/* ============================================================
   Runner « Résolution de problèmes » (#199) — un problème à la fois.
   L'énoncé reste visible, avec son bouton « Écouter » (#42, lecture de
   l'énoncé = principal obstacle des lecteurs fragiles). Une sous-question pour
   un problème simple, DEUX pour un problème à deux étapes (« chunking » : le
   résultat intermédiaire est demandé avant la réponse finale). Chaque étape est
   corrigée indépendamment ; le problème est réussi si TOUTES ses étapes le sont.
   Pas de chrono (exclu du sprint). À la fin : recordLessonRun → mêmes XP /
   étoiles / objectifs que les autres modes (parité, cf. lecon-qcm.ts).

   Séance partagée (#734, `runner-partage.ts`) : les problèmes FIGÉS d'un envoi, sans
   verdict avant la fin. « Valider » ne s'active que quand TOUTES les étapes sont
   remplies : en jeu libre, « Vérifier » refuse un champ vide au lieu de se griser, mais
   un refus muet sans verdict derrière se lirait comme « faux ». Il note le problème avec
   la règle du jeu libre (`etapeJuste`, juste si toutes les étapes le sont), sans rien
   marquer, puis passe au problème suivant.
   ============================================================ */
import { getLessonById } from '../core/catalog';
import type { LessonDef } from '../core/catalog';
import { niveauLecon } from '../core/niveau-actif';
import type { Exercise, ExerciseMode, ProblemeEtape, ProbLexique } from '../core/exercise';
import { figureBlock } from '../core/items';
import { commKey } from '../core/utils';
import { ttsAttr } from '../core/tts-text';
import { bindConsigneTts } from './consigne-tts';
import { brouillonHTML, bindBrouillon } from './brouillon';
import { goHome } from './navigation';
import {
	leconProgressHTML,
	finishLeconRun,
	renderLeconResult,
	wireNext,
	demarrerRunner,
	remonterEtayage,
	leconTitreHTML,
} from './lecon-runner-shared';
import { enregistrerRunner } from './runner-reprise';
import { capterErreur } from './erreur-capture';
import {
	decisionHTML,
	figerQuestion,
	REVELATION_EN_PLACE,
	revelerSolution,
	wirePasser,
} from './lecon-passer';
import { attenduEtapeTexte, entreesEtapesPassees, etapeJuste } from '../core/probleme-etapes';
import type { EntreeEtapePassee } from '../core/probleme-etapes';
import { enonceEtapeLisible, etapesLisibles } from '../core/erreur-representation';
import { html, type SafeHtml, VIDE, joindre } from '../core/html';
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

const NB_QUESTIONS = 8;

// Lexique d'affichage par défaut : vocabulaire « problème » de #199. Une leçon qui
// réutilise ce runner (division avec reste, #95) le surcharge via `probLexique`.
const LEX_DEFAUT: ProbLexique = { nom: 'Problème', nomPluriel: 'problèmes', badgeEtape: true };

export interface ProbQuestion {
	enonce: string;
	etapes: ProblemeEtape[];
	parle: string;
	figure?: SafeHtml;
	explication?: string; // stratégie affichée APRÈS la réponse (#252) — optionnelle
	familleEtayage?: string; // méthode du problème (#760) : choisit l'étayage proposé après une erreur
}

/* Board PUR d'un problème (#419) : énoncé (+ figure) + sous-questions saisissables.
   Extrait du runner live (renderQuestion l'appelle) POUR ÊTRE RÉUTILISÉ à l'identique
   par la galerie visuelle (ui/galerie.ts) — même markup des deux côtés, donc un
   snapshot y détecte les régressions du VRAI rendu. Fonction pure, SANS effet de bord
   (pas de TTS branché, pas de listener) : l'entrée live ajoute ces effets autour. */
export function renderProblemeBoardHTML(q: ProbQuestion, lex: ProbLexique = LEX_DEFAUT): SafeHtml {
	const multi = q.etapes.length > 1;
	const etapesHTML = joindre(
		q.etapes.map(
			(et, i) => html`<div class="prob-etape">
        ${multi && lex.badgeEtape !== false ? html`<span class="prob-num">Étape ${i + 1}</span>` : ''}
        <label class="prob-q" for="probInput${i}">${et.question}</label>
        <span class="prob-rep">
          <span class="prob-rep-lab">Ma réponse</span>
          <span class="prob-saisie">
            <input class="prob-input" id="probInput${i}" data-i="${i}" data-answer="${et.answer}" inputmode="numeric" autocomplete="off" />
            <span class="prob-mark" data-for="${i}"></span>
          </span>
        </span>
      </div>`,
		),
	);
	return html`<p class="prob-enonce" data-tts-pos="start"${ttsAttr(q.parle)}>${q.enonce}</p>
          ${figureBlock(q.figure)}
          <div class="prob-etapes${multi ? ' prob-etapes-multi' : ''}">${etapesHTML}</div>`;
}

/* Live region (sr-only) à insérer dans le board par l'APPELANT (runner leçon ET
   révision) : `corrigerEtapesProbleme` y annonce le verdict non-visuel (#466). Hors
   du board PUR (renderProblemeBoardHTML), qui reste réutilisé tel quel par la galerie. */
export const PROB_STATUS_HTML = html`<p
	class="sr-only"
	id="probStatus"
	role="status"
	aria-live="polite"
	aria-atomic="true"
></p>`;

/* Corrige les sous-questions d'un problème DANS le DOM (partagé runner ↔ révision,
   #466) : marque chaque `.prob-input` (couleur + classe) et sa `.prob-mark` (glyphe
   ✓/✗ + solution révélée + `aria-label` explicite, car le glyphe n'est pas fiablement
   vocalisé), annonce un résumé dans la live region `#probStatus` si l'appelant en a
   posé une, et renvoie si TOUTES les étapes sont justes. Ne VERROUILLE pas les cases :
   c'est le figeage commun de l'appelant (#543, ui/figeage.ts), en lecture seule et non
   `disabled`, pour que la réponse tapée reste à plein contraste. `onErreur` (optionnel) est
   appelé par sous-question ratée — seul le runner de leçon journalise (#391) ; la
   révision l'omet, comme les autres items de sa session. Virgule française tolérée
   (réponses décimales CM1, #255) LUE dans core/probleme-etapes.ts, partagée avec la
   révélation d'un problème passé (#467) ; le `data-answer` reste numérique. */
export function corrigerEtapesProbleme(
	root: ParentNode,
	etapes: ProblemeEtape[],
	onErreur?: (etape: ProblemeEtape, saisie: string) => void,
): boolean {
	const inputs = [...root.querySelectorAll<HTMLInputElement>('.prob-input')];
	let nbBon = 0;
	inputs.forEach((inp) => {
		const i = Number(inp.dataset.i);
		const attendu = etapes[i].answer;
		const saisie = inp.value.trim();
		const correct = etapeJuste(saisie, attendu);
		inp.classList.add(correct ? 'correct' : 'wrong');
		const attenduTexte = attenduEtapeTexte(attendu, etapes[i].unite);
		const mark = root.querySelector(`.prob-mark[data-for="${i}"]`) as HTMLElement;
		mark.className = 'prob-mark ' + (correct ? 'correct' : 'wrong');
		mark.innerHTML = (
			correct ? html`✓` : html`✗ <span class="sol">→ ${attenduTexte}</span>`
		).balisage;
		mark.setAttribute(
			'aria-label',
			correct ? 'correct' : `incorrect, la bonne réponse était ${attenduTexte}`,
		);
		if (correct) nbBon++;
		else onErreur?.(etapes[i], saisie);
	});
	const status = root.querySelector('#probStatus');
	if (status) {
		status.textContent =
			nbBon === inputs.length
				? 'Bravo, toutes les réponses sont justes.'
				: `${nbBon} bonne${nbBon > 1 ? 's' : ''} réponse${nbBon > 1 ? 's' : ''} sur ${inputs.length}.`;
	}
	return nbBon === inputs.length;
}

/* Révélation NEUTRE des sous-questions d'un problème PASSÉ (#467) — partagée runner ↔
   révision, comme la correction ci-dessus. La solution de chaque case s'affiche juste à
   côté (le verrouillage des cases revient, là aussi, au figeage commun de l'appelant),
   SANS la marque ✗ rouge de `corrigerEtapesProbleme` : celle-ci
   traiterait en fautes des cases jamais remplies, et l'enfant n'a pas échoué — il a demandé
   à voir. Décimales à la française, comme la correction (#255).

   `onEntree` (optionnel) reçoit ce qu'il y a À JOURNALISER, sous-question par sous-question
   (`entreesEtapesPassees`) : une case vide compte comme « n'a pas essayé », une case remplie
   et fausse comme une vraie erreur avec sa réponse, une case remplie et JUSTE ne produit
   rien. Le journal est ce que le parent lit : marquer « n'a pas essayé » une case qu'il
   avait remplie — ou fabriquer une erreur là où l'enfant avait bon — le tromperait sur ce
   qui bloque vraiment. Le calcul et l'affichage partagent la MÊME lecture des cases, donc
   ne peuvent pas se contredire. */
export function revelerEtapesProbleme(
	root: ParentNode,
	etapes: ProblemeEtape[],
	onEntree?: (e: EntreeEtapePassee) => void,
): void {
	const saisies: string[] = etapes.map(() => '');
	root.querySelectorAll<HTMLInputElement>('.prob-input').forEach((inp) => {
		const i = Number(inp.dataset.i);
		saisies[i] = inp.value;
		const attendu = attenduEtapeTexte(etapes[i].answer, etapes[i].unite);
		const mark = root.querySelector(`.prob-mark[data-for="${i}"]`);
		if (!mark) return;
		mark.className = 'prob-mark reveal';
		mark.innerHTML = html`<span class="sol">→ ${attendu}</span>`.balisage;
		// Le glyphe « → » n'est pas fiablement vocalisé : on nomme la révélation.
		mark.setAttribute('aria-label', `la réponse était ${attendu}`);
	});
	if (onEntree) for (const e of entreesEtapesPassees(etapes, saisies)) onEntree(e);
}

let lesson: LessonDef;
let probMode: ExerciseMode | undefined; // mode retenu (#95) — passé à la génération et conservé au « Recommencer »
let lex: ProbLexique = LEX_DEFAUT;
let questions: ProbQuestion[] = [];
let idx = 0;
let score = 0;
let answered = false;
// Séance partagée (#734) : la séance de l'écran partagé et le bloc de décision du problème
// affiché. `null` en jeu libre.
let partage: SeanceRunner | null = null;
let decision: DecisionPartage | null = null;

function sheets(): HTMLElement {
	return partage?.scene ?? document.getElementById('sheets')!;
}

/* Un exercice « problème » devient une question du runner. Partagé par le tirage du jeu
   libre et par les exercices figés d'un envoi : les deux jouent le même problème. */
function questionDepuisExercice(ex: Extract<Exercise, { type: 'probleme' }>): ProbQuestion {
	return {
		enonce: ex.enonce,
		etapes: ex.etapes,
		parle: ex.parle,
		figure: ex.figure,
		explication: ex.explication,
		...(ex.familleEtayage !== undefined ? { familleEtayage: ex.familleEtayage } : {}),
	};
}

/** Génère jusqu'à n problèmes distincts (dédup par énoncé), comme genQcmQuestions.
    `m` (#95) : mode retenu, transmis à la génération (un type mono-mode l'ignore).
    Série tirée D'UN COUP quand la fabrique le propose (`generateSession`, #760), comme
    `genItems` et `genQcmQuestions` : elle seule tient une propriété GLOBALE de la série
    (dénombrement : trois problèmes sur huit où multiplier est faux). Son ordre est gardé.
    Exportée pour être éprouvée sans DOM : le niveau vient du profil actif. */
export function genQuestionsProbleme(l: LessonDef, n: number, m?: ExerciseMode): ProbQuestion[] {
	const out: ProbQuestion[] = [];
	const seen = new Set<string>();
	const garder = (ex: Exercise): boolean => {
		if (ex.type !== 'probleme') return false;
		const key = commKey(ex.enonce);
		if (seen.has(key)) return false;
		seen.add(key);
		out.push(questionDepuisExercice(ex));
		return true;
	};
	const opts = { mode: m, level: niveauLecon(l) };
	const session = l.exerciseType.generateSession?.(n, opts);
	if (session) {
		for (const ex of session) garder(ex);
		return out;
	}
	let misses = 0;
	while (out.length < n && misses < 80) {
		const ex = l.exerciseType.generate(opts);
		if (ex.type !== 'probleme') break; // ce runner n'a de sens que pour un problème
		if (garder(ex)) misses = 0;
		else misses++;
	}
	return out;
}

/* Nom du runner dans le registre de reprise (#498) — stable, il vit dans les instantanés. */
const RUNNER = 'probleme';

/* Démarre l'écran sur un jeu de problèmes donné, à l'index et au score voulus. Chemin
   COMMUN au lancement neuf (0/0) et à la reprise, pour que les deux ne divergent pas. */
function demarrer(
	l: LessonDef,
	m: ExerciseMode | undefined,
	qs: ProbQuestion[],
	depart = 0,
	pts = 0,
	seancePartagee: SeanceRunner | null = null,
): void {
	partage = seancePartagee;
	lesson = l;
	probMode = m;
	lex = l.exerciseType.probLexique ?? LEX_DEFAUT;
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

/** Séance partagée (#734) : les exercices figés de l'envoi, joués sans verdict. Le mode
    peut manquer : un problème se joue toujours dans ce runner. */
export function jouerPartageProbleme(s: SeanceRunner): void {
	const qs = s.exercices.flatMap((ex) =>
		ex.type === 'probleme' ? [questionDepuisExercice(ex)] : [],
	);
	demarrer(s.lesson, s.mode, qs, 0, 0, s);
}

export function runLeconProbleme(lessonId: string, m?: ExerciseMode): void {
	const l = getLessonById(lessonId);
	if (!l) {
		goHome();
		return;
	}
	const qs = genQuestionsProbleme(l, NB_QUESTIONS, m);
	if (!qs.length) {
		goHome();
		return;
	}
	demarrer(l, m, qs);
}

/* Reprise (#498) : on rejoue les problèmes DÉJÀ TIRÉS à l'index sauvegardé, jamais un
   nouveau tirage — l'enfant retrouve sa leçon, pas une autre. */
enregistrerRunner(RUNNER, (snap) => {
	const l = getLessonById(snap.relaunch.lessonId);
	const qs = snap.questions as ProbQuestion[];
	if (!l || !qs.length) {
		goHome();
		return;
	}
	demarrer(l, (snap.exerciseMode as ExerciseMode) ?? undefined, qs, snap.idx, snap.score);
});

function renderQuestion(): void {
	answered = false;
	decision = null;
	const s = partage;
	const q = questions[idx];
	sheets().innerHTML = html`
    <div class="sprint sprint-lecon">
      ${leconProgressHTML(idx, questions.length, lex.nom)}
      <div class="sprint-stage prob-stage">
        <div class="prob-col">
          ${leconTitreHTML(lesson, s?.niveau)}
          ${renderProblemeBoardHTML(q, lex)}
          ${brouillonHTML()}
          <!-- « Vérifier » ACTIF dès l'affichage (la validation refuse un champ vide au
               lieu de se désactiver) + « Je ne sais pas, montre-moi » en dessous (#467). -->
          ${s ? decisionPartageHTML('probVerif') : decisionHTML('probVerif', { actif: true })}
          ${PROB_STATUS_HTML}
          <div class="sprint-correction" id="probFeedback" hidden></div>
          <div class="sprint-actions" id="probActions" hidden></div>
        </div>
      </div>
    </div>`.balisage;
	remonterEtayage(q.familleEtayage); // méthode du problème AFFICHÉ (#760)
	bindConsigneTts(sheets()); // bouton « Écouter » en tête de l'énoncé (#42)
	bindBrouillon(sheets()); // ardoise de dessin repliable (#199)
	if (s) {
		// Écrire ou effacer dans une case décoche « Je ne sais pas » et recalcule « Valider ».
		// Pas de focus sur la première case : l'écran partagé le pose sur la question, pour que
		// le clavier virtuel ne s'ouvre pas avant la lecture de l'énoncé.
		decision = brancherDecisionPartage(sheets(), {
			validerId: 'probVerif',
			repondu: () => saisiesEtapes().every((v) => v !== ''),
			onValider: () => validerPartage(s),
		});
		sheets()
			.querySelectorAll<HTMLInputElement>('.prob-input')
			.forEach((inp) => inp.addEventListener('input', () => decision?.widgetTouche()));
		return;
	}
	sheets()
		.querySelector('#probVerif')!
		.addEventListener('click', () => verifier());
	wirePasser(sheets(), passer); // « Je ne sais pas, montre-moi » (#467)
	const first = sheets().querySelector<HTMLInputElement>('.prob-input');
	if (first) first.focus();
}

/* Saisies des cases, rangées comme les étapes et sans les espaces de bord : ce que lit la
   correction (`corrigerEtapesProbleme`), au même `data-i`. */
function saisiesEtapes(): string[] {
	const saisies = questions[idx].etapes.map(() => '');
	sheets()
		.querySelectorAll<HTMLInputElement>('.prob-input')
		.forEach((inp) => {
			saisies[Number(inp.dataset.i)] = inp.value.trim();
		});
	return saisies;
}

/* Entrée du journal d'une sous-question ratée (#391), une par étape fausse. L'attendu est ce
   que LIT le parent, dans la graphie de l'énoncé (#542) : `String(4.5)` lui écrivait « 4.5 »,
   avec un point, une notation que son enfant n'a jamais vue en classe. Partagée par le jeu
   libre et la séance partagée, qui journalisent les mêmes erreurs. L'énoncé précède la
   sous-question (#258) : sans les données, l'adulte ne peut pas relire l'erreur. */
function erreurEtape(enonce: string, etape: ProblemeEtape, saisie: string): ErreurRunner {
	return {
		text: enonceEtapeLisible(enonce, etape.question),
		donnee: saisie,
		attendue: attenduEtapeTexte(etape.answer, etape.unite),
		lessonId: lesson.id,
	};
}

function verifier(): void {
	if (answered) return;
	const q = questions[idx];
	const inputs = [...sheets().querySelectorAll<HTMLInputElement>('.prob-input')];
	// On exige une réponse à chaque étape avant de corriger (focus sur le 1er vide).
	const vide = inputs.find((inp) => inp.value.trim() === '');
	if (vide) {
		vide.focus();
		return;
	}
	answered = true;
	// Correction partagée avec la révision (#466) : marque chaque étape (✓/✗ + solution
	// + aria-label) et annonce le résumé dans #probStatus. Le runner journalise en plus
	// chaque sous-question ratée (#391) via le callback — une seule capture par essai
	// (garde `answered`).
	const toutJuste = corrigerEtapesProbleme(sheets(), q.etapes, (etape, saisie) =>
		capterErreur({ ...erreurEtape(q.enonce, etape, saisie), mode: 'lecon' }),
	);
	if (toutJuste) score++;
	// Une fois la réponse validée, le bloc de décision s'efface : seul « Continuer ▶ »
	// (#probActions) reste, pour ne pas afficher deux boutons à la fois (#153) — et pour ne
	// pas laisser un « Je ne sais pas, montre-moi » cliquable sur une question corrigée. Les
	// cases sont figées par le MÊME geste qu'après « Je ne sais pas » (#543) ; le brouillon,
	// lui, en est épargné (ardoise peut-être ouverte, à relire et à refermer).
	figerQuestion(sheets());
	const expl = explicationHTML(q);
	wireNext(
		sheets().querySelector('#probActions') as HTMLElement,
		sheets().querySelector('#probFeedback') as HTMLElement,
		{
			feedbackHTML: html`${
				toutJuste
					? html`<span class="lqcm-ok">Bravo ! 🎉</span>`
					: html`<span class="lqcm-ko">Regarde la bonne réponse, puis continue.</span>`
			}${expl}`,
			// Le widget a déjà annoncé dans `#probStatus`, sous-question par sous-question :
			// résumé vide = « ne redis rien ». Cf. `WireNextOpts.resume` (#505).
			resume: '',
			isLast: idx >= questions.length - 1,
			// Étayage (#490) : proposé sur un problème raté, et déroulé sur CELUI-LÀ — un
			// problème ne se ramène pas à un exemple canonique, c'est son énoncé qui fait la
			// difficulté. Le déroulé se tait de lui-même si aucune sous-question ne porte son
			// calcul (durées, division avec reste).
			...(toutJuste
				? {}
				: {
						etayage: {
							lesson,
							niveau: niveauLecon(lesson),
							...(q.familleEtayage !== undefined ? { famille: q.familleEtayage } : {}),
							exemple: {
								moteur: 'probleme' as const,
								spec: { enonce: q.enonce, etapes: q.etapes },
							},
						},
					}),
			onNext: () => {
				idx++;
				if (idx >= questions.length) finish();
				else renderQuestion();
			},
		},
	);
}

/* Explication de stratégie (#252, ex. le « pont » d'une durée avec retenue) : affichée après
   la réponse quand la leçon la fournit — qu'on ait répondu, raté, ou demandé à voir (#467 :
   c'est justement là qu'elle sert le plus). Contenu de confiance, échappé par sûreté. */
function explicationHTML(q: ProbQuestion): SafeHtml {
	return q.explication ? html`<p class="lqcm-expl">${q.explication}</p>` : VIDE;
}

/* « Je ne sais pas, montre-moi » (#467) : les réponses sont révélées EN PLACE, à côté de
   chaque case, sans passer par `corrigerEtapesProbleme` — qui marquerait ✗ en rouge des cases
   jamais remplies. Le problème compte au dénominateur (score inchangé ⇒ 0 XP) et n'est pas
   rejoué. Le journal, lui, est tenu sous-question par sous-question (cf.
   `revelerEtapesProbleme`) : c'est le seul format où l'enfant peut avoir rempli une partie
   des cases — et en avoir réussi une — avant de rester coincé sur la suite. */
function passer(): void {
	if (answered) return;
	answered = true;
	const q = questions[idx];
	revelerEtapesProbleme(sheets(), q.etapes, (e) =>
		capterErreur({
			text: enonceEtapeLisible(q.enonce, e.etape.question),
			donnee: e.donnee,
			attendue: attenduEtapeTexte(e.etape.answer, e.etape.unite),
			lessonId: lesson.id,
			mode: 'lecon',
			sansTentative: e.sansTentative,
		}),
	);
	// L'index avance AVANT tout affichage : la photo de reprise (#498) est prise quand
	// l'enfant quitte l'écran, et un problème déjà révélé ne doit jamais lui être reposé.
	idx++;
	revelerSolution({
		root: sheets(),
		feedback: sheets().querySelector('#probFeedback') as HTMLElement,
		actions: sheets().querySelector('#probActions') as HTMLElement,
		// Aucune réponse à répéter dans le verdict : elles sont déjà à côté des cases.
		repHTML: REVELATION_EN_PLACE,
		extraHTML: explicationHTML(q),
		annonce: REVELATION_EN_PLACE.balisage,
		isLast: idx >= questions.length,
		onNext: () => {
			if (idx >= questions.length) finish();
			else renderQuestion();
		},
	});
}

/* Séance partagée : note le problème (même correction qu'en jeu libre, critère 11 : chaque
   étape par `etapeJuste`, le problème juste si TOUTES le sont, comme le score), puis passe au
   suivant sans rien marquer. Une entrée de journal par étape ratée, comme en jeu libre.
   « Je ne sais pas » : une entrée « n'a pas essayé » par étape, ce que le jeu libre écrit
   pour un problème passé sans rien remplir (`entreesEtapesPassees`). */
function validerPartage(s: SeanceRunner): void {
	const q = questions[idx];
	const attendue = etapesLisibles(q.etapes.map((et) => attenduEtapeTexte(et.answer, et.unite)));
	const saisies = saisiesEtapes();
	let reponse: ReponseRunner;
	if (decision?.jnsp() || saisies.some((v) => v === '')) {
		reponse = {
			statut: 'jnsp',
			saisie: '',
			attendue,
			erreurs: q.etapes.map((et) =>
				erreurPassee({
					text: enonceEtapeLisible(q.enonce, et.question),
					attendue: attenduEtapeTexte(et.answer, et.unite),
					lessonId: lesson.id,
				}),
			),
		};
	} else {
		const ratees = q.etapes.flatMap((et, i) =>
			etapeJuste(saisies[i], et.answer) ? [] : [erreurEtape(q.enonce, et, saisies[i])],
		);
		reponse = {
			statut: ratees.length === 0 ? 'juste' : 'faux',
			saisie: etapesLisibles(saisies),
			attendue,
			erreurs: ratees,
		};
	}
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
		onAgain: () => runLeconProbleme(lesson.id, probMode),
		lexique: lex,
	});
}
