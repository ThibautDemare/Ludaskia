/* ============================================================
   Dictée de texte (#719) — CIBLES d'une leçon, verbes résolus
   (`src/core/orthographe/dictee-cibles.ts`).
   ------------------------------------------------------------
   Attendus dérivés des critères de l'issue et de la conjugaison, jamais de
   l'implémentation :
     - critère 3 : un verbe paramétré = UNE cible ; ses formes admises sont
       celles des couples pronom × temps DEMANDÉS, et seulement elles (« manger »,
       je + nous au présent → « mange », « mangeons », pas « manges ») ; un verbe
       inconnu du lexique retombe sur son infinitif ; les formes fléchies déclarées
       d'un mot sont reprises ;
     - critère 23 [négatif] : lire une leçon pour la dictée ne crée RIEN en banque
       ni dans l'index de dédup, même pour une leçon prédéfinie jamais jouée —
       contrairement à `motsDeLecon`, qui matérialise.
   Le lexique (Grammalecte) est chargé pour de vrai, comme dans `orthographe.test.ts`.
   Indices de pronoms : 0 je, 1 tu, 2 il, 3 nous, 4 vous, 5 ils.
   ============================================================ */
import { beforeEach, describe, expect, it } from 'vitest';
import { setOnDataWrite } from '../src/core/storage';
import { initProfiles, touchActiveProfile } from '../src/core/profiles';
import { emptyOrthoState, createListe } from '../src/core/orthographe/store';
import {
	ciblesDeListe,
	ciblesDeLecon,
	listePromptDeLecon,
} from '../src/core/orthographe/dictee-cibles';
import { motsDeLecon } from '../src/core/orthographe/lessons';
import { ORTHO_PREDEF } from '../src/data/francais/orthographe';
import type { CibleTexte } from '../src/core/orthographe/dictee-texte';
import type { MotInput, OrthoState, VerbeConfig } from '../src/core/orthographe/types';

beforeEach(() => {
	localStorage.clear();
	setOnDataWrite(touchActiveProfile);
	initProfiles();
});

/* ---------- Données ---------- */

const MANGER_JE_NOUS: VerbeConfig = {
	kind: 'verbe',
	infinitif: 'manger',
	pronoms: [0, 3],
	temps: ['present'],
};
const INCONNU: VerbeConfig = {
	kind: 'verbe',
	infinitif: 'zorgluber',
	pronoms: [0, 1, 2],
	temps: ['present'],
};
const MOTS: MotInput[] = [
	{ mot: 'vert', commeDans: 'un pull vert', homophone: true },
	{
		mot: 'petit',
		formes: { mascSing: 'petit', femSing: 'petite', mascPlur: 'petits', femPlur: 'petites' },
	},
	{ mot: 'toujours' },
];

/* ---------- Outils ---------- */

/** Empreinte de ce qu'une lecture ne doit JAMAIS modifier (critère 23). */
const empreinteBanque = (s: OrthoState) =>
	JSON.stringify({ banque: s.banque, index: s.motIdParForme });

function cibleDe(cibles: readonly CibleTexte[], libelle: string): CibleTexte {
	const c = cibles.find((x) => x.libelle === libelle);
	if (!c) throw new Error('cible absente : ' + libelle);
	return c;
}

const trie = (formes: readonly string[]) => [...formes].sort();

/* ============================================================
   Critère 3 — formes admises par cible
   ============================================================ */
describe('critère 3 — ciblesDeListe : formes admises d’un verbe, d’un mot à formes fléchies', () => {
	it('un verbe = UNE cible ; « manger » je + nous au présent admet « mange » et « mangeons », rien d’autre', async () => {
		const cibles = await ciblesDeListe([], [MANGER_JE_NOUS]);

		expect(cibles).toHaveLength(1);
		expect(cibles[0].libelle).toBe('manger');
		expect(trie(cibles[0].formes)).toEqual(['mange', 'mangeons']);
		for (const nonDemandee of ['manges', 'mangez', 'mangent', 'manger'])
			expect(cibles[0].formes, nonDemandee).not.toContain(nonDemandee);
	});

	it('deux pronoms qui partagent la même forme (je, il → « mange ») : une seule forme, sans doublon', async () => {
		const [cible] = await ciblesDeListe([], [{ ...MANGER_JE_NOUS, pronoms: [0, 2] }]);
		expect(cible.formes).toEqual(['mange']);
	});

	it('verbe absent du lexique : sa seule forme admise est l’infinitif', async () => {
		const [cible] = await ciblesDeListe([], [INCONNU]);
		expect(cible).toEqual({ libelle: 'zorgluber', formes: ['zorgluber'] });
	});

	it('mot à formes fléchies déclarées : les quatre formes sont admises, chacune une fois', async () => {
		const [cible] = await ciblesDeListe([MOTS[1]]);
		expect(cible.libelle).toBe('petit');
		expect(trie(cible.formes)).toEqual(['petit', 'petite', 'petites', 'petits']);
	});

	it('mot simple : sa forme seule ; ligne vide d’une saisie en cours : aucune cible', async () => {
		const cibles = await ciblesDeListe([{ mot: 'toujours' }, { mot: '   ' }]);
		expect(cibles).toEqual([{ libelle: 'toujours', formes: ['toujours'] }]);
	});
});

/* ============================================================
   ciblesDeLecon — liste du profil, leçon prédéfinie, id inconnu
   ============================================================ */
describe('ciblesDeLecon — par id de leçon', () => {
	it('liste du profil : une cible par mot et une par verbe, verbes résolus selon les couples demandés', async () => {
		const s = emptyOrthoState();
		const l = createListe(s, 'Dictée du 15', MOTS, undefined, [MANGER_JE_NOUS, INCONNU]);

		const cibles = await ciblesDeLecon(s, l.id);

		expect(cibles.map((c) => c.libelle).sort()).toEqual(
			['manger', 'petit', 'toujours', 'vert', 'zorgluber'].sort(),
		);
		expect(trie(cibleDe(cibles, 'manger').formes)).toEqual(['mange', 'mangeons']);
		expect(cibleDe(cibles, 'zorgluber').formes).toEqual(['zorgluber']);
		expect(trie(cibleDe(cibles, 'petit').formes)).toEqual(['petit', 'petite', 'petites', 'petits']);
		expect(cibleDe(cibles, 'vert').formes).toEqual(['vert']);
	});

	it('leçon prédéfinie : une cible par mot de ses données', async () => {
		const lecon = ORTHO_PREDEF[0];
		const cibles = await ciblesDeLecon(emptyOrthoState(), lecon.id);
		expect(cibles.map((c) => c.libelle)).toEqual(lecon.mots.map((m) => m.mot));
	});

	it('id inconnu → []', async () => {
		const s = emptyOrthoState();
		createListe(s, 'Dictée du 15', MOTS);
		expect(await ciblesDeLecon(s, 'lecon-inexistante')).toEqual([]);
	});
});

/* ============================================================
   listePromptDeLecon — ce que le prompt doit savoir
   ============================================================ */
describe('listePromptDeLecon — mots avec leurs indices, et verbes', () => {
	it('liste du profil : ses mots avec « comme dans », homophone et formes, plus ses verbes', () => {
		const s = emptyOrthoState();
		const l = createListe(s, 'Dictée du 15', MOTS, undefined, [MANGER_JE_NOUS]);

		const r = listePromptDeLecon(s, l.id);
		if (!r) throw new Error('liste du profil introuvable');

		expect(
			r.mots.map((m) => ({
				mot: m.mot,
				commeDans: m.commeDans,
				homophone: m.homophone,
				formes: m.formes,
			})),
		).toEqual(MOTS);
		expect(r.verbes).toEqual([MANGER_JE_NOUS]);
	});

	it('leçon prédéfinie : ses MotInput tels quels (indices compris), sans verbes', () => {
		const lecon = ORTHO_PREDEF.find((l) => l.mots.some((m) => m.commeDans));
		expect(lecon, 'aucune prédéfinie à « comme dans »').toBeDefined();
		if (!lecon) return;

		const r = listePromptDeLecon(emptyOrthoState(), lecon.id);
		if (!r) throw new Error('leçon prédéfinie introuvable');
		expect(r.mots).toEqual(lecon.mots);
		expect(r.verbes ?? []).toEqual([]);
	});

	it('id inconnu → null', () => {
		const s = emptyOrthoState();
		createListe(s, 'Dictée du 15', MOTS);
		expect(listePromptDeLecon(s, 'lecon-inexistante')).toBeNull();
	});
});

/* ============================================================
   Critère 23 [négatif] — rien en banque
   ============================================================ */
describe('critère 23 [négatif] — lire une leçon pour la dictée ne matérialise rien en banque', () => {
	it('liste du profil (mots + verbes résolus) : banque et index inchangés par les trois fonctions', async () => {
		const s = emptyOrthoState();
		const l = createListe(s, 'Dictée du 15', MOTS, undefined, [MANGER_JE_NOUS, INCONNU]);
		const avant = empreinteBanque(s);

		await ciblesDeListe(MOTS, [MANGER_JE_NOUS, INCONNU]);
		await ciblesDeLecon(s, l.id);
		listePromptDeLecon(s, l.id);

		expect(empreinteBanque(s)).toBe(avant);
	});

	it('toutes les leçons prédéfinies, jamais jouées : banque et index restent vides', async () => {
		const s = emptyOrthoState();
		for (const lecon of ORTHO_PREDEF) {
			await ciblesDeLecon(s, lecon.id);
			listePromptDeLecon(s, lecon.id);
		}
		expect(s.banque).toEqual({});
		expect(s.motIdParForme).toEqual({});

		// Contrôle de sensibilité : la lecture qui, elle, matérialise (`motsDeLecon`) remplit
		// bien la banque d'un état vierge — l'assertion ci-dessus saurait donc le voir.
		const temoin = emptyOrthoState();
		motsDeLecon(temoin, ORTHO_PREDEF[0].id);
		expect(Object.keys(temoin.banque).length).toBeGreaterThan(0);
	});
});
