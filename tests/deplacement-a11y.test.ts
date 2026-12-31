/* ============================================================
   Déplacement sur grille (#762) : deux exigences de la relecture accessibilité, écrites
   AVANT leur correctif (règle #585, gates « A3 » et « A10 » du tri du 31/12/2026).

   A3 (SC 1.4.1 / 1.4.11) — après une erreur en « programmer », la grille montre le trajet
   de l'enfant ET un chemin d'exemple. Les deux passent par les mêmes cases : superposés,
   ils ne se distinguent plus que par la couleur et le pointillé, et les numéros des deux
   trajets se recouvrent. Exigence : l'exemple est décalé du trajet de l'enfant (aucun
   sommet commun) et ne porte pas de numéros. Seul (« Je ne sais pas »), il les garde.
   Testé sur la VUE (`bindDeplacement`), pas sur `renderGrilleDeplacement` : c'est la vue
   qui choisit aujourd'hui les options des tracés (`numeros: true` pour tous), et le
   correctif peut vivre dans l'une ou l'autre couche. Le SVG produit après correction est
   ce que l'enfant voit, quel que soit l'endroit du correctif.
   Hypothèse assumée : le décalage est porté par le SVG (points ou `transform="translate"`),
   pas par une feuille de style, que happy-dom ne calcule pas.

   A10 (SC 2.4.6) — dans le bilan partagé, chaque question a une case « Je ne sais pas ».
   Pour une grille, son nom accessible était l'énoncé du journal, une longue phrase écrite
   pour l'encadrant. Exigence : un nom court, « Je ne sais pas » suivi du numéro de la
   question. L'écran est monté pour de vrai (`afficherEnvoi`, puis « Commencer »), et le nom
   est lu comme le calcule un lecteur d'écran, quel que soit le mécanisme.
   ============================================================ */
import { beforeEach, describe, expect, it } from 'vitest';
import { bindDeplacement, hoteDeplacementHTML } from '../src/ui/deplacement-vue';
import { afficherEnvoi, partageCleanup } from '../src/ui/partage-seance';
import { encoder } from '../src/core/partage/codec';
import type { ExerciceDeplacement } from '../src/core/exercise';
import { initProfiles, touchActiveProfile } from '../src/core/profiles';
import { setOnDataWrite } from '../src/core/storage';

beforeEach(() => {
	localStorage.clear();
	setOnDataWrite(touchActiveProfile);
	initProfiles();
	partageCleanup();
	document.body.innerHTML =
		'<button id="btnVerify"></button><button id="btnHome"></button><span id="chrono"></span><div id="sheets"></div>';
});

/* ---------- A3 : le chemin d'exemple ne se superpose pas au trajet de l'enfant ---------- */

/* 5 × 5, relatif. Départ B5 tourné vers le haut, étoile en B2 : le plus court chemin est
   « avance » × 3 (B4, B3, B2). L'enfant s'arrête en B3 après deux « avance » : faux, et
   ses trois cases (B5, B4, B3) sont aussi celles de l'exemple. */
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
		cible: { col: 1, lig: 1 },
		max: 5,
		exemple: ['avance', 'avance', 'avance'],
	},
};

function monter(ex: ExerciceDeplacement): {
	hote: HTMLElement;
	ctl: ReturnType<typeof bindDeplacement>;
} {
	const hote = document.createElement('div');
	hote.innerHTML = hoteDeplacementHTML(ex, 'a3').balisage;
	document.body.append(hote);
	const ctl = bindDeplacement(hote, ex, { onState: () => {} });
	return { hote, ctl };
}

/** Somme des `translate` posés sur l'élément et ses ancêtres jusqu'au `<svg>`. Toute autre
    transformation fait échouer le test en le disant : il faudrait l'apprendre ici. */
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

/** Sommets du tracé, à leur place réelle dans la grille (translations comprises). */
function sommets(groupe: Element): string[] {
	return [...groupe.querySelectorAll('polyline')].flatMap((p) => {
		const [dx, dy] = translation(p);
		return (p.getAttribute('points') ?? '')
			.trim()
			.split(/\s+/)
			.map((xy) => {
				const [x, y] = xy.split(',').map(Number);
				return `${Math.round((x + dx) * 100) / 100},${Math.round((y + dy) * 100) / 100}`;
			});
	});
}

const textes = (groupe: Element): string[] =>
	[...groupe.querySelectorAll('text')].map((t) => (t.textContent ?? '').trim());

/** Trajet faux (deux « avance »), puis « Valider » : les deux tracés de la correction. */
function apresErreur(): { enfant: Element; exemple: Element } {
	const { hote, ctl } = monter(PROGRAMMER);
	ctl.poser({ nature: 'programmer', suite: ['avance', 'avance'] });
	expect(ctl.verify().juste, 'précondition : la suite est fausse').toBe(false);
	const enfant = hote.querySelector('svg .dpl-trace-enfant');
	const exemple = hote.querySelector('svg .dpl-trace-exemple');
	if (!enfant || !exemple) throw new Error('précondition : les deux tracés sont dessinés');
	return { enfant, exemple };
}

describe('A3 (SC 1.4.1) : le chemin d’exemple ne se confond pas avec le trajet de l’enfant', () => {
	it('A3 : trajet faux puis « Valider » → l’exemple est décalé du trajet de l’enfant', () => {
		const { enfant, exemple } = apresErreur();
		const sommetsEnfant = sommets(enfant);
		expect(sommetsEnfant.length, 'précondition : trois cases parcourues').toBe(3);
		expect(
			sommets(exemple).filter((p) => sommetsEnfant.includes(p)),
			'sommets de l’exemple posés exactement sur ceux du trajet de l’enfant',
		).toEqual([]);
	});

	it('A3 : trajet faux puis « Valider » → l’exemple ne porte pas de numéros', () => {
		const { enfant, exemple } = apresErreur();
		expect(textes(enfant).length, 'précondition : le trajet de l’enfant est numéroté').toBe(2);
		expect(textes(exemple), 'numéros portés par l’exemple').toEqual([]);
	});

	it('A3 : exemple seul (« Je ne sais pas ») → il garde ses numéros, un par instruction', () => {
		const { hote, ctl } = monter(PROGRAMMER);
		ctl.reveler();
		expect(hote.querySelector('svg .dpl-trace-enfant'), 'aucun trajet de l’enfant').toBeNull();
		const exemple = hote.querySelector('svg .dpl-trace-exemple');
		expect(exemple, 'précondition : le chemin d’exemple est tracé').not.toBeNull();
		if (!exemple) return;
		expect(textes(exemple).sort()).toEqual(['1', '2', '3']);
	});
});

/* ---------- A10 : nom court de « Je ne sais pas » sur une grille du bilan partagé ---------- */

/* Bilan express à deux grilles « suivre » (même contenu que la référence de lien
   `dpl-bilan-s1` de `partage-references.test.ts`) : flèches, puis avancer et tourner. */
const ENVOI_BILAN = {
	id: 'dpl-a11y-s10',
	libelle: 'Bilan des déplacements',
	nature: 'bilan',
	variante: 'express',
	niveau: 'cm1',
	blocs: [
		{
			lecon: 'geo-cm1-deplacer-fleches',
			exercices: [
				{
					type: 'deplacement',
					famille: 'absolue',
					colonnes: 5,
					lignes: 5,
					depart: { col: 1, lig: 4 },
					orientation: 'haut',
					interdites: [],
					tache: {
						nature: 'suivre',
						suite: ['haut', 'haut', 'droite', 'droite'],
						arrivee: { col: 3, lig: 2 },
					},
				},
			],
		},
		{
			lecon: 'geo-cm1-avancer-tourner',
			exercices: [
				{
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
				},
			],
		},
	],
};

/** Nom accessible d'une case à cocher : `aria-labelledby`, sinon `aria-label`, sinon le
    texte du `<label>` qui l'enveloppe. */
function nomCase(input: HTMLInputElement): string {
	const ids = input.getAttribute('aria-labelledby');
	if (ids)
		return ids
			.split(/\s+/)
			.map((id) => document.getElementById(id)?.textContent ?? '')
			.join(' ');
	const label = input.getAttribute('aria-label');
	if (label !== null) return label;
	return input.closest('label')?.textContent ?? '';
}

describe('A10 (SC 2.4.6) : « Je ne sais pas » d’une grille du bilan partagé a un nom court', () => {
	it('A10 : chaque case se nomme « Je ne sais pas » + « question N », sans l’énoncé', async () => {
		const ecran = document.getElementById('sheets');
		if (!ecran) throw new Error('précondition : conteneur #sheets');
		await afficherEnvoi(await encoder('envoi', ENVOI_BILAN), ecran);
		const commencer = ecran.querySelector<HTMLButtonElement>('#partageCommencer');
		expect(commencer, 'précondition : l’accueil du bilan s’affiche').not.toBeNull();
		commencer?.click();
		const questions = [...ecran.querySelectorAll('.partage-item')];
		expect(questions.length, 'précondition : deux questions').toBe(2);
		expect(
			questions.map((q) => q.querySelector('.dpl-widget') !== null),
			'précondition : la vraie grille dans chaque question',
		).toEqual([true, true]);
		const noms = questions.map((q) => {
			const c = q.querySelector<HTMLInputElement>('input[type="checkbox"]');
			return c ? nomCase(c) : '';
		});
		// Le libellé visible « Je ne sais pas » reste dans le nom (SC 2.5.3) ; ce qui reste
		// une fois retiré, ponctuation comprise, c'est le numéro de la question, rien d'autre.
		for (const nom of noms) expect(nom).toMatch(/je ne sais pas/i);
		expect(
			noms.map((nom) =>
				nom
					.replace(/je ne sais pas/i, '')
					.replace(/[\s:,.;()–-]+/g, ' ')
					.trim()
					.toLowerCase(),
			),
		).toEqual(['question 1', 'question 2']);
	});
});
