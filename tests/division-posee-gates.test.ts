/* ============================================================
   #801 — Division posée CM1 : les gates issus des relectures du 21/12/2026 (règle #585).
   ------------------------------------------------------------
   G1  Vocabulaire unique (pédagogue) : « 3 tient dans 6 », « groupe de 3 ». Plus jamais
       « paquet », « partager », « contient », « combien de fois » dans l'écran, l'étayage ni
       le journal. Les messages exacts sont dans `division-posee.test.ts` ; ici, un BALAYAGE
       de toutes les natures d'erreur, et des sources de la leçon (ce que l'écran affiche
       n'est rendu que dans le navigateur, mais il est écrit dans ces fichiers).
   G3  La potence sur papier (`potencePapierHTML`) : fiche vide à nombre FIXE de rangées,
       la même pour toutes les divisions ; corrigé complet ; 0 au quotient en forme courte.
       Et `partielsSaisis` quand le premier nombre choisi est faux.

   Attendus posés à la main, forme courte du cahier : le reste s'écrit sous le dernier
   chiffre du produit, le chiffre abaissé à sa droite sur la même ligne ; sous un 0 du
   quotient, rien — le chiffre suivant rejoint la ligne du reste.
     618 ÷ 3      6 1 8 | 3          2 405 ÷ 4     2 4 0 5 | 4
                 −6     | 2 0 6                   −2 4     | 6 0 1
                  0 1 8                              0 0 5
                   −1 8                                 −4
                      0                                  1
   ============================================================ */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { potencePapierHTML } from '../src/core/division-papier';
import {
	corrigerDivision,
	nombreEtapes,
	partielsSaisis,
	resolutionDivision,
	type EtapeSaisie,
} from '../src/core/division-posee';

/* ---------- Outils ---------- */

/** Mêmes mots que dans `division-posee-lecon.test.ts`. « partages » vise « Tu partages le
    dividende » ; « séance partagée », nom d'une fonction de l'appli, n'est pas visé. */
const MOTS_BANNIS: RegExp[] = [
	/paquet/i,
	/partager/i,
	/\bpartages\b/i,
	/contien/i,
	/combien de fois/i,
];
const bannisDans = (s: string): string[] => MOTS_BANNIS.filter((m) => m.test(s)).map(String);

const compact = (s: string): string => s.replace(/\s/g, '');

function etape(s: string): EtapeSaisie {
	const [q = '', p = '', r = '', b] = s.split(' ').map((c) => (c === '_' ? '' : c));
	return b === undefined ? { q, p, r } : { q, p, r, b };
}

/* ============================================================
   G1 — le vocabulaire, sur toutes les natures d'erreur
   ============================================================ */
describe('G1 — aucun ancien mot dans les messages ni dans le journal', () => {
	/** La potence JUSTE en forme courte (rien sous un 0 du quotient), écrite comme l'enfant. */
	const juste = (D: number, v: number): EtapeSaisie[] =>
		resolutionDivision(D, v).etapes.map((e) => {
			const base = {
				q: String(e.q),
				p: e.q === 0 ? '' : String(e.p),
				r: e.q === 0 ? '' : String(e.r),
			};
			return e.b === undefined ? base : { ...base, b: String(e.b) };
		});

	/** Une case changée d'une unité, ou vidée, étape par étape ; et le premier nombre
	    choisi trop court ou trop long. Assez pour faire sortir chaque nature. */
	function saisiesFausses(D: number, v: number) {
		const { k } = resolutionDivision(D, v);
		const base = juste(D, v);
		const out: { k: number; etapes: EtapeSaisie[] }[] = [];
		base.forEach((e, i) => {
			for (const champ of ['q', 'p', 'r', 'b'] as const) {
				const val = e[champ];
				if (val === undefined) continue;
				const variantes = val === '' ? ['0', '1'] : ['', String(Number(val) + 1)];
				if (val !== '' && Number(val) > 0) variantes.push(String(Number(val) - 1));
				for (const x of variantes) {
					const etapes = base.map((f, j) => (j === i ? { ...f, [champ]: x } : f));
					out.push({ k, etapes });
				}
			}
		});
		const n = String(D).length;
		for (const k2 of [k - 1, k + 1]) {
			if (k2 < 1 || k2 > n) continue;
			const nb = nombreEtapes(D, k2);
			const vides = Array.from({ length: nb }, (_, j) =>
				j === nb - 1 ? { q: '', p: '', r: '' } : { q: '', p: '', r: '', b: '' },
			);
			out.push({ k: k2, etapes: vides });
		}
		return out;
	}

	it('balayage : chaque nature sort, et aucun message ni journal ne porte un mot banni', () => {
		const natures = new Set<string>();
		const fautes: string[] = [];
		for (let v = 2; v <= 9; v++) {
			for (let D = 10; D <= 9999; D += 37) {
				for (const s of saisiesFausses(D, v)) {
					for (const e of corrigerDivision(D, v, s).erreurs) {
						natures.add(e.nature);
						for (const texte of [e.message, e.journal.text]) {
							const b = bannisDans(texte);
							if (b.length && fautes.length < 10) fautes.push(`${e.nature} : « ${texte} »`);
						}
					}
				}
			}
		}
		// Garde contre un balayage à vide : s'il ne produit pas toutes les natures, il ne
		// prouve rien sur celles qui manquent.
		expect([...natures].sort()).toEqual(
			[
				'abaisse-faux',
				'inacheve',
				'premier-court',
				'premier-long',
				'produit',
				'quotient-grand',
				'quotient-petit',
				'soustraction',
				'zero-oublie',
			].sort(),
		);
		expect(fautes).toEqual([]);
	});

	/* Ce que l'enfant LIT à l'écran (consignes, libellés, aides) est rendu par le runner
	   dans le navigateur ; le texte, lui, est écrit dans ces quatre fichiers. On les lit
	   sans leurs commentaires : un commentaire ne s'affiche pas. */
	const SOURCES = [
		'src/core/division-posee.ts',
		'src/core/division-papier.ts',
		'src/data/maths/division-posee.ts',
		'src/ui/lecon-division-posee.ts',
	];

	/** Le source sans ses commentaires, lignes conservées (pour citer `fichier:ligne`). */
	const sansCommentaires = (src: string): string =>
		src
			.replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, ''))
			.replace(/(^|[^:'"`\\])\/\/.*$/gm, '$1');

	it('le lecteur de sources voit bien du texte d’interface (garde contre un test à vide)', () => {
		const tout = SOURCES.map((f) => sansCommentaires(readFileSync(f, 'utf8'))).join('\n');
		expect(tout).toContain('quotient');
		expect(sansCommentaires('a /* paquet */ b // partager\nc')).toBe('a  b \nc');
	});

	it.each(SOURCES)('%s : aucun mot banni hors commentaires', (fichier) => {
		const lignes = sansCommentaires(readFileSync(fichier, 'utf8')).split('\n');
		const trouves = lignes.flatMap((l, i) =>
			bannisDans(l).length ? [`${fichier}:${i + 1}  ${l.trim().slice(0, 140)}`] : [],
		);
		expect(trouves).toEqual([]);
	});
});

/* ============================================================
   G3 — la potence sur papier
   ============================================================ */

/** Le nombre de rangées de la grille, tel que la feuille le pose. */
function rangeesDe(balisage: string): number {
	const m = /grid-template-rows:\s*repeat\((\d+)/.exec(balisage);
	if (!m) throw new Error('grille de la potence sans `grid-template-rows: repeat(n, …)` lisible');
	return Number(m[1]);
}

/** La dernière rangée qu'occupe un élément de la potence. */
function derniereRangee(balisage: string): number {
	let max = 0;
	for (const m of balisage.matchAll(/grid-row:\s*(\d+)(?:\s*\/\s*span\s*(\d+))?/g))
		max = Math.max(max, Number(m[1]) + (m[2] ? Number(m[2]) - 1 : 0));
	return max;
}

type Case = { rangee: number; colonne: number; texte: string };

/** Les valeurs du corrigé (contrat du gate d'impression : `.posee-corrige`), placées. */
function casesCorrige(D: number, v: number): { cases: Case[]; racine: HTMLElement } {
	const racine = document.createElement('div');
	racine.innerHTML = potencePapierHTML(D, v, true).balisage;
	const cases = [...racine.querySelectorAll<HTMLElement>('.posee-corrige')].map((el) => {
		const style = el.getAttribute('style') ?? '';
		const r = /grid-row:\s*(\d+)/.exec(style);
		const c = /grid-column:\s*(\d+)/.exec(style);
		if (!r || !c) throw new Error(`valeur du corrigé sans position lisible : ${el.outerHTML}`);
		return { rangee: Number(r[1]), colonne: Number(c[1]), texte: (el.textContent ?? '').trim() };
	});
	return { cases, racine };
}

/** Sous le dividende, rangée par rangée, colonne par colonne (`.` = rien d'écrit) ; les
    rangées vides de la fin sont retirées. */
function sousLeDividende(D: number, v: number): string[] {
	const n = String(D).length;
	const { cases } = casesCorrige(D, v);
	const gauche = cases.filter((c) => c.colonne <= n);
	const fin = Math.max(1, ...gauche.map((c) => c.rangee));
	const lignes: string[] = [];
	for (let r = 2; r <= fin; r++)
		lignes.push(
			Array.from(
				{ length: n },
				(_, j) => gauche.find((c) => c.rangee === r && c.colonne === j + 1)?.texte || '.',
			).join(' '),
		);
	return lignes;
}

/** Le quotient écrit à droite de la barre, chiffre par chiffre de gauche à droite. */
function quotientEcrit(D: number, v: number): string {
	const n = String(D).length;
	return casesCorrige(D, v)
		.cases.filter((c) => c.colonne > n + 1)
		.sort((a, b) => a.colonne - b.colonne)
		.map((c) => c.texte)
		.join('');
}

function egaliteEcrite(D: number, v: number): string[] {
	return [...casesCorrige(D, v).racine.querySelectorAll('.ans-corrige')].map((e) =>
		compact(e.textContent ?? ''),
	);
}

/** Toutes les divisions d'un échantillon serré : 2 à 4 chiffres, diviseurs 2 à 9. */
const ECHANTILLON: [number, number][] = [];
for (let v = 2; v <= 9; v++) for (let D = 10; D <= 9999; D += 13) ECHANTILLON.push([D, v]);
// Le pire cas, 4 étapes toutes non nulles (8 rangées d'écriture) : 9 999 ÷ 2.
ECHANTILLON.push([9999, 2], [9999, 9], [1000, 9], [618, 3], [12, 4]);

describe('G3 — potencePapierHTML : la fiche vide ne trahit pas le nombre d’étapes', () => {
	it('le même nombre de rangées pour toutes les divisions, de 2 à 4 chiffres', () => {
		const vus = new Set(
			ECHANTILLON.map(([D, v]) => rangeesDe(potencePapierHTML(D, v, false).balisage)),
		);
		expect(vus.size).toBe(1);
		// Assez pour la forme la plus longue : un chiffre de dividende + 4 étapes × (produit,
		// reste), soit 1 + 8.
		expect([...vus][0]).toBeGreaterThanOrEqual(9);
	});

	it('à nombre de chiffres égal, deux fiches ne diffèrent que par leurs nombres', () => {
		// 618 ÷ 3 (3 étapes) et 185 ÷ 5 (2 étapes) ; 9 999 ÷ 2 (4 étapes) et 1 000 ÷ 9 (3).
		const masque = (D: number, v: number) =>
			potencePapierHTML(D, v, false).balisage.replace(/>[^<]+</g, '>#<');
		expect(masque(185, 5)).toBe(masque(618, 3));
		expect(masque(147, 3)).toBe(masque(618, 3));
		expect(masque(1000, 9)).toBe(masque(9999, 2));
		expect(masque(2405, 4)).toBe(masque(9999, 2));
		expect(masque(12, 4)).toBe(masque(84, 4));
	});

	it('la fiche vide ne porte aucune valeur du corrigé', () => {
		const racine = document.createElement('div');
		racine.innerHTML = potencePapierHTML(618, 3, false).balisage;
		expect(racine.querySelectorAll('.posee-corrige, .ans-corrige')).toHaveLength(0);
		expect(racine.textContent ?? '').not.toContain('206');
	});

	it('le corrigé remplit la MÊME grille, sans jamais déborder de ses rangées', () => {
		const debords: string[] = [];
		for (const [D, v] of ECHANTILLON) {
			const vide = potencePapierHTML(D, v, false).balisage;
			const plein = potencePapierHTML(D, v, true).balisage;
			if (rangeesDe(plein) !== rangeesDe(vide)) debords.push(`${D} ÷ ${v} : grille différente`);
			if (derniereRangee(plein) > rangeesDe(plein))
				debords.push(`${D} ÷ ${v} : rangée ${derniereRangee(plein)} > ${rangeesDe(plein)}`);
			if (debords.length > 5) break;
		}
		expect(debords).toEqual([]);
	});
});

describe('G3 — potencePapierHTML : le corrigé', () => {
	it('618 ÷ 3 complet, 0 au quotient en forme courte (pas de « − 0 » sous le 1)', () => {
		expect(sousLeDividende(618, 3)).toEqual(['−6 . .', '0 1 8', '. −1 8', '. . 0']);
		expect(quotientEcrit(618, 3)).toBe('206');
		expect(egaliteEcrite(618, 3)).toContain('618=3×206+0');
	});

	it('2 405 ÷ 4 : partiel nul après 24 − 24, le 5 rejoint la ligne du reste', () => {
		expect(sousLeDividende(2405, 4)).toEqual(['−2 4 . .', '. 0 0 5', '. . . −4', '. . . 1']);
		expect(quotientEcrit(2405, 4)).toBe('601');
		expect(egaliteEcrite(2405, 4)).toContain('2405=4×601+1');
	});

	it('60 ÷ 3 : le 0 de la dernière étape n’ajoute aucune ligne', () => {
		expect(sousLeDividende(60, 3)).toEqual(['−6 .', '0 0']);
		expect(quotientEcrit(60, 3)).toBe('20');
	});

	it('147 ÷ 3 : premier nombre sur deux chiffres, sans zéro au quotient', () => {
		// 14 → 4, 12, reste 2, j'abaisse 7 ; 27 → 9, 27, reste 0.
		expect(sousLeDividende(147, 3)).toEqual(['−1 2 .', '. 2 7', '. −2 7', '. . 0']);
		expect(quotientEcrit(147, 3)).toBe('49');
	});
});

/* ============================================================
   G3 — partielsSaisis : les nombres de l'ENFANT, pas ceux de la solution
   ============================================================ */
describe('G3 — partielsSaisis avec un premier nombre faux', () => {
	const saisie = (k: number | null, ...lignes: string[]) => ({ k, etapes: lignes.map(etape) });

	it('rien de choisi : aucun partiel', () => {
		expect(partielsSaisis(618, 3, saisie(null))).toEqual([]);
	});

	it('trop long : 618 ÷ 3 commencé sur 61, la suite sur 18', () => {
		expect(partielsSaisis(618, 3, saisie(2, '2 60 1 8', '6 18 0'))).toEqual([61, 18]);
	});

	it('trop long, rien d’écrit encore : la première étape porte bien 61, pas 6', () => {
		const p = partielsSaisis(618, 3, saisie(2, '_ _ _ _', '_ _ _'));
		expect(p).toHaveLength(2);
		expect(p[0]).toBe(61);
	});

	it('trop court : 147 ÷ 3 commencé sur 1, ligne du zéro omise → 1, 14, 27', () => {
		expect(partielsSaisis(147, 3, saisie(1, '0 _ _ 4', '4 12 2 7', '9 27 0'))).toEqual([1, 14, 27]);
	});

	it('juste au départ, reste faux ensuite : les partiels suivent le reste écrit (11, 28)', () => {
		// 6 − 6 écrit 1, le 1 abaissé → 11 ; 11 − 9 = 2, le 8 abaissé → 28.
		expect(partielsSaisis(618, 3, saisie(1, '2 6 1 1', '3 9 2 8', '9 27 1'))).toEqual([6, 11, 28]);
	});
});
