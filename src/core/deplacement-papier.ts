/* ============================================================
   Déplacements sur grille (#762) — FACE PAPIER.
   ------------------------------------------------------------
   Sur le modèle de `division-papier.ts` : ce que la feuille imprime d'un exercice de
   grille, et son corrigé.
   - Fiche imprimée : « programmer » (`ficheImprimee` du type). Les règles et la façon
     d'écrire la réponse sont dites UNE fois en tête (`CONSIGNE_FICHE`) ; chaque grille
     ne porte que ce qui change (départ, étoile, orientation en relatif, maximum).
   - Bilan imprimé : « suivre ». Les instructions montrent le signe de l'écran (flèche
     ou pictogramme du robot) devant leur mot.

   Le texte de la feuille et celui du corrigé sont les mêmes ; le corrigé ajoute seulement
   les tracés et les réponses (`.ans-corrige`). Aucun numéro sur les tracés papier.
   Pur : aucun accès au DOM.
   ============================================================ */
import {
	estVirage,
	nomCase,
	simuler,
	type FamilleInstructions,
	type Instruction,
	type InstructionRelative,
} from './deplacement';
import {
	departDe,
	figureGrille,
	grilleDe,
	libelleInstruction,
	motInstruction,
	selonNature,
	sensDe,
	type ExerciceProgrammer,
	type ExerciceSuivre,
} from './deplacement-lecon';
import type { ExerciceDeplacement } from './exercise';
import { pictoInstruction, type TraceGrille } from './figures/grille-deplacement';
import { brut, html, joindre, VIDE, type SafeHtml } from './html';

/** Consigne en tête de la fiche imprimée (« programmer »), une par famille : les règles et
 *  la façon d'écrire la réponse, dites UNE fois (relecture impression M3). La légende des
 *  lettres tient sur sa propre ligne (`\n`, seconde passe impression). */
export const CONSIGNE_FICHE: Readonly<Record<FamilleInstructions, string>> = {
	absolue:
		"Pour chaque grille, dessine une flèche par case pour amener le robot sur l'étoile. Il ne doit pas entrer dans les cases hachurées ni sortir de la grille.",
	relative:
		"Pour chaque grille, écris une lettre par case pour amener le robot sur l'étoile :\nA (avance), G (tourne à gauche sur place), D (tourne à droite sur place).\nIl ne doit pas entrer dans les cases hachurées ni sortir de la grille.",
};

/** Lettre écrite dans une case de réponse papier (relatif) : A, G, D. */
export function lettrePapier(i: InstructionRelative): 'A' | 'G' | 'D' {
	return i === 'avance' ? 'A' : i === 'tourneGauche' ? 'G' : 'D';
}

/** Départ sur papier : l'orientation n'est dite qu'en relatif, comme à l'écran (D17.6, M2). */
function departPapier(ex: ExerciceDeplacement): string {
	const depart = `Le robot part de la case ${nomCase(ex.depart)}`;
	return ex.famille === 'relative' ? `${depart}, tourné ${sensDe(ex.orientation)}.` : `${depart}.`;
}

/** Trace papier d'une suite (sans numéros : le texte de la feuille et du corrigé reste le même). */
function tracePapier(
	ex: ExerciceDeplacement,
	suite: readonly Instruction[],
	style: 'exemple' | 'solution',
): TraceGrille {
	const sim = simuler(grilleDe(ex), departDe(ex), suite);
	return { etats: sim.etats, style, numeros: false, arret: sim.arret };
}

/** Une case de réponse papier : vide, ou remplie au corrigé (flèche dessinée, ou lettre). */
function caseReponsePapier(ex: ExerciceProgrammer, k: number, corrige: boolean): SafeHtml {
	const i = corrige ? ex.tache.exemple[k] : undefined;
	let contenu: SafeHtml = VIDE;
	if (i !== undefined)
		contenu =
			i === 'avance' || estVirage(i)
				? html`<span class="ans-corrige">${lettrePapier(i)}</span>`
				: html`<span class="ans-corrige">${brut(pictoInstruction(i))}</span>`;
	return html`<li class="dpl-reponse-papier"><span class="dpl-num-papier">${k + 1}</span><span class="cloze-box dpl-case-papier">${contenu}</span></li>`;
}

/** Fiche imprimée : écrire la suite qui amène le robot sur l'étoile. */
function papierProgrammer(ex: ExerciceProgrammer, corrige: boolean): SafeHtml {
	const { max, cible, exemple } = ex.tache;
	// Les règles sont en tête de fiche (`CONSIGNE_FICHE`) : ici, ce qui change d'une grille
	// à l'autre (M3).
	const texte = `${departPapier(ex)} L'étoile est en ${nomCase(cible)}. ${max} instructions au maximum.`;
	const grille = figureGrille(
		ex,
		true,
		corrige ? [tracePapier(ex, exemple, 'exemple')] : undefined,
	);
	const cases = joindre(Array.from({ length: max }, (_, k) => caseReponsePapier(ex, k, corrige)));
	const corrigeTexte = corrige
		? html`<p class="dpl-corrige-papier"><span class="ans-corrige"><strong>Exemple de réponse :</strong> ${exemple.map(motInstruction).join(', ')}. D'autres réponses sont justes : ${max} instructions au plus, arrivée sur l'étoile, sans case hachurée et sans sortir de la grille.</span></p>`
		: VIDE;
	return html`<div class="dpl-papier dpl-papier--programmer"><div class="dpl-papier-grille">${brut(grille)}</div><div class="dpl-papier-texte"><p class="dpl-papier-consigne">${texte}</p><ol class="dpl-reponses-papier">${cases}</ol>${corrigeTexte}</div></div>`;
}

/** Bilan imprimé : suivre les instructions, dessiner le trajet, écrire la case d'arrivée. */
function papierSuivre(ex: ExerciceSuivre, corrige: boolean): SafeHtml {
	const { suite, arrivee } = ex.tache;
	const grille = figureGrille(ex, true, corrige ? [tracePapier(ex, suite, 'solution')] : undefined);
	// Le signe de l'écran devant le mot (I1) : la flèche que la fiche fait dessiner, ou le
	// pictogramme du robot de la palette relative.
	const instructions = joindre(
		suite.map(
			(i, k) =>
				html`<li class="dpl-instruction-papier"><span class="dpl-num-papier">${k + 1}</span> <span class="dpl-picto-boite" aria-hidden="true">${brut(pictoInstruction(i))}</span> ${libelleInstruction(i)}</li>`,
		),
	);
	const reponse = corrige
		? html`<span class="ans-corrige">${nomCase(arrivee)}</span>`
		: html`<span class="cloze-box" aria-hidden="true"></span>`;
	return html`<div class="dpl-papier dpl-papier--suivre"><div class="dpl-papier-grille">${brut(grille)}</div><div class="dpl-papier-texte"><p class="dpl-papier-consigne">${departPapier(ex)} Suis les instructions dans l'ordre. Dessine son trajet.</p><ol class="dpl-instructions-papier">${instructions}</ol><p class="dpl-arrivee-papier">Case d'arrivée : ${reponse}</p></div></div>`;
}

/** Face papier d'un exercice : « programmer » (fiche imprimée) ou « suivre » (bilan imprimé). */
export function papierDeplacementHTML(ex: ExerciceDeplacement, corrige: boolean): SafeHtml {
	return selonNature(ex, {
		suivre: (e) => papierSuivre(e, corrige),
		programmer: (e) => papierProgrammer(e, corrige),
	});
}
