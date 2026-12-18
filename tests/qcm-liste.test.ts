/* ============================================================
   Correction d'une « liste à cocher » (#802) — logique pure.
   ------------------------------------------------------------
   `corrigerListe` (src/core/qcm-liste.ts) et `erreursListe`
   (src/core/erreur-representation.ts), écrits AVANT l'implémentation d'après le contrat
   d'interface du fil principal et les critères 2, 7 et 9 de l'issue :
   - zéro coché est une réponse, corrigée comme une autre (critère 2) ;
   - la correction sépare les oublis (multiple non coché) des erreurs (non-multiple
     coché), une ligne par nombre en cause, dans l'ordre de la LISTE, avec sa preuve
     (critère 7) ;
   - le journal encadrant reçoit une entrée par nombre mal traité (critère 9).

   Deux sources d'exercices : des listes écrites à la main (cas exacts, nombres choisis
   pour qu'aucun quotient ni reste ne recoupe un autre nombre de la liste), puis des
   listes tirées de la leçon réelle avec des coches au hasard, dont oublis, erreurs et
   preuves sont recalculés ici par `%` et `Math.floor`, sans lire `correctes`.
   ============================================================ */
import { describe, it, expect } from 'vitest';
import { corrigerListe } from '../src/core/qcm-liste';
import { erreursListe } from '../src/core/erreur-representation';
import { getLessonById } from '../src/core/catalog';
import type { Exercise } from '../src/core/exercise';
import { rnd, withSeed } from '../src/core/utils';

type QcmMulti = Extract<Exercise, { type: 'qcmMulti' }>;

const espaces = (s: string): string => s.replace(/\s+/g, ' ').trim();
/** Espaces unifiés, milliers recollés, signes `=`, `×`, `+` entourés d'une espace. */
const aplatir = (s: string): string =>
	espaces(
		espaces(s)
			.replace(/(\d) (?=\d{3}(?!\d))/g, '$1')
			.replace(/\s*([=×+])\s*/g, ' $1 '),
	);
const mentionne = (texte: string, n: string): boolean =>
	new RegExp(`(?<!\\d)${n.replace(/\s+/g, '')}(?!\\d)`).test(aplatir(texte));

const OUBLIE = /^Oublié\s*:/;
const A_TORT = /^Coché à tort\s*:/;

/** Preuve attendue pour `n` divisé par `d`, calculée ici. */
function preuve(n: number, d: number): RegExp {
	const q = Math.floor(n / d);
	const r = n % d;
	return r === 0
		? new RegExp(`(?<!\\d)${n} = ${d} × ${q}(?!\\d)(?! \\+)`)
		: new RegExp(`(?<!\\d)${n} = ${d} × ${q} \\+ ${r}(?!\\d).*Il reste ${r}(?!\\d)`);
}

/* Multiples de 3 : 39, 87, 51. Quotients 7, 13, 17, 29, 33, 17 et restes 2, 1, 1 : aucun
   ne recoupe un nombre de la liste, donc « mentionne 39 » désigne bien 39. */
const LISTE_3: QcmMulti = {
	type: 'qcmMulti',
	question: 'Coche les multiples de 3.',
	propositions: ['23', '39', '52', '87', '100', '51'],
	correctes: ['39', '87', '51'],
	liste: {
		justifications: [
			"23 n'est pas un multiple de 3, car 23 = 3 × 7 + 2. Il reste 2.",
			'39 est un multiple de 3, car 39 = 3 × 13.',
			"52 n'est pas un multiple de 3, car 52 = 3 × 17 + 1. Il reste 1.",
			'87 est un multiple de 3, car 87 = 3 × 29.',
			"100 n'est pas un multiple de 3, car 100 = 3 × 33 + 1. Il reste 1.",
			'51 est un multiple de 3, car 51 = 3 × 17.',
		],
		bravo: 'Bravo, la liste est juste : les multiples de 3 sont 39, 87 et 51.',
		consignePapier: 'Entoure les multiples de 3. Il peut y en avoir plusieurs, un seul ou aucun.',
		corrigePapier: 'Multiples de 3 : 39, 87 et 51.',
	},
};

/* Aucun multiple de 5 (aucun nombre ne finit par 0 ni par 5), formulation diviseur. */
const LISTE_5_AUCUN: QcmMulti = {
	type: 'qcmMulti',
	question: 'Coche les nombres dont 5 est un diviseur.',
	propositions: ['12', '41', '98', '23', '76', '304'],
	correctes: [],
	liste: {
		justifications: [
			"5 n'est pas un diviseur de 12, car 12 = 5 × 2 + 2. Il reste 2. Il ne finit ni par 0 ni par 5.",
			"5 n'est pas un diviseur de 41, car 41 = 5 × 8 + 1. Il reste 1. Il ne finit ni par 0 ni par 5.",
			"5 n'est pas un diviseur de 98, car 98 = 5 × 19 + 3. Il reste 3. Il ne finit ni par 0 ni par 5.",
			"5 n'est pas un diviseur de 23, car 23 = 5 × 4 + 3. Il reste 3. Il ne finit ni par 0 ni par 5.",
			"5 n'est pas un diviseur de 76, car 76 = 5 × 15 + 1. Il reste 1. Il ne finit ni par 0 ni par 5.",
			"5 n'est pas un diviseur de 304, car 304 = 5 × 60 + 4. Il reste 4. Il ne finit ni par 0 ni par 5.",
		],
		bravo: "Bravo, aucun de ces nombres n'a 5 pour diviseur.",
		consignePapier:
			'Entoure les nombres dont 5 est un diviseur. Il peut y en avoir plusieurs, un seul ou aucun.',
		corrigePapier: "Aucun nombre de cette liste n'a 5 pour diviseur.",
	},
};

describe('corrigerListe — zéro coché est une réponse (critère 2)', () => {
	it('rien coché sur une liste à multiples : chaque multiple est un oubli, dans l’ordre de la liste', () => {
		const c = corrigerListe(LISTE_3, []);
		expect(c.juste).toBe(false);
		expect(c.oublis).toEqual(['39', '87', '51']);
		expect(c.erreurs).toEqual([]);
		expect(c.lignes).toHaveLength(3);
		c.lignes.forEach((l) => expect(espaces(l)).toMatch(OUBLIE));
	});

	it('rien coché sur une liste sans multiple : la liste est juste, aucune ligne', () => {
		const c = corrigerListe(LISTE_5_AUCUN, []);
		expect(c).toEqual({ juste: true, oublis: [], erreurs: [], lignes: [] });
	});

	it('cocher un nombre d’une liste sans multiple : une erreur, avec son reste', () => {
		const c = corrigerListe(LISTE_5_AUCUN, ['98']);
		expect(c.juste).toBe(false);
		expect(c.oublis).toEqual([]);
		expect(c.erreurs).toEqual(['98']);
		expect(c.lignes).toHaveLength(1);
		expect(espaces(c.lignes[0])).toMatch(A_TORT);
		expect(aplatir(c.lignes[0])).toMatch(preuve(98, 5));
	});
});

describe('corrigerListe — oublis et erreurs distingués (critère 7)', () => {
	it('exactement les multiples, cochés dans le désordre : juste, aucune ligne', () => {
		expect(corrigerListe(LISTE_3, ['51', '39', '87'])).toEqual({
			juste: true,
			oublis: [],
			erreurs: [],
			lignes: [],
		});
	});

	it('tout coché : chaque non-multiple est une erreur, aucun oubli', () => {
		const c = corrigerListe(LISTE_3, [...LISTE_3.propositions]);
		expect(c.juste).toBe(false);
		expect(c.oublis).toEqual([]);
		expect(c.erreurs).toEqual(['23', '52', '100']);
		expect(c.lignes.map((l) => A_TORT.test(espaces(l)))).toEqual([true, true, true]);
	});

	it('oublis et erreurs mêlés : une ligne par nombre en cause, dans l’ordre de la LISTE', () => {
		// Coché : 23 (à tort), 39 (bien), 100 (à tort). Oublié : 87, 51. 52 est bien laissé.
		// Ordre de la liste : 23, 87, 100, 51 — ni « oublis puis erreurs », ni l'inverse.
		const c = corrigerListe(LISTE_3, ['23', '39', '100']);
		expect(c.juste).toBe(false);
		expect(c.oublis).toEqual(['87', '51']);
		expect(c.erreurs).toEqual(['23', '100']);
		expect(c.lignes).toHaveLength(4);
		const attendu: [RegExp, number][] = [
			[A_TORT, 23],
			[OUBLIE, 87],
			[A_TORT, 100],
			[OUBLIE, 51],
		];
		attendu.forEach(([libelle, n], k) => {
			const l = c.lignes[k];
			expect(espaces(l), `ligne ${k}`).toMatch(libelle);
			expect(aplatir(l), `ligne ${k} : preuve de ${n}`).toMatch(preuve(n, 3));
		});
		// Aucun nombre bien traité dans les lignes.
		expect(c.lignes.some((l) => mentionne(l, '39') || mentionne(l, '52'))).toBe(false);
	});
});

describe('erreursListe — une entrée de journal par nombre mal traité (critère 9)', () => {
	it('liste juste : aucune entrée (avec ou sans multiple)', () => {
		expect(erreursListe(LISTE_3, ['39', '87', '51'])).toEqual([]);
		expect(erreursListe(LISTE_5_AUCUN, [])).toEqual([]);
	});

	it('quatre nombres mal traités : quatre entrées, une par nombre, jamais une pour toute la liste', () => {
		const entrees = erreursListe(LISTE_3, ['23', '39', '100']);
		expect(entrees).toHaveLength(4);
		const fautifs = ['23', '87', '100', '51'];
		const designes = entrees.map((e) =>
			fautifs.filter((n) => mentionne(e.donnee, n) && mentionne(e.attendue, n)),
		);
		// Chaque entrée désigne UN nombre (dans la réponse donnée ET l'attendue)…
		designes.forEach((d, k) =>
			expect(d, `entrée ${k} : ${JSON.stringify(entrees[k])}`).toHaveLength(1),
		);
		// … et chaque nombre mal traité a la sienne.
		expect(designes.map((d) => d[0]).sort()).toEqual([...fautifs].sort());
	});

	it('énoncé lisible hors de l’appli : la consigne et TOUS les nombres de la liste', () => {
		for (const e of erreursListe(LISTE_3, ['23', '39', '100'])) {
			expect(espaces(e.enonce)).toContain(espaces(LISTE_3.question).replace(/\.$/, ''));
			for (const p of LISTE_3.propositions)
				expect(mentionne(e.enonce, p), `${p} absent de « ${e.enonce} »`).toBe(true);
		}
	});

	it('réponse donnée et réponse attendue : non vides et différentes', () => {
		const entrees = [...erreursListe(LISTE_3, []), ...erreursListe(LISTE_5_AUCUN, ['76'])];
		expect(entrees).toHaveLength(4); // trois oublis, une erreur
		for (const e of entrees) {
			expect(e.donnee.trim()).not.toBe('');
			expect(e.attendue.trim()).not.toBe('');
			expect(espaces(e.donnee)).not.toBe(espaces(e.attendue));
		}
	});
});

describe('sur la leçon réelle — coches au hasard, attendus recalculés ici (critères 2, 7, 9)', () => {
	it('500 listes : juste, oublis, erreurs, lignes et journal concordent avec la divisibilité', () => {
		const lecon = getLessonById('math-multiples-2-3-5');
		if (!lecon) throw new Error('leçon math-multiples-2-3-5 absente du catalogue');
		const fautes: string[] = [];
		withSeed(8020, () => {
			for (let i = 0; i < 500; i++) {
				const ex = lecon.exerciseType.generate({ mode: 'coche', level: 'cm1' });
				if (ex.type !== 'qcmMulti') throw new Error(`tirage ${i} : type ${ex.type}`);
				const d = Number(/\d+/.exec(ex.question)?.[0]);
				// Une fois sur cinq, rien coché ; sinon chaque nombre a une chance sur deux.
				const cochees = rnd(0, 4) === 0 ? [] : ex.propositions.filter(() => rnd(0, 1) === 1);
				const ou = `tirage ${i} (${ex.question} ${ex.propositions.join(', ')} ; coché : ${cochees.join(', ') || 'rien'})`;
				const fautifs = ex.propositions
					.map((p) => {
						const n = Number(p.replace(/\s+/g, ''));
						const multiple = n % d === 0;
						const coche = cochees.includes(p);
						return {
							p,
							n,
							sorte: multiple && !coche ? 'oubli' : !multiple && coche ? 'erreur' : null,
						};
					})
					.filter((f) => f.sorte !== null);

				const c = corrigerListe(ex, cochees);
				if (c.juste !== (fautifs.length === 0)) fautes.push(`${ou} : juste = ${c.juste}`);
				const oublis = fautifs.filter((f) => f.sorte === 'oubli').map((f) => f.p);
				const erreurs = fautifs.filter((f) => f.sorte === 'erreur').map((f) => f.p);
				if (c.oublis.join('|') !== oublis.join('|'))
					fautes.push(`${ou} : oublis [${c.oublis.join(', ')}]`);
				if (c.erreurs.join('|') !== erreurs.join('|'))
					fautes.push(`${ou} : erreurs [${c.erreurs.join(', ')}]`);
				if (c.lignes.length !== fautifs.length) fautes.push(`${ou} : ${c.lignes.length} lignes`);
				else
					fautifs.forEach((f, k) => {
						const l = c.lignes[k];
						if (!(f.sorte === 'oubli' ? OUBLIE : A_TORT).test(espaces(l)))
							fautes.push(`${ou} : ligne ${k} « ${l} » devrait être un ${f.sorte}`);
						if (!preuve(f.n, d).test(aplatir(l)))
							fautes.push(`${ou} : ligne ${k} « ${l} » sans la preuve de ${f.n}`);
					});

				const entrees = erreursListe(ex, cochees);
				if (entrees.length !== fautifs.length)
					fautes.push(`${ou} : ${entrees.length} entrées de journal`);
				for (const e of entrees) {
					if (!espaces(e.enonce).includes(espaces(ex.question).replace(/\.$/, '')))
						fautes.push(`${ou} : énoncé sans la consigne « ${e.enonce} »`);
					for (const p of ex.propositions)
						if (!mentionne(e.enonce, p)) fautes.push(`${ou} : énoncé sans ${p}`);
					if (!e.donnee.trim() || !e.attendue.trim() || espaces(e.donnee) === espaces(e.attendue))
						fautes.push(`${ou} : réponses « ${e.donnee} » / « ${e.attendue} »`);
				}
				for (const f of fautifs) {
					if (!entrees.some((e) => mentionne(e.donnee, f.p) && mentionne(e.attendue, f.p)))
						fautes.push(`${ou} : aucune entrée pour ${f.p}`);
				}
			}
		});
		expect(fautes.length, `${fautes.length} faute(s) :\n${fautes.slice(0, 10).join('\n')}`).toBe(0);
	});
});
