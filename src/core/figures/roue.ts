/* ---------- Roue de couleurs (#760, probabilités CM1) ----------
   Une roue partagée en parts colorées, vue d'en haut, SANS flèche ni aiguille : la figure
   montre l'expérience (« on fait tourner la roue »), jamais un résultat. Chaque part porte
   le NOM de sa couleur (critère 4 : ni initiale ni motif à décoder), en `--roue-encre`
   sur l'aplat `--roue-<couleur>` ; le trait `--roue-trait` dessine le contour et les
   séparations, qui permettent de COMPTER les parts d'une même couleur.

   Deux familles de roues, celles du corpus validé par le pédagogue :
   - parts ÉGALES (2, 4 ou 8), groupées par couleur, la première séparation en haut ;
   - 2 parts INÉGALES : une petite part de 60 à 90°, centrée en bas, et une très grande.

   La phrase de partage (`partageRoue`) est la même que celle de l'énoncé : le lecteur
   d'écran entend ce que l'enfant voit, et l'énoncé suffit seul au journal de l'encadrant.
   Aucune fraction dans cette phrase (critère 12) : « 3 rouges, 1 bleue », jamais « un
   quart ». */
import { circle, sector, svgCanvas, text, polar } from './primitives';

export type CouleurRoue = 'rouge' | 'bleu' | 'vert' | 'jaune';
export const COULEURS_ROUE: readonly CouleurRoue[] = ['rouge', 'bleu', 'vert', 'jaune'];

/** Le mot accordé à « part » (féminin) : « bleue », « vertes ». */
export function couleurPart(c: CouleurRoue, pluriel = false): string {
	const f = c === 'bleu' || c === 'vert' ? `${c}e` : c;
	return pluriel ? `${f}s` : f;
}

/** Couleurs dans l'ordre de leur première part, avec leur nombre de parts. */
function compte(parts: readonly CouleurRoue[]): [CouleurRoue, number][] {
	const n = new Map<CouleurRoue, number>();
	for (const c of parts) n.set(c, (n.get(c) ?? 0) + 1);
	return [...n];
}

/** Phrase de partage, sans le mot « Roue » : « partagée en 4 parts égales : 3 rouges,
    1 bleue. ». `petite` (2 parts seulement) : angle de la petite part, `parts[1]` ; la
    grande est `parts[0]`. */
export function partageRoue(parts: readonly CouleurRoue[], petite?: number): string {
	if (petite !== undefined && parts.length === 2)
		return `partagée en 2 parts inégales : une très grande part ${couleurPart(parts[0])} et une petite part ${couleurPart(parts[1])}.`;
	const detail = compte(parts)
		.map(([c, k]) => `${k} ${couleurPart(c, k > 1)}`)
		.join(', ');
	return `partagée en ${parts.length} parts égales : ${detail}.`;
}

/** Description complète, lue par le lecteur d'écran (`aria-label` et `<desc>`). */
export function descriptionRoue(parts: readonly CouleurRoue[], petite?: number): string {
	return `Roue ${partageRoue(parts, petite)}`;
}

const C = 120;
const R = 112;
const TRAIT = {
	stroke: 'var(--roue-trait)',
	'stroke-width': 3,
	'stroke-linejoin': 'round',
} as const;
const MOT = {
	'font-family': 'var(--ui)',
	'font-weight': 800,
	'font-size': 17,
	'text-anchor': 'middle',
	'dominant-baseline': 'central',
	fill: 'var(--roue-encre)',
} as const;

/** Rayon où poser le mot : assez loin du moyeu, assez loin du bord pour une part étroite. */
const RAYON_MOT: Record<number, number> = { 2: 56, 4: 65, 8: 76 };

interface PartGeo {
	couleur: CouleurRoue;
	debut: number;
	fin: number;
	/** Angle et rayon du mot. */
	angleMot: number;
	rayonMot: number;
}

function geometrie(parts: readonly CouleurRoue[], petite?: number): PartGeo[] {
	if (petite !== undefined && parts.length === 2) {
		const demi = petite / 2;
		return [
			{ couleur: parts[0], debut: 90 + demi, fin: 450 - demi, angleMot: -90, rayonMot: 50 },
			{ couleur: parts[1], debut: 90 - demi, fin: 90 + demi, angleMot: 90, rayonMot: 78 },
		];
	}
	const pas = 360 / parts.length;
	const rayon = RAYON_MOT[parts.length] ?? 70;
	return parts.map((couleur, i) => ({
		couleur,
		debut: -90 + i * pas,
		fin: -90 + (i + 1) * pas,
		angleMot: -90 + (i + 0.5) * pas,
		rayonMot: rayon,
	}));
}

/** La roue dessinée : une part par élément de `parts` (groupés par couleur), le nom de la
    couleur dans chaque part, un moyeu. */
export function renderRoue(parts: readonly CouleurRoue[], petite?: number): string {
	const geo = geometrie(parts, petite);
	const body: string[] = [];
	for (const p of geo)
		body.push(sector(C, C, R, p.debut, p.fin, { fill: `var(--roue-${p.couleur})`, ...TRAIT }));
	for (const p of geo) {
		const [x, y] = polar(C, C, p.rayonMot, p.angleMot);
		body.push(text(x, y, p.couleur, MOT));
	}
	body.push(circle(C, C, 6, { fill: 'var(--roue-trait)' }));
	const desc = descriptionRoue(parts, petite);
	return svgCanvas(240, 240, 'Roue de couleurs', desc, body.join(''), 'figure-roue', desc);
}
