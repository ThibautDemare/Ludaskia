/* ============================================================
   Primitives bas niveau du moteur de figures SVG (#88).
   Socle PARTAGÉ par toutes les familles de figures (horloge, polygones,
   solides, fractions, symétrie, angles, groupes) : fonctions de tracé
   (`line`, `circle`, `polygon`…), enveloppe accessible (`svgCanvas`),
   utilitaires géométriques (`pointOnCircle`, `polar`, `r2`) et tokens de
   style réutilisés d'une famille à l'autre (`SHAPE_FILL`, `ANGLE_MARK`).
   Aucun accès DOM : chaque fonction renvoie une CHAÎNE de balisage.
   Toute nouvelle figure se COMPOSE avec ces primitives — jamais de SVG
   écrit « à la main » dans une leçon. ============================================================ */
import { escapeHTML } from '../utils';

export type Attrs = Record<string, string | number>;

/** Sérialise un dictionnaire d'attributs SVG (valeurs numériques telles quelles). */
export function attrs(a: Attrs): string {
	return Object.entries(a)
		.map(([k, v]) => `${k}="${v}"`)
		.join(' ');
}

/** Arrondi à 2 décimales (coordonnées SVG propres et déterministes). */
export function r2(n: number): number {
	return Math.round(n * 100) / 100;
}

/** Point sur un cercle : angle en degrés depuis midi (12 h), sens horaire. */
export function pointOnCircle(cx: number, cy: number, r: number, deg: number): [number, number] {
	const rad = (deg * Math.PI) / 180;
	return [cx + r * Math.sin(rad), cy - r * Math.cos(rad)];
}

export function line(x1: number, y1: number, x2: number, y2: number, a: Attrs = {}): string {
	return `<line ${attrs({ x1, y1, x2, y2, ...a })} />`;
}
export function circle(cx: number, cy: number, r: number, a: Attrs = {}): string {
	return `<circle ${attrs({ cx, cy, r, ...a })} />`;
}
export function ellipse(cx: number, cy: number, rx: number, ry: number, a: Attrs = {}): string {
	return `<ellipse ${attrs({ cx, cy, rx, ry, ...a })} />`;
}
export function rect(x: number, y: number, w: number, h: number, a: Attrs = {}): string {
	return `<rect ${attrs({ x, y, width: w, height: h, ...a })} />`;
}
export function polygon(points: Array<[number, number]>, a: Attrs = {}): string {
	const pts = points.map(([x, y]) => `${x},${y}`).join(' ');
	return `<polygon ${attrs({ points: pts, ...a })} />`;
}
export function polyline(points: Array<[number, number]>, a: Attrs = {}): string {
	const pts = points.map(([x, y]) => `${x},${y}`).join(' ');
	return `<polyline ${attrs({ points: pts, ...a })} />`;
}
export function text(x: number, y: number, content: string, a: Attrs = {}): string {
	return `<text ${attrs({ x, y, ...a })}>${escapeHTML(content)}</text>`;
}

/** Point en coordonnées polaires (convention « maths-écran » : 0° = est, sens
    HORAIRE à l'écran car y descend). Distincte de `pointOnCircle` (repère horloge,
    0° = midi) : ici l'angle est mesuré depuis l'horizontale, naturel pour un angle. */
export function polar(cx: number, cy: number, r: number, deg: number): [number, number] {
	const rad = (deg * Math.PI) / 180;
	return [r2(cx + r * Math.cos(rad)), r2(cy + r * Math.sin(rad))];
}

/** Arc de cercle (path SVG) de `deg1` à `deg2` autour de (cx, cy), rayon r — même
    convention d'angle que `polar`. Le sens du tracé suit le signe de l'écart
    (deg2 ≥ deg1 → horaire) ; large-arc au-delà d'un demi-tour. `fill="none"` à poser
    par l'appelant. */
export function arc(
	cx: number,
	cy: number,
	r: number,
	deg1: number,
	deg2: number,
	a: Attrs = {},
): string {
	const [x1, y1] = polar(cx, cy, r, deg1);
	const [x2, y2] = polar(cx, cy, r, deg2);
	const delta = deg2 - deg1;
	const large = Math.abs(delta) > 180 ? 1 : 0;
	const sweep = delta >= 0 ? 1 : 0;
	return `<path d="M ${x1} ${y1} A ${r} ${r} 0 ${large} ${sweep} ${x2} ${y2}" ${attrs(a)} />`;
}

/** Part de disque (path SVG fermé) de `deg1` à `deg2` autour de (cx, cy), rayon r — même
    convention d'angle que `polar` (0° = est, sens HORAIRE, −90° = haut), avec
    `deg1 < deg2` et un écart de STRICTEMENT moins d'un tour (à 360°, les deux extrémités
    de l'arc coïncident et SVG ne trace rien). Le tracé part du centre, longe l'arc dans
    le sens horaire et revient au centre (#760, roue des probabilités). */
export function sector(
	cx: number,
	cy: number,
	r: number,
	deg1: number,
	deg2: number,
	a: Attrs = {},
): string {
	const [x1, y1] = polar(cx, cy, r, deg1);
	const [x2, y2] = polar(cx, cy, r, deg2);
	const large = deg2 - deg1 > 180 ? 1 : 0;
	return `<path d="M ${cx} ${cy} L ${x1} ${y1} A ${r} ${r} 0 ${large} 1 ${x2} ${y2} Z" ${attrs(a)} />`;
}

/** Enveloppe SVG accessible : viewBox (w×h), role="img", titre + description.
    `ariaLabel` par défaut = `title` : le cas le plus courant est un libellé identique
    au titre, on ne le répète alors pas ; ne le préciser que lorsqu'il diffère (libellé
    plus explicite pour le lecteur d'écran).
    `decorative` : SVG purement DÉCORATIF (`aria-hidden`, sans role/label/titre) —
    à n'utiliser que lorsqu'un parent déjà nommé porte le sens (ex. une figure rendue
    DANS un bouton-choix QCM, dont le `aria-label` décrit déjà le choix). */
export function svgCanvas(
	w: number,
	h: number,
	title: string,
	desc: string,
	body: string,
	cls = '',
	ariaLabel: string = title,
	decorative = false,
	intrinsic = false,
): string {
	return enveloppeSvg(
		{
			w,
			h,
			classe: `figure-svg${cls ? ' ' + cls : ''}`,
			titre: title,
			desc,
			ariaLabel,
			decoratif: decorative,
			intrinseque: intrinsic,
		},
		body,
	);
}

/** Options de `enveloppeSvg`. `titre` et `desc` absents : ni `<title>` ni `<desc>`, le
 *  libellé accessible suffit (une suite de motifs nomme chaque étape par son `aria-label`,
 *  et un `<title>` le répéterait en infobulle). */
export interface EnveloppeSvg {
	w: number;
	h: number;
	/** Classe(s) du `<svg>`, posées telles quelles (`svgCanvas` y met `figure-svg`). */
	classe: string;
	titre?: string;
	desc?: string;
	ariaLabel?: string;
	decoratif?: boolean;
	intrinseque?: boolean;
}

/** Enveloppe `<svg>` accessible, partagée par `svgCanvas` (classe `figure-svg`) et par les
    figures qui ne doivent PAS hériter des règles de `.figure-svg` (suite de motifs, #826 :
    largeur, hauteur dans un bouton-choix, impression). Sortie de `svgCanvas` inchangée. */
export function enveloppeSvg(o: EnveloppeSvg, body: string): string {
	// Taille INTRINSÈQUE (#253) : par défaut une figure n'a NI width NI height (elle épouse
	// son conteneur via le CSS `.figure-svg`). Quand `intrinseque` est demandé, on émet
	// width/height = viewBox : la figure garde alors une taille physique PROPORTIONNELLE à sa
	// grille (une 6×6 paraît plus grande qu'une 3×3), plafonnée en CSS. Sert à la paire de
	// quadrillages « aire » à comparer, où la taille EST une information.
	const size = o.intrinseque ? `width="${o.w}" height="${o.h}" ` : '';
	if (o.decoratif) {
		return (
			`<svg class="${o.classe}" ${size}viewBox="0 0 ${o.w} ${o.h}" aria-hidden="true" ` +
			`xmlns="http://www.w3.org/2000/svg">${body}</svg>`
		);
	}
	const titre = o.titre === undefined ? '' : `<title>${escapeHTML(o.titre)}</title>`;
	const desc = o.desc === undefined ? '' : `<desc>${escapeHTML(o.desc)}</desc>`;
	return (
		`<svg class="${o.classe}" ${size}viewBox="0 0 ${o.w} ${o.h}" ` +
		`role="img" aria-label="${escapeHTML(o.ariaLabel ?? o.titre ?? '')}" xmlns="http://www.w3.org/2000/svg">` +
		`${titre}${desc}${body}</svg>`
	);
}

/* ---------- Tokens de style partagés entre familles ----------
   Regroupés ici car réutilisés par plusieurs familles : centraliser garde le
   graphe de dépendances en étoile (chaque famille dépend de primitives, jamais
   d'une autre famille). */

/** Remplissage d'une figure PLEINE : `--accent-soft` + contour `--accent`.
    Partagé par polygones (figures planes, boîtes de solides) et symétrie. */
export const SHAPE_FILL = {
	fill: 'var(--accent-soft)',
	stroke: 'var(--accent)',
	'stroke-width': 3,
	'stroke-linejoin': 'round',
} as const;

/** Trait de CODAGE d'un angle droit (équerre / carré de codage) : `--ink` (robuste à
    tous les thèmes), extrémités arrondies, sans remplissage. Partagé par `renderAngle`
    (angles) et `coinAngleDroit` (codage des figures planes, #326) : même convention
    d'équerre → un seul token pour un rendu cohérent. */
export const ANGLE_MARK = {
	fill: 'none',
	stroke: 'var(--ink)',
	'stroke-width': 2.5,
	'stroke-linecap': 'round',
	'stroke-linejoin': 'round',
} as const;

export const COIN_DROIT_LEN = 13; // côté du carré de codage d'angle droit DANS une figure (viewBox 200)

/** Les trois points de la ligne brisée du carré de codage d'un angle droit au sommet `V`
    d'un polygone (le 4e coin est le sommet), logé DANS le coin et orienté le long des deux
    côtés adjacents (V→P et V→N) : il SUIT la rotation de la figure (#326). La taille est
    bornée à 30 % du plus court côté adjacent (figures/côtés courts). Partagé par le codage
    des figures planes (`polygones.ts`) et le placement des cotes (`cotes.ts`), qui l'évite. */
export function coinAngleDroitPoints(
	V: [number, number],
	P: [number, number],
	N: [number, number],
): Array<[number, number]> {
	const uLen = Math.hypot(P[0] - V[0], P[1] - V[1]) || 1;
	const wLen = Math.hypot(N[0] - V[0], N[1] - V[1]) || 1;
	const ux = (P[0] - V[0]) / uLen;
	const uy = (P[1] - V[1]) / uLen;
	const wx = (N[0] - V[0]) / wLen;
	const wy = (N[1] - V[1]) / wLen;
	const L = Math.min(COIN_DROIT_LEN, 0.3 * Math.min(uLen, wLen));
	return [
		[r2(V[0] + ux * L), r2(V[1] + uy * L)],
		[r2(V[0] + (ux + wx) * L), r2(V[1] + (uy + wy) * L)],
		[r2(V[0] + wx * L), r2(V[1] + wy * L)],
	];
}
