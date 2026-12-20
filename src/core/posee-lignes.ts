/* ============================================================
   Les LIGNES d'une multiplication posée CM1 (#800) — logique pure.
   ------------------------------------------------------------
   Au CM1, on multiplie par un nombre de 1 à 3 chiffres. La méthode de la classe (arbitrage
   mainteneur du 18/12/2026) :
   - une ligne par chiffre NON NUL du multiplicateur, des unités vers les centaines ;
   - un 0 du multiplicateur ne donne PAS de ligne de zéros : la ligne suivante est décalée
     d'autant de rangs (389 × 804 : deux lignes, la seconde décalée de deux rangs) ;
   - les zéros de décalage sont ÉCRITS par l'enfant (au CE2, la grille les fournit), pour
     qu'un oubli de décalage se voie.

   Ce module dit ce que vaut chaque ligne (`lignesMultiplication`), puis lit une grille
   remplie pour nommer la ligne fautive en mots d'enfant (`diagnostiquerMultiplication`,
   critère 6 : jamais « produit partiel »). Il ne connaît ni le DOM ni la disposition de la
   grille : `core/items.ts` (disposition) et `core/erreur-representation.ts` (journal
   encadrant) s'appuient sur lui, pas l'inverse.
   ============================================================ */

/** Une ligne d'une multiplication posée CM1 : le multiplicande multiplié par UN chiffre non
    nul du multiplicateur, décalé du rang de ce chiffre. */
export interface LigneMultiplication {
	/** Chiffre NON NUL du multiplicateur par lequel on multiplie. */
	chiffre: number;
	/** Rang de ce chiffre dans le multiplicateur : 0 = unités, 1 = dizaines, 2 = centaines. */
	rang: number;
	/** Ce que la ligne écrit : a × chiffre, suivi de `rang` zéros (389 × 804, chiffre 8 → « 311200 »). */
	attendue: string;
	/** Nom de la ligne dans une phrase : « la ligne de 389 × 8 ». */
	libelle: string;
	/** Repère de marge, dans la colonne du signe : « ×4 », « ×30 », « ×800 ». */
	marque: string;
	/** Un 0 du multiplicateur est sauté juste en dessous de ce rang (389 × 804 : vrai pour la
	    ligne du 8, dont le décalage de deux rangs vient du 0 des dizaines). */
	apresZeroSaute: boolean;
}

/** Nom d'une ligne sans article : « ligne de 389 × 8 » (marque lue au lecteur d'écran,
    énoncé du journal encadrant). Espaces ordinaires : le même texte sert à l'écran, à
    l'oreille et dans le journal. */
export function nomLigne(a: number, chiffre: number): string {
	return `ligne de ${a} × ${chiffre}`;
}

/** Les lignes d'une multiplication posée CM1, de haut en bas (l'ordre d'écriture : unités,
    puis dizaines, puis centaines). Aucune ligne pour un 0 du multiplicateur. */
export function lignesMultiplication(a: number, b: number): LigneMultiplication[] {
	const chiffresB = String(b).split('').reverse().map(Number);
	const lignes: LigneMultiplication[] = [];
	chiffresB.forEach((chiffre, rang) => {
		if (chiffre === 0) return;
		lignes.push({
			chiffre,
			rang,
			attendue: String(a * chiffre) + '0'.repeat(rang),
			libelle: `la ${nomLigne(a, chiffre)}`,
			marque: `×${chiffre * 10 ** rang}`,
			apresZeroSaute: rang > 0 && chiffresB[rang - 1] === 0,
		});
	});
	return lignes;
}

/* ---------- Lire une grille remplie ---------- */

/** Ce que l'enfant a écrit dans la grille : une liste de cases par ligne, de gauche à
    droite (`''` pour une case vide, même longueur que `attendue`), et les cases du
    résultat. Quand il n'y a qu'une ligne, la rangée du résultat EST la ligne : ses cases
    vont dans `lignes[0]` et `resultat` est ignoré. */
export interface SaisieMultiplication {
	lignes: string[][];
	resultat: string[];
}

/** Découpe les cases d'une grille CM1, lues dans l'ordre de la grille (de haut en bas, de
    gauche à droite, sans les retenues), en lignes et résultat. C'est l'ordre dans lequel
    `dispositionPosee` (variante CM1) émet ses cases à trouver : chaque ligne, puis le
    résultat s'il y a au moins deux lignes. */
export function decouperSaisieMultiplication(
	a: number,
	b: number,
	cases: readonly string[],
): SaisieMultiplication {
	const lignes = lignesMultiplication(a, b);
	let i = 0;
	const prendre = (n: number): string[] => {
		const morceau = Array.from({ length: n }, (_, k) => (cases[i + k] ?? '').trim());
		i += n;
		return morceau;
	};
	const saisies = lignes.map((l) => prendre(l.attendue.length));
	const resultat = lignes.length >= 2 ? prendre(String(a * b).length) : [];
	return { lignes: saisies, resultat };
}

export type NatureLigne = 'decalage' | 'calcul' | 'vide';

/** Une ligne fausse, et ce qu'on en dit à l'enfant. */
export interface DiagnosticLigne {
	libelle: string;
	nature: NatureLigne;
	/** Chiffres écrits (cases vides omises), « (vide) » si aucun. */
	donnee: string;
	attendue: string;
	message: string;
}

export interface DiagnosticMultiplication {
	/** Lignes FAUSSES seulement, dans l'ordre des lignes. */
	lignes: DiagnosticLigne[];
	/** L'addition des lignes, si elle est fausse (deux lignes ou plus seulement). */
	addition?: { donnee: string; attendue: string; message: string };
}

const VIDE = '(vide)';

/* Ajout au message de décalage quand la ligne vient juste après un 0 sauté : c'est LE cas
   où l'enfant décale d'un rang seulement (31120 au lieu de 311200). */
const RAPPEL_ZERO_SAUTE =
	" Quand un chiffre est 0, on n'écrit pas de ligne : on décale la suivante d'un rang de plus.";

const NOMBRES_ZEROS = ['', 'un zéro', 'deux zéros', 'trois zéros'];

function majuscule(s: string): string {
	return s.charAt(0).toUpperCase() + s.slice(1);
}

/* Les chiffres écrits, cases vides omises. */
function chiffresEcrits(cases: readonly string[]): string {
	return cases.filter((c) => c !== '').join('');
}

/* Valeur d'une rangée lue EN COLONNES : chaque case vaut son chiffre à son rang, une case
   vide vaut 0 à son rang (« 3 1 1 2 _ _ » vaut 311 200, pas 3 112). Une case qui n'est
   pas un chiffre compte 0 : la saisie illisible est refusée avant la correction. */
function valeurEnColonnes(cases: readonly string[]): number {
	return cases.reduce((total, c, k) => {
		const chiffre = /^\d$/.test(c) ? Number(c) : 0;
		return total + chiffre * 10 ** (cases.length - 1 - k);
	}, 0);
}

function diagnostiquerLigne(
	ligne: LigneMultiplication,
	cases: readonly string[],
): DiagnosticLigne | undefined {
	const attendus = ligne.attendue.split('');
	const juste =
		cases.length === attendus.length && attendus.every((c, k) => (cases[k] ?? '') === c);
	if (juste) return undefined;
	const libelle = ligne.libelle;
	const base = { libelle, attendue: ligne.attendue };
	if (cases.every((c) => c === '')) {
		return {
			...base,
			nature: 'vide',
			donnee: VIDE,
			message: `${majuscule(libelle)} n'est pas remplie.`,
		};
	}
	const donnee = chiffresEcrits(cases) || VIDE;
	const fin = ligne.rang > 0 ? cases.slice(-ligne.rang) : [];
	if (ligne.rang > 0 && (fin.length < ligne.rang || fin.some((c) => c !== '0'))) {
		const zeros = NOMBRES_ZEROS[ligne.rang] ?? `${ligne.rang} zéros`;
		return {
			...base,
			nature: 'decalage',
			donnee,
			message:
				`${majuscule(libelle)} n'est pas bien décalée : elle doit finir par ${zeros}.` +
				(ligne.apresZeroSaute ? RAPPEL_ZERO_SAUTE : ''),
		};
	}
	return {
		...base,
		nature: 'calcul',
		donnee,
		message: `Vérifie ${libelle} : il y a une erreur de calcul.`,
	};
}

/** Lit une grille CM1 remplie et dit ce qui est faux, ligne par ligne puis l'addition.
    Une grille entièrement vide n'a pas été tentée : rien à signaler. Une addition qui
    additionne correctement des lignes fausses n'est pas une erreur d'addition — l'erreur
    vient de la ligne, elle ne compte qu'une fois. */
export function diagnostiquerMultiplication(
	a: number,
	b: number,
	saisie: SaisieMultiplication,
): DiagnosticMultiplication {
	const lignes = lignesMultiplication(a, b);
	const cases = lignes.map((l, i) => saisie.lignes[i] ?? Array<string>(l.attendue.length).fill(''));
	const resultat = lignes.length >= 2 ? saisie.resultat : [];
	const rien = [...cases.flat(), ...resultat].every((c) => c === '');
	if (rien) return { lignes: [] };

	const fausses = lignes.flatMap((l, i) => diagnostiquerLigne(l, cases[i]) ?? []);
	if (lignes.length < 2) return { lignes: fausses };

	const attendue = String(a * b);
	const resultatJuste =
		resultat.length === attendue.length && attendue.split('').every((c, k) => resultat[k] === c);
	if (resultatJuste) return { lignes: fausses };
	if (resultat.every((c) => c === '')) {
		return {
			lignes: fausses,
			addition: { donnee: VIDE, attendue, message: "Il reste l'addition des lignes à faire." },
		};
	}
	const sommeDesLignes = cases.reduce((s, c) => s + valeurEnColonnes(c), 0);
	if (valeurEnColonnes(resultat) === sommeDesLignes) return { lignes: fausses };
	return {
		lignes: fausses,
		addition: {
			donnee: chiffresEcrits(resultat) || VIDE,
			attendue,
			message: fausses.length
				? "Il y a une erreur dans l'addition des lignes."
				: "Tes lignes sont justes. Il y a une erreur dans l'addition.",
		},
	};
}
