/* ============================================================
   Grandeurs et mesures — Le périmètre (MES2, #99).
   Clientes du moteur de figures SVG (core/figures.ts). Trois leçons
   distinctes (avis pedagogue-primaire : 3 compétences différentes,
   cohérent avec la granularité « petites leçons ») :
   - `mes-perimetre-cotes` (prioritaire) : additionner les côtés d'une
     figure cotée (rectangle, triangle isocèle, figure en L) ;
   - `mes-perimetre-quadrillage` : compter les côtés de carreaux du
     contour d'une figure rectiligne sur quadrillage ;
   - `mes-perimetre-formule` (avancé) : déduire le périmètre d'un carré
     (4 × côté) ou d'un rectangle (longueur + largeur).
   Réponse NUMÉRIQUE ; l'unité « cm » est affichée par l'app (non saisie).
   Définition rappelée à chaque question (noyau invariable « le tour »).

   Calibrage pédagogique CE2 (avis pedagogue-primaire) :
   - côtés entiers 2–15 cm, périmètre total ≤ ~50 (addition mentale) ;
   - triangle ISOCÈLE dessiné à l'échelle (jamais une cote qui contredit
     le dessin), inégalité triangulaire garantie ;
   - figure en L = 6 côtés cohérents (générée depuis un rectangle évidé) ;
   - quadrillage : figure ≤ 6×6, périmètre 8–20 côtés ; on surligne le
     contour et on compte des CÔTÉS de carreaux (pas des cases → aire) ;
   - formules : carré côté 2–12, rectangle L≠l avec L+l ≤ 30.

   `mes-perimetre-cotes` au CM1 (#754, avis pedagogue-primaire du 24/12/2026) : la leçon
   est `calibrated`, le CE2 garde son générateur tel quel (même tirage, graine par graine).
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
import type { ConsigneFiche, Exercise, ExerciseType, GenerateOpts } from '../../core/exercise';
import { etayageRedige, type LessonInput } from '../_shared';
import { checkNumerique } from '../../core/check-helpers';
import { calibrated, consigneParNiveau } from '../../core/level-combinators';
import {
	renderFigure,
	boundaryEdges,
	cotesLisibles,
	type PolygoneCoteOptions,
} from '../../core/figures';
import { choice, rnd } from '../../core/utils';

type Pt = [number, number];

/* ---------- Sous-objectif 1 : additionner les côtés cotés ---------- */

function rectangleCote(): { points: Pt[]; labels: string[]; perim: number } {
	const W = rnd(3, 12);
	let H = rnd(2, 9);
	if (W === H) H = H < 9 ? H + 1 : H - 1; // un vrai rectangle (pas un carré)
	const points: Pt[] = [
		[0, 0],
		[W, 0],
		[W, H],
		[0, H],
	];
	return { points, labels: [`${W}`, `${H}`, `${W}`, `${H}`], perim: 2 * (W + H) };
}

function triangleCote(): { points: Pt[]; labels: string[]; perim: number } {
	// Isocèle : base b, deux côtés égaux s (s > b/2 pour exister ; à l'échelle).
	for (;;) {
		const b = rnd(4, 12);
		const minS = Math.max(3, Math.floor(b / 2) + 1);
		const maxS = Math.floor((45 - b) / 2);
		if (maxS < minS) continue;
		const s = rnd(minS, maxS);
		const hgt = Math.sqrt(s * s - (b / 2) * (b / 2)); // hauteur (dessin à l'échelle)
		const points: Pt[] = [
			[0, 0],
			[b, 0],
			[b / 2, hgt],
		];
		return { points, labels: [`${b}`, `${s}`, `${s}`], perim: b + 2 * s };
	}
}

function figureEnL(): { points: Pt[]; labels: string[]; perim: number } {
	// Rectangle W×H évidé d'un coin (haut-droite) de cw×ch → 6 côtés cohérents.
	const W = rnd(5, 10);
	const H = rnd(4, 8);
	const cw = rnd(2, W - 2);
	const ch = rnd(2, H - 2);
	const points: Pt[] = [
		[0, 0],
		[W, 0],
		[W, H - ch],
		[W - cw, H - ch],
		[W - cw, H],
		[0, H],
	];
	const labels = [`${W}`, `${H - ch}`, `${cw}`, `${ch}`, `${W - cw}`, `${H}`];
	return { points, labels, perim: 2 * (W + H) }; // un L a le périmètre de son rectangle englobant
}

function cotesFact(): Exercise {
	const r = rnd(1, 100);
	const f = r <= 45 ? rectangleCote() : r <= 70 ? triangleCote() : figureEnL();
	return {
		type: 'text',
		question: "Le périmètre, c'est le tour : ajoute tous les côtés. @ cm",
		answer: String(f.perim),
		figure: renderFigure({ kind: 'polygoneCote', points: f.points, labels: f.labels }),
	};
}

/* ---------- Sous-objectif 1 au CM1 (#754) : côtés à déduire, problème inverse ---------- */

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

/* Polygones à côtés ENTIERS du problème inverse « côté manquant » (4 ou 5 côtés), un
   gabarit tiré au hasard, rejeté tant qu'une contrainte n'est pas tenue. */
function polygoneEntier(): { points: Pt[]; cotes: number[] } {
	for (;;) {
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
			if (2 * dx + COTE_MIN > COTE_MAX) continue;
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
			if (hi <= lo) continue;
			const e = lo + (hi - lo) * (0.3 + 0.4 * (rnd(0, 100) / 100));
			const xb = (a * a - b * b + e * e) / (2 * e);
			const yb = Math.sqrt(a * a - xb * xb);
			const xd = (d * d - c * c + e * e) / (2 * e);
			const yd = -Math.sqrt(d * d - xd * xd);
			// Convexe : la diagonale BD coupe AC strictement entre A et C.
			const xi = xb + ((xd - xb) * yb) / (yb - yd);
			if (!(yb >= 3 && -yd >= 3 && xi > 0.15 * e && xi < 0.85 * e)) continue;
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
		if (!cotes.every(dansPlage)) continue;
		// Garde-fou : la figure dessinée a bien les longueurs écrites sur ses côtés.
		if (longueurs(points).some((l, i) => Math.abs(l - cotes[i]) > 1e-6)) continue;
		if (somme(cotes) > PERIM_MAX_INVERSE || !proportionne(points)) continue;
		return { points, cotes };
	}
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

/* Côté manquant d'un polygone dont les autres côtés sont cotés (critère 5). */
function coteManquant(): Exercise {
	for (;;) {
		const { points, cotes } = polygoneEntier();
		const k = rnd(0, cotes.length - 1);
		const labels = cotes.map((c, i) => (i === k ? '?' : String(c)));
		if (!lisible({ points, labels }, DESC_INCONNU)) continue; // jamais observé : garde-fou
		return {
			type: 'text',
			question: `Le périmètre est de ${somme(cotes)} cm. ${QUESTION_COTE_INCONNU}`,
			answer: String(cotes[k]),
			figure: figureCm1({ points, labels }, DESC_INCONNU),
		};
	}
}

/* Largeur d'un rectangle, périmètre et longueur donnés (critère 5). */
function largeurRectangle(): Exercise {
	for (;;) {
		const L = rnd(8, 45);
		const l = rnd(3, Math.min(30, L - 1));
		if (2 * (L + l) > 150) continue;
		return {
			type: 'text',
			question: `Un rectangle a un périmètre de ${2 * (L + l)} cm. Sa longueur mesure ${L} cm. Quelle est sa largeur ? @ cm`,
			answer: String(l),
		};
	}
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

function figureCodee(): FigureCodee {
	for (;;) {
		const g = rnd(1, 7);
		if (g === 1) {
			// Triangle isocèle : base b, deux côtés égaux s.
			const b = rnd(4, 24);
			const s = rnd(Math.floor(b / 2) + 2, COTE_MAX);
			const h = Math.sqrt(s * s - (b / 2) * (b / 2));
			const points: Pt[] = [
				[0, 0],
				[b, 0],
				[b / 2, h],
			];
			if (!proportionne(points)) continue;
			const leg = choice([1, 2]);
			return {
				points,
				longueurs: [b, s, s],
				marques: [0, 1, 1],
				cotes: [0, leg],
				inconnu: leg,
			};
		}
		if (g === 2) {
			// Losange : quatre côtés égaux, diagonales franchement inégales.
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
		if (g === 3) {
			// Cerf-volant : deux côtés égaux en haut, deux autres égaux en bas.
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
			if (!proportionne(points, 2.2)) continue;
			return {
				points,
				longueurs: [a, b, b, a],
				marques: [1, 2, 2, 1],
				cotes: [choice([0, 3]), choice([1, 2])],
				inconnu: 1,
			};
		}
		if (g === 4) {
			// Trapèze isocèle : deux côtés obliques égaux (triplet).
			const [dx, dy, hyp] = choice(TRIPLETS);
			if (COTE_MAX - 2 * dx < 4) continue;
			const T = rnd(4, COTE_MAX - 2 * dx);
			const B = T + 2 * dx;
			if (B > COTE_MAX || hyp > COTE_MAX) continue;
			const points: Pt[] = [
				[0, 0],
				[B, 0],
				[B - dx, dy],
				[dx, dy],
			];
			if (!proportionne(points)) continue;
			const leg = choice([1, 3]);
			return {
				points,
				longueurs: [B, hyp, T, hyp],
				marques: [0, 1, 0, 1],
				cotes: [0, 2, leg],
				inconnu: leg,
			};
		}
		if (g === 5) {
			// Rectangle : deux longueurs (un trait), deux largeurs (deux traits).
			const L = rnd(8, COTE_MAX);
			const l = rnd(4, L - 2);
			const points: Pt[] = [
				[0, 0],
				[L, 0],
				[L, l],
				[0, l],
			];
			if (!proportionne(points)) continue;
			return {
				points,
				longueurs: [L, l, L, l],
				marques: [1, 2, 1, 2],
				anglesDroits: [0, 1, 2, 3],
				cotes: [choice([0, 2]), choice([1, 3])],
				inconnu: -1,
			};
		}
		if (g === 6) {
			// Triangle équilatéral.
			const s = rnd(4, COTE_MAX);
			const points: Pt[] = [
				[0, 0],
				[s, 0],
				[s / 2, (s * Math.sqrt(3)) / 2],
			];
			return { points, longueurs: [s, s, s], marques: [1, 1, 1], cotes: [rnd(0, 2)], inconnu: -1 };
		}
		// Carré.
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
}

/* Périmètre d'une figure à côtés égaux codés, des côtés non cotés à déduire (critère 6). */
function cotesEgauxDirect(): Exercise {
	for (;;) {
		const f = figureCodee();
		const labels = f.longueurs.map((c, i) => (f.cotes.includes(i) ? String(c) : ''));
		const figure = { points: f.points, labels, marques: f.marques, anglesDroits: f.anglesDroits };
		if (!lisible(figure, DESC_A_DEDUIRE)) continue; // jamais observé : garde-fou
		return {
			type: 'text',
			question: `${QUESTION_EGAUX} Quel est le périmètre ? @ cm`,
			answer: String(somme(f.longueurs)),
			figure: figureCm1(figure, DESC_A_DEDUIRE),
		};
	}
}

/* Même codage, périmètre donné : le côté égal marqué « ? » est à trouver. Seules les
   figures qui gardent une cote numérique sur un côté DIFFÉRENT de l'inconnu s'y prêtent
   (isocèle, trapèze isocèle, cerf-volant) : la longueur cherchée n'est alors écrite nulle
   part, et la figure reste lisible à l'échelle. */
function cotesEgauxInverse(): Exercise {
	for (;;) {
		const f = figureCodee();
		if (f.inconnu < 0) continue;
		const perim = somme(f.longueurs);
		if (perim > PERIM_MAX_INVERSE) continue;
		// Cotes : celles du direct, moins le côté de l'inconnu et tout côté de sa famille.
		const famille = f.marques[f.inconnu];
		const labels = f.longueurs.map((c, i) => {
			if (i === f.inconnu) return '?';
			if (f.marques[i] === famille) return '';
			return f.cotes.includes(i) || f.marques[i] === 0 ? String(c) : '';
		});
		const figure = { points: f.points, labels, marques: f.marques, anglesDroits: f.anglesDroits };
		if (!lisible(figure, DESC_INCONNU)) continue; // jamais observé : garde-fou
		return {
			type: 'text',
			question: `${QUESTION_EGAUX} Le périmètre est de ${perim} cm. ${QUESTION_COTE_INCONNU}`,
			answer: String(f.longueurs[f.inconnu]),
			figure: figureCm1(figure, DESC_INCONNU),
		};
	}
}

function cotesFactCm1(): Exercise {
	const r = rnd(1, 100);
	if (r <= 25) return coteManquant();
	if (r <= 50) return largeurRectangle();
	if (r <= 75) return figureEnLCm1();
	if (r <= 90) return cotesEgauxDirect();
	return cotesEgauxInverse();
}

/* ---------- Sous-objectif 2 : contour sur quadrillage ---------- */

function quadrillageFact(): Exercise {
	const a = rnd(2, 5);
	const b = rnd(2, 5);
	// ~45 % : on évide un coin (figure en L sur grille), sinon rectangle plein.
	const notch = rnd(1, 100) <= 45 && a >= 3 && b >= 3;
	const cw = notch ? rnd(1, a - 1) : 0;
	const ch = notch ? rnd(1, b - 1) : 0;
	const cells: Pt[] = [];
	for (let y = 0; y < b; y++) {
		for (let x = 0; x < a; x++) {
			if (notch && x >= a - cw && y < ch) continue; // coin haut-droite évidé
			cells.push([x + 1, y + 1]); // marge d'1 case autour de la figure
		}
	}
	const perim = boundaryEdges(cells).length;
	return {
		type: 'text',
		question: "Le périmètre, c'est le tour : compte les côtés de carreaux qui en font le tour. @",
		answer: String(perim),
		figure: renderFigure({ kind: 'quadrillage', cols: a + 2, rows: b + 2, cells }),
	};
}

/* ---------- Sous-objectif 3 : déduire d'une formule ---------- */

function formuleFact(): Exercise {
	if (rnd(0, 1) === 0) {
		// Carré : 4 × côté (un seul côté coté sur la figure).
		const c = rnd(2, 12);
		const points: Pt[] = [
			[0, 0],
			[c, 0],
			[c, c],
			[0, c],
		];
		return {
			type: 'text',
			question: `Le périmètre, c'est le tour. Ce carré a un côté de ${c} cm. Périmètre : @ cm`,
			answer: String(4 * c),
			figure: renderFigure({ kind: 'polygoneCote', points, labels: [`${c}`, '', '', ''] }),
		};
	}
	// Rectangle : longueur + largeur (seules 2 dimensions cotées → à déduire).
	let L = rnd(3, 15);
	let l = rnd(2, 12);
	if (L === l) l = l > 2 ? l - 1 : l + 1;
	if (l > L) [L, l] = [l, L];
	const points: Pt[] = [
		[0, 0],
		[L, 0],
		[L, l],
		[0, l],
	];
	return {
		type: 'text',
		question: `Le périmètre, c'est le tour. Ce rectangle mesure ${L} cm de long et ${l} cm de large. Périmètre : @ cm`,
		answer: String(2 * (L + l)),
		figure: renderFigure({ kind: 'polygoneCote', points, labels: [`${L}`, `${l}`, '', ''] }),
	};
}

/* ---------- Fabrique + descripteurs ---------- */

function perimetreType(genFact: () => Exercise, consigne: ConsigneFiche): ExerciseType {
	return {
		consigne, // #777, critère 4 : consigne de fiche, propre à la leçon
		generate(_opts?: GenerateOpts): Exercise {
			return genFact();
		},
		check: checkNumerique,
	};
}

export const PERIMETRE_LESSONS: LessonInput[] = [
	{
		id: 'mes-perimetre-cotes',
		// Libellé de base NEUTRE (contrat de `LessonDef.labelNiveau`) : juste aux deux niveaux,
		// pour les écrans sans niveau. Au CM1, la leçon fait aussi trouver un côté à partir du
		// périmètre (#754) : « Je calcule le périmètre » n'y dirait que la moitié de la tâche.
		label: 'Je calcule avec le périmètre',
		labelNiveau: {
			ce2: 'Je calcule le périmètre',
			cm1: 'Je calcule un périmètre ou une longueur',
		},
		motsCles: ['calculer', "tour d'une figure", 'addition des côtés', 'côté manquant'],
		exerciseType: calibrated<'ce2' | 'cm1'>({ ce2: 'ce2', cm1: 'cm1' }, (niveau) =>
			perimetreType(
				niveau === 'cm1' ? cotesFactCm1 : cotesFact,
				consigneParNiveau({
					ce2: 'Calcule le périmètre de la figure, en centimètres.',
					cm1: 'Trouve la longueur demandée, en centimètres.',
				}),
			),
		),
		// Les trois leçons de périmètre partagent la même idée-force (le TOUR) et diffèrent
		// par le geste : additionner les côtés notés, compter des côtés de carreaux, ou
		// utiliser la régularité du rectangle. Trois entrées distinctes, donc, et non une
		// entrée commune : c'est le geste qui échoue, pas la définition.
		etayage: [
			etayageRedige(
				'Le périmètre, le tour de la figure',
				"Le périmètre, c'est la longueur du tour : on additionne TOUS les côtés, sans en oublier ni en compter deux fois.",
				[
					'Choisis un côté pour commencer et fais le tour toujours dans le même sens.',
					'Note chaque longueur au passage, une par côté.',
					'Additionne-les toutes : 5 + 3 + 5 + 3 = 16 cm.',
				],
			),
			// CM1 (#754) : la tâche nouvelle est le problème inverse (périmètre donné, un côté
			// à trouver), que l'entrée CE2 ne montre pas. L'exemple est posé dès le premier pas.
			// Trois étapes au plus (gate de tests/etayage-redige.test.ts) : le rectangle y prend
			// la troisième, et l'aide sur les côtés sans mesure (côtés égaux codés, figure en L)
			// passe dans la règle.
			etayageRedige(
				'Le périmètre et le côté qui manque',
				"Le périmètre, c'est la somme de tous les côtés : quand on le connaît, on retrouve le côté qui manque. Un côté sans mesure se retrouve grâce aux côtés marqués pareil ou, avec des angles droits, aux petits côtés d'en face : mis bout à bout, ils sont aussi longs que le grand.",
				[
					'Exemple : une figure a 4 côtés et un périmètre de 20 cm. Trois côtés mesurent 6 cm, 5 cm et 4 cm.',
					"Additionne les côtés connus : 6 + 5 + 4 = 15 cm. Le côté qui manque, c'est ce qu'il reste : 20 - 15 = 5 cm.",
					'Pour un rectangle : enlève les deux longueurs du périmètre. Il reste les deux largeurs : partage en deux.',
				],
				'cm1',
			),
		],
	},
	{
		id: 'mes-perimetre-quadrillage',
		label: 'Le périmètre sur quadrillage',
		motsCles: ['carreaux', 'tour de la figure'],
		exerciseType: perimetreType(
			quadrillageFact,
			'Compte les côtés de carreaux sur le tour de la figure.',
		),
		etayage: [
			etayageRedige(
				'Le périmètre sur quadrillage',
				'On compte les CÔTÉS de carreaux du contour, pas les carreaux eux-mêmes.',
				[
					'Pose ton doigt sur un coin de la figure.',
					'Suis le contour et compte 1 pour chaque côté de carreau parcouru.',
					'Arrête-toi quand tu es revenu au point de départ.',
				],
			),
		],
	},
	{
		id: 'mes-perimetre-formule',
		label: 'Périmètre du carré et du rectangle',
		motsCles: ['formule', 'côtés', 'longueur', 'largeur'],
		exerciseType: perimetreType(
			formuleFact,
			'Calcule le périmètre du carré ou du rectangle, en centimètres.',
		),
		etayage: [
			etayageRedige(
				'Le périmètre du carré et du rectangle',
				'Dans un rectangle, les côtés sont égaux deux à deux : la longueur et la largeur suffisent.',
				[
					'Additionne une longueur et une largeur : 11 + 7 = 18.',
					'Double le résultat, car il y a deux fois chaque côté : 18 × 2 = 36 cm.',
					'Pour un carré, les 4 côtés sont égaux : côté × 4, donc 10 × 4 = 40 cm.',
				],
			),
		],
	},
];
