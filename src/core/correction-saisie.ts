/* ============================================================
   Correction rédigée d'une saisie fausse (#758) — logique PURE (sans DOM).

   Choisit, parmi les phrases stockées sur l'exercice (`CorrectionSaisie`), celle à montrer
   après une réponse fausse : le texte CIBLÉ quand la saisie vaut une erreur prévue par la
   leçon, sinon le texte général. Seul point de lecture de `correction` : la fiche
   (`ui/session.ts`) et la révision (`ui/revision.ts`) l'appellent, rien ne relit les
   phrases à la main.

   La comparaison est NUMÉRIQUE (`parseNombreFr`, comme `checkNumerique`) : « 05 », « 5 »
   ou « 10 000 » écrit avec l'espace des milliers désignent la même réponse. Une saisie
   qui n'est pas un nombre ne peut donc viser aucune erreur prévue ; elle reçoit le texte
   général.
   ============================================================ */
import type { CorrectionSaisie } from './exercise';
import { nettoyerSaisieNombre, parseNombreFr, saisieEstNombre } from './nombres';

/** Texte à montrer après une réponse FAUSSE `saisie`, ou `undefined` s'il n'y a rien à
 *  dire : pas de correction sur l'exercice, ou champ laissé vide (on ne fait pas la leçon
 *  à qui n'a pas répondu). L'appelant ne l'invoque que sur une réponse comptée fausse :
 *  la fonction ignore la bonne réponse et ne la reconnaîtrait pas. */
export function texteCorrection(
	correction: CorrectionSaisie | undefined,
	saisie: string,
): string | undefined {
	if (!correction || nettoyerSaisieNombre(saisie) === '') return undefined;
	if (saisieEstNombre(saisie)) {
		const valeur = parseNombreFr(saisie);
		const ciblee = correction.ciblees?.find((c) => parseNombreFr(c.reponse) === valeur);
		if (ciblee) return ciblee.texte;
	}
	return correction.generale;
}
