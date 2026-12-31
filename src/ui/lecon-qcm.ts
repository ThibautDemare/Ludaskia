/* ============================================================
   Runner QCM d'une leçon (#69) — « une question à la fois ».
   Mode reconnaissance : l'enfant choisit la bonne forme parmi 4 avec
   FEEDBACK IMMÉDIAT (la valeur du QCM, cf. avis pédagogue), sans chrono
   ni pression de temps. À la fin, l'essai est enregistré via
   recordLessonRun → mêmes XP / étoiles / objectifs que la fiche en
   saisie (parité des modes). Pas de reprise auto (ce n'est pas une
   grille, comme le sprint / la révision).
   Réutilise les composants visuels du sprint (.sprint-*).

   Séance partagée (#734, `runner-partage.ts`) : les questions FIGÉES d'un envoi, sans
   verdict avant la fin. Toucher un choix le SÉLECTIONNE au lieu de valider : sans verdict
   derrière, un appui voisin enverrait la mauvaise réponse sans que l'enfant le voie (avis
   designer). « Valider » note, puis passe à la question suivante.
   ============================================================ */
import { getLessonById } from '../core/catalog';
import type { LessonDef } from '../core/catalog';
import { niveauLecon } from '../core/niveau-actif';
import type { ChoiceView, Exercise, ExerciseMode, QcmVariante } from '../core/exercise';
import type { Item } from '../core/items';
import {
	checkItemAnswer,
	choiceButtonHTML,
	enonceEcranHTML,
	figureBlock,
	trouAnnonceHTML,
} from '../core/items';
import { cloreParPoint, commKey, pointFinal } from '../core/utils';
import { mathInline } from '../core/fraction-text';
import { ttsAttr } from '../core/tts-text';
import { bindConsigneTts, bindEcouteMot, bindItemTts } from './consigne-tts';
import { consigneRenforceeHTML } from './consigne-renforcee';
import type { ItemTtsCible } from './consigne-tts';
import { PONCT_MOTS, ponctView } from './ponctuation-view';
import { goHome } from './navigation';
import {
	leconProgressHTML,
	finishLeconRun,
	renderLeconResult,
	wireNext,
	VERDICT_OK,
	verdictKo,
	demarrerRunner,
	remonterEtayage,
	leconTitreHTML,
} from './lecon-runner-shared';
import { enregistrerRunner } from './runner-reprise';
import { capterErreur, libelleChoix } from './erreur-capture';
import { figerQuestion } from './lecon-passer';
import { html, joindre, VIDE } from '../core/html';
import { icon } from './icon';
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

// Cible de questions ; une leçon offrant moins de variantes en aura moins, sans
// doublon (une conjugaison = 6 personnes), comme la fiche en saisie.
const NB_QUESTIONS = 8;

interface QcmQuestion {
	item: Item; // { text, answer, kind:'text', _lesson }
	choices: string[]; // valeurs comparées (clé de correction)
	choicesView?: ChoiceView[]; // affichage riche optionnel, aligné sur choices (#200)
	empilees?: boolean; // options en colonne (#205, quasi-homophones)
	explication?: string; // justification affichée après la réponse (#110)
	consigne?: string; // consigne renforcée affichée en gras (#203)
	picto?: string; // symbole décoratif doublant la consigne (#203, « ↔ » / « = »)
	ttsItems?: boolean; // haut-parleur sur le mot-cible + chaque option (#203)
	variante?: QcmVariante; // présentation boutons-symboles + cadre pointillé (#204)
	ecoute?: string; // mot complet lu par le haut-parleur de l'énoncé (#799)
}

let lesson: LessonDef;
let mode: ExerciseMode;
let questions: QcmQuestion[] = [];
let idx = 0;
let score = 0;
let answered = false; // garde anti double-clic sur une même question
// Séance partagée (#734) : la séance de l'écran partagé, le choix sélectionné et le bloc
// de décision de la question affichée. `null` en jeu libre.
let partage: SeanceRunner | null = null;
let choisi: number | null = null;
let decision: DecisionPartage | null = null;

function sheets(): HTMLElement {
	return partage?.scene ?? document.getElementById('sheets')!;
}

/* Un exercice QCM devient une question du runner. Partagé par le tirage du jeu libre et
   par les exercices figés d'un envoi : les deux jouent la même question. */
function questionDepuisExercice(l: LessonDef, ex: Extract<Exercise, { type: 'qcm' }>): QcmQuestion {
	return {
		item: {
			text: ex.question,
			answer: ex.answer,
			kind: 'text',
			figure: ex.figure,
			parle: ex.parle,
			_lesson: l.id,
		},
		choices: ex.choices,
		choicesView: ex.choicesView,
		empilees: ex.choicesEmpilees,
		explication: ex.explication,
		consigne: ex.consigne,
		picto: ex.picto,
		ttsItems: ex.ttsItems,
		variante: ex.variante,
		ecoute: ex.ecoute,
	};
}

/* Génère jusqu'à n questions QCM distinctes, comme genItems pour la fiche : on
   s'arrête après une longue série de tirages sans nouveauté. La clé de dédup inclut
   la RÉPONSE et la FIGURE, pas seulement l'énoncé : pour les leçons à énoncé
   constant mais visuel variable (« Quel est ce solide ? », figures planes…), dédupe
   par texte seul ne laisserait qu'UNE question.
   Série tirée D'UN COUP quand la fabrique le propose (`generateSession`), comme
   `genItems` : elle seule tient une propriété GLOBALE de la série (#794, au plus 40 %
   de mots des listes dans les irréguliers d'accords). Son ordre est gardé. */
function genQcmQuestions(l: LessonDef, m: ExerciseMode, n: number): QcmQuestion[] {
	const out: QcmQuestion[] = [];
	const seen = new Set<string>();
	const garder = (ex: Exercise): boolean => {
		if (ex.type !== 'qcm') return false;
		const key = `${commKey(ex.question)}¦${ex.answer}¦${ex.figure?.balisage ?? ''}`;
		if (seen.has(key)) return false;
		seen.add(key);
		out.push(questionDepuisExercice(l, ex));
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
		if (ex.type !== 'qcm') break; // sécurité : ce runner n'a de sens que pour un QCM
		if (garder(ex)) misses = 0;
		else misses++;
	}
	return out;
}

/* Nom du runner dans le registre de reprise (#498) — stable, il vit dans les instantanés. */
const RUNNER = 'qcm';

/* Démarre l'écran sur un jeu de questions donné, à l'index et au score voulus. Chemin
   COMMUN au lancement neuf (0/0) et à la reprise, pour que les deux ne divergent pas. */
function demarrer(
	l: LessonDef,
	m: ExerciseMode,
	qs: QcmQuestion[],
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

/** Séance partagée (#734) : les exercices figés de l'envoi, joués sans verdict. */
export function jouerPartageQcm(s: SeanceRunner): void {
	const qs = s.exercices.flatMap((ex) =>
		ex.type === 'qcm' ? [questionDepuisExercice(s.lesson, ex)] : [],
	);
	// Un QCM n'a de runner que dans un mode retenu (`JEU_PAR_TYPE`) : il est donc défini.
	demarrer(s.lesson, s.mode!, qs, 0, 0, s);
}

export function runLeconQcm(lessonId: string, m: ExerciseMode): void {
	const l = getLessonById(lessonId);
	if (!l) {
		goHome();
		return;
	}
	const qs = genQcmQuestions(l, m, NB_QUESTIONS);
	if (!qs.length) {
		goHome();
		return;
	}
	demarrer(l, m, qs);
}

/* Reprise (#498) : on rejoue les questions DÉJÀ TIRÉES à l'index sauvegardé, jamais un
   nouveau tirage — l'enfant retrouve sa leçon, pas une autre. */
enregistrerRunner(RUNNER, (snap) => {
	const l = getLessonById(snap.relaunch.lessonId);
	const qs = snap.questions as QcmQuestion[];
	if (!l || !qs.length) {
		goHome();
		return;
	}
	demarrer(l, snap.exerciseMode as ExerciseMode, qs, snap.idx, snap.score);
});

/* Le markup rend une région live vide, `#lqcmStatus` (#505). Ce runner — l'un des plus
   fréquentés de l'application — n'en avait AUCUNE : sa correction était entièrement muette
   pour un lecteur d'écran, le focus sautant du choix tapé à « Continuer ▶ ». Elle est
   rendue VIDE ici, dans le markup initial de l'écran, et non créée au moment d'annoncer :
   une région insérée puis remplie dans la même tâche n'est pas annoncée de façon fiable.
   C'est `wireNext` qui la peuple, via le résumé que ce runner lui passe. */
function renderQuestion(): void {
	answered = false;
	choisi = null;
	decision = null;
	const q = questions[idx];
	const ponct = q.variante === 'ponctuation';
	// `enonceEcranHTML` (via `enonceTexte`) : échappe + GRAS « **…** » (mot-cible #203) +
	// fractions empilées (#200) ; un énoncé à gras est tenu d'un seul bloc dans le flex de
	// `.sprint-q` (#757).
	// Ponctuation (#204) : le trou final est un cadre vide pointillé (PAS un « ? », qui se
	// confondrait avec la réponse) ; sinon le repère « ? » standard du QCM.
	// Le repère visuel est caché au lecteur d'écran, qui entend « (trou) » à la place (#799) :
	// « ? » se lisait « point d'interrogation », et le cadre de ponctuation ne se lisait pas.
	const trou = trouAnnonceHTML(
		ponct
			? html`<span class="lqcm-ponct-trou" id="lqcmTrou" aria-hidden="true"></span>`
			: html`<span class="sprint-blank" aria-hidden="true">?</span>`,
	);
	const question = enonceEcranHTML(q.item.text, trou);
	const ttsText = q.item.parle ?? q.item.text;
	// Consigne renforcée optionnelle (#203) : ligne en gras précédée d'un picto
	// décoratif (« ↔ » / « = », aria-hidden — le sens est porté par le texte). Elle
	// porte la lecture vocale globale (consigne + phrase) ; l'énoncé n'a alors pas
	// son propre bouton « Écouter ». Markup partagé avec la révision (#265).
	const consigneHTML = consigneRenforceeHTML(q.consigne, q.picto, ttsText);
	sheets().innerHTML = html`
    <div class="sprint sprint-lecon">
      ${leconProgressHTML(idx, questions.length)}
      <div class="sprint-stage">
        ${leconTitreHTML(lesson, partage?.niveau)}
        ${figureBlock(q.item.figure)}
        ${consigneHTML}
        <div class="sprint-q sprint-q-qcm"${q.consigne ? '' : ttsAttr(ttsText)}>${question}</div>
        <div class="sprint-choices${q.empilees ? ' sprint-choices--pile' : ''}${q.ttsItems ? ' lqcm-choices-tts' : ''}${ponct ? ' lqcm-choices-sym' : ''}" id="lqcmChoices">
          ${joindre(
						q.choices.map((c, i) => {
							const btn = choiceButtonHTML(c, i, ponct ? ponctView(c) : q.choicesView?.[i]);
							// Les options portant un haut-parleur (#203) sont enveloppées pour
							// accueillir le bouton sans l'imbriquer dans le bouton-choix.
							return q.ttsItems ? html`<span class="lqcm-choice-wrap">${btn}</span>` : btn;
						}),
					)}
        </div>
        ${partage ? decisionPartageHTML('lqcmValider') : VIDE}
        <div class="sprint-correction" id="lqcmFeedback" hidden></div>
        <p class="sr-only" id="lqcmStatus" role="status" aria-live="polite" aria-atomic="true"></p>
        <div class="sprint-actions" id="lqcmActions" hidden></div>
      </div>
    </div>`.balisage;
	remonterEtayage(); // bouton d'étayage dans l'écran neuf (#760)
	const s = partage;
	sheets()
		.querySelectorAll<HTMLButtonElement>('#lqcmChoices .sprint-choice')
		.forEach((btn) => {
			const i = Number(btn.dataset.i);
			if (!s) {
				btn.addEventListener('click', () => answer(i));
				return;
			}
			btn.setAttribute('aria-pressed', 'false');
			btn.addEventListener('click', () => selectionner(i));
		});
	if (s)
		decision = brancherDecisionPartage(sheets(), {
			validerId: 'lqcmValider',
			repondu: () => choisi !== null,
			onValider: () => validerPartage(s),
		});
	bindConsigneTts(sheets()); // bouton « Écouter » sur la consigne/énoncé (#42)
	// TTS individuel (#203) : haut-parleur sur le mot-cible (en gras) et chaque option.
	if (q.ttsItems) {
		const cibles: ItemTtsCible[] = [];
		const cible = sheets().querySelector('.sprint-q-qcm strong');
		if (cible?.textContent) cibles.push({ anchor: cible, texte: cible.textContent });
		sheets()
			.querySelectorAll<HTMLElement>('#lqcmChoices .lqcm-choice-wrap')
			.forEach((wrap, i) => cibles.push({ anchor: wrap, texte: q.choices[i], dans: true }));
		bindItemTts(cibles);
	}
	// Mot à trou (#799) : un haut-parleur sur l'énoncé, qui lit le mot COMPLET. Jamais sur
	// les options : « gu », « ge » lus seuls ne veulent rien dire, et souffleraient la
	// réponse. La consigne, elle, garde son bouton « Écouter » (seule lue d'office).
	bindEcouteMot(sheets().querySelector('.sprint-q-qcm'), q.ecoute);
}

function answer(choiceIdx: number): void {
	if (answered) return; // on ne répond qu'une fois
	answered = true;
	const q = questions[idx];
	const chosen = q.choices[choiceIdx];
	const correct = checkItemAnswer(q.item, chosen);
	if (correct) score++;
	else {
		// Journal des erreurs (#391) : on stocke les LIBELLÉS lisibles des choix (vue riche
		// #200 : fraction empilée, symbole…), jamais la valeur interne — sinon la ligne serait
		// inintelligible pour le parent (avis designer). libelleChoix gère le fallback.
		capterErreur({ ...erreurQcm(q, chosen), mode: 'lecon' });
	}
	// Marquage : la bonne réponse en vert ; le mauvais choix tapé en rouge.
	sheets()
		.querySelectorAll<HTMLButtonElement>('#lqcmChoices .sprint-choice')
		.forEach((b, i) => {
			if (q.choices[i] === q.item.answer) b.classList.add('correct');
			else if (i === choiceIdx) b.classList.add('wrong');
		});
	// Question tranchée : les choix sont figés par le geste COMMUN aux dix runners de leçon
	// (#543), et non par une boucle propre — il n'existe plus qu'une façon de figer un QCM.
	figerQuestion(sheets());
	const fb = sheets().querySelector('#lqcmFeedback') as HTMLElement;
	// Ponctuation (#204) : on NOMME le signe (« point d'exclamation (!) ») plutôt que
	// d'afficher un glyphe nu, peu lisible isolé dans la phrase de feedback.
	const ans = String(q.item.answer);
	const ansTexte = q.variante === 'ponctuation' ? `${PONCT_MOTS[ans] ?? ans} (${ans})` : ans;
	const ansHTML = q.variante === 'ponctuation' ? html`${ansTexte}` : mathInline(ans);
	// Une réponse qui est déjà une phrase finie (« On obtient 6. », #760) ne reçoit pas de
	// second point.
	let feedbackHTML = correct
		? html`<span class="lqcm-ok">Bravo ! 🎉</span>`
		: html`<span class="lqcm-ko">La bonne réponse était <strong>${ansHTML}</strong>${pointFinal(ansTexte)}</span>`;
	// Justification pédagogique (ex. critère de substitution des homophones, #110).
	// `mathInline` empile aussi les fractions citées dans l'explication (cohérence d'écriture).
	if (q.explication)
		feedbackHTML = html`${feedbackHTML}<p class="lqcm-expl">${mathInline(q.explication)}</p>`;
	// Ponctuation (#204) : on réinjecte le BON signe dans le trou de la phrase → l'enfant
	// voit sa phrase complétée correctement. Le signe étant toujours la bonne réponse, on
	// le montre « juste » (vert) même après une erreur (le rouge reste sur le bouton tapé).
	if (q.variante === 'ponctuation') {
		const trou = sheets().querySelector('#lqcmTrou');
		if (trou) {
			trou.textContent = ans;
			trou.classList.add('rempli', 'rempli-ok');
			trou.removeAttribute('aria-hidden');
			// Le trou n'en est plus un : son marqueur lu part, le signe se lit à sa place.
			sheets().querySelector('.sprint-q-qcm .trou-lu')?.remove();
		}
	}
	wireNext(sheets().querySelector('#lqcmActions') as HTMLElement, fb, {
		feedbackHTML,
		// Résumé TEXTE, pas le HTML affiché (#505) : celui-ci contient l'explication
		// pédagogique, parfois plusieurs phrases.
		// La réponse passe par un LIBELLÉ lisible, jamais par la valeur brute. Deux pièges,
		// tous deux réels dans le catalogue : un signe de ponctuation nu ne se prononce pas
		// (d'où `PONCT_MOTS`, comme à l'écran), et une fraction écrite « 3/4 » se lit
		// « trois slash quatre » — c'est précisément ce que l'aria-label de
		// `fractionInlineHTML` a été construit pour éviter côté visuel. `libelleChoix` rend
		// « trois quarts » via `choicesView`, avec repli sur la valeur brute quand la leçon
		// n'en fournit pas : aucun QCM ordinaire n'est affecté.
		resume: correct
			? VERDICT_OK
			: verdictKo(
					`La bonne réponse était ${cloreParPoint(
						q.variante === 'ponctuation'
							? (PONCT_MOTS[ans] ?? ans)
							: libelleChoix(q.choices, q.choicesView, ans),
					)}`,
				),
		statut: '#lqcmStatus',
		isLast: idx >= questions.length - 1,
		onNext: () => {
			idx++;
			if (idx >= questions.length) finish();
			else renderQuestion();
		},
	});
}

/* Entrée du journal d'un choix faux (#391). Les LIBELLÉS lisibles des choix (vue riche
   #200 : fraction empilée, symbole…), jamais la valeur interne, sinon la ligne serait
   inintelligible pour le parent (avis designer). `libelleChoix` gère le repli. Partagée
   par le jeu libre et la séance partagée, qui journalisent la même erreur. */
function erreurQcm(q: QcmQuestion, chosen: string): ErreurRunner {
	return {
		text: q.item.text,
		figure: q.item.figure,
		donnee: libelleChoix(q.choices, q.choicesView, chosen),
		attendue: libelleChoix(q.choices, q.choicesView, String(q.item.answer)),
		lessonId: lesson.id,
	};
}

/* Séance partagée : sélectionne un choix, sans valider ni marquer. Un nouveau choix
   déplace la sélection ; choisir décoche « Je ne sais pas ». */
function selectionner(i: number): void {
	choisi = i;
	sheets()
		.querySelectorAll<HTMLButtonElement>('#lqcmChoices .sprint-choice')
		.forEach((b) => {
			const oui = Number(b.dataset.i) === i;
			b.setAttribute('aria-pressed', String(oui));
			// Coche décorative : la sélection ne repose pas sur la seule teinte (relecture a11y).
			// L'état, lui, est dit par `aria-pressed`.
			b.querySelector('.partage-coche')?.remove();
			if (oui) b.insertAdjacentHTML('beforeend', COCHE.balisage);
		});
	decision?.widgetTouche();
}

const COCHE = html`<span class="partage-coche" aria-hidden="true">${icon('check')}</span>`;

/* Séance partagée : note la question (même correction qu'en jeu libre, critère 11), puis
   passe à la suivante sans rien montrer du verdict. */
function validerPartage(s: SeanceRunner): void {
	const q = questions[idx];
	const attendue = libelleChoix(q.choices, q.choicesView, String(q.item.answer));
	let reponse: ReponseRunner;
	if (decision?.jnsp() || choisi === null) {
		reponse = {
			statut: 'jnsp',
			saisie: '',
			attendue,
			erreurs: [
				erreurPassee({ text: q.item.text, figure: q.item.figure, attendue, lessonId: lesson.id }),
			],
		};
	} else {
		const chosen = q.choices[choisi];
		const juste = checkItemAnswer(q.item, chosen);
		reponse = {
			statut: juste ? 'juste' : 'faux',
			saisie: libelleChoix(q.choices, q.choicesView, chosen),
			attendue,
			erreurs: juste ? [] : [erreurQcm(q, chosen)],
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
		onAgain: () => runLeconQcm(lesson.id, mode),
	});
}
