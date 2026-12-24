/* ============================================================
   Les 15 leçons — chaque entrée est constructible isolément,
   ce qui permet de jouer une leçon seule OU le bilan complet.
   build() régénère des items frais à chaque appel.
   ============================================================ */
import { rnd, choice, sample, commKey, withSeed, randomSeed } from './utils';
import { uniqueComm, uniqueExact } from './utils';
import {
	add,
	sub,
	mul,
	div,
	dbl,
	half,
	comp,
	facteur,
	renderItem,
	gridHTML,
	ficheHTML,
	lessonAttr,
	estItemQcm,
	nextInputId,
	ariaChamp,
	createRenderContext,
	withLessonId,
} from './items';
import type { Item, RenderContext } from './items';
import type { SchoolLevel } from './catalog';
import { closestSupported } from './levels';
import { drapeau, html, joindre, VIDE, type SafeHtml } from './html';
// Import « tardif » (utilisé seulement dans des corps de fonction) du pipeline
// générique : dépendance circulaire build ↔ lessons sans effet de bord au chargement.
import { buildLessonFiche, bilanBlocksForIds } from './build';

/* ============================================================
   Plages partagées fiche ⇄ bilanQ (anti-répétition, #287)
   ------------------------------------------------------------
   Les leçons de calcul mental vivent à DEUX endroits qui doivent rester
   COHÉRENTS : la fiche imprimable (build() ci-dessous) et la génération
   interactive (bilanQ). Pour les cibles qui ne sont pas de simples bornes
   numériques (moitiés, décomposition multiplicative), on centralise la plage
   ICI afin que fiche et entraînement tirent dans le MÊME ensemble.

   Ces plages sont celles du CE2 (#287). Six leçons ont depuis une version CM1
   (#753), qui a ses propres plages, plus bas (« Versions CM1 des leçons CE2
   rouvertes ») : celles-ci n'en dépendent pas et ne changent pas.
   ============================================================ */

/* « Les moitiés » (leçon 4) : la moitié doit toujours être ENTIÈRE. ~30 cibles
   = pairs ≤ 20, dizaines entières ≤ 100 (20,30,…,100) et deux centaines rondes
   (200, 400). Générateur figé en constante (mêmes valeurs fiche et bilan). */
export const CIBLES_MOITIES: number[] = (() => {
	const cibles: number[] = [];
	for (let n = 2; n <= 20; n += 2) cibles.push(n); // pairs ≤ 20 (dont 10, 20)
	for (let d = 30; d <= 100; d += 10) cibles.push(d); // dizaines entières (30 → 100)
	cibles.push(200, 400); // quelques centaines rondes
	return cibles;
})();

/* « La moitié d'un nombre pair » (leçon 8) : pairs 22–98, en EXCLUANT les
   multiples de 10 ET les valeurs déjà couvertes par « Les moitiés » (pas de
   doublon entre les deux leçons). ~35 cibles. Reste dans les bornes CE2 :
   « moitié de 74 » / « moitié de 98 » (décomposition dizaines/unités) est le
   seuil de charge maximal validé pour la classe (#287). */
export const CIBLES_MOITIE_PAIR: number[] = (() => {
	const dejaVues = new Set(CIBLES_MOITIES);
	const cibles: number[] = [];
	for (let n = 22; n <= 98; n += 2) {
		if (n % 10 === 0) continue; // pas de multiple de 10 (trivial)
		if (dejaVues.has(n)) continue; // pas de doublon avec « Les moitiés »
		cibles.push(n);
	}
	return cibles;
})();

/* « Décomposer pour calculer une multiplication » (leçon 15) : b à 2 chiffres
   décomposable en dizaines + unités → {12–19} ∪ {21–29 hors multiples de 10}
   (#287, élargi depuis la petite liste figée). ~17 valeurs ; a tiré dans 3–9. */
export const CIBLES_DECOMPO_MULT: number[] = (() => {
	const cibles: number[] = [];
	for (let b = 12; b <= 19; b++) cibles.push(b); // 12 → 19
	for (let b = 21; b <= 29; b++) cibles.push(b); // 21 → 29 (tous non multiples de 10)
	return cibles;
})();

/* ============================================================
   Plages CM1 (issue #241) — calcul mental étendu au CM1.
   Ces leçons sont DISTINCTES des leçons CE2 (nouveaux id + nouveaux numéros
   bilanQ) ; elles ne touchent JAMAIS au calibrage des leçons CE2. Comme pour
   les CE2, fiche (LESSONS_CM1) et bilanQ partagent CES plages.
   ============================================================ */

/* « Multiples de 50 » (clone CM1 de « Les multiples de 25 ») : 50×2 → 50×12,
   soit 100 → 600. Même forme et même plage de multiplicateur que les 25. */
export const FACTEURS_MULTIPLES_50: number[] = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];

/* « Diviser par 10 » (quotients ENTIERS uniquement, #241) : dividendes multiples
   exacts de 10, quotient à 2 chiffres (20 → 990), en évitant le trivial 10÷10=1
   (quotient ≥ 2). Aucune virgule ni reste : le dividende FINIT toujours par 0. */
export const DIVIDENDES_DIV_10: number[] = (() => {
	const cibles: number[] = [];
	for (let q = 2; q <= 99; q++) cibles.push(q * 10); // 20, 30, … 990 (quotient 2 → 99)
	return cibles;
})();

/* « Diviser par 100 » (quotients ENTIERS uniquement, #241) : dividendes multiples
   exacts de 100, de 200 à 9900 (quotient à 2 chiffres, 2 → 99). Le dividende FINIT
   toujours par « 00 ». On VARIE volontairement le nombre de zéros FINAUX du dividende
   (200, 9000…) pour casser le réflexe faux « j'enlève deux zéros » : un quotient rond
   comme 4000÷100=40 (et non 400) côtoie un quotient « plein » comme 4700÷100=47. */
export const DIVIDENDES_DIV_100: number[] = (() => {
	const cibles: number[] = [];
	for (let q = 2; q <= 99; q++) cibles.push(q * 100); // 200, 300, … 9900 (quotient 2 → 99)
	return cibles;
})();

export const LESSONS = [
	{
		num: 1,
		id: 'math-tables-addition',
		title: "Les tables d'addition",
		sub: 'Additionner deux nombres de 1 à 9.',
		consigne: 'Calcule chaque addition.',
		build(ctx: RenderContext) {
			const items = uniqueComm(() => {
				let a = rnd(2, 9),
					b = rnd(2, 9);
				[a, b] = [Math.min(a, b), Math.max(a, b)];
				return add(a, b);
			}, 12);
			return ficheHTML(this.num, this.title, this.sub, this.consigne, gridHTML(items, 4, ctx));
		},
	},

	{
		num: 2,
		id: 'math-complements',
		title: 'Les compléments',
		sub: 'Trouver le nombre qui complète à 10, à 100 ou à 1000.',
		consigne: 'Complète chaque égalité.',
		build(ctx: RenderContext) {
			// Trois familles (#287) : compléments à 10, à 100 et à 1000 (centaines rondes).
			const pool10 = [];
			for (let a = 1; a <= 9; a++) pool10.push(comp(a, 10));
			const pool100 = [10, 20, 30, 40, 50, 60, 70, 80, 90].map((a) => comp(a, 100));
			const pool1000 = [100, 200, 300, 400, 500, 600, 700, 800, 900].map((a) => comp(a, 1000));
			const items = sample(
				[...sample(pool10, 4), ...sample(pool100, 4), ...sample(pool1000, 4)],
				12,
			);
			return ficheHTML(this.num, this.title, this.sub, this.consigne, gridHTML(items, 3, ctx));
		},
	},

	{
		num: 3,
		id: 'math-doubles',
		title: 'Les doubles',
		sub: "Le double, c'est deux fois le nombre.",
		consigne: 'Écris le double.',
		build(ctx: RenderContext) {
			// CE2 : n de 1 à 50 (#287, élargi depuis 1–39) pour varier les doubles.
			const items = sample(
				[...Array(50).keys()].map((i) => i + 1),
				12,
			).map(dbl);
			return ficheHTML(this.num, this.title, this.sub, this.consigne, gridHTML(items, 3, ctx));
		},
	},

	{
		num: 4,
		id: 'math-moities',
		title: 'Les moitiés',
		sub: "La moitié, c'est le nombre partagé en deux.",
		consigne: 'Écris la moitié.',
		build(ctx: RenderContext) {
			// Cibles partagées avec bilanQ (#287) : ~30 valeurs à moitié entière.
			const items = sample(CIBLES_MOITIES, 12).map(half);
			return ficheHTML(this.num, this.title, this.sub, this.consigne, gridHTML(items, 3, ctx));
		},
	},

	{
		num: 5,
		id: 'math-ajouter-9-19-29',
		title: 'Ajouter 9, 19, 29 (et 8, 18, 28)',
		sub: 'Astuce : +9 = +10 puis -1 · +8 = +10 puis -2.',
		consigne: "Calcule en utilisant l'astuce.",
		build(ctx: RenderContext) {
			const items = uniqueExact(() => add(rnd(20, 70), choice([8, 9, 18, 19, 28, 29])), 12);
			return ficheHTML(this.num, this.title, this.sub, this.consigne, gridHTML(items, 4, ctx));
		},
	},

	{
		num: 6,
		id: 'math-soustraire-9-19-29',
		title: 'Soustraire 9, 19, 29, 39 et un petit nombre',
		sub: 'Astuce : -9 = -10 puis +1.',
		consigne: 'Calcule chaque soustraction.',
		build(ctx: RenderContext) {
			const items = uniqueExact(() => sub(rnd(40, 90), choice([9, 19, 29, 39])), 8).concat(
				uniqueExact(() => sub(rnd(11, 20), rnd(2, 8)), 4),
			);
			return ficheHTML(this.num, this.title, this.sub, this.consigne, gridHTML(items, 4, ctx));
		},
	},

	{
		num: 7,
		id: 'math-tables-multiplication',
		title: 'Les tables de multiplication',
		sub: 'Tables de 2 à 9.',
		consigne: 'Calcule chaque produit.',
		build(ctx: RenderContext) {
			const items = uniqueComm(() => {
				let a = rnd(2, 9),
					b = rnd(2, 9);
				[a, b] = [Math.min(a, b), Math.max(a, b)];
				return mul(a, b);
			}, 12);
			return ficheHTML(this.num, this.title, this.sub, this.consigne, gridHTML(items, 4, ctx));
		},
	},

	{
		num: 8,
		id: 'math-moitie-pair',
		title: "La moitié d'un nombre pair",
		sub: 'Je sépare les dizaines et les unités si besoin.',
		consigne: 'Écris la moitié.',
		build(ctx: RenderContext) {
			// Cibles partagées avec bilanQ (#287) : pairs 22–98, hors multiples de 10 et
			// hors valeurs déjà vues dans « Les moitiés » (~35 valeurs, moitié entière).
			const items = sample(CIBLES_MOITIE_PAIR, 12).map(half);
			return ficheHTML(this.num, this.title, this.sub, this.consigne, gridHTML(items, 3, ctx));
		},
	},

	{
		num: 9,
		id: 'math-multiples-25',
		title: 'Les multiples de 25',
		sub: '25, 50, 75, 100... de 25 en 25.',
		consigne: 'Calcule.',
		build(ctx: RenderContext) {
			const items = sample([2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], 11).map((a) => mul(a, 25));
			return ficheHTML(this.num, this.title, this.sub, this.consigne, gridHTML(items, 3, ctx));
		},
	},

	{
		num: 10,
		id: 'math-decompo-60',
		title: 'Décompositions multiplicatives de 60',
		sub: 'Quel nombre multiplié donne 60 ?',
		consigne: 'Complète.',
		build(ctx: RenderContext) {
			const fac = [
				[2, 30],
				[3, 20],
				[4, 15],
				[5, 12],
				[6, 10],
				[12, 5],
				[15, 4],
				[20, 3],
				[10, 6],
				[30, 2],
				[60, 1],
				[1, 60],
			];
			const items = sample(fac, 12).map(([a]) => facteur(a, 60));
			return ficheHTML(this.num, this.title, this.sub, this.consigne, gridHTML(items, 3, ctx));
		},
	},

	{
		num: 11,
		id: 'math-dizaines-centaines',
		title: 'Ajouter, soustraire des dizaines et des centaines',
		sub: "J'ajoute ou je retire des paquets entiers.",
		consigne: 'Calcule.',
		build(ctx: RenderContext) {
			const items = uniqueExact(() => {
				const a = rnd(120, 500),
					op = choice(['+', '-']),
					b = choice([10, 20, 30, 40, 50]);
				return op === '+' ? add(a, b) : sub(a, b);
			}, 6)
				// Soustraction : le premier nombre doit rester ≥ au second (pas de résultat négatif au CE2).
				.concat(
					uniqueExact(() => {
						const b = choice([100, 200, 300]),
							op = choice(['+', '-']);
						const a = op === '-' ? rnd(b + 20, 640) : rnd(150, 600);
						return op === '+' ? add(a, b) : sub(a, b);
					}, 6),
				);
			return ficheHTML(this.num, this.title, this.sub, this.consigne, gridHTML(items, 3, ctx));
		},
	},

	{
		num: 12,
		id: 'math-multiplier-10-100',
		title: 'Multiplier par 10, par 100',
		sub: "×10 j'ajoute un zéro · ×100 j'ajoute deux zéros.",
		consigne: 'Calcule.',
		build(ctx: RenderContext) {
			const items = sample(
				[...Array(98).keys()].map((i) => i + 2),
				6,
			)
				.map((a) => mul(a, 10))
				.concat(
					sample(
						[...Array(39).keys()].map((i) => i + 2),
						6,
					).map((a) => mul(a, 100)),
				);
			return ficheHTML(this.num, this.title, this.sub, this.consigne, gridHTML(items, 3, ctx));
		},
	},

	{
		num: 13,
		id: 'math-multiplier-4-8',
		title: 'Multiplier par 4, par 8',
		sub: '×4 = double du double · ×8 = double du double du double.',
		consigne: 'Calcule.',
		build(ctx: RenderContext) {
			const items = sample(
				[...Array(23).keys()].map((i) => i + 3).filter((x) => x !== 8),
				6,
			)
				.map((a) => mul(a, 4))
				.concat(
					sample(
						[...Array(13).keys()].map((i) => i + 3).filter((x) => x !== 4),
						6,
					).map((a) => mul(a, 8)),
				);
			return ficheHTML(this.num, this.title, this.sub, this.consigne, gridHTML(items, 3, ctx));
		},
	},

	{
		num: 14,
		id: 'math-multiplier-20-30-40',
		title: 'Multiplier par 20, par 30, par 40',
		sub: 'Astuce : je multiplie par le chiffre, puis par 10.',
		consigne: 'Calcule.',
		build(ctx: RenderContext) {
			const items = uniqueComm(() => mul(rnd(2, 12), choice([20, 30, 40])), 12);
			return ficheHTML(this.num, this.title, this.sub, this.consigne, gridHTML(items, 3, ctx));
		},
	},

	{
		num: 15,
		id: 'math-decomposer-multiplication',
		title: 'Décomposer pour calculer une multiplication',
		sub: 'Ex : 6 × 14 = (6×10) + (6×4) = 60 + 24 = 84.',
		consigne: 'Décompose puis calcule. Écris les étapes.',
		build(ctx: RenderContext) {
			// a 3–9, b dans la plage élargie {12–19} ∪ {21–29 hors ×10} (#287).
			const paires = pairesDistinctes(() => [rnd(3, 9), choice(CIBLES_DECOMPO_MULT)], 6);
			return ficheHTML(
				this.num,
				this.title,
				this.sub,
				this.consigne,
				lignesDecomposition(paires, ctx),
			);
		},
	},
];

/* `n` couples (a, b) DISTINCTS d'une fiche de décomposition, tirés par `tirer`. Partagé par
   la fiche CE2 et la fiche CM1 (#753) : même boucle, même ordre de tirage qu'avant
   l'extraction, donc la fiche CE2 sort à l'identique sous une graine donnée. */
function pairesDistinctes(tirer: () => [number, number], n: number): [number, number][] {
	const seen = new Set<string>();
	const d: [number, number][] = [];
	while (d.length < n) {
		const [a, b] = tirer();
		const k = a + 'x' + b;
		if (!seen.has(k)) {
			seen.add(k);
			d.push([a, b]);
		}
	}
	return d;
}

/* Lignes d'une fiche de décomposition : `a × b = (a × dizaines) + (a × unités) = … + … = □`,
   le second nombre étant celui qu'on coupe en dizaines et unités. Partagé par la fiche CE2
   (a à 1 chiffre) et la fiche CM1 (#753, deux nombres à 2 chiffres) : la décomposition
   enseignée est la même, seule la taille des nombres change. Toujours une SOMME, jamais une
   différence (#753, critère 25 : le programme ne cite que la distributivité sur l'addition).
   `produitsLarges` (fiche CM1) : les deux cases des produits partiels s'élargissent
   (`.ans-free-large`), « 680 » ne s'écrivant pas à la main dans une case de 9 mm. Les
   cases des facteurs gardent leur largeur, la fiche CE2 ne change pas. */
function lignesDecomposition(
	paires: [number, number][],
	ctx: RenderContext,
	produitsLarges = false,
): SafeHtml {
	const lines = joindre(
		paires.map(([a, b]) => {
			// Nom accessible de chaque case (#577) : cette leçon construit ses champs à la
			// main, hors `renderItem`, donc elle n'a pas hérité du nom que celui-ci pose.
			// Sans nom, un lecteur d'écran annonce SEPT « zone de saisie » par ligne, toutes
			// identiques, alors que la ligne écrite dit exactement où l'on est.
			// `(□ × □) + (□ × □) = □ + □`, dans l'ordre du rendu :
			const ETAPES = [
				'premier produit, premier nombre',
				'premier produit, second nombre',
				'second produit, premier nombre',
				'second produit, second nombre',
				'résultat du premier produit',
				'résultat du second produit',
			];
			let etape = 0;
			// Corrigé imprimé (#41, #777 critères 20 et 22) : chaque case porte sa valeur
			// révélée, dans l'ordre du rendu — (a × dizaines) + (a × unités) = produit des
			// dizaines + produit des unités. Cette ligne est construite à la main, hors de
			// `renderItem` : elle n'héritait donc pas de la révélation, et son corrigé
			// restait vide.
			const dizaines = b - (b % 10);
			const unites = b % 10;
			const reveles = [a, dizaines, a, unites, a * dizaines, a * unites];
			const free = () => {
				const i = etape++;
				// Les deux dernières cases (i = 4, 5) reçoivent les produits partiels.
				const large = produitsLarges && i >= 4 ? drapeau('ans-free-large') : '';
				return ctx.corrigeMode
					? html`<span class="ans-corrige">${reveles[i]}</span>`
					: html`<input class="ans-free${large}" inputmode="numeric" autocomplete="off" aria-label="${`${a} × ${b} — ${ETAPES[i]}`}">`;
			};
			const finalId = nextInputId(ctx);
			const item: Item = { text: `${a} × ${b} = @`, answer: a * b };
			ctx.items[finalId] = item;
			const finalField = ctx.corrigeMode
				? html`<span class="ans-corrige">${a * b}</span>`
				: html`<input class="ans" id="${finalId}" data-answer="${a * b}"${lessonAttr(ctx)} inputmode="numeric" autocomplete="off"${ariaChamp(item)}><span class="mark" data-for="${finalId}"></span>`;
			return html`<div class="op">${a} × ${b} = (${free()} × ${free()}) + (${free()} × ${free()}) = ${free()} + ${free()} = ${finalField}</div>`;
		}),
	);
	return html`<div class="deco">${lines}</div>`;
}

/* ============================================================
   Leçons de calcul mental CM1 (issue #241).
   ------------------------------------------------------------
   Tableau SÉPARÉ de LESSONS (qui reste l'ensemble CE2 « historique », consommé
   par les vues legacy « toutes les leçons » : buildFiches, bilanBlocks,
   bilanHTML). Les leçons CM1 sont surfacées par niveau via le catalogue
   (catalog.ts : levels=['cm1'] + ordre pédagogique math.cm1) et rendues par
   buildLessonFiche, qui les retrouve dans LESSONS_CALCUL_MENTAL (lookup combiné).
   Leur numéro bilanQ prolonge la numérotation CE2 (16, 17) ; jamais de
   recalibrage d'une leçon CE2.
   ============================================================ */
export const LESSONS_CM1 = [
	{
		num: 16,
		id: 'math-multiples-50',
		title: 'Les multiples de 50',
		sub: '50, 100, 150, 200... de 50 en 50.',
		consigne: 'Calcule.',
		build(ctx: RenderContext) {
			const items = sample(FACTEURS_MULTIPLES_50, 11).map((a) => mul(a, 50));
			return ficheHTML(this.num, this.title, this.sub, this.consigne, gridHTML(items, 3, ctx));
		},
	},

	{
		num: 17,
		id: 'math-diviser-10-100',
		title: 'Diviser par 10, par 100',
		sub: '÷10 : combien de paquets de 10 · ÷100 : combien de paquets de 100.',
		consigne: 'Calcule.',
		build(ctx: RenderContext) {
			// Symétrique de « Multiplier par 10, par 100 » : 6 items ÷10 puis 6 items ÷100.
			// Quotients ENTIERS garantis (dividendes multiples exacts), à 2 chiffres.
			const items = sample(DIVIDENDES_DIV_10, 6)
				.map((a) => div(a, 10))
				.concat(sample(DIVIDENDES_DIV_100, 6).map((a) => div(a, 100)));
			return ficheHTML(this.num, this.title, this.sub, this.consigne, gridHTML(items, 3, ctx));
		},
	},
];

/* Lookup combiné pour le rendu d'une fiche de calcul mental (buildLessonFiche) :
   toutes les leçons « legacy » (CE2 + CM1), retrouvées par id. Les vues legacy
   « toutes les leçons » continuent d'itérer le seul tableau CE2 (LESSONS). Une leçon
   CE2 rouverte au CM1 (#753) n'y figure qu'UNE fois, par sa fiche CE2 : sa fiche CM1
   vit dans `VERSIONS_CM1`, et `ficheCalculMental` choisit selon le niveau joué. */
export const LESSONS_CALCUL_MENTAL = [...LESSONS, ...LESSONS_CM1];

/* ============================================================
   Versions CM1 des leçons CE2 rouvertes (#753).
   ------------------------------------------------------------
   Six leçons CE2 de calcul mental se jouent aussi au CM1, sous le MÊME id
   (`levels: ['ce2', 'cm1']` au catalogue), avec une version CM1 distincte. Principe
   de l'issue (critère 2) : un enfant qui a réussi le CE2 ne retrouve au CM1 AUCUN
   calcul que la version CE2 peut tirer — ni par l'entraînement (`bilanQ`), ni par la
   fiche, aux plages plus larges. Le CE2, lui, ne bouge pas (critère 22).

   UN SEUL générateur par version CM1 (`tirer`), que la fiche réutilise : là où le CE2
   a deux générateurs aux plages différentes, la version CM1 n'en a qu'un, pour
   qu'aucun chemin ne serve une plage que l'autre ignore.

   Pourquoi ces plages évitent le CE2 (bornes CE2 relevées dans `bilanQ` et `LESSONS`) :
   - ajouter / soustraire : départ à 3 chiffres (le CE2 part de 20 à 90) ;
   - × 10 : nombre à 3 ou 4 chiffres (la fiche CE2 multiplie par 10 jusqu'à 99), et
     jamais 100 (100 × 10 = 10 × 100, déjà au CE2) ; × 100 et × 1 000 : plus de 40 ;
   - × 4 : au moins 26 (fiche CE2 : jusqu'à 25) ; × 8 : au moins 16 (CE2 : jusqu'à 15) ;
   - dizaines de 50 à 90 et centaines (le CE2 s'arrête à 20, 30, 40) ;
   - décomposition : deux nombres à 2 chiffres (le CE2 multiplie un nombre à 1 chiffre).
   ============================================================ */

/** Fiche d'une leçon de calcul mental du moteur historique (`LESSONS`, `LESSONS_CM1`,
 *  `VERSIONS_CM1`) : ce que `buildLessonFiche` rend à l'écran et à l'impression. */
export interface FicheCalculMental {
	num: number;
	id: string;
	title: string;
	sub: string;
	consigne: string;
	build(ctx: RenderContext): SafeHtml;
}

/** Version CM1 d'une leçon CE2 rouverte : sa fiche, plus le générateur d'UN calcul que
 *  `bilanQ` sert au CM1 (bilan, révision, sprint, séance partagée). */
interface VersionCM1 extends FicheCalculMental {
	tirer(): Item;
}

/* Les huit nombres ajoutés ou soustraits au CM1 (programme CM1, ma. l.123 : « ajouter ou
   soustraire 8, 9, 18, 19, 28, 29, 38 ou 39 »). */
export const PRES_DES_DIZAINES_CM1 = [8, 9, 18, 19, 28, 29, 38, 39];

/* Départ à 3 chiffres, résultat sous 1 000. Une fois sur deux, le calcul FRANCHIT la
   centaine (396 + 29 = 425) : c'est là que « +30 puis -1 » demande de passer la centaine
   de tête, l'erreur visée. L'autre moitié reste dans la centaine (345 + 29). */
function ajouterCM1(): Item {
	const b = choice(PRES_DES_DIZAINES_CM1);
	// Franchissement : centaine de 1 à 8 (de 9, on dépasserait 999), unités assez hautes
	// pour passer la centaine suivante.
	if (rnd(0, 1) === 0) return add(rnd(1, 8) * 100 + rnd(100 - b, 99), b);
	return add(rnd(1, 9) * 100 + rnd(0, 99 - b), b);
}

/* Même calibrage que l'addition : départ à 3 chiffres, une fois sur deux le calcul
   redescend sous la centaine (412 - 18 = 394). Le résultat n'est jamais négatif (départ
   au moins 100, nombre retiré au plus 39). */
function soustraireCM1(): Item {
	const b = choice(PRES_DES_DIZAINES_CM1);
	if (rnd(0, 1) === 0) return sub(rnd(1, 9) * 100 + rnd(0, b - 1), b);
	return sub(rnd(1, 9) * 100 + rnd(b, 99), b);
}

/* × 10, × 100, × 1 000 (programme CM1, ma. l.118) : le nombre multiplié, par longueur
   (2, 3 ou 4 chiffres), selon le multiplicateur. La LONGUEUR est tirée d'abord : sur
   41..9 999 tiré à plat, neuf nombres sur dix auraient 4 chiffres. Plafonds : le
   résultat ne dépasse jamais 999 999 (9 999 × 100, 999 × 1 000). */
type Multiplicateur10 = 10 | 100 | 1000;
const MULTIPLICATEURS_10_CM1: Multiplicateur10[] = [10, 100, 1000];
const PLAGES_X10_CM1: Record<Multiplicateur10, [number, number][]> = {
	10: [
		[101, 999],
		[1000, 9999],
	],
	100: [
		[41, 99],
		[100, 999],
		[1000, 9999],
	],
	1000: [
		[41, 99],
		[100, 999],
	],
};

/* Un nombre sur trois se termine DÉJÀ par 0 (350 × 100) : l'enfant qui « ajoute des
   zéros » sans regarder ceux qui y sont déjà s'y trompe. */
function nombreAMultiplierCM1(m: Multiplicateur10): number {
	const [min, max] = choice(PLAGES_X10_CM1[m]);
	if (rnd(1, 3) === 1) return rnd(Math.ceil(min / 10), Math.floor(max / 10)) * 10;
	return rnd(min, max);
}

/* × 4, × 8 au CM1 (ma. l.126) : trois fois sur quatre un nombre à 2 chiffres, sinon un
   nombre à 3 chiffres qui se double bien de tête (multiple de 10 ou de 25, pas de 100 :
   125 × 8 = 1 000, 250 × 4 = 1 000). */
const TROIS_CHIFFRES_X4_X8_CM1: number[] = (() => {
	const cibles = new Set<number>();
	for (let n = 110; n <= 250; n += 10) if (n % 100 !== 0) cibles.add(n);
	for (let n = 125; n <= 475; n += 25) if (n % 100 !== 0) cibles.add(n);
	return [...cibles].sort((a, b) => a - b);
})();

function nombreX4X8CM1(m: 4 | 8): number {
	if (rnd(1, 4) === 1) return choice(TROIS_CHIFFRES_X4_X8_CM1);
	return rnd(m === 4 ? 26 : 16, 99);
}

/* Un nombre de 2 à 9 multiplie un nombre entier de dizaines ou de centaines (ma.
   l.124-125). Dizaines à partir de 50 : 20, 30, 40 sont la leçon du CE2. */
export const DIZAINES_CM1 = [50, 60, 70, 80, 90];
export const CENTAINES_CM1 = [200, 300, 400, 500, 600, 700, 800, 900];

function multiplierRondCM1(centaines: boolean): Item {
	return mul(rnd(2, 9), choice(centaines ? CENTAINES_CM1 : DIZAINES_CM1));
}

/* Décomposition au CM1 (distributivité « dans des cas simples », ma. l.128-129) : un
   nombre à 2 chiffres (11 à 49) multiplié par un nombre à 2 chiffres qu'on coupe en
   dizaines et unités. Ce second nombre reste SIMPLE à couper : 1 ou 2 dizaines, 1 ou 2
   unités (11, 12, 21, 22). Une plage plus large (jusqu'à 25) donnait 47 × 24 ou 49 × 25,
   trop durs de tête : c'est l'option minimale retenue par le pédagogue, conforme au
   critère 13 (#753). */
export const DECOMPOSES_CM1 = [11, 12, 21, 22];

function paireDecompositionCM1(): [number, number] {
	return [rnd(11, 49), choice(DECOMPOSES_CM1)];
}

const VERSIONS_CM1: VersionCM1[] = [
	{
		num: 5,
		id: 'math-ajouter-9-19-29',
		title: 'Ajouter 9, 19, 29, 39 (et 8, 18, 28, 38)',
		sub: 'Astuce : +29 = +30 puis -1 · +38 = +40 puis -2.',
		consigne: "Calcule en utilisant l'astuce.",
		tirer: ajouterCM1,
		build(ctx: RenderContext) {
			const items = uniqueExact(ajouterCM1, 12);
			return ficheHTML(this.num, this.title, this.sub, this.consigne, gridHTML(items, 4, ctx));
		},
	},
	{
		num: 6,
		id: 'math-soustraire-9-19-29',
		title: 'Soustraire 9, 19, 29, 39 (et 8, 18, 28, 38)',
		sub: 'Astuce : -29 = -30 puis +1 · -38 = -40 puis +2.',
		consigne: 'Calcule chaque soustraction.',
		tirer: soustraireCM1,
		build(ctx: RenderContext) {
			const items = uniqueExact(soustraireCM1, 12);
			return ficheHTML(this.num, this.title, this.sub, this.consigne, gridHTML(items, 4, ctx));
		},
	},
	{
		num: 12,
		id: 'math-multiplier-10-100',
		title: 'Multiplier par 10, par 100, par 1\u202F000',
		sub: '×10 : les unités deviennent des dizaines · ×100 : des centaines · ×1\u202F000 : des milliers.',
		consigne: 'Calcule.',
		tirer() {
			const m = choice(MULTIPLICATEURS_10_CM1);
			return mul(nombreAMultiplierCM1(m), m);
		},
		build(ctx: RenderContext) {
			// 4 calculs par multiplicateur, dans l'ordre 10, 100, 1 000 (comme la fiche CE2).
			const items = MULTIPLICATEURS_10_CM1.flatMap((m) =>
				uniqueExact(() => mul(nombreAMultiplierCM1(m), m), 4),
			);
			return ficheHTML(this.num, this.title, this.sub, this.consigne, gridHTML(items, 3, ctx));
		},
	},
	{
		num: 13,
		id: 'math-multiplier-4-8',
		title: 'Multiplier par 4, par 8',
		sub: '×4 = double du double · ×8 = double du double du double.',
		consigne: 'Calcule.',
		tirer() {
			const m = choice<4 | 8>([4, 8]);
			return mul(nombreX4X8CM1(m), m);
		},
		build(ctx: RenderContext) {
			const items = uniqueExact(() => mul(nombreX4X8CM1(4), 4), 6).concat(
				uniqueExact(() => mul(nombreX4X8CM1(8), 8), 6),
			);
			return ficheHTML(this.num, this.title, this.sub, this.consigne, gridHTML(items, 3, ctx));
		},
	},
	{
		num: 14,
		id: 'math-multiplier-20-30-40',
		title: 'Multiplier par des dizaines et des centaines',
		sub: 'Astuce : 6 × 70 = 42 dizaines = 420 · 3 × 400 = 12 centaines = 1\u202F200.',
		consigne: 'Calcule.',
		tirer: () => multiplierRondCM1(rnd(0, 1) === 0),
		build(ctx: RenderContext) {
			// Moitié dizaines, moitié centaines (critère 14 : au moins un tiers de centaines).
			const items = uniqueComm(() => multiplierRondCM1(false), 6).concat(
				uniqueComm(() => multiplierRondCM1(true), 6),
			);
			return ficheHTML(this.num, this.title, this.sub, this.consigne, gridHTML(items, 3, ctx));
		},
	},
	{
		num: 15,
		id: 'math-decomposer-multiplication',
		title: 'Décomposer pour calculer une multiplication',
		sub: 'Ex : 45 × 21 = (45×20) + (45×1) = 900 + 45 = 945.',
		consigne: 'Décompose puis calcule. Écris les étapes.',
		tirer() {
			const [a, b] = paireDecompositionCM1();
			return mul(a, b);
		},
		build(ctx: RenderContext) {
			const paires = pairesDistinctes(paireDecompositionCM1, 6);
			return ficheHTML(
				this.num,
				this.title,
				this.sub,
				this.consigne,
				lignesDecomposition(paires, ctx, true),
			);
		},
	},
];

/* Niveaux servis par une leçon rouverte, pour le repli du niveau demandé : MÊME règle que
   `calibrated` (`closestSupported`) — un CM2 joue la version CM1, un CP ou un CE1 celle
   du CE2. */
const NIVEAUX_REOUVERTS: SchoolLevel[] = ['ce2', 'cm1'];
const joueLeCM1 = (niveau: SchoolLevel): boolean =>
	closestSupported(NIVEAUX_REOUVERTS, niveau) === 'cm1';

/** Fiche de calcul mental d'une leçon AU NIVEAU JOUÉ : la version CM1 d'une leçon CE2
 *  rouverte (#753) quand ce niveau sert le CM1, sinon la fiche unique de la leçon. Sans
 *  niveau, la fiche historique (celle du CE2 pour une leçon rouverte). */
export function ficheCalculMental(id: string, niveau?: SchoolLevel): FicheCalculMental | undefined {
	if (niveau !== undefined && joueLeCM1(niveau)) {
		const cm1 = VERSIONS_CM1.find((l) => l.id === id);
		if (cm1) return cm1;
	}
	return LESSONS_CALCUL_MENTAL.find((l) => l.id === id);
}

export function buildFiches() {
	// Chaque fiche a son propre contexte (compteur d'id repart de 0) : c'est un rendu
	// isolé « une leçon = une fiche », jamais assemblé dans un même document interactif.
	return LESSONS.map((l) => l.build(createRenderContext({ lessonId: l.id })));
}

/* ============================================================
   Bilans express (3 calculs par leçon)
   ============================================================ */
/* Thème d'un bloc de bilan express = le TITRE de la leçon (#722 : un seul nom par leçon,
   partout — la table de libellés courts qui vivait ici est partie avec ceux du catalogue). */
export const THEMES: Record<number, string> = Object.fromEntries(
	LESSONS_CALCUL_MENTAL.map((l) => [l.num, l.title]),
);
/* Un calcul de la leçon de numéro `k`. `niveau` (#753) : le niveau JOUÉ ; quand il sert le
   CM1 et que la leçon a une version CM1, c'est elle qui tire. Sans niveau (bilan express
   historique, vues « toutes les leçons »), le calcul du CE2 : rien ne change pour eux. */
export function bilanQ(k: number, niveau?: SchoolLevel): Item | undefined {
	const versionCM1 =
		niveau !== undefined && joueLeCM1(niveau) ? VERSIONS_CM1.find((v) => v.num === k) : undefined;
	if (versionCM1) return versionCM1.tirer();
	switch (k) {
		case 1: {
			let a = rnd(2, 9),
				b = rnd(2, 9);
			[a, b] = [Math.min(a, b), Math.max(a, b)];
			return add(a, b);
		}
		case 2: {
			// Trois familles de compléments (#287) : à 10, à 100 et à 1000 (centaines
			// rondes). Élargir le pool casse la répétition de l'ancien duo 10/100
			// (9 + 9 valeurs). rnd/choice passent par randFloat (donc seedable) : le
			// corrigé imprimable correspond à la feuille (#41). Réponse calculée par comp().
			const f = rnd(1, 3);
			if (f === 1) return comp(rnd(1, 9), 10);
			if (f === 2) return comp(choice([10, 20, 30, 40, 50, 60, 70, 80, 90]), 100);
			return comp(choice([100, 200, 300, 400, 500, 600, 700, 800, 900]), 1000);
		}
		case 3:
			// Le double : n de 1 à 50 au CE2 (#287, élargi depuis 1–39).
			return dbl(rnd(1, 50));
		case 4:
			return half(choice(CIBLES_MOITIES));
		case 5:
			return add(rnd(20, 60), choice([8, 9, 18, 19, 28, 29]));
		case 6:
			return sub(rnd(40, 85), choice([9, 19, 29, 39]));
		case 7: {
			let a = rnd(2, 9),
				b = rnd(2, 9);
			[a, b] = [Math.min(a, b), Math.max(a, b)];
			return mul(a, b);
		}
		case 8:
			return half(choice(CIBLES_MOITIE_PAIR));
		case 9:
			return mul(rnd(2, 12), 25);
		case 10:
			return facteur(choice([2, 3, 4, 5, 6, 10, 12, 15, 20, 30]), 60);
		case 11: {
			const b = choice([10, 20, 30, 40, 100, 200, 300]),
				op = choice(['+', '-']);
			const a = op === '-' ? rnd(b + 20, 600) : rnd(120, 500);
			return op === '+' ? add(a, b) : sub(a, b);
		}
		case 12:
			return mul(rnd(2, 40), choice([10, 100]));
		case 13:
			return mul(rnd(3, 15), choice([4, 8]));
		case 14:
			return mul(rnd(2, 12), choice([20, 30, 40]));
		case 15:
			return mul(rnd(3, 9), choice(CIBLES_DECOMPO_MULT));
		// ---- CM1 (#241) ----
		case 16:
			// Multiples de 50 : 50×2 → 50×12 (clone CM1 des multiples de 25).
			return mul(choice(FACTEURS_MULTIPLES_50), 50);
		case 17:
			// Diviser par 10 OU par 100 : quotient ENTIER garanti (dividende = multiple
			// exact tiré dans la plage), jamais de reste ni de virgule.
			return choice([10, 100]) === 10
				? div(choice(DIVIDENDES_DIV_10), 10)
				: div(choice(DIVIDENDES_DIV_100), 100);
	}
}
export function bilanBlocks(nbQ: number) {
	const blocks: { num: number; id: string; theme: string; ops: Item[] }[] = [];
	for (const lesson of LESSONS) {
		const k: string[] = [],
			ops: Item[] = [];
		let t = 0;
		while (ops.length < nbQ && t < 300) {
			const o = bilanQ(lesson.num)!,
				key = commKey(o.text);
			if (!k.includes(key)) {
				k.push(key);
				ops.push(o);
			}
			t++;
		}
		blocks.push({ num: lesson.num, id: lesson.id, theme: THEMES[lesson.num], ops });
	}
	return blocks;
}
/* Les bilans personnalisés multi-matières (sélection libre de leçons) sont
   construits par src/core/build.ts (bilanBlocksForIds), qui aiguille math vs
   autres matières — pour l'impression : à l'écran, un bilan se joue en parcours
   guidé (#777, core/bilan-parcours.ts). */
/* numero = libellé ; le bloc temps total est print-only */
export function bilanHTML(numero: number): SafeHtml {
	// Un seul contexte pour tout le document : le compteur d'id est partagé entre les
	// blocs (ids uniques dans la page) ; seule la leçon courante change bloc par bloc.
	const ctx = createRenderContext();
	const blocks = bilanBlocks(3);
	const cells = joindre(
		blocks.map((b) => {
			const ops = withLessonId(ctx, b.id, () =>
				joindre(b.ops.map((o) => html`<div class="bop">${renderItem(o, ctx)}</div>`)),
			);
			return html`<div class="bloc"><span class="blab">M${b.num}.</span> <span class="btheme">${b.theme}</span>${ops}</div>`;
		}),
	);
	return html`<div class="page">
    <p class="bilan-title">Bilan express ${numero} — toutes les leçons</p>
    <p class="bilan-sub">3 calculs par leçon · objectif : environ 15 minutes.
       <span class="print-only">Prénom : __________   Date : ________</span></p>
    <p class="bilan-temps print-only">Temps total : ______ min</p>
    <div class="bilan-grid">${cells}</div>
    <p class="foot print-only">Ludaskia</p>
  </div>`;
}

/* ============================================================
   Impression CONTEXTUELLE (issue #40)
   Un PrintScope décrit quoi imprimer ; buildPrintableDOM s'appuie sur le
   pipeline générique (buildLessonFiche / bilanBlocksForIds), donc TOUTES les
   matières (maths + conjugaison), pas seulement le calcul mental.
   ============================================================ */
export interface PrintScope {
	title: string; // titre de la page de garde
	lessonIds: string[]; // leçons à imprimer (toutes matières)
	kind: 'fiches' | 'bilan'; // entraînement vs évaluation
	nbQ?: number; // questions par leçon pour un bilan (défaut 3)
	corrige?: boolean; // #41 : ajouter un corrigé (mêmes items, réponses révélées)
	// #234 : niveau de calibrage forcé (impression au niveau d'un profil consulté par
	// l'encadrant). Absent = niveau effectif du profil/niveau ACTIF (comportement usuel).
	level?: SchoolLevel;
}

// Au-delà de ce volume, on prévient (gros PDF) et on suggère l'impression par catégorie.
const PRINT_PAGES_WARN = 20;
// Leçons à lignes longues : elles occupent leur propre page à l'impression.
const LONG_FICHE_LESSONS = new Set(['math-decompo-60', 'math-decomposer-multiplication']);

/* Page de garde dynamique : titre du périmètre, nombre réel de fiches/leçons,
   consigne générique (« je prends le temps qu'il me faut »). Pas de « 15
   ateliers » ni « je calcule de tête » codés en dur. */
export function coverHTML(scope: PrintScope): SafeHtml {
	const n = scope.lessonIds.length;
	const sousTitre =
		scope.kind === 'bilan'
			? `Bilan · ${n} leçon${n > 1 ? 's' : ''}`
			: `Fiches d'entraînement · ${n} fiche${n > 1 ? 's' : ''}`;
	const warn =
		n >= PRINT_PAGES_WARN
			? html`<p class="cover-warn">Beaucoup de pages : tu peux aussi imprimer une catégorie à la fois.</p>`
			: VIDE;
	return html`<div class="page cover print-only">
    <div class="big">Ludaskia</div>
    <div class="tagline">${scope.title}</div>
    <div class="cover-sub">${sousTitre}</div>
    <div class="idbox"><div>Prénom : ______________________</div><div>Date : ______________________</div></div>
    <p class="consigne">Je prends le temps qu'il me faut. Si je bloque, je passe et j'y reviens à la fin. Bon travail !</p>
    ${warn}
  </div>`;
}

/* Fiches paginées pour l'impression : 2 par A4, les leçons « longues » seules.
   `level` (optionnel) force le calibrage (impression au niveau d'un profil consulté, #234). */
function fichesPagesForIds(
	lessonIds: string[],
	level: SchoolLevel | undefined,
	ctx: RenderContext,
): SafeHtml {
	const pages: SafeHtml[] = [];
	let cur: SafeHtml[] = [];
	const flush = () => {
		if (cur.length) {
			const corps = joindre(cur);
			pages.push(html`<div class="page">${corps}<p class="foot print-only">Ludaskia</p></div>`);
			cur = [];
		}
	};
	for (const id of lessonIds) {
		const fiche = buildLessonFiche(id, level, ctx);
		if (LONG_FICHE_LESSONS.has(id)) {
			flush();
			pages.push(html`<div class="page">${fiche}<p class="foot print-only">Ludaskia</p></div>`);
			continue;
		}
		cur.push(fiche);
		if (cur.length >= 2) flush();
	}
	flush();
	return joindre(pages);
}

/* Bilan imprimable multi-matières : nbQ questions par leçon, mise en page grille. */
function bilanPrintHTML(scope: PrintScope, ctx: RenderContext): SafeHtml {
	const nbQ = scope.nbQ ?? 3;
	const blocks = bilanBlocksForIds(scope.lessonIds, nbQ, scope.level);
	const cells = joindre(
		blocks.map((b) => {
			const ops = withLessonId(ctx, b.id, () =>
				joindre(b.ops.map((o) => html`<div class="bop">${renderItem(o, ctx)}</div>`)),
			);
			// Bloc de QCM imprimé (#289) : consigne d'action « Coche… » sous le thème (le
			// bilan n'a pas de consigne par leçon, contrairement à la fiche).
			const isQcm = b.ops.some(estItemQcm);
			const action = isQcm
				? html`<span class="bloc-consigne">Coche la bonne réponse.</span>`
				: VIDE;
			// Titre IMPRIMÉ (#777, critère 19) : jamais « Clique sur… » sur papier.
			return html`<div class="bloc"><span class="btheme">${b.themeImpression}</span>${action}${ops}</div>`;
		}),
	);
	return html`<div class="page">
    <p class="bilan-title">${scope.title}</p>
    <p class="bilan-sub">${nbQ} question${nbQ > 1 ? 's' : ''} par leçon · ${blocks.length} leçon${blocks.length > 1 ? 's' : ''}
       <span class="print-only">Prénom : __________   Date : ________</span></p>
    <div class="bilan-grid">${cells}</div>
    <p class="foot print-only">Ludaskia</p>
  </div>`;
}

/* Page de garde du corrigé (#41) : sépare nettement les réponses (copie du parent)
   de la feuille de l'enfant. Pas de cartouche prénom/date. */
function corrigeCoverHTML(scope: PrintScope): SafeHtml {
	const n = scope.lessonIds.length;
	const sousTitre =
		scope.kind === 'bilan'
			? `Réponses du bilan · ${n} leçon${n > 1 ? 's' : ''}`
			: `Réponses des fiches · ${n} fiche${n > 1 ? 's' : ''}`;
	return html`<div class="page cover cover-corrige print-only">
    <div class="big">Corrigé</div>
    <div class="tagline">${scope.title}</div>
    <div class="cover-sub">${sousTitre}</div>
    <p class="consigne">Les bonnes réponses sont indiquées. À garder par le parent pour la correction.</p>
  </div>`;
}

/* Document imprimable pour un périmètre donné. Page de garde dynamique, sauf
   pour une fiche d'une seule leçon. Jamais de bilan récap collé aux fiches :
   « fiches » et « bilan » sont deux documents distincts (kind).
   Chaque corps est rendu dans un contexte d'impression FRAIS et local (#352,
   printMode #289 : QCM en cases à cocher, zone-réponse garantie, consignes-crayon) :
   aucun état de module n'est posé ni à retirer, donc l'écran n'en hérite jamais. */
export function buildPrintableDOM(scope: PrintScope): SafeHtml {
	const single = scope.lessonIds.length === 1;
	const cover = single ? VIDE : coverHTML(scope);
	// Un corps (fiches ou bilan) dans son contexte d'impression : compteur d'id à 0,
	// printMode actif, corrigeMode selon la passe. Les items sont régénérés à chaque appel.
	const renderBody = (corrige: boolean): SafeHtml => {
		const ctx = createRenderContext({ printMode: true, corrigeMode: corrige });
		return scope.kind === 'bilan'
			? bilanPrintHTML(scope, ctx)
			: fichesPagesForIds(scope.lessonIds, scope.level, ctx);
	};
	if (!scope.corrige) return html`${cover}${renderBody(false)}`;
	// Corrigé (#41) : on rend le corps DEUX fois — feuille vierge puis réponses révélées —
	// sur les MÊMES items. Le pipeline régénérant aléatoirement, on fixe une graine commune
	// (withSeed) pour que le corrigé corresponde à la feuille.
	const seed = randomSeed();
	const blank = withSeed(seed, () => renderBody(false));
	const corrige = withSeed(seed, () => html`${corrigeCoverHTML(scope)}${renderBody(true)}`);
	return html`${cover}${blank}${corrige}`;
}
