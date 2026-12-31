/* ============================================================
   Initiation à l'algèbre (#826, tranche A) : branchement au catalogue.

   Tests écrits AVANT le code, par un auteur distinct de l'intégrateur. Sources : critère 1
   de l'issue, commentaires datés des 29 et 30/12/2026, arbitrages du 30/12 (D1 catégorie
   « Algèbre », D6 libellé de la leçon 3) ; du contrat technique, seuls les ids et les
   places dans l'ordre CM1 (§ 0, § 1).

   Fichier séparé des modules de données : il n'importe que le catalogue, donc ses échecs
   disent « pas encore branché », jamais « module introuvable ».

   Tranche B (« Je continue les dessins », `math-suite-motifs`), tests écrits AVANT son code :
   même catégorie, CM1 seul, juste AVANT la suite de nombres, deux modes (choix du dessin
   d'abord et conseillé, puis saisie du nombre), hors sprint. Sources : critère 1, commentaire
   daté du 30/12 « suites de motifs », contrat de la tranche B § 0 et § 1.
   ============================================================ */
import { describe, it, expect } from 'vitest';
import {
	CATEGORIES,
	estEligibleSprintHorsNiveau,
	getLessonById,
	getLessonsByCategory,
	getLessonsBySubject,
} from '../src/core/catalog';
import type { LessonDef } from '../src/core/catalog';
import { leconPrerequise } from '../src/core/etayage';
import { defaultMode, modesPourNiveau } from '../src/core/exercise';
import { ordreLecons } from '../src/core/ordre';

const CATEGORIE = 'math-algebre';
const L1 = 'math-nombre-manquant';
const L2 = 'math-lettre-inconnue';
const L3 = 'math-programme-calcul';
const L4 = 'math-suite-nombres';
const QUATRE = [L1, L2, L3, L4];
const L5 = 'math-suite-motifs';

function lecon(id: string): LessonDef {
	const l = getLessonById(id);
	if (!l) throw new Error(`leçon ${id} absente du catalogue`);
	return l;
}

describe('D1 : la catégorie « Algèbre »', () => {
	it('elle existe en maths, libellée « Algèbre », avec une icône', () => {
		const cat = CATEGORIES.find((c) => c.id === CATEGORIE);
		expect(cat, 'catégorie math-algebre absente').toBeDefined();
		expect(cat?.label).toBe('Algèbre');
		expect(cat?.subject).toBe('math');
		expect(cat?.icon, 'aucune icône (D1 : à choisir dans le jeu Phosphor)').toBeTruthy();
	});

	it('elle est rangée juste après le Calcul mental', () => {
		const ids = CATEGORIES.map((c) => c.id);
		const i = ids.indexOf('math-calcul-mental');
		expect(i, 'précondition : math-calcul-mental existe').toBeGreaterThanOrEqual(0);
		expect(ids[i + 1]).toBe(CATEGORIE);
	});

	it('ses mots-clés mènent l’enfant à la carte : « nombre caché », « suites », « programme de calcul »', () => {
		const mots = CATEGORIES.find((c) => c.id === CATEGORIE)?.motsCles ?? [];
		for (const m of ['nombre caché', 'suites', 'programme de calcul']) expect(mots).toContain(m);
	});

	it('au CE2, aucune leçon : la carte ouvre sur « Bientôt disponible »', () => {
		expect(getLessonsByCategory(CATEGORIE, 'ce2')).toEqual([]);
	});
});

describe('critère 1 : les quatre leçons au catalogue CM1, dans « Algèbre »', () => {
	it.each([
		[L1, 'Je trouve le nombre manquant'],
		[L2, 'La lettre qui cache un nombre'],
		// D6 : « Je suis… » se lit aussi avec le verbe être.
		[L3, "J'applique un programme de calcul"],
		[L4, 'Je continue la suite de nombres'],
	])('%s : « %s », maths, CM1 seul, catégorie Algèbre', (id, label) => {
		const l = lecon(id);
		expect(l.label).toBe(label);
		expect(l.subject).toBe('math');
		expect(l.category).toBe(CATEGORIE);
		expect(l.levels).toEqual(['cm1']);
	});

	it('les quatre sont listées au CM1 dans la catégorie, et absentes des maths du CE2', () => {
		const cm1 = getLessonsByCategory(CATEGORIE, 'cm1').map((l) => l.id);
		for (const id of QUATRE) expect(cm1).toContain(id);
		const ce2 = getLessonsBySubject('math', 'ce2').map((l) => l.id);
		for (const id of QUATRE) expect(ce2).not.toContain(id);
	});

	it('D1 : aucune ne reste dans le Calcul mental', () => {
		const mental = getLessonsByCategory('math-calcul-mental').map((l) => l.id);
		for (const id of QUATRE) expect(mental).not.toContain(id);
	});
});

describe('ordre pédagogique CM1 (commentaire du 29/12)', () => {
	it('nombre manquant, lettre, programme : à la suite, entre calc-division-posee et num-decompose-10000', () => {
		const ordre = ordreLecons('math', 'cm1');
		const i = ordre.indexOf(L1);
		expect(i, `${L1} absente de l’ordre CM1`).toBeGreaterThan(0);
		expect(ordre.slice(i - 1, i + 4)).toEqual([
			'calc-division-posee',
			L1,
			L2,
			L3,
			'num-decompose-10000',
		]);
	});

	it('suite de nombres : après donnees-tableau-lire, juste avant geo-cm1-triangles, seules la suite de motifs (tranche B) et les leçons de données (#760) pouvant s’intercaler', () => {
		const ordre = ordreLecons('math', 'cm1');
		const i = ordre.indexOf(L4);
		const d = ordre.indexOf('donnees-tableau-lire');
		expect(i, `${L4} absente de l’ordre CM1`).toBeGreaterThan(0);
		expect(d, 'précondition : donnees-tableau-lire dans l’ordre').toBeGreaterThanOrEqual(0);
		expect(i).toBeGreaterThan(d);
		expect(ordre[i + 1]).toBe('geo-cm1-triangles');
		// #760 range « Le hasard et les chances » en fin de bloc de données : les suites restent
		// après la lecture de données et juste avant la géométrie (commentaire du 29/12).
		const entre = ordre
			.slice(d + 1, i)
			.filter((id) => id !== 'math-suite-motifs' && lecon(id).category !== 'math-donnees');
		expect(entre).toEqual([]);
	});

	it('absentes de l’ordre CE2', () => {
		const ce2 = ordreLecons('math', 'ce2');
		for (const id of QUATRE) expect(ce2).not.toContain(id);
	});
});

describe('panneau d’aide : la leçon à revoir avant (D1)', () => {
	// Le défaut qui a motivé D1 : en Calcul mental, le nombre manquant renvoyait à la
	// distributivité. Première de sa catégorie, elle n'a plus de leçon prérequise.
	it('le nombre manquant n’a pas de leçon prérequise', () => {
		expect(leconPrerequise(lecon(L1), 'cm1')?.id).toBeUndefined();
	});

	it('la lettre renvoie au nombre manquant, le programme à la lettre', () => {
		expect(leconPrerequise(lecon(L2), 'cm1')?.id).toBe(L1);
		expect(leconPrerequise(lecon(L3), 'cm1')?.id).toBe(L2);
	});
});

describe('sprint chronométré (commentaire du 29/12) : seul le nombre manquant y entre', () => {
	it('nombre manquant : éligible', () => {
		expect(estEligibleSprintHorsNiveau(lecon(L1))).toBe(true);
	});

	it.each([[L2], [L3], [L4]])('%s : hors sprint', (id) => {
		expect(estEligibleSprintHorsNiveau(lecon(id))).toBe(false);
	});
});

/* ============================================================
   Tranche B : « Je continue les dessins »
   ============================================================ */

describe('tranche B : « Je continue les dessins » au catalogue CM1, dans « Algèbre »', () => {
	it('maths, CM1 seul, catégorie Algèbre', () => {
		const l = lecon(L5);
		expect(l.label).toBe('Je continue les dessins');
		expect(l.subject).toBe('math');
		expect(l.category).toBe(CATEGORIE);
		expect(l.levels).toEqual(['cm1']);
	});

	it('listée au CM1 dans la catégorie, absente des maths et de l’ordre du CE2', () => {
		expect(getLessonsByCategory(CATEGORIE, 'cm1').map((l) => l.id)).toContain(L5);
		expect(getLessonsBySubject('math', 'ce2').map((l) => l.id)).not.toContain(L5);
		expect(ordreLecons('math', 'ce2')).not.toContain(L5);
	});

	it('ordre CM1 : fin du bloc de données, puis les dessins, puis la suite de nombres (commentaire du 29/12)', () => {
		const ordre = ordreLecons('math', 'cm1');
		const i = ordre.indexOf(L5);
		expect(i, `${L5} absente de l’ordre CM1`).toBeGreaterThan(0);
		// Juste après la DERNIÈRE leçon de données (#760 y ajoute le hasard après la lecture).
		expect(lecon(ordre[i - 1]).category).toBe('math-donnees');
		expect(ordre[i + 1]).toBe(L4);
	});

	it('deux modes : choisir le dessin (qcm) d’abord et conseillé, puis écrire le nombre (saisie)', () => {
		const type = lecon(L5).exerciseType;
		expect(modesPourNiveau(type, 'cm1').map((m) => m.id)).toEqual(['qcm', 'saisie']);
		expect(defaultMode(type)).toBe('qcm');
	});

	it('hors sprint', () => {
		expect(estEligibleSprintHorsNiveau(lecon(L5))).toBe(false);
	});

	it('panneau d’aide : la suite de nombres renvoie aux dessins (même idée, sur un support visible)', () => {
		expect(leconPrerequise(lecon(L4), 'cm1')?.id).toBe(L5);
	});
});
