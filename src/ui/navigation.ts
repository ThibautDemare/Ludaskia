/* ============================================================
   Navigation : routing par hash + rendu des vues
   ------------------------------------------------------------
   Chaque vue a un hash (#accueil, #matieres, #categorie-<id>,
   #lecon-<id>, #revision). Les déclencheurs ne font que CHANGER le
   hash : c'est ce qui crée une entrée dans l'historique. Le rendu
   réel est piloté par route(), branché sur hashchange — donc
   Précédent/Suivant du navigateur passent d'une vue à l'autre au
   lieu de quitter la page. On utilise le hash (et non
   history.pushState) pour rester compatible avec file://.
   ============================================================ */
import { getAllLessons, getLessonById } from '../core/catalog';
import type { LessonDef, SchoolLevel } from '../core/catalog';
import { defaultMode, modesPourNiveau, seJoueEnRunner } from '../core/exercise';
import type { ExerciseMode, TypeRunner } from '../core/exercise';

import { buildLessonFiche } from '../core/build';
import { runLeconQcm } from './lecon-qcm';
import { runLeconQcmMulti } from './lecon-qcm-multi';
import { runLeconTuiles } from './lecon-tuiles';
import { runLeconOrdre } from './lecon-ordre';
import { runLeconTri } from './lecon-tri';
import { runLeconAppariement } from './lecon-appariement';
import { runLeconClicMot } from './lecon-clic-mot';
import { runLeconDroiteGraduee } from './lecon-droite-graduee';
import { runLeconDeplacement } from './lecon-deplacement';
import { leconDivisionCleanup, runLeconDivisionPosee } from './lecon-division-posee';
import { leconPoseeCleanup, runLeconPosee } from './lecon-posee';
import { runLeconProbleme } from './lecon-probleme';
import { runLeconTableau, leconTableauCleanup } from './lecon-tableau';
import { brancherEtayageEcran } from './etayage-panneau';
import { effectiveLevel, labelLecon } from '../core/levels';
import {
	niveauLecon,
	niveauActifMatiere,
	imposerNiveauLecon,
	leverNiveauImpose,
	niveauImpose,
	choisirClasse,
	classeChoisie,
	gardeClasseChoisie,
	leverClasseChoisie,
} from '../core/niveau-actif';
import { lireRevoirLecon } from '../core/revoir-cible';
import { renderItem, createRenderContext } from '../core/items';
import type { Item, RenderContext } from '../core/items';
import { startChrono, resetChrono } from './chrono';
// Message d'ouverture de fiche (#467). Cycle d'import assumé avec session.ts (qui lit
// l'état de session exporté ici) : usage uniquement dans un corps de fonction, comme
// pour sprint.ts / bilan.ts.
import { afficherAstuceReponseVide } from './session';
import { bindConsigneTts } from './consigne-tts';
import { stopTts } from './tts';
import { renderToolbarProfile, renderHomeStats, renderProfiles } from './render';
import { rafraichirRappelSauvegarde } from './rappel-sauvegarde';
import { runSprint, sprintCleanup, renderSprintConfigScreen } from './sprint';
import { runRevisionEspacee, revisionCleanup } from './revision';
import { renderBilanConfigScreen } from './bilan';
import {
	afficherEditionFavori,
	oublierEditionFavori,
	HASH_EDITION_FAVORI,
	RETOUR_EDITION_FAVORI,
} from './bilan-edition';
import { renderSubjects, renderCategories, renderCategorie } from './catalog-nav';
import { reinitialiserRecherche } from './recherche-lecon';
import { SUBJECTS, CATEGORIES, ORTHO_CATEGORY_ID } from '../core/catalog';
import { loadOrtho } from '../core/orthographe/store';
import { countDusSeance } from '../core/progress';
import { getRevisionPlafond } from '../core/profiles';
import { listOrthoLecons } from '../core/orthographe/lessons';
import { renderOrthoListeForm } from './ortho-liste';
import { renderOrthoRevoir, renderOrthoRevoirSelection, setPendingRelecture } from './ortho-revoir';
import { renderOrthoDicteeTexte } from './ortho-dictee-texte';
import { iconOr } from './icon';
import { startOrthoRun, orthoDiscoveryComplete, renderOrthoModeChoice } from './ortho-runner';
import { closeProfileMenu, closeDrawer } from './menu';
import { applyPreferences, renderPreferences } from './preferences';
import { enterEncadrant } from './encadrant';
import { renderSeance, rafraichirProgramme, vueProgramme } from './seance';
import { leconKey } from '../core/resume';
import { captureResume, clearResumeCtx, setResumeCtx, maybeRelaunch } from './resume';
import { quitterSessionRunner } from './runner-reprise';
import {
	setOrigineActivite,
	origineActivite,
	activiteDemarree,
	type OrigineActivite,
} from './retour-activite';
import { html, joindre } from '../core/html';
import { lireFragment } from '../core/partage/liens';
import { afficherEnvoi, partageCleanup } from './partage-seance';
import { afficherResultat, resultatCleanup } from './partage-resultat';
import { focaliserSansDefiler, grilleCm1De, premiereCaseCm1 } from './posee-cm1';
import { reserverPlaceRang } from './changement-rang';

// Icône de matière pour les cartes de reprise (#63).
const SUBJECT_ICON: Record<string, string> = { math: 'calculator', francais: 'book-open' };

// État de session partagé (réassigné depuis sprint.ts / session.ts) : accesseurs dédiés.
let currentMode: string | null = null; // 'complet' | 'express' | 'lecon' | 'revision' | null
export const getCurrentMode = () => currentMode;
export const setCurrentMode = (v: string | null) => {
	currentMode = v;
};
let currentLessonId: string | null = null; // ID de leçon quand currentMode === 'lecon'
export const getCurrentLessonId = () => currentLessonId;
export const setCurrentLessonId = (v: string | null) => {
	currentLessonId = v;
};
// Id du BILAN FAVORI dont la session en cours est le lancement (#636), sinon null. Posé par
// le parcours de bilan (`ui/bilan-parcours.ts`, seul chemin d'un bilan joué à l'écran depuis
// #777), lancement neuf comme reprise ; c'est lui qui donne sa RÉFÉRENCE à l'entrée du
// journal d'activité, donc ce qui permet à une étape « bilan favori » du programme du jour
// de se cocher. Un bilan de catégorie ou une sélection composée à la volée le laisse à null,
// et ne coche donc rien.
let currentFavoriId: string | null = null;
export const getCurrentFavoriId = () => currentFavoriId;
export const setCurrentFavoriId = (v: string | null) => {
	currentFavoriId = v;
};
let sessionRecorded = false; // l'essai en cours a-t-il déjà été enregistré ?
export const getSessionRecorded = () => sessionRecorded;
export const setSessionRecorded = (v: boolean) => {
	sessionRecorded = v;
};
// Les erreurs de l'essai en cours ont-elles déjà été journalisées (#391) ? Garde
// « une seule fois par essai », indépendante de sessionRecorded (les erreurs se
// journalisent même sous le seuil de 60 %, cf. session.verify). Remise à false aux
// MÊMES endroits que sessionRecorded (afterStart ici, restoreResume dans resume.ts).
let sessionErreursLoggees = false;
export const getSessionErreursLoggees = () => sessionErreursLoggees;
export const setSessionErreursLoggees = (v: boolean) => {
	sessionErreursLoggees = v;
};
// Mode choisi pour la prochaine leçon lancée (#69), lu et vidé par runLecon.
// null → mode par défaut du type d'exercice (rétro-compatible : reprise, accès direct).
let pendingLeconMode: ExerciseMode | null = null;
export const setPendingLeconMode = (v: ExerciseMode | null) => {
	pendingLeconMode = v;
};
let lastErrors: Item[] = []; // items {text, answer} non réussis lors de la dernière vérification
export const getLastErrors = () => lastErrors;
export const setLastErrors = (v: Item[]) => {
	lastErrors = v;
};
let pendingRevision: Item[] = []; // items à réviser, transmis à la vue #revision
export const getPendingRevision = () => pendingRevision;
export const setPendingRevision = (v: Item[]) => {
	pendingRevision = v;
};
// Contexte de rendu de la SESSION interactive courante (#352) : remplace l'état de
// module d'items.ts. Créé neuf à chaque lancement d'exercice (runLecon / runRevision /
// runBilanConfig / reprise), il conserve la table id→Item que verify (session.ts) relit
// pour corriger et que la reprise (resume.ts) capture. Le rendu papier a le sien, local.
let renderCtx: RenderContext = createRenderContext();
export const getRenderCtx = () => renderCtx;
export const setRenderCtx = (c: RenderContext) => {
	renderCtx = c;
};

// Déclencheurs (liés à l'UI)
export function goHome() {
	// Un exercice repris est rendu directement (sans changer le hash) : si on est
	// déjà sur #accueil, réassigner le hash ne déclencherait pas hashchange → on
	// rend la vue à la main (et resetSessionUI sauvegarde l'exercice en cours).
	if ((location.hash === '#accueil' || location.hash === '') && currentMode !== null) {
		showHomeView();
	} else {
		location.hash = 'accueil';
	}
}
export function startMatieres() {
	// Depuis la carte d'accueil, l'enfant attend les deux matières, pas la recherche
	// laissée sur l'écran tantôt (#718) ; le retour arrière, lui, la conserve.
	reinitialiserRecherche();
	location.hash = 'matieres';
}
export function goCategories(subjectId: string) {
	location.hash = 'matiere-' + subjectId;
}
export function goCategorie(categoryId: string) {
	location.hash = 'categorie-' + categoryId;
}
export function startOrthoLecon(id: string, origine: OrigineActivite = 'catalogue') {
	setOrigineActivite(origine, id); // provenance du lancement (#461) : conditionne le retour de fin
	// Liste découverte → choix du mode (#69) ; sinon lancement direct (découverte).
	location.hash = (orthoDiscoveryComplete(id) ? 'ortho-mode-' : 'ortho-') + id;
}
export function goOrthoNew() {
	location.hash = 'ortho-new';
}
export function goOrthoEdit(id: string) {
	location.hash = 'ortho-edit-' + id;
}
export function goOrthoRevoir(id: string) {
	location.hash = 'ortho-revoir-' + id;
}
/* Page « Lire le texte de la dictée » d'une leçon qui porte un texte (#719). */
export function goOrthoTexte(id: string) {
	location.hash = 'ortho-texte-' + id;
}
/* Relecture RESTREINTE à quelques mots (#618, « Relire ces mots » des écrans de fin).
   La sélection voyage en mémoire, jamais dans le hash : c'est ce qui la fait
   disparaître au rechargement et au bouton Précédent (critères 12 et 21), alors
   qu'une URL la rendrait partageable et rejouable. */
export function goOrthoRevoirMots(motIds: readonly string[], lessonId?: string) {
	setPendingRelecture({ motIds, ...(lessonId ? { lessonId } : {}) });
	// Une sélection issue d'UNE liste garde le hash de cette liste : son sous-titre et
	// sa provenance (#461) restent ceux de la liste. Une sélection multi-listes n'a pas
	// de liste à nommer et prend le hash nu.
	const cible = lessonId ? 'ortho-revoir-' + lessonId : 'ortho-revoir';
	// Réassigner un hash IDENTIQUE ne déclenche pas `hashchange` : la page ne serait pas
	// re-rendue et la sélection resterait en attente, prête à s'appliquer à la prochaine
	// relecture ouverte — exactement la fuite que le critère 12 interdit. On rend donc la
	// vue à la main dans ce cas (même parade que `goHome`).
	if (location.hash === '#' + cible) route();
	else location.hash = cible;
}
export function showProfiles() {
	location.hash = 'profils';
}
export function showEncadrant() {
	location.hash = 'encadrant';
}
export function startSeance() {
	location.hash = 'seance';
}
/* ---------- Leçon jouée à un niveau IMPOSÉ (#573) ----------
   Une épingle posée par l'adulte sur la version CE2 d'une leçon qui existe aussi en CM1 se
   joue en CE2, même si la matière est suivie en CM1 : énoncés, consigne, libellé ET stockage
   du résultat. Tout le code d'une leçon lit son niveau par `niveauLecon`, qui honore le
   niveau imposé (core/niveau-actif.ts) ; reste à dire QUAND l'imposer.

   Le niveau voyage dans le HASH (`#lecon-<id>@ce2`, `#mode-<id>@ce2`) : le routeur l'impose à
   l'entrée de ces deux écrans et le lève sur tous les autres. Il vit donc exactement le temps
   de la leçon, sans état à nettoyer à la main : quitter l'écran par n'importe quelle porte
   (accueil, Précédent, lien) le lève, un rechargement le retrouve. Le suffixe n'est posé que
   s'il change quelque chose : une leçon jouée à son niveau ordinaire garde son hash nu.

   PAS DE REPRISE sous niveau imposé : l'instantané de reprise (#63, #498) est rangé sous l'id
   nu de la leçon et relancé par la carte « À continuer », hors du hash. Une série CE2
   interrompue reviendrait donc en CM1, ou l'inverse. La série imposée, courte, repart à neuf. */
function cibleHash(lesson: LessonDef, niveau: SchoolLevel | undefined): string {
	if (!niveau) return lesson.id;
	const joue = effectiveLevel(lesson, niveau);
	const ordinaire = effectiveLevel(lesson, niveauActifMatiere(lesson.subject));
	return joue === ordinaire ? lesson.id : `${lesson.id}@${joue}`;
}
/* Lit la cible d'un hash de leçon (`<id>` ou `<id>@<niveau>`, même forme qu'une épingle de la
   file « à revoir »), impose le niveau s'il y en a un et rend l'id nu. Un niveau que la leçon
   ne porte pas est ignoré (lien bricolé, leçon retirée d'une classe par une mise à jour) : la
   leçon se joue alors à son niveau ordinaire plutôt que de tomber sur un écran vide. */
function lireCibleHash(cible: string): string {
	const { lessonId, niveau } = lireRevoirLecon(cible);
	const lesson = getLessonById(lessonId);
	if (lesson && niveau && lesson.levels.includes(niveau)) imposerNiveauLecon(lessonId, niveau);
	return lessonId;
}

/* `niveau` (#573) : niveau auquel jouer la leçon, quand l'appelant le connaît (épingle de la
   file « à revoir ») ; absent, la leçon se joue à son niveau ordinaire. */
/* `rouvrirDansSaClasse` (#772) : la leçon vient de la recherche, prise dans une autre classe ;
   l'écran de sa catégorie, au retour, doit s'ouvrir dans cette classe. Le choix n'est posé
   qu'au lancement EFFECTIF : une offre de reprise annulée ne change pas d'écran, et un choix
   posé d'avance survivrait jusqu'à la leçon suivante, qui se jouerait dans la mauvaise classe. */
export function startLecon(
	id: string,
	origine: OrigineActivite = 'catalogue',
	niveau?: SchoolLevel,
	{ rouvrirDansSaClasse = false }: { rouvrirDansSaClasse?: boolean } = {},
) {
	const lesson = getLessonById(id);
	if (!lesson) return;
	setOrigineActivite(origine, id); // provenance du lancement (#461) : conditionne le retour de fin
	const cible = cibleHash(lesson, niveau);
	const joue = niveau ? effectiveLevel(lesson, niveau) : niveauLecon(lesson);
	// Plusieurs modes (ex. conjugaison saisie/QCM) → écran de choix (#69). Compté APRÈS
	// filtrage par niveau (#711) : un mode réservé au CM1 ne doit pas ouvrir un écran de
	// choix à un CE2 qui n'y verrait qu'un seul bouton.
	const lancer = () => {
		if (rouvrirDansSaClasse && niveau) choisirClasse(lesson.category, niveau);
		location.hash =
			(modesPourNiveau(lesson.exerciseType, joue).length > 1 ? 'mode-' : 'lecon-') + cible;
	};
	// Niveau imposé : pas de reprise (cf. en-tête de section), lancement direct.
	if (cible !== id) {
		lancer();
		return;
	}
	// Reprise éventuelle → Continuer / Recommencer, AVANT l'écran de choix de mode : depuis
	// #498 les runners « une question à la fois » sont eux aussi reprenables, et leur
	// instantané porte déjà le mode joué — redemander lequel n'aurait pas de sens.
	// « Recommencer » repart du parcours normal, écran de choix compris.
	maybeRelaunch(leconKey(id), labelLecon(lesson, joue), lancer);
}
/* Écran de choix du sous-exercice / mode (#69) : gros boutons dérivés des modes
   du type d'exercice (jamais codés en dur). Le mode conseillé est mis en avant. */
export function showModeChoice(id: string) {
	const lesson = getLessonById(id);
	// Modes PROPOSABLES à la classe de l'enfant (#711) : un mode peut être réservé à un
	// niveau (`ModeOption.levels`). Filtrer ici et nulle part ailleurs — c'est le seul
	// écran qui présente le choix, et le seul à connaître le niveau actif.
	const opts = lesson ? modesPourNiveau(lesson.exerciseType, niveauLecon(lesson)) : undefined;
	if (!lesson || !opts || opts.length <= 1) {
		// Pas de choix réel → lancement direct (cohérent avec le mono-mode). On PROPAGE
		// l'origine (#461) et le niveau imposé (#573) : cet écran est une étape du
		// lancement, pas une nouvelle entrée.
		startLecon(id, origineActivite(), niveauImpose(id) ?? undefined);
		return;
	}
	resetSessionUI();
	setToolbar({ verify: false, home: true, profile: true });
	hideMenus();
	const sheets = document.getElementById('sheets')!;
	sheets.innerHTML = html`<div class="mode-choice">
    <h2 class="mode-choice-title">Comment veux-tu t'entraîner ?</h2>
    <p class="mode-choice-lesson">${labelLecon(lesson, niveauLecon(lesson))}</p>
    <div class="mode-choice-list">
      ${joindre(
				opts.map(
					(
						m,
					) => html`<button class="mode-btn${m.recommended ? ' recommended' : ''}" data-mode="${m.id}">
        <span class="mode-btn-ico">${iconOr(m.icon)}</span>
        <span class="mode-btn-txt">
          <span class="mode-btn-label">${m.label}</span>
          ${
						m.recommended
							? html`<span class="mode-btn-badge">conseillé</span>`
							: m.hint
								? html`<span class="mode-btn-hint">${m.hint}</span>`
								: ''
					}
        </span>
      </button>`,
				),
			)}
    </div>
  </div>`.balisage;
	sheets
		.querySelectorAll<HTMLButtonElement>('.mode-btn')
		.forEach((btn) => btn.addEventListener('click', () => chooseMode(id, btn.dataset.mode!)));
	window.scrollTo({ top: 0, behavior: 'smooth' });
}
/* Lance la leçon dans le mode choisi. La saisie (fiche) garde l'offre de reprise ;
   le QCM (parcours « une question à la fois ») n'est pas repris. */
function chooseMode(id: string, mode: ExerciseMode) {
	const lesson = getLessonById(id);
	if (!lesson) return;
	setPendingLeconMode(mode);
	// Les modes « une question à la fois » (QCM, tuiles, problème) ne sont pas des
	// grilles : pas d'offre de reprise. Seule la saisie (fiche grille) la propose.
	const type = lesson.exerciseType.generate({ mode }).type;
	// Le hash garde le niveau imposé (#573), qui n'offre pas de reprise (cf. `cibleHash`).
	const cible = cibleHash(lesson, niveauImpose(id) ?? undefined);
	if (
		cible !== id ||
		type === 'qcm' ||
		type === 'qcmMulti' ||
		type === 'tuilesNombre' ||
		type === 'tuilesOrdre' ||
		type === 'probleme' ||
		type === 'tableauConversion'
	) {
		location.hash = 'lecon-' + cible;
	} else {
		maybeRelaunch(leconKey(id), labelLecon(lesson, niveauLecon(lesson)), () => {
			location.hash = 'lecon-' + id;
		});
	}
}
export function startSprint() {
	location.hash = 'sprint-config';
}
export function startBilanCustom() {
	location.hash = 'bilan-custom';
}
export function goCategorieBilan(categoryId: string) {
	location.hash = 'bilan-cat-' + categoryId;
}
export function startRevisionEspacee() {
	// Carte non actionnable quand rien n'est dû : on n'envoie pas l'enfant sur un
	// écran cul-de-sac (cf. état « rien à réviser » sur l'accueil).
	if (!countDusSeance(loadOrtho(), Date.now(), getRevisionPlafond())) return;
	location.hash = 'revision-espacee';
}
export function startRevision() {
	if (!lastErrors.length) return;
	pendingRevision = lastErrors.slice();
	// Déjà sur #revision : réassigner le hash ne déclencherait pas hashchange.
	if (location.hash === '#revision') runRevision(pendingRevision);
	else location.hash = 'revision';
}

export function route() {
	stopTts(); // coupe une lecture de consigne en cours quand on change d'écran (#42)
	// Applique le thème + le réglage d'animations du profil actif (couvre le
	// bootstrap et chaque bascule de profil, qui passent toutes par route()).
	applyPreferences();
	const h = (location.hash || '').replace(/^#/, '');
	// Niveau imposé (#573) : levé à chaque changement d'écran, reposé par les seuls écrans
	// d'une leçon dont le hash le porte (cf. `lireCibleHash`).
	leverNiveauImpose();
	// Classe choisie sur l'écran d'une catégorie (#772) : elle survit à ce qui se lance depuis
	// cette catégorie et au retour vers elle, et tombe partout ailleurs.
	// Un choix devenu invalide (posé par un autre profil) est purgé au passage.
	const choix = classeChoisie();
	if (!choix || !gardeClasseChoisie(h, choix)) leverClasseChoisie();
	// Favori en cours d'édition (#778) : il ne survit pas à un départ de l'éditeur, pour que
	// « Précédent » ne le rouvre pas.
	if (h !== HASH_EDITION_FAVORI) oublierEditionFavori();
	// Séance partagée (#734) : `#envoi/<code>` (l'enfant joue), `#resultat/<code>` (l'adulte
	// lit). Le code ne se lit qu'ici, jamais ailleurs.
	const lien = lireFragment(location.hash);
	if (lien?.type === 'envoi') showEnvoiView(lien.code);
	else if (lien?.type === 'resultat') showResultatView(lien.code);
	else if (h === 'sprint-config') showSprintConfigView();
	else if (h === 'sprint') runSprint();
	else if (h === 'bilan-custom') showBilanCustomView();
	else if (h === HASH_EDITION_FAVORI) showBilanEditView();
	else if (h.startsWith('bilan-cat-')) {
		const id = h.slice('bilan-cat-'.length);
		if (id !== ORTHO_CATEGORY_ID && CATEGORIES.find((c) => c.id === id)) showBilanCustomView(id);
		else showMatieresView();
	} else if (h === 'matieres') showMatieresView();
	else if (h === 'profils') showProfilesView();
	else if (h === 'encadrant' || h.startsWith('encadrant/')) showEncadrantView();
	else if (h === 'seance') showSeanceView();
	else if (h === 'revision') {
		if (pendingRevision.length) runRevision(pendingRevision);
		else showHomeView();
	} else if (h === 'revision-espacee') runRevisionEspacee();
	else if (h.startsWith('matiere-')) {
		const id = h.slice(8);
		if (SUBJECTS.find((s) => s.id === id)) showMatiereView(id);
		else showMatieresView();
	} else if (h.startsWith('categorie-')) {
		const id = h.slice(10);
		if (CATEGORIES.find((c) => c.id === id)) showCategorieView(id);
		else showMatieresView();
	} else if (h.startsWith('lecon-')) {
		const id = lireCibleHash(h.slice(6));
		if (getAllLessons().find((l) => l.id === id)) runLecon(id);
		else showHomeView();
	} else if (h.startsWith('mode-')) {
		const id = lireCibleHash(h.slice(5));
		if (getAllLessons().find((l) => l.id === id)) showModeChoice(id);
		else showHomeView();
	} else if (h === 'ortho-new') {
		showOrthoNewView();
	} else if (h.startsWith('ortho-edit-')) {
		showOrthoEditView(h.slice('ortho-edit-'.length));
	} else if (h.startsWith('ortho-mode-')) {
		showOrthoModeView(h.slice('ortho-mode-'.length));
	} else if (h === 'ortho-revoir') {
		showOrthoRevoirSelectionView();
	} else if (h.startsWith('ortho-revoir-')) {
		showOrthoRevoirView(h.slice('ortho-revoir-'.length));
	} else if (h.startsWith('ortho-texte-')) {
		showOrthoTexteView(h.slice('ortho-texte-'.length));
	} else if (h.startsWith('ortho-')) {
		showOrthoRunView(h.slice(6));
	} else if (import.meta.env.DEV && h === 'galerie') {
		// Galerie visuelle (#412) — DEV UNIQUEMENT. La condition `import.meta.env.DEV`
		// vaut `false` en build de prod : Rollup supprime la branche ET l'import
		// dynamique ci-dessous → le code galerie n'est PAS dans le bundle exposé.
		// L'import est dynamique (et le module isolé) pour ne charger ce rendu qu'à
		// la demande, uniquement en dev/CI e2e (serveur Vite `npm run dev`).
		resetSessionUI();
		setToolbar({ verify: false, home: true, profile: false });
		hideMenus();
		// Masque le chrome (barre d'outils + pied de page, `position: fixed`) pendant la
		// galerie : sinon il se composite au milieu des captures d'élément (artefact des
		// screenshots Playwright sur les éléments plus hauts que le viewport). Retiré par
		// `setToolbar` en quittant la route. Cf. `body.galerie-active` dans galerie.scss.
		document.body.classList.add('galerie-active');
		const sheets = document.getElementById('sheets')!;
		void import('./galerie').then((m) => {
			m.renderGalerie(sheets);
			window.scrollTo({ top: 0 });
		});
	} else showHomeView(); // '' ou #accueil
}

/* Visibilité des boutons de la barre :
   - Vérifier : seulement pendant un exercice
   - Accueil : partout sauf sur l'accueil lui-même
   - Profil : sur les écrans « menu » (pas pendant un exercice) */
export function setToolbar({
	verify,
	home,
	profile,
	print = false,
	guide = false,
	accueil = false,
}: {
	verify: boolean;
	home: boolean;
	profile: boolean;
	print?: boolean; // 🖨 « imprimer l'écran courant » : seulement en exercice (#40)
	guide?: boolean; // « ? » rejeu du guide de 1re visite (#330) : accueil seulement
	accueil?: boolean; // l'écran est l'accueil : seul à montrer « Arrêter le décor » (#785)
}) {
	const v = document.getElementById('btnVerify') as HTMLButtonElement;
	const h = document.getElementById('btnHome')!;
	const pr = document.getElementById('btnPrint');
	const g = document.getElementById('btnGuide');
	const p = document.getElementById('toolbarProfile');
	const xp = document.getElementById('xpBadge');
	v.style.display = verify ? '' : 'none';
	v.disabled = !verify;
	h.style.display = home ? '' : 'none';
	if (pr) pr.style.display = print ? '' : 'none';
	if (g) g.style.display = guide ? '' : 'none';
	// Le badge XP suit la visibilité du profil (écrans « menu », pas en exercice).
	if (xp) xp.style.display = profile ? '' : 'none';
	if (p) {
		p.style.display = profile ? '' : 'none';
		if (profile) renderToolbarProfile();
	}
	closeProfileMenu(); // tout changement de vue referme le menu déroulant
	closeDrawer(); // … et le tiroir mobile (ex. après un tap sur Accueil)
	// Quitter la galerie (#412, route DEV) restaure le chrome masqué pour ses captures.
	document.body.classList.remove('galerie-active');
	// Pied de page global (#336) : `session-active` ⇔ une session est en cours
	// (exercice, sprint, révision : currentMode ≠ null ; remis à null par
	// resetSessionUI sur tout écran de repos). Le CSS masque alors le pied de page
	// et le déclencheur cookie — rien de distrayant en plein effort. setToolbar est
	// le point de passage commun à TOUS les écrans, appelé APRÈS la pose du mode.
	// EXCEPTION : le runner d'orthographe (showOrthoRunView) est un écran d'effort
	// qui ne pose PAS currentMode → il rajoute la classe lui-même, après setToolbar.
	document.body.classList.toggle('session-active', currentMode !== null);
	// Bouton « Arrêter le décor » du pied de page (#785, critère 27) : l'accueil est le seul
	// écran décoré, donc le seul où il s'affiche (footer.scss). Comme ci-dessus, tout écran
	// passe par ici, et l'accueil le demande explicitement.
	document.body.classList.toggle('accueil-actif', accueil);
}

// Remet l'UI dans l'état « hors session » (commun à l'accueil et au sélecteur)
function resetSessionUI() {
	// Avant d'effacer #sheets : sauvegarder l'exercice en cours s'il y a lieu (#63).
	captureResume();
	clearResumeCtx();
	// L'écran du runner est quitté (#498) : sa session n'est plus « en cours », mais son
	// instantané reste dans « À continuer ». Sans cette clôture, l'état de module du runner
	// survivrait à la sortie et `captureResume`, qui l'interroge en premier, continuerait de
	// photographier une session morte — l'exercice suivant ne serait alors plus jamais
	// sauvegardé. APRÈS la capture, évidemment : sinon il n'y aurait rien à photographier.
	quitterSessionRunner();
	resetChrono();
	sprintCleanup(); // stoppe un éventuel sprint en cours (compte à rebours)
	revisionCleanup(); // remet à zéro le drapeau « révision en cours » (#63)
	leconTableauCleanup(); // retire les listeners hors #sheets du runner tableau (clavier #394, redimensionnement #711)
	partageCleanup(); // séance partagée (#734) : oublie la séance et annule un décodage en vol
	leconDivisionCleanup(); // division posée (#801) : écouteur du clavier natif retiré
	leconPoseeCleanup(); // opérations posées une par écran (#808) : « Vérifier » rendu à la fiche
	resultatCleanup(); // résultat reçu (#734) : annule un décodage en vol
	currentMode = null;
	currentLessonId = null;
	document.getElementById('sheets')!.innerHTML = '';
	const sc = document.getElementById('score')!;
	sc.classList.add('hidden');
	sc.textContent = '';
	const old = document.getElementById('resultBanner');
	if (old) old.remove();
}

// Masque les écrans « menu » (accueil, sélecteurs, profils, bilan/sprint, matières)
export function hideMenus() {
	[
		'home',
		'profils',
		'encadrant',
		'seance',
		'bilan-custom',
		'sprint-config',
		'matieres',
		'categories',
		'categorie',
		'ortho-liste',
	].forEach((id) => {
		const e = document.getElementById(id);
		if (e) e.style.display = 'none';
	});
}

// Rendus des vues (sans toucher à l'historique)
export function showHomeView() {
	resetSessionUI();
	setToolbar({ verify: false, home: false, profile: true, guide: true, accueil: true }); // accueil : profil + « ? » guide ; ni Vérifier ni Accueil
	hideMenus();
	document.getElementById('home')!.style.display = '';
	// Programme du jour (#440) : consomme une étape éventuellement terminée AVANT de
	// rendre l'accueil (carte à jour), et célèbre si le programme entier vient d'être fini.
	rafraichirProgramme();
	renderHomeStats();
	// Encart « Pour les parents » (#306 §7). Rendu ICI et nulle part ailleurs :
	// l'accueil est le seul écran où il a le droit d'apparaître, ce qui garantit à
	// lui seul qu'il ne surgira jamais pendant un exercice.
	rafraichirRappelSauvegarde();
	window.scrollTo({ top: 0, behavior: 'smooth' });
}
/* Écran « Programme du jour » (#440) : parcours composé par l'encadrant. Au retour
   d'un mode lancé depuis le programme, on résout d'abord l'attribution (et la
   récompense de complétion) ; s'il n'y a plus de programme applicable aujourd'hui,
   on rend la main à l'accueil (pas d'écran cul-de-sac). */
export function showSeanceView() {
	rafraichirProgramme();
	if (!vueProgramme()) {
		goHome();
		return;
	}
	resetSessionUI();
	setToolbar({ verify: false, home: true, profile: true });
	hideMenus();
	renderSeance(document.getElementById('seanceContent')!);
	document.getElementById('seance')!.style.display = '';
	window.scrollTo({ top: 0, behavior: 'smooth' });
}
/* Séance partagée reçue par lien (#734). Le décodage est asynchrone : l'écran se remplit
   quand il aboutit, et un changement d'écran entre-temps l'annule (`partageCleanup`). */
export function showEnvoiView(code: string) {
	resetSessionUI();
	setToolbar({ verify: false, home: true, profile: false });
	hideMenus();
	void afficherEnvoi(code, document.getElementById('sheets')!);
	window.scrollTo({ top: 0, behavior: 'smooth' });
}
/* Résultat d'une séance partagée (#734), lu par l'adulte. Cet écran n'écrit RIEN tant
   qu'on n'importe pas (critère 43) : ni programme du jour ni rappel de sauvegarde à
   rafraîchir, contrairement à l'accueil. La barre ne montre pas le profil actif (critère 18). */
export function showResultatView(code: string) {
	resetSessionUI();
	setToolbar({ verify: false, home: true, profile: false });
	hideMenus();
	void afficherResultat(code, document.getElementById('sheets')!);
	window.scrollTo({ top: 0, behavior: 'smooth' });
}
export function showProfilesView() {
	resetSessionUI();
	setToolbar({ verify: false, home: true, profile: true });
	hideMenus();
	renderPreferences();
	renderProfiles();
	document.getElementById('profils')!.style.display = '';
	window.scrollTo({ top: 0, behavior: 'smooth' });
}
/* Espace encadrant (#234) : vue adulte gatée. On masque le profil/XP de la barre
   (zone « pour les grands », signal de rupture) ; le retour se fait via le bouton
   « Retour à [prénom] » de la vue (ou Accueil). enterEncadrant gère le verrou PIN. */
export function showEncadrantView() {
	resetSessionUI();
	setToolbar({ verify: false, home: true, profile: false });
	hideMenus();
	document.getElementById('encadrant')!.style.display = '';
	enterEncadrant(document.getElementById('encadrantContent')!);
	window.scrollTo({ top: 0, behavior: 'smooth' });
}
export function showMatieresView() {
	resetSessionUI();
	setToolbar({ verify: false, home: true, profile: true });
	hideMenus();
	renderSubjects(document.getElementById('matieresContent')!);
	document.getElementById('matieres')!.style.display = '';
	window.scrollTo({ top: 0, behavior: 'smooth' });
}
export function showMatiereView(subjectId: string) {
	resetSessionUI();
	setToolbar({ verify: false, home: true, profile: true });
	hideMenus();
	renderCategories(
		document.getElementById('categoriesContent')!,
		subjectId,
		document.getElementById('categoriesTitle')!,
	);
	document.getElementById('categories')!.style.display = '';
	window.scrollTo({ top: 0, behavior: 'smooth' });
}
export function showCategorieView(categoryId: string) {
	resetSessionUI();
	setToolbar({ verify: false, home: true, profile: true });
	hideMenus();
	renderCategorie(
		document.getElementById('categorieContent')!,
		categoryId,
		document.getElementById('categorieTitle')!,
	);
	// Bouton « Retour » du haut : cible dynamique vers la matière parente.
	const cat = CATEGORIES.find((c) => c.id === categoryId);
	const back = document.getElementById('backCategorieTop') as HTMLElement | null;
	if (back && cat) back.dataset.subject = cat.subject;
	// L'orthographe (deux colonnes + sous-colonnes) profite de toute la largeur.
	document
		.getElementById('categorie')!
		.classList.toggle('categorie-ortho', categoryId === ORTHO_CATEGORY_ID);
	document.getElementById('categorie')!.style.display = '';
	window.scrollTo({ top: 0, behavior: 'smooth' });
}
function showOrthoListeView(listeId: string | null, title: string) {
	resetSessionUI();
	setToolbar({ verify: false, home: true, profile: true });
	hideMenus();
	document.getElementById('orthoListeTitle')!.textContent = title;
	renderOrthoListeForm(document.getElementById('orthoListeContent')!, listeId);
	document.getElementById('ortho-liste')!.style.display = '';
	window.scrollTo({ top: 0, behavior: 'smooth' });
}
function showOrthoNewView() {
	showOrthoListeView(null, 'Nouvelle liste');
}
function showOrthoEditView(id: string) {
	const lecon = listOrthoLecons(loadOrtho()).find((l) => l.id === id && l.source === 'liste');
	if (!lecon) {
		goCategorie(ORTHO_CATEGORY_ID);
		return;
	}
	showOrthoListeView(id, lecon.label);
}
function showOrthoRunView(id: string) {
	if (!listOrthoLecons(loadOrtho()).some((l) => l.id === id)) {
		goCategorie(ORTHO_CATEGORY_ID);
		return;
	}
	resetSessionUI();
	setToolbar({ verify: false, home: true, profile: false });
	hideMenus();
	startOrthoRun(id);
	// Le runner d'orthographe (dictée, atelier, tuiles…) est un écran d'EFFORT mais
	// ne pose pas currentMode → setToolbar n'a pas activé `session-active`. On le fait
	// ici pour masquer le pied de page (et son cookie) en pleine séance (#336). La
	// classe est retirée par le prochain setToolbar (au retour vers un écran de repos).
	document.body.classList.add('session-active');
	window.scrollTo({ top: 0, behavior: 'smooth' });
}
/* Page de relecture « Je relis mes mots » d'une liste (#80) : étude passive, pas un
   exercice → profil visible (comme un écran « menu »), ni Vérifier ni 🖨. */
function showOrthoRevoirView(id: string) {
	if (!listOrthoLecons(loadOrtho()).some((l) => l.id === id)) {
		goCategorie(ORTHO_CATEGORY_ID);
		return;
	}
	resetSessionUI();
	setToolbar({ verify: false, home: true, profile: true });
	hideMenus();
	renderOrthoRevoir(document.getElementById('sheets')!, id);
}
/* Relecture d'une SÉLECTION de mots (#618) : mots qui ont résisté pendant une révision
   espacée, pouvant venir de plusieurs listes. La sélection vit en mémoire et se consomme
   une seule fois — arriver ici par le hash direct, un rechargement ou le bouton Précédent
   n'a donc rien à afficher, et on rend la main à l'accueil (critère 21). */
function showOrthoRevoirSelectionView() {
	resetSessionUI();
	setToolbar({ verify: false, home: true, profile: true });
	hideMenus();
	if (!renderOrthoRevoirSelection(document.getElementById('sheets')!)) goHome();
}
/* Page « Lire le texte de la dictée » (#719) : étude passive, comme la relecture → profil visible, ni
   Vérifier ni 🖨. Une leçon sans texte (vidé entre-temps, hash tapé à la main) renvoie à
   son écran de choix de mode, d'où le bouton a disparu (critère 8). */
function showOrthoTexteView(id: string) {
	if (!listOrthoLecons(loadOrtho()).some((l) => l.id === id)) {
		goCategorie(ORTHO_CATEGORY_ID);
		return;
	}
	resetSessionUI();
	setToolbar({ verify: false, home: true, profile: true });
	hideMenus();
	if (!renderOrthoDicteeTexte(document.getElementById('sheets')!, id))
		location.hash = 'ortho-mode-' + id;
}
/* Écran de choix du mode d'une liste d'orthographe (#69). */
function showOrthoModeView(id: string) {
	const lecon = listOrthoLecons(loadOrtho()).find((l) => l.id === id);
	if (!lecon) {
		goCategorie(ORTHO_CATEGORY_ID);
		return;
	}
	resetSessionUI();
	setToolbar({ verify: false, home: true, profile: true });
	hideMenus();
	renderOrthoModeChoice(document.getElementById('sheets')!, id, lecon.label);
	window.scrollTo({ top: 0, behavior: 'smooth' });
}
export function showSprintConfigView() {
	resetSessionUI();
	setToolbar({ verify: false, home: true, profile: true });
	hideMenus();
	renderSprintConfigScreen(document.getElementById('sprintConfigContent')!);
	document.getElementById('sprint-config')!.style.display = '';
	window.scrollTo({ top: 0, behavior: 'smooth' });
}
export function showBilanCustomView(categoryId?: string) {
	resetSessionUI();
	setToolbar({ verify: false, home: true, profile: true });
	hideMenus();
	renderBilanConfigScreen(document.getElementById('bilanCustomContent')!, { categoryId });
	document.getElementById('backHomeBilanCustom')!.hidden = false;
	document.getElementById('bilan-custom')!.style.display = '';
	window.scrollTo({ top: 0, behavior: 'smooth' });
}
/* Éditeur d'un bilan favori (#778) : le composeur de l'enfant, ouvert par le crayon de
   l'espace encadrant. Le favori édité est en mémoire (`ui/bilan-edition.ts`) : arrivé ici
   sans lui (lien direct, rechargement, Précédent), on retourne à l'espace encadrant, qui
   repasse par son verrou, en remplaçant l'entrée pour ne pas boucler sur « Précédent ». */
function showBilanEditView() {
	resetSessionUI();
	setToolbar({ verify: false, home: true, profile: true });
	hideMenus();
	const affichage = afficherEditionFavori(document.getElementById('bilanCustomContent')!);
	if (affichage === 'absent') {
		location.replace('#' + RETOUR_EDITION_FAVORI);
		return;
	}
	// « Retour à l'accueil » mènerait chez l'enfant : on quitte l'éditeur par « Annuler ».
	document.getElementById('backHomeBilanCustom')!.hidden = true;
	document.getElementById('bilan-custom')!.style.display = '';
	// Formulaire gardé tel quel (changement de profil par la barre) : l'adulte reste où il
	// était, page non remontée. Le focus d'un rendu neuf, lui, est l'affaire de l'éditeur.
	if (affichage === 'conserve') return;
	window.scrollTo({ top: 0, behavior: 'smooth' });
}
/* Runner d'écran dédié de chaque type qui en a un (#734 : table typée sur `TypeRunner`,
   un type déclaré « runner » sans son lanceur ne compile pas). Les runners « dès qu'un
   mode est retenu » ne sont appelés qu'avec un mode (`seJoueEnRunner`), d'où le `!`. */
const RUNNERS: Record<TypeRunner, (id: string, mode: ExerciseMode | undefined) => void> = {
	probleme: runLeconProbleme,
	clicMot: runLeconClicMot,
	droiteGraduee: runLeconDroiteGraduee,
	deplacement: runLeconDeplacement,
	qcm: (id, mode) => runLeconQcm(id, mode!),
	qcmMulti: (id, mode) => runLeconQcmMulti(id, mode!),
	tuilesNombre: (id, mode) => runLeconTuiles(id, mode!),
	tuilesOrdre: (id, mode) => runLeconOrdre(id, mode!),
	tuilesTri: (id, mode) => runLeconTri(id, mode!),
	tableauConversion: (id, mode) => runLeconTableau(id, mode!),
	appariement: (id, mode) => runLeconAppariement(id, mode!),
	divisionPosee: runLeconDivisionPosee,
	posed: runLeconPosee,
};
export function runLecon(id: string) {
	const lesson = getLessonById(id);
	if (!lesson) {
		showHomeView();
		return;
	}
	// Cette leçon démarre : valide (ou invalide) la provenance mémorisée (#461). Le routeur
	// peut nous appeler sans déclencheur — accès direct au hash, Précédent/Suivant.
	activiteDemarree(id);
	// Mode retenu (choix #69) ou défaut du type d'exercice. Consommé une fois.
	const mode = pendingLeconMode ?? defaultMode(lesson.exerciseType);
	pendingLeconMode = null;
	// Type effectif du mode retenu (un type mono-mode passe `mode` = undefined et
	// génère son unique type). Sert à aiguiller vers le runner d'écran dédié.
	const t = lesson.exerciseType.generate({ mode }).type;
	// Formats à runner d'écran dédié (problème, « clique sur le mot », droite graduée,
	// QCM, tuiles, tableau, appariement…) : aiguillage par la table `JEU_PAR_TYPE`, la même
	// que celle de la séance partagée (#734). Un type mono-mode (mode = undefined) qui
	// produit un QCM ou des tuiles reste en fiche, comme avant.
	if (seJoueEnRunner(t, mode)) {
		RUNNERS[t](id, mode);
		return;
	}
	currentMode = 'lecon';
	currentLessonId = id;
	// Contexte de reprise : cette leçon devient « l'exercice en cours » (#63) — sauf sous
	// niveau imposé (#573), qui ne se reprend pas (cf. `cibleHash`).
	if (niveauImpose(id)) clearResumeCtx();
	else
		setResumeCtx({
			key: leconKey(id),
			mode: 'lecon',
			label: labelLecon(lesson, niveauLecon(lesson)),
			icon: SUBJECT_ICON[lesson.subject] ?? 'book-open',
			categoryId: lesson.category,
			relaunch: { type: 'lecon', lessonId: id },
		});
	const ctx = createRenderContext();
	setRenderCtx(ctx);
	// Aiguille math (rendu riche) / autres matières (texte). Le MODE retenu est transmis
	// (#717) : une leçon peut proposer deux modes tenus par ce même rendu de fiche (écrire
	// un nombre en chiffres romains / le lire), et la fiche les ignorait jusqu'ici — les
	// modes alternatifs avaient tous un runner d'écran à eux, qui recevait déjà le mode.
	const fiche = buildLessonFiche(id, undefined, ctx, mode);
	document.getElementById('sheets')!.innerHTML =
		html`<div class="page">${fiche}<p class="foot print-only">Ludaskia</p></div>`.balisage;
	afterStart();
	// Étayage de la notion (#490) : bouton persistant, puis exemple d'avant-série. La fiche
	// n'a pas d'aide au geste à laisser passer d'abord (elle n'a pas de widget).
	brancherEtayageEcran(document.querySelector<HTMLElement>('#sheets .fiche'), lesson, mode);
}
/* Révision : on rejoue uniquement les items ratés (aucun enregistrement). */
export function runRevision(items: Item[]) {
	currentMode = 'revision';
	currentLessonId = null;
	const ctx = createRenderContext();
	setRenderCtx(ctx);
	const grid = html`<div class="grid c3">${joindre(items.map((it) => html`<div class="op">${renderItem(it, ctx)}</div>`))}</div>`;
	document.getElementById('sheets')!.innerHTML = html`<div class="page">
    <p class="fiche-title">Révision — tes erreurs</p>
    <p class="fiche-sub">Reprends les calculs que tu n'avais pas réussis.</p>
    ${grid}<p class="foot print-only">Ludaskia</p></div>`.balisage;
	afterStart();
}
export function afterStart() {
	sessionRecorded = false;
	sessionErreursLoggees = false; // nouvel essai → erreurs re-journalisables une fois (#391)
	hideMenus();
	const sc = document.getElementById('score')!;
	sc.classList.add('hidden');
	sc.textContent = '';
	setToolbar({ verify: true, home: true, profile: false, print: true }); // exercice : pas de profil, 🖨 dispo
	startChrono();
	window.scrollTo({ top: 0, behavior: 'smooth' });
	// Droit de passer (#467) : rappelle en tête de fiche qu'une réponse peut rester vide.
	// Vaut pour TOUS les écrans à champs qui passent par ici — leçon en saisie, bilan
	// express, bilan complet, reprise des erreurs. Posé AVANT `bindConsigneTts` : l'astuce
	// ne porte volontairement pas de `data-tts` (sinon elle capterait la lecture auto).
	afficherAstuceReponseVide();
	bindConsigneTts(document.getElementById('sheets')!); // bouton « Écouter » sur la consigne (#42)
	// × ÷ 10 100 avec des décimaux (#756) : la feuille prend dès maintenant la place du
	// tableau de correction, pour ne pas s'élargir d'un coup à la vérification.
	reserverPlaceRang(
		document.querySelectorAll<HTMLInputElement>('#sheets input.ans'),
		renderCtx.items,
	);
	// Confort de saisie : on place le curseur sur le premier calcul.
	const first = document.querySelector('#sheets input') as HTMLInputElement | null;
	// Grille de multiplication CM1 (#800) : son premier champ est une retenue, tout en haut ;
	// jamais de focus automatique sur une retenue → la première case à calculer.
	const grilleCm1 = grilleCm1De(first);
	const cible = (grilleCm1 && premiereCaseCm1(grilleCm1)) || first;
	// Suite de dessins (#826, B6) au-dessus du premier champ : jamais de focus automatique sur
	// un champ, le clavier de la tablette couvrirait les dessins à observer avant de répondre.
	// Le focus va alors au titre de la fiche (A2) : le bouton de mode touché a disparu, et le
	// laisser sur `body` renverrait le clavier et le lecteur d'écran en haut du document.
	if (!cible) return;
	if (dessinsAvant(cible)) focaliserTitreFiche();
	else focaliserSansDefiler(cible);
}

/** Titre de la fiche focalisable par programme seulement (`tabindex="-1"`), sans défiler. */
function focaliserTitreFiche(): void {
	const titre = document.querySelector<HTMLElement>('#sheets .fiche-title');
	if (!titre) return;
	titre.tabIndex = -1;
	titre.focus({ preventScroll: true });
}

/** Une suite de dessins (`.motifs`) précède-t-elle ce champ dans la feuille ? Condition sur
 *  le contenu, pas sur l'appareil (B6). */
function dessinsAvant(champ: HTMLElement): boolean {
	const motifs = document.querySelector('#sheets .motifs');
	return !!motifs && !!(motifs.compareDocumentPosition(champ) & Node.DOCUMENT_POSITION_FOLLOWING);
}
