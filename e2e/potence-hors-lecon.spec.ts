/* ============================================================
   Division posée HORS de sa leçon (#816) : la potence en révision, dans le bilan joué à
   l'écran et dans le bilan envoyé par lien.

   Écrite AVANT l'implémentation, contre les critères de l'issue et le contrat de noms.
   Aujourd'hui ces trois écrans ne montrent qu'un champ (le quotient). Chaque test vérifie
   d'abord que l'écran visé est bien atteint (amorçage), PUIS attend la potence.

   Le tirage est aléatoire en révision et au bilan : la spec LIT le dividende et le diviseur
   affichés et calcule elle-même les bonnes valeurs.
   ============================================================ */
import { test, expect, type Page, type Locator } from '@playwright/test';
import { watchErrors, gotoHash, horsDecembre, seedAideVue } from './helpers';
import { codeDe, envoiBilanDe, decoderResultat } from './partage-fixtures';

const LECON = 'calc-division-posee';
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

/* ---------- Arithmétique de la potence (côté test) ---------- */

function bonK({ chiffres, v }: Op): number {
	let x = 0;
	for (let k = 1; k <= chiffres.length; k++) {
		x = x * 10 + chiffres[k - 1];
		if (x >= v) return k;
	}
	return chiffres.length;
}
const aDeuxEtapes = (op: Op): boolean => op.chiffres.length - bonK(op) >= 1;

/* Étapes justes ; `fauteR0` remplace le reste écrit à la première étape (la suite est alors
   juste sur les valeurs de l'enfant). */
function etapes(op: Op, fauteR0?: number): Etape[] {
	const k = bonK(op);
	const res: Etape[] = [];
	let partiel = Number(op.chiffres.slice(0, k).join(''));
	for (let i = 0; i <= op.chiffres.length - k; i++) {
		const q = Math.floor(partiel / op.v);
		const p = q * op.v;
		const r = i === 0 && fauteR0 !== undefined ? fauteR0 : partiel - p;
		const dernier = i === op.chiffres.length - k;
		const b = dernier ? undefined : op.chiffres[k + i];
		res.push({ partiel, q, p, r, b });
		if (!dernier) partiel = r * 10 + b!;
	}
	return res;
}

/* DEUX soustractions fautives (première et dernière étape) : deux étapes, deux entrées. */
function deuxFautes(op: Op): Etape[] {
	const juste = etapes(op)[0].r;
	const liste = etapes(op, juste > 0 ? juste - 1 : 1);
	liste[liste.length - 1].r += 1;
	return liste;
}
const quotientEcrit = (liste: Etape[]): number => Number(liste.map((e) => e.q).join(''));
const sansEspaces = (s: string): string => s.replace(/\s/g, '');

/* ---------- Gestes sur une potence ---------- */

async function lirePotence(racine: Locator): Promise<Op> {
	const chiffresLoc = racine.locator('.div-chiffre');
	await expect(chiffresLoc.first()).toBeVisible();
	const chiffres = (await chiffresLoc.allInnerTexts()).map((t) => Number(t.trim()));
	const v = Number((await racine.locator('.div-diviseur').innerText()).replace(/\D/g, ''));
	return { D: Number(chiffres.join('')), v, chiffres };
}

const etapeDe = (racine: Locator, i: number): Locator =>
	racine.locator(`.div-etape[data-etape="${i}"]`);

async function choisirK(racine: Locator, k: number): Promise<void> {
	await racine
		.locator('.div-chiffre')
		.nth(k - 1)
		.click();
	await expect(etapeDe(racine, 0).locator('.div-q')).toBeVisible();
}

async function remplir(racine: Locator, liste: Etape[]): Promise<void> {
	for (let i = 0; i < liste.length; i++) {
		const e = liste[i];
		const loc = etapeDe(racine, i);
		await loc.locator('.div-q').fill(String(e.q));
		await loc.locator('.div-p').fill(String(e.p));
		await loc.locator('.div-r').fill(String(e.r));
		if (i < liste.length - 1) await loc.locator('.div-b').fill(String(e.b));
	}
}

async function poser(racine: Locator, op: Op, liste = etapes(op)): Promise<void> {
	await choisirK(racine, bonK(op));
	await remplir(racine, liste);
}

/* ---------- Amorçage ---------- */

/* Profil CM1 (la division n'existe qu'au CM1), posé seulement s'il n'existe pas : un
   rechargement ne doit pas écraser ce que la séance a enregistré. */
async function preparer(page: Page, revisionDue = false): Promise<void> {
	await horsDecembre(page);
	await seedAideVue(page);
	await page.addInitScript(
		({ lecon, due }) => {
			localStorage.removeItem('ludaskia_encadrant_lock');
			if (localStorage.getItem('ludaskia_profiles')) return;
			localStorage.setItem(
				'ludaskia_profiles',
				JSON.stringify({
					list: [{ uuid: 'e2e', name: 'E2E', emoji: '🦊', updatedAt: 1, niveauReference: 'cm1' }],
					active: 'e2e',
				}),
			);
			if (due)
				localStorage.setItem(
					'e2e/ludaskia_lessonRevision',
					JSON.stringify({
						[lecon]: { palier: 0, prochaineRevision: 1, reussites: 0, dernierTest: null },
					}),
				);
		},
		{ lecon: LECON, due: revisionDue },
	);
}

async function ouvrirRevision(page: Page): Promise<Locator> {
	await gotoHash(page, 'revision-espacee');
	// Amorçage : la leçon due est bien l'item servi.
	await expect(page.locator('#revStage .rev-consigne')).toContainText(/division/i);
	const stage = page.locator('#revStage');
	await expect(stage.locator('.div-potence'), 'potence en révision').toBeVisible({
		timeout: 3000,
	});
	return stage;
}

/* Relance la révision jusqu'à un tirage qui satisfait `veut`. */
async function revisionTirage(
	page: Page,
	veut: (op: Op) => boolean,
	quoi: string,
): Promise<{ stage: Locator; op: Op }> {
	for (let i = 0; i < MAX_TIRAGES; i++) {
		const stage = await ouvrirRevision(page);
		const op = await lirePotence(stage);
		if (veut(op)) return { stage, op };
	}
	throw new Error(`Aucun tirage « ${quoi} » en ${MAX_TIRAGES} essais`);
}

async function lancerBilan(page: Page, nbq: number): Promise<Locator> {
	await page.addInitScript(
		(json) => localStorage.setItem('e2e/ludaskia_bilans', json),
		JSON.stringify([
			{
				id: 'fav-816',
				label: 'Divisions',
				lessonIds: [LECON],
				questionsPerLesson: nbq,
				mode: 'bilan',
			},
		]),
	);
	await gotoHash(page, 'accueil');
	await page.locator('.favori-btn-run').first().click();
	const stage = page.locator('#bpStage');
	await expect(stage).toHaveAttribute('data-lesson', LECON);
	await expect(stage.locator('.div-potence'), 'potence au bilan').toBeVisible({ timeout: 3000 });
	await expect(stage).toHaveAttribute('data-kind', 'division');
	return stage;
}

async function bilanTirage(page: Page, nbq: number): Promise<{ stage: Locator; op: Op }> {
	for (let i = 0; i < MAX_TIRAGES; i++) {
		const stage = await lancerBilan(page, nbq);
		const op = await lirePotence(stage);
		if (aDeuxEtapes(op)) return { stage, op };
	}
	throw new Error(`Aucune division à deux étapes en ${MAX_TIRAGES} essais`);
}

async function exigerAucuneMarque(page: Page): Promise<void> {
	await expect(
		page.locator('#sheets').locator('.wrong, .correct, .posee-revoir, .div-egalite'),
	).toHaveCount(0);
}

/* Une révision en cours demande confirmation avant de sortir (#63) : on la termine (un seul
   élément dû) pour atteindre l'espace encadrant. */
async function terminerRevision(page: Page): Promise<void> {
	await page.locator('#revNext').click();
	await expect(page.locator('.rev-done')).toBeVisible();
}

/* Cases d'au moins 36 px, rien hors d'un écran de 360 px, aucun défilement horizontal. */
async function exigerTientA360(page: Page, racine: Locator): Promise<void> {
	const cases = racine.locator('.div-case, .div-chiffre');
	const n = await cases.count();
	expect(n).toBeGreaterThan(8);
	for (let i = 0; i < n; i++) {
		const boite = (await cases.nth(i).boundingBox())!;
		expect(Math.min(boite.width, boite.height)).toBeGreaterThanOrEqual(36);
		// Rien ne dépasse de l'écran, même rogné par la carte.
		expect(boite.x).toBeGreaterThanOrEqual(0);
		expect(boite.x + boite.width).toBeLessThanOrEqual(360);
	}
	const defile = await page.evaluate(() =>
		[
			document.documentElement,
			...document.querySelectorAll('#revStage, #bpStage, .partage-item, .div-potence'),
		].some((el) => el.scrollWidth > el.clientWidth + 1),
	);
	expect(defile).toBe(false);
}

/* Deux entrées au journal, une par soustraction fautive. */
async function exigerDeuxSoustractions(page: Page): Promise<void> {
	await gotoHash(page, 'encadrant');
	const carte = page.locator('.enc-err-lecon');
	await expect(carte).toHaveCount(1);
	await carte.locator('.enc-err-sum').click();
	const entrees = carte.locator('.enc-err-item');
	await expect(entrees).toHaveCount(2);
	for (let i = 0; i < 2; i++) {
		const entree = entrees.nth(i);
		await expect(entree.locator('.enc-err-q')).toContainText(/÷[\s\S]*soustraction/i);
		await expect(entree.locator('.enc-err-donnee')).toHaveText(/:\s*\d/);
		await expect(entree.locator('.enc-err-bonne')).toHaveText(/:\s*\d/);
	}
}

/* ============================================================
   Révision
   ============================================================ */

test('#816 critère 1, révision : potence de la leçon, pas de champ unique, les étapes naissent après le choix', async ({
	page,
}) => {
	const errors = watchErrors(page);
	await preparer(page, true);
	const stage = await ouvrirRevision(page);
	await expect(page.locator('#revInput')).toHaveCount(0);
	await expect(stage.locator('.div-etape')).toHaveCount(0);
	await choisirK(stage, bonK(await lirePotence(stage)));
	await expect(stage.locator('.div-etape')).toHaveCount(1);
	expect(errors).toEqual([]);
});

test('#816 critères 4 et 10, révision : Entrée avance de case en case sans valider ; sur la dernière case, la division juste est réussie', async ({
	page,
}) => {
	const errors = watchErrors(page);
	await preparer(page, true);
	const { stage, op } = await revisionTirage(page, aDeuxEtapes, 'deux étapes');
	await choisirK(stage, bonK(op));
	const e0 = etapeDe(stage, 0);
	await e0.locator('.div-q').focus();
	// Cases vides : Entrée seule fait avancer, et ne valide pas.
	for (const [depuis, vers] of [
		['.div-q', '.div-p'],
		['.div-p', '.div-r'],
		['.div-r', '.div-b'],
	]) {
		await e0.locator(depuis).press('Enter');
		await expect(e0.locator(vers)).toBeFocused();
		await expect(page.locator('.rev-feedback')).toHaveCount(0);
	}
	const liste = etapes(op);
	await remplir(stage, liste);
	await etapeDe(stage, liste.length - 1)
		.locator('.div-r')
		.press('Enter');
	await expect(page.locator('.rev-feedback.ok')).toBeVisible();
	await expect(page.locator('#revStage .wrong')).toHaveCount(0);
	expect(errors).toEqual([]);
});

test('#816 critères 4, 5 et 7, révision : deux soustractions fausses -> cases marquées, message par étape, égalité, deux entrées de journal', async ({
	page,
}) => {
	const errors = watchErrors(page);
	await preparer(page, true);
	const { stage, op } = await revisionTirage(page, aDeuxEtapes, 'deux étapes');
	const liste = deuxFautes(op);
	await poser(stage, op, liste);
	await page.locator('#revValidate').click();

	await expect(page.locator('.rev-feedback.ko')).toBeVisible();
	for (const i of [0, liste.length - 1])
		await expect(etapeDe(stage, i).locator('.div-r')).toHaveClass(/wrong/);
	const messages = stage.locator('.posee-revoir li');
	await expect(messages).toHaveCount(2);
	// Le message désigne l'étape : la soustraction fautive, avec le partiel de l'enfant.
	await expect(messages.first()).toContainText(`${liste[0].partiel} − ${liste[0].p}`);
	const egalite = sansEspaces(await stage.locator('.div-egalite').innerText());
	expect(egalite).toContain(String(op.D));
	expect(egalite).toContain(String(Math.floor(op.D / op.v)));
	await terminerRevision(page);

	await exigerDeuxSoustractions(page);
	expect(errors).toEqual([]);
});

test('#816 critère 9, révision : « Valider » sans premier nombre -> rappel, ni verdict ni journal', async ({
	page,
}) => {
	const errors = watchErrors(page);
	await preparer(page, true);
	const stage = await ouvrirRevision(page);
	await page.locator('#revValidate').click();
	await expect(stage.locator('.div-aide--rappel')).toBeVisible();
	await expect(page.locator('.rev-feedback')).toHaveCount(0);

	// Révision non terminée : la sortie se confirme (#63).
	await gotoHash(page, 'encadrant');
	await page.getByRole('button', { name: 'Oui, arrêter' }).click();
	await gotoHash(page, 'encadrant');
	await expect(page.locator('.enc-block').first()).toBeVisible();
	await expect(page.locator('.enc-err-lecon')).toHaveCount(0);
	expect(errors).toEqual([]);
});

test('#816 critère 8, révision : « Je ne sais pas » sur une potence vide -> verdict neutre, UNE entrée sans tentative', async ({
	page,
}) => {
	const errors = watchErrors(page);
	await preparer(page, true);
	const stage = await ouvrirRevision(page);
	const op = await lirePotence(stage);
	await page.locator('#revGiveUp').click();
	// La méthode (#490) passe avant la réponse.
	await page.locator('#etaySuivant').click();
	await expect(page.locator('.rev-feedback.reveal')).toBeVisible();
	await expect(page.locator('#revStage .wrong')).toHaveCount(0);
	await expect(page.locator('#revStage')).toContainText(String(Math.floor(op.D / op.v)));
	await terminerRevision(page);

	await gotoHash(page, 'encadrant');
	const carte = page.locator('.enc-err-lecon');
	await expect(carte).toHaveCount(1);
	await carte.locator('.enc-err-sum').click();
	await expect(carte.locator('.enc-err-item')).toHaveCount(1);
	await expect(carte.locator('.enc-err-item--passe')).toHaveCount(1);
	expect(errors).toEqual([]);
});

test('#816 critère 10, révision : 4 chiffres à 360 px -> aucun défilement horizontal, cases d’au moins 36 px', async ({
	page,
}) => {
	const errors = watchErrors(page);
	await page.setViewportSize({ width: 360, height: 800 });
	await preparer(page, true);
	const { stage, op } = await revisionTirage(page, (o) => o.chiffres.length === 4, '4 chiffres');
	await poser(stage, op);
	await exigerTientA360(page, stage);
	expect(errors).toEqual([]);
});

/* ============================================================
   Bilan joué à l'écran
   ============================================================ */

test('#816 critères 2, 9 et 11, bilan : potence inachevée validable sans rien signaler, aucune marque avant la fin', async ({
	page,
}) => {
	const errors = watchErrors(page);
	await preparer(page);
	const stage = await lancerBilan(page, 2);
	await expect(page.locator('#bpInput')).toHaveCount(0);
	const valider = page.locator('#bpValider');
	await expect(valider).toHaveAttribute('aria-disabled', 'true');
	const op = await lirePotence(stage);
	await choisirK(stage, bonK(op));
	await etapeDe(stage, 0)
		.locator('.div-q')
		.fill(String(etapes(op)[0].q));
	await expect(valider).not.toHaveAttribute('aria-disabled', 'true');
	await exigerAucuneMarque(page);

	const numero = await page.locator('.bp-question-num').innerText();
	await valider.click();
	// Un seul appui suffit : pas de rappel « il manque des étapes », pas de second tour.
	await expect(page.locator('.bp-question-num')).not.toHaveText(numero);
	await expect(stage.locator('.div-aide--rappel')).toHaveCount(0);
	await expect(stage.locator('.div-etape')).toHaveCount(0);
	await exigerAucuneMarque(page);
	await page.locator('#bpPasser').click();

	await expect(page.locator('.bp-fin-partie .bp-reussites')).toHaveAttribute('data-nombre', '0');
	await expect(page.locator('.bp-erreur')).toHaveCount(2);
	expect(errors).toEqual([]);
});

test('#816 critères 4, 6 et 7, bilan : récapitulatif avec quotient ET reste donnés et attendus, une entrée de journal par étape fautive', async ({
	page,
}) => {
	const errors = watchErrors(page);
	await preparer(page);
	const { stage, op } = await bilanTirage(page, 2);
	const liste = deuxFautes(op);
	await poser(stage, op, liste);
	await exigerAucuneMarque(page);
	const numero = await page.locator('.bp-question-num').innerText();
	await page.locator('#bpValider').click();
	await expect(page.locator('.bp-question-num')).not.toHaveText(numero);
	// Seconde division, juste.
	await expect(stage.locator('.div-etape')).toHaveCount(0);
	await poser(stage, await lirePotence(stage));
	await page.locator('#bpValider').click();

	const fin = page.locator('.bp-fin-partie');
	await expect(fin.locator('.bp-reussites')).toHaveAttribute('data-nombre', '1');
	const erreur = fin.locator('.bp-erreur');
	await expect(erreur).toHaveCount(1);
	expect(sansEspaces(await erreur.locator('.bp-erreur-enonce').innerText())).toContain(
		`${op.D}÷${op.v}`,
	);
	const exiger = async (classe: string, q: number, r: number): Promise<void> => {
		const texte = sansEspaces(await erreur.locator(classe).innerText());
		expect(texte).toMatch(new RegExp(`quotient\\D*0*${q}(?!\\d)`, 'i'));
		expect(texte).toMatch(new RegExp(`reste\\D*${r}(?!\\d)`, 'i'));
	};
	await exiger('.bp-erreur-donnee', quotientEcrit(liste), liste[liste.length - 1].r);
	await exiger('.bp-erreur-attendue', Math.floor(op.D / op.v), op.D % op.v);

	await exigerDeuxSoustractions(page);
	expect(errors).toEqual([]);
});

test('#816 critère 16, bilan : commencé puis repris après rechargement -> même division, potence vide', async ({
	page,
}) => {
	const errors = watchErrors(page);
	await preparer(page);
	const stage = await lancerBilan(page, 2);
	await poser(stage, await lirePotence(stage));
	const numero = await page.locator('.bp-question-num').innerText();
	await page.locator('#bpValider').click();
	await expect(page.locator('.bp-question-num')).not.toHaveText(numero);
	await expect(stage.locator('.div-etape')).toHaveCount(0);
	const op2 = await lirePotence(stage);
	await choisirK(stage, bonK(op2));

	await page.locator('#toolbarBurger').click();
	await page.locator('#btnHome').click();
	await expect(page.locator('#home')).toBeVisible();
	await page.reload({ waitUntil: 'networkidle' });
	await page.locator('.reprise-card .reprise-continue').click();

	await expect(stage.locator('.div-potence')).toBeVisible();
	expect(await lirePotence(stage)).toEqual(op2);
	await expect(stage.locator('.div-etape')).toHaveCount(0);
	await expect(stage.locator('.div-chiffre.est-pris')).toHaveCount(0);
	expect(errors).toEqual([]);
});

/* ============================================================
   Bilan envoyé par lien
   ============================================================ */

const OP_A: Op = { D: 618, v: 3, chiffres: [6, 1, 8] };
const OP_B: Op = { D: 157, v: 3, chiffres: [1, 5, 7] };

async function ouvrirEnvoi(page: Page, ops = [OP_A, OP_B]): Promise<Locator> {
	await preparer(page);
	const code = await codeDe({
		...envoiBilanDe([
			{
				lecon: LECON,
				exercices: ops.map((o) => ({
					type: 'divisionPosee' as const,
					dividende: o.D,
					diviseur: o.v,
				})),
			},
		]),
		niveau: 'cm1',
	});
	await gotoHash(page, `envoi/${code}`);
	await page.locator('#partageCommencer').click();
	const items = page.locator('.partage-item');
	await expect(items).toHaveCount(ops.length);
	await expect(items.locator('.div-potence'), 'potences de la séance partagée').toHaveCount(
		ops.length,
		{
			timeout: 3000,
		},
	);
	return items;
}

const valeurs = (item: Locator): Promise<string[]> =>
	item.locator('.div-case').evaluateAll((els) => els.map((e) => (e as HTMLInputElement).value));

async function reponsesDuLien(page: Page) {
	await expect(page.locator('#partageLien')).toHaveValue(/#resultat\//);
	const lien = await page.locator('#partageLien').inputValue();
	const r = await decoderResultat(lien.slice(lien.indexOf('#resultat/') + '#resultat/'.length));
	if (!r.ok) throw new Error(`résultat non décodable : ${r.raison}`);
	return r.valeur.reponses;
}

test('#816 critère 3, lien : deux divisions sur la page, chacune sa potence, indépendantes', async ({
	page,
}) => {
	const errors = watchErrors(page);
	const items = await ouvrirEnvoi(page);
	const [a, b] = [items.nth(0), items.nth(1)];
	expect(await lirePotence(a)).toEqual(OP_A);
	expect(await lirePotence(b)).toEqual(OP_B);

	await poser(a, OP_A);
	await expect(b.locator('.div-etape')).toHaveCount(0);
	await expect(b.locator('.div-chiffre.est-pris')).toHaveCount(0);
	const avant = await valeurs(a);

	await poser(b, OP_B);
	expect(await valeurs(a)).toEqual(avant);
	await expect(a.locator('.div-chiffre.est-pris')).toHaveCount(bonK(OP_A));
	await expect(b.locator('.div-chiffre.est-pris')).toHaveCount(bonK(OP_B));
	expect(errors).toEqual([]);
});

test('#816 critère 8, lien : « Je ne sais pas » vide la potence, décocher la restitue, écrire décoche', async ({
	page,
}) => {
	const errors = watchErrors(page);
	const items = await ouvrirEnvoi(page);
	const [a, b] = [items.nth(0), items.nth(1)];
	const jnsp = a.locator('.partage-jnsp input');
	await poser(a, OP_A);
	const saisies = await valeurs(a);

	await jnsp.check();
	expect((await valeurs(a)).join('')).toBe('');
	await jnsp.uncheck();
	expect(await valeurs(a)).toEqual(saisies);
	await jnsp.check();
	// Toucher de nouveau la potence décoche.
	if ((await a.locator('.div-etape').count()) === 0) await choisirK(a, bonK(OP_A));
	await etapeDe(a, 0).locator('.div-q').fill('2');
	await expect(jnsp).not.toBeChecked();

	// Potence jamais touchée + « Je ne sais pas » : non tentée dans le résultat envoyé.
	await b.locator('.partage-jnsp input').check();
	await page.locator('#partageFini').click();
	await expect(page.locator('#partageFin')).toBeVisible();
	const reponses = await reponsesDuLien(page);
	expect(reponses[1].statut).toBe('jnsp');
	expect(reponses[1].saisie).toBe('');
	expect(errors).toEqual([]);
});

test('#816 critères 6 et 11, lien : rien avant « J’ai fini », puis correction avec quotient et reste', async ({
	page,
}) => {
	const errors = watchErrors(page);
	const items = await ouvrirEnvoi(page);
	await poser(items.nth(0), OP_A);
	const fausse = etapes(OP_B);
	fausse[fausse.length - 1].r = 2; // reste attendu : 1
	await poser(items.nth(1), OP_B, fausse);
	await exigerAucuneMarque(page);

	await page.locator('#partageFini').click();
	await expect(page.locator('#partageFin')).toBeVisible();
	const reponses = await reponsesDuLien(page);
	expect(reponses.map((r) => r.statut)).toEqual(['juste', 'faux']);
	expect(reponses[1].saisie).toMatch(/quotient\D*52[\s\S]*reste\D*2/i);
	expect(reponses[1].attendue).toMatch(/quotient\D*52[\s\S]*reste\D*1/i);

	await page.locator('#partageVoirCorrection').click();
	// L'attendu, sous l'une ou l'autre forme : en mots, ou par l'égalité de la leçon.
	await expect(items.nth(1)).toContainText(
		/quotient\D*52[\s\S]*reste\D*1|157\s*=\s*\(?\s*3\s*×\s*52\s*\)?\s*\+\s*1/i,
	);
	expect(errors).toEqual([]);
});

test('#816 critère 10, bilan : 4 chiffres à 360 px -> aucun défilement horizontal, cases d’au moins 36 px', async ({
	page,
}) => {
	await page.setViewportSize({ width: 360, height: 800 });
	await preparer(page);
	for (let i = 0; i < MAX_TIRAGES; i++) {
		const stage = await lancerBilan(page, 1);
		const op = await lirePotence(stage);
		if (op.chiffres.length !== 4) continue;
		await poser(stage, op);
		await exigerTientA360(page, stage);
		return;
	}
	throw new Error('Aucun dividende à 4 chiffres');
});

test('#816 critère 10, lien : 4 chiffres à 360 px -> aucun défilement horizontal, cases d’au moins 36 px', async ({
	page,
}) => {
	await page.setViewportSize({ width: 360, height: 800 });
	const op: Op = { D: 4823, v: 2, chiffres: [4, 8, 2, 3] };
	const items = await ouvrirEnvoi(page, [op]);
	await poser(items.first(), op);
	await exigerTientA360(page, items.first());
});

/* ============================================================
   Compléments après relecture
   ============================================================ */

/* Ce qu'une potence montre : chiffres pris, étapes affichées, contenu des cases. */
const etatPotence = async (racine: Locator) => ({
	pris: await racine.locator('.div-chiffre.est-pris').count(),
	etapes: await racine.locator('.div-etape').count(),
	cases: await valeurs(racine),
});

test('#816 critère 8, lien : décocher « Je ne sais pas » restitue une potence PARTIELLE (forme courte du zéro comprise)', async ({
	page,
}) => {
	const errors = watchErrors(page);
	const a = (await ouvrirEnvoi(page)).nth(0);
	const [e0, , e2] = etapes(OP_A);
	await choisirK(a, bonK(OP_A));
	await remplir(a, [e0]);
	await etapeDe(a, 0).locator('.div-b').fill(String(e0.b));
	// Zéro au quotient en forme courte : ni produit ni reste, seulement le chiffre abaissé.
	await etapeDe(a, 1).locator('.div-q').fill('0');
	await etapeDe(a, 1).locator('.div-b').fill('8');
	// Dernière étape à moitié remplie.
	await etapeDe(a, 2).locator('.div-q').fill(String(e2.q));
	await etapeDe(a, 2).locator('.div-p').fill(String(e2.p));
	const avant = await etatPotence(a);
	expect(avant.etapes).toBe(3);

	const jnsp = a.locator('.partage-jnsp input');
	await jnsp.check();
	expect((await valeurs(a)).join('')).toBe('');
	await jnsp.uncheck();
	expect(await etatPotence(a)).toEqual(avant);
	expect(errors).toEqual([]);
});

test('#816 critères 7 et 8, révision : « Je ne sais pas » sur une potence remplie et fausse -> une entrée par étape fautive, aucune « sans tentative »', async ({
	page,
}) => {
	const errors = watchErrors(page);
	await preparer(page, true);
	const { stage, op } = await revisionTirage(page, aDeuxEtapes, 'deux étapes');
	await poser(stage, op, deuxFautes(op));
	await page.locator('#revGiveUp').click();
	await page.locator('#etaySuivant').click();
	await expect(page.locator('.rev-feedback.reveal')).toBeVisible();
	await terminerRevision(page);

	await exigerDeuxSoustractions(page);
	await expect(page.locator('.enc-err-item--passe')).toHaveCount(0);
	expect(errors).toEqual([]);
});

test('#816 critère 7, lien : deux étapes fausses -> deux entrées côté encadrant', async ({
	page,
}) => {
	const errors = watchErrors(page);
	const items = await ouvrirEnvoi(page);
	await poser(items.nth(0), OP_A);
	await poser(items.nth(1), OP_B, deuxFautes(OP_B));
	await page.locator('#partageFini').click();
	await expect(page.locator('#partageFin')).toBeVisible();

	await exigerDeuxSoustractions(page);
	expect(errors).toEqual([]);
});

/* Étape 0 sans reste, chiffre abaissé écrit : Entrée sur ce dernier champ affiché mène à la
   case vide. Le reste est ensuite à écrire par l'appelant. */
async function entreeSurEtapeInachevee(racine: Locator, op: Op): Promise<void> {
	const e0 = etapes(op)[0];
	await choisirK(racine, bonK(op));
	const loc = etapeDe(racine, 0);
	await loc.locator('.div-q').fill(String(e0.q));
	await loc.locator('.div-p').fill(String(e0.p));
	await loc.locator('.div-b').fill(String(e0.b));
	await loc.locator('.div-b').press('Enter');
	await expect(loc.locator('.div-r')).toBeFocused();
	await expect(racine.locator('.div-etape')).toHaveCount(1);
}

test('#816 critère 9, révision : Entrée sur une étape inachevée mène à la case vide, sans verdict', async ({
	page,
}) => {
	const errors = watchErrors(page);
	await preparer(page, true);
	const { stage, op } = await revisionTirage(page, aDeuxEtapes, 'deux étapes');
	await entreeSurEtapeInachevee(stage, op);
	await expect(page.locator('.rev-feedback')).toHaveCount(0);
	expect(errors).toEqual([]);
});

test('#816 critère 9, bilan : Entrée sur une étape inachevée ne rend pas la réponse ; sur la toute dernière case, elle la rend', async ({
	page,
}) => {
	const errors = watchErrors(page);
	await preparer(page);
	const { stage, op } = await bilanTirage(page, 2);
	const numero = await page.locator('.bp-question-num').innerText();
	await entreeSurEtapeInachevee(stage, op);
	await expect(page.locator('.bp-question-num')).toHaveText(numero);

	const liste = etapes(op);
	await remplir(stage, liste);
	await etapeDe(stage, liste.length - 1)
		.locator('.div-r')
		.press('Enter');
	await expect(page.locator('.bp-question-num')).not.toHaveText(numero);
	expect(errors).toEqual([]);
});

test('#816 critère 5, révision : après une erreur, #revStatus dit l’égalité et le bloc « à revoir » n’est pas une seconde région live', async ({
	page,
}) => {
	const errors = watchErrors(page);
	await preparer(page, true);
	const stage = await ouvrirRevision(page);
	const op = await lirePotence(stage);
	const liste = etapes(op);
	liste[liste.length - 1].r += 1;
	await poser(stage, op, liste);
	await page.locator('#revValidate').click();

	await expect(stage.locator('.posee-revoir')).toBeVisible();
	const egalite = await stage.locator('.div-egalite strong').innerText();
	expect(sansEspaces(egalite)).toContain(String(op.D));
	await expect(page.locator('#revStatus')).toContainText(egalite);
	await expect(stage.locator('.posee-revoir')).not.toHaveAttribute('role', 'status');
	expect(errors).toEqual([]);
});

/* La carte dit l'opération : en toutes lettres à l'écran, et comme nom du groupe. */
async function exigerCarteNommee(racine: Locator, op: Op): Promise<void> {
	expect(sansEspaces(await racine.locator('.div-op').innerText())).toBe(`${op.D}÷${op.v}`);
	const hote = racine.locator('.div-hote');
	await expect(hote).toHaveAttribute('role', 'group');
	await expect(hote).toHaveAccessibleName(`Division ${op.D} divisé par ${op.v}`);
	await expect(racine.locator('.div-diviseur')).not.toHaveAttribute('aria-label', /.*/);
}

test('#816 a11y, révision : la carte montre l’opération, la potence est un groupe nommé', async ({
	page,
}) => {
	const errors = watchErrors(page);
	await preparer(page, true);
	const stage = await ouvrirRevision(page);
	await exigerCarteNommee(stage, await lirePotence(stage));
	expect(errors).toEqual([]);
});

test('#816 a11y, bilan : la carte montre l’opération, la potence est un groupe nommé', async ({
	page,
}) => {
	const errors = watchErrors(page);
	await preparer(page);
	const stage = await lancerBilan(page, 1);
	await exigerCarteNommee(stage, await lirePotence(stage));
	expect(errors).toEqual([]);
});

test('#816 a11y, lien : chaque carte montre son opération, chaque potence a son propre nom', async ({
	page,
}) => {
	const errors = watchErrors(page);
	const items = await ouvrirEnvoi(page);
	await exigerCarteNommee(items.nth(0), OP_A);
	await exigerCarteNommee(items.nth(1), OP_B);
	expect(errors).toEqual([]);
});

test('#816 critère 3, lien : Entrée sur la dernière case mène à la potence suivante, puis à « J’ai fini »', async ({
	page,
}) => {
	const errors = watchErrors(page);
	const items = await ouvrirEnvoi(page);
	const [a, b] = [items.nth(0), items.nth(1)];
	const entreeFinale = (item: Locator, op: Op): Promise<void> =>
		etapeDe(item, etapes(op).length - 1)
			.locator('.div-r')
			.press('Enter');

	await poser(a, OP_A);
	await entreeFinale(a, OP_A);
	await expect(b.locator(':focus')).toHaveCount(1);
	await poser(b, OP_B);
	await entreeFinale(b, OP_B);
	await expect(page.locator('#partageFini')).toBeFocused();
	// Entrée ne termine pas la séance à la place de l'enfant.
	await expect(page.locator('#partageFin')).toHaveCount(0);
	expect(errors).toEqual([]);
});

test('#816 critère 8, lien : décocher « Je ne sais pas » restitue l’étape VIDE apparue après une étape complète', async ({
	page,
}) => {
	const errors = watchErrors(page);
	const a = (await ouvrirEnvoi(page)).nth(0);
	const [e0] = etapes(OP_A);
	await choisirK(a, bonK(OP_A));
	await remplir(a, [e0]);
	await etapeDe(a, 0).locator('.div-b').fill(String(e0.b));
	await expect(etapeDe(a, 1).locator('.div-q')).toHaveValue('');
	const avant = await etatPotence(a);
	expect(avant.etapes).toBe(2);

	const jnsp = a.locator('.partage-jnsp input');
	await jnsp.check();
	await expect(etapeDe(a, 1)).toHaveCount(0);
	await jnsp.uncheck();
	expect(await etatPotence(a)).toEqual(avant);
	expect(errors).toEqual([]);
});

/* ---------- Critère 17 : Entrée sur une potence incomplète ---------- */

/* Tout est juste, puis le produit de la dernière étape est effacé : Entrée sur le reste
   (dernière case affichée) doit y mener. Vrai aussi pour un 0 au quotient : la ligne
   « 0 × d = 0 », commencée par son reste, est à finir. */
async function entreeDerniereEtapeInachevee(racine: Locator, op: Op): Promise<Locator> {
	const liste = etapes(op);
	await poser(racine, op, liste);
	const derniere = etapeDe(racine, liste.length - 1);
	await derniere.locator('.div-p').fill('');
	await derniere.locator('.div-r').press('Enter');
	await expect(derniere.locator('.div-p')).toBeFocused();
	return derniere;
}

test('#816 critère 17, révision : dernière étape inachevée + Entrée -> case vide, ni verdict ni journal', async ({
	page,
}) => {
	const errors = watchErrors(page);
	await preparer(page, true);
	const { stage, op } = await revisionTirage(page, aDeuxEtapes, 'deux étapes');
	await entreeDerniereEtapeInachevee(stage, op);
	await expect(page.locator('.rev-feedback')).toHaveCount(0);

	// Révision non terminée : la sortie se confirme (#63).
	await gotoHash(page, 'encadrant');
	await page.getByRole('button', { name: 'Oui, arrêter' }).click();
	await gotoHash(page, 'encadrant');
	await expect(page.locator('.enc-block').first()).toBeVisible();
	await expect(page.locator('.enc-err-lecon')).toHaveCount(0);
	expect(errors).toEqual([]);
});

test('#816 critère 17, bilan : dernière étape inachevée + Entrée -> case vide, réponse non rendue', async ({
	page,
}) => {
	const errors = watchErrors(page);
	await preparer(page);
	const { stage, op } = await bilanTirage(page, 2);
	const numero = await page.locator('.bp-question-num').innerText();
	const derniere = await entreeDerniereEtapeInachevee(stage, op);
	await expect(page.locator('.bp-question-num')).toHaveText(numero);

	await derniere.locator('.div-p').fill(String(etapes(op).at(-1)!.p));
	await derniere.locator('.div-r').press('Enter');
	await expect(page.locator('.bp-question-num')).not.toHaveText(numero);
	expect(errors).toEqual([]);
});

test('#816 critère 17, lien : dernière étape inachevée + Entrée -> le focus reste dans la même potence ; forme courte complète -> suite', async ({
	page,
}) => {
	const errors = watchErrors(page);
	const court: Op = { D: 60, v: 3, chiffres: [6, 0] };
	const items = await ouvrirEnvoi(page, [court, OP_B]);
	const [a, b] = [items.nth(0), items.nth(1)];
	// 60 ÷ 3 en forme courte : rien n'est attendu après le 0 du quotient.
	await choisirK(a, 1);
	await remplir(a, etapes(court).slice(0, 1));
	await etapeDe(a, 0).locator('.div-b').fill('0');
	await etapeDe(a, 1).locator('.div-q').fill('0');
	// Ligne « 0 × 3 = 0 » commencée par son reste : son produit est attendu, sinon elle serait
	// comptée fausse.
	await etapeDe(a, 1).locator('.div-r').fill('0');
	await etapeDe(a, 1).locator('.div-r').press('Enter');
	await expect(etapeDe(a, 1).locator('.div-p')).toBeFocused();
	await etapeDe(a, 1).locator('.div-r').fill('');
	await etapeDe(a, 1).locator('.div-q').press('Enter');
	await expect(b.locator(':focus')).toHaveCount(1);

	await entreeDerniereEtapeInachevee(b, OP_B);
	await expect(page.locator('#partageFini')).not.toBeFocused();
	expect(errors).toEqual([]);
});
