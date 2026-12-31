/* ============================================================
   Mode Révision (issue #45) : rejoue les éléments « dus » selon la
   répétition espacée, REGROUPÉS PAR CATÉGORIE (jamais en alternance
   inter-matières). Un élément à la fois ; chaque réponse met à jour
   l'état SR (et donne 1 XP si réussie). Pas de chrono, pas de record.
   Chaque erreur est journalisée pour l'espace encadrant (#391, mode 'revision').
   Rendu selon la nature : maths = saisie, conjugaison = QCM,
   orthographe = mot caché (on regarde — avec écoute possible —, puis on écrit ;
   à l'erreur, on rebascule sur l'atelier du mot, comme à l'entraînement).
   Chaque question offre en outre une SORTIE DE SECOURS assumée — « Je ne sais pas,
   montre-moi » (#467) — traitée comme une réponse fausse (cf. plus bas).
   ============================================================ */
import { ttsAttr } from '../core/tts-text';
import { bindConsigneTts, bindEcouteMot } from './consigne-tts';
import { focaliserChamp } from './anti-suggestion';
import { dicter, dicteeDisponible, stopTts } from './tts';
import { renderAtelier } from './ortho-atelier';
import { enonceJournalOrtho } from '../core/orthographe/exercise';
import { consigneRenforceeHTML } from './consigne-renforcee';
import { icon } from './icon';
import { getLessonById } from '../core/catalog';
import { niveauLecon } from '../core/niveau-actif';
import { labelLecon, effectiveLevel } from '../core/levels';
import type { SchoolLevel } from '../core/catalog';
import { questionDeRevision, type QuestionRevision } from '../core/revision-question';
import { PONCT_MOTS } from './ponctuation-view';
import { mathInline } from '../core/fraction-text';
import { texteCorrection } from '../core/correction-saisie';
import type { Item } from '../core/items';
import { correctionRangHTML } from './changement-rang';
import { explicationChangementRang } from '../core/changement-rang';
import {
	ariaChamp,
	checkItemAnswer,
	clavierDecimal,
	createRenderContext,
	enonceMisEnFormeHTML,
	formatChampReponse,
	saisieGroupee,
	enonceEcranHTML,
	figureBlock,
	renderItem,
	TEXT_ANSWER_INPUT_ATTRS,
	trouAnnonceHTML,
} from '../core/items';
import { loadOrtho, saveOrtho, avancerMotRevision, motsDeListe } from '../core/orthographe/store';
import { journaliserPaliersOrtho } from '../core/orthographe/paliers';
import { groupeOrthoDuMot } from '../core/orthographe/lessons';
import { diffCorrect } from '../core/orthographe/diff';
import {
	prochaineActivite,
	activiteProgressive,
	validerMode,
	listeEtoilee,
} from '../core/orthographe/runner';
import { etatNeuf } from '../core/revision';
import type { OrthoState, MotOrtho, ModeOrtho, ListeOrtho } from '../core/orthographe/types';
import { monterTacheOrtho, nettoyerTaches, type OptionsTache } from './ortho-taches';
import {
	loadLessonRevisions,
	loadLessonRevisionsBasNiveau,
	avancerLessonRevision,
	addXP,
	recordRun,
	recordLessonStats,
	recordSessionActivity,
	getXP,
	niveauDepuisXP,
} from '../core/progress';
import { recompensesFin, type CelebEntry } from '../core/recompenses-fin';
import { announceRewards } from './effects';
import { selectDueGroups } from '../core/revision-select';
import type { NotionRecap } from '../core/recap-notions';
import { noterNotions, notionLecon, notionGroupe, recapAutonomeHTML } from './recap-seance';
import { getRevisionPlafond } from '../core/profiles';
import {
	setToolbar,
	hideMenus,
	goHome,
	goOrthoRevoirMots,
	setCurrentMode,
	setCurrentLessonId,
} from './navigation';
import { motsDifficilesHTML, bindMotsDifficiles, type MotDifficile } from './mots-difficiles-view';
import { bindTuileInteraction } from './tuile-interaction';
import { bindAppariement } from './appariement';
import { bindClicMot } from './clic-mot-interaction';
import { bindSegmentMot } from './segment-mot-interaction';
import { annoncerDans, bindDeplacement, hoteDeplacementHTML } from './deplacement-vue';
import {
	attendueDeplacement,
	consigneEcran,
	enonceJournal as enonceDeplacement,
	figureGrille,
	parleExercice,
} from '../core/deplacement-lecon';
import {
	renderProblemeBoardHTML,
	corrigerEtapesProbleme,
	revelerEtapesProbleme,
	PROB_STATUS_HTML,
} from './lecon-probleme';
import { brouillonHTML, bindBrouillon } from './brouillon';
import { monterBoutonAide, maybeAutoAide } from './aide-exercice';
import {
	etayageDisponible,
	exemplePoseeRejouable,
	lienEtayageHTML,
	ouvrirEtayage,
	type EtayageDemande,
} from './etayage-panneau';
import { AIDE_PREMIER, blocCorrection, brancherPotence, hotePotenceHTML } from './potence';
import {
	attendueDivision,
	corrigerDivision,
	egaliteDivision,
	operationDivision,
	potenceVide,
	type Division,
} from '../core/division-posee';
import { grilleCm1De, ordreSaisieCm1, poserBlocsARevoir } from './posee-cm1';
import { decouperSaisieMultiplication } from '../core/posee-lignes';
import { typeAideDuGeste } from '../core/aide';
import { capterErreur, libelleChoix } from './erreur-capture';
/* « Je ne sais pas, montre-moi » (#467) : fond COMMUN avec le mode leçon
   (ui/lecon-passer.ts, mêmes fonctions) — libellé du lien, ton du verdict, désarmement du
   widget, annonce non visuelle, entrée de journal « n'a pas essayé ». La révision n'en est
   qu'un habillage (`.rev-*`, `#revAfter`), pas une seconde implémentation : c'est la
   divergence des deux copies qui avait laissé cinq de ses formats MUETS pour un lecteur
   d'écran alors que les runners de leçon étaient déjà corrigés. */
import {
	annoncerRevelation,
	annoncerStatut,
	capterPasse as capterPasseNeutre,
	lienPasserHTML,
	ligneRevelation,
	REVEAL_LAB,
	REVELATION_EN_PLACE,
} from './revelation-neutre';
import { figerScene } from './figeage';
import {
	ordreErreur,
	motsMalClasses,
	pairesErreur,
	analyserResultatPosee,
	attendueItem,
	attendueIntervalle,
	enonceEtapeLisible,
	journalMultiplication,
	type ResultatPosee,
} from '../core/erreur-representation';
import { reponseLisible } from '../core/signes';
import { joindrePhrase, libelleCible } from '../data/francais/grammaire-clic-mot';
import { html, type SafeHtml, VIDE, joindre, drapeau, attribut, brut } from '../core/html';
import { estDessinPropose } from '../core/figures';
import { formatReponseRevelee } from '../core/nombres';
import { attenduEtapeTexte } from '../core/probleme-etapes';
import { chiffrePoseJuste, grillePoseeJuste } from '../core/regles-justesse';

// `consigne` (#186) : libellé de la leçon, affiché au-dessus de l'exercice pour
// dire ce qu'on attend (le HUD ne montre que la catégorie). Absent pour les mots
// d'orthographe, qui portent déjà leur propre consigne.
// `niveau` (#232) : niveau de STOCKAGE de l'état SR, présent seulement pour un élément
// d'entretien du niveau inférieur (un CE2 encore en consolidation chez un CM1). Il
// commande la GÉNÉRATION (l'exercice doit sortir au niveau où la notion est entretenue,
// pas au niveau actif) ET la réécriture de l'état (`avancerLessonRevision`) : sans lui, la
// réussite s'inscrirait sur la clé du niveau actif et l'entrée basse resterait due à jamais.
// Volontairement porté par le tronc commun du RevItem, pas par chaque variante : tous les
// formats sont concernés, et l'oublier dans une seule aurait suffi à casser l'invariant.
type RevItem = { groupLabel: string; consigne?: string; niveau?: SchoolLevel } & (
	QuestionRevision | { kind: 'word'; wordId: string; mot: string }
);

let items: RevItem[] = [];
let idx = 0;
let score = 0;
// Réponses de la session agrégées par leçon (#541) : alimentent la fenêtre de performance
// récente en fin de session, comme le fait le sprint. Ne concerne que les items de LEÇON —
// les mots d'orthographe ont leur propre modèle d'acquisition (validation par mode).
let perLesson: Record<string, { ok: number; total: number }> = {};
let ortho: OrthoState;
// MOTS d'orthographe qui ont résisté pendant la session (#618), dans l'ordre de
// rencontre et sans doublon. Deux chemins l'alimentent, et seulement eux : l'échec
// d'une saisie (qui bascule ici DIRECTEMENT sur la correction guidée — la révision ne
// laisse qu'un essai par item) et le bouton « Je ne sais pas, montre-moi » (#467), qui
// montre le mot sans passer par l'atelier mais compte quand même comme mot difficile.
// Les items de LEÇON ratés n'y entrent pas : ils relèvent du récap de notions (#537).
// En mémoire uniquement, remis à zéro au démarrage d'une session.
let motsDifficiles: MotDifficile[] = [];
function noterMotDifficile(wordId: string, mot: string): void {
	if (!motsDifficiles.some((m) => m.id === wordId)) motsDifficiles.push({ id: wordId, mot });
}
// Voix de synthèse de l'APPAREIL, lue une fois à l'ouverture (#640). Elle décide de la
// tâche servie à un mot dû en dictée : la dictée si elle est là, le mot caché sinon —
// jamais l'écran de sortie du parcours, qui ferait quitter une session multi-matières
// (critère 19). Elle ne peut que RETOMBER en cours de séance (voix distante coupée en
// plein vol), jamais remonter : l'escalier d'un mot ne doit pas s'éloigner sous ses pieds
// au gré du réseau.
let voixDispo = false;
// La même disponibilité, FIGÉE à l'ouverture, pour les deux instantanés d'étoile de liste
// ci-dessous. Sans elle, une voix qui disparaît en cours de séance ferait paraître
// « prêtes » des listes dont la dictée n'est plus requise (`modesRequis`), et l'écran de
// fin célébrerait un travail qui n'a pas eu lieu.
let voixEtoile = false;
// Listes d'orthographe DÉJÀ étoilées à l'ouverture (#640, critère 13) : témoin qui permet
// de n'annoncer, en fin de séance, que celles qui viennent de basculer.
let listesEtoileesAvant = new Set<string>();
let active = false; // une révision est-elle EN COURS ? (garde-fou de sortie, #63)
let startTs = 0; // début de la session (durée enregistrée à la fin, #178)
// Niveau au DÉMARRAGE de la session (#659) : le seul moyen de savoir, à la fin, si un
// palier a été franchi pendant celle-ci. Lu ici et pas ailleurs — l'XP monte item par item.
let niveauAvant = 0;

// Exposé pour le garde-fou de sortie ; remis à zéro en quittant la vue.
export const isRevisionRunning = () => active;
export const revisionCleanup = () => {
	active = false;
};

export function runRevisionEspacee(): void {
	setCurrentMode('revision'); // non enregistré comme un bilan (pas de record)
	setCurrentLessonId(null);
	hideMenus();
	setToolbar({ verify: false, home: true, profile: false });
	ortho = loadOrtho();
	nettoyerTaches(); // aucun mot d'une séance précédente à retracer au resize
	// Voix lue UNE fois pour toute la séance (cf. `voixDispo`), et non au moment de servir
	// la tâche : c'est ce qui rend la tâche due DÉTERMINISTE (critère 24).
	voixDispo = dicteeDisponible();
	voixEtoile = voixDispo;
	listesEtoileesAvant = new Set(ortho.listes.filter(estEtoilee).map((l) => l.id));
	// Plafond réglé par profil dans l'espace encadrant (#439) ; défaut 12 si non réglé
	// (fallback + bornage assurés par getRevisionPlafond). Le 5e argument ouvre l'entretien
	// du niveau inférieur (#232) : une dose plafonnée de notions encore en consolidation au
	// niveau précédent, prise DANS le plafond (la charge d'une séance ne change pas).
	const groups = selectDueGroups(
		ortho,
		loadLessonRevisions(),
		Date.now(),
		getRevisionPlafond(),
		loadLessonRevisionsBasNiveau(),
	);
	items = [];
	// Niveau de stockage de l'élément en cours de construction (#232) : `pousser` l'attache à
	// TOUT format empilé, pour qu'aucune branche ne puisse l'oublier — un seul oubli suffirait
	// à faire avancer la mauvaise clé et à laisser l'entrée du niveau inférieur due à jamais.
	let niveauDu: SchoolLevel | undefined;
	const pousser = (r: RevItem) => items.push(niveauDu ? { ...r, niveau: niveauDu } : r);
	for (const g of groups) {
		for (const it of g.items) {
			niveauDu = it.kind === 'lesson' ? it.niveau : undefined;
			if (it.kind === 'word') {
				const m = ortho.banque[it.id];
				if (m) pousser({ groupLabel: g.label, kind: 'word', wordId: it.id, mot: m.mot });
				continue;
			}
			const lesson = getLessonById(it.id);
			if (!lesson) continue;
			// Calibrage au niveau effectif (#225). Un élément d'entretien sort au niveau où la
			// notion est entretenue (#232), pas au niveau actif : le rejouer plus dur n'entretient
			// pas le niveau inférieur, et son état SR avancerait sur une échelle qui n'est pas la
			// sienne. `effectiveLevel` garde le clamp habituel (leçon dont les niveaux ont changé).
			const level = it.niveau ? effectiveLevel(lesson, it.niveau) : niveauLecon(lesson);
			// Forme de la question (QCM, tuiles, widget riche, saisie) : core/revision-question.ts.
			const q = questionDeRevision(lesson, level);
			// Consigne affichée = libellé de la leçon (#186), résolu au niveau joué (#436).
			if (q) pousser({ groupLabel: g.label, consigne: labelLecon(lesson, level), ...q });
		}
	}
	idx = 0;
	score = 0;
	perLesson = {};
	motsDifficiles = []; // nouvelle session → nouveau rappel de fin (#618)
	active = false;
	const sheets = document.getElementById('sheets')!;
	if (!items.length) {
		sheets.innerHTML = html`<div class="revision"><div class="rev-done">
      <div class="rev-done-big">👍</div>
      <div class="rev-done-lab">Rien à réviser pour l'instant !</div>
      <div class="rev-done-sub">Reviens un autre jour : les notions à entretenir réapparaîtront ici.</div>
      <div class="rev-actions"><button class="rev-btn" id="revHome">${icon('house')} Accueil</button></div>
    </div></div>`.balisage;
		document.getElementById('revHome')!.addEventListener('click', goHome);
		return;
	}
	active = true; // révision réellement en cours (au moins un élément à réviser)
	startTs = Date.now();
	niveauAvant = niveauDepuisXP(getXP()); // référence de l'annonce de fin (#659)
	sheets.innerHTML = html`<div class="revision">
    <div class="rev-hud">
      <span class="rev-prog" id="revProg"></span>
      <span class="rev-cat" id="revCat"></span>
    </div>
    <!-- tabindex -1 : la carte reçoit le focus à chaque question (cf. focaliserQuestion).
         Le NŒUD survit à la séance, son CONTENU est remplacé — « Continuer ▶ » compris,
         qui portait le focus — donc sans ce rattrapage le focus retombe sur le body. -->
    <div class="rev-stage" id="revStage" tabindex="-1"></div>
    <!-- Région live FIXE (#467) : elle porte le VERDICT d'un item — révélé à la demande comme
         juste ou faux — pour les formats dont le widget n'annonce rien (saisie, QCM, mot,
         opération posée, tuile, rangement).
         Posée ici, HORS de #revStage : le verdict d'une réussite (saisie, QCM, posée) ou
         d'un mot remplace tout le stage, donc une région rendue dans la question serait
         détruite dans le même souffle que son texte — rien ne serait annoncé, exactement le
         défaut qu'on corrige. Un seul nœud pour toute la séance (id fixe, vidé à chaque
         question par renderCurrent). -->
    <p class="sr-only" id="revStatus" role="status" aria-live="polite" aria-atomic="true"></p>
  </div>`.balisage;
	bindEnter(); // une seule fois : #revStage persiste d'une question à l'autre
	renderCurrent();
	window.scrollTo({ top: 0, behavior: 'smooth' });
}

function updateHud() {
	const prog = document.getElementById('revProg');
	const cat = document.getElementById('revCat');
	if (prog) prog.textContent = `${idx + 1} / ${items.length}`;
	if (cat) cat.textContent = items[idx].groupLabel;
}

/* Vide la région live fixe (#revStatus). Elle survit à la question (elle vit hors de
   #revStage) : sans ce nettoyage, un lecteur d'écran qui explore la page relirait la réponse
   révélée à la question PRÉCÉDENTE. La vider garantit aussi que le prochain message soit un
   vrai CHANGEMENT (deux annonces identiques d'affilée seraient avalées). */
function viderStatut(): void {
	const statut = document.getElementById('revStatus');
	if (statut) statut.textContent = '';
}

/* Écrit dans la région fixe, vidée d'abord : le même message redit (deuxième « Valider » à
   vide) doit être relu, et une région qui garde son texte ne réannonce rien. */
function direStatut(message: string): void {
	viderStatut();
	const statut = document.getElementById('revStatus');
	window.setTimeout(() => {
		if (statut?.isConnected && statut.textContent === '') statut.textContent = message;
	}, 50);
}

/* Lève le figeage posé sur la question précédente (#467, #543). Indispensable, et propre à
   la révision : `#revStage` SURVIT d'une question à l'autre (seul son contenu est remplacé —
   c'est ce qui permet de câbler Entrée une seule fois, cf. bindEnter), donc une classe
   d'ÉTAT posée sur la carte reste collée pour toute la séance. Le mode leçon n'a pas ce
   défaut : sa scène (`.sprint-stage`) est reconstruite à chaque question, `.lecon-fige`
   part avec. Sans ce nettoyage, une question à widget tranchée (`figerCarte`, sur
   « Valider » comme sur « Je ne sais pas, montre-moi ») rendait TOUTES les questions
   suivantes inertes — `pointer-events: none` sur tout ce qui n'est pas `#revAfter` : plus
   un choix de QCM ni même le lien de déblocage cliquables, seuls les boutons « Écouter »
   (exclus du figeage) répondant encore. L'enfant n'avait plus qu'à quitter la séance.
   Seule la CLASSE est à lever : les éléments désarmés partent avec le contenu remplacé, et
   le figeage ne touche jamais le nœud `#revStage` lui-même. */
function degelerStage(): void {
	document.getElementById('revStage')?.classList.remove('rev-stage--fige');
}

function renderCurrent() {
	nettoyerTaches(); // on quitte un éventuel mot affiché : plus rien à retracer
	updateHud();
	viderStatut();
	degelerStage();
	const it = items[idx];
	// × ÷ 10 100 avec des décimaux (#756) : la carte prend dès la question la largeur du
	// tableau de correction, pour ne pas s'élargir d'un coup à l'erreur (designer). Le
	// stage survit d'une question à l'autre : la classe se pose ou se lève à chaque fois.
	document
		.getElementById('revStage')
		?.classList.toggle('rang-place', it.kind === 'num' && !!it.item.changementRang);
	if (it.kind === 'qcm') renderQcm(it);
	else if (it.kind === 'word') renderMotOrtho(it);
	else if (it.kind === 'tuile') renderTuile(it);
	else if (it.kind === 'ordre') renderOrdre(it);
	else if (it.kind === 'tri') renderTri(it);
	else if (it.kind === 'appariement') renderAppariement(it);
	else if (it.kind === 'probleme') renderProbleme(it);
	else if (it.kind === 'clicMot') renderClicMot(it);
	else if (it.kind === 'deplacement') renderDeplacement(it);
	else if (it.item.kind === 'posed') renderPosed(it);
	else if (it.item.division) renderDivision(it, it.item.division);
	else renderNum(it);
	bindConsigneTts(document.getElementById('revStage')!); // bouton « Écouter » (#42)
	focaliserQuestion();
	// APRÈS le focus, jamais avant — même ordre que `demarrerRunner` et pour la même
	// raison : la bulle d'aide est une modale qui prend le focus et le rend à la fermeture.
	// Focaliser la carte ensuite le lui volerait et casserait son piège de focus.
	monterAide(it);
}

/* Pose le focus sur la question qu'on vient de rendre (#528). MÊME défaut qu'au runner de
   leçon, en pire : `renderCurrent` remplace tout le contenu de `#revStage`, « Continuer ▶ »
   (`#revNext`, rendu DANS `#revAfter`, lui-même dans le stage) y compris — or c'est lui qui
   portait le focus. Mesuré avant correctif : le focus retombait sur `<body>` à CHAQUE
   question, la première comprise, puisque la révision n'a pas d'équivalent du
   `demarrerRunner` qui focalise `#sheets` à l'ouverture d'un écran de leçon.

   Et le coût est plus élevé ici qu'en leçon : une séance de révision enchaîne des items de
   LEÇONS et de FORMATS différents, donc la consigne change presque à chaque question
   (« Clique sur l'adjectif », puis « Clique sur tous les déterminants »…). Un enfant au
   lecteur d'écran répondait à la consigne précédente. La région live `#revStatus` ne
   rattrapait rien : elle est VIDÉE à chaque question (`viderStatut`), exprès, pour ne pas
   relire la réponse révélée de la question d'avant.

   On focalise la CARTE et non la seule consigne (contrairement au runner, qui vise
   `.lclic-consigne`) : en révision, c'est le FORMAT lui-même qui change d'une question à
   l'autre, pas seulement le libellé — il n'y a donc pas de nœud de consigne commun aux dix
   mécaniques, et il faut de toute façon annoncer plus que la phrase de consigne.

   RESPECTE LE FOCUS DÉJÀ POSÉ par le rendu : la saisie (`focaliserChamp(#revInput)`) et le
   problème (premier `.prob-input`) mettent le curseur dans leur champ, ce qui vaut mieux
   que la carte — l'enfant peut taper tout de suite. On ne le leur reprend pas. */
function focaliserQuestion(): void {
	const stage = document.getElementById('revStage');
	if (!stage || stage.contains(document.activeElement)) return;
	stage.focus({ preventScroll: true });
}

/* Pose l'aide du geste sur la carte, comme les runners de leçon le font sur la leur.
   La révision monte les MÊMES widgets (#186/#345/#466), donc les mêmes gestes — mais
   elle les sert hors de leur leçon, souvent des semaines plus tard : sans ce rappel,
   l'enfant qui a oublié comment RECTIFIER (retoucher un mot pour le désélectionner,
   toucher une tuile posée pour la reprendre…) n'a aucun moyen de le retrouver, et une
   fausse manœuvre devient une réponse fausse. Le bouton « ampoule » est reposé à chaque
   item (le rendu remplace tout `#revStage`) et suit donc le type de l'item courant ;
   la bulle automatique ne s'ouvre qu'au 1er geste de ce type jamais vu par le profil.
   Le type d'aide vient de la table partagée (`typeAideDuGeste`, core/aide.ts) : aucune
   pour une saisie, un QCM ou un mot d'orthographe, où il n'y a pas de geste à apprendre. */
function monterAide(it: RevItem): void {
	const stage = document.getElementById('revStage')!;
	const type = typeAideDuGeste(it);
	// Le couloir réservé au bouton n'a de sens que si le bouton est là (styles).
	stage.classList.toggle('rev-stage--aide', !!type);
	if (!type) return;
	monterBoutonAide(stage, type);
	maybeAutoAide(type);
}

/* Consigne (#186) : libellé de la leçon, affiché au-dessus de l'exercice (le HUD
   ne montre que la catégorie). Vide pour les items sans consigne (mots). */
function consigneHTML(it: RevItem): SafeHtml {
	return it.consigne ? html`<div class="rev-consigne">${it.consigne}</div>` : VIDE;
}

/* ---------- « Je ne sais pas, montre-moi » (#467) ----------
   Sortie de secours de la révision : l'enfant coincé peut demander à VOIR la réponse,
   au lieu de subir la question ou d'abandonner toute la séance (seule issue jusqu'ici).
   Ce n'est PAS un « passer » gratuit : le chemin d'enregistrement est exactement celui
   d'une réponse fausse — recul d'un cran en répétition espacée et 0 XP via
   `recordGrade(false)`, appelé UNE fois — l'item n'est pas rejoué dans la séance
   (`items` est figé au lancement) et l'erreur est journalisée pour l'encadrant, mais
   marquée « n'a pas essayé » (`sansTentative`) : un aveu d'ignorance n'est pas une
   faute de raisonnement, et le distinguer évite de faire croire à une confusion qui
   n'existe pas. Seul le VERDICT change : un 3e état NEUTRE, ni ✓ ni ✗ (cf. verdictHTML).

   Présent sur tous les chemins où l'on peut rester coincé — QCM compris (un « je ne
   sais pas » honnête renseigne mieux la répétition espacée qu'une devinette qui simule
   la maîtrise) et surtout sur les widgets, dont « Valider » reste inactif tant que le
   geste n'est pas complet : on peut être bloqué par le GESTE et pas par la notion.
   Exclu des deux seules phases où il n'a pas de sens : la phase « on regarde le mot »
   (le mot est sous les yeux) et l'atelier de correction (déjà une correction). */

/* Le lien de déblocage : markup et libellé communs aux deux écrans (lienPasserHTML), la
   révision n'y met que sa classe (.rev-giveup, discret par le style et non par la taille de
   cible) et son id, repère des specs e2e. C'est un `<button type="button">`, JAMAIS un
   `<a>` : le raccourci Entrée de #revStage ferait un preventDefault sur un lien et
   détournerait la touche vers Valider/Continuer. */
function giveUpHTML(): SafeHtml {
	return lienPasserHTML('rev-giveup', 'revGiveUp');
}

/* Bloc de décision d'une question : « Valider », puis EN DESSOUS le lien de déblocage —
   dans cet ordre en DOM comme au clavier, la validation restant la première action
   atteinte. `validerInactif` : les widgets démarrent avec « Valider » désactivé (réponse
   incomplète) ; le lien, lui, est TOUJOURS actif, c'est tout son intérêt. */
function decideHTML(validerInactif = false): SafeHtml {
	return html`<div class="rev-decide">
      <div class="rev-actions"><button class="rev-btn" id="revValidate"${validerInactif ? drapeau('disabled') : ''}>Valider</button></div>
      ${giveUpHTML()}
    </div>`;
}

/* Câble le lien rendu par `decideHTML` / `giveUpHTML`. `reveler` fait le travail propre
   au format : journaliser, neutraliser le widget, composer le panneau de révélation. */
function wireGiveUp(reveler: () => void): void {
	document.getElementById('revGiveUp')?.addEventListener('click', reveler);
}

/* Journalise un item PASSÉ, sous le mode 'revision' (cf. revelation-neutre.ts pour la
   règle : réponse donnée vide + marqueur `sansTentative`). */
function capterPasse(o: {
	text: string;
	figure?: SafeHtml;
	attendue: string;
	lessonId: string | null;
}): void {
	capterPasseNeutre({ ...o, mode: 'revision' });
}

/* Fige la carte d'une question tranchée (#543), sur ses DEUX chemins : « Valider » (APRÈS
   `ctrl.verify()` ou la correction du problème, qui ont posé leurs marques) et « Je ne sais
   pas, montre-moi ». Une seule façon de figer, donc un seul état d'interaction possible
   pour une question tranchée. `#revAfter` (verdict + « Continuer ») en est exclu ; le geste
   et ses exceptions (chrome, brouillon) sont dans ui/figeage.ts. Sert aussi, depuis #503, à
   figer la question d'une saisie, d'un QCM ou d'une opération posée après une erreur ou une
   révélation : champ et choix restent lisibles, plus actionnables. Levé à la question
   suivante par `degelerStage`. */
function figerCarte(stage: HTMLElement): void {
	figerScene({ scene: stage, classeFige: 'rev-stage--fige', apres: '#revAfter' });
}

/* Zone d'après-validation des formats SANS widget (saisie, QCM, opération posée) : le bloc
   de décision y vit avant la réponse, le verdict ensuite. Jusqu'à #503, le verdict de ces
   formats remplaçait toute la carte — question comprise : l'enfant lisait « La bonne
   réponse : 9 » sans plus savoir à quoi il avait répondu, ni ce qu'il avait répondu. Ils
   s'écrivent désormais SOUS la question figée, comme ceux des widgets ; `.rev-apres` ne fait
   qu'espacer les lignes de ce verdict plus long (rappel, verdict, « Continuer »). */
function apresHTML(contenu: SafeHtml): SafeHtml {
	return html`<div id="revAfter" class="rev-apres">${contenu}</div>`;
}

/* Enregistre le passage et affiche le verdict NEUTRE. `cible` : 'stage' pour le mot
   d'orthographe, dont le verdict remplace toute la carte (sa question est une dictée ou un
   mot caché : rien à réafficher), 'after' pour les formats qui gardent leur question
   visible à côté de la solution (#revAfter) — widgets, et depuis #503 saisie, QCM et
   opération posée. `correctLu` : ce que l'annonce DIT de `correct` quand l'écran le montre
   sous une forme qui ne se lit pas telle quelle (fraction d'un QCM : « six huitièmes », pas
   « 6/8 ») ; à défaut, l'annonce reprend `correct`. */
type Passage = {
	cible: 'stage' | 'after';
	correct?: string;
	correctLu?: string;
	extra?: SafeHtml;
	/** Phrase dite après la réponse quand `extra` montre une explication OUVERTE (le tableau
	 *  du changement de rang, #756) : sans elle, l'écran l'affiche et le lecteur d'écran la tait. */
	extraLu?: string;
	parIntervalle?: boolean;
};

function passerItem(o: Passage): void {
	// Étayage de la notion (#490) : c'est ici que l'enfant RÉCLAME de l'aide — le meilleur
	// moment, et celui où la méthode doit passer AVANT la réponse nue, sinon il lit le
	// résultat et saute l'explication. Le panneau franchi (ou absent, ou écarté d'un geste),
	// on reprend le verdict habituel de #467, inchangé.
	const demande = etayageDemande();
	if (demande) {
		ouvrirEtayage({ ...demande, onFerme: () => verdictPasse(o) });
		return;
	}
	verdictPasse(o);
}

function verdictPasse(o: Passage): void {
	recordGrade(false); // recul d'un cran en répétition espacée + 0 XP, exactement une fois
	// Annonce non visuelle : la région du WIDGET si l'item en monte une (tri, appariement,
	// clic-mot, problème — leur contenu est plus riche), sinon la région fixe #revStatus.
	// La priorité et le repli vivent dans le module partagé : c'est ce qui garantit qu'un
	// format sans widget bavard ne redevienne pas muet ici tout en restant annoncé en leçon.
	annoncerRevelation({
		scope: document.querySelector('.revision'),
		repli: '#revStatus',
		message: o.correct
			? `${o.parIntervalle ? 'Une réponse possible' : 'La réponse'} : ${o.correctLu ?? formatReponseRevelee(o.correct)}.${o.extraLu ? ` ${o.extraLu}` : ''}`
			: REVELATION_EN_PLACE.balisage, // même phrase que celle affichée, pas une version tronquée
	});
	const verdict = verdictHTML({
		etat: 'reveal',
		correct: o.correct,
		extra: o.extra,
		parIntervalle: o.parIntervalle,
	});
	document.getElementById(o.cible === 'stage' ? 'revStage' : 'revAfter')!.innerHTML =
		verdict.balisage;
	wireRevNext(); // le focus part sur « Continuer », comme après une réponse
}

/* Révision d'une opération posée (#97) : la grille de cellules, validée d'un coup
   (toutes les cellules-résultat justes = réussi). */
function renderPosed(it: Extract<RevItem, { kind: 'num' }>) {
	const stage = document.getElementById('revStage')!;
	// La grille posée n'a pas d'énoncé : la consigne d'action (#265) porte la lecture vocale.
	const actionHTML = consigneRenforceeHTML(it.consigneAction, undefined, it.consigneAction ?? '');
	// Contexte de rendu jetable (#352) : la révision valide les cellules via le DOM
	// (`.posee-input` + data-answer), pas via la table id→Item — inutile de la conserver.
	stage.innerHTML =
		html`${consigneHTML(it)}${actionHTML}<div class="rev-q rev-posee">${renderItem(it.item, createRenderContext())}</div>
    ${apresHTML(decideHTML())}`.balisage;
	document.getElementById('revValidate')!.addEventListener('click', () => {
		const cells = [...stage.querySelectorAll<HTMLInputElement>('.posee-input')];
		// Grille CM1 (#800) : la case vide à montrer est la première dans l'ordre du CALCUL.
		const grilleCm1 = grilleCm1De(cells[0] ?? null);
		const vide = (grilleCm1 ? ordreSaisieCm1(grilleCm1) : cells).find((c) => c.value.trim() === '');
		if (vide) return vide.focus();
		// Règle partagée avec la correction différée du bilan (`core/regles-justesse`).
		// Une case sans `data-answer` (jamais rendue ainsi) ne peut pas être juste : NaN.
		const attendu = (c: HTMLInputElement) => c.dataset.answer ?? Number.NaN;
		const juste = (c: HTMLInputElement) => chiffrePoseJuste(c.value, attendu(c));
		const reussi = grillePoseeJuste(
			cells.map((c) => c.value),
			cells.map(attendu),
		);
		if (reussi) return grade(true, String(it.item.answer));
		const analyse = resultatPosee(it, cells);
		journaliserPosee(it, analyse, cells);
		// Chaque case de la grille figée est marquée juste ou fausse (#503), comme dans la fiche
		// (`.posee-input.correct` / `.wrong`) : l'enfant voit OÙ il s'est trompé — une retenue
		// oubliée se lit dans le chiffre faux qu'elle a produit. Même comparaison que la
		// validation : une case marquée fausse est bien celle qui a fait rater la question.
		for (const c of cells) c.classList.add(juste(c) ? 'correct' : 'wrong');
		// Multiplication CM1 (#800) : la ligne fautive nommée sous la grille, comme sur la fiche.
		poserBlocsARevoir(stage);
		gradeErreur({
			correct: String(it.item.answer),
			// Rappel (#503) seulement quand c'est le RÉSULTAT qui est faux. Une multiplication à
			// deux chiffres peut être ratée sur un produit partiel avec un résultat juste : « Tu
			// as répondu 1234 » à côté de « La bonne réponse : 1234 » ne dirait rien de l'erreur ;
			// c'est alors la case du produit partiel, marquée fausse, qui la montre.
			donnee: analyse?.journaliser ? saisieDonnee(analyse.donnee) : undefined,
		});
	});
	// Passé (#467) : la grille n'ayant pas d'énoncé, le journal reçoit l'opération
	// reconstruite — la même que pour une erreur, mais sans analyse des cellules (une
	// grille non tentée n'a aucun chiffre à montrer).
	wireGiveUp(() => {
		const p = it.item.posed;
		if (p)
			capterPasse({
				text: enoncePosee(p),
				attendue: String(it.item.answer),
				lessonId: it.lessonId,
			});
		figerCarte(stage); // l'opération reste lisible à côté de sa réponse (#503)
		passerItem({ cible: 'after', correct: String(it.item.answer) });
	});
}

/* Révision d'une division posée (#816) : la potence de la leçon, jugée par la même
   correction (toute la potence doit être juste). Une erreur laisse la potence marquée, avec
   dessous ce que montre la leçon : l'étape à revoir et l'égalité de la division. */
function renderDivision(it: Extract<RevItem, { kind: 'num' }>, d: Division) {
	const stage = document.getElementById('revStage')!;
	const operation = operationDivision(d.dividende, d.diviseur);
	const actionHTML = consigneRenforceeHTML(
		it.consigneAction,
		undefined,
		`${it.consigneAction ?? ''} ${operation}. ${AIDE_PREMIER}`.trim(),
	);
	stage.innerHTML = html`${consigneHTML(it)}${actionHTML}${hotePotenceHTML(d)}
    ${apresHTML(decideHTML())}`.balisage;
	const aide = stage.querySelector<HTMLElement>('.div-aide')!;
	const egalite = egaliteDivision(d.dividende, d.diviseur);
	const pot = brancherPotence(stage.querySelector<HTMLElement>('.div-potence')!, d, {
		onChange: () => {
			aide.classList.remove('div-aide--rappel');
			viderStatut();
		},
		// Entrée sur une étape inachevée mène à la case vide : elle ne tranche pas la question.
		onFin: (complete) => (complete ? valider() : pot.viser()),
	});
	const trancher = (): void => {
		pot.figer();
		aide.hidden = true;
	};
	const journaliser = (): void => {
		for (const e of corrigerDivision(d.dividende, d.diviseur, pot.saisie()).erreurs)
			capterRev({ ...e.journal, lessonId: it.lessonId });
	};
	function valider(): void {
		const saisie = pot.saisie();
		// Potence vide : ni verdict ni journal, on mène au geste qui manque.
		if (potenceVide(saisie)) {
			if (saisie.k === null) {
				aide.classList.add('div-aide--rappel');
				direStatut(AIDE_PREMIER);
			}
			pot.viser();
			return;
		}
		const c = corrigerDivision(d.dividende, d.diviseur, saisie);
		trancher();
		if (c.juste) return grade(true, egalite);
		journaliser();
		pot.marquer(c);
		recordGrade(false);
		figerCarte(stage);
		// Annoncé par la région fixe, pas par le bloc : une région live insérée déjà remplie,
		// juste avant que le focus parte sur « Continuer », peut rester muette.
		pot.racine.insertAdjacentElement('afterend', blocCorrection(c, { muet: true }));
		direStatut(
			`Ce n'est pas ça. ${c.erreurs.map((e) => e.message).join(' ')} La bonne réponse : ${c.egalite}.`,
		);
		document.getElementById('revAfter')!.innerHTML = verdictHTML({ etat: 'ko' }).balisage;
		wireRevNext();
	}
	document.getElementById('revValidate')!.addEventListener('click', valider);
	wireGiveUp(() => {
		trancher();
		// Même règle qu'en leçon : rien d'écrit = « sans tentative », sinon les erreurs de ce
		// qui l'était.
		if (potenceVide(pot.saisie()))
			capterPasse({
				text: operation,
				attendue: attendueDivision(d.dividende, d.diviseur),
				lessonId: it.lessonId,
			});
		else journaliser();
		figerCarte(stage);
		passerItem({ cible: 'after', correct: egalite });
	});
}

function renderNum(it: Extract<RevItem, { kind: 'num' }>) {
	const stage = document.getElementById('revStage')!;
	// Réponse non numérique (signe, nom de figure, heure « H h MM »…) → champ TEXTE
	// (clavier complet). `inputmode="numeric"` n'expose que les chiffres sur mobile,
	// d'où l'impossibilité de saisir un signe ou un mot en révision (#186).
	const texte = it.item.kind === 'text' || it.item.kind === 'heure';
	// Nom accessible dérivé de l'énoncé (#503), comme le champ de la fiche (#577) : sans lui,
	// un lecteur d'écran annonce « zone de saisie » sans dire ce qu'on y attend. Il nomme
	// aussi le FORMAT attendu (chiffres romains ; signe de comparaison, qu'une leçon mixte
	// peut servir ici quand le tirage d'aiguillage était un nombre), par la même règle que la
	// fiche. Il reste porté par le champ figé après le verdict, qui garde la saisie.
	const nom = ariaChamp(it.item, formatChampReponse(it.item));
	const champ = texte
		? html`<input id="revInput" class="rev-input rev-input-text"${nom} ${TEXT_ANSWER_INPUT_ATTRS}>`
		: html`<input id="revInput" class="rev-input${saisieGroupee(it.item) ? ' saisie-groupee' : ''}" inputmode="${clavierDecimal(it.item) ? 'decimal' : 'numeric'}" autocomplete="off"${nom}>`;
	// Décomposition (terme par terme, `.rev-q` étant un flex-wrap qui couperait sinon un
	// terme en deux), égalité à trous et programme de calcul (#826) : mise en forme dédiée,
	// la même que sur la fiche (cf. `enonceMisEnFormeHTML`).
	const q = enonceMisEnFormeHTML(it.item, champ) ?? enonceEcranHTML(it.item.text, champ);
	// Consigne d'action (#265) : si le type en fournit une, elle s'affiche au-dessus de
	// l'énoncé et porte la lecture vocale GLOBALE, consigne PUIS énoncé (contrat de
	// `consigneRenforceeHTML`) ; l'énoncé garde la sienne sinon. Depuis que toute leçon déclare
	// sa consigne (#777, critère 4), lire la consigne seule rendrait l'opération muette : « 7 + 8 »
	// ne s'entendrait plus. Un énoncé volontairement muet (`parle: ''`) le reste.
	const enonceParle = it.item.parle ?? it.item.text;
	const actionHTML = consigneRenforceeHTML(
		it.consigneAction,
		undefined,
		it.consigneAction ? `${it.consigneAction} ${enonceParle}` : '',
	);
	const enonceTts = it.consigneAction ? '' : ttsAttr(enonceParle);
	stage.innerHTML =
		html`${consigneHTML(it)}${actionHTML}${figureBlock(it.item.figure)}<div class="rev-q"${enonceTts}>${q}</div>
    ${apresHTML(decideHTML())}`.balisage;
	document.getElementById('revValidate')!.addEventListener('click', () => {
		const inp = document.getElementById('revInput') as HTMLInputElement;
		if (inp.value.trim() === '') return focaliserChamp(inp);
		const reussi = checkItemAnswer(it.item, inp.value);
		// Item corrigé par intervalle (intercaler) → verdict au singulier INDÉFINI (#446).
		const parIntervalle = !!it.item.intervalle;
		if (reussi) return grade(true, String(it.item.answer), parIntervalle);
		capterRev({
			text: it.item.text,
			figure: it.item.figure,
			donnee: inp.value,
			// Intercalation : la BANDE acceptée, pas l'exemple isolé (#446, cf. attendueItem).
			attendue: attendueItem(it.item),
			lessonId: it.lessonId,
		});
		// La saisie telle quelle (#503), sans la remise en forme d'un nombre : c'est elle qui
		// laisse voir une faute de frappe (chiffre doublé, frappe perdue).
		// Correction rédigée (#758) sous la bonne réponse, comme dans la fiche. `id` : décrit
		// « Continuer ▶ » au lecteur d'écran (cf. `gradeErreur`), sans seconde région live.
		const correction = texteCorrection(it.item.correction, inp.value);
		gradeErreur({
			correct: String(it.item.answer),
			parIntervalle,
			donnee: saisieDonnee(inp.value),
			// × ÷ 10 100 avec des décimaux (#756, crit. 14) : le tableau avant/après, OUVERT,
			// entre la bonne réponse et « Continuer » (avis designer-ux-enfant). Sinon, la
			// correction rédigée d'une saisie (#758), sous la bonne réponse comme dans la fiche.
			extra: it.item.changementRang
				? correctionRangHTML(it.item.changementRang, inp.value, true)
				: correction
					? html`<p class="lqcm-expl" id="${ID_CORRECTION_REDIGEE}">${mathInline(correction)}</p>`
					: undefined,
			// Le tableau est OUVERT : sa phrase est dite avec le verdict (relecture a11y).
			extraLu: it.item.changementRang
				? explicationChangementRang(it.item.changementRang, inp.value)
				: undefined,
		});
	});
	// Passé (#467) : même énoncé et même attendu (bande d'intercalation comprise) que
	// pour une erreur ; seule la réponse donnée manque, puisqu'il n'y a pas eu d'essai.
	wireGiveUp(() => {
		capterPasse({
			text: it.item.text,
			figure: it.item.figure,
			attendue: attendueItem(it.item),
			lessonId: it.lessonId,
		});
		figerCarte(stage); // l'énoncé reste lisible à côté de sa réponse (#503)
		// × ÷ 10 100 avec des décimaux (#756) : le tableau aussi, OUVERT, comme après une
		// erreur — le sprint et le bilan le montrent déjà sans tentative. Ni réponse donnée,
		// ni phrase « même nombre ».
		const o = it.item.changementRang;
		passerItem({
			cible: 'after',
			correct: String(it.item.answer),
			parIntervalle: !!it.item.intervalle,
			extra: o ? correctionRangHTML(o, undefined, true) : undefined,
			extraLu: o ? explicationChangementRang(o) : undefined,
		});
	});
	focaliserChamp(document.getElementById('revInput') as HTMLInputElement);
}

function renderQcm(it: Extract<RevItem, { kind: 'qcm' }>) {
	const stage = document.getElementById('revStage')!;
	// Ponctuation (#204) : en révision (rendu propre, sans boutons-symboles), le trou
	// devient un cadre pointillé NEUTRE — jamais un « ? », qui est ici l'une des trois
	// réponses — et les choix sont affichés par leur MOT (un « . » nu serait illisible).
	const ponct = it.variante === 'ponctuation';
	// Le repère visuel est caché au lecteur d'écran, qui entend « (trou) » (#799), comme en
	// leçon. Le cadre de ponctuation n'est jamais rempli ici : le marqueur reste.
	const blank = trouAnnonceHTML(
		ponct
			? html`<span class="lqcm-ponct-trou" aria-hidden="true"></span>`
			: html`<span class="rev-blank" aria-hidden="true">?</span>`,
	);
	// `enonceEcranHTML` (via `enonceTexte`) : échappe + GRAS « **…** » (#199/#203) + fractions
	// empilées (#200), comme le runner leçon — le chemin QCM de la révision l'avait oublié
	// (#264). Un énoncé à gras y est tenu d'un seul bloc dans le flex de `.rev-q` (#757).
	const q = enonceEcranHTML(it.item.text, blank);
	const ttsText = it.item.parle ?? it.item.text;
	// Consigne renforcée (#203) propagée en révision (#265) : ligne en gras + picto au-dessus
	// de l'énoncé (« Quel mot veut dire le contraire ? »), pour donner l'ACTION et pas
	// seulement le libellé de leçon. Comme dans le runner leçon (lecon-qcm.ts), elle porte
	// alors la lecture vocale globale (consigne + phrase) et l'énoncé n'a plus son propre
	// bouton « Écouter » (markup partagé via consigneRenforceeHTML).
	const consigneRenfHTML = consigneRenforceeHTML(it.consigneRenforcee, it.picto, ttsText);
	// Un choix se résout en un seul endroit, sous ses deux formes :
	// - `label` : son libellé LU (aria-label du bouton, annonce, journal) — mot de ponctuation
	//   (#204 : un « . » nu ne se prononce pas), sinon libellé de la vue riche (#200 : « trois
	//   quarts », pas « 3/4 »), sinon le choix lui-même ;
	// - `vue` : son contenu AFFICHÉ — la vue riche (fraction empilée) rendue telle quelle,
	//   sinon le libellé ; la ponctuation s'affiche donc par son MOT, jamais par les
	//   boutons-symboles de la leçon. Le rappel d'une erreur (#503) la reprend : l'enfant doit y
	//   reconnaître le bouton qu'il a touché.
	const label = (v: string) =>
		ponct ? (PONCT_MOTS[v] ?? v) : libelleChoix(it.choices, it.choicesView, v);
	const vue = (i: number): SafeHtml => {
		const riche = ponct ? undefined : it.choicesView?.[i];
		return riche ? riche.html : html`${label(it.choices[i])}`;
	};
	// Rappel d'un DESSIN proposé (suite de motifs, A1 de #826) : le dessin entier prendrait la
	// carte, et ses parties sont cachées au lecteur d'écran (« Tu as répondu . »). Il est donc
	// rappelé par le texte du choix (« le dessin A »), et le lecteur d'écran entend le libellé
	// complet (lettre, nombre et disposition des formes). Toute autre vue se rappelle telle
	// que sur son bouton.
	const vueRappel = (i: number): SafeHtml => {
		const riche = ponct ? undefined : it.choicesView?.[i];
		if (!riche || !estDessinPropose(riche.html)) return vue(i);
		return html`<span aria-hidden="true">${it.choices[i]}</span><span class="sr-only">${label(it.choices[i])}</span>`;
	};
	const reponse = String(it.item.answer);
	stage.innerHTML =
		html`${consigneHTML(it)}${consigneRenfHTML}${figureBlock(it.item.figure)}<div class="rev-q rev-q-qcm"${it.consigneRenforcee ? '' : ttsAttr(ttsText)}>${q}</div>
    <div class="rev-choices">${joindre(
			it.choices.map((c, i) => {
				// aria-label seulement quand ce qui se LIT diffère du choix brut (vue riche,
				// ponctuation) : sinon le contenu du bouton le nomme déjà.
				const aria = label(c) === c ? '' : attribut('aria-label', label(c));
				return html`<button class="rev-choice" data-i="${i}"${aria}>${vue(i)}</button>`;
			}),
		)}</div>
    ${apresHTML(giveUpHTML())}`.balisage;
	// Mot à trou (#799) : haut-parleur du mot complet sur l'énoncé, comme en leçon.
	bindEcouteMot(stage.querySelector('.rev-q-qcm'), it.ecoute);
	// Bonne réponse telle que le verdict l'AFFICHE : le mot d'un signe de ponctuation, comme
	// sur les boutons et dans le rappel (un « . » nu au bout de « La bonne réponse : » ne se
	// voit pas) ; sinon la valeur, que le verdict empile s'il s'agit d'une fraction.
	const reponseAffichee = ponct ? label(reponse) : reponse;
	stage.querySelectorAll<HTMLButtonElement>('.rev-choice').forEach((btn) => {
		btn.addEventListener('click', () => {
			const i = Number(btn.dataset.i);
			const choisi = it.choices[i];
			const reussi = checkItemAnswer(it.item, choisi);
			if (reussi) return grade(true, reponse);
			capterRev({
				text: it.item.text,
				figure: it.item.figure,
				donnee: label(choisi),
				attendue: label(reponse),
				lessonId: it.lessonId,
			});
			// Rappel (#503) : le choix tel que sur son bouton à l'écran, et par son LIBELLÉ dans
			// l'annonce — comme la bonne réponse, sinon le lecteur d'écran dirait « 2 barre 4 »
			// ou un « . » muet.
			gradeErreur({
				correct: reponseAffichee,
				donnee: { vue: vueRappel(i), lue: label(choisi) },
				bonneLue: label(reponse),
				// L'explication de la leçon (#110), affichée comme dans le runner QCM (#756 : la
				// révision ne la montrait jamais). Pas dans l'annonce, comme en leçon (#505) : elle
				// fait parfois plusieurs phrases ; elle reste lisible dans la carte.
				extra: explicationHTML(it.explication),
			});
		});
	});
	// Passé (#467) : le QCM en fait partie — un « je ne sais pas » honnête est un meilleur
	// signal pour la répétition espacée qu'une devinette au hasard, qui simule la maîtrise
	// une fois sur trois et retarde d'autant le retour de la notion.
	wireGiveUp(() => {
		capterPasse({
			text: it.item.text,
			figure: it.item.figure,
			attendue: label(reponse),
			lessonId: it.lessonId,
		});
		figerCarte(stage); // la question reste lisible à côté de sa réponse (#503)
		// Même affichage et même annonce qu'après une erreur : mot de ponctuation, fraction dite
		// en toutes lettres.
		passerItem({
			cible: 'after',
			correct: reponseAffichee,
			correctLu: label(reponse),
			extra: explicationHTML(it.explication),
		});
	});
}

/* Mot d'orthographe (banque du profil) derrière un item de révision « word ». */
function motDeRevision(it: Extract<RevItem, { kind: 'word' }>): MotOrtho | undefined {
	return ortho.banque[it.wordId];
}

/* ---------- Mot d'orthographe : la marche DUE (#640) ----------
   La révision servait invariablement le mot caché — « on regarde, ça disparaît, on
   écrit » —, c'est-à-dire la marche 2 de l'escalier, à des mots dans des états très
   différents : un mot découvert la veille y recevait du RAPPEL là où son parcours lui
   donnait encore de la reconstitution (les tuiles, où toutes les lettres sont fournies).
   Et cette réussite ne faisait monter aucun mot : seul le compteur d'espacement avançait,
   si bien que l'espace encadrant pouvait montrer un mot bloqué au rang « tuiles » alors
   que l'enfant l'écrivait de mémoire depuis des semaines.

   Elle sert désormais la tâche que le rang du mot appelle — `prochaineActivite`, la MÊME
   décision que le parcours, donc jamais tirée au hasard (critère 24) — et la réussite fait
   franchir cette marche (`validerMode`, cumulatif depuis #641). Les trois rendus sont ceux
   du parcours (`ui/ortho-taches.ts`) : une seule tâche par marche, où qu'elle soit servie. */

/* Une liste est-elle étoilée ? Lu avec la voix FIGÉE à l'ouverture (cf. `voixEtoile`),
   pour que les deux instantanés de la séance soient comparables. */
function estEtoilee(l: ListeOrtho): boolean {
	return listeEtoilee(motsDeListe(ortho, l), voixEtoile);
}

/* Repli si un mot disparaissait de la banque en cours de séance (suppression depuis
   l'espace encadrant) : une tâche a besoin d'un `MotOrtho`, et un écran vide vaudrait
   moins qu'un mot à écrire. Hors banque, donc `saveOrtho` ne l'écrit pas : il ne fait
   monter personne. */
function motDeSecours(mot: string): MotOrtho {
	return {
		id: '',
		mot,
		entourage: [],
		atelierFait: true,
		validation: { tuiles: false, motCache: false, dictee: false },
		revision: etatNeuf(Date.now()),
		origine: 'liste',
	};
}

/* Énoncé du journal d'erreurs (#391) : ce que le parent doit pouvoir lire hors de
   l'appli. La phrase à trou d'une cible verbe quand il y en a une (la plus parlante),
   sinon la TÂCHE servie. Depuis #640 la révision peut servir les trois : dire laquelle
   évite qu'un mot mal reconstitué et un mot mal écrit sous la dictée se confondent.
   Partagé par l'erreur et l'abandon (#467), qui parlent du même exercice. */
function renderMotOrtho(it: Extract<RevItem, { kind: 'word' }>): void {
	const m = motDeRevision(it) ?? motDeSecours(it.mot);
	const due = prochaineActivite(m, voixDispo);
	// `prochaineActivite` ne rend « atelier » que pour un mot jamais découvert, et la
	// sélection écarte déjà ceux-là (#641, critère 16) : la révision entretient une trace,
	// elle ne la crée pas. Repli sur le mot caché plutôt qu'un format qu'elle n'a pas.
	const mode: ModeOrtho = due === 'atelier' ? 'motCache' : due;
	monterTacheOrtho(mode, m, optionsTacheRevision(it, m, mode));
}

/* Ce que la RÉVISION attend d'une tâche : un seul essai (comme tous ses autres formats),
   son propre enregistrement d'espacement, et le franchissement de la marche jouée. */
function optionsTacheRevision(
	it: Extract<RevItem, { kind: 'word' }>,
	m: MotOrtho,
	mode: ModeOrtho,
): OptionsTache {
	const stage = document.getElementById('revStage')!;
	// Groupe d'appartenance du mot : c'est LUI le `lessonId` du journal, jamais la liste
	// d'une séance d'entraînement — la révision n'en travaille aucune. Une entrée sans
	// `lessonId` serait ignorée en silence par `capterErreur` (#391), donc invisible.
	const lessonId = groupeOrthoDuMot(ortho, it.wordId);
	const enonce = enonceJournalOrtho(m, mode);
	return {
		hote: stage,
		// La carte de révision porte déjà son fond et son ombre : la tâche n'y empile pas la
		// feuille du parcours.
		cadre: 'ortho-run',
		dispoDictee: voixDispo,
		// Un seul essai par item, comme partout ailleurs en révision : une erreur bascule
		// droit sur la correction guidée, sans « Presque, réessaie ».
		essaisAvantCorrection: 1,
		// Un clic malheureux sur « Vérifier » ne doit pas coûter le mot : sans réponse, il n'y
		// a rien à corriger (parité avec le garde-fou de saisie vide d'avant ce lot).
		ignorerReponseVide: true,
		decisionHTML: giveUpHTML(),
		// Un mot de secours (`motDeSecours`) n'est pas en banque : la retouche serait perdue.
		onPiegesModifies: m.id ? () => saveOrtho(ortho) : undefined,
		onMonte: () =>
			// Passé (#467) : on montre le mot, sans passer par l'atelier de correction — il n'y
			// a aucune saisie à comparer, donc rien à souligner ni à ré-entourer. Et RIEN n'est
			// validé : un aveu d'ignorance ne fait franchir aucune marche (critère 16).
			wireGiveUp(() => {
				// La dictée peut encore être en train de prononcer le mot : sans quoi sa voix
				// se superpose quelques secondes à l'annonce du verdict. Combinaison neuve —
				// le parcours ne propose pas « Je ne sais pas » sur une dictée.
				stopTts();
				capterPasse({ text: enonce, attendue: it.mot, lessonId });
				// Exception explicite du cadrage (#618, critère 14) : l'abandon ne passe pas par
				// l'atelier de correction, mais un mot qu'on renonce à écrire a bel et bien résisté.
				noterMotDifficile(it.wordId, it.mot);
				passerItem({ cible: 'stage', correct: it.mot });
			}),
		onReussite: () => {
			// Le travail compte enfin (#640) : `validerMode` fait franchir la marche jouée ET
			// toutes celles du dessous (cumul #641), chacune datée, exactement comme le parcours.
			// `grade` enregistre l'autre versant — palier d'espacement, XP, score — les deux
			// mécaniques étant indépendantes et n'écrivant pas au même endroit.
			// Sous garde d'`activiteProgressive` : un mot d'ENTRETIEN a déjà toutes ses marches,
			// il n'a donc rien à gagner, et le faire passer par la primitive daterait
			// D'AUJOURD'HUI des marches franchies bien avant. Le cas n'est pas théorique : un mot
			// en banque depuis avant #545 n'a aucune date, et sa frise de composition se
			// remplirait d'un coup à sa première révision (critère 13).
			if (activiteProgressive(m, mode, voixDispo)) validerMode(m, mode);
			saveOrtho(ortho);
			grade(true, it.mot);
		},
		onEchec: (saisie, rang) => {
			if (rang > 1) return; // garde-fou : la révision ne laisse qu'un essai
			capterRev({ text: enonce, donnee: saisie, attendue: it.mot, lessonId });
			recordGrade(false); // recul d'un cran en espacement, et AUCUNE marche dé-franchie
			noterMotDifficile(it.wordId, it.mot); // correction guidée → mot difficile (#618)
		},
		onCorrection: (saisie) => renderWordCorrection(it, saisie),
		// La voix s'est tue en plein vol : on ne sort pas de la session (critère 19), le mot
		// bascule sur le mot caché — la même dégradation que sur un appareil sans voix.
		onSilence: () => {
			voixDispo = false;
			renderMotOrtho(it);
		},
	};
}

/* Orthographe — correction d'un mot raté : réaffiche l'atelier du mot (le mot en
   grand, les lettres ratées soulignées via le diff) pour que l'enfant revoie où il
   s'est trompé et ré-entoure le piège, comme à l'entraînement. « Continuer → »
   persiste l'entourage et passe à l'item suivant. Repli sûr : sans MotOrtho en
   banque (cas improbable), on retombe sur le verdict simple. */
function renderWordCorrection(it: Extract<RevItem, { kind: 'word' }>, saisie: string) {
	const stage = document.getElementById('revStage')!;
	const m = motDeRevision(it);
	// Verdict annoncé ici aussi : ce chemin ne passe pas par `grade` (il ouvre l'atelier au lieu
	// d'afficher un verdict), et l'atelier ne dit « Presque ! » qu'en TEXTE, sans région live —
	// l'enfant qui n'y voit pas ne saurait donc pas que son mot était faux. Le mot correct est
	// bien à l'écran (en grand, lettres ratées soulignées) : l'annoncer ne dévoile rien de plus.
	annoncerVerdict(false, it.mot, false);
	if (!m) {
		stage.innerHTML = verdictHTML({ etat: 'ko', correct: it.mot }).balisage;
		wireRevNext();
		return;
	}
	renderAtelier(stage, m, {
		diff: diffCorrect(saisie, m.mot),
		consigne: "Presque ! Regarde où tu t'es trompé, puis entoure le piège.",
		// La voix de la SÉANCE (`voixDispo`), et non une nouvelle interrogation de l'appareil :
		// un mot dont la dictée vient de se taire ne doit pas retrouver ici un bouton mort.
		ecoute: voixDispo
			? { label: 'Écouter le mot', onClick: () => dicter(m.mot, m.commeDans) }
			: undefined,
		onDone: () => {
			saveOrtho(ortho);
			next();
		},
	});
}

/* ---------- Interactions « tuiles » (#186, mutualisées #345) ----------
   Le widget (rendu + tap/glisser + marques ✓/✗) est partagé avec les runners de leçon
   via `bindTuileInteraction` (ui/tuile-interaction.ts). La révision garde son « chrome » :
   libellé de leçon (consigneHTML), bouton « Valider », le figeage de la carte
   (`figerCarte`, #543) et, à la validation, l'enregistrement SR. Le widget figé+marqué
   reste visible et le verdict s'insère EN DESSOUS (#revAfter), comme les runners — c'est
   ce qui fait apparaître les marques ✓/✗ en révision (correction de la divergence #345). */

/* Squelette commun aux cinq interactions : consigne, point de montage du widget,
   et zone d'après-validation (Valider → verdict). `extra` insère la consigne-énoncé
   propre à l'ordre/au tri (la « tuile » porte la sienne dans son énoncé).
   C'est aussi l'unique endroit où le lien « Je ne sais pas, montre-moi » (#467) est posé
   pour les cinq widgets — dans #revAfter, donc effacé avec « Valider » par le verdict. */
function tuileStageHTML(it: RevItem, extra: SafeHtml = VIDE): SafeHtml {
	return html`${consigneHTML(it)}${extra}
    <div data-tuile-mount></div>
    <div id="revAfter">${decideHTML(true)}</div>`;
}

/* Comparaison : amener LA bonne tuile (signe <, =, >) dans la case, sans clavier. */
function renderTuile(it: Extract<RevItem, { kind: 'tuile' }>) {
	const stage = document.getElementById('revStage')!;
	stage.innerHTML = tuileStageHTML(it).balisage;
	const verif = document.getElementById('revValidate') as HTMLButtonElement;
	const ctrl = bindTuileInteraction(
		stage,
		{ kind: 'tuile', question: it.question, answer: it.answer, tuiles: it.tuiles, parle: it.parle },
		{ variant: 'revision', onState: (complete) => (verif.disabled = !complete) },
	);
	verif.addEventListener('click', () => {
		if (verif.disabled) return;
		const reussi = ctrl.verify(); // marque le widget ; le figeage suit, après ce rendu
		figerCarte(stage);
		if (!reussi) {
			const rep = ctrl.reponse?.();
			capterRev({
				text: it.question,
				donnee: rep?.kind === 'tuile' ? (rep.posee ?? '') : '',
				// Intercalation : la BANDE acceptée, pas la seule tuile juste (#446) — même
				// formulation que la leçon en tuiles et que la fiche.
				attendue: it.intervalle ? attendueIntervalle(it.intervalle) : it.answer,
				lessonId: it.lessonId,
			});
		}
		// Verdict au singulier INDÉFINI quand la correction se fait par intervalle (#446).
		gradeTuile(reussi, it.answer, !!it.intervalle);
	});
	// Passé (#467) : la bonne tuile est révélée en TEXTE et le bac est désarmé — « Valider »
	// est encore inactif à ce stade (aucune tuile posée), c'est justement le cas visé.
	wireGiveUp(() => {
		capterPasse({
			text: it.question,
			attendue: it.intervalle ? attendueIntervalle(it.intervalle) : it.answer,
			lessonId: it.lessonId,
		});
		figerCarte(stage);
		passerItem({ cible: 'after', correct: it.answer, parIntervalle: !!it.intervalle });
	});
}

/* Rangement d'une suite : ranger les tuiles dans des cases numérotées — mots dans
   l'ordre alphabétique (#108) ou nombres dans l'ordre demandé (#448, `nature`). */
function renderOrdre(it: Extract<RevItem, { kind: 'ordre' }>) {
	const stage = document.getElementById('revStage')!;
	stage.innerHTML = tuileStageHTML(
		it,
		html`<p class="rev-q lord-consigne"${ttsAttr(it.question)}>${it.question}</p>`,
	).balisage;
	const verif = document.getElementById('revValidate') as HTMLButtonElement;
	const ctrl = bindTuileInteraction(
		stage,
		{ kind: 'ordre', question: it.question, ordre: it.ordre, tuiles: it.tuiles, nature: it.nature },
		{ variant: 'revision', onState: (complete) => (verif.disabled = !complete) },
	);
	verif.addEventListener('click', () => {
		if (verif.disabled) return;
		const reussi = ctrl.verify(); // marque le widget ; le figeage suit, après ce rendu
		figerCarte(stage);
		if (!reussi) {
			const rep = ctrl.reponse?.();
			// Séparateur accordé à la nature (#448) : « ; » pour des nombres, sinon la virgule
			// — le parent lit la même chose ici et depuis le runner de leçon.
			const { donnee, attendue } = ordreErreur(
				rep?.kind === 'ordre' ? rep.propose : [],
				it.ordre,
				it.nature,
			);
			capterRev({ text: it.question, donnee, attendue, lessonId: it.lessonId });
		}
		gradeTuile(reussi, it.ordre.join(' · '));
	});
	// Passé (#467) : la suite attendue est révélée en TEXTE, le rangement commencé reste
	// visible mais figé. Attendu du journal formaté comme pour une erreur (séparateur de
	// la nature, #448), avec une proposition vide puisqu'il n'y a pas eu d'essai.
	wireGiveUp(() => {
		capterPasse({
			text: it.question,
			attendue: ordreErreur([], it.ordre, it.nature).attendue,
			lessonId: it.lessonId,
		});
		figerCarte(stage);
		passerItem({ cible: 'after', correct: it.ordre.join(' · ') });
	});
}

/* Ranger par thème (champs lexicaux) : tap en deux temps (mot puis thème) ou glisser. */
function renderTri(it: Extract<RevItem, { kind: 'tri' }>) {
	const stage = document.getElementById('revStage')!;
	stage.innerHTML = tuileStageHTML(
		it,
		html`<p class="rev-q lord-consigne"${ttsAttr(it.question)}>${it.question}</p>`,
	).balisage;
	const verif = document.getElementById('revValidate') as HTMLButtonElement;
	const ctrl = bindTuileInteraction(
		stage,
		{ kind: 'tri', question: it.question, categories: it.categories, mots: it.mots },
		{ variant: 'revision', onState: (complete) => (verif.disabled = !complete) },
	);
	// Tri complet révélé, lisible d'une ligne (« thème : mots — thème : mots ») : sert de
	// verdict après une erreur ET après un passage (#467).
	const solution = ([0, 1] as const)
		.map(
			(col) =>
				`${it.categories[col]} : ${it.mots
					.filter((m) => m.cat === col)
					.map((m) => m.mot)
					.join(', ')}`,
		)
		.join(' — ');
	verif.addEventListener('click', () => {
		if (verif.disabled) return;
		const reussi = ctrl.verify(); // marque le widget ; le figeage suit, après ce rendu
		figerCarte(stage);
		if (!reussi) {
			// Une entrée par mot MAL CLASSÉ (comme le runner de leçon) : on cible le mot sur
			// lequel aider, pas « le tri est faux ».
			const rep = ctrl.reponse?.();
			if (rep?.kind === 'tri')
				for (const mal of motsMalClasses(it.mots, it.categories, rep.placement))
					capterRev({
						text: `Ranger le mot « ${mal.mot} »`,
						donnee: mal.donnee,
						attendue: mal.attendue,
						lessonId: it.lessonId,
					});
		}
		gradeTuile(reussi, solution);
	});
	// Passé (#467) : UNE entrée pour l'exercice, contrairement à l'erreur qui en produit une
	// par mot mal classé. Sans tentative il n'y a pas de mot mal classé à cibler (l'enfant
	// peut même en avoir déjà bien rangé quelques-uns) : une entrée par mot ferait peser un
	// seul « je ne sais pas » comme huit erreurs dans le suivi, en désignant au hasard des
	// mots qu'on n'a aucune raison de croire acquis ou non.
	wireGiveUp(() => {
		capterPasse({ text: it.question, attendue: solution, lessonId: it.lessonId });
		figerCarte(stage);
		passerItem({ cible: 'after', correct: solution });
	});
}

/* ---------- Moteurs « riches » rejoués en révision (#466) ---------- */

/* Appariement (#392) : relier les paires, comme à la leçon. Le widget mutualisé
   (bindAppariement) est monté sur le slot `[data-tuile-mount]` de tuileStageHTML ;
   à la validation il marque chaque lien (✓/✗), la carte est figée, et le verdict
   s'insère sous le widget (gradeTuile), avec les bonnes paires révélées en texte. */
function renderAppariement(it: Extract<RevItem, { kind: 'appariement' }>) {
	const stage = document.getElementById('revStage')!;
	stage.innerHTML = tuileStageHTML(
		it,
		html`<p class="rev-q lapp-titre"${ttsAttr(it.question)}>${it.question}</p>`,
	).balisage;
	const verif = document.getElementById('revValidate') as HTMLButtonElement;
	const ctrl = bindAppariement(
		stage,
		{ question: it.question, paires: it.paires, intrus: it.intrus },
		{ variant: 'revision', onState: (complete) => (verif.disabled = !complete) },
	);
	const solution = it.paires.map((p) => `${p.gauche} → ${p.droite}`).join(' · ');
	verif.addEventListener('click', () => {
		if (verif.disabled) return;
		const reussi = ctrl.verify(); // marque le widget ; le figeage suit, après ce rendu
		figerCarte(stage);
		if (!reussi) {
			const rep = ctrl.reponse?.();
			if (rep?.kind === 'appariement') {
				const { donnee, attendue } = pairesErreur(rep.liens, it.paires);
				capterRev({ text: it.question, donnee, attendue, lessonId: it.lessonId });
			}
		}
		gradeTuile(reussi, solution);
	});
	// Passé (#467) : les paires attendues sont révélées en TEXTE et le board est désarmé —
	// surtout PAS `ctrl.verify()`, qui marquerait « non relié, incorrect » chaque lien jamais
	// tenté (et poserait `.is-decoy` partout). Attendu du journal formaté comme pour une
	// erreur (`pairesErreur`), avec des liens vides puisqu'il n'y a pas eu d'essai.
	wireGiveUp(() => {
		capterPasse({
			text: it.question,
			attendue: pairesErreur(
				it.paires.map((p) => ({ gauche: p.gauche, droite: null })),
				it.paires,
			).attendue,
			lessonId: it.lessonId,
		});
		figerCarte(stage);
		passerItem({ cible: 'after', correct: solution });
	});
}

/* Résolution de problèmes (#199) : board COMPLET (énoncé + toutes les sous-questions
   + brouillon) plutôt que la seule question finale en champ texte (#466). Corrigé
   étape par étape comme le runner de leçon (chaque case marquée ✓/✗ + sa solution) ;
   réussi ⇔ toutes les étapes justes. Le brouillon (ardoise) reste disponible : sans
   support pour poser un calcul multi-étapes, on mesurerait la charge de travail, pas
   la compétence. Le verdict s'insère sous le board (les solutions sont déjà en place). */
function renderProbleme(it: Extract<RevItem, { kind: 'probleme' }>) {
	const stage = document.getElementById('revStage')!;
	const board = renderProblemeBoardHTML(
		{
			enonce: it.enonce,
			etapes: it.etapes,
			parle: it.parle,
			figure: it.figure,
			explication: it.explication,
		},
		it.lex,
	);
	stage.innerHTML = html`${consigneHTML(it)}<div class="rev-q rev-probleme">${board}</div>
    ${brouillonHTML()}
    ${PROB_STATUS_HTML}
    <div id="revAfter">${decideHTML()}</div>`.balisage;
	bindBrouillon(stage); // ardoise de dessin repliable (#199) — l'énoncé garde sa lecture TTS
	document.getElementById('revValidate')!.addEventListener('click', () => {
		const inputs = [...stage.querySelectorAll<HTMLInputElement>('.prob-input')];
		const vide = inputs.find((c) => c.value.trim() === '');
		if (vide) return vide.focus();
		// Correction partagée avec le runner de leçon (#466) : marque chaque étape (✓/✗ +
		// solution + aria-label) et annonce le résumé dans #probStatus. Le callback journalise
		// chaque SOUS-QUESTION ratée (#391), comme à la leçon — une entrée par étape, pas une
		// pour « le problème est faux » : c'est l'étape qui dit où l'enfant décroche.
		const toutJuste = corrigerEtapesProbleme(stage, it.etapes, (etape, saisie) =>
			capterRev({
				// L'énoncé précède la sous-question (#258) : sans les données, l'adulte ne peut
				// pas relire l'erreur. Même forme que le runner de leçon.
				text: enonceEtapeLisible(it.enonce, etape.question),
				donnee: saisie,
				attendue: attenduEtapeTexte(etape.answer, etape.unite),
				lessonId: it.lessonId,
			}),
		);
		// Cases en lecture seule (réponse à plein contraste), brouillon épargné : même geste
		// qu'après « Je ne sais pas » (#543).
		figerCarte(stage);
		recordGrade(toutJuste);
		document.getElementById('revAfter')!.innerHTML = verdictHTML({
			etat: toutJuste ? 'ok' : 'ko',
			extra: explicationHTML(it.explication),
		}).balisage;
		wireRevNext();
	});
	// Passé (#467) : UNE entrée par SOUS-QUESTION, comme pour une erreur — chacune a son
	// énoncé lisible et sa réponse, donc le parent voit exactement où l'enfant décroche (une
	// entrée globale « le problème est passé » ne le dirait pas). Et par sous-question, ce que
	// le journal dit est ce qui s'est PASSÉ, pas un raccourci : une case vide compte comme
	// « n'a pas essayé », une case remplie et fausse comme une vraie erreur avec sa réponse,
	// une case remplie et JUSTE ne produit rien — un enfant coincé à l'étape 2 avait pu
	// réussir l'étape 1. Règle et mise en forme partagées avec le runner de leçon
	// (`revelerEtapesProbleme`, cf. core/probleme-etapes.ts) : les solutions apparaissent à
	// côté de chaque case, en ton neutre.
	wireGiveUp(() => {
		revelerEtapesProbleme(stage, it.etapes, (e) =>
			capterRev({
				text: enonceEtapeLisible(it.enonce, e.etape.question),
				donnee: e.donnee,
				attendue: attenduEtapeTexte(e.etape.answer, e.etape.unite),
				lessonId: it.lessonId,
				sansTentative: e.sansTentative,
			}),
		);
		figerCarte(stage);
		passerItem({ cible: 'after', extra: explicationHTML(it.explication) });
	});
	const first = stage.querySelector<HTMLInputElement>('.prob-input');
	if (first) first.focus();
}

/* Explication de stratégie (#252) affichée après la réponse quand la leçon la fournit —
   qu'on ait répondu, raté, ou demandé à voir (#467 : c'est justement là qu'elle sert).
   `mathInline`, comme le runner QCM (`lecon-qcm.ts`) : une fraction citée (« 1/4 = 25/100 »)
   s'empile et se lit par son nom au lieu de « 1 barre 4 ». Sans effet sur un texte sans
   « n/d » (explications de grammaire du clic-mot). */
function explicationHTML(explication?: string): SafeHtml {
	return explication ? html`<p class="lqcm-expl">${mathInline(explication)}</p>` : VIDE;
}

/* « Clique sur le mot » (#259) : le vrai widget de sélection dans la phrase, monté
   via le widget mutualisé (bindClicMot) sur le slot `[data-tuile-mount]`. À la
   validation il marque ✓/✗ et révèle le(s) bon(s) mot(s) en place, la carte est figée ;
   le verdict (+ explication) s'insère sous la phrase. La consigne d'action de l'exercice s'affiche
   au-dessus (le libellé de leçon reste porté par consigneHTML). */
function renderClicMot(it: Extract<RevItem, { kind: 'clicMot' }>) {
	const stage = document.getElementById('revStage')!;
	stage.innerHTML = tuileStageHTML(
		it,
		html`<p class="rev-q lclic-consigne"${ttsAttr(it.actionConsigne)}>${it.actionConsigne}</p>`,
	).balisage;
	const verif = document.getElementById('revValidate') as HTMLButtonElement;
	const monter = it.segment ? bindSegmentMot : bindClicMot;
	const ctrl = monter(
		stage,
		{
			tokens: it.tokens,
			cibleIndices: it.cibleIndices,
			parle: it.parle,
			cibleLabel: it.cibleLabel,
			// Justification annoncée dans la live region du widget (parité avec le feedback
			// visuel `extra` ci-dessous, pour un lecteur d'écran) — #466.
			explication: it.explication,
			explicationNommeCible: it.explicationNommeCible,
		},
		{ onState: (pret) => (verif.disabled = !pret) },
	);
	// Mots joints par `libelleCible` (source unique, comme le runner d'entraînement) :
	// une cible NON contiguë se lit « chien et pomme », pas « chien pomme ».
	const enonceJournal = `${it.actionConsigne} « ${joindrePhrase(it.tokens)} »`;
	const solution = libelleCible(it.tokens, it.cibleIndices);
	verif.addEventListener('click', () => {
		if (verif.disabled) return;
		const reussi = ctrl.verify(); // marque le widget ; le figeage suit, après ce rendu
		figerCarte(stage);
		if (!reussi) {
			const choisis = ctrl.selected();
			capterRev({
				text: enonceJournal,
				donnee: choisis.length ? libelleCible(it.tokens, choisis) : '(aucun mot choisi)',
				attendue: solution,
				lessonId: it.lessonId,
			});
		}
		recordGrade(reussi);
		document.getElementById('revAfter')!.innerHTML = verdictHTML({
			etat: reussi ? 'ok' : 'ko',
			extra: explicationHTML(it.explication),
		}).balisage;
		wireRevNext();
	});
	// Passé (#467) : le(s) mot(s) attendu(s) sont révélés en TEXTE et la phrase est désarmée.
	// Pas de `ctrl.verify()` : il marquerait ✗ en rouge les mots éventuellement sélectionnés
	// et figerait la phrase comme après une erreur. L'explication, elle, est bien affichée —
	// c'est le moment où elle sert le plus.
	wireGiveUp(() => {
		capterPasse({ text: enonceJournal, attendue: solution, lessonId: it.lessonId });
		figerCarte(stage);
		passerItem({ cible: 'after', correct: solution, extra: explicationHTML(it.explication) });
	});
}

/* Déplacements sur grille (#762, D14) : la vraie grille, montée par le widget partagé
   (`deplacement-vue.ts`). La révision tire sans mode, donc en « suivre » : l'enfant touche la
   case d'arrivée. « Valider » trace le trajet, pose coche et croix (`verify()`), puis la carte
   est figée. « Je ne sais pas, montre-moi » révèle le trajet, sans croix. */
function renderDeplacement(it: Extract<RevItem, { kind: 'deplacement' }>) {
	const stage = document.getElementById('revStage')!;
	const ex = it.exercice;
	const consigne = consigneEcran(ex);
	stage.innerHTML = html`${consigneHTML(it)}
    <p class="rev-q dpl-consigne"${ttsAttr(`${consigne} ${parleExercice(ex)}`)}>${consigne}</p>
    ${hoteDeplacementHTML(ex, 'rev')}
    <div id="revAfter">${decideHTML(true)}</div>`.balisage;
	const verif = document.getElementById('revValidate') as HTMLButtonElement;
	const ctrl = bindDeplacement(stage, ex, {
		onState: (pret) => (verif.disabled = !pret),
		annoncer: annoncerDans(document.getElementById('revStatus')),
		retourAffiche: true, // le verdict écrit le retour : la conclusion du trajet le redirait
	});
	// Figure du journal : la grille sans trajet (fragment du moteur de figures, sans saisie).
	const figure = brut(figureGrille(ex));
	const text = enonceDeplacement(ex);
	const attendue = attendueDeplacement(ex);
	verif.addEventListener('click', () => {
		if (verif.disabled) return;
		const r = ctrl.verify(); // marque la grille ; le figeage suit, après ce rendu
		if (r.vide) return;
		figerCarte(stage);
		if (!r.juste) capterRev({ text, figure, donnee: r.donnee, attendue, lessonId: it.lessonId });
		recordGrade(r.juste);
		direStatut(r.resume);
		document.getElementById('revAfter')!.innerHTML = verdictHTML({
			etat: r.juste ? 'ok' : 'ko',
			extra: html`<p class="lqcm-expl">${r.message}</p>`,
		}).balisage;
		wireRevNext();
	});
	wireGiveUp(() => {
		capterPasse({ text, figure, attendue, lessonId: it.lessonId });
		ctrl.reveler();
		figerCarte(stage);
		passerItem({ cible: 'after', correct: attendue });
	});
}

// Entrée enchaîne sur l'action principale visible : après une réponse, le bouton
// « Continuer / Terminer » (#revNext) ; sinon « Valider » (#revValidate). Posé une
// seule fois sur #revStage (persistant) : son preventDefault bloquerait sinon
// l'activation native de « Continuer » au clavier.
function bindEnter() {
	const stage = document.getElementById('revStage')!;
	stage.addEventListener('keydown', (e) => {
		if (e.key !== 'Enter') return;
		// Si le focus est déjà sur un bouton (Écouter le mot, Continuer, ceux de l'atelier
		// de correction, un choix de QCM…), on laisse le navigateur l'activer nativement :
		// ce raccourci ne sert qu'à valider une SAISIE (#revInput, hors <form>) via Entrée.
		// Sans cette garde, Entrée sur un bouton injecté dans #revStage serait détournée vers
		// Valider/Continuer — mauvaise réponse enregistrée, boutons de l'atelier morts au clavier.
		// Même garde pour un élément qui se comporte en bouton sans en être un
		// (`role="button"` + son propre handler Entrée/Espace) : le titre de colonne du tri
		// par thème (#471). Sinon, poser la DERNIÈRE tuile au clavier réactive « Valider »
		// de façon synchrone, puis l'Entrée qui remonte le déclenche aussitôt — l'enfant
		// n'a jamais eu la main pour relire sa réponse.
		const cible = e.target as HTMLElement;
		if (cible.tagName === 'BUTTON' || cible.getAttribute('role') === 'button') return;
		e.preventDefault();
		const btn = document.getElementById('revNext') ?? document.getElementById('revValidate');
		btn?.dispatchEvent(new Event('click'));
	});
}

/* Enregistre la réponse et met à jour l'état SR (1 XP si réussie). Sans DOM. */
function recordGrade(reussi: boolean) {
	const it = items[idx];
	const now = Date.now();
	if (it.kind === 'word') {
		avancerMotRevision(ortho, it.wordId, reussi, now);
		saveOrtho(ortho);
	} else {
		// `it.niveau` (#232) : présent pour un élément d'entretien du niveau inférieur — c'est
		// SA clé qu'il faut faire avancer, pas celle du niveau actif.
		avancerLessonRevision(it.lessonId, reussi, now, it.niveau);
		// Fenêtre de performance récente (#541) : un rappel différé est le meilleur indicateur
		// de ce qui est RETENU, il doit donc compter dans l'état d'acquisition. Il ne le faisait
		// pas, ce que rien n'argumentait ; l'y injecter n'était toutefois pas possible avant que
		// la fenêtre soit comptée en questions (un item par leçon aurait pesé un essai entier).
		// « Je ne sais pas, montre-moi » (#467) arrive ici comme une réponse fausse, `passerItem`
		// appelant `recordGrade(false)` : il compte donc dans la fenêtre. C'est cohérent avec
		// l'arbitrage de #467 — même chemin d'enregistrement qu'une faute, seul le VERDICT montré
		// à l'enfant diffère — et avec l'escalier de répétition espacée, qui recule pareil. Ne pas
		// le compter dirait qu'une notion est sue alors que l'enfant vient de demander la réponse.
		// Le journal d'erreurs, lui, garde la nuance (`sansTentative`) : elle sert à ne pas faire
		// croire au parent à une confusion de raisonnement, pas à excuser un rappel manqué.
		// EXCLU : un élément d'entretien du niveau inférieur (#232). `recordLessonStats` range ses
		// entrées au niveau de STOCKAGE de la leçon, c'est-à-dire au niveau ACTIF : y verser la
		// réussite d'un exercice sorti au niveau d'en dessous ferait lire au parent une acquisition
		// CM1 flattée par des questions CE2. La bonne cible serait la fenêtre du niveau entretenu,
		// mais `recordLessonStats` ne sait pas encore recevoir un niveau sans journaliser une
		// SECONDE activité pour la même séance. Le palier de répétition espacée, lui, avance bien
		// (ci-dessus) : c'est ce qui pilote l'entretien.
		if (!it.niveau) {
			const b = perLesson[it.lessonId] || (perLesson[it.lessonId] = { ok: 0, total: 0 });
			b.total++;
			if (reussi) b.ok++;
		}
	}
	if (reussi) {
		score++;
		addXP(1);
	}
}

/* ---------- Journal des erreurs de la révision (#391) ----------
   La révision espacée journalise ses erreurs comme les runners d'entraînement, sous le
   mode 'revision' : c'est justement le moment où l'enfant rejoue ce qu'il rate, donc le
   signal le plus utile à l'encadrant — il manquait au journal. Chaque `render*` capture
   lui-même juste avant son `grade` / `gradeTuile` (comme les runners de leçon le font
   avant `wireNext`) : la réponse DONNÉE n'est connue que là, sous la forme propre au
   widget, et un tri ou un problème produit PLUSIEURS entrées (une par mot mal classé,
   une par sous-question ratée) qu'un point d'entrée unique ne saurait pas produire.
   Aucune capture pour une réussite. `sansTentative` (#467) sert au problème PASSÉ, qui
   mêle sur la même question des cases vides (« n'a pas essayé ») et des cases remplies et
   fausses (vraies erreurs) ; un item passé SANS aucune saisie passe par `capterPasse`. */
function capterRev(o: {
	text: string;
	figure?: SafeHtml;
	donnee: string;
	attendue: string;
	lessonId: string | null;
	sansTentative?: boolean;
}): void {
	capterErreur({ ...o, mode: 'revision' });
}

/* Grille posée : UNE entrée pour l'opération (jamais une par chiffre), comme la fiche en
   saisie. La grille n'a pas d'énoncé textuel → on le reconstruit depuis les opérandes
   (`item.posed`). Les cellules du RÉSULTAT sont les DERNIÈRES de la grille (les produits
   partiels d'une multiplication à deux chiffres les précèdent) ; on ne journalise que si
   leurs chiffres attendus recomposent bien la réponse, garde-fou si la disposition de la
   grille changeait. Comme la fiche, une erreur portant UNIQUEMENT sur une retenue ou un
   produit partiel n'est pas journalisée (rien de lisible à montrer au parent) : le résultat
   final est alors juste. */
function journaliserPosee(
	it: Extract<RevItem, { kind: 'num' }>,
	analyse: ResultatPosee | null,
	cells: readonly HTMLInputElement[],
): void {
	const p = it.item.posed;
	// Multiplication CM1 (#800, critère 7) : une entrée par ligne fausse, et une pour
	// l'addition si elle est fausse — comme la fiche (`entreesGrillesCm1`, ui/session.ts).
	if (p?.variante === 'cm1' && p.op === 'x') {
		const saisie = decouperSaisieMultiplication(
			p.a,
			p.b,
			cells.map((c) => c.value),
		);
		for (const e of journalMultiplication(p.a, p.b, saisie))
			capterRev({ ...e, lessonId: it.lessonId });
		return;
	}
	if (!p || !analyse?.journaliser) return;
	capterRev({
		text: enoncePosee(p),
		donnee: analyse.donnee,
		attendue: String(it.item.answer),
		lessonId: it.lessonId,
	});
}

/* Résultat saisi dans une grille posée, analysé une seule fois pour le journal ET pour le
   rappel de la réponse donnée (#503) : les deux doivent montrer le même nombre. `null` si
   les dernières cellules ne recomposent pas la réponse attendue (cf. ci-dessus). */
function resultatPosee(
	it: Extract<RevItem, { kind: 'num' }>,
	cells: HTMLInputElement[],
): ResultatPosee | null {
	const attendue = String(it.item.answer);
	const res = cells.slice(-attendue.length);
	if (res.map((c) => c.dataset.answer ?? '').join('') !== attendue) return null;
	return analyserResultatPosee(
		res.map((c, pos) => ({
			pos,
			saisie: c.value.trim(),
			correct: Number(c.value.trim()) === Number(c.dataset.answer),
		})),
	);
}

/* Énoncé lisible d'une opération posée (la grille n'a pas d'énoncé textuel) : partagé par
   la journalisation d'une erreur et celle d'un item passé (#467). */
function enoncePosee(p: NonNullable<Item['posed']>): string {
	return `${p.a} ${p.op === 'x' ? '×' : p.op} ${p.b}`;
}

/* Trois issues possibles pour une question : réussie, ratée, ou RÉVÉLÉE à la demande
   (#467, « Je ne sais pas, montre-moi ») — un état à part entière, ni succès ni échec. */
type EtatVerdict = 'ok' | 'ko' | 'reveal';

/* Comment on nomme la réponse montrée. `parIntervalle` (#446) : la valeur affichée n'est
   qu'UN exemple parmi les acceptées → singulier indéfini. Lu par le verdict à l'écran ET par
   son annonce non visuelle, qui doivent dire la même chose. */
function labelReponse(parIntervalle: boolean): string {
	return parIntervalle ? 'Une réponse possible' : 'La bonne réponse';
}

/* Annonce non visuelle d'un verdict ORDINAIRE (juste / faux). Les formats sans widget — saisie,
   QCM, mot d'orthographe, opération posée — ne l'annonçaient NULLE PART : ils n'ont pas de
   région live, le texte du verdict s'affiche sans être lu, et le focus part sur
   « Continuer ▶ », qui ne dit que « Continuer ». Un enfant
   qui n'y voit pas ne savait donc pas s'il avait eu juste ou faux. On passe par la MÊME région
   et le MÊME repli que la révélation (`annoncerStatut`) : une seule règle pour les deux issues.
   Le message dit le verdict, puis la bonne réponse quand elle est révélée à l'écran — jamais
   plus que ce que l'enfant voyant lit au même moment.
   `lu` (#503) : ce qui se DIT, quand l'écran montre autre chose qu'un texte lisible tel quel
   (QCM : fraction en toutes lettres, signe de ponctuation nommé). `donnee` ajoute le rappel
   de la réponse donnée AVANT la bonne réponse, dans l'ordre où l'écran les montre. */
function annoncerVerdict(
	reussi: boolean,
	correct: string,
	parIntervalle: boolean,
	lu: { donnee?: string; bonne?: string; complement?: string } = {},
): void {
	const rappel = lu.donnee ? ` ${rappelDonnee(lu.donnee)}` : '';
	const complement = lu.complement ? ` ${lu.complement}` : '';
	const bonne = lu.bonne ?? formatReponseRevelee(correct);
	annoncerStatut({
		scope: document.querySelector('.revision'),
		repli: '#revStatus',
		// Un widget qui a sa propre région vient d'y annoncer son verdict, paire par paire ou
		// mot par mot (tri, appariement, clic-mot, problème) : ce résumé global l'écraserait
		// par quelque chose de moins précis. On ne parle donc que pour les formats muets.
		seulementRepli: true,
		message: reussi
			? "Bravo, c'est juste."
			: `Ce n'est pas ça.${rappel} ${labelReponse(parIntervalle)} : ${bonne}.${complement}`,
	});
}

/* Réponse DONNÉE par l'enfant, rappelée après une erreur (#503) : `vue` est ce qui
   s'affiche (la saisie telle quelle, le choix tel que sur son bouton — fraction empilée,
   mot de ponctuation), `lue` ce que dit l'annonce (le même choix par son libellé). */
type ReponseDonnee = { vue: SafeHtml; lue: string };

/* Phrase du rappel, à l'oreille. La MÊME qu'au sprint (`sprintShowCorrection`) : l'enfant
   retrouve « Tu as répondu … » d'un écran à l'autre, et la spec e2e les tient ensemble. */
function rappelDonnee(lue: string): string {
	return `Tu as répondu ${lue}.`;
}

/* Saisie libre (champ ou grille posée) : affichée TELLE QUELLE — aucune remise en forme
   d'un nombre, qui masquerait justement la faute de frappe à voir. Seul un signe de
   comparaison est nommé, comme au sprint (`reponseLisible`) : un glyphe isolé au milieu
   d'une phrase ne se lit ni à l'œil ni au lecteur d'écran. Passe par le gabarit `html` :
   une saisie « <b>x</b> » reste du texte. */
function saisieDonnee(valeur: string): ReponseDonnee {
	const lue = reponseLisible(valeur.trim());
	return { vue: html`${lue}`, lue };
}

/* Verdict + bouton « Continuer / Terminer ». `mathInline` (= échappe + empile les
   fractions « n/d ») : la bonne réponse révélée s'affiche en barre horizontale comme
   les choix, pas en oblique (#264). Sans effet sur les réponses non fractionnaires.
   Options NOMMÉES (#503) : cinq paramètres positionnels dont deux optionnels de même type
   se confondaient à l'appel (`verdictHTML('ko', undefined, x)` ne disait pas ce qu'était x).
   `donnee` (#503, erreur seulement) : la réponse de l'enfant, rappelée sur sa propre ligne
   AVANT le verdict, hors de `.rev-feedback` — sa valeur n'y concurrence donc pas la bonne
   réponse, seul `<strong>` du verdict. */
function verdictHTML({
	etat,
	correct,
	extra = VIDE,
	parIntervalle = false,
	donnee,
}: {
	etat: EtatVerdict;
	correct?: string;
	extra?: SafeHtml;
	parIntervalle?: boolean;
	donnee?: SafeHtml;
}): SafeHtml {
	// `correct` absent (moteurs qui révèlent EUX-MÊMES la bonne réponse en place —
	// problème marqué étape par étape, clic-mot surligné) → verdict sans ligne
	// « La bonne réponse : … » redondante. `extra` insère un complément
	// (ex. l'explication de stratégie) entre le verdict et le bouton.
	// `parIntervalle` (#446) : item corrigé par appartenance à un intervalle (intercaler) →
	// la valeur montrée n'est qu'UN exemple ; on ne lui donne donc pas le statut de réponse
	// unique, sinon la correction contredit la consigne (« plusieurs réponses possibles »).
	const label = labelReponse(parIntervalle);
	// Réponse révélée écrite comme dans les énoncés (#501) : groupée, virgule française.
	// Un mot, un signe ou une bande d'intercalation en ressortent inchangés.
	const affichee = correct === undefined ? undefined : formatReponseRevelee(correct);
	let verdict: SafeHtml;
	if (etat === 'ok') verdict = html`<div class="rev-feedback ok">✓ Bravo !</div>`;
	else if (etat === 'reveal') {
		// Ton NEUTRE (#467) : ni rouge ni ✗ — l'enfant n'a pas échoué, il a demandé à voir —
		// et aucune animation (ni célébration, ni signal d'erreur). La réponse reste mise en
		// valeur en --ok comme dans les autres verdicts : c'est bien la bonne qu'il regarde.
		// Formulation issue du module partagé (source unique) : d'un écran à l'autre, l'enfant
		// lit exactement la même phrase. `parIntervalle` (#446) → singulier INDÉFINI.
		const rep = affichee
			? ligneRevelation(parIntervalle ? 'une réponse possible' : 'la réponse', mathInline(affichee))
			: REVELATION_EN_PLACE;
		verdict = html`<div class="rev-feedback reveal">
        <span class="rev-reveal-lab">${REVEAL_LAB}</span>
        <span class="rev-reveal-rep">${rep}</span>
      </div>`;
	} else {
		// Le rouge ne marque que l'erreur (#503) : le ✗, dans son propre élément, et la réponse
		// donnée du rappel. Le texte du message reste à l'encre, la bonne réponse en vert.
		// Le ✗ est masqué au lecteur d'écran : décoratif ici, l'annonce dit déjà « Ce n'est pas
		// ça », et un glyphe lu (« croix », « multiplication ») ne ferait que l'embrouiller.
		const marque = html`<span class="rev-marque-ko" aria-hidden="true">✗</span>`;
		verdict = affichee
			? html`<div class="rev-feedback ko">${marque} ${label} : <strong>${mathInline(affichee)}</strong></div>`
			: html`<div class="rev-feedback ko">${marque} Regarde la correction, puis continue.</div>`;
	}
	// Rappel de la réponse donnée (#503) : « Tu as répondu » l'introduit — jamais deux valeurs
	// côte à côte que seule la couleur distinguerait. Testé sur le BALISAGE : un fragment vide
	// est un objet, donc vrai, et donnerait la ligne « Tu as répondu . ».
	const rappel =
		etat === 'ko' && donnee?.balisage
			? html`<div class="rev-donnee">Tu as répondu <strong>${donnee}</strong>.</div>`
			: VIDE;
	// Étayage de la notion (#490) : proposé sur une erreur ou une révélation, jamais sur une
	// réussite. Placé APRÈS la bonne réponse et AVANT « Continuer ▶ » : l'enfant lit d'abord
	// ce qu'il cherchait, puis choisit d'approfondir. Placé avant la réponse, ou aussi lourd
	// que « Continuer », il serait cliqué par réflexe sans être lu.
	const etay = etat !== 'ok' && etayageDemande() ? lienEtayageHTML('etay-lien', 'revEtayage') : '';
	return html`${rappel}${verdict}${extra}${etay}
    <div class="rev-actions"><button class="rev-btn" id="revNext">${idx + 1 < items.length ? 'Continuer ▶' : 'Terminer'}</button></div>`;
}

/* De quoi étayer l'élément courant, ou `null`. Un seul endroit pour la question, posée à
   l'identique par le rendu du lien et par son câblage : les deux ne peuvent donc pas
   diverger et laisser un lien mort. `posed` fait dérouler L'OPÉRATION QUE L'ENFANT VIENT DE
   RATER (un mot d'orthographe, lui, n'appartient à aucune leçon du catalogue). */
function etayageDemande(): EtayageDemande | null {
	const it = items[idx];
	const lesson = it.kind === 'word' ? undefined : getLessonById(it.lessonId);
	if (!lesson) return null;
	const niveau = it.niveau ? effectiveLevel(lesson, it.niveau) : niveauLecon(lesson);
	if (!etayageDisponible(lesson, niveau)) return null;
	const posed = it.kind === 'num' ? it.item.posed : undefined;
	// Hors plafond de pas (multiplication CM1 à 4 × 3 chiffres, #800) : l'exemple de la leçon.
	const exemple = posed ? exemplePoseeRejouable(posed) : undefined;
	return {
		lesson,
		niveau,
		...(exemple ? { exemple } : {}),
	};
}

function wireRevNext() {
	document.getElementById('revNext')!.addEventListener('click', next);
	// Étayage (#490) : câblé ici, où passent TOUS les verdicts de la révision (réponse,
	// révélation, widget figé) — un seul point de câblage pour un seul point de rendu.
	const etay = document.getElementById('revEtayage');
	const demande = etay ? etayageDemande() : null;
	if (etay && demande)
		etay.addEventListener('click', () => ouvrirEtayage({ ...demande, trigger: etay }));
	document.getElementById('revNext')!.focus();
}

/* RÉUSSITE d'une saisie, d'un QCM, d'une opération posée ou d'un mot : le verdict remplace
   le stage. Une ERREUR sur les trois premiers passe par `gradeErreur`, qui garde la question
   (#503) ; le mot d'orthographe, lui, ouvre l'atelier de correction.
   `parIntervalle` (#446) : voir verdictHTML (réponse non unique → singulier indéfini). */
function grade(reussi: boolean, correct: string, parIntervalle = false) {
	recordGrade(reussi);
	document.getElementById('revStage')!.innerHTML = verdictHTML({
		etat: reussi ? 'ok' : 'ko',
		correct,
		parIntervalle,
	}).balisage;
	// Annonce APRÈS le remplacement du stage : la région visée est bien celle qui survit à la
	// question (`#revStatus`, posée hors de #revStage), et non un reste de la question effacée.
	annoncerVerdict(reussi, correct, parIntervalle);
	wireRevNext();
}

/* ERREUR sur une saisie, un QCM ou une opération posée (#503). Le verdict remplaçait toute
   la carte : l'enfant lisait « La bonne réponse : 9 » sans la question, ni sa propre réponse
   — impossible d'y voir une faute de frappe ou un mauvais clic (un enfant qui croyait avoir
   touché le bon choix n'a compris la correction qu'avec un adulte). La question reste donc
   sur la carte, FIGÉE comme un widget après une révélation (champ et choix lisibles, plus
   actionnables), et le verdict s'écrit dessous (#revAfter), précédé du rappel de la réponse
   donnée. Le focus part sur « Continuer ▶ » ; Entrée y mène aussi depuis la carte, « Valider »
   ayant disparu avec le bloc de décision.
   - `donnee` absente : pas de rappel (grille posée dont seul un produit partiel est faux) ;
   - `bonneLue` : la bonne réponse telle que l'annonce la DIT, quand l'écran la montre sous
     une forme qui ne se lit pas telle quelle (QCM : fraction, signe de ponctuation) ;
   - `extra` : complément affiché sous le verdict (correction rédigée d'une saisie, #758).
     Porteur de l'id `ID_CORRECTION_REDIGEE`, il DÉCRIT « Continuer ▶ » (`aria-describedby`) :
     l'annonce du verdict (#revStatus) ne le lit pas, et le focus part sur ce bouton. Une
     seconde région live doublerait l'annonce ; la description, elle, se lit avec le focus. */
const ID_CORRECTION_REDIGEE = 'revExpl';
function gradeErreur(o: {
	correct: string;
	parIntervalle?: boolean;
	donnee?: ReponseDonnee;
	bonneLue?: string;
	extra?: SafeHtml;
	/** Phrase lue après le verdict quand `extra` montre une explication ouverte. */
	extraLu?: string;
}): void {
	const parIntervalle = o.parIntervalle ?? false;
	recordGrade(false);
	figerCarte(document.getElementById('revStage')!);
	const after = document.getElementById('revAfter')!;
	after.innerHTML = verdictHTML({
		etat: 'ko',
		correct: o.correct,
		extra: o.extra,
		parIntervalle,
		donnee: o.donnee?.vue,
	}).balisage;
	if (after.querySelector(`#${ID_CORRECTION_REDIGEE}`))
		document.getElementById('revNext')!.setAttribute('aria-describedby', ID_CORRECTION_REDIGEE);
	annoncerVerdict(false, o.correct, parIntervalle, {
		donnee: o.donnee?.lue,
		bonne: o.bonneLue,
		complement: o.extraLu,
	});
	wireRevNext();
}

/* Tuiles / ordre / tri : le widget vient d'être figé + marqué (✓/✗) par le binder ;
   on garde ces marques visibles et on insère le verdict EN DESSOUS (#revAfter), au
   lieu de remplacer tout le stage — sinon l'enfant ne verrait jamais les marques.
   `parIntervalle` (#446) : voir verdictHTML (réponse non unique → singulier indéfini). */
function gradeTuile(reussi: boolean, correct: string, parIntervalle = false) {
	recordGrade(reussi);
	document.getElementById('revAfter')!.innerHTML = verdictHTML({
		etat: reussi ? 'ok' : 'ko',
		correct,
		parIntervalle,
	}).balisage;
	// Même annonce que `grade` : la comparaison en tuiles et le rangement d'une suite
	// n'ont pas de région live à eux (seuls tri, appariement, clic-mot et problème en
	// montent une), donc leur verdict ne se lisait QUE dans les marques ✓/✗ du widget.
	// `annoncerStatut` cède la place à la région du widget quand elle existe : les quatre
	// formats bavards continuent d'annoncer eux-mêmes, sans doublon.
	annoncerVerdict(reussi, correct, parIntervalle);
	wireRevNext();
}

function next() {
	idx++;
	if (idx >= items.length) return renderDone();
	renderCurrent();
}

function renderDone() {
	active = false; // terminée : plus rien à perdre, pas de confirmation de sortie
	nettoyerTaches(); // dernier mot affiché : plus rien à retracer au resize
	// Une session de révision TERMINÉE compte comme une « révision » de la semaine
	// (objectif de régularité #178). Pas de classement ni de médaille : ce run
	// n'alimente aucun podium, il sert seulement au comptage via countSince.
	recordRun('revision-espacee', score, items.length, Date.now() - startTs);
	// Stats de leçon (#541) + point d'activité (#319). `recordLessonStats` journalise lui-même
	// l'activité et les franchissements de palier : c'est pourquoi on ne l'appelle PAS en plus de
	// recordSessionActivity, qui ferait un doublon dans le graphe. Une session composée
	// uniquement de MOTS d'orthographe n'a, elle, aucune stat de leçon à écrire (donc rien qui
	// journalise l'activité) — d'où le repli explicite, sans quoi elle disparaîtrait du graphe.
	if (Object.keys(perLesson).length) recordLessonStats(perLesson, 'revision');
	else recordSessionActivity('revision');
	// Franchissements d'état des listes de dictée (#541) : la révision rejoue des MOTS, elle peut
	// donc faire basculer une liste sans qu'aucune dictée n'ait été lancée. Appelé même sans item
	// de mot dans la session : ce qui compte aussi ici, c'est de dater la mise en service du
	// journal pour ce profil (cf. journaliserPaliersOrtho).
	journaliserPaliersOrtho(dicteeDisponible(), Date.now());
	// Récap éphémère (#537) : une révision rejoue des notions de plusieurs origines, et son
	// écran de fin n'en nommait aucune. On les liste depuis les ITEMS joués et non depuis
	// `perLesson` — ce dernier écarte volontairement l'entretien du niveau inférieur (#232),
	// parce qu'il alimente des STATS ; le récap, lui, ne mesure rien, il nomme ce que
	// l'enfant vient de faire, y compris une notion revue au niveau d'en dessous. Les MOTS
	// d'orthographe n'ont pas de leçon au catalogue : ils sont nommés par leur groupe, sans
	// quoi une révision composée uniquement de mots — le cas le plus courant — n'aurait rien
	// à dire. Mémorisé même quand l'écran ne l'affiche pas : le récap du programme du jour
	// en a besoin pour nommer sa tuile « Révision ».
	const notionsRecap: NotionRecap[] = [];
	for (const it of items) {
		const n = it.kind === 'word' ? notionGroupe(it.groupLabel) : notionLecon(it.lessonId);
		if (n) notionsRecap.push(n);
	}
	noterNotions('revision', notionsRecap);
	const stage = document.getElementById('revStage')!;
	if (!stage) return;
	document.querySelector('.rev-hud')?.remove();
	viderStatut(); // l'écran de fin ne doit pas garder la dernière réponse révélée en sr-only
	stage.classList.remove('rang-place'); // marges du tableau #756 : plus de question ici
	// Mots qui ont résisté (#618) : inséré ENTRE le score et le récap de notions (#537),
	// sans remplacer ni l'un ni l'autre. Le score `8/10` reste tel quel — cet écran
	// affichait déjà un décompte, ce n'est pas ce cadrage qui l'introduit — et le récap
	// de notions garde sa règle et son plafond de 5.
	const difficiles = motsDifficiles;
	stage.innerHTML = html`<div class="rev-done">
    <div class="rev-done-big">${score}/${items.length}</div>
    <div class="rev-done-lab">révision terminée</div>
    <div class="rev-done-sub">Les notions réussies reviendront plus tard, les autres plus tôt.</div>
    ${motsDifficilesHTML(difficiles, 'revision', 'rev-difficiles')}
    ${recapAutonomeHTML('revision', notionsRecap, 'rev-recap')}
    <div class="rev-actions"><button class="rev-btn" id="revHome">${icon('house')} Accueil</button></div>
  </div>`.balisage;
	document.getElementById('revHome')!.addEventListener('click', goHome);
	// « Relire ces mots » : sélection SANS liste d'origine — une révision tire ses mots
	// dans toute la banque. La page de relecture ramène alors à l'accueil (critère 17).
	bindMotsDifficiles(stage, () => goOrthoRevoirMots(difficiles.map((m) => m.id)));
	// Récompenses réellement gagnées pendant la session (#659) : trophées et passage de
	// niveau. Une révision les faisait avancer sans jamais rien en dire — l'enfant les
	// retrouvait plus tard dans la galerie, sans lien avec ce qu'il venait de faire.
	// ICI et pas ailleurs : un franchissement tombe sur un item parmi douze, l'annoncer en
	// cours de session couperait le flux d'une séance multi-matières. Aucune célébration de
	// base à ajouter — on n'annonce que ce qui vient d'être gagné.
	// Focus posé AVANT d'ouvrir quoi que ce soit : la dernière question focalisait `#revNext`,
	// que le rendu de cet écran vient de détacher — `document.activeElement` est donc retombé
	// sur `<body>`, et c'est lui qu'`activateModal` capturerait comme point de retour. La modale
	// se fermerait alors sur un focus nulle part (`body.focus()` est un no-op), exactement ce
	// que `restoreFocus` dit vouloir éviter. Même geste que la pause d'orthographe.
	document.getElementById('revHome')!.focus({ preventScroll: true });
	// Étoiles de liste gagnées PENDANT la session (#640, critères 10 à 12) : annoncées ICI,
	// au même endroit que les trophées et les niveaux. Annoncées tout de suite, et non
	// différées à la prochaine ouverture de la liste : une liste qu'on vient d'étoiler n'a
	// plus de raison d'être rouverte, donc l'annonce pouvait ne jamais partir. Plusieurs
	// listes peuvent basculer dans la même séance (les mots sont tirés dans toute la
	// banque) : chacune a son entrée. Une liste déjà étoilée à l'ouverture n'en a aucune —
	// la célébration tient à une TRANSITION (critère 13).
	const celeb: CelebEntry[] = ortho.listes
		.filter((l) => !listesEtoileesAvant.has(l.id) && estEtoilee(l))
		.map((l) => ({ icon: '🌟', text: `Liste prête : ${l.label}` }));
	const gains = recompensesFin(niveauAvant, celeb);
	niveauAvant = gains.niveauApres;
	announceRewards(gains.niveauGagne, gains.recompensesNiv, gains.celeb);
}
