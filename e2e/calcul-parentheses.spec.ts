/* ============================================================
   Smoke e2e — Calculs avec des parenthèses (#825, CM1) : saisie numérique, correction
   ciblée ou générale, journal encadrant, fiche imprimée, lecture vocale, smartphone.

   Le tirage est aléatoire : aucune valeur n'est figée et `data-answer` ne sert pas de
   référence. Tout est RECALCULÉ depuis l'énoncé affiché, sinon le test validerait ce que
   l'appli croit juste.
   ============================================================ */
import { test, expect, type Page } from '@playwright/test';
import { gotoHash, horsDecembre, seedAideVue, watchErrors } from './helpers';

const ID = 'math-calcul-parentheses';
const item = `.lesson-item[data-id="${ID}"]`;

/* Posé AVANT `gotoHash`, dont l'amorçage préserve le niveau déjà fixé. */
const profil = (niveau: 'ce2' | 'cm1') =>
	`localStorage.setItem('ludaskia_profiles', JSON.stringify({ list: [{ uuid: 'e2e', name: 'E2E', emoji: '\\uD83E\\uDD8A', updatedAt: 1, niveauReference: '${niveau}' }], active: 'e2e' }));
	localStorage.removeItem('ludaskia_encadrant_lock');`;

type Op = '+' | '-' | '×';
const calc = (x: number, op: Op, y: number): number =>
	op === '+' ? x + y : op === '-' ? x - y : x * y;

interface Lu {
	expression: string;
	enFin: boolean;
	/** Les deux nombres de la parenthèse. */
	dedans: [number, number];
	juste: number;
	/** Le calcul fait de gauche à droite, sans la parenthèse. */
	gaucheADroite: number;
}

const OP = '([+\\-×])';
const EN_FIN = new RegExp(`^(\\d+) ${OP} \\((\\d+) ${OP} (\\d+)\\)`);
const EN_TETE = new RegExp(`^\\((\\d+) ${OP} (\\d+)\\) ${OP} (\\d+)`);

/* Une expression à deux opérations dont exactement une entre parenthèses, rien d'autre. */
function lire(texte: string): Lu {
	const t = texte.replace(/\s+/g, ' ').trim();
	const fin = t.match(EN_FIN);
	const m = fin ?? t.match(EN_TETE);
	if (!m) throw new Error(`Énoncé illisible : « ${texte} »`);
	if (fin) {
		const [expression, a, o1, b, o2, c] = fin;
		return {
			expression,
			enFin: true,
			dedans: [Number(b), Number(c)],
			juste: calc(Number(a), o1 as Op, calc(Number(b), o2 as Op, Number(c))),
			gaucheADroite: calc(calc(Number(a), o1 as Op, Number(b)), o2 as Op, Number(c)),
		};
	}
	const [expression, a, o1, b, o2, c] = m;
	const juste = calc(calc(Number(a), o1 as Op, Number(b)), o2 as Op, Number(c));
	return {
		expression,
		enFin: false,
		dedans: [Number(a), Number(b)],
		juste,
		gaucheADroite: juste,
	};
}

const champs = (page: Page) => page.locator('input.ans');
const marque = async (page: Page, i: number) => {
	const id = await champs(page).nth(i).getAttribute('id');
	return page.locator(`.mark[data-for="${id}"]`);
};

/* Les énoncés affichés, lus AVANT la vérification (qui ajoute marques et corrections). */
async function ouvrirFiche(page: Page): Promise<Lu[]> {
	await page.addInitScript(profil('cm1'));
	await gotoHash(page, `lecon-${ID}`);
	await expect(champs(page)).toHaveCount(8);
	const textes = await champs(page).evaluateAll((els) =>
		els.map((el) => el.closest('.conj-op')?.textContent ?? ''),
	);
	return textes.map(lire);
}

test.beforeEach(async ({ page }) => {
	await horsDecembre(page);
	await seedAideVue(page);
});

test('#825 crit. 1 : la leçon est listée en Calcul mental au CM1', async ({ page }) => {
	const errors = watchErrors(page);
	await page.addInitScript(profil('cm1'));
	await gotoHash(page, 'categorie-math-calcul-mental');
	await expect(page.locator(item)).toBeVisible();
	expect(errors).toEqual([]);
});

test('#825 : la leçon est absente du Calcul mental au CE2', async ({ page }) => {
	const errors = watchErrors(page);
	await page.addInitScript(profil('ce2'));
	await gotoHash(page, 'categorie-math-calcul-mental');
	// Témoin : la liste est bien rendue avant de conclure à une absence.
	await expect(page.locator('.lesson-item').first()).toBeVisible();
	await expect(page.locator(item)).toHaveCount(0);
	expect(errors).toEqual([]);
});

test('#825 crit. 4-5 : 8 énoncés à parenthèses, un champ chacun, la valeur juste est validée', async ({
	page,
}) => {
	const errors = watchErrors(page);
	const lus = await ouvrirFiche(page);
	for (const lu of lus) {
		if (lu.enFin) expect(lu.gaucheADroite, lu.expression).not.toBe(lu.juste);
	}
	for (let i = 0; i < lus.length; i++) await champs(page).nth(i).fill(String(lus[i].juste));
	await page.locator('#btnVerify').click();
	await expect(page.locator('.mark.correct')).toHaveCount(lus.length);
	await expect(page.locator('.mark.wrong')).toHaveCount(0);
	expect(errors).toEqual([]);
});

test('#825 : correction ciblée sur le calcul de gauche à droite, générale sinon', async ({
	page,
}) => {
	const errors = watchErrors(page);
	const lus = await ouvrirFiche(page);
	const visables = lus.flatMap((lu, i) => (lu.enFin && lu.gaucheADroite >= 0 ? [i] : []));
	// Garanti par la composition d'une fiche : au moins un item visé, un non visé.
	expect(visables.length).toBeGreaterThanOrEqual(2);
	const temoin = visables[0];
	const vises = new Set(visables.slice(1));
	for (let i = 0; i < lus.length; i++) {
		const reponse = vises.has(i) ? lus[i].gaucheADroite : lus[i].juste + 1000;
		await champs(page).nth(i).fill(String(reponse));
	}
	await page.locator('#btnVerify').click();
	await expect(page.locator('.mark.wrong .correction-saisie')).toHaveCount(lus.length);
	expect(lus.some((lu) => !lu.enFin)).toBe(true);
	expect(vises.has(temoin)).toBe(false);

	for (let i = 0; i < lus.length; i++) {
		const { expression, juste, dedans } = lus[i];
		const texte = (await marque(page, i)).locator('.correction-saisie');
		// Libellés voulus : ils distinguent la correction ciblée de la générale.
		await expect(texte, expression).toHaveText(
			vises.has(i)
				? /^Tu trouves.*de gauche à droite.*D'abord la parenthèse.*Ensuite/
				: /^D'abord la parenthèse.*Ensuite/,
		);
		// La parenthèse calculée, puis le bon résultat.
		await expect(texte, expression).toContainText(
			new RegExp(`${dedans[0]} [+\\-×] ${dedans[1]} = \\d+.*= ${juste}\\b`),
		);
	}
	expect(errors).toEqual([]);
});

test('#825 crit. 2 : l’erreur arrive au journal encadrant', async ({ page }) => {
	const errors = watchErrors(page);
	const lus = await ouvrirFiche(page);
	const { expression, juste } = lus[0];
	const faux = String(juste + 1000);
	await champs(page).first().fill(faux);
	await page.locator('#btnVerify').click();
	await expect(page.locator('.mark.wrong')).toHaveCount(1);

	await gotoHash(page, 'encadrant');
	const carte = page.locator('.enc-err-lecon');
	await expect(carte).toHaveCount(1);
	await carte.locator('.enc-err-sum').click();
	await expect(carte.locator('.enc-err-q')).toHaveCount(1);
	await expect(carte.locator('.enc-err-q')).toContainText(expression);
	await expect(carte.locator('.enc-err-donnee')).toHaveText(
		new RegExp(`Réponse donnée\\s*:\\s*${faux}\\b`),
	);
	await expect(carte.locator('.enc-err-bonne')).toHaveText(
		new RegExp(`Réponse attendue\\s*:\\s*${juste}\\b`),
	);
	expect(errors).toEqual([]);
});

test('#825 crit. 3 : fiche imprimée de 8 items à parenthèses et corrigé juste', async ({
	page,
}) => {
	const errors = watchErrors(page);
	await page.addInitScript(profil('cm1'));
	await page.addInitScript(() => {
		window.print = () => window.dispatchEvent(new Event('beforeprint'));
	});
	await gotoHash(page, 'bilan-cat-math-calcul-mental');
	await page.locator('#bcSelectNone').click();
	await page.locator(`.bc-lesson-check[value="${ID}"]`).check();
	await page.locator('.bc-nbq-item:has(input[value="all"])').click();
	await page.locator('#bcCorrige').check();
	await page.locator('#bcPrint').click();

	const sheets = page.locator('#sheets');
	await expect(sheets.locator('.cover-corrige')).toBeAttached();
	const items = await sheets.locator('.conj-op').evaluateAll((ops) =>
		ops.map((op) => ({
			texte: op.textContent ?? '',
			champs: op.querySelectorAll('input.ans').length,
			corrige: op.querySelector('.ans-corrige')?.textContent?.trim() ?? null,
		})),
	);
	const vierges = items.filter((i) => i.corrige === null);
	const corriges = items.filter((i) => i.corrige !== null);
	expect(vierges).toHaveLength(8);
	expect(corriges).toHaveLength(8);
	for (const i of vierges) expect(i.champs, i.texte).toBe(1);
	// Le corrigé suit la fiche : mêmes énoncés, même ordre.
	expect(corriges.map((i) => lire(i.texte).expression)).toEqual(
		vierges.map((i) => lire(i.texte).expression),
	);
	for (const i of corriges) expect(i.corrige, i.texte).toBe(String(lire(i.texte).juste));
	expect(errors).toEqual([]);
});

test('#825 : le nom du champ fait entendre les parenthèses', async ({ page }) => {
	const errors = watchErrors(page);
	const lus = await ouvrirFiche(page);
	for (let i = 0; i < lus.length; i++) {
		const [x, y] = lus[i].dedans;
		await expect(champs(page).nth(i), lus[i].expression).toHaveAccessibleName(
			new RegExp(`ouvre la parenthèse ${x} \\S+ ${y} ferme la parenthèse`),
		);
	}
	expect(errors).toEqual([]);
});

test('#825 smartphone : chaque énoncé tient sur une ligne avec son champ, sans débordement', async ({
	page,
}) => {
	const errors = watchErrors(page);
	const lus = await ouvrirFiche(page);
	const largeur = page.viewportSize()!.width;
	expect(largeur).toBeLessThan(500);

	const mesures = await page.locator('.conj-op').evaluateAll((ops) =>
		ops.map((op) => {
			const champ = op.querySelector('input.ans')!.getBoundingClientRect();
			// Rectangles des seuls caractères de l'énoncé.
			const lignes: DOMRect[] = [];
			const walker = document.createTreeWalker(op, NodeFilter.SHOW_TEXT);
			for (let n = walker.nextNode(); n; n = walker.nextNode()) {
				if (!n.textContent!.trim()) continue;
				const range = document.createRange();
				range.selectNodeContents(n);
				lignes.push(...range.getClientRects());
			}
			return {
				texte: op.textContent!.trim(),
				deborde: op.scrollWidth - op.clientWidth,
				champ: { haut: champ.top, bas: champ.bottom, droite: champ.right },
				milieux: lignes.map((r) => (r.top + r.bottom) / 2),
				droite: Math.max(...lignes.map((r) => r.right)),
			};
		}),
	);
	expect(mesures).toHaveLength(lus.length);
	for (const m of mesures) {
		expect(m.milieux.length, m.texte).toBeGreaterThan(0);
		for (const milieu of m.milieux) {
			expect(milieu, m.texte).toBeGreaterThan(m.champ.haut);
			expect(milieu, m.texte).toBeLessThan(m.champ.bas);
		}
		expect(m.champ.droite, m.texte).toBeLessThanOrEqual(largeur);
		expect(m.droite, m.texte).toBeLessThanOrEqual(largeur);
		expect(m.deborde, m.texte).toBeLessThanOrEqual(1);
	}
	expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
		largeur,
	);
	expect(errors).toEqual([]);
});
