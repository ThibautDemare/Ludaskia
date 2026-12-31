/* ============================================================
   Déplacements sur grille (#762) HORS de la leçon : la même grille en révision espacée,
   dans le bilan joué à l'écran et dans le bilan envoyé par lien. Pour chacun : une réponse
   juste, une fausse, et l'erreur qui remonte dans le journal de l'espace encadrant.
   Les tests « A2 » sont le gate des cibles de 44 px à 360 px, hôte par hôte.
   ============================================================ */
import { test, expect, type Locator, type Page } from '@playwright/test';
import { gotoHash, horsDecembre, watchErrors } from './helpers';
import { codeDe, decoderResultat, envoiBilanDe } from './partage-fixtures';
import {
	FLECHES,
	TOURNER,
	choisirCase,
	exigerCibles44,
	exigerJournal,
	exigerPasDeDefilementHorizontal,
	exigerRienDevoile,
	ouvrirLecon,
	preparer,
} from './deplacement-aide';

/* ---------- Révision espacée (une seule leçon due) ---------- */

async function ouvrirRevision(page: Page, lecon: string): Promise<Locator> {
	await horsDecembre(page);
	await preparer(page);
	await page.addInitScript((id) => {
		if (sessionStorage.getItem('dpl-seme')) return;
		sessionStorage.setItem('dpl-seme', '1');
		localStorage.setItem(
			'e2e/ludaskia_lessonRevision',
			JSON.stringify({
				[id]: { palier: 0, prochaineRevision: 1, reussites: 0, dernierTest: null },
			}),
		);
	}, lecon);
	await gotoHash(page, 'revision-espacee');
	const stage = page.locator('#revStage');
	await expect(stage.locator('.dpl-widget'), 'grille en révision').toBeVisible({ timeout: 5000 });
	return stage;
}

for (const lecon of [FLECHES, TOURNER]) {
	for (const juste of [true, false]) {
		test(`révision, ${lecon} : réponse ${juste ? 'juste' : 'fausse'} sur la vraie grille`, async ({
			page,
		}) => {
			const errors = watchErrors(page);
			const stage = await ouvrirRevision(page, lecon);
			await expect(page.locator('#revInput')).toHaveCount(0);
			await expect(page.locator('#revValidate')).toBeDisabled();
			await exigerRienDevoile(stage);
			await choisirCase(stage, juste);
			await page.locator('#revValidate').click();
			await expect(page.locator(`.rev-feedback.${juste ? 'ok' : 'ko'}`)).toBeVisible();
			await expect(stage.locator('.dpl-trajet')).toBeVisible();
			await expect(stage.locator('.dpl-marque-faux')).toHaveCount(juste ? 0 : 1);
			// Révision finie (un seul élément dû) avant de sortir.
			await page.locator('#revNext').click();
			await expect(page.locator('.rev-done')).toBeVisible();
			if (juste) {
				await gotoHash(page, 'encadrant');
				await expect(page.locator('.enc-block').first()).toBeVisible();
				await expect(page.locator('.enc-err-lecon')).toHaveCount(0);
			} else await exigerJournal(page, 1);
			expect(errors).toEqual([]);
		});
	}
}

/* ---------- Bilan joué à l'écran ---------- */

async function lancerBilan(page: Page, lecon: string): Promise<Locator> {
	await horsDecembre(page);
	await preparer(page);
	await page.addInitScript(
		(json) => localStorage.setItem('e2e/ludaskia_bilans', json),
		JSON.stringify([
			{
				id: 'fav-762',
				label: 'Déplacements',
				lessonIds: [lecon],
				questionsPerLesson: 2,
				mode: 'bilan',
			},
		]),
	);
	await gotoHash(page, 'accueil');
	await page.locator('.favori-btn-run').first().click();
	const stage = page.locator('#bpStage');
	await expect(stage.locator('.dpl-widget'), 'grille au bilan').toBeVisible({ timeout: 5000 });
	return stage;
}

for (const lecon of [FLECHES, TOURNER]) {
	test(`bilan, ${lecon} : une juste puis une fausse, sans rien dévoiler avant la fin, journal`, async ({
		page,
	}) => {
		const errors = watchErrors(page);
		const stage = await lancerBilan(page, lecon);
		const valider = page.locator('#bpValider');
		await expect(valider).toHaveAttribute('aria-disabled', 'true');
		await exigerRienDevoile(stage);
		await choisirCase(stage, true);
		await expect(valider).not.toHaveAttribute('aria-disabled', 'true');
		const numero = await page.locator('.bp-question-num').innerText();
		await valider.click();
		await expect(page.locator('.bp-question-num')).not.toHaveText(numero);
		await exigerRienDevoile(stage);
		await choisirCase(stage, false);
		await valider.click();

		const fin = page.locator('.bp-fin-partie');
		await expect(fin.locator('.bp-reussites')).toHaveAttribute('data-nombre', '1');
		await expect(fin.locator('.bp-erreur')).toHaveCount(1);
		await exigerJournal(page, 1);
		expect(errors).toEqual([]);
	});
}

/* ---------- Bilan envoyé par lien ---------- */

/* Grilles écrites à la main (celles des liens de référence) : arrivée en D3 dans les deux. */
async function ouvrirEnvoi(page: Page): Promise<Locator> {
	await horsDecembre(page);
	await preparer(page);
	const commun = { type: 'deplacement' as const, colonnes: 5, lignes: 5, interdites: [] };
	const code = await codeDe({
		...envoiBilanDe([
			{
				lecon: FLECHES,
				exercices: [
					{
						...commun,
						famille: 'absolue',
						depart: { col: 1, lig: 4 },
						orientation: 'haut',
						tache: {
							nature: 'suivre',
							suite: ['haut', 'haut', 'droite', 'droite'],
							arrivee: { col: 3, lig: 2 },
						},
					},
				],
			},
			{
				lecon: TOURNER,
				exercices: [
					{
						...commun,
						famille: 'relative',
						depart: { col: 2, lig: 0 },
						orientation: 'bas',
						tache: {
							nature: 'suivre',
							suite: ['avance', 'avance', 'tourneGauche', 'avance'],
							arrivee: { col: 3, lig: 2 },
						},
					},
				],
			},
		]),
		niveau: 'cm1',
	});
	await gotoHash(page, `envoi/${code}`);
	await page.locator('#partageCommencer').click();
	const items = page.locator('.partage-item');
	await expect(items.locator('.dpl-widget'), 'grilles du bilan partagé').toHaveCount(2);
	return items;
}

test('bilan partagé : une juste, une fausse, rien avant « J’ai fini », correction et journal', async ({
	page,
}) => {
	const errors = watchErrors(page);
	const items = await ouvrirEnvoi(page);
	for (const i of [0, 1]) await exigerRienDevoile(items.nth(i));
	await choisirCase(items.nth(0), true);
	await choisirCase(items.nth(1), false);
	// Les deux grilles sont indépendantes.
	for (const i of [0, 1]) await expect(items.nth(i).locator('.dpl-case--choisie')).toHaveCount(1);
	for (const i of [0, 1]) await exigerRienDevoile(items.nth(i));

	await page.locator('#partageFini').click();
	await expect(page.locator('#partageFin')).toBeVisible();
	await expect(page.locator('#partageLien')).toHaveValue(/#resultat\//);
	const lien = await page.locator('#partageLien').inputValue();
	const r = await decoderResultat(lien.slice(lien.indexOf('#resultat/') + '#resultat/'.length));
	if (!r.ok) throw new Error(`résultat non décodable : ${r.raison}`);
	expect(r.valeur.reponses.map((x) => x.statut)).toEqual(['juste', 'faux']);

	await page.locator('#partageVoirCorrection').click();
	await expect(items.nth(0).locator('.dpl-trajet')).toBeVisible();
	await expect(items.nth(0).locator('.dpl-marque-faux')).toHaveCount(0);
	await expect(items.nth(1).locator('.dpl-marque-faux')).toHaveCount(1);
	await exigerJournal(page, 1);
	expect(errors).toEqual([]);
});

/* ---------- A2 : cibles de 44 px à 360 px, dans les quatre hôtes ---------- */

const A360 = { width: 360, height: 740 };

test('A2 : leçon, cases d’au moins 44 px à 360 px', async ({ page }) => {
	const errors = watchErrors(page);
	await page.setViewportSize(A360);
	await ouvrirLecon(page, FLECHES, 'suivre');
	await exigerCibles44(page.locator('.dpl-case'));
	expect(errors).toEqual([]);
});

test('A2 : révision, cases d’au moins 44 px à 360 px', async ({ page }) => {
	const errors = watchErrors(page);
	await page.setViewportSize(A360);
	const stage = await ouvrirRevision(page, FLECHES);
	await exigerCibles44(stage.locator('.dpl-case'));
	expect(errors).toEqual([]);
});

test('A2 : parcours de bilan, cases d’au moins 44 px à 360 px', async ({ page }) => {
	const errors = watchErrors(page);
	await page.setViewportSize(A360);
	const stage = await lancerBilan(page, FLECHES);
	await exigerCibles44(stage.locator('.dpl-case'));
	expect(errors).toEqual([]);
});

test('A2 : bilan partagé, cases d’au moins 44 px à 360 px', async ({ page }) => {
	const errors = watchErrors(page);
	await page.setViewportSize(A360);
	const items = await ouvrirEnvoi(page);
	await exigerCibles44(items.locator('.dpl-case'));
	expect(errors).toEqual([]);
});

/* ---------- Gate de la relecture designer ---------- */

test('G8 : bilan partagé à 360 px, au moins deux cartes d’instruction sur une même ligne', async ({
	page,
}) => {
	const errors = watchErrors(page);
	await page.setViewportSize(A360);
	const items = await ouvrirEnvoi(page);
	for (const i of [0, 1]) {
		const hauts = await items
			.nth(i)
			.locator('.dpl-carte')
			.evaluateAll((els) => els.map((e) => Math.round(e.getBoundingClientRect().top)));
		expect(hauts).toHaveLength(4);
		expect(
			new Set(hauts).size,
			`grille ${i + 1} : une carte par ligne (hauts : ${hauts.join(', ')})`,
		).toBeLessThan(hauts.length);
	}
	await exigerPasDeDefilementHorizontal(page);
	expect(errors).toEqual([]);
});
