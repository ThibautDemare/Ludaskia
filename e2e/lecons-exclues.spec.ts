/* ============================================================
   Smoke e2e — leçons que l'appli ne propose plus (#821).
   L'encadrant écarte une leçon (Réglages ou Suivi), la rétablit ; l'appli ne la
   propose plus d'elle-même (révision, sprint), mais un choix explicite (favori,
   épingle, programme, catalogue) la sert toujours. La règle de sélection
   (diplôme, appoint, « Ta prochaine leçon »…) est tenue par
   tests/lecons-exclues.test.ts.
   ============================================================ */
import { test, expect, type Page } from '@playwright/test';
import { watchErrors, gotoHash, leconsDuNiveau } from './helpers';

const LECON = 'math-doubles';
const LABEL = 'Les doubles';
const AUTRE = 'math-tables-addition';
const LABEL_AUTRE = "Les tables d'addition";
const CLE_EXCLUES = 'e2e/ludaskia_leconsExclues';

/* Écrit une clé du profil e2e AVANT le premier chargement seulement : un rechargement ne
   doit pas écraser ce que l'appli a écrit entre-temps (sessionStorage sert de témoin). */
async function semer(page: Page, donnees: Record<string, unknown>): Promise<void> {
	await page.addInitScript((d: Record<string, unknown>) => {
		for (const [cle, valeur] of Object.entries(d)) {
			if (sessionStorage.getItem('seme:' + cle)) continue;
			localStorage.setItem('e2e/' + cle, JSON.stringify(valeur));
			sessionStorage.setItem('seme:' + cle, '1');
		}
	}, donnees);
}

const JOUR = 86_400_000;
function due(palier = 3) {
	const now = Date.now();
	return { palier, prochaineRevision: now - JOUR, reussites: 4, dernierTest: now - 15 * JOUR };
}

const exclues = (page: Page) =>
	page.evaluate((k) => JSON.parse(localStorage.getItem(k) || '[]') as string[], CLE_EXCLUES);

test('critères 1 et 6 — Réglages : exclure une leçon jamais travaillée, la lister, la rétablir, annuler', async ({
	page,
}) => {
	const errors = watchErrors(page);
	await gotoHash(page, 'encadrant/reglages');

	const bloc = page.locator('#encExcluBloc');
	const ligne = bloc.locator(`.enc-exclu-item[data-lesson="${LECON}"]`);
	const choisir = bloc.locator('[data-act="exclusion-choisir"]');
	await expect(bloc.locator('.enc-exclu-item')).toHaveCount(0);

	await choisir.click();
	await expect(choisir).toHaveAttribute('aria-expanded', 'true');
	await bloc.locator('.enc-sel-mat > summary').first().click();
	await bloc.locator('.enc-sel-cat > summary', { hasText: 'Calcul mental' }).click();
	const dansArbre = bloc.locator(`[data-act="exclusion-selecteur"][data-lesson="${LECON}"]`);
	await dansArbre.click();

	await expect(ligne).toContainText(LABEL);
	await expect(dansArbre).toBeFocused(); // le catalogue reste ouvert, sur la même ligne
	expect(await exclues(page)).toEqual([LECON]);

	await ligne.locator('[data-act="retablir"]').click();
	await expect(ligne).toHaveCount(0);
	const annuler = bloc.locator('[data-act="exclusion-annuler"]');
	await expect(annuler).toBeFocused();
	expect(await exclues(page)).toEqual([]);

	await annuler.click();
	await expect(ligne).toContainText(LABEL);
	expect(await exclues(page)).toEqual([LECON]);

	await page.reload({ waitUntil: 'networkidle' });
	await expect(ligne).toContainText(LABEL);

	expect(errors).toEqual([]);
});

for (const seule of [false, true]) {
	test(`critère 7 — Suivi : « Ne plus proposer » puis « Annuler » rend le même palier (${
		seule ? 'seule entrée du récap' : 'parmi d’autres'
	})`, async ({ page }) => {
		const errors = watchErrors(page);
		await semer(page, {
			ludaskia_lessonRevision: {
				[`${LECON}@ce2`]: due(3),
				...(seule ? {} : { [`${AUTRE}@ce2`]: due(1) }),
			},
		});
		await gotoHash(page, 'encadrant');

		const section = page.locator('.enc-rev-section');
		await section.locator('[data-act="revision-mode"][data-mode="urgence"]').click();
		const ligne = section.locator('.enc-rev-item').filter({ hasText: LABEL });
		const palier = await ligne.locator('.enc-rev-palier').innerText();

		await ligne.locator('[data-act="exclure"]').click();

		await expect(ligne).toHaveCount(0);
		await expect(section.locator('.enc-rev-item')).toHaveCount(seule ? 0 : 1);
		await expect(section.locator('#encExcluTexte')).toContainText(LABEL);
		// Leçon non épinglée : rien ne doit laisser croire qu'elle reste proposée.
		await expect(section.locator('#encExcluTexte')).not.toContainText('À revoir');
		if (seule) {
			// Récap vidé par l'exclusion : renvoi aux Réglages, pas de « premières leçons ».
			const vide = section.locator('.enc-hint');
			await expect(vide).toContainText('Réglages');
			await expect(vide).not.toContainText('premières leçons');
		}
		const annuler = section.locator('[data-act="exclusion-annuler"]');
		await expect(annuler).toBeFocused();

		await annuler.click();
		await expect(ligne).toBeVisible();
		await expect(ligne.locator('.enc-rev-palier')).toHaveText(palier);
		expect(await exclues(page)).toEqual([]);

		expect(errors).toEqual([]);
	});
}

test('Suivi « Par catégorie » : la catégorie reste ouverte, « Annuler » ramène à la ligne ; épinglée, le message le dit', async ({
	page,
}) => {
	const errors = watchErrors(page);
	await semer(page, {
		ludaskia_lessonRevision: { [`${LECON}@ce2`]: due(3), [`${AUTRE}@ce2`]: due(1) },
		ludaskia_revoir: [LECON],
	});
	await gotoHash(page, 'encadrant');

	const section = page.locator('.enc-rev-section');
	const categorie = section.locator('details.enc-rev-d', { hasText: 'Calcul mental' });
	await categorie.locator('> summary').click();
	const bouton = section.locator(`[data-act="exclure"][data-lesson="${LECON}"]`);
	await bouton.click();

	await expect(bouton).toHaveCount(0);
	await expect(categorie).toHaveAttribute('open', '');
	// Libellés voulus : où la leçon épinglée reste visible pour l'enfant.
	await expect(section.locator('#encExcluTexte')).toContainText('accueil');
	await expect(section.locator('#encExcluTexte')).toContainText('« À revoir »');

	await section.locator('[data-act="exclusion-annuler"]').click();
	await expect(bouton).toBeFocused();
	await expect(bouton).toBeInViewport();

	expect(errors).toEqual([]);
});

test('Réglages : sur une ligne basse du catalogue, le bouton garde le focus et sa place ; le geste est annoncé', async ({
	page,
}) => {
	const errors = watchErrors(page);
	await gotoHash(page, 'encadrant/reglages');
	const bloc = page.locator('#encExcluBloc');
	await bloc.locator('[data-act="exclusion-choisir"]').click();
	await bloc.locator('.enc-sel-mat > summary').first().click();
	const categories = bloc.locator('.enc-sel-mat').first().locator('.enc-sel-cat > summary');
	for (const resume of await categories.all()) await resume.click();

	const bouton = bloc.locator('.enc-sel-mat').first().locator('[data-act="exclusion-selecteur"]');
	const bas = bouton.last();
	await bas.scrollIntoViewIfNeeded();
	const cadre = bloc.locator('#sel-corps-exclusions');
	expect(await cadre.evaluate((c) => c.scrollTop)).toBeGreaterThan(0); // le montage défile bien
	const avant = (await bas.boundingBox())!.y;
	await bas.click();

	await expect(bas).toBeFocused();
	await expect(bas).toBeInViewport();
	expect(Math.abs((await bas.boundingBox())!.y - avant)).toBeLessThan(5);
	const message = await bloc.locator('#encExcluTexte').innerText();
	await expect(bloc.locator('#encExcluStatus')).toHaveText(message);

	expect(errors).toEqual([]);
});

test('catégorie entièrement exclue : ni sprint ni bilan de l’appli ; choisir et imprimer restent', async ({
	page,
}) => {
	const errors = watchErrors(page);
	await gotoHash(page, 'categorie-math-calcul-mental');
	const sprint = page.locator('.cat-action[data-act="sprint"]');
	await expect(sprint).toBeVisible(); // témoin sans exclusion

	await page.evaluate(
		([k, ids]) => localStorage.setItem(k, ids),
		[CLE_EXCLUES, JSON.stringify(leconsDuNiveau('math', 'ce2'))],
	);
	await page.reload({ waitUntil: 'networkidle' });
	for (const act of ['custom', 'print']) {
		await expect(page.locator(`.cat-action[data-act="${act}"]`)).toBeVisible();
	}
	for (const act of ['express', 'complet', 'sprint']) {
		await expect(page.locator(`.cat-action[data-act="${act}"]`)).toHaveCount(0);
	}

	expect(errors).toEqual([]);
});

/* Petite catégorie (3 leçons en CE2) : l'express les prend toutes, sans tirage de leçons. */
const POSEES = ['calc-addition-posee', 'calc-multiplication-posee', 'calc-soustraction-posee'];
const ECARTEE = POSEES[0];

/* Passe toutes les questions du bilan en cours, puis lit les leçons du récapitulatif. */
async function leconsDuRecap(page: Page): Promise<string[]> {
	const ecran = page.locator('#bpStage, .bp-fin-partie, .bp-recap').first();
	for (let i = 0; i < 100; i++) {
		await ecran.waitFor();
		if (await page.locator('.bp-recap').isVisible()) {
			const lignes = page.locator('.bp-recap .bp-lecon');
			return (
				await lignes.evaluateAll((ls) => ls.map((l) => l.getAttribute('data-lesson')!))
			).sort();
		}
		if (await page.locator('.bp-fin-partie').isVisible()) {
			await page.locator('#bpPartieSuivante, #bpVoirBilan').click();
			continue;
		}
		const numero = page.locator('.bp-question-num');
		const avant = await numero.innerText();
		await page.locator('#bpPasser').click();
		await expect(page.getByText(avant, { exact: true })).toHaveCount(0);
	}
	throw new Error('Le bilan ne se termine pas');
}

test('bilans express et complet d’une catégorie : sans la leçon exclue', async ({ page }) => {
	const errors = watchErrors(page);
	for (const exclue of [false, true]) {
		if (exclue) {
			await page.evaluate(
				([k, v]) => localStorage.setItem(k, v),
				[CLE_EXCLUES, JSON.stringify([ECARTEE])],
			);
		}
		for (const act of ['express', 'complet']) {
			await gotoHash(page, 'categorie-math-calcul');
			await page.locator(`.cat-action[data-act="${act}"]`).click();
			expect(await leconsDuRecap(page), `${act}, exclue : ${exclue}`).toEqual(
				exclue ? POSEES.slice(1) : POSEES,
			);
		}
	}

	expect(errors).toEqual([]);
});

test('bilan « Je choisis mes leçons » et favori : la leçon exclue y reste', async ({ page }) => {
	const errors = watchErrors(page);
	await semer(page, {
		ludaskia_leconsExclues: [ECARTEE],
		ludaskia_bilans: [
			{
				id: 'f1',
				label: 'Favori',
				categoryId: 'math-calcul',
				lessonIds: [ECARTEE],
				questionsPerLesson: 1,
				mode: 'bilan',
			},
		],
	});
	await gotoHash(page, 'categorie-math-calcul');
	await page.locator('.cat-action[data-act="custom"]').click();
	await expect(page.locator(`.bc-lesson-check[value="${ECARTEE}"]`)).toBeChecked();
	await page.locator('#bcRun').click();
	// Le composeur liste aussi les leçons d’une autre classe : seule la présence compte.
	expect(await leconsDuRecap(page)).toContain(ECARTEE);

	await gotoHash(page, 'categorie-math-calcul');
	await page.locator('#catFavoris [data-run="f1"]').click();
	expect(await leconsDuRecap(page)).toEqual([ECARTEE]);

	expect(errors).toEqual([]);
});

test('panneau d’aide : la leçon d’avant, exclue, n’est plus proposée à épingler', async ({
	page,
}) => {
	const errors = watchErrors(page);
	const AVANT = 'calc-addition-posee';
	const prerequis = page.locator(`.etay-prerequis[data-prerequis="${AVANT}"]`);
	const ouvrir = async () => {
		await page.locator('.etayage-btn').click();
		await expect(page.locator('#etayageOverlay')).toBeVisible();
	};
	await gotoHash(page, 'lecon-calc-soustraction-posee');
	await ouvrir();
	await expect(prerequis.locator('#etayEpingler')).toBeVisible(); // témoin sans exclusion

	await page.evaluate(
		([k, v]) => localStorage.setItem(k, v),
		[CLE_EXCLUES, JSON.stringify([AVANT])],
	);
	await page.reload({ waitUntil: 'networkidle' });
	await ouvrir();
	await expect(prerequis).toHaveCount(0);
	await expect(page.locator('#etayEpingler')).toHaveCount(0);

	expect(errors).toEqual([]);
});

test('critère 9 — accueil : la seule leçon due est exclue, la carte Révision n’annonce rien', async ({
	page,
}) => {
	const errors = watchErrors(page);
	await semer(page, { ludaskia_lessonRevision: { [`${LECON}@ce2`]: due() } });
	await gotoHash(page, 'accueil');
	// Témoin : sans exclusion, ce montage annonce bien une révision.
	const carte = page.locator('#cardRevision');
	await expect(carte).not.toHaveClass(/card-inactive/);

	await page.evaluate(
		([k, id]) => localStorage.setItem(k, JSON.stringify([id])),
		[CLE_EXCLUES, LECON],
	);
	await page.reload({ waitUntil: 'networkidle' });
	await expect(carte).toHaveClass(/card-inactive/);
	await expect(carte.locator('.go')).toBeHidden();
	await expect(page.locator('#recRevision')).not.toContainText(/\d/);

	await gotoHash(page, 'revision-espacee');
	await expect(page.locator('.rev-done-lab')).toContainText('Rien à réviser');

	expect(errors).toEqual([]);
});

test('critère 3 — sprint « tout », matière, catégorie : la leçon exclue sort du pool', async ({
	page,
}) => {
	const errors = watchErrors(page);
	// Pool réduit : deux leçons « déjà vues », dont une exclue. Les comptes sont déterministes.
	await semer(page, {
		ludaskia_lessonFirstSeen: { [`${LECON}@ce2`]: 1, [`${AUTRE}@ce2`]: 1 },
		ludaskia_leconsExclues: [LECON],
	});
	await gotoHash(page, 'sprint-config');
	await expect(page.locator('.sc-scope[value="seen"]')).toBeChecked();
	for (const valeur of ['all', 'subject:math', 'category:math-calcul-mental']) {
		await expect(page.locator(`.sc-option:has(.sc-radio[value="${valeur}"]) .sc-count`)).toHaveText(
			'1 leçon',
		);
	}

	await page.locator('#scLaunch').click();
	await expect(page.locator('.sprint-lesson')).toHaveText(LABEL_AUTRE);

	expect(errors).toEqual([]);
});

test('critère 12 — un sprint favori sert la leçon exclue', async ({ page }) => {
	const errors = watchErrors(page);
	await semer(page, {
		ludaskia_leconsExclues: [LECON],
		ludaskia_bilans: [
			{ id: 'f1', label: 'Favori', lessonIds: [LECON], questionsPerLesson: 3, mode: 'sprint' },
		],
		ludaskia_seance: [
			{
				id: 'd1',
				etapes: [{ id: 'e1', kind: 'favori', refs: ['f1'], count: 1 }],
				recurrence: { type: 'hebdo', jours: [1, 2, 3, 4, 5, 6, 7] },
			},
		],
	});
	await gotoHash(page, 'seance');
	await page.locator('.programme-tuile[data-act="lancer"]').first().click();
	await expect(page).toHaveURL(/#sprint$/);
	await expect(page.locator('.sprint-lesson')).toHaveText(LABEL);

	expect(errors).toEqual([]);
});

test('critères 11 et 12 — épinglée, programme et catalogue servent encore la leçon exclue', async ({
	page,
}) => {
	const errors = watchErrors(page);
	await semer(page, {
		ludaskia_leconsExclues: [LECON],
		ludaskia_revoir: [LECON],
		ludaskia_seance: [
			{
				id: 'd1',
				etapes: [{ id: 'e1', kind: 'lecon', ref: LECON, count: 1 }],
				recurrence: { type: 'hebdo', jours: [1, 2, 3, 4, 5, 6, 7] },
			},
		],
	});
	await gotoHash(page, 'accueil');
	await expect(page.locator('#aRevoir')).toHaveAttribute('data-lesson', LECON);

	await gotoHash(page, 'seance');
	await page.locator('.programme-tuile[data-act="lancer"]').first().click();
	await expect(page).toHaveURL(new RegExp(`#(mode|lecon)-${LECON}$`));
	await expect(page.locator('.ans').first()).toBeVisible();

	// Catalogue : la leçon y figure, se joue, et la jouer ne lève pas l'exclusion.
	await gotoHash(page, 'categorie-math-calcul-mental');
	await page.locator('.lesson-item', { hasText: LABEL }).click();
	const champ = page.locator('.ans').first();
	await champ.fill((await champ.getAttribute('data-answer')) ?? '');
	await page.locator('#btnVerify').click();
	await expect(page.locator('.mark.correct').first()).toBeVisible();
	expect(await exclues(page)).toEqual([LECON]);

	expect(errors).toEqual([]);
});

test('smartphone 360 px : le récap de révision avec « Ne plus proposer » ne déborde pas', async ({
	page,
}) => {
	const errors = watchErrors(page);
	await page.setViewportSize({ width: 360, height: 740 });
	await semer(page, {
		ludaskia_lessonRevision: {
			[`${LECON}@ce2`]: due(3),
			'math-decomposer-multiplication@ce2': due(2),
			'math-multiplier-20-30-40@ce2': due(1),
		},
	});
	await gotoHash(page, 'encadrant');
	const section = page.locator('.enc-rev-section');

	for (const mode of ['categorie', 'urgence', 'palier']) {
		await section.locator(`[data-act="revision-mode"][data-mode="${mode}"]`).click();
		if (mode === 'categorie') {
			for (const resume of await section.locator('details.enc-rev-d > summary').all())
				await resume.click();
		}
		const boutons = section.locator('[data-act="exclure"]');
		await expect(boutons).toHaveCount(3);
		for (const bouton of await boutons.all()) {
			await expect(bouton).toBeVisible();
			const debord = await bouton.evaluate((b) => {
				const ligne = b.closest('li')!;
				const r = b.getBoundingClientRect();
				const l = ligne.getBoundingClientRect();
				return {
					bouton: Math.round(Math.max(r.right - l.right, l.left - r.left)),
					ligne: ligne.scrollWidth - ligne.clientWidth,
					ecran: Math.round(l.right - document.documentElement.clientWidth),
				};
			});
			expect(Math.max(debord.bouton, debord.ligne, debord.ecran), mode).toBeLessThanOrEqual(0);
		}
		expect(
			await page.evaluate(
				() => document.documentElement.scrollWidth - document.documentElement.clientWidth,
			),
			mode,
		).toBeLessThanOrEqual(0);
	}

	expect(errors).toEqual([]);
});
