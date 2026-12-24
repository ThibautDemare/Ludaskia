/* ============================================================
   #754 — « Je choisis l'unité qui convient » (src/data/maths/choisir-unite.ts), tirage.
   Complète tests/cm1-754-unite.test.ts (critères 13, 14, 15, 25) sur ce que les
   critères ne disent pas en toutes lettres :
   - le NOMBRE exact de propositions par classe (3 au CE2, 4 au CM1), sur `generate`
     ET sur `generateSession`, qui suit un autre chemin (objets déjà vus, grandeur
     forcée) ;
   - aucun LEURRE DÉFENDABLE pour son objet. La liste des couples interdits est dérivée
     ici des ordres de grandeur (une unité est défendable quand l'objet s'y exprime par
     un nombre entier courant : une gomme de 4 cm fait 40 mm, une canette de 33 cL fait
     330 mL, une grande bouteille de 1,5 L fait 150 cL), pas relue dans les `exclus` ;
   - la grandeur annoncée par la question (« la masse de… ») est celle de la réponse ;
   - un objet commun aux deux classes attend la même unité ;
   - tirage reproductible sous `withSeed` (le corrigé imprimé rejoue la graine).
   ============================================================ */
import { describe, it, expect } from 'vitest';
import { CHOISIR_UNITE_LESSONS } from '../src/data/maths/choisir-unite';
import { modesPourNiveau, type Exercise } from '../src/core/exercise';
import type { SchoolLevel } from '../src/core/catalog';
import { withSeed } from '../src/core/utils';

type Qcm = Extract<Exercise, { type: 'qcm' }>;
type Niveau = Extract<SchoolLevel, 'ce2' | 'cm1'>;
const LES_DEUX: Niveau[] = ['ce2', 'cm1'];
const type = CHOISIR_UNITE_LESSONS[0].exerciseType;

function qcm(ex: Exercise): Qcm {
	if (ex.type !== 'qcm') throw new Error(`attendu un QCM, reçu « ${ex.type} »`);
	return ex;
}
const modeDe = (level: SchoolLevel): string | undefined => modesPourNiveau(type, level)[0]?.id;
function tirer(level: SchoolLevel, n: number, graine: number): Qcm[] {
	const mode = modeDe(level);
	return withSeed(graine, () =>
		Array.from({ length: n }, () => qcm(type.generate({ level, mode }))),
	);
}
function series(level: SchoolLevel, nb: number, taille: number, graine: number): Qcm[][] {
	const mode = modeDe(level);
	if (!type.generateSession) throw new Error('generateSession absent');
	const gen = type.generateSession;
	return withSeed(graine, () =>
		Array.from({ length: nb }, () => {
			const s = gen(taille, { level, mode });
			if (!s) throw new Error('generateSession a rendu null');
			return s.map(qcm);
		}),
	);
}

/** Symbole de l'unité d'une proposition « centimètre (cm) ». */
function symbole(proposition: string): string {
	const m = /\(([^)]+)\)\s*$/.exec(proposition);
	if (!m) throw new Error(`proposition sans symbole : « ${proposition} »`);
	return m[1];
}
type Grandeur = 'longueur' | 'masse' | 'contenance';
/** Grandeur d'après le symbole lui-même (m → longueur, g ou t → masse, L → contenance). */
function grandeurDuSymbole(sym: string): Grandeur {
	if (/^(m|c|k)?m$/.test(sym)) return 'longueur';
	if (/^(m|k)?g$|^t$/.test(sym)) return 'masse';
	if (/^(m|c|h)?L$/.test(sym)) return 'contenance';
	throw new Error(`symbole inconnu : ${sym}`);
}
/** Grandeur d'après les mots de la question (« la masse d'… », « la hauteur d'… »). */
function grandeurDeLaQuestion(question: string): Grandeur {
	if (/(?<!\p{L})masse(?!\p{L})/u.test(question)) return 'masse';
	if (/(?<!\p{L})contenance(?!\p{L})/u.test(question)) return 'contenance';
	if (/(?<!\p{L})(longueur|largeur|hauteur|épaisseur|distance)(?!\p{L})/u.test(question))
		return 'longueur';
	throw new Error(`grandeur illisible dans : ${question}`);
}

const NIVEAUX: Array<[Niveau, number]> = [
	['ce2', 3],
	['cm1', 4],
];
const TIRAGES: Record<Niveau, Qcm[]> = {
	ce2: tirer('ce2', 3000, 754_01),
	cm1: tirer('cm1', 3000, 754_02),
};

/* ---------- Nombre de propositions ---------- */

describe('nombre de propositions : 3 au CE2, 4 au CM1', () => {
	it.each(NIVEAUX)('%s : chaque item tiré seul propose exactement %i unités', (level, n) => {
		const mauvais = TIRAGES[level].filter((ex) => ex.choices.length !== n);
		expect(mauvais.map((ex) => `${ex.question} → ${ex.choices.join(', ')}`)).toEqual([]);
	});

	it.each(NIVEAUX)(
		'%s : dans une série, %i propositions distinctes, la bonne une fois, et aucun objet répété',
		(level, n) => {
			for (const taille of [10, 20])
				for (const serie of series(level, 100, taille, 754_10 + taille)) {
					expect(serie).toHaveLength(taille);
					for (const ex of serie) {
						expect(ex.choices).toHaveLength(n);
						expect(new Set(ex.choices.map(symbole)).size).toBe(n);
						expect(ex.choices.filter((c) => c === ex.answer)).toHaveLength(1);
					}
					const questions = serie.map((ex) => ex.question);
					expect(new Set(questions).size, questions.join(' | ')).toBe(taille);
				}
		},
	);
});

/* ---------- Leurres défendables ---------- */

/* Par unité attendue : l'objet s'exprime aussi, par un entier courant, dans l'unité voisine.
   - cm : les objets en centimètres font de 3 à 50 cm, soit 30 à 500 mm ;
   - mL : les flacons et doses font de 5 à 100 mL, souvent un nombre rond de centilitres ;
   - cL : verres, canettes, bols font 15 à 50 cL, soit 150 à 500 mL ;
   - hL : une cuve, une citerne se disent couramment en litres (une citerne de 1 000 L). */
const INTERDITS_PAR_REPONSE: Record<string, string[]> = {
	cm: ['mm'],
	mL: ['cL'],
	cL: ['mL'],
	hL: ['L'],
};
/* Par objet : quand sa taille tombe à la frontière de deux unités. */
const INTERDITS_PAR_OBJET: Array<[RegExp, string[], string]> = [
	[/longueur d'une salle de classe/, ['cm'], '8 m = 800 cm'],
	[/brique de lait|grande bouteille d'eau/, ['cL'], '1 L = 100 cL, 1,5 L = 150 cL'],
	[/grand sac-poubelle|grande marmite|tonneau|chauffe-eau/, ['hL'], '100 à 300 L = 1 à 3 hL'],
	[
		/masse d'un (camion chargé|wagon chargé|autocar)|masse d'une grosse pelleteuse/,
		['kg'],
		'quelques tonnes = 13 000 kg sur la carte grise',
	],
];

describe('aucun leurre défendable pour son objet', () => {
	it.each(LES_DEUX)('%s : jamais l’unité voisine où l’objet se dit aussi bien', (level) => {
		const fautes: string[] = [];
		const vus = new Set<string>();
		for (const ex of TIRAGES[level]) {
			const rep = symbole(ex.answer);
			const proposes = ex.choices.map(symbole);
			const interdits = [...(INTERDITS_PAR_REPONSE[rep] ?? [])];
			for (const [motif, unites] of INTERDITS_PAR_OBJET)
				if (motif.test(ex.question)) {
					interdits.push(...unites);
					vus.add(motif.source);
				}
			for (const u of interdits)
				if (proposes.includes(u))
					fautes.push(`${ex.question} → ${ex.choices.join(', ')} (${u} se défend)`);
		}
		expect(fautes).toEqual([]);
		// Témoin de couverture : au CM1, chaque objet-frontière a bien été tiré, sinon le
		// test ne garderait rien.
		if (level === 'cm1') expect(vus.size).toBe(INTERDITS_PAR_OBJET.length);
	});

	it('témoin de couverture : au CM1, chaque règle par unité attendue s’applique à des items tirés', () => {
		const reponses = new Set(TIRAGES.cm1.map((ex) => symbole(ex.answer)));
		for (const u of Object.keys(INTERDITS_PAR_REPONSE)) expect(reponses.has(u), u).toBe(true);
	});
});

/* ---------- Question, réponse et explication concordent ---------- */

describe('la question, la réponse et l’explication parlent de la même chose', () => {
	it.each(LES_DEUX)(
		'%s : la grandeur nommée par la question (masse, contenance, longueur…) est celle de l’unité attendue',
		(level) => {
			const fautes = TIRAGES[level]
				.filter((ex) => grandeurDeLaQuestion(ex.question) !== grandeurDuSymbole(symbole(ex.answer)))
				.map((ex) => `${ex.question} → ${ex.answer}`);
			expect([...new Set(fautes)]).toEqual([]);
		},
	);

	it.each(LES_DEUX)('%s : l’explication nomme l’unité attendue', (level) => {
		const fautes = TIRAGES[level]
			.filter((ex) => {
				const nom = ex.answer.replace(/\s*\([^)]*\)\s*$/, '');
				return !(ex.explication ?? '').includes(nom);
			})
			.map((ex) => `${ex.answer} : ${ex.explication}`);
		expect([...new Set(fautes)]).toEqual([]);
	});

	it('un objet commun au CE2 et au CM1 attend la même unité dans les deux classes', () => {
		const ce2 = new Map(TIRAGES.ce2.map((ex) => [ex.question, ex.answer]));
		const communs = TIRAGES.cm1.filter((ex) => ce2.has(ex.question));
		expect(
			new Set(communs.map((ex) => ex.question)).size,
			'trop peu d’objets communs pour juger',
		).toBeGreaterThan(20);
		const fautes = communs
			.filter((ex) => ce2.get(ex.question) !== ex.answer)
			.map((ex) => `${ex.question} : CE2 ${ce2.get(ex.question)}, CM1 ${ex.answer}`);
		expect([...new Set(fautes)]).toEqual([]);
	});
});

/* ---------- Déterminisme ---------- */

describe('tirage reproductible sous withSeed (corrigé imprimé = feuille)', () => {
	it.each(LES_DEUX)('%s : même graine, mêmes items ; autre graine, autres items', (level) => {
		expect(tirer(level, 40, 7)).toEqual(tirer(level, 40, 7));
		expect(series(level, 3, 10, 8)).toEqual(series(level, 3, 10, 8));
		expect(tirer(level, 40, 7)).not.toEqual(tirer(level, 40, 9));
	});
});
