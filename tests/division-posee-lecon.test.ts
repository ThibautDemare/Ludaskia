/* ============================================================
   #801 — Division posée CM1 : la leçon, son générateur, son étayage (critères 1, 2, 11, 16).
   ------------------------------------------------------------
   Écrits AVANT l'implémentation, depuis les critères de l'issue et le contrat d'interface
   (§1 et §5) : rouges tant que la leçon `calc-division-posee` n'existe pas.

   Les proportions sont recalculées ici depuis chaque tirage, par la règle de l'école,
   jamais lues dans le générateur :
   - premier dividende partiel à 1 chiffre si le premier chiffre du dividende contient
     déjà le diviseur, à 2 chiffres sinon ;
   - zéro au quotient si l'écriture de ⌊D ÷ v⌋ contient un 0 (618 ÷ 3 = 206, 60 ÷ 3 = 20) ;
   - reste nul si v divise D.
   Bornes : cible ± 5 points ; un plancher « au moins x % » se vérifie à x − 5 % observé.
   ============================================================ */
import { describe, it, expect } from 'vitest';
import { getLessonById, getLessonsByCategory, type LessonDef } from '../src/core/catalog';
import type { Exercise } from '../src/core/exercise';
import { etayagePour } from '../src/core/etayage';
import { withSeed } from '../src/core/utils';

const ID = 'calc-division-posee';

/* ---------- Outils ---------- */

const norm = (s: string): string => s.replace(/[\u00a0\u202f]/g, ' ');

/** Les mots que G1 retire de l'écran, de l'étayage et du journal (même liste dans
    `division-posee-gates.test.ts`). « partages » vise « Tu partages le dividende » ;
    « séance partagée », le nom d'une fonction de l'appli, n'est pas visé. */
const MOTS_BANNIS: RegExp[] = [
	/paquet/i,
	/partager/i,
	/\bpartages\b/i,
	/contien/i,
	/combien de fois/i,
];

function lecon(): LessonDef {
	const l = getLessonById(ID);
	if (!l) throw new Error(`leçon ${ID} absente du catalogue`);
	return l;
}

type DivisionPosee = Extract<Exercise, { type: 'divisionPosee' }>;
const TIRAGES = 1000;
let memo: DivisionPosee[] | undefined;
/** 1 000 tirages reproductibles (graine fixe). */
function echantillon(): DivisionPosee[] {
	if (memo) return memo;
	const l = lecon();
	memo = withSeed(801, () =>
		Array.from({ length: TIRAGES }, () => {
			const ex = l.exerciseType.generate({ level: 'cm1' });
			if (ex.type !== 'divisionPosee') throw new Error(`exercice inattendu : ${ex.type}`);
			return ex;
		}),
	);
	return memo;
}

/** Part (en %) des tirages qui vérifient `pred`. */
const part = (pred: (e: DivisionPosee) => boolean): number =>
	(echantillon().filter(pred).length / TIRAGES) * 100;

const nbChiffres = (n: number): number => String(n).length;

/* ============================================================
   1. LA LEÇON (critère 1)
   ============================================================ */
describe('division posée — la leçon', () => {
	it('existe au CM1 seulement, en Calcul', () => {
		const l = lecon();
		expect(l.levels).toEqual(['cm1']);
		expect(l.category).toBe('math-calcul');
		expect(getLessonsByCategory('math-calcul', 'cm1').map((x) => x.id)).toContain(ID);
		// Critère 1 (échec) : la leçon visible au CE2.
		expect(getLessonsByCategory('math-calcul', 'ce2').map((x) => x.id)).not.toContain(ID);
	});

	it('est exclue du sprint chronométré', () => {
		expect(lecon().excludeFromSprint).toBe(true);
	});
});

/* ============================================================
   2. LE GÉNÉRATEUR (critères 2 et 16, 1 000 tirages, graine fixe)
   ============================================================ */
describe('division posée — le générateur', () => {
	it('critère 16 : dividende entier de 2 à 4 chiffres, diviseur entier de 2 à 9', () => {
		const ecarts = echantillon().filter(
			(e) =>
				!Number.isInteger(e.dividende) ||
				!Number.isInteger(e.diviseur) ||
				e.dividende < 10 ||
				e.dividende > 9999 ||
				e.diviseur < 2 ||
				e.diviseur > 9,
		);
		expect(ecarts.map((e) => `${e.dividende} ÷ ${e.diviseur}`)).toEqual([]);
	});

	it('tous les diviseurs de 2 à 9 sont proposés', () => {
		const vus = new Set(echantillon().map((e) => e.diviseur));
		expect([...vus].sort((a, b) => a - b)).toEqual([2, 3, 4, 5, 6, 7, 8, 9]);
	});

	it('critère 2 : dividende à 2, 3, 4 chiffres ≈ 15 / 50 / 35 % (± 5 points)', () => {
		const p2 = part((e) => nbChiffres(e.dividende) === 2);
		const p3 = part((e) => nbChiffres(e.dividende) === 3);
		const p4 = part((e) => nbChiffres(e.dividende) === 4);
		expect(p2).toBeGreaterThanOrEqual(10);
		expect(p2).toBeLessThanOrEqual(20);
		expect(p3).toBeGreaterThanOrEqual(45);
		expect(p3).toBeLessThanOrEqual(55);
		expect(p4).toBeGreaterThanOrEqual(30);
		expect(p4).toBeLessThanOrEqual(40);
	});

	it('critère 2 : premier dividende partiel à 1 et à 2 chiffres, au moins 20 % chacun', () => {
		const unChiffre = (e: DivisionPosee) => Number(String(e.dividende)[0]) >= e.diviseur;
		expect(part(unChiffre)).toBeGreaterThanOrEqual(15);
		expect(part((e) => !unChiffre(e))).toBeGreaterThanOrEqual(15);
	});

	it('critère 2 : zéro au quotient dans au moins 20 % des tirages', () => {
		const zero = (e: DivisionPosee) => String(Math.floor(e.dividende / e.diviseur)).includes('0');
		expect(part(zero)).toBeGreaterThanOrEqual(15);
	});

	it('critère 2 : reste nul et reste non nul, au moins 30 % chacun', () => {
		const nul = (e: DivisionPosee) => e.dividende % e.diviseur === 0;
		expect(part(nul)).toBeGreaterThanOrEqual(25);
		expect(part((e) => !nul(e))).toBeGreaterThanOrEqual(25);
	});

	it('ne tire jamais 618 ÷ 3, l’exemple de l’étayage (#490)', () => {
		expect(echantillon().filter((e) => e.dividende === 618 && e.diviseur === 3)).toEqual([]);
	});
});

/* ============================================================
   3. L'ÉTAYAGE (critère 11)
   ============================================================ */
describe('division posée — l’étayage', () => {
	const contenu = () => {
		const c = etayagePour(lecon(), 'cm1');
		if (!c) throw new Error('pas d’étayage au CM1');
		return c;
	};
	const texte = () => {
		const c = contenu();
		return norm([c.titre, c.regle ?? '', ...(c.etapes ?? [])].join(' '));
	};

	it('est rédigé, en trois étapes au plus, avec une règle', () => {
		const c = contenu();
		expect(c.etapes?.length ?? 0).toBeGreaterThanOrEqual(1);
		expect(c.etapes?.length ?? 0).toBeLessThanOrEqual(3);
		expect((c.regle ?? '').trim()).not.toBe('');
	});

	it('critère 11 : déroule 618 ÷ 3 = 206, un exemple avec un zéro au quotient', () => {
		const t = texte();
		expect(t).toContain('618');
		expect(t).toContain('206');
	});

	it('critère 5 : dit que la ligne 0 × 3 = 0 peut aussi s’écrire', () => {
		expect(texte()).toContain('0 × 3 = 0');
	});

	/* Remontée G1 (pédagogue, 21/12/2026) : un seul verbe pour la notion, le même à
	   l'écran, dans l'étayage et dans le journal — « 3 tient dans 6 », « groupe de 3 ».
	   Tout le contenu est balayé (JSON), pas seulement les champs lus plus haut : un mot
	   banni dans un champ ajouté demain doit aussi faire échouer. */
	it('G1 : aucun des anciens mots (paquet, partager, contient, combien de fois)', () => {
		const tout = norm(JSON.stringify(contenu()));
		const trouves = MOTS_BANNIS.filter((m) => m.test(tout)).map(String);
		expect(trouves, `étayage : ${tout}`).toEqual([]);
	});

	it('G1 : parle de « groupes de 3 » qui « tiennent dans » le nombre', () => {
		const t = texte();
		expect(t).toMatch(/groupes? de 3/);
		expect(t).toMatch(/\btien(t|nent)\b/);
	});
});
