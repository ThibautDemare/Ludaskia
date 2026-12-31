/* ============================================================
   Helpers de `src/core/utils.ts` — logique pure.
   ============================================================ */
import { describe, it, expect } from 'vitest';
import {
	cleRecherche,
	cloreParPoint,
	elisionDe,
	normalizeText,
	pointFinal,
	repartirAuPlusFort,
} from '../src/core/utils';

/* Règle « tranchée une fois, testée une fois » : l'élision de « de » → « d' » est un helper
   PARTAGÉ (données, géométrie…). Attendus dérivés de la règle linguistique (élision devant
   une voyelle), et du comportement RÉEL du helper là où la règle française est plus large. */
describe('elisionDe', () => {
	it("initiale vocalique simple (a/e/i/o/u) → « d'… »", () => {
		expect(elisionDe('avions')).toBe("d'avions");
		expect(elisionDe('escargots')).toBe("d'escargots");
		expect(elisionDe('images')).toBe("d'images");
		expect(elisionDe('oranges')).toBe("d'oranges");
		expect(elisionDe('unités')).toBe("d'unités");
	});

	it("initiale vocalique ACCENTUÉE (é/è/ê/â/î) → « d'… »", () => {
		expect(elisionDe('élèves')).toBe("d'élèves");
		expect(elisionDe('êtres')).toBe("d'êtres");
		expect(elisionDe('ânes')).toBe("d'ânes");
		expect(elisionDe('îles')).toBe("d'îles");
		expect(elisionDe('arêtes')).toBe("d'arêtes");
	});

	it('initiale consonantique → « de … »', () => {
		expect(elisionDe('billes')).toBe('de billes');
		expect(elisionDe('cartes')).toBe('de cartes');
		expect(elisionDe('crabes')).toBe('de crabes');
		expect(elisionDe('bandes dessinées')).toBe('de bandes dessinées');
	});

	it("« y » n'est PAS élidé (semi-voyelle, traitée comme consonantique) → « de … »", () => {
		expect(elisionDe('yaourts')).toBe('de yaourts');
		expect(elisionDe('yeux')).toBe('de yeux');
	});

	it("« h » n'est PAS élidé (choix assumé : aspiré/muet ambigu) → « de … »", () => {
		expect(elisionDe('hiboux')).toBe('de hiboux');
		expect(elisionDe('haricots')).toBe('de haricots');
	});

	it('MAJUSCULE initiale : le flag `i` de la regex élide aussi une voyelle capitale', () => {
		// Comportement RÉEL verrouillé. En usage courant, les objets des banques sont en
		// minuscules → ce chemin est dormant, mais le helper est désormais général.
		expect(elisionDe('Images')).toBe("d'Images");
		expect(elisionDe('Oranges')).toBe("d'Oranges");
		expect(elisionDe('Billes')).toBe('de Billes');
	});

	it("ligatures « œ » / « æ » : élidées → « d'… » (forme française correcte)", () => {
		// La classe inclut désormais œ (U+0153) et æ (U+00E6) : « d'œufs », « d'ægagropiles ».
		expect(elisionDe('œufs')).toBe("d'œufs");
		expect(elisionDe('ægagropiles')).toBe("d'ægagropiles");
	});
});

/* ============================================================
   cleRecherche — clé de RECHERCHE d'un texte libre (#496, #556).
   ------------------------------------------------------------
   Partagée depuis #556 par la banque de mots et le sélecteur de leçon : deux copies
   divergeraient. Attendus dérivés du besoin d'usage (« sur un clavier tactile, taper
   `etre` doit trouver `être` et `geometrie` doit trouver `Géométrie` »), pas de la suite
   d'appels qui les produit. La règle CONTRAIRE — exiger les accents — vaut pour la
   correction des réponses (`normalizeText`) : les deux ne doivent surtout pas fusionner.
   ============================================================ */
describe('cleRecherche', () => {
	it('la casse est indifférente', () => {
		expect(cleRecherche('GÉOMÉTRIE')).toBe(cleRecherche('géométrie'));
		expect(cleRecherche('GeOmEtRiE')).toBe('geometrie');
		expect(cleRecherche('École')).toBe('ecole');
	});

	it('les accents tombent (é/è/ê/ë/î/ô/û/ç)', () => {
		expect(cleRecherche('être')).toBe('etre');
		expect(cleRecherche('Noël')).toBe('noel');
		expect(cleRecherche('français')).toBe('francais');
		expect(cleRecherche('août')).toBe('aout');
		expect(cleRecherche('problème')).toBe('probleme');
	});

	it('les ligatures se déplient (NFD ne les décompose pas)', () => {
		expect(cleRecherche('cœur')).toBe('coeur');
		expect(cleRecherche('ex æquo')).toBe('ex aequo');
		// Les deux graphies d'un même mot se rejoignent : c'est le but côté RECHERCHE.
		expect(cleRecherche('cœur')).toBe(cleRecherche('coeur'));
	});

	it('les espaces sont normalisés (bords rognés, suite d’espaces réduite)', () => {
		expect(cleRecherche('  Deux   mots  ')).toBe('deux mots');
	});

	it('chaîne vide ou toute blanche → clé vide (l’appelant y lit « aucun filtre »)', () => {
		expect(cleRecherche('')).toBe('');
		expect(cleRecherche('   ')).toBe('');
		expect(cleRecherche('\n\t ')).toBe('');
	});

	it('apostrophe, trait d’union, chiffres et ponctuation sont CONSERVÉS', () => {
		// Apostrophe droite (choix acté du projet) : la clé ne doit pas la manger, sans quoi
		// « l'heure » ne se chercherait plus comme il s'écrit.
		expect(cleRecherche("L'heure")).toBe("l'heure");
		expect(cleRecherche('Ajouter 9, 19...')).toBe('ajouter 9, 19...');
		expect(cleRecherche('× 10, × 100')).toBe('× 10, × 100');
		expect(cleRecherche('demi-droite')).toBe('demi-droite');
	});

	it('idempotente : re-normaliser une clé ne la change plus', () => {
		for (const s of ['Géométrie', "  L'ÉTÉ  ", 'ex æquo', ''])
			expect(cleRecherche(cleRecherche(s))).toBe(cleRecherche(s));
	});

	it('à NE PAS confondre avec normalizeText, qui EXIGE les accents (correction)', () => {
		expect(normalizeText('été')).toBe('été'); // la correction distingue « ete » de « été »
		expect(cleRecherche('été')).toBe('ete'); // la recherche, non — et c'est voulu
		expect(cleRecherche('cote')).toBe(cleRecherche('côté'));
	});
});

/* Correction C1 (#760) : « La bonne réponse était On obtient 6.. ». Le verdict clôt la
   réponse par un point ; une réponse qui est déjà une phrase finie ne doit pas en recevoir
   un second. Attendus tirés de la typographie française, pas du code : on ne double pas une
   ponctuation finale (. ! ? …), et le point d'une citation qui finit la phrase reste dans
   les guillemets. Choix tranchés ici (le fichier de corrections ne les fixe pas) :
   - les blancs de fin (insécables comprises) sont retirés avant de juger ;
   - une chaîne vide, ou faite de blancs, donne '' (pas de point orphelin) ;
   - une citation finie par une ponctuation, puis « » », est close telle quelle. */
describe('cloreParPoint (correction C1)', () => {
	const NBSP = '\u00A0';
	const FINE = '\u202F';

	it('ajoute le point à une réponse sans ponctuation finale', () => {
		expect(cloreParPoint('Probable')).toBe('Probable.');
		expect(cloreParPoint('12')).toBe('12.');
		expect(cloreParPoint('3,5')).toBe('3,5.');
		expect(cloreParPoint(`12${NBSP}€`)).toBe(`12${NBSP}€.`);
	});

	it.each([
		['un point', 'On obtient 6.'],
		['l’égalité des chances', 'Les deux ont autant de chances.'],
		['un point d’exclamation', `Quel temps${NBSP}!`],
		['un point d’interrogation (insécable)', `Vraiment${NBSP}?`],
		['un point d’interrogation (insécable fine)', `Vraiment${FINE}?`],
		['un point d’interrogation collé', 'Vraiment?'],
		['des points de suspension (un caractère)', 'Et puis…'],
		['des points de suspension (trois points)', 'Et puis...'],
	])('ne double pas %s', (_n, s) => {
		expect(cloreParPoint(s)).toBe(s);
	});

	it('retire les blancs de fin avant de juger, insécables comprises', () => {
		expect(cloreParPoint('Probable  ')).toBe('Probable.');
		expect(cloreParPoint('On obtient 6. ')).toBe('On obtient 6.');
		expect(cloreParPoint(`On obtient 6.${NBSP}`)).toBe('On obtient 6.');
		expect(cloreParPoint('Probable\n')).toBe('Probable.');
	});

	it('chaîne vide ou faite de blancs : rien (pas de point orphelin)', () => {
		expect(cloreParPoint('')).toBe('');
		expect(cloreParPoint('   ')).toBe('');
		expect(cloreParPoint(NBSP)).toBe('');
	});

	it('citation finale : le point déjà dans les guillemets suffit ; sans ponctuation, le point vient après « » »', () => {
		expect(cloreParPoint(`Il a dit${NBSP}: «${NBSP}oui.${NBSP}»`)).toBe(
			`Il a dit${NBSP}: «${NBSP}oui.${NBSP}»`,
		);
		expect(cloreParPoint('Il a dit : « Vraiment ? »')).toBe('Il a dit : « Vraiment ? »');
		expect(cloreParPoint(`Le mot «${NBSP}chat${NBSP}»`)).toBe(`Le mot «${NBSP}chat${NBSP}».`);
	});

	it('un point AU MILIEU ne compte pas : seule la fin décide', () => {
		expect(cloreParPoint('3.5 cm')).toBe('3.5 cm.');
		expect(cloreParPoint('Oui. Non')).toBe('Oui. Non.');
		expect(cloreParPoint('« Oui. » ou non')).toBe('« Oui. » ou non.');
	});

	it('idempotente, et ne touche pas au reste du texte', () => {
		for (const s of ['Probable', 'On obtient 6.', 'Vraiment ?', 'Le mot « chat »', '', 'x  ']) {
			const une = cloreParPoint(s);
			expect(cloreParPoint(une), s).toBe(une);
			expect(une.startsWith(s.trimEnd()), s).toBe(true);
		}
	});
});

/* `pointFinal` (#760) : le point que `cloreParPoint` ajouterait, pour les appelants qui
   balisent la réponse à part (« <strong>On obtient 6.</strong> ») et ne peuvent donc pas
   clore la chaîne elle-même. Ce qui doit tenir : coller `pointFinal(s)` derrière la
   réponse sans ses blancs de fin redonne EXACTEMENT la phrase close, ni plus ni moins. */
describe('pointFinal (#760)', () => {
	const NBSP = '\u00A0';
	const FINE = '\u202F';

	it('« . » derrière une réponse sans ponctuation finale', () => {
		expect(pointFinal('Probable')).toBe('.');
		expect(pointFinal('12')).toBe('.');
		expect(pointFinal(`12${NBSP}€`)).toBe('.');
	});

	it.each([
		['un point', 'On obtient 6.'],
		['un point d’exclamation', `Quel temps${NBSP}!`],
		['un point d’interrogation', `Vraiment${FINE}?`],
		['des points de suspension', 'Et puis…'],
		['trois points', 'Et puis...'],
	])('rien derrière %s', (_n, s) => {
		expect(pointFinal(s)).toBe('');
	});

	it('blancs de fin : jugés sur la réponse sans eux (insécables comprises)', () => {
		expect(pointFinal('Probable  ')).toBe('.');
		expect(pointFinal(`Probable${NBSP}`)).toBe('.');
		expect(pointFinal('On obtient 6. ')).toBe('');
		expect(pointFinal(`On obtient 6.${NBSP}`)).toBe('');
		expect(pointFinal(`Vraiment${NBSP}?${NBSP}\n`)).toBe('');
	});

	it('citation finale : rien si la ponctuation est dans les guillemets, « . » sinon', () => {
		expect(pointFinal(`Il a dit${NBSP}: «${NBSP}oui.${NBSP}»`)).toBe('');
		expect(pointFinal('Il a dit : « Vraiment ? »')).toBe('');
		expect(pointFinal(`Le mot «${NBSP}chat${NBSP}»`)).toBe('.');
		expect(pointFinal('« Oui. » ou non')).toBe('.');
	});

	it('chaîne vide, ou faite de blancs : rien (pas de point orphelin)', () => {
		expect(pointFinal('')).toBe('');
		expect(pointFinal('   ')).toBe('');
		expect(pointFinal(NBSP)).toBe('');
	});

	it('la réponse sans ses blancs de fin, puis pointFinal, redonne la phrase close', () => {
		const corpus = [
			'Probable',
			'Probable  ',
			'On obtient 6.',
			'On obtient 6. ',
			`On obtient 6.${NBSP}`,
			'Les deux ont autant de chances.',
			`Vraiment${NBSP}?`,
			'Et puis…',
			'Et puis...',
			`«${NBSP}oui.${NBSP}»`,
			`Le mot «${NBSP}chat${NBSP}»`,
			'3.5 cm',
			'',
			'   ',
		];
		for (const s of corpus) {
			expect(['.', ''], JSON.stringify(s)).toContain(pointFinal(s));
			expect(`${s.trimEnd()}${pointFinal(s)}`, JSON.stringify(s)).toBe(cloreParPoint(s));
		}
	});
});

/* Correction C2 (#760) : un seul algorithme de répartition des séries, « au plus fort
   reste ». Attendus calculés à la main (quotas n × poids / somme, partie entière, puis le
   reste aux plus forts restes ; à reste égal, l'ordre du tableau départage). */
describe('repartirAuPlusFort (correction C2)', () => {
	const VECTEURS: number[][] = [
		[5, 3, 2],
		[4, 3, 3],
		[1, 1, 1],
		[2, 1],
		[1],
		[7, 0, 3],
		[1, 2, 3, 4],
	];

	it('de 0 à 40 : autant de parts que de poids, la somme fait n, chaque part à moins de 1 de son quota', () => {
		for (const poids of VECTEURS) {
			const total = poids.reduce((a, b) => a + b, 0);
			for (let n = 0; n <= 40; n++) {
				const parts: number[] = repartirAuPlusFort(n, poids);
				const ou = `n = ${n}, poids ${poids.join('/')}`;
				expect(parts, ou).toHaveLength(poids.length);
				expect(
					parts.reduce((a, b) => a + b, 0),
					ou,
				).toBe(n);
				parts.forEach((x, i) => {
					expect(Number.isInteger(x) && x >= 0, `${ou} : part ${x}`).toBe(true);
					expect(Math.abs(x - (n * poids[i]) / total), ou).toBeLessThan(1);
				});
			}
		}
	});

	it('à reste égal, l’ordre du tableau départage', () => {
		expect(repartirAuPlusFort(1, [1, 1, 1])).toEqual([1, 0, 0]);
		expect(repartirAuPlusFort(2, [1, 1, 1])).toEqual([1, 1, 0]);
		expect(repartirAuPlusFort(1, [1, 1])).toEqual([1, 0]);
		// Quotas 0,5 / 0,5 / 1 : l'unité restante va au PREMIER des deux restes égaux.
		expect(repartirAuPlusFort(2, [1, 1, 2])).toEqual([1, 0, 1]);
	});

	it('le reste va au plus fort reste, pas au premier poids', () => {
		// Quotas 2 / 1,2 / 0,8 : l'unité restante va au troisième (0,8), pas au premier.
		expect(repartirAuPlusFort(4, [5, 3, 2])).toEqual([2, 1, 1]);
		// Quotas 0 / 0,5 / 0,5 : un poids nul ne prend jamais l'unité restante.
		expect(repartirAuPlusFort(1, [0, 1, 1])).toEqual([0, 1, 0]);
	});

	it('n = 0 : que des zéros', () => {
		expect(repartirAuPlusFort(0, [5, 3, 2])).toEqual([0, 0, 0]);
		expect(repartirAuPlusFort(0, [1])).toEqual([0]);
	});

	it('un poids nul reçoit 0', () => {
		expect(repartirAuPlusFort(5, [0, 1])).toEqual([0, 5]);
		expect(repartirAuPlusFort(3, [1, 0, 1])).toEqual([2, 0, 1]);
		for (let n = 0; n <= 40; n++) expect(repartirAuPlusFort(n, [7, 0, 3])[1], `n = ${n}`).toBe(0);
	});

	it('ne dépend que des proportions, et ne modifie pas le tableau des poids', () => {
		const poids = Object.freeze([10, 6, 4]);
		for (let n = 0; n <= 40; n++)
			expect(repartirAuPlusFort(n, poids), `n = ${n}`).toEqual(repartirAuPlusFort(n, [5, 3, 2]));
		expect(poids).toEqual([10, 6, 4]);
	});

	it('tableaux du contrat, probabilités : poids [classement 5, comparaison 3, issues 2]', () => {
		const contrat: [number, number[]][] = [
			[1, [1, 0, 0]],
			[2, [1, 1, 0]],
			[3, [1, 1, 1]],
			[4, [2, 1, 1]],
			[5, [3, 1, 1]],
			[8, [4, 2, 2]],
			[10, [5, 3, 2]],
			[40, [20, 12, 8]],
		];
		for (const [n, attendu] of contrat)
			expect(repartirAuPlusFort(n, [5, 3, 2]), `série de ${n}`).toEqual(attendu);
	});

	it('tableaux du contrat, dénombrement : poids [contrainte 4, optimisation 3, simple 3]', () => {
		const contrat: [number, number[]][] = [
			[3, [1, 1, 1]],
			[8, [3, 3, 2]],
			[10, [4, 3, 3]],
			[40, [16, 12, 12]],
		];
		for (const [n, attendu] of contrat)
			expect(repartirAuPlusFort(n, [4, 3, 3]), `série de ${n}`).toEqual(attendu);
	});
});

/* Chemin d'erreur de `repartirAuPlusFort`. Des entrées qu'on ne sait pas répartir font
   LEVER plutôt que rendre des parts fausses en silence ; décision du 31/12 (#760) :
   - les poids sont validés AVANT le cas n = 0 : un poids négatif, non entier, NaN ou
     infini lève toujours, même pour une série vide (une table de poids fausse ne doit pas
     attendre la première série non vide pour se montrer) ;
   - une somme nulle (ou un tableau vide) ne lève que si n > 0 : rien à répartir, rien de
     faux ;
   - n doit être un entier positif ou nul : négatif, non entier, NaN ou infini lève
     (aujourd'hui `n = 2.5` avec [1, 1] rend [2, 1], de somme 3).
   Une série vide (n = 0) avec des poids valides rend des zéros, sans lever. */
describe('repartirAuPlusFort : entrées invalides', () => {
	it.each([
		['un poids négatif', 3, [5, -1, 2]],
		['un poids non entier', 1, [0.5, 0.5]],
		['un poids non entier parmi des entiers', 4, [2.5, 1]],
		['un poids NaN', 2, [Number.NaN, 1]],
		['un poids infini', 2, [Number.POSITIVE_INFINITY, 1]],
		['des poids tous nuls', 1, [0, 0, 0]],
		['aucun poids', 1, []],
	])('n > 0 : lève sur %s (n = %i)', (_n, n, poids) => {
		expect(() => repartirAuPlusFort(n, poids)).toThrow();
	});

	it.each([
		['un poids négatif', [5, -1, 2]],
		['un poids non entier', [0.5, 0.5]],
		['un poids NaN', [Number.NaN, 1]],
		['un poids infini', [1, Number.POSITIVE_INFINITY]],
	])('n = 0 : les poids sont validés quand même, lève sur %s', (_n, poids) => {
		expect(() => repartirAuPlusFort(0, poids)).toThrow();
	});

	it.each([
		['négatif', -1],
		['très négatif', -3],
		['non entier', 2.5],
		['non entier, plus petit que 1', 0.5],
		['NaN', Number.NaN],
		['infini', Number.POSITIVE_INFINITY],
		['infini négatif', Number.NEGATIVE_INFINITY],
	])('n %s : lève (n = %s)', (_n, n) => {
		expect(() => repartirAuPlusFort(n, [5, 3, 2])).toThrow();
	});

	it('n négatif lève aussi avec des poids tous nuls ou sans poids', () => {
		expect(() => repartirAuPlusFort(-3, [0, 0])).toThrow();
		expect(() => repartirAuPlusFort(-1, [])).toThrow();
	});

	it('série vide (n = 0) avec des poids valides : des zéros, sans lever, y compris tous nuls ou sans poids', () => {
		expect(repartirAuPlusFort(0, [5, 3, 2])).toEqual([0, 0, 0]);
		expect(repartirAuPlusFort(0, [0, 3, 1])).toEqual([0, 0, 0]);
		expect(repartirAuPlusFort(0, [0, 0])).toEqual([0, 0]);
		expect(repartirAuPlusFort(0, [])).toEqual([]);
	});

	it('un poids nul parmi d’autres n’est pas une erreur', () => {
		expect(() => repartirAuPlusFort(4, [0, 3, 1])).not.toThrow();
		expect(repartirAuPlusFort(4, [0, 3, 1])).toEqual([0, 3, 1]);
	});
});
