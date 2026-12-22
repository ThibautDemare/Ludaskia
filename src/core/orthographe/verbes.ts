/* ============================================================
   Mode Orthographe — cibles d'entraînement d'un VERBE paramétré (#261).
   Un VerbeConfig (infinitif + pronoms × temps + complément) se déplie en une
   cible MotOrtho par couple (pronom × temps) : la forme conjuguée est la réponse
   (`mot`), entourée d'une phrase de contexte « pronom + forme + complément »
   (`contexte`) affichée dans tous les modes et lue en TTS.

   - `expanseVerbe` est PURE (formes déjà résolues en entrée) → testable.
   - `materialiserVerbes` résout les formes via le lexique (async) et matérialise les
     cibles dans la banque (id namespacé `v:…`, JAMAIS indexé par forme : les
     formes homophones je/il « mange » restent des cibles distinctes, et n'entrent
     pas en collision avec les mots classiques de la banque).
   - Une forme déjà en banque est FIGÉE (#797) : changer de lexique, ou de version,
     ne change jamais la réponse attendue d'une cible que l'enfant a déjà travaillée.
   ============================================================ */
import { etatHorsRotation } from '../revision';
import { displayPronoun, PRONOUNS } from '../../data/francais/conjugaison';
import {
	lookupConjugaison,
	normVerbKey,
	type Conjugaison,
	type VerbTense,
	type FormesConjuguees,
} from '../../data/francais/verbs-lookup';
import type { ListeOrtho, MotOrtho, OrthoState, VerbeConfig } from './types';

/** Id stable d'une cible verbe (distinct pour chaque couple temps × personne). */
export function cibleVerbeId(infinitif: string, temps: VerbTense, person: number): string {
	return `v:${normVerbKey(infinitif)}#${temps}#${person}`;
}

/** Ids des cibles d'une liste de verbes configurés — tous les couples pronom × temps, dans
 *  l'ordre de configuration (verbe, puis temps, puis pronom).
 *
 *  Déterministe et SANS lexique : c'est ce qui permet aux lectures SYNCHRONES (avancement d'une
 *  liste, relecture) de retrouver les cibles verbe en banque sans résoudre la moindre forme.
 *  Une cible n'étant référencée nulle part — elle n'entre pas dans `motIds` —, régénérer son id
 *  est le SEUL chemin pour la retrouver. L'ordre des pronoms est celui du tableau, tel quel : le
 *  tri canonique appartient à `normaliserVerbes`, pas à cette lecture. Pur. */
export function idsCiblesVerbes(verbes: readonly VerbeConfig[] = []): string[] {
	const out: string[] = [];
	for (const v of verbes) {
		for (const temps of v.temps) {
			for (const person of v.pronoms) out.push(cibleVerbeId(v.infinitif, temps, person));
		}
	}
	return out;
}

/** Liste du profil qui POSSÈDE cette cible verbe, `null` si aucune (#391).
 *
 *  Une cible verbe n'est pas référencée par `motIds` : elle est matérialisée dans la banque au
 *  lancement du parcours, depuis `liste.verbes`. On la rattache donc à la liste dont un verbe
 *  REGÉNÈRE le préfixe de son id — la même clé que `cibleVerbeId`, donc insensible aux accents
 *  et à la casse de la saisie du parent. Sert au journal d'erreurs à donner un groupe
 *  affichable à un verbe raté en révision. Pur. */
export function listeDeCibleVerbe(state: OrthoState, wordId: string): string | null {
	if (!wordId.startsWith('v:')) return null;
	for (const l of state.listes) {
		for (const v of l.verbes ?? []) {
			if (wordId.startsWith(`v:${normVerbKey(v.infinitif)}#`)) return l.id;
		}
	}
	return null;
}

/** TOUTES les listes dont un verbe REGÉNÈRE cette cible, dans l'ordre de `state.listes` (#496).
 *
 *  Pendant multi-listes de `listeDeCibleVerbe` (qui n'en renvoie qu'une, suffisante au journal
 *  d'erreurs). Sert à AVERTIR avant suppression : une cible verbe se recrée à l'identique au
 *  prochain lancement du parcours (`materialiserVerbes`, id déterministe), donc la supprimer ne
 *  tient que si plus aucune liste ne porte le verbe. L'adulte a besoin de savoir LESQUELLES pour
 *  aller y retirer le verbe ou le reconfigurer. Tableau vide pour un mot qui n'est pas une cible
 *  verbe, ou dont plus aucun verbe ne porte le préfixe. Pur. */
export function listesDeCibleVerbe(state: OrthoState, wordId: string): ListeOrtho[] {
	if (!wordId.startsWith('v:')) return [];
	return state.listes.filter((l) =>
		(l.verbes ?? []).some((v) => wordId.startsWith(`v:${normVerbKey(v.infinitif)}#`)),
	);
}

/* ---------- Vocabulaire d'un verbe configuré (partagé formulaire / aperçus) ----------
   Le formulaire de liste (`ui/ortho-liste.ts`) et les aperçus de mots (catalogue enfant,
   espace encadrant) décrivent le même objet : un verbe et ses couples pronom × temps.
   Les libellés vivent donc ici, pas dans l'écran qui les affiche. */

/** Temps d'entraînement en clair. v1 : le présent seul (cf. `VerbTense`). */
export const TEMPS_LABEL: Record<VerbTense, string> = { present: 'présent' };

/** Pronoms cochés en clair : « je, tu, il » — ou « tous les pronoms » quand ils y sont
    tous, pour ne pas énumérer six pronoms là où un mot suffit. Pur. */
export function libellePronoms(pronoms: readonly number[]): string {
	return pronoms.length === PRONOUNS.length
		? 'tous les pronoms'
		: pronoms.map((p) => PRONOUNS[p]).join(', ');
}

/** Étiquette d'APERÇU d'un verbe configuré : « manger (je, il — présent) ».
    Un verbe ne se prévisualise qu'une fois, à l'infinitif, alors qu'il vaut autant de
    dictées que de couples pronom × temps (`nbCiblesVerbe`) : sans cette annotation, une
    liste annonçant « 3 mots » n'en montrerait que 2, sans rien qui explique l'écart à
    l'adulte venu lire la liste (#441). Pur. */
export function apercuVerbe(cfg: VerbeConfig): string {
	const temps = cfg.temps.map((t) => TEMPS_LABEL[t]).join(', ');
	return `${cfg.infinitif} (${libellePronoms(cfg.pronoms)} — ${temps})`;
}

/** Nombre de cibles d'un verbe = |pronoms| × |temps| (pour le comptage catalogue). */
export function nbCiblesVerbe(cfg: VerbeConfig): number {
	return cfg.pronoms.length * cfg.temps.length;
}
export function nbCiblesVerbes(verbes: VerbeConfig[] = []): number {
	return verbes.reduce((n, v) => n + nbCiblesVerbe(v), 0);
}

/** Pronoms (indices) qu'un verbe ne conjugue pas : leur forme est vide dans le lexique
    (« je » avec « falloir », #797). Pur. */
export function personnesSansForme(formes: FormesConjuguees): number[] {
	return formes.flatMap((f, p) => (f ? [] : [p]));
}

/** Message sous les pronoms qu'un verbe ne conjugue pas (#797, critère 8) : « « falloir » ne
    se conjugue pas avec : je, tu, nous, vous, ils. ». Il nomme le verbe tel que le parent l'a
    tapé et chaque pronom concerné, dans l'ordre des puces : relié à chacune par
    `aria-describedby`, il doit se comprendre seul (« ce pronom » ne renverrait à rien).
    Chaîne vide quand tous les pronoms ont une forme. Pur. */
export function messagePersonnesSansForme(verbe: string, personnes: readonly number[]): string {
	if (!personnes.length) return '';
	const noms = [...personnes].sort((a, b) => a - b).map((p) => PRONOUNS[p]);
	return `« ${verbe.trim()} » ne se conjugue pas avec : ${noms.join(', ')}.`;
}

/** Autres formes justes des pronoms donnés, en clair : « il étiquète, ils étiquètent »
    (#797, aperçu du formulaire). Chaîne vide quand aucun de ces pronoms n'en a. Pur. */
export function libelleVariantes(conj: Conjugaison, pronoms: readonly number[]): string {
	return pronoms
		.flatMap((p) => (conj.variantes[p] ?? []).map((v) => `${displayPronoun(p, v)}${v}`))
		.join(', ');
}

/** Déplie un verbe en cibles MotOrtho « neuves » à partir des formes RÉSOLUES
    (Map temps → 6 formes, `''` pour une personne sans forme). Fonction pure.
    `variantesParTemps` (#797) : par temps, les autres formes justes de chaque personne,
    posées sur la cible (`MotOrtho.variantes`) pour être acceptées à la correction.
    Une personne sans forme ne crée AUCUNE cible (« je » avec « falloir »).
    `_now` n'est plus lu depuis #641 (une cible naît HORS rotation de révision, son
    compteur ne démarrant qu'à l'atelier) : le paramètre reste pour ne pas casser les
    appelants, et parce que toute date remise ici devra être celle de l'appelant. */
export function expanseVerbe(
	cfg: VerbeConfig,
	formesParTemps: Map<VerbTense, FormesConjuguees>,
	_now: number,
	variantesParTemps?: Map<VerbTense, string[][]>,
): MotOrtho[] {
	const apres = cfg.complement ? ' ' + cfg.complement : '';
	const out: MotOrtho[] = [];
	for (const temps of cfg.temps) {
		const formes = formesParTemps.get(temps);
		if (!formes) continue;
		for (const person of cfg.pronoms) {
			const form = formes[person];
			if (!form) continue;
			const variantes = (variantesParTemps?.get(temps)?.[person] ?? []).filter(
				(v) => v && v !== form,
			);
			out.push({
				id: cibleVerbeId(cfg.infinitif, temps, person),
				mot: form,
				contexte: { avant: displayPronoun(person, form), apres },
				...(variantes.length ? { variantes } : {}),
				entourage: [],
				atelierFait: false,
				validation: { motCache: false, tuiles: false, dictee: false },
				revision: etatHorsRotation(), // rotation démarrée à l'atelier, pas ici (#641)
				origine: 'verbe',
			});
		}
	}
	return out;
}

/** Formes justes d'une personne selon le lexique : la principale puis ses variantes, `[]` si la
    conjugaison est inconnue ou si la personne n'a pas de forme. SEULE lecture de la règle « une
    forme produite accepte toutes les formes justes » (#797) : la cible figée, la dictée de
    texte et l'aperçu passent par elle, jamais par `formes[p]` + `variantes[p]` recomposés. Pur. */
export function formesJustes(conj: Conjugaison | null | undefined, person: number): string[] {
	const forme = conj?.formes[person];
	return forme ? [forme, ...conj.variantes[person]] : [];
}

/* Cible déjà en banque : sa forme est FIGÉE (#797, critère 11). Seules la phrase et les
   variantes acceptées sont rafraîchies, et les variantes seulement quand le lexique donne
   encore une forme à cette personne. Un verbe qu'il ne connaît plus garde celles qu'il avait
   (critère 12), sans quoi l'enfant perdrait « balaye » à côté d'un « balaie » gardé. */
function rafraichirCibleFigee(
	cible: MotOrtho,
	conj: Conjugaison | undefined,
	person: number,
	apres: string,
): void {
	cible.contexte = { avant: displayPronoun(person, cible.mot), apres };
	cible.origine = 'verbe';
	const justes = formesJustes(conj, person);
	if (!justes.length) return;
	const variantes = justes.filter((f) => f !== cible.mot);
	if (variantes.length) cible.variantes = variantes;
	else delete cible.variantes;
}

/** Résout les verbes d'une liste via le lexique et matérialise leurs cibles dans la
    banque. Renvoie les cibles, dans l'ordre de configuration (verbe, temps, pronom),
    sans doublon. L'appelant sauvegarde l'état.

    Une cible déjà en banque est REUTILISÉE et sa forme est FIGÉE (#797, critère 11) : on
    ne réécrit jamais `mot`, même si le lexique en retient une autre (« il balaye » reste
    « balaye » après le passage à Grammalecte), pour ne pas changer en cours de route la
    réponse attendue d'un mot que l'enfant a déjà travaillé. Seuls sont rafraîchis la
    phrase (complément modifié) et les variantes acceptées : toutes les formes justes du
    lexique sauf la forme figée (« balaie » y est donc accepté).
    Un verbe ABSENT du lexique garde ses cibles déjà en banque (critère 12) ; il ne crée
    simplement aucune cible neuve. Une personne sans forme non plus (critère 8). */
export async function materialiserVerbes(
	state: OrthoState,
	verbes: VerbeConfig[],
	now: number,
): Promise<MotOrtho[]> {
	const result: MotOrtho[] = [];
	const seen = new Set<string>();
	for (const cfg of verbes) {
		const conjParTemps = new Map<VerbTense, Conjugaison>();
		for (const temps of cfg.temps) {
			const conj = await lookupConjugaison(cfg.infinitif, temps);
			if (conj) conjParTemps.set(temps, conj);
		}
		const neuves = new Map(
			expanseVerbe(
				cfg,
				new Map([...conjParTemps].map(([t, c]) => [t, c.formes])),
				now,
				new Map([...conjParTemps].map(([t, c]) => [t, c.variantes])),
			).map((m) => [m.id, m]),
		);
		const apres = cfg.complement ? ' ' + cfg.complement : '';
		for (const temps of cfg.temps) {
			for (const person of cfg.pronoms) {
				const id = cibleVerbeId(cfg.infinitif, temps, person);
				if (seen.has(id)) continue;
				const existing = state.banque[id];
				if (existing) {
					seen.add(id);
					rafraichirCibleFigee(existing, conjParTemps.get(temps), person, apres);
					result.push(existing);
					continue;
				}
				const neuve = neuves.get(id);
				if (!neuve) continue; // verbe inconnu ou personne sans forme : rien à créer
				seen.add(id);
				state.banque[id] = neuve;
				result.push(neuve);
			}
		}
	}
	return result;
}
