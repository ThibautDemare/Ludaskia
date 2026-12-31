/* ============================================================
   Runner « Clique sur le mot » (#259) — une phrase à la fois.
   L'enfant lit une phrase rendue MOT PAR MOT en boutons cliquables et
   SÉLECTIONNE le(s) mot(s) répondant à la consigne (1re leçon : le verbe
   conjugué). Sélection MULTIPLE réversible : taper un mot le sélectionne, retaper
   le désélectionne ; aucune correction au 1er tap. « Vérifier » (désactivé tant
   qu'aucun mot n'est sélectionné) compare l'ENSEMBLE des indices sélectionnés à
   l'ensemble cible `cibleIndices` par ÉGALITÉ D'ENSEMBLES EXACTE (ni plus, ni
   moins) — au passé composé, le verbe fait 2 mots (auxiliaire + participe) : il
   faut sélectionner les deux.

   Feedback DIFFÉRÉ à la validation : chaque mot sélectionné est figé et marqué
   ✓/✗ (couleur + pastille, jamais la couleur seule) ; le(s) bon(s) mot(s) sont
   RÉVÉLÉS dans la phrase (surlignage vert doux) même en cas d'erreur ; une
   explication courte s'affiche sous la phrase. La consigne reste PERSISTANTE
   pendant toute la recherche, et la phrase entière est lisible en TTS. À la fin :
   recordLessonRun → mêmes XP / étoiles / objectifs que les autres modes (parité).

   Hors sprint (runner d'écran dédié). Structure calquée sur ui/lecon-appariement.ts
   et ui/lecon-probleme.ts (état de module + squelette lecon-runner-shared).

   Séance partagée (#734, `runner-partage.ts`) : les phrases FIGÉES d'un envoi, sans
   verdict avant la fin. « Valider » s'active comme « Vérifier » (un mot choisi, ou un
   bloc fermé pour un segment) ; il note la réponse avec la règle du widget
   (`ctrl.juste()`), sans rien figer, marquer ni annoncer, puis passe à la phrase suivante.
   ============================================================ */
import { getLessonById } from '../core/catalog';
import type { LessonDef } from '../core/catalog';
import { niveauLecon } from '../core/niveau-actif';
import type { Exercise, ExerciseMode } from '../core/exercise';

import { ttsAttr } from '../core/tts-text';
import { libelleCible } from '../data/francais/grammaire-clic-mot';
import { enonceClicMotJournal } from '../core/erreur-representation';
import { bindClicMot, type ClicMotController } from './clic-mot-interaction';
import { bindSegmentMot } from './segment-mot-interaction';
import { bindConsigneTts } from './consigne-tts';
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
	capterPasse,
	decisionHTML,
	ligneRevelation,
	figerQuestion,
	revelerSolution,
	wirePasser,
} from './lecon-passer';
import { monterBoutonAide } from './aide-exercice';
import { html } from '../core/html';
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

interface QuestionClicMot {
	tokens: string[];
	cibleIndices: number[];
	consigne: string;
	explication: string;
	parle: string;
	// Nom de la cible au singulier (« le verbe conjugué », « l'article »…) : alimente
	// les aria-labels de correction. Absent ⇒ repli générique « la bonne réponse ».
	cibleLabel?: string;
	// L'explication nomme déjà la cible (#436) → la live region ne la réénumère pas.
	// Absent (instantané de reprise d'avant #436 compris) ⇒ réponse annoncée.
	explicationNommeCible?: boolean;
	// La cible est un SEGMENT à délimiter (#716) : le runner monte alors l'autre widget.
	// Le reste de l'écran — titre, consigne, Vérifier, feedback, journal, XP — ne change
	// pas d'un geste à l'autre, d'où UN seul runner et deux widgets plutôt que deux
	// runners qui auraient divergé sur tout ce qu'ils partagent.
	segment?: boolean;
}

let lesson: LessonDef;
let mode: ExerciseMode | undefined;
let questions: QuestionClicMot[] = [];
let idx = 0;
let score = 0;
// Vrai dès que la question est TRANCHÉE — « Vérifier » ou « Je ne sais pas, montre-moi »
// (#467) : évite un double comptage du score et empêche le `onState` du widget de réactiver
// « Vérifier » après une révélation (le widget n'est muet qu'une fois `verify()` appelé).
let answered = false;
let ctrl: ClicMotController; // widget de sélection dans la phrase (mutualisé, #466)
// Séance partagée (#734) : la séance de l'écran partagé, le bloc de décision de la phrase
// affichée, et « une réponse est posée » (règle d'activation de « Valider » : celle du
// widget monté). `null` en jeu libre.
let partage: SeanceRunner | null = null;
let decision: DecisionPartage | null = null;
let pret = false;

function sheets(): HTMLElement {
	return partage?.scene ?? document.getElementById('sheets')!;
}

/* Un exercice « clique sur le mot » devient une question du runner. Partagé par le tirage
   du jeu libre et par les exercices figés d'un envoi : les deux jouent la même phrase. */
function questionDepuisExercice(ex: Extract<Exercise, { type: 'clicMot' }>): QuestionClicMot {
	return {
		tokens: ex.tokens,
		cibleIndices: ex.cibleIndices,
		consigne: ex.consigne,
		explication: ex.explication,
		parle: ex.parle,
		cibleLabel: ex.cibleLabel,
		explicationNommeCible: ex.explicationNommeCible,
		segment: ex.segment,
	};
}

/* Génère jusqu'à n phrases DISTINCTES (dédup sur la phrase reconstruite). */
/* `m` : le mode DEMANDÉ. L'état de module `mode` n'est posé qu'ensuite, par `demarrer` : le
   lire ici reprendrait le mode de la partie précédente, qui peut être une séance partagée. */
function genQuestions(l: LessonDef, m: ExerciseMode | undefined, n: number): QuestionClicMot[] {
	const out: QuestionClicMot[] = [];
	const seen = new Set<string>();
	let misses = 0;
	while (out.length < n && misses < 80) {
		const ex = l.exerciseType.generate({ mode: m, level: niveauLecon(l) });
		if (ex.type !== 'clicMot') break; // ce runner n'a de sens que pour ce type
		const key = ex.tokens.join('|');
		if (seen.has(key)) {
			misses++;
			continue;
		}
		seen.add(key);
		out.push(questionDepuisExercice(ex));
		misses = 0;
	}
	return out;
}

/* Nom du runner dans le registre de reprise (#498) — stable, il vit dans les instantanés. */
const RUNNER = 'clicMot';

/* Démarre l'écran sur un jeu de questions donné, à l'index et au score voulus. Chemin
   COMMUN au lancement neuf (0/0) et à la reprise, pour que les deux ne divergent pas. */
function demarrer(
	l: LessonDef,
	m: ExerciseMode | undefined,
	qs: QuestionClicMot[],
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
		aide: aideDuGeste(),
		partage: seancePartagee ?? undefined,
	});
}

/** Séance partagée (#734) : les exercices figés de l'envoi, joués sans verdict. Le mode
    peut manquer : « clique sur le mot » se joue toujours dans ce runner. */
export function jouerPartageClicMot(s: SeanceRunner): void {
	const qs = s.exercices.flatMap((ex) =>
		ex.type === 'clicMot' ? [questionDepuisExercice(ex)] : [],
	);
	demarrer(s.lesson, s.mode, qs, 0, 0, s);
}

/* Quelle bulle d'aide expliquer : les deux gestes n'ont ni les mêmes étapes ni la même
   réparation, et montrer « retouche le mot, il se désélectionne » à un enfant qui délimite
   un bloc lui décrirait une interaction qui n'existe pas chez lui. Les questions d'une
   leçon sont homogènes (la banque entière est segmentée ou ne l'est pas), donc la première
   suffit à trancher. */
function aideDuGeste(): 'clicMot' | 'segmentMot' {
	return questions[0]?.segment ? 'segmentMot' : 'clicMot';
}

export function runLeconClicMot(lessonId: string, m?: ExerciseMode): void {
	const l = getLessonById(lessonId);
	if (!l) {
		goHome();
		return;
	}
	const qs = genQuestions(l, m, NB_QUESTIONS);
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
	const qs = snap.questions as QuestionClicMot[];
	if (!l || !qs.length) {
		goHome();
		return;
	}
	demarrer(l, (snap.exerciseMode as ExerciseMode) ?? undefined, qs, snap.idx, snap.score);
});

/* Rendu d'une phrase : le libellé de leçon et la consigne (persistante + TTS)
   encadrent le widget de sélection (mutualisé #466), monté sur `[data-tuile-mount]`.
   Le widget rend la phrase cliquable (+ sa lecture TTS) et gère (dé)sélection,
   marquage ✓/✗ et révélation des cibles ; le runner garde son chrome et l'après-coup
   (journal d'erreurs, XP). */
function renderQuestion(): void {
	answered = false;
	decision = null;
	pret = false;
	const s = partage;
	const q = questions[idx];
	sheets().innerHTML = html`
    <div class="sprint sprint-lecon">
      ${leconProgressHTML(idx, questions.length)}
      <div class="sprint-stage lclic-stage">
        <div class="lclic-col">
          ${leconTitreHTML(lesson, s?.niveau)}
          <p class="lclic-consigne" tabindex="-1"${ttsAttr(q.consigne)}>${q.consigne}</p>
          <div data-tuile-mount></div>
          ${s ? decisionPartageHTML('lclicVerif') : decisionHTML('lclicVerif')}
          <div class="sprint-correction" id="lclicFeedback" hidden></div>
          <div class="sprint-actions" id="lclicActions" hidden></div>
        </div>
      </div>
    </div>`.balisage;
	remonterEtayage(); // bouton d'étayage dans l'écran neuf (#760)
	const verif = sheets().querySelector('#lclicVerif') as HTMLButtonElement;
	// Deux gestes, un seul contrat (`verify` + `selected` + `onState`) : tout l'après-coup
	// du runner — journal, score, révélation, XP — ne sait pas lequel des deux est monté.
	const monter = q.segment ? bindSegmentMot : bindClicMot;
	ctrl = monter(
		sheets(),
		{
			tokens: q.tokens,
			cibleIndices: q.cibleIndices,
			parle: q.parle,
			cibleLabel: q.cibleLabel,
			explication: q.explication,
			explicationNommeCible: q.explicationNommeCible,
		},
		{
			// En séance partagée, (dé)sélectionner un mot ou poser une borne décoche « Je ne
			// sais pas » et recalcule « Valider ».
			onState: (repondu) => {
				if (s) {
					pret = repondu;
					decision?.widgetTouche();
				} else if (!answered) verif.disabled = !repondu;
			},
		},
	);
	if (s)
		decision = brancherDecisionPartage(sheets(), {
			validerId: 'lclicVerif',
			repondu: () => pret,
			onValider: () => validerPartage(s),
		});
	else {
		verif.addEventListener('click', () => verifier());
		wirePasser(sheets(), passer); // « Je ne sais pas, montre-moi » (#467)
	}
	bindConsigneTts(sheets()); // boutons « Écouter » : consigne (auto) + phrase entière (#42)
	// Bouton « ? » d'aide (#272) : renderQuestion() reconstruit tout le sheets() à chaque
	// question, donc on le re-monte à chaque rendu (l'appel est idempotent).
	monterBoutonAide(sheets().querySelector('.lclic-col'), aideDuGeste());
	// FOCUS sur la consigne de la nouvelle question (#528). `renderQuestion()` reconstruit
	// TOUT le `sheets()`, donc le bouton « Continuer ▶ » qui portait le focus (posé par
	// `wireNext` / `revelerSolution`) est détruit : sans ce rattrapage, le navigateur rabat
	// le focus sur `<body>` et RIEN n'annonce la question suivante. `demarrerRunner` ne
	// couvre que la PREMIÈRE (il focalise `#sheets` juste après ce rendu, et gagne donc à
	// bon droit : à l'ouverture de l'écran, c'est tout le contexte qu'il faut annoncer).
	// Pourquoi la consigne et non `#sheets` à chaque fois : dans trois des huit leçons du
	// runner (déterminant, pronom, adjectif CM1), la TÂCHE change d'un item à l'autre —
	// « clique sur l'article » puis « sur le possessif », « sur l'épithète » puis « sur
	// l'attribut ». Un enfant au lecteur d'écran répondrait sinon à la consigne
	// précédente. Pour les cinq leçons à consigne constante, le gain est moindre mais réel
	// (le focus repart de la question, pas du haut du document).
	// `preventScroll` parce que le défilement est décidé juste en dessous, et d'un seul tenant.
	sheets().querySelector<HTMLElement>('.lclic-consigne')?.focus({ preventScroll: true });
	window.scrollTo({ top: 0, behavior: 'smooth' });
}

function verifier(): void {
	if (answered) return;
	const q = questions[idx];
	const juste = ctrl.verify(); // marque ✓/✗ + révèle les cibles + annonce le verdict
	answered = true;
	if (juste) score++;

	// Question tranchée : le bloc de décision s'efface, seul « Continuer ▶ » reste (#153),
	// et la phrase est figée par le MÊME geste qu'après « Je ne sais pas » (#543).
	figerQuestion(sheets());

	if (!juste) journaliser(q, ctrl.selected());

	const expl = html`<p class="lqcm-expl">${q.explication}</p>`;
	wireNext(
		sheets().querySelector('#lclicActions') as HTMLElement,
		sheets().querySelector('#lclicFeedback') as HTMLElement,
		{
			feedbackHTML: html`${
				juste
					? html`<span class="lqcm-ok">Bravo ! 🎉</span>`
					: html`<span class="lqcm-ko"
							>${
								q.segment
									? 'Regarde le bon groupe en vert, puis continue.'
									: 'Regarde le bon mot en vert, puis continue.'
							}</span
					  >`
			}${expl}`,
			// `bindClicMot.verify()` a déjà écrit dans `#lclicStatus` un message plus riche
			// (verdict + explication, et le drapeau #436/#529 qui évite de redire la
			// réponse) : résumé vide = « ne redis rien ». Cf. `WireNextOpts.resume` (#505).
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

/* « Je ne sais pas, montre-moi » (#467) : le(s) mot(s) attendu(s) sont révélés en TEXTE et
   la phrase est désarmée. Pas de `ctrl.verify()` : il marquerait ✗ en rouge les mots
   éventuellement sélectionnés et figerait la phrase comme après une erreur. L'explication,
   elle, est bien affichée — c'est le moment où elle sert le plus. La question compte au
   dénominateur (score inchangé ⇒ 0 XP) et n'est pas rejouée. */
function passer(): void {
	if (answered) return;
	answered = true;
	const q = questions[idx];
	// Même énoncé et même attendu que pour une erreur (cf. journaliser) : les mots sont joints
	// par `libelleCible`, donc une cible non contiguë se lit « chien et pomme ».
	const solution = libelleCible(q.tokens, q.cibleIndices);
	capterPasse({ text: enonceClicMotJournal(q), attendue: solution, lessonId: lesson.id });
	// L'index avance AVANT tout affichage : la photo de reprise (#498) est prise quand
	// l'enfant quitte l'écran, et une question déjà révélée ne doit jamais lui être reposée.
	idx++;
	revelerSolution({
		root: sheets(),
		feedback: sheets().querySelector('#lclicFeedback') as HTMLElement,
		actions: sheets().querySelector('#lclicActions') as HTMLElement,
		repHTML: ligneRevelation('la réponse', html`${solution}`),
		extraHTML: html`<p class="lqcm-expl">${q.explication}</p>`,
		// L'explication est annoncée AUSSI : elle est affichée à l'écran, et la live region est
		// le seul canal d'un lecteur d'écran (le focus part sur « Continuer ▶ »).
		annonce: `La réponse : ${solution}. ${q.explication}`,
		isLast: idx >= questions.length,
		onNext: () => {
			if (idx >= questions.length) finish();
			else renderQuestion();
		},
	});
}

/* Journal des erreurs (#391) : une entrée par phrase ratée (l'énoncé, les mots
   choisis, le(s) bon(s) mot(s)). `answered` garantit une seule capture par essai.
   Mots joints par `libelleCible` (source unique, partagée avec l'annonce du widget et le
   repli du catalogue) : une cible NON contiguë — tous les noms d'une phrase, un sujet
   composé, « ni … ni » — se lit « chien et pomme » et non « chien pomme », qui ferait
   passer deux mots séparés pour un groupe. */
function journaliser(q: QuestionClicMot, choisis: number[]): void {
	capterErreur({ ...erreurClicMot(q, choisis), mode: 'lecon' });
}

/* Mots choisis, lisibles (cf. `journaliser` pour le choix de `libelleCible`). */
function motsChoisis(q: QuestionClicMot, choisis: number[]): string {
	return choisis.length ? libelleCible(q.tokens, choisis) : '(aucun mot choisi)';
}

/* Entrée du journal d'une phrase ratée. L'énoncé vient de `enonceClicMotJournal`, source
   unique partagée avec la capture de la séance partagée (#734). Partagée par le jeu libre
   et la séance partagée, qui journalisent la même erreur. */
function erreurClicMot(q: QuestionClicMot, choisis: number[]): ErreurRunner {
	return {
		text: enonceClicMotJournal(q),
		donnee: motsChoisis(q, choisis),
		attendue: libelleCible(q.tokens, q.cibleIndices),
		lessonId: lesson.id,
	};
}

/* Séance partagée : note la phrase (même correction qu'en jeu libre, critère 11, via
   `ctrl.juste()`), puis passe à la suivante sans rien montrer du verdict. */
function validerPartage(s: SeanceRunner): void {
	const q = questions[idx];
	const attendue = libelleCible(q.tokens, q.cibleIndices);
	let reponse: ReponseRunner;
	if (decision?.jnsp() || !pret) {
		reponse = {
			statut: 'jnsp',
			saisie: '',
			attendue,
			erreurs: [erreurPassee({ text: enonceClicMotJournal(q), attendue, lessonId: lesson.id })],
		};
	} else {
		const choisis = ctrl.selected();
		const juste = ctrl.juste();
		reponse = {
			statut: juste ? 'juste' : 'faux',
			saisie: motsChoisis(q, choisis),
			attendue,
			erreurs: juste ? [] : [erreurClicMot(q, choisis)],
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
		onAgain: () => runLeconClicMot(lesson.id, mode),
	});
}
