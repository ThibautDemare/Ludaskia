/* ============================================================
   Compléments du verbe (#757, CM1) : la table des verbes.
   Verbes admis par construction (`VERBES_COMPLEMENTS`) et verbes exclus avec leur raison
   (`VERBES_EXCLUS`), repris du matériau du `pedagogue-primaire` (28/12/2026, critères
   11, 17 à 19). Donnée pure, sans import : l'analyse (`complements-analyse.ts`) et le
   moteur (`complements-moteur.ts`) la lisent.
   ============================================================ */

/** Construction d'un verbe : ce qu'il attend après lui. */
export type Construction =
	'cod' | 'coi-a-personne' | 'coi-a' | 'coi-de' | 'deux-objets' | 'sans-objet';

export interface VerbeComplement {
	construction: Construction;
	/** Tournure du verbe avec « quelqu'un » / « quelque chose » : c'est elle qui tranche
	    entre COD et COI en leçon 2 (« obéir à quelqu'un » contre « caresser quelqu'un »).
	    Absente pour un verbe sans objet. */
	tournure?: string;
}

const cod = (tournure: string): VerbeComplement => ({ construction: 'cod', tournure });
const aPersonne = (tournure: string): VerbeComplement => ({
	construction: 'coi-a-personne',
	tournure,
});
const coiA = (tournure: string): VerbeComplement => ({ construction: 'coi-a', tournure });
const coiDe = (tournure: string): VerbeComplement => ({ construction: 'coi-de', tournure });
const deux = (verbe: string): VerbeComplement => ({
	construction: 'deux-objets',
	tournure: `${verbe} quelque chose à quelqu'un`,
});
const SANS: VerbeComplement = { construction: 'sans-objet' };

/** Verbes admis (matériau du pédagogue, §1 et §3), clé = infinitif ; « se » fait partie
    du verbe pronominal (« s'occuper »). Une construction par verbe, et une seule : un
    verbe qui en change selon le sens est exclu (`VERBES_EXCLUS`). */
export const VERBES_COMPLEMENTS: Readonly<Record<string, VerbeComplement>> = {
	// COD seul (leçons 1, 2, 3).
	adorer: cod('adorer quelque chose'),
	admirer: cod('admirer quelque chose'),
	apercevoir: cod('apercevoir quelque chose'),
	attraper: cod('attraper quelque chose'),
	caresser: cod("caresser quelqu'un"),
	chercher: cod('chercher quelque chose'),
	découvrir: cod('découvrir quelque chose'),
	enfiler: cod('enfiler quelque chose'),
	éplucher: cod('éplucher quelque chose'),
	fabriquer: cod('fabriquer quelque chose'),
	promener: cod("promener quelqu'un"),
	ramasser: cod('ramasser quelque chose'),
	réparer: cod('réparer quelque chose'),
	rencontrer: cod("rencontrer quelqu'un"),
	saluer: cod("saluer quelqu'un"),
	secouer: cod('secouer quelque chose'),
	soulever: cod('soulever quelque chose'),
	tailler: cod('tailler quelque chose'),
	cueillir: cod('cueillir quelque chose'),
	capturer: cod('capturer quelque chose'),
	visiter: cod('visiter quelque chose'),
	attendre: cod("attendre quelqu'un"),
	// Ajouté par l'arbitrage du 28/12/2026 (phrase modèle de la leçon 3).
	regarder: cod('regarder quelque chose'),
	// Objets de lieu ou de moment (matériau §3).
	préparer: cod('préparer quelque chose'),
	traverser: cod('traverser quelque chose'),
	quitter: cod('quitter quelque chose'),
	explorer: cod('explorer quelque chose'),
	oublier: cod('oublier quelque chose'),
	// COI en « à », de personne, pronominalisable en « lui » / « leur » (leçons 2 et 3).
	obéir: aPersonne("obéir à quelqu'un"),
	désobéir: aPersonne("désobéir à quelqu'un"),
	ressembler: aPersonne("ressembler à quelqu'un"),
	plaire: aPersonne("plaire à quelqu'un"),
	déplaire: aPersonne("déplaire à quelqu'un"),
	sourire: aPersonne("sourire à quelqu'un"),
	téléphoner: aPersonne("téléphoner à quelqu'un"),
	mentir: aPersonne("mentir à quelqu'un"),
	résister: aPersonne("résister à quelqu'un"),
	appartenir: aPersonne("appartenir à quelqu'un"),
	nuire: aPersonne("nuire à quelqu'un ou à quelque chose"),
	survivre: aPersonne("survivre à quelqu'un"),
	échapper: aPersonne("échapper à quelqu'un"),
	// COI en « à », leçon 2 seulement (« à lui », « y » : pas de « lui » possible).
	participer: coiA('participer à quelque chose'),
	assister: coiA('assister à quelque chose'),
	renoncer: coiA('renoncer à quelque chose'),
	// COI en « de » (leçon 2 seulement).
	'se moquer': coiDe("se moquer de quelqu'un ou de quelque chose"),
	"s'occuper": coiDe("s'occuper de quelqu'un"),
	'se méfier': coiDe("se méfier de quelqu'un"),
	'se servir': coiDe('se servir de quelque chose'),
	'se souvenir': coiDe('se souvenir de quelque chose'),
	'se débarrasser': coiDe('se débarrasser de quelque chose'),
	'se plaindre': coiDe('se plaindre de quelque chose'),
	'se soucier': coiDe("se soucier de quelqu'un"),
	"s'emparer": coiDe("s'emparer de quelque chose"),
	'se contenter': coiDe('se contenter de quelque chose'),
	profiter: coiDe('profiter de quelque chose'),
	raffoler: coiDe('raffoler de quelque chose'),
	dépendre: coiDe("dépendre de quelqu'un ou de quelque chose"),
	triompher: coiDe("triompher de quelqu'un"),
	// Deux objets (leçon 2, phrases COD + COI). Interdits en leçon 3.
	offrir: deux('offrir'),
	donner: deux('donner'),
	prêter: deux('prêter'),
	envoyer: deux('envoyer'),
	montrer: deux('montrer'),
	apporter: deux('apporter'),
	distribuer: deux('distribuer'),
	confier: deux('confier'),
	lancer: deux('lancer'),
	rendre: deux('rendre'),
	// Sans objet (phrases à circonstanciel seul).
	dormir: SANS,
	danser: SANS,
	nager: SANS,
	rire: SANS,
	courir: SANS,
	marcher: SANS,
	jouer: SANS,
	travailler: SANS,
	chanter: SANS,
};

/** Verbes EXCLUS (matériau §1), par raison. Écrits pour que la garde d'`entree` lève avec
    un message clair, et pour qu'un ajout à la table qui en reprendrait un se voie. */
export const VERBES_EXCLUS: ReadonlySet<string> = new Set([
	// Plusieurs constructions (jouer à / de, parler à / de, penser à / de…) ; « jouer »
	// reste admis sans complément, dans la table.
	'parler',
	'penser',
	'rêver',
	'tenir',
	'manquer',
	'servir',
	'croire',
	'répondre',
	'pardonner',
	'écrire',
	'changer',
	'toucher',
	'goûter',
	// Emploi sans complément qui change le sens (« la porte ferme »).
	'casser',
	'fermer',
	'ouvrir',
	'sonner',
	'cuire',
	'sécher',
	// Risque d'attribut (« il trouve le film long »).
	'trouver',
	'sentir',
	// Critère 19 : le complément n'est ni déplaçable ni supprimable sans être un objet.
	'aller',
	'habiter',
	'mettre',
	'coûter',
	'peser',
	'durer',
	// Apparentés au critère 19.
	'passer',
	'rester',
	'arriver',
	'revenir',
	'entrer',
	'monter',
	'vivre',
	"s'approcher",
]);
