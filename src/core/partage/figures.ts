/* ============================================================
   Séance partagée (#734) — schéma de chaque FIGURE dans un lien.

   Une figure ne voyage jamais en SVG : elle voyage en `FigureSpec`, et c'est
   l'application qui la redessine à l'arrivée. Les paramètres sont des nombres
   FINIS et BORNÉS (critère 40) — bornés, parce qu'un quadrillage de 10⁷ colonnes
   est un nombre fini qui gèlerait quand même l'onglet de l'enfant. Les bornes sont
   larges devant le contenu réel (le gate d'aller-retour du catalogue le vérifie) :
   elles arrêtent l'absurde, pas une évolution raisonnable d'une leçon.

   Même gate que les exercices : la table est typée sur `FigureSpec['kind']`.
   ============================================================ */
import type { FigureSpec } from '../figures';
import type { AngleSpec, Cellule, DroiteGraduation, DroiteRepere, QuadFig } from '../figures';
import {
	booleen,
	entier,
	facultatif,
	liste,
	nombre,
	objet,
	parmi,
	refuser,
	tuple,
	union,
	type Schema,
} from './schema';
import { texteFigure } from './textes';

export type SchemasFigure = {
	[K in FigureSpec['kind']]: Schema<Extract<FigureSpec, { kind: K }>>;
};

type Spec<K extends FigureSpec['kind']> = Extract<FigureSpec, { kind: K }>;

/* ---------- Pièces communes ---------- */

const coord = nombre(-1000, 1000);
const point = tuple<[number, number]>(coord, coord);
const libelleFigure = texteFigure(40);
const descFigure = texteFigure(300);
const rotation = nombre(-720, 720);

const fraction = (max = 100) => tuple<[number, number]>(entier(0, max), entier(1, max));

/** Une valeur de droite graduée est en unité INTERNE (centièmes entiers pour les
 *  décimaux) : elle peut être grande, d'où une borne large. */
const valeurDroite = nombre(-1e12, 1e12);

const quadFig = objet<QuadFig>(
	{
		cols: entier(1, 30),
		rows: entier(1, 30),
		cells: liste(tuple<[number, number]>(entier(0, 29), entier(0, 29)), { max: 900 }),
	},
	cellulesDansLaGrille,
);

const modeQuadrillage = facultatif(parmi('perimetre', 'aire'));

const angleSpec = objet<AngleSpec>({
	opening: nombre(0, 360),
	bisector: rotation,
	ray: facultatif(nombre(1, 500)),
});

const formePlane = parmi(
	'carre',
	'rectangle',
	'triangle',
	'triangleRectangle',
	'triangleEquilateral',
	'triangleIsocele',
	'triangleQuelconque',
	'losange',
	'cercle',
	'parallelogramme',
	'quadrilatereQuelconque',
);

const formeSym = parmi(
	'carre',
	'rectangle',
	'triangleIso',
	'losange',
	'papillon',
	'coeur',
	'lettreA',
	'lettreH',
	'lettreT',
	'triangleScalene',
	'fanion',
	'lettreF',
	'lettreL',
);
const motifSym = parmi('drapeau', 'botte', 'lettreF', 'poisson', 'chaussure');

/* Suite de motifs (#826) : une boîte de 3 à 6 cases de côté (5 dans la leçon), des cases
   entières, au plus une boîte pleine par dessin. Aucun texte : les libellés se recalculent. */
const formeMotif = parmi('carre', 'rond', 'triangle');
const boiteMotif = entier(3, 6);
const dessinMotif = liste(tuple<Cellule>(entier(0, 5), entier(0, 5)), { min: 1, max: 36 });
const axeHV = parmi('v', 'h');

/* ---------- La table ---------- */

export const SCHEMAS_FIGURE: SchemasFigure = {
	horloge: objet<Spec<'horloge'>>({
		kind: parmi('horloge'),
		heures: entier(0, 23),
		minutes: entier(0, 59),
		minutesMarquees: facultatif(booleen),
	}),
	polygoneCote: objet<Spec<'polygoneCote'>>({
		kind: parmi('polygoneCote'),
		points: liste(point, { min: 3, max: 12 }),
		labels: liste(libelleFigure, { max: 12 }),
		enrichi: facultatif(booleen),
		marques: facultatif(liste(entier(0, 3), { max: 12 })),
		anglesDroits: facultatif(liste(entier(0, 11), { max: 12 })),
		desc: facultatif(descFigure),
		libelle: facultatif(descFigure),
	}),
	quadrillage: objet<Spec<'quadrillage'>>(
		{
			kind: parmi('quadrillage'),
			cols: entier(1, 30),
			rows: entier(1, 30),
			cells: liste(tuple<[number, number]>(entier(0, 29), entier(0, 29)), { max: 900 }),
			mode: modeQuadrillage,
		},
		cellulesDansLaGrille,
	),
	quadrillagePaire: objet<Spec<'quadrillagePaire'>>({
		kind: parmi('quadrillagePaire'),
		a: quadFig,
		b: quadFig,
		mode: modeQuadrillage,
		labels: facultatif(tuple<[string, string]>(libelleFigure, libelleFigure)),
	}),
	figurePlane: objet<Spec<'figurePlane'>>({
		kind: parmi('figurePlane'),
		shape: formePlane,
		rotation: facultatif(rotation),
		codage: facultatif(booleen),
		parallelisme: facultatif(booleen),
	}),
	sceneFigures: objet<Spec<'sceneFigures'>>({
		kind: parmi('sceneFigures'),
		cells: liste(objet({ shape: formePlane, rotation: facultatif(rotation) }), { min: 1, max: 12 }),
	}),
	cercle: objet<Spec<'cercle'>>({
		kind: parmi('cercle'),
		segment: facultatif(parmi('rayon', 'diametre')),
		label: facultatif(libelleFigure),
		centre: facultatif(texteFigure(3)),
	}),
	solide: objet<Spec<'solide'>>({
		kind: parmi('solide'),
		solid: parmi('cube', 'pave', 'cylindre', 'cone', 'pyramide', 'boule', 'prisme'),
		orient: facultatif(objet({ mirror: facultatif(booleen), lean: facultatif(parmi(0, 1, 2)) })),
	}),
	groupes: objet<Spec<'groupes'>>({
		kind: parmi('groupes'),
		paniers: entier(1, 20),
		total: entier(0, 200),
	}),
	fractionBarre: objet<Spec<'fractionBarre'>>({
		kind: parmi('fractionBarre'),
		num: entier(0, 100),
		den: entier(1, 100),
	}),
	fractionBande: objet<Spec<'fractionBande'>>({
		kind: parmi('fractionBande'),
		num: entier(0, 100),
		den: entier(1, 100),
	}),
	fractionDemiDroite: objet<Spec<'fractionDemiDroite'>>({
		kind: parmi('fractionDemiDroite'),
		num: entier(0, 100),
		den: entier(1, 100),
		unites: entier(1, 10),
	}),
	fractionPaire: objet<Spec<'fractionPaire'>>({
		kind: parmi('fractionPaire'),
		haut: fraction(),
		bas: fraction(),
	}),
	fractionSomme: objet<Spec<'fractionSomme'>>({
		kind: parmi('fractionSomme'),
		a: fraction(),
		b: fraction(),
	}),
	fractionSuperieure: objet<Spec<'fractionSuperieure'>>({
		kind: parmi('fractionSuperieure'),
		num: entier(0, 100),
		den: entier(1, 100),
	}),
	fractionCollection: objet<Spec<'fractionCollection'>>({
		kind: parmi('fractionCollection'),
		num: entier(0, 100),
		den: entier(1, 100),
		parGroupe: entier(1, 20),
	}),
	grilleCentiemes: objet<Spec<'grilleCentiemes'>>({
		kind: parmi('grilleCentiemes'),
		parts: entier(0, 100),
	}),
	droiteGraduee: objet<Spec<'droiteGraduee'>>(
		{
			kind: parmi('droiteGraduee'),
			min: valeurDroite,
			max: valeurDroite,
			pas: nombre(1e-6, 1e12),
			bornes: liste(objet<DroiteGraduation>({ valeur: valeurDroite, label: libelleFigure }), {
				max: 60,
			}),
			reperes: facultatif(
				liste(
					objet<DroiteRepere>({
						valeur: valeurDroite,
						etat: facultatif(parmi('neutre', 'correct', 'faux')),
					}),
					{ max: 10 },
				),
			),
			desc: facultatif(descFigure),
		},
		axeRaisonnable,
	),
	symJuger: objet<Spec<'symJuger'>>({
		kind: parmi('symJuger'),
		shape: formeSym,
		axis: facultatif(parmi('v', 'h', 'd1', 'd2')),
	}),
	symMiroir: objet<Spec<'symMiroir'>>({
		kind: parmi('symMiroir'),
		motif: motifSym,
		axis: axeHV,
	}),
	symImage: objet<Spec<'symImage'>>({
		kind: parmi('symImage'),
		motif: motifSym,
		axis: axeHV,
		t: parmi('reflet', 'glisse', 'tourne'),
	}),
	symAxes: objet<Spec<'symAxes'>>({
		kind: parmi('symAxes'),
		forme: parmi(
			'carre',
			'rectangle',
			'losange',
			'triangleEquilateral',
			'triangleIsocele',
			'trapezeIsocele',
			'cerfVolant',
			'parallelogramme',
			'triangleQuelconque',
			'triangleRectangle',
		),
		rotation,
		trait: facultatif(
			parmi('diag02', 'diag13', 'milieux02', 'milieux13', 'sommet0', 'sommet1', 'sommet2'),
		),
	}),
	angle: objet<Spec<'angle'>>({
		kind: parmi('angle'),
		opening: nombre(0, 360),
		bisector: rotation,
	}),
	anglePair: objet<Spec<'anglePair'>>({
		kind: parmi('anglePair'),
		a: angleSpec,
		b: angleSpec,
		labels: facultatif(tuple<[string, string]>(libelleFigure, libelleFigure)),
	}),
	angleNomme: objet<Spec<'angleNomme'>>({
		kind: parmi('angleNomme'),
		spec: angleSpec,
		points: tuple<[string, string, string]>(texteFigure(3), texteFigure(3), texteFigure(3)),
	}),
	diagrammeBarres: objet<Spec<'diagrammeBarres'>>(
		{
			kind: parmi('diagrammeBarres'),
			titre: libelleFigure,
			barres: liste(objet({ label: libelleFigure, valeur: nombre(0, 1e6) }), { min: 1, max: 12 }),
			pas: nombre(1e-3, 1e6),
			max: nombre(0, 1e6),
			desc: facultatif(descFigure),
		},
		(s, chemin) => {
			if (s.max / s.pas > 100) refuser(chemin, 'trop de graduations');
		},
	),
	tableauDonnees: objet<Spec<'tableauDonnees'>>(
		{
			kind: parmi('tableauDonnees'),
			caption: libelleFigure,
			colonnes: liste(libelleFigure, { min: 1, max: 8 }),
			lignes: liste(
				objet({ entete: libelleFigure, valeurs: liste(nombre(-1e9, 1e9), { max: 8 }) }),
				{ min: 1, max: 8 },
			),
			coinLabel: facultatif(libelleFigure),
		},
		(s, chemin) => {
			if (s.lignes.some((l) => l.valeurs.length !== s.colonnes.length))
				refuser(chemin, 'ligne qui ne suit pas les colonnes');
		},
	),
	suiteMotifs: objet<Spec<'suiteMotifs'>>(
		{
			kind: parmi('suiteMotifs'),
			forme: formeMotif,
			boite: boiteMotif,
			etapes: liste(dessinMotif, { min: 2, max: 4 }),
			solution: dessinMotif,
		},
		(s, chemin) => {
			for (const dessin of [...s.etapes, s.solution]) dessinDansLaBoite(dessin, s.boite, chemin);
		},
	),
	motifPropose: objet<Spec<'motifPropose'>>(
		{
			kind: parmi('motifPropose'),
			forme: formeMotif,
			boite: boiteMotif,
			cellules: dessinMotif,
			lettre: parmi('A', 'B', 'C'),
		},
		(s, chemin) => dessinDansLaBoite(s.cellules, s.boite, chemin),
	),
	roue: objet<Spec<'roue'>>(
		{
			kind: parmi('roue'),
			parts: liste(parmi('rouge', 'bleu', 'vert', 'jaune'), { min: 2, max: 8 }),
			petite: facultatif(nombre(60, 90)),
		},
		roueDessinable,
	),
};

export const schemaFigure: Schema<FigureSpec> = union<'kind', FigureSpec>('kind', SCHEMAS_FIGURE);

/* ---------- Invariants entre champs ---------- */

function cellulesDansLaGrille(s: QuadFig, chemin: string): void {
	if (s.cells.some(([c, r]) => c >= s.cols || r >= s.rows))
		refuser(chemin, 'case hors de la grille');
}

/** Un dessin de motif : chaque case dans la boîte, aucune case en double. */
function dessinDansLaBoite(dessin: Cellule[], boite: number, chemin: string): void {
	if (dessin.some(([c, r]) => c >= boite || r >= boite)) refuser(chemin, 'case hors de la boîte');
	if (new Set(dessin.map(([c, r]) => `${c},${r}`)).size !== dessin.length)
		refuser(chemin, 'case en double');
}

/** Roue (#760) : 2, 4 ou 8 parts, une petite part seulement sur une roue de 2, et chaque
 *  couleur d'un seul tenant (la phrase de partage compte les parts par couleur). */
function roueDessinable(s: Spec<'roue'>, chemin: string): void {
	if (![2, 4, 8].includes(s.parts.length)) refuser(chemin, 'nombre de parts non dessiné');
	if (s.petite !== undefined && s.parts.length !== 2)
		refuser(chemin, 'petite part sur une roue de plus de 2 parts');
	if (s.parts.some((c, i) => i > 0 && c !== s.parts[i - 1] && s.parts.indexOf(c) < i))
		refuser(chemin, 'couleurs non groupées');
}

/** Une droite dont l'axe s'étire au-delà de quelques centaines de graduations ne se dessine
 *  plus (et ferait boucler le rendu) : refusée. */
function axeRaisonnable(s: Spec<'droiteGraduee'>, chemin: string): void {
	if (!(s.max > s.min)) refuser(chemin, 'axe vide ou inversé');
	if ((s.max - s.min) / s.pas > 400) refuser(chemin, 'trop de graduations');
}
