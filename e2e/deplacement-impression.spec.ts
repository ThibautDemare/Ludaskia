/* ============================================================
   Déplacements sur grille (#762) — le bilan IMPRIMÉ (média `print`), relecture impression.

   Le viewport est la zone imprimable d'une A4 à 96 ppp (182 × 269 mm), et `window.print`
   est remplacé par l'envoi de `beforeprint` (même geste que `impression-bilan.spec.ts`).

   La pagination n'est pas simulée par le navigateur : « la première page porte une
   question » se mesure sur la première unité INSÉCABLE (le plus grand ancêtre en
   `break-inside: avoid` de la première grille). Si elle ne tient pas sous le titre dans la
   hauteur d'une page, elle part à la page suivante et la page 1 reste vide.
   ============================================================ */
import { test, expect, type Page } from '@playwright/test';
import { gotoHash, horsDecembre, watchErrors } from './helpers';
import { LECONS, preparer } from './deplacement-aide';

const A4 = { width: 688, height: 1017 };

async function imprimerBilan(page: Page, lecons: readonly string[]): Promise<void> {
	await page.setViewportSize(A4);
	await horsDecembre(page);
	await preparer(page);
	await page.addInitScript(() => {
		window.print = () => window.dispatchEvent(new Event('beforeprint'));
	});
	await gotoHash(page, 'bilan-custom');
	await page.locator('#bcSelectNone').waitFor({ state: 'attached' });
	await page.evaluate((ids) => {
		document.querySelectorAll<HTMLInputElement>('.bc-lesson-check').forEach((cb) => {
			cb.checked = ids.includes(cb.value);
			cb.dispatchEvent(new Event('change', { bubbles: true }));
		});
	}, lecons);
	await expect(page.locator('.bc-lesson-check:checked')).toHaveCount(lecons.length);
	await page.locator('#bcPrint').click();
	await page.emulateMedia({ media: 'print' });
	await expect(page.locator('#sheets .bilan-grid .dpl-papier').first()).toBeVisible();
	await page.evaluate(() => document.fonts.ready);
}

for (const [nom, lecons] of [
	['les deux leçons', LECONS],
	['flèches seule', [LECONS[0]]],
	['avancer et tourner seule', [LECONS[1]]],
] as const) {
	test(`P1 : bilan imprimé, ${nom} — grilles dans leur bloc, bloc en pleine largeur, une question en page 1`, async ({
		page,
	}) => {
		const errors = watchErrors(page);
		await imprimerBilan(page, lecons);
		const mesure = await page.evaluate(() => {
			const feuille = document.querySelector('#sheets .bilan-grid')!.closest('.page')!;
			const blocs = [...feuille.querySelectorAll<HTMLElement>('.bloc')].filter((b) =>
				b.querySelector('.dpl-papier'),
			);
			const debords: string[] = [];
			blocs.forEach((bloc, i) => {
				const droite = bloc.getBoundingClientRect().right;
				bloc.querySelectorAll('.dpl-papier, .dpl-papier .dpl-svg').forEach((e) => {
					const d = e.getBoundingClientRect().right - droite;
					if (d > 1) debords.push(`bloc ${i + 1} : +${Math.round(d)} px`);
				});
			});
			let insecable: Element = feuille.querySelector('.dpl-papier')!;
			for (let e = insecable.parentElement; e && e !== feuille; e = e.parentElement)
				if (getComputedStyle(e).breakInside === 'avoid') insecable = e;
			return {
				blocs: blocs.length,
				portees: blocs.map((b) => getComputedStyle(b).columnSpan),
				debords,
				basPremiere: Math.round(
					insecable.getBoundingClientRect().bottom - feuille.getBoundingClientRect().top,
				),
			};
		});
		expect(mesure.blocs).toBe(lecons.length);
		expect.soft(mesure.debords, 'grilles qui débordent de leur bloc').toEqual([]);
		expect.soft(mesure.portees, 'column-span des blocs').toEqual(lecons.map(() => 'all'));
		expect
			.soft(mesure.basPremiere, 'bas de la première unité insécable (px sous le haut de feuille)')
			.toBeLessThanOrEqual(A4.height);
		expect(errors).toEqual([]);
	});
}
