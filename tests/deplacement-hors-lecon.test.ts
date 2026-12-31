/* ============================================================
   #762 — Déplacements sur grille HORS de la leçon : catalogue, révision espacée, parcours
   de bilan, bilan envoyé par lien, schéma du partage. Versant logique.
   ------------------------------------------------------------
   Écrit AVANT l'implémentation, depuis le contrat du 31/12/2026 (§ 3, § 5.2, § 5.3,
   § 5.5) et la décision « widget partout » (D14) : rouge tant que les deux leçons, le
   kind de révision `deplacement`, `statutDeplacement` et le schéma n'existent pas.
   Modèle : `tests/potence-hors-lecon.test.ts` (#816).

   Grilles posées à la main (5 × 5, `col` 0 = A, `lig` 0 = ligne 1 en haut) :
     FLECHES_SUIVRE  absolu, B5 tourné vers le haut : haut, haut, droite → B4, B3, C3.
     AVANCER_SUIVRE  relatif, B5 vers le haut : avance, avance, tourne à droite, avance
                     → B4, B3, (regarde à droite), C3.
     PROG_ABS        absolu, B5, interdites B3 et C3, étoile D2, N = 7,
                     exemple droite, droite, haut, haut, haut (C5, D5, D4, D3, D2).
     PROG_REL        la même grille en relatif, N = 9, exemple tourne à droite, avance,
                     avance, tourne à gauche, avance × 3 (C5, D5, D4, D3, D2).
   Hors de portée ici : l'affichage et les gestes (specs Playwright `deplacement*.spec.ts`).
   ============================================================ */
import { beforeEach, describe, expect, it } from 'vitest';
import {
	PASSE,
	attendueQuestion,
	corrigerQuestion,
	enonceQuestion,
	figureDeQuestion,
	questionsDuBilan,
	type ReponseQuestion,
} from '../src/core/bilan-parcours';
import {
	estEligibleSprintHorsNiveau,
	getLessonById,
	isDeplacementLesson,
	type LessonDef,
} from '../src/core/catalog';
import { enonceJournal } from '../src/core/deplacement-lecon';
import { questionPourJournal } from '../src/core/erreur-representation';
import {
	JEU_PAR_TYPE,
	consignePourNiveau,
	defaultMode,
	modesPourNiveau,
	seJoueEnRunner,
	type ExerciceDeplacement,
	type Exercise,
} from '../src/core/exercise';
import { labelImpressionLecon, labelLecon } from '../src/core/levels';
import { composerBilan } from '../src/core/partage/composition';
import type { Envoi } from '../src/core/partage/envoi';
import { SCHEMAS_EXERCICE } from '../src/core/partage/exercices';
import { preparerPassage, statutDeplacement } from '../src/core/partage/passage';
import { RefusSchema } from '../src/core/partage/schema';
import { initProfiles } from '../src/core/profiles';
import { questionDeRevision, type QuestionRevision } from '../src/core/revision-question';
import { ORDRE_LECONS } from '../src/data/ordre-pedagogique';

beforeEach(() => {
	localStorage.clear();
	initProfiles();
});

/* ---------- Données ---------- */

const FLECHES = 'geo-cm1-deplacer-fleches';
const AVANCER = 'geo-cm1-avancer-tourner';
const CONSIGNE_SUIVRE = "Suis les instructions dans l'ordre. Touche la case où le robot arrive.";

const c = (col: number, lig: number) => ({ col, lig });
/** Espaces insécables ramenées à une espace : on garde le texte, pas la typographie. */
const norm = (s: string): string => s.replace(/[\u00a0\u202f]/g, ' ');

const FLECHES_SUIVRE: ExerciceDeplacement = {
	type: 'deplacement',
	famille: 'absolue',
	colonnes: 5,
	lignes: 5,
	depart: c(1, 4),
	orientation: 'haut',
	interdites: [],
	tache: { nature: 'suivre', suite: ['haut', 'haut', 'droite'], arrivee: c(2, 2) },
};

const AVANCER_SUIVRE: ExerciceDeplacement = {
	...FLECHES_SUIVRE,
	famille: 'relative',
	tache: {
		nature: 'suivre',
		suite: ['avance', 'avance', 'tourneDroite', 'avance'],
		arrivee: c(2, 2),
	},
};

/** FLECHES_SUIVRE décalé d'une colonne : C5 → C4, C3, D3. Une AUTRE question. */
const FLECHES_SUIVRE_2: ExerciceDeplacement = {
	...FLECHES_SUIVRE,
	depart: c(2, 4),
	tache: { nature: 'suivre', suite: ['haut', 'haut', 'droite'], arrivee: c(3, 2) },
};

const PROG_ABS: ExerciceDeplacement = {
	type: 'deplacement',
	famille: 'absolue',
	colonnes: 5,
	lignes: 5,
	depart: c(1, 4),
	orientation: 'haut',
	interdites: [c(1, 2), c(2, 2)],
	tache: {
		nature: 'programmer',
		cible: c(3, 1),
		max: 7,
		exemple: ['droite', 'droite', 'haut', 'haut', 'haut'],
	},
};

const PROG_REL: ExerciceDeplacement = {
	...PROG_ABS,
	famille: 'relative',
	tache: {
		nature: 'programmer',
		cible: c(3, 1),
		max: 9,
		exemple: ['tourneDroite', 'avance', 'avance', 'tourneGauche', 'avance', 'avance', 'avance'],
	},
};

/* ---------- Outils ---------- */

function lecon(id: string): LessonDef {
	const l = getLessonById(id);
	if (!l) throw new Error(`leçon ${id} absente du catalogue`);
	return l;
}

/** La leçon, au tirage figé (une suite d'exercices rejouée en boucle). */
function figee(id: string, ...exs: ExerciceDeplacement[]): LessonDef {
	const l = lecon(id);
	let i = 0;
	return { ...l, exerciseType: { ...l.exerciseType, generate: () => exs[i++ % exs.length] } };
}

/** La question que la révision (et le bilan) pose pour CET exercice. */
function questionPour(id: string, ex: ExerciceDeplacement): QuestionRevision {
	const q = questionDeRevision(figee(id, ex), 'cm1');
	if (!q) throw new Error(`${id} : aucune question de révision`);
	return q;
}

const repSuivre = (col: number, lig: number): ReponseQuestion => ({
	kind: 'deplacement',
	reponse: { nature: 'suivre', case: c(col, lig) },
});

function natureDe(ex: Exercise): string {
	return ex.type === 'deplacement' ? ex.tache.nature : `(type ${ex.type})`;
}

function envoiBilan(blocs: { lecon: string; exercices: Exercise[] }[]): Envoi {
	return {
		id: 'EnvoiTest762',
		libelle: 'Bilan de la semaine',
		nature: 'bilan',
		variante: 'express',
		niveau: 'cm1',
		blocs,
	};
}

function envoiLecon(id: string, mode: string, exercices: Exercise[]): Envoi {
	return {
		id: 'EnvoiTest762',
		libelle: 'Fiche du lundi',
		nature: 'lecon',
		niveau: 'cm1',
		blocs: [{ lecon: id, mode, exercices }],
	};
}

/* ============================================================
   1. CATALOGUE (§ 3)
   ============================================================ */
describe('catalogue — deux leçons CM1 de géométrie', () => {
	it('les deux leçons existent : maths, géométrie, CM1 seul, hors sprint, format « deplacement »', () => {
		for (const [id, label] of [
			[FLECHES, 'Se déplacer avec les flèches'],
			[AVANCER, 'Avancer et tourner'],
		] as const) {
			const l = lecon(id);
			expect(labelLecon(l, 'cm1'), id).toBe(label);
			expect(l.subject, id).toBe('math');
			expect(l.category, id).toBe('math-geometrie');
			expect(l.levels, id).toEqual(['cm1']);
			expect(l.excludeFromSprint, id).toBe(true);
			expect(l.exerciseType.exerciseKind, id).toBe('deplacement');
		}
	});

	it('libellé imprimé : « Trajets avec des flèches » ; « Avancer et tourner » garde son libellé', () => {
		expect(labelImpressionLecon(lecon(FLECHES), 'cm1')).toBe('Trajets avec des flèches');
		expect(labelImpressionLecon(lecon(AVANCER), 'cm1')).toBe('Avancer et tourner');
	});

	it('critère 6 : deux modes, « Suivre le trajet » recommandé et par défaut, puis « Programmer le trajet »', () => {
		for (const id of [FLECHES, AVANCER]) {
			const t = lecon(id).exerciseType;
			expect(
				modesPourNiveau(t, 'cm1').map((m) => [m.id, m.label]),
				id,
			).toEqual([
				['suivre', 'Suivre le trajet'],
				['programmer', 'Programmer le trajet'],
			]);
			expect(defaultMode(t), id).toBe('suivre');
		}
	});

	it('critère 6 : flèches d’abord, juste après « geo-angles » dans l’ordre CM1', () => {
		const ordre = ORDRE_LECONS.math.cm1 ?? [];
		const i = ordre.indexOf('geo-angles');
		expect(i, 'précondition : geo-angles est dans l’ordre CM1').toBeGreaterThanOrEqual(0);
		expect(ordre.slice(i + 1, i + 3)).toEqual([FLECHES, AVANCER]);
	});

	/* Consigne de tête de fiche, une par famille (relecture impression M3, 31/12/2026) : les
	   règles et la façon d'écrire la réponse, dites une fois pour toutes les grilles. Textes
	   recopiés du tri, pas importés du code. La légende des lettres tient sur sa propre ligne
	   (`\n`, seconde passe impression du 31/12/2026). */
	const CONSIGNE_FICHE_ATTENDUE: Record<string, string> = {
		[FLECHES]:
			"Pour chaque grille, dessine une flèche par case pour amener le robot sur l'étoile. Il ne doit pas entrer dans les cases hachurées ni sortir de la grille.",
		[AVANCER]:
			"Pour chaque grille, écris une lettre par case pour amener le robot sur l'étoile :\nA (avance), G (tourne à gauche sur place), D (tourne à droite sur place).\nIl ne doit pas entrer dans les cases hachurées ni sortir de la grille.",
	};

	it('consigne du type = celle du geste « suivre » ; la fiche imprimée se fait en « programmer », consigne de tête par famille (M3)', () => {
		for (const id of [FLECHES, AVANCER]) {
			const t = lecon(id).exerciseType;
			expect(norm(consignePourNiveau(t, 'cm1') ?? ''), id).toBe(CONSIGNE_SUIVRE);
			expect(t.consigneAuBilan, id).toBeFalsy();
			expect(t.ficheImprimee?.mode, id).toBe('programmer');
			expect(norm(t.ficheImprimee?.consigne ?? ''), id).toBe(CONSIGNE_FICHE_ATTENDUE[id]);
		}
	});

	it('sans mode, toujours « suivre » ; « programmer » seulement si demandé ; famille de la leçon', () => {
		for (const [id, famille] of [
			[FLECHES, 'absolue'],
			[AVANCER, 'relative'],
		] as const) {
			const t = lecon(id).exerciseType;
			for (let k = 0; k < 20; k++) {
				const ex = t.generate();
				expect(natureDe(ex), id).toBe('suivre');
				expect(ex.type === 'deplacement' && ex.famille, id).toBe(famille);
			}
			expect(natureDe(t.generate({ mode: 'suivre' })), id).toBe('suivre');
			expect(natureDe(t.generate({ mode: 'programmer' })), id).toBe('programmer');
			const serie = t.generateSession?.(8, { mode: 'programmer' }) ?? [];
			expect(serie.map(natureDe), id).toEqual(Array(8).fill('programmer'));
			expect((t.generateSession?.(8) ?? []).map(natureDe), id).toEqual(Array(8).fill('suivre'));
		}
	});

	it('check : suivre ⇔ le nom saisi désigne la case d’arrivée ; programmer → toujours faux', () => {
		const t = lecon(FLECHES).exerciseType;
		expect(t.check(FLECHES_SUIVRE, 'C3')).toBe(true);
		expect(t.check(FLECHES_SUIVRE, ' c3 ')).toBe(true);
		expect(t.check(FLECHES_SUIVRE, 'B2')).toBe(false);
		expect(t.check(FLECHES_SUIVRE, 'Z9')).toBe(false);
		expect(lecon(AVANCER).exerciseType.check(PROG_REL, 'D2')).toBe(false);
	});

	it('joué dans un runner dédié, dans les deux modes', () => {
		expect(JEU_PAR_TYPE.deplacement).toBe('runner');
		expect(seJoueEnRunner('deplacement', 'suivre')).toBe(true);
		expect(seJoueEnRunner('deplacement', 'programmer')).toBe(true);
	});

	it('hors sprint : deux gardes, la donnée ET le format', () => {
		for (const id of [FLECHES, AVANCER]) {
			const l = lecon(id);
			expect(isDeplacementLesson(l), id).toBe(true);
			expect(estEligibleSprintHorsNiveau(l), id).toBe(false);
			// Sans `excludeFromSprint`, le format suffit encore à l'écarter…
			expect(estEligibleSprintHorsNiveau({ ...l, excludeFromSprint: false }), id).toBe(false);
			// … et sans les deux gardes, la leçon serait tirée (témoin).
			const sansGardes: LessonDef = {
				...l,
				excludeFromSprint: false,
				exerciseType: { ...l.exerciseType, exerciseKind: undefined },
			};
			expect(estEligibleSprintHorsNiveau(sansGardes), id).toBe(true);
		}
		expect(isDeplacementLesson(lecon('geo-angles'))).toBe(false);
	});
});

/* ============================================================
   2. RÉVISION ESPACÉE (§ 5.2, D14)
   ============================================================ */
describe('révision espacée — la vraie grille, en « suivre »', () => {
	it('les deux leçons rendent une question `kind: deplacement`, toujours en « suivre »', () => {
		for (const id of [FLECHES, AVANCER])
			for (let k = 0; k < 15; k++) {
				const q = questionDeRevision(lecon(id), 'cm1');
				expect(q?.kind, id).toBe('deplacement');
				expect(q?.lessonId, id).toBe(id);
				if (q?.kind === 'deplacement') expect(q.exercice.tache.nature, id).toBe('suivre');
			}
	});

	it('la question porte l’exercice tiré, intact', () => {
		const q = questionPour(AVANCER, AVANCER_SUIVRE);
		expect(q).toMatchObject({ kind: 'deplacement', lessonId: AVANCER, exercice: AVANCER_SUIVRE });
	});
});

/* ============================================================
   3. PARCOURS DE BILAN (§ 5.2)
   ============================================================ */
describe('parcours de bilan — correction différée par corrigerDeplacement', () => {
	const q = () => questionPour(FLECHES, FLECHES_SUIVRE);

	it('bonne case : réussie, rien au journal', () => {
		expect(corrigerQuestion(q(), repSuivre(2, 2))).toEqual({ reussi: true, erreurs: [] });
	});

	it('mauvaise case : une erreur, « Case B2 » donnée, « Case C3 » attendue', () => {
		const corr = corrigerQuestion(q(), repSuivre(1, 1));
		expect(corr.reussi).toBe(false);
		expect(corr.erreurs).toHaveLength(1);
		const [e] = corr.erreurs;
		expect(e.enonce).toBe(enonceQuestion(q()));
		expect(norm(e.donnee)).toBe('Case B2');
		expect(norm(e.attendue)).toBe('Case C3');
		expect(e.sansTentative).toBeFalsy();
	});

	it('aucune case touchée, « je passe », ou une réponse d’une autre forme : non tentée', () => {
		const sansCase: ReponseQuestion = {
			kind: 'deplacement',
			reponse: { nature: 'suivre', case: null },
		};
		const autreNature: ReponseQuestion = {
			kind: 'deplacement',
			reponse: { nature: 'programmer', suite: ['haut'] },
		};
		const autreForme: ReponseQuestion = { kind: 'saisie', valeur: 'C3' };
		for (const r of [sansCase, PASSE, autreNature, autreForme]) {
			const corr = corrigerQuestion(q(), r);
			expect(corr.reussi, JSON.stringify(r)).toBe(false);
			expect(corr.erreurs, JSON.stringify(r)).toEqual([
				{ enonce: enonceQuestion(q()), donnee: '', attendue: 'Case C3', sansTentative: true },
			]);
		}
	});

	it('énoncé lisible sans « @ », attendue « Case C3 », figure = la grille', () => {
		const e = enonceQuestion(q());
		expect(e).not.toContain('@');
		expect(norm(e)).toContain('Sur quelle case arrive le robot ?');
		expect(norm(attendueQuestion(q()))).toBe('Case C3');
		expect(figureDeQuestion(q())?.balisage).toContain('<svg');
	});

	it('reprise : la question et la réponse font l’aller-retour JSON sans changer la correction', () => {
		const r = repSuivre(1, 1);
		const relue: QuestionRevision = JSON.parse(JSON.stringify(q()));
		const repRelue: ReponseQuestion = JSON.parse(JSON.stringify(r));
		expect(corrigerQuestion(relue, repRelue)).toEqual(corrigerQuestion(q(), r));
	});

	it('cleQuestion : deux grilles différentes sont deux questions ; la même grille une seule', () => {
		const deux = questionsDuBilan(figee(FLECHES, FLECHES_SUIVRE, FLECHES_SUIVRE_2), 2, 'cm1');
		expect(deux).toHaveLength(2);
		const une = questionsDuBilan(figee(FLECHES, FLECHES_SUIVRE), 3, 'cm1');
		expect(une).toHaveLength(1);
	});
});

/* ============================================================
   4. BILAN ENVOYÉ PAR LIEN, ET SÉANCE « LEÇON » (§ 5.2, § 5.3)
   ============================================================ */
describe('bilan envoyé — la grille en « suivre », jamais un « programmer »', () => {
	it('un bilan de grilles « suivre » se prépare : consigne du geste, attendue « Case C3 », widget monté', () => {
		const p = preparerPassage(
			envoiBilan([
				{ lecon: FLECHES, exercices: [FLECHES_SUIVRE] },
				{ lecon: AVANCER, exercices: [AVANCER_SUIVRE] },
			]),
		);
		if (!p.ok) throw new Error(`bilan refusé (${p.raison})`);
		expect('runner' in p && p.runner).toBeFalsy();
		expect(p.blocs.map((b) => norm(b.consigne))).toEqual([CONSIGNE_SUIVRE, CONSIGNE_SUIVRE]);
		const items = p.blocs.flatMap((b) => b.items);
		expect(items.map((i) => norm(i.capture.attendue))).toEqual(['Case C3', 'Case C3']);
		expect(items.map((i) => i.item.deplacement?.exercice)).toEqual([
			FLECHES_SUIVRE,
			AVANCER_SUIVRE,
		]);
	});

	it('un bilan qui contient un « programmer » est refusé (format), où qu’il soit', () => {
		for (const blocs of [
			[{ lecon: FLECHES, exercices: [PROG_ABS] }],
			[{ lecon: FLECHES, exercices: [FLECHES_SUIVRE, PROG_ABS] }],
			[
				{ lecon: FLECHES, exercices: [FLECHES_SUIVRE] },
				{ lecon: AVANCER, exercices: [PROG_REL] },
			],
		])
			expect(preparerPassage(envoiBilan(blocs)), JSON.stringify(blocs)).toEqual({
				ok: false,
				raison: 'format',
			});
	});

	it('un bilan composé ne tire que des « suivre », et se prépare', () => {
		const comp = composerBilan({
			lessons: [lecon(FLECHES), lecon(AVANCER)],
			niveau: 'cm1',
			variante: 'complet',
			parLecon: 6,
			libelle: 'Bilan de la semaine',
			id: 'EnvoiTest762',
		});
		if (!comp.ok) throw new Error(`composition refusée (${comp.raison})`);
		const exs = comp.envoi.nature === 'dictee' ? [] : comp.envoi.blocs.flatMap((b) => b.exercices);
		expect(exs.length).toBeGreaterThanOrEqual(2);
		expect(exs.map(natureDe)).toEqual(Array(exs.length).fill('suivre'));
		expect(preparerPassage(comp.envoi).ok).toBe(true);
	});

	it('une séance « leçon » en « programmer » se joue dans le runner ; attendue « Par exemple : … »', () => {
		const p = preparerPassage(envoiLecon(FLECHES, 'programmer', [PROG_ABS]));
		if (!p.ok) throw new Error(`séance refusée (${p.raison})`);
		expect('runner' in p ? p.runner : undefined).toEqual({
			type: 'deplacement',
			mode: 'programmer',
		});
		expect(norm(p.blocs[0].items[0].capture.attendue)).toBe(
			'Par exemple : droite, droite, haut, haut, haut',
		);
	});
});

describe('critère 8 — le même énoncé de journal sur tous les chemins', () => {
	it('leçon, révision, parcours, bilan envoyé, séance « leçon » : une seule forme finale', () => {
		for (const [id, ex] of [
			[FLECHES, FLECHES_SUIVRE],
			[AVANCER, AVANCER_SUIVRE],
		] as const) {
			// Leçon et révision : `capterErreur({ text: enonceJournal(ex), figure })`.
			const reference = questionPourJournal(enonceJournal(ex), true);
			expect(reference, 'précondition : le dessin est signalé').not.toBe(
				questionPourJournal(enonceJournal(ex)),
			);
			expect(reference).not.toContain('@');
			// Parcours de bilan : `journaliser` → `capterErreur` sur l'énoncé et la figure de la question.
			const q = questionPour(id, ex);
			const parcours = questionPourJournal(enonceQuestion(q), !!figureDeQuestion(q)?.balisage);
			// Bilan envoyé (fiche) et séance « leçon » (runner) : la capture de l'item.
			const bilan = preparerPassage(envoiBilan([{ lecon: id, exercices: [ex] }]));
			const seance = preparerPassage(envoiLecon(id, 'suivre', [ex]));
			if (!bilan.ok || !seance.ok) throw new Error(`${id} : envoi refusé`);
			expect(parcours, id).toBe(reference);
			expect(bilan.blocs[0].items[0].capture.enonce, id).toBe(reference);
			expect(seance.blocs[0].items[0].capture.enonce, id).toBe(reference);
		}
	});
});

describe('statutDeplacement — noter une grille d’un bilan envoyé', () => {
	const sur = (col: number, lig: number) => ({ nature: 'suivre' as const, case: c(col, lig) });

	it('juste et faux : la saisie est la donnée du journal (« Case … »)', () => {
		const juste = statutDeplacement(FLECHES_SUIVRE, sur(2, 2), false);
		expect(juste.statut).toBe('juste');
		expect(norm(juste.saisie)).toBe('Case C3');
		const faux = statutDeplacement(FLECHES_SUIVRE, sur(1, 1), false);
		expect(faux.statut).toBe('faux');
		expect(norm(faux.saisie)).toBe('Case B2');
	});

	it('aucune case : vide ; une réponse d’une autre nature compte comme vide', () => {
		expect(statutDeplacement(FLECHES_SUIVRE, { nature: 'suivre', case: null }, false)).toEqual({
			statut: 'vide',
			saisie: '',
		});
		expect(
			statutDeplacement(FLECHES_SUIVRE, { nature: 'programmer', suite: ['haut'] }, false).statut,
		).toBe('vide');
	});

	it('« Je ne sais pas » l’emporte sur la case posée', () => {
		expect(statutDeplacement(FLECHES_SUIVRE, sur(2, 2), true)).toEqual({
			statut: 'jnsp',
			saisie: '',
		});
	});
});

/* ============================================================
   5. SCHÉMA ET VÉRIFICATEUR DU PARTAGE (§ 5.3)
   ============================================================ */
describe('partage — schéma et vérificateur d’un exercice « deplacement »', () => {
	const lire = (v: unknown) => SCHEMAS_EXERCICE.deplacement.lire(v, 'ex');
	/** Copie profonde modifiée : chaque refus est une mutation d'un exercice accepté. */
	const avec = (base: ExerciceDeplacement, f: (e: Record<string, any>) => void): unknown => {
		const e: Record<string, any> = JSON.parse(JSON.stringify(base));
		f(e);
		return e;
	};

	it('le schéma existe et accepte les exercices bien formés des deux natures et des deux familles', () => {
		expect(SCHEMAS_EXERCICE.deplacement).toBeDefined();
		for (const ex of [FLECHES_SUIVRE, AVANCER_SUIVRE, PROG_ABS, PROG_REL])
			expect(lire(ex)).toEqual(ex);
	});

	it('pas d’exigence N = plus court + 2 : un N plus large est accepté', () => {
		const large = avec(PROG_ABS, (e) => (e.tache.max = 10));
		expect(lire(large)).toEqual(large);
	});

	/** Neuf cases interdites hors du départ, de l'étoile et du chemin de l'exemple
	    (C5, D5, D4, D3, D2) : lignes 1 et 4, D4 exceptée. */
	const NEUF_INTERDITES = [
		c(0, 0),
		c(1, 0),
		c(2, 0),
		c(3, 0),
		c(4, 0),
		c(0, 3),
		c(1, 3),
		c(2, 3),
		c(4, 3),
	];

	it('témoin : huit cases interdites, la borne du schéma, sont acceptées', () => {
		const huit = avec(PROG_ABS, (e) => (e.interdites = NEUF_INTERDITES.slice(0, 8)));
		expect(lire(huit)).toEqual(huit);
	});

	const REFUS_SCHEMA: [string, unknown][] = [
		['7 colonnes', avec(FLECHES_SUIVRE, (e) => (e.colonnes = 7))],
		['2 lignes', avec(FLECHES_SUIVRE, (e) => (e.lignes = 2))],
		['colonne 6', avec(PROG_ABS, (e) => (e.tache.cible = { col: 6, lig: 1 }))],
		['famille inconnue', avec(FLECHES_SUIVRE, (e) => (e.famille = 'diagonale'))],
		['orientation inconnue', avec(AVANCER_SUIVRE, (e) => (e.orientation = 'nord'))],
		['instruction inconnue', avec(FLECHES_SUIVRE, (e) => (e.tache.suite = ['haut', 'saute']))],
		['nature inconnue', avec(FLECHES_SUIVRE, (e) => (e.tache.nature = 'deviner'))],
		['suite vide', avec(FLECHES_SUIVRE, (e) => (e.tache.suite = []))],
		['suite de 11', avec(AVANCER_SUIVRE, (e) => (e.tache.suite = Array(11).fill('tourneGauche')))],
		['N = 11', avec(PROG_ABS, (e) => (e.tache.max = 11))],
		['N = 0', avec(PROG_ABS, (e) => (e.tache.max = 0))],
		['exemple vide', avec(PROG_ABS, (e) => (e.tache.exemple = []))],
		['9 cases interdites', avec(PROG_ABS, (e) => (e.interdites = NEUF_INTERDITES))],
	];

	const REFUS_VERIFICATEUR: [string, unknown][] = [
		[
			'départ hors de la grille',
			avec(FLECHES_SUIVRE, (e) => {
				e.colonnes = 4;
				e.depart = c(4, 4);
			}),
		],
		// Colonne F (indice 5) : admise par le schéma (0 à 5), absente d'une grille de 5 colonnes.
		['étoile hors de la grille', avec(PROG_ABS, (e) => (e.tache.cible = c(5, 1)))],
		['case interdite en double', avec(PROG_ABS, (e) => (e.interdites = [c(1, 2), c(1, 2)]))],
		['case interdite sur le départ', avec(PROG_ABS, (e) => (e.interdites = [c(1, 4)]))],
		['case interdite sur l’étoile', avec(PROG_ABS, (e) => (e.interdites = [c(3, 1)]))],
		['absolu tourné vers le bas', avec(FLECHES_SUIVRE, (e) => (e.orientation = 'bas'))],
		[
			'instruction de l’autre famille',
			avec(AVANCER_SUIVRE, (e) => (e.tache.suite = ['avance', 'avance', 'droite'])),
		],
		['suivre avec une case interdite', avec(FLECHES_SUIVRE, (e) => (e.interdites = [c(0, 0)]))],
		// B5 : bas → ligne 6, hors d'une grille de 5 lignes.
		['suivre qui sort de la grille', avec(FLECHES_SUIVRE, (e) => (e.tache.suite = ['bas']))],
		['arrivée stockée fausse', avec(FLECHES_SUIVRE, (e) => (e.tache.arrivee = c(1, 1)))],
		[
			'arrivée = départ',
			avec(FLECHES_SUIVRE, (e) => {
				e.tache.suite = ['haut', 'bas'];
				e.tache.arrivee = c(1, 4);
			}),
		],
		['étoile sur le départ', avec(PROG_ABS, (e) => (e.tache.cible = c(1, 4)))],
		// C5, D5, D4 : l'exemple s'arrête avant l'étoile.
		[
			'exemple qui n’atteint pas l’étoile',
			avec(PROG_ABS, (e) => (e.tache.exemple = ['droite', 'droite', 'haut'])),
		],
		['exemple plus long que N', avec(PROG_ABS, (e) => (e.tache.max = 4))],
	];

	it.each([...REFUS_SCHEMA, ...REFUS_VERIFICATEUR])('refusé : %s', (_cas, v) => {
		expect(() => lire(v)).toThrow(RefusSchema);
	});
});
