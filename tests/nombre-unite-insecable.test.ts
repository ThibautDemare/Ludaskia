/* ============================================================
   Un nombre et son symbole d'unité ne se séparent jamais en fin de ligne (#758,
   relecture impression) : « 10 € », « 100 m », « 60 min », « 1,50 € », « 50 c ».

   Éprouvé sur l'énoncé RENDU (`renderItem`, qui passe par `enonceTexte`), à l'écran, à
   l'impression et au corrigé imprimé, pour les deux leçons de fraction d'une grandeur
   et les deux leçons de monnaie (le correctif sera commun).

   Le mécanisme n'est PAS figé. Entre le dernier chiffre et l'unité, une coupure est
   impossible si :
   - il n'y a aucun blanc, ou seulement des blancs insécables (U+00A0, U+202F, U+2007,
     U+FEFF) ;
   - OU le chiffre et l'unité sont dans un même élément mis en `white-space: nowrap`,
     par un style en ligne ou par une classe déclarée ainsi dans `src/styles/*.scss`
     (relevée par un petit lecteur de SCSS, éprouvé plus bas sur des témoins).
   ============================================================ */
import { describe, it, expect } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { genLessonItem, getLessonById } from '../src/core/catalog';
import { createRenderContext, renderItem } from '../src/core/items';
import type { RenderContext } from '../src/core/items';
import { withSeed } from '../src/core/utils';

const LECONS = [
	'num-frac-grandeur',
	'num-frac-grandeur-parts',
	'mes-monnaie-calcul',
	'mes-monnaie-rendu',
];
const GRAINES = 40;
const INSECABLES = new Set(['\u00a0', '\u202f', '\u2007', '\ufeff']);
/** Chiffre, blancs éventuels, symbole d'unité qui n'est pas le début d'un mot. */
const NOMBRE_UNITE = /(\d)(\s*)(€|kg|min|m|L|c)(?![\wÀ-ÿ'’])/g;

/* ---------- Classes « nowrap » des feuilles de style ---------- */

/** Ajoute à `classes` la classe ciblée par chaque règle qui pose `white-space: nowrap`
 *  (dernière classe de chaque sélecteur, imbrication et `&` résolus, `@media`
 *  transparents). */
function lireScss(source: string, classes: Set<string>): void {
	const src = source
		.replace(/\/\*[\s\S]*?\*\//g, '')
		.replace(/(^|[^:])\/\/[^\n]*/g, '$1')
		.replace(/#\{[^}]*\}/g, 'x');
	const pile: string[][] = [[]];
	let tampon = '';
	const declarer = (decl: string) => {
		if (!/^\s*white-space\s*:\s*nowrap\b/.test(decl)) return;
		for (const sel of pile[pile.length - 1]) {
			const derniere = [...sel.matchAll(/\.([\w-]+)/g)].pop();
			if (derniere) classes.add(derniere[1]);
		}
	};
	for (const ch of src) {
		if (ch === '{') {
			const sel = tampon.trim();
			tampon = '';
			const parents = pile[pile.length - 1];
			if (sel.startsWith('@')) {
				pile.push(parents);
				continue;
			}
			const parts = sel
				.split(',')
				.map((p) => p.trim())
				.filter(Boolean);
			pile.push(
				parents.length === 0
					? parts.map((p) => p.replace(/&/g, ''))
					: parents.flatMap((par) =>
							parts.map((p) => (p.includes('&') ? p.replace(/&/g, par) : `${par} ${p}`)),
						),
			);
		} else if (ch === '}') {
			declarer(tampon);
			tampon = '';
			if (pile.length > 1) pile.pop();
		} else if (ch === ';') {
			declarer(tampon);
			tampon = '';
		} else tampon += ch;
	}
}

function classesNowrap(): Set<string> {
	const classes = new Set<string>();
	const dossier = 'src/styles';
	for (const f of readdirSync(dossier).filter((x) => x.endsWith('.scss')))
		lireScss(readFileSync(join(dossier, f), 'utf8'), classes);
	return classes;
}

const NOWRAP = classesNowrap();

/* ---------- Analyse d'un rendu ---------- */

interface Car {
	c: string;
	noeud: Node;
}

/** Texte visible, caractère par caractère, avec son nœud. Un champ ou une figure coupe
 *  le texte (caractère nul) : un chiffre avant un champ n'est pas collé à l'unité d'après. */
function lineariser(racine: Node, sortie: Car[]): void {
	for (const n of Array.from(racine.childNodes)) {
		if (n.nodeType === Node.TEXT_NODE)
			for (const c of n.textContent ?? '') sortie.push({ c, noeud: n });
		else if (n instanceof Element) {
			if (['INPUT', 'TEXTAREA', 'SELECT', 'svg', 'SVG'].includes(n.tagName))
				sortie.push({ c: '\u0000', noeud: n });
			else lineariser(n, sortie);
		}
	}
}

function estNowrap(n: Node): boolean {
	if (!(n instanceof Element)) return false;
	if (n.tagName === 'NOBR') return true;
	if (/white-space\s*:\s*nowrap/i.test(n.getAttribute('style') ?? '')) return true;
	return Array.from(n.classList).some((c) => NOWRAP.has(c));
}

/** Un ancêtre commun (racine exclue) du chiffre et de l'unité est-il « nowrap » ? */
function reunisSansCoupure(a: Node, b: Node, racine: Node): boolean {
	const ancetresA = new Set<Node>();
	for (let n: Node | null = a; n && n !== racine; n = n.parentNode) ancetresA.add(n);
	let commun: Node | null = b;
	while (commun && commun !== racine && !ancetresA.has(commun)) commun = commun.parentNode;
	for (let n: Node | null = commun; n && n !== racine; n = n.parentNode)
		if (estNowrap(n)) return true;
	return false;
}

const conteneur = document.createElement('div');

/** Paires « nombre + unité » coupables d'un balisage, et nombre de paires vues. */
function coupures(balisage: string): { ecarts: string[]; vues: number } {
	conteneur.innerHTML = balisage;
	const cars: Car[] = [];
	lineariser(conteneur, cars);
	const texte = cars.map((x) => x.c).join('');
	const ecarts: string[] = [];
	let vues = 0;
	for (const m of texte.matchAll(NOMBRE_UNITE)) {
		vues++;
		const blancs = m[2];
		if ([...blancs].every((ch) => INSECABLES.has(ch))) continue;
		const chiffre = cars[m.index].noeud;
		const unite = cars[m.index + 1 + blancs.length].noeud;
		if (reunisSansCoupure(chiffre, unite, conteneur)) continue;
		ecarts.push(`« ${texte.slice(Math.max(0, m.index - 12), m.index + m[0].length).trim()} »`);
	}
	return { ecarts, vues };
}

/* ---------- Témoins du détecteur ---------- */

describe('détecteur de coupure nombre / unité (témoins)', () => {
	it('le lecteur de SCSS relève les classes nowrap, imbrication et @media compris, et elles seules', () => {
		const t = new Set<string>();
		lireScss(
			'.a { color: red; &-b { white-space: nowrap; } } .c { color: blue } @media print { .d .e { white-space:nowrap } } // .f { white-space: nowrap }',
			t,
		);
		expect([...t].sort()).toEqual(['a-b', 'e']);
		// Classes réelles connues pour être nowrap (lessons.scss) : le lecteur les voit.
		expect(NOWRAP).toContain('bignum');
		expect(NOWRAP).toContain('decompo-terme');
	});

	it('une espace ordinaire coupe ; une insécable, une fine insécable ou rien du tout ne coupent pas', () => {
		expect(coupures('Il a 10 € en poche.').ecarts).toHaveLength(1);
		expect(coupures('Il a 60 min et 1,50 €.').ecarts).toHaveLength(2);
		expect(coupures('Il a 10\u00a0€, 100\u202fm et 60min.')).toEqual({ ecarts: [], vues: 3 });
	});

	it('un élément nowrap qui réunit le nombre et l’unité ne coupe pas ; un élément quelconque, si', () => {
		expect(coupures('Il a <span class="bignum">10 €</span>.').ecarts).toEqual([]);
		expect(coupures('Il a <span style="white-space: nowrap">10 €</span>.').ecarts).toEqual([]);
		expect(coupures('Il a <span class="classe-sans-style">10 €</span>.').ecarts).toHaveLength(1);
		// Le nowrap n'entoure que le nombre : l'espace qui suit reste sécable.
		expect(coupures('Il a <span class="bignum">10</span> €.').ecarts).toHaveLength(1);
	});

	it('pas de faux positif : un mot qui commence par une lettre d’unité, un champ avant l’unité', () => {
		expect(coupures('Il a 3 maisons et 2 chats, 4 litres.').vues).toBe(0);
		expect(coupures('Combien ? <input class="ans"> €').vues).toBe(0);
	});
});

/* ---------- Leçons ---------- */

type Mode = 'écran' | 'impression' | 'corrigé';
const CONTEXTES: Record<Mode, () => RenderContext> = {
	écran: () => createRenderContext(),
	impression: () => createRenderContext({ printMode: true }),
	corrigé: () => createRenderContext({ printMode: true, corrigeMode: true }),
};

function eprouver(id: string, mode: Mode): { ecarts: string[]; vues: number } {
	const lesson = getLessonById(id);
	if (!lesson) throw new Error(`leçon ${id} absente du catalogue`);
	const ecarts: string[] = [];
	let vues = 0;
	for (const niveau of lesson.levels) {
		for (let g = 1; g <= GRAINES; g++) {
			const item = withSeed(g, () => genLessonItem(lesson, niveau));
			const r = coupures(renderItem(item, CONTEXTES[mode]()).balisage);
			vues += r.vues;
			ecarts.push(...r.ecarts.map((e) => `${id} @${niveau} graine ${g} : ${e}`));
		}
	}
	return { ecarts, vues };
}

describe('nombre et unité insécables dans l’énoncé rendu', () => {
	for (const mode of ['écran', 'impression'] as const) {
		it.each(LECONS)(`${mode} : %s ne sépare jamais un nombre de son unité`, (id) => {
			const { ecarts, vues } = eprouver(id, mode);
			expect(
				vues,
				'aucun « nombre + unité » rencontré : le test ne garderait rien',
			).toBeGreaterThan(0);
			expect(ecarts.slice(0, 6), `${ecarts.length} coupure(s) possible(s) sur ${vues}`).toEqual([]);
		});
	}

	// Au corrigé, la réponse écrite remplace le champ : « 5 » suivi de « € » est alors un
	// nombre et son unité, et le même défaut se voit sur la feuille du parent.
	it.each(LECONS)('corrigé imprimé : %s ne sépare jamais la réponse écrite de son unité', (id) => {
		const { ecarts, vues } = eprouver(id, 'corrigé');
		expect(vues).toBeGreaterThan(0);
		expect(ecarts.slice(0, 6), `${ecarts.length} coupure(s) possible(s) sur ${vues}`).toEqual([]);
	});
});
