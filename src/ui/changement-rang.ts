/* ============================================================
   Correction « changement de rang » (#756, crit. 14) — rendu partagé.

   Après une erreur sur « 2,5 × 10 », la réponse attendue ne suffit pas : on montre les
   chiffres qui CHANGENT DE COLONNE dans un mini-tableau de numération avant/après (la
   virgule reste fixe), le sens du déplacement, puis une phrase. La donnée vient de l'item
   (`Item.changementRang`) et le texte de `core/changement-rang.ts` ; ce module ne fait que
   le balisage et le dépliage.

   UNE seule fonction de rendu (`correctionRangHTML`), appelée partout où la réponse d'un
   item est révélée après une erreur : fiche et séance partagée (`poserCorrectionsRang`),
   révision, fin de partie du bilan guidé, sprint. Ouvert ou replié derrière « Pourquoi ? »
   selon l'écran (avis `designer-ux-enfant` du 28/12/2026) : la révision le montre ouvert,
   la fiche et le bilan ouvrent la première erreur seulement, le sprint le replie pour que
   « Continuer » reste l'action principale.

   Rendu (même avis) : un vrai tableau, en-têtes en mots entiers, une forme par chiffre
   déplacé (rond, carré, pointillé) qui le suit d'une ligne à l'autre — la couleur n'est
   jamais le seul indice —, le zéro qui garde la place sans forme. Aucune animation.
   Masqué à l'impression (`print.scss`) : c'est une correction d'écran.
   ============================================================ */
import {
	casesChangementRang,
	ecritureCentiemes,
	explicationChangementRang,
	sensChangementRang,
	signeOperation,
	type CaseRang,
	type LigneCases,
	type OperationRang,
	type Rang,
} from '../core/changement-rang';
import { attribut, drapeau, html, joindre, VIDE, type SafeHtml } from '../core/html';
import type { Item } from '../core/items';
import type { ItemStatus } from '../core/scoring';

/** En-têtes de colonnes, en mots entiers (jamais « U », « d »). */
const NOM_COLONNE: Record<Rang, string> = {
	milliers: 'milliers',
	centaines: 'centaines',
	dizaines: 'dizaines',
	unites: 'unités',
	dixiemes: 'dixièmes',
	centiemes: 'centièmes',
};

const RANGS_DECIMAUX: readonly Rang[] = ['dixiemes', 'centiemes'];

const CLASSE_FORME = ['rang-chiffre--a', 'rang-chiffre--b', 'rang-chiffre--c'] as const;

/* Identifiants uniques des blocs dépliables (`aria-controls`). */
let prochainId = 0;

function caseHTML(c: CaseRang | null): SafeHtml {
	if (!c) return html`<td></td>`;
	if (c.forme === null) return html`<td><span class="rang-zero">${c.chiffre}</span></td>`;
	return html`<td><span class="rang-chiffre ${CLASSE_FORME[c.forme]}">${c.chiffre}</span></td>`;
}

/* La colonne de la virgule, glissée après les unités quand le tableau a des rangs décimaux.
   Le glyphe ne s'écrit que sur la ligne dont le nombre a une virgule (jamais « 25, »). */
function avecVirgule(
	lignes: LigneCases[],
	cellule: (l: LigneCases) => SafeHtml,
	virgule: SafeHtml,
): SafeHtml {
	const decimale = lignes.some((l) => RANGS_DECIMAUX.includes(l.rang));
	return joindre(
		lignes.flatMap((l) => (decimale && l.rang === 'unites' ? [cellule(l), virgule] : [cellule(l)])),
	);
}

function aDesDecimales(lignes: LigneCases[], cote: 'avant' | 'apres'): boolean {
	return lignes.some((l) => RANGS_DECIMAUX.includes(l.rang) && l[cote] !== null);
}

/** Le tableau avant/après d'une opération (sans le bouton ni la phrase). */
export function tableauRangHTML(o: OperationRang): SafeHtml {
	const lignes = casesChangementRang(o);
	const legende = `${ecritureCentiemes(o.centiemes)} ${signeOperation(o)} ${o.par}, avant et après`;
	const entetes = avecVirgule(
		lignes,
		(l) => html`<th scope="col">${NOM_COLONNE[l.rang]}</th>`,
		html`<th scope="col" class="rang-virgule"><span class="sr-only">virgule</span></th>`,
	);
	const ligne = (cote: 'avant' | 'apres', titre: string): SafeHtml =>
		html`<tr><th scope="row">${titre}</th>${avecVirgule(
			lignes,
			(l) => caseHTML(l[cote]),
			html`<td class="rang-virgule">${aDesDecimales(lignes, cote) ? ',' : ''}</td>`,
		)}</tr>`;
	return html`<table class="rang-table"><caption class="sr-only">${legende}</caption><thead><tr><td></td>${entetes}</tr></thead><tbody>${ligne('avant', 'avant')}${ligne('apres', 'après')}</tbody></table>`;
}

/** Le bloc de correction : tableau, sens du déplacement, phrase. `reponseDonnee` ajoute la
 *  phrase « même nombre » quand l'enfant a recopié l'opérande avec un zéro (2,50).
 *  `ouvert` : faux = replié derrière un bouton « Pourquoi ? » (à brancher avec
 *  `brancherPourquoi` une fois inséré). */
export function correctionRangHTML(
	o: OperationRang,
	reponseDonnee: string | undefined,
	ouvert: boolean,
): SafeHtml {
	const id = `rang-corr-${++prochainId}`;
	const sens = sensChangementRang(o);
	const corps = html`<div class="rang-corr"${attribut('id', id)}${ouvert ? '' : drapeau('hidden')}>${tableauRangHTML(o)}<p class="rang-sens"><span aria-hidden="true">${sens.fleche}</span> ${sens.texte}</p><p class="rang-phrase">${explicationChangementRang(o, reponseDonnee)}</p></div>`;
	const bouton = ouvert
		? VIDE
		: html`<button type="button" class="etay-lien rang-pourquoi" aria-expanded="false"${attribut('aria-controls', id)}>Pourquoi ?</button>`;
	return html`<div class="rang-bloc">${bouton}${corps}</div>`;
}

/** Branche les boutons « Pourquoi ? » d'une zone : un clic déplie ou replie son bloc. */
export function brancherPourquoi(racine: ParentNode): void {
	for (const btn of racine.querySelectorAll<HTMLButtonElement>('.rang-pourquoi')) {
		if (btn.dataset.branche) continue;
		btn.dataset.branche = '1';
		btn.addEventListener('click', () => {
			const cible = document.getElementById(btn.getAttribute('aria-controls') ?? '');
			if (!cible) return;
			const ouvrir = cible.hidden;
			cible.hidden = !ouvrir;
			btn.setAttribute('aria-expanded', String(ouvrir));
		});
	}
}

/** Fiche et séance partagée : sous la ligne de chaque item faux qui porte une opération,
 *  le bloc de correction — ouvert pour la première erreur, replié ensuite. Jamais dans la
 *  `.mark` (petite marque reliée au champ par `aria-describedby`) : un bloc à part, sur
 *  toute la largeur de la ligne. Une nouvelle vérification repart de zéro. */
export function poserCorrectionsRang(
	inputs: Iterable<HTMLInputElement>,
	statuses: Record<string, ItemStatus>,
	sessionItems: Record<string, Item>,
): void {
	let premiere = true;
	for (const inp of inputs) {
		const ligne = inp.closest<HTMLElement>('.conj-op, .bop');
		const mark = document.querySelector<HTMLElement>(`.mark[data-for="${inp.id}"]`);
		const ancien = ligne
			? ligne.querySelector(':scope > .rang-bloc')
			: mark?.nextElementSibling?.classList.contains('rang-bloc')
				? mark.nextElementSibling
				: null;
		ancien?.remove();
		const o = sessionItems[inp.id]?.changementRang;
		if (!o || statuses[inp.id] !== 'wrong') continue;
		const gabarit = document.createElement('template');
		gabarit.innerHTML = correctionRangHTML(o, inp.value, premiere).balisage;
		const bloc = gabarit.content.firstElementChild;
		if (!bloc) continue;
		if (ligne) ligne.append(bloc);
		else if (mark) mark.after(bloc);
		else continue;
		brancherPourquoi(bloc);
		premiere = false;
	}
}
