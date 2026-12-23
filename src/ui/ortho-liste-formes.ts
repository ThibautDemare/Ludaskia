/* ============================================================
   Mode Orthographe — remplissage du panneau ✍️ d'une ligne de liste (#794).
   ------------------------------------------------------------
   Quand le parent OUVRE ✍️, les champs de formes vides reçoivent les formes connues du
   mot : banque du profil d'abord, dictionnaire sinon (`core/orthographe/formes-proposees`).
   C'est le seul moment où les formes sont cherchées (critère 12).

   Ce que le module garde d'une ligne :
   - la TENTATIVE : le mot pour lequel on a déjà cherché. Refermer puis rouvrir sans changer
     le mot ne remplit pas de nouveau ce que le parent a vidé (critère 9). Une ligne chargée
     qui a déjà des formes compte comme tentée. Un dictionnaire injoignable ne compte pas : la
     prochaine ouverture réessaie ;
   - les formes ÉCRITES par l'appli. Elles suivent le mot, comme le « comme dans » de #793 : un
     mot changé vide celles que le parent n'a pas retouchées, sans quoi « grands » partirait
     en banque sous « gland ». Ce vidage ne compte pas comme une modification du parent :
     enregistrer n'efface pas les formes que la banque a déjà pour le nouveau mot.

   Deux lignes en tête du panneau, jamais `aria-live` (l'annonce passe par `#orthoStatut`) :
   « plusieurs mots s'écrivent… » (critère 5) et « n formes ajoutées… : vérifie-les. », le
   signe visible du remplissage pour le parent qui ne lit pas l'annonce. Écartés (relecture
   a11y, cf. docs/architecture/ui.md) : les relier aux champs par `aria-describedby`, et
   marquer chaque champ rempli.
   ============================================================ */
import { formeNormalisee } from '../core/orthographe/store';
import { CASES_FORMES, type FormesAccord, type OrthoState } from '../core/orthographe/types';
import {
	annonceFormesAjoutees,
	champsARemplir,
	formesProposees,
	texteFormesAmbigues,
} from '../core/orthographe/formes-proposees';

/** Champ ✍️ d'une ligne, par case de `FormesAccord`. */
export const CLASSES_FORMES: Record<keyof FormesAccord, string> = {
	mascSing: 'ortho-f-ms',
	femSing: 'ortho-f-fs',
	mascPlur: 'ortho-f-mp',
	femPlur: 'ortho-f-fp',
};

export interface RemplissageFormes {
	/** Le parent vient d'OUVRIR le panneau : cherche et remplit, au plus une fois par mot. */
	ouvert(): Promise<void>;
	/** Le mot de la ligne a peut-être changé (frappe, collage) : les formes écrites par l'appli
	    et non retouchées partent, les deux lignes se cachent, la tentative est oubliée. */
	motModifie(): void;
	/** Des formes écrites par l'appli sont encore à l'écran, telles quelles : l'enregistrement
	    doit les écrire même si le parent n'a touché à rien (critère 3). */
	aDesFormesEcrites(): boolean;
}

function ligneInfo(classe: string): HTMLParagraphElement {
	const p = document.createElement('p');
	p.className = `ortho-hint ${classe}`;
	p.hidden = true;
	return p;
}

/** Branche le remplissage sur le panneau `panel` (qui contient déjà les quatre champs) de la
    ligne dont le mot est `mot`. Place les deux lignes d'information en tête du panneau.
    `dejaTente` : ligne chargée qui a déjà des formes. */
export function creerRemplissageFormes(
	state: OrthoState,
	ligne: { mot: HTMLInputElement; panel: HTMLElement },
	dejaTente: boolean,
	annoncer: (texte: string | null) => void,
): RemplissageFormes {
	const { mot, panel } = ligne;
	const ambigu = ligneInfo('ortho-formes-ambigu');
	const info = ligneInfo('ortho-formes-info');
	panel.prepend(ambigu, info);
	const champ = (k: keyof FormesAccord) =>
		panel.querySelector(`.${CLASSES_FORMES[k]}`) as HTMLInputElement;

	let tentePour: string | null = dejaTente ? formeNormalisee(mot.value) : null;
	let ecrites: FormesAccord = {};
	let seq = 0;

	const montrer = (el: HTMLElement, texte: string | null): void => {
		el.textContent = texte ?? '';
		el.hidden = texte === null;
	};

	return {
		async ouvert() {
			const valeur = mot.value.trim();
			const forme = formeNormalisee(valeur);
			if (!valeur || forme === tentePour) return;
			const n = ++seq;
			const r = await formesProposees(state, valeur);
			// Périmé (autre ouverture, mot changé), panneau refermé ou ligne retirée : rien.
			if (n !== seq || mot.value.trim() !== valeur || panel.hidden || !panel.isConnected) return;
			if (r.statut === 'inconnu') return;
			tentePour = forme;
			if (r.statut === 'ambigu') {
				montrer(info, null);
				montrer(ambigu, texteFormesAmbigues(valeur));
				annoncer(ambigu.textContent);
				return;
			}
			if (r.statut !== 'trouve') return;
			const actuelles: FormesAccord = {};
			for (const k of CASES_FORMES) actuelles[k] = champ(k).value;
			const proposees = champsARemplir(actuelles, r.formes);
			// Le champ où le parent a le focus n'est pas rempli : sa frappe s'ajouterait à la forme.
			const cles = CASES_FORMES.filter((k) => proposees[k] && champ(k) !== document.activeElement);
			for (const k of cles) {
				champ(k).value = proposees[k]!;
				ecrites[k] = proposees[k];
			}
			const texte = annonceFormesAjoutees(cles.length, r.source);
			montrer(info, texte);
			annoncer(texte);
		},
		motModifie() {
			if (tentePour === null || formeNormalisee(mot.value) === tentePour) return;
			seq++; // une recherche en vol pour l'ancien mot ne remplira rien
			for (const k of CASES_FORMES)
				if (ecrites[k] !== undefined && champ(k).value === ecrites[k]) champ(k).value = '';
			ecrites = {};
			tentePour = null;
			montrer(ambigu, null);
			montrer(info, null);
		},
		aDesFormesEcrites: () =>
			CASES_FORMES.some((k) => ecrites[k] !== undefined && champ(k).value === ecrites[k]),
	};
}
