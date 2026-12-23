/* ============================================================
   Multiplication posée CM1 (#800) : lignes de produits partiels dont les zéros de
   décalage se saisissent, diagnostic « ligne par ligne » sous la grille, journal
   encadrant (une entrée par ligne fausse), tailles de la grille (critère 9).

   Écrite AVANT l'implémentation, contre `contrat.md` § 8. Aucun import de `src/`.
   ============================================================ */
import { test, expect, type Page, type Locator } from '@playwright/test';
import { watchErrors, gotoHash, horsDecembre, seedAideVue } from './helpers';
import { codeDe, envoiRunnerDe } from './partage-fixtures';

const CM1 = 'lecon-calc-multiplication-posee-cm1';
const CE2 = 'lecon-calc-multiplication-posee';
const MAX_TIRAGES = 30;

async function ouvrir(page: Page, hash: string): Promise<void> {
	await gotoHash(page, hash);
	await expect(page.locator('.posee').first()).toBeVisible();
}

/* Recharge la leçon jusqu'à une grille à au moins deux lignes (multiplicateur à 2 ou
   3 chiffres non nuls : ~80 % des tirages). Borné, échec franc sinon. `gotoHash` force
   un reload quand le hash est déjà affiché (README e2e). */
async function ouvrirGrilleADeuxLignes(page: Page): Promise<Locator> {
	const grille = page.locator('.posee').first();
	for (let i = 0; i < MAX_TIRAGES; i++) {
		await ouvrir(page, CM1);
		if ((await grille.locator('.posee-marque').count()) >= 2) return grille;
	}
	throw new Error(`Aucune grille à 2 lignes (.posee-marque) en ${MAX_TIRAGES} tirages`);
}

async function remplirBonnesReponses(grille: Locator): Promise<void> {
	const cases = grille.locator('.posee-input');
	const n = await cases.count();
	for (let i = 0; i < n; i++) {
		const c = cases.nth(i);
		await c.fill((await c.getAttribute('data-answer')) ?? '');
	}
}

test("#800 critère 4 : la leçon s'ouvre, les zéros de décalage sont des cases vides indiscernables", async ({
	page,
}) => {
	const errors = watchErrors(page);
	await horsDecembre(page);
	await seedAideVue(page);
	await ouvrir(page, CM1);
	const grille = page.locator('.posee').first();
	const cases = grille.locator('.posee-input');
	expect(await cases.count()).toBeGreaterThan(0);
	// Aucun zéro fourni, aucune case préremplie : rien ne distingue une case de décalage.
	await expect(grille.locator('.posee-zero')).toHaveCount(0);
	for (const v of await cases.evaluateAll((els) => els.map((e) => (e as HTMLInputElement).value))) {
		expect(v).toBe('');
	}
	expect(errors).toEqual([]);
});

test('#800 : tout juste (zéros de décalage compris) -> tout est correct, aucun bloc « à revoir »', async ({
	page,
}) => {
	const errors = watchErrors(page);
	await horsDecembre(page);
	await seedAideVue(page);
	await ouvrir(page, CM1);
	const grille = page.locator('.posee').first();
	const n = await grille.locator('.posee-input').count();
	await remplirBonnesReponses(grille);
	await page.locator('#poseeVerifier').click();
	await expect(grille.locator('.posee-input.correct')).toHaveCount(n);
	await expect(grille.locator('.posee-input.wrong')).toHaveCount(0);
	await expect(page.locator('.posee-revoir')).toHaveCount(0);
	expect(errors).toEqual([]);
});

test('#800 critères 6-7 : une ligne sans ses zéros de décalage -> message sous la grille + entrée de journal par ligne', async ({
	page,
}) => {
	const errors = watchErrors(page);
	await horsDecembre(page);
	await page.addInitScript(`localStorage.removeItem('ludaskia_encadrant_lock');`);
	await seedAideVue(page);
	const grille = await ouvrirGrilleADeuxLignes(page);

	// La 2e ligne a un rang >= 1 : sa marque (« ×30 », « ×800 »…) porte autant de zéros
	// que de cases de décalage. Ces dernières cases sont laissées vides, le reste est juste.
	const marque = grille.locator('.posee-marque').nth(1);
	const rang = ((await marque.innerText()).match(/0/g) ?? []).length;
	expect(rang).toBeGreaterThanOrEqual(1);
	const yMarque = (await marque.boundingBox())!.y;

	const cases = grille.locator('.posee-input');
	const n = await cases.count();
	const decalage: number[] = [];
	for (let i = 0; i < n; i++) {
		const box = (await cases.nth(i).boundingBox())!;
		if (Math.abs(box.y - yMarque) < 4) decalage.push(i); // cases de la 2e ligne, gauche -> droite
	}
	expect(decalage.length).toBeGreaterThan(rang);
	const aLaisserVides = new Set(decalage.slice(-rang));

	for (let i = 0; i < n; i++) {
		if (aLaisserVides.has(i)) continue;
		await cases.nth(i).fill((await cases.nth(i).getAttribute('data-answer')) ?? '');
	}
	await page.locator('#poseeVerifier').click();

	const revoir = page.locator('.posee-revoir[role="status"]');
	await expect(revoir).toBeVisible();
	// Libellé testé tel quel : c'est le message validé au contrat (§ 5), pas une paraphrase.
	await expect(revoir).toContainText("n'est pas bien décalée");
	// « SOUS la grille »
	const bGrille = (await grille.boundingBox())!;
	const bRevoir = (await revoir.boundingBox())!;
	expect(bRevoir.y).toBeGreaterThanOrEqual(bGrille.y + bGrille.height - 1);

	await gotoHash(page, 'encadrant');
	const carte = page.locator('.enc-err-lecon');
	await expect(carte).toHaveCount(1);
	await carte.locator('.enc-err-sum').click();
	await expect(carte.locator('.enc-err-q').first()).toContainText('ligne de');
	await expect(carte.locator('.enc-err-donnee').first()).toHaveText(/Réponse donnée\s*:\s*\S/);
	await expect(carte.locator('.enc-err-bonne').first()).toHaveText(/Réponse attendue\s*:\s*\S/);
	expect(errors).toEqual([]);
});

for (const [nom, hash] of [
	['CE2', CE2],
	['CM1', CM1],
] as const) {
	test(`#800 critère 9 (${nom}) : cases assez grandes et grille sans défilement horizontal`, async ({
		page,
	}) => {
		const errors = watchErrors(page);
		await horsDecembre(page);
		await seedAideVue(page);

		await page.setViewportSize({ width: 800, height: 900 });
		await ouvrir(page, hash);
		const hauteur800 = (await page.locator('.posee-input').first().boundingBox())!.height;
		expect(hauteur800).toBeGreaterThanOrEqual(44);

		await page.setViewportSize({ width: 360, height: 800 });
		await ouvrir(page, hash);
		const hauteur360 = (await page.locator('.posee-input').first().boundingBox())!.height;
		expect(hauteur360).toBeGreaterThanOrEqual(36);

		// Déterministe : pire cas 4 chiffres x 3 chiffres = 8 colonnes (signe + 7 chiffres),
		// donc 8 x largeur de colonne + 7 interstices, comparé à la place disponible.
		const mesures = await page
			.locator('.posee')
			.first()
			.evaluate((el) => {
				const cs = getComputedStyle(el);
				const col = parseFloat(cs.gridTemplateColumns.split(' ')[0]);
				const gap = parseFloat(cs.columnGap) || 0;
				const parent = el.parentElement!;
				const ps = getComputedStyle(parent);
				const dispo = parent.clientWidth - parseFloat(ps.paddingLeft) - parseFloat(ps.paddingRight);
				return { pire: 8 * col + 7 * gap, dispo };
			});
		expect(mesures.pire).toBeLessThanOrEqual(mesures.dispo);
		// Et rien ne déborde réellement de la page.
		const defile = await page.evaluate(
			() => document.documentElement.scrollWidth > document.documentElement.clientWidth,
		);
		expect(defile).toBe(false);
		expect(errors).toEqual([]);
	});
}

test('#800 critère 10 : une case qui reçoit le focus au clavier est dans la fenêtre (360 px)', async ({
	page,
}) => {
	const errors = watchErrors(page);
	await horsDecembre(page);
	await seedAideVue(page);
	await page.setViewportSize({ width: 360, height: 500 });
	await ouvrir(page, CM1);

	const cases = page.locator('.posee-input');
	const derniere = cases.last();
	await derniere.scrollIntoViewIfNeeded();
	// Focus clavier : on part de la 1re case et on avance au Tab jusqu'à une case-chiffre.
	await cases.first().focus();
	await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
	await page.keyboard.press('Shift+Tab');
	await page.keyboard.press('Tab');
	await expect(cases.first()).toBeFocused();

	const box = (await cases.first().boundingBox())!;
	const vh = page.viewportSize()!.height;
	expect(box.y).toBeGreaterThanOrEqual(0);
	expect(box.y + box.height).toBeLessThanOrEqual(vh);
	// Pas masquée par le bloc de décision collant (bouton Vérifier).
	const verif = await page.locator('#poseeVerifier').boundingBox();
	if (verif) {
		const chevauche = box.y < verif.y + verif.height && box.y + box.height > verif.y;
		expect(chevauche).toBe(false);
	}
	expect(errors).toEqual([]);
});

/* ---------- Journal ligne par ligne sur les autres chemins (G1, G2) et focus (G7) ---------- */

const LECON_CM1 = 'calc-multiplication-posee-cm1';
const SEED_PROFIL_CM1 = `(() => {
	localStorage.setItem('ludaskia_profiles', JSON.stringify({ list: [{ uuid: 'e2e', name: 'E2E', emoji: '\\uD83E\\uDD8A', updatedAt: 1, niveauReference: 'cm1' }], active: 'e2e' }));
	localStorage.setItem('e2e/ludaskia_tour_seen', 'true');
	localStorage.setItem('e2e/ludaskia_parents_seen', 'true');
	localStorage.removeItem('ludaskia_encadrant_lock');
})();`;

/* Les cases d'une ligne de produit partiel, dans l'ordre du calcul (de droite à gauche),
   dérivées de `data-ligne` : le test ne se fie pas à l'ordre d'implémentation du focus. */
const casesDeLigne = (grille: Locator, ligne: number): Locator =>
	grille.locator(`.posee-input[data-ligne="${ligne}"]`);

test('#800 G1 révision : une ligne fausse en révision -> une entrée « ligne de » au journal encadrant', async ({
	page,
}) => {
	const errors = watchErrors(page);
	await horsDecembre(page);
	await seedAideVue(page);
	await page.addInitScript(SEED_PROFIL_CM1);
	await page.addInitScript(
		`localStorage.setItem('e2e/ludaskia_lessonRevision', JSON.stringify({
			'${LECON_CM1}': { palier: 0, prochaineRevision: 1, reussites: 0, dernierTest: null }
		}));`,
	);
	const grille = page.locator('.posee').first();
	for (let i = 0; i < MAX_TIRAGES; i++) {
		await gotoHash(page, 'revision-espacee');
		await expect(grille).toBeVisible();
		if ((await grille.locator('.posee-marque').count()) >= 2) break;
	}
	expect(await grille.locator('.posee-marque').count()).toBeGreaterThanOrEqual(2);

	// Tout juste, sauf un chiffre de la 2e ligne (pas un zéro de décalage : la révision
	// refuse de valider une case vide).
	const cases = grille.locator('.posee-input');
	const n = await cases.count();
	for (let i = 0; i < n; i++) {
		await cases.nth(i).fill((await cases.nth(i).getAttribute('data-answer')) ?? '');
	}
	const fautive = casesDeLigne(grille, 1).first();
	const attendu = Number((await fautive.getAttribute('data-answer')) ?? '0');
	await fautive.fill(String((attendu + 1) % 10));
	await page.locator('#revValidate').click();
	await expect(page.locator('.rev-feedback.ko')).toBeVisible();

	// Une révision en cours bloque la navigation : on la termine d'abord.
	await page.locator('#revNext').click();
	await expect(page.locator('.rev-done')).toContainText('terminée');

	await gotoHash(page, 'encadrant');
	const carte = page.locator('.enc-err-lecon');
	await expect(carte).toHaveCount(1);
	await carte.locator('.enc-err-sum').click();
	await expect(carte.locator('.enc-err-q').first()).toContainText('ligne de');
	await expect(carte.locator('.enc-err-meta').first()).toContainText('révision');
	expect(errors).toEqual([]);
});

test('#800 G1+G2 séance partagée : ligne aux zéros de décalage vides mais RÉSULTAT juste -> la ligne est journalisée', async ({
	page,
}) => {
	const errors = watchErrors(page);
	await horsDecembre(page);
	await seedAideVue(page);
	await page.addInitScript(SEED_PROFIL_CM1);
	// 389 × 24 : deux lignes, la 2e (389 × 2, rang 1) porte UN zéro de décalage.
	const code = await codeDe(
		envoiRunnerDe(
			LECON_CM1,
			undefined,
			[{ type: 'posed', op: 'x', a: 389, b: 24, variante: 'cm1' }],
			'cm1',
		),
	);
	await gotoHash(page, `envoi/${code}`);
	await page.locator('#partageCommencer').click();
	const grille = page.locator('.posee').first();
	await expect(grille).toBeVisible();

	const cases = grille.locator('.posee-input');
	const n = await cases.count();
	const decalage = casesDeLigne(grille, 1).last(); // unités de la 2e ligne = zéro de décalage
	const idDecalage = await decalage.evaluate((el) => (el as HTMLInputElement).id);
	for (let i = 0; i < n; i++) {
		const c = cases.nth(i);
		if ((await c.evaluate((el) => (el as HTMLInputElement).id)) === idDecalage) continue;
		await c.fill((await c.getAttribute('data-answer')) ?? '');
	}
	await expect(decalage).toHaveValue('');
	// Une opération par écran (#808) : on valide l'opération, c'est la dernière de l'envoi.
	await page.locator('#poseeValider').click();
	await expect(page.locator('#partageFin')).toBeVisible();

	await gotoHash(page, 'encadrant');
	const carte = page.locator('.enc-err-lecon');
	await expect(carte).toHaveCount(1);
	await carte.locator('.enc-err-sum').click();
	await expect(carte.locator('.enc-err-q').first()).toContainText('ligne de');
	expect(errors).toEqual([]);
});

test("#800 G7 : un chiffre tapé envoie le focus à la case suivante de l'ordre de saisie, jamais à une retenue ; Retour arrière ne le déplace pas", async ({
	page,
}) => {
	const errors = watchErrors(page);
	await horsDecembre(page);
	await seedAideVue(page);
	const grille = await ouvrirGrilleADeuxLignes(page);

	// Ordre attendu, dérivé ici : ligne après ligne, chacune de droite à gauche.
	const ids = await grille.evaluate((g) => {
		const cs = [...g.querySelectorAll<HTMLInputElement>('input.posee-input')];
		const lignes = [...new Set(cs.map((c) => Number(c.dataset.ligne ?? 0)))].sort((a, b) => a - b);
		return lignes.flatMap((l) =>
			cs
				.filter((c) => Number(c.dataset.ligne ?? 0) === l)
				.reverse()
				.map((c) => c.id),
		);
	});
	expect(ids.length).toBeGreaterThan(3);
	const actif = () =>
		page.evaluate(() => {
			const a = document.activeElement as HTMLElement | null;
			return { id: a?.id ?? '', retenue: a?.classList.contains('posee-carry') ?? false };
		});

	await page.locator(`[id="${ids[0]}"]`).focus();
	for (let i = 0; i < 3; i++) {
		await page.keyboard.type('7');
		await expect.poll(actif).toEqual({ id: ids[i + 1], retenue: false });
	}

	// Retour arrière : la case vidée garde le focus.
	await page.locator(`[id="${ids[1]}"]`).focus();
	await page.keyboard.press('Backspace');
	await expect(page.locator(`[id="${ids[1]}"]`)).toHaveValue('');
	await expect(page.locator(`[id="${ids[1]}"]`)).toBeFocused();
	expect(await actif()).toEqual({ id: ids[1], retenue: false });
	expect(errors).toEqual([]);
});
