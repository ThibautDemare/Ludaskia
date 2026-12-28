/* ============================================================
   Compléments du verbe (#757, CM1) : moteur des trois leçons.
   - L1 « Complément d'objet ou circonstanciel » (`objet-cc`) et L2 « COD ou COI »
     (`cod-coi`) : format « clique sur le mot » au geste segment, une phrase dépliée en un
     item par complément à désigner ;
   - L3 « Remplace le complément par un pronom » (`pronom`) : QCM de quatre phrases.

   Pur, sans DOM. Ce module porte la DONNÉE (verbes admis et exclus), l'ANALYSE d'une
   phrase balisée (`entree`, avec ses gardes de construction), les TRANSFORMATIONS qui
   tranchent (déplacer, supprimer, pronominaliser) et les FABRIQUES d'item. Les banques
   vivent dans `complements-banques.ts`, les leçons dans `complements.ts` : même découpage
   que la famille « clique sur le mot », sans cycle d'import.

   Une phrase s'écrit BALISÉE, chaque mot dans un constituant :
     entree('objet-cc', '[CC Chaque soir], [S Léa] [V caresse] [COD son lapin].', {...})
   L'analyseur calcule le texte, les tokens, les indices et la position de chaque groupe.
   Écrire les indices à la main aurait laissé passer un décalage d'un mot ; écrire le
   texte et les groupes à part aurait laissé passer un mot rangé nulle part. Chaque garde
   lève à la construction de la banque, jamais devant l'enfant.

   Les verbes viennent du matériau du `pedagogue-primaire` (28/12/2026) : listes fermées
   par construction, exclusions écrites avec leur raison (critères 11, 17 à 19).
   ============================================================ */
import type { Exercise } from '../../core/exercise';
import { majusculeInitiale, sample } from '../../core/utils';
import { VERBES_ETAT_FORMES } from './grammaire-clic-mot-adjectif';
import {
	estPonctuation,
	GESTE_SEGMENT,
	joindrePhrase,
	phraseSegment,
	tokeniser,
	type PhraseClicMot,
} from './grammaire-clic-mot-moteur';

/* ---------- Types ---------- */

export type Lecon = 'objet-cc' | 'cod-coi' | 'pronom';
/** Fonction d'un groupe. La leçon 1 lit `cod` et `coi` ensemble comme « complément
    d'objet », sans les distinguer (critère 4). */
export type Fonction = 'cod' | 'coi' | 'cc';
export type Position = 'debut' | 'milieu' | 'fin';
/** Construction d'un verbe : ce qu'il attend après lui. */
export type Construction =
	'cod' | 'coi-a-personne' | 'coi-a' | 'coi-de' | 'deux-objets' | 'sans-objet';

export interface Groupe {
	fonction: Fonction;
	/** Le groupe tel qu'il s'écrit dans la phrase (casse comprise). */
	texte: string;
	indices: number[];
	/** `debut` s'il ouvre la phrase, `fin` s'il porte son dernier mot, `milieu` sinon. */
	position: Position;
}

/** Phrase écrite à la main qui remplace une sortie générée (matériau §5 : générer, mais
    prévoir une surcharge par phrase). Clé = texte du groupe. */
export interface Surcharge {
	deplacee?: string;
	supprimee?: string;
}

export interface EntreeComplement {
	lecon: Lecon;
	texte: string;
	tokens: string[];
	sujet: number[];
	verbe: number[];
	infinitif: string;
	groupes: Groupe[];
	/** Le sujet garde sa majuscule quand il quitte la tête de la phrase. */
	sujetNomPropre: boolean;
	/** Critère 9 (sens) : l'objet désigne un lieu ou un moment (« visite le musée »).
	    Donnée déclarée, pas déduite : seul le sens le dit. */
	objetLieuOuMoment: boolean;
	/** Leçon 3 : genre et nombre du groupe remplacé. */
	genre?: 'm' | 'f';
	nombre?: 's' | 'p';
	surcharges?: Readonly<Record<string, Surcharge>>;
}

export interface OptionsEntree {
	infinitif: string;
	sujetNomPropre?: boolean;
	objetLieuOuMoment?: boolean;
	genre?: 'm' | 'f';
	nombre?: 's' | 'p';
	surcharges?: Readonly<Record<string, Surcharge>>;
}

/* ---------- Verbes ---------- */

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

/** Constructions admises par leçon (contrat §2). Leçon 1 : COD et verbes sans objet
    seulement (commentaire daté du 28/12/2026 sur l'issue, qui annule l'arbitrage A2) ;
    un objet indirect déplacé en tête reste correct, la preuve par le déplacement y serait
    fausse. */
const ADMISES: Record<Lecon, readonly Construction[]> = {
	'objet-cc': ['cod', 'sans-objet'],
	'cod-coi': ['cod', 'coi-a-personne', 'coi-a', 'coi-de', 'deux-objets'],
	pronom: ['cod', 'coi-a-personne'],
};

/** Fonctions d'objet qu'une construction permet. */
const OBJETS_PERMIS: Record<Construction, readonly Fonction[]> = {
	cod: ['cod'],
	'coi-a-personne': ['coi'],
	'coi-a': ['coi'],
	'coi-de': ['coi'],
	'deux-objets': ['cod', 'coi'],
	'sans-objet': [],
};

/* Critère 17 : formes de verbes d'état, reprises de l'adjectif CM1 et complétées. */
const FORMES_ETAT = new Set([
	...VERBES_ETAT_FORMES,
	...'fut furent semblerait paraitra paraitront resterait deviendrait'.split(' '),
	...'demeure demeures demeurons demeurez demeurent demeurait demeuraient'.split(' '),
]);
const FORMES_AVOIR = new Set(
	'ai as a avons avez ont avais avait avions aviez avaient aura auront aurait'.split(' '),
);

function estFormeEtat(tokens: readonly string[], k: number): boolean {
	const t = tokens[k].toLowerCase();
	if (t === "l'air") return FORMES_AVOIR.has((tokens[k - 1] ?? '').toLowerCase());
	return FORMES_ETAT.has(t);
}

/* ---------- Petits prédicats ---------- */

export const estObjet = (g: Pick<Groupe, 'fonction'>): boolean =>
	g.fonction === 'cod' || g.fonction === 'coi';

const ouvreEnA = (mot: string): boolean => ['à', 'au', 'aux'].includes(mot.toLowerCase());
const ouvreEnDe = (mot: string): boolean => {
	const b = mot.toLowerCase();
	return ['de', 'du', 'des'].includes(b) || b.startsWith("d'");
};
const PONCTUATION_FINALE = new Set(['.', '!', '?']);
const VOYELLE_INITIALE = /^[aeiouyéèêëàâäîïôöûüœæ]/iu;
const minusculeInitiale = (s: string): string => s.charAt(0).toLowerCase() + s.slice(1);
const estMajuscule = (mot: string): boolean => {
	const c = mot.charAt(0);
	return c !== c.toLowerCase();
};

/* ---------- Analyse d'une phrase balisée ---------- */

type Balise = 'S' | 'V' | Fonction;
const BALISES = new Map<string, Balise>([
	['S', 'S'],
	['V', 'V'],
	['COD', 'cod'],
	['COI', 'coi'],
	['CC', 'cc'],
]);

interface Morceau {
	balise: Balise | null;
	texte: string;
}

function decouper(balisee: string, faute: (m: string) => Error): Morceau[] {
	const out: Morceau[] = [];
	let libre = '';
	let i = 0;
	while (i < balisee.length) {
		const c = balisee[i];
		if (c === ']') throw faute('crochet fermant sans balise ouverte');
		if (c !== '[') {
			libre += c;
			i++;
			continue;
		}
		const fin = balisee.indexOf(']', i);
		if (fin < 0) throw faute('balise mal fermée');
		const contenu = balisee.slice(i + 1, fin);
		if (contenu.includes('[')) throw faute('balises imbriquées');
		const m = /^(\S+) (.+)$/u.exec(contenu);
		const balise = m ? BALISES.get(m[1]) : undefined;
		if (!m || !balise) throw faute(`balise inconnue « [${contenu}] »`);
		if (libre) out.push({ balise: null, texte: libre });
		out.push({ balise, texte: m[2] });
		libre = '';
		i = fin + 1;
	}
	if (libre) out.push({ balise: null, texte: libre });
	return out;
}

const dernierMotDe = (tokens: readonly string[]): number => {
	for (let i = tokens.length - 1; i >= 0; i--) if (!estPonctuation(tokens[i])) return i;
	return -1;
};

const fin = (indices: readonly number[]): number => indices[indices.length - 1];

/** Nombre d'occurrences (casse ignorée) de la suite de mots `mots` dans `tokens`. */
function occurrences(tokens: readonly string[], mots: readonly string[]): number {
	const bas = tokens.map((t) => t.toLowerCase());
	const cherche = mots.map((t) => t.toLowerCase());
	let n = 0;
	for (let i = 0; i + cherche.length <= bas.length; i++)
		if (cherche.every((m, k) => bas[i + k] === m)) n++;
	return n;
}

/** Les fonctions que l'enfant peut avoir à désigner dans une phrase : en leçon 1, tout
    complément ; en leçon 2, le COD ou le COI ; en leçon 3, l'objet remplacé. */
export function ciblesPossibles(e: EntreeComplement): Fonction[] {
	return e.groupes
		.filter((g) => (e.lecon === 'objet-cc' ? true : estObjet(g)))
		.map((g) => g.fonction);
}

/** Analyse une phrase balisée et vérifie ses gardes de construction (contrat §2). Lève
    sur toute phrase qui ne tiendrait pas devant l'enfant. */
export function entree(lecon: Lecon, balisee: string, opts: OptionsEntree): EntreeComplement {
	const faute = (m: string): Error => new Error(`compléments (${lecon}) : ${m} — « ${balisee} »`);

	// 1. Constituants et tokens.
	const morceaux = decouper(balisee, faute);
	const tokens: string[] = [];
	const constituants: { balise: Balise; indices: number[] }[] = [];
	for (const m of morceaux) {
		const toks = tokeniser(m.texte);
		const debut = tokens.length;
		tokens.push(...toks);
		if (m.balise === null) {
			const mot = toks.find((t) => !estPonctuation(t));
			if (mot !== undefined) throw faute(`« ${mot} » n'appartient à aucun constituant`);
			continue;
		}
		if (toks.length === 0) throw faute('constituant vide');
		if (toks.some(estPonctuation)) throw faute(`ponctuation dans « ${m.texte} »`);
		constituants.push({ balise: m.balise, indices: toks.map((_, k) => debut + k) });
	}
	// Une balise collée au milieu d'un mot le couperait : le découpage de la phrase entière
	// doit être celui des morceaux mis bout à bout.
	if (tokeniser(morceaux.map((m) => m.texte).join('')).join('\u0000') !== tokens.join('\u0000'))
		throw faute('une balise coupe un mot');
	const final = tokens[tokens.length - 1];
	if (final === undefined || !PONCTUATION_FINALE.has(final)) throw faute('pas de point final');
	tokens.forEach((t, i) => {
		if (estPonctuation(t) && t !== ',' && i !== tokens.length - 1)
			throw faute(`ponctuation « ${t} » au milieu de la phrase`);
	});
	if (!estMajuscule(tokens[0])) throw faute('la phrase ne commence pas par une majuscule');

	// 2. Sujet et verbe.
	const sujets = constituants.filter((c) => c.balise === 'S');
	const verbes = constituants.filter((c) => c.balise === 'V');
	if (sujets.length !== 1) throw faute(`${sujets.length} sujet(s) au lieu d'un`);
	if (verbes.length !== 1) throw faute(`${verbes.length} verbe(s) au lieu d'un`);
	const sujet = sujets[0].indices;
	const verbe = verbes[0].indices;
	if (sujet[0] > verbe[0]) throw faute('le verbe vient avant le sujet');
	const sujetNomPropre = opts.sujetNomPropre ?? false;
	// Un sujet hors de tête dit sa nature par sa majuscule : le drapeau doit la suivre.
	if (sujet[0] !== 0 && estMajuscule(tokens[sujet[0]]) !== sujetNomPropre)
		throw faute(`drapeau sujetNomPropre à ${sujetNomPropre} pour « ${tokens[sujet[0]]} »`);

	// 3. Groupes.
	const dernier = dernierMotDe(tokens);
	const groupes: Groupe[] = constituants
		.filter(
			(c): c is { balise: Fonction; indices: number[] } => c.balise !== 'S' && c.balise !== 'V',
		)
		.map((c) => ({
			fonction: c.balise,
			texte: joindrePhrase(c.indices.map((i) => tokens[i])),
			indices: c.indices,
			position:
				c.indices[0] === 0 ? 'debut' : fin(c.indices) === dernier ? 'fin' : ('milieu' as Position),
		}));
	const objets = groupes.filter(estObjet);
	const ccs = groupes.filter((g) => g.fonction === 'cc');
	const nb = (f: Fonction) => groupes.filter((g) => g.fonction === f).length;

	// 4. Verbe : dans la table, hors des exclusions, admis par la leçon.
	const { infinitif } = opts;
	if (VERBES_EXCLUS.has(infinitif)) throw faute(`verbe exclu « ${infinitif} »`);
	const verbeDef = VERBES_COMPLEMENTS[infinitif];
	if (!verbeDef) throw faute(`verbe « ${infinitif} » absent de la table`);
	const construction = verbeDef.construction;
	if (!ADMISES[lecon].includes(construction))
		throw faute(`construction « ${construction} » refusée en leçon ${lecon}`);
	for (const o of objets)
		if (!OBJETS_PERMIS[construction].includes(o.fonction))
			throw faute(`« ${o.texte} » (${o.fonction}) après un verbe « ${construction} »`);

	// 5. Nombre de compléments (critère 20) et répartition par leçon.
	if (groupes.length < 1 || groupes.length > 2)
		throw faute(`${groupes.length} complément(s) : un ou deux attendus`);
	if (nb('cod') > 1 || nb('coi') > 1) throw faute('deux objets de même fonction');
	if (lecon === 'objet-cc' && (objets.length > 1 || ccs.length > 1))
		throw faute('leçon 1 : au plus un objet et un circonstanciel');
	if (lecon !== 'objet-cc' && objets.length === 0) throw faute('aucun complément d’objet');
	if (lecon === 'pronom') {
		if (objets.length !== 1) throw faute('leçon 3 : un seul objet');
		if (verbe.length !== 1) throw faute('leçon 3 : verbe en un seul mot');
		if (objets[0].indices[0] !== verbe[0] + 1) throw faute('leçon 3 : objet loin du verbe');
		if (ccs.some((g) => g.position !== 'fin')) throw faute('leçon 3 : circonstanciel hors fin');
		if (sujet[0] !== 0) throw faute('leçon 3 : la phrase ne s’ouvre pas sur son sujet');
		if (tokens[verbe[0]].toLowerCase().startsWith('h')) throw faute('leçon 3 : verbe en « h »');
		if (opts.genre === undefined || opts.nombre === undefined)
			throw faute('leçon 3 : genre et nombre du groupe requis');
		for (const t of tokens.map((x) => x.toLowerCase()))
			if (['en', 'y', 'ne', 'pas'].includes(t) || t.startsWith("n'"))
				throw faute(`leçon 3 : « ${t} » interdit`);
	}

	// 6. Introducteurs : COI (critère 11), COD jamais en « à », CC lisible comme COI (18).
	for (const g of groupes) {
		const mot = tokens[g.indices[0]];
		if (g.fonction === 'coi') {
			const juste = construction === 'coi-de' ? ouvreEnDe(mot) : ouvreEnA(mot);
			if (!juste) throw faute(`COI « ${g.texte} » mal introduit`);
		}
		if (g.fonction === 'cod' && ouvreEnA(mot)) throw faute(`COD « ${g.texte} » en « à »`);
		if (g.fonction === 'cc') {
			const attendA = ['coi-a-personne', 'coi-a', 'deux-objets'].includes(construction);
			if (attendA && ouvreEnA(mot)) throw faute(`CC « ${g.texte} » lisible comme COI`);
			if (construction === 'coi-de' && ouvreEnDe(mot))
				throw faute(`CC « ${g.texte} » lisible comme COI`);
		}
	}

	// 7. Virgules : CC de tête suivi d'une virgule, du milieu entre deux (et entre sujet et
	// verbe), final sans ; objet jamais contre une virgule ; aucune virgule ailleurs.
	const tok = (i: number): string => tokens[i] ?? '';
	for (const g of groupes) {
		const avant = tok(g.indices[0] - 1);
		const apres = tok(fin(g.indices) + 1);
		if (estObjet(g)) {
			if (avant === ',' || apres === ',') throw faute(`objet « ${g.texte} » contre une virgule`);
			continue;
		}
		if (g.position === 'debut' && apres !== ',') throw faute(`CC « ${g.texte} » sans virgule`);
		if (g.position === 'milieu') {
			if (avant !== ',' || apres !== ',') throw faute(`CC « ${g.texte} » sans ses virgules`);
			if (g.indices[0] <= fin(sujet) || fin(g.indices) >= verbe[0])
				throw faute(`CC « ${g.texte} » au milieu, hors de « sujet, …, verbe »`);
		}
		if (g.position === 'fin' && avant === ',') throw faute(`CC final « ${g.texte} » après virgule`);
	}
	tokens.forEach((t, i) => {
		if (t !== ',') return;
		const borde = ccs.some((g) => fin(g.indices) === i - 1 || g.indices[0] === i + 1);
		if (!borde) throw faute('virgule qui ne borde aucun circonstanciel');
	});

	// 8. Mots interdits : verbe d'état (critère 17), « y », « en » hors préposition de CC (21).
	tokens.forEach((t, i) => {
		if (estFormeEtat(tokens, i)) throw faute(`forme de verbe d'état « ${t} »`);
		const b = t.toLowerCase();
		if (b === 'y') throw faute('pronom « y »');
		if (b === 'en' && !ccs.some((g) => g.indices[0] === i)) throw faute('« en » hors d’un CC');
	});

	const e: EntreeComplement = {
		lecon,
		texte: joindrePhrase(tokens),
		tokens,
		sujet,
		verbe,
		infinitif,
		groupes,
		sujetNomPropre,
		objetLieuOuMoment: opts.objetLieuOuMoment ?? false,
	};
	if (opts.genre !== undefined) e.genre = opts.genre;
	if (opts.nombre !== undefined) e.nombre = opts.nombre;

	// 9. Groupes cibles des leçons 1 et 2 : deux mots au moins, une seule occurrence.
	if (lecon !== 'pronom')
		for (const f of ciblesPossibles(e)) {
			const g = groupes.find((x) => x.fonction === f);
			if (!g) continue;
			if (g.indices.length < 2) throw faute(`groupe cible « ${g.texte} » d'un seul mot`);
			const mots = g.indices.map((i) => tokens[i]);
			if (occurrences(tokens, mots) !== 1)
				throw faute(`groupe cible « ${g.texte} » présent plusieurs fois`);
		}

	// 10. Surcharges : sur un groupe de la phrase ; une suppression, seulement sur un CC.
	if (opts.surcharges) {
		for (const [cle, s] of Object.entries(opts.surcharges)) {
			const g = groupes.find((x) => x.texte === cle);
			if (!g) throw faute(`surcharge sur « ${cle} », qui n'est pas un groupe`);
			if (s.supprimee !== undefined && estObjet(g))
				throw faute(`suppression surchargée sur l'objet « ${cle} »`);
		}
		e.surcharges = opts.surcharges;
	}
	return e;
}

/* ---------- Transformations (critère 8, matériau §5) ---------- */

const motsAux = (e: EntreeComplement, indices: readonly number[]): string[] =>
	indices.filter((i) => !estPonctuation(e.tokens[i])).map((i) => e.tokens[i]);

const ponctuationFinale = (e: EntreeComplement): string => e.tokens[e.tokens.length - 1];

/** Phrase lisible depuis une suite de mots : majuscule initiale, ponctuation finale. */
function phraseDe(mots: string[], finale: string): string {
	const m = [...mots];
	m[0] = majusculeInitiale(m[0]);
	return joindrePhrase([...m, finale]);
}

/** Le sujet, prêt à quitter la tête de la phrase (minuscule sauf nom propre). */
function sujetMobile(e: EntreeComplement): string[] {
	const s = motsAux(e, e.sujet);
	if (!e.sujetNomPropre) s[0] = minusculeInitiale(s[0]);
	return s;
}

/** Les mots d'un groupe ; le premier perd la majuscule de tête s'il ouvrait la phrase. */
function motsDuGroupe(e: EntreeComplement, g: Groupe): string[] {
	const m = motsAux(e, g.indices);
	if (g.indices[0] === 0) m[0] = minusculeInitiale(m[0]);
	return m;
}

/** Les mots hors du groupe `g` et hors des virgules, dans l'ordre. */
function resteSans(e: EntreeComplement, g: Groupe): string[] {
	const exclus = new Set(g.indices);
	return e.tokens.flatMap((t, i) => {
		if (exclus.has(i) || estPonctuation(t)) return [];
		return [i === e.sujet[0] && !e.sujetNomPropre ? minusculeInitiale(t) : t];
	});
}

/** La phrase où le groupe est DÉPLACÉ. CC de tête envoyé en fin ; CC du milieu ou de fin
    envoyé en tête, suivi d'une virgule ; objet envoyé en tête SANS virgule, les autres
    groupes retirés (« Son lapin Léa caresse. », arbitrage A4 : avec une virgule, la
    phrase ratée passerait). Une surcharge écrite à la main prime. */
export function phraseDeplacee(e: EntreeComplement, g: Groupe): string {
	const surcharge = e.surcharges?.[g.texte]?.deplacee;
	if (surcharge !== undefined) return surcharge;
	const finale = ponctuationFinale(e);
	const groupe = motsDuGroupe(e, g);
	if (estObjet(g)) return phraseDe([...groupe, ...sujetMobile(e), ...motsAux(e, e.verbe)], finale);
	const reste = resteSans(e, g);
	if (g.indices[0] === 0) return phraseDe([...reste, ...groupe], finale);
	return phraseDe([...groupe, ',', ...reste], finale);
}

/** La phrase où le groupe est SUPPRIMÉ : le CC retiré avec ses virgules. `null` pour un
    objet : sa suppression ne prouve rien (« Léa lit. » tient), elle n'est jamais montrée.
    Une surcharge écrite à la main prime. */
export function phraseSupprimee(e: EntreeComplement, g: Groupe): string | null {
	const surcharge = e.surcharges?.[g.texte]?.supprimee;
	if (surcharge !== undefined) return surcharge;
	if (estObjet(g)) return null;
	return phraseDe(resteSans(e, g), ponctuationFinale(e));
}

/** Famille de fin de phrase (critère 9) : la fonction du groupe qui porte le dernier mot,
    `null` quand la phrase finit sur son verbe. */
export function familleFin(e: EntreeComplement): 'objet' | 'cc' | null {
	const d = dernierMotDe(e.tokens);
	const g = e.groupes.find((x) => x.indices.includes(d));
	if (!g) return null;
	return estObjet(g) ? 'objet' : 'cc';
}

/* ---------- Leçons 1 et 2 : l'item « montre le groupe » ---------- */

const CIBLES: Record<Exclude<Lecon, 'pronom'>, Record<Fonction, string>> = {
	'objet-cc': {
		cod: "le complément d'objet",
		coi: "le complément d'objet",
		cc: 'le complément circonstanciel',
	},
	'cod-coi': { cod: 'le COD', coi: 'le COI', cc: 'le complément circonstanciel' },
};

/** Le groupe cité dans une explication, sans la majuscule de tête de phrase. */
const cite = (e: EntreeComplement, g: Groupe): string => `« ${motsDuGroupe(e, g).join(' ')} »`;

const groupeDe = (e: EntreeComplement, f: Fonction): Groupe => {
	const g = e.groupes.filter((x) => x.fonction === f);
	if (g.length !== 1)
		throw new Error(`compléments : ${g.length} groupe(s) ${f} dans « ${e.texte} »`);
	return g[0];
};

/* Les explications s'écrivent en phrases complètes, chacune avec sa ponctuation. Une
   citation de phrase entière garde la sienne quand elle finit la phrase (« Léa caresse
   son lapin. »), la perd quand la phrase continue derrière (« Léa caresse son lapin
   chaque soir », et même…). Aucune phrase ne s'ouvre sur un guillemet : elle
   s'ouvrirait sur un groupe en minuscule, ou sur une majuscule fabriquée. */

/** Une phrase citée au milieu d'une phrase : sans sa ponctuation finale. */
const sansFinale = (phrase: string): string => phrase.replace(/\s*[.!?…]$/u, '');

/** Preuve d'un groupe en leçon 1 : CC déplacé PUIS supprimé, la phrase tient ; objet
    déplacé, la phrase ne se dit pas « d'habitude » (« Le printemps ma petite sœur adore »
    s'entend à l'oral familier). `demande` : le groupe que l'item fait désigner. */
function preuveL1(e: EntreeComplement, g: Groupe, demande: boolean): string {
	const nom = estObjet(g) ? "complément d'objet" : 'complément circonstanciel';
	const tete = demande ? `Le ${nom} est ${cite(e, g)}` : `Le groupe ${cite(e, g)} est un ${nom}`;
	if (estObjet(g)) return `${tete}. On ne dit pas d'habitude : « ${phraseDeplacee(e, g)} »`;
	return (
		`${tete} : on peut le déplacer, « ${sansFinale(phraseDeplacee(e, g))} », ` +
		`et même le supprimer, « ${phraseSupprimee(e, g)} »`
	);
}

/** Explication d'un item de leçon 1 : la preuve du groupe demandé, puis celle de l'autre
    groupe quand la phrase en a deux (c'est elle qui tranche si l'enfant a désigné
    l'autre, critère 5). Jamais « l'objet ne se supprime pas » : c'est faux. */
function explicationL1(e: EntreeComplement, cible: Groupe): string {
	const autres = e.groupes.filter((g) => g !== cible);
	return [preuveL1(e, cible, true), ...autres.map((g) => preuveL1(e, g, false))].join(' ');
}

/** Explication d'un item de leçon 2 : la tournure du verbe avec « quelqu'un » ou
    « quelque chose » tranche (matériau §5), puis la fonction est nommée. Avec un verbe à
    deux objets, la tournure porte les deux : chaque groupe est rattaché à sa place dans
    la tournure, le demandé d'abord. Jamais « répond à « à quelqu'un » » (lu « à à »). */
function explicationL2(e: EntreeComplement, cible: Groupe): string {
	const tournure = VERBES_COMPLEMENTS[e.infinitif]?.tournure ?? '';
	const deuxObjets = VERBES_COMPLEMENTS[e.infinitif]?.construction === 'deux-objets';
	const nom = (g: Groupe): string => (g.fonction === 'cod' ? 'COD' : 'COI');
	// Le petit mot qui relie le COI au verbe, tel qu'il s'écrit : « à », « au », « aux »,
	// « de », « du », « des », ou « d' » élidé (« d'un pinceau » : le lien est « d' »).
	const intro = (g: Groupe): string => {
		const mot = e.tokens[g.indices[0]].toLowerCase();
		return mot.startsWith("d'") ? "d'" : mot;
	};
	const tete = `Ici, ${cite(e, cible)} complète le verbe : on dit « ${tournure} »`;
	if (deuxObjets) {
		// Le groupe demandé vient d'être cité : « Ce groupe » le reprend sans le répéter.
		const place = (g: Groupe): string => {
			const qui = g === cible ? 'Ce groupe' : `Le groupe ${cite(e, g)}`;
			return g.fonction === 'cod'
				? `${qui} prend la place de « quelque chose » : c'est le COD.`
				: `${qui} prend la place de « à quelqu'un » : c'est le COI.`;
		};
		const autres = e.groupes.filter((g) => estObjet(g) && g !== cible);
		return [`${tete}.`, place(cible), ...autres.map(place)].join(' ');
	}
	const lien =
		cible.fonction === 'cod'
			? `${tete}, sans « à » ni « de ».`
			: `${tete}. Le complément est relié au verbe par « ${intro(cible)} ».`;
	return `${lien} C'est le ${nom(cible)}.`;
}

/** L'item d'une phrase, pour la fonction `f` à désigner (leçons 1 et 2). */
export function phraseClic(e: EntreeComplement, f: Fonction): PhraseClicMot {
	if (e.lecon === 'pronom') throw new Error(`compléments : phraseClic en leçon 3 (${e.texte})`);
	if (!ciblesPossibles(e).includes(f))
		throw new Error(`compléments : « ${f} » n'est pas à désigner dans « ${e.texte} »`);
	const g = groupeDe(e, f);
	const cibleLabel = CIBLES[e.lecon][f];
	const explication = e.lecon === 'objet-cc' ? explicationL1(e, g) : explicationL2(e, g);
	return {
		...phraseSegment(e.texte, g.texte, {
			explication,
			consigne: `Montre ${cibleLabel} : ${GESTE_SEGMENT}.`,
			cibleLabel,
			explicationNommeCible: true,
		}),
		// Sur papier, on souligne le groupe (#757, critère 3, option S).
		papier: 'souligner',
	};
}

/* ---------- Leçon 3 : le pronom objet ---------- */

export type PronomObjet = 'le' | 'la' | 'les' | 'lui' | 'leur';
export type ErreurPronom = 'aucune' | 'sujet' | 'genre' | 'nombre' | 'position' | 'cod-pour-coi';

/** L'objet remplacé (leçon 3 : exactement un). */
function objetRemplace(e: EntreeComplement): Groupe {
	const o = e.groupes.filter(estObjet);
	if (o.length !== 1) throw new Error(`compléments : ${o.length} objet(s) dans « ${e.texte} »`);
	return o[0];
}

const formeDuVerbe = (e: EntreeComplement): string => motsAux(e, e.verbe).join(' ');

/** Pronom qui remplace l'objet : COD → le / la / les ; COI → lui / leur (critères 12-13). */
function pronomDe(e: EntreeComplement): PronomObjet {
	if (objetRemplace(e).fonction === 'coi') return e.nombre === 'p' ? 'leur' : 'lui';
	return pronomCod(e);
}

/** Le pronom COD qui reprendrait le groupe, selon son genre et son nombre. */
const pronomCod = (e: EntreeComplement): PronomObjet =>
	e.nombre === 'p' ? 'les' : e.genre === 'f' ? 'la' : 'le';

const pronomSujet = (e: EntreeComplement): string =>
	e.genre === 'f' ? (e.nombre === 'p' ? 'elles' : 'elle') : e.nombre === 'p' ? 'ils' : 'il';

const ccFinal = (e: EntreeComplement): string[] =>
	e.groupes.filter((g) => g.fonction === 'cc').flatMap((g) => motsAux(e, g.indices));

/** `pronom` placé DEVANT le verbe, le groupe retiré ; « le » / « la » élidés devant
    voyelle (critère 12). */
function avecPronomDevant(e: EntreeComplement, pronom: string): string {
	const verbe = formeDuVerbe(e);
	const elide = (pronom === 'le' || pronom === 'la') && VOYELLE_INITIALE.test(verbe);
	const tete = elide ? [`l'${verbe}`] : [pronom, verbe];
	return phraseDe([...motsAux(e, e.sujet), ...tete, ...ccFinal(e)], ponctuationFinale(e));
}

/** `mot` à la PLACE du groupe, derrière le verbe (pronom mal placé, pronom sujet). */
function avecMotApres(e: EntreeComplement, mot: string): string {
	return phraseDe(
		[...motsAux(e, e.sujet), ...motsAux(e, e.verbe), mot, ...ccFinal(e)],
		ponctuationFinale(e),
	);
}

/** La phrase où le groupe est remplacé par le bon pronom. */
export function phrasePronom(e: EntreeComplement): string {
	return avecPronomDevant(e, pronomDe(e));
}

/** Les quatre phrases proposées, chacune avec l'erreur qu'elle représente (critère 15) :
    - COD : pronom sujet (« Léa regarde il »), puis genre si la bonne réponse est « le »
      ou « la » devant consonne (l'élision le masque), sinon nombre, puis pronom laissé
      derrière le verbe (« Léa regarde le ») ;
    - COI devant consonne : pronom COD (« Tom la sourit »), nombre, position ;
    - COI devant voyelle : pronom sujet (« la obéit » s'éliminerait à l'oreille), nombre,
      position.
    Jamais de genre sur « lui » / « leur », qui valent pour les deux ; jamais « leurs »,
    « en » ni « y ». Le critère 15 exige ces phrases fautives : il prime ici sur la règle
    « jamais une faute affichée ». */
export function choixPronom(e: EntreeComplement): { phrase: string; erreur: ErreurPronom }[] {
	const g = objetRemplace(e);
	const voyelle = VOYELLE_INITIALE.test(formeDuVerbe(e));
	const bon = pronomDe(e);
	const out: { phrase: string; erreur: ErreurPronom }[] = [
		{ phrase: avecPronomDevant(e, bon), erreur: 'aucune' },
	];
	if (g.fonction === 'cod') {
		out.push({ phrase: avecMotApres(e, pronomSujet(e)), erreur: 'sujet' });
		if (bon !== 'les' && !voyelle)
			out.push({ phrase: avecPronomDevant(e, bon === 'le' ? 'la' : 'le'), erreur: 'genre' });
		else
			out.push({
				phrase: avecPronomDevant(e, bon === 'les' ? (e.genre === 'f' ? 'la' : 'le') : 'les'),
				erreur: 'nombre',
			});
	} else {
		if (voyelle) out.push({ phrase: avecMotApres(e, pronomSujet(e)), erreur: 'sujet' });
		else out.push({ phrase: avecPronomDevant(e, pronomCod(e)), erreur: 'cod-pour-coi' });
		out.push({ phrase: avecPronomDevant(e, bon === 'lui' ? 'leur' : 'lui'), erreur: 'nombre' });
	}
	out.push({ phrase: avecMotApres(e, bon), erreur: 'position' });
	return out;
}

/** Les quatre phrases proposées remplacent toutes le groupe par un pronom : la consigne
    demande celle où le BON pronom est à la BONNE place. */
export const CONSIGNE_PRONOM =
	'Choisis la phrase où le bon pronom remplace le groupe en gras, à la bonne place.';

/** Explication d'un item de leçon 3 : la fonction du groupe, le pronom et sa place, et,
    quand un pronom sujet est proposé, pourquoi il ne convient pas ICI (critère 14, A3) :
    jamais de règle absolue, « Je pense à elle » la contredirait. */
function explicationPronom(e: EntreeComplement): string {
	const g = objetRemplace(e);
	const bon = pronomDe(e);
	const choix = choixPronom(e);
	const elide = (bon === 'le' || bon === 'la') && VOYELLE_INITIALE.test(formeDuVerbe(e));
	const forme = elide ? `« l' » (c'est « ${bon} » devant une voyelle)` : `« ${bon} »`;
	const parts = [
		`Le groupe ${cite(e, g)} est un ${g.fonction === 'cod' ? 'COD' : 'COI'}.`,
		`On le remplace par ${forme}, placé devant le verbe : « ${phrasePronom(e)} »`,
	];
	if (bon === 'lui' && e.genre === 'f')
		parts.push('Le pronom « lui » sert au féminin comme au masculin.');
	if (choix.some((c) => c.erreur === 'sujet'))
		parts.push(
			`Ici, « ${pronomSujet(e)} » est un pronom sujet : ce pronom ne peut pas remplacer le complément.`,
		);
	return parts.join(' ');
}

/** L'exercice QCM d'une phrase de leçon 3 : la phrase avec le groupe en gras, quatre
    phrases à choisir (mélangées), la bonne réponse stockée. */
export function exercicePronom(e: EntreeComplement): Exercise {
	const g = objetRemplace(e);
	const avant = e.tokens.slice(0, g.indices[0]);
	const apres = e.tokens.slice(fin(g.indices) + 1);
	const phraseGras = joindrePhrase([...avant, `**${g.texte}**`, ...apres]);
	const demande = `Quelle phrase remplace correctement « ${g.texte} » par un pronom ?`;
	const choix = choixPronom(e).map((c) => c.phrase);
	return {
		type: 'qcm',
		consigne: CONSIGNE_PRONOM,
		question: `« ${phraseGras} » ${demande}`,
		answer: phrasePronom(e),
		choices: sample(choix, choix.length),
		choicesEmpilees: true,
		explication: explicationPronom(e),
		parle: `${e.texte} ${demande}`,
	};
}
