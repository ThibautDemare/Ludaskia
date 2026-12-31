/* ============================================================
   Smoke e2e — #760 (CM1) : « Le hasard et les chances » (QCM + roue) et
   « Problèmes : compter et trouver le mieux » (étayage par méthode).

   Le tirage est aléatoire, les assertions reposent sur ses GARANTIES : une série de 8
   problèmes contient au moins un rangement en boîtes ; une série de 8 questions de
   hasard contient deux comparaisons, l'une à égalité, l'autre non.
   ============================================================ */
import { test, expect, type Page } from '@playwright/test';
import type { Exercise } from '../src/core/exercise';
import { renderFigure } from '../src/core/figures';
import { gotoHash, horsDecembre, seedAideVue, watchErrors } from './helpers';
import { codeDe, envoiRunnerDe } from './partage-fixtures';

const HASARD = 'donnees-hasard';
const DENOMBREMENT = 'math-prob-denombrement';

/* Ces deux libellés sont cités mot pour mot : le premier est une réponse dont le point
   final EST l'objet du test (C1), le second le titre qui distingue la méthode des boîtes
   de celle des associations (C5). */
const EGALITE = 'Les deux ont autant de chances.';
const TITRE_BOITES = 'Ranger avec le moins de boîtes';
const TITRE_PIECES = 'Payer avec le moins de pièces et de billets';
const TITRE_ASSOCIATIONS = 'Compter toutes les associations';

/* Posé AVANT `gotoHash`, dont l'amorçage préserve le niveau déjà fixé. */
const SEED_CM1 = `(() => {
	localStorage.setItem('ludaskia_profiles', JSON.stringify({ list: [{ uuid: 'e2e', name: 'E2E', emoji: '\\uD83E\\uDD8A', updatedAt: 1, niveauReference: 'cm1' }], active: 'e2e' }));
	localStorage.removeItem('ludaskia_encadrant_lock');
})();`;

test.beforeEach(async ({ page }) => {
	await horsDecembre(page); // la modale d'un trophée de décembre intercepterait les clics (#785)
	await seedAideVue(page);
	await page.addInitScript(SEED_CM1);
});

const choix = (page: Page) => page.locator('#lqcmChoices .sprint-choice');
const suivant = (page: Page) => page.locator('#lqcmActions button');

/* Toute erreur d'une leçon doit se lire côté encadrant : un énoncé, deux réponses. */
async function verifierJournal(page: Page): Promise<void> {
	await gotoHash(page, 'encadrant');
	const carte = page.locator('.enc-err-lecon');
	await expect(carte).toHaveCount(1);
	await carte.locator('.enc-err-sum').click();
	await expect(carte.locator('.enc-err-q').first()).not.toBeEmpty();
	await expect(carte.locator('.enc-err-donnee').first()).toHaveText(/Réponse donnée\s*:\s*\S/);
	await expect(carte.locator('.enc-err-bonne').first()).toHaveText(/Réponse attendue\s*:\s*\S/);
}

test('hasard : bon et mauvais choix, sans point doublé (C1), erreur journalisée', async ({
	page,
}) => {
	const errors = watchErrors(page);
	await gotoHash(page, `lecon-${HASARD}`);

	const verdicts: string[] = [];
	for (let q = 0; q < 8; q++) {
		await choix(page).first().waitFor();
		const egalite = choix(page).filter({ hasText: EGALITE });
		const comparaison = (await egalite.count()) === 1;
		await (comparaison ? egalite : choix(page).first()).click();
		await expect(page.locator('.lqcm-ok, .lqcm-ko')).toHaveCount(1);
		if (comparaison) {
			const ko = await page.locator('.lqcm-ko').count();
			verdicts.push(ko ? 'ko' : 'ok');
			if (ko) {
				// La bonne réponse est un événement, qui finit déjà par un point.
				await expect(page.locator('.lqcm-ko strong')).toHaveText(/\.$/);
				await expect(page.locator('.lqcm-ko')).not.toContainText('..');
				await expect(page.locator('#lqcmStatus')).not.toBeEmpty();
				await expect(page.locator('#lqcmStatus')).not.toContainText('..');
			}
			await expect(page.locator('#lqcmChoices .sprint-choice.correct')).toHaveCount(1);
		}
		await suivant(page).click();
	}
	// Les deux issues ont été jouées : un bon choix (« Bravo ») et un mauvais.
	expect(verdicts.sort()).toEqual(['ko', 'ok']);
	await verifierJournal(page);
	expect(errors).toEqual([]);
});

test('hasard : la roue d’un envoi se rend en image nommée', async ({ page }) => {
	const errors = watchErrors(page);
	const roue: Exercise = {
		type: 'qcm',
		question: 'On fait tourner la roue. Que peut-on dire de « La roue s’arrête sur du bleu. » ?',
		answer: 'Peu probable',
		choices: ['Impossible', 'Peu probable', 'Probable'],
		figure: renderFigure({ kind: 'roue', parts: ['rouge', 'bleu'], petite: 72 }),
	};
	await gotoHash(page, `envoi/${await codeDe(envoiRunnerDe(HASARD, undefined, [roue], 'cm1'))}`);
	await page.locator('#partageCommencer').click();

	const svg = page.locator('#sheets svg.figure-roue');
	await expect(svg).toBeVisible();
	await expect(svg).toHaveAttribute('role', 'img');
	// Le nom accessible dit ce que l'enfant voit : les deux couleurs de la roue.
	await expect(svg).toHaveAttribute('aria-label', /rouge.*bleu/i);
	expect(errors).toEqual([]);
});

test('dénombrement : réponse validée, puis étayage de la méthode après des boîtes ratées', async ({
	page,
}) => {
	const errors = watchErrors(page);
	await gotoHash(page, `lecon-${DENOMBREMENT}`);
	const enonce = page.locator('.prob-enonce');
	const champ = page.locator('.prob-input');

	let justes = 0;
	let boites = false;
	for (let q = 0; q < 8 && !(boites && justes); q++) {
		await champ.waitFor();
		boites = (await enonce.innerText()).includes('On range');
		const bon = (await champ.getAttribute('data-answer'))!;
		// Le rangement en boîtes est raté exprès ; tout le reste est juste.
		await champ.fill(boites ? String(Number(bon) + 1) : bon);
		await page.locator('#probVerif').click();
		if (boites) break;
		await expect(page.locator('.prob-mark.correct')).toBeVisible();
		await expect(page.locator('.lqcm-ok')).toBeVisible();
		justes++;
		await page.locator('#probActions button').click();
	}
	expect(boites, 'une série de 8 contient un rangement en boîtes').toBe(true);

	await page.locator('#runEtayage').click(); /* le lien sous le verdict, pas l'en-tête */
	await expect(page.locator('#etayageOverlay #etayTitle')).toHaveText(TITRE_BOITES);

	// Boîtes tirées en premier : aucune réponse juste n'a encore été jouée.
	if (!justes) {
		await page.keyboard.press('Escape');
		await page.locator('#probActions button').click();
		await champ.fill((await champ.getAttribute('data-answer'))!);
		await page.locator('#probVerif').click();
		await expect(page.locator('.prob-mark.correct')).toBeVisible();
	}
	expect(errors).toEqual([]);
});

/* Méthode attendue pour le problème affiché. Menus, glaces et tenues partagent le même
   titre : seul l'objet des étapes (« entrée », « parfum », « haut ») les distingue. */
function methodeAttendue(enonce: string): string {
	if (enonce.includes('On range')) return TITRE_BOITES;
	if (enonce.includes('Tu veux payer')) return TITRE_PIECES;
	const objet = enonce.includes('cantine')
		? 'entrée'
		: enonce.includes('glacier')
			? 'parfum'
			: 'haut';
	return `${TITRE_ASSOCIATIONS} (${objet})`;
}

async function methodeOuverte(page: Page): Promise<string> {
	const panneau = page.locator('#etayageOverlay');
	await expect(panneau).toBeVisible();
	const titre = (await panneau.locator('#etayTitle').innerText()).trim();
	if (titre !== TITRE_ASSOCIATIONS) return titre;
	const texte = await panneau.innerText();
	const objets = ['entrée', 'parfum', 'haut'].filter((o) => texte.includes(o));
	return `${titre} (${objets.join(', ')})`;
}

test('dénombrement : l’ampoule d’en-tête ouvre la méthode du problème affiché, sans erreur préalable', async ({
	page,
}) => {
	const errors = watchErrors(page);
	await gotoHash(page, `lecon-${DENOMBREMENT}`);
	const champ = page.locator('.prob-input');
	const ampoule = page.locator('.etayage-btn');

	const attendues: string[] = [];
	const ouvertes: string[] = [];
	// Une série de 8 mêle boîtes, pièces et associations : on ouvre l'ampoule sur CHAQUE
	// problème, avant de répondre, pour éprouver le passage d'une méthode à l'autre.
	for (let q = 0; q < 8; q++) {
		await champ.waitFor();
		const attendue = methodeAttendue(await page.locator('.prob-enonce').innerText());
		attendues.push(`problème ${q + 1} : ${attendue}`);
		if ((await ampoule.count()) === 1) {
			await ampoule.click();
			ouvertes.push(`problème ${q + 1} : ${await methodeOuverte(page)}`);
			await page.keyboard.press('Escape');
			await expect(page.locator('#etayageOverlay')).toHaveCount(0);
		} else ouvertes.push(`problème ${q + 1} : ${await ampoule.count()} ampoule`);

		await champ.fill((await champ.getAttribute('data-answer'))!);
		await page.locator('#probVerif').click();
		if (q < 7) await page.locator('#probActions button').click();
	}
	expect(attendues.join('\n')).toContain(TITRE_BOITES);
	expect(ouvertes).toEqual(attendues);
	expect(errors).toEqual([]);
});

test('dénombrement : une erreur remonte dans l’espace encadrant', async ({ page }) => {
	const errors = watchErrors(page);
	await gotoHash(page, `lecon-${DENOMBREMENT}`);
	const champ = page.locator('.prob-input');
	await champ.fill(String(Number(await champ.getAttribute('data-answer')) + 1));
	await page.locator('#probVerif').click();
	await expect(page.locator('.prob-mark.wrong')).toBeVisible();

	await verifierJournal(page);
	expect(errors).toEqual([]);
});

/* Révision : un tirage figé à 0,9 donne un rangement en boîtes (dénombrement) et une
   comparaison à réponses inégales (hasard). */
async function ouvrirRevision(page: Page, lecon: string): Promise<void> {
	await page.addInitScript((id) => {
		Math.random = () => 0.9;
		localStorage.setItem(
			'e2e/ludaskia_lessonRevision',
			JSON.stringify({
				[id]: { palier: 0, prochaineRevision: 1, reussites: 0, dernierTest: null },
			}),
		);
	}, lecon);
	await gotoHash(page, 'revision-espacee');
}

test('révision : des boîtes ratées ouvrent l’étayage des boîtes', async ({ page }) => {
	const errors = watchErrors(page);
	await ouvrirRevision(page, DENOMBREMENT);
	await expect(page.locator('.prob-enonce')).toContainText('On range');
	const champ = page.locator('.prob-input');
	await champ.fill(String(Number(await champ.getAttribute('data-answer')) + 1));
	await page.locator('#revValidate').click();

	await expect(page.locator('#revStage')).not.toContainText('..');
	await page.locator('#revEtayage').click();
	await expect(page.locator('#etayageOverlay #etayTitle')).toHaveText(TITRE_BOITES);
	expect(errors).toEqual([]);
});

test('révision : une réponse-phrase ratée ne double pas le point (C1)', async ({ page }) => {
	const errors = watchErrors(page);
	await ouvrirRevision(page, HASARD);
	await page.locator('.rev-choice').filter({ hasText: EGALITE }).click();

	await expect(page.locator('.rev-feedback.ko strong')).toHaveText(/\.$/);
	await expect(page.locator('.rev-donnee')).toContainText(EGALITE);
	await expect(page.locator('#revStage')).not.toContainText('..');
	await expect(page.locator('#revStatus')).not.toBeEmpty();
	await expect(page.locator('#revStatus')).not.toContainText('..');
	expect(errors).toEqual([]);
});
