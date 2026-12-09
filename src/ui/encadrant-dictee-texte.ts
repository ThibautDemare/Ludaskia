/* ============================================================
   Espace encadrant — texte de dictée et prompt d'une liste (#719).
   Outils ajoutés à la ligne d'une dictée, pour le profil CONSULTÉ
   (jamais de bascule du profil actif) :
   - « Texte de la dictée » (listes du parent seulement, critère 2) :
     éditer le texte attaché à la liste ; à l'enregistrement, les mots
     absents du texte sont nommés sans rien bloquer (critère 3) ;
   - « Faire écrire le texte par un assistant IA » (listes du parent ET
     dictées prédéfinies, critère 10) : le prompt, rempli à l'OUVERTURE du
     repli seulement. Le bloc « Proposer une dictée à l'avance » compte
     une quarantaine de lignes : calculer leurs prompts à chaque rendu de
     l'onglet ne servirait à rien tant qu'on ne les ouvre pas.
   Le prompt sert à produire le texte : sur une liste du parent, son repli
   s'emboîte DANS « Texte de la dictée », pour ne pas porter la ligne à
   quatre replis (relecture a11y, cf. encadrant.scss). Il reste seul sur
   une prédéfinie, qui n'a pas d'éditeur.
   Noms accessibles : le libellé de la liste complète le texte VISIBLE en
   `.sr-only`, jamais un `aria-label` qui le remplacerait (WCAG 2.5.3 : le
   nom doit contenir ce qu'on voit, pour la commande vocale).
   Une dictée prédéfinie n'a pas d'éditeur : son texte est livré avec
   l'appli (lot C), le remplacer est hors périmètre.
   ============================================================ */
import { loadOrthoFor, saveOrthoFor, definirTexteListe, getListe } from '../core/orthographe/store';
import { ciblesDeLecon, listePromptDeLecon } from '../core/orthographe/dictee-cibles';
import { ciblesAbsentes, messageMotsAbsents } from '../core/orthographe/dictee-texte';
import { classeFrancais, promptDictee } from '../core/orthographe/dictee-prompt';
import { listProfiles, touchProfile, type Profile } from '../core/profiles';
import { consulteUuid } from './encadrant-commun';
import { annoncer } from './lien-partage';
import { contenuPromptHTML, copierPromptDuPanneau } from './dictee-prompt-panneau';
import { html, type SafeHtml } from '../core/html';

/** Replis « texte » (liste du parent) et « prompt » (toute dictée) d'une ligne de dictée.
    `texte` : celui de la liste du parent, `undefined` sans texte ; ignoré pour une
    prédéfinie (`editable` faux). */
export function outilsDicteeHTML(
	lessonId: string,
	label: string,
	editable: boolean,
	texte: string | undefined,
): SafeHtml {
	const contexte = html`<span class="sr-only"> : ${label}</span>`;
	const prompt = html`<details class="dictee-prompt enc-dictee-prompt" data-lesson="${lessonId}" data-label="${label}">
      <summary>Faire écrire le texte par un assistant IA${contexte}</summary>
      <div class="dictee-prompt-corps"></div>
    </details>`;
	if (!editable) return prompt;
	return html`<details class="enc-dictee-texte">
      <summary>Texte de la dictée<span class="enc-dictee-etat">${etatTexte(texte)}</span>${contexte}</summary>
      <p class="enc-hint">Collez ou écrivez le texte que vous dicterez. L'enfant retrouvera ce texte sous « Lire le texte de la dictée ». Vider le champ retire le texte.</p>
      <textarea class="enc-dictee-texte-champ" rows="8" aria-label="Texte de la dictée « ${label} »">${texte ?? ''}</textarea>
      <button type="button" class="enc-btn-sec" data-act="dictee-texte-enregistrer" data-liste="${lessonId}">Enregistrer le texte${contexte}</button>
      <p class="enc-dictee-texte-statut" role="status"></p>
      ${prompt}
    </details>`;
}

/* Mention d'état du résumé « Texte de la dictée ». Seule partie du résumé réécrite après un
   enregistrement : réécrire tout le `summary` effacerait son libellé `.sr-only`. */
function etatTexte(texte: string | undefined): string {
	return texte ? '' : ' (aucun)';
}

function profilConsulte(): Profile | null {
	const uuid = consulteUuid();
	return listProfiles().find((p) => p.uuid === uuid) ?? null;
}

/** Remplit le prompt d'un repli qu'on vient d'OUVRIR. Recalculé à chaque ouverture : la classe
    ou les mots ont pu changer depuis le rendu de l'onglet. `true` si l'élément était le sien. */
export function dicteePromptToggle(el: HTMLElement): boolean {
	if (!(el instanceof HTMLDetailsElement) || !el.classList.contains('enc-dictee-prompt'))
		return false;
	if (!el.open) return true;
	const corps = el.querySelector<HTMLElement>('.dictee-prompt-corps');
	const consulte = profilConsulte();
	const lessonId = el.dataset.lesson;
	if (!corps || !consulte || !lessonId) return true;
	const liste = listePromptDeLecon(loadOrthoFor(consulte.uuid), lessonId);
	const classe = classeFrancais(consulte);
	corps.innerHTML = contenuPromptHTML({
		prompt: liste && classe ? promptDictee(liste, classe) : null,
		consigne:
			"Copiez ce prompt et collez-le dans l'assistant IA de votre choix : il demande un texte de dictée qui contient tous les mots de la liste, au niveau de la classe. La partie « Contrôle » de sa réponse sert à vérifier les mots, elle ne fait pas partie du texte.",
		sansClasse: `La classe de ${consulte.name} n'est pas encore réglée : choisissez-la dans l'onglet Réglages (bloc « Classe de ${consulte.name} »), puis revenez ici.`,
		classeBouton: 'enc-btn-sec',
		act: 'dictee-prompt-copier',
		contexte: el.dataset.label,
	}).balisage;
	return true;
}

/** Enregistre le texte d'une liste du profil consulté, sans changer le profil actif, puis
    nomme les mots absents. Pas de re-rendu de l'onglet : il refermerait le repli et ferait
    disparaître le message qu'on vient d'y écrire. */
async function enregistrerTexte(bouton: HTMLElement): Promise<void> {
	const consulte = profilConsulte();
	const id = bouton.dataset.liste;
	const repli = bouton.closest('.enc-dictee-texte');
	const champ = repli?.querySelector<HTMLTextAreaElement>('.enc-dictee-texte-champ');
	const statut = repli?.querySelector<HTMLElement>('.enc-dictee-texte-statut');
	if (!consulte || !id || !champ || !statut) return;
	const st = loadOrthoFor(consulte.uuid);
	if (!definirTexteListe(st, id, champ.value)) {
		// Liste supprimée entre-temps (autre onglet, import) : un bouton qui n'agit pas dit pourquoi.
		annoncer(statut, "Le texte n'a pas pu être enregistré : cette liste n'existe plus.");
		return;
	}
	saveOrthoFor(consulte.uuid, st);
	const texte = getListe(st, id)?.texte;
	// `saveOrthoFor` avale un refus d'écriture (quota plein) : on relit ce qui est STOCKÉ. Un
	// écart veut dire que rien n'a été écrit, et l'écran ne doit ni le prétendre ni toucher à
	// la saisie de l'adulte (relecture qualité #719).
	if (getListe(loadOrthoFor(consulte.uuid), id)?.texte !== texte) {
		annoncer(
			statut,
			"Le texte n'a pas pu être enregistré : l'appareil refuse d'écrire, sans doute faute de place. Raccourcissez le texte ou supprimez une ancienne liste, puis réessayez.",
		);
		return;
	}
	touchProfile(consulte.uuid); // écriture brute : c'est à nous de marquer le profil modifié
	const etat = repli?.querySelector(':scope > summary > .enc-dictee-etat');
	if (etat) etat.textContent = etatTexte(texte);
	if (texte !== undefined) champ.value = texte; // forme normalisée, telle qu'enregistrée
	const absents = texte
		? messageMotsAbsents(ciblesAbsentes(texte, await ciblesDeLecon(st, id)))
		: null;
	annoncer(statut, texte ? `Texte enregistré.${absents ? ' ' + absents : ''}` : 'Texte retiré.');
}

/** Actions des deux replis. `true` si l'action était la leur. */
export function dicteeTexteClick(act: string, el: HTMLElement): boolean {
	if (act === 'dictee-texte-enregistrer') {
		void enregistrerTexte(el);
		return true;
	}
	if (act === 'dictee-prompt-copier') {
		void copierPromptDuPanneau(el);
		return true;
	}
	return false;
}
