/* ============================================================
   Séance partagée (#734) — le PASSAGE d'un envoi par l'enfant.

   Logique pure et persistance du premier passage : ce que l'écran rend (les items
   d'un envoi), ce qu'il note (un statut par item), ce qu'il fige (le premier
   passage terminé, une seule fois par couple envoi × profil).
   ============================================================ */
import { dispositionPosee, type Item } from '../items';
import { getLessonById, itemDepuisExercice, type LessonDef, type SchoolLevel } from '../catalog';
import {
	consignePourNiveau,
	defaultMode,
	seJoueEnRunner,
	type Exercise,
	type ExerciseMode,
	type TypeRunner,
} from '../exercise';
import { labelLecon } from '../levels';
import {
	attendueLisibleItem,
	donneeDivisionFausse,
	enonceClicMotJournal,
	enonceDroiteJournal,
	enonceListeJournal,
	enonceProblemeLisible,
	questionPourJournal,
} from '../erreur-representation';
import { estListe } from '../qcm-liste';
import {
	attendueDivision,
	corrigerDivision,
	operationDivision,
	potenceVide,
	saisieDivisionLisible,
	type Division,
	type SaisieDivision,
} from '../division-posee';
import {
	attendueDeplacement,
	corrigerDeplacement,
	enonceJournal as enonceDeplacement,
	estProgrammer,
	type ReponseDeplacement,
} from '../deplacement-lecon';
import type { ExerciceDeplacement } from '../exercise';
import { addXP, recordActivitePartage } from '../progress';
import { lsGet, lsGetRaw, lsSet } from '../storage';
import { enonceJournalOrtho } from '../orthographe/exercise';
import { ID_DICTEE_ENVOYEE } from '../orthographe/lessons';
import type { Envoi, MotDictee } from './envoi';
import { figerResultat, type Capture, type ItemCapture } from './capture';
import { schemaResultatGarde, type Resultat, type StatutReponse } from './resultat';
import { pseudo as schemaPseudo } from './textes';

/** Mode d'une séance partagée : état de session de l'écran, et mode des erreurs qu'elle
 *  journalise (l'encadrant lit « séance partagée » à côté de l'erreur). */
export const MODE_PARTAGE = 'partage';

/** XP de participation d'un premier passage terminé, quel que soit le score (critère 23). */
export const XP_PARTICIPATION = 5;

/** Part d'items répondus (juste, faux ou « je ne sais pas ») qui termine un passage :
 *  la même que celle qui fait compter une fiche ordinaire. */
export const SEUIL_REPONDUS = 0.6;

/** Premiers passages du profil actif, par identifiant d'envoi. */
export const PARTAGES_RECUS_KEY = 'ludaskia_partagesRecus';

/** Nombre de premiers passages gardés par profil : au-delà, le plus ancien (par date)
 *  est oublié, et son lien rouvert redevient un premier passage (+5 XP compris). Un
 *  passage garde tous ses énoncés : un bilan complet pèse plusieurs dizaines de Ko, dans
 *  un `localStorage` d'environ 5 Mo partagé avec tout le reste du profil. */
export const MAX_PASSAGES_GARDES = 30;

/** Un item prêt à rendre, et ce que le résultat en dira. */
export interface ItemPassage {
	item: Item;
	capture: ItemCapture;
}

/** Une leçon de l'envoi, telle que l'écran la présente. */
export interface BlocPassage {
	lecon: LessonDef;
	/** Libellé de la leçon au niveau de l'envoi. */
	titre: string;
	/** Consigne de la fiche, au niveau de l'envoi. */
	consigne: string;
	items: ItemPassage[];
}

/** Un mot d'une dictée envoyée, et ce que le résultat en dira. */
export interface ItemDictee {
	mot: MotDictee;
	capture: ItemCapture;
}

/** Pourquoi un envoi bien formé ne se joue pas ici :
 *  - `lecon` : une leçon de l'envoi n'existe pas dans cette version du catalogue ;
 *  - `format` : l'envoi ne se joue ni en fiche ni dans UN runner (exercices de formats
 *    mêlés). */
export type RaisonInjouable = 'lecon' | 'format';

/** Runner d'écran qui joue un envoi « leçon », comme en jeu libre : le type de ses
 *  exercices, et le mode effectif (celui de l'encadrant, ou le mode par défaut). */
export interface JeuRunner {
	type: TypeRunner;
	mode: ExerciseMode | undefined;
}

export type Passage =
	| {
			ok: true;
			envoi: Envoi;
			blocs: BlocPassage[];
			/** Absent : l'envoi se joue en fiche (une leçon en saisie, ou un bilan). */
			runner?: JeuRunner;
			/** Une dictée : ses mots, un à la fois, sous la dictée de la synthèse vocale. Les
			 *  blocs sont alors vides. */
			dictee?: ItemDictee[];
	  }
	| { ok: false; raison: RaisonInjouable };

/** Ce que la correction d'un champ a donné. `pos` : rang du chiffre dans le résultat
 *  d'une opération posée, dont chaque chiffre est un champ. */
export interface ChampCorrige {
	saisie: string;
	correct: boolean;
	pos?: number;
}

/* ---------- Préparer : de l'envoi aux items de la fiche ---------- */

/** Prépare le passage d'un envoi : un bloc par leçon, un item par exercice, dans l'ordre
 *  de l'envoi. N'écrit rien : préparer (puis abandonner) ne consomme pas le premier
 *  passage (critère 16). Le niveau du titre, de la consigne et des items est celui de
 *  l'ENVOI, jamais celui du profil actif (critère 2). */
export function preparerPassage(envoi: Envoi): Passage {
	if (envoi.nature === 'dictee') {
		const lecon = envoi.lecon ?? ID_DICTEE_ENVOYEE;
		return { ok: true, envoi, blocs: [], dictee: envoi.mots.map((m) => itemDictee(m, lecon)) };
	}
	const blocs: BlocPassage[] = [];
	let runner: JeuRunner | undefined;
	for (const bloc of envoi.blocs) {
		// Jugé bloc par bloc, pas sur l'accumulateur : un envoi « leçon » n'a qu'un bloc
		// aujourd'hui, mais ce qui vaut pour un bloc ne doit pas déborder sur le suivant.
		let enRunner = false;
		// L'id relu sur la leçon trouvée : un id comme `constructor` ne doit pas passer pour
		// une leçon en tombant sur un prototype.
		const lecon = getLessonById(bloc.lecon);
		if (!lecon || lecon.id !== bloc.lecon) return { ok: false, raison: 'lecon' };
		// Une leçon se joue comme en jeu libre : en fiche, ou dans le runner d'écran de son
		// mode. Mode absent = mode par défaut de la leçon, comme `runLecon`. Un bilan, lui,
		// replie tout format en fiche (`itemDepuisExercice`), comme le bilan ordinaire.
		if (envoi.nature === 'lecon') {
			const mode = bloc.mode ?? defaultMode(lecon.exerciseType);
			const jeu = jeuDuBloc(bloc.exercices, mode);
			if (jeu === null) return { ok: false, raison: 'format' };
			if (jeu !== 'fiche') runner = { type: jeu, mode };
			enRunner = jeu !== 'fiche';
		}
		// Grille « programmer » dans un bilan (#762, § 5.2) : la consigne du bloc est celle du
		// geste « suivre », et la fiche n'a pas d'écran de composition. `composerBilan` n'en
		// tire jamais ; un lien forgé qui en porte une est refusé plutôt que mal posé.
		else if (bloc.exercices.some((ex) => ex.type === 'deplacement' && estProgrammer(ex)))
			return { ok: false, raison: 'format' };
		// Liste à cocher jouée en fiche (bilan) : chaque liste y devient une question oui/non
		// (#802), que la consigne de la leçon (« Coche…, puis valide ») ne décrit pas.
		const repli =
			!enRunner && bloc.exercices.some(estListe) ? lecon.exerciseType.repliListe : undefined;
		blocs.push({
			lecon,
			titre: labelLecon(lecon, envoi.niveau),
			consigne: repli?.consigneEcran ?? consigneFiche(lecon, envoi.niveau),
			items: bloc.exercices.map((ex) => itemPassage(lecon, ex, bloc.mode, enRunner)),
		});
	}
	return runner ? { ok: true, envoi, blocs, runner } : { ok: true, envoi, blocs };
}

/* Comment se joue un bloc : en fiche, dans UN runner, ou pas du tout (`null`) quand ses
   exercices mêlent les formats. Le jeu libre aiguille sur le premier exercice tiré et le
   runner suppose ensuite les autres du même type : un envoi mêlé n'a pas d'écran qui le
   joue en entier. Chaque exercice est regardé, pas le premier seul. */
function jeuDuBloc(
	exercices: readonly Exercise[],
	mode: ExerciseMode | undefined,
): 'fiche' | TypeRunner | null {
	const jeux = new Set(exercices.map((ex) => (seJoueEnRunner(ex.type, mode) ? ex.type : 'fiche')));
	const [jeu] = jeux;
	return jeux.size === 1 ? jeu : null;
}

/* Consigne d'action du TYPE d'exercice au niveau de l'envoi, comme la fiche ordinaire d'une
   leçon moderne (`buildLessonFiche`). Pas pour le calcul mental HÉRITÉ : sa fiche ordinaire
   porte la consigne propre à la leçon (`LESSONS_CALCUL_MENTAL`), la séance partagée celle
   de son type. */
function consigneFiche(lecon: LessonDef, niveau: SchoolLevel): string {
	return (
		consignePourNiveau(lecon.exerciseType, niveau) ??
		(lecon.subject === 'math' ? 'Complète.' : 'Écris la forme correcte.')
	);
}

function itemPassage(
	lecon: LessonDef,
	ex: Exercise,
	mode: ExerciseMode | undefined,
	enRunner: boolean,
): ItemPassage {
	const item = itemDepuisExercice(lecon, ex);
	const capture: ItemCapture = {
		lecon: lecon.id,
		enonce: enRunner ? enonceRunner(ex) : enonceLisible(item),
		// Une liste jouée dans son runner attend QUELS nombres cocher (la phrase de corrigé),
		// pas le « Oui/Non » de son repli de fiche (#802).
		attendue: enRunner && estListe(ex) ? ex.liste.corrigePapier : attenduePassage(item),
	};
	if (mode !== undefined) capture.mode = mode;
	return { item, capture };
}

/* La bonne réponse telle que l'encadrant la lira : une potence (#816) attend un quotient ET
   un reste, pas le seul quotient de son item. */
function attenduePassage(item: Item): string {
	// Une grille (#762) attend « Case C3 », comme son journal sur tous les chemins (D17.11).
	if (item.deplacement) return attendueDeplacement(item.deplacement.exercice);
	return item.division
		? attendueDivision(item.division.dividende, item.division.diviseur)
		: attendueLisibleItem(item);
}

/* Un mot dicté. L'énoncé est celui du journal de la dictée en jeu libre (« Mot à écrire
   sous la dictée », ou la phrase à trou d'un verbe) : le même geste se raconte de la même
   façon quel que soit le chemin. Le « comme dans » n'y entre pas, l'attendu porte le mot. */
function itemDictee(mot: MotDictee, lecon: string): ItemDictee {
	return {
		mot,
		capture: {
			lecon,
			mode: 'dictee',
			enonce: enonceJournalOrtho(mot, 'dictee'),
			attendue: mot.mot,
		},
	};
}

/* L'énoncé tel que l'encadrant le lira : la forme du journal d'erreurs (`@` → « … »,
   dessin signalé), et l'opération elle-même pour une opération posée, dont l'item n'a
   pas de texte. */
function enonceLisible(item: Item): string {
	if (item.kind === 'posed' && item.posed) return dispositionPosee(item.posed).operation;
	if (item.division) return operationDivision(item.division.dividende, item.division.diviseur);
	return questionPourJournal(item.text, !!item.figure?.balisage);
}

/* L'énoncé d'un exercice joué dans son runner : celui que le runner écrit dans le journal.
   Le repli en fiche (`itemDepuisExercice`) ne garde la question que des formats qu'une
   fiche sait poser, et laisserait vide l'énoncé d'un tableau de conversion. */
function enonceRunner(ex: Exercise): string {
	if (ex.type === 'clicMot') return questionPourJournal(enonceClicMotJournal(ex));
	// Une liste sans ses nombres ne dit pas sur quoi portait la consigne (#802).
	if (estListe(ex)) return questionPourJournal(enonceListeJournal(ex));
	if (ex.type === 'droiteGraduee') return questionPourJournal(enonceDroiteJournal(ex), true);
	// Une grille (#762) : l'énoncé de son journal, la grille signalée.
	if (ex.type === 'deplacement') return questionPourJournal(enonceDeplacement(ex), true);
	// La division posée (#801) se raconte par son opération, comme dans son journal.
	if (ex.type === 'divisionPosee')
		return questionPourJournal(operationDivision(ex.dividende, ex.diviseur));
	// L'opération posée (#808, jouée une par écran) aussi, comme dans son journal.
	if (ex.type === 'posed') return dispositionPosee(ex).operation;
	if (ex.type === 'probleme')
		return questionPourJournal(enonceProblemeLisible(ex), !!ex.figure?.balisage);
	if (!('question' in ex)) return '';
	const figure = 'figure' in ex ? ex.figure : undefined;
	return questionPourJournal(ex.question, !!figure?.balisage);
}

/* ---------- Noter : le statut d'un item ---------- */

/** Statut d'un item à partir de ses champs corrigés. « Je ne sais pas » l'emporte sur ce
 *  que contiennent les champs ; une opération posée n'est juste que si TOUS ses chiffres
 *  le sont, et sa saisie se lit dans l'ordre des chiffres. */
export function statutItem(
	champs: readonly ChampCorrige[],
	jnsp: boolean,
): { statut: StatutReponse; saisie: string } {
	if (jnsp) return { statut: 'jnsp', saisie: '' };
	if (champs.every((c) => c.saisie === '')) return { statut: 'vide', saisie: '' };
	if (champs.length === 1) {
		const [c] = champs;
		return { statut: c.correct ? 'juste' : 'faux', saisie: c.saisie };
	}
	const tries = [...champs].sort((a, b) => (a.pos ?? 0) - (b.pos ?? 0));
	const incomplet = tries.some((c) => c.saisie === '');
	return {
		statut: tries.every((c) => c.correct) ? 'juste' : 'faux',
		saisie: incomplet ? '(incomplet)' : tries.map((c) => c.saisie).join(''),
	};
}

/** Statut d'une potence d'un bilan envoyé (#816), par la correction de la leçon. `lignes` :
 *  une entrée de journal par étape fautive. */
export function statutPotence(
	division: Division,
	saisie: SaisieDivision,
	jnsp: boolean,
): {
	statut: StatutReponse;
	saisie: string;
	lignes?: { text: string; donnee: string; attendue: string }[];
} {
	if (jnsp) return { statut: 'jnsp', saisie: '' };
	if (potenceVide(saisie)) return { statut: 'vide', saisie: '' };
	const c = corrigerDivision(division.dividende, division.diviseur, saisie);
	if (c.juste) return { statut: 'juste', saisie: saisieDivisionLisible(saisie, division) };
	return {
		statut: 'faux',
		saisie: donneeDivisionFausse(division, saisie),
		lignes: c.erreurs.map((e) => e.journal),
	};
}

/** Statut d'une grille d'un bilan envoyé (#762), par la correction de la leçon. La saisie
 *  est la donnée du journal (« Case B2 ») ; « je ne sais pas » l'emporte sur la case posée,
 *  et une réponse d'une autre nature compte comme vide. */
export function statutDeplacement(
	ex: ExerciceDeplacement,
	r: ReponseDeplacement,
	jnsp: boolean,
): { statut: StatutReponse; saisie: string } {
	if (jnsp) return { statut: 'jnsp', saisie: '' };
	const c = corrigerDeplacement(ex, r);
	if (c.vide) return { statut: 'vide', saisie: '' };
	return { statut: c.juste ? 'juste' : 'faux', saisie: c.donnee };
}

/** Le passage est-il terminé ? Même seuil que l'enregistrement d'une fiche ordinaire,
 *  compté en items. « Je ne sais pas » est une réponse (avis specialiste-troubles-
 *  apprentissage) : c'est l'information la plus utile à l'adulte, et l'enfant honnête
 *  ne doit pas rester bloqué sous le seuil. */
export function passageTermine(statuts: readonly StatutReponse[]): boolean {
	if (statuts.length === 0) return false;
	const repondus = statuts.filter((s) => s !== 'vide').length;
	return repondus >= statuts.length * SEUIL_REPONDUS;
}

/* ---------- Le premier passage, gardé par le profil ---------- */

/* Lecture défensive : le stockage peut venir d'un import de sauvegarde. Chaque entrée
   repasse par le schéma, et une `Map` évite qu'un identifiant comme `__proto__` ou
   `constructor` ne touche un prototype. Une entrée illisible est oubliée, sans lever. */
function chargerPassages(): Map<string, Resultat> {
	return lirePassages(lsGet(PARTAGES_RECUS_KEY, {}));
}

function lirePassages(brut: unknown): Map<string, Resultat> {
	const passages = new Map<string, Resultat>();
	if (!brut || typeof brut !== 'object' || Array.isArray(brut)) return passages;
	for (const [id, valeur] of Object.entries(brut)) {
		try {
			const r = schemaResultatGarde.lire(valeur, id);
			if (r.envoi.id === id) passages.set(id, r);
		} catch {
			// entrée corrompue : oubliée
		}
	}
	return passages;
}

/* Écrit les passages, les plus récents d'abord, au plus `MAX_PASSAGES_GARDES`. */
function enregistrerPassages(passages: Map<string, Resultat>): void {
	const gardes = [...passages.values()]
		.sort((a, b) => b.date - a.date)
		.slice(0, MAX_PASSAGES_GARDES);
	lsSet(
		PARTAGES_RECUS_KEY,
		Object.fromEntries(gardes.map((r) => [r.envoi.id, schemaResultatGarde.ecrire(r)])),
	);
}

/** Ce résultat est-il le premier passage que ce profil a lui-même joué sur cet appareil ?
 *  Lu par UUID, sans changer le profil actif : l'import d'un résultat (#734) s'en sert pour
 *  ne pas recopier dans son journal des erreurs que la séance y a déjà mises. */
export function passageJoueIci(uuid: string, resultat: Resultat): boolean {
	const passage = lirePassages(lsGetRaw(uuid + '/' + PARTAGES_RECUS_KEY, {})).get(
		resultat.envoi.id,
	);
	return passage?.id === resultat.id;
}

/** Le premier passage de cet envoi sur le profil actif, ou `null`. */
export function premierPassage(envoiId: string): Resultat | null {
	return chargerPassages().get(envoiId) ?? null;
}

/** Fige le PREMIER passage terminé de cet envoi sur le profil actif : le résultat est
 *  gardé, `XP_PARTICIPATION` XP et une entrée d'activité « séance partagée » sont
 *  crédités (critères 23 et 24). Rien d'autre ne bouge (critère 26) : ni étoile, ni
 *  record, ni statistique de leçon, ni série, ni objectif, ni trophée, ni révision.
 *  Un passage déjà figé est rendu tel quel : la capture rejouée est ignorée et rien
 *  n'est recrédité (critère 15). Le journal d'erreurs, lui, est écrit par l'écran au
 *  moment de la correction, comme dans tous les runners. */
export function terminerPremierPassage(
	envoi: Envoi,
	capture: Capture,
	{ pseudo, date, id }: { pseudo: string; date: number; id: string },
): Resultat {
	const passages = chargerPassages();
	const deja = passages.get(envoi.id);
	if (deja) return deja;
	const resultat = figerResultat(capture, { envoi, pseudo, date, id });
	passages.set(envoi.id, resultat);
	enregistrerPassages(passages);
	// Écriture refusée (quota) : `lsSet` ne lève pas. Créditer quand même rendrait les +5 XP
	// à chaque réouverture du lien, le passage n'étant jamais retrouvé.
	if (!chargerPassages().has(envoi.id)) return resultat;
	addXP(XP_PARTICIPATION);
	recordActivitePartage(date);
	return resultat;
}

/** Change le pseudo du premier passage gardé (id, date et réponses inchangés). `null`
 *  sans rien changer si ce passage n'existe pas ou si le pseudo est refusé. */
export function changerPseudo(envoiId: string, pseudo: string): Resultat | null {
	if (!pseudoValide(pseudo)) return null;
	const passages = chargerPassages();
	const r = passages.get(envoiId);
	if (!r) return null;
	const modifie: Resultat = { ...r, pseudo };
	passages.set(envoiId, modifie);
	enregistrerPassages(passages);
	return modifie;
}

/** Le pseudo passe-t-il la liste blanche du lien (critère 39) ? Même décision que le
 *  décodage : c'est le même schéma. */
export function pseudoValide(s: string): boolean {
	try {
		schemaPseudo.lire(s, 'pseudo');
		return true;
	} catch {
		return false;
	}
}

/** Apostrophe typographique ramenée à l'apostrophe droite, la seule de la liste blanche :
 *  les claviers mobiles (ponctuation « intelligente ») tapent la première. */
export function normaliserPseudo(s: string): string {
	return s.trim().replace(/’/g, "'");
}

/** Pseudo prérempli à la fin (critère 13) : le prénom du profil s'il passe la liste
 *  blanche, sinon rien, et l'enfant l'écrit. */
export function pseudoParDefaut(nomProfil: string): string {
	const nom = normaliserPseudo(nomProfil);
	return pseudoValide(nom) ? nom : '';
}
