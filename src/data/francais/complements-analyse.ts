/* ============================================================
   Compléments du verbe (#757, CM1) : l'analyse d'une phrase balisée.
   `entree` lit une phrase écrite BALISÉE, chaque mot dans un constituant :
     entree('objet-cc', '[CC Chaque soir], [S Léa] [V caresse] [COD son lapin].', {...})
   et calcule le texte, les tokens, les indices et la position de chaque groupe. Écrire
   les indices à la main aurait laissé passer un décalage d'un mot ; écrire le texte et
   les groupes à part aurait laissé passer un mot rangé nulle part.

   Chaque garde de construction (contrat §2) est une fonction nommée, appelée dans
   l'ordre par `entree` : la première qui échoue lève, à la construction de la banque,
   jamais devant l'enfant. Pur, sans DOM. Les transformations et les fabriques d'item
   vivent dans `complements-moteur.ts`, la table des verbes dans `complements-verbes.ts`.
   ============================================================ */
import { estPonctuation, joindrePhrase } from '../../core/phrase';
import { VERBES_ETAT_FORMES } from './grammaire-clic-mot-adjectif';
import { tokeniser } from './grammaire-clic-mot-moteur';
import { type Construction, VERBES_COMPLEMENTS, VERBES_EXCLUS } from './complements-verbes';

/* ---------- Types ---------- */

export type Lecon = 'objet-cc' | 'cod-coi' | 'pronom';
/** Fonction d'un groupe. La leçon 1 lit `cod` et `coi` ensemble comme « complément
    d'objet », sans les distinguer (critère 4). */
export type Fonction = 'cod' | 'coi' | 'cc';
export type Position = 'debut' | 'milieu' | 'fin';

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
const estMajuscule = (mot: string): boolean => {
	const c = mot.charAt(0);
	return c !== c.toLowerCase();
};

/** Indice du dernier mot (ponctuation exclue), -1 s'il n'y en a pas. */
export const dernierMotDe = (tokens: readonly string[]): number => {
	for (let i = tokens.length - 1; i >= 0; i--) if (!estPonctuation(tokens[i])) return i;
	return -1;
};

/** Dernier élément d'une suite d'indices. */
export const dernierIndice = (indices: readonly number[]): number => indices[indices.length - 1];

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

/* ---------- Découpage des balises ---------- */

type Balise = 'S' | 'V' | Fonction;
const BALISES = new Map<string, Balise>([
	['S', 'S'],
	['V', 'V'],
	['COD', 'cod'],
	['COI', 'coi'],
	['CC', 'cc'],
]);

type Faute = (m: string) => Error;

interface Morceau {
	balise: Balise | null;
	texte: string;
}

interface Constituant {
	balise: Balise;
	indices: number[];
}

function decouper(balisee: string, faute: Faute): Morceau[] {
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

/* ---------- Gardes de construction (contrat §2), dans l'ordre d'`entree` ---------- */

/** 1. Constituants et tokens : chaque mot dans un constituant, aucune balise au milieu
    d'un mot, une ponctuation finale, des virgules seulement à l'intérieur, une majuscule
    en tête. */
function constituantsEtTokens(
	balisee: string,
	faute: Faute,
): { tokens: string[]; constituants: Constituant[] } {
	const morceaux = decouper(balisee, faute);
	const tokens: string[] = [];
	const constituants: Constituant[] = [];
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
	return { tokens, constituants };
}

/** 2. Sujet et verbe : un de chaque, le sujet d'abord ; hors de tête, le drapeau du nom
    propre suit la majuscule du sujet. */
function sujetEtVerbe(
	tokens: readonly string[],
	constituants: readonly Constituant[],
	sujetNomPropre: boolean,
	faute: Faute,
): { sujet: number[]; verbe: number[] } {
	const sujets = constituants.filter((c) => c.balise === 'S');
	const verbes = constituants.filter((c) => c.balise === 'V');
	if (sujets.length !== 1) throw faute(`${sujets.length} sujet(s) au lieu d'un`);
	if (verbes.length !== 1) throw faute(`${verbes.length} verbe(s) au lieu d'un`);
	const sujet = sujets[0].indices;
	const verbe = verbes[0].indices;
	if (sujet[0] > verbe[0]) throw faute('le verbe vient avant le sujet');
	// Un sujet hors de tête dit sa nature par sa majuscule : le drapeau doit la suivre.
	if (sujet[0] !== 0 && estMajuscule(tokens[sujet[0]]) !== sujetNomPropre)
		throw faute(`drapeau sujetNomPropre à ${sujetNomPropre} pour « ${tokens[sujet[0]]} »`);
	return { sujet, verbe };
}

/** 3. Groupes : les constituants compléments, avec leur texte et leur position. */
function groupesDe(tokens: readonly string[], constituants: readonly Constituant[]): Groupe[] {
	const dernier = dernierMotDe(tokens);
	return constituants
		.filter(
			(c): c is { balise: Fonction; indices: number[] } => c.balise !== 'S' && c.balise !== 'V',
		)
		.map((c) => ({
			fonction: c.balise,
			texte: joindrePhrase(c.indices.map((i) => tokens[i])),
			indices: c.indices,
			position:
				c.indices[0] === 0
					? 'debut'
					: dernierIndice(c.indices) === dernier
						? 'fin'
						: ('milieu' as Position),
		}));
}

/** Ce que les gardes 4 à 8 lisent d'une phrase déjà découpée. */
interface PhraseAnalysee {
	lecon: Lecon;
	tokens: string[];
	sujet: number[];
	verbe: number[];
	groupes: Groupe[];
	objets: Groupe[];
	ccs: Groupe[];
	faute: Faute;
}

/** 4. Verbe : dans la table, hors des exclusions, admis par la leçon ; chaque objet
    permis par sa construction, rendue pour les gardes suivantes. */
function verifierVerbe(p: PhraseAnalysee, infinitif: string): Construction {
	const { lecon, objets, faute } = p;
	if (VERBES_EXCLUS.has(infinitif)) throw faute(`verbe exclu « ${infinitif} »`);
	const verbeDef = VERBES_COMPLEMENTS[infinitif];
	if (!verbeDef) throw faute(`verbe « ${infinitif} » absent de la table`);
	const construction = verbeDef.construction;
	if (!ADMISES[lecon].includes(construction))
		throw faute(`construction « ${construction} » refusée en leçon ${lecon}`);
	for (const o of objets)
		if (!OBJETS_PERMIS[construction].includes(o.fonction))
			throw faute(`« ${o.texte} » (${o.fonction}) après un verbe « ${construction} »`);
	return construction;
}

/** 5. Nombre de compléments (critère 20) et répartition par leçon. */
function verifierNombre(p: PhraseAnalysee): void {
	const { lecon, groupes, objets, ccs, faute } = p;
	const nb = (f: Fonction) => groupes.filter((g) => g.fonction === f).length;
	if (groupes.length < 1 || groupes.length > 2)
		throw faute(`${groupes.length} complément(s) : un ou deux attendus`);
	if (nb('cod') > 1 || nb('coi') > 1) throw faute('deux objets de même fonction');
	if (lecon === 'objet-cc' && (objets.length > 1 || ccs.length > 1))
		throw faute('leçon 1 : au plus un objet et un circonstanciel');
	if (lecon !== 'objet-cc' && objets.length === 0) throw faute('aucun complément d’objet');
}

/** 5 bis. Leçon 3 : un objet juste derrière un verbe d'un seul mot, la phrase ouverte sur
    son sujet, un circonstanciel seulement en fin, ni « en », « y » ni négation. */
function verifierLecon3(p: PhraseAnalysee, opts: OptionsEntree): void {
	const { tokens, sujet, verbe, objets, ccs, faute } = p;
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

/** 6. Introducteurs : COI (critère 11), COD jamais en « à », CC lisible comme COI (18). */
function verifierIntroducteurs(p: PhraseAnalysee, construction: Construction): void {
	const { tokens, groupes, faute } = p;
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
}

/** 7. Virgules : CC de tête suivi d'une virgule, du milieu entre deux (et entre sujet et
    verbe), final sans ; objet jamais contre une virgule ; aucune virgule ailleurs. */
function verifierVirgules(p: PhraseAnalysee): void {
	const { tokens, sujet, verbe, groupes, ccs, faute } = p;
	const tok = (i: number): string => tokens[i] ?? '';
	for (const g of groupes) {
		const avant = tok(g.indices[0] - 1);
		const apres = tok(dernierIndice(g.indices) + 1);
		if (estObjet(g)) {
			if (avant === ',' || apres === ',') throw faute(`objet « ${g.texte} » contre une virgule`);
			continue;
		}
		if (g.position === 'debut' && apres !== ',') throw faute(`CC « ${g.texte} » sans virgule`);
		if (g.position === 'milieu') {
			if (avant !== ',' || apres !== ',') throw faute(`CC « ${g.texte} » sans ses virgules`);
			if (g.indices[0] <= dernierIndice(sujet) || dernierIndice(g.indices) >= verbe[0])
				throw faute(`CC « ${g.texte} » au milieu, hors de « sujet, …, verbe »`);
		}
		if (g.position === 'fin' && avant === ',') throw faute(`CC final « ${g.texte} » après virgule`);
	}
	tokens.forEach((t, i) => {
		if (t !== ',') return;
		const borde = ccs.some((g) => dernierIndice(g.indices) === i - 1 || g.indices[0] === i + 1);
		if (!borde) throw faute('virgule qui ne borde aucun circonstanciel');
	});
}

/** 8. Mots interdits : verbe d'état (critère 17), « y », « en » hors préposition de CC (21). */
function verifierMotsInterdits(p: PhraseAnalysee): void {
	const { tokens, ccs, faute } = p;
	tokens.forEach((t, i) => {
		if (estFormeEtat(tokens, i)) throw faute(`forme de verbe d'état « ${t} »`);
		const b = t.toLowerCase();
		if (b === 'y') throw faute('pronom « y »');
		if (b === 'en' && !ccs.some((g) => g.indices[0] === i)) throw faute('« en » hors d’un CC');
	});
}

/** 9. Groupes cibles des leçons 1 et 2 : deux mots au moins, une seule occurrence. */
function verifierCibles(e: EntreeComplement, faute: Faute): void {
	for (const f of ciblesPossibles(e)) {
		const g = e.groupes.find((x) => x.fonction === f);
		if (!g) continue;
		if (g.indices.length < 2) throw faute(`groupe cible « ${g.texte} » d'un seul mot`);
		const mots = g.indices.map((i) => e.tokens[i]);
		if (occurrences(e.tokens, mots) !== 1)
			throw faute(`groupe cible « ${g.texte} » présent plusieurs fois`);
	}
}

/** 10. Surcharges : sur un groupe de la phrase ; une suppression, seulement sur un CC. */
function verifierSurcharges(
	groupes: readonly Groupe[],
	surcharges: Readonly<Record<string, Surcharge>>,
	faute: Faute,
): void {
	for (const [cle, s] of Object.entries(surcharges)) {
		const g = groupes.find((x) => x.texte === cle);
		if (!g) throw faute(`surcharge sur « ${cle} », qui n'est pas un groupe`);
		if (s.supprimee !== undefined && estObjet(g))
			throw faute(`suppression surchargée sur l'objet « ${cle} »`);
	}
}

/* ---------- Entrée ---------- */

/** Analyse une phrase balisée et vérifie ses gardes de construction (contrat §2). Lève
    sur toute phrase qui ne tiendrait pas devant l'enfant. */
export function entree(lecon: Lecon, balisee: string, opts: OptionsEntree): EntreeComplement {
	const faute: Faute = (m) => new Error(`compléments (${lecon}) : ${m} — « ${balisee} »`);
	const { tokens, constituants } = constituantsEtTokens(balisee, faute);
	const sujetNomPropre = opts.sujetNomPropre ?? false;
	const { sujet, verbe } = sujetEtVerbe(tokens, constituants, sujetNomPropre, faute);
	const groupes = groupesDe(tokens, constituants);
	const p: PhraseAnalysee = {
		lecon,
		tokens,
		sujet,
		verbe,
		groupes,
		objets: groupes.filter(estObjet),
		ccs: groupes.filter((g) => g.fonction === 'cc'),
		faute,
	};
	const { infinitif } = opts;
	const construction = verifierVerbe(p, infinitif);
	verifierNombre(p);
	if (lecon === 'pronom') verifierLecon3(p, opts);
	verifierIntroducteurs(p, construction);
	verifierVirgules(p);
	verifierMotsInterdits(p);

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
	if (lecon !== 'pronom') verifierCibles(e, faute);
	if (opts.surcharges) {
		verifierSurcharges(groupes, opts.surcharges, faute);
		e.surcharges = opts.surcharges;
	}
	return e;
}
