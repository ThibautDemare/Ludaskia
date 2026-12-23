/* ============================================================
   #794 — quand le formulaire de liste cherche les formes d'un mot (`src/ui/ortho-liste.ts`).
   ------------------------------------------------------------
   Tests écrits AVANT l'implémentation.
   - Critère 12 (lecture du 23/12, depuis #798) : saisir une liste sans ouvrir ✍️ ne lance
     aucune recherche de formes. Échec si elle part à la frappe, au collage multi-lignes, à
     la sortie d'un champ ou à l'ouverture d'une liste enregistrée.
   - Critère 9 : refermer puis rouvrir le panneau après avoir vidé des champs ne les remplit
     pas à nouveau.
   - Ajouts issus des relectures (commentaire daté du 23/12, contrat §D) : D1 la ligne
     d'information du panneau, D2 le champ qui a le focus, D3 les formes remplies suivent le
     mot (frappe et collage), D4 les annonces d'origines différentes lues ensemble, D7 les
     gardes du remplissage (dictionnaire injoignable, réponses arrivées trop tard).

   « Recherche de formes » = un appel à `formesNomAdj` du lexique, que le module remplace
   par un espion (réponses de `LEXIQUE`, ou réglées test par test : `inconnu`, réponse
   différée qu'on résout à la main). `appartenance` (#798) reste résolue (`connu`) : ses appels CONTINUENT, et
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
import type { FormesAccord } from '../src/core/orthographe/types';
import { annonceIntrouvables } from '../src/core/orthographe/dictionnaire';
import { initProfiles, touchActiveProfile } from '../src/core/profiles';
import { setOnDataWrite } from '../src/core/storage';

/* Réponses par défaut du lexique factice, partagées avec la fabrique du mock (hissée). */
const LEXIQUE = vi.hoisted(() => {
	const table = new Map<string, ResultatFormes>([
		[
			'belles',
			{
				statut: 'trouve',
				formes: { ms: ['beau', 'bel'], fs: ['belle'], mp: ['beaux', 'bels'], fp: ['belles'] },
			},
		],
		[
			'livre',
			{
				statut: 'trouve',
				formes: { ms: ['livre'], fs: ['livre'], mp: ['livres'], fp: ['livres'] },
			},
		],
		['porte', { statut: 'ambigu' }],
	]);
	return {
		formes: async (mot: string): Promise<ResultatFormes> =>
			table.get(mot.trim()) ?? { statut: 'aucune' },
		appartenance: async (): Promise<Appartenance> => 'connu',
	};
});

vi.mock('../src/data/francais/lexique-lookup', async (original) => {
	const vrai = await original<typeof import('../src/data/francais/lexique-lookup')>();
	return {
		...vrai,
		appartenance: vi.fn(LEXIQUE.appartenance),
		formesNomAdj: vi.fn(LEXIQUE.formes),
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
	// Un test peut régler le lexique à sa main : on repart des réponses par défaut.
	recherches.mockReset();
	recherches.mockImplementation(LEXIQUE.formes);
	verifications.mockReset();
	verifications.mockImplementation(LEXIQUE.appartenance);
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

function element(racine: Element, selecteur: string): HTMLElement {
	const e = racine.querySelector<HTMLElement>(selecteur);
	if (!e) throw new Error(`élément introuvable : ${selecteur}`);
	return e;
}
/** La ligne d'information du panneau (D1). */
const info = (ligne: Element): HTMLElement => element(ligne, '.ortho-formes-info');
const ambigu = (ligne: Element): HTMLElement => element(ligne, '.ortho-formes-ambigu');
/** Ce que dit `#orthoStatut`, la région annoncée aux lecteurs d'écran. */
const statut = (el: Element): string => element(el, '#orthoStatut').textContent ?? '';

/** Valeur posée d'un coup (un seul `input`) : pas d'état intermédiaire « b », « be »… */
function poser(input: HTMLInputElement, valeur: string): void {
	input.value = valeur;
	input.dispatchEvent(new Event('input', { bubbles: true }));
}

/** Réponse du lexique qu'on rend à la main, pour la faire arriver quand on veut. */
function differee(): { promesse: Promise<ResultatFormes>; repondre: (r: ResultatFormes) => void } {
	let repondre: (r: ResultatFormes) => void = () => undefined;
	const promesse = new Promise<ResultatFormes>((resoudre) => {
		repondre = resoudre;
	});
	return { promesse, repondre };
}

/** Une liste enregistrée dans le profil, avant le montage du formulaire. */
function enregistrer(mots: { mot: string; commeDans?: string; formes?: FormesAccord }[]): string {
	const s = loadOrtho();
	const l = createListe(s, 'Liste A', mots);
	saveOrtho(s);
	return l.id;
}

/** Clic sur « Enregistrer », et attente de l'écriture. */
async function enregistrerFormulaire(el: HTMLElement, listesAttendues: number): Promise<void> {
	element(el, '#orthoSave').click();
	await vi.waitFor(() => expect(loadOrtho().listes).toHaveLength(listesAttendues));
}

/** Formes d'un mot dans la banque du profil. */
function formesEnBanque(mot: string): FormesAccord | undefined {
	const s = loadOrtho();
	return s.banque[s.motIdParForme[mot]]?.formes;
}

const BEAU = ['beau', 'belle', 'beaux', 'belles'];
const ANNONCE_BEAU = '4 formes ajoutées depuis le dictionnaire : vérifie-les.';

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
	// un autre mot est une autre tentative. Depuis D3, les formes que l'appli avait écrites
	// suivent le mot ; celle que le parent a modifiée reste, et n'est pas remplacée (critère 8).
	it('un autre mot sur la même ligne : nouvelle recherche, la forme modifiée par le parent reste', async () => {
		const el = monter();
		const [ligne] = lignes(el);
		const mot = champ(ligne, '.ortho-mot');
		taper(mot, 'belles');
		basculer(ligne);
		await vi.waitFor(() => expect(formes(ligne)).toEqual(BEAU));
		taper(champ(ligne, '.ortho-f-ms'), 'bel');
		basculer(ligne); // referme
		taper(mot, 'livre');
		basculer(ligne); // rouvre
		await vi.waitFor(() => expect(recherches).toHaveBeenCalledTimes(2));
		await vi.waitFor(() => expect(formes(ligne)).toEqual(['bel', 'livre', 'livres', 'livres']));
	});
});

/* ---------- D1 : la ligne d'information du panneau ---------- */

describe('D1 — après un remplissage, une ligne en tête du panneau le dit', () => {
	it('n ≥ 1 : visible, en tête du panneau, avec le texte de l’annonce', async () => {
		const el = monter();
		const [ligne] = lignes(el);
		taper(champ(ligne, '.ortho-mot'), 'belles');
		basculer(ligne);
		await vi.waitFor(() => expect(formes(ligne)).toEqual(BEAU));
		const ligneInfo = info(ligne);
		expect(ligneInfo.hidden).toBe(false);
		expect(ligneInfo.textContent).toBe(ANNONCE_BEAU);
		// En tête : la ligne « plusieurs mots », puis celle-ci, puis les quatre champs.
		const panneau = element(ligne, '.ortho-formes');
		expect(panneau.children[0].classList.contains('ortho-formes-ambigu')).toBe(true);
		expect(panneau.children[1]).toBe(ligneInfo);
		expect(ligneInfo.tagName).toBe('P');
		expect(ligneInfo.classList.contains('ortho-hint')).toBe(true);
		// L'annonce passe déjà par `#orthoStatut` : la ligne ne parle pas une seconde fois.
		expect(ligneInfo.getAttribute('role')).toBeNull();
		expect(ligneInfo.getAttribute('aria-live')).toBeNull();
	});

	it('elle reste quand on referme puis rouvre le panneau sans changer le mot', async () => {
		const el = monter();
		const [ligne] = lignes(el);
		taper(champ(ligne, '.ortho-mot'), 'belles');
		basculer(ligne);
		await vi.waitFor(() => expect(info(ligne).hidden).toBe(false));
		basculer(ligne); // referme
		basculer(ligne); // rouvre
		await attendre(REPOS);
		expect(info(ligne).hidden).toBe(false);
		expect(info(ligne).textContent).toBe(ANNONCE_BEAU);
	});

	it('source « banque » : le texte des listes, au singulier', async () => {
		enregistrer([{ mot: 'livre', formes: { mascSing: 'livre' } }]);
		const el = monter();
		const [ligne] = lignes(el);
		taper(champ(ligne, '.ortho-mot'), 'livre');
		basculer(ligne);
		await vi.waitFor(() => expect(info(ligne).hidden).toBe(false));
		expect(info(ligne).textContent).toBe('Une forme reprise de tes listes : vérifie-la.');
		expect(recherches).not.toHaveBeenCalled();
	});

	it('aucun champ rempli (tous déjà écrits) : la ligne reste cachée, rien n’est annoncé', async () => {
		const el = monter();
		const [ligne] = lignes(el);
		basculer(ligne); // mot vide : panneau ouvert, aucune recherche
		taper(champ(ligne, '.ortho-f-ms'), 'livre');
		taper(champ(ligne, '.ortho-f-fs'), 'livre');
		taper(champ(ligne, '.ortho-f-mp'), 'livres');
		taper(champ(ligne, '.ortho-f-fp'), 'livres');
		taper(champ(ligne, '.ortho-mot'), 'livre');
		basculer(ligne); // referme
		basculer(ligne); // rouvre : la recherche part, et ne trouve aucun champ vide
		await vi.waitFor(() => expect(recherches).toHaveBeenCalledTimes(1));
		await attendre(REPOS);
		expect(info(ligne).hidden).toBe(true);
		expect(statut(el)).not.toMatch(/forme/);
	});

	it('mot ambigu : seule la ligne « plusieurs mots » se montre', async () => {
		const el = monter();
		const [ligne] = lignes(el);
		taper(champ(ligne, '.ortho-mot'), 'porte');
		basculer(ligne);
		await vi.waitFor(() => expect(ambigu(ligne).hidden).toBe(false));
		expect(info(ligne).hidden).toBe(true);
	});
});

/* ---------- D2 : le champ qui a le focus ---------- */

describe('D2 — un champ vide qui a le focus n’est pas rempli', () => {
	// Sinon ce que le parent y tape pendant la recherche s'ajouterait à la forme écrite.
	it('il reste vide et n’est pas compté dans l’annonce ni dans la ligne d’information', async () => {
		const reponse = differee();
		recherches.mockImplementationOnce(() => reponse.promesse);
		const el = monter();
		const [ligne] = lignes(el);
		taper(champ(ligne, '.ortho-mot'), 'belles');
		basculer(ligne);
		const fs = champ(ligne, '.ortho-f-fs');
		fs.focus();
		expect(document.activeElement, 'précondition : focus dans « Féminin singulier »').toBe(fs);
		await vi.waitFor(() => expect(recherches).toHaveBeenCalledTimes(1));
		reponse.repondre(await LEXIQUE.formes('belles'));
		await vi.waitFor(() => expect(formes(ligne)).toEqual(['beau', '', 'beaux', 'belles']));
		await attendre(REPOS);
		expect(formes(ligne)).toEqual(['beau', '', 'beaux', 'belles']);
		const trois = '3 formes ajoutées depuis le dictionnaire : vérifie-les.';
		expect(info(ligne).textContent).toBe(trois);
		expect(statut(el)).toBe(trois);
	});
});

/* ---------- D3 : les formes remplies suivent le mot ---------- */

describe('D3 — un autre mot vide les formes que l’appli avait écrites', () => {
	it('frappe : les champs remplis et non retouchés se vident, celui que le parent a modifié reste', async () => {
		const el = monter();
		const [ligne] = lignes(el);
		const mot = champ(ligne, '.ortho-mot');
		taper(mot, 'belles');
		basculer(ligne);
		await vi.waitFor(() => expect(formes(ligne)).toEqual(BEAU));
		taper(champ(ligne, '.ortho-f-ms'), 'bel');
		taper(mot, 'livre');
		await attendre(50);
		expect(formes(ligne)).toEqual(['bel', '', '', '']);
		expect(info(ligne).hidden).toBe(true);
	});

	it('la tentative est oubliée, même quand le mot redevient l’ancien', async () => {
		const el = monter();
		const [ligne] = lignes(el);
		const mot = champ(ligne, '.ortho-mot');
		taper(mot, 'belles');
		basculer(ligne);
		await vi.waitFor(() => expect(formes(ligne)).toEqual(BEAU));
		taper(mot, 'belle');
		taper(mot, 'belles');
		await attendre(50);
		expect(formes(ligne), 'vidés au changement').toEqual(['', '', '', '']);
		basculer(ligne); // referme
		basculer(ligne); // rouvre
		await vi.waitFor(() => expect(recherches).toHaveBeenCalledTimes(2));
		await vi.waitFor(() => expect(formes(ligne)).toEqual(BEAU));
	});

	// Le collage pose la première ligne par script, sans `input` : il doit compter quand même.
	it('collage multi-lignes sur une ligne remplie : mêmes effets qu’une frappe', async () => {
		const el = monter();
		const [ligne] = lignes(el);
		taper(champ(ligne, '.ortho-mot'), 'belles');
		basculer(ligne);
		await vi.waitFor(() => expect(info(ligne).hidden).toBe(false));
		coller(champ(ligne, '.ortho-mot'), 'livre\nchien');
		await attendre(50);
		expect(champ(ligne, '.ortho-mot').value, 'précondition : collage').toBe('livre');
		expect(formes(ligne)).toEqual(['', '', '', '']);
		expect(info(ligne).hidden).toBe(true);
		basculer(ligne); // referme
		basculer(ligne); // rouvre : nouvelle tentative pour « livre »
		await vi.waitFor(() => expect(recherches).toHaveBeenCalledTimes(2));
		await vi.waitFor(() => expect(formes(ligne)).toEqual(['livre', 'livre', 'livres', 'livres']));
	});

	it('collage multi-lignes sur une ligne ambiguë : la ligne « plusieurs mots » se cache', async () => {
		const el = monter();
		const [ligne] = lignes(el);
		taper(champ(ligne, '.ortho-mot'), 'porte');
		basculer(ligne);
		await vi.waitFor(() => expect(ambigu(ligne).hidden).toBe(false));
		coller(champ(ligne, '.ortho-mot'), 'fin\nlivre');
		await attendre(50);
		expect(ambigu(ligne).hidden).toBe(true);
	});

	// Commentaire du 23/12, point 1 : « Échec si les formes de beau sont enregistrées sous livre ».
	it('enregistrer après le changement : le nouveau mot ne reçoit pas les formes de l’ancien', async () => {
		const el = monter();
		const [ligne] = lignes(el);
		taper(champ(ligne, '.ortho-mot'), 'belles');
		basculer(ligne);
		await vi.waitFor(() => expect(formes(ligne)).toEqual(BEAU));
		taper(champ(ligne, '.ortho-mot'), 'livre');
		await enregistrerFormulaire(el, 1);
		expect(formesEnBanque('livre')).toBeUndefined();
	});

	// Exemple de D3, et second « Échec si » du point 1 : le vidage n'est pas une saisie.
	it('« chien » : le vidage n’efface pas à l’enregistrement les formes que la banque avait', async () => {
		const chien = {
			mascSing: 'chien',
			femSing: 'chienne',
			mascPlur: 'chiens',
			femPlur: 'chiennes',
		};
		enregistrer([{ mot: 'chien', formes: chien }]);
		const el = monter();
		const [ligne] = lignes(el);
		taper(champ(ligne, '.ortho-mot'), 'belles');
		basculer(ligne);
		await vi.waitFor(() => expect(formes(ligne)).toEqual(BEAU));
		taper(champ(ligne, '.ortho-mot'), 'chien');
		await enregistrerFormulaire(el, 2);
		expect(formesEnBanque('chien')).toEqual(chien);
	});

	// Contre-exemple : le parent a tapé dans un champ ✍️, la règle de #793 s'applique (ce qu'il
	// voit est écrit ; tout vide efface les formes du mot).
	it('le parent a tapé dans un champ : ce qu’il voit est écrit, tout vide efface les formes', async () => {
		const chien = {
			mascSing: 'chien',
			femSing: 'chienne',
			mascPlur: 'chiens',
			femPlur: 'chiennes',
		};
		enregistrer([{ mot: 'chien', formes: chien }]);
		const el = monter();
		const [ligne] = lignes(el);
		taper(champ(ligne, '.ortho-mot'), 'belles');
		basculer(ligne);
		await vi.waitFor(() => expect(formes(ligne)).toEqual(BEAU));
		taper(champ(ligne, '.ortho-f-fs'), '');
		taper(champ(ligne, '.ortho-mot'), 'chien');
		await attendre(50);
		expect(formes(ligne), 'précondition : tout est vide à l’écran').toEqual(['', '', '', '']);
		await enregistrerFormulaire(el, 2);
		expect(formesEnBanque('chien')).toBeUndefined();
	});
});

/* ---------- D4 : les annonces d'origines différentes sont lues ensemble ---------- */

describe('D4 — #orthoStatut ne perd plus une annonce d’une autre origine', () => {
	it('« comme dans » puis formes, dans le même délai : les deux, jointes par « . »', async () => {
		enregistrer([{ mot: 'belles', commeDans: 'de belles fleurs' }]);
		const el = monter();
		const [ligne] = lignes(el);
		poser(champ(ligne, '.ortho-mot'), 'belles');
		expect(champ(ligne, '.ortho-comme').value, 'précondition').toBe('de belles fleurs');
		basculer(ligne);
		await vi.waitFor(() => expect(formes(ligne)).toEqual(BEAU));
		await attendre(REPOS);
		expect(statut(el)).toBe(`Comme dans proposé : de belles fleurs. ${ANNONCE_BEAU}`);
	});

	// L'annonce des formes finit par un point : on joint par une espace seule.
	it('formes puis dictionnaire (sortie d’un champ ✍️), dans le même délai : les deux, jointes par « » ', async () => {
		verifications.mockImplementation(async (m: string): Promise<Appartenance> =>
			m === 'bele' ? 'absent' : 'connu',
		);
		const el = monter();
		const [ligne] = lignes(el);
		poser(champ(ligne, '.ortho-mot'), 'belles');
		basculer(ligne);
		await vi.waitFor(() => expect(formes(ligne)).toEqual(BEAU));
		const fs = champ(ligne, '.ortho-f-fs');
		poser(fs, 'bele');
		fs.dispatchEvent(new FocusEvent('blur'));
		await attendre(REPOS);
		expect(statut(el)).toBe(`${ANNONCE_BEAU} ${annonceIntrouvables(['bele']) ?? ''}`);
	});

	it('même origine (« comme dans » deux fois) : la seconde remplace la première', async () => {
		enregistrer([
			{ mot: 'belles', commeDans: 'de belles fleurs' },
			{ mot: 'livre', commeDans: 'un livre rouge' },
		]);
		const el = monter();
		const mot = champ(lignes(el)[0], '.ortho-mot');
		poser(mot, 'belles');
		poser(mot, 'livre');
		await attendre(REPOS);
		expect(statut(el)).toBe('Comme dans proposé : un livre rouge');
	});

	it('même origine (formes sur deux lignes) : la seconde remplace la première', async () => {
		enregistrer([{ mot: 'livre', formes: { mascSing: 'livre' } }]);
		const el = monter();
		poser(champ(lignes(el)[0], '.ortho-mot'), 'belles');
		poser(champ(lignes(el)[1], '.ortho-mot'), 'livre');
		const [l1, l2] = lignes(el);
		basculer(l1);
		await vi.waitFor(() => expect(formes(l1)).toEqual(BEAU));
		basculer(l2);
		await vi.waitFor(() => expect(champ(l2, '.ortho-f-ms').value).toBe('livre'));
		await attendre(REPOS);
		expect(statut(el)).toBe('Une forme reprise de tes listes : vérifie-la.');
	});

	it('une annonce isolée reste exactement celle d’aujourd’hui', async () => {
		const el = monter();
		const [ligne] = lignes(el);
		poser(champ(ligne, '.ortho-mot'), 'belles');
		basculer(ligne);
		await vi.waitFor(() => expect(formes(ligne)).toEqual(BEAU));
		await attendre(REPOS);
		expect(statut(el)).toBe(ANNONCE_BEAU);
	});
});

/* ---------- D7 : les gardes du remplissage ---------- */

describe('D7 — dictionnaire injoignable, réponse arrivée trop tard', () => {
	it('« inconnu » : rien de rempli ni d’annoncé, et la réouverture avec le même mot retente', async () => {
		recherches.mockResolvedValueOnce({ statut: 'inconnu' });
		const el = monter();
		const [ligne] = lignes(el);
		taper(champ(ligne, '.ortho-mot'), 'belles');
		basculer(ligne);
		await vi.waitFor(() => expect(recherches).toHaveBeenCalledTimes(1));
		await attendre(REPOS);
		expect(formes(ligne)).toEqual(['', '', '', '']);
		expect(statut(el)).not.toMatch(/forme/);
		basculer(ligne); // referme
		basculer(ligne); // rouvre
		await vi.waitFor(() => expect(recherches).toHaveBeenCalledTimes(2));
		await vi.waitFor(() => expect(formes(ligne)).toEqual(BEAU));
	});

	it('réponse arrivée après un changement de mot : rien de rempli ni d’annoncé', async () => {
		const reponse = differee();
		recherches.mockImplementationOnce(() => reponse.promesse);
		const el = monter();
		const [ligne] = lignes(el);
		taper(champ(ligne, '.ortho-mot'), 'belles');
		basculer(ligne);
		await vi.waitFor(() => expect(recherches).toHaveBeenCalledTimes(1));
		taper(champ(ligne, '.ortho-mot'), 'livre');
		reponse.repondre(await LEXIQUE.formes('belles'));
		await attendre(REPOS);
		expect(formes(ligne)).toEqual(['', '', '', '']);
		expect(statut(el)).not.toMatch(/forme/);
	});

	it('réponse arrivée après la fermeture du panneau : rien de rempli ni d’annoncé, la réouverture retente', async () => {
		const reponse = differee();
		recherches.mockImplementationOnce(() => reponse.promesse);
		const el = monter();
		const [ligne] = lignes(el);
		taper(champ(ligne, '.ortho-mot'), 'belles');
		basculer(ligne);
		await vi.waitFor(() => expect(recherches).toHaveBeenCalledTimes(1));
		basculer(ligne); // referme avant la réponse
		reponse.repondre(await LEXIQUE.formes('belles'));
		await attendre(REPOS);
		expect(formes(ligne)).toEqual(['', '', '', '']);
		expect(statut(el)).not.toMatch(/forme/);
		basculer(ligne); // rouvre
		await vi.waitFor(() => expect(recherches).toHaveBeenCalledTimes(2));
		await vi.waitFor(() => expect(formes(ligne)).toEqual(BEAU));
	});

	it('réponse arrivée après la suppression de la ligne : rien de rempli ni d’annoncé', async () => {
		const reponse = differee();
		recherches.mockImplementationOnce(() => reponse.promesse);
		const el = monter();
		const [ligne] = lignes(el);
		taper(champ(ligne, '.ortho-mot'), 'belles');
		basculer(ligne);
		await vi.waitFor(() => expect(recherches).toHaveBeenCalledTimes(1));
		element(ligne, '.ortho-row-del').click();
		expect(ligne.isConnected, 'précondition : ligne retirée').toBe(false);
		reponse.repondre(await LEXIQUE.formes('belles'));
		await attendre(REPOS);
		expect(formes(ligne)).toEqual(['', '', '', '']);
		expect(statut(el)).not.toMatch(/forme/);
	});
});
