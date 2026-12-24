/* ============================================================
   #754 — Options de codage des figures planes (src/core/figures/polygones.ts) :
   `renderPolygoneCote(points, labels, { marques, anglesDroits, desc })` et le nom du
   centre de `renderCercle(segment, label, centre)`.

   Deux exigences, éprouvées séparément :
   - DÉSACTIVÉES, rien ne change (critère 19 : le CE2 reste identique octet pour
     octet). On compare au rendu sans option, y compris sous la forme que transmet
     `renderFigure` (des clés présentes mais `undefined`), et sur un L dont l'encoche
     dépasse la moitié de la hauteur : c'est la figure où l'ancienne et la nouvelle règle
     de placement des cotes divergent, donc la seule où une confusion se verrait.
   - ACTIVÉES, le codage est géométriquement juste : tirets perpendiculaires au côté et
     centrés sur son milieu, carré d'angle dans l'angle du sommet demandé, cotes hors de
     la figure et à l'écart des tirets. Les attendus se mesurent sur le SVG rendu, jamais
     en relisant les constantes du code.
   Et une règle transversale : un texte d'accessibilité (`desc`, `libelle`) ne change pas
   la géométrie. Le placement enrichi se demande par `enrichi` ou se déduit du codage,
   jamais d'une description.
   ============================================================ */
import { describe, it, expect } from 'vitest';
import { renderCercle, renderPolygoneCote } from '../src/core/figures/polygones';
import { renderFigure } from '../src/core/figures';

type Pt = [number, number];

/* ---------- Lecture du SVG ---------- */

function polygones(svg: string): Pt[][] {
	return [...svg.matchAll(/<polygon points="([^"]+)"/g)].map((m) =>
		m[1].split(' ').map((s): Pt => {
			const [x, y] = s.split(',').map(Number);
			return [x, y];
		}),
	);
}
const contour = (svg: string): Pt[] => polygones(svg)[0];
function lignes(svg: string): Array<[Pt, Pt]> {
	return [
		...svg.matchAll(/<line x1="([-\d.]+)" y1="([-\d.]+)" x2="([-\d.]+)" y2="([-\d.]+)"/g),
	].map((m): [Pt, Pt] => [
		[Number(m[1]), Number(m[2])],
		[Number(m[3]), Number(m[4])],
	]);
}
function polylignes(svg: string): Pt[][] {
	return [...svg.matchAll(/<polyline points="([^"]+)"/g)].map((m) =>
		m[1].split(' ').map((s): Pt => {
			const [x, y] = s.split(',').map(Number);
			return [x, y];
		}),
	);
}
interface Texte {
	x: number;
	y: number;
	taille: number;
	contenu: string;
}
function textes(svg: string): Texte[] {
	return [...svg.matchAll(/<text x="([-\d.]+)" y="([-\d.]+)"([^>]*)>([^<]*)<\/text>/g)].map(
		(m) => ({
			x: Number(m[1]),
			y: Number(m[2]),
			taille: Number(/font-size="([\d.]+)"/.exec(m[3])?.[1] ?? NaN),
			contenu: m[4],
		}),
	);
}
const description = (svg: string): string => /<desc>([\s\S]*?)<\/desc>/.exec(svg)?.[1] ?? '';

/* ---------- Géométrie ---------- */

const milieu = (a: Pt, b: Pt): Pt => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
const dist = (a: Pt, b: Pt): number => Math.hypot(a[0] - b[0], a[1] - b[1]);
/** Distance SIGNÉE de p à la droite (a, b). */
function distSignee(p: Pt, a: Pt, b: Pt): number {
	const dx = b[0] - a[0];
	const dy = b[1] - a[1];
	return ((p[0] - a[0]) * dy - (p[1] - a[1]) * dx) / Math.hypot(dx, dy);
}
/** Position de la projection de p sur [a, b] : 0 en a, 1 en b. */
function abscisse(p: Pt, a: Pt, b: Pt): number {
	const dx = b[0] - a[0];
	const dy = b[1] - a[1];
	return ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy);
}
function dansPolygone(p: Pt, poly: Pt[]): boolean {
	let dedans = false;
	for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
		const [xi, yi] = poly[i];
		const [xj, yj] = poly[j];
		if (yi > p[1] !== yj > p[1] && p[0] < ((xj - xi) * (p[1] - yi)) / (yj - yi) + xi)
			dedans = !dedans;
	}
	return dedans;
}
const cotes = (poly: Pt[]): Array<[Pt, Pt]> =>
	poly.map((a, i): [Pt, Pt] => [a, poly[(i + 1) % poly.length]]);
/** Tirets d'égalité qui codent le côté [a, b] : un `<line>` dont le milieu est SUR le
    côté, dans sa partie centrale. */
const tiretsDu = (svg: string, a: Pt, b: Pt): Array<[Pt, Pt]> =>
	lignes(svg).filter(([p, q]) => {
		const m = milieu(p, q);
		return Math.abs(distSignee(m, a, b)) < 0.5 && Math.abs(abscisse(m, a, b) - 0.5) < 0.2;
	});

/* ---------- Figures (coordonnées « maths », y vers le haut) ---------- */

const RECT: Pt[] = [
	[0, 0],
	[8, 0],
	[8, 5],
	[0, 5],
];
const RECT_COTES = ['8', '5', '8', '5'];
const TRI_ISO: Pt[] = [
	[0, 0],
	[6, 0],
	[3, 4],
];
const TRI_COTES = ['6', '5', '5'];
const TRI_RECT: Pt[] = [
	[0, 0],
	[4, 0],
	[0, 3],
];
/* L dont l'encoche monte jusqu'aux 7/9 de la hauteur : le centre des sommets tombe à
   droite du côté intérieur vertical, donc « à l'opposé du centre » y désigne l'INTÉRIEUR. */
const L_PROFOND: Pt[] = [
	[0, 0],
	[10, 0],
	[10, 2],
	[3, 2],
	[3, 9],
	[0, 9],
];
const L_COTES = ['10', '2', '7', '7', '3', '9'];

/* ---------- Désactivées : rien ne change ---------- */

describe('options désactivées : le SVG est celui du rendu sans option (critère 19)', () => {
	const FIGURES: Array<[string, Pt[], string[]]> = [
		['rectangle', RECT, RECT_COTES],
		['triangle isocèle', TRI_ISO, TRI_COTES],
		['L profond', L_PROFOND, L_COTES],
		['L profond, un côté non coté', L_PROFOND, ['10', '2', '', '7', '3', '9']],
	];

	it.each(FIGURES)(
		'%s : objet vide, clés à undefined et passage par renderFigure donnent le même SVG que sans option',
		(_, points, labels) => {
			const ref = renderPolygoneCote(points, labels);
			expect(renderPolygoneCote(points, labels, {})).toBe(ref);
			expect(
				renderPolygoneCote(points, labels, {
					marques: undefined,
					anglesDroits: undefined,
					desc: undefined,
				}),
			).toBe(ref);
			expect(renderFigure({ kind: 'polygoneCote', points, labels }).balisage).toBe(ref);
		},
	);

	it('marques toutes à 0 et aucun angle droit, sur une figure convexe : aucun codage ajouté, cotes au même endroit', () => {
		expect(renderPolygoneCote(RECT, RECT_COTES, { marques: [0, 0, 0, 0], anglesDroits: [] })).toBe(
			renderPolygoneCote(RECT, RECT_COTES),
		);
		expect(renderPolygoneCote(TRI_ISO, TRI_COTES, { marques: [0, 0, 0], anglesDroits: [] })).toBe(
			renderPolygoneCote(TRI_ISO, TRI_COTES),
		);
	});

	it('cercle sans nom de centre (absent, undefined, vide, ou via renderFigure) : même SVG', () => {
		for (const segment of [undefined, 'rayon', 'diametre'] as const)
			for (const label of [undefined, '12 cm', '?']) {
				const ref = renderCercle(segment, label);
				expect(renderCercle(segment, label, undefined)).toBe(ref);
				expect(renderCercle(segment, label, '')).toBe(ref);
				expect(renderFigure({ kind: 'cercle', segment, label }).balisage).toBe(ref);
			}
	});
});

/* ---------- Activées : marques d'égalité ---------- */

describe("marques d'égalité : le bon nombre de tirets, sur le bon côté, perpendiculaires", () => {
	const CAS: Array<[string, Pt[], string[], number[]]> = [
		['rectangle [1, 2, 1, 2]', RECT, RECT_COTES, [1, 2, 1, 2]],
		['triangle isocèle [0, 1, 1] (côtés obliques)', TRI_ISO, TRI_COTES, [0, 1, 1]],
		['L profond [0, 2, 0, 0, 0, 2]', L_PROFOND, L_COTES, [0, 2, 0, 0, 0, 2]],
	];

	it.each(CAS)(
		'%s : chaque côté porte exactement ses tirets, et aucun tiret ne traîne ailleurs',
		(_, pts, labels, marques) => {
			const svg = renderPolygoneCote(pts, labels, { marques });
			const poly = contour(svg);
			cotes(poly).forEach(([a, b], i) => {
				expect(tiretsDu(svg, a, b), `côté ${i}`).toHaveLength(marques[i]);
			});
			expect(lignes(svg)).toHaveLength(marques.reduce((s, n) => s + n, 0));
		},
	);

	it.each(CAS)(
		'%s : chaque tiret coupe son côté à angle droit, de part et d’autre du trait',
		(_, pts, labels, marques) => {
			const svg = renderPolygoneCote(pts, labels, { marques });
			for (const [a, b] of cotes(contour(svg)))
				for (const [p, q] of tiretsDu(svg, a, b)) {
					const ux = (b[0] - a[0]) / dist(a, b);
					const uy = (b[1] - a[1]) / dist(a, b);
					const cos = ((q[0] - p[0]) * ux + (q[1] - p[1]) * uy) / dist(p, q);
					expect(Math.abs(cos)).toBeLessThan(0.02);
					expect(Math.sign(distSignee(p, a, b))).toBe(-Math.sign(distSignee(q, a, b)));
				}
		},
	);

	it('deux tirets sur un même côté : distincts et placés symétriquement autour du milieu', () => {
		const svg = renderPolygoneCote(RECT, RECT_COTES, { marques: [2, 0, 0, 0] });
		const [a, b] = cotes(contour(svg))[0];
		const [t1, t2] = tiretsDu(svg, a, b).map(([p, q]) => milieu(p, q));
		expect(dist(t1, t2)).toBeGreaterThan(3);
		expect(dist(milieu(t1, t2), milieu(a, b))).toBeLessThan(0.5);
	});
});

/* ---------- Activées : angles droits ---------- */

/** Sommet codé par un carré d'angle : ses deux extrémités sont sur les deux côtés du
    sommet, à même distance, et le coin ferme le carré. -1 si aucun sommet ne convient. */
function sommetCode(coin: Pt[], poly: Pt[]): number {
	const [q0, q1, q2] = coin;
	const n = poly.length;
	return poly.findIndex((v, i) => {
		const prec = poly[(i - 1 + n) % n];
		const suiv = poly[(i + 1) % n];
		const surCote = (p: Pt, autre: Pt): boolean =>
			Math.abs(distSignee(p, v, autre)) < 0.3 &&
			abscisse(p, v, autre) > 0 &&
			abscisse(p, v, autre) < 1;
		const bras =
			(surCote(q0, prec) && surCote(q2, suiv)) || (surCote(q0, suiv) && surCote(q2, prec));
		const carre =
			Math.abs(dist(q0, v) - dist(q2, v)) < 0.3 &&
			dist(q1, [q0[0] + q2[0] - v[0], q0[1] + q2[1] - v[1]]) < 0.3;
		return bras && carre;
	});
}

describe("angles droits : un carré d'angle, dans l'angle de chaque sommet demandé", () => {
	it.each([
		['rectangle, sommets 0 et 2', RECT, RECT_COTES, [0, 2]],
		['rectangle, les quatre sommets', RECT, RECT_COTES, [0, 1, 2, 3]],
		['triangle rectangle, sommet 0', TRI_RECT, ['4', '5', '3'], [0]],
	] as Array<[string, Pt[], string[], number[]]>)('%s', (_, pts, labels, angles) => {
		const svg = renderPolygoneCote(pts, labels, { anglesDroits: angles });
		const poly = contour(svg);
		const coins = polylignes(svg);
		expect(coins.map((c) => sommetCode(c, poly)).sort()).toEqual([...angles].sort());
		for (const c of coins) {
			const i = sommetCode(c, poly);
			const n = poly.length;
			const brasMax = Math.min(
				dist(poly[i], poly[(i + 1) % n]),
				dist(poly[i], poly[(i - 1 + n) % n]),
			);
			// Visible, mais petit devant les côtés, et tourné vers l'intérieur de l'angle.
			expect(dist(c[0], poly[i])).toBeGreaterThan(4);
			expect(dist(c[0], poly[i])).toBeLessThanOrEqual(brasMax / 2);
			expect(dansPolygone(c[1], poly)).toBe(true);
		}
	});
});

/* ---------- Activées : la figure reste lisible par les autres contrôles ---------- */

describe('codage complet : la figure garde un seul polygone, et ses seuls textes sont les cotes', () => {
	it('L profond avec marques, angle droit et description', () => {
		const labels = ['10', '2', '', '7', '3', '9'];
		const svg = renderPolygoneCote(L_PROFOND, labels, {
			marques: [0, 1, 0, 0, 0, 2],
			anglesDroits: [0, 1, 5],
			desc: 'Figure en L.',
		});
		expect(polygones(svg)).toHaveLength(1);
		expect(textes(svg).map((t) => t.contenu)).toEqual(labels.filter((l) => l !== ''));
	});
});

/* ---------- Activées : description accessible ---------- */

describe('description accessible propre à l’item', () => {
	it('remplace la description par défaut, échappée, sans rien changer d’autre à la figure', () => {
		const plain = renderPolygoneCote(RECT, RECT_COTES);
		const avec = renderPolygoneCote(RECT, RECT_COTES, {
			desc: 'Le côté marqué « ? » est à trouver <b>& vite</b>',
		});
		expect(description(avec)).not.toContain('<b>');
		expect(description(avec)).toContain('&lt;b&gt;');
		expect(description(avec)).toContain('Le côté marqué « ? » est à trouver');
		expect(description(avec)).not.toBe(description(plain));
		expect(avec).toBe(
			plain.replace(`<desc>${description(plain)}</desc>`, `<desc>${description(avec)}</desc>`),
		);
	});
});

/* ---------- Activées : cotes à l'extérieur, loin des tirets ---------- */

describe('rendu enrichi : chaque cote est hors de la figure, et à l’écart des tirets', () => {
	const DECLENCHEURS: Array<
		[string, { enrichi?: boolean; marques?: number[]; anglesDroits?: number[] }]
	> = [
		['l’option enrichi seule', { enrichi: true }],
		['des marques à 0', { marques: [0, 0, 0, 0, 0, 0] }],
		['un angle droit', { anglesDroits: [0] }],
	];

	it.each(DECLENCHEURS)(
		'L profond, dans les deux sens de parcours, déclenché par %s',
		(_, opts) => {
			for (const [sens, pts] of [
				['direct', L_PROFOND],
				['inverse', [...L_PROFOND].reverse()],
			] as Array<[string, Pt[]]>) {
				const svg = renderPolygoneCote(pts, L_COTES, opts);
				const poly = contour(svg);
				const ts = textes(svg);
				expect(ts).toHaveLength(6);
				ts.forEach((t, i) => {
					const [a, b] = cotes(poly)[i];
					expect(
						dansPolygone([t.x, t.y], poly),
						`${sens}, cote « ${t.contenu} » du côté ${i}`,
					).toBe(false);
					// Hors du trait, sans s'en éloigner au point de flotter loin du côté.
					const d = Math.abs(distSignee([t.x, t.y], a, b));
					expect(d, `${sens}, cote du côté ${i}`).toBeGreaterThan(8);
					expect(d, `${sens}, cote du côté ${i}`).toBeLessThan(30);
				});
			}
		},
	);

	it('côté horizontal marqué : le texte de la cote (demi-hauteur comprise) ne touche pas les tirets', () => {
		const svg = renderPolygoneCote(RECT, RECT_COTES, { marques: [1, 0, 2, 0] });
		const poly = contour(svg);
		const ts = textes(svg);
		for (const i of [0, 2]) {
			const [a, b] = cotes(poly)[i];
			const portee = Math.max(
				...tiretsDu(svg, a, b).flatMap(([p, q]) =>
					[p, q].map((x) => Math.abs(distSignee(x, a, b))),
				),
			);
			const t = ts[i];
			const bordTexte = Math.abs(distSignee([t.x, t.y], a, b)) - t.taille / 2;
			expect(
				bordTexte,
				`côté ${i} : bord du texte à ${bordTexte} px, tirets jusqu'à ${portee} px`,
			).toBeGreaterThan(portee);
		}
	});
});

/* ---------- Un texte d'accessibilité ne déplace rien ----------
   La description (`desc`) et le nom accessible (`libelle`) disent la figure ; ils ne la
   dessinent pas. Seuls, ils laissent donc le dessin exactement tel qu'il est sans option :
   seuls changent le nom accessible, le titre, la description et le rôle. Le L profond est la
   figure où le placement historique et le placement enrichi divergent (cote du côté
   intérieur vertical) : si un texte déclenchait le placement enrichi, c'est là qu'on le
   verrait. */

describe('un texte d’accessibilité seul ne change pas la géométrie', () => {
	/** Ce que la figure DESSINE : le SVG sans nom accessible, titre, description ni rôle. */
	const dessin = (svg: string): string =>
		svg
			.replace(/\s(?:aria-label|role)="[^"]*"/g, '')
			.replace(/<title>[\s\S]*?<\/title>/g, '')
			.replace(/<desc>[\s\S]*?<\/desc>/g, '');

	it.each([
		['une description seule', { desc: 'Figure en L : deux côtés ne portent pas leur mesure.' }],
		['un nom accessible seul', { libelle: 'Figure à 6 côtés. Tous les angles sont droits.' }],
	] as Array<[string, { desc?: string; libelle?: string }]>)(
		'L profond, dans les deux sens de parcours, avec %s : même dessin que sans option',
		(_, opts) => {
			for (const [sens, pts] of [
				['direct', L_PROFOND],
				['inverse', [...L_PROFOND].reverse()],
			] as Array<[string, Pt[]]>) {
				const ref = renderPolygoneCote(pts, L_COTES);
				const avec = renderPolygoneCote(pts, L_COTES, opts);
				// Le texte est bien pris en compte (sinon la comparaison ne prouverait rien)…
				expect(avec, sens).not.toBe(ref);
				// …et le dessin comparé garde le contour et ses six cotes.
				expect(polygones(dessin(ref)), sens).toHaveLength(1);
				expect(textes(dessin(ref)), sens).toHaveLength(6);
				expect(dessin(avec), sens).toBe(dessin(ref));
			}
		},
	);
});

/* ---------- Nom du centre du cercle ---------- */

describe('cercle : le nom du centre, quand il est donné', () => {
	function centreDuCercle(svg: string): Pt {
		const m = /<circle cx="([-\d.]+)" cy="([-\d.]+)" r="([\d.]+)" fill="var\(--ink\)"/.exec(svg);
		if (!m) throw new Error('point du centre introuvable');
		return [Number(m[1]), Number(m[2])];
	}

	it.each([undefined, 'rayon', 'diametre'] as const)(
		'segment %s : « O » écrit une fois, tout près du point du centre, sans recouvrir le point, le segment ni sa cote',
		(segment) => {
			const svg = renderCercle(segment, segment ? '12 cm' : undefined, 'O');
			const nom = textes(svg).filter((t) => t.contenu === 'O');
			expect(nom).toHaveLength(1);
			const [o] = nom;
			const c = centreDuCercle(svg);
			// Boîte approchée du glyphe : ligne de base en y, hauteur ≈ 0,75 × taille.
			const boite = {
				x1: o.x - o.taille * 0.4,
				x2: o.x + o.taille * 0.4,
				y1: o.y - o.taille * 0.75,
				y2: o.y,
			};
			const dedans = (p: Pt, marge: number): boolean =>
				p[0] > boite.x1 - marge &&
				p[0] < boite.x2 + marge &&
				p[1] > boite.y1 - marge &&
				p[1] < boite.y2 + marge;
			expect(dist([o.x, o.y], c)).toBeLessThan(30);
			expect(dedans(c, 4), 'le nom recouvre le point du centre').toBe(false);
			for (const [p, q] of lignes(svg))
				for (let k = 0; k <= 100; k++) {
					const s: Pt = [p[0] + ((q[0] - p[0]) * k) / 100, p[1] + ((q[1] - p[1]) * k) / 100];
					expect(dedans(s, 2), 'le nom recouvre le segment').toBe(false);
				}
			for (const t of textes(svg).filter((x) => x.contenu !== 'O'))
				expect(
					Math.abs(t.y - o.y) > o.taille || Math.abs(t.x - o.x) > 30,
					'le nom touche la cote',
				).toBe(true);
		},
	);
});
