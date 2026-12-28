/* ============================================================
   Fraction d'une grandeur (#758), critère 12 : `num-frac-collection` et
   `math-div-moitie-quart` ne changent pas.

   Fichier À PART de `fraction-grandeur.test.ts` : celui-là importe le module de la
   nouvelle leçon, et son échec à l'import (avant le code) ne doit pas emporter ce
   garde-fou, qui est VERT avant le code et doit le rester après.

   Empreinte : pour chaque niveau de la leçon, 30 items tirés graines fixes par
   l'entrée publique `genLessonItem` (énoncé, réponse, figure, texte lu, format de
   saisie), plus ce qui encadre la fiche (libellé, catégorie, rubrique, niveaux,
   sprint, consigne). Hachée en SHA-256. Les valeurs ont été RELEVÉES sur le code
   d'avant #758 (commit ab7a8de), pas recalculées depuis l'implémentation.

   Ce que l'empreinte attrape, concrètement : #758 touche `fraction-text.ts` (noms de
   dénominateurs), `catalog.ts` (propagation d'un nouveau champ dans `genLessonItem`)
   et le format `text` (champ `correction`). Un nom de fraction qui change dans un
   `aria-label` de figure, un champ qui apparaît sur l'item d'une de ces deux leçons
   ou un tirage qui consomme l'aléa autrement change le hachage.

   Si une évolution VOULUE de l'une de ces deux leçons fait rougir ce test plus tard,
   c'est attendu : relever la nouvelle valeur dans le message d'échec, et dire dans la
   PR pourquoi la leçon change.
   ============================================================ */
import { describe, it, expect } from 'vitest';
import { createHash } from 'node:crypto';
import { genLessonItem, getLessonById } from '../src/core/catalog';
import type { SchoolLevel } from '../src/core/catalog';
import { consignePourNiveau } from '../src/core/exercise';
import { withSeed } from '../src/core/utils';

const GRAINES = Array.from({ length: 30 }, (_, i) => i + 1);

/** Empreintes relevées AVANT #758, par leçon puis par niveau. */
const EMPREINTES_AVANT_758: Record<string, Partial<Record<SchoolLevel, string>>> = {
	'num-frac-collection': {
		ce2: '4c3e766d03c69fbc4a1f25765def317ab1a4263e74b3d62f24fe662493e8e320',
		cm1: '4be4e463f61c76dadd64a07e5c352d687d87cde8118b831c97c598dd921490e0',
	},
	// Catalogue : CE2 seule. Le réglage CM1 du moteur est éprouvé quand même (cf. plus bas).
	'math-div-moitie-quart': {
		ce2: '7c35a2ba802a66ae75ec36a25166c4431c79c23f98af9b1a34344123dfa8be04',
		cm1: 'd9257db56f3130e23e91548fb06f84ea814b93fcc21d640cdba2c89ca39c1fe6',
	},
};

/** Niveaux éprouvés : ceux du catalogue ET ceux que le moteur sait tirer. Le moteur de
 *  `math-div-moitie-quart` porte un réglage CM1 que le catalogue ne surface pas (leçon
 *  CE2 seule) : il fait partie de la leçon, et un changement de son réglage passerait
 *  sinon inaperçu. */
function niveauxEprouves(id: string): SchoolLevel[] {
	const lesson = getLessonById(id);
	if (!lesson) throw new Error(`leçon ${id} absente du catalogue`);
	return [...new Set([...lesson.levels, ...(lesson.exerciseType.levels ?? [])])].sort();
}

function contenu(id: string, niveau: SchoolLevel): string {
	const lesson = getLessonById(id);
	if (!lesson) throw new Error(`leçon ${id} absente du catalogue`);
	const cadre = {
		label: lesson.label,
		category: lesson.category,
		rubrique: lesson.rubrique,
		levels: lesson.levels,
		excludeFromSprint: lesson.excludeFromSprint,
		consigne: consignePourNiveau(lesson.exerciseType, niveau),
	};
	const items = GRAINES.map((g) => withSeed(g, () => genLessonItem(lesson, niveau)));
	return JSON.stringify({ cadre, items });
}

function empreinte(id: string, niveau: SchoolLevel): string {
	return createHash('sha256').update(contenu(id, niveau)).digest('hex');
}

describe("critère 12 : les leçons voisines de la fraction d'une grandeur ne changent pas", () => {
	it('l’empreinte est stable dans un même processus (sinon le hachage ne garderait rien)', () => {
		// Un compteur global (identifiant de figure, par exemple) rendrait l'empreinte
		// dépendante de l'ordre des tests : on le verrait ici avant d'accuser #758.
		for (const id of Object.keys(EMPREINTES_AVANT_758)) {
			for (const niveau of niveauxEprouves(id)) {
				expect(contenu(id, niveau)).toBe(contenu(id, niveau));
			}
		}
	});

	for (const [id, parNiveau] of Object.entries(EMPREINTES_AVANT_758)) {
		it(`critère 12 : ${id} tire exactement les mêmes items, à chacun de ses niveaux`, () => {
			const lesson = getLessonById(id);
			expect(lesson, `${id} a disparu du catalogue`).toBeDefined();
			// Une seule comparaison par leçon : le message d'échec montre TOUS les niveaux, et
			// un niveau ajouté ou retiré (qui fait partie de ce qui ne doit pas changer) y
			// apparaît comme une clé en trop ou manquante.
			const releve = Object.fromEntries(niveauxEprouves(id).map((n) => [n, empreinte(id, n)]));
			expect(releve, `${id} : les items tirés ont changé`).toEqual(parNiveau);
		});
	}
});
