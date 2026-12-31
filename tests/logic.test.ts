/* ============================================================
   Tests de la logique « Ludaskia » (Vitest).
   Lancer :  npm test
   ------------------------------------------------------------
   Portés depuis l'ancien tests/run.js (contexte vm + stubs) vers
   des imports ES modules directs. On teste la logique pure (la
   génération, la persistance et les règles de récompense ; pas le
   rendu DOM).

   Fraîcheur d'environnement : en modules ES l'état est un singleton.
   On reproduit l'ancien freshEnv() avant chaque test :
   - localStorage.clear()
   - on rebranche le hook d'écriture (setOnDataWrite(touchActiveProfile),
     effet de bord que faisait profiles.js au chargement),
   - on appelle initProfiles() pour recréer un profil par défaut + le
     préfixe actif.
   Le rendu n'a plus d'état de module à réinitialiser (#352) : renderItem
   reçoit un RenderContext explicite (createRenderContext()).
   ============================================================ */
import { beforeEach, describe, test, expect } from 'vitest';

import {
	rnd,
	choice,
	sample,
	commKey,
	uniqueComm,
	uniqueExact,
	escapeHTML,
	fmt,
	normalizeText,
	withSeed,
} from '../src/core/utils';
import { lsGet, lsSet, setOnDataWrite } from '../src/core/storage';
import {
	add,
	sub,
	mul,
	dbl,
	half,
	comp,
	facteur,
	renderItem,
	createRenderContext,
} from '../src/core/items';
import {
	LESSONS,
	buildFiches,
	THEMES,
	bilanQ,
	bilanBlocks,
	bilanHTML,
	buildPrintableDOM,
	CIBLES_MOITIES,
	CIBLES_MOITIE_PAIR,
	CIBLES_DECOMPO_MULT,
	FACTEURS_MULTIPLES_50,
	DIVIDENDES_DIV_10,
	DIVIDENDES_DIV_100,
	LESSONS_CALCUL_MENTAL,
} from '../src/core/lessons';
import {
	RUNS_KEY,
	loadRuns,
	cmpRun,
	runPct,
	fmtRecord,
	recordRun,
	startOfWeek,
	startOfMonth,
	countSince,
	STREAK_KEY,
	todayStr,
	daysBetween,
	getStreak,
	updateStreak,
	streakSuffix,
	STARS_KEY,
	recordLessonResult,
	starsEarned,
	LESSON_STATS_KEY,
	loadLessonStats,
	recordLessonStats,
	lessonAvgPct,
	LESSON_FIRST_SEEN_KEY,
	loadLessonFirstSeen,
	markLessonsFirstSeen,
	countNewLessonsSince,
	XP_KEY,
	getXP,
	addXP,
	NIVEAU_MAX,
	xpVersSuivant,
	xpPourNiveau,
	niveauDepuisXP,
	progressionNiveau,
} from '../src/core/progress';
import { recordLessonRun } from '../src/core/lesson-run';
import {
	CHALLENGES,
	challengeContext,
	weakLessons,
	GOAL_KEY,
	GOALS_DONE_KEY,
	getGoalsDone,
	getGoal,
	updateGoal,
	TROPHIES_KEY,
	TROPHIES,
	loadTrophies,
	gSnapshot,
	evaluateTrophies,
	type GSnapshot,
} from '../src/core/rewards';
import { REGULARITY } from '../src/ui/render';
import { sprintQuestionBody } from '../src/ui/sprint';
import {
	getAllLessons,
	getLessonsByCategory,
	genLessonItem,
	getLessonById,
	lessonsForIds,
	bilanMode,
	commonCategoryId,
	isPosedLesson,
	isOrderingLesson,
	isTriLesson,
	isProblemeLesson,
	isPairingLesson,
	CATEGORIES,
	ORTHO_CATEGORY_ID,
	MATH_LESSON_NUM,
} from '../src/core/catalog';
import { VOCAB_LESSONS, trierAlpha } from '../src/data/francais/vocabulaire';
import { checkItemAnswer, figureBlock } from '../src/core/items';
import type { PosedSpec } from '../src/core/items';
import { nettoyerSaisieNombre } from '../src/core/nombres';
import {
	renderHorloge,
	renderFigure,
	pointOnCircle,
	renderPolygoneCote,
	renderQuadrillage,
	boundaryEdges,
	renderFigurePlane,
	renderSceneFigures,
	renderCercle,
	renderSolide,
} from '../src/core/figures';
import { checkAnswer } from '../src/core/exercise';
import type { Exercise } from '../src/core/exercise';
import { canReloadNow } from '../src/core/version';
import type { ReloadState, ReloadThresholds } from '../src/core/version';
import { genItems, buildLessonFiche } from '../src/core/build';
import {
	conjugationType,
	VERBS,
	CONJ_LESSONS,
	getVerb,
	VERB_GROUPE,
	displayPronoun,
} from '../src/data/francais/conjugaison';
import { SUJETS, GRAMMAIRE_SUJET_LESSONS } from '../src/data/francais/grammaire-sujet';
import {
	CLASSES,
	ARTICLES,
	ADVERBES,
	ITEMS_CLASSES,
	CLASSES_LESSONS,
} from '../src/data/francais/classes-mots';
import { ACCORD_LESSONS, transfosDisponibles } from '../src/data/francais/accords';
import { HOMOPHONE_PAIRS, HOMOPHONE_LESSONS } from '../src/data/francais/homophones';
import {
	MBP_BANK,
	MBP_LESSONS,
	tiragePondere,
	poidsDe,
	motComplet,
} from '../src/data/francais/mbp';
import { GROUPES_SENS, SENS_FIGURE_LESSONS } from '../src/data/francais/sens-figure';
import { CHAMPS, TOUS_LES_MOTS, CHAMPS_LESSONS } from '../src/data/francais/champs-lexicaux';
import {
	FAMILLES,
	PREFIXES,
	SUFFIXES,
	ITEMS_FAMILLES,
	FAMILLES_LESSONS,
	appariementType,
} from '../src/data/francais/familles';
import { variantes as heureVariantes } from '../src/data/maths/heure';
import {
	EXPRESS_CAP,
	expressQuestionsPerLesson,
	expressWeight,
	sampleExpressLessons,
} from '../src/core/bilan-express';
import {
	etatNeuf,
	estDu,
	estAcquis,
	avancerEtat,
	PALIER_ACQUIS,
	REVISION_INTERVALLES,
	REVISION_CONTROLE_ACQUIS,
	REVISION_PLAFOND,
	REVISION_PLAFOND_MIN,
	REVISION_PLAFOND_MAX,
	REVISION_PLAFOND_CHOIX,
	JOUR,
} from '../src/core/revision';
import {
	selectDueGroups,
	countDue,
	prochaineEcheance,
	aDesRevisions,
	effortRevisionAffiche,
} from '../src/core/revision-select';
import { loadLessonRevisions, backfillLessonRevisions } from '../src/core/progress';
import { loadOrtho, saveOrtho, backfillMotRevisions } from '../src/core/orthographe/store';
import { migrateRevisions } from '../src/core/revision-migrate';
import type { OrthoState, EtatRevision } from '../src/core/orthographe/types';
import {
	RANGS,
	titreDuNiveau,
	MASCOTTE,
	mascotteDuNiveau,
	AVATARS_FORET,
	niveauRequisAvatar,
	avatarsForetDebloques,
	THEMES as THEMES_UNLOCK,
	themesDebloques,
	recompensesNiveau,
	recompensesEntre,
} from '../src/core/unlocks';
import {
	getTheme,
	setTheme,
	animationsReduites,
	setAnimationsReduites,
} from '../src/ui/preferences';
import {
	loadProfilesMeta,
	listProfiles,
	activeProfile,
	setActiveProfile,
	addProfile,
	renameProfile,
	setProfileEmoji,
	getXPFor,
	avatarAutorise,
	resetProfile,
	deleteProfile,
	exportProfiles,
	importProfiles,
	touchActiveProfile,
	initProfiles,
	setPref,
	getRevisionPlafond,
	PROFILE_EMOJIS,
} from '../src/core/profiles';
import {
	RESUME_KEY,
	RESUME_VERSION,
	RESUME_TTL_MS,
	RESUME_MAX_STORED,
	leconKey,
	bilanCategoryKey,
	bilanCustomKey,
	loadResumes,
	getResume,
	hasResume,
	upsertResume,
	removeResume,
	clearResumes,
	type ResumeGrille,
} from '../src/core/resume';
import { loadBilans, saveBilan } from '../src/core/bilans';
import { brut } from '../src/core/html';

// API agrégée (parité avec l'ancien globalThis.__api), pour conserver le style `api.x`.
const api = {
	rnd,
	choice,
	sample,
	commKey,
	uniqueComm,
	uniqueExact,
	escapeHTML,
	fmt,
	lsGet,
	lsSet,
	add,
	sub,
	mul,
	dbl,
	half,
	comp,
	facteur,
	renderItem,
	createRenderContext,
	LESSONS,
	buildFiches,
	THEMES,
	bilanQ,
	bilanBlocks,
	bilanHTML,
	buildPrintableDOM,
	RUNS_KEY,
	loadRuns,
	cmpRun,
	runPct,
	fmtRecord,
	recordRun,
	startOfWeek,
	startOfMonth,
	countSince,
	REGULARITY,
	STREAK_KEY,
	todayStr,
	daysBetween,
	getStreak,
	updateStreak,
	streakSuffix,
	CHALLENGES,
	challengeContext,
	weakLessons,
	STARS_KEY,
	recordLessonResult,
	starsEarned,
	LESSON_STATS_KEY,
	loadLessonStats,
	recordLessonStats,
	lessonAvgPct,
	LESSON_FIRST_SEEN_KEY,
	loadLessonFirstSeen,
	markLessonsFirstSeen,
	countNewLessonsSince,
	XP_KEY,
	getXP,
	addXP,
	NIVEAU_MAX,
	xpVersSuivant,
	xpPourNiveau,
	niveauDepuisXP,
	progressionNiveau,
	RANGS,
	titreDuNiveau,
	MASCOTTE,
	mascotteDuNiveau,
	AVATARS_FORET,
	niveauRequisAvatar,
	avatarsForetDebloques,
	themesDebloques,
	getTheme,
	setTheme,
	animationsReduites,
	setAnimationsReduites,
	recompensesNiveau,
	recompensesEntre,
	GOAL_KEY,
	GOALS_DONE_KEY,
	getGoalsDone,
	getGoal,
	updateGoal,
	TROPHIES_KEY,
	TROPHIES,
	loadTrophies,
	gSnapshot,
	evaluateTrophies,
	sprintQuestionBody,
	loadProfilesMeta,
	listProfiles,
	activeProfile,
	setActiveProfile,
	addProfile,
	renameProfile,
	resetProfile,
	deleteProfile,
	setProfileEmoji,
	getXPFor,
	avatarAutorise,
	PROFILE_EMOJIS,
	exportProfiles,
	importProfiles,
	lessonsForIds,
	bilanMode,
	commonCategoryId,
};

// Remet l'environnement à neuf (localStorage vierge) avant chaque test. Le rendu n'a
// plus d'état de module à réinitialiser (#352) : renderItem reçoit un RenderContext
// explicite, donc aucun état ne fuit d'un test à l'autre.
beforeEach(() => {
	localStorage.clear();
	// Effet de bord que faisait profiles.js au chargement (hook de bump updatedAt).
	setOnDataWrite(touchActiveProfile);
	// Profil par défaut + préfixe actif (comme initProfiles() au chargement).
	initProfiles();
});

// Décale une date 'YYYY-MM-DD' de delta jours (pour simuler hier/avant-hier).
function shiftDay(_api: any, dStr: string, delta: number) {
	const d = new Date(dStr + 'T00:00:00');
	d.setDate(d.getDate() + delta);
	return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/* ============================================================
   Tests
   ============================================================ */
describe('Utilitaires', () => {
	test('fmt formate mm:ss', () => {
		expect(api.fmt(0)).toBe('00:00');
		expect(api.fmt(65000)).toBe('01:05');
		expect(api.fmt(600000)).toBe('10:00');
	});
	test('rnd reste dans les bornes', () => {
		for (let i = 0; i < 200; i++) {
			const v = api.rnd(2, 9);
			expect(v >= 2 && v <= 9).toBe(true);
		}
	});
	test('sample renvoie n éléments', () => {
		expect(api.sample([1, 2, 3, 4, 5], 3).length).toBe(3);
	});
});

/* escapeHTML — le contrat est éprouvé sur le RÉSULTAT côté navigateur (ce que le parseur
   reconstruit du markup produit), pas sur la table de correspondance du code : pour toute
   chaîne, l'interpoler puis la relire doit rendre la chaîne D'ORIGINE, en contenu de balise
   comme en valeur d'attribut, sans qu'aucun nœud ni aucun attribut n'ait été fabriqué au
   passage. Un test qui recopierait la table passerait aussi bien sur un échappement
   incomplet (celui d'avant, qui laissait filer `"`). */
describe('escapeHTML : les cinq caractères qui changent le sens du markup', () => {
	/* Chaînes d'épreuve : les cinq caractères isolés puis mêlés, des cas RÉELS de l'appli
	   (nom de liste saisi par un adulte, énoncé français à apostrophe, comparaison « 5 < 7 »)
	   et des charges qui exploitent chaque vecteur de sortie d'attribut. */
	const HOSTILES = [
		'',
		'&',
		'<',
		'>',
		'"',
		"'",
		'&<>"\'',
		'Mots "difficiles"',
		"point d'exclamation",
		'a & b < c > d',
		'&lt;',
		'&amp;',
		'<img src=x onerror=alert(1)>',
		'" onmouseover="alert(1)',
		"' onfocus='alert(1)",
		'5 < 7 et 7 > 5',
		'Nombre d’images', // apostrophe TYPOGRAPHIQUE : rien à échapper
	];

	const hote = () => document.createElement('div');

	test('les cinq caractères, un par un', () => {
		expect(api.escapeHTML('&')).toBe('&amp;');
		expect(api.escapeHTML('<')).toBe('&lt;');
		expect(api.escapeHTML('>')).toBe('&gt;');
		expect(api.escapeHTML('"')).toBe('&quot;');
		// `&#39;` et non `&apos;` : cette entité n'existe pas en HTML 4, la forme numérique
		// est comprise partout.
		expect(api.escapeHTML("'")).toBe('&#39;');
	});

	test('chaîne vide, et chaîne sans caractère de markup laissée intacte', () => {
		expect(api.escapeHTML('')).toBe('');
		expect(api.escapeHTML('Nombre de billes')).toBe('Nombre de billes');
		// Guillemets français et apostrophe typographique ne sont PAS du markup : les toucher
		// abîmerait les énoncés (« l’élève ») sans rien protéger.
		expect(api.escapeHTML('« l’élève a 12 € »')).toBe('« l’élève a 12 € »');
	});

	test('un seul passage : le & produit par un autre remplacement n’est pas ré-échappé', () => {
		// `<` doit donner `&lt;`, surtout PAS `&amp;lt;` — qui afficherait le texte « &lt; »
		// à l'écran au lieu du chevron. C'est le piège d'un échappement en deux `replace`.
		expect(api.escapeHTML('<b>')).toBe('&lt;b&gt;');
		expect(api.escapeHTML('&<>"\'')).toBe('&amp;&lt;&gt;&quot;&#39;');
		// Symétriquement, une entrée qui contient DÉJÀ le texte « &lt; » doit ressortir en
		// `&amp;lt;` : c'est du texte littéral à préserver, pas un chevron.
		expect(api.escapeHTML('&lt;')).toBe('&amp;lt;');
	});

	test('round-trip en CONTENU de balise : le texte affiché est la chaîne d’origine', () => {
		for (const s of HOSTILES) {
			const d = hote();
			d.innerHTML = `<p>${api.escapeHTML(s)}</p>`;
			expect(d.textContent, s).toBe(s);
			expect(d.children.length, s).toBe(1); // aucun élément fabriqué par la chaîne
		}
	});

	test('round-trip en VALEUR D’ATTRIBUT : aucun attribut fabriqué (le cas qui motive les 5)', () => {
		for (const s of HOSTILES) {
			const d = hote();
			d.innerHTML = `<button class="b" aria-label="${api.escapeHTML(s)}" data-fin="1"></button>`;
			const b = d.querySelector('button');
			expect(b, s).toBeTruthy();
			expect(b!.getAttribute('aria-label'), s).toBe(s);
			// Exactement les trois attributs du gabarit : la valeur n'a rien pu ajouter, et
			// `data-fin` prouve que la fin du gabarit n'a pas été avalée par la valeur.
			expect([...b!.getAttributeNames()].sort(), s).toEqual(['aria-label', 'class', 'data-fin']);
		}
	});

	test('contre-épreuve : SANS échappement, la valeur d’attribut se referme et injecte', () => {
		// Sans elle, le test précédent passerait aussi avec une fonction qui n'échappe rien —
		// il prouve donc que le parsing SAIT voir l'injection quand elle a lieu. C'est
		// exactement l'état d'avant pour `"` : le `<` n'est pas nécessaire pour injecter.
		const d = hote();
		const brut = 'Mots " onmouseover="alert(1)';
		d.innerHTML = `<button class="b" aria-label="${brut}" data-fin="1"></button>`;
		const b = d.querySelector('button')!;
		expect(b.getAttributeNames()).toContain('onmouseover');
		expect(b.getAttribute('aria-label')).toBe('Mots ');
		expect(b.getAttribute('aria-label')).not.toBe(brut);
	});

	test('appliquée DEUX fois elle ré-échappe : ce n’est PAS une opération idempotente', () => {
		// Comportement RÉEL constaté (et normal) : la sortie contient des `&`, qui sont du
		// texte à échapper au tour suivant. Conséquence pratique : ne jamais échapper une
		// chaîne déjà échappée — l'utilisateur lirait « &quot; » à l'écran.
		expect(api.escapeHTML(api.escapeHTML('a & b'))).toBe('a &amp;amp; b');
		expect(api.escapeHTML(api.escapeHTML('"'))).toBe('&amp;quot;');
		const d = hote();
		d.innerHTML = `<p>${api.escapeHTML(api.escapeHTML('a & b'))}</p>`;
		expect(d.textContent).toBe('a &amp; b'); // une couche de trop, visible à l'écran
		// En revanche, une chaîne sans aucun des cinq caractères est un point fixe.
		expect(api.escapeHTML(api.escapeHTML('rien à échapper'))).toBe('rien à échapper');
	});
});

describe('Items', () => {
	test('opérations correctes', () => {
		expect(api.add(3, 4).answer).toBe(7);
		expect(api.sub(9, 2).answer).toBe(7);
		expect(api.mul(6, 7).answer).toBe(42);
		expect(api.dbl(8).answer).toBe(16);
		expect(api.half(10).answer).toBe(5);
		expect(api.comp(3, 10).answer).toBe(7);
		expect(api.facteur(4, 60).answer).toBe(15);
	});
	test('renderItem remplace @ par un champ', () => {
		const h = api.renderItem(api.add(2, 3), api.createRenderContext());
		expect(h.balisage.includes('@')).toBe(false);
		expect(/class="ans /.test(h.balisage)).toBe(true);
		expect(/data-answer="5"/.test(h.balisage)).toBe(true);
	});
	test('renderItem : anti-suggestion sur le texte uniquement (issue #67)', () => {
		// Réponse texte : déguisée en mot de passe pour bloquer les suggestions du clavier.
		const txt = api.renderItem(
			{ text: 'x = @', answer: 'mangé', kind: 'text' },
			api.createRenderContext(),
		);
		expect(/type="password"/.test(txt.balisage)).toBe(true);
		// Calcul : saisie numérique inchangée (pas de type password).
		const num = api.renderItem(api.add(2, 3), api.createRenderContext());
		expect(/type="password"/.test(num.balisage)).toBe(false);
		expect(/inputmode="numeric"/.test(num.balisage)).toBe(true);
	});
});

describe('RenderContext (#352)', () => {
	test('document multi-bloc : contexte partagé ⇒ ids de champ uniques', () => {
		// bilanHTML rend 15 leçons dans UN document avec un seul contexte : le compteur d'id
		// est partagé, donc chaque champ .ans a un id distinct. Sinon deux blocs pourraient
		// porter le même id="aN" et verify() (lookup sessionItems[inp.id]) confondrait leurs
		// réponses — c'est l'invariant central que garantit le contexte partagé (#352).
		const html = api.bilanHTML(1);
		const ids = [...html.balisage.matchAll(/id="(a\d+)"/g)].map((m) => m[1]);
		expect(ids.length).toBeGreaterThan(15); // 15 leçons × 3 questions : vrai multi-bloc
		expect(new Set(ids).size).toBe(ids.length); // aucun id en double
	});

	test('deux contextes sont indépendants : compteur local, chacun repart de a0', () => {
		const item = api.add(2, 3);
		const a = api.renderItem(item, api.createRenderContext());
		const b = api.renderItem(item, api.createRenderContext());
		// Chaque contexte a son propre compteur : le premier champ de chacun est « a0 »
		// (aucune fuite d'état d'un rendu à l'autre — le point de #352).
		expect(a.balisage).toContain('id="a0"');
		expect(b.balisage).toContain('id="a0"');
	});
});

describe('Leçons & bilans', () => {
	test('buildFiches produit 15 fiches couvrant les 15 leçons', () => {
		const html = api.buildFiches();
		expect(html.length).toBe(15);
		const seen = new Set(
			[
				...html
					.map((f) => f.balisage)
					.join('')
					.matchAll(/data-lesson="([^"]+)"/g),
			].map((m) => m[1]),
		);
		expect(seen.size).toBe(15);
	});
	test('bilan express : 45 champs tagués (3 par leçon)', () => {
		const h = api.bilanHTML(1);
		expect([...h.balisage.matchAll(/data-lesson=/g)].length).toBe(45);
		expect([...h.balisage.matchAll(/data-lesson="math-tables-multiplication"/g)].length).toBe(3);
	});
	test('bilanQ renvoie un item valide pour chaque leçon', () => {
		// 1–15 = CE2, 16–17 = CM1 (#241).
		for (let k = 1; k <= 17; k++) {
			const q = api.bilanQ(k);
			expect(q && typeof q.text === 'string' && Number.isFinite(q.answer)).toBe(true);
		}
	});
	test('aucun résultat négatif (hors-programme)', () => {
		for (let k = 1; k <= 17; k++)
			for (let i = 0; i < 300; i++) {
				const q = api.bilanQ(k)!;
				expect(Number(q.answer) >= 0).toBe(true);
			}
	});
});

/* ============================================================
   Variété des plages de calcul mental (anti-répétition, #287).
   On tire BEAUCOUP d'échantillons de bilanQ (générateur interactif, le plus
   important pour l'anti-répétition) et on vérifie : les nouvelles bornes sont
   atteintes, les réponses générées sont exactes, et fiche ⇄ bilanQ partagent les
   mêmes ensembles (cohérence imprimable == entraînement).
   ============================================================ */
describe('Calcul mental : variété des plages (#287)', () => {
	// Petit helper : extrait les deux opérandes/cible d'un item de calcul mental.
	const ECH = 4000; // beaucoup d'échantillons pour couvrir les bornes

	test('math-complements (k=2) : compléments à 10, à 100 ET à 1000, réponses exactes', () => {
		const totaux = new Set<number>();
		for (let i = 0; i < ECH; i++) {
			const it = bilanQ(2)!;
			// Forme « a + @ = total » : on relit a et total depuis le texte.
			const m = it.text.match(/^(\d+) \+ @ = (\d+)$/);
			expect(m).not.toBeNull();
			const a = Number(m![1]),
				total = Number(m![2]);
			totaux.add(total);
			expect(Number(it.answer)).toBe(total - a); // réponse = complément exact
			expect(Number(it.answer)).toBeGreaterThanOrEqual(0);
			expect(total).toBeLessThanOrEqual(10000); // champ CE2 ≤ 10 000
		}
		// Les trois familles apparaissent (l'ancien pool n'avait que 10 et 100).
		expect(totaux.has(10)).toBe(true);
		expect(totaux.has(100)).toBe(true);
		expect(totaux.has(1000)).toBe(true);
	});

	test('math-doubles (k=3) : n atteint 1 jusqu’à 50, double exact', () => {
		let nMax = 0,
			nMin = Infinity;
		for (let i = 0; i < ECH; i++) {
			const it = bilanQ(3)!;
			const m = it.text.match(/^double de (\d+) = @$/);
			expect(m).not.toBeNull();
			const n = Number(m![1]);
			nMax = Math.max(nMax, n);
			nMin = Math.min(nMin, n);
			expect(Number(it.answer)).toBe(2 * n); // double exact
		}
		expect(nMax).toBe(50); // borne haute CE2 atteinte (anciennement 39 → 35 en bilanQ)
		expect(nMin).toBeGreaterThanOrEqual(1);
	});

	test('CIBLES_MOITIES : ~30 cibles à moitié TOUJOURS entière, plus variées que l’ancienne liste (16)', () => {
		expect(CIBLES_MOITIES.length).toBeGreaterThan(16); // variété > ancienne liste figée
		for (const n of CIBLES_MOITIES) expect(n % 2).toBe(0); // moitié entière garantie
		// Couvre les trois familles attendues.
		expect(CIBLES_MOITIES).toContain(20); // pairs ≤ 20
		expect(CIBLES_MOITIES).toContain(100); // dizaines entières ≤ 100
		expect(CIBLES_MOITIES).toContain(200); // centaines rondes
		expect(CIBLES_MOITIES).toContain(400);
	});

	test('math-moities (k=4) : générateur, moitié entière, tire dans CIBLES_MOITIES', () => {
		const vus = new Set<number>();
		const ensemble = new Set(CIBLES_MOITIES);
		for (let i = 0; i < ECH; i++) {
			const it = bilanQ(4)!;
			const m = it.text.match(/^La moitié de (\d+) = @$/);
			expect(m).not.toBeNull();
			const n = Number(m![1]);
			vus.add(n);
			expect(ensemble.has(n)).toBe(true); // jamais hors plage
			expect(Number.isInteger(Number(it.answer))).toBe(true); // moitié entière
			expect(Number(it.answer)).toBe(n / 2); // exacte
		}
		// On finit par couvrir la quasi-totalité des cibles (variété réelle).
		expect(vus.size).toBeGreaterThanOrEqual(CIBLES_MOITIES.length - 2);
	});

	test('CIBLES_MOITIE_PAIR : pairs 22–98, EXCLUT les multiples de 10 et les cibles de moities (~35)', () => {
		expect(CIBLES_MOITIE_PAIR.length).toBeGreaterThan(14); // variété > ancienne liste (14)
		const moities = new Set(CIBLES_MOITIES);
		for (const n of CIBLES_MOITIE_PAIR) {
			expect(n % 2).toBe(0); // pair → moitié entière
			expect(n).toBeGreaterThanOrEqual(22);
			expect(n).toBeLessThanOrEqual(98);
			expect(n % 10).not.toBe(0); // pas de multiple de 10 (exclusion demandée)
			expect(moities.has(n)).toBe(false); // pas de doublon avec « Les moitiés »
		}
	});

	test('math-moitie-pair (k=8) : générateur, moitié entière, exclut les multiples de 10', () => {
		const vus = new Set<number>();
		const ensemble = new Set(CIBLES_MOITIE_PAIR);
		for (let i = 0; i < ECH; i++) {
			const it = bilanQ(8)!;
			const m = it.text.match(/^La moitié de (\d+) = @$/);
			expect(m).not.toBeNull();
			const n = Number(m![1]);
			vus.add(n);
			expect(ensemble.has(n)).toBe(true);
			expect(n % 10).not.toBe(0); // jamais un multiple de 10
			expect(Number.isInteger(Number(it.answer))).toBe(true);
			expect(Number(it.answer)).toBe(n / 2); // exacte
		}
		expect(vus.size).toBeGreaterThanOrEqual(CIBLES_MOITIE_PAIR.length - 3);
		// Le seuil de charge CE2 (passage par décomposition) est bien atteint mais borné.
		expect(vus.has(74)).toBe(true);
		expect(vus.has(98)).toBe(true);
	});

	test('CIBLES_DECOMPO_MULT : b dans {12–19} ∪ {21–29 hors ×10} (~17, élargi)', () => {
		expect(CIBLES_DECOMPO_MULT.length).toBeGreaterThan(8); // élargi vs petite liste figée
		for (const b of CIBLES_DECOMPO_MULT) {
			const ok = (b >= 12 && b <= 19) || (b >= 21 && b <= 29);
			expect(ok).toBe(true);
			expect(b % 10).not.toBe(0); // 20 exclu (multiple de 10)
		}
		// Bornes représentatives présentes.
		expect(CIBLES_DECOMPO_MULT).toContain(12);
		expect(CIBLES_DECOMPO_MULT).toContain(19);
		expect(CIBLES_DECOMPO_MULT).toContain(21);
		expect(CIBLES_DECOMPO_MULT).toContain(29);
		expect(CIBLES_DECOMPO_MULT).not.toContain(20);
	});

	test('math-decomposer-multiplication (k=15) : a∈[3,9], b dans la plage élargie, produit exact', () => {
		let aMax = 0,
			aMin = Infinity;
		const bVus = new Set<number>();
		const bEnsemble = new Set(CIBLES_DECOMPO_MULT);
		for (let i = 0; i < ECH; i++) {
			const it = bilanQ(15)!;
			const m = it.text.match(/^(\d+) × (\d+) = @$/);
			expect(m).not.toBeNull();
			const a = Number(m![1]),
				b = Number(m![2]);
			aMax = Math.max(aMax, a);
			aMin = Math.min(aMin, a);
			bVus.add(b);
			expect(bEnsemble.has(b)).toBe(true); // b toujours dans la plage élargie
			expect(Number(it.answer)).toBe(a * b); // produit exact
		}
		expect(aMin).toBe(3);
		expect(aMax).toBe(9); // borne haute élargie (anciennement 8)
		// b couvre largement la plage (variété réelle, pas la vieille liste de 8 valeurs).
		expect(bVus.size).toBeGreaterThanOrEqual(CIBLES_DECOMPO_MULT.length - 1);
	});

	test('fiches imprimables des leçons modifiées se construisent sans exception', () => {
		// La fiche partage les mêmes plages que bilanQ : on vérifie qu'elle se rend.
		for (const id of [
			'math-complements',
			'math-doubles',
			'math-moities',
			'math-moitie-pair',
			'math-decomposer-multiplication',
		]) {
			expect(() => buildLessonFiche(id)).not.toThrow();
			const html = buildLessonFiche(id);
			expect(html.balisage).toContain('<input'); // au moins un champ de réponse
			expect(html.balisage).not.toContain('@'); // le `@` est remplacé par le champ
		}
	});

	test('le complément à 1000 apparaît bien sur la fiche imprimable', () => {
		// On régénère plusieurs fois la fiche pour voir au moins un total de 1000.
		// Le `@` est déjà remplacé par le champ → on cherche le « = 1000 » rendu (un
		// complément à 1000 sur une centaine ronde : « 300 = </span> » suivi du total).
		let vu1000 = false;
		for (let i = 0; i < 200 && !vu1000; i++) {
			if (/= 1000\b/.test(buildLessonFiche('math-complements').balisage)) vu1000 = true;
		}
		expect(vu1000).toBe(true);
	});
});

/* ============================================================
   Calcul mental CM1 (issue #241) : multiples de 50 ; ÷10 et ÷100.
   Invariant n°1 : les divisions ÷10/÷100 ont des quotients ENTIERS exacts
   (jamais de reste ni de virgule). On vérifie aussi les bornes (quotient ≤ 2
   chiffres) et la variété du nombre de zéros du dividende.
   ============================================================ */
describe('Calcul mental CM1 (#241)', () => {
	const ECH = 4000;

	test('FACTEURS_MULTIPLES_50 : 2 → 12 (même plage que les multiples de 25)', () => {
		expect(FACTEURS_MULTIPLES_50).toEqual([2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
	});

	test('DIVIDENDES_DIV_10 : multiples exacts de 10, quotient 2 → 99', () => {
		expect(DIVIDENDES_DIV_10[0]).toBe(20); // pas de trivial 10÷10
		expect(DIVIDENDES_DIV_10[DIVIDENDES_DIV_10.length - 1]).toBe(990);
		for (const d of DIVIDENDES_DIV_10) {
			expect(d % 10).toBe(0); // finit par 0 → quotient entier
			const q = d / 10;
			expect(Number.isInteger(q)).toBe(true);
			expect(q).toBeGreaterThanOrEqual(2);
			expect(q).toBeLessThanOrEqual(99); // quotient ≤ 2 chiffres
		}
	});

	test('DIVIDENDES_DIV_100 : multiples exacts de 100, quotient 2 → 99', () => {
		expect(DIVIDENDES_DIV_100[0]).toBe(200);
		expect(DIVIDENDES_DIV_100[DIVIDENDES_DIV_100.length - 1]).toBe(9900);
		for (const d of DIVIDENDES_DIV_100) {
			expect(d % 100).toBe(0); // finit par « 00 » → quotient entier
			const q = d / 100;
			expect(Number.isInteger(q)).toBe(true);
			expect(q).toBeGreaterThanOrEqual(2);
			expect(q).toBeLessThanOrEqual(99);
		}
	});

	test('math-multiples-50 (k=16) : multiple exact de 50, 100 → 600', () => {
		const facteurs = new Set<number>();
		for (let i = 0; i < ECH; i++) {
			const it = bilanQ(16)!;
			const m = it.text.match(/^(\d+) × 50 = @$/);
			expect(m).not.toBeNull();
			const a = Number(m![1]);
			facteurs.add(a);
			expect(a).toBeGreaterThanOrEqual(2);
			expect(a).toBeLessThanOrEqual(12);
			expect(Number(it.answer)).toBe(a * 50); // produit exact
			expect(Number(it.answer) % 50).toBe(0); // toujours un multiple de 50
		}
		// Toute la plage 2 → 12 est couverte (variété réelle).
		expect(facteurs.size).toBe(FACTEURS_MULTIPLES_50.length);
		expect([...facteurs].sort((x, y) => x - y)).toEqual(FACTEURS_MULTIPLES_50);
	});

	test('math-diviser-10-100 (k=17) : quotient ENTIER exact, jamais de reste/virgule', () => {
		const zerosDividendes = new Set<number>(); // nb de zéros finaux du dividende
		const diviseurs = new Set<number>();
		let vuQuotientRond = false; // ex. 4000÷100=40 (piège « j'enlève deux zéros »)
		let vuQuotientPlein = false; // ex. 4700÷100=47
		for (let i = 0; i < ECH; i++) {
			const it = bilanQ(17)!;
			const m = it.text.match(/^(\d+) ÷ (10|100) = @$/);
			expect(m).not.toBeNull();
			const dividende = Number(m![1]),
				diviseur = Number(m![2]);
			diviseurs.add(diviseur);
			// INVARIANT n°1 : division EXACTE → quotient entier, aucun reste.
			expect(dividende % diviseur).toBe(0);
			const q = dividende / diviseur;
			expect(Number.isInteger(q)).toBe(true);
			expect(Number(it.answer)).toBe(q); // réponse = quotient exact
			expect(String(it.answer)).not.toContain('.'); // jamais de décimal
			expect(String(it.answer)).not.toContain(','); // jamais de virgule
			expect(q).toBeGreaterThanOrEqual(2); // évite le trivial
			expect(q).toBeLessThanOrEqual(99); // quotient ≤ 2 chiffres
			// Nombre de zéros finaux du dividende (varié pour casser « j'enlève un zéro »).
			zerosDividendes.add(String(dividende).match(/0+$/)?.[0].length ?? 0);
			if (q % 10 === 0) vuQuotientRond = true;
			else vuQuotientPlein = true;
		}
		// Les deux sous-familles (÷10 et ÷100) apparaissent.
		expect(diviseurs.has(10)).toBe(true);
		expect(diviseurs.has(100)).toBe(true);
		// Variété du nombre de zéros FINAUX du dividende (1, 2 et 3 atteignables dans la
		// plage : ex. 20 → 1, 200 → 2, 9000 → 3). On casse ainsi le réflexe « je compte
		// les zéros » : un même nombre de zéros mène à des quotients différents selon le
		// diviseur (200÷10=20 vs 200÷100=2).
		expect(zerosDividendes.has(1)).toBe(true);
		expect(zerosDividendes.has(2)).toBe(true);
		expect(zerosDividendes.has(3)).toBe(true);
		// Quotients ronds (ex. 4000÷100=40, PAS 400) ET pleins (ex. 4700÷100=47)
		// co-existent : le piège « j'enlève les zéros » est réellement exercé.
		expect(vuQuotientRond).toBe(true);
		expect(vuQuotientPlein).toBe(true);
	});

	test('fiches imprimables CM1 se construisent et n’affichent ni reste ni virgule', () => {
		for (const id of ['math-multiples-50', 'math-diviser-10-100']) {
			expect(() => buildLessonFiche(id)).not.toThrow();
			const html = buildLessonFiche(id);
			expect(html.balisage).toContain('<input'); // au moins un champ de réponse
			expect(html.balisage).not.toContain('@'); // le `@` est remplacé par le champ
		}
		// La fiche ÷10/÷100, régénérée plusieurs fois, ne produit jamais une réponse
		// décimale (data-answer entier) — l'invariant « quotient entier » tient au rendu.
		for (let i = 0; i < 100; i++) {
			const html = buildLessonFiche('math-diviser-10-100');
			for (const m of html.balisage.matchAll(/data-answer="([^"]+)"/g)) {
				expect(m[1]).toMatch(/^\d+$/); // entier seul, ni « . » ni « , »
			}
		}
	});

	/* Garde-fou du `…find(…)!` de buildLessonFiche : brancher une leçon legacy oblige
	   à synchroniser TROIS tables à la main (MATH_LESSON_NUM ⇄ LESSONS_CALCUL_MENTAL ⇄
	   THEMES/bilanQ). Un id ajouté au catalogue sans sa fiche ferait planter le rendu au
	   runtime sans qu'aucun autre test ne le voie : on verrouille l'invariant ici. */
	test('cohérence MATH_LESSON_NUM ⇄ LESSONS_CALCUL_MENTAL ⇄ THEMES/bilanQ', () => {
		for (const [id, num] of Object.entries(MATH_LESSON_NUM)) {
			expect(
				LESSONS_CALCUL_MENTAL.find((l) => l.id === id),
				`fiche riche manquante pour ${id} (n°${num})`,
			).toBeDefined();
			expect(THEMES[num], `THEMES[${num}] manquant pour ${id}`).toBeDefined();
			expect(bilanQ(num), `bilanQ(${num}) ne génère rien pour ${id}`).toBeTruthy();
		}
	});
});

describe('Records & classement', () => {
	test('cmpRun : score puis temps', () => {
		const arr = [
			{ ok: 18, ms: 400 },
			{ ok: 18, ms: 300 },
			{ ok: 20, ms: 999 },
		].sort(api.cmpRun as any);
		expect(arr[0].ok).toBe(20);
		expect(arr[1].ms).toBe(300);
	});
	test('recordRun : rang, médaille et record', () => {
		api.recordRun('express', 40, 45, 500000);
		api.recordRun('express', 44, 45, 480000);
		const r = api.recordRun('express', 45, 45, 470000); // meilleur score → 1er
		expect(r.rank).toBe(1);
		expect(r.total).toBe(3);
		expect(r.medal).toBe(1);
		expect(r.isRecord).toBe(true);
		const r2 = api.recordRun('express', 10, 45, 300000); // mauvais score → pas de médaille
		expect(r2.medal).toBe(0);
		expect(r2.isRecord).toBe(false);
	});
});

describe('Série de jours', () => {
	test('getStreak par défaut', () => {
		expect(api.getStreak().days).toBe(0);
	});
	test('updateStreak : 1er jour, +1 le lendemain, reset si saut', () => {
		expect(api.updateStreak().days).toBe(1);
		const today = api.todayStr();
		api.lsSet(api.STREAK_KEY, { days: 3, last: shiftDay(api, today, -1), max: 3 });
		expect(api.updateStreak().days).toBe(4); // hier → +1
		api.lsSet(api.STREAK_KEY, { days: 4, last: shiftDay(api, today, -2), max: 4 });
		const s = api.updateStreak();
		expect(s.days).toBe(1);
		expect(s.max).toBe(4);
	}); // saut → reset, max conservé
	test('streakSuffix', () => {
		expect(api.streakSuffix(1)).toBe('');
		expect(api.streakSuffix(3).includes('3 jours')).toBe(true);
	});
});

describe('Étoiles & stats par leçon', () => {
	test('recordLessonResult : étoile au 1er sans-faute', () => {
		expect(api.recordLessonResult('math-doubles', true).newStar).toBe(true);
		expect(api.recordLessonResult('math-doubles', true).newStar).toBe(false);
		expect(api.recordLessonResult('math-ajouter-9-19-29', false).count).toBe(0);
		expect(api.starsEarned()).toBe(1);
	});
	test('recordLessonStats : agrégation + moyenne', () => {
		api.recordLessonStats({ 'math-tables-multiplication': { ok: 10, total: 12 } });
		api.recordLessonStats({ 'math-tables-multiplication': { ok: 12, total: 12 } });
		const e = api.loadLessonStats()['math-tables-multiplication'];
		expect(e.attempts).toBe(2);
		expect(e.correct).toBe(22);
		expect(e.questions).toBe(24);
		expect(e.bestPct).toBe(100);
		expect(api.lessonAvgPct(e)).toBe(92);
	});
	// Enregistrement commun à tous les modes de rendu (saisie / QCM) : parité (#69).
	test('recordLessonRun : leçon sans-faute → étoile + XP = bonnes réponses', () => {
		const xp0 = api.getXP();
		const out = recordLessonRun({
			mode: 'lecon',
			lessonId: 'math-doubles',
			ok: 8,
			questionCount: 8,
			ms: 1000,
			perLesson: { 'math-doubles': { ok: 8, total: 8 } },
		});
		expect(out.starInfo).toEqual({ perfect: true, newStar: true, count: 1 });
		expect(api.getXP()).toBe(xp0 + 8);
		expect(api.starsEarned()).toBe(1);
	});
	test('recordLessonRun : leçon avec une faute → pas d’étoile, XP = bonnes réponses', () => {
		const xp0 = api.getXP();
		const out = recordLessonRun({
			mode: 'lecon',
			lessonId: 'math-doubles',
			ok: 6,
			questionCount: 8,
			ms: 1000,
			perLesson: { 'math-doubles': { ok: 6, total: 8 } },
		});
		expect(out.starInfo?.perfect).toBe(false);
		expect(out.starInfo?.newStar).toBe(false);
		expect(api.getXP()).toBe(xp0 + 6);
	});
});

describe('Défi du jour (qualité)', () => {
	test('getGoal en crée un pour aujourd’hui', () => {
		const g = api.getGoal();
		expect(g.date).toBe(api.todayStr());
		expect(g.done).toBe(false);
	});
	test('remédiation proposée seulement s’il y a une leçon à revoir', () => {
		const avail = () =>
			api.CHALLENGES.filter((c) => c.avail(api.challengeContext())).map((c) => c.type);
		expect(avail().includes('remediation')).toBe(false);
		api.recordLessonStats({ 'math-soustraire-9-19-29': { ok: 2, total: 12 } }); // 17 % → leçon à revoir
		expect(api.weakLessons().includes('math-soustraire-9-19-29')).toBe(true);
		expect(avail().includes('remediation')).toBe(true);
	});
	test('défis « se dépasser » indisponibles sans record à battre', () => {
		const avail = () =>
			api.CHALLENGES.filter((c) => c.avail(api.challengeContext())).map((c) => c.type);
		expect(!avail().includes('beatSprint') && !avail().includes('beatExpress')).toBe(true);
		api.recordRun('sprint', 5, 8, 300000);
		expect(avail().includes('beatSprint')).toBe(true);
	});
	test('updateGoal : progression, justDone et compteur', () => {
		api.lsSet(api.GOAL_KEY, {
			date: api.todayStr(),
			type: 'record',
			target: 1,
			label: 'x',
			progress: 0,
			done: false,
		});
		expect(api.updateGoal({ mode: 'express' }).justDone).toBe(false); // pas de record → pas d'avancée
		const r = api.updateGoal({ isRecord: true });
		expect(r.justDone).toBe(true);
		expect(api.getGoalsDone()).toBe(1);
		expect(api.updateGoal({ isRecord: true }).justDone).toBe(false);
	}); // déjà fait
});

describe('Objectifs de régularité', () => {
	test('countSince compte les essais d’une période', () => {
		const now = Date.now();
		api.lsSet('ludaskia_runs_sprint@ce2', [
			{ ts: now, ok: 1, count: 1, ms: 1 },
			{ ts: now - 40 * 86400000, ok: 1, count: 1, ms: 1 },
		]);
		expect(api.countSince('sprint', now - 7 * 86400000)).toBe(1); // un seul dans les 7 derniers jours
		expect(api.startOfWeek() <= now && api.startOfMonth() <= now).toBe(true);
	});
	test('REGULARITY : 2 sprints, 3 révisions, 1 nouvelle leçon (tout hebdo, #178)', () => {
		const byMode = Object.fromEntries(api.REGULARITY.map((o) => [o.mode, o]));
		// Plus aucun objectif sur les bilans express/complet.
		expect(byMode.express).toBeUndefined();
		expect(byMode.complet).toBeUndefined();
		// Les trois objectifs sont hebdomadaires.
		expect(api.REGULARITY.every((o) => o.period === 'week')).toBe(true);
		expect(byMode.sprint.target).toBe(2);
		expect(byMode['revision-espacee'].target).toBe(3);
		expect(byMode.lecon.target).toBe(1);
		expect(byMode.lecon.metric).toBe('newLessons');
	});
});

describe('Objectif « nouvelle leçon » : premier passage par leçon (#178)', () => {
	test('countNewLessonsSince ne compte que les 1res rencontres dans la fenêtre', () => {
		const now = Date.now();
		const semaine = now - 3 * 86400000; // début de fenêtre : il y a 3 jours
		// Leçon découverte avant la fenêtre → ne compte pas.
		api.markLessonsFirstSeen(['math-doubles'], now - 10 * 86400000);
		// Leçon découverte dans la fenêtre → compte.
		api.markLessonsFirstSeen(['math-tables-multiplication'], now - 1 * 86400000);
		expect(api.countNewLessonsSince(semaine)).toBe(1);
		expect(api.countNewLessonsSince(now - 30 * 86400000)).toBe(2);
	});
	test('markLessonsFirstSeen ne réécrit jamais la 1re date', () => {
		// t1 ancré sur le début de semaine (pas « maintenant ») → toujours avant la
		// semaine courante, quel que soit le jour (sinon flaky le ven/sam/dim).
		const t1 = api.startOfWeek() - 5 * 86400000;
		api.markLessonsFirstSeen(['math-doubles'], t1);
		api.markLessonsFirstSeen(['math-doubles'], Date.now()); // 2e passage : ignoré
		expect(api.loadLessonFirstSeen()['math-doubles']).toBe(t1);
		// Donc ne compte pas comme « nouvelle » cette semaine.
		expect(api.countNewLessonsSince(api.startOfWeek())).toBe(0);
	});
	test('recordLessonStats date le 1er passage, pas les suivants', () => {
		const since = api.startOfWeek();
		api.recordLessonStats({ 'math-doubles': { ok: 5, total: 8 } }); // 1re fois cette semaine
		expect(api.countNewLessonsSince(since)).toBe(1);
		api.recordLessonStats({ 'math-doubles': { ok: 8, total: 8 } }); // 2e fois : pas une nouvelle leçon
		expect(api.countNewLessonsSince(since)).toBe(1);
	});
});

describe('Catalogue maths : 4 catégories du manuel (#92)', () => {
	test('les 4 catégories maths + le calcul mental coexistent', () => {
		const mathCats = CATEGORIES.filter((c) => c.subject === 'math').map((c) => c.id);
		for (const id of [
			'math-numeration',
			'math-calcul',
			'math-calcul-mental',
			'math-grandeurs-mesures',
			'math-geometrie',
		]) {
			expect(mathCats).toContain(id);
		}
	});
	test('« Calcul » (posé) ≠ « Calcul mental » : ids et libellés distincts', () => {
		const calcul = CATEGORIES.find((c) => c.id === 'math-calcul');
		const mental = CATEGORIES.find((c) => c.id === 'math-calcul-mental');
		expect(calcul?.label).toBe('Calcul');
		expect(mental?.label).toBe('Calcul mental');
		expect(calcul?.id).not.toBe(mental?.id);
	});
	test('les leçons de calcul mental sont rattachées à math-calcul-mental', () => {
		// 15 leçons CE2 « legacy » (bilanQ) + 2 division par le sens (#104) + reste (#95)
		// + 2 leçons CM1 (#241 : multiples de 50, ÷10/÷100) + 2 leçons CM1 (#250 :
		// divisibilité 2/5/10, ordre de grandeur d'un produit) + 1 leçon CM1 (#251 :
		// division euclidienne quotient + reste) + 1 leçon CM1 (#802 : multiples de 2, de 3
		// et de 5) + 1 leçon CM1 (#756 : × ÷ 10 100 avec des décimaux) + 1 leçon CM1 (#824 :
		// estimer une somme ou une différence) + 1 leçon CM1 (#825 : calculs avec des
		// parenthèses). Sans niveau = tout confondu.
		expect(getLessonsByCategory('math-calcul-mental').length).toBe(27);
		// En CE2, les leçons CM1 sont filtrées (18 leçons restantes).
		expect(getLessonsByCategory('math-calcul-mental', 'ce2').length).toBe(18);
		expect(getLessonsByCategory('math-calcul').length).toBeGreaterThan(0); // posé (#97)
	});
	test('toutes les catégories maths sont désormais peuplées ; helper robuste sur un id inconnu', () => {
		// Numération (#98/#94), Calcul posé (#97), Grandeurs et mesures (#89/#96/#88/#99)
		// et Géométrie (#100) sont peuplées.
		expect(getLessonsByCategory('math-geometrie').length).toBeGreaterThan(0);
		// Le helper ne casse pas sur une catégorie inconnue (pas de leçon).
		expect(getLessonsByCategory('math-inexistant')).toEqual([]);
	});
	test('les trophées de catégorie suivent les catégories peuplées', () => {
		const ids = api.TROPHIES.map((t) => t.id);
		// Catégories peuplées → leurs trophées existent (calcul mental, et Géométrie #100)…
		expect(ids).toContain('cat-math-calcul-mental-3');
		expect(ids).toContain('cat-math-geometrie-3');
		// …une catégorie inexistante n’en génère pas (pas de trophée impossible).
		expect(ids).not.toContain('cat-math-inexistant-3');
	});
});

describe('Grandeurs et mesures : conversions (#89)', () => {
	const ids = ['mes-longueurs', 'mes-masses', 'mes-contenances', 'mes-durees'];
	test('les 4 leçons de conversion peuplent « Grandeurs et mesures »', () => {
		const cat = getLessonsByCategory('math-grandeurs-mesures').map((l) => l.id);
		for (const id of ids) expect(cat).toContain(id);
		// La catégorie accueille aussi d'autres leçons (monnaie #96…) : on vérifie
		// la présence des conversions, pas un total figé.
		expect(cat.length).toBeGreaterThanOrEqual(4);
	});
	test('items numériques, réponses entières positives, corrigés numériquement', () => {
		for (const id of ids) {
			const lesson = getLessonById(id)!;
			for (let i = 0; i < 200; i++) {
				const it = genLessonItem(lesson);
				expect(it.kind).toBe('num'); // pas une saisie texte
				expect(it.text).toContain('@'); // le champ a sa place
				expect(it._lesson).toBe(id);
				const ans = Number(it.answer);
				expect(Number.isInteger(ans)).toBe(true); // jamais de réponse décimale
				expect(ans).toBeGreaterThan(0);
				expect(checkItemAnswer(it, String(ans))).toBe(true);
				expect(checkItemAnswer(it, String(ans + 1))).toBe(false);
			}
		}
	});
	test('durées : pas de conversion min↔s libre (base 60 écartée du cœur CE2)', () => {
		const lesson = getLessonById('mes-durees')!;
		for (let i = 0; i < 300; i++) {
			// L'unité « s » (secondes) ne doit jamais apparaître comme unité de calcul.
			expect(genLessonItem(lesson).text).not.toMatch(/\bs\b/);
		}
	});
	test('contenances : pas de mL (réservé au CM1)', () => {
		const lesson = getLessonById('mes-contenances')!;
		for (let i = 0; i < 200; i++) {
			expect(genLessonItem(lesson).text).not.toContain('mL');
		}
	});
	test('buildLessonFiche : rendu fiche/écran avec champs de saisie (chemin math moderne)', () => {
		const html = buildLessonFiche('mes-longueurs');
		expect(html.balisage).toContain('Je convertis les longueurs'); // titre
		expect(html.balisage).toContain('Complète : écris le bon nombre.'); // consigne d'action (#265)
		expect(html.balisage).toContain('<input'); // au moins un champ de réponse
		expect(html.balisage).not.toContain('@'); // le `@` a bien été remplacé par le champ
	});
});

describe('Grandeurs et mesures : la monnaie (#96)', () => {
	const ids = ['mes-monnaie-calcul', 'mes-monnaie-rendu'];
	test('les 2 leçons de monnaie rejoignent « Grandeurs et mesures »', () => {
		const cat = getLessonsByCategory('math-grandeurs-mesures').map((l) => l.id);
		for (const id of ids) expect(cat).toContain(id);
	});
	test('réponses entières positives, unité € ou c collée au champ, corrigées', () => {
		for (const id of ids) {
			const lesson = getLessonById(id)!;
			for (let i = 0; i < 300; i++) {
				const it = genLessonItem(lesson);
				expect(it.kind).toBe('num');
				expect(it.text).toContain('@');
				const ans = Number(it.answer);
				expect(Number.isInteger(ans)).toBe(true); // jamais de décimal (« 1,60 » banni)
				expect(ans).toBeGreaterThan(0);
				expect(checkItemAnswer(it, String(ans))).toBe(true);
				expect(checkItemAnswer(it, String(ans + 1))).toBe(false);
				// L'unité du champ encadre les bornes CE2 : centimes pas de 10 < 1 € ;
				// côté euros, « Je calcule » reste ≤ 20 € mais « Je rends » accepte le
				// billet de 50 € (#287) → rendu jusqu'à 49 €.
				if (it.text.includes('@ c')) {
					expect(ans % 10).toBe(0);
					expect(ans).toBeLessThan(100);
				} else {
					expect(it.text).toContain('@ €');
					expect(ans).toBeLessThanOrEqual(id === 'mes-monnaie-rendu' ? 49 : 20);
				}
			}
		}
	});
	test('« Je rends la monnaie » : rendu = billet − prix, en euros, jamais en centimes', () => {
		const lesson = getLessonById('mes-monnaie-rendu')!;
		for (let i = 0; i < 300; i++) {
			const it = genLessonItem(lesson);
			expect(it.text).toContain('@ €'); // toujours en euros
			expect(it.text).not.toContain('@ c');
			// CE2 : prix entier < billet, billet max 50 € (#287) → rendu ≤ 49.
			expect(Number(it.answer)).toBeLessThanOrEqual(49);
		}
	});
});

describe('Moteur de figures SVG (#88)', () => {
	test('renderHorloge : SVG accessible (role img, titre, description) + légende', () => {
		const html = renderHorloge(10, 15);
		expect(html).toContain('<svg');
		expect(html).toContain('role="img"');
		expect(html).toContain('<title>'); // accessibilité
		expect(html).toContain('<desc>');
		expect(html).toContain('viewBox="0 0 200 200"');
		expect(html).toContain('class="clock-legend"'); // rôle des aiguilles rappelé
		// La description NE souffle PAS la réponse (pas de « 10 h 15 » dans le desc/title).
		const head = html.slice(0, html.indexOf('</desc>'));
		expect(head).not.toContain('10 h 15');
	});
	test('renderHorloge : 12 chiffres, 60 graduations, 2 aiguilles + moyeu', () => {
		const html = renderHorloge(3, 0);
		expect((html.match(/<text/g) ?? []).length).toBe(12); // chiffres 1–12
		expect((html.match(/<line/g) ?? []).length).toBe(62); // 60 graduations + 2 aiguilles
		expect((html.match(/<circle/g) ?? []).length).toBe(2); // cadran + moyeu
	});
	test('aiguille des heures proportionnelle aux minutes (pas pile sur le chiffre à la demie)', () => {
		// À 3 h 30, la petite aiguille est À MI-CHEMIN entre 3 et 4 (105°), pas sur 3 (90°).
		const [x3h, y3h] = pointOnCircle(100, 100, 52, 3 * 30 + 30 * 0.5);
		const [x3, y3] = pointOnCircle(100, 100, 52, 90);
		expect(Math.hypot(x3h - x3, y3h - y3)).toBeGreaterThan(5); // positions distinctes
		expect(renderHorloge(3, 30)).toContain(`x2="${x3h}"`);
	});
	test('renderFigure dispatch : horloge', () => {
		expect(renderFigure({ kind: 'horloge', heures: 6, minutes: 45 }).balisage).toContain('<svg');
	});
	test('figureBlock : enveloppe seulement si figure présente (SVG non échappé)', () => {
		expect(figureBlock(undefined).balisage).toBe('');
		const b = figureBlock(brut('<svg id="x"></svg>'));
		expect(b.balisage).toContain('class="figure"');
		expect(b.balisage).toContain('<svg id="x">'); // pas d'échappement du balisage
	});
});

describe("Grandeurs et mesures : lire l'heure (#88)", () => {
	const lesson = () => getLessonById('mes-lecture-heure')!;
	test("la leçon « Je lis l'heure » peuple « Grandeurs et mesures » avec 2 modes", () => {
		const cat = getLessonsByCategory('math-grandeurs-mesures').map((l) => l.id);
		expect(cat).toContain('mes-lecture-heure');
		const modes = (lesson().exerciseType.modes ?? []).map((m) => m.id);
		expect(modes).toEqual(['saisie', 'qcm']);
	});
	test('saisie : item « heure » (2 champs) avec figure horloge, corrigé sur formes équivalentes', () => {
		const l = lesson();
		for (let i = 0; i < 300; i++) {
			const it = genLessonItem(l);
			expect(it.kind).toBe('heure'); // saisie en 2 champs [heures] h [minutes]
			expect(it.text).toContain('@');
			expect(it.figure?.balisage).toContain('<svg'); // l'horloge accompagne la question
			expect(it._lesson).toBe('mes-lecture-heure');
			expect(checkItemAnswer(it, String(it.answer))).toBe(true); // forme canonique
			for (const v of it.answers ?? []) expect(checkItemAnswer(it, v)).toBe(true); // variantes
			expect(checkItemAnswer(it, 'pas une heure')).toBe(false);
		}
	});
	test('renderItem : un item « heure » produit 2 champs et un « h » en dur', () => {
		const it = genLessonItem(lesson());
		const html = renderItem(it, createRenderContext());
		expect(html.balisage).toContain('class="ans heure-h '); // champ des heures (noté)
		expect(html.balisage).toContain('heure-min'); // champ des minutes
		expect(html.balisage).toContain('data-min-field='); // lien heures → minutes (fusion à la correction)
		expect(html.balisage).toContain('>h<'); // séparateur « h » affiché en dur
		expect((html.balisage.match(/<input/g) ?? []).length).toBe(2); // exactement 2 champs
	});
	test('format canonique « H h MM » : heures 1–12, minutes multiples de 5, jamais 12 h 00', () => {
		const type = lesson().exerciseType;
		for (let i = 0; i < 500; i++) {
			const ex = type.generate({ mode: 'saisie' });
			if (ex.type !== 'text') throw new Error('saisie doit produire un texte');
			const m = ex.answer.match(/^(\d{1,2}) h (\d{2})$/);
			expect(m).not.toBeNull();
			const h = Number(m![1]),
				min = Number(m![2]);
			expect(h).toBeGreaterThanOrEqual(1);
			expect(h).toBeLessThanOrEqual(12);
			expect(min % 5).toBe(0);
			expect(ex.answer).not.toBe('12 h 00'); // aiguilles superposées : écarté
		}
	});
	test('QCM : 4 propositions distinctes, la bonne en fait partie, figure présente', () => {
		const type = lesson().exerciseType;
		for (let i = 0; i < 300; i++) {
			const ex = type.generate({ mode: 'qcm' });
			if (ex.type !== 'qcm') throw new Error('qcm doit produire un qcm');
			expect(ex.choices.length).toBe(4);
			expect(new Set(ex.choices).size).toBe(4); // toutes distinctes
			expect(ex.choices).toContain(ex.answer);
			expect(ex.figure?.balisage).toContain('<svg');
			for (const c of ex.choices) expect(c).toMatch(/^\d{1,2} h \d{2}$/); // même format
		}
	});
	test('saisie tolérante : 8 h 05 accepte « 8h5 » / « 8:05 » ; heures pile « 9 » / « 9h »', () => {
		const type = lesson().exerciseType;
		// Exercices construits (déterministe) : on teste le parsing tolérant via les
		// variantes acceptées, sans dépendre d'un tirage aléatoire qui tombe sur 8 h 05.
		const mkSaisie = (h: number, m: number): Exercise => ({
			type: 'text',
			question: 'Quelle heure est-il ? @',
			answer: `${h} h ${String(m).padStart(2, '0')}`,
			answers: heureVariantes(h, m),
			champHeure: true,
		});
		// Cas « minutes » (8 h 05).
		const exMin = mkSaisie(8, 5);
		expect(type.check(exMin, '8h5')).toBe(true);
		expect(type.check(exMin, '8:05')).toBe(true);
		expect(type.check(exMin, '8 h 05')).toBe(true);
		expect(type.check(exMin, '9 h 05')).toBe(false); // mauvaise heure
		// Cas « heure pile » (9 h 00) : tolère « 9 » et « 9h ».
		const exRound = mkSaisie(9, 0);
		expect(type.check(exRound, '9')).toBe(true);
		expect(type.check(exRound, '9h')).toBe(true);
		expect(type.check(exRound, '9 h 00')).toBe(true);
	});
	test('cadran ambigu : la lecture 24 h équivalente est acceptée pour chaque heure (#152)', () => {
		const type = lesson().exerciseType;
		const mk = (h: number, m: number): Exercise => ({
			type: 'text',
			question: 'Quelle heure est-il ? @',
			answer: `${h} h ${String(m).padStart(2, '0')}`,
			answers: heureVariantes(h, m),
			champHeure: true,
		});
		// 12 ↔ 0 (midi / minuit).
		const ex12 = mk(12, 35);
		expect(type.check(ex12, '12 h 35')).toBe(true); // forme canonique
		expect(type.check(ex12, '0 h 35')).toBe(true);
		expect(type.check(ex12, '0h35')).toBe(true);
		// 8 ↔ 20 (matin / soir) : les deux lectures du cadran sont justes.
		const ex8 = mk(8, 35);
		expect(type.check(ex8, '8 h 35')).toBe(true);
		expect(type.check(ex8, '20 h 35')).toBe(true);
		// 1 ↔ 13, y compris en heure pile (« 13 h », « 13 heures »).
		const ex1 = mk(1, 0);
		expect(type.check(ex1, '1 h 00')).toBe(true);
		expect(type.check(ex1, '13 h 00')).toBe(true);
		expect(type.check(ex1, '13 heures')).toBe(true);
		// On valide L'ÉQUIVALENT (h+12), pas n'importe quelle autre heure 24 h.
		expect(type.check(ex8, '0 h 35')).toBe(false); // 8 ↔ 20, jamais 0
		expect(type.check(ex8, '21 h 35')).toBe(false);
	});
	test('buildLessonFiche : fiche imprimable avec horloge SVG et champ de saisie', () => {
		const html = buildLessonFiche('mes-lecture-heure');
		// Le titre est désormais échappé dans le balisage (`l&#39;heure`, #614) : on lit
		// donc le TEXTE RENDU, qui est ce que l'enfant voit — et qui, lui, n'a pas bougé.
		const hote = document.createElement('div');
		hote.innerHTML = html.balisage;
		expect(hote.querySelector('.fiche-title')!.textContent).toContain("Je lis l'heure");
		expect(html.balisage).toContain('<svg'); // l'horloge s'affiche sur la fiche
		expect(html.balisage).toContain('<input'); // champ de réponse
		expect(html.balisage).not.toContain('@'); // le `@` est remplacé par le champ
	});
});

describe('Moteur de figures : polygone coté & quadrillage (#99)', () => {
	test('renderPolygoneCote : SVG accessible, polygone, une cote par côté non vide', () => {
		const html = renderPolygoneCote(
			[
				[0, 0],
				[5, 0],
				[5, 3],
				[0, 3],
			],
			['5', '3', '5', '3'],
		);
		expect(html).toContain('<svg');
		expect(html).toContain('role="img"');
		expect(html).toContain('<polygon');
		expect((html.match(/<text/g) ?? []).length).toBe(4); // 4 côtés cotés
	});
	test('renderPolygoneCote : un label vide ne dessine pas de cote (dimensions déduites)', () => {
		const html = renderPolygoneCote(
			[
				[0, 0],
				[6, 0],
				[6, 4],
				[0, 4],
			],
			['6', '4', '', ''],
		);
		expect((html.match(/<text/g) ?? []).length).toBe(2); // seules 2 dimensions cotées
	});
	test('boundaryEdges : périmètre rectiligne = nombre de côtés unitaires du contour', () => {
		// Rectangle 3×2 cases → périmètre 2*(3+2) = 10 côtés.
		const rect: Array<[number, number]> = [];
		for (let y = 0; y < 2; y++) for (let x = 0; x < 3; x++) rect.push([x, y]);
		expect(boundaryEdges(rect).length).toBe(10);
		// Une seule case → 4 côtés.
		expect(boundaryEdges([[0, 0]]).length).toBe(4);
		// Figure en L (rectangle 3×2 moins le coin haut-droite) garde le périmètre 10.
		const ell = rect.filter(([x, y]) => !(x === 2 && y === 0));
		expect(boundaryEdges(ell).length).toBe(10);
	});
	test('renderQuadrillage : trame + cases + contour surligné', () => {
		const html = renderQuadrillage(4, 4, [
			[1, 1],
			[2, 1],
			[1, 2],
			[2, 2],
		]);
		expect(html).toContain('<svg');
		expect(html).toContain('<rect'); // cases pleines
		expect(html).toContain('<line'); // trame + contour
	});
	test('renderFigure : dispatch polygoneCote et quadrillage', () => {
		expect(
			renderFigure({
				kind: 'polygoneCote',
				points: [
					[0, 0],
					[4, 0],
					[4, 4],
					[0, 4],
				],
				labels: ['4', '4', '4', '4'],
			}).balisage,
		).toContain('<polygon');
		expect(
			renderFigure({ kind: 'quadrillage', cols: 3, rows: 3, cells: [[1, 1]] }).balisage,
		).toContain('<svg');
	});
});

describe('Grandeurs et mesures : le périmètre (#99)', () => {
	const ids = ['mes-perimetre-cotes', 'mes-perimetre-quadrillage', 'mes-perimetre-formule'];
	test('les 3 leçons de périmètre peuplent « Grandeurs et mesures »', () => {
		const cat = getLessonsByCategory('math-grandeurs-mesures').map((l) => l.id);
		for (const id of ids) expect(cat).toContain(id);
	});
	test('items numériques avec figure, réponse entière positive, corrigés numériquement', () => {
		for (const id of ids) {
			const lesson = getLessonById(id)!;
			for (let i = 0; i < 200; i++) {
				const it = genLessonItem(lesson);
				expect(it.kind).toBe('num'); // réponse numérique
				expect(it.text).toContain('@');
				expect(it.text).toContain('tour'); // la définition est rappelée
				expect(it.figure?.balisage).toContain('<svg'); // figure affichée
				expect(it._lesson).toBe(id);
				const ans = Number(it.answer);
				expect(Number.isInteger(ans)).toBe(true);
				expect(ans).toBeGreaterThan(0);
				expect(checkItemAnswer(it, String(ans))).toBe(true);
				expect(checkItemAnswer(it, String(ans + 1))).toBe(false);
			}
		}
	});
	test('additionner les côtés : périmètre raisonnable au calcul mental CE2 (≤ 60 cm)', () => {
		const lesson = getLessonById('mes-perimetre-cotes')!;
		for (let i = 0; i < 300; i++) {
			const it = genLessonItem(lesson);
			expect(it.text).toContain('@ cm'); // unité cm affichée par l'app
			expect(Number(it.answer)).toBeLessThanOrEqual(60);
		}
	});
	test('quadrillage : périmètre pair (figure rectiligne), entre 8 et 24 côtés, sans unité cm', () => {
		const lesson = getLessonById('mes-perimetre-quadrillage')!;
		for (let i = 0; i < 300; i++) {
			const it = genLessonItem(lesson);
			expect(it.text).not.toContain('cm'); // on compte des côtés de carreaux, pas des cm
			const p = Number(it.answer);
			expect(p % 2).toBe(0); // tout polygone rectiligne a un périmètre pair
			expect(p).toBeGreaterThanOrEqual(8);
			expect(p).toBeLessThanOrEqual(24);
		}
	});
	test('formule : carré (4×côté) ou rectangle (2×(L+l)), figure cotée partiellement', () => {
		const lesson = getLessonById('mes-perimetre-formule')!;
		for (let i = 0; i < 300; i++) {
			const it = genLessonItem(lesson);
			expect(it.text).toMatch(/carré|rectangle/);
			expect(it.text).toContain('@ cm');
			expect(Number(it.answer) % 2).toBe(0); // 4c et 2(L+l) sont pairs
		}
	});
	test('buildLessonFiche : fiche imprimable avec figure SVG et champ de saisie', () => {
		const html = buildLessonFiche('mes-perimetre-cotes');
		expect(html.balisage).toContain('Je calcule le périmètre'); // titre
		expect(html.balisage).toContain('<svg');
		expect(html.balisage).toContain('<input');
		expect(html.balisage).not.toContain('@');
	});
});

describe('Moteur de figures : figures planes & scène (#100)', () => {
	test('renderFigurePlane : SVG accessible (desc neutre), polygone rempli', () => {
		const html = renderFigurePlane('carre', 30);
		expect(html).toContain('<svg');
		expect(html).toContain('role="img"');
		expect(html).toContain('<polygon');
		expect(html).toContain('var(--accent-soft)'); // forme pleine
		// La description ne nomme pas la figure (sinon réponse soufflée).
		const head = html.slice(0, html.indexOf('</desc>'));
		expect(head).not.toContain('carré');
	});
	test('renderFigurePlane : le cercle est un <circle>, pas un polygone', () => {
		const html = renderFigurePlane('cercle');
		expect(html).toContain('<circle');
		expect(html).not.toContain('<polygon');
	});
	test('renderSceneFigures : autant de formes que de cases', () => {
		const html = renderSceneFigures([
			{ shape: 'carre' },
			{ shape: 'triangle', rotation: 180 },
			{ shape: 'cercle' },
		]);
		expect(html).toContain('<svg');
		expect((html.match(/<polygon/g) ?? []).length).toBe(2); // carré + triangle
		expect((html.match(/<circle/g) ?? []).length).toBe(1); // cercle
	});
	test('renderFigure : dispatch figurePlane et sceneFigures', () => {
		expect(renderFigure({ kind: 'figurePlane', shape: 'losange' }).balisage).toContain('<polygon');
		expect(
			renderFigure({ kind: 'sceneFigures', cells: [{ shape: 'rectangle' }] }).balisage,
		).toContain('<svg');
	});
});

describe('Géométrie : je reconnais les figures planes (#100)', () => {
	const NOMS = ['carré', 'rectangle', 'triangle', 'losange', 'cercle'];
	test('les 2 leçons peuplent « Géométrie »', () => {
		const cat = getLessonsByCategory('math-geometrie').map((l) => l.id);
		expect(cat).toContain('geo-figures-reconnaitre');
		expect(cat).toContain('geo-figures-proprietes');
	});
	test('reconnaître — QCM : figure + 4 propositions distinctes dont la bonne', () => {
		const type = getLessonById('geo-figures-reconnaitre')!.exerciseType;
		for (let i = 0; i < 400; i++) {
			const ex = type.generate({ mode: 'qcm' });
			if (ex.type !== 'qcm') throw new Error('mode qcm');
			expect(ex.figure?.balisage).toContain('<svg');
			expect(ex.choices.length).toBeGreaterThanOrEqual(3);
			expect(new Set(ex.choices).size).toBe(ex.choices.length); // distinctes
			expect(ex.choices).toContain(ex.answer);
			// Nommage → un nom connu ; comptage → un nombre 1..4.
			if (/^\d+$/.test(ex.answer)) {
				const n = Number(ex.answer);
				expect(n).toBeGreaterThanOrEqual(1);
				expect(n).toBeLessThanOrEqual(4);
			} else {
				expect(NOMS).toContain(ex.answer);
			}
		}
	});
	test('reconnaître — saisie : item avec figure, champ, réponse vérifiable', () => {
		const lesson = getLessonById('geo-figures-reconnaitre')!;
		for (let i = 0; i < 200; i++) {
			const it = genLessonItem(lesson);
			expect(it.text).toContain('@');
			expect(it.figure?.balisage).toContain('<svg');
			expect(['num', 'text']).toContain(it.kind); // comptage (num) ou nommage (text)
			expect(checkItemAnswer(it, String(it.answer))).toBe(true);
		}
	});
	test('propriétés — QCM textuel sans figure, réponse parmi les choix', () => {
		const type = getLessonById('geo-figures-proprietes')!.exerciseType;
		for (let i = 0; i < 200; i++) {
			const ex = type.generate({ mode: 'qcm' });
			if (ex.type !== 'qcm') throw new Error('mode qcm');
			expect(ex.figure?.balisage).toBeUndefined(); // pas de figure (vocabulaire/propriétés)
			expect(ex.choices.length).toBe(4);
			expect(ex.choices).toContain(ex.answer);
		}
	});
	test('propriétés : jamais de question d’inclusion « carré = rectangle » (piège CE2)', () => {
		const type = getLessonById('geo-figures-proprietes')!.exerciseType;
		for (let i = 0; i < 200; i++) {
			const ex = type.generate({ mode: 'qcm' });
			if (ex.type !== 'qcm') continue;
			expect(ex.question.toLowerCase()).not.toMatch(/est-il un|est un rectangle/);
		}
	});
});

describe('Géométrie : le cercle (#102)', () => {
	test('renderCercle : SVG accessible ; segment mis en évidence si demandé', () => {
		const sans = renderCercle();
		expect(sans).toContain('<svg');
		expect(sans).toContain('<circle');
		const avec = renderCercle('diametre', '10 cm');
		expect(avec).toContain('var(--clock-min)'); // segment surligné
		expect(avec).toContain('10 cm'); // cote affichée
		// La description ne nomme pas « rayon »/« diamètre » (sinon réponse soufflée au vocabulaire).
		const head = renderCercle('rayon', '?').slice(0, renderCercle('rayon', '?').indexOf('</desc>'));
		expect(head).not.toContain('rayon');
	});
	test('renderFigure : dispatch cercle', () => {
		expect(renderFigure({ kind: 'cercle', segment: 'rayon', label: '5 cm' }).balisage).toContain(
			'<svg',
		);
	});
	test('la leçon « Le cercle » peuple « Géométrie » avec 2 modes', () => {
		const cat = getLessonsByCategory('math-geometrie').map((l) => l.id);
		expect(cat).toContain('geom-cercle');
		const modes = (getLessonById('geom-cercle')!.exerciseType.modes ?? []).map((m) => m.id);
		expect(modes).toEqual(['qcm', 'saisie']);
	});
	test('QCM : figure + 4 propositions distinctes dont la bonne ; d = 2r et r = d/2 corrects', () => {
		const type = getLessonById('geom-cercle')!.exerciseType;
		for (let i = 0; i < 500; i++) {
			const ex = type.generate({ mode: 'qcm' });
			if (ex.type !== 'qcm') throw new Error('mode qcm');
			expect(ex.figure?.balisage).toContain('<svg');
			expect(ex.choices.length).toBe(4);
			expect(new Set(ex.choices).size).toBe(4);
			expect(ex.choices).toContain(ex.answer);
			// Cohérence du calcul : « rayon … diamètre ? » → réponse = 2× ; « diamètre … rayon ? » → /2.
			const mr = ex.question.match(/rayon mesure (\d+) cm\. Quel est le diamètre/);
			if (mr) expect(Number(ex.answer)).toBe(2 * Number(mr[1]));
			const md = ex.question.match(/diamètre mesure (\d+) cm\. Quel est le rayon/);
			if (md) expect(Number(ex.answer)).toBe(Number(md[1]) / 2);
			// Vocabulaire : réponse parmi les termes attendus.
			if (!mr && !md) expect(['rayon', 'diamètre', 'centre']).toContain(ex.answer);
		}
	});
	test('saisie : item avec figure et champ, réponse vérifiable', () => {
		const lesson = getLessonById('geom-cercle')!;
		for (let i = 0; i < 200; i++) {
			const it = genLessonItem(lesson);
			expect(it.text).toContain('@');
			expect(it.figure?.balisage).toContain('<svg');
			expect(checkItemAnswer(it, String(it.answer))).toBe(true);
		}
	});
});

describe('Géométrie : je reconnais les solides (#103)', () => {
	const SOLIDS = ['cube', 'pave', 'cylindre', 'cone', 'pyramide', 'boule'] as const;
	const NOMS = ['cube', 'pavé droit', 'cylindre', 'cône', 'pyramide', 'boule'];
	test('renderSolide : SVG accessible (desc neutre) pour les 6 solides', () => {
		for (const s of SOLIDS) {
			const html = renderSolide(s);
			expect(html).toContain('<svg');
			expect(html).toContain('role="img"');
			// La description ne nomme aucun solide (sinon réponse soufflée).
			const head = html.slice(0, html.indexOf('</desc>'));
			for (const n of NOMS) expect(head).not.toContain(n);
		}
	});
	test('renderFigure : dispatch solide', () => {
		expect(renderFigure({ kind: 'solide', solid: 'cylindre' }).balisage).toContain('<svg');
	});
	test('renderSolide — orientation (#286) : miroir par transform, angle/profondeur variables', () => {
		// Miroir horizontal = transform centré (coordonnées internes inchangées).
		expect(renderSolide('cube', { mirror: true })).toContain('scale(-1 1)');
		expect(renderSolide('cube', { mirror: false })).not.toContain('scale(-1 1)');
		// `lean` change la géométrie de fuite des boîtes.
		expect(renderSolide('cube', { lean: 0 })).not.toBe(renderSolide('cube', { lean: 2 }));
		// La description reste neutre quelle que soit l'orientation (réponse jamais soufflée).
		for (const o of [{ mirror: true }, { lean: 2, mirror: true }] as const) {
			const head = renderSolide('cube', o).split('</desc>')[0];
			for (const n of NOMS) expect(head).not.toContain(n);
		}
	});
	test('reconnaître — un polyèdre varie d’orientation, un solide rond reste identique', () => {
		const type = getLessonById('geo-solides-reconnaitre')!.exerciseType;
		const figuresDe = (nom: string): Set<string> => {
			const set = new Set<string>();
			for (let i = 0; i < 1200; i++) {
				const ex = type.generate({ mode: 'qcm' });
				if (ex.type === 'qcm' && ex.answer === nom && ex.figure) set.add(ex.figure?.balisage);
			}
			return set;
		};
		expect(figuresDe('cube').size).toBeGreaterThanOrEqual(2); // orientation variée (#286)
		expect(figuresDe('boule').size).toBe(1); // une seule vue lisible
	});
	test('les 2 leçons de solides peuplent « Géométrie »', () => {
		const cat = getLessonsByCategory('math-geometrie').map((l) => l.id);
		expect(cat).toContain('geo-solides-reconnaitre');
		expect(cat).toContain('geo-solides-proprietes');
	});
	test('une série propose PLUSIEURS questions (dédup par réponse+figure, pas par énoncé constant)', () => {
		// Régression : l'énoncé « Quel est ce solide ? » est constant ; dédupe par texte
		// seul ne laissait qu'UNE question. On doit obtenir plusieurs solides distincts.
		const lesson = getLessonById('geo-solides-reconnaitre')!;
		expect(genItems(lesson, 8).length).toBeGreaterThanOrEqual(5);
	});
	test('reconnaître — QCM : schéma + 4 noms distincts dont le bon', () => {
		const type = getLessonById('geo-solides-reconnaitre')!.exerciseType;
		for (let i = 0; i < 300; i++) {
			const ex = type.generate({ mode: 'qcm' });
			if (ex.type !== 'qcm') throw new Error('mode qcm');
			expect(ex.figure?.balisage).toContain('<svg');
			expect(ex.choices.length).toBe(4);
			expect(new Set(ex.choices).size).toBe(4);
			expect(ex.choices).toContain(ex.answer);
			expect(NOMS).toContain(ex.answer);
		}
	});
	test('reconnaître — saisie : « pavé » accepté pour « pavé droit »', () => {
		const type = getLessonById('geo-solides-reconnaitre')!.exerciseType;
		let testePave = false;
		for (let i = 0; i < 600 && !testePave; i++) {
			const ex = type.generate({ mode: 'saisie' });
			if (ex.type === 'text' && ex.answer === 'pavé droit') {
				expect(type.check(ex, 'pavé')).toBe(true);
				expect(type.check(ex, 'pavé droit')).toBe(true);
				testePave = true;
			}
		}
		expect(testePave).toBe(true);
	});
	test('propriétés — QCM textuel sans figure ; comptage seulement sur les polyèdres', () => {
		const type = getLessonById('geo-solides-proprietes')!.exerciseType;
		for (let i = 0; i < 400; i++) {
			const ex = type.generate({ mode: 'qcm' });
			if (ex.type !== 'qcm') throw new Error('mode qcm');
			expect(ex.figure?.balisage).toBeUndefined();
			expect(ex.choices).toContain(ex.answer);
			// On ne demande JAMAIS le nombre de faces/arêtes d'un solide à face courbe.
			expect(ex.question.toLowerCase()).not.toMatch(
				/(faces|arêtes).*(cylindre|cône|boule)|(cylindre|cône|boule).*(faces|arêtes)/,
			);
		}
	});
});

describe('Numération : comparer / encadrer / intercaler (#98)', () => {
	const ids = ['num-comparer', 'num-encadrer-intercaler', 'num-situer-10000'];
	test('les 3 leçons « situer un nombre » peuplent « Numération »', () => {
		const cat = getLessonsByCategory('math-numeration').map((l) => l.id);
		for (const id of ids) expect(cat).toContain(id);
		// La catégorie accueille aussi la valeur de position (#94) : pas de total figé.
		expect(cat.length).toBeGreaterThanOrEqual(3);
	});
	test('chaque leçon expose les deux modes saisie + tuiles', () => {
		for (const id of ids) {
			const modes = (getLessonById(id)!.exerciseType.modes ?? []).map((m) => m.id);
			expect(modes).toContain('saisie');
			expect(modes).toContain('tuiles');
		}
	});
	test('mode tuiles : type tuilesNombre, tuiles distinctes incluant la réponse', () => {
		for (const id of ids) {
			const type = getLessonById(id)!.exerciseType;
			for (let i = 0; i < 300; i++) {
				const ex = type.generate({ mode: 'tuiles' });
				expect(ex.type).toBe('tuilesNombre');
				if (ex.type !== 'tuilesNombre') continue; // narrowing
				expect(ex.question).toContain('@');
				expect(ex.tuiles).toContain(ex.answer); // la bonne tuile est présente
				expect(new Set(ex.tuiles).size).toBe(ex.tuiles.length); // toutes distinctes
				expect(ex.tuiles.length).toBeGreaterThanOrEqual(2);
				expect(ex.tuiles.length).toBeLessThanOrEqual(4); // mémoire de travail CE2
				expect(type.check(ex, ex.answer)).toBe(true); // la réponse se valide
			}
		}
	});
	test('comparer : item texte (signe), le signe est mathématiquement correct', () => {
		const lesson = getLessonById('num-comparer')!;
		for (let i = 0; i < 400; i++) {
			const it = genLessonItem(lesson);
			expect(it.kind).toBe('text'); // un signe, pas un nombre
			// Les grands nombres sont groupés (#240, séparateur U+202F dès 10 000) : on
			// déspatialise avant d'extraire les opérandes.
			const m = nettoyerSaisieNombre(it.text).match(/^Compare:(\d+)@(\d+)$/);
			expect(m).not.toBeNull();
			const a = Number(m![1]),
				b = Number(m![2]);
			const attendu = a < b ? '<' : a > b ? '>' : '=';
			expect(it.answer).toBe(attendu);
			expect(['<', '=', '>']).toContain(String(it.answer));
		}
	});
	test('encadrer/intercaler : réponses numériques entières positives, corrigées', () => {
		const lesson = getLessonById('num-encadrer-intercaler')!;
		for (let i = 0; i < 400; i++) {
			const it = genLessonItem(lesson);
			expect(it.kind).toBe('num');
			const ans = Number(it.answer);
			expect(Number.isInteger(ans)).toBe(true);
			expect(ans).toBeGreaterThan(0);
			expect(checkItemAnswer(it, String(ans))).toBe(true);
			// Encadrer = réponse UNIQUE (le voisin est faux) ; intercaler (#446) = intervalle
			// OUVERT (le voisin de l'exemple peut être aussi valide, mais les bornes exclues
			// sont fausses).
			if (it.intervalle) {
				const [min, max] = it.intervalle;
				expect(checkItemAnswer(it, String(min))).toBe(false);
				expect(checkItemAnswer(it, String(max))).toBe(false);
			} else {
				expect(checkItemAnswer(it, String(ans + 1))).toBe(false);
			}
		}
	});
	test('jusqu’à 10 000 (CE2) : nombres ≤ 9999 (4 chiffres réservés à cette leçon)', () => {
		// Sans niveau, genLessonItem utilise le plus bas niveau supporté (CE2) : les
		// plages CE2 sont GELÉES (#240). On déspatialise le séparateur de milliers
		// (U+202F dès 10 000) pour extraire les nombres entiers.
		const lesson = getLessonById('num-situer-10000')!;
		for (let i = 0; i < 400; i++) {
			const it = genLessonItem(lesson);
			const nombres = (nettoyerSaisieNombre(it.text).match(/\d+/g) ?? [])
				.map(Number)
				.concat(Number(it.answer) || 0);
			for (const n of nombres) expect(n).toBeLessThanOrEqual(10000);
		}
		// La leçon « j'encadre et j'intercale » en CE2 ne dépasse pas le millier.
		const l2 = getLessonById('num-encadrer-intercaler')!;
		for (let i = 0; i < 400; i++) {
			const it = genLessonItem(l2);
			const nombres = (nettoyerSaisieNombre(it.text).match(/\d+/g) ?? [])
				.map(Number)
				.concat(Number(it.answer) || 0);
			for (const n of nombres) expect(n).toBeLessThanOrEqual(1000);
		}
	});
});

describe('Numération : valeur de position et décomposition (#94)', () => {
	const ids = [
		'num-valeur-position',
		'num-decompose-100',
		'num-decompose-1000',
		'num-decompose-10000',
	];
	test('les 4 leçons peuplent « Numération »', () => {
		const cat = getLessonsByCategory('math-numeration').map((l) => l.id);
		for (const id of ids) expect(cat).toContain(id);
	});
	test('items numériques entiers ≥ 0, corrigés numériquement', () => {
		for (const id of ids) {
			const lesson = getLessonById(id)!;
			for (let i = 0; i < 300; i++) {
				const it = genLessonItem(lesson);
				expect(it.kind).toBe('num');
				expect(it.text).toContain('@');
				const ans = Number(it.answer);
				expect(Number.isInteger(ans)).toBe(true);
				expect(ans).toBeGreaterThanOrEqual(0); // un chiffre/rang peut valoir 0
				expect(checkItemAnswer(it, String(ans))).toBe(true);
				expect(checkItemAnswer(it, String(ans + 1))).toBe(false);
			}
		}
	});
	test('valeur des chiffres : « chiffre des » ∈ 0-9, « en tout » jamais sur les unités', () => {
		const lesson = getLessonById('num-valeur-position')!;
		for (let i = 0; i < 600; i++) {
			const it = genLessonItem(lesson);
			const ans = Number(it.answer);
			if (it.text.includes('chiffre des')) {
				expect(ans).toBeGreaterThanOrEqual(0);
				expect(ans).toBeLessThanOrEqual(9); // un seul symbole
			} else {
				expect(it.text).toContain('en tout');
				expect(it.text).not.toContain('unités en tout'); // jamais le nombre entier
			}
		}
	});
	test('décompose : composer redonne le nombre, le rang troué donne son chiffre', () => {
		// Composer « a centaines + b dizaines + c unités = @ » → la réponse est le
		// nombre formé ; on vérifie sur la leçon ≤ 1000 que la réponse est cohérente.
		const lesson = getLessonById('num-decompose-1000')!;
		for (let i = 0; i < 400; i++) {
			const it = genLessonItem(lesson);
			const ans = Number(it.answer);
			if (it.text.trimEnd().endsWith('= @')) {
				// forme « composer » (rangs → nombre) : réponse = nombre à 3 rangs
				expect(ans).toBeGreaterThanOrEqual(100);
				expect(ans).toBeLessThanOrEqual(999);
			} else {
				// forme « décomposer » (trou sur un rang) : réponse = un chiffre 0-9
				expect(ans).toBeGreaterThanOrEqual(0);
				expect(ans).toBeLessThanOrEqual(9);
			}
		}
	});
});

describe('Calcul : opérations posées (#97)', () => {
	const ids = ['calc-addition-posee', 'calc-soustraction-posee', 'calc-multiplication-posee'];
	test('les 3 leçons peuplent « Calcul », plus la multiplication (#800) et la division (#801) CM1', () => {
		const cat = getLessonsByCategory('math-calcul').map((l) => l.id);
		for (const id of ids) expect(cat).toContain(id);
		expect(cat).toContain('calc-multiplication-posee-cm1');
		expect(cat).toContain('calc-division-posee');
		expect(cat.length).toBe(5);
	});
	test('genLessonItem → item posed cohérent (op, opérandes, résultat)', () => {
		for (const id of ids) {
			const lesson = getLessonById(id)!;
			for (let i = 0; i < 300; i++) {
				const it = genLessonItem(lesson);
				expect(it.kind).toBe('posed');
				const p = it.posed!;
				expect(['+', '-', 'x']).toContain(p.op);
				const r = p.op === '+' ? p.a + p.b : p.op === '-' ? p.a - p.b : p.a * p.b;
				expect(Number(it.answer)).toBe(r);
				if (p.op === '-') {
					expect(p.a).toBeGreaterThanOrEqual(p.b); // jamais de négatif
					expect(r).toBeGreaterThanOrEqual(0);
				}
			}
		}
	});
	test('isPosedLesson : vrai pour les posées, faux pour les autres', () => {
		for (const id of ids) expect(isPosedLesson(getLessonById(id)!)).toBe(true);
		expect(isPosedLesson(getLessonById('mes-longueurs')!)).toBe(false);
		expect(isPosedLesson(getLessonById('math-tables-addition')!)).toBe(false);
	});
	test('renderItem : grille dont les cellules-résultat reconstituent le résultat', () => {
		const cas: Array<[PosedSpec, string]> = [
			[{ op: '+', a: 347, b: 285 }, '632'],
			[{ op: '-', a: 503, b: 287 }, '216'],
			[{ op: 'x', a: 123, b: 4 }, '492'],
		];
		for (const [posed, attendu] of cas) {
			const html = renderItem(
				{ text: '', answer: Number(attendu), kind: 'posed', posed },
				createRenderContext(),
			);
			expect(html.balisage).toContain('class="posee"');
			// Pour +, − et ×1 chiffre, les seuls champs .posee-input sont le résultat.
			const digits = [...html.balisage.matchAll(/posee-input[^>]*data-answer="(\d)"/g)]
				.map((m) => m[1])
				.join('');
			expect(digits).toBe(attendu);
		}
	});
	test('multiplication ×2 chiffres : produits partiels (plusieurs lignes de cellules)', () => {
		// 24 × 13 = 312 ; pp1 = 72, pp2 = 24 (décalé) → plus de 3 cellules-résultat.
		const html = renderItem(
			{ text: '', answer: 312, kind: 'posed', posed: { op: 'x', a: 24, b: 13 } },
			createRenderContext(),
		);
		const nbInputs = [...html.balisage.matchAll(/posee-input/g)].length;
		expect(nbInputs).toBeGreaterThan(3); // pp1 + pp2 + somme finale
		expect((html.balisage.match(/posee-rule/g) ?? []).length).toBe(2); // deux traits
	});
	test('multiplication ×2 chiffres : 0 fourni + retenues posées au-dessus des produits partiels (#154/#307)', () => {
		// 24 × 13 → pp1 = 72, pp2 = 24 (suivi du 0 fourni), somme = 312. C = 3 colonnes.
		const html = renderItem(
			{ text: '', answer: 312, kind: 'posed', posed: { op: 'x', a: 24, b: 13 } },
			createRenderContext(),
		);
		// Le 0 du décalage est FOURNI (grisé) : présent, mais pas un champ noté.
		expect(html.balisage).toContain('posee-zero');
		expect((html.balisage.match(/posee-zero/g) ?? []).length).toBe(1);
		// Une seule rangée de retenues d'aide (celle de l'addition finale) : C cellules non notées.
		expect((html.balisage.match(/posee-carry/g) ?? []).length).toBe(3);
		// #307 : cette rangée est posée AU-DESSUS des produits partiels (ses opérandes) →
		// elle apparaît avant la 1re cellule-résultat dans le DOM (et non plus juste avant la somme).
		expect(html.balisage.indexOf('posee-carry')).toBeLessThan(html.balisage.indexOf('posee-input'));
		// #307 : un marqueur « + » signale l'addition des deux produits partiels, en plus
		// du « × » de la multiplication → deux opérateurs `posee-op` dans la grille.
		expect(html.balisage).toContain('posee-op">+<');
		expect((html.balisage.match(/posee-op/g) ?? []).length).toBe(2);
		// Chiffres NOTÉS, dans l'ordre : pp1 (72) + pp2 (24) + somme (312) ; le 0 exclu.
		const digits = [...html.balisage.matchAll(/posee-input[^>]*data-answer="(\d)"/g)]
			.map((m) => m[1])
			.join('');
		expect(digits).toBe('7224312');
	});
});

describe('Trophées', () => {
	test('evaluateTrophies débloque selon les stats, sans doublon', () => {
		expect(api.evaluateTrophies().length).toBe(0);
		api.recordRun('express', 45, 45, 400000); // 1 bilan, 100%, express<8min
		const ids = api.evaluateTrophies().map((t) => t.id);
		expect(ids.includes('first')).toBe(true);
		expect(ids.includes('carton')).toBe(true);
		expect(ids.includes('eclair')).toBe(true);
		expect(api.evaluateTrophies().length).toBe(0);
	}); // rien de nouveau au 2e passage
	test('gSnapshot reflète étoiles et série', () => {
		const ids = getAllLessons()
			.slice(0, 5)
			.map((l) => l.id);
		for (const id of ids) api.recordLessonResult(id, true);
		expect(api.gSnapshot().stars).toBe(5);
		expect(
			api
				.evaluateTrophies()
				.map((t) => t.id)
				.includes('stars5'),
		).toBe(true);
	});
	test('trophée « Tout au vert » : toutes les leçons ≥ 70 %', () => {
		const allIds = getAllLessons().map((l) => l.id);
		// On omet une leçon du NIVEAU ACTIF (num-comparer, ce2+cm1 → toujours comptée par
		// allGreen, quels que soient le niveau et l'ordre du catalogue) ; le reste au vert.
		// (allGreen ne compte que les leçons du niveau actif : omettre une leçon d'un AUTRE
		// niveau ne la rendrait pas « pas verte ».)
		const omise = 'num-comparer';
		for (const id of allIds)
			if (id !== omise) api.recordLessonStats({ [id]: { ok: 10, total: 10 } });
		expect(api.gSnapshot().allGreen).toBe(false); // 1 leçon du niveau actif manquante
		api.recordLessonStats({ [omise]: { ok: 10, total: 10 } });
		expect(api.gSnapshot().allGreen).toBe(true);
		expect(
			api
				.evaluateTrophies()
				.map((t) => t.id)
				.includes('allgreen'),
		).toBe(true);
	});
	test('trophées de volume cumulé', () => {
		api.recordLessonStats({ 'math-tables-addition': { ok: 60, total: 120 } }); // 120 calculs résolus
		expect(api.gSnapshot().totalAnswered).toBe(120);
		expect(
			api
				.evaluateTrophies()
				.map((t) => t.id)
				.includes('vol100'),
		).toBe(true);
	});
	test('trophée « Grande exploration » : plus grand bilan d’une session (#181)', () => {
		// Aucun bilan : métrique à 0, trophée verrouillé.
		expect(api.gSnapshot().bestBilanCount).toBe(0);
		// Plusieurs petits bilans cumulés ne suffisent pas : c'est la taille d'UNE session qui compte.
		api.recordRun('complet', 10, 10, 200000);
		api.recordRun('express', 18, 20, 300000);
		expect(api.gSnapshot().bestBilanCount).toBe(20);
		expect(api.evaluateTrophies().map((t) => t.id)).not.toContain('bilanLong');
		// Un seul bilan d'au moins 30 questions déclenche le trophée.
		api.recordRun('complet', 28, 30, 600000);
		expect(api.gSnapshot().bestBilanCount).toBe(30);
		expect(api.evaluateTrophies().map((t) => t.id)).toContain('bilanLong');
		// Persistant : rien de nouveau au passage suivant.
		expect(api.evaluateTrophies().map((t) => t.id)).not.toContain('bilanLong');
	});
	test('trophées à paliers compilés (metric/n → test), branchés sur le cumul (#559)', () => {
		const def = api.TROPHIES.find((t) => t.id === 'stars5')!;
		expect(typeof def.test === 'function').toBe(true);
		// Le palier suit le CUMUL tous niveaux, celui que l'accueil met en avant, et non
		// plus le compte scopé au niveau actif (sinon deux chiffres, deux histoires).
		expect(def.metric).toBe('starsTousNiveaux');
		expect(def.test!({ starsTousNiveaux: 5, stars: 0 } as GSnapshot)).toBe(true);
		expect(def.test!({ starsTousNiveaux: 4, stars: 4 } as GSnapshot)).toBe(false);
		// Et c'est bien le cumul qui tranche, pas la métrique scopée.
		expect(def.test!({ starsTousNiveaux: 4, stars: 30 } as GSnapshot)).toBe(false);
	});
	test('trophée « Sans faute partout » : seuil dynamique = nb réel de leçons (#39)', () => {
		const def = api.TROPHIES.find((t) => t.id === 'starsAll')!;
		expect(typeof def.test === 'function').toBe(true);
		// Le seuil suit le nombre total de leçons (auto-extensible) : il ne se
		// déclenche pas avant que TOUTES les leçons soient étoilées.
		expect(def.test!({ stars: 5, totalLessons: 5 } as GSnapshot)).toBe(true);
		expect(def.test!({ stars: 4, totalLessons: 5 } as GSnapshot)).toBe(false);
		// Ajout de leçons ⇒ le même nombre d'étoiles ne suffit plus.
		expect(def.test!({ stars: 67, totalLessons: 67 } as GSnapshot)).toBe(true);
		expect(def.test!({ stars: 15, totalLessons: 67 } as GSnapshot)).toBe(false);
		// Garde-fou : aucun déclenchement à 0 leçon.
		expect(def.test!({ stars: 0, totalLessons: 0 } as GSnapshot)).toBe(false);
		// #559 : le cumul tous niveaux ne change RIEN ici — « partout » se mesure sur le
		// catalogue de la classe suivie, donc une classe incomplète le reste, même avec un
		// trésor d'étoiles gagné dans une autre classe.
		expect(def.test!({ stars: 4, totalLessons: 5, starsTousNiveaux: 99 } as GSnapshot)).toBe(false);
		expect(def.test!({ stars: 5, totalLessons: 5, starsTousNiveaux: 5 } as GSnapshot)).toBe(true);
	});
	test('gSnapshot expose totalLessons (= catalogue du niveau actif)', () => {
		// totalLessons est SCOPÉ au niveau actif (complétude « partout », #225/#233). Le
		// profil de test est CE2 par défaut ; des leçons CM1-only existent (calcul mental
		// #241 et num-decompose-multiplicative #240) → total CE2 < total tous niveaux.
		const ce2 = getAllLessons().filter((l) => l.levels.includes('ce2')).length;
		expect(api.gSnapshot().totalLessons).toBe(ce2);
	});
});

describe('XP & gamification multi-matières', () => {
	test('XP : 0 au départ, addXP cumule, addXP(≤0) ignoré', () => {
		expect(api.getXP()).toBe(0);
		api.addXP(3);
		api.addXP(2);
		expect(api.getXP()).toBe(5);
		api.addXP(0);
		api.addXP(-4);
		expect(api.getXP()).toBe(5);
	});
	test('Niveaux : coût du palier et XP cumulée par niveau', () => {
		// xpVersSuivant(L) = round(12 × L^0,89) : palier 1→2 = 12 XP, donc une leçon
		// isolée (~10 bonnes réponses) fait gagner au plus 1 niveau en début de jeu.
		expect([1, 2, 3, 4, 5].map(api.xpVersSuivant)).toEqual([12, 22, 32, 41, 50]);
		// xpPourNiveau = cumul des paliers ; niveau 1 ⇒ 0 XP.
		expect(api.xpPourNiveau(1)).toBe(0);
		expect([2, 3, 4, 5, 6].map(api.xpPourNiveau)).toEqual([12, 34, 66, 107, 157]);
		// Le coût est strictement croissant (« de plus en plus dur »).
		expect(api.xpVersSuivant(60)).toBeGreaterThan(api.xpVersSuivant(10));
		// Une leçon isolée (~10 XP) fait gagner au plus 1 niveau au démarrage (#38).
		expect(api.niveauDepuisXP(10)).toBeLessThanOrEqual(2);
	});
	test('Niveaux : niveau dérivé de l’XP, plafonné à NIVEAU_MAX', () => {
		expect(api.niveauDepuisXP(0)).toBe(1);
		expect(api.niveauDepuisXP(11)).toBe(1); // pas encore le 1er palier (12 XP)
		expect(api.niveauDepuisXP(12)).toBe(2);
		expect(api.niveauDepuisXP(33)).toBe(2); // pas encore le palier suivant (34 XP)
		expect(api.niveauDepuisXP(34)).toBe(3);
		// Cohérence avec xpPourNiveau : l’XP juste sous un palier ne fait pas monter.
		const xp50 = api.xpPourNiveau(50);
		expect(api.niveauDepuisXP(xp50)).toBe(50);
		expect(api.niveauDepuisXP(xp50 - 1)).toBe(49);
		// Plafond : au-delà de l’XP du niveau max, on reste au niveau max.
		expect(api.niveauDepuisXP(api.xpPourNiveau(api.NIVEAU_MAX))).toBe(api.NIVEAU_MAX);
		expect(api.niveauDepuisXP(10_000_000)).toBe(api.NIVEAU_MAX);
	});
	test('Niveaux : progressionNiveau (barre)', () => {
		// Pile sur un palier ⇒ niveau monté, barre à 0 %.
		const p = api.progressionNiveau(api.xpPourNiveau(3));
		expect(p.niveau).toBe(3);
		expect(p.xpDansNiveau).toBe(0);
		expect(p.xpRequisPalier).toBe(api.xpVersSuivant(3));
		expect(p.pct).toBe(0);
		expect(p.max).toBe(false);
		// Niveau max ⇒ barre pleine et figée.
		const pm = api.progressionNiveau(api.xpPourNiveau(api.NIVEAU_MAX));
		expect(pm.max).toBe(true);
		expect(pm.pct).toBe(100);
	});
	test('gSnapshot agrège bonnes réponses et étoiles par matière/catégorie', () => {
		api.recordLessonStats({ 'math-tables-addition': { ok: 30, total: 30 } });
		api.recordLessonStats({ 'math-doubles': { ok: 20, total: 20 } });
		const g = api.gSnapshot();
		expect(g.subjectCorrect.math).toBe(50);
		expect(g.categoryCorrect['math-calcul-mental']).toBe(50);
		api.recordLessonResult('math-tables-addition', true);
		api.recordLessonResult('math-doubles', true);
		const g2 = api.gSnapshot();
		expect(g2.subjectStars.math).toBe(2);
		expect(g2.categoryStars['math-calcul-mental']).toBe(2);
	});
	test('trophée par matière débloqué à 50 bonnes réponses', () => {
		api.recordLessonStats({ 'math-tables-multiplication': { ok: 50, total: 60 } });
		expect(api.gSnapshot().subjectCorrect.math).toBe(50);
		expect(
			api
				.evaluateTrophies()
				.map((t) => t.id)
				.includes('subj-math-50'),
		).toBe(true);
	});
	test('trophée par catégorie débloqué à 3 leçons étoilées', () => {
		const ids = getAllLessons()
			.slice(0, 3)
			.map((l) => l.id);
		for (const id of ids) api.recordLessonResult(id, true);
		expect(api.gSnapshot().categoryStars['math-calcul-mental']).toBe(3);
		expect(
			api
				.evaluateTrophies()
				.map((t) => t.id)
				.includes('cat-math-calcul-mental-3'),
		).toBe(true);
	});
});

describe('Déblocages par niveau (unlocks)', () => {
	test('titreDuNiveau : rang courant aux bornes des paliers', () => {
		// Seuils : 1 Graine · 10 Pousse · 25 Arbuste · 45 Jeune arbre · 65 Grand chêne
		// · 85 Forêt · 100 Légende de la forêt.
		expect(api.titreDuNiveau(1).titre).toBe('Graine');
		expect(api.titreDuNiveau(9).titre).toBe('Graine');
		expect(api.titreDuNiveau(10).titre).toBe('Pousse');
		expect(api.titreDuNiveau(24).titre).toBe('Pousse');
		expect(api.titreDuNiveau(25).titre).toBe('Arbuste');
		expect(api.titreDuNiveau(84).titre).toBe('Grand chêne');
		expect(api.titreDuNiveau(85).titre).toBe('Forêt');
		expect(api.titreDuNiveau(99).titre).toBe('Forêt');
		expect(api.titreDuNiveau(100).titre).toBe('Légende de la forêt');
	});
	test('titreDuNiveau : monotone (le rang ne régresse jamais)', () => {
		let dernierSeuil = 0;
		for (let n = 1; n <= api.NIVEAU_MAX; n++) {
			const r = api.titreDuNiveau(n);
			expect(r.seuil).toBeGreaterThanOrEqual(dernierSeuil);
			dernierSeuil = r.seuil;
		}
		// Le dernier rang couvre exactement le niveau max.
		expect(api.RANGS[api.RANGS.length - 1].seuil).toBe(api.NIVEAU_MAX);
	});
	test('mascotteDuNiveau : forme courante aux seuils', () => {
		// 1 🥚 · 3 🐣 · 10 🐥 · 25 🐤 · 50 🦉 · 65 🦜 · 80 🦢 · 90 🦚 · 100 🦅
		expect(api.mascotteDuNiveau(1).emoji).toBe('🥚');
		expect(api.mascotteDuNiveau(2).emoji).toBe('🥚');
		expect(api.mascotteDuNiveau(3).emoji).toBe('🐣');
		expect(api.mascotteDuNiveau(9).emoji).toBe('🐣');
		expect(api.mascotteDuNiveau(10).emoji).toBe('🐥');
		expect(api.mascotteDuNiveau(49).emoji).toBe('🐤');
		expect(api.mascotteDuNiveau(50).emoji).toBe('🦉');
		expect(api.mascotteDuNiveau(64).emoji).toBe('🦉');
		expect(api.mascotteDuNiveau(65).emoji).toBe('🦜');
		expect(api.mascotteDuNiveau(100).emoji).toBe('🦅');
		// `forme` pilote la catégorie d'animation.
		expect(api.mascotteDuNiveau(1).forme).toBe('oeuf');
		expect(api.mascotteDuNiveau(3).forme).toBe('oisillon');
		expect(api.mascotteDuNiveau(50).forme).toBe('oiseau');
	});
	test('mascotteDuNiveau : monotone + dernière forme au niveau max', () => {
		let dernierSeuil = 0;
		for (let n = 1; n <= api.NIVEAU_MAX; n++) {
			const m = api.mascotteDuNiveau(n);
			expect(m.seuil).toBeGreaterThanOrEqual(dernierSeuil);
			dernierSeuil = m.seuil;
		}
		expect(api.MASCOTTE[api.MASCOTTE.length - 1].seuil).toBe(api.NIVEAU_MAX);
	});
	test('recompensesNiveau : rang et/ou mascotte selon le palier (hors niveau 1)', () => {
		expect(api.recompensesNiveau(1)).toEqual([]); // œuf + Graine de départ : pas un déblocage
		expect(api.recompensesNiveau(2)).toEqual([]); // aucun palier
		// 3 : mascotte seule (pas un palier de rang).
		expect(api.recompensesNiveau(3).map((r) => r.type)).toEqual(['mascotte']);
		// 10 : rang Pousse + mascotte 🐥 (rang annoncé d'abord).
		const r10 = api.recompensesNiveau(10);
		expect(r10.map((r) => r.type)).toEqual(['rang', 'mascotte']);
		expect(r10[0].texte).toContain('Pousse');
		// 5 : avatar forêt seul (ni rang ni mascotte à ce palier).
		expect(api.recompensesNiveau(5).map((r) => r.type)).toEqual(['avatar']);
		// 45 : rang Jeune arbre + avatar 🦫 (pas de mascotte à 45).
		expect(api.recompensesNiveau(45).map((r) => r.type)).toEqual(['rang', 'avatar']);
		// 50 : mascotte seule (pas un palier de rang ni d'avatar).
		expect(api.recompensesNiveau(50).map((r) => r.type)).toEqual(['mascotte']);
		// 100 : rang Légende + mascotte 🦅 + avatar 🦅 (ordre rang → mascotte → avatar).
		expect(api.recompensesNiveau(100).map((r) => r.type)).toEqual(['rang', 'mascotte', 'avatar']);
	});
	test('recompensesEntre : agrège rangs ET mascotte sur un saut multi-niveaux', () => {
		// 9 → 11 : franchit le palier 10 (rang Pousse + mascotte 🐥).
		expect(api.recompensesEntre(9, 11).map((r) => r.type)).toEqual(['rang', 'mascotte']);
		// 1 → 25 : mascotte aux niv 3/10/25, rang aux niv 10/25.
		const gros = api.recompensesEntre(1, 25);
		expect(gros.filter((r) => r.type === 'mascotte')).toHaveLength(3);
		expect(gros.filter((r) => r.type === 'rang')).toHaveLength(2);
		// Aucun changement de niveau ⇒ aucun déblocage.
		expect(api.recompensesEntre(12, 12)).toEqual([]);
	});
});

describe('Déblocages : avatars forêt (gating)', () => {
	test('niveauRequisAvatar / avatarsForetDebloques', () => {
		expect(api.niveauRequisAvatar('🐿️')).toBe(5);
		expect(api.niveauRequisAvatar('🦅')).toBe(100);
		expect(api.niveauRequisAvatar('🐧')).toBeNull(); // avatar de base, pas forêt
		expect(api.avatarsForetDebloques(1)).toEqual([]);
		expect(api.avatarsForetDebloques(5)).toEqual(['🐿️']);
		expect(api.avatarsForetDebloques(30)).toEqual(['🐿️', '🦔', '🦌']);
		// Dernier avatar débloqué au niveau max.
		expect(api.AVATARS_FORET[api.AVATARS_FORET.length - 1].niveau).toBe(api.NIVEAU_MAX);
	});
	test('setProfileEmoji : base toujours OK, forêt seulement si débloqué', () => {
		const uuid = api.activeProfile().uuid;
		// Avatar de base : autorisé même au niveau 1.
		api.setProfileEmoji(uuid, '🦊');
		expect(api.activeProfile().emoji).toBe('🦊');
		// Avatar forêt verrouillé (niveau 1 < 5) : refusé.
		api.setProfileEmoji(uuid, '🐿️');
		expect(api.activeProfile().emoji).toBe('🦊');
		expect(api.avatarAutorise(uuid, '🐿️')).toBe(false);
		// Assez d'XP pour le niveau 5 → débloqué.
		api.addXP(api.xpPourNiveau(5));
		expect(api.avatarAutorise(uuid, '🐿️')).toBe(true);
		api.setProfileEmoji(uuid, '🐿️');
		expect(api.activeProfile().emoji).toBe('🐿️');
	});
	test('resetProfile : rend un avatar forêt (XP=0), garde un avatar de base', () => {
		const uuid = api.activeProfile().uuid;
		api.addXP(api.xpPourNiveau(5));
		api.setProfileEmoji(uuid, '🐿️');
		expect(api.activeProfile().emoji).toBe('🐿️');
		api.resetProfile(uuid);
		expect(api.activeProfile().emoji).toBe(api.PROFILE_EMOJIS[0]); // forêt rendu
		// Un avatar de base survit au reset.
		api.setProfileEmoji(uuid, '🐼');
		api.resetProfile(uuid);
		expect(api.activeProfile().emoji).toBe('🐼');
	});
});

describe('Déblocages : thèmes & préférences', () => {
	test('themesDebloques : confort (niv 1) toujours dispo, couleur par palier', () => {
		// Les thèmes de CONFORT (Forêt / Nuit / Clair-obscur) sont à niveau 1 → dispo dès le départ.
		expect(api.themesDebloques(1)).toEqual(['defaut', 'nuit', 'auto']);
		expect(api.themesDebloques(20)).toEqual(['defaut', 'nuit', 'auto', 'ciel']);
		expect(api.themesDebloques(70)).toEqual(['defaut', 'nuit', 'auto', 'ciel', 'automne', 'lagon']);
		expect(api.themesDebloques(95)).toContain('fruit-rouge');
		// Le défaut n'a pas de seuil de déblocage « vécu ».
		expect(THEMES_UNLOCK[0].id).toBe('defaut');
		expect(THEMES_UNLOCK[0].niveau).toBe(1);
	});
	test('thèmes de confort (#224) : Nuit & Clair-obscur, niv 1, sans récompense', () => {
		const confort = THEMES_UNLOCK.filter((t) => t.confort);
		// Exactement les trois thèmes d'affichage, tous au niveau 1.
		expect(confort.map((t) => t.id)).toEqual(['defaut', 'nuit', 'auto']);
		expect(confort.every((t) => t.niveau === 1)).toBe(true);
		// Aucun thème de confort n'est annoncé comme récompense de palier.
		for (let n = 1; n <= 100; n++) {
			const themes = api.recompensesNiveau(n).filter((r) => r.type === 'theme');
			expect(themes.some((r) => /Nuit|Clair-obscur/.test(r.texte))).toBe(false);
		}
	});
	test('setTheme : un thème de confort est sélectionnable dès le niveau 1', () => {
		// Niveau 1, aucune XP : Nuit et Clair-obscur passent le garde-fou (non gatés).
		api.setTheme('nuit');
		expect(api.getTheme()).toBe('nuit');
		api.setTheme('auto');
		expect(api.getTheme()).toBe('auto');
		// Un thème de couleur gaté reste, lui, refusé à ce niveau.
		api.setTheme('ciel');
		expect(api.getTheme()).toBe('auto');
	});
	test('recompensesNiveau : thème annoncé à 20/40/70/95 (hors défaut)', () => {
		expect(api.recompensesNiveau(20).map((r) => r.type)).toEqual(['theme']);
		expect(api.recompensesNiveau(20)[0].texte).toContain('Ciel');
		expect(api.recompensesNiveau(95).map((r) => r.type)).toContain('theme');
		// 21 n'est pas un palier.
		expect(api.recompensesNiveau(21)).toEqual([]);
	});
	test('getTheme / setTheme : gating par niveau du profil actif, défaut sinon', () => {
		expect(api.getTheme()).toBe('defaut'); // au départ
		// Thème verrouillé (niveau 1 < 20) : refusé, reste au défaut.
		api.setTheme('ciel');
		expect(api.getTheme()).toBe('defaut');
		// Assez d'XP pour le niveau 20 → Ciel débloqué et sélectionnable.
		api.addXP(api.xpPourNiveau(20));
		api.setTheme('ciel');
		expect(api.getTheme()).toBe('ciel');
	});
	test('getTheme : garde-fou si le thème stocké n’est plus débloqué', () => {
		// Thème stocké directement (jadis débloqué) mais niveau insuffisant → défaut.
		api.lsSet('ludaskia_theme', 'ciel');
		expect(api.getTheme()).toBe('defaut'); // niveau 1 → Ciel (niv 20) non débloqué
		// Avec l'XP suffisante, le thème stocké redevient valide.
		api.addXP(api.xpPourNiveau(20));
		expect(api.getTheme()).toBe('ciel');
	});
	test('animationsReduites : faux par défaut, persistant', () => {
		expect(api.animationsReduites()).toBe(false);
		api.setAnimationsReduites(true);
		expect(api.animationsReduites()).toBe(true);
		api.setAnimationsReduites(false);
		expect(api.animationsReduites()).toBe(false);
	});
});

describe('Sprint', () => {
	test('un sprint compte dans gSnapshot.sprints + trophée sprint1', () => {
		api.recordRun('sprint', 12, 15, 300000);
		expect(api.gSnapshot().sprints).toBe(1);
		expect(
			api
				.evaluateTrophies()
				.map((t) => t.id)
				.includes('sprint1'),
		).toBe(true);
	});
	test('objectif sprint validé en terminant un sprint', () => {
		api.lsSet(api.GOAL_KEY, {
			date: api.todayStr(),
			type: 'sprint',
			target: 1,
			label: 'x',
			progress: 0,
			done: false,
		});
		expect(api.updateGoal({ mode: 'complet' }).justDone).toBe(false);
		expect(api.updateGoal({ mode: 'sprint', sprint: true }).justDone).toBe(true);
	});
	test('le calcul mental couvre ses leçons (décomposer + division par le sens)', () => {
		// Périmètre CE2 (le calcul mental CM1 — #241 — est filtré par le niveau).
		const calculMental = getLessonsByCategory('math-calcul-mental', 'ce2');
		expect(calculMental.some((l) => l.id === 'math-decomposer-multiplication')).toBe(true);
		expect(calculMental.some((l) => l.id === 'math-div-partage')).toBe(true); // #104
		expect(calculMental.some((l) => l.id === 'math-div-reste')).toBe(true); // #95
		expect(calculMental.length).toBe(18); // 15 legacy + moitié-quart + Je partage + reste
	});
	test('sprint leçon 15 : étapes intermédiaires + champ final', () => {
		const body15 = api.sprintQuestionBody({
			text: '6 × 14 = @',
			answer: 84,
			_lesson: 'math-decomposer-multiplication',
		});
		expect((body15.balisage.match(/sprint-free/g) || []).length).toBe(6); // 6 champs de brouillon
		expect((body15.balisage.match(/id="sprintInput"/g) || []).length).toBe(1); // 1 champ final corrigé
		const body7 = api.sprintQuestionBody({
			text: '6 × 7 = @',
			answer: 42,
			_lesson: 'math-tables-multiplication',
		});
		expect(body7.balisage.includes('sprint-free')).toBe(false);
		expect(body7.balisage.includes('id="sprintInput"')).toBe(true);
	});
});

describe('Sélection de leçons & sprint personnalisé (#64)', () => {
	test('lessonsForIds : résout dans l’ordre demandé et ignore les inconnus', () => {
		const out = api.lessonsForIds(['math-doubles', 'inconnue-xyz', 'math-tables-addition']);
		expect(out.map((l) => l.id)).toEqual(['math-doubles', 'math-tables-addition']);
	});
	test('lessonsForIds : liste vide ou 100 % inconnus → []', () => {
		expect(api.lessonsForIds([])).toEqual([]);
		expect(api.lessonsForIds(['rien', 'non-plus'])).toEqual([]);
	});
	test('bilanMode : favori legacy sans mode = bilan ; mode sprint respecté', () => {
		const base = { id: 'x', label: 'L', lessonIds: ['math-doubles'], questionsPerLesson: 3 };
		expect(api.bilanMode(base)).toBe('bilan'); // migration : pas de champ → bilan
		expect(api.bilanMode({ ...base, mode: 'bilan' })).toBe('bilan');
		expect(api.bilanMode({ ...base, mode: 'sprint' })).toBe('sprint');
	});
});

describe('Rattachement d’un favori à sa catégorie (#65)', () => {
	test('commonCategoryId : mono-catégorie → la catégorie ; multi → undefined', () => {
		const lessons = getAllLessons();
		// Deux catégories distinctes peuplées par au moins une leçon chacune.
		const byCat = new Map<string, string[]>();
		for (const l of lessons) byCat.set(l.category, [...(byCat.get(l.category) ?? []), l.id]);
		const cats = [...byCat.keys()];
		expect(cats.length).toBeGreaterThanOrEqual(2);

		// Toutes les leçons d'une même catégorie → cette catégorie.
		const [catA, catB] = cats;
		expect(api.commonCategoryId(byCat.get(catA)!)).toBe(catA);
		// Une seule leçon → sa catégorie.
		expect(api.commonCategoryId([byCat.get(catA)![0]])).toBe(catA);
		// Mélange de deux catégories → undefined (bilan multi-catégories, accueil seul).
		expect(api.commonCategoryId([byCat.get(catA)![0], byCat.get(catB)![0]])).toBeUndefined();
	});
	test('commonCategoryId : liste vide ou 100 % inconnus → undefined', () => {
		expect(api.commonCategoryId([])).toBeUndefined();
		expect(api.commonCategoryId(['rien', 'non-plus'])).toBeUndefined();
	});
	test('loadBilans : backfill de categoryId pour un favori legacy mono-catégorie', () => {
		const byCat = new Map<string, string[]>();
		for (const l of getAllLessons())
			byCat.set(l.category, [...(byCat.get(l.category) ?? []), l.id]);
		const [catA, catB] = [...byCat.keys()];

		// Favori antérieur à #65 : aucun champ categoryId enregistré.
		saveBilan({
			id: 'leg-mono',
			label: 'Vieux',
			lessonIds: byCat.get(catA)!,
			questionsPerLesson: 3,
		});
		saveBilan({
			id: 'leg-multi',
			label: 'Vieux multi',
			lessonIds: [byCat.get(catA)![0], byCat.get(catB)![0]],
			questionsPerLesson: 3,
		});

		const loaded = loadBilans();
		// Mono-catégorie → rattaché à la lecture, sans réécrire le stockage.
		expect(loaded.find((b) => b.id === 'leg-mono')!.categoryId).toBe(catA);
		// Multi-catégories → reste accueil-only.
		expect(loaded.find((b) => b.id === 'leg-multi')!.categoryId).toBeUndefined();
	});
});

describe('Français — Conjugaison', () => {
	test('conjugationType.generate produit un exercice texte avec champ et bonne réponse', () => {
		const t = conjugationType('etre', 'present');
		const formes = VERBS.find((v) => v.id === 'etre')!.forms.present;
		for (let i = 0; i < 50; i++) {
			const ex = t.generate();
			expect(ex.type).toBe('text');
			if (ex.type === 'text') {
				expect(ex.question.includes('@')).toBe(true);
				expect(formes.includes(ex.answer)).toBe(true);
			}
		}
	});
	test('vérification stricte : accent et forme exacte exigés', () => {
		const t = conjugationType('etre', 'present');
		const ex = { type: 'text' as const, question: 'être · présent — vous @', answer: 'êtes' };
		expect(t.check(ex, 'êtes')).toBe(true);
		expect(t.check(ex, ' êtes ')).toBe(true); // trim toléré
		expect(t.check(ex, 'etes')).toBe(false); // accent manquant
		expect(t.check(ex, 'est')).toBe(false); // mauvaise forme
	});
	test('futur simple : aller → j’irai (élision affichée, forme « irai »)', () => {
		const t = conjugationType('aller', 'futur');
		const ex = { type: 'text' as const, question: 'aller · futur — j’@', answer: 'irai' };
		expect(t.check(ex, 'irai')).toBe(true);
		expect(t.check(ex, 'irais')).toBe(false);
	});
	test('intégrité des données : chaque verbe couvre les 4 temps × 6 personnes', () => {
		const tenses = ['present', 'futur', 'imparfait', 'passe_compose'] as const;
		for (const v of VERBS) {
			for (const tense of tenses) {
				const formes = v.forms[tense];
				expect(formes, `${v.id}/${tense}`).toBeDefined();
				expect(formes.length).toBe(6);
				expect(formes.every((f) => f.trim().length > 0)).toBe(true);
			}
		}
	});
	test('passé composé : verbe en « être » accordé (aller → nous sommes allés)', () => {
		const t = conjugationType('aller', 'passe_compose');
		const ex = {
			type: 'text' as const,
			question: 'aller · passé composé — nous @',
			answer: 'sommes allés',
		};
		expect(t.check(ex, 'sommes allés')).toBe(true);
		expect(t.check(ex, 'sommes allé')).toBe(false); // accord pluriel manquant
	});
	test('catalogue : 52 leçons verbe×temps + 3 QCM méta CM1 (#239)', () => {
		// La matière Français contient désormais aussi du vocabulaire (#108) : on
		// compte la conjugaison par sa catégorie, pas par la matière entière. La
		// catégorie inclut aussi les 3 QCM méta CM1 (#239), hors CONJ_LESSONS, et les 5 leçons
		// CM1 de #759 (marques du verbe, radical qui change).
		const conj = getLessonsByCategory('fr-conjugaison');
		expect(conj.length).toBe(CONJ_LESSONS.length + 8);
		expect(conj.length).toBe(60);
		const fr = conj;
		expect(fr.every((l) => l.category === 'fr-conjugaison')).toBe(true);
		expect(fr.some((l) => l.id === 'fr-conj-etre-present')).toBe(true);
		expect(fr.some((l) => l.id === 'fr-conj-aller-futur')).toBe(true);
		expect(fr.some((l) => l.id === 'fr-conj-venir-imparfait')).toBe(true);
		expect(fr.some((l) => l.id === 'fr-conj-prendre-passe_compose')).toBe(true);
		// Les 3 QCM méta CM1 sont rattachés à la catégorie Conjugaison.
		expect(fr.some((l) => l.id === 'fr-conj-simple-compose')).toBe(true);
		expect(fr.some((l) => l.id === 'fr-conj-groupe')).toBe(true);
		expect(fr.some((l) => l.id === 'fr-conj-infinitif')).toBe(true);
	});
	test('QCM méta : taguées CE2 + CM1 ; « groupe » signalée « plus dur » (#239 suite)', () => {
		for (const id of ['fr-conj-simple-compose', 'fr-conj-groupe', 'fr-conj-infinitif']) {
			expect(getLessonById(id)!.levels).toEqual(['ce2', 'cm1']);
		}
		// « groupe » porte la pastille « plus dur » (notion en retrait au cycle 2) ; pas les autres.
		expect(getLessonById('fr-conj-groupe')!.repere).toBe('plus-difficile');
		expect(getLessonById('fr-conj-infinitif')!.repere).toBeUndefined();
		expect(getLessonById('fr-conj-simple-compose')!.repere).toBeUndefined();
	});
	test('libellés uniformes « Verbe (Ne groupe) au temps » ; auxiliaires à part', () => {
		const labelOf = (id: string) => CONJ_LESSONS.find((l) => l.id === id)!.label;
		// Format uniforme pour les verbes ordinaires (1er / 2e / 3e groupe).
		expect(labelOf('fr-conj-aimer-present')).toBe('Aimer (1er groupe) au présent');
		expect(labelOf('fr-conj-finir-futur')).toBe('Finir (2e groupe) au futur');
		expect(labelOf('fr-conj-aller-imparfait')).toBe("Aller (3e groupe) à l'imparfait");
		expect(labelOf('fr-conj-naitre-passe_compose')).toBe('Naître (3e groupe) au passé composé');
		// Les auxiliaires gardent leur libellé dédié (pas de groupe).
		expect(labelOf('fr-conj-etre-present')).toBe("L'auxiliaire être au présent");
		expect(labelOf('fr-conj-avoir-futur')).toBe("L'auxiliaire avoir au futur");
		// Tous les libellés non-auxiliaires portent un groupe (aucun « (undefined) »).
		const nonAux = CONJ_LESSONS.filter((l) => l.verbId !== 'etre' && l.verbId !== 'avoir');
		expect(nonAux.every((l) => /\((1er|2e|3e) groupe\)/.test(l.label))).toBe(true);
	});

	/* QCM méta CM1 (#239) : on teste la LOGIQUE de génération (pas seulement le
	   branchement). Distracteurs = vraies étiquettes/formes (invariant du moteur). */
	test('QCM méta « groupe » : réponse = groupe réel, être/avoir exclus, aller = 3e groupe', () => {
		const type = getLessonById('fr-conj-groupe')!.exerciseType!;
		let vuAller = false;
		for (let i = 0; i < 300; i++) {
			const ex = type.generate();
			if (ex.type !== 'qcm') throw new Error('qcm attendu');
			// L'énoncé montre un INFINITIF ; jamais un auxiliaire (hors groupes).
			expect(ex.question).not.toContain('être');
			expect(ex.question).not.toContain('avoir');
			// 3 vraies étiquettes de groupe, la bonne incluse.
			expect(ex.choices).toHaveLength(3);
			for (const c of ex.choices!) expect(['1er groupe', '2e groupe', '3e groupe']).toContain(c);
			expect(ex.choices).toContain(ex.answer);
			// La réponse = groupe RÉEL du verbe affiché.
			const inf = ex.question.match(/« (.+?) »/)![1];
			const verb = VERBS.find((v) => v.infinitif === inf)!;
			expect(verb).toBeDefined();
			expect(ex.answer).toBe(VERB_GROUPE[verb.id]);
			if (inf === 'aller') {
				vuAller = true;
				expect(ex.answer).toBe('3e groupe'); // piège enseigné : -er mais 3e groupe
			}
		}
		expect(vuAller).toBe(true); // aller fait bien partie du vivier
	});

	test('QCM méta « infinitif » : réponse = infinitif réel, 4 vrais infinitifs distincts', () => {
		const type = getLessonById('fr-conj-infinitif')!.exerciseType!;
		const INFINITIFS = VERBS.map((v) => v.infinitif);
		for (let i = 0; i < 300; i++) {
			const ex = type.generate();
			if (ex.type !== 'qcm') throw new Error('qcm attendu');
			expect(ex.choices).toHaveLength(4);
			expect(new Set(ex.choices).size).toBe(4); // 4 choix DISTINCTS
			for (const c of ex.choices!) expect(INFINITIFS).toContain(c); // vrais infinitifs
			expect(ex.choices).toContain(ex.answer);
			expect(INFINITIFS).toContain(ex.answer as string);
		}
	});

	test('QCM méta « simple/composé » : 2 libellés fixes, composé ⟺ passé composé', () => {
		const type = getLessonById('fr-conj-simple-compose')!.exerciseType!;
		const COMPOSE = '« avoir » ou « être » + le verbe (temps composé)';
		const SIMPLE = 'le verbe tout seul (temps simple)';
		// Toutes les « questions » (pronom + forme) de passé composé du corpus : ce sont
		// les seules formes « en deux parties » (auxiliaire + participe).
		const pcQuestions = new Set<string>();
		for (const v of VERBS) {
			v.forms.passe_compose.forEach((form, p) =>
				pcQuestions.add(`${displayPronoun(p, form)}${form}`),
			);
		}
		let vuCompose = false,
			vuSimple = false;
		for (let i = 0; i < 300; i++) {
			const ex = type.generate();
			if (ex.type !== 'qcm') throw new Error('qcm attendu');
			expect(ex.choices).toEqual([COMPOSE, SIMPLE]); // 2 libellés fixes, ordre stable
			const attendu = pcQuestions.has(ex.question) ? COMPOSE : SIMPLE;
			expect(ex.answer).toBe(attendu);
			if (ex.answer === COMPOSE) vuCompose = true;
			else vuSimple = true;
		}
		expect(vuCompose && vuSimple).toBe(true); // les deux cas apparaissent
	});

	test('genLessonItem : item texte pour le français, numérique pour les maths', () => {
		const frItem = genLessonItem(getLessonById('fr-conj-etre-present')!);
		expect(frItem.kind).toBe('text');
		expect(typeof frItem.answer).toBe('string');
		expect(frItem._lesson).toBe('fr-conj-etre-present');
		const mathItem = genLessonItem(getLessonById('math-tables-addition')!);
		expect(mathItem.kind).not.toBe('text');
		expect(typeof mathItem.answer).toBe('number');
	});
	test('checkItemAnswer route selon le type (texte NFC vs numérique)', () => {
		expect(checkItemAnswer({ text: 'x', answer: 'êtes', kind: 'text' }, 'êtes')).toBe(true);
		expect(checkItemAnswer({ text: 'x', answer: 'êtes', kind: 'text' }, 'etes')).toBe(false);
		expect(checkItemAnswer({ text: 'x', answer: 12 }, '12')).toBe(true);
		expect(checkItemAnswer({ text: 'x', answer: 12 }, '13')).toBe(false);
	});
	test('normalizeText réduit les espaces internes et de bord (issue #66)', () => {
		expect(normalizeText('a  mangé')).toBe('a mangé'); // double espace interne
		expect(normalizeText('  a   mangé  ')).toBe('a mangé'); // bords + espaces multiples
		expect(normalizeText('a\tmangé')).toBe('a mangé'); // tabulation
	});
	test('checkItemAnswer (conjugaison) : double espace acceptée (issue #66)', () => {
		const it = { text: 'x', answer: 'a mangé', kind: 'text' as const };
		expect(checkItemAnswer(it, 'a  mangé')).toBe(true); // deux espaces
		expect(checkItemAnswer(it, ' a mangé ')).toBe(true); // espaces de bord
		expect(checkItemAnswer(it, 'a mangé')).toBe(true); // exact
		// Les formes alternatives bénéficient aussi de la normalisation.
		const alt = {
			text: 'x',
			answer: 'se sont lavés',
			answers: ['se sont lavées'],
			kind: 'text' as const,
		};
		expect(checkItemAnswer(alt, 'se  sont  lavées')).toBe(true);
		// L'accent reste exigé (pas un effet de bord du fix).
		expect(checkItemAnswer(it, 'a mange')).toBe(false);
	});
	test('checkAnswer (orthographe/texte) : double espace acceptée (issue #66)', () => {
		const ex = { type: 'text' as const, question: 'q', answer: 'tout à coup' };
		expect(checkAnswer(ex, 'tout  à  coup')).toBe(true);
		expect(checkAnswer(ex, ' tout à coup ')).toBe(true);
		// Type non-text (dictée) : même normalisation des espaces.
		const dictee = { type: 'dictee' as const, answer: 'il a dit' };
		expect(checkAnswer(dictee, 'il  a  dit')).toBe(true);
	});
	test('genItems : pas de doublon dans une leçon de conjugaison (issue #36)', () => {
		const lesson = getLessonById('fr-conj-etre-present')!;
		// On demande plus de questions qu'il n'existe de variantes (6 personnes).
		for (let run = 0; run < 50; run++) {
			const items = genItems(lesson, 8);
			const texts = items.map((it) => it.text);
			// Aucun item répété à l'identique…
			expect(new Set(texts).size).toBe(texts.length);
			// …et on plafonne au nombre de personnes plutôt que de compléter par des doublons.
			expect(items.length).toBe(6);
		}
	});
	test('genItems : renvoie exactement n items distincts quand n ≤ variantes', () => {
		const items = genItems(getLessonById('fr-conj-aller-futur')!, 4);
		expect(items.length).toBe(4);
		expect(new Set(items.map((it) => it.text)).size).toBe(4);
	});
	test('mode QCM : 4 choix distincts, bonne réponse incluse, toutes formes réelles (issue #53)', () => {
		const tenses = ['present', 'futur', 'imparfait', 'passe_compose'] as const;
		const allForms = (verbId: string) => {
			const v = VERBS.find((x) => x.id === verbId)!;
			return new Set(tenses.flatMap((t) => v.forms[t]));
		};
		for (const verbId of ['etre', 'aimer', 'aller', 'prendre']) {
			const formsSet = allForms(verbId);
			for (const tense of tenses) {
				const type = conjugationType(verbId, tense);
				for (let i = 0; i < 30; i++) {
					const ex = type.generate({ mode: 'qcm' });
					expect(ex.type).toBe('qcm');
					if (ex.type === 'qcm') {
						expect(ex.choices.length).toBe(4);
						expect(new Set(ex.choices).size).toBe(4); // distincts
						expect(ex.choices.includes(ex.answer)).toBe(true); // bonne réponse présente
						expect(ex.choices.every((c) => formsSet.has(c))).toBe(true); // jamais de faute
						expect(ex.question.includes('@')).toBe(true);
					}
				}
			}
		}
	});
	test('mode QCM : check accepte la bonne forme, refuse une autre proposition', () => {
		const type = conjugationType('etre', 'imparfait');
		const ex = type.generate({ mode: 'qcm' });
		if (ex.type === 'qcm') {
			expect(type.check(ex, ex.answer)).toBe(true);
			const wrong = ex.choices.find((c) => c !== ex.answer)!;
			expect(type.check(ex, wrong)).toBe(false);
		}
	});
	test('rétrocompatibilité : sans mode (ou « saisie ») → exercice texte', () => {
		const type = conjugationType('etre', 'present');
		expect(type.generate().type).toBe('text');
		expect(type.generate({ mode: 'saisie' }).type).toBe('text');
	});
});

describe('Bilan express borné (issue #35)', () => {
	test('questions par leçon : ≤ 3, et 1 quand il y a beaucoup de leçons', () => {
		expect(expressQuestionsPerLesson(1)).toBe(3);
		expect(expressQuestionsPerLesson(6)).toBe(3); // 20/6 = 3
		expect(expressQuestionsPerLesson(7)).toBe(2); // 20/7 = 2
		expect(expressQuestionsPerLesson(10)).toBe(2);
		expect(expressQuestionsPerLesson(15)).toBe(1); // calcul mental
		expect(expressQuestionsPerLesson(20)).toBe(1);
		expect(expressQuestionsPerLesson(52)).toBe(1); // conjugaison
		expect(expressQuestionsPerLesson(0)).toBe(0);
	});
	test('total de questions borné autour du plafond', () => {
		for (const n of [1, 4, 6, 7, 10, 15, 20, 52]) {
			const lessons = Array.from({ length: n }, (_, i) => `l${i}`);
			const selected = sampleExpressLessons(lessons);
			const total = selected.length * expressQuestionsPerLesson(n);
			expect(total).toBeLessThanOrEqual(EXPRESS_CAP);
		}
	});
	test('poids : leçon fragile prioritaire, leçon récente dépriorisée', () => {
		expect(expressWeight(null, false)).toBe(3); // jamais vue
		expect(expressWeight(40, false)).toBe(4); // faible
		expect(expressWeight(70, false)).toBe(2); // moyenne
		expect(expressWeight(95, false)).toBe(1); // solide
		expect(expressWeight(40, true)).toBe(2); // faible mais déjà tirée
		expect(expressWeight(95, true)).toBe(1); // plancher à 1
	});
	test('échantillonnage : au plus `cap` leçons, distinctes, issues de l’ensemble', () => {
		const lessons = Array.from({ length: 52 }, (_, i) => `l${i}`);
		for (let run = 0; run < 30; run++) {
			const selected = sampleExpressLessons(lessons);
			expect(selected.length).toBe(EXPRESS_CAP);
			expect(new Set(selected).size).toBe(selected.length); // distinctes
			expect(selected.every((id) => lessons.includes(id))).toBe(true);
		}
	});
	test('pas d’échantillonnage en deçà du plafond : toutes les leçons', () => {
		const lessons = Array.from({ length: 15 }, (_, i) => `l${i}`);
		const selected = sampleExpressLessons(lessons);
		expect(selected.sort()).toEqual(lessons.sort());
	});
});

describe('Impression contextuelle (issue #40)', () => {
	test('fiches multi-matières : couvre maths ET conjugaison, avec page de garde', () => {
		const html = api.buildPrintableDOM({
			title: 'Test',
			lessonIds: ['math-tables-addition', 'fr-conj-etre-present'],
			kind: 'fiches',
		});
		expect(html.balisage.includes('class="page cover')).toBe(true); // garde dès 2 leçons
		expect(html.balisage.includes('ans-text')).toBe(true); // champ texte (conjugaison)
		expect(html.balisage.includes('class="ans ')).toBe(true); // champ numérique (maths)
	});
	test('une seule leçon : pas de page de garde', () => {
		const html = api.buildPrintableDOM({
			title: 'x',
			lessonIds: ['math-doubles'],
			kind: 'fiches',
		});
		expect(html.balisage.includes('class="page cover')).toBe(false);
	});
	test('bilan : grille de bilan, titre repris, multi-matières', () => {
		const html = api.buildPrintableDOM({
			title: 'Bilan test',
			lessonIds: ['fr-conj-aller-futur', 'math-doubles'],
			kind: 'bilan',
			nbQ: 2,
		});
		expect(html.balisage.includes('bilan-grid')).toBe(true);
		expect(html.balisage.includes('Bilan test')).toBe(true);
	});
});

describe('Révision espacée (issue #45)', () => {
	const T0 = 1_700_000_000_000; // instant de référence (ms)
	// Construit un OrthoState avec n mots tous dus (une seule source « orthographe »).
	// `atelierFait: true` depuis #641 : un mot n'entre en rotation qu'à son atelier, et la
	// sélection écarte ceux qui ne l'ont pas fait (critère 16). Un mot « dû » est donc, par
	// construction, un mot découvert — sinon cette fabrique décrirait un état impossible et
	// ces tests ne mesureraient plus rien.
	const motsDus = (n: number): OrthoState => {
		const banque: OrthoState['banque'] = {};
		for (let i = 0; i < n; i++) {
			const id = 'w' + i;
			banque[id] = {
				id,
				mot: 'mot' + i,
				entourage: [],
				atelierFait: true,
				validation: { motCache: false, tuiles: false, dictee: false },
				revision: { palier: 0, prochaineRevision: T0 - 1000 - i, reussites: 0, dernierTest: null },
				origine: 'liste',
			};
		}
		return { banque, listes: [], motIdParForme: {} };
	};
	// Catégories de leçons (hors orthographe) → leurs ids, dans l'ordre du catalogue.
	const catsLecons = (): [string, string[]][] => {
		const m = new Map<string, string[]>();
		for (const l of getAllLessons()) {
			if (l.category === ORTHO_CATEGORY_ID) continue;
			m.set(l.category, [...(m.get(l.category) ?? []), l.id]);
		}
		return [...m.entries()];
	};
	test('entrée en rotation : palier 0, dû dès J+1', () => {
		const e = etatNeuf(T0);
		expect(e.palier).toBe(0);
		expect(e.prochaineRevision).toBe(T0 + REVISION_INTERVALLES[0]);
		expect(estDu(e, T0)).toBe(false); // pas dû tout de suite
		expect(estDu(e, T0 + REVISION_INTERVALLES[0])).toBe(true); // dû dès le lendemain
	});
	test('réussite monte d’un cran ; au sommet, un rendez-vous de contrôle à un an (#689)', () => {
		let e = etatNeuf(T0);
		for (let i = 0; i < PALIER_ACQUIS; i++) e = avancerEtat(e, true, T0);
		expect(e.palier).toBe(PALIER_ACQUIS);
		expect(estAcquis(e)).toBe(true);
		// Depuis #689, le sommet ne sort plus de la rotation : il pose un rendez-vous de
		// contrôle à un an au lieu de `null` (l'ancienne sortie définitive).
		expect(e.prochaineRevision).toBe(T0 + REVISION_CONTROLE_ACQUIS);
		// Mais `estDu` reste réservé aux éléments non acquis (#478) : même très en retard
		// sur ce contrôle, l'élément n'est jamais « dû » par ce prédicat-là.
		expect(estDu(e, T0 + 10 * 365 * 86400000)).toBe(false);
	});
	test('échec recule d’UN cran, jamais sous 0', () => {
		let e = etatNeuf(T0);
		e = avancerEtat(e, true, T0); // palier 1
		e = avancerEtat(e, true, T0); // palier 2
		e = avancerEtat(e, false, T0); // → palier 1
		expect(e.palier).toBe(1);
		const z = avancerEtat(etatNeuf(T0), false, T0); // déjà à 0
		expect(z.palier).toBe(0);
	});
	test('sélection : éléments dus regroupés par catégorie, plafonnés', () => {
		const lessonRevisions = {
			'math-doubles': { palier: 0, prochaineRevision: T0 - 1000, reussites: 0, dernierTest: null },
			'fr-conj-etre-present': {
				palier: 1,
				prochaineRevision: T0 - 5000,
				reussites: 1,
				dernierTest: T0,
			},
			'math-moities': {
				palier: 0,
				prochaineRevision: T0 + 999999,
				reussites: 0,
				dernierTest: null,
			}, // pas dû
		};
		const ortho = { banque: {}, listes: [], motIdParForme: {} };
		expect(countDue(ortho, lessonRevisions, T0)).toBe(2);
		const groups = selectDueGroups(ortho, lessonRevisions, T0);
		const cats = groups.map((g) => g.categoryId);
		expect(cats).toContain('math-calcul-mental');
		expect(cats).toContain('fr-conjugaison');
		// une catégorie n'apparaît qu'une fois (regroupement)
		expect(new Set(cats).size).toBe(cats.length);
		const total = groups.reduce((n, g) => n + g.items.length, 0);
		expect(total).toBe(2);
	});
	test('sélection : plafond respecté', () => {
		const lessonRevisions: Record<string, any> = {};
		for (const l of getAllLessons())
			lessonRevisions[l.id] = {
				palier: 0,
				prochaineRevision: T0 - 1000,
				reussites: 0,
				dernierTest: null,
			};
		const groups = selectDueGroups(
			{ banque: {}, listes: [], motIdParForme: {} },
			lessonRevisions,
			T0,
			5,
		);
		const total = groups.reduce((n, g) => n + g.items.length, 0);
		expect(total).toBe(5);
	});
	test('sélection équilibrée : deux grosses sources se partagent la session', () => {
		const grosse = catsLecons().find(([, ids]) => ids.length >= 6);
		expect(grosse).toBeDefined();
		const [catId, ids] = grosse!;
		const lessonRevisions: Record<string, any> = {};
		ids.slice(0, 6).forEach((id, i) => {
			lessonRevisions[id] = {
				palier: 0,
				prochaineRevision: T0 - 1000 - i,
				reussites: 0,
				dernierTest: null,
			};
		});
		const groups = selectDueGroups(motsDus(8), lessonRevisions, T0, 12);
		const taille = (c: string) => groups.find((g) => g.categoryId === c)?.items.length ?? 0;
		// 12 slots en round-robin entre 2 grosses sources (6 et 8 dus) → 6 / 6
		expect(taille(catId)).toBe(6);
		expect(taille(ORTHO_CATEGORY_ID)).toBe(6);
		expect(taille(catId) + taille(ORTHO_CATEGORY_ID)).toBe(12);
	});
	test('sélection équilibrée : une seule grosse source occupe toute la session', () => {
		const groups = selectDueGroups(motsDus(20), {}, T0, 12);
		expect(groups.length).toBe(1);
		expect(groups[0].categoryId).toBe(ORTHO_CATEGORY_ID);
		expect(groups[0].items.length).toBe(12);
	});
	test('sélection équilibrée : plafond 0 ne renvoie rien', () => {
		const groups = selectDueGroups(motsDus(5), {}, T0, 0);
		expect(groups.reduce((n, g) => n + g.items.length, 0)).toBe(0);
	});
	test('plafond réglé par profil : getRevisionPlafond dimensionne la session (#439)', () => {
		// Intégration accesseur → sélecteur (le câblage réel de la vue Révision).
		// 20 mots dus, une seule source. Sans réglage, la session garde le défaut (12).
		expect(getRevisionPlafond()).toBe(12);
		const parDefaut = selectDueGroups(motsDus(20), {}, T0, getRevisionPlafond());
		expect(parDefaut.reduce((n, g) => n + g.items.length, 0)).toBe(12);
		// L'adulte réduit la charge à 8 → la session suivante ne propose que 8 éléments.
		setPref('revisionPlafond', 8);
		expect(getRevisionPlafond()).toBe(8);
		const reduit = selectDueGroups(motsDus(20), {}, T0, getRevisionPlafond());
		expect(reduit.reduce((n, g) => n + g.items.length, 0)).toBe(8);
	});
	test('anti-famine à petit plafond : 2 petites sources au seuil n’étouffent pas la grosse (#439)', () => {
		// DEUX catégories de leçons dues, EXACTEMENT 4 éléments chacune (= REVISION_SEUIL_SOURCE_VIDABLE
		// → « petites » et vidables), PLUS l'orthographe (20 mots dus = grosse source). Les 2 catégories
		// sont rendues NETTEMENT plus urgentes que l'ortho : sans garde-fou, vider les 2 petites raflait
		// tous les slots à petit plafond et l'orthographe tombait à 0 (le bug corrigé). Invariant : une
		// source due n'est jamais totalement affamée tant que la session a la place de la servir.
		const cats = catsLecons()
			.filter(([, ids]) => ids.length >= 4)
			.slice(0, 2);
		expect(cats.length).toBe(2);
		const lessonRevisions: Record<string, EtatRevision> = {};
		let k = 0;
		for (const [, ids] of cats)
			for (const id of ids.slice(0, 4))
				lessonRevisions[id] = {
					palier: 0,
					prochaineRevision: T0 - 100_000 - k++, // bien plus en retard que le plus urgent des mots
					reussites: 0,
					dernierTest: null,
				};
		// Palier 6 = cas de repro exact ; palier 8 = autre nouveau petit palier — même invariant.
		for (const plafond of [6, 8]) {
			const groups = selectDueGroups(motsDus(20), lessonRevisions, T0, plafond);
			expect(groups.reduce((n, g) => n + g.items.length, 0)).toBe(plafond); // plafond respecté
			const ortho = groups.find((g) => g.categoryId === ORTHO_CATEGORY_ID)?.items.length ?? 0;
			expect(ortho).toBeGreaterThanOrEqual(1); // la grosse source n'est pas affamée
		}
	});
	test('sélection équilibrée : le plafond coupe au milieu de la phase de vidage', () => {
		const cats = catsLecons()
			.filter(([, ids]) => ids.length >= 3)
			.slice(0, 2);
		expect(cats.length).toBe(2);
		const lessonRevisions: Record<string, any> = {};
		let k = 0;
		for (const [, ids] of cats)
			for (const id of ids.slice(0, 3))
				lessonRevisions[id] = {
					palier: 0,
					prochaineRevision: T0 - 1000 - k++,
					reussites: 0,
					dernierTest: null,
				};
		// 2 petites sources de 3, plafond 4 : la 1re est vidée (3), la 2e coupée à 1.
		const groups = selectDueGroups(
			{ banque: {}, listes: [], motIdParForme: {} },
			lessonRevisions,
			T0,
			4,
		);
		expect(groups.reduce((n, g) => n + g.items.length, 0)).toBe(4);
		const tailles = groups.map((g) => g.items.length).sort((a, b) => b - a);
		expect(tailles).toEqual([3, 1]);
	});
	test('sélection équilibrée : une petite source est vidée, la grosse remplit le reste', () => {
		const petite = catsLecons().find(([, ids]) => ids.length >= 4);
		expect(petite).toBeDefined();
		const [catId, ids] = petite!;
		const lessonRevisions: Record<string, any> = {};
		ids.slice(0, 4).forEach((id, i) => {
			lessonRevisions[id] = {
				palier: 0,
				prochaineRevision: T0 - 1000 - i,
				reussites: 0,
				dernierTest: null,
			};
		});
		const groups = selectDueGroups(motsDus(15), lessonRevisions, T0, 12);
		const taille = (c: string) => groups.find((g) => g.categoryId === c)?.items.length ?? 0;
		expect(taille(catId)).toBe(4); // petite source (≤ 4) vidée d'un jet
		expect(taille(ORTHO_CATEGORY_ID)).toBe(8); // grosse source : les 8 slots restants
	});
	test('sélection équilibrée : vidage plafonné à 2 sources, pas de famine', () => {
		const petites = catsLecons()
			.filter(([, ids]) => ids.length >= 2)
			.slice(0, 3);
		expect(petites.length).toBe(3);
		const lessonRevisions: Record<string, any> = {};
		let k = 0;
		for (const [, ids] of petites)
			for (const id of ids.slice(0, 2))
				lessonRevisions[id] = {
					palier: 0,
					prochaineRevision: T0 - 1000 - k++,
					reussites: 0,
					dernierTest: null,
				};
		// 3 petites sources pleines (2 chacune = 6 = plafond) : sans le plafond de vidage,
		// l'orthographe tomberait à 0. Avec le plafond (≤ 2 vidages), elle reste servie.
		const groups = selectDueGroups(motsDus(10), lessonRevisions, T0, 6);
		expect(groups.reduce((n, g) => n + g.items.length, 0)).toBe(6);
		expect(
			groups.find((g) => g.categoryId === ORTHO_CATEGORY_ID)?.items.length ?? 0,
		).toBeGreaterThanOrEqual(1);
	});
	test('prochaineEcheance : re-test À VENIR le plus proche, ignore dus et acquis', () => {
		const lessonRevisions = {
			'math-doubles': { palier: 0, prochaineRevision: T0 - 1000, reussites: 0, dernierTest: null }, // dû → ignoré
			'math-moities': { palier: 1, prochaineRevision: T0 + 5000, reussites: 1, dernierTest: T0 },
			'fr-conj-etre-present': {
				palier: 2,
				prochaineRevision: T0 + 2000,
				reussites: 2,
				dernierTest: T0,
			}, // le plus proche
			'math-tables-addition': {
				palier: PALIER_ACQUIS,
				prochaineRevision: null,
				reussites: 6,
				dernierTest: T0,
			}, // acquis → ignoré
		};
		const ortho = { banque: {}, listes: [], motIdParForme: {} };
		expect(prochaineEcheance(ortho, lessonRevisions, T0)).toBe(T0 + 2000);
	});
	test('prochaineEcheance : null si rien n’est programmé', () => {
		const vide = { banque: {}, listes: [], motIdParForme: {} };
		expect(prochaineEcheance(vide, {}, T0)).toBe(null);
	});
	test('aDesRevisions : true dès qu’un élément connu est suivi, false sinon', () => {
		const ortho = { banque: {}, listes: [], motIdParForme: {} };
		expect(aDesRevisions(ortho, {})).toBe(false);
		expect(aDesRevisions(ortho, { 'math-doubles': etatNeuf(T0) })).toBe(true);
	});

	/* ---------- Ce que la carte Révision ANNONCE à l'enfant (#478) ----------
	   Spéc : au-delà d'une séance, on annonce l'effort du jour (le plafond) et on
	   signale le plafonnement ; sinon on annonce le stock réel, non plafonné. Les
	   attendus sont recalculés ici depuis cette phrase (n = min(dus, plafond),
	   plafonné SSI dus > plafond) et jamais repris de l'implémentation. */
	describe('effortRevisionAffiche : compteur de la carte Révision (#478)', () => {
		test('rien à réviser → 0 annoncé, non plafonné', () => {
			expect(effortRevisionAffiche(0, REVISION_PLAFOND)).toEqual({ n: 0, plafonne: false });
			expect(effortRevisionAffiche(0, REVISION_PLAFOND_MIN)).toEqual({ n: 0, plafonne: false });
		});
		test('dette qui tient dans une séance → le stock réel, sans mention de plafond', () => {
			expect(effortRevisionAffiche(1, 12)).toEqual({ n: 1, plafonne: false });
			expect(effortRevisionAffiche(11, 12)).toEqual({ n: 11, plafonne: false });
		});
		test('bord : dus EXACTEMENT égal au plafond → affichage historique, non plafonné', () => {
			// La séance proposera bien les 12 : rien n'est tronqué, donc rien à signaler.
			expect(effortRevisionAffiche(12, 12)).toEqual({ n: 12, plafonne: false });
		});
		test('bord : un seul élément de trop → on bascule sur le plafond, signalé', () => {
			expect(effortRevisionAffiche(13, 12)).toEqual({ n: 12, plafonne: true });
		});
		test('déclaration « vu en classe » en masse : jamais de compteur à trois chiffres', () => {
			for (const plafond of REVISION_PLAFOND_CHOIX) {
				const a = effortRevisionAffiche(137, plafond);
				expect(a).toEqual({ n: plafond, plafonne: true });
				expect(a.n).toBeLessThan(100); // l'enfant ne voit jamais le stock brut
			}
		});
		test('plafonds extrêmes du réglage (#439) : bornes basse et haute', () => {
			const bas = REVISION_PLAFOND_CHOIX[0];
			const haut = REVISION_PLAFOND_CHOIX[REVISION_PLAFOND_CHOIX.length - 1];
			expect([bas, haut]).toEqual([REVISION_PLAFOND_MIN, REVISION_PLAFOND_MAX]);
			expect(effortRevisionAffiche(bas, bas)).toEqual({ n: bas, plafonne: false });
			expect(effortRevisionAffiche(bas + 1, bas)).toEqual({ n: bas, plafonne: true });
			expect(effortRevisionAffiche(haut - 1, haut)).toEqual({ n: haut - 1, plafonne: false });
			expect(effortRevisionAffiche(haut + 1, haut)).toEqual({ n: haut, plafonne: true });
		});
		test('balayage : n = min(dus, plafond), plafonné SSI la dette dépasse la séance', () => {
			for (const plafond of REVISION_PLAFOND_CHOIX) {
				for (let dus = 0; dus <= 40; dus++) {
					expect(effortRevisionAffiche(dus, plafond), `dus=${dus} plafond=${plafond}`).toEqual({
						n: Math.min(dus, plafond),
						plafonne: dus > plafond,
					});
				}
			}
		});
		/* L'invariant qui JUSTIFIE la fonction : le nombre annoncé doit être exactement
		   celui que la séance proposera pour le même plafond — sinon la carte ment
		   (« 12 à réviser » puis 9 questions, ou l'inverse). */
		test('INVARIANT : la valeur annoncée = ce que selectDueGroups propose vraiment', () => {
			// Deux catégories de leçons dues (sources « petites ») pour un cas mixte.
			const deuxCategories = (): Record<string, EtatRevision> => {
				const out: Record<string, EtatRevision> = {};
				let k = 0;
				for (const [, ids] of catsLecons()
					.filter(([, i]) => i.length >= 4)
					.slice(0, 2))
					for (const id of ids.slice(0, 4))
						out[id] = {
							palier: 0,
							prochaineRevision: T0 - 2000 - k++,
							reussites: 0,
							dernierTest: null,
						};
				return out;
			};
			// Dette massive : tout le catalogue dû le même jour (cas « tout déclarer »).
			const toutLeCatalogue = (): Record<string, EtatRevision> => {
				const out: Record<string, EtatRevision> = {};
				let k = 0;
				for (const l of getAllLessons())
					out[l.id] = {
						palier: 0,
						prochaineRevision: T0 - 1000 - k++,
						reussites: 0,
						dernierTest: null,
					};
				return out;
			};
			const scenarios: [string, OrthoState, Record<string, EtatRevision>][] = [
				['rien de dû', motsDus(0), {}],
				['3 mots', motsDus(3), {}],
				['20 mots (une grosse source)', motsDus(20), {}],
				['mots + 2 catégories', motsDus(8), deuxCategories()],
				['2 catégories seules', motsDus(0), deuxCategories()],
				['dette massive', motsDus(30), toutLeCatalogue()],
			];
			const regimes = new Set<boolean>();
			let dusMax = 0;
			for (const [nom, ortho, lecons] of scenarios) {
				const dus = countDue(ortho, lecons, T0);
				dusMax = Math.max(dusMax, dus);
				for (const plafond of [0, ...REVISION_PLAFOND_CHOIX]) {
					const annonce = effortRevisionAffiche(dus, plafond);
					const proposes = selectDueGroups(ortho, lecons, T0, plafond).reduce(
						(n, g) => n + g.items.length,
						0,
					);
					expect(annonce.n, `${nom} / plafond ${plafond}`).toBe(proposes);
					// Plafonné = il reste de la dette après la séance.
					expect(annonce.plafonne, `${nom} / plafond ${plafond}`).toBe(dus > proposes);
					regimes.add(annonce.plafonne);
				}
			}
			// Anti-test-vide : les deux régimes ont bien été rencontrés, dont une dette
			// à trois chiffres (le cas qui a motivé la fonction).
			expect([...regimes].sort()).toEqual([false, true]);
			expect(dusMax).toBeGreaterThan(99);
		});
	});
});

describe('Reprise vers la révision espacée (#45)', () => {
	const NOW = 1_700_000_000_000;
	// Un mot « pré-fonctionnalité » : présent en banque, sans état de révision. Il a été
	// travaillé avant l'arrivée de la révision espacée, donc découvert (`atelierFait`) —
	// depuis #641, c'est ce qui l'autorise à revenir en révision (critère 16).
	function orthoSansRevision(): OrthoState {
		return {
			banque: {
				w1: { id: 'w1', mot: 'caillou', atelierFait: true, revision: undefined as any } as any,
			},
			listes: [],
			motIdParForme: { caillou: 'w1' },
		};
	}

	test('backfillMotRevisions : mot sans état → dû dès aujourd’hui (daté J-1)', () => {
		const state = orthoSansRevision();
		expect(backfillMotRevisions(state, NOW - JOUR)).toBe(true);
		expect(estDu(state.banque.w1.revision, NOW)).toBe(true);
		// Idempotent : un 2e passage ne change plus rien.
		expect(backfillMotRevisions(state, NOW - JOUR)).toBe(false);
	});

	test('backfillLessonRevisions : leçon déjà notée mais hors rotation → due (J-1)', () => {
		api.recordLessonStats({ 'math-doubles': { ok: 8, total: 10 } });
		// recordLessonStats l'a entrée à J+1 (pas due) ; on simule l'absence d'état SR.
		api.lsSet('ludaskia_lessonRevision', {});
		backfillLessonRevisions(NOW - JOUR);
		const rev = loadLessonRevisions();
		expect(estDu(rev['math-doubles'], NOW)).toBe(true);
		// Idempotent : on ne réécrase pas une leçon déjà en rotation.
		const snapshot = JSON.stringify(rev);
		backfillLessonRevisions(NOW - JOUR);
		expect(JSON.stringify(loadLessonRevisions())).toBe(snapshot);
	});

	test('migrateRevisions : leçons notées + mots en banque deviennent dus', () => {
		api.recordLessonStats({ 'math-doubles': { ok: 8, total: 10 } });
		api.lsSet('ludaskia_lessonRevision', {}); // état d'avant la fonctionnalité
		saveOrtho(orthoSansRevision());
		migrateRevisions(NOW);
		expect(countDue(loadOrtho(), loadLessonRevisions(), NOW)).toBe(2);
	});
});

describe('Profils', () => {
	test('profil par défaut créé au 1er lancement (avec UUID)', () => {
		const m = api.loadProfilesMeta()!;
		expect(m.list.length).toBe(1);
		expect(m.active).toBe(m.list[0].uuid);
		expect(!!m.list[0].uuid).toBe(true);
		expect(api.activeProfile().name).toBe('Profil 1');
	});
	test('progression isolée par profil', () => {
		const p1 = api.activeProfile().uuid;
		api.recordRun('sprint', 5, 5, 300000); // profil par défaut
		const tom = api.addProfile('Tom', '🦊'); // bascule sur Tom (vierge)
		expect(api.loadRuns('sprint').length).toBe(0);
		api.recordRun('sprint', 3, 3, 300000);
		expect(api.loadRuns('sprint').length).toBe(1);
		api.setActiveProfile(p1); // retour au défaut
		expect(api.loadRuns('sprint').length).toBe(1); // intact
		api.setActiveProfile(tom.uuid);
		expect(api.loadRuns('sprint').length).toBe(1);
	}); // Tom intact aussi
	test('updatedAt bumpé à l’écriture de données', () => {
		api.recordRun('sprint', 1, 1, 300000);
		expect(Number.isFinite(api.activeProfile().updatedAt)).toBe(true);
	});
	test('réinitialiser un profil efface sa progression', () => {
		api.recordRun('express', 40, 45, 400000);
		const ids3 = getAllLessons()
			.slice(0, 3)
			.map((l) => l.id);
		for (const id of ids3) api.recordLessonResult(id, true);
		api.resetProfile(api.activeProfile().uuid);
		expect(api.loadRuns('express').length).toBe(0);
		expect(api.starsEarned()).toBe(0);
	});
	test('setProfileEmoji : choix direct d’un avatar valide, ignore l’inconnu (#32)', () => {
		const u = api.activeProfile().uuid;
		const cible = api.PROFILE_EMOJIS.find((e) => e !== api.activeProfile().emoji)!;
		api.setProfileEmoji(u, cible);
		expect(api.activeProfile().emoji).toBe(cible);
		// Émoji hors catalogue → no-op (l'avatar reste inchangé).
		api.setProfileEmoji(u, '💥');
		expect(api.activeProfile().emoji).toBe(cible);
	});
	test('supprimer un profil (mais pas le dernier)', () => {
		const tom = api.addProfile('Tom');
		expect(api.listProfiles().length).toBe(2);
		expect(api.deleteProfile(tom.uuid)).toBe(true);
		expect(api.listProfiles().length).toBe(1);
		expect(api.deleteProfile(api.activeProfile().uuid)).toBe(false);
	}); // on garde au moins un profil
});

describe('Sauvegarde (export / import par profil)', () => {
	const BK = (ps: any) => ({ app: 'ludaskia', version: 2, profiles: ps });
	test('exporter un profil', () => {
		const u = api.activeProfile().uuid;
		api.recordRun('sprint', 5, 5, 300000);
		const payload = api.exportProfiles([u])!;
		expect(payload.profiles.length).toBe(1);
		expect(payload.profiles[0].uuid).toBe(u);
		expect(Object.keys(payload.profiles[0].data).some((k) => k.includes('runs_sprint'))).toBe(true);
	});
	test('importer un profil inconnu → ajouté', () => {
		const before = api.listProfiles().length;
		const res = api.importProfiles(
			BK([
				{
					uuid: 'X',
					name: 'Lou',
					emoji: '🦄',
					updatedAt: 1000,
					data: { ludaskia_runs_sprint: JSON.stringify([{ ts: 1, ok: 3, count: 3, ms: 300000 }]) },
				},
			]),
		);
		expect(res!.added).toBe(1);
		expect(api.listProfiles().length).toBe(before + 1);
		api.setActiveProfile('X');
		expect(api.loadRuns('sprint').length).toBe(1);
	});
	test('import : écrase si plus récent, ignore si plus ancien (par UUID)', () => {
		api.importProfiles(
			BK([
				{
					uuid: 'X',
					name: 'Lou',
					emoji: '🦄',
					updatedAt: 1000,
					data: { ludaskia_stars: JSON.stringify({ 'math-tables-addition': 1 }) },
				},
			]),
		);
		let res = api.importProfiles(
			BK([
				{
					uuid: 'X',
					name: 'Vieux',
					updatedAt: 500,
					data: {
						ludaskia_stars: JSON.stringify({
							'math-tables-addition': 1,
							'math-complements': 1,
							'math-doubles': 1,
						}),
					},
				},
			]),
		);
		expect(res!.skipped).toBe(1);
		api.setActiveProfile('X');
		expect(api.starsEarned()).toBe(1); // inchangé (local plus récent)
		res = api.importProfiles(
			BK([
				{
					uuid: 'X',
					name: 'Neuf',
					updatedAt: 2000,
					data: {
						ludaskia_stars: JSON.stringify({
							'math-tables-addition': 1,
							'math-complements': 1,
							'math-doubles': 1,
						}),
					},
				},
			]),
		);
		expect(res!.updated).toBe(1);
		api.setActiveProfile('X');
		expect(api.starsEarned()).toBe(3);
	}); // écrasé
	test('importProfiles rejette un format invalide', () => {
		expect(!api.importProfiles(null)).toBe(true);
		expect(!api.importProfiles({ app: 'autre' })).toBe(true);
		expect(!api.importProfiles({ app: 'ludaskia' })).toBe(true);
	});
});

describe("Reprise d'exercice en cours (#63)", () => {
	// Fabrique un instantané de GRILLE minimal valide (la nature « runner », ajoutée
	// par #498, et la relecture des instantanés hérités sont couvertes à part dans
	// tests/reprise-runner.test.ts).
	function snap(over: Partial<ResumeGrille> = {}): ResumeGrille {
		return {
			kind: 'grille',
			key: 'lecon-x',
			version: RESUME_VERSION,
			savedAt: 1000,
			mode: 'lecon',
			label: 'Leçon X',
			icon: '📖',
			categoryId: null,
			relaunch: { type: 'lecon', lessonId: 'x' },
			sheetsHTML: '<div></div>',
			items: {},
			answers: {},
			activeId: null,
			elapsedMs: 5000,
			total: 10,
			answered: 4,
			...over,
		};
	}

	test("clés stables par identité d'exercice", () => {
		expect(leconKey('math-doubles')).toBe('lecon-math-doubles');
		expect(bilanCategoryKey('express', 'math-calc')).toBe('bilan-express-math-calc');
		expect(bilanCategoryKey('complet', 'math-calc')).toBe('bilan-complet-math-calc');
		expect(bilanCustomKey()).toBe('bilan-custom');
		expect(bilanCustomKey('math-calc')).toBe('bilan-custom-math-calc');
	});

	test('upsert + load : aller-retour', () => {
		upsertResume(snap({ savedAt: 2000 }));
		const list = loadResumes(3000);
		expect(list.length).toBe(1);
		expect(list[0].label).toBe('Leçon X');
		expect(getResume('lecon-x', 3000)!.answered).toBe(4);
		expect(hasResume('lecon-x', 3000)).toBe(true);
		expect(hasResume('absent', 3000)).toBe(false);
	});

	test('une reprise par clé : relancer écrase', () => {
		upsertResume(snap({ savedAt: 1000, answered: 2 }));
		upsertResume(snap({ savedAt: 2000, answered: 7 }));
		const list = loadResumes(3000);
		expect(list.length).toBe(1);
		expect(list[0].answered).toBe(7);
	});

	test('plusieurs clés coexistent, triées par date décroissante', () => {
		upsertResume(snap({ key: 'a', savedAt: 1000 }));
		upsertResume(snap({ key: 'b', savedAt: 3000 }));
		upsertResume(snap({ key: 'c', savedAt: 2000 }));
		expect(loadResumes(4000).map((s) => s.key)).toEqual(['b', 'c', 'a']);
	});

	test('expiration silencieuse au-delà du TTL', () => {
		upsertResume(snap({ key: 'old', savedAt: 1000 }));
		upsertResume(snap({ key: 'new', savedAt: 1000 + RESUME_TTL_MS }));
		// « maintenant » = old + TTL + 1 → old a expiré, new tout juste vivant.
		const now = 1000 + RESUME_TTL_MS + 1;
		const list = loadResumes(now);
		expect(list.map((s) => s.key)).toEqual(['new']);
		// La purge a réécrit le stockage (old retiré pour de bon).
		expect(api.lsGet(RESUME_KEY, []).length).toBe(1);
	});

	test('plafond de stockage respecté (les plus récents gardés)', () => {
		for (let i = 0; i < RESUME_MAX_STORED + 5; i++) {
			upsertResume(snap({ key: 'k' + i, savedAt: 1000 + i }));
		}
		const list = loadResumes(1000 + RESUME_MAX_STORED + 10);
		expect(list.length).toBe(RESUME_MAX_STORED);
		expect(list[0].key).toBe('k' + (RESUME_MAX_STORED + 4)); // le plus récent
	});

	test('removeResume retire une clé, clearResumes vide tout', () => {
		upsertResume(snap({ key: 'a', savedAt: 1000 }));
		upsertResume(snap({ key: 'b', savedAt: 2000 }));
		removeResume('a');
		expect(loadResumes(3000).map((s) => s.key)).toEqual(['b']);
		clearResumes();
		expect(loadResumes(3000).length).toBe(0);
	});

	test("entrées invalides ou d'une autre version ignorées proprement", () => {
		api.lsSet(RESUME_KEY, [
			snap({ key: 'ok', savedAt: 2000 }),
			{ ...snap({ key: 'oldver' }), version: 999 }, // mauvaise version
			{ key: 'broken' }, // structure incomplète
			null,
		]);
		const list = loadResumes(3000);
		expect(list.map((s) => s.key)).toEqual(['ok']);
	});

	test("isolation par profil : une reprise ne fuit pas d'un profil à l'autre", () => {
		upsertResume(snap({ key: 'a', savedAt: 1000 }));
		const autre = api.addProfile('Autre');
		api.setActiveProfile(autre.uuid);
		expect(loadResumes(3000).length).toBe(0);
	});
});

describe('vocabulaire — ordre alphabétique (#108)', () => {
	const ID_NIV1 = 'fr-vocab-alpha-initiale';
	const ID_NIV2 = 'fr-vocab-alpha-deuxieme';

	test('trierAlpha : tri français, gère les accents', () => {
		expect(trierAlpha(['banane', 'arbre', 'école', 'avion'])).toEqual([
			'arbre',
			'avion',
			'banane',
			'école',
		]);
		// é se classe avec e (entre « danse » et « fleur »), pas après z.
		expect(trierAlpha(['fleur', 'école', 'danse'])).toEqual(['danse', 'école', 'fleur']);
	});

	test('génération : suite mélangée valide, ordre = tri calculé (jamais figé)', () => {
		for (const def of VOCAB_LESSONS) {
			for (let i = 0; i < 60; i++) {
				const ex = def.exerciseType.generate({ mode: 'tuiles' });
				expect(ex.type).toBe('tuilesOrdre');
				if (ex.type !== 'tuilesOrdre') continue;
				// 4 à 5 mots, tous distincts.
				expect(ex.ordre.length).toBeGreaterThanOrEqual(4);
				expect(ex.ordre.length).toBeLessThanOrEqual(5);
				expect(new Set(ex.ordre).size).toBe(ex.ordre.length);
				// `ordre` est exactement le tri alphabétique des tuiles (correction calculée).
				expect(ex.ordre).toEqual(trierAlpha(ex.tuiles));
				// `tuiles` est une permutation de `ordre`…
				expect([...ex.tuiles].sort()).toEqual([...ex.ordre].sort());
				// …et n'est PAS déjà rangée (sinon exercice sans intérêt).
				expect(ex.tuiles).not.toEqual(ex.ordre);
			}
		}
	});

	test('niveau 1 : initiales toutes différentes', () => {
		const def = VOCAB_LESSONS.find((l) => l.id === ID_NIV1)!;
		for (let i = 0; i < 60; i++) {
			const ex = def.exerciseType.generate({ mode: 'tuiles' });
			if (ex.type !== 'tuilesOrdre') continue;
			const initiales = ex.ordre.map((m) => m[0]);
			expect(new Set(initiales).size).toBe(initiales.length);
		}
	});

	test('niveau 2 : même initiale, deuxièmes lettres distinctes', () => {
		const def = VOCAB_LESSONS.find((l) => l.id === ID_NIV2)!;
		for (let i = 0; i < 60; i++) {
			const ex = def.exerciseType.generate({ mode: 'tuiles' });
			if (ex.type !== 'tuilesOrdre') continue;
			const initiales = new Set(ex.ordre.map((m) => m[0]));
			expect(initiales.size).toBe(1); // tous la même 1re lettre
			const deuxiemes = ex.ordre.map((m) => m[1]);
			expect(new Set(deuxiemes).size).toBe(deuxiemes.length); // 2e lettre discriminante
		}
	});

	test('check() : accepte la suite écrite (espaces ou virgules), rejette le désordre', () => {
		const def = VOCAB_LESSONS.find((l) => l.id === ID_NIV1)!;
		const ex = def.exerciseType.generate({ mode: 'tuiles' });
		if (ex.type !== 'tuilesOrdre') throw new Error('type inattendu');
		expect(def.exerciseType.check(ex, ex.ordre.join(' '))).toBe(true);
		expect(def.exerciseType.check(ex, ex.ordre.join(', '))).toBe(true);
		expect(def.exerciseType.check(ex, ex.ordre.join('  '))).toBe(true); // espaces multiples
		expect(def.exerciseType.check(ex, [...ex.ordre].reverse().join(' '))).toBe(false);
	});

	test('genLessonItem : repli texte rangé pour fiche/bilan/révision', () => {
		const lesson = getLessonById(ID_NIV1)!;
		expect(isOrderingLesson(lesson)).toBe(true);
		const it = genLessonItem(lesson);
		expect(it.kind).toBe('text');
		expect(it.text).toContain('@'); // emplacement du champ
		// La bonne réponse est la suite rangée ; checkItemAnswer la valide.
		expect(checkItemAnswer(it, String(it.answer))).toBe(true);
		expect(checkItemAnswer(it, 'zzz nimporte quoi')).toBe(false);
	});

	test('isOrderingLesson : vrai pour le rangement, faux pour les autres', () => {
		expect(isOrderingLesson(getLessonById(ID_NIV2)!)).toBe(true);
		expect(isOrderingLesson(getLessonById('math-tables-addition')!)).toBe(false);
		expect(isOrderingLesson(getLessonById('fr-conj-etre-present')!)).toBe(false);
	});
});

describe('orthographe — accords pluriel/féminin (#109)', () => {
	const reg = ACCORD_LESSONS.find((l) => l.id === 'fr-accords-reguliers')!;
	const irr = ACCORD_LESSONS.find((l) => l.id === 'fr-accords-irreguliers')!;

	test('transfosDisponibles : écarte les transformations triviales (source = cible)', () => {
		// « gris » au pluriel reste « gris » → aucune transformation de nombre.
		expect(transfosDisponibles({ mascSing: 'gris', mascPlur: 'gris' })).toEqual([]);
		const t = transfosDisponibles({
			mascSing: 'grand',
			femSing: 'grande',
			mascPlur: 'grands',
			femPlur: 'grandes',
		});
		expect(t.length).toBe(4); // 2 pluriels + 2 féminins
		expect(t.every((x) => x.source !== x.answer)).toBe(true);
	});

	test('saisie : toujours du texte, formes courtes uniquement', () => {
		for (const lesson of [reg, irr]) {
			for (let i = 0; i < 200; i++) {
				const ex = lesson.exerciseType.generate({ mode: 'saisie' });
				expect(ex.type).toBe('text');
				if (ex.type === 'text') expect(ex.answer.length).toBeLessThanOrEqual(9);
			}
		}
	});

	test('QCM : 4 propositions distinctes dont la bonne réponse', () => {
		for (const lesson of [reg, irr]) {
			for (let i = 0; i < 200; i++) {
				const ex = lesson.exerciseType.generate({ mode: 'qcm' });
				expect(ex.type).toBe('qcm');
				if (ex.type === 'qcm') {
					expect(ex.choices.length).toBe(4);
					expect(new Set(ex.choices).size).toBe(4); // pas de doublon
					expect(ex.choices).toContain(ex.answer);
				}
			}
		}
	});

	test('repli QCM : une forme longue n’apparaît qu’en QCM, jamais en saisie', () => {
		let vueLongueEnQcm = false;
		for (let i = 0; i < 300; i++) {
			const s = irr.exerciseType.generate({ mode: 'saisie' });
			if (s.type === 'text') expect(s.answer.length).toBeLessThanOrEqual(9);
			const q = irr.exerciseType.generate({ mode: 'qcm' });
			if (q.type === 'qcm' && q.answer.length > 9) vueLongueEnQcm = true;
		}
		expect(vueLongueEnQcm).toBe(true);
	});

	test('catalogue : leçons d’accords en Orthographe, rubrique « Les accords »', () => {
		const lesson = getLessonById('fr-accords-reguliers')!;
		expect(lesson.category).toBe('fr-orthographe');
		expect(lesson.rubrique).toBe('Les accords');
		const ortho = getLessonsByCategory('fr-orthographe').map((l) => l.id);
		expect(ortho).toContain('fr-accords-reguliers');
		expect(ortho).toContain('fr-accords-irreguliers');
	});

	test('rubriques : la conjugaison est étiquetée par temps (+ QCM méta CM1)', () => {
		const conj = getLessonsByCategory('fr-conjugaison');
		expect(conj.every((l) => !!l.rubrique)).toBe(true);
		// Les leçons verbe×temps sont rangées par temps ; les 3 QCM méta CM1 (#239)
		// forment une rubrique « Reconnaître les verbes », que rejoignent les marques du verbe
		// (#759) ; les trois leçons de radical (#759) ont la leur, « Le radical qui change ».
		expect(new Set(conj.map((l) => l.rubrique))).toEqual(
			new Set([
				'Présent',
				'Futur',
				'Imparfait',
				'Passé composé',
				'Reconnaître les verbes',
				'Le radical qui change',
			]),
		);
	});
});

describe('orthographe — homophones grammaticaux (#110)', () => {
	test('banques : chaque paire bien formée et fournie (≈100, ≥ 30 mini)', () => {
		expect(HOMOPHONE_PAIRS.map((p) => p.id)).toEqual([
			'fr-homophones-a',
			'fr-homophones-et',
			'fr-homophones-on',
			'fr-homophones-son',
			'fr-homophones-ou',
		]);
		for (const p of HOMOPHONE_PAIRS) {
			// Volume : cible 100/paire, minimum 30 (critère d'acceptation).
			const total = p.phrasesA.length + p.phrasesB.length;
			expect(total, p.id).toBeGreaterThanOrEqual(30);
			expect(total, p.id).toBeGreaterThanOrEqual(90); // on vise la centaine
			expect(p.explication.length).toBeGreaterThan(10);
			// Chaque phrase : exactement un trou `@`, jamais en tête (majuscule).
			for (const phrase of [...p.phrasesA, ...p.phrasesB]) {
				expect(phrase.split('@').length - 1, phrase).toBe(1);
				expect(phrase.trim().startsWith('@'), phrase).toBe(false);
			}
			// Pas de doublon de phrase au sein de la paire.
			const all = [...p.phrasesA, ...p.phrasesB];
			expect(new Set(all).size, p.id).toBe(all.length);
		}
	});

	test('génération : QCM à 2 options (les 2 graphies), bonne réponse + explication', () => {
		for (const lesson of HOMOPHONE_LESSONS) {
			for (let i = 0; i < 60; i++) {
				const ex = lesson.exerciseType.generate({ mode: 'qcm' });
				expect(ex.type).toBe('qcm');
				if (ex.type !== 'qcm') continue;
				const paire = HOMOPHONE_PAIRS.find((p) => p.label === lesson.label)!;
				// Exactement les deux graphies de la paire, jamais une forme fautive.
				expect([...ex.choices].sort()).toEqual([...paire.options].sort());
				expect(paire.options).toContain(ex.answer);
				expect(ex.explication).toBe(paire.explication);
				expect(ex.question).toContain('@');
			}
		}
	});

	test('catalogue : 5 leçons d’homophones en Orthographe, rubrique « Les homophones »', () => {
		const ids = HOMOPHONE_LESSONS.map((l) => l.id);
		for (const id of ids) {
			const lesson = getLessonById(id)!;
			expect(lesson.category).toBe('fr-orthographe');
			expect(lesson.rubrique).toBe('Les homophones');
		}
		expect(ids).toHaveLength(5);
	});
});

describe('orthographe — m devant m, b, p (#111)', () => {
	const APRES = (mot: string) => mot[mot.indexOf('@') + 1]; // lettre juste après le trou

	test('banque : items bien formés, trou au bon endroit selon le type', () => {
		expect(MBP_BANK.length).toBeGreaterThan(40);
		for (const it of MBP_BANK) {
			// Exactement un trou, jamais en tête.
			expect(it.mot.split('@').length - 1, it.mot).toBe(1);
			expect(it.mot.startsWith('@'), it.mot).toBe(false);
			expect(['m', 'n']).toContain(it.reponse);
			const apres = APRES(it.mot);
			if (it.type === 'regle') {
				// Devant m, b, p → réponse « m ».
				expect(['m', 'b', 'p'], it.mot).toContain(apres);
				expect(it.reponse).toBe('m');
			} else if (it.type === 'contre') {
				// La lettre suivante n'est PAS m, b, p → réponse « n ».
				expect(['m', 'b', 'p'].includes(apres), it.mot).toBe(false);
				expect(it.reponse).toBe('n');
			} else {
				// Exception : « n » malgré b/m derrière.
				expect(['m', 'b'], it.mot).toContain(apres);
				expect(it.reponse).toBe('n');
			}
		}
	});

	test('banque : pas de doublon, pas de majuscule (noms propres exclus)', () => {
		const complets = MBP_BANK.map(motComplet);
		expect(new Set(complets).size).toBe(complets.length); // aucun doublon
		for (const mot of complets) {
			expect(/\p{Lu}/u.test(mot), mot).toBe(false); // aucune majuscule
			expect(/mment$/.test(mot), mot).toBe(false); // adverbes en -mment écartés
		}
	});

	test('tirage pondéré : déterministe, et exceptions sur-pondérées', () => {
		// r = 0 → 1er item ; r → 1 → dernier item.
		expect(tiragePondere(MBP_BANK, 0)).toBe(MBP_BANK[0]);
		expect(tiragePondere(MBP_BANK, 0.999999)).toBe(MBP_BANK[MBP_BANK.length - 1]);
		// Une exception pèse plus qu'un mot ordinaire.
		const exc = MBP_BANK.find((i) => i.type === 'exception')!;
		const reg = MBP_BANK.find((i) => i.type === 'regle')!;
		expect(poidsDe(exc)).toBeGreaterThan(poidsDe(reg));
		// Part des exceptions dans le tirage : régulièrement présentes, sans dominer.
		const total = MBP_BANK.reduce((s, it) => s + poidsDe(it), 0);
		const poidsExc = MBP_BANK.filter((i) => i.type === 'exception').reduce(
			(s, it) => s + poidsDe(it),
			0,
		);
		const part = poidsExc / total;
		expect(part).toBeGreaterThanOrEqual(0.08);
		expect(part).toBeLessThanOrEqual(0.15);
	});

	test('génération : QCM « m ou n ? » + explication, bonne réponse présente', () => {
		const type = MBP_LESSONS[0].exerciseType;
		for (let i = 0; i < 80; i++) {
			const ex = type.generate({ mode: 'qcm' });
			expect(ex.type).toBe('qcm');
			if (ex.type !== 'qcm') continue;
			expect([...ex.choices].sort()).toEqual(['m', 'n']);
			expect(['m', 'n']).toContain(ex.answer);
			expect(ex.question).toContain('@');
			expect((ex.explication ?? '').length).toBeGreaterThan(10);
		}
	});

	test('catalogue : leçon m/b/p en Orthographe, rubrique « Les règles »', () => {
		const lesson = getLessonById('fr-mbp')!;
		expect(lesson.category).toBe('fr-orthographe');
		expect(lesson.rubrique).toBe('Les règles');
	});
});

describe('vocabulaire — sens propre / sens figuré (#112)', () => {
	test('banque : groupes bien formés, mot présent dans la phrase, équilibre propre/figuré', () => {
		let nbPropre = 0,
			nbFigure = 0;
		for (const g of GROUPES_SENS) {
			// 3 options distinctes et non vides.
			const opts = [g.propre, g.figure, g.distracteur];
			expect(new Set(opts).size, JSON.stringify(opts)).toBe(3);
			for (const o of opts) expect(o.length).toBeGreaterThan(0);
			expect(g.phrases.length).toBeGreaterThan(0);
			for (const p of g.phrases) {
				expect(['propre', 'figuré']).toContain(p.sens);
				expect(p.phrase.includes(p.mot), p.phrase).toBe(true); // le mot cité figure bien
				if (p.sens === 'propre') nbPropre++;
				else nbFigure++;
			}
		}
		const total = nbPropre + nbFigure;
		expect(total).toBeGreaterThanOrEqual(30); // ≥ 30 (cible 100)
		// Équilibre propre/figuré : chacun entre 40 % et 60 %.
		expect(nbPropre / total).toBeGreaterThanOrEqual(0.4);
		expect(nbPropre / total).toBeLessThanOrEqual(0.6);
	});

	test('génération : QCM 3 options dont la bonne (sens contextuel) + explication', () => {
		const type = SENS_FIGURE_LESSONS[0].exerciseType;
		// Toutes les bonnes réponses possibles (sens propre + sens figuré de chaque groupe).
		const sensValides = new Set(GROUPES_SENS.flatMap((g) => [g.propre, g.figure]));
		for (let i = 0; i < 120; i++) {
			const ex = type.generate({ mode: 'qcm' });
			expect(ex.type).toBe('qcm');
			if (ex.type !== 'qcm') continue;
			expect(ex.choices.length).toBe(3);
			expect(new Set(ex.choices).size).toBe(3); // pas de doublon
			expect(ex.choices).toContain(ex.answer);
			expect(sensValides.has(ex.answer)).toBe(true); // jamais le distracteur en réponse
			expect(ex.question).toContain('@');
			expect(ex.explication ?? '').toMatch(/sens (propre|figuré)/);
		}
	});

	test('catalogue : leçon « sens propre / figuré » en Vocabulaire, exclue du sprint', () => {
		const lesson = getLessonById('fr-vocab-sens')!;
		expect(lesson.category).toBe('fr-vocabulaire');
		// Correctif #254 : JUGEMENT DE SENS (comme les contraires / l'homonymie), pas un
		// automatisme chronométrable — y figurait par oubli. Non-régression du hors-sprint.
		expect(lesson.excludeFromSprint).toBe(true);
	});
});

describe('vocabulaire — familles, préfixes, suffixes (#113)', () => {
	test('FAMILLES : 3 options distinctes, faux-ami ≠ bonne réponse', () => {
		for (const f of FAMILLES) {
			const opts = [f.famille, f.fauxAmi, f.autre];
			for (const o of opts) expect(o.length).toBeGreaterThan(0);
			expect(new Set(opts).size, f.mot).toBe(3); // bonne réponse, faux-ami, intrus distincts
			expect(f.explication.length).toBeGreaterThan(10);
		}
	});

	test('PRÉFIXES & SUFFIXES : sens + 2 distracteurs distincts, non vides', () => {
		for (const a of [...PREFIXES, ...SUFFIXES]) {
			const opts = [a.sens, ...a.distracteurs];
			expect(opts.length).toBe(3);
			for (const o of opts) expect(o.length).toBeGreaterThan(0);
			expect(new Set(opts).size, a.mot).toBe(3); // pas de distracteur = bonne réponse
		}
	});

	test('banque combinée : trois types couverts, chacun à ⅓ ± 5 points (#453)', () => {
		expect(ITEMS_FAMILLES.length).toBeGreaterThanOrEqual(30);
		const parType = { famille: 0, prefixe: 0, suffixe: 0 };
		for (const it of ITEMS_FAMILLES) parType[it.type]++;
		const total = ITEMS_FAMILLES.length;
		// Équilibre visé par #453 : ~⅓ / ⅓ / ⅓. Bande resserrée à ± 5 points (l'ancienne,
		// 25-42 %, tolérait qu'un type pèse deux fois un autre — elle n'exprimait plus la
		// règle). ± 5 points absorbe un ajout pédagogique unilatéral modéré (une banque de
		// 54 qui passe à 64 reste dedans) mais rejette les deux dérives à éviter : verser les
		// 54 familles sans agrandir les affixes (46 %) comme re-brancher le pool sur un
		// sous-ensemble de 30 familles (22 %).
		for (const t of ['famille', 'prefixe', 'suffixe'] as const) {
			expect(parType[t], t).toBeGreaterThan(0);
			expect(parType[t] / total, t).toBeGreaterThanOrEqual(1 / 3 - 0.05);
			expect(parType[t] / total, t).toBeLessThanOrEqual(1 / 3 + 0.05);
		}
	});

	test('génération : QCM 3 options dont la bonne réponse + explication', () => {
		const type = FAMILLES_LESSONS[0].exerciseType;
		const reponsesValides = new Set(ITEMS_FAMILLES.map((it) => it.reponse));
		for (let i = 0; i < 150; i++) {
			const ex = type.generate({ mode: 'qcm' });
			expect(ex.type).toBe('qcm');
			if (ex.type !== 'qcm') continue;
			expect(ex.choices.length).toBe(3);
			expect(new Set(ex.choices).size).toBe(3);
			expect(ex.choices).toContain(ex.answer);
			expect(reponsesValides.has(ex.answer)).toBe(true); // jamais un distracteur en réponse
			expect(ex.question).toContain('@');
			expect((ex.explication ?? '').length).toBeGreaterThan(10);
		}
	});

	test('catalogue : leçon « familles, préfixes, suffixes » en Vocabulaire', () => {
		const lesson = getLessonById('fr-vocab-familles')!;
		expect(lesson.category).toBe('fr-vocabulaire');
	});
});

describe('vocabulaire — appariement « Relier les familles de mots » (#392)', () => {
	const ID = 'fr-vocab-familles-relier';
	const familleDe = new Map(FAMILLES.map((f) => [f.mot, f.famille]));
	const fauxAmiDe = new Map(FAMILLES.map((f) => [f.mot, f.fauxAmi]));

	test('type appariement : 4 paires base ↔ dérivé, exerciseKind, corrigé par le runner', () => {
		const type = appariementType(FAMILLES);
		expect(type.exerciseKind).toBe('appariement');
		const ex = type.generate();
		expect(ex.type).toBe('appariement');
		if (ex.type !== 'appariement') return;
		expect(ex.paires.length).toBe(4);
		// La correction générique renvoie toujours false (le runner corrige lien par lien).
		expect(type.check(ex, 'peu importe')).toBe(false);
	});

	test('chaque paire relie un mot de base à un vrai dérivé de sa famille', () => {
		const type = appariementType(FAMILLES);
		for (let i = 0; i < 200; i++) {
			const ex = type.generate();
			if (ex.type !== 'appariement') continue;
			for (const p of ex.paires) {
				expect(familleDe.get(p.gauche), p.gauche).toBe(p.droite);
			}
		}
	});

	test('tous les mots affichés d’une manche sont distincts (aucune ambiguïté)', () => {
		const type = appariementType(FAMILLES);
		for (let i = 0; i < 200; i++) {
			const ex = type.generate();
			if (ex.type !== 'appariement') continue;
			const affiches = [
				...ex.paires.map((p) => p.gauche),
				...ex.paires.map((p) => p.droite),
				...(ex.intrus ?? []),
			];
			expect(new Set(affiches).size, affiches.join('|')).toBe(affiches.length);
		}
	});

	test('décoys = faux-amis de bases présentes, jamais une bonne réponse', () => {
		const type = appariementType(FAMILLES);
		let vuDeuxDecoys = false;
		for (let i = 0; i < 200; i++) {
			const ex = type.generate();
			if (ex.type !== 'appariement') continue;
			const bonnesReponses = new Set(ex.paires.map((p) => p.droite));
			const fauxAmisPresents = new Set(ex.paires.map((p) => fauxAmiDe.get(p.gauche)));
			expect((ex.intrus ?? []).length).toBeLessThanOrEqual(2);
			if ((ex.intrus ?? []).length === 2) vuDeuxDecoys = true;
			for (const d of ex.intrus ?? []) {
				expect(fauxAmisPresents.has(d), d).toBe(true); // rattaché à une base de la manche
				expect(bonnesReponses.has(d), d).toBe(false); // jamais une famille correcte
			}
		}
		expect(vuDeuxDecoys).toBe(true); // le mécanisme de décoys est réellement exercé
	});

	/* Avant #777, ce test exigeait la tournure « va avec » et le `@` : une phrase et un
	   mécanisme, pas l'exigence. Les critères 19 et 20 de #777 font évoluer le repli (plus de
	   « Relie… », réponse parmi des choix). Ce qu'il gardait vraiment, aligné sur
	   tests/appariement-repli.test.ts (même règle, pour tous les « relier ») : la tâche est
	   nommée (la FAMILLE de mots, hors citation), le mot de base est cité, la réponse est un
	   dérivé de la banque, et elle se choisit parmi des choix où elle seule est juste. Aucune
	   tournure n'est figée. Rouge tant que le repli n'offre pas de choix (critère 20). */
	test('repli texte (fiche/bilan) : tâche nommée, mot de base cité, réponse = un dérivé parmi des choix', () => {
		const lesson = getLessonById(ID)!;
		const derives = new Set(familleDe.values());
		const famille = /(?<!\p{L})familles?(?!\p{L})/iu;
		/** Le mot en mot entier (« chant » n'est pas dans « chanteur »). */
		const cite = (texte: string, mot: string): boolean =>
			new RegExp(
				`(?<![\\p{L}'-])${mot.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\p{L}'-])`,
				'iu',
			).test(texte);
		for (let graine = 1; graine <= 50; graine++) {
			const it = withSeed(graine, () => genLessonItem(lesson));
			const ou = `graine ${graine} : « ${it.text} »`;
			const reponse = String(it.answer);
			expect(derives.has(reponse), `${ou} : réponse « ${reponse} » hors banque`).toBe(true);
			// Tâche nommée, hors du texte cité (un mot cité est du contenu).
			expect(famille.test(it.text.replace(/«[^«»]*»/gu, ' ')), `${ou} : tâche non nommée`).toBe(
				true,
			);
			// Le mot de base cité est l'un de ceux dont la réponse est le dérivé.
			const bases = [...familleDe].filter(([, d]) => d === reponse).map(([b]) => b);
			expect(
				bases.some((b) => cite(it.text, b)),
				`${ou} : aucun mot de base de « ${reponse} » (${bases.join(', ')}) n'est cité`,
			).toBe(true);
			// La réponse se choisit, et elle seule est jugée juste.
			const choix = it.choices ?? [];
			expect(new Set(choix).size, `${ou} : choix ${JSON.stringify(choix)}`).toBeGreaterThanOrEqual(
				2,
			);
			expect(
				choix.filter((c) => checkItemAnswer(it, c)),
				`${ou} : choix jugés justes`,
			).toEqual([reponse]);
		}
	});

	test('catalogue : leçon d’appariement CE2 en Vocabulaire, hors sprint', () => {
		const lesson = getLessonById(ID)!;
		expect(lesson.category).toBe('fr-vocabulaire');
		expect(lesson.levels).toContain('ce2');
		expect(isPairingLesson(lesson)).toBe(true);
	});
});

describe('vocabulaire — champs lexicaux (#114)', () => {
	const ID_MOTS = 'fr-vocab-champs-mots';
	const ID_TRI = 'fr-vocab-champs-tri';

	test('banque : ≥ 30 mots, chaque champ ≥ 4 mots (dont ≥ 3 non ambigus), défs OK', () => {
		expect(TOUS_LES_MOTS.length).toBeGreaterThanOrEqual(30);
		for (const c of CHAMPS) {
			expect(c.mots.length, c.id).toBeGreaterThanOrEqual(4); // QCM 4 options du même champ
			// Intrus (3 membres) & tri (3 par thème) ne tirent que des mots non ambigus.
			expect(c.mots.filter((m) => !m.ambigu).length, c.id).toBeGreaterThanOrEqual(3);
			expect(c.nom.length).toBeGreaterThan(0);
			for (const m of c.mots) {
				expect(m.mot.length, c.id).toBeGreaterThan(0);
				expect(m.def.length, m.mot).toBeGreaterThan(10);
			}
		}
	});

	test('banque : chaque mot est mono-thématique (aucun doublon entre champs)', () => {
		// L'intrus et le tri supposent qu'un mot appartient à UN seul thème.
		expect(new Set(TOUS_LES_MOTS).size).toBe(TOUS_LES_MOTS.length);
	});

	test('mots stockés sans article (tuiles homogènes), un seul mot par tuile', () => {
		for (const m of TOUS_LES_MOTS) {
			expect(m, m).not.toMatch(/^(le |la |les |l’|un |une |des )/i);
		}
	});

	test('flag « ambigu » : les mots transversaux connus sont bien marqués', () => {
		const motsAmbigus = new Set(
			CHAMPS.flatMap((c) => c.mots.filter((m) => m.ambigu).map((m) => m.mot)),
		);
		// Mots relief/végétaux pouvant relever de plusieurs champs (cf. revue pédago).
		for (const m of ['fougère', 'mousse', 'ronce', 'falaise', 'galet', 'torrent']) {
			expect(motsAmbigus.has(m), m).toBe(true);
		}
		// Un mot mono-thématique franc n'est pas marqué.
		expect(motsAmbigus.has('averse')).toBe(false);
		expect(motsAmbigus.has('poignet')).toBe(false);
	});

	test('mots « ambigus » : exclus de l’intrus et du tri, gardés pour définition → mot', () => {
		const ambigus = new Set(
			CHAMPS.flatMap((c) => c.mots.filter((m) => m.ambigu).map((m) => m.mot)),
		);
		expect(ambigus.size).toBeGreaterThan(0); // le mécanisme est réellement utilisé
		const typeMots = CHAMPS_LESSONS.find((l) => l.id === ID_MOTS)!.exerciseType;
		const typeTri = CHAMPS_LESSONS.find((l) => l.id === ID_TRI)!.exerciseType;
		const vusEnDefinition = new Set<string>();
		for (let i = 0; i < 500; i++) {
			const ex = typeMots.generate({ mode: 'qcm' });
			if (ex.type !== 'qcm') continue;
			if (ex.question.includes("n'appartient pas")) {
				// Intrus : aucune option (membres + intrus) n'est un mot ambigu.
				for (const c of ex.choices) expect(ambigus.has(c), c).toBe(false);
			} else {
				// Définition → mot : les mots ambigus restent jouables (cible/distracteur).
				for (const c of ex.choices) if (ambigus.has(c)) vusEnDefinition.add(c);
			}
		}
		for (let i = 0; i < 300; i++) {
			const ex = typeTri.generate({ mode: 'tri' });
			if (ex.type !== 'tuilesTri') continue;
			for (const t of ex.mots) expect(ambigus.has(t.mot), t.mot).toBe(false);
		}
		expect(vusEnDefinition.size).toBeGreaterThan(0); // au moins un mot ambigu vu en définition
	});

	test('« Le mot juste » : QCM 4 options, bonne réponse incluse, énoncé + explication', () => {
		const type = CHAMPS_LESSONS.find((l) => l.id === ID_MOTS)!.exerciseType;
		for (let i = 0; i < 200; i++) {
			const ex = type.generate({ mode: 'qcm' });
			expect(ex.type).toBe('qcm');
			if (ex.type !== 'qcm') continue;
			expect(ex.choices.length).toBe(4);
			expect(new Set(ex.choices).size).toBe(4); // options distinctes
			expect(ex.choices).toContain(ex.answer);
			expect(ex.choices.every((c) => TOUS_LES_MOTS.includes(c))).toBe(true);
			expect(ex.question).toContain('@'); // emplacement du champ (repli texte)
			expect((ex.explication ?? '').length).toBeGreaterThan(10);
		}
	});

	test('« Le mot juste » : les deux formats (définition, intrus) apparaissent', () => {
		const type = CHAMPS_LESSONS.find((l) => l.id === ID_MOTS)!.exerciseType;
		let definitions = 0;
		let intrus = 0;
		for (let i = 0; i < 300; i++) {
			const ex = type.generate({ mode: 'qcm' });
			if (ex.type !== 'qcm') continue;
			if (ex.question.includes("n'appartient pas")) intrus++;
			else definitions++;
		}
		expect(definitions).toBeGreaterThan(0);
		expect(intrus).toBeGreaterThan(0);
	});

	test('intrus : la réponse n’est jamais un mot du thème visé', () => {
		const type = CHAMPS_LESSONS.find((l) => l.id === ID_MOTS)!.exerciseType;
		for (let i = 0; i < 300; i++) {
			const ex = type.generate({ mode: 'qcm' });
			if (ex.type !== 'qcm' || !ex.question.includes("n'appartient pas")) continue;
			// Le champ visé est nommé dans l'énoncé ; l'intrus vient d'un autre champ.
			const champVise = CHAMPS.find((c) => ex.question.includes(`« ${c.nom} »`))!;
			expect(champVise).toBeTruthy();
			expect(champVise.mots.some((m) => m.mot === ex.answer)).toBe(false);
		}
	});

	test('« Ranger par thème » : 2 thèmes distincts, 6 tuiles fournies, cat correcte', () => {
		const type = CHAMPS_LESSONS.find((l) => l.id === ID_TRI)!.exerciseType;
		for (let i = 0; i < 200; i++) {
			const ex = type.generate({ mode: 'tri' });
			expect(ex.type).toBe('tuilesTri');
			if (ex.type !== 'tuilesTri') continue;
			expect(ex.categories.length).toBe(2);
			expect(ex.categories[0]).not.toBe(ex.categories[1]);
			expect(ex.mots.length).toBe(6); // 3 + 3
			expect(new Set(ex.mots.map((m) => m.mot)).size).toBe(6);
			// 3 tuiles par thème, et chaque tuile appartient réellement à son champ.
			const champA = CHAMPS.find((c) => c.nom === ex.categories[0])!;
			const champB = CHAMPS.find((c) => c.nom === ex.categories[1])!;
			for (const t of ex.mots) {
				const source = t.cat === 0 ? champA : champB;
				expect(
					source.mots.some((m) => m.mot === t.mot),
					t.mot,
				).toBe(true);
			}
			expect(ex.mots.filter((m) => m.cat === 0).length).toBe(3);
		}
	});

	test('tri : pas de réponse texte unique (corrigé par le runner)', () => {
		const type = CHAMPS_LESSONS.find((l) => l.id === ID_TRI)!.exerciseType;
		const ex = type.generate({ mode: 'tri' });
		expect(type.check(ex, 'la météo')).toBe(false);
	});

	test('genLessonItem : repli texte (une tuile → son thème) pour fiche/bilan', () => {
		const lesson = getLessonById(ID_TRI)!;
		expect(isTriLesson(lesson)).toBe(true);
		const it = genLessonItem(lesson);
		expect(it.kind).toBe('text');
		expect(it.text).toContain('@');
		expect(checkItemAnswer(it, String(it.answer))).toBe(true);
		expect(checkItemAnswer(it, 'thème inexistant')).toBe(false);
	});

	test('isTriLesson : vrai pour le tri, faux pour les autres', () => {
		expect(isTriLesson(getLessonById(ID_TRI)!)).toBe(true);
		expect(isTriLesson(getLessonById(ID_MOTS)!)).toBe(false);
		expect(isTriLesson(getLessonById('math-tables-addition')!)).toBe(false);
	});

	test('catalogue : les deux leçons sont en Vocabulaire, rubrique « Champs lexicaux »', () => {
		for (const id of [ID_MOTS, ID_TRI]) {
			const lesson = getLessonById(id)!;
			expect(lesson.category).toBe('fr-vocabulaire');
			expect(lesson.rubrique).toBe('Champs lexicaux');
		}
	});
});

describe('grammaire — pronom sujet & accord sujet-verbe (#115)', () => {
	const PRONOMS = ['il', 'elle', 'ils', 'elles', 'nous', 'vous', 'je', 'tu'];
	const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

	test('mapping : personne valide, pronom cohérent, verbes présents dans la base', () => {
		for (const s of SUJETS) {
			expect(s.personne).toBeGreaterThanOrEqual(0);
			expect(s.personne).toBeLessThanOrEqual(5);
			expect(PRONOMS).toContain(s.pronom);
			expect(s.verbes.length).toBeGreaterThan(0);
			for (const v of s.verbes) expect(getVerb(v), `${s.texte}/${v}`).toBeTruthy();
			// Cohérence personne ↔ pronom (genre/nombre).
			if (s.pronom === 'nous') expect(s.personne).toBe(3);
			if (s.pronom === 'vous') expect(s.personne).toBe(4);
			if (s.pronom === 'ils' || s.pronom === 'elles') expect(s.personne).toBe(5);
			if (s.pronom === 'il' || s.pronom === 'elle') expect(s.personne).toBe(2);
		}
	});

	test('invariant : ≥ 4 formes distinctes au présent → QCM d’accord à 4 choix', () => {
		const verbesUtilises = new Set(SUJETS.flatMap((s) => s.verbes));
		for (const v of verbesUtilises) {
			const present = getVerb(v)!.forms.present;
			expect(new Set(present).size, v).toBeGreaterThanOrEqual(4);
		}
	});

	test('pronom sujet : QCM 4 pronoms distincts dont le bon', () => {
		const type = GRAMMAIRE_SUJET_LESSONS.find((l) => l.id === 'fr-gram-pronom-sujet')!.exerciseType;
		const pronomsAttendus = new Set(SUJETS.map((s) => s.pronom));
		for (let i = 0; i < 100; i++) {
			const ex = type.generate({ mode: 'qcm' });
			expect(ex.type).toBe('qcm');
			if (ex.type !== 'qcm') continue;
			expect(ex.choices.length).toBe(4);
			expect(new Set(ex.choices).size).toBe(4);
			expect(ex.choices).toContain(ex.answer);
			expect(pronomsAttendus.has(ex.answer)).toBe(true);
			ex.choices.forEach((c) => expect(PRONOMS).toContain(c));
			expect(ex.question).toContain('@');
		}
	});

	test('accord sujet-verbe : forme lue depuis la base, accordée au sujet', () => {
		const type = GRAMMAIRE_SUJET_LESSONS.find(
			(l) => l.id === 'fr-gram-accord-sujet-verbe',
		)!.exerciseType;
		for (let i = 0; i < 150; i++) {
			const ex = type.generate({ mode: 'qcm' });
			expect(ex.type).toBe('qcm');
			if (ex.type !== 'qcm') continue;
			expect(ex.choices.length).toBe(4);
			expect(new Set(ex.choices).size).toBe(4); // 4 vraies formes distinctes
			expect(ex.choices).toContain(ex.answer);
			// Décortique « Sujet (infinitif) → @ » et recompose la bonne forme depuis la base.
			const m = /^(.+) \((.+)\) →/.exec(ex.question);
			expect(m, ex.question).not.toBeNull();
			const sujet = SUJETS.find((s) => cap(s.texte) === m![1])!;
			const verbe = VERBS.find((v) => v.infinitif === m![2])!;
			expect(sujet).toBeTruthy();
			expect(verbe).toBeTruthy();
			expect(ex.answer).toBe(verbe.forms.present[sujet.personne]); // accord correct
		}
	});

	test('catalogue : 2 leçons de grammaire (pronom, accord) en Grammaire', () => {
		const pronom = getLessonById('fr-gram-pronom-sujet')!;
		const accord = getLessonById('fr-gram-accord-sujet-verbe')!;
		expect(pronom.category).toBe('fr-grammaire');
		expect(accord.category).toBe('fr-grammaire');
	});
});

describe('grammaire — classes de mots, articles, adverbes (#116)', () => {
	test('CLASSES : classe valide, mot non vide', () => {
		for (const c of CLASSES) {
			expect(['nom', 'verbe', 'adjectif']).toContain(c.classe);
			expect(c.mot.length).toBeGreaterThan(0);
		}
	});

	test('ARTICLES : genre/nombre valide ; le/la jamais devant une voyelle (élision)', () => {
		for (const a of ARTICLES) {
			expect(['le', 'la', 'les']).toContain(a.article);
			if (a.article !== 'les') {
				// « le/la » devant voyelle deviendrait « l' » : on l'évite (QCM à 3 options).
				expect(/^[aeiouyàâäéèêëîïôöùûüh]/i.test(a.mot), a.mot).toBe(false);
			}
		}
	});

	test('ADVERBES : l’adverbe et les distracteurs sont des mots de la phrase, distincts', () => {
		for (const a of ADVERBES) {
			expect(a.distracteurs.length).toBe(2);
			expect(a.phrase.includes(a.adverbe), a.phrase).toBe(true);
			for (const d of a.distracteurs) expect(a.phrase.includes(d), `${a.phrase} / ${d}`).toBe(true);
			expect(new Set([a.adverbe, ...a.distracteurs]).size).toBe(3); // pas de doublon
		}
	});

	test('banque combinée : ≥ 30 items, trois sous-types couverts et équilibrés', () => {
		expect(ITEMS_CLASSES.length).toBeGreaterThanOrEqual(30);
		const parType = { classe: 0, article: 0, adverbe: 0 };
		for (const it of ITEMS_CLASSES) parType[it.type]++;
		const total = ITEMS_CLASSES.length;
		for (const t of ['classe', 'article', 'adverbe'] as const) {
			expect(parType[t], t).toBeGreaterThan(0);
			expect(parType[t] / total).toBeGreaterThanOrEqual(0.25);
			expect(parType[t] / total).toBeLessThanOrEqual(0.45);
		}
	});

	test('génération : QCM 3 options dont la bonne réponse + explication', () => {
		const type = CLASSES_LESSONS[0].exerciseType;
		const reponsesValides = new Set(ITEMS_CLASSES.map((it) => it.reponse));
		for (let i = 0; i < 150; i++) {
			const ex = type.generate({ mode: 'qcm' });
			expect(ex.type).toBe('qcm');
			if (ex.type !== 'qcm') continue;
			expect(ex.choices.length).toBe(3);
			expect(new Set(ex.choices).size).toBe(3);
			expect(ex.choices).toContain(ex.answer);
			expect(reponsesValides.has(ex.answer)).toBe(true);
			expect(ex.question).toContain('@');
			expect((ex.explication ?? '').length).toBeGreaterThan(10);
		}
	});

	test('catalogue : leçon « classes de mots » en Grammaire', () => {
		const lesson = getLessonById('fr-gram-classes')!;
		expect(lesson.category).toBe('fr-grammaire');
	});
});

describe('auto-actualisation (core/version)', () => {
	const THR: ReloadThresholds = { minIdleMs: 4000, minVisibleMs: 1500 };
	// État « moment sûr » de référence : tout est réuni pour recharger.
	const sain = (): ReloadState => ({
		updatePending: true,
		calmScreen: true,
		busy: false,
		alreadyReloaded: false,
		idleMs: 5000,
		visibleMs: 2000,
	});

	test('canReloadNow : recharge dans un état sûr', () => {
		expect(canReloadNow(sain(), THR)).toBe(true);
	});

	test('canReloadNow : ne recharge pas sans mise à jour en attente', () => {
		expect(canReloadNow({ ...sain(), updatePending: false }, THR)).toBe(false);
	});

	test('canReloadNow : jamais en plein exercice (écran non calme)', () => {
		expect(canReloadNow({ ...sain(), calmScreen: false }, THR)).toBe(false);
	});

	test('canReloadNow : jamais pendant sprint / révision (busy)', () => {
		expect(canReloadNow({ ...sain(), busy: true }, THR)).toBe(false);
	});

	test('canReloadNow : anti-boucle (déjà rechargé pour cette version)', () => {
		expect(canReloadNow({ ...sain(), alreadyReloaded: true }, THR)).toBe(false);
	});

	test('canReloadNow : attend un court délai d’inactivité', () => {
		expect(canReloadNow({ ...sain(), idleMs: 1000 }, THR)).toBe(false);
		expect(canReloadNow({ ...sain(), idleMs: 4000 }, THR)).toBe(true); // seuil atteint
	});

	test('canReloadNow : attend un instant après le retour sur l’onglet', () => {
		expect(canReloadNow({ ...sain(), visibleMs: 500 }, THR)).toBe(false);
		expect(canReloadNow({ ...sain(), visibleMs: 1500 }, THR)).toBe(true); // seuil atteint
	});
});

/* Classification déclarative par format (#348) : les helpers isPosedLesson /
   isOrderingLesson / isTriLesson / isProblemeLesson lisent l'étiquette statique
   `exerciseType.exerciseKind` au lieu d'appeler generate(). L'invariant central :
   cette étiquette DOIT rester d'accord avec le type que produit generate() par
   défaut (sans mode) — sinon une leçon serait mal classée (ex. un format à runner
   dédié réintégré à tort dans le sprint « une réponse à la fois »). Ce test croise
   les deux sources sur TOUT le catalogue : il verrouille la migration (comportement
   inchangé) ET protège les futures fabriques qui oublieraient de poser l'étiquette. */
describe('exerciseKind — classification déclarative (#348)', () => {
	// Doit refléter l'union `ExerciseKind` (src/core/exercise.ts) : les types d'items
	// à runner d'écran dédié, hors sprint. À tenir à jour si l'union s'étend.
	const FORMATS_DEDIES = [
		'posed',
		'tuilesOrdre',
		'tuilesTri',
		'probleme',
		'appariement',
		'clicMot',
		'droiteGraduee',
		'divisionPosee',
	];

	test("l'étiquette déclarée == le type produit par generate() (invariant)", () => {
		// NB : ce test appelle generate() sur tout le catalogue À DES FINS DE
		// VÉRIFICATION uniquement (croiser l'étiquette statique avec le type réellement
		// produit). En prod, la classification lit `exerciseKind` sans jamais appeler
		// generate() — c'est justement ce que ce refacto (#348) supprime du filtrage.
		for (const lesson of getAllLessons()) {
			const typeGenere = lesson.exerciseType.generate().type;
			const etiquette = lesson.exerciseType.exerciseKind;
			if (FORMATS_DEDIES.includes(typeGenere)) {
				// Format à runner dédié → l'étiquette doit refléter exactement ce type.
				// (Protège aussi une future fabrique qui oublierait de la poser.)
				expect(etiquette, `${lesson.id} : exerciseKind devrait valoir '${typeGenere}'`).toBe(
					typeGenere,
				);
			} else {
				// Format standard (texte/QCM…) → aucune étiquette (éligible au sprint).
				expect(etiquette, `${lesson.id} : exerciseKind devrait être absent`).toBeUndefined();
			}
		}
	});

	test('isProblemeLesson : vrai pour les problèmes, faux pour les autres', () => {
		expect(isProblemeLesson(getLessonById('math-prob-composition')!)).toBe(true);
		expect(isProblemeLesson(getLessonById('math-div-reste')!)).toBe(true); // probleme par défaut
		expect(isProblemeLesson(getLessonById('math-tables-addition')!)).toBe(false);
		expect(isProblemeLesson(getLessonById('fr-conj-etre-present')!)).toBe(false);
	});

	test('isPairingLesson : vrai pour l’appariement, faux pour les autres', () => {
		expect(isPairingLesson(getLessonById('fr-vocab-familles-relier')!)).toBe(true);
		expect(isPairingLesson(getLessonById('fr-vocab-familles')!)).toBe(false); // QCM
		expect(isPairingLesson(getLessonById('fr-vocab-champs-tri')!)).toBe(false); // tri
	});

	/* La fonction qui COMPOSE ces sept prédicats (`estEligibleSprintHorsNiveau`, #630 — c'est elle
	   qui décide de ce que le sprint tire) est éprouvée à part, format par format, dans
	   tests/sprint-eligibilite.test.ts. Y ajouter le cas du huitième format si l'union
	   `ExerciseKind` s'étend : un prédicat testé ici mais oublié dans la conjonction
	   laisserait entrer un écran dédié dans le sprint sans faire rougir ce fichier. */
});
