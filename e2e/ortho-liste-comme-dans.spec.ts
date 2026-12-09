/* ============================================================
   Smoke e2e : « comme dans » proposé à la saisie, verbes il/ils par défaut (#793).
   Le numéro de chaque test renvoie au critère de l'issue. Écrit AVANT l'implémentation.
   Seed `e2e/ludaskia_ortho` posé SEULEMENT si absent : `addInitScript` rejoue à chaque
   chargement, et un re-seed écraserait ce que le test vient d'enregistrer.
   Mots natifs utilisés (src/data/francais/orthographe.ts, leçon CM1 « homophones ») :
   verre = « boire dans un verre », ver = « un ver de terre ».
   Les valeurs natives sont citées en dur : ce sont des données de l'appli, et c'est
   leur reprise par le formulaire qui est l'objet du test.
   ============================================================ */
import { test, expect, type Page, type Locator } from '@playwright/test';
import { watchErrors, gotoHash, horsDecembre, seedAideVue } from './helpers';

const KEY = 'e2e/ludaskia_ortho';
const NATIF_VERRE = 'boire dans un verre';
const NATIF_VER = 'un ver de terre';
// Leçon CM1 « homophones » : valeurs natives par mot (données de l'appli, citées en dur).
const NATIFS: Record<string, string> = {
	verre: NATIF_VERRE,
	ver: NATIF_VER,
	vert: 'un crayon vert',
	cou: 'tendre le cou',
	coup: 'donner un coup',
	cout: 'le cout du billet',
	signe: 'faire un signe de la main',
	cygne: 'le cygne sur le lac',
	chœur: 'chanter en chœur',
	cœur: 'le cœur qui bat',
	bal: 'aller au bal',
	balle: 'lancer la balle',
};
const LECON_NATIVE = 'fr-ortho-cm1-homophones';

interface MotSeed {
	mot: string;
	commeDans?: string;
	formes?: { mascSing?: string; femSing?: string; mascPlur?: string; femPlur?: string };
	origine?: 'liste' | 'predefini';
}
interface ListeSeed {
	id: string;
	label: string;
	mots: MotSeed[];
	verbes?: { kind: 'verbe'; infinitif: string; pronoms: number[]; temps: string[] }[];
}

function etat(listes: ListeSeed[]) {
	const banque: Record<string, unknown> = {};
	const motIdParForme: Record<string, string> = {};
	for (const l of listes)
		for (const m of l.mots) {
			const id = 'w-' + m.mot;
			banque[id] = {
				id,
				mot: m.mot,
				...(m.commeDans !== undefined ? { commeDans: m.commeDans } : {}),
				...(m.formes ? { formes: m.formes } : {}),
				entourage: [],
				atelierFait: true,
				validation: { motCache: false, tuiles: false, dictee: false },
				revision: { palier: 0, prochaineRevision: null, reussites: 0, dernierTest: null },
				origine: m.origine ?? 'liste',
			};
			motIdParForme[m.mot] = id;
		}
	return {
		banque,
		motIdParForme,
		listes: listes.map((l, i) => ({
			id: l.id,
			label: l.label,
			motIds: l.mots.map((m) => 'w-' + m.mot),
			...(l.verbes ? { verbes: l.verbes } : {}),
			createdAt: i + 1,
			updatedAt: i + 1,
		})),
	};
}

async function seed(page: Page, listes: ListeSeed[]): Promise<void> {
	await page.addInitScript(
		([k, s]) => {
			if (!localStorage.getItem(k)) localStorage.setItem(k, JSON.stringify(s));
		},
		[KEY, etat(listes)] as const,
	);
}

async function lireBanque(page: Page): Promise<Record<string, Record<string, unknown>>> {
	return page.evaluate((k) => JSON.parse(localStorage.getItem(k) ?? '{}').banque ?? {}, KEY);
}

async function enregistrer(page: Page): Promise<void> {
	await page.locator('#orthoSave').click();
	await expect(page.locator('.cat-rubrique').first()).toBeVisible();
}

const ligne = (page: Page, i: number) => page.locator('.ortho-row-wrap').nth(i);
const comme = (page: Page, i: number): Locator => ligne(page, i).locator('.ortho-comme');

async function nouvelleListe(page: Page): Promise<void> {
	await horsDecembre(page);
	await gotoHash(page, 'ortho-new');
	await page.locator('.ortho-mot').first().waitFor();
}

test.describe('formulaire des listes : « comme dans » proposé (#793)', () => {
	test('critère 1 : un mot connu du profil affiche son actuel, sans autre geste', async ({
		page,
	}) => {
		const errors = watchErrors(page);
		await seed(page, [
			{ id: 'la', label: 'A', mots: [{ mot: 'château', commeDans: 'le château fort' }] },
		]);
		await nouvelleListe(page);
		await page.locator('.ortho-mot').first().fill('château');
		await expect(comme(page, 0)).toHaveValue('le château fort');
		expect(errors).toEqual([]);
	});

	test('critère 2 : un mot natif inconnu du profil propose le « comme dans » natif', async ({
		page,
	}) => {
		const errors = watchErrors(page);
		await nouvelleListe(page);
		await page.locator('.ortho-mot').first().fill('verre');
		await expect(comme(page, 0)).toHaveValue(NATIF_VERRE);
		expect(errors).toEqual([]);
	});

	test('critère 3 : la correspondance ignore casse et espaces (« Verre »)', async ({ page }) => {
		const errors = watchErrors(page);
		await nouvelleListe(page);
		await page.locator('.ortho-mot').first().fill('  Verre ');
		await expect(comme(page, 0)).toHaveValue(NATIF_VERRE);
		expect(errors).toEqual([]);
	});

	test('critère 4 : un collage multi-lignes préremplit chaque ligne créée', async ({ page }) => {
		const errors = watchErrors(page);
		await seed(page, [
			{ id: 'la', label: 'A', mots: [{ mot: 'château', commeDans: 'le château fort' }] },
		]);
		await nouvelleListe(page);
		await page
			.locator('.ortho-mot')
			.first()
			.evaluate((el) => {
				const dt = new DataTransfer();
				dt.setData('text', 'château\nverre\nvert');
				el.dispatchEvent(
					new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true }),
				);
			});
		await expect(comme(page, 0)).toHaveValue('le château fort');
		await expect(comme(page, 1)).toHaveValue(NATIF_VERRE);
		await expect(comme(page, 2)).toHaveValue('un crayon vert');
		expect(errors).toEqual([]);
	});

	test('critère 9 : un verbe n’a que « il » et « ils » cochés', async ({ page }) => {
		const errors = watchErrors(page);
		await nouvelleListe(page);
		await page.locator('.ortho-mot').first().fill('manger');
		await page.locator('.ortho-verbe-suggest').first().click();
		const chips = page.locator('.ortho-verbe').first().locator('.ortho-chip-pronom');
		await expect(chips).toHaveCount(6);
		const presses = await chips.evaluateAll((els) =>
			els.map((e) => e.getAttribute('aria-pressed')),
		);
		// Indices 2 = « il », 5 = « ils » (ordre PRONOUNS, cf. critère 9 du brief).
		expect(presses).toEqual(['false', 'false', 'true', 'false', 'false', 'true']);
		expect(errors).toEqual([]);
	});

	test('critère 10 : un « comme dans » retouché n’est jamais remplacé par une proposition', async ({
		page,
	}) => {
		const errors = watchErrors(page);
		await nouvelleListe(page);
		const mot = page.locator('.ortho-mot').first();
		await mot.fill('verre');
		await expect(comme(page, 0)).toHaveValue(NATIF_VERRE);
		await comme(page, 0).fill('un verre bleu');
		await mot.fill('ver');
		await mot.fill('verre');
		await expect(comme(page, 0)).toHaveValue('un verre bleu');
		expect(errors).toEqual([]);
	});

	test('critère 10 : un « comme dans » tapé AVANT le mot n’est pas écrasé', async ({ page }) => {
		const errors = watchErrors(page);
		await nouvelleListe(page);
		await comme(page, 0).fill('mon exemple');
		await page.locator('.ortho-mot').first().fill('verre');
		await expect(comme(page, 0)).toHaveValue('mon exemple');
		expect(errors).toEqual([]);
	});

	test('critère 11 : une proposition non touchée suit le mot, « un ver de terre » ne reste pas sur « verre »', async ({
		page,
	}) => {
		const errors = watchErrors(page);
		await nouvelleListe(page);
		const mot = page.locator('.ortho-mot').first();
		await mot.fill('ver');
		await expect(comme(page, 0)).toHaveValue(NATIF_VER);
		await mot.fill('verre');
		await expect(comme(page, 0)).toHaveValue(NATIF_VERRE);
		await expect(comme(page, 0)).not.toHaveValue(/ver de terre/);
		// Mot sans proposition : le texte proposé précédent est vidé.
		await mot.fill('xyzzy');
		await expect(comme(page, 0)).toHaveValue('');
		expect(errors).toEqual([]);
	});
});

test.describe('formulaire des listes : vidage et non-régressions (#793)', () => {
	const LISTES_CHATEAU: ListeSeed[] = [
		{ id: 'la', label: 'Liste A', mots: [{ mot: 'château', commeDans: 'le château fort' }] },
		{
			id: 'lb',
			label: 'Liste B',
			mots: [{ mot: 'château', commeDans: 'le château fort' }, { mot: 'chat' }],
		},
	];

	test('critère 6 : vider le « comme dans » puis enregistrer le vide dans cette liste et les autres', async ({
		page,
	}) => {
		const errors = watchErrors(page);
		await seed(page, LISTES_CHATEAU);
		await horsDecembre(page);
		await gotoHash(page, 'ortho-edit-la');
		await expect(comme(page, 0)).toHaveValue('le château fort');
		await comme(page, 0).fill('');
		await enregistrer(page);

		await gotoHash(page, 'ortho-edit-la');
		await page.locator('.ortho-mot').first().waitFor();
		await expect(comme(page, 0)).toHaveValue('');
		await gotoHash(page, 'ortho-edit-lb');
		await page.locator('.ortho-mot').first().waitFor();
		await expect(ligne(page, 0).locator('.ortho-mot')).toHaveValue('château');
		await expect(comme(page, 0)).toHaveValue('');
		expect(errors).toEqual([]);
	});

	test('critère 13 : le défaut survit au vidage, une nouvelle liste le propose encore', async ({
		page,
	}) => {
		const errors = watchErrors(page);
		await seed(page, LISTES_CHATEAU);
		await horsDecembre(page);
		await gotoHash(page, 'ortho-edit-la');
		await comme(page, 0).fill('');
		await enregistrer(page);

		await gotoHash(page, 'ortho-new');
		await page.locator('.ortho-mot').first().waitFor();
		await page.locator('.ortho-mot').first().fill('château');
		await expect(comme(page, 0)).toHaveValue('le château fort');
		expect(errors).toEqual([]);
	});

	test('critère 7 : vider les quatre formes puis enregistrer les efface, dans toutes les listes', async ({
		page,
	}) => {
		const errors = watchErrors(page);
		const formes = { mascSing: 'grand', femSing: 'grande', mascPlur: 'grands', femPlur: 'grandes' };
		await seed(page, [
			{ id: 'la', label: 'Liste A', mots: [{ mot: 'grand', formes }] },
			{ id: 'lb', label: 'Liste B', mots: [{ mot: 'grand', formes }] },
		]);
		await horsDecembre(page);
		await gotoHash(page, 'ortho-edit-la');
		const r = ligne(page, 0);
		await expect(r.locator('.ortho-f-ms')).toHaveValue('grand');
		for (const c of ['.ortho-f-ms', '.ortho-f-fs', '.ortho-f-mp', '.ortho-f-fp'])
			await r.locator(c).fill('');
		await enregistrer(page);

		for (const id of ['la', 'lb']) {
			await gotoHash(page, 'ortho-edit-' + id);
			await page.locator('.ortho-mot').first().waitFor();
			for (const c of ['.ortho-f-ms', '.ortho-f-fs', '.ortho-f-mp', '.ortho-f-fp'])
				await expect(ligne(page, 0).locator(c)).toHaveValue('');
		}
		expect(errors).toEqual([]);
	});

	test('critère 15 : un verbe déjà réglé garde ses pronoms à la réouverture et à l’enregistrement', async ({
		page,
	}) => {
		const errors = watchErrors(page);
		await seed(page, [
			{
				id: 'lv',
				label: 'Verbes',
				mots: [],
				verbes: [{ kind: 'verbe', infinitif: 'manger', pronoms: [0, 2, 3], temps: ['present'] }],
			},
		]);
		await horsDecembre(page);
		await gotoHash(page, 'ortho-edit-lv');
		await page.locator('.ortho-verbe-resume').first().click();
		const chips = page.locator('.ortho-verbe').first().locator('.ortho-chip-pronom');
		const presses = await chips.evaluateAll((els) =>
			els.map((e) => e.getAttribute('aria-pressed')),
		);
		expect(presses).toEqual(['true', 'false', 'true', 'true', 'false', 'false']);
		await enregistrer(page);
		const pronoms = await page.evaluate(
			(k) => JSON.parse(localStorage.getItem(k) ?? '{}').listes[0].verbes[0].pronoms,
			KEY,
		);
		expect(pronoms).toEqual([0, 2, 3]);
		expect(errors).toEqual([]);
	});

	test('critère 16 : ouvrir puis enregistrer sans rien toucher ne change ni « comme dans » ni formes', async ({
		page,
	}) => {
		const errors = watchErrors(page);
		const formes = { mascSing: 'grand', femSing: 'grande', mascPlur: 'grands', femPlur: 'grandes' };
		await seed(page, [
			{
				id: 'la',
				label: 'Liste A',
				mots: [
					{ mot: 'château', commeDans: 'le château fort', formes },
					{ mot: 'verre', commeDans: '' }, // natif, actuel vidé : ne doit PAS être « réparé » à l'ouverture
					{ mot: 'chat' },
				],
			},
		]);
		await horsDecembre(page);
		const photo = (b: Record<string, Record<string, unknown>>) =>
			Object.values(b).map((m) => [m.mot, m.commeDans ?? '', JSON.stringify(m.formes ?? null)]);
		await gotoHash(page, 'ortho-edit-la');
		await page.locator('.ortho-mot').first().waitFor();
		const avant = photo(await lireBanque(page));
		await expect(comme(page, 1)).toHaveValue('');
		await enregistrer(page);
		expect(photo(await lireBanque(page))).toEqual(avant);
		expect(errors).toEqual([]);
	});

	test('non-régression : ajouter à une NOUVELLE liste un mot qui a des formes, sans ouvrir ✍️, les conserve', async ({
		page,
	}) => {
		const errors = watchErrors(page);
		const formes = { mascSing: 'grand', femSing: 'grande', mascPlur: 'grands', femPlur: 'grandes' };
		await seed(page, [{ id: 'la', label: 'Liste A', mots: [{ mot: 'grand', formes }] }]);
		await nouvelleListe(page);
		await page.locator('.ortho-mot').first().fill('grand');
		await page.locator('#orthoLabel').fill('Liste B');
		await enregistrer(page);
		const banque = await lireBanque(page);
		expect(banque['w-grand'].formes).toEqual(formes);
		expect(errors).toEqual([]);
	});
});

/* ------------------------------------------------------------
   Critère 8 : leçon NATIVE avec un actuel vidé. L'espion TTS enregistre le texte
   dicté (cf. ortho-atelier-ecouter.spec.ts). Les 12 mots de la leçon sont semés
   « vidés » : quel que soit le mot tiré (aléatoire), la phrase dictée doit être
   EXACTEMENT « <mot>. Comme dans : <valeur native de CE mot> » (table NATIFS).
   ------------------------------------------------------------ */
test('critère 8 : une leçon native dicte un mot dont l’actuel est vidé avec son « comme dans » natif', async ({
	page,
}) => {
	const errors = watchErrors(page);
	const mots = Object.keys(NATIFS).reverse();
	await seed(page, [
		{
			id: 'l-native-vide',
			label: 'natifs vidés',
			mots: mots.map((mot) => ({ mot, commeDans: '', origine: 'predefini' as const })),
		},
	]);
	await page.addInitScript(`(() => {
		const voix = { lang: 'fr-FR', name: 'Voix FR de test', localService: true, default: true, voiceURI: 'e2e-voix-fr' };
		window.__e2eSpoken = [];
		class FakeUtterance { constructor(t) { this.text = t; this.voice = null; this.lang = ''; this.rate = 1; } addEventListener() {} }
		window.SpeechSynthesisUtterance = FakeUtterance;
		const synth = window.speechSynthesis;
		synth.getVoices = () => [voix];
		synth.speak = (u) => { window.__e2eSpoken.push(u.text); };
	})();`);
	await seedAideVue(page);
	await horsDecembre(page);
	await gotoHash(page, 'ortho-mode-fr-ortho-cm1-homophones');
	await page.locator('.mode-btn[data-mode="dictee"]').click();
	await page.locator('#btnEcouter').click();
	const dits = await page.evaluate(
		() => (window as unknown as { __e2eSpoken: string[] }).__e2eSpoken,
	);
	const dernier = dits[dits.length - 1] ?? '';
	expect(dernier).toMatch(/Comme dans : \S/);
	const mot = dernier.split('. Comme dans : ')[0];
	expect(Object.keys(NATIFS)).toContain(mot);
	expect(dernier).toBe(`${mot}. Comme dans : ${NATIFS[mot]}`);
	expect(errors).toEqual([]);
});

/* ------------------------------------------------------------
   Retours de relecture : annonce (R1), relecture native (R2), ligne chargée (R3).
   Les chaînes de #orthoStatut sont l'objet du test (région live lue par un lecteur
   d'écran, libellés actés au brief de relecture).
   ------------------------------------------------------------ */
test.describe('annonce de la proposition (R1, a11y)', () => {
	const statut = (page: Page) => page.locator('#orthoStatut');

	test('R1 : une proposition posée est annoncée dans la région status, le focus reste dans « Mot »', async ({
		page,
	}) => {
		const errors = watchErrors(page);
		await nouvelleListe(page);
		await expect(statut(page)).toHaveAttribute('role', 'status');
		const mot = page.locator('.ortho-mot').first();
		await mot.click();
		await mot.fill('verre');
		await expect(statut(page)).toHaveText('Comme dans proposé : ' + NATIF_VERRE);
		await expect(mot).toBeFocused();
		expect(errors).toEqual([]);
	});

	test('R1 : une proposition non retouchée retirée (mot sans proposition) est annoncée', async ({
		page,
	}) => {
		const errors = watchErrors(page);
		await nouvelleListe(page);
		const mot = page.locator('.ortho-mot').first();
		await mot.click();
		await mot.fill('ver');
		await expect(statut(page)).toHaveText('Comme dans proposé : ' + NATIF_VER);
		await mot.fill('xyzzy');
		await expect(statut(page)).toHaveText('Proposition retirée');
		await expect(mot).toBeFocused();
		expect(errors).toEqual([]);
	});

	test('R1 : un collage de plusieurs mots à proposition annonce leur nombre', async ({ page }) => {
		const errors = watchErrors(page);
		await nouvelleListe(page);
		const mot = page.locator('.ortho-mot').first();
		await mot.click();
		await mot.evaluate((el) => {
			const dt = new DataTransfer();
			dt.setData('text', 'verre\nver\nvert');
			el.dispatchEvent(
				new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true }),
			);
		});
		await expect(statut(page)).toHaveText('3 exemples proposés');
		expect(errors).toEqual([]);
	});
});

test.describe('relecture d’une leçon (R2)', () => {
	test('R2 : la carte d’un mot natif à actuel vidé affiche sa valeur native', async ({ page }) => {
		const errors = watchErrors(page);
		await seed(page, [
			{
				id: 'l-native-vide',
				label: 'natifs vidés',
				mots: [{ mot: 'verre', commeDans: '', origine: 'predefini' }],
			},
		]);
		await horsDecembre(page);
		await gotoHash(page, 'ortho-revoir-' + LECON_NATIVE);
		const carte = page.locator('.relecture-carte', { hasText: 'verre' });
		await expect(carte).toBeVisible();
		await expect(carte.locator('.relecture-comme')).toContainText(NATIF_VERRE);
		expect(errors).toEqual([]);
	});

	test('R2 (négatif) : une liste du parent à actuel vidé n’affiche pas de « comme dans »', async ({
		page,
	}) => {
		const errors = watchErrors(page);
		await seed(page, [{ id: 'lp', label: 'Parent', mots: [{ mot: 'verre', commeDans: '' }] }]);
		await horsDecembre(page);
		await gotoHash(page, 'ortho-revoir-lp');
		await expect(page.locator('.relecture-carte', { hasText: 'verre' })).toBeVisible();
		await expect(page.locator('.relecture-comme')).toHaveCount(0);
		expect(errors).toEqual([]);
	});
});

test('R3 : ligne chargée « verre », mot changé en « table » sans proposition, le champ est vidé', async ({
	page,
}) => {
	const errors = watchErrors(page);
	await seed(page, [{ id: 'la', label: 'A', mots: [{ mot: 'verre', commeDans: NATIF_VERRE }] }]);
	await horsDecembre(page);
	await gotoHash(page, 'ortho-edit-la');
	await expect(comme(page, 0)).toHaveValue(NATIF_VERRE);
	await ligne(page, 0).locator('.ortho-mot').fill('table');
	await expect(comme(page, 0)).toHaveValue('');
	expect(errors).toEqual([]);
});

/* ------------------------------------------------------------
   #719 × #793 : #793 n'envoie plus en écriture les formes NON retouchées, mais le prompt
   et le bilan « mots absents » décrivent la liste telle qu'elle est à l'écran : les
   formes chargées depuis la banque doivent y figurer, retouchées ou non.
   La contrainte « seulement sous l'une de ces formes » est citée en entier : c'est le
   format du prompt (dictee-prompt.ts) qui fait l'objet du test.
   ------------------------------------------------------------ */
test.describe('#719 × #793 : formes chargées et non retouchées, côté lecture', () => {
	const FORMES_VERT = {
		mascSing: 'vert',
		femSing: 'verte',
		mascPlur: 'verts',
		femPlur: 'vertes',
	};
	const LISTE_VERT: ListeSeed[] = [
		{
			id: 'lv',
			label: 'Couleurs',
			mots: [{ mot: 'vert', formes: FORMES_VERT }, { mot: 'chat' }],
		},
	];

	test('#719 × #793 : formes chargées non retouchées, le prompt de la liste porte les quatre formes', async ({
		page,
	}) => {
		const errors = watchErrors(page);
		await seed(page, LISTE_VERT);
		await horsDecembre(page);
		await gotoHash(page, 'ortho-edit-lv');
		await expect(ligne(page, 0).locator('.ortho-f-fp')).toHaveValue('vertes');
		await page.locator('#orthoPrompt > summary').click();
		await expect(page.locator('#orthoPromptCorps')).toContainText(
			"seulement sous l'une de ces formes : vert, verte, verts, vertes",
		);
		expect(errors).toEqual([]);
	});

	test('#719 × #793 : texte avec seulement « vertes », aucune alerte n’annonce « vert » absent, formes intactes', async ({
		page,
	}) => {
		const errors = watchErrors(page);
		await seed(page, LISTE_VERT);
		await horsDecembre(page);
		await gotoHash(page, 'ortho-edit-lv');
		await expect(ligne(page, 0).locator('.ortho-f-fp')).toHaveValue('vertes');
		await page.locator('#orthoTexte').fill('Le chat regarde les pommes vertes.');
		await enregistrer(page);
		// L'overlay d'`uiAlert` est le seul `.modal-overlay` sans id (les statiques en ont un).
		await expect(page.locator('.modal-overlay:not([id])')).toHaveCount(0);
		const banque = await lireBanque(page);
		expect(banque['w-vert'].formes).toEqual(FORMES_VERT);
		expect(errors).toEqual([]);
	});
});
