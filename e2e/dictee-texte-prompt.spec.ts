/* ============================================================
   Dictée de texte (#719) : prompt pour assistant IA (formulaire de liste et
   espace encadrant) + édition du texte depuis l'espace encadrant.
   Critères : 2 (profil consulté édité, profil actif intact), 3 (mot absent
   nommé), 10 (copie = contenu du champ, mots listés, retouche prise en
   compte), 15 (profil sans classe), 16/18 (copier n'écrit rien, aucune
   donnée d'identité dans le prompt).
   La lecture côté enfant est couverte par une autre spec.
   ============================================================ */
import { test, expect, type Page } from '@playwright/test';
import { watchErrors, gotoHash } from './helpers';

test.use({ permissions: ['clipboard-read', 'clipboard-write'] });

const UUID_B = 'uuid-profil-b-9f3k';
const NOM_B = 'Zéphyrine';
const LISTE_B = 'l-e2e-b';
const LISTE_A = 'l-e2e-a';

const PROFILS = {
	list: [
		{ uuid: 'e2e', name: 'E2E', emoji: '🦊', updatedAt: 1, niveauReference: 'ce2' },
		{ uuid: UUID_B, name: NOM_B, emoji: '🐨', updatedAt: 1, niveauReference: 'ce2' },
	],
	active: 'e2e',
};

function motEntry(id: string, mot: string) {
	return {
		id,
		mot,
		entourage: [],
		atelierFait: false,
		validation: { motCache: false, tuiles: false, dictee: false },
		revision: { palier: 0, prochaineRevision: null, reussites: 0, dernierTest: null },
		origine: 'liste',
	};
}

/* Mots absents de toute dictée prédéfinie (cf. encadrant-banque.spec.ts). */
function ortho(listeId: string, label: string, mots: string[]) {
	const banque: Record<string, unknown> = {};
	const motIdParForme: Record<string, string> = {};
	mots.forEach((m, i) => {
		banque[`w${i}`] = motEntry(`w${i}`, m);
		motIdParForme[m] = `w${i}`;
	});
	return {
		banque,
		listes: [
			{ id: listeId, label, motIds: mots.map((_, i) => `w${i}`), createdAt: 1, updatedAt: 1 },
		],
		motIdParForme,
	};
}

const MOTS_B = ['framboise', 'zibulon'];

/* Semis idempotent : `addInitScript` rejoue à chaque chargement et écraserait ce que
   l'app vient d'écrire ; le drapeau de sessionStorage n'amorce qu'une fois. */
async function semer(page: Page): Promise<void> {
	await page.addInitScript(() => localStorage.removeItem('ludaskia_encadrant_lock'));
	await page.addInitScript(
		(e) => {
			if (sessionStorage.getItem('seed719')) return;
			sessionStorage.setItem('seed719', '1');
			for (const [k, v] of Object.entries(e)) localStorage.setItem(k, JSON.stringify(v));
		},
		{
			ludaskia_profiles: PROFILS,
			'e2e/ludaskia_ortho': ortho(LISTE_A, 'Liste du profil actif', ['cerise']),
			[`${UUID_B}/ludaskia_ortho`]: ortho(LISTE_B, 'Liste de B', MOTS_B),
		},
	);
}

const lire = (page: Page, cle: string) => page.evaluate((k) => localStorage.getItem(k), cle);
/* Le presse-papiers de Windows renvoie des fins de ligne CRLF : on compare en LF. */
const presse = async (page: Page) =>
	(await page.evaluate(() => navigator.clipboard.readText())).replaceAll('\r\n', '\n');
const snapshot = (page: Page) =>
	page.evaluate(() => {
		const o: Record<string, string | null> = {};
		for (let i = 0; i < localStorage.length; i++) {
			const k = localStorage.key(i)!;
			o[k] = localStorage.getItem(k);
		}
		return o;
	});

async function consulterB(page: Page, hash = 'encadrant'): Promise<void> {
	await gotoHash(page, hash);
	await page.locator('#encConsulteSel').selectOption(UUID_B);
}

const ligneB = (page: Page) =>
	page.locator(`.enc-detail-item:has([data-lesson="ortho:${LISTE_B}"])`);

/* Le prompt d'une liste du parent est EMBOÎTÉ dans « Texte de la dictée » : on ouvre
   d'abord le repli extérieur, puis on rend le repli du prompt. */
async function promptDeListeB(page: Page) {
	const texte = ligneB(page).locator('details.enc-dictee-texte');
	await texte.locator(':scope > summary').click();
	return texte.locator('details.enc-dictee-prompt');
}

/* Ouvre le repli prompt d'une ligne, vérifie que son champ est rempli et le copie. */
async function copierDe(page: Page, repli: ReturnType<Page['locator']>): Promise<string> {
	await repli.locator(':scope > summary').click();
	const champ = repli.locator('.dictee-prompt-champ');
	await expect(champ).not.toHaveValue('');
	await repli.locator('.dictee-prompt-copier').click();
	await expect(repli.locator('.dictee-prompt-statut')).toContainText('Prompt copié');
	return champ.inputValue();
}

test('critères 2 et 3 : texte édité sur le profil consulté, mot absent nommé, profil actif intact', async ({
	page,
}) => {
	const errors = watchErrors(page);
	await semer(page);
	await consulterB(page);
	const brutActifAvant = await lire(page, 'e2e/ludaskia_ortho');

	const repli = ligneB(page).locator('details.enc-dictee-texte');
	const resume = repli.locator(':scope > summary');
	await resume.click();
	// Le libellé de la liste vit dans le résumé (sr-only) ; la liste n'avait pas de texte.
	await expect(resume).toContainText('Liste de B');
	await expect(resume).toContainText('(aucun)');
	// « zibulon » manque volontairement.
	await repli.locator('.enc-dictee-texte-champ').fill('Une framboise rouge pousse au jardin.');
	await repli.locator('[data-act="dictee-texte-enregistrer"]').click();

	const statut = repli.locator('.enc-dictee-texte-statut');
	await expect(statut).toContainText('Texte enregistré');
	await expect(statut).toContainText('zibulon'); // critère 3
	await expect(statut).not.toContainText('framboise');
	// Le résumé garde le libellé de la liste et perd « (aucun) ».
	await expect(resume).toContainText('Liste de B');
	await expect(resume).not.toContainText('(aucun)');

	// Critère 2 : écrit chez B, rien chez le profil actif.
	const st = JSON.parse((await lire(page, `${UUID_B}/ludaskia_ortho`))!);
	expect(st.listes.find((l: { id: string }) => l.id === LISTE_B).texte).toContain('framboise');
	expect(JSON.parse((await lire(page, 'ludaskia_profiles'))!).active).toBe('e2e');
	expect(await lire(page, 'e2e/ludaskia_ortho')).toBe(brutActifAvant);

	// Vider le champ retire le texte et fait réapparaître « (aucun) ».
	await repli.locator('.enc-dictee-texte-champ').fill('');
	await repli.locator('[data-act="dictee-texte-enregistrer"]').click();
	await expect(statut).toContainText('Texte retiré.');
	await expect(resume).toContainText('(aucun)');
	await expect(resume).toContainText('Liste de B');

	expect(errors).toEqual([]);
});

test('critère 10 : copier depuis une liste du parent, puis version retouchée', async ({ page }) => {
	const errors = watchErrors(page);
	await semer(page);
	await consulterB(page);

	const repli = await promptDeListeB(page);
	const prompt = await copierDe(page, repli);
	expect(await presse(page)).toBe(prompt);
	for (const m of MOTS_B) expect(prompt).toMatch(new RegExp(`^- ${m}`, 'm'));

	// Retouche : c'est la version retouchée qui part.
	const retouche = prompt + '\nRetouche adulte e2e.';
	await repli.locator('.dictee-prompt-champ').fill(retouche);
	await repli.locator('.dictee-prompt-copier').click();
	await expect(repli.locator('.dictee-prompt-statut')).toContainText('Prompt copié');
	expect(await presse(page)).toBe(retouche);

	expect(errors).toEqual([]);
});

test('critère 10 : copier depuis une dictée prédéfinie de « Proposer une dictée à l’avance »', async ({
	page,
}) => {
	const errors = watchErrors(page);
	await semer(page);
	await consulterB(page, 'encadrant/programme');

	const repli = page.locator('.enc-ortho-dispo-list details.enc-dictee-prompt').first();
	const prompt = await copierDe(page, repli);
	expect(await presse(page)).toBe(prompt);
	expect(prompt).toMatch(/^- \S+/m); // au moins un mot de la dictée listé

	expect(errors).toEqual([]);
});

test('critère 10 : copier depuis le formulaire avec des mots saisis, non enregistrés', async ({
	page,
}) => {
	const errors = watchErrors(page);
	await semer(page);
	await gotoHash(page, 'ortho-new');

	await page.locator('.ortho-mot').first().fill('tournesol');
	const repli = page.locator('details#orthoPrompt');
	const prompt = await copierDe(page, repli);
	expect(await presse(page)).toBe(prompt);
	expect(prompt).toMatch(/^- tournesol/m);

	expect(errors).toEqual([]);
});

test('critère 15 : profil consulté sans classe, repli renvoyant aux Réglages et rien à copier', async ({
	page,
}) => {
	const errors = watchErrors(page);
	await semer(page);
	await consulterB(page);
	// `gotoHash` impose une classe : on la retire après chargement ; le prompt est
	// calculé à l'ouverture, depuis le stockage.
	await page.evaluate((uuid) => {
		const m = JSON.parse(localStorage.getItem('ludaskia_profiles')!);
		for (const p of m.list) if (p.uuid === uuid) delete p.niveauReference;
		localStorage.setItem('ludaskia_profiles', JSON.stringify(m));
	}, UUID_B);

	const repli = await promptDeListeB(page);
	await repli.locator('summary').click();
	await expect(repli.locator('.dictee-prompt-sans-classe')).toBeVisible();
	await expect(repli.locator('.dictee-prompt-champ')).toHaveCount(0);
	await expect(repli.locator('.dictee-prompt-copier')).toHaveCount(0);

	expect(errors).toEqual([]);
});

test('critères 16 et 18 [négatif] : copier n’écrit aucune clé et le prompt n’identifie pas l’enfant', async ({
	page,
}) => {
	const errors = watchErrors(page);
	await semer(page);
	await consulterB(page);

	const repli = await promptDeListeB(page);
	await repli.locator('summary').click();
	await expect(repli.locator('.dictee-prompt-champ')).not.toHaveValue('');
	const avant = await snapshot(page);
	await repli.locator('.dictee-prompt-copier').click();
	await expect(repli.locator('.dictee-prompt-statut')).toContainText('Prompt copié');
	expect(await snapshot(page)).toEqual(avant);

	const prompt = await presse(page);
	expect(prompt).not.toContain(NOM_B);
	expect(prompt).not.toContain(UUID_B);

	expect(errors).toEqual([]);
});
