/* ============================================================
   #754 — Gates retenus en relecture (réouverture au CM1 du périmètre, de la symétrie,
   du cercle et de l'heure ; leçon « choisir l'unité »). Un `describe` par gate.
   Les attendus se dérivent des RÈGLES de relecture, jamais du générateur :
   1. aucun signe cité seul (« ? », « = »…) dans ce qui se lit ou s'entend ;
   2. « situer un point » : l'explication compare la distance au rayon, dans le bon sens ;
   3. le nom accessible de la figure de périmètre CM1 dit ce que l'enfant voyant lit dessus ;
   4. graduations des minutes épaissies au CM1, cadran du CE2 inchangé ;
   5. chaque cote de la figure CM1 reste près de son côté, sans chevauchement (reste borné) ;
      les items de secours des générateurs à figure tiennent la même règle, une réponse
      juste et des côtés sans mesure déductibles ;
   6. « choisir l'unité » : un leurre d'une autre grandeur seulement quand l'item l'impose
      au CE2, une part bornée au CM1 ;
   7. la génération CM1 du périmètre finit et rend des items valides même si l'aléa est figé.
   Échantillons larges à graine fixe : un échec se rejoue à l'identique. Pas de DOM : les
   figures sont des chaînes SVG.
   ============================================================ */
import { afterEach, describe, it, expect, vi } from 'vitest';
import { getLessonById, type LessonDef } from '../src/core/catalog';
import type { Exercise } from '../src/core/exercise';
import { cotesLisibles, renderFigure, type FigureSpec } from '../src/core/figures';
import { recetteDe } from '../src/core/recette-fragment';
import { withSeed } from '../src/core/utils';
import { figureEnLDeSecours, libelleFigureCm1 } from '../src/data/maths/perimetre';
import { itemsDeSecoursCm1 } from '../src/data/maths/perimetre-cm1';
import { signesCites } from './gardes-langue';

type Niveau = 'ce2' | 'cm1';
type Pt = [number, number];

function lecon(id: string): LessonDef {
	const l = getLessonById(id);
	if (!l) throw new Error(`leçon absente : ${id}`);
	return l;
}
const PERIMETRE = lecon('mes-perimetre-cotes');
const CERCLE = lecon('geom-cercle');
const SYMETRIE = lecon('geo-symetrie-axiale');
const UNITE = lecon('mes-choisir-unite');
const HEURE = lecon('mes-lecture-heure');

const TIRAGES = 2_000;

/** `n` items de la leçon au niveau donné, répartis à parts égales entre les modes proposés
 *  à ce niveau (ou dans le seul `mode` demandé). */
function tirer(l: LessonDef, level: Niveau, graine: number, n = TIRAGES, mode?: string) {
	const modes = mode
		? [mode]
		: (l.exerciseType.modes
				?.filter((m) => !m.levels || m.levels.includes(level))
				.map((m) => m.id) ?? [undefined]);
	return withSeed(graine, () =>
		Array.from({ length: n }, (_, i): Exercise => {
			const m = modes[i % modes.length];
			return l.exerciseType.generate(m ? { level, mode: m } : { level });
		}),
	);
}

/* ---------- Lecture d'une figure SVG ---------- */

const ENTITES: Record<string, string> = {
	'&amp;': '&',
	'&lt;': '<',
	'&gt;': '>',
	'&quot;': '"',
	'&#39;': "'",
};
function texteBrut(s: string): string {
	return s.replace(/&(?:amp|lt|gt|quot|#39);/g, (e) => ENTITES[e]);
}
function attribut(balise: string, nom: string): string | null {
	const m = new RegExp(`\\s${nom}="([^"]*)"`).exec(balise);
	return m ? texteBrut(m[1]) : null;
}
function nombre(balise: string, nom: string): number {
	const v = attribut(balise, nom);
	if (v === null || Number.isNaN(Number(v))) throw new Error(`${nom} absent de ${balise}`);
	return Number(v);
}
function figureDe(ex: Exercise): string | null {
	return 'figure' in ex && ex.figure ? ex.figure.balisage : null;
}
function racine(svg: string): string {
	return /<svg\b[^>]*>/.exec(svg)?.[0] ?? '';
}
/** Nom accessible : l'`aria-label` de la racine l'emporte, à défaut le `<title>`. */
function nomAccessible(svg: string): string | null {
	const aria = attribut(racine(svg), 'aria-label');
	if (aria !== null) return aria;
	const titre = /<title>([^<]*)<\/title>/.exec(svg);
	return titre ? texteBrut(titre[1]) : null;
}
/** Ce que la figure fait LIRE ou ENTENDRE (nom accessible, titres, descriptions), pas ce
 *  qu'elle dessine : les `<text>` du dessin peuvent porter « ? » (exception du gate 1). */
function textesAccessibles(svg: string): string[] {
	const out: string[] = [];
	const aria = attribut(racine(svg), 'aria-label');
	if (aria !== null) out.push(aria);
	for (const m of svg.matchAll(/<(title|desc)>([^<]*)<\/\1>/g)) out.push(texteBrut(m[2]));
	return out;
}
interface TexteSvg {
	contenu: string;
	x: number;
	y: number;
	taille: number;
	ancre: string;
	ligne: string;
}
function textesDessines(svg: string): TexteSvg[] {
	return [...svg.matchAll(/<text\b([^>]*)>([^<]*)<\/text>/g)].map((m) => ({
		contenu: texteBrut(m[2]).trim(),
		x: nombre(m[1], 'x'),
		y: nombre(m[1], 'y'),
		taille: nombre(m[1], 'font-size'),
		ancre: attribut(m[1], 'text-anchor') ?? 'start',
		ligne: attribut(m[1], 'dominant-baseline') ?? 'alphabetic',
	}));
}

/** Tous les textes d'un item qu'un enfant lit ou entend : chaînes et listes de chaînes
 *  de l'item (énoncé, explication, phrase lue, choix, réponse affichée…), plus ce que sa
 *  figure fait lire. Énuméré depuis l'item : un champ ajouté demain y entre seul. Seules
 *  exclusions : le format, la figure (traitée à part) et les variantes de saisie acceptées,
 *  jamais affichées. */
const CHAMPS_NON_LUS = new Set(['type', 'figure', 'answers']);
function textesItem(ex: Exercise): string[] {
	const champs: Record<string, unknown> = { ...ex };
	const out: string[] = [];
	for (const [cle, v] of Object.entries(champs)) {
		if (CHAMPS_NON_LUS.has(cle)) continue;
		if (typeof v === 'string') out.push(v);
		else if (Array.isArray(v)) for (const x of v) if (typeof x === 'string') out.push(x);
	}
	const svg = figureDe(ex);
	if (svg) out.push(...textesAccessibles(svg));
	return out;
}

/* ============================================================
   Gate 1 — Un signe ne se cite pas seul entre guillemets (« ? », « = », « , ») : le
   lecteur d'écran le tait ou l'écorche, l'œil n'y voit qu'une tache. Règle et détecteur :
   `signesCites` (tests/gardes-langue.ts). Le dessin peut porter « ? » ; le texte, le nom
   accessible et la description non.
   ============================================================ */

describe('Gate 1 : aucun signe cité seul dans ce qui se lit ou s’entend', () => {
	const cas: Array<[string, LessonDef, Niveau, number]> = [
		['périmètre CM1', PERIMETRE, 'cm1', 1101],
		['cercle CM1', CERCLE, 'cm1', 1102],
		['symétrie CM1', SYMETRIE, 'cm1', 1103],
		['choisir l’unité CE2', UNITE, 'ce2', 1104],
		['choisir l’unité CM1', UNITE, 'cm1', 1105],
	];
	it.each(cas)(
		'%s : énoncés, explications, choix, nom accessible et description',
		(_n, l, niveau, graine) => {
			const items = tirer(l, niveau, graine);
			const fautes = new Set<string>();
			let textes = 0;
			for (const ex of items)
				for (const t of textesItem(ex)) {
					textes++;
					for (const f of signesCites(t)) fautes.add(f);
				}
			// Plancher : au moins un texte de plus que l'énoncé par item (réponse, choix…).
			expect(textes).toBeGreaterThan(items.length);
			expect([...fautes].slice(0, 10)).toEqual([]);
		},
	);

	it('témoin : un « ? » cité dans le nom accessible ou la description est vu, pas celui du dessin', () => {
		const svg = tirer(PERIMETRE, 'cm1', 1106, 200)
			.map(figureDe)
			.find((s): s is string => s !== null && />\?<\/text>/.test(s));
		if (!svg) throw new Error('aucune figure CM1 à côté inconnu dans le tirage');
		const lu = (s: string) => textesAccessibles(s).flatMap(signesCites);
		expect(lu(svg)).toEqual([]);
		const dessin = svg.replace('</svg>', '<text x="1" y="1" font-size="13">« ? »</text></svg>');
		expect(lu(dessin)).toEqual([]);
		const nom = svg.replace(/aria-label="/, 'aria-label="Le côté « ? » est à trouver. ');
		expect(lu(nom)).toHaveLength(1);
		const desc = svg.replace('</desc>', ' Le côté « ? » est à trouver.</desc>');
		expect(lu(desc)).toHaveLength(1);
	});
});

/* ============================================================
   Gate 2 — « Situer un point » (cercle CM1). Définition du programme : un point est sur
   le cercle si sa distance au centre ÉGALE le rayon, dans le disque (à l'intérieur) si
   elle est plus petite, à l'extérieur si elle est plus grande. Le rayon se lit dans
   l'énoncé : donné tel quel, ou moitié du diamètre (le piège : comparer au diamètre).
   L'explication dit la comparaison en entier, dans le bon sens.
   ============================================================ */

type Position = 'dans' | 'sur' | 'exterieur';
const COMPARAISON: Record<Position, string> = {
	dans: 'elle est plus petite que le rayon',
	sur: 'elle est égale au rayon',
	exterieur: 'elle est plus grande que le rayon',
};
function positionDite(reponse: string): Position | null {
	if (/ext[ée]rieur/i.test(reponse)) return 'exterieur';
	if (/^sur le cercle/i.test(reponse)) return 'sur';
	if (/int[ée]rieur/i.test(reponse)) return 'dans';
	return null;
}
function lireSituation(q: string): { r: number; d: number; parDiametre: boolean } | null {
	const ray = /rayon\D*?(\d+)\s*cm/i.exec(q);
	const dia = /diamètre\D*?(\d+)\s*cm/i.exec(q);
	const dist = /(\d+)\s*cm\s+du\s+centre/i.exec(q);
	if (!dist || Boolean(ray) === Boolean(dia)) return null;
	const r = ray ? Number(ray[1]) : Number(dia?.[1]) / 2;
	return { r, d: Number(dist[1]), parDiametre: !ray };
}

describe('Gate 2 : « situer un point » (cercle CM1), explication cohérente avec la distance et le rayon', () => {
	const situer = tirer(CERCLE, 'cm1', 1201, TIRAGES, 'qcm').filter(
		(ex) => positionDite(ex.type === 'qcm' ? ex.answer : '') !== null,
	);

	it('chaque item : réponse et explication suivent la comparaison distance / rayon lue dans l’énoncé', () => {
		const fautes: string[] = [];
		for (const ex of situer) {
			if (ex.type !== 'qcm') continue;
			const s = lireSituation(ex.question);
			if (!s) {
				fautes.push(`énoncé illisible : ${ex.question}`);
				continue;
			}
			const attendu: Position = s.d < s.r ? 'dans' : s.d === s.r ? 'sur' : 'exterieur';
			const expl = ex.explication ?? '';
			const dites = (Object.keys(COMPARAISON) as Position[]).filter((p) =>
				expl.includes(COMPARAISON[p]),
			);
			if (positionDite(ex.answer) !== attendu || dites.length !== 1 || dites[0] !== attendu)
				fautes.push(`${ex.question} → « ${ex.answer} » / ${expl}`);
		}
		expect(fautes.slice(0, 5)).toEqual([]);
	});

	it('les trois variantes existent, et le piège du diamètre (rayon < distance < diamètre) est tiré', () => {
		const vues = new Map<Position, number>();
		let piege = 0;
		for (const ex of situer) {
			const s = ex.type === 'qcm' ? lireSituation(ex.question) : null;
			if (!s) continue;
			const p: Position = s.d < s.r ? 'dans' : s.d === s.r ? 'sur' : 'exterieur';
			vues.set(p, (vues.get(p) ?? 0) + 1);
			if (s.parDiametre && s.d > s.r && s.d < 2 * s.r) piege++;
		}
		expect(situer.length).toBeGreaterThan(300);
		for (const p of Object.keys(COMPARAISON) as Position[])
			expect(vues.get(p) ?? 0, p).toBeGreaterThan(50);
		expect(piege).toBeGreaterThan(20);
	});
});

/* ============================================================
   Gate 3 — Nom accessible de la figure de périmètre CM1 : ce que l'enfant voyant lit sur
   le dessin, ni moins (chaque mesure, avec son unité), ni plus (aucune longueur que le
   dessin tait : ce serait souffler la réponse). Le côté marqué « ? » se dit « côté
   inconnu » : le caractère « ? » lui-même, le lecteur d'écran le tait ou le lit mal.
   ============================================================ */

type FigureCm1 = Parameters<typeof libelleFigureCm1>[0];
const NUMERIQUE = /^\d+(?:,\d+)?$/;

function multiset(xs: string[]): Map<string, number> {
	const m = new Map<string, number>();
	for (const x of xs) m.set(x, (m.get(x) ?? 0) + 1);
	return m;
}
function mesuresDites(nom: string): string[] {
	return [...nom.matchAll(/(?<![\d,])(\d+(?:,\d+)?)\s*cm\b/g)].map((m) => m[1]);
}
function phrases(s: string): string[] {
	return s.split(/(?<=[.!?])\s+/).filter((p) => p.length > 0);
}

describe('Gate 3 : nom accessible de la figure de périmètre CM1', () => {
	it('sur l’échantillon : chaque mesure visible dite avec « cm », aucune autre, « côté inconnu », jamais « ? »', () => {
		const figures = tirer(PERIMETRE, 'cm1', 1301)
			.map(figureDe)
			.filter((s): s is string => s !== null);
		const fautes: string[] = [];
		let inconnus = 0;
		for (const svg of figures) {
			const nom = nomAccessible(svg) ?? '';
			const visibles = textesDessines(svg).map((t) => t.contenu);
			const nombres = visibles.filter((v) => NUMERIQUE.test(v));
			const dites = mesuresDites(nom);
			const ok =
				!nom.includes('?') &&
				(!visibles.includes('?') || nom.includes('côté inconnu')) &&
				JSON.stringify([...multiset(dites)].sort()) ===
					JSON.stringify([...multiset(nombres)].sort());
			if (visibles.includes('?')) inconnus++;
			if (!ok) fautes.push(`visible [${visibles.join(' | ')}] → nom « ${nom} »`);
		}
		expect(figures.length).toBeGreaterThan(1000);
		expect(inconnus).toBeGreaterThan(100);
		expect(fautes.slice(0, 5)).toEqual([]);
	});

	const quadrilatere: FigureCm1 = {
		points: [
			[0, 0],
			[8, 0],
			[8, 5],
			[0, 5],
		],
		labels: ['8', '5', '', '?'],
	};
	const pentagone: FigureCm1 = {
		points: [
			[0, 0],
			[10, 0],
			[10, 6],
			[5, 9],
			[0, 6],
		],
		labels: ['10', '6', '', '', '?'],
	};

	it('un seul angle droit : « Angle droit au deuxième sommet. »', () => {
		expect(libelleFigureCm1({ ...quadrilatere, anglesDroits: [1] })).toContain(
			'Angle droit au deuxième sommet.',
		);
	});

	it('plusieurs angles droits : « Angles droits au premier, au deuxième et au quatrième sommet. »', () => {
		expect(libelleFigureCm1({ ...pentagone, anglesDroits: [0, 1, 3] })).toContain(
			'Angles droits au premier, au deuxième et au quatrième sommet.',
		);
	});

	it('tous les angles droits : « Tous les angles sont droits. », sans énumération', () => {
		const nom = libelleFigureCm1({ ...quadrilatere, anglesDroits: [0, 1, 2, 3] });
		expect(nom).toContain('Tous les angles sont droits.');
		expect(nom).not.toMatch(/Angles? droits? au/);
	});

	it('aucune phrase ne commence par une minuscule (mesures, traits d’égalité, angles droits)', () => {
		const noms = [
			libelleFigureCm1(quadrilatere),
			libelleFigureCm1({ ...quadrilatere, marques: [1, 2, 1, 2], anglesDroits: [0, 2] }),
			libelleFigureCm1({ ...pentagone, marques: [0, 1, 0, 1, 0], anglesDroits: [1] }),
		];
		const fautives = noms.flatMap(phrases).filter((p) => /^\P{L}*\p{Ll}/u.test(p));
		expect(fautives).toEqual([]);
		// Plancher : la phrase des traits d'égalité est bien produite (c'est elle qui
		// commençait par « le premier et le troisième… »).
		expect(noms[1]).toMatch(/même longueur/);
	});
});

/* ============================================================
   Gate 4 — Graduations des minutes. Au CM1 on lit l'heure à la minute près : chaque
   petit trait doit se compter, donc un trait d'au moins 2 d'épaisseur. Au CE2, cadran
   d'origine : traits de 1,2 et figure identique à l'horloge sans option.
   Une graduation de minute se reconnaît à la GÉOMÉTRIE, pas au style : un trait radial
   près du bord du cadran, à une position multiple de 6° qui n'est pas une heure.
   ============================================================ */

function graduationsMinutes(svg: string): number[] {
	const cercles = [...svg.matchAll(/<circle\b([^>]*)\/?>/g)].map((m) => ({
		cx: nombre(m[1], 'cx'),
		cy: nombre(m[1], 'cy'),
		r: nombre(m[1], 'r'),
	}));
	const cadran = cercles.reduce((a, b) => (b.r > a.r ? b : a));
	const out: number[] = [];
	for (const m of svg.matchAll(/<line\b([^>]*)\/?>/g)) {
		const [x1, y1, x2, y2] = ['x1', 'y1', 'x2', 'y2'].map((k) => nombre(m[1], k));
		const d1 = Math.hypot(x1 - cadran.cx, y1 - cadran.cy);
		const d2 = Math.hypot(x2 - cadran.cx, y2 - cadran.cy);
		if (Math.min(d1, d2) < 0.7 * cadran.r || Math.max(d1, d2) > cadran.r) continue;
		const mx = (x1 + x2) / 2 - cadran.cx;
		const my = (y1 + y2) / 2 - cadran.cy;
		const angle = ((Math.atan2(mx, -my) * 180) / Math.PI + 360) % 360;
		const k = Math.round(angle / 6);
		if (Math.abs(angle - 6 * k) > 1 || k % 5 === 0) continue;
		out.push(nombre(m[1], 'stroke-width'));
	}
	return out;
}

describe('Gate 4 : graduations des minutes de l’horloge', () => {
	it('CM1 : les 48 traits de minute ont une épaisseur d’au moins 2', () => {
		const fautes: string[] = [];
		for (const ex of tirer(HEURE, 'cm1', 1401)) {
			const svg = figureDe(ex);
			const traits = svg ? graduationsMinutes(svg) : [];
			if (traits.length !== 48 || traits.some((e) => e < 2))
				fautes.push(
					`${ex.type === 'text' || ex.type === 'qcm' ? ex.answer : ex.type} : ${traits.length} traits, épaisseurs ${[...new Set(traits)].join('/')}`,
				);
		}
		expect(fautes.slice(0, 5)).toEqual([]);
	});

	it('CE2 : traits de 1,2 et cadran identique à l’horloge rendue sans option', () => {
		const fautes: string[] = [];
		for (const ex of tirer(HEURE, 'ce2', 1402)) {
			const svg = figureDe(ex) ?? '';
			const traits = graduationsMinutes(svg);
			const lu = ex.type === 'text' || ex.type === 'qcm' ? /^(\d+) h (\d+)$/.exec(ex.answer) : null;
			const sansOption = lu
				? renderFigure({ kind: 'horloge', heures: Number(lu[1]), minutes: Number(lu[2]) }).balisage
				: null;
			if (traits.length !== 48 || traits.some((e) => e !== 1.2) || svg !== sansOption)
				fautes.push(
					`${lu?.[0] ?? '?'} : ${traits.length} traits, épaisseurs ${[...new Set(traits)].join('/')}, identique : ${svg === sansOption}`,
				);
		}
		expect(fautes.slice(0, 5)).toEqual([]);
	});
});

/* ============================================================
   Gate 5 — Placement des cotes de la figure cotée CM1.
   (a) Une cote se lit comme celle de SON côté : son centre est plus proche du milieu de
       son côté que du milieu de tout autre côté (coté ou non).
   (b) Deux cotes ne se chevauchent pas. La boîte d'une cote est centrée sur (x, y) pour
       `text-anchor="middle"` et `dominant-baseline="central"`, et se tient sous DEUX
       estimations :
       - d'après la police : 0,6 em par caractère (chasse d'un chiffre gras) sur 0,72 em
         de haut (hauteur d'un chiffre) ;
       - avec réserve : au moins la boîte que le placement s'impose (`demiBoite` de
         polygones.ts : demi-largeur 0,3 em par caractère + 1 px, demi-hauteur 5,5 px à
         13 px), pour qu'aucune cote ne passe « de justesse » sous la seule estimation serrée.
   Aucune exception : depuis le correctif 4059868, une figure illisible est retirée par le
   générateur (`cotesLisibles`), et le L de secours (`figureEnLDeSecours`) doit lui-même
   tenir les deux règles.
   Le côté que porte chaque cote se lit dans le nom accessible (« En faisant le tour : … »),
   vérifié contre le dessin : même suite de cotes que les `<text>`, et même échelle
   (mesure / longueur dessinée) sur tous les côtés à mesure numérique.
   ============================================================ */

interface CoteLue {
	cote: number; // index du côté porté
	contenu: string;
	taille: number; // taille de police (px)
	cx: number;
	cy: number;
}
interface FigureLue {
	sommets: Pt[];
	cotes: CoteLue[];
	echelle: number; // cm par px
	longueursCm: number[]; // longueur réelle de chaque côté, par l'échelle
	tour: string[]; // cote de chaque côté dans l'ordre du tour, « » = sans cote
}

/** Demi-largeur et demi-hauteur estimées d'une cote. */
type Boite = (c: CoteLue) => [number, number];
const BOITE_POLICE: Boite = (c) => [
	(0.6 * c.taille * [...c.contenu].length) / 2,
	(0.72 * c.taille) / 2,
];
const BOITE_RESERVE: Boite = (c) => [
	0.3 * c.taille * [...c.contenu].length + 1,
	(5.5 * c.taille) / 13,
];

function lirePolygone(svg: string): Pt[] {
	const pts = /<polygon points="([^"]+)"/.exec(svg)?.[1] ?? '';
	return pts
		.trim()
		.split(/\s+/)
		.map((p): Pt => {
			const [x, y] = p.split(',').map(Number);
			return [x, y];
		});
}

/** Suite des côtés dans l'ordre du tour, lue dans le nom accessible : « 7 », « ? », ou
 *  « » (côté sans mesure). `null` si le nom ne se lit pas ainsi. */
function tourDuNom(nom: string): string[] | null {
	const m = /En faisant le tour\s*:\s*([^.]*)\./.exec(nom);
	if (!m) return null;
	const out: string[] = [];
	for (const morceau of m[1].split(/\s*,\s*/)) {
		const mesure = /^(\d+)\s*cm$/.exec(morceau);
		if (mesure) out.push(mesure[1]);
		else if (morceau === 'côté inconnu') out.push('?');
		else if (morceau === 'côté sans mesure') out.push('');
		else return null;
	}
	return out;
}

function lireFigureCotee(svg: string): FigureLue | string {
	const sommets = lirePolygone(svg);
	const n = sommets.length;
	const tour = tourDuNom(nomAccessible(svg) ?? '');
	if (!tour || tour.length !== n) return `tour illisible ou de longueur ≠ ${n}`;
	const textes = textesDessines(svg);
	const portes = tour.flatMap((lab, i) => (lab ? [i] : []));
	if (JSON.stringify(textes.map((t) => t.contenu)) !== JSON.stringify(portes.map((i) => tour[i])))
		return `cotes dessinées [${textes.map((t) => t.contenu).join(',')}] ≠ tour [${tour.join(',')}]`;
	const px = sommets.map((a, i) =>
		Math.hypot(sommets[(i + 1) % n][0] - a[0], sommets[(i + 1) % n][1] - a[1]),
	);
	const echelles = portes
		.filter((i) => NUMERIQUE.test(tour[i]))
		.map((i) => Number(tour[i]) / px[i]);
	if (echelles.length === 0) return 'aucune mesure numérique';
	const echelle = echelles.reduce((s, e) => s + e, 0) / echelles.length;
	if (echelles.some((e) => Math.abs(e / echelle - 1) > 0.02))
		return `échelles incohérentes ${echelles.join(',')}`;
	const cotes = textes.map((t, k): CoteLue => {
		const c = { cote: portes[k], contenu: t.contenu, taille: t.taille, cx: t.x, cy: t.y };
		const [demiL, demiH] = BOITE_POLICE(c);
		if (t.ancre === 'end') c.cx -= demiL;
		else if (t.ancre !== 'middle') c.cx += demiL;
		// Sans `central`, y est la ligne de base : le centre du chiffre est une demi-hauteur au-dessus.
		if (t.ligne !== 'central' && t.ligne !== 'middle') c.cy -= demiH;
		return c;
	});
	return { sommets, cotes, echelle, longueursCm: px.map((l) => l * echelle), tour };
}

function milieu(s: Pt[], i: number): Pt {
	const b = s[(i + 1) % s.length];
	return [(s[i][0] + b[0]) / 2, (s[i][1] + b[1]) / 2];
}
function decrire(f: FigureLue): string {
	return `côtés ${f.longueursCm.map((l) => l.toFixed(0)).join('/')}`;
}

/** Règle (a) : les cotes plus près (ou aussi près) du milieu d'un autre côté que du leur. */
function fautesProximite(f: FigureLue): string[] {
	const out: string[] = [];
	for (const c of f.cotes) {
		const d = f.sommets.map((_, i) => {
			const [mx, my] = milieu(f.sommets, i);
			return Math.hypot(c.cx - mx, c.cy - my);
		});
		const autre = d.findIndex((x, i) => i !== c.cote && x <= d[c.cote]);
		if (autre >= 0)
			out.push(
				`cote « ${c.contenu} » du côté ${c.cote} à ${d[c.cote].toFixed(1)} px de son milieu, ` +
					`${d[autre].toFixed(1)} px du milieu du côté ${autre} ; ${decrire(f)}`,
			);
	}
	return out;
}

/** Règle (b) : les paires de cotes dont les boîtes se recouvrent (profondeur en px). */
function fautesChevauchement(f: FigureLue, boite: Boite): string[] {
	const out: string[] = [];
	for (let i = 0; i < f.cotes.length; i++)
		for (let j = i + 1; j < f.cotes.length; j++) {
			const [a, b] = [f.cotes[i], f.cotes[j]];
			const [aw, ah] = boite(a);
			const [bw, bh] = boite(b);
			const ox = Math.min(a.cx + aw, b.cx + bw) - Math.max(a.cx - aw, b.cx - bw);
			const oy = Math.min(a.cy + ah, b.cy + bh) - Math.max(a.cy - ah, b.cy - bh);
			if (ox > 0 && oy > 0)
				out.push(
					`« ${a.contenu} » et « ${b.contenu} » : ${Math.min(ox, oy).toFixed(2)} px ; ${decrire(f)}`,
				);
		}
	return out;
}

const BOITES: Array<[string, Boite]> = [
	['d’après la police', BOITE_POLICE],
	['avec la réserve du placement', BOITE_RESERVE],
];

describe('Gate 5 : placement des cotes de la figure cotée CM1', () => {
	const FIGURES = 2_000;
	const svgs = withSeed(1501, () => {
		const out: string[] = [];
		for (let i = 0; out.length < FIGURES && i < 10 * FIGURES; i++) {
			const svg = figureDe(PERIMETRE.exerciseType.generate({ level: 'cm1' }));
			if (svg && svg.includes('<polygon')) out.push(svg);
		}
		return out;
	});
	const lues = svgs.map(lireFigureCotee);
	const figures = lues.filter((f): f is FigureLue => typeof f !== 'string');

	it('chaque figure se lit : cotes du dessin = tour du nom accessible, échelle unique', () => {
		expect(svgs.length).toBe(FIGURES);
		expect(lues.filter((f): f is string => typeof f === 'string').slice(0, 5)).toEqual([]);
		// Plancher : l'échantillon contient bien des figures à 6 côtés (les L, cas d'origine).
		expect(figures.filter((f) => f.sommets.length === 6).length).toBeGreaterThan(300);
	});

	it('(a) le centre de chaque cote est plus proche du milieu de son côté que de tout autre', () => {
		const fautes = figures.flatMap(fautesProximite);
		expect(fautes.slice(0, 5), `${fautes.length} cotes en défaut`).toEqual([]);
	});

	it.each(BOITES)('(b) aucune cote n’en chevauche une autre, boîte %s', (_n, boite) => {
		const fautes = figures.flatMap((f) => fautesChevauchement(f, boite));
		expect(fautes.slice(0, 5), `${fautes.length} chevauchements`).toEqual([]);
	});

	it('L de secours : règles (a) et (b), périmètre 2 × (12 + 10) cm, deux côtés sans cote', () => {
		const ex = figureEnLDeSecours();
		const svg = figureDe(ex);
		if (!svg) throw new Error('figure de secours sans figure');
		const f = lireFigureCotee(svg);
		if (typeof f === 'string') throw new Error(f);
		expect(fautesProximite(f)).toEqual([]);
		for (const [, boite] of BOITES) expect(fautesChevauchement(f, boite)).toEqual([]);
		// Un L de 12 × 10 cm : le tour d'une figure à angles droits vaut deux fois la somme
		// de ses dimensions extérieures (les côtés horizontaux font 2 × 12, les verticaux 2 × 10).
		const xs = f.sommets.map((p) => p[0]);
		const ys = f.sommets.map((p) => p[1]);
		expect(f.sommets).toHaveLength(6);
		expect((Math.max(...xs) - Math.min(...xs)) * f.echelle).toBeCloseTo(12, 1);
		expect((Math.max(...ys) - Math.min(...ys)) * f.echelle).toBeCloseTo(10, 1);
		expect(f.longueursCm.reduce((s, l) => s + l, 0)).toBeCloseTo(2 * (12 + 10), 1);
		expect(ex.type === 'text' ? ex.answer : null).toBe(String(2 * (12 + 10)));
		// Deux côtés sans cote, l'un horizontal et l'autre vertical : chacun se déduit des
		// côtés parallèles cotés. Deux côtés cachés dans la même direction ne se déduiraient pas.
		const caches = f.tour.flatMap((lab, i) => (lab === '' ? [i] : []));
		expect(caches).toHaveLength(2);
		const horizontal = (i: number) =>
			Math.abs(f.sommets[i][1] - f.sommets[(i + 1) % f.sommets.length][1]) < 0.01;
		expect(caches.map(horizontal).sort()).toEqual([false, true]);
	});

	/* Les items de secours des quatre générateurs à figure (`itemsDeSecoursCm1`) : jamais
	   tirés en pratique, donc absents de l'échantillon ci-dessus. Chacun tient ce que tient
	   un item tiré : figure lisible (règles (a) et (b) sur le dessin, `cotesLisibles` sur sa
	   propre recette), codage vrai (cotes, petits traits et angles droits conformes au
	   dessin), réponse juste dérivée des longueurs, et chaque côté sans mesure déductible
	   de ce que l'enfant voit. */
	const SECOURS = itemsDeSecoursCm1();

	it('secours : un item par générateur à figure, deux à trouver un côté, deux à calculer le tour', () => {
		expect(SECOURS).toHaveLength(4);
		const aCoteInconnu = SECOURS.map((ex) => polygoneDe(ex).labels.includes('?'));
		expect(aCoteInconnu.filter(Boolean)).toHaveLength(2);
	});

	it.each(SECOURS.map((ex, k): [number, Exercise] => [k + 1, ex]))(
		'secours n° %i : lisible, codage vrai, réponse juste, côtés sans mesure déductibles',
		(_k, ex) => {
			if (ex.type !== 'text') throw new Error(`format inattendu : ${ex.type}`);
			const spec = polygoneDe(ex);
			const svg = figureDe(ex);
			if (!svg) throw new Error('item de secours sans figure');

			// Lisible : sur le dessin (règles (a), (b)) et selon le contrôle des générateurs.
			const f = lireFigureCotee(svg);
			if (typeof f === 'string') throw new Error(f);
			expect(fautesProximite(f)).toEqual([]);
			for (const [, boite] of BOITES) expect(fautesChevauchement(f, boite)).toEqual([]);
			expect(
				cotesLisibles(spec.points, spec.labels, {
					enrichi: spec.enrichi,
					marques: spec.marques,
					anglesDroits: spec.anglesDroits,
					desc: spec.desc,
					libelle: spec.libelle,
				}),
			).toBe(true);

			// Codage vrai : chaque cote est la longueur du côté, les côtés aux mêmes petits traits
			// sont égaux, les angles dits droits le sont.
			expect(codageFaux(spec)).toEqual([]);

			// Réponse juste, dérivée des longueurs.
			const L = longueursReelles(spec.points);
			const tour = L.reduce((s, l) => s + l, 0);
			const k = spec.labels.indexOf('?');
			const donne = /périmètre est de (\d+) cm/.exec(ex.question);
			const reponse = Number(ex.answer);
			expect(Number.isInteger(reponse) && reponse > 0, `réponse « ${ex.answer} »`).toBe(true);
			if (k >= 0) {
				expect(donne, 'le périmètre est donné dans l’énoncé').not.toBeNull();
				expect(Number(donne?.[1])).toBeCloseTo(tour, 6);
				expect(reponse).toBeCloseTo(L[k], 6);
			} else {
				expect(donne, 'le périmètre n’est pas donné quand on le demande').toBeNull();
				expect(reponse).toBeCloseTo(tour, 6);
			}

			// Chaque côté sans mesure se déduit.
			expect(
				inconnusDeductibles(spec, donne !== null),
				`côtés [${spec.labels.join(' | ')}], traits [${spec.marques?.join(',') ?? ''}]`,
			).toBe(true);
		},
	);
});

/* ---------- Lecture et vérification d'une recette de figure cotée ---------- */

type PolygoneSpec = Extract<FigureSpec, { kind: 'polygoneCote' }>;

function polygoneDe(ex: Exercise): PolygoneSpec {
	const fig = 'figure' in ex ? ex.figure : undefined;
	const recette = fig ? recetteDe(fig) : undefined;
	if (recette?.k !== 'figure' || recette.spec.kind !== 'polygoneCote')
		throw new Error('figure sans recette de polygone coté');
	return recette.spec;
}

function longueursReelles(points: Pt[]): number[] {
	return points.map((a, i) => {
		const b = points[(i + 1) % points.length];
		return Math.hypot(b[0] - a[0], b[1] - a[1]);
	});
}

/** Écarts entre le codage annoncé et la figure : cote ≠ longueur du côté, petits traits
 *  identiques sur des côtés inégaux, angle dit droit qui ne l'est pas. */
function codageFaux(spec: PolygoneSpec): string[] {
	const L = longueursReelles(spec.points);
	const n = spec.points.length;
	const out: string[] = [];
	spec.labels.forEach((lab, i) => {
		if (NUMERIQUE.test(lab) && Math.abs(Number(lab) - L[i]) > 1e-6)
			out.push(`côté ${i} : coté ${lab}, mesure ${L[i].toFixed(3)}`);
	});
	const m = spec.marques ?? [];
	for (let i = 0; i < n; i++)
		for (let j = i + 1; j < n; j++)
			if ((m[i] ?? 0) > 0 && m[i] === m[j] && Math.abs(L[i] - L[j]) > 1e-6)
				out.push(`côtés ${i} et ${j} : mêmes traits, ${L[i].toFixed(3)} ≠ ${L[j].toFixed(3)}`);
	for (const s of spec.anglesDroits ?? []) {
		const [p, v, q] = [spec.points[(s - 1 + n) % n], spec.points[s], spec.points[(s + 1) % n]];
		const scalaire = (p[0] - v[0]) * (q[0] - v[0]) + (p[1] - v[1]) * (q[1] - v[1]);
		if (Math.abs(scalaire) > 1e-6) out.push(`sommet ${s} : angle dit droit, il ne l'est pas`);
	}
	return out;
}

/** Les côtés sans mesure (« » ou « ? ») se déduisent-ils de ce que l'enfant voit ? Les
 *  équations dont il dispose : les côtés aux mêmes petits traits sont égaux ; si TOUS les
 *  angles sont droits, le tour revient à son point de départ dans chaque direction (les
 *  côtés parcourus vers la droite font autant que ceux parcourus vers la gauche, de même en
 *  hauteur) ; le périmètre, quand l'énoncé le donne. Chaque inconnue est fixée si et
 *  seulement si le rang de ce système, en les inconnues, égale leur nombre. En particulier,
 *  deux côtés cachés dans la même direction d'une figure à angles droits, sans traits ni
 *  périmètre, ne se déduisent pas. */
function inconnusDeductibles(
	spec: Pick<PolygoneSpec, 'points' | 'labels' | 'marques' | 'anglesDroits'>,
	perimetreDonne: boolean,
): boolean {
	const n = spec.points.length;
	const inconnus = spec.labels.flatMap((lab, i) => (NUMERIQUE.test(lab) ? [] : [i]));
	const zero = (): number[] => Array.from({ length: n }, () => 0);
	const equations: number[][] = [];
	const m = spec.marques ?? [];
	for (let i = 0; i < n; i++)
		for (let j = i + 1; j < n; j++)
			if ((m[i] ?? 0) > 0 && m[i] === m[j]) {
				const e = zero();
				e[i] = 1;
				e[j] = -1;
				equations.push(e);
			}
	if (new Set(spec.anglesDroits ?? []).size === n) {
		const [h, v] = [zero(), zero()];
		spec.points.forEach((a, i) => {
			const b = spec.points[(i + 1) % n];
			const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
			if (Math.abs(dy) < 1e-9) h[i] = Math.sign(dx);
			else if (Math.abs(dx) < 1e-9) v[i] = Math.sign(dy);
			else throw new Error(`côté ${i} oblique dans une figure à angles tous droits`);
		});
		equations.push(h, v);
	}
	if (perimetreDonne) equations.push(Array.from({ length: n }, () => 1));
	return rang(equations.map((e) => inconnus.map((i) => e[i]))) === inconnus.length;
}

/** Rang d'une matrice (élimination de Gauss, pivot partiel). */
function rang(lignes: number[][]): number {
	const a = lignes.map((l) => [...l]);
	const cols = a[0]?.length ?? 0;
	let r = 0;
	for (let c = 0; c < cols && r < a.length; c++) {
		let p = r;
		for (let i = r + 1; i < a.length; i++) if (Math.abs(a[i][c]) > Math.abs(a[p][c])) p = i;
		if (Math.abs(a[p][c]) < 1e-9) continue;
		[a[r], a[p]] = [a[p], a[r]];
		for (let i = 0; i < a.length; i++)
			if (i !== r) {
				const k = a[i][c] / a[r][c];
				for (let j = c; j < cols; j++) a[i][j] -= k * a[r][j];
			}
		r++;
	}
	return r;
}

describe('témoin : la vérification des côtés sans mesure sait refuser', () => {
	// L de 12 × 10 cm à encoche 6 × 5, tous angles droits : côtés 12, 5, 6, 5, 6, 10, les
	// côtés 0, 2, 4 horizontaux, les côtés 1, 3, 5 verticaux.
	const L = {
		points: [
			[0, 0],
			[12, 0],
			[12, 5],
			[6, 5],
			[6, 10],
			[0, 10],
		] as Pt[],
		anglesDroits: [0, 1, 2, 3, 4, 5],
	};
	const cacher = (...i: number[]) =>
		['12', '5', '6', '5', '6', '10'].map((c, k) => (i.includes(k) ? '' : c));

	it('un côté horizontal et un vertical cachés : déductibles', () => {
		expect(inconnusDeductibles({ ...L, labels: cacher(0, 1) }, false)).toBe(true);
	});
	it('deux côtés horizontaux cachés : non déductibles, sauf si le périmètre est donné', () => {
		expect(inconnusDeductibles({ ...L, labels: cacher(0, 2) }, false)).toBe(false);
		expect(inconnusDeductibles({ ...L, labels: cacher(0, 2) }, true)).toBe(true);
	});
	it('codage faux : une cote qui ne mesure pas son côté est vue', () => {
		expect(codageFaux({ ...L, kind: 'polygoneCote', labels: cacher() })).toEqual([]);
		expect(
			codageFaux({ ...L, kind: 'polygoneCote', labels: ['12', '5', '6', '5', '6', '9'] }),
		).toHaveLength(1);
	});
});

/* ---------- `cotesLisibles` sur deux figures construites ----------
   Attendu dérivé de la règle (a)/(b), et confirmé par le gate 5 lui-même sur le rendu :
   - rectangle 10 × 6, toutes cotes : quatre côtés longs, cotes loin les unes des autres ;
   - L 20 × 9 à encoche 3 × 3 (côtés 20/6/3/3/17/9, le cas rouge du gate 5 avant le
     correctif, graine 1501) : au coin rentrant, la cote d'un côté de 3 cm (~20 px) posée
     à d px dans l'encoche n'est plus près de son milieu que de celui du côté voisin que si
     d < (a² + b²) / 4b = 10 px ; aucune place de cote n'y descend. */

type FigureConstruite = { points: Pt[]; labels: string[]; anglesDroits: number[] };
const RECTANGLE: FigureConstruite = {
	points: [
		[0, 0],
		[10, 0],
		[10, 6],
		[0, 6],
	],
	labels: ['10', '6', '10', '6'],
	anglesDroits: [0, 1, 2, 3],
};
const L_ETROIT: FigureConstruite = {
	points: [
		[0, 0],
		[20, 0],
		[20, 6],
		[17, 6],
		[17, 9],
		[0, 9],
	],
	labels: ['20', '6', '3', '3', '', '9'],
	anglesDroits: [0, 1, 2, 3, 4, 5],
};
function optionsDe(f: FigureConstruite) {
	return { anglesDroits: f.anglesDroits, desc: 'Figure cotée.', libelle: libelleFigureCm1(f) };
}
function lueDe(f: FigureConstruite): FigureLue {
	const svg = renderFigure({
		kind: 'polygoneCote',
		points: f.points,
		labels: f.labels,
		...optionsDe(f),
	}).balisage;
	const lue = lireFigureCotee(svg);
	if (typeof lue === 'string') throw new Error(lue);
	return lue;
}

describe('cotesLisibles : deux figures construites', () => {
	it('rectangle 10 × 6, toutes cotes : lisible', () => {
		expect(cotesLisibles(RECTANGLE.points, RECTANGLE.labels, optionsDe(RECTANGLE))).toBe(true);
		const f = lueDe(RECTANGLE);
		expect([...fautesProximite(f), ...fautesChevauchement(f, BOITE_RESERVE)]).toEqual([]);
	});

	it('L 20/6/3/3/17/9 (encoche 3 × 3) : illisible, et le gate 5 (a) le refuse aussi', () => {
		expect(cotesLisibles(L_ETROIT.points, L_ETROIT.labels, optionsDe(L_ETROIT))).toBe(false);
		expect(fautesProximite(lueDe(L_ETROIT))).not.toEqual([]);
	});
});

/* ============================================================
   Gate 6 — « Choisir l'unité » : leurres d'une autre grandeur. Chaque unité mesure une
   seule grandeur (programme) : mm, cm, m, km des longueurs ; mg, g, kg, t des masses ;
   mL, cL, L, hL des contenances. Un leurre d'une autre grandeur est trop facile à
   écarter ; il n'est légitime que si l'item l'IMPOSE : la grandeur n'offre plus assez
   d'unités défendablement fausses pour cet objet. Observable : l'item montre alors TOUTES
   les unités de la même grandeur que l'objet admet comme leurre (lues sur l'échantillon,
   par objet). Un item qui en montre moins tout en ajoutant une autre grandeur l'a fait
   sans y être forcé.
   - CE2 : aucun leurre d'une autre grandeur non forcé ;
   - CM1 : une petite part volontaire, entre 5 % et 15 % des items.
   ============================================================ */

type Grandeur = 'longueur' | 'masse' | 'contenance';
const GRANDEUR: Record<string, Grandeur> = {
	mm: 'longueur',
	cm: 'longueur',
	m: 'longueur',
	km: 'longueur',
	mg: 'masse',
	g: 'masse',
	kg: 'masse',
	t: 'masse',
	mL: 'contenance',
	cL: 'contenance',
	L: 'contenance',
	hL: 'contenance',
};
function uniteDe(choix: string): string {
	const u = /\(([^)]+)\)\s*$/.exec(choix)?.[1] ?? '';
	if (!(u in GRANDEUR)) throw new Error(`unité inconnue : ${choix}`);
	return u;
}

interface BilanUnite {
	items: number;
	forces: number;
	nonForces: string[];
}
function bilanIntrus(items: Exercise[]): BilanUnite {
	const lus = items.map((ex) => {
		if (ex.type !== 'qcm') throw new Error(`format inattendu : ${ex.type}`);
		const g = GRANDEUR[uniteDe(ex.answer)];
		const leurres = ex.choices.filter((c) => c !== ex.answer).map(uniteDe);
		return {
			objet: ex.question,
			memes: leurres.filter((u) => GRANDEUR[u] === g),
			intrus: leurres.filter((u) => GRANDEUR[u] !== g),
		};
	});
	// Unités de même grandeur que chaque objet admet comme leurre, sur tout l'échantillon.
	const admis = new Map<string, Set<string>>();
	for (const l of lus) {
		const s = admis.get(l.objet) ?? new Set<string>();
		for (const u of l.memes) s.add(u);
		admis.set(l.objet, s);
	}
	let forces = 0;
	const nonForces: string[] = [];
	for (const l of lus) {
		if (l.intrus.length === 0) continue;
		const tous = admis.get(l.objet) ?? new Set<string>();
		if (l.memes.length === tous.size) forces++;
		else
			nonForces.push(
				`${l.objet} : ${l.memes.join(', ')} + ${l.intrus.join(', ')} (admis : ${[...tous].join(', ')})`,
			);
	}
	return { items: items.length, forces, nonForces };
}

describe('Gate 6 : « choisir l’unité », leurres d’une autre grandeur', () => {
	it('CE2 : aucun leurre d’une autre grandeur sans que l’item l’impose', () => {
		const b = bilanIntrus(tirer(UNITE, 'ce2', 1601));
		// Plancher : le gate voit bien des leurres d'une autre grandeur (litre, masses au CE2).
		expect(b.forces).toBeGreaterThan(100);
		expect(b.nonForces.slice(0, 5)).toEqual([]);
	});

	it('CM1 : entre 5 % et 15 % des items portent un leurre d’une autre grandeur non forcé', () => {
		// 6 000 items : à 2 000, l'écart-type de la part (~0,5 point) rapprocherait trop le
		// tirage du plancher de 5 %.
		const b = bilanIntrus(tirer(UNITE, 'cm1', 1602, 6_000));
		const part = b.nonForces.length / b.items;
		expect(part, `part non forcée : ${(100 * part).toFixed(2)} %`).toBeGreaterThanOrEqual(0.05);
		expect(part, `part non forcée : ${(100 * part).toFixed(2)} %`).toBeLessThanOrEqual(0.15);
	});
});

/* ============================================================
   Gate 7 — La génération CM1 du périmètre finit, même quand l'aléa est figé.
   Un test de bout en bout peut figer `Math.random` sur une constante : chaque retirage
   rejoue alors le même tirage. Un générateur qui retire « jusqu'à ce que ça tienne » ne
   finirait jamais ; il doit au contraire rendre, en un temps raisonnable, un item valide
   (réponse entière strictement positive, en cm). Valeurs choisies pour viser chaque
   famille et les deux bords de l'intervalle.
   Le moteur peut lire `Math.random` dès le CHARGEMENT de ses modules : la leçon est donc
   rechargée APRÈS avoir figé l'aléa, et le test exige que le générateur ait bien appelé la
   fonction figée (sinon il ne prouverait rien).
   ============================================================ */

describe('Gate 7 : génération CM1 du périmètre avec Math.random figé', () => {
	const ALEAS = [0, 0.1, 0.2, 0.5, 0.9, 0.95, 0.999999];
	const ITEMS = 20;
	const DUREE_MAX_MS = 1_000;

	afterEach(() => {
		vi.restoreAllMocks();
	});

	it.each(ALEAS)(
		'Math.random = %f : 20 items en moins d’une seconde, réponses entières > 0',
		async (x) => {
			const fige = vi.spyOn(Math, 'random').mockReturnValue(x);
			vi.resetModules();
			const { PERIMETRE_LESSONS } = await import('../src/data/maths/perimetre');
			const l = PERIMETRE_LESSONS.find((p) => p.id === 'mes-perimetre-cotes');
			if (!l) throw new Error('leçon absente : mes-perimetre-cotes');
			fige.mockClear();

			const debut = performance.now();
			const items = Array.from({ length: ITEMS }, () => l.exerciseType.generate({ level: 'cm1' }));
			const duree = performance.now() - debut;

			expect(fige, 'le générateur n’a pas tiré dans Math.random figé').toHaveBeenCalled();
			expect(duree, `${duree.toFixed(0)} ms pour ${ITEMS} items`).toBeLessThan(DUREE_MAX_MS);
			const invalides = items
				.map((ex) => (ex.type === 'text' ? ex.answer : `format ${ex.type}`))
				.filter((rep) => !/^\d+$/.test(rep) || Number(rep) <= 0);
			expect(invalides).toEqual([]);
		},
	);
});
