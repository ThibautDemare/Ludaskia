/* ============================================================
   Gestes partagés des specs « Déplacements sur grille » (#762).
   Ce n'est pas une spec : aucun test ici.
   ============================================================ */
import { expect, type Locator, type Page } from '@playwright/test';
import { gotoHash, seedAideVue } from './helpers';

export const FLECHES = 'geo-cm1-deplacer-fleches';
export const TOURNER = 'geo-cm1-avancer-tourner';
export const LECONS = [FLECHES, TOURNER] as const;
export type Mode = 'suivre' | 'programmer';

export const PROFIL_CM1 = `(() => {
  localStorage.setItem('ludaskia_profiles', JSON.stringify({ list: [{ uuid: 'e2e', name: 'E2E', emoji: '\\uD83E\\uDD8A', updatedAt: 1, niveauReference: 'cm1' }], active: 'e2e' }));
  localStorage.setItem('e2e/ludaskia_tour_seen', 'true');
  localStorage.setItem('e2e/ludaskia_parents_seen', 'true');
  localStorage.removeItem('ludaskia_encadrant_lock');
})();`;

export async function preparer(page: Page): Promise<void> {
	await page.addInitScript(PROFIL_CM1);
	await seedAideVue(page);
}

export async function ouvrirLecon(page: Page, lecon: string, mode: Mode): Promise<void> {
	await preparer(page);
	await gotoHash(page, `mode-${lecon}`);
	await page.locator(`.mode-btn[data-mode="${mode}"]`).click();
	await expect(page.locator(`.dpl-widget--${mode}`)).toBeVisible();
}

export const caseDe = (racine: Page | Locator, nom: string): Locator =>
	racine.locator(`button.dpl-case[data-case="${nom}"]`);

const attr = async (racine: Page | Locator, nom: string): Promise<string> =>
	(await racine.locator('.dpl-grille').getAttribute(nom)) ?? '';

/* « Suivre » : toucher la bonne case (juste), ou la case de départ (jamais l'arrivée). */
export async function choisirCase(racine: Page | Locator, juste: boolean): Promise<string> {
	const nom = await attr(racine, juste ? 'data-answer' : 'data-depart');
	await caseDe(racine, nom).click();
	return nom;
}

export const exemple = async (racine: Page | Locator): Promise<string[]> =>
	(await attr(racine, 'data-exemple')).split(' ');

/* Une suite qui n'atteint pas l'étoile. En relatif, pivoter ne déplace pas le robot ; en
   absolu, un seul pas à l'opposé du premier pas de l'exemple (minimal) ne peut y mener. */
export async function suiteFausse(racine: Page | Locator): Promise<string[]> {
	const [premier] = await exemple(racine);
	const oppose: Record<string, string> = {
		haut: 'bas',
		bas: 'haut',
		gauche: 'droite',
		droite: 'gauche',
	};
	return [oppose[premier] ?? 'tourneGauche'];
}

export async function composer(racine: Page | Locator, suite: string[]): Promise<void> {
	for (const i of suite) await racine.locator(`button.dpl-cmd[data-instruction="${i}"]`).click();
}

/* Pose une réponse, juste ou fausse, dans le mode voulu. */
export async function repondre(racine: Page | Locator, mode: Mode, juste: boolean): Promise<void> {
	if (mode === 'suivre') await choisirCase(racine, juste);
	else await composer(racine, juste ? await exemple(racine) : await suiteFausse(racine));
}

/* « Je ne sais pas » ouvre parfois d'abord l'explication de la notion : on la referme. */
export async function fermerEtayage(page: Page): Promise<void> {
	const panneau = page.locator('#etayageOverlay');
	if (await panneau.isVisible()) {
		await panneau.locator('.aide-close').click();
		await expect(panneau).toHaveCount(0);
	}
}

/* Aucune position ni trajet n'est donné avant la validation (critère 14). */
export async function exigerRienDevoile(racine: Page | Locator): Promise<void> {
	await expect(racine.locator('.dpl-widget').first()).toBeVisible();
	await expect(racine.locator('.dpl-trajet, .dpl-legende, [class*="dpl-trace"]')).toHaveCount(0);
	await expect(racine.locator('.dpl-marque-juste, .dpl-marque-faux')).toHaveCount(0);
	const noms = await racine
		.locator('button.dpl-case')
		.evaluateAll((els) => els.map((e) => e.getAttribute('aria-label') ?? ''));
	expect(noms.filter((n) => /arrivée|trajet/i.test(n))).toEqual([]);
}

/* Cibles d'au moins 44 × 44 px (tolérance d'arrondi sous-pixel : 0,1 px). */
export async function exigerCibles44(cibles: Locator): Promise<void> {
	const tailles = await cibles.evaluateAll((els) =>
		els.map((e) => {
			const r = e.getBoundingClientRect();
			return Math.min(r.width, r.height);
		}),
	);
	expect(tailles.length).toBeGreaterThan(0);
	expect(Math.min(...tailles), 'plus petite dimension d’une cible (px)').toBeGreaterThanOrEqual(
		43.9,
	);
}

export async function exigerPasDeDefilementHorizontal(page: Page): Promise<void> {
	const debord = await page.evaluate(
		() => document.documentElement.scrollWidth - document.documentElement.clientWidth,
	);
	expect(debord).toBeLessThanOrEqual(0);
}

/* Journal côté encadrant : `n` entrées pour cette unique leçon, énoncé et réponses lisibles. */
export async function exigerJournal(page: Page, n: number): Promise<void> {
	await gotoHash(page, 'encadrant');
	const carte = page.locator('.enc-err-lecon');
	await expect(carte).toHaveCount(1);
	await carte.locator('.enc-err-sum').click();
	await expect(carte.locator('.enc-err-item')).toHaveCount(n);
	await expect(carte.locator('.enc-err-q').first()).not.toBeEmpty();
	await expect(carte.locator('.enc-err-donnee').first()).toHaveText(/Réponse donnée\s*:\s*\S/);
	await expect(carte.locator('.enc-err-bonne').first()).toHaveText(/Réponse attendue\s*:\s*\S/);
}
