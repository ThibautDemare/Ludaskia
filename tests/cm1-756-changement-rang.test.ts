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
	explicationChangementRang,
	sensChangementRang,
	type LigneCases,
	type OperationRang,
	type Rang,
} from '../src/core/changement-rang';
import { getLessonById } from '../src/core/catalog';
import { clavierDecimal } from '../src/core/items';
import { withSeed } from '../src/core/utils';
import { tirerSerieDecalage } from '../src/data/maths/decimaux-10-100';
import { tableauRangHTML } from '../src/ui/changement-rang';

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

/* ============================================================
   Gates issus des relectures de #756 (28/12/2026), écrits AVANT la correction : rouges à
   l'arrivée, sauf les volets négatifs (dits plus bas avec ce qui les ferait rougir).
   ============================================================ */

/** Nom d'un rang au singulier, pour les phrases attendues. */
const NOM: Record<Rang, string> = {
	milliers: 'millier',
	centaines: 'centaine',
	dizaines: 'dizaine',
	unites: 'unité',
	dixiemes: 'dixième',
	centiemes: 'centième',
};

/** Espaces insécables ramenés à l'espace simple : la typographie n'est pas l'objet ici. */
const espaces = (t: string): string => t.replace(/[\u00a0\u202f]/g, ' ');

/* ---------- G1 : la virgule dite au lecteur d'écran ---------- */

function cloner(el: Element): Element {
	const c = el.cloneNode(true);
	if (!(c instanceof Element)) throw new Error('clone inattendu');
	return c;
}
/** Ce que DIT un lecteur d'écran : tout, sauf ce qui est `aria-hidden`. */
function texteDit(el: Element): string {
	const c = cloner(el);
	for (const h of c.querySelectorAll('[aria-hidden="true"]')) h.remove();
	return (c.textContent ?? '').trim();
}
/** Ce que l'enfant VOIT : tout, sauf ce qui est réservé au lecteur d'écran (`.sr-only`). */
function texteVu(el: Element): string {
	const c = cloner(el);
	for (const h of c.querySelectorAll('.sr-only')) h.remove();
	return (c.textContent ?? '').trim();
}

/** Case de la virgule sur chaque ligne : la colonne qui suit celle des unités. */
function casesVirgule(o: OperationRang): Record<'avant' | 'apres', Element> {
	const hote = document.createElement('div');
	hote.innerHTML = tableauRangHTML(o).balisage;
	const entetes = [...(hote.querySelector('thead tr')?.children ?? [])];
	const iUnites = entetes.findIndex((c) => texteVu(c) === 'unités');
	const lignes = [...hote.querySelectorAll('tbody tr')];
	const caseDe = (titre: string): Element => {
		const tr = lignes.find((r) => r.children[0] && texteVu(r.children[0]) === titre);
		const td = iUnites < 0 ? undefined : tr?.children[iUnites + 1];
		if (!td) throw new Error(`${libelle(o)} : pas de case après les unités, ligne ${titre}`);
		return td;
	};
	return { avant: caseDe('avant'), apres: caseDe('après') };
}

/** Écarts à l'exigence : virgule vue « , » et dite « virgule » là où le nombre en a une ;
 *  rien, ni vu ni dit, là où il n'en a pas. */
function ecartsVirgule(o: OperationRang): string[] {
	const cases = casesVirgule(o);
	const e: string[] = [];
	const cotes: ['avant' | 'apres', number][] = [
		['avant', o.centiemes],
		['apres', resultat(o)],
	];
	for (const [cote, c] of cotes) {
		const vu = texteVu(cases[cote]);
		const dit = texteDit(cases[cote]);
		const ou = `${libelle(o)}, ligne ${cote}`;
		if (c % 100 !== 0) {
			if (vu !== ',') e.push(`${ou} : vu « ${vu} », attendu « , »`);
			if (dit !== 'virgule') e.push(`${ou} : dit « ${dit} », attendu « virgule »`);
		} else if (vu !== '' || dit !== '')
			e.push(`${ou} (sans virgule) : vu « ${vu} », dit « ${dit} »`);
	}
	return e;
}

describe('#756 relecture a11y 1 : la virgule du tableau est dite « virgule » au lecteur d’écran', () => {
	it('témoin : le lecteur des cases distingue le vu (sans .sr-only) et le dit (sans aria-hidden)', () => {
		const td = document.createElement('td');
		td.innerHTML = '<span aria-hidden="true">,</span><span class="sr-only">virgule</span>';
		expect([texteVu(td), texteDit(td)]).toEqual([',', 'virgule']);
		td.textContent = ',';
		expect([texteVu(td), texteDit(td)]).toEqual([',', ',']);
	});

	it('2,5 × 10 (virgule avant), 45 ÷ 100 (virgule après), 0,34 × 10 (des deux côtés)', () => {
		for (const o of [op(250, 1, 'x', 10), op(4500, 0, ':', 100), op(34, 2, 'x', 10)])
			expect([libelle(o), ecartsVirgule(o)]).toEqual([libelle(o), []]);
	});

	it('sur 400 opérations tirées, chaque ligne à virgule la dit, chaque ligne sans virgule n’a rien', () => {
		const fautes = operations()
			.slice(0, 400)
			.flatMap((o) => ecartsVirgule(o));
		expect({ total: fautes.length, exemples: fautes.slice(0, 5) }).toEqual({
			total: 0,
			exemples: [],
		});
	});
});

/* ---------- G2 : la phrase « même nombre » ---------- */

describe('#756 rédacteur 6 : « même nombre » seulement pour la valeur de l’opérande écrite avec un zéro final après la virgule', () => {
	const MEME = 'même nombre';
	const dit = (o: OperationRang, rep: string): boolean =>
		explicationChangementRang(o, rep).includes(MEME);

	it('2,5 × 10 : oui pour « 2,50 » ; non pour « 02,5 », « +2,5 », « 2,5 », « 2.5 »', () => {
		const o = op(250, 1, 'x', 10);
		expect(dit(o, '2,50')).toBe(true);
		for (const rep of ['02,5', '+2,5', '2,5', '2.5'])
			expect([rep, dit(o, rep)]).toEqual([rep, false]);
	});

	it('0,34 × 10 : oui pour « 0,340 » ; non pour « 00,34 », « ,34 », « 0,34 »', () => {
		const o = op(34, 2, 'x', 10);
		expect(dit(o, '0,340')).toBe(true);
		for (const rep of ['00,34', ',34', '0,34']) expect([rep, dit(o, rep)]).toEqual([rep, false]);
	});
});

/* ---------- G3 : les zéros de l'explication ---------- */

/** « 0 dixièmes », « les 0 unités » : un 0 suivi d'un rang au pluriel. */
const ZERO_PLURIEL =
	/(?<![\d,])0 (milliers|centaines|dizaines|unités|dixièmes|centièmes)(?![a-zé])/;
const rangDit = (r: Rang): RegExp => new RegExp(`${NOM[r]}s?(?![a-zé])`);

/** Une proposition de la phrase nomme un 0 isolé, son rang de départ, puis son rang
 *  d'arrivée (« le 0 des dixièmes passe aux unités »). */
const nommeLeZero = (t: string, depart: Rang, arrivee: Rang): boolean =>
	espaces(t)
		.split(/[.;:]\s|,\s/)
		.some((p) => {
			if (!/(?<![\d,])0(?![\d,])/.test(p)) return false;
			const i = p.search(rangDit(depart));
			return i >= 0 && p.slice(i + NOM[depart].length).search(rangDit(arrivee)) >= 0;
		});

/** Zéros de l'opérande qui changent de colonne : ni de tête, et écrits à l'arrivée. */
function zerosQuiBougent(o: OperationRang): [Rang, Rang][] {
	const av = chiffresEcrits(o.centiemes);
	const ap = chiffresEcrits(resultat(o));
	const premier = av.findIndex((c) => c !== null && c !== 0);
	const out: [Rang, Rang][] = [];
	av.forEach((c, i) => {
		const cible = RANGS_ECRITS[i + decalage(o)];
		if (c === 0 && i > premier && cible && ap[i + decalage(o)] !== null)
			out.push([RANGS_ECRITS[i], cible]);
	});
	return out;
}

/** Rangs où le résultat écrit un 0 qui ne vient d'aucun chiffre déplacé (0 de tête exclus). */
function rangsGardePlace(o: OperationRang): Rang[] {
	const av = chiffresEcrits(o.centiemes);
	const ap = chiffresEcrits(resultat(o));
	const premier = av.findIndex((c) => c !== null && c !== 0);
	return RANGS_ECRITS.filter((_, j) => {
		const i = j - decalage(o);
		const vient = i >= 0 && i < av.length && av[i] !== null && i >= premier;
		return ap[j] === 0 && !vient;
	});
}

/** La phrase attendue du pédagogue (« Il n'y a pas d'unité : on écrit 0 pour garder la
 *  place. » ; « Il n'y a ni unité ni dixième : on écrit des 0 pour garder la place. »). */
function phraseGardePlace(rangs: Rang[]): string | null {
	if (rangs.length === 0) return null;
	const noms = rangs.map((r) => NOM[r]);
	const debut =
		noms.length === 1
			? `Il n'y a pas ${/^[aeiouéè]/.test(noms[0]) ? "d'" : 'de '}${noms[0]}`
			: `Il n'y a ni ${noms.join(' ni ')}`;
	return `${debut} : on écrit ${noms.length === 1 ? '0' : 'des 0'} pour garder la place.`;
}

describe('#756 pédagogue : le zéro qui change de colonne est expliqué, celui qui garde la place n’est plus « il reste »', () => {
	it('témoin : nommeLeZero et ZERO_PLURIEL sur des phrases écrites à la main', () => {
		expect(
			nommeLeZero(
				'Chaque chiffre vaut 10 fois plus : le 0 des dixièmes passe aux unités.',
				'dixiemes',
				'unites',
			),
		).toBe(true);
		// La phrase d'aujourd'hui pour 7,09 × 10 : le 0 n'y est pas.
		const actuelle =
			'7,09 × 10 = 70,9. Chaque chiffre vaut 10 fois plus : les 7 unités deviennent 7 dizaines, les 9 centièmes deviennent 9 dixièmes.';
		expect(nommeLeZero(actuelle, 'dixiemes', 'unites')).toBe(false);
		expect(nommeLeZero('le 0 des unités passe aux dixièmes', 'dixiemes', 'unites')).toBe(false);
		expect(ZERO_PLURIEL.test('les 0 dixièmes deviennent 0 unités')).toBe(true);
		expect(
			ZERO_PLURIEL.test('le 0 des dixièmes passe aux unités ; 70,9 dixièmes ; 10 unités'),
		).toBe(false);
	});

	it('repères recalculés : zéros qui bougent et zéros qui gardent la place, sur des cas faits à la main', () => {
		expect(zerosQuiBougent(op(709, 2, 'x', 10))).toEqual([['dixiemes', 'unites']]);
		expect(zerosQuiBougent(op(105, 2, 'x', 100))).toEqual([['dixiemes', 'dizaines']]);
		expect(zerosQuiBougent(op(4000, 0, ':', 100))).toEqual([]); // 40 ÷ 100 : le 0 disparaît
		expect(rangsGardePlace(op(250, 1, 'x', 100))).toEqual(['unites']);
		expect(rangsGardePlace(op(700, 0, ':', 100))).toEqual(['unites', 'dixiemes']);
		expect(rangsGardePlace(op(80, 1, ':', 10))).toEqual(['unites', 'dixiemes']);
		expect(rangsGardePlace(op(709, 2, 'x', 10))).toEqual([]);
		expect(phraseGardePlace(['dixiemes'])).toBe(
			"Il n'y a pas de dixième : on écrit 0 pour garder la place.",
		);
	});

	it('7,09 × 10 : la phrase dit que le 0 des dixièmes passe aux unités ; 1,05 × 100 : aux dizaines', () => {
		const t1 = explicationChangementRang(op(709, 2, 'x', 10));
		expect([t1, nommeLeZero(t1, 'dixiemes', 'unites')]).toEqual([t1, true]);
		const t2 = explicationChangementRang(op(105, 2, 'x', 100));
		expect([t2, nommeLeZero(t2, 'dixiemes', 'dizaines')]).toEqual([t2, true]);
		for (const t of [t1, t2]) expect(espaces(t)).not.toMatch(ZERO_PLURIEL);
	});

	it('2,5 × 100 : « Il n’y a pas d’unité : on écrit 0 pour garder la place. » ; 7 ÷ 100 : « Il n’y a ni unité ni dixième : on écrit des 0 pour garder la place. »', () => {
		expect(espaces(explicationChangementRang(op(250, 1, 'x', 100)))).toContain(
			"Il n'y a pas d'unité : on écrit 0 pour garder la place.",
		);
		expect(espaces(explicationChangementRang(op(700, 0, ':', 100)))).toContain(
			"Il n'y a ni unité ni dixième : on écrit des 0 pour garder la place.",
		);
	});

	it('toutes les explications générées : chaque 0 qui bouge est nommé, la phrase de la place est la bonne, ni « Il reste » ni « 0 » suivi d’un pluriel', () => {
		const fautes: string[] = [];
		for (const o of operations()) {
			const sep = o.centiemes % 100 === 0 ? ',' : '';
			const operande = String(o.centiemes / 100).replace('.', ',');
			for (const rep of [undefined, `${operande}${sep}0`, String(resultat(o) + 1)]) {
				const t = espaces(explicationChangementRang(o, rep));
				const ou = `${libelle(o)} → « ${t} »`;
				if (/\bIl reste\b/i.test(t)) fautes.push(`« Il reste » : ${ou}`);
				if (ZERO_PLURIEL.test(t)) fautes.push(`0 suivi d'un pluriel : ${ou}`);
				for (const [depart, arrivee] of zerosQuiBougent(o))
					if (!nommeLeZero(t, depart, arrivee))
						fautes.push(`0 des ${NOM[depart]}s non suivi vers les ${NOM[arrivee]}s : ${ou}`);
				const place = phraseGardePlace(rangsGardePlace(o));
				if (place && !t.includes(place)) fautes.push(`attendu « ${place} » : ${ou}`);
				if (!place && /garder la place/.test(t))
					fautes.push(`place gardée sans 0 à garder : ${ou}`);
			}
		}
		expect({ total: fautes.length, exemples: fautes.slice(0, 5) }).toEqual({
			total: 0,
			exemples: [],
		});
	});
});

/* ---------- G4 : × 100, résultat inférieur à 1 000 ---------- */

describe('#756 pédagogue : tout × 100 tiré a un résultat inférieur à 1 000 (plus de 42,5 × 100 = 4 250)', () => {
	it('séries de tirerSerieDecalage (300 graines) et tirages à l’unité (sprint, révision)', () => {
		const lecon = getLessonById('math-decimaux-10-100');
		if (!lecon) throw new Error('leçon math-decimaux-10-100 absente');
		const seuls = withSeed(756, () =>
			Array.from({ length: 1500 }, () => lecon.exerciseType.generate({ level: 'cm1' })),
		).flatMap((ex) => (ex.type === 'text' && ex.changementRang ? [ex.changementRang] : []));
		const x100 = [...operations(), ...seuls].filter((o) => o.op === 'x' && o.par === 100);
		expect(x100.length).toBeGreaterThan(300);
		const trop = x100
			.filter((o) => resultat(o) >= 100000)
			.map((o) => `${libelle(o)} = ${resultat(o) / 100}`);
		expect({ total: trop.length, exemples: [...new Set(trop)].slice(0, 5) }).toEqual({
			total: 0,
			exemples: [],
		});
	});
});
