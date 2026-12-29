/* ============================================================
   Calcul mental CM1 — Estimer une somme ou une différence (#824)
   — smoke e2e.
   Leçon QCM CM1, un seul mode. La bonne réponse n'est jamais lue dans le DOM : elle
   est RECALCULÉE depuis l'énoncé affiché (chaque nombre arrondi à son premier rang,
   puis l'opération), sinon le test validerait ce que l'appli croit juste.
   ============================================================ */
import { test, expect, type Page } from '@playwright/test';
import { gotoHash, horsDecembre, watchErrors } from './helpers';
import { CLEAR_PIN } from './journal-couverture';

const ID = 'math-estimer-somme-difference';
const item = `.lesson-item[data-id="${ID}"]`;

const profil = (niveau: 'ce2' | 'cm1') =>
	`localStorage.setItem('ludaskia_profiles', JSON.stringify({ list: [{ uuid: 'e2e', name: 'E2E', emoji: '\\uD83E\\uDD8A', updatedAt: 1, niveauReference: '${niveau}' }], active: 'e2e' }));`;

const arrondi = (n: number): number => {
	const rang = 10 ** (String(n).length - 1);
	return Math.round(n / rang) * rang;
};

/* « 6182 + 315, c'est environ… » → l'expression et l'estimation attendue. */
function lireEnonce(texte: string): { expression: string; attendu: string } {
	const m = texte.match(/(\d+)\s*([+\-−])\s*(\d+)/);
	if (!m) throw new Error(`Énoncé illisible : « ${texte} »`);
	const [expression, x, op, y] = m;
	const a = arrondi(Number(x));
	const b = arrondi(Number(y));
	return { expression, attendu: String(op === '+' ? a + b : a - b) };
}

const choix = (page: Page) => page.locator('#lqcmChoices .sprint-choice');

async function ouvrirLecon(page: Page) {
	await gotoHash(page, `lecon-${ID}`);
	await expect(choix(page)).toHaveCount(4);
	const { expression, attendu } = lireEnonce(await page.locator('.sprint-q-qcm').innerText());
	const textes = (await choix(page).allInnerTexts()).map((t) => t.trim());
	return { expression, attendu, textes };
}

test.beforeEach(async ({ page }) => {
	await horsDecembre(page);
});

test.describe('profil CM1', () => {
	test.beforeEach(async ({ page }) => {
		await page.addInitScript(profil('cm1'));
	});

	test('#824 : la leçon est listée en Calcul mental au CM1', async ({ page }) => {
		const errors = watchErrors(page);
		await gotoHash(page, 'categorie-math-calcul-mental');
		await expect(page.locator(item)).toBeVisible();
		expect(errors).toEqual([]);
	});

	test('#824 : ouverture directe (un seul mode) et quatre choix à 4 chiffres', async ({ page }) => {
		const errors = watchErrors(page);
		const { attendu, textes } = await ouvrirLecon(page);
		await expect(page.locator('.mode-btn')).toHaveCount(0);
		for (const t of textes) expect(t).toMatch(/^[1-9]\d{3}$/);
		expect(new Set(textes).size).toBe(4);
		expect(textes).toContain(attendu);
		expect(errors).toEqual([]);
	});

	test('#824 : l’écran de la leçon affiche la consigne d’estimation', async ({ page }) => {
		const errors = watchErrors(page);
		await ouvrirLecon(page);
		// Libellé voulu au mot près : la consigne validée EST l'objet du test.
		await expect(page.getByText('Estime le résultat, sans le calculer exactement.')).toBeVisible();
		expect(errors).toEqual([]);
	});

	test('#824 : le choix recalculé depuis l’énoncé est marqué juste', async ({ page }) => {
		const errors = watchErrors(page);
		const { attendu, textes } = await ouvrirLecon(page);
		await choix(page).nth(textes.indexOf(attendu)).click();
		await expect(page.locator('#lqcmFeedback .lqcm-ok')).toBeVisible();
		await expect(page.locator('#lqcmFeedback .lqcm-ko')).toHaveCount(0);
		expect(errors).toEqual([]);
	});

	test('#824 crit. 2 : une erreur est expliquée et arrive au journal encadrant', async ({
		page,
	}) => {
		const errors = watchErrors(page);
		await page.addInitScript(CLEAR_PIN);
		const { expression, attendu, textes } = await ouvrirLecon(page);
		const faux = textes.find((t) => t !== attendu)!;
		await choix(page).nth(textes.indexOf(faux)).click();
		await expect(page.locator('#lqcmFeedback .lqcm-ko')).toContainText(attendu);
		await expect(page.locator('#lqcmFeedback .lqcm-expl')).toHaveText(/^On arrondit/);
		await expect(page.locator('#lqcmFeedback .lqcm-expl')).toContainText(attendu);

		await gotoHash(page, 'encadrant');
		const carte = page.locator('.enc-err-lecon');
		await expect(carte).toHaveCount(1);
		await carte.locator('.enc-err-sum').click();
		await expect(carte.locator('.enc-err-q')).toHaveCount(1);
		await expect(carte.locator('.enc-err-q')).toContainText(expression);
		await expect(carte.locator('.enc-err-donnee')).toHaveText(
			new RegExp(`Réponse donnée\\s*:\\s*${faux}\\b`),
		);
		await expect(carte.locator('.enc-err-bonne')).toHaveText(
			new RegExp(`Réponse attendue\\s*:\\s*${attendu}\\b`),
		);
		expect(errors).toEqual([]);
	});

	test('#824 crit. 3 : fiche imprimée avec consigne, 4 cases par item et corrigé juste', async ({
		page,
	}) => {
		const errors = watchErrors(page);
		await page.addInitScript(() => {
			window.print = () => window.dispatchEvent(new Event('beforeprint'));
		});
		await gotoHash(page, 'bilan-cat-math-calcul-mental');
		await page.locator('#bcSelectNone').click();
		await page.locator(`.bc-lesson-check[value="${ID}"]`).check();
		await page.locator('#bcCorrige').check();
		await page.locator('#bcPrint').click();

		const sheets = page.locator('#sheets');
		await expect(sheets.locator('.cover-corrige')).toBeAttached();
		// Libellé voulu au mot près : sans lui, l'enfant poserait l'opération exacte.
		await expect(
			sheets
				.locator('.bloc-consigne', {
					hasText: 'Estime sans calculer exactement, puis coche la bonne réponse.',
				})
				.first(),
		).toBeVisible();

		const items = await sheets.locator('.qcm-print-choices').evaluateAll((listes) =>
			listes.map((ul) => ({
				enonce: ul.previousElementSibling?.textContent ?? '',
				cases: ul.querySelectorAll('.qcm-print-box').length,
				choix: [...ul.querySelectorAll('.qcm-print-label')].map((l) => l.textContent!.trim()),
				coches: [...ul.querySelectorAll('li')]
					.filter((li) => li.querySelector('.qcm-print-box--checked'))
					.map((li) => li.querySelector('.qcm-print-label')!.textContent!.trim()),
			})),
		);
		for (const i of items) {
			expect(i.cases, i.enonce).toBe(4);
			expect(i.choix, i.enonce).toHaveLength(4);
		}
		const vierges = items.filter((i) => i.coches.length === 0);
		const corriges = items.filter((i) => i.coches.length > 0);
		expect(vierges.length).toBeGreaterThan(0);
		// Le corrigé suit la fiche : mêmes énoncés, mêmes choix, même ordre.
		expect(corriges.map((i) => [i.enonce, i.choix])).toEqual(
			vierges.map((i) => [i.enonce, i.choix]),
		);
		for (const i of corriges) {
			expect(i.coches, i.enonce).toEqual([lireEnonce(i.enonce).attendu]);
		}
		expect(errors).toEqual([]);
	});
});

test('#824 : la leçon est absente du Calcul mental au CE2', async ({ page }) => {
	const errors = watchErrors(page);
	await page.addInitScript(profil('ce2'));
	await gotoHash(page, 'categorie-math-calcul-mental');
	// Témoin : la liste est bien rendue avant de conclure à une absence.
	await expect(page.locator('.lesson-item').first()).toBeVisible();
	await expect(page.locator(item)).toHaveCount(0);
	expect(errors).toEqual([]);
});
