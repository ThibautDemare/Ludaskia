/* ============================================================
   Grandeurs et mesures — Le périmètre au CM1 (#754, avis pedagogue-primaire du
   24/12/2026) : le générateur CM1 de `mes-perimetre-cotes`. La leçon est déclarée dans
   perimetre.ts, `calibrated` : le CE2 y garde son générateur tel quel (même tirage, graine
   par graine) et ce module ne sert que le CM1.
   Le CM1 pose cinq familles, toutes en longueurs ENTIÈRES et en cm seulement (critère 7),
   sans quadrillage ni formule nommée (critères 20, 21) :
   - 25 % le côté manquant d'un polygone de 4 ou 5 côtés, les autres cotés, le côté
     cherché marqué d'un point d'interrogation (problème inverse, critère 5) ;
   - 25 % la largeur d'un rectangle dont on donne le périmètre et la longueur (critère 5),
     sans figure : c'est le raisonnement sur les deux longueurs et les deux largeurs qui
     est en jeu ;
   - 25 % une figure en L dont un côté horizontal et un côté vertical ne sont pas cotés,
     angles droits codés et dits (critère 6) ;
   - 15 % une figure à côtés égaux codés par de petits traits, dont des côtés non cotés
     (critère 6) ;
   - 10 % la même figure codée, périmètre donné, un côté égal marqué d'un point
     d'interrogation à trouver.
     L'avis proposait ici « le côté d'un carré ou d'un triangle équilatéral dont on donne
     le périmètre ». Il n'est pas retenu : sans figure, le test du critère 5
     (tests/cm1-754-perimetre.test.ts) n'admet qu'un rectangle dont la longueur est dans
     l'énoncé ; avec une figure sans aucune cote numérique, la longueur du côté ne se lit
     plus à l'échelle du dessin, que le critère 21 impose.
   La figure CM1 porte une description accessible complète (`libelle`) : mesures dans
   l'ordre du tour, côté inconnu, côtés sans mesure, petits traits et angles droits.
   Toute figure est DESSINÉE À L'ÉCHELLE (sommets construits depuis les longueurs, côtés
   obliques tirés de triplets pythagoriciens ou de deux triangles), pour qu'aucune cote ne
   contredise le dessin (critère 21).
   ============================================================ */
import type { Exercise } from '../../core/exercise';
import { renderFigure, cotesLisibles, type PolygoneCoteOptions } from '../../core/figures';
import { choice, rnd } from '../../core/utils';

type Pt = [number, number];

/* Une figure cotée du CM1 : sommets (repère maths), cotes et codage. La cote
   « ? » désigne le côté cherché ; une cote vide, un côté à déduire. */
interface FigureCm1 {
	points: Pt[];
	labels: string[];
	marques?: number[];
	anglesDroits?: number[];
}

const COTE_MIN = 5;
const COTE_MAX = 30;
const PERIM_MAX_INVERSE = 120;

/* Triplets pythagoriciens (écart horizontal, écart vertical, côté oblique) : un côté
   oblique ENTIER dessiné à l'échelle. Les deux orientations de chaque triplet. */
const TRIPLETS: Array<[number, number, number]> = [
	[3, 4, 5],
	[4, 3, 5],
	[6, 8, 10],
	[8, 6, 10],
	[5, 12, 13],
	[12, 5, 13],
	[9, 12, 15],
	[12, 9, 15],
	[8, 15, 17],
	[15, 8, 17],
	[12, 16, 20],
	[16, 12, 20],
	[15, 20, 25],
	[20, 15, 25],
	[7, 24, 25],
	[24, 7, 25],
];

const dansPlage = (c: number): boolean => c >= COTE_MIN && c <= COTE_MAX;
const somme = (xs: number[]): number => xs.reduce((a, b) => a + b, 0);

/* Longueurs réelles des côtés d'un polygone, à partir de ses sommets. */
function longueurs(points: Pt[]): number[] {
	return points.map((a, i) => {
		const b = points[(i + 1) % points.length];
		return Math.hypot(b[0] - a[0], b[1] - a[1]);
	});
}

/* Encombrement raisonnable (pas de figure en lame de couteau, illisible à 200 px). */
function proportionne(points: Pt[], rapportMax = 3): boolean {
	const xs = points.map((p) => p[0]);
	const ys = points.map((p) => p[1]);
	const w = Math.max(...xs) - Math.min(...xs);
	const h = Math.max(...ys) - Math.min(...ys);
	return Math.max(w, h) / Math.min(w, h) <= rapportMax;
}

/* Un polygone à côtés ENTIERS du problème inverse « côté manquant » (4 ou 5 côtés) : un
   gabarit tiré au hasard, ou `null` si le tirage ne tient pas une contrainte (l'appelant
   retire). */
function polygoneEntier(): { points: Pt[]; cotes: number[] } | null {
	const g = rnd(1, 5);
	let points: Pt[];
	let cotes: number[];
	if (g === 1) {
		// Trapèze rectangle : base B, côté vertical dy, côté oblique du triplet.
		const [dx, dy, hyp] = choice(TRIPLETS);
		const B = rnd(dx + COTE_MIN, COTE_MAX);
		points = [
			[0, 0],
			[B, 0],
			[B - dx, dy],
			[0, dy],
		];
		cotes = [B, hyp, B - dx, dy];
	} else if (g === 2) {
		// Trapèze isocèle : deux côtés obliques égaux.
		const [dx, dy, hyp] = choice(TRIPLETS);
		if (2 * dx + COTE_MIN > COTE_MAX) return null;
		const B = rnd(2 * dx + COTE_MIN, COTE_MAX);
		points = [
			[0, 0],
			[B, 0],
			[B - dx, dy],
			[dx, dy],
		];
		cotes = [B, hyp, B - 2 * dx, hyp];
	} else if (g === 3) {
		// Quadrilatère quelconque : deux triangles de part et d'autre d'une diagonale.
		const [a, b, c, d] = [rnd(6, 24), rnd(6, 24), rnd(6, 24), rnd(6, 24)];
		const lo = Math.max(Math.abs(a - b), Math.abs(c - d)) + 2;
		const hi = Math.min(a + b, c + d) - 2;
		if (hi <= lo) return null;
		const e = lo + (hi - lo) * (0.3 + 0.4 * (rnd(0, 100) / 100));
		const xb = (a * a - b * b + e * e) / (2 * e);
		const yb = Math.sqrt(a * a - xb * xb);
		const xd = (d * d - c * c + e * e) / (2 * e);
		const yd = -Math.sqrt(d * d - xd * xd);
		// Convexe : la diagonale BD coupe AC strictement entre A et C.
		const xi = xb + ((xd - xb) * yb) / (yb - yd);
		if (!(yb >= 3 && -yd >= 3 && xi > 0.15 * e && xi < 0.85 * e)) return null;
		points = [
			[0, 0],
			[xb, yb],
			[e, 0],
			[xd, yd],
		];
		cotes = [a, b, c, d];
	} else if (g === 4) {
		// Maison : un rectangle surmonté d'un toit à deux pentes égales.
		const w = rnd(8, 24);
		const h = rnd(COTE_MIN, 20);
		const t = rnd(Math.floor(w / 2) + 2, Math.min(COTE_MAX, w + 4));
		const toit = Math.sqrt(t * t - (w / 2) * (w / 2));
		points = [
			[0, 0],
			[w, 0],
			[w, h],
			[w / 2, h + toit],
			[0, h],
		];
		cotes = [w, h, t, t, h];
	} else {
		// Rectangle dont un coin est coupé en biais (côté du triplet).
		const [dx, dy, hyp] = choice(TRIPLETS);
		const W = rnd(dx + COTE_MIN, COTE_MAX);
		const H = rnd(dy + COTE_MIN, COTE_MAX);
		points = [
			[0, 0],
			[W, 0],
			[W, H - dy],
			[W - dx, H],
			[0, H],
		];
		cotes = [W, H - dy, hyp, W - dx, H];
	}
	if (!cotes.every(dansPlage)) return null;
	// Garde-fou : la figure dessinée a bien les longueurs écrites sur ses côtés.
	if (longueurs(points).some((l, i) => Math.abs(l - cotes[i]) > 1e-6)) return null;
	if (somme(cotes) > PERIM_MAX_INVERSE || !proportionne(points)) return null;
	return { points, cotes };
}

const DESC_INCONNU = "Figure cotée : le côté marqué d'un point d'interrogation est à trouver.";
const DESC_A_DEDUIRE = 'Figure cotée : certains côtés ne portent pas leur mesure.';
const QUESTION_EGAUX = 'Les côtés qui portent les mêmes petits traits ont la même longueur.';
const QUESTION_COTE_INCONNU = "Combien mesure le côté marqué d'un point d'interrogation ? @ cm";

const ORDINAUX = ['premier', 'deuxième', 'troisième', 'quatrième', 'cinquième', 'sixième'];

function ordinal(i: number): string {
	return ORDINAUX[i] ?? `${i + 1}e`;
}

/** « le premier et le troisième », « le premier, le deuxième et le quatrième » ;
 *  avec `article = 'au'` : « au premier, au deuxième et au quatrième ». */
function enumerer(indices: number[], article: 'le' | 'au' = 'le'): string {
	const mots = indices.map((i) => `${article} ${ordinal(i)}`);
	return mots.length < 2 ? (mots[0] ?? '') : `${mots.slice(0, -1).join(', ')} et ${mots.at(-1)}`;
}

/** Nom accessible d'une figure CM1 (#754, relecture accessibilité B1) : ce que l'enfant
 *  voyant lit sur le dessin, rien de plus. Les mesures dans l'ordre du tour, le côté
 *  inconnu (« côté inconnu », jamais « ? », que le lecteur d'écran tait ou lit mal), les
 *  côtés sans mesure, les côtés qui portent les mêmes petits traits et les angles droits. */
export function libelleFigureCm1(f: FigureCm1): string {
	const n = f.labels.length;
	const cotes = f.labels.map((l) =>
		l === '?' ? 'côté inconnu' : l === '' ? 'côté sans mesure' : `${l} cm`,
	);
	const phrases = [`Figure à ${n} côtés. En faisant le tour : ${cotes.join(', ')}.`];
	const familles = [...new Set((f.marques ?? []).filter((t) => t > 0))].sort();
	for (const t of familles) {
		const idx = (f.marques ?? []).flatMap((m, i) => (m === t ? [i] : []));
		const traits = t === 1 ? 'un petit trait' : `${t} petits traits`;
		phrases.push(`${enumerer(idx)} côté portent ${traits}, ils ont la même longueur.`);
	}
	const droits = f.anglesDroits ?? [];
	if (droits.length >= n) phrases.push('Tous les angles sont droits.');
	else if (droits.length === 1) phrases.push(`Angle droit au ${ordinal(droits[0])} sommet.`);
	else if (droits.length > 1) phrases.push(`Angles droits ${enumerer(droits, 'au')} sommet.`);
	return phrases.map((p) => p.charAt(0).toUpperCase() + p.slice(1)).join(' ');
}

/* Options de rendu d'une figure CM1 : les mêmes pour le dessin et pour le contrôle de
   lisibilité, sinon le contrôle ne jugerait pas la figure affichée. */
function optionsCm1(f: FigureCm1, desc: string): PolygoneCoteOptions {
	return {
		enrichi: true,
		...(f.marques ? { marques: f.marques } : {}),
		...(f.anglesDroits ? { anglesDroits: f.anglesDroits } : {}),
		desc,
		libelle: libelleFigureCm1(f),
	};
}

function figureCm1(f: FigureCm1, desc: string) {
	return renderFigure({
		kind: 'polygoneCote',
		points: f.points,
		labels: f.labels,
		...optionsCm1(f, desc),
	});
}

/* La figure CM1 se lit sans hésiter une fois ses cotes posées comme au rendu : chaque cote
   plus près du milieu de son côté que de tout autre, aucune cote sur une autre
   (`cotesLisibles`, #754). Les générateurs retirent une figure qui ne s'y prête pas. */
function lisible(f: FigureCm1, desc: string): boolean {
	return cotesLisibles(f.points, f.labels, optionsCm1(f, desc));
}

/* Retirages bornés (#754) : chaque générateur à figure retire tant que son tirage ne tient
   pas ses contraintes, au plus ESSAIS fois. Au-delà, il rend une figure de SECOURS fixe et
   lisible : jamais en pratique, mais la génération doit finir même si l'aléa est figé
   (`Math.random` constant, comme le fait un test de bout en bout), où chaque essai rejoue
   le même tirage. Les secours sont exposés par `itemsDeSecoursCm1` pour être vérifiés. */
const ESSAIS = 200;

/* Côté manquant d'un polygone dont les autres côtés sont cotés (critère 5). */
function coteManquant(): Exercise {
	for (let essai = 0; essai < ESSAIS; essai++) {
		const tirage = polygoneEntier();
		if (!tirage) continue;
		const k = rnd(0, tirage.cotes.length - 1);
		const item = itemCoteManquant(tirage.points, tirage.cotes, k);
		if (item) return item;
	}
	return coteManquantDeSecours();
}

/* Trapèze rectangle 16 / 10 / 10 / 8, le côté oblique à trouver. */
function coteManquantDeSecours(): Exercise {
	const points: Pt[] = [
		[0, 0],
		[16, 0],
		[10, 8],
		[0, 8],
	];
	const item = itemCoteManquant(points, [16, 10, 10, 8], 1);
	if (!item) throw new Error('coteManquantDeSecours : figure de secours illisible');
	return item;
}

/* L'item « côté manquant », ou `null` si sa figure ne se lit pas sans hésiter. */
function itemCoteManquant(points: Pt[], cotes: number[], k: number): Exercise | null {
	const labels = cotes.map((c, i) => (i === k ? '?' : String(c)));
	if (!lisible({ points, labels }, DESC_INCONNU)) return null;
	return {
		type: 'text',
		question: `Le périmètre est de ${somme(cotes)} cm. ${QUESTION_COTE_INCONNU}`,
		answer: String(cotes[k]),
		figure: figureCm1({ points, labels }, DESC_INCONNU),
	};
}

/* Largeur d'un rectangle, périmètre et longueur donnés (critère 5). Périmètre au plus
   2 × (45 + 30) = 150 cm par construction : aucun tirage à rejeter. */
function largeurRectangle(): Exercise {
	const L = rnd(8, 45);
	const l = rnd(3, Math.min(30, L - 1));
	return {
		type: 'text',
		question: `Un rectangle a un périmètre de ${2 * (L + l)} cm. Sa longueur mesure ${L} cm. Quelle est sa largeur ? @ cm`,
		answer: String(l),
	};
}

/* Figure en L : un côté horizontal et un côté vertical non cotés, à déduire (critère 6).
   Encoche de 3 au moins dans chaque sens ; la figure est parfois retournée, pour que
   l'encoche ne soit pas toujours en haut à droite.
   Lisibilité (#754) : un côté intérieur de 3 ou 4 cm sur une grande figure ne fait qu'une
   vingtaine de pixels ; sa cote tombe alors plus près du milieu du côté voisin que du sien,
   ou sur la cote voisine, quelle que soit sa place. Ces figures (environ 5 % des L) sont
   retirées tant que `lisible` les refuse, au plus ESSAIS_L fois ; au-delà (jamais en
   pratique), `L_DE_SECOURS`, une figure lisible fixe. */
const ESSAIS_L = 50;
const L_DE_SECOURS = { W: 12, H: 10, cw: 6, ch: 5, sx: false, sy: false, cacheH: 4, cacheV: 1 };

function figureEnLCm1(): Exercise {
	for (let essai = 0; essai < ESSAIS_L; essai++) {
		const W = rnd(8, 20);
		const H = rnd(6, 15);
		const cw = rnd(3, W - 3);
		const ch = rnd(3, H - 3);
		const l = construireL({
			W,
			H,
			cw,
			ch,
			sx: rnd(0, 1) === 1,
			sy: rnd(0, 1) === 1,
			cacheH: choice([0, 2, 4]), // côtés horizontaux : 0, 2, 4
			cacheV: choice([1, 3, 5]), // côtés verticaux : 1, 3, 5
		});
		if (lisible(l.figure, DESC_A_DEDUIRE)) return itemL(l);
	}
	return figureEnLDeSecours();
}

/** La figure de secours, exposée pour le gate qui la vérifie lisible : jamais tirée en
 *  pratique, aucun échantillon ne la verrait changer si le placement des cotes bougeait. */
export function figureEnLDeSecours(): Exercise {
	return itemL(construireL(L_DE_SECOURS));
}

function itemL(l: { figure: FigureCm1; perim: number }): Exercise {
	return {
		type: 'text',
		question: 'Tous les angles de cette figure sont droits. Quel est son périmètre ? @ cm',
		answer: String(l.perim),
		figure: figureCm1(l.figure, DESC_A_DEDUIRE),
	};
}

function construireL(t: {
	W: number;
	H: number;
	cw: number;
	ch: number;
	sx: boolean;
	sy: boolean;
	cacheH: number;
	cacheV: number;
}): { figure: FigureCm1; perim: number } {
	const { W, H, cw, ch } = t;
	const pose = ([x, y]: Pt): Pt => [t.sx ? W - x : x, t.sy ? H - y : y];
	const points: Pt[] = (
		[
			[0, 0],
			[W, 0],
			[W, H - ch],
			[W - cw, H - ch],
			[W - cw, H],
			[0, H],
		] as Pt[]
	).map(pose);
	const cotes = [W, H - ch, cw, ch, W - cw, H];
	const labels = cotes.map((c, i) => (i === t.cacheH || i === t.cacheV ? '' : String(c)));
	return { figure: { points, labels, anglesDroits: [0, 1, 2, 3, 4, 5] }, perim: 2 * (W + H) };
}

/* Figures à côtés égaux codés (critère 6). Chaque gabarit rend ses sommets, la longueur
   de chaque côté et le nombre de traits de chaque côté (0 = pas de marque) ; `cotes`
   dit quels côtés portent leur mesure. Côtés de 4 à 30. */
interface FigureCodee {
	points: Pt[];
	longueurs: number[];
	marques: number[];
	anglesDroits?: number[];
	/** Côtés cotés en direct (au moins un de chaque famille de traits). */
	cotes: number[];
	/** Côté marqué « ? » au problème inverse (un côté égal à un côté coté). */
	inconnu: number;
}

/* Les sept gabarits, dans l'ordre du tirage (`rnd(1, 7)`). Chacun rend sa figure, ou
   `null` quand le tirage ne tient pas une contrainte (proportions, côtés dans la plage) :
   on tire alors un autre gabarit. Seuls l'isocèle, le cerf-volant et le trapèze isocèle
   gardent une cote sur un côté différent de l'inconnu (`inconnu` ≥ 0) : eux seuls servent
   le problème inverse. */
const GABARITS_CODES: Array<() => FigureCodee | null> = [
	isoceleCode,
	losangeCode,
	cerfVolantCode,
	trapezeIsoceleCode,
	rectangleCode,
	equilateralCode,
	carreCode,
];

/* Triangle isocèle : base b, deux côtés égaux s. */
function isoceleCode(): FigureCodee | null {
	const b = rnd(4, 24);
	const s = rnd(Math.floor(b / 2) + 2, COTE_MAX);
	const h = Math.sqrt(s * s - (b / 2) * (b / 2));
	const points: Pt[] = [
		[0, 0],
		[b, 0],
		[b / 2, h],
	];
	if (!proportionne(points)) return null;
	const leg = choice([1, 2]);
	return {
		points,
		longueurs: [b, s, s],
		marques: [0, 1, 1],
		cotes: [0, leg],
		inconnu: leg,
	};
}

/* Losange : quatre côtés égaux, diagonales franchement inégales. */
function losangeCode(): FigureCodee {
	const s = rnd(4, COTE_MAX);
	const a = (rnd(26, 36) * Math.PI) / 180; // demi-angle au sommet de gauche
	const p = s * Math.cos(a);
	const q = s * Math.sin(a);
	const points: Pt[] = [
		[0, q],
		[p, 0],
		[0, -q],
		[-p, 0],
	];
	const k = rnd(0, 3);
	return { points, longueurs: [s, s, s, s], marques: [1, 1, 1, 1], cotes: [k], inconnu: -1 };
}

/* Cerf-volant : deux côtés égaux en haut, deux autres égaux en bas. */
function cerfVolantCode(): FigureCodee | null {
	const a = rnd(5, 20);
	const b = rnd(a + 3, COTE_MAX);
	// Demi-largeur au moins la moitié du petit côté, et rapport plus serré que pour les
	// autres figures : un cerf-volant étroit serre ses marques et ses cotes au tirage
	// papier (aperçu imprimé du 24/12/2026).
	const h = rnd(Math.max(3, Math.ceil(a / 2)), a - 1) * 0.9;
	const points: Pt[] = [
		[0, Math.sqrt(a * a - h * h)],
		[h, 0],
		[0, -Math.sqrt(b * b - h * h)],
		[-h, 0],
	];
	if (!proportionne(points, 2.2)) return null;
	return {
		points,
		longueurs: [a, b, b, a],
		marques: [1, 2, 2, 1],
		cotes: [choice([0, 3]), choice([1, 2])],
		inconnu: 1,
	};
}

/* Trapèze isocèle : deux côtés obliques égaux (triplet). */
function trapezeIsoceleCode(): FigureCodee | null {
	const [dx, dy, hyp] = choice(TRIPLETS);
	if (COTE_MAX - 2 * dx < 4) return null;
	const T = rnd(4, COTE_MAX - 2 * dx);
	const B = T + 2 * dx;
	if (B > COTE_MAX || hyp > COTE_MAX) return null;
	const points: Pt[] = [
		[0, 0],
		[B, 0],
		[B - dx, dy],
		[dx, dy],
	];
	if (!proportionne(points)) return null;
	const leg = choice([1, 3]);
	return {
		points,
		longueurs: [B, hyp, T, hyp],
		marques: [0, 1, 0, 1],
		cotes: [0, 2, leg],
		inconnu: leg,
	};
}

/* Rectangle : deux longueurs (un trait), deux largeurs (deux traits). */
function rectangleCode(): FigureCodee | null {
	const L = rnd(8, COTE_MAX);
	const l = rnd(4, L - 2);
	const points: Pt[] = [
		[0, 0],
		[L, 0],
		[L, l],
		[0, l],
	];
	if (!proportionne(points)) return null;
	return {
		points,
		longueurs: [L, l, L, l],
		marques: [1, 2, 1, 2],
		anglesDroits: [0, 1, 2, 3],
		cotes: [choice([0, 2]), choice([1, 3])],
		inconnu: -1,
	};
}

/* Triangle équilatéral. */
function equilateralCode(): FigureCodee {
	const s = rnd(4, COTE_MAX);
	const points: Pt[] = [
		[0, 0],
		[s, 0],
		[s / 2, (s * Math.sqrt(3)) / 2],
	];
	return { points, longueurs: [s, s, s], marques: [1, 1, 1], cotes: [rnd(0, 2)], inconnu: -1 };
}

/* Carré. */
function carreCode(): FigureCodee {
	const s = rnd(4, COTE_MAX);
	const points: Pt[] = [
		[0, 0],
		[s, 0],
		[s, s],
		[0, s],
	];
	return {
		points,
		longueurs: [s, s, s, s],
		marques: [1, 1, 1, 1],
		anglesDroits: [0, 1, 2, 3],
		cotes: [rnd(0, 3)],
		inconnu: -1,
	};
}

/* Périmètre d'une figure à côtés égaux codés, des côtés non cotés à déduire (critère 6). */
function cotesEgauxDirect(): Exercise {
	for (let essai = 0; essai < ESSAIS; essai++) {
		const f = GABARITS_CODES[rnd(1, 7) - 1]();
		const item = f && itemCotesEgauxDirect(f);
		if (item) return item;
	}
	return cotesEgauxDirectDeSecours();
}

/* Rectangle 12 × 6 codé, une longueur et une largeur cotées. */
function cotesEgauxDirectDeSecours(): Exercise {
	const item = itemCotesEgauxDirect({
		points: [
			[0, 0],
			[12, 0],
			[12, 6],
			[0, 6],
		],
		longueurs: [12, 6, 12, 6],
		marques: [1, 2, 1, 2],
		anglesDroits: [0, 1, 2, 3],
		cotes: [0, 1],
		inconnu: -1,
	});
	if (!item) throw new Error('cotesEgauxDirectDeSecours : figure de secours illisible');
	return item;
}

/* L'item « côtés égaux », ou `null` si sa figure ne se lit pas sans hésiter. */
function itemCotesEgauxDirect(f: FigureCodee): Exercise | null {
	const labels = f.longueurs.map((c, i) => (f.cotes.includes(i) ? String(c) : ''));
	const figure = { points: f.points, labels, marques: f.marques, anglesDroits: f.anglesDroits };
	if (!lisible(figure, DESC_A_DEDUIRE)) return null;
	return {
		type: 'text',
		question: `${QUESTION_EGAUX} Quel est le périmètre ? @ cm`,
		answer: String(somme(f.longueurs)),
		figure: figureCm1(figure, DESC_A_DEDUIRE),
	};
}

/* Même codage, périmètre donné : le côté égal marqué « ? » est à trouver. Seules les
   figures qui gardent une cote numérique sur un côté DIFFÉRENT de l'inconnu s'y prêtent
   (isocèle, cerf-volant, trapèze isocèle) : la longueur cherchée n'est alors écrite nulle
   part, et la figure reste lisible à l'échelle. Le gabarit est tiré parmi ces trois-là. */
const GABARITS_INVERSE: Array<() => FigureCodee | null> = [
	isoceleCode,
	cerfVolantCode,
	trapezeIsoceleCode,
];

function cotesEgauxInverse(): Exercise {
	for (let essai = 0; essai < ESSAIS; essai++) {
		const f = choice(GABARITS_INVERSE)();
		const item = f && itemCotesEgauxInverse(f);
		if (item) return item;
	}
	return cotesEgauxInverseDeSecours();
}

/* Triangle isocèle de base 10 et de côtés 13, un côté égal à trouver. */
function cotesEgauxInverseDeSecours(): Exercise {
	const item = itemCotesEgauxInverse({
		points: [
			[0, 0],
			[10, 0],
			[5, 12],
		],
		longueurs: [10, 13, 13],
		marques: [0, 1, 1],
		cotes: [0, 1],
		inconnu: 1,
	});
	if (!item) throw new Error('cotesEgauxInverseDeSecours : figure de secours illisible');
	return item;
}

/* L'item inverse, ou `null` si le périmètre dépasse la borne ou si la figure ne se lit pas. */
function itemCotesEgauxInverse(f: FigureCodee): Exercise | null {
	const perim = somme(f.longueurs);
	if (perim > PERIM_MAX_INVERSE) return null;
	// Cotes : celles du direct, moins le côté de l'inconnu et tout côté de sa famille.
	const famille = f.marques[f.inconnu];
	const labels = f.longueurs.map((c, i) => {
		if (i === f.inconnu) return '?';
		if (f.marques[i] === famille) return '';
		return f.cotes.includes(i) || f.marques[i] === 0 ? String(c) : '';
	});
	const figure = { points: f.points, labels, marques: f.marques, anglesDroits: f.anglesDroits };
	if (!lisible(figure, DESC_INCONNU)) return null;
	return {
		type: 'text',
		question: `${QUESTION_EGAUX} Le périmètre est de ${perim} cm. ${QUESTION_COTE_INCONNU}`,
		answer: String(f.longueurs[f.inconnu]),
		figure: figureCm1(figure, DESC_INCONNU),
	};
}

/** Les items de secours des générateurs CM1 à figure (figure en L, côté manquant, côtés
 *  égaux direct et inverse), exposés pour qu'un test les vérifie : jamais tirés en
 *  pratique, aucun échantillon ne les verrait changer. */
export function itemsDeSecoursCm1(): Exercise[] {
	return [
		figureEnLDeSecours(),
		coteManquantDeSecours(),
		cotesEgauxDirectDeSecours(),
		cotesEgauxInverseDeSecours(),
	];
}

/** Un item CM1 de `mes-perimetre-cotes` : une des cinq familles (voir l'en-tête). */
export function cotesFactCm1(): Exercise {
	const r = rnd(1, 100);
	if (r <= 25) return coteManquant();
	if (r <= 50) return largeurRectangle();
	if (r <= 75) return figureEnLCm1();
	if (r <= 90) return cotesEgauxDirect();
	return cotesEgauxInverse();
}
