/* ============================================================
   Grille de déplacement (#762) — rendu SVG pur.
   ------------------------------------------------------------
   Une grille repérée (lettres de colonne en haut, numéros de ligne à gauche,
   ligne 1 en haut), des cases interdites (hachures ET croix), la case de départ
   en pointillé, l'étoile encadrée, le robot vu de dessus (pointe dans le sens
   de son orientation), puis, après validation, des tracés et des marques.

   Juste et faux se distinguent par la FORME, jamais par la seule couleur : trait
   plein / tirets, coche / croix, et une légende posée par l'hôte. Aucune
   animation (D8). Couleurs par tokens (`var(--…)`), jamais en dur.

   Pas une variante de `FigureSpec` : la grille est montée par un widget qui
   superpose ses propres boutons de case (`geometrieGrille` donne les proportions
   de la zone des cases pour cette superposition).
   ============================================================ */
import type { Arret, CaseGrille, Direction, EtatRobot, Instruction } from '../deplacement';
import { arc, circle, enveloppeSvg, line, polygon, polyline, r2, rect, text } from './primitives';

/** Côté d'une case, marge des repères (gauche et haut) et bord (droite et bas), en unités du viewBox. */
export const GEOM_GRILLE = { cote: 40, marge: 24, bord: 4 } as const;

export interface GeometrieGrille {
	largeur: number;
	hauteur: number;
	/** Zone des cases, en pourcentage du viewBox : sert à superposer les boutons de case. */
	zone: { gauche: number; haut: number; largeur: number; hauteur: number };
}

export function geometrieGrille(colonnes: number, lignes: number): GeometrieGrille {
	const { cote, marge, bord } = GEOM_GRILLE;
	const largeur = marge + colonnes * cote + bord;
	const hauteur = marge + lignes * cote + bord;
	const pc = (v: number, total: number) => r2((v / total) * 100);
	return {
		largeur,
		hauteur,
		zone: {
			gauche: pc(marge, largeur),
			haut: pc(marge, hauteur),
			largeur: pc(colonnes * cote, largeur),
			hauteur: pc(lignes * cote, hauteur),
		},
	};
}

export type StyleTrace = 'enfant' | 'exemple' | 'solution';

export interface TraceGrille {
	etats: readonly EtatRobot[];
	style: StyleTrace;
	/** Numéro de l'instruction sur chaque case atteinte (jamais sur papier : le texte de la feuille et du corrigé doit être le même). */
	numeros: boolean;
	/** Arrêt de la simulation : une sortie ou une case interdite est marquée d'une croix. */
	arret?: Arret;
	/** Suite d'où viennent les états : sert à numéroter par instruction (virages compris). */
	suite?: readonly Instruction[];
	/** Décalé d'un coin de case (A3, SC 1.4.1) : le chemin d'exemple dessiné AVEC le trajet
	 *  de l'enfant passe souvent par les mêmes cases ; superposés, les deux ne se
	 *  distingueraient plus que par la couleur et le pointillé. */
	decale?: boolean;
}

/** Décalage d'un tracé `decale`, en unités du viewBox (côté de case : 40). */
export const DECALAGE_TRACE = 6;

export interface SpecGrilleDeplacement {
	colonnes: number;
	lignes: number;
	depart: CaseGrille;
	orientation: Direction;
	interdites: readonly CaseGrille[];
	cible?: CaseGrille;
	/** Robot affiché (par défaut : sur la case de départ, dans son orientation). */
	robot?: EtatRobot;
	traces?: readonly TraceGrille[];
	marques?: readonly { case: CaseGrille; type: 'juste' | 'faux' }[];
	titre: string;
	description: string;
	/** SVG décoratif (`aria-hidden`) : la superposition de boutons porte le sens. */
	decorative?: boolean;
	/** Rendu papier : traits plus marqués, aucun texte hors des repères. */
	papier?: boolean;
}

const coin = (c: CaseGrille): [number, number] => [
	GEOM_GRILLE.marge + c.col * GEOM_GRILLE.cote,
	GEOM_GRILLE.marge + c.lig * GEOM_GRILLE.cote,
];
const centre = (c: CaseGrille): [number, number] => {
	const [x, y] = coin(c);
	return [x + GEOM_GRILLE.cote / 2, y + GEOM_GRILLE.cote / 2];
};
const nom = (c: CaseGrille): string => `${String.fromCharCode(65 + c.col)}${c.lig + 1}`;

const ANGLE: Readonly<Record<Direction, number>> = { haut: 0, droite: 90, bas: 180, gauche: 270 };
const PAS: Readonly<Record<Direction, [number, number]>> = {
	haut: [0, -1],
	bas: [0, 1],
	gauche: [-1, 0],
	droite: [1, 0],
};

function quadrillage(colonnes: number, lignes: number, papier: boolean): string {
	const { cote, marge } = GEOM_GRILLE;
	const x1 = marge + colonnes * cote;
	const y1 = marge + lignes * cote;
	const trait = { stroke: 'var(--control-line)', 'stroke-width': papier ? 1.5 : 1.25 };
	const out: string[] = [
		rect(marge, marge, colonnes * cote, lignes * cote, { fill: 'var(--paper)' }),
	];
	for (let c = 1; c < colonnes; c++)
		out.push(line(marge + c * cote, marge, marge + c * cote, y1, trait));
	for (let l = 1; l < lignes; l++)
		out.push(line(marge, marge + l * cote, x1, marge + l * cote, trait));
	out.push(
		rect(marge, marge, colonnes * cote, lignes * cote, {
			fill: 'none',
			stroke: 'var(--control-line)',
			'stroke-width': 2.5,
		}),
	);
	return out.join('');
}

function reperes(colonnes: number, lignes: number): string {
	const { cote, marge } = GEOM_GRILLE;
	const style = {
		fill: 'var(--ink)',
		'font-size': 15,
		'font-weight': 700,
		'text-anchor': 'middle',
		'aria-hidden': 'true',
	};
	const out: string[] = [];
	for (let c = 0; c < colonnes; c++)
		out.push(text(marge + c * cote + cote / 2, marge - 7, String.fromCharCode(65 + c), style));
	for (let l = 0; l < lignes; l++)
		out.push(text(marge / 2, marge + l * cote + cote / 2 + 5, String(l + 1), style));
	return `<g class="dpl-reperes">${out.join('')}</g>`;
}

function caseInterdite(c: CaseGrille): string {
	const { cote } = GEOM_GRILLE;
	const [x, y] = coin(c);
	const hachure = { stroke: 'var(--grey)', 'stroke-width': 1.25 };
	const out: string[] = [];
	for (let d = 8; d < 2 * cote; d += 8)
		out.push(
			line(
				x + Math.max(0, d - cote),
				y + Math.min(d, cote),
				x + Math.min(d, cote),
				y + Math.max(0, d - cote),
				hachure,
			),
		);
	const croix = { stroke: 'var(--grey)', 'stroke-width': 3, 'stroke-linecap': 'round' };
	const m = 7;
	out.push(line(x + m, y + m, x + cote - m, y + cote - m, croix));
	out.push(line(x + cote - m, y + m, x + m, y + cote - m, croix));
	return `<g class="dpl-interdite" data-case="${nom(c)}">${out.join('')}</g>`;
}

function caseDepart(c: CaseGrille): string {
	const [x, y] = coin(c);
	return rect(x + 3, y + 3, GEOM_GRILLE.cote - 6, GEOM_GRILLE.cote - 6, {
		class: 'dpl-case-depart',
		fill: 'none',
		stroke: 'var(--ink)',
		'stroke-width': 2,
		'stroke-dasharray': '4 3',
	});
}

function etoile(c: CaseGrille): string {
	const [cx, cy] = centre(c);
	const [x, y] = coin(c);
	const pts: Array<[number, number]> = [];
	for (let k = 0; k < 10; k++) {
		const rayon = k % 2 === 0 ? 13 : 5.5;
		const a = (Math.PI / 5) * k - Math.PI / 2;
		pts.push([r2(cx + rayon * Math.cos(a)), r2(cy + rayon * Math.sin(a))]);
	}
	return (
		`<g class="dpl-cible" data-case="${nom(c)}">` +
		rect(x + 2.5, y + 2.5, GEOM_GRILLE.cote - 5, GEOM_GRILLE.cote - 5, {
			fill: 'none',
			stroke: 'var(--ink)',
			'stroke-width': 3,
		}) +
		polygon(pts, {
			fill: 'var(--accent-soft)',
			stroke: 'var(--ink)',
			'stroke-width': 1.75,
			'stroke-linejoin': 'round',
		}) +
		'</g>'
	);
}

/** Robot vu de dessus : un corps à pointe nette, ≈ 70 % de la case, tourné selon son orientation. */
function robot(e: EtatRobot): string {
	const [cx, cy] = centre(e.case);
	const pts: Array<[number, number]> = [
		[cx, cy - 14],
		[cx + 12, cy + 2],
		[cx + 12, cy + 13],
		[cx - 12, cy + 13],
		[cx - 12, cy + 2],
	];
	return (
		`<g class="dpl-robot" data-orientation="${e.orientation}" data-case="${nom(e.case)}" ` +
		`transform="rotate(${ANGLE[e.orientation]} ${cx} ${cy})">` +
		polygon(pts, {
			fill: 'var(--accent)',
			stroke: 'var(--ink)',
			'stroke-width': 2,
			'stroke-linejoin': 'round',
		}) +
		circle(cx, cy + 5, 3, { fill: 'var(--paper)' }) +
		'</g>'
	);
}

const STYLE_TRACE: Readonly<Record<StyleTrace, Record<string, string | number>>> = {
	enfant: { stroke: 'var(--accent)', 'stroke-width': 4.5 },
	exemple: { stroke: 'var(--ok)', 'stroke-width': 3.5, 'stroke-dasharray': '8 6' },
	solution: { stroke: 'var(--ok)', 'stroke-width': 4.5 },
};

/** Sens du pas d'une case à sa voisine (pour une case interdite heurtée). */
function sensEntre(de: CaseGrille, vers: CaseGrille): Direction {
	if (vers.lig < de.lig) return 'haut';
	if (vers.lig > de.lig) return 'bas';
	return vers.col < de.col ? 'gauche' : 'droite';
}

function croix(cx: number, cy: number, demi: number, classe: string): string {
	const trait = { stroke: 'var(--ko)', 'stroke-width': 4, 'stroke-linecap': 'round' };
	return (
		`<g class="${classe}">` +
		line(cx - demi, cy - demi, cx + demi, cy + demi, trait) +
		line(cx + demi, cy - demi, cx - demi, cy + demi, trait) +
		'</g>'
	);
}

function trace(t: TraceGrille): string {
	const points: Array<[number, number]> = [];
	const numeros: { pos: [number, number]; n: number }[] = [];
	t.etats.forEach((e, k) => {
		const p = centre(e.case);
		const dernier = points[points.length - 1];
		if (!dernier || dernier[0] !== p[0] || dernier[1] !== p[1]) {
			points.push(p);
			if (k > 0) numeros.push({ pos: p, n: k });
		}
	});
	const out: string[] = [];
	const style = {
		fill: 'none',
		'stroke-linecap': 'round',
		'stroke-linejoin': 'round',
		...STYLE_TRACE[t.style],
	};
	if (points.length > 1) out.push(polyline(points, style));
	// Arrêt sur une sortie ou une case interdite : un bout de trait vers le pas tenté, et une croix.
	if (t.arret && t.arret.type !== 'fin') {
		const dernier = t.etats[t.etats.length - 1];
		const [cx, cy] = centre(dernier.case);
		const vers = t.arret.type === 'sortie' ? t.arret.vers : sensEntre(dernier.case, t.arret.case);
		const [dc, dl] = PAS[vers];
		const demi = GEOM_GRILLE.cote / 2;
		const fx = cx + dc * demi;
		const fy = cy + dl * demi;
		out.push(line(cx, cy, fx, fy, style));
		out.push(croix(fx, fy, 6, 'dpl-marque-faux'));
	}
	if (t.numeros)
		for (const { pos, n } of numeros) {
			const [x, y] = pos;
			out.push(
				`<g class="dpl-num">` +
					circle(x + 11, y - 11, 8, {
						fill: 'var(--paper)',
						stroke: 'var(--ink)',
						'stroke-width': 1.5,
					}) +
					text(x + 11, y - 7, String(n), {
						fill: 'var(--ink)',
						'font-size': 11,
						'font-weight': 700,
						'text-anchor': 'middle',
						'aria-hidden': 'true',
					}) +
					'</g>',
			);
		}
	const decalage = t.decale ? ` transform="translate(${-DECALAGE_TRACE} ${-DECALAGE_TRACE})"` : '';
	return `<g class="dpl-trace-${t.style}"${decalage}>${out.join('')}</g>`;
}

function marque(c: CaseGrille, type: 'juste' | 'faux'): string {
	const [cx, cy] = centre(c);
	if (type === 'faux') return croix(cx, cy, 9, 'dpl-marque-faux');
	return (
		`<g class="dpl-marque-juste">` +
		polyline(
			[
				[cx - 10, cy],
				[cx - 3, cy + 8],
				[cx + 11, cy - 9],
			],
			{
				fill: 'none',
				stroke: 'var(--ok)',
				'stroke-width': 4.5,
				'stroke-linecap': 'round',
				'stroke-linejoin': 'round',
			},
		) +
		'</g>'
	);
}

/** La grille complète, en SVG. */
export function renderGrilleDeplacement(spec: SpecGrilleDeplacement): string {
	const g = geometrieGrille(spec.colonnes, spec.lignes);
	const papier = !!spec.papier;
	const corps =
		quadrillage(spec.colonnes, spec.lignes, papier) +
		reperes(spec.colonnes, spec.lignes) +
		spec.interdites.map(caseInterdite).join('') +
		caseDepart(spec.depart) +
		(spec.cible ? etoile(spec.cible) : '') +
		(spec.traces ?? []).map(trace).join('') +
		robot(spec.robot ?? { case: spec.depart, orientation: spec.orientation }) +
		(spec.marques ?? []).map((m) => marque(m.case, m.type)).join('');
	return enveloppeSvg(
		{
			w: g.largeur,
			h: g.hauteur,
			classe: `dpl-svg${papier ? ' dpl-svg-papier' : ''}`,
			titre: spec.titre,
			desc: spec.description,
			ariaLabel: `${spec.titre}. ${spec.description}`,
			decoratif: spec.decorative,
		},
		corps,
	);
}

/** Petit pictogramme DÉCORATIF d'une instruction (bouton de palette, carte de la suite). */
export function pictoInstruction(i: Instruction): string {
	const fleche = (angle: number) =>
		`<g transform="rotate(${angle} 12 12)">` +
		polygon(
			[
				[12, 3],
				[20, 12],
				[15, 12],
				[15, 21],
				[9, 21],
				[9, 12],
				[4, 12],
			],
			{ fill: 'currentColor' },
		) +
		'</g>';
	const virage = (sens: 1 | -1) => {
		// Une tige, un quart de cercle, puis la pointe : sens 1 = vers la droite.
		const trait = {
			fill: 'none',
			stroke: 'currentColor',
			'stroke-width': 3,
			'stroke-linecap': 'round',
		};
		const cx = 12 + sens * 1;
		const x0 = cx - sens * 7;
		const tige = line(x0, 21, x0, 14, trait);
		const quart = sens === 1 ? arc(cx, 14, 7, 180, 270, trait) : arc(cx, 14, 7, 0, -90, trait);
		const pointe = polygon(
			[
				[cx, 2],
				[cx + sens * 7, 7],
				[cx, 12],
			],
			{ fill: 'currentColor' },
		);
		return tige + quart + pointe;
	};
	let corps: string;
	switch (i) {
		case 'tourneGauche':
			corps = virage(-1);
			break;
		case 'tourneDroite':
			corps = virage(1);
			break;
		case 'avance':
			corps = fleche(0);
			break;
		default:
			corps = fleche(ANGLE[i]);
	}
	return enveloppeSvg({ w: 24, h: 24, classe: 'dpl-picto', decoratif: true }, corps);
}
