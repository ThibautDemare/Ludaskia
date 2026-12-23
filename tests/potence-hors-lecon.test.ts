/* ============================================================
   #816 — La potence de la division posée HORS de sa leçon : révision, bilan joué à
   l'écran, bilan envoyé par lien. Versant logique (critères 3, 4, 6, 7, 8, 9, 14, 15, 16).

   Écrit AVANT l'implémentation, depuis l'issue et le contrat d'interface. Rouge tant que
   `potenceVide`, `attendueDivision`, `saisieDivisionLisible`, `entreesJournal` et
   `statutPotence` n'existent pas, et tant que le bilan ne demande que le quotient.

   Potences posées à la main (« q p r b », `_` = case vide, pas de `b` à la dernière étape) :
     157 ÷ 3  : 15 → 5, 15, 0, j'abaisse 7 ; 7 → 2, 6, 1.          Quotient 52, reste 1.
     618 ÷ 3  : 6 → 2, 6, 0, j'abaisse 1 ; 1 → 0, 0, 1, j'abaisse 8 ;
                18 → 6, 18, 0.                                     Quotient 206, reste 0.
     2405 ÷ 2 : 2 → 1, 2, 0, 4 ; 4 → 2, 4, 0, 0 ; 0 → 0, 0, 0, 5 ;
                5 → 2, 4, 1.                                       Quotient 1202, reste 1.

   Hors de portée ici : l'affichage (critères 1, 2, 5, 10, 11, et l'indépendance de deux
   potences à l'écran), qui revient aux specs Playwright.
   ============================================================ */
import { beforeEach, describe, expect, it } from 'vitest';
import {
	PASSE,
	attendueQuestion,
	corrigerQuestion,
	enonceQuestion,
	entreesJournal,
	type Correction,
	type ErreurCorrigee,
	type ReponseQuestion,
} from '../src/core/bilan-parcours';
import {
	estEligibleSprintHorsNiveau,
	getAllLessons,
	getLessonById,
	isPosedLesson,
	sprintJouable,
	type LessonDef,
} from '../src/core/catalog';
import {
	attendueDivision,
	potenceVide,
	saisieDivisionLisible,
	type EtapeSaisie,
	type SaisieDivision,
} from '../src/core/division-posee';
import type { Exercise } from '../src/core/exercise';
import type { Envoi } from '../src/core/partage/envoi';
import { preparerPassage, statutPotence } from '../src/core/partage/passage';
import { initProfiles } from '../src/core/profiles';
import { questionDeRevision, type QuestionRevision } from '../src/core/revision-question';

beforeEach(() => {
	localStorage.clear();
	initProfiles();
});

/* ---------- Outils ---------- */

const ID_DIVISION = 'calc-division-posee';
/** Mention des autres opérations posées : résultat juste, ligne fausse (critère 6). */
const MENTION = '(une ligne du calcul est fausse)';

/** Espaces insécables ramenées à une espace : on garde le texte, pas la typographie. */
const norm = (s: string): string => s.replace(/[\u00a0\u202f]/g, ' ');

function lecon(id: string): LessonDef {
	const l = getLessonById(id);
	if (!l) throw new Error(`leçon ${id} absente du catalogue`);
	return l;
}

/** La question que le bilan pose pour CET exercice : la vraie leçon, au tirage figé. */
function questionPour(id: string, ex: Exercise): QuestionRevision {
	const l = lecon(id);
	const q = questionDeRevision(
		{ ...l, exerciseType: { ...l.exerciseType, generate: () => ex } },
		'cm1',
	);
	if (!q) throw new Error(`${id} : aucune question de bilan`);
	return q;
}

const division = (dividende: number, diviseur: number): QuestionRevision =>
	questionPour(ID_DIVISION, { type: 'divisionPosee', dividende, diviseur });

function etape(s: string): EtapeSaisie {
	const [q = '', p = '', r = '', b] = s.split(' ').map((c) => (c === '_' ? '' : c));
	return b === undefined ? { q, p, r } : { q, p, r, b };
}

const potence = (k: number | null, ...lignes: string[]): SaisieDivision => ({
	k,
	etapes: lignes.map(etape),
});

const reponse = (saisie: SaisieDivision): ReponseQuestion => ({ kind: 'division', saisie });

const corrige = (D: number, v: number, saisie: SaisieDivision): Correction =>
	corrigerQuestion(division(D, v), reponse(saisie));

const propre = (es: readonly ErreurCorrigee[]): ErreurCorrigee[] =>
	es.map((e) => ({
		...e,
		enonce: norm(e.enonce),
		donnee: norm(e.donnee),
		attendue: norm(e.attendue),
	}));

const recap = (c: Correction): ErreurCorrigee[] => propre(c.erreurs);
const journal = (c: Correction): ErreurCorrigee[] => propre(entreesJournal(c));

/** Potence juste, posée chiffre par chiffre dans le test (aucune fonction de `src/`).
    `courte` : la ligne « 0 × d = 0 » n'est pas écrite. */
function poser(
	D: number,
	v: number,
	courte: boolean,
): { saisie: SaisieDivision; quotient: number; reste: number } {
	const chiffres = [...String(D)].map(Number);
	let k = 1;
	let partiel = chiffres[0];
	while (partiel < v && k < chiffres.length) partiel = partiel * 10 + chiffres[k++];
	const etapes: EtapeSaisie[] = [];
	for (let i = k; i <= chiffres.length; i++) {
		const r = partiel % v;
		const q = (partiel - r) / v;
		const sansLigne = courte && q === 0;
		etapes.push({
			q: String(q),
			p: sansLigne ? '' : String(q * v),
			r: sansLigne ? '' : String(r),
			...(i < chiffres.length ? { b: String(chiffres[i]) } : {}),
		});
		if (i < chiffres.length) partiel = r * 10 + chiffres[i];
	}
	const reste = D % v;
	return { saisie: { k, etapes }, quotient: (D - reste) / v, reste };
}

/** Divisions de 2 à 4 chiffres, tous diviseurs. Les pas 7 et 61 font passer tous les chiffres
    des unités, et de nombreux zéros au quotient. */
const ECHANTILLON: [number, number][] = [];
for (let D = 20; D < 10000; D += D < 1000 ? 7 : 61)
	for (let v = 2; v <= 9; v++) ECHANTILLON.push([D, v]);

/* Les potences de 157 ÷ 3 qui servent plusieurs fois. */
const JUSTE_157 = potence(2, '5 15 0 7', '2 6 1');
const RESTE_FAUX = potence(2, '5 15 0 7', '2 6 2');
const PRODUIT_FAUX = potence(2, '5 14 0 7', '2 6 1');
const INACHEVEE = potence(2, '5 15 0 7', '_ _ _');
// 5 × 3 = 14 (faux), 15 − 14 = 1 ; sur 17 : 4 (trop petit), 12, 5.
const DEUX_ERREURS = potence(2, '5 14 1 7', '4 12 5');

/* Les potences sur lesquelles l'enfant n'a rien écrit (critère 8). */
const VIDES: [string, SaisieDivision][] = [
	['rien choisi', potence(null)],
	['premier nombre choisi, aucune case remplie', potence(2, '_ _ _ _', '_ _ _')],
	['premier nombre choisi, aucune étape', potence(2)],
	[
		'cases faites de blancs',
		{
			k: 2,
			etapes: [
				{ q: ' ', p: '  ', r: '\t', b: ' ' },
				{ q: '', p: ' ', r: '' },
			],
		},
	],
];

/* ============================================================
   1. LES TROIS FONCTIONS DE LA POTENCE
   ============================================================ */
describe('potenceVide — l’enfant a-t-il écrit quelque chose ?', () => {
	it.each(VIDES)('vide : %s', (_, saisie) => {
		expect(potenceVide(saisie)).toBe(true);
	});

	it.each([
		['chiffre du quotient', '5 _ _ _', '_ _ _'],
		['nombre à soustraire', '_ 15 _ _', '_ _ _'],
		['reste', '_ _ 0 _', '_ _ _'],
		['chiffre abaissé', '_ _ _ 7', '_ _ _'],
		['case de la dernière étape', '_ _ _ _', '_ _ 1'],
	])('une seule case suffit à ne plus être vide : %s', (_, e0, e1) => {
		expect(potenceVide(potence(2, e0, e1))).toBe(false);
	});

	it('un 0 écrit est une réponse', () => {
		expect(potenceVide(potence(1, '0 _ _ _', '_ _ _ _', '_ _ _'))).toBe(false);
	});
});

describe('attendueDivision — quotient ET reste', () => {
	it.each([
		[157, 3, 'quotient 52, reste 1'],
		[618, 3, 'quotient 206, reste 0'],
		[12, 4, 'quotient 3, reste 0'],
		[2405, 2, 'quotient 1202, reste 1'],
	])('%i ÷ %i', (D, v, attendu) => {
		expect(norm(attendueDivision(D, v))).toBe(attendu);
	});
});

describe('saisieDivisionLisible — ce que l’enfant a écrit', () => {
	it('potence remplie : son quotient et son dernier reste, même faux', () => {
		expect(norm(saisieDivisionLisible(JUSTE_157))).toBe('quotient 52, reste 1');
		expect(norm(saisieDivisionLisible(RESTE_FAUX))).toBe('quotient 52, reste 2');
	});

	it('une case vide se lit « … », à sa place', () => {
		expect(norm(saisieDivisionLisible(INACHEVEE))).toBe('quotient 5…, reste …');
		expect(norm(saisieDivisionLisible(potence(1, '2 6 0 1', '_ _ _ 8', '6 18 0')))).toBe(
			'quotient 2…6, reste 0',
		);
	});

	it('le zéro au quotient reste écrit', () => {
		expect(norm(saisieDivisionLisible(potence(1, '2 6 0 1', '0 _ _ 8', '6 18 0')))).toBe(
			'quotient 206, reste 0',
		);
	});

	it.each(VIDES)('potence vide : chaîne vide (%s)', (_, saisie) => {
		expect(saisieDivisionLisible(saisie)).toBe('');
	});
});

/* ============================================================
   2. LE BILAN JOUÉ À L'ÉCRAN
   ============================================================ */
describe('critère 6 — la question d’un bilan nomme l’opération, le quotient et le reste', () => {
	it('énoncé : l’opération seule, sans « quel est le quotient ? »', () => {
		expect(norm(enonceQuestion(division(157, 3)))).toBe('157 ÷ 3');
		expect(norm(enonceQuestion(division(2405, 2)))).toBe('2405 ÷ 2');
	});

	it('bonne réponse : quotient et reste', () => {
		expect(norm(attendueQuestion(division(157, 3)))).toBe('quotient 52, reste 1');
		expect(norm(attendueQuestion(division(618, 3)))).toBe('quotient 206, reste 0');
	});
});

describe('critère 4 — réussie si toute la potence est juste', () => {
	it.each([
		['sans zéro', 157, 3, JUSTE_157],
		['zéro au quotient, ligne écrite', 618, 3, potence(1, '2 6 0 1', '0 0 1 8', '6 18 0')],
		['zéro au quotient, forme courte', 618, 3, potence(1, '2 6 0 1', '0 _ _ 8', '6 18 0')],
		['zéro final, forme courte', 60, 3, potence(1, '2 6 0 0', '0 _ _')],
		['4 chiffres', 2405, 2, potence(1, '1 2 0 4', '2 4 0 0', '0 0 0 5', '2 4 1')],
		['4 chiffres, forme courte', 2405, 2, potence(1, '1 2 0 4', '2 4 0 0', '0 _ _ 5', '2 4 1')],
	])('juste : %s', (_, D, v, saisie) => {
		const c = corrige(D, v, saisie);
		expect(c.reussi).toBe(true);
		expect(c.erreurs).toEqual([]);
		expect(entreesJournal(c)).toEqual([]);
	});

	it('toute potence juste est réussie, ligne du zéro écrite ou non (échantillon)', () => {
		const rates: string[] = [];
		let formesCourtes = 0;
		for (const [D, v] of ECHANTILLON) {
			const longue = poser(D, v, false).saisie;
			const courte = poser(D, v, true).saisie;
			if (courte.etapes.some((e) => e.p === '')) formesCourtes++;
			if (!corrige(D, v, longue).reussi) rates.push(`${D} ÷ ${v} (longue)`);
			if (!corrige(D, v, courte).reussi) rates.push(`${D} ÷ ${v} (courte)`);
		}
		expect(formesCourtes, 'l’échantillon doit contenir des zéros au quotient').toBeGreaterThan(50);
		expect(rates).toEqual([]);
	});

	it('quotient juste et dernier reste faux : jamais réussi (échantillon)', () => {
		const defauts: string[] = [];
		for (const [D, v] of ECHANTILLON) {
			const { saisie, quotient, reste } = poser(D, v, false);
			const etapes = saisie.etapes.map((e, i) =>
				i === saisie.etapes.length - 1 ? { ...e, r: String(reste + 1) } : e,
			);
			const c = corrige(D, v, { ...saisie, etapes });
			const [e] = recap(c);
			if (
				c.reussi ||
				c.erreurs.length !== 1 ||
				e.donnee !== `quotient ${quotient}, reste ${reste + 1}` ||
				e.attendue !== `quotient ${quotient}, reste ${reste}`
			)
				defauts.push(`${D} ÷ ${v}`);
		}
		expect(defauts).toEqual([]);
	});
});

describe('critères 6 et 7 — une ligne au récapitulatif, une entrée de journal par étape', () => {
	it('quotient juste, reste faux', () => {
		const c = corrige(157, 3, RESTE_FAUX);
		expect(c.reussi).toBe(false);
		expect(recap(c)).toEqual([
			{ enonce: '157 ÷ 3', donnee: 'quotient 52, reste 2', attendue: 'quotient 52, reste 1' },
		]);
		expect(journal(c)).toEqual([
			{ enonce: '157 ÷ 3 : soustraction 7 − 6', donnee: '2', attendue: '1' },
		]);
	});

	it('bon résultat mais produit faux : le récapitulatif le précise', () => {
		const c = corrige(157, 3, PRODUIT_FAUX);
		expect(c.reussi).toBe(false);
		expect(recap(c)).toEqual([
			{
				enonce: '157 ÷ 3',
				donnee: `quotient 52, reste 1 ${MENTION}`,
				attendue: 'quotient 52, reste 1',
			},
		]);
		expect(journal(c)).toEqual([
			{ enonce: '157 ÷ 3 : calcul 5 × 3', donnee: '14', attendue: '15' },
		]);
	});

	it('bon résultat mais chiffre abaissé manquant : le récapitulatif le précise', () => {
		const c = corrige(157, 3, potence(2, '5 15 0 _', '2 6 1'));
		expect(c.reussi).toBe(false);
		expect(recap(c).map((e) => e.donnee)).toEqual([`quotient 52, reste 1 ${MENTION}`]);
		expect(journal(c)).toEqual([
			{ enonce: '157 ÷ 3 : chiffre abaissé', donnee: '(vide)', attendue: '7' },
		]);
	});

	it('deux étapes fausses : deux entrées de journal, une seule au récapitulatif', () => {
		const c = corrige(157, 3, DEUX_ERREURS);
		expect(recap(c)).toEqual([
			{ enonce: '157 ÷ 3', donnee: 'quotient 54, reste 5', attendue: 'quotient 52, reste 1' },
		]);
		expect(journal(c)).toEqual([
			{ enonce: '157 ÷ 3 : calcul 5 × 3', donnee: '14', attendue: '15' },
			{ enonce: '157 ÷ 3 : chiffre du quotient pour 17', donnee: '4', attendue: '5' },
		]);
	});

	it('zéro oublié au quotient', () => {
		const c = corrige(618, 3, potence(1, '2 6 0 1', '_ _ _ 8', '6 18 0'));
		expect(c.reussi).toBe(false);
		expect(recap(c)).toEqual([
			{ enonce: '618 ÷ 3', donnee: 'quotient 2…6, reste 0', attendue: 'quotient 206, reste 0' },
		]);
		expect(journal(c)).toEqual([
			{ enonce: '618 ÷ 3 : zéro oublié au quotient', donnee: '(vide)', attendue: '0' },
		]);
	});

	it('premier nombre trop court : faux, même si la suite est juste', () => {
		const c = corrige(157, 3, potence(1, '0 0 1 5', '5 15 0 7', '2 6 1'));
		expect(c.reussi).toBe(false);
		expect(recap(c)).toHaveLength(1);
		expect(recap(c)[0].attendue).toBe('quotient 52, reste 1');
		expect(journal(c)).toEqual([
			{ enonce: '157 ÷ 3 : premier nombre à diviser', donnee: '1', attendue: '15' },
		]);
	});

	it('premier nombre trop long', () => {
		const c = corrige(157, 3, potence(3, '9 27 130'));
		expect(c.reussi).toBe(false);
		expect(recap(c)).toEqual([
			{ enonce: '157 ÷ 3', donnee: 'quotient 9, reste 130', attendue: 'quotient 52, reste 1' },
		]);
		expect(journal(c)).toEqual([
			{ enonce: '157 ÷ 3 : premier nombre à diviser', donnee: '157', attendue: '15' },
		]);
	});

	it('dividende de 4 chiffres', () => {
		const c = corrige(2405, 2, potence(1, '1 2 0 4', '2 4 0 0', '0 _ _ 5', '2 4 0'));
		expect(recap(c)).toEqual([
			{
				enonce: '2405 ÷ 2',
				donnee: 'quotient 1202, reste 0',
				attendue: 'quotient 1202, reste 1',
			},
		]);
		expect(journal(c)).toEqual([
			{ enonce: '2405 ÷ 2 : soustraction 5 − 4', donnee: '0', attendue: '1' },
		]);
	});
});

describe('critère 9 — une potence inachevée compte fausse, pas passée', () => {
	it.each([
		['une étape sur deux', INACHEVEE, 'quotient 5…, reste …'],
		['un seul chiffre écrit', potence(2, '5 _ _ _', '_ _ _'), 'quotient 5…, reste …'],
	])('%s', (_, saisie, donnee) => {
		const c = corrige(157, 3, saisie);
		expect(c.reussi).toBe(false);
		// `sansTentative` absent : l'enfant a essayé.
		expect(recap(c)).toEqual([{ enonce: '157 ÷ 3', donnee, attendue: 'quotient 52, reste 1' }]);
		// Une seule entrée, qui ne dit pas combien d'étapes manquent.
		expect(journal(c)).toEqual([
			{ enonce: '157 ÷ 3 : division pas finie', donnee: '(vide)', attendue: '52' },
		]);
	});
});

describe('critère 8 — une potence vide est une question non tentée', () => {
	const NON_TENTEE: ErreurCorrigee[] = [
		{ enonce: '157 ÷ 3', donnee: '', attendue: 'quotient 52, reste 1', sansTentative: true },
	];

	it.each([
		...VIDES.map(([nom, s]): [string, ReponseQuestion] => [nom, reponse(s)]),
		['« Je passe »', PASSE] as [string, ReponseQuestion],
	])('%s', (_, r) => {
		const c = corrigerQuestion(division(157, 3), r);
		expect(c.reussi).toBe(false);
		expect(recap(c)).toEqual(NON_TENTEE);
		expect(journal(c)).toEqual(NON_TENTEE);
	});
});

describe('critère 16 — une réponse enregistrée avant la mise à jour (quotient seul)', () => {
	const ancienne = (valeur: string): Correction =>
		corrigerQuestion(division(157, 3), { kind: 'saisie', valeur });

	it('quotient juste : réussie, rien au journal', () => {
		const c = ancienne('52');
		expect(c.reussi).toBe(true);
		expect(c.erreurs).toEqual([]);
		expect(entreesJournal(c)).toEqual([]);
	});

	it('quotient faux : fausse, sans lever, avec le nombre écrit', () => {
		const c = ancienne('51');
		expect(c.reussi).toBe(false);
		expect(c.erreurs).toHaveLength(1);
		expect(c.erreurs[0].donnee).toContain('51');
		expect(c.erreurs[0].sansTentative).toBeFalsy();
		expect(entreesJournal(c)).toHaveLength(1);
	});
});

/* ============================================================
   3. LE BILAN ENVOYÉ PAR LIEN
   ============================================================ */
describe('critères 3 et 6 — préparer un bilan envoyé', () => {
	it('chaque division a son opération, son quotient et son reste', () => {
		const envoi: Envoi = {
			id: 'EnvoiTest816',
			libelle: 'Bilan de la semaine',
			nature: 'bilan',
			variante: 'express',
			niveau: 'cm1',
			blocs: [
				{
					lecon: ID_DIVISION,
					exercices: [
						{ type: 'divisionPosee', dividende: 157, diviseur: 3 },
						{ type: 'divisionPosee', dividende: 618, diviseur: 3 },
					],
				},
			],
		};
		const p = preparerPassage(envoi);
		if (!p.ok) throw new Error(`envoi refusé (${p.raison})`);
		const captures = p.blocs[0].items.map(({ capture }) => ({
			enonce: norm(capture.enonce),
			attendue: norm(capture.attendue),
		}));
		expect(captures).toEqual([
			{ enonce: '157 ÷ 3', attendue: 'quotient 52, reste 1' },
			{ enonce: '618 ÷ 3', attendue: 'quotient 206, reste 0' },
		]);
	});
});

describe('statutPotence — noter une potence d’un bilan envoyé', () => {
	const D157 = { dividende: 157, diviseur: 3 };

	it('juste : saisie lisible, aucune ligne fautive', () => {
		const s = statutPotence(D157, JUSTE_157, false);
		expect(s.statut).toBe('juste');
		expect(norm(s.saisie)).toBe('quotient 52, reste 1');
		expect(s.lignes ?? []).toEqual([]);
	});

	it('forme courte du zéro : juste', () => {
		const saisie = potence(1, '2 6 0 1', '0 _ _ 8', '6 18 0');
		expect(statutPotence({ dividende: 618, diviseur: 3 }, saisie, false).statut).toBe('juste');
	});

	it('quotient juste, reste faux : faux, avec l’étape fautive', () => {
		const s = statutPotence(D157, RESTE_FAUX, false);
		expect(s.statut).toBe('faux');
		expect(norm(s.saisie)).toContain('quotient 52, reste 2');
		expect((s.lignes ?? []).map((l) => ({ ...l, text: norm(l.text) }))).toEqual([
			{ text: '157 ÷ 3 : soustraction 7 − 6', donnee: '2', attendue: '1' },
		]);
	});

	it('deux étapes fausses : deux lignes', () => {
		const s = statutPotence(D157, DEUX_ERREURS, false);
		expect(s.statut).toBe('faux');
		expect((s.lignes ?? []).map((l) => [l.donnee, l.attendue])).toEqual([
			['14', '15'],
			['4', '5'],
		]);
	});

	it('inachevée : faux, pas vide', () => {
		const s = statutPotence(D157, INACHEVEE, false);
		expect(s.statut).toBe('faux');
		expect(norm(s.saisie)).toBe('quotient 5…, reste …');
	});

	it.each(VIDES)('potence vide : statut vide, sans saisie ni ligne (%s)', (_, saisie) => {
		const s = statutPotence(D157, saisie, false);
		expect(s.statut).toBe('vide');
		expect(s.saisie).toBe('');
		expect(s.lignes ?? []).toEqual([]);
	});

	it.each([
		['juste', JUSTE_157],
		['fausse', RESTE_FAUX],
		['vide', potence(null)],
	])('« Je ne sais pas » l’emporte sur une potence %s', (_, saisie) => {
		const s = statutPotence(D157, saisie, true);
		expect(s.statut).toBe('jnsp');
		expect(s.saisie).toBe('');
		expect(s.lignes ?? []).toEqual([]);
	});
});

/* ============================================================
   4. CE QUI NE CHANGE PAS (vert dès l'écriture)
   ============================================================ */
describe('critère 14 — aucune opération posée au sprint', () => {
	it('la division et les autres opérations posées sont exclues, même en favori', () => {
		const posees = getAllLessons().filter((l) => isPosedLesson(l) || l.id === ID_DIVISION);
		expect(posees.length).toBeGreaterThanOrEqual(5);
		expect(posees.filter(estEligibleSprintHorsNiveau).map((l) => l.id)).toEqual([]);
		expect(sprintJouable(posees.map((l) => l.id))).toBe(false);
	});

	/* Témoin : ce que le test ci-dessus voit quand les gardes tombent. La division en a deux
	   (`excludeFromSprint` et le format) ; il faut perdre les deux pour qu'elle soit tirée. */
	it('témoin : une division privée de ses deux gardes serait éligible', () => {
		const l = lecon(ID_DIVISION);
		const sansGardes: LessonDef = {
			...l,
			excludeFromSprint: false,
			exerciseType: { ...l.exerciseType, exerciseKind: undefined },
		};
		expect(estEligibleSprintHorsNiveau(sansGardes)).toBe(true);
	});
});

describe('critère 15 — une addition posée garde sa correction', () => {
	// 47 + 38 = 85. La retenue n'est pas une case à trouver : deux chiffres, 8 puis 5.
	const addition = (): QuestionRevision =>
		questionPour('calc-addition-posee', { type: 'posed', op: '+', a: 47, b: 38 });

	it('juste, fausse, passée', () => {
		const q = addition();
		expect(norm(enonceQuestion(q))).toBe('47 + 38');
		expect(corrigerQuestion(q, { kind: 'posee', chiffres: ['8', '5'] })).toEqual({
			reussi: true,
			erreurs: [],
		});
		const fausse = corrigerQuestion(q, { kind: 'posee', chiffres: ['7', '5'] });
		expect(fausse.reussi).toBe(false);
		expect(recap(fausse)).toEqual([{ enonce: '47 + 38', donnee: '75', attendue: '85' }]);
		expect(recap(corrigerQuestion(q, PASSE))).toEqual([
			{ enonce: '47 + 38', donnee: '', attendue: '85', sansTentative: true },
		]);
	});

	it('son journal est son récapitulatif', () => {
		const c = corrigerQuestion(addition(), { kind: 'posee', chiffres: ['7', '5'] });
		expect(c.erreurs).toHaveLength(1);
		expect(entreesJournal(c)).toEqual(c.erreurs);
	});
});
