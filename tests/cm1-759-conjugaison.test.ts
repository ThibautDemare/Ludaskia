/* ============================================================
   #759 tranche B — cinq leçons CM1 de conjugaison : les marques de temps et de personne
   (paliers 1 et 2), le radical qui change (-ger/-cer ; -oyer/-uyer ; son « è »).

   Critères 1, 2 et 3 (partie logique), 9 à 16, 19 et 20 de l'issue, lus avec les
   précisions du 31/12/2026 (points 5 à 7) et les décisions du fil principal : ids,
   libellés, rubriques ; A3 (le radical se montre dans l'explication du QCM) ; A4 (découpage
   noté « aim- + -i- + -ons ») ; futur (radical = tout ce qui précède « -r- », « -er- » en
   distracteur) ; forme de la question de personne SANS sujet ; environ un tiers de formes
   sans changement dans les leçons de radicaux ; aucune notation phonétique entre crochets.

   Écrit AVANT l'implémentation : tout ce qui touche les cinq leçons est rouge tant
   qu'elles n'existent pas. Les TÉMOINS (fin de fichier) sont verts : ils éprouvent chaque
   lecteur et chaque oracle sur des données fabriquées, et confrontent les oracles à deux
   sources qui ne doivent rien au code à venir — les formes écrites à la main de `VERBS`
   (aimer, finir) et le lexique Grammalecte (`lookupConjugaison`, présent seulement).

   Les attendus ne viennent PAS des banques à venir, ils sont recalculés ici :
   - marques : la forme montrée est analysée par les terminaisons du programme (présent,
     imparfait, futur ; 1er ou 2e groupe), et l'infinitif retenu doit être un verbe du
     lexique dont le présent est exactement la dérivation régulière, sans variante — ce
     qui est aussi la lettre du critère 19 (ni 3e groupe, ni radical qui varie) ;
   - radicaux : la forme juste est refaite par la règle de la leçon (ge/ç devant a ou o ;
     devant une terminaison muette, y → i, consonne doublée pour appeler et jeter, accent
     grave ailleurs), puis confrontée au lexique au présent (critère 20).

   Accès : par le catalogue seulement (`getLessonById`, `genLessonItem`,
   `exerciseType.generate` / `check`) ; les noms d'export du contrat sont provisoires. Les
   invariants « de banque » se lisent sur un grand tirage seedé, ce que voit l'enfant.

   Hors de ce fichier : le journal de l'encadrant et le rendu (e2e, critère 2), l'aperçu
   papier regardé (relecteur-impression, critère 3), le critère 21 (empreintes des leçons
   de conjugaison existantes, `cm1-759-empreintes.test.ts`).
   ============================================================ */
import { describe, it, expect } from 'vitest';
import {
	estEligibleSprintHorsNiveau,
	genLessonItem,
	getLessonsByCategory,
	type LessonDef,
} from '../src/core/catalog';
import { consignePourNiveau, type Exercise } from '../src/core/exercise';
import { checkItemAnswer, type Item } from '../src/core/items';
import { withSeed } from '../src/core/utils';
import { VERBS } from '../src/data/francais/conjugaison';
import { lookupConjugaison, type Conjugaison } from '../src/data/francais/verbs-lookup';
import { ORDRE_LECONS } from '../src/data/ordre-pedagogique';
import { lecon, modesDe, sansBalises } from './cm1-755-lecture';
import { RADICAUX_GESTES, premierGeste } from './gardes-gestes';

const MARQUES_1 = 'fr-conj-marques-1er-groupe';
const MARQUES_2 = 'fr-conj-marques-2e-groupe';
const GER_CER = 'fr-conj-radical-ger-cer';
const OYER_UYER = 'fr-conj-radical-oyer-uyer';
const E_OUVERT = 'fr-conj-radical-e-ouvert';
const MARQUES = [MARQUES_1, MARQUES_2];
const RADICAUX = [GER_CER, OYER_UYER, E_OUVERT];
const IDS = [...MARQUES, ...RADICAUX];

/* `759-decisions.md`, tableau des neuf leçons. */
const LIBELLES: Record<string, string> = {
	[MARQUES_1]: 'Les marques du verbe (1er groupe)',
	[MARQUES_2]: 'Les marques du verbe (2e groupe)',
	[GER_CER]: 'Les verbes en -ger et -cer',
	[OYER_UYER]: 'Les verbes en -oyer et -uyer',
	[E_OUVERT]: "Les verbes où l'on entend « è »",
};
const RUBRIQUES: Record<string, string> = {
	[MARQUES_1]: 'Reconnaître les verbes',
	[MARQUES_2]: 'Reconnaître les verbes',
	[GER_CER]: 'Le radical qui change',
	[OYER_UYER]: 'Le radical qui change',
	[E_OUVERT]: 'Le radical qui change',
};

/** Tirages par leçon : plusieurs passages sur une banque de 50 à 200 items. */
const N = 1500;
const GRAINE = 759;
/** Items de fiche/bilan par leçon (`genLessonItem`), une graine chacun. */
const N_ITEMS = 200;

type Qcm = Extract<Exercise, { type: 'qcm' }>;
type Saisie = Extract<Exercise, { type: 'text' }>;

/* ============================================================
   Texte
   ============================================================ */
/** Texte lisible : balises ôtées, NFC, apostrophe courbe → droite, espaces (insécables
    compris) réduits à un. Le trou « @ » est gardé. */
const lisible = (s: string): string =>
	sansBalises(s)
		.normalize('NFC')
		.replace(/[\u2019\u2018]/g, "'")
		.replace(/\s+/g, ' ')
		.trim();
/** Le même, sans le trou. */
const net = (s: string): string => lisible(s).replace(/@/g, ' ').replace(/\s+/g, ' ').trim();
const citations = (s: string): string[] =>
	[...net(s).matchAll(/«\s*([^«»]+?)\s*»/g)].map((m) => m[1].trim());
const horsCitations = (s: string): string => net(s).replace(/«[^«»]*»/g, ' ');
/** Mots en minuscules ; l'élision est détachée (« j'appelle » → « j' », « appelle »),
    le tiret sépare (« aim- » → « aim »). */
const mots = (s: string): string[] =>
	net(s)
		.toLowerCase()
		.replace(/'/g, "' ")
		.split(/[^\p{L}']+/u)
		.filter(Boolean);
const echapper = (s: string): string => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Écarts dédoublonnés, les douze premiers montrés : un échec dit lesquels et combien. */
function sansEcart(ecarts: string[], quoi: string): void {
	const uniques = [...new Set(ecarts)];
	expect(uniques.slice(0, 12), `${uniques.length} écart(s) — ${quoi}`).toEqual([]);
}

const PRONOMS = new Map<string, number>([
	['je', 0],
	["j'", 0],
	['tu', 1],
	['il', 2],
	['elle', 2],
	['on', 2],
	['nous', 3],
	['vous', 4],
	['ils', 5],
	['elles', 5],
]);
const MOTIF_PRONOM = "je|j'|tu|il|elle|on|nous|vous|ils|elles";

/** Toutes les chaînes d'une valeur (étayage : titre, règle, étapes, exemple…). */
function chainesDe(v: unknown): string[] {
	if (typeof v === 'string') return [v];
	if (Array.isArray(v)) return v.flatMap(chainesDe);
	if (v !== null && typeof v === 'object') return Object.values(v).flatMap(chainesDe);
	return [];
}
const texteEtayage = (l: LessonDef): string =>
	chainesDe(l.etayage ?? [])
		.map(net)
		.join(' ');

/* ============================================================
   Conjugaison de référence (programme CM1, l.272-281) — recalculée ici
   ============================================================ */
type Temps = 'present' | 'imparfait' | 'futur';
const TEMPS: Temps[] = ['present', 'imparfait', 'futur'];
type Groupe = 1 | 2;
const FIN_FUTUR = ['ai', 'as', 'a', 'ons', 'ez', 'ont'];
/** Marque de personne de l'imparfait, après « -ai- » ou « -i- ». */
const FIN_IMPARFAIT = ['s', 's', 't', 'ons', 'ez', 'ent'];
/** Terminaisons ajoutées à l'infinitif privé de -er / -ir. */
const TERMINAISONS: Record<Groupe, Record<Temps, string[]>> = {
	1: {
		present: ['e', 'es', 'e', 'ons', 'ez', 'ent'],
		imparfait: ['ais', 'ais', 'ait', 'ions', 'iez', 'aient'],
		futur: FIN_FUTUR.map((f) => `er${f}`),
	},
	2: {
		present: ['is', 'is', 'it', 'issons', 'issez', 'issent'],
		imparfait: ['issais', 'issais', 'issait', 'issions', 'issiez', 'issaient'],
		futur: FIN_FUTUR.map((f) => `ir${f}`),
	},
};
const SUFFIXE: Record<Groupe, string> = { 1: 'er', 2: 'ir' };
const baseDe = (inf: string): string => inf.slice(0, -2);
const formeReguliere = (inf: string, g: Groupe, t: Temps, p: number): string =>
	baseDe(inf) + TERMINAISONS[g][t][p];

/** Marque de temps (critère 9) : aucune au présent, -r- au futur, à l'imparfait -i- devant
    -ons/-ez (nous, vous) et -ai- ailleurs. */
const marqueAttendue = (t: Temps, p: number): string =>
	t === 'present' ? '' : t === 'futur' ? 'r' : p === 3 || p === 4 ? 'i' : 'ai';

/** Découpage de la convention (critère 11, A4, décision « futur ») : le radical est tout ce
    qui précède la marque de temps ; au présent il n'y a pas de marque, donc deux morceaux.
    Au 2e groupe, « iss » fait partie du radical (critère 12). */
function decoupageAttendu(inf: string, g: Groupe, t: Temps, p: number): string[] {
	const b = baseDe(inf);
	if (t === 'imparfait') return [g === 1 ? b : `${b}iss`, marqueAttendue(t, p), FIN_IMPARFAIT[p]];
	if (t === 'futur') return [g === 1 ? `${b}e` : `${b}i`, 'r', FIN_FUTUR[p]];
	if (g === 1) return [b, TERMINAISONS[1].present[p]];
	return p < 3 ? [`${b}i`, ['s', 's', 't'][p]] : [`${b}iss`, ['ons', 'ez', 'ent'][p - 3]];
}

/** Découpages notés comme A4 dans un texte : « aim- + -i- + -ons », « chant- + -ons ».
    Tiret après le radical, tirets autour de la marque de temps, tiret avant la marque de
    personne. Une notation sans tirets (« aim + i + ons ») n'en est pas un. */
const RE_DECOUPAGE = /(?<![\p{L}-])(\p{L}+)-\s*\+\s*-(\p{L}+)(?:-\s*\+\s*-(\p{L}+))?(?![\p{L}-])/gu;
function decoupages(s: string): string[][] {
	return [...net(s).matchAll(RE_DECOUPAGE)].map((m) =>
		[m[1], m[2], m[3]].filter((x): x is string => x !== undefined).map((x) => x.toLowerCase()),
	);
}

/* ---------- Lexique ---------- */
const lexique = new Map<string, Promise<Conjugaison | null>>();
function lex(inf: string): Promise<Conjugaison | null> {
	let c = lexique.get(inf);
	if (!c) {
		c = lookupConjugaison(inf, 'present');
		lexique.set(inf, c);
	}
	return c;
}

/** Verbe du lexique dont le présent est EXACTEMENT la dérivation régulière de son groupe,
    sans variante admise : écarte le 3e groupe (aller, partir), les radicaux qui varient
    (manger, lancer, appeler, lever, céder, nettoyer) et les doubles graphies (payer). */
async function regulier(inf: string, g: Groupe): Promise<boolean> {
	if (!inf.endsWith(SUFFIXE[g]) || inf.length <= 2) return false;
	const c = await lex(inf);
	if (!c) return false;
	return (
		c.formes.every((f, p) => f === formeReguliere(inf, g, 'present', p)) &&
		c.variantes.every((v) => v.length === 0)
	);
}

interface Analyse {
	inf: string;
	temps: Temps;
	personnes: number[];
}
const analyses = new Map<string, Promise<Analyse[]>>();
/** Lectures possibles d'une forme montrée : pour chaque terminaison du groupe qui la finit,
    l'infinitif qu'elle suppose, gardé s'il est régulier au lexique. Une forme juste a une
    seule lecture (verbe, temps), avec une ou deux personnes (« chante » : je ou il). */
function analyser(forme: string, g: Groupe): Promise<Analyse[]> {
	const cle = `${g}|${forme}`;
	let a = analyses.get(cle);
	if (!a) {
		a = (async () => {
			const cands: { inf: string; temps: Temps; p: number }[] = [];
			for (const temps of TEMPS)
				TERMINAISONS[g][temps].forEach((t, p) => {
					if (forme.length > t.length + 1 && forme.endsWith(t))
						cands.push({ inf: forme.slice(0, -t.length) + SUFFIXE[g], temps, p });
				});
			const ok = await Promise.all(cands.map((c) => regulier(c.inf, g)));
			const parCle = new Map<string, Analyse>();
			cands.forEach((c, i) => {
				if (!ok[i]) return;
				const k = `${c.inf}|${c.temps}`;
				const deja = parCle.get(k) ?? { inf: c.inf, temps: c.temps, personnes: [] };
				deja.personnes.push(c.p);
				parCle.set(k, deja);
			});
			return [...parCle.values()];
		})();
		analyses.set(cle, a);
	}
	return a;
}

/* ---------- Radicaux : la règle de la leçon ---------- */
const muette = (t: string): boolean => t === 'e' || t === 'es' || t === 'ent';
type Famille = '-ger' | '-cer' | '-oyer' | '-uyer' | '-eler' | '-eter' | 'e muet' | 'é';
/** Famille d'un verbe du radical qui change. « e muet » : un e suivi d'une seule consonne
    (ou consonne + r/l) avant -er, qui s'entend « è » devant une terminaison muette (lever,
    mener, sevrer) — pas « fermer », dont le e s'entend déjà « è ». */
function familleDe(inf: string): Famille | null {
	if (/ger$/.test(inf)) return '-ger';
	if (/cer$/.test(inf)) return '-cer';
	if (/oyer$/.test(inf)) return '-oyer';
	if (/uyer$/.test(inf)) return '-uyer';
	if (/eler$/.test(inf)) return '-eler';
	if (/eter$/.test(inf)) return '-eter';
	const b = baseDe(inf);
	if (/e(?:ch|gn|[bcdfgptv][rl]|[bcdfghjklmnpqrstvwxz])$/.test(b)) return 'e muet';
	if (/é[bcdfghjklmnpqrstvwxz]+$/.test(b)) return 'é';
	return null;
}

/** Forme juste refaite par la règle (critères 14 et 15). Présent et imparfait seulement. */
function attenduRadical(inf: string, temps: string, p: number): string | null {
	if (!inf.endsWith('er') || (temps !== 'present' && temps !== 'imparfait')) return null;
	const b = baseDe(inf);
	const t = TERMINAISONS[1][temps][p];
	const f = familleDe(inf);
	if (f === '-ger') return /^[aoâ]/.test(t) ? `${b}e${t}` : b + t;
	if (f === '-cer') return /^[aoâ]/.test(t) ? `${b.slice(0, -1)}ç${t}` : b + t;
	if (temps !== 'present' || !muette(t)) return b + t;
	if (f === '-oyer' || f === '-uyer') return `${b.slice(0, -1)}i${t}`;
	if (/(?:appeler|jeter)$/.test(inf)) return b + b.slice(-1) + t;
	if (f !== null) {
		const i = Math.max(b.lastIndexOf('e'), b.lastIndexOf('é'));
		return `${b.slice(0, i)}è${b.slice(i + 1)}${t}`;
	}
	return b + t;
}
/** Critère 14, lu sur la forme seule : à la jonction du radical et de la terminaison (la
    dernière lettre du radical de l'infinitif et ce qui suit — « coincez » commence par
    « co » sans rien enfreindre), « g » ou « c » nus devant a/o, ou « ge » / « ç » ailleurs. */
function jonctionFautive(inf: string, forme: string): boolean {
	const fin = forme.slice(baseDe(inf).length - 1);
	if (familleDe(inf) === '-ger') return /^g[aoâ]/.test(fin) || /^ge[eiéè]/.test(fin);
	if (familleDe(inf) === '-cer') return /^c[aoâ]/.test(fin) || /^ç[^aoâ]/.test(fin);
	return false;
}

/** Forme où le radical de l'infinitif reste tel quel (« nous mangions », « vous appelez »). */
const sansChangement = (inf: string, temps: string, p: number): boolean =>
	(temps === 'present' || temps === 'imparfait') &&
	attenduRadical(inf, temps, p) === baseDe(inf) + TERMINAISONS[1][temps][p];

/* ============================================================
   Lecture : marques (QCM)
   ============================================================ */
type Sorte = 'temps' | 'personne';
/** La sorte de question, lue hors des citations : « marque de temps » ou « personne ». */
function sorteDe(texte: string): Sorte | null {
	const t = horsCitations(texte).toLowerCase();
	const temps = /marque de temps/.test(t);
	const personne = /personne/.test(t);
	if (temps === personne) return null;
	return temps ? 'temps' : 'personne';
}

/** Étiquette de marque → la marque (« aucune » → ''), sinon `null`. */
function marqueDeLabel(label: string): string | null {
	const t = net(label).toLowerCase().replace(/[«»"]/g, '').trim();
	if (/personne/.test(t)) return null;
	if (/^(?:aucune|pas de marque)/.test(t)) return '';
	const m = /^-?(\p{L}+)-?$/u.exec(t.replace(/\s+/g, ''));
	return m ? m[1] : null;
}

const RANGS = new Map<string, number>([
	['1re', 0],
	['1ère', 0],
	['première', 0],
	['2e', 1],
	['2ème', 1],
	['deuxième', 1],
	['3e', 2],
	['3ème', 2],
	['troisième', 2],
]);
/** Étiquette de personne (« 3e personne du singulier ») → indice 0..5, sinon `null`. */
function personneDeLabel(label: string): number | null {
	const m = /^(\S+) personne du (singulier|pluriel)$/i.exec(net(label));
	const rang = m ? RANGS.get(m[1].toLowerCase()) : undefined;
	if (!m || rang === undefined) return null;
	return rang + (m[2].toLowerCase() === 'pluriel' ? 3 : 0);
}

/** La forme citée par une question (« … »), pronom séparé. Les citations qui sont des
    étiquettes (« aucune », « -ai- ») ne comptent pas. */
function formeCitee(question: string): { pronom: string | null; forme: string } | null {
	const cits = citations(question).filter(
		(c) => /\p{L}/u.test(c) && marqueDeLabel(c) !== '' && !/^-|-$/.test(c),
	);
	if (cits.length === 0) return null;
	const toks = cits[cits.length - 1].toLowerCase().replace(/'/g, "' ").split(/\s+/).filter(Boolean);
	if (toks.length >= 2 && PRONOMS.has(toks[0]))
		return { pronom: toks[0], forme: toks.slice(1).join(' ') };
	return { pronom: null, forme: toks.join(' ') };
}

/** Terminaison qui ne dit pas la personne (critère 10, point 6) : « e » seul (je/il
    chante), « ais » (je/tu chantais), « is » (je/tu finis). */
const terminaisonAmbigue = (forme: string): boolean => /(?:e|ais|is)$/.test(forme);

/** La forme s'affiche-t-elle derrière un pronom sujet dans l'un de ces textes ? */
function fuitePronom(forme: string, textes: string[]): string | null {
	const re = new RegExp(
		`(?<!\\p{L})(?:(?:je|tu|il|elle|on|nous|vous|ils|elles)\\s+|j')${echapper(forme)}(?!\\p{L})`,
		'iu',
	);
	for (const t of textes) {
		const m = re.exec(net(t));
		if (m) return m[0];
	}
	return null;
}

/** Distracteurs d'une question de personne (avis du pédagogue) : quatre étiquettes
    distinctes, toutes des personnes, dont la même personne à l'autre nombre et une autre
    personne du même nombre. */
function ecartsChoixPersonne(choix: string[], attendue: number): string[] {
	const pb: string[] = [];
	const ps = choix.map(personneDeLabel);
	if (choix.length !== 4) pb.push(`${choix.length} choix au lieu de 4`);
	if (new Set(choix.map(net)).size !== choix.length) pb.push('choix en double');
	if (ps.some((p) => p === null)) pb.push('un choix n’est pas une personne en toutes lettres');
	const autreNombre = attendue < 3 ? attendue + 3 : attendue - 3;
	if (!ps.includes(autreNombre)) pb.push('la même personne à l’autre nombre manque');
	const memeNombre = (p: number | null): boolean =>
		p !== null && p !== attendue && p < 3 === attendue < 3;
	if (!ps.some(memeNombre)) pb.push('aucune autre personne du même nombre');
	return pb;
}

interface LuMarque {
	ex: Qcm;
	sorte: Sorte | null;
	pronom: string | null;
	forme: string;
	analyse: Analyse | null;
	pb: string | null;
}

async function lireQuestionMarque(ex: Qcm, g: Groupe): Promise<LuMarque> {
	const sorte = sorteDe(ex.question);
	const cite = formeCitee(ex.question);
	const base = { ex, sorte, pronom: cite?.pronom ?? null, forme: cite?.forme ?? '' };
	const echec = (pb: string): LuMarque => ({ ...base, analyse: null, pb });
	if (sorte === null)
		return echec('la question ne nomme pas sa sorte (marque de temps / personne)');
	if (!cite) return echec('aucune forme citée « … »');
	if (/\s/.test(cite.forme)) return echec(`« ${cite.forme} » : plusieurs mots (temps composé ?)`);
	const lectures = await analyser(cite.forme, g);
	if (lectures.length === 0)
		return echec(
			`« ${cite.forme} » n'est la forme d'aucun verbe du ${g === 1 ? '1er' : '2e'} groupe régulier (lexique)`,
		);
	if (lectures.length > 1)
		return echec(`« ${cite.forme} » se lit de plusieurs façons : ${JSON.stringify(lectures)}`);
	const a = lectures[0];
	const p = cite.pronom !== null ? PRONOMS.get(cite.pronom) : undefined;
	if (p !== undefined && !a.personnes.includes(p))
		return echec(`pronom « ${cite.pronom} » incompatible avec « ${cite.forme} »`);
	return { ...base, analyse: { ...a, personnes: p !== undefined ? [p] : a.personnes }, pb: null };
}

/* ============================================================
   Lecture : radicaux (saisie)
   ============================================================ */
const NON_INFINITIFS = new Set([
	'premier',
	'dernier',
	'conjuguer',
	'hier',
	'cher',
	'hiver',
	'léger',
]);
/** L'infinitif d'un énoncé : son seul mot en -er (« manger · présent — nous @ », « nous …
    (manger, présent) ») ; à défaut, le mot qui suit « verbe » dans le texte lu. */
function infinitifDe(question: string, parle: string): string | null {
	const cands = [
		...new Set(mots(question).filter((w) => /^\p{L}{2,}er$/u.test(w) && !NON_INFINITIFS.has(w))),
	];
	if (cands.length === 1) return cands[0];
	const m = /verbe\s+«?\s*(\p{L}+er)(?!\p{L})/iu.exec(net(parle));
	return m ? m[1].toLowerCase() : null;
}
const MOTS_TEMPS: [RegExp, string][] = [
	[/(?<!\p{L})présent(?!\p{L})/iu, 'present'],
	[/(?<!\p{L})imparfait(?!\p{L})/iu, 'imparfait'],
	[/(?<!\p{L})futur(?!\p{L})/iu, 'futur'],
	[/(?<!\p{L})passé(?!\p{L})/iu, 'passe'],
];
/** Le temps demandé : le seul nom de temps de l'énoncé, à défaut celui du texte lu. */
function tempsDe(...textes: string[]): string | null {
	for (const t of textes) {
		const trouves = MOTS_TEMPS.filter(([re]) => re.test(net(t))).map(([, n]) => n);
		if (trouves.length === 1) return trouves[0];
		if (trouves.length > 1) return null;
	}
	return null;
}
/** La personne : le pronom devant le trou (« nous @ », « j'@ », « nous … »), sinon celui
    qui ouvre la réponse, sinon le seul pronom de l'énoncé. */
function personneDe(question: string, reponse: string): number | null {
	const q = lisible(question).toLowerCase();
	const m = new RegExp(`(?<!\\p{L})(${MOTIF_PRONOM})\\s*(?:@|…|_{2,})`, 'u').exec(q);
	if (m) return PRONOMS.get(m[1]) ?? null;
	const r = new RegExp(`^(${MOTIF_PRONOM})(?:\\s|(?<='))`, 'u').exec(net(reponse).toLowerCase());
	if (r) return PRONOMS.get(r[1]) ?? null;
	const ps = mots(question).filter((w) => PRONOMS.has(w));
	return ps.length === 1 ? (PRONOMS.get(ps[0]) ?? null) : null;
}
const sansPronom = (r: string): string =>
	net(r)
		.replace(new RegExp(`^(?:(?:je|tu|il|elle|on|nous|vous|ils|elles)\\s+|j')`, 'iu'), '')
		.trim();

interface LuSaisie {
	question: string;
	reponse: string;
	forme: string; // la réponse sans son pronom éventuel
	inf: string | null;
	temps: string | null;
	personne: number | null;
	attendu: string | null;
	pb: string | null;
}
function lireSaisie(question: string, reponse: string, parle: string): LuSaisie {
	const inf = infinitifDe(question, parle);
	const temps = tempsDe(question, parle);
	const personne = personneDe(question, reponse);
	const forme = sansPronom(reponse);
	const attendu =
		inf !== null && temps !== null && personne !== null
			? attenduRadical(inf, temps, personne)
			: null;
	const pb =
		inf === null
			? 'infinitif introuvable dans l’énoncé'
			: temps === null
				? 'temps introuvable (ou plusieurs)'
				: personne === null
					? 'personne introuvable'
					: null;
	return { question, reponse, forme, inf, temps, personne, attendu, pb };
}

interface LuRadical extends LuSaisie {
	ex: Saisie;
	correction: string; // texte général
	corrections: string; // général + ciblés
}

/* ============================================================
   Tirages
   ============================================================ */
const tirages = new Map<string, Exercise[]>();
/** Grand tirage CM1 d'une leçon, déterministe (graine fixe), mis en cache. */
function tirage(id: string): Exercise[] {
	const deja = tirages.get(id);
	if (deja) return deja;
	const l = lecon(id);
	expect(l.levels, `${id} n'est pas ouverte au CM1`).toContain('cm1');
	const exs = withSeed(GRAINE, () =>
		modesDe(l).flatMap((mode) =>
			Array.from({ length: N }, () => l.exerciseType.generate({ level: 'cm1', mode })),
		),
	);
	tirages.set(id, exs);
	return exs;
}
/** Premier item de fiche/bilan (graines 1, 2, 3…) qui vérifie `pred`, ou `undefined`. */
function premierItem(id: string, pred: (it: Item) => boolean, max = 4000): Item | undefined {
	const l = lecon(id);
	for (const mode of modesDe(l))
		for (let g = 1; g <= max; g++) {
			const it = withSeed(g, () => genLessonItem(l, 'cm1', mode));
			if (pred(it)) return it;
		}
	return undefined;
}

/** Items de fiche/bilan, une graine par item. */
function itemsDe(id: string): Item[] {
	const l = lecon(id);
	return modesDe(l).flatMap((mode) =>
		Array.from({ length: N_ITEMS }, (_, i) => withSeed(i + 1, () => genLessonItem(l, 'cm1', mode))),
	);
}

const lecturesMarques = new Map<string, Promise<LuMarque[]>>();
function lireMarques(id: string, g: Groupe): Promise<LuMarque[]> {
	let p = lecturesMarques.get(id);
	if (!p) {
		p = (async () => {
			const exs = tirage(id);
			const autres = exs.filter((e) => e.type !== 'qcm');
			expect(autres.length, `${id} : ${autres.length} exercice(s) qui ne sont pas des QCM`).toBe(0);
			const qcms = exs.filter((e): e is Qcm => e.type === 'qcm');
			return Promise.all(qcms.map((ex) => lireQuestionMarque(ex, g)));
		})();
		lecturesMarques.set(id, p);
	}
	return p;
}
/** Les questions lues, analyse comprise ; au moins la moitié du tirage, sinon le test qui
    s'en sert n'éprouverait rien. */
async function lusMarques(id: string, g: Groupe): Promise<(LuMarque & { analyse: Analyse })[]> {
	const lus = await lireMarques(id, g);
	const ok = lus.filter((l): l is LuMarque & { analyse: Analyse } => l.analyse !== null);
	expect(ok.length, `${id} : trop peu d'items lisibles pour juger`).toBeGreaterThan(lus.length / 2);
	return ok;
}

const lecturesRadicaux = new Map<string, LuRadical[]>();
function lireRadicaux(id: string): LuRadical[] {
	const deja = lecturesRadicaux.get(id);
	if (deja) return deja;
	const exs = tirage(id);
	const autres = exs.filter((e) => e.type !== 'text');
	expect(autres.length, `${id} : ${autres.length} exercice(s) qui ne sont pas des saisies`).toBe(0);
	const lus = exs
		.filter((e): e is Saisie => e.type === 'text')
		.map((ex) => ({
			...lireSaisie(ex.question, ex.answer, ex.parle ?? ''),
			ex,
			correction: ex.correction?.generale ?? '',
			corrections: [
				ex.correction?.generale ?? '',
				...(ex.correction?.ciblees ?? []).map((c) => c.texte),
			].join(' '),
		}));
	lecturesRadicaux.set(id, lus);
	return lus;
}
/** Saisies lues (infinitif, temps, personne trouvés) ; au moins la moitié du tirage. */
function lusRadicaux(id: string): (LuRadical & { inf: string; temps: string; personne: number })[] {
	const ok = lireRadicaux(id).filter(
		(l): l is LuRadical & { inf: string; temps: string; personne: number } => l.pb === null,
	);
	expect(ok.length, `${id} : trop peu d'items lisibles pour juger`).toBeGreaterThan(N / 2);
	return ok;
}

const part = (n: number, total: number): number => (total === 0 ? 0 : n / total);

/* Champs d'un item qui ne s'impriment pas comme énoncé : la réponse (corrigé), les
   propositions, le texte lu, la mécanique, la correction rédigée (après coup). */
const NON_IMPRIMES = new Set([
	'answer',
	'answers',
	'choices',
	'choicesView',
	'parle',
	'_lesson',
	'kind',
	'correction',
]);
function texteImprimable(item: Item): string {
	return Object.entries(item)
		.filter(([k, v]) => !NON_IMPRIMES.has(k) && typeof v === 'string')
		.map(([, v]) => String(v))
		.join(' ');
}

/** Formes qu'un étayage cite : mots entre « », mot qui suit un pronom sujet, forme
    recomposée d'un découpage, chaîne d'un seul mot (données d'un exemple moteur). */
function formesCiteesParEtayage(etayage: unknown): string[] {
	const res = new Set<string>();
	for (const s of chainesDe(etayage)) {
		const t = net(s);
		for (const c of citations(t)) for (const w of mots(c)) res.add(w);
		const ws = mots(t);
		ws.forEach((w, i) => {
			if (i > 0 && PRONOMS.has(ws[i - 1])) res.add(w);
		});
		for (const d of decoupages(t)) res.add(d.join(''));
		if (t !== '' && !/\s/.test(t)) res.add(t.toLowerCase());
	}
	return [...res];
}

/** Un radical de geste d'écran DANS l'infinitif (« écouter », « appuyer ») : la forme
    conjuguée s'afficherait et s'imprimerait comme une consigne. */
const VARIANTES_GESTES = Object.values(RADICAUX_GESTES).flat();
const gesteDans = (inf: string): string | null =>
	VARIANTES_GESTES.find((v) => inf.includes(v)) ?? null;

/* ============================================================
   Critère 1 — catalogue
   ============================================================ */
describe('#759 critère 1 : cinq leçons CM1 au catalogue de conjugaison', () => {
	it('critère 1 : les cinq ids figurent au catalogue CM1 de fr-conjugaison', () => {
		const cm1 = getLessonsByCategory('fr-conjugaison', 'cm1').map((l) => l.id);
		expect(
			IDS.filter((id) => !cm1.includes(id)),
			'absentes du catalogue CM1',
		).toEqual([]);
	});

	it('critère 1 : aucune des cinq n’est proposée au CE2', () => {
		// Existence d'abord : sans elle, ce critère négatif serait vert à vide.
		for (const id of IDS) lecon(id);
		const ce2 = getLessonsByCategory('fr-conjugaison', 'ce2').map((l) => l.id);
		expect(IDS.filter((id) => ce2.includes(id))).toEqual([]);
	});

	for (const id of IDS)
		it(`critère 1 : ${id} — libellé « ${LIBELLES[id]} », CM1 seul, rubrique « ${RUBRIQUES[id]} »`, () => {
			const l = lecon(id);
			expect(net(l.labelNiveau?.cm1 ?? l.label)).toBe(LIBELLES[id]);
			expect(l.subject).toBe('francais');
			expect(l.category).toBe('fr-conjugaison');
			expect(l.levels).toEqual(['cm1']);
			expect(l.rubrique).toBe(RUBRIQUES[id]);
		});

	for (const id of MARQUES)
		it(`critère 1 : ${id} — hors sprint, un seul mode, QCM`, () => {
			const l = lecon(id);
			expect(l.excludeFromSprint, 'sprint exclu (décisions)').toBe(true);
			expect(estEligibleSprintHorsNiveau(l)).toBe(false);
			expect(l.exerciseType.modes?.length ?? 1, 'un seul mode').toBe(1);
			const ex = withSeed(1, () => l.exerciseType.generate({ level: 'cm1', mode: modesDe(l)[0] }));
			expect(ex.type).toBe('qcm');
		});

	for (const id of RADICAUX)
		it(`critère 1 : ${id} — éligible au sprint, saisie seule`, () => {
			const l = lecon(id);
			expect(estEligibleSprintHorsNiveau(l), 'sprint éligible (décisions)').toBe(true);
			expect(l.exerciseType.modes?.length ?? 1, 'un seul mode').toBe(1);
			expect(modesDe(l)[0], 'aucun mode QCM').not.toBe('qcm');
			const ex = withSeed(1, () => l.exerciseType.generate({ level: 'cm1', mode: modesDe(l)[0] }));
			expect(ex.type).toBe('text');
		});

	it('critère 1 : ordre pédagogique CM1 — après « fr-lettre-g » : -ger/-cer, marques 1er groupe, -oyer/-uyer, « è » ; marques 2e groupe après les homonymes et après le 1er palier (critère 12)', () => {
		const ordre = ORDRE_LECONS.francais.cm1 ?? [];
		const rang = (id: string): number => ordre.indexOf(id);
		expect(
			IDS.filter((id) => rang(id) < 0),
			'absentes de l’ordre CM1',
		).toEqual([]);
		expect(rang('fr-lettre-g')).toBeLessThan(rang(GER_CER));
		expect(rang(GER_CER)).toBeLessThan(rang(MARQUES_1));
		expect(rang(MARQUES_1)).toBeLessThan(rang(OYER_UYER));
		expect(rang(OYER_UYER)).toBeLessThan(rang(E_OUVERT));
		expect(rang('fr-vocab-homonymes-cm1')).toBeLessThan(rang(MARQUES_2));
		expect(rang(MARQUES_1), 'second palier proposé après le premier').toBeLessThan(rang(MARQUES_2));
	});
});

/* ============================================================
   Critères 2 et 3 — partie logique
   ============================================================ */
describe('#759 critères 2 et 3 : items exploitables, fiche faisable sur papier', () => {
	for (const id of IDS)
		it(`critère 2 : ${id} — chaque tirage a un énoncé et une réponse ; pour un QCM, la réponse est parmi les choix`, () => {
			const l = lecon(id);
			const ecarts: string[] = [];
			for (const mode of modesDe(l))
				for (let g = 1; g <= 60; g++) {
					const ex = withSeed(g, () => l.exerciseType.generate({ level: 'cm1', mode }));
					const question = 'question' in ex ? String(ex.question) : '';
					const reponse = 'answer' in ex ? String(ex.answer) : '';
					if (net(question) === '') ecarts.push(`graine ${g} : énoncé vide`);
					if (net(reponse) === '') ecarts.push(`graine ${g} : réponse vide`);
					if (ex.type === 'qcm' && !ex.choices.includes(ex.answer))
						ecarts.push(`graine ${g} : réponse hors des choix`);
					const item = withSeed(g, () => genLessonItem(l, 'cm1', mode));
					if (net(item.text) === '') ecarts.push(`graine ${g} : item de fiche sans énoncé`);
					if (String(item.answer).trim() === '') ecarts.push(`graine ${g} : item sans réponse`);
					if (item.choices && !item.choices.includes(String(item.answer)))
						ecarts.push(`graine ${g} : item dont la réponse n'est pas parmi les cases`);
				}
			sansEcart(ecarts, id);
		});

	for (const id of IDS)
		it(`critère 3 : ${id} — la consigne de fiche existe ; ni elle ni un item imprimé ne demandent un geste d’écran`, () => {
			const c = net(consignePourNiveau(lecon(id).exerciseType, 'cm1') ?? '');
			expect(c, 'consigne de fiche').not.toBe('');
			expect(premierGeste(c), `geste dans « ${c} »`).toBeNull();
			const gestes = itemsDe(id)
				.map((it) => [premierGeste(net(texteImprimable(it))), net(it.text)] as const)
				.filter(([g]) => g !== null)
				.map(([g, t]) => `« ${g} » dans « ${t} »`);
			sansEcart(gestes, `${id} : geste d'écran dans un item imprimé`);
		});

	/* La sorte de question change d'un item à l'autre et la consigne de fiche est commune :
	   sur papier (et dans le journal), seul l'énoncé de l'item dit quoi chercher. */
	for (const id of MARQUES)
		it(`critère 3 : ${id} — l’item imprimé nomme sa sorte de question, celle de sa réponse`, () => {
			const ecarts: string[] = [];
			for (const item of itemsDe(id)) {
				const sorte = sorteDe(texteImprimable(item));
				const reponse = String(item.answer);
				const attendue =
					personneDeLabel(reponse) !== null
						? 'personne'
						: marqueDeLabel(reponse) !== null
							? 'temps'
							: null;
				if (sorte === null || sorte !== attendue)
					ecarts.push(
						`« ${net(item.text)} » : demande ${sorte ?? 'rien'}, réponse « ${reponse} » (${attendue ?? '?'})`,
					);
			}
			sansEcart(ecarts, `${id} : sorte absente ou fausse sur la fiche`);
		});

	/* Une saisie de radical sans infinitif, sans temps ou sans personne n'est pas faisable
	   sur papier ; et le corrigé doit être la forme juste. */
	for (const id of RADICAUX)
		it(`critère 3 : ${id} — l’item imprimé donne l’infinitif, le temps et la personne ; le corrigé est la forme juste`, () => {
			const ecarts: string[] = [];
			for (const item of itemsDe(id)) {
				const lu = lireSaisie(item.text, String(item.answer), item.parle ?? '');
				if (lu.pb) ecarts.push(`${lu.pb} : « ${net(item.text)} »`);
				else if (lu.forme !== lu.attendu)
					ecarts.push(`« ${net(item.text)} » : corrigé « ${lu.forme} », attendu « ${lu.attendu} »`);
			}
			sansEcart(ecarts, id);
		});
});

/* ============================================================
   Critères 9 à 11 — les marques, aux deux paliers
   ============================================================ */
const PALIERS: [string, Groupe][] = [
	[MARQUES_1, 1],
	[MARQUES_2, 2],
];

describe('#759 critères 9 à 11 : marques de temps et de personne (les deux paliers)', () => {
	for (const [id, g] of PALIERS) {
		const P = g === 1 ? 'palier 1' : 'palier 2';
		const groupe = g === 1 ? '1er' : '2e';

		it(`critère ${g === 1 ? 19 : 12} (${P}) : toute forme montrée est d’un verbe du ${groupe} groupe régulier, citée « … », d’un seul mot ; chaque question nomme sa sorte`, async () => {
			const lus = await lireMarques(id, g);
			sansEcart(
				lus.filter((l) => l.pb !== null).map((l) => `${l.pb} — « ${net(l.ex.question)} »`),
				`${id} : items illisibles`,
			);
		});

		it(`critère 9 (${P}) : deux sortes de questions, marque de temps et personne, chacune au moins un quart des tirages`, async () => {
			const lus = await lireMarques(id, g);
			const temps = lus.filter((l) => l.sorte === 'temps').length;
			const personne = lus.filter((l) => l.sorte === 'personne').length;
			expect(
				part(temps, lus.length),
				'part des questions de marque de temps',
			).toBeGreaterThanOrEqual(0.25);
			expect(part(personne, lus.length), 'part des questions de personne').toBeGreaterThanOrEqual(
				0.25,
			);
		});

		it(`critère 9 (${P}) : la marque attendue — présent : aucune ; imparfait : -ai- (je, tu, il, ils) ou -i- (nous, vous) ; futur : -r-`, async () => {
			const ecarts: string[] = [];
			for (const l of await lusMarques(id, g)) {
				if (l.sorte !== 'temps') continue;
				const attendue = marqueAttendue(l.analyse.temps, l.analyse.personnes[0]);
				const recue = marqueDeLabel(l.ex.answer);
				if (recue !== attendue)
					ecarts.push(
						`« ${l.forme} » (${l.analyse.temps}) : réponse « ${l.ex.answer} », attendu « ${attendue === '' ? 'aucune' : `-${attendue}-`} »`,
					);
			}
			sansEcart(ecarts, `${id} : marque de temps attendue`);
		});

		it(`critère 9 (${P}) : les trois temps et les quatre réponses (aucune, -ai-, -i-, -r-) sont tirés`, async () => {
			const lus = (await lusMarques(id, g)).filter((l) => l.sorte === 'temps');
			expect([...new Set(lus.map((l) => l.analyse.temps))].sort()).toEqual([...TEMPS].sort());
			expect([...new Set(lus.map((l) => marqueDeLabel(l.ex.answer)))].sort()).toEqual(
				['', 'ai', 'i', 'r'].sort(),
			);
		});

		it(`critère 9 (${P}) : choix distincts, une seule étiquette juste`, async () => {
			const ecarts: string[] = [];
			for (const l of await lusMarques(id, g)) {
				const { choices } = l.ex;
				if (new Set(choices.map(net)).size !== choices.length)
					ecarts.push(`choix en double : ${choices.join(' | ')}`);
				// Une forme de personne ambiguë est jugée par le test de l'ambiguïté.
				if (l.sorte === 'personne' && l.analyse.personnes.length !== 1) continue;
				const attendue =
					l.sorte === 'temps'
						? marqueAttendue(l.analyse.temps, l.analyse.personnes[0])
						: l.analyse.personnes[0];
				const justes = choices.filter((c) =>
					l.sorte === 'temps' ? marqueDeLabel(c) === attendue : personneDeLabel(c) === attendue,
				);
				if (justes.length !== 1)
					ecarts.push(
						`« ${l.forme} » : ${justes.length} choix justes parmi ${choices.join(' | ')}`,
					);
			}
			sansEcart(ecarts, id);
		});

		it(`critère 10 (${P}) : question de personne — la forme s’affiche sans sujet, ni à l’écran, ni dans le texte lu, ni dans la consigne`, async () => {
			const ecarts: string[] = [];
			for (const l of await lusMarques(id, g)) {
				if (l.sorte !== 'personne') continue;
				if (l.pronom !== null)
					ecarts.push(`forme citée avec son sujet : « ${l.pronom} ${l.forme} »`);
				const fuite = fuitePronom(l.forme, [l.ex.question, l.ex.parle ?? '', l.ex.consigne ?? '']);
				if (fuite) ecarts.push(`« ${fuite} » dans « ${net(l.ex.question)} » ou son texte lu`);
			}
			sansEcart(ecarts, `${id} : le sujet donne la personne`);
		});

		it(`critère 10 (${P}) : terminaisons sans ambiguïté seulement — ni « e » seul, ni « ais », ni « is » ; une seule personne possible`, async () => {
			const ecarts: string[] = [];
			for (const l of await lusMarques(id, g)) {
				if (l.sorte !== 'personne') continue;
				if (terminaisonAmbigue(l.forme)) ecarts.push(`terminaison ambiguë : « ${l.forme} »`);
				if (l.analyse.personnes.length !== 1)
					ecarts.push(`« ${l.forme} » vaut ${l.analyse.personnes.length} personnes`);
			}
			sansEcart(ecarts, id);
		});

		it(`critère 10 (${P}) : la personne attendue est celle de la terminaison ; chaque étiquette est une personne en toutes lettres, jamais un pronom`, async () => {
			const ecarts: string[] = [];
			const RE_PRONOM = new RegExp(`(?<!\\p{L})(?:${MOTIF_PRONOM})(?!\\p{L})`, 'iu');
			for (const l of await lusMarques(id, g)) {
				if (l.sorte !== 'personne') continue;
				const recue = personneDeLabel(l.ex.answer);
				if (l.analyse.personnes.length === 1 && recue !== l.analyse.personnes[0])
					ecarts.push(`« ${l.forme} » : réponse « ${l.ex.answer} »`);
				for (const c of l.ex.choices) {
					if (personneDeLabel(c) === null)
						ecarts.push(`étiquette qui n'est pas une personne : « ${c} »`);
					if (RE_PRONOM.test(net(c))) ecarts.push(`pronom dans l'étiquette « ${c} »`);
				}
			}
			sansEcart(ecarts, id);
		});

		it(`critère 10 (${P}) : quatre étiquettes distinctes, dont la même personne à l’autre nombre et une autre personne du même nombre`, async () => {
			const ecarts: string[] = [];
			for (const l of await lusMarques(id, g)) {
				if (l.sorte !== 'personne' || l.analyse.personnes.length !== 1) continue;
				for (const pb of ecartsChoixPersonne(l.ex.choices, l.analyse.personnes[0]))
					ecarts.push(`${pb} : ${l.ex.choices.join(' | ')}`);
			}
			sansEcart(ecarts, `${id} : distracteurs de personne`);
		});

		it(`critère 10 (${P}) : les six personnes sont demandées`, async () => {
			const lus = (await lusMarques(id, g)).filter((l) => l.sorte === 'personne');
			expect([...new Set(lus.map((l) => personneDeLabel(l.ex.answer)))].sort()).toEqual([
				0, 1, 2, 3, 4, 5,
			]);
		});

		it(`critère 11 (${P}) : chaque explication découpe la forme selon la convention (radical- + -marque- + -personne), la concaténation redonne la forme`, async () => {
			const ecarts: string[] = [];
			for (const l of await lusMarques(id, g)) {
				const { inf, temps, personnes } = l.analyse;
				const attendu = decoupageAttendu(inf, g, temps, personnes[0]);
				const duMot = decoupages(l.ex.explication ?? '').filter((d) => d.join('') === l.forme);
				if (duMot.length === 0)
					ecarts.push(
						`« ${l.forme} » : aucun découpage noté « ${attendu[0]}- + … » dans « ${net(l.ex.explication ?? '')} »`,
					);
				else if (!duMot.some((d) => d.join('|') === attendu.join('|')))
					ecarts.push(
						`« ${l.forme} » : découpé ${duMot.map((d) => d.join(' + ')).join(' ; ')}, attendu ${attendu.join(' + ')}`,
					);
			}
			sansEcart(ecarts, `${id} : découpage des explications`);
		});

		it(`critère 11 (${P}) : l’étayage énonce la convention — radical, marque de temps, marque de personne — avec un exemple en trois morceaux qui n’est jamais une forme montrée`, async () => {
			const l = lecon(id);
			const t = texteEtayage(l).toLowerCase();
			for (const terme of ['radical', 'marque de temps', 'marque de personne'])
				expect(t, `l'étayage nomme « ${terme} »`).toContain(terme);
			const exemples = decoupages(t).filter((d) => d.length === 3);
			expect(exemples.length, 'un exemple découpé en trois morceaux (A4)').toBeGreaterThan(0);
			const montrees = new Set((await lireMarques(id, g)).map((x) => x.forme));
			expect(
				exemples.map((d) => d.join('')).filter((f) => montrees.has(f)),
				'exemple de l’étayage tiré par la leçon',
			).toEqual([]);
		});
	}
});

/* Décision « futur » : le radical est tout ce qui précède « -r- » (chante- + -r- + -ons), et
   « -er- » sert de distracteur. Sans lui, la convention n'est jamais mise à l'épreuve : on
   répondrait « -r- » en reconnaissant le futur, sans regarder où finit le radical. */
describe('#759 décision « futur » : « -er- » proposé, « -r- » attendu', () => {
	it('décision « futur » (palier 1) : toute question de marque sur une forme au futur propose « -er- », et c’est « -r- » qui est juste', async () => {
		const l = lecon(MARQUES_1);
		const futurs = (await lusMarques(MARQUES_1, 1)).filter(
			(x) => x.sorte === 'temps' && x.analyse.temps === 'futur',
		);
		expect(futurs.length).toBeGreaterThan(0);
		const ecarts: string[] = [];
		for (const x of futurs) {
			const er = x.ex.choices.find((c) => marqueDeLabel(c) === 'er');
			if (er === undefined)
				ecarts.push(`« -er- » absent pour « ${x.forme} » : ${x.ex.choices.join(' | ')}`);
			else if (l.exerciseType.check(x.ex, er)) ecarts.push(`« ${er} » accepté pour « ${x.forme} »`);
		}
		sansEcart(ecarts, MARQUES_1);
	});
});

/* ============================================================
   Critère 19 — ce qui ne doit pas arriver aux marques
   ============================================================ */
const IRREGULIERS = new Set([
	'être',
	'avoir',
	'aller',
	'faire',
	'dire',
	'pouvoir',
	'vouloir',
	'venir',
	'voir',
	'prendre',
	'naître',
	'envoyer',
]);

describe('#759 critère 19 : marques — ni 3e groupe, ni passé composé, ni « quel temps ? »', () => {
	it('critère 19 : palier 1 — aucun infinitif en -ir, -cer, -ger, -yer, -eler, -eter, ni à e muet ou é devant la dernière consonne ; aucun auxiliaire ni verbe irrégulier', async () => {
		const infs = [...new Set((await lusMarques(MARQUES_1, 1)).map((l) => l.analyse.inf))];
		expect(infs.filter((i) => /ir$|cer$|ger$|yer$|eler$|eter$/.test(i))).toEqual([]);
		expect(infs.filter((i) => familleDe(i) === 'e muet' || familleDe(i) === 'é')).toEqual([]);
		expect(infs.filter((i) => IRREGULIERS.has(i))).toEqual([]);
	});

	it('critère 19 : palier 2 — aucun auxiliaire ni verbe irrégulier ; aucun -er', async () => {
		const infs = [...new Set((await lusMarques(MARQUES_2, 2)).map((l) => l.analyse.inf))];
		expect(infs.filter((i) => IRREGULIERS.has(i) || i.endsWith('er'))).toEqual([]);
	});

	for (const [id, g] of PALIERS)
		it(`critère 19 : ${id} — aucun passé composé (forme d’un seul mot, sans participe ni auxiliaire)`, async () => {
			const ecarts = (await lireMarques(id, g))
				.filter((l) => /\s/.test(l.forme) || /(?:é|ée|és|ées)$/.test(l.forme))
				.map((l) => `« ${l.forme} »`);
			sansEcart(ecarts, id);
		});

	for (const id of MARQUES)
		it(`critère 19 : ${id} — aucune question « quel temps ? », aucune étiquette qui ne serait qu’un nom de temps`, () => {
			const ecarts: string[] = [];
			const NOM_TEMPS = /^(?:le |l')?(?:présent|imparfait|futur(?: simple)?|passé(?: composé)?)$/i;
			for (const ex of tirage(id)) {
				if (ex.type !== 'qcm') continue;
				if (/quel temps/i.test(net(ex.question))) ecarts.push(`« ${net(ex.question)} »`);
				for (const c of ex.choices) if (NOM_TEMPS.test(net(c))) ecarts.push(`étiquette « ${c} »`);
			}
			sansEcart(ecarts, id);
		});
});

/* ============================================================
   Critères 12 et 13 — second palier
   ============================================================ */
describe('#759 critères 12 et 13 : second palier — « iss » fait partie du radical', () => {
	it('critère 12 : radical en « iss » au présent pluriel et à l’imparfait, en « i » au présent singulier et au futur (découpage des explications)', async () => {
		const ecarts: string[] = [];
		for (const l of await lusMarques(MARQUES_2, 2)) {
			const { temps, personnes } = l.analyse;
			const long = temps === 'imparfait' || (temps === 'present' && personnes[0] >= 3);
			const d = decoupages(l.ex.explication ?? '').find((x) => x.join('') === l.forme);
			if (!d) {
				ecarts.push(`« ${l.forme} » : pas de découpage dans l'explication`);
				continue;
			}
			const radical = d[0];
			if (long ? !radical.endsWith('iss') : radical.endsWith('iss') || !radical.endsWith('i'))
				ecarts.push(`« ${l.forme} » (${temps}) : radical « ${radical}- »`);
			if (d.length === 3 && !['ai', 'i', 'r'].includes(d[1]))
				ecarts.push(`« ${l.forme} » : marque de temps « -${d[1]}- »`);
		}
		sansEcart(ecarts, MARQUES_2);
	});

	/* Relecture du 31/12 : « -iss- » proposé sur « il choisit » ou « nous choisirons » s'élimine
	   sans réfléchir. Le critère 13 tient toujours (le piège, quand il est proposé, est
	   refusé) ; seule la lecture « dans toute question » tombe. Où il est proposé : table des
	   distracteurs, fin de fichier. */
	it('critère 13 : « -iss- » et « -issi- », proposés là où le radical finit par « iss », sont refusés', async () => {
		const l = lecon(MARQUES_2);
		const ecarts: string[] = [];
		const lus = (await lusMarques(MARQUES_2, 2)).filter((x) => x.sorte === 'temps');
		expect(lus.length).toBeGreaterThan(0);
		const proposes = new Map<string, number>([
			['iss', 0],
			['issi', 0],
		]);
		for (const x of lus) {
			for (const piege of proposes.keys()) {
				const choix = x.ex.choices.find((c) => marqueDeLabel(c) === piege);
				if (choix === undefined) continue;
				proposes.set(piege, (proposes.get(piege) ?? 0) + 1);
				if (l.exerciseType.check(x.ex, choix))
					ecarts.push(`« ${choix} » accepté pour « ${x.forme} »`);
			}
			if (!l.exerciseType.check(x.ex, x.ex.answer))
				ecarts.push(`réponse stockée refusée : « ${x.ex.answer} »`);
		}
		for (const [piege, n] of proposes)
			if (n === 0) ecarts.push(`« -${piege}- » n'est jamais proposé`);
		sansEcart(ecarts, MARQUES_2);
	});

	it('critère 13 : l’explication d’une question de marque nomme le radical (« finiss- », « fini- »)', async () => {
		const ecarts: string[] = [];
		for (const x of await lusMarques(MARQUES_2, 2)) {
			if (x.sorte !== 'temps') continue;
			const { inf, temps, personnes } = x.analyse;
			const radical = decoupageAttendu(inf, 2, temps, personnes[0])[0];
			if (
				!net(x.ex.explication ?? '')
					.toLowerCase()
					.includes(`${radical}-`)
			)
				ecarts.push(
					`« ${x.forme} » : « ${radical}- » absent de « ${net(x.ex.explication ?? '')} »`,
				);
		}
		sansEcart(ecarts, MARQUES_2);
	});

	it('critère 12 : l’étayage dit que « iss » fait partie du radical', () => {
		const t = texteEtayage(lecon(MARQUES_2)).toLowerCase();
		const phrases = t.split(/[.:;]\s/);
		expect(
			phrases.some((p) => /iss/.test(p) && /radical/.test(p)),
			`aucune phrase de l'étayage ne relie « iss » et « radical » : « ${t} »`,
		).toBe(true);
	});
});

/* ============================================================
   Critères 14 et 15 — le radical qui change (saisie)
   ============================================================ */
const FAMILLES_ATTENDUES: Record<string, Famille[]> = {
	[GER_CER]: ['-ger', '-cer'],
	[OYER_UYER]: ['-oyer', '-uyer'],
	[E_OUVERT]: ['-eler', '-eter', 'e muet', 'é'],
};
const TEMPS_ATTENDUS: Record<string, string[]> = {
	[GER_CER]: ['imparfait', 'present'],
	[OYER_UYER]: ['present'],
	[E_OUVERT]: ['present'],
};

describe('#759 critères 14 et 15 : écrire la forme où le radical change', () => {
	for (const id of RADICAUX) {
		it(`critères 14-15 : ${id} — chaque énoncé donne l’infinitif, le temps et la personne`, () => {
			sansEcart(
				lireRadicaux(id)
					.filter((l) => l.pb !== null)
					.map((l) => `${l.pb} : « ${net(l.question)} »`),
				id,
			);
		});

		it(`critères 14-15 : ${id} — familles ${FAMILLES_ATTENDUES[id].join(', ')}, toutes présentes, aucune autre`, () => {
			const lus = lusRadicaux(id);
			const hors = lus
				.filter((l) => {
					const f = familleDe(l.inf);
					return f === null || !FAMILLES_ATTENDUES[id].includes(f);
				})
				.map((l) => l.inf);
			sansEcart(hors, `${id} : verbe hors des familles de la leçon`);
			expect([...new Set(lus.map((l) => familleDe(l.inf)))].sort()).toEqual(
				[...FAMILLES_ATTENDUES[id]].sort(),
			);
		});

		it(`critères 14-15 : ${id} — temps : ${TEMPS_ATTENDUS[id].join(' et ')}`, () => {
			expect([...new Set(lusRadicaux(id).map((l) => l.temps))].sort()).toEqual(TEMPS_ATTENDUS[id]);
		});

		it(`critères 14-15 : ${id} — chaque réponse est la forme juste, refaite par la règle de la leçon`, () => {
			sansEcart(
				lusRadicaux(id)
					.filter((l) => l.forme !== l.attendu)
					.map(
						(l) =>
							`${l.inf} (${l.temps}, ${l.personne}) : « ${l.forme} », attendu « ${l.attendu} »`,
					),
				id,
			);
		});

		it(`précision 7 du 31/12 : ${id} — environ un tiers de formes sans changement (entre un quart et la moitié)`, () => {
			const lus = lusRadicaux(id);
			const sans = lus.filter((l) => sansChangement(l.inf, l.temps, l.personne)).length;
			const p = part(sans, lus.length);
			expect(p, `part des formes sans changement : ${p.toFixed(3)}`).toBeGreaterThanOrEqual(0.25);
			expect(p, `part des formes sans changement : ${p.toFixed(3)}`).toBeLessThanOrEqual(0.5);
		});
	}

	it('critère 14 : « ge » seulement devant a ou o, « ç » seulement devant a ou o, jamais « g » ni « c » nus devant a ou o', () => {
		const ecarts: string[] = [];
		for (const l of lusRadicaux(GER_CER)) {
			if (jonctionFautive(l.inf, l.forme)) ecarts.push(`« ${l.forme} » (${l.inf})`);
		}
		sansEcart(ecarts, GER_CER);
	});

	it('critère 14 : « nous mangeons », « je mangeais », « nous lançons », « il lançait » (ou leurs pareils de la banque) sont tirés', () => {
		const lus = lusRadicaux(GER_CER);
		const tire = (fam: Famille, temps: string, ps: number[]): boolean =>
			lus.some((l) => familleDe(l.inf) === fam && l.temps === temps && ps.includes(l.personne));
		expect(tire('-ger', 'present', [3]), '-ger, présent, nous').toBe(true);
		expect(tire('-ger', 'imparfait', [0, 1, 2, 5]), '-ger, imparfait, je/tu/il/ils').toBe(true);
		expect(tire('-cer', 'present', [3]), '-cer, présent, nous').toBe(true);
		expect(tire('-cer', 'imparfait', [0, 1, 2, 5]), '-cer, imparfait, je/tu/il/ils').toBe(true);
	});

	it('critère 15 : « je nettoie », « il essuie » (ou leurs pareils) sont tirés — y devenu i devant une terminaison muette, pour -oyer et pour -uyer', () => {
		const lus = lusRadicaux(OYER_UYER);
		const familles: Famille[] = ['-oyer', '-uyer'];
		for (const fam of familles)
			expect(
				lus.some((l) => familleDe(l.inf) === fam && /i(?:e|es|ent)$/.test(l.forme)),
				fam,
			).toBe(true);
	});

	it('critère 15 : « j’appelle », « je jette », « je lève », « je cède » (ou leurs pareils) sont tirés', () => {
		const lus = lusRadicaux(E_OUVERT);
		const tire = (pred: (l: (typeof lus)[number]) => boolean): boolean => lus.some(pred);
		expect(
			tire((l) => familleDe(l.inf) === '-eler' && l.forme.includes('ll')),
			'-eler doublé',
		).toBe(true);
		expect(
			tire((l) => familleDe(l.inf) === '-eter' && l.forme.includes('tt')),
			'-eter doublé',
		).toBe(true);
		expect(
			tire((l) => familleDe(l.inf) === 'e muet' && l.forme.includes('è')),
			'e muet → è',
		).toBe(true);
		expect(
			tire((l) => familleDe(l.inf) === 'é' && l.forme.includes('è')),
			'é → è',
		).toBe(true);
	});
});

/* ============================================================
   Critère 16 — les fautes visées sont refusées, la correction montre la forme juste
   ============================================================ */
interface Faute {
	id: string;
	nom: string;
	cible: (l: LuSaisie) => boolean;
	prefere: (l: LuSaisie) => boolean;
	fauter: (reponse: string) => string;
}
const FAUTES: Faute[] = [
	{
		id: GER_CER,
		nom: '« nous mangons »',
		cible: (l) => familleDe(l.inf ?? '') === '-ger' && l.temps === 'present' && l.personne === 3,
		prefere: (l) => l.inf === 'manger',
		fauter: (r) => r.replace(/geons$/, 'gons'),
	},
	{
		id: GER_CER,
		nom: '« nous lancons »',
		cible: (l) => familleDe(l.inf ?? '') === '-cer' && l.temps === 'present' && l.personne === 3,
		prefere: (l) => l.inf === 'lancer',
		fauter: (r) => r.replace(/çons$/, 'cons'),
	},
	{
		id: GER_CER,
		nom: '« nous mangeions » (le e mis partout)',
		cible: (l) =>
			familleDe(l.inf ?? '') === '-ger' &&
			l.temps === 'imparfait' &&
			(l.personne === 3 || l.personne === 4),
		prefere: (l) => l.inf === 'manger' && l.personne === 3,
		fauter: (r) => r.replace(/gi(ons|ez)$/, 'gei$1'),
	},
	{
		id: GER_CER,
		nom: '« nous lançions » (la cédille mise partout)',
		cible: (l) =>
			familleDe(l.inf ?? '') === '-cer' &&
			l.temps === 'imparfait' &&
			(l.personne === 3 || l.personne === 4),
		prefere: (l) => l.inf === 'lancer' && l.personne === 3,
		fauter: (r) => r.replace(/ci(ons|ez)$/, 'çi$1'),
	},
	{
		id: OYER_UYER,
		nom: '« il nettoye »',
		cible: (l) =>
			familleDe(l.inf ?? '') === '-oyer' &&
			l.temps === 'present' &&
			(l.personne === 0 || l.personne === 2),
		prefere: (l) => l.inf === 'nettoyer' && l.personne === 2,
		fauter: (r) => r.replace(/oie$/, 'oye'),
	},
	{
		id: E_OUVERT,
		nom: '« j’appele »',
		cible: (l) => familleDe(l.inf ?? '') === '-eler' && l.temps === 'present' && l.personne === 0,
		prefere: (l) => l.inf === 'appeler',
		fauter: (r) => r.replace(/lle$/, 'le'),
	},
	{
		id: E_OUVERT,
		nom: '« je léve »',
		cible: (l) =>
			(familleDe(l.inf ?? '') === 'e muet' || l.inf === 'acheter') &&
			l.temps === 'present' &&
			(l.personne === 0 || l.personne === 2),
		prefere: (l) => l.inf === 'lever' && l.personne === 0,
		fauter: (r) => r.replace('è', 'é'),
	},
];

describe('#759 critère 16 : les fautes visées sont refusées, la correction montre la forme juste', () => {
	for (const f of FAUTES)
		it(`critère 16 : ${f.id} — ${f.nom} est refusée, la forme stockée acceptée (à l’écran et sur la fiche)`, () => {
			const l = lecon(f.id);
			const lus = lusRadicaux(f.id).filter(f.cible);
			expect(lus.length, `aucun item de la banque ne permet de jouer ${f.nom}`).toBeGreaterThan(0);
			const x = lus.find(f.prefere) ?? lus[0];
			const faute = f.fauter(x.ex.answer);
			expect(faute, `la faute se fabrique depuis « ${x.ex.answer} »`).not.toBe(x.ex.answer);
			expect(l.exerciseType.check(x.ex, x.ex.answer), `« ${x.ex.answer} » accepté`).toBe(true);
			expect(l.exerciseType.check(x.ex, faute), `« ${faute} » refusé`).toBe(false);
			// Même chose par l'item de fiche/bilan (correction `checkItemAnswer`).
			const item = premierItem(f.id, (it) =>
				f.cible(lireSaisie(it.text, String(it.answer), it.parle ?? '')),
			);
			expect(item, `aucun item de fiche ne permet de jouer ${f.nom}`).toBeDefined();
			const reponse = String(item!.answer);
			expect(checkItemAnswer(item!, reponse)).toBe(true);
			expect(
				checkItemAnswer(item!, f.fauter(reponse)),
				`« ${f.fauter(reponse)} » refusé sur la fiche`,
			).toBe(false);
		});

	for (const id of RADICAUX)
		it(`critère 16 (A5) : ${id} — chaque item porte une correction qui montre la forme juste`, () => {
			sansEcart(
				lireRadicaux(id)
					.filter((l) => !mots(l.correction).includes(l.forme.toLowerCase()))
					.map((l) => `« ${l.forme} » absent de la correction « ${net(l.correction)} »`),
				id,
			);
		});

	for (const id of RADICAUX)
		it(`critère 16 : ${id} — aucune correction n’écrit de notation phonétique entre crochets`, () => {
			const ecarts = lireRadicaux(id)
				.filter((l) => /[[\]]/.test(l.corrections))
				.map((l) => net(l.corrections));
			const items = itemsDe(id)
				.map((it) =>
					[
						it.correction?.generale ?? '',
						...(it.correction?.ciblees ?? []).map((c) => c.texte),
					].join(' '),
				)
				.filter((t) => /[[\]]/.test(t));
			sansEcart([...ecarts, ...items], id);
		});
});

/* ============================================================
   Critère 20 — même graphie dans les deux orthographes
   ============================================================ */
describe('#759 critère 20 : radicaux — rien qui s’écrive autrement en orthographe rectifiée', () => {
	it('critère 20 : aucun verbe en -ayer ; parmi -eler et -eter, seulement appeler, jeter, acheter', () => {
		const infs = [...new Set(RADICAUX.flatMap((id) => lusRadicaux(id).map((l) => l.inf)))];
		expect(infs.filter((i) => /ayer$/.test(i))).toEqual([]);
		expect(
			infs.filter((i) => /(?:eler|eter)$/.test(i) && !['appeler', 'jeter', 'acheter'].includes(i)),
		).toEqual([]);
	});

	it('critère 20 : aucun futur (ni aucun autre temps que le présent et, pour -ger/-cer, l’imparfait)', () => {
		for (const id of RADICAUX)
			expect(
				lusRadicaux(id)
					.map((l) => l.temps)
					.filter((t) => t !== 'present' && t !== 'imparfait'),
				id,
			).toEqual([]);
	});

	for (const id of RADICAUX)
		it(`critère 20 : ${id} — au présent, chaque forme est celle du lexique, sans variante (même graphie dans les deux normes)`, async () => {
			const ecarts: string[] = [];
			const vus = new Set<string>();
			for (const l of lusRadicaux(id)) {
				if (l.temps !== 'present') continue;
				const k = `${l.inf}|${l.personne}`;
				if (vus.has(k)) continue;
				vus.add(k);
				const c = await lex(l.inf);
				if (!c) ecarts.push(`${l.inf} absent du lexique`);
				else if (c.formes[l.personne] !== l.forme)
					ecarts.push(`${l.inf} : « ${l.forme} », lexique « ${c.formes[l.personne]} »`);
				else if (c.variantes[l.personne].length > 0)
					ecarts.push(
						`${l.inf} : « ${l.forme} » a une autre graphie admise (${c.variantes[l.personne].join(', ')})`,
					);
			}
			expect(vus.size).toBeGreaterThan(0);
			sansEcart(ecarts, id);
		});
});

/* ============================================================
   Transverses
   ============================================================ */
describe('#759 transverses : gestes, étayages qui ne soufflent pas', () => {
	it('aucun infinitif tiré ne contient un radical de geste d’écran (touch, cliqu, tap, gliss, déplac, appui/appuy, écout, reli)', async () => {
		const infs = new Set<string>();
		for (const [id, g] of PALIERS) for (const l of await lusMarques(id, g)) infs.add(l.analyse.inf);
		for (const id of RADICAUX) for (const l of lusRadicaux(id)) infs.add(l.inf);
		sansEcart(
			[...infs].filter((i) => gesteDans(i) !== null).map((i) => `${i} (« ${gesteDans(i)} »)`),
			'verbe de geste dans une banque',
		);
	});

	for (const [id, g] of PALIERS)
		it(`${id} — aucune forme citée par l’étayage n’est une forme montrée par la leçon`, async () => {
			const montrees = new Set((await lireMarques(id, g)).map((l) => l.forme));
			expect(
				formesCiteesParEtayage(lecon(id).etayage ?? []).filter((f) => montrees.has(f)),
			).toEqual([]);
		});

	for (const id of RADICAUX)
		it(`${id} — aucune forme citée par l’étayage n’est une réponse de la leçon`, () => {
			const reponses = new Set(lireRadicaux(id).map((l) => l.forme.toLowerCase()));
			expect(
				formesCiteesParEtayage(lecon(id).etayage ?? []).filter((f) => reponses.has(f)),
			).toEqual([]);
		});
});

/* ============================================================
   Témoins : les lecteurs et les oracles, sur des données fabriquées
   ============================================================ */
describe('#759 témoins : lecteurs et oracles éprouvés hors des leçons', () => {
	it('témoin croisé : la dérivation régulière et le découpage refont aimer et finir de `VERBS` aux trois temps', () => {
		for (const [id, g] of [
			['aimer', 1],
			['finir', 2],
		] as const) {
			const v = VERBS.find((x) => x.id === id)!;
			for (const t of TEMPS)
				for (let p = 0; p < 6; p++) {
					expect(formeReguliere(v.infinitif, g, t, p), `${id} ${t} ${p}`).toBe(v.forms[t][p]);
					expect(decoupageAttendu(v.infinitif, g, t, p).join(''), `${id} ${t} ${p}`).toBe(
						v.forms[t][p],
					);
				}
		}
		expect(decoupageAttendu('aimer', 1, 'imparfait', 3)).toEqual(['aim', 'i', 'ons']);
		expect(decoupageAttendu('chanter', 1, 'futur', 3)).toEqual(['chante', 'r', 'ons']);
		expect(decoupageAttendu('chanter', 1, 'present', 3)).toEqual(['chant', 'ons']);
		expect(decoupageAttendu('finir', 2, 'imparfait', 3)).toEqual(['finiss', 'i', 'ons']);
		expect(decoupageAttendu('finir', 2, 'present', 2)).toEqual(['fini', 't']);
		expect(decoupageAttendu('finir', 2, 'futur', 0)).toEqual(['fini', 'r', 'ai']);
		expect(marqueAttendue('imparfait', 5)).toBe('ai');
		expect(marqueAttendue('imparfait', 4)).toBe('i');
	});

	it('témoin : découpage lu dans un texte — notation A4 lue, notation sans tirets ignorée', () => {
		expect(decoupages('nous aimions = aim- + -i- + -ons : -i- marque l’imparfait.')).toEqual([
			['aim', 'i', 'ons'],
		]);
		expect(decoupages('chant- + -ons : pas de marque au présent.')).toEqual([['chant', 'ons']]);
		expect(decoupages('chante- + -r- + -ons, puis finiss- + -i- + -ons.')).toEqual([
			['chante', 'r', 'ons'],
			['finiss', 'i', 'ons'],
		]);
		expect(decoupages('nous aimions = aim + i + ons')).toEqual([]);
		expect(decoupages('Mange-t-il ? le e-mail')).toEqual([]);
	});

	it('témoin : étiquettes de marque et de personne', () => {
		expect(marqueDeLabel('aucune')).toBe('');
		expect(marqueDeLabel('Pas de marque')).toBe('');
		expect(marqueDeLabel('-ai-')).toBe('ai');
		expect(marqueDeLabel('« -r- »')).toBe('r');
		expect(marqueDeLabel('-issi-')).toBe('issi');
		expect(marqueDeLabel('3e personne du singulier')).toBeNull();
		expect(marqueDeLabel('première personne du pluriel')).toBeNull();
		expect(personneDeLabel('3e personne du singulier')).toBe(2);
		expect(personneDeLabel('1re personne du pluriel')).toBe(3);
		expect(personneDeLabel('deuxième personne du pluriel')).toBe(4);
		expect(personneDeLabel('il')).toBeNull();
		expect(personneDeLabel('3e personne du singulier (il)')).toBeNull();
	});

	it('témoin : sorte de question et forme citée', () => {
		expect(sorteDe('Quelle est la marque de temps dans « nous aimions » ?')).toBe('temps');
		expect(sorteDe('Quelle personne la fin du verbe « aimions » indique-t-elle ?')).toBe(
			'personne',
		);
		expect(sorteDe('Quel temps ? « nous aimions »')).toBeNull();
		expect(sorteDe('La marque de temps ou la personne ?')).toBeNull();
		expect(formeCitee('Quelle est la marque de temps dans « j’aimais » ?')).toEqual({
			pronom: "j'",
			forme: 'aimais',
		});
		expect(formeCitee('Quelle personne marque « aimions » ? (ou « aucune »)')).toEqual({
			pronom: null,
			forme: 'aimions',
		});
		expect(formeCitee('Quelle personne ?')).toBeNull();
	});

	it('témoin : ambiguïté, fuite du sujet, distracteurs de personne — attrapés, et l’item juste passe', () => {
		expect(['chante', 'chantais', 'finis', 'finissais'].filter(terminaisonAmbigue)).toHaveLength(4);
		expect(
			['chantes', 'chantait', 'chanterai', 'finit', 'finissons'].filter(terminaisonAmbigue),
		).toEqual([]);
		expect(fuitePronom('aimions', ['Quelle personne marque « nous aimions » ?'])).toBe(
			'nous aimions',
		);
		expect(fuitePronom('aimais', ['Lis : j’aimais'])).toBe("j'aimais");
		expect(
			fuitePronom('aimions', ['Quelle personne la fin de « aimions » indique-t-elle ?']),
		).toBeNull();
		const juste = [
			'1re personne du pluriel',
			'1re personne du singulier',
			'2e personne du pluriel',
			'3e personne du singulier',
		];
		expect(ecartsChoixPersonne(juste, 3)).toEqual([]);
		expect(
			ecartsChoixPersonne(
				[
					'1re personne du pluriel',
					'2e personne du singulier',
					'3e personne du singulier',
					'2e personne du pluriel',
				],
				3,
			),
		).toEqual(['la même personne à l’autre nombre manque']);
		expect(
			ecartsChoixPersonne(
				[
					'1re personne du pluriel',
					'1re personne du singulier',
					'2e personne du singulier',
					'3e personne du singulier',
				],
				3,
			),
		).toEqual(['aucune autre personne du même nombre']);
		expect(ecartsChoixPersonne(['nous', 'je', 'vous', 'il'], 3)).toContain(
			'un choix n’est pas une personne en toutes lettres',
		);
	});

	it('témoin (lexique) : le filtre « régulier » garde aimer, chanter, jouer, finir, choisir ; écarte manger, lancer, appeler, lever, céder, nettoyer, payer, aller, haïr, partir', async () => {
		for (const inf of ['aimer', 'chanter', 'jouer', 'regarder'])
			expect(await regulier(inf, 1), inf).toBe(true);
		for (const inf of ['finir', 'choisir', 'grandir'])
			expect(await regulier(inf, 2), inf).toBe(true);
		for (const inf of [
			'manger',
			'lancer',
			'appeler',
			'lever',
			'céder',
			'nettoyer',
			'payer',
			'aller',
		])
			expect(await regulier(inf, 1), inf).toBe(false);
		for (const inf of ['haïr', 'partir', 'courir']) expect(await regulier(inf, 2), inf).toBe(false);
	});

	it('témoin (lexique) : analyse d’une forme montrée — verbe, temps, personnes', async () => {
		expect(await analyser('chanterons', 1)).toEqual([
			{ inf: 'chanter', temps: 'futur', personnes: [3] },
		]);
		expect(await analyser('chantiez', 1)).toEqual([
			{ inf: 'chanter', temps: 'imparfait', personnes: [4] },
		]);
		expect(await analyser('chante', 1)).toEqual([
			{ inf: 'chanter', temps: 'present', personnes: [0, 2] },
		]);
		expect(await analyser('finissais', 2)).toEqual([
			{ inf: 'finir', temps: 'imparfait', personnes: [0, 1] },
		]);
		expect(await analyser('finiront', 2)).toEqual([
			{ inf: 'finir', temps: 'futur', personnes: [5] },
		]);
		expect(await analyser('mangeons', 1)).toEqual([]);
		expect(await analyser('vais', 1)).toEqual([]);
		expect(await analyser('finissons', 1)).toEqual([]);
	});

	it('témoin (lexique) : une question de marque juste se lit sans écart ; sujet incompatible, verbe du 3e groupe, temps composé ou sorte muette sont signalés', async () => {
		const q = (question: string, answer = '-i-', explication = ''): Qcm => ({
			type: 'qcm',
			question,
			answer,
			choices: ['aucune', '-ai-', '-i-', '-ions'],
			explication,
		});
		const juste = await lireQuestionMarque(
			q(
				'Quelle est la marque de temps dans « nous chantions » ?',
				'-i-',
				'nous chantions = chant- + -i- + -ons : « -i- » marque l’imparfait.',
			),
			1,
		);
		expect(juste).toMatchObject({ sorte: 'temps', pronom: 'nous', forme: 'chantions', pb: null });
		expect(juste.analyse).toEqual({ inf: 'chanter', temps: 'imparfait', personnes: [3] });
		expect(marqueAttendue('imparfait', 3)).toBe(marqueDeLabel(juste.ex.answer));
		expect(decoupages(juste.ex.explication ?? '')).toContainEqual(
			decoupageAttendu('chanter', 1, 'imparfait', 3),
		);
		const personne = await lireQuestionMarque(
			q(
				'Quelle personne la fin du verbe « chanteras » indique-t-elle ?',
				'2e personne du singulier',
			),
			1,
		);
		expect(personne).toMatchObject({ sorte: 'personne', pronom: null, pb: null });
		expect(personne.analyse).toEqual({ inf: 'chanter', temps: 'futur', personnes: [1] });
		const p2 = await lireQuestionMarque(
			q('Quelle est la marque de temps dans « vous finissiez » ?'),
			2,
		);
		expect(p2.analyse).toEqual({ inf: 'finir', temps: 'imparfait', personnes: [4] });
		const pb = async (question: string): Promise<string | null> =>
			(await lireQuestionMarque(q(question), 1)).pb;
		expect(await pb('Quelle est la marque de temps dans « il chantions » ?')).toMatch(
			/incompatible/,
		);
		expect(await pb('Quelle est la marque de temps dans « nous allons » ?')).toMatch(/aucun verbe/);
		expect(await pb('Quelle est la marque de temps dans « nous finissons » ?')).toMatch(
			/aucun verbe/,
		);
		expect(await pb('Quelle est la marque de temps dans « nous avons chanté » ?')).toMatch(
			/plusieurs mots/,
		);
		expect(await pb('Et pour « nous chantions » ?')).toMatch(/sorte/);
		expect(await pb('Quelle est la marque de temps ?')).toMatch(/aucune forme citée/);
	});

	it('témoin : lecture d’une saisie, aux deux présentations (contrat : « verbe · temps — pronom @ » ; pédagogue : « nous … (verbe, temps) »)', () => {
		expect(lireSaisie('manger · présent — nous @', 'mangeons', '')).toMatchObject({
			inf: 'manger',
			temps: 'present',
			personne: 3,
			forme: 'mangeons',
			attendu: 'mangeons',
			pb: null,
		});
		expect(lireSaisie('nous … (lancer, imparfait)', 'lancions', '')).toMatchObject({
			inf: 'lancer',
			temps: 'imparfait',
			personne: 3,
			attendu: 'lancions',
		});
		expect(lireSaisie('appeler · présent — j’@', 'appelle', '')).toMatchObject({
			personne: 0,
			attendu: 'appelle',
		});
		expect(lireSaisie('@ (essuyer, présent)', 'il essuie', '')).toMatchObject({
			personne: 2,
			forme: 'essuie',
			attendu: 'essuie',
		});
		expect(
			lireSaisie('Écris le verbe : il @', 'lève', 'Conjugue le verbe lever au présent, avec il.'),
		).toMatchObject({
			inf: 'lever',
			temps: 'present',
		});
		expect(lireSaisie('nous @', 'mangeons', '').pb).toBe('infinitif introuvable dans l’énoncé');
	});

	it('témoin : la règle refait les formes des leçons (critères 14 et 15)', () => {
		const imparfait = (inf: string): (string | null)[] =>
			[0, 1, 2, 3, 4, 5].map((p) => attenduRadical(inf, 'imparfait', p));
		expect(imparfait('manger')).toEqual([
			'mangeais',
			'mangeais',
			'mangeait',
			'mangions',
			'mangiez',
			'mangeaient',
		]);
		expect(imparfait('lancer')).toEqual([
			'lançais',
			'lançais',
			'lançait',
			'lancions',
			'lanciez',
			'lançaient',
		]);
		expect(attenduRadical('commencer', 'present', 3)).toBe('commençons');
		expect(attenduRadical('nager', 'present', 4)).toBe('nagez');
		expect(attenduRadical('essuyer', 'present', 5)).toBe('essuient');
		expect(attenduRadical('nettoyer', 'present', 3)).toBe('nettoyons');
		expect(attenduRadical('jeter', 'present', 1)).toBe('jettes');
		expect(attenduRadical('appeler', 'present', 4)).toBe('appelez');
		expect(attenduRadical('acheter', 'present', 0)).toBe('achète');
		expect(attenduRadical('promener', 'present', 2)).toBe('promène');
		expect(attenduRadical('préférer', 'present', 5)).toBe('préfèrent');
		expect(attenduRadical('lever', 'futur', 0)).toBeNull();
	});

	it('témoin (lexique) : la règle concorde avec Grammalecte au présent, sans variante, pour les verbes types des trois leçons ; payer, lui, a une variante', async () => {
		const verbes = [
			'manger',
			'nager',
			'plonger',
			'partager',
			'lancer',
			'placer',
			'commencer',
			'effacer',
			'nettoyer',
			'employer',
			'aboyer',
			'essuyer',
			'ennuyer',
			'appeler',
			'jeter',
			'acheter',
			'lever',
			'mener',
			'peser',
			'promener',
			'céder',
			'préférer',
			'répéter',
			'sécher',
			'compléter',
		];
		for (const inf of verbes) {
			const c = await lex(inf);
			expect(c, inf).not.toBeNull();
			expect(c!.formes, inf).toEqual(
				[0, 1, 2, 3, 4, 5].map((p) => attenduRadical(inf, 'present', p)),
			);
			expect(
				c!.variantes.every((v) => v.length === 0),
				`${inf} sans variante`,
			).toBe(true);
		}
		const payer = await lex('payer');
		expect(
			payer!.variantes.some((v) => v.length > 0),
			'payer : paie / paye',
		).toBe(true);
	});

	it('témoin : formes sans changement et familles', () => {
		expect(sansChangement('manger', 'imparfait', 3)).toBe(true);
		expect(sansChangement('manger', 'present', 3)).toBe(false);
		expect(sansChangement('lancer', 'imparfait', 2)).toBe(false);
		expect(sansChangement('appeler', 'present', 4)).toBe(true);
		expect(sansChangement('nettoyer', 'present', 2)).toBe(false);
		expect(sansChangement('lever', 'present', 3)).toBe(true);
		expect(familleDe('fermer')).toBeNull();
		expect(familleDe('chanter')).toBeNull();
		expect(familleDe('lever')).toBe('e muet');
		expect(familleDe('acheter')).toBe('-eter');
		expect(familleDe('céder')).toBe('é');
		expect(familleDe('payer')).toBeNull();
		// Jonction : les formes justes passent, les fautes du critère 16 sont vues.
		const justes: [string, string][] = [
			['manger', 'mangeons'],
			['manger', 'mangions'],
			['manger', 'mangeait'],
			['lancer', 'lançons'],
			['lancer', 'lanciez'],
			['coincer', 'coincez'],
			['gager', 'gagez'],
		];
		expect(justes.filter(([i, f]) => jonctionFautive(i, f))).toEqual([]);
		const fautes: [string, string][] = [
			['manger', 'mangons'],
			['manger', 'mangeions'],
			['lancer', 'lancons'],
			['lancer', 'lançions'],
			['lancer', 'lancait'],
		];
		expect(fautes.filter(([i, f]) => !jonctionFautive(i, f))).toEqual([]);
	});

	it('témoin : les fautes du critère 16 se fabriquent depuis la forme juste, et seulement elle', () => {
		const fab = (nom: string, r: string): string => FAUTES.find((f) => f.nom === nom)!.fauter(r);
		expect(fab('« nous mangons »', 'mangeons')).toBe('mangons');
		expect(fab('« nous mangons »', 'nous mangeons')).toBe('nous mangons');
		expect(fab('« nous lancons »', 'lançons')).toBe('lancons');
		expect(fab('« nous mangeions » (le e mis partout)', 'mangions')).toBe('mangeions');
		expect(fab('« nous lançions » (la cédille mise partout)', 'lancions')).toBe('lançions');
		expect(fab('« nous mangeions » (le e mis partout)', 'vous mangiez')).toBe('vous mangeiez');
		expect(fab('« il nettoye »', 'nettoie')).toBe('nettoye');
		expect(fab('« j’appele »', 'appelle')).toBe('appele');
		expect(fab('« je léve »', 'lève')).toBe('léve');
		expect(fab('« nous mangons »', 'nageons')).toBe('nagons');
		expect(fab('« nous mangons »', 'mangez')).toBe('mangez'); // rien à fauter : le test le refuse
	});

	it('témoin : formes citées par un étayage — citations, mot derrière un pronom, découpage, exemple moteur', () => {
		const etayage = [
			{
				contenu: {
					titre: 'Comment découper un verbe ?',
					regle: 'On découpe : nous aimions = aim- + -i- + -ons.',
					etapes: [
						'Devant a ou o, on écrit « ge » : « nous plongeons ».',
						'Trouve la marque, puis vérifie.',
					],
					exemple: { moteur: 'conjugaison', spec: { formes: ['range', 'ranges'] } },
				},
			},
		];
		const f = formesCiteesParEtayage(etayage);
		for (const x of ['aimions', 'plongeons', 'ge', 'range', 'ranges']) expect(f, x).toContain(x);
		expect(f).not.toContain('trouve');
	});

	it('témoin : radical de geste dans un infinitif', () => {
		expect(
			['écouter', 'appuyer', 'relier', 'toucher', 'déplacer']
				.map(gesteDans)
				.every((g) => g !== null),
		).toBe(true);
		expect(['chanter', 'attacher', 'nettoyer', 'essuyer', 'plonger'].map(gesteDans)).toEqual([
			null,
			null,
			null,
			null,
			null,
		]);
	});
});

/* ============================================================
   Relectures du 31/12 (pédagogue, impression, qualité) — décisions prises APRÈS
   l'implémentation : ces tests décrivent ce qui doit changer, ils sont rouges tant que le
   code ne suit pas.
   ============================================================ */
/** Personne lisible dans un message d'échec. */
const NOM_PERSONNE = ['je', 'tu', 'il', 'nous', 'vous', 'ils'];
const nomMarque = (m: string | null): string => (m === null ? '?' : m === '' ? 'aucune' : `-${m}-`);

/** Table des distracteurs de la marque de temps : les marques de TOUTES les étiquettes
    proposées, la juste comprise. « fin » = marque de personne du découpage. « aucune » ('')
    est proposée à tous les temps ; « -iss- » / « -issi- » seulement là où le radical finit
    par « iss » (présent pluriel, imparfait). */
function marquesProposeesAttendues(g: Groupe, inf: string, t: Temps, p: number): string[] {
	const d = decoupageAttendu(inf, g, t, p);
	const fin = d[d.length - 1];
	if (g === 1) {
		if (t === 'present') return ['', fin, marqueAttendue('imparfait', p), 'r'];
		if (t === 'futur') return ['r', 'er', `r${fin}`, ''];
		const m = marqueAttendue('imparfait', p);
		return [m, m + fin, m === 'ai' ? 'i' : 'ai', ''];
	}
	if (t === 'present') return p < 3 ? ['', fin, 'i', 'r'] : ['', 'iss', fin, 'i'];
	if (t === 'imparfait')
		return p === 3 || p === 4 ? ['i', 'issi', `i${fin}`, ''] : ['ai', 'iss', `ai${fin}`, ''];
	return ['r', 'ir', `r${fin}`, ''];
}

describe('#759 relecture du 31/12 : les distracteurs de la marque de temps', () => {
	for (const [id, g] of PALIERS) {
		it(`palier ${g} : les marques proposées suivent la table des distracteurs`, async () => {
			const ecarts: string[] = [];
			const lus = (await lusMarques(id, g)).filter((x) => x.sorte === 'temps');
			expect(lus.length).toBeGreaterThan(0);
			for (const x of lus) {
				const { inf, temps, personnes } = x.analyse;
				if (personnes.length !== 1) {
					ecarts.push(`« ${x.forme} » : personne indécidable`);
					continue;
				}
				const p = personnes[0];
				// Comparées sous leur nom (injectif), triées : l'ordre d'affichage ne compte pas.
				const attendu = marquesProposeesAttendues(g, inf, temps, p).map(nomMarque).sort();
				const vu = x.ex.choices.map((c) => nomMarque(marqueDeLabel(c))).sort();
				if (vu.join(' | ') !== attendu.join(' | '))
					ecarts.push(
						`${temps}, ${NOM_PERSONNE[p]} : ${vu.join(' | ')} au lieu de ${attendu.join(' | ')}`,
					);
			}
			sansEcart(ecarts, id);
		});

		it(`biais « aucune » (palier ${g}) : « aucune » est proposée à tous les temps, pas seulement quand elle est juste`, async () => {
			const ecarts: string[] = [];
			const lus = (await lusMarques(id, g)).filter((x) => x.sorte === 'temps');
			for (const t of TEMPS) {
				const duTemps = lus.filter((x) => x.analyse.temps === t);
				const avec = duTemps.filter((x) => x.ex.choices.some((c) => marqueDeLabel(c) === ''));
				if (duTemps.length === 0) ecarts.push(`${t} : aucune question tirée`);
				else if (avec.length !== duTemps.length)
					ecarts.push(
						`${t} : « aucune » proposée dans ${avec.length} question(s) sur ${duTemps.length}`,
					);
			}
			sansEcart(ecarts, id);
		});
	}
});

describe('#759 relecture du 31/12 : radical, personnes, formes sans changement', () => {
	it("relecture du 31/12 : l'explication du palier 2 écrit le radical avec son trait d'union (« choisiss- »)", async () => {
		const ecarts: string[] = [];
		const lus = (await lusMarques(MARQUES_2, 2)).filter((x) => x.sorte === 'temps');
		expect(lus.length).toBeGreaterThan(0);
		for (const x of lus) {
			const { inf, temps, personnes } = x.analyse;
			const radical = decoupageAttendu(inf, 2, temps, personnes[0])[0];
			const expl = net(x.ex.explication ?? '');
			if (new RegExp(`«\\s*${echapper(radical)}\\s*»`, 'iu').test(expl))
				ecarts.push(`« ${radical} » sans trait d'union : « ${expl} »`);
		}
		sansEcart(ecarts, MARQUES_2);
	});

	for (const [id, g] of PALIERS)
		it(`relecture du 31/12 (palier ${g}) : chaque personne fait au moins 12 % des questions de personne`, async () => {
			const ecarts: string[] = [];
			const comptes = [0, 0, 0, 0, 0, 0];
			for (const x of await lusMarques(id, g)) {
				if (x.sorte !== 'personne') continue;
				const p = personneDeLabel(x.ex.answer);
				if (p === null) ecarts.push(`réponse illisible : « ${x.ex.answer} »`);
				else comptes[p]++;
			}
			const total = comptes.reduce((a, b) => a + b, 0);
			expect(total).toBeGreaterThan(0);
			comptes.forEach((n, p) => {
				const s = part(n, total);
				if (s < 0.12)
					ecarts.push(`${NOM_PERSONNE[p]} : ${(100 * s).toFixed(1)} % (${n} sur ${total})`);
			});
			sansEcart(ecarts, id);
		});

	it('relecture du 31/12 : -ger/-cer — les formes sans changement sont l’imparfait avec nous ou vous, et le présent avec vous', () => {
		const permises = ['imparfait|3', 'imparfait|4', 'present|4'];
		const tirees = new Set<string>();
		const horsPieges = new Map<string, string>();
		for (const x of lusRadicaux(GER_CER)) {
			if (!sansChangement(x.inf, x.temps, x.personne)) continue;
			const k = `${x.temps}|${x.personne}`;
			if (permises.includes(k)) tirees.add(k);
			else if (!horsPieges.has(k))
				horsPieges.set(k, `${x.temps}, ${NOM_PERSONNE[x.personne]} (ex. « ${x.reponse} »)`);
		}
		const ecarts = [
			...[...horsPieges.values()].map((v) => `sans changement hors des pièges : ${v}`),
			...permises.filter((k) => !tirees.has(k)).map((k) => `${k} n'est jamais tiré`),
		];
		sansEcart(ecarts, GER_CER);
	});
});

describe('#759 relecture impression du 31/12 : la consigne et la question imprimées', () => {
	for (const id of RADICAUX)
		it(`relecture impression du 31/12 : ${id} — la consigne s'imprime au bilan (consigneAuBilan)`, () => {
			expect(lecon(id).exerciseType.consigneAuBilan, `${id} : consigneAuBilan`).toBe(true);
		});

	/* Le `question` BRUT : `net` réduit l'insécable à une espace et effacerait la différence.
	   Au bilan, « ? » ou « » ? » partait seul à la ligne. */
	for (const id of MARQUES)
		it(`relecture impression du 31/12 : ${id} — pas d'espace sécable après « ni avant », ? ou !`, () => {
			const exemples = new Map<string, string>();
			const qcms = tirage(id).filter((e): e is Qcm => e.type === 'qcm');
			expect(qcms.length).toBeGreaterThan(0);
			for (const ex of qcms)
				for (const m of ex.question.matchAll(/«\u0020|\u0020[»?!]/g)) {
					const ou = m[0].startsWith('«') ? 'après «' : `avant ${m[0].trim()}`;
					if (!exemples.has(ou)) exemples.set(ou, ex.question);
				}
			sansEcart(
				[...exemples].map(([ou, q]) => `espace sécable ${ou} (ex. ${JSON.stringify(q)})`),
				id,
			);
		});
});

/* La correction générale vaut « On écrit « … » : <raison> ». Pas d'égalité de chaîne : des
   marqueurs qui distinguent les familles, pour qu'une raison prise à la mauvaise famille se
   voie (« double » ↔ « accent grave », « je » ↔ « se »). */
describe('#759 relecture qualité du 31/12 : la correction dit la bonne raison', () => {
	type Lu = ReturnType<typeof lusRadicaux>[number];
	type Cas = '-ger' | '-cer' | '-oyer/-uyer' | 'doublement' | 'é' | 'e muet';
	function casDe(inf: string): Cas | null {
		const f = familleDe(inf);
		if (f === '-ger' || f === '-cer') return f;
		if (f === '-oyer' || f === '-uyer') return '-oyer/-uyer';
		if (/(?:appeler|jeter)$/.test(inf)) return 'doublement';
		if (f === 'é') return 'é';
		if (f === 'e muet' || f === '-eler' || f === '-eter') return 'e muet';
		return null;
	}
	const estPresentOuImparfait = (t: string): t is 'present' | 'imparfait' =>
		t === 'present' || t === 'imparfait';
	/** Ce qui suit « On écrit « … » : ». */
	const raisonDe = (correction: string): string | null =>
		/^On écrit «[^«»]*»\s*:\s*(.+)$/u.exec(net(correction))?.[1] ?? null;
	const sonNomme = (raison: string, son: string): boolean =>
		new RegExp(`«\\s*${son}\\s*»`, 'u').test(raison);
	const lettreApresDevant = (raison: string): string | null =>
		/devant\s+(\p{L}+)/u.exec(raison)?.[1] ?? null;
	const terminaisonCitee = (raison: string): string | null =>
		/«\s*-(\p{L}+)\s*»/u.exec(raison)?.[1] ?? null;

	interface CasRaison {
		nom: string;
		id: string;
		cas: Cas[];
		change: boolean;
		/** Problèmes de la raison, pour une forme de terminaison `t`. */
		pb: (raison: string, t: string, x: Lu) => string[];
	}
	const si = (cond: boolean, pb: string): string[] => (cond ? [pb] : []);
	const lettre = (raison: string, t: string): string[] => {
		const l = lettreApresDevant(raison);
		return si(l !== t[0], `lettre après « devant » : ${l ?? 'aucune'} au lieu de ${t[0]}`);
	};
	const terminaison = (raison: string, t: string): string[] => {
		const c = terminaisonCitee(raison);
		return si(c !== t, `terminaison citée : ${c === null ? 'aucune' : `-${c}`} au lieu de -${t}`);
	};
	const CAS: CasRaison[] = [
		{
			nom: '-ger, le radical change (« nous mangeons », « je mangeais »)',
			id: GER_CER,
			cas: ['-ger'],
			change: true,
			pb: (r, t) => [
				...si(!sonNomme(r, 'je'), 'le son « je » n’est pas nommé'),
				...si(sonNomme(r, 'se') || /cédille/.test(r), 'raison du -cer (« se », cédille)'),
				...si(!/ajoute un e après le g/.test(r), '« ajoute un e après le g » manque'),
				...lettre(r, t),
			],
		},
		{
			nom: '-ger, le radical ne change pas',
			id: GER_CER,
			cas: ['-ger'],
			change: false,
			pb: (r, t) => [
				...si(!sonNomme(r, 'je'), 'le son « je » n’est pas nommé'),
				...si(sonNomme(r, 'se') || /cédille/.test(r), 'raison du -cer (« se », cédille)'),
				...si(!/fait déjà/.test(r), '« fait déjà » manque'),
				...lettre(r, t),
			],
		},
		{
			nom: '-cer, le radical change (« nous lançons », « je lançais »)',
			id: GER_CER,
			cas: ['-cer'],
			change: true,
			pb: (r, t) => [
				...si(!sonNomme(r, 'se'), 'le son « se » n’est pas nommé'),
				...si(sonNomme(r, 'je'), 'raison du -ger (« je »)'),
				...si(!/cédille sous le c/.test(r), '« cédille sous le c » manque'),
				...lettre(r, t),
			],
		},
		{
			nom: '-cer, le radical ne change pas',
			id: GER_CER,
			cas: ['-cer'],
			change: false,
			pb: (r, t) => [
				...si(!sonNomme(r, 'se'), 'le son « se » n’est pas nommé'),
				...si(sonNomme(r, 'je'), 'raison du -ger (« je »)'),
				...si(!/fait déjà/.test(r), '« fait déjà » manque'),
				...lettre(r, t),
			],
		},
		{
			nom: '-oyer/-uyer, le radical change (« je nettoie »)',
			id: OYER_UYER,
			cas: ['-oyer/-uyer'],
			change: true,
			pb: (r, t) => [
				...si(!/donc le y devient i/.test(r), '« donc le y devient i » manque'),
				...terminaison(r, t),
			],
		},
		{
			nom: '-oyer/-uyer, le radical ne change pas (« nous nettoyons »)',
			id: OYER_UYER,
			cas: ['-oyer/-uyer'],
			change: false,
			pb: (r, t) => [
				...si(!/donc le y reste/.test(r), '« donc le y reste » manque'),
				...terminaison(r, t),
			],
		},
		{
			nom: 'appeler, jeter : la consonne doublée (« j’appelle »)',
			id: E_OUVERT,
			cas: ['doublement'],
			change: true,
			pb: (r, _t, x) => {
				const c = baseDe(x.inf).slice(-1);
				const dit = /double le (\p{L})/u.exec(r)?.[1] ?? null;
				return [
					...si(dit !== c, `« double le ${c} » manque (lu : ${dit ?? 'rien'})`),
					...si(!sonNomme(r, 'è'), 'le son « è » n’est pas nommé'),
					...si(/accent/.test(r), 'raison de l’accent grave'),
				];
			},
		},
		{
			nom: 'é → è (« je cède »)',
			id: E_OUVERT,
			cas: ['é'],
			change: true,
			pb: (r) => [
				...si(!/le é devient è/.test(r), '« le é devient è » manque'),
				...si(/doubl/.test(r), 'raison du doublement'),
			],
		},
		{
			nom: 'e muet → è (« je lève »)',
			id: E_OUVERT,
			cas: ['e muet'],
			change: true,
			pb: (r) => [
				...si(!/accent grave/.test(r), '« accent grave » manque'),
				...si(/doubl/.test(r), 'raison du doublement'),
			],
		},
		{
			nom: 'verbes « è », le radical ne change pas (« nous levons »)',
			id: E_OUVERT,
			cas: ['doublement', 'é', 'e muet'],
			change: false,
			pb: (r, t) => [
				...si(!/donc le radical ne change pas/.test(r), '« donc le radical ne change pas » manque'),
				...terminaison(r, t),
			],
		},
	];

	for (const c of CAS)
		it(`relecture qualité du 31/12 : ${c.nom}`, () => {
			const ecarts: string[] = [];
			let vus = 0;
			for (const x of lusRadicaux(c.id)) {
				const cas = casDe(x.inf);
				if (cas === null || !c.cas.includes(cas) || !estPresentOuImparfait(x.temps)) continue;
				if (sansChangement(x.inf, x.temps, x.personne) === c.change) continue;
				vus++;
				const t = TERMINAISONS[1][x.temps][x.personne];
				const raison = raisonDe(x.correction);
				if (raison === null) {
					ecarts.push(`pas de la forme « On écrit « … » : … » : « ${net(x.correction)} »`);
					continue;
				}
				for (const pb of c.pb(raison, t, x)) ecarts.push(`${pb} — « ${raison} »`);
			}
			expect(vus, `${c.nom} : aucune forme tirée`).toBeGreaterThan(0);
			sansEcart(ecarts, c.nom);
		});
});
