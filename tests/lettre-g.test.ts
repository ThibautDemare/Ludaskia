/* ============================================================
   Leçon « la lettre g et ses sons » (#799) — tests écrits AVANT le code.
   Chaque test traduit un critère d'acceptation de l'issue (numéro dans le nom).
   Les attendus viennent des critères et de la langue, jamais de l'implémentation.
   Tirages sous graine (`withSeed`) : un échec se rejoue à l'identique.
   ============================================================ */
import { describe, test, expect } from 'vitest';
import {
	LETTRE_G_BANK,
	motCompletG,
	type MotLettreG,
	type ReponseLettreG,
} from '../src/data/francais/lettre-g';
import {
	getAllLessons,
	getLessonById,
	ORTHO_CATEGORY_ID,
	type LessonDef,
	type SchoolLevel,
} from '../src/core/catalog';
import { availableLevels } from '../src/core/levels';
import { withSeed } from '../src/core/utils';
import type { Exercise } from '../src/core/exercise';

type Qcm = Extract<Exercise, { type: 'qcm' }>;

const ID = 'fr-lettre-g';
const NIVEAUX: SchoolLevel[] = ['ce2', 'cm1'];
const TIRAGES = 1000;
const BANQUE: MotLettreG[] = LETTRE_G_BANK;

function lecon(): LessonDef {
	const l = getLessonById(ID);
	if (!l) throw new Error(`leçon ${ID} absente du catalogue`);
	return l;
}

function banque(niveau: SchoolLevel): MotLettreG[] {
	return BANQUE.filter((it) => it.levels.includes(niveau));
}

/* Lettre qui suit le trou, accents retirés (critère 3). `undefined` = fin du mot. */
function lettreApres(mot: string): string | undefined {
	const suite = mot
		.slice(mot.indexOf('@') + 1)
		.normalize('NFD')
		.replace(/\p{M}/gu, '')
		.toLowerCase();
	return suite[0];
}

const sansAccents = (s: string): string => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

function tirages(niveau: SchoolLevel, graine: number, n = TIRAGES): Qcm[] {
	const type = lecon().exerciseType;
	return withSeed(graine, () =>
		Array.from({ length: n }, () => {
			const ex = type.generate({ level: niveau });
			if (ex.type !== 'qcm') throw new Error(`format inattendu : ${ex.type}`);
			return ex;
		}),
	);
}

/* L'item d'un exercice, retrouvé par sa question dans une banque : il doit y être, et
   une seule fois (deux items de même question = une question à deux réponses). */
function itemDe(ex: Qcm, dans: MotLettreG[]): MotLettreG {
	const trouves = dans.filter((it) => it.mot === ex.question);
	expect(trouves, `question « ${ex.question} »`).toHaveLength(1);
	return trouves[0];
}

/* `ecoute` n'est pas encore déclaré sur le format QCM : l'opérateur `in` le lit sans
   transtypage, et reste valable une fois le champ ajouté au type. */
function ecouteDe(ex: Qcm): unknown {
	return 'ecoute' in ex ? ex.ecoute : undefined;
}

/* Le mot apparaît-il comme MOT (et non comme morceau d'un autre : « gare » dans
   « regarde ») ? Insensible à la casse. */
function contientLeMot(texte: string, mot: string): boolean {
	const echappe = mot.normalize('NFC').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
	return new RegExp(`(?<!\\p{L})${echappe}(?!\\p{L})`, 'iu').test(texte.normalize('NFC'));
}

describe('lettre g et ses sons (#799) — catalogue', () => {
	test('critère 1 : leçon française d’orthographe, au CE2 et au CM1 et dans aucune autre classe', () => {
		const l = lecon();
		expect(l.subject).toBe('francais');
		expect(l.category).toBe(ORTHO_CATEGORY_ID);
		expect([...l.levels].sort()).toEqual(['ce2', 'cm1']);
	});

	test('critère 1 : aucune classe CE1 n’apparaît au catalogue', () => {
		const lecons = getAllLessons();
		expect(lecons.length).toBeGreaterThan(0);
		expect(availableLevels(lecons)).not.toContain('ce1');
	});
});

describe('lettre g et ses sons (#799) — banque', () => {
	test('critère 2 : chaque item a exactement un « @ » et une réponse parmi g, gu, ge', () => {
		expect(BANQUE.length).toBeGreaterThan(0);
		const reponses: ReponseLettreG[] = ['g', 'gu', 'ge'];
		for (const it of BANQUE) {
			expect(it.mot.split('@').length - 1, it.mot).toBe(1);
			expect(reponses, it.mot).toContain(it.reponse);
		}
	});

	test('contrat : motCompletG remplace le « @ » par la réponse', () => {
		for (const it of BANQUE) {
			const complet = motCompletG(it);
			expect(complet, it.mot).toBe(it.mot.replace('@', it.reponse));
			expect(complet).not.toContain('@');
		}
	});

	test('critère 2 : les mots complets sont tous distincts', () => {
		const complets = BANQUE.map((it) => motCompletG(it));
		expect(complets.length).toBeGreaterThan(0);
		expect(new Set(complets).size).toBe(complets.length);
	});

	test('critère 2 (corollaire) : aucune question à trou n’est partagée par deux items (sinon deux bonnes réponses)', () => {
		// Piège : « man@a » serait à la fois « manga » (g) et « mangea » (ge).
		const questions = BANQUE.map((it) => it.mot);
		expect(new Set(questions).size).toBe(questions.length);
	});

	test('critère 3 : la lettre qui suit le trou est toujours a, e, i ou o (accents retirés)', () => {
		expect(BANQUE.length).toBeGreaterThan(0);
		for (const it of BANQUE) {
			expect(['a', 'e', 'i', 'o'], `${it.mot} (fin de mot, u, y ou consonne exclus)`).toContain(
				lettreApres(it.mot),
			);
		}
	});

	test('critère 3 : dans chaque classe, chaque lettre suivante admet au moins deux réponses', () => {
		for (const niveau of NIVEAUX) {
			const parLettre = new Map<string, Set<string>>();
			for (const it of banque(niveau)) {
				const lettre = lettreApres(it.mot) ?? 'fin';
				const set = parLettre.get(lettre) ?? new Set<string>();
				set.add(it.reponse);
				parLettre.set(lettre, set);
			}
			expect(parLettre.size, niveau).toBeGreaterThan(0);
			for (const [lettre, reponses] of parLettre) {
				expect(
					reponses.size,
					`${niveau}, devant ${lettre} : ${[...reponses].join(', ')}`,
				).toBeGreaterThanOrEqual(2);
			}
		}
	});

	test('critère 3 : au CE2, devant e et i on trouve gu et g ; devant a et o, g et ge', () => {
		const reponsesDevant = (lettre: string): string[] =>
			banque('ce2')
				.filter((it) => lettreApres(it.mot) === lettre)
				.map((it) => it.reponse);
		for (const lettre of ['e', 'i']) {
			expect(reponsesDevant(lettre), `devant ${lettre}`).toContain('gu');
			expect(reponsesDevant(lettre), `devant ${lettre}`).toContain('g');
		}
		for (const lettre of ['a', 'o']) {
			expect(reponsesDevant(lettre), `devant ${lettre}`).toContain('g');
			expect(reponsesDevant(lettre), `devant ${lettre}`).toContain('ge');
		}
	});

	test('critère 5 : la banque CE2 ne contient aucune forme conjuguée', () => {
		const ce2 = banque('ce2');
		expect(ce2.length).toBeGreaterThan(0);
		for (const it of ce2) expect(it.verbe, it.mot).toBeUndefined();
	});

	test('critère 5 : au CM1, au moins une forme verbale en « gu » devant a ou o (conjuguons, navigua)', () => {
		const trouvees = banque('cm1').filter(
			(it) =>
				it.verbe !== undefined &&
				it.reponse === 'gu' &&
				['a', 'o'].includes(lettreApres(it.mot) ?? ''),
		);
		expect(trouvees.length).toBeGreaterThanOrEqual(1);
	});

	test('critère 6 : au moins 50 items sans verbe, taggés à la fois ce2 et cm1', () => {
		const communs = BANQUE.filter(
			(it) => it.verbe === undefined && it.levels.includes('ce2') && it.levels.includes('cm1'),
		);
		expect(communs.length).toBeGreaterThanOrEqual(50);
	});

	test('critère 6 : au moins 20 formes verbales, toutes taggées exactement cm1', () => {
		const verbales = BANQUE.filter((it) => it.verbe !== undefined);
		expect(verbales.length).toBeGreaterThanOrEqual(20);
		for (const it of verbales) expect(it.levels, it.mot).toEqual(['cm1']);
	});

	test('critère 6 : le verbe d’une forme verbale est son infinitif (et non la forme elle-même)', () => {
		const verbales = BANQUE.filter((it) => it.verbe !== undefined);
		expect(verbales.length).toBeGreaterThan(0);
		for (const it of verbales) {
			const verbe = it.verbe ?? '';
			// Un infinitif se termine en -r ou -re (manger, agir, …).
			expect(verbe, it.mot).toMatch(/^\p{Ll}+re?$/u);
			// Une forme CONJUGUÉE : l'infinitif seul n'est pas une forme conjuguée.
			expect(motCompletG(it), it.mot).not.toBe(verbe);
			// Même radical avant le trou (accents retirés : « protège » ↔ « protéger »).
			const radical =
				it.mot
					.slice(0, it.mot.indexOf('@'))
					.split(/[\s'’-]/)
					.pop() ?? '';
			expect(sansAccents(verbe).startsWith(sansAccents(radical)), `${it.mot} ↔ ${verbe}`).toBe(
				true,
			);
		}
	});

	test('critère 12 : aucun mot complet avec tréma (ë, ï, ü)', () => {
		expect(BANQUE.length).toBeGreaterThan(0);
		for (const it of BANQUE) {
			const complet = motCompletG(it).normalize('NFC').toLowerCase();
			expect(/[ëïü]/u.test(complet), complet).toBe(false);
		}
	});

	test('critère 12 : aucun cas où « gu » se prononce [gɥ] (aiguille, aiguiser, linguiste, ambigu, arguer)', () => {
		const interdits = ['aiguill', 'aiguis', 'linguis', 'ambigu', 'arguer'];
		expect(BANQUE.length).toBeGreaterThan(0);
		for (const it of BANQUE) {
			const textes = [motCompletG(it), it.verbe ?? ''].map((s) => s.normalize('NFC').toLowerCase());
			for (const texte of textes) {
				for (const interdit of interdits)
					expect(texte, `${it.mot} contient ${interdit}`).not.toContain(interdit);
			}
		}
	});
});

describe('lettre g et ses sons (#799) — tirages', () => {
	test('critère 2 : chaque exercice propose exactement g, gu, ge, et sa réponse est celle de l’item', () => {
		for (const niveau of NIVEAUX) {
			for (const ex of tirages(niveau, 7991)) {
				const item = itemDe(ex, banque(niveau));
				expect([...ex.choices].sort(), ex.question).toEqual(['g', 'ge', 'gu']);
				expect(ex.choices).toContain(ex.answer);
				expect(ex.answer, ex.question).toBe(item.reponse);
			}
		}
	});

	test('critère 4 : dans chaque classe, entre 40 % et 60 % de son dur sur 1 000 tirages', () => {
		for (const niveau of NIVEAUX) {
			const exs = tirages(niveau, 7992);
			const durs = exs.filter((ex) => itemDe(ex, banque(niveau)).son === 'dur').length;
			const part = durs / exs.length;
			expect(part, `${niveau} : ${durs}/${exs.length}`).toBeGreaterThanOrEqual(0.4);
			expect(part, `${niveau} : ${durs}/${exs.length}`).toBeLessThanOrEqual(0.6);
		}
	});

	test('critère 5 : 1 000 tirages CE2 ne produisent aucune forme conjuguée ni aucun item hors CE2', () => {
		// Recherche dans la banque ENTIÈRE : un item CM1 qui fuirait au CE2 doit se voir.
		for (const ex of tirages('ce2', 7993)) {
			const item = itemDe(ex, BANQUE);
			expect(item.verbe, ex.question).toBeUndefined();
			expect(item.levels, ex.question).toContain('ce2');
		}
	});

	test('critère 5 : des formes verbales sortent dans les tirages CM1', () => {
		const verbales = tirages('cm1', 7994).filter(
			(ex) => itemDe(ex, banque('cm1')).verbe !== undefined,
		);
		expect(verbales.length).toBeGreaterThan(0);
	});

	test('critère 7 : chaque exercice porte une explication non vide, qui n’est pas la seule réponse', () => {
		for (const niveau of NIVEAUX) {
			for (const ex of tirages(niveau, 7995)) {
				const explication = ex.explication ?? '';
				expect(explication.trim().length, ex.question).toBeGreaterThan(0);
				// « gu », « « gu » » ou « gu. » ne sont pas une explication.
				const lettres = explication
					.normalize('NFD')
					.replace(/[^\p{L}]/gu, '')
					.toLowerCase();
				expect(lettres, ex.question).not.toBe(ex.answer);
			}
		}
	});

	test('critère 7 : pour une forme verbale, l’explication cite l’infinitif', () => {
		let verifiees = 0;
		for (const ex of tirages('cm1', 7996)) {
			const item = itemDe(ex, banque('cm1'));
			if (item.verbe === undefined) continue;
			verifiees++;
			const explication = (ex.explication ?? '').normalize('NFC').toLowerCase();
			expect(explication, `${ex.question} (${item.verbe})`).toContain(
				item.verbe.normalize('NFC').toLowerCase(),
			);
		}
		expect(verifiees).toBeGreaterThan(0);
	});

	// Contrat corrigé le 18/12 : `parle` est lu AUTOMATIQUEMENT (TTS de la consigne) ; le
	// mot complet passe donc par `ecoute`, lu seulement à la demande de l'enfant.
	test('critère 8 : `ecoute` porte le mot complet', () => {
		for (const niveau of NIVEAUX) {
			for (const ex of tirages(niveau, 7997)) {
				const item = itemDe(ex, banque(niveau));
				expect(ecouteDe(ex), ex.question).toBe(motCompletG(item));
			}
		}
	});

	test('critère 8 : `parle` est non vide, sans « @ », et ne prononce jamais le mot complet', () => {
		for (const niveau of NIVEAUX) {
			for (const ex of tirages(niveau, 7998)) {
				const item = itemDe(ex, banque(niveau));
				const parle = ex.parle ?? '';
				expect(parle.trim().length, ex.question).toBeGreaterThan(0);
				expect(parle, ex.question).not.toContain('@');
				expect(contientLeMot(parle, motCompletG(item)), `${ex.question} : « ${parle} »`).toBe(
					false,
				);
			}
		}
	});
});
