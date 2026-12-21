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

   « Vérifier » est le bouton de la BARRE (`#btnVerify`), comme sur une fiche : la potence se
   valide d'un seul geste, quand l'enfant a fini. `ui/session.ts` lui délègue (cf.
   `deleguerVerification`). Une potence vide VALIDÉE ne compte pas : on redit de choisir le
   premier nombre.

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
	colonneBarre,
	colonnePartiel,
	colonneQuotient,
	colonnesNombre,
	corrigerDivision,
	egaliteDivision,
	nombreEtapes,
	operationDivision,
	partielsSaisis,
	rangeesEtape,
	resolutionDivision,
	type CorrectionDivision,
	type EtapeSaisie,
	type SaisieDivision,
} from '../core/division-posee';
import { formatNombre } from '../core/nombres';
import { attribut, html, joindre, VIDE, type SafeHtml } from '../core/html';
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
import { deleguerVerification } from './session';
import { blocARevoir, garderCaseVisible } from './posee-cm1';
import { etayageDisponible, lienEtayageHTML, ouvrirEtayage } from './etayage-panneau';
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

/* Quatre potences par série : une potence de 4 chiffres demande jusqu'à quinze cases, une
   série de huit serait une fiche entière d'un seul souffle. */
const NB_DIVISIONS = 4;

/* Nom du runner dans le registre de reprise (#498) — stable, il vit dans les instantanés. */
const RUNNER = 'divisionPosee';

const AIDE_PREMIER = 'Commence par toucher le dernier chiffre du premier nombre à diviser.';

interface QuestionDivision {
	dividende: number;
	diviseur: number;
}

type Champ = 'q' | 'p' | 'r' | 'b';

let lesson: LessonDef;
let mode: ExerciseMode | undefined;
let questions: QuestionDivision[] = [];
let idx = 0;
let score = 0;
// Nombre de chiffres pris pour le premier dividende partiel ; `null` tant que rien n'est choisi.
let k: number | null = null;
let fige = false; // vrai après « Vérifier » / « Valider » : plus aucune saisie
// Séance partagée (#734) : la séance de l'écran partagé et le bloc de décision de la
// division affichée. `null` en jeu libre.
let partage: SeanceRunner | null = null;
let decision: DecisionPartage | null = null;

function sheets(): HTMLElement {
	return partage?.scene ?? document.getElementById('sheets')!;
}
function potence(): HTMLElement {
	return sheets().querySelector<HTMLElement>('#divPotence')!;
}

/* ---------- Lancement, reprise, séance partagée ---------- */

/* Jusqu'à n divisions DISTINCTES. `m` : le mode DEMANDÉ (l'état de module n'est posé
   qu'ensuite, par `demarrer`). */
function genQuestions(l: LessonDef, m: ExerciseMode | undefined, n: number): QuestionDivision[] {
	const out: QuestionDivision[] = [];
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
	qs: QuestionDivision[],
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
	const qs = snap.questions as QuestionDivision[];
	if (!l || !qs.length) {
		goHome();
		return;
	}
	demarrer(l, (snap.exerciseMode as ExerciseMode) ?? undefined, qs, snap.idx, snap.score);
});

/* ---------- Rendu ---------- */

const place = (rangee: number | string, colonne: number | string): string =>
	`grid-row: ${rangee}; grid-column: ${colonne}`;

/* La potence vide : chiffres du dividende (à toucher), barre, diviseur. Les colonnes du
   quotient sont toujours n : leur nombre ne dit rien de la réponse. Les rangées, implicites,
   naissent avec les étapes : la potence ne s'allonge qu'au fil du calcul.
   Les chiffres du dividende forment un groupe nommé (« Dividende 618 »), posé en sous-grille
   sur les n premières colonnes : chaque chiffre reste dans la colonne de la potence. Les
   noms portent le nombre SANS séparateur de milliers : ils partent à l'oreille (#501). */
function potenceHTML(q: QuestionDivision): SafeHtml {
	const chiffres = String(q.dividende).split('');
	const n = chiffres.length;
	const style = `grid-template-columns: repeat(${n}, var(--posee-col)) 3px repeat(${n}, var(--posee-col)); grid-auto-rows: var(--posee-case)`;
	const boutons = chiffres.map(
		(c, j) =>
			html`<button type="button" class="div-chiffre" data-j="${j}" aria-pressed="false"${attribut('aria-label', `Premier nombre : ${chiffres.slice(0, j + 1).join('')}`)}${attribut('style', `grid-column: ${j + 1}`)}>${c}</button>`,
	);
	const dividende = html`<div class="div-dividende" role="group"${attribut('aria-label', `Dividende ${q.dividende}`)}${attribut('style', place(1, `1 / ${n + 1}`))}>${joindre(boutons)}</div>`;
	return html`<div class="posee div-potence" id="divPotence"${attribut('style', style)}>${dividende}<span class="div-barre" aria-hidden="true"${attribut('style', place('1 / span 2', colonneBarre(n)))}></span><span class="div-diviseur"${attribut('aria-label', `divisé par ${q.diviseur}`)}${attribut('style', place(1, `${colonneQuotient(n, 0)} / -1`))}>${q.diviseur}</span></div>`;
}

const champHTML = (classe: string, longueur: number, label: string, style = ''): SafeHtml =>
	html`<input class="posee-input div-case ${classe}" type="text" inputmode="numeric" autocomplete="off" spellcheck="false" enterkeyhint="next" maxlength="${longueur}"${attribut('aria-label', label)}${style ? attribut('style', style) : VIDE}>`;

/* Une étape : dans l'ordre du DOM (celui du calcul et de la tabulation), le chiffre du
   quotient, le produit à soustraire, le reste, le chiffre abaissé (aucun à la dernière). */
function etapeHTML(q: QuestionDivision, i: number): SafeHtml {
	const n = String(q.dividende).length;
	const choisi = k ?? 1;
	const total = nombreEtapes(q.dividende, choisi);
	const c = colonnePartiel(choisi, i);
	const { debut, fin } = colonnesNombre(c);
	const { produit, reste } = rangeesEtape(i);
	const etape = `Étape ${i + 1}`;
	return html`<div class="div-etape" data-etape="${i}">${champHTML('div-q', 1, `${etape} : chiffre du quotient`, place(2, colonneQuotient(n, i)))}<span class="div-produit"${attribut('style', place(produit, `${debut} / ${fin}`))}><span class="div-moins" aria-hidden="true">−</span>${champHTML('div-p', 2, `${etape} : nombre à soustraire`)}</span>${champHTML('div-r', 2, `${etape} : reste`, place(reste, `${debut} / ${fin}`))}${i < total - 1 ? champHTML('div-b', 1, `${etape} : chiffre abaissé`, place(reste, c + 2)) : VIDE}</div>`;
}

function renderQuestion(): void {
	k = null;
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
          ${potenceHTML(q)}
          ${s ? decisionPartageHTML('divValider') : html`<div class="lecon-decide">${lienPasserHTML('lecon-passer', PASSER_ID)}</div>`}
          <p class="sr-only" id="divStatus" role="status" aria-live="polite" aria-atomic="true"></p>
          <div class="sprint-correction" id="divFeedback" hidden></div>
          <div class="sprint-actions" id="divActions" hidden></div>
        </div>
      </div>
    </div>`.balisage;
	const pot = potence();
	brancherPotence(pot);
	brancherRedimensionnement();
	if (s) {
		decision = brancherDecisionPartage(sheets(), {
			validerId: 'divValider',
			repondu: () => k !== null,
			onValider: () => validerPartage(s),
		});
	} else {
		// « Vérifier » de la barre, présent dès le début (critère 4), délégué à cet écran.
		setToolbar({ verify: true, home: true, profile: false });
		deleguerVerification({ ecran: pot, verifier });
		wirePasser(sheets(), passer); // « Je ne sais pas, montre-moi » (#467)
	}
	window.scrollTo({ top: 0, behavior: 'smooth' });
}

/* Les gestes de la potence, délégués à son conteneur : toucher un chiffre du dividende,
   écrire dans une case, Entrée pour avancer (ou valider sur la dernière case). */
function brancherPotence(pot: HTMLElement): void {
	pot.addEventListener('click', (e) => {
		const bouton = (e.target as Element).closest<HTMLButtonElement>('.div-chiffre');
		if (bouton) choisirPremier(Number(bouton.dataset.j) + 1);
	});
	pot.addEventListener('input', (e) => {
		const t = e.target;
		if (t instanceof HTMLInputElement && t.classList.contains('div-case')) surSaisie(t);
	});
	pot.addEventListener('keydown', (e) => {
		const t = e.target;
		if (e.key !== 'Enter' || !(t instanceof HTMLInputElement)) return;
		e.preventDefault();
		const suivante = caseSuivante(t);
		if (suivante) suivante.focus();
		else if (decision) validerAuClavier();
		else verifier();
	});
	// Case active visible au-dessus du clavier natif (critère 10), comme la grille CM1 (#800).
	pot.addEventListener('focusin', (e) => {
		if (e.target instanceof HTMLInputElement) garderCaseVisible(e.target);
	});
}

/* Le clavier natif qui s'ouvre rétrécit la partie visible : la case active y reste.
   L'écouteur vit sur `window.visualViewport`, hors de l'écran : branché une fois, retiré à
   la sortie (`leconDivisionCleanup`), et il se retire seul s'il survit à la potence (une
   route qui change d'écran sans passer par `resetSessionUI`). */
let surRedimension: (() => void) | null = null;
function brancherRedimensionnement(): void {
	if (surRedimension) return;
	const f = (): void => {
		if (!document.getElementById('divPotence')) {
			debrancherRedimensionnement();
			return;
		}
		const actif = document.activeElement;
		if (actif instanceof HTMLInputElement && actif.classList.contains('div-case'))
			garderCaseVisible(actif);
	};
	surRedimension = f;
	window.visualViewport?.addEventListener('resize', f);
}
function debrancherRedimensionnement(): void {
	if (!surRedimension) return;
	window.visualViewport?.removeEventListener('resize', surRedimension);
	surRedimension = null;
}

/** Sortie de l'écran (`resetSessionUI`, ui/navigation.ts, et fin de série) : « Vérifier »
    rendu à la fiche, écouteur du clavier natif retiré. */
export function leconDivisionCleanup(): void {
	deleguerVerification(null);
	debrancherRedimensionnement();
}

/* ---------- Saisie ---------- */

function caseDe(i: number, champ: Champ): HTMLInputElement | null {
	return potence().querySelector<HTMLInputElement>(`.div-etape[data-etape="${i}"] .div-${champ}`);
}
const valeur = (i: number, champ: Champ): string => caseDe(i, champ)?.value.trim() ?? '';

/* La classe d'une case dit son champ (cf. `champHTML`). */
const CHAMP_PAR_CLASSE: readonly (readonly [string, Champ])[] = [
	['div-q', 'q'],
	['div-p', 'p'],
	['div-r', 'r'],
	['div-b', 'b'],
];

function champDe(t: HTMLInputElement): { i: number; champ: Champ } {
	const i = Number(t.closest<HTMLElement>('.div-etape')?.dataset.etape ?? 0);
	const champ = CHAMP_PAR_CLASSE.find(([classe]) => t.classList.contains(classe))?.[1] ?? 'b';
	return { i, champ };
}

/* Choix du premier dividende partiel : `nouveau` chiffres. Modifiable tant que le premier
   chiffre du quotient est vide ; l'étape 0 est alors redessinée pour la nouvelle colonne,
   avec ce qui y était déjà écrit. */
function choisirPremier(nouveau: number): void {
	if (fige || valeur(0, 'q') !== '' || nouveau === k) return;
	const q = questions[idx];
	const garde = { p: valeur(0, 'p'), r: valeur(0, 'r'), b: valeur(0, 'b') };
	k = nouveau;
	const pot = potence();
	pot.querySelectorAll('.div-etape').forEach((e) => e.remove());
	pot.querySelectorAll<HTMLButtonElement>('.div-chiffre').forEach((b, j) => {
		const pris = j < nouveau;
		b.classList.toggle('est-pris', pris);
		b.setAttribute('aria-pressed', String(pris));
	});
	pot.insertAdjacentHTML('beforeend', etapeHTML(q, 0).balisage);
	for (const champ of ['p', 'r', 'b'] as const) {
		const c = caseDe(0, champ);
		if (c) c.value = garde[champ];
	}
	sheets().querySelector('#divAide')?.classList.remove('div-aide--rappel');
	viderStatut(); // le rappel du premier geste est servi
	caseDe(0, 'q')?.focus();
	decision?.widgetTouche();
}

/* Les chiffres du dividende ne se touchent plus dès que le premier chiffre du quotient est
   écrit (le choix est fait), et redeviennent touchables s'il est effacé. */
function majChiffres(): void {
	const verrou = valeur(0, 'q') !== '';
	potence()
		.querySelectorAll<HTMLButtonElement>('.div-chiffre')
		.forEach((b) => (b.disabled = verrou));
}

function surSaisie(t: HTMLInputElement): void {
	if (fige) return;
	// Chiffres seuls (le clavier numérique laisse passer « , » ou « - » sur certains appareils).
	const propre = t.value.replace(/\D/g, '').slice(0, t.maxLength > 0 ? t.maxLength : 2);
	if (propre !== t.value) t.value = propre;
	const { i, champ } = champDe(t);
	if (i === 0 && champ === 'q') majChiffres();
	// Après un 0 au quotient, les cases de la ligne « 0 × d = 0 » gardent EXACTEMENT leur
	// aspect (#801, arbitrage du 20/12) : les griser ou les pointiller soufflerait qu'elles
	// sont facultatives, donc que le 0 est juste. Seul le focus saute au chiffre abaissé.
	decision?.widgetTouche();
	if (revelerSuivante(i)) return;
	if (propre.length >= longueurAttendue(i, champ)) caseSuivante(t)?.focus();
}

/* L'étape i + 1 apparaît quand l'étape i est remplie : chiffre du quotient, produit, reste
   et chiffre abaissé — ou, pour un 0 au quotient, le seul chiffre abaissé (la ligne
   « 0 × d = 0 » est facultative). Sa première case prend le focus. Renvoie vrai si une
   étape est apparue. */
function revelerSuivante(i: number): boolean {
	const q = questions[idx];
	if (k === null || i + 1 >= nombreEtapes(q.dividende, k)) return false;
	if (potence().querySelector(`.div-etape[data-etape="${i + 1}"]`)) return false;
	const remplie =
		valeur(i, 'q') !== '' &&
		valeur(i, 'b') !== '' &&
		(valeur(i, 'q') === '0' || (valeur(i, 'p') !== '' && valeur(i, 'r') !== ''));
	if (!remplie) return false;
	potence().insertAdjacentHTML('beforeend', etapeHTML(q, i + 1).balisage);
	caseDe(i + 1, 'q')?.focus();
	return true;
}

/* Combien de chiffres attendre dans une case avant de passer à la suivante, calculé sur
   les valeurs de l'ENFANT (son partiel, son chiffre du quotient) : un reste de 12 sur son
   calcul doit pouvoir s'écrire en entier, même si ce n'est pas le reste juste. */
function longueurAttendue(i: number, champ: Champ): number {
	if (champ === 'q' || champ === 'b') return 1;
	const q = questions[idx];
	const chiffre = Number(valeur(i, 'q'));
	if (valeur(i, 'q') === '') return 2;
	if (champ === 'p') return String(chiffre * q.diviseur).length;
	const partiel = partielsSaisis(q.dividende, q.diviseur, lireSaisie())[i];
	const produit = valeur(i, 'p') === '' ? chiffre * q.diviseur : Number(valeur(i, 'p'));
	const reste = partiel - produit;
	return reste >= 0 ? String(reste).length : 2;
}

/* La case qui suit `t` dans l'ordre du calcul. Après un 0 au quotient, le chiffre abaissé :
   la ligne « 0 × d = 0 » reste facultative (on peut toujours la toucher). */
function caseSuivante(t: HTMLInputElement): HTMLInputElement | null {
	const { i, champ } = champDe(t);
	const ordre: readonly Champ[] = champ === 'q' && valeur(i, 'q') === '0' ? ['b'] : suivants(champ);
	for (const c of ordre) {
		const el = caseDe(i, c);
		if (el) return el;
	}
	return caseDe(i + 1, 'q');
}
const SUIVANTS: Record<Champ, readonly Champ[]> = {
	q: ['p', 'r', 'b'],
	p: ['r', 'b'],
	r: ['b'],
	b: [],
};
const suivants = (champ: Champ): readonly Champ[] => SUIVANTS[champ];

/* La potence telle que l'enfant l'a remplie (les étapes pas encore apparues sont vides). */
function lireSaisie(): SaisieDivision {
	if (k === null) return { k: null, etapes: [] };
	const total = nombreEtapes(questions[idx].dividende, k);
	const etapes = Array.from({ length: total }, (_, i): EtapeSaisie => {
		const e = { q: valeur(i, 'q'), p: valeur(i, 'p'), r: valeur(i, 'r') };
		return i < total - 1 ? { ...e, b: valeur(i, 'b') } : e;
	});
	return { k, etapes };
}

/* La potence n'a rien d'écrit : aucun premier nombre, ou aucune case remplie. */
function rienEcrit(s: SaisieDivision): boolean {
	return s.k === null || s.etapes.every((e) => !e.q && !e.p && !e.r && !e.b);
}

/* Réponse attendue lisible hors de l'appli : journal du jeu libre et de la séance partagée. */
function attendueDivision(q: QuestionDivision): string {
	const solution = resolutionDivision(q.dividende, q.diviseur);
	return `quotient ${formatNombre(solution.quotient)}, reste ${solution.reste}`;
}

/* `#divStatus` ne porte qu'un rappel ou une révélation, jamais le verdict d'une potence
   validée : il est vidé dès que ce qu'il disait est dépassé. */
function viderStatut(): void {
	const statut = sheets().querySelector('#divStatus');
	if (statut) statut.textContent = '';
}

/* ---------- Correction (jeu libre) ---------- */

function verifier(): void {
	if (fige) return;
	const q = questions[idx];
	// Rien de choisi : ni verdict ni journal (une potence vide n'est pas une réponse). On
	// redit par où commencer, à l'écran et à l'oreille.
	if (k === null) {
		sheets().querySelector('#divAide')?.classList.add('div-aide--rappel');
		const statut = sheets().querySelector('#divStatus');
		if (statut) statut.textContent = AIDE_PREMIER;
		potence().querySelector<HTMLButtonElement>('.div-chiffre')?.focus();
		return;
	}
	const c = corrigerDivision(q.dividende, q.diviseur, lireSaisie());
	fige = true;
	quitterSaisie();
	if (c.juste) score++;
	marquer(c);
	poserBilan(c);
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

/* `.wrong` sur la case fautive de chaque erreur (le premier nombre : ses chiffres pris) ;
   toutes les cases en `.correct` sur une potence juste. Une case qui suit une erreur dans
   la même étape n'est pas jugée : elle ne prend aucune marque. */
function marquer(c: CorrectionDivision): void {
	const pot = potence();
	for (const e of c.erreurs) {
		const cibles =
			e.champ === 'k'
				? [...pot.querySelectorAll<HTMLElement>('.div-chiffre.est-pris')]
				: [caseDe(e.etape, e.champ)].filter((x): x is HTMLInputElement => x !== null);
		for (const el of cibles) {
			el.classList.add('wrong');
			el.setAttribute('aria-invalid', 'true');
		}
	}
	if (c.juste) pot.querySelectorAll('.div-case').forEach((x) => x.classList.add('correct'));
}

/* La question est tranchée (vérifiée ou révélée) : « Vérifier » de la barre rendu à la
   fiche, rappel du premier geste retiré. */
function quitterSaisie(): void {
	deleguerVerification(null);
	setToolbar({ verify: false, home: true, profile: false });
	viderStatut();
	sheets().querySelector('#divAide')?.setAttribute('hidden', '');
}

/* Le bilan SOUS la potence, seule région live du verdict : « À revoir » et un message par
   erreur, ou « juste » ; puis l'égalité de la division, toujours aux valeurs justes
   (critère 8). Après une erreur, le lien d'étayage (#490, la méthode rédigée sur 618 ÷ 3)
   ferme le bloc : annoncé avec lui, sans seconde région. */
function poserBilan(c: CorrectionDivision): void {
	const egalite = html`<p class="div-egalite">${c.juste ? VIDE : html`<span>La bonne réponse : </span>`}<strong>${c.egalite}</strong></p>`;
	let bloc: HTMLDivElement;
	if (c.juste) {
		bloc = document.createElement('div');
		bloc.className = 'div-reussite';
		bloc.setAttribute('role', 'status');
		bloc.innerHTML =
			html`<p class="div-reussite-titre">${icon('check')}<span>Ta division est juste.</span></p>${egalite}`.balisage;
	} else {
		const niveau = niveauLecon(lesson);
		const etayage = etayageDisponible(lesson, niveau)
			? lienEtayageHTML('etay-lien', 'divEtayage')
			: VIDE;
		bloc = blocARevoir(
			c.erreurs.map((e) => e.message),
			html`${egalite}${etayage}`,
			'div-revoir',
		);
		const lien = bloc.querySelector<HTMLButtonElement>('#divEtayage');
		lien?.addEventListener('click', () => ouvrirEtayage({ lesson, niveau, trigger: lien }));
	}
	potence().insertAdjacentElement('afterend', bloc);
}

/* ---------- « Je ne sais pas, montre-moi » (jeu libre, #467) ----------
   Verdict NEUTRE : ni marque rouge ni « À revoir », l'égalité de la division et
   « Continuer ▶ ». Journal : rien d'écrit → une entrée « sans tentative » ; sinon les
   erreurs de ce qui était écrit, comme « Vérifier » les aurait relevées (aucune si c'était
   juste). La division compte au dénominateur, sans point. */
function passer(): void {
	if (fige) return;
	fige = true;
	const q = questions[idx];
	const saisie = lireSaisie();
	const text = operationDivision(q.dividende, q.diviseur);
	if (rienEcrit(saisie)) capterPasse({ text, attendue: attendueDivision(q), lessonId: lesson.id });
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

/* Ce que l'enfant a écrit, lisible : son quotient et son dernier reste. */
function saisieLisible(s: SaisieDivision): string {
	const quotient = s.etapes.map((e) => e.q || '…').join('');
	const reste = s.etapes.at(-1)?.r || '…';
	return `quotient ${quotient}, reste ${reste}`;
}

function validerPartage(s: SeanceRunner): void {
	const q = questions[idx];
	const attendue = attendueDivision(q);
	const text = operationDivision(q.dividende, q.diviseur);
	let reponse: ReponseRunner;
	if (decision?.jnsp() || k === null) {
		reponse = {
			statut: 'jnsp',
			saisie: '',
			attendue,
			erreurs: [erreurPassee({ text, attendue, lessonId: lesson.id })],
		};
	} else {
		const saisie = lireSaisie();
		const c = corrigerDivision(q.dividende, q.diviseur, saisie);
		reponse = {
			statut: c.juste ? 'juste' : 'faux',
			saisie: saisieLisible(saisie),
			attendue,
			erreurs: c.erreurs.map((e) => ({ ...e.journal, lessonId: lesson.id })),
		};
	}
	fige = true;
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
