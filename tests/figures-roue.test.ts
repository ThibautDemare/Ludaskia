/* ============================================================
   Figure « roue » des probabilités (#760) et sa primitive `sector`.

   Tests écrits AVANT le code, par un auteur distinct de l'intégrateur. Sources : arbitrages
   du designer-ux-enfant et textes validés par le pedagogue-primaire (31/12/2026), critères
   4 et 12 de l'issue ; du contrat, seuls les NOMS et les SIGNATURES sont repris.

   Le dessin est RELU, jamais comparé à une chaîne : chaque `<path>` est lu comme une part
   de disque (centre, rayon, angle de départ, angle couvert, drapeau « grand arc »), chaque
   `<text>` comme un mot posé en (x, y). On vérifie ce qu'un enfant voit : les parts pavent
   le disque sans trou ni chevauchement, chaque couleur a autant de parts que la phrase en
   annonce, chaque mot est DANS sa part et dit sa couleur, et la phrase du lecteur d'écran
   dit la même chose que le dessin. Lecteur et témoins : `cm1-760-lecteurs(.test).ts`.

   Rien n'est appelé au chargement du module : tant que la roue n'existe pas, chaque test
   échoue seul, avec son nom.
   ============================================================ */
import { describe, it, expect } from 'vitest';
import {
	COULEURS_ROUE,
	descriptionRoue,
	partageRoue,
	renderFigure,
	renderRoue,
	sector,
} from '../src/core/figures';
import type { CouleurRoue } from '../src/core/figures';
import {
	COULEURS,
	ariaDe,
	dansLaPart,
	descDe,
	lirePart,
	mod360,
	motsDessines,
	partsDessinees,
	probaChiffree,
	titreDe,
} from './cm1-760-lecteurs';
import type { PartDessinee } from './cm1-760-lecteurs';

const CX = 120;
const CY = 120;
const R = 112;
const proche = (a: number, b: number, tol = 0.6): boolean => Math.abs(a - b) <= tol;
/** Écart angulaire, dans [0, 180]. */
const ecartAngle = (a: number, b: number): number => {
	const d = mod360(a - b);
	return Math.min(d, 360 - d);
};

/** Les roues du corpus validé, avec la phrase exacte que le lecteur d'écran doit dire. */
interface Cas {
	nom: string;
	parts: CouleurRoue[];
	petite?: number;
	phrase: string;
}
const CAS: Cas[] = [
	{
		nom: '4 parts égales, 3 rouges et 1 bleue',
		parts: ['rouge', 'rouge', 'rouge', 'bleu'],
		phrase: 'Roue partagée en 4 parts égales : 3 rouges, 1 bleue.',
	},
	{
		nom: '8 parts égales, 4 jaunes, 2 vertes, 2 bleues',
		parts: ['jaune', 'jaune', 'jaune', 'jaune', 'vert', 'vert', 'bleu', 'bleu'],
		phrase: 'Roue partagée en 8 parts égales : 4 jaunes, 2 vertes, 2 bleues.',
	},
	{
		nom: '2 parts égales, rouge et bleue',
		parts: ['rouge', 'bleu'],
		phrase: 'Roue partagée en 2 parts égales : 1 rouge, 1 bleue.',
	},
	{
		nom: '2 parts inégales, petite part de 72°',
		parts: ['rouge', 'bleu'],
		petite: 72,
		phrase:
			'Roue partagée en 2 parts inégales : une très grande part rouge et une petite part bleue.',
	},
	{
		nom: '2 parts inégales, petite part de 60° (borne basse)',
		parts: ['vert', 'jaune'],
		petite: 60,
		phrase:
			'Roue partagée en 2 parts inégales : une très grande part verte et une petite part jaune.',
	},
	{
		nom: '2 parts inégales, petite part de 90° (borne haute)',
		parts: ['bleu', 'rouge'],
		petite: 90,
		phrase:
			'Roue partagée en 2 parts inégales : une très grande part bleue et une petite part rouge.',
	},
];
const CAS_NOMMES = CAS.map((c) => [c.nom, c] as const);

/** Les parts lues, dans l'ordre du balisage ; lève si un `<path>` n'en est pas une. */
function partsLues(svg: string): PartDessinee[] {
	const lues = partsDessinees(svg);
	if (lues.some((p) => p === undefined)) throw new Error('un <path> n’est pas une part de disque');
	return lues.filter((p): p is PartDessinee => p !== undefined);
}

/** Pavage du disque : les parts se suivent sans trou ni chevauchement et font un tour. */
function ecartsPavage(parts: PartDessinee[]): string[] {
	const e: string[] = [];
	const total = parts.reduce((s, p) => s + p.etendue, 0);
	if (!proche(total, 360, 1)) e.push(`les parts couvrent ${total}°, pas 360°`);
	const triees = [...parts].sort((a, b) => a.debut - b.debut);
	triees.forEach((p, i) => {
		const suivante = triees[(i + 1) % triees.length];
		if (ecartAngle(p.debut + p.etendue, suivante.debut) > 0.6)
			e.push(
				`trou ou chevauchement entre ${p.couleur} (fin ${mod360(p.debut + p.etendue)}°) et ${suivante.couleur} (début ${suivante.debut}°)`,
			);
	});
	return e;
}

/** Les couleurs des parts, dans le sens horaire, à partir de celle qui commence en haut
 *  (−90°, soit 270°) ou juste après. */
function couleursHoraires(parts: PartDessinee[]): string[] {
	const depuisLeHaut = (p: PartDessinee): number => mod360(p.debut - 270);
	return [...parts].sort((a, b) => depuisLeHaut(a) - depuisLeHaut(b)).map((p) => p.couleur);
}
/** Égalité de deux suites à rotation près (une roue n'a pas de première part). */
const memeCycle = (a: readonly string[], b: readonly string[]): boolean =>
	a.length === b.length && a.some((_, k) => a.every((_x, i) => a[(i + k) % a.length] === b[i]));

/* ============================================================
   Primitive `sector`
   ============================================================ */

describe('sector : une part de disque, convention de polar (0° = est, sens horaire, −90° = haut)', () => {
	it('le quart en haut à droite : de −90° à 0°, centre (120, 120), rayon 112', () => {
		const p = lirePart(/\bd="([^"]*)"/.exec(sector(CX, CY, R, -90, 0))?.[1] ?? '');
		expect(p, 'chemin illisible comme une part').toBeDefined();
		expect(p?.cx).toBe(CX);
		expect(p?.cy).toBe(CY);
		expect(p?.r).toBe(R);
		expect(proche(p?.r1 ?? 0, R)).toBe(true);
		expect(proche(p?.r2 ?? 0, R)).toBe(true);
		expect(proche(p?.debut ?? -1, 270)).toBe(true);
		expect(proche(p?.etendue ?? -1, 90)).toBe(true);
		expect(p?.coherente).toBe(true);
		expect(p?.ferme).toBe(true);
	});

	it.each([
		[0, 45],
		[-90, 90],
		[10, 189],
		[10, 191],
		[90, 330],
		[-60, 240],
		[200, 260],
	])('de %s° à %s° : départ, angle couvert et drapeau « grand arc » justes', (d1, d2) => {
		const p = lirePart(/\bd="([^"]*)"/.exec(sector(CX, CY, R, d1, d2))?.[1] ?? '');
		expect(p, 'chemin illisible comme une part').toBeDefined();
		expect(ecartAngle(p?.debut ?? NaN, d1)).toBeLessThanOrEqual(0.6);
		expect(proche(p?.etendue ?? NaN, d2 - d1)).toBe(true);
		expect(p?.coherente, 'drapeau grand arc en désaccord avec l’angle couvert').toBe(true);
	});

	it('transmet les attributs demandés', () => {
		const s = sector(CX, CY, R, 0, 90, { fill: 'var(--roue-rouge)', 'stroke-width': 3 });
		expect(s).toMatch(/^<path\b/);
		expect(s).toContain('fill="var(--roue-rouge)"');
		expect(s).toContain('stroke-width="3"');
	});

	it('pure et déterministe', () => {
		expect(sector(CX, CY, R, -90, 45)).toBe(sector(CX, CY, R, -90, 45));
	});
});

/* ============================================================
   La roue : phrase, parts, mots
   ============================================================ */

describe('renderRoue : ce qui est dessiné est ce qui est dit', () => {
	it('les quatre couleurs, exactement celles qui ont un mot et une teinte', () => {
		expect([...COULEURS_ROUE].sort()).toEqual([...COULEURS].sort());
	});

	it.each(CAS_NOMMES)(
		'%s : la phrase validée, dans partageRoue, descriptionRoue, aria-label et <desc>',
		(_n, c) => {
			expect(descriptionRoue(c.parts, c.petite)).toBe(c.phrase);
			expect(partageRoue(c.parts, c.petite)).toBe(c.phrase.replace(/^Roue /, ''));
			const svg = renderRoue(c.parts, c.petite);
			expect(ariaDe(svg)).toBe(c.phrase);
			expect(descDe(svg)).toBe(c.phrase);
			expect(titreDe(svg)).toBe('Roue de couleurs');
			expect(svg).toMatch(/<svg\b[^>]*\bclass="[^"]*\bfigure-roue\b/);
			expect(svg).toMatch(/<svg\b[^>]*\brole="img"/);
			expect(svg).toMatch(/<svg\b[^>]*\bviewBox="0 0 240 240"/);
		},
	);

	it.each(CAS_NOMMES)(
		'%s : critère 12, aucune fraction dans la phrase (ni quart, ni moitié)',
		(_n, c) => {
			expect(probaChiffree(descriptionRoue(c.parts, c.petite))).toBeUndefined();
		},
	);

	it.each(CAS_NOMMES)(
		'%s : un <path> par part, tous centrés sur le disque de rayon 112, fermés',
		(_n, c) => {
			const parts = partsLues(renderRoue(c.parts, c.petite));
			expect(parts).toHaveLength(c.parts.length);
			for (const p of parts) {
				expect([p.cx, p.cy, p.r], p.couleur).toEqual([CX, CY, R]);
				expect(proche(p.r1, R) && proche(p.r2, R), `${p.couleur} : extrémités hors du cercle`).toBe(
					true,
				);
				expect(p.coherente, `${p.couleur} : drapeau grand arc incohérent`).toBe(true);
				expect(p.ferme, p.couleur).toBe(true);
			}
		},
	);

	it.each(CAS_NOMMES)('%s : les parts pavent le disque, sans trou ni chevauchement', (_n, c) => {
		expect(ecartsPavage(partsLues(renderRoue(c.parts, c.petite)))).toEqual([]);
	});

	it.each(CAS_NOMMES)('%s : les couleurs dessinées, dans l’ordre des parts, groupées', (_n, c) => {
		const vues = couleursHoraires(partsLues(renderRoue(c.parts, c.petite)));
		expect(
			memeCycle(vues, c.parts),
			`dessiné ${vues.join(', ')}, attendu ${c.parts.join(', ')}`,
		).toBe(true);
	});

	it.each(CAS_NOMMES)(
		'%s : trait var(--roue-trait), teinte var(--roue-<couleur>), aucune couleur en dur',
		(_n, c) => {
			const svg = renderRoue(c.parts, c.petite);
			for (const p of partsLues(svg)) {
				expect(p.trait).toBe('var(--roue-trait)');
				expect(COULEURS).toContain(p.couleur);
			}
			const valeurs = [...svg.matchAll(/\b(?:fill|stroke)="([^"]*)"/g)].map((m) => m[1]);
			expect(valeurs.filter((v) => v !== 'none' && !v.startsWith('var(--'))).toEqual([]);
		},
	);

	it.each(CAS_NOMMES)(
		'%s : un mot par part, DANS sa part, qui dit sa couleur, en var(--roue-encre)',
		(_n, c) => {
			const svg = renderRoue(c.parts, c.petite);
			const parts = partsLues(svg);
			const mots = motsDessines(svg);
			expect(mots).toHaveLength(parts.length);
			for (const p of parts) {
				const dedans = mots.filter((m) => dansLaPart(p, m.x, m.y));
				expect(
					dedans.map((m) => m.mot),
					`part ${p.couleur} de ${p.debut}° sur ${p.etendue}°`,
				).toEqual([p.couleur]);
			}
			for (const m of mots) {
				expect(m.fill, m.mot).toBe('var(--roue-encre)');
				expect(Math.hypot(m.x - CX, m.y - CY), `${m.mot} sur le moyeu`).toBeGreaterThanOrEqual(30);
			}
		},
	);

	it.each(CAS_NOMMES)('%s : aucune flèche ni aiguille (rien qui montre un résultat)', (_n, c) => {
		const svg = renderRoue(c.parts, c.petite);
		expect(svg).not.toMatch(/<(polygon|polyline|line|marker)\b/);
		expect(svg).not.toMatch(/marker-(start|end|mid)=/);
	});

	it.each(CAS_NOMMES)('%s : renderFigure({ kind: "roue" }) rend le même dessin', (_n, c) => {
		const spec =
			c.petite === undefined
				? { kind: 'roue' as const, parts: c.parts }
				: { kind: 'roue' as const, parts: c.parts, petite: c.petite };
		expect(renderFigure(spec).balisage).toBe(renderRoue(c.parts, c.petite));
	});

	it.each(CAS_NOMMES)('%s : pur et déterministe', (_n, c) => {
		expect(renderRoue(c.parts, c.petite)).toBe(renderRoue(c.parts, c.petite));
	});
});

/* ============================================================
   Géométrie arrêtée par le designer (31/12)
   ============================================================ */

describe('géométrie : parts égales sur les axes, petite part en bas', () => {
	it('parts égales : chacune couvre 360° / n', () => {
		for (const c of CAS.filter((x) => x.petite === undefined))
			for (const p of partsLues(renderRoue(c.parts)))
				expect(proche(p.etendue, 360 / c.parts.length), `${c.nom} : ${p.etendue}°`).toBe(true);
	});

	it('4 parts : séparations sur les axes (haut, droite, bas, gauche)', () => {
		const debuts = partsLues(renderRoue(['rouge', 'rouge', 'rouge', 'bleu'])).map((p) => p.debut);
		for (const d of debuts)
			expect(
				[0, 90, 180, 270].some((a) => ecartAngle(d, a) <= 0.6),
				`${d}°`,
			).toBe(true);
	});

	it('8 parts : une séparation tous les 45°, dont une en haut', () => {
		const debuts = partsLues(
			renderRoue(['jaune', 'jaune', 'jaune', 'jaune', 'vert', 'vert', 'bleu', 'bleu']),
		).map((p) => p.debut);
		for (const d of debuts)
			expect(ecartAngle(d, Math.round(d / 45) * 45), `${d}°`).toBeLessThanOrEqual(0.6);
		expect(debuts.some((d) => ecartAngle(d, 270) <= 0.6)).toBe(true);
	});

	it('2 parts égales : séparées par le diamètre vertical (une à droite, une à gauche)', () => {
		const debuts = partsLues(renderRoue(['rouge', 'bleu'])).map((p) => p.debut);
		expect(
			debuts.every((d) => ecartAngle(d, 90) <= 0.6 || ecartAngle(d, 270) <= 0.6),
			debuts.join(', '),
		).toBe(true);
	});

	it.each([60, 72, 90])(
		'2 parts inégales, petite part de %s° : elle mesure cet angle, centrée en bas, la grande fait le reste',
		(petite) => {
			const parts = partsLues(renderRoue(['rouge', 'bleu'], petite));
			const p = parts.find((x) => x.couleur === 'bleu');
			const g = parts.find((x) => x.couleur === 'rouge');
			expect(p, 'petite part bleue absente').toBeDefined();
			expect(g, 'grande part rouge absente').toBeDefined();
			expect(proche(p?.etendue ?? NaN, petite)).toBe(true);
			expect(proche(g?.etendue ?? NaN, 360 - petite)).toBe(true);
			expect(ecartAngle((p?.debut ?? NaN) + (p?.etendue ?? NaN) / 2, 90)).toBeLessThanOrEqual(0.6);
		},
	);
});
