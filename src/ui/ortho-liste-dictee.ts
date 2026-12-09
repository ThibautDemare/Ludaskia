/* ============================================================
   Formulaire de liste — outils de la dictée de texte (#719, lots A et B).
   Le champ « Texte de la dictée », le repli du prompt pour un assistant IA
   et le bilan des mots absents à l'enregistrement. Sortis de
   `renderOrthoListeForm` (relecture qualité) : un bloc à état propre, qui
   ne dépend du formulaire que par la lecture de ses lignes.
   Pendant encadrant : `encadrant-dictee-texte.ts` (même panneau, vouvoyé).
   ============================================================ */
import { ciblesDeListe } from '../core/orthographe/dictee-cibles';
import { ciblesAbsentes, messageMotsAbsents } from '../core/orthographe/dictee-texte';
import { classeFrancais, promptDictee } from '../core/orthographe/dictee-prompt';
import type { MotInput, VerbeConfig } from '../core/orthographe/types';
import { activeProfile } from '../core/profiles';
import { contenuPromptHTML, copierPromptDuPanneau } from './dictee-prompt-panneau';
import { uiAlert } from './ui-modal';
import { html, type SafeHtml } from '../core/html';

/** Les lignes du formulaire, telles qu'il les lit à l'instant. */
export interface LignesListe {
	mots: MotInput[];
	verbes: VerbeConfig[];
}

/** Le champ du texte, son aide et le repli du prompt, à placer sous les lignes de mots. */
export function outilsDicteeFormHTML(): SafeHtml {
	return html`<label class="ortho-field ortho-texte">
        <span>Texte de la dictée (facultatif)</span>
        <textarea id="orthoTexte" rows="8" placeholder="Colle ou écris ici le texte que tu dicteras."></textarea>
      </label>
      <p class="ortho-hint">L'enfant retrouvera ce texte sous « Lire le texte de la dictée » et pourra y repérer les mots de la liste.</p>
      <details class="dictee-prompt" id="orthoPrompt">
        <summary>Faire écrire le texte par un assistant IA</summary>
        <div class="dictee-prompt-corps" id="orthoPromptCorps"></div>
      </details>`;
}

/* Contenu du repli, dans l'ordre des obstacles : sans classe, le prompt ne peut rien dire du
   niveau (critère 15, jamais de classe de repli) ; sans mot, il n'aurait rien à placer. */
function contenuPromptListe({ mots, verbes }: LignesListe): SafeHtml {
	const profil = activeProfile();
	const classe = classeFrancais(profil ?? {});
	const nomEnfant = profil?.name ?? "l'enfant";
	const commun = {
		consigne:
			"Copie ce prompt et colle-le dans l'assistant IA de ton choix : il demande un texte de dictée qui contient tous les mots de la liste, au niveau de la classe. Colle ensuite le texte obtenu dans « Texte de la dictée », sans la partie « Contrôle » qui le suit.",
		sansClasse: `La classe de ${nomEnfant} n'est pas encore réglée : choisis-la dans l'espace des parents, onglet Réglages (bloc « Classe de ${nomEnfant} »), puis reviens ici.`,
		classeBouton: 'ortho-prompt-copier',
	};
	if (classe === null) return contenuPromptHTML({ ...commun, prompt: null });
	if (!mots.length && !verbes.length)
		return html`<p class="dictee-prompt-sans-mots">Écris d'abord les mots de la liste : le prompt les reprend un par un.</p>`;
	return contenuPromptHTML({ ...commun, prompt: promptDictee({ mots, verbes }, classe) });
}

/** Branche le repli du prompt de `el` : recalculé à CHAQUE ouverture, sur les lignes du moment
    (la liste en cours de saisie, pas celle enregistrée la dernière fois). Classe du profil
    actif : c'est lui qui ouvre ce formulaire. */
export function brancherPromptListe(el: HTMLElement, lireLignes: () => LignesListe): void {
	const repli = el.querySelector('#orthoPrompt') as HTMLDetailsElement;
	const corps = el.querySelector('#orthoPromptCorps') as HTMLElement;
	repli.addEventListener('toggle', () => {
		if (repli.open) corps.innerHTML = contenuPromptListe(lireLignes()).balisage;
	});
	corps.addEventListener('click', (e) => {
		const b = (e.target as HTMLElement).closest<HTMLElement>('.dictee-prompt-copier');
		if (b) void copierPromptDuPanneau(b);
	});
}

/** Après l'enregistrement (critère 3) : les mots de la liste absents du texte sont NOMMÉS, sans
    rien bloquer — la liste est déjà enregistrée quand le message s'affiche. Rien à dire sans
    texte, ni quand le texte contient tout. */
export async function signalerMotsAbsents(
	texte: string,
	{ mots, verbes }: LignesListe,
): Promise<void> {
	if (!texte.trim()) return;
	const message = messageMotsAbsents(ciblesAbsentes(texte, await ciblesDeListe(mots, verbes)));
	if (message) await uiAlert({ title: 'Liste enregistrée', message, emoji: '📝' });
}
