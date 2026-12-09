/* ============================================================
   Dictée de texte (#719, lot B) — panneau « prompt pour un assistant IA »,
   partagé par le formulaire de liste et l'espace encadrant.
   Le prompt reste VISIBLE dans un champ modifiable (critère 10) : l'adulte
   peut le lire, le retoucher, ou le copier à la main si le presse-papiers
   est refusé. Copier ne touche à rien d'autre (critère 18) ; aucun lien,
   aucun fournisseur nommé (critère 17).
   ============================================================ */
import { copierTexte, annoncer } from './lien-partage';
import { html, attribut, type SafeHtml, VIDE } from '../core/html';

/** Contenu du panneau : la consigne pour l'adulte, le champ du prompt, le bouton « Copier le
    prompt » et sa région d'annonce. `prompt` à `null` (profil sans classe, critère 15) : le
    message `sansClasse` remplace le tout, il n'y a rien à copier. Le bouton reçoit la classe
    de son écran (`classeBouton`) et, côté encadrant, son `data-act` (`act`).
    `contexte` (le libellé de la liste) complète le nom accessible du champ et du bouton quand
    plusieurs panneaux coexistent (une ligne par dictée, côté encadrant) : sans lui, un lecteur
    d'écran listerait N « Copier le prompt » identiques. Le formulaire de liste, qui n'en montre
    qu'un, s'en passe. */
export function contenuPromptHTML(opts: {
	prompt: string | null;
	consigne: string;
	sansClasse: string;
	classeBouton: string;
	act?: string;
	contexte?: string;
}): SafeHtml {
	const { prompt, consigne, sansClasse, classeBouton, act, contexte } = opts;
	if (prompt === null) return html`<p class="dictee-prompt-sans-classe">${sansClasse}</p>`;
	const nomChamp = contexte ? `Prompt à copier : ${contexte}` : 'Prompt à copier';
	const suffixe = contexte ? html`<span class="sr-only"> : ${contexte}</span>` : VIDE;
	return html`<p class="dictee-prompt-consigne">${consigne}</p>
    <textarea class="dictee-prompt-champ" rows="12" aria-label="${nomChamp}" spellcheck="false">${prompt}</textarea>
    <button type="button" class="dictee-prompt-copier ${classeBouton}"${act ? attribut('data-act', act) : ''}>Copier le prompt${suffixe}</button>
    <p class="dictee-prompt-statut" role="status"></p>`;
}

/** Copie le prompt du panneau qui contient `bouton` — tel qu'il est DANS LE CHAMP, retouches
    de l'adulte comprises — et annonce le résultat. */
export async function copierPromptDuPanneau(bouton: HTMLElement): Promise<void> {
	const panneau = bouton.closest('.dictee-prompt');
	const champ = panneau?.querySelector<HTMLTextAreaElement>('.dictee-prompt-champ');
	const statut = panneau?.querySelector<HTMLElement>('.dictee-prompt-statut');
	if (!champ || !statut) return;
	const ok = await copierTexte(champ.value, champ);
	annoncer(
		statut,
		// Formulations sans tutoiement ni vouvoiement : le panneau sert au formulaire de liste
		// (qui tutoie) comme à l'espace encadrant (qui vouvoie).
		ok
			? 'Prompt copié.'
			: 'La copie automatique a été refusée. Le texte du champ peut être sélectionné et copié à la main.',
	);
}
