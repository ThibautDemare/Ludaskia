/* ============================================================
   #800 — La multiplication posée au CM1 : leçon, générateur, lignes, disposition.
   ------------------------------------------------------------
   Écrits AVANT l'implémentation, depuis les critères de l'issue (contrat d'interface,
   §1 à §3) : rouges tant que la leçon `calc-multiplication-posee-cm1` et le module
   `src/core/posee-lignes.ts` n'existent pas. Seul le bloc « CE2 inchangé » décrit un
   comportement déjà en place (il garde ce que la variante CM1 ne doit PAS toucher).

   Attendus posés à la main, comme au tableau (jamais recopiés d'une formule du code) :
     389 × 804 :   1 556   (389 × 4)
                 311 200   (389 × 8, décalée de deux rangs : le 0 des dizaines est sauté)
                 312 756
     389 × 250 :  19 450   (389 × 5, un rang : le 0 des unités est sauté)
                  77 800   (389 × 2, deux rangs)
                  97 250
     389 × 30  :  11 670   (une seule ligne : c'est le résultat)
     9 999 × 999 : 89 991 + 899 910 + 8 999 100 = 9 989 001
                   → 5 + 6 + 7 cases de lignes + 7 de résultat = 25, le plafond.
   ============================================================ */
import { describe, it, expect } from 'vitest';
import { getLessonById, genLessonItem, type LessonDef } from '../src/core/catalog';
import {
	dispositionPosee,
	type CellulePosee,
	type DispositionPosee,
	type RangeePosee,
} from '../src/core/items';
import type { Exercise } from '../src/core/exercise';
import { lignesMultiplication } from '../src/core/posee-lignes';
import { PREREQUIS } from '../src/data/ordre-pedagogique';
import { withSeed } from '../src/core/utils';

const ID_CM1 = 'calc-multiplication-posee-cm1';
const ID_CE2 = 'calc-multiplication-posee';

/* ---------- Outils ---------- */

/** Les espaces insécables (fine ou non) comptent comme des espaces : on garde le
    LIBELLÉ, pas la typographie qui le porte. */
const norm = (s: string): string => s.replace(/[\u00a0\u202f]/g, ' ');

/** Les lignes d'une multiplication posée, dérivées de la règle de l'école : une ligne par
    chiffre NON NUL du multiplicateur, des unités vers les centaines ; la ligne vaut
    a × chiffre, suivie d'autant de zéros que le rang du chiffre. */
function lignesAttendues(
	a: number,
	b: number,
): { chiffre: number; rang: number; attendue: string }[] {
	const lignes: { chiffre: number; rang: number; attendue: string }[] = [];
	String(b)
		.split('')
		.reverse()
		.forEach((c, rang) => {
			const chiffre = Number(c);
			if (chiffre !== 0)
				lignes.push({ chiffre, rang, attendue: String(a * chiffre) + '0'.repeat(rang) });
		});
	return lignes;
}

function leconCm1(): LessonDef {
	const l = getLessonById(ID_CM1);
	if (!l) throw new Error(`leçon ${ID_CM1} absente du catalogue`);
	return l;
}

type Posee = Extract<Exercise, { type: 'posed' }>;
const TIRAGES = 1000;
let memo: Posee[] | undefined;
/** 1 000 tirages reproductibles (graine fixe) du générateur CM1. */
function echantillon(): Posee[] {
	if (memo) return memo;
	const l = leconCm1();
	memo = withSeed(800, () =>
		Array.from({ length: TIRAGES }, () => {
			const ex = l.exerciseType.generate({ level: 'cm1' });
			if (ex.type !== 'posed') throw new Error(`exercice inattendu : ${ex.type}`);
			return ex;
		}),
	);
	return memo;
}
const part = (pred: (e: Posee) => boolean): number => echantillon().filter(pred).length / TIRAGES;

const roles = (r: RangeePosee): string[] => r.cellules.map((c) => c.role);
const chiffreDe = (c: CellulePosee): string =>
	c.role === 'chiffre' || c.role === 'saisie' ? c.chiffre : '';
/** Les chiffres à trouver d'une rangée, de gauche à droite. */
const saisies = (r: RangeePosee): string =>
	r.cellules
		.filter((c) => c.role === 'saisie')
		.map(chiffreDe)
		.join('');
const compteRole = (d: DispositionPosee, role: CellulePosee['role']): number =>
	d.rangees.reduce((n, r) => n + r.cellules.filter((c) => c.role === role).length, 0);

/** Les cellules du RÉSULTAT final, relues dans l'ordre de leurs positions. */
function resultatAssemble(d: DispositionPosee): string {
	const cells: { pos: number; chiffre: string }[] = [];
	for (const r of d.rangees)
		for (const c of r.cellules)
			if (c.role === 'saisie' && c.resultat)
				cells.push({ pos: c.resultat.pos, chiffre: c.chiffre });
	return cells
		.sort((x, y) => x.pos - y.pos)
		.map((c) => c.chiffre)
		.join('');
}

/** Nature de chaque rangée, de haut en bas, lue sur les rôles de ses cellules. */
function squelette(d: DispositionPosee): string[] {
	return d.rangees.map((r) => {
		if (r.barre) return 'trait';
		const rs = roles(r);
		if (rs.includes('chiffre')) return rs.includes('signe') ? 'multiplicateur' : 'multiplicande';
		if (rs.every((x) => x === 'retenue' || x === 'vide')) return 'retenues';
		return r.cellules.some((c) => c.role === 'saisie' && c.resultat) ? 'resultat' : 'ligne';
	});
}
const squeletteAttendu = (n: number): string[] => [
	...Array<string>(n).fill('retenues'),
	'multiplicande',
	'multiplicateur',
	'trait',
	...(n >= 2 ? ['retenues', ...Array<string>(n).fill('ligne'), 'trait'] : []),
	'resultat',
];
const rangeesLignes = (d: DispositionPosee): RangeePosee[] => {
	const sq = squelette(d);
	return d.rangees.filter((_, i) => sq[i] === 'ligne');
};
/** Une rangée dont tous les chiffres (donnés ou à trouver) sont des 0. */
function rangeeDeZeros(r: RangeePosee): boolean {
	const ch = r.cellules.map(chiffreDe).filter((c) => c !== '');
	return ch.length > 0 && ch.every((c) => c === '0');
}
const marques = (d: DispositionPosee): { texte: string; libelle: string }[] =>
	d.rangees.flatMap((r) =>
		r.cellules.flatMap((c) =>
			c.role === 'marque' ? [{ texte: c.texte, libelle: norm(c.libelle) }] : [],
		),
	);

/** Tous les écarts d'une disposition CM1 à ce que la méthode impose (vide = conforme). */
function ecartsCm1(a: number, b: number): string[] {
	const op = `${a} × ${b}`;
	const ecarts: string[] = [];
	const d = dispositionPosee({ op: 'x', a, b, variante: 'cm1' });
	const attendues = lignesAttendues(a, b);
	const n = attendues.length;
	const sq = squelette(d);
	if (sq.join(' / ') !== squeletteAttendu(n).join(' / '))
		ecarts.push(`${op} : rangées ${sq.join(' / ')}`);
	if (compteRole(d, 'saisie') > 25) ecarts.push(`${op} : ${compteRole(d, 'saisie')} cases notées`);
	if (compteRole(d, 'zeroDecalage') > 0) ecarts.push(`${op} : un 0 de décalage fourni`);
	if (compteRole(d, 'marque') !== (n >= 2 ? n : 0))
		ecarts.push(`${op} : ${compteRole(d, 'marque')} marques`);
	if (d.rangees.some(rangeeDeZeros)) ecarts.push(`${op} : une rangée faite de zéros`);
	rangeesLignes(d).forEach((r, i) => {
		if (saisies(r) !== attendues[i]?.attendue) ecarts.push(`${op} : ligne ${i} = ${saisies(r)}`);
		if (r.cellules.some((c) => c.role === 'saisie' && c.ligne !== i))
			ecarts.push(`${op} : ligne ${i} mal taguée`);
		if (r.cellules.at(-1)?.role !== 'saisie')
			ecarts.push(`${op} : ligne ${i} pas alignée sur les unités`);
	});
	if (resultatAssemble(d) !== String(a * b)) ecarts.push(`${op} : résultat ${resultatAssemble(d)}`);
	// Une seule ligne : la rangée du résultat EST la ligne 0, ses cases en portent l'indice.
	const rangeeResultat = d.rangees[sq.indexOf('resultat')];
	if (n === 1 && rangeeResultat?.cellules.some((c) => c.role === 'saisie' && c.ligne !== 0))
		ecarts.push(`${op} : le résultat n'est pas tagué comme la ligne 0`);
	// Les retenues des lignes : au-dessus du multiplicande, aucune case notée, et une case
	// au-dessus de chaque chiffre du multiplicande sauf les unités (qui n'en reçoivent jamais).
	const m = sq.indexOf('multiplicande');
	const colonnesMultiplicande = (d.rangees[m]?.cellules ?? [])
		.map((c, j) => (c.role === 'chiffre' ? j : -1))
		.filter((j) => j >= 0)
		.slice(0, -1);
	for (const r of d.rangees.slice(0, Math.max(m, 0))) {
		if (colonnesMultiplicande.some((j) => r.cellules[j]?.role !== 'retenue'))
			ecarts.push(`${op} : une rangée de retenues ne couvre pas le multiplicande`);
	}
	return ecarts;
}

/* ============================================================
   1. LA LEÇON
   ============================================================ */
describe('multiplication posée CM1 — la leçon', () => {
	it('existe, au CM1 seulement, en Calcul, au format posé', () => {
		const l = leconCm1();
		expect(l.levels).toEqual(['cm1']);
		expect(l.category).toBe('math-calcul');
		const item = withSeed(1, () => genLessonItem(l, 'cm1'));
		expect(item.kind).toBe('posed');
	});

	it('le catalogue recopie la variante CM1 de l’exercice vers l’item', () => {
		const item = withSeed(2, () => genLessonItem(leconCm1(), 'cm1'));
		expect(item.posed).toMatchObject({ op: 'x', variante: 'cm1' });
	});

	it('exige la leçon CE2 en prérequis (elle sert d’appoint)', () => {
		const exigences = (PREREQUIS[ID_CM1] ?? []).flatMap((e) =>
			typeof e === 'string' ? [e] : [...e],
		);
		expect(exigences).toContain(ID_CE2);
	});
});

/* ============================================================
   2. LE GÉNÉRATEUR (1 000 tirages, graine fixe)
   ============================================================ */
describe('multiplication posée CM1 — le générateur', () => {
	it('renvoie une multiplication posée marquée variante CM1', () => {
		for (const e of echantillon()) {
			expect(e.op).toBe('x');
			expect(e.variante).toBe('cm1');
		}
	});

	it('multiplicande entre 100 et 9 999, à 3 comme à 4 chiffres', () => {
		for (const e of echantillon()) {
			expect(e.a).toBeGreaterThanOrEqual(100);
			expect(e.a).toBeLessThanOrEqual(9999);
		}
		expect(part((e) => e.a < 1000)).toBeGreaterThan(0);
		expect(part((e) => e.a >= 1000)).toBeGreaterThan(0);
	});

	it('multiplicateur : 2 à 9, 11 à 99 ou 101 à 999 — jamais 10 ni une centaine entière', () => {
		const horsBornes = echantillon()
			.map((e) => e.b)
			.filter((b) => {
				if (b >= 2 && b <= 9) return false;
				if (b >= 11 && b <= 99) return false;
				return !(b >= 101 && b <= 999 && b % 100 !== 0);
			});
		expect(horsBornes).toEqual([]);
	});

	it('répartition 20 / 40 / 40 % du multiplicateur à 1, 2, 3 chiffres (± 5 points)', () => {
		const un = part((e) => e.b < 10);
		const deux = part((e) => e.b >= 10 && e.b < 100);
		const trois = part((e) => e.b >= 100);
		expect(un, 'à 1 chiffre').toBeGreaterThanOrEqual(0.15);
		expect(un, 'à 1 chiffre').toBeLessThanOrEqual(0.25);
		expect(deux, 'à 2 chiffres').toBeGreaterThanOrEqual(0.35);
		expect(deux, 'à 2 chiffres').toBeLessThanOrEqual(0.45);
		expect(trois, 'à 3 chiffres').toBeGreaterThanOrEqual(0.35);
		expect(trois, 'à 3 chiffres').toBeLessThanOrEqual(0.45);
	});

	it('au moins 20 % de multiplicateurs contiennent un 0, aux unités (×30) comme au milieu (×804)', () => {
		expect(part((e) => String(e.b).includes('0'))).toBeGreaterThanOrEqual(0.2);
		expect(part((e) => e.b % 10 === 0)).toBeGreaterThan(0);
		expect(part((e) => e.b >= 100 && Math.floor(e.b / 10) % 10 === 0)).toBeGreaterThan(0);
	});

	it('pas de liste fermée de multiplicateurs « doux »', () => {
		const deux = new Set(
			echantillon()
				.filter((e) => e.b >= 10 && e.b < 100)
				.map((e) => e.b),
		);
		const trois = new Set(
			echantillon()
				.filter((e) => e.b >= 100)
				.map((e) => e.b),
		);
		expect(deux.size).toBeGreaterThanOrEqual(40);
		expect(trois.size).toBeGreaterThanOrEqual(100);
		// Des chiffres « lourds » partout (78, 96…), pas seulement des chiffres ≤ 5 ou un 1.
		expect([...deux].some((b) => b % 10 >= 6 && Math.floor(b / 10) >= 6)).toBe(true);
	});

	it('jamais 307 × 205, l’exemple déroulé par l’étayage', () => {
		// Garde faible : sur un tirage libre, ce couple sort une fois sur ~10⁷. Elle ne
		// rougit que si le générateur le favorise.
		expect(echantillon().filter((e) => e.a === 307 && e.b === 205)).toEqual([]);
	});
});

/* ============================================================
   3. LES LIGNES (`lignesMultiplication`)
   ============================================================ */
describe('lignesMultiplication', () => {
	const lire = (a: number, b: number) =>
		lignesMultiplication(a, b).map((l) => ({ ...l, libelle: norm(l.libelle) }));

	it('389 × 804 : deux lignes, le 0 des dizaines ne donne pas de ligne', () => {
		expect(lire(389, 804)).toEqual([
			{
				chiffre: 4,
				rang: 0,
				attendue: '1556',
				libelle: 'la ligne de 389 × 4',
				marque: '×4',
				apresZeroSaute: false,
			},
			{
				chiffre: 8,
				rang: 2,
				attendue: '311200',
				libelle: 'la ligne de 389 × 8',
				marque: '×800',
				apresZeroSaute: true,
			},
		]);
	});

	it('389 × 30 : une seule ligne, décalée d’un rang', () => {
		// apresZeroSaute : le 0 des unités est sauté juste en dessous du rang 1.
		expect(lire(389, 30)).toEqual([
			{
				chiffre: 3,
				rang: 1,
				attendue: '11670',
				libelle: 'la ligne de 389 × 3',
				marque: '×30',
				apresZeroSaute: true,
			},
		]);
	});

	it('389 × 250 : le 0 des unités est sauté sous la première ligne seulement', () => {
		expect(lire(389, 250)).toEqual([
			{
				chiffre: 5,
				rang: 1,
				attendue: '19450',
				libelle: 'la ligne de 389 × 5',
				marque: '×50',
				apresZeroSaute: true,
			},
			{
				chiffre: 2,
				rang: 2,
				attendue: '77800',
				libelle: 'la ligne de 389 × 2',
				marque: '×200',
				apresZeroSaute: false,
			},
		]);
	});

	it('pour tout multiplicateur de 2 à 999 : une ligne par chiffre non nul, et les lignes redonnent le produit', () => {
		const ecarts: string[] = [];
		for (const a of [100, 389, 1005, 9999])
			for (let b = 2; b <= 999; b++) {
				const obtenues = lignesMultiplication(a, b);
				const attendues = lignesAttendues(a, b);
				const chiffresB = String(b).split('').reverse().map(Number);
				const lu = obtenues.map(
					(l) => `${l.chiffre}/${l.rang}/${l.attendue}/${l.marque}/${l.apresZeroSaute}`,
				);
				const prevu = attendues.map(
					(l) =>
						`${l.chiffre}/${l.rang}/${l.attendue}/×${l.chiffre * 10 ** l.rang}/${l.rang > 0 && chiffresB[l.rang - 1] === 0}`,
				);
				if (lu.join() !== prevu.join()) ecarts.push(`${a} × ${b} : ${lu.join(' | ')}`);
				const somme = obtenues.reduce((s, l) => s + Number(l.attendue), 0);
				if (somme !== a * b) ecarts.push(`${a} × ${b} : somme ${somme}`);
			}
		expect(ecarts.slice(0, 10)).toEqual([]);
	});
});

/* ============================================================
   4. LA DISPOSITION, VARIANTE CM1
   ============================================================ */
describe('dispositionPosee — variante CM1, plusieurs lignes', () => {
	const d = () => dispositionPosee({ op: 'x', a: 389, b: 804, variante: 'cm1' });

	it('389 × 804 : une rangée de retenues par ligne au-dessus du multiplicande, puis une pour l’addition', () => {
		expect(squelette(d())).toEqual([
			'retenues',
			'retenues',
			'multiplicande',
			'multiplicateur',
			'trait',
			'retenues',
			'ligne',
			'ligne',
			'trait',
			'resultat',
		]);
		expect(resultatAssemble(d())).toBe('312756');
		expect(ecartsCm1(389, 804)).toEqual([]);
	});

	it('389 × 804 : chaque ligne est faite de cases à trouver, taguées de son indice', () => {
		const lignes = rangeesLignes(d());
		expect(lignes.map(saisies)).toEqual(['1556', '311200']);
		lignes.forEach((r, i) => {
			for (const c of r.cellules) if (c.role === 'saisie') expect(c.ligne).toBe(i);
		});
	});

	it('389 × 804 : les zéros de décalage sont des cases à trouver, aucun 0 n’est fourni', () => {
		const ligne8 = rangeesLignes(d())[1];
		expect(ligne8?.cellules.slice(-2)).toEqual([
			{ role: 'saisie', chiffre: '0', ligne: 1 },
			{ role: 'saisie', chiffre: '0', ligne: 1 },
		]);
		expect(compteRole(d(), 'zeroDecalage')).toBe(0);
	});

	it('389 × 804 : chaque ligne porte sa marque dans la colonne du signe', () => {
		const lignes = rangeesLignes(d());
		expect(lignes.map((r) => r.cellules[0]?.role)).toEqual(['marque', 'marque']);
		expect(marques(d())).toEqual([
			{ texte: '×4', libelle: 'ligne de 389 × 4' },
			{ texte: '×800', libelle: 'ligne de 389 × 8' },
		]);
	});

	it('389 × 250 : deux lignes décalées, aucune ligne pour le 0 des unités', () => {
		const disp = dispositionPosee({ op: 'x', a: 389, b: 250, variante: 'cm1' });
		expect(rangeesLignes(disp).map(saisies)).toEqual(['19450', '77800']);
		expect(marques(disp).map((m) => m.texte)).toEqual(['×50', '×200']);
		expect(resultatAssemble(disp)).toBe('97250');
		expect(ecartsCm1(389, 250)).toEqual([]);
	});

	it('9 999 × 999, le plus gros calcul tirable : exactement 25 cases notées', () => {
		const disp = dispositionPosee({ op: 'x', a: 9999, b: 999, variante: 'cm1' });
		expect(rangeesLignes(disp).map(saisies)).toEqual(['89991', '899910', '8999100']);
		expect(resultatAssemble(disp)).toBe('9989001');
		expect(compteRole(disp, 'saisie')).toBe(25);
	});
});

describe('dispositionPosee — variante CM1, une seule ligne', () => {
	it('389 × 30 : la ligne unique EST le résultat — ni marque, ni addition', () => {
		const disp = dispositionPosee({ op: 'x', a: 389, b: 30, variante: 'cm1' });
		expect(squelette(disp)).toEqual([
			'retenues',
			'multiplicande',
			'multiplicateur',
			'trait',
			'resultat',
		]);
		expect(compteRole(disp, 'marque')).toBe(0);
		expect(compteRole(disp, 'zeroDecalage')).toBe(0);
		expect(resultatAssemble(disp)).toBe('11670');
		const resultat = disp.rangees.at(-1);
		// Le 0 de décalage est la dernière case du résultat, à trouver comme les autres.
		expect(resultat?.cellules.at(-1)).toMatchObject({ role: 'saisie', chiffre: '0', ligne: 0 });
		for (const c of resultat?.cellules ?? []) if (c.role === 'saisie') expect(c.ligne).toBe(0);
	});

	it('389 × 7 : une ligne au rang des unités, même structure', () => {
		const disp = dispositionPosee({ op: 'x', a: 389, b: 7, variante: 'cm1' });
		expect(squelette(disp)).toEqual([
			'retenues',
			'multiplicande',
			'multiplicateur',
			'trait',
			'resultat',
		]);
		expect(resultatAssemble(disp)).toBe('2723');
		expect(ecartsCm1(389, 7)).toEqual([]);
	});
});

describe('dispositionPosee — variante CM1, sur 1 000 tirages', () => {
	it('toute opération tirable respecte la méthode (lignes, marques, retenues, ≤ 25 cases, aucune rangée de zéros)', () => {
		const ecarts = echantillon().flatMap((e) => ecartsCm1(e.a, e.b));
		expect(ecarts.slice(0, 10)).toEqual([]);
	});
});

/* ============================================================
   5. LE CE2 INCHANGÉ (déjà vert : garde ce que la variante ne doit pas toucher)
   ============================================================ */
describe('multiplication posée CE2 — inchangée', () => {
	it('la leçon CE2 reste au CE2, sans variante, avec ses bornes', () => {
		const l = getLessonById(ID_CE2);
		expect(l?.levels).toEqual(['ce2']);
		if (!l) return;
		const tirages = withSeed(26, () =>
			Array.from({ length: 300 }, () => l.exerciseType.generate({ level: 'ce2' })),
		);
		for (const ex of tirages) {
			if (ex.type !== 'posed') throw new Error(`exercice inattendu : ${ex.type}`);
			expect(ex.variante).toBeUndefined();
			expect(ex.a).toBeLessThanOrEqual(999);
			expect(ex.b).toBeLessThan(100);
		}
		expect(withSeed(27, () => genLessonItem(l, 'ce2')).posed?.variante).toBeUndefined();
	});

	it('47 × 26 sans variante : 0 de décalage fourni et une seule rangée de retenues', () => {
		// 47 × 6 = 282 ; 47 × 2 = 94, suivi du 0 fourni ; 282 + 940 = 1 222.
		const V = { role: 'vide' };
		const R = { role: 'retenue' };
		const ch = (c: string) => ({ role: 'chiffre', chiffre: c });
		const sa = (c: string) => ({ role: 'saisie', chiffre: c });
		const res = (c: string, pos: number) => ({ role: 'saisie', chiffre: c, resultat: { pos } });
		expect(dispositionPosee({ op: 'x', a: 47, b: 26 })).toEqual({
			colonnes: 4,
			operation: '47 × 26',
			resultat: 1222,
			rangees: [
				{ cellules: [V, V, V, ch('4'), ch('7')] },
				{ cellules: [{ role: 'signe', texte: '×' }, V, V, ch('2'), ch('6')] },
				{ barre: true, cellules: [] },
				{ cellules: [V, R, R, R, R] },
				{ cellules: [V, V, sa('2'), sa('8'), sa('2')] },
				{
					cellules: [{ role: 'signe', texte: '+' }, V, sa('9'), sa('4'), { role: 'zeroDecalage' }],
				},
				{ barre: true, cellules: [] },
				{ cellules: [V, res('1', 0), res('2', 1), res('2', 2), res('2', 3)] },
			],
		});
	});
});
