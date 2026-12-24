/* ============================================================
   #755 — français CM1 : critères COMMUNS (1 à 4) et non-régression CE2 (21).

   Écrit AVANT l'implémentation (skill /cadrer) : rouge à l'arrivée, sauf le critère 21,
   vert dès maintenant et qui doit le rester.

   Leçons concernées :
   - rouvertes au CM1 : accord sujet-verbe, participe passé avec être, classes de mots
     (adverbes) ;
   - ouvertes telles quelles au CM1 : les cinq homophones du CE2 ;
   - nouvelles, CM1 seulement : « nom ou verbe », polysémie.

   Critère 21 : l'empreinte CE2 de chaque leçon rouverte ou ouverte (énoncé, réponse,
   choix, consigne, explication, texte lu, libellés, consigne de fiche, modes) est figée
   ici, graine par graine, sur le code d'avant #755 (origin/main du 24/12/2026). Lecture
   stricte assumée : une réécriture qui tire les MÊMES items CE2 dans un autre ordre
   d'aléa la fait rougir aussi. Pour régénérer une empreinte après un changement CE2
   VOULU (et acté sur l'issue), lancer ce fichier et recopier la valeur reçue.

   Critère 3 : le chemin écran (le runner appelle `capterErreur`) est tenu par les gates
   existants (`erreurs-journal-gate`, `journal-couverture`, `couverture-e2e-gate`). Ici,
   la moitié logique : l'item CM1 d'une leçon donne une entrée de journal complète, rangée
   en CM1.

   Critère 4 : la fiche imprimée est `genItems(leçon, QUESTIONS_PAR_FICHE, niveau)` rendue
   deux fois sous la même graine (`buildPrintableDOM`) ; le corrigé révèle `item.answer`.
   On vérifie donc, sur ces items-là : réponse acceptée, unique parmi les choix imprimés,
   et contenu réellement CM1 (aucune phrase CE2) pour les leçons qui ont une banque CM1.
   La structure du corrigé (mêmes questions, même ordre) est tenue par `impression-gate`.
   ============================================================ */
import { createHash } from 'node:crypto';
import { beforeEach, describe, it, expect } from 'vitest';
import {
	genLessonItem,
	getLessonsByCategory,
	type LessonDef,
	type SchoolLevel,
} from '../src/core/catalog';
import { consignePourNiveau, type Exercise } from '../src/core/exercise';
import { labelImpressionLecon, labelLecon } from '../src/core/levels';
import { withSeed } from '../src/core/utils';
import { genItems, QUESTIONS_PAR_FICHE } from '../src/core/build';
import { checkItemAnswer, type Item } from '../src/core/items';
import { capterErreur } from '../src/ui/erreur-capture';
import { attendueLisibleItem, saisieLisibleItem } from '../src/core/erreur-representation';
import { chargerErreursFor } from '../src/core/erreurs-journal';
import { activeProfile, initProfiles, touchActiveProfile } from '../src/core/profiles';
import { setOnDataWrite } from '../src/core/storage';
import { exigeNiveau, lecon, modesDe, mots, phrasesDe, tirer, type Vue } from './cm1-755-lecture';

beforeEach(() => {
	localStorage.clear();
	setOnDataWrite(touchActiveProfile);
	initProfiles();
});

type Statut = 'rouverte' | 'ouverte' | 'nouvelle';
interface Cible {
	id: string;
	categorie: string;
	statut: Statut;
	/** La leçon a sa PROPRE banque CM1 (critère 2) ; faux pour les homophones (critère 16). */
	banqueCm1: boolean;
}

const HOMOPHONES = ['a', 'et', 'on', 'son', 'ou'].map((p): Cible => ({
	id: `fr-homophones-${p}`,
	categorie: 'fr-orthographe',
	statut: 'ouverte',
	banqueCm1: false,
}));
const CIBLES: Cible[] = [
	{
		id: 'fr-gram-accord-sujet-verbe',
		categorie: 'fr-grammaire',
		statut: 'rouverte',
		banqueCm1: true,
	},
	{
		id: 'fr-accords-participe-etre',
		categorie: 'fr-orthographe',
		statut: 'rouverte',
		banqueCm1: true,
	},
	{ id: 'fr-gram-classes', categorie: 'fr-grammaire', statut: 'rouverte', banqueCm1: true },
	...HOMOPHONES,
	{ id: 'fr-gram-nom-ou-verbe', categorie: 'fr-grammaire', statut: 'nouvelle', banqueCm1: true },
	{ id: 'fr-vocab-polysemie', categorie: 'fr-vocabulaire', statut: 'nouvelle', banqueCm1: true },
];
const AVEC_CE2 = CIBLES.filter((c) => c.statut !== 'nouvelle');
const CRITERE_2 = CIBLES.filter((c) => c.statut === 'rouverte');

/* Phrases d'un item (critère 2, contenu CM1 du critère 4) : `phrasesDe` du module de
   lecture ; un « clic sur le mot » a pour phrase ses mots joints. */
function phrasesVue(v: Vue): string[] {
	if (v.format === 'clicMot')
		return [mots(v.brut).join(' ')].filter((p) => p.split(' ').length >= 3);
	return phrasesDe(v.brut, v.reponse);
}
/** Toutes les phrases d'une leçon à un niveau, sur un tirage seedé (déterministe). */
const phrasesTirees = (l: LessonDef, niveau: SchoolLevel, n: number): Set<string> =>
	new Set(tirer(l, niveau, n).flatMap(phrasesVue));

describe('#755 critère 1 : chaque leçon figure au catalogue CM1 de sa catégorie', () => {
	for (const c of CIBLES) {
		it(`${c.id} (${c.categorie}, ${c.statut})`, () => {
			const l = lecon(c.id);
			expect(l.category).toBe(c.categorie);
			expect(getLessonsByCategory(l.category, 'cm1').map((x) => x.id)).toContain(c.id);
			if (c.statut === 'nouvelle') expect(l.levels).toEqual(['cm1']);
			// Rouverte ou ouverte : elle ne quitte pas le CE2 (critère 21, côté catalogue).
			else expect(getLessonsByCategory(l.category, 'ce2').map((x) => x.id)).toContain(c.id);
		});
	}
});

describe('#755 critère 2 : aucune phrase CM1 n’est une phrase CE2 (accord, participe, adverbes)', () => {
	/* Témoin (vert dès maintenant) : la lecture trouve bien des phrases dans chaque banque
	   CE2, dans ses formats d'aujourd'hui (« Le chat (voir) → @ », « Il est parti. →
	   Elle est @. », « Quel est l'adverbe ? « … » : @ »). Sans lui, une banque CE2 lue à
	   vide laisserait passer au CM1 n'importe quelle phrase recopiée. */
	it('témoin : la lecture des phrases trouve chaque banque CE2', () => {
		for (const c of CRITERE_2) {
			const ce2 = phrasesTirees(lecon(c.id), 'ce2', 2500);
			expect(ce2.size, c.id).toBeGreaterThan(20);
		}
		// Lecture des formats eux-mêmes : témoins de `phrasesDe` (cm1-755-lecture.test.ts).
	});

	for (const c of CRITERE_2) {
		it(c.id, () => {
			const l = lecon(c.id);
			exigeNiveau(l, 'cm1');
			const ce2 = phrasesTirees(l, 'ce2', 2500);
			const cm1 = phrasesTirees(l, 'cm1', 1200);
			// Plancher : une leçon CM1 sans aucune phrase rendrait la comparaison vide.
			expect(cm1.size, 'aucune phrase tirée au CM1').toBeGreaterThan(10);
			const communes = [...cm1].filter((p) => ce2.has(p));
			expect(communes, 'phrases CM1 reprises du CE2').toEqual([]);
		});
	}
});

describe('#755 critère 3 : une erreur au CM1 arrive au journal, complète et rangée en CM1', () => {
	for (const c of CIBLES) {
		it(c.id, () => {
			const l = lecon(c.id);
			exigeNiveau(l, 'cm1');
			for (const mode of modesDe(l)) {
				withSeed(3, () => {
					for (let i = 0; i < 12; i++) {
						localStorage.clear();
						initProfiles();
						const item = genLessonItem(l, 'cm1', mode);
						const attendue = String(item.answer);
						const fausse =
							item.choices?.find((ch) => !checkItemAnswer(item, ch)) ??
							(checkItemAnswer(item, attendue + 'x') ? '???' : attendue + 'x');
						const ou = `${c.id} [mode ${mode ?? '-'}] « ${item.text} »`;
						expect(checkItemAnswer(item, fausse), ou).toBe(false);
						capterErreur({
							text: item.text,
							figure: item.figure,
							donnee: saisieLisibleItem(item, fausse),
							attendue: attendueLisibleItem(item),
							lessonId: l.id,
							mode: 'lecon',
							niveau: 'cm1',
						});
						const [e] = chargerErreursFor(activeProfile().uuid);
						expect(e, `${ou} : rien au journal`).toBeDefined();
						expect(e.lessonId).toBe(l.id);
						expect(e.niveau, `${ou} : rangée hors CM1`).toBe('cm1');
						// Énoncé lisible hors de l'appli : plus que le trou.
						expect(e.question.replace(/[…\s]/g, '').length, ou).toBeGreaterThan(3);
						expect(e.donnee, ou).toBe(saisieLisibleItem(item, fausse));
						expect(e.attendue.trim(), ou).not.toBe('');
						expect(e.attendue, ou).not.toBe(e.donnee);
					}
				});
			}
		});
	}
});

describe('#755 critère 4 : la fiche imprimée CM1 a un corrigé juste', () => {
	/* Items de la fiche imprimée : exactement ceux que `buildPrintableDOM` rend sous sa
	   graine (feuille puis corrigé), cf. `fichesPagesForIds` → `buildLessonFiche`. */
	const fiche = (l: LessonDef, graine: number): Item[] =>
		withSeed(graine, () => genItems(l, QUESTIONS_PAR_FICHE, 'cm1'));

	for (const c of CIBLES) {
		it(c.id, () => {
			const l = lecon(c.id);
			exigeNiveau(l, 'cm1');
			const ce2 = c.statut === 'rouverte' ? phrasesTirees(l, 'ce2', 2500) : new Set<string>();
			for (let g = 1; g <= 25; g++) {
				const items = fiche(l, g);
				expect(items.length, `graine ${g} : fiche vide`).toBeGreaterThan(0);
				for (const it of items) {
					const ou = `graine ${g} « ${it.text} »`;
					const rep = String(it.answer);
					expect(checkItemAnswer(it, rep), `${ou} : le corrigé révèle une réponse refusée`).toBe(
						true,
					);
					if (it.choices?.length) {
						expect(it.choices, ou).toContain(rep);
						// Sur papier, une seule case est juste.
						expect(
							it.choices.filter((ch) => checkItemAnswer(it, ch)),
							ou,
						).toEqual([rep]);
					}
					if (c.banqueCm1 && c.statut === 'rouverte') {
						for (const p of phrasesDe(it.text, rep))
							expect(ce2.has(p), `${ou} : phrase CE2 sur la fiche CM1`).toBe(false);
					}
				}
			}
		});
	}
});

/* ============================================================
   Critère 21 — empreinte CE2, figée sur le code d'avant #755.
   ============================================================ */
const GRAINES_CE2 = 150;
const CHAMPS_VISIBLES = new Set([
	'type',
	'question',
	'answer',
	'answers',
	'choices',
	'consigne',
	'explication',
	'parle',
	'tokens',
	'cibleIndices',
]);

/** Ce que l'enfant voit ou entend d'un exercice (les champs ajoutés plus tard n'y entrent
    pas : un drapeau technique nouveau ne compte pas comme un changement CE2). */
function champsVisibles(ex: Exercise): Record<string, unknown> {
	const o: Record<string, unknown> = {};
	for (const [k, v] of Object.entries(ex)) if (CHAMPS_VISIBLES.has(k) && v !== undefined) o[k] = v;
	if (ex.type === 'qcm' && ex.choicesView)
		o.choicesView = ex.choicesView.map((v) => [v.label, v.html.balisage]);
	return o;
}

function empreinteCe2(l: LessonDef, premiere = 1): string {
	const t = l.exerciseType;
	const h = createHash('sha256');
	h.update(
		JSON.stringify({
			label: labelLecon(l, 'ce2'),
			labelImpression: labelImpressionLecon(l, 'ce2'),
			consigneFiche: consignePourNiveau(t, 'ce2') ?? null,
			modes: t.modes?.map((m) => [m.id, m.label]) ?? null,
		}),
	);
	for (const mode of modesDe(l)) {
		for (let g = premiere; g < premiere + GRAINES_CE2; g++) {
			h.update(
				JSON.stringify(champsVisibles(withSeed(g, () => t.generate({ level: 'ce2', mode })))),
			);
		}
	}
	return h.digest('hex');
}

/* Valeurs relevées le 24/12/2026 sur origin/main (a0e8c6e), avant toute ligne de #755. */
const EMPREINTES_CE2: Record<string, string> = {
	'fr-gram-accord-sujet-verbe': '2c62a759c641c71de3129e0ca7cbfddb6ab41d97d22f913d080c926c9f6ce899',
	'fr-accords-participe-etre': '7f36886f385107040c3e7bba0854318da33527b18150c43d7b8ea5704f126d27',
	'fr-gram-classes': '2d7049e4b7ca5cc1b9390ca1aca32f70ea902147f9dd3207e3962d906d2face3',
	'fr-homophones-a': '95130d799489920fc4f80f4b311e9bd3bddcece33f47a973dc093e2c5afb5007',
	'fr-homophones-et': '4204867a97d99df0eeaf4326b68748b8eee442848227becb1223e36026ffb70e',
	'fr-homophones-on': '3999a0ac3b00d9a53319b113301766205182ca92e2363610caf9fcbfdb989dff',
	'fr-homophones-son': '108df4d1e1b43f290f7d961a4a326a1467abdee49a30e78d6292baa2bf12c45c',
	'fr-homophones-ou': 'a7513fbee3c82c6c3510a0ab1c2ddf60ee89bd5b1b8137fc1d09b18dfe1ec85c',
};

describe('#755 critère 21 : aucune leçon rouverte ne change au CE2', () => {
	it('chaque leçon rouverte ou ouverte a son empreinte figée (inventaire complet)', () => {
		expect(Object.keys(EMPREINTES_CE2).sort()).toEqual(AVEC_CE2.map((c) => c.id).sort());
	});

	for (const c of AVEC_CE2) {
		it(`${c.id} : mêmes items CE2, graine par graine (${GRAINES_CE2} graines × chaque mode)`, () => {
			const l = lecon(c.id);
			expect(l.levels).toContain('ce2');
			const recue = empreinteCe2(l);
			expect(recue, `empreinte CE2 reçue : ${recue}`).toBe(EMPREINTES_CE2[c.id]);
		});
	}

	/* Témoins de falsifiabilité (sans toucher au code) : l'empreinte est déterministe, mais
	   elle bouge dès que le tirage CE2 bouge — sinon le test ci-dessus serait vert à vide. */
	it('témoin : l’empreinte est stable d’un calcul à l’autre', () => {
		const l = lecon('fr-gram-accord-sujet-verbe');
		expect(empreinteCe2(l)).toBe(empreinteCe2(l));
	});
	it('témoin : décaler les graines d’un cran change l’empreinte de chaque leçon', () => {
		for (const c of AVEC_CE2) {
			const l = lecon(c.id);
			expect(empreinteCe2(l, 2), c.id).not.toBe(empreinteCe2(l, 1));
		}
	});
	it('témoin : un seul caractère changé dans un énoncé change l’empreinte d’un item', () => {
		const ex = withSeed(1, () => lecon('fr-homophones-a').exerciseType.generate({ level: 'ce2' }));
		const a = JSON.stringify(champsVisibles(ex));
		const b = JSON.stringify(
			champsVisibles(ex.type === 'qcm' ? { ...ex, question: ex.question + ' ' } : ex),
		);
		expect(b).not.toBe(a);
	});
});
