/* ============================================================
   Smoke e2e — CM1 « Multiples de 2, de 3 et de 5 » (#802).
   Leçon CM1-only à UN mode : une LISTE À COCHER de 6 à 8 nombres (tuiles), jouée par le
   runner multi-sélection (ui/lecon-qcm-multi.ts, variante `liste`). Aucun bouton de mode.

   Le tirage est aléatoire (diviseur 2, 3 ou 5 ; formulation côté multiples ou côté diviseur ;
   0 à tous les nombres à cocher) : le test lit la consigne et les tuiles à l'écran et
   CALCULE lui-même quels nombres sont multiples (jamais lu dans l'appli). Une liste
   mêlant multiples et non-multiples est cherchée en répondant JUSTE aux autres questions du
   tour (donc sans rien écrire au journal d'erreurs).

   Critères de l'issue couverts (observables à l'écran) : 2, 6, 7, 9, 11 (tuile atteignable
   au doigt). Le 14 (figures-proprietes garde « Valider » inactif sans coche) est déjà tenu par
   e2e/geo-cm1-figures-proprietes.spec.ts, test « mode Coche : 4 propositions, « Vérifier »
   désactivé sans coche… » (`expect(validate).toBeDisabled()`).
   ============================================================ */
import { test, expect } from '@playwright/test';
import type { Page } from '@playwright/test';
import type { Exercise } from '../src/core/exercise';
import { gotoHash, horsDecembre, watchErrors } from './helpers';
import { codeDe, decoderResultat, envoiRunnerDe } from './partage-fixtures';

const SEED_CM1 = `(() => {
	localStorage.setItem('ludaskia_profiles', JSON.stringify({ list: [{ uuid: 'e2e', name: 'E2E', emoji: '\\uD83E\\uDD8A', updatedAt: 1, niveauReference: 'cm1' }], active: 'e2e' }));
	localStorage.setItem('e2e/ludaskia_tour_seen', 'true');
	localStorage.setItem('e2e/ludaskia_parents_seen', 'true');
	localStorage.removeItem('ludaskia_encadrant_lock');
})();`;

const HASH = 'mode-math-multiples-2-3-5';
const TUILES = '#lqmChoices .lqcm-multi-choice';

test.beforeEach(async ({ page }) => {
	await horsDecembre(page); // pas de modale de trophée de décembre qui intercepte un clic (#785)
	await page.addInitScript(SEED_CM1);
});

/** Question affichée, lue à l'écran. `multiples[i]` : la tuile i est-elle à cocher ? */
interface Liste {
	diviseur: number;
	nombres: number[];
	multiples: boolean[];
	consigne: string;
}

const entier = (s: string): number => Number(s.replace(/\D/g, ''));
/** Texte sans espaces (y compris insécables fines) : « 1 000 » → « 1000 ». */
const compact = (s: string): string => s.replace(/[\s\u00a0\u202f]/g, '');

async function lireListe(page: Page): Promise<Liste> {
	const tuiles = page.locator(TUILES);
	await expect(tuiles.first()).toBeVisible();
	const nombres = (await page.locator(`${TUILES} .lqcm-multi-lab`).allTextContents()).map(entier);
	const consigne = (await page.locator('.lqcm-multi-consigne').first().textContent()) ?? '';
	const m = /multiples de (\d+)|dont (\d+) est un diviseur/.exec(consigne);
	expect(m, `consigne inattendue : « ${consigne} »`).not.toBeNull();
	const diviseur = Number(m![1] ?? m![2]);
	return { diviseur, nombres, multiples: nombres.map((n) => n % diviseur === 0), consigne };
}

async function ouvrir(page: Page): Promise<void> {
	await gotoHash(page, HASH);
	await expect(page.locator('#lqmChoices')).toBeVisible();
}

/** Coche les tuiles voulues puis valide. */
async function cocherEtValider(page: Page, indices: number[]): Promise<void> {
	for (const i of indices) await page.locator(TUILES).nth(i).click();
	await page.locator('#lqmValider').click();
	await expect(page.locator('#lqmFeedback')).toBeVisible();
}

/** Répond JUSTE aux questions tant que la liste n'est pas mêlée (≥ 1 multiple ET ≥ 1
    non-multiple), et s'arrête sur la première liste mêlée, SANS y répondre. */
async function jusquAUneListeMelee(page: Page): Promise<Liste> {
	for (let q = 0; q < 6; q++) {
		const liste = await lireListe(page);
		const nb = liste.multiples.filter(Boolean).length;
		if (nb > 0 && nb < liste.nombres.length) return liste;
		const justes = liste.multiples.flatMap((m, i) => (m ? [i] : []));
		await cocherEtValider(page, justes);
		await expect(page.locator('.lqm-bravo')).toBeVisible();
		await page.locator('#lqmActions button').click();
	}
	throw new Error('aucune liste mêlée en 6 questions');
}

test('rendu : 6 à 8 tuiles, consigne « multiples de d » ou « d est un diviseur », aucun compteur (critères 2 et 6)', async ({
	page,
}) => {
	const errors = watchErrors(page);
	await ouvrir(page);

	await expect(page.locator('.mode-btn')).toHaveCount(0); // un seul mode, pas de choix
	await expect(page.locator('#lqmChoices.lqcm-multi--tuiles')).toBeVisible();
	const liste = await lireListe(page);
	expect(liste.nombres.length).toBeGreaterThanOrEqual(6);
	expect(liste.nombres.length).toBeLessThanOrEqual(8);
	expect([2, 3, 5]).toContain(liste.diviseur);
	for (const n of liste.nombres) {
		expect(n).toBeGreaterThanOrEqual(10);
		expect(n).toBeLessThanOrEqual(1000);
	}

	// Critère 6 : ni la consigne ni la ligne fixe n'annoncent combien de multiples attendre.
	// Seul chiffre licite : le diviseur lui-même.
	// « un diviseur » (côté diviseur, critère 8) est un article, pas un compte : retiré avant
	// la recherche des nombres en toutes lettres.
	const consigne = liste.consigne
		.replace(String(liste.diviseur), '')
		.replace(/\bun diviseur\b/, '');
	expect(consigne).not.toMatch(/\d/);
	expect(consigne).not.toMatch(/\b(un|deux|trois|quatre|cinq|six|sept|huit)\b/i);
	const combien = (await page.locator('.lqm-combien').textContent()) ?? '';
	expect(combien).not.toMatch(/\d/);
	await expect(page.locator('.lqm-compteur, .lqcm-multi-compteur')).toHaveCount(0);

	expect(errors).toEqual([]);
});

test('valider sans rien cocher est possible et donne une correction avec preuves (critères 2 et 7)', async ({
	page,
}) => {
	const errors = watchErrors(page);
	await ouvrir(page);
	const liste = await lireListe(page);

	await expect(page.locator('#lqmValider')).toBeEnabled(); // actif dès l'affichage, rien coché
	await page.locator('#lqmValider').click();
	await expect(page.locator('#lqmFeedback')).toBeVisible();

	const aCocher = liste.nombres.filter((_, i) => liste.multiples[i]);
	if (aCocher.length === 0) {
		// « aucun » était la bonne réponse : bravo, aucune ligne de correction.
		await expect(page.locator('.lqm-bravo')).toBeVisible();
		await expect(page.locator('.lqm-preuve')).toHaveCount(0);
	} else {
		// Une ligne « Oublié » par multiple, avec sa preuve « n = d × q », jamais d'erreur.
		await expect(page.locator('.lqm-badge--revoir')).toBeVisible();
		await expect(page.locator('.lqm-preuve--erreur')).toHaveCount(0);
		const lignes = page.locator('.lqm-preuves > .lqm-preuve--oubli');
		await expect(lignes).toHaveCount(aCocher.length);
		for (let k = 0; k < aCocher.length; k++) {
			const n = aCocher[k];
			const txt = compact((await lignes.nth(k).textContent()) ?? '');
			expect(txt, `ligne ${k}`).toContain(`${n}=${liste.diviseur}×${n / liste.diviseur}`);
		}
	}
	expect(errors).toEqual([]);
});

test('une erreur et des oublis : chacun sa ligne de preuve, dans l’ordre de la liste (critère 7)', async ({
	page,
}) => {
	const errors = watchErrors(page);
	await ouvrir(page);
	const liste = await jusquAUneListeMelee(page);

	// Erreur : on coche UN non-multiple (le premier) ; oublis : on laisse tous les multiples.
	const iErreur = liste.multiples.indexOf(false);
	await cocherEtValider(page, [iErreur]);

	const attendus = liste.nombres
		.map((n, i) => ({
			n,
			i,
			sorte: liste.multiples[i] ? 'oubli' : i === iErreur ? 'erreur' : null,
		}))
		.filter((x) => x.sorte !== null);
	const lignes = page.locator('.lqm-preuves > .lqm-preuve');
	await expect(lignes).toHaveCount(attendus.length);

	for (let k = 0; k < attendus.length; k++) {
		const { n, sorte } = attendus[k];
		const ligne = lignes.nth(k);
		await expect(ligne, `ligne ${k} (${n})`).toHaveClass(new RegExp(`lqm-preuve--${sorte}`));
		const txt = compact((await ligne.textContent()) ?? '');
		expect(txt).toMatch(new RegExp(`(^|\\D)${n}=${liste.diviseur}×`)); // l'ordre est celui de la liste
		if (sorte === 'erreur') {
			const q = Math.floor(n / liste.diviseur);
			expect(txt).toContain(`${n}=${liste.diviseur}×${q}+${n % liste.diviseur}`);
			expect(txt).toContain('Ilreste'); // la ligne d'erreur dit ce qui reste de la division
		} else {
			expect(txt).not.toContain('Ilreste');
		}
	}
	expect(errors).toEqual([]);
});

test('journal encadrant : une entrée par nombre mal traité, avec deux réponses (critère 9)', async ({
	page,
}) => {
	const errors = watchErrors(page);
	await ouvrir(page);
	const liste = await jusquAUneListeMelee(page);

	const iErreur = liste.multiples.indexOf(false);
	await cocherEtValider(page, [iErreur]);
	const enCause = liste.multiples.filter(Boolean).length + 1; // les oublis + l'erreur

	await gotoHash(page, 'encadrant');
	const carte = page.locator('.enc-err-lecon');
	await expect(carte).toHaveCount(1);
	await carte.locator('.enc-err-sum').click();
	const entrees = carte.locator('.enc-err-item');
	await expect(entrees, 'une entrée par nombre en cause, pas une pour toute la liste').toHaveCount(
		enCause,
	);
	for (let k = 0; k < enCause; k++) {
		const e = entrees.nth(k);
		await expect(e.locator('.enc-err-q')).not.toBeEmpty();
		await expect(e.locator('.enc-err-donnee')).toHaveText(/Réponse donnée\s*:\s*\S/);
		await expect(e.locator('.enc-err-bonne')).toHaveText(/Réponse attendue\s*:\s*\S/);
	}
	// L'énoncé reprend la liste : tous les nombres y figurent.
	const enonce = compact((await entrees.first().locator('.enc-err-q').textContent()) ?? '');
	for (const n of liste.nombres) expect(enonce).toContain(String(n));

	expect(errors).toEqual([]);
});

test.describe('petit écran', () => {
	test.use({ viewport: { width: 360, height: 560 } });

	test('la dernière tuile se coche au clic normal malgré le bloc de décision collant (critère 11)', async ({
		page,
	}) => {
		const errors = watchErrors(page);
		await ouvrir(page);
		const tuiles = page.locator(TUILES);
		const derniere = tuiles.last();

		// Pas de `force` : si le bloc collant recouvre la tuile, Playwright attend puis échoue.
		await derniere.click({ timeout: 5000 });
		await expect(derniere).toHaveAttribute('aria-pressed', 'true');
		// L'état coché ne repose pas sur la couleur seule : la case change de pictogramme.
		await expect(derniere.locator('.lqcm-multi-box svg')).toBeVisible();
		await derniere.click();
		await expect(derniere).toHaveAttribute('aria-pressed', 'false');

		expect(errors).toEqual([]);
	});
});

test.describe('petit écran, clavier', () => {
	test.use({ viewport: { width: 360, height: 640 } });

	// WCAG 2.2, 2.4.11 (focus non masqué) : posé au clavier (donc SANS le défilement
	// automatique du clic de Playwright, qui masquerait le défaut), le focus sur la dernière
	// tuile ne doit pas être recouvert par le bloc collant « Vérifier ».
	test('la dernière tuile focalisée au clavier reste au-dessus du bloc de décision collant (2.4.11)', async ({
		page,
	}) => {
		const errors = watchErrors(page);
		await ouvrir(page);
		const derniere = page.locator(TUILES).last();
		await derniere.focus();
		await expect(derniere).toBeFocused();

		const tuile = await derniere.boundingBox();
		const bloc = await page.locator('.lqcm-multi-decide').boundingBox();
		expect(tuile).not.toBeNull();
		expect(bloc).not.toBeNull();
		const basTuile = tuile!.y + tuile!.height;
		expect(
			basTuile,
			`bas de la tuile (${basTuile}) masqué par le bloc collant (haut ${bloc!.y})`,
		).toBeLessThanOrEqual(bloc!.y);

		expect(errors).toEqual([]);
	});
});

/* ---------- Séance partagée (#734) ---------- */

/* Liste figée d'un envoi : 12, 39 et 51 sont à cocher. Les phrases de corrigé sont
   celles que l'encadrant doit lire. `decoderResultat` est le VRAI décodeur du lien de
   résultat (celui que reçoit l'encadrant), pas une valeur interne du runner. */
const CORRIGE = 'Multiples de 3 : 12, 39 et 51.';
const listeFigee = (suffixe: string): Exercise => ({
	type: 'qcmMulti',
	question: 'Coche les multiples de 3.',
	propositions: ['12', '25', '39', '40', '51', '76'],
	correctes: ['12', '39', '51'],
	liste: {
		justifications: [
			'12 est un multiple de 3, car 12 = 3 × 4.',
			"25 n'est pas un multiple de 3, car 25 = 3 × 8 + 1. Il reste 1.",
			'39 est un multiple de 3, car 39 = 3 × 13.',
			"40 n'est pas un multiple de 3, car 40 = 3 × 13 + 1. Il reste 1.",
			'51 est un multiple de 3, car 51 = 3 × 17.',
			"76 n'est pas un multiple de 3, car 76 = 3 × 25 + 1. Il reste 1.",
		],
		bravo: 'Bravo, la liste est juste : les multiples de 3 sont 12, 39 et 51.',
		consignePapier: `Entoure les multiples de 3. (${suffixe})`,
		corrigePapier: CORRIGE,
	},
});

test('séance partagée : une liste validée sans rien cocher donne « aucun nombre coché » et le corrigé à l’encadrant', async ({
	page,
}) => {
	const errors = watchErrors(page);
	const code = await codeDe(
		envoiRunnerDe('math-multiples-2-3-5', 'coche', [listeFigee('un'), listeFigee('deux')], 'cm1'),
	);
	await gotoHash(page, `envoi/${code}`);
	await page.locator('#partageCommencer').click();
	await expect(page.locator(TUILES)).toHaveCount(6);

	// Zéro coché est une réponse : « Valider » est actif d'emblée, sans « Je ne sais pas ».
	for (let i = 0; i < 2; i++) {
		await expect(page.locator('[data-partage-valider]')).toBeEnabled();
		await page.locator('[data-partage-valider]').click();
		if (i === 0) await expect(page.locator('#partageAnnonce')).toContainText('Question 2');
	}
	await expect(page.locator('#partageFin')).toBeVisible();

	const lien = await page.locator('#partageLien').inputValue();
	const r = await decoderResultat(lien.slice(lien.indexOf('#resultat/') + '#resultat/'.length));
	if (!r.ok) throw new Error(`résultat non décodable : ${r.raison}`);
	expect(r.valeur.reponses).toHaveLength(2);
	for (const rep of r.valeur.reponses) {
		expect(rep.statut).toBe('faux'); // ce n'est pas un aveu « je ne sais pas »
		expect(rep.saisie).toBe('aucun nombre coché');
		expect(rep.attendue).toBe(CORRIGE);
		expect(rep.attendue).not.toMatch(/^(Oui|Non)$/);
	}

	expect(errors).toEqual([]);
});

/* ---------- « Je ne sais pas, montre-moi » ---------- */

async function montrerMoi(page: Page): Promise<void> {
	await page.locator('#leconPasser').click();
	await expect(page.locator('#lqmFeedback')).toBeVisible();
	// La question est tranchée : plus de tuile à cocher, et le corrigé est affiché.
	await expect(page.locator(`${TUILES}:disabled`)).not.toHaveCount(0);
	await expect(page.locator('#lqmFeedback .lqm-synthese')).not.toBeEmpty();
}

async function ouvrirJournal(page: Page) {
	await gotoHash(page, 'encadrant');
	const carte = page.locator('.enc-err-lecon');
	await expect(carte).toHaveCount(1);
	await carte.locator('.enc-err-sum').click();
	return carte.locator('.enc-err-item');
}

test('« montre-moi » sans rien cocher : le corrigé s’affiche, une seule entrée « n’a pas essayé » au journal', async ({
	page,
}) => {
	const errors = watchErrors(page);
	await ouvrir(page);
	const liste = await lireListe(page);
	await montrerMoi(page);

	// Le corrigé nomme les multiples (ou dit qu'il n'y en a aucun) : chaque multiple y figure.
	const corrige = compact((await page.locator('#lqmFeedback .lqm-synthese').textContent()) ?? '');
	for (const [i, n] of liste.nombres.entries()) {
		if (liste.multiples[i]) expect(corrige).toContain(String(n));
	}

	const entrees = await ouvrirJournal(page);
	await expect(entrees, 'une grille vide passée = un aveu, une seule entrée').toHaveCount(1);
	await expect(entrees.first()).toHaveClass(/enc-err-item--passe/);
	await expect(entrees.first().locator('.enc-err-q')).not.toBeEmpty();
	await expect(entrees.first().locator('.enc-err-bonne')).toHaveText(/Réponse attendue\s*:\s*\S/);
	expect(errors).toEqual([]);
});

test('« montre-moi » après une tuile cochée à tort : une entrée par nombre en cause, comme après « Vérifier »', async ({
	page,
}) => {
	const errors = watchErrors(page);
	await ouvrir(page);
	const liste = await jusquAUneListeMelee(page);
	const iErreur = liste.multiples.indexOf(false);
	await page.locator(TUILES).nth(iErreur).click();
	await montrerMoi(page);

	const enCause = liste.multiples.filter(Boolean).length + 1; // oublis + l'erreur
	const entrees = await ouvrirJournal(page);
	await expect(entrees).toHaveCount(enCause);
	for (let k = 0; k < enCause; k++) {
		const e = entrees.nth(k);
		await expect(e).not.toHaveClass(/enc-err-item--passe/); // une tentative a eu lieu
		await expect(e.locator('.enc-err-donnee')).toHaveText(/Réponse donnée\s*:\s*\S/);
		await expect(e.locator('.enc-err-bonne')).toHaveText(/Réponse attendue\s*:\s*\S/);
	}
	expect(errors).toEqual([]);
});
