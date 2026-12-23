/* ============================================================
   Smoke e2e : formes ✍️ remplies d'office et tri régulier/irrégulier (#794).
   Le numéro de chaque test renvoie au critère GELÉ de l'issue. Écrit AVANT l'implémentation.
   La logique fine (tri, plafond, critère 12) est tenue par Vitest ; ici, le rendu réel.
   Données réelles du lexique, sans mock. Les textes d'annonce et d'ambiguïté sont épinglés AU MOT :
   ils ont été validés par le relecteur de français, leur libellé est l'objet du test.
   Négatifs : un « rien n'a été rempli » ne prouve rien tant que le remplissage n'existe pas. Chacun
   pose donc un TÉMOIN POSITIF (une ligne ou un mot dont les formes arrivent).
   Seed `e2e/ludaskia_ortho` posé SEULEMENT si absent (cf. ortho-liste-dictionnaire.spec.ts).
   ============================================================ */
import { test, expect, type Page, type Locator } from '@playwright/test';
import { watchErrors, gotoHash, horsDecembre } from './helpers';

const KEY = 'e2e/ludaskia_ortho';
// Marge au-delà de DELAI_ANNONCE (350 ms, src/ui/annonce.ts) pour affirmer que RIEN n'est arrivé.
const MARGE_MS = 700;

const CHAMPS = ['.ortho-f-ms', '.ortho-f-fs', '.ortho-f-mp', '.ortho-f-fp'] as const;

const ligne = (page: Page, i: number): Locator => page.locator('.ortho-row-wrap').nth(i);
const motInput = (page: Page, i: number): Locator => ligne(page, i).locator('.ortho-mot');
const bascule = (page: Page, i: number): Locator => ligne(page, i).locator('.ortho-formes-toggle');
const ambigu = (page: Page, i: number): Locator => ligne(page, i).locator('.ortho-formes-ambigu');
const statut = (page: Page): Locator => page.locator('#orthoStatut');

/** Les quatre champs ✍️ de la ligne `i`, dans l'ordre ms, fs, mp, fp ('' = vide). */
async function attendreFormes(page: Page, i: number, formes: string[]): Promise<void> {
	for (const [k, champ] of CHAMPS.entries()) {
		await expect(ligne(page, i).locator(champ), `ligne ${i} ${champ}`).toHaveValue(formes[k]);
	}
}

async function nouvelleListe(page: Page): Promise<void> {
	await horsDecembre(page);
	await gotoHash(page, 'ortho-new');
	await page.locator('.ortho-mot').first().waitFor();
}

/** Geste réel : taper le mot puis ouvrir le panneau ✍️ de la ligne. */
async function saisirEtOuvrir(page: Page, i: number, mot: string): Promise<void> {
	await motInput(page, i).fill(mot);
	await bascule(page, i).click();
}

/** Banque et liste « l1 » amorcées : un mot par entrée, avec ses formes. */
async function seedListe(
	page: Page,
	mots: { mot: string; formes: Record<string, string> }[],
): Promise<void> {
	const banque: Record<string, unknown> = {};
	for (const { mot, formes } of mots) {
		const id = 'w-' + mot;
		banque[id] = {
			id,
			mot,
			formes,
			entourage: [],
			atelierFait: true,
			validation: { motCache: false, tuiles: false, dictee: false },
			revision: { palier: 0, prochaineRevision: null, reussites: 0, dernierTest: null },
			origine: 'liste',
		};
	}
	const motIds = mots.map((m) => 'w-' + m.mot);
	const etat = {
		banque,
		motIdParForme: Object.fromEntries(mots.map((m) => [m.mot, 'w-' + m.mot])),
		listes: [{ id: 'l1', label: 'Liste 1', motIds, createdAt: 1, updatedAt: 1 }],
	};
	await page.addInitScript(
		([k, s]) => {
			if (!localStorage.getItem(k)) localStorage.setItem(k, JSON.stringify(s));
		},
		[KEY, etat] as const,
	);
}

test.describe('formulaire des listes : formes remplies à l’ouverture de ✍️ (#794)', () => {
	test('critères 1 + 2 : « belles » puis ✍️ → beau / belle / beaux / belles, annoncées', async ({
		page,
	}) => {
		const errors = watchErrors(page);
		await nouvelleListe(page);
		await saisirEtOuvrir(page, 0, 'belles');
		await attendreFormes(page, 0, ['beau', 'belle', 'beaux', 'belles']);
		await expect(statut(page)).toHaveText(
			'4 formes ajoutées depuis le dictionnaire : vérifie-les.',
		);
		expect(errors).toEqual([]);
	});

	test('critère 1 : la banque passe avant le lexique (« chien » sans féminin)', async ({
		page,
	}) => {
		const errors = watchErrors(page);
		await seedListe(page, [{ mot: 'chien', formes: { mascSing: 'chien', mascPlur: 'chiens' } }]);
		await nouvelleListe(page);
		await saisirEtOuvrir(page, 0, 'chien');
		// Le lexique connaît chienne / chiennes : les féminins vides prouvent la priorité de la banque.
		await attendreFormes(page, 0, ['chien', '', 'chiens', '']);
		await expect(statut(page)).toHaveText('2 formes reprises de tes listes : vérifie-les.');
		expect(errors).toEqual([]);
	});

	test('critère 3 : les formes remplies sont enregistrées, sauf le champ que le parent vide', async ({
		page,
	}) => {
		const errors = watchErrors(page);
		await nouvelleListe(page);
		await page.locator('#orthoLabel').fill('Accords');
		// Ligne 0 : aucun champ touché. Ligne 1 : un champ vidé.
		await saisirEtOuvrir(page, 0, 'chien');
		await attendreFormes(page, 0, ['chien', 'chienne', 'chiens', 'chiennes']);
		await saisirEtOuvrir(page, 1, 'belles');
		await attendreFormes(page, 1, ['beau', 'belle', 'beaux', 'belles']);
		await ligne(page, 1).locator('.ortho-f-fp').fill('');
		await page.locator('#orthoSave').click();
		await expect(page.locator('.cat-rubrique').first()).toBeVisible();

		const id = await page.evaluate(
			(k) => JSON.parse(localStorage.getItem(k) ?? '{}').listes?.[0]?.id as string,
			KEY,
		);
		await gotoHash(page, `ortho-edit-${id}`);
		await expect(motInput(page, 0)).toHaveValue('chien');
		await attendreFormes(page, 0, ['chien', 'chienne', 'chiens', 'chiennes']);
		await expect(motInput(page, 1)).toHaveValue('belles');
		await attendreFormes(page, 1, ['beau', 'belle', 'beaux', '']);
		expect(errors).toEqual([]);
	});

	test('critère 4 : un mot inconnu (« xyzzy ») ouvre le panneau vide, sans annonce de formes', async ({
		page,
	}) => {
		const errors = watchErrors(page);
		await nouvelleListe(page);
		// Toutes les écritures de la zone d'annonce, pour juger aussi celles qui ont été remplacées.
		await page.evaluate(() => {
			const w = window as unknown as { __annonces: string[] };
			w.__annonces = [];
			const el = document.querySelector('#orthoStatut') as HTMLElement;
			new MutationObserver(() => {
				if (el.textContent) w.__annonces.push(el.textContent);
			}).observe(el, { childList: true, characterData: true, subtree: true });
		});
		await saisirEtOuvrir(page, 0, 'xyzzy');
		await expect(ligne(page, 0).locator('.ortho-formes')).toBeVisible();
		await page.waitForTimeout(MARGE_MS);
		// Témoin : le remplissage fonctionne sur la ligne suivante.
		await saisirEtOuvrir(page, 1, 'belles');
		await attendreFormes(page, 1, ['beau', 'belle', 'beaux', 'belles']);
		await expect(statut(page)).toContainText('formes ajoutées');
		await attendreFormes(page, 0, ['', '', '', '']);
		await expect(ambigu(page, 0)).toBeHidden();
		const annonces = await page.evaluate(
			() => (window as unknown as { __annonces: string[] }).__annonces,
		);
		expect(annonces.filter((a) => /formes? (ajoutées?|reprises?)/.test(a))).toEqual([
			'4 formes ajoutées depuis le dictionnaire : vérifie-les.',
		]);
		expect(errors).toEqual([]);
	});

	test('critère 5 : « fin » ne remplit rien et le dit ; « livre » est rempli', async ({ page }) => {
		const errors = watchErrors(page);
		const texte =
			"Plusieurs mots différents s'écrivent « fin » : remplis toi-même les formes utiles.";
		await nouvelleListe(page);
		await saisirEtOuvrir(page, 0, 'fin');
		await expect(ambigu(page, 0)).toBeVisible();
		await expect(ambigu(page, 0)).toHaveText(texte);
		await expect(statut(page)).toHaveText(texte);
		await attendreFormes(page, 0, ['', '', '', '']);

		await saisirEtOuvrir(page, 1, 'livre');
		await attendreFormes(page, 1, ['livre', 'livre', 'livres', 'livres']);
		await expect(ambigu(page, 1)).toBeHidden();

		// La ligne d'ambiguïté ne survit pas au mot qui l'a produite.
		await motInput(page, 0).fill('fil');
		await expect(ambigu(page, 0)).toBeHidden();
		expect(errors).toEqual([]);
	});

	test('critère 8 (négatif) : un champ rempli à la main avant la recherche n’est pas remplacé', async ({
		page,
	}) => {
		const errors = watchErrors(page);
		await nouvelleListe(page);
		// Panneau ouvert sur une ligne SANS mot (aucune recherche), saisie à la main, puis refermé.
		await bascule(page, 0).click();
		await ligne(page, 0).locator('.ortho-f-fs').fill('jolie');
		await bascule(page, 0).click();
		await saisirEtOuvrir(page, 0, 'belles');
		await attendreFormes(page, 0, ['beau', 'jolie', 'beaux', 'belles']);
		await expect(statut(page)).toHaveText(
			'3 formes ajoutées depuis le dictionnaire : vérifie-les.',
		);
		expect(errors).toEqual([]);
	});

	test('critère 9 (négatif) : tout vider, refermer, rouvrir → les champs restent vides', async ({
		page,
	}) => {
		const errors = watchErrors(page);
		await nouvelleListe(page);
		await saisirEtOuvrir(page, 0, 'belles');
		await attendreFormes(page, 0, ['beau', 'belle', 'beaux', 'belles']); // témoin
		for (const champ of CHAMPS) await ligne(page, 0).locator(champ).fill('');
		await bascule(page, 0).click();
		await expect(ligne(page, 0).locator('.ortho-formes')).toBeHidden();
		await bascule(page, 0).click();
		await page.waitForTimeout(MARGE_MS); // un re-remplissage tardif serait le défaut recherché
		await attendreFormes(page, 0, ['', '', '', '']);
		expect(errors).toEqual([]);
	});

	test('critère 9 (négatif) : liste rouverte, refermer puis rouvrir ne complète pas ses vides', async ({
		page,
	}) => {
		const errors = watchErrors(page);
		await seedListe(page, [{ mot: 'chien', formes: { mascSing: 'chien', mascPlur: 'chiens' } }]);
		await horsDecembre(page);
		await gotoHash(page, 'ortho-edit-l1');
		await attendreFormes(page, 0, ['chien', '', 'chiens', '']);
		await bascule(page, 0).click(); // le panneau d'une ligne avec formes est ouvert d'emblée
		await bascule(page, 0).click();
		await page.waitForTimeout(MARGE_MS);
		await attendreFormes(page, 0, ['chien', '', 'chiens', '']);
		// Témoin : un mot changé relance la recherche, sur les seuls champs vides.
		await bascule(page, 0).click();
		await saisirEtOuvrir(page, 0, 'belles');
		await attendreFormes(page, 0, ['chien', 'belle', 'chiens', 'belles']);
		expect(errors).toEqual([]);
	});
});

/* Critère 7 côté écran. Quatre mots dont la seule transformation est irrégulière (pluriel en -x),
   absents de la banque native : 40 % de 8 questions = 3 exactement. */
const MOTS_PERSO = ['bijou', 'genou', 'caillou', 'hibou'];
const PERSO = new RegExp(`\\b(${MOTS_PERSO.join('|')})\\b`);
const CHOIX_MODE = 'mode-fr-accords-irreguliers';

async function ouvrirIrreguliers(page: Page, mode: 'saisie' | 'qcm'): Promise<void> {
	await seedListe(
		page,
		MOTS_PERSO.map((mot) => ({ mot, formes: { mascSing: mot, mascPlur: mot + 'x' } })),
	);
	await horsDecembre(page);
	await gotoHash(page, CHOIX_MODE);
	await page.locator(`.mode-btn[data-mode="${mode}"]`).click();
}

test.describe('leçon des irréguliers : mots des listes (#794)', () => {
	test('critère 7 (saisie) : la fiche de 8 questions en porte exactement 3 des listes', async ({
		page,
	}) => {
		const errors = watchErrors(page);
		await ouvrirIrreguliers(page, 'saisie');
		const champs = page.locator('.ans');
		await expect(champs).toHaveCount(8);
		const reponses = await champs.evaluateAll((els) =>
			els.map((e) => e.getAttribute('data-answer') ?? ''),
		);
		const perso = reponses.filter((r) => MOTS_PERSO.some((m) => r === m + 'x'));
		expect(perso, `réponses tirées : ${reponses.join(', ')}`).toHaveLength(3);
		expect(errors).toEqual([]);
	});

	test('critère 7 (QCM) : sur les 8 questions, exactement 3 portent sur des mots des listes', async ({
		page,
	}) => {
		const errors = watchErrors(page);
		await ouvrirIrreguliers(page, 'qcm');
		const enonces: string[] = [];
		for (let i = 0; i < 8; i++) {
			await expect(page.locator('#lqcmFeedback')).toBeHidden(); // question fraîche
			enonces.push((await page.locator('.sprint-q-qcm').innerText()).trim());
			await page.locator('#lqcmChoices .sprint-choice').first().click();
			await page.locator('#lqcmActions button').click();
		}
		// La série s'arrête bien à 8.
		await expect(page.locator('#lqcmChoices')).toHaveCount(0);
		const perso = enonces.filter((e) => PERSO.test(e));
		expect(perso, `énoncés tirés : ${enonces.join(' | ')}`).toHaveLength(3);
		expect(errors).toEqual([]);
	});
});
