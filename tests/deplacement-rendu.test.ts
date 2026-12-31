/* ============================================================
   Déplacement sur grille (#762) : gates du rendu, issus de la relecture designer du
   31/12/2026 (règle #585), écrits AVANT leur correctif.

   G1 (bloquant) — après validation, le robot est dessiné sur le DERNIER état du trajet
      montré (case et orientation), et la case de départ reste marquée en pointillé. Avant
      validation, il est au départ. Aucune animation (D8).
   G2 — la marque « juste » ne recoupe pas la pastille du numéro posée sur la même case :
      un cadre `--ok` et une petite coche dans le coin bas gauche ; le centre reste au robot.
   G4 — « avance » et « haut » n'ont pas le même pictogramme, sur la carte comme sur le
      bouton. Comparé sur la FORME (géométrie), pas sur la couleur ni sur un attribut.
   G6 — le chemin d'exemple n'utilise ni `--accent` (le trajet de l'enfant) ni `--ok` (le
      juste), ni dans la grille ni dans sa légende.
   G10 — jamais deux pastilles de numéro au même endroit, même quand le trajet repasse sur
      une case : au deuxième passage la pastille va en haut à gauche, puis plus bas.

   Les attendus viennent du tri du designer, jamais du code. La vue est montée pour de vrai
   (happy-dom) quand l'exigence dépend de ce qu'elle choisit de dessiner (G1, G4) ; le SVG
   pur suffit quand l'exigence est celle du dessin lui-même (G2, G6, G10).
   Positions lues dans les attributs du SVG (`translate` compris) : happy-dom ne calcule ni
   mise en page ni styles.
   ============================================================ */
import { beforeEach, describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { bindDeplacement, hoteDeplacementHTML } from '../src/ui/deplacement-vue';
import {
	GEOM_GRILLE,
	pictoInstruction,
	renderGrilleDeplacement,
	type TraceGrille,
} from '../src/core/figures/grille-deplacement';
import type { CaseGrille, EtatRobot, Instruction } from '../src/core/deplacement';
import type { ExerciceDeplacement } from '../src/core/exercise';
import { initProfiles, touchActiveProfile } from '../src/core/profiles';
import { setOnDataWrite } from '../src/core/storage';
import { declarations } from './aide-scss';

beforeEach(() => {
	localStorage.clear();
	setOnDataWrite(touchActiveProfile);
	initProfiles();
	document.body.innerHTML = '';
});

/* ---------- Outils : montage, géométrie lue dans le SVG ---------- */

function monter(ex: ExerciceDeplacement): {
	hote: HTMLElement;
	ctl: ReturnType<typeof bindDeplacement>;
} {
	const hote = document.createElement('div');
	hote.innerHTML = hoteDeplacementHTML(ex, 'rendu').balisage;
	document.body.append(hote);
	return { hote, ctl: bindDeplacement(hote, ex, { onState: () => {} }) };
}

function svgDe(balisage: string): Element {
	const t = document.createElement('template');
	t.innerHTML = balisage;
	const svg = t.content.querySelector('svg');
	if (!svg) throw new Error('aucun <svg> rendu');
	return svg;
}

/** Centre d'une case, d'après la géométrie publiée de la grille. */
const centreCase = (c: CaseGrille): [number, number] => [
	GEOM_GRILLE.marge + (c.col + 0.5) * GEOM_GRILLE.cote,
	GEOM_GRILLE.marge + (c.lig + 0.5) * GEOM_GRILLE.cote,
];

/** Somme des `translate` de l'élément et de ses ancêtres jusqu'au `<svg>`. */
function translation(el: Element): [number, number] {
	let dx = 0;
	let dy = 0;
	for (let n: Element | null = el; n && n.tagName.toLowerCase() !== 'svg'; n = n.parentElement) {
		const t = n.getAttribute('transform');
		if (!t || !t.trim()) continue;
		const m = /^\s*translate\(\s*(-?[\d.]+)(?:[\s,]+(-?[\d.]+))?\s*\)\s*$/.exec(t);
		if (!m) throw new Error(`transform non pris en charge par ce test : « ${t} »`);
		dx += Number(m[1]);
		dy += Number(m[2] ?? 0);
	}
	return [dx, dy];
}

interface Boite {
	x0: number;
	y0: number;
	x1: number;
	y1: number;
}

const num = (el: Element, a: string): number => Number(el.getAttribute(a) ?? 0);

/** Boîte englobante d'une forme simple, épaisseur du trait comprise. */
function boite(el: Element): Boite {
	const [dx, dy] = translation(el);
	const demi = num(el, 'stroke-width') / 2;
	const tag = el.tagName.toLowerCase();
	let xs: number[];
	let ys: number[];
	if (tag === 'rect') {
		xs = [num(el, 'x'), num(el, 'x') + num(el, 'width')];
		ys = [num(el, 'y'), num(el, 'y') + num(el, 'height')];
	} else if (tag === 'circle') {
		const r = num(el, 'r');
		xs = [num(el, 'cx') - r, num(el, 'cx') + r];
		ys = [num(el, 'cy') - r, num(el, 'cy') + r];
	} else if (tag === 'line') {
		xs = [num(el, 'x1'), num(el, 'x2')];
		ys = [num(el, 'y1'), num(el, 'y2')];
	} else if (tag === 'polyline' || tag === 'polygon') {
		const pts = (el.getAttribute('points') ?? '')
			.trim()
			.split(/\s+/)
			.map((p) => p.split(',').map(Number));
		xs = pts.map((p) => p[0]);
		ys = pts.map((p) => p[1]);
	} else throw new Error(`forme non prise en charge par ce test : <${tag}>`);
	return {
		x0: Math.min(...xs) - demi + dx,
		y0: Math.min(...ys) - demi + dy,
		x1: Math.max(...xs) + demi + dx,
		y1: Math.max(...ys) + demi + dy,
	};
}

const union = (bs: Boite[]): Boite => ({
	x0: Math.min(...bs.map((b) => b.x0)),
	y0: Math.min(...bs.map((b) => b.y0)),
	x1: Math.max(...bs.map((b) => b.x1)),
	y1: Math.max(...bs.map((b) => b.y1)),
});

const recoupe = (a: Boite, b: Boite): boolean =>
	a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1;

const FORMES = 'rect, circle, line, polyline, polygon, path, ellipse';

/** Pastilles de numéro d'un tracé : chaque nombre écrit, avec le cercle le plus proche. */
function pastilles(groupe: Element): { n: string; cx: number; cy: number }[] {
	const cercles = [...groupe.querySelectorAll('circle')].map((c) => {
		const [dx, dy] = translation(c);
		return { cx: num(c, 'cx') + dx, cy: num(c, 'cy') + dy };
	});
	return [...groupe.querySelectorAll('text')].map((t) => {
		const [dx, dy] = translation(t);
		const x = num(t, 'x') + dx;
		const y = num(t, 'y') + dy;
		const proche = [...cercles].sort(
			(a, b) => Math.hypot(a.cx - x, a.cy - y) - Math.hypot(b.cx - x, b.cy - y),
		)[0];
		return { n: (t.textContent ?? '').trim(), cx: proche?.cx ?? NaN, cy: proche?.cy ?? NaN };
	});
}

/* ---------- Grilles de travail (attendus calculés à la main) ---------- */

/* Relatif 5 × 5. Départ B5 tourné vers le haut, étoile en D4. Exemple : avance (B4),
   tourne à droite (il regarde à droite), avance (C4), avance (D4) → dernier état D4, droite. */
const PROGRAMMER: ExerciceDeplacement = {
	type: 'deplacement',
	famille: 'relative',
	colonnes: 5,
	lignes: 5,
	depart: { col: 1, lig: 4 },
	orientation: 'haut',
	interdites: [],
	tache: {
		nature: 'programmer',
		cible: { col: 3, lig: 3 },
		max: 6,
		exemple: ['avance', 'tourneDroite', 'avance', 'avance'],
	},
};
/* Trajet faux de l'enfant : avance (B4), tourne à droite, avance (C4) → C4, droite. */
const SUITE_FAUSSE: Instruction[] = ['avance', 'tourneDroite', 'avance'];

/* Relatif 5 × 5. Départ C1 tourné vers le bas : avance (C2), avance (C3), tourne à gauche
   (tourné vers le bas, sa gauche est la droite de la grille), avance → D3, droite. */
const SUIVRE: ExerciceDeplacement = {
	type: 'deplacement',
	famille: 'relative',
	colonnes: 5,
	lignes: 5,
	depart: { col: 2, lig: 0 },
	orientation: 'bas',
	interdites: [],
	tache: {
		nature: 'suivre',
		suite: ['avance', 'avance', 'tourneGauche', 'avance'],
		arrivee: { col: 3, lig: 2 },
	},
};

const robotDe = (hote: Element): { case: string | null; orientation: string | null } => {
	const r = hote.querySelector('svg .dpl-robot');
	return {
		case: r?.getAttribute('data-case') ?? null,
		orientation: r?.getAttribute('data-orientation') ?? null,
	};
};

/** Le départ reste marqué : un cadre en pointillé centré sur la case de départ. */
function departMarque(hote: Element, depart: CaseGrille): boolean {
	const [cx, cy] = centreCase(depart);
	return [...hote.querySelectorAll(`svg [stroke-dasharray]`)].some((el) => {
		if (el.closest('[class*="dpl-trace"]')) return false;
		const b = boite(el);
		return Math.abs((b.x0 + b.x1) / 2 - cx) < 1 && Math.abs((b.y0 + b.y1) / 2 - cy) < 1;
	});
}

const SMIL = 'animate, animateTransform, animateMotion, set';

/* ---------- G1 ---------- */

describe('G1 : après validation, le robot est sur le dernier état du trajet montré', () => {
	it('G1 : avant validation, le robot est au départ, dans son orientation', () => {
		const { hote } = monter(PROGRAMMER);
		expect(robotDe(hote)).toEqual({ case: 'B5', orientation: 'haut' });
		// Témoin du détecteur de pointillé utilisé après validation : B5 oui, A1 non.
		expect(departMarque(hote, PROGRAMMER.depart)).toBe(true);
		expect(departMarque(hote, { col: 0, lig: 0 })).toBe(false);
	});

	it('G1 : « programmer », trajet faux validé → robot en C4 tourné à droite, départ en pointillé, rien d’animé', () => {
		const { hote, ctl } = monter(PROGRAMMER);
		ctl.poser({ nature: 'programmer', suite: SUITE_FAUSSE });
		expect(ctl.verify().juste, 'précondition : la suite est fausse').toBe(false);
		expect(robotDe(hote)).toEqual({ case: 'C4', orientation: 'droite' });
		expect(departMarque(hote, PROGRAMMER.depart), 'départ B5 en pointillé').toBe(true);
		expect(hote.querySelectorAll(`svg ${SMIL}`).length, 'animation SVG').toBe(0);
	});

	it('G1 : « programmer », « Je ne sais pas » → robot au bout de l’exemple, en D4 tourné à droite', () => {
		const { hote, ctl } = monter(PROGRAMMER);
		ctl.reveler();
		expect(robotDe(hote)).toEqual({ case: 'D4', orientation: 'droite' });
		expect(departMarque(hote, PROGRAMMER.depart), 'départ B5 en pointillé').toBe(true);
	});

	it('G1 : « suivre », case fausse validée → robot en D3 tourné à droite', () => {
		const { hote, ctl } = monter(SUIVRE);
		ctl.poser({ nature: 'suivre', case: { col: 0, lig: 0 } });
		ctl.verify();
		expect(robotDe(hote)).toEqual({ case: 'D3', orientation: 'droite' });
		expect(departMarque(hote, SUIVRE.depart), 'départ C1 en pointillé').toBe(true);
	});

	it('G1 : « suivre », « Je ne sais pas » → robot en D3 tourné à droite', () => {
		const { hote, ctl } = monter(SUIVRE);
		ctl.reveler();
		expect(robotDe(hote)).toEqual({ case: 'D3', orientation: 'droite' });
	});
});

/* ---------- G2 ---------- */

describe('G2 : la marque « juste » laisse la pastille et le centre libres', () => {
	/* « Suivre » validé juste : l'arrivée D3 porte la marque « juste » ET la pastille du
	   numéro 4 (dernière instruction du trajet). */
	function arriveeCorrigee(): { marque: Element; pastille: Element } {
		const { hote, ctl } = monter(SUIVRE);
		ctl.poser({
			nature: 'suivre',
			case: SUIVRE.tache.nature === 'suivre' ? SUIVRE.tache.arrivee : null,
		});
		expect(ctl.verify().juste, 'précondition : réponse juste').toBe(true);
		const marque = hote.querySelector('svg .dpl-marque-juste');
		const [cx, cy] = centreCase({ col: 3, lig: 2 });
		const demi = GEOM_GRILLE.cote / 2;
		// Pastille de la case : le cercle de numéro dont le centre tombe dans D3.
		const pastille = [...hote.querySelectorAll('svg [class*="dpl-trace"] circle')].find((c) => {
			const [dx, dy] = translation(c);
			return Math.abs(num(c, 'cx') + dx - cx) < demi && Math.abs(num(c, 'cy') + dy - cy) < demi;
		});
		if (!marque || !pastille) throw new Error('précondition : marque « juste » et pastille en D3');
		return { marque, pastille };
	}

	it('G2 : un cadre `--ok` autour de la case d’arrivée', () => {
		const { marque } = arriveeCorrigee();
		const cadres = [...marque.querySelectorAll('rect')].filter(
			(r) =>
				(r.getAttribute('stroke') ?? '').includes('--ok') &&
				num(r, 'width') >= 0.75 * GEOM_GRILLE.cote &&
				num(r, 'height') >= 0.75 * GEOM_GRILLE.cote,
		);
		expect(cadres.length).toBe(1);
	});

	it('G2 : la coche ne recoupe pas la pastille, est dans le coin bas gauche et laisse le centre', () => {
		const { marque, pastille } = arriveeCorrigee();
		const [cx, cy] = centreCase({ col: 3, lig: 2 });
		const coche = [...marque.querySelectorAll(FORMES)].filter(
			(el) => !(el.tagName.toLowerCase() === 'rect' && num(el, 'width') >= 0.75 * GEOM_GRILLE.cote),
		);
		expect(coche.length, 'précondition : une coche dessinée').toBeGreaterThan(0);
		const b = union(coche.map(boite));
		expect(recoupe(b, boite(pastille)), 'coche sur la pastille du numéro').toBe(false);
		expect((b.x0 + b.x1) / 2 < cx && (b.y0 + b.y1) / 2 > cy, 'coche dans le coin bas gauche').toBe(
			true,
		);
		expect(b.x0 < cx && cx < b.x1 && b.y0 < cy && cy < b.y1, 'coche sur le centre de la case').toBe(
			false,
		);
	});
});

/* ---------- G4 ---------- */

/** La forme d'un pictogramme : ses éléments dessinés et leur géométrie, sans couleur,
    classe ni attribut de donnée. */
function forme(conteneur: Element | null): string {
	if (!conteneur) return '';
	const GEOMETRIE = [
		'points',
		'd',
		'x',
		'y',
		'width',
		'height',
		'x1',
		'y1',
		'x2',
		'y2',
		'cx',
		'cy',
		'r',
		'rx',
		'ry',
		'transform',
	];
	return [...conteneur.querySelectorAll(`${FORMES}, g[transform]`)]
		.map(
			(el) =>
				`${el.tagName.toLowerCase()}(${GEOMETRIE.map((a) => el.getAttribute(a) ?? '').join(';')})`,
		)
		.join(' ');
}

const SUIVRE_ABSOLU: ExerciceDeplacement = {
	...SUIVRE,
	famille: 'absolue',
	depart: { col: 1, lig: 4 },
	orientation: 'haut',
	tache: { nature: 'suivre', suite: ['haut', 'droite'], arrivee: { col: 2, lig: 3 } },
};
const PROGRAMMER_ABSOLU: ExerciceDeplacement = {
	...PROGRAMMER,
	famille: 'absolue',
	tache: {
		nature: 'programmer',
		cible: { col: 3, lig: 3 },
		max: 6,
		exemple: ['haut', 'droite', 'droite'],
	},
};

describe('G4 : « avance » ne se dessine pas comme « haut »', () => {
	it('G4 : pictoInstruction, formes distinctes', () => {
		const avance = forme(svgDe(pictoInstruction('avance')));
		expect(avance, 'précondition : un dessin').not.toBe('');
		expect(avance).not.toBe(forme(svgDe(pictoInstruction('haut'))));
	});

	it('G4 : sur la carte du trajet à suivre', () => {
		const carte = (ex: ExerciceDeplacement, i: Instruction): string =>
			forme(monter(ex).hote.querySelector(`li[data-instruction="${i}"] svg`));
		const avance = carte(SUIVRE, 'avance');
		expect(avance, 'précondition : une carte « avance » dessinée').not.toBe('');
		expect(avance).not.toBe(carte(SUIVRE_ABSOLU, 'haut'));
	});

	it('G4 : sur le bouton de la palette', () => {
		const bouton = (ex: ExerciceDeplacement, i: Instruction): string =>
			forme(monter(ex).hote.querySelector(`button[data-instruction="${i}"] svg`));
		const avance = bouton(PROGRAMMER, 'avance');
		expect(avance, 'précondition : un bouton « avance » dessiné').not.toBe('');
		expect(avance).not.toBe(bouton(PROGRAMMER_ABSOLU, 'haut'));
	});
});

/* ---------- G6 ---------- */

const etatsDe = (cases: [number, number][]): EtatRobot[] =>
	cases.map(([col, lig]) => ({ case: { col, lig }, orientation: 'haut' }));

function grilleAvec(traces: TraceGrille[]): Element {
	return svgDe(
		renderGrilleDeplacement({
			colonnes: 5,
			lignes: 5,
			depart: { col: 1, lig: 2 },
			orientation: 'haut',
			interdites: [],
			traces,
			titre: 'Grille',
			description: 'Grille de test',
		}),
	);
}

/** Couleurs posées dans un groupe : attributs `stroke`, `fill`, `color`, `style`. */
const couleurs = (groupe: Element): string[] =>
	[groupe, ...groupe.querySelectorAll('*')].flatMap((el) =>
		['stroke', 'fill', 'color', 'style'].flatMap((a) => {
			const v = el.getAttribute(a);
			return v ? [v] : [];
		}),
	);

/** Couleur de l'échantillon de trait d'une légende, après la cascade de `deplacement.scss`
    (règles hors `@media`, dans l'ordre de la feuille : même spécificité). */
function couleurLegende(style: 'enfant' | 'exemple'): string | null {
	const fichier = 'src/styles/deplacement.scss';
	const selecteurs = ['.dpl-legende-item::before', `.dpl-legende-item--${style}::before`];
	let couleur: string | null = null;
	for (const d of declarations(fichier, readFileSync(fichier, 'utf8'))) {
		if (d.conditions.length > 0 || !d.selecteurs.some((s) => selecteurs.includes(s.trim())))
			continue;
		if (/^(border(-top)?|background)$/.test(d.propriete))
			couleur = /var\(--[\w-]+\)/.exec(d.valeur)?.[0] ?? 'currentColor';
		else if (/^(border(-top)?-color|background-color)$/.test(d.propriete)) couleur = d.valeur;
	}
	return couleur;
}

describe('G6 : le chemin d’exemple n’a ni la couleur de l’enfant ni celle du juste', () => {
	it('G6 : dans la grille, aucun `--accent` ni `--ok` sur le tracé « exemple »', () => {
		const svg = grilleAvec([
			{
				etats: etatsDe([
					[1, 2],
					[1, 1],
					[2, 1],
				]),
				style: 'exemple',
				numeros: true,
			},
		]);
		const groupe = svg.querySelector('.dpl-trace-exemple');
		expect(
			groupe?.querySelector('polyline')?.getAttribute('stroke'),
			'précondition : un trait coloré',
		).toBeTruthy();
		if (!groupe) return;
		expect(couleurs(groupe).filter((c) => /--(accent|ok)\b/.test(c))).toEqual([]);
	});

	it('G6 : témoin, la cascade de la légende se lit (trajet de l’enfant en `--accent`)', () => {
		expect(couleurLegende('enfant')).toBe('var(--accent)');
	});

	it('G6 : dans la légende, l’échantillon « Un chemin possible » n’est ni `--accent` ni `--ok`', () => {
		const c = couleurLegende('exemple');
		expect(c, 'précondition : une couleur résolue').not.toBeNull();
		expect(c).not.toMatch(/--(accent|ok)\b/);
	});
});

/* ---------- G10 ---------- */

describe('G10 : jamais deux pastilles au même endroit quand le trajet repasse sur une case', () => {
	/* Flèches, départ B3 : haut (B2), bas (B3), haut (B2), bas (B3), haut (B2).
	   B2 reçoit les numéros 1, 3 et 5 ; B3 (le départ) les numéros 2 et 4. */
	const SUITE: Instruction[] = ['haut', 'bas', 'haut', 'bas', 'haut'];
	const ETATS = etatsDe([
		[1, 2],
		[1, 1],
		[1, 2],
		[1, 1],
		[1, 2],
		[1, 1],
	]);
	const B2 = centreCase({ col: 1, lig: 1 });

	function lire(): { n: string; cx: number; cy: number }[] {
		const svg = grilleAvec([{ etats: ETATS, style: 'enfant', numeros: true, suite: SUITE }]);
		const groupe = svg.querySelector('.dpl-trace-enfant');
		if (!groupe) throw new Error('précondition : le tracé est dessiné');
		return pastilles(groupe);
	}

	it('G10 : témoin, le trajet repasse vraiment sur B2 et chaque instruction a sa pastille', () => {
		const passages = ETATS.slice(1).filter((e) => e.case.col === 1 && e.case.lig === 1);
		expect(passages.length).toBe(3);
		expect(
			lire()
				.map((p) => p.n)
				.sort(),
		).toEqual(['1', '2', '3', '4', '5']);
	});

	it('G10 : cinq pastilles, cinq positions', () => {
		const positions = lire().map((p) => `${p.cx},${p.cy}`);
		expect(new Set(positions).size, positions.join(' | ')).toBe(5);
	});

	it('G10 : sur B2, 1er passage en haut à droite, 2e en haut à gauche, 3e plus bas que le 2e', () => {
		const sur = new Map(lire().map((p) => [p.n, p]));
		const [p1, p3, p5] = ['1', '3', '5'].map((n) => sur.get(n));
		if (!p1 || !p3 || !p5) throw new Error('précondition : pastilles 1, 3 et 5');
		const [cx, cy] = B2;
		expect(p1.cx > cx && p1.cy < cy, 'pastille 1 en haut à droite').toBe(true);
		expect(p3.cx < cx && p3.cy < cy, 'pastille 3 en haut à gauche').toBe(true);
		expect(p5.cy > p3.cy, 'pastille 5 plus bas que la 3').toBe(true);
	});
});

/* ---------- G12 (seconde lecture du designer) ---------- */

describe('G12 : les pastilles de l’enfant passent au-dessus du pointillé de l’exemple', () => {
	/* En SVG, ce qui vient plus tard dans le document est peint par-dessus. Exigence : chaque
	   pastille du trajet de l'enfant suit, dans le document, tout le tracé de l'exemple. Vrai
	   si le groupe de l'exemple précède celui de l'enfant, ou si les pastilles passent sur un
	   calque final : le test ne choisit pas. Exemple seul : rien à vérifier sur l'ordre. */
	it('G12 : trajet faux validé → pastilles de l’enfant après le tracé de l’exemple', () => {
		const { hote, ctl } = monter(PROGRAMMER);
		ctl.poser({ nature: 'programmer', suite: SUITE_FAUSSE });
		expect(ctl.verify().juste, 'précondition : la suite est fausse').toBe(false);
		const enfant = hote.querySelector('svg .dpl-trace-enfant');
		const exemple = hote.querySelector('svg .dpl-trace-exemple');
		if (!enfant || !exemple) throw new Error('précondition : les deux tracés sont dessinés');
		const pastillesEnfant = [...enfant.querySelectorAll('circle')];
		const traitsExemple = [...exemple.querySelectorAll(FORMES)];
		// Le nombre exact de pastilles (virage sur place compris ou non) n'est pas l'objet de G12.
		expect(pastillesEnfant.length, 'précondition : pastilles de l’enfant').toBeGreaterThan(0);
		expect(traitsExemple.length, 'précondition : tracé de l’exemple').toBeGreaterThan(0);
		const dessous = pastillesEnfant.filter((p) =>
			traitsExemple.some(
				(t) => (p.compareDocumentPosition(t) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0,
			),
		);
		expect(dessous.length, 'pastilles de l’enfant peintes sous le pointillé').toBe(0);
	});
});

/* ---------- G13 (troisième lecture du designer) ---------- */

/** Le chemin d'exemple est-il dessiné entier, sans rognage ? Aucun `clip-path` ni `mask`
    sur le groupe, ses traits ou ses ancêtres, et ses sommets, décalage constant retiré,
    sont exactement les centres des cases du chemin, du départ à l'étoile. Rend la liste
    des défauts (vide si entier). */
function rognages(groupe: Element, chemin: CaseGrille[]): string[] {
	const defauts: string[] = [];
	const portes = [
		...groupe.querySelectorAll('*'),
		...(function* ancetres() {
			for (
				let n: Element | null = groupe;
				n && n.tagName.toLowerCase() !== 'svg';
				n = n.parentElement
			)
				yield n;
		})(),
	];
	for (const el of portes)
		for (const a of ['clip-path', 'mask', 'style'])
			if (a === 'style' ? /clip-path|mask/.test(el.getAttribute(a) ?? '') : el.hasAttribute(a))
				defauts.push(`<${el.tagName.toLowerCase()}> porte ${a}`);
	const sommets = [...groupe.querySelectorAll('polyline, line')].flatMap((el) => {
		const [dx, dy] = translation(el);
		const pts =
			el.tagName.toLowerCase() === 'line'
				? [
						[num(el, 'x1'), num(el, 'y1')],
						[num(el, 'x2'), num(el, 'y2')],
					]
				: (el.getAttribute('points') ?? '')
						.trim()
						.split(/\s+/)
						.map((p) => p.split(',').map(Number));
		return pts.map(([x, y]) => [x + dx, y + dy]);
	});
	const attendus = chemin.map(centreCase);
	if (sommets.length === 0) return [...defauts, 'aucun trait'];
	const [ox, oy] = [sommets[0][0] - attendus[0][0], sommets[0][1] - attendus[0][1]];
	const lus = sommets.map(([x, y]) => `${Math.round(x - ox)},${Math.round(y - oy)}`);
	const voulus = attendus.map(([x, y]) => `${Math.round(x)},${Math.round(y)}`);
	if (lus.join(' ') !== voulus.join(' '))
		defauts.push(`sommets ${lus.join(' ')} au lieu de ${voulus.join(' ')}`);
	return defauts;
}

describe('G13 : robot, puis chemin d’exemple entier, puis trajet de l’enfant', () => {
	/* Exemple de PROGRAMMER : B5, B4, C4, D4. L'enfant s'arrête en C4, où est donc le robot :
	   le dernier pas de l'exemple (C4 → D4) part de sous lui. */
	const CHEMIN_EXEMPLE: CaseGrille[] = [
		{ col: 1, lig: 4 },
		{ col: 1, lig: 3 },
		{ col: 2, lig: 3 },
		{ col: 3, lig: 3 },
	];

	function apresErreur(): Element {
		const { hote, ctl } = monter(PROGRAMMER);
		ctl.poser({ nature: 'programmer', suite: SUITE_FAUSSE });
		expect(ctl.verify().juste, 'précondition : la suite est fausse').toBe(false);
		expect(robotDe(hote).case, 'précondition : robot au bout du trajet de l’enfant').toBe('C4');
		return hote;
	}

	it('G13 : ordre des groupes dans le document : robot, exemple, enfant', () => {
		const hote = apresErreur();
		const ordre = [
			...hote.querySelectorAll('svg .dpl-robot, svg .dpl-trace-exemple, svg .dpl-trace-enfant'),
		].map((g) =>
			g.classList.contains('dpl-robot')
				? 'robot'
				: g.classList.contains('dpl-trace-exemple')
					? 'exemple'
					: 'enfant',
		);
		expect(ordre).toEqual(['robot', 'exemple', 'enfant']);
	});

	it('G13 : témoin, le détecteur de rognage voit un clip, un trait arrêté avant l’étoile', () => {
		const groupe = (contenu: string, attrs = ''): Element => {
			const g = svgDe(
				`<svg xmlns="http://www.w3.org/2000/svg"><g class="t"${attrs}>${contenu}</g></svg>`,
			).querySelector('.t');
			if (!g) throw new Error('témoin mal formé');
			return g;
		};
		const pts = (cases: CaseGrille[]) =>
			cases
				.map(centreCase)
				.map(([x, y]) => `${x},${y}`)
				.join(' ');
		expect(
			rognages(groupe(`<polyline points="${pts(CHEMIN_EXEMPLE)}" />`), CHEMIN_EXEMPLE),
		).toEqual([]);
		expect(
			rognages(
				groupe(`<polyline points="${pts(CHEMIN_EXEMPLE)}" />`, ' clip-path="url(#c)"'),
				CHEMIN_EXEMPLE,
			),
		).toHaveLength(1);
		expect(
			rognages(groupe(`<polyline points="${pts(CHEMIN_EXEMPLE.slice(0, 3))}" />`), CHEMIN_EXEMPLE),
		).toHaveLength(1);
	});

	it('G13 : le chemin d’exemple est dessiné entier, sans rognage au bord du robot', () => {
		const exemple = apresErreur().querySelector('svg .dpl-trace-exemple');
		if (!exemple) throw new Error('précondition : chemin d’exemple dessiné');
		expect(rognages(exemple, CHEMIN_EXEMPLE)).toEqual([]);
	});
});
