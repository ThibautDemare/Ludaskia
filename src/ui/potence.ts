/* ============================================================
   La potence d'une division posée (#801), montable partout (#816).
   ------------------------------------------------------------
   Une même potence sert à la leçon (`lecon-division-posee.ts`), à la révision, au bilan joué
   à l'écran et au bilan envoyé par lien, où PLUSIEURS peuvent vivre sur la même page. Tout
   l'état est donc dans l'instance rendue par `brancherPotence`, et rien ne se cherche par id.

   L'enfant touche d'abord le dernier chiffre du premier nombre à diviser ; les étapes
   (chiffre du quotient, produit, reste, chiffre abaissé) apparaissent ensuite une à une,
   quand la précédente est remplie. Ce module ne corrige rien de lui-même : l'hôte lit
   `saisie()`, la fait juger par `core/division-posee.ts`, puis demande ou non les marques
   (`marquer`, `blocCorrection`). Un bilan ne les demande qu'à la fin (critère 11).
   ============================================================ */
import {
	colonneBarre,
	colonnePartiel,
	colonneQuotient,
	colonnesNombre,
	nombreEtapes,
	operationDivision,
	partielsSaisis,
	rangeesEtape,
	type CorrectionDivision,
	type Division,
	type EtapeSaisie,
	type SaisieDivision,
} from '../core/division-posee';
import { attribut, html, joindre, VIDE, type SafeHtml } from '../core/html';
import { icon } from './icon';
import { blocARevoir, garderCaseVisible } from './posee-cm1';

/** Le premier geste, dit au-dessus d'une potence vide. */
export const AIDE_PREMIER = 'Commence par toucher le dernier chiffre du premier nombre à diviser.';

type Champ = 'q' | 'p' | 'r' | 'b';

/** Une potence à l'écran. */
export interface Potence {
	racine: HTMLElement;
	/** Ce que l'enfant a écrit ; les étapes pas encore apparues sont vides. */
	saisie(): SaisieDivision;
	/** Mène au prochain geste : choisir le premier nombre, sinon la première case vide attendue
	    (pas celles d'une ligne « 0 × d = 0 » laissée vide, facultative). */
	viser(): void;
	/** Retour à la potence vide, sans prévenir l'hôte. */
	vider(): void;
	/** Remet une saisie lue par `saisie()`, sans prévenir l'hôte. */
	poser(s: SaisieDivision): void;
	/** Plus aucune saisie n'est prise en compte. */
	figer(): void;
	/** Marques de correction sur les cases. */
	marquer(c: CorrectionDivision): void;
}

/** Une potence hors de sa leçon (#816) : l'opération en toutes lettres (le lecteur d'écran n'a
    que des chiffres isolés sinon), le premier geste, la potence. Le groupe est NOMMÉ par
    l'opération : sur un bilan envoyé, plusieurs potences ont les mêmes noms de cases. */
export function hotePotenceHTML(d: Division): SafeHtml {
	const operation = operationDivision(d.dividende, d.diviseur);
	return html`<div class="div-hote" role="group"${attribut('aria-label', `Division ${d.dividende} divisé par ${d.diviseur}`)}>
      <p class="div-consigne"><span class="div-op">${operation}</span></p>
      <p class="div-aide">${AIDE_PREMIER}</p>
      ${potenceHTML(d)}
    </div>`;
}

export interface OptionsPotence {
	/** L'enfant a choisi son premier nombre ou écrit dans une case. */
	onChange?: () => void;
	/** Entrée sur la dernière case affichée. `complete` : toutes les cases attendues, jusqu'à la
	    dernière étape, sont remplies. Sinon l'hôte ramène à la case vide (`viser`). */
	onFin?: (complete: boolean) => void;
}

/* ---------- Rendu ---------- */

const place = (rangee: number | string, colonne: number | string): string =>
	`grid-row: ${rangee}; grid-column: ${colonne}`;

/** La potence vide : chiffres du dividende (à toucher), barre, diviseur. Les colonnes du
    quotient sont toujours n : leur nombre ne dit rien de la réponse. Les rangées, implicites,
    naissent avec les étapes : la potence ne s'allonge qu'au fil du calcul.
    Les chiffres du dividende forment un groupe nommé (« Dividende 618 »), posé en sous-grille
    sur les n premières colonnes : chaque chiffre reste dans la colonne de la potence. Les
    noms portent le nombre SANS séparateur de milliers : ils partent à l'oreille (#501). */
export function potenceHTML(d: Division, id?: string): SafeHtml {
	const chiffres = String(d.dividende).split('');
	const n = chiffres.length;
	const style = `grid-template-columns: repeat(${n}, var(--posee-col)) 3px repeat(${n}, var(--posee-col)); grid-auto-rows: var(--posee-case)`;
	const boutons = chiffres.map(
		(c, j) =>
			html`<button type="button" class="div-chiffre" data-j="${j}" aria-pressed="false"${attribut('aria-label', `Premier nombre : ${chiffres.slice(0, j + 1).join('')}`)}${attribut('style', `grid-column: ${j + 1}`)}>${c}</button>`,
	);
	const dividende = html`<div class="div-dividende" role="group"${attribut('aria-label', `Dividende ${d.dividende}`)}${attribut('style', place(1, `1 / ${n + 1}`))}>${joindre(boutons)}</div>`;
	return html`<div class="posee div-potence"${id ? attribut('id', id) : VIDE}${attribut('style', style)}>${dividende}<span class="div-barre" aria-hidden="true"${attribut('style', place('1 / span 2', colonneBarre(n)))}></span><span class="div-diviseur"${attribut('style', place(1, `${colonneQuotient(n, 0)} / -1`))}><span class="sr-only">divisé par </span>${d.diviseur}</span></div>`;
}

const champHTML = (classe: string, longueur: number, label: string, style = ''): SafeHtml =>
	html`<input class="posee-input div-case ${classe}" type="text" inputmode="numeric" autocomplete="off" spellcheck="false" enterkeyhint="next" maxlength="${longueur}"${attribut('aria-label', label)}${style ? attribut('style', style) : VIDE}>`;

/* Une étape : dans l'ordre du DOM (celui du calcul et de la tabulation), le chiffre du
   quotient, le produit à soustraire, le reste, le chiffre abaissé (aucun à la dernière). */
function etapeHTML(d: Division, k: number, i: number): SafeHtml {
	const n = String(d.dividende).length;
	const total = nombreEtapes(d.dividende, k);
	const c = colonnePartiel(k, i);
	const { debut, fin } = colonnesNombre(c);
	const { produit, reste } = rangeesEtape(i);
	const etape = `Étape ${i + 1}`;
	return html`<div class="div-etape" data-etape="${i}">${champHTML('div-q', 1, `${etape} : chiffre du quotient`, place(2, colonneQuotient(n, i)))}<span class="div-produit"${attribut('style', place(produit, `${debut} / ${fin}`))}><span class="div-moins" aria-hidden="true">−</span>${champHTML('div-p', 2, `${etape} : nombre à soustraire`)}</span>${champHTML('div-r', 2, `${etape} : reste`, place(reste, `${debut} / ${fin}`))}${i < total - 1 ? champHTML('div-b', 1, `${etape} : chiffre abaissé`, place(reste, c + 2)) : VIDE}</div>`;
}

/* ---------- Clavier natif ----------
   Le clavier qui s'ouvre rétrécit la partie visible : la case active y reste (#801, critère
   10). L'écouteur vit sur `window.visualViewport`, hors de l'écran : un seul pour toutes les
   potences, et il se retire seul quand il n'y en a plus. */
let surRedimension: (() => void) | null = null;
function surveillerClavier(): void {
	if (surRedimension) return;
	const f = (): void => {
		if (!document.querySelector('.div-potence:not(.div-potence--papier)')) {
			oublierClavier();
			return;
		}
		const actif = document.activeElement;
		if (actif instanceof HTMLInputElement && actif.classList.contains('div-case'))
			garderCaseVisible(actif);
	};
	surRedimension = f;
	window.visualViewport?.addEventListener('resize', f);
}
/** Retire l'écouteur du clavier natif (sortie d'un écran à potence). */
export function oublierClavier(): void {
	if (!surRedimension) return;
	window.visualViewport?.removeEventListener('resize', surRedimension);
	surRedimension = null;
}

/* ---------- Saisie ---------- */

/* La classe d'une case dit son champ (cf. `champHTML`). */
const CHAMP_PAR_CLASSE: readonly (readonly [string, Champ])[] = [
	['div-q', 'q'],
	['div-p', 'p'],
	['div-r', 'r'],
	['div-b', 'b'],
];
const CHAMPS: readonly Champ[] = ['q', 'p', 'r', 'b'];

function champDe(t: HTMLInputElement): { i: number; champ: Champ } {
	const i = Number(t.closest<HTMLElement>('.div-etape')?.dataset.etape ?? 0);
	const champ = CHAMP_PAR_CLASSE.find(([classe]) => t.classList.contains(classe))?.[1] ?? 'b';
	return { i, champ };
}

/** Branche les gestes d'une potence rendue par `potenceHTML`. */
export function brancherPotence(
	racine: HTMLElement,
	d: Division,
	options: OptionsPotence = {},
): Potence {
	// Nombre de chiffres pris pour le premier dividende partiel ; `null` tant que rien n'est choisi.
	let k: number | null = null;
	let fige = false;

	const caseDe = (i: number, champ: Champ): HTMLInputElement | null =>
		racine.querySelector<HTMLInputElement>(`.div-etape[data-etape="${i}"] .div-${champ}`);
	const valeur = (i: number, champ: Champ): string => caseDe(i, champ)?.value.trim() ?? '';
	const chiffres = (): HTMLButtonElement[] => [
		...racine.querySelectorAll<HTMLButtonElement>('.div-chiffre'),
	];
	const etapeVisible = (i: number): boolean =>
		racine.querySelector(`.div-etape[data-etape="${i}"]`) !== null;
	const ajouterEtape = (i: number): void => {
		if (k !== null) racine.insertAdjacentHTML('beforeend', etapeHTML(d, k, i).balisage);
	};

	/* La potence telle que l'enfant l'a remplie (les étapes pas encore apparues sont vides). */
	function saisie(): SaisieDivision {
		if (k === null) return { k: null, etapes: [] };
		const total = nombreEtapes(d.dividende, k);
		const etapes = Array.from({ length: total }, (_, i): EtapeSaisie => {
			const e = { q: valeur(i, 'q'), p: valeur(i, 'p'), r: valeur(i, 'r') };
			return i < total - 1 ? { ...e, b: valeur(i, 'b') } : e;
		});
		return { k, etapes };
	}

	/* `nouveau` chiffres pris (0 : aucun) ; les étapes repartent de zéro. */
	function prendre(nouveau: number): void {
		k = nouveau || null;
		racine.querySelectorAll('.div-etape').forEach((e) => e.remove());
		chiffres().forEach((b, j) => {
			const pris = j < nouveau;
			b.classList.toggle('est-pris', pris);
			b.setAttribute('aria-pressed', String(pris));
		});
		ajouterEtape(0);
	}

	/* Choix du premier dividende partiel. Modifiable tant que le premier chiffre du quotient
	   est vide ; l'étape 0 est alors redessinée pour la nouvelle colonne, avec ce qui y était
	   déjà écrit. */
	function choisirPremier(nouveau: number): void {
		if (fige || valeur(0, 'q') !== '' || nouveau === k) return;
		const garde = { p: valeur(0, 'p'), r: valeur(0, 'r'), b: valeur(0, 'b') };
		prendre(nouveau);
		for (const champ of ['p', 'r', 'b'] as const) {
			const c = caseDe(0, champ);
			if (c) c.value = garde[champ];
		}
		caseDe(0, 'q')?.focus();
		options.onChange?.();
	}

	/* Les chiffres du dividende ne se touchent plus dès que le premier chiffre du quotient est
	   écrit (le choix est fait), et redeviennent touchables s'il est effacé. */
	function majChiffres(): void {
		const verrou = valeur(0, 'q') !== '';
		for (const b of chiffres()) b.disabled = verrou;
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
		options.onChange?.();
		if (revelerSuivante(i)) {
			caseDe(i + 1, 'q')?.focus();
			return;
		}
		if (propre.length >= longueurAttendue(i, champ)) caseSuivante(t)?.focus();
	}

	/* L'étape i + 1 apparaît quand l'étape i est remplie : chiffre du quotient, produit, reste
	   et chiffre abaissé — ou, pour un 0 au quotient, le seul chiffre abaissé (la ligne
	   « 0 × d = 0 » est facultative). Renvoie vrai si une étape est apparue. */
	function revelerSuivante(i: number): boolean {
		if (k === null || i + 1 >= nombreEtapes(d.dividende, k) || etapeVisible(i + 1)) return false;
		const remplie =
			valeur(i, 'q') !== '' &&
			valeur(i, 'b') !== '' &&
			(valeur(i, 'q') === '0' || (valeur(i, 'p') !== '' && valeur(i, 'r') !== ''));
		if (!remplie) return false;
		ajouterEtape(i + 1);
		return true;
	}

	/* Combien de chiffres attendre dans une case avant de passer à la suivante, calculé sur
	   les valeurs de l'ENFANT (son partiel, son chiffre du quotient) : un reste de 12 sur son
	   calcul doit pouvoir s'écrire en entier, même si ce n'est pas le reste juste. */
	function longueurAttendue(i: number, champ: Champ): number {
		if (champ === 'q' || champ === 'b') return 1;
		const chiffre = Number(valeur(i, 'q'));
		if (valeur(i, 'q') === '') return 2;
		if (champ === 'p') return String(chiffre * d.diviseur).length;
		const partiel = partielsSaisis(d.dividende, d.diviseur, saisie())[i];
		const produit = valeur(i, 'p') === '' ? chiffre * d.diviseur : Number(valeur(i, 'p'));
		const reste = partiel - produit;
		return reste >= 0 ? String(reste).length : 2;
	}

	/* La case qui suit `t` dans l'ordre du calcul. Après un 0 au quotient, le chiffre abaissé :
	   la ligne « 0 × d = 0 » reste facultative (on peut toujours la toucher). */
	function caseSuivante(t: HTMLInputElement): HTMLInputElement | null {
		const { i, champ } = champDe(t);
		const ordre: readonly Champ[] =
			champ === 'q' && valeur(i, 'q') === '0' ? ['b'] : CHAMPS.slice(CHAMPS.indexOf(champ) + 1);
		for (const c of ordre) {
			const el = caseDe(i, c);
			if (el) return el;
		}
		return caseDe(i + 1, 'q');
	}

	/* La première case vide que le calcul attend (#816, critère 17). La ligne « 0 × d = 0 »
	   n'est facultative qu'entièrement vide : commencée, elle est corrigée comme les autres, donc
	   ce qui y manque est attendu. */
	function caseAttendue(): HTMLInputElement | undefined {
		return [...racine.querySelectorAll<HTMLInputElement>('.div-case')].find((c) => {
			const { i, champ } = champDe(c);
			const facultative =
				(champ === 'p' || champ === 'r') &&
				valeur(i, 'q') === '0' &&
				valeur(i, 'p') === '' &&
				valeur(i, 'r') === '';
			return c.value.trim() === '' && !facultative;
		});
	}

	function vider(): void {
		prendre(0);
		majChiffres();
	}

	function poser(s: SaisieDivision): void {
		vider();
		if (s.k === null) return;
		prendre(s.k);
		s.etapes.forEach((e, i) => {
			if (!etapeVisible(i) && CHAMPS.some((c) => e[c])) ajouterEtape(i);
			for (const c of CHAMPS) {
				const el = caseDe(i, c);
				if (el) el.value = e[c] ?? '';
			}
			revelerSuivante(i);
		});
		majChiffres();
	}

	/* `.wrong` sur la case fautive de chaque erreur (le premier nombre : ses chiffres pris) ;
	   toutes les cases en `.correct` sur une potence juste. Une case qui suit une erreur dans
	   la même étape n'est pas jugée : elle ne prend aucune marque. */
	function marquer(c: CorrectionDivision): void {
		for (const e of c.erreurs) {
			const cibles =
				e.champ === 'k'
					? [...racine.querySelectorAll<HTMLElement>('.div-chiffre.est-pris')]
					: [caseDe(e.etape, e.champ)].filter((x): x is HTMLInputElement => x !== null);
			for (const el of cibles) {
				el.classList.add('wrong');
				el.setAttribute('aria-invalid', 'true');
			}
		}
		if (c.juste) racine.querySelectorAll('.div-case').forEach((x) => x.classList.add('correct'));
	}

	racine.addEventListener('click', (e) => {
		const bouton = (e.target as Element).closest<HTMLButtonElement>('.div-chiffre');
		if (bouton) choisirPremier(Number(bouton.dataset.j) + 1);
	});
	racine.addEventListener('input', (e) => {
		const t = e.target;
		if (t instanceof HTMLInputElement && t.classList.contains('div-case')) surSaisie(t);
	});
	racine.addEventListener('keydown', (e) => {
		const t = e.target;
		if (e.key !== 'Enter' || !(t instanceof HTMLInputElement)) return;
		e.preventDefault();
		// L'écran hôte valide lui aussi sur Entrée (révision, bilan) : il trancherait la
		// question dès la première case.
		e.stopPropagation();
		if (fige) return;
		const suivante = caseSuivante(t);
		if (suivante) suivante.focus();
		else
			options.onFin?.(
				k !== null && etapeVisible(nombreEtapes(d.dividende, k) - 1) && !caseAttendue(),
			);
	});
	racine.addEventListener('focusin', (e) => {
		if (e.target instanceof HTMLInputElement) garderCaseVisible(e.target);
	});
	surveillerClavier();

	return {
		racine,
		saisie,
		viser: () => {
			const premiere = racine.querySelector<HTMLInputElement>('.div-case');
			(caseAttendue() ?? premiere ?? chiffres()[0])?.focus();
		},
		vider,
		poser,
		figer: () => {
			fige = true;
		},
		marquer,
	};
}

/* ---------- Correction ---------- */

/** Le bilan à poser SOUS la potence : « À revoir » et un message par erreur, ou « juste » ;
    puis l'égalité de la division, toujours aux valeurs justes (#801, critère 8). C'est la
    seule région live du verdict ; `muet` la retire quand l'écran en pose plusieurs d'un coup
    (bilan envoyé). `suite` ferme le bloc (lien d'étayage). */
export function blocCorrection(
	c: CorrectionDivision,
	{ suite = VIDE, muet = false }: { suite?: SafeHtml; muet?: boolean } = {},
): HTMLElement {
	const egalite = html`<p class="div-egalite">${c.juste ? VIDE : html`<span>La bonne réponse : </span>`}<strong>${c.egalite}</strong></p>`;
	let bloc: HTMLElement;
	if (c.juste) {
		bloc = document.createElement('div');
		bloc.className = 'div-reussite';
		bloc.setAttribute('role', 'status');
		bloc.innerHTML =
			html`<p class="div-reussite-titre">${icon('check')}<span>Ta division est juste.</span></p>${egalite}`.balisage;
	} else {
		bloc = blocARevoir(
			c.erreurs.map((e) => e.message),
			html`${egalite}${suite}`,
			'div-revoir',
		);
	}
	if (muet) bloc.removeAttribute('role');
	return bloc;
}
