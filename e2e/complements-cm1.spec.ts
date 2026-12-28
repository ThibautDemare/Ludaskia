/* ============================================================
   Smoke e2e — Compléments du verbe (#757, CM1) : objet ou circonstanciel, COD ou COI,
   remplacement par un pronom.

   Ces widgets n'exposent pas la réponse dans le DOM. Le tirage est donc FIGÉ
   (`Math.random` à graine) : un premier passage lit la correction affichée, un
   rechargement rejoue la MÊME question et y répond juste. Aucune banque recopiée ici.
   ============================================================ */
import { test, expect, type Page } from '@playwright/test';
import { gotoHash, horsDecembre, seedAideVue, watchErrors } from './helpers';

/* Posé AVANT `gotoHash`, dont l'amorçage préserve le niveau déjà fixé. */
const SEED_CM1 = `(() => {
	localStorage.setItem('ludaskia_profiles', JSON.stringify({ list: [{ uuid: 'e2e', name: 'E2E', emoji: '\\uD83E\\uDD8A', updatedAt: 1, niveauReference: 'cm1' }], active: 'e2e' }));
	localStorage.removeItem('ludaskia_encadrant_lock');
})();`;

const TIRAGE_FIGE = `(() => {
	let s = 757;
	Math.random = () => (s = (s * 48271) % 2147483647) / 2147483647;
})();`;

const SEGMENT = ['fr-gram-complement-objet-cc', 'fr-gram-cod-coi'];
const PRONOM = 'fr-gram-pronom-objet';

test.beforeEach(async ({ page }) => {
	await horsDecembre(page); // la modale d'un trophée de décembre intercepterait les clics (#785)
	await seedAideVue(page);
	await page.addInitScript(SEED_CM1);
});

/* Frappe les deux bornes d'un bloc (rangs des mots) puis vérifie. */
async function delimiter(page: Page, debut: number, fin: number): Promise<void> {
	const mots = page.locator('.lseg-mot');
	await mots.nth(debut).click();
	await mots.nth(fin).click();
	await page.locator('#lclicVerif').click();
}

async function toutDelimiter(page: Page): Promise<void> {
	const mots = page.locator('.lseg-mot');
	await mots.first().waitFor();
	await delimiter(page, 0, (await mots.count()) - 1);
}

async function verifierJournal(page: Page): Promise<void> {
	await gotoHash(page, 'encadrant');
	const carte = page.locator('.enc-err-lecon');
	await expect(carte).toHaveCount(1);
	await carte.locator('.enc-err-sum').click();
	await expect(carte.locator('.enc-err-q').first()).not.toBeEmpty();
	await expect(carte.locator('.enc-err-donnee').first()).toHaveText(/Réponse donnée\s*:\s*\S/);
	await expect(carte.locator('.enc-err-bonne').first()).toHaveText(/Réponse attendue\s*:\s*\S/);
}

for (const id of SEGMENT) {
	test(`#757 ${id} : le bon groupe désigné est marqué juste`, async ({ page }) => {
		const errors = watchErrors(page);
		await page.addInitScript(TIRAGE_FIGE);
		await gotoHash(page, `lecon-${id}`);

		// 1er passage : toute la phrase (toujours faux), la correction désigne le groupe.
		const phrase = page.locator('.lseg-phrase');
		await phrase.waitFor();
		const enonce = await phrase.innerText();
		await toutDelimiter(page);
		await expect(page.locator('.lqcm-ko')).toBeVisible();
		const rangs = await page
			.locator('.lseg-mot')
			.evaluateAll((els) => els.flatMap((el, i) => (el.classList.contains('correct') ? [i] : [])));
		expect(rangs.length).toBeGreaterThan(0);

		// 2e passage : même question, réponse juste.
		await page.reload({ waitUntil: 'networkidle' });
		await expect(phrase).toHaveText(/\S/);
		expect(await phrase.innerText()).toBe(enonce);
		await delimiter(page, rangs[0], rangs[rangs.length - 1]);
		await expect(page.locator('.lqcm-ok')).toBeVisible();
		await expect(page.locator('.lseg-mot.wrong')).toHaveCount(0);
		expect(errors).toEqual([]);
	});

	test(`#757 ${id} : une erreur remonte au journal encadrant`, async ({ page }) => {
		const errors = watchErrors(page);
		await gotoHash(page, `lecon-${id}`);
		await toutDelimiter(page);
		await expect(page.locator('.lqcm-ko')).toBeVisible();
		await verifierJournal(page);
		expect(errors).toEqual([]);
	});
}

test(`#757 ${PRONOM} : bonne phrase marquée juste, mauvaise phrase au journal`, async ({
	page,
}) => {
	const errors = watchErrors(page);
	await page.addInitScript(TIRAGE_FIGE);
	await gotoHash(page, `lecon-${PRONOM}`);
	const choix = page.locator('#lqcmChoices .sprint-choice');
	const question = page.locator('.sprint-q-qcm');

	await choix.first().waitFor();
	await expect(choix).toHaveCount(4);
	const enonce = await question.innerText();
	await choix.first().click();
	await page.locator('.lqcm-ok, .lqcm-ko').first().waitFor();
	const bon = await choix.evaluateAll((els) =>
		els.findIndex((el) => el.classList.contains('correct')),
	);
	expect(bon).toBeGreaterThanOrEqual(0);

	// Même question rechargée : la bonne phrase est marquée juste.
	await page.reload({ waitUntil: 'networkidle' });
	await choix.first().waitFor();
	expect(await question.innerText()).toBe(enonce);
	await choix.nth(bon).click();
	await expect(page.locator('.lqcm-ok')).toBeVisible();

	// Journal : repartir d'un journal vide, puis rater la même question.
	await page.evaluate(() => localStorage.removeItem('e2e/ludaskia_erreurs'));
	await page.reload({ waitUntil: 'networkidle' });
	await choix.first().waitFor();
	await choix.nth((bon + 1) % 4).click();
	await expect(page.locator('.lqcm-ko')).toBeVisible();
	await verifierJournal(page);
	expect(errors).toEqual([]);
});

/* ---------- Énoncé à gras d'un seul bloc (écran) ---------- */

for (const id of [PRONOM, 'fr-vocab-polysemie']) {
	test(`#757 ${id} : l'énoncé à gras forme un seul bloc, hors flex`, async ({ page }) => {
		const errors = watchErrors(page);
		await gotoHash(page, `lecon-${id}`);
		const gras = page.locator('.sprint-q-qcm strong');
		await expect(gras.first()).toBeVisible();
		const parent = await gras.first().evaluate((el) => {
			const p = el.parentElement!;
			return { bloc: p.matches('span.enonce-bloc'), display: getComputedStyle(p).display };
		});
		expect(parent.bloc).toBe(true);
		expect(parent.display).not.toContain('flex');
		expect(errors).toEqual([]);
	});
}

test("#757 un énoncé sans gras n'est pas enveloppé", async ({ page }) => {
	const errors = watchErrors(page);
	await gotoHash(page, 'lecon-fr-homophones-a');
	const question = page.locator('.sprint-q-qcm');
	await expect(question).toBeVisible();
	await expect(question.locator('strong')).toHaveCount(0);
	await expect(page.locator('.enonce-bloc')).toHaveCount(0);
	expect(errors).toEqual([]);
});

/* ---------- Face papier « Souligne » ---------- */

test('#757 fr-gram-cod-coi imprimé : la feuille fait souligner, le corrigé souligne le groupe', async ({
	page,
}) => {
	const errors = watchErrors(page);
	// `window.print` → `beforeprint` construit #sheets, sans boîte de dialogue.
	await page.addInitScript(() => {
		window.print = () => window.dispatchEvent(new Event('beforeprint'));
	});
	await gotoHash(page, 'bilan-custom');
	await page.locator('#bcSelectNone').click();
	// Les leçons vivent dans des accordéons fermés : on coche par le DOM.
	await page.locator('.bc-lesson-check[value="fr-gram-cod-coi"]').evaluate((el) => {
		(el as HTMLInputElement).checked = true;
		el.dispatchEvent(new Event('change', { bubbles: true }));
	});
	await page.locator('#bcCorrige').check();
	await page.locator('#bcPrint').click();
	await page.emulateMedia({ media: 'print' });

	const demande = page.locator('#sheets .souligner-demande').first();
	const phrase = page.locator('#sheets .souligner-phrase').first();
	await expect(demande).toBeVisible();
	await expect(demande).toContainText(/^Souligne le CO[DI]/);
	await expect(phrase).toBeVisible();
	await expect(page.locator('#sheets input.ans')).toHaveCount(0);

	// Chaque phrase sort deux fois : nue sur la feuille, puis soulignée au corrigé.
	const phrases = await page.locator('#sheets .souligner-phrase').evaluateAll((els) =>
		els.map((el) => ({
			texte: el.textContent!,
			traits: [...el.querySelectorAll('u')].map((u) => u.textContent!),
		})),
	);
	const nues = phrases.filter((x) => x.traits.length === 0);
	const corrigees = phrases.filter((x) => x.traits.length > 0);
	expect(nues.length).toBeGreaterThan(0);
	expect(corrigees.map((x) => x.texte)).toEqual(nues.map((x) => x.texte));
	for (const { texte, traits } of corrigees) {
		expect(traits).toHaveLength(1);
		expect(traits[0].trim()).not.toBe('');
		expect(traits[0].length).toBeLessThan(texte.length / 2 + 10); // un groupe, pas la phrase
	}
	expect(errors).toEqual([]);
});

/* ---------- Énoncé à gras d'un seul bloc (révision) ---------- */

test(`#757 ${PRONOM} en révision : l'énoncé à gras forme un seul bloc, hors flex`, async ({
	page,
}) => {
	const errors = watchErrors(page);
	await page.addInitScript(
		`localStorage.setItem('e2e/ludaskia_lessonRevision', JSON.stringify({ '${PRONOM}@cm1': { palier: 0, prochaineRevision: 1, reussites: 0, dernierTest: null } }));`,
	);
	await gotoHash(page, 'revision-espacee');
	const gras = page.locator('.rev-q strong');
	await expect(gras).toBeVisible();
	const parent = await gras.evaluate((el) => {
		const p = el.parentElement!;
		return { bloc: p.matches('span.enonce-bloc'), display: getComputedStyle(p).display };
	});
	expect(parent.bloc).toBe(true);
	expect(parent.display).not.toContain('flex');
	expect(errors).toEqual([]);
});
