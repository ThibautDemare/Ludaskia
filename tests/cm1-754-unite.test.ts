/* ============================================================
   #754 — Nouvelle leçon « choisir l'unité » (`mes-choisir-unite`, CE2 et CM1). Critères
   13, 14, 15, 25, traduits AVANT le code. Les listes d'unités par classe viennent de
   l'issue (critère 13) et du programme (ce2-maths.md l.100 ; cm1-maths.md l.178, 197,
   208). La grandeur de chaque unité se déduit de son symbole (m → longueur, g → masse,
   L → contenance), jamais d'une table du code.

   Ce qui reste au JUGEMENT (critère 14, « une seule unité défendable ») : on tient ici ce
   qui se mécanise — une seule proposition juste, la même réponse pour un même objet à
   chaque tirage, la liste noire du critère 25 absente — le reste relève d'une relecture
   humaine de la banque.
   ============================================================ */
import { describe, it, expect } from 'vitest';
import { getLessonById, type LessonDef, type SchoolLevel } from '../src/core/catalog';
import { modesPourNiveau, type Exercise } from '../src/core/exercise';
import { withSeed } from '../src/core/utils';

/** Formats de ces leçons : saisie (« text ») ou QCM. Tout autre format est une erreur. */
type Simple = Extract<Exercise, { type: 'text' | 'qcm' }>;
function simple(ex: Exercise): Simple {
	if (ex.type !== 'text' && ex.type !== 'qcm') throw new Error(`format inattendu : ${ex.type}`);
	return ex;
}

const ID = 'mes-choisir-unite';
function lecon(): LessonDef {
	const l = getLessonById(ID);
	if (!l) throw new Error(`leçon absente du catalogue : ${ID}`);
	return l;
}

/* ---------- Unités ---------- */

type Grandeur = 'longueur' | 'masse' | 'contenance';
const UNITES: Record<string, { grandeur: Grandeur; noms: string[] }> = {
	mm: { grandeur: 'longueur', noms: ['millimètre'] },
	cm: { grandeur: 'longueur', noms: ['centimètre'] },
	dm: { grandeur: 'longueur', noms: ['décimètre'] },
	m: { grandeur: 'longueur', noms: ['mètre'] },
	dam: { grandeur: 'longueur', noms: ['décamètre'] },
	hm: { grandeur: 'longueur', noms: ['hectomètre'] },
	km: { grandeur: 'longueur', noms: ['kilomètre'] },
	mg: { grandeur: 'masse', noms: ['milligramme'] },
	cg: { grandeur: 'masse', noms: ['centigramme'] },
	dg: { grandeur: 'masse', noms: ['décigramme'] },
	g: { grandeur: 'masse', noms: ['gramme'] },
	dag: { grandeur: 'masse', noms: ['décagramme'] },
	hg: { grandeur: 'masse', noms: ['hectogramme'] },
	kg: { grandeur: 'masse', noms: ['kilogramme', 'kilo'] },
	t: { grandeur: 'masse', noms: ['tonne'] },
	mL: { grandeur: 'contenance', noms: ['millilitre'] },
	cL: { grandeur: 'contenance', noms: ['centilitre'] },
	dL: { grandeur: 'contenance', noms: ['décilitre'] },
	L: { grandeur: 'contenance', noms: ['litre'] },
	daL: { grandeur: 'contenance', noms: ['décalitre'] },
	hL: { grandeur: 'contenance', noms: ['hectolitre'] },
};

const CE2 = ['cm', 'm', 'km', 'g', 'kg', 'L'];
const CM1 = ['mm', 'cm', 'm', 'km', 'mg', 'g', 'kg', 't', 'mL', 'cL', 'L', 'hL'];
const JAMAIS_REPONSE = ['dam', 'hm', 'dg', 'cg', 'dL'];

/** Symbole de l'unité désignée par une proposition (« cm », « le centimètre (cm) »,
    « centimètres »…), ou null si la proposition n'est pas une unité reconnue. */
function uniteDe(proposition: string): string | null {
	const s = proposition.trim();
	const par = /\(([^)]+)\)\s*$/.exec(s);
	const brut = par ? par[1].trim() : s;
	for (const sym of Object.keys(UNITES)) if (brut === sym) return sym;
	// Symboles écrits avec un l minuscule (ml, cl, l, hl).
	const l = /^(m|c|d|da|h)?l$/.exec(brut);
	if (l) return `${l[1] ?? ''}L`;
	const nom = s
		.toLowerCase()
		.replace(/^(le|la|l'|un|une)\s*/, '')
		.replace(/s$/, '');
	for (const [sym, u] of Object.entries(UNITES)) if (u.noms.includes(nom)) return sym;
	return null;
}
const grandeur = (sym: string): Grandeur => UNITES[sym].grandeur;

/* ---------- Tirages (paresseux : la leçon n'existe pas encore) ---------- */

const memo = new Map<string, Simple[]>();
function tirer(level: SchoolLevel, n = 3_000): Simple[] {
	const cle = `${level}|${n}`;
	const connu = memo.get(cle);
	if (connu) return connu;
	const l = lecon();
	const mode = modesPourNiveau(l.exerciseType, level)[0]?.id;
	const out = withSeed(13_000 + n, () =>
		Array.from({ length: n }, () => simple(l.exerciseType.generate({ level, mode }))),
	);
	memo.set(cle, out);
	return out;
}
function qcm(ex: Simple): Extract<Exercise, { type: 'qcm' }> {
	if (ex.type !== 'qcm') throw new Error(`attendu un QCM, reçu « ${ex.type} » : ${ex.question}`);
	return ex;
}

/* ---------- Critère 13 : une banque par classe, grandeurs mélangées ---------- */

describe('#754 critère 13 — une banque par classe, grandeurs mélangées', () => {
	it('critère 13 (CE2) : réponses et propositions sont prises dans cm, m, km, g, kg, L — et chacune est une réponse quelque part', () => {
		const reponses = new Set<string>();
		for (const ex of tirer('ce2').map(qcm)) {
			const rep = uniteDe(ex.answer);
			expect(rep, `réponse non reconnue : ${ex.answer}`).not.toBeNull();
			expect(CE2, `${ex.question} → ${ex.answer}`).toContain(rep);
			for (const c of ex.choices) expect(CE2, `proposition hors CE2 : ${c}`).toContain(uniteDe(c));
			reponses.add(rep!);
		}
		expect([...reponses].sort()).toEqual([...CE2].sort());
	});

	it('critère 13 (CM1) : réponses et propositions sont prises dans les 12 unités du CM1, toutes présentes dans la banque', () => {
		const presentes = new Set<string>();
		const reponses = new Set<string>();
		for (const ex of tirer('cm1').map(qcm)) {
			const rep = uniteDe(ex.answer);
			expect(CM1, `${ex.question} → ${ex.answer}`).toContain(rep);
			reponses.add(rep!);
			for (const c of ex.choices) {
				expect(CM1, `proposition hors CM1 : ${c}`).toContain(uniteDe(c));
				presentes.add(uniteDe(c)!);
			}
		}
		expect([...presentes].sort()).toEqual([...CM1].sort());
		// La banque CM1 n'est pas celle du CE2 : des réponses tombent sur les unités du CM1.
		expect([...reponses].filter((u) => !CE2.includes(u)).length).toBeGreaterThan(0);
	});

	for (const level of ['ce2', 'cm1'] as const) {
		it(`critère 13 (${level}) : les trois grandeurs sont mélangées dans une même série de 10`, () => {
			const l = lecon();
			const mode = modesPourNiveau(l.exerciseType, level)[0]?.id;
			withSeed(13_500, () => {
				for (let s = 0; s < 50; s++) {
					const serie = (
						l.exerciseType.generateSession?.(10, { level, mode }) ??
						Array.from({ length: 10 }, () => l.exerciseType.generate({ level, mode }))
					).map(simple);
					const grandeurs = new Set(serie.map((ex) => grandeur(uniteDe(String(ex.answer))!)));
					expect(
						grandeurs.size,
						`série monograndeur : ${serie.map((e) => e.answer).join(', ')}`,
					).toBeGreaterThanOrEqual(2);
				}
			});
			const toutes = new Set(tirer(level).map((ex) => grandeur(uniteDe(String(ex.answer))!)));
			expect([...toutes].sort()).toEqual(['contenance', 'longueur', 'masse']);
		});
	}
});

/* ---------- Critère 14 : une seule unité défendable (part mécanisable) ---------- */

describe('#754 critère 14 — une seule proposition juste par objet', () => {
	for (const level of ['ce2', 'cm1'] as const) {
		it(`critère 14 (${level}) : au moins 3 propositions, toutes des unités distinctes, une seule juste`, () => {
			const l = lecon();
			for (const ex of tirer(level).map(qcm)) {
				expect(ex.choices.length).toBeGreaterThanOrEqual(3);
				const unites = ex.choices.map(uniteDe);
				expect(new Set(unites).size, `unité proposée deux fois : ${ex.choices.join(', ')}`).toBe(
					ex.choices.length,
				);
				expect(ex.choices.filter((c) => c === ex.answer)).toHaveLength(1);
				expect(l.exerciseType.check(ex, ex.answer)).toBe(true);
				for (const c of ex.choices)
					if (c !== ex.answer) expect(l.exerciseType.check(ex, c), c).toBe(false);
			}
		});

		it(`critère 14 (${level}) : un même objet a toujours la même unité attendue`, () => {
			const parObjet = new Map<string, Set<string>>();
			for (const ex of tirer(level)) {
				const s = parObjet.get(ex.question) ?? new Set<string>();
				s.add(uniteDe(String(ex.answer)) ?? String(ex.answer));
				parObjet.set(ex.question, s);
			}
			const ambigus = [...parObjet]
				.filter(([, s]) => s.size > 1)
				.map(([q, s]) => `${q} → ${[...s].join('/')}`);
			expect(ambigus).toEqual([]);
			expect(parObjet.size, 'banque trop petite pour juger').toBeGreaterThan(10);
		});
	}
});

/* ---------- Critère 15 : un distracteur d'une autre grandeur ---------- */

describe('#754 critère 15 — une partie des items propose une unité d’une autre grandeur', () => {
	for (const level of ['ce2', 'cm1'] as const) {
		it(`critère 15 (${level}) : des items proposent, parmi les mauvaises réponses, une unité d’une autre grandeur`, () => {
			const avecIntrus = tirer(level)
				.map(qcm)
				.filter((ex) => {
					const g = grandeur(uniteDe(ex.answer)!);
					return ex.choices.some((c) => c !== ex.answer && grandeur(uniteDe(c)!) !== g);
				});
			expect(avecIntrus.length).toBeGreaterThan(0);
		});
	}
});

/* ---------- Critère 25 : réponses et objets interdits ---------- */

const OBJETS_INTERDITS = ['arbre', 'stylo', 'enfant', 'baignoire', 'éléphant', 'yaourt'];
function objetInterdit(q: string): string | null {
	for (const mot of OBJETS_INTERDITS) {
		if (new RegExp(`(?<!\\p{L})${mot}s?(?!\\p{L})`, 'iu').test(q)) return mot;
	}
	if (/pi[eè]ces?\s+(de\s+monnaie|d'un\s+euro|de\s+\d+|€)|(?<!\p{L})monnaie(?!\p{L})/iu.test(q))
		return 'pièce de monnaie';
	return null;
}

describe('#754 critère 25 — ni dam, hm, dg, cg, dL en réponse ; ni objet ambigu', () => {
	for (const level of ['ce2', 'cm1'] as const) {
		it(`critère 25 (${level}) : aucune bonne réponse en dam, hm, dg, cg ou dL`, () => {
			for (const ex of tirer(level))
				expect(JAMAIS_REPONSE).not.toContain(uniteDe(String(ex.answer)));
		});

		it(`critère 25 (${level}) : aucun objet de la liste noire (arbre, pièce de monnaie, stylo, enfant, baignoire, éléphant, yaourt)`, () => {
			const fautifs = tirer(level)
				.map((ex) => ({ q: ex.question, mot: objetInterdit(ex.question) }))
				.filter((x) => x.mot !== null)
				.map((x) => `${x.mot} : ${x.q}`);
			expect([...new Set(fautifs)]).toEqual([]);
		});
	}

	it('témoins : le détecteur voit les objets interdits (élision, pluriel, accent) et pas leurs faux amis', () => {
		expect(objetInterdit("La hauteur d'un arbre")).toBe('arbre');
		expect(objetInterdit('La masse de deux éléphants')).toBe('éléphant');
		expect(objetInterdit("Une pièce d'un euro")).toBe('pièce de monnaie');
		expect(objetInterdit('Ce que contient un pot de yaourt')).toBe('yaourt');
		expect(objetInterdit("La longueur d'une arbalète")).toBeNull();
		expect(objetInterdit('La longueur de la pièce de la maison')).toBeNull();
	});

	it('témoins : la lecture des unités reconnaît symboles et noms', () => {
		expect(uniteDe('cm')).toBe('cm');
		expect(uniteDe('ml')).toBe('mL');
		expect(uniteDe('le centimètre (cm)')).toBe('cm');
		expect(uniteDe('litres')).toBe('L');
		expect(uniteDe('tonne')).toBe('t');
		expect(uniteDe('bonjour')).toBeNull();
	});
});
