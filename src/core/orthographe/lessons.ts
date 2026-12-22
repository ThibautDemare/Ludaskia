/* ============================================================
   Mode Orthographe — vue unifiée des « leçons » d'orthographe.
   Une leçon est soit une leçon PRÉDÉFINIE (statique, ORTHO_PREDEF),
   soit une LISTE du profil (dynamique). Cet accessor donne au
   catalogue/à l'UI une liste homogène, et résout les mots d'une
   leçon (en matérialisant les prédéfinis dans la banque à la volée).
   ============================================================ */
import { ORTHO_PREDEF } from '../../data/francais/orthographe';
import { ajouterMots, getListe, motsDeListe, listeContenantMot, formeNormalisee } from './store';
import { nbCiblesVerbes, listeDeCibleVerbe, apercuVerbe, idsCiblesVerbes } from './verbes';
import type { MotOrtho, OrthoState } from './types';
import type { SchoolLevel } from '../catalog';
import { LEVEL_ORDER } from '../levels';

export type SourceLecon = 'predefini' | 'liste';

export interface LeconOrthoRef {
	id: string;
	label: string;
	source: SourceLecon;
	/** Classe d'une dictée PRÉDÉFINIE (#722 : le sélecteur adulte filtre par jeton de classe) ;
	    absent pour une liste du parent, jamais taguée. */
	niveau?: SchoolLevel;
	nbMots: number;
	mots: string[]; // aperçu des mots (pour la prévisualisation)
	dateControle?: string; // listes du parent : pour le tri par échéance
	createdAt?: number;
}

/** Liste unifiée des leçons d'orthographe : prédéfinies puis listes du profil.
    Filtrage CUMULATIF par niveau (#243) : si `niveau` est fourni, on ne garde
    que les leçons PRÉDÉFINIES dont le niveau est <= niveau actif (ordre canonique
    de core/levels.ts). Ainsi un profil CM1 voit les listes CE2 ET CM1 (révision
    spiralaire), un profil CE2 ne voit que les listes CE2. Sans paramètre (lookups
    par id), aucun filtrage : toutes les prédéfinies sont visibles (robustesse).
    Les listes du profil (source 'liste', non taguées) restent TOUJOURS visibles. */
export function listOrthoLecons(state: OrthoState, niveau?: SchoolLevel): LeconOrthoRef[] {
	const rangActif = niveau === undefined ? Infinity : LEVEL_ORDER.indexOf(niveau);
	const predef: LeconOrthoRef[] = ORTHO_PREDEF.filter(
		(l) => LEVEL_ORDER.indexOf(l.niveau) <= rangActif,
	).map((l) => ({
		id: l.id,
		label: l.label,
		source: 'predefini',
		niveau: l.niveau,
		nbMots: l.mots.length,
		mots: l.mots.map((mi) => mi.mot),
	}));
	const listes: LeconOrthoRef[] = state.listes.map((l) => ({
		id: l.id,
		label: l.label,
		// Un verbe compte pour ses couples (pronoms × temps) réellement dictés (#261).
		nbMots: l.motIds.length + nbCiblesVerbes(l.verbes),
		source: 'liste',
		// Un verbe s'annonce avec ses couples pronom × temps (« manger (je, il — présent) »)
		// et non au seul infinitif : il compte pour plusieurs dictées dans `nbMots`, l'aperçu
		// doit donc dire pourquoi il n'occupe qu'une entrée (#441).
		mots: [...motsDeListe(state, l).map((m) => m.mot), ...(l.verbes ?? []).map(apercuVerbe)],
		dateControle: l.dateControle,
		createdAt: l.createdAt,
	}));
	return [...predef, ...listes];
}

/** Ordre d'AFFICHAGE des mots d'une leçon dans un aperçu (catalogue enfant ET espace
    encadrant, #441) : tri alphabétique pour une liste du parent (les mots y sont saisis
    dans un ordre quelconque), ordre d'origine pour une leçon prédéfinie (l'ordre y est
    voulu — les nombres, par exemple, doivent rester numériques). Ne modifie pas l'entrée.
    Pur : c'est ce qui permet aux deux aperçus de rester cohérents sans se recopier. */
export function motsApercu(mots: readonly string[], source: SourceLecon): string[] {
	return source === 'liste' ? [...mots].sort((a, b) => a.localeCompare(b, 'fr')) : [...mots];
}

/** Libellé lisible d'une leçon d'orthographe par id, SANS charger l'état complet :
    d'abord les listes du profil consulté (`listes`, {id,label} suffisent — lues brutes
    par UUID côté encadrant), sinon une leçon prédéfinie (statique). null si inconnu.
    Sert au journal d'erreurs (#391) : les listes d'ortho ne sont pas des `LessonDef`
    du catalogue, `getLessonById` ne les résout donc pas. Pur. */
export function labelLeconOrtho(
	id: string,
	listes: readonly { id: string; label: string }[] = [],
): string | null {
	const custom = listes.find((l) => l && l.id === id);
	if (custom) return custom.label;
	const predef = ORTHO_PREDEF.find((l) => l.id === id);
	return predef ? predef.label : null;
}

/** Leçon d'une dictée reçue par un lien qui ne dit pas d'où elle vient (#734) : un lien
    forgé, ou émis avant que l'envoi porte sa source. */
export const ID_DICTEE_ENVOYEE = 'dictee-envoyee';

/** Titre de repli d'un groupe d'erreurs dont la liste d'orthographe n'est pas dans ce
    profil : une liste supprimée, ou celle d'un autre profil ou d'un autre appareil, arrivée
    par une dictée envoyée (#734). */
export const LABEL_LISTE_ABSENTE = 'Liste de dictée absente de ce profil';

/* Forme des ids de liste (`genId` de `store.ts`) : un UUID, ou son repli `o` + horodatage
   et tirage en base 36. Aucun id du catalogue ni de dictée prédéfinie n'a cette forme. */
const FORME_ID_LISTE =
	/^(?:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}|o[0-9a-z]{12,})$/;

/** Titre à montrer pour un id que ni le catalogue ni `labelLeconOrtho` ne résolvent, quand
    c'est celui d'une liste d'orthographe : l'UUID brut ne dirait rien à l'adulte. `null` pour
    tout autre id, que l'appelant affiche tel quel. Pur. */
export function libelleOrthoIntrouvable(id: string): string | null {
	return id === ID_DICTEE_ENVOYEE || FORME_ID_LISTE.test(id) ? LABEL_LISTE_ABSENTE : null;
}

/** Groupe d'erreurs affichable pour un MOT d'orthographe (#391) : l'id sous lequel ranger une
    erreur commise sur ce mot en révision espacée. Un mot n'est pas une leçon du catalogue, et la
    révision travaille des mots (pas des leçons) alors que le journal regroupe par leçon/liste.
    On cherche donc, dans l'ordre :
      1. une LISTE du parent qui référence ce mot (`motIds`) ;
      2. une leçon PRÉDÉFINIE qui le contient — via le même index de dédup par forme que
         `progression.ts`, les prédéfinis étant matérialisés en banque sans lien retour ;
      3. la liste propriétaire d'une CIBLE VERBE (matérialisée hors `motIds`).
    `null` seulement si rien ne rattache le mot : l'appelant n'a alors aucun groupe où le ranger.
    Les trois formes d'id sont résolues en libellé par `labelLeconOrtho`. Pur.

    Deux arbitrages ASSUMÉS, faute de provenance : la révision travaille un mot, pas la leçon par
    laquelle il est entré, et rien n'est mémorisé de ce passage.
      - Une forme partagée par plusieurs leçons prédéfinies (une quarantaine, ex. « après » ∈
        mots invariables ET thème de la mer) est rangée sous la PREMIÈRE déclarée : l'encadrant
        peut donc lire l'erreur sous une leçon que l'enfant n'a jamais ouverte. Le mot et l'erreur
        restent justes — seul le libellé du groupe peut surprendre.
      - Un mot dont le groupe a DISPARU (liste supprimée, mot ou verbe retiré d'une liste) reste
        en rotation de révision mais n'a plus de groupe : son erreur n'est pas journalisée. Il
        faudrait un groupe « mots de l'année » pour la récupérer (décision produit). */
export function groupeOrthoDuMot(state: OrthoState, wordId: string): string | null {
	const liste = listeContenantMot(state, wordId);
	if (liste) return liste;
	const predef = leconPredefinieDuMot(state, wordId);
	if (predef) return predef.id;
	return listeDeCibleVerbe(state, wordId);
}

/** Leçon PRÉDÉFINIE contenant ce mot (id + libellé), `null` sinon. Les prédéfinis sont
    matérialisés en banque sans lien retour : on les retrouve par le même index de dédup par
    forme que `progression.ts`. Une forme partagée par plusieurs leçons est rattachée à la
    PREMIÈRE déclarée (même arbitrage que `groupeOrthoDuMot`, dont c'est l'étape 2).

    Sert au critère de suppression de la vue banque (#496) : un mot d'une leçon livrée avec
    l'appli n'est PAS supprimable, parce que rejouer la leçon le recréerait (`motsDeLecon` →
    `ajouterMots`) — un « Supprimer » qui se contredit à la session suivante tromperait
    l'adulte (avis pédagogue). Le critère est bien l'APPARTENANCE à une prédéfinie, et non le
    champ `MotOrtho.origine` : la banque déduplique par forme, donc un mot saisi par le parent
    ET présent dans une prédéfinie n'a qu'une entrée, dont l'`origine` ne dit que qui l'a
    créée en premier. Pur. */
export function leconPredefinieDuMot(
	state: OrthoState,
	wordId: string,
): { id: string; label: string } | null {
	return indexPredef(state).get(wordId) ?? null;
}

/** Index INVERSE des leçons prédéfinies : id de mot → leçon, construit en UN passage.
    Source UNIQUE de la règle ci-dessus, partagée avec la projection de la banque (#496), qui
    a besoin du rattachement de CHAQUE mot : l'y résoudre un par un rescannerait les ~530 mots
    prédéfinis (en les renormalisant) autant de fois qu'il y a de mots en banque — quadratique,
    sur un chemin rendu à chaque affichage de l'onglet Suivi. Le `has` porte le tie-break
    « première leçon déclarée gagne » : sans lui, une leçon plus tardive écraserait l'entrée et
    les deux chemins divergeraient. Pur. */
export function indexPredef(state: OrthoState): Map<string, { id: string; label: string }> {
	const index = new Map<string, { id: string; label: string }>();
	for (const l of ORTHO_PREDEF) {
		for (const mi of l.mots) {
			const id = state.motIdParForme[formeNormalisee(mi.mot)];
			if (id && !index.has(id)) index.set(id, { id: l.id, label: l.label });
		}
	}
	return index;
}

/** Texte de dictée d'une leçon (#719) : celui de la liste du profil, sinon celui livré avec
    la leçon prédéfinie ; `undefined` si la leçon n'en a pas (ou si l'id est inconnu). Ne
    matérialise rien en banque (critère 23 : les mots d'un texte n'y entrent jamais). Pur. */
export function texteDeLecon(state: OrthoState, id: string): string | undefined {
	const liste = getListe(state, id);
	if (liste) return liste.texte;
	return ORTHO_PREDEF.find((l) => l.id === id)?.texte;
}

/** Résout les mots d'une leçon (liste du profil OU leçon prédéfinie).
    Une leçon prédéfinie est matérialisée dans la banque au passage
    (l'appelant doit sauvegarder ensuite). Renvoie [] si l'id est inconnu.

    NE REND PAS les cibles verbe (#261), qui ne sont pas dans `motIds` : un appelant qui
    veut TOUT ce qu'une liste fait travailler prend `motsDeLeconAvecVerbes` (ci-dessous).
    Ce pointeur n'est pas décoratif — c'est faute de l'avoir que la page de relecture est
    restée muette sur les verbes (#702) ; le nom le plus court est aussi celui qu'on trouve
    en premier. */
export function motsDeLecon(state: OrthoState, id: string): MotOrtho[] {
	const liste = getListe(state, id);
	if (liste) return motsDeListe(state, liste);
	const predef = ORTHO_PREDEF.find((l) => l.id === id);
	if (predef) {
		const ids = ajouterMots(state, predef.mots, 'predefini');
		return ids.map((mid) => state.banque[mid]).filter((m): m is MotOrtho => !!m);
	}
	return [];
}

/** La leçon `id` est-elle une leçon NATIVE (prédéfinie) ? Même ordre de résolution que
    `motsDeLecon` : une liste du profil passe d'abord. Sert à la dictée (#793, critère 8) : une
    leçon native dicte le défaut d'un mot dont l'actuel est vide, une liste ne le fait pas. */
export function estLeconNative(state: OrthoState, id: string): boolean {
	return !getListe(state, id) && ORTHO_PREDEF.some((l) => l.id === id);
}

/** Mots d'une leçon POUR UNE LECTURE D'ÉTUDE : ceux de `motsDeLecon`, CIBLES VERBE COMPRISES.
    `motsDeLecon` ne connaît que les mots simples (`motIds`) ; les cibles verbe (#261) sont
    matérialisées à part, au lancement du parcours, et n'y entrent donc JAMAIS. C'est ce qui
    rendait la relecture d'une liste muette sur les verbes que l'enfant venait de dicter (#702),
    alors que le design les y comptait depuis le début (« un verbe à N couples compte pour N
    cibles (relecture, nbMots) »).

    Lecture SYNCHRONE et sans lexique (`idsCiblesVerbes`) : une cible jamais matérialisée — liste
    configurée mais jamais lancée — est simplement ABSENTE, faute de connaître sa forme conjuguée
    sans le lexique. Sans effet en pratique : la relecture n'est atteignable que depuis l'écran de
    choix de mode, qui suppose la liste déjà jouée.

    NON fusionnée avec `motsDeLecon`, et ce n'est pas un oubli : le runner concatène lui-même les
    cibles qu'il vient de résoudre (`materialiserVerbes`), les ajouter en amont les lui ferait
    compter deux fois. Même contrat de persistance que `motsDeLecon` (matérialise les prédéfinis
    en mémoire, ne sauvegarde pas). */
export function motsDeLeconAvecVerbes(state: OrthoState, id: string): MotOrtho[] {
	const mots = motsDeLecon(state, id);
	const liste = getListe(state, id);
	if (!liste) return mots;
	const vus = new Set(mots.map((m) => m.id));
	for (const cibleId of idsCiblesVerbes(liste.verbes)) {
		const cible = state.banque[cibleId];
		if (!cible || vus.has(cible.id)) continue;
		vus.add(cible.id);
		mots.push(cible);
	}
	return mots;
}
