/* ============================================================
   Mode Orthographe — persistance et opérations sur la banque/listes.
   Tout passe par lsGet/lsSet (clé préfixée par le profil actif).
   Les opérations mutent un OrthoState en mémoire ; l'appelant
   sauvegarde via saveOrtho(). Logique pure, testable sans DOM.
   ============================================================ */
import { lsGet, lsSet, lsGetRaw, lsSetRaw } from '../storage';
import type {
	MotOrtho,
	ListeOrtho,
	OrthoState,
	MotInput,
	FormesAccord,
	VerbeConfig,
} from './types';
import { etatNeuf, etatHorsRotation, avancerEtat } from '../revision';
import { journaliserRetard } from '../retard-journal';
import { reparerEscalier } from './runner';
import { normaliserTexteDictee } from './dictee-texte';

export const ORTHO_KEY = 'ludaskia_ortho';

/** Identifiant opaque (UUID si dispo, sinon repli). */
function genId(): string {
	try {
		return crypto.randomUUID();
	} catch {
		return 'o' + Date.now().toString(36) + Math.floor(Math.random() * 1e9).toString(36);
	}
}

/** Clé de déduplication d'un mot : trim + NFC + minuscules. */
export function formeNormalisee(mot: string): string {
	return mot.trim().normalize('NFC').toLocaleLowerCase('fr');
}

export function emptyOrthoState(): OrthoState {
	return { banque: {}, listes: [], motIdParForme: {} };
}

/** Normalise des formes fléchies (trim + NFC) ; renvoie undefined si toutes vides
    (un mot « neutre », non éligible aux exercices d'accord). #109 */
export function normaliserFormes(formes?: FormesAccord): FormesAccord | undefined {
	if (!formes) return undefined;
	const clean = (s?: string) => {
		const v = s?.trim().normalize('NFC');
		return v ? v : undefined;
	};
	const out: FormesAccord = {
		mascSing: clean(formes.mascSing),
		femSing: clean(formes.femSing),
		mascPlur: clean(formes.mascPlur),
		femPlur: clean(formes.femPlur),
	};
	return out.mascSing || out.femSing || out.mascPlur || out.femPlur ? out : undefined;
}

/** Normalise les verbes paramétrés d'une liste (#261) : infinitif trim+NFC,
    dédup et bornage des pronoms (0..5) et des temps, complément trim→undefined.
    Écarte les entrées incomplètes (sans infinitif, sans pronom ou sans temps). */
export function normaliserVerbes(verbes?: VerbeConfig[]): VerbeConfig[] {
	if (!Array.isArray(verbes)) return [];
	const out: VerbeConfig[] = [];
	for (const v of verbes) {
		const infinitif = (v?.infinitif ?? '').trim().normalize('NFC');
		const pronoms = [
			...new Set((v?.pronoms ?? []).filter((p) => Number.isInteger(p) && p >= 0 && p <= 5)),
		].sort((a, b) => a - b);
		const temps = [...new Set(v?.temps ?? [])];
		const complement = v?.complement?.trim() || undefined;
		if (!infinitif || pronoms.length === 0 || temps.length === 0) continue;
		out.push({ kind: 'verbe', infinitif, pronoms, temps, complement });
	}
	return out;
}

/** Normalise un état brut lu en localStorage (tolère absent/corrompu). Partagé par
    loadOrtho (profil actif) et loadOrthoFor (profil arbitraire, espace encadrant). */
function parseOrtho(s: Partial<OrthoState> | null): OrthoState {
	if (!s || typeof s !== 'object') return emptyOrthoState();
	const banque = s.banque ?? {};
	// Escaliers troués hérités (#640, commentaire daté du 2026-09-07) : réparés ICI, donc à
	// TOUTE lecture — y compris `loadOrthoFor`, sans quoi l'espace encadrant continuerait de
	// montrer au parent un rang que le mot a dépassé. Pas de migration écrite à part : la
	// réparation est idempotente, elle se contente de rétablir un invariant.
	// C'est ICI qu'entre une donnée non fiable (état importé, sauvegarde d'une version
	// antérieure) : une entrée corrompue doit rester ignorée plutôt que faire tomber TOUTE la
	// lecture. Seules les formes FALSY (`validation` absent ou `null`) lèveraient aujourd'hui ;
	// le contrôle de type est plus large qu'il n'est nécessaire, et c'est délibéré — mesuré :
	// sur un primitif truthy la réparation ne peut de toute façon rien écrire, faute d'y lire
	// une marche validée. La ceinture sert le jour où elle écrirait sans avoir lu d'abord.
	for (const mot of Object.values(banque))
		if (mot && typeof mot.validation === 'object' && mot.validation !== null) reparerEscalier(mot);
	return {
		banque,
		listes: (Array.isArray(s.listes) ? s.listes : []).map((l) => {
			// Texte de dictée (#719) : donnée importée, donc non fiable — une valeur qui n'est
			// pas une chaîne est ignorée, une chaîne est relue normalisée (vide = absente).
			const { texte, ...reste } = l;
			const t = normaliserTexteDictee(typeof texte === 'string' ? texte : undefined);
			return {
				...reste,
				verbes: l.verbes ? normaliserVerbes(l.verbes) : undefined,
				...(t ? { texte: t } : {}),
			};
		}),
		motIdParForme: s.motIdParForme ?? {},
	};
}

export function loadOrtho(): OrthoState {
	return parseOrtho(lsGet(ORTHO_KEY, null) as Partial<OrthoState> | null);
}

/** État orthographe d'un profil DONNÉ par UUID (clé BRUTE `uuid/…`), sans changer le
    profil actif — même parti pris que le reste de l'espace encadrant (encadrant-stats). */
export function loadOrthoFor(uuid: string): OrthoState {
	return parseOrtho(lsGetRaw(uuid + '/' + ORTHO_KEY, null) as Partial<OrthoState> | null);
}

export function saveOrtho(state: OrthoState): void {
	lsSet(ORTHO_KEY, state);
}

/** Écrit l'état orthographe d'un profil DONNÉ par UUID (clé BRUTE), pendant en écriture de
    `loadOrthoFor` — l'espace encadrant agit sur le profil CONSULTÉ, qui n'est pas forcément
    l'actif (#496). SILENCIEUSE par nature, comme `saveRevoirFor` (encadrant-stats) : contourner
    le préfixe actif contourne aussi le hook `onDataWrite`, donc c'est à l'APPELANT de marquer le
    profil modifié (`touchProfile`) quand l'écriture traduit un geste VOULU de l'adulte. */
export function saveOrthoFor(uuid: string, state: OrthoState): void {
	lsSetRaw(uuid + '/' + ORTHO_KEY, JSON.stringify(state));
}

/** Écrit l'ACTUEL d'un mot déjà en banque (#793). Le vider met de côté la dernière valeur non
    vide (`dernierCommeDans`) : le parent qui efface un « comme dans » pour qu'une liste dicte le
    mot seul ne doit pas perdre définitivement ce qu'il avait saisi — une nouvelle liste le lui
    reproposera. Un actuel non vide EST la dernière valeur : la copie devient inutile.
    L'actuel lu peut venir d'un état antérieur à #793 (sans copie) : c'est lui qu'on met de côté. */
function ecrireCommeDans(m: MotOrtho, saisie: string): void {
	const valeur = saisie.trim() || undefined;
	if (valeur) {
		m.commeDans = valeur;
		m.dernierCommeDans = undefined;
		return;
	}
	m.dernierCommeDans = m.commeDans?.trim() || m.dernierCommeDans;
	m.commeDans = undefined;
}

/** Ajoute (ou retrouve) un mot dans la banque, dédupliqué par forme normalisée. Sur un mot
    existant, `commeDans` et `formes` fournis s'appliquent (l'édition la plus récente gagne,
    vide compris), `undefined` les laisse tels quels. Renvoie le MotOrtho. */
export function addOrGetMot(
	state: OrthoState,
	input: MotInput,
	origine: 'liste' | 'predefini' = 'liste',
): MotOrtho {
	const mot = input.mot.trim().normalize('NFC');
	const forme = formeNormalisee(mot);
	const existingId = state.motIdParForme[forme];
	const existing = existingId ? state.banque[existingId] : undefined;
	if (existing) {
		// Une leçon NATIVE ne réécrit jamais le « comme dans » d'un mot déjà en banque (#793,
		// critère 12) : la rejouer écrasait le choix du parent, ou remettait un actuel qu'il avait
		// vidé. Sa valeur native reste lue à part, comme défaut (`orthographe/comme-dans.ts`).
		if (input.commeDans !== undefined && origine !== 'predefini')
			ecrireCommeDans(existing, input.commeDans);
		if (input.homophone !== undefined) existing.homophone = input.homophone || undefined;
		if (input.formes !== undefined) existing.formes = normaliserFormes(input.formes);
		return existing;
	}
	const m: MotOrtho = {
		id: genId(),
		mot,
		commeDans: input.commeDans?.trim() || undefined,
		homophone: input.homophone || undefined,
		formes: normaliserFormes(input.formes),
		entourage: [],
		atelierFait: false,
		validation: { motCache: false, tuiles: false, dictee: false },
		// Hors rotation à l'ajout (#641) : le compteur d'espacement ne démarre qu'à la
		// première rencontre réelle du mot (son atelier), pas à sa saisie par le parent.
		revision: etatHorsRotation(),
		origine,
	};
	state.banque[m.id] = m;
	state.motIdParForme[forme] = m.id;
	return m;
}

/** Matérialise des mots dans la banque (dédup par forme normalisée) et renvoie
    leurs ids (dédupliqués). Sert aux listes du parent ET aux leçons prédéfinies. */
export function ajouterMots(
	state: OrthoState,
	mots: MotInput[],
	origine: 'liste' | 'predefini' = 'liste',
): string[] {
	const ids = mots
		.filter((mi) => mi.mot.trim() !== '')
		.map((mi) => addOrGetMot(state, mi, origine).id);
	return [...new Set(ids)]; // un même mot deux fois ne compte qu'une fois
}

/** Crée une liste à partir de mots saisis (dédup gérée dans la banque ET dans la liste).
    `texte` (#719) : texte de dictée facultatif, stocké normalisé (`normaliserTexteDictee`) ;
    vide ou absent = pas de champ `texte`. Mute l'état ; l'appelant sauvegarde via saveOrtho(). */
export function createListe(
	state: OrthoState,
	label: string,
	mots: MotInput[],
	dateControle?: string,
	verbes: VerbeConfig[] = [],
	texte?: string,
): ListeOrtho {
	const now = Date.now();
	const v = normaliserVerbes(verbes);
	const t = normaliserTexteDictee(texte);
	const liste: ListeOrtho = {
		id: genId(),
		label,
		dateControle,
		motIds: ajouterMots(state, mots, 'liste'),
		verbes: v.length ? v : undefined,
		...(t ? { texte: t } : {}),
		createdAt: now,
		updatedAt: now,
	};
	state.listes.push(liste);
	return liste;
}

/** Met à jour une liste existante (label, date, mots, texte). Reconstruit motIds depuis
    les mots fournis (dédup) ; renvoie la liste, ou null si introuvable. Le formulaire
    renvoie TOUT : `texte` absent ou vide RETIRE le texte de la liste (#719, critère 8). */
export function updateListe(
	state: OrthoState,
	id: string,
	label: string,
	mots: MotInput[],
	dateControle?: string,
	verbes: VerbeConfig[] = [],
	texte?: string,
): ListeOrtho | null {
	const liste = state.listes.find((l) => l.id === id);
	if (!liste) return null;
	liste.label = label;
	liste.dateControle = dateControle;
	liste.motIds = ajouterMots(state, mots, 'liste');
	const v = normaliserVerbes(verbes);
	liste.verbes = v.length ? v : undefined;
	poserTexte(liste, texte);
	liste.updatedAt = Date.now();
	return liste;
}

/* Le texte normalisé, ou AUCUN champ : jamais de chaîne vide stockée (critère 8). */
function poserTexte(liste: ListeOrtho, texte: string | undefined): void {
	const t = normaliserTexteDictee(texte);
	if (t) liste.texte = t;
	else delete liste.texte;
}

/** Remplace le texte de dictée d'une liste (#719, critère 2 : édition depuis l'espace
    encadrant, sans toucher aux mots). Le texte est normalisé (`normaliserTexteDictee`) ; un
    texte vide RETIRE le champ. Met à jour `updatedAt`. Renvoie `false` si la liste est
    introuvable. Mute l'état ; l'appelant sauvegarde. */
export function definirTexteListe(state: OrthoState, id: string, texte: string): boolean {
	const liste = getListe(state, id);
	if (!liste) return false;
	poserTexte(liste, texte);
	liste.updatedAt = Date.now();
	return true;
}

export function getListe(state: OrthoState, id: string): ListeOrtho | undefined {
	return state.listes.find((l) => l.id === id);
}

/** Mots d'une liste, dans l'ordre, en ignorant les références orphelines. */
export function motsDeListe(state: OrthoState, liste: ListeOrtho): MotOrtho[] {
	return liste.motIds.map((id) => state.banque[id]).filter((m): m is MotOrtho => !!m);
}

/** Id d'une liste du profil CONTENANT ce mot, `null` si aucune (#391).
 *
 *  Sert à rattacher une erreur de mot à un groupe affichable dans l'espace encadrant : la
 *  révision espacée travaille des mots (pas des listes), or le journal d'erreurs regroupe par
 *  leçon / liste. On réutilise ainsi l'id de liste du journal de la dictée, donc les erreurs
 *  des deux parcours se regroupent sous le même libellé.
 *
 *  Un mot peut appartenir à PLUSIEURS listes (les listes référencent des ids de mots, et un mot
 *  partage tout son historique entre elles) : on retient la PREMIÈRE de `state.listes`, faute de
 *  critère meilleur — le mot est le même partout, seul le libellé du groupe change. Renvoie
 *  `null` pour un mot rattaché à aucune liste (mot d'une leçon prédéfinie, cible de verbe
 *  conjugué) : il n'y a alors aucun groupe où le ranger, et l'appelant n'a rien à journaliser. */
export function listeContenantMot(state: OrthoState, wordId: string): string | null {
	return state.listes.find((l) => l.motIds.includes(wordId))?.id ?? null;
}

/** TOUTES les listes du profil référençant ce mot, dans l'ordre de `state.listes` (#496).
 *
 *  Distinct de `listeContenantMot`, qui n'en renvoie qu'UNE (le journal d'erreurs n'a besoin que
 *  d'un groupe où ranger l'erreur). Ici on montre à l'adulte OÙ vit un mot, et on l'avertit avant
 *  suppression : les listes qu'on ne nommerait pas seraient amputées sans qu'il le sache. Tableau
 *  vide = mot ORPHELIN (plus référencé nulle part) — l'état qui motive cette vue. Pur. */
export function listesContenantMot(state: OrthoState, wordId: string): ListeOrtho[] {
	return state.listes.filter((l) => l.motIds.includes(wordId));
}

/** Reprise : les mots déjà en banque mais sans état de révision (ajoutés avant
    l'arrivée du mode Révision) entrent en rotation. `now` doit être daté de J-1
    par l'appelant → 1er re-test échu dès aujourd'hui, donc dus immédiatement.
    Idempotent : ne touche que les mots dépourvus de `.revision`. Renvoie `true`
    si la banque a changé (à l'appelant de sauvegarder). */
export function backfillMotRevisions(state: OrthoState, now: number): boolean {
	let changed = false;
	for (const id in state.banque) {
		const m = state.banque[id];
		if (!m.revision) {
			m.revision = etatNeuf(now);
			changed = true;
		}
	}
	return changed;
}

/** Met à jour l'état de révision espacée d'un mot après une réponse (#45). */
export function avancerMotRevision(
	state: OrthoState,
	motId: string,
	reussi: boolean,
	now: number,
): void {
	const m = state.banque[motId];
	if (!m) return;
	/* Le retard est capturé ICI, dans la fonction qui l'écrase, et non chez l'appelant
	   (#691) : `avancerEtat` recalcule `prochaineRevision` à la ligne suivante, après quoi
	   plus rien ne permet de savoir avec quel retard ce rendez-vous a été servi. Placé
	   dans l'avanceur plutôt que dans le mode Révision, aucun chemin de correction futur
	   ne peut l'oublier. On journalise le `motId`, jamais le mot lui-même : ce journal ne
	   porte que des nombres et des identifiants. */
	journaliserRetard({ kind: 'mot', id: motId }, m.revision, reussi, now);
	m.revision = avancerEtat(m.revision, reussi, now);
}

/** Supprime une liste. Les mots restent dans la banque (corpus de l'année). */
export function deleteListe(state: OrthoState, id: string): boolean {
	const before = state.listes.length;
	state.listes = state.listes.filter((l) => l.id !== id);
	return state.listes.length < before;
}

/** Supprime DÉFINITIVEMENT un mot de la banque du profil (#496) : l'entrée elle-même, son
    index de dédup par forme, et sa référence dans les `motIds` de toute liste qui le
    référence encore. Renvoie `true` si un mot a bien été retiré.

    Toute la surface de nettoyage tient ici : rien d'autre en localStorage ne référence un id
    de mot (la file « à revoir » épingle des LISTES et des leçons, pas des mots, cf.
    `orthoRevoirId`). L'index est balayé par VALEUR, et non déduit de `mot.mot` : un état
    importé peut porter PLUSIEURS formes pointant sur le même id, et l'invariant à tenir est
    « toute entrée d'index vise un mot présent en banque ». Les lecteurs se gardent déjà d'un
    index périmé (`addOrGetMot` vérifie `state.banque[existingId]`), donc ce balayage ne corrige
    aucun bug de résurrection : il empêche l'état de dériver. Mute l'état ; l'appelant
    sauvegarde. Pur (hors mutation de l'argument). */
export function supprimerMot(state: OrthoState, wordId: string): boolean {
	if (!state.banque[wordId]) return false;
	delete state.banque[wordId];
	for (const forme in state.motIdParForme) {
		if (state.motIdParForme[forme] === wordId) delete state.motIdParForme[forme];
	}
	for (const l of state.listes) {
		if (l.motIds.includes(wordId)) l.motIds = l.motIds.filter((id) => id !== wordId);
	}
	return true;
}
