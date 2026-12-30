/* ============================================================
   Smoke e2e — Algèbre (#826, CM1, tranche A) : nouvelle carte, égalités à trous (case ou
   lettre), programme de calcul, suite de nombres.

   Le tirage est aléatoire : les réponses sont RECALCULÉES depuis l'énoncé affiché, jamais
   lues dans `data-answer`, sinon le test validerait ce que l'appli croit juste.

   Seule exception : les mesures de largeur (R1, R4, R6) ne prouvent rien sur un tirage
   facile. `figerSerie` impose alors le PIRE CAS au module de tirage servi par Vite ; le
   rendu, la correction et les styles restent ceux de l'appli.
   ============================================================ */
import { test, expect, type Locator, type Page } from '@playwright/test';
import { gotoHash, horsDecembre, seedAideVue, watchErrors } from './helpers';

const CASE = 'math-nombre-manquant';
const LETTRE = 'math-lettre-inconnue';
const PROG = 'math-programme-calcul';
const SUITE = 'math-suite-nombres';
const LECONS = [CASE, LETTRE, PROG, SUITE];
const CARRE = '\u25A1';

/* Posé AVANT `gotoHash`, dont l'amorçage préserve le niveau déjà fixé. */
const profil = (niveau: 'ce2' | 'cm1') =>
	`localStorage.setItem('ludaskia_profiles', JSON.stringify({ list: [{ uuid: 'e2e', name: 'E2E', emoji: '\\uD83E\\uDD8A', updatedAt: 1, niveauReference: '${niveau}' }], active: 'e2e' }));
	localStorage.removeItem('ludaskia_encadrant_lock');`;

async function ouvrir(page: Page, hash: string): Promise<void> {
	await page.addInitScript(profil('cm1'));
	await gotoHash(page, hash);
}

/* Remplace le retour d'une série de tirage par des items choisis (mesures de largeur).
   `retour` dépend du rang `i` : la fiche écarte les énoncés en double. */
async function figerSerie(page: Page, module: string, retour: string): Promise<void> {
	let applique = false;
	await page.route(`**/src/data/maths/${module}.ts*`, async (route) => {
		const reponse = await route.fetch();
		const source = await reponse.text();
		const cible = 'return sample(serie, serie.length, r);';
		applique = source.includes(cible);
		await route.fulfill({
			response: reponse,
			body: source.replace(cible, `return serie.map((_, i) => (${retour}));`),
		});
	});
	page.on('load', () => expect(applique, `série de ${module} non figée`).toBe(true));
}

/* ---------- Lecture des énoncés et calcul des réponses ---------- */

/* L'énoncé affiché d'un item, le champ (case ou ligne) remplacé par « ? ». */
interface Lu {
	eq: string;
	etapes: string[];
	depart: string;
	suite: string;
}

async function lireItems(items: Locator): Promise<Lu[]> {
	return items.evaluateAll((ops) =>
		ops.map((op) => {
			const texte = (el: Element | null): string => {
				if (!el) return '';
				const copie = el.cloneNode(true) as Element;
				copie
					.querySelectorAll('.egalite-case')
					.forEach((c) => c.replaceWith(document.createTextNode('?')));
				copie.querySelectorAll('.mark, input, .ans-corrige').forEach((c) => c.remove());
				return (copie.textContent ?? '').trim();
			};
			return {
				eq: texte(op.querySelector('.egalite-eq')),
				etapes: [...op.querySelectorAll('.programme-etapes li')].map(texte),
				depart: texte(op.querySelector('.programme-depart strong')),
				suite: texte(op.querySelector('.suite')),
			};
		}),
	);
}

/* Les espaces séparant les milliers disparaissent avant lecture des nombres. */
const compact = (t: string) => t.replace(/(\d)\s(?=\d{3})/g, '$1').replace(/\s+/g, ' ');

function resoudreEgalite(eq: string): number {
	const t = compact(eq);
	const m = t.match(/^(.+) = (.+)$/);
	if (!m) throw new Error(`Égalité illisible : « ${eq} »`);
	const [operation, resultat] = /[+\-×÷]/.test(m[1]) ? [m[1], m[2]] : [m[2], m[1]];
	const o = operation.match(/^(\S+) ([+\-×÷]) (\S+)$/);
	if (!o) throw new Error(`Opération illisible : « ${eq} »`);
	const [, x, op, y] = o;
	const c = Number(resultat);
	const enPremier = Number.isNaN(Number(x));
	const k = Number(enPremier ? y : x);
	const v = {
		'+': c - k,
		'-': enPremier ? c + k : k - c,
		'×': c / k,
		'÷': enPremier ? c * k : k / c,
	}[op as '+' | '-' | '×' | '÷'];
	if (!Number.isInteger(v)) throw new Error(`Réponse non entière : « ${eq} » → ${v}`);
	return v;
}

function resoudreProgramme(lu: Lu): number {
	return lu.etapes.reduce((v, e) => {
		const m = e.match(/^(Ajoute|Soustrais|Multiplie par) (\d+)\.$/);
		if (!m) throw new Error(`Étape illisible : « ${e} »`);
		const n = Number(m[2]);
		return m[1] === 'Ajoute' ? v + n : m[1] === 'Soustrais' ? v - n : v * n;
	}, Number(lu.depart));
}

function lireSuite(suite: string) {
	const t = compact(suite)
		.split(';')
		.map((s) => s.trim())
		.filter(Boolean)
		.map(Number);
	if (t.length !== 4 || t.some(Number.isNaN)) throw new Error(`Suite illisible : « ${suite} »`);
	const [a, b, c, d] = t;
	const additive = b - a === c - b;
	const juste = additive ? d + (b - a) : d * (b / a);
	/* Ambiguë : les deux premiers termes admettent aussi l'autre règle. */
	const ambigue = a > 0 && (b === 2 * a || b === 3 * a);
	const concurrente = !ambigue ? null : additive ? d * (b / a) : d + (b - a);
	return { juste, concurrente };
}

const resoudre = (lecon: string, lu: Lu): number =>
	lecon === PROG
		? resoudreProgramme(lu)
		: lecon === SUITE
			? lireSuite(lu.suite).juste
			: resoudreEgalite(lu.eq);

const champs = (page: Page) => page.locator('input.ans');
const marque = async (page: Page, i: number) => {
	const id = await champs(page).nth(i).getAttribute('id');
	return page.locator(`.mark[data-for="${id}"]`);
};

async function ouvrirFiche(page: Page, lecon: string): Promise<Lu[]> {
	await ouvrir(page, `lecon-${lecon}`);
	await expect(champs(page)).toHaveCount(8);
	return lireItems(page.locator('.conj-op'));
}

/* Le texte de la page sans « □ » brut : la case est toujours DESSINÉE. */
async function sansCarreBrut(zone: Locator): Promise<void> {
	expect(await zone.evaluate((el) => el.textContent ?? '')).not.toContain(CARRE);
}

test.beforeEach(async ({ page }) => {
	await horsDecembre(page);
	await seedAideVue(page);
});

/* ---------- La carte ---------- */

test('#826 : la carte Algèbre liste les quatre leçons au CM1', async ({ page }) => {
	const errors = watchErrors(page);
	await ouvrir(page, 'categorie-math-algebre');
	for (const id of LECONS)
		await expect(page.locator(`.lesson-item[data-id="${id}"]`)).toBeVisible();
	await expect(page.locator('.cat-empty')).toHaveCount(0);
	expect(errors).toEqual([]);
});

test('#826 : au CE2, la carte ouvre sur « Bientôt disponible », sans aucune leçon', async ({
	page,
}) => {
	const errors = watchErrors(page);
	await page.addInitScript(profil('ce2'));
	await gotoHash(page, 'categorie-math-algebre');
	await expect(page.locator('.cat-empty-title')).toContainText('Bientôt disponible');
	await expect(page.locator('.lesson-item')).toHaveCount(0);
	expect(errors).toEqual([]);
});

/* ---------- Les fiches ---------- */

for (const lecon of LECONS) {
	test(`#826 fiche ${lecon} : la saisie juste est validée, la fausse corrigée`, async ({
		page,
	}) => {
		const errors = watchErrors(page);
		const lus = await ouvrirFiche(page, lecon);
		const justes = lus.map((lu) => resoudre(lecon, lu));

		if (lecon === CASE || lecon === LETTRE) {
			// D2 : la case EST le champ, DANS l'égalité. D3 : « n = [champ] » sous l'égalité.
			const dans = lecon === CASE ? '.egalite-eq input.ans' : '.egalite-ligne input.ans';
			await expect(page.locator(`.conj-op ${dans}`)).toHaveCount(8);
			await sansCarreBrut(page.locator('.conj-list'));
		}
		if (lecon === LETTRE) {
			for (const op of await page.locator('.conj-op').all()) {
				const eq = (await op.locator('.egalite-eq').boundingBox())!;
				const ligne = op.locator('.egalite-ligne');
				await expect(ligne).toHaveText(/^\s*[nab] =/);
				expect((await ligne.boundingBox())!.y).toBeGreaterThanOrEqual(eq.y + eq.height - 1);
			}
		}
		if (lecon === PROG) {
			await expect(page.locator('.conj-op ol')).toHaveCount(8);
			for (const lu of lus) {
				expect(lu.etapes.length).toBeGreaterThanOrEqual(2);
				expect(lu.etapes.length).toBeLessThanOrEqual(3);
			}
		}

		// Premier item faux, les sept autres justes.
		for (let i = 0; i < 8; i++)
			await champs(page)
				.nth(i)
				.fill(String(i === 0 ? justes[i] + 1000 : justes[i]));
		await page.locator('#btnVerify').click();
		await expect(page.locator('.mark.correct')).toHaveCount(7);
		await expect(page.locator('.mark.wrong')).toHaveCount(1);
		await expect((await marque(page, 0)).locator('.correction-saisie')).toContainText(
			new RegExp(`\\b${justes[0]}\\b`),
		);
		expect(errors).toEqual([]);
	});
}

/* Une fiche compte toujours au moins deux suites × et une + ambiguë. */
test('#826 suite ambiguë : la règle concurrente reçoit une correction ciblée', async ({ page }) => {
	const errors = watchErrors(page);
	const suites = (await ouvrirFiche(page, SUITE)).map((lu) => lireSuite(lu.suite));
	const visees = suites.flatMap((s, i) =>
		s.concurrente !== null && s.concurrente !== s.juste ? [i] : [],
	);
	expect(visees.length).toBeGreaterThanOrEqual(3);
	for (const i of visees) await champs(page).nth(i).fill(String(suites[i].concurrente));
	await page.locator('#btnVerify').click();
	for (const i of visees)
		// Exigence : la correction dit que la règle tentée ne tient pas jusqu'au bout.
		await expect((await marque(page, i)).locator('.correction-saisie')).toContainText(
			/marche de .* mais pas de/,
		);
	expect(errors).toEqual([]);
});

/* ---------- Smartphone à 360 px ---------- */

test.describe('à 360 px', () => {
	test.use({ viewport: { width: 360, height: 740 } });

	/* Débordement de la page et de chaque carte d'exercice (0 attendu). */
	const debordements = (page: Page) =>
		page.evaluate(() => {
			const largeur = document.documentElement.clientWidth;
			const carte = document.querySelector('.conj-op')!.closest('.page, .card, .sheet, section');
			const zones = [document.documentElement, carte, ...document.querySelectorAll('.conj-op')];
			return {
				zones: Math.max(...zones.map((z) => (z ? z.scrollWidth - z.clientWidth : 0))),
				// Un élément peut sortir de l'écran sans créer de défilement (parent masqué).
				horsEcran: Math.max(
					...[...document.querySelectorAll('.conj-op *:not(.sr-only)')]
						.filter((e) => !e.closest('.sr-only'))
						.map((e) => e.getBoundingClientRect().right - largeur),
				),
			};
		});

	const PIRES = [
		"{ op: '+', connu: 500 + 10 * i, resultat: 1000, inconnueEnPremier: true, retournee: true }",
		"{ op: '-', connu: 990, resultat: 490 - 10 * i, inconnueEnPremier: false, retournee: false }",
	];
	for (const lecon of [CASE, LETTRE]) {
		for (const [rang, pire] of PIRES.entries()) {
			test(`#826 R1/R6 ${lecon}, pire égalité ${rang + 1} : rien ne déborde, avant et après une erreur`, async ({
				page,
			}) => {
				const errors = watchErrors(page);
				await figerSerie(page, 'egalites-trous', pire);
				const lus = await ouvrirFiche(page, lecon);
				expect(compact(lus[0].eq)).toMatch(/1000|990/);

				const avant = await debordements(page);
				expect(avant.zones).toBeLessThanOrEqual(0);
				expect(avant.horsEcran).toBeLessThanOrEqual(0.5);

				for (let i = 0; i < 8; i++) await champs(page).nth(i).fill('750');
				await page.locator('#btnVerify').click();
				await expect(page.locator('.mark.wrong')).toHaveCount(8);
				const apres = await debordements(page);
				expect(apres.zones).toBeLessThanOrEqual(0);
				expect(apres.horsEcran).toBeLessThanOrEqual(0.5);

				// La marque est sous la ligne qui porte le champ, hors de l'égalité.
				await expect(page.locator('.egalite-eq .mark, .egalite-ligne .mark')).toHaveCount(0);
				for (const i of [0, 7]) {
					const champ = (await champs(page).nth(i).boundingBox())!;
					const m = (await (await marque(page, i)).boundingBox())!;
					expect(m.y).toBeGreaterThanOrEqual(champ.y + champ.height - 1);
				}
				expect(errors).toEqual([]);
			});
		}
	}

	test('#826 R4 : le champ de la suite reste sur la ligne du dernier terme', async ({ page }) => {
		const errors = watchErrors(page);
		// « 57 ; 114 ; 228 ; 456 ; [champ] » et voisines : le champ partait seul à la ligne.
		await figerSerie(page, 'suites-nombres', "{ depart: 53 + i, regle: { op: '×', pas: 2 } }");
		await ouvrirFiche(page, SUITE);
		const mesures = await page.locator('.conj-op').evaluateAll((ops) =>
			ops.map((op) => {
				const input = op.querySelector('input.ans')!;
				// Dernier nombre écrit AVANT le champ, quel que soit l'emballage.
				const walker = document.createTreeWalker(op, NodeFilter.SHOW_TEXT);
				const range = document.createRange();
				for (let n = walker.nextNode(); n; n = walker.nextNode()) {
					if (!(input.compareDocumentPosition(n) & Node.DOCUMENT_POSITION_PRECEDING)) continue;
					const nombres = [...n.textContent!.matchAll(/\d+/g)];
					const dernier = nombres[nombres.length - 1];
					if (!dernier) continue;
					range.setStart(n, dernier.index);
					range.setEnd(n, dernier.index + dernier[0].length);
				}
				const terme = range.getBoundingClientRect();
				const champ = input.getBoundingClientRect();
				return {
					milieu: (terme.top + terme.bottom) / 2,
					haut: champ.top,
					bas: champ.bottom,
					droite: champ.right,
				};
			}),
		);
		expect(mesures).toHaveLength(8);
		for (const m of mesures) {
			expect(m.milieu).toBeGreaterThan(m.haut);
			expect(m.milieu).toBeLessThan(m.bas);
			expect(m.droite).toBeLessThanOrEqual(360);
		}
		expect((await debordements(page)).zones).toBeLessThanOrEqual(0);
		expect(errors).toEqual([]);
	});
});

/* ---------- Sprint ---------- */

async function lancerSprint(page: Page, categorie: string, lecon: string): Promise<void> {
	await gotoHash(page, `bilan-cat-${categorie}`);
	await page.locator('#bcSelectNone').click();
	await page.locator(`.bc-lesson-check[value="${lecon}"]`).check();
	await page.locator('.bc-mode-radio[value="sprint"]').check();
	await page.locator('#bcRun').click();
	await expect(page.locator('#sprintTime')).toBeVisible();
}

test('#826 R2/D11 : au sprint, champ nommé et case dessinée, question puis correction', async ({
	page,
}) => {
	const errors = watchErrors(page);
	await page.addInitScript(profil('cm1'));
	await lancerSprint(page, 'math-algebre', CASE);
	const question = page.locator('.sprint-q');

	const verifierEgalite = async () => {
		await expect(question.locator('.case-inconnue')).toHaveCount(1);
		// Enveloppée : posée à nu dans le flex, la case ferait une colonne à part.
		await expect(page.locator('.sprint-q > .case-inconnue')).toHaveCount(0);
		await expect(question).not.toContainText('donc');
		await sansCarreBrut(question);
	};

	await expect(page.locator('#sprintInput')).toHaveAccessibleName(/\d/);
	await verifierEgalite();
	const eq = await question.evaluate((el) => {
		const copie = el.querySelector('.egalite-eq')!.cloneNode(true) as Element;
		copie.querySelector('.case-inconnue')!.replaceWith(document.createTextNode('n'));
		copie.querySelectorAll('.sr-only').forEach((e) => e.remove());
		return copie.textContent!.trim();
	});

	await page.locator('#sprintInput').fill(String(resoudreEgalite(eq) + 1000));
	await page.locator('#sprintInput').press('Enter');
	await expect(page.locator('#sprintContinue')).toBeVisible();
	await verifierEgalite();
	expect(errors).toEqual([]);
});

test('#826 R7 : les cases de brouillon du sprint ont un nom accessible', async ({ page }) => {
	const errors = watchErrors(page);
	await lancerSprint(page, 'math-calcul-mental', 'math-decomposer-multiplication');
	const brouillons = page.locator('.sprint-free');
	await expect(brouillons.first()).toBeVisible();
	for (const champ of await brouillons.all()) await expect(champ).toHaveAccessibleName(/\S/);
	expect(errors).toEqual([]);
});

/* ---------- Journal, récapitulatif, aide ---------- */

test('#826 crit. 2 et R3 : erreurs au journal encadrant, case dessinée', async ({ page }) => {
	const errors = watchErrors(page);
	const donnees: Record<string, { saisie: string; juste: string }> = {};
	for (const lecon of [CASE, PROG]) {
		const lus = await ouvrirFiche(page, lecon);
		const juste = resoudre(lecon, lus[0]);
		donnees[lecon] = { saisie: String(juste + 1000), juste: String(juste) };
		await champs(page).first().fill(donnees[lecon].saisie);
		await page.locator('#btnVerify').click();
		await expect(page.locator('.mark.wrong')).toHaveCount(1);
	}

	await gotoHash(page, 'encadrant');
	const cartes = page.locator('.enc-err-lecon');
	await expect(cartes).toHaveCount(2);
	for (const sommaire of await cartes.locator('.enc-err-sum').all()) await sommaire.click();

	for (const [marqueur, lecon] of [
		['.case-inconnue', CASE],
		['Nombre de départ', PROG],
	]) {
		const carte = cartes.filter({
			has: marqueur.startsWith('.')
				? page.locator(marqueur)
				: page.locator('.enc-err-q', { hasText: marqueur }),
		});
		await expect(carte, lecon).toHaveCount(1);
		await expect(carte.locator('.enc-err-q'), lecon).toContainText(/\d/);
		await expect(carte.locator('.enc-err-donnee'), lecon).toContainText(donnees[lecon].saisie);
		await expect(carte.locator('.enc-err-bonne'), lecon).toContainText(
			new RegExp(`:\\s*${donnees[lecon].juste}\\b`),
		);
		await sansCarreBrut(carte);
	}
	expect(errors).toEqual([]);
});

test('#826 R3 : la correction du bilan guidé dessine la case', async ({ page }) => {
	const errors = watchErrors(page);
	await ouvrir(page, 'bilan-cat-math-algebre');
	await page.locator('#bcSelectNone').click();
	await page.locator(`.bc-lesson-check[value="${CASE}"]`).check();
	await page.locator('#bcRun').click();

	// Tout faux, jusqu'à la correction de fin de partie (les erreurs y sont relues).
	const fin = page.locator('.bp-fin-partie');
	for (let garde = 0; garde < 20; garde++) {
		await page.locator('#bpStage, .bp-fin-partie').first().waitFor();
		if (await fin.isVisible()) break;
		const numero = await page.locator('.bp-question-num').innerText();
		await page.locator('#bpInput').fill('9999');
		await page.locator('#bpValider').click();
		await expect
			.poll(async () =>
				(await page.locator('.bp-fin-partie').isVisible())
					? 'fin'
					: page.locator('.bp-question-num').innerText(),
			)
			.not.toBe(numero);
	}
	const enonces = fin.locator('.bp-erreur-enonce');
	await expect(enonces.first()).toBeAttached();
	for (const enonce of await enonces.all())
		await expect(enonce.locator('.case-inconnue').first()).toBeAttached();
	await sansCarreBrut(fin);
	expect(errors).toEqual([]);
});

test('#826 aide : case dessinée dans la règle et les étapes, une colonne par étape', async ({
	page,
}) => {
	const errors = watchErrors(page);
	await ouvrir(page, `lecon-${CASE}`);
	await page.locator('.etayage-btn').click();
	const panneau = page.locator('#etayageOverlay');
	await expect(panneau).toBeVisible();
	await expect(panneau.locator('#etayEtapes .case-inconnue').first()).toBeVisible();
	await sansCarreBrut(panneau);

	// La règle parle de « la case » en toutes lettres : aucun « □ » à y dessiner aujourd'hui,
	// l'exigence (pas de carré brut) est tenue par `sansCarreBrut` ci-dessus.
	// `<li>` est un flex (pastille en `::before`) : tout enfant en plus fait une colonne.
	const colonnes = await panneau
		.locator('#etayEtapes li')
		.evaluateAll((lis) =>
			lis.map(
				(li) =>
					[...li.childNodes].filter((n) => n.nodeType === 1 || n.textContent!.trim() !== '').length,
			),
		);
	expect(colonnes.length).toBeGreaterThan(0);
	expect(colonnes.every((n) => n === 1)).toBe(true);
	expect(errors).toEqual([]);
});

/* ---------- Impression ---------- */

/* `nbq` « all » imprime des FICHES ; un nombre imprime un BILAN (`.bilan-grid`). */
async function imprimer(page: Page, lecon: string, nbq = 'all'): Promise<Locator> {
	await page.addInitScript(() => {
		window.print = () => window.dispatchEvent(new Event('beforeprint'));
	});
	await ouvrir(page, 'bilan-cat-math-algebre');
	await page.locator('#bcSelectNone').click();
	await page.locator(`.bc-lesson-check[value="${lecon}"]`).check();
	await page.locator(`.bc-nbq-item:has(input[value="${nbq}"])`).click();
	await page.locator('#bcCorrige').check();
	await page.locator('#bcPrint').click();
	const sheets = page.locator('#sheets');
	await expect(sheets.locator('.cover-corrige')).toBeAttached();
	return sheets;
}

for (const lecon of LECONS) {
	test(`#826 crit. 3 impression ${lecon} : huit items et un corrigé juste`, async ({ page }) => {
		const errors = watchErrors(page);
		const sheets = await imprimer(page, lecon);
		const ops = sheets.locator('.conj-op');
		await expect(ops).toHaveCount(16);
		const lus = await lireItems(ops);
		const champsParItem = await ops.evaluateAll((els) =>
			els.map((el) => el.querySelectorAll('input.ans').length),
		);
		expect(champsParItem).toEqual([...Array(8).fill(1), ...Array(8).fill(0)]);
		// Le corrigé suit la fiche : mêmes énoncés, même ordre.
		expect(lus.slice(8)).toEqual(lus.slice(0, 8));
		const corriges = await sheets.locator('.conj-op .ans-corrige').allTextContents();
		expect(corriges.map((c) => c.trim())).toEqual(
			lus.slice(0, 8).map((lu) => String(resoudre(lecon, lu))),
		);
		await sansCarreBrut(sheets);
		expect(errors).toEqual([]);
	});
}

test('#826 P1 : sur papier, « n = [case] » reste à côté de son égalité', async ({ page }) => {
	const errors = watchErrors(page);
	await page.setViewportSize({ width: 688, height: 1017 }); // A4 moins 14 mm de marge
	// Égalité longue : la colonne de trois était trop étroite pour les deux morceaux.
	await figerSerie(
		page,
		'egalites-trous',
		"{ op: '+', connu: 500 + 10 * i, resultat: 1000, inconnueEnPremier: true, retournee: true }",
	);
	const sheets = await imprimer(page, LETTRE, '3');
	// Témoin : c'est bien la grille du bilan qu'on mesure, pas la liste d'une fiche.
	await expect(sheets.locator('.bilan-grid .egalite')).toHaveCount(6);
	await page.emulateMedia({ media: 'print' });
	const mesures = await sheets.locator('.egalite').evaluateAll((els) =>
		els.map((el) => {
			const eq = el.querySelector('.egalite-eq')!.getBoundingClientRect();
			const ligne = el.querySelector('.egalite-ligne')!.getBoundingClientRect();
			return { eq: [eq.top, eq.bottom, eq.right], ligne: [ligne.top, ligne.bottom, ligne.left] };
		}),
	);
	expect(mesures).toHaveLength(6);
	for (const { eq, ligne } of mesures) {
		expect(eq[1] - eq[0]).toBeGreaterThan(0);
		const milieu = (ligne[0] + ligne[1]) / 2;
		expect(milieu).toBeGreaterThan(eq[0]);
		expect(milieu).toBeLessThan(eq[1]);
		expect(ligne[2]).toBeGreaterThanOrEqual(eq[2]);
	}
	expect(errors).toEqual([]);
});
