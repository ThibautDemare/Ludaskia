/* ============================================================
   Suite de motifs (#826, CM1, « Je continue les dessins ») : les étapes d'une suite de
   dessins qui grandissent, et les dessins proposés au choix. Module PUR : chaque fonction
   rend une CHAÎNE de balisage.

   Un dessin est une liste de CASES [colonne, rang] dans une boîte carrée (rang 0 en bas,
   ancré en (0, 0)), chaque case portant une forme pleine (carré, rond ou triangle). Toutes
   les étapes et toutes les propositions d'un exercice partagent la même boîte, donc le
   même `viewBox` : une forme a la même taille partout, et la boîte ne trahit jamais la
   réponse (avis designer, #826).

   Deux rendus :
   - `renderSuiteMotifs` : les étapes montrées, en liste ordonnée (`<ol class="motifs">`),
     puis la carte de l'étape à trouver (« ? »), qui porte aussi sa solution, cachée par le
     CSS tant que la question n'est pas tranchée (`.motifs-solution`, figures.scss) ;
   - `renderMotifPropose` : un dessin proposé dans un bouton-choix, avec sa lettre ; le SVG
     est décoratif, le bouton est nommé par son `aria-label` (`choicesView`).

   Pas de `figure-svg` (classe `motif-svg`) : les règles de `.figure-svg` (largeur, hauteur
   dans un bouton-choix, impression) casseraient l'échelle commune des cartes.

   Le libellé accessible (`decrireMotif`) dit le nombre ET la disposition des formes
   (critère 8) : « 7 carrés, 4 en bas et 3 en colonne au-dessus, à gauche ». Il se
   recalcule depuis les cases : aucune phrase ne voyage dans un lien partagé. Le compte
   VISIBLE sous un dessin proposé, lui, dit « N formes » sans nommer la forme (textes arrêtés
   du 30/12) : le lecteur d'écran entend déjà le nom dans le libellé du bouton.
   ============================================================ */
import { enumererFr, escapeHTML } from '../utils';
import { circle, enveloppeSvg, polygon, rect } from './primitives';

export type FormeMotif = 'carre' | 'rond' | 'triangle';
/** Une case : [colonne, rang], rang 0 en bas. */
export type Cellule = [number, number];
export type LettreMotif = 'A' | 'B' | 'C';

/* ---------- Libellé accessible ---------- */

const NOMS: Record<FormeMotif | 'forme', [string, string]> = {
	carre: ['carré', 'carrés'],
	rond: ['rond', 'ronds'],
	triangle: ['triangle', 'triangles'],
	forme: ['forme', 'formes'],
};

/** « 1 carré », « 7 triangles » ; « 1 forme », « 8 formes » pour le compte qui ne nomme pas
 *  la forme. */
const compterFormes = (n: number, forme: FormeMotif | 'forme'): string =>
	`${n} ${NOMS[forme][n === 1 ? 0 : 1]}`;

/** Les colonnes occupées de chaque rangée, de bas en haut (rangées vides sautées). */
function rangeesDe(cellules: readonly Cellule[]): number[][] {
	const rangs = [...new Set(cellules.map((c) => c[1]))].sort((a, b) => a - b);
	return rangs.map((r) =>
		cellules
			.filter((c) => c[1] === r)
			.map((c) => c[0])
			.sort((a, b) => a - b),
	);
}

/** Le nombre de formes et leur disposition, rangées lues de bas en haut :
 *  « 1 carré » ; « 4 carrés en ligne » / « en colonne » ; « 8 carrés, 2 rangées de 4 » (ou
 *  « 2 colonnes de 4 » si le rectangle est plus haut que large) ; « 7 carrés, 4 en bas et 3
 *  en colonne au-dessus, à gauche » (« 3 carrés, 2 en bas et 1 au-dessus, à gauche » : une
 *  seule forme n'est pas « en colonne », L2) ; sinon « 10 carrés, 4 en bas, puis 3, 2 et 1 au-dessus,
 *  à droite » (« à gauche » si toutes les rangées partent de la première colonne, « à
 *  droite » si elles finissent toutes à la même, rien sinon). Indépendant de l'ordre des
 *  cases. */
export function decrireMotif(cellules: readonly Cellule[], forme: FormeMotif): string {
	const n = cellules.length;
	const nom = compterFormes(n, forme);
	if (n === 1) return nom;
	const rangees = rangeesDe(cellules);
	if (rangees.length === 1) return `${nom} en ligne`;
	if (new Set(cellules.map((c) => c[0])).size === 1) return `${nom} en colonne`;
	const bas = rangees[0];
	const dernier = bas[bas.length - 1];
	const contigu = bas.every((x, i) => x === bas[0] + i);
	if (contigu && rangees.every((r) => r.join() === bas.join())) {
		const [lignes, colonnes] = [rangees.length, bas.length];
		return colonnes >= lignes
			? `${nom}, ${lignes} rangées de ${colonnes}`
			: `${nom}, ${colonnes} colonnes de ${lignes}`;
	}
	const dessus = rangees.slice(1);
	if (dessus.every((r) => r.length === 1 && r[0] === dessus[0][0])) {
		const col = dessus[0][0];
		const cote = col === bas[0] ? 'à gauche' : col === dernier ? 'à droite' : '';
		const dessusDit = dessus.length === 1 ? '1 au-dessus' : `${dessus.length} en colonne au-dessus`;
		if (cote) return `${nom}, ${bas.length} en bas et ${dessusDit}, ${cote}`;
	}
	const debut = `${nom}, ${bas.length} en bas, puis ${enumererFr(dessus.map((r) => String(r.length)))} au-dessus`;
	if (rangees.every((r) => r[0] === 0)) return `${debut}, à gauche`;
	if (rangees.every((r) => r[r.length - 1] === dernier)) return `${debut}, à droite`;
	return debut;
}

/** « Étape 2 : 3 carrés, … », espace insécable avant « : ». */
export const libelleEtape = (k: number, description: string): string =>
	`Étape ${k}\u00a0: ${description}`;

/* ---------- Dessin ---------- */

/** Côté d'une case, en unités de `viewBox`. Entre deux formes voisines, en ligne comme en
 *  colonne, il reste au moins 4/20 de case de vide (E5, accessibilité : des formes qui se
 *  touchent presque se comptent mal) : 5 pour le carré, 4 pour le rond et le triangle. */
const CASE = 20;
const MARGE_CARRE = 2.5;
const RAYON_ROND = 8;
const DEMI_BASE_TRIANGLE = 8;
const HAUT_TRIANGLE = 2;
const BAS_TRIANGLE = 18;

/** `fill` explicite en `--ink` (pas `currentColor`) : un bouton-choix corrigé passe sa couleur
 *  de texte en vert ou en rouge, les formes, elles, restent de la couleur de l'encre. */
const FORME = { class: 'motif-forme', fill: 'var(--ink)' } as const;

function formeSvg(forme: FormeMotif, [col, rang]: Cellule, boite: number): string {
	const x = col * CASE;
	const y = (boite - 1 - rang) * CASE;
	const milieu = x + CASE / 2;
	switch (forme) {
		case 'carre':
			return rect(
				x + MARGE_CARRE,
				y + MARGE_CARRE,
				CASE - 2 * MARGE_CARRE,
				CASE - 2 * MARGE_CARRE,
				FORME,
			);
		case 'rond':
			return circle(milieu, y + CASE / 2, RAYON_ROND, FORME);
		case 'triangle':
			return polygon(
				[
					[milieu, y + HAUT_TRIANGLE],
					[milieu + DEMI_BASE_TRIANGLE, y + BAS_TRIANGLE],
					[milieu - DEMI_BASE_TRIANGLE, y + BAS_TRIANGLE],
				],
				FORME,
			);
	}
}

interface DessinOpts {
	classe: string;
	/** Absent : SVG décoratif (le parent porte le nom). */
	ariaLabel?: string;
}

function dessinSvg(
	forme: FormeMotif,
	boite: number,
	cellules: readonly Cellule[],
	o: DessinOpts,
): string {
	const corps = cellules.map((c) => formeSvg(forme, c, boite)).join('');
	const cote = boite * CASE;
	return enveloppeSvg(
		{
			w: cote,
			h: cote,
			classe: o.classe,
			ariaLabel: o.ariaLabel,
			decoratif: o.ariaLabel === undefined,
		},
		corps,
	);
}

/** Les étapes montrées, puis la carte de l'étape suivante : « ? » et, cachée par le CSS
 *  jusqu'à ce que la question soit tranchée, sa solution dessinée. Titre « Étape k » visible
 *  mais caché au lecteur d'écran, qui entend le libellé du dessin (« Étape 2 : 3 carrés… »).
 *  `role="list"` : une liste sans puces (`list-style: none`) perd sa sémantique sous
 *  VoiceOver (A3). */
export function renderSuiteMotifs(
	forme: FormeMotif,
	boite: number,
	etapes: readonly Cellule[][],
	solution: readonly Cellule[],
): string {
	const titre = (k: number): string =>
		`<span class="motifs-titre" aria-hidden="true">Étape ${k}</span>`;
	const montrees = etapes.map(
		(cellules, i) =>
			`<li class="motifs-etape">${titre(i + 1)}${dessinSvg(forme, boite, cellules, {
				classe: 'motif-svg',
				ariaLabel: libelleEtape(i + 1, decrireMotif(cellules, forme)),
			})}</li>`,
	);
	const k = etapes.length + 1;
	const inconnue =
		`<span class="motifs-inconnue" role="img" aria-label="${escapeHTML(libelleEtape(k, 'à trouver'))}">` +
		`<span aria-hidden="true">?</span></span>`;
	const revelee = dessinSvg(forme, boite, solution, {
		classe: 'motif-svg motifs-solution',
		ariaLabel: libelleEtape(k, decrireMotif(solution, forme)),
	});
	const cible = `<li class="motifs-etape motifs-etape--cible">${titre(k)}${inconnue}${revelee}</li>`;
	return `<ol class="motifs" role="list">${montrees.join('')}${cible}</ol>`;
}

/** Un dessin proposé (contenu d'un bouton-choix) : sa lettre sur une ligne de tête, qui
 *  accueille aussi la pastille du verdict après la réponse (B2 : jamais en coin, elle
 *  couvrirait des formes), le dessin, puis son nombre de formes (« 8 formes »), montré après
 *  la réponse. */
export function renderMotifPropose(
	forme: FormeMotif,
	boite: number,
	cellules: readonly Cellule[],
	lettre: LettreMotif,
): string {
	const compte = compterFormes(cellules.length, 'forme');
	return (
		`<span class="motif-choix">` +
		`<span class="motif-choix-tete" aria-hidden="true">` +
		`<span class="motif-choix-lettre">${lettre}</span>` +
		`<span class="motif-choix-pastille"></span></span>` +
		dessinSvg(forme, boite, cellules, { classe: 'motif-svg' }) +
		`<span class="motif-choix-compte" aria-hidden="true">${compte}</span>` +
		`</span>`
	);
}
