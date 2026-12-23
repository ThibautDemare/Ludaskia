/* ============================================================
   #822 : « Vérifier » sous l'opération dans les cinq leçons posées (addition, soustraction,
   multiplication CE2 et CM1, division).

   Écrite AVANT l'implémentation, contre les critères de l'issue. Aucun import de `src/`.
   Contrat DOM : `#poseeVerifier` / `#divVerifier`, dans `.lecon-decide` avec `#leconPasser`.
   Entrée (critère 6) n'est pas rejouée ici : `division-posee.spec.ts` (#816, critère 17) et
   `posee-une-par-ecran.spec.ts` la tiennent.
   ============================================================ */
import { test, expect, type Page, type Locator } from '@playwright/test';
import { watchErrors, gotoHash, horsDecembre, seedAideVue } from './helpers';

const SEED_CM1 = `(() => {
	localStorage.setItem('ludaskia_profiles', JSON.stringify({ list: [{ uuid: 'e2e', name: 'E2E', emoji: '\\uD83E\\uDD8A', updatedAt: 1, niveauReference: 'cm1' }], active: 'e2e' }));
	localStorage.setItem('e2e/ludaskia_tour_seen', 'true');
	localStorage.setItem('e2e/ludaskia_parents_seen', 'true');
})();`;

interface Lecon {
	nom: string;
	id: string;
	cm1: boolean;
	verifier: string;
	operation: string;
	actions: string;
}
const posee = (nom: string, id: string, cm1 = false): Lecon => ({
	nom,
	id,
	cm1,
	verifier: '#poseeVerifier',
	operation: '#poseeGrille',
	actions: '#poseeActions',
});

const ADDITION = posee('addition', 'calc-addition-posee');
const MULT_CM1 = posee('multiplication CM1', 'calc-multiplication-posee-cm1', true);
const DIVISION: Lecon = {
	nom: 'division',
	id: 'calc-division-posee',
	cm1: true,
	verifier: '#divVerifier',
	operation: '#divPotence',
	actions: '#divActions',
};
const LECONS: Lecon[] = [
	ADDITION,
	posee('soustraction', 'calc-soustraction-posee'),
	posee('multiplication CE2', 'calc-multiplication-posee'),
	MULT_CM1,
	DIVISION,
];

async function preparer(page: Page): Promise<void> {
	await horsDecembre(page);
	await page.addInitScript(`localStorage.removeItem('ludaskia_encadrant_lock');`);
	await seedAideVue(page);
}

async function ouvrir(page: Page, l: Lecon): Promise<void> {
	await preparer(page);
	if (l.cm1) await page.addInitScript(SEED_CM1);
	await gotoHash(page, `lecon-${l.id}`);
	await expect(page.locator(l.operation)).toBeVisible();
}

async function boite(loc: Locator) {
	await expect(loc).toBeVisible();
	return (await loc.boundingBox())!;
}

/* Division : prend le bon premier nombre à partager (lu à l'écran), la 1re étape apparaît. */
async function prendrePremierNombre(page: Page): Promise<void> {
	const boutons = page.locator('.div-chiffre');
	await boutons.first().waitFor();
	const chiffres = (await boutons.allInnerTexts()).map((t) => Number(t.trim()));
	const v = Number((await page.locator('.div-diviseur').innerText()).replace(/\D/g, ''));
	let partiel = 0;
	let k = 0;
	while (k < chiffres.length && partiel < v) partiel = partiel * 10 + chiffres[k++];
	await boutons.nth(k - 1).click();
	await expect(page.locator('.div-etape[data-etape="0"]')).toBeVisible();
}

/* Une réponse fausse, à coup sûr : de quoi obtenir un verdict et UNE entrée de journal. */
async function repondreFaux(page: Page, l: Lecon): Promise<void> {
	if (l === DIVISION) {
		await prendrePremierNombre(page);
		// Un produit à 999 est faux quel que soit le tirage.
		const etape = page.locator('.div-etape[data-etape="0"]');
		await etape.locator('.div-q').fill('1');
		await etape.locator('.div-p').fill('999');
		return;
	}
	const cases = page.locator('#poseeGrille input.posee-input[data-answer]');
	await cases.first().waitFor();
	const n = await cases.count();
	for (let i = 0; i < n; i++) {
		const bon = Number(await cases.nth(i).getAttribute('data-answer'));
		await cases.nth(i).fill(String(i === 0 ? (bon + 1) % 10 : bon));
	}
}

async function erreursAuJournal(page: Page): Promise<string[]> {
	await gotoHash(page, 'encadrant');
	await expect(page.locator('.enc-block').first()).toBeVisible();
	return page.locator('.enc-err-lecon .enc-err-q').allTextContents();
}

const xp = (page: Page) =>
	page.evaluate(() => Number(localStorage.getItem('e2e/ludaskia_xp') ?? 0));

const couleurs = (loc: Locator) =>
	loc.evaluate((el) => {
		const cs = getComputedStyle(el);
		return { fond: cs.backgroundColor, texte: cs.color, rayon: cs.borderRadius };
	});

/* ---------- critères 1 à 4 : place, apparence, barre ---------- */

for (const l of LECONS) {
	test(`#822 critères 1, 2, 3, 4 (${l.nom}) : « Vérifier » actif sous l'opération, lien dessous, plus rien dans la barre`, async ({
		page,
	}) => {
		const errors = watchErrors(page);
		// Référence : le « Vérifier » d'une leçon de tri, une question à la fois.
		await preparer(page);
		if (l.cm1) await page.addInitScript(SEED_CM1);
		await gotoHash(page, 'lecon-fr-vocab-champs-tri');
		const reference = await couleurs(page.locator('.lecon-decide > button.sprint-btn'));

		await gotoHash(page, `lecon-${l.id}`);
		await expect(page.locator(l.operation)).toBeVisible();
		const bouton = page.locator(`.lecon-decide > button.sprint-btn${l.verifier}`);
		await expect(bouton).toBeVisible();
		await expect(bouton).toBeEnabled();
		// Libellé intentionnel : c'est le nom du bouton qui est exigé.
		await expect(page.getByRole('button', { name: 'Vérifier', exact: true })).toHaveCount(1);
		await expect(page.locator('#btnVerify')).toBeHidden();
		expect(await couleurs(bouton)).toEqual(reference);

		const op = await boite(page.locator(l.operation));
		const verif = await boite(bouton);
		const lien = await boite(page.locator('#leconPasser'));
		// Assez loin des cases : un doigt qui déborde corrigerait une opération inachevée.
		expect(verif.y - (op.y + op.height)).toBeGreaterThanOrEqual(24);
		expect(lien.y).toBeGreaterThanOrEqual(verif.y + verif.height - 1);
		expect(errors).toEqual([]);
	});
}

/* ---------- critère 4 : opération vide ---------- */

for (const l of [ADDITION, DIVISION]) {
	test(`#822 critère 4 (${l.nom}) : sur une opération vide, « Vérifier » redit quoi faire sans corriger ni journaliser`, async ({
		page,
	}) => {
		const errors = watchErrors(page);
		await ouvrir(page, l);
		const xp0 = await xp(page);
		await page.locator(l.verifier).click();

		if (l === DIVISION) {
			await expect(page.locator('#divAide')).toHaveClass(/div-aide--rappel/);
			await expect(page.locator('#divStatus')).not.toBeEmpty();
		} else {
			await expect(page.locator('#poseeAide')).toBeVisible();
			await expect(page.locator('#poseeStatus')).not.toBeEmpty();
		}
		// Second appui à vide : la région est vidée puis réécrite, sinon le lecteur d'écran, face
		// au même texte, ne redit rien.
		const region = page.locator(l === DIVISION ? '#divStatus' : '#poseeStatus');
		const rappel = await region.innerText();
		await region.evaluate((el) => {
			const w = window as unknown as { textes: string[] };
			w.textes = [];
			new MutationObserver(() => w.textes.push(el.textContent ?? '')).observe(el, {
				childList: true,
			});
		});
		await page.locator(l.verifier).click();
		await expect
			.poll(() => page.evaluate(() => (window as unknown as { textes: string[] }).textes))
			.toEqual(['', rappel]);
		await expect(page.locator(l.verifier)).toBeEnabled();
		await expect(page.locator('#leconPasser')).toBeVisible();
		await expect(
			page.locator('.posee-verdict, .posee-revoir, .div-egalite, .wrong, .correct'),
		).toHaveCount(0);
		await expect(page.locator(`${l.actions} button`)).toHaveCount(0);
		await expect(page.locator('.lqcm-progress-lab')).toContainText('1 /');
		expect(await xp(page)).toBe(xp0);
		expect(await erreursAuJournal(page)).toEqual([]);
		expect(errors).toEqual([]);
	});
}

/* ---------- critère 5 : après correction ou révélation ---------- */

for (const l of [ADDITION, DIVISION]) {
	for (const issue of ['correction', 'révélation'] as const) {
		test(`#822 critère 5 (${l.nom}, ${issue}) : les deux boutons disparaissent, « Continuer » sous l'opération a le focus, pas de second passage`, async ({
			page,
		}) => {
			const errors = watchErrors(page);
			await ouvrir(page, l);
			if (issue === 'correction') {
				await repondreFaux(page, l);
				await page.locator(l.verifier).click();
			} else await page.locator('#leconPasser').click();

			const suite = page.locator(`${l.actions} button.sprint-btn`);
			await expect(suite).toBeFocused();
			await expect(suite).toContainText('Continuer');
			await expect(page.locator(l.verifier)).toBeHidden();
			await expect(page.locator('#leconPasser')).toBeHidden();
			await expect(page.locator('#btnVerify')).toBeHidden();
			const op = await boite(page.locator(l.operation));
			expect((await boite(suite)).y).toBeGreaterThanOrEqual(op.y + op.height - 1);

			// Même forcés, ni le bouton masqué ni celui de la barre ne recorrigent.
			// Comptes et non `innerHTML` : une annonce différée réécrit une région live.
			const etat = () =>
				page
					.locator(
						'#sheets :is(.correct, .wrong, .mark, .posee-verdict, .posee-revoir, .lecon-reveal)',
					)
					.count();
			const avant = await etat();
			const xp1 = await xp(page);
			await page.locator(l.verifier).dispatchEvent('click');
			await page.locator('#btnVerify').dispatchEvent('click');
			expect(await etat()).toBe(avant);
			await expect(page.locator('.lqcm-progress-lab')).toContainText('1 /');
			expect(await xp(page)).toBe(xp1);
			const journal = await erreursAuJournal(page);
			// Une révélation = une entrée ; une potence fausse peut en porter plusieurs (étapes).
			if (l === ADDITION || issue === 'révélation') expect(journal).toHaveLength(1);
			else expect(journal.length).toBeGreaterThan(0);
			expect(new Set(journal).size).toBe(journal.length);
			expect(errors).toEqual([]);
		});
	}
}

/* ---------- critère 7 : 360 px ---------- */

for (const l of [MULT_CM1, DIVISION]) {
	test(`#822 critère 7 (${l.nom}) : à 360 px, le bouton tient en entier, sans recouvrir l'opération ni le lien`, async ({
		page,
	}) => {
		const errors = watchErrors(page);
		await page.setViewportSize({ width: 360, height: 740 });
		await ouvrir(page, l);
		// La potence grandit après le premier choix : c'est là qu'elle peut mordre sur le bouton.
		if (l === DIVISION) await prendrePremierNombre(page);

		const bouton = page.locator(l.verifier);
		await bouton.scrollIntoViewIfNeeded();
		const op = await boite(page.locator(l.operation));
		const verif = await boite(bouton);
		const lien = await boite(page.locator('#leconPasser'));
		expect(verif.x).toBeGreaterThanOrEqual(0);
		expect(verif.x + verif.width).toBeLessThanOrEqual(360);
		expect(await bouton.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
		// Assez loin des cases : un doigt qui déborde corrigerait une opération inachevée.
		expect(verif.y - (op.y + op.height)).toBeGreaterThanOrEqual(24);
		expect(lien.y).toBeGreaterThanOrEqual(verif.y + verif.height - 1);
		expect(
			await page.evaluate(
				() => document.documentElement.scrollWidth <= document.documentElement.clientWidth,
			),
		).toBe(true);
		expect(errors).toEqual([]);
	});
}

/* ---------- critère 8 : tabulation ---------- */

for (const l of [ADDITION, DIVISION]) {
	test(`#822 critère 8 (${l.nom}) : après la dernière case, Tab mène à « Vérifier » puis au lien`, async ({
		page,
	}) => {
		const errors = watchErrors(page);
		await ouvrir(page, l);
		if (l === DIVISION) {
			await prendrePremierNombre(page);
			// Écrire un chiffre verrouille les boutons du dividende.
			await page.locator('.div-etape[data-etape="0"] .div-q').fill('1');
		}
		await page.locator(`${l.operation} input`).last().focus();
		await page.keyboard.press('Tab');
		await expect(page.locator(l.verifier)).toBeFocused();
		await page.keyboard.press('Tab');
		await expect(page.locator('#leconPasser')).toBeFocused();
		expect(errors).toEqual([]);
	});
}

/* ---------- critère 9 : les fiches ne changent pas ---------- */

for (const moment of ['avant correction', 'après correction'] as const) {
	test(`#822 critère 9 (fiche ouverte ${moment} d'une leçon posée) : « Vérifier » de la barre corrige toute la page`, async ({
		page,
	}) => {
		const errors = watchErrors(page);
		await ouvrir(page, ADDITION);
		if (moment === 'après correction') {
			await repondreFaux(page, ADDITION);
			await page.locator(ADDITION.verifier).click();
			await expect(page.locator(`${ADDITION.actions} button`)).toBeVisible();
		}
		// Changement de hash seul : le même document, donc l'état du runner quitté survit.
		await page.evaluate(() => (window.location.hash = '#lecon-num-comparer'));
		const champs = page.locator('#sheets input.ans[data-answer]');
		await champs.first().waitFor();
		await expect(page.locator('#poseeGrille')).toHaveCount(0);
		const n = await champs.count();
		expect(n).toBeGreaterThan(1);
		for (let i = 0; i < n; i++)
			await champs.nth(i).fill((await champs.nth(i).getAttribute('data-answer')) ?? '');
		await expect(page.locator('#btnVerify')).toBeVisible();
		await page.locator('#btnVerify').click();
		await expect(page.locator('#sheets .mark.correct')).toHaveCount(n);
		expect(errors).toEqual([]);
	});
}
