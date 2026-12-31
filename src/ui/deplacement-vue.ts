/* ============================================================
   Déplacements sur grille (#762) — LE widget de la grille.
   ------------------------------------------------------------
   Une seule vue pour les quatre hôtes (D14) : la leçon (`lecon-deplacement.ts`),
   la révision espacée (`revision.ts`), le parcours de bilan
   (`bilan-parcours-question.ts`) et le bilan partagé (`partage-seance.ts`).
   Chaque hôte garde sa consigne, son bloc de décision, sa région d'annonce et son
   verdict ; le widget rend la scène et expose un contrôleur.

   Ce module est la seule entrée des hôtes. Il aiguille selon la nature de la tâche
   (`selonNature`, exhaustif) :
   - « suivre » → `deplacement-vue-suivre.ts` (toucher la case d'arrivée) ;
   - « programmer » → `deplacement-vue-programmer.ts` (composer une suite) ;
   - ce qu'ils partagent (contrat du contrôleur, plateau, scène corrigée) →
     `deplacement-vue-commun.ts`.

   Classes et non id (un bilan partagé monte plusieurs grilles sur une page) : les seuls
   id portent le préfixe de l'hôte.

   Le contrôleur expose `verify()` : le widget est donc un BINDER au sens du gate de
   figeage (#543). Il MARQUE (tracés, coche, croix, noms de case) et ne fige jamais
   lui-même : chaque hôte fige ensuite (`figerQuestion`, `figerCarte`, `figerFiche`).
   Aucune position n'est annoncée avant la validation (critère 14).
   ============================================================ */
import { selonNature } from '../core/deplacement-lecon';
import type { ExerciceDeplacement } from '../core/exercise';
import type { SafeHtml } from '../core/html';
import type { DeplacementController, OptionsDeplacement } from './deplacement-vue-commun';
import { bindProgrammer, programmerHTML } from './deplacement-vue-programmer';
import { bindSuivre, suivreHTML } from './deplacement-vue-suivre';

export type { DeplacementController, OptionsDeplacement } from './deplacement-vue-commun';

/** La scène du widget, sans bloc de décision ni région de verdict (chaque hôte a les siens). */
export function hoteDeplacementHTML(ex: ExerciceDeplacement, prefixe: string): SafeHtml {
	return selonNature(ex, {
		suivre: (e) => suivreHTML(e, prefixe),
		programmer: (e) => programmerHTML(e, prefixe),
	});
}

/** Écrit une annonce dans une région live : on la vide, puis on la réécrit à la frame
 *  suivante, pour qu'un même message répété soit relu. */
export function annoncerDans(region: HTMLElement | null): (message: string) => void {
	return (message) => {
		if (!region) return;
		region.textContent = '';
		requestAnimationFrame(() => {
			region.textContent = message;
		});
	};
}

/** Branche le widget monté par `hoteDeplacementHTML` (dans `racine` ou `racine` elle-même). */
export function bindDeplacement(
	racine: HTMLElement,
	ex: ExerciceDeplacement,
	opts: OptionsDeplacement,
): DeplacementController {
	const widget = racine.matches('.dpl-widget')
		? racine
		: (racine.querySelector<HTMLElement>('.dpl-widget') ?? racine);
	return selonNature(ex, {
		suivre: (e) => bindSuivre(widget, e, opts),
		programmer: (e) => bindProgrammer(widget, e, opts),
	});
}
