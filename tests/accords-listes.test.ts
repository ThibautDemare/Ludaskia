/* ============================================================
   #794 — les mots des listes dans les leçons d'accords
   (`src/data/francais/accords.ts`).
   ------------------------------------------------------------
   Tests écrits AVANT l'implémentation, depuis les critères 6, 7, 10, 11 et 13 de l'issue,
   lus avec la règle de tri du 09/12 adoptée le 23/12 :
   - pluriel : la cible vaut la source + « s » ;
   - féminin d'un singulier : la cible vaut la source + « e » ;
   - féminin d'un pluriel en « s » : « verts » → « vertes ».
   Toute autre transformation est irrégulière (critère 7). Une cible identique à la source
   (nom épicène « élève ») n'entre nulle part (critère 13).

   Précision du 23/12 (« masculins qui ne marquent pas le nombre », avis pédagogique), pour
   les MOTS DES LISTES seulement (`transfosDesListes`) : quand le masculin singulier finit par
   « s » ou « x », ou vaut le masculin pluriel, la question de féminin devient « Mets au
   féminin singulier : heureux → @ » ; quand il vaut le masculin pluriel, la transformation
   masculin pluriel → féminin pluriel n'est pas posée. Sinon « Mets au féminin : heureux → @ »
   aurait deux réponses. Les banques natives gardent leurs questions (critère 11).
   « Déjà dans la leçon » se juge sur nature + source + cible, pas sur la consigne.

   La règle est RÉÉCRITE ici depuis l'issue (`regulierSelonIssue`), pas importée : c'est
   l'oracle des tirages, et `estTransfoReguliere` est éprouvée contre les exemples de l'issue.
   Les transformations d'un mot natif (`transfosDe`) suivent la définition des leçons :
   singulier → pluriel au masculin et au féminin, masculin → féminin au singulier et au
   pluriel ; celles d'un mot des listes (`transfosListe`) y ajoutent la précision du 23/12.

   « Mot des listes » = tout mot de la banque du profil qui porte des formes : un mot saisi à
   la main avant ce lot n'est rien d'autre (critère 10). Ils sont posés par le store.
   Tirages reproductibles : `withSeed`.
   ============================================================ */
import { beforeEach, describe, expect, it } from 'vitest';
import { setOnDataWrite } from '../src/core/storage';
import { initProfiles, touchActiveProfile } from '../src/core/profiles';
import { createListe, loadOrtho, saveOrtho } from '../src/core/orthographe/store';
import type { FormesAccord } from '../src/core/orthographe/types';
import {
	ACCORDS_CM1,
	ACCORDS_IRREGULIERS,
	ACCORDS_REGULIERS,
	estTransfoReguliere,
	transfosDesListes,
	transfosDisponibles,
	type Transfo,
} from '../src/data/francais/accords';
import { genLessonSession, getLessonById } from '../src/core/catalog';
import type { Exercise, ExerciseType, GenerateOpts } from '../src/core/exercise';
import { tirerExercices } from '../src/core/partage/tirage';
import { withSeed } from '../src/core/utils';

beforeEach(() => {
	localStorage.clear();
	setOnDataWrite(touchActiveProfile);
	initProfiles();
});

/* ---------- Oracle (depuis l'issue) ---------- */

type Nature = 'pluriel' | 'feminin';
interface Tr {
	nature: Nature;
	consigne: string;
	source: string;
	answer: string;
}

const C_PLURIEL = 'Mets au pluriel';
const C_FEMININ = 'Mets au féminin';
const C_FEMININ_SING = 'Mets au féminin singulier';

const nfc = (s: string): string => s.normalize('NFC');
/** La transformation elle-même (nature, source, cible) : « déjà dans la leçon » se juge ici. */
const cle = (t: Tr): string => `${t.nature} : ${nfc(t.source)} → ${nfc(t.answer)}`;
/** La question posée, consigne comprise. */
const enonce = (t: Tr): string => `${t.consigne} : ${nfc(t.source)} → ${nfc(t.answer)}`;

/** Règle du 09/12, adoptée le 23/12, comparée en NFC. */
function regulierSelonIssue(t: Tr): boolean {
	const s = nfc(t.source);
	const a = nfc(t.answer);
	if (t.nature === 'pluriel') return a === s + 's';
	return a === s + 'e' || (s.endsWith('s') && a === s.slice(0, -1) + 'es');
}

const nonTriviale = (t: Tr): boolean => nfc(t.source) !== nfc(t.answer);

/** Transformations d'un mot d'après ses formes. `desListes` : précision du 23/12. */
function construire(f: FormesAccord, desListes: boolean): Tr[] {
	const ms = f.mascSing ? nfc(f.mascSing) : '';
	const invariable = desListes && ms !== '' && ms === nfc(f.mascPlur ?? '');
	const sansMarque = desListes && ms !== '' && (/[sx]$/.test(ms) || invariable);
	const out: Tr[] = [];
	const push = (nature: Nature, consigne: string, source?: string, answer?: string): void => {
		if (source && answer) out.push({ nature, consigne, source, answer });
	};
	push('pluriel', C_PLURIEL, f.mascSing, f.mascPlur);
	push('pluriel', C_PLURIEL, f.femSing, f.femPlur);
	push('feminin', sansMarque ? C_FEMININ_SING : C_FEMININ, f.mascSing, f.femSing);
	if (!invariable) push('feminin', C_FEMININ, f.mascPlur, f.femPlur);
	const triees = out.filter(nonTriviale);
	if (!desListes) return triees;
	// D5 : un mot des listes ne rend jamais deux fois la même transformation (épicènes).
	const vues = new Set<string>();
	return triees.filter((t) => {
		if (vues.has(cle(t))) return false;
		vues.add(cle(t));
		return true;
	});
}
/** Mot d'une banque native : définition des leçons, inchangée (critère 11). */
const transfosDe = (f: FormesAccord): Tr[] => construire(f, false);
/** Mot des listes : avec la précision du 23/12. */
const transfosListe = (f: FormesAccord): Tr[] => construire(f, true);

/** Repli « mots longs » : en saisie, une cible de plus de 9 lettres n'est pas proposée. */
const SEUIL_SAISIE = 9;
const tapable = (t: Tr): boolean => nfc(t.answer).length <= SEUIL_SAISIE;

/** Plafond du critère 7 : 40 % des questions d'une série. */
const plafond = (count: number): number => Math.floor(count * 0.4);

const transfosNatives = (banque: FormesAccord[]): Tr[] => banque.flatMap(transfosDe);
const NATIVES_REG = transfosNatives(ACCORDS_REGULIERS);
const NATIVES_IRR = transfosNatives(ACCORDS_IRREGULIERS);
const NATIVES_CM1 = transfosNatives(ACCORDS_CM1);
const CLES_IRR = new Set(NATIVES_IRR.map(cle));

/** Ce que demande un exercice d'accord, lu dans « Mets au … : source → @ ». */
function lire(ex: Exercise): Tr {
	if (ex.type !== 'text' && ex.type !== 'qcm') throw new Error(`format inattendu : ${ex.type}`);
	const m = /^(Mets au pluriel|Mets au féminin singulier|Mets au féminin) : (.+) → @$/.exec(
		ex.question,
	);
	if (!m) throw new Error(`énoncé inattendu : ${ex.question}`);
	const nature: Nature = m[1] === C_PLURIEL ? 'pluriel' : 'feminin';
	return { nature, consigne: m[1], source: m[2], answer: ex.answer };
}

/** Clé de doublon d'une série : la question et sa réponse. */
function questionEtReponse(ex: Exercise): string {
	if (ex.type !== 'text' && ex.type !== 'qcm') throw new Error(`format inattendu : ${ex.type}`);
	return `${ex.question}|${ex.answer}`;
}

function lecon(id: string): ExerciseType {
	const l = getLessonById(id);
	if (!l) throw new Error(`leçon introuvable : ${id}`);
	return l.exerciseType;
}
const REGULIERS = 'fr-accords-reguliers';
const IRREGULIERS = 'fr-accords-irreguliers';

/** `n` tirages isolés (`generate`), reproductibles. */
function tirages(id: string, opts: GenerateOpts, n: number, graine = 7): Exercise[] {
	const type = lecon(id);
	return withSeed(graine, () => Array.from({ length: n }, () => type.generate(opts)));
}

/** Une série (`generateSession`), reproductible : `null` ou `undefined` tels quels. */
function serie(
	id: string,
	count: number,
	opts: GenerateOpts,
	graine: number,
): Exercise[] | null | undefined {
	const type = lecon(id);
	return withSeed(graine, () => type.generateSession?.(count, opts));
}

/** Une série dont on attend qu'elle existe. */
function serieGarantie(id: string, count: number, opts: GenerateOpts, graine: number): Exercise[] {
	const s = serie(id, count, opts, graine);
	if (!s) throw new Error(`${id} : generateSession(${count}) ne rend pas de série`);
	return s;
}

const SAISIE: GenerateOpts = { mode: 'saisie' };
const QCM: GenerateOpts = { mode: 'qcm' };
const SANS_MODE: GenerateOpts = {};
const MODES: GenerateOpts[] = [SAISIE, QCM, SANS_MODE];
const enSaisie = (opts: GenerateOpts): boolean => opts.mode !== 'qcm';

/* ---------- Mots des listes ---------- */

interface MotListe {
	mot: string;
	formes: FormesAccord;
}
const mot = (ms: string, fs?: string, mp?: string, fp?: string): MotListe => ({
	mot: ms,
	formes: { mascSing: ms, femSing: fs, mascPlur: mp, femPlur: fp },
});

// Réguliers (+ s / + e) : aucun n'est dans une banque native. « contents → contentes » :
// le féminin d'un pluriel en « s » (lecture du 09/12).
const LAPIN = mot('lapin', 'lapine', 'lapins', 'lapines');
const CONTENT = mot('content', 'contente', 'contents', 'contentes');
// Mixtes : pluriels réguliers, féminins irréguliers (doublement, accent, -lle).
const BON = mot('bon', 'bonne', 'bons', 'bonnes');
const CHER = mot('cher', 'chère', 'chers', 'chères');
const GENTIL = mot('gentil', 'gentille', 'gentils', 'gentilles');
// Pluriels en -x : irréguliers, absents des banques natives.
const HIBOU = mot('hibou', undefined, 'hiboux');
const BIJOU = mot('bijou', undefined, 'bijoux');
const GENOU = mot('genou', undefined, 'genoux');
// Identiques à des mots de la banque native des irréguliers.
const BLANC = mot('blanc', 'blanche', 'blancs', 'blanches');
const CHEVAL = mot('cheval', undefined, 'chevaux');
const BEAU = mot('beau', 'belle', 'beaux', 'belles');
// Masculins qui ne marquent pas le nombre (précision du 23/12). « courageuse » : 10 lettres,
// donc QCM seulement. « heureux » est aussi dans la banque native des irréguliers.
const COURAGEUX = mot('courageux', 'courageuse', 'courageux', 'courageuses');
const HEUREUX = mot('heureux', 'heureuse', 'heureux', 'heureuses');
const GRIS = mot('gris', 'grise', 'gris', 'grises');
const JALOUX = mot('jaloux', 'jalouse', 'jaloux', 'jalouses');
// Masculin en -s, pluriel non renseigné.
const MAUVAIS = mot('mauvais', 'mauvaise');
// Épicènes (critère 13, D5).
const ELEVE = mot('élève', 'élève', 'élèves', 'élèves');
const LIVRE = mot('livre', 'livre', 'livres', 'livres');

function poserListe(mots: { mot: string; formes?: FormesAccord }[]): void {
	const s = loadOrtho();
	createListe(s, 'Dictée de la semaine', mots);
	saveOrtho(s);
}

/* Formes de « élève » aux accents DÉCOMPOSÉS au masculin, composés au féminin. Le store les
   normalise à l'écriture, mais `loadOrtho` ne renormalise pas les formes qu'il lit : un état
   importé (sauvegarde, autre appareil) peut les porter telles quelles. */
function poserEleveDecompose(): void {
	poserListe([ELEVE]);
	const s = loadOrtho();
	s.banque[s.motIdParForme['élève']].formes = {
		mascSing: 'e\u0301le\u0300ve',
		femSing: 'élève',
		mascPlur: 'e\u0301le\u0300ves',
		femPlur: 'élèves',
	};
	saveOrtho(s);
}

/** Questions des mots des listes attendues dans la leçon des irréguliers (critère 7). */
function persoIrregulieres(mots: MotListe[], saisie: boolean): Set<string> {
	return new Set(
		mots
			.flatMap((m) => transfosListe(m.formes))
			.filter((t) => !regulierSelonIssue(t))
			.filter((t) => !CLES_IRR.has(cle(t)))
			.filter((t) => !saisie || tapable(t))
			.map(enonce),
	);
}

/** Questions de la banque native, consigne comprise (repli « mots longs » en saisie). */
const enoncesNatifs = (natives: Tr[], opts: GenerateOpts): Set<string> =>
	new Set(natives.filter((t) => !enSaisie(opts) || tapable(t)).map(enonce));

/** Une transformation rendue par le module, sous la forme d'une ligne lisible. */
const ligne = (t: Pick<Transfo, 'nature' | 'consigne' | 'source' | 'answer'>): string =>
	`${t.nature} | ${t.consigne} : ${nfc(t.source)} → ${nfc(t.answer)}`;

/** Toutes les formes connues de ces mots (en NFC), pour reconnaître une VRAIE forme. */
const formesDe = (banque: FormesAccord[]): Set<string> =>
	new Set(
		banque.flatMap((f) =>
			[f.mascSing, f.femSing, f.mascPlur, f.femPlur].flatMap((x) => (x ? [nfc(x)] : [])),
		),
	);

/* ---------- estTransfoReguliere ---------- */

describe('estTransfoReguliere — règle du 09/12, adoptée le 23/12', () => {
	it.each<[Nature, string, string]>([
		['pluriel', 'blanc', 'blancs'],
		['pluriel', 'grande', 'grandes'],
		['feminin', 'grand', 'grande'],
		['feminin', 'verts', 'vertes'],
		['feminin', 'gris', 'grise'],
		// Comparaison en NFC : un accent décomposé dans la source ne rend pas le pluriel irrégulier.
		['pluriel', 'e\u0301le\u0300ve', 'élèves'],
	])('%s de « %s » en « %s » : régulier', (nature, source, answer) => {
		expect(estTransfoReguliere({ nature, source, answer })).toBe(true);
	});

	it.each<[Nature, string, string]>([
		['feminin', 'blanc', 'blanche'],
		['feminin', 'blancs', 'blanches'],
		['pluriel', 'cheval', 'chevaux'],
		['pluriel', 'hibou', 'hiboux'],
		['feminin', 'bon', 'bonne'],
		['feminin', 'bons', 'bonnes'],
		['feminin', 'cher', 'chère'],
		['feminin', 'heureux', 'heureuse'],
		// Le « s » de « gris » n'est pas une marque de pluriel : la règle (« e » avant le « s »
		// final) donne « gries ». Une règle relâchée en « source + es » le croirait régulier.
		['feminin', 'gris', 'grises'],
	])('%s de « %s » en « %s » : irrégulier', (nature, source, answer) => {
		expect(estTransfoReguliere({ nature, source, answer })).toBe(false);
	});

	it('l’oracle du fichier tient les mêmes exemples que estTransfoReguliere', () => {
		const regulier: [Nature, string, string][] = [
			['feminin', 'verts', 'vertes'],
			['feminin', 'gris', 'grise'],
		];
		const irregulier: [Nature, string, string][] = [
			['feminin', 'gris', 'grises'],
			['feminin', 'blancs', 'blanches'],
		];
		const t = ([nature, source, answer]: [Nature, string, string]): Tr => ({
			nature,
			consigne: '',
			source,
			answer,
		});
		expect(regulier.map((x) => regulierSelonIssue(t(x)))).toEqual([true, true]);
		expect(irregulier.map((x) => regulierSelonIssue(t(x)))).toEqual([false, false]);
	});

	// La nature compte : un « + e » demandé au pluriel n'est pas un pluriel régulier.
	it('la marque doit être celle de la transformation demandée', () => {
		expect(estTransfoReguliere({ nature: 'pluriel', source: 'grand', answer: 'grande' })).toBe(
			false,
		);
		expect(estTransfoReguliere({ nature: 'feminin', source: 'grand', answer: 'grands' })).toBe(
			false,
		);
		expect(estTransfoReguliere({ nature: 'pluriel', source: 'verts', answer: 'vertes' })).toBe(
			false,
		);
	});

	it('transfosDisponibles dit la nature de chaque transformation', () => {
		const transfos = transfosDisponibles(ACCORDS_REGULIERS[0]); // grand, grande, grands, grandes
		expect(transfos).toHaveLength(4);
		for (const t of transfos)
			expect(t.nature, t.consigne).toBe(t.consigne === 'Mets au pluriel' ? 'pluriel' : 'feminin');
		expect(transfos.filter((t) => t.nature === 'feminin')).toHaveLength(2);
	});

	// Commentaire du 23/12 : « La banque native ne change pas : ses 75 transformations
	// respectent déjà cette règle. » L'oracle de ce fichier le confirme d'abord.
	it('les 75 transformations natives des réguliers restent régulières', () => {
		expect(NATIVES_REG).toHaveLength(75);
		expect(NATIVES_REG.filter((t) => !regulierSelonIssue(t)).map(cle)).toEqual([]);
		const transfos = ACCORDS_REGULIERS.flatMap(transfosDisponibles);
		expect(transfos).toHaveLength(75);
		const irregulieres = transfos.filter((t) => !estTransfoReguliere(t));
		expect(irregulieres.map((t) => `${t.consigne} : ${t.source} → ${t.answer}`)).toEqual([]);
	});
});

/* ---------- transfosDesListes : précision du 23/12 ---------- */

describe('transfosDesListes — masculins qui ne marquent pas le nombre (23/12)', () => {
	it.each<[string, MotListe, string[]]>([
		[
			'courageux',
			COURAGEUX,
			[
				'feminin | Mets au féminin singulier : courageux → courageuse',
				'pluriel | Mets au pluriel : courageuse → courageuses',
			],
		],
		[
			'heureux',
			HEUREUX,
			[
				'feminin | Mets au féminin singulier : heureux → heureuse',
				'pluriel | Mets au pluriel : heureuse → heureuses',
			],
		],
		[
			'gris',
			GRIS,
			[
				'feminin | Mets au féminin singulier : gris → grise',
				'pluriel | Mets au pluriel : grise → grises',
			],
		],
	])(
		'« %s » (masculin invariable) : un pluriel, un féminin SINGULIER, rien d’autre',
		(_, m, attendu) => {
			expect(transfosDesListes(m.formes).map(ligne).sort()).toEqual(attendu);
		},
	);

	it('masculin en -s ou -x sans pluriel renseigné : la question dit « singulier »', () => {
		expect(transfosDesListes(MAUVAIS.formes).map(ligne)).toEqual([
			'feminin | Mets au féminin singulier : mauvais → mauvaise',
		]);
		expect(transfosDesListes({ mascSing: 'jaloux', femSing: 'jalouse' }).map(ligne)).toEqual([
			'feminin | Mets au féminin singulier : jaloux → jalouse',
		]);
	});

	it('mot ordinaire (« vert », « beau ») : les transformations de toujours', () => {
		for (const f of [mot('vert', 'verte', 'verts', 'vertes').formes, BEAU.formes])
			expect(transfosDesListes(f).map(ligne).sort()).toEqual(
				transfosDisponibles(f).map(ligne).sort(),
			);
		expect(transfosDesListes(BEAU.formes).map(ligne).sort()).toEqual([
			'feminin | Mets au féminin : beau → belle',
			'feminin | Mets au féminin : beaux → belles',
			'pluriel | Mets au pluriel : beau → beaux',
			'pluriel | Mets au pluriel : belle → belles',
		]);
	});

	// État importé : masculin singulier aux accents décomposés, masculin pluriel composé. Ils
	// sont égaux en NFC : le mot est invariable, et son masculin pluriel → féminin pluriel tombe.
	it('masculin singulier = masculin pluriel se juge en NFC', () => {
		const f: FormesAccord = {
			mascSing: 'épais',
			femSing: 'épaisse',
			mascPlur: 'épais',
			femPlur: 'épaisses',
		};
		expect(transfosDesListes(f).map(ligne).sort()).toEqual([
			'feminin | Mets au féminin singulier : épais → épaisse',
			'pluriel | Mets au pluriel : épaisse → épaisses',
		]);
	});

	// L'oracle de ce fichier tient les mêmes exemples (il sert aux tirages plus bas).
	it('l’oracle du fichier rend les mêmes transformations', () => {
		for (const m of [COURAGEUX, HEUREUX, GRIS, JALOUX, MAUVAIS, BEAU, BON, LIVRE, ELEVE])
			expect(transfosListe(m.formes).map(ligne).sort(), m.mot).toEqual(
				transfosDesListes(m.formes).map(ligne).sort(),
			);
	});
});

/* ---------- D5 : pas de doublon dans les transformations d'un mot des listes ---------- */

describe('D5 — transfosDesListes ne rend jamais deux fois la même transformation', () => {
	// « livre » épicène : masculin et féminin s'écrivent pareil, donc « livre → livres » deux
	// fois (au masculin, au féminin). Un doublon double son poids dans la leçon des réguliers.
	it('« livre / livre / livres / livres » : une seule « Mets au pluriel : livre → livres »', () => {
		expect(transfosDesListes(LIVRE.formes).map(ligne)).toEqual([
			'pluriel | Mets au pluriel : livre → livres',
		]);
	});

	it('le doublon se juge en NFC : « élève » décomposé au masculin, composé au féminin', () => {
		const f: FormesAccord = {
			mascSing: 'e\u0301le\u0300ve',
			femSing: 'élève',
			mascPlur: 'e\u0301le\u0300ves',
			femPlur: 'élèves',
		};
		expect(transfosDesListes(f).map(ligne)).toEqual(['pluriel | Mets au pluriel : élève → élèves']);
	});

	it('aucun mot des listes de ce fichier, ni aucun mot natif passé par elle, n’a de doublon', () => {
		const mots = [
			...[LAPIN, CONTENT, BON, CHER, GENTIL, HIBOU, BLANC, CHEVAL, BEAU, COURAGEUX, HEUREUX],
			...[GRIS, JALOUX, MAUVAIS, ELEVE, LIVRE],
		].map((m) => m.formes);
		const doublons = [
			...mots,
			...ACCORDS_REGULIERS,
			...ACCORDS_IRREGULIERS,
			...ACCORDS_CM1,
		].flatMap((f) => {
			const cles = transfosDesListes(f).map(cle);
			return cles.filter((k, i) => cles.indexOf(k) !== i);
		});
		expect(doublons).toEqual([]);
	});

	// Critère 11 : les banques natives passent par `transfosDisponibles`, qui ne change pas.
	it('les banques natives gardent leur nombre de transformations', () => {
		expect(ACCORDS_REGULIERS.flatMap(transfosDisponibles)).toHaveLength(NATIVES_REG.length);
		expect(ACCORDS_IRREGULIERS.flatMap(transfosDisponibles)).toHaveLength(NATIVES_IRR.length);
		expect(ACCORDS_CM1.flatMap(transfosDisponibles)).toHaveLength(NATIVES_CM1.length);
	});
});

/* ---------- Leçon des réguliers : critères 6 et 10 ---------- */

describe('leçon des réguliers — critères 6 et 10', () => {
	const LISTE = [BLANC, CHEVAL, BON, CHER, LAPIN, COURAGEUX, HIBOU];

	it('critère 10 : aucune transformation hors + s / + e, mots des listes compris', () => {
		poserListe(LISTE);
		poserEleveDecompose();
		const fautes = new Set<string>();
		for (const opts of MODES)
			for (const ex of tirages(REGULIERS, opts, 1500)) {
				const t = lire(ex);
				if (!regulierSelonIssue(t)) fautes.add(cle(t));
			}
		expect([...fautes]).toEqual([]);
	});

	it('critère 6 : « blanc → blancs » entre, « blanc → blanche » non', () => {
		poserListe([BLANC]);
		const vues = new Set(tirages(REGULIERS, SAISIE, 2000).map((ex) => cle(lire(ex))));
		expect(vues).toContain('pluriel : blanc → blancs');
		expect(vues).toContain('pluriel : blanche → blanches');
		expect(vues).not.toContain('feminin : blanc → blanche');
		expect(vues).not.toContain('feminin : blancs → blanches');
	});

	// Exactement : la banque native, plus TOUTES les transformations régulières des listes, et
	// rien d'autre. Garde contre un tri trop large (« bon » a un féminin irrégulier mais garde
	// « bon → bons » ; « contents → contentes » est régulier, lecture du 09/12), et tient la
	// précision du 23/12 : « Mets au féminin singulier : gris → @ », et plus de « gris → grises ».
	it('critère 6 : la banque de la leçon et toutes les transformations régulières des listes, rien d’autre', () => {
		const mots = [...LISTE, CONTENT, GRIS, JALOUX, MAUVAIS];
		poserListe(mots);
		const desListes = mots.flatMap((m) => transfosListe(m.formes)).filter(regulierSelonIssue);
		expect(desListes.map(enonce), 'précondition').toEqual(
			expect.arrayContaining([
				'Mets au féminin : contents → contentes',
				'Mets au féminin singulier : gris → grise',
				'Mets au féminin singulier : mauvais → mauvaise',
			]),
		);
		for (const opts of [SAISIE, QCM]) {
			const attendues = new Set([
				...enoncesNatifs(NATIVES_REG, opts),
				...desListes.filter((t) => !enSaisie(opts) || tapable(t)).map(enonce),
			]);
			const vues = new Set(tirages(REGULIERS, opts, 3000).map((ex) => enonce(lire(ex))));
			expect([...vues].sort(), opts.mode).toEqual([...attendues].sort());
		}
	});

	it('critère 11 : sans mot de liste portant des formes, la leçon tire toute sa banque, et rien d’autre', () => {
		// Des mots sans formes : ils ne changent rien aux leçons d'accords.
		poserListe([{ mot: 'maison' }, { mot: 'école' }, { mot: 'cheval' }]);
		for (const opts of [SAISIE, QCM]) {
			const attendues = enoncesNatifs(NATIVES_REG, opts);
			const vues = new Set(tirages(REGULIERS, opts, 3000).map((ex) => enonce(lire(ex))));
			expect([...vues].sort(), opts.mode).toEqual([...attendues].sort());
		}
	});
});

/* ---------- Leçon des irréguliers : critère 7 ---------- */

describe('leçon des irréguliers — critère 7 : les mots des listes, 40 % au plus d’une série', () => {
	const LISTE = [HIBOU, BIJOU, GENOU, BON, CHER, GENTIL];
	const GRAINES = Array.from({ length: 150 }, (_, i) => i + 1);

	/** Ce qu'une série doit tenir : `count` questions distinctes, exactement `k` des listes,
	    les autres dans la banque native, même forme d'exercice que `generate()`. */
	function verifierSerie(
		s: Exercise[],
		count: number,
		k: number,
		perso: Set<string>,
		opts: GenerateOpts,
	): string[] {
		const fautes: string[] = [];
		const deLaLecon = enoncesNatifs(NATIVES_IRR, opts);
		if (s.length !== count) fautes.push(`${s.length} questions au lieu de ${count}`);
		if (new Set(s.map(questionEtReponse)).size !== s.length) fautes.push('question répétée');
		let nPerso = 0;
		for (const ex of s) {
			const t = lire(ex);
			if (perso.has(enonce(t))) nPerso++;
			else if (!deLaLecon.has(enonce(t)))
				fautes.push(`ni des listes ni de la leçon : ${enonce(t)}`);
			if (ex.type !== (enSaisie(opts) ? 'text' : 'qcm')) fautes.push(`format ${ex.type}`);
		}
		if (nPerso !== k) fautes.push(`${nPerso} mots des listes au lieu de ${k}`);
		return fautes;
	}

	it('critère 7 : sur 8 questions en saisie, exactement 3 des listes, les autres de la leçon', () => {
		poserListe(LISTE);
		const opts = SAISIE;
		const perso = persoIrregulieres(LISTE, true);
		expect(perso.size, 'précondition : 9 transformations des listes').toBe(9);
		const fautes = GRAINES.flatMap((g) =>
			verifierSerie(serieGarantie(IRREGULIERS, 8, opts, g), 8, 3, perso, opts).map(
				(f) => `graine ${g} : ${f}`,
			),
		);
		expect(fautes).toEqual([]);
	});

	it('critère 7 : le plafond suit la longueur de la série (floor(count × 0,4))', () => {
		poserListe(LISTE);
		const perso = persoIrregulieres(LISTE, true);
		for (const count of [3, 5, 10, 20, 25]) {
			const k = Math.min(plafond(count), perso.size);
			for (const opts of [SAISIE, SANS_MODE]) {
				const fautes = GRAINES.slice(0, 40).flatMap((g) =>
					verifierSerie(serieGarantie(IRREGULIERS, count, opts, g), count, k, perso, opts),
				);
				expect(fautes, `${count} questions, mode ${opts.mode ?? 'absent'}`).toEqual([]);
			}
		}
	});

	it('critère 7 : peu de mots des listes, autant qu’il y en a, pas un de plus', () => {
		poserListe([HIBOU]);
		const opts = SAISIE;
		const perso = persoIrregulieres([HIBOU], true);
		expect([...perso]).toEqual(['Mets au pluriel : hibou → hiboux']);
		const fautes = GRAINES.slice(0, 50).flatMap((g) =>
			verifierSerie(serieGarantie(IRREGULIERS, 10, opts, g), 10, 1, perso, opts),
		);
		expect(fautes).toEqual([]);
	});

	it('critère 7 : en QCM, mêmes plafonds, quatre choix distincts de VRAIES formes', () => {
		poserListe(LISTE);
		const opts = QCM;
		const perso = persoIrregulieres(LISTE, false);
		const vraies = formesDe([...ACCORDS_IRREGULIERS, ...LISTE.map((m) => m.formes)]);
		const fautes: string[] = [];
		for (const g of GRAINES.slice(0, 80)) {
			const s = serieGarantie(IRREGULIERS, 8, opts, g);
			fautes.push(...verifierSerie(s, 8, 3, perso, opts));
			for (const ex of s) {
				if (ex.type !== 'qcm') continue;
				if (ex.choices.length !== 4 || new Set(ex.choices.map(nfc)).size !== 4)
					fautes.push(`choix ${ex.choices.join('/')}`);
				if (!ex.choices.includes(ex.answer)) fautes.push(`réponse absente : ${ex.answer}`);
				for (const c of ex.choices) if (!vraies.has(nfc(c))) fautes.push(`fausse forme : ${c}`);
			}
		}
		expect(fautes).toEqual([]);
	});

	// Sinon les mots des listes seraient toujours les premières (ou dernières) questions.
	it('les mots des listes ne sont pas regroupés à une même place de la série', () => {
		poserListe(LISTE);
		const perso = persoIrregulieres(LISTE, true);
		const places = new Set<number>();
		for (const g of GRAINES)
			serieGarantie(IRREGULIERS, 8, SAISIE, g).forEach((ex, i) => {
				if (perso.has(enonce(lire(ex)))) places.add(i);
			});
		expect([...places].sort()).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
	});

	it('repli mots longs : en saisie, une cible de plus de 9 lettres n’est pas posée, en QCM oui', () => {
		poserListe([COURAGEUX]);
		expect(serie(IRREGULIERS, 8, SAISIE, 1), 'saisie').toBeNull();
		expect(serie(IRREGULIERS, 8, SANS_MODE, 1), 'mode absent').toBeNull();
		// Précision du 23/12 : « courageux → courageuses » n'est plus posée.
		const perso = persoIrregulieres([COURAGEUX], false);
		expect([...perso]).toEqual(['Mets au féminin singulier : courageux → courageuse']);
		const opts = QCM;
		const fautes = GRAINES.slice(0, 50).flatMap((g) =>
			verifierSerie(serieGarantie(IRREGULIERS, 8, opts, g), 8, 1, perso, opts),
		);
		expect(fautes).toEqual([]);
	});

	it('une transformation des listes identique à une de la leçon ne compte pas comme mot des listes', () => {
		// « blanc → blanche », « cheval → chevaux », « beau → belle » : déjà dans la leçon. Et
		// « Mets au féminin singulier : heureux → heureuse » égale la native « Mets au féminin :
		// heureux → heureuse » : la consigne diffère, la transformation est la même.
		poserListe([BLANC, CHEVAL, BEAU, HEUREUX]);
		for (const opts of MODES)
			expect(serie(IRREGULIERS, 8, opts, 1), opts.mode ?? 'absent').toBeNull();
		// Avec un seul vrai mot des listes à côté : il est le seul compté, et la question de
		// liste « heureux » n'est jamais posée (seule la native l'est).
		poserListe([HIBOU]);
		const perso = persoIrregulieres([BLANC, CHEVAL, BEAU, HEUREUX, HIBOU], true);
		expect([...perso]).toEqual(['Mets au pluriel : hibou → hiboux']);
		for (const opts of [SAISIE, QCM]) {
			const fautes = GRAINES.slice(0, 60).flatMap((g) =>
				verifierSerie(serieGarantie(IRREGULIERS, 8, opts, g), 8, 1, perso, opts),
			);
			expect(fautes, opts.mode).toEqual([]);
		}
	});

	it('une série trop courte pour en porter un (floor(count × 0,4) = 0) : null', () => {
		poserListe(LISTE);
		for (const count of [1, 2])
			for (const opts of MODES)
				expect(serie(IRREGULIERS, count, opts, 1), `${count}, ${opts.mode ?? 'absent'}`).toBeNull();
	});

	it('les listes sont relues à chaque série : un mot ajouté y entre aussitôt', () => {
		expect(serie(IRREGULIERS, 8, SAISIE, 1)).toBeNull();
		poserListe([HIBOU]);
		const perso = persoIrregulieres([HIBOU], true);
		const s = serieGarantie(IRREGULIERS, 8, SAISIE, 1);
		expect(s.filter((ex) => perso.has(enonce(lire(ex))))).toHaveLength(1);
	});

	// D6 : la séance partagée tire sa série par `tirerExercices`, qui doit emprunter le même
	// chemin que la fiche (`generateSession`), donc tenir le même plafond.
	it.each([
		['saisie', SAISIE],
		['QCM', QCM],
	])(
		'D6 : séance partagée (tirerExercices), exactement 3 mots des listes sur 8, en %s',
		(_, opts) => {
			poserListe(LISTE);
			const l = getLessonById(IRREGULIERS);
			if (!l) throw new Error(IRREGULIERS);
			const perso = persoIrregulieres(LISTE, enSaisie(opts));
			const fautes = GRAINES.slice(0, 60).flatMap((g) =>
				verifierSerie(
					withSeed(g, () => tirerExercices(l, 8, 'ce2', opts.mode)),
					8,
					3,
					perso,
					opts,
				).map((f) => `graine ${g} : ${f}`),
			);
			expect(fautes).toEqual([]);
		},
	);

	// Un tirage isolé (révision, bilan court) n'est pas une série : rien n'y tient un plafond.
	it('un tirage isolé (generate) reste sur la banque de la leçon', () => {
		poserListe([...LISTE, HEUREUX, COURAGEUX]);
		const deLaLecon = new Set(NATIVES_IRR.map(enonce));
		const intrus = new Set<string>();
		for (const opts of MODES)
			for (const ex of tirages(IRREGULIERS, opts, 1000)) {
				const k = enonce(lire(ex));
				if (!deLaLecon.has(k)) intrus.add(k);
			}
		expect([...intrus]).toEqual([]);
	});
});

/* ---------- Critère 11 : sans mot des listes, comme aujourd'hui ---------- */

describe('critère 11 — sans mot de liste portant des formes, les leçons ne changent pas', () => {
	it('irréguliers : pas de série portée par la leçon, la fiche retombe sur des tirages isolés', () => {
		poserListe([{ mot: 'maison' }, { mot: 'hibou' }]);
		for (const opts of MODES) {
			expect(serie(IRREGULIERS, 8, opts, 1), opts.mode ?? 'absent').toBeNull();
			const l = getLessonById(IRREGULIERS);
			if (!l) throw new Error(IRREGULIERS);
			expect(genLessonSession(l, 8, 'ce2', opts.mode)).toBeNull();
		}
	});

	it('irréguliers : des mots des listes tous réguliers ne changent rien non plus', () => {
		poserListe([LAPIN, mot('vert', 'verte', 'verts', 'vertes')]);
		for (const opts of MODES) expect(serie(IRREGULIERS, 8, opts, 1)).toBeNull();
	});

	// La précision du 23/12 ne vaut que pour les mots des listes : la banque native garde ses
	// questions, y compris ses deux « Mets au féminin : heureux → @ » (défaut hors de ce lot).
	it('irréguliers : la banque native garde exactement ses questions, tirages et séries', () => {
		poserListe([HIBOU, BON, HEUREUX, COURAGEUX, JALOUX]);
		for (const opts of [SAISIE, QCM]) {
			const natifs = enoncesNatifs(NATIVES_IRR, opts);
			const vues = new Set(tirages(IRREGULIERS, opts, 3000).map((ex) => enonce(lire(ex))));
			expect([...vues].sort(), opts.mode).toEqual([...natifs].sort());
		}
		expect(enoncesNatifs(NATIVES_IRR, QCM), 'précondition').toContain(
			'Mets au féminin : heureux → heureuses',
		);
		const perso = persoIrregulieres([HIBOU, BON, HEUREUX, COURAGEUX, JALOUX], false);
		const natifsVus = new Set<string>();
		for (let g = 1; g <= 150; g++)
			for (const ex of serieGarantie(IRREGULIERS, 10, QCM, g)) {
				const k = enonce(lire(ex));
				if (!perso.has(k)) natifsVus.add(k);
			}
		expect(natifsVus).toContain('Mets au féminin : heureux → heureuses');
		expect(natifsVus).toContain('Mets au féminin : heureux → heureuse');
	});
});

/* ---------- Précision du 23/12 : pas de question des listes à deux réponses ---------- */

describe('précision du 23/12 — une question venue des listes n’a jamais deux réponses', () => {
	it('dans les deux leçons, « Mets au féminin : gris → @ » et ses semblables ne sont plus posées', () => {
		const sansMarque = [COURAGEUX, GRIS, JALOUX, MAUVAIS];
		poserListe([...sansMarque, HIBOU, BON]);
		const sources = formesDe(sansMarque.map((m) => m.formes));
		const reponses = new Map<string, Set<string>>();
		const noter = (ex: Exercise): void => {
			const t = lire(ex);
			if (!sources.has(nfc(t.source))) return;
			const q = `${t.consigne} : ${nfc(t.source)}`;
			reponses.set(q, (reponses.get(q) ?? new Set()).add(nfc(t.answer)));
		};
		for (const opts of MODES) {
			tirages(REGULIERS, opts, 2000).forEach(noter);
			for (let g = 1; g <= 80; g++) (serie(IRREGULIERS, 10, opts, g) ?? []).forEach(noter);
		}
		const doubles = [...reponses].filter(([, r]) => r.size > 1).map(([q, r]) => `${q} → ${[...r]}`);
		expect(doubles).toEqual([]);
		for (const m of sansMarque)
			expect(reponses.has(`${C_FEMININ} : ${m.mot}`), `« Mets au féminin : ${m.mot} »`).toBe(false);
		// Témoins : les questions « singulier » sont bien posées, dans chaque leçon.
		expect([...reponses.keys()]).toEqual(
			expect.arrayContaining([
				'Mets au féminin singulier : gris',
				'Mets au féminin singulier : mauvais',
				'Mets au féminin singulier : jaloux',
				'Mets au féminin singulier : courageux',
			]),
		);
	});
});

/* ---------- Critère 13 : « élève → élève » n'entre nulle part ---------- */

describe('critère 13 — une cible identique à la source n’entre dans aucune des deux leçons', () => {
	/** Les exercices identiques (NFC) parmi ceux des deux leçons, tirages et séries. */
	function identiques(): string[] {
		const exos: Exercise[] = [];
		for (const opts of MODES) {
			exos.push(...tirages(REGULIERS, opts, 1500));
			exos.push(...tirages(IRREGULIERS, opts, 500));
			for (let g = 1; g <= 60; g++) exos.push(...(serie(IRREGULIERS, 10, opts, g) ?? []));
		}
		return [
			...new Set(
				exos
					.map(lire)
					.filter((t) => !nonTriviale(t))
					.map(cle),
			),
		];
	}

	it('« élève » saisi par le store (NFC) : jamais « élève → élève »', () => {
		poserListe([ELEVE, HIBOU, BON]);
		expect(identiques()).toEqual([]);
	});

	it('« élève » aux accents décomposés d’un côté seulement : jamais « élève → élève »', () => {
		poserListe([HIBOU, BON]);
		poserEleveDecompose();
		expect(identiques()).toEqual([]);
	});

	// Garde contre un filtre trop large : l'épicène garde son pluriel régulier.
	it('« élève → élèves » reste une transformation de la leçon des réguliers', () => {
		poserEleveDecompose();
		const vues = new Set(tirages(REGULIERS, SAISIE, 2000).map((ex) => cle(lire(ex))));
		expect(vues).toContain('pluriel : élève → élèves');
	});
});

/* ---------- fr-accords-cm1 : ignore le profil ---------- */

describe('fr-accords-cm1 — banque prédéfinie pure, mots des listes ignorés', () => {
	it('tirages et séries ne contiennent que la banque CM1', () => {
		poserListe([BLANC, LAPIN, HIBOU, BON, CHER, GRIS, JALOUX]);
		const deLaLecon = new Set(NATIVES_CM1.map(enonce));
		const vraies = formesDe(ACCORDS_CM1);
		const intrus = new Set<string>();
		for (const opts of MODES) {
			const exos = [
				...tirages('fr-accords-cm1', opts, 1500),
				...(serie('fr-accords-cm1', 8, opts, 1) ?? []),
			];
			for (const ex of exos) {
				const k = enonce(lire(ex));
				if (!deLaLecon.has(k)) intrus.add(k);
				if (ex.type === 'qcm')
					for (const c of ex.choices) if (!vraies.has(nfc(c))) intrus.add(`choix ${c}`);
			}
		}
		expect([...intrus]).toEqual([]);
	});
});
