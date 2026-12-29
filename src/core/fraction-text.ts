/* ============================================================
   Fractions — libellé verbal (#42) et rendu typographique empilé (#200).
   Module PUR (core) : pas d'accès DOM, renvoie des chaînes.

   Au CE2, la fraction s'écrit avec une BARRE HORIZONTALE (numérateur au-dessus,
   dénominateur en-dessous) — pas en ligne « 6/8 » (avis pedagogue-primaire :
   l'oblique se confond avec une division et n'est pas l'écriture du manuel). La
   donnée garde la clé plate « num/den » (réponse + comparaison QCM) ; `mathInline`
   transforme cette clé EN AFFICHAGE empilé au moment du rendu.
   ============================================================ */
import { brut, html, type SafeHtml } from './html';
import { lierNombresUnites, nombreEnMots } from './nombres';
import type { ChoiceView } from './exercise';
import { marquer } from './recette-fragment';

// Noms du dénominateur au SINGULIER : 2,3,4 sont spéciaux (demi/tiers/quart) ;
// au-delà, ordinal en « -ième ». Couvre les dénominateurs du périmètre CE2, plus
// le CENTIÈME (#247, fractions décimales : n/100) — même mot que decimaux.ts (#246) —, et
// le VINGT-CINQUIÈME, mauvaise réponse de « 0,25 = ? » (#756) : sans lui, le choix 1/25 se
// lisait « un 25ième ». 7 et 9 (#758) : la fraction d'une grandeur tire tous les
// dénominateurs de 2 à 10, et le repli « -ième » écrivait « 7ième ». Le repli général
// `${den}ième` reste faux pour tout autre dénominateur hors table (issue #764).
const NOM_DEN: Record<number, string> = {
	2: 'demi',
	3: 'tiers',
	4: 'quart',
	5: 'cinquième',
	6: 'sixième',
	7: 'septième',
	8: 'huitième',
	9: 'neuvième',
	10: 'dixième',
	12: 'douzième',
	25: 'vingt-cinquième',
	100: 'centième',
};

/** Nom du dénominateur (« demi », « tiers », « cinquième »…), au singulier ou au pluriel.
    « tiers » reste invariable, « quart » → « quarts », « cinquième » → « cinquièmes ». */
export function nomDenominateur(den: number, pluriel = false): string {
	const base = NOM_DEN[den] ?? `${den}ième`;
	if (!pluriel || base.endsWith('s')) return base;
	return `${base}s`;
}

/** Libellé parlé d'une fraction : « un demi », « trois quarts », « deux cinquièmes ».
    Le dénominateur prend la marque du pluriel quand le numérateur > 1 (« tiers »
    reste invariable, « quart » → « quarts », « cinquième » → « cinquièmes »). */
export function nomFraction(num: number, den: number): string {
	if (num === 1) return `un ${nomDenominateur(den)}`;
	return `${nombreEnMots(num)} ${nomDenominateur(den, true)}`;
}

/** Fraction empilée (barre horizontale) accessible : `role="img"` + `aria-label`
    verbal (« six huitièmes »), pour ne jamais faire lire « six slash huit ».
    Porte sa recette (#734) : une vue de choix faite d'une fraction voyage dans un
    lien partagé sous forme de deux nombres, pas de balisage. */
export function fractionInlineHTML(num: number, den: number): SafeHtml {
	return marquer(
		html`<span class="frac" role="img" aria-label="${nomFraction(num, den)}"><span class="frac-num">${num}</span><span class="frac-den">${den}</span></span>`,
		{ k: 'fraction', num, den },
	);
}

/** Remplace les fractions « num/den » d'un fragment par leur rendu empilé.
 *  Prend un `SafeHtml` (#614) : la fonction réinjecte du balisage au milieu de son
 *  entrée, elle ne peut donc travailler que sur du contenu déjà échappé. */
export function stackFractions(fragment: SafeHtml): SafeHtml {
	// Les groupes capturés ne sont que des chiffres, et le reste du fragment était
	// déjà sûr en entrant : rien à ré-échapper ici.
	return brut(
		fragment.balisage.replace(
			/(\d+)\/(\d+)/g,
			(_m, n: string, d: string) => fractionInlineHTML(Number(n), Number(d)).balisage,
		),
	);
}

/** Échappe un texte puis empile ses fractions (énoncés libres de QCM/fiche). Un nombre et
 *  son unité y restent liés (#758, `lierNombresUnites`), comme dans `enonceTexte`. */
export function mathInline(text: string): SafeHtml {
	return stackFractions(html`${lierNombresUnites(text)}`);
}

/** Vues riches de choix de QCM faits de notations « num/den » : chaque choix devient
    une fraction empilée (html) + son libellé parlé (label). Aligné par index sur les
    valeurs passées (qui restent la clé de comparaison du QCM). */
export function fractionChoiceViews(choices: string[]): ChoiceView[] {
	return choices.map((c) => {
		const [n, d] = c.split('/').map(Number);
		return { html: fractionInlineHTML(n, d), label: nomFraction(n, d) };
	});
}
