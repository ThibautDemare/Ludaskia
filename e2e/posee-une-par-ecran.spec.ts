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
import { codeDe, decoderResultat, envoiBilanDe, envoiRunnerDe } from './partage-fixtures';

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
	await page.locator('#poseeVerifier').click();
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
	await page.locator('#poseeVerifier').click();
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
	await page.locator('#poseeVerifier').click();
	await expect(page.locator('#poseeAide')).toBeVisible();
	await expect(page.locator('#poseeAide')).not.toBeEmpty();

	// Des retenues seules ne sont pas une tentative : elles ne sont jamais notées.
	const retenues = page.locator(RETENUES);
	const n = await retenues.count();
	for (let i = 0; i < n; i++) await retenues.nth(i).fill('1');
	await page.locator('#poseeVerifier').click();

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
	await page.locator('#poseeVerifier').click();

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
	await page.locator('#poseeVerifier').dispatchEvent('click');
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

/* ---------- accessibilité de la correction (relecture a11y #808) ---------- */

/** Texte sans espace (insécables comprises) et aux signes d'opération unifiés. */
const compact = (s: string): string =>
	s
		.replace(/[\s\u00a0\u202f]+/g, '')
		.replace(/[−–]/g, '-')
		.replace(/×/g, 'x');

/** L'égalité de l'opération affichée, dérivée des opérandes de la grille (jamais du code). */
async function egaliteAttendue(page: Page): Promise<string> {
	const g = page.locator('#poseeGrille [data-pose-a], #poseeGrille[data-pose-a]').first();
	const a = Number(await g.getAttribute('data-pose-a'));
	const b = Number(await g.getAttribute('data-pose-b'));
	const op = (await g.getAttribute('data-pose-op')) as '+' | '-' | 'x';
	const r = op === '+' ? a + b : op === '-' ? a - b : a * b;
	return `${a}${op}${b}=${r}.`;
}

/** La bonne opération est muette en grille et lue en égalité, une fois, sous la bonne région. */
async function verifierBonneOperation(page: Page, bloc: string, attendu: string): Promise<void> {
	const corrigee = page.locator(bloc);
	await expect(corrigee).toHaveCount(1);
	await expect(corrigee.locator('.posee')).toHaveAttribute('aria-hidden', 'true');
	// Aucun champ dans la bonne opération : ni cible morte, ni case recomptée à la correction.
	await expect(corrigee.locator('input')).toHaveCount(0);
	const lu = corrigee.locator('> .sr-only');
	await expect(lu).toHaveCount(1);
	expect(compact(await lu.innerText())).toBe(attendu);
}

for (const [nom, lecon, cm1] of [
	['CE2', CE2, false],
	['CM1', 'calc-multiplication-posee-cm1', true],
] as const) {
	test(`#808 a11y ${nom} : une case fausse ou vide se nomme « à revoir », une juste non ; la bonne opération est lue en égalité`, async ({
		page,
	}) => {
		const errors = watchErrors(page);
		await ouvrir(page, lecon, cm1);
		const n = (await reponses(page)).length;
		expect(n).toBeGreaterThan(2);
		const attendu = await egaliteAttendue(page);
		// Case 0 fausse, dernière vide, les autres justes.
		const nAns = await page.locator('#poseeGrille .ans').count();
		await jouer(page, { fausses: [0], vides: [n - 1] });
		await expect(page.locator('#poseeGrille .ans')).toHaveCount(nAns);

		const champs = page.locator(NOTEES);
		const noms = await champs.evaluateAll((els) => els.map((e) => e.getAttribute('aria-label')));
		const classes = await champs.evaluateAll((els) => els.map((e) => e.className));
		expect(classes[0]).toContain('wrong');
		expect(classes[n - 1]).toContain('manquante');
		// Libellé intentionnel : c'est le suffixe du nom accessible qui est l'objet du test.
		for (const i of [0, n - 1]) expect(noms[i], `case ${i}`).toMatch(/\S, à revoir$/);
		for (let i = 1; i < n - 1; i++) {
			expect(classes[i]).toContain('correct');
			expect(noms[i], `case ${i}`).toBeTruthy();
			expect(noms[i]).not.toContain('à revoir');
		}
		await verifierBonneOperation(page, '.posee-corrigee', attendu);
		expect(errors).toEqual([]);
	});
}

test('#808 a11y : la révélation « Je ne sais pas » montre la bonne opération muette en grille, lue en égalité', async ({
	page,
}) => {
	const errors = watchErrors(page);
	await ouvrir(page);
	const attendu = await egaliteAttendue(page);
	await page.locator('#leconPasser').click();
	await expect(page.locator('.lecon-reveal')).toBeVisible();
	await verifierBonneOperation(page, '.lecon-reveal + .posee-corrigee', attendu);
	expect(errors).toEqual([]);
});

test('#808 critère 5 (annonce) : un second « Vérifier » à vide ré-annonce le rappel dans #poseeStatus', async ({
	page,
}) => {
	const errors = watchErrors(page);
	await ouvrir(page);
	const region = page.locator('#poseeStatus');
	for (let i = 0; i < 2; i++) {
		await page.locator('#poseeVerifier').click();
		// Libellé intentionnel : c'est le texte lu à l'oreille qui est l'objet.
		await expect(region).toContainText(/Écris ton calcul dans les cases/);
	}
	expect(errors).toEqual([]);
});

/* ---------- critère 1 : les quatre leçons ---------- */

for (const [lecon, signe] of [
	['calc-soustraction-posee', /[-−–]/],
	['calc-multiplication-posee', /[×x]/],
] as const) {
	test(`#808 critère 1 (${lecon}) : une grille, « 1 / 4 », juste = réussite, fausse = UNE entrée au journal au bon signe`, async ({
		page,
	}) => {
		const errors = watchErrors(page);
		await ouvrir(page, lecon);
		await expect(page.locator('#sheets .posee')).toHaveCount(1);
		await expect(progression(page)).toContainText(`1 / ${NB}`);
		await jouer(page);
		await expect(page.locator(`${VERDICT}.posee-reussite`)).toBeVisible();
		await page.locator(SUITE).click();

		await expect(progression(page)).toContainText(`2 / ${NB}`);
		// Le journal ne retient que le résultat : en multiplication, les premières cases sont des
		// produits partiels. On fausse donc les DERNIÈRES cases (chiffres du résultat).
		const n = (await reponses(page)).length;
		await jouer(page, { fausses: [n - 1, n - 2] });
		await page.locator(SUITE).click();
		await jouerJustes(page, NB - 2);

		await gotoHash(page, 'encadrant');
		const carte = page.locator('.enc-err-lecon');
		await expect(carte).toHaveCount(1);
		await carte.locator('.enc-err-sum').click();
		await expect(carte.locator('.enc-err-q')).toHaveCount(1);
		const sep = '[\\s\\u00a0\\u202f]*';
		await expect(carte.locator('.enc-err-q').first()).toHaveText(
			new RegExp(`\\d${sep}${signe.source}${sep}\\d`),
		);
		expect(errors).toEqual([]);
	});
}

/* ---------- critère 11 (amendement du 22/12/2026) : résultat juste, lignes intermédiaires vides ---------- */

/** Produit de l'opération affichée, dérivé des `data-pose-*` (jamais des cases). */
async function produitAffiche(page: Page): Promise<number> {
	const g = page.locator('#poseeGrille [data-pose-a], #poseeGrille[data-pose-a]').first();
	return Number(await g.getAttribute('data-pose-a')) * Number(await g.getAttribute('data-pose-b'));
}

/** Indices des cases des lignes intermédiaires : toutes sauf les derniers chiffres (le résultat). */
async function indicesLignes(page: Page): Promise<number[]> {
	const n = (await reponses(page)).length;
	const nbLignes = n - String(await produitAffiche(page)).length;
	return Array.from({ length: nbLignes }, (_, i) => i);
}

/** Passe d'écran en écran (« Je ne sais pas ») jusqu'à une multiplication à deux chiffres au
 *  multiplicateur (~40 % des tirages) ; sinon relance une série neuve, 8 séries au plus. */
async function allerAUneOperationADeuxChiffres(page: Page): Promise<void> {
	for (let serie = 0; serie < 8; serie++) {
		if (serie > 0) {
			await gotoHash(page, 'accueil');
			await gotoHash(page, 'lecon-calc-multiplication-posee');
			await expect(page.locator('#sheets .posee-runner')).toBeVisible();
			await expect(progression(page)).toContainText(`1 / ${NB}`);
		}
		for (let n = 1; n <= NB; n++) {
			const g = page.locator('#poseeGrille [data-pose-b], #poseeGrille[data-pose-b]').first();
			if (Number(await g.getAttribute('data-pose-b')) >= 10) return;
			await page.locator('#leconPasser').click();
			await page.locator(SUITE).click();
		}
	}
	throw new Error('aucune multiplication à deux chiffres en 8 séries');
}

test('#808 critère 11 (amendé) : résultat juste, lignes intermédiaires vides = « À revoir » ET UNE entrée au journal', async ({
	page,
}) => {
	const errors = watchErrors(page);
	await ouvrir(page, 'calc-multiplication-posee');
	await allerAUneOperationADeuxChiffres(page);
	const produit = await produitAffiche(page);
	const lignes = await indicesLignes(page);
	expect(lignes.length, 'la grille doit avoir des lignes intermédiaires').toBeGreaterThan(0);
	await jouer(page, { vides: lignes });
	await expect(page.locator(`${VERDICT}.posee-a-revoir`)).toBeVisible();

	await gotoHash(page, 'encadrant');
	const carte = page.locator('.enc-err-lecon');
	await expect(carte).toHaveCount(1);
	await carte.locator('.enc-err-sum').click();
	// Entrée « sans tentative » du « Je ne sais pas » précédent exclue : on ne compte que la nôtre.
	// Les entrées « sans tentative » des écrans passés plus haut sont exclues : seule la nôtre.
	const item = carte.locator('.enc-err-item:not(.enc-err-item--passe)');
	await expect(item).toHaveCount(1);
	const sep = '[\\s\\u00a0\\u202f]*';
	await expect(item.locator('.enc-err-q')).toHaveText(new RegExp(`\\d${sep}[×x]${sep}\\d`));
	// Libellé intentionnel : la mention « une ligne du calcul est fausse » est l'objet du contrat.
	await expect(item.locator('.enc-err-donnee')).toHaveText(
		new RegExp(`${produit}.*une ligne du calcul est fausse`),
	);
	await expect(item.locator('.enc-err-bonne')).toContainText(String(produit));
	expect(errors).toEqual([]);
});

test('#808 critère 11 (amendé), séance partagée : résultat juste, lignes vides = faux, réponse donnée avec la mention, pas le résultat nu', async ({
	page,
}) => {
	const errors = watchErrors(page);
	await preparer(page);
	const code = await codeDe(
		envoiRunnerDe('calc-multiplication-posee', undefined, [
			{ type: 'posed', op: 'x', a: 34, b: 12 },
		]),
	);
	await gotoHash(page, `envoi/${code}`);
	await page.locator('#partageCommencer').click();
	await expect(page.locator('#sheets .posee-runner')).toBeVisible();
	const lignes = await indicesLignes(page);
	expect(lignes.length).toBeGreaterThan(0);
	await remplir(page, { vides: lignes });
	await page.locator('#poseeValider').click();
	await expect(page.locator('#partageFin')).toBeVisible();

	const lien = await page.locator('#partageLien').inputValue();
	const r = await decoderResultat(lien.slice(lien.indexOf('#resultat/') + '#resultat/'.length));
	if (!r.ok) throw new Error(`résultat non décodable : ${r.raison}`);
	expect(r.valeur.reponses).toHaveLength(1);
	expect(r.valeur.reponses[0].statut).toBe('faux');
	expect(r.valeur.reponses[0].saisie).toContain('408');
	// Libellé intentionnel : la mention est l'objet du contrat (le résultat nu « 408 » est le défaut).
	expect(r.valeur.reponses[0].saisie).toContain('une ligne du calcul est fausse');
	expect(errors).toEqual([]);
});

/* ---------- critère 11 (amendé), bilan joué en fiche ---------- */

/** 34 × 12 envoyé en bilan (joué en fiche), joué : `lignes` / `resultat` fixent la bonne ou fausse saisie. */
async function jouerFiche(page: Page, lignesJustes: boolean, resultatJuste: boolean) {
	await preparer(page);
	const code = await codeDe(
		envoiBilanDe([
			{ lecon: 'calc-multiplication-posee', exercices: [{ type: 'posed', op: 'x', a: 34, b: 12 }] },
		]),
	);
	await gotoHash(page, `envoi/${code}`);
	await page.locator('#partageCommencer').click();
	const champs = page.locator('.partage-item input.posee-input[data-answer]');
	await expect(champs.first()).toBeVisible();
	const bonnes = await champs.evaluateAll((els) => els.map((e) => e.getAttribute('data-answer')!));
	const nbLignes = bonnes.length - '408'.length;
	expect(nbLignes).toBeGreaterThan(0);
	for (let i = 0; i < bonnes.length; i++) {
		const ligne = i < nbLignes;
		if (ligne && !lignesJustes) continue;
		// Résultat faux : le dernier chiffre est décalé (408 -> 409).
		const faux = !ligne && !resultatJuste && i === bonnes.length - 1;
		await champs.nth(i).fill(faux ? String((Number(bonnes[i]) + 1) % 10) : bonnes[i]);
	}
	await page.locator('#partageFini').click();
	await expect(page.locator('#partageFin')).toBeVisible();
	const lien = await page.locator('#partageLien').inputValue();
	const r = await decoderResultat(lien.slice(lien.indexOf('#resultat/') + '#resultat/'.length));
	if (!r.ok) throw new Error(`résultat non décodable : ${r.raison}`);
	expect(r.valeur.reponses).toHaveLength(1);
	return r.valeur.reponses[0];
}

test('#808 critère 11 (amendé), fiche partagée : lignes vides, résultat juste = faux, « 408 (une ligne du calcul est fausse) »', async ({
	page,
}) => {
	const errors = watchErrors(page);
	const rep = await jouerFiche(page, false, true);
	expect(rep.statut).toBe('faux');
	// Libellé intentionnel : la mention est l'objet du contrat.
	expect(rep.saisie).toContain('408');
	expect(rep.saisie).toContain('une ligne du calcul est fausse');
	expect(rep.saisie).not.toContain('incomplet');
	expect(errors).toEqual([]);
});

test('#808 critère 11 (amendé), fiche partagée : lignes justes, résultat faux = « 409 » seul, sans les chiffres des lignes', async ({
	page,
}) => {
	const errors = watchErrors(page);
	const rep = await jouerFiche(page, true, false);
	expect(rep.statut).toBe('faux');
	expect(rep.saisie.replace(/\s/g, '')).toBe('409');
	expect(errors).toEqual([]);
});
