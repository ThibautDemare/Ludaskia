/* ============================================================
   Lecture vocale de la case □ (#826, contrat § 5, D4).

   La case d'une égalité à trous se dit « combien » : sans règle, le moteur vocal reçoit le
   caractère U+25A1 (lu « carré blanc », ou rien). Nécessaire pour le panneau d'aide du
   nombre manquant, dont les étapes passent par `texteParle` ; les items, eux, ont leur
   `parle`.

   Fichier séparé du module des égalités : il ne l'importe pas, donc ses gardes de
   non-régression (vertes avant le code) tournent dès aujourd'hui.
   ============================================================ */
import { describe, it, expect } from 'vitest';
import { texteParle } from '../src/core/tts-text';
import { genLessonItem, getAllLessons, getLessonById } from '../src/core/catalog';
import { etayagePour } from '../src/core/etayage';
import { consignePourNiveau } from '../src/core/exercise';
import { withSeed } from '../src/core/utils';

describe('la case □ se dit « combien » (contrat § 5)', () => {
	it.each([
		// 1. Égalité seule.
		['□ + 25 = 80', 'combien plus 25 égale 80'],
		// 3. Texte linéaire d'un item retourné : la raison du `parle` de la leçon □.
		['80 = □ + 25, donc □ = @', '80 égale combien plus 25, donc combien égale'],
		// 4. Dans une phrase d'étayage.
		['Dans □ + 30 = 70, cherche…', 'Dans combien plus 30 égale 70, cherche…'],
	])('%s', (affiche, dit) => {
		expect(texteParle(affiche)).toBe(dit);
	});
});

/* Gardes vertes avant le code. Ce qui fait rougir chacune est dit en commentaire, mutation
   jouée sur un témoin de `texteParle` (30/12/2026). */
describe('textes sans case : inchangés (contrat § 5)', () => {
	it.each([
		// 2. Le `parle` de la leçon □ (« Combien ÷ 4 = 9 ? ») : « Combien » reste tel quel.
		// Rougit si la règle de la case réécrit aussi le mot (mutation jouée : règle
		// /□|combien/gi → « combien », rouge sur la majuscule).
		['Combien ÷ 4 = 9 ?', 'Combien divisé par 4 égale 9 ?'],
		// 5. Leçon à lettre : la lettre n'est pas une case. Rougit si la règle s'étend aux
		// lettres seules (mutation jouée : /□|\b[nab]\b/g, rouge).
		[
			'7 × n = 56. Quel nombre se cache derrière la lettre n ?',
			'7 fois n égale 56. Quel nombre se cache derrière la lettre n ?',
		],
	])('%s', (affiche, dit) => {
		expect(texteParle(affiche)).toBe(dit);
	});
});

/* 6. « Un texte sans □ est inchangé » : balayage du contenu réel. Tout ce que l'appli passe
   à `texteParle` pour une leçon : l'énoncé (ou son `parle`), la consigne, le titre, la
   règle et les étapes de l'étayage. Sans « □ » dans la source, « combien » ne doit pas
   apparaître s'il n'y était pas. Rougit si la règle attrape un autre signe (mutation
   jouée : /[□?]/g, rouge sur les consignes en question). */
const PLANCHER_TEXTES = 500;

describe('contenu existant : « combien » n’apparaît que là où il y a une case', () => {
	it('items, consignes et étayages de toutes les leçons', () => {
		const textes = new Map<string, string>();
		for (const lesson of getAllLessons()) {
			const modes = lesson.exerciseType.modes?.map((m) => m.id) ?? [undefined];
			for (const level of lesson.levels) {
				const consigne = consignePourNiveau(lesson.exerciseType, level);
				if (consigne) textes.set(consigne, `${lesson.id} (consigne)`);
				for (const mode of modes) {
					const etayage = etayagePour(lesson, level, mode);
					for (const t of [etayage?.titre, etayage?.regle, ...(etayage?.etapes ?? [])])
						if (t) textes.set(t, `${lesson.id} (étayage)`);
					for (let g = 1; g <= 3; g++) {
						const item = withSeed(g, () => genLessonItem(lesson, level, mode));
						textes.set(item.parle ?? item.text, `${lesson.id} (item)`);
					}
				}
			}
		}
		const ecarts: string[] = [];
		let sansCase = 0;
		for (const [source, ou] of textes) {
			if (source.includes('□')) continue;
			sansCase++;
			const dit = texteParle(source);
			if (/combien/i.test(dit) && !/combien/i.test(source))
				ecarts.push(`${ou} : « ${source} » lu « ${dit} »`);
		}
		expect(sansCase).toBeGreaterThanOrEqual(PLANCHER_TEXTES);
		expect(ecarts.slice(0, 8), `${ecarts.length} écart(s)`).toEqual([]);
	});
});

describe('panneau d’aide du nombre manquant : la case de l’exemple s’entend', () => {
	it('règle et étapes lues : aucune case transmise au moteur, « combien » à la place', () => {
		const lecon = getLessonById('math-nombre-manquant');
		expect(lecon, 'leçon math-nombre-manquant absente du catalogue').toBeDefined();
		if (!lecon) return;
		const contenu = etayagePour(lecon, 'cm1');
		const textes = [contenu?.regle ?? '', ...(contenu?.etapes ?? [])];
		const avecCase = textes.filter((t) => t.includes('□'));
		expect(avecCase.length, 'l’exemple de l’étayage n’a pas de case').toBeGreaterThan(0);
		for (const t of avecCase) {
			const dit = texteParle(t);
			expect(dit).not.toContain('□');
			expect(dit).toMatch(/combien/);
		}
	});
});
