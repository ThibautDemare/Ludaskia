/* ============================================================
   Smoke e2e — « Je continue les dessins » (#826, CM1, tranche B), gates des relectures
   compris (E2, E6, A1, A2, Q2 ; textes du pédagogue).

   Le tirage est aléatoire. Quand une mesure ou une bonne réponse en dépend, `figer` impose
   une suite au module de tirage servi par Vite : « deux rangées » (3 étapes + la cible,
   4 cartes) ou l'escalier (5 cartes), en carrés. La bonne proposition se déduit alors de la
   suite IMPOSÉE (cases attendues), jamais de ce que l'appli marque comme juste.
   ============================================================ */
import { test, expect, type Locator, type Page } from '@playwright/test';
import { gotoHash, horsDecembre, seedAideVueScript, watchErrors, glyphe } from './helpers';
import { codeDe, envoiBilanDe, envoiRunnerDe } from './partage-fixtures';
import {
	exerciceMotifsQcm,
	exerciceMotifsSaisie,
	tirerQcmMotifs,
} from '../src/data/maths/suites-motifs';

const LECON = 'math-suite-motifs';

type Famille = 'deuxRangees' | 'escalier';
/* Étape demandée et ses cases [colonne, rang], dérivées de la définition de la famille. */
const CIBLE: Record<Famille, { etape: number; cartes: number; cases: [number, number][] }> = {
	deuxRangees: {
		etape: 4,
		cartes: 4,
		cases: [0, 1].flatMap((r) => [0, 1, 2, 3].map((c): [number, number] => [c, r])),
	},
	escalier: {
		etape: 5,
		cartes: 5,
		cases: [0, 1, 2, 3, 4].flatMap((c) =>
			Array.from({ length: c + 1 }, (_, r): [number, number] => [c, r]),
		),
	},
};

const PROFIL = `localStorage.setItem('ludaskia_profiles', JSON.stringify({ list: [{ uuid: 'e2e', name: 'E2E', emoji: '\\uD83E\\uDD8A', updatedAt: 1, niveauReference: 'cm1' }], active: 'e2e' }));
	localStorage.removeItem('ludaskia_encadrant_lock');`;

const DUE = `localStorage.setItem('e2e/ludaskia_lessonRevision', JSON.stringify({ '${LECON}': { palier: 0, prochaineRevision: 1, reussites: 0, dernierTest: null } }));`;

test.beforeEach(async ({ page }) => {
	await horsDecembre(page);
	await page.addInitScript(PROFIL);
	await page.addInitScript(seedAideVueScript());
});

/* Impose la suite au tirage isolé (révision, bilan guidé) et à la PREMIÈRE de la série
   (fiche, runner QCM, impression). Les autres restent tirées : huit suites identiques
   seraient dédoublonnées en une seule ; une autre suite de la même famille passe en ronds. */
async function figer(page: Page, famille: Famille): Promise<void> {
	const suite = `{ famille: '${famille}', decalage: 0, forme: 'carre' }`;
	/* Vite reformate le source servi : le `return` isolé y tient sur plusieurs lignes. */
	const cibles: [RegExp, string][] = [
		[
			/return \{\s*famille,\s*decalage: piocher\(r, decalages\),\s*forme,?\s*\};/,
			`return ${suite};`,
		],
		[
			/return sample\(serie, serie\.length, r\);/,
			`return serie.map((s, i) => (i === 0 ? ${suite} : s.famille === '${famille}' ? { ...s, forme: 'rond' } : s));`,
		],
	];
	let manquantes: string[] | null = null;
	await page.route('**/src/data/maths/suites-motifs.ts*', async (route) => {
		const reponse = await route.fetch();
		let source = await reponse.text();
		manquantes = cibles.filter(([avant]) => !avant.test(source)).map(([avant]) => String(avant));
		for (const [avant, apres] of cibles) source = source.replace(avant, apres);
		await route.fulfill({ response: reponse, body: source });
	});
	page.on('load', () => expect(manquantes, 'tirage des motifs non figé').toEqual([]));
}

/* ---------- Entrées ---------- */

async function ouvrirMode(page: Page, mode: 'qcm' | 'saisie'): Promise<void> {
	await gotoHash(page, `mode-${LECON}`);
	await page.locator(`.mode-btn[data-mode="${mode}"]`).click();
	if (mode === 'qcm') await expect(page.locator('.sprint-stage .motifs')).toBeVisible();
	else await expect(page.locator('.conj-op .motifs')).toHaveCount(8);
}

async function ouvrirRevision(page: Page): Promise<void> {
	await page.addInitScript(DUE);
	await gotoHash(page, 'revision-espacee');
	await expect(page.locator('#revStage .motifs')).toBeVisible();
}

async function ouvrirBilanGuide(page: Page): Promise<void> {
	await gotoHash(page, 'bilan-cat-math-algebre');
	await page.locator('#bcSelectNone').click();
	await page.locator(`.bc-lesson-check[value="${LECON}"]`).check();
	await page.locator('#bcRun').click();
	await expect(page.locator('#bpStage .motifs')).toBeVisible();
}

/* ---------- Mesures et lectures ---------- */

/* Rang de la proposition qui dessine les cases attendues de la famille imposée. */
async function rangJuste(choix: Locator, famille: Famille): Promise<number> {
	await expect(choix).toHaveCount(3);
	const dessins = await choix.evaluateAll((els) =>
		els.map((el) =>
			[...el.querySelectorAll('rect.motif-forme')]
				.map(
					(r) =>
						`${Math.floor(+r.getAttribute('x')! / 20)},${4 - Math.floor(+r.getAttribute('y')! / 20)}`,
				)
				.sort()
				.join(' '),
		),
	);
	const attendu = CIBLE[famille].cases
		.map(([c, r]) => `${c},${r}`)
		.sort()
		.join(' ');
	const justes = dessins.flatMap((d, i) => (d === attendu ? [i] : []));
	expect(justes, 'une et une seule proposition dessine l’étape attendue').toHaveLength(1);
	return justes[0];
}

/* Mêmes boîtes 5 × 5 : des largeurs voisines = des formes à la même échelle. */
async function exigerMemeEchelle(zone: Locator, choix: Locator, contexte: string): Promise<void> {
	const largeurs = async (l: Locator) => {
		const out: number[] = [];
		for (const svg of await l.all()) out.push((await svg.boundingBox())!.width);
		return out;
	};
	const etapes = await largeurs(zone.locator('.motifs-etape:not(.motifs-etape--cible) svg'));
	const propositions = await largeurs(choix.locator('svg.motif-svg'));
	expect(etapes.length, contexte).toBeGreaterThanOrEqual(3);
	expect(propositions.length, contexte).toBe(3);
	const ecarts = etapes.flatMap((e) => propositions.map((p) => Math.abs(e - p) / Math.min(e, p)));
	expect
		.soft(
			Math.max(...ecarts),
			`${contexte} : étape ${etapes[0].toFixed(0)} px, proposition ${propositions[0].toFixed(0)} px`,
		)
		.toBeLessThan(0.15);
}

async function exigerSansDebordement(page: Page, contexte: string): Promise<void> {
	const exces = await page.evaluate(() => {
		const largeur = document.documentElement.clientWidth;
		const droites = [
			...document.querySelectorAll(
				'.motifs, .motifs *, .motif-choix, .motif-choix *, .sprint-choice, .rev-choice, .bp-choice',
			),
		]
			.filter((e) => e.getClientRects().length > 0 && !e.closest('.sr-only'))
			.map((e) => e.getBoundingClientRect().right - largeur);
		return Math.max(document.documentElement.scrollWidth - largeur, ...droites);
	});
	expect(exces, contexte).toBeLessThanOrEqual(0.5);
}

/* Nombre de colonnes réellement occupées par les cartes de la suite. */
const colonnes = (motifs: Locator) =>
	motifs
		.locator(':scope > li')
		.evaluateAll(
			(lis) => new Set(lis.map((li) => Math.round(li.getBoundingClientRect().left))).size,
		);

const solutionCachee = async (zone: Locator): Promise<void> => {
	await expect(zone.locator('.motifs-solution')).toBeHidden();
	await expect(zone.locator('.motifs-inconnue')).toBeVisible();
};
const solutionRevelee = async (zone: Locator): Promise<void> => {
	await expect(zone.locator('.motifs-solution')).toBeVisible();
	await expect(zone.locator('.motifs-inconnue')).toBeHidden();
};

/* Compte sous les trois propositions : « N formes », quel que soit le dessin (texte arrêté). */
async function exigerComptesEnFormes(choix: Locator): Promise<void> {
	const comptes = choix.locator('.motif-choix-compte');
	await expect(comptes).toHaveCount(3);
	for (const compte of await comptes.all()) {
		await expect(compte).toBeVisible();
		const formes = await compte.locator('xpath=..').locator('.motif-forme').count();
		await expect(compte).toHaveText(`${formes} formes`);
	}
}

/* ---------- E2 : échelle étapes / propositions ---------- */

const LARGEURS = [360, 600, 768, 1024];

for (const famille of ['deuxRangees', 'escalier'] as const) {
	test(`#826 E2 runner QCM, ${famille} : étapes et propositions à la même échelle`, async ({
		page,
	}) => {
		const errors = watchErrors(page);
		await figer(page, famille);
		await ouvrirMode(page, 'qcm');
		const stage = page.locator('.sprint-stage');
		await expect(stage.locator('.motifs > li')).toHaveCount(CIBLE[famille].cartes);
		for (const width of LARGEURS) {
			await page.setViewportSize({ width, height: 900 });
			await exigerMemeEchelle(stage, page.locator('#lqcmChoices'), `${width} px`);
			await exigerSansDebordement(page, `${width} px`);
		}
		expect(errors).toEqual([]);
	});

	test(`#826 E2 révision, ${famille} : étapes et propositions à la même échelle`, async ({
		page,
	}) => {
		const errors = watchErrors(page);
		await figer(page, famille);
		await ouvrirRevision(page);
		const stage = page.locator('#revStage');
		await expect(stage.locator('.motifs > li')).toHaveCount(CIBLE[famille].cartes);
		for (const width of LARGEURS) {
			await page.setViewportSize({ width, height: 900 });
			await exigerMemeEchelle(stage, stage.locator('.rev-choices'), `${width} px`);
			await exigerSansDebordement(page, `${width} px`);
		}
		expect(errors).toEqual([]);
	});

	/* ---------- Q2 : bilan guidé ---------- */

	for (const width of [360, 768]) {
		test(`#826 Q2 bilan guidé ${width} px, ${famille} : même échelle, sans débordement`, async ({
			page,
		}) => {
			const errors = watchErrors(page);
			await page.setViewportSize({ width, height: 900 });
			await figer(page, famille);
			await ouvrirBilanGuide(page);
			const stage = page.locator('#bpStage');
			await expect(stage.locator('.motifs > li')).toHaveCount(CIBLE[famille].cartes);
			await exigerMemeEchelle(stage, stage.locator('.bp-choix'), `bilan ${width} px`);
			await exigerSansDebordement(page, `bilan ${width} px`);
			expect(errors).toEqual([]);
		});
	}
}

/* ---------- E6 : tout tient à l'écran ---------- */

test('#826 E6 360 × 740, escalier en QCM : la dernière proposition est visible sans défiler', async ({
	page,
}) => {
	const errors = watchErrors(page);
	await page.setViewportSize({ width: 360, height: 740 });
	await figer(page, 'escalier');
	await ouvrirMode(page, 'qcm');
	await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
	await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
	const derniere = (await page.locator('#lqcmChoices .sprint-choice').last().boundingBox())!;
	expect(derniere.y + derniere.height).toBeLessThanOrEqual(740);
	expect(errors).toEqual([]);
});

/* ---------- Petits écrans ---------- */

for (const width of [360, 320]) {
	test(`#826 ${width} px : pas de débordement, escalier sur 3 colonnes (QCM, révision)`, async ({
		page,
	}) => {
		const errors = watchErrors(page);
		await page.setViewportSize({ width, height: 800 });
		// Posé d'emblée : un changement de hash ne recharge pas la page, donc ne rejoue aucun seed.
		await page.addInitScript(DUE);
		await figer(page, 'escalier');
		await ouvrirMode(page, 'qcm');
		expect(await colonnes(page.locator('.sprint-stage .motifs'))).toBe(3);
		await exigerSansDebordement(page, 'QCM avant réponse');
		await page.locator('#lqcmChoices .sprint-choice').first().click();
		await expect(page.locator('.motif-choix-compte').first()).toBeVisible();
		await exigerSansDebordement(page, 'QCM après réponse');

		await ouvrirMode(page, 'saisie');
		await exigerSansDebordement(page, 'fiche');

		await ouvrirRevision(page);
		expect(await colonnes(page.locator('#revStage .motifs'))).toBe(3);
		await exigerSansDebordement(page, 'révision');
		expect(errors).toEqual([]);
	});
}

/* ---------- Fiche en saisie ---------- */

test('#826 A2 : après le choix de la saisie, le focus n’est ni sur body ni dans un champ', async ({
	page,
}) => {
	const errors = watchErrors(page);
	await ouvrirMode(page, 'saisie');
	const actif = await page.evaluate(() => document.activeElement?.tagName.toLowerCase());
	expect(actif).not.toBe('body');
	expect(actif).not.toBe('input');
	expect(errors).toEqual([]);
});

test('#826 B6 : aucun champ focalisé à l’ouverture de la fiche', async ({ page }) => {
	const errors = watchErrors(page);
	await ouvrirMode(page, 'saisie');
	await expect(page.locator('input.ans')).toHaveCount(8);
	await expect(page.locator('input:focus')).toHaveCount(0);
	expect(errors).toEqual([]);
});

test('#826 B6, contre-exemple : une autre leçon en saisie focalise son premier champ', async ({
	page,
}) => {
	const errors = watchErrors(page);
	await gotoHash(page, 'lecon-math-nombre-manquant');
	await expect(page.locator('input.ans').first()).toBeFocused();
	expect(errors).toEqual([]);
});

test('#826 fiche : étape cachée avant « Vérifier », révélée juste ou faux, neutre si vide', async ({
	page,
}) => {
	const errors = watchErrors(page);
	await ouvrirMode(page, 'saisie');
	const items = page.locator('.conj-op');
	for (let i = 0; i < 8; i++) await solutionCachee(items.nth(i));
	const juste = (await items.nth(0).locator('input.ans').getAttribute('data-answer'))!;
	await items.nth(0).locator('input.ans').fill(juste);
	await items.nth(1).locator('input.ans').fill('999');
	// Saisir ne suffit pas à révéler.
	await solutionCachee(items.nth(0));
	await page.locator('#btnVerify').click();
	await expect(items.nth(0).locator('.mark.correct')).toHaveCount(1);
	await expect(items.nth(1).locator('.mark.wrong')).toHaveCount(1);
	await solutionRevelee(items.nth(0));
	await solutionRevelee(items.nth(1));
	await solutionCachee(items.nth(2));
	expect(errors).toEqual([]);
});

test('#826 texte arrêté : la question de saisie finit par « formes », sans « Réponse : »', async ({
	page,
}) => {
	const errors = watchErrors(page);
	await figer(page, 'deuxRangees');
	await ouvrirMode(page, 'saisie');
	const enonce = await page
		.locator('.conj-op')
		.first()
		.evaluate((op) => {
			const copie = op.cloneNode(true) as Element;
			copie.querySelectorAll('.motifs, input, .mark, .sr-only').forEach((e) => e.remove());
			return (copie.textContent ?? '').replace(/\s+/g, ' ').trim();
		});
	expect(enonce).toContain("Combien de formes à l'étape 4 ?");
	expect(enonce).not.toContain('Réponse');
	expect(enonce).toMatch(/\? formes$/);
	expect(errors).toEqual([]);
});

/* ---------- QCM de leçon ---------- */

test('#826 QCM : pastilles ✓ et ✗, comptes et solution après une réponse fausse', async ({
	page,
}) => {
	const errors = watchErrors(page);
	await figer(page, 'deuxRangees');
	await ouvrirMode(page, 'qcm');
	const stage = page.locator('.sprint-stage');
	const choix = page.locator('#lqcmChoices .sprint-choice');
	await solutionCachee(stage);
	await expect(choix.locator('.motif-choix-compte').first()).toBeHidden();
	await expect(choix.locator('.motif-choix-pastille').first()).toBeHidden();

	const juste = await rangJuste(choix, 'deuxRangees');
	const faux = (juste + 1) % 3;
	await choix.nth(faux).click();

	const pastille = (i: number) => choix.nth(i).locator('.motif-choix-pastille');
	const signe = (i: number) =>
		pastille(i)
			.evaluate((el) => getComputedStyle(el, '::before').content)
			.then(glyphe);
	await expect(pastille(juste)).toBeVisible();
	await expect(pastille(faux)).toBeVisible();
	expect(await signe(juste)).toBe('✓');
	expect(await signe(faux)).toBe('✗');
	for (let i = 0; i < 3; i++)
		await expect(choix.nth(i).locator('.motif-choix-compte')).toBeVisible();
	await exigerComptesAlignes(choix);
	await solutionRevelee(stage);
	expect(errors).toEqual([]);
});

/** Les trois comptes sur une même ligne : le cadre du choix juste ou faux, plus épais,
 *  ne décale pas son contenu (constat du 30/12 après correctifs : environ 4 px plus bas
 *  sur le choix juste à 768 px). */
async function exigerComptesAlignes(choix: Locator): Promise<void> {
	const hauts = await Promise.all(
		[0, 1, 2].map(
			async (i) => (await choix.nth(i).locator('.motif-choix-compte').boundingBox())!.y,
		),
	);
	expect(Math.max(...hauts) - Math.min(...hauts)).toBeLessThanOrEqual(1);
}

test('#826 768 px, réponse juste : les trois comptes restent alignés', async ({ page }) => {
	const errors = watchErrors(page);
	await page.setViewportSize({ width: 768, height: 1024 });
	await figer(page, 'deuxRangees');
	await ouvrirMode(page, 'qcm');
	const choix = page.locator('#lqcmChoices .sprint-choice');
	await choix.nth(await rangJuste(choix, 'deuxRangees')).click();
	await expect(choix.first().locator('.motif-choix-compte')).toBeVisible();
	await exigerComptesAlignes(choix);
	expect(errors).toEqual([]);
});

test('#826 texte arrêté : « N formes » sous chaque proposition, après la réponse', async ({
	page,
}) => {
	const errors = watchErrors(page);
	await ouvrirMode(page, 'qcm');
	const choix = page.locator('#lqcmChoices .sprint-choice');
	await choix.first().click();
	await exigerComptesEnFormes(choix);
	expect(errors).toEqual([]);
});

/* ---------- Révision ---------- */

test('#826 révision, réponse juste : solution cachée avant, verdict juste', async ({ page }) => {
	const errors = watchErrors(page);
	await figer(page, 'deuxRangees');
	await ouvrirRevision(page);
	const stage = page.locator('#revStage');
	await solutionCachee(stage);
	const choix = stage.locator('.rev-choice');
	await choix.nth(await rangJuste(choix, 'deuxRangees')).click();
	await expect(stage.locator('.rev-feedback.ok')).toBeVisible();
	expect(errors).toEqual([]);
});

test('#826 A1 révision, erreur : la réponse rappelée est nommée, sans dessin géant', async ({
	page,
}) => {
	const errors = watchErrors(page);
	await figer(page, 'deuxRangees');
	await ouvrirRevision(page);
	const stage = page.locator('#revStage');
	const choix = stage.locator('.rev-choice');
	const faux = ((await rangJuste(choix, 'deuxRangees')) + 1) % 3;
	await choix.nth(faux).click();
	await expect(stage.locator('.rev-feedback.ko')).toBeVisible();
	await solutionRevelee(stage);

	const rappel = stage.locator('.rev-donnee');
	const lu = await rappel.locator('strong').evaluate((el) => {
		const copie = el.cloneNode(true) as Element;
		copie.querySelectorAll('[aria-hidden="true"]').forEach((e) => e.remove());
		return (copie.textContent ?? '').trim();
	});
	// Exigence : un lecteur d'écran sait QUEL dessin a été choisi.
	expect(lu).toMatch(new RegExp(`dessin ${'ABC'[faux]}`, 'i'));
	for (const svg of await rappel.locator('svg').all())
		expect((await svg.boundingBox())?.width ?? 0).toBeLessThanOrEqual(100);
	expect(errors).toEqual([]);
});

test('#826 révision « Je ne sais pas » : l’étape se dessine', async ({ page }) => {
	const errors = watchErrors(page);
	await ouvrirRevision(page);
	const stage = page.locator('#revStage');
	await solutionCachee(stage);
	await page.locator('#revGiveUp').click();
	await solutionRevelee(stage);
	for (const compte of await stage.locator('.rev-choice .motif-choix-compte').all())
		await expect(compte).toBeVisible();
	expect(errors).toEqual([]);
});

/* ---------- Journal encadrant ---------- */

test('#826 journal encadrant : une erreur par mode, avec énoncé et deux réponses', async ({
	page,
}) => {
	const errors = watchErrors(page);
	await figer(page, 'deuxRangees');
	await ouvrirMode(page, 'saisie');
	await page.locator('input.ans').first().fill('999');
	await page.locator('#btnVerify').click();
	await expect(page.locator('.mark.wrong')).toHaveCount(1);

	await ouvrirMode(page, 'qcm');
	const choix = page.locator('#lqcmChoices .sprint-choice');
	await choix.nth(((await rangJuste(choix, 'deuxRangees')) + 1) % 3).click();
	await expect(page.locator('#lqcmChoices .sprint-choice.wrong')).toHaveCount(1);

	await gotoHash(page, 'encadrant');
	const carte = page.locator('.enc-err-lecon');
	await expect(carte).toHaveCount(1);
	await carte.locator('.enc-err-sum').click();
	await expect(carte.locator('.enc-err-q')).toHaveCount(2);
	for (const champ of ['.enc-err-q', '.enc-err-donnee', '.enc-err-bonne']) {
		await expect(carte.locator(champ)).toHaveCount(2);
		for (const el of await carte.locator(champ).all())
			// Après le libellé « Réponse … : », il reste une valeur.
			expect((await el.innerText()).replace(/^Réponse[^:]*:/, '').trim()).not.toBe('');
	}
	expect(errors).toEqual([]);
});

/* ---------- Rien de révélé avant la correction ---------- */

test('#826 bilan guidé : rien de révélé, ni au choix ni à la question suivante', async ({
	page,
}) => {
	const errors = watchErrors(page);
	await ouvrirBilanGuide(page);
	const stage = page.locator('#bpStage');
	const numero = await page.locator('.bp-question-num').innerText();
	await solutionCachee(stage);
	await stage.locator('.bp-choice').first().click();
	await solutionCachee(stage);
	await expect(stage.locator('.motif-choix-compte').first()).toBeHidden();
	await page.locator('#bpValider').click();
	await expect(page.locator('.bp-question-num')).not.toHaveText(numero);
	await solutionCachee(stage);
	expect(errors).toEqual([]);
});

const SUITE_PARTAGEE = { famille: 'deuxRangees', decalage: 0, forme: 'carre' } as const;

test('#826 séance partagée, fiche en saisie : rien de révélé avant « J’ai fini »', async ({
	page,
}) => {
	const errors = watchErrors(page);
	const exercice = exerciceMotifsSaisie(SUITE_PARTAGEE);
	const code = await codeDe({
		...envoiBilanDe([{ lecon: LECON, exercices: [exercice, exercice] }]),
		niveau: 'cm1',
	});
	await gotoHash(page, `envoi/${code}`);
	await page.locator('#partageCommencer').click();
	const items = page.locator('.partage-item');
	await expect(items).toHaveCount(2);
	await items.nth(0).locator('input.ans').fill('8');
	await items.nth(1).locator('input.ans').fill('999');
	await items.nth(1).locator('input.ans').blur();
	for (let i = 0; i < 2; i++) await solutionCachee(items.nth(i));
	expect(errors).toEqual([]);
});

test('#826 séance partagée, QCM : ni solution ni compte avant la fin', async ({ page }) => {
	const errors = watchErrors(page);
	const exercice = exerciceMotifsQcm(tirerQcmMotifs(SUITE_PARTAGEE, () => 0));
	const code = await codeDe(envoiRunnerDe(LECON, 'qcm', [exercice, exercice], 'cm1'));
	await gotoHash(page, `envoi/${code}`);
	await page.locator('#partageCommencer').click();
	const choix = page.locator('#lqcmChoices .sprint-choice');
	const zone = page.locator('.sprint-stage');
	await choix.first().click();
	await expect(choix.first()).toHaveAttribute('aria-pressed', 'true');
	await solutionCachee(zone);
	await expect(page.locator('.motif-choix-compte').first()).toBeHidden();
	await page.locator('#lqcmValider').click();
	await expect(choix.first()).toHaveAttribute('aria-pressed', 'false');
	await solutionCachee(zone);
	expect(errors).toEqual([]);
});

/* ---------- Impression ---------- */

async function imprimer(page: Page): Promise<Locator> {
	await page.addInitScript(() => {
		window.print = () => window.dispatchEvent(new Event('beforeprint'));
	});
	await gotoHash(page, 'bilan-cat-math-algebre');
	await page.locator('#bcSelectNone').click();
	await page.locator(`.bc-lesson-check[value="${LECON}"]`).check();
	await page.locator('.bc-nbq-item:has(input[value="all"])').click();
	await page.locator('#bcCorrige').check();
	await page.locator('#bcPrint').click();
	const sheets = page.locator('#sheets');
	await expect(sheets.locator('.cover-corrige')).toBeAttached();
	return sheets;
}

test('#826 impression : huit items cachés, huit corrigés avec l’étape dessinée', async ({
	page,
}) => {
	const errors = watchErrors(page);
	const sheets = await imprimer(page);
	await page.emulateMedia({ media: 'print' });
	const ops = sheets.locator('.conj-op');
	await expect(ops).toHaveCount(16);
	for (let i = 0; i < 8; i++) await solutionCachee(ops.nth(i));
	for (let i = 8; i < 16; i++) {
		await solutionRevelee(ops.nth(i));
		const reponse = (await ops.nth(i).locator('.ans-corrige').innerText()).trim();
		await expect(ops.nth(i).locator('.motifs-solution .motif-forme')).toHaveCount(Number(reponse));
	}
	expect(errors).toEqual([]);
});

test('#826 impression : l’escalier tient dans la largeur d’une page A4', async ({ page }) => {
	const errors = watchErrors(page);
	await page.setViewportSize({ width: 688, height: 1017 }); // A4 moins 14 mm de marge
	await figer(page, 'escalier');
	const sheets = await imprimer(page);
	await page.emulateMedia({ media: 'print' });
	const suites = sheets.locator('.motifs');
	await expect(suites).toHaveCount(16);
	await expect(suites.first().locator(':scope > li')).toHaveCount(5);
	const exces = await suites.evaluateAll((els) =>
		els.flatMap((el) =>
			[...el.querySelectorAll(':scope > li')].map((li) => {
				const droite = li.getBoundingClientRect().right;
				const page = el.closest('.page')!.getBoundingClientRect().right;
				return Math.max(droite - page, droite - document.documentElement.clientWidth);
			}),
		),
	);
	expect(Math.max(...exces)).toBeLessThanOrEqual(0.5);
	expect(errors).toEqual([]);
});
