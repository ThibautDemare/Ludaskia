/* ============================================================
   #756 — Tableau de changement de rang (`core/changement-rang.ts`) : colonnes, FORMES des
   chiffres, sens du déplacement ; et la branche « réponse numérique non entière » de
   `clavierDecimal`.

   Écrit après l'implémentation (commit 4a79902), par un auteur distinct, pour couvrir ce que
   `cm1-756-decimaux-10-100.test.ts` ne tient pas : ce fichier-là vérifie les CHIFFRES du
   tableau (`tableauChangementRang`) ; celui-ci vérifie leur FORME (`casesChangementRang`),
   les bornes exactes du tableau et le sens annoncé.

   Règle tenue (crit. 14, avis designer-ux-enfant : la couleur n'est jamais le seul indice) :
   - chaque chiffre qui change de colonne garde la MÊME forme sur la ligne « avant » et sur la
     ligne « après » ; formes dans l'ordre rond (0), carré (1), pointillé (2), du rang le plus
     fort au plus faible ;
   - un zéro qui ne fait que garder la place (le 0 de 250, le 0 des unités de 0,45) n'a pas de
     forme, pas plus que le 0 de tête de 0,34 ;
   - colonnes : du rang le plus fort au plus faible où un chiffre est écrit, avant OU après,
     sans case vide en bordure, cinq au plus, jamais de millièmes ;
   - × : vers la gauche (rangs forts), ÷ : vers la droite ; 1 colonne par 10, 2 par 100.

   D'où viennent les attendus : de l'ARITHMÉTIQUE, jamais des chaînes du module. Le chiffre du
   rang de poids p (en centièmes) vaut ⌊c / p⌋ mod 10 ; il est écrit de son premier rang
   entier non nul (ou des unités) à son dernier rang décimal non nul. Le décalage vient de
   « chaque chiffre vaut 10 fois plus » : un rang plus fort, donc une colonne à gauche.
   ============================================================ */
import { describe, it, expect } from 'vitest';
import {
	casesChangementRang,
	sensChangementRang,
	type LigneCases,
	type OperationRang,
	type Rang,
} from '../src/core/changement-rang';
import { clavierDecimal } from '../src/core/items';
import { withSeed } from '../src/core/utils';
import { tirerSerieDecalage } from '../src/data/maths/decimaux-10-100';

/* ---------- Tableau de numération, recalculé ---------- */

const RANGS_ECRITS = [
	'milliers',
	'centaines',
	'dizaines',
	'unites',
	'dixiemes',
	'centiemes',
] as const;
const POIDS = [100000, 10000, 1000, 100, 10, 1] as const;
const I_UNITES = 3;

const ROND = 0 as const;
const CARRE = 1 as const;
const POINTILLE = 2 as const;

const op = (
	centiemes: number,
	decimales: 0 | 1 | 2,
	o: 'x' | ':',
	par: 10 | 100,
): OperationRang => ({ centiemes, decimales, op: o, par });

const libelle = (o: OperationRang): string =>
	`${String(o.centiemes / 100).replace('.', ',')} ${o.op === 'x' ? '×' : '÷'} ${o.par}`;

/** Chiffre écrit à chaque rang (index de RANGS_ECRITS), `null` si la case est vide. */
function chiffresEcrits(c: number): (number | null)[] {
	if (!Number.isInteger(c) || c < 0 || c >= 1_000_000) throw new Error(`Hors tableau : ${c}`);
	let haut = I_UNITES;
	for (let i = 0; i < I_UNITES; i++)
		if (Math.floor(c / POIDS[i]) > 0) {
			haut = i;
			break;
		}
	const bas = c % 10 !== 0 ? 5 : c % 100 !== 0 ? 4 : I_UNITES;
	return POIDS.map((p, i) => (i >= haut && i <= bas ? Math.floor(c / p) % 10 : null));
}

const resultat = (o: OperationRang): number =>
	o.op === 'x' ? o.centiemes * o.par : o.centiemes / o.par;

/** Colonnes parcourues par chaque chiffre, en index (négatif = vers la gauche). */
const decalage = (o: OperationRang): number => (o.op === 'x' ? -1 : 1) * (o.par === 10 ? 1 : 2);

/* ---------- Vérificateurs (témoins plus bas) ---------- */

/** Colonnes et chiffres : bornes exactes, cinq au plus, chiffres conformes à l'arithmétique. */
function ecartsColonnes(o: OperationRang, cases: LigneCases[]): string[] {
	const r = resultat(o);
	if (!Number.isInteger(r)) return ['résultat à plus de deux chiffres après la virgule'];
	const av = chiffresEcrits(o.centiemes);
	const ap = chiffresEcrits(r);
	const occupes = RANGS_ECRITS.map((_, i) => i).filter((i) => av[i] !== null || ap[i] !== null);
	const attendus = RANGS_ECRITS.slice(occupes[0], occupes[occupes.length - 1] + 1);
	const rangs = cases.map((l) => l.rang);
	const e: string[] = [];
	if (rangs.join() !== attendus.join())
		e.push(`colonnes ${rangs.join()}, attendu ${attendus.join()}`);
	if (attendus.length > 5) e.push(`${attendus.length} colonnes nécessaires (5 au plus)`);
	for (const l of cases) {
		const i = RANGS_ECRITS.indexOf(l.rang);
		if (i < 0) {
			e.push(`rang inconnu ${l.rang}`);
			continue;
		}
		if ((l.avant?.chiffre ?? null) !== av[i])
			e.push(`${l.rang} avant : ${l.avant?.chiffre ?? 'vide'}, attendu ${av[i] ?? 'vide'}`);
		if ((l.apres?.chiffre ?? null) !== ap[i])
			e.push(`${l.rang} après : ${l.apres?.chiffre ?? 'vide'}, attendu ${ap[i] ?? 'vide'}`);
	}
	return e;
}

const indexer = (cases: LigneCases[]): Map<number, LigneCases> =>
	new Map(cases.map((l) => [RANGS_ECRITS.indexOf(l.rang), l]));

/** L'exigence elle-même : toute forme d'une ligne se retrouve sur l'autre, sur le même
 *  chiffre, décalée du bon nombre de colonnes dans le bon sens. */
function formesSansJumelle(o: OperationRang, cases: LigneCases[]): string[] {
	const d = decalage(o);
	const parIndex = indexer(cases);
	const e: string[] = [];
	for (const l of cases) {
		const i = RANGS_ECRITS.indexOf(l.rang);
		if (l.avant && l.avant.forme !== null) {
			const arrivee = parIndex.get(i + d)?.apres ?? null;
			if (!arrivee || arrivee.forme !== l.avant.forme || arrivee.chiffre !== l.avant.chiffre)
				e.push(
					`forme ${l.avant.forme} du ${l.avant.chiffre} des ${l.rang} (avant) : après, ${arrivee ? `${arrivee.chiffre} forme ${arrivee.forme}` : 'case vide'}`,
				);
		}
		if (l.apres && l.apres.forme !== null) {
			const depart = parIndex.get(i - d)?.avant ?? null;
			if (!depart || depart.forme !== l.apres.forme || depart.chiffre !== l.apres.chiffre)
				e.push(
					`forme ${l.apres.forme} du ${l.apres.chiffre} des ${l.rang} (après) : avant, ${depart ? `${depart.chiffre} forme ${depart.forme}` : 'case vide'}`,
				);
		}
	}
	return e;
}

/** Jumelles + ordre des formes + QUELS chiffres en portent une : tout chiffre de l'opérande
 *  qui n'est pas un 0 de tête et dont la colonne d'arrivée est écrite après. */
function ecartsFormes(o: OperationRang, cases: LigneCases[]): string[] {
	const e = formesSansJumelle(o, cases);
	const formesAvant = cases.flatMap((l) =>
		l.avant && l.avant.forme !== null ? [l.avant.forme] : [],
	);
	const ordre = formesAvant.map((_, k) => k);
	if (formesAvant.join() !== ordre.join())
		e.push(`formes avant ${formesAvant.join()}, attendu ${ordre.join()}`);
	const d = decalage(o);
	const parIndex = indexer(cases);
	let tete = true;
	for (const l of cases) {
		if (!l.avant) continue;
		if (l.avant.chiffre !== 0) tete = false;
		const arrivee = parIndex.get(RANGS_ECRITS.indexOf(l.rang) + d)?.apres ?? null;
		const doit = !tete && arrivee !== null;
		if (doit !== (l.avant.forme !== null))
			e.push(
				`${l.avant.chiffre} des ${l.rang} : ${doit ? 'sans forme' : `forme ${l.avant.forme}`}, attendu ${doit ? 'une forme' : 'aucune'}`,
			);
	}
	return e;
}

/* ---------- Tables écrites à la main ---------- */

type C = readonly [number, 0 | 1 | 2 | null] | null;
const ligne = (rang: Rang, avant: C, apres: C): LigneCases => ({
	rang,
	avant: avant && { chiffre: avant[0], forme: avant[1] },
	apres: apres && { chiffre: apres[0], forme: apres[1] },
});

const CAS_D_ECOLE: { nom: string; o: OperationRang; attendu: LigneCases[] }[] = [
	{
		nom: '2,5 × 10 = 25',
		o: op(250, 1, 'x', 10),
		attendu: [
			ligne('dizaines', null, [2, ROND]),
			ligne('unites', [2, ROND], [5, CARRE]),
			ligne('dixiemes', [5, CARRE], null),
		],
	},
	{
		nom: '2,5 × 100 = 250 (le 0 garde la place : sans forme)',
		o: op(250, 1, 'x', 100),
		attendu: [
			ligne('centaines', null, [2, ROND]),
			ligne('dizaines', null, [5, CARRE]),
			ligne('unites', [2, ROND], [0, null]),
			ligne('dixiemes', [5, CARRE], null),
		],
	},
	{
		nom: '45 ÷ 100 = 0,45 (le 0 des unités garde la place)',
		o: op(4500, 0, ':', 100),
		attendu: [
			ligne('dizaines', [4, ROND], null),
			ligne('unites', [5, CARRE], [0, null]),
			ligne('dixiemes', null, [4, ROND]),
			ligne('centiemes', null, [5, CARRE]),
		],
	},
	{
		nom: '7 ÷ 100 = 0,07 (deux zéros qui gardent la place)',
		o: op(700, 0, ':', 100),
		attendu: [
			ligne('unites', [7, ROND], [0, null]),
			ligne('dixiemes', null, [0, null]),
			ligne('centiemes', null, [7, ROND]),
		],
	},
	{
		nom: '0,34 × 10 = 3,4 (le 0 de tête : sans forme)',
		o: op(34, 2, 'x', 10),
		attendu: [
			ligne('unites', [0, null], [3, ROND]),
			ligne('dixiemes', [3, ROND], [4, CARRE]),
			ligne('centiemes', [4, CARRE], null),
		],
	},
	{
		nom: '3,2 ÷ 10 = 0,32',
		o: op(320, 1, ':', 10),
		attendu: [
			ligne('unites', [3, ROND], [0, null]),
			ligne('dixiemes', [2, CARRE], [3, ROND]),
			ligne('centiemes', null, [2, CARRE]),
		],
	},
	{
		nom: '12,3 × 100 = 1 230 (trois formes, cinq colonnes)',
		o: op(1230, 1, 'x', 100),
		attendu: [
			ligne('milliers', null, [1, ROND]),
			ligne('centaines', null, [2, CARRE]),
			ligne('dizaines', [1, ROND], [3, POINTILLE]),
			ligne('unites', [2, CARRE], [0, null]),
			ligne('dixiemes', [3, POINTILLE], null),
		],
	},
	{
		nom: '4,05 × 10 = 40,5 (le 0 intérieur change de colonne : il garde sa forme)',
		o: op(405, 2, 'x', 10),
		attendu: [
			ligne('dizaines', null, [4, ROND]),
			ligne('unites', [4, ROND], [0, CARRE]),
			ligne('dixiemes', [0, CARRE], [5, POINTILLE]),
			ligne('centiemes', [5, POINTILLE], null),
		],
	},
	{
		nom: '0,8 ÷ 10 = 0,08 (le 0 de tête arrive sur un 0 qui garde la place : aucun des deux n’a de forme)',
		o: op(80, 1, ':', 10),
		attendu: [
			ligne('unites', [0, null], [0, null]),
			ligne('dixiemes', [8, ROND], [0, null]),
			ligne('centiemes', null, [8, ROND]),
		],
	},
];

/* ---------- Échantillon du générateur ---------- */

function echantillon(): OperationRang[] {
	const out: OperationRang[] = [];
	for (let i = 0; i < 300; i++)
		out.push(...withSeed(i * 7919 + 13, () => tirerSerieDecalage(1 + (i % 40))));
	return out;
}
let memo: OperationRang[] | undefined;
const operations = (): OperationRang[] => (memo ??= echantillon());

/** L'opérande a-t-il un 0 non de tête dont la colonne d'arrivée est vide après (40 ÷ 100) ? */
function zeroFinalPerdu(o: OperationRang): boolean {
	const av = chiffresEcrits(o.centiemes);
	const ap = chiffresEcrits(resultat(o));
	const premier = av.findIndex((c) => c !== null && c !== 0);
	return av.some((c, i) => i > premier && c === 0 && (ap[i + decalage(o)] ?? null) === null);
}

/* ============================================================ */

describe('#756 changement de rang, crit. 14 : cas d’école écrits à la main', () => {
	for (const { nom, o, attendu } of CAS_D_ECOLE)
		it(nom, () => {
			expect(casesChangementRang(o)).toEqual(attendu);
		});

	it('le 0 final d’un entier divisé par 100 (40 ; 450 ; 10) ne garde pas une forme qui disparaît de la ligne « après »', () => {
		// 40 ÷ 100 = 0,4 : le 0 de 40 irait aux centièmes, que l'écriture 0,4 laisse vides.
		// Une forme sur ce 0, côté « avant », n'aurait pas de jumelle côté « après ».
		for (const o of [op(4000, 0, ':', 100), op(45000, 0, ':', 100), op(1000, 0, ':', 100)])
			expect([libelle(o), formesSansJumelle(o, casesChangementRang(o))]).toEqual([libelle(o), []]);
	});
});

describe('#756 changement de rang : témoins des vérificateurs', () => {
	const o = op(250, 1, 'x', 100);
	const juste = CAS_D_ECOLE[1].attendu; // 2,5 × 100 = 250
	const altere = (f: (t: LigneCases[]) => void): LigneCases[] => {
		const t = structuredClone(juste);
		f(t);
		return t;
	};

	it('ils acceptent chaque table écrite à la main', () => {
		for (const c of CAS_D_ECOLE) {
			expect([c.nom, ecartsColonnes(c.o, c.attendu)]).toEqual([c.nom, []]);
			expect([c.nom, ecartsFormes(c.o, c.attendu)]).toEqual([c.nom, []]);
		}
	});

	it('jumelles : formes échangées après, forme sur le 0 qui garde la place, déplacement à l’envers', () => {
		const echangees = altere((t) => {
			t[0].apres!.forme = CARRE;
			t[1].apres!.forme = ROND;
		});
		expect(formesSansJumelle(o, echangees)).not.toEqual([]);
		const zeroForme = altere((t) => {
			t[2].apres!.forme = POINTILLE;
		});
		expect(formesSansJumelle(o, zeroForme)).not.toEqual([]);
		// Même table, lue comme une division : les formes iraient dans le mauvais sens.
		expect(formesSansJumelle(op(250, 1, ':', 100), juste)).not.toEqual([]);
	});

	it('ordre et porteurs : formes dans le désordre, chiffre déplacé sans forme (jumelles pourtant tenues)', () => {
		const desordre = altere((t) => {
			t[0].apres!.forme = CARRE;
			t[2].avant!.forme = CARRE;
			t[1].apres!.forme = ROND;
			t[3].avant!.forme = ROND;
		});
		expect(formesSansJumelle(o, desordre)).toEqual([]);
		expect(ecartsFormes(o, desordre)).not.toEqual([]);
		const sansForme = altere((t) => {
			t[1].apres!.forme = null;
			t[3].avant!.forme = null;
		});
		expect(formesSansJumelle(o, sansForme)).toEqual([]);
		expect(ecartsFormes(o, sansForme)).not.toEqual([]);
	});

	it('colonnes : case vide en bordure, colonne manquante, chiffre faux', () => {
		expect(ecartsColonnes(o, [ligne('milliers', null, null), ...juste])).not.toEqual([]);
		expect(ecartsColonnes(o, juste.slice(1))).not.toEqual([]);
		const chiffreFaux = altere((t) => {
			t[2].apres!.chiffre = 5;
		});
		expect(ecartsColonnes(o, chiffreFaux)).not.toEqual([]);
	});

	it('le repère du 0 final perdu reconnaît 40 ÷ 100 et 450 ÷ 100, pas 405 ÷ 10 ni 2,5 × 100', () => {
		expect(zeroFinalPerdu(op(4000, 0, ':', 100))).toBe(true);
		expect(zeroFinalPerdu(op(45000, 0, ':', 100))).toBe(true);
		expect(zeroFinalPerdu(op(40500, 0, ':', 10))).toBe(false);
		expect(zeroFinalPerdu(op(250, 1, 'x', 100))).toBe(false);
	});
});

describe('#756 changement de rang, crit. 14 : tout ce que tirerSerieDecalage produit', () => {
	it('échantillon (300 graines, séries de 1 à 40) : chaque opération et chaque cas délicat y figure', () => {
		const ops = operations();
		const compte = (p: (o: OperationRang) => boolean): number => ops.filter(p).length;
		const cinqColonnes = (o: OperationRang): boolean => casesChangementRang(o).length === 5;
		const zeroInterieur = (o: OperationRang): boolean => {
			const av = chiffresEcrits(o.centiemes);
			const premier = av.findIndex((c) => c !== null && c !== 0);
			const dernier = av.reduce<number>((m, c, i) => (c !== null ? i : m), -1);
			return av.some((c, i) => i > premier && i < dernier && c === 0);
		};
		const comptes = {
			'× 10': compte((o) => o.op === 'x' && o.par === 10),
			'× 100': compte((o) => o.op === 'x' && o.par === 100),
			'÷ 10': compte((o) => o.op === ':' && o.par === 10),
			'÷ 100': compte((o) => o.op === ':' && o.par === 100),
			'opérande < 1 (0 de tête)': compte((o) => o.centiemes < 100),
			'résultat < 1 (0 qui garde la place)': compte((o) => resultat(o) < 100),
			'0 intérieur (4,05)': compte(zeroInterieur),
			'0 final perdu (40 ÷ 100)': compte(zeroFinalPerdu),
			'cinq colonnes': compte(cinqColonnes),
		};
		expect(ops.length).toBeGreaterThan(5000);
		for (const [cas, n] of Object.entries(comptes)) expect([cas, n > 0]).toEqual([cas, true]);
	});

	it('colonnes : du rang le plus fort au plus faible écrit avant ou après, cinq au plus, jamais de millièmes', () => {
		const fautes: string[] = [];
		for (const o of operations()) {
			const e = ecartsColonnes(o, casesChangementRang(o));
			if (e.length) fautes.push(`${libelle(o)} : ${e.join(' ; ')}`);
		}
		expect(fautes.slice(0, 5)).toEqual([]);
	});

	it('formes : même forme avant et après sur chaque chiffre déplacé, rond-carré-pointillé, aucune sur un 0 de tête ou qui garde la place', () => {
		const fautes: string[] = [];
		for (const o of operations()) {
			const e = ecartsFormes(o, casesChangementRang(o));
			if (e.length) fautes.push(`${libelle(o)} : ${e.join(' ; ')}`);
		}
		expect({ total: fautes.length, exemples: fautes.slice(0, 5) }).toEqual({
			total: 0,
			exemples: [],
		});
	});
});

describe('#756 changement de rang : sens et nombre de colonnes annoncés', () => {
	const CAS = [
		{ o: op(250, 1, 'x', 10), n: 1, gauche: true },
		{ o: op(250, 1, 'x', 100), n: 2, gauche: true },
		{ o: op(320, 1, ':', 10), n: 1, gauche: false },
		{ o: op(4500, 0, ':', 100), n: 2, gauche: false },
	];
	for (const { o, n, gauche } of CAS)
		it(`${libelle(o)} : ${n} colonne${n > 1 ? 's' : ''} vers la ${gauche ? 'gauche' : 'droite'}`, () => {
			const s = sensChangementRang(o);
			expect(s.fleche).toBe(gauche ? '←' : '→');
			expect(s.texte).toMatch(n === 1 ? /\b(1|une)\s+colonne\b/ : /\b(2|deux)\s+colonnes\b/);
			expect(s.texte).toContain(gauche ? 'gauche' : 'droite');
			expect(s.texte).not.toContain(gauche ? 'droite' : 'gauche');
		});
});

describe('#756 clavierDecimal : réponse NUMÉRIQUE non entière', () => {
	it('une réponse stockée en nombre non entier (2.5 ; 0.07) ouvre le clavier à virgule', () => {
		expect(clavierDecimal({ text: '25 ÷ 10 = @', answer: 2.5, kind: 'num' })).toBe(true);
		expect(clavierDecimal({ text: '7 ÷ 100 = @', answer: 0.07, kind: 'num' })).toBe(true);
	});

	it('saisieDecimale à false ne ferme pas le clavier à virgule d’une réponse non entière', () => {
		expect(
			clavierDecimal({ text: '25 ÷ 10 = @', answer: 2.5, kind: 'num', saisieDecimale: false }),
		).toBe(true);
	});

	it('un nombre entier, zéro compris, garde le clavier sans virgule', () => {
		expect(clavierDecimal({ text: '5 − 5 = @', answer: 0, kind: 'num' })).toBe(false);
	});
});
