/* ============================================================
   #755 — homophones grammaticaux au CM1 : critères 15 et 16. Écrit AVANT
   l'implémentation : rouge à l'arrivée (sauf le témoin de couverture).

   Décision du mainteneur (24/12/2026) : les cinq leçons du CE2 sont ouvertes au CM1
   TELLES QUELLES (même leçon, même libellé), et y tirent leurs phrases dans leur banque
   du CE2. La banque CE2 de référence est relevée par l'API générique
   (`generate({ level: 'ce2' })`, tirage seedé) : elle ne dépend pas de la façon dont la
   donnée est rangée. Un témoin vérifie que ce relevé couvre bien TOUTE la banque
   d'aujourd'hui (`HOMOPHONE_PAIRS`), sans quoi une phrase CM1 juste pourrait manquer au
   relevé et faire rougir le test à tort.
   ============================================================ */
import { describe, it, expect } from 'vitest';
import { getLessonsByCategory, type LessonDef, type SchoolLevel } from '../src/core/catalog';
import { labelLecon } from '../src/core/levels';
import { HOMOPHONE_PAIRS } from '../src/data/francais/homophones';
import { exigeNiveau, lecon, tirer } from './cm1-755-lecture';

const PAIRES = ['a', 'et', 'on', 'son', 'ou'];
const ids = PAIRES.map((p) => `fr-homophones-${p}`);
const RELEVE_CE2 = 6000;
const TIRAGES_CM1 = 1200;

/** Items d'une leçon à un niveau, clé « énoncé ¦ réponse » → choix triés. */
function releve(l: LessonDef, niveau: SchoolLevel, n: number, graine: number): Map<string, string> {
	const out = new Map<string, string>();
	for (const v of tirer(l, niveau, n, graine)) {
		expect(v.choix, `${l.id} : item sans les deux graphies`).not.toBeNull();
		out.set(`${v.brut}¦${v.reponse}`, [...(v.choix ?? [])].sort().join(' / '));
	}
	return out;
}

describe('#755 critère 15 : les cinq homophones du CE2 figurent au catalogue CM1', () => {
	for (const id of ids) {
		it(id, () => {
			const l = lecon(id);
			expect(getLessonsByCategory('fr-orthographe', 'cm1').map((x) => x.id)).toContain(id);
			expect(l.levels).toContain('ce2');
			// Telles quelles : même libellé dans les deux classes.
			expect(labelLecon(l, 'cm1')).toBe(labelLecon(l, 'ce2'));
		});
	}
});

describe('#755 critère 16 : au CM1, les phrases viennent de la banque du CE2', () => {
	for (const id of ids) {
		it(id, () => {
			const l = lecon(id);
			exigeNiveau(l, 'cm1');
			const ce2 = releve(l, 'ce2', RELEVE_CE2, 1);
			const cm1 = releve(l, 'cm1', TIRAGES_CM1, 2);
			const etrangers = [...cm1.keys()].filter((k) => !ce2.has(k));
			expect(etrangers, 'phrase ou réponse absente de la banque CE2').toEqual([]);
			const choixDifferents = [...cm1].filter(([k, c]) => ce2.get(k) !== c);
			expect(choixDifferents, 'choix différents du CE2').toEqual([]);
		});
	}

	it('témoin : le relevé CE2 couvre toute la banque d’aujourd’hui', () => {
		for (const paire of HOMOPHONE_PAIRS) {
			const l = lecon(paire.id);
			const ce2 = releve(l, 'ce2', RELEVE_CE2, 1);
			const banque = [
				...paire.phrasesA.map((p) => `${p}¦${paire.options[0]}`),
				...paire.phrasesB.map((p) => `${p}¦${paire.options[1]}`),
			];
			expect(
				banque.filter((k) => !ce2.has(k)),
				l.id,
			).toEqual([]);
		}
	});
});
