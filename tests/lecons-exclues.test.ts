/* ============================================================
   #821 — « Ne plus proposer » une leçon : la LOGIQUE (critères 2 à 5 et 7 à 16).

   Tests écrits AVANT l'implémentation, depuis les critères numérotés de l'issue (numéros
   dans les noms). Attendus dérivés des critères, jamais du code.

   Chaque assertion d'ABSENCE a son témoin : la même leçon, dans le même montage, est bien
   proposée tant qu'elle n'est pas exclue. Sans lui, un montage où la leçon n'aurait jamais
   été servie passerait à vide.

   Hors de ce fichier (→ Playwright) : critères 1 et 6 (l'écran de l'encadrant), et le
   câblage du sprint, qui vit dans `ui/sprint.ts` (critère 12 : `sansExclues` n'est PAS
   appliqué à un favori ; bilan et programme du jour servent la leçon).
   ============================================================ */
import { afterEach, beforeEach, describe, it, expect, vi } from 'vitest';
import {
	LECONS_EXCLUES_KEY,
	chargerLeconsExclues,
	chargerLeconsExcluesFor,
} from '../src/core/lecons-exclues';
import { fragilesSprint } from '../src/core/appoint-sprint';
import {
	getAllLessons,
	getLessonById,
	getLessonsByCategory,
	getLessonsBySubject,
	type SchoolLevel,
	type SubjectId,
} from '../src/core/catalog';
import { revisionProfil } from '../src/core/encadrant-stats';
import { ERREURS_KEY, journaliserErreur } from '../src/core/erreurs-journal';
import { leconAvant, leconAvantJouee, leconPrerequise } from '../src/core/etayage';
import {
	leconDuJour,
	leconSuivante,
	sequenceLeconDuJour,
	tourMatiereFait,
} from '../src/core/lecon-du-jour';
import { ordreLecons } from '../src/core/ordre';
import { loadOrtho } from '../src/core/orthographe/store';
import type { EtatRevision } from '../src/core/orthographe/types';
import {
	activeProfile,
	addProfile,
	exclureLeconFor,
	exportProfiles,
	importProfiles,
	initProfiles,
	listProfiles,
	setActiveProfile,
	setNiveauMatiere,
	setNiveauReference,
	setNiveauReferenceFor,
	touchActiveProfile,
} from '../src/core/profiles';
import {
	LESSON_FIRST_SEEN_KEY,
	LESSON_REPORT_KEY,
	LESSON_REVISION_KEY,
	LESSON_STATS_KEY,
	REVISION_FILE_KEY,
	STARS_KEY,
	XP_KEY,
	addXP,
	countDusSeance,
	loadCartesBrutes,
	loadLessonRevisions,
	loadLessonRevisionsBasNiveau,
	loadLessonStats,
	mettreEnAttenteFor,
	promouvoirEntreesEnAttente,
	recordEssaiLecon,
	recordLessonResult,
	recordLessonStats,
} from '../src/core/progress';
import { selectDueGroups } from '../src/core/revision-select';
import { revoirActives, toggleRevoirFor } from '../src/core/revoir-file';
import {
	CHALLENGES,
	challengeContext,
	evaluateTrophies,
	getGoal,
	loadTrophies,
	trophiesVisibles,
	weakLessons,
} from '../src/core/rewards';
import { sansExclues } from '../src/core/sprint-scope';
import {
	lsGet,
	lsGetItemRaw,
	lsGetRaw,
	lsSet,
	lsSetRaw,
	setOnDataWrite,
} from '../src/core/storage';

const JOUR = 86_400_000;
const T = new Date(2026, 5, 3, 9, 0).getTime(); // 3 juin : hors de toute saison à trophée

/* Enfant de CM1 par défaut : c'est le cas réel (chiffres romains), et le seul qui ouvre
   l'entretien et l'appoint de la classe précédente. */
const ROMAINS = 'num-chiffres-romains'; // CM1 seule
const COMPARER = 'num-comparer'; // CE2 ET CM1
const DIV = 'math-division-euclidienne'; // CM1 seule, a TABLES et RESTE pour prérequis
const TABLES = 'math-tables-multiplication'; // CE2 seule, prérequis de DIV
const RESTE = 'math-div-reste'; // CE2 seule, prérequis de DIV
const COMPLEMENTS = 'math-complements'; // CE2 seules, prérequis de rien
const DOUBLES = 'math-doubles';
const M1 = ordreLecons('math', 'cm1');

beforeEach(() => {
	vi.useFakeTimers({ toFake: ['Date'] });
	vi.setSystemTime(T);
	localStorage.clear();
	setOnDataWrite(touchActiveProfile);
	initProfiles();
	setNiveauReference('cm1');
});
afterEach(() => {
	vi.useRealTimers();
});

/* ---------- Montages ---------- */
const moi = (): string => activeProfile().uuid;
const exclure = (id: string, uuid = moi()): void => exclureLeconFor(uuid, id, true);
const retablir = (id: string, uuid = moi()): void => exclureLeconFor(uuid, id, false);
const profil = (uuid: string) => listProfiles().find((p) => p.uuid === uuid)!;

const due = (jours = 2, palier = 1): EtatRevision => ({
	palier,
	prochaineRevision: T - jours * JOUR,
	reussites: palier,
	dernierTest: T - (jours + 3) * JOUR,
});
/** Acquise, testée il y a plus d'un an : seul le contrôle annuel (#689) la fait revenir. */
const acquiseAControler = (): EtatRevision => ({
	palier: 6,
	prochaineRevision: T - 5 * JOUR,
	reussites: 6,
	dernierTest: T - 370 * JOUR,
});
const poserRevisions = (cartes: Record<string, EtatRevision>, uuid = moi()): void =>
	lsSetRaw(`${uuid}/${LESSON_REVISION_KEY}`, JSON.stringify(cartes));

/** Ce que la SÉANCE de révision sert vraiment (même appel que `ui/revision.ts`). */
const servies = (plafond = 24): string[] =>
	selectDueGroups(
		loadOrtho(),
		loadLessonRevisions(),
		T,
		plafond,
		loadLessonRevisionsBasNiveau(),
	).flatMap((g) => g.items.map((it) => it.id));
/** Ce que l'accueil ANNONCE. */
const annonce = (plafond = 24): number => countDusSeance(loadOrtho(), T, plafond);
/** Entrées de l'espace encadrant, en clés `id@niveau`. */
const suivies = (uuid = moi()): string[] =>
	revisionProfil(profil(uuid), T)
		.parUrgence.map((e) => e.cle)
		.sort();

const fil = (): string[] => sequenceLeconDuJour(undefined, undefined, T).map((l) => l.id);
/** Tout ce que l'enfant atteint par la carte puis « voir une autre leçon », en un tour et plus. */
function parcoursAutreLecon(): Set<string> {
	const vus = new Set<string>();
	let l = leconDuJour(undefined, undefined, T);
	for (let i = 0; l && i < 200; i++) {
		vus.add(l.id);
		l = leconSuivante(l.id, undefined, undefined, T);
	}
	return vus;
}
/** Étoiles posées à la main (historique antérieur, non daté). */
function etoiler(ids: string[], niveau: SchoolLevel): void {
	const s = lsGet(STARS_KEY, {}) as Record<string, number>;
	for (const id of ids) s[`${id}@${niveau}`] = 1;
	lsSet(STARS_KEY, s);
}
/** Travailler sans franchir : une leçon CE2 seule s'écrit sous `@ce2` même en CM1. */
const travailler = (id: string, ok: number, total = 10): void =>
	recordLessonStats({ [id]: { ok, total } }, 'sprint');
const mathsSeules = (): void => setNiveauMatiere('francais', 'cp'); // aucune leçon au CP

const idsMatiere = (s: SubjectId, lv: SchoolLevel): string[] =>
	getLessonsBySubject(s, lv).map((l) => l.id);
const franchir = (ids: string[]): void => {
	for (const id of ids) recordEssaiLecon(id, 100, T);
};
const sauf = (ids: string[], ...exclus: string[]): string[] =>
	ids.filter((id) => !exclus.includes(id));
const tours = (): string[] =>
	(loadTrophies() as string[]).filter((id) => id.startsWith('tour-')).sort();

describe('#821 — prémisses du catalogue', () => {
	it('les leçons choisies existent aux classes supposées', () => {
		const niveaux = (id: string) => getLessonById(id)?.levels;
		expect(niveaux(ROMAINS)).toEqual(['cm1']);
		expect(niveaux(DIV)).toEqual(['cm1']);
		expect(niveaux(COMPARER)).toEqual(['ce2', 'cm1']);
		for (const id of [TABLES, RESTE, COMPLEMENTS, DOUBLES]) expect(niveaux(id)).toEqual(['ce2']);
	});
});

describe('#821 — le réglage lui-même', () => {
	it('profil neuf : aucune exclusion', () => {
		expect(chargerLeconsExclues()).toEqual(new Set());
		expect(chargerLeconsExcluesFor(moi())).toEqual(new Set());
	});

	it('exclure puis rétablir, sur ids nus ; les deux lectures concordent', () => {
		exclure(ROMAINS);
		exclure(COMPARER);
		expect(chargerLeconsExclues()).toEqual(new Set([ROMAINS, COMPARER]));
		expect(chargerLeconsExcluesFor(moi())).toEqual(new Set([ROMAINS, COMPARER]));
		retablir(ROMAINS);
		expect(chargerLeconsExclues()).toEqual(new Set([COMPARER]));
	});

	it('idempotent : exclure deux fois se rétablit en une ; rétablir une leçon non exclue ne fait rien', () => {
		exclure(ROMAINS);
		exclure(ROMAINS);
		retablir(COMPARER);
		expect(chargerLeconsExclues()).toEqual(new Set([ROMAINS]));
		retablir(ROMAINS);
		expect(chargerLeconsExclues()).toEqual(new Set());
	});

	it('la clé est celle du contrat, rangée sous le profil (donc exportée, et supprimée avec lui)', () => {
		expect(LECONS_EXCLUES_KEY).toBe('ludaskia_leconsExclues');
		exclure(ROMAINS);
		expect(lsGetItemRaw(`${moi()}/ludaskia_leconsExclues`)).toContain(ROMAINS);
	});

	it.each([
		['JSON cassé', '{pas du json'],
		['null', 'null'],
		['nombre', '42'],
		['chaîne', `"${ROMAINS}"`],
		['tableau sans aucun id', '[null, 3, {}, [], true]'],
	])('donnée importée malformée (%s) : aucune exclusion, et rien ne casse', (_nom, brut) => {
		poserRevisions({ [`${ROMAINS}@cm1`]: due() });
		lsSetRaw(`${moi()}/${LECONS_EXCLUES_KEY}`, brut);
		expect(chargerLeconsExclues()).toEqual(new Set());
		expect(chargerLeconsExcluesFor(moi())).toEqual(new Set());
		expect(servies()).toEqual([ROMAINS]);
		expect(suivies()).toEqual([`${ROMAINS}@cm1`]);
		// Et le réglage se répare : exclure par-dessus une donnée illisible fonctionne.
		exclure(ROMAINS);
		expect(chargerLeconsExclues()).toEqual(new Set([ROMAINS]));
	});
});

describe('#821 critère 2 — plus en révision', () => {
	it('critère 2 : échéance normale', () => {
		poserRevisions({ [`${ROMAINS}@cm1`]: due(9), [`${DIV}@cm1`]: due() });
		expect(servies().sort()).toEqual([DIV, ROMAINS].sort()); // témoin
		exclure(ROMAINS);
		expect(servies()).toEqual([DIV]);
		expect(annonce()).toBe(1);
		expect(suivies()).toEqual([`${DIV}@cm1`]);
	});

	it('critère 2 : entretien de la classe précédente', () => {
		poserRevisions({ [`${TABLES}@ce2`]: due(90), [`${RESTE}@ce2`]: due(90) });
		expect(servies().sort()).toEqual([RESTE, TABLES].sort()); // témoin
		exclure(TABLES);
		expect(servies()).toEqual([RESTE]);
		expect(loadLessonRevisionsBasNiveau().map((e) => e.lessonId)).toEqual([RESTE]);
		expect(suivies()).toEqual([`${RESTE}@ce2`]);
	});

	it('critère 2 : contrôle annuel d’une leçon acquise, classe suivie et classe précédente', () => {
		poserRevisions({
			[`${ROMAINS}@cm1`]: acquiseAControler(),
			[`${TABLES}@ce2`]: acquiseAControler(),
			[`${DIV}@cm1`]: acquiseAControler(),
		});
		expect(servies().sort()).toEqual([DIV, ROMAINS, TABLES].sort()); // témoin
		expect(revisionProfil(activeProfile(), T).enControle).toBe(3);
		exclure(ROMAINS);
		exclure(TABLES);
		expect(servies()).toEqual([DIV]);
		expect(annonce()).toBe(1);
		expect(revisionProfil(activeProfile(), T).enControle).toBe(1);
	});

	it('critères 2 et 8 : une leçon due en CE2 ET en CM1 disparaît des deux, et le reste quand la classe change', () => {
		poserRevisions({
			[`${COMPARER}@cm1`]: due(),
			[`${COMPARER}@ce2`]: due(60),
			[`${DIV}@cm1`]: due(),
			[`${TABLES}@ce2`]: due(),
		});
		expect(servies().filter((id) => id === COMPARER)).toHaveLength(2); // témoin
		exclure(COMPARER);
		expect(servies().sort()).toEqual([DIV, TABLES].sort());
		expect(suivies()).toEqual([`${DIV}@cm1`, `${TABLES}@ce2`].sort());
		setNiveauReference('ce2');
		expect(servies()).toEqual([TABLES]);
		expect(suivies()).toEqual([`${TABLES}@ce2`]);
	});

	it('critère 2 : les compteurs de l’encadrant suivent (total, dus, groupes, paliers)', () => {
		poserRevisions({ [`${ROMAINS}@cm1`]: due(), [`${DIV}@cm1`]: due() });
		expect(revisionProfil(activeProfile(), T)).toMatchObject({ total: 2, dues: 2, enRotation: 2 });
		exclure(ROMAINS);
		const r = revisionProfil(activeProfile(), T);
		expect(r).toMatchObject({ total: 1, dues: 1, enRotation: 1 });
		for (const vue of [r.groupes, r.parPalier])
			expect(vue.flatMap((g) => g.entrees.map((e) => e.cle))).toEqual([`${DIV}@cm1`]);
	});
});

describe('#821 critère 2 — file d’attente des leçons déclarées « vues en classe » (#690)', () => {
	const attente = (): string[] =>
		Object.keys(
			(
				lsGetRaw(`${moi()}/${REVISION_FILE_KEY}`, { attente: {} }) as {
					attente: Record<string, number>;
				}
			).attente,
		).sort();
	const enRotation = (): string[] =>
		Object.keys(loadLessonRevisions())
			.filter((id) => loadLessonRevisions()[id].prochaineRevision != null)
			.sort();
	const [A, B, C] = [DIV, COMPARER, 'math-ordre-grandeur-produit'];

	it('l’exclue n’est pas promue et ne mange pas le budget des autres', () => {
		// Plafond 6 : budget de 2 entrées par semaine. L'exclue est la PREMIÈRE de la file.
		mettreEnAttenteFor(moi(), [`${ROMAINS}@cm1`], T - 5 * JOUR);
		mettreEnAttenteFor(moi(), [`${A}@cm1`], T - 4 * JOUR);
		mettreEnAttenteFor(moi(), [`${B}@cm1`], T - 3 * JOUR);
		mettreEnAttenteFor(moi(), [`${C}@cm1`], T - 2 * JOUR);
		exclure(ROMAINS);
		expect(promouvoirEntreesEnAttente(moi(), T, 6)).toBe(2);
		expect(enRotation()).toEqual([A, B].sort());
		expect(attente()).toEqual([`${ROMAINS}@cm1`, `${C}@cm1`].sort());
	});

	it('témoin : sans exclusion, la même file promeut l’exclue d’abord', () => {
		mettreEnAttenteFor(moi(), [`${ROMAINS}@cm1`], T - 5 * JOUR);
		mettreEnAttenteFor(moi(), [`${A}@cm1`], T - 4 * JOUR);
		mettreEnAttenteFor(moi(), [`${B}@cm1`], T - 3 * JOUR);
		expect(promouvoirEntreesEnAttente(moi(), T, 6)).toBe(2);
		expect(enRotation()).toEqual([ROMAINS, A].sort());
	});

	it('le slot réservé (plus de 4 semaines d’attente, budget épuisé) ne va pas à l’exclue', () => {
		// Budget de 2 épuisé par deux rencontres réelles cette semaine.
		lsSet(LESSON_FIRST_SEEN_KEY, { 'x@cm1': T - JOUR, 'y@cm1': T - JOUR });
		mettreEnAttenteFor(moi(), [`${ROMAINS}@cm1`], T - 60 * JOUR);
		mettreEnAttenteFor(moi(), [`${A}@cm1`], T - 40 * JOUR);
		exclure(ROMAINS);
		expect(promouvoirEntreesEnAttente(moi(), T, 6)).toBe(1);
		expect(enRotation()).toEqual([A]);
		expect(attente()).toEqual([`${ROMAINS}@cm1`]);
	});

	it('seule dans la file : rien n’est promu ; rétablie, elle entre (critère 7)', () => {
		mettreEnAttenteFor(moi(), [`${ROMAINS}@cm1`], T - 60 * JOUR);
		exclure(ROMAINS);
		expect(promouvoirEntreesEnAttente(moi(), T, 24)).toBe(0);
		expect(attente()).toEqual([`${ROMAINS}@cm1`]);
		retablir(ROMAINS);
		expect(promouvoirEntreesEnAttente(moi(), T, 24)).toBe(1);
		expect(enRotation()).toEqual([ROMAINS]);
	});

	it('les exclusions lues sont celles du profil DÉSIGNÉ, pas de l’actif (critère 13)', () => {
		const autre = addProfile('Autre', undefined, { activer: false }).uuid;
		mettreEnAttenteFor(autre, [`${ROMAINS}@cm1`], T - 5 * JOUR);
		exclure(ROMAINS); // profil actif seulement
		expect(promouvoirEntreesEnAttente(autre, T, 24)).toBe(1);

		mettreEnAttenteFor(autre, [`${DIV}@cm1`], T - 5 * JOUR);
		exclure(DIV, autre);
		expect(promouvoirEntreesEnAttente(autre, T, 24)).toBe(0);
	});
});

describe('#821 critère 3 — plus dans le sprint', () => {
	it('critère 3 : appoint de la classe précédente, en sprint « tout », par matière et par catégorie', () => {
		travailler(TABLES, 4);
		travailler(DOUBLES, 4);
		const filtres = [
			{},
			{ subject: 'math' as const },
			{ category: getLessonById(TABLES)!.category },
		];
		const tires = (f: (typeof filtres)[number]) =>
			fragilesSprint(f, loadCartesBrutes()).map((l) => l.id);
		for (const f of filtres) expect(tires(f)).toContain(TABLES); // témoin
		exclure(TABLES);
		for (const f of filtres) expect(tires(f)).not.toContain(TABLES);
		expect(tires({})).toEqual([DOUBLES]);
	});

	it('critère 3 : sansExclues retire les exclues du pool, dans l’ordre, sans muter l’entrée', () => {
		const pool = [DIV, COMPARER, TABLES].map((id) => getLessonById(id)!);
		expect(sansExclues(pool)).toEqual(pool); // critère 16
		exclure(COMPARER);
		expect(sansExclues(pool).map((l) => l.id)).toEqual([DIV, TABLES]);
		expect(pool).toHaveLength(3);
		expect(sansExclues([])).toEqual([]);
	});

	it('critère 3 : sansExclues suit l’ensemble fourni plutôt que le profil actif', () => {
		const pool = [DIV, COMPARER].map((id) => getLessonById(id)!);
		exclure(COMPARER);
		expect(sansExclues(pool, new Set([DIV])).map((l) => l.id)).toEqual([COMPARER]);
		expect(sansExclues(pool, new Set())).toEqual(pool);
	});
});

describe('#821 critère 4 — plus dans « Ta prochaine leçon »', () => {
	it('critère 4 : exclue en tête de fil, la suivante prend sa place ; « voir une autre leçon » ne la rend jamais', () => {
		const tete = fil()[0];
		const avant = fil();
		expect(parcoursAutreLecon()).toContain(tete); // témoin
		exclure(tete);
		expect(fil()).not.toContain(tete);
		expect(leconDuJour(undefined, undefined, T)).not.toBeNull();
		expect([...parcoursAutreLecon()].sort()).toEqual(sauf(avant, tete).sort());
		// Repartir de l'exclue elle-même (carte restée affichée) mène ailleurs.
		expect(leconSuivante(tete, undefined, undefined, T)?.id).toBe(fil()[0]);
	});

	it('critère 4 : au milieu du fil, seule l’exclue disparaît', () => {
		mathsSeules();
		expect(fil()).toEqual(M1); // témoin
		exclure(COMPARER);
		expect(fil()).toEqual(sauf(M1, COMPARER));
	});

	it('critère 4 : comme prérequis de la tête, elle cède la place à l’autre prérequis, puis à la tête', () => {
		mathsSeules();
		etoiler(M1.slice(0, M1.indexOf(DIV)), 'cm1');
		travailler(TABLES, 2);
		travailler(RESTE, 4);
		expect(fil().slice(0, 3)).toEqual([TABLES, RESTE, DIV]); // témoin
		exclure(TABLES);
		expect(fil().slice(0, 2)).toEqual([RESTE, DIV]);
		exclure(RESTE);
		// Plus de prérequis : elles ne reviennent pas non plus par la porte de l'appoint.
		expect(fil()[0]).toBe(DIV);
		expect(fil()).toEqual(sauf(fil(), TABLES, RESTE));
	});

	it('critère 4 : comme appoint, la fragile suivante la remplace, puis plus rien', () => {
		mathsSeules();
		etoiler(M1.slice(0, 3), 'cm1');
		travailler(COMPLEMENTS, 2); // la plus fragile
		travailler(DOUBLES, 5);
		expect(fil()[0]).toBe(COMPLEMENTS); // témoin
		exclure(COMPLEMENTS);
		expect(fil()[0]).toBe(DOUBLES);
		exclure(DOUBLES);
		expect(fil()).toEqual(M1.slice(3));
	});

	it('critère 4 : quand tout ce qui reste est mis de côté, le repli ne ramène pas l’exclue', () => {
		mathsSeules();
		etoiler(sauf(M1, ROMAINS, DIV), 'cm1');
		for (const id of [ROMAINS, DIV]) {
			recordEssaiLecon(id, 20, T - JOUR);
			recordEssaiLecon(id, 20, T);
		}
		expect(fil().sort()).toEqual([DIV, ROMAINS].sort()); // témoin du repli (#485)
		exclure(ROMAINS);
		expect(fil()).toEqual([DIV]);
	});

	it('critères 4 et 5 : s’il ne reste que l’exclue, le fil est vide (programme terminé)', () => {
		mathsSeules();
		etoiler(sauf(M1, ROMAINS), 'cm1');
		expect(fil()).toEqual([ROMAINS]); // témoin
		exclure(ROMAINS);
		expect(leconDuJour(undefined, undefined, T)).toBeNull();
		expect(leconSuivante(ROMAINS, undefined, undefined, T)).toBeNull();
	});

	it('critères 4 et 8 : exclue depuis le CM1, elle l’est aussi du fil de CE2', () => {
		exclure(COMPARER);
		setNiveauReference('ce2');
		expect(idsMatiere('math', 'ce2')).toContain(COMPARER);
		expect(fil().length).toBeGreaterThan(10);
		expect(fil()).not.toContain(COMPARER);
	});
});

describe('#821 critères 5, 14 et 15 — le diplôme de fin de matière', () => {
	it('critère 5 : toutes les autres leçons franchies, exclure la dernière fait le tour et donne le diplôme', () => {
		franchir(sauf(idsMatiere('math', 'cm1'), ROMAINS));
		expect(tourMatiereFait('math')).toBe(false); // témoin
		evaluateTrophies();
		expect(tours()).toEqual([]);
		exclure(ROMAINS);
		expect(tourMatiereFait('math')).toBe(true);
		expect(tourMatiereFait('francais')).toBe(false);
		expect(evaluateTrophies().map((t) => t.id)).toContain('tour-math-cm1');
		expect(tours()).toEqual(['tour-math-cm1']);
	});

	it('critère 5 : une seule AUTRE leçon non franchie suffit à retenir le diplôme', () => {
		franchir(sauf(idsMatiere('math', 'cm1'), ROMAINS, DIV));
		exclure(ROMAINS);
		expect(tourMatiereFait('math')).toBe(false);
		franchir([DIV]);
		expect(tourMatiereFait('math')).toBe(true);
	});

	it('critères 5 et 8 : une leçon des deux classes exclue ne compte ni en CM1 ni en CE2', () => {
		exclure(COMPARER);
		for (const lv of ['cm1', 'ce2'] as const) {
			setNiveauReference(lv);
			franchir(sauf(idsMatiere('math', lv), COMPARER));
			expect(tourMatiereFait('math')).toBe(true);
		}
	});

	it('critère 14 : une matière entièrement exclue ne donne pas le diplôme, même tout franchi', () => {
		franchir(idsMatiere('francais', 'cm1')); // témoin : le français, lui, va au bout
		for (const id of idsMatiere('math', 'cm1')) exclure(id);
		expect(tourMatiereFait('math')).toBe(false);
		evaluateTrophies();
		expect(tours()).toEqual(['tour-francais-cm1']);
		franchir(idsMatiere('math', 'cm1'));
		expect(tourMatiereFait('math')).toBe(false);
	});

	it('critère 14, au bord : une seule leçon non exclue, franchie, suffit au tour', () => {
		for (const id of sauf(idsMatiere('math', 'cm1'), DIV)) exclure(id);
		expect(tourMatiereFait('math')).toBe(false);
		franchir([DIV]);
		expect(tourMatiereFait('math')).toBe(true);
	});

	it('critère 15 : rétablir après le diplôme ne le retire pas, et il n’est pas fêté deux fois', () => {
		franchir(sauf(idsMatiere('math', 'cm1'), ROMAINS));
		exclure(ROMAINS);
		evaluateTrophies();
		expect(tours()).toEqual(['tour-math-cm1']); // témoin
		retablir(ROMAINS);
		expect(tourMatiereFait('math')).toBe(false); // la leçon est de nouveau à faire…
		evaluateTrophies();
		expect(tours()).toEqual(['tour-math-cm1']); // …mais le diplôme reste
		expect(trophiesVisibles().map((t) => t.id)).toContain('tour-math-cm1');
		exclure(ROMAINS);
		expect(evaluateTrophies().map((t) => t.id)).not.toContain('tour-math-cm1');
	});
});

describe('#821 critère 7 — rétablir rend le palier d’avant', () => {
	it('critère 7 : la carte stockée ne bouge pas, et l’état revient à l’identique aux deux classes', () => {
		const cartes = {
			[`${COMPARER}@cm1`]: due(3, 4),
			[`${COMPARER}@ce2`]: acquiseAControler(),
			[`${DIV}@cm1`]: due(),
		};
		poserRevisions(cartes);
		const vues = () => [loadLessonRevisions(), loadLessonRevisionsBasNiveau(), suivies()];
		const avant = vues();
		exclure(COMPARER);
		expect(vues()).not.toEqual(avant); // témoin : l'exclusion agit
		expect(lsGet(LESSON_REVISION_KEY, {})).toEqual(cartes);
		retablir(COMPARER);
		expect(vues()).toEqual(avant);
		expect(loadLessonRevisions()[COMPARER].palier).toBe(4);
	});

	it('critère 7 : une AUTRE leçon jouée pendant l’exclusion n’efface pas l’état de l’exclue', () => {
		// Piège : réenregistrer la vue filtrée perdrait l'état de l'exclue pour toujours.
		poserRevisions({ [`${ROMAINS}@cm1`]: due(3, 4) });
		exclure(ROMAINS);
		travailler(DIV, 9);
		initProfiles(); // réactivation du profil : migrations et promotions comprises
		expect(Object.keys(loadLessonRevisions())).toEqual([DIV]); // témoin
		retablir(ROMAINS);
		expect(loadLessonRevisions()[ROMAINS]).toEqual(due(3, 4));
	});
});

describe('#821 critère 8 — export / import', () => {
	it('critère 8 : l’exclusion survit à un aller-retour vers un appareil vierge', () => {
		const uuid = moi();
		poserRevisions({ [`${ROMAINS}@cm1`]: due(), [`${DIV}@cm1`]: due() });
		exclure(ROMAINS);
		const fichier: unknown = JSON.parse(JSON.stringify(exportProfiles([uuid])));
		localStorage.clear();
		initProfiles();
		expect(chargerLeconsExcluesFor(uuid)).toEqual(new Set()); // témoin : appareil vierge
		importProfiles(fichier);
		expect(chargerLeconsExcluesFor(uuid)).toEqual(new Set([ROMAINS]));
		setActiveProfile(uuid);
		expect(servies()).toEqual([DIV]);
	});

	it.each([
		['exclure', true],
		['rétablir', false],
	])(
		'critère 8 : %s date le profil, donc une sauvegarde antérieure ne l’écrase pas',
		(_n, exclue) => {
			const uuid = moi();
			const temoin = addProfile('Fratrie', undefined, { activer: false }).uuid;
			if (!exclue) exclure(ROMAINS);
			const ancienne: unknown = JSON.parse(JSON.stringify(exportProfiles([uuid])));
			vi.setSystemTime(T + JOUR);
			exclureLeconFor(uuid, ROMAINS, exclue);
			expect(profil(uuid).updatedAt).toBe(T + JOUR);
			expect(profil(temoin).updatedAt).toBe(T); // critère 13
			importProfiles(ancienne);
			expect(chargerLeconsExcluesFor(uuid).has(ROMAINS)).toBe(exclue);
		},
	);
});

describe('#821 critère 9 — annoncé = proposé', () => {
	const ACTIFS = [ROMAINS, COMPARER, DIV, 'math-ordre-grandeur-produit'];
	const BAS = [TABLES, RESTE, COMPLEMENTS, DOUBLES, 'math-moities'];
	const etats = (): Record<string, EtatRevision> => {
		const out: Record<string, EtatRevision> = {};
		ACTIFS.forEach((id, i) => (out[`${id}@cm1`] = i === 3 ? acquiseAControler() : due(i + 1)));
		BAS.forEach((id, i) => (out[`${id}@ce2`] = i === 4 ? acquiseAControler() : due(50 + i)));
		out[`${COMPARER}@ce2`] = due(80); // la même leçon, due aux DEUX classes
		return out;
	};

	it('critère 9 : pour tout sous-ensemble exclu et tout plafond, l’annonce est la séance d’un profil qui n’aurait jamais eu ces leçons', () => {
		const tous = [...ACTIFS, ...BAS];
		const exclus = new Set<string>();
		let nonVides = 0;
		for (let masque = 0; masque < 1 << tous.length; masque++) {
			tous.forEach((id, i) => {
				const doit = !!(masque & (1 << i));
				if (doit === exclus.has(id)) return;
				if (doit) exclus.add(id);
				else exclus.delete(id);
				exclureLeconFor(moi(), id, doit);
			});
			poserRevisions(etats());
			const obtenu = [6, 24].map((p) => ({ n: annonce(p), ids: servies(p) }));
			for (const [i, p] of [6, 24].entries()) {
				expect(Math.min(obtenu[i].n, p)).toBe(obtenu[i].ids.length);
				expect(obtenu[i].ids.filter((id) => exclus.has(id))).toEqual([]);
				if (p === 24 && obtenu[i].ids.length > 0) nonVides++;
			}
			// Référence : les mêmes exclusions, mais les états retirés À LA MAIN du stockage.
			poserRevisions(
				Object.fromEntries(Object.entries(etats()).filter(([k]) => !exclus.has(k.split('@')[0]))),
			);
			expect(obtenu).toEqual([6, 24].map((p) => ({ n: annonce(p), ids: servies(p) })));
		}
		// Témoin : au plafond 24, la séance n’est vide que si TOUT est exclu (au plafond 6, la
		// dose d’entretien est nulle, donc une file sans rien de la classe suivie l’est aussi).
		expect(nonVides).toBe((1 << tous.length) - 1);
	});
});

describe('#821 critères 10 à 12 — ce que l’exclusion ne touche pas', () => {
	const CLES = [
		STARS_KEY,
		XP_KEY,
		LESSON_STATS_KEY,
		LESSON_FIRST_SEEN_KEY,
		LESSON_REPORT_KEY,
		LESSON_REVISION_KEY,
		ERREURS_KEY,
	];
	const photo = () => CLES.map((k) => lsGetItemRaw(`${moi()}/${k}`));

	it('critère 10 : étoiles, XP, statistiques, journal d’erreurs et états restent identiques, à l’octet', () => {
		recordLessonResult(ROMAINS, true);
		travailler(ROMAINS, 6);
		recordEssaiLecon(ROMAINS, 60, T);
		addXP(50);
		journaliserErreur({
			lessonId: ROMAINS,
			mode: 'lecon',
			question: 'Écris 4 en chiffres romains',
			donnee: 'IIII',
			attendue: 'IV',
		});
		const avant = photo();
		for (const v of avant) expect(v).not.toBeNull(); // témoin : chaque carte est remplie
		exclure(ROMAINS);
		expect(photo()).toEqual(avant);
		retablir(ROMAINS);
		expect(photo()).toEqual(avant);
	});

	it('critère 11 : rejouée, elle enregistre le travail, reste exclue et ne revient nulle part', () => {
		mathsSeules();
		exclure(ROMAINS);
		travailler(ROMAINS, 5);
		recordEssaiLecon(ROMAINS, 50, T);
		recordLessonResult(ROMAINS, true);
		expect(loadLessonStats()[ROMAINS].questions).toBe(10);
		expect(chargerLeconsExclues()).toEqual(new Set([ROMAINS]));
		vi.setSystemTime(T + 10 * JOUR); // sa première échéance (J+1) est dépassée
		initProfiles();
		expect(chargerLeconsExclues()).toEqual(new Set([ROMAINS]));
		expect(countDusSeance(loadOrtho(), T + 10 * JOUR, 24)).toBe(0);
		expect(fil()).not.toContain(ROMAINS);
		retablir(ROMAINS);
		expect(countDusSeance(loadOrtho(), T + 10 * JOUR, 24)).toBe(1); // témoin
	});

	it('critère 11 : le catalogue garde la leçon', () => {
		const avant = getAllLessons().length;
		exclure(ROMAINS);
		expect(getAllLessons()).toHaveLength(avant);
		expect(idsMatiere('math', 'cm1')).toContain(ROMAINS);
	});

	it('critère 12 : épinglée « À revoir », elle est servie, qu’on l’épingle avant ou après l’exclusion', () => {
		const epingles = () => revoirActives().map((e) => e.id);
		toggleRevoirFor(moi(), ROMAINS);
		expect(epingles()).toEqual([ROMAINS]); // témoin
		exclure(ROMAINS);
		expect(epingles()).toEqual([ROMAINS]);
		exclure(DIV);
		toggleRevoirFor(moi(), DIV);
		expect(epingles()).toEqual([ROMAINS, DIV]);
	});
});

describe('#821 — défi du jour (précision du 24/12/2026)', () => {
	const remediation = CHALLENGES.find((c) => c.type === 'remediation')!;

	it('une leçon faible exclue quitte la liste, les autres restent ; rétablie, elle y revient', () => {
		travailler(ROMAINS, 3);
		travailler(DIV, 3);
		expect(weakLessons().sort()).toEqual([DIV, ROMAINS].sort()); // témoin
		exclure(ROMAINS);
		expect(weakLessons()).toEqual([DIV]);
		retablir(ROMAINS);
		expect(weakLessons().sort()).toEqual([DIV, ROMAINS].sort());
	});

	it('seule leçon faible exclue : le défi de remédiation est indisponible, puis revient', () => {
		travailler(ROMAINS, 3);
		expect(remediation.avail(challengeContext())).toBe(true); // témoin
		exclure(ROMAINS);
		expect(remediation.avail(challengeContext())).toBe(false);
		retablir(ROMAINS);
		expect(remediation.avail(challengeContext())).toBe(true);
	});

	it('sur 200 jours de défis tirés, aucun ne porte sur l’exclue', () => {
		travailler(ROMAINS, 3);
		travailler(DIV, 3);
		exclure(ROMAINS);
		const visees = new Set<string>();
		// Tirage déterministe : `Math.random` balaie [0, 1[ par un pas irrationnel.
		let n = 0;
		const alea = vi.spyOn(Math, 'random').mockImplementation(() => (++n * 0.618034) % 1);
		try {
			for (let j = 0; j < 200; j++) {
				vi.setSystemTime(T + j * JOUR);
				const g = getGoal();
				if (g.type === 'remediation') visees.add(g.lesson!);
			}
		} finally {
			alea.mockRestore();
		}
		expect([...visees]).toEqual([DIV]); // non vide : le défi a bien été tiré
	});
});

describe('#821 — panneau d’aide : une exclue n’est jamais nommée « à revoir avant »', () => {
	const SANS_CARTES = { stars: {}, stats: {}, reports: {} };
	const lecon = (id: string) => getLessonById(id)!;
	/** Les leçons de la catégorie de DIV placées AVANT elle en CM1, de la plus proche à la plus loin. */
	const precedentes = (): string[] => {
		const ids = getLessonsByCategory(lecon(DIV).category, 'cm1').map((l) => l.id);
		return ids.slice(0, ids.indexOf(DIV)).reverse();
	};

	it('prémisse : DIV a au moins deux précédentes dans sa catégorie', () => {
		expect(precedentes().length).toBeGreaterThanOrEqual(2);
	});

	it('précédente exclue : celle d’avant est nommée, de proche en proche, puis plus aucune', () => {
		const exclues = new Set<string>();
		for (const id of precedentes()) {
			expect(leconPrerequise(lecon(DIV), 'cm1', exclues)?.id).toBe(id);
			exclues.add(id);
		}
		expect(leconPrerequise(lecon(DIV), 'cm1', exclues)).toBeUndefined();
	});

	// `leconAvantJouee` est éprouvée depuis la classe suivie CE2 : la leçon est prise au-dessus.
	it.each([
		['leconAvant', (ex?: Set<string>) => leconAvant(lecon(DIV), 'cm1', 'cm1', SANS_CARTES, ex)],
		[
			'leconAvantJouee',
			(ex?: Set<string>) => leconAvantJouee(lecon(DIV), 'cm1', 'ce2', SANS_CARTES, ex),
		],
	])('%s : prérequis ouvert suivant, puis précédente de catégorie, puis rien', (_nom, nommer) => {
		const vu = (...ids: string[]) => {
			const r = nommer(new Set(ids));
			return r && [r.lesson.id, r.niveau];
		};
		const [p1, p2] = precedentes();
		expect(vu()).toEqual([TABLES, 'ce2']); // témoin
		expect(nommer()?.lesson.id).toBe(TABLES); // défaut : aucune exclusion
		expect(vu(TABLES)).toEqual([RESTE, 'ce2']);
		expect(vu(RESTE)).toEqual([TABLES, 'ce2']);
		expect(vu(TABLES, RESTE)).toEqual([p1, 'cm1']);
		expect(vu(TABLES, RESTE, p1)).toEqual([p2, 'cm1']);
		expect(vu(TABLES, RESTE, ...precedentes())).toBeUndefined();
	});

	it('la leçon JOUÉE peut être exclue sans changer ce qui est nommé', () => {
		const p1 = precedentes()[0];
		expect(leconPrerequise(lecon(DIV), 'cm1', new Set([DIV]))?.id).toBe(p1);
		const ex = new Set([DIV, TABLES, RESTE]);
		expect(leconAvant(lecon(DIV), 'cm1', 'cm1', SANS_CARTES, ex)?.lesson.id).toBe(p1);
		expect(leconAvantJouee(lecon(DIV), 'cm1', 'ce2', SANS_CARTES, ex)?.lesson.id).toBe(p1);
	});
});

describe('#821 critère 13 — étanchéité entre profils', () => {
	it('critère 13 : exclure pour un profil CONSULTÉ ne change rien au profil actif, et inversement', () => {
		const a = moi();
		const b = addProfile('Fratrie', undefined, { activer: false }).uuid;
		setNiveauReferenceFor(b, 'cm1');
		for (const u of [a, b]) poserRevisions({ [`${ROMAINS}@cm1`]: due(), [`${DIV}@cm1`]: due() }, u);
		const deux = [`${DIV}@cm1`, `${ROMAINS}@cm1`].sort();
		const filAvant = fil();

		exclure(ROMAINS, b);
		expect(moi()).toBe(a); // consulter n'active pas
		expect(chargerLeconsExclues()).toEqual(new Set());
		expect(chargerLeconsExcluesFor(b)).toEqual(new Set([ROMAINS]));
		expect(servies()).toHaveLength(2);
		expect(fil()).toEqual(filAvant);
		expect(suivies(a)).toEqual(deux);
		expect(suivies(b)).toEqual([`${DIV}@cm1`]);

		setActiveProfile(b);
		expect(servies()).toEqual([DIV]);
		expect(fil()).not.toContain(ROMAINS);
		expect(suivies(a)).toEqual(deux);
	});

	it('uuid inconnu : sans effet et sans erreur', () => {
		expect(() => exclure(ROMAINS, 'inconnu')).not.toThrow();
		expect(chargerLeconsExclues()).toEqual(new Set());
	});
});

describe('#821 critère 16 — sans exclusion, rien ne change', () => {
	it('critère 16 : après exclusion puis rétablissement, tout se comporte comme avant', () => {
		poserRevisions({ [`${COMPARER}@cm1`]: due(), [`${TABLES}@ce2`]: due() });
		etoiler(M1.slice(0, 3), 'cm1');
		travailler(COMPLEMENTS, 2);
		const etat = () => ({
			servies: servies(),
			annonce: annonce(),
			suivies: suivies(),
			fil: fil(),
			appoint: fragilesSprint({}, loadCartesBrutes()).map((l) => l.id),
			tour: tourMatiereFait('math'),
		});
		const avant = etat();
		const ids = [COMPARER, TABLES, COMPLEMENTS];
		ids.forEach((id) => exclure(id));
		const pendant = etat();
		expect(pendant.servies).toEqual([]);
		expect(pendant.appoint).toEqual([]);
		expect(pendant.fil).not.toEqual(avant.fil);
		ids.forEach((id) => retablir(id));
		expect(etat()).toEqual(avant);
	});
});
