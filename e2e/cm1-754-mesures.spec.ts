/* ============================================================
   Smoke e2e — #754 : périmètre, symétrie, cercle et lecture de l'heure
   rouverts au CM1, plus la leçon « Choisir l'unité » (CE2 + CM1).
   La logique (tirages, bornes, distracteurs) est tenue par Vitest
   (tests/cm1-754-*.test.ts) : ici, seulement ce qui s'observe à l'écran.
   ============================================================ */
import { test, expect } from '@playwright/test';
import type { Page } from '@playwright/test';
import { gotoHash, horsDecembre, watchErrors } from './helpers';
import { CLEAR_PIN } from './journal-couverture';

/* Profil CM1, drapeaux « déjà vu » compris (cf. angles-cm1.spec.ts). `gotoHash`
   préserve ce niveau : son amorçage n'ajoute le CE2 qu'à un profil sans classe. */
const SEED_CM1 = `(() => {
	localStorage.setItem('ludaskia_profiles', JSON.stringify({ list: [{ uuid: 'e2e', name: 'E2E', emoji: '\\uD83E\\uDD8A', updatedAt: 1, niveauReference: 'cm1' }], active: 'e2e' }));
	localStorage.setItem('e2e/ludaskia_tour_seen', 'true');
	localStorage.setItem('e2e/ludaskia_parents_seen', 'true');
})();`;

const figure = (page: Page) => page.locator('.figure svg').first();

async function choisirEtAvoirUnRetour(page: Page): Promise<void> {
	const choix = page.locator('#lqcmChoices .sprint-choice');
	await choix.first().click();
	await expect(page.locator('#lqcmFeedback')).toBeVisible();
}

async function ouvrirMode(page: Page, lecon: string, mode: string): Promise<void> {
	await gotoHash(page, `mode-${lecon}`);
	await page.locator(`.mode-btn[data-mode="${mode}"]`).click();
}

/* Remplit tous les champs de la fiche à partir de leur `data-answer`, transformé par
   `saisie`, puis vérifie. */
async function remplirFiche(page: Page, saisie: (bon: string) => string): Promise<void> {
	const champs = page.locator('#sheets input.ans');
	await champs.first().waitFor();
	for (const champ of await champs.all()) {
		await champ.fill(saisie((await champ.getAttribute('data-answer')) ?? ''));
	}
	await page.locator('#btnVerify').click();
}

/* Fiche « heure » : la réponse canonique « H h MM » est portée par le champ des heures. */
async function remplirHeure(page: Page, decalage: number): Promise<void> {
	const heures = page.locator('#sheets .heure-h');
	const minutes = page.locator('#sheets .heure-min');
	await heures.first().waitFor();
	const n = await heures.count();
	for (let i = 0; i < n; i++) {
		const bon = (await heures.nth(i).getAttribute('data-answer')) ?? '';
		const [, h, m] = bon.match(/^(\d{1,2}) h (\d{2})$/) ?? [];
		expect(m, `réponse attendue illisible : « ${bon} »`).toBeDefined();
		await heures.nth(i).fill(String(((Number(h) - 1 + decalage) % 12) + 1));
		await minutes.nth(i).fill(m);
	}
	await page.locator('#btnVerify').click();
}

test.describe('#754 au CM1', () => {
	test.beforeEach(async ({ page }) => {
		await horsDecembre(page);
		await page.addInitScript(SEED_CM1);
	});

	// Les smoke ci-dessus passent par une URL directe : seul ce test tient la réouverture.
	test('les quatre leçons rouvertes sont listées au CM1', async ({ page }) => {
		const errors = watchErrors(page);
		for (const [categorie, lecons] of [
			['math-grandeurs-mesures', ['mes-perimetre-cotes', 'mes-lecture-heure']],
			['math-geometrie', ['geo-symetrie-axiale', 'geom-cercle']],
		] as const) {
			await gotoHash(page, `categorie-${categorie}`);
			for (const id of lecons) {
				await expect(page.locator(`.lesson-item[data-id="${id}"]`)).toBeVisible();
			}
		}
		expect(errors).toEqual([]);
	});

	test('périmètre : la figure cotée se rend et la bonne réponse est validée', async ({ page }) => {
		const errors = watchErrors(page);
		await gotoHash(page, 'lecon-mes-perimetre-cotes');
		await expect(figure(page)).toBeVisible();
		await remplirFiche(page, (bon) => bon);
		await expect(page.locator('.mark.correct').first()).toBeVisible();
		await expect(page.locator('.mark.wrong')).toHaveCount(0);
		expect(errors).toEqual([]);
	});

	test('symétrie : la figure se rend et un choix donne un retour', async ({ page }) => {
		const errors = watchErrors(page);
		await gotoHash(page, 'lecon-geo-symetrie-axiale');
		await expect(figure(page)).toBeVisible();
		await choisirEtAvoirUnRetour(page);
		expect(errors).toEqual([]);
	});

	test('cercle (QCM) : une question à figure se joue', async ({ page }) => {
		const errors = watchErrors(page);
		await ouvrirMode(page, 'geom-cercle', 'qcm');
		// Au CM1, les questions « cercle ou disque » n'ont pas de figure : on avance dans la
		// série jusqu'à la première qui en montre une.
		for (let tour = 0; tour < 7; tour++) {
			await page.locator('#lqcmChoices .sprint-choice').first().waitFor();
			if (await figure(page).isVisible()) break;
			await choisirEtAvoirUnRetour(page);
			await page.locator('#lqcmActions button').click();
		}
		await expect(figure(page)).toBeVisible();
		await choisirEtAvoirUnRetour(page);
		expect(errors).toEqual([]);
	});

	// Test à part : quitter un QCM entamé ouvrirait ici la modale de reprise.
	test('cercle (saisie) : la fiche montre une figure et se corrige', async ({ page }) => {
		const errors = watchErrors(page);
		await ouvrirMode(page, 'geom-cercle', 'saisie');
		await expect(figure(page)).toBeVisible();
		await remplirFiche(page, (bon) => bon);
		await expect(page.locator('.mark.correct').first()).toBeVisible();
		await expect(page.locator('.mark.wrong')).toHaveCount(0);
		expect(errors).toEqual([]);
	});

	// QCM d'abord : une fiche 8/8 ouvre la modale de récompense, qui couvrirait la suite.
	test("heure : QCM jouable, puis saisie corrigée, l'horloge visible", async ({ page }) => {
		const errors = watchErrors(page);
		await ouvrirMode(page, 'mes-lecture-heure', 'qcm');
		await expect(figure(page)).toBeVisible();
		await choisirEtAvoirUnRetour(page);

		await ouvrirMode(page, 'mes-lecture-heure', 'saisie');
		await expect(figure(page)).toBeVisible();
		await remplirHeure(page, 0);
		await expect(page.locator('.mark.correct').first()).toBeVisible();
		await expect(page.locator('.mark.wrong')).toHaveCount(0);
		expect(errors).toEqual([]);
	});

	// Libellé et consigne au mot près : c'est l'objet même du critère.
	test('cercle : libellé « Le cercle et le disque » et consigne « Réponds aux questions. »', async ({
		page,
	}) => {
		const errors = watchErrors(page);
		await gotoHash(page, 'categorie-math-geometrie');
		await expect(page.locator('.lesson-item[data-id="geom-cercle"]')).toContainText(
			'Le cercle et le disque',
		);
		await ouvrirMode(page, 'geom-cercle', 'saisie');
		await expect(page.locator('#sheets')).toContainText('Réponds aux questions.');
		expect(errors).toEqual([]);
	});

	// Aléa figé bas : la première famille du QCM, « situer un point ».
	test('cercle, situer un point : trois choix empilés et centre « O » sur la figure', async ({
		page,
	}) => {
		const errors = watchErrors(page);
		await page.addInitScript(() => {
			Math.random = () => 0.1;
		});
		await ouvrirMode(page, 'geom-cercle', 'qcm');
		await expect(page.locator('#lqcmChoices')).toHaveClass(/\bsprint-choices--pile\b/);
		await expect(page.locator('#lqcmChoices .sprint-choice')).toHaveCount(3);
		await expect(figure(page).locator('text').filter({ hasText: /^O$/ })).toBeVisible();
		await choisirEtAvoirUnRetour(page);
		expect(errors).toEqual([]);
	});

	test('choisir l’unité : listée au CM1, un choix donne un retour', async ({ page }) => {
		const errors = watchErrors(page);
		await gotoHash(page, 'categorie-math-grandeurs-mesures');
		await page.locator('.lesson-item[data-id="mes-choisir-unite"]').click();
		await choisirEtAvoirUnRetour(page);
		expect(errors).toEqual([]);
	});

	test('périmètre : la figure a un nom accessible avec les « cm » et sans « ? »', async ({
		page,
	}) => {
		const errors = watchErrors(page);
		await gotoHash(page, 'lecon-mes-perimetre-cotes');
		const figures = page.locator('#sheets .figure svg');
		await figures.first().waitFor();
		for (const svg of await figures.all()) {
			// `aria-label` prime sur <title> dans le calcul du nom accessible.
			await expect(svg).toHaveAttribute('aria-label', /\bcm\b/);
			await expect(svg).not.toHaveAttribute('aria-label', /\?/);
		}
		expect(errors).toEqual([]);
	});

	/* La famille de question est tirée au hasard. `Math.random` est figé pour viser
	   chacune à coup sûr : haut → « ce trait est-il un axe ? », bas → « combien d'axes ? ».
	   La série se réduit alors à une question, ce qui suffit ici. */
	for (const cas of [
		{ titre: '« combien d’axes ? » : figure sans trait', alea: 0.1, traits: 0, choix: 5 },
		{ titre: 'trait proposé : un seul axe en pointillé', alea: 0.9, traits: 1, choix: 2 },
	]) {
		test(`symétrie, figure à axes, ${cas.titre}`, async ({ page }) => {
			const errors = watchErrors(page);
			await page.addInitScript((v) => {
				Math.random = () => v;
			}, cas.alea);
			await gotoHash(page, 'lecon-geo-symetrie-axiale');
			await expect(figure(page)).toBeVisible();
			// Un axe = deux lignes superposées (halo + tirets) : on compte les segments distincts.
			const segments = await figure(page)
				.locator('line[stroke-dasharray]')
				.evaluateAll((lignes) =>
					lignes.map((l) => ['x1', 'y1', 'x2', 'y2'].map((a) => l.getAttribute(a)).join()),
				);
			expect(new Set(segments).size).toBe(cas.traits);
			await expect(page.locator('#lqcmChoices .sprint-choice')).toHaveCount(cas.choix);
			await choisirEtAvoirUnRetour(page);
			expect(errors).toEqual([]);
		});
	}

	test("journal : une erreur en QCM (cercle) et en saisie (heure) remonte chez l'encadrant", async ({
		page,
	}) => {
		const errors = watchErrors(page);
		await page.addInitScript(CLEAR_PIN);

		await ouvrirMode(page, 'geom-cercle', 'qcm');
		const choix = page.locator('#lqcmChoices .sprint-choice');
		let rate = false;
		for (let tour = 0; tour < 8 && !rate; tour++) {
			await choix.first().waitFor(); // `count()` n'attend pas le rendu
			await choix.nth(tour % (await choix.count())).click();
			await page.locator('.lqcm-ok, .lqcm-ko').first().waitFor();
			rate = await page.locator('.lqcm-ko').first().isVisible();
			if (!rate) await page.locator('#lqcmActions button').click();
		}
		expect(rate, 'aucune question ratée : le test ne prouverait rien').toBe(true);

		await ouvrirMode(page, 'mes-lecture-heure', 'saisie');
		await remplirHeure(page, 1); // une heure de trop
		await page.locator('.mark.wrong').first().waitFor();

		await gotoHash(page, 'encadrant');
		const cartes = page.locator('.enc-err-lecon');
		await expect(cartes).toHaveCount(2);
		for (const carte of await cartes.all()) {
			await carte.locator('.enc-err-sum').click();
			await expect(carte.locator('.enc-err-q').first()).not.toBeEmpty();
			await expect(carte.locator('.enc-err-donnee').first()).toHaveText(/Réponse donnée\s*:\s*\S/);
			await expect(carte.locator('.enc-err-bonne').first()).toHaveText(/Réponse attendue\s*:\s*\S/);
		}
		expect(errors).toEqual([]);
	});
});

test.describe('#754 au CE2', () => {
	test.beforeEach(async ({ page }) => {
		await horsDecembre(page);
	});

	test('le cercle garde le libellé « Le cercle »', async ({ page }) => {
		const errors = watchErrors(page);
		await gotoHash(page, 'categorie-math-geometrie');
		const carte = page.locator('.lesson-item[data-id="geom-cercle"]');
		await expect(carte).toContainText('Le cercle');
		await expect(carte).not.toContainText('disque');
		expect(errors).toEqual([]);
	});

	test('choisir l’unité : listée au CE2, un choix donne un retour', async ({ page }) => {
		const errors = watchErrors(page);
		await gotoHash(page, 'categorie-math-grandeurs-mesures');
		await page.locator('.lesson-item[data-id="mes-choisir-unite"]').click();
		await choisirEtAvoirUnRetour(page);
		expect(errors).toEqual([]);
	});
});
