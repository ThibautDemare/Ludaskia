/* ============================================================
   Déplacements sur grille (#762) HORS de la leçon : la même grille en révision espacée,
   dans le bilan joué à l'écran et dans le bilan envoyé par lien. Pour chacun : une réponse
   juste, une fausse, et l'erreur qui remonte dans le journal de l'espace encadrant.
   Les tests « A2 » sont le gate des cibles de 44 px à 360 px, hôte par hôte.
   ============================================================ */
import { test, expect, type Locator, type Page } from '@playwright/test';
import { gotoHash, horsDecembre, watchErrors } from './helpers';
import { codeDe, decoderResultat, envoiBilanDe, envoiRunnerDe } from './partage-fixtures';
import {
	FLECHES,
	TOURNER,
	choisirCase,
	exigerCibles44,
	exigerJournal,
	exigerPasDeDefilementHorizontal,
	exigerRienDevoile,
	fermerEtayage,
	repondre,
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

/* ============================================================
   Couverture demandée par la relecture qualité
   ============================================================ */

type Entree = { mode: string; donnee: string; attendue: string; sansTentative?: true };
const journalStocke = async (page: Page): Promise<Entree[]> =>
	JSON.parse((await page.evaluate(() => localStorage.getItem('e2e/ludaskia_erreurs'))) ?? '[]');

/* ---------- Q4 : « Je ne sais pas » en révision et dans le bilan partagé ---------- */

test('Q4 : révision, « Je ne sais pas » montre le trajet sans croix et journalise « pas essayé »', async ({
	page,
}) => {
	const errors = watchErrors(page);
	const stage = await ouvrirRevision(page, FLECHES);
	await page.locator('#revGiveUp').click();
	await fermerEtayage(page);
	const suivant = page.locator('#etaySuivant');
	if (await suivant.isVisible()) await suivant.click();
	await expect(page.locator('.rev-feedback.reveal')).toBeVisible();
	await expect(stage.locator('.dpl-trajet')).toBeVisible();
	await expect(stage.locator('.dpl-marque-faux')).toHaveCount(0);
	await page.locator('#revNext').click();
	await expect(page.locator('.rev-done')).toBeVisible();

	const journal = await journalStocke(page);
	expect(journal).toHaveLength(1);
	expect(journal[0]).toMatchObject({ mode: 'revision', donnee: '', sansTentative: true });
	expect(journal[0].attendue).not.toBe('');
	await gotoHash(page, 'encadrant');
	await expect(page.locator('.enc-err-lecon')).toHaveCount(1);
	await page.locator('.enc-err-sum').click();
	await expect(page.locator('.enc-err-item--passe')).toHaveCount(1);
	expect(errors).toEqual([]);
});

test('Q4 : bilan partagé, cocher puis décocher « Je ne sais pas » rend la case ; à la correction le trajet est montré', async ({
	page,
}) => {
	const errors = watchErrors(page);
	const items = await ouvrirEnvoi(page);
	const [a, b] = [items.nth(0), items.nth(1)];
	const choisie = await choisirCase(a, false);
	const jnsp = a.locator('.partage-jnsp input');
	await jnsp.check();
	await expect(a.locator('.dpl-case[aria-pressed="true"]')).toHaveCount(0);
	await expect(a.locator('.dpl-case--choisie')).toHaveCount(0);
	await jnsp.uncheck();
	await expect(a.locator(`.dpl-case[data-case="${choisie}"]`)).toHaveAttribute(
		'aria-pressed',
		'true',
	);
	// Toucher la grille décoche.
	await b.locator('.partage-jnsp input').check();
	await choisirCase(b, true);
	await expect(b.locator('.partage-jnsp input')).not.toBeChecked();
	await b.locator('.partage-jnsp input').check();
	await exigerRienDevoile(a);
	await exigerRienDevoile(b);

	await page.locator('#partageFini').click();
	await expect(page.locator('#partageFin')).toBeVisible();
	const lien = await page.locator('#partageLien').inputValue();
	const r = await decoderResultat(lien.slice(lien.indexOf('#resultat/') + '#resultat/'.length));
	if (!r.ok) throw new Error(`résultat non décodable : ${r.raison}`);
	expect(r.valeur.reponses.map((x) => x.statut)).toEqual(['faux', 'jnsp']);
	expect(r.valeur.reponses[0].saisie).toContain(choisie);

	await page.locator('#partageVoirCorrection').click();
	await expect(a.locator('.dpl-marque-faux')).toHaveCount(1);
	await expect(b.locator('.dpl-trajet')).toBeVisible();
	await expect(b.locator('.dpl-trace-solution')).toHaveCount(1);
	await expect(b.locator('.dpl-marque-juste')).toHaveCount(1);
	await expect(b.locator('.dpl-marque-faux')).toHaveCount(0);
	expect(errors).toEqual([]);
});

/* ---------- Q1 : séance partagée « leçon » ---------- */

const COMMUN = {
	type: 'deplacement' as const,
	famille: 'absolue' as const,
	colonnes: 5,
	lignes: 5,
	interdites: [],
	depart: { col: 1, lig: 4 },
	orientation: 'haut' as const,
};
const SUIVRE = {
	...COMMUN,
	tache: {
		nature: 'suivre' as const,
		suite: ['haut' as const, 'haut' as const, 'droite' as const, 'droite' as const],
		arrivee: { col: 3, lig: 2 },
	},
};
const PROGRAMMER = {
	...COMMUN,
	tache: {
		nature: 'programmer' as const,
		cible: { col: 3, lig: 2 },
		max: 6,
		exemple: ['haut' as const, 'haut' as const, 'droite' as const, 'droite' as const],
	},
};

for (const mode of ['suivre', 'programmer'] as const) {
	test(`Q1 : séance partagée « leçon » en « ${mode} » (juste, fausse, je ne sais pas), journal, puis jeu libre`, async ({
		page,
	}) => {
		const errors = watchErrors(page);
		await horsDecembre(page);
		await preparer(page);
		const ex = mode === 'suivre' ? SUIVRE : PROGRAMMER;
		const code = await codeDe(envoiRunnerDe(FLECHES, mode, [ex, ex, ex], 'cm1'));
		await gotoHash(page, `envoi/${code}`);
		await page.locator('#partageCommencer').click();
		const valider = page.locator('#dplVerify');

		for (const [i, verdict] of (['juste', 'faux', 'jnsp'] as const).entries()) {
			await expect(page.locator(`.dpl-widget--${mode}`)).toBeVisible();
			await expect(page.locator('#leconPasser')).toHaveCount(0);
			await expect(valider).toBeDisabled();
			await exigerRienDevoile(page);
			if (verdict === 'jnsp') await page.locator('#partageJnsp').check();
			else await repondre(page, mode, verdict === 'juste');
			await exigerRienDevoile(page);
			await valider.click();
			if (i < 2) await expect(page.locator('.dpl-scene')).toHaveAccessibleName(/Question/);
		}

		await expect(page.locator('#partageFin')).toBeVisible();
		const lien = await page.locator('#partageLien').inputValue();
		const r = await decoderResultat(lien.slice(lien.indexOf('#resultat/') + '#resultat/'.length));
		if (!r.ok) throw new Error(`résultat non décodable : ${r.raison}`);
		expect(r.valeur.reponses.map((x) => x.statut)).toEqual(['juste', 'faux', 'jnsp']);
		expect(r.valeur.reponses[1].saisie).not.toBe('');
		expect(r.valeur.reponses[2].saisie).toBe('');

		const journal = await journalStocke(page);
		expect(journal).toHaveLength(2);
		expect(journal.every((e) => e.mode === 'partage')).toBe(true);
		expect(journal.filter((e) => e.sansTentative)).toHaveLength(1);

		// Côté encadrant puis jeu libre, sans jamais recharger la page.
		await page.evaluate(() => ((window as unknown as { temoin: boolean }).temoin = true));
		await page.evaluate(() => (location.hash = '#encadrant'));
		await expect(page.locator('.enc-err-lecon')).toHaveCount(1);
		await page.locator('.enc-err-sum').click();
		await expect(page.locator('.enc-err-item')).toHaveCount(2);
		await expect(page.locator('.enc-err-item--passe')).toHaveCount(1);

		await page.evaluate((l) => (location.hash = `#mode-${l}`), FLECHES);
		await page.locator(`.mode-btn[data-mode="${mode}"]`).click();
		await expect(page.locator(`.dpl-widget--${mode}`)).toBeVisible();
		expect(await page.evaluate(() => (window as unknown as { temoin?: boolean }).temoin)).toBe(
			true,
		);
		await expect(
			page.locator('#sheets').locator('#partageJnsp, .partage-decide, #partageAnnonce'),
		).toHaveCount(0);
		await expect(page.locator('#leconPasser')).toBeVisible();
		await expect(page.locator('.lqcm-progress-lab')).toContainText('/ 8');
		await repondre(page, mode, false);
		await valider.click();
		await expect(page.locator('#dplFeedback .lqcm-ko')).toBeVisible();
		await expect(page.locator('.dpl-trajet')).toBeVisible();
		const apres = await journalStocke(page);
		expect(apres).toHaveLength(3);
		expect(apres.filter((e) => e.mode === 'lecon')).toHaveLength(1);
		expect(errors).toEqual([]);
	});
}
