/* ============================================================
   Division posée CM1 (#801) : la potence, version longue, diviseur à un chiffre.
   ------------------------------------------------------------
   Module PUR (aucun DOM) : la résolution attendue, et la correction d'une potence remplie
   par l'enfant. Le rendu vit dans `ui/lecon-division-posee.ts` (écran) et dans
   `core/items.ts` (papier), qui lisent tous deux la géométrie exportée plus bas.

   Version longue (décision du mainteneur, 18/12/2026) : à chaque étape, l'enfant écrit le
   chiffre du quotient, le produit, la soustraction, puis abaisse le chiffre suivant. Il
   choisit lui-même le premier dividende partiel (`k`, nombre de chiffres pris), parce que
   c'est une erreur fréquente qui serait invisible si la grille l'imposait (critère 3).

   La correction juge chaque étape sur les valeurs de L'ENFANT (critère 6) : le partiel de
   l'étape i se forme avec son reste et son chiffre abaissé, si bien qu'une erreur de reste
   ne fait pas marquer fausses toutes les étapes suivantes. Une étape porte au plus une
   erreur. Zéro au quotient (critère 5, décision du 20/12/2026) : le 0 est exigé, la ligne
   « 0 × d = 0 » et sa soustraction sont facultatives ; écrites, elles sont vérifiées.

   Les messages sont des FORMES dont les valeurs viennent de la saisie de l'enfant ; le
   journal encadrant (#391, critère 9) en reçoit une entrée par étape fautive.
   ============================================================ */
import { formatNombre } from './nombres';

/** Une étape de la potence juste. */
export interface EtapeAttendue {
	partiel: number; // dividende partiel de l'étape
	q: number; // chiffre du quotient
	p: number; // q × v
	r: number; // partiel − p
	b?: number; // chiffre abaissé ; absent à la dernière étape
}

/** La potence juste d'une division : premier dividende partiel (en chiffres), étapes,
    quotient et reste. */
export interface ResolutionDivision {
	k: number;
	etapes: EtapeAttendue[];
	quotient: number;
	reste: number;
}

/** Ce que l'enfant a écrit dans une étape. Chaîne vide : case laissée vide. `b` est absent
    à la dernière étape (rien à abaisser). */
export interface EtapeSaisie {
	q: string;
	p: string;
	r: string;
	b?: string;
}

/** La potence telle que l'enfant l'a remplie. `k` : nombre de chiffres pris pour le premier
    dividende partiel, `null` tant qu'il n'a rien choisi. */
export interface SaisieDivision {
	k: number | null;
	etapes: EtapeSaisie[];
}

/** Nature d'une erreur de potence (critère 7). */
export type NatureDivision =
	| 'premier-court'
	| 'premier-long'
	| 'zero-oublie'
	| 'quotient-grand'
	| 'quotient-petit'
	| 'produit'
	| 'soustraction'
	| 'abaisse-faux'
	| 'inacheve';

/** Case d'une étape ; `k` désigne le choix du premier dividende partiel. */
export type ChampDivision = 'k' | 'q' | 'p' | 'r' | 'b';

/** Une erreur de potence : l'étape fautive, sa case, sa nature, le message à l'enfant et
    l'entrée du journal encadrant. */
export interface ErreurDivision {
	etape: number; // indice de l'étape (0 pour le premier dividende partiel)
	champ: ChampDivision;
	nature: NatureDivision;
	message: string;
	journal: { text: string; donnee: string; attendue: string };
}

/** Verdict d'une potence. `egalite` porte TOUJOURS les valeurs justes (critère 8). */
export interface CorrectionDivision {
	juste: boolean;
	erreurs: ErreurDivision[];
	egalite: string;
}

/** Ce que le journal écrit pour une case laissée vide. */
export const VIDE_JOURNAL = '(vide)';

const chiffresDe = (D: number): number[] => String(D).split('').map(Number);

/** Nombre formé des `k` premiers chiffres de `D`. */
const prefixe = (D: number, k: number): number => Number(String(D).slice(0, k));

/** Le premier dividende partiel correct, en nombre de chiffres : le plus court début du
    dividende dans lequel le diviseur tient déjà (618 ÷ 3 → 1, 2 405 ÷ 4 → 2). Tout le dividende
    s'il n'y en a pas de plus court. */
export function premierPartiel(D: number, v: number): number {
	const n = String(D).length;
	for (let k = 1; k <= n; k++) if (prefixe(D, k) >= v) return k;
	return n;
}

/** Nombre d'étapes d'une potence dont le premier dividende partiel a `k` chiffres : une par
    chiffre du dividende à partir du k-ième. */
export function nombreEtapes(D: number, k: number): number {
	return String(D).length - k + 1;
}

/** La potence juste de `D ÷ v`. */
export function resolutionDivision(D: number, v: number): ResolutionDivision {
	const chiffres = chiffresDe(D);
	const k = premierPartiel(D, v);
	const total = nombreEtapes(D, k);
	const etapes: EtapeAttendue[] = [];
	let partiel = prefixe(D, k);
	for (let i = 0; i < total; i++) {
		const q = Math.floor(partiel / v);
		const p = q * v;
		const r = partiel - p;
		if (i === total - 1) {
			etapes.push({ partiel, q, p, r });
		} else {
			const b = chiffres[k + i];
			etapes.push({ partiel, q, p, r, b });
			partiel = r * 10 + b;
		}
	}
	return { k, etapes, quotient: Math.floor(D / v), reste: D % v };
}

/** L'opération, telle que le journal et l'écran la nomment (« 618 ÷ 3 »). */
export function operationDivision(D: number, v: number): string {
	return `${formatNombre(D)} ÷ ${v}`;
}

/** L'égalité de la division euclidienne, aux valeurs justes (critère 8, eduscol, « Le
    calcul en ligne au cycle 3 ») : « 618 = 3 × 206 + 0 ». */
export function egaliteDivision(D: number, v: number): string {
	return `${formatNombre(D)} = ${v} × ${formatNombre(Math.floor(D / v))} + ${D % v}`;
}

/* ---------- Correction ---------- */

/** Une case lue : un entier, ou `null` si elle est vide. Une saisie qui n'est pas faite de
    chiffres compte comme vide : l'écran n'en laisse passer aucune (il ne garde que les
    chiffres tapés), et une case illisible ne doit pas produire un « tu as écrit » absurde. */
function lire(s: string | undefined): number | null {
	const t = (s ?? '').trim();
	return /^\d+$/.test(t) ? Number(t) : null;
}

const ORDRE_CHAMPS: readonly ('q' | 'p' | 'r' | 'b')[] = ['q', 'p', 'r', 'b'];

/* Ce que la potence de l'enfant forme, étape par étape : le partiel de chaque étape, puis
   le quotient et le reste écrits. Le partiel suivant se forme avec SES valeurs ; une case
   vide ou illisible y est remplacée par la valeur juste calculée sur ses propres données
   (`P − q × v`, chiffre suivant du dividende ; `⌊P ÷ v⌋` pour un chiffre du quotient
   manquant), pour que l'erreur ne se propage pas. Un 0 au quotient sans produit ni reste
   écrits, c'est la ligne facultative non écrite : le reste vaut alors le partiel. */
function lectureSaisie(
	D: number,
	v: number,
	k: number,
	etapes: readonly EtapeSaisie[],
): { partiels: number[]; quotient: number; reste: number } {
	const chiffres = chiffresDe(D);
	const partiels: number[] = [];
	const qs: number[] = [];
	let P = prefixe(D, k);
	let reste = 0;
	etapes.forEach((e, i) => {
		partiels.push(P);
		const pLu = lire(e.p);
		const rLu = lire(e.r);
		const q = lire(e.q) ?? Math.floor(P / v);
		const ligneZeroAbsente = q === 0 && pLu === null && rLu === null;
		const r = ligneZeroAbsente ? P : (rLu ?? P - q * v);
		qs.push(q);
		if (i === etapes.length - 1) reste = r;
		else P = r * 10 + (lire(e.b) ?? chiffres[k + i]);
	});
	return { partiels, quotient: Number(qs.join('')), reste };
}

/** Les dividendes partiels que forme la potence de l'enfant, un par étape (vide tant que
    `k` n'est pas choisi). L'écran s'en sert pour savoir combien de chiffres attendre dans
    une case avant de passer à la suivante, sur SES valeurs : ce qu'il calcule, pas la
    solution. */
export function partielsSaisis(D: number, v: number, saisie: SaisieDivision): number[] {
	if (saisie.k === null) return [];
	return lectureSaisie(D, v, saisie.k, saisie.etapes).partiels;
}

/** Correction de la potence de `D ÷ v` remplie par l'enfant. Règles et messages : contrat
    de #801 (§ 3), rappelés au fil du code. */
export function corrigerDivision(D: number, v: number, saisie: SaisieDivision): CorrectionDivision {
	const solution = resolutionDivision(D, v);
	const egalite = egaliteDivision(D, v);
	const op = operationDivision(D, v);
	const { k } = saisie;
	// Non tentée : rien choisi. L'écran ne fait apparaître aucune case avant ce choix ; il n'y
	// a donc rien à juger, et rien à journaliser (une non-réponse n'est pas une erreur).
	if (k === null) return { juste: false, erreurs: [], egalite };
	// Copie non nullable, pour les fonctions internes (déclarées, donc non rétrécies).
	const pris: number = k;

	const chiffres = chiffresDe(D);
	const total = nombreEtapes(D, k);
	const etapes: EtapeSaisie[] = Array.from(
		{ length: total },
		(_, i) => saisie.etapes[i] ?? { q: '', p: '', r: '', ...(i < total - 1 ? { b: '' } : {}) },
	);
	const vide = (i: number, champ: 'q' | 'p' | 'r' | 'b'): boolean =>
		lire(etapes[i]?.[champ]) === null;
	/* Tout ce qui suit `champ` (lui compris), dans cette étape et les suivantes, est vide :
	   l'enfant s'est arrêté là. */
	const resteVide = (i: number, champ: 'q' | 'p' | 'r' | 'b'): boolean => {
		for (let j = i; j < total; j++) {
			const depuis = j === i ? ORDRE_CHAMPS.indexOf(champ) : 0;
			for (const c of ORDRE_CHAMPS.slice(depuis)) if (!vide(j, c)) return false;
		}
		return true;
	};

	const erreurs: ErreurDivision[] = [];
	const ajouter = (
		etape: number,
		champ: ChampDivision,
		nature: NatureDivision,
		message: string,
		journal: [string, string, string],
	): void => {
		const [quoi, donnee, attendue] = journal;
		erreurs.push({
			etape,
			champ,
			nature,
			message,
			journal: { text: `${op} : ${quoi}`, donnee, attendue },
		});
	};
	/* Division laissée en plan : signalée UNE fois, et seulement si aucune erreur ne précède
	   (des cases vides après une erreur ne disent rien de plus que l'erreur d'origine). */
	const inacheve = (i: number, champ: ChampDivision, message: string): void => {
		if (erreurs.length) return;
		ajouter(i, champ, 'inacheve', message, [
			'division pas finie',
			VIDE_JOURNAL,
			formatNombre(solution.quotient),
		]);
	};
	const derniere = (i: number): boolean => i === total - 1;
	const messageFin = (i: number): string =>
		derniere(i) ? 'Il reste une étape à finir.' : 'Il reste des étapes à finir.';

	/* ---- Premier dividende partiel (critère 3) ---- */
	const P0 = prefixe(D, k);
	const bonP0 = prefixe(D, solution.k);
	let premierFaux = false;
	if (k < solution.k) {
		premierFaux = true;
		ajouter(
			0,
			'k',
			'premier-court',
			`${P0} est plus petit que ${v} : ${v} ne tient pas encore dans ${P0}. Prends un chiffre de plus.`,
			['premier nombre à diviser', formatNombre(P0), formatNombre(bonP0)],
		);
	} else if (k > solution.k) {
		premierFaux = true;
		ajouter(0, 'k', 'premier-long', `Tu peux commencer plus tôt : ${v} tient déjà dans ${bonP0}.`, [
			'premier nombre à diviser',
			formatNombre(P0),
			formatNombre(bonP0),
		]);
	}

	/* ---- Les étapes, chacune sur le partiel que l'enfant a obtenu ---- */
	const lu = lectureSaisie(D, v, k, etapes);
	let arret = false;
	for (let i = 0; i < total && !arret; i++) {
		const e = etapes[i];
		// L'étape 0 d'un premier partiel mal choisi n'est pas jugée plus loin : son erreur est
		// celle du choix (une étape, une erreur), et son chiffre du quotient pourrait même ne
		// pas tenir en un chiffre (61 ÷ 3).
		if (i === 0 && premierFaux) continue;
		arret = jugerEtape(i, lu.partiels[i], lire(e.q), lire(e.p), lire(e.r), lire(e.b));
	}

	const juste =
		erreurs.length === 0 && lu.quotient === solution.quotient && lu.reste === solution.reste;
	return { juste, erreurs, egalite };

	/* Juge l'étape `i` (partiel `Pi` de l'enfant) et ajoute au plus UNE erreur. Renvoie vrai
	   quand la suite ne doit plus être jugée (division laissée en plan à cet endroit). */
	function jugerEtape(
		i: number,
		Pi: number,
		q: number | null,
		p: number | null,
		r: number | null,
		b: number | null,
	): boolean {
		/* 1-4. Le chiffre du quotient. */
		if (q === null) {
			if (resteVide(i, 'q')) {
				inacheve(i, 'q', messageFin(i));
				return true;
			}
			// La suite est écrite : ce chiffre manquant est une erreur à part entière de cette
			// étape, pas une division laissée en plan — elle compte même après une autre erreur.
			if (Pi < v) zeroOublie(i, Pi, VIDE_JOURNAL);
			else
				ajouter(i, 'q', 'inacheve', 'Il manque un chiffre au quotient.', [
					'division pas finie',
					VIDE_JOURNAL,
					formatNombre(solution.quotient),
				]);
			return false;
		}
		if (Pi < v && q !== 0) {
			zeroOublie(i, Pi, String(q));
			return false;
		}
		if (q * v > Pi) {
			ajouter(
				i,
				'q',
				'quotient-grand',
				`${q} × ${v} = ${q * v}, c'est plus grand que ${Pi}. Cherche un chiffre plus petit.`,
				[`chiffre du quotient pour ${Pi}`, String(q), String(Math.floor(Pi / v))],
			);
			return false;
		}
		// Un partiel de dix fois le diviseur ou plus ne vient que d'une erreur plus haut : aucun
		// chiffre ne suffit, et le compter ici ferait payer deux fois la même erreur (critère 6).
		if (Pi - q * v >= v && Pi < 10 * v) {
			const reste = Pi - q * v;
			ajouter(
				i,
				'q',
				'quotient-petit',
				`Après ${Pi} − ${q * v}, il reste ${reste}, et ${v} tient encore dans ${reste} : ton chiffre peut être plus grand.`,
				[`chiffre du quotient pour ${Pi}`, String(q), String(Math.floor(Pi / v))],
			);
			return false;
		}
		/* 5. Le produit — facultatif avec sa soustraction quand le chiffre est 0. */
		const ligneZeroAbsente = q === 0 && p === null && r === null;
		if (!ligneZeroAbsente) {
			if (p === null) {
				if (resteVide(i, 'p')) {
					inacheve(i, 'p', messageFin(i));
					return true;
				}
				ajouter(i, 'p', 'produit', `Écris le résultat de ${q} × ${v}.`, [
					`calcul ${q} × ${v}`,
					VIDE_JOURNAL,
					String(q * v),
				]);
				return false;
			}
			if (p !== q * v) {
				ajouter(i, 'p', 'produit', `Vérifie ${q} × ${v} : tu as écrit ${p}.`, [
					`calcul ${q} × ${v}`,
					String(p),
					String(q * v),
				]);
				return false;
			}
			/* 6. La soustraction, avec le produit de l'enfant (juste à ce stade). */
			if (r === null) {
				if (resteVide(i, 'r')) {
					inacheve(i, 'r', messageFin(i));
					return true;
				}
				ajouter(i, 'r', 'soustraction', `Écris le résultat de ${Pi} − ${p}.`, [
					`soustraction ${Pi} − ${p}`,
					VIDE_JOURNAL,
					String(Pi - p),
				]);
				return false;
			}
			if (r !== Pi - p) {
				ajouter(i, 'r', 'soustraction', `Vérifie ${Pi} − ${p} : tu as écrit ${r}.`, [
					`soustraction ${Pi} − ${p}`,
					String(r),
					String(Pi - p),
				]);
				return false;
			}
		}
		/* 7. Le chiffre abaissé (aucun à la dernière étape). */
		if (derniere(i)) return false;
		const attendu = chiffres[pris + i];
		if (b === null) {
			if (resteVide(i, 'b')) {
				inacheve(i, 'b', `Il reste des chiffres à abaisser : abaisse le ${attendu}.`);
				return true;
			}
			ajouter(i, 'b', 'abaisse-faux', `Abaisse le ${attendu} à côté du reste.`, [
				'chiffre abaissé',
				VIDE_JOURNAL,
				String(attendu),
			]);
			return false;
		}
		if (b !== attendu) {
			ajouter(
				i,
				'b',
				'abaisse-faux',
				`Le chiffre à abaisser est le suivant du dividende : c'est le ${attendu}, pas le ${b}.`,
				['chiffre abaissé', String(b), String(attendu)],
			);
		}
		return false;
	}

	function zeroOublie(i: number, Pi: number, donnee: string): void {
		ajouter(
			i,
			'q',
			'zero-oublie',
			`${Pi} est plus petit que ${v} : ${v} ne tient pas dans ${Pi}. Écris 0 au quotient, puis abaisse le chiffre suivant.`,
			['zéro oublié au quotient', donnee, '0'],
		);
	}
}

/* ---------- La potence en mots (récapitulatif d'un bilan, journal, séance partagée) ---------- */

/** Une division, telle que la porte un item (`Item.division`). */
export interface Division {
	dividende: number;
	diviseur: number;
}

/** Rien d'écrit : aucun premier nombre choisi, ou aucune case remplie. Une potence vide est
    une question non tentée, jamais une réponse fausse (#816, critère 8). */
export function potenceVide(s: SaisieDivision): boolean {
	return (
		s.k === null ||
		s.etapes.every((e) => [e.q, e.p, e.r, e.b].every((c) => (c ?? '').trim() === ''))
	);
}

/** Bonne réponse lisible hors de l'appli : « quotient 52, reste 1 ». */
export function attendueDivision(D: number, v: number): string {
	return `quotient ${formatNombre(Math.floor(D / v))}, reste ${D % v}`;
}

/** Ce que l'enfant a écrit : son quotient chiffre à chiffre (« 052 » reste « 052 ») et son
    dernier reste, « … » pour une case vide. Chaîne vide si rien n'est écrit. Avec `division`,
    un dernier 0 au quotient sans sa ligne « 0 × d = 0 » (facultative) donne le reste qu'il
    laisse, pas un reste manquant : 60 ÷ 3 en forme courte est une réponse complète. */
export function saisieDivisionLisible(s: SaisieDivision, division?: Division): string {
	if (s.k === null || potenceVide(s)) return '';
	const quotient = s.etapes.map((e) => e.q.trim() || '…').join('');
	const fin = s.etapes.at(-1);
	let reste = fin?.r.trim() ?? '';
	if (!reste && division && fin?.q.trim() === '0' && !fin.p.trim()) {
		const { dividende, diviseur } = division;
		if (s.etapes.length === nombreEtapes(dividende, s.k))
			reste = String(partielsSaisis(dividende, diviseur, s).at(-1));
	}
	return `quotient ${quotient}, reste ${reste || '…'}`;
}

/* ---------- Géométrie de la potence (écran et papier) ----------
   Une seule grille CSS, colonnes : les n chiffres du dividende, la barre verticale, puis les
   colonnes du quotient (une par étape, jamais plus que n). Rangée 1 : dividende et diviseur ;
   rangée 2 : quotient, et produit de la première étape ; l'étape i occupe les rangées
   2 + 2i (produit) et 3 + 2i (reste, chiffre abaissé). Indices de grille CSS (à partir de 1). */

/** Colonne (0 = premier chiffre du dividende) du dernier chiffre du partiel de l'étape `i`. */
export const colonnePartiel = (k: number, i: number): number => k - 1 + i;

/** Placement CSS d'un nombre d'au plus deux chiffres (produit ou reste) aligné à droite sous
    la colonne `c` : `grid-column` de début et de fin. */
export function colonnesNombre(c: number): { debut: number; fin: number } {
	return { debut: Math.max(0, c - 1) + 1, fin: c + 2 };
}

/** Rangées CSS de l'étape `i` : produit, puis reste et chiffre abaissé. */
export const rangeesEtape = (i: number): { produit: number; reste: number } => ({
	produit: 2 + 2 * i,
	reste: 3 + 2 * i,
});

/** Colonne CSS de la barre verticale, et de la i-ième case du quotient, pour un dividende de
    `n` chiffres. */
export const colonneBarre = (n: number): number => n + 1;
export const colonneQuotient = (n: number, i: number): number => n + 2 + i;
