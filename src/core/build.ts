/* ============================================================
   Construction générique des fiches et bilans, toutes matières.
   Aiguille selon la leçon : les leçons de calcul mental gardent
   leur rendu riche (grilles, décomposition…) via LESSONS ; les
   autres matières (texte) passent par genLessonItem + un rendu
   en liste. C'est le pont qui rend le pipeline multi-matières.
   ============================================================ */
import {
	getAllLessons,
	getLessonById,
	genLessonItem,
	genLessonSession,
	isLegacyMathLesson,
} from './catalog';
import type { LessonDef, SchoolLevel } from './catalog';
import { consignePourNiveau } from './exercise';
import type { ExerciseMode } from './exercise';
import { effectiveLevel, labelImpressionLecon, labelLecon } from './levels';
import { niveauLecon } from './niveau-actif';
import { ficheCalculMental } from './lessons';
import {
	renderItem,
	ficheHTMLGeneric,
	estItemQcm,
	createRenderContext,
	withLessonId,
} from './items';
import type { Item, RenderContext } from './items';
import { commKey } from './utils';
import { html, joindre, VIDE, type SafeHtml } from './html';

/** Questions d'une fiche de leçon en jeu libre. Partagé avec la séance partagée (#734),
 *  dont la fiche envoyée doit compter autant de questions que celle du jeu libre. */
export const QUESTIONS_PAR_FICHE = 8;

/* Génère jusqu'à n items distincts pour une leçon (dédup par contenu).
   Si la leçon offre moins de n variantes (ex. une conjugaison = 6 personnes),
   on renvoie la série plus courte SANS doublon : une question répétée à
   l'identique n'a aucune valeur pédagogique. On s'arrête après une longue
   série de tirages sans nouveauté (la pioche est aléatoire). La clé inclut la
   RÉPONSE et la FIGURE, pas seulement le texte : sinon une leçon à énoncé
   constant mais visuel variable (« Quel est ce solide ? ») n'aurait qu'UN item. */
/* Clé de DÉDUPLICATION d'un item : la question, sa réponse et sa figure. Source unique
   des deux chemins de génération ci-dessous (tirage un par un / session entière), pour
   qu'ils ne se mettent pas à considérer deux items « différents » différemment. */
const cleItem = (it: Item): string =>
	`${commKey(it.text)}¦${it.answer}¦${it.figure?.balisage ?? ''}`;

export function genItems(
	lesson: LessonDef,
	n: number,
	level?: SchoolLevel,
	mode?: ExerciseMode,
): Item[] {
	const items: Item[] = [];
	const seen = new Set<string>();
	// Calibrage au niveau effectif (#225), surchargeable (#234) : impression d'une fiche
	// au niveau d'un profil CONSULTÉ par l'encadrant, sans changer le profil/niveau actif.
	const lvl = level ?? niveauLecon(lesson);
	// Série tirée D'UN COUP quand la fabrique sait le faire (#392, #717) : elle seule peut
	// garantir une propriété GLOBALE de la série — aucune répétition d'une manche à l'autre,
	// paliers de difficulté dans l'ordre. L'ordre rendu est le SIEN et n'est pas retrié ici ;
	// on se contente d'écarter d'éventuels doublons, comme sur l'autre chemin.
	const session = genLessonSession(lesson, n, lvl, mode);
	if (session) {
		for (const it of session) {
			const key = cleItem(it);
			if (seen.has(key)) continue;
			seen.add(key);
			items.push(it);
		}
		return items;
	}
	let misses = 0;
	while (items.length < n && misses < 80) {
		const it = genLessonItem(lesson, lvl, mode);
		const key = cleItem(it);
		if (seen.has(key)) {
			misses++;
			continue;
		}
		seen.add(key);
		items.push(it);
		misses = 0;
	}
	return items;
}

/* Consigne d'une fiche de leçon (hors calcul mental), du cas le plus particulier au plus
   général :
   - liste à cocher repliée (#802) : la consigne de la leçon décrit le geste du runner
     (« Coche…, puis valide »), fausse ici. Sur papier on entoure, à l'écran on répond par
     oui ou par non : deux consignes que la leçon déclare (`RepliListe`) ;
   - phrases à souligner, sur papier (#757) : la feuille n'a pas de champ, la consigne de
     recopie de l'écran y serait impossible ;
   - QCM sur papier (#289) : la fiche se remplit en cochant, d'où une consigne d'action
     dédiée (la question de chaque item reste affichée, décision produit), sauf si le type
     déclare la sienne (`consigneQcmImprimee`, #824) ;
   - sinon la consigne propre au type (#42 : nomme la tâche, ex. « Conjugue le verbe au
     temps demandé. »), à défaut une consigne générique selon la matière. */
/** Consigne d'action d'un QCM imprimé, fiche et bloc du bilan, quand le type n'en déclare
 *  pas (`ExerciseType.consigneQcmImprimee`). */
export const CONSIGNE_QCM_IMPRIMEE = 'Coche la bonne réponse.';

function consigneFiche(
	lesson: LessonDef,
	items: readonly Item[],
	lvl: SchoolLevel,
	printMode: boolean,
): string {
	const type = lesson.exerciseType;
	const repli = items.some((it) => it.liste) ? type.repliListe : undefined;
	if (repli) return printMode ? repli.consigneFicheImprimee : repli.consigneEcran;
	if (printMode && items.some((it) => it.souligner))
		return type.consigneSouligner ?? 'Souligne ce qui est demandé dans chaque phrase.';
	if (printMode && items.some(estItemQcm)) return type.consigneQcmImprimee ?? CONSIGNE_QCM_IMPRIMEE;
	return (
		consignePourNiveau(type, lvl) ??
		(lesson.subject === 'math' ? 'Complète.' : 'Écris la forme correcte.')
	);
}

/* Fiche d'une leçon (vue « une leçon à la fois »). `level` (optionnel) force le
   calibrage à un niveau donné — impression au niveau d'un profil consulté (#234).
   `ctx` (#352) : contexte de rendu partagé — l'appelant l'impose pour conserver les
   items (session interactive) ou partager le compteur d'id d'un document imprimé.
   Par défaut, un contexte frais (fiche isolée, écran unique, tests). */
export function buildLessonFiche(
	lessonId: string,
	level?: SchoolLevel,
	ctx: RenderContext = createRenderContext(),
	mode?: ExerciseMode,
): SafeHtml {
	const lesson = getLessonById(lessonId);
	if (!lesson) return VIDE;
	// Niveau de la fiche : celui imposé par l'appelant (#234), sinon le niveau effectif —
	// MÊME résolution que `genItems`, pour que le titre, la consigne et le contenu de la
	// fiche parlent tous du même niveau (#436).
	const lvl = level ?? niveauLecon(lesson);
	// Calcul mental (moteur bilanQ) : rendu riche dédié (grilles, décomposition…). Une leçon
	// CE2 rouverte au CM1 (#753) y a une fiche par niveau : la version CM1 au CM1.
	if (isLegacyMathLesson(lesson)) {
		const math = ficheCalculMental(lessonId, effectiveLevel(lesson, lvl))!;
		return withLessonId(ctx, lessonId, () => math.build(ctx));
	}
	// Sinon (math moderne : conversions… / matière texte) : 8 questions en liste.
	// L'item math est numérique, la matière texte est une saisie de chaîne ; la
	// consigne s'adapte, le `@` de l'item place le champ dans les deux cas.
	// `mode` (#717) : le mode retenu par l'enfant, quand il change ce que la fiche demande
	// (écrire un nombre en chiffres romains / le lire). Absent partout ailleurs → mode par
	// défaut du type, comportement d'origine.
	// Fiche IMPRIMÉE tirée dans un autre mode que l'écran (#762, `ficheImprimee`) : sur papier
	// et sans mode demandé, les items et la consigne viennent du mode déclaré pour la feuille.
	const imprimee =
		ctx.printMode && mode === undefined ? lesson.exerciseType.ficheImprimee : undefined;
	const items = genItems(lesson, QUESTIONS_PAR_FICHE, lvl, mode ?? imprimee?.mode);
	const inner = withLessonId(ctx, lessonId, () => {
		const lignes = joindre(
			items.map((it) => html`<div class="conj-op">${renderItem(it, ctx)}</div>`),
		);
		return html`<div class="conj-list">${lignes}</div>`;
	});
	const consigne = imprimee?.consigne ?? consigneFiche(lesson, items, lvl, ctx.printMode);
	// Titre : sur papier, le libellé IMPRIMÉ (#777, critère 19), sans geste d'écran
	// (« Trouve le verbe » et non « Clique sur le verbe »).
	const titre = ctx.printMode ? labelImpressionLecon(lesson, lvl) : labelLecon(lesson, lvl);
	return ficheHTMLGeneric(titre, '', consigne, inner);
}

/* Blocs d'un bilan personnalisé : nbQ questions par leçon sélectionnée. `level`
   (optionnel) force le calibrage (impression au niveau d'un profil consulté, #234).
   Deux titres par bloc : `theme`, le libellé d'écran, et `themeImpression`, celui du
   bilan IMPRIMÉ (#777, critère 19), résolus au même niveau. */
export function bilanBlocksForIds(lessonIds: string[], nbQ: number, level?: SchoolLevel) {
	const blocks: {
		id: string;
		theme: string;
		themeImpression: string;
		ops: Item[];
		// Consigne du bloc, pour les seuls types qui l'ont demandée (`consigneAuBilan`, #755).
		consigne?: string;
		// Consigne d'un bloc de QCM imprimé, pour les seuls types qui en déclarent une
		// (`consigneQcmImprimee`, #824) ; sinon « Coche la bonne réponse. ».
		consigneQcm?: string;
	}[] = [];
	for (const lesson of getAllLessons()) {
		if (!lessonIds.includes(lesson.id)) continue;
		const lvl = level ?? niveauLecon(lesson);
		const consigne = lesson.exerciseType.consigneAuBilan
			? consignePourNiveau(lesson.exerciseType, lvl)
			: undefined;
		const consigneQcm = lesson.exerciseType.consigneQcmImprimee;
		blocks.push({
			id: lesson.id,
			theme: labelLecon(lesson, lvl),
			themeImpression: labelImpressionLecon(lesson, lvl),
			ops: genItems(lesson, nbQ, level),
			...(consigne ? { consigne } : {}),
			...(consigneQcm ? { consigneQcm } : {}),
		});
	}
	return blocks;
}
