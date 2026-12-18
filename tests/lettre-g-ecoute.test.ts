/* ============================================================
   La lettre g (#799) — le mot « à écouter » (`ecoute`) sur les chemins qui
   transportent un exercice, et l'explication de correction sur TOUTE la banque.

   Complète `tests/lettre-g.test.ts` (critères de la leçon, sur des tirages) sans
   le répéter :
   - séance partagée : un QCM garde son `ecoute` à travers un lien, et un `ecoute`
     qui n'est pas un texte fait refuser l'exercice, comme un `parle` du même type ;
   - révision : une question de `fr-lettre-g` porte le mot complet à écouter ; une
     question de `fr-mbp` n'en porte pas (entendre le mot donnerait la nasale, donc
     la lettre) ;
   - explication : chaque item de la banque, pas seulement ceux qu'un tirage sort.

   Attendu dérivé du besoin, jamais du code : le « mot complet » est l'énoncé dont
   le seul trou `@` est rempli par la bonne réponse, rien de plus (ni consigne, ni
   choix). Tirages sous graine (`withSeed`) : un échec se rejoue à l'identique.
   ============================================================ */
import { describe, expect, it } from 'vitest';
import { getLessonById, type LessonDef, type SchoolLevel } from '../src/core/catalog';
import type { Exercise } from '../src/core/exercise';
import { decoderEnvoi, encoderEnvoi, type Envoi } from '../src/core/partage/envoi';
import { schemaExercice } from '../src/core/partage/exercices';
import { RefusSchema } from '../src/core/partage/schema';
import { questionDeRevision, type QuestionRevision } from '../src/core/revision-question';
import { withSeed } from '../src/core/utils';
import {
	exerciceLettreG,
	LETTRE_G_BANK,
	type MotLettreG,
	type SonLettreG,
} from '../src/data/francais/lettre-g';

type Qcm = Extract<Exercise, { type: 'qcm' }>;
type QuestionQcm = Extract<QuestionRevision, { kind: 'qcm' }>;

const ID_G = 'fr-lettre-g';
const ID_MBP = 'fr-mbp';
const NIVEAUX_G: SchoolLevel[] = ['ce2', 'cm1'];

function lecon(id: string): LessonDef {
	const l = getLessonById(id);
	if (!l) throw new Error(`leçon ${id} absente du catalogue`);
	return l;
}

const norm = (s: string): string => s.normalize('NFC').toLowerCase();

/* Les mots d'un texte, en minuscules (guillemets, ponctuation et espaces retirés). */
const mots = (texte: string): string[] =>
	norm(texte)
		.split(/[^\p{L}]+/u)
		.filter(Boolean);

/* L'énoncé complété : le seul `@` remplacé par la bonne réponse (« nous man@ons » →
   « nous mangeons »). C'est ce que l'enfant doit pouvoir entendre. */
function enonceComplet(enonce: string, reponse: string | number): string {
	expect(enonce.split('@').length - 1, `un seul trou dans « ${enonce} »`).toBe(1);
	return enonce.replace('@', () => String(reponse));
}

/* Le seul mot à trou, complété (« nous man@ons » → « mangeons ») : le mot qui, prononcé,
   donnerait la réponse. */
function motATrouComplet(enonce: string, reponse: string | number): string {
	const jeton = enonce.split(' ').find((m) => m.includes('@')) ?? enonce;
	return norm(jeton.replace('@', () => String(reponse)));
}

/* ---------- Séance partagée ---------- */

function tirerQcmG(niveau: SchoolLevel, graine: number): Qcm {
	const ex = withSeed(graine, () =>
		lecon(ID_G).exerciseType.generate({ mode: 'qcm', level: niveau }),
	);
	if (ex.type !== 'qcm') throw new Error(`QCM attendu, reçu ${ex.type}`);
	return ex;
}

/* Un QCM valide minimal, forgé à la main comme le serait un lien reçu. */
const QCM_LIEN = {
	type: 'qcm',
	question: 'pi@on',
	answer: 'ge',
	choices: ['g', 'gu', 'ge'],
	parle: 'Complète le mot avec les bonnes lettres.',
};

/* Verdict de lecture d'un QCM reçu dont le champ `champ` vaut `valeur`. */
function verdictLecture(champ: 'parle' | 'ecoute', valeur: unknown): string {
	try {
		schemaExercice.lire({ ...QCM_LIEN, [champ]: valeur }, '');
		return 'accepté';
	} catch (e) {
		if (e instanceof RefusSchema) return `refusé (${e.chemin})`;
		throw e;
	}
}

const MAUVAIS_TYPES: { cas: string; valeur: unknown }[] = [
	{ cas: 'un nombre', valeur: 42 },
	{ cas: 'un objet', valeur: { mot: 'pigeon' } },
	{ cas: 'une liste', valeur: ['pigeon'] },
	{ cas: 'un booléen', valeur: true },
	{ cas: 'null', valeur: null },
];

describe('lettre g (#799) — `ecoute` dans une séance partagée', () => {
	it('des QCM de la leçon, envoyés par lien puis relus, gardent leur mot complet à écouter', async () => {
		for (const niveau of NIVEAUX_G) {
			// 40 = plafond d'un bloc : on remplit le bloc, pas un seul exercice.
			const exercices = Array.from({ length: 40 }, (_, i) => tirerQcmG(niveau, 799_100 + i));
			const envoi: Envoi = {
				id: 'AbCdEfGhIj_-',
				libelle: 'Lettre g',
				nature: 'lecon',
				niveau,
				blocs: [{ lecon: ID_G, exercices }],
			};
			const d = await decoderEnvoi(await encoderEnvoi(envoi));
			if (!d.ok) throw new Error(`lien refusé (${niveau}) : ${d.raison}`);
			if (d.valeur.nature !== 'lecon') throw new Error('envoi de leçon attendu');
			const relus = d.valeur.blocs[0].exercices;
			expect(relus).toHaveLength(exercices.length);
			for (const ex of relus) {
				if (ex.type !== 'qcm') throw new Error(`QCM attendu après relecture, reçu ${ex.type}`);
				expect(ex.ecoute, ex.question).toBe(enonceComplet(ex.question, ex.answer));
			}
			expect(d.valeur, `relu ≠ émis (${niveau})`).toEqual(envoi);
		}
	});

	it('témoin : un QCM reçu avec un `ecoute` texte est accepté et le garde tel quel', () => {
		expect(schemaExercice.lire({ ...QCM_LIEN, ecoute: 'pigeon' }, '')).toEqual({
			...QCM_LIEN,
			ecoute: 'pigeon',
		});
	});

	it.each(MAUVAIS_TYPES)(
		'un `ecoute` qui est $cas fait refuser l’exercice, comme un `parle` de ce type',
		({ valeur }) => {
			// Règle de référence du schéma pour le champ voisin : refus, pas mise à l'écart.
			expect(verdictLecture('parle', valeur)).toBe('refusé (parle)');
			expect(verdictLecture('ecoute', valeur)).toBe('refusé (ecoute)');
		},
	);
});

/* ---------- Révision ---------- */

function questionsRevision(id: string, niveau: SchoolLevel, graine: number): QuestionQcm[] {
	const l = lecon(id);
	return Array.from({ length: 200 }, (_, i) => {
		const q = withSeed(graine + i, () => questionDeRevision(l, niveau));
		if (q?.kind !== 'qcm')
			throw new Error(`${id} : QCM attendu en révision (graine ${graine + i}), reçu ${q?.kind}`);
		return q;
	});
}

describe('lettre g (#799) — `ecoute` en révision', () => {
	it.each(NIVEAUX_G)(
		'une question de révision de « La lettre g » (%s) fait écouter le mot complet, et lui seul',
		(niveau) => {
			for (const q of questionsRevision(ID_G, niveau, 799_300)) {
				expect(q.ecoute, q.item.text).toBe(enonceComplet(q.item.text, q.item.answer));
				// Le texte lu d'office ne doit pas, lui, prononcer le mot (il donnerait la réponse).
				expect(mots(q.item.parle ?? ''), q.item.text).not.toContain(
					motATrouComplet(q.item.text, q.item.answer),
				);
			}
		},
	);

	it('une question de révision de « m devant m, b, p » ne fait jamais entendre le mot', () => {
		const l = lecon(ID_MBP);
		expect(l.levels.length).toBeGreaterThan(0);
		for (const niveau of l.levels) {
			for (const q of questionsRevision(ID_MBP, niveau, 799_500)) {
				expect(q.ecoute, q.item.text).toBeUndefined();
				expect(mots(q.item.parle ?? ''), q.item.text).not.toContain(
					motATrouComplet(q.item.text, q.item.answer),
				);
			}
		}
	});
});

/* ---------- Explication de correction, item par item ---------- */

/* L'explication que l'enfant lit après sa réponse, celle de l'exercice servi. */
function explicationDe(item: MotLettreG): string {
	const ex = exerciceLettreG(item);
	if (ex.type !== 'qcm') throw new Error(`${item.mot} : QCM attendu, reçu ${ex.type}`);
	return ex.explication ?? '';
}

/* Infinitifs présents dans la leçon : ceux de la banque, plus les deux exemples du
   panneau d'étayage CM1 (protéger, tanguer). */
const INFINITIFS = new Set(
	[
		...LETTRE_G_BANK.flatMap((it) => (it.verbe === undefined ? [] : [it.verbe])),
		'protéger',
		'tanguer',
	].map(norm),
);

/* L'explication, le mot à trou et l'infinitif masqués : ce qui reste est ce qu'elle dit
   de la RÈGLE, indépendamment du mot. */
function explicationMasquee(item: MotLettreG): string {
	const masques = new Set([motATrouComplet(item.mot, item.reponse)]);
	if (item.verbe !== undefined) masques.add(norm(item.verbe));
	return mots(explicationDe(item))
		.map((m) => (masques.has(m) ? '…' : m))
		.join(' ');
}

describe('lettre g (#799) — explication de chaque item de la banque', () => {
	it('chaque forme verbale cite son propre infinitif', () => {
		let verifiees = 0;
		for (const item of LETTRE_G_BANK) {
			if (item.verbe === undefined) continue;
			verifiees++;
			expect(mots(explicationDe(item)), `${item.mot} (${item.verbe})`).toContain(norm(item.verbe));
		}
		expect(verifiees).toBeGreaterThan(0);
	});

	it('un mot non verbal ne cite aucun infinitif et ne se dit pas venir d’un verbe', () => {
		let verifies = 0;
		for (const item of LETTRE_G_BANK) {
			if (item.verbe !== undefined) continue;
			verifies++;
			// « regarder », « goûter » : le mot lui-même peut être un infinitif, il est exclu.
			const propre = motATrouComplet(item.mot, item.reponse);
			const fautifs = mots(explicationDe(item)).filter(
				(m) => m !== propre && (INFINITIFS.has(m) || m === 'verbe' || m === 'infinitif'),
			);
			expect(fautifs, item.mot).toEqual([]);
		}
		expect(verifies).toBeGreaterThan(0);
	});

	it('chaque explication nomme le son entendu par son mot repère (« gare » ou « girafe »)', () => {
		const repere: Record<SonLettreG, string> = { dur: 'gare', doux: 'girafe' };
		for (const item of LETTRE_G_BANK)
			expect(mots(explicationDe(item)), `${item.mot} (son ${item.son})`).toContain(
				repere[item.son],
			);
	});

	it('deux items de sons différents n’ont jamais la même explication, mot masqué', () => {
		const dur = LETTRE_G_BANK.filter((it) => it.son === 'dur');
		const doux = LETTRE_G_BANK.filter((it) => it.son === 'doux');
		expect(dur.length).toBeGreaterThan(0);
		expect(doux.length).toBeGreaterThan(0);
		const regleDoux = new Map(doux.map((it) => [explicationMasquee(it), it.mot]));
		for (const it of dur) {
			const masquee = explicationMasquee(it);
			expect(regleDoux.get(masquee), `${it.mot} : « ${masquee} »`).toBeUndefined();
		}
	});
});
