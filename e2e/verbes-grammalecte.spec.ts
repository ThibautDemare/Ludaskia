/* ============================================================
   Smoke e2e — #797 : verbes tirés de Grammalecte (variantes, verbes incomplets,
   chargement à la demande). Écrite DEPUIS LES CRITÈRES GELÉS de l'issue (numéros
   cités dans les titres), non depuis le code.

   - 5  : verbe à deux formes justes, les deux comptées justes (mot caché ET dictée),
          la forme AFFICHÉE est la traditionnelle (« étiquette »).
   - 7  : l'aperçu signale l'autre forme (« aussi » + « étiquète »), pas pour « manger ».
   - 8  : un pronom sans forme est désactivé, avec message relié par aria-describedby.
   - 9  : « falloir » est reconnu comme verbe, aperçu « il faut ».
   - 10 : « oeuvrer » tapé sans ligature → « il oeuvre » (pas de « œ »).
   - 13 : (négatif) ouvrir un formulaire vide ne charge aucun fichier verbs-NN.json.

   On teste la présence du mot « aussi » et des formes, pas la phrase exacte.
   ============================================================ */
import { test, expect } from '@playwright/test';
import type { Page } from '@playwright/test';
import { watchErrors, gotoHash, seedAideVue } from './helpers';
import { STUB_VOIX_FR } from './journal-couverture';
import { codeDe, decoderResultat } from './partage-fixtures';
import type { Envoi } from '../src/core/partage/envoi';
import { nouvelIdentifiant } from '../src/core/partage/liens';

/* Saisit un verbe dans la 1re ligne du formulaire et déplie son panneau. */
async function ouvrirPanneauVerbe(page: Page, infinitif: string) {
	await gotoHash(page, 'ortho-new');
	const mot = page.locator('.ortho-mot').first();
	await mot.waitFor();
	await mot.fill(infinitif);
	const suggest = page.locator('.ortho-verbe-suggest').first();
	await expect(suggest).toBeVisible();
	await suggest.click();
	const panneau = page.locator('.ortho-verbe').first();
	await expect(panneau).toBeVisible();
	return panneau;
}

test('critère 7 : « étiqueter » → l’aperçu signale l’autre forme (« aussi » + « étiquète »)', async ({
	page,
}) => {
	const errors = watchErrors(page);
	const panneau = await ouvrirPanneauVerbe(page, 'étiqueter');
	const apercu = panneau.locator('.ortho-verbe-apercu');
	await expect(apercu).toContainText('aussi');
	await expect(apercu).toContainText('étiquète');
	expect(errors).toEqual([]);
});

test('critère 7 (contre-épreuve) : « manger » n’affiche pas « aussi »', async ({ page }) => {
	const errors = watchErrors(page);
	const panneau = await ouvrirPanneauVerbe(page, 'manger');
	const apercu = panneau.locator('.ortho-verbe-apercu');
	// Attente positive d'abord : l'aperçu est rendu (sinon l'absence de « aussi » serait vide de sens).
	await expect(apercu).toContainText('mange');
	await expect(apercu).not.toContainText('aussi');
	expect(errors).toEqual([]);
});

test('critère 8 : « falloir » → le pronom « je » est désactivé, expliqué, et ne se coche pas ; « il » reste coché', async ({
	page,
}) => {
	const errors = watchErrors(page);
	const panneau = await ouvrirPanneauVerbe(page, 'falloir');
	const je = panneau.locator('.ortho-chip-pronom[data-p="0"]');
	const il = panneau.locator('.ortho-chip-pronom[data-p="2"]');

	await expect(je).toHaveAttribute('aria-disabled', 'true');
	await expect(je).not.toHaveAttribute('aria-pressed', 'true');
	// force : Playwright attend sinon indéfiniment qu'un bouton aria-disabled devienne actionnable.
	await je.click({ force: true });
	await expect(je).not.toHaveAttribute('aria-pressed', 'true');

	// Le grisé est expliqué : message visible, relié au pronom.
	const message = panneau.locator('.ortho-verbe-incomplet');
	await expect(message).toBeVisible();
	await expect(message).toContainText('ne se conjugue pas');
	const idMessage = await je.getAttribute('aria-describedby');
	expect(idMessage).toBeTruthy();
	expect(await message.getAttribute('id')).toBe(idMessage);
	// Relectures de la PR : le message nomme le verbe et le pronom (langue), et il n'est pas une
	// région live, car il est lu par aria-describedby (accessibilité).
	await expect(message).toContainText('falloir');
	await expect(message).toContainText('je');
	await expect(message).not.toHaveAttribute('aria-live', /.*/);

	await expect(il).toHaveAttribute('aria-pressed', 'true');
	await expect(il).not.toHaveAttribute('aria-disabled', 'true');

	// « ils », coché d'office (#793), est décoché tant que le verbe ne le conjugue pas.
	const ils = panneau.locator('.ortho-chip-pronom[data-p="5"]');
	await expect(ils).toHaveAttribute('aria-pressed', 'false');

	// Le verbe change : la puce redevient disponible et perd sa description, sans quoi le
	// lecteur d'écran lirait encore un message vide ou périmé. Le choix du parent revient :
	// « ils » est recoché, « je », qu'il n'avait pas choisi, ne l'est pas (relecture qualité).
	await page.locator('.ortho-mot').first().fill('manger');
	await expect(je).not.toHaveAttribute('aria-disabled', 'true');
	await expect(je).not.toHaveAttribute('aria-describedby', /.*/);
	await expect(message).toHaveText('');
	await expect(ils).toHaveAttribute('aria-pressed', 'true');
	await expect(je).toHaveAttribute('aria-pressed', 'false');
	expect(errors).toEqual([]);
});

test('critère 8 (contre-épreuve) : « manger » n’a aucun pronom désactivé ni message', async ({
	page,
}) => {
	const errors = watchErrors(page);
	const panneau = await ouvrirPanneauVerbe(page, 'manger');
	await expect(panneau.locator('.ortho-chip-pronom')).toHaveCount(6);
	await expect(panneau.locator('.ortho-chip-pronom[aria-disabled="true"]')).toHaveCount(0);
	await expect(panneau.locator('.ortho-verbe-incomplet')).toHaveText('');
	expect(errors).toEqual([]);
});

test('critère 9 : « falloir » est reconnu comme verbe et l’aperçu contient « il faut »', async ({
	page,
}) => {
	const errors = watchErrors(page);
	const panneau = await ouvrirPanneauVerbe(page, 'falloir');
	await expect(panneau.locator('.ortho-verbe-apercu')).toContainText('il faut');
	expect(errors).toEqual([]);
});

test('critère 10 : « oeuvrer » tapé sans ligature → aperçu « il oeuvre », sans « œ »', async ({
	page,
}) => {
	const errors = watchErrors(page);
	const panneau = await ouvrirPanneauVerbe(page, 'oeuvrer');
	const apercu = panneau.locator('.ortho-verbe-apercu');
	await expect(apercu).toContainText('il oeuvre');
	await expect(apercu).not.toContainText('œ');
	expect(errors).toEqual([]);
});

test('critère 13 (négatif) : ouvrir un formulaire vide ne charge aucun fichier de verbes', async ({
	page,
}) => {
	const errors = watchErrors(page);
	const requetes: string[] = [];
	// Posé AVANT la navigation : une requête partie au chargement doit être vue.
	page.on('request', (r) => {
		if (/verbs-\d+/.test(r.url())) requetes.push(r.url());
	});
	await gotoHash(page, 'ortho-new');
	await page.locator('.ortho-mot').first().waitFor();
	expect(requetes).toEqual([]);

	// Témoin : le même écouteur voit bien la requête dès qu'un verbe est tapé
	// (sans lui, l'assertion ci-dessus pourrait être vide de sens).
	await page.locator('.ortho-mot').first().fill('manger');
	await expect(page.locator('.ortho-verbe-suggest').first()).toBeVisible();
	expect(requetes.length).toBeGreaterThan(0);
	expect(errors).toEqual([]);
});

/* #662, critère 6 (négatif) : le lexique des formes (`lexique-NNN.json`) ne se charge pas non
   plus à l'ouverture du formulaire. Aucun écran ne l'interroge encore : ce test garde la
   porte pour #798, qui le chargera quand le parent quitte un champ, et qui devra y ajouter le
   témoin positif (une requête vue après la sortie du champ). */
test('#662 critère 6 (négatif) : ouvrir un formulaire vide ne charge aucun fichier du lexique', async ({
	page,
}) => {
	const errors = watchErrors(page);
	const requetes: string[] = [];
	page.on('request', (r) => {
		if (/lexique-\d+/.test(r.url())) requetes.push(r.url());
	});
	await gotoHash(page, 'ortho-new');
	await page.locator('.ortho-mot').first().waitFor();
	await page.locator('.ortho-mot').first().fill('manger');
	await expect(page.locator('.ortho-verbe-suggest').first()).toBeVisible();
	expect(requetes).toEqual([]);
	expect(errors).toEqual([]);
});

/* ---------- Critère 5 : côté enfant ---------- */
const LESSON_ID = 'l-e2e-verbe-variante';
const SEED_VARIANTE = {
	banque: {},
	listes: [
		{
			id: LESSON_ID,
			label: 'Variante',
			motIds: [],
			verbes: [
				{ kind: 'verbe', infinitif: 'étiqueter', pronoms: [2], temps: ['present'], complement: '' },
			],
			createdAt: 1,
			updatedAt: 1,
		},
	],
	motIdParForme: {},
};

/* Lance la liste dans le mode demandé, jusqu'à la saisie. */
async function jouerVerbeVariante(page: Page, mode: 'motCache' | 'dictee'): Promise<void> {
	await page.addInitScript(STUB_VOIX_FR);
	await page.addInitScript((s) => {
		localStorage.setItem('e2e/ludaskia_ortho', JSON.stringify(s));
	}, SEED_VARIANTE);
	await seedAideVue(page);
	await gotoHash(page, 'ortho-mode-' + LESSON_ID);
	await page.locator(`.mode-btn[data-mode="${mode}"]`).click();
	if (mode === 'motCache') {
		// La forme AFFICHÉE est la traditionnelle (exigence, pas une formulation).
		const affiche = page.locator('#motAffiche');
		await expect(affiche).toBeVisible();
		const texte = ((await affiche.textContent()) ?? '').replace(/\s/g, '');
		expect(texte).toContain('étiquette');
		expect(texte).not.toContain('étiquète');
		await page.locator('#btnCacher').click();
	}
	await expect(page.locator('#orthoInput')).toBeVisible();
}

for (const mode of ['motCache', 'dictee'] as const) {
	test(`critère 5 (${mode}) : « il étiquète » est compté juste (forme traditionnelle affichée en mot caché)`, async ({
		page,
	}) => {
		const errors = watchErrors(page);
		await jouerVerbeVariante(page, mode);
		await page.locator('#orthoInput').fill('étiquète');
		await page.locator('#btnVerifMot').click();
		await expect(page.locator('.fb-ok')).toBeVisible();
		expect(errors).toEqual([]);
	});

	test(`critère 5 (${mode}, contre-épreuve) : la forme traditionnelle est comptée juste, une graphie fausse ne l’est pas`, async ({
		page,
	}) => {
		const errors = watchErrors(page);
		await jouerVerbeVariante(page, mode);
		await page.locator('#orthoInput').fill('étiquete');
		await page.locator('#btnVerifMot').click();
		await expect(page.locator('.fb-ok')).toHaveCount(0);
		await page.locator('#orthoInput').fill('étiquette');
		await page.locator('#btnVerifMot').click();
		await expect(page.locator('.fb-ok')).toBeVisible();
		expect(errors).toEqual([]);
	});
}

/* ---------- Critère 5, dictée REÇUE PAR LIEN (séance partagée, #734) ---------- */

/* Un lien de dictée d'un seul mot « étiquette », avec ou sans la variante « étiquète ». */
async function resultatDeDictee(
	page: Page,
	variantes: string[] | undefined,
	saisie: string,
): Promise<{ statut: string; attendue: string }> {
	await page.addInitScript(STUB_VOIX_FR);
	const envoi = {
		id: nouvelIdentifiant(),
		libelle: 'Dictée du lundi',
		nature: 'dictee',
		niveau: 'ce2',
		lecon: 'fr-ortho-invariables-1',
		mots: [{ mot: 'étiquette', ...(variantes ? { variantes } : {}) }],
	} as unknown as Envoi;
	await gotoHash(page, `envoi/${await codeDe(envoi)}`);
	await page.locator('#partageCommencer').click();
	await page.locator('#sheets .sprint-stage #orthoInput').fill(saisie);
	await page.locator('[data-partage-valider]').click();
	await expect(page.locator('#partageFin')).toBeVisible();
	const lien = await page.locator('#partageLien').inputValue();
	const r = await decoderResultat(lien.slice(lien.indexOf('#resultat/') + '#resultat/'.length));
	if (!r.ok) throw new Error(`résultat non décodable : ${r.raison}`);
	return r.valeur.reponses[0];
}

for (const [saisie, statut] of [
	['étiquète', 'juste'],
	['étiquette', 'juste'],
	['étiquete', 'faux'],
] as const) {
	test(`critère 5 (dictée reçue par lien, variante transportée) : « ${saisie} » est compté ${statut}`, async ({
		page,
	}) => {
		const errors = watchErrors(page);
		const rep = await resultatDeDictee(page, ['étiquète'], saisie);
		expect(rep.statut).toBe(statut);
		expect(errors).toEqual([]);
	});
}

test('critère 5 (dictée reçue par lien, contre-épreuve) : sans variante transportée, « étiquète » est refusé', async ({
	page,
}) => {
	const errors = watchErrors(page);
	const rep = await resultatDeDictee(page, undefined, 'étiquète');
	expect(rep.statut).toBe('faux');
	expect(errors).toEqual([]);
});
