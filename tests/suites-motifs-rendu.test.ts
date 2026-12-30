/* ============================================================
   Suites de motifs (#826, tranche B) : le RENDU des dessins, et les gates de rendu issus
   des relectures du 30/12 (`826-corrections-B.md`).

   Ce qui est tenu ici, lu dans le balisage rendu (DOM de happy-dom), jamais dans les
   constantes du module :
   - la suite dessinée (`renderFigure`, kind `suiteMotifs`) : liste ordonnée qui garde sa
     sémantique (A3), étapes puis carte à trouver avec sa solution, libellés, titres cachés
     au lecteur d'écran, même `viewBox` partout, une forme par case, rang 0 en bas ;
   - le dessin proposé (kind `motifPropose`) : SVG décoratif, lettre, compte « N formes »
     (textes arrêtés du 30/12) ;
   - le vide entre deux formes voisines, mesuré sur le SVG (E5) ;
   - `figure--revelee` au seul corrigé (`figureBlock`, `renderItem`) ;
   - le champ et « formes » ensemble sur la fiche et à l'écran (E3, côté leçon).
   La grammaire des libellés et les textes sont dans `suites-motifs.test.ts`.
   ============================================================ */
import { describe, it, expect } from 'vitest';
import { renderFigure } from '../src/core/figures';
import type { Cellule, FormeMotif } from '../src/core/figures/suite-motifs';
import { createRenderContext, figureBlock, renderItem } from '../src/core/items';
import type { RenderContext } from '../src/core/items';
import { brut } from '../src/core/html';
import { genLessonItem, getLessonById } from '../src/core/catalog';
import type { LessonDef } from '../src/core/catalog';
import { withSeed } from '../src/core/utils';

const ID = 'math-suite-motifs';
const FORMES: FormeMotif[] = ['carre', 'rond', 'triangle'];
const B = 5;

/* ---------- Outils ---------- */

const sansInsecable = (s: string): string => s.replace(/[\u00a0\u202f]/g, ' ');
function dom(balisage: string): HTMLElement {
	const div = document.createElement('div');
	div.innerHTML = balisage;
	return div;
}
/** Rectangle de `largeur` × `hauteur` cases, ancré en (0, 0). */
function rect(largeur: number, hauteur: number): Cellule[] {
	const c: Cellule[] = [];
	for (let j = 0; j < hauteur; j++) for (let i = 0; i < largeur; i++) c.push([i, j]);
	return c;
}
const suite = (forme: FormeMotif, etapes: Cellule[][], solution: Cellule[]): HTMLElement =>
	dom(renderFigure({ kind: 'suiteMotifs', forme, boite: B, etapes, solution }).balisage);
const propose = (forme: FormeMotif, cellules: Cellule[], lettre: 'A' | 'B' | 'C'): HTMLElement =>
	dom(renderFigure({ kind: 'motifPropose', forme, boite: B, cellules, lettre }).balisage);

/** Éléments feuilles dont le texte (insécables ramenées à des espaces) vaut `t`. */
const feuillesDeTexte = (racine: Element, t: string): Element[] =>
	[...racine.querySelectorAll('*')].filter(
		(e) => e.children.length === 0 && sansInsecable(e.textContent ?? '').trim() === t,
	);
const formes = (racine: Element): Element[] => [...racine.querySelectorAll('.motif-forme')];
const svgs = (racine: Element): Element[] => [...racine.querySelectorAll('svg')];
function viewBox(svg: Element): [number, number, number, number] {
	const v = (svg.getAttribute('viewBox') ?? '').trim().split(/\s+/).map(Number);
	if (v.length !== 4 || v.some((n) => !Number.isFinite(n)))
		throw new Error(`viewBox illisible : « ${svg.getAttribute('viewBox')} »`);
	return [v[0], v[1], v[2], v[3]];
}

interface Boite {
	x0: number;
	y0: number;
	x1: number;
	y1: number;
}
/** Boîte englobante d'une forme SVG (rect, circle, polygon), en unités de `viewBox`. */
function englobante(e: Element): Boite {
	const n = (a: string): number => Number(e.getAttribute(a));
	switch (e.tagName.toLowerCase()) {
		case 'rect':
			return { x0: n('x'), y0: n('y'), x1: n('x') + n('width'), y1: n('y') + n('height') };
		case 'circle':
			return {
				x0: n('cx') - n('r'),
				y0: n('cy') - n('r'),
				x1: n('cx') + n('r'),
				y1: n('cy') + n('r'),
			};
		case 'polygon': {
			const pts = (e.getAttribute('points') ?? '')
				.trim()
				.split(/\s+/)
				.map((p) => p.split(',').map(Number));
			const xs = pts.map((p) => p[0]);
			const ys = pts.map((p) => p[1]);
			return { x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys) };
		}
		default:
			throw new Error(`forme <${e.tagName}> non mesurée par le test`);
	}
}
const centre = (b: Boite): [number, number] => [(b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2];

/* ============================================================
   Témoins des outils de mesure (sinon E5 pourrait passer pour une mauvaise raison)
   ============================================================ */

describe('outils de mesure du test (témoins)', () => {
	it('boîte englobante d’un rect, d’un cercle et d’un triangle écrits à la main', () => {
		const d = dom(
			'<svg viewBox="0 0 100 20"><rect x="2" y="3" width="10" height="4"/>' +
				'<circle cx="30" cy="10" r="8"/><polygon points="50,2 58,18 42,18"/></svg>',
		);
		const [r, c, p] = [...d.querySelectorAll('rect, circle, polygon')].map(englobante);
		expect(r).toEqual({ x0: 2, y0: 3, x1: 12, y1: 7 });
		expect(c).toEqual({ x0: 22, y0: 2, x1: 38, y1: 18 });
		expect(p).toEqual({ x0: 42, y0: 2, x1: 58, y1: 18 });
	});
});

/* ============================================================
   La suite dessinée
   ============================================================ */

// « + 2 en deux rangées » : 2, 4, 6, puis 8 à trouver.
const ETAPES: Cellule[][] = [rect(1, 2), rect(2, 2), rect(3, 2)];
const SOLUTION = rect(4, 2);

describe('suite dessinée : liste des étapes, puis la carte de l’étape à trouver', () => {
	it('A3 : la liste ordonnée garde sa sémantique de liste (`ol.motifs` avec role="list")', () => {
		const ol = suite('carre', ETAPES, SOLUTION).querySelector('ol.motifs');
		expect(ol, 'ol.motifs absente').not.toBeNull();
		expect(ol?.getAttribute('role')).toBe('list');
	});

	it('les étapes montrées dans l’ordre, puis une carte « ? » qui porte la solution dessinée (`.motifs-solution`)', () => {
		const ol = suite('carre', ETAPES, SOLUTION).querySelector('ol.motifs');
		const lis = [...(ol?.children ?? [])];
		expect(lis.map((li) => li.tagName.toLowerCase())).toEqual(['li', 'li', 'li', 'li']);
		lis.slice(0, 3).forEach((li, i) => {
			expect(li.querySelector('.motifs-solution'), `étape ${i + 1}`).toBeNull();
			expect(li.textContent ?? '', `étape ${i + 1}`).not.toContain('?');
			expect(formes(li).length, `étape ${i + 1}`).toBe(ETAPES[i].length);
		});
		const cible = lis[3];
		expect(feuillesDeTexte(cible, '?').length).toBe(1);
		const solution = cible.querySelector('.motifs-solution');
		expect(solution, 'solution absente de la carte à trouver').not.toBeNull();
		expect(solution ? formes(solution).length : 0).toBe(SOLUTION.length);
	});

	it('chaque étape est nommée par son libellé (« Étape k : … »), la cible par « à trouver », puis par sa solution', () => {
		const ol = suite('carre', ETAPES, SOLUTION).querySelector('ol.motifs');
		const parEtape = [...(ol?.children ?? [])].map((li) =>
			[...li.querySelectorAll('[aria-label]')].map((e) => e.getAttribute('aria-label') ?? ''),
		);
		expect(parEtape).toEqual([
			['Étape 1\u00a0: 2 carrés en colonne'],
			['Étape 2\u00a0: 4 carrés, 2 rangées de 2'],
			['Étape 3\u00a0: 6 carrés, 2 rangées de 3'],
			['Étape 4\u00a0: à trouver', 'Étape 4\u00a0: 8 carrés, 2 rangées de 4'],
		]);
	});

	it('les titres visibles « Étape k » sont cachés au lecteur d’écran (il entend déjà le libellé)', () => {
		const ol = suite('carre', ETAPES, SOLUTION).querySelector('ol.motifs');
		[...(ol?.children ?? [])].forEach((li, i) => {
			const titres = feuillesDeTexte(li, `Étape ${i + 1}`);
			expect(titres.length, `titre de l’étape ${i + 1}`).toBe(1);
			expect(titres[0].closest('[aria-hidden="true"]'), `étape ${i + 1}`).not.toBeNull();
		});
	});

	it.each(FORMES)(
		'%s : même viewBox carré pour toutes les étapes, la solution et les propositions',
		(forme) => {
			const vues = [
				...svgs(suite(forme, ETAPES, SOLUTION)),
				...svgs(propose(forme, SOLUTION, 'A')),
				...svgs(propose(forme, rect(1, 1), 'B')),
			].map((s) => viewBox(s).join(' '));
			expect(vues.length).toBe(6);
			expect(new Set(vues).size, vues.join(' | ')).toBe(1);
			const [, , w, h] = vues[0].split(' ').map(Number);
			expect(w).toBe(h);
		},
	);

	it.each(FORMES)('%s : une forme par case, toutes remplies de la couleur de l’encre', (forme) => {
		const d = suite(forme, ETAPES, SOLUTION);
		const attendus = [...ETAPES, SOLUTION].map((e) => e.length);
		expect(svgs(d).map((s) => formes(s).length)).toEqual(attendus);
		for (const f of formes(d)) expect(f.getAttribute('fill')).toBe('var(--ink)');
	});

	it.each(FORMES)(
		'%s : rang 0 en bas, colonne 0 à gauche (cases aux quatre coins de la boîte)',
		(forme) => {
			const coins: [Cellule, 'bas' | 'haut', 'gauche' | 'droite'][] = [
				[[0, 0], 'bas', 'gauche'],
				[[B - 1, 0], 'bas', 'droite'],
				[[0, B - 1], 'haut', 'gauche'],
				[[B - 1, B - 1], 'haut', 'droite'],
			];
			for (const [cellule, v, h] of coins) {
				const d = suite(forme, [[cellule], [cellule], [cellule]], [cellule]);
				const svg = svgs(d)[0];
				const [x, y, w, hauteur] = viewBox(svg);
				const kase = w / B;
				const [cx, cy] = centre(englobante(formes(svg)[0]));
				const enBas = cy > y + hauteur - kase;
				const enHaut = cy < y + kase;
				const aGauche = cx < x + kase;
				const aDroite = cx > x + w - kase;
				expect(v === 'bas' ? enBas : enHaut, `${cellule} : ${v}`).toBe(true);
				expect(h === 'gauche' ? aGauche : aDroite, `${cellule} : ${h}`).toBe(true);
			}
		},
	);

	it('ni classe `figure-svg` (ses règles casseraient l’échelle commune) ni `<title>` (infobulle redondante)', () => {
		const d = suite('rond', ETAPES, SOLUTION);
		for (const s of svgs(d)) {
			expect((s.getAttribute('class') ?? '').split(/\s+/)).not.toContain('figure-svg');
			expect(s.querySelector('title')).toBeNull();
		}
		expect(svgs(d).length).toBe(4);
	});
});

/* ============================================================
   Le dessin proposé
   ============================================================ */

describe('dessin proposé : SVG décoratif, lettre, compte « N formes »', () => {
	it('le SVG est décoratif (aria-hidden), sans role, sans aria-label, sans <title>', () => {
		const s = svgs(propose('carre', rect(3, 2), 'A'));
		expect(s.length).toBe(1);
		expect(s[0].getAttribute('aria-hidden')).toBe('true');
		expect(s[0].getAttribute('role')).toBeNull();
		expect(s[0].getAttribute('aria-label')).toBeNull();
		expect(s[0].querySelector('title')).toBeNull();
		expect(formes(s[0]).length).toBe(6);
	});

	it.each(['A', 'B', 'C'] as const)('la lettre %s est écrite', (lettre) => {
		expect(feuillesDeTexte(propose('rond', rect(2, 2), lettre), lettre).length).toBe(1);
	});

	it.each([
		['triangle', rect(1, 7), '7 formes'],
		['carre', rect(4, 2), '8 formes'],
		['rond', rect(1, 1), '1 forme'],
	] as [FormeMotif, Cellule[], string][])(
		'textes arrêtés : %s, %j cases → « %s » (jamais le nom de la forme)',
		(forme, cellules, attendu) => {
			const d = propose(forme, cellules, 'B');
			expect(feuillesDeTexte(d, attendu).length, sansInsecable(d.textContent ?? '')).toBe(1);
			expect(sansInsecable(d.textContent ?? '')).not.toMatch(/carrés?|ronds?|triangles?/);
		},
	);

	it('dans les QCM tirés, chaque proposition affiche « N formes », N étant ses formes dessinées', () => {
		const lecon = getLessonById(ID);
		if (!lecon) throw new Error(`${ID} absente`);
		const ecarts: string[] = [];
		let vues = 0;
		withSeed(826, () => {
			for (let i = 0; i < 60; i++) {
				const ex = lecon.exerciseType.generate({ level: 'cm1', mode: 'qcm' });
				if (ex.type !== 'qcm') throw new Error(`format ${ex.type}`);
				for (const v of ex.choicesView ?? []) {
					const d = dom(v.html.balisage);
					const n = formes(d).length;
					vues++;
					const attendu = `${n} ${n === 1 ? 'forme' : 'formes'}`;
					if (feuillesDeTexte(d, attendu).length !== 1)
						ecarts.push(`« ${sansInsecable(d.textContent ?? '').trim()} » sans « ${attendu} »`);
				}
			}
		});
		expect(vues).toBe(180);
		expect(ecarts.slice(0, 6), `${ecarts.length} écart(s)`).toEqual([]);
	});
});

/* ============================================================
   E5 : écart entre formes voisines, mesuré sur le SVG
   ============================================================ */

describe('E5 : au moins 4/20 de case de vide entre deux formes voisines', () => {
	it.each(FORMES)('%s : en ligne comme en colonne', (forme) => {
		// Trois cases : (0, 0), sa voisine de droite (1, 0) et celle du dessus (0, 1).
		const cases: Cellule[] = [
			[0, 0],
			[1, 0],
			[0, 1],
		];
		const svg = svgs(suite(forme, [cases, cases, cases], cases))[0];
		const [, , w] = viewBox(svg);
		const vide = (4 / 20) * (w / B);
		const bs = formes(svg).map(englobante);
		expect(bs.length).toBe(3);
		// Du bas vers le haut, puis de gauche à droite : (0, 0), (1, 0), (0, 1).
		const [basGauche, basDroite, hautGauche] = [...bs].sort(
			(a, b) => centre(b)[1] - centre(a)[1] || centre(a)[0] - centre(b)[0],
		);
		const enLigne = basDroite.x0 - basGauche.x1;
		const enColonne = basGauche.y0 - hautGauche.y1;
		expect(enLigne, `vide en ligne ${enLigne} < ${vide}`).toBeGreaterThanOrEqual(vide - 1e-9);
		expect(enColonne, `vide en colonne ${enColonne} < ${vide}`).toBeGreaterThanOrEqual(vide - 1e-9);
	});
});

/* ============================================================
   L'étape à trouver, révélée au seul corrigé imprimé
   ============================================================ */

describe('figure révélée : `figure--revelee` au corrigé, jamais ailleurs', () => {
	const FIG = brut('<svg id="f"></svg>');

	it('figureBlock : la classe seulement avec `true`, la figure toujours là, non échappée', () => {
		const avec = figureBlock(FIG, true).balisage;
		expect(avec).toContain('figure--revelee');
		expect(avec).toContain('<svg id="f">');
		for (const sans of [figureBlock(FIG).balisage, figureBlock(FIG, false).balisage]) {
			expect(sans).not.toContain('figure--revelee');
			expect(sans).toContain('<svg id="f">');
		}
	});

	it('figureBlock : figure absente ou vide, rien, même révélée', () => {
		for (const revelee of [false, true]) {
			expect(figureBlock(undefined, revelee).balisage).toBe('');
			expect(figureBlock(brut(''), revelee).balisage).toBe('');
		}
	});

	const lecon = (): LessonDef => {
		const l = getLessonById(ID);
		if (!l) throw new Error(`${ID} absente`);
		return l;
	};
	const rendu = (mode: 'qcm' | undefined, init: Partial<RenderContext>): string =>
		withSeed(
			7,
			() => renderItem(genLessonItem(lecon(), 'cm1', mode), createRenderContext(init)).balisage,
		);

	it.each([
		['saisie (mode absent, fiche)', undefined],
		['QCM imprimé', 'qcm'],
	] as const)(
		'renderItem, %s : révélée au corrigé, cachée sur la feuille et à l’écran',
		(_nom, mode) => {
			expect(rendu(mode, { printMode: true, corrigeMode: true })).toContain('figure--revelee');
			const feuille = rendu(mode, { printMode: true });
			const ecran = rendu(mode, {});
			for (const r of [feuille, ecran]) {
				expect(r).not.toContain('figure--revelee');
				expect(r).toContain('motifs-solution');
			}
		},
	);
});

/* ============================================================
   E3, côté leçon : le champ et « formes » restent ensemble
   ============================================================ */

describe('E3 : en saisie, le champ et « formes » sont posés ensemble (`.champ-unite`)', () => {
	it.each([
		['fiche imprimée', { printMode: true }],
		['écran', {}],
	] as [string, Partial<RenderContext>][])('%s', (_nom, init) => {
		const l = getLessonById(ID);
		if (!l) throw new Error(`${ID} absente`);
		const item = withSeed(3, () => genLessonItem(l, 'cm1'));
		const d = dom(renderItem(item, createRenderContext(init)).balisage);
		const blocs = [...d.querySelectorAll('.champ-unite')];
		expect(blocs.length, d.innerHTML.slice(0, 300)).toBe(1);
		expect(blocs[0].querySelector('.ans'), 'champ hors du bloc').not.toBeNull();
		expect(sansInsecable(blocs[0].textContent ?? '').trim()).toBe('formes');
	});
});
