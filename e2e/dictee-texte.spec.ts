/* ============================================================
   Dictée de texte (#719) : le texte attaché à une liste, côté formulaire
   de liste (parent) et côté enfant (« Lire le texte de la dictée »). L'espace encadrant
   et le prompt sont couverts par une autre spec.
   Les critères sont numérotés comme dans l'issue.
   ============================================================ */
import { test, expect, type Page } from '@playwright/test';
import { watchErrors, gotoHash } from './helpers';

const KEY = 'e2e/ludaskia_ortho';
const ORTHO_CAT = 'fr-orthographe';
const uiModalOverlay = '.modal-overlay:not([id])';

/* Mots inventés ou absents de toute dictée prédéfinie (sinon ils seraient figés). */
const TEXTE_2P = 'Ma framboise est mûre.\n\nLe zibulon dort sous la pomme.';

const mot = (id: string, m: string, atelierFait = true) => ({
	id,
	mot: m,
	entourage: [],
	atelierFait,
	validation: { motCache: false, tuiles: false, dictee: false },
	revision: { palier: 0, prochaineRevision: null, reussites: 0, dernierTest: null },
	origine: 'liste',
});

/** État ortho : une liste « Avec texte » (2 paragraphes) et une « Sans texte », découvertes. */
const SEED = {
	banque: {
		w1: mot('w1', 'framboise'),
		w2: mot('w2', 'zibulon'),
		w3: mot('w3', 'pomme'),
	},
	listes: [
		{
			id: 'l-avec',
			label: 'Avec texte',
			motIds: ['w1', 'w2'],
			createdAt: 1,
			updatedAt: 1,
			texte: TEXTE_2P,
		},
		{ id: 'l-sans', label: 'Sans texte', motIds: ['w3'], createdAt: 2, updatedAt: 2 },
	],
	motIdParForme: { framboise: 'w1', zibulon: 'w2', pomme: 'w3' },
};

/* Mots de « Mots invariables (1) » (data/francais/orthographe.ts), recopiés : une spec reste
   une boîte noire du rendu. Si la liste change, le semis ne découvre plus tout et l'écran de
   choix n'apparaît plus : le test rougit, ce qui est le signal voulu. */
const MOTS_INVARIABLES_1 = [
	'afin de',
	'ailleurs',
	'ainsi',
	'alors',
	'après',
	'assez',
	'à travers',
	"aujourd'hui",
	'auparavant',
	'auprès',
	'aussi',
	'aussitôt',
];

/** Sème l'état une seule fois (pas à chaque rechargement). */
async function semer(page: Page, seed: unknown = SEED) {
	await page.addInitScript(
		([k, v]) => {
			if (!localStorage.getItem(k)) localStorage.setItem(k, v);
		},
		[KEY, JSON.stringify(seed)],
	);
}

const lireListes = (page: Page) =>
	page.evaluate((k) => JSON.parse(localStorage.getItem(k) || '{"listes":[]}').listes, KEY);

async function remplirMots(page: Page, mots: string[]) {
	for (let i = 0; i < mots.length; i++) {
		await page.locator('.ortho-mot').nth(i).fill(mots[i]);
	}
}

test('critère 1 : un texte de deux paragraphes est enregistré et redonné tel quel en édition', async ({
	page,
}) => {
	const errors = watchErrors(page);
	await gotoHash(page, 'ortho-new');
	await page.locator('#orthoLabel').fill('Ma liste texte');
	await remplirMots(page, ['framboise', 'zibulon']);
	await page.locator('#orthoTexte').fill(TEXTE_2P);
	await page.locator('#orthoSave').click();
	// Tous les mots figurent dans le texte : pas de modale, retour à la catégorie.
	await expect(page).toHaveURL(new RegExp(`#categorie-${ORTHO_CAT}$`));

	const listes = await lireListes(page);
	expect(listes).toHaveLength(1);
	await gotoHash(page, `ortho-edit-${listes[0].id}`);
	await expect(page.locator('#orthoTexte')).toHaveValue(TEXTE_2P);
	expect(errors).toEqual([]);
});

test('critère 3 : les mots absents du texte sont nommés, et la liste est enregistrée quand même', async ({
	page,
}) => {
	const errors = watchErrors(page);
	await gotoHash(page, 'ortho-new');
	await page.locator('#orthoLabel').fill('Liste incomplète');
	await remplirMots(page, ['framboise', 'zibulon', 'pomme']);
	await page.locator('#orthoTexte').fill('Je mange une pomme.');
	await page.locator('#orthoSave').click();

	const msg = page.locator(`${uiModalOverlay} .modal-msg`);
	await expect(msg).toContainText('framboise');
	await expect(msg).toContainText('zibulon');
	await expect(msg).not.toContainText('pomme');
	// Déjà enregistrée pendant que la modale est ouverte.
	expect(await lireListes(page)).toHaveLength(1);

	await page.locator(`${uiModalOverlay} .modal-ok`).click();
	await expect(page).toHaveURL(new RegExp(`#categorie-${ORTHO_CAT}$`));
	expect(await lireListes(page)).toHaveLength(1);
	expect(errors).toEqual([]);
});

test('critère 4 : « Lire le texte de la dictée » n’apparaît que pour une liste qui a un texte', async ({
	page,
}) => {
	const errors = watchErrors(page);
	await semer(page);
	await gotoHash(page, 'ortho-mode-l-avec');
	await expect(page.locator('#btnRevoir')).toBeVisible();
	await expect(page.locator('#btnTexte')).toBeVisible();

	await gotoHash(page, 'ortho-mode-l-sans');
	await expect(page.locator('#btnRevoir')).toBeVisible();
	await expect(page.locator('#btnTexte')).toHaveCount(0);
	expect(errors).toEqual([]);
});

test('critère 5 : lecture neutre par défaut, mots en gras à la bascule, neutre au retour', async ({
	page,
}) => {
	const errors = watchErrors(page);
	await semer(page);
	await gotoHash(page, 'ortho-mode-l-avec');
	await page.locator('#btnTexte').click();
	await expect(page.locator('.dictee-texte')).toBeVisible();

	await expect(page.locator('#dtCorps p')).toHaveCount(2);
	await expect(page.locator('strong.dictee-texte-cible')).toHaveCount(0);

	const bascule = page.locator('#dtBascule');
	await expect(bascule).toBeEnabled();
	await bascule.click();
	await expect(bascule).toHaveAttribute('aria-pressed', 'true');
	const gras = page.locator('#dtCorps strong.dictee-texte-cible');
	await expect(gras).toHaveCount(2);
	await expect(gras.filter({ hasText: 'framboise' })).toHaveCount(1);
	await expect(gras.filter({ hasText: 'zibulon' })).toHaveCount(1);
	// Annonce aux lecteurs d'écran : le nombre de mots révélés (exigence : le compte est dit).
	await expect(page.locator('#dtStatut')).toContainText('2 mots de la liste sont en gras');

	// 2e clic : on masque, et on l'annonce.
	await bascule.click();
	await expect(page.locator('#dtStatut')).toContainText('ne sont plus en gras');
	await expect(bascule).toHaveAttribute('aria-pressed', 'false');
	await expect(page.locator('strong.dictee-texte-cible')).toHaveCount(0);

	// On révèle de nouveau, puis on quitte et on revient : état neutre (sinon le retour à
	// « neutre » serait déjà acquis par le 2e clic).
	await bascule.click();
	await expect(bascule).toHaveAttribute('aria-pressed', 'true');
	await expect(gras).toHaveCount(2);
	await page.locator('#dtRetour').click();
	await expect(page.locator('#btnTexte')).toBeVisible();
	await page.locator('#btnTexte').click();
	await expect(page.locator('#dtBascule')).toHaveAttribute('aria-pressed', 'false');
	await expect(page.locator('#dtCorps p')).toHaveCount(2);
	await expect(page.locator('strong.dictee-texte-cible')).toHaveCount(0);
	expect(errors).toEqual([]);
});

test('critère 7 [négatif] : lire et basculer ne modifient aucune clé localStorage', async ({
	page,
}) => {
	const errors = watchErrors(page);
	await semer(page);
	const instantane = () =>
		page.evaluate(() => {
			const o: Record<string, string | null> = {};
			for (let i = 0; i < localStorage.length; i++) {
				const k = localStorage.key(i)!;
				o[k] = localStorage.getItem(k);
			}
			return o;
		});
	await gotoHash(page, 'ortho-mode-l-avec');
	await expect(page.locator('#btnTexte')).toBeVisible();
	const avant = await instantane();

	await page.locator('#btnTexte').click();
	await expect(page.locator('#dtBascule')).toBeEnabled();
	await page.locator('#dtBascule').click();
	await expect(page.locator('#dtBascule')).toHaveAttribute('aria-pressed', 'true');
	await page.locator('#dtRetour').click();
	await expect(page.locator('#btnTexte')).toBeVisible();

	expect(await instantane()).toEqual(avant);
	expect(errors).toEqual([]);
});

test('critère 8 [négatif] : vider le texte retire « Lire le texte de la dictée » et le hash renvoie au choix', async ({
	page,
}) => {
	const errors = watchErrors(page);
	await semer(page);
	await gotoHash(page, 'ortho-edit-l-avec');
	await expect(page.locator('#orthoTexte')).toHaveValue(TEXTE_2P);
	await page.locator('#orthoTexte').fill('');
	await page.locator('#orthoSave').click();
	await expect(page).toHaveURL(new RegExp(`#categorie-${ORTHO_CAT}$`));

	await gotoHash(page, 'ortho-mode-l-avec');
	await expect(page.locator('#btnRevoir')).toBeVisible();
	await expect(page.locator('#btnTexte')).toHaveCount(0);

	await gotoHash(page, 'ortho-texte-l-avec');
	await expect(page).toHaveURL(/#ortho-mode-l-avec$/);
	await expect(page.locator('#btnRevoir')).toBeVisible();
	await expect(page.locator('.dictee-texte')).toHaveCount(0);
	expect(errors).toEqual([]);
});

test('critère 9 [négatif] : le texte n’apparaît pas sur la carte de la liste', async ({ page }) => {
	const errors = watchErrors(page);
	await semer(page);
	await gotoHash(page, `categorie-${ORTHO_CAT}`);
	const cat = page.locator('#categorie');
	await expect(cat).toContainText('Avec texte');
	await expect(cat).not.toContainText('mûre');
	await expect(cat).not.toContainText('sous la pomme');
	expect(errors).toEqual([]);
});

test('critère 19 : la dictée prédéfinie « Mots invariables (1) » livre un texte lisible', async ({
	page,
}) => {
	const errors = watchErrors(page);
	const banque: Record<string, unknown> = {};
	const motIdParForme: Record<string, string> = {};
	MOTS_INVARIABLES_1.forEach((m, i) => {
		banque[`p${i}`] = mot(`p${i}`, m);
		motIdParForme[m] = `p${i}`;
	});
	await semer(page, { banque, listes: [], motIdParForme });

	await gotoHash(page, 'ortho-mode-fr-ortho-invariables-1');
	await expect(page.locator('#btnTexte')).toBeVisible();
	await page.locator('#btnTexte').click();
	await expect(page.locator('#dtCorps p').first()).not.toBeEmpty();
	await expect(page.locator('#dtBascule')).toBeEnabled();
	expect(errors).toEqual([]);
});
