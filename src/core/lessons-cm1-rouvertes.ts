/* ============================================================
   Leçons CE2 de calcul mental rouvertes au CM1 (#753) — logique PURE.
   ------------------------------------------------------------
   Extrait de core/lessons.ts : les versions CM1 (`VERSIONS_CM1`) et les deux aides de
   la fiche de décomposition qu'elles partagent avec la fiche CE2 (`pairesDistinctes`,
   `lignesDecomposition`). core/lessons.ts importe ce module ; l'inverse est interdit,
   pour qu'aucun cycle ne s'installe.
   ============================================================ */
import { rnd, choice, uniqueComm, uniqueExact } from './utils';
import { add, sub, mul, gridHTML, ficheHTML, nextInputId, ariaChamp, lessonAttr } from './items';
import type { Item, RenderContext } from './items';
import type { SchoolLevel } from './catalog';
import { closestSupported } from './levels';
import { drapeau, html, joindre, type SafeHtml } from './html';

/* `n` couples (a, b) DISTINCTS d'une fiche de décomposition, tirés par `tirer`. Partagé par
   la fiche CE2 et la fiche CM1 (#753) : même boucle, même ordre de tirage qu'avant
   l'extraction, donc la fiche CE2 sort à l'identique sous une graine donnée. */
export function pairesDistinctes(tirer: () => [number, number], n: number): [number, number][] {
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
export function lignesDecomposition(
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

export const VERSIONS_CM1: VersionCM1[] = [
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
export const joueLeCM1 = (niveau: SchoolLevel): boolean =>
	closestSupported(NIVEAUX_REOUVERTS, niveau) === 'cm1';
