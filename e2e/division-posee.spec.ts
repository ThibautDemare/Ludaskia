/* ============================================================
   Division posée CM1 (#801) : potence dont les étapes apparaissent une à une, premier
   dividende partiel choisi par l'enfant, diagnostic « étape par étape » sous la grille,
   journal encadrant, tailles (critères 3, 4, 5, 6, 7, 10, 15).

   Écrite AVANT l'implémentation, contre `contrat.md` § 4. Aucun import de `src/`.
   Le tirage est aléatoire : la spec LIT le dividende et le diviseur affichés et calcule
   les bonnes valeurs elle-même ; une relance bornée amène le cas visé.
   Sélecteur supposé au-delà du contrat : `.div-diviseur` (le diviseur affiché).
   ============================================================ */
import { test, expect, type Page, type Locator } from '@playwright/test';
import { watchErrors, gotoHash, horsDecembre, seedAideVue } from './helpers';
import { codeDe, envoiRunnerDe } from './partage-fixtures';

const LECON = 'lecon-calc-division-posee';
const MAX_TIRAGES = 40;

interface Op {
	D: number;
	v: number;
	chiffres: number[];
}
interface Etape {
	partiel: number;
	q: number;
	p: number;
	r: number;
	b?: number;
}

/** Premier dividende partiel correct : le plus court préfixe qui contient le diviseur. */
function bonK({ chiffres, v }: Op): number {
	let x = 0;
	for (let k = 1; k <= chiffres.length; k++) {
		x = x * 10 + chiffres[k - 1];
		if (x >= v) return k;
	}
	return chiffres.length;
}

/* Étapes de l'enfant. `fauteR` remplace le reste écrit à l'étape 0 (la suite est alors
   juste SUR SES valeurs : le partiel suivant se forme avec le reste écrit). */
function etapes(op: Op, k: number, fauteR?: number): Etape[] {
	const res: Etape[] = [];
	let partiel = Number(op.chiffres.slice(0, k).join(''));
	for (let i = 0; i <= op.chiffres.length - k; i++) {
		const q = Math.floor(partiel / op.v);
		const p = q * op.v;
		const r = i === 0 && fauteR !== undefined ? fauteR : partiel - p;
		const dernier = i === op.chiffres.length - k;
		const b = dernier ? undefined : op.chiffres[k + i];
		res.push({ partiel, q, p, r, b });
		if (!dernier) partiel = r * 10 + b!;
	}
	return res;
}

async function ouvrirEtLire(page: Page): Promise<Op> {
	await gotoHash(page, LECON);
	return lirePotence(page);
}

/* Lit la potence AFFICHÉE (sans naviguer) : dividende et diviseur. */
async function lirePotence(page: Page): Promise<Op> {
	const chiffresLoc = page.locator('.div-chiffre');
	await expect(chiffresLoc.first()).toBeVisible();
	const chiffres = (await chiffresLoc.allInnerTexts()).map((t) => Number(t.trim()));
	const diviseur = page.locator('.div-diviseur').first();
	await expect(diviseur).toBeVisible();
	const v = Number((await diviseur.innerText()).replace(/\D/g, ''));
	return { D: Number(chiffres.join('')), v, chiffres };
}

/* Relance jusqu'à un tirage qui satisfait `veut`. Échec franc sinon. */
async function ouvrirTirage(page: Page, veut: (op: Op) => boolean, quoi: string): Promise<Op> {
	for (let i = 0; i < MAX_TIRAGES; i++) {
		const op = await ouvrirEtLire(page);
		if (veut(op)) return op;
	}
	throw new Error(`Aucun tirage « ${quoi} » en ${MAX_TIRAGES} essais`);
}

const etapeLoc = (page: Page, i: number): Locator => page.locator(`.div-etape[data-etape="${i}"]`);

async function choisirK(page: Page, k: number): Promise<void> {
	await page
		.locator('.div-chiffre')
		.nth(k - 1)
		.click();
	await expect(etapeLoc(page, 0)).toBeVisible();
}

/* Remplit les étapes avec les valeurs données. `sansLigneZero` : à une étape intermédiaire
   dont le chiffre du quotient est 0, on n'écrit ni le produit ni le reste (ligne facultative). */
async function remplir(page: Page, liste: Etape[], sansLigneZero = false): Promise<void> {
	for (let i = 0; i < liste.length; i++) {
		const e = liste[i];
		const loc = etapeLoc(page, i);
		await expect(loc).toBeVisible();
		const dernier = i === liste.length - 1;
		await loc.locator('.div-q').fill(String(e.q));
		if (!(sansLigneZero && e.q === 0 && !dernier)) {
			await loc.locator('.div-p').fill(String(e.p));
			await loc.locator('.div-r').fill(String(e.r));
		}
		if (!dernier) await loc.locator('.div-b').fill(String(e.b));
	}
}

async function preparer(page: Page): Promise<void> {
	await horsDecembre(page);
	await page.addInitScript(`localStorage.removeItem('ludaskia_encadrant_lock');`);
	await seedAideVue(page);
}

test("#801 critère 3 : la leçon s'ouvre, rien d'autre que le dividende et le diviseur avant le choix du premier partiel", async ({
	page,
}) => {
	const errors = watchErrors(page);
	await preparer(page);
	await ouvrirEtLire(page);
	await expect(page.locator('#divVerifier')).toBeVisible();
	await expect(page.locator('.div-etape:visible')).toHaveCount(0);
	await expect(page.locator('.div-chiffre.est-pris')).toHaveCount(0);
	expect(errors).toEqual([]);
});

test("#801 critère 4 : choisir le bon dernier chiffre prend les chiffres, l'étape suivante apparaît sans correction ni blocage, et reçoit le focus", async ({
	page,
}) => {
	const errors = watchErrors(page);
	await preparer(page);
	const op = await ouvrirTirage(page, (o) => o.chiffres.length - bonK(o) >= 1, 'au moins 2 étapes');
	const k = bonK(op);
	await choisirK(page, k);
	// Les k premiers chiffres, et eux seuls, sont pris.
	await expect(page.locator('.div-chiffre.est-pris')).toHaveCount(k);
	for (let j = 0; j < k; j++)
		await expect(page.locator('.div-chiffre').nth(j)).toHaveClass(/est-pris/);
	await expect(etapeLoc(page, 1)).toHaveCount(0);

	const e0 = etapes(op, k)[0];
	const loc = etapeLoc(page, 0);
	await loc.locator('.div-q').fill(String(e0.q));
	await loc.locator('.div-p').fill(String(e0.p));
	await loc.locator('.div-r').fill(String(e0.r));
	await loc.locator('.div-b').fill(String(e0.b));

	await expect(etapeLoc(page, 1)).toBeVisible();
	await expect(etapeLoc(page, 1).locator('input').first()).toBeFocused();
	// Rien n'est corrigé avant « Vérifier ».
	await expect(page.locator('.wrong, .correct, .posee-revoir')).toHaveCount(0);
	expect(errors).toEqual([]);
});

test('#801 critère 5 : division juste avec un zéro au quotient, sans la ligne facultative -> ni « à revoir » ni champ faux, égalité affichée', async ({
	page,
}) => {
	const errors = watchErrors(page);
	await preparer(page);
	const veut = (o: Op): boolean => {
		const k = bonK(o);
		return etapes(o, k).some((e, i, l) => e.q === 0 && i > 0 && i < l.length - 1);
	};
	const op = await ouvrirTirage(page, veut, 'zéro intermédiaire au quotient');
	const k = bonK(op);
	await choisirK(page, k);
	const liste = etapes(op, k);
	await remplir(page, liste, true);
	await page.locator('#divVerifier').click();

	await expect(page.locator('.div-egalite')).toBeVisible();
	// L'égalité annoncée contient les vraies valeurs : le dividende et le diviseur.
	const egalite = (await page.locator('.div-egalite').innerText()).replace(/\s/g, '');
	expect(egalite).toContain(String(op.D));
	expect(egalite).toContain(String(op.v));
	await expect(page.locator('.posee-revoir li')).toHaveCount(0);
	await expect(page.locator('.wrong')).toHaveCount(0);
	expect(errors).toEqual([]);
});

test("#801 critères 6-7 : une soustraction fausse, la suite juste sur les valeurs de l'enfant -> UN seul message, une entrée de journal", async ({
	page,
}) => {
	const errors = watchErrors(page);
	await preparer(page);
	const op = await ouvrirTirage(page, (o) => o.chiffres.length - bonK(o) >= 1, 'au moins 2 étapes');
	const k = bonK(op);
	await choisirK(page, k);
	const juste = etapes(op, k)[0].r;
	const faux = juste > 0 ? juste - 1 : 1;
	await remplir(page, etapes(op, k, faux));
	await page.locator('#divVerifier').click();

	const revoir = page.locator('.posee-revoir[role="status"]');
	await expect(revoir).toBeVisible();
	// Une seule faute, donc un seul message ; l'erreur ne se propage pas aux étapes suivantes.
	await expect(revoir.locator('li')).toHaveCount(1);
	await expect(etapeLoc(page, 0).locator('.div-r')).toHaveClass(/wrong/);
	await expect(page.locator('.wrong')).toHaveCount(1);

	await gotoHash(page, 'encadrant');
	const carte = page.locator('.enc-err-lecon');
	await expect(carte).toHaveCount(1);
	await carte.locator('.enc-err-sum').click();
	// Énoncé lisible hors de l'appli : il commence par l'opération (le dividende peut porter
	// une espace de milliers).
	const sep = '[\\s\\u00a0\\u202f]?';
	const dividende = String(op.D).split('').join(sep);
	await expect(carte.locator('.enc-err-q').first()).toHaveText(
		new RegExp(`^\\s*${dividende}\\s*÷\\s*${op.v}`),
	);
	await expect(carte.locator('.enc-err-donnee').first()).toHaveText(/Réponse donnée\s*:\s*\S/);
	await expect(carte.locator('.enc-err-bonne').first()).toHaveText(/Réponse attendue\s*:\s*\S/);
	expect(errors).toEqual([]);
});

test('#801 critère 10 : champs assez grands (44 px à 800 px) ; 4 chiffres à 360 px -> champs >= 36 px, aucun défilement horizontal', async ({
	page,
}) => {
	const errors = watchErrors(page);
	await preparer(page);

	await page.setViewportSize({ width: 800, height: 900 });
	const op800 = await ouvrirEtLire(page);
	await choisirK(page, bonK(op800));
	const h800 = (await page.locator('.div-q').first().boundingBox())!.height;
	expect(h800).toBeGreaterThanOrEqual(44);

	await page.setViewportSize({ width: 360, height: 800 });
	const op = await ouvrirTirage(page, (o) => o.chiffres.length === 4, 'dividende à 4 chiffres');
	const k = bonK(op);
	await choisirK(page, k);
	await remplir(page, etapes(op, k));
	const champs = page.locator('.div-etape input');
	const n = await champs.count();
	expect(n).toBeGreaterThan(4);
	for (let i = 0; i < n; i++) {
		expect((await champs.nth(i).boundingBox())!.height).toBeGreaterThanOrEqual(36);
	}
	const defile = await page.evaluate(
		() => document.documentElement.scrollWidth > document.documentElement.clientWidth,
	);
	expect(defile).toBe(false);
	expect(errors).toEqual([]);
});

/* ---------- Gates des relecteurs (G2, G4, G5, G6) ---------- */

const divisionJuste = async (page: Page, op: Op): Promise<void> => {
	const k = bonK(op);
	await choisirK(page, k);
	await remplir(page, etapes(op, k));
};

test("#801 G2 : sur une potence vide, « Je ne sais pas » mène à l'issue de secours et journalise une entrée « sans tentative »", async ({
	page,
}) => {
	const errors = watchErrors(page);
	await preparer(page);
	const op = await ouvrirEtLire(page);
	// Sans passer par « Vérifier » : la potence est vide. Le lien est celui des autres runners à widget (#467).
	await page.locator('#leconPasser').click();

	await expect(page.locator('.lecon-reveal')).toBeVisible();
	await expect(page.locator('#leconPasser')).toBeHidden();
	await expect(page.locator('.wrong')).toHaveCount(0);
	// La bonne réponse est annoncée : le quotient et le reste réels de la division lue.
	const egalite = (await page.locator('.div-egalite').innerText()).replace(/\s/g, '');
	expect(egalite).toContain(String(Math.floor(op.D / op.v)));
	await expect(page.locator('#divActions button')).toBeVisible();

	await gotoHash(page, 'encadrant');
	const carte = page.locator('.enc-err-lecon');
	await expect(carte).toHaveCount(1);
	await carte.locator('.enc-err-sum').click();
	await expect(carte.locator('.enc-err-item--passe')).toHaveCount(1);
	expect(errors).toEqual([]);
});

test('#801 G4 reprise : après une division jouée et un rechargement, « Continuer » reprend la MÊME division suivante, potence vide', async ({
	page,
}) => {
	const errors = watchErrors(page);
	await preparer(page);
	const op1 = await ouvrirEtLire(page);
	await divisionJuste(page, op1);
	await page.locator('#divVerifier').click();
	await expect(page.locator('.div-egalite')).toBeVisible();
	await page.locator('#divActions button').click();
	// Division 2 affichée, pas encore commencée : c'est elle que la reprise doit rendre.
	await expect(page.locator('.div-etape')).toHaveCount(0);
	const op2 = await lirePotence(page);

	await page.locator('#toolbarBurger').click();
	await page.locator('#btnHome').click();
	await expect(page.locator('#home')).toBeVisible();
	// Rechargement COMPLET : le registre des runners se reconstruit à froid.
	// On est déjà sur `#accueil` (vérifié ci-dessus) : `reload` est ce qui recharge pour de vrai.
	await page.reload({ waitUntil: 'networkidle' });
	const carte = page.locator('.reprise-card[data-key="lecon-calc-division-posee"]');
	await expect(carte).toBeVisible();
	await expect(carte.locator('.reprise-count')).toHaveText(/^1\/\d+$/);
	await carte.locator('.reprise-continue').click();

	await expect(page.locator('.div-chiffre').first()).toBeVisible();
	expect(await lirePotence(page)).toEqual(op2);
	await expect(page.locator('.div-chiffre.est-pris')).toHaveCount(0);
	await expect(page.locator('.div-etape')).toHaveCount(0);
	expect(errors).toEqual([]);
});

test('#801 G4 séance partagée : valider enchaîne sur la division suivante, potence neuve, puis la fin', async ({
	page,
}) => {
	const errors = watchErrors(page);
	await horsDecembre(page);
	await seedAideVue(page);
	const code = await codeDe(
		envoiRunnerDe(
			LECON.replace(/^lecon-/, ''),
			undefined,
			[
				{ type: 'divisionPosee', dividende: 618, diviseur: 3 },
				{ type: 'divisionPosee', dividende: 845, diviseur: 5 },
			],
			'cm1',
		),
	);
	await gotoHash(page, `envoi/${code}`);
	await page.locator('#partageCommencer').click();
	await expect(page.locator('.div-chiffre')).toHaveCount(3);
	const op1 = await lirePotence(page);
	expect(op1.D).toBe(618);
	await divisionJuste(page, op1);
	await page.locator('[data-partage-valider]').click();

	await expect(page.locator('#partageAnnonce')).toContainText('Question 2');
	const op2 = await lirePotence(page);
	expect(op2.D).toBe(845);
	await expect(page.locator('.div-chiffre.est-pris')).toHaveCount(0);
	await expect(page.locator('.div-etape')).toHaveCount(0);
	await divisionJuste(page, op2);
	await page.locator('[data-partage-valider]').click();
	await expect(page.locator('#partageFin')).toBeVisible();
	expect(errors).toEqual([]);
});

test('#801 G4 vérifier puis continuer : « Vérifier » corrige bien la NOUVELLE division', async ({
	page,
}) => {
	const errors = watchErrors(page);
	await preparer(page);
	const op1 = await ouvrirEtLire(page);
	await divisionJuste(page, op1);
	await page.locator('#divVerifier').click();
	await expect(page.locator('.div-egalite')).toBeVisible();
	await page.locator('#divActions button').click();

	const op2 = await lirePotence(page);
	await expect(page.locator('.div-egalite')).toHaveCount(0);
	await divisionJuste(page, op2);
	await page.locator('#divVerifier').click();
	// Le verdict porte sur la division 2 : son dividende est dans l'égalité.
	const egalite = (await page.locator('.div-egalite').innerText()).replace(/[\s\u00a0\u202f]/g, '');
	expect(egalite).toContain(String(op2.D));
	await expect(page.locator('.div-case.correct').first()).toBeVisible();
	await expect(page.locator('.wrong')).toHaveCount(0);
	expect(errors).toEqual([]);
});

test('#801 G4 jeu libre puis séance partagée sans recharger : « Vérifier » ne corrige pas une potence fantôme', async ({
	page,
}) => {
	const errors = watchErrors(page);
	await preparer(page);
	await ouvrirEtLire(page); // jeu libre : « Vérifier » est délégué à cet écran
	const code = await codeDe(
		envoiRunnerDe(
			LECON.replace(/^lecon-/, ''),
			undefined,
			[
				{ type: 'divisionPosee', dividende: 618, diviseur: 3 },
				{ type: 'divisionPosee', dividende: 845, diviseur: 5 },
			],
			'cm1',
		),
	);
	// Navigation par hash dans le MÊME document : l'état de module du jeu libre survit.
	await page.evaluate((c) => {
		window.location.hash = `#envoi/${c}`;
	}, code);
	await page.locator('#partageCommencer').click();
	const op = await lirePotence(page);
	expect(op.D).toBe(618);
	await divisionJuste(page, op);

	// Le bouton de la barre n'a pas à corriger la séance : on le déclenche même masqué.
	await page.locator('#btnVerify').dispatchEvent('click');
	await expect(page.locator('.div-egalite, .div-reussite, .posee-revoir')).toHaveCount(0);
	await expect(page.locator('.div-case.correct, .wrong')).toHaveCount(0);
	// La séance suit son cours : « Valider » enchaîne.
	await page.locator('[data-partage-valider]').click();
	await expect(page.locator('#partageAnnonce')).toContainText('Question 2');
	expect(errors).toEqual([]);
});

/* Gate d'un bug corrigé : « Vérifier » de la barre était délégué à la potence quittée, et
   corrigeait une division disparue de la page (TypeError) sur la fiche ordinaire ouverte
   ensuite. Deux chemins de sortie : `gotoHash` (navigation par `page.goto`, même document) et
   un changement de `location.hash` pur. */
for (const chemin of ['gotoHash', 'location.hash'] as const) {
	test(`#801 G9 (${chemin}) : quitter la potence en cours de division vers une fiche ordinaire, « Vérifier » corrige la fiche`, async ({
		page,
	}) => {
		const errors = watchErrors(page);
		await preparer(page);
		const op = await ouvrirEtLire(page);
		await choisirK(page, bonK(op)); // division commencée

		if (chemin === 'gotoHash') await gotoHash(page, 'lecon-num-comparer');
		else await page.evaluate(() => (window.location.hash = '#lecon-num-comparer'));

		const champs = page.locator('.ans');
		await expect(champs.first()).toBeVisible();
		await expect(page.locator('.div-chiffre')).toHaveCount(0);
		const n = await champs.count();
		for (let i = 0; i < n; i++) {
			const bon = await champs.nth(i).getAttribute('data-answer');
			await champs.nth(i).fill(bon ?? '');
		}
		await page.locator('#btnVerify').click();
		await expect(page.locator('.mark').first()).toBeVisible();
		await expect(page.locator('.mark.correct').first()).toBeVisible();
		expect(errors).toEqual([]);
	});
}

test('#801 G5 : les chiffres du dividende sont dans un groupe nommé « Dividende … »', async ({
	page,
}) => {
	const errors = watchErrors(page);
	await preparer(page);
	const op = await ouvrirEtLire(page);
	const groupe = page.getByRole('group', { name: /^Dividende/ });
	await expect(groupe).toHaveCount(1);
	await expect(groupe.locator('.div-chiffre')).toHaveCount(op.chiffres.length);
	// Le nom porte le dividende : ses chiffres, sans se soucier de l'espace des milliers.
	const nom = (await groupe.getAttribute('aria-label')) ?? '';
	expect(nom.replace(/\D/g, '')).toBe(String(op.D));
	expect(errors).toEqual([]);
});

test('#801 G5 : chaque étape est nommée « Étape N » (groupe, ou nom de chacune de ses cases)', async ({
	page,
}) => {
	const errors = watchErrors(page);
	await preparer(page);
	const op = await ouvrirTirage(page, (o) => o.chiffres.length - bonK(o) >= 1, 'au moins 2 étapes');
	const k = bonK(op);
	await choisirK(page, k);
	await remplir(page, etapes(op, k));
	await expect(etapeLoc(page, 1)).toBeVisible();

	for (const n of [1, 2]) {
		const motif = new RegExp(`Étape ${n}`);
		if ((await page.getByRole('group', { name: motif }).count()) > 0) continue;
		const labels = await etapeLoc(page, n - 1)
			.locator('input')
			.evaluateAll((els) => els.map((e) => e.getAttribute('aria-label') ?? ''));
		expect(labels.length).toBeGreaterThan(0);
		for (const l of labels) expect(l, `case sans « Étape ${n} » dans son nom`).toMatch(motif);
	}
	expect(errors).toEqual([]);
});

test('#801 G5 : un chiffre pris garde son état « pris » après le verrouillage des chiffres', async ({
	page,
}) => {
	const errors = watchErrors(page);
	await preparer(page);
	const op = await ouvrirTirage(page, (o) => bonK(o) >= 2, 'premier partiel à 2 chiffres ou plus');
	const k = bonK(op);
	await choisirK(page, k);
	const pot = page.locator('#divPotence');
	await expect(pot.getByRole('button', { pressed: true })).toHaveCount(k);

	// Écrire le premier chiffre du quotient verrouille le choix du premier nombre.
	await etapeLoc(page, 0)
		.locator('.div-q')
		.fill(String(etapes(op, k)[0].q));
	await expect(page.locator('.div-chiffre').first()).toBeDisabled();
	// Verrouillés ou non, les chiffres pris restent annoncés comme pris, les autres non.
	await expect(pot.getByRole('button', { pressed: true })).toHaveCount(k);
	await expect(pot.getByRole('button', { pressed: false })).toHaveCount(op.chiffres.length - k);
	expect(errors).toEqual([]);
});

for (const cas of ['juste', 'fausse'] as const) {
	test(`#801 G6 (${cas}) : après « Vérifier », UN seul élément role="status" porte le verdict`, async ({
		page,
	}) => {
		const errors = watchErrors(page);
		await preparer(page);
		const op = await ouvrirTirage(
			page,
			(o) => o.chiffres.length - bonK(o) >= 1,
			'au moins 2 étapes',
		);
		const k = bonK(op);
		await choisirK(page, k);
		const juste = etapes(op, k)[0].r;
		await remplir(page, etapes(op, k, cas === 'juste' ? undefined : juste > 0 ? juste - 1 : 1));
		await page.locator('#divVerifier').click();
		await expect(page.locator('.div-egalite')).toBeVisible();

		const regions = page.locator('#sheets [role="status"]').filter({ hasText: /\S/ });
		await expect(regions).toHaveCount(1);
		expect(errors).toEqual([]);
	});
}

/* ---------- #816 critère 17 : Entrée sur une potence incomplète ----------
   Entrée sur la dernière case affichée ne valide que si toutes les cases attendues sont
   remplies (la ligne « 0 × d = 0 » ne l'est jamais). Sinon : première case attendue vide. */

const aucunVerdict = (page: Page): Promise<void> =>
	expect(page.locator('.div-egalite, .posee-revoir, .wrong')).toHaveCount(0);

test('#816 critère 17, leçon : étape non finale sans reste + Entrée -> focus sur le reste, ni verdict ni journal', async ({
	page,
}) => {
	const errors = watchErrors(page);
	await preparer(page);
	const op = await ouvrirTirage(page, (o) => o.chiffres.length - bonK(o) >= 1, 'au moins 2 étapes');
	const k = bonK(op);
	await choisirK(page, k);
	const e0 = etapes(op, k)[0];
	const loc = etapeLoc(page, 0);
	await loc.locator('.div-q').fill(String(e0.q));
	await loc.locator('.div-p').fill(String(e0.p));
	await loc.locator('.div-b').fill(String(e0.b));
	await loc.locator('.div-b').press('Enter');

	await expect(loc.locator('.div-r')).toBeFocused();
	await aucunVerdict(page);
	await gotoHash(page, 'encadrant');
	await expect(page.locator('.enc-block').first()).toBeVisible();
	await expect(page.locator('.enc-err-lecon')).toHaveCount(0);
	expect(errors).toEqual([]);
});

test('#816 critère 17, leçon : dernière étape avec une case vide + Entrée -> case vide ; complétée + Entrée -> corrigée', async ({
	page,
}) => {
	const errors = watchErrors(page);
	await preparer(page);
	const op = await ouvrirTirage(page, (o) => o.chiffres.length - bonK(o) >= 1, 'au moins 2 étapes');
	const k = bonK(op);
	await choisirK(page, k);
	const liste = etapes(op, k);
	await remplir(page, liste);
	const derniere = etapeLoc(page, liste.length - 1);
	await derniere.locator('.div-p').fill('');
	await derniere.locator('.div-r').press('Enter');

	await expect(derniere.locator('.div-p')).toBeFocused();
	await aucunVerdict(page);

	await derniere.locator('.div-p').fill(String(liste[liste.length - 1].p));
	await derniere.locator('.div-r').press('Enter');
	await expect(page.locator('.div-reussite')).toBeVisible();
	expect(errors).toEqual([]);
});

test('#816 critère 17, leçon : « Vérifier » accepte toujours une potence inachevée', async ({
	page,
}) => {
	const errors = watchErrors(page);
	await preparer(page);
	const op = await ouvrirEtLire(page);
	const k = bonK(op);
	await choisirK(page, k);
	await etapeLoc(page, 0)
		.locator('.div-q')
		.fill(String(etapes(op, k)[0].q));
	await page.locator('#divVerifier').click();
	await expect(page.locator('.div-egalite')).toBeVisible();
	await expect(page.locator('.posee-revoir')).toBeVisible();
	expect(errors).toEqual([]);
});

test('#816 critère 17, séance partagée : Entrée mène à la vraie case attendue (pas au produit du zéro) ; la forme courte complète est rendue', async ({
	page,
}) => {
	const errors = watchErrors(page);
	await horsDecembre(page);
	await seedAideVue(page);
	const code = await codeDe(
		envoiRunnerDe(
			LECON.replace(/^lecon-/, ''),
			undefined,
			[
				{ type: 'divisionPosee', dividende: 618, diviseur: 3 },
				{ type: 'divisionPosee', dividende: 60, diviseur: 3 },
			],
			'cm1',
		),
	);
	await gotoHash(page, `envoi/${code}`);
	await page.locator('#partageCommencer').click();

	// 618 ÷ 3, zéro en forme courte, produit de la DERNIÈRE étape oublié.
	await choisirK(page, 1);
	await remplir(page, etapes({ D: 618, v: 3, chiffres: [6, 1, 8] }, 1), true);
	const derniere = etapeLoc(page, 2);
	await derniere.locator('.div-p').fill('');
	await derniere.locator('.div-r').press('Enter');
	await expect(derniere.locator('.div-p')).toBeFocused();
	expect((await lirePotence(page)).D).toBe(618);

	await derniere.locator('.div-p').fill('18');
	await derniere.locator('.div-r').press('Enter');
	await expect(page.locator('#partageAnnonce')).toContainText('Question 2');

	// 60 ÷ 3 : le dernier chiffre du quotient est 0, rien d'autre n'est attendu.
	await expect(page.locator('.div-chiffre')).toHaveCount(2);
	await choisirK(page, 1);
	for (const [champ, v] of [
		['.div-q', '2'],
		['.div-p', '6'],
		['.div-r', '0'],
		['.div-b', '0'],
	])
		await etapeLoc(page, 0).locator(champ).fill(v);
	await etapeLoc(page, 1).locator('.div-q').fill('0');
	await etapeLoc(page, 1).locator('.div-q').press('Enter');
	await expect(page.locator('#partageFin')).toBeVisible();
	expect(errors).toEqual([]);
});
