/* ============================================================
   Déplacements sur grille (#762) — ce que les deux natures du widget partagent.
   ------------------------------------------------------------
   Le contrat du contrôleur (`DeplacementController`) et des options, le plateau (SVG de
   la grille et sa superposition éventuelle), le contenu d'une carte d'instruction, et la
   scène corrigée : tracés, marques, trajet en texte. « Suivre »
   (`deplacement-vue-suivre.ts`) et « programmer » (`deplacement-vue-programmer.ts`) s'en
   servent ; les hôtes ne passent que par `deplacement-vue.ts`.
   ============================================================ */
import { nomCase, simuler, type CaseGrille, type Instruction } from '../core/deplacement';
import {
	TITRE_GRILLE,
	decrireGrille,
	departDe,
	grilleDe,
	libelleInstruction,
	selonNature,
	type ReponseDeplacement,
	type ResultatDeplacement,
} from '../core/deplacement-lecon';
import type { ExerciceDeplacement } from '../core/exercise';
import {
	geometrieGrille,
	pictoInstruction,
	renderGrilleDeplacement,
	type Marque,
	type TraceGrille,
} from '../core/figures/grille-deplacement';
import { attribut, brut, html, joindre, VIDE, type SafeHtml } from '../core/html';

export interface OptionsDeplacement {
	/** Réponse complète ou non : suivre, une case choisie ; programmer, au moins une instruction. */
	onState(pret: boolean): void;
	/** Toute modification de la réponse (bilan partagé : la question est répondue). */
	onChange?(): void;
	/** Annonces de composition (programmer) : chaque hôte les écrit dans sa région. */
	annoncer?(message: string): void;
	/** L'hôte affiche le retour de la correction (`message`, `resume`) : `verify()` n'écrit
	 *  pas la conclusion du trajet, qui le redirait (#762). « Je ne sais pas » la garde, et un
	 *  hôte sans retour écrit (bilan partagé) aussi. */
	retourAffiche?: boolean;
}

export interface DeplacementController {
	racine: HTMLElement;
	/** État courant, sans effet. */
	reponse(): ReponseDeplacement;
	/** `corrigerDeplacement(ex, reponse()).juste`, sans effet. */
	juste(): boolean;
	/** Trace le trajet, pose les marques, nomme les cases. Idempotent ; NE FIGE PAS. */
	verify(): ResultatDeplacement;
	/** « Je ne sais pas » : le trajet réel (suivre) ou l'exemple (programmer), sans croix. */
	reveler(): void;
	/** Case libérée / suite effacée, sans prévenir l'hôte. */
	vider(): void;
	/** Remet une réponse lue par `reponse()`, sans prévenir l'hôte. */
	poser(r: ReponseDeplacement): void;
	/** Focus : case itinérante (suivre) ou première commande (programmer). */
	viser(): void;
}

/** Une ligne de la légende des tracés. */
export interface Legende {
	texte: string;
	style: TraceGrille['style'];
}

/* ---------- Rendu ---------- */

function svgGrille(
	ex: ExerciceDeplacement,
	traces: readonly TraceGrille[] = [],
	marques: readonly Marque[] = [],
): SafeHtml {
	// Après validation, le robot est au bout du trajet montré en premier (celui de l'enfant,
	// sinon l'exemple ou le trajet réel) ; avant, au départ (G1).
	const fin = traces[0]?.etats[traces[0].etats.length - 1];
	// « Suivre » : SVG décoratif, la superposition de cases porte le sens ; « programmer » :
	// SVG nommé, avec l'étoile.
	const propre = selonNature<{ cible: CaseGrille | undefined; decorative: boolean }>(ex, {
		suivre: () => ({ cible: undefined, decorative: true }),
		programmer: (e) => ({ cible: e.tache.cible, decorative: false }),
	});
	return brut(
		renderGrilleDeplacement({
			colonnes: ex.colonnes,
			lignes: ex.lignes,
			depart: ex.depart,
			orientation: ex.orientation,
			interdites: ex.interdites,
			cible: propre.cible,
			robot: fin,
			traces,
			marques,
			titre: TITRE_GRILLE,
			description: decrireGrille(ex, 'ecrit'),
			decorative: propre.decorative,
		}),
	);
}

/** Pictogramme et mot d'une instruction : carte à suivre, emplacement de la suite, bouton. */
export function contenuCarte(i: Instruction): SafeHtml {
	return html`<span class="dpl-picto-boite" aria-hidden="true">${brut(pictoInstruction(i))}</span><span class="dpl-mot">${libelleInstruction(i)}</span>`;
}

/** Attributs de données de `.dpl-grille` (repères stables pour l'e2e). */
function attributsGrille(ex: ExerciceDeplacement): SafeHtml {
	const communs = [
		attribut('data-colonnes', ex.colonnes),
		attribut('data-lignes', ex.lignes),
		attribut('data-depart', nomCase(ex.depart)),
		attribut('data-orientation', ex.orientation),
		attribut('data-interdites', ex.interdites.map(nomCase).join(' ')),
	];
	const propres = selonNature(ex, {
		suivre: (e) => [attribut('data-answer', nomCase(e.tache.arrivee))],
		programmer: (e) => [
			attribut('data-cible', nomCase(e.tache.cible)),
			attribut('data-exemple', e.tache.exemple.join(' ')),
		],
	});
	return joindre([...communs, ...propres]);
}

/** La grille et, en « suivre », sa superposition de cases-boutons. */
export function plateauHTML(ex: ExerciceDeplacement, superposition: SafeHtml = VIDE): SafeHtml {
	const g = geometrieGrille(ex.colonnes, ex.lignes);
	const style =
		`--dpl-largeur: ${g.largeur}; --dpl-hauteur: ${g.hauteur}; ` +
		`--dpl-zone-gauche: ${g.zone.gauche}%; --dpl-zone-haut: ${g.zone.haut}%; ` +
		`--dpl-zone-largeur: ${g.zone.largeur}%; --dpl-zone-hauteur: ${g.zone.hauteur}%`;
	return html`<div class="dpl-grille"${attributsGrille(ex)}><div class="dpl-plateau"${attribut('style', style)}>${svgGrille(ex)}${superposition}</div></div>`;
}

/* ---------- Scène corrigée ---------- */

export interface SceneCorrigee {
	/** Remplace le SVG par la grille corrigée (tracés, marques) ; pose `dpl-widget--corrige`. */
	dessiner(traces: readonly TraceGrille[], marques: readonly Marque[]): void;
	/** Tracé numéroté d'une suite, simulée sur la grille de l'exercice. */
	trace(suite: readonly Instruction[], style: TraceGrille['style']): TraceGrille;
	/** Légende, trajet en texte, conclusion (absente si `null`) et complément. */
	ecrire(
		legendes: readonly Legende[],
		etapes: readonly string[],
		conclusion: string | null,
		complement?: string,
	): void;
	/** Conclusion du trajet : tue après un verdict que l'hôte affiche déjà. */
	conclusionApres(verdict: boolean, conclusion: string): string | null;
}

export function sceneCorrigee(
	widget: HTMLElement,
	ex: ExerciceDeplacement,
	opts: OptionsDeplacement,
): SceneCorrigee {
	const plateau = widget.querySelector<HTMLElement>('.dpl-plateau');
	const resultat = widget.querySelector<HTMLElement>('.dpl-resultat');
	return {
		dessiner(traces, marques) {
			// Grille corrigée : le voile et le « ? » de la case choisie s'effacent (styles), pour
			// laisser lire la coche, la croix et le robot ; sa bordure dit encore « ta réponse ».
			widget.classList.add('dpl-widget--corrige');
			const ancien = plateau?.querySelector('svg.dpl-svg');
			if (!ancien) return;
			const modele = document.createElement('template');
			modele.innerHTML = svgGrille(ex, traces, marques).balisage;
			const neuf = modele.content.firstElementChild;
			if (neuf) ancien.replaceWith(neuf);
		},
		trace(suite, style) {
			const sim = simuler(grilleDe(ex), departDe(ex), suite);
			return { etats: sim.etats, style, numeros: true, arret: sim.arret, suite };
		},
		ecrire(legendes, etapes, conclusion, complement) {
			if (!resultat) return;
			const lis = joindre(
				legendes.map(
					(l) =>
						html`<li${attribut('class', `dpl-legende-item dpl-legende-item--${l.style}`)}>${l.texte}</li>`,
				),
			);
			resultat.innerHTML =
				html`<ul class="dpl-legende" role="list">${lis}</ul><ol class="dpl-trajet">${joindre(etapes.map((e) => html`<li>${e}</li>`))}</ol>${conclusion === null ? VIDE : html`<p class="dpl-conclusion">${conclusion}</p>`}${complement ? html`<p class="dpl-complement">${complement}</p>` : VIDE}`.balisage;
		},
		conclusionApres: (verdict, conclusion) => (verdict && opts.retourAffiche ? null : conclusion),
	};
}
