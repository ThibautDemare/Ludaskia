/* ============================================================
   Moteur de figures SVG génératives (#88) — POINT D'ENTRÉE.
   Module PUR (aucun accès DOM) : chaque fonction renvoie une CHAÎNE
   de balisage (SVG + éventuelle légende), insérée telle quelle dans le
   HTML d'un exercice. C'est `figureBlock` (core/items.ts) qui l'enveloppe
   d'un conteneur ; l'impression la conserve, les runners la réaffichent.

   ORGANISATION (#353) — un module par famille de figures, tous bâtis sur
   les mêmes primitives bas niveau :
     - `primitives.ts` : `svgCanvas`, `line`, `circle`, `polygon`, `polyline`,
       `rect`, `text`, `arc`, `pointOnCircle`, `polar`, `r2`… + tokens de
       style partagés (`SHAPE_FILL`, `ANGLE_MARK`) ;
     - `horloge.ts`, `polygones.ts` (planes cotées, quadrillage, reconnaissance,
       cercle), `solides.ts`, `fractions.ts`, `symetrie.ts`, `angles.ts`,
       `groupes.ts`, `roue.ts` : une famille chacun ;
     - ce fichier réexporte tout et porte le dispatch par données
       (`FigureSpec` / `renderFigure`).

   POINT D'EXTENSION — pour ajouter une figure :
     1. la COMPOSER avec les primitives (`svgCanvas`, `line`, `circle`,
        `polygon`, `polyline`, `rect`, `text`, `pointOnCircle`) — jamais de
        SVG écrit « à la main » dans une leçon ;
     2. exposer une fonction `renderXxx(...)` dans le module de sa famille
        (ou un nouveau module) qui renvoie le fragment complet ;
     3. (optionnel) ajouter un variant à `FigureSpec` + un cas à `renderFigure`
        ci-dessous si la leçon préfère DÉCRIRE la figure par des données plutôt
        que d'appeler le renderer directement (utile pour sérialiser/tester).
   Toutes les figures partagent : un `viewBox` carré, `role="img"` +
   `<title>`/`<desc>` et un `aria-label` pour l'accessibilité, et des tokens
   de couleur CSS (`var(--…)`, jamais de couleur en dur). ============================================================ */

// Primitives publiques (les helpers internes attrs/polar/r2/SHAPE_FILL/ANGLE_MARK
// restent réservés aux modules de figures et ne sont pas réexportés ici).
export {
	pointOnCircle,
	line,
	circle,
	ellipse,
	rect,
	polygon,
	polyline,
	text,
	arc,
	sector,
	svgCanvas,
} from './primitives';

// Familles de figures (renderers + types).
export * from './horloge';
export * from './polygones';
// Placement des cotes du polygone coté (`cotes.ts`) : seuls le contrôle de lisibilité (appelé
// par les générateurs CM1 et par le gate de #754) et le type des options sont publics.
export { cotesLisibles, type PolygoneCoteOptions } from './cotes';
export * from './solides';
export * from './fractions';
export * from './droite';
export * from './decimaux';
export * from './symetrie';
export * from './angles';
export * from './groupes';
export * from './graphiques';
export * from './suite-motifs';
export * from './roue';
import { brut, type SafeHtml } from '../html';
import { marquer, recetteDe } from '../recette-fragment';

import { renderHorloge } from './horloge';
import {
	renderPolygoneCote,
	renderQuadrillage,
	renderQuadrillagePaire,
	renderFigurePlane,
	renderSceneFigures,
	renderCercle,
	type PlaneShape,
	type QuadFig,
	type QuadrillageMode,
} from './polygones';
import { renderSolide, type Solid, type SolidOrient } from './solides';
import {
	renderFractionBarre,
	renderFractionBande,
	renderFractionDemiDroite,
	renderFractionPaire,
	renderFractionSomme,
	renderFractionSuperieure,
	renderFractionCollection,
} from './fractions';
import { renderGrilleCentiemes } from './decimaux';
import { renderDroiteGraduee, type DroiteGraduation, type DroiteRepere } from './droite';
import {
	renderSymJuger,
	renderSymMiroir,
	renderSymImage,
	renderSymAxes,
	type SymShape,
	type SymAxis,
	type SymMotif,
	type SymTransform,
	type FormeAxes,
	type TraitAxes,
} from './symetrie';
import { renderAngle, renderAnglePair, renderAngleNomme, type AngleSpec } from './angles';
import { renderGroupes } from './groupes';
import {
	renderDiagrammeBarres,
	renderTableauDonnees,
	type BarreDonnee,
	type LigneTableau,
} from './graphiques';
import {
	renderMotifPropose,
	renderSuiteMotifs,
	type Cellule,
	type FormeMotif,
	type LettreMotif,
} from './suite-motifs';
import { renderRoue, type CouleurRoue } from './roue';

/** Description d'une figure par données. Étendre l'union + le switch ci-dessous
    pour chaque nouvelle figure. */
export type FigureSpec =
	// `minutesMarquees` (#754, CM1) : graduations des minutes renforcées ; absent au CE2.
	| { kind: 'horloge'; heures: number; minutes: number; minutesMarquees?: boolean }
	// Options de codage (#754, CM1) : absentes au CE2, voir `PolygoneCoteOptions`.
	| {
			kind: 'polygoneCote';
			points: Array<[number, number]>;
			labels: string[];
			enrichi?: boolean;
			marques?: number[];
			anglesDroits?: number[];
			desc?: string;
			libelle?: string;
	  }
	| {
			kind: 'quadrillage';
			cols: number;
			rows: number;
			cells: Array<[number, number]>;
			mode?: QuadrillageMode;
	  }
	| {
			kind: 'quadrillagePaire';
			a: QuadFig;
			b: QuadFig;
			mode?: QuadrillageMode;
			labels?: [string, string];
	  }
	| {
			kind: 'figurePlane';
			shape: PlaneShape;
			rotation?: number;
			codage?: boolean;
			parallelisme?: boolean;
	  }
	| { kind: 'sceneFigures'; cells: Array<{ shape: PlaneShape; rotation?: number }> }
	| { kind: 'cercle'; segment?: 'rayon' | 'diametre'; label?: string; centre?: string }
	| { kind: 'solide'; solid: Solid; orient?: SolidOrient }
	| { kind: 'groupes'; paniers: number; total: number }
	| { kind: 'fractionBarre'; num: number; den: number }
	| { kind: 'fractionBande'; num: number; den: number }
	| { kind: 'fractionDemiDroite'; num: number; den: number; unites: number }
	| { kind: 'fractionPaire'; haut: [number, number]; bas: [number, number] }
	| { kind: 'fractionSomme'; a: [number, number]; b: [number, number] }
	| { kind: 'fractionSuperieure'; num: number; den: number }
	| { kind: 'fractionCollection'; num: number; den: number; parGroupe: number }
	| { kind: 'grilleCentiemes'; parts: number }
	| {
			kind: 'droiteGraduee';
			min: number;
			max: number;
			pas: number;
			bornes: DroiteGraduation[];
			reperes?: DroiteRepere[];
			desc?: string;
	  }
	| { kind: 'symJuger'; shape: SymShape; axis?: SymAxis }
	| { kind: 'symMiroir'; motif: SymMotif; axis: 'v' | 'h' }
	| { kind: 'symImage'; motif: SymMotif; axis: 'v' | 'h'; t: SymTransform }
	| { kind: 'symAxes'; forme: FormeAxes; rotation: number; trait?: TraitAxes }
	| { kind: 'angle'; opening: number; bisector: number }
	| { kind: 'anglePair'; a: AngleSpec; b: AngleSpec; labels?: [string, string] }
	| { kind: 'angleNomme'; spec: AngleSpec; points: [string, string, string] }
	| {
			kind: 'diagrammeBarres';
			titre: string;
			barres: BarreDonnee[];
			pas: number;
			max: number;
			desc?: string;
	  }
	| {
			kind: 'tableauDonnees';
			caption: string;
			colonnes: string[];
			lignes: LigneTableau[];
			coinLabel?: string;
	  }
	// Suite de motifs (#826) : les étapes montrées et la solution (cachée jusqu'à la réponse),
	// puis un dessin proposé au choix. Des cases, jamais de texte : les libellés se recalculent.
	| {
			kind: 'suiteMotifs';
			forme: FormeMotif;
			boite: number;
			etapes: Cellule[][];
			solution: Cellule[];
	  }
	| {
			kind: 'motifPropose';
			forme: FormeMotif;
			boite: number;
			cellules: Cellule[];
			lettre: LettreMotif;
	  }
	// Roue des probabilités (#760) : parts égales (2, 4 ou 8) groupées par couleur, ou
	// 2 parts inégales (`petite` = angle de la petite part `parts[1]`, de 60 à 90°).
	| { kind: 'roue'; parts: CouleurRoue[]; petite?: number };

/* FRONTIÈRE TYPÉE du moteur de figures (#614).

   Le moteur compose du SVG à partir de `FigureSpec`, une donnée FERMÉE construite
   par l'application (nombres, énumérations, libellés de leçon) — jamais une saisie
   d'enfant ni un contenu importé. Les rares figures qui interpolent du texte libre
   (droite graduée, diagramme, tableau de données) l'échappent chez elles.

   On marque donc la sortie de CE point d'entrée, une fois, plutôt que de convertir
   3 000 lignes de composition SVG en gabarits : ce serait une réécriture du moteur,
   pas un garde-fou, et le SVG a ses propres contextes (`<text>`, `viewBox`, `d`) que
   le gabarit HTML ne modélise pas. La limite est assumée et écrite — cf.
   docs/architecture/rendu-et-echappement.md. Ce que ce marquage APPORTE : tout ce
   qui consomme une figure (`Item.figure`, `figureBlock`, les runners) est désormais
   typé, donc plus personne ne peut y glisser une chaîne quelconque.

   Le fragment garde aussi sa SPEC (#734) : c'est elle, et non le SVG, qui voyage
   dans un lien partagé, validée à l'arrivée par `core/partage/figures.ts`. */
export function renderFigure(spec: FigureSpec): SafeHtml {
	return marquer(brut(renderFigureSvg(spec)), { k: 'figure', spec });
}

/** Vrai ssi le fragment est un dessin proposé de suite de motifs (`motifPropose`), lu sur sa
 *  recette. Sert au rappel d'une réponse donnée (révision, A1 de #826) : le dessin entier ne
 *  tient pas dans une ligne, et ses parties sont cachées au lecteur d'écran. */
export function estDessinPropose(fragment: SafeHtml): boolean {
	const r = recetteDe(fragment);
	return r?.k === 'figure' && r.spec.kind === 'motifPropose';
}

function renderFigureSvg(spec: FigureSpec): string {
	switch (spec.kind) {
		case 'horloge':
			return renderHorloge(spec.heures, spec.minutes, { minutesMarquees: spec.minutesMarquees });
		case 'polygoneCote':
			return renderPolygoneCote(spec.points, spec.labels, {
				enrichi: spec.enrichi,
				marques: spec.marques,
				anglesDroits: spec.anglesDroits,
				desc: spec.desc,
				libelle: spec.libelle,
			});
		case 'quadrillage':
			return renderQuadrillage(spec.cols, spec.rows, spec.cells, spec.mode);
		case 'quadrillagePaire':
			return renderQuadrillagePaire(spec.a, spec.b, spec.mode, spec.labels);
		case 'figurePlane':
			return renderFigurePlane(spec.shape, spec.rotation, spec.codage, spec.parallelisme);
		case 'sceneFigures':
			return renderSceneFigures(spec.cells);
		case 'cercle':
			return renderCercle(spec.segment, spec.label, spec.centre);
		case 'solide':
			return renderSolide(spec.solid, spec.orient);
		case 'groupes':
			return renderGroupes(spec.paniers, spec.total);
		case 'fractionBarre':
			return renderFractionBarre(spec.num, spec.den);
		case 'fractionBande':
			return renderFractionBande(spec.num, spec.den);
		case 'fractionDemiDroite':
			return renderFractionDemiDroite(spec.num, spec.den, spec.unites);
		case 'fractionPaire':
			return renderFractionPaire(spec.haut, spec.bas);
		case 'fractionSomme':
			return renderFractionSomme(spec.a, spec.b);
		case 'fractionSuperieure':
			return renderFractionSuperieure(spec.num, spec.den);
		case 'fractionCollection':
			return renderFractionCollection(spec.num, spec.den, spec.parGroupe);
		case 'grilleCentiemes':
			return renderGrilleCentiemes(spec.parts);
		case 'droiteGraduee':
			return renderDroiteGraduee({
				min: spec.min,
				max: spec.max,
				pas: spec.pas,
				bornes: spec.bornes,
				reperes: spec.reperes,
				desc: spec.desc,
			});
		case 'symJuger':
			return renderSymJuger(spec.shape, spec.axis);
		case 'symMiroir':
			return renderSymMiroir(spec.motif, spec.axis);
		case 'symImage':
			return renderSymImage(spec.motif, spec.axis, spec.t);
		case 'symAxes':
			return renderSymAxes(spec.forme, spec.rotation, spec.trait);
		case 'angle':
			return renderAngle(spec.opening, spec.bisector);
		case 'anglePair':
			return renderAnglePair(spec.a, spec.b, spec.labels);
		case 'angleNomme':
			return renderAngleNomme(spec.spec, spec.points);
		case 'diagrammeBarres':
			return renderDiagrammeBarres({
				titre: spec.titre,
				barres: spec.barres,
				pas: spec.pas,
				max: spec.max,
				desc: spec.desc,
			});
		case 'tableauDonnees':
			return renderTableauDonnees({
				caption: spec.caption,
				colonnes: spec.colonnes,
				lignes: spec.lignes,
				coinLabel: spec.coinLabel,
			});
		case 'suiteMotifs':
			return renderSuiteMotifs(spec.forme, spec.boite, spec.etapes, spec.solution);
		case 'motifPropose':
			return renderMotifPropose(spec.forme, spec.boite, spec.cellules, spec.lettre);
		case 'roue':
			return renderRoue(spec.parts, spec.petite);
	}
}
