/* ============================================================
   Lecture vocale des parenthèses de calcul (#825, lecture du 29/12/2026).

   « 6 × (4 + 3) » lu « 6 fois 4 plus 3 » désigne un autre calcul : les parenthèses d'un
   calcul sont dites (« ouvre la parenthèse », « ferme la parenthèse »), celles de la prose
   ne le sont pas. Attendus : les quatorze entrées du contrat technique, signe moins de
   l'énoncé en « - » ASCII (arbitrage 1), sans virgule de pause (arbitrage 2).

   Fichier séparé de `calcul-parentheses.test.ts` : il ne dépend pas du module de la
   leçon, donc ses gardes de non-régression (vertes avant le code) tournent dès
   aujourd'hui, et ne tombent pas avec l'import manquant de l'autre fichier.
   ============================================================ */
import { describe, it, expect } from 'vitest';
import { texteParle } from '../src/core/tts-text';
import { genLessonItem, getAllLessons } from '../src/core/catalog';
import { etayagePour } from '../src/core/etayage';
import { consignePourNiveau } from '../src/core/exercise';
import { withSeed } from '../src/core/utils';

describe('parenthèses de calcul : dites (#825)', () => {
	it.each([
		// 1. Parenthèse en fin, multiplication.
		['6 × (4 + 3) = @', '6 fois ouvre la parenthèse 4 plus 3 ferme la parenthèse égale'],
		// 2. Parenthèse en tête : la lecture commence par l'ouverture.
		['(12 - 5) × 4 = @', 'ouvre la parenthèse 12 moins 5 ferme la parenthèse fois 4 égale'],
		// 3. Soustraction d'une parenthèse.
		['40 - (12 + 9) = @', '40 moins ouvre la parenthèse 12 plus 9 ferme la parenthèse égale'],
		// 4. Deux soustractions.
		['30 - (15 - 6) = @', '30 moins ouvre la parenthèse 15 moins 6 ferme la parenthèse égale'],
		// 5. Le signe moins typographique se lit pareil.
		['40 \u2212 (12 + 9) = @', '40 moins ouvre la parenthèse 12 plus 9 ferme la parenthèse égale'],
		// 6. Dans une phrase (étayage) : la virgule reste collée à la fermeture.
		[
			"Cherche le calcul entre parenthèses : dans 5 × (2 + 6), c'est 2 + 6.",
			"Cherche le calcul entre parenthèses : dans 5 fois ouvre la parenthèse 2 plus 6 ferme la parenthèse, c'est 2 plus 6.",
		],
		// 7. Décimal dans la parenthèse : épelé comme ailleurs.
		[
			'2 × (3,5 + 1) = @',
			'2 fois ouvre la parenthèse 3 virgule cinq plus 1 ferme la parenthèse égale',
		],
	])('%s', (affiche, dit) => {
		expect(texteParle(affiche)).toBe(dit);
	});
});

/* Gardes vertes avant le code. Ce qui fait rougir chacune est dit en commentaire : mutation
   jouée sur un témoin de `texteParle`, pas seulement raisonnée. « Toute parenthèse dite »
   les fait toutes rougir, sauf la dernière (aucune parenthèse). */
describe('parenthèses de prose : inchangées (#825)', () => {
	it.each([
		// Contenu en mots.
		[
			'Range les nombres (du plus petit au plus grand).',
			'Range les nombres (du plus petit au plus grand).',
		],
		// Fraction : « / » n'est pas un signe de la règle, et il n'y a pas de signe voisin.
		['Un quart (1/4) de 20 €', 'Un quart (1/4) de 20 euros'],
		// Contenu avec « = » (forme de correctionFractionGrandeur). Sans signe voisin : rougit
		// si la condition « opérande d'un calcul » saute, PAS si seul « = » est admis dans le
		// contenu (mutation jouée : reste vert). La condition « = » est gardée à part, par le
		// test « 6 × (4 + 3 = 7) » plus bas.
		["C'est un seul quart (20 ÷ 4 = 5).", "C'est un seul quart (20 divisé par 4 égale 5)."],
		// Calcul en aparté, sans signe voisin. Rougit si la condition « opérande d'un
		// calcul » saute.
		[
			"L'autre moitié reste dans la centaine (345 + 29).",
			"L'autre moitié reste dans la centaine (345 plus 29).",
		],
		// Un seul nombre. Rougit si le contenu n'exige plus d'opération (et que la condition
		// du signe voisin saute aussi).
		[
			'Le résultat exact (5250) est un nombre à 4 chiffres.',
			'Le résultat exact (5250) est un nombre à 4 chiffres.',
		],
		// Signes collés dans des parenthèses opérandes (fiche CM1 de distributivité).
		// Rougit si un contenu à signes collés est admis.
		['45 × 21 = (45×20) + (45×1)', '45 fois 21 égale (45×20) plus (45×1)'],
		// Le mot seul.
		['Calcule. Commence par les parenthèses.', 'Calcule. Commence par les parenthèses.'],
	])('%s', (affiche, dit) => {
		expect(texteParle(affiche)).toBe(dit);
	});

	// Relecture qualité (#825) : une parenthèse qui contient « = » n'est pas un calcul seul,
	// même opérande d'un signe. Seule entrée qui garde la condition « sans = » du contenu
	// (l'entrée « 20 ÷ 4 = 5 » n'a pas de signe voisin). Rougit si « = » entre dans les signes
	// admis du contenu (CONTENU_CALCUL de src/core/tts-text.ts : `[+\-−×÷=]` au lieu de
	// SIGNE_CALCUL ; mutation jouée sur un témoin le 29/12/2026, rouge). Vert sur le code.
	it('6 × (4 + 3 = 7) : contenu avec « = », parenthèses non dites malgré le signe voisin', () => {
		expect(texteParle('6 × (4 + 3 = 7)')).not.toMatch(/parenthèse/i);
	});
});

/* « Aucune lecture existante ne change » : balayage du contenu réel, hors leçon #825.
   Tout ce que l'appli passe à `texteParle` pour une leçon : l'énoncé de l'item (ou son
   `parle`), la consigne, le titre, la règle et les étapes de l'étayage. Une parenthèse de
   ce contenu doit traverser la lecture telle quelle, et « parenthèse » ne doit pas y être
   dit. */
// Mesuré le 29/12/2026 : 74 textes distincts à parenthèses. Ce balayage attrape une règle
// qui dirait les parenthèses de prose en bloc (mutation jouée : rouge sur les étayages de
// math-ajouter-9-19-29) ; il ne voit pas l'oubli d'UNE condition, faute de contenu réel à
// parenthèse de calcul : ce sont les entrées ci-dessus qui le gardent.
const PLANCHER_TEXTES_A_PARENTHESES = 50;

describe('contenu existant : aucune parenthèse n’est dite (#825)', () => {
	it('items, consignes et étayages de toutes les leçons existantes', () => {
		const textes = new Map<string, string>();
		for (const lesson of getAllLessons()) {
			if (lesson.id === 'math-calcul-parentheses') continue;
			const modes = lesson.exerciseType.modes?.map((m) => m.id) ?? [undefined];
			for (const level of lesson.levels) {
				const consigne = consignePourNiveau(lesson.exerciseType, level);
				if (consigne) textes.set(consigne, `${lesson.id} (consigne)`);
				for (const mode of modes) {
					const etayage = etayagePour(lesson, level, mode);
					for (const t of [etayage?.titre, etayage?.regle, ...(etayage?.etapes ?? [])])
						if (t) textes.set(t, `${lesson.id} (étayage)`);
					for (let g = 1; g <= 6; g++) {
						const item = withSeed(g, () => genLessonItem(lesson, level, mode));
						textes.set(item.parle ?? item.text, `${lesson.id} (item)`);
					}
				}
			}
		}
		const ouvrantes = (s: string): number => (s.match(/\(/g) ?? []).length;
		const ecarts: string[] = [];
		let avecParentheses = 0;
		for (const [source, ou] of textes) {
			const visible = source.replace(/<[^>]*>/g, ' ');
			if (ouvrantes(visible) === 0) continue;
			avecParentheses++;
			const dit = texteParle(source);
			if (/parenthèse/i.test(dit) && !/parenthèse/i.test(visible))
				ecarts.push(`${ou} : « ${source} » lu « ${dit} »`);
			else if (ouvrantes(dit) !== ouvrantes(visible))
				ecarts.push(`${ou} : parenthèse perdue, « ${source} » lu « ${dit} »`);
		}
		// Plancher : sans contenu à parenthèses, le balayage serait vert à vide.
		expect(avecParentheses).toBeGreaterThanOrEqual(PLANCHER_TEXTES_A_PARENTHESES);
		expect(ecarts.slice(0, 8), `${ecarts.length} écart(s)`).toEqual([]);
	});
});
