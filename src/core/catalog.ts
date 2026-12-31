/* ============================================================
   Catalogue des matières, catégories et leçons.
   Hiérarchie : Subject → Category → LessonDef
   Chaque LessonDef porte un ExerciseType qui encapsule la
   génération et la vérification d'un exercice.
   ============================================================ */
import type {
	ConsigneFiche,
	ExerciseType,
	Exercise,
	ExerciseMode,
	GenerateOpts,
	ListeACocher,
} from './exercise';
import { separateurSuite } from './exercise';
import { effectiveLevel } from './levels';
import { consigneParNiveau } from './level-combinators';
import { suiteNumeriqueAttendue } from './nombres';
import type { IconName } from './icon-names';
import type { Item } from './items';
import { bilanQ } from './lessons';
import { attenduEtapeTexte } from './probleme-etapes';
import { operationDivision } from './division-posee';
import { NON, OUI, type QcmMulti } from './qcm-liste';
import { CONJ_LESSONS, conjugationType } from '../data/francais/conjugaison';
import { CONJ_META_LESSONS } from '../data/francais/conjugaison-meta';
import { MARQUES_LESSONS } from '../data/francais/conjugaison-marques';
import { RADICAUX_LESSONS } from '../data/francais/conjugaison-radicaux';
import { VOCAB_LESSONS } from '../data/francais/vocabulaire';
import { SENS_FIGURE_LESSONS } from '../data/francais/sens-figure';
import { HOMONYMIE_LESSONS } from '../data/francais/homonymie';
import { POLYSEMIE_LESSONS } from '../data/francais/polysemie';
import { COMPLEMENTS_LESSONS } from '../data/francais/complements';
import { SENS_LESSONS } from '../data/francais/synonymes-contraires';
import { FAMILLES_LESSONS } from '../data/francais/familles';
import { CHAMPS_LESSONS } from '../data/francais/champs-lexicaux';
import { GRAMMAIRE_SUJET_LESSONS } from '../data/francais/grammaire-sujet';
import { CLASSES_LESSONS } from '../data/francais/classes-mots';
import { NOM_OU_VERBE_LESSONS } from '../data/francais/nom-ou-verbe';
import {
	CLIC_MOT_LESSONS,
	cibleContigue,
	joindrePhrase,
	libelleCible,
} from '../data/francais/grammaire-clic-mot';
import { GN_NOMMER_LESSONS } from '../data/francais/grammaire-gn-nommer';
import { PHRASES_LESSONS } from '../data/francais/phrases';
import { INTERROGATIVE_LESSONS } from '../data/francais/phrases-interrogative';
import { EXCLAMATIVE_LESSONS } from '../data/francais/phrases-exclamative';
import { ACCORD_LESSONS, ACCORD_CM1_LESSONS } from '../data/francais/accords';
import { ACCORD_GN_LESSONS } from '../data/francais/accord-groupe-nominal';
import { PARTICIPE_LESSONS } from '../data/francais/participe-passe-etre';
import { HOMOPHONE_LESSONS, HOMOPHONE_LESSONS_CM1 } from '../data/francais/homophones';
import { MBP_LESSONS } from '../data/francais/mbp';
import { LETTRE_G_LESSONS } from '../data/francais/lettre-g';
import { MESURE_LESSONS } from '../data/maths/mesures';
import { DUREE_ECOULEE_LESSONS } from '../data/maths/duree-ecoulee';
import { CHOISIR_UNITE_LESSONS } from '../data/maths/choisir-unite';
import { MONNAIE_LESSONS } from '../data/maths/monnaie';
import { HEURE_LESSONS } from '../data/maths/heure';
import { PERIMETRE_LESSONS } from '../data/maths/perimetre';
import { AIRE_PERIMETRE_LESSONS } from '../data/maths/aire-perimetre';
import { NUMERATION_LESSONS, answerEstNumerique } from '../data/maths/numeration';
// Réexposé pour les vues qui décident d'un rendu numérique vs texte (ex. révision,
// #186) sans importer directement un module de données maths.
export { answerEstNumerique };
import { POSITION_LESSONS } from '../data/maths/position';
import { RANGER_LESSONS } from '../data/maths/ranger-entiers';
import { DECIMAUX_LESSONS } from '../data/maths/decimaux';
import { DROITE_GRADUEE_LESSONS } from '../data/maths/droite-graduee';
import { CHIFFRES_ROMAINS_LESSONS } from '../data/maths/chiffres-romains';
import { DONNEES_LESSONS } from '../data/maths/donnees';
import { renderFigure } from './figures';
import { DECIMAUX_ECRITURES_LESSONS } from '../data/maths/decimaux-ecritures';
import { DECIMAUX_ARRONDI_LESSONS } from '../data/maths/decimaux-arrondi';
import { DECIMAUX_FRACTIONS_USUELLES_LESSONS } from '../data/maths/decimaux-fractions-usuelles';
import { DECIMAUX_10_100_LESSONS } from '../data/maths/decimaux-10-100';
import { CALCUL_PARENTHESES_LESSONS } from '../data/maths/calcul-parentheses';
import { EGALITES_TROUS_LESSONS } from '../data/maths/egalites-trous';
import { PROGRAMME_CALCUL_LESSONS } from '../data/maths/programme-calcul';
import { SUITES_NOMBRES_LESSONS } from '../data/maths/suites-nombres';
import { SUITES_MOTIFS_LESSONS } from '../data/maths/suites-motifs';
import { FRACTIONS_LESSONS } from '../data/maths/fractions';
import { FRACTION_GRANDEUR_LESSONS } from '../data/maths/fraction-grandeur';
import { POSEE_LESSONS } from '../data/maths/posee';
import { DIVISION_POSEE_LESSONS } from '../data/maths/division-posee';
import { GEOMETRIE_LESSONS } from '../data/maths/geometrie';
import { CERCLE_LESSONS } from '../data/maths/cercle';
import { SOLIDE_LESSONS } from '../data/maths/solides';
import { GEOMETRIE_CM1_LESSONS } from '../data/maths/geometrie-cm1';
import { FIGURES_PROPRIETES_LESSONS } from '../data/maths/figures-proprietes';
import { SYMETRIE_LESSONS } from '../data/maths/symetrie-axiale';
import { ANGLES_LESSONS } from '../data/maths/angles';
import { PROBLEMES_LESSONS } from '../data/maths/problemes';
import { PROPORTIONNALITE_LESSONS } from '../data/maths/proportionnalite';
import { DIVISION_LESSONS, DIVISION_EUCLIDIENNE_LESSONS } from '../data/maths/division';
import { ETAYAGES_CALCUL_MENTAL } from '../data/maths/calcul-mental-etayage';
import { DIVISIBILITE_LESSONS } from '../data/maths/divisibilite';
import { MULTIPLES_LESSONS } from '../data/maths/multiples';
import { ORDRE_GRANDEUR_LESSONS } from '../data/maths/ordre-grandeur';
import { ESTIMER_SOMME_DIFFERENCE_LESSONS } from '../data/maths/estimer-somme-difference';
import type { LessonInput } from '../data/_shared';
import { trierParOrdre } from './ordre';
// Type SEUL (effacé à la compilation) : `core/etayage.ts` consomme, lui, les valeurs de
// ce module (`getLessonsByCategory`) — l'import croisé ne devient donc pas un cycle réel.
import type { EtayageEntree } from './etayage';

/* ---------- Types ---------- */

export type SchoolLevel = 'cp' | 'ce1' | 'ce2' | 'cm1' | 'cm2' | '6e';
export type SubjectId = string;
export type CategoryId = string;

export interface Subject {
	id: SubjectId;
	label: string;
}

export interface Category {
	id: CategoryId;
	label: string;
	subject: SubjectId;
	icon?: IconName; // pictogramme de la carte de catégorie (rendu par ui/icon.ts)
	// Mots-clés de recherche (#718) : ce qui doit mener l'enfant à l'ÉCRAN de la
	// catégorie (« dictée » → Orthographe, « tables » → Calcul mental). Même gate que les
	// leçons : chaque catégorie en porte au moins un.
	motsCles?: string[];
}

export interface LessonDef {
	id: string;
	label: string;
	// Libellé PAR NIVEAU (#436) — SURCROÎT optionnel : `label` reste le libellé par
	// défaut (le cas de la quasi-totalité des leçons, aucun champ à renseigner). À ne
	// remplir que quand la même leçon se NOMME différemment selon la classe, parce que
	// le vocabulaire de la notion diffère (« Clique sur le nom » au CE2 → « Clique sur le
	// nom noyau » au CM1, « noyau » étant du programme CM1). Résolu à l'AFFICHAGE par
	// `labelLecon(lesson, niveau)` (core/levels.ts) ; un site qui n'a pas de niveau sous
	// la main affiche `label`, qui doit donc rester juste à tous les niveaux (formulation
	// la plus neutre) — la dégradation est une perte de précision, jamais un contresens.
	// CONTRAT, donc : dès qu'une leçon déclare `labelNiveau`, son `label` de base est vrai à
	// CHACUN de ses `levels`. Ce qui ne vaut qu'à un niveau — une borne de plage (« jusqu'à
	// 10 000 », fausse au CM1), un terme du programme d'une seule classe (« noyau ») — va dans
	// `labelNiveau`, jamais dans `label` (#777, critère 3).
	// EXCEPTION, les leçons du moteur historique rouvertes au CM1 (#753) : leur `label` doit
	// rester le titre de la fiche CE2 (#722, tenu par tests/libelle-affiche.test.ts), et le
	// critère 22 de #753 interdit de le changer. Il est donc faux au CM1 pour
	// `math-soustraire-9-19-29` et `math-multiplier-20-30-40`. Ce n'est pas un contresens
	// visible : tout affichage d'une leçon passe un niveau (`libelleAffiche`,
	// `labelLecon(…, niveau)`), et les chemins sans niveau de core/lessons.ts (`THEMES`,
	// `bilanHTML(numero)`, `buildFiches`) n'ont aucun appelant d'écran (relevé du
	// 24/12/2026). Un nouvel affichage de ces leçons doit donc passer le niveau.
	labelNiveau?: Partial<Record<SchoolLevel, string>>;
	// Libellé IMPRIMÉ (#777, critère 19) — surcroît optionnel, sur le modèle de `label` /
	// `labelNiveau`. À ne remplir que quand le libellé d'écran décrit un GESTE d'écran
	// (« Clique sur le verbe », « Familles de mots à relier ») : le papier n'a ni mot à
	// toucher ni colonnes à relier, et le titre y mentirait. Résolu par
	// `labelImpressionLecon(lesson, niveau)` (core/levels.ts), que lisent les SEULS chemins
	// d'impression (titre de bloc du bilan imprimé, titre de fiche imprimée) ; l'écran garde
	// `labelLecon`, où le geste est vrai. Absent ⇒ le libellé d'écran, qui est alors juste
	// sur les deux supports. Tenu par `tests/impression-gate.test.ts`.
	labelImpression?: string;
	labelImpressionNiveau?: Partial<Record<SchoolLevel, string>>;
	subject: SubjectId;
	category: CategoryId;
	// Niveaux scolaires supportés par la leçon (#225). Ensemble explicite : la
	// plupart restent CE2-only (`['ce2']`) ; une leçon multi-niveaux liste tous
	// les niveaux qu'elle couvre. Résolu via `effectiveLevel` (core/levels.ts).
	levels: SchoolLevel[];
	exerciseType: ExerciseType;
	// Rubrique facultative : sous-section au sein d'une catégorie (#109). Sert à
	// regrouper les leçons à l'écran (ex. conjugaison par temps, orthographe
	// « Les accords »). Une leçon sans rubrique s'affiche à plat.
	rubrique?: string;
	// Exclue du sprint chronométré (#104) : leçons « découverte » à figure / lecture
	// d'énoncé, incompatibles avec la pression du chrono (en plus des posées/tuiles/
	// problèmes déjà écartées par leur type).
	excludeFromSprint?: boolean;
	// Repère de difficulté affiché sur la carte de leçon (#205) : signale une leçon
	// plus exigeante (charge cognitive élevée, notion vue en avance). La navigation
	// pose un badge « plus dur » ; n'influe pas sur la génération.
	repere?: 'plus-difficile';
	// Étayage de la NOTION (#490) : ce qu'on montre à un enfant qui bute — contenu
	// rédigé et/ou exemple à dérouler, par niveau et par mode. Porté par la DONNÉE de
	// la leçon (`src/data/<matiere>/`) et remonté tel quel par `toLessonDefs`, comme
	// `exerciseType` : pas de table centrale, qui dériverait des leçons qu'elle décrit.
	// Absent = pas de panneau du tout pour cette leçon (dégradation propre voulue :
	// jamais de repli sur un exemple générique de la famille de moteur).
	etayage?: EtayageEntree[];
	// Mots-clés de RECHERCHE côté enfant (#718) : ce que l'enfant, le parent ou
	// l'enseignant DIT pour désigner la leçon (« fois », « les euros », « a ou à »), là où
	// le libellé porte le vocabulaire de la notion. Portés par la DONNÉE de la leçon et
	// remontés tels quels par `toLessonDefs`, comme `etayage`. Optionnel dans le TYPE
	// (fixtures de tests, leçons injectées), mais OBLIGATOIRE dans le catalogue réel :
	// `tests/mots-cles-gate.test.ts` fait échouer `npm test` sur une leçon sans mot-clé.
	motsCles?: string[];
}

export interface BilanConfig {
	id: string;
	label: string;
	lessonIds: string[];
	questionsPerLesson: number | 'all';
	// Mode de lancement d'une sélection de leçons (#64) : un bilan « papier/écran »
	// à son rythme, ou un sprint chronométré de 5 min alimenté par ces leçons.
	// Champ optionnel : un favori enregistré avant #64 (sans `mode`) est un bilan.
	mode?: 'bilan' | 'sprint';
	// Catégorie de rattachement d'un favori (#65) : renseignée quand toutes les
	// leçons cochées appartiennent à une même catégorie (composeur scopé OU
	// sélection mono-catégorie depuis l'accueil). Le favori s'affiche alors dans
	// cette catégorie en plus de l'accueil. Absente = bilan multi-catégories
	// (ou favori antérieur à #65) → accueil seulement.
	categoryId?: CategoryId;
}

/* Mode effectif d'un BilanConfig (favori legacy sans `mode` = bilan). */
export function bilanMode(config: BilanConfig): 'bilan' | 'sprint' {
	return config.mode ?? 'bilan';
}

/* ---------- Fabrique de LessonDef (#373) ----------
   Une vingtaine de familles de leçons partageaient la MÊME construction
   `LessonInput -> LessonDef` : recopier id/label/exerciseType, fixer subject et
   category, poser levels puis les champs optionnels. `LessonInput` (#347) avait
   centralisé l'ENTRÉE, pas cette SORTIE. `toLessonDefs` factorise le mapping et
   supprime le risque d'oubli d'un champ à l'ajout d'une famille.

   Chaque champ variable est soit une valeur FIXE (commune à toute la famille),
   soit une fonction `(input) => valeur` quand il DÉRIVE de la donnée (niveaux
   d'un moteur calibré, rubrique portée par l'entrée, exclusion du sprint…). Les
   champs optionnels résolus à `undefined` sont OMIS — sortie identique, champ par
   champ, à l'écriture manuelle précédente. */
type Resolvable<T, I> = T | ((input: I) => T);

interface LessonDefOptions<I extends LessonInput> {
	subject: SubjectId;
	category: CategoryId;
	levels?: Resolvable<SchoolLevel[], I>; // défaut ['ce2'] (le cas courant)
	rubrique?: Resolvable<string | undefined, I>;
	excludeFromSprint?: Resolvable<boolean | undefined, I>;
	repere?: Resolvable<'plus-difficile' | undefined, I>;
}

function resolve<T, I>(r: Resolvable<T, I> | undefined, input: I): T | undefined {
	// Le cast est nécessaire (pas un raccourci masquant un bug) : `T` étant générique,
	// TS ne peut pas restreindre `T | ((input: I) => T)` via `typeof === 'function'`
	// (il ne sait pas prouver que `T` n'est jamais lui-même un type fonction). C'est
	// sûr tant que les champs résolus restent non-fonctions (levels/rubrique/
	// excludeFromSprint/repere) ; un futur champ résolvable de type fonction romprait
	// cette disambiguation et imposerait un discriminant explicite.
	return typeof r === 'function' ? (r as (input: I) => T)(input) : r;
}

function toLessonDefs<I extends LessonInput>(inputs: I[], opts: LessonDefOptions<I>): LessonDef[] {
	return inputs.map((input) => {
		const def: LessonDef = {
			id: input.id,
			label: input.label,
			subject: opts.subject,
			category: opts.category,
			levels: resolve(opts.levels, input) ?? ['ce2'],
			exerciseType: input.exerciseType,
		};
		// Libellés par niveau (#436) et imprimés (#777) : recopiés de l'ENTRÉE, comme
		// l'étayage ci-dessous — ils nomment UNE leçon, jamais toute une famille.
		if (input.labelNiveau !== undefined) def.labelNiveau = input.labelNiveau;
		if (input.labelImpression !== undefined) def.labelImpression = input.labelImpression;
		if (input.labelImpressionNiveau !== undefined)
			def.labelImpressionNiveau = input.labelImpressionNiveau;
		const rubrique = resolve(opts.rubrique, input);
		if (rubrique !== undefined) def.rubrique = rubrique;
		const excludeFromSprint = resolve(opts.excludeFromSprint, input);
		if (excludeFromSprint !== undefined) def.excludeFromSprint = excludeFromSprint;
		const repere = resolve(opts.repere, input);
		if (repere !== undefined) def.repere = repere;
		// Étayage (#490) : recopié de l'ENTRÉE, comme id/label/exerciseType — il décrit la
		// notion d'UNE leçon, donc jamais une valeur commune à toute une famille.
		if (input.etayage !== undefined) def.etayage = input.etayage;
		// Mots-clés de recherche (#718) : même régime que l'étayage, propres à UNE leçon.
		if (input.motsCles !== undefined) def.motsCles = input.motsCles;
		return def;
	});
}

/* ---------- Helpers math ---------- */

/* Vérifie une réponse numérique (accepte la virgule comme séparateur décimal). */
function checkMath(_exercise: Exercise, input: string): boolean {
	if (!('answer' in _exercise)) return false; // jamais 'posed' ici (garde de type)
	const norm = (s: string) => s.trim().replace(',', '.');
	return Number(norm(input)) === Number(norm(_exercise.answer));
}

/* Fabrique un ExerciseType pour une leçon math (wrapping de bilanQ).
   `consigne` (#777, critère 4) : consigne d'action de la leçon, lue par le bilan, la
   révision et la séance partagée (`consignePourNiveau`). La fiche historique de ces leçons
   (`LESSONS_CALCUL_MENTAL`, core/lessons.ts) garde la sienne : rendue à part, elle ne lit
   pas ce champ.
   Le niveau demandé (`opts.level`) part à `bilanQ` (#753) : une leçon CE2 rouverte au CM1
   y tire sa version CM1, comme par `genLessonItem` et par sa fiche. Une leçon sans version
   CM1 l'ignore. */
function mathType(num: number, consigne: ConsigneFiche): ExerciseType {
	return {
		consigne,
		generate(opts?: GenerateOpts): Exercise {
			const item = bilanQ(num, opts?.level)!;
			return { type: 'text', question: item.text, answer: String(item.answer) };
		},
		check: checkMath,
	};
}

/* Mapping string ID → numéro interne bilanQ (utilisé par le sprint). */
export const MATH_LESSON_NUM: Record<string, number> = {
	'math-tables-addition': 1,
	'math-complements': 2,
	'math-doubles': 3,
	'math-moities': 4,
	'math-ajouter-9-19-29': 5,
	'math-soustraire-9-19-29': 6,
	'math-tables-multiplication': 7,
	'math-moitie-pair': 8,
	'math-multiples-25': 9,
	'math-decompo-60': 10,
	'math-dizaines-centaines': 11,
	'math-multiplier-10-100': 12,
	'math-multiplier-4-8': 13,
	'math-multiplier-20-30-40': 14,
	'math-decomposer-multiplication': 15,
	// Calcul mental CM1 (#241) : numéros bilanQ prolongeant la série CE2.
	'math-multiples-50': 16,
	'math-diviser-10-100': 17,
};

/* ---------- Sujets et catégories ---------- */

export const SUBJECTS: Subject[] = [
	{ id: 'math', label: 'Mathématiques' },
	{ id: 'francais', label: 'Français' },
];

/* Catégorie d'orthographe : ses « leçons » sont dynamiques (leçons prédéfinies +
   listes du profil) et ne passent pas par le pipeline LessonDef/generate. */
export const ORTHO_CATEGORY_ID = 'fr-orthographe';

export const CATEGORIES: Category[] = [
	// Mathématiques — découpage des 4 grandes catégories du manuel CE2 (#92),
	// complété par le « Calcul mental » historique. ⚠ « Calcul » (math-calcul,
	// opérations posées) est distinct du « Calcul mental » (math-calcul-mental).
	// Les nouvelles catégories arrivent vides : leurs leçons suivront par issue.
	// `motsCles` (#718) : ce que l'enfant tape pour arriver à l'ÉCRAN de la catégorie.
	{
		id: 'math-numeration',
		label: 'Numération',
		subject: 'math',
		icon: 'list-numbers',
		motsCles: ['nombres', 'grands nombres', 'fractions', 'décimaux', 'virgule', 'compter'],
	},
	{
		id: 'math-calcul',
		label: 'Calcul',
		subject: 'math',
		icon: 'plus-minus',
		motsCles: [
			'poser une opération',
			'addition posée',
			'soustraction posée',
			'multiplication posée',
			'en colonne',
			'opérations',
		],
	},
	{
		id: 'math-calcul-mental',
		label: 'Calcul mental',
		subject: 'math',
		icon: 'brain',
		motsCles: ['calcul de tête', 'tables', 'de tête', 'astuces', 'calcul rapide'],
	},
	// Algèbre (#826, décision du mainteneur du 30/12/2026) : le nom du chapitre des manuels
	// CM1 2025, qui y regroupent nombre manquant, lettre, programme de calcul et suites. Le
	// domaine continue au CM2. N'a de leçons qu'en CM1 → « Bientôt disponible » sous un
	// profil CE2 (automatique, catalogue vide, comme `math-donnees`). Icône `puzzle-piece` :
	// la pièce qui manque, prise dans le jeu Phosphor déjà présent (aucun picto « x » ni
	// « fonction » n'y est).
	{
		id: 'math-algebre',
		label: 'Algèbre',
		subject: 'math',
		icon: 'puzzle-piece',
		motsCles: [
			'nombre caché',
			'nombre manquant',
			'lettre',
			'suites',
			'suite de nombres',
			'suite de dessins',
			'programme de calcul',
		],
	},
	{
		id: 'math-grandeurs-mesures',
		label: 'Grandeurs et mesures',
		subject: 'math',
		icon: 'ruler',
		motsCles: [
			'mesures',
			'conversions',
			'unités',
			'euros',
			'monnaie',
			'heure',
			'litres',
			'périmètre',
		],
	},
	{
		id: 'math-geometrie',
		label: 'Géométrie',
		subject: 'math',
		icon: 'shapes',
		motsCles: ['formes', 'figures', 'solides', 'triangle', 'carré', 'cercle', 'angles'],
	},
	{
		id: 'math-problemes',
		label: 'Résolution de problèmes',
		subject: 'math',
		icon: 'lightbulb',
		motsCles: ['problème', 'problèmes', 'énoncé', 'texte', 'exercice avec texte'],
	},
	// Organisation et gestion de données (#257) : lecture de tableaux / diagrammes en
	// barres. N'a de leçons qu'en CM1 → affiche « Bientôt disponible » sous un profil CE2
	// (automatique, catalogue vide). Icône `table` (pas de picto « graphique » dans la
	// famille Phosphor actuelle ; `table` évoque au plus près l'organisation de données).
	{
		id: 'math-donnees',
		label: 'Organisation et gestion de données',
		subject: 'math',
		icon: 'table',
		motsCles: ['tableau', 'graphique', 'diagramme', 'données'],
	},
	// Français — 4 catégories du manuel CE2, dans l'ordre canonique. Grammaire et
	// Vocabulaire (FR-A, #107) sont le prérequis structurel des futures leçons de
	// contenu : elles arrivent VIDES (la navigation affiche « Bientôt disponible »,
	// aucun trophée ni bilan n'est généré tant qu'elles n'ont pas de leçon).
	{
		id: 'fr-grammaire',
		label: 'Grammaire',
		subject: 'francais',
		icon: 'text',
		motsCles: [
			'les phrases',
			'les mots',
			'nature des mots',
			'le sujet du verbe',
			'classes de mots',
		],
	},
	{
		id: 'fr-conjugaison',
		label: 'Conjugaison',
		subject: 'francais',
		icon: 'clock-clockwise',
		motsCles: [
			'les verbes',
			'conjuguer',
			'les temps',
			'présent',
			'futur',
			'imparfait',
			'passé composé',
		],
	},
	// « dictée » mène ici : les dictées de mots (prédéfinies et listes du parent) vivent
	// dans cette catégorie sans être des LessonDef (#718, critère 5).
	{
		id: ORTHO_CATEGORY_ID,
		label: 'Orthographe',
		subject: 'francais',
		icon: 'pencil',
		motsCles: [
			'dictée',
			'dictées',
			'les mots',
			'mots de la semaine',
			'écrire sans faute',
			'accords',
			'homophones',
		],
	},
	{
		id: 'fr-vocabulaire',
		label: 'Vocabulaire',
		subject: 'francais',
		icon: 'translate',
		motsCles: [
			'les mots',
			'le sens des mots',
			'synonymes et contraires',
			"l'alphabet",
			'familles de mots',
		],
	},
];

/* ---------- Catalogue des leçons math ---------- */

/* Étayage de la notion (#490) des leçons du moteur historique : posé APRÈS coup, par id,
   plutôt qu'inscrit dans chaque littéral. Ces leçons n'ont pas de module de données où
   loger leur contenu (elles vivent ici), et dix-sept blocs de prose transformeraient cet
   index en fichier de contenu. Une leçon absente de la table n'a simplement pas de
   panneau — la dégradation propre voulue par #490, rien à écrire pour l'obtenir. */
function avecEtayage(defs: LessonDef[]): LessonDef[] {
	return defs.map((d) => {
		const etayage = ETAYAGES_CALCUL_MENTAL[d.id];
		return etayage ? { ...d, etayage } : d;
	});
}

const MATH_LESSONS: LessonDef[] = avecEtayage([
	{
		id: 'math-tables-addition',
		label: "Les tables d'addition",
		motsCles: ['plus', 'de tête', 'additionner'],
		subject: 'math',
		category: 'math-calcul-mental',
		levels: ['ce2'],
		exerciseType: mathType(1, 'Calcule de tête la somme.'),
	},
	{
		id: 'math-complements',
		label: 'Les compléments',
		motsCles: ['compléter à 10', 'compléter à 100', 'il manque combien'],
		subject: 'math',
		category: 'math-calcul-mental',
		levels: ['ce2'],
		exerciseType: mathType(2, 'Trouve le nombre qui complète à 10, à 100 ou à 1\u202F000.'),
	},
	{
		id: 'math-doubles',
		label: 'Les doubles',
		motsCles: ['double de', 'fois 2'],
		subject: 'math',
		category: 'math-calcul-mental',
		levels: ['ce2'],
		exerciseType: mathType(3, 'Calcule de tête le double du nombre.'),
	},
	{
		id: 'math-moities',
		label: 'Les moitiés',
		motsCles: ['moitié de', 'diviser par 2'],
		subject: 'math',
		category: 'math-calcul-mental',
		levels: ['ce2'],
		exerciseType: mathType(4, 'Calcule de tête la moitié du nombre.'),
	},
	/* Six leçons CE2 rouvertes au CM1 (#753) : `levels: ['ce2', 'cm1']`, même id, version
	   CM1 distincte tirée par `bilanQ` et rendue par sa propre fiche (`VERSIONS_CM1`,
	   core/lessons.ts). Le CM1 lit un libellé (`labelNiveau`) et une consigne
	   (`consigneParNiveau`) écrits pour lui là où ceux du CE2 seraient faux ou incomplets ;
	   `label` reste le titre de la fiche CE2 (#722 : un seul nom par leçon), et le CE2 est déclaré
	   aussi, comme pour `num-situer-10000` : chaque classe servie lit un libellé écrit pour elle. */
	{
		id: 'math-ajouter-9-19-29',
		label: 'Ajouter 9, 19, 29 (et 8, 18, 28)',
		labelNiveau: {
			ce2: 'Ajouter 9, 19, 29 (et 8, 18, 28)',
			cm1: 'Ajouter 9, 19, 29, 39 (et 8, 18, 28, 38)',
		},
		motsCles: ['plus 9', 'plus 8', 'astuce', 'de tête'],
		subject: 'math',
		category: 'math-calcul-mental',
		levels: ['ce2', 'cm1'],
		exerciseType: mathType(5, 'Calcule de tête la somme.'),
	},
	{
		id: 'math-soustraire-9-19-29',
		label: 'Soustraire 9, 19, 29, 39 et un petit nombre',
		labelNiveau: {
			ce2: 'Soustraire 9, 19, 29, 39 et un petit nombre',
			cm1: 'Soustraire 9, 19, 29, 39 (et 8, 18, 28, 38)',
		},
		motsCles: ['moins 9', 'moins 8', 'astuce', 'de tête'],
		subject: 'math',
		category: 'math-calcul-mental',
		levels: ['ce2', 'cm1'],
		exerciseType: mathType(6, 'Calcule de tête le résultat.'),
	},
	{
		id: 'math-tables-multiplication',
		label: 'Les tables de multiplication',
		motsCles: ['fois', 'de tête', 'table de 2', 'table de 7'],
		subject: 'math',
		category: 'math-calcul-mental',
		levels: ['ce2'],
		exerciseType: mathType(7, 'Calcule de tête le produit.'),
	},
	{
		id: 'math-moitie-pair',
		label: "La moitié d'un nombre pair",
		motsCles: ['diviser par 2', 'de tête'],
		subject: 'math',
		category: 'math-calcul-mental',
		levels: ['ce2'],
		exerciseType: mathType(8, 'Calcule de tête la moitié du nombre pair.'),
	},
	{
		id: 'math-multiples-25',
		label: 'Les multiples de 25',
		motsCles: ['table de 25', 'fois 25'],
		subject: 'math',
		category: 'math-calcul-mental',
		levels: ['ce2'],
		exerciseType: mathType(9, 'Calcule de tête le produit par 25.'),
	},
	{
		id: 'math-decompo-60',
		label: 'Décompositions multiplicatives de 60',
		motsCles: ['fois', 'table', 'diviseurs de 60'],
		subject: 'math',
		category: 'math-calcul-mental',
		levels: ['ce2'],
		exerciseType: mathType(
			10,
			'Trouve le nombre qui manque dans la multiplication pour obtenir 60.',
		),
	},
	{
		id: 'math-dizaines-centaines',
		label: 'Ajouter, soustraire des dizaines et des centaines',
		motsCles: ['plus', 'moins', 'de tête', 'calcul rapide'],
		subject: 'math',
		category: 'math-calcul-mental',
		levels: ['ce2'],
		exerciseType: mathType(11, 'Calcule de tête chaque opération.'),
	},
	{
		id: 'math-multiplier-10-100',
		label: 'Multiplier par 10, par 100',
		labelNiveau: {
			ce2: 'Multiplier par 10, par 100',
			cm1: 'Multiplier par 10, par 100, par 1\u202F000',
		},
		motsCles: ['fois 10', 'fois 100', 'zéro'],
		subject: 'math',
		category: 'math-calcul-mental',
		levels: ['ce2', 'cm1'],
		exerciseType: mathType(
			12,
			consigneParNiveau({
				ce2: 'Calcule de tête le produit par 10 ou par 100.',
				cm1: 'Calcule de tête le produit par 10, par 100 ou par 1\u202F000.',
			}),
		),
	},
	{
		id: 'math-multiplier-4-8',
		label: 'Multiplier par 4, par 8',
		motsCles: ['fois 4', 'fois 8', 'doubler'],
		subject: 'math',
		category: 'math-calcul-mental',
		levels: ['ce2', 'cm1'],
		exerciseType: mathType(13, 'Calcule de tête le produit par 4 ou par 8.'),
	},
	{
		id: 'math-multiplier-20-30-40',
		label: 'Multiplier par 20, par 30, par 40',
		labelNiveau: {
			ce2: 'Multiplier par 20, par 30, par 40',
			cm1: 'Multiplier par des dizaines et des centaines',
		},
		motsCles: ['fois 20', 'fois 30', 'fois 40'],
		subject: 'math',
		category: 'math-calcul-mental',
		levels: ['ce2', 'cm1'],
		exerciseType: mathType(
			14,
			consigneParNiveau({
				ce2: 'Calcule de tête le produit par 20, par 30 ou par 40.',
				cm1: 'Calcule de tête le produit par des dizaines ou des centaines (comme 60 ou 400).',
			}),
		),
	},
	{
		id: 'math-decomposer-multiplication',
		label: 'Décomposer pour calculer une multiplication',
		motsCles: ['fois', 'astuce', 'table'],
		subject: 'math',
		category: 'math-calcul-mental',
		levels: ['ce2', 'cm1'],
		exerciseType: mathType(15, 'Calcule le produit en le décomposant.'),
	},
]);

/* ---------- Calcul mental CM1 (#241) ----------
   Deux leçons CM1 sur le moteur historique (bilanQ) : « Les multiples de 50 »
   (clone CM1 des multiples de 25) et « Diviser par 10, par 100 » (symétrique de
   « Multiplier par 10, par 100 », quotients ENTIERS uniquement). Distinctes des
   leçons CE2 (numéros bilanQ 16/17), taguées CM1 — visibles quand la classe est CM1. */
const MATH_LESSONS_CM1: LessonDef[] = avecEtayage([
	{
		id: 'math-multiples-50',
		label: 'Les multiples de 50',
		motsCles: ['table de 50', 'fois 50'],
		subject: 'math',
		category: 'math-calcul-mental',
		levels: ['cm1'],
		exerciseType: mathType(16, 'Calcule de tête le produit par 50.'),
	},
	{
		id: 'math-diviser-10-100',
		label: 'Diviser par 10, par 100',
		motsCles: ['divisé par', 'zéro'],
		subject: 'math',
		category: 'math-calcul-mental',
		levels: ['cm1'],
		exerciseType: mathType(17, 'Calcule de tête le quotient par 10 ou par 100.'),
	},
]);

/* ---------- Catalogue des leçons « Grandeurs et mesures » (#89, #96) ----------
   Moteur moderne (ExerciseType), hors du pipeline bilanQ : le rendu passe par
   genLessonItem (item numérique) et buildLessonFiche (liste générique).
   Conversions d'unités (#89) + monnaie (#96). */
const GRANDEURS_LESSONS: LessonDef[] = [
	// Conversions d'unités (#89) : niveaux DÉRIVÉS du moteur calibré (#225/#287). Le CM1
	// est désormais surfacé (#248 : les conversions y ajoutent les résultats décimaux, plus
	// les unités CM1 déjà calibrées) → CE2 + CM1. Cf. ordre pédagogique math.cm1 (#208).
	...toLessonDefs(MESURE_LESSONS, {
		subject: 'math',
		category: 'math-grandeurs-mesures',
		levels: (d) => d.exerciseType.levels ?? ['ce2'],
	}),
	// Choisir l'unité (#754) : QCM calibré CE2 + CM1 (une liste d'unités par classe),
	// niveaux DÉRIVÉS du moteur.
	...toLessonDefs(CHOISIR_UNITE_LESSONS, {
		subject: 'math',
		category: 'math-grandeurs-mesures',
		levels: (d) => d.exerciseType.levels ?? ['ce2'],
	}),
	// Durée écoulée (#252) : leçon CM1-only, hors sprint (deux champs + lecture d'énoncé),
	// sur le runner « problème ». Niveaux dérivés du moteur (['cm1']).
	...toLessonDefs(DUREE_ECOULEE_LESSONS, {
		subject: 'math',
		category: 'math-grandeurs-mesures',
		levels: (d) => d.exerciseType.levels ?? ['cm1'],
		excludeFromSprint: (d) => d.excludeFromSprint,
	}),
	// Monnaie (#96) : CM1 non surfacé (relève du déploiement CM1 de la notion), alors même
	// que « Je rends la monnaie » est calibrée → `levels: ['ce2']` (défaut), mappée à part.
	...toLessonDefs(MONNAIE_LESSONS, {
		subject: 'math',
		category: 'math-grandeurs-mesures',
	}),
	// Lecture de l'heure (#88) et périmètre (#99) : niveaux DÉRIVÉS du moteur (#754). La
	// lecture de l'heure et `mes-perimetre-cotes` sont calibrées CE2 + CM1 ; les deux autres
	// leçons de périmètre restent CE2 (aucun `levels` sur leur moteur).
	...toLessonDefs([...HEURE_LESSONS, ...PERIMETRE_LESSONS], {
		subject: 'math',
		category: 'math-grandeurs-mesures',
		levels: (d) => d.exerciseType.levels ?? ['ce2'],
	}),
	// Aire et périmètre (#253) : leçon CM1-only, 100 % comptage sur quadrillage. Mappée
	// SÉPARÉMENT (levels ['cm1'] explicites) pour ne pas surfacer de niveau CM1 sur les
	// leçons CE2 voisines. Exclue du sprint (comptage soigné + vrai/faux devinables).
	...toLessonDefs(AIRE_PERIMETRE_LESSONS, {
		subject: 'math',
		category: 'math-grandeurs-mesures',
		levels: ['cm1'],
		excludeFromSprint: (d) => d.excludeFromSprint,
	}),
];

/* ---------- Catalogue des leçons « Numération » (#98, #94, #448) ----------
   Situer un nombre (#98 : comparer/encadrer/intercaler, modes saisie/tuiles),
   valeur de position / décomposition (#94 : mono-mode saisie) et ORDONNER une
   série d'entiers (#448 : mono-mode tuiles, runner ui/lecon-ordre.ts). Le rendu
   fiche/bilan/sprint utilise le mode saisie (item texte ou numérique) ; le mode
   tuiles (#98) est un runner d'écran dédié (ui/lecon-tuiles.ts). */
const NUMERATION_LESSONS_DEFS: LessonDef[] = toLessonDefs(
	[...NUMERATION_LESSONS, ...POSITION_LESSONS, ...RANGER_LESSONS],
	{
		subject: 'math',
		category: 'math-numeration',
		// Niveaux dérivés du moteur (#225) : une leçon « calibrée » (combinateur
		// `calibrated`) expose ses niveaux ; sinon le `levels` explicite du descripteur
		// (ex. la décompo multiplicative CM1-only, #240) ; à défaut CE2.
		levels: (d) => d.exerciseType.levels ?? d.levels ?? ['ce2'],
	},
);

/* ---------- Catalogue des leçons « Numération » — Nombres décimaux (#246, CM1) ----------
   Premier contact avec le nombre décimal général (au-delà de la monnaie du CE2) :
   numération de position décimale + rôle du zéro, puis comparer / encadrer / ranger.
   Toutes CM1-only (le CE2 ne bouge pas), regroupées sous la rubrique « Nombres
   décimaux ». Borne dure = centièmes (jamais de millièmes). */
const DECIMAUX_LESSONS_DEFS: LessonDef[] = toLessonDefs(DECIMAUX_LESSONS, {
	subject: 'math',
	category: 'math-numeration',
	levels: ['cm1'],
	rubrique: 'Nombres décimaux',
});

/* ---------- Numération — Nombres décimaux : écritures équivalentes (#247, CM1) ----------
   Poursuit la rubrique « Nombres décimaux » (#246) : correspondance fraction décimale ↔
   écriture à virgule (grille 10×10), fractions décimales > 1, décomposition. CM1-only. */
const DECIMAUX_ECRITURES_LESSONS_DEFS: LessonDef[] = toLessonDefs(DECIMAUX_ECRITURES_LESSONS, {
	subject: 'math',
	category: 'math-numeration',
	levels: ['cm1'],
	rubrique: 'Nombres décimaux',
});

/* ---------- Numération — Nombres décimaux : arrondi et fractions usuelles (#756, CM1) ----------
   Partie entière et arrondi à l'entier le plus proche (saisie + QCM) ; fractions usuelles
   (1/2, 1/4, 3/4, 1/10) ↔ écriture à virgule (QCM, deux sens). CM1-only, même rubrique. */
const DECIMAUX_CM1_SUITE_LESSONS_DEFS: LessonDef[] = toLessonDefs(
	[...DECIMAUX_ARRONDI_LESSONS, ...DECIMAUX_FRACTIONS_USUELLES_LESSONS],
	{
		subject: 'math',
		category: 'math-numeration',
		levels: ['cm1'],
		rubrique: 'Nombres décimaux',
	},
);

/* ---------- Numération — Droite graduée (#256 CM1, #447 CE2) ----------
   Placer un nombre sur une portion de droite graduée (brique interactive, runner dédié
   ui/lecon-droite-graduee.ts). Deux leçons : ENTIERS à plat, ouverte au CE2 (#447 —
   objectif explicite du programme CE2 2025) et recalibrée par niveau (fenêtres de 10 et
   100 sous 10 000 au CE2, grands nombres au CM1) ; DÉCIMAUX CM1-only, sous la rubrique
   « Nombres décimaux » (poursuit le fil #246/#247). Niveaux DÉRIVÉS du moteur (#225) :
   la leçon calibrée expose les clés de sa table, la CM1-only son `levels` en dur. Hors
   sprint (runner dédié, cf. isDroiteGradueeLesson). */
const DROITE_GRADUEE_LESSONS_DEFS: LessonDef[] = toLessonDefs(DROITE_GRADUEE_LESSONS, {
	subject: 'math',
	category: 'math-numeration',
	levels: (d) => d.exerciseType.levels ?? ['cm1'],
	rubrique: (d) => d.rubrique,
});

/* ---------- Numération — les chiffres romains (#717, CM1) ----------
   Un SECOND système de numération, non positionnel, sur toute l'étendue 1-3999. À plat
   dans la catégorie (pas de rubrique : c'est une leçon isolée, pas un fil comme les
   décimaux ou les fractions). CM1-only, niveaux dérivés du moteur.

   EXCLUE du sprint, comme aire-perimetre et la lecture de données : écrire MMMCMXCIX
   suppose de décomposer le nombre rang par rang puis de choisir ses signes — une
   transposition à plusieurs pas, pas l'automatisme « une réponse à la fois » que le
   chrono récompense. La leçon reste jouée en fiche, bilan et révision, où la correction
   nomme la règle enfreinte (ce que l'écran de sprint ne sait pas montrer). */
const CHIFFRES_ROMAINS_LESSONS_DEFS: LessonDef[] = toLessonDefs(CHIFFRES_ROMAINS_LESSONS, {
	subject: 'math',
	category: 'math-numeration',
	levels: (d) => d.exerciseType.levels ?? ['cm1'],
	excludeFromSprint: true,
});

/* ---------- Organisation et gestion de données (#257, CM1) ----------
   Deux leçons CM1-only de LECTURE de données, en saisie chiffrée : lire une barre sur un axe
   gradué, lire une cellule d'un tableau à double entrée. Ce sont de simples exercices `text`
   portant une `figure` (diagramme SVG / tableau HTML), corrigés par le chemin de saisie
   générique (pas de runner ni d'exerciseKind dédiés). EXCLUES du sprint (`excludeFromSprint`,
   comme aire-perimetre / divisibilité) : lecture d'une figure + d'un énoncé, incompatible avec
   la pression du chrono « une réponse à la fois ». */
const DONNEES_LESSONS_DEFS: LessonDef[] = toLessonDefs(DONNEES_LESSONS, {
	subject: 'math',
	category: 'math-donnees',
	levels: ['cm1'],
	excludeFromSprint: true,
});

/* ---------- Catalogue des leçons « Numération » — Fractions (#200, CM1 #249) ----------
   Programme cycle 2 rénové 2025 : au CE2 fractions < 1, dénominateur ≤ 12. Sens, collection,
   bande graduée, égalités, comparaison et addition (même dénominateur). Regroupées sous la
   rubrique « Fractions » (les autres leçons de Numération restent à plat).
   Multi-niveaux (#249) : les 6 leçons de base sont ouvertes au CM1 (dérivées du moteur pour
   les calibrées collection/bande/addition, défaut ['ce2','cm1'] pour les autres), et trois
   leçons « fractions comme nombres » (impropres, décomposition, encadrement) sont CM1-only
   (`cm1Only` → levels ['cm1']). Le CE2 reste borné à < 1. */
const FRACTIONS_LESSONS_DEFS: LessonDef[] = toLessonDefs(FRACTIONS_LESSONS, {
	subject: 'math',
	category: 'math-numeration',
	levels: (d) => d.exerciseType.levels ?? ['ce2', 'cm1'],
	rubrique: 'Fractions',
});

/* Fraction d'une GRANDEUR (#758), CM1 seul : « un quart de 20 € » (palier 1, fraction
   unitaire), puis « trois quarts de 20 € » (palier 2, leçon distincte). Même rubrique
   « Fractions » ; le palier 2 garde deux étapes en tête, d'où son exclusion du sprint,
   transmise depuis l'entrée. Famille à part de `FRACTIONS_LESSONS` : celle-ci ne transmet
   pas l'exclusion du sprint, et ses leçons ne bougent pas (critère 12). */
const FRACTION_GRANDEUR_LESSONS_DEFS: LessonDef[] = toLessonDefs(FRACTION_GRANDEUR_LESSONS, {
	subject: 'math',
	category: 'math-numeration',
	levels: ['cm1'],
	rubrique: 'Fractions',
	excludeFromSprint: (d) => d.excludeFromSprint,
});

/* ---------- Catalogue des leçons « Résolution de problèmes » (#199, CM1 #255) ----------
   Énoncés générés par gabarits (structures de Vergnaud). Runner dédié, un
   problème à la fois ; réponse numérique. Exclus du sprint chronométré.
   Niveaux DÉRIVÉS du moteur (`exerciseType.levels`, comme les leçons multi-niveaux) :
   quatre structures sont ouvertes au CM1 en décimal (#255) et déclarent ['ce2','cm1'] ;
   les autres restent CE2-only (défaut ['ce2']).
   Proportionnalité CM1 (#258) : deux leçons CM1-only rangées ici — « Est-ce
   proportionnel ? » (QCM Oui/Non, EXCLUE du sprint : devinable à 50 %) et « Problèmes de
   proportionnalité » (runner problème). L'exclusion du sprint est donc transmise depuis
   l'entrée ; les six leçons historiques ne la déclarent pas, elles restent inchangées. */
const PROBLEMES_INPUTS: (LessonInput & { excludeFromSprint?: boolean })[] = [
	...PROBLEMES_LESSONS,
	...PROPORTIONNALITE_LESSONS,
];
const PROBLEMES_LESSONS_DEFS: LessonDef[] = toLessonDefs(PROBLEMES_INPUTS, {
	subject: 'math',
	category: 'math-problemes',
	levels: (d) => d.exerciseType.levels ?? ['ce2'],
	excludeFromSprint: (d) => d.excludeFromSprint,
});

/* ---------- Catalogue des leçons « Division par le sens » (#104) ----------
   Moteur moderne (ExerciseType) : moitié/quart d'une collection + « Je partage »
   (deux sens, signe ÷, figure de découverte). Rattachées au Calcul mental.
   « Je partage » est exclue du sprint (figure + lecture d'énoncé). */
const DIVISION_LESSONS_DEFS: LessonDef[] = toLessonDefs(DIVISION_LESSONS, {
	subject: 'math',
	category: 'math-calcul-mental',
	// CM1 prêt derrière `level` (#287), surfacé au déploiement CM1 → levels par défaut ['ce2'].
	excludeFromSprint: (d) => d.excludeFromSprint,
});

/* ---------- Calcul mental CM1 — divisibilité, ordre de grandeur (#250), division
   euclidienne (#251) ----------
   Leçons CM1-only rattachées au calcul mental : deux QCM sur banque (`bankByLevel`,
   premier usage réel #225) — critères de divisibilité par 2/5/10 (oui/non) et ordre
   de grandeur d'un produit (choix parmi 3 puissances de 10) — et la division
   euclidienne (quotient + reste), générative sur le runner « problème » à deux
   sous-questions (leçon distincte du CE2 `math-div-reste`, registre abstrait-numérique).
   Niveaux DÉRIVÉS du moteur (`exerciseType.levels`, exposé par les banques et par la
   fabrique de la division euclidienne), comme les leçons `calibrated` — défaut ['cm1']. */
/* Entrées groupées, typées avec l'exclusion sprint optionnelle (portée par la
   divisibilité et la division euclidienne ; l'ordre de grandeur (QCM à 3 choix) et
   l'estimation d'une somme ou d'une différence (QCM à 4 choix) restent dans le sprint). */
const CALCUL_MENTAL_CM1_INPUTS: (LessonInput & { excludeFromSprint?: boolean })[] = [
	...DIVISIBILITE_LESSONS,
	// Multiples de 2, de 3 et de 5 (#802) : liste à cocher, à côté des critères de
	// divisibilité qu'elle prolonge (3 s'y décide par le calcul). Exclue du sprint.
	...MULTIPLES_LESSONS,
	// Estimer une somme ou une différence (#824) : QCM à 4 valeurs arrondies, à côté de
	// l'ordre de grandeur d'un produit, qui n'est pas touché.
	...ESTIMER_SOMME_DIFFERENCE_LESSONS,
	...ORDRE_GRANDEUR_LESSONS,
	...DIVISION_EUCLIDIENNE_LESSONS,
	// × 10, × 100, ÷ 10, ÷ 100 avec des décimaux (#756) : nouvelle leçon, à côté des deux
	// leçons sur les entiers (programme §1.4) ; `math-diviser-10-100` n'est pas touchée.
	...DECIMAUX_10_100_LESSONS,
	// Calculs avec des parenthèses (#825) : programme §1.5, rangé en calcul mental (taille
	// des nombres lue pour le calcul de tête, lecture du 29/12/2026). Exclue du sprint.
	...CALCUL_PARENTHESES_LESSONS,
];
const CALCUL_MENTAL_CM1_LESSONS_DEFS: LessonDef[] = toLessonDefs(CALCUL_MENTAL_CM1_INPUTS, {
	subject: 'math',
	category: 'math-calcul-mental',
	levels: (d) => d.exerciseType.levels ?? ['cm1'],
	excludeFromSprint: (d) => d.excludeFromSprint,
});

/* ---------- Algèbre (#826, CM1) ----------
   Initiation à l'algèbre (programme CM1 § 1.7) : le nombre manquant d'une égalité (case,
   puis lettre), le programme de calcul, la suite de dessins, la suite de nombres. Saisies
   numériques sur le chemin générique, et choix d'un dessin dans le runner QCM (suite de
   dessins) : aucun runner dédié. Seul le nombre manquant entre au sprint : l'exclusion est
   transmise depuis l'entrée. */
const ALGEBRE_INPUTS: (LessonInput & { excludeFromSprint?: boolean })[] = [
	...EGALITES_TROUS_LESSONS,
	...PROGRAMME_CALCUL_LESSONS,
	...SUITES_MOTIFS_LESSONS,
	...SUITES_NOMBRES_LESSONS,
];
const ALGEBRE_LESSONS_DEFS: LessonDef[] = toLessonDefs(ALGEBRE_INPUTS, {
	subject: 'math',
	category: 'math-algebre',
	levels: ['cm1'],
	excludeFromSprint: (d) => d.excludeFromSprint,
});

/* ---------- Catalogue des leçons français (conjugaison) ----------
   Seule famille hors `toLessonDefs` : l'exerciseType n'est pas porté par l'entrée
   mais CALCULÉ (`conjugationType(verbId, tense)`) — le descripteur `ConjLessonDesc`
   n'est donc pas un `LessonInput`. Le `.map` reste explicite ici. */
const FRENCH_LESSONS: LessonDef[] = CONJ_LESSONS.map((d) => ({
	id: d.id,
	label: d.label,
	subject: 'francais',
	category: 'fr-conjugaison',
	levels: d.levels,
	exerciseType: conjugationType(d.verbId, d.tense),
	rubrique: d.rubrique, // regroupement par temps (#109)
	// Étayage (#490) : dérivé du corpus verbe par verbe, absent là où le déroulé mentirait.
	...(d.etayage ? { etayage: d.etayage } : {}),
	// Mots-clés de recherche (#718) : dérivés du verbe et du temps (cf. conjugaison.ts).
	...(d.motsCles ? { motsCles: d.motsCles } : {}),
}));

/* ---------- Conjugaison CE2/CM1 — trois QCM « méta » (#239) ----------
   Reconnaissance (QCM mono-mode) : temps simple/composé, groupe d'un verbe,
   infinitif d'une forme conjuguée. Taguées CE2 + CM1 : ces notions sont aussi vues au
   CE2 (le re-tag corrige une incohérence — le corpus verbe×temps est déjà ce2+cm1).
   « groupe » est posé en FIN de programme CE2 (ordre-pedagogique) et signalé « plus dur »
   (la notion de groupe est en retrait au cycle 2, le 2e groupe « finir » y est piégeux ;
   une variante CE2 dédiée pourra venir plus tard). Regroupées sous la rubrique
   « Reconnaître les verbes » ; énoncés courts à lire + QCM → exclues du sprint chronométré. */
const CONJ_META_LESSONS_DEFS: LessonDef[] = toLessonDefs(CONJ_META_LESSONS, {
	subject: 'francais',
	category: 'fr-conjugaison',
	levels: ['ce2', 'cm1'],
	rubrique: 'Reconnaître les verbes',
	excludeFromSprint: true,
	repere: (d) => (d.id === 'fr-conj-groupe' ? 'plus-difficile' : undefined),
});

/* ---------- Conjugaison CM1 — marques et radicaux (#759) ----------
   Les marques du verbe (QCM, deux paliers) rejoignent « Reconnaître les verbes », hors
   sprint ; le radical qui change (saisie d'une forme, trois leçons) ouvre sa rubrique et
   reste éligible au sprint, comme les leçons verbe × temps. Rubrique et sprint portés par
   la donnée. Aucun verbe n'entre dans `VERBS` (critère 21). */
const CONJ_CM1_LESSONS_DEFS: LessonDef[] = toLessonDefs([...MARQUES_LESSONS, ...RADICAUX_LESSONS], {
	subject: 'francais',
	category: 'fr-conjugaison',
	levels: ['cm1'],
	rubrique: (d) => d.rubrique,
	excludeFromSprint: (d) => d.excludeFromSprint,
});

/* ---------- Catalogue des leçons « Orthographe » sur moteur LessonDef (#109) ----------
   Accords (pluriel & féminin) : exercices de transformation saisie/QCM, dans la
   catégorie Orthographe sous la rubrique « Les accords » (à côté des dictées de
   mots, qui passent, elles, par le runner dédié). */
const ACCORD_LESSONS_DEFS: LessonDef[] = toLessonDefs(ACCORD_LESSONS, {
	subject: 'francais',
	category: ORTHO_CATEGORY_ID,
	rubrique: (d) => d.rubrique,
});

/* ---------- Orthographe — accords CM1 (#243) ----------
   Même moteur de transformation (saisie/QCM) que le CE2, banque plus exigeante
   (terminaisons -er/-ère, -f/-ve, -et/-ète, -eur/-trice, -al/-aux). Taguée CM1. */
const ACCORD_CM1_LESSONS_DEFS: LessonDef[] = toLessonDefs(ACCORD_CM1_LESSONS, {
	subject: 'francais',
	category: ORTHO_CATEGORY_ID,
	levels: ['cm1'],
	rubrique: (d) => d.rubrique,
});

/* ---------- Orthographe — accord du participe passé avec « être » (#205) ----------
   Transformation guidée + QCM 3 options (rubrique « Les accords »). Sensibilisation
   CE2 à charge cognitive élevée → signalée « plus difficile » et exclue du sprint
   chronométré (la réflexion sur le genre/nombre du sujet ne se fait pas dans l'urgence). */
const PARTICIPE_LESSONS_DEFS: LessonDef[] = toLessonDefs(PARTICIPE_LESSONS, {
	subject: 'francais',
	category: ORTHO_CATEGORY_ID,
	// CE2 + CM1 (#755) : niveaux DÉRIVÉS de la fabrique calibrée (banque CM1 distincte).
	levels: (d) => d.exerciseType.levels ?? ['ce2'],
	rubrique: (d) => d.rubrique,
	excludeFromSprint: true,
	repere: 'plus-difficile',
});

/* ---------- Orthographe — accord dans le groupe nominal (#243, CM1) ----------
   QCM rigoureux (calqué sur le participe passé) : on montre un groupe nominal
   court au singulier, l'enfant choisit le groupe ENTIÈREMENT accordé parmi 3
   propositions dont chaque distracteur casse exactement une marque. Notion à
   charge cognitive élevée → exclue du sprint et signalée « plus difficile ». */
const ACCORD_GN_LESSONS_DEFS: LessonDef[] = toLessonDefs(ACCORD_GN_LESSONS, {
	subject: 'francais',
	category: ORTHO_CATEGORY_ID,
	levels: ['cm1'],
	rubrique: (d) => d.rubrique,
	excludeFromSprint: true,
	repere: 'plus-difficile',
});

/* ---------- Catalogue des leçons « Orthographe » — homophones (#110) ----------
   5 paires (a/à, et/est, on/ont, son/sont, ou/où), une leçon par paire, QCM
   2 options dans la catégorie Orthographe, rubrique « Les homophones ».
   Ouvertes au CM1 TELLES QUELLES (#755, critère 16) : même banque, même libellé ; le
   programme CM1 les remet au travail sans changer la tâche. */
const HOMOPHONE_LESSONS_DEFS: LessonDef[] = toLessonDefs(HOMOPHONE_LESSONS, {
	subject: 'francais',
	category: ORTHO_CATEGORY_ID,
	levels: ['ce2', 'cm1'],
	rubrique: (d) => d.rubrique,
});

/* Homophones du CM1 (#828) : ce/se, leur/leurs, ces/ses. Même fabrique et même rubrique
   que les cinq paires du CE2, mais CM1 SEULEMENT : elles reposent sur les déterminants
   possessifs et démonstratifs et sur les pronoms compléments, que le CM1 travaille. */
const HOMOPHONE_LESSONS_CM1_DEFS: LessonDef[] = toLessonDefs(HOMOPHONE_LESSONS_CM1, {
	subject: 'francais',
	category: ORTHO_CATEGORY_ID,
	levels: ['cm1'],
	rubrique: (d) => d.rubrique,
});

/* ---------- Catalogue des leçons « Orthographe » — règle m/m,b,p (#111) ----------
   Leçon unique « m ou n ? » (QCM 2 options), tirage pondéré (exceptions
   sur-pondérées), rubrique « Les règles ». */
const MBP_LESSONS_DEFS: LessonDef[] = toLessonDefs(MBP_LESSONS, {
	subject: 'francais',
	category: ORTHO_CATEGORY_ID,
	rubrique: (d) => d.rubrique,
});

/* ---------- Orthographe — la lettre g et ses sons : g, gu ou ge (#799) ----------
   QCM 3 options sur banque taguée par niveau, rubrique « Les règles » (à côté du m/b/p).
   Niveaux DÉRIVÉS de la banque (`bankByLevel`) : CE2 et CM1, le CM1 y ajoutant des formes
   conjuguées en -ger et -guer. Pas de CE1, cf. l'issue. */
const LETTRE_G_LESSONS_DEFS: LessonDef[] = toLessonDefs(LETTRE_G_LESSONS, {
	subject: 'francais',
	category: ORTHO_CATEGORY_ID,
	levels: (d) => d.exerciseType.levels ?? ['ce2'],
	rubrique: (d) => d.rubrique,
});

/* ---------- Catalogue des leçons « Vocabulaire » (#108) ----------
   Ordre alphabétique : l'enfant range une suite de mots (interaction tuiles,
   runner ui/lecon-ordre.ts). Mono-mode ; le repli texte (fiche/bilan/révision)
   est produit par genLessonItem, et le sprint les exclut (cf. isOrderingLesson). */
const VOCAB_LESSONS_DEFS: LessonDef[] = toLessonDefs(VOCAB_LESSONS, {
	subject: 'francais',
	category: 'fr-vocabulaire',
});

/* ---------- Catalogue des leçons « Vocabulaire » — sens propre/figuré (#112) ----------
   Leçon QCM (3 options) : sens d'un mot selon le contexte.
   Exclue du sprint (correctif #254) : même tâche de JUGEMENT DE SENS que les contraires
   (#203) et l'homonymie — elle y figurait par oubli, pas par exception justifiée.
   Alignée sur la politique « automatisme chronométrable » vs « jugement de sens ». */
const SENS_FIGURE_LESSONS_DEFS: LessonDef[] = toLessonDefs(SENS_FIGURE_LESSONS, {
	subject: 'francais',
	category: 'fr-vocabulaire',
	excludeFromSprint: true,
});

/* ---------- Vocabulaire — les homonymes (homographes) CM1 (#254) ----------
   Leçon QCM sur banque (`bankByLevel`) : sens d'un homographe selon le contexte,
   options = les SENS RÉELS du mot (2 ou 3, jamais un sens inventé). CM1-only ;
   niveaux DÉRIVÉS de la banque (`exerciseType.levels`), comme ordre-grandeur.
   Exclue du sprint (comme les contraires #203) : c'est un JUGEMENT DE SENS (lire la
   phrase entière, choisir un sens parmi des idées distinctes), pas un automatisme à
   chronométrer — le chrono pousserait à deviner au 1er indice au lieu de relire le
   contexte, et pénaliserait la vitesse de lecture plutôt que le vocabulaire visé. */
const HOMONYMIE_LESSONS_DEFS: LessonDef[] = toLessonDefs(HOMONYMIE_LESSONS, {
	subject: 'francais',
	category: 'fr-vocabulaire',
	levels: (d) => d.exerciseType.levels ?? ['cm1'],
	excludeFromSprint: true,
});

/* ---------- Vocabulaire — les mots à plusieurs sens (#755, CM1) ----------
   Jumelle des homonymes : une phrase, le mot en gras, ses définitions courtes (toutes de
   vrais sens). CM1 seulement ; exclue du sprint pour la même raison (jugement de sens). */
const POLYSEMIE_LESSONS_DEFS: LessonDef[] = toLessonDefs(POLYSEMIE_LESSONS, {
	subject: 'francais',
	category: 'fr-vocabulaire',
	levels: ['cm1'],
	excludeFromSprint: true,
});

/* ---------- Vocabulaire — familles de mots, préfixes, suffixes (#113, #244) ----------
   QCM de reconnaissance (3 options). Niveaux portés par la donnée (#244) : la leçon
   « familles, préfixes et suffixes » reste CE2 ; deux leçons CM1 séparent familles
   et affixes (préfixes savants + suffixes nominaux). */
const FAMILLES_LESSONS_DEFS: LessonDef[] = toLessonDefs(FAMILLES_LESSONS, {
	subject: 'francais',
	category: 'fr-vocabulaire',
	levels: (d) => d.levels,
});

/* ---------- Vocabulaire — champs lexicaux (#114) ----------
   Deux leçons sous la rubrique « Champs lexicaux » : « Le mot juste » (QCM 4
   options : définition → mot + intrus) et « Ranger par thème » (tri de tuiles
   dans deux thèmes, runner ui/lecon-tri.ts). */
const CHAMPS_LESSONS_DEFS: LessonDef[] = toLessonDefs(CHAMPS_LESSONS, {
	subject: 'francais',
	category: 'fr-vocabulaire',
	rubrique: 'Champs lexicaux',
});

/* ---------- Vocabulaire — contraires & mots de sens proche (#203, #244) ----------
   Leçons QCM (3 options) sous la rubrique « Synonymes et contraires », dans
   l'ordre pédagogique : contraires d'abord, puis sens proche. Mot-cible en gras
   dans une phrase courte ; consigne renforcée (picto ↔ / =) ; TTS mot-cible +
   options. Exclues du sprint (lecture d'une phrase + pression du chrono déconseillée
   pour les profils dys) : jouées en mode leçon/bilan/révision. Niveaux portés par
   la donnée (#244) : deux leçons CE2 + deux leçons CM1 (lexique plus exigeant). */
const SENS_LESSONS_DEFS: LessonDef[] = toLessonDefs(SENS_LESSONS, {
	subject: 'francais',
	category: 'fr-vocabulaire',
	levels: (d) => d.levels,
	rubrique: 'Synonymes et contraires',
	excludeFromSprint: true,
});

/* ---------- Grammaire — pronom sujet & accord sujet-verbe (#115) ----------
   2 leçons QCM ; les formes sont lues depuis la base de conjugaison. L'accord sujet-verbe
   est rouvert au CM1 (#755) sur sa propre banque : niveaux DÉRIVÉS de la fabrique. */
const GRAMMAIRE_SUJET_LESSONS_DEFS: LessonDef[] = toLessonDefs(GRAMMAIRE_SUJET_LESSONS, {
	subject: 'francais',
	category: 'fr-grammaire',
	levels: (d) => d.exerciseType.levels ?? ['ce2'],
});

/* ---------- Grammaire — classes de mots, articles, adverbes (#116) ----------
   Leçon QCM d'étiquetage (banque interne étiquetée, hors listes du parent). Rouverte au
   CM1 (#755) sur les seuls adverbes : niveaux DÉRIVÉS de la fabrique calibrée. */
const CLASSES_LESSONS_DEFS: LessonDef[] = toLessonDefs(CLASSES_LESSONS, {
	subject: 'francais',
	category: 'fr-grammaire',
	levels: (d) => d.exerciseType.levels ?? ['ce2'],
});

/* ---------- Grammaire — nom ou verbe (#755, CM1) ----------
   Deux modes (saisie conseillée, QCM des trois formes du mot). CM1 seulement. Exclue du
   sprint : les trois formes se prononcent pareil, la tâche est un raisonnement sur la
   nature du mot (comme le participe passé), pas un automatisme à chronométrer. */
const NOM_OU_VERBE_LESSONS_DEFS: LessonDef[] = toLessonDefs(NOM_OU_VERBE_LESSONS, {
	subject: 'francais',
	category: 'fr-grammaire',
	levels: ['cm1'],
	excludeFromSprint: true,
});

/* ---------- Grammaire — « Clique sur le mot » (#259, #437, #436) ----------
   Brique « clique sur le mot » : phrase rendue mot à mot, l'enfant sélectionne la
   cible d'une consigne. « Clique sur le verbe » (CE2 + CM1), les natures partagées
   CE2 + CM1 (déterminant, pronom personnel, nom : banque et consigne PAR NIVEAU,
   #436), « Clique sur l'adjectif » (CE2, #436) et les natures CM1 seules (#437 :
   conjonction de coordination, sujet composé compris). Runner d'écran dédié
   (ui/lecon-clic-mot.ts), hors sprint. Niveaux DÉRIVÉS du moteur. */
const CLIC_MOT_LESSONS_DEFS: LessonDef[] = toLessonDefs(CLIC_MOT_LESSONS, {
	subject: 'francais',
	category: 'fr-grammaire',
	levels: (d) => d.exerciseType.levels ?? ['ce2'],
	// Libellé par niveau porté par la donnée (#436) : « Clique sur le nom » au CE2,
	// « Clique sur le nom noyau » au CM1 (vocabulaire du programme de chaque classe).
	// Recopié par `toLessonDefs`, comme le libellé imprimé (#777).
});

/* ---------- Grammaire — compléments du verbe (#757, CM1) ----------
   « Complément d'objet ou circonstanciel » et « COD ou COI » sont des « clique sur le
   mot » au geste segment (runner ui/lecon-clic-mot.ts, déjà hors sprint par leur format) ;
   « Remplace le complément par un pronom » est un QCM de quatre phrases longues, exclu du
   sprint (arbitrage A6 : lire quatre phrases sous le chrono). */
const COMPLEMENTS_LESSONS_DEFS: LessonDef[] = toLessonDefs(COMPLEMENTS_LESSONS, {
	subject: 'francais',
	category: 'fr-grammaire',
	levels: ['cm1'],
	excludeFromSprint: true,
});

/* ---------- Grammaire — « Nomme les mots du groupe » (#731, CM1) ----------
   Seconde leçon du groupe nominal : #716 fait DÉLIMITER le groupe, celle-ci fait NOMMER
   chacun de ses mots (déterminant / nom / adjectif). Format APPARIEMENT, donc un autre
   runner que les leçons « clique sur le mot » voisines (ui/lecon-appariement.ts, hors
   sprint) — d'où un bloc à part plutôt qu'une entrée de CLIC_MOT_LESSONS. */
const GN_NOMMER_LESSONS_DEFS: LessonDef[] = toLessonDefs(GN_NOMMER_LESSONS, {
	subject: 'francais',
	category: 'fr-grammaire',
	levels: (d) => d.exerciseType.levels ?? ['cm1'],
});

/* ---------- Grammaire — les phrases : ponctuation finale & types (#204) ----------
   2 leçons QCM regroupées sous la rubrique « Les phrases » : F1 « Quel point à la
   fin ? » (boutons-symboles `. ? !`) et F2 « Quel type de phrase ? ». Hors sprint
   (excludeFromSprint) : leur valeur tient au choix QCM / aux boutons-symboles et,
   pour F2, à des libellés multi-mots — pas à la saisie chronométrée. */
const PHRASES_LESSONS_DEFS: LessonDef[] = toLessonDefs(PHRASES_LESSONS, {
	subject: 'francais',
	category: 'fr-grammaire',
	// Niveaux portés par la donnée (#245) : ponctuation = CE2 ; « type » = CE2 + CM1 ;
	// « forme » et « transformation négative » = CM1. Défaut CE2 si non précisé.
	levels: (d) => d.levels ?? ['ce2'],
	rubrique: 'Les phrases',
	excludeFromSprint: true,
});

/* ---------- Grammaire — phrases interrogatives et exclamatives (#759, CM1) ----------
   Quatre QCM de la même rubrique « Les phrases » : reconnaître comment une question est
   posée puis transformer en question, dire si une phrase est exclamative puis transformer
   en exclamative. Hors sprint : quatre phrases à lire par question (transformations), ou
   une phrase sans son point final à juger sous le chrono. */
const PHRASES_CM1_LESSONS_DEFS: LessonDef[] = toLessonDefs(
	[...INTERROGATIVE_LESSONS, ...EXCLAMATIVE_LESSONS],
	{
		subject: 'francais',
		category: 'fr-grammaire',
		levels: ['cm1'],
		rubrique: 'Les phrases',
		excludeFromSprint: true,
	},
);

/* ---------- Catalogue des leçons « Calcul » (opérations posées, #97) ----------
   Items `kind: 'posed'` : la grille (cellules-chiffres notées une à une) est
   rendue par renderItem. Passent par les bilans/impression/révision ; exclues du
   sprint (une grille multi-cellules ne se joue pas « une réponse à la fois »). */
const CALCUL_LESSONS_DEFS: LessonDef[] = toLessonDefs(POSEE_LESSONS, {
	subject: 'math',
	category: 'math-calcul',
	// Niveaux portés par la donnée : les trois leçons CE2, et la multiplication CM1 (#800),
	// leçon distincte dont la leçon CE2 est l'appoint.
	levels: (d) => d.levels ?? ['ce2'],
});
/* La division posée (#801), CM1 seulement : potence jouée dans son runner d'écran
   (ui/lecon-division-posee.ts), hors sprint comme toute opération posée. */
const DIVISION_POSEE_LESSONS_DEFS: LessonDef[] = toLessonDefs(DIVISION_POSEE_LESSONS, {
	subject: 'math',
	category: 'math-calcul',
	levels: (d) => d.levels,
	excludeFromSprint: true,
});

/* ---------- Catalogue des leçons « Géométrie » (figures planes, #100) ----------
   Clientes du moteur de figures SVG : reconnaissance visuelle (modes QCM/saisie)
   et propriétés/vocabulaire (QCM textuel). Figures planes et solides restent CE2
   (défaut) ; « Le cercle » (#754) et « Les angles » (#252, comparaison de deux angles au
   CM1) sont calibrées CE2+CM1 → leurs niveaux sont DÉRIVÉS du moteur. On les mappe
   SÉPARÉMENT pour ne pas surfacer d'éventuels niveaux latents sur les autres leçons
   (ordre de déclaration préservé : figures → cercle → solides → angles). */
const GEOMETRIE_LESSONS_DEFS: LessonDef[] = [
	...toLessonDefs(GEOMETRIE_LESSONS, {
		subject: 'math',
		category: 'math-geometrie',
	}),
	// Le cercle : CE2 + CM1 (#754), niveaux DÉRIVÉS du moteur calibré.
	...toLessonDefs(CERCLE_LESSONS, {
		subject: 'math',
		category: 'math-geometrie',
		levels: (d) => d.exerciseType.levels ?? ['ce2'],
	}),
	...toLessonDefs(SOLIDE_LESSONS, {
		subject: 'math',
		category: 'math-geometrie',
	}),
	...toLessonDefs(ANGLES_LESSONS, {
		subject: 'math',
		category: 'math-geometrie',
		levels: (d) => d.exerciseType.levels ?? ['ce2'],
	}),
];

/* ---------- Catalogue des leçons « Géométrie » CM1 (#242) ----------
   Contenu ADDITIF tagué CM1 (le CE2 est gelé) : triangles particuliers (reconnaissance +
   propriétés), quadrilatères dont le parallélogramme, solides dont le prisme,
   polyèdre/non-polyèdre et comptage faces/arêtes/sommets DE MÉMOIRE. Même traitement que
   les leçons de Géométrie CE2 (figures / QCM mono-réponse, compatibles bilan/sprint). */
const GEOMETRIE_CM1_LESSONS_DEFS: LessonDef[] = toLessonDefs(GEOMETRIE_CM1_LESSONS, {
	subject: 'math',
	category: 'math-geometrie',
	levels: ['cm1'],
});

/* ---------- Géométrie CM1 — Reconnaître une figure par ses propriétés (#253) ----------
   Figure NON nommée + codage visible ; on juge des propriétés lisibles (angle droit, côtés
   de même longueur, nombre de côtés). Deux modes : vrai/faux mono-propriété (runner QCM) et
   multi-sélection « coche toutes les propriétés » (runner dédié, tout-ou-rien). CM1-only,
   mappée SÉPARÉMENT (comme angles / durée écoulée) pour porter l'exclusion du sprint. */
const FIGURES_PROPRIETES_LESSONS_DEFS: LessonDef[] = toLessonDefs(FIGURES_PROPRIETES_LESSONS, {
	subject: 'math',
	category: 'math-geometrie',
	levels: ['cm1'],
	excludeFromSprint: (d) => d.excludeFromSprint,
});

/* ---------- Catalogue de la leçon « Symétrie axiale » (#201) ----------
   QCM mono-mode (oui/non + désigner le reflet A/B/C). Exclue du sprint
   chronométré : tâche visuo-spatiale de reconnaissance, sans pression de temps. */
const SYMETRIE_LESSONS_DEFS: LessonDef[] = toLessonDefs(SYMETRIE_LESSONS, {
	subject: 'math',
	category: 'math-geometrie',
	// CE2 + CM1 (#754) : niveaux DÉRIVÉS du moteur calibré.
	levels: (d) => d.exerciseType.levels ?? ['ce2'],
	excludeFromSprint: (d) => d.excludeFromSprint,
});

/* ---------- Registre global ---------- */

const ALL_LESSONS: LessonDef[] = [
	...MATH_LESSONS,
	...MATH_LESSONS_CM1,
	...CALCUL_MENTAL_CM1_LESSONS_DEFS,
	...ALGEBRE_LESSONS_DEFS,
	...NUMERATION_LESSONS_DEFS,
	...DECIMAUX_LESSONS_DEFS,
	...DECIMAUX_ECRITURES_LESSONS_DEFS,
	...DECIMAUX_CM1_SUITE_LESSONS_DEFS,
	...DROITE_GRADUEE_LESSONS_DEFS,
	...CHIFFRES_ROMAINS_LESSONS_DEFS,
	...DONNEES_LESSONS_DEFS,
	...FRACTIONS_LESSONS_DEFS,
	...FRACTION_GRANDEUR_LESSONS_DEFS,
	...CALCUL_LESSONS_DEFS,
	...DIVISION_POSEE_LESSONS_DEFS,
	...GRANDEURS_LESSONS,
	...GEOMETRIE_LESSONS_DEFS,
	...GEOMETRIE_CM1_LESSONS_DEFS,
	...FIGURES_PROPRIETES_LESSONS_DEFS,
	...SYMETRIE_LESSONS_DEFS,
	...PROBLEMES_LESSONS_DEFS,
	...DIVISION_LESSONS_DEFS,
	...FRENCH_LESSONS,
	...CONJ_META_LESSONS_DEFS,
	...CONJ_CM1_LESSONS_DEFS,
	...ACCORD_LESSONS_DEFS,
	...ACCORD_CM1_LESSONS_DEFS,
	...PARTICIPE_LESSONS_DEFS,
	...ACCORD_GN_LESSONS_DEFS,
	...HOMOPHONE_LESSONS_DEFS,
	...HOMOPHONE_LESSONS_CM1_DEFS,
	...MBP_LESSONS_DEFS,
	...LETTRE_G_LESSONS_DEFS,
	...VOCAB_LESSONS_DEFS,
	...SENS_FIGURE_LESSONS_DEFS,
	...HOMONYMIE_LESSONS_DEFS,
	...POLYSEMIE_LESSONS_DEFS,
	...SENS_LESSONS_DEFS,
	...FAMILLES_LESSONS_DEFS,
	...CHAMPS_LESSONS_DEFS,
	...GRAMMAIRE_SUJET_LESSONS_DEFS,
	...CLASSES_LESSONS_DEFS,
	...NOM_OU_VERBE_LESSONS_DEFS,
	...CLIC_MOT_LESSONS_DEFS,
	...COMPLEMENTS_LESSONS_DEFS,
	...GN_NOMMER_LESSONS_DEFS,
	...PHRASES_LESSONS_DEFS,
	...PHRASES_CM1_LESSONS_DEFS,
];

/* Classification par format (#348) : les leçons à runner d'écran dédié portent une
   étiquette déclarative `exerciseKind` (posée, rangement, tri, problème), lue ici au
   lieu d'appeler `generate()` — pas de calcul ni d'aléatoire global consommé lors du
   filtrage du sprint. Ces quatre formats sont incompatibles avec le sprint « une
   réponse à la fois » et en sont écartés (cf. filtre de ui/sprint.ts). */

/* Une opération posée (#97) se rend en grille multi-cellules : incompatible avec
   le sprint (« une réponse à la fois »), qui les exclut de son tirage. */
export function isPosedLesson(lesson: LessonDef): boolean {
	return lesson.exerciseType.exerciseKind === 'posed';
}

/* Une leçon « ranger une suite » (#108, ordre alphabétique) se joue en déplaçant
   plusieurs tuiles : interaction d'écran dédiée (ui/lecon-ordre.ts), incompatible
   avec le sprint « une réponse à la fois » → exclue de son tirage (comme la posée).
   Reste jouable en bilan/fiche/révision via le repli texte de genLessonItem. */
export function isOrderingLesson(lesson: LessonDef): boolean {
	return lesson.exerciseType.exerciseKind === 'tuilesOrdre';
}

/* Une leçon « ranger par thème » (#114, champs lexicaux) se joue en triant
   plusieurs tuiles dans deux colonnes : interaction d'écran dédiée
   (ui/lecon-tri.ts), incompatible avec le sprint « une réponse à la fois » →
   exclue de son tirage. Reste jouable en bilan/fiche/révision via le repli
   texte de genLessonItem (une tuile → « dans quel thème ? »). */
export function isTriLesson(lesson: LessonDef): boolean {
	return lesson.exerciseType.exerciseKind === 'tuilesTri';
}

/* Une leçon « Résolution de problèmes » (#199) : énoncé à lire + réflexion, jouée
   dans un runner dédié un problème à la fois. Lecture et raisonnement sont
   incompatibles avec la pression du chrono → exclue du sprint (comme la posée). */
export function isProblemeLesson(lesson: LessonDef): boolean {
	return lesson.exerciseType.exerciseKind === 'probleme';
}

/* Une leçon « appariement » (#392, relier des paires) se joue en reliant plusieurs
   mots dans un diagramme à deux colonnes : interaction d'écran dédiée
   (ui/lecon-appariement.ts), incompatible avec le sprint « une réponse à la fois »
   → exclue de son tirage. Reste jouable en bilan/fiche/révision via le repli texte
   de genLessonItem : l'énoncé de la manche, puis une paire → « quel mot va avec X ? ».
   L'énoncé n'y est pas décoratif — sans lui, le mot de gauche est servi seul et la
   question peut n'avoir aucune réponse (cf. le commentaire du repli lui-même). */
export function isPairingLesson(lesson: LessonDef): boolean {
	return lesson.exerciseType.exerciseKind === 'appariement';
}

/* Une leçon « Clique sur le mot » (#259) se joue en sélectionnant des mots dans
   une phrase : interaction d'écran dédiée (ui/lecon-clic-mot.ts), incompatible
   avec le sprint « une réponse à la fois » → exclue de son tirage. Reste jouable
   en bilan/fiche/révision via le repli texte de genLessonItem (phrase → « quel est
   le verbe ? »). */
export function isClicMotLesson(lesson: LessonDef): boolean {
	return lesson.exerciseType.exerciseKind === 'clicMot';
}

/* Une leçon « Droite graduée » (#256) se joue en plaçant un repère sur une graduation :
   interaction d'écran dédiée (ui/lecon-droite-graduee.ts), incompatible avec le sprint
   « une réponse à la fois » → exclue de son tirage. Reste jouable en bilan/fiche/révision
   via le repli LECTURE de genLessonItem (lire le nombre repéré). */
export function isDroiteGradueeLesson(lesson: LessonDef): boolean {
	return lesson.exerciseType.exerciseKind === 'droiteGraduee';
}

/* Une division posée (#801) se joue dans une potence à plusieurs étapes (runner d'écran
   ui/lecon-division-posee.ts) : incompatible avec le sprint « une réponse à la fois ». */
export function isDivisionPoseeLesson(lesson: LessonDef): boolean {
	return lesson.exerciseType.exerciseKind === 'divisionPosee';
}

/* Une leçon peut-elle être TIRÉE par le sprint chronométré ? Réunit l'exclusion
   déclarative (`excludeFromSprint`, posée sur les notions à charge cognitive
   élevée) et les sept formats d'écran dédié ci-dessus, incompatibles avec le
   « une réponse à la fois ». Le filtre de NIVEAU reste à part (ui/sprint.ts) : il
   dépend du profil actif, que le catalogue ne connaît pas. D'où le suffixe du nom,
   et non un simple `estEligibleSprint` : l'éligibilité RÉELLE est ce prédicat ET le
   niveau, et un appelant qui prendrait le nom court au pied de la lettre tirerait
   des leçons hors du niveau de l'enfant sans que rien ne le signale.

   Extrait de ui/sprint.ts (#630) pour que le gate `tests/sprint-tts-gate.test.ts`
   interroge le MÊME prédicat que le tirage : un pool éligible recopié à la main
   dans le test aurait divergé au premier format ajouté, et le gate aurait alors
   couvert un catalogue imaginaire. */
export function estEligibleSprintHorsNiveau(lesson: LessonDef): boolean {
	return (
		!lesson.excludeFromSprint &&
		!isPosedLesson(lesson) &&
		!isOrderingLesson(lesson) &&
		!isTriLesson(lesson) &&
		!isProblemeLesson(lesson) &&
		!isPairingLesson(lesson) &&
		!isClicMotLesson(lesson) &&
		!isDroiteGradueeLesson(lesson) &&
		!isDivisionPoseeLesson(lesson)
	);
}

/* Une leçon math « héritée » est branchée sur le générateur numérique bilanQ
   (calcul mental, via MATH_LESSON_NUM). Les autres leçons math (moteurs
   modernes : conversions #89, etc.) produisent leur item via leur ExerciseType. */
export function isLegacyMathLesson(lesson: LessonDef): boolean {
	return lesson.subject === 'math' && lesson.id in MATH_LESSON_NUM;
}

export function getAllLessons(): LessonDef[] {
	return ALL_LESSONS;
}

/* Formes ÉQUIVALENTES d'une suite rangée ÉCRITE au clavier (repli texte d'un
   rangement, #448) : séparateur espace (forme canonique de `answer`), puis virgule et
   point-virgule, collés ou espacés de chaque côté. `checkItemAnswer` compare des
   CHAÎNES normalisées (espaces réduits + NFC) et ne sait pas neutraliser un
   séparateur — sans cette liste, « 95; 98; 102 » était refusé par le chemin de
   correction du bilan alors que `ExerciseType.check` (qui ne lit que les valeurs)
   l'acceptait : deux chemins de correction qui ne disent pas la même chose de la même
   saisie. L'ORDRE reste seul en jeu, donc élargir les séparateurs ne valide jamais une
   suite fausse. */
const SEPARATEURS_SUITE = [', ', ' , ', ',', ' ; ', '; ', ' ;', ';'];

type MancheAppariement = Extract<Exercise, { type: 'appariement' }>;

/* Repli d'une manche d'appariement hors de son widget (fiche, bilan, impression ; #777,
   critères 2, 19 et 20). Hors du widget, il n'y a plus deux colonnes : la manche devient
   UNE question sur UNE paire, et sa réponse se CHOISIT parmi la colonne de droite.

   Ce que ce repli remplace, et pourquoi : « <énoncé de la manche> **Quel mot va avec « X »
   ?** », réponse à écrire (#731). L'énoncé repris commençait par « Relie… », consigne
   fausse sans colonnes ; rien ne montrait les réponses possibles, si bien que « Nomme les
   mots du groupe » demandait « Quel mot va avec « son » ? » en attendant « déterminant » ;
   et la paire était toujours `paires[0]` — or l'ordre des paires de cette leçon suit la
   lecture du groupe, donc toute une fiche ne portait que sur le déterminant.

   - La paire n'est plus la première : elle est choisie par une EMPREINTE de la manche (ses
     mots), donc varie d'une manche à l'autre. Choix déterministe et non tirage, parce que
     ce repli doit être une fonction PURE de la manche : la séance partagée fige les
     exercices dans le lien et doit montrer à l'enfant le repli exact de la fiche ordinaire
     (tests/partage-passage.test.ts), et la feuille et son corrigé imprimés doivent poser la
     même question. Revers assumé : une manche donnée interroge toujours le même mot.
     À étiquettes, le choix se fait parmi les mots qui ne paraissent qu'une fois dans le
     groupe : un mot répété serait désigné deux fois.
   - À ÉTIQUETTES (`colonneDroite: 'etiquettes'`) : le groupe ENTIER est cité (hors de son
     groupe, « le » peut être un pronom), puis le mot désigné, dont on demande la nature
     (« Dans « son vélo », quelle est la nature du mot « son » ? », décision du 22/10/2026).
     Les choix sont TOUTES les étiquettes de la leçon, dans son ordre
     (`ExerciseType.etiquettesRelier`) : une manche sans adjectif n'en porte que deux, et
     ne proposer que celles-là laisserait répondre par élimination.
   - À MOTS : la question nomme la tâche (`ExerciseType.questionRelier`, déclarée par la
     leçon : « va avec » seul ne dit pas selon quoi) ; QUATRE choix, la réponse et trois
     mots de la colonne de droite du widget, dont au moins un intrus (le faux-ami est le
     piège voulu) — cf. `choixRelierAMots`. Ils sont choisis par la MÊME empreinte que la
     paire, pour la même raison qu'elle.
   Choix à mots en ordre ALPHABÉTIQUE : stable, et sans indice de position (la bonne réponse
   n'est ni toujours en tête, ni jamais parmi les intrus placés en fin de colonne). Les mots
   d'une manche sont deux à deux distincts (garde des fabriques) : la réponse est donc le
   SEUL choix juste. */
function repliAppariement(lesson: LessonDef, ex: MancheAppariement): Item {
	const empreinte = empreinteTexte(ex.paires.map((q) => `${q.gauche}→${q.droite}`).join('|'));
	if (ex.colonneDroite === 'etiquettes') return repliEtiquettes(lesson, ex, empreinte);
	if (ex.paires.length === 0) return repliAppariementVide(lesson, ex);
	const p = ex.paires[empreinte % ex.paires.length];
	const question =
		lesson.exerciseType.questionRelier?.(p.gauche) ?? `Quel mot va avec « ${p.gauche} » ?`;
	return {
		text: `${question} @`,
		answer: p.droite,
		kind: 'text',
		choices: choixRelierAMots(ex, p.droite, empreinte),
		_lesson: lesson.id,
	};
}

const ordreFr = (a: string, b: string): number => a.localeCompare(b, 'fr');

/* Repli d'un « relier » À ÉTIQUETTES : la nature d'UN mot du groupe, cité avec le groupe. */
function repliEtiquettes(lesson: LessonDef, ex: MancheAppariement, empreinte: number): Item {
	const cle = (mot: string) => mot.toLocaleLowerCase('fr');
	const uniques = ex.paires.filter(
		(q) => ex.paires.filter((r) => cle(r.gauche) === cle(q.gauche)).length === 1,
	);
	const candidates = uniques.length > 0 ? uniques : ex.paires;
	if (candidates.length === 0) return repliAppariementVide(lesson, ex);
	const p = candidates[empreinte % candidates.length];
	const groupe = ex.paires.map((q) => q.gauche).join(' ');
	// Étiquettes déclarées par la leçon, dans son ordre ; celles d'une manche qui n'y
	// figureraient pas suivent (ordre alphabétique), pour que la réponse soit toujours
	// proposée.
	const declarees = [...(lesson.exerciseType.etiquettesRelier ?? [])];
	const deLaManche = [...new Set(ex.paires.map((q) => q.droite))]
		.filter((e) => !declarees.includes(e))
		.sort(ordreFr);
	return {
		text: `Dans « ${groupe} », quelle est la nature du mot « ${p.gauche} » ? @`,
		answer: p.droite,
		kind: 'text',
		choices: [...declarees, ...deLaManche],
		_lesson: lesson.id,
	};
}

/** Nombre de distracteurs d'un « relier » à mots replié (#777, critère 20) : quatre choix
    en tout, comme les QCM de vocabulaire. Six (toute la colonne) noyaient la réponse. */
const NB_DISTRACTEURS_RELIER = 3;

/* Choix d'un « relier » À MOTS replié : la réponse, puis un INTRUS de la manche (faux-ami,
   le piège voulu), puis d'autres mots de la colonne de droite jusqu'à trois distracteurs.
   Tous viennent de la manche, donc de la banque de la leçon : aucun mot inventé, et aucun
   de la famille du mot demandé (une manche ne réunit que des familles distinctes, et un
   faux-ami n'en est, par construction, d'aucune). Sélection par l'EMPREINTE de la manche :
   une fonction pure, comme la paire. Manche pauvre (sans intrus, ou trop peu de mots) :
   ce qu'il y a, jamais de plantage. */
function choixRelierAMots(ex: MancheAppariement, reponse: string, empreinte: number): string[] {
	const intrus = [...new Set(ex.intrus ?? [])].filter((m) => m !== reponse).sort(ordreFr);
	const autres = [...new Set(ex.paires.map((q) => q.droite))]
		.filter((m) => m !== reponse && !intrus.includes(m))
		.sort(ordreFr);
	const distracteurs = intrus.length > 0 ? [intrus[empreinte % intrus.length]] : [];
	const reste = [...intrus, ...autres].filter((m) => !distracteurs.includes(m));
	// Point de départ tiré d'autres bits de l'empreinte que le faux-ami : sans quoi le
	// complément suivrait toujours le même faux-ami.
	const debut = reste.length > 0 ? (empreinte >>> 11) % reste.length : 0;
	const tournes = [...reste.slice(debut), ...reste.slice(0, debut)];
	distracteurs.push(...tournes.slice(0, NB_DISTRACTEURS_RELIER - distracteurs.length));
	return [reponse, ...distracteurs].sort(ordreFr);
}

/* Empreinte entière d'un texte (FNV-1a 32 bits) : sert à CHOISIR de façon déterministe,
   jamais à identifier ni à sécuriser quoi que ce soit. */
function empreinteTexte(texte: string): number {
	let h = 0x811c9dc5;
	for (let i = 0; i < texte.length; i++) {
		h ^= texte.charCodeAt(i);
		h = Math.imul(h, 0x01000193);
	}
	return h >>> 0;
}

/* Repli d'une LISTE À COCHER hors de son runner (#802) : un item à deux faces (`Item.liste`).
   - Papier : la liste entière, sa consigne « Entoure… » et son corrigé, tels que la
     donnée les a écrits.
   - Écran : il n'y a pas de grille à cocher dans une fiche, un bilan guidé ou une révision ;
     la liste devient UNE question oui/non sur un de ses nombres, qui nomme le nombre ET la
     tâche (`RepliListe.question` de la leçon : « 39 est-il un multiple de 3 ? »), jamais un
     « Vrai ou faux ? 39 » nu. Réponse LUE dans `correctes`, jamais recalculée.
   Le nombre interrogé est choisi par l'EMPREINTE de la liste, pas tiré : comme pour un
   « relier » replié, le repli est une fonction pure de l'exercice (la séance partagée fige
   les exercices dans le lien, la feuille et son corrigé rejouent les mêmes items). */
function repliListe(lesson: LessonDef, ex: QcmMulti, liste: ListeACocher): Item {
	const papier: Item['liste'] = {
		consigne: liste.consignePapier,
		nombres: [...ex.propositions],
		aEntourer: [...ex.correctes],
		corrige: liste.corrigePapier,
	};
	if (ex.propositions.length === 0)
		return { text: ex.question, answer: '', kind: 'text', liste: papier, _lesson: lesson.id };
	const empreinte = empreinteTexte(`${ex.question}|${ex.propositions.join('|')}`);
	const nombre = ex.propositions[empreinte % ex.propositions.length];
	const question =
		lesson.exerciseType.repliListe?.question(ex.question, nombre) ??
		`${ex.question} Faut-il cocher ${nombre} ?`;
	return {
		text: question,
		answer: ex.correctes.includes(nombre) ? OUI : NON,
		kind: 'text',
		liste: papier,
		_lesson: lesson.id,
	};
}

/* Manche sans paire : jamais produite par une banque réelle (repli défensif des fabriques
   sur banque vide). Rien à demander ; on rend un item à champ plutôt que de lever. */
function repliAppariementVide(lesson: LessonDef, ex: MancheAppariement): Item {
	return { text: `${ex.question} @`, answer: '', kind: 'text', _lesson: lesson.id };
}

/* Génère un Item prêt à rendre pour n'importe quelle leçon du catalogue.
   - math hérité (calcul mental) : générateur numérique existant (bilanQ) ;
   - math moderne (conversions #89, monnaie #96, numération #98…) : item depuis
     l'ExerciseType (le `@` de la question marque l'emplacement du champ) ; le
     `kind` suit la réponse — numérique (nombre) ou texte (signe <, =, >) ;
   - autres matières : item TEXTE (corrigé par comparaison de chaîne).

   `mode` (#717) : le mode RETENU par l'enfant (#69), quand il change ce que la fiche
   demande. Optionnel et absent partout où il n'a pas de sens (bilan multi-leçons,
   révision, impression) → mode par défaut du type, comportement d'origine. Il est devenu
   nécessaire le jour où une leçon a proposé DEUX modes tenus par le même rendu de fiche
   (écrire un nombre en chiffres romains / le lire) : jusque-là, les modes alternatifs
   avaient tous un runner d'écran à eux, qui recevait déjà le mode, et la fiche pouvait
   l'ignorer sans que rien ne s'en aperçoive. */
export function genLessonItem(lesson: LessonDef, level?: SchoolLevel, mode?: ExerciseMode): Item {
	if (isLegacyMathLesson(lesson)) {
		// Niveau RÉSOLU sur ceux de la leçon (#753) : une leçon rouverte au CM1 y tire sa
		// version CM1 ; une leçon CE2 seule demandée au CM1 reste au CE2 (repli).
		const niveau = level === undefined ? undefined : effectiveLevel(lesson, level);
		const item = bilanQ(MATH_LESSON_NUM[lesson.id], niveau)!;
		item._lesson = lesson.id;
		return item;
	}
	return itemDepuisExercice(lesson, lesson.exerciseType.generate({ level, mode }));
}

/* Série ENTIÈRE d'items d'une leçon, quand sa fabrique sait tirer une session d'un coup
   (`generateSession`) : la garantie est alors GLOBALE et portée par la fabrique — pas de
   répétition d'une manche à l'autre (#392), progression graduée des paliers (#717). Rend
   `null` quand la leçon n'en propose pas (le cas courant) ou qu'elle est sur le moteur
   hérité : l'appelant retombe alors sur des tirages indépendants.

   Le tri des doublons reste à l'appelant (`core/build.ts`) : une fabrique qui sait tirer
   une session sait déjà ce qu'elle y met. */
export function genLessonSession(
	lesson: LessonDef,
	count: number,
	level?: SchoolLevel,
	mode?: ExerciseMode,
): Item[] | null {
	if (isLegacyMathLesson(lesson)) return null;
	const session = lesson.exerciseType.generateSession?.(count, { level, mode });
	return session ? session.map((ex) => itemDepuisExercice(lesson, ex)) : null;
}

/* Conversion `Exercise` → `Item` : le point où chaque format se replie en une question à
   champ unique (fiche, bilan, impression, révision). Extrait de `genLessonItem` (#717)
   pour que la génération PAR SESSION passe exactement par le même repli — un second
   chemin de conversion aurait divergé au premier champ ajouté. Exporté pour la séance
   partagée (#734), dont les exercices arrivent FIGÉS dans le lien et se replient ici. */
export function itemDepuisExercice(lesson: LessonDef, ex: Exercise): Item {
	// Rangement d'une suite (ordre alphabétique #108, ordre des nombres #448) :
	// l'interaction tuiles vit dans son runner d'écran. Ici (fiche/bilan), repli TEXTE
	// non interactif : on liste les éléments mélangés et on attend la suite rangée. La
	// révision, elle, rejoue le vrai widget de rangement (#186/#345), pas ce repli.
	// Séparateur AFFICHÉ : celui de la nature de la suite (#448, `separateurSuite`) — la
	// virgule pour des mots, le point-virgule pour des nombres (en français la virgule
	// est le séparateur DÉCIMAL, « 450, 405 » se lirait comme un nombre à virgule).
	// Formes ACCEPTÉES : la canonique (espaces) plus toutes les combinaisons
	// virgule/point-virgule collées ou espacées (`SEPARATEURS_SUITE`), quelle que soit la
	// nature — l'enfant écrit comme il l'entend, et seul l'ORDRE est en jeu.
	if (ex.type === 'tuilesOrdre') {
		const item: Item = {
			text: `${ex.question} (${ex.tuiles.join(separateurSuite(ex.nature))}) @`,
			answer: ex.ordre.join(' '),
			answers: SEPARATEURS_SUITE.map((sep) => ex.ordre.join(sep)),
			kind: 'text',
			_lesson: lesson.id,
		};
		// Grands nombres GROUPÉS (« 12 345 », rangement au CM1, #753 critère 9) : séparée par
		// de simples espaces, la suite ne se lirait plus (« 12 345 12 346 » : deux nombres ou
		// quatre ?). La réponse lisible prend donc le séparateur des nombres, et la correction
		// lit la saisie NOMBRE PAR NOMBRE (`Item.nombresAttendus`) : « 12 345 » y compte pour
		// un seul nombre, écrit avec ou sans l'espace des milliers. Une suite sans nombre
		// groupé (tout le CE2) garde exactement sa forme et sa correction d'avant.
		const attendus = ex.nature === 'nombres' ? suiteNumeriqueAttendue(ex.ordre) : null;
		if (attendus) {
			item.answer = ex.ordre.join(separateurSuite('nombres'));
			item.nombresAttendus = attendus;
		}
		return item;
	}
	// Tri par thème (#114) : l'interaction (deux colonnes) vit dans son runner.
	// Repli TEXTE non interactif pour fiche/bilan (la révision rejoue le vrai widget,
	// #345) : une tuile tirée au sort de la question et son thème attendu
	// (« la météo » / « la mer »).
	if (ex.type === 'tuilesTri') {
		const tuile = ex.mots[0]; // l'ordre des tuiles est déjà mélangé à la génération
		return {
			text: `Dans quel thème ranger « ${tuile.mot} » ? (${ex.categories[0]} / ${ex.categories[1]}) @`,
			answer: ex.categories[tuile.cat],
			kind: 'text',
			_lesson: lesson.id,
		};
	}
	// Résolution de problèmes (#199) : le runner dédié (ui/lecon-probleme.ts) gère
	// l'énoncé + ses sous-questions. Repli TEXTE pour bilan/fiche : énoncé +
	// question finale en gras, réponse = dernière étape (les étapes intermédiaires
	// ne sont pas corrigées hors du runner dédié). La révision, elle, rejoue le board
	// complet + brouillon (#466), pas ce repli.
	if (ex.type === 'probleme') {
		const last = ex.etapes[ex.etapes.length - 1];
		return {
			text: `${ex.enonce} **${last.question}** @`,
			// Réponse dans la graphie du runner (#255, #542) : la même fonction que la case révélée,
			// au lieu de la copie manuelle de la règle qui vivait ici. Ce qui change vraiment, et
			// rien d'autre : un montant garde ses centimes (« 4,50 » et non « 4,5 »). L'écriture à
			// virgule, elle, était déjà là (#255), clavier décimal du mobile compris.
			// `checkNumerique` tolère virgule et point des deux côtés, donc la correction est
			// insensible à ce choix d'affichage.
			answer: attenduEtapeTexte(last.answer, last.unite),
			kind: 'num',
			// Texte lu aligné sur l'AFFICHÉ du repli (énoncé + question finale), sans la
			// sous-question intermédiaire — absente de l'écran en bilan/fiche.
			parle: `${ex.enonce} ${last.question}`,
			_lesson: lesson.id,
		};
	}
	// Appariement (#392) : l'interaction (relier deux colonnes) vit dans son runner
	// (ui/lecon-appariement.ts). Repli en QCM pour fiche/bilan/impression (la révision
	// monte le vrai widget de liaison, #466) : cf. `repliAppariement`.
	if (ex.type === 'appariement') return repliAppariement(lesson, ex);
	// « Clique sur le mot » (#259, #437) : l'interaction (sélectionner des mots dans une
	// phrase) vit dans son runner (ui/lecon-clic-mot.ts). Repli TEXTE non interactif pour
	// fiche/bilan (la révision monte le vrai widget de sélection, #466) : on montre la
	// phrase et on attend le(s) mot(s)-cible recopié(s) (stockés, jamais recalculés). La
	// consigne est NEUTRE (dérivée de `cibleLabel`, valable pour toutes les natures et tous
	// les genres : verbe, article, nom noyau, conjonction…).
	if (ex.type === 'clicMot') {
		// Jointure PARTAGÉE avec le runner (helper libelleCible) : « et » si la cible n'est pas
		// contiguë (sujet composé, ni…ni), sinon la réponse stockée serait « Emma Chloé »/« ni ni »
		// et une recopie naturelle (« Emma et Chloé ») serait comptée fausse en bilan/fiche.
		const motsCible = libelleCible(ex.tokens, ex.cibleIndices);
		// Phrase à plusieurs cibles possibles (deux groupes nominaux) : le repère de l'écran
		// (`ancre`) désigne la bonne, affiché ET lu (#777, critère 27).
		const quoi = ex.ancre
			? `${ex.cibleLabel ?? 'le mot demandé'} qui contient le mot « ${ex.ancre} »`
			: (ex.cibleLabel ?? 'le mot demandé');
		const item: Item = {
			text: `Recopie ${quoi} : « ${joindrePhrase(ex.tokens)} » @`,
			answer: motsCible,
			kind: 'text',
			parle: `Recopie ${quoi}. ${ex.parle}`,
			_lesson: lesson.id,
		};
		// Cible plurielle NON CONTIGUË (tous les noms/déterminants d'une phrase, sujet composé,
		// ni…ni) : la compétence est de TROUVER les mots, pas de recopier le « et » qui les
		// relie — la liste attendue s'ajoute à l'item pour que la correction accepte espaces,
		// virgules ou « et » (#436). `answer` reste la forme lisible (affichage, corrigé
		// imprimé, journal parent).
		// Une cible CONTIGUË en est EXCLUE : « a mangé » est un groupe verbal, pas une liste —
		// il n'a aucun connecteur à ne pas exiger, et la tolérance y accepterait « a et mangé »,
		// une forme qui n'existe pas. D'où le même prédicat que la jointure (`cibleContigue`).
		if (ex.cibleIndices.length > 1 && !cibleContigue(ex.cibleIndices)) {
			item.motsAttendus = ex.cibleIndices.map((i) => ex.tokens[i]);
		}
		// Face papier « à souligner » (#757, critère 3), si l'exercice la demande : même `quoi`
		// que le repli d'écran, la feuille et l'écran nomment la même cible.
		if (ex.papier === 'souligner') {
			item.souligner = { quoi, tokens: [...ex.tokens], cibleIndices: [...ex.cibleIndices] };
		}
		return item;
	}
	// Droite graduée (#256) : l'interaction (placer un repère) vit dans son runner
	// (ui/lecon-droite-graduee.ts). Repli LECTURE non interactif pour fiche/bilan/révision :
	// on montre la droite avec le repère POSÉ à la cible et on demande de LIRE le nombre
	// repéré (réponse = le libellé de la cible, stocké). La description SVG ne révèle pas la
	// valeur (position à lire) ; la réponse numérique tolère espaces/virgule (checkItemAnswer).
	if (ex.type === 'droiteGraduee') {
		// Passe par le dispatch FigureSpec (#256) plutôt que d'appeler le renderer en direct :
		// le variant `droiteGraduee` a ainsi un vrai consommateur (pas de généricité morte) et
		// tombe sous la couverture de tests du dispatch.
		const figure = renderFigure({
			kind: 'droiteGraduee',
			min: ex.min,
			max: ex.max,
			pas: ex.pas,
			bornes: ex.bornes,
			reperes: [{ valeur: ex.cible }],
			desc: 'Une droite graduée avec un repère à lire.',
		});
		return {
			text: 'Quel nombre est repéré sur la droite graduée ? @',
			answer: ex.cibleLabel,
			kind: 'num',
			figure,
			parle: 'Quel nombre est repéré sur la droite graduée ?',
			_lesson: lesson.id,
		};
	}
	// Liste à cocher (#802) : la liste entière sur papier, une question oui/non à l'écran.
	if (ex.type === 'qcmMulti' && ex.liste) return repliListe(lesson, ex, ex.liste);
	// Multi-sélection (#253) : l'interaction (cocher plusieurs propriétés) vit dans son
	// runner (ui/lecon-qcm-multi.ts). Ce repli n'est normalement PAS atteint (le mode par
	// défaut de la leçon est le vrai/faux mono-réponse, qui produit un `qcm`) ; par sûreté
	// de type et pour un bilan éventuel, on retombe sur UNE proposition jugée vrai/faux
	// (justesse LUE dans `correctes`, jamais recalculée).
	if (ex.type === 'qcmMulti') {
		const prop = ex.propositions[0];
		return {
			text: `Vrai ou faux ? ${prop}`,
			answer: ex.correctes.includes(prop) ? 'Vrai' : 'Faux',
			kind: 'text',
			figure: ex.figure,
			parle: ex.parle,
			_lesson: lesson.id,
		};
	}
	// Division posée (#801) : `division` fait monter la potence partout où l'item se joue
	// (révision, bilans, #816) et l'imprime sur PAPIER (`renderItem`). L'énoncé et le quotient
	// ne servent qu'à relire une réponse donnée avant #816 (bilan commencé puis repris).
	if (ex.type === 'divisionPosee') {
		const operation = operationDivision(ex.dividende, ex.diviseur);
		return {
			text: `${operation} : quel est le quotient ? @`,
			answer: Math.floor(ex.dividende / ex.diviseur),
			kind: 'num',
			division: { dividende: ex.dividende, diviseur: ex.diviseur },
			_lesson: lesson.id,
		};
	}
	// Calcul posé (#97) : item « conteneur » déployé en grille par renderItem.
	if (ex.type === 'posed') {
		const result = ex.op === '+' ? ex.a + ex.b : ex.op === '-' ? ex.a - ex.b : ex.a * ex.b;
		return {
			text: '',
			answer: result,
			kind: 'posed',
			// La variante CM1 (#800) suit l'opération : sans elle, la grille serait celle du CE2.
			posed: { op: ex.op, a: ex.a, b: ex.b, ...(ex.variante ? { variante: ex.variante } : {}) },
			_lesson: lesson.id,
		};
	}
	const question =
		ex.type === 'text' || ex.type === 'qcm' || ex.type === 'tuilesNombre' ? ex.question : '';
	// Figure SVG éventuelle (#88) : portée par 'text'/'qcm', affichée par renderItem.
	const figure = ex.type === 'text' || ex.type === 'qcm' ? ex.figure : undefined;
	// Texte lu à voix haute (#42) si l'énoncé est télégraphique (cf. tts-text).
	const parle = 'parle' in ex ? ex.parle : undefined;
	// Choix d'un QCM (#289) : conservés pour le rendu PAPIER en cases à cocher (jetés
	// jusqu'ici). `choicesView` (vue riche : fraction empilée, terminaison, image) suit
	// `choices` par index. Le runner d'écran n'en dépend pas (il lit l'Exercise).
	const choices = ex.type === 'qcm' ? ex.choices : undefined;
	const choicesView = ex.type === 'qcm' ? ex.choicesView : undefined;
	// Intercaler par intervalle (#240 CM1, #446 CE2) : on fait DESCENDRE les bornes
	// jusqu'à l'Item pour que la correction fiche/sprint/révision (checkItemAnswer) accepte
	// toute valeur strictement dedans — sinon seule la valeur-exemple `answer` passerait.
	// Propagé pour TOUTES les matières (les deux retours ci-dessous), pas seulement les maths :
	// le champ vit sur le type `Exercise` général, donc une leçon de français qui s'en servirait
	// perdrait la bande EN SILENCE si on restreignait la propagation au cas maths — l'oubli ne
	// se verrait ni à la lecture ni en test. Ne pas « simplifier » en le retirant d'un des deux.
	const intervalle = ex.type === 'text' ? ex.intervalle : undefined;
	// Écriture romaine (#717) : même raison de propager dans les DEUX retours que
	// `intervalle` ci-dessus — le drapeau vit sur le type `Exercise` général. Il commande la
	// correction (casse repliée), le champ de saisie et le feedback qui nomme la règle
	// enfreinte ; le perdre en route ne casserait rien de visible, il ferait juste compter
	// faux un « xlvii » juste, en silence.
	const saisieRomaine = ex.type === 'text' ? ex.champRomain : undefined;
	// Présentation en termes insécables (décomposition) : même règle de propagation dans
	// les DEUX retours. La perdre ne casserait rien de visible en test, l'énoncé
	// retomberait juste dans le rendu d'un bloc qui coupait les termes en fin de ligne.
	const decomposition = ex.type === 'text' ? ex.decomposition : undefined;
	// Égalité à trous, programme de calcul et suite de nombres (#826) : mêmes indices de
	// présentation, même règle de propagation dans les DEUX retours. Les perdre ne casserait rien en test de
	// correction : l'énoncé retomberait sur la ligne « □ + 25 = 80, donc □ = ___ ».
	const egalite = ex.type === 'text' ? ex.egalite : undefined;
	const programme = ex.type === 'text' ? ex.programme : undefined;
	const suite = ex.type === 'text' ? ex.suite : undefined;
	// Clavier à virgule et opération de changement de rang (#756) : même règle de
	// propagation dans les DEUX retours. Les perdre ne casserait rien en test de
	// correction : le clavier soufflerait juste « résultat entier », et la correction
	// retomberait sur « ✗ → 25 » sans le tableau avant/après.
	const saisieDecimale = ex.type === 'text' ? ex.champDecimal : undefined;
	const changementRang = ex.type === 'text' ? ex.changementRang : undefined;
	// Correction rédigée d'une saisie fausse (#758) : même règle de propagation dans les DEUX
	// retours. La perdre ne casserait rien de visible en test de correction, la fiche et la
	// révision retomberaient juste sur la révélation seule (« ✗ → 5 »), sans le calcul.
	const correction = ex.type === 'text' ? ex.correction : undefined;
	if (lesson.subject === 'math') {
		// Saisie de l'heure en 2 champs (#88) ; sinon numérique (calcul) ou texte (signe).
		const kind =
			ex.type === 'text' && ex.champHeure
				? 'heure'
				: answerEstNumerique(String(ex.answer))
					? 'num'
					: 'text';
		// `answers` (formes équivalentes acceptées, ex. « 10 h 15 » / « 10h15 ») est
		// aussi propagé pour les maths : la lecture de l'heure tolère plusieurs écritures.
		const answers = ex.type === 'text' ? ex.answers : undefined;
		return {
			text: question,
			answer: ex.answer,
			answers,
			kind,
			figure,
			parle,
			choices,
			choicesView,
			intervalle,
			saisieRomaine,
			decomposition,
			egalite,
			programme,
			suite,
			saisieDecimale,
			changementRang,
			correction,
			_lesson: lesson.id,
		};
	}
	return {
		text: question,
		answer: ex.answer,
		answers: ex.type === 'text' ? ex.answers : undefined,
		kind: 'text',
		figure,
		parle,
		choices,
		choicesView,
		intervalle,
		saisieRomaine,
		decomposition,
		egalite,
		programme,
		suite,
		saisieDecimale,
		changementRang,
		correction,
		_lesson: lesson.id,
	};
}

export function getLessonById(id: string): LessonDef | undefined {
	return ALL_LESSONS.find((l) => l.id === id);
}

/* Leçons d'une matière. Avec un niveau, le résultat est filtré ET trié selon
   l'ordre pédagogique de ce niveau (#208) ; sans niveau, ordre de déclaration. */
export function getLessonsBySubject(subjectId: SubjectId, niveau?: SchoolLevel): LessonDef[] {
	const lessons = ALL_LESSONS.filter(
		(l) => l.subject === subjectId && (!niveau || l.levels.includes(niveau)),
	);
	return niveau ? trierParOrdre(lessons, niveau) : lessons;
}

/* Leçons d'une catégorie. Avec un niveau, filtré ET trié selon l'ordre
   pédagogique (#208) ; sans niveau, ordre de déclaration (composeur/sprint). */
export function getLessonsByCategory(categoryId: CategoryId, niveau?: SchoolLevel): LessonDef[] {
	const lessons = ALL_LESSONS.filter(
		(l) => l.category === categoryId && (!niveau || l.levels.includes(niveau)),
	);
	return niveau ? trierParOrdre(lessons, niveau) : lessons;
}

/* Résout une liste d'identifiants en LessonDef du catalogue, dans l'ordre
   demandé et en ignorant les inconnus. Sert au sprint personnalisé (#64) :
   un favori peut référencer une leçon disparue du catalogue. */
export function lessonsForIds(ids: string[]): LessonDef[] {
	return ids
		.map((id) => ALL_LESSONS.find((l) => l.id === id))
		.filter((l): l is LessonDef => l !== undefined);
}

/* Catégorie commune à un ensemble de leçons (#65) : renvoie l'identifiant de
   catégorie si toutes les leçons connues partagent la même, sinon `undefined`
   (sélection multi-catégories ou vide). Sert à rattacher un favori à sa
   catégorie, qu'il soit composé depuis l'écran scopé ou depuis l'accueil. */
export function commonCategoryId(lessonIds: string[]): CategoryId | undefined {
	const cats = new Set(lessonsForIds(lessonIds).map((l) => l.category));
	return cats.size === 1 ? [...cats][0] : undefined;
}

/* Une sélection de leçons peut-elle alimenter un sprint (#778) ? Il lui faut au moins une
   leçon CONNUE et éligible : c'est exactement le pool que tire `startCustomSprint` pour un
   favori (`lessonsForIds` puis `estEligibleSprintHorsNiveau`, sans filtre de niveau). Sans
   ce garde, un favori Sprint fait de problèmes partait sur un sprint vide et renvoyait à
   l'accueil sans un mot. Le composeur s'en sert pour refuser, à la création comme à
   l'édition. */
export function sprintJouable(lessonIds: string[]): boolean {
	return lessonsForIds(lessonIds).some(estEligibleSprintHorsNiveau);
}
