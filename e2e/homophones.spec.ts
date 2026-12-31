/* ============================================================
   Smoke e2e — Orthographe : homophones grammaticaux (#110).
   Rubrique « Les homophones » : 5 paires, QCM à 2 options (jamais de forme
   fautive) + feedback du critère de substitution après la réponse.
   CM1 (#828) : trois paires de plus (ce/se, leur/leurs, ces/ses), même runner.
   ============================================================ */
import { test, expect, type Page } from '@playwright/test';
import { watchErrors, gotoHash, horsDecembre } from './helpers';

test('la rubrique « Les homophones » liste les 5 paires', async ({ page }) => {
	const errors = watchErrors(page);
	await gotoHash(page, 'categorie-fr-orthographe');
	await expect(page.locator('.cat-rubrique').filter({ hasText: 'Les homophones' })).toBeVisible();
	for (const id of [
		'fr-homophones-a',
		'fr-homophones-et',
		'fr-homophones-on',
		'fr-homophones-son',
		'fr-homophones-ou',
	]) {
		await expect(page.locator(`[data-lecon="${id}"]`)).toBeVisible();
	}
	expect(errors).toEqual([]);
});

test('homophone a/à : QCM à 2 options + feedback de substitution', async ({ page }) => {
	const errors = watchErrors(page);
	await gotoHash(page, 'categorie-fr-orthographe');
	// Mono-mode QCM → lancement direct du runner (pas d'écran de choix).
	await page.locator('[data-lecon="fr-homophones-a"]').click();
	const choices = page.locator('.sprint-choice');
	await choices.first().waitFor();
	// Exactement deux options, qui sont « a » et « à ».
	expect(await choices.count()).toBe(2);
	const labels = (await choices.allTextContents()).map((s) => s.trim()).sort();
	expect(labels).toEqual(['a', 'à']);
	// Consigne d'action visible (#265) : l'enfant sait quoi faire sans cliquer « Écouter ».
	await expect(page.locator('.lqcm-consigne')).toContainText('Choisis le bon mot');
	await choices.first().click();
	// Retour immédiat + critère de substitution (« avait »).
	await expect(page.locator('.lqcm-expl')).toBeVisible();
	await expect(page.locator('.lqcm-expl')).toContainText('avait');
	expect(errors).toEqual([]);
});

/* ---------- CM1 (#828) ---------- */

/* Profil CM1 amorcé à la main, puis navigation directe (`gotoHash` force le CE2). */
const SEED_CM1 = `localStorage.setItem('ludaskia_profiles', JSON.stringify({ list: [{ uuid: 'e2e', name: 'E2E', emoji: '🦊', updatedAt: 1, niveauReference: 'cm1' }], active: 'e2e' }));
localStorage.setItem('e2e/ludaskia_tour_seen', 'true');
localStorage.setItem('e2e/ludaskia_parents_seen', 'true');`;

async function gotoCM1(page: Page, hash: string): Promise<void> {
	await horsDecembre(page); // un trophée de décembre ouvrirait une modale au fil des réponses
	await page.addInitScript(SEED_CM1);
	await page.goto(`app.html#${hash}`, { waitUntil: 'networkidle' });
}

/* `preuve` : les mots du critère de substitution que l'explication doit citer. C'est
   l'exigence (la manipulation est rappelée), pas la phrase qui la formule. */
const PAIRES_CM1 = [
	{ id: 'fr-homophones-ce', options: ['ce', 'se'], preuve: [/« me »/, /« un »/] },
	{ id: 'fr-homophones-leur', options: ['leur', 'leurs'], preuve: [/« lui »/] },
	{ id: 'fr-homophones-ces', options: ['ces', 'ses'], preuve: [/les siens/] },
];

function rubriqueHomophones(page: Page) {
	return page.locator('.ortho-rubrique').filter({
		has: page.locator('.cat-rubrique', { hasText: 'Les homophones' }),
	});
}

/* Joue des questions en tapant toujours la MÊME graphie, jusqu'à avoir vu une réponse
   juste ET une fausse : la banque est tirée au hasard, les deux issues finissent par
   sortir. Vérifie le marquage et le retour à chaque question, et s'arrête sur la
   première question qui complète la paire d'issues (ou sur la première erreur si
   `jusquAUneErreur`). La vérité vient du marquage de l'appli (`.correct`) ; la
   justesse des phrases de la banque relève de Vitest. */
async function jouer(
	page: Page,
	paire: (typeof PAIRES_CM1)[number],
	jusquAUneErreur = false,
): Promise<{ segments: string[]; donnee: string; attendue: string }> {
	const vues = new Set<boolean>();
	const choix = page.locator('#lqcmChoices .sprint-choice');
	const [donnee, attendue] = paire.options;
	// 40 questions : la probabilité de n'obtenir qu'une seule issue est négligeable.
	for (let tour = 0; tour < 40; tour++) {
		await expect(choix).toHaveCount(2);
		expect((await choix.allTextContents()).map((t) => t.trim()).sort()).toEqual(paire.options);
		// La phrase sans le repère visuel du trou ni son équivalent lu.
		const segments = await page.locator('.sprint-q-qcm').evaluate((el) => {
			const copie = el.cloneNode(true) as HTMLElement;
			copie.querySelectorAll('.sprint-blank, .trou-lu').forEach((n) => {
				n.replaceWith('@');
			});
			return (copie.textContent ?? '')
				.split('@')
				.map((t) => t.trim())
				.filter((t) => t !== '');
		});
		expect(segments.length).toBeGreaterThan(0);

		const clique = choix.filter({ hasText: new RegExp(`^\\s*${donnee}\\s*$`) });
		await clique.click();
		const juste = page.locator('.lqcm-ok');
		await expect(juste.or(page.locator('.lqcm-ko'))).toBeVisible();
		const reussi = await juste.isVisible();
		if (reussi) {
			await expect(clique).toHaveClass(/\bcorrect\b/);
			await expect(page.locator('#lqcmChoices .wrong')).toHaveCount(0);
		} else {
			await expect(clique).toHaveClass(/\bwrong\b/);
			await expect(choix.and(page.locator('.correct'))).toHaveText(attendue);
			await expect(page.locator('.lqcm-ko strong')).toHaveText(attendue);
			for (const mot of paire.preuve) {
				await expect(page.locator('.lqcm-expl')).toContainText(mot);
			}
		}
		vues.add(reussi);
		if (jusquAUneErreur ? !reussi : vues.size === 2) return { segments, donnee, attendue };

		await page.locator('#lqcmActions button').click();
		// Fin de série avant d'avoir tout vu : on relance la leçon.
		await expect(page.locator('#lqcmFeedback:not([hidden])')).toHaveCount(0);
		if ((await choix.count()) === 0) await page.reload({ waitUntil: 'networkidle' });
	}
	throw new Error(`${paire.id} : issue attendue jamais obtenue en 40 questions.`);
}

test('CM1 : la rubrique « Les homophones » propose les trois nouvelles paires', async ({
	page,
}) => {
	const errors = watchErrors(page);
	await gotoCM1(page, 'categorie-fr-orthographe');
	for (const { id } of PAIRES_CM1) {
		await expect(rubriqueHomophones(page).locator(`[data-lecon="${id}"]`)).toBeVisible();
	}
	expect(errors).toEqual([]);
});

test('CE2 : les trois paires CM1 sont absentes de la rubrique', async ({ page }) => {
	const errors = watchErrors(page);
	await gotoHash(page, 'categorie-fr-orthographe');
	// Témoin : la rubrique est bien rendue, sinon les absences ne prouveraient rien.
	await expect(rubriqueHomophones(page).locator('[data-lecon="fr-homophones-a"]')).toBeVisible();
	for (const { id } of PAIRES_CM1) {
		await expect(page.locator(`[data-lecon="${id}"]`)).toHaveCount(0);
	}
	expect(errors).toEqual([]);
});

for (const paire of PAIRES_CM1) {
	test(`CM1 ${paire.id} : deux graphies, réponse juste et fausse corrigées`, async ({ page }) => {
		const errors = watchErrors(page);
		await gotoCM1(page, 'categorie-fr-orthographe');
		await page.locator(`[data-lecon="${paire.id}"]`).click();
		await expect(page.locator('.lqcm-consigne')).toContainText('Choisis le bon mot');
		await jouer(page, paire);
		expect(errors).toEqual([]);
	});
}

test('CM1, critère 3 : une erreur sur leur/leurs arrive au journal encadrant', async ({ page }) => {
	const errors = watchErrors(page);
	await page.addInitScript(`localStorage.removeItem('ludaskia_encadrant_lock');`);
	await gotoCM1(page, 'lecon-fr-homophones-leur');
	const { segments, donnee, attendue } = await jouer(page, PAIRES_CM1[1], true);

	await page.goto('app.html#encadrant', { waitUntil: 'networkidle' });
	const carte = page.locator('.enc-err-lecon');
	await expect(carte).toHaveCount(1);
	await carte.locator('.enc-err-sum').click();
	const question = carte.locator('.enc-err-q');
	await expect(question).toHaveCount(1); // une seule erreur jouée
	for (const segment of segments) await expect(question).toContainText(segment);
	await expect(carte.locator('.enc-err-donnee')).toHaveText(
		new RegExp(`Réponse donnée\\s*:\\s*${donnee}\\s*$`),
	);
	await expect(carte.locator('.enc-err-bonne')).toHaveText(
		new RegExp(`Réponse attendue\\s*:\\s*${attendue}\\s*$`),
	);
	expect(errors).toEqual([]);
});
