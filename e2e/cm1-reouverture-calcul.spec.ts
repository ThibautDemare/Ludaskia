/* ============================================================
   Leçons CE2 rouvertes au CM1 avec leurs plages propres (#753).
   ------------------------------------------------------------
   - calcul mental : libellé CM1, fiche jouable, erreur journalisée (critère 4) ;
   - num-ranger : tuiles au CM1 (nombres ≥ 10 000) et repli TEXTE, joué à l'écran
     par un bilan reçu en lien (seul chemin d'écran qui replie les tuiles) ;
   - gardes de rendu : `.bignum` à la taille de son texte (écran et papier), une
     seule largeur de ligne de réponse par grille imprimée.
   Le profil CM1 est amorcé avant `gotoHash`, qui conserve un niveau déjà posé.
   Les envois sont fabriqués avec le vrai encodeur (cf. partage-fixtures.ts).
   ============================================================ */
import { test, expect, type Locator, type Page } from '@playwright/test';
import { gotoHash, horsDecembre, seedAideVue, watchErrors } from './helpers';
import { codeDe, decoderResultat, envoiBilanDe } from './partage-fixtures';

const SEED_CM1 = `localStorage.setItem('ludaskia_profiles', JSON.stringify({ list: [{ uuid: 'e2e', name: 'E2E', emoji: '\\uD83E\\uDD8A', updatedAt: 1, niveauReference: 'cm1' }], active: 'e2e' }));`;
const MULT = 'math-multiplier-10-100';
/* Espace fine insécable U+202F des classes de milliers. */
const FINE = '\u202f';

test.beforeEach(async ({ page }) => {
	await horsDecembre(page);
	await seedAideVue(page);
	await page.addInitScript(SEED_CM1);
});

const versNombre = (libelle: string): number => Number(libelle.replace(/\D/g, ''));

/* Remplit tous les champs d'une fiche à partir de `data-answer`, puis vérifie. */
async function remplirFiche(page: Page, saisie: (bon: string) => string): Promise<number> {
	const champs = page.locator('#sheets input.ans');
	await champs.first().waitFor();
	const n = await champs.count();
	for (let i = 0; i < n; i++) {
		const champ = champs.nth(i);
		await champ.fill(saisie((await champ.getAttribute('data-answer')) ?? ''));
	}
	await page.locator('#btnVerify').click();
	return n;
}

/* ---------- Calcul mental ---------- */

test('CM1 : le calcul mental propose « par 10, par 100, par 1 000 » et la fiche se corrige', async ({
	page,
}) => {
	const errors = watchErrors(page);
	await gotoHash(page, 'categorie-math-calcul-mental');
	const carte = page.locator(`.lesson-item[data-id="${MULT}"]`);
	// Libellé au mot près : c'est lui l'objet du test (libellé de niveau CM1, #753).
	await expect(carte).toContainText(`Multiplier par 10, par 100, par 1${FINE}000`, {
		useInnerText: false,
	});

	await gotoHash(page, `lecon-${MULT}`);
	const n = await remplirFiche(page, (bon) => bon);
	expect(n).toBeGreaterThan(0);
	await expect(page.locator('.mark.correct')).toHaveCount(n);
	await expect(page.locator('.mark.wrong')).toHaveCount(0);
	expect(errors).toEqual([]);
});

test('critère 4 : au CM1, une erreur sur × 10/100/1 000 arrive au journal encadrant', async ({
	page,
}) => {
	const errors = watchErrors(page);
	await page.addInitScript(`localStorage.removeItem('ludaskia_encadrant_lock');`);
	await gotoHash(page, `lecon-${MULT}`);
	await remplirFiche(page, (bon) => String(versNombre(bon) + 1));
	await page.locator('.mark.wrong').first().waitFor();

	await gotoHash(page, 'encadrant');
	const carte = page.locator('.enc-err-lecon');
	await expect(carte).toHaveCount(1);
	await carte.locator('.enc-err-sum').click();
	await expect(carte.locator('.enc-err-q').first()).toContainText('×');
	await expect(carte.locator('.enc-err-donnee').first()).toHaveText(/Réponse donnée\s*:\s*\S/);
	await expect(carte.locator('.enc-err-bonne').first()).toHaveText(/Réponse attendue\s*:\s*\S/);
	expect(errors).toEqual([]);
});

/* ---------- Je range les nombres ---------- */

test('CM1 ranger : les tuiles portent des grands nombres et le bon ordre est validé', async ({
	page,
}) => {
	const errors = watchErrors(page);
	await gotoHash(page, 'lecon-num-ranger');
	await page.locator('.lord-tuile').first().waitFor();
	const tuiles = await page
		.locator('.lord-tuile')
		.evaluateAll((els) => els.map((el) => el.getAttribute('data-val') ?? ''));
	// Chaque profil de série CM1 contient au moins un nombre ≥ 10 000.
	expect(Math.max(...tuiles.map(versNombre))).toBeGreaterThanOrEqual(10_000);

	// Le sens est tiré : lu dans la consigne (« … du plus petit au plus grand » ou l'inverse).
	const decroissant = /du plus grand au plus petit/.test(await page.locator('#sheets').innerText());
	const suite = [...tuiles].sort((a, b) => versNombre(a) - versNombre(b));
	if (decroissant) suite.reverse();
	for (const v of suite) await page.locator(`.lord-tuile[data-val="${v}"]`).click();
	await page.locator('#lordVerif').click();
	await expect(page.locator('.lord-cell.correct')).toHaveCount(suite.length);
	await expect(page.locator('.lord-cell.wrong')).toHaveCount(0);
	expect(errors).toEqual([]);
});

test('critère 4 : au CM1, un rangement raté arrive au journal avec ses nombres entiers', async ({
	page,
}) => {
	const errors = watchErrors(page);
	await page.addInitScript(`localStorage.removeItem('ludaskia_encadrant_lock');`);
	await gotoHash(page, 'lecon-num-ranger');
	await page.locator('.lord-tuile').first().waitFor();
	const tuiles = await page
		.locator('.lord-tuile')
		.evaluateAll((els) => els.map((el) => el.getAttribute('data-val') ?? ''));
	expect(Math.max(...tuiles.map(versNombre))).toBeGreaterThanOrEqual(10_000);
	const decroissant = /du plus grand au plus petit/.test(await page.locator('#sheets').innerText());
	const attendue = [...tuiles].sort((a, b) => versNombre(a) - versNombre(b));
	// Les deux plus petits échangés : la suite est fausse dans les deux sens.
	const posee = [attendue[1], attendue[0], ...attendue.slice(2)];
	if (decroissant) attendue.reverse();
	for (const v of posee) await page.locator(`.lord-tuile[data-val="${v}"]`).click();
	await page.locator('#lordVerif').click();
	await page.locator('.lord-cell.wrong').first().waitFor();

	await gotoHash(page, 'encadrant');
	const carte = page.locator('.enc-err-lecon');
	await expect(carte).toHaveCount(1);
	await carte.locator('.enc-err-sum').click();
	await expect(carte).toContainText('Je range les nombres');
	await expect(carte.locator('.enc-err-q').first()).toHaveText(/\S/);
	// Nombres séparés par « ; » (#448 : la virgule est décimale). Chaque morceau doit être
	// un nombre ENTIER, identique à sa tuile, espace fine des milliers comprise.
	const suiteLue = async (classe: string) => {
		const texte = (await carte.locator(classe).first().textContent()) ?? '';
		return texte
			.slice(texte.indexOf(':') + 1)
			.split(';')
			.map((n) => n.trim());
	};
	expect(await suiteLue('.enc-err-donnee')).toEqual(posee);
	expect(await suiteLue('.enc-err-bonne')).toEqual(attendue);
	expect(errors).toEqual([]);
});

const SUITE = ['9402', `12${FINE}345`, `22${FINE}305`, `617${FINE}741`];
const SAISIES = [
	{ titre: 'espace ordinaire des milliers', saisie: '9402 ; 12 345 ; 22 305 ; 617 741', ok: true },
	{ titre: 'sans espace', saisie: '9402 ; 12345 ; 22305 ; 617741', ok: true },
	{ titre: 'ordre faux', saisie: '12 345 ; 9402 ; 22 305 ; 617 741', ok: false },
];

for (const { titre, saisie, ok } of SAISIES) {
	test(`CM1 ranger, repli texte d'un bilan : ${titre} → ${ok ? 'juste' : 'faux'}`, async ({
		page,
	}) => {
		const errors = watchErrors(page);
		const envoi = envoiBilanDe([
			{
				lecon: 'num-ranger',
				exercices: [
					{
						type: 'tuilesOrdre',
						question: 'Range ces nombres du plus petit au plus grand.',
						tuiles: [SUITE[2], SUITE[0], SUITE[3], SUITE[1]],
						ordre: SUITE,
						nature: 'nombres',
					},
				],
			},
		]);
		await gotoHash(page, `envoi/${await codeDe({ ...envoi, niveau: 'cm1' })}`);
		await page.locator('#partageCommencer').click();
		await page.locator('.partage-item input.ans-suite').fill(saisie);
		await page.locator('#partageFini').click();

		const lien = await page.locator('#partageLien').inputValue();
		const resultat = await decoderResultat(lien.slice(lien.indexOf('#resultat/') + 10));
		if (!resultat.ok) throw new Error(`résultat non décodable : ${resultat.raison}`);
		expect(resultat.valeur.reponses.map((r) => r.statut)).toEqual([ok ? 'juste' : 'faux']);
		expect(errors).toEqual([]);
	});
}

/* ---------- Gardes de rendu : .bignum à la taille de son texte ---------- */

/* Taille calculée de chaque `.bignum` sous `racine`, à côté de celle de son parent. */
async function tailles(racine: Locator): Promise<{ nombre: string; parent: string }[]> {
	await racine.locator('.bignum').first().waitFor({ state: 'attached' });
	return racine.locator('.bignum').evaluateAll((els) =>
		els.map((el) => ({
			nombre: getComputedStyle(el).fontSize,
			parent: getComputedStyle(el.parentElement!).fontSize,
		})),
	);
}

async function exigerTailleDuTexte(racine: Locator): Promise<void> {
	for (const t of await tailles(racine)) expect(t.nombre).toBe(t.parent);
}

for (const lecon of ['num-comparer', 'num-encadrer-intercaler']) {
	test(`écran : un grand nombre a la taille de son texte (${lecon})`, async ({ page }) => {
		const errors = watchErrors(page);
		await gotoHash(page, `lecon-${lecon}`);
		await exigerTailleDuTexte(page.locator('#sheets'));
		expect(errors).toEqual([]);
	});
}

test("écran : un grand nombre a la taille de l'énoncé d'un parcours de bilan", async ({ page }) => {
	const errors = watchErrors(page);
	await page.addInitScript(() =>
		localStorage.setItem(
			'e2e/ludaskia_bilans',
			JSON.stringify([
				{
					id: 'fav-753',
					label: 'Parcours 753',
					lessonIds: ['num-encadrer-intercaler'],
					questionsPerLesson: 6,
					mode: 'bilan',
				},
			]),
		),
	);
	await gotoHash(page, 'accueil');
	await page.locator('.favori-btn-run').first().click();
	await exigerTailleDuTexte(page.locator('#bpStage .bp-enonce'));
	expect(errors).toEqual([]);
});

/* ---------- Gardes de rendu : papier ---------- */

/* Imprime la fiche d'une leçon depuis sa catégorie, par le chemin réel
   (`printScope` → `beforeprint`), la boîte du navigateur étant inaccessible. */
async function imprimerFiche(page: Page, categorie: string, lecon: string): Promise<void> {
	await page.addInitScript(() => {
		window.print = () => window.dispatchEvent(new Event('beforeprint'));
	});
	await gotoHash(page, `categorie-${categorie}`);
	await page.locator(`.lz-print[data-print="${lecon}"]`).click();
	await page.locator('#sheets .page input.ans').first().waitFor({ state: 'attached' });
	await page.emulateMedia({ media: 'print' });
}

test('impression CM1 ranger : tous les nombres d’une liste ont la même taille', async ({
	page,
}) => {
	const errors = watchErrors(page);
	await imprimerFiche(page, 'math-numeration', 'num-ranger');
	const listes = await page.locator('#sheets .conj-list').evaluateAll((els) =>
		els.map((liste) => ({
			grands: liste.querySelectorAll('.bignum').length,
			// Petits nombres (texte de l'item) et grands (.bignum) réunis.
			tailles: [
				...new Set(
					[...liste.querySelectorAll('.conj-op, .bignum')].map(
						(el) => getComputedStyle(el).fontSize,
					),
				),
			],
		})),
	);
	expect(listes.length).toBeGreaterThan(0);
	expect(listes.some((l) => l.grands > 0)).toBe(true);
	for (const liste of listes) expect(liste.tailles).toHaveLength(1);
	expect(errors).toEqual([]);
});

test('impression CM1 × 10/100/1 000 : une seule largeur de ligne de réponse par grille', async ({
	page,
}) => {
	const errors = watchErrors(page);
	await imprimerFiche(page, 'math-calcul-mental', MULT);
	const grille = page.locator('#sheets .grid').first();
	// La garde n'a de sens que si la grille mêle résultats courts et grands.
	await expect(grille.locator('input.ans-grand').first()).toBeAttached();
	await expect(grille.locator('input.ans:not(.ans-grand)').first()).toBeAttached();
	const largeurs = await grille
		.locator('input.ans')
		.evaluateAll((els) => els.map((el) => Math.round(el.getBoundingClientRect().width)));
	expect(largeurs[0]).toBeGreaterThan(0);
	expect([...new Set(largeurs)]).toHaveLength(1);
	expect(errors).toEqual([]);
});

test('écran CM1 × 10/100/1 000 : une seule largeur de champ par grille', async ({ page }) => {
	const errors = watchErrors(page);
	await gotoHash(page, `lecon-${MULT}`);
	const grille = page.locator('#sheets .grid').first();
	await expect(grille.locator('input.ans-grand').first()).toBeVisible();
	await expect(grille.locator('input.ans:not(.ans-grand)').first()).toBeVisible();
	const largeurs = await grille
		.locator('input.ans')
		.evaluateAll((els) => els.map((el) => Math.round(el.getBoundingClientRect().width)));
	expect([...new Set(largeurs)]).toHaveLength(1);
	expect(errors).toEqual([]);
});
