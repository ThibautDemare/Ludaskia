/* ============================================================
   #801 — Division posée CM1 : résolution attendue et correction sur les valeurs de
   l'enfant (critères 5 à 9).
   ------------------------------------------------------------
   Écrits AVANT l'implémentation, depuis les critères de l'issue et le contrat d'interface
   (§2 et §3) : rouges tant que `src/core/division-posee.ts` n'existe pas.

   Attendus posés à la main, potence version longue :
     618 ÷ 3   : 6 → 2, 6, reste 0, j'abaisse 1 ; 1 → 0 (ligne 0 × 3 facultative), reste 1,
                 j'abaisse 8 ; 18 → 6, 18, reste 0.            Quotient 206, reste 0.
     12 ÷ 4    : 1 < 4, je prends 12 → 3, 12, reste 0.       Quotient 3, reste 0.
     2 405 ÷ 4 : 24 → 6, 24, reste 0, j'abaisse 0 ; 0 → 0, reste 0, j'abaisse 5 ;
                 5 → 1, 4, reste 1.                           Quotient 601, reste 1.
     60 ÷ 3    : 6 → 2, 6, reste 0, j'abaisse 0 ; 0 → 0.     Quotient 20, reste 0.
     84 ÷ 4    : 8 → 2, 8, reste 0, j'abaisse 4 ; 4 → 1, 4.  Quotient 21, reste 0.
     1 000 ÷ 9 : 10 → 1, 9, reste 1, trois fois.              Quotient 111, reste 1.
     147 ÷ 3   : 14 → 4, 12, reste 2, j'abaisse 7 ; 27 → 9.  Quotient 49, reste 0.
     185 ÷ 5   : 18 → 3, 15, reste 3, j'abaisse 5 ; 35 → 7.  Quotient 37, reste 0.

   Une saisie s'écrit ici comme l'enfant remplit une étape : « q p r b », `_` pour une case
   vide ; la dernière étape n'a pas de `b` (trois valeurs).

   Messages et journal : vocabulaire unique acté par le pédagogue le 21/12/2026 (remontée
   G1) — « 3 tient dans 6 », « groupe de 3 », « premier nombre à diviser ». Le balayage qui
   interdit les anciens mots sur toutes les natures est dans `division-posee-gates.test.ts`.
   ============================================================ */
import { describe, it, expect } from 'vitest';
import {
	corrigerDivision,
	nombreEtapes,
	premierPartiel,
	resolutionDivision,
	type EtapeSaisie,
	type ErreurDivision,
} from '../src/core/division-posee';

/* ---------- Outils ---------- */

/** Les espaces insécables comptent comme des espaces : on garde le TEXTE, pas la
    typographie qui le porte. */
const norm = (s: string): string => s.replace(/[\u00a0\u202f]/g, ' ');
/** L'égalité se lit sans aucune espace : on vérifie les nombres et les signes, pas la
    mise en page des milliers. */
const compact = (s: string): string => s.replace(/\s/g, '');

function etape(s: string): EtapeSaisie {
	const [q = '', p = '', r = '', b] = s.split(' ').map((c) => (c === '_' ? '' : c));
	return b === undefined ? { q, p, r } : { q, p, r, b };
}

function corrige(D: number, v: number, k: number | null, ...lignes: string[]) {
	const res = corrigerDivision(D, v, { k, etapes: lignes.map(etape) });
	return {
		juste: res.juste,
		egalite: compact(res.egalite),
		erreurs: res.erreurs.map((e: ErreurDivision): ErreurDivision => ({
			...e,
			message: norm(e.message),
			journal: { ...e.journal, text: norm(e.journal.text) },
		})),
	};
}

/* ============================================================
   1. LA RÉSOLUTION ATTENDUE
   ============================================================ */
describe('premierPartiel — combien de chiffres pour commencer', () => {
	it('un chiffre quand le premier chiffre contient déjà le diviseur', () => {
		expect(premierPartiel(618, 3)).toBe(1);
		expect(premierPartiel(84, 4)).toBe(1);
		expect(premierPartiel(60, 3)).toBe(1);
	});

	it('égalité : 9 contient 9, 2 contient 2 → un chiffre suffit', () => {
		expect(premierPartiel(99, 9)).toBe(1);
		expect(premierPartiel(20, 2)).toBe(1);
	});

	it('deux chiffres quand le premier est plus petit que le diviseur', () => {
		expect(premierPartiel(12, 4)).toBe(2);
		expect(premierPartiel(2405, 4)).toBe(2);
		expect(premierPartiel(1000, 9)).toBe(2);
		expect(premierPartiel(185, 5)).toBe(2);
	});
});

describe('nombreEtapes — une étape par chiffre à partir du premier partiel', () => {
	it('n − k + 1', () => {
		expect(nombreEtapes(618, 1)).toBe(3);
		expect(nombreEtapes(618, 2)).toBe(2);
		expect(nombreEtapes(618, 3)).toBe(1);
		expect(nombreEtapes(2405, 1)).toBe(4);
		expect(nombreEtapes(2405, 2)).toBe(3);
		expect(nombreEtapes(12, 2)).toBe(1);
	});
});

describe('resolutionDivision — la potence complète', () => {
	it('618 ÷ 3 = 206 : zéro au quotient au milieu', () => {
		expect(resolutionDivision(618, 3)).toEqual({
			k: 1,
			etapes: [
				{ partiel: 6, q: 2, p: 6, r: 0, b: 1 },
				{ partiel: 1, q: 0, p: 0, r: 1, b: 8 },
				{ partiel: 18, q: 6, p: 18, r: 0 },
			],
			quotient: 206,
			reste: 0,
		});
	});

	it('12 ÷ 4 = 3 : tout le dividende en une étape', () => {
		expect(resolutionDivision(12, 4)).toEqual({
			k: 2,
			etapes: [{ partiel: 12, q: 3, p: 12, r: 0 }],
			quotient: 3,
			reste: 0,
		});
	});

	it('2 405 ÷ 4 = 601 reste 1 : un partiel nul', () => {
		expect(resolutionDivision(2405, 4)).toEqual({
			k: 2,
			etapes: [
				{ partiel: 24, q: 6, p: 24, r: 0, b: 0 },
				{ partiel: 0, q: 0, p: 0, r: 0, b: 5 },
				{ partiel: 5, q: 1, p: 4, r: 1 },
			],
			quotient: 601,
			reste: 1,
		});
	});

	it('60 ÷ 3 = 20 : le zéro du quotient est à la dernière étape', () => {
		expect(resolutionDivision(60, 3)).toEqual({
			k: 1,
			etapes: [
				{ partiel: 6, q: 2, p: 6, r: 0, b: 0 },
				{ partiel: 0, q: 0, p: 0, r: 0 },
			],
			quotient: 20,
			reste: 0,
		});
	});

	it('84 ÷ 4 = 21 et 1 000 ÷ 9 = 111 reste 1', () => {
		expect(resolutionDivision(84, 4)).toMatchObject({ k: 1, quotient: 21, reste: 0 });
		expect(resolutionDivision(84, 4).etapes).toHaveLength(2);
		expect(resolutionDivision(1000, 9)).toEqual({
			k: 2,
			etapes: [
				{ partiel: 10, q: 1, p: 9, r: 1, b: 0 },
				{ partiel: 10, q: 1, p: 9, r: 1, b: 0 },
				{ partiel: 10, q: 1, p: 9, r: 1 },
			],
			quotient: 111,
			reste: 1,
		});
	});

	it('invariants de la potence sur tous les dividendes de 10 à 9 999 et diviseurs de 2 à 9', () => {
		const ecarts: string[] = [];
		for (let v = 2; v <= 9; v++) {
			for (let D = 10; D <= 9999; D++) {
				const s = resolutionDivision(D, v);
				const chiffres = String(D).split('').map(Number);
				const op = `${D} ÷ ${v}`;
				if (s.quotient !== Math.floor(D / v) || s.reste !== D % v)
					ecarts.push(`${op} : quotient ${s.quotient} reste ${s.reste}`);
				if (s.k !== premierPartiel(D, v)) ecarts.push(`${op} : k ${s.k}`);
				if (s.etapes.length !== nombreEtapes(D, s.k))
					ecarts.push(`${op} : ${s.etapes.length} étapes`);
				const p0 = Number(String(D).slice(0, s.k));
				s.etapes.forEach((e, i) => {
					const attenduPartiel =
						i === 0 ? p0 : s.etapes[i - 1]!.r * 10 + (s.etapes[i - 1]!.b ?? NaN);
					if (e.partiel !== attenduPartiel) ecarts.push(`${op} : partiel ${i}`);
					if (e.p !== e.q * v || e.r !== e.partiel - e.p || e.r < 0 || e.r >= v)
						ecarts.push(`${op} : étape ${i} incohérente`);
					const dernier = i === s.etapes.length - 1;
					if (dernier ? e.b !== undefined : e.b !== chiffres[s.k + i])
						ecarts.push(`${op} : chiffre abaissé ${i}`);
				});
				if (ecarts.length > 5) break;
			}
		}
		expect(ecarts).toEqual([]);
	});
});

/* ============================================================
   2. LA CORRECTION — formes justes
   ============================================================ */
describe('corrigerDivision — formes justes', () => {
	it('non tentée : rien choisi, rien écrit → pas juste, aucune erreur', () => {
		const r = corrigerDivision(618, 3, { k: null, etapes: [] });
		expect(r.juste).toBe(false);
		expect(r.erreurs).toEqual([]);
		expect(compact(r.egalite)).toBe('618=3×206+0');
	});

	it('critère 5 : 618 ÷ 3 juste AVEC la ligne 0 × 3 = 0', () => {
		const r = corrige(618, 3, 1, '2 6 0 1', '0 0 1 8', '6 18 0');
		expect(r).toEqual({ juste: true, erreurs: [], egalite: '618=3×206+0' });
	});

	it('critère 5 : 618 ÷ 3 juste SANS la ligne du zéro (abaisse directement)', () => {
		const r = corrige(618, 3, 1, '2 6 0 1', '0 _ _ 8', '6 18 0');
		expect(r).toEqual({ juste: true, erreurs: [], egalite: '618=3×206+0' });
	});

	it('critère 5 : 2 405 ÷ 4 juste avec et sans la ligne du zéro (partiel nul)', () => {
		const sans = corrige(2405, 4, 2, '6 24 0 0', '0 _ _ 5', '1 4 1');
		const avec = corrige(2405, 4, 2, '6 24 0 0', '0 0 0 5', '1 4 1');
		expect(sans).toEqual({ juste: true, erreurs: [], egalite: '2405=4×601+1' });
		expect(avec).toEqual(sans);
	});

	it('critère 5 : 60 ÷ 3 juste avec et sans la ligne du zéro à la dernière étape', () => {
		expect(corrige(60, 3, 1, '2 6 0 0', '0 _ _').juste).toBe(true);
		expect(corrige(60, 3, 1, '2 6 0 0', '0 0 0').juste).toBe(true);
	});

	it('critère 5 (échec) : une ligne « 0 × 3 = 3 » écrite est vérifiée et refusée', () => {
		const r = corrige(618, 3, 1, '2 6 0 1', '0 3 _ 8', '6 18 0');
		expect(r.juste).toBe(false);
		expect(r.erreurs).toHaveLength(1);
		expect(r.erreurs[0]).toMatchObject({ etape: 1, champ: 'p', nature: 'produit' });
		expect(r.erreurs[0]!.message).toBe('Vérifie 0 × 3 : tu as écrit 3.');
		expect(r.erreurs[0]!.journal).toEqual({
			text: '618 ÷ 3 : calcul 0 × 3',
			donnee: '3',
			attendue: '0',
		});
	});
});

/* ============================================================
   3. LA CORRECTION — chaque nature d'erreur (critères 7 et 9)
   ============================================================ */
describe('corrigerDivision — chaque nature : étape, message, journal', () => {
	it('premier dividende partiel trop court : 147 ÷ 3 commencé sur 1', () => {
		// L'enfant poursuit honnêtement sur 1 : 0 au quotient, puis 14, puis 27.
		const r = corrige(147, 3, 1, '0 0 1 4', '4 12 2 7', '9 27 0');
		expect(r.juste).toBe(false);
		expect(r.erreurs).toEqual([
			{
				etape: 0,
				champ: 'k',
				nature: 'premier-court',
				message:
					'1 est plus petit que 3 : 3 ne tient pas encore dans 1. Prends un chiffre de plus.',
				journal: { text: '147 ÷ 3 : premier nombre à diviser', donnee: '1', attendue: '14' },
			},
		]);
	});

	it('premier dividende partiel trop long : 618 ÷ 3 commencé sur 61', () => {
		// Étape 0 non jugée plus loin ; l'étape 1 (18 → 6) est juste et ne compte pas.
		const r = corrige(618, 3, 2, '2 60 1 8', '6 18 0');
		expect(r.juste).toBe(false);
		expect(r.erreurs).toEqual([
			{
				etape: 0,
				champ: 'k',
				nature: 'premier-long',
				message: 'Tu peux commencer plus tôt : 3 tient déjà dans 6.',
				journal: { text: '618 ÷ 3 : premier nombre à diviser', donnee: '61', attendue: '6' },
			},
		]);
	});

	it('zéro oublié : le quotient de l’étape 1 laissé vide, le 8 abaissé directement', () => {
		const r = corrige(618, 3, 1, '2 6 0 1', '_ _ _ 8', '6 18 0');
		expect(r.erreurs).toHaveLength(1);
		const e = r.erreurs[0]!;
		expect(e).toMatchObject({ etape: 1, champ: 'q', nature: 'zero-oublie' });
		expect(e.message).toBe(
			'1 est plus petit que 3 : 3 ne tient pas dans 1. Écris 0 au quotient, puis abaisse le chiffre suivant.',
		);
		expect(e.journal.text).toBe('618 ÷ 3 : zéro oublié au quotient');
		expect(e.journal.attendue).toBe('0');
		expect(e.journal.donnee).not.toBe('');
	});

	it('zéro oublié : un chiffre non nul écrit sur un partiel plus petit que le diviseur', () => {
		const r = corrige(618, 3, 1, '2 6 0 1', '6 18 0 8', '_ _ _');
		expect(r.erreurs).toHaveLength(1);
		expect(r.erreurs[0]).toMatchObject({ etape: 1, champ: 'q', nature: 'zero-oublie' });
		expect(r.erreurs[0]!.journal).toEqual({
			text: '618 ÷ 3 : zéro oublié au quotient',
			donnee: '6',
			attendue: '0',
		});
	});

	it('chiffre du quotient trop grand : 7 pour 18 ÷ 3', () => {
		const r = corrige(618, 3, 1, '2 6 0 1', '0 _ _ 8', '7 21 _');
		expect(r.erreurs).toEqual([
			{
				etape: 2,
				champ: 'q',
				nature: 'quotient-grand',
				message: "7 × 3 = 21, c'est plus grand que 18. Cherche un chiffre plus petit.",
				journal: { text: '618 ÷ 3 : chiffre du quotient pour 18', donnee: '7', attendue: '6' },
			},
		]);
	});

	it('chiffre du quotient trop petit (reste ≥ diviseur) : 4 pour 18 ÷ 3', () => {
		const r = corrige(618, 3, 1, '2 6 0 1', '0 _ _ 8', '4 12 6');
		expect(r.erreurs).toEqual([
			{
				etape: 2,
				champ: 'q',
				nature: 'quotient-petit',
				message:
					'Après 18 − 12, il reste 6, et 3 tient encore dans 6 : ton chiffre peut être plus grand.',
				journal: { text: '618 ÷ 3 : chiffre du quotient pour 18', donnee: '4', attendue: '6' },
			},
		]);
	});

	it('produit faux : 6 × 3 écrit 16', () => {
		const r = corrige(618, 3, 1, '2 6 0 1', '0 _ _ 8', '6 16 2');
		expect(r.erreurs).toEqual([
			{
				etape: 2,
				champ: 'p',
				nature: 'produit',
				message: 'Vérifie 6 × 3 : tu as écrit 16.',
				journal: { text: '618 ÷ 3 : calcul 6 × 3', donnee: '16', attendue: '18' },
			},
		]);
	});

	it('produit oublié, reste écrit : une consigne d’action, pas un constat (G1)', () => {
		// 147 ÷ 3 commencé sur 14 : 4 au quotient, le produit 12 sauté, 14 − 12 = 2 écrit.
		const r = corrige(147, 3, 2, '4 _ 2 7', '9 27 0');
		expect(r.erreurs).toEqual([
			{
				etape: 0,
				champ: 'p',
				nature: 'produit',
				message: 'Écris le résultat de 4 × 3.',
				journal: { text: '147 ÷ 3 : calcul 4 × 3', donnee: '(vide)', attendue: '12' },
			},
		]);
	});

	it('soustraction fausse : 185 ÷ 5, 18 − 15 écrit 2, la suite juste sur 25', () => {
		const r = corrige(185, 5, 2, '3 15 2 5', '5 25 0');
		expect(r.juste).toBe(false);
		expect(r.erreurs).toEqual([
			{
				etape: 0,
				champ: 'r',
				nature: 'soustraction',
				message: 'Vérifie 18 − 15 : tu as écrit 2.',
				journal: { text: '185 ÷ 5 : soustraction 18 − 15', donnee: '2', attendue: '3' },
			},
		]);
		expect(r.egalite).toBe('185=5×37+0');
	});

	it('chiffre abaissé faux : le 8 abaissé à la place du 1, la suite vide ne produit rien', () => {
		const r = corrige(618, 3, 1, '2 6 0 8', '_ _ _ _', '_ _ _');
		expect(r.erreurs).toEqual([
			{
				etape: 0,
				champ: 'b',
				nature: 'abaisse-faux',
				message: "Le chiffre à abaisser est le suivant du dividende : c'est le 1, pas le 8.",
				journal: { text: '618 ÷ 3 : chiffre abaissé', donnee: '8', attendue: '1' },
			},
		]);
	});

	it('chiffre abaissé répété : le 1 abaissé deux fois, l’étape suivante jugée sur 11', () => {
		// 1 × 10 + 1 = 11 → 3, 9, reste 2 : juste sur les valeurs de l'enfant.
		const r = corrige(618, 3, 1, '2 6 0 1', '0 _ _ 1', '3 9 2');
		expect(r.erreurs).toHaveLength(1);
		expect(r.erreurs[0]).toMatchObject({ etape: 1, champ: 'b', nature: 'abaisse-faux' });
		expect(r.erreurs[0]!.message).toBe(
			"Le chiffre à abaisser est le suivant du dividende : c'est le 8, pas le 1.",
		);
	});

	it('chiffre abaissé oublié alors que la suite est remplie', () => {
		const r = corrige(618, 3, 1, '2 6 0 _', '0 _ _ 8', '6 18 0');
		expect(r.erreurs).toHaveLength(1);
		expect(r.erreurs[0]).toMatchObject({ etape: 0, champ: 'b', nature: 'abaisse-faux' });
		expect(r.erreurs[0]!.journal).toMatchObject({ donnee: '(vide)', attendue: '1' });
	});

	it('inachevée : le 8 jamais abaissé, la dernière étape vide → une seule entrée', () => {
		const r = corrige(618, 3, 1, '2 6 0 1', '0 _ _ _', '_ _ _');
		expect(r.juste).toBe(false);
		expect(r.erreurs).toEqual([
			{
				etape: 1,
				champ: 'b',
				nature: 'inacheve',
				message: 'Il reste des chiffres à abaisser : abaisse le 8.',
				journal: { text: '618 ÷ 3 : division pas finie', donnee: '(vide)', attendue: '206' },
			},
		]);
	});

	it('inachevée : dernière étape entièrement vide', () => {
		const r = corrige(618, 3, 1, '2 6 0 1', '0 _ _ 8', '_ _ _');
		expect(r.erreurs).toHaveLength(1);
		expect(r.erreurs[0]).toMatchObject({ etape: 2, champ: 'q', nature: 'inacheve' });
		expect(r.erreurs[0]!.message).toBe('Il reste une étape à finir.');
	});

	it('inachevée : quotient vide alors que produit et reste sont écrits', () => {
		const r = corrige(618, 3, 1, '2 6 0 1', '0 _ _ 8', '_ 18 0');
		expect(r.erreurs).toHaveLength(1);
		expect(r.erreurs[0]).toMatchObject({ etape: 2, champ: 'q', nature: 'inacheve' });
		expect(r.erreurs[0]!.message).toBe('Il manque un chiffre au quotient.');
	});

	it('premier partiel choisi puis rien d’écrit : UNE entrée inachevée, pas une par étape', () => {
		const r = corrige(618, 3, 1, '_ _ _ _', '_ _ _ _', '_ _ _');
		expect(r.juste).toBe(false);
		expect(r.erreurs.map((e) => e.nature)).toEqual(['inacheve']);
	});
});

/* ============================================================
   4. UNE ERREUR NE COMPTE QU'UNE FOIS (critère 6) ; UNE ENTRÉE PAR ÉTAPE FAUTIVE (critère 9)
   ============================================================ */
describe('corrigerDivision — jugée sur les valeurs de l’enfant', () => {
	it('critère 6 : reste faux à l’étape 0, puis 11 et 28 traités juste → une seule erreur', () => {
		// 6 − 6 écrit 1 ; l'enfant abaisse 1 → 11 → 3, 9, reste 2 ; abaisse 8 → 28 → 9, 27, 1.
		const r = corrige(618, 3, 1, '2 6 1 1', '3 9 2 8', '9 27 1');
		expect(r.juste).toBe(false);
		expect(r.erreurs).toHaveLength(1);
		expect(r.erreurs[0]).toMatchObject({ etape: 0, champ: 'r', nature: 'soustraction' });
		expect(r.erreurs[0]!.journal).toMatchObject({ donnee: '1', attendue: '0' });
	});

	it('critère 9 : deux étapes fautives → deux entrées, l’étape juste du milieu n’en a pas', () => {
		// 2 × 3 écrit 5 (reste 1, juste sur 5) ; 11 → 3, 9, 2 juste ; 28 → 9 × 3 écrit 26.
		const r = corrige(618, 3, 1, '2 5 1 1', '3 9 2 8', '9 26 2');
		expect(r.erreurs.map((e) => [e.etape, e.nature])).toEqual([
			[0, 'produit'],
			[2, 'produit'],
		]);
		for (const e of r.erreurs) {
			expect(e.journal.text.startsWith('618 ÷ 3 : ')).toBe(true);
			expect(e.journal.donnee).not.toBe('');
			expect(e.journal.attendue).not.toBe('');
		}
	});

	it('critère 8 : l’égalité porte toujours les valeurs JUSTES, même sur une saisie fausse', () => {
		expect(corrige(618, 3, 1, '2 6 1 1', '3 9 2 8', '9 27 1').egalite).toBe('618=3×206+0');
		expect(corrige(618, 3, 2, '2 60 1 8', '6 18 0').egalite).toBe('618=3×206+0');
		expect(corrige(2405, 4, 1, '_ _ _ _', '_ _ _ _', '_ _ _ _', '_ _ _').egalite).toBe(
			'2405=4×601+1',
		);
	});
});
