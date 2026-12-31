/* ============================================================
   Runner QCM MULTI-SÉLECTION d'une leçon (#253) — « coche TOUTES les propriétés ».
   Une figure codée + EXACTEMENT 4 affirmations en boutons-toggles ; l'enfant coche
   celles qui s'appliquent, puis « Valider ». Correction TOUT-OU-RIEN (juste ⇔ toutes
   les bonnes cochées ET aucune mauvaise), réponse LUE dans l'item (`correctes`, jamais
   recalculée). À la fin, l'essai est enregistré via recordLessonRun → mêmes XP / étoiles
   / objectifs que les autres modes (parité).

   Choix d'accessibilité (specialiste-troubles-apprentissage) :
   - ORDRE des 4 propositions STABLE toute la question (jamais réordonné après un clic :
     un enfant dyspraxique planifie ses appuis par position) ;
   - TOUTE LA LIGNE est la cible tactile (le <button aria-pressed> couvre la ligne) ;
     l'état coché est porté par aria-pressed + le pictogramme case pleine (pas la couleur
     seule) ;
   - contre le réflexe « QCM = un seul choix » : la consigne « Coche TOUTES… » reste
     visible pendant tout le cochage, et les cases carrées (☐/☑) se distinguent d'un QCM
     mono ;
   - tour de 6 QUESTIONS (pas 8) : amortit le « tout-juste » conjonctif empilé sur l'étoile.

   Réutilise la coquille des runners (.sprint-stage, .sprint-q, figureBlock, barre de
   progression, lecon-runner-shared) et le TTS (bindConsigneTts / bindItemTts).
   Structure calquée sur ui/lecon-qcm.ts et ui/lecon-appariement.ts.

   Séance partagée (#734, `runner-partage.ts`) : les questions FIGÉES d'un envoi, sans
   verdict avant la fin. « Valider » s'active dès qu'une proposition est cochée, comme en
   jeu libre ; il note la grille avec la même règle tout-ou-rien (`selectionJuste`), sans
   rien marquer, puis passe à la question suivante.

   Variante LISTE À COCHER (#802), portée par la donnée (`liste` sur l'exercice) : 6 à 8
   nombres en TUILES (`.lqcm-multi--tuiles`), de zéro à tous à cocher. Ce qui change, et
   seulement quand la question porte une liste :
   - zéro coché est une RÉPONSE : « Vérifier » est actif dès l'affichage (sans
     confirmation, qui ferait deviner qu'« aucun » est suspect), et une ligne fixe sous la
     grille dit qu'il peut n'y en avoir aucun ;
   - la correction sépare les OUBLIS des nombres COCHÉS À TORT, chacun avec sa preuve
     (`corrigerListe`, core/qcm-liste.ts), au lieu des « bonnes propriétés » ;
   - le journal reçoit UNE entrée par nombre en cause (`erreursListe`), en jeu libre comme
     en séance partagée ;
   - pas de haut-parleur par tuile : lire « 39 » n'aide pas, la consigne lue suffit.
   Sans `liste` (figures-proprietes, #253), rien ne change.
   ============================================================ */
import { getLessonById } from '../core/catalog';
import type { LessonDef } from '../core/catalog';
import { niveauLecon } from '../core/niveau-actif';
import type { Exercise, ExerciseMode, ListeACocher } from '../core/exercise';
import { figureBlock } from '../core/items';
import { ttsAttr } from '../core/tts-text';
import { icon } from './icon';
import { bindConsigneTts, bindItemTts } from './consigne-tts';
import type { ItemTtsCible } from './consigne-tts';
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
import { capterErreur } from './erreur-capture';
import {
	entreeTentativePassee,
	enonceListeJournal,
	erreursListe,
} from '../core/erreur-representation';
import {
	corrigerListe,
	nombresEnCause,
	sortesListe,
	LIBELLE_A_TORT,
	LIBELLE_OUBLI,
	LIGNE_COMBIEN,
	type QcmMulti,
	type SorteNombre,
} from '../core/qcm-liste';
import {
	capterPasse,
	decisionHTML,
	ligneRevelation,
	figerQuestion,
	revelerSolution,
	wirePasser,
} from './lecon-passer';
import { html, joindre, type SafeHtml, brut, VIDE } from '../core/html';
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

// Tour plus court que le QCM mono (8) : anti-empilement d'étoile sur un « tout-ou-rien »
// conjonctif (gamification-enfant).
const NB_QUESTIONS = 6;

interface QuestionMulti {
	figure?: SafeHtml;
	propositions: string[]; // ordre STABLE (jamais réordonné)
	correctes: string[]; // sous-ensemble VRAI stocké
	consigne: string;
	parle: string;
	/** Liste à cocher (#802) : présente, la question se joue en tuiles de nombres et se
	 *  corrige nombre par nombre. Sérialisée avec la question (reprise #498). */
	liste?: ListeACocher;
}

let lesson: LessonDef;
let mode: ExerciseMode;
let questions: QuestionMulti[] = [];
let idx = 0;
let score = 0;
let selected = new Set<number>(); // index des propositions cochées (question courante)
let validated = false;
// Séance partagée (#734) : la séance de l'écran partagé et le bloc de décision de la
// question affichée. `null` en jeu libre.
let partage: SeanceRunner | null = null;
let decision: DecisionPartage | null = null;

function sheets(): HTMLElement {
	return partage?.scene ?? document.getElementById('sheets')!;
}

/* Un exercice multi devient une question du runner. Partagé par le tirage du jeu libre et
   par les exercices figés d'un envoi : les deux jouent la même grille. */
function questionDepuisExercice(ex: Extract<Exercise, { type: 'qcmMulti' }>): QuestionMulti {
	return {
		figure: ex.figure,
		propositions: ex.propositions,
		correctes: ex.correctes,
		consigne: ex.question,
		parle: ex.parle ?? ex.question,
		liste: ex.liste,
	};
}

/* La question redevient l'exercice qu'elle était : la correction d'une liste et sa mise en
   forme pour le journal vivent dans core (`corrigerListe`, `erreursListe`), qui lisent un
   exercice. Rien n'est recalculé : les bonnes réponses sont celles stockées. */
function exerciceDe(q: QuestionMulti): QcmMulti {
	return {
		type: 'qcmMulti',
		question: q.consigne,
		propositions: q.propositions,
		correctes: q.correctes,
		figure: q.figure,
		liste: q.liste,
	};
}

/* Génère jusqu'à n questions multi distinctes (dédup par figure + propositions + bonnes). */
function genQuestions(l: LessonDef, m: ExerciseMode, n: number): QuestionMulti[] {
	const out: QuestionMulti[] = [];
	const seen = new Set<string>();
	let misses = 0;
	while (out.length < n && misses < 80) {
		const ex = l.exerciseType.generate({ mode: m, level: niveauLecon(l) });
		if (ex.type !== 'qcmMulti') break; // ce runner n'a de sens que pour ce type
		const key = `${ex.figure?.balisage ?? ''}¦${[...ex.propositions].sort().join('|')}¦${[...ex.correctes].sort().join('|')}`;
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
const RUNNER = 'qcmMulti';

/* Démarre l'écran sur un jeu de questions donné, à l'index et au score voulus. Chemin
   COMMUN au lancement neuf (0/0) et à la reprise, pour que les deux ne divergent pas. */
function demarrer(
	l: LessonDef,
	m: ExerciseMode,
	qs: QuestionMulti[],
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
export function jouerPartageQcmMulti(s: SeanceRunner): void {
	const qs = s.exercices.flatMap((ex) =>
		ex.type === 'qcmMulti' ? [questionDepuisExercice(ex)] : [],
	);
	// Le QCM multi n'a de runner que dans un mode retenu (`JEU_PAR_TYPE`) : il est défini.
	demarrer(s.lesson, s.mode!, qs, 0, 0, s);
}

export function runLeconQcmMulti(lessonId: string, m: ExerciseMode): void {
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
	const qs = snap.questions as QuestionMulti[];
	if (!l || !qs.length) {
		goHome();
		return;
	}
	demarrer(l, snap.exerciseMode as ExerciseMode, qs, snap.idx, snap.score);
});

function renderQuestion(): void {
	validated = false;
	selected = new Set<number>();
	decision = null;
	const s = partage;
	const q = questions[idx];
	// Consigne PERSISTANTE et emphatique (« Coche TOUTES… ») : reste affichée pendant tout
	// le cochage (contre le réflexe « un seul choix »). « toutes » est mis en gras.
	// `q.consigne` est un libellé de leçon (donnée du catalogue) : on l'échappe par le
	// gabarit, puis on met « toutes » en gras DANS le fragment déjà sûr.
	const consigneHTML = brut(
		html`${q.consigne}`.balisage.replace(/toutes/i, (m) => html`<strong>${m}</strong>`.balisage),
	);
	// Liste à cocher (#802) : grille de tuiles au lieu de la pile de lignes, et ligne fixe
	// « Il peut y en avoir… » sous la grille (sans compteur : elle ne dit rien de la liste).
	const tuiles = q.liste !== undefined;
	const classesGrille = tuiles
		? 'lqcm-multi-choices lqcm-multi--tuiles'
		: 'sprint-choices sprint-choices--pile lqcm-multi-choices';
	const combien = tuiles ? html`<p class="lqm-combien">${LIGNE_COMBIEN}</p>` : VIDE;
	sheets().innerHTML = html`
    <div class="sprint sprint-lecon">
      ${leconProgressHTML(idx, questions.length)}
      <div class="sprint-stage">
        ${leconTitreHTML(lesson, s?.niveau)}
        ${figureBlock(q.figure)}
        <p class="sprint-q lqcm-multi-consigne"${ttsAttr(q.parle)}>${consigneHTML}</p>
        <div class="${classesGrille}" id="lqmChoices" role="group" aria-label="${q.consigne}">
          ${joindre(
						q.propositions.map(
							(p, i) => html`<div class="lqcm-multi-wrap">
            <button type="button" class="lqcm-multi-choice" aria-pressed="false" data-i="${i}">
              <span class="lqcm-multi-box" aria-hidden="true">${icon('square')}</span>
              <span class="lqcm-multi-lab">${p}</span>
            </button>
          </div>`,
						),
					)}
        </div>
        ${combien}
        ${
					s
						? decisionPartageHTML('lqmValider', 'lqcm-multi-decide')
						: decisionHTML('lqmValider', { classeBloc: 'lqcm-multi-decide', actif: tuiles })
				}
        <!-- Région live (#467) : porte la RÉVÉLATION d'une question passée. Le verdict
             ordinaire, lui, est annoncé proposition par proposition (sr-only posé sur chaque
             ligne à la validation) ; une question révélée à la demande n'a AUCUN autre canal,
             le focus partant sur « Continuer ▶ », qui ne dit que « Continuer ». -->
        <p class="sr-only" id="lqmStatus" role="status" aria-live="polite" aria-atomic="true"></p>
        <div class="sprint-correction" id="lqmFeedback" hidden></div>
        <div class="sprint-actions" id="lqmActions" hidden></div>
      </div>
    </div>`.balisage;
	remonterEtayage(); // bouton d'étayage dans l'écran neuf (#760)
	sheets()
		.querySelectorAll<HTMLButtonElement>('#lqmChoices .lqcm-multi-choice')
		.forEach((btn) => btn.addEventListener('click', () => toggle(Number(btn.dataset.i), btn)));
	if (s)
		decision = brancherDecisionPartage(sheets(), {
			validerId: 'lqmValider',
			// Liste (#802) : une grille vide est une réponse, « Valider » reste actif.
			repondu: () => tuiles || selected.size > 0,
			onValider: () => validerPartage(s),
		});
	else {
		(sheets().querySelector('#lqmValider') as HTMLButtonElement).addEventListener('click', valider);
		wirePasser(sheets(), passer); // « Je ne sais pas, montre-moi » (#467)
	}
	bindConsigneTts(sheets()); // bouton « Écouter » sur la consigne (#42)
	// Pas de haut-parleur par tuile pour une liste (#802, avis designer) : la consigne lue
	// suffit, et huit haut-parleurs encombreraient une grille de nombres.
	if (tuiles) return;
	// TTS par proposition (#203) : haut-parleur ajouté DANS chaque ligne, après le toggle.
	const cibles: ItemTtsCible[] = [];
	sheets()
		.querySelectorAll<HTMLElement>('#lqmChoices .lqcm-multi-wrap')
		.forEach((wrap, i) => cibles.push({ anchor: wrap, texte: q.propositions[i], dans: true }));
	bindItemTts(cibles);
}

function toggle(i: number, btn: HTMLButtonElement): void {
	if (validated) return;
	const coche = !selected.has(i);
	if (coche) selected.add(i);
	else selected.delete(i);
	btn.setAttribute('aria-pressed', String(coche));
	btn.classList.toggle('is-selected', coche);
	const box = btn.querySelector('.lqcm-multi-box');
	if (box) box.innerHTML = icon(coche ? 'check-square' : 'square').balisage;
	// Séance partagée : cocher ou décocher décoche « Je ne sais pas » et recalcule « Valider »
	// (même règle : au moins une proposition cochée).
	// Une liste (#802) garde « Vérifier » actif : zéro coché y est une réponse.
	if (decision) decision.widgetTouche();
	else if (!questions[idx].liste)
		(sheets().querySelector('#lqmValider') as HTMLButtonElement).disabled = selected.size === 0;
}

function valider(): void {
	const valBtn = sheets().querySelector('#lqmValider') as HTMLButtonElement;
	if (valBtn.disabled || validated) return; // rien de coché, ou déjà validé
	validated = true;
	const q = questions[idx];
	if (q.liste) {
		validerListe(q, q.liste);
		return;
	}
	const bonnes = new Set(q.correctes);
	// TOUT-OU-RIEN, lu une seule fois (`selectionJuste`) : le même verdict sert au score, au
	// journal et — question passée (#467) — à savoir si la grille cochée était déjà juste.
	const correct = selectionJuste(q, selected);
	// Marquage seul : le verrouillage des propositions est le figeage commun, juste après.
	sheets()
		.querySelectorAll<HTMLButtonElement>('#lqmChoices .lqcm-multi-choice')
		.forEach((btn, i) => {
			const estBonne = bonnes.has(q.propositions[i]);
			const cochee = selected.has(i);
			let sorte: SorteNombre = 'bien';
			if (estBonne && !cochee) sorte = 'oubli';
			else if (!estBonne && cochee) sorte = 'erreur';
			marquerTuile(btn, sorte, cochee, false);
		});
	if (correct) score++;
	// Journal des erreurs (#391) : une entrée par question ratée. La garde `validated`
	// ci-dessus assure une seule capture par question.
	if (!correct) journaliserErreurMulti(q, selected);
	// Seul « Continuer ▶ » reste ensuite (pas deux boutons) : tout le bloc de décision
	// s'efface, « Je ne sais pas, montre-moi » compris — la question est tranchée. Les
	// propositions sont figées par le MÊME geste qu'après « Je ne sais pas » (#543), qui
	// retire aussi leur `aria-pressed` : le verdict de chacune est dans son texte sr-only.
	figerQuestion(sheets());

	// Badge tout-ou-rien + synthèse (redondante avec les cases marquées). Échec en AMBRE et
	// libellé NON punitif, distinct de la feature « À revoir » (révision espacée).
	const badge = correct
		? html`<span class="lqm-badge lqm-badge--ok">${icon('check-circle')} Bravo ! 🎉</span>`
		: html`<span class="lqm-badge lqm-badge--revoir">Presque ! Regarde bien.</span>`;
	const synthese = html`<p class="lqm-synthese">Les bonnes propriétés :<br>${listeCorrectesHTML(q)}</p>`;
	wireNext(
		sheets().querySelector('#lqmActions') as HTMLElement,
		sheets().querySelector('#lqmFeedback') as HTMLElement,
		{
			feedbackHTML: html`${badge}${synthese}`,
			// Ce runner déclarait `#lqmStatus` sans que rien ne l'écrive au verdict (#505) :
			// les cases marquées portent bien un `sr-only` par proposition, mais il faut les
			// PARCOURIR pour les entendre — or le focus part sur « Continuer ». Le résumé
			// énumère donc les bonnes propriétés, comme la synthèse affichée.
			// Séparateur « ; » et non « , » : c'est celui de la révélation et du journal
			// encadrant, qui énumèrent la MÊME donnée. Il marque aussi une pause plus nette
			// à l'oral, et reste sans ambiguïté si une propriété contient une virgule.
			resume: correct
				? VERDICT_OK
				: verdictKo(`Les bonnes propriétés : ${q.correctes.join(' ; ')}.`),
			statut: '#lqmStatus',
			isLast: idx >= questions.length - 1,
			onNext: () => {
				idx++;
				if (idx >= questions.length) finish();
				else renderQuestion();
			},
		},
	);
}

/* ---------- Liste à cocher (#802) ---------- */

/* Nombres cochés, dans l'ORDRE DE LA LISTE (pas des clics) : la correction et le journal
   lisent les tuiles de gauche à droite, comme l'enfant. */
function cocheesListe(q: QuestionMulti, coches: ReadonlySet<number>): string[] {
	return [...coches].sort((a, b) => a - b).map((i) => q.propositions[i]);
}

/* Marquage d'une proposition après « Valider », commun aux propriétés de figures et à la
   liste (#802). Quatre états, jamais tout repassé en vert : coché à raison (vert + ✓),
   oublié (ambre, pas rouge : un oubli n'est pas une faute ; picto « ? » distinct), coché à
   tort (rouge + ✗), laissé à raison (neutre : aucune classe, aucune annonce).
   Verdict annoncé au lecteur d'écran par un `sr-only` par bouton (la case est
   `aria-hidden` : l'état ne passe ni par le seul picto ni par la seule couleur). Il dit
   l'ÉTAT coché AVANT le jugement : une fois figé, le bouton n'annonce plus `aria-pressed`
   (#543), et « correcte » seul se comprenait « la proposition est vraie ». Aucun participe
   accordé : l'enfant entend le texte de la proposition, qui peut être masculin.
   Liste seulement : une LÉGENDE écrite sous le nombre, visuelle (`aria-hidden`) puisque le
   lecteur d'écran a déjà son verdict et l'entendrait deux fois. Pas d'opacité réduite sur
   la tuile neutre (contraste). */
const ETATS_TUILE: Record<
	SorteNombre,
	{ classe: string; picto: 'check' | 'question' | 'x'; legende: string; verdict: string }
> = {
	bien: {
		classe: 'is-hit',
		picto: 'check',
		legende: 'bien coché',
		verdict: "tu as coché, c'est juste",
	},
	oubli: {
		classe: 'is-missed',
		picto: 'question',
		legende: LIBELLE_OUBLI.toLowerCase(),
		verdict: 'pas coché, il fallait cocher',
	},
	erreur: {
		classe: 'is-false',
		picto: 'x',
		legende: LIBELLE_A_TORT.toLowerCase(),
		verdict: "tu as coché, c'est faux",
	},
};

function marquerTuile(
	btn: HTMLButtonElement,
	sorte: SorteNombre,
	cochee: boolean,
	avecLegende: boolean,
): void {
	btn.classList.remove('is-selected');
	if (sorte === 'bien' && !cochee) return; // laissée à raison : neutre
	const etat = ETATS_TUILE[sorte];
	btn.classList.add(etat.classe);
	const box = btn.querySelector('.lqcm-multi-box');
	if (box) box.innerHTML = icon(etat.picto).balisage;
	if (avecLegende) {
		const legende = document.createElement('span');
		legende.className = 'lqm-legende';
		legende.setAttribute('aria-hidden', 'true');
		legende.textContent = etat.legende;
		btn.appendChild(legende);
	}
	const sr = document.createElement('span');
	sr.className = 'sr-only';
	sr.textContent = ` (${etat.verdict})`;
	btn.appendChild(sr);
}

/* Les preuves, une ligne par nombre en cause, dans l'ordre de la liste : picto, libellé en
   tête (« Oublié », « Coché à tort »), puis la preuve par la multiplication ou la division.
   Même texte que `corrigerListe(...).lignes`, lu par le lecteur d'écran. */
function preuvesHTML(ex: QcmMulti, cochees: readonly string[]): SafeHtml {
	const lignes = nombresEnCause(ex, cochees).map((n) => {
		const libelle = n.sorte === 'oubli' ? LIBELLE_OUBLI : LIBELLE_A_TORT;
		const picto = n.sorte === 'oubli' ? 'question' : 'x';
		return html`<li class="lqm-preuve lqm-preuve--${n.sorte}">${icon(picto)}<span><strong>${libelle}</strong> : ${preuveHTML(n.preuve)}</span></li>`;
	});
	// `role="list"` : `list-style: none` fait perdre la sémantique de liste à WebKit/VoiceOver.
	return html`<ul class="lqm-preuves" role="list">${joindre(lignes)}</ul>`;
}

/* Égalité d'une preuve (« 749 = 3 × 249 + 2 ») : elle se lit d'un bloc, donc ne se coupe
   pas en fin de ligne (« 749 = 3 » puis « × 249 + 2 » à la ligne suivante). Le texte n'est
   pas modifié : seul un `span` insécable l'entoure, à l'écran. */
const EGALITE = /\d+ = \d+ × \d+(?: \+ \d+)?/g;
function preuveHTML(preuve: string): SafeHtml {
	const morceaux: SafeHtml[] = [];
	let fin = 0;
	for (const m of preuve.matchAll(EGALITE)) {
		morceaux.push(
			html`${preuve.slice(fin, m.index)}`,
			html`<span class="lqm-egalite">${m[0]}</span>`,
		);
		fin = m.index + m[0].length;
	}
	morceaux.push(html`${preuve.slice(fin)}`);
	return joindre(morceaux);
}

/* Journal (#391, critère 9) : une entrée par nombre en cause, jamais un « c'est faux »
   global. Partagé par « Vérifier » et par une grille commencée puis passée (#467). */
function erreursListeRunner(q: QuestionMulti, coches: ReadonlySet<number>): ErreurRunner[] {
	return erreursListe(exerciceDe(q), cocheesListe(q, coches)).map((e) => ({
		text: e.enonce,
		donnee: e.donnee,
		attendue: e.attendue,
		lessonId: lesson.id,
	}));
}

function journaliserErreursListe(q: QuestionMulti, coches: ReadonlySet<number>): void {
	for (const e of erreursListeRunner(q, coches)) capterErreur({ ...e, mode: 'lecon' });
}

/* « Vérifier » sur une liste : marque les tuiles, compte, journalise, puis affiche le bravo
   (liste juste) ou les preuves. */
function validerListe(q: QuestionMulti, liste: ListeACocher): void {
	const ex = exerciceDe(q);
	const cochees = cocheesListe(q, selected);
	const sortes = sortesListe(ex, cochees);
	const correction = corrigerListe(ex, cochees);
	sheets()
		.querySelectorAll<HTMLButtonElement>('#lqmChoices .lqcm-multi-choice')
		.forEach((btn, i) => marquerTuile(btn, sortes[i], selected.has(i), true));
	if (correction.juste) score++;
	else journaliserErreursListe(q, selected);
	figerQuestion(sheets());
	// Liste juste : le bravo du pédagogue, qui NOMME les nombres (ou dit qu'il n'y en avait
	// aucun : sans ça, une grille vide juste n'aurait qu'un retour vide). Sinon : badge
	// ambre non punitif, puis les preuves, sans décompte global.
	const feedbackHTML = correction.juste
		? html`<p class="lqm-bravo">${icon('check-circle')}<span>${liste.bravo}</span></p>`
		: html`<span class="lqm-badge lqm-badge--revoir">Presque ! Regarde bien.</span>${preuvesHTML(ex, cochees)}`;
	wireNext(
		sheets().querySelector('#lqmActions') as HTMLElement,
		sheets().querySelector('#lqmFeedback') as HTMLElement,
		{
			feedbackHTML,
			// Le lecteur d'écran entend la même chose que ce qui s'affiche : le bravo, ou
			// chaque nombre en cause avec sa preuve.
			resume: correction.juste ? liste.bravo : verdictKo(correction.lignes.join(' ')),
			statut: '#lqmStatus',
			isLast: idx >= questions.length - 1,
			onNext: () => {
				idx++;
				if (idx >= questions.length) finish();
				else renderQuestion();
			},
		},
	);
}

/* Liste passée par « Je ne sais pas, montre-moi » (#467). Une grille VIDE est ici un aveu,
   pas la réponse « aucun » : l'enfant a demandé à voir au lieu de valider. Le reste suit la
   règle commune (`entreeTentativePassee`) : grille commencée et juste, rien ; commencée et
   fausse, une entrée par nombre en cause. */
function journaliserPasseListe(q: QuestionMulti, liste: ListeACocher): void {
	const ex = exerciceDe(q);
	const cochees = cocheesListe(q, selected);
	const entree = entreeTentativePassee({
		tentee: selected.size > 0,
		juste: corrigerListe(ex, cochees).juste,
		donnee: cochees.join(' ; '),
	});
	if (!entree) return;
	if (entree.sansTentative) {
		capterPasse({
			text: enonceListeJournal(ex),
			attendue: liste.corrigePapier,
			lessonId: lesson.id,
		});
		return;
	}
	journaliserErreursListe(q, selected);
}

/* Séance partagée : même correction qu'en jeu libre, sans rien montrer. Zéro coché est une
   réponse (« aucun nombre coché ») ; seule la case « Je ne sais pas » fait un aveu. */
function reponsePartageListe(q: QuestionMulti, liste: ListeACocher): ReponseRunner {
	const ex = exerciceDe(q);
	const attendue = liste.corrigePapier;
	if (decision?.jnsp())
		return {
			statut: 'jnsp',
			saisie: '',
			attendue,
			erreurs: [erreurPassee({ text: enonceListeJournal(ex), attendue, lessonId: lesson.id })],
		};
	const cochees = cocheesListe(q, selected);
	const juste = corrigerListe(ex, cochees).juste;
	return {
		statut: juste ? 'juste' : 'faux',
		saisie: cochees.length ? cochees.join(' ; ') : 'aucun nombre coché',
		attendue,
		erreurs: juste ? [] : erreursListeRunner(q, selected),
	};
}

/* Bonnes propriétés, une par LIGNE (pas séparées d'un simple espace) : chacune est une phrase
   complète. Partagé par la synthèse d'une réponse validée et la révélation d'une question
   passée (#467) — deux formulations différentes de la même liste seraient une divergence de
   plus à maintenir. */
function listeCorrectesHTML(q: QuestionMulti): SafeHtml {
	return joindre(
		q.correctes.map((c) => html`${c}`),
		html`<br>`,
	);
}

/* Verdict TOUT-OU-RIEN de la grille cochée : juste ⇔ toutes les bonnes cochées ET aucune
   mauvaise. Lu proposition par proposition (et non par comparaison d'ensembles) pour coller
   exactement à ce que peint `valider`. Source unique : le score, le journal et la décision
   « cette grille passée était-elle déjà juste ? » (#467) ne peuvent pas se contredire.
   La grille cochée arrive en PARAMÈTRE (et n'est pas lue dans l'état du module) : la règle
   est alors éprouvable sur une grille donnée, sans piloter l'écran. */
function selectionJuste(q: QuestionMulti, coches: ReadonlySet<number>): boolean {
	const bonnes = new Set(q.correctes);
	return q.propositions.every((p, i) => bonnes.has(p) === coches.has(i));
}

/* Propositions cochées, listées dans l'ORDRE D'AFFICHAGE (stable toute la question) et non
   dans l'ordre des clics : le parent relit la grille telle qu'elle était à l'écran. */
function cocheesTexte(q: QuestionMulti, coches: ReadonlySet<number>): string {
	return [...coches]
		.sort((a, b) => a - b)
		.map((i) => q.propositions[i])
		.join(' ; ');
}

/* Entrée de journal d'une grille cochée et FAUSSE — après « Valider », ou après « Je ne sais
   pas, montre-moi » sur une grille déjà cochée (#467) : dans les deux cas l'enfant a proposé
   quelque chose, et le parent doit lire la même chose. */
function journaliserErreurMulti(q: QuestionMulti, coches: ReadonlySet<number>): void {
	capterErreur({ ...erreurMulti(q, coches), mode: 'lecon' });
}

/* Bonnes propriétés sur une ligne : l'attendu du journal, de la question passée et de la
   séance partagée. */
function correctesTexte(q: QuestionMulti): string {
	return q.correctes.join(' ; ');
}

/* Entrée du journal d'une grille fausse. Partagée par le jeu libre et la séance partagée
   (#734), qui journalisent la même erreur. */
function erreurMulti(q: QuestionMulti, coches: ReadonlySet<number>): ErreurRunner {
	return {
		text: q.consigne,
		figure: q.figure,
		donnee: cocheesTexte(q, coches),
		attendue: correctesTexte(q),
		lessonId: lesson.id,
	};
}

/* Ce qu'une question passée laisse au journal encadrant (#467). La règle des trois cas
   (rien de coché / coché et faux / coché et juste) n'est PAS réécrite ici : elle vit dans
   `entreeTentativePassee` (core/erreur-representation.ts), avec les sous-questions d'un
   problème et la droite graduée. On ne fournit que les FAITS propres au format — une grille
   cochée est une tentative, son verdict est tout-ou-rien — et on route l'entrée obtenue vers
   le bon canal (aveu d'ignorance ou vraie erreur).
   Le score, lui, ne bouge dans aucun cas : demander la réponse n'est pas y répondre. */
function journaliserPasseMulti(q: QuestionMulti, coches: ReadonlySet<number>): void {
	const entree = entreeTentativePassee({
		tentee: coches.size > 0,
		juste: selectionJuste(q, coches),
		donnee: cocheesTexte(q, coches),
	});
	if (!entree) return;
	if (entree.sansTentative) {
		capterPasse({
			text: q.consigne,
			figure: q.figure,
			attendue: correctesTexte(q),
			lessonId: lesson.id,
		});
		return;
	}
	journaliserErreurMulti(q, coches);
}

/* « Je ne sais pas, montre-moi » (#467) : les bonnes propriétés sont listées EN BLOC sous le
   verdict neutre, sans passer par `valider()` — celui-ci marquerait en rouge (« à ne pas
   cocher ») ou en ambre (« oubliée ») des lignes que l'enfant n'a jamais tranchées, alors que
   « Valider » est justement encore inactif à ce stade (rien de coché). Ce qu'il avait
   éventuellement coché reste visible à côté de la liste, mais n'est plus modifiable. La
   question compte au dénominateur (score inchangé ⇒ 0 XP) et n'est pas rejouée. Ce qu'il
   avait coché décide de l'entrée de journal (cf. journaliserPasseMulti) : « Vérifier » n'est
   inactif que si RIEN n'est coché, donc une grille commencée arrive bien jusqu'ici. */
function passer(): void {
	if (validated) return;
	validated = true;
	const q = questions[idx];
	if (q.liste) journaliserPasseListe(q, q.liste);
	else journaliserPasseMulti(q, selected);
	// Liste (#802) : la réponse est la phrase de corrigé (« Multiples de 3 : 12, 39 et
	// 51. », ou « Aucun multiple de 3 dans cette liste. ») ; figures : les propriétés.
	const repHTML = q.liste
		? ligneRevelation('la réponse')
		: ligneRevelation('les bonnes propriétés');
	const extraHTML = q.liste
		? html`<p class="lqm-synthese">${q.liste.corrigePapier}</p>`
		: html`<p class="lqm-synthese">${listeCorrectesHTML(q)}</p>`;
	const annonce = q.liste
		? `La réponse : ${q.liste.corrigePapier}`
		: `Les bonnes propriétés : ${q.correctes.join(' ; ')}.`;
	// L'index avance AVANT tout affichage : la photo de reprise (#498) est prise quand
	// l'enfant quitte l'écran, et une question déjà révélée ne doit jamais lui être reposée.
	idx++;
	revelerSolution({
		root: sheets(),
		feedback: sheets().querySelector('#lqmFeedback') as HTMLElement,
		actions: sheets().querySelector('#lqmActions') as HTMLElement,
		// Réponse EN BLOC (plusieurs phrases) : la ligne l'annonce et s'arrête sur « : ».
		repHTML,
		extraHTML,
		annonce,
		isLast: idx >= questions.length,
		onNext: () => {
			if (idx >= questions.length) finish();
			else renderQuestion();
		},
	});
}

/* Séance partagée : note la grille (même correction qu'en jeu libre, critère 11, via
   `selectionJuste`), puis passe à la question suivante sans rien montrer du verdict. La
   réponse lisible est la grille cochée ENTIÈRE, dans l'ordre d'affichage, comme au journal. */
function validerPartage(s: SeanceRunner): void {
	const q = questions[idx];
	const attendue = correctesTexte(q);
	let reponse: ReponseRunner;
	if (q.liste) {
		reponse = reponsePartageListe(q, q.liste);
	} else if (decision?.jnsp() || selected.size === 0) {
		reponse = {
			statut: 'jnsp',
			saisie: '',
			attendue,
			erreurs: [
				erreurPassee({ text: q.consigne, figure: q.figure, attendue, lessonId: lesson.id }),
			],
		};
	} else {
		const juste = selectionJuste(q, selected);
		reponse = {
			statut: juste ? 'juste' : 'faux',
			saisie: cocheesTexte(q, selected),
			attendue,
			erreurs: juste ? [] : [erreurMulti(q, selected)],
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
		onAgain: () => runLeconQcmMulti(lesson.id, mode),
	});
}
