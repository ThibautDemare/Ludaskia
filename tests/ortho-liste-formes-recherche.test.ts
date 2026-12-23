/* ============================================================
   #794 — quand le formulaire de liste cherche les formes d'un mot (`src/ui/ortho-liste.ts`).
   ------------------------------------------------------------
   Tests écrits AVANT l'implémentation.
   - Critère 12 (lecture du 23/12, depuis #798) : saisir une liste sans ouvrir ✍️ ne lance
     aucune recherche de formes. Échec si elle part à la frappe, au collage multi-lignes, à
     la sortie d'un champ ou à l'ouverture d'une liste enregistrée.
   - Critère 9 : refermer puis rouvrir le panneau après avoir vidé des champs ne les remplit
     pas à nouveau.

   « Recherche de formes » = un appel à `formesNomAdj` du lexique, que le module remplace
   par un espion. `appartenance` (#798) reste résolue (`connu`) : ses appels CONTINUENT, et
   les voir passer prouve que l'espion est bien sur le chemin du formulaire. Chaque test
   négatif finit par ouvrir ✍️ pour de vrai et exiger UN appel : sans ce témoin, « zéro
   appel » passerait aussi avec un espion débranché.
   La détection de verbe (#261) est neutralisée (`lookupConjugaison` → null) : elle n'a rien
   à voir ici, et elle chargerait les fichiers de conjugaison.

   Le formulaire est monté pour de vrai (happy-dom) par `renderOrthoListeForm`.
   ============================================================ */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import '../src/ui/navigation';
import { renderOrthoListeForm } from '../src/ui/ortho-liste';
import {
	appartenance,
	formesNomAdj,
	type Appartenance,
	type ResultatFormes,
} from '../src/data/francais/lexique-lookup';
import { createListe, loadOrtho, saveOrtho } from '../src/core/orthographe/store';
import { initProfiles, touchActiveProfile } from '../src/core/profiles';
import { setOnDataWrite } from '../src/core/storage';

vi.mock('../src/data/francais/lexique-lookup', async (original) => {
	const vrai = await original<typeof import('../src/data/francais/lexique-lookup')>();
	const formes: Record<string, ResultatFormes> = {
		belles: {
			statut: 'trouve',
			formes: { ms: ['beau', 'bel'], fs: ['belle'], mp: ['beaux', 'bels'], fp: ['belles'] },
		},
		livre: {
			statut: 'trouve',
			formes: { ms: ['livre'], fs: ['livre'], mp: ['livres'], fp: ['livres'] },
		},
	};
	return {
		...vrai,
		appartenance: vi.fn(async (): Promise<Appartenance> => 'connu'),
		formesNomAdj: vi.fn(
			async (mot: string): Promise<ResultatFormes> =>
				new Map(Object.entries(formes)).get(mot.trim()) ?? { statut: 'aucune' },
		),
	};
});

vi.mock('../src/data/francais/verbs-lookup', async (original) => {
	const vrai = await original<typeof import('../src/data/francais/verbs-lookup')>();
	return { ...vrai, lookupConjugaison: vi.fn(async () => null) };
});

const recherches = vi.mocked(formesNomAdj);
const verifications = vi.mocked(appartenance);

beforeEach(() => {
	localStorage.clear();
	setOnDataWrite(touchActiveProfile);
	initProfiles();
	vi.clearAllMocks();
	document.body.innerHTML = '';
});

/* ---------- Outillage ---------- */

/** Plus long que toutes les temporisations du formulaire (détection de verbe, annonce). */
const REPOS = 1000;
const attendre = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));

function monter(listeId: string | null = null): HTMLElement {
	const el = document.createElement('div');
	document.body.append(el);
	renderOrthoListeForm(el, listeId);
	return el;
}

const lignes = (el: HTMLElement): HTMLElement[] => [
	...el.querySelectorAll<HTMLElement>('.ortho-row-wrap'),
];

function champ(ligne: Element, selecteur: string): HTMLInputElement {
	const c = ligne.querySelector<HTMLInputElement>(selecteur);
	if (!c) throw new Error(`champ introuvable : ${selecteur}`);
	return c;
}

/** Les quatre champs ✍️ d'une ligne : ms, fs, mp, fp. */
const formes = (ligne: Element): string[] =>
	['.ortho-f-ms', '.ortho-f-fs', '.ortho-f-mp', '.ortho-f-fp'].map((s) => champ(ligne, s).value);

/** Frappe lettre à lettre : un `input` par lettre, comme au clavier. */
function taper(input: HTMLInputElement, valeur: string): void {
	input.focus();
	if (valeur === '') {
		input.value = '';
		input.dispatchEvent(new Event('input', { bubbles: true }));
		return;
	}
	for (let i = 1; i <= valeur.length; i++) {
		input.value = valeur.slice(0, i);
		input.dispatchEvent(new Event('input', { bubbles: true }));
	}
}

/** Sortie du champ, sous toutes les formes qu'un écouteur peut guetter. */
function quitter(input: HTMLInputElement): void {
	input.dispatchEvent(new Event('change', { bubbles: true }));
	input.dispatchEvent(new FocusEvent('blur'));
	input.dispatchEvent(new FocusEvent('focusout', { bubbles: true }));
}

function coller(input: HTMLInputElement, texte: string): void {
	const donnees = new DataTransfer();
	donnees.setData('text', texte);
	input.dispatchEvent(
		new ClipboardEvent('paste', { clipboardData: donnees, bubbles: true, cancelable: true }),
	);
}

/** Clic sur ✍️ : ouvre le panneau s'il est fermé, le ferme sinon. */
function basculer(ligne: Element): void {
	const bouton = ligne.querySelector<HTMLButtonElement>('.ortho-formes-toggle');
	if (!bouton) throw new Error('bouton ✍️ introuvable');
	bouton.click();
}

const panneauOuvert = (ligne: Element): boolean =>
	ligne.querySelector<HTMLElement>('.ortho-formes')?.hidden === false;

/* ---------- Critère 12 ---------- */

describe('critère 12 — saisir une liste sans ouvrir ✍️ ne lance aucune recherche de formes', () => {
	it('frappe et sortie des champs : aucune recherche ; ✍️ ouvert ensuite : une', async () => {
		const el = monter();
		const [ligne] = lignes(el);
		const mot = champ(ligne, '.ortho-mot');
		taper(mot, 'belles');
		quitter(mot);
		const comme = champ(ligne, '.ortho-comme');
		taper(comme, 'de belles fleurs');
		quitter(comme);
		await attendre(REPOS);
		// La vérification #798 du mot est passée par le lexique (espionné) : le chemin est le bon.
		expect(verifications).toHaveBeenCalled();
		expect(recherches).not.toHaveBeenCalled();

		basculer(ligne);
		await vi.waitFor(() => expect(recherches).toHaveBeenCalledTimes(1));
	});

	it('collage multi-lignes : aucune recherche, pour aucune des lignes créées', async () => {
		const el = monter();
		coller(champ(lignes(el)[0], '.ortho-mot'), 'belles\nlivre\ncheval');
		await attendre(REPOS);
		expect(
			lignes(el).map((l) => champ(l, '.ortho-mot').value),
			'précondition : le collage a éclaté les lignes',
		).toEqual(['belles', 'livre', 'cheval', '']);
		expect(verifications).toHaveBeenCalled();
		expect(recherches).not.toHaveBeenCalled();

		basculer(lignes(el)[1]);
		await vi.waitFor(() => expect(recherches).toHaveBeenCalledTimes(1));
	});

	it('liste enregistrée rouverte : aucune recherche, même sur une ligne dont le panneau s’ouvre d’emblée', async () => {
		const s = loadOrtho();
		const liste = createListe(s, 'Dictée', [
			{ mot: 'belles' },
			{ mot: 'cheval', formes: { mascSing: 'cheval', mascPlur: 'chevaux' } },
		]);
		saveOrtho(s);
		const el = monter(liste.id);
		await attendre(REPOS);
		const [belles, cheval] = lignes(el);
		expect(panneauOuvert(cheval), 'précondition : panneau de « cheval » ouvert').toBe(true);
		expect(panneauOuvert(belles), 'précondition : panneau de « belles » fermé').toBe(false);
		expect(verifications).toHaveBeenCalled();
		expect(recherches).not.toHaveBeenCalled();

		basculer(belles);
		await vi.waitFor(() => expect(recherches).toHaveBeenCalledTimes(1));
	});
});

/* ---------- Critère 9 ---------- */

describe('critère 9 — une seule tentative par ligne et par mot', () => {
	it('refermer puis rouvrir après avoir vidé un champ : ni nouvelle recherche, ni champ rempli', async () => {
		const el = monter();
		const [ligne] = lignes(el);
		taper(champ(ligne, '.ortho-mot'), 'belles');
		basculer(ligne);
		await vi.waitFor(() =>
			expect(formes(ligne), 'critère 1 : remplissage à l’ouverture').toEqual([
				'beau',
				'belle',
				'beaux',
				'belles',
			]),
		);
		expect(recherches).toHaveBeenCalledTimes(1);

		taper(champ(ligne, '.ortho-f-fs'), '');
		basculer(ligne); // referme
		basculer(ligne); // rouvre
		expect(panneauOuvert(ligne), 'précondition : panneau rouvert').toBe(true);
		await attendre(REPOS);
		expect(recherches).toHaveBeenCalledTimes(1);
		expect(formes(ligne)).toEqual(['beau', '', 'beaux', 'belles']);
	});

	// Une ligne chargée AVEC ses formes : la banque les connaît, donc une « première tentative »
	// à la réouverture les reproposerait, et remplirait le champ que le parent vient de vider.
	it('liste rouverte : un champ vidé sur une ligne qui avait ses formes reste vide après refermer puis rouvrir', async () => {
		const s = loadOrtho();
		const liste = createListe(s, 'Dictée', [
			{ mot: 'cheval', formes: { mascSing: 'cheval', mascPlur: 'chevaux' } },
		]);
		saveOrtho(s);
		const el = monter(liste.id);
		const [cheval] = lignes(el);
		expect(panneauOuvert(cheval), 'précondition : panneau ouvert d’emblée').toBe(true);
		expect(formes(cheval)).toEqual(['cheval', '', 'chevaux', '']);

		taper(champ(cheval, '.ortho-f-mp'), '');
		basculer(cheval); // referme
		basculer(cheval); // rouvre
		await attendre(REPOS);
		expect(formes(cheval)).toEqual(['cheval', '', '', '']);
	});

	// Garde contre un critère 9 tenu trop large (« plus jamais de recherche sur cette ligne ») :
	// un autre mot est une autre tentative, qui ne touche pas aux champs remplis (critère 8).
	it('un autre mot sur la même ligne : nouvelle recherche, champs vides seulement', async () => {
		const el = monter();
		const [ligne] = lignes(el);
		const mot = champ(ligne, '.ortho-mot');
		taper(mot, 'belles');
		basculer(ligne);
		await vi.waitFor(() => expect(formes(ligne)).toEqual(['beau', 'belle', 'beaux', 'belles']));
		taper(champ(ligne, '.ortho-f-fs'), '');
		taper(champ(ligne, '.ortho-f-fp'), '');
		basculer(ligne); // referme
		taper(mot, 'livre');
		basculer(ligne); // rouvre
		await vi.waitFor(() => expect(recherches).toHaveBeenCalledTimes(2));
		await vi.waitFor(() => expect(formes(ligne)).toEqual(['beau', 'livre', 'beaux', 'livres']));
	});
});
