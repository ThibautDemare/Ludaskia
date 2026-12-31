/* ============================================================
   Déplacements sur grille (#762) — la leçon : les deux leçons, les deux modes
   (« suivre » : toucher la case d'arrivée ; « programmer » : composer la suite).

   Les tests « A1 », « A4 », « A5 », « A7 », « A9 » et « A11 » sont les gates de la relecture
   d'accessibilité. Le tirage est aléatoire : on lit les attributs `data-*` de `.dpl-grille`.
   ============================================================ */
import { test, expect, type Page } from '@playwright/test';
import { watchErrors } from './helpers';
import {
	FLECHES,
	LECONS,
	TOURNER,
	caseDe,
	choisirCase,
	composer,
	exemple,
	exigerCibles44,
	exigerJournal,
	exigerPasDeDefilementHorizontal,
	exigerRienDevoile,
	fermerEtayage,
	ouvrirLecon,
	repondre,
} from './deplacement-aide';

const continuer = (page: Page) => page.locator('#dplActions button').first();

for (const lecon of LECONS) {
	for (const juste of [true, false]) {
		const issue = juste ? 'juste' : 'fausse';

		test(`${lecon} / suivre : réponse ${issue}, rien de dévoilé avant, trajet après`, async ({
			page,
		}) => {
			const errors = watchErrors(page);
			await ouvrirLecon(page, lecon, 'suivre');
			await expect(page.locator('#dplVerify')).toBeDisabled();
			await exigerRienDevoile(page);
			const choisie = await choisirCase(page, juste);
			await expect(caseDe(page, choisie)).toHaveAttribute('aria-pressed', 'true');
			await exigerRienDevoile(page);

			await page.locator('#dplVerify').click();
			await expect(page.locator(`#dplFeedback .lqcm-${juste ? 'ok' : 'ko'}`)).toBeVisible();
			await expect(page.locator('.dpl-trajet')).toBeVisible();
			await expect(page.locator('.dpl-trace-solution')).toHaveCount(1);
			await expect(page.locator('.dpl-marque-juste')).toHaveCount(1);
			await expect(page.locator('.dpl-marque-faux')).toHaveCount(juste ? 0 : 1);
			if (!juste) await exigerJournalApresSerie(page);
			expect(errors).toEqual([]);
		});

		test(`${lecon} / programmer : réponse ${issue}, rien de dévoilé avant, tracés après`, async ({
			page,
		}) => {
			const errors = watchErrors(page);
			await ouvrirLecon(page, lecon, 'programmer');
			await expect(page.locator('#dplVerify')).toBeDisabled();
			await exigerRienDevoile(page);
			await repondre(page, 'programmer', juste);
			await exigerRienDevoile(page);

			await page.locator('#dplVerify').click();
			await expect(page.locator(`#dplFeedback .lqcm-${juste ? 'ok' : 'ko'}`)).toBeVisible();
			await expect(page.locator('.dpl-trajet')).toBeVisible();
			await expect(page.locator('.dpl-trace-enfant')).toHaveCount(1);
			await expect(page.locator('.dpl-trace-exemple')).toHaveCount(juste ? 0 : 1);
			if (!juste) await exigerJournalApresSerie(page);
			expect(errors).toEqual([]);
		});
	}
}

/* La série en cours demande confirmation avant de sortir : on la confirme, puis on lit le
   journal. */
async function exigerJournalApresSerie(page: Page): Promise<void> {
	await page.evaluate(() => (location.hash = '#encadrant'));
	const arreter = page.getByRole('button', { name: 'Oui, arrêter' });
	if (await arreter.isVisible()) await arreter.click();
	await exigerJournal(page, 1);
}

/* ---------- Clavier seul ---------- */

async function tabJusqua(page: Page, selector: string): Promise<void> {
	for (let i = 0; i < 60; i++) {
		const ici = await page.evaluate((s) => !!document.activeElement?.matches(s), selector);
		if (ici) return;
		await page.keyboard.press('Tab');
	}
	throw new Error(`« ${selector} » jamais atteint au Tab`);
}

async function deplacerAuClavier(page: Page, de: string, vers: string): Promise<void> {
	const dc = vers.charCodeAt(0) - de.charCodeAt(0);
	const dl = Number(vers.slice(1)) - Number(de.slice(1));
	for (let i = 0; i < Math.abs(dc); i++)
		await page.keyboard.press(dc > 0 ? 'ArrowRight' : 'ArrowLeft');
	for (let i = 0; i < Math.abs(dl); i++)
		await page.keyboard.press(dl > 0 ? 'ArrowDown' : 'ArrowUp');
}

test('suivre au clavier seul : Tab, flèches, Entrée, jusqu’au verdict juste', async ({ page }) => {
	const errors = watchErrors(page);
	await ouvrirLecon(page, FLECHES, 'suivre');
	const grille = page.locator('.dpl-grille');
	const depart = (await grille.getAttribute('data-depart'))!;
	const arrivee = (await grille.getAttribute('data-answer'))!;
	await tabJusqua(page, 'button.dpl-case');
	await expect(caseDe(page, depart)).toBeFocused();
	await deplacerAuClavier(page, depart, arrivee);
	await expect(caseDe(page, arrivee)).toBeFocused();
	await page.keyboard.press('Enter');
	await expect(caseDe(page, arrivee)).toHaveAttribute('aria-pressed', 'true');
	await tabJusqua(page, '#dplVerify');
	await page.keyboard.press('Enter');
	await expect(page.locator('#dplFeedback .lqcm-ok')).toBeVisible();
	expect(errors).toEqual([]);
});

test('programmer au clavier seul : Tab et Entrée, jusqu’au verdict juste', async ({ page }) => {
	const errors = watchErrors(page);
	await ouvrirLecon(page, TOURNER, 'programmer');
	const suite = await exemple(page);
	for (const i of suite) {
		/* Tab ne fait qu'avancer : on repart du début de la page si la commande est passée. */
		await tabJusqua(page, `button.dpl-cmd[data-instruction="${i}"]`);
		await page.keyboard.press('Enter');
	}
	await expect(page.locator('li.dpl-emplacement[data-instruction]')).toHaveCount(suite.length);
	await tabJusqua(page, '#dplVerify');
	await page.keyboard.press('Enter');
	await expect(page.locator('#dplFeedback .lqcm-ok')).toBeVisible();
	expect(errors).toEqual([]);
});

/* ---------- Programmer : bornes de la suite ---------- */

for (const lecon of LECONS) {
	test(`${lecon} / programmer : à N puis à 0, les boutons sont inactifs et le focus reste en place`, async ({
		page,
	}) => {
		const errors = watchErrors(page);
		await ouvrirLecon(page, lecon, 'programmer');
		const max = await page.locator('li.dpl-emplacement').count();
		const cmd = page.locator('button.dpl-cmd').first();
		await cmd.focus();
		for (let i = 0; i < max; i++) await page.keyboard.press('Enter');
		await expect(page.locator('li.dpl-emplacement[data-instruction]')).toHaveCount(max);
		await expect(page.locator('.dpl-plein')).toBeVisible();
		await expect(cmd).toHaveAttribute('aria-disabled', 'true');
		await expect(cmd).toBeFocused();
		await page.keyboard.press('Enter'); // au-delà de N : rien ne s'ajoute
		await expect(page.locator('li.dpl-emplacement[data-instruction]')).toHaveCount(max);

		const effacer = page.locator('button.dpl-effacer');
		await effacer.focus();
		for (let i = 0; i < max; i++) await page.keyboard.press('Enter');
		await expect(page.locator('li.dpl-emplacement[data-instruction]')).toHaveCount(0);
		await expect(effacer).toHaveAttribute('aria-disabled', 'true');
		await expect(effacer).toBeFocused();
		await expect(page.locator('#dplVerify')).toBeDisabled();

		await composer(page, [(await exemple(page))[0]]);
		const tout = page.locator('button.dpl-tout-effacer');
		await tout.focus();
		await page.keyboard.press('Enter');
		await expect(tout).toHaveAttribute('aria-disabled', 'true');
		await expect(tout).toBeFocused();
		expect(errors).toEqual([]);
	});
}

/* ---------- Téléphone de 360 px ---------- */

for (const lecon of LECONS) {
	for (const mode of ['suivre', 'programmer'] as const) {
		test(`${lecon} / ${mode} à 360 px : cases et commandes d’au moins 44 px sur toute la série`, async ({
			page,
		}) => {
			const errors = watchErrors(page);
			await page.setViewportSize({ width: 360, height: 740 });
			await ouvrirLecon(page, lecon, mode);
			/* La série monte en taille (jusqu'à 6 colonnes) : on mesure les huit grilles. */
			for (let q = 0; q < 8; q++) {
				await expect(page.locator('.dpl-widget')).toBeVisible();
				await exigerCibles44(
					page.locator('button.dpl-case, button.dpl-cmd, .dpl-effacements button'),
				);
				await exigerPasDeDefilementHorizontal(page);
				await page.locator('#leconPasser').click();
				await fermerEtayage(page);
				await continuer(page).click();
			}
			expect(errors).toEqual([]);
		});
	}
}

/* ============================================================
   Gates d'accessibilité
   ============================================================ */

test('A1 : une case focalisée ET choisie garde un anneau de focus distinct de l’ombre « choisie »', async ({
	page,
}) => {
	const errors = watchErrors(page);
	await ouvrirLecon(page, FLECHES, 'suivre');
	await tabJusqua(page, 'button.dpl-case');
	await page.keyboard.press('ArrowUp');
	await page.keyboard.press('ArrowRight');
	await page.keyboard.press('Enter');
	const style = await page.evaluate(() => {
		const el = document.activeElement as HTMLElement;
		const s = getComputedStyle(el);
		return {
			choisie: el.matches('.dpl-case--choisie'),
			focusVisible: el.matches(':focus-visible'),
			contour: s.outlineStyle,
			couleurContour: s.outlineColor,
			couleurOmbre: /rgba?\([^)]*\)/.exec(s.boxShadow)?.[0] ?? '',
		};
	});
	expect(style.choisie && style.focusVisible, 'case choisie et focalisée au clavier').toBe(true);
	expect(style.contour).not.toBe('none');
	expect(style.couleurContour, 'anneau de même couleur que l’ombre : invisible').not.toBe(
		style.couleurOmbre,
	);
	expect(errors).toEqual([]);
});

for (const lecon of LECONS) {
	test(`A4 : ${lecon} — après « Continuer », le focus est sur le conteneur de la nouvelle question`, async ({
		page,
	}) => {
		const errors = watchErrors(page);
		await ouvrirLecon(page, lecon, 'suivre');
		await choisirCase(page, true);
		await page.locator('#dplVerify').click();
		await continuer(page).click();
		await expect(page.locator('#dplVerify')).toBeDisabled(); // nouvelle question
		const col = page.locator('.dpl-col');
		await expect(col, 'focus retombé hors de la question').toBeFocused();
		await expect(col).toHaveAccessibleName(/Question 2 sur 8/);
		expect(errors).toEqual([]);
	});
}

test('A5 : « suivre » expose la liste « Les instructions », sans puces mais toujours une liste', async ({
	page,
}) => {
	const errors = watchErrors(page);
	await ouvrirLecon(page, FLECHES, 'suivre');
	const liste = page.getByRole('list', { name: 'Les instructions' });
	await expect(liste).toBeVisible();
	/* Chromium garde le rôle malgré `list-style: none`, pas Safari/VoiceOver : seul le rôle
	   explicite le garantit, et lui seul est vérifiable ici. */
	await expect(liste).toHaveAttribute('role', 'list');
	await choisirCase(page, true);
	await page.locator('#dplVerify').click();
	const trajet = page.locator('.dpl-trajet');
	await expect(trajet).toBeVisible();
	if ((await trajet.evaluate((e) => getComputedStyle(e).listStyleType)) === 'none')
		await expect(trajet).toHaveAttribute('role', 'list');
	expect(errors).toEqual([]);
});

for (const lecon of LECONS) {
	test(`A7 : ${lecon} — suite pleine, chaque commande est décrite par le message ; plus après effacement`, async ({
		page,
	}) => {
		const errors = watchErrors(page);
		await ouvrirLecon(page, lecon, 'programmer');
		const max = await page.locator('li.dpl-emplacement').count();
		const cmds = page.locator('button.dpl-cmd');
		const n = await cmds.count();
		for (let i = 0; i < max; i++) await cmds.first().click();
		const plein = page.locator('.dpl-plein');
		await expect(plein).toBeVisible();
		const message = (await plein.innerText()).trim();
		for (let i = 0; i < n; i++)
			await expect(cmds.nth(i)).toHaveAccessibleDescription(message, { timeout: 1500 });
		await page.locator('button.dpl-effacer').click();
		for (let i = 0; i < n; i++) await expect(cmds.nth(i)).toHaveAccessibleDescription('');
		expect(errors).toEqual([]);
	});
}

test('A9 : Alt + Flèche gauche dans la grille n’est pas intercepté et ne déplace pas la case', async ({
	page,
}) => {
	const errors = watchErrors(page);
	await ouvrirLecon(page, FLECHES, 'suivre');
	await caseDe(page, 'A1').focus();
	await page.keyboard.press('ArrowRight');
	await expect(caseDe(page, 'B1')).toBeFocused();
	await page.evaluate(() =>
		window.addEventListener('keydown', (e) => {
			if (e.key === 'ArrowLeft') document.body.dataset.intercepte = String(e.defaultPrevented);
		}),
	);
	await page.keyboard.press('Alt+ArrowLeft');
	await expect(caseDe(page, 'B1'), 'le raccourci du navigateur a déplacé la case').toBeFocused();
	await expect(page.locator('body')).toHaveAttribute('data-intercepte', 'false');
	expect(errors).toEqual([]);
});

/* Garde du correctif d'A9 : Ctrl + Début / Fin sont des raccourcis DE LA GRILLE. */
test('A9 (garde) : Ctrl + Fin et Ctrl + Début vont toujours aux deux coins de la grille', async ({
	page,
}) => {
	const errors = watchErrors(page);
	await ouvrirLecon(page, FLECHES, 'suivre');
	await caseDe(page, 'A1').focus();
	const g = page.locator('.dpl-grille');
	const colonnes = Number(await g.getAttribute('data-colonnes'));
	const lignes = Number(await g.getAttribute('data-lignes'));
	await page.keyboard.press('Control+End');
	await expect(caseDe(page, `${String.fromCharCode(64 + colonnes)}${lignes}`)).toBeFocused();
	await page.keyboard.press('Control+Home');
	await expect(caseDe(page, 'A1')).toBeFocused();
	expect(errors).toEqual([]);
});

test('A11 : « Je ne sais pas » après un choix, aucune case n’a l’air choisie sans le dire', async ({
	page,
}) => {
	const errors = watchErrors(page);
	await ouvrirLecon(page, FLECHES, 'suivre');
	const nom = await choisirCase(page, false);
	await page.locator('#leconPasser').click();
	await fermerEtayage(page);
	await expect(page.locator('.dpl-trajet')).toBeVisible();
	const c = caseDe(page, nom);
	const apparence = await c.evaluate((e) => getComputedStyle(e).boxShadow);
	const label = (await c.getAttribute('aria-label')) ?? '';
	expect(
		apparence === 'none' || /ta réponse|choisie/i.test(label),
		`case encore cerclée (${apparence}) alors que son nom est « ${label} »`,
	).toBe(true);
	expect(errors).toEqual([]);
});
