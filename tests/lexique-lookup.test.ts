/* ============================================================
   #662 — lexique des formes du français (`src/data/francais/lexique-lookup.ts`), sur les
   VRAIES données générées depuis Grammalecte 7.7.
   ------------------------------------------------------------
   Tests écrits AVANT l'implémentation, depuis les critères gelés de l'issue (corps du
   22/12 ; critère 4 dans la version du commentaire du 22/12). Les formes citées ont été
   relevées dans le lexique Grammalecte 7.7 lui-même (lignes Flexion | Lemme | Étiquettes),
   pas dans un générateur :
   - « beau » mas sg (fréq. 8), « bel » mas sg (7), « belle » fem sg, « beaux » et « bels »
     mas pl, « belles » fem pl, tous `nom adj` ;
   - « chat »/« chats » `nom mas`, « chatte »/« chattes » `nom fem`, lemme chat ;
   - « livre »/« livres » `nom epi` ; « rose »/« roses » `nom adj epi` (homonymes fusionnés
     par Grammalecte : critère 4 révisé, ils ne sont PAS ambigus) ;
   - « fin » : `nom fem` (fin, fins) ET `nom adj mas` (fin, fine, fins, fines), plus `adv` ;
     « porte » et « ferme » : `nom fem` ET `adj epi` ;
   - « vieux » `nom adj mas inv` (singulier ET pluriel), « vieil » mas sg, « vieille »,
     « vieilles » ; « gris » `mas inv`, « grise », « grises » ;
   - « presqu’île »/« presqu’îles » `nom fem`, « aujourd’hui » `adv`, « l’ », « qu’ » :
     apostrophe typographique dans la source ;
   - « Paris » : `npr` (nom propre, exclu par le critère 1) ; « paris » : pluriel de pari ;
   - « Tim », « Léa », « Pierre », « Rose » : `prn` seulement ; « Dupont », « Rousseau » :
     `patr` seulement (noms propres aussi, critère 1) ; « pierre » `nom fem`, « rose »
     `nom adj epi` ; « Galilée » `prn mas inv` ET `nom fem inv`, « Hollande » `patr epi inv`
     ET `nom fem inv`.

   L'échec de chargement (critère 7) a son propre fichier, `lexique-echec-chargement.test.ts` :
   il remplace le module `shards` pour tout le fichier, alors que celui-ci lit le vrai.
   ============================================================ */
import { describe, expect, it } from 'vitest';
import {
	appartenance,
	formesNomAdj,
	normaliserForme,
	type FormesNomAdj,
} from '../src/data/francais/lexique-lookup';

/** Les formes d'un résultat `trouve` ; échoue lisiblement sinon. */
async function formesDe(mot: string): Promise<FormesNomAdj> {
	const r = await formesNomAdj(mot);
	if (r.statut !== 'trouve')
		throw new Error(`formesNomAdj(« ${mot} ») : ${r.statut}, attendu trouve`);
	return r.formes;
}

/* ---------- normaliserForme ---------- */

describe('normaliserForme — NFC, une seule apostrophe, bords nettoyés, et rien d’autre', () => {
	it('table du contrat (critère 2)', () => {
		const cas: [entree: string, attendu: string][] = [
			// NFC : « e » + accent combinant devient « é » précomposé.
			['e\u0301te\u0301', '\u00e9t\u00e9'],
			['grand-me\u0300re', 'grand-m\u00e8re'],
			// Les trois apostrophes typographiques deviennent l'apostrophe droite.
			['aujourd\u2019hui', "aujourd'hui"],
			['aujourd\u2018hui', "aujourd'hui"],
			['aujourd\u02BChui', "aujourd'hui"],
			["aujourd'hui", "aujourd'hui"],
			['l\u2019', "l'"],
			// Espaces de bord retirées.
			['  vertes  ', 'vertes'],
			[' mangeait', 'mangeait'],
			// Ni la casse ni les ligatures ne sont touchées : la comparaison reste exacte.
			['Paris', 'Paris'],
			['ÉCOLE', 'ÉCOLE'],
			['cœur', 'cœur'],
			['coeur', 'coeur'],
			['œuvre', 'œuvre'],
		];
		for (const [entree, attendu] of cas) expect(normaliserForme(entree), entree).toBe(attendu);
	});
});

/* ---------- appartenance ---------- */

describe('appartenance — critère 1 : toute forme du lexique, noms propres exceptés', () => {
	it('noms, adjectifs, mots invariables, verbes conjugués, orthographes traditionnelle et rectifiée', async () => {
		for (const mot of [
			'mangeait', // verbe, imparfait
			'vertes', // adjectif fléchi
			'parce', // mot grammatical (locution)
			'ognon', // orthographe rectifiée
			'oignon', // orthographe traditionnelle
			'aujourd\u2019hui', // apostrophe telle que dans la source
			'presqu\u2019île',
			'peut-être',
			'c\u2019est-à-dire',
			'grand-mère',
			'cœur',
			'l\u2019',
			'qu\u2019',
			'paris', // pluriel de « pari » : présent, contrairement au nom propre
		])
			expect(await appartenance(mot), mot).toBe('connu');
	});

	it('absents : « coeur » (sans ligature), « dis-moi », « Paris » (nom propre)', async () => {
		for (const mot of ['coeur', 'dis-moi', 'Paris'])
			expect(await appartenance(mot), mot).toBe('absent');
	});

	// Critère 1 : un prénom (`prn`) ou un patronyme (`patr`) est un nom propre comme un `npr`.
	it('absents : prénoms « Tim », « Léa », « Pierre », « Rose » ; patronymes « Dupont », « Rousseau »', async () => {
		for (const mot of ['Tim', 'Léa', 'Pierre', 'Rose', 'Dupont', 'Rousseau'])
			expect.soft(await appartenance(mot), mot).toBe('absent');
	});

	// Critère 1, garde-fou : exclure les noms propres ne doit pas emporter le nom commun.
	it('connus : noms communs homographes d’un prénom ou d’un patronyme', async () => {
		for (const mot of [
			'rose', // `nom adj epi`, homographe du prénom « Rose »
			'pierre', // `nom fem`, homographe du prénom « Pierre »
			'Galilée', // même forme exacte : `prn mas inv` ET `nom fem inv` (la région)
			'Hollande', // même forme exacte : `patr epi inv` ET `nom fem inv` (la région)
		])
			expect(await appartenance(mot), mot).toBe('connu');
	});
});

describe('appartenance — critère 2 : comparaison exacte après normalisation', () => {
	it('les apostrophes droite et typographiques comptent pour une', async () => {
		for (const mot of [
			"aujourd'hui",
			'aujourd\u2019hui',
			'aujourd\u2018hui',
			'aujourd\u02BChui',
			"presqu'île",
			"c'est-à-dire",
			"l'",
			"qu'",
		])
			expect(await appartenance(mot), mot).toBe('connu');
	});

	it('NFD et espaces de bord ne font pas manquer un mot présent', async () => {
		expect(await appartenance('grand-me\u0300re')).toBe('connu');
		expect(await appartenance('  vertes ')).toBe('connu');
	});

	it('ni la casse ni la ligature ne sont repliées', async () => {
		expect(await appartenance('coeur')).toBe('absent');
		expect(await appartenance('Mangeait')).toBe('absent');
		expect(await appartenance('VERTES')).toBe('absent');
	});

	it('une saisie vide n’est pas un mot du lexique (absent, pas « inconnu »)', async () => {
		// Le lexique a bien été consulté : rien ne permet de dire qu'il est indisponible.
		expect(await appartenance('')).toBe('absent');
		expect(await appartenance('   ')).toBe('absent');
	});
});

/* ---------- formesNomAdj ---------- */

describe('formesNomAdj — critère 3 : les quatre cases depuis n’importe quelle forme', () => {
	it('« belles » rend beau (puis bel), belle, beaux, belles', async () => {
		const f = await formesDe('belles');
		expect(f.ms[0]).toBe('beau'); // le plus fréquent d'abord (8 contre 7)
		expect(f.ms).toContain('bel');
		expect(f.fs[0]).toBe('belle');
		expect(f.mp[0]).toBe('beaux'); // devant « bels », plus rare
		expect(f.fp[0]).toBe('belles');
	});

	it('même réponse depuis « bel », « beaux » et la forme rare « bels »', async () => {
		const ref = await formesDe('belles');
		for (const mot of ['bel', 'beaux', 'bels', 'beau', 'belle'])
			expect(await formesDe(mot), mot).toEqual(ref);
	});

	it('« chatte » rend chat / chatte / chats / chattes (mas et fem d’un même nom)', async () => {
		const attendu = { ms: ['chat'], fs: ['chatte'], mp: ['chats'], fp: ['chattes'] };
		expect(await formesDe('chatte')).toEqual(attendu);
		expect(await formesDe('chats')).toEqual(attendu);
	});

	it('« vert » rend vert / verte / verts / vertes', async () => {
		expect(await formesDe('vert')).toEqual({
			ms: ['vert'],
			fs: ['verte'],
			mp: ['verts'],
			fp: ['vertes'],
		});
	});

	it('épicènes : « livre » et « rose » ont la même forme dans les deux genres', async () => {
		expect(await formesDe('livre')).toEqual({
			ms: ['livre'],
			fs: ['livre'],
			mp: ['livres'],
			fp: ['livres'],
		});
		expect(await formesDe('roses')).toEqual({
			ms: ['rose'],
			fs: ['rose'],
			mp: ['roses'],
			fp: ['roses'],
		});
	});

	it('`inv` vaut singulier ET pluriel : « vieux », « gris »', async () => {
		const vieux = await formesDe('vieil');
		expect([...vieux.ms].sort()).toEqual(['vieil', 'vieux']); // fréquences égales : ordre libre
		expect(vieux.mp).toEqual(['vieux']);
		expect(vieux.fs).toEqual(['vieille']);
		expect(vieux.fp).toEqual(['vieilles']);
		expect(await formesDe('grises')).toEqual({
			ms: ['gris'],
			fs: ['grise'],
			mp: ['gris'],
			fp: ['grises'],
		});
	});

	it('une case sans forme vaut [] ; les formes rendues portent l’apostrophe droite', async () => {
		const attendu = { ms: [], fs: ["presqu'île"], mp: [], fp: ["presqu'îles"] };
		expect(await formesDe('presqu\u2019île')).toEqual(attendu);
		expect(await formesDe("presqu'îles")).toEqual(attendu);
		expect(await formesDe('cœur')).toEqual({ ms: ['cœur'], fs: [], mp: ['cœurs'], fp: [] });
	});
});

describe('formesNomAdj — critère 4 (révisé le 22/12) : ambigu seulement si les formes diffèrent', () => {
	it('« fin », « fins », « porte », « portes », « ferme » sont ambiguës', async () => {
		for (const mot of ['fin', 'fins', 'porte', 'portes', 'ferme'])
			expect(await formesNomAdj(mot), mot).toEqual({ statut: 'ambigu' });
	});

	it('« belles », « chatte », « vert » ne le sont pas, ni « fine » (un seul des deux « fin »)', async () => {
		for (const mot of ['belles', 'chatte', 'vert', 'fine', 'fines'])
			expect((await formesNomAdj(mot)).statut, mot).toBe('trouve');
	});

	it('une forme aussi verbale reste trouvée : « livre » (livrer), « marche » (marcher)', async () => {
		expect((await formesNomAdj('livre')).statut).toBe('trouve');
		expect(await formesDe('marche')).toEqual({
			ms: [],
			fs: ['marche'],
			mp: [],
			fp: ['marches'],
		});
	});
});

describe('formesNomAdj — aucune : absente du lexique, ou ni nom ni adjectif', () => {
	it('« mangeait » (verbe), « parce », « aujourd’hui » (connus, sans tableau)', async () => {
		for (const mot of ['mangeait', 'parce', 'aujourd\u2019hui'])
			expect(await formesNomAdj(mot), mot).toEqual({ statut: 'aucune' });
	});

	it('« coeur », « Paris », saisie vide (absents)', async () => {
		for (const mot of ['coeur', 'Paris', ''])
			expect(await formesNomAdj(mot), mot).toEqual({ statut: 'aucune' });
	});
});
