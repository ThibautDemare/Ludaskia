/* ============================================================
   Mode Orthographe — page « Lire le texte de la dictée » (#719, lot A).
   Une page d'ÉTUDE PASSIVE, comme « Relire mes mots » : le texte de
   dictée attaché à la liste (ou livré avec la dictée prédéfinie), avec
   ses paragraphes. Aucune saisie, aucune correction : ni XP, ni étoile,
   ni activité ENREGISTRÉE dans le suivi encadrant, ni entrée au journal
   d'erreurs (critère 7). `activiteDemarree` n'écrit rien : il ne fait que
   valider la provenance du lancement, en mémoire (#461). Ce n'est donc pas un runner `lecon-*` (rien à capter
   pour le journal).

   Par défaut rien n'est marqué : c'est la version « à dicter ». Une
   bascule révèle les mots de la liste en GRAS, jamais par la couleur
   seule (critère 5) ; elle repart à l'état neutre à chaque ouverture,
   faute d'être mémorisée nulle part. Son état « pressé » ne passe pas
   non plus par la seule couleur : l'œil y devient une coche. Et comme
   un lecteur d'écran ne dit pas le gras, une région d'annonce donne le
   nombre de mots marqués.
   ============================================================ */
import { loadOrtho } from '../core/orthographe/store';
import { listOrthoLecons, texteDeLecon } from '../core/orthographe/lessons';
import { ciblesDeLecon } from '../core/orthographe/dictee-cibles';
import {
	compterOccurrencesCibles,
	segmenterTexte,
	type CibleTexte,
} from '../core/orthographe/dictee-texte';
import { activiteDemarree } from './retour-activite';
import { annoncer } from './lien-partage';
import { icon } from './icon';
import { html, joindre, type SafeHtml } from '../core/html';

/** Paragraphes du texte, mots de la liste en gras quand `reveles`. Un saut de ligne simple
    reste un saut de ligne (`<br>`) : un texte collé depuis un assistant peut en porter. */
function paragraphesHTML(texte: string, cibles: readonly CibleTexte[], reveles: boolean): SafeHtml {
	const lignes = (t: string): SafeHtml =>
		joindre(t.split('\n').map((l, i) => (i === 0 ? html`${l}` : html`<br>${l}`)));
	return joindre(
		segmenterTexte(texte, reveles ? cibles : []).map(
			(segments) =>
				html`<p>${joindre(
					segments.map((s) =>
						s.cible
							? html`<strong class="dictee-texte-cible">${lignes(s.texte)}</strong>`
							: lignes(s.texte),
					),
				)}</p>`,
		),
	);
}

/** Ce que dit la région d'annonce quand les mots de la liste passent en gras. */
function annonceMarques(n: number): string {
	if (n === 0) return "Aucun mot de la liste n'a été trouvé dans le texte.";
	return n === 1
		? '1 mot de la liste est en gras dans le texte.'
		: `${n} mots de la liste sont en gras dans le texte.`;
}

/** Rend la page dans `host` (typiquement #sheets). `false` si la leçon n'a pas de texte :
    l'appelant redirige plutôt que d'afficher une page vide (accès direct au hash d'une liste
    dont le texte vient d'être vidé, critère 8). */
export function renderOrthoDicteeTexte(host: HTMLElement, lessonId: string): boolean {
	const st = loadOrtho();
	const texte = texteDeLecon(st, lessonId);
	if (!texte) return false;
	activiteDemarree(lessonId); // provenance (#461) : même validation que la relecture
	const label = listOrthoLecons(st).find((l) => l.id === lessonId)?.label ?? '';
	let reveles = false; // état neutre à CHAQUE ouverture (critère 5)
	let cibles: CibleTexte[] = [];

	host.innerHTML = html`
    <div class="page relecture dictee-texte">
      <button type="button" class="relecture-retour" id="dtRetour">← Retour</button>
      <h2 class="relecture-titre">📖 Je lis le texte de la dictée</h2>
      <p class="relecture-sous">${label}</p>
      <p class="relecture-consigne">Lis tout le texte. Tu peux montrer les mots de ta liste pour les repérer.</p>
      <button type="button" class="dictee-texte-bascule" id="dtBascule" aria-pressed="false" disabled>
        <span class="dictee-texte-bascule-icone">${icon('eye')}</span> Montrer les mots de la liste
      </button>
      <p class="sr-only" id="dtStatut" role="status"></p>
      <div class="dictee-texte-corps" id="dtCorps">${paragraphesHTML(texte, [], false)}</div>
    </div>`.balisage;

	const corps = host.querySelector('#dtCorps') as HTMLElement;
	const bascule = host.querySelector('#dtBascule') as HTMLButtonElement;
	const iconeBascule = bascule.querySelector('.dictee-texte-bascule-icone') as HTMLElement;
	const statut = host.querySelector('#dtStatut') as HTMLElement;
	bascule.addEventListener('click', () => {
		reveles = !reveles;
		bascule.setAttribute('aria-pressed', String(reveles));
		iconeBascule.innerHTML = icon(reveles ? 'check' : 'eye').balisage;
		corps.innerHTML = paragraphesHTML(texte, cibles, reveles).balisage;
		annoncer(
			statut,
			reveles
				? annonceMarques(compterOccurrencesCibles(texte, cibles))
				: 'Les mots de la liste ne sont plus en gras.',
		);
	});
	host.querySelector('#dtRetour')!.addEventListener('click', () => {
		location.hash = 'ortho-mode-' + lessonId;
	});
	// Les formes d'un verbe paramétré viennent du lexique, chargé à la demande : la bascule ne
	// s'active qu'une fois les mots à révéler connus, pour ne jamais en révéler une partie.
	void ciblesDeLecon(st, lessonId).then((c) => {
		cibles = c;
		bascule.disabled = false;
	});
	window.scrollTo({ top: 0, behavior: 'smooth' });
	return true;
}
