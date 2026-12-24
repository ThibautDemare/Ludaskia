/* ============================================================
   Smoke e2e — Français CM1 (#755) : accord sujet-verbe, participe passé avec être,
   homophones et adverbes rouverts au CM1 ; « Nom ou verbe ? » et « Les mots à plusieurs
   sens » créées.

   Robuste au tirage : aucune assertion ne dépend d'une phrase précise, les bonnes
   réponses sont lues dans le DOM (`data-answer`) ou cherchées en jouant.
   ============================================================ */
import { test, expect, type Page } from '@playwright/test';
import { gotoHash, horsDecembre, seedAideVue, watchErrors } from './helpers';

/* Posé AVANT `gotoHash`, dont l'amorçage préserve le niveau déjà fixé. */
const SEED_CM1 = `(() => {
	localStorage.setItem('ludaskia_profiles', JSON.stringify({ list: [{ uuid: 'e2e', name: 'E2E', emoji: '\\uD83E\\uDD8A', updatedAt: 1, niveauReference: 'cm1' }], active: 'e2e' }));
	localStorage.removeItem('ludaskia_encadrant_lock');
})();`;

const HOMOPHONES = ['a', 'et', 'on', 'son', 'ou'].map((p) => `fr-homophones-${p}`);

test.beforeEach(async ({ page }) => {
	await horsDecembre(page); // la modale d'un trophée de décembre intercepterait les clics (#785)
	await seedAideVue(page);
});

async function cm1(page: Page, hash: string): Promise<void> {
	await page.addInitScript(SEED_CM1);
	await gotoHash(page, hash);
}

/* Répond au QCM affiché (premier choix) : un retour doit apparaître. */
async function jouerQcm(page: Page): Promise<void> {
	const choix = page.locator('#lqcmChoices .sprint-choice');
	await choix.first().waitFor();
	expect(await choix.count()).toBeGreaterThanOrEqual(2);
	await choix.first().click();
	await expect(page.locator('#lqcmFeedback')).toBeVisible();
}

/* La bonne réponse d'un QCM n'est pas dans le DOM avant correction : on change de rang à
   chaque question jusqu'à en rater une. */
async function raterUnQcm(page: Page): Promise<void> {
	const choix = page.locator('#lqcmChoices .sprint-choice');
	const retour = page.locator('.lqcm-ok, .lqcm-ko');
	for (let tour = 0; tour < 8; tour++) {
		await choix.first().waitFor();
		await choix.nth(tour % (await choix.count())).click();
		await retour.first().waitFor();
		if (await page.locator('.lqcm-ko').isVisible()) return;
		await page.locator('#lqcmActions button').click();
		await expect(retour).toHaveCount(0);
	}
	throw new Error('Aucune réponse fausse en 8 questions.');
}

async function ouvrirNomOuVerbe(page: Page, mode: 'saisie' | 'qcm'): Promise<void> {
	await cm1(page, 'mode-fr-gram-nom-ou-verbe');
	await page.locator(`.mode-btn[data-mode="${mode}"]`).click();
}

/* ---------- Catalogue CM1 (critères 1 et 15) ---------- */

test('#755 critère 1 : CM1, la Grammaire liste accord, adverbes et « Nom ou verbe ? »', async ({
	page,
}) => {
	const errors = watchErrors(page);
	await cm1(page, 'categorie-fr-grammaire');
	const titre = (id: string) => page.locator(`.lesson-item[data-id="${id}"] .lz-title`);
	await expect(titre('fr-gram-accord-sujet-verbe')).toBeVisible();
	// Libellés au mot près : ce sont eux l'objet (libellé par niveau).
	await expect(titre('fr-gram-classes')).toHaveText('Les adverbes');
	await expect(titre('fr-gram-nom-ou-verbe')).toHaveText('Nom ou verbe ?');
	expect(errors).toEqual([]);
});

test('#755 critère 1 : CM1, le Vocabulaire liste « Les mots à plusieurs sens »', async ({
	page,
}) => {
	const errors = watchErrors(page);
	await cm1(page, 'categorie-fr-vocabulaire');
	await expect(page.locator('.lesson-item[data-id="fr-vocab-polysemie"]')).toBeVisible();
	expect(errors).toEqual([]);
});

test('#755 critère 15 : CM1, l’Orthographe propose les cinq homophones et le participe passé', async ({
	page,
}) => {
	const errors = watchErrors(page);
	await cm1(page, 'categorie-fr-orthographe');
	for (const id of [...HOMOPHONES, 'fr-accords-participe-etre']) {
		await expect(page.locator(`[data-lecon="${id}"]`)).toBeVisible();
	}
	await page.locator('[data-lecon="fr-homophones-on"]').click();
	await jouerQcm(page);
	expect(errors).toEqual([]);
});

/* ---------- Les leçons se jouent au CM1 ---------- */

test('#755 critère 5 : CM1, accord sujet-verbe joue une phrase à trou, pas le sujet isolé', async ({
	page,
}) => {
	const errors = watchErrors(page);
	await cm1(page, 'lecon-fr-gram-accord-sujet-verbe');
	const enonce = page.locator('.sprint-q-qcm');
	await expect(enonce).toBeVisible();
	await expect(enonce).not.toContainText('→'); // la flèche est la forme CE2 « sujet (verbe) → ? »
	await jouerQcm(page);
	expect(errors).toEqual([]);
});

test('#755 critère 13 : CM1, participe passé avec être, sujet non mis en évidence', async ({
	page,
}) => {
	const errors = watchErrors(page);
	await cm1(page, 'lecon-fr-accords-participe-etre');
	const enonce = page.locator('.sprint-q-qcm');
	await expect(enonce).toBeVisible();
	await expect(enonce.locator('strong')).toHaveCount(0);
	await jouerQcm(page);
	expect(errors).toEqual([]);
});

test('#755 critère 17 : CM1, « Les adverbes » se joue', async ({ page }) => {
	const errors = watchErrors(page);
	await cm1(page, 'lecon-fr-gram-classes');
	await jouerQcm(page);
	expect(errors).toEqual([]);
});

test('#755 critère 10 : CM1, « Nom ou verbe ? » en saisie corrige les bonnes réponses', async ({
	page,
}) => {
	const errors = watchErrors(page);
	await ouvrirNomOuVerbe(page, 'saisie');
	const champs = page.locator('#sheets input.ans');
	await champs.first().waitFor();
	const n = await champs.count();
	for (let i = 0; i < n; i++) {
		await champs.nth(i).fill((await champs.nth(i).getAttribute('data-answer'))!);
	}
	await page.locator('#btnVerify').click();
	await expect(page.locator('.mark.correct')).toHaveCount(n);
	expect(errors).toEqual([]);
});

test('#755 critère 12 : CM1, « Nom ou verbe ? » en QCM, la correction dit nom ou verbe', async ({
	page,
}) => {
	const errors = watchErrors(page);
	await ouvrirNomOuVerbe(page, 'qcm');
	await expect(page.locator('#lqcmChoices .sprint-choice')).toHaveCount(3);
	await jouerQcm(page);
	await expect(page.locator('.lqcm-expl')).toContainText(/\b(nom|verbe)\b/);
	expect(errors).toEqual([]);
});

test('#755 critère 19 : CM1, la polysémie fait choisir un sens et donne un retour', async ({
	page,
}) => {
	const errors = watchErrors(page);
	await cm1(page, 'lecon-fr-vocab-polysemie');
	await jouerQcm(page);
	expect(errors).toEqual([]);
});

/* ---------- Ce qui ne doit pas changer au CE2 (critère 21) ---------- */

test('#755 critère 21 : CE2, les leçons CM1 ne sont pas listées, le libellé CE2 reste', async ({
	page,
}) => {
	const errors = watchErrors(page);
	await gotoHash(page, 'categorie-fr-grammaire');
	// Attendu d'abord : sans lui, « count 0 » passerait sur un écran pas encore rendu.
	await expect(page.locator('.lesson-item[data-id="fr-gram-classes"] .lz-title')).toHaveText(
		'Classes de mots, articles, adverbes',
	);
	await expect(page.locator('.lesson-item[data-id="fr-gram-nom-ou-verbe"]')).toHaveCount(0);

	await gotoHash(page, 'categorie-fr-vocabulaire');
	await expect(page.locator('.lesson-item[data-id="fr-vocab-sens"]')).toBeVisible();
	await expect(page.locator('.lesson-item[data-id="fr-vocab-polysemie"]')).toHaveCount(0);
	expect(errors).toEqual([]);
});

/* ---------- Journal encadrant (critère 3, #391) ---------- */

async function verifierJournal(page: Page): Promise<void> {
	await gotoHash(page, 'encadrant');
	const carte = page.locator('.enc-err-lecon');
	await expect(carte).toHaveCount(1);
	await carte.locator('.enc-err-sum').click();
	await expect(carte.locator('.enc-err-q').first()).not.toBeEmpty();
	await expect(carte.locator('.enc-err-donnee').first()).toHaveText(/Réponse donnée\s*:\s*\S/);
	await expect(carte.locator('.enc-err-bonne').first()).toHaveText(/Réponse attendue\s*:\s*\S/);
}

test('#755 critère 3 : CM1, erreur « Nom ou verbe ? » en saisie au journal', async ({ page }) => {
	const errors = watchErrors(page);
	await ouvrirNomOuVerbe(page, 'saisie');
	const champ = page.locator('#sheets input.ans').first();
	await champ.fill((await champ.getAttribute('data-answer')) + 'x');
	await page.locator('#btnVerify').click();
	await expect(page.locator('.mark.wrong').first()).toBeVisible();
	await verifierJournal(page);
	expect(errors).toEqual([]);
});

test('#755 critère 3 : CM1, erreur « Nom ou verbe ? » en QCM au journal', async ({ page }) => {
	const errors = watchErrors(page);
	await ouvrirNomOuVerbe(page, 'qcm');
	await raterUnQcm(page);
	await verifierJournal(page);
	expect(errors).toEqual([]);
});

test('#755 critère 3 : CM1, erreur de polysémie au journal', async ({ page }) => {
	const errors = watchErrors(page);
	await cm1(page, 'lecon-fr-vocab-polysemie');
	await raterUnQcm(page);
	await verifierJournal(page);
	expect(errors).toEqual([]);
});

/* ---------- Bilan imprimé (critère 4) ---------- */

test('#755 critère 4 : bilan imprimé, le bloc « Nom ou verbe ? » dit quoi écrire', async ({
	page,
}) => {
	const errors = watchErrors(page);
	await page.addInitScript(() => {
		window.print = () => window.dispatchEvent(new Event('beforeprint'));
	});
	await cm1(page, 'bilan-custom');
	await page.locator('#bcSelectNone').click();
	// Les leçons vivent dans des accordéons fermés : on coche par le DOM.
	await page.locator('.bc-lesson-check[value="fr-gram-nom-ou-verbe"]').evaluate((el) => {
		(el as HTMLInputElement).checked = true;
		el.dispatchEvent(new Event('change', { bubbles: true }));
	});
	await page.locator('#bcPrint').click();
	await page.emulateMedia({ media: 'print' });

	const bloc = page.locator('#sheets .bloc').first();
	await expect(bloc).toBeVisible();
	// Libellé intentionnel : sans « entre parenthèses », l'énoncé imprimé ne dit pas quoi écrire.
	await expect(bloc.locator('.bloc-consigne')).toContainText('entre parenthèses');
	await expect(bloc.locator('.bop').first()).toContainText(/\(\p{L}+\)/u);
	expect(errors).toEqual([]);
});
