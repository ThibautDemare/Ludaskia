/* ============================================================
   Opérations posées jouées UNE PAR ÉCRAN (#808) : addition, soustraction, multiplication CE2,
   multiplication « grands nombres » CM1. Pendant du modèle de la division posée (#801).

   Écrite AVANT le runner, contre l'issue #808 (critères numérotés, repris dans les titres) et
   le contrat DOM convenu avec l'intégrateur. Aucun import de `src/` (sauf `partage-fixtures`,
   dérogation assumée, cf. ce fichier).

   Le tirage est aléatoire : la spec LIT la bonne réponse dans `data-answer` de chaque case
   notée, jamais recalculée. Une case fausse reçoit `(n + 1) % 10`.

   Contrat supposé au-delà de l'issue (à confirmer à l'implémentation) :
   - signature d'une opération = `#poseeGrille` (texte des nombres posés) + ses `data-answer` ;
   - le panneau d'étayage est `#etayageOverlay` (existant), le score du résultat `.sprint-done-big`,
     l'étoile `.rb-medal` (existants, runners communs).
   ============================================================ */
import { test, expect, type Page } from '@playwright/test';
import { watchErrors, gotoHash, horsDecembre, seedAideVue } from './helpers';
import { codeDe, decoderResultat, envoiRunnerDe } from './partage-fixtures';

const CE2 = 'calc-addition-posee';
const NB = 4; // opérations par série (critère 2)

const SEED_CM1 = `(() => {
	localStorage.setItem('ludaskia_profiles', JSON.stringify({ list: [{ uuid: 'e2e', name: 'E2E', emoji: '\\uD83E\\uDD8A', updatedAt: 1, niveauReference: 'cm1' }], active: 'e2e' }));
	localStorage.setItem('e2e/ludaskia_tour_seen', 'true');
	localStorage.setItem('e2e/ludaskia_parents_seen', 'true');
})();`;

const NOTEES = '#poseeGrille input.posee-input[data-answer]';
const RETENUES = '#poseeGrille input.posee-carry';
const VERDICT = '#poseeGrille + .posee-verdict[role="status"]';
const SUITE = '#poseeActions button.sprint-btn';

async function preparer(page: Page): Promise<void> {
	await horsDecembre(page);
	await page.addInitScript(`localStorage.removeItem('ludaskia_encadrant_lock');`);
	await seedAideVue(page);
}

async function ouvrir(page: Page, lecon: string = CE2, cm1 = false): Promise<void> {
	await preparer(page);
	if (cm1) await page.addInitScript(SEED_CM1);
	await gotoHash(page, `lecon-${lecon}`);
	await expect(page.locator('#sheets .posee-runner')).toBeVisible();
}

/** Bonnes réponses des cases notées de l'opération affichée, dans l'ordre de la grille. */
async function reponses(page: Page): Promise<string[]> {
	return page.locator(NOTEES).evaluateAll((els) => els.map((e) => e.getAttribute('data-answer')!));
}

/** Ce qui identifie l'opération affichée : ses nombres posés et sa solution. */
async function signature(page: Page): Promise<string> {
	const grille = (await page.locator('#poseeGrille').innerText()).replace(/\s+/g, ' ').trim();
	return `${grille} => ${(await reponses(page)).join(',')}`;
}

interface Saisie {
	/** Indices (dans l'ordre de la grille) des cases à remplir faux. */
	fausses?: number[];
	/** Indices des cases laissées vides. */
	vides?: number[];
}

async function remplir(page: Page, { fausses = [], vides = [] }: Saisie = {}): Promise<void> {
	const bonnes = await reponses(page);
	const champs = page.locator(NOTEES);
	for (let i = 0; i < bonnes.length; i++) {
		if (vides.includes(i)) continue;
		const valeur = fausses.includes(i) ? String((Number(bonnes[i]) + 1) % 10) : bonnes[i];
		await champs.nth(i).fill(valeur);
	}
}

const progression = (page: Page) => page.locator('.lqcm-progress-lab');

/** Joue l'opération affichée (juste, ou selon `saisie`), la vérifie, et rend le bouton de suite. */
async function jouer(page: Page, saisie: Saisie = {}): Promise<void> {
	await remplir(page, saisie);
	await page.locator('#btnVerify').click();
	await expect(page.locator(VERDICT)).toBeVisible();
}

/** Joue `n` opérations justes jusqu'au bout, « Continuer » compris. */
async function jouerJustes(page: Page, n: number): Promise<void> {
	for (let i = 0; i < n; i++) {
		await jouer(page);
		await page.locator(SUITE).click();
	}
}

const xp = (page: Page) =>
	page.evaluate(() => Number(localStorage.getItem('e2e/ludaskia_xp') ?? 0));

/* ---------- critères 1, 2, 14 ---------- */

test('#808 critères 1, 2, 14 : une seule grille, « 1 / 4 », quatre opérations différentes, focus dans la grille', async ({
	page,
}) => {
	const errors = watchErrors(page);
	await ouvrir(page);
	const vues: string[] = [];
	for (let n = 1; n <= NB; n++) {
		await expect(page.locator('#sheets .posee')).toHaveCount(1);
		await expect(progression(page)).toContainText(`${n} / ${NB}`);
		await expect(page.locator('.posee-consigne')).toBeVisible();
		// Critère 14 : à l'arrivée d'une opération, le curseur est déjà dans la grille.
		await expect(page.locator('#poseeGrille input:focus')).toHaveCount(1);
		vues.push(await signature(page));
		await jouer(page);
		await page.locator(SUITE).click();
	}
	expect(new Set(vues).size, `opérations vues : ${vues.join(' | ')}`).toBe(NB);
	await expect(page.locator('.sprint-done')).toBeVisible();
	expect(errors).toEqual([]);
});

/* ---------- critères 3, 4, 5 ---------- */

test("#808 critères 3, 4 : rien n'est corrigé pendant la saisie, et une retenue fausse ne coûte rien", async ({
	page,
}) => {
	const errors = watchErrors(page);
	await ouvrir(page);
	// Critère 4 : une saisie partielle (même fausse) ne déclenche aucune marque.
	await page
		.locator(NOTEES)
		.first()
		.fill(String((Number((await reponses(page))[0]) + 1) % 10));
	await expect(page.locator('#poseeGrille .correct, #poseeGrille .wrong, .manquante')).toHaveCount(
		0,
	);
	await expect(page.locator('.posee-verdict')).toHaveCount(0);
	await expect(page.locator('#poseeActions button')).toHaveCount(0);

	// Critère 3 : cases notées justes + retenues toutes fausses = opération réussie.
	await page
		.locator(NOTEES)
		.first()
		.fill((await reponses(page))[0]);
	await remplir(page);
	const retenues = page.locator(RETENUES);
	const n = await retenues.count();
	expect(n, 'la grille doit offrir des retenues (addition)').toBeGreaterThan(0);
	for (let i = 0; i < n; i++) await retenues.nth(i).fill('9');
	await page.locator('#btnVerify').click();
	await expect(page.locator(`${VERDICT}.posee-reussite`)).toBeVisible();
	await expect(page.locator('#poseeGrille .wrong')).toHaveCount(0);
	expect(errors).toEqual([]);
});

test("#808 critère 5 : une opération vide (même avec des retenues) n'est pas corrigée et redit quoi faire", async ({
	page,
}) => {
	const errors = watchErrors(page);
	await ouvrir(page);
	await expect(page.locator('#poseeAide')).toBeHidden();
	await page.locator('#btnVerify').click();
	await expect(page.locator('#poseeAide')).toBeVisible();
	await expect(page.locator('#poseeAide')).not.toBeEmpty();

	// Des retenues seules ne sont pas une tentative : elles ne sont jamais notées.
	const retenues = page.locator(RETENUES);
	const n = await retenues.count();
	for (let i = 0; i < n; i++) await retenues.nth(i).fill('1');
	await page.locator('#btnVerify').click();

	await expect(page.locator('#poseeGrille .correct, #poseeGrille .wrong, .manquante')).toHaveCount(
		0,
	);
	await expect(page.locator('.posee-verdict')).toHaveCount(0);
	await expect(page.locator('#poseeActions button')).toHaveCount(0);
	await expect(progression(page)).toContainText(`1 / ${NB}`);
	await expect(page.locator(NOTEES).first()).toBeEditable();
	expect(errors).toEqual([]);
});

/* ---------- critère 6 ---------- */

test('#808 critère 6 : « Vérifier » corrige cette opération, la fige, montre la bonne valeur, et attend « Continuer »', async ({
	page,
}) => {
	const errors = watchErrors(page);
	await ouvrir(page);
	const bonnes = await reponses(page);
	expect(bonnes.length).toBeGreaterThan(1);
	const idxFaux = bonnes.length - 1;
	await remplir(page, { fausses: [idxFaux] });
	await page.locator('#btnVerify').click();

	// Le verdict suit la grille ; aucun enchaînement automatique.
	await expect(page.locator(VERDICT)).toBeVisible();
	await expect(progression(page)).toContainText(`1 / ${NB}`);

	// Chaque case notée est marquée, une seule fausse, toutes figées.
	const champs = page.locator(NOTEES);
	await expect(champs.nth(idxFaux)).toHaveClass(/wrong/);
	await expect(page.locator('#poseeGrille .wrong')).toHaveCount(1);
	await expect(page.locator('#poseeGrille .correct')).toHaveCount(bonnes.length - 1);
	const figees = await champs.evaluateAll((els) =>
		els.map((e) => (e as HTMLInputElement).readOnly || (e as HTMLInputElement).disabled),
	);
	expect(figees.every(Boolean)).toBe(true);

	// La bonne valeur est montrée : un chiffre par case notée, dans l'ordre ; l'écart est repéré.
	// Un élément `.posee-corrige` par case notée : on lit la liste.
	await expect(page.locator('.posee-corrigee')).toBeVisible();
	const corriges = await page.locator('.posee-corrigee .posee-corrige').allInnerTexts();
	expect(corriges.join('').replace(/\D/g, '')).toBe(bonnes.join(''));
	await expect(page.locator('.posee-corrigee .posee-diff')).toHaveCount(1);
	await expect(page.locator('.posee-corrigee .posee-diff')).toHaveText(bonnes[idxFaux]);

	// « Continuer » : présent, focalisé ; l'opération suivante n'arrive qu'à son appui.
	const suite = page.locator(SUITE);
	await expect(suite).toBeFocused();
	await suite.click();
	await expect(progression(page)).toContainText(`2 / ${NB}`);
	await expect(page.locator('#sheets .posee')).toHaveCount(1);
	await expect(page.locator('.posee-verdict')).toHaveCount(0);
	for (const v of await page
		.locator(NOTEES)
		.evaluateAll((els) => els.map((e) => (e as HTMLInputElement).value)))
		expect(v).toBe('');
	expect(errors).toEqual([]);
});

/* ---------- critères 7 et 17 ---------- */

test('#808 critère 7 : quatre opérations justes = 4 / 4, étoile, XP 4', async ({ page }) => {
	const errors = watchErrors(page);
	await ouvrir(page);
	const xp0 = await xp(page);
	for (let n = 1; n <= NB; n++) {
		await jouer(page);
		await expect(page.locator(`${VERDICT}.posee-reussite`)).toBeVisible();
		const suite = page.locator(SUITE);
		// Intitulé propre à la dernière opération : c'est lui l'objet (libellé du contrat).
		await expect(suite).toContainText(n === NB ? 'résultat' : 'Continuer');
		await suite.click();
	}
	await expect(page.locator('.sprint-done-big')).toHaveText(/4\s*\/\s*4/);
	await expect(page.locator('.rb-medal')).toBeVisible();
	expect((await xp(page)) - xp0).toBe(4);
	expect(errors).toEqual([]);
});

test('#808 critères 7, 17 : une opération fausse = 3 / 4 sans étoile ; un second « Vérifier » ne double ni le score ni le journal', async ({
	page,
}) => {
	const errors = watchErrors(page);
	await ouvrir(page);
	const xp0 = await xp(page);
	await remplir(page, { fausses: [0] });
	// Entrée sur la dernière case vaut « Vérifier ».
	await page.locator(NOTEES).last().press('Enter');
	await expect(page.locator(VERDICT)).toBeVisible();

	// Seconds « Vérifier » : bouton, puis Entrée sur une case figée.
	await page.locator('#btnVerify').dispatchEvent('click');
	await page
		.locator(NOTEES)
		.last()
		.evaluate((el) => {
			for (const type of ['keydown', 'keypress', 'keyup'])
				el.dispatchEvent(new KeyboardEvent(type, { key: 'Enter', code: 'Enter', bubbles: true }));
		});
	await expect(page.locator('.posee-verdict')).toHaveCount(1);
	await expect(progression(page)).toContainText(`1 / ${NB}`);
	await expect(page.locator(SUITE)).toHaveCount(1);

	// L'enfant n'est jamais obligé de refaire : « Continuer » est là malgré l'erreur.
	await page.locator(SUITE).click();
	await jouerJustes(page, NB - 1);
	await expect(page.locator('.sprint-done-big')).toHaveText(/3\s*\/\s*4/);
	await expect(page.locator('.rb-medal')).toHaveCount(0);
	expect((await xp(page)) - xp0).toBe(3);

	await gotoHash(page, 'encadrant');
	await expect(page.locator('.enc-err-lecon')).toHaveCount(1);
	await page.locator('.enc-err-lecon .enc-err-sum').click();
	await expect(page.locator('.enc-err-lecon .enc-err-q')).toHaveCount(1);
	expect(errors).toEqual([]);
});

/* ---------- critère 8 ---------- */

const VERDICTS = ['.posee-reussite', '.posee-presque', '.posee-a-revoir'];
const cas8: Array<{ nom: string; saisie: (n: number) => Saisie; attendu: string }> = [
	{ nom: 'une case fausse', saisie: () => ({ fausses: [0] }), attendu: '.posee-presque' },
	{ nom: 'une case vide', saisie: (n) => ({ vides: [n - 1] }), attendu: '.posee-presque' },
	{ nom: 'deux cases fausses', saisie: () => ({ fausses: [0, 1] }), attendu: '.posee-a-revoir' },
];
for (const c of cas8) {
	test(`#808 critère 8 : ${c.nom} -> ${c.attendu.slice(7)}, et seulement celui-là`, async ({
		page,
	}) => {
		const errors = watchErrors(page);
		await ouvrir(page);
		const n = (await reponses(page)).length;
		expect(n).toBeGreaterThan(2);
		await jouer(page, c.saisie(n));
		await expect(page.locator('.posee-verdict')).toHaveCount(1);
		for (const v of VERDICTS)
			await expect(page.locator(`${VERDICT}${v}`)).toHaveCount(v === c.attendu ? 1 : 0);
		// Aucun point : à la fin, la série est à 3 / 4 au mieux.
		await page.locator(SUITE).click();
		await jouerJustes(page, NB - 1);
		await expect(page.locator('.sprint-done-big')).toHaveText(/3\s*\/\s*4/);
		expect(errors).toEqual([]);
	});
}

/* ---------- critère 9 ---------- */

test("#808 critère 9 : « Je ne sais pas, montre-moi » révèle l'opération, 0 point, « sans tentative » au journal", async ({
	page,
}) => {
	const errors = watchErrors(page);
	await ouvrir(page);
	const bonnes = await reponses(page);
	await page.locator('#leconPasser').click();

	await expect(page.locator('#poseeFeedback .lecon-reveal')).toBeVisible();
	await expect(page.locator('#poseeFeedback .posee-corrigee')).toBeVisible();
	const revele = await page.locator('#poseeFeedback .posee-corrige').allInnerTexts();
	expect(revele.join('').replace(/\D/g, '')).toBe(bonnes.join(''));
	await expect(page.locator('.posee-verdict')).toHaveCount(0);
	await expect(page.locator('#leconPasser')).toBeHidden();
	await expect(page.locator(SUITE)).toBeFocused();

	await page.locator(SUITE).click();
	await jouerJustes(page, NB - 1);
	await expect(page.locator('.sprint-done-big')).toHaveText(/3\s*\/\s*4/);

	await gotoHash(page, 'encadrant');
	const carte = page.locator('.enc-err-lecon');
	await expect(carte).toHaveCount(1);
	await carte.locator('.enc-err-sum').click();
	await expect(carte.locator('.enc-err-item--passe')).toHaveCount(1);
	expect(errors).toEqual([]);
});

/* ---------- critère 10 ---------- */

test("#808 critère 10 : après une erreur, le lien d'explication déroule L'OPÉRATION ratée, pas l'exemple fixe", async ({
	page,
}) => {
	const errors = watchErrors(page);
	await ouvrir(page);
	// Les nombres posés, tels qu'affichés (les cases saisies sont des `input`, absentes du texte).
	const nombres = (await page.locator('#poseeGrille').innerText()).replace(/\D/g, '');
	expect(nombres.length).toBeGreaterThan(0);
	await jouer(page, { fausses: [0] });

	const lien = page.locator('#poseeEtayage');
	await expect(lien).toBeVisible();
	await lien.click();
	const panneau = page.locator('#etayageOverlay');
	await expect(panneau).toBeVisible();
	expect((await panneau.innerText()).replace(/\D/g, '')).toContain(nombres);
	expect(errors).toEqual([]);
});

/* ---------- critère 11 ---------- */

test('#808 critère 11 : une opération CE2 fausse = UNE entrée au journal, énoncé lisible comme une opération', async ({
	page,
}) => {
	const errors = watchErrors(page);
	await ouvrir(page);
	await jouer(page, { fausses: [0, 1] });
	await page.locator(SUITE).click();
	await jouerJustes(page, NB - 1);

	await gotoHash(page, 'encadrant');
	const carte = page.locator('.enc-err-lecon');
	await expect(carte).toHaveCount(1);
	await carte.locator('.enc-err-sum').click();
	// Une entrée par opération fausse (pas une par case).
	await expect(carte.locator('.enc-err-q')).toHaveCount(1);
	const sep = '[\\s\\u00a0\\u202f]*';
	await expect(carte.locator('.enc-err-q').first()).toHaveText(
		new RegExp(`\\d[\\d\\s\\u00a0\\u202f]*${sep}\\+${sep}\\d`),
	);
	await expect(carte.locator('.enc-err-donnee').first()).toHaveText(/Réponse donnée\s*:\s*\S/);
	await expect(carte.locator('.enc-err-bonne').first()).toHaveText(/Réponse attendue\s*:\s*\S/);
	expect(errors).toEqual([]);
});

/* ---------- critère 12 ---------- */

test("#808 critère 12 : après rechargement, mêmes opérations, à l'opération en cours (vide), score conservé", async ({
	page,
}) => {
	const errors = watchErrors(page);
	await ouvrir(page);
	const op1 = await signature(page);
	await jouer(page);
	await page.locator(SUITE).click();
	await expect(progression(page)).toContainText(`2 / ${NB}`);
	const op2 = await signature(page);
	expect(op2).not.toBe(op1);
	// Une saisie entamée sur l'opération en cours ne doit PAS survivre à la reprise.
	await page.locator(NOTEES).first().fill('7');

	await page.locator('#toolbarBurger').click();
	await page.locator('#btnHome').click();
	await expect(page.locator('#home')).toBeVisible();
	// Rechargement COMPLET (on est déjà sur `#accueil` : `reload` recharge pour de vrai).
	await page.reload({ waitUntil: 'networkidle' });
	const carte = page.locator(`.reprise-card[data-key="lecon-${CE2}"]`);
	await expect(carte).toBeVisible();
	await carte.locator('.reprise-continue').click();

	await expect(page.locator('#sheets .posee-runner')).toBeVisible();
	await expect(progression(page)).toContainText(`2 / ${NB}`);
	expect(await signature(page)).toBe(op2);
	for (const v of await page
		.locator(NOTEES)
		.evaluateAll((els) => els.map((e) => (e as HTMLInputElement).value)))
		expect(v).toBe('');
	// Score déjà acquis : une opération juste avant la reprise + trois après = 4 / 4.
	await jouerJustes(page, NB - 1);
	await expect(page.locator('.sprint-done-big')).toHaveText(/4\s*\/\s*4/);
	expect(errors).toEqual([]);
});

/* ---------- critère 13 ---------- */

test('#808 critère 13 : séance envoyée par le parent = une opération par écran, sans verdict, compte rendu complet', async ({
	page,
}) => {
	const errors = watchErrors(page);
	await preparer(page);
	const code = await codeDe(
		envoiRunnerDe(CE2, undefined, [
			{ type: 'posed', op: '+', a: 345, b: 278 },
			{ type: 'posed', op: '+', a: 1204, b: 567 },
		]),
	);
	await gotoHash(page, `envoi/${code}`);
	await page.locator('#partageCommencer').click();

	await expect(page.locator('#sheets .posee-runner')).toBeVisible();
	await expect(page.locator('#sheets .posee')).toHaveCount(1);
	await expect(page.locator('#poseeGrille')).toContainText('345');
	await remplir(page);
	await page.locator('#poseeValider').click();

	// Opération suivante, grille neuve ; jamais de verdict avant la fin.
	await expect(page.locator('#partageAnnonce')).toContainText('Question 2');
	await expect(page.locator('#sheets .posee')).toHaveCount(1);
	await expect(page.locator('#poseeGrille')).toContainText('1204');
	await expect(page.locator('#poseeGrille .correct, #poseeGrille .wrong')).toHaveCount(0);
	await expect(page.locator('.posee-verdict')).toHaveCount(0);
	await remplir(page);
	await page.locator('#poseeValider').click();
	await expect(page.locator('#partageFin')).toBeVisible();

	// Le compte rendu porte chaque opération envoyée, avec son résultat.
	const lien = await page.locator('#partageLien').inputValue();
	const r = await decoderResultat(lien.slice(lien.indexOf('#resultat/') + '#resultat/'.length));
	if (!r.ok) throw new Error(`résultat non décodable : ${r.raison}`);
	const enonces = r.valeur.reponses.map((x) => x.enonce.replace(/\D/g, ''));
	expect(r.valeur.reponses).toHaveLength(2);
	expect(enonces[0]).toContain('345278');
	expect(enonces[1]).toContain('1204567');
	for (const x of r.valeur.reponses) expect(x.statut).toBe('juste');
	expect(errors).toEqual([]);
});

/* ---------- CM1 ---------- */

test('#808 CM1 : la multiplication « grands nombres » se joue une opération par écran, juste = réussite', async ({
	page,
}) => {
	const errors = watchErrors(page);
	await ouvrir(page, 'calc-multiplication-posee-cm1', true);
	await expect(page.locator('#sheets .posee')).toHaveCount(1);
	await expect(progression(page)).toContainText(`1 / ${NB}`);
	expect((await reponses(page)).length).toBeGreaterThan(0);
	await jouer(page);
	await expect(page.locator(`${VERDICT}.posee-reussite`)).toBeVisible();
	await expect(page.locator(SUITE)).toBeFocused();
	expect(errors).toEqual([]);
});
