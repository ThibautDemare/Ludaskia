/* ============================================================
   Outils d'écriture partagés par les leçons CM1 de phrase (#759) : interrogative
   (`phrases-interrogative.ts`) et exclamative (`phrases-exclamative.ts`).

   Ils dérivent une phrase d'une autre selon une règle fixe (« Est-ce que » ou « Comme »
   placé devant une déclarative), si bien que la forme attendue se CALCULE depuis la phrase
   stockée au lieu d'être recopiée à la main. La règle ne vaut que pour les banques qui la
   respectent : une déclarative dont le premier mot est un pronom ou un déterminant (jamais
   un nom propre, que la minuscule initiale abîmerait), terminée par un point.

   Fonctions pures, sans effet de bord à l'import.
   ============================================================ */

/** Première lettre d'un mot qui commence par une voyelle (élision de « que »). Pas de
    « h » : un h aspiré n'élide pas, et les banques n'en ont pas besoin. */
const DEVANT_VOYELLE = /^[aeiouyéèêâ]/i;

/** La phrase sans sa ponctuation finale (« . », « ? » ou « ! ») ni l'espace qui la
    précède : « Quel grand garçon ! » → « Quel grand garçon ». */
export function sansPointFinal(phrase: string): string {
	return phrase.replace(/\s*[.?!]$/, '');
}

/** La phrase avec sa première lettre en minuscule (« Il aime » → « il aime »), pour la
    placer derrière un mot qui l'introduit. */
export function minusculeInitiale(phrase: string): string {
	return phrase.charAt(0).toLowerCase() + phrase.slice(1);
}

/** Un début en « que » (« Est-ce que », « Que ») suivi de la phrase, élidé devant une
    voyelle : « Est-ce que tu viens », « Est-ce qu'il vient », « Qu'il fait beau ». */
export function avecQue(debut: 'Est-ce que' | 'Que', suite: string): string {
	return DEVANT_VOYELLE.test(suite) ? `${debut.slice(0, -1)}'${suite}` : `${debut} ${suite}`;
}
