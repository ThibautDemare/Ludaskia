/* ============================================================
   Smoke e2e — Orthographe : « La lettre g : g, gu ou ge » (#799), CE2 et CM1.
   QCM à trou (trois choix g / gu / ge) dont le haut-parleur lit le mot COMPLET.

   Le runner QCM n'expose pas la bonne réponse avant correction : on la lit APRÈS la
   réponse (`.sprint-choice.correct`), ce qui suffit à reconstituer le mot complet.
   ⚠ Les libellés « Écouter le mot à compléter » et « (trou) » sont TESTÉS À LA LETTRE
   volontairement : ce sont des noms accessibles relus par l'accessibilité (#799).
   ============================================================ */
import { test, expect, type Page } from '@playwright/test';
import { watchErrors, gotoHash, horsDecembre } from './helpers';
import { CLEAR_PIN } from './journal-couverture';

const NOM_HP = 'Écouter le mot à compléter';

const seedProfil = (niveau: 'ce2' | 'cm1'): string =>
	`localStorage.setItem('ludaskia_profiles', JSON.stringify({ list: [{ uuid: 'e2e', name: 'E2E', emoji: '🦊', updatedAt: 1, niveauReference: '${niveau}' }], active: 'e2e' }));`;

/* Voix FR factice + journal des textes passés à `speak` (aucune voix en Chromium headless :
   sans stub, le haut-parleur n'existerait pas). */
const STUB_VOIX = `(() => {
	const voix = { lang: 'fr-FR', name: 'Voix FR de test', localService: true, default: true, voiceURI: 'e2e-voix-fr' };
	window.__lus = [];
	class FakeUtterance {
		constructor(text) { this.text = text; this.voice = null; this.lang = ''; this.rate = 1; }
		addEventListener() {}
	}
	window.SpeechSynthesisUtterance = FakeUtterance;
	const synth = window.speechSynthesis;
	synth.getVoices = () => [voix];
	synth.speak = (u) => { window.__lus.push(u.text); };
	synth.cancel = () => {};
})();`;

async function ouvrir(page: Page, niveau: 'ce2' | 'cm1', avecVoix = true): Promise<void> {
	await horsDecembre(page);
	await page.addInitScript(seedProfil(niveau));
	if (avecVoix) await page.addInitScript(STUB_VOIX);
	await gotoHash(page, 'lecon-fr-lettre-g');
	await page.locator('.sprint-choice').first().waitFor();
}

const lus = (page: Page): Promise<string[]> =>
	page.evaluate(() => (window as unknown as { __lus: string[] }).__lus);

/* Le mot complet, reconstitué depuis l'énoncé affiché : le trou (`.sprint-blank`, son annonce
   `.trou-lu`) est remplacé par la bonne option, lue une fois la question corrigée. */
async function motComplet(page: Page): Promise<string> {
	const bonne = ((await page.locator('.sprint-choice.correct').textContent()) ?? '').trim();
	return page.evaluate((b) => {
		const q = document.querySelector('.sprint-q-qcm') as HTMLElement;
		let s = '';
		const marche = (n: Node): void => {
			if (n.nodeType === Node.TEXT_NODE) s += n.textContent ?? '';
			else if (n instanceof HTMLElement) {
				if (n.classList.contains('sprint-blank')) s += b;
				else if (n.classList.contains('trou-lu') || n.tagName === 'BUTTON') return;
				else n.childNodes.forEach(marche);
			}
		};
		q.childNodes.forEach(marche);
		return s.replace(/\s+/g, '');
	}, bonne);
}

for (const niveau of ['ce2', 'cm1'] as const) {
	test(`lettre g (${niveau}) : s'ouvre sans erreur, trois choix, bonne réponse marquée correcte`, async ({
		page,
	}) => {
		const errors = watchErrors(page);
		await ouvrir(page, niveau, false);
		const choix = page.locator('.sprint-choice');
		expect(await choix.count()).toBe(3);
		expect((await choix.allTextContents()).map((s) => s.trim()).sort()).toEqual(['g', 'ge', 'gu']);
		// La bonne réponse n'est exposée qu'après correction : on tape, la bonne est alors marquée.
		await choix.first().click();
		await expect(page.locator('#lqcmFeedback')).toBeVisible();
		await expect(page.locator('.sprint-choice.correct')).toHaveCount(1);
		expect(errors).toEqual([]);
	});
}

test('lettre g : un seul haut-parleur, sur la question, au nom qui ne souffle pas le mot', async ({
	page,
}) => {
	const errors = watchErrors(page);
	await ouvrir(page, 'ce2');
	const hp = page.locator('.sprint-q-qcm').getByRole('button', { name: NOM_HP, exact: true });
	await expect(hp).toHaveCount(1);
	// Aucun haut-parleur sur les options, ni ailleurs que sur l'énoncé portant ce nom.
	await expect(page.locator('#lqcmChoices .item-tts')).toHaveCount(0);
	await expect(page.getByRole('button', { name: NOM_HP, exact: true })).toHaveCount(1);
	await page.locator('.sprint-choice').first().click();
	const mot = await motComplet(page);
	expect(mot.length).toBeGreaterThan(2);
	const nom = (await hp.getAttribute('aria-label')) ?? '';
	expect(nom.replace(/\s+/g, '')).not.toContain(mot);
	expect((await hp.getAttribute('title')) ?? '').not.toContain(mot);
	expect(errors).toEqual([]);
});

test("lettre g : le mot complet n'est lu qu'après un clic sur le haut-parleur", async ({
	page,
}) => {
	const errors = watchErrors(page);
	await ouvrir(page, 'ce2');
	const hp = page.getByRole('button', { name: NOM_HP, exact: true });
	await expect(hp).toBeVisible();
	const avant = await lus(page);
	await hp.click();
	const apres = await lus(page);
	expect(apres.length).toBe(avant.length + 1);
	const lu = apres[apres.length - 1].replace(/\s+/g, '');
	// Réponse après la lecture : le mot lu est l'énoncé complété par la bonne option.
	await page.locator('.sprint-choice').first().click();
	const mot = await motComplet(page);
	expect(lu.toLowerCase()).toBe(mot.toLowerCase());
	// Rien lu AVANT le clic ne contenait le mot complet.
	for (const t of avant)
		expect(t.replace(/\s+/g, '').toLowerCase()).not.toContain(mot.toLowerCase());
	expect(errors).toEqual([]);
});

test("lettre g : le trou est annoncé « (trou) » et le « ? » visuel est masqué au lecteur d'écran", async ({
	page,
}) => {
	const errors = watchErrors(page);
	await ouvrir(page, 'ce2', false);
	const q = page.locator('.sprint-q-qcm');
	await expect(q.locator('.sr-only')).toHaveText(/\(trou\)/);
	await expect(q.locator('.sprint-blank')).toHaveAttribute('aria-hidden', 'true');
	expect(errors).toEqual([]);
});

test('lettre g : une mauvaise réponse entre au journal encadrant (énoncé + deux réponses)', async ({
	page,
}) => {
	const errors = watchErrors(page);
	await page.addInitScript(CLEAR_PIN);
	await ouvrir(page, 'ce2', false);
	// La bonne réponse est inconnue avant correction : on retente (nouveau tirage) jusqu'à rater.
	for (let essai = 0; essai < 15; essai++) {
		await page.locator('.sprint-choice').first().click();
		if ((await page.locator('.sprint-choice.wrong').count()) > 0) break;
		await gotoHash(page, 'lecon-fr-lettre-g');
		await page.locator('.sprint-choice').first().waitFor();
	}
	await expect(page.locator('.sprint-choice.wrong')).toHaveCount(1);
	await gotoHash(page, 'encadrant');
	const carte = page.locator('.enc-err-lecon');
	await expect(carte).toHaveCount(1);
	await carte.locator('.enc-err-sum').click();
	await expect(carte.locator('.enc-err-q').first()).not.toBeEmpty();
	await expect(carte.locator('.enc-err-donnee').first()).toHaveText(/Réponse donnée\s*:\s*\S/);
	await expect(carte.locator('.enc-err-bonne').first()).toHaveText(/Réponse attendue\s*:\s*\S/);
	expect(errors).toEqual([]);
});
