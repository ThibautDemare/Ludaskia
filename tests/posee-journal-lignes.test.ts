/* ============================================================
   #808, critère 11 amendé le 22/12/2026 : le journal d'une multiplication posée CE2 tient
   compte des LIGNES intermédiaires (produits partiels), pas seulement du résultat.

   Écrits AVANT l'implémentation, par un auteur distinct, depuis le commentaire daté de
   l'issue et le contrat d'interface (constante partagée, paramètre `lignes` de
   `analyserResultatPosee`, étiquette `Item.posedLigne`, agrégation `entreesJournalPosees`).
   Rouges tant que ce contrat n'est pas livré : c'est attendu.

   Attendus calculés à la main, jamais relus dans le code :
     34 × 12 : 34 × 2 = 68 (2 cases), 34 × 1 = 34 suivi du 0 fourni (2 cases),
               résultat 408 (3 cases) ;
     47 × 26 : 47 × 6 = 282 (3 cases), 47 × 2 = 94 suivi du 0 fourni (2 cases),
               résultat 1222 (4 cases).
   Le défaut visé : résultat juste, lignes fausses ou vides = opération fausse (0 point,
   « À revoir ») mais AUCUNE entrée au journal ; lignes écrites, résultat vide = rien non
   plus. Le parent croit alors tout voir.
   ============================================================ */
import { beforeEach, describe, expect, it } from 'vitest';
import {
	analyserResultatPosee,
	LIGNE_DU_CALCUL_FAUSSE,
	type CellulePosee,
} from '../src/core/erreur-representation';
import { genLessonItem, getLessonById } from '../src/core/catalog';
import { createRenderContext, renderItem, type Item, type PosedSpec } from '../src/core/items';
import { scoreItems } from '../src/core/scoring';
import { initProfiles, touchActiveProfile } from '../src/core/profiles';
import { setOnDataWrite } from '../src/core/storage';
import { withSeed } from '../src/core/utils';
import { entreesJournalPosees, lireSaisies } from '../src/ui/session';

const LECON = 'calc-multiplication-posee';
const MENTION = 'une ligne du calcul est fausse';

beforeEach(() => {
	localStorage.clear();
	setOnDataWrite(touchActiveProfile);
	initProfiles();
});

/* ---------- Outils (aucune règle métier ici) ---------- */

/** Le texte, pas la typographie qui le porte : espaces insécables repliés. */
const norm = (s: string): string => s.replace(/[\u00a0\u202f]/g, ' ');

/** Cases du résultat telles que l'enfant les remplit : un caractère par case, `_` = vide.
    Une case est juste si elle porte le chiffre attendu à sa place. */
function resultat(saisie: string, attendu: string): CellulePosee[] {
	return [...saisie].map((c, pos) => ({
		pos,
		saisie: c === '_' ? '' : c,
		correct: c === attendu[pos],
	}));
}

/** Cases des lignes intermédiaires, même convention. */
function lignes(saisie: string, attendu: string): { saisie: string; correct: boolean }[] {
	return [...saisie].map((c, i) => ({ saisie: c === '_' ? '' : c, correct: c === attendu[i] }));
}

/* 34 × 12 : lignes 68 puis 34 (le 0 du décalage est fourni), résultat 408. */
const R = (s: string) => resultat(s, '408');
const L = (s: string) => lignes(s, '6834');

/* ---------- 1. Mention partagée ---------- */

describe('#808 critère 11 amendé : mention partagée « une ligne du calcul est fausse »', () => {
	it('la constante exportée porte la formule du parcours de bilan', () => {
		expect(LIGNE_DU_CALCUL_FAUSSE).toBe(MENTION);
	});
});

/* ---------- 2. analyserResultatPosee avec les lignes ---------- */

describe('#808 critère 11 amendé : analyserResultatPosee, sans lignes (non-régression)', () => {
	/* Comportement d'avant l'amendement, que la révision (`ui/revision.ts`) appelle encore
	   sans lignes. Chaque cas est joué sans le paramètre ET avec `[]` : une addition n'a pas
	   de ligne, et son absence ne doit jamais ajouter la mention. */
	const cas: { nom: string; res: string; journaliser: boolean; donnee?: string }[] = [
		{ nom: 'résultat juste', res: '408', journaliser: false },
		{ nom: 'grille vierge', res: '___', journaliser: false },
		{ nom: 'résultat faux et complet', res: '418', journaliser: true, donnee: '418' },
		{ nom: 'résultat en partie vide', res: '4_8', journaliser: true, donnee: '(incomplet)' },
	];
	for (const c of cas) {
		it(`${c.nom} : ${c.journaliser ? `journalisé « ${c.donnee} »` : 'non journalisé'}`, () => {
			for (const r of [analyserResultatPosee(R(c.res)), analyserResultatPosee(R(c.res), [])]) {
				expect(r.journaliser).toBe(c.journaliser);
				if (c.donnee !== undefined) expect(r.donnee).toBe(c.donnee);
			}
		});
	}
});

describe('#808 critère 11 amendé : analyserResultatPosee, résultat laissé vide', () => {
	it('lignes vides aussi : grille non tentée, non journalisée', () => {
		expect(analyserResultatPosee(R('___'), L('____')).journaliser).toBe(false);
	});

	it('une seule case de ligne écrite : journalisé « (incomplet) »', () => {
		expect(analyserResultatPosee(R('___'), L('6___'))).toMatchObject({
			journaliser: true,
			donnee: '(incomplet)',
		});
	});

	it('toutes les lignes écrites et justes : journalisé « (incomplet) »', () => {
		expect(analyserResultatPosee(R('___'), L('6834'))).toMatchObject({
			journaliser: true,
			donnee: '(incomplet)',
		});
	});

	it('lignes écrites et fausses : journalisé « (incomplet) », sans la mention', () => {
		expect(analyserResultatPosee(R('___'), L('7834'))).toMatchObject({
			journaliser: true,
			donnee: '(incomplet)',
		});
	});
});

describe('#808 critère 11 amendé : analyserResultatPosee, résultat entièrement juste', () => {
	it('lignes toutes justes : non journalisé', () => {
		expect(analyserResultatPosee(R('408'), L('6834')).journaliser).toBe(false);
	});

	it('lignes toutes vides (calcul fait de tête) : « 408 (une ligne du calcul est fausse) »', () => {
		expect(analyserResultatPosee(R('408'), L('____'))).toMatchObject({
			journaliser: true,
			donnee: `408 (${MENTION})`,
		});
	});

	it('une seule case de ligne vide : même entrée', () => {
		expect(analyserResultatPosee(R('408'), L('683_'))).toMatchObject({
			journaliser: true,
			donnee: `408 (${MENTION})`,
		});
	});

	it('une seule case de ligne fausse : même entrée', () => {
		expect(analyserResultatPosee(R('408'), L('6835'))).toMatchObject({
			journaliser: true,
			donnee: `408 (${MENTION})`,
		});
	});

	it('cases du résultat données dans le désordre : le nombre se lit dans l’ordre des positions', () => {
		const [c0, c1, c2] = R('408');
		expect(analyserResultatPosee([c2, c0, c1], L('7834'))).toMatchObject({
			journaliser: true,
			donnee: `408 (${MENTION})`,
		});
	});
});

describe('#808 critère 11 amendé : analyserResultatPosee, résultat faux ou en partie vide', () => {
	/* Inchangé quelles que soient les lignes : la mention ne vaut que pour un résultat juste
	   (sinon elle dirait au parent que seul le calcul intermédiaire est en cause). */
	const cas: { nom: string; res: string; lig: string; donnee: string }[] = [
		{ nom: 'résultat faux, lignes justes', res: '418', lig: '6834', donnee: '418' },
		{ nom: 'résultat faux, lignes fausses', res: '418', lig: '7834', donnee: '418' },
		{ nom: 'résultat faux, lignes vides', res: '418', lig: '____', donnee: '418' },
		{
			nom: 'résultat en partie vide, lignes justes',
			res: '4_8',
			lig: '6834',
			donnee: '(incomplet)',
		},
		{
			nom: 'résultat en partie vide, lignes fausses',
			res: '4_8',
			lig: '7834',
			donnee: '(incomplet)',
		},
	];
	for (const c of cas) {
		it(`${c.nom} : « ${c.donnee} », sans la mention`, () => {
			expect(analyserResultatPosee(R(c.res), L(c.lig))).toMatchObject({
				journaliser: true,
				donnee: c.donnee,
			});
		});
	}
});

/* ---------- 3. Étiquette `posedLigne` sur les cases rendues ---------- */

interface GrilleRendue {
	spec: PosedSpec;
	/** Les champs notés de la grille, dans l'ordre du document. */
	champs: HTMLInputElement[];
	items: Item[];
}

/** Rend des opérations posées dans UN contexte (comme une fiche), et rend chaque grille
    avec ses champs et les items que le contexte leur associe. */
function rendre(specs: PosedSpec[]) {
	const ctx = createRenderContext();
	const balisage = specs.map(
		(spec) =>
			`<div class="op">${renderItem({ text: '', answer: 0, kind: 'posed', posed: spec }, ctx).balisage}</div>`,
	);
	const racine = document.createElement('div');
	racine.innerHTML = balisage.join('');
	const grilles: GrilleRendue[] = [...racine.querySelectorAll<HTMLElement>('.posee')].map(
		(g, i) => {
			const champs = [...g.querySelectorAll<HTMLInputElement>('input.ans')];
			return { spec: specs[i], champs, items: champs.map((c) => ctx.items[c.id]) };
		},
	);
	expect(grilles).toHaveLength(specs.length);
	return { ctx, racine, grilles };
}

const nbChiffres = (n: number): number => String(n).length;

describe('#808 critère 11 amendé : étiquette posedLigne (multiplication CE2 à deux chiffres)', () => {
	/* Une case notée est soit du résultat, soit d'une ligne : jamais les deux, jamais aucune.
	   Le nombre de cases de lignes est compté à la main (en-tête du fichier). */
	const cas: { spec: PosedSpec; nbLignes: number }[] = [
		{ spec: { op: 'x', a: 34, b: 12 }, nbLignes: 4 },
		{ spec: { op: 'x', a: 47, b: 26 }, nbLignes: 5 },
	];
	for (const { spec, nbLignes } of cas) {
		it(`${spec.a} × ${spec.b} : ${nbLignes} cases de lignes, ${nbChiffres(spec.a * spec.b)} du résultat, aucune case sans étiquette`, () => {
			const [g] = rendre([spec]).grilles;
			for (const it of g.items) expect(!!it.posedResult !== !!it.posedLigne).toBe(true);
			expect(g.items.filter((it) => it.posedLigne)).toHaveLength(nbLignes);
			expect(g.items.filter((it) => it.posedResult)).toHaveLength(nbChiffres(spec.a * spec.b));
		});
	}

	it('le groupe d’une ligne est celui du résultat de SA grille, deux grilles d’une fiche ne se mêlent pas', () => {
		const { grilles } = rendre([
			{ op: 'x', a: 34, b: 12 },
			{ op: 'x', a: 47, b: 26 },
		]);
		const groupes = grilles.map((g) => {
			const duResultat = new Set(g.items.flatMap((it) => it.posedResult?.groupe ?? []));
			const desLignes = new Set(g.items.flatMap((it) => it.posedLigne?.groupe ?? []));
			expect(duResultat.size).toBe(1);
			expect([...desLignes]).toEqual([...duResultat]);
			return [...duResultat][0];
		});
		expect(groupes[0]).not.toBe(groupes[1]);
	});

	it('échantillon de la leçon CE2 : lignes étiquetées si et seulement si le multiplicateur a deux chiffres', () => {
		const lecon = getLessonById(LECON);
		if (!lecon) throw new Error(`leçon absente du catalogue : ${LECON}`);
		let deuxChiffres = 0;
		let unChiffre = 0;
		for (let seed = 0; seed < 120; seed++) {
			const item = withSeed(808_000 + seed, () => genLessonItem(lecon, 'ce2'));
			const spec = item.posed;
			if (!spec) throw new Error(`item non posé (graine ${seed})`);
			const [g] = rendre([spec]).grilles;
			const etiquetees = g.items.filter((it) => it.posedLigne);
			for (const it of g.items) expect(!!it.posedResult !== !!it.posedLigne).toBe(true);
			if (spec.b >= 10) {
				deuxChiffres++;
				expect(etiquetees.length, `${spec.a} × ${spec.b}`).toBeGreaterThan(0);
			} else {
				unChiffre++;
				expect(etiquetees, `${spec.a} × ${spec.b}`).toHaveLength(0);
			}
		}
		// Plancher : l'échantillon doit contenir les deux formes, sinon il ne garde rien.
		expect(deuxChiffres).toBeGreaterThanOrEqual(10);
		expect(unChiffre).toBeGreaterThanOrEqual(10);
	});
});

describe('#808 critère 11 amendé : aucune étiquette posedLigne hors multiplication CE2 à deux chiffres', () => {
	const sansLignes: { nom: string; spec: PosedSpec }[] = [
		{ nom: 'addition 345 + 278', spec: { op: '+', a: 345, b: 278 } },
		{ nom: 'soustraction 503 − 278', spec: { op: '-', a: 503, b: 278 } },
		{ nom: 'multiplication à un chiffre 47 × 6', spec: { op: 'x', a: 47, b: 6 } },
	];
	for (const { nom, spec } of sansLignes) {
		it(`${nom} : toutes les cases sont du résultat, aucune n’est une ligne`, () => {
			const [g] = rendre([spec]).grilles;
			expect(g.items).toHaveLength(
				nbChiffres(
					spec.op === '+' ? spec.a + spec.b : spec.op === '-' ? spec.a - spec.b : spec.a * spec.b,
				),
			);
			for (const it of g.items) {
				expect(it.posedResult).toBeDefined();
				expect(it.posedLigne).toBeUndefined();
			}
		});
	}

	it('grille CM1 389 × 26 : garde posedGrille, aucune case posedLigne', () => {
		const [g] = rendre([{ op: 'x', a: 389, b: 26, variante: 'cm1' }]).grilles;
		// 389 × 6 = 2334, 389 × 20 = 7780, 10114 : au moins une ligne à remplir hors résultat.
		expect(g.items.length).toBeGreaterThan(nbChiffres(389 * 26));
		for (const it of g.items) {
			expect(it.posedGrille).toBeDefined();
			expect(it.posedLigne).toBeUndefined();
		}
	});
});

/* ---------- 4. Agrégation du journal (fiche, runner) ---------- */

/** Remplit des champs, un caractère par case dans l'ordre du document ; `_` = laissée vide. */
function ecrire(champs: HTMLInputElement[], saisie: string): void {
	expect(saisie).toHaveLength(champs.length);
	champs.forEach((c, i) => (c.value = saisie[i] === '_' ? '' : saisie[i]));
}

/** Remplit une grille : `lig` pour les cases hors résultat, `res` pour le résultat. Le tri
    passe par `posedResult` (étiquette d'avant l'amendement), pas par `posedLigne` : ce bloc
    teste l'agrégation, indépendamment de l'étiquette testée plus haut. */
function remplir(g: GrilleRendue, lig: string, res: string): void {
	ecrire(
		g.champs.filter((_, i) => !g.items[i].posedResult),
		lig,
	);
	ecrire(
		g.champs.filter((_, i) => g.items[i].posedResult),
		res,
	);
}

/** Corrige la fiche comme `verify` : lecture des saisies, notation, puis journal. */
function journal(rendu: ReturnType<typeof rendre>) {
	const champs = [...rendu.racine.querySelectorAll<HTMLInputElement>('input.ans')];
	const scored = lireSaisies(champs, rendu.ctx.items);
	const { statuses } = scoreItems(scored);
	return entreesJournalPosees(scored, statuses, LECON).map((e) => ({
		...e,
		text: norm(e.text),
		donnee: norm(e.donnee),
		attendue: norm(e.attendue),
	}));
}

describe('#808 critère 11 amendé : entreesJournalPosees, multiplication CE2 34 × 12', () => {
	const M = { op: 'x', a: 34, b: 12 } as const;

	it('résultat juste, lignes vides : UNE entrée « 408 (une ligne du calcul est fausse) », attendue 408', () => {
		const rendu = rendre([M]);
		remplir(rendu.grilles[0], '____', '408');
		expect(journal(rendu)).toEqual([
			{ text: '34 × 12', donnee: `408 (${MENTION})`, attendue: '408', lessonId: LECON },
		]);
	});

	it('résultat juste, une ligne fausse : UNE entrée avec la mention', () => {
		const rendu = rendre([M]);
		remplir(rendu.grilles[0], '7834', '408');
		expect(journal(rendu)).toEqual([
			{ text: '34 × 12', donnee: `408 (${MENTION})`, attendue: '408', lessonId: LECON },
		]);
	});

	it('lignes écrites, résultat vide : UNE entrée « (incomplet) »', () => {
		const rendu = rendre([M]);
		remplir(rendu.grilles[0], '6834', '___');
		expect(journal(rendu)).toEqual([
			{ text: '34 × 12', donnee: '(incomplet)', attendue: '408', lessonId: LECON },
		]);
	});

	it('tout juste : aucune entrée', () => {
		const rendu = rendre([M]);
		remplir(rendu.grilles[0], '6834', '408');
		expect(journal(rendu)).toEqual([]);
	});

	it('grille vierge : aucune entrée', () => {
		const rendu = rendre([M]);
		remplir(rendu.grilles[0], '____', '___');
		expect(journal(rendu)).toEqual([]);
	});

	it('résultat faux et lignes fausses : « 418 », sans la mention', () => {
		const rendu = rendre([M]);
		remplir(rendu.grilles[0], '7834', '418');
		expect(journal(rendu)).toEqual([
			{ text: '34 × 12', donnee: '418', attendue: '408', lessonId: LECON },
		]);
	});

	it('deux grilles : les lignes vides de la seconde ne donnent une entrée qu’à la seconde', () => {
		const rendu = rendre([M, { op: 'x', a: 47, b: 26 }]);
		remplir(rendu.grilles[0], '6834', '408');
		remplir(rendu.grilles[1], '_____', '1222');
		expect(journal(rendu)).toEqual([
			{ text: '47 × 26', donnee: `1222 (${MENTION})`, attendue: '1222', lessonId: LECON },
		]);
	});
});
