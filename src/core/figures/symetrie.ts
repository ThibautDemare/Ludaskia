/* ---------- Symétrie axiale (#201 — reconnaître) ----------
   Toutes les interactions sont en RECONNAISSANCE (jamais tracer, cf. attendu
   CE2). Deux renderers, selon le format de question :
   - `renderSymJuger(shape, axis?)` : une figure seule (format 1 « a-t-elle un
     axe ? ») ou une figure surmontée d'un axe proposé en pointillé (format 2
     « cet axe est-il correct ? ») ;
   - `renderSymReflet(motif, axis, cells)` : trois propositions A/B/C, chacune
     montrant une figure et son image de l'autre côté du « miroir » (l'axe) ;
     l'enfant désigne le vrai REFLET (format 3, cœur de la leçon).
   Partis pris (avis pedagogue-primaire + gamification-enfant) :
   - symétrie EXACTE par construction : le reflet est calculé par réflexion des
     points placés (pixel-perfect), jamais dessiné « à la main » ;
   - distracteurs FORMATEURS au format 3 : une figure « glissée » (translation,
     même sens) et une « tournée » (rotation d'un demi-tour) à distinguer du
     reflet (retourné) → les motifs sont FRANCHEMENT asymétriques (chiraux) ;
   - axe en pointillé corail, jamais SEUL indice : c'est le pliage/la forme qui
     décide ; l'habillage « miroir » est porté par la consigne, pas par un décor. */
import { SHAPE_FILL, attrs, ellipse, line, polygon, r2, rect, svgCanvas } from './primitives';

/** Figures du format 1/2 : on JUGE un axe. Symétriques (carré, rectangle…,
    papillon, cœur, lettres A/H/T) ou non (triangle scalène, fanion, F, L). */
export type SymShape =
	| 'carre'
	| 'rectangle'
	| 'triangleIso'
	| 'losange'
	| 'papillon'
	| 'coeur'
	| 'lettreA'
	| 'lettreH'
	| 'lettreT'
	| 'triangleScalene'
	| 'fanion'
	| 'lettreF'
	| 'lettreL';

/** Orientation d'un axe : vertical, horizontal, diagonale « \ » (d1), diagonale « / » (d2). */
export type SymAxis = 'v' | 'h' | 'd1' | 'd2';
/** Motifs chiraux du format 3 (asymétriques dans les deux sens). */
export type SymMotif = 'drapeau' | 'botte' | 'lettreF' | 'poisson' | 'chaussure';
/** Transformation appliquée au motif pour fabriquer une proposition. */
export type SymTransform = 'reflet' | 'glisse' | 'tourne';

type SymPt = [number, number];
type SymPlace = (ux: number, uy: number) => SymPt;

const SYM_SIZE = 200;
const SYM_PAD = 26;

const SYM_DASH = {
	stroke: 'var(--clock-min)',
	'stroke-width': 3.5,
	'stroke-dasharray': '8 6',
	'stroke-linecap': 'round',
} as const;

/* Halo `--paper` SOUS le pointillé corail : garantit le contraste ≥ 3:1 (WCAG
   1.4.11) là où l'axe traverse le remplissage clair d'une figure (avis
   relecteur-accessibilite, #201). Ce que fait réellement le code (commentaire corrigé
   à la relecture accessibilité de #754) : le halo a le même motif « 8 6 », mais ses
   bouts ARRONDIS de 6,5 d'épaisseur débordent de 3,25 de chaque côté de chaque tiret.
   Ses espaces de 6 se referment donc : le halo forme une bande `--paper` CONTINUE sous
   l'axe. Les tirets corail (bouts arrondis de 3,5, soit des espaces visibles d'environ
   2,5) se lisent sur cette bande ; entre deux tirets, on voit le papier, pas la figure.
   L'indice non chromatique (les tirets) reste lisible. */
const SYM_HALO = {
	stroke: 'var(--paper)',
	'stroke-width': 6.5,
	'stroke-dasharray': '8 6',
	'stroke-linecap': 'round',
} as const;

/* Segment d'axe en pointillé corail, halo blanc dessous (contraste garanti). */
function symDashedSeg(a: SymPt, b: SymPt): string {
	return line(a[0], a[1], b[0], b[1], SYM_HALO) + line(a[0], a[1], b[0], b[1], SYM_DASH);
}

/* Parts pleines d'une figure « à juger », composées dans le carré unité [0,1]²
   (y vers le bas). `P` place un point unité dans le viewBox, `s` est l'échelle
   (longueur d'une unité, pour les rayons). Symétrie assurée PAR CONSTRUCTION
   (les formes à axe vertical sont définies symétriques autour de x = 0,5). */
function symShapeBody(shape: SymShape, P: SymPlace, s: number): string {
	const pol = (pts: SymPt[]): string =>
		polygon(
			pts.map(([x, y]) => P(x, y)),
			SHAPE_FILL,
		);
	const ur = (x: number, y: number, w: number, h: number): string => {
		const [px, py] = P(x, y);
		return rect(px, py, r2(w * s), r2(h * s), SHAPE_FILL);
	};
	const el = (cx: number, cy: number, rx: number, ry: number): string => {
		const [px, py] = P(cx, cy);
		return ellipse(px, py, r2(rx * s), r2(ry * s), SHAPE_FILL);
	};
	switch (shape) {
		case 'carre':
			return pol([
				[0.08, 0.08],
				[0.92, 0.08],
				[0.92, 0.92],
				[0.08, 0.92],
			]);
		case 'rectangle':
			return pol([
				[0.04, 0.28],
				[0.96, 0.28],
				[0.96, 0.72],
				[0.04, 0.72],
			]);
		case 'triangleIso':
			return pol([
				[0.5, 0.07],
				[0.92, 0.93],
				[0.08, 0.93],
			]);
		case 'losange':
			return pol([
				[0.5, 0.06],
				[0.86, 0.5],
				[0.5, 0.94],
				[0.14, 0.5],
			]);
		case 'papillon':
			return (
				el(0.31, 0.37, 0.17, 0.13) +
				el(0.69, 0.37, 0.17, 0.13) +
				el(0.34, 0.65, 0.13, 0.1) +
				el(0.66, 0.65, 0.13, 0.1) +
				ur(0.47, 0.28, 0.06, 0.46)
			);
		case 'coeur': {
			// Cœur en UN seul chemin, SYMÉTRIQUE PAR CONSTRUCTION : chaque courbe de
			// droite est le miroir exact de la courbe gauche autour de x = 0,5. L'ancien
			// tracé (2 cercles + triangle, formes séparées et contourées) laissait des
			// contours internes et un artefact de recouvrement au creux central — le
			// cœur paraissait asymétrique alors que la réponse attendue est « Oui ».
			const pt = (x: number, y: number): string => P(x, y).join(' ');
			const d =
				`M ${pt(0.5, 0.32)} ` +
				`C ${pt(0.42, 0.16)} ${pt(0.18, 0.16)} ${pt(0.12, 0.34)} ` +
				`C ${pt(0.07, 0.46)} ${pt(0.2, 0.56)} ${pt(0.5, 0.93)} ` +
				`C ${pt(0.8, 0.56)} ${pt(0.93, 0.46)} ${pt(0.88, 0.34)} ` +
				`C ${pt(0.82, 0.16)} ${pt(0.58, 0.16)} ${pt(0.5, 0.32)} Z`;
			return `<path d="${d}" ${attrs(SHAPE_FILL)} />`;
		}
		case 'lettreA':
			return (
				pol([
					[0.4, 0.08],
					[0.52, 0.08],
					[0.28, 0.92],
					[0.12, 0.92],
				]) +
				pol([
					[0.6, 0.08],
					[0.48, 0.08],
					[0.72, 0.92],
					[0.88, 0.92],
				]) +
				ur(0.3, 0.58, 0.4, 0.14)
			);
		case 'lettreH':
			return ur(0.16, 0.08, 0.18, 0.84) + ur(0.66, 0.08, 0.18, 0.84) + ur(0.16, 0.41, 0.68, 0.18);
		case 'lettreT':
			return ur(0.1, 0.08, 0.8, 0.2) + ur(0.4, 0.08, 0.2, 0.84);
		case 'triangleScalene':
			return pol([
				[0.08, 0.92],
				[0.92, 0.92],
				[0.66, 0.1],
			]);
		case 'fanion':
			return pol([
				[0.2, 0.06],
				[0.34, 0.06],
				[0.9, 0.28],
				[0.34, 0.46],
				[0.34, 0.94],
				[0.2, 0.94],
			]);
		case 'lettreF':
			return ur(0.22, 0.08, 0.18, 0.84) + ur(0.22, 0.08, 0.5, 0.18) + ur(0.22, 0.4, 0.38, 0.16);
		case 'lettreL':
			return ur(0.28, 0.08, 0.18, 0.84) + ur(0.28, 0.74, 0.5, 0.18);
	}
}

/* Trait d'axe (pointillé corail) débordant légèrement la figure, selon l'orientation. */
function symAxisLine(axis: SymAxis, P: SymPlace): string {
	let a: SymPt, b: SymPt;
	switch (axis) {
		case 'v':
			a = P(0.5, -0.08);
			b = P(0.5, 1.08);
			break;
		case 'h':
			a = P(-0.08, 0.5);
			b = P(1.08, 0.5);
			break;
		case 'd1': // « \ »
			a = P(-0.04, -0.04);
			b = P(1.04, 1.04);
			break;
		case 'd2': // « / »
			a = P(1.04, -0.04);
			b = P(-0.04, 1.04);
			break;
	}
	return symDashedSeg(a, b);
}

/** Format 1 (sans `axis`) / format 2 (avec `axis`) : une figure à juger, et,
    le cas échéant, l'axe proposé en pointillé. Description NEUTRE (ne souffle
    pas la réponse). */
export function renderSymJuger(shape: SymShape, axis?: SymAxis): string {
	const S = SYM_SIZE - 2 * SYM_PAD;
	const P: SymPlace = (ux, uy) => [r2(SYM_PAD + ux * S), r2(SYM_PAD + uy * S)];
	const body = symShapeBody(shape, P, S) + (axis ? symAxisLine(axis, P) : '');
	const desc = axis
		? 'Une figure et un trait proposé en pointillé : ce trait est-il un axe de symétrie ?'
		: 'Une figure : possède-t-elle un axe de symétrie ?';
	return svgCanvas(
		SYM_SIZE,
		SYM_SIZE,
		'Figure',
		desc,
		body,
		'figure-symetrie',
		'Figure de symétrie',
	);
}

/* Motifs chiraux du format 3, dans le carré unité [0,1]². Asymétriques dans les
   DEUX sens (aucun axe, aucune symétrie de rotation) : indispensable pour que
   « reflet », « glissé » et « tourné » donnent trois images distinctes. */
const SYM_MOTIFS: Record<SymMotif, SymPt[]> = {
	drapeau: [
		[0.2, 0.1],
		[0.34, 0.1],
		[0.86, 0.3],
		[0.34, 0.46],
		[0.34, 0.9],
		[0.2, 0.9],
	],
	botte: [
		[0.22, 0.1],
		[0.46, 0.1],
		[0.46, 0.62],
		[0.82, 0.62],
		[0.82, 0.9],
		[0.22, 0.9],
	],
	// #286 (variété visuelle) — 3 motifs chiraux supplémentaires (aucun axe ni
	// symétrie de demi-tour), cadrés par designer-ux-enfant : branches larges,
	// déséquilibre haut/bas franc, reconnaissables en aplat à petite taille.
	// Lettre F : hampe à gauche, barre du haut plus longue que celle du milieu,
	// rien en bas → chiral dans les deux sens (exemple canonique).
	lettreF: [
		[0.26, 0.1],
		[0.74, 0.1],
		[0.74, 0.28],
		[0.46, 0.28],
		[0.46, 0.46],
		[0.66, 0.46],
		[0.66, 0.64],
		[0.46, 0.64],
		[0.46, 0.9],
		[0.26, 0.9],
	],
	// Poisson de profil : bouche pointue à gauche, nageoire dorsale en haut, queue
	// triangulaire échancrée à droite → silhouette chirale sans détail interne.
	poisson: [
		[0.1, 0.5],
		[0.3, 0.36],
		[0.44, 0.34],
		[0.5, 0.24],
		[0.56, 0.34],
		[0.7, 0.4],
		[0.92, 0.3],
		[0.8, 0.5],
		[0.92, 0.7],
		[0.7, 0.6],
		[0.3, 0.64],
	],
	// Chaussure de profil : talon haut à l'arrière (gauche), pointe relevée à
	// l'avant (droite), semelle plate en bas → repères gauche/droite et haut/bas nets.
	chaussure: [
		[0.14, 0.84],
		[0.14, 0.56],
		[0.34, 0.48],
		[0.5, 0.54],
		[0.7, 0.52],
		[0.88, 0.6],
		[0.88, 0.84],
	],
};

const SYM_CELL = 160; // côté du carré (question « miroir » et chaque scène-choix)

/* Décor commun d'une scène de miroir : le motif de DÉPART placé d'un côté de l'axe
   (gauche si axe vertical, haut si horizontal), l'axe (« miroir ») au centre, et
   le côté opposé laissé libre (le reflet y prendra place). Échelle/placement
   IDENTIQUES pour la question et pour chaque choix → seule l'image-reflet change. */
function symSceneBase(
	motif: SymMotif,
	axis: 'v' | 'h',
): { base: SymPt[]; xc: number; yc: number; mline: [SymPt, SymPt] } {
	const cw = SYM_CELL;
	const reg =
		axis === 'v'
			? { x: 16, y: 16, w: cw / 2 - 28, h: cw - 32 }
			: { x: 16, y: 16, w: cw - 32, h: cw / 2 - 28 };
	const S = Math.min(reg.w, reg.h);
	const sx = reg.x + (reg.w - S) / 2;
	const sy = reg.y + (reg.h - S) / 2;
	const base: SymPt[] = SYM_MOTIFS[motif].map(([ux, uy]) => [sx + ux * S, sy + uy * S]);
	const mline: [SymPt, SymPt] =
		axis === 'v'
			? [
					[cw / 2, 10],
					[cw / 2, cw - 10],
				]
			: [
					[10, cw / 2],
					[cw - 10, cw / 2],
				];
	return { base, xc: sx + S / 2, yc: sy + S / 2, mline };
}

const symR = ([x, y]: SymPt): SymPt => [r2(x), r2(y)];

/** Format 3 — figure de la QUESTION : la figure de départ posée devant le miroir
    (axe en pointillé), l'autre côté laissé VIDE — le reflet est à reconnaître
    parmi les choix. */
export function renderSymMiroir(motif: SymMotif, axis: 'v' | 'h'): string {
	const { base, mline } = symSceneBase(motif, axis);
	const body = symDashedSeg(symR(mline[0]), symR(mline[1])) + polygon(base.map(symR), SHAPE_FILL);
	return svgCanvas(
		SYM_CELL,
		SYM_CELL,
		'Figure et miroir',
		'Une figure posée devant un miroir (le trait en pointillé) : son reflet est à reconnaître.',
		body,
		'figure-symetrie-miroir',
		'Une figure devant un miroir',
	);
}

/** Format 3 — une SCÈNE-CHOIX cliquable : la même figure de départ, le miroir, et
    DE L'AUTRE CÔTÉ une image transformée. `reflet` = retourné (vrai miroir, calculé
    par réflexion EXACTE des points → pixel-perfect), `glisse` = même sens
    (translation), `tourne` = demi-tour (rotation). Le motif-source et l'axe sont
    répétés dans chaque choix À DESSEIN (avis pedagogue-primaire #201) : l'enfant
    VÉRIFIE le pliage au lieu de devoir imaginer le reflet de tête. SVG décoratif
    (`aria-hidden`) : le bouton porte déjà le libellé parlé du choix. */
export function renderSymImage(motif: SymMotif, axis: 'v' | 'h', t: SymTransform): string {
	const { base, xc, yc, mline } = symSceneBase(motif, axis);
	const cw = SYM_CELL;
	const img: SymPt[] = base.map(([x, y]) => {
		if (axis === 'v') {
			const dx = cw - 2 * xc; // emplacement miroir, côté opposé
			if (t === 'reflet') return [cw - x, y]; // retourné (vrai miroir)
			if (t === 'glisse') return [x + dx, y]; // même sens (translation)
			return [2 * xc - x + dx, 2 * yc - y]; // demi-tour (rotation)
		}
		const dy = cw - 2 * yc;
		if (t === 'reflet') return [x, cw - y];
		if (t === 'glisse') return [x, y + dy];
		return [2 * xc - x, 2 * yc - y + dy];
	});
	const body =
		symDashedSeg(symR(mline[0]), symR(mline[1])) +
		polygon(base.map(symR), SHAPE_FILL) +
		polygon(img.map(symR), SHAPE_FILL);
	return svgCanvas(
		SYM_CELL,
		SYM_CELL,
		'',
		'',
		body,
		'figure-symetrie-image',
		/* ariaLabel */ '',
		true,
	);
}

/* ---------- Axes de symétrie d'un polygone (#754, CM1) ----------
   Au CM1, la leçon demande COMBIEN d'axes a une figure (0 à 4), et si un trait donné en
   est un, y compris sur les diagonales du rectangle (non) et du losange (oui). Le format
   CE2 (`renderSymJuger`) ne convient pas : ses figures sont composées de plusieurs formes,
   son losange est presque carré et sa « diagonale du rectangle » est celle du carré qui
   l'encadre. D'où une famille à part, gelée hors du CE2 :
   - des polygones FRANCS, un seul `<polygon>` chacun (rapport ≥ 1,6 pour le rectangle et
     le parallélogramme, diagonales dans un rapport 1,6 pour le losange, isocèle bien plus
     haut qu'un équilatéral) ;
   - une rotation libre, pour que l'axe ne soit pas toujours vertical ;
   - un trait défini par la figure elle-même (deux sommets, deux milieux de côtés, ou un
     sommet et le milieu du côté opposé), donc une VRAIE diagonale.
   Le nombre d'axes et la réponse « ce trait est-il un axe ? » se CALCULENT sur les sommets
   (réflexion de la figure sur la droite, comparée à la figure), jamais sur une table : la
   leçon ne peut pas annoncer un axe que le dessin n'a pas. */

/** Polygones de la question « combien d'axes ? » (aucun cercle, critère 23 de #754). */
export type FormeAxes =
	| 'carre'
	| 'rectangle'
	| 'losange'
	| 'triangleEquilateral'
	| 'triangleIsocele'
	| 'trapezeIsocele'
	| 'cerfVolant'
	| 'parallelogramme'
	| 'triangleQuelconque'
	| 'triangleRectangle';

/** Trait proposé : diagonale (sommets 0-2 ou 1-3), droite des milieux de deux côtés
    opposés (côtés 0-2 ou 1-3, le côté `i` allant du sommet `i` au suivant), ou, pour un
    triangle, droite d'un sommet au milieu du côté opposé. */
export type TraitAxes =
	'diag02' | 'diag13' | 'milieux02' | 'milieux13' | 'sommet0' | 'sommet1' | 'sommet2';

const R3_2 = Math.sqrt(3) / 2;

/* Sommets dans un repère quelconque (y vers le bas), mis à l'échelle au rendu. */
const FORMES_AXES_POINTS: Record<FormeAxes, SymPt[]> = {
	carre: [
		[0, 0],
		[1, 0],
		[1, 1],
		[0, 1],
	],
	rectangle: [
		[0, 0],
		[1.8, 0],
		[1.8, 1],
		[0, 1],
	],
	// Sommets haut, droite, bas, gauche : les diagonales 0-2 et 1-3 sont les deux axes.
	losange: [
		[0.8, 0],
		[1.6, 0.5],
		[0.8, 1],
		[0, 0.5],
	],
	triangleEquilateral: [
		[0, R3_2],
		[1, R3_2],
		[0.5, 0],
	],
	// Base 1, hauteur 1,4 : côtés égaux 1,49, nettement plus longs que la base.
	triangleIsocele: [
		[0, 1.4],
		[1, 1.4],
		[0.5, 0],
	],
	trapezeIsocele: [
		[0, 1],
		[1.6, 1],
		[1.2, 0],
		[0.4, 0],
	],
	// Sommets haut, droite, bas, gauche : seule la diagonale 0-2 est un axe.
	cerfVolant: [
		[0.6, 0],
		[1.2, 0.5],
		[0.6, 1.6],
		[0, 0.5],
	],
	parallelogramme: [
		[0.5, 0],
		[2.3, 0],
		[1.8, 1],
		[0, 1],
	],
	// Côtés 1,6 / 1,12 / 1,49 : aucun égal à un autre.
	triangleQuelconque: [
		[0, 1],
		[1.6, 1],
		[1.1, 0],
	],
	// Angle droit au sommet 0, côtés de l'angle 1,8 et 1,2 : pas isocèle.
	triangleRectangle: [
		[0, 1.2],
		[1.8, 1.2],
		[0, 0],
	],
};

/** Sommets d'une forme (copie : l'appelant ne peut pas altérer la table). */
export function sommetsFormeAxes(forme: FormeAxes): SymPt[] {
	return FORMES_AXES_POINTS[forme].map(([x, y]): SymPt => [x, y]);
}

const centre = (pts: SymPt[]): SymPt => [
	pts.reduce((s, p) => s + p[0], 0) / pts.length,
	pts.reduce((s, p) => s + p[1], 0) / pts.length,
];
const milieu = (a: SymPt, b: SymPt): SymPt => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];

/* Réflexion d'un point sur la droite (a, b). */
function reflet(p: SymPt, a: SymPt, b: SymPt): SymPt {
	const dx = b[0] - a[0];
	const dy = b[1] - a[1];
	const l2 = dx * dx + dy * dy;
	const t = ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l2;
	const hx = a[0] + t * dx;
	const hy = a[1] + t * dy;
	return [2 * hx - p[0], 2 * hy - p[1]];
}

/** La droite (a, b) est-elle un axe de symétrie du polygone `pts` ? Vrai si le reflet de
    chaque sommet retombe sur un sommet (à une tolérance relative près).
    Suppose un polygone CONVEXE (les dix formes de `FORMES_AXES_POINTS` le sont) : il est
    alors l'enveloppe de ses sommets, et une symétrie de l'ensemble des sommets en est une
    de la figure. Sur un polygone non convexe, le test peut répondre vrai à tort : il ne
    vérifie pas que le reflet de chaque côté est un côté. */
export function estAxeDeSymetrie(pts: SymPt[], a: SymPt, b: SymPt): boolean {
	const taille = Math.max(...pts.map((p) => Math.hypot(p[0] - pts[0][0], p[1] - pts[0][1])));
	const eps = 1e-6 * (taille || 1);
	return pts.every((p) => {
		const q = reflet(p, a, b);
		return pts.some((s) => Math.hypot(s[0] - q[0], s[1] - q[1]) < eps);
	});
}

/** Nombre d'axes de symétrie d'un polygone CONVEXE (même hypothèse que
    `estAxeDeSymetrie`). Un axe passe par le centre des sommets (une symétrie le conserve)
    et coupe le contour en deux points, chacun un sommet ou le milieu d'un côté
    perpendiculaire à l'axe : on essaie ces droites, sans doublon de direction. Sur un
    polygone non convexe, le compte hérite de la limite de `estAxeDeSymetrie`. */
export function nombreAxesDeSymetrie(pts: SymPt[]): number {
	const c = centre(pts);
	const reperes = pts.flatMap((p, i) => [p, milieu(p, pts[(i + 1) % pts.length])]);
	const directions: number[] = [];
	for (const p of reperes) {
		if (Math.hypot(p[0] - c[0], p[1] - c[1]) < 1e-9) continue;
		if (!estAxeDeSymetrie(pts, c, p)) continue;
		const angle = (Math.atan2(p[1] - c[1], p[0] - c[0]) + Math.PI) % Math.PI;
		const deja = directions.some((d) => {
			const e = Math.abs(d - angle);
			return Math.min(e, Math.PI - e) < 1e-6;
		});
		if (!deja) directions.push(angle);
	}
	return directions.length;
}

/** Les deux points qui définissent un trait sur une forme, ou `null` si le trait n'a pas
    de sens pour elle (une diagonale de triangle, un sommet 3 de triangle…). */
export function pointsTrait(pts: SymPt[], trait: TraitAxes): [SymPt, SymPt] | null {
	const n = pts.length;
	const cote = (i: number): SymPt => milieu(pts[i], pts[(i + 1) % n]);
	if (n === 4) {
		if (trait === 'diag02') return [pts[0], pts[2]];
		if (trait === 'diag13') return [pts[1], pts[3]];
		if (trait === 'milieux02') return [cote(0), cote(2)];
		if (trait === 'milieux13') return [cote(1), cote(3)];
		return null;
	}
	if (n === 3) {
		const k = trait === 'sommet0' ? 0 : trait === 'sommet1' ? 1 : trait === 'sommet2' ? 2 : -1;
		if (k < 0) return null;
		return [pts[k], milieu(pts[(k + 1) % 3], pts[(k + 2) % 3])];
	}
	return null;
}

/** Réponses de la leçon, CALCULÉES sur la forme : nombre d'axes de la figure. */
export function nombreAxesForme(forme: FormeAxes): number {
	return nombreAxesDeSymetrie(FORMES_AXES_POINTS[forme]);
}

/** Réponses de la leçon, CALCULÉES sur la forme : ce trait est-il un axe ? */
export function traitEstAxe(forme: FormeAxes, trait: TraitAxes): boolean {
	const pts = FORMES_AXES_POINTS[forme];
	const seg = pointsTrait(pts, trait);
	return seg !== null && estAxeDeSymetrie(pts, seg[0], seg[1]);
}

const AXES_SIZE = 200;
const AXES_PAD = 30;
const AXES_DEBORD = 12; // le trait dépasse la figure de chaque côté (viewBox 200)

/** Figure de la question « combien d'axes ? » (sans `trait`) ou « ce trait est-il un
    axe ? » (avec `trait`). La forme tourne de `rotation` degrés autour du centre de ses
    sommets, puis est ajustée au cadre à échelle UNIFORME (angles et longueurs conservés).
    Le trait, en pointillé corail sur halo clair comme au CE2, passe par ses deux points
    de définition et déborde la figure. Description NEUTRE (ne souffle pas la réponse). */
export function renderSymAxes(forme: FormeAxes, rotation: number, trait?: TraitAxes): string {
	const sommets = FORMES_AXES_POINTS[forme];
	const [cx, cy] = centre(sommets);
	const rad = (rotation * Math.PI) / 180;
	const tourne = ([x, y]: SymPt): SymPt => [
		cx + (x - cx) * Math.cos(rad) - (y - cy) * Math.sin(rad),
		cy + (x - cx) * Math.sin(rad) + (y - cy) * Math.cos(rad),
	];
	const pts = sommets.map(tourne);
	const xs = pts.map((p) => p[0]);
	const ys = pts.map((p) => p[1]);
	const minX = Math.min(...xs);
	const minY = Math.min(...ys);
	const w = Math.max(...xs) - minX || 1;
	const h = Math.max(...ys) - minY || 1;
	const s = (AXES_SIZE - 2 * AXES_PAD) / Math.max(w, h);
	const offX = (AXES_SIZE - w * s) / 2;
	const offY = (AXES_SIZE - h * s) / 2;
	const place = ([x, y]: SymPt): SymPt => [offX + (x - minX) * s, offY + (y - minY) * s];
	const places = pts.map(place);
	let body = polygon(places.map(symR), SHAPE_FILL);
	const seg = trait ? pointsTrait(sommets, trait) : null;
	if (seg) {
		const a = place(tourne(seg[0]));
		const b = place(tourne(seg[1]));
		const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
		const ux = (b[0] - a[0]) / len;
		const uy = (b[1] - a[1]) / len;
		// Étendue de la figure le long du trait, pour le faire déborder des deux côtés.
		const t = places.map((p) => (p[0] - a[0]) * ux + (p[1] - a[1]) * uy);
		const t1 = Math.min(...t) - AXES_DEBORD;
		const t2 = Math.max(...t) + AXES_DEBORD;
		body += symDashedSeg(
			symR([a[0] + ux * t1, a[1] + uy * t1]),
			symR([a[0] + ux * t2, a[1] + uy * t2]),
		);
	}
	const desc = seg
		? 'Une figure et un trait proposé en pointillé : ce trait est-il un axe de symétrie ?'
		: "Une figure : combien d'axes de symétrie possède-t-elle ?";
	return svgCanvas(
		AXES_SIZE,
		AXES_SIZE,
		'Figure',
		desc,
		body,
		'figure-symetrie',
		'Figure de symétrie',
	);
}
