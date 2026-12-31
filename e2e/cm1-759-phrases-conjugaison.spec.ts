/* ============================================================
   Smoke e2e — Français CM1 (#759) : phrases interrogative et exclamative, marques du
   verbe, radicaux qui changent.

   Robuste au tirage : les bonnes réponses sont lues dans le DOM (`data-answer`), cherchées
   en jouant, ou relues sur un tirage rejoué à graine fixe.
   ============================================================ */
import { test, expect, type Page } from '@playwright/test';
import { gotoHash, horsDecembre, seedAideVue, watchErrors } from './helpers';

/* Posé AVANT `gotoHash`, dont l'amorçage préserve le niveau déjà fixé. */
const SEED_CM1 = `(() => {
	localStorage.setItem('ludaskia_profiles', JSON.stringify({ list: [{ uuid: 'e2e', name: 'E2E', emoji: '\\uD83E\\uDD8A', updatedAt: 1, niveauReference: 'cm1' }], active: 'e2e' }));
	localStorage.removeItem('ludaskia_encadrant_lock');
})();`;

const LECONS_QCM = [
	'fr-gram-interrogative',
	'fr-gram-transfo-interrogative',
	'fr-gram-exclamative',
	'fr-gram-transfo-exclamative',
	'fr-conj-marques-1er-groupe',
	'fr-conj-marques-2e-groupe',
];
const LECONS_SAISIE = [
	'fr-conj-radical-ger-cer',
	'fr-conj-radical-oyer-uyer',
	'fr-conj-radical-e-ouvert',
];

test.beforeEach(async ({ page }) => {
	await horsDecembre(page);
	await seedAideVue(page);
});

async function cm1(page: Page, hash: string): Promise<void> {
	await page.addInitScript(SEED_CM1);
	await gotoHash(page, hash);
}

/* ---------- Les neuf leçons s'ouvrent ---------- */

for (const id of LECONS_QCM) {
	test(`#759 : CM1, ${id} s'ouvre sur un QCM`, async ({ page }) => {
		const errors = watchErrors(page);
		await cm1(page, `lecon-${id}`);
		await expect(page.locator('.sprint-q-qcm')).toContainText(/\p{L}/u);
		const choix = page.locator('#lqcmChoices .sprint-choice');
		await choix.first().click();
		await expect(page.locator('#lqcmFeedback')).toBeVisible();
		expect(errors).toEqual([]);
	});
}

for (const id of LECONS_SAISIE) {
	test(`#759 : CM1, ${id} s'ouvre en saisie`, async ({ page }) => {
		const errors = watchErrors(page);
		await cm1(page, `lecon-${id}`);
		const champ = page.locator('#sheets input.ans').first();
		await expect(champ).toBeVisible();
		await expect(champ).toHaveAttribute('data-answer', /\p{L}/u);
		expect(errors).toEqual([]);
	});
}

/* ---------- Journal encadrant (#391) ---------- */

async function verifierJournal(page: Page): Promise<void> {
	await gotoHash(page, 'encadrant');
	const carte = page.locator('.enc-err-lecon');
	await expect(carte).toHaveCount(1);
	await carte.locator('.enc-err-sum').click();
	await expect(carte.locator('.enc-err-q').first()).not.toBeEmpty();
	await expect(carte.locator('.enc-err-donnee').first()).toHaveText(/Réponse donnée\s*:\s*\S/);
	await expect(carte.locator('.enc-err-bonne').first()).toHaveText(/Réponse attendue\s*:\s*\S/);
}

/* La bonne réponse n'est pas dans le DOM avant correction : on change de rang à chaque
   question jusqu'à en rater une. */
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

test('#759 : « Transforme en question », choix empilés, erreur expliquée et journalisée', async ({
	page,
}) => {
	const errors = watchErrors(page);
	await cm1(page, 'lecon-fr-gram-transfo-interrogative');
	const choix = page.locator('#lqcmChoices .sprint-choice');
	await expect(choix).toHaveCount(4);
	// Empilés : même abscisse, l'un sous l'autre (la disposition, pas le nom de la classe).
	const boites = await choix.evaluateAll((els) =>
		els.map((el) => el.getBoundingClientRect().toJSON() as DOMRect),
	);
	for (let i = 1; i < boites.length; i++) {
		expect(Math.abs(boites[i].x - boites[0].x)).toBeLessThan(2);
		expect(boites[i].y).toBeGreaterThanOrEqual(boites[i - 1].y + boites[i - 1].height);
	}
	await raterUnQcm(page);
	await expect(page.locator('#lqcmChoices .sprint-choice.wrong')).toHaveCount(1);
	await expect(page.locator('.lqcm-expl')).toContainText(/\p{L}/u);
	await verifierJournal(page);
	expect(errors).toEqual([]);
});

test('#759 : « Exclamative ou non ? », aucune phrase affichée ne montre son point final', async ({
	page,
}) => {
	const errors = watchErrors(page);
	await cm1(page, 'lecon-fr-gram-exclamative');
	const enonce = page.locator('.sprint-q-qcm');
	const retour = page.locator('.lqcm-ok, .lqcm-ko');
	// Les 8 questions de la séance : chaque type de phrase a ainsi sa chance de sortir.
	for (let q = 0; q < 8; q++) {
		await expect(enonce).toContainText(/«\s*\p{L}.*»/u);
		await expect(enonce).not.toContainText(/[.!?…]\s*»/);
		await page.locator('#lqcmChoices .sprint-choice').first().click();
		await retour.first().waitFor();
		if (q === 7) break;
		await page.locator('#lqcmActions button').click();
		await expect(retour).toHaveCount(0);
	}
	expect(errors).toEqual([]);
});

test('#759 : marques du verbe, la bonne réponse est acceptée', async ({ page }) => {
	const errors = watchErrors(page);
	// Aléa à graine fixe : le rechargement rejoue la même question.
	await page.addInitScript(() => {
		let s = 759;
		Math.random = () => (s = (s * 48271) % 2147483647) / 2147483647;
	});
	await cm1(page, 'lecon-fr-conj-marques-1er-groupe');
	const enonce = page.locator('.sprint-q-qcm');
	const choix = page.locator('#lqcmChoices .sprint-choice');
	await choix.first().click();
	await page.locator('#lqcmFeedback').waitFor();
	const question = await enonce.innerText();
	const juste = await choix.evaluateAll((els) =>
		els.findIndex((el) => el.classList.contains('correct')),
	);
	expect(juste).toBeGreaterThanOrEqual(0);

	await gotoHash(page, 'lecon-fr-conj-marques-1er-groupe'); // même hash : recharge
	// Garde du rejeu : même question, non répondue.
	await expect(enonce).toHaveText(question);
	await expect(page.locator('#lqcmFeedback')).toBeHidden();
	await choix.nth(juste).click();
	await expect(page.locator('.lqcm-ok')).toBeVisible();
	await expect(page.locator('.lqcm-ko')).toHaveCount(0);
	expect(errors).toEqual([]);
});

test('#759 : -ger et -cer en saisie, faute refusée, correction rédigée et journal', async ({
	page,
}) => {
	const errors = watchErrors(page);
	await cm1(page, 'lecon-fr-conj-radical-ger-cer');
	const champ = page.locator('#sheets input.ans').first();
	const attendue = (await champ.getAttribute('data-answer'))!;
	await champ.fill(attendue + 'x');
	await page.locator('#btnVerify').click();
	await expect(page.locator('.mark.wrong')).toHaveCount(1);
	const correction = page.locator('.mark.wrong .correction-saisie');
	// Libellé intentionnel : la correction rédigée commence par « On écrit « … » : ».
	await expect(correction).toContainText(/On écrit «[^»]+»\s*:\s*\S/);
	await expect(correction).toContainText(attendue);
	await verifierJournal(page);
	expect(errors).toEqual([]);
});
