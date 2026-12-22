/* ============================================================
   Smoke e2e : alerte « mot absent du dictionnaire » dans le formulaire des listes (#798).
   Le numéro de chaque test renvoie au critère GELÉ de l'issue. Écrit AVANT l'implémentation.
   Contrat DOM : `.ortho-note-dico` dans le `.ortho-row-wrap` (champ « Mot ») ou dans le
   `label.ortho-forme` (champ ✍️) ; `aria-describedby` du champ → id de la note ; vérification
   au blur ; annonce par `#orthoStatut`. Le TEXTE de la note et de l'annonce n'est pas figé :
   on exige qu'il nomme le mot, pas une formulation.
   Négatifs : un « aucune note » ne prouve rien tant que la vérification n'a pas eu lieu. Chaque
   négatif pose donc un TÉMOIN POSITIF (une ligne « ecole » dont la note apparaît) AVANT d'affirmer
   l'absence de note ailleurs.
   Seed `e2e/ludaskia_ortho` posé SEULEMENT si absent (cf. ortho-liste-comme-dans.spec.ts).
   ============================================================ */
import { test, expect, type Page, type Locator } from '@playwright/test';
import { watchErrors, gotoHash, horsDecembre } from './helpers';

const KEY = 'e2e/ludaskia_ortho';
// Marge au-delà de DELAI_ANNONCE (350 ms, src/ui/annonce.ts) pour affirmer qu'une annonce n'a PAS eu lieu.
const MARGE_ANNONCE_MS = 700;

const ligne = (page: Page, i: number): Locator => page.locator('.ortho-row-wrap').nth(i);
const motInput = (page: Page, i: number): Locator => ligne(page, i).locator('.ortho-mot');
const noteMot = (page: Page, i: number): Locator =>
	ligne(page, i).locator(':scope > .ortho-note-dico');
const statut = (page: Page): Locator => page.locator('#orthoStatut');

async function nouvelleListe(page: Page): Promise<void> {
	await horsDecembre(page);
	await gotoHash(page, 'ortho-new');
	await page.locator('.ortho-mot').first().waitFor();
}

/** Geste réel : taper le mot dans la ligne `i` puis quitter le champ par Tab. */
async function saisir(page: Page, i: number, mot: string): Promise<void> {
	await motInput(page, i).fill(mot);
	await motInput(page, i).press('Tab');
}

/** Témoin positif : « ecole » sur la ligne `i` doit produire sa note (preuve que la vérif a tourné). */
async function temoin(page: Page, i: number): Promise<void> {
	await saisir(page, i, 'ecole');
	await expect(noteMot(page, i)).toBeVisible();
}

async function seedListe(page: Page, mots: string[]): Promise<void> {
	const banque: Record<string, unknown> = {};
	for (const mot of mots) {
		const id = 'w-' + mot;
		banque[id] = {
			id,
			mot,
			entourage: [],
			atelierFait: true,
			validation: { motCache: false, tuiles: false, dictee: false },
			revision: { palier: 0, prochaineRevision: null, reussites: 0, dernierTest: null },
			origine: 'liste',
		};
	}
	const etat = {
		banque,
		motIdParForme: Object.fromEntries(mots.map((m) => [m, 'w-' + m])),
		listes: [
			{ id: 'l1', label: 'Liste 1', motIds: mots.map((m) => 'w-' + m), createdAt: 1, updatedAt: 1 },
		],
	};
	await page.addInitScript(
		([k, s]) => {
			if (!localStorage.getItem(k)) localStorage.setItem(k, JSON.stringify(s));
		},
		[KEY, etat] as const,
	);
}

test.describe('formulaire des listes : alerte mot absent du dictionnaire (#798)', () => {
	test('critère 1 : « ecole » dans « Mot » puis Tab → note qui nomme le mot', async ({ page }) => {
		const errors = watchErrors(page);
		await nouvelleListe(page);
		await saisir(page, 0, 'ecole');
		await expect(noteMot(page, 0)).toBeVisible();
		await expect(noteMot(page, 0)).toContainText('ecole');
		expect(errors).toEqual([]);
	});

	test('critère 1 : « ecole » dans un champ de formes ✍️ puis Tab → note dans ce champ', async ({
		page,
	}) => {
		const errors = watchErrors(page);
		await nouvelleListe(page);
		await saisir(page, 0, 'chat');
		await ligne(page, 0).locator('.ortho-formes-toggle').click();
		const champ = ligne(page, 0).locator('.ortho-f-ms');
		await champ.fill('ecole');
		await champ.press('Tab');
		const note = ligne(page, 0)
			.locator('label.ortho-forme', { has: page.locator('.ortho-f-ms') })
			.locator('.ortho-note-dico');
		await expect(note).toBeVisible();
		await expect(note).toContainText('ecole');
		// Garde-fou a11y : la note DÉCRIT le champ, elle n'entre pas dans son NOM (si l'aria-label
		// disparaissait, le texte de la note deviendrait le nom). Le nom « Masculin singulier » est
		// ici l'objet du test, d'où la chaîne exacte.
		const nomme = ligne(page, 0).getByRole('textbox', { name: 'Masculin singulier', exact: true });
		await expect(nomme).toHaveCount(1);
		await expect(nomme).toHaveAccessibleDescription(/ecole/);
		expect(errors).toEqual([]);
	});

	test('critère 1 (mise en page) : la note d’un mot très long ne déborde pas du panneau ✍️', async ({
		page,
	}) => {
		const errors = watchErrors(page);
		await nouvelleListe(page);
		await saisir(page, 0, 'chat');
		await ligne(page, 0).locator('.ortho-formes-toggle').click();
		const long = 'a'.repeat(60);
		const champ = ligne(page, 0).locator('.ortho-f-ms');
		await champ.fill(long);
		await champ.press('Tab');
		const label = ligne(page, 0).locator('label.ortho-forme', { has: page.locator('.ortho-f-ms') });
		const note = label.locator('.ortho-note-dico');
		await expect(note).toBeVisible();
		const boites = await page.evaluate(() => {
			const n = document.querySelector('.ortho-f-ms')!.closest('label')!;
			const note = n.querySelector('.ortho-note-dico')!.getBoundingClientRect();
			const lab = n.getBoundingClientRect();
			const pan = n.closest('.ortho-formes')!.getBoundingClientRect();
			const doc = document.documentElement;
			return {
				noteDroite: note.right,
				labelDroite: lab.right,
				panneauDroite: pan.right,
				pageDeborde: doc.scrollWidth > doc.clientWidth,
			};
		});
		expect(boites.noteDroite).toBeLessThanOrEqual(boites.labelDroite + 1);
		expect(boites.labelDroite).toBeLessThanOrEqual(boites.panneauDroite + 1);
		expect(boites.pageDeborde).toBe(false);
		expect(errors).toEqual([]);
	});

	test("critère 2 : « coeur » produit une note, « aujourd'hui » non", async ({ page }) => {
		const errors = watchErrors(page);
		await nouvelleListe(page);
		await saisir(page, 0, "aujourd'hui");
		await temoin(page, 1); // la vérification a tourné : l'absence de note sur la ligne 0 est probante
		await expect(noteMot(page, 0)).not.toBeVisible();
		await saisir(page, 2, 'coeur');
		await expect(noteMot(page, 2)).toBeVisible();
		await expect(noteMot(page, 2)).toContainText('coeur');
		expect(errors).toEqual([]);
	});

	test('critère 3 (négatif) : des mots justes de formes variées ne produisent aucune note', async ({
		page,
	}) => {
		const errors = watchErrors(page);
		await nouvelleListe(page);
		await saisir(page, 0, 'mangeait');
		await saisir(page, 1, 'vertes');
		await saisir(page, 2, 'ognon');
		await temoin(page, 3);
		for (const i of [0, 1, 2]) await expect(noteMot(page, i)).not.toBeVisible();
		expect(errors).toEqual([]);
	});

	test('critère 5 (négatif) : un mot à majuscule initiale (« Tim ») ne produit aucune note', async ({
		page,
	}) => {
		const errors = watchErrors(page);
		await nouvelleListe(page);
		await saisir(page, 0, 'Tim');
		await temoin(page, 1);
		await expect(noteMot(page, 0)).not.toBeVisible();
		expect(errors).toEqual([]);
	});

	test('critère 6 (négatif) : la note ne bloque rien, la liste s’enregistre avec « ecole » tel quel', async ({
		page,
	}) => {
		const errors = watchErrors(page);
		await nouvelleListe(page);
		await page.locator('#orthoLabel').fill('Ma liste');
		await saisir(page, 0, 'ecole');
		await expect(noteMot(page, 0)).toBeVisible();
		await page.locator('#orthoSave').click();
		await expect(page.locator('.cat-rubrique').first()).toBeVisible();
		const mots = await page.evaluate((k) => {
			const b = JSON.parse(localStorage.getItem(k) ?? '{}').banque ?? {};
			return Object.values(b).map((m) => (m as { mot: string }).mot);
		}, KEY);
		expect(mots).toContain('ecole');
		expect(errors).toEqual([]);
	});

	test('critère 7 : corriger en « école », ou vider le champ, retire la note et le lien', async ({
		page,
	}) => {
		const errors = watchErrors(page);
		await nouvelleListe(page);
		await saisir(page, 0, 'ecole');
		await expect(noteMot(page, 0)).toBeVisible();
		await motInput(page, 0).fill('école');
		await motInput(page, 0).press('Tab');
		await expect(noteMot(page, 0)).not.toBeVisible();
		await expect(motInput(page, 0)).not.toHaveAttribute('aria-describedby', /.+/);

		await saisir(page, 0, 'ecole');
		await expect(noteMot(page, 0)).toBeVisible();
		await saisir(page, 0, '');
		await expect(noteMot(page, 0)).not.toBeVisible();
		expect(errors).toEqual([]);
	});

	test('critère 8 : rouvrir une liste enregistrée avec « ecole » → note sans geste, sans annonce', async ({
		page,
	}) => {
		const errors = watchErrors(page);
		await seedListe(page, ['ecole', 'chat']);
		await horsDecembre(page);
		await gotoHash(page, 'ortho-edit-l1');
		await expect(motInput(page, 0)).toHaveValue('ecole');
		await expect(noteMot(page, 0)).toBeVisible();
		await expect(noteMot(page, 0)).toContainText('ecole');
		await expect(noteMot(page, 1)).not.toBeVisible();
		// Laisse passer le délai d'annonce : une annonce tardive serait le défaut recherché.
		await page.waitForTimeout(MARGE_ANNONCE_MS);
		await expect(statut(page)).toHaveText('');
		expect(errors).toEqual([]);
	});

	test('critère 9 : annonce nommant le mot, focus là où Tab l’a mis, note reliée au champ', async ({
		page,
	}) => {
		const errors = watchErrors(page);
		await nouvelleListe(page);
		await saisir(page, 0, 'ecole');
		await expect(noteMot(page, 0)).toBeVisible();
		await expect(statut(page)).toContainText('ecole');
		await expect(ligne(page, 0).locator('.ortho-comme')).toBeFocused();
		const id = await noteMot(page, 0).getAttribute('id');
		expect(id).toBeTruthy();
		const decrit = (await motInput(page, 0).getAttribute('aria-describedby')) ?? '';
		expect(decrit.split(/\s+/)).toContain(id);
		expect(errors).toEqual([]);
	});

	test('critère 10 : une liste collée de 20 mots (2 fautifs) → UNE annonce qui compte et nomme les 2', async ({
		page,
	}) => {
		const errors = watchErrors(page);
		await nouvelleListe(page);
		const mots = [
			'chat',
			'maison',
			'ecole',
			'arbre',
			'fleur',
			'soleil',
			'lune',
			'table',
			'chaise',
			'livre',
			'porte',
			'fenêtre',
			'jardin',
			'oiseau',
			'rivière',
			'coeur',
			'montagne',
			'nuage',
			'pluie',
			'neige',
		];
		// Observe les écritures non vides de la zone d'annonce : combien d'annonces ?
		await page.evaluate(() => {
			const w = window as unknown as { __annonces: string[] };
			w.__annonces = [];
			const el = document.querySelector('#orthoStatut') as HTMLElement;
			new MutationObserver(() => {
				if (el.textContent) w.__annonces.push(el.textContent);
			}).observe(el, { childList: true, characterData: true, subtree: true });
		});
		await motInput(page, 0).evaluate((el, texte) => {
			const dt = new DataTransfer();
			dt.setData('text', texte);
			el.dispatchEvent(
				new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true }),
			);
		}, mots.join('\n'));
		await expect(noteMot(page, 2)).toBeVisible();
		await expect(noteMot(page, 15)).toBeVisible();
		await expect(page.locator('.ortho-note-dico:visible')).toHaveCount(2);
		await expect(statut(page)).toContainText('ecole');
		await expect(statut(page)).toContainText('coeur');
		await expect(statut(page)).toContainText(/\b2\b|deux/i);
		await page.waitForTimeout(MARGE_ANNONCE_MS); // une 2e annonce tardive serait le défaut recherché
		const annonces = await page.evaluate(
			() => (window as unknown as { __annonces: string[] }).__annonces,
		);
		expect(annonces).toHaveLength(1);
		expect(errors).toEqual([]);
	});

	test('critère 11 : « ecole » + Tab charge un seul fichier du dictionnaire', async ({ page }) => {
		const errors = watchErrors(page);
		const requetes = new Set<string>();
		page.on('request', (r) => {
			if (/lexique-\d+/.test(r.url())) requetes.add(r.url());
		});
		await nouvelleListe(page);
		expect(requetes.size).toBe(0); // porte gardée par #662 : formulaire vide = rien
		await saisir(page, 0, 'ecole');
		await expect(noteMot(page, 0)).toBeVisible();
		expect(requetes.size).toBe(1);
		expect(errors).toEqual([]);
	});

	test('critère 12 (négatif) : dictionnaire injoignable → aucune note, aucune erreur', async ({
		page,
	}) => {
		const errors = watchErrors(page);
		await page.route(/lexique-\d+/, (r) => r.abort());
		const echecs: string[] = [];
		page.on('requestfailed', (r) => {
			if (/lexique-\d+/.test(r.url())) echecs.push(r.url());
		});
		await nouvelleListe(page);
		await saisir(page, 0, 'ecole');
		// Synchronisation : la vérification a bien tenté de charger, et a échoué.
		await expect.poll(() => echecs.length).toBeGreaterThan(0);
		await page.waitForTimeout(MARGE_ANNONCE_MS); // laisse l'éventuelle note (fausse) apparaître
		await expect(noteMot(page, 0)).not.toBeVisible();
		await expect(statut(page)).toHaveText('');
		expect(errors).toEqual([]);
	});

	test('critères 7 + 12 : après un échec de chargement, retaper « ecole » fait revenir la note', async ({
		page,
	}) => {
		const errors = watchErrors(page);
		const fichiers = new Set<string>();
		const echecs: string[] = [];
		page.on('request', (r) => {
			if (/lexique-\d+/.test(r.url())) fichiers.add(r.url());
		});
		page.on('requestfailed', (r) => {
			if (/lexique-\d+/.test(r.url())) echecs.push(r.url());
		});
		await nouvelleListe(page);
		await saisir(page, 0, 'ecole');
		await expect(noteMot(page, 0)).toBeVisible();
		const dejaCharges = new Set(fichiers);

		// Le dictionnaire devient injoignable, sur un mot qui tombe dans un AUTRE fichier que « ecole »
		// (le fichier d'« ecole » est en mémoire : il ne repasserait pas par le réseau).
		await page.route(/lexique-\d+/, (r) => r.abort());
		await saisir(page, 0, 'zzzx');
		await expect.poll(() => echecs.length).toBeGreaterThan(0);
		expect(dejaCharges.has(echecs[0])).toBe(false); // l'abort a bien visé un autre fichier
		await expect(noteMot(page, 0)).not.toBeVisible(); // critère 12 : échec = pas de note

		// Il redevient joignable : retaper « ecole » doit refaire la vérification.
		await page.unroute(/lexique-\d+/);
		await saisir(page, 0, 'ecole');
		await expect(noteMot(page, 0)).toBeVisible();
		await expect(noteMot(page, 0)).toContainText('ecole');
		expect(errors).toEqual([]);
	});
});
