/* ============================================================
   Normalisation « texte affiché → texte parlé » (#42).
   Les énoncés sont écrits pour l'ŒIL (marqueur `@` du trou à remplir, signes
   d'opération `+ - × ÷ =`, balises de rendu) ; lus tels quels par la synthèse
   vocale, ils sonneraient faux ou muets. Cette couche, PURE et testable hors
   DOM, en produit une version pour l'OREILLE. Réutilisée par tout bouton
   « Écouter la consigne ». Voir docs/design-orthographe.md (§ Accessibilité).
   ============================================================ */
import { attribut, VIDE, type SafeHtml } from './html';
import { sansSeparateurMilliers } from './nombres';

// Signes d'opération entourés d'espaces (les énoncés calcul sont « 7 + 8 = @ »)
// → mots. On exige l'espacement pour ne pas toucher un tiret interne (« porte-clé »).
const OPERATEURS: [RegExp, string][] = [
	[/\s\+\s/g, ' plus '],
	[/\s[-−]\s/g, ' moins '],
	[/\s[×x*]\s/g, ' fois '],
	[/\s[÷/]\s/g, ' divisé par '],
	[/\s=\s/g, ' égale '],
];

// Unités lues en toutes lettres (un enfant dyscalculique a besoin de la
// verbalisation pleine ; « cm » épelé « cé-èm » n'est que du bruit). On ne
// substitue que des tokens NON ambigus précédés d'un espace : on évite les
// lettres seules « m », « c », « h », « L » qui se confondraient avec du texte.
const UNITES: [RegExp, string][] = [
	[/ €/g, ' euros'],
	[/\bcentim(?:è|e)tres?\b/gi, 'centimètres'], // garde-fou si déjà en toutes lettres
	[/ cm\b/g, ' centimètres'],
	[/ mm\b/g, ' millimètres'],
	[/ dm\b/g, ' décimètres'],
	[/ km\b/g, ' kilomètres'],
	[/ kg\b/g, ' kilogrammes'],
	[/ min\b/g, ' minutes'],
];

// Sigles de grammaire épelés (#757) : lus tels quels, « COD » devient « code » et « COI »
// le mot « coi » (muet). Majuscules exigées et mot entier : l'adjectif « coi », « CODE »
// ou « COIN » ne bougent pas.
const SIGLES: [RegExp, string][] = [
	[/(?<!\p{L})COD(?!\p{L})/gu, 'C O D'],
	[/(?<!\p{L})COI(?!\p{L})/gu, 'C O I'],
];

// Chiffres épelés pour la lecture des décimales (#246, nombres décimaux CM1).
const CHIFFRE_MOT = [
	'zéro',
	'un',
	'deux',
	'trois',
	'quatre',
	'cinq',
	'six',
	'sept',
	'huit',
	'neuf',
];

/* Décimaux (#246) : une VIRGULE ENTRE DEUX CHIFFRES est le séparateur décimal (jamais
   un séparateur de milliers, qui est une fine insécable U+202F). On la lit « virgule »
   PUIS on épelle la partie décimale CHIFFRE À CHIFFRE, pour qu'un moteur vocal
   n'« avale » pas le zéro médian (« 3,04 » → « trois virgule zéro quatre », et non
   « trois virgule quatre »). La partie entière reste lue comme un entier (seul le
   dernier de ses chiffres est capturé par `(\d)` puis réémis intact). La virgule
   d'énumération (« 3, puis 4 », suivie d'une espace) n'est jamais touchée : le motif
   exige chiffre-virgule-chiffre, sans espace. */
function epelerDecimales(t: string): string {
	return t.replace(
		// `(?!\d)` force `\d+` à capturer TOUTE la partie décimale (pas de repli qui
		// couperait « 50 » en « 5 »). `(?!\s*€)` laisse les MONTANTS en euros à leur
		// lecture native (« 1,50 € » → « 1,50 euros », pas « un virgule cinq zéro ») :
		// la monnaie CM1 (monnaie.ts) ne doit pas être épelée par ce moteur global.
		/(\d),(\d+)(?!\d)(?!\s*€)/g,
		(_m, ent: string, frac: string) =>
			`${ent} virgule ${[...frac].map((c) => CHIFFRE_MOT[Number(c)]).join(' ')}`,
	);
}

/* Parenthèses d'un CALCUL (#825) : tues, elles changeraient le calcul à l'oreille
   (« 6 × (4 + 3) » dit « 6 fois 4 plus 3 »). Elles sont donc dites, « ouvre la
   parenthèse … ferme la parenthèse », à deux conditions :
   1. leur contenu n'est QU'UN calcul : des nombres (entiers ou décimaux à virgule) séparés
      par des signes ENTOURÉS D'ESPACES, sans « = » ni lettre ;
   2. elles sont l'opérande d'un calcul : un signe les précède ou les suit (espaces permis).
   Une parenthèse de prose ne remplit pas les deux : « (deux étapes) », « un quart (1/4) »,
   « (20 ÷ 4 = 5) », ou le calcul en aparté « dans la centaine (345 + 29). » garde sa
   lecture. Appliqué AVANT l'épellation des décimales et la table OPERATEURS : le motif voit
   les nombres et les signes bruts, puis ceux du contenu sont traduits comme ailleurs. La
   fermeture n'avale pas l'espace qui la suit, pour qu'une virgule reste collée au mot. */
const NOMBRE_LU = String.raw`\d+(?:,\d+)?`;
const SIGNE_CALCUL = String.raw`[+\-−×÷]`;
const CONTENU_CALCUL = String.raw`${NOMBRE_LU}(?:\s+${SIGNE_CALCUL}\s+${NOMBRE_LU})+`;
const PARENTHESE_DE_CALCUL = new RegExp(
	String.raw`(?<=${SIGNE_CALCUL}\s*)\((${CONTENU_CALCUL})\)|\((${CONTENU_CALCUL})\)(?=\s*${SIGNE_CALCUL})`,
	'g',
);

function direParenthesesDeCalcul(t: string): string {
	return t.replace(
		PARENTHESE_DE_CALCUL,
		(_m, apresSigne: string | undefined, avantSigne: string | undefined) =>
			` ouvre la parenthèse ${apresSigne ?? avantSigne ?? ''} ferme la parenthèse`,
	);
}

/** Transforme un énoncé affiché en texte à lire à voix haute. */
export function texteParle(raw: string): string {
	if (!raw) return '';
	let t = raw
		.replace(/<[^>]*>/g, ' ') // une consigne peut contenir du HTML (gras…)
		// Les entités que `escapeHTML` sait produire, ramenées à leur caractère : sans ça, le
		// moteur vocal reçoit « &amp;amp; » et lit la suite de lettres au lieu du signe. Les
		// cinq, donc, et non les deux d'origine : ce jeu appariait l'ancienne version de
		// `escapeHTML`, et l'écart se serait vu au premier énoncé portant une des trois autres.
		// Ramener au caractère n'est pas le VERBALISER : seule la table OPERATEURS le fait, et
		// elle ne couvre pas `<`/`>` (un énoncé de comparaison affiché avec des chevrons serait
		// donc muet à l'écoute — limite connue, verrouillée dans tests/tts-text.test.ts).
		// `&amp;` en DERNIER, sinon « &amp;lt; » (une esperluette littérale suivie de « lt; »)
		// se décoderait deux fois et ressortirait en « < ».
		.replace(/&lt;/g, '<')
		.replace(/&gt;/g, '>')
		.replace(/&quot;/g, '"')
		.replace(/&#39;/g, "'")
		.replace(/&amp;/g, '&')
		.replace(/[·—–]/g, ' ') // séparateurs purement visuels (puce, tirets longs)
		.replace(/→/g, ' ') // flèche « devient » : muette (souvent suivie du trou)
		// Case d'une égalité à trous (#826) : « □ + 25 = 80 » se dit « combien plus 25 égale
		// 80 ». Sans règle, le moteur reçoit le caractère U+25A1 (« carré blanc », ou rien).
		.replace(/□/g, ' combien ')
		.replace(/@/g, ' '); // le trou à remplir : silence, pas « arobase »
	// Grands nombres (#240) : les classes sont RECOLLÉES avant de parler, sinon le moteur
	// vocal épelle les groupes au lieu de lire un entier. Règle partagée avec les régions
	// live (core/nombres.ts) : un seul endroit sait à quoi ressemble un séparateur de milliers.
	t = sansSeparateurMilliers(t); // avant le \s+ final
	t = direParenthesesDeCalcul(t); // avant les décimales et les opérateurs (voir plus haut)
	t = epelerDecimales(t); // épelle la partie décimale (après avoir collé les milliers)
	for (const [re, mot] of OPERATEURS) t = t.replace(re, mot);
	for (const [re, mot] of UNITES) t = t.replace(re, mot);
	for (const [re, mot] of SIGLES) t = t.replace(re, mot);
	return t.replace(/\s+/g, ' ').trim();
}

/** Attribut `data-tts` prêt à coller dans un template (vide si rien à lire) :
 *  l'élément de consigne le porte, le composant ui/consigne-tts greffe le bouton.
 *  L'échappement passe par `escapeHTML`, qui couvre désormais les guillemets : ce module
 *  gardait sa propre copie faute de quoi la valeur d'attribut se serait refermée. */
export function ttsAttr(raw: string): SafeHtml {
	const t = texteParle(raw);
	return t ? attribut('data-tts', t) : VIDE;
}
