/* ============================================================
   #800 — Diagnostic et journal d'une multiplication posée CM1 (critères 6 et 7).
   ------------------------------------------------------------
   Écrits AVANT l'implémentation, depuis le contrat d'interface (§5) : rouges tant que
   `src/core/posee-lignes.ts` et `journalMultiplication` n'existent pas.

   Une grille se décrit ici comme l'enfant la remplit : une chaîne par ligne, de gauche
   à droite, `_` pour une case laissée vide. Attendus posés à la main :
     389 × 804 : 1556 (× 4) + 311200 (× 800) = 312756      (6 colonnes)
     389 × 250 : 19450 (× 50) + 77800 (× 200) = 97250      (5 colonnes)
     389 × 26  : 2334 (× 6) + 7780 (× 20) = 10114          (5 colonnes)
     389 × 30  : 11670, une seule ligne qui est le résultat
   Les erreurs choisies sont celles d'un enfant : décaler d'un rang seulement quand un 0
   est sauté (31120 au lieu de 311200), oublier le 0 (1945 au lieu de 19450), se tromper
   dans une table (312200, 1546).
   ============================================================ */
import { describe, it, expect } from 'vitest';
import {
	diagnostiquerMultiplication,
	type DiagnosticMultiplication,
} from '../src/core/posee-lignes';
import { journalMultiplication } from '../src/core/erreur-representation';

/* ---------- Outils ---------- */

/** Les espaces insécables comptent comme des espaces : on garde le TEXTE, pas la
    typographie qui le porte. */
const norm = (s: string): string => s.replace(/[\u00a0\u202f]/g, ' ');

const cases = (s: string): string[] => s.split('').map((c) => (c === '_' ? '' : c));
const grille = (lignes: string[], resultat: string) => ({
	lignes: lignes.map(cases),
	resultat: cases(resultat),
});

function diagnostic(
	a: number,
	b: number,
	lignes: string[],
	resultat: string,
): DiagnosticMultiplication {
	const d = diagnostiquerMultiplication(a, b, grille(lignes, resultat));
	return {
		lignes: d.lignes.map((l) => ({ ...l, libelle: norm(l.libelle), message: norm(l.message) })),
		...(d.addition ? { addition: { ...d.addition, message: norm(d.addition.message) } } : {}),
	};
}
const journal = (a: number, b: number, lignes: string[], resultat: string) =>
	journalMultiplication(a, b, grille(lignes, resultat)).map((e) => ({ ...e, text: norm(e.text) }));

/* G8 (relecture #800) : « un chiffre » seul est ambigu (le 0 d'une ligne écrite est aussi
   un chiffre) ; le 0 qui n'a pas de ligne est celui DU MULTIPLICATEUR. */
const ZERO_SAUTE =
	" Quand un chiffre du multiplicateur est 0, on n'écrit pas de ligne : on décale la suivante d'un rang de plus.";

/* ============================================================
   1. LES LIGNES
   ============================================================ */
describe('diagnostiquerMultiplication — les lignes', () => {
	it('grille entièrement vide : opération non tentée, rien à signaler', () => {
		const d = diagnostic(389, 804, ['____', '______'], '______');
		expect(d.lignes).toEqual([]);
		expect(d.addition).toBeUndefined();
	});

	it('tout juste : ni ligne ni addition signalée', () => {
		const d = diagnostic(389, 804, ['1556', '311200'], '312756');
		expect(d.lignes).toEqual([]);
		expect(d.addition).toBeUndefined();
	});

	it('ligne vide : « pas remplie », avant tout diagnostic de décalage', () => {
		// Une ligne de rang 2 laissée vide ne finit pas par deux 0 : elle doit pourtant
		// être dite vide, pas mal décalée.
		const d = diagnostic(389, 804, ['1556', '______'], '312756');
		expect(d.lignes).toEqual([
			{
				libelle: 'la ligne de 389 × 8',
				nature: 'vide',
				donnee: '(vide)',
				attendue: '311200',
				message: "La ligne de 389 × 8 n'est pas remplie.",
			},
		]);
	});

	it('décalage, deux zéros, après un 0 sauté : 31120 au lieu de 311200 (389 × 804)', () => {
		const d = diagnostic(389, 804, ['1556', '_31120'], '312756');
		expect(d.lignes).toEqual([
			{
				libelle: 'la ligne de 389 × 8',
				nature: 'decalage',
				donnee: '31120',
				attendue: '311200',
				message:
					"La ligne de 389 × 8 n'est pas bien décalée : elle doit finir par deux zéros." +
					ZERO_SAUTE,
			},
		]);
	});

	it('décalage, deux zéros, sans 0 sauté : 7780 au lieu de 77800 (389 × 250)', () => {
		const d = diagnostic(389, 250, ['19450', '_7780'], '97250');
		expect(d.lignes).toHaveLength(1);
		expect(d.lignes[0]).toMatchObject({
			nature: 'decalage',
			donnee: '7780',
			attendue: '77800',
			message: "La ligne de 389 × 2 n'est pas bien décalée : elle doit finir par deux zéros.",
		});
	});

	it('décalage, un zéro, après un 0 sauté : 1945 au lieu de 19450 (389 × 250)', () => {
		const d = diagnostic(389, 250, ['_1945', '77800'], '97250');
		expect(d.lignes).toHaveLength(1);
		expect(d.lignes[0]).toMatchObject({
			nature: 'decalage',
			donnee: '1945',
			attendue: '19450',
			message:
				"La ligne de 389 × 5 n'est pas bien décalée : elle doit finir par un zéro." + ZERO_SAUTE,
		});
	});

	it('décalage, un zéro, sans 0 sauté : 778 au lieu de 7780 (389 × 26)', () => {
		const d = diagnostic(389, 26, ['2334', '_778'], '10114');
		expect(d.lignes).toHaveLength(1);
		expect(d.lignes[0]).toMatchObject({
			nature: 'decalage',
			donnee: '778',
			attendue: '7780',
			message: "La ligne de 389 × 2 n'est pas bien décalée : elle doit finir par un zéro.",
		});
	});

	it('calcul : bien décalée mais fausse, 312200 au lieu de 311200', () => {
		const d = diagnostic(389, 804, ['1556', '312200'], '312756');
		expect(d.lignes).toEqual([
			{
				libelle: 'la ligne de 389 × 8',
				nature: 'calcul',
				donnee: '312200',
				attendue: '311200',
				message: 'Vérifie la ligne de 389 × 8 : il y a une erreur de calcul.',
			},
		]);
	});

	it('mal décalée ET fausse : le décalage est dit d’abord', () => {
		// 41120 : un seul zéro au lieu de deux, et 4112 au lieu de 3112.
		const d = diagnostic(389, 804, ['1556', '_41120'], '312756');
		expect(d.lignes.map((l) => l.nature)).toEqual(['decalage']);
	});

	it('une ligne de rang 0 n’est jamais « mal décalée »', () => {
		// 1546 : erreur de table sur 389 × 4 ; aucun zéro n'est attendu à la fin.
		const d = diagnostic(389, 804, ['1546', '311200'], '312746');
		expect(d.lignes.map((l) => l.nature)).toEqual(['calcul']);
	});

	it('seules les lignes fausses sont listées, dans l’ordre des lignes', () => {
		const d = diagnostic(389, 804, ['1546', '______'], '______');
		expect(d.lignes.map((l) => [l.libelle, l.nature])).toEqual([
			['la ligne de 389 × 4', 'calcul'],
			['la ligne de 389 × 8', 'vide'],
		]);
	});
});

/* ============================================================
   2. L'ADDITION DES LIGNES
   ============================================================ */
describe('diagnostiquerMultiplication — l’addition des lignes', () => {
	it('résultat juste : jamais d’erreur d’addition, même si une ligne est fausse', () => {
		expect(diagnostic(389, 804, ['1556', '312200'], '312756').addition).toBeUndefined();
	});

	it('résultat vide, lignes faites : il reste l’addition', () => {
		const d = diagnostic(389, 804, ['1556', '311200'], '______');
		expect(d.lignes).toEqual([]);
		expect(d.addition).toEqual({
			donnee: '(vide)',
			attendue: '312756',
			message: "Il reste l'addition des lignes à faire.",
		});
	});

	it('lignes justes, somme fausse : l’erreur est dans l’addition', () => {
		const d = diagnostic(389, 804, ['1556', '311200'], '312757');
		expect(d.lignes).toEqual([]);
		expect(d.addition).toEqual({
			donnee: '312757',
			attendue: '312756',
			message: "Tes lignes sont justes. Il y a une erreur dans l'addition.",
		});
	});

	it('erreur héritée d’une ligne, somme cohérente avec les lignes écrites : comptée une seule fois', () => {
		// 1546 + 311200 = 312746 : l'enfant a bien additionné ce qu'il a écrit.
		const d = diagnostic(389, 804, ['1546', '311200'], '312746');
		expect(d.lignes.map((l) => l.nature)).toEqual(['calcul']);
		expect(d.addition).toBeUndefined();
	});

	it('ligne fausse et somme incohérente avec les lignes écrites : erreur d’addition aussi', () => {
		// 1546 + 311200 = 312746, pas 312700.
		const d = diagnostic(389, 804, ['1546', '311200'], '312700');
		expect(d.addition).toEqual({
			donnee: '312700',
			attendue: '312756',
			message: "Il y a une erreur dans l'addition des lignes.",
		});
	});

	it('cas type : ligne écrite sans décalage puis additionnée de façon cohérente → décalage seul', () => {
		// La ligne de 389 × 8 posée sous les unités (_ _ 3 1 1 2, lue 3 112 en colonnes) ;
		// 1 556 + 3 112 = 4 668. L'erreur vient de la ligne : elle ne compte qu'une fois.
		const d = diagnostic(389, 804, ['1556', '__3112'], '__4668');
		expect(d.lignes.map((l) => [l.nature, l.donnee])).toEqual([['decalage', '3112']]);
		expect(d.addition).toBeUndefined();
	});

	it('somme EN COLONNES : une case vide vaut 0 à son rang, elle ne raccourcit pas la ligne', () => {
		// 3 1 1 2 _ _ se lit 311 200 en colonnes (pas 3 112) ; 1 546 + 311 200 = 312 746.
		const d = diagnostic(389, 804, ['1546', '3112__'], '312746');
		expect(d.lignes.map((l) => l.nature)).toEqual(['calcul', 'decalage']);
		expect(d.addition).toBeUndefined();
	});
});

/* ============================================================
   3. UNE SEULE LIGNE (n = 1) : elle EST le résultat
   ============================================================ */
describe('diagnostiquerMultiplication — une seule ligne', () => {
	it('389 × 30 juste : rien, le champ `resultat` est ignoré', () => {
		const d = diagnostic(389, 30, ['11670'], '99999');
		expect(d.lignes).toEqual([]);
		expect(d.addition).toBeUndefined();
	});

	it('389 × 30 vide : opération non tentée', () => {
		const d = diagnostic(389, 30, ['_____'], '');
		expect(d.lignes).toEqual([]);
		expect(d.addition).toBeUndefined();
	});

	it('389 × 30 faux : une ligne, jamais d’addition', () => {
		const d = diagnostic(389, 30, ['11570'], '11570');
		expect(d.lignes).toEqual([
			{
				libelle: 'la ligne de 389 × 3',
				nature: 'calcul',
				donnee: '11570',
				attendue: '11670',
				message: 'Vérifie la ligne de 389 × 3 : il y a une erreur de calcul.',
			},
		]);
		expect(d.addition).toBeUndefined();
	});

	it('389 × 30 sans son 0 : décalage, le 0 des unités est sauté', () => {
		const d = diagnostic(389, 30, ['_1167'], '');
		expect(d.lignes[0]?.message).toBe(
			"La ligne de 389 × 3 n'est pas bien décalée : elle doit finir par un zéro." + ZERO_SAUTE,
		);
		expect(d.addition).toBeUndefined();
	});
});

/* ============================================================
   4. LE JOURNAL DE L'ESPACE ENCADRANT (une entrée par erreur ciblable)
   ============================================================ */
describe('journalMultiplication', () => {
	it('grille vide ou tout juste : aucune entrée', () => {
		expect(journal(389, 804, ['____', '______'], '______')).toEqual([]);
		expect(journal(389, 804, ['1556', '311200'], '312756')).toEqual([]);
	});

	it('une entrée par ligne fausse, la nature de l’erreur en clair', () => {
		expect(journal(389, 804, ['1546', '_31120'], '312756')).toEqual([
			{ text: '389 × 804 : ligne de 389 × 4', donnee: '1546 (calcul faux)', attendue: '1556' },
			{ text: '389 × 804 : ligne de 389 × 8', donnee: '31120 (décalage faux)', attendue: '311200' },
		]);
	});

	it('ligne vide : « (vide) », sans qualificatif', () => {
		expect(journal(389, 804, ['1556', '______'], '312756')).toEqual([
			{ text: '389 × 804 : ligne de 389 × 8', donnee: '(vide)', attendue: '311200' },
		]);
	});

	it('addition fausse : une entrée « addition des lignes »', () => {
		expect(journal(389, 804, ['1556', '311200'], '312757')).toEqual([
			{ text: '389 × 804 : addition des lignes', donnee: '312757', attendue: '312756' },
		]);
	});

	it('ligne fausse ET addition incohérente : deux entrées distinctes', () => {
		const entrees = journal(389, 804, ['1546', '311200'], '312700');
		expect(entrees.map((e) => e.text)).toEqual([
			'389 × 804 : ligne de 389 × 4',
			'389 × 804 : addition des lignes',
		]);
	});

	it('addition non faite : l’entrée garde deux réponses non vides', () => {
		expect(journal(389, 804, ['1556', '311200'], '______')).toEqual([
			{ text: '389 × 804 : addition des lignes', donnee: '(vide)', attendue: '312756' },
		]);
	});

	it('cas type « ligne non décalée, somme cohérente » : une seule entrée, la ligne', () => {
		expect(journal(389, 804, ['1556', '__3112'], '__4668')).toEqual([
			{ text: '389 × 804 : ligne de 389 × 8', donnee: '3112 (décalage faux)', attendue: '311200' },
		]);
	});

	it('une seule ligne : une entrée nommée par l’opération, comme au CE2', () => {
		const entrees = journal(389, 30, ['11570'], '');
		expect(entrees).toHaveLength(1);
		expect(entrees[0]?.text).toBe('389 × 30');
		expect(entrees[0]?.attendue).toBe('11670');
		expect(entrees[0]?.donnee.startsWith('11570')).toBe(true);
	});
});
