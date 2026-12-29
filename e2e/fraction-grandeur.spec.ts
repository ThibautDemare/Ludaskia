/* ============================================================
   Smoke e2e — Fraction d'une grandeur (#758, CM1) : correction rédigée d'une saisie
   fausse (fiche et révision), journal, et champ groupé avec son unité.

   L'exercice est aléatoire. Pour viser l'erreur prévue d'un palier, le tirage est FIGÉ
   (`Math.random` à graine) : un premier passage lit dans la correction générale le calcul
   « quantité ÷ parts = une part », un rechargement rejoue la MÊME fiche. Aucune phrase de
   correction n'est recopiée ici : seule compte la différence entre générale et ciblée.
   ============================================================ */
import { test, expect, type Page } from '@playwright/test';
import { gotoHash, horsDecembre, seedAideVue, watchErrors } from './helpers';
import { codeDe, envoiFicheDe } from './partage-fixtures';

/* Posé AVANT `gotoHash`, dont l'amorçage préserve le niveau déjà fixé. */
const SEED_CM1 = `(() => {
	localStorage.setItem('ludaskia_profiles', JSON.stringify({ list: [{ uuid: 'e2e', name: 'E2E', emoji: '\\uD83E\\uDD8A', updatedAt: 1, niveauReference: 'cm1' }], active: 'e2e' }));
	localStorage.removeItem('ludaskia_encadrant_lock');
})();`;

const TIRAGE_FIGE = `(() => {
	let s = 758;
	Math.random = () => (s = (s * 48271) % 2147483647) / 2147483647;
})();`;

const UNITAIRE = 'num-frac-grandeur';
const PARTS = 'num-frac-grandeur-parts';
const FAUX = '999999'; // aucune erreur prévue ne peut valoir cela

test.beforeEach(async ({ page }) => {
	await horsDecembre(page);
	await seedAideVue(page);
});

const champs = (page: Page) => page.locator('input.ans');
const marque = async (page: Page, i: number) => {
	const id = await champs(page).nth(i).getAttribute('id');
	return page.locator(`.mark[data-for="${id}"]`);
};

async function ouvrirFiche(page: Page, id: string): Promise<void> {
	await page.addInitScript(SEED_CM1);
	await gotoHash(page, `lecon-${id}`);
	await expect(champs(page).first()).toBeVisible();
}

async function verifierJournal(page: Page): Promise<void> {
	await gotoHash(page, 'encadrant');
	const carte = page.locator('.enc-err-lecon');
	await expect(carte).toHaveCount(1);
	await carte.locator('.enc-err-sum').click();
	await expect(carte.locator('.enc-err-q').first()).not.toBeEmpty();
	await expect(carte.locator('.enc-err-donnee').first()).toHaveText(/Réponse donnée\s*:\s*\S/);
	await expect(carte.locator('.enc-err-bonne').first()).toHaveText(/Réponse attendue\s*:\s*\S/);
}

/* L'erreur prévue de chaque palier, déduite du calcul « q ÷ den = part ». */
const PALIERS = [
	{ id: UNITAIRE, nom: 'multiplié au lieu de diviser', erreur: (q: number, d: number) => q * d },
	{ id: PARTS, nom: 'arrêt à la division', erreur: (q: number, d: number) => q / d },
];

for (const { id, nom, erreur } of PALIERS) {
	test(`#758 ${id} fiche : juste, correction générale, ciblée (${nom}), vide`, async ({ page }) => {
		const errors = watchErrors(page);
		await page.addInitScript(TIRAGE_FIGE);
		await ouvrirFiche(page, id);
		const n = await champs(page).count();
		expect(n).toBeGreaterThanOrEqual(4);
		const attendues = await champs(page).evaluateAll((els) =>
			els.map((el) => el.getAttribute('data-answer')!),
		);
		for (let i = 0; i < n; i++) await champs(page).nth(i).fill(FAUX);
		await page.locator('#btnVerify').click();
		await expect(page.locator('.mark.wrong .correction-saisie')).toHaveCount(n);
		const generales = await page.locator('.correction-saisie').allTextContents();
		const calcul = generales[0].match(/(\d+)\s÷\s(\d+)\s=\s\d+/);
		expect(calcul, generales[0]).not.toBeNull();
		const visee = String(erreur(Number(calcul![1]), Number(calcul![2])));
		expect(visee).not.toBe(attendues[0]);

		// Même fiche rechargée.
		await page.reload({ waitUntil: 'networkidle' });
		await expect(champs(page)).toHaveCount(n);
		expect(await champs(page).first().getAttribute('data-answer')).toBe(attendues[0]);
		await champs(page).nth(0).fill(visee);
		await champs(page).nth(1).fill(FAUX);
		await champs(page).nth(2).fill(attendues[2]);
		await page.locator('#btnVerify').click();

		const ciblee = (await marque(page, 0)).locator('.correction-saisie');
		await expect(ciblee).toBeVisible();
		await expect(ciblee).not.toHaveText(generales[0]);
		await expect((await marque(page, 1)).locator('.correction-saisie')).toHaveText(generales[1]);
		await expect(await marque(page, 2)).toHaveClass(/correct/);
		await expect((await marque(page, 3)).locator('.correction-saisie')).toHaveCount(0);
		await expect(page.locator('.correction-saisie')).toHaveCount(2);
		expect(errors).toEqual([]);
	});

	test(`#758 ${id} mobile : unité sur la ligne du champ, correction dessous, fraction lisible`, async ({
		page,
	}) => {
		const errors = watchErrors(page);
		await page.addInitScript(TIRAGE_FIGE);
		await ouvrirFiche(page, id);
		expect(page.viewportSize()!.width).toBeLessThan(500);
		const n = await champs(page).count();
		for (let i = 0; i < n; i++) await champs(page).nth(i).fill(FAUX);
		await page.locator('#btnVerify').click();
		await expect(page.locator('.correction-saisie')).toHaveCount(n);

		const blocs = page.locator('.champ-unite');
		await expect(blocs).toHaveCount(n);
		// Les trois boîtes d'un bloc sont lues D'UN SEUL COUP : la page défile après la
		// vérification, et des mesures successives ne seraient pas comparables.
		const boites = await blocs.evaluateAll((els) =>
			els.map((el) => {
				const boite = (sel: string) => el.querySelector(sel)!.getBoundingClientRect().toJSON();
				return {
					champ: boite('input.ans'),
					unite: boite('.champ-unite-symbole'),
					texte: boite('.correction-saisie'),
				};
			}),
		);
		for (const { champ, unite, texte } of boites) {
			const milieu = unite.y + unite.height / 2;
			expect(milieu).toBeGreaterThan(champ.y);
			expect(milieu).toBeLessThan(champ.y + champ.height);
			expect(unite.x).toBeGreaterThanOrEqual(champ.x + champ.width);
			expect(texte.y).toBeGreaterThanOrEqual(champ.y + champ.height);
			expect(texte.y).toBeGreaterThanOrEqual(unite.y + unite.height - 1);
			expect(texte.x + texte.width).toBeLessThanOrEqual(page.viewportSize()!.width);
		}
		// Chiffres de la fraction : la taille calculée de chaque élément porteur de texte.
		const tailles = await page
			.locator('.correction-saisie .frac')
			.evaluateAll((els) =>
				els.flatMap((f) =>
					[f, ...f.querySelectorAll('*')]
						.filter((e) =>
							[...e.childNodes].some((c) => c.nodeType === 3 && /\d/.test(c.textContent!)),
						)
						.map((e) => parseFloat(getComputedStyle(e).fontSize)),
				),
			);
		expect(tailles.length).toBeGreaterThan(0);
		expect(Math.min(...tailles)).toBeGreaterThanOrEqual(14);
		expect(errors).toEqual([]);
	});

	test(`#758 ${id} fiche : l'erreur remonte au journal encadrant`, async ({ page }) => {
		const errors = watchErrors(page);
		await ouvrirFiche(page, id);
		await champs(page).first().fill(FAUX);
		await page.locator('#btnVerify').click();
		await expect(page.locator('.mark.wrong')).toHaveCount(1);
		await verifierJournal(page);
		expect(errors).toEqual([]);
	});

	test(`#758 ${id} révision : correction affichée, décrite par « Continuer », journal`, async ({
		page,
	}) => {
		const errors = watchErrors(page);
		await page.addInitScript(SEED_CM1);
		await page.addInitScript(
			`localStorage.setItem('e2e/ludaskia_lessonRevision', JSON.stringify({ '${id}@cm1': { palier: 0, prochaineRevision: 1, reussites: 0, dernierTest: null } }));`,
		);
		await gotoHash(page, 'revision-espacee');
		await page.locator('#revInput').fill(FAUX);
		await page.locator('#revValidate').click();
		const expl = page.locator('p.lqcm-expl#revExpl');
		await expect(expl).toBeVisible();
		await expect(expl).toContainText('÷');
		// La description accessible reprend la correction : on compare le calcul, seul
		// passage sans fraction empilée (dont le nom lu diffère du texte).
		const calcul = (await expl.textContent())!.match(/\d+\s÷\s\d+\s=\s\d+/)![0];
		await expect(page.locator('#revNext')).toHaveAccessibleDescription(
			new RegExp(calcul.replace(/\s/g, '\\s')),
		);
		await page.locator('#revNext').click(); // séance finie : sinon la sortie est retenue
		await verifierJournal(page);
		expect(errors).toEqual([]);
	});
}

test('#758 séance partagée : la réponse est corrigée sans correction rédigée', async ({ page }) => {
	const errors = watchErrors(page);
	const envoi = {
		...envoiFicheDe(UNITAIRE, [
			{
				type: 'text',
				question: 'Combien fait un quart de 20 € ? @ €',
				answer: '5',
				correction: { generale: 'PHRASE-GENERALE', ciblees: [{ reponse: '80', texte: 'CIBLE' }] },
			},
		]),
		niveau: 'cm1' as const,
	};
	await page.addInitScript(SEED_CM1);
	await gotoHash(page, `envoi/${await codeDe(envoi)}`);
	await page.locator('#partageCommencer').click();
	await champs(page).first().fill('80');
	await page.locator('#partageFini').click();
	await page.locator('#partageVoirCorrection').click();
	await expect(page.locator('.mark.wrong')).toBeVisible();
	await expect(page.locator('.correction-saisie')).toHaveCount(0);
	await expect(page.locator('body')).not.toContainText(/PHRASE-GENERALE|CIBLE/);
	expect(errors).toEqual([]);
});

test('#758 monnaie (leçon existante) : fiche rendue, unité groupée avec son champ', async ({
	page,
}) => {
	const errors = watchErrors(page);
	await gotoHash(page, 'lecon-mes-monnaie-calcul');
	await expect(champs(page).first()).toBeVisible();
	const bloc = page.locator('.champ-unite').first();
	await expect(bloc.locator('input.ans')).toBeVisible();
	await expect(bloc.locator('.champ-unite-symbole')).toHaveText(/^(€|c)$/);
	const attendu = await champs(page).first().getAttribute('data-answer');
	await champs(page).first().fill(attendu!);
	await page.locator('#btnVerify').click();
	await expect(await marque(page, 0)).toHaveClass(/correct/);
	expect(errors).toEqual([]);
});
