/* ---------- Cotes d'un polygone coté : placement et lisibilité (#99, #754) ----------
   Où poser la mesure de chaque côté d'un polygone coté (`renderPolygoneCote`,
   polygones.ts) : mise à l'échelle dans le viewBox, géométrie des côtés, carrés d'angle
   droit à éviter, puis position de chaque cote. Pur, sans balisage : le rendu et le
   contrôle `cotesLisibles` des générateurs du CM1 partagent ce calcul, si bien que le
   contrôle juge exactement la figure dessinée. */
import { coinAngleDroitPoints, r2 } from './primitives';

export const POLY_SIZE = 200;
const POLY_PAD = 32; // marge pour loger les cotes hors du contour

/** Rendu ENRICHI d'un polygone coté (#754, périmètre au CM1). Tout est optionnel et ABSENT
    au CE2, dont la figure reste identique octet pour octet (critère 19 de #754).
    - `enrichi` : demande le placement enrichi des cotes (voir `placerCotes`) : côté
      EXTÉRIEUR calculé par le sens de parcours, distance qui tient compte de l'encombrement
      du texte et des traits d'égalité, cotes voisines écartées ;
    - `marques[i]` : nombre de petits traits d'égalité (1 ou 2) sur le côté `i`, 0 = aucun ;
      les côtés qui portent le même nombre de traits sont égaux PAR CONSTRUCTION ;
    - `anglesDroits` : index des sommets qui portent un carré d'angle droit ;
    - `desc` : description accessible propre à l'item (le côté à trouver, les côtés à déduire) ;
    - `libelle` : nom accessible (`aria-label`) propre à l'item, quand la figure porte une
      information que le nom générique tairait (mesures, côté inconnu, codage).
    Sans `enrichi`, le placement enrichi se déduit encore de `marques` ou `anglesDroits`
    (tenu par tests/polygone-cote-options.test.ts) ; ni `desc` ni `libelle` n'y entrent :
    un texte d'accessibilité ne doit pas déplacer les cotes. */
export interface PolygoneCoteOptions {
	enrichi?: boolean;
	marques?: number[];
	anglesDroits?: number[];
	desc?: string;
	libelle?: string;
}

const COTE_DECALAGE = 15; // distance de la cote au milieu du côté (viewBox 200)
const COTE_DECALAGE_MARQUE = 20; // idem quand le côté porte des traits d'égalité
export const COTE_FONTE = 13; // taille de police des cotes
/* Rendu enrichi : distances au trait où une cote se lit encore comme celle de SON côté
   (les deux distances habituelles et leurs voisines), plafond pour un côté oblique marqué,
   glissement admis le long du côté. Au-delà, la cote « flotte » et se lit mal. */
const COTE_DECALAGES = [10, 12, 15, 18, 20];
const COTE_DECALAGE_MAX = 21;
const COTE_GLISSE_MAX = 2;
const COTE_JOUR = 3; // jour minimal entre le bord du texte et le trait, ou le bout des tirets
/* Demi-longueur des traits d'égalité d'une figure cotée (rendu enrichi) : plus courte que
   sur les figures planes (MARQUE_LEN de polygones.ts) pour laisser la cote d'un côté oblique
   à sa place habituelle sans la coller aux traits (aperçu imprimé, #754). */
export const MARQUE_LEN_COTE = 7;
/* Jour exigé entre deux boîtes de cotes. Plus large à l'horizontale : deux nombres sur la
   même ligne et trop proches se lisent comme un seul (« 4 6 » lu « 46 »). */
const ECART_X = 5;
const ECART_Y = 1.5;
/* Un vrai recouvrement (de deux cotes, ou d'une cote et d'un carré d'angle droit) pèse bien
   plus qu'un simple manque de jour. */
const RECOUVREMENT = 1000;
/* Marge (px) qui absorbe l'arrondi au centième des coordonnées écrites dans le SVG. */
const LISIBLE_MARGE = 0.5;

type Pt = [number, number];
type Rect = [number, number, number, number]; // x1, y1, x2, y2

export interface GeoCote {
	mx: number;
	my: number;
	nx: number; // unité normale, vers l'extérieur
	ny: number;
	tx: number; // unité tangente
	ty: number;
}
/** Une cote posée : à `d` du milieu de son côté le long de la normale, glissée de `t` le
    long du côté. */
export interface PoseCote {
	i: number;
	lab: string;
	d: number;
	t: number;
}
export interface CoinDroit {
	sommet: Pt;
	bras: Pt[];
}

/** Demi-encombrement approché du texte d'une cote (chiffres en gras à 13 px : ~0,6 em de
    chasse par chiffre, hauteur de chiffre ~0,72 em, plus une petite réserve). */
function demiBoite(lab: string): [number, number] {
	return [0.3 * COTE_FONTE * lab.length + 1, 5.5];
}

/** Centre du texte d'une cote posée. */
export function centreCote(g: GeoCote, p: PoseCote): Pt {
	return [g.mx + g.nx * p.d + g.tx * p.t, g.my + g.ny * p.d + g.ty * p.t];
}

/** Placement enrichi demandé : explicitement, sinon déduit du codage (traits, angles
    droits). Jamais d'un texte d'accessibilité (`desc`, `libelle`) : décrire une figure ne
    doit pas en changer la géométrie (relecture qualité, #754). */
function estEnrichi(opts: PolygoneCoteOptions): boolean {
	return opts.enrichi ?? (opts.marques !== undefined || opts.anglesDroits !== undefined);
}

/** Mise en place d'un polygone coté, commune au rendu et au contrôle de lisibilité : sommets
    dans le repère SVG, géométrie des côtés, carrés d'angle droit et position des cotes. */
export function mettreEnPlace(
	points: Pt[],
	labels: string[],
	opts: PolygoneCoteOptions,
): { tp: Pt[]; geo: GeoCote[]; coins: CoinDroit[]; poses: PoseCote[] } {
	const enrichi = estEnrichi(opts);
	const xs = points.map((p) => p[0]);
	const ys = points.map((p) => p[1]);
	const minX = Math.min(...xs);
	const maxX = Math.max(...xs);
	const minY = Math.min(...ys);
	const maxY = Math.max(...ys);
	const w = maxX - minX || 1;
	const h = maxY - minY || 1;
	const scale = Math.min((POLY_SIZE - 2 * POLY_PAD) / w, (POLY_SIZE - 2 * POLY_PAD) / h);
	const offX = (POLY_SIZE - w * scale) / 2;
	const offY = (POLY_SIZE - h * scale) / 2;
	// Repère maths (y haut) → SVG (y bas), centré.
	const T = ([x, y]: Pt): Pt => [r2(offX + (x - minX) * scale), r2(offY + (maxY - y) * scale)];
	const tp = points.map(T);
	const n = tp.length;
	const geo = geometrieCotes(tp, enrichi);
	const coins = enrichi
		? (opts.anglesDroits ?? [])
				.filter((i) => i >= 0 && i < n)
				.map((i) => ({
					sommet: tp[i],
					bras: coinAngleDroitPoints(tp[i], tp[(i - 1 + n) % n], tp[(i + 1) % n]),
				}))
		: [];
	const poses = placerCotes(geo, labels, enrichi, opts.marques ?? [], coins);
	return { tp, geo, coins, poses };
}

/** Géométrie de chaque côté : milieu, normale vers l'EXTÉRIEUR (par le sens de parcours en
    rendu enrichi, sinon à l'opposé du centre des sommets : rendu historique, gelé au CE2)
    et tangente (du premier sommet vers le second). */
function geometrieCotes(tp: Pt[], enrichi: boolean): GeoCote[] {
	const n = tp.length;
	const cx = tp.reduce((s, p) => s + p[0], 0) / n;
	const cy = tp.reduce((s, p) => s + p[1], 0) / n;
	// Aire signée du polygone dans le repère SVG (y vers le bas) : son signe dit de quel
	// côté de chaque arête se trouve l'extérieur. Lue seulement en rendu enrichi.
	let aireSignee = 0;
	for (let i = 0; i < n; i++) {
		const [x1, y1] = tp[i];
		const [x2, y2] = tp[(i + 1) % n];
		aireSignee += x1 * y2 - x2 * y1;
	}
	return tp.map((a, i) => {
		const b = tp[(i + 1) % n];
		const mx = (a[0] + b[0]) / 2;
		const my = (a[1] + b[1]) / 2;
		let nx = -(b[1] - a[1]);
		let ny = b[0] - a[0];
		const len = Math.hypot(nx, ny) || 1;
		nx /= len;
		ny /= len;
		const versInterieur = enrichi ? aireSignee > 0 : (mx - cx) * nx + (my - cy) * ny < 0;
		if (versInterieur) {
			nx = -nx;
			ny = -ny;
		}
		return { mx, my, nx, ny, tx: (b[0] - a[0]) / len, ty: (b[1] - a[1]) / len };
	});
}

/** La figure cotée se lit-elle sans hésiter, une fois ses cotes posées comme au rendu (mêmes
 *  points, cotes et options) ? Faux si une cote est au moins aussi près du milieu d'un AUTRE
 *  côté (coté ou non) que du milieu du sien, ou si deux cotes se chevauchent (boîtes de
 *  `demiBoite`, sans jour exigé). Cas d'origine (#754) : une figure en L dont un côté
 *  intérieur ne mesure que 3 ou 4 cm sur une grande figure (environ 20 px) ; aucune place
 *  de cote ne sépare alors les deux milieux voisins. Pure : les générateurs retirent une
 *  figure tant qu'elle n'est pas lisible. */
export function cotesLisibles(
	points: Pt[],
	labels: string[],
	opts: PolygoneCoteOptions = {},
): boolean {
	const { geo, poses } = mettreEnPlace(points, labels, opts);
	const centres = poses.map((p) => centreCote(geo[p.i], p));
	const pres = poses.every((p, k) => {
		const [x, y] = centres[k];
		const propre = Math.hypot(x - geo[p.i].mx, y - geo[p.i].my);
		return geo.every(
			(g, j) => j === p.i || Math.hypot(x - g.mx, y - g.my) > propre + LISIBLE_MARGE,
		);
	});
	if (!pres) return false;
	for (let a = 0; a < poses.length; a++)
		for (let b = a + 1; b < poses.length; b++) {
			const [aw, ah] = demiBoite(poses[a].lab);
			const [bw, bh] = demiBoite(poses[b].lab);
			if (
				Math.abs(centres[a][0] - centres[b][0]) < aw + bw &&
				Math.abs(centres[a][1] - centres[b][1]) < ah + bh
			)
				return false;
		}
	return true;
}

/* ---------- Placement des cotes ---------- */

/** Ce que le placement enrichi lit de la figure, une fois pour toutes. */
interface Placement {
	geo: GeoCote[];
	marques: number[];
	boitesCoins: Rect[];
	habituelle: number[]; // distance habituelle de chaque cote, dans l'ordre des poses
}

/** Position des cotes. Au CE2 (rendu historique, gelé) : à COTE_DECALAGE du milieu du côté.
 *  En rendu enrichi, chaque cote part de sa place habituelle (COTE_DECALAGE, ou
 *  COTE_DECALAGE_MARQUE sur un côté marqué), reculée si le coin de sa boîte frôle le trait
 *  ou les traits d'égalité (côté oblique). Puis, quand deux cotes se chevauchent ou qu'une
 *  cote recouvre un carré d'angle droit (coin rentrant d'une figure en L aux petits côtés),
 *  on cherche pour elles la place la plus proche de l'habituelle parmi les distances
 *  COTE_DECALAGES et un glissement d'au plus COTE_GLISSE_MAX, sans jamais qu'une cote se
 *  lise comme celle d'un autre côté. Si aucune place ne libère tout, on garde celle qui
 *  chevauche le moins : sur des côtés très courts, les deux places habituelles se
 *  confondent et l'écart possible ne suffit pas toujours. Ces figures-là, c'est au
 *  générateur de les écarter (`cotesLisibles`). */
function placerCotes(
	geo: GeoCote[],
	labels: string[],
	enrichi: boolean,
	marques: number[],
	coins: CoinDroit[],
): PoseCote[] {
	const poses: PoseCote[] = [];
	geo.forEach((_, i) => {
		const lab = labels[i];
		if (lab) poses.push({ i, lab, d: COTE_DECALAGE, t: 0 }); // côté non coté : aucune cote
	});
	if (!enrichi) return poses;

	const habituelle = poses.map((p) => {
		const base = (marques[p.i] ?? 0) > 0 ? COTE_DECALAGE_MARQUE : COTE_DECALAGE;
		return Math.min(COTE_DECALAGE_MAX, Math.max(base, distanceMin(geo, marques, p)));
	});
	poses.forEach((p, k) => (p.d = habituelle[k]));
	const pl: Placement = { geo, marques, boitesCoins: coins.map(boiteCoin), habituelle };
	poses.forEach((p, k) => ecarter(pl, poses, p, k));
	return poses;
}

/** Distance minimale au trait : le bord de la boîte (mesuré le long de la normale) garde
    COTE_JOUR de jour avec le trait, et avec le bout des tirets sur un côté marqué. */
function distanceMin(geo: GeoCote[], marques: number[], p: PoseCote): number {
	const g = geo[p.i];
	const [bw, bh] = demiBoite(p.lab);
	const portee = bw * Math.abs(g.nx) + bh * Math.abs(g.ny);
	const tirets = (marques[p.i] ?? 0) > 0 ? MARQUE_LEN_COTE : 0;
	return Math.min(COTE_DECALAGE_MAX, tirets + COTE_JOUR + portee);
}

/** Boîte englobante d'un carré d'angle droit, avec 1 px de jour. */
function boiteCoin(coin: CoinDroit): Rect {
	const pts = [coin.sommet, ...coin.bras];
	const xs = pts.map((v) => v[0]);
	const ys = pts.map((v) => v[1]);
	return [Math.min(...xs) - 1, Math.min(...ys) - 1, Math.max(...xs) + 1, Math.max(...ys) + 1];
}

/** Aire commune de la boîte d'une cote (centre c, demi-tailles) et d'un rectangle. */
function recouvre(c: Pt, [bw, bh]: [number, number], [x1, y1, x2, y2]: Rect): number {
	return (
		Math.max(0, Math.min(c[0] + bw, x2) - Math.max(c[0] - bw, x1)) *
		Math.max(0, Math.min(c[1] + bh, y2) - Math.max(c[1] - bh, y1))
	);
}

/** Gêne (en aire) d'une cote face à d'autres cotes : recouvrement, puis manque de jour. */
function gene(pl: Placement, p: PoseCote, autres: PoseCote[]): number {
	const c = centreCote(pl.geo[p.i], p);
	const boite = demiBoite(p.lab);
	let total = 0;
	for (const q of autres) {
		if (q.i === p.i) continue;
		const [qx, qy] = centreCote(pl.geo[q.i], q);
		const [qw, qh] = demiBoite(q.lab);
		total +=
			RECOUVREMENT * recouvre(c, boite, [qx - qw, qy - qh, qx + qw, qy + qh]) +
			recouvre(c, boite, [
				qx - qw - ECART_X,
				qy - qh - ECART_Y,
				qx + qw + ECART_X,
				qy + qh + ECART_Y,
			]);
	}
	return total;
}

/** Gêne (en aire) d'une cote posée sur un carré d'angle droit. */
function geneCoins(pl: Placement, p: PoseCote): number {
	const c = centreCote(pl.geo[p.i], p);
	return pl.boitesCoins.reduce((s, b) => s + RECOUVREMENT * recouvre(c, demiBoite(p.lab), b), 0);
}

/** Une cote se lit comme celle de SON côté : elle est plus près d'une place habituelle de
    son côté que de la zone habituelle (de part et d'autre du trait) de tout autre côté. */
function attribuable(geo: GeoCote[], p: PoseCote): boolean {
	const dPremier = COTE_DECALAGES[0];
	const dDernier = COTE_DECALAGES[COTE_DECALAGES.length - 1];
	const propre = Math.min(...COTE_DECALAGES.map((d) => Math.hypot(p.t, p.d - d)));
	const [x, y] = centreCote(geo[p.i], p);
	return geo.every(
		(g, j) =>
			j === p.i ||
			[1, -1].every(
				(s) =>
					distanceSegment(
						[x, y],
						[g.mx + s * g.nx * dPremier, g.my + s * g.ny * dPremier],
						[g.mx + s * g.nx * dDernier, g.my + s * g.ny * dDernier],
					) >
					propre + 0.5,
			),
	);
}

/** Places admises pour la cote `p` (k-ième pose) : une distance habituelle (ou la sienne),
    un glissement entier d'au plus COTE_GLISSE_MAX, et attribuable à son côté. */
function candidates(pl: Placement, p: PoseCote, k: number): PoseCote[] {
	const min = distanceMin(pl.geo, pl.marques, p);
	const ds = [...new Set([pl.habituelle[k], ...COTE_DECALAGES])].filter(
		(d) => d >= min && d <= COTE_DECALAGE_MAX,
	);
	const out: PoseCote[] = [];
	for (const d of ds)
		for (let t = -COTE_GLISSE_MAX; t <= COTE_GLISSE_MAX; t++) {
			const c = { ...p, d, t };
			if (attribuable(pl.geo, c)) out.push(c);
		}
	return out;
}

/** Écart d'une place à la place habituelle de la k-ième cote. */
function cout(pl: Placement, c: PoseCote, k: number): number {
	return Math.abs(c.d - pl.habituelle[k]) + Math.abs(c.t);
}

/** Le candidat de moindre gêne, puis de moindre écart à l'habituelle ; à égalité, le premier
    (la place actuelle, toujours proposée en tête). */
function meilleur<T>(candidats: T[], evaluer: (c: T) => [number, number]): T {
	let choix = candidats[0];
	let geneMin = Infinity;
	let coutMin = Infinity;
	for (const c of candidats) {
		const [g, k] = evaluer(c);
		if (g < geneMin - 1e-9 || (Math.abs(g - geneMin) <= 1e-9 && k < coutMin)) {
			geneMin = g;
			coutMin = k;
			choix = c;
		}
	}
	return choix;
}

/** Libère la k-ième cote `p` si elle gêne : avec la cote qu'elle chevauche (les deux
    bougent), sinon seule (elle recouvre un carré d'angle droit). */
function ecarter(pl: Placement, poses: PoseCote[], p: PoseCote, k: number): void {
	if (gene(pl, p, poses) + geneCoins(pl, p) === 0) return;
	const kq = poses.findIndex((q) => q.i !== p.i && gene(pl, p, [q]) > 0);
	if (kq < 0) {
		const autres = poses.filter((x) => x !== p);
		const choix = meilleur([{ ...p }, ...candidates(pl, p, k)], (cp) => [
			gene(pl, cp, autres) + geneCoins(pl, cp),
			cout(pl, cp, k),
		]);
		p.d = choix.d;
		p.t = choix.t;
		return;
	}
	const q = poses[kq];
	const autres = poses.filter((x) => x !== p && x !== q);
	const candQ = [{ ...q }, ...candidates(pl, q, kq)];
	const paires = [{ ...p }, ...candidates(pl, p, k)].flatMap((cp) =>
		candQ.map((cq): [PoseCote, PoseCote] => [cp, cq]),
	);
	const [cp, cq] = meilleur(paires, ([a, b]) => [
		gene(pl, a, [...autres, b]) + geneCoins(pl, a) + gene(pl, b, autres) + geneCoins(pl, b),
		cout(pl, a, k) + cout(pl, b, kq),
	]);
	p.d = cp.d;
	p.t = cp.t;
	q.d = cq.d;
	q.t = cq.t;
}

/** Distance du point p au segment [a, b]. */
function distanceSegment(p: Pt, a: Pt, b: Pt): number {
	const dx = b[0] - a[0];
	const dy = b[1] - a[1];
	const l2 = dx * dx + dy * dy;
	const u = l2 === 0 ? 0 : Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l2));
	return Math.hypot(p[0] - (a[0] + u * dx), p[1] - (a[1] + u * dy));
}
