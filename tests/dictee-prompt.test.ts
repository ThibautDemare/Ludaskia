/* ============================================================
   #719, lot B — prompt de dictée de texte (`core/orthographe/dictee-prompt.ts`).
   ------------------------------------------------------------
   Tests écrits AVANT l'implémentation, depuis les critères 11 à 17 de l'issue
   (12 et 13 amendés le 2026-12-08). Les attendus sont dérivés des critères, pas du
   code : la table du critère 12 est recopiée ICI (`TABLE_CRITERE_12`) et sert seule
   à calculer les bornes attendues.

   Le prompt est du texte libre : on ne s'appuie QUE sur les repères stables listés
   dans le contrat du module (ligne « - <mot> », ligne « - <infinitif> (verbe) … »,
   libellé de classe, bornes en chiffres, huit verbes du 3e groupe, temps dominant,
   absence d'URL et de fournisseur). Toute la formulation autour peut évoluer sans
   faire rougir ce fichier.

   Bornes en chiffres : on lit les ENTIERS isolés du prompt (`nombres`), en écartant
   les ordinaux collés à une lettre (« 3e groupe », « 6e ») qui sinon feraient passer
   le « 3 » d'une fourchette pour présent.
   ============================================================ */
import { describe, it, expect } from 'vitest';
import {
	BORNES_DICTEE,
	PHRASES_MAX_PARAGRAPHE,
	bornesTexte,
	classeFrancais,
	promptDictee,
	type BornesClasse,
	type BornesTexte,
	type ListePrompt,
} from '../src/core/orthographe/dictee-prompt';
import type { MotInput, VerbeConfig } from '../src/core/orthographe/types';
import { TEMPS_LABEL, libellePronoms } from '../src/core/orthographe/verbes';
import { LEVEL_LABEL, LEVEL_ORDER } from '../src/core/levels';
import type { SchoolLevel } from '../src/core/catalog';

/* ---------- Spécification recopiée du critère 12 (amendé) ---------- */
const TABLE_CRITERE_12: Record<SchoolLevel, BornesClasse> = {
	cp: { phrases: { min: 1, max: 1 }, mots: { min: 5, max: 8 }, motsParPhraseMax: 8 },
	ce1: { phrases: { min: 1, max: 3 }, mots: { min: 15, max: 30 }, motsParPhraseMax: 8 },
	ce2: { phrases: { min: 3, max: 5 }, mots: { min: 35, max: 50 }, motsParPhraseMax: 12 },
	cm1: { phrases: { min: 4, max: 6 }, mots: { min: 40, max: 70 }, motsParPhraseMax: 15 },
	cm2: { phrases: { min: 5, max: 8 }, mots: { min: 70, max: 90 }, motsParPhraseMax: 15 },
	'6e': { phrases: null, mots: { min: 90, max: 120 }, motsParPhraseMax: 18 },
};

/** Nombre de phrases que la classe accepte avant de devoir s'allonger (« un paragraphe »
    pour la 6e, que la table ne chiffre pas : constante du module). */
function phrasesTenues(classe: SchoolLevel): number {
	return TABLE_CRITERE_12[classe].phrases?.max ?? PHRASES_MAX_PARAGRAPHE;
}

/** Bornes attendues quand la liste TIENT dans la classe : la table telle quelle. */
function bornesQuiTiennent(classe: SchoolLevel): BornesTexte {
	const t = TABLE_CRITERE_12[classe];
	return {
		allonge: false,
		phrasesMin: t.phrases?.min ?? null,
		phrasesMax: t.phrases?.max ?? null,
		motsMin: t.mots.min,
		motsMax: t.mots.max,
		motsParPhraseMax: t.motsParPhraseMax,
	};
}

/** Bornes attendues quand le texte S'ALLONGE : seul un minimum de phrases, la longueur
    max d'une phrase restant celle de la classe. */
function bornesAllongees(classe: SchoolLevel, phrasesMin: number): BornesTexte {
	return {
		allonge: true,
		phrasesMin,
		phrasesMax: null,
		motsMin: null,
		motsMax: null,
		motsParPhraseMax: TABLE_CRITERE_12[classe].motsParPhraseMax,
	};
}

/* ---------- Lecture du prompt ---------- */
function echapper(s: string): string {
	return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
function lignes(prompt: string): string[] {
	return prompt.split(/\r?\n/);
}
/** Lignes « - <mot> » : le mot EXACT, non prolongé par une lettre (« - ver » n'est pas la
    ligne de « vert »). */
function lignesDuMot(prompt: string, mot: string): string[] {
	const re = new RegExp(`^\\s*-\\s*${echapper(mot)}(?![\\p{L}'])`, 'u');
	return lignes(prompt).filter((l) => re.test(l));
}
/** Lignes « - <infinitif> (verbe) … ». */
function lignesDuVerbe(prompt: string, infinitif: string): string[] {
	const re = new RegExp(`^\\s*-\\s*${echapper(infinitif)}\\s*\\(verbe\\)`, 'u');
	return lignes(prompt).filter((l) => re.test(l));
}
/** Le texte contient-il `mot` comme mot entier (pas « voir » dans « pouvoir ») ? Casse
    ignorée, sauf `casseExacte`. */
function contientMot(texte: string, mot: string, casseExacte = false): boolean {
	const re = `(?<![\\p{L}\\d])${echapper(mot)}(?![\\p{L}\\d])`;
	return new RegExp(re, casseExacte ? 'u' : 'iu').test(texte);
}
/** Entiers isolés du prompt, ordinaux exclus (« 3e », « 6e », « 1er »). */
function nombres(prompt: string): Set<number> {
	return new Set([...prompt.matchAll(/(?<![\p{L}\d])\d+(?![\p{L}\d])/gu)].map((m) => Number(m[0])));
}

/* ---------- Fixtures ---------- */
/* Noms courants, sans chiffre, sans verbe du 3e groupe admis, sans nom de fournisseur
   (pas de « chat » : « Le Chat » est un assistant, critère 17). */
// prettier-ignore
const NOMS = [
	'table', 'jardin', 'maison', 'fenêtre', 'bateau', 'montagne', 'rivière', 'cartable',
	'crayon', 'cahier', 'école', 'forêt', 'oiseau', 'lapin', 'soleil', 'nuage',
	'chemin', 'village', 'pomme', 'poire', 'cerise', 'citron', 'bouteille', 'chaise',
	'armoire', 'tapis', 'lampe', 'bougie', 'couteau', 'fourchette', 'assiette', 'gâteau',
	'biscuit', 'tartine', 'fromage', 'beurre', 'confiture', 'sucre', 'farine', 'poisson',
];

function listeDeNoms(n: number): ListePrompt {
	if (n > NOMS.length) throw new Error(`fixture trop courte pour ${n} mots`);
	return { mots: NOMS.slice(0, n).map((mot) => ({ mot })) };
}

function verbe(infinitif: string, pronoms: number[]): VerbeConfig {
	return { kind: 'verbe', infinitif, pronoms, temps: ['present'] };
}

const VERBES_3E_GROUPE_ADMIS = [
	'faire',
	'aller',
	'dire',
	'venir',
	'pouvoir',
	'voir',
	'vouloir',
	'prendre',
];

/** Mots-clés des règles du critère 14 (repères stables du contrat), puis le « coche » de la
    demande finale de liste de contrôle. */
const REPERES_CRITERE_14 = [
	'scène concrète',
	'mots courants',
	'temps dominant',
	'nombre écrit en lettres',
	'nom propre composé',
	'mot de liaison',
	'coche',
];
function reperesAbsents(prompt: string): string[] {
	const bas = prompt.toLowerCase();
	return REPERES_CRITERE_14.filter((k) => !bas.includes(k));
}

/** Mots à « comme dans » dont la ligne portant la phrase ne dit pas « une seule fois ». Lu
    sur LA ligne du mot, pas sur tout le prompt : la mention peut exister ailleurs. */
function commeDansSansUneSeuleFois(prompt: string, mots: readonly MotInput[]): string[] {
	return mots
		.filter((m) => {
			const phrase = m.commeDans?.trim();
			if (!phrase) return false;
			const porteuses = lignesDuMot(prompt, m.mot).filter((l) => l.includes(phrase));
			return (
				porteuses.length === 0 || porteuses.some((l) => !l.toLowerCase().includes('une seule fois'))
			);
		})
		.map((m) => m.mot);
}

/** Taille de liste qui force l'allongement dans la classe : une cible de trop. */
function tailleAllongee(classe: SchoolLevel): number {
	return 2 * phrasesTenues(classe) + 1;
}
type CasTaille = [SchoolLevel, 'la liste tient' | 'texte allongé', number];
/** Chaque classe, une fois avec une liste qui tient, une fois avec un texte allongé. */
const CAS_TAILLES: CasTaille[] = LEVEL_ORDER.flatMap((c): CasTaille[] => [
	[c, 'la liste tient', 2],
	[c, 'texte allongé', tailleAllongee(c)],
]);
/** Garde de fixture : le cas exerce bien le régime qu'il annonce. */
function verifierRegime([classe, regime, n]: CasTaille): void {
	expect(bornesTexte(classe, n).allonge, `${classe} ${n}`).toBe(regime === 'texte allongé');
}

/* ============================================================ */

/* Les tests du prompt sont rouges tant que `promptDictee` n'existe pas : ce bloc vérifie que
   les outils de lecture eux-mêmes distinguent un prompt conforme d'un prompt fautif, pour
   qu'un futur rouge (ou vert) vienne du module et pas d'une regex. */
describe('outils de lecture du prompt (auto-contrôle du fichier de test)', () => {
	const EXEMPLE = [
		'Classe : CE2. Écris 3 à 5 phrases, 35 à 50 mots, 12 mots par phrase au plus.',
		'Verbes du 3e groupe admis : faire, aller, pouvoir. Niveau 6e exclu.',
		'- vert : comme dans « un pull vert »',
		"- aujourd'hui",
		'- manger (verbe) : je, il — présent',
		'Pas plus de 2 mots-cibles par phrase.',
	].join('\n');

	it('« - ver » n’est pas la ligne de « vert », la ligne exacte l’est', () => {
		expect(lignesDuMot(EXEMPLE, 'ver')).toHaveLength(0);
		expect(lignesDuMot(EXEMPLE, 'vert')).toHaveLength(1);
		expect(lignesDuMot(EXEMPLE, "aujourd'hui")).toHaveLength(1);
		expect(lignesDuMot(EXEMPLE, 'aujourd’hui')).toHaveLength(0);
		expect(lignesDuVerbe(EXEMPLE, 'manger')).toHaveLength(1);
	});

	it('les ordinaux (« 3e », « 6e ») ne comptent pas comme des bornes', () => {
		expect([...nombres(EXEMPLE)].sort((a, b) => a - b)).toEqual([2, 3, 5, 12, 35, 50]);
		expect(contientMot(EXEMPLE, 'voir')).toBe(false); // seulement « pouvoir »
		expect(contientMot(EXEMPLE, 'CE2', true)).toBe(true);
		expect(contientMot(EXEMPLE, 'ce2', true)).toBe(false);
	});
});

describe('BORNES_DICTEE : la table du critère 12 (amendé)', () => {
	/* Vert dès l'écriture (donnée déjà posée). Rougit si une seule valeur de la table du
	   module s'écarte du critère, p. ex. `ce2.mots.max` passé de 50 à 45, ou `phrases` de
	   la 6e remplacé par une fourchette chiffrée. */
	it('chaque classe porte exactement les fourchettes de phrases, de mots et la longueur max de phrase du critère', () => {
		expect(BORNES_DICTEE).toEqual(TABLE_CRITERE_12);
	});
});

describe('bornesTexte : fourchette de la classe ou texte allongé (critères 12 et 13)', () => {
	it.each(LEVEL_ORDER)(
		'critère 12 : une petite liste (2 mots-cibles) applique telles quelles les bornes du %s',
		(classe) => {
			expect(bornesTexte(classe, 2)).toEqual(bornesQuiTiennent(classe));
		},
	);

	it('critère 13 : CE2, 10 mots-cibles tiennent encore (5 phrases × 2), 11 allongent le texte à 6 phrases', () => {
		expect(bornesTexte('ce2', 10)).toEqual(bornesQuiTiennent('ce2'));
		expect(bornesTexte('ce2', 11)).toEqual(bornesAllongees('ce2', 6));
	});

	it.each(LEVEL_ORDER.filter((c) => TABLE_CRITERE_12[c].phrases !== null))(
		'critère 13 : %s, la bascule se fait exactement à 2 mots-cibles par phrase maximale',
		(classe) => {
			const max = phrasesTenues(classe);
			expect(bornesTexte(classe, 2 * max)).toEqual(bornesQuiTiennent(classe));
			expect(bornesTexte(classe, 2 * max + 1)).toEqual(bornesAllongees(classe, max + 1));
		},
	);

	it('critère 13 : 6e, un paragraphe tient PHRASES_MAX_PARAGRAPHE phrases à 2 mots-cibles, au-delà il s’allonge', () => {
		const p = PHRASES_MAX_PARAGRAPHE;
		const tient = bornesTexte('6e', 2 * p);
		expect(tient).toEqual(bornesQuiTiennent('6e'));
		expect(tient.phrasesMin).toBeNull();
		expect(tient.phrasesMax).toBeNull();
		expect(bornesTexte('6e', 2 * p + 1)).toEqual(bornesAllongees('6e', p + 1));
	});

	it('critère 13 : exemples CE2 de l’issue, 6 mots → fourchette, 16 → au moins 8 phrases, 36 → au moins 18', () => {
		expect(bornesTexte('ce2', 6)).toEqual(bornesQuiTiennent('ce2'));
		expect(bornesTexte('ce2', 16)).toEqual(bornesAllongees('ce2', 8));
		expect(bornesTexte('ce2', 36)).toEqual(bornesAllongees('ce2', 18));
	});

	it('critère 13 : un nombre impair de mots-cibles arrondit au supérieur (CE2, 17 → 9 phrases, pas 8)', () => {
		expect(bornesTexte('ce2', 17).phrasesMin).toBe(9);
		expect(bornesTexte('cp', 3)).toEqual(bornesAllongees('cp', 2));
	});

	it('critère 12 : la longueur max d’une phrase reste celle de la classe, même quand le texte s’allonge', () => {
		for (const classe of LEVEL_ORDER) {
			expect(bornesTexte(classe, 200).motsParPhraseMax, classe).toBe(
				TABLE_CRITERE_12[classe].motsParPhraseMax,
			);
		}
	});

	it.each(LEVEL_ORDER)('un nombre de mots-cibles < 1 est traité comme 1 (%s)', (classe) => {
		const un = bornesTexte(classe, 1);
		expect(un).toEqual(bornesQuiTiennent(classe));
		expect(bornesTexte(classe, 0)).toEqual(un);
		expect(bornesTexte(classe, -4)).toEqual(un);
	});
});

describe('classeFrancais : classe du profil pour le français (critère 15)', () => {
	it('profil sans classe : null, jamais de classe de repli', () => {
		expect(classeFrancais({})).toBeNull();
		expect(classeFrancais({ niveauReference: undefined, niveauParMatiere: {} })).toBeNull();
	});

	it('profil sans classe mais ajusté dans une AUTRE matière : toujours null', () => {
		expect(classeFrancais({ niveauParMatiere: { maths: 'cm1' } })).toBeNull();
	});

	it('classe de référence seule : c’est elle', () => {
		expect(classeFrancais({ niveauReference: 'ce2' })).toBe('ce2');
		expect(classeFrancais({ niveauReference: 'cm1', niveauParMatiere: {} })).toBe('cm1');
	});

	it('l’ajustement du français prime sur la classe de référence', () => {
		expect(classeFrancais({ niveauReference: 'ce2', niveauParMatiere: { francais: 'cm1' } })).toBe(
			'cm1',
		);
		expect(classeFrancais({ niveauReference: 'cm1', niveauParMatiere: { francais: 'ce1' } })).toBe(
			'ce1',
		);
	});

	it('l’ajustement d’une autre matière ne compte pas', () => {
		expect(classeFrancais({ niveauReference: 'ce2', niveauParMatiere: { maths: 'cm2' } })).toBe(
			'ce2',
		);
		expect(
			classeFrancais({
				niveauReference: 'cm1',
				niveauParMatiere: { maths: 'ce1', francais: 'cm2' },
			}),
		).toBe('cm2');
	});

	it('ajustement du français sans classe de référence : l’ajustement (posé par l’encadrant)', () => {
		expect(classeFrancais({ niveauParMatiere: { francais: 'ce1' } })).toBe('ce1');
	});
});

describe('promptDictee : la liste des mots (critère 11)', () => {
	it('chaque mot a sa propre ligne « - <mot> », sans partager la ligne d’un autre mot', () => {
		const liste = listeDeNoms(5);
		const p = promptDictee(liste, 'ce2');
		for (const { mot } of liste.mots) {
			const siennes = lignesDuMot(p, mot);
			expect(siennes.length, mot).toBeGreaterThanOrEqual(1);
			for (const autre of liste.mots) {
				if (autre.mot === mot) continue;
				for (const l of siennes)
					expect(contientMot(l, autre.mot), `${mot} / ${autre.mot}`).toBe(false);
			}
		}
	});

	it('le mot est recopié exact, apostrophe droite comprise', () => {
		const p = promptDictee({ mots: [{ mot: "aujourd'hui" }, { mot: 'table' }] }, 'ce2');
		expect(lignesDuMot(p, "aujourd'hui").length).toBeGreaterThanOrEqual(1);
		expect(p).not.toContain('aujourd’hui');
	});

	it('un mot à « comme dans » (non homophone) porte sa phrase sur SA ligne, et nulle part ailleurs', () => {
		const commeDans = 'une feuille de papier';
		const p = promptDictee({ mots: [{ mot: 'feuille', commeDans }, { mot: 'table' }] }, 'ce2');
		const avecPhrase = lignes(p).filter((l) => l.includes(commeDans));
		expect(avecPhrase).toHaveLength(1);
		expect(lignesDuMot(p, 'feuille')).toContain(avecPhrase[0]);
	});

	it('trois homophones (vert, verre, ver) : chacun porte SA phrase sur SA ligne, sans mélange', () => {
		const mots: MotInput[] = [
			{ mot: 'vert', homophone: true, commeDans: 'un pull vert' },
			{ mot: 'verre', homophone: true, commeDans: "un verre d'eau" },
			{ mot: 'ver', homophone: true, commeDans: 'un ver de terre' },
		];
		const p = promptDictee({ mots }, 'ce2');
		for (const m of mots) {
			const commeDans = m.commeDans ?? '';
			const avecPhrase = lignes(p).filter((l) => l.includes(commeDans));
			expect(avecPhrase, m.mot).toHaveLength(1);
			expect(lignesDuMot(p, m.mot), m.mot).toContain(avecPhrase[0]);
		}
	});

	it('un mot à formes fléchies porte toutes ses formes déclarées sur SA ligne, et nulle part ailleurs', () => {
		const mots: MotInput[] = [
			{
				mot: 'grand',
				formes: { mascSing: 'grand', femSing: 'grande', mascPlur: 'grands', femPlur: 'grandes' },
			},
			{ mot: 'cheval', formes: { mascSing: 'cheval', mascPlur: 'chevaux' } },
			{ mot: 'table' },
		];
		const p = promptDictee({ mots }, 'ce2');
		const attendues: [string, string[]][] = [
			['grand', ['grande', 'grands', 'grandes']],
			['cheval', ['chevaux']],
		];
		for (const [mot, formes] of attendues) {
			const siennes = lignesDuMot(p, mot);
			expect(siennes.length, mot).toBeGreaterThanOrEqual(1);
			for (const forme of formes) {
				const porteuses = lignes(p).filter((l) => contientMot(l, forme));
				expect(porteuses.length, forme).toBeGreaterThanOrEqual(1);
				for (const l of porteuses)
					expect(siennes, `${forme} hors de la ligne de ${mot}`).toContain(l);
			}
		}
	});

	it('un verbe a sa ligne « - <infinitif> (verbe) » avec son temps et SES pronoms', () => {
		const verbes = [verbe('manger', [0, 2]), verbe('finir', [3, 4, 5])];
		const p = promptDictee({ mots: [{ mot: 'table' }], verbes }, 'ce2');
		for (const v of verbes) {
			const siennes = lignesDuVerbe(p, v.infinitif);
			expect(siennes, v.infinitif).toHaveLength(1);
			const ligne = siennes[0] ?? '';
			expect(ligne).toContain(TEMPS_LABEL.present);
			expect(ligne).toContain(libellePronoms(v.pronoms));
		}
		// Pas d'échange de pronoms entre les deux lignes.
		expect(lignesDuVerbe(p, 'manger')[0] ?? '').not.toContain(libellePronoms([3, 4, 5]));
		expect(lignesDuVerbe(p, 'finir')[0] ?? '').not.toContain(libellePronoms([0, 2]));
	});

	it("un verbe à tous les pronoms, à infinitif élidé (s'enfuir), garde sa ligne exacte", () => {
		const tous = [0, 1, 2, 3, 4, 5];
		const p = promptDictee({ mots: [{ mot: 'table' }], verbes: [verbe("s'enfuir", tous)] }, 'ce2');
		const siennes = lignesDuVerbe(p, "s'enfuir");
		expect(siennes).toHaveLength(1);
		expect(siennes[0] ?? '').toContain(libellePronoms(tous));
		expect(siennes[0] ?? '').toContain(TEMPS_LABEL.present);
	});
});

describe('promptDictee : la classe et ses bornes (critères 12 et 13)', () => {
	it.each(LEVEL_ORDER)(
		'critère 12 : %s, libellé de la classe et bornes de la table en chiffres',
		(classe) => {
			const p = promptDictee(listeDeNoms(2), classe);
			expect(contientMot(p, LEVEL_LABEL[classe], true)).toBe(true);
			const t = TABLE_CRITERE_12[classe];
			const attendus = [t.mots.min, t.mots.max, t.motsParPhraseMax, 2];
			if (t.phrases) attendus.push(t.phrases.min, t.phrases.max);
			const presents = nombres(p);
			for (const n of attendus)
				expect(presents.has(n), `${n} absent du prompt ${classe}`).toBe(true);
		},
	);

	it('critère 13 : CE2, 10 mots → fourchette 3-5 phrases / 35-50 mots ; 11 mots → au moins 6 phrases', () => {
		const tient = nombres(promptDictee(listeDeNoms(10), 'ce2'));
		for (const n of [3, 5, 35, 50, 12, 2]) expect(tient.has(n), `${n} (10 mots)`).toBe(true);
		const allonge = nombres(promptDictee(listeDeNoms(11), 'ce2'));
		for (const n of [6, 12, 2]) expect(allonge.has(n), `${n} (11 mots)`).toBe(true);
	});

	it('critère 13 : CE2, 16 mots → au moins 8 phrases ; 36 mots → au moins 18, tous les mots listés', () => {
		expect(nombres(promptDictee(listeDeNoms(16), 'ce2')).has(8)).toBe(true);
		const liste = listeDeNoms(36);
		const p = promptDictee(liste, 'ce2');
		const presents = nombres(p);
		for (const n of [18, 12, 2]) expect(presents.has(n), `${n} (36 mots)`).toBe(true);
		for (const { mot } of liste.mots)
			expect(lignesDuMot(p, mot).length, mot).toBeGreaterThanOrEqual(1);
	});

	it('critère 13 : un verbe compte pour UNE cible, quel que soit son nombre de pronoms (10 mots + 1 verbe = 11 → 6 phrases)', () => {
		// 11 cibles → ⌈11/2⌉ = 6. Compter les pronoms (16 cibles) donnerait 8 ; ignorer le
		// verbe (10 cibles) laisserait la fourchette 3-5.
		const liste: ListePrompt = {
			...listeDeNoms(10),
			verbes: [verbe('manger', [0, 1, 2, 3, 4, 5])],
		};
		expect(nombres(promptDictee(liste, 'ce2')).has(6)).toBe(true);
	});

	it('critère 13 : 6e allongée au-delà d’un paragraphe → au moins PHRASES_MAX_PARAGRAPHE + 1 phrases, 18 mots par phrase', () => {
		const p = promptDictee(listeDeNoms(2 * PHRASES_MAX_PARAGRAPHE + 1), '6e');
		const presents = nombres(p);
		for (const n of [PHRASES_MAX_PARAGRAPHE + 1, 18, 2])
			expect(presents.has(n), String(n)).toBe(true);
	});

	/* Repères du contrat : « un seul texte » toujours, « textes » au pluriel jamais. On
	   interdit en plus un texte numéroté ou un « autre texte ». */
	it.each([
		...CAS_TAILLES.map(([c, , n]): [SchoolLevel, number] => [c, n]),
		['ce2', 6],
		['ce2', 16],
		['ce2', 36],
		['cp', 30],
		['6e', 40],
	] as [SchoolLevel, number][])(
		'critère 13 [négatif] : %s, %i mots → « un seul texte » demandé, jamais plusieurs',
		(classe, n) => {
			const p = promptDictee(listeDeNoms(n), classe);
			expect(p.toLowerCase()).toContain('un seul texte');
			expect(p).not.toMatch(/(?<!\p{L})textes(?!\p{L})/iu);
			expect(p).not.toMatch(/texte\s*(n°\s*)?\d/iu);
			expect(p).not.toMatch(/(premier|deuxième|second|autre|nouveau)\s+texte/iu);
		},
	);
});

describe('promptDictee : règles d’écriture (critère 14, repères stables)', () => {
	it.each(LEVEL_ORDER)('%s : les huit verbes du 3e groupe admis sont nommés', (classe) => {
		const p = promptDictee(listeDeNoms(4), classe);
		for (const v of VERBES_3E_GROUPE_ADMIS) expect(contientMot(p, v), v).toBe(true);
	});

	it('sans verbe dans la liste, le temps dominant nommé est le présent', () => {
		expect(promptDictee(listeDeNoms(4), 'ce2')).toMatch(/présent/iu);
	});

	it('le plafond de 2 mots-cibles par phrase est rappelé en chiffres, même texte allongé', () => {
		expect(nombres(promptDictee(listeDeNoms(36), 'ce2')).has(2)).toBe(true);
		expect(nombres(promptDictee(listeDeNoms(3), 'cm2')).has(2)).toBe(true);
	});

	it.each(CAS_TAILLES)(
		'%s, %s (%i mots) : chaque règle porte son mot-clé, la demande finale contient « coche »',
		(classe, regime, n) => {
			verifierRegime([classe, regime, n]);
			expect(reperesAbsents(promptDictee(listeDeNoms(n), classe))).toEqual([]);
		},
	);

	it.each(['ce2', 'cm1'] as const)(
		'%s, liste avec verbes : les mêmes mots-clés restent présents',
		(classe) => {
			const liste: ListePrompt = {
				...listeDeNoms(3),
				verbes: [verbe('manger', [0, 2]), verbe('finir', [0, 1, 2, 3, 4, 5])],
			};
			expect(reperesAbsents(promptDictee(liste, classe))).toEqual([]);
		},
	);
});

describe('promptDictee : « une seule fois » et « un paragraphe » (critères 11 et 12)', () => {
	/* Fixture : un mot à « comme dans », un homophone à « comme dans », puis des noms simples
	   jusqu'à la taille du cas (texte allongé compris). */
	const AVEC_SENS: MotInput[] = [
		{ mot: 'feuille', commeDans: 'une feuille de papier' },
		{ mot: 'vert', homophone: true, commeDans: 'un pull vert' },
	];

	it.each(CAS_TAILLES)(
		'critère 11 : %s, %s (%i mots), chaque mot à « comme dans » dit « une seule fois » sur SA ligne',
		(classe, regime, n) => {
			verifierRegime([classe, regime, n]);
			const mots = [...AVEC_SENS, ...listeDeNoms(n - AVEC_SENS.length).mots];
			expect(mots).toHaveLength(n);
			expect(commeDansSansUneSeuleFois(promptDictee({ mots }, classe), mots)).toEqual([]);
		},
	);

	it.each([1, 2, 2 * PHRASES_MAX_PARAGRAPHE])(
		'critère 12 : 6e, %i mots (la liste tient) → « un paragraphe »',
		(n) => {
			verifierRegime(['6e', 'la liste tient', n]);
			expect(promptDictee(listeDeNoms(n), '6e').toLowerCase()).toContain('un paragraphe');
		},
	);
});

describe('promptDictee : rien d’autre que les mots, leurs indices et la classe (critère 16)', () => {
	it('[négatif] aucun champ hors mot / indices ne fuit, même passé par l’appelant', () => {
		// Un appelant qui transmet des objets plus riches (mot de banque avec `id`, liste
		// nommée, profil accroché) : TypeScript l'accepte, le prompt ne doit rien en tirer.
		type MotRiche = MotInput & { id: string; prenom: string; uuidProfil: string };
		const uuid = '3b9d2c1e-5f6a-4b7c-8d9e-0f1a2b3c4d5e';
		const mots: MotRiche[] = [
			{ mot: 'table', id: 'mot-7f3a9c41', prenom: 'Zoélie', uuidProfil: uuid },
			{
				mot: 'feuille',
				commeDans: 'une feuille de papier',
				id: 'mot-b2e8d0aa',
				prenom: 'Zoélie',
				uuidProfil: uuid,
			},
		];
		const liste: ListePrompt & { nom: string; profil: { uuid: string; name: string } } = {
			mots,
			nom: 'Dictée spéciale de Zoélie',
			profil: { uuid, name: 'Zoélie' },
		};
		const p = promptDictee(liste, 'ce2');
		for (const fuite of ['Zoélie', 'mot-7f3a9c41', 'mot-b2e8d0aa', '3b9d2c1e', 'spéciale']) {
			expect(p, fuite).not.toContain(fuite);
		}
	});

	it('[négatif] un mot qui ressemble à un prénom (pierre) est traité comme les autres, pas dédoublé', () => {
		const p = promptDictee({ mots: [{ mot: 'pierre' }, { mot: 'table' }] }, 'ce2');
		const occurrences = (mot: string) => lignes(p).filter((l) => contientMot(l, mot)).length;
		expect(lignesDuMot(p, 'pierre').length).toBeGreaterThanOrEqual(1);
		expect(occurrences('pierre')).toBe(occurrences('table'));
		expect(p).not.toMatch(/(?<!\p{L})Pierre(?!\p{L})/u);
	});
});

describe('promptDictee : aucune URL, aucun fournisseur ni assistant nommé (critère 17)', () => {
	const INTERDITS: RegExp[] = [
		/https?:/iu,
		/www\./iu,
		/chatgpt/iu,
		/openai/iu,
		/claude/iu,
		/anthropic/iu,
		/gemini/iu,
		/google/iu,
		/mistral/iu,
		/copilot/iu,
		/(?<!\p{L})le\s+chat(?!\p{L})/iu, // fixtures sans le mot « chat »
	];
	const FORMES_DE_LISTE: [string, ListePrompt][] = [
		['noms simples', listeDeNoms(4)],
		['longue liste', listeDeNoms(36)],
		[
			'indices, formes et verbes',
			{
				mots: [
					{ mot: 'vert', homophone: true, commeDans: 'un pull vert' },
					{ mot: 'grand', formes: { femSing: 'grande', mascPlur: 'grands' } },
					{ mot: "aujourd'hui" },
				],
				verbes: [verbe('manger', [0, 2]), verbe('finir', [0, 1, 2, 3, 4, 5])],
			},
		],
	];
	for (const [nom, liste] of FORMES_DE_LISTE) {
		it.each(LEVEL_ORDER)(`[négatif] ${nom}, %s`, (classe) => {
			const p = promptDictee(liste, classe);
			for (const re of INTERDITS) expect(p, String(re)).not.toMatch(re);
		});
	}
});

/* ============================================================
   Correctifs de relecture (#719) — introduction, 3e groupe, séparateur de
   contrôle, exemples de mots de liaison. Écrits AVANT le correctif : rouges
   tant qu'il n'est pas livré, sauf les [négatif], verts dès maintenant.
   ============================================================ */

/** LA phrase d'introduction de la liste : la ligne qui commence par « Mots à placer ».
    Exigée unique : un critère négatif lu sur une ligne absente passerait sans rien garder. */
function introduction(prompt: string): string {
	const l = lignes(prompt).filter((x) => x.trimStart().startsWith('Mots à placer'));
	expect(l, 'une et une seule ligne « Mots à placer »').toHaveLength(1);
	return l[0];
}
/** Dernier paragraphe non vide du prompt : la demande finale faite à l'assistant. */
function demandeFinale(prompt: string): string {
	const paragraphes = prompt
		.split(/\r?\n[^\S\r\n]*\r?\n/)
		.map((p) => p.trim())
		.filter((p) => p !== '');
	return paragraphes[paragraphes.length - 1] ?? '';
}

const SANS_INDICE: ListePrompt = {
	mots: [{ mot: 'table' }, { mot: 'jardin', homophone: false }],
	verbes: [verbe('manger', [0, 3])],
};
const AVEC_COMME_DANS: ListePrompt = {
	mots: [{ mot: 'table' }, { mot: 'vert', commeDans: 'un pull vert' }],
};
const AVEC_HOMOPHONE_SEUL: ListePrompt = {
	mots: [{ mot: 'table' }, { mot: 'mer', homophone: true }],
};

describe('promptDictee : correctifs de relecture (#719)', () => {
	describe('phrase d’introduction : l’exception « une seule fois »', () => {
		it('un mot à « comme dans » : l’introduction annonce l’exception « une seule fois »', () => {
			const intro = introduction(promptDictee(AVEC_COMME_DANS, 'ce2'));
			expect(intro.toLowerCase()).toContain('une seule fois');
		});

		it('un mot homophone (sans « comme dans ») : l’introduction annonce l’exception « une seule fois »', () => {
			const intro = introduction(promptDictee(AVEC_HOMOPHONE_SEUL, 'cm1'));
			expect(intro.toLowerCase()).toContain('une seule fois');
		});

		it('[négatif] aucun mot à indice (homophone: false, verbe compris) : pas de « une seule fois » dans l’introduction', () => {
			const intro = introduction(promptDictee(SANS_INDICE, 'ce2'));
			expect(intro.toLowerCase()).not.toContain('une seule fois');
		});

		it('[négatif] un « comme dans » fait de blancs ne compte pas comme indice', () => {
			const liste: ListePrompt = { mots: [{ mot: 'table' }, { mot: 'jardin', commeDans: '   ' }] };
			const intro = introduction(promptDictee(liste, 'ce2'));
			expect(intro.toLowerCase()).not.toContain('une seule fois');
		});
	});

	it('règle du 3e groupe : l’exception vaut pour les verbes « de la liste », et les huit verbes admis restent nommés', () => {
		const p = promptDictee({ mots: [{ mot: 'table' }], verbes: [verbe('partir', [0])] }, 'ce2');
		const regle = lignes(p).filter((l) => l.includes('3e groupe'));
		expect(regle.length, 'ligne « 3e groupe » introuvable').toBeGreaterThan(0);
		for (const l of regle) {
			expect(l.toLowerCase()).toContain('de la liste');
			for (const v of VERBES_3E_GROUPE_ADMIS) expect(contientMot(l, v), v).toBe(true);
		}
	});

	describe('séparateur de contrôle', () => {
		it.each(['ce2', 'cm1'] as const)(
			'la demande finale nomme l’en-tête « Contrôle : » et garde « coche » (%s)',
			(classe) => {
				const fin = demandeFinale(promptDictee(AVEC_COMME_DANS, classe));
				expect(fin).toMatch(/Contrôle\s*:/u);
				expect(fin.toLowerCase()).toContain('coche');
			},
		);

		it('« Contrôle : » n’apparaît qu’une fois dans tout le prompt (casse ignorée)', () => {
			const p = promptDictee({ ...AVEC_COMME_DANS, verbes: [verbe('finir', [0, 3])] }, 'ce2');
			expect(p.match(/contrôle\s*:/giu) ?? []).toHaveLength(1);
		});
	});

	it('mots de liaison : la règle donne « alors » et « puis » en exemple', () => {
		const p = promptDictee(SANS_INDICE, 'ce2');
		const regle = lignes(p).filter((l) => /mots? de liaison/iu.test(l));
		expect(regle, 'une et une seule ligne « mot de liaison »').toHaveLength(1);
		expect(contientMot(regle[0], 'alors'), 'alors').toBe(true);
		expect(contientMot(regle[0], 'puis'), 'puis').toBe(true);
	});
});
