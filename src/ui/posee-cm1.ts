/* ============================================================
   Grille de multiplication posée CM1 (#800) : ce que l'écran y ajoute.
   ------------------------------------------------------------
   La disposition et le diagnostic sont purs (`core/items.ts`, `core/posee-lignes.ts`) ;
   ce module ne fait que les brancher sur le DOM :
   - l'ORDRE DE SAISIE (avis `designer-ux-enfant`) : de droite à gauche dans chaque ligne,
     en commençant par les cases de décalage, ligne après ligne, puis le résultat ; jamais
     de focus automatique sur une retenue. C'est l'ordre du calcul, pas celui de la lecture ;
   - la case active VISIBLE au-dessus du clavier natif (critère 10) : recentrée au focus
     quand elle sort de la zone confortable ;
   - le bloc « À revoir » SOUS la grille après correction (critère 6), qui nomme la ligne
     fautive en mots d'enfant, et le repère de la ligne fausse doublé d'une icône (pas la
     couleur seule).
   Les grilles CE2 n'y passent pas (critère 13 : elles ne changent que de taille de case) :
   tout est filtré sur `data-pose-variante="cm1"`.
   ============================================================ */
import {
	decouperSaisieMultiplication,
	diagnostiquerMultiplication,
	type DiagnosticMultiplication,
} from '../core/posee-lignes';
import { html, joindre } from '../core/html';
import { icon } from './icon';
import { animationsReduites } from './preferences';

const GRILLE_CM1 = '.posee[data-pose-variante="cm1"]';

/** La grille CM1 qui contient `el`, ou `null` (grille CE2, ou hors grille). */
export function grilleCm1De(el: Element | null): HTMLElement | null {
	return el?.closest<HTMLElement>(GRILLE_CM1) ?? null;
}

/* Les cases à trouver d'une grille, dans l'ordre de la grille (lecture). */
function casesEnLecture(grille: HTMLElement): HTMLInputElement[] {
	return [...grille.querySelectorAll<HTMLInputElement>('input.posee-input')];
}

/** Les cases à trouver dans l'ordre du CALCUL : ligne après ligne (`data-ligne`), chacune
    de droite à gauche — les zéros de décalage, à droite, viennent donc en premier. */
export function ordreSaisieCm1(grille: HTMLElement): HTMLInputElement[] {
	const parLigne = new Map<number, HTMLInputElement[]>();
	for (const c of casesEnLecture(grille)) {
		const ligne = Number(c.dataset.ligne ?? 0);
		const cases = parLigne.get(ligne) ?? [];
		cases.push(c);
		parLigne.set(ligne, cases);
	}
	return [...parLigne.keys()]
		.sort((x, y) => x - y)
		.flatMap((ligne) => [...(parLigne.get(ligne) ?? [])].reverse());
}

/** La case qui suit `cellule` dans l'ordre du calcul, ou `null` en fin de grille. */
export function caseSuivanteCm1(cellule: HTMLInputElement): HTMLInputElement | null {
	const grille = grilleCm1De(cellule);
	if (!grille) return null;
	const ordre = ordreSaisieCm1(grille);
	return ordre[ordre.indexOf(cellule) + 1] ?? null;
}

/** La première case à remplir d'une grille CM1 : les unités de la première ligne. */
export function premiereCaseCm1(grille: HTMLElement): HTMLInputElement | null {
	return ordreSaisieCm1(grille)[0] ?? null;
}

/** Où reprendre après avoir noté une retenue (Entrée) : la première case encore vide dans
    l'ordre du calcul, sinon la première case. */
export function caseApresRetenue(grille: HTMLElement): HTMLInputElement | null {
	const ordre = ordreSaisieCm1(grille);
	return ordre.find((c) => c.value.trim() === '') ?? ordre[0] ?? null;
}

/* Marge confortable autour de la case active (même valeur que `scroll-margin` en CSS) :
   en deçà, le bandeau collant du haut ou le bouton « Vérifier » du bas la recouvrent. */
const MARGE_VISIBLE = 96;

function comportementDefilement(): ScrollBehavior {
	const reduit =
		animationsReduites() ||
		(typeof window !== 'undefined' &&
			window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true);
	return reduit ? 'auto' : 'smooth';
}

/** Ramène la case au centre de la partie VISIBLE de l'écran si elle en sort (critère 10).
    La hauteur visible est celle du `visualViewport` quand le navigateur l'expose : c'est
    elle qui rétrécit quand le clavier natif s'ouvre. Pas de défilement si la case est déjà
    bien en vue : la grille ne doit pas sauter à chaque chiffre tapé. Instantané : une case
    qui glisse pendant qu'on tape se rate. */
export function garderCaseVisible(cellule: HTMLElement): void {
	const haut = window.visualViewport?.height ?? window.innerHeight;
	const r = cellule.getBoundingClientRect();
	if (r.top >= MARGE_VISIBLE && r.bottom <= haut - MARGE_VISIBLE) return;
	cellule.scrollIntoView({ block: 'center', inline: 'nearest' });
}

/* ---------- Correction : « À revoir » sous la grille ---------- */

/** Diagnostic d'une grille CM1 du DOM, d'après ses opérandes (`data-pose-*`) et ses cases. */
export function diagnosticGrilleCm1(grille: HTMLElement): DiagnosticMultiplication | null {
	const a = Number(grille.dataset.poseA);
	const b = Number(grille.dataset.poseB);
	if (!Number.isFinite(a) || !Number.isFinite(b)) return null;
	const saisie = decouperSaisieMultiplication(
		a,
		b,
		casesEnLecture(grille).map((c) => c.value),
	);
	return diagnostiquerMultiplication(a, b, saisie);
}

/* Une ligne est à revoir dès qu'une de ses cases n'est pas marquée juste (vide comprise) :
   c'est la règle du diagnostic (`diagnostiquerMultiplication`), lue sur les marques déjà
   posées plutôt que recalculée. */
function ligneARevoir(grille: HTMLElement, ligne: number): boolean {
	return [
		...grille.querySelectorAll<HTMLInputElement>(`input.posee-input[data-ligne="${ligne}"]`),
	].some((c) => !c.classList.contains('correct'));
}

const CLASSE_MARQUE_A_REVOIR = 'posee-marque--a-revoir';

/** Après correction, pose sous chaque grille CM1 fausse le bloc « À revoir » (une entrée
    par ligne fausse, puis l'addition) et marque d'une icône le repère des lignes fausses.
    Idempotent : une nouvelle correction efface d'abord les blocs et les icônes. Renvoie la
    première case de la première ligne à revoir (dans l'ordre de la page), pour y défiler —
    une ligne laissée vide n'a aucune case marquée fausse, et c'est pourtant elle qu'il faut
    montrer. */
export function poserBlocsARevoir(racine: ParentNode): HTMLElement | null {
	let premiere: HTMLElement | null = null;
	for (const grille of racine.querySelectorAll<HTMLElement>(GRILLE_CM1)) {
		const suivant = grille.nextElementSibling;
		if (suivant?.classList.contains('posee-revoir')) suivant.remove();
		const marques = [...grille.querySelectorAll<HTMLElement>('.posee-marque')];
		for (const m of marques) {
			m.classList.remove(CLASSE_MARQUE_A_REVOIR);
			m.querySelector('.posee-marque-icone')?.remove();
		}
		const d = diagnosticGrilleCm1(grille);
		if (!d || (!d.lignes.length && !d.addition)) continue;
		// Icône sur le repère des lignes fausses (une marque par ligne, dans l'ordre).
		marques.forEach((m, i) => {
			if (!ligneARevoir(grille, i)) return;
			m.classList.add(CLASSE_MARQUE_A_REVOIR);
			m.insertAdjacentHTML(
				'afterbegin',
				html`<span class="posee-marque-icone">${icon('magnifying-glass')}</span>`.balisage,
			);
		});
		const messages = [
			...d.lignes.map((l) => l.message),
			...(d.addition ? [d.addition.message] : []),
		];
		const bloc = document.createElement('div');
		// `screen-only` : l'impression de l'écran courant (chemin A, #40) n'emporte pas ce bloc.
		bloc.className = 'posee-revoir screen-only';
		bloc.setAttribute('role', 'status');
		bloc.innerHTML =
			html`<p class="posee-revoir-titre">${icon('magnifying-glass')}<span>À revoir</span></p>
      <ul class="posee-revoir-liste">${joindre(messages.map((m) => html`<li>${m}</li>`))}</ul>`.balisage;
		grille.insertAdjacentElement('afterend', bloc);
		if (!premiere) premiere = premiereCaseARevoir(grille, d);
	}
	return premiere;
}

/* La case où défiler pour une grille à revoir : la première ligne fausse (sa case la plus
   à gauche, qui ouvre la rangée), sinon la rangée du résultat. */
function premiereCaseARevoir(grille: HTMLElement, d: DiagnosticMultiplication): HTMLElement | null {
	const cases = casesEnLecture(grille);
	const lignes = new Set(cases.map((c) => Number(c.dataset.ligne ?? 0)));
	for (const ligne of [...lignes].sort((x, y) => x - y)) {
		if (ligneARevoir(grille, ligne))
			return cases.find((c) => Number(c.dataset.ligne ?? 0) === ligne) ?? null;
	}
	return d.addition ? (cases.at(-1) ?? null) : null;
}

/** Défile vers `cible`, sans animation en mouvement réduit. */
export function defilerVers(cible: HTMLElement): void {
	cible.scrollIntoView({ behavior: comportementDefilement(), block: 'center' });
}

/* ---------- Câblage (appelé une fois par `initSession`) ---------- */

/* Focus programmé qui ne doit PAS recentrer la page (ouverture de la fiche : la page vient
   de remonter en haut, la recentrer sur la grille la ferait redescendre aussitôt). */
let centrageSuspendu = false;

/** Donne le focus sans défiler ni recentrer (ouverture d'une fiche). */
export function focaliserSansDefiler(cellule: HTMLElement): void {
	centrageSuspendu = true;
	try {
		cellule.focus({ preventScroll: true });
	} finally {
		centrageSuspendu = false;
	}
}

/** Écouteurs délégués des grilles CM1 : recentrage au focus, avance automatique après un
    chiffre tapé (dans l'ordre du calcul, jamais vers une retenue), et recentrage quand le
    clavier natif rétrécit la partie visible. Posés UNE fois, sur le document : les grilles
    sont rendues par `innerHTML` un peu partout (fiche, révision, bilan, séance partagée). */
export function initGrillesCm1(): void {
	document.addEventListener('focusin', (e) => {
		const t = e.target;
		if (centrageSuspendu || !(t instanceof HTMLInputElement)) return;
		if (!t.classList.contains('posee-input') || !grilleCm1De(t)) return;
		garderCaseVisible(t);
	});
	document.addEventListener('input', (e) => {
		const t = e.target;
		if (!(t instanceof HTMLInputElement) || !t.classList.contains('posee-input')) return;
		if (!grilleCm1De(t) || !/^\d$/.test(t.value.trim())) return;
		caseSuivanteCm1(t)?.focus();
	});
	window.visualViewport?.addEventListener('resize', () => {
		const actif = document.activeElement;
		if (
			actif instanceof HTMLInputElement &&
			actif.classList.contains('posee-input') &&
			grilleCm1De(actif)
		)
			garderCaseVisible(actif);
	});
}
