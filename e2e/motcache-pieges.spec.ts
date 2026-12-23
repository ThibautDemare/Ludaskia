/* ============================================================
   « Je regarde puis j'écris » : retoucher ses pièges avant de cacher le mot (#817).
   Tests écrits depuis les critères 1 à 11 de l'issue (avant l'implémentation, puis complétés
   à la relecture).
   Depuis l'écran du mot, `#btnPieges` ouvre l'atelier puis ramène au même mot.
   Les libellés et la consigne cités au mot près sont ceux de l'issue : ce sont
   eux l'objet du test.
   ============================================================ */
import { test, expect } from '@playwright/test';
import type { Page } from '@playwright/test';
import { watchErrors, gotoHash, seedAideVue, horsDecembre } from './helpers';
import { STUB_SANS_VOIX, STUB_VOIX_FR } from './journal-couverture';
import { scanA11y } from './axe';

const LISTE = 'l-e2e-pieges';
const HASH_CHOIX = 'ortho-mode-' + LISTE;
const CONSIGNE_DETOUR = 'Surligne les pièges, puis reviens à ton mot.';
const QUESTION_VIDE = 'Tu veux continuer sans rien entourer ?';

interface Entourage {
	debut: number;
	fin: number;
	couleur: number;
}
interface Mot {
	id: string;
	mot: string;
	entourage?: Entourage[];
	contexte?: { avant: string; apres: string };
	due?: boolean;
	atelierFait?: boolean;
}

const unPiege: Entourage[] = [{ debut: 2, fin: 4, couleur: 1 }];
const BONJOUR: Mot = { id: 'w1', mot: 'bonjour', entourage: unPiege };

/* `tuiles` déjà validé : la marche due est le mot caché, en parcours complet comme en
   révision. */
function banqueDe(mots: Mot[]) {
	return Object.fromEntries(
		mots.map((m) => [
			m.id,
			{
				id: m.id,
				mot: m.mot,
				...(m.contexte ? { contexte: m.contexte } : {}),
				entourage: m.entourage ?? [],
				atelierFait: m.atelierFait ?? true,
				validation: { tuiles: true, motCache: false, dictee: false },
				revision: m.due
					? { palier: 2, prochaineRevision: 1, reussites: 2, dernierTest: 1 }
					: { palier: 0, prochaineRevision: null, reussites: 0, dernierTest: null },
				origine: m.contexte ? 'verbe' : 'liste',
			},
		]),
	);
}

function etat(mots: Mot[], verbes?: unknown[]) {
	const classiques = mots.filter((m) => !m.contexte);
	return {
		banque: banqueDe(mots),
		listes: [
			{
				id: LISTE,
				label: 'Test pièges',
				motIds: classiques.map((m) => m.id),
				...(verbes ? { verbes } : {}),
				createdAt: 1,
				updatedAt: 1,
			},
		],
		motIdParForme: Object.fromEntries(classiques.map((m) => [m.mot, m.id])),
	};
}

/* Semé UNE fois : un rechargement doit relire ce que l'appli a écrit, pas le seed. */
async function semer(page: Page, ortho: unknown): Promise<void> {
	await page.addInitScript((s) => {
		if (!localStorage.getItem('e2e/ludaskia_ortho')) {
			localStorage.setItem('e2e/ludaskia_ortho', JSON.stringify(s));
		}
	}, ortho);
}

async function ouvrirMot(page: Page, mode: 'cible' | 'complet' = 'cible'): Promise<void> {
	await gotoHash(page, HASH_CHOIX);
	await page
		.locator(mode === 'cible' ? '.mode-btn[data-mode="motCache"]' : '.mode-btn.recommended')
		.click();
	await expect(page.locator('#motAffiche')).toBeVisible();
}

const bouton = (page: Page) => page.locator('#btnPieges');
const lettre = (page: Page, i: number) =>
	page.locator(`#atelierMot .atelier-lettre[data-i="${i}"]`);
const motLu = async (page: Page) => (await page.locator('#motAffiche').textContent())!.trim();

async function versAtelier(page: Page): Promise<void> {
	await bouton(page).click();
	await expect(page.locator('#atelierMot')).toBeVisible();
}

async function revenir(page: Page): Promise<void> {
	await page.locator('#btnAtelierDone').click();
	await expect(page.locator('#atelierMot')).toHaveCount(0);
	await expect(page.locator('#motAffiche')).toBeVisible();
}

async function entouragesStockes(page: Page, id: string): Promise<[number, number][]> {
	return page.evaluate((wid) => {
		const o = JSON.parse(localStorage.getItem('e2e/ludaskia_ortho')!);
		return (o.banque[wid].entourage as { debut: number; fin: number }[])
			.map((e) => [e.debut, e.fin] as [number, number])
			.sort((a, b) => a[0] - b[0]);
	}, id);
}

/* Toutes les clés `ludaskia_`, profil compris. Deux retraits seulement :
   - `entourage` du mot retouché, seul effet autorisé du détour ;
   - `updatedAt` des profils : horodatage que TOUTE écriture d'une donnée de profil pose
     (hook `onDataWrite`), donc la sauvegarde légitime des surlignages aussi. */
async function instantane(page: Page, motId: string): Promise<Record<string, unknown>> {
	return page.evaluate((wid) => {
		const out: Record<string, unknown> = {};
		for (const k of Object.keys(localStorage).sort()) {
			if (!k.includes('ludaskia_')) continue;
			const v = JSON.parse(localStorage.getItem(k)!);
			if (k === 'e2e/ludaskia_ortho') delete v.banque[wid].entourage;
			if (k === 'ludaskia_profiles') {
				for (const p of v.list) delete p.updatedAt;
			}
			out[k] = v;
		}
		return out;
	}, motId);
}

/* Toutes les clés `ludaskia_` telles qu'écrites, sans aucun retrait : ce qu'un détour SANS
   retouche doit laisser intact, `updatedAt` des profils compris. */
async function stockageBrut(page: Page): Promise<Record<string, string>> {
	return page.evaluate(() =>
		Object.fromEntries(
			Object.keys(localStorage)
				.filter((k) => k.includes('ludaskia_'))
				.sort()
				.map((k) => [k, localStorage.getItem(k)!]),
		),
	);
}

async function visiterSansRetoucher(page: Page): Promise<void> {
	const avant = await stockageBrut(page);
	await versAtelier(page);
	await revenir(page);
	expect(await stockageBrut(page), 'détour sans retouche : rien ne doit être écrit').toEqual(avant);
}

/* Marges (px) entre le mot et la zone de contenu de la carte de révision, padding déduit.
   Négative = le mot dépasse de ce côté. */
async function margesDansCarte(page: Page, mot: string) {
	return page.evaluate((sel) => {
		const carte = document.querySelector('#revStage')!;
		const c = carte.getBoundingClientRect();
		const s = getComputedStyle(carte);
		const m = document.querySelector(sel)!.getBoundingClientRect();
		const gauche = c.left + parseFloat(s.borderLeftWidth) + parseFloat(s.paddingLeft);
		const droite = c.right - parseFloat(s.borderRightWidth) - parseFloat(s.paddingRight);
		const d = document.documentElement;
		const arrondi = (n: number) => Math.round(n * 10) / 10;
		return {
			mot: arrondi(m.width),
			contenu: arrondi(droite - gauche),
			margeGauche: arrondi(m.left - gauche),
			margeDroite: arrondi(droite - m.right),
			debordementPage: d.scrollWidth - d.clientWidth,
		};
	}, mot);
}

async function attendreDansCarte(page: Page, mot: string, ecran: string): Promise<void> {
	const m = await margesDansCarte(page, mot);
	console.log(`révision 320 px, ${ecran} : ${JSON.stringify(m)}`);
	// `soft` : les trois écrans sont mesurés même quand le premier est rouge.
	expect.soft(m.debordementPage, `${ecran} : débordement de page`).toBeLessThanOrEqual(0);
	expect.soft(m.margeGauche, `${ecran} : mot hors carte à gauche`).toBeGreaterThanOrEqual(-0.5);
	expect.soft(m.margeDroite, `${ecran} : mot hors carte à droite`).toBeGreaterThanOrEqual(-0.5);
}

/* Chaque rectangle encadre ses lettres (marge de 6 px de l'atelier, tolérance 2 px pour
   l'arrondi des offsets). Rejoué par `toPass` : le retracé suit la mise en page. */
async function attendreCales(page: Page, plages: [number, number][]): Promise<void> {
	await expect(page.locator('#motSvg rect')).toHaveCount(plages.length);
	await expect(async () => {
		const ecarts = await page.evaluate((ps) => {
			const spans = [...document.querySelectorAll('#motAffiche .atelier-lettre')];
			const rects = [...document.querySelectorAll('#motSvg rect')]
				.map((r) => r.getBoundingClientRect())
				.sort((a, b) => a.left - b.left);
			return ps.flatMap(([debut, fin], i) => {
				const a = spans[debut].getBoundingClientRect();
				const b = spans[fin].getBoundingClientRect();
				const r = rects[i];
				return [r.left - (a.left - 6), r.right - (b.right + 6), r.top - (a.top - 6)].map(Math.abs);
			});
		}, plages);
		expect(Math.max(...ecarts)).toBeLessThanOrEqual(2);
	}).toPass({ timeout: 3000 });
}

const debordement = (page: Page) =>
	page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

test.beforeEach(async ({ page }) => {
	await horsDecembre(page);
	await seedAideVue(page);
	// Chromium sous Windows expose les voix du système : sans stub, le rendu dépend du poste.
	await page.addInitScript(STUB_SANS_VOIX);
});

test('critères 1 et 2 : le bouton des pièges est entre le mot et « Cacher », secondaire ; Entrée cache toujours', async ({
	page,
}) => {
	const errors = watchErrors(page);
	await semer(page, etat([BONJOUR]));
	await ouvrirMot(page);

	await expect(bouton(page)).toBeVisible();
	await expect(bouton(page)).toContainText('Changer mes pièges');
	const cacher = page.locator('#btnCacher');
	await expect(cacher).toBeFocused();

	const stage = (await page.locator('#motStage').boundingBox())!;
	const b = (await bouton(page).boundingBox())!;
	const c = (await cacher.boundingBox())!;
	expect(b.y).toBeGreaterThanOrEqual(stage.y + stage.height);
	expect(b.height).toBeGreaterThanOrEqual(48);
	expect(c.y - (b.y + b.height)).toBeGreaterThanOrEqual(16);

	const fond = (el: Element) => {
		const s = getComputedStyle(el);
		return s.backgroundColor + ' ' + s.backgroundImage;
	};
	await expect(bouton(page)).not.toHaveClass(/\bbtn-primary\b/);
	expect(await bouton(page).evaluate(fond)).not.toBe(await cacher.evaluate(fond));

	// Au retour aussi, Entrée fait une seule chose : cacher le mot.
	await versAtelier(page);
	await revenir(page);
	await expect(cacher).toBeFocused();
	await page.keyboard.press('Enter');
	await expect(page.locator('#zoneSaisie')).toBeVisible();
	await expect(page.locator('#motStage')).toBeHidden();

	expect(errors).toEqual([]);
});

test('critère 2 : texte du bouton au contraste AA sur les six thèmes', async ({ page }) => {
	await semer(page, etat([BONJOUR]));
	await ouvrirMot(page);
	await expect(bouton(page)).toBeVisible();
	// Sans ça, axe peut mesurer une couleur à mi-transition après le changement de thème.
	await page.addStyleTag({ content: '*{transition:none!important;animation:none!important}' });

	for (const theme of ['defaut', 'nuit', 'automne', 'ciel', 'lagon', 'fruit']) {
		await page.evaluate((t) => document.documentElement.setAttribute('data-theme', t), theme);
		const r = await scanA11y(page, { include: '#btnPieges' });
		const contraste = (liste: { id: string }[]) => liste.filter((v) => v.id === 'color-contrast');
		expect(contraste(r.violations), `thème ${theme}`).toEqual([]);
		// Règle réellement tranchée : un « incomplete » passerait sinon pour un succès.
		expect(contraste(r.passes), `thème ${theme} : contraste non mesuré`).toHaveLength(1);
	}
});

test('critères 3 et 4 : aller, retouche, retour au même mot ; retouches gardées après rechargement et dans « Relire mes mots »', async ({
	page,
}) => {
	const errors = watchErrors(page);
	await semer(page, etat([BONJOUR, { id: 'w2', mot: 'alors' }]));
	await ouvrirMot(page);
	await expect(page.locator('#motAffiche')).toHaveText('bonjour');

	await versAtelier(page);
	await expect(page.locator('#atelierMot')).toHaveText('bonjour');
	await expect(page.locator('#atelierSvg rect')).toHaveCount(1);
	await expect(page.locator('.ortho-run-consigne')).toContainText(CONSIGNE_DETOUR);
	await expect(page.locator('#atelierMot [data-diff]')).toHaveCount(0);
	await expect(page.locator('#btnEcouterAtelier')).toHaveCount(0); // aucune voix
	await expect(page.locator('#btnAtelierDone')).toHaveText('Revenir à mon mot →');
	await expect(page.locator('#btnAtelierDone')).toHaveAccessibleName('Revenir à mon mot');

	// Retrait du piège existant (lettre 3), puis ajout sur la lettre 6.
	await lettre(page, 3).click();
	await expect(page.locator('#atelierSvg rect')).toHaveCount(0);
	await lettre(page, 6).click();
	await revenir(page);

	await expect(page.locator('#motAffiche')).toHaveText('bonjour');
	await expect(page.locator('#zoneSaisie')).toBeHidden();
	await attendreCales(page, [[6, 6]]);
	expect(await entouragesStockes(page, 'w1')).toEqual([[6, 6]]);

	await gotoHash(page, 'ortho-revoir-' + LISTE);
	await page.reload();
	await expect(page.locator('.relecture-carte[data-i="0"] rect')).toHaveCount(1);
	await ouvrirMot(page);
	await expect(page.locator('#motAffiche')).toHaveText('bonjour');
	await attendreCales(page, [[6, 6]]);

	expect(errors).toEqual([]);
});

test('critères 1 et 5 : revenir sans surlignage, avant ou après « Tout effacer », ne demande rien', async ({
	page,
}) => {
	const errors = watchErrors(page);
	await semer(page, etat([{ id: 'w1', mot: 'alors' }]));
	await ouvrirMot(page);
	await expect(bouton(page)).toContainText('Surligner les pièges');

	await versAtelier(page);
	await revenir(page); // échoue si une confirmation retient l'atelier
	await expect(page.getByText(QUESTION_VIDE)).toHaveCount(0);

	await versAtelier(page);
	await lettre(page, 1).click();
	await revenir(page);
	await expect(bouton(page)).toContainText('Changer mes pièges');

	await versAtelier(page);
	await page.locator('#atelierClear').click();
	await page.locator('.modal-danger').click(); // « Tout effacer » garde sa confirmation
	await expect(page.locator('#atelierSvg rect')).toHaveCount(0);
	await revenir(page);
	await expect(page.getByText(QUESTION_VIDE)).toHaveCount(0);
	await expect(page.locator('#motSvg rect')).toHaveCount(0);
	await expect(bouton(page)).toContainText('Surligner les pièges');
	expect(await entouragesStockes(page, 'w1')).toEqual([]);

	expect(errors).toEqual([]);
});

test('critère 6 : en parcours complet, le détour ramène dans la même séance', async ({ page }) => {
	const errors = watchErrors(page);
	await semer(page, etat([BONJOUR]));
	await ouvrirMot(page, 'complet');

	await versAtelier(page);
	await expect(page.locator('.ortho-run-consigne')).toContainText(CONSIGNE_DETOUR);
	await lettre(page, 6).click();
	await revenir(page);
	await attendreCales(page, [
		[2, 4],
		[6, 6],
	]);

	await page.locator('#btnCacher').click();
	await page.locator('#orthoInput').fill('bonjour');
	await page.locator('#btnVerifMot').click();
	await expect(page.locator('#fb button.btn-primary')).toBeVisible();
	expect(await entouragesStockes(page, 'w1')).toEqual([
		[2, 4],
		[6, 6],
	]);

	expect(errors).toEqual([]);
});

test('critères 6, 8 et 9 : en révision espacée, détour sans effet sur le résultat ni l’échéance, puis même séance', async ({
	page,
}) => {
	const errors = watchErrors(page);
	await semer(
		page,
		etat([
			{ ...BONJOUR, due: true },
			{ id: 'w2', mot: 'alors', entourage: unPiege, due: true },
		]),
	);
	await gotoHash(page, 'revision-espacee');
	await expect(page.locator('#motAffiche')).toBeVisible();
	const premier = await motLu(page);
	const id = premier === 'bonjour' ? 'w1' : 'w2';
	const second = premier === 'bonjour' ? 'alors' : 'bonjour';
	await expect(bouton(page)).toContainText('Changer mes pièges');
	await visiterSansRetoucher(page);
	const avant = await instantane(page, id);

	await versAtelier(page);
	await expect(page.locator('.ortho-run-consigne')).toContainText(CONSIGNE_DETOUR);
	await expect(page.locator('#btnAtelierDone')).toHaveText('Revenir à mon mot →');
	await expect(page.locator('#btnAtelierDone')).toHaveAccessibleName('Revenir à mon mot');
	await lettre(page, 0).click();
	await revenir(page);

	await expect(page.locator('#motAffiche')).toHaveText(premier);
	await expect(page.locator('#btnCacher')).toBeFocused();
	await attendreCales(page, [
		[0, 0],
		[2, 4],
	]);
	expect(await instantane(page, id)).toEqual(avant);
	expect(await entouragesStockes(page, id)).toEqual([
		[0, 0],
		[2, 4],
	]);

	await page.locator('#btnCacher').click();
	await expect(bouton(page)).not.toBeVisible();
	await page.locator('#orthoInput').fill(premier);
	await page.locator('#btnVerifMot').click();
	await page.locator('#revNext').click();
	await expect(page.locator('#motAffiche')).toHaveText(second);
	await page.locator('#btnCacher').click();
	await page.locator('#orthoInput').fill(second);
	await page.locator('#btnVerifMot').click();
	await page.locator('#revNext').click();
	await expect(page.locator('.rev-done')).toBeVisible();

	expect(errors).toEqual([]);
});

test('critères 3 et 6 : cible verbe, la phrase à trou reste à l’aller et au retour, « Écouter » présent', async ({
	page,
}) => {
	const errors = watchErrors(page);
	await page.addInitScript(STUB_VOIX_FR); // posé après STUB_SANS_VOIX : il l'emporte
	await semer(
		page,
		etat(
			[{ id: 'v:manger#present#0', mot: 'mange', contexte: { avant: 'je ', apres: ' une pomme' } }],
			[
				{
					kind: 'verbe',
					infinitif: 'manger',
					pronoms: [0],
					temps: ['present'],
					complement: 'une pomme',
				},
			],
		),
	);
	await ouvrirMot(page);
	const phrase = page.locator('.ortho-contexte');
	await expect(phrase).toContainText('une pomme');
	const attendu = (await phrase.textContent())!;

	await versAtelier(page);
	await expect(page.locator('#atelierMot')).toHaveText('mange');
	await expect(phrase).toContainText('une pomme');
	await expect(phrase).toContainText('je');
	await expect(page.locator('#btnEcouterAtelier')).toBeVisible();
	await revenir(page);

	await expect(page.locator('#motAffiche')).toHaveText('mange');
	await expect(phrase).toHaveText(attendu);

	expect(errors).toEqual([]);
});

test('critère 7 : à 320 px avec un mot long, pas de débordement et surlignages calés, rotation comprise', async ({
	page,
}) => {
	const errors = watchErrors(page);
	await page.setViewportSize({ width: 320, height: 640 });
	await semer(
		page,
		etat([{ id: 'w1', mot: 'extraordinairement', entourage: [{ debut: 2, fin: 4, couleur: 1 }] }]),
	);
	await ouvrirMot(page);
	const plages: [number, number][] = [
		[2, 4],
		[17, 17],
	];
	await expect(bouton(page)).toBeVisible();
	expect(await debordement(page)).toBeLessThanOrEqual(0);

	await versAtelier(page);
	expect(await debordement(page)).toBeLessThanOrEqual(0);
	await lettre(page, 17).click();
	await page.setViewportSize({ width: 640, height: 320 }); // rotation pendant le détour
	await revenir(page);
	await attendreCales(page, plages);

	await page.setViewportSize({ width: 320, height: 640 });
	await attendreCales(page, plages);
	expect(await debordement(page)).toBeLessThanOrEqual(0);

	expect(errors).toEqual([]);
});

/* Sans surlignage, rien ne fixe la largeur de `#motSvg` : ce cas ne dépend pas du bouton. */
test('critère 7 : à 320 px, un mot long sans surlignage ne déborde pas non plus', async ({
	page,
}) => {
	await page.setViewportSize({ width: 320, height: 640 });
	await semer(page, etat([{ id: 'w1', mot: 'extraordinaire' }]));
	await ouvrirMot(page);
	expect(await debordement(page)).toBeLessThanOrEqual(0);
});

test('critère 7 : en révision espacée à 320 px, un mot long reste dans la carte, à l’écran du mot, à l’atelier et au retour', async ({
	page,
}) => {
	const errors = watchErrors(page);
	await page.setViewportSize({ width: 320, height: 640 });
	await semer(
		page,
		etat([
			{
				id: 'w1',
				mot: 'extraordinairement',
				entourage: [{ debut: 2, fin: 4, couleur: 1 }],
				due: true,
			},
		]),
	);
	await gotoHash(page, 'revision-espacee');
	await expect(bouton(page)).toBeVisible();
	await attendreCales(page, [[2, 4]]);
	await attendreDansCarte(page, '#motAffiche', 'écran du mot');

	await versAtelier(page);
	await attendreDansCarte(page, '#atelierMot', 'atelier du détour');
	await lettre(page, 17).click();
	await revenir(page);
	await attendreCales(page, [
		[2, 4],
		[17, 17],
	]);
	await attendreDansCarte(page, '#motAffiche', 'retour au mot');

	expect(errors).toEqual([]);
});

test('atelier du détour : « Effacer le dernier » et « Tout effacer » hauts d’au moins 44 px', async ({
	page,
}) => {
	await semer(page, etat([BONJOUR]));
	await ouvrirMot(page);
	await versAtelier(page);
	for (const id of ['#atelierUndo', '#atelierClear']) {
		const boite = (await page.locator(id).boundingBox())!;
		expect(boite.height, id).toBeGreaterThanOrEqual(44);
	}
});

test('critère 8 : une fois le mot caché, plus de bouton, y compris au deuxième essai', async ({
	page,
}) => {
	const errors = watchErrors(page);
	await semer(page, etat([BONJOUR]));
	await ouvrirMot(page);
	await expect(bouton(page)).toBeVisible();

	await page.locator('#btnCacher').click();
	await expect(bouton(page)).not.toBeVisible();

	await page.locator('#orthoInput').fill('bonjourxx');
	await page.locator('#btnVerifMot').click();
	await expect(page.locator('#fb')).not.toBeEmpty();
	await expect(bouton(page)).not.toBeVisible();
	await expect(page.locator('#motAffiche')).not.toBeVisible();

	expect(errors).toEqual([]);
});

test('critère 9 : plusieurs allers-retours ne changent rien d’autre que les surlignages, ni les essais ni la séance', async ({
	page,
}) => {
	const errors = watchErrors(page);
	// Neuf mots : la pause tombe après 8 activités. Un détour compté comme activité
	// l'avancerait avant le huitième mot.
	const textes = [
		'bonjour',
		'alors',
		'cheval',
		'pinceau',
		'jardin',
		'bateau',
		'chemin',
		'lundi',
		'sapin',
	];
	await semer(page, etat(textes.map((mot, i) => ({ id: `w${i + 1}`, mot, entourage: unPiege }))));
	await ouvrirMot(page);
	const premier = await motLu(page);
	const id = `w${textes.indexOf(premier) + 1}`;
	await visiterSansRetoucher(page);
	const avant = await instantane(page, id);

	for (const i of [0, 1, 0]) {
		await versAtelier(page);
		await lettre(page, i).click(); // ajoute, ajoute, retire
		await revenir(page);
	}
	await expect(page.locator('#motAffiche')).toHaveText(premier);
	expect(await instantane(page, id)).toEqual(avant);

	// Premier mot : deux essais ratés avant la correction, ni plus ni moins.
	await page.locator('#btnCacher').click();
	await page.locator('#orthoInput').fill(premier + 'xx');
	await page.locator('#btnVerifMot').click();
	await expect(page.locator('#fb')).not.toBeEmpty();
	await expect(page.locator('#atelierMot')).toHaveCount(0);
	// Réponse différente : la même revalidée dans la seconde serait un double appui, ignoré.
	await page.locator('#orthoInput').fill(premier + 'yy');
	await page.locator('#btnVerifMot').click();
	await expect(page.locator('#atelierMot')).toBeVisible();
	await page.locator('#btnAtelierDone').click();

	// Activités 2 à 8 : aucune pause avant la huitième.
	for (let n = 2; n <= 8; n++) {
		await expect(page.locator('#motAffiche'), `activité ${n}`).toBeVisible();
		const mot = await motLu(page);
		await page.locator('#btnCacher').click();
		await page.locator('#orthoInput').fill(mot);
		await page.locator('#btnVerifMot').click();
		await page.locator('#fb button.btn-primary').click();
	}
	await expect(page.locator('#btnContinuerSeance')).toBeVisible();

	expect(errors).toEqual([]);
});

test('critère 10 : toucher le mot ou glisser dessus n’ouvre pas l’atelier et ne change rien', async ({
	page,
}) => {
	const errors = watchErrors(page);
	await semer(page, etat([BONJOUR]));
	await ouvrirMot(page);
	await attendreCales(page, [[2, 4]]);
	const avant = await instantane(page, 'w1');

	const lettres = page.locator('#motAffiche .atelier-lettre');
	await lettres.nth(0).click(); // lettre sans piège
	await lettres.nth(3).click(); // lettre surlignée
	await lettres.nth(3).dblclick();
	const a = (await lettres.nth(0).boundingBox())!;
	const b = (await lettres.nth(6).boundingBox())!;
	await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
	await page.mouse.down();
	await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 8 });
	await page.mouse.up();

	await expect(page.locator('#atelierMot')).toHaveCount(0);
	await expect(page.locator('#motAffiche')).toBeVisible();
	await attendreCales(page, [[2, 4]]);
	expect(await entouragesStockes(page, 'w1')).toEqual([[2, 4]]);
	expect(await instantane(page, 'w1')).toEqual(avant);

	expect(errors).toEqual([]);
});

test('critère 11 : découverte, correction et crayon de relecture gardent libellé, confirmation et enchaînement', async ({
	page,
}) => {
	const errors = watchErrors(page);
	await semer(page, etat([{ id: 'w1', mot: 'alors', atelierFait: false }]));
	const fin = page.locator('#btnAtelierDone');
	const question = page.getByText(QUESTION_VIDE);
	const continuerQuandMeme = page.getByRole('button', { name: 'Continuer quand même' });
	const retournerEntourer = page.getByRole('button', { name: 'Je retourne entourer' });

	async function finirAVide(): Promise<void> {
		await expect(fin).toHaveText('Continuer →');
		await fin.click();
		await expect(question).toBeVisible();
		await retournerEntourer.click();
		await expect(page.locator('#atelierMot')).toBeVisible();
		await fin.click();
		await continuerQuandMeme.click();
	}

	// Découverte : enchaîne sur la suite du parcours.
	await gotoHash(page, 'ortho-' + LISTE);
	await finirAVide();
	await expect(page.locator('#atelierMot')).toHaveCount(0);

	// Correction après deux essais ratés.
	await ouvrirMot(page);
	await page.locator('#btnCacher').click();
	// Deux réponses différentes : la même, revalidée aussitôt, serait un double appui.
	for (const faux of ['alorxx', 'aloryy']) {
		await page.locator('#orthoInput').fill(faux);
		await page.locator('#btnVerifMot').click();
	}
	await finirAVide();
	await expect(page.locator('#atelierMot')).toHaveCount(0);

	// Crayon de « Relire mes mots » : ramène à la relecture.
	await gotoHash(page, 'ortho-revoir-' + LISTE);
	await page.locator('.relecture-crayon').click();
	await finirAVide();
	await expect(page.locator('.relecture-carte')).toHaveCount(1);

	expect(errors).toEqual([]);
});
