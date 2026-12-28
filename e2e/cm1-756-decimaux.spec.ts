/* ============================================================
   Smoke e2e — Décimaux CM1 (#756) : partie entière et arrondi, fractions usuelles,
   × ÷ par 10 et 100 (avec le tableau « changement de rang », crit. 14).

   Robuste au tirage : les saisies lisent `data-answer` ; les QCM, dont la réponse n'est
   pas dans le DOM avant correction, sont résolus par la règle de math écrite ici.
   ============================================================ */
import { test, expect, type Locator, type Page } from '@playwright/test';
import { gotoHash, horsDecembre, seedAideVue, watchErrors } from './helpers';

const ARRONDI = 'num-dec-arrondi';
const FRACTIONS = 'num-dec-fractions-usuelles';
const DECALAGE = 'math-decimaux-10-100';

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

const champs = (page: Page): Locator => page.locator('#sheets input.ans');

async function ouvrirFiche(page: Page, hash: string): Promise<number> {
	await gotoHash(page, hash);
	await champs(page).first().waitFor();
	return champs(page).count();
}

async function attendue(champ: Locator): Promise<string> {
	return (await champ.getAttribute('data-answer'))!;
}

/* Remplit toute la fiche, juste ou faux, puis vérifie. */
async function remplirEtVerifier(page: Page, faux: (i: number) => boolean): Promise<void> {
	const n = await champs(page).count();
	for (let i = 0; i < n; i++) {
		const champ = champs(page).nth(i);
		await champ.fill(faux(i) ? '9999' : await attendue(champ));
	}
	await page.locator('#btnVerify').click();
}

/* Bonne réponse d'un QCM de fraction usuelle : les quatre faits du critère. */
const USUELLES: [string, string][] = [
	['un demi', '0,5'],
	['un quart', '0,25'],
	['trois quarts', '0,75'],
	['un dixième', '0,1'],
];

/* Sélecteurs par défaut : le runner QCM de leçon ; la révision passe les siens. */
async function indiceFraction(
	page: Page,
	selEnonce = '.sprint-q-qcm',
	selChoix = '#lqcmChoices .sprint-choice',
): Promise<number> {
	const enonce = page.locator(selEnonce);
	const choix = page.locator(selChoix);
	await choix.first().waitFor();
	const frac = enonce.locator('.frac');
	if (await frac.count()) {
		const nom = await frac.getAttribute('aria-label');
		const virgule = USUELLES.find(([n]) => n === nom)![1];
		const textes = (await choix.allInnerTexts()).map((t) => t.trim());
		return textes.indexOf(virgule);
	}
	const virgule = (await enonce.innerText()).match(/\d,\d+/)![0];
	const nom = USUELLES.find(([, v]) => v === virgule)![0];
	for (let i = 0; i < (await choix.count()); i++)
		if (await choix.nth(i).locator(`.frac[aria-label="${nom}"]`).count()) return i;
	return -1;
}

async function indiceArrondi(page: Page): Promise<number> {
	const choix = page.locator('#lqcmChoices .sprint-choice');
	await choix.first().waitFor();
	const enonce = await page.locator('.sprint-q-qcm').innerText();
	const x = Number(enonce.match(/\d+(,\d+)?/)![0].replace(',', '.'));
	const bonne = /partie entière/.test(enonce) ? Math.floor(x) : Math.floor(x + 0.5);
	const textes = (await choix.allInnerTexts()).map((t) => t.trim());
	return textes.indexOf(String(bonne));
}

/* ---------- Catalogue et réussite (crit. 1) ---------- */

test('#756 crit. 1 : CM1, partie entière et arrondi, au catalogue et réussie', async ({ page }) => {
	const errors = watchErrors(page);
	await gotoHash(page, 'categorie-math-numeration');
	await expect(page.locator(`.lesson-item[data-id="${ARRONDI}"]`)).toBeVisible();
	await gotoHash(page, `mode-${ARRONDI}`);
	await page.locator('.mode-btn[data-mode="saisie"]').click();
	await champs(page).first().waitFor();
	const n = await champs(page).count();
	await remplirEtVerifier(page, () => false);
	await expect(page.locator('.mark.correct')).toHaveCount(n);
	expect(errors).toEqual([]);
});

test('#756 crit. 1 : CM1, fractions usuelles, au catalogue et réussie dans les deux sens', async ({
	page,
}) => {
	const errors = watchErrors(page);
	await gotoHash(page, 'categorie-math-numeration');
	await expect(page.locator(`.lesson-item[data-id="${FRACTIONS}"]`)).toBeVisible();
	await gotoHash(page, `lecon-${FRACTIONS}`);
	// Série de 8 = les 4 faits dans les 2 sens : tous doivent être jugés justes.
	for (let q = 0; q < 8; q++) {
		const i = await indiceFraction(page);
		expect(i).toBeGreaterThanOrEqual(0);
		await page.locator('#lqcmChoices .sprint-choice').nth(i).click();
		await expect(page.locator('.lqcm-ok')).toBeVisible();
		if (q < 7) {
			await page.locator('#lqcmActions button').click();
			await expect(page.locator('.lqcm-ok')).toHaveCount(0);
		}
	}
	expect(errors).toEqual([]);
});

test('#756 crit. 1 : CM1, × ÷ par 10 et 100, au catalogue et réussie sans tableau', async ({
	page,
}) => {
	const errors = watchErrors(page);
	await gotoHash(page, 'categorie-math-calcul-mental');
	await expect(page.locator(`.lesson-item[data-id="${DECALAGE}"]`)).toBeVisible();
	const n = await ouvrirFiche(page, `lecon-${DECALAGE}`);
	await remplirEtVerifier(page, () => false);
	await expect(page.locator('.mark.correct')).toHaveCount(n);
	await expect(page.locator('.rang-bloc')).toHaveCount(0);
	expect(errors).toEqual([]);
});

/* ---------- Journal encadrant (crit. 2) ---------- */

async function verifierJournal(page: Page): Promise<void> {
	await gotoHash(page, 'encadrant');
	const carte = page.locator('.enc-err-lecon');
	await expect(carte).toHaveCount(1);
	await carte.locator('.enc-err-sum').click();
	await expect(carte.locator('.enc-err-q').first()).not.toBeEmpty();
	await expect(carte.locator('.enc-err-donnee').first()).toHaveText(/Réponse donnée\s*:\s*\S/);
	await expect(carte.locator('.enc-err-bonne').first()).toHaveText(/Réponse attendue\s*:\s*\S/);
}

async function raterQcm(page: Page, bonne: number): Promise<void> {
	expect(bonne).toBeGreaterThanOrEqual(0);
	await page
		.locator('#lqcmChoices .sprint-choice')
		.nth(bonne === 0 ? 1 : 0)
		.click();
	await expect(page.locator('.lqcm-ko')).toBeVisible();
}

test('#756 crit. 2 : une erreur d’arrondi (QCM) arrive au journal', async ({ page }) => {
	const errors = watchErrors(page);
	await gotoHash(page, `mode-${ARRONDI}`);
	await page.locator('.mode-btn[data-mode="qcm"]').click();
	await raterQcm(page, await indiceArrondi(page));
	await verifierJournal(page);
	expect(errors).toEqual([]);
});

test('#756 crit. 2 : une erreur de fraction usuelle arrive au journal', async ({ page }) => {
	const errors = watchErrors(page);
	await gotoHash(page, `lecon-${FRACTIONS}`);
	await raterQcm(page, await indiceFraction(page));
	await verifierJournal(page);
	expect(errors).toEqual([]);
});

test('#756 crit. 2 : une erreur de × ÷ arrive au journal', async ({ page }) => {
	const errors = watchErrors(page);
	await ouvrirFiche(page, `lecon-${DECALAGE}`);
	await champs(page).first().fill('9999');
	await page.locator('#btnVerify').click();
	await expect(page.locator('.mark.wrong')).toHaveCount(1);
	await verifierJournal(page);
	expect(errors).toEqual([]);
});

/* ---------- Fiche × ÷ : clavier et tableau (crit. 14) ---------- */

test('#756 crit. 14 : fiche, clavier décimal, premier tableau ouvert, suivants derrière « Pourquoi ? »', async ({
	page,
}) => {
	const errors = watchErrors(page);
	const n = await ouvrirFiche(page, `lecon-${DECALAGE}`);
	// Décimal PARTOUT, y compris quand la réponse est entière (sinon le clavier la souffle).
	await expect(page.locator('#sheets input.ans[inputmode="decimal"]')).toHaveCount(n);
	await expect(page.locator('#sheets input.ans:not([data-answer*=","])')).not.toHaveCount(0);

	// La série garantit un « a,b × 10 » : on y recopie l'opérande avec un zéro (a,b0).
	const ligne = page
		.locator('#sheets .conj-op, #sheets .bop')
		.filter({ hasText: /\d,\d\s*×\s*10(?!0)/ })
		.first();
	const operande = (await ligne.innerText()).match(/\d+,\d(?=\s*×)/)![0];
	const piege = (await ligne.locator('input.ans').getAttribute('id'))!;
	for (let i = 0; i < n; i++) await champs(page).nth(i).fill('9999');
	await ligne.locator('input.ans').fill(`${operande}0`);
	await page.locator('#btnVerify').click();

	// Valeur égale à l'opérande, donc fausse.
	await expect(page.locator(`.mark[data-for="${piege}"]`)).toHaveClass(/wrong/);
	const blocs = page.locator('#sheets .rang-bloc');
	await expect(blocs).toHaveCount(n);
	await expect(blocs.first().locator('.rang-table')).toBeVisible();
	await expect(blocs.first().locator('.rang-pourquoi')).toHaveCount(0);

	const second = blocs.nth(1);
	const bouton = second.locator('.rang-pourquoi');
	await expect(bouton).toHaveAttribute('aria-expanded', 'false');
	await expect(second.locator('.rang-table')).toBeHidden();
	await bouton.click();
	await expect(bouton).toHaveAttribute('aria-expanded', 'true');
	await expect(second.locator('.rang-table')).toBeVisible();

	const noms = await page
		.locator('.rang-pourquoi')
		.evaluateAll((bs) => bs.map((b) => b.getAttribute('aria-label') ?? b.textContent));
	expect(noms).toHaveLength(n - 1);
	expect(new Set(noms).size).toBe(noms.length);

	// Virgule dite sur la ligne « avant » (a,b), pas sur la ligne « après » (entier).
	const blocPiege = ligne.locator('.rang-bloc');
	const ouvrir = blocPiege.locator('.rang-pourquoi[aria-expanded="false"]');
	if (await ouvrir.count()) await ouvrir.click(); // replié ou non selon son rang dans la fiche
	const virgule = (titre: string) =>
		blocPiege
			.locator('.rang-table tbody tr')
			.filter({ has: page.getByRole('rowheader', { name: titre, exact: true }) })
			.locator('.sr-only', { hasText: 'virgule' });
	await expect(virgule('avant')).toHaveCount(1);
	await expect(virgule('après')).toHaveCount(0);
	// La phrase reprend ce que l'enfant a écrit (« 2,50, c'est le même nombre… »).
	await expect(blocPiege.locator('.rang-phrase')).toContainText(`${operande}0`);

	// Retoucher le champ retire SON bloc, pas les autres.
	await ligne.locator('input.ans').fill('1');
	await expect(blocPiege).toHaveCount(0);
	await expect(blocs).toHaveCount(n - 1);
	expect(errors).toEqual([]);
});

test('#756 crit. 14 : à 360 px, la fiche corrigée ne défile pas horizontalement', async ({
	page,
}) => {
	const errors = watchErrors(page);
	await page.setViewportSize({ width: 360, height: 740 });
	const n = await ouvrirFiche(page, `lecon-${DECALAGE}`);
	await remplirEtVerifier(page, () => true);
	await expect(page.locator('#sheets .rang-bloc')).toHaveCount(n);
	const largeur = () => page.evaluate(() => document.documentElement.scrollWidth);
	expect(await largeur()).toBeLessThanOrEqual(360);
	// Tous les tableaux dépliés, dont les plus larges.
	for (const b of await page.locator('.rang-pourquoi').all()) await b.click();
	await expect(page.locator('#sheets .rang-table:visible')).toHaveCount(n);
	expect(await largeur()).toBeLessThanOrEqual(360);
	expect(errors).toEqual([]);
});

/* ---------- Les autres écrans qui révèlent la réponse ---------- */

test('#756 crit. 14 : « Réviser mes erreurs », clavier décimal et tableau ouvert', async ({
	page,
}) => {
	const errors = watchErrors(page);
	const n = await ouvrirFiche(page, `lecon-${DECALAGE}`);
	await remplirEtVerifier(page, () => true);
	await page.locator('#btnRedo').click();
	await expect(page.locator('.rang-bloc')).toHaveCount(0); // nouvelle fiche rendue
	await expect(champs(page)).toHaveCount(n);
	await expect(page.locator('#sheets input.ans[inputmode="decimal"]')).toHaveCount(n);
	await remplirEtVerifier(page, (i) => i === 0);
	await expect(page.locator('.rang-bloc')).toHaveCount(1);
	await expect(page.locator('.rang-bloc .rang-table')).toBeVisible();
	expect(errors).toEqual([]);
});

/* Rend UNE leçon CM1 due en révision espacée, puis ouvre la séance. */
async function ouvrirRevisionDue(page: Page, lecon: string): Promise<void> {
	await page.addInitScript((id) => {
		const now = Date.now();
		const jour = 86400000;
		localStorage.setItem(
			'e2e/ludaskia_lessonRevision',
			JSON.stringify({
				[`${id}@cm1`]: {
					palier: 2,
					prochaineRevision: now - jour,
					reussites: 2,
					dernierTest: now - 3 * jour,
				},
			}),
		);
	}, lecon);
	await gotoHash(page, 'revision-espacee');
}

test('#756 crit. 14 : révision espacée, clavier décimal et tableau ouvert', async ({ page }) => {
	const errors = watchErrors(page);
	await ouvrirRevisionDue(page, DECALAGE);
	const input = page.locator('#revInput');
	await expect(input).toHaveAttribute('inputmode', 'decimal');
	await input.fill('9999');
	await page.locator('#revValidate').click();
	await expect(page.locator('#revStage .rang-table')).toBeVisible();
	await expect(page.locator('#revStage .rang-pourquoi')).toHaveCount(0);
	expect(errors).toEqual([]);
});

test('#756 crit. 14 : en révision, « Je ne sais pas » montre aussi le tableau', async ({
	page,
}) => {
	const errors = watchErrors(page);
	await ouvrirRevisionDue(page, DECALAGE);
	await page.locator('#revGiveUp').click();
	// L'explication de la notion (#490) peut s'ouvrir avant le verdict : on la referme.
	const etayage = page.locator('#etayageOverlay');
	if (await etayage.count()) await page.keyboard.press('Escape');
	await expect(etayage).toHaveCount(0);
	await expect(page.locator('#revStage .rev-feedback.reveal')).toBeVisible();
	const bloc = page.locator('#revStage .rang-bloc');
	await expect(bloc).toHaveCount(1);
	// Ouvert d'emblée ou derrière « Pourquoi ? » : les deux tiennent l'exigence.
	const replie = bloc.locator('.rang-pourquoi[aria-expanded="false"]');
	if (await replie.count()) await replie.click();
	await expect(bloc.locator('.rang-table')).toBeVisible();
	expect(errors).toEqual([]);
});

test('#756 : en révision, l’explication d’une fraction ratée empile ses fractions', async ({
	page,
}) => {
	const errors = watchErrors(page);
	await ouvrirRevisionDue(page, FRACTIONS);
	const bonne = await indiceFraction(page, '.rev-q-qcm', '.rev-choice');
	expect(bonne).toBeGreaterThanOrEqual(0);
	await page
		.locator('#revStage .rev-choice')
		.nth(bonne === 0 ? 1 : 0)
		.click();
	const explication = page.locator('#revStage .lqcm-expl');
	await expect(explication.locator('.frac[aria-label]').first()).toBeVisible();
	await expect(explication).not.toContainText(/\d\s*\/\s*\d/);
	expect(errors).toEqual([]);
});

test('#756 crit. 14 : bilan guidé, le tableau figure dans les erreurs de fin de partie', async ({
	page,
}) => {
	const errors = watchErrors(page);
	await page.addInitScript(
		(json) => localStorage.setItem('e2e/ludaskia_bilans', json),
		JSON.stringify([
			{
				id: 'f756',
				label: 'Décimaux',
				lessonIds: [DECALAGE],
				questionsPerLesson: 3,
				mode: 'bilan',
			},
		]),
	);
	await gotoHash(page, 'accueil');
	await page.locator('.favori-btn-run').first().click();
	for (let q = 1; q <= 3; q++) {
		await expect(page.locator('.bp-question-num')).toContainText(new RegExp(`${q}\\D+3`));
		await expect(page.locator('#bpInput')).toHaveAttribute('inputmode', 'decimal');
		await page.locator('#bpInput').fill('9999');
		await page.locator('#bpValider').click();
	}
	const erreurs = page.locator('.bp-erreur');
	await expect(erreurs).toHaveCount(3);
	await expect(erreurs.first().locator('.rang-table')).toBeVisible();
	await expect(erreurs.nth(1).locator('.rang-table')).toBeHidden();
	await erreurs.nth(1).locator('.rang-pourquoi').click();
	await expect(erreurs.nth(1).locator('.rang-table')).toBeVisible();
	expect(errors).toEqual([]);
});

test('#756 crit. 14 : sprint, Entrée sur « Pourquoi ? » déplie sans passer à la suite', async ({
	page,
}) => {
	const errors = watchErrors(page);
	// Sprint scopé à une seule leçon : toute question est un × ÷ (cf. e2e/README.md).
	await gotoHash(page, 'bilan-cat-math-calcul-mental');
	await page.locator('#bcSelectNone').click();
	await page.locator(`.bc-lesson-check[value="${DECALAGE}"]`).evaluate((el) => {
		(el as HTMLInputElement).checked = true;
		el.dispatchEvent(new Event('change', { bubbles: true }));
	});
	await page.locator('.bc-mode-radio[value="sprint"]').check();
	await page.locator('#bcRun').click();
	const input = page.locator('#sprintInput');
	await expect(input).toHaveAttribute('inputmode', 'decimal');
	await input.fill('9999');
	await page.locator('#sprintValidate').click();
	const bouton = page.locator('.rang-pourquoi');
	await expect(bouton).toHaveAttribute('aria-expanded', 'false');
	const question = await page.locator('#sprintStage .sprint-q').innerText();
	await bouton.focus();
	await page.keyboard.press('Enter');
	await expect(bouton).toHaveAttribute('aria-expanded', 'true');
	await expect(page.locator('#sprintStage .rang-table')).toBeVisible();
	await expect(page.locator('#sprintContinue')).toBeVisible();
	await expect(page.locator('#sprintStage .sprint-q')).toHaveText(question, { useInnerText: true });

	// Le clavier ne doit pas souffler un résultat entier : on enchaîne jusqu'à en voir un.
	let entierVu = false;
	for (let q = 0; q < 30 && !entierVu; q++) {
		await page.locator('#sprintContinue').click();
		await expect(input).toBeVisible();
		const enonce = await page.locator('#sprintStage .sprint-q').innerText();
		const [, a, op, par] = enonce.match(/([\d,]+)\s*([×÷])\s*(\d+)/)!;
		const x = Number(a.replace(',', '.'));
		const resultat = op === '×' ? x * Number(par) : x / Number(par);
		entierVu = Math.abs(resultat - Math.round(resultat)) < 1e-9;
		await expect(input).toHaveAttribute('inputmode', 'decimal');
		await input.fill('9999');
		await page.locator('#sprintValidate').click();
	}
	expect(entierVu, 'aucun résultat entier tiré en 30 questions').toBe(true);
	expect(errors).toEqual([]);
});
