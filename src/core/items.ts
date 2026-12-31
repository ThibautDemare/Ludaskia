/* ============================================================
   Items {text, answer}  (@ = emplacement du champ de réponse)
   et fabrique de champs / grilles / fiches.
   ============================================================ */
import { normalizeText } from './utils';
import { attribut, brut, html, joindre, VIDE, type SafeHtml, drapeau } from './html';
import { ttsAttr, texteParle } from './tts-text';
import { stackFractions } from './fraction-text';
import {
	wrapGrandsNombres,
	parseNombreFr,
	formatReponseRevelee,
	memeSuiteDeNombres,
	lierNombresUnites,
	MOTIF_SYMBOLE_UNITE,
} from './nombres';
import { estSigneComparaison, paveSignesHTML } from './signes';
import { attendueItem, corrigeIntercalation, libelleChoix } from './erreur-representation';
import { normaliserRomain } from './chiffres-romains';
import type { OperationRang } from './changement-rang';
import {
	separateurSuite,
	type ChoiceView,
	type CorrectionSaisie,
	type ExerciceDeplacement,
} from './exercise';
import { REPONSES_OUI_NON } from './qcm-liste';
import { potencePapierHTML } from './division-papier';
import { papierDeplacementHTML } from './deplacement-papier';
import { separateurAvant } from './phrase';
import {
	dispositionMultiplicationCm1,
	lignesMultiplication,
	nomColonne,
	nomLigne,
	nomOperationCm1,
} from './posee-lignes';

/* Opération posée (#97) : décrite par ses opérandes et son opérateur ; le rendu
   (grille de colonnes, cellules de résultat, produits partiels) est calculé par
   posedGridHTML. `kind: 'posed'` est un item « conteneur » : renderItem le déploie
   en PLUSIEURS champs `.ans` (un par chiffre de résultat), corrigés indépendamment
   par verify(). Multiplicateur `b` à 2 chiffres → produits partiels.
   `variante: 'cm1'` (#800, multiplication seulement) : la disposition de la classe de CM1
   (une ligne par chiffre non nul du multiplicateur, zéros de décalage ÉCRITS par l'enfant,
   une rangée de retenues par ligne), cf. `dispositionPosee`. Absente : la grille CE2. */
export interface PosedSpec {
	op: '+' | '-' | 'x';
	a: number;
	b: number;
	variante?: 'cm1';
}

/* Phrase « à souligner » (#757) : ce que le PAPIER imprime d'un « clique sur le mot » dont
   l'exercice porte `papier: 'souligner'`. Voir `Item.souligner`. */
export interface ItemSouligner {
	/** Ce qu'il faut souligner, tel que la question le nomme (« le COD »). Le même texte
	    que le repli d'écran (« Recopie le COD : … ») : les deux faces demandent la même
	    chose. */
	quoi: string;
	/** La phrase, découpée comme dans l'exercice. */
	tokens: string[];
	/** Les mots à souligner : le corrigé les souligne, la feuille non. */
	cibleIndices: number[];
}

/* Liste à cocher (#802) repliée en item : ce que le PAPIER en imprime. Voir `Item.liste`. */
export interface ItemListe {
	/** Consigne de la liste sur papier (« Entoure les multiples de 3. Il peut y en avoir… »). */
	consigne: string;
	/** Tous les nombres de la liste, dans son ordre. */
	nombres: string[];
	/** Ceux à entourer : le corrigé les entoure. */
	aEntourer: string[];
	/** Corrigé écrit (« Multiples de 3 : 39, 87 et 51. »). */
	corrige: string;
}

export interface Item {
	text: string;
	answer: number | string;
	answers?: string[]; // formes équivalentes acceptées (exercices texte)
	kind?: 'num' | 'text' | 'posed' | 'heure'; // 'num' (calcul) ; 'text' (chaîne) ; 'posed' (grille) ; 'heure' (2 champs H h MM, #88)
	posed?: PosedSpec; // présent si kind === 'posed'
	figure?: SafeHtml; // fragment SVG (moteur core/figures.ts), affiché au-dessus de la question (#88)
	parle?: string; // texte LU à voix haute si l'énoncé est télégraphique (#42 ; cf. tts-text)
	// Intercaler (#240 CM1, #446 CE2) : la réponse n'est pas unique mais TOUTE valeur
	// strictement comprise entre deux bornes exclues [min, max] (« un nombre entre 450 et
	// 465 »). Présent ⇒ checkItemAnswer valide par appartenance à l'intervalle OUVERT ;
	// `answer` reste un exemple valide (révélation, mode tuiles). Absent ⇒ réponse unique.
	intervalle?: [number, number];
	// Réponse = une LISTE de mots à retrouver, DANS L'ORDRE (#436) : cible plurielle d'un
	// « clique sur le mot » rejouée en recopie (fiche / bilan), où la compétence évaluée est
	// de TROUVER les bons mots, pas de reproduire le connecteur qui les présente. Présent ⇒
	// `checkItemAnswer` accepte espaces, virgules et « et » indifféremment entre les mots
	// (cf. `memeListeDeMots`) ; `answer` garde la forme LISIBLE (« chien et gamelle »), seule
	// affichée/journalisée/imprimée. Absent ⇒ correction par égalité de chaîne, inchangée.
	motsAttendus?: string[];
	// Réponse = une SUITE D'ENTIERS, dans l'ORDRE (#753) : rangement de grands nombres rejoué
	// en recopie (fiche / bilan / séance partagée), posé par le catalogue quand la suite a un
	// nombre groupé par milliers. Même parti pris que `motsAttendus` : présent ⇒
	// `checkItemAnswer` lit la saisie nombre par nombre (`memeSuiteDeNombres`), « 12 345 »
	// comptant pour UN nombre, écrit avec ou sans l'espace des milliers ; `answer` garde la
	// forme LISIBLE (« 12 345 ; 12 346 »). Absent ⇒ correction par égalité de chaîne.
	nombresAttendus?: number[];
	// Réponse = une ÉCRITURE ROMAINE (#717), propagé depuis `champRomain` de l'exercice.
	// Même parti pris que `intervalle` et `motsAttendus` ci-dessus : la règle de correction
	// est portée par la DONNÉE de l'item, jamais devinée à la forme de la réponse (« DIX »
	// est une écriture romaine valide, et ce n'en est pourtant pas une dans une leçon de
	// français). Présent ⇒ `checkItemAnswer` replie la CASSE (arbitrage mainteneur : la
	// saisie est mise en majuscules à la frappe, mais la révision, le bilan et un collage
	// dans le champ atteignent la même réponse par d'autres chemins), `renderItem` rend un
	// champ `.ans-romain`, et `ui/session.ts` nomme la règle enfreinte après une erreur.
	saisieRomaine?: boolean;
	// Énoncé de DÉCOMPOSITION (« N = t1 + t2 + … »), propagé depuis `decomposition` de
	// l'exercice : `renderItem` le rend en termes insécables (`decompositionHTML`).
	decomposition?: boolean;
	// Égalité à trous (#826), propagée depuis `egalite` de l'exercice : le champ est dessiné
	// à la place de la case, ou sous l'égalité pour une lettre (`egaliteHTML`).
	egalite?: boolean;
	// Programme de calcul (#826), propagé depuis `programme` de l'exercice : le départ, les
	// étapes en liste numérotée, la question, puis le champ (`programmeHTML`).
	programme?: boolean;
	// Suite de nombres (#826, R4), propagée depuis `suite` de l'exercice : le dernier terme
	// et le champ dans un même bloc insécable (`suiteHTML`).
	suite?: boolean;
	// Clavier À VIRGULE exigé (#756), propagé depuis `champDecimal` de l'exercice : la
	// réponse peut être entière (25) sans que le clavier le souffle. Lu par `clavierDecimal`.
	saisieDecimale?: boolean;
	// Opération × / ÷ par 10 ou 100 (#756, crit. 14), propagée depuis l'exercice : après une
	// erreur, l'écran montre le tableau avant/après (`ui/changement-rang.ts`).
	changementRang?: OperationRang;
	// Correction rédigée d'une saisie fausse (#758), propagée depuis `correction` de
	// l'exercice : la fiche (`ui/session.ts`) et la révision l'affichent sous la réponse
	// révélée, via `texteCorrection` (core/correction-saisie.ts). Absent ⇒ révélation seule.
	correction?: CorrectionSaisie;
	// QCM (#289) : choix proposés. Sur PAPIER, des cases à cocher ; à l'ÉCRAN, hors runner
	// (fiche, bilan, séance partagée, révision d'erreurs), des boutons radio — sous la
	// question pour un QCM sans trou (#734), sous la phrase dont le trou affiche le choix
	// touché pour un QCM à trou (#777). Le runner QCM, lui, lit l'Exercise, pas l'Item.
	// `choicesView` (vue riche) est aligné par index sur `choices` (la valeur). Voir
	// genLessonItem et renderItem.
	choices?: string[];
	choicesView?: ChoiceView[];
	// Liste à cocher repliée (#802) : l'item a DEUX faces, chacune fidèle à son support.
	// À l'écran (bilan guidé, révision, séance partagée), pas de grille à cocher : UNE
	// question oui/non sur un nombre de la liste (`text`, `answer` « Oui »/« Non »), jouée
	// en boutons radio. Sur papier, la liste ENTIÈRE, à entourer, et son corrigé. Les choix
	// Oui/Non ne sont donc PAS dans `choices` : `choices` dit ce que le papier imprime
	// (#289, gate `impression-gate`), et le papier imprime les nombres. `renderItem` les
	// ajoute à l'écran seulement.
	liste?: ItemListe;
	// Phrase à souligner (#757, critère 3) : même parti pris que `liste`, DEUX faces. À
	// l'écran (bilan guidé, révision, séance partagée), le repli « Recopie <quoi> : « … » »
	// et son champ (`text`, `answer`), inchangé. Sur papier, « Souligne <quoi> : » puis la
	// phrase, sans champ ; le corrigé souligne les mots attendus par la FORME (`<u>`, un
	// trait qui reste sans feuille de style ni couleur). Posé par le catalogue depuis
	// l'exercice (`papier: 'souligner'`), jamais deviné.
	souligner?: ItemSouligner;
	_lesson?: string;
	// Journal d'erreurs (#391) : posé sur les cellules-CHIFFRES du RÉSULTAT d'une
	// opération posée. Permet à session.verify d'agréger les cellules d'une même grille
	// en UNE entrée d'erreur (l'opération et son résultat attendu) plutôt qu'une par
	// chiffre. `groupe` identifie la grille (chaîne stable, sérialisable pour la reprise).
	posedResult?: { groupe: string; operation: string; attendue: string; pos: number };
	// Journal d'erreurs d'une multiplication posée CM1 (#800, critère 7) : posé sur TOUTES
	// les cases à trouver de la grille (lignes et résultat). session.verify les regroupe par
	// `groupe` et en tire une entrée par ligne fausse (`journalMultiplication`) au lieu de
	// l'entrée unique du CE2. Les opérandes y sont parce que l'item d'une case ne les a pas.
	posedGrille?: { groupe: string; a: number; b: number };
	// Journal d'une multiplication posée CE2 (#808, critère 11) : posé sur les cases notées
	// HORS résultat (lignes intermédiaires). L'entrée reste unique par opération, mais une
	// ligne fausse ou vide sous un résultat juste la rend fausse (`analyserResultatPosee`).
	posedLigne?: { groupe: string };
	// Division posée (#801) : la potence, à l'écran (`ui/potence.ts`, montée par la révision et
	// les bilans, #816) comme sur PAPIER, vide sur la feuille et complète au corrigé
	// (`renderItem`, `potencePapierHTML`). `text` et `answer` n'en sont que le repli.
	division?: { dividende: number; diviseur: number };
	// Déplacement sur grille (#762) : la vraie grille à l'écran (`ui/deplacement-vue.ts`, montée
	// par le bilan partagé) comme sur PAPIER (`renderItem`, `papierDeplacementHTML`). `text` et
	// `answer` n'en sont que le repli (énoncé du journal, invariants du catalogue).
	deplacement?: { exercice: ExerciceDeplacement };
}

/* Un item est-il un QCM ? (source unique #289 : rendu PAPIER en cases à cocher dans
   renderItem, et consigne d'action « Coche… » de la fiche/du bloc de bilan). */
export const estItemQcm = (it: Item): boolean => !!(it.choices && it.choices.length);

/* Enveloppe d'affichage d'une figure SVG (#88), placée AVANT la question.
   Centralisé ici pour que tous les rendus (fiche, QCM, sprint, révision)
   affichent la figure de la même façon — appelée par renderItem et par les
   runners « une question à la fois ». Le fragment SVG n'est PAS échappé.
   `revelee` (corrigé imprimé, #826) : la figure montre ce qu'elle cachait jusqu'à la
   réponse (l'étape à trouver d'une suite de dessins, `.figure--revelee`, print.scss). Sans
   effet sur une figure qui ne cache rien. */
export function figureBlock(figure?: SafeHtml, revelee = false): SafeHtml {
	// On teste le BALISAGE : un fragment vide est un objet, donc truthy — sans ça une
	// `figure` vide produirait un conteneur vide au lieu de rien.
	if (!figure?.balisage) return VIDE;
	return revelee
		? html`<div class="figure figure--revelee">${figure}</div>`
		: html`<div class="figure">${figure}</div>`;
}

/* Énoncé d'un item, échappé puis enrichi : GRAS léger via `**…**` (#199 : question
   finale d'un problème), fractions « num/den » rendues empilées (#200, barre
   horizontale attendue au CE2) et grands nombres groupés enveloppés en .bignum
   (#240, numération « millions » : tabular-nums + nowrap + clamp, rendu identique
   partout). On échappe d'abord (sécurité), donc les balises injectées ensuite sont
   sûres. Les transformations sont disjointes (fractions = « n/m » ; grands nombres =
   classes séparées par U+202F, caractère introduit seulement par formatNombre) :
   sans effet de bord ailleurs. Un nombre et son unité y sont liés par une espace
   insécable (#758, `lierNombresUnites`) : « 10 € » ne se coupe plus en fin de ligne. */
export function enonceTexte(text: string): SafeHtml {
	return dessinerCasesInconnues(
		wrapGrandsNombres(stackFractions(gras(html`${lierNombresUnites(text)}`))),
	);
}

/* La case d'une égalité à trous (« □ », #826, arbitrage D4) dessinée en CSS partout où elle
   s'affiche : la police embarquée n'a pas le glyphe U+25A1, et le repli changeait de taille
   et de ligne de base d'un appareil à l'autre. Un cadre vide (`.case-inconnue`, bordure et
   jamais fond : un fond ne s'imprime pas) caché au lecteur d'écran, puis « case » pour lui
   seul — sans quoi il lisait « carré blanc ». Ne touche que le texte, jamais l'intérieur
   d'une balise (un attribut qui porterait « □ » reste intact). Le journal, lui, garde le
   caractère brut. */
const CASE_INCONNUE = html`<span class="case-inconnue" aria-hidden="true"></span><span class="sr-only">case</span>`;
export function dessinerCasesInconnues(texte: SafeHtml): SafeHtml {
	if (!texte.balisage.includes('□')) return texte;
	return brut(texte.balisage.replace(/□(?![^<>]*>)/g, () => CASE_INCONNUE.balisage));
}

/* Champ suivi de son unité (« Combien te reste-t-il ? @ € », « 3 m = @ cm ») : les lignes
   d'item (`.op`, `.conj-op`, `.bop`, `.rev-q`…) sont des rangées flex à retour à la ligne, où
   le champ et le texte qui le suit sont deux éléments distincts. Une insécable n'y suffit
   pas : le flex passe à la ligne ENTRE les éléments, et laissait « ___ » d'un côté, « € » de
   l'autre (bilan imprimé, #758) ; au corrigé, la réponse écrite se détachait de même de son
   unité. Le champ (marque ✓/✗ comprise) et l'unité sont donc posés dans UN élément
   `.champ-unite` (inline-flex, nowrap, `sheets.scss`).
   Règle générique (E3 de #826) : un champ suivi du DERNIER MOT de l'énoncé (« … ? @ formes »)
   est posé avec lui de la même façon, comme une unité, sans que ce mot entre dans la liste
   des symboles d'unité (`SYMBOLES_UNITE`, dont dépendent les règles d'insécable). Un mot suivi
   d'une ponctuation ou d'une suite (« Il monte @ l'échelle. ») ne compte pas. Sinon, le
   champ est posé tel quel, comme `poserAuTrou`. */
const CHAMP_PUIS_UNITE = new RegExp(`@[ \\u00A0]+(${MOTIF_SYMBOLE_UNITE})`, 'u');
const CHAMP_PUIS_MOT_FINAL = /@[ \u00A0]+(\p{L}+)$/u;
/** Le `@` et ce que `motif` a lu après lui remplacés par `bloc`. */
const poserBloc = (texte: SafeHtml, motif: RegExp, bloc: SafeHtml): SafeHtml =>
	poserAuTrou(brut(texte.balisage.replace(motif, '@')), '@', bloc);
export function poserChamp(texte: SafeHtml, champ: SafeHtml): SafeHtml {
	const unite = CHAMP_PUIS_UNITE.exec(texte.balisage);
	if (unite)
		return poserBloc(
			texte,
			CHAMP_PUIS_UNITE,
			html`<span class="champ-unite">${champ}<span class="champ-unite-symbole">${unite[1]}</span></span>`,
		);
	const mot = CHAMP_PUIS_MOT_FINAL.exec(texte.balisage);
	if (mot)
		return poserBloc(
			texte,
			CHAMP_PUIS_MOT_FINAL,
			html`<span class="champ-unite">${champ}<span class="champ-unite-mot">${mot[1]}</span></span>`,
		);
	return poserAuTrou(texte, '@', champ);
}

/* Énoncé d'ÉCRAN posé dans un conteneur flex (`.sprint-q` du runner QCM, `.rev-q` de la
   révision et `.bp-enonce` du bilan guidé, en QCM comme en saisie), `champ` posé à son `@`
   (#757). Dès que le texte porte du gras (`**…**`, que `gras` rend en `<strong>`), le tout
   est enveloppé dans UN `<span class="enonce-bloc">`. Sans enveloppe, le flex fait du texte
   avant le gras, du gras et de la suite trois blocs qui passent à la ligne chacun de leur
   côté ; avec, le champ suit le texte. Sans gras, le HTML est exactement celui de
   `poserAuTrou(enonceTexte(…))`.
   Le test lit le TEXTE avec le motif même de `gras` (`MOTIF_GRAS`) : un champ qui
   contiendrait du gras ne déclenche rien. Écran seulement : le papier garde `enonceTexte`
   nu, son rendu ne bouge pas. Seule exception au « HTML inchangé » : un champ suivi de son
   unité est posé avec elle dans `.champ-unite` (#758, `poserChamp`), comme sur la fiche. */
export function enonceEcranHTML(text: string, champ: SafeHtml): SafeHtml {
	const pose = poserChamp(enonceTexte(text), champ);
	return text.search(MOTIF_GRAS) >= 0 ? html`<span class="enonce-bloc">${pose}</span>` : pose;
}

/* GRAS léger `**…**` posé APRÈS échappement : les `**` de l'énoncé sont intacts (ils
   n'ont rien à échapper), et le `<strong>` injecté encadre du contenu déjà sûr. */
const MOTIF_GRAS = /\*\*(.+?)\*\*/g;
const gras = (fragment: SafeHtml): SafeHtml =>
	brut(fragment.balisage.replace(MOTIF_GRAS, '<strong>$1</strong>'));

/* Un bouton-choix de QCM (#200), partagé par le runner leçon et le sprint.
   `value` est la VALEUR comparée (rendue échappée par défaut) ; si une `view` riche
   est fournie, on rend son HTML/SVG de confiance avec un `aria-label` verbal (le
   lecteur d'écran lit le libellé, jamais le balisage ni « num slash den »). */
export function choiceButtonHTML(value: string, index: number, view?: ChoiceView): SafeHtml {
	const inner = view ? view.html : value;
	const aria = view ? html` aria-label="${view.label}"` : VIDE;
	return html`<button class="sprint-choice" data-i="${index}"${aria}>${inner}</button>`;
}

/* L'intervalle OUVERT ]min ; max[ admet-il PLUSIEURS réponses au sens du LANGAGE, c.-à-d.
   au moins TROIS entiers (écart ≥ 4) ? (#446)
   Seuil volontairement plus haut que « la réponse n'est pas unique » : « plusieurs réponses
   possibles » (suffixe de consigne) et « d'autres nombres » (correction en mode tuiles) sont
   des PLURIELS — impropres pour deux valeurs, carrément faux pour une. Source unique partagée
   par la DONNÉE (Fact.plusieurs, data/maths/numeration.ts) et les ÉCRANS de correction, pour
   qu'ils ne se contredisent jamais. À ne pas confondre avec la simple PRÉSENCE de `intervalle`
   (= la correction se fait par appartenance), qui suffit aux tournures indéfinies du type
   « une réponse possible était X ». */
export function intervalleAPlusieursReponses([min, max]: [number, number]): boolean {
	return max - min >= 4;
}

/* Le champ de cet item ouvre-t-il le clavier À VIRGULE (#756, arbitrage 6) ? Oui quand la
   réponse s'écrit avec une virgule, et quand l'item le demande (`saisieDecimale`) alors
   que sa réponse est entière : le clavier ne doit pas souffler « le résultat est entier ».
   Seule source du choix pour la fiche, le bilan guidé, la révision et le sprint. */
export function clavierDecimal(it: Item): boolean {
	if (it.saisieDecimale) return true;
	if (typeof it.answer === 'number') return !Number.isInteger(it.answer);
	return it.answer.includes(',');
}

/* La réponse de cet item se corrige-t-elle NUMÉRIQUEMENT ? Lecture unique du `kind`,
   partagée par `checkItemAnswer` (quelle branche de comparaison) et par les runners
   (faut-il refuser une saisie qui n'est pas un nombre — cf. `saisieEstNombre`). Les deux
   DOIVENT rester d'accord : refuser une saisie sur un item corrigé en TEXTE interdirait
   des réponses parfaitement valides (« dix », « 10 h 15 », « < »). D'où la fonction
   commune plutôt que deux tests jumeaux qui divergeraient au premier `kind` ajouté.
   L'intervalle (#446) l'emporte sur le `kind` : la règle est portée par la DONNÉE.

   ⚠ Ne dit PAS d'où vient le `kind`. Celui-ci est décidé en amont, à la construction de
   l'item (`genLessonItem` → `answerEstNumerique`), selon un critère qui DIVERGE de
   `saisieEstNombre` : il ne neutralise pas les séparateurs de milliers, donc une réponse
   stockée groupée (« 1 002 050 ») produit un item `text`, corrigé par égalité de chaîne.
   Inerte sur le contenu actuel, mais à ne pas oublier avant d'ajouter une leçon dont la
   réponse est mise en forme (constat de l'auteur des tests, cf. tests/saisie-numerique). */
export function itemEstNumerique(it: Item): boolean {
	return !!it.intervalle || (it.kind !== 'text' && it.kind !== 'heure');
}

/* La saisie énonce-t-elle EXACTEMENT la liste de mots attendue, dans l'ORDRE (#436) ?
   Le connecteur de présentation est ignoré : espaces, virgules, points-virgules et « et »
   sont interchangeables (« chien et gamelle » = « chien gamelle » = « chien, gamelle »).
   L'ordre, lui, reste exigé (celui de la phrase).

   « et » n'est retiré que si son retrait est NÉCESSAIRE pour aligner les longueurs : une
   liste de mots attendue qui contiendrait « et » se compare d'abord telle quelle, donc
   reste corrigible.

   EXCEPTION DE CASSE, volontaire et bornée à ce chemin (ne pas la « corriger ») : la
   comparaison replie la casse, alors que le reste du moteur (`normalizeText`) l'exige.
   Raison : les mots recopiés sont PRÉLEVÉS DANS UNE PHRASE, et le premier y porte la
   majuscule de début de phrase (« Le et sa » pour les déterminants de « Le chien mange sa
   gamelle. ») — une majuscule qui relève de la phrase source, pas de la compétence
   évaluée, laquelle est de TROUVER les bons mots. Accents et apostrophes restent exigés
   comme partout : c'est bien la casse seule qu'on relâche, et seulement ici. L'affichage
   (réponse révélée, corrigé imprimé, journal encadrant) garde la forme de la phrase. */
export function memeListeDeMots(raw: string, mots: string[]): boolean {
	const pliee = (s: string) => normalizeText(s).toLocaleLowerCase('fr');
	const attendus = mots.map(pliee);
	const decoupe = pliee(raw)
		.split(/[\s,;]+/)
		.filter(Boolean);
	const identique = (liste: string[]) =>
		liste.length === attendus.length && liste.every((m, i) => m === attendus[i]);
	return identique(decoupe) || identique(decoupe.filter((m) => m !== 'et'));
}

/* Vérifie la réponse saisie pour un item, selon son type.
   - texte : normalizeText (trim + espaces internes réduits + NFC), accents/apostrophes
     exigés (formes alternatives via answers)
   - liste de mots (#436) : mêmes mots dans l'ordre, connecteur libre (`memeListeDeMots`)
   - calcul : comparaison numérique (virgule tolérée comme séparateur décimal) */
export function checkItemAnswer(it: Item, raw: string): boolean {
	// Intercaler par intervalle OUVERT (#240 CM1, #446 CE2) : toute valeur strictement
	// entre les bornes exclues. Même tolérance de saisie que la comparaison numérique
	// (parseNombreFr : virgule décimale, séparateurs de milliers).
	// Testé AVANT le `kind` : la règle est portée par la DONNÉE (présence des bornes), pas par
	// la matière ni par le type de champ. Sans ça, un item à intervalle rendu en `kind: 'text'`
	// — ce que produit `genLessonItem` pour toute leçon NON mathématique — serait corrigé par
	// égalité de chaîne, donc n'accepterait que la valeur-exemple, pendant que la correction
	// affichée, elle, annoncerait la bande. Inerte pour le contenu actuel (les intercalations
	// existantes sont `kind: 'num'`, qui n'entrait déjà pas dans la branche texte).
	if (it.intervalle) {
		const v = parseNombreFr(raw);
		if (Number.isNaN(v)) return false;
		const [min, max] = it.intervalle;
		return v > min && v < max;
	}
	// Liste de mots (#436) : même parti pris que `intervalle` juste au-dessus — la règle de
	// correction est portée par la DONNÉE de l'item, pas par le `kind` ni par la matière.
	if (it.motsAttendus) return memeListeDeMots(raw, it.motsAttendus);
	// Suite de grands nombres (#753, critère 9) : même parti pris, règle portée par l'item.
	if (it.nombresAttendus) return memeSuiteDeNombres(raw, it.nombresAttendus);
	// Écriture romaine (#717) : comparaison à la forme canonique STOCKÉE, jamais un décodage
	// de la saisie (qui accepterait `IIII` pour 4). Seule la casse est repliée — la saisie est
	// déjà forcée en majuscules à la frappe, mais la révision, le bilan et un collage dans le
	// champ atteignent la même réponse par d'autres chemins, où une minuscule compterait faux.
	if (it.saisieRomaine) return normaliserRomain(raw) === normaliserRomain(String(it.answer));
	// 'heure' (#88) : saisie en 2 champs, déjà fusionnée en « H h MM » par l'appelant
	// (session.verify) ; on la compare comme du texte (forme canonique + variantes).
	if (!itemEstNumerique(it)) {
		const v = normalizeText(raw);
		if (v === normalizeText(String(it.answer))) return true;
		return (it.answers ?? []).some((a) => normalizeText(a) === v);
	}
	// Comparaison numérique tolérante (via parseNombreFr) appliquée SYMÉTRIQUEMENT à la
	// saisie ET à la réponse stockée : neutralise les séparateurs de milliers d'un grand
	// nombre recopié (« 1 002 050 », #240) et accepte la virgule décimale des deux côtés —
	// une réponse stockée en virgule (« 4,56 », conversions décimales #248) se valide, et
	// « 4,50 » == « 4,5 » découle de l'égalité numérique.
	return parseNombreFr(raw) === parseNombreFr(String(it.answer));
}

export function add(a: number, b: number): Item {
	return { text: `${a} + ${b} = @`, answer: a + b };
}
export function sub(a: number, b: number): Item {
	return { text: `${a} - ${b} = @`, answer: a - b };
}
export function mul(a: number, b: number): Item {
	return { text: `${a} × ${b} = @`, answer: a * b };
}
export function div(a: number, b: number): Item {
	// Division EXACTE (quotient entier) du calcul mental : l'appelant garantit que
	// `a` est un multiple de `b` (jamais de reste ni de virgule au CM1, cf. ÷10/÷100).
	return { text: `${a} ÷ ${b} = @`, answer: a / b };
}
export function dbl(n: number): Item {
	return { text: `double de ${n} = @`, answer: 2 * n };
}
export function half(n: number): Item {
	// « La moitié de » (article) : aligné sur la leçon « Division par le sens » (#104).
	return { text: `La moitié de ${n} = @`, answer: n / 2 };
}
export function comp(a: number, total: number): Item {
	return { text: `${a} + @ = ${total}`, answer: total - a };
}
export function facteur(a: number, total: number): Item {
	return { text: `${a} × @ = ${total}`, answer: total / a };
}

/* Contexte de rendu (#352) : regroupe l'état AUTREFOIS porté par des variables de
   module (compteur d'id, table id→Item, leçon courante, modes impression/corrigé).
   Il est passé EXPLICITEMENT aux fonctions de rendu (renderItem, gridHTML,
   posedGridHTML) — plus d'état global implicite, donc plus de fuite entre tests ni
   de chemins d'écriture parallèles. Chaque rendu possède le sien : buildPrintableDOM
   crée un contexte d'impression frais, le lancement d'une session interactive crée
   le sien (conservé côté UI pour la correction/reprise). */
export interface RenderContext {
	// Prochain id de champ (« a0 », « a1 »…), incrémenté par nextInputId au fil du rendu.
	counter: number;
	// Items {text, answer} rendus, par id de champ : sert à corriger la saisie (scoring)
	// et à reconstruire « mes erreurs » en révision. Rempli pendant le rendu.
	items: Record<string, Item>;
	// Leçon en cours de rendu (attribut data-lesson des champs, agrégat de stats par
	// leçon), ou null si les champs ne sont rattachés à aucune leçon.
	lessonId: string | null;
	// Mode IMPRESSION (#289) : QCM rendus en cases à cocher, zone-réponse garantie pour
	// tout item. À l'écran (false), sprint et bilan interactif sont inchangés.
	printMode: boolean;
	// Mode CORRIGÉ (#41) : sous-mode d'impression qui RÉVÈLE les réponses (ligne remplie,
	// case cochée ☑, cellules posées complétées). N'a d'effet que si printMode est actif.
	corrigeMode: boolean;
}

/* Crée un contexte de rendu neuf. Sans argument : session interactive à l'écran
   (compteur à 0, table vide, hors impression). `init` surcharge à la création
   (ex. { printMode: true } pour l'impression, { items, counter } pour une reprise). */
export function createRenderContext(init: Partial<RenderContext> = {}): RenderContext {
	return { counter: 0, items: {}, lessonId: null, printMode: false, corrigeMode: false, ...init };
}

// Id de champ unique dans le contexte (« a0 », « a1 »…).
export const nextInputId = (ctx: RenderContext) => 'a' + ctx.counter++;
// Attribut data-lesson, ou rien si le champ n'est rattaché à aucune leçon.
export const lessonAttr = (ctx: RenderContext): SafeHtml =>
	ctx.lessonId != null ? attribut('data-lesson', ctx.lessonId) : VIDE;

/* Nom accessible d'un champ de réponse (#577). Sans lui, un lecteur d'écran annonce
   « zone de saisie » — six fois de suite sur une fiche de conjugaison, sans jamais dire
   de quelle personne il s'agit : la leçon devient inutilisable sans la vue. L'énoncé qui
   entoure le champ EST son libellé visuel ; il ne manquait que le lien programmatique.

   On dérive ce nom de `texteParle` (« comment cet énoncé se lit à voix haute ») plutôt
   que d'écrire un libellé à la main par leçon : elle sait déjà taire le `@`, verbaliser
   opérateurs et unités, et honore `parle` pour les énoncés télégraphiques
   (« être · présent — je @ » → « être présent je »). Un libellé par leçon serait à
   réécrire à chaque leçon ajoutée et divergerait, à terme, de ce que dit le bouton
   « Écouter » — deux versions du même énoncé qui se contredisent.

   Repli « réponse » si l'énoncé ne donne rien à lire (item à figure seule) : un nom
   générique reste préférable à l'absence de nom, qu'axe classe `critical`. */
export function nomChampReponse(it: Item): string {
	return texteItemParle(it) || 'réponse';
}

/** Marqueur du trou dans le NOM d'un groupe de choix de QCM à trou (#777). */
export const MARQUE_TROU = '(trou)';

/** Trou d'un QCM à `@` à l'ÉCRAN (#799, relecture accessibilité) : le repère VISUEL de
    l'appelant (« ? », cadre pointillé…), caché au lecteur d'écran, puis « (trou) » pour
    lui seul. Sans ça, il lisait « pi point d'interrogation on », ou rien du tout. Les
    espaces du marqueur détachent « (trou) » des lettres collées (« pi (trou) on »).
    Le marqueur porte `.trou-lu` : un écran qui REMPLIT le trou après la réponse
    (ponctuation, #204) le retire alors, le signe posé se lisant de lui-même. */
export function trouAnnonceHTML(visuel: SafeHtml): SafeHtml {
	return html`${visuel}<span class="sr-only trou-lu"> ${MARQUE_TROU} </span>`;
}

/** Nom du groupe de choix d'un QCM À TROU (#777, relecture accessibilité) : l'ÉNONCÉ, dont
    chaque `@` devient « (trou) ». Qui n'entend que ce nom sait la phrase ET où va le mot.

    On part de `text` et JAMAIS de `parle` : `parle` vide rend l'item muet à l'écoute
    (accords, homophones — l'oral trahirait la réponse), et ailleurs il n'est qu'une
    consigne (« Choisis le bon mot… ») qui ne dit pas la phrase. `nomChampReponse`, qui
    s'en sert, donnait donc « réponse » ou la consigne seule, et taisait le trou.
    Un mot en GRAS est souvent LE mot visé (« le contraire du mot en gras ») : il est dit
    entre guillemets, « tirer », plutôt que fondu dans la phrase, où l'oreille ne le
    retrouverait plus. Guillemets à espaces ordinaires, comme partout dans `src/`.
    Les autres marques visuelles partent : la flèche « devient » et les séparateurs
    (·, —, –), muets comme à l'écoute (`texteParle`). Le marqueur se détache d'un mot ou
    d'un guillemet qu'il touche (« lo (trou) gue ») ; contre une ponctuation, il reste collé.
    Sans `@`, rend l'énoncé ainsi nettoyé : le parcours de bilan nomme de même le groupe
    de choix d'un QCM sans trou. Vide si l'énoncé l'est (question à figure seule). */
export function legendeQcmTrou(it: Item): string {
	const t = it.text
		.replace(/\*\*(.+?)\*\*/g, '« $1 »')
		.replace(/\*\*/g, '')
		.replace(/[·—–→]/g, ' ')
		.replace(/\s+/g, ' ');
	const detache = (c: string | undefined): boolean => !!c && /[\p{L}\p{N}«»]/u.test(c);
	return t
		.replace(/@/g, (_m, i: number) => {
			const avant = detache(t[i - 1]) ? ' ' : '';
			const apres = detache(t[i + 1]) ? ' ' : '';
			return `${avant}${MARQUE_TROU}${apres}`;
		})
		.replace(/\s+/g, ' ')
		.trim();
}

/* Ce qu'un item DONNE À LIRE à voix haute, en un seul endroit (#630). `parle` prime
   sur `text` : il porte la version pour l'oreille d'un énoncé télégraphique, et sa
   valeur VIDE est un choix — les leçons d'homophones s'en servent pour rester muettes,
   l'oral trahirait la réponse. `?? ` et non `||` : c'est justement la chaîne vide qu'il
   faut respecter. Le sprint s'en sert pour décider s'il greffe un bouton « Écouter »,
   `nomChampReponse` pour nommer le champ de saisie ; les deux doivent dire la même
   chose du même énoncé. */
export function texteItemParle(it: Item): string {
	return texteParle(it.parle ?? it.text);
}

/* Attribut `aria-label` prêt à coller sur un champ de réponse. `role` précise le FORMAT
   attendu quand le champ n'accepte pas n'importe quelle réponse (un signe, un chiffre
   unique) — utile à qui ne voit ni le pavé de signes ni la fraction empilée. Il vient
   APRÈS l'énoncé : c'est l'énoncé qui distingue ce champ de ses voisins, et un lecteur
   d'écran annonce le début du nom en premier. */
export const ariaChamp = (it: Item, role?: string): SafeHtml =>
	attribut('aria-label', role ? `${nomChampReponse(it)} — ${role}` : nomChampReponse(it));

/* FORMAT attendu dans le champ de réponse d'un item, à passer en `role` à `ariaChamp` — ou
   `undefined` pour une réponse ordinaire. Sans lui, rien ne dit à qui ne voit pas l'écran
   qu'on attend un signe (le pavé de signes) ou des lettres romaines plutôt qu'un nombre.
   UNE seule source pour la fiche (`renderItem`) et la saisie de révision (#503) : la règle
   recopiée de chaque côté avait déjà divergé, la révision ne nommant aucun format. Le signe
   prime, comme dans le rendu de la fiche. */
export function formatChampReponse(it: Item): string | undefined {
	if (it.kind !== 'text') return undefined;
	if (estSigneComparaison(it.answer)) return 'signe de comparaison';
	if (it.saisieRomaine) return 'en chiffres romains';
	return undefined;
}

/* Rend un fragment en rattachant ses champs à `lessonId` (attribut data-lesson), puis
   détache — sans toucher au compteur d'id ni à la table `items`, qui persistent pour
   garder des ids uniques dans un document multi-bloc. Centralise le motif tag→rendu→
   détache partagé par les bilans et les fiches (#352) ; le try/finally garantit le
   détachement même si le rendu lève. */
export function withLessonId<T>(ctx: RenderContext, lessonId: string, render: () => T): T {
	ctx.lessonId = lessonId;
	try {
		return render();
	} finally {
		ctx.lessonId = null;
	}
}

/* Attributs des champs de réponse TEXTE (conjugaison, etc.) — issues #67/#123/#139.
   Sur tablette, la barre de suggestions prédictive des claviers (Gboard, Samsung,
   iOS…) ignore autocomplete/autocorrect/spellcheck et « souffle » la bonne forme.
   Parade : on rend le champ en `type="password"` (aucun clavier ne propose de
   suggestion sur un password), MAIS on le démasque en `type="text"` dès l'insertion
   via `data-unmask` (cf. `ui/anti-suggestion.ts`). Né password puis basculé en texte
   AVANT tout focus, Android le traite en « mot de passe visible » (textVisiblePassword) :
   le texte saisi reste lisible ET le clavier ne propose toujours pas de suggestions.
   (`-webkit-text-security: none` ne démasque PAS un vrai password — vérifié Chrome/FF.)
   N'affecte QUE le texte ; la saisie numérique du calcul garde `type` texte +
   `inputmode="numeric"`. La valeur saisie (`input.value`) demeure le texte tapé →
   correction (`checkItemAnswer`) inchangée. */
export const TEXT_ANSWER_INPUT_ATTRS = brut(
	// Littéral constant : aucune donnée n'y est interpolée, rien à échapper.
	'type="password" data-unmask autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false"',
);

/* Rendu PAPIER d'un QCM (#289) : la question, puis chaque choix précédé d'une case à
   cocher ☐. Le libellé est le texte échappé, ou la vue riche `choicesView` de confiance
   (fraction empilée, terminaison surlignée, image de symétrie), alignée par index. La
   consigne d'action « Coche… » est portée par la fiche / le bloc de bilan, pas répétée
   ici. Réservé à l'impression : à l'écran, le QCM se joue en boutons radio
   (`qcmChoixHTML`, `qcmTrouHTML`) ou dans son runner. */
function qcmCheckboxHTML(it: Item, ctx: RenderContext): SafeHtml {
	const answer = String(it.answer);
	const lis = joindre(
		(it.choices ?? []).map((c, i) => {
			const view = it.choicesView?.[i];
			const label = view ? view.html : c;
			const aria = view ? attribut('aria-label', view.label) : VIDE;
			// Corrigé (#41) : la case du bon choix est cochée ☑ et le libellé mis en gras
			// (le ✓ ET la graisse — deux indices, pas la couleur seule). `answer` est
			// toujours l'une des valeurs de `choices` (par construction du générateur).
			const correct = ctx.corrigeMode && c === answer;
			const liCls = correct ? 'qcm-print-choice qcm-print-choice--correct' : 'qcm-print-choice';
			const boxCls = correct ? 'qcm-print-box qcm-print-box--checked' : 'qcm-print-box';
			return html`<li class="${liCls}"><span class="${boxCls}" aria-hidden="true"></span><span class="qcm-print-label"${aria}>${label}</span></li>`;
		}),
	);
	// Le `@` (emplacement de la réponse dans les QCM à trou : homophones, m/b/p…) ne doit
	// pas s'imprimer tel quel — incompris d'un enfant. On le rend par un rectangle vide
	// qui matérialise « le mot/la lettre va ici » (#41 suivi de #289).
	// Au CORRIGÉ (#799), le trou est REMPLI par la réponse, en gras : l'adulte lit le mot
	// entier (« pigeon », « pinceau »), pas seulement une case cochée sous un rectangle
	// vide qu'il devrait recomposer de tête. Commun à tous les QCM à trou. La réponse s'y
	// écrit comme sur sa case (vue riche s'il y en a une : fraction empilée…), sous la
	// classe des réponses révélées (`.ans-corrige`, comme un champ texte au corrigé) :
	// c'est du CONTENU de réponse, que les gates d'impression lisent comme tel.
	const vueReponse = it.choicesView?.[(it.choices ?? []).indexOf(answer)];
	const trou = ctx.corrigeMode
		? html`<strong class="ans-corrige cloze-filled">${vueReponse ? vueReponse.html : answer}</strong>`
		: html`<span class="cloze-box" aria-hidden="true"></span>`;
	const question = poserAuTrou(enonceTexte(it.text), '@', trou);
	return html`${figureBlock(it.figure, ctx.corrigeMode)}<p class="qcm-print-q">${question}</p><ul class="qcm-print-choices">${lis}</ul>`;
}

/* Remplace l'emplacement de réponse (`@`, ou le motif d'une fraction à trou) d'un
   énoncé DÉJÀ rendu par le fragment du champ. Un des quatre motifs « échappe puis
   réinjecte du brut » que #614 devait retyper : les deux côtés sont des `SafeHtml`,
   donc plus rien ne se glisse au milieu sans être passé par le gabarit. Le
   remplacement est une FONCTION, pour que les `$&` / `$1` d'un champ ne soient pas
   réinterprétés par `String.replace`. */
export const poserAuTrou = (texte: SafeHtml, motif: string | RegExp, champ: SafeHtml): SafeHtml =>
	brut(texte.balisage.replace(motif, () => champ.balisage));

/** Le champ de cet item attend-il un GRAND NOMBRE (≥ 10 000), à saisir groupé ?
 *
 *  Règle unique des trois écrans qui font taper une réponse numérique : la fiche (champ
 *  `.ans-grand`), la révision (`#revInput`) et le bilan guidé (`#bpInput`), ces deux-là
 *  par la classe `.saisie-groupee`. Les deux classes branchent l'écho groupé à la frappe
 *  (`ui/grand-nombre-echo.ts`, #327) et un champ assez large pour « 9 999 999 ». Retour
 *  terrain (nov. 2026) : seule la fiche en profitait, et un « 1400000 » tapé en révision
 *  débordait d'un champ de 130 px, sans séparateur pour se relire.
 *
 *  Pas de champ TEXTE (signe, heure…), donc pas de `kind: 'text'` ; `parseNombreFr` (et non
 *  `Number` brut) pour lire une réponse stockée en virgule (« 12345,67 »). */
export function saisieGroupee(it: Item): boolean {
	if (it.kind === 'text' || it.kind === 'heure') return false;
	const valeur = parseNombreFr(String(it.answer));
	return Number.isFinite(valeur) && Math.abs(valeur) >= 10000;
}

/** Énoncé de DÉCOMPOSITION rendu terme par terme (retour terrain, novembre 2026).
 *
 *  Rendu d'un bloc, « 60 677 = 6 × 10 000 + 0 × 1000 + @ × 100 + … » tombait dans la
 *  ligne flex de l'item (`.conj-op`, `flex-wrap`) : chaque morceau de texte, chaque
 *  `.bignum` et le champ y devenaient des éléments flex distincts, qui passaient à la
 *  ligne chacun pour soi. On lisait « + 6 × » en fin de ligne et « 10 000 » au début de
 *  la suivante, soit exactement la structure « chiffre × valeur » que l'exercice
 *  enseigne, coupée en deux.
 *
 *  Ici, UN seul bloc `.decompo` : le nombre à décomposer sur sa ligne, puis les termes,
 *  chacun insécable (`.decompo-terme`, le « + » qui l'ouvre compris). La ligne ne se
 *  coupe qu'ENTRE deux termes. Sens « composer » (« t1 + … = @ ») : les termes, puis
 *  « = champ » comme dernier terme.
 *
 *  Renvoie `null` si l'énoncé n'a pas la forme attendue (exactement un « = », champ
 *  absent ou placé dans le nombre) : l'appelant garde alors le rendu d'un bloc, plutôt
 *  qu'un rendu deviné. */
export function decompositionHTML(texte: string, champ: SafeHtml): SafeHtml | null {
	const cotes = texte.split(' = ');
	if (cotes.length !== 2) return null;
	const [gauche, droite] = cotes;
	const termes = (somme: string): SafeHtml =>
		joindre(
			somme.split(' + ').map((t, i) => {
				const contenu = enonceTexte(i > 0 ? `+ ${t}` : t);
				return html`<span class="decompo-terme">${t.includes('@') ? poserAuTrou(contenu, '@', champ) : contenu}</span>`;
			}),
			html` `,
		);
	if (droite === '@' && !gauche.includes('@'))
		return html`<span class="decompo decompo--composer"><span class="decompo-termes">${termes(gauche)} <span class="decompo-terme">= ${champ}</span></span></span>`;
	if (gauche.includes('@') || !droite.includes('@')) return null;
	return html`<span class="decompo"><span class="decompo-cible">${enonceTexte(gauche)} =</span> <span class="decompo-termes">${termes(droite)}</span></span>`;
}

/** Les deux morceaux d'un énoncé d'égalité à trous (#826) : « □ + 25 = 80, donc □ = @ »
 *  → l'égalité « □ + 25 = 80 » et son inconnue « □ ». `null` si l'énoncé n'a pas cette
 *  forme, ou si l'inconnue n'apparaît pas exactement une fois, seule, dans l'égalité. */
export function partiesEgalite(texte: string): { egalite: string; symbole: string } | null {
	const m = /^(.+), donc (□|[A-Za-z]) = @$/.exec(texte);
	if (!m) return null;
	const [, egalite, symbole] = m;
	if (egalite.split(' ').filter((t) => t === symbole).length !== 1) return null;
	return { egalite, symbole };
}

/** Un énoncé à case lu en TEXTE (attribut `aria-label`, où rien ne se dessine) : chaque
 *  « □ » y devient le mot « case », que le lecteur d'écran dit, au lieu de « carré blanc »
 *  (R3 du 30/12). Le journal garde le « □ » brut ; seul ce qui l'affiche le traduit. */
export const nommerCasesInconnues = (texte: string): string => texte.replace(/□/g, 'case');

/** Égalité à trous rendue à sa place (#826, arbitrages D2 et D3).
 *
 *  Leçon de la case : le champ EST la case, dessiné à la place du « □ » (« [case] + 25 =
 *  80 ») ; le « donc □ = » du texte linéaire disparaît. Leçon à lettre : l'égalité, la
 *  lettre en gras, puis « n = [case] » (à la ligne à l'écran, à droite de l'égalité sur
 *  papier). La lettre est mise en gras ICI, par un `<span>` posé dans ces deux morceaux
 *  seulement : un motif dans `enonceTexte` toucherait aussi le verbe « a ».
 *
 *  La `marque` du champ (✓, ✗, révélation et correction rédigée) est un enfant DIRECT de
 *  `.egalite`, APRÈS la ligne qui porte le champ (R1 du 30/12) : posée dans cette ligne
 *  insécable, une révélation poussait « = 750 » hors de l'écran à 360 px, et se lisait au
 *  milieu de l'égalité. `.mark[data-for]` la retrouve où qu'elle soit.
 *
 *  Le texte linéaire garde son rôle (journal, nom du champ, corrigé lisible) ; seul le
 *  rendu change. `null` si l'énoncé n'a pas la forme attendue : l'appelant garde alors le
 *  rendu d'une ligne, plutôt qu'un rendu deviné. */
export function egaliteHTML(
	texte: string,
	champ: SafeHtml,
	marque: SafeHtml = VIDE,
): SafeHtml | null {
	const parties = partiesEgalite(texte);
	if (!parties) return null;
	const { egalite, symbole } = parties;
	// L'inconnue est un mot seul de l'égalité (vérifié par `partiesEgalite`) : deux morceaux.
	const [avant = '', apres = ''] = egalite.split(new RegExp(`(?<=^| )${symbole}(?= |$)`));
	if (symbole === '□') {
		// Case EN TÊTE (« □ ÷ 3 = 9 ») : sans marge gauche, elle s'aligne sur les égalités
		// voisines, qui commencent par un nombre (`:first-child` ne voit pas le texte qui
		// précède la case, d'où la classe).
		const tete = avant ? VIDE : drapeau('egalite-case--tete');
		return html`<span class="egalite"><span class="egalite-eq">${enonceTexte(avant)}<span class="egalite-case${tete}">${champ}</span>${enonceTexte(apres)}</span>${marque}</span>`;
	}
	const lettre = html`<span class="lettre-inconnue">${symbole}</span>`;
	return html`<span class="egalite egalite--lettre"><span class="egalite-eq">${enonceTexte(avant)}${lettre}${enonceTexte(apres)}</span> <span class="egalite-ligne">${lettre} = <span class="egalite-case">${champ}</span></span>${marque}</span>`;
}

/** Suite de nombres (#826, R4 du 30/12) : « 57 ; 114 ; 228 ; », puis le dernier terme et
 *  le champ dans un même bloc insécable (`.suite-fin`, « 456 ; [champ] »). Coupé au « ; »
 *  qui précède le dernier terme : le champ ne part jamais seul à la ligne (constaté à
 *  360 px, une suite à termes de trois chiffres le laissait sous « 122 ; »). La `marque`
 *  vient APRÈS le bloc, hors de la partie insécable, comme pour une égalité. Le texte
 *  linéaire ne change pas. `null` si l'énoncé n'a pas la forme « t ; t ; … ; @ ». */
export function suiteHTML(
	texte: string,
	champ: SafeHtml,
	marque: SafeHtml = VIDE,
): SafeHtml | null {
	const sep = separateurSuite('nombres');
	const termes = texte.split(sep);
	const montres = termes.slice(0, -1);
	if (
		montres.length < 2 ||
		termes[termes.length - 1] !== '@' ||
		montres.some((t) => t.includes('@'))
	)
		return null;
	const debut = montres
		.slice(0, -1)
		.map((t) => `${t}${sep}`)
		.join('');
	const dernier = `${montres[montres.length - 1]}${sep.trimEnd()}`;
	return html`<span class="suite">${enonceTexte(debut)}<span class="suite-fin">${enonceTexte(dernier)}${champ}</span>${marque}</span>`;
}

/** Les morceaux d'un énoncé de programme de calcul (#826) : « Nombre de départ : 5. Ajoute
 *  2. Multiplie par 4. Quel nombre obtiens-tu à la fin ? @ » → le départ, les étapes (une
 *  phrase chacune) et la question. `null` si l'énoncé n'a pas cette forme. */
export function lignesProgramme(
	texte: string,
): { depart: string; etapes: string[]; question: string } | null {
	const m = /^Nombre de départ\u00a0: (\d+)\. ((?:[^.?]+\. )+)([^.?]+\?) @$/.exec(texte);
	if (!m) return null;
	const [, depart, suite, question] = m;
	return { depart, etapes: suite.trim().split(/(?<=\.) /), question };
}

/** Programme de calcul rendu en liste (#826, arbitrage D5) : « Nombre de départ : 5 », les
 *  étapes en liste numérotée (numéros natifs de `<ol>`), la question, puis « Réponse : »
 *  et le champ sur leur propre ligne. Un `<div>` et jamais un `<p>` : la liste ne peut pas
 *  vivre dans un paragraphe. Le texte linéaire reste celui du journal et du nom du champ
 *  (le programme entier, que le lecteur d'écran annonce). `null` si l'énoncé n'a pas la
 *  forme attendue : l'appelant garde le rendu d'une ligne. */
export function programmeHTML(texte: string, champ: SafeHtml): SafeHtml | null {
	const lignes = lignesProgramme(texte);
	if (!lignes) return null;
	const etapes = joindre(lignes.etapes.map((e) => html`<li>${e}</li>`));
	return html`<div class="programme"><p class="programme-depart">Nombre de départ\u00a0: <strong>${lignes.depart}</strong></p><ol class="programme-etapes">${etapes}</ol><p class="programme-question">${motsInsecables(lignes.question)}</p><p class="programme-reponse">Réponse\u00a0: ${champ}</p></div>`;
}

/** Les mots à trait d'union (« obtiens-tu ») gardés d'un bloc (`.insecable`) : sinon le
 *  navigateur coupe la ligne après le trait d'union, « obtiens- » d'un côté et « tu » de
 *  l'autre (constaté à 360 px, R5 du 30/12). */
const motsInsecables = (texte: string): SafeHtml =>
	joindre(
		texte
			.split(/(\p{L}+(?:-\p{L}+)+)/u)
			.map((m, i) => (i % 2 === 1 ? html`<span class="insecable">${m}</span>` : html`${m}`)),
	);

/** Énoncé à MISE EN FORME dédiée, champ posé à sa place : décomposition terme par terme,
 *  égalité à trous, programme de calcul, suite de nombres. Un seul aiguillage pour les
 *  trois écrans de saisie (fiche et impression, révision, bilan guidé), que les indices de
 *  présentation de l'item commandent. `marque` : la `.mark` du champ de fiche (vide en
 *  révision et au bilan guidé, qui corrigent ailleurs) ; l'égalité et la suite la posent
 *  hors de leur partie insécable, les autres juste après le champ, comme avant. `null` :
 *  pas d'indice, ou énoncé d'une autre forme ; l'appelant garde son rendu d'une ligne. */
export function enonceMisEnFormeHTML(
	it: Item,
	champ: SafeHtml,
	marque: SafeHtml = VIDE,
): SafeHtml | null {
	if (it.decomposition) return decompositionHTML(it.text, html`${champ}${marque}`);
	if (it.egalite) return egaliteHTML(it.text, champ, marque);
	if (it.programme) return programmeHTML(it.text, html`${champ}${marque}`);
	if (it.suite) return suiteHTML(it.text, champ, marque);
	return null;
}

/** QCM SANS TROU rendu à l'écran dans une fiche, un bilan ou une révision d'erreurs
 *  (#734) : les choix deviennent des boutons radio, dont la valeur alimente un champ
 *  `.ans` CACHÉ, corrigé, marqué et révélé exactement comme les autres champs (même
 *  `checkItemAnswer`). Ce chemin laissait le QCM sans rien à répondre : un bilan d'une
 *  leçon dont le mode par défaut est un QCM ne laissait rien à faire à l'enfant (39 couples
 *  leçon × niveau, mesurés le 10 octobre 2026). Le câblage radio → champ est délégué
 *  (`initSession`). `data-attendue` porte le LIBELLÉ de la bonne réponse quand les choix
 *  ont une vue riche, pour que l'erreur révèle « trois quarts » et non « 3/4 ». */
export function qcmChoixHTML(it: Item, ctx: RenderContext): SafeHtml {
	const id = nextInputId(ctx);
	ctx.items[id] = it;
	return html`${figureBlock(it.figure, ctx.corrigeMode)}<p class="fiche-question">${enonceTexte(it.text)}</p>
    ${groupeChoixHTML(it, ctx, id, nomChampReponse(it))}`;
}

/** QCM À TROU rendu à l'écran hors runner (#777, critère 1) : la phrase, dont le `@` devient
 *  un TROU (`.fiche-trou`), puis ses choix en boutons radio. Avant, le trou était un champ
 *  texte et les choix n'apparaissaient nulle part : « ____ table » sans « la / le / les »,
 *  ou « « faire » : ____ » qui n'acceptait que « 3e groupe ».
 *
 *  Même mécanique que le QCM sans trou (`groupeChoixHTML`) : UN champ `.ans` caché porte la
 *  réponse et reste la seule clé de correction, de marquage, de journal et de reprise. Le
 *  trou n'est qu'un AFFICHAGE : le câblage délégué (`initSession`) y recopie le choix touché,
 *  pour que la phrase se lise complète. Il n'a donc pas d'id à lui, seulement le `data-for`
 *  de son champ. */
export function qcmTrouHTML(it: Item, ctx: RenderContext): SafeHtml {
	const id = nextInputId(ctx);
	ctx.items[id] = it;
	const trou = html`<span class="fiche-trou"${attribut('data-for', id)}></span>`;
	return html`${figureBlock(it.figure, ctx.corrigeMode)}<p class="fiche-question">${poserAuTrou(enonceTexte(it.text), '@', trou)}</p>
    ${groupeChoixHTML(it, ctx, id, legendeQcmTrou(it))}`;
}

/* Les choix d'un QCM joué à l'écran hors runner (#734, #777), communs au QCM sans trou et au
   QCM à trou : un groupe de boutons radio nommé `nom` (l'énoncé ; trou marqué « (trou) »
   pour un QCM à trou, `legendeQcmTrou`), le champ `.ans` CACHÉ qu'il alimente (`id`, déjà
   enregistré dans `ctx.items` par l'appelant) et la marque ✓/✗.
   `data-attendue` porte le LIBELLÉ de la bonne réponse quand les choix ont une vue riche. */
function groupeChoixHTML(it: Item, ctx: RenderContext, id: string, nom: string): SafeHtml {
	const choices = it.choices ?? [];
	const options = joindre(
		choices.map((valeur, i) => {
			const vue = it.choicesView?.[i];
			return html`<label class="fiche-choix-opt"><input type="radio"${attribut('name', `${id}-choix`)}${attribut('value', valeur)}${vue ? attribut('aria-label', vue.label) : VIDE}><span class="fiche-choix-vue">${vue ? vue.html : valeur}</span></label>`;
		}),
	);
	const attendue = it.choicesView?.length
		? attribut('data-attendue', libelleChoix(choices, it.choicesView, String(it.answer)))
		: VIDE;
	return html`<fieldset class="fiche-choix"${attribut('data-for', id)}><legend class="sr-only">${nom}</legend>${options}</fieldset>
    <input type="hidden" class="ans"${attribut('id', id)}${attribut('data-answer', String(it.answer))}${attendue}${lessonAttr(ctx)}><span class="mark"${attribut('data-for', id)}></span>`;
}

/* Liste à cocher (#802) sur PAPIER : sa consigne (« Entoure… »), puis tous ses nombres
   en rangée, espacés pour qu'on puisse les entourer au crayon. Le corrigé entoure ceux qui
   étaient à entourer (un cercle : indice de forme, pas de couleur) et écrit le corrigé.
   Les nombres sont les choix imprimés de l'item (`.qcm-print-choices`), sans case : on
   n'y coche rien. Ils sont séparés par « ; » (`separateurSuite`) et pas seulement par
   un blanc : deux nombres voisins comme « 41 696 » se liraient 41 696, un seul nombre à
   cinq chiffres. Le cercle du corrigé n'entoure que le nombre, pas son séparateur. */
function listePapierHTML(l: ItemListe, ctx: RenderContext): SafeHtml {
	const aEntourer = new Set(l.aEntourer);
	const sep = separateurSuite('nombres').trim();
	const nombres = joindre(
		l.nombres.map((n, i) => {
			const entoure = ctx.corrigeMode && aEntourer.has(n);
			const cls = entoure ? 'liste-print-nombre liste-print-nombre--entoure' : 'liste-print-nombre';
			const suite =
				i < l.nombres.length - 1 ? html`<span class="liste-print-sep">${sep}</span>` : VIDE;
			return html`<li class="${cls}"><span class="liste-print-valeur">${n}</span>${suite}</li>`;
		}),
	);
	const corrige = ctx.corrigeMode
		? html`<p class="liste-print-corrige"><span class="ans-corrige">${l.corrige}</span></p>`
		: VIDE;
	return html`<p class="liste-print-consigne">${l.consigne}</p><ul class="qcm-print-choices liste-print-nombres">${nombres}</ul>${corrige}`;
}

/* Phrase à souligner sur PAPIER (#757, critère 3) : « Souligne <quoi> : » puis la phrase
   entre guillemets (citée : un mot de la phrase n'est pas une consigne), sans champ. Au
   corrigé, chaque suite de mots attendus passe sous un `<u>`, et rien d'autre : ni la
   ponctuation voisine, ni l'espace qui précède le groupe. La phrase est recomposée par la
   règle de `joindrePhrase` (`separateurAvant`), si bien que feuille, corrigé et phrase lue
   restent la même chaîne. */
function soulignerPapierHTML(s: ItemSouligner, corrige: boolean): SafeHtml {
	const cible = new Set(corrige ? s.cibleIndices : []);
	const morceaux: SafeHtml[] = [];
	for (let i = 0; i < s.tokens.length;) {
		const sep = separateurAvant(s.tokens[i], i === 0);
		if (!cible.has(i)) {
			morceaux.push(html`${sep}${s.tokens[i]}`);
			i++;
			continue;
		}
		// Un `<u>` par suite contiguë de mots attendus : l'espace entre deux mots soulignés
		// l'est aussi, le trait reste continu sous le groupe.
		let suite = s.tokens[i];
		for (i++; cible.has(i); i++) suite += separateurAvant(s.tokens[i], false) + s.tokens[i];
		morceaux.push(html`${sep}<u>${suite}</u>`);
	}
	// Espaces insécables avant « : » et dans les guillemets : ni deux-points ni guillemet
	// seul en début de ligne dans une colonne étroite de bilan.
	return html`<span class="souligner-demande">Souligne ${s.quoi}\u00a0:</span> <span class="souligner-phrase">«\u00a0${joindre(morceaux)}\u00a0»</span>`;
}

export function renderItem(it: Item, ctx: RenderContext, extra = ''): SafeHtml {
	// Division posée (#801) sur papier : la potence, vide ou complète au corrigé. À l'écran,
	// elle est montée par son hôte (cf. `Item.division`).
	if (it.division && ctx.printMode)
		return potencePapierHTML(it.division.dividende, it.division.diviseur, ctx.corrigeMode);
	// Déplacement sur grille (#762) : la face papier, grille et zone d'écriture.
	if (it.deplacement && ctx.printMode)
		return papierDeplacementHTML(it.deplacement.exercice, ctx.corrigeMode);
	// Opération posée : déployée en grille de colonnes (plusieurs champs .ans).
	if (it.kind === 'posed' && it.posed) return posedGridHTML(it.posed, ctx);
	// Liste à cocher repliée (#802) : la liste entière sur papier, une question oui/non à
	// l'écran (cf. `Item.liste`).
	if (it.liste) {
		if (ctx.printMode) return listePapierHTML(it.liste, ctx);
		return qcmChoixHTML({ ...it, choices: [...REPONSES_OUI_NON] }, ctx);
	}
	// Phrase à souligner (#757) sur papier ; à l'écran, le repli « Recopie » ci-dessous.
	if (it.souligner && ctx.printMode) return soulignerPapierHTML(it.souligner, ctx.corrigeMode);
	// QCM imprimable (#289) : un item porteur de `choices` est rendu en cases à cocher,
	// à trou ou non, en impression.
	if (ctx.printMode && estItemQcm(it)) return qcmCheckboxHTML(it, ctx);
	// À l'écran, un QCM se joue par ses choix : sous la question s'il n'a pas de trou
	// (`qcmChoixHTML`, #734), sous la phrase dont le trou affiche le choix touché s'il en a
	// un (`qcmTrouHTML`, #777 : homophones, m/b/p, groupe d'un verbe, accords…).
	if (estItemQcm(it)) return it.text.includes('@') ? qcmTrouHTML(it, ctx) : qcmChoixHTML(it, ctx);
	const id = nextInputId(ctx);
	ctx.items[id] = it;
	// Réponse exposée pour la révélation après correction (échappée pour les attributs).
	const ansAttr = attribut('data-answer', String(it.answer));
	// Intercalation (#446) : `data-answer` ne porte qu'UN exemple valide. On expose EN PLUS
	// la BANDE acceptée, déjà rédigée, pour que la révélation d'une erreur (marqueur ✗ de
	// `ui/session.ts`) annonce « un nombre entre 450 et 465 » au lieu d'un nombre isolé —
	// même formulation que le journal encadrant (source unique : `attendueItem`). `data-answer`
	// reste INTACT : c'est toujours la clé de correction de repli (scoring quand l'item n'est
	// plus en session) et le point d'appui des specs e2e. Attribut posé sur le seul champ
	// numérique : un item à intervalle est numérique par construction (réponse = un nombre),
	// et `checkItemAnswer` ne consulte l'intervalle que hors branche texte.
	const attendueAttr = it.intervalle ? attribut('data-attendue', attendueItem(it)) : VIDE;
	// Saisie de l'heure (#88) : DEUX champs « [heures] h [minutes] », le « h » en dur.
	// Seul le champ des heures est `.ans` (noté) et porte la réponse canonique ; il
	// référence le champ des minutes (`data-min-field`) que session.verify fusionne en
	// « H h MM » avant correction → checkItemAnswer inchangé (comparaison texte).
	// Leurs aria-label restent « heures »/« minutes », DÉLIBÉRÉMENT (#577) : ici le nom
	// doit distinguer les deux champs l'un de l'autre, ce qu'il fait. Y préfixer l'énoncé
	// ne distinguerait rien d'une horloge à l'autre — l'énoncé est le même partout
	// (« Quelle heure est-il ? ») et ce qui change est DANS LE DESSIN. Rendre une horloge
	// SVG lisible à l'oreille est un autre sujet, qui ne se règle pas par un aria-label
	// de champ.
	if (it.kind === 'heure') {
		// Corrigé (#41) : l'heure complète révélée à la place des deux champs « h ».
		if (ctx.corrigeMode) {
			const rev = html`<span class="ans-corrige">${String(it.answer)}</span>`;
			return html`${figureBlock(it.figure, ctx.corrigeMode)}${poserAuTrou(enonceTexte(it.text), '@', rev)}`;
		}
		const mid = nextInputId(ctx);
		const group = html`<span class="heure-input"><input class="ans heure-h ${extra}" id="${id}"${ansAttr}${lessonAttr(ctx)} data-min-field="${mid}" inputmode="numeric" autocomplete="off" maxlength="2" aria-label="heures"><span class="heure-sep" aria-hidden="true">h</span><input class="heure-min" id="${mid}" inputmode="numeric" autocomplete="off" maxlength="2" aria-label="minutes"></span><span class="mark" data-for="${id}"></span>`;
		return html`${figureBlock(it.figure, ctx.corrigeMode)}${poserAuTrou(enonceTexte(it.text), '@', group)}`;
	}
	const texte = enonceTexte(it.text);
	// Fraction à trou (#247) : un « @ » AU NUMÉRATEUR d'une fraction (« @/10 » / « @/100 »)
	// se rend EMPILÉ — homogène avec les fractions montrées de l'énoncé (déjà empilées par
	// `stackFractions`). À l'écran : un champ noté (`.ans` + `.frac-num-input`) DANS le
	// numérateur (réponse = UN chiffre, dixième/centième) + la marque ✓/✗ après la fraction.
	// À l'impression : une case vide `.cloze-box` (comme les QCM imprimés) — ou le chiffre
	// révélé en corrigé —, pour rester cohérent avec le terme voisin empilé. Seule la
	// décomposition décimale (#247) produit ce motif ; le trou de la partie entière
	// (« @ + … », sans « / ») passe par le champ générique ci-dessous.
	const fracTrou = texte.balisage.match(/@\/(\d+)/);
	if (fracTrou) {
		let numHTML: SafeHtml;
		let markHTML: SafeHtml = VIDE;
		if (ctx.corrigeMode) {
			numHTML = html`<span class="ans-corrige">${String(it.answer)}</span>`;
		} else if (ctx.printMode) {
			numHTML = html`<span class="cloze-box" aria-hidden="true"></span>`;
		} else {
			numHTML = html`<input class="ans frac-num-input ${extra}" id="${id}"${ansAttr}${lessonAttr(ctx)} inputmode="numeric" maxlength="1" autocomplete="off"${ariaChamp(it, 'chiffre manquant')}>`;
			markHTML = html`<span class="mark" data-for="${id}"></span>`;
		}
		const fracHTML = html`<span class="frac"><span class="frac-num">${numHTML}</span><span class="frac-den">${fracTrou[1]}</span></span>${markHTML}`;
		return html`${figureBlock(it.figure, ctx.corrigeMode)}${poserAuTrou(texte, /@\/\d+/, fracHTML)}`;
	}
	// Corrigé (#41) : la réponse écrite sur la ligne, à la place du champ vide. Pas de
	// classe `.ans` (que l'impression rend transparente pour cacher la saisie) — on
	// utilise `.ans-corrige`, visible. Pas de `mark` (le corrigé n'est pas corrigé).
	// Champ « grand nombre » : une réponse numérique à ≥ 5 chiffres (encadrement au
	// million, « combien en tout », décomposition #240) déborde du champ standard (58px)
	// → variante `.ans-grand` plus large, à chiffres tabulaires (règle : `saisieGroupee`).
	const grand = saisieGroupee(it) ? drapeau('ans-grand') : '';
	// Réponse = signe de comparaison (#380) : champ dédié `.ans-signe`, SANS clavier
	// virtuel (`inputmode="none"` — le pavé de boutons le remplace au doigt ; la frappe
	// au clavier PHYSIQUE reste possible, inputmode n'affecte pas le desktop). Pas
	// d'attributs anti-suggestion (#139) : rien à « souffler » pour un signe. Le pavé
	// est ajouté APRÈS l'énoncé (sa propre rangée), jamais à l'impression.
	const signe = it.kind === 'text' && estSigneComparaison(it.answer);
	// Réponse DÉCIMALE (virgule dans la valeur stockée, ex. « 4,56 » : conversions #248) →
	// clavier `decimal` (qui propose la virgule/point) plutôt que `numeric` (chiffres seuls,
	// pas de virgule sur mobile). N'affecte que les champs numériques dont la réponse a une
	// virgule ; les entiers gardent `numeric`.
	const inputMode = clavierDecimal(it) ? 'decimal' : 'numeric';
	// Écriture romaine (#717) : champ texte à part (`.ans-romain`, capitales tabulaires,
	// plus étroit qu'un champ de conjugaison). La mise en MAJUSCULES de la valeur saisie
	// est faite en JS (`ui/session.ts`) : un `text-transform` CSS ne change que l'affiché,
	// la valeur soumise resterait en minuscules. L'`aria-label` annonce le FORMAT attendu,
	// comme le champ « signe de comparaison » — sans le voir, rien ne dit qu'on attend des
	// lettres romaines plutôt qu'un nombre.
	const romain = it.kind === 'text' && !!it.saisieRomaine;
	// Suite de nombres dont l'un est groupé (num-ranger au CM1, #753) : ligne d'écriture
	// sur toute la largeur (`.ans-suite`), assez longue pour quatre ou cinq nombres à six
	// chiffres. Même porteur que la règle de correction : `nombresAttendus`.
	const suite = it.nombresAttendus ? drapeau('ans-suite') : '';
	// Corrigé imprimé d'une intercalation (#446) : « 457 ou tout nombre entre 450 et 465 ».
	// L'exemple seul faisait BARRER des réponses justes par l'adulte qui corrige sur papier,
	// alors que la fiche annonce « (plusieurs réponses possibles) ». Les autres corrigés (et
	// les autres branches corrigeMode : heure, fraction à trou) restent inchangés — seul un
	// item porteur d'un `intervalle` est concerné.
	const revelee = it.intervalle
		? corrigeIntercalation(it.answer, it.intervalle)
		: formatReponseRevelee(String(it.answer));
	// Nom accessible, format attendu compris (signe, chiffres romains) : `formatChampReponse`,
	// partagé avec la saisie de révision.
	const nom = ariaChamp(it, formatChampReponse(it));
	const champ = ctx.corrigeMode
		? html`<span class="ans-corrige ${extra}">${revelee}</span>`
		: signe
			? html`<input class="ans ans-signe ${extra}" id="${id}"${ansAttr}${lessonAttr(ctx)} type="text" inputmode="none" autocomplete="off" spellcheck="false" maxlength="1"${nom}>`
			: romain
				? html`<input class="ans ans-text ans-romain ${extra}" id="${id}"${ansAttr}${lessonAttr(ctx)}${nom} ${TEXT_ANSWER_INPUT_ATTRS}>`
				: it.kind === 'text'
					? html`<input class="ans ans-text${suite} ${extra}" id="${id}"${ansAttr}${lessonAttr(ctx)}${nom} ${TEXT_ANSWER_INPUT_ATTRS}>`
					: html`<input class="ans${grand} ${extra}" id="${id}"${ansAttr}${attendueAttr}${lessonAttr(ctx)}${nom} inputmode="${inputMode}" autocomplete="off">`;
	// La marque (✓ / ✗, révélation, correction rédigée) à part du champ : une mise en forme
	// dédiée peut la poser hors de sa partie insécable (égalité, suite : R1 du 30/12). Aucune
	// au corrigé, qui n'a pas de champ à marquer.
	const marque = ctx.corrigeMode ? VIDE : html`<span class="mark" data-for="${id}"></span>`;
	const field = html`${champ}${marque}`;
	// Zone-réponse garantie à l'impression (#289) : un item sans `@` (ni posé, ni QCM)
	// ne doit jamais s'imprimer « en l'air » → on ajoute une ligne d'écriture finale.
	const misEnForme = enonceMisEnFormeHTML(it, champ, marque);
	if (misEnForme) return html`${figureBlock(it.figure, ctx.corrigeMode)}${misEnForme}`;
	const place = texte.balisage.includes('@') ? texte : ctx.printMode ? html`${texte} @` : texte;
	const pave = signe && !ctx.printMode && !ctx.corrigeMode ? paveSignesHTML(id) : VIDE;
	// `poserChamp` : un champ suivi de son unité reste sur la même ligne qu'elle (#758).
	return html`${figureBlock(it.figure, ctx.corrigeMode)}${poserChamp(place, field)}${pave}`;
}
export function gridHTML(items: Item[], cols: number, ctx: RenderContext): SafeHtml {
	const cls = cols === 3 ? 'c3' : 'c4';
	const cases = joindre(items.map((it) => html`<div class="op">${renderItem(it, ctx)}</div>`));
	return html`<div class="grid ${cls}">${cases}</div>`;
}

/* ---------- Disposition d'une opération posée (#97, extraite en #490) ----------
   La grille posée se rend maintenant à DEUX endroits : jouable ici (champs `.ans`
   corrigés cellule par cellule) et en DÉMONSTRATION dans le panneau d'étayage
   (cellules figées, remplies une colonne à la fois pendant qu'on explique la méthode).
   L'alignement des chiffres devant être RIGOUREUSEMENT le même des deux côtés — un
   enfant en difficulté ne doit pas avoir à réapprendre un format visuel en plus de la
   méthode —, la disposition est calculée une seule fois ici, et rendue deux fois. */

/** Une cellule de la grille posée, décrite par son rôle (pas par son HTML). */
export type CellulePosee =
	| { role: 'vide' }
	| { role: 'signe'; texte: string }
	/** Chiffre DONNÉ d'un opérande. */
	| { role: 'chiffre'; chiffre: string }
	/** Case de retenue : aide visible, jamais notée. `ligne` (CM1, #800) : la ligne de
	    multiplication dont cette rangée reçoit les retenues ; absent = retenues du calcul
	    lui-même (addition, soustraction, ×1 chiffre au CE2) ou de l'addition des lignes. */
	| { role: 'retenue'; ligne?: number }
	/** Le 0 FOURNI du 2ᵉ produit partiel (porte le décalage, #154). CE2 seulement. */
	| { role: 'zeroDecalage' }
	/** Repère de marge d'une ligne de multiplication CM1 (#800), dans la colonne du signe :
	    « ×800 », lu « ligne de 389 × 8 ». */
	| { role: 'marque'; texte: string; libelle: string }
	/** Chiffre à TROUVER. `resultat` marque les cellules du résultat final (#391) et
	    donne le rang du chiffre ; absent = cellule d'un produit partiel. `ligne` (CM1,
	    #800) : indice de la ligne de multiplication (`lignesMultiplication`) — zéros de
	    décalage compris ; une seule ligne, c'est le résultat, et ses cases portent les deux. */
	| { role: 'saisie'; chiffre: string; resultat?: { pos: number }; ligne?: number };

/** Une rangée de la grille : la colonne du signe puis `colonnes` cellules alignées à
    droite. `barre` = trait horizontal de l'opération (pas de cellules). */
export interface RangeePosee {
	barre?: boolean;
	cellules: CellulePosee[];
}

export interface DispositionPosee {
	/** Nombre de colonnes de CHIFFRES (la colonne du signe est en plus, à gauche). */
	colonnes: number;
	rangees: RangeePosee[];
	/** L'opération, lisible (« 347 + 285 ») — la grille n'a pas d'énoncé. */
	operation: string;
	resultat: number;
}

/** Disposition d'une opération posée : rangées et cellules, sans une ligne de HTML.
    Multiplicateur à 2 chiffres → deux produits partiels puis leur addition.
    Variante CM1 (#800) : voir `dispositionMultiplicationCm1` (core/posee-lignes.ts). */
export function dispositionPosee(spec: PosedSpec): DispositionPosee {
	if (spec.variante === 'cm1' && spec.op === 'x') {
		const cm1 = dispositionMultiplicationCm1(spec.a, spec.b);
		if (cm1) return cm1;
	}
	const { op, a, b } = spec;
	const resultat = op === '+' ? a + b : op === '-' ? a - b : a * b;
	const signe = op === '+' ? '+' : op === '-' ? '−' : '×';
	const digits = (n: number) => String(n).split('');
	const chiffres = (n: number): CellulePosee[] =>
		digits(n).map((chiffre) => ({ role: 'chiffre', chiffre }));
	const colonnes =
		op === 'x' && b >= 10
			? digits(resultat).length
			: Math.max(digits(a).length, digits(b).length, digits(resultat).length);

	// Une rangée = signe (ou vide) + C cellules alignées à DROITE.
	const rangee = (cellules: CellulePosee[], signeCell?: CellulePosee): RangeePosee => {
		const slots: CellulePosee[] = Array.from({ length: colonnes }, () => ({ role: 'vide' }));
		const start = colonnes - cellules.length;
		for (let i = 0; i < cellules.length; i++) slots[start + i] = cellules[i];
		return { cellules: [signeCell ?? { role: 'vide' }, ...slots] };
	};
	const retenues = (): RangeePosee =>
		rangee(Array.from({ length: colonnes }, () => ({ role: 'retenue' })));
	const barre = (): RangeePosee => ({ barre: true, cellules: [] });
	const resultatCells = (): CellulePosee[] =>
		digits(resultat).map((chiffre, pos) => ({ role: 'saisie', chiffre, resultat: { pos } }));

	const rangees: RangeePosee[] = [];
	if (op === 'x' && b >= 10) {
		// Multiplication à 2 chiffres : deux produits partiels + addition finale.
		// Retenues des produits partiels « dans la tête » (multiplicateurs doux, cf.
		// posee.ts) ; SEULE l'addition finale, qui est une vraie addition à retenues,
		// reçoit une rangée d'aide (#154, avis pédagogique). Cette rangée est posée
		// AU-DESSUS des produits partiels — les opérandes de cette addition —, conforme
		// à la convention « retenues au-dessus des nombres qu'on additionne » ; un
		// marqueur « + » devant le 2ᵉ produit partiel signale l'addition (#300/#307).
		const pp1 = a * (b % 10);
		const pp2 = a * Math.floor(b / 10);
		rangees.push(rangee(chiffres(a)));
		rangees.push(rangee(chiffres(b), { role: 'signe', texte: signe }));
		rangees.push(barre());
		rangees.push(retenues());
		// Produits partiels : cellules à trouver mais NON taguées (#391) — seul le résultat
		// final est agrégé en erreur (« dont le résultat est faux »).
		rangees.push(rangee(digits(pp1).map((chiffre) => ({ role: 'saisie', chiffre }))));
		// 2ᵉ produit partiel suivi de son 0 fourni (× dizaines) : le décalage est porté par
		// ce 0, donc la ligne s'aligne sur la somme sans décalage spatial. Le « + » marque
		// l'addition des deux produits partiels.
		rangees.push(
			rangee(
				[
					...digits(pp2).map((chiffre): CellulePosee => ({ role: 'saisie', chiffre })),
					{ role: 'zeroDecalage' },
				],
				{ role: 'signe', texte: '+' },
			),
		);
		rangees.push(barre());
		rangees.push(rangee(resultatCells()));
	} else {
		// Addition, soustraction, multiplication ×1 chiffre.
		rangees.push(retenues()); // retenues (aide)
		rangees.push(rangee(chiffres(a)));
		rangees.push(rangee(chiffres(b), { role: 'signe', texte: signe }));
		rangees.push(barre());
		rangees.push(rangee(resultatCells()));
	}
	return { colonnes, rangees, operation: `${a} ${signe} ${b}`, resultat };
}

/** Enveloppe de la grille posée : la grille CSS de C+1 colonnes (1 pour le signe + C
    colonnes de chiffres). Partagée par la grille jouable et par la démonstration du
    panneau d'étayage, pour que les deux aient la MÊME largeur de colonne.
    `spec` : les opérandes exposés en `data-*` sur la grille JOUABLE (#490). L'étayage
    d'une erreur doit dérouler L'OPÉRATION QUE L'ENFANT VIENT DE RATER, et la fiche ne
    garde en mémoire que les cellules, pas leur grille — les retrouver par le DOM évite
    d'alourdir chaque cellule d'une copie de l'opération. */
export function poseeGrilleHTML(
	disposition: DispositionPosee,
	cellules: SafeHtml,
	classe = '',
	spec?: PosedSpec,
): SafeHtml {
	// `data-pose-*` et non `data-posee-*` : ce dernier contiendrait la sous-chaîne
	// « posee-op », qui sert de repère de comptage des opérateurs dans les tests.
	// `data-pose-variante` (#800) : la variante relue par le panneau d'étayage (il rejoue la
	// grille CM1, pas une grille CE2) et par la navigation au clavier de la grille CM1.
	const data = spec
		? html`${attribut('data-pose-op', spec.op)}${attribut('data-pose-a', spec.a)}${attribut('data-pose-b', spec.b)}${spec.variante ? attribut('data-pose-variante', spec.variante) : VIDE}`
		: VIDE;
	// Grille CM1 jouable (#800, relecture a11y) : un groupe nommé par l'opération, pour que le
	// lecteur d'écran sache où il entre (plusieurs lignes de cases à remplir). Les opérandes
	// seulement. La grille CE2 ne change pas (critère 13), la démonstration n'a pas de `spec`.
	const groupe =
		spec?.variante === 'cm1' && spec.op === 'x'
			? html` role="group"${attribut('aria-label', nomOperationCm1(spec.a, spec.b))}`
			: VIDE;
	const colonnes = `repeat(${disposition.colonnes + 1}, var(--posee-col, 2.1rem))`;
	return html`<div class="posee${classe ? ' ' + classe : ''}"${data}${groupe} style="grid-template-columns: ${colonnes}">${cellules}</div>`;
}

/* Grille d'une opération posée (#97) : les chiffres du résultat (et des produits
   partiels en ×2 chiffres) sont des champs `.ans` NOTÉS un par un ; la rangée de
   retenues `.ans-free` (non notée) sert d'aide visible. verify() corrige chaque cellule
   via son data-answer ; un sans-faute = toutes les cellules justes. */
function posedGridHTML(spec: PosedSpec, ctx: RenderContext): SafeHtml {
	const disposition = dispositionPosee(spec);
	// Journal d'erreurs (#391) : descripteur partagé par les cellules-chiffres du RÉSULTAT
	// (agrégées en UNE entrée par opération dans session.verify, cf. erreur-representation).
	// `groupe` = id unique de la grille dans le contexte (compteur figé AVANT tout champ,
	// donc stable pour la reprise) ; `pos` = rang du chiffre dans le résultat.
	const groupe = 'posee-' + ctx.counter;
	const operation = disposition.operation;
	const attendue = String(disposition.resultat);
	// Multiplication CM1 (#800) : ses lignes nomment les cases (lecteur d'écran) et toutes ses
	// cases à trouver sont taguées pour le journal par ligne (`Item.posedGrille`).
	const cm1 = spec.variante === 'cm1' && spec.op === 'x';
	const lignesCm1 = cm1 ? lignesMultiplication(spec.a, spec.b) : [];
	const nomDeLigne = (i: number): string | undefined => {
		const l = lignesCm1[i];
		return l ? nomLigne(spec.a, l.chiffre) : undefined;
	};

	/* Nom d'une case à trouver. CE2 : « chiffre du résultat » (inchangé, critère 13). CM1 : son
	   rang et sa ligne, « chiffre des centaines, ligne de 389 × 8 », ou « chiffre des
	   centaines du résultat » ; sans rang connu, la ligne seule. */
	const nomCase = (c: CellulePosee & { role: 'saisie' }, rang: number): string => {
		const nom = c.ligne !== undefined && lignesCm1.length > 1 ? nomDeLigne(c.ligne) : undefined;
		if (!cm1) return 'chiffre du résultat';
		const colonne = nomColonne(rang);
		if (nom) return colonne ? `chiffre des ${colonne}, ${nom}` : `chiffre de la ${nom}`;
		return colonne ? `chiffre des ${colonne} du résultat` : 'chiffre du résultat';
	};

	/* `rang` : rang de la colonne de la cellule (0 = unités), la grille étant alignée à droite. */
	const celluleHTML = (c: CellulePosee, rang: number): SafeHtml => {
		switch (c.role) {
			case 'vide':
				return html`<span class="posee-cell"></span>`;
			case 'signe':
				return html`<span class="posee-cell posee-op">${c.texte}</span>`;
			case 'chiffre':
				return html`<span class="posee-cell posee-digit">${c.chiffre}</span>`;
			// Zéro FOURNI (grisé, non saisi) du 2ᵉ produit partiel : on multiplie par les
			// dizaines, donc le produit se termine par 0 — ce 0 explique le décalage et
			// réaligne la ligne sous la somme (#154, avis pedagogue-primaire).
			case 'zeroDecalage':
				return html`<span class="posee-cell posee-digit posee-zero" aria-label="zéro du décalage">0</span>`;
			case 'retenue': {
				// CM1 : la rangée appartient à UNE ligne, que le nom dit (plusieurs rangées empilées).
				const nom = c.ligne !== undefined ? nomDeLigne(c.ligne) : undefined;
				const libelle = nom ? `retenue de la ${nom}` : 'retenue';
				return html`<input class="ans-free posee-cell posee-carry" maxlength="1" inputmode="numeric" autocomplete="off"${attribut('aria-label', libelle)}>`;
			}
			// Repère de ligne CM1 (#800) : texte court à l'écran, nom complet à l'oreille. Pas
			// d'`aria-label` : sur un `span` sans rôle, il serait ignoré (relecture a11y).
			case 'marque':
				return html`<span class="posee-cell posee-marque"><span aria-hidden="true">${c.texte}</span><span class="sr-only">${c.libelle}</span></span>`;
			case 'saisie': {
				// Corrigé (#41) : le chiffre du résultat révélé dans la cellule (au lieu du champ).
				// Au CM1, les zéros de décalage sont des cases comme les autres : le corrigé les
				// montre, la fiche vierge non (critère 11).
				if (ctx.corrigeMode)
					return html`<span class="posee-cell posee-input posee-corrige">${c.chiffre}</span>`;
				const id = nextInputId(ctx);
				const item: Item = { text: '', answer: Number(c.chiffre), kind: 'num' };
				// Journal (#391) : les cellules du RÉSULTAT agrégées en une entrée ; au CE2, les lignes
				// intermédiaires y entrent comme `posedLigne` (#808) ; au CM1, toute la grille (#800).
				if (c.resultat) item.posedResult = { groupe, operation, attendue, pos: c.resultat.pos };
				if (cm1) item.posedGrille = { groupe, a: spec.a, b: spec.b };
				else if (!c.resultat) item.posedLigne = { groupe };
				ctx.items[id] = item;
				// CM1 : la case dit sa ligne (`data-ligne`, ordre de saisie de droite à gauche,
				// ligne après ligne) ; le résultat d'une grille à plusieurs lignes vient après.
				// Aucune classe ni aucun nom ne distingue un zéro de décalage (critère 4).
				const ligne = c.ligne ?? (cm1 ? lignesCm1.length : undefined);
				const libelle = nomCase(c, rang);
				const dataLigne = ligne !== undefined ? attribut('data-ligne', ligne) : VIDE;
				return html`<input class="ans posee-cell posee-input" id="${id}" data-answer="${c.chiffre}"${lessonAttr(ctx)}${dataLigne} maxlength="1" inputmode="numeric" autocomplete="off"${attribut('aria-label', libelle)}>`;
			}
		}
	};
	const cellules = joindre(
		disposition.rangees.map((r) =>
			r.barre
				? html`<span class="posee-rule" style="grid-column: 1 / ${disposition.colonnes + 2}"></span>`
				: joindre(r.cellules.map((c, k) => celluleHTML(c, disposition.colonnes - k))),
		),
	);
	return poseeGrilleHTML(disposition, cellules, '', spec);
}
/* L'en-tête de fiche : le champ "Temps : ___ min" est print-only */
export function ficheHTML(
	num: number,
	titre: string,
	sous: string,
	consigne: string,
	inner: SafeHtml,
): SafeHtml {
	return html`<div class="fiche">
    <div class="fiche-head">
      <p class="fiche-title">MENTAL ${num} — ${titre}</p>
      <span class="temps print-only">Temps : ______ min</span>
    </div>
    <p class="fiche-sub">${sous}</p>
    <p class="consigne-line"${ttsAttr(consigne)}>${consigne}</p>
    ${inner}
  </div>`;
}
/* En-tête de fiche générique (sans préfixe « MENTAL ») pour les matières
   autres que le calcul mental. */
/** Une consigne de fiche peut tenir sur plusieurs lignes : `\n` passe à la ligne (#762, la
 *  légende des codes se lit sur sa propre ligne). Le TTS lit le tout d'une traite. */
function lignesConsigne(consigne: string): SafeHtml {
	return joindre(
		consigne.split('\n').map((ligne) => html`${ligne}`),
		html`<br />`,
	);
}

export function ficheHTMLGeneric(
	titre: string,
	sous: string,
	consigne: string,
	inner: SafeHtml,
): SafeHtml {
	return html`<div class="fiche">
    <div class="fiche-head">
      <p class="fiche-title">${titre}</p>
      <span class="temps print-only">Temps : ______ min</span>
    </div>
    ${sous ? html`<p class="fiche-sub">${sous}</p>` : VIDE}
    <p class="consigne-line"${ttsAttr(consigne)}>${lignesConsigne(consigne)}</p>
    ${inner}
  </div>`;
}
