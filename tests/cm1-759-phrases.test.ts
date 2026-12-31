/* ============================================================
   #759 tranche A — quatre leçons CM1 de phrase : interrogative et exclamative.

   Critères 1 à 8, 17 et 18 de l'issue, lus avec les précisions du 31/12/2026 et les
   décisions du fil principal (A1 : phrase de « Exclamative ou non ? » affichée SANS son
   point final ; A2 et transformation en question : grille 2 × 2, quatre propositions qui
   finissent par le même signe, une seule juste ; cibles « est-ce que » et inversion).

   Écrit AVANT l'implémentation : tout ce qui touche les quatre leçons est rouge tant
   qu'elles n'existent pas. Seuls les TÉMOINS des détecteurs (fin de fichier) sont verts :
   ils éprouvent sur des items fabriqués ce que chaque contrôle doit attraper et ce qu'il
   doit laisser passer — y compris l'exemple exact du pédagogue, pour prouver qu'un item
   juste passe.

   Accès : uniquement par le catalogue (`getLessonById`, `genLessonItem`,
   `exerciseType.generate`), jamais par les banques, dont les noms ne sont pas encore figés.
   Les invariants « de banque » se lisent donc sur un grand tirage seedé (N par leçon,
   plusieurs fois la taille d'une banque de 30 à 50 items) : c'est aussi ce que voit
   l'enfant.

   Lecture d'un item (`cm1-755-lecture.ts`) : énoncé, réponse, propositions, consigne
   d'item, correction, texte lu. La « phrase » d'un énoncé est sa citation « … » (la plus
   longue, de préférence ponctuée), sinon l'énoncé entier.

   Hors de ce fichier : le journal de l'encadrant et le rendu (e2e, critère 2), l'aperçu
   papier regardé (relecteur-impression, critère 3), les gestes et le « @ » dans tout
   document imprimé (gate générique `impression-gate.test.ts`).
   ============================================================ */
import { describe, it, expect } from 'vitest';
import { genLessonItem, getLessonsByCategory, type LessonDef } from '../src/core/catalog';
import { consignePourNiveau } from '../src/core/exercise';
import type { Item } from '../src/core/items';
import { withSeed } from '../src/core/utils';
import { PHRASES_EXCLAMATIVE_OU_NON } from '../src/data/francais/phrases-exclamative';
import { ORDRE_LECONS } from '../src/data/ordre-pedagogique';
import { fab, lecon, modesDe, sansBalises, tirer, vueDe, type Vue } from './cm1-755-lecture';

const INTERRO = 'fr-gram-interrogative';
const TRANSFO_INTERRO = 'fr-gram-transfo-interrogative';
const EXCLAM = 'fr-gram-exclamative';
const TRANSFO_EXCLAM = 'fr-gram-transfo-exclamative';
const IDS = [INTERRO, TRANSFO_INTERRO, EXCLAM, TRANSFO_EXCLAM];

/* Libellés de `759-decisions.md` (tableau des neuf leçons). */
const LIBELLES: Record<string, string> = {
	[INTERRO]: 'Comment la question est-elle posée ?',
	[TRANSFO_INTERRO]: 'Transforme en question',
	[EXCLAM]: 'Exclamative ou non ?',
	[TRANSFO_EXCLAM]: 'Transforme en exclamative',
};

/** Tirages par leçon : plusieurs passages sur une banque de 30 à 50 items. */
const N = 1500;
const GRAINE = 759;
/** Items de fiche/bilan par leçon (`genLessonItem`), une graine chacun. */
const N_ITEMS = 200;

/* ============================================================
   Lecture
   ============================================================ */
const caches = new Map<string, Vue[]>();
/** Grand tirage CM1 d'une leçon, déterministe (graine fixe), mis en cache. */
function echantillon(id: string): Vue[] {
	const deja = caches.get(id);
	if (deja) return deja;
	const vues = tirer(lecon(id), 'cm1', N, GRAINE);
	caches.set(id, vues);
	return vues;
}

/** Items de fiche/bilan, une graine par item. */
function itemsDe(id: string): Item[] {
	const l = lecon(id);
	return modesDe(l).flatMap((mode) =>
		Array.from({ length: N_ITEMS }, (_, i) => withSeed(i + 1, () => genLessonItem(l, 'cm1', mode))),
	);
}

/** Texte lisible : balises et trou « @ » ôtés, apostrophe courbe → droite, espaces
    (insécables compris) réduits à un. */
const net = (s: string): string =>
	sansBalises(s)
		.replace(/@/g, '')
		.replace(/[\u2019\u2018]/g, "'")
		.replace(/\s+/g, ' ')
		.trim();

/** Comparaison typographique : l'espace avant « ? » / « ! » ne compte pas. */
const cmp = (s: string): string => net(s).replace(/\s+([?!])/g, '$1');

/** La phrase d'un énoncé : sa citation « … » la plus longue (une phrase ponctuée d'abord),
    sinon l'énoncé entier. */
function phraseDe(brut: string): string {
	const t = net(brut);
	const cits = [...t.matchAll(/«\s*([^«»]+?)\s*»/g)].map((m) => m[1].trim());
	if (cits.length === 0) return t;
	const ponctuees = cits.filter((c) => /[.!?…]$/.test(c));
	const pool = ponctuees.length > 0 ? ponctuees : cits;
	return pool.reduce((a, b) => (b.length > a.length ? b : a));
}

/** Ce qui reste d'un texte une fois ôtées les phrases citées (« … » qui finit par un
    point) : la part « consigne ». Le mot demandé, lui, est cité sans point (« comme »). */
const horsPhrasesCitees = (s: string): string => net(s).replace(/«\s*[^«»]*?[.!?…]\s*»/g, ' ');

/** Mots en minuscules, élision détachée (« qu'il » → « qu' », « il »), traits d'union
    gardés (« viens-tu », « est-ce »). */
function motsDe(s: string): string[] {
	return net(s)
		.toLowerCase()
		.replace(/[«»".,;:!?…()]/g, ' ')
		.split(/\s+/)
		.filter(Boolean)
		.flatMap((w) => w.match(/[^']+'|[^']+/g) ?? []);
}

/** Mots éclatés (espaces, apostrophes, traits d'union), sans ponctuation. */
const motsEclates = (s: string): string[] =>
	net(s)
		.toLowerCase()
		.replace(/[«»".,;:!?…()]/g, ' ')
		.split(/[\s'-]+/)
		.filter(Boolean);

/** Les mots porteurs du sens d'une question, triés : sans « est-ce que », sans le « -t- »
    euphonique. Deux phrases aux mêmes mots, quel que soit leur ordre, ont la même liste :
    « Il aime le foot. », « Aime-t-il le foot ? », « Est-ce qu'il aime le foot ? ». Un temps
    ou un sujet changé (« Aimait-il… », « Aime-t-elle… ») la change. */
function motsDuSens(s: string): string[] {
	const sansTournure = net(s)
		.toLowerCase()
		.replace(/^est-ce qu(?:e\s+|')/, '')
		.replace(/-t-/g, '-');
	return motsEclates(sansTournure).sort();
}

const egaux = (a: string[], b: string[]): boolean =>
	a.length === b.length && a.every((x, i) => x === b[i]);

/** Écarts dédoublonnés, les douze premiers montrés : un échec dit lesquels et combien. */
function sansEcart(ecarts: string[], quoi: string): void {
	const uniques = [...new Set(ecarts)];
	expect(uniques.slice(0, 12), `${uniques.length} écart(s) — ${quoi}`).toEqual([]);
}

/* ============================================================
   Détecteurs : interrogative
   ============================================================ */
const PRONOMS_SUJETS = ['tu', 'il', 'elle', 'on', 'nous', 'vous', 'ils', 'elles'];

/* Verbe, « -t- » éventuel, pronom sujet : « Viens-tu », « Mange-t-il », « A-t-on ». Le « ce »
   de « est-ce » n'est pas un pronom sujet, « après-midi » non plus : ni l'un ni l'autre n'est
   une inversion. « je » est capté pour être refusé (inversion littéraire). */
const MOTIF_INVERSION = String.raw`(?<!\p{L})(\p{L}+)-(t-)?(je|tu|il|elle|on|nous|vous|ils|elles)(?![\p{L}'-])`;
const inversions = (s: string): RegExpMatchArray[] => [
	...net(s).matchAll(new RegExp(MOTIF_INVERSION, 'giu')),
];

type Tournure = 'point' | 'est-ce que' | 'inversion';

/** Comment une question est posée, lue sur la phrase et sur rien d'autre. */
function tournureDe(phrase: string): Tournure {
	if (/^est-ce qu/i.test(net(phrase))) return 'est-ce que';
	if (inversions(phrase).length > 0) return 'inversion';
	return 'point';
}

/** La tournure qu'une étiquette de réponse désigne (étiquettes du pédagogue, §1). */
function tournureDeEtiquette(etiquette: string): Tournure | null {
	const t = net(etiquette).toLowerCase();
	if (t.includes("seulement le point d'interrogation")) return 'point';
	if (t.includes('est-ce que')) return 'est-ce que';
	if (/inversion|après le verbe/.test(t)) return 'inversion';
	return null;
}

/** La ou les tournures qu'une consigne demande. Plus d'une, ou aucune : illisible. */
function tournuresDemandees(texte: string): Tournure[] {
	const t = horsPhrasesCitees(texte).toLowerCase();
	const res: Tournure[] = [];
	if (/seulement le point|intonation/.test(t)) res.push('point');
	if (/est-ce qu/.test(t)) res.push('est-ce que');
	if (/sujet\b.{0,15}après le verbe|inversion/.test(t)) res.push('inversion');
	return res;
}

/* Ce qui peut précéder le verbe d'une inversion sans être un sujet : la négation et les
   pronoms compléments (« Y a-t-il… », « L'aimes-tu ? »). Un nom (« Paul vient-il ? ») ou un
   mot interrogatif (« Quand viens-tu ? ») n'y est pas. */
const CONJOINTS = new Set([
	'ne',
	"n'",
	'me',
	"m'",
	'te',
	"t'",
	'se',
	"s'",
	'le',
	'la',
	'les',
	"l'",
	'lui',
	'leur',
	'en',
	'y',
	'nous',
	'vous',
]);

/** Fautes d'une inversion affichée : « -t- » manquant, en trop ou écrit « -t' » ; « -je » ;
    sujet nominal (inversion complexe, critère 17). La règle du « -t- » est celle de
    l'étayage : il s'ajoute quand deux voyelles se rencontrent, donc après un verbe qui finit
    par une voyelle, devant il, elle, on — et jamais ailleurs. */
function fautesInversion(phrase: string): string[] {
	const p = net(phrase);
	const pb: string[] = [];
	if (/-t'/i.test(p)) pb.push(`« -t' » au lieu de « -t- » : « ${p} »`);
	for (const m of inversions(p)) {
		const [groupe, verbe, t, pron] = m;
		const pronom = pron.toLowerCase();
		if (pronom === 'je') pb.push(`inversion en « -je » : « ${p} »`);
		const attendT = /[aeiouyéèêâà]$/i.test(verbe) && ['il', 'elle', 'on'].includes(pronom);
		if (Boolean(t) !== attendT)
			pb.push(`« -t- » ${attendT ? 'manquant' : 'en trop'} dans « ${groupe} » : « ${p} »`);
		const avant = p.slice(0, m.index).trim();
		const intrus = motsDe(avant).filter((w) => !CONJOINTS.has(w));
		if (intrus.length > 0)
			pb.push(`inversion précédée de « ${intrus.join(' ')} » (sujet nominal ?) : « ${p} »`);
	}
	return pb;
}

const INTERROGATIFS = new Set([
	'où',
	'quand',
	'pourquoi',
	'comment',
	'combien',
	'qui',
	'que',
	"qu'",
	'quoi',
	'quel',
	'quelle',
	'quels',
	'quelles',
	'lequel',
	'laquelle',
	'lesquels',
	'lesquelles',
]);
const INTERROGATIFS_FINAUX = new Set([
	'où',
	'quand',
	'pourquoi',
	'comment',
	'combien',
	'qui',
	'quoi',
]);
const PREPOSITIONS = new Set([
	'à',
	'a',
	'avec',
	'de',
	"d'",
	'pour',
	'chez',
	'depuis',
	'par',
	'sur',
	'en',
	'vers',
	'dans',
	'sous',
	'contre',
]);

/** Le mot interrogatif d'une question OUVERTE (qui ne se répond pas par oui ou non), ou
    `null`. En tête, éventuellement après une préposition (« Où vas-tu ? », « À quelle heure
    pars-tu ? », « Qu'est-ce que… ? »), ou en fin de phrase (« Tu vas où ? »). */
function questionOuverte(phrase: string): string | null {
	const m = motsDe(phrase);
	const tete = PREPOSITIONS.has(m[0] ?? '') ? m[1] : m[0];
	if (tete !== undefined && INTERROGATIFS.has(tete)) return tete;
	const fin = m[m.length - 1];
	if (fin !== undefined && INTERROGATIFS_FINAUX.has(fin)) return fin;
	return null;
}

/** Indice d'interrogative INDIRECTE (« Je me demande si tu viens. »), ou `null` :
    « demande », ou « si » + pronom au milieu de la phrase. Approximation assumée : un
    « si » de condition en milieu de phrase serait aussi signalé (phrases de six mots au
    plus, le cas ne s'est pas présenté dans le corpus du pédagogue). */
function interrogativeIndirecte(phrase: string): string | null {
	const p = net(phrase);
	if (/demand/i.test(p)) return 'demande';
	const m = /\S\s+(si\s+(?:je|tu|il|elle|on|nous|vous|ils|elles)|s'ils?)(?!\p{L})/iu.exec(p);
	return m ? m[1] : null;
}

/** La question « est-ce que » d'une déclarative à sujet pronom, calculée sans la banque :
    « Tu viens ce soir. » → « Est-ce que tu viens ce soir ? », « Il aime le foot. » →
    « Est-ce qu'il aime le foot ? ». */
function versionEstCeQue(declarative: string): string {
	const d = net(declarative).replace(/\s*\.$/, '');
	const corps = d.charAt(0).toLowerCase() + d.slice(1);
	return /^[aeiouyéè]/i.test(corps) ? `Est-ce qu'${corps} ?` : `Est-ce que ${corps} ?`;
}

/** Une déclarative à transformer : finie par un point, sans « ? » ni « ! », sujet pronom
    parmi tu, il, elle, on, nous, vous, ils, elles (jamais « je », jamais un nom). */
function fautesDeclarativeAPronom(decl: string): string[] {
	const pb: string[] = [];
	if (!/[^.]\.$/.test(decl)) pb.push(`déclarative sans point final : « ${decl} »`);
	if (/[?!]/.test(decl)) pb.push(`déclarative avec « ? » ou « ! » : « ${decl} »`);
	const sujet = motsDe(decl)[0] ?? '';
	if (!PRONOMS_SUJETS.includes(sujet))
		pb.push(`déclarative dont le sujet n'est pas un pronom (« ${sujet} ») : « ${decl} »`);
	return pb;
}

/* ============================================================
   Détecteurs : exclamative
   ============================================================ */
/** Mot exclamatif de tête → sa famille (critère 8, A2) : comme ; quel, quelle, quels,
    quelles ; que, qu'. */
const FAMILLE_EXCLAMATIVE = new Map<string, string>([
	['comme', 'comme'],
	['quel', 'quel'],
	['quelle', 'quel'],
	['quels', 'quel'],
	['quelles', 'quel'],
	['que', 'que'],
	["qu'", 'que'],
]);
const familleEnTete = (s: string): string | undefined =>
	FAMILLE_EXCLAMATIVE.get(motsDe(s)[0] ?? '');

/** Familles de mot exclamatif nommées par une consigne (hors phrases citées). */
function famillesDemandees(texte: string): string[] {
	const vues = new Set<string>();
	for (const w of motsDe(horsPhrasesCitees(texte))) {
		const f = FAMILLE_EXCLAMATIVE.get(w);
		if (f) vues.add(f);
	}
	return [...vues];
}

/* Adverbes d'intensité qu'une exclamative en « comme » / « que » laisse tomber : « Ce film
   est très drôle. » → « Comme ce film est drôle ! » garde le sens. */
const ADVERBES_DE_DEGRE = new Set([
	'très',
	'vraiment',
	'tellement',
	'si',
	'bien',
	'beaucoup',
	'trop',
]);

/** Une exclamative en « comme » / « que » garde-t-elle le sens de la déclarative ? Mêmes
    mots derrière le mot exclamatif, à un adverbe d'intensité près. Pas applicable à
    « quel », qui restructure la phrase (« Quel beau jardin ! »). */
function memeSensExclamatif(proposition: string, declarative: string): boolean {
	const reste = motsEclates(proposition).slice(1);
	const pool = motsEclates(declarative);
	for (const w of reste) {
		const i = pool.indexOf(w);
		if (i < 0) return false;
		pool.splice(i, 1);
	}
	return pool.every((w) => ADVERBES_DE_DEGRE.has(w));
}

/* Sans point final, une exclamative n'est décidable que par un mot exclamatif (étayage du
   pédagogue : « Cherche un mot qui montre la surprise ou l'émotion, comme « quel »,
   « comme » ou « que » »). « si », « tellement » n'y suffisent pas : « Il est si gentil »
   se dit aussi calmement. */
const MARQUES_EXCLAMATIVES = new Set([
	'quel',
	'quelle',
	'quels',
	'quelles',
	'comme',
	'que',
	"qu'",
	'combien',
]);
const porteMarqueExclamative = (s: string): boolean =>
	motsDe(s).some((w) => MARQUES_EXCLAMATIVES.has(w));

const estNegative = (s: string): boolean => /(?<!\p{L})(?:ne(?!\p{L})|n')/iu.test(net(s));

/** Interrogative reconnaissable sans son « ? » : « est-ce que », inversion, ou mot
    interrogatif sans emploi exclamatif en tête. */
const INTERROGATIFS_SANS_EXCLAMATION = new Set([
	'où',
	'quand',
	'pourquoi',
	'comment',
	'qui',
	'quoi',
]);
const estInterrogativeSansPoint = (s: string): boolean =>
	/est-ce qu/i.test(net(s)) ||
	inversions(s).length > 0 ||
	INTERROGATIFS_SANS_EXCLAMATION.has(motsDe(s)[0] ?? '');

/* LISTE DE GARDE (critère 18, décision A1) : sans son point, un impératif est indécidable
   (« Range ta chambre » : ordre calme ou crié ?), donc le corpus de « Exclamative ou non ? »
   n'en a aucun. On ne reconnaît pas un impératif en général sans analyse ; on attrape ceux
   qu'un corpus CM1 écrirait : un verbe courant à l'impératif en tête (2e du singulier,
   1re et 2e du pluriel), une négation sans sujet en tête (« Ne cours pas »), un pronom
   complément accroché au premier mot (« Regarde-moi », « Vas-y »). Liste NON exhaustive :
   la compléter si un impératif passe à travers. Écartés car faux amis en tête de phrase :
   « Entre » (préposition), « Tiens » (interjection). */
const IMPERATIFS_EN_TETE = new Set(
	[
		'regarde regardons regardez',
		'range rangeons rangez',
		'mange mangeons mangez',
		'écoute écoutons écoutez',
		'arrête arrêtons arrêtez',
		'ferme fermons fermez',
		'ouvre ouvrons ouvrez',
		'lave lavons lavez',
		'pose posons posez',
		'donne donnons donnez',
		'porte portons portez',
		'chante chantons chantez',
		'joue jouons jouez',
		'travaille travaillons travaillez',
		'rentre rentrons rentrez',
		'avance avançons avancez',
		'cherche cherchons cherchez',
		'aide aidons aidez',
		'laisse laissons laissez',
		'montre montrons montrez',
		'tourne tournons tournez',
		'marche marchons marchez',
		'parle parlons parlez',
		'monte montons montez',
		'répète répétons répétez',
		'essaie essayons essayez',
		'recommence recommençons recommencez',
		'continue continuons continuez',
		'prends prenons prenez',
		'apprends apprenons apprenez',
		'viens venons venez',
		'reviens revenons revenez',
		'va allons allez',
		'fais faisons faites',
		'mets mettons mettez',
		'dis disons dites',
		'sois soyons soyez',
		'aie ayons ayez',
		'attends attendons attendez',
		'descends descendons descendez',
		'cours courons courez',
		'bois buvons buvez',
		'lis lisons lisez',
		'écris écrivons écrivez',
		'sors sortons sortez',
		'pars partons partez',
		'finis finissons finissez',
		'choisis choisissons choisissez',
		'réfléchis réfléchissons réfléchissez',
	]
		.join(' ')
		.split(' '),
);

/** Le premier mot d'un impératif reconnu par la liste de garde, ou `null`. */
function imperatifEnTete(phrase: string): string | null {
	const premier = motsDe(phrase)[0] ?? '';
	if (IMPERATIFS_EN_TETE.has(premier)) return premier;
	// « N'as-tu pas faim » est une interrogative négative, pas un ordre.
	if ((premier === 'ne' || premier === "n'") && inversions(phrase).length === 0) return premier;
	if (/-(?:moi|toi|le|la|les|lui|leur|en|y)$/.test(premier)) return premier;
	return null;
}

/* ============================================================
   Contrôles par item (partagés par les tests et leurs témoins)
   ============================================================ */
/** Critère 4 : « Comment la question est-elle posée ? » — trois étiquettes, la réponse
    est celle de la tournure qu'on LIT sur la phrase. */
function ecartsIdentification(v: Vue): string[] {
	const q = phraseDe(v.brut);
	const choix = v.choix ?? [];
	const pb: string[] = [];
	if (choix.length !== 3) pb.push(`${choix.length} étiquette(s) au lieu de 3 : « ${q} »`);
	if (!choix.includes(v.reponse)) pb.push(`réponse hors des étiquettes : « ${q} »`);
	const lue = tournureDe(q);
	const annoncee = tournureDeEtiquette(v.reponse);
	if (annoncee !== lue)
		pb.push(`« ${q} » se lit « ${lue} », la réponse attendue dit « ${v.reponse} »`);
	return pb;
}

/** Critère 5 (+ grille 2 × 2) : « Transforme en question ». */
function ecartsTransfoInterrogative(v: Vue): string[] {
	const decl = phraseDe(v.brut);
	const choix = v.choix ?? [];
	const demandees = tournuresDemandees(`${v.consigne} ${v.brut}`);
	if (demandees.length !== 1 || demandees[0] === 'point')
		return [
			`tournure demandée illisible ou interdite (${demandees.join(', ') || 'aucune'}) : « ${net(v.consigne)} » | « ${net(v.brut)} »`,
		];
	const cible = demandees[0];
	const pb: string[] = [];
	if (choix.length !== 4) pb.push(`${choix.length} proposition(s) au lieu de 4 : « ${decl} »`);
	if (new Set(choix.map(cmp)).size !== choix.length)
		pb.push(`propositions en double : « ${decl} »`);
	for (const c of choix) if (!cmp(c).endsWith('?')) pb.push(`proposition sans « ? » : « ${c} »`);
	const justes = choix.filter((c) => cmp(c) === cmp(v.reponse));
	if (justes.length !== 1)
		pb.push(`${justes.length} proposition(s) égale(s) à la réponse : « ${decl} »`);
	if (tournureDe(v.reponse) !== cible)
		pb.push(`réponse « ${v.reponse} » qui n'est pas en « ${cible} »`);
	const sens = motsDuSens(decl);
	const enCible = choix.filter((c) => tournureDe(c) === cible);
	const memeSens = choix.filter((c) => egaux(motsDuSens(c), sens));
	const lesDeux = enCible.filter((c) => egaux(motsDuSens(c), sens));
	if (enCible.length !== 2)
		pb.push(`grille : ${enCible.length} proposition(s) en « ${cible} » au lieu de 2 : « ${decl} »`);
	if (memeSens.length !== 2)
		pb.push(`grille : ${memeSens.length} proposition(s) au même sens au lieu de 2 : « ${decl} »`);
	if (lesDeux.length !== 1 || cmp(lesDeux[0]) !== cmp(v.reponse))
		pb.push(
			`la seule proposition en « ${cible} » ET au même sens doit être la réponse (${lesDeux.length} trouvée(s)) : « ${decl} »`,
		);
	if (cible === 'est-ce que' && cmp(v.reponse) !== cmp(versionEstCeQue(decl)))
		pb.push(`« ${decl} » → « ${v.reponse} », attendu « ${versionEstCeQue(decl)} »`);
	return pb;
}

/** Critère 18 + A1 : « Exclamative ou non ? » — rien ne trahit le point caché. */
function ecartsPointCache(v: Vue): string[] {
	const p = phraseDe(v.brut);
	const pb: string[] = [];
	if (/[.!?…]$/.test(p)) pb.push(`point final visible : « ${p} »`);
	if (/[!?]/.test(p)) pb.push(`« ! » ou « ? » visible : « ${p} »`);
	const lu = net(v.parle);
	if (lu.includes('!')) pb.push(`« ! » dans le texte lu : « ${lu} »`);
	const i = lu.indexOf(p);
	if (p !== '' && i >= 0 && /^\s*\?/.test(lu.slice(i + p.length)))
		pb.push(`« ? » lu juste après la phrase : « ${lu} »`);
	if (!/point final est caché/i.test(net(v.consigne)))
		pb.push(`consigne d'item sans « point final est caché » : « ${net(v.consigne)} »`);
	return pb;
}

/** Critère 8 + A2 : « Transforme en exclamative ». */
function ecartsTransfoExclamative(v: Vue): string[] {
	const decl = phraseDe(v.brut);
	const choix = v.choix ?? [];
	const familles = famillesDemandees(`${v.consigne} ${v.brut}`);
	if (familles.length !== 1)
		return [
			`mot exclamatif demandé illisible (${familles.join(', ') || 'aucun'}) : « ${net(v.consigne)} » | « ${net(v.brut)} »`,
		];
	const famille = familles[0];
	const pb: string[] = [];
	if (!/[^.]\.$/.test(decl) || /[?!]/.test(decl))
		pb.push(`la phrase à transformer n'est pas une déclarative : « ${decl} »`);
	if (choix.length !== 4) pb.push(`${choix.length} proposition(s) au lieu de 4 : « ${decl} »`);
	if (new Set(choix.map(cmp)).size !== choix.length)
		pb.push(`propositions en double : « ${decl} »`);
	for (const c of choix) {
		if (!cmp(c).endsWith('!')) pb.push(`proposition sans « ! » : « ${c} »`);
		if (familleEnTete(c) === undefined)
			pb.push(`proposition sans mot exclamatif en tête : « ${c} »`);
	}
	const justes = choix.filter((c) => cmp(c) === cmp(v.reponse));
	if (justes.length !== 1)
		pb.push(`${justes.length} proposition(s) égale(s) à la réponse : « ${decl} »`);
	if (familleEnTete(v.reponse) !== famille)
		pb.push(`« ${famille} » demandé, la réponse « ${v.reponse} » ne commence pas par lui`);
	const enCible = choix.filter((c) => familleEnTete(c) === famille);
	if (enCible.length !== 2)
		pb.push(
			`grille : ${enCible.length} proposition(s) en « ${famille} » au lieu de 2 : « ${decl} »`,
		);
	if (famille !== 'quel') {
		const memeSens = enCible.filter((c) => memeSensExclamatif(c, decl));
		if (memeSens.length !== 1 || cmp(memeSens[0]) !== cmp(v.reponse))
			pb.push(
				`la seule proposition en « ${famille} » au même sens doit être la réponse (${memeSens.length} trouvée(s)) : « ${decl} » → « ${v.reponse} »`,
			);
	}
	return pb;
}

/* Champs d'un item qui ne s'impriment pas comme énoncé : la réponse (corrigé), les
   propositions (cases à cocher), le texte lu, la mécanique. Tout autre champ texte est
   imprimé avec l'item. */
const NON_IMPRIMES = new Set([
	'answer',
	'answers',
	'choices',
	'choicesView',
	'parle',
	'_lesson',
	'kind',
]);
function texteImprimable(item: Item): string {
	return Object.entries(item)
		.filter(([k, v]) => !NON_IMPRIMES.has(k) && typeof v === 'string')
		.map(([, v]) => String(v))
		.join(' ');
}

/* Textes qu'une leçon montre en dehors de ses items. */
function textesDeLecon(l: LessonDef): string[] {
	return [
		l.label,
		...Object.values(l.labelNiveau ?? {}),
		l.labelImpression ?? '',
		...Object.values(l.labelImpressionNiveau ?? {}),
		consignePourNiveau(l.exerciseType, 'cm1') ?? '',
		JSON.stringify(l.etayage ?? []),
	];
}

/* ============================================================
   Critère 1 — catalogue
   ============================================================ */
describe('#759 critère 1 : quatre leçons CM1 au catalogue de grammaire, rubrique « Les phrases »', () => {
	it('critère 1 : les quatre ids figurent au catalogue CM1 de fr-grammaire', () => {
		const cm1 = getLessonsByCategory('fr-grammaire', 'cm1').map((l) => l.id);
		expect(
			IDS.filter((id) => !cm1.includes(id)),
			'absentes du catalogue CM1',
		).toEqual([]);
	});

	it('critère 1 : aucune des quatre n’est proposée au CE2', () => {
		const ce2 = getLessonsByCategory('fr-grammaire', 'ce2').map((l) => l.id);
		expect(IDS.filter((id) => ce2.includes(id))).toEqual([]);
	});

	for (const id of IDS)
		it(`critère 1 : ${id} — libellé « ${LIBELLES[id]} », CM1 seul, rubrique, hors sprint, QCM seul`, () => {
			const l = lecon(id);
			expect(net(l.labelNiveau?.cm1 ?? l.label)).toBe(LIBELLES[id]);
			expect(l.subject).toBe('francais');
			expect(l.category).toBe('fr-grammaire');
			expect(l.levels).toEqual(['cm1']);
			expect(l.rubrique).toBe('Les phrases');
			expect(l.excludeFromSprint, 'sprint exclu (décisions)').toBe(true);
			expect(l.exerciseType.modes?.length ?? 1, 'un seul mode').toBe(1);
			const ex = withSeed(1, () => l.exerciseType.generate({ level: 'cm1', mode: modesDe(l)[0] }));
			expect(ex.type).toBe('qcm');
		});

	it('critère 1 : ordre pédagogique CM1 — « Quel type de phrase ? » reste en tête, chaque leçon de reconnaissance précède sa transformation', () => {
		const ordre = ORDRE_LECONS.francais.cm1 ?? [];
		const rang = (id: string): number => ordre.indexOf(id);
		expect(ordre[0]).toBe('fr-gram-type-phrase');
		expect(
			IDS.filter((id) => rang(id) < 0),
			'absentes de l’ordre CM1',
		).toEqual([]);
		expect(rang('fr-gram-type-phrase')).toBeLessThan(rang(INTERRO));
		expect(rang(INTERRO)).toBeLessThan(rang(TRANSFO_INTERRO));
		expect(rang('fr-gram-transfo-negative')).toBeLessThan(rang(EXCLAM));
		expect(rang(EXCLAM)).toBeLessThan(rang(TRANSFO_EXCLAM));
	});
});

/* ============================================================
   Critères 2 et 3 — partie logique
   ============================================================ */
describe('#759 critères 2 et 3 : items exploitables, fiche faisable sur papier', () => {
	for (const id of IDS)
		it(`critère 2 : ${id} — chaque tirage a un énoncé, une réponse, et la réponse est parmi les choix`, () => {
			const l = lecon(id);
			const ecarts: string[] = [];
			for (const mode of modesDe(l))
				for (let g = 1; g <= 60; g++) {
					const v = vueDe(
						withSeed(g, () => l.exerciseType.generate({ level: 'cm1', mode })),
						mode,
					);
					if (net(v.brut) === '') ecarts.push(`graine ${g} : énoncé vide`);
					if (net(v.reponse) === '') ecarts.push(`graine ${g} : réponse vide`);
					if (!(v.choix ?? []).includes(v.reponse))
						ecarts.push(`graine ${g} : réponse hors des choix`);
					const item = withSeed(g, () => genLessonItem(l, 'cm1', mode));
					if (net(item.text) === '') ecarts.push(`graine ${g} : item de fiche sans énoncé`);
					if (String(item.answer).trim() === '') ecarts.push(`graine ${g} : item sans réponse`);
					if (!(item.choices ?? []).includes(String(item.answer)))
						ecarts.push(`graine ${g} : item dont la réponse n'est pas parmi les cases`);
				}
			sansEcart(ecarts, id);
		});

	/* Radicaux du brief, bornés par une lettre à gauche (« attaché » n'est pas « touché »). */
	const GESTE_ECRAN = /(?<!\p{L})(?:touch|cliqu|clic|gliss|appui|appuy|tap|sélectionn)/iu;
	for (const id of IDS)
		it(`critère 3 : ${id} — la consigne de fiche existe et ne demande aucun geste d’écran`, () => {
			const c = net(consignePourNiveau(lecon(id).exerciseType, 'cm1') ?? '');
			expect(c, 'consigne de fiche').not.toBe('');
			expect(GESTE_ECRAN.exec(c)?.[0] ?? null, `geste dans « ${c} »`).toBeNull();
		});

	/* La façon demandée change d'un item à l'autre, et la consigne de fiche est commune
	   (« de la façon demandée ») : sur papier, c'est donc l'ITEM qui doit la porter. Sans
	   elle, deux propositions ont le même sens et l'enfant ne peut pas choisir — le corrigé
	   serait arbitraire. La consigne d'écran d'un exercice (`consigne`) ne descend pas dans
	   l'item de fiche. */
	it('critère 3 : « Transforme en question » — l’item imprimé nomme la tournure demandée, celle de la réponse', () => {
		const ecarts: string[] = [];
		for (const item of itemsDe(TRANSFO_INTERRO)) {
			const t = texteImprimable(item);
			const demandees = tournuresDemandees(t);
			const deLaReponse = tournureDe(String(item.answer));
			if (demandees.length !== 1 || demandees[0] !== deLaReponse)
				ecarts.push(
					`imprimé « ${net(t)} » : demande ${demandees.join(', ') || 'rien'}, réponse en « ${deLaReponse} »`,
				);
		}
		sansEcart(ecarts, 'tournure absente ou fausse sur la fiche');
	});

	it('critère 3 : « Transforme en exclamative » — l’item imprimé nomme le mot exclamatif demandé, celui de la réponse', () => {
		const ecarts: string[] = [];
		for (const item of itemsDe(TRANSFO_EXCLAM)) {
			const t = texteImprimable(item);
			const demandees = famillesDemandees(t);
			const deLaReponse = familleEnTete(String(item.answer));
			if (demandees.length !== 1 || demandees[0] !== deLaReponse)
				ecarts.push(
					`imprimé « ${net(t)} » : demande ${demandees.join(', ') || 'rien'}, réponse en « ${deLaReponse ?? '?'} »`,
				);
		}
		sansEcart(ecarts, 'mot exclamatif absent ou faux sur la fiche');
	});
});

/* ============================================================
   Critère 4 — « Comment la question est-elle posée ? »
   ============================================================ */
describe('#759 critère 4 : reconnaître comment une question est posée', () => {
	it('critère 4 : trois étiquettes, toujours les mêmes, dont « seulement le point d’interrogation »', () => {
		const vues = echantillon(INTERRO);
		const jeux = new Set(vues.map((v) => JSON.stringify([...(v.choix ?? [])].sort())));
		expect(jeux.size, 'un seul jeu d’étiquettes').toBe(1);
		const etiquettes = vues[0].choix ?? [];
		expect(etiquettes).toHaveLength(3);
		expect(new Set(etiquettes).size).toBe(3);
		expect(
			etiquettes.map(tournureDeEtiquette).sort(),
			'une étiquette par tournure (point seul, est-ce que, inversion)',
		).toEqual(['est-ce que', 'inversion', 'point']);
	});

	it('critère 4 : la réponse attendue est la tournure qu’on lit sur la question', () => {
		sansEcart(echantillon(INTERRO).flatMap(ecartsIdentification), 'étiquette fausse');
	});

	it('critère 4 : les trois tournures sont tirées (au moins 15 % chacune)', () => {
		const vues = echantillon(INTERRO);
		for (const t of ['point', 'est-ce que', 'inversion'] as const) {
			const n = vues.filter((v) => tournureDeEtiquette(v.reponse) === t).length;
			expect(n / vues.length, t).toBeGreaterThanOrEqual(0.15);
		}
	});

	it('critère 4 : la consigne de fiche dit « seulement le point d’interrogation »', () => {
		const c = net(consignePourNiveau(lecon(INTERRO).exerciseType, 'cm1') ?? '');
		expect(c.toLowerCase()).toContain("seulement le point d'interrogation");
	});

	for (const id of [INTERRO, TRANSFO_INTERRO])
		it(`critère 4 : ${id} — aucun texte affiché ne dit « intonation »`, () => {
			const l = lecon(id);
			const textes = [
				...textesDeLecon(l),
				...echantillon(id).flatMap((v) => [
					v.brut,
					v.consigne,
					v.explication,
					v.parle,
					...(v.choix ?? []),
				]),
				...itemsDe(id).map(texteImprimable),
			];
			sansEcart(textes.filter((t) => /intonation/i.test(t)).map(net), '« intonation » affiché');
		});

	it('critère 4 : uniquement des questions fermées (aucun où, quand, pourquoi, comment, combien, qui, que, quel…)', () => {
		const ecarts = echantillon(INTERRO).flatMap((v) => {
			const q = phraseDe(v.brut);
			const w = questionOuverte(q);
			return w ? [`« ${w} » : « ${q} »`] : [];
		});
		sansEcart(ecarts, 'question ouverte');
	});
});

/* ============================================================
   Critères 5 et 6 — « Transforme en question »
   ============================================================ */
describe('#759 critères 5 et 6 : transformer une déclarative en question', () => {
	it('critère 5 : la consigne impose « est-ce que » ou l’inversion ; quatre propositions en « ? », une seule juste (grille 2 × 2)', () => {
		sansEcart(echantillon(TRANSFO_INTERRO).flatMap(ecartsTransfoInterrogative), 'item');
	});

	it('critère 5 : les deux cibles sont demandées, jamais « seulement le point d’interrogation »', () => {
		const vues = echantillon(TRANSFO_INTERRO);
		const cibles = vues.map((v) => tournuresDemandees(`${v.consigne} ${v.brut}`).join('+'));
		expect(cibles.filter((c) => c.includes('point'))).toEqual([]);
		for (const t of ['est-ce que', 'inversion']) {
			const n = cibles.filter((c) => c === t).length;
			expect(n / vues.length, t).toBeGreaterThanOrEqual(0.15);
		}
	});

	/* Relecture `redacteur-contenu-francais` du 31/12 : « vous » peut être le vouvoiement de la
	   personne qu'on tutoie. Une proposition « tu → vous » garde alors le sens de la
	   déclarative, et deux propositions dans la tournure demandée se défendent (critère 5 :
	   une seule juste). Le sujet changé de la grille passe donc par une autre personne. */
	it('critère 5 : aucune proposition ne passe de « tu » à « vous », ni de « vous » à « tu »', () => {
		const aMot = (s: string, mot: string): boolean =>
			new RegExp(`(?<!\\p{L})${mot}(?!\\p{L})`, 'iu').test(net(s));
		const ecarts: string[] = [];
		for (const v of echantillon(TRANSFO_INTERRO)) {
			const decl = phraseDe(v.brut);
			const sujet = net(decl).split(/\s+/)[0]?.toLowerCase();
			const autre = sujet === 'tu' ? 'vous' : sujet === 'vous' ? 'tu' : null;
			if (!autre) continue;
			for (const c of v.choix ?? []) if (aMot(c, autre)) ecarts.push(`« ${decl} » → « ${c} »`);
		}
		sansEcart([...new Set(ecarts)], 'tutoiement devenu vouvoiement (ou l’inverse)');
	});

	it('critère 5 : la phrase à transformer est une déclarative à sujet pronom (ni « je », ni nom)', () => {
		sansEcart(
			echantillon(TRANSFO_INTERRO).flatMap((v) => fautesDeclarativeAPronom(phraseDe(v.brut))),
			'déclarative',
		);
	});

	it('critère 6 : toute version inversée porte un trait d’union entre verbe et sujet', () => {
		const ecarts: string[] = [];
		for (const v of echantillon(INTERRO)) {
			const q = phraseDe(v.brut);
			if (tournureDeEtiquette(v.reponse) === 'inversion' && !q.includes('-'))
				ecarts.push(`identification : « ${q} »`);
		}
		for (const v of echantillon(TRANSFO_INTERRO)) {
			const [cible] = tournuresDemandees(`${v.consigne} ${v.brut}`);
			if (cible === 'inversion' && inversions(v.reponse).length === 0)
				ecarts.push(`transformation : « ${v.reponse} »`);
		}
		sansEcart(ecarts, 'inversion sans trait d’union');
	});

	it('critère 6 : au moins 5 phrases inversées différentes portent « -t- », et « -t- » figure parmi les propositions', () => {
		const avecT = new Set<string>();
		for (const v of echantillon(INTERRO)) {
			const q = phraseDe(v.brut);
			if (tournureDeEtiquette(v.reponse) === 'inversion' && q.includes('-t-')) avecT.add(cmp(q));
		}
		let propositionsAvecT = 0;
		for (const v of echantillon(TRANSFO_INTERRO)) {
			if (tournureDe(v.reponse) === 'inversion' && v.reponse.includes('-t-'))
				avecT.add(cmp(v.reponse));
			propositionsAvecT += (v.choix ?? []).filter((c) => c.includes('-t-')).length;
		}
		expect(avecT.size, [...avecT].join(' | ')).toBeGreaterThanOrEqual(5);
		expect(propositionsAvecT).toBeGreaterThan(0);
	});

	it("critère 6 : aucune faute d'inversion affichée (« -t- » à sa place, jamais « -t' », jamais « aime-il »)", () => {
		const phrases = [
			...echantillon(INTERRO).map((v) => phraseDe(v.brut)),
			...echantillon(TRANSFO_INTERRO).flatMap((v) => v.choix ?? []),
		];
		sansEcart(phrases.flatMap(fautesInversion), 'inversion fautive');
	});
});

/* ============================================================
   Critère 17 — ce qui ne doit pas arriver (interrogative)
   ============================================================ */
describe('#759 critère 17 : interrogative — ni indirecte, ni sujet nominal, ni réussie au seul « ? »', () => {
	it('critère 17 : toute question d’identification finit par « ? » — le signe ne départage aucune tournure', () => {
		sansEcart(
			echantillon(INTERRO)
				.map((v) => phraseDe(v.brut))
				.filter((q) => !cmp(q).endsWith('?'))
				.map((q) => `« ${q} »`),
			'question sans « ? »',
		);
	});

	it('critère 17 : aucune inversion avec un sujet nominal, aucune en « -je »', () => {
		const phrases = [
			...echantillon(INTERRO).map((v) => phraseDe(v.brut)),
			...echantillon(TRANSFO_INTERRO).flatMap((v) => v.choix ?? []),
		];
		sansEcart(
			phrases
				.flatMap(fautesInversion)
				.filter((e) => e.includes('sujet nominal') || e.includes('-je')),
			'inversion',
		);
	});

	it('critère 17 : aucune interrogative indirecte (« demande », « si » + pronom en cours de phrase)', () => {
		const phrases = [
			...echantillon(INTERRO).map((v) => phraseDe(v.brut)),
			...echantillon(TRANSFO_INTERRO).flatMap((v) => [phraseDe(v.brut), ...(v.choix ?? [])]),
		];
		sansEcart(
			phrases.flatMap((p) => {
				const indice = interrogativeIndirecte(p);
				return indice ? [`« ${indice} » : « ${p} »`] : [];
			}),
			'interrogative indirecte',
		);
	});

	it('critère 17 : aucune proposition de transformation n’est une question ouverte', () => {
		sansEcart(
			echantillon(TRANSFO_INTERRO).flatMap((v) =>
				(v.choix ?? []).flatMap((c) => {
					const w = questionOuverte(c);
					return w ? [`« ${w} » : « ${c} »`] : [];
				}),
			),
			'question ouverte',
		);
	});
});

/* ============================================================
   Critères 7 et 18 — « Exclamative ou non ? »
   ============================================================ */
describe('#759 critères 7 et 18 : exclamative ou non, point final caché', () => {
	it('critère 7 : deux étiquettes, « Exclamative » et « Non exclamative »', () => {
		sansEcart(
			echantillon(EXCLAM)
				.filter(
					(v) =>
						JSON.stringify([...(v.choix ?? [])].sort()) !==
						JSON.stringify(['Exclamative', 'Non exclamative']),
				)
				.map((v) => `${JSON.stringify(v.choix)} : « ${phraseDe(v.brut)} »`),
			'étiquettes',
		);
	});

	it('critère 7 : les deux réponses sont tirées (au moins 25 % chacune)', () => {
		const vues = echantillon(EXCLAM);
		for (const r of ['Exclamative', 'Non exclamative']) {
			const n = vues.filter((v) => v.reponse === r).length;
			expect(n / vues.length, r).toBeGreaterThanOrEqual(0.25);
		}
	});

	it('critère 7 : indépendant de la négation — des négatives parmi les exclamatives ET parmi les non-exclamatives', () => {
		const vues = echantillon(EXCLAM);
		const negatives = (r: string): string[] =>
			vues
				.filter((v) => v.reponse === r && estNegative(phraseDe(v.brut)))
				.map((v) => phraseDe(v.brut));
		expect(negatives('Exclamative').length, 'exclamatives négatives').toBeGreaterThan(0);
		expect(negatives('Non exclamative').length, 'non-exclamatives négatives').toBeGreaterThan(0);
	});

	it('critère 7 : indépendant du type — au moins une interrogative parmi les non-exclamatives', () => {
		const interrogatives = echantillon(EXCLAM).filter(
			(v) => v.reponse === 'Non exclamative' && estInterrogativeSansPoint(phraseDe(v.brut)),
		);
		expect(interrogatives.length).toBeGreaterThan(0);
	});

	it('critère 7 : piège — « quel » apparaît dans les deux camps (« Quel âge as-tu » / « Quel grand garçon »)', () => {
		const vues = echantillon(EXCLAM);
		const avecQuel = (r: string): number =>
			vues.filter((v) => v.reponse === r && familleEnTete(phraseDe(v.brut)) === 'quel').length;
		expect(avecQuel('Exclamative'), 'exclamatives en « quel »').toBeGreaterThan(0);
		expect(avecQuel('Non exclamative'), 'non-exclamatives en « quel »').toBeGreaterThan(0);
	});

	it('critère 18 (A1) : aucune phrase affichée ni lue ne trahit son point final ; la consigne d’item dit « point final est caché »', () => {
		sansEcart(echantillon(EXCLAM).flatMap(ecartsPointCache), 'point trahi');
	});

	it('critère 18 (A1) : sur la fiche aussi, la phrase s’imprime sans son point final', () => {
		sansEcart(
			itemsDe(EXCLAM)
				.map((item) => phraseDe(item.text))
				.filter((p) => /[.!?…]$/.test(p) || /[!?]/.test(p))
				.map((p) => `« ${p} »`),
			'point imprimé',
		);
	});

	it('critère 18 (A1) : la consigne de fiche dit « point final est caché »', () => {
		const c = net(consignePourNiveau(lecon(EXCLAM).exerciseType, 'cm1') ?? '');
		expect(c).toMatch(/point final est caché/i);
	});

	it('critère 18 : toute exclamative porte un mot exclamatif (quel, comme, que…) — sans point, sinon elle ne serait pas décidable', () => {
		sansEcart(
			echantillon(EXCLAM)
				.filter((v) => v.reponse === 'Exclamative' && !porteMarqueExclamative(phraseDe(v.brut)))
				.map((v) => `« ${phraseDe(v.brut)} »`),
			'exclamative sans mot exclamatif',
		);
	});

	it('critère 18 (A1) : aucun impératif (liste de garde), indécidable sans son point', () => {
		sansEcart(
			echantillon(EXCLAM).flatMap((v) => {
				const p = phraseDe(v.brut);
				const w = imperatifEnTete(p);
				return w ? [`« ${w} » : « ${p} »`] : [];
			}),
			'impératif',
		);
	});
});

/* ============================================================
   Critères 8 et 18 — « Transforme en exclamative »
   ============================================================ */
describe('#759 critères 8 et 18 : transformer une déclarative en exclamative', () => {
	it('critère 8 (A2) : le mot exclamatif est imposé ; quatre propositions en « ! », toutes avec un mot exclamatif en tête, une seule juste', () => {
		sansEcart(echantillon(TRANSFO_EXCLAM).flatMap(ecartsTransfoExclamative), 'item');
	});

	it('critère 8 : « comme », « quel » et « que » sont chacun demandés', () => {
		const vues = echantillon(TRANSFO_EXCLAM);
		const demandes = new Set(vues.flatMap((v) => famillesDemandees(`${v.consigne} ${v.brut}`)));
		expect([...demandes].sort()).toEqual(['comme', 'que', 'quel']);
	});
});

/* ============================================================
   Témoins des détecteurs (verts dès maintenant) : chacun montre un cas que le contrôle
   doit attraper ET un cas qu'il doit laisser passer. Sans eux, un contrôle trop large
   rougirait sur un item juste, et un contrôle aveugle serait vert à vide.
   ============================================================ */
describe('#759 témoins : les détecteurs attrapent ce qu’il faut, et seulement ça', () => {
	it('témoin : tournure lue sur la phrase', () => {
		expect(tournureDe("Est-ce qu'il vient ?")).toBe('est-ce que');
		expect(tournureDe('Est-ce que tu viens ?')).toBe('est-ce que');
		expect(tournureDe('Viens-tu ce soir ?')).toBe('inversion');
		expect(tournureDe('A-t-elle faim ?')).toBe('inversion');
		expect(tournureDe('Tu viens ce soir ?')).toBe('point');
		expect(tournureDe('Tu viens cet après-midi ?')).toBe('point');
		expect(tournureDeEtiquette('Seulement le point d’interrogation')).toBe('point');
		expect(tournureDeEtiquette('Avec « est-ce que »')).toBe('est-ce que');
		expect(tournureDeEtiquette('Le sujet est après le verbe (inversion)')).toBe('inversion');
	});

	it('témoin : fautes d’inversion — attrapées', () => {
		expect(fautesInversion('Aime-il le foot ?')).not.toEqual([]);
		expect(fautesInversion("A-t'il faim ?")).not.toEqual([]);
		expect(fautesInversion('Vient-t-il ce soir ?')).not.toEqual([]);
		expect(fautesInversion('Viens-t-tu ?')).not.toEqual([]);
		expect(fautesInversion('Paul vient-il ce soir ?').join()).toContain('sujet nominal');
		expect(fautesInversion('Le chat dort-il ?').join()).toContain('sujet nominal');
		expect(fautesInversion('Puis-je entrer ?').join()).toContain('-je');
	});

	it('témoin : inversions justes — laissées passer', () => {
		for (const q of [
			'Mange-t-il sa soupe ?',
			'Va-t-elle à la piscine ?',
			'A-t-on le temps ?',
			'Vient-il ce soir ?',
			'Prend-il le bus ?',
			'Viens-tu ce soir ?',
			'Aiment-ils le foot ?',
			'Y a-t-il du pain ?',
			"L'aimes-tu ?",
			'Est-ce que tu viens ?',
			'Tu viens ce soir ?',
		])
			expect(fautesInversion(q), q).toEqual([]);
	});

	it('témoin : question ouverte et interrogative indirecte', () => {
		expect(questionOuverte('Où vas-tu ?')).toBe('où');
		expect(questionOuverte('Tu vas où ?')).toBe('où');
		expect(questionOuverte("Qu'est-ce que tu manges ?")).toBe("qu'");
		expect(questionOuverte('À quelle heure pars-tu ?')).toBe('quelle');
		expect(questionOuverte('Quand viens-tu ?')).toBe('quand');
		expect(questionOuverte('Est-ce que tu viens ?')).toBeNull();
		expect(questionOuverte('Viens-tu ce soir ?')).toBeNull();
		expect(questionOuverte('A-t-il faim ?')).toBeNull();
		expect(interrogativeIndirecte('Je me demande si tu viens.')).not.toBeNull();
		expect(interrogativeIndirecte("Dis-moi s'il vient.")).not.toBeNull();
		expect(interrogativeIndirecte('Je ne sais pas si elle vient.')).not.toBeNull();
		expect(interrogativeIndirecte('Tu viens ce soir ?')).toBeNull();
		expect(interrogativeIndirecte('Est-ce que tu viens ?')).toBeNull();
	});

	it('témoin : déclarative à sujet pronom et version « est-ce que » calculée', () => {
		expect(fautesDeclarativeAPronom('Il aime le foot.')).toEqual([]);
		expect(fautesDeclarativeAPronom('Je viens ce soir.')).not.toEqual([]);
		expect(fautesDeclarativeAPronom('Paul vient ce soir.')).not.toEqual([]);
		expect(fautesDeclarativeAPronom('Il aime le foot')).not.toEqual([]);
		expect(versionEstCeQue('Il aime le foot.')).toBe("Est-ce qu'il aime le foot ?");
		expect(versionEstCeQue('Tu viens ce soir.')).toBe('Est-ce que tu viens ce soir ?');
		expect(versionEstCeQue('On part demain.')).toBe("Est-ce qu'on part demain ?");
	});

	/* L'exemple du pédagogue (§2), tel quel : il doit passer. */
	const transfoJuste = (consigne: string, reponse: string): Vue =>
		fab('« Il aime le foot. »', reponse, {
			consigne,
			choix: [
				'Aime-t-il le foot ?',
				'Aimait-il le foot ?',
				"Est-ce qu'il aime le foot ?",
				"Est-ce qu'il aimait le foot ?",
			],
		});

	it('témoin : « Transforme en question » — l’exemple du pédagogue passe, pour les deux cibles', () => {
		expect(
			ecartsTransfoInterrogative(
				transfoJuste(
					'Transforme en question en plaçant le sujet après le verbe.',
					'Aime-t-il le foot ?',
				),
			),
		).toEqual([]);
		expect(
			ecartsTransfoInterrogative(
				transfoJuste('Transforme en question avec « est-ce que ».', "Est-ce qu'il aime le foot ?"),
			),
		).toEqual([]);
	});

	it('témoin : « Transforme en question » — chaque défaut est attrapé', () => {
		const inv = 'Transforme en question en plaçant le sujet après le verbe.';
		// Cible « seulement le point » : interdite.
		expect(
			ecartsTransfoInterrogative(
				transfoJuste(
					"Transforme en question avec seulement le point d'interrogation.",
					'Aime-t-il le foot ?',
				),
			),
		).not.toEqual([]);
		// Aucune tournure nommée.
		expect(
			ecartsTransfoInterrogative(transfoJuste('Transforme en question.', 'Aime-t-il le foot ?')),
		).not.toEqual([]);
		// Mauvaise réponse stockée (sens changé).
		expect(ecartsTransfoInterrogative(transfoJuste(inv, 'Aimait-il le foot ?'))).not.toEqual([]);
		// « bonne + autres tournures » : l'inversion se repère sans transformer.
		const sansGrille = fab('« Il aime le foot. »', 'Aime-t-il le foot ?', {
			consigne: inv,
			choix: [
				'Aime-t-il le foot ?',
				"Est-ce qu'il aime le foot ?",
				'Il aime le foot ?',
				"Est-ce qu'il aimait le foot ?",
			],
		});
		expect(ecartsTransfoInterrogative(sansGrille).join()).toContain('grille');
		// Une proposition qui ne finit pas par « ? ».
		const sansPoint = fab('« Il aime le foot. »', 'Aime-t-il le foot ?', {
			consigne: inv,
			choix: [
				'Aime-t-il le foot ?',
				'Aimait-il le foot.',
				"Est-ce qu'il aime le foot ?",
				"Est-ce qu'il aimait le foot ?",
			],
		});
		expect(ecartsTransfoInterrogative(sansPoint)).not.toEqual([]);
		// « Est-ce que » sans élision.
		const sansElision = fab('« Il aime le foot. »', 'Est-ce que il aime le foot ?', {
			consigne: 'Transforme en question avec « est-ce que ».',
			choix: [
				'Est-ce que il aime le foot ?',
				'Est-ce que il aimait le foot ?',
				'Aime-t-il le foot ?',
				'Aimait-il le foot ?',
			],
		});
		expect(ecartsTransfoInterrogative(sansElision)).not.toEqual([]);
	});

	it('témoin : « Comment la question est-elle posée ? » — étiquette juste acceptée, fausse refusée', () => {
		const etiquettes = [
			"Seulement le point d'interrogation",
			'Avec « est-ce que »',
			'Le sujet est après le verbe (inversion)',
		];
		const item = (q: string, r: string): Vue => fab(`« ${q} »`, r, { choix: etiquettes });
		expect(ecartsIdentification(item('Viens-tu ce soir ?', etiquettes[2]))).toEqual([]);
		expect(ecartsIdentification(item('Tu viens ce soir ?', etiquettes[0]))).toEqual([]);
		expect(ecartsIdentification(item("Est-ce qu'il vient ?", etiquettes[1]))).toEqual([]);
		expect(ecartsIdentification(item('Viens-tu ce soir ?', etiquettes[0]))).not.toEqual([]);
		expect(ecartsIdentification(item('Tu viens ce soir ?', etiquettes[2]))).not.toEqual([]);
	});

	it('témoin : « Exclamative ou non ? » — point caché accepté, point trahi refusé', () => {
		const consigne = 'Le point final est caché. Cette phrase est-elle exclamative ?';
		const juste = fab('« Quel grand garçon »', 'Exclamative', {
			consigne,
			parle: `${consigne} Quel grand garçon`,
		});
		expect(ecartsPointCache(juste)).toEqual([]);
		expect(ecartsPointCache({ ...juste, brut: '« Quel grand garçon ! »' })).not.toEqual([]);
		expect(ecartsPointCache({ ...juste, brut: 'Quel âge as-tu ?' })).not.toEqual([]);
		expect(ecartsPointCache({ ...juste, brut: '« Il fait beau. »' })).not.toEqual([]);
		expect(ecartsPointCache({ ...juste, parle: `${consigne} Quel grand garçon !` })).not.toEqual(
			[],
		);
		expect(
			ecartsPointCache({ ...juste, consigne: 'Cette phrase est-elle exclamative ?' }),
		).not.toEqual([]);
	});

	it('témoin : mot exclamatif, négation, interrogative sans point, impératif', () => {
		expect(porteMarqueExclamative('Quel grand garçon')).toBe(true);
		expect(porteMarqueExclamative("Qu'il est grand")).toBe(true);
		expect(porteMarqueExclamative('Comme il fait beau')).toBe(true);
		expect(porteMarqueExclamative('Il fait beau')).toBe(false);
		expect(porteMarqueExclamative('Il est si gentil')).toBe(false);
		expect(estNegative("Quel dommage qu'il ne vienne pas")).toBe(true);
		expect(estNegative("Il n'aime pas le froid")).toBe(true);
		expect(estNegative('Il neige')).toBe(false);
		expect(estInterrogativeSansPoint('Quel âge as-tu')).toBe(true);
		expect(estInterrogativeSansPoint('Est-ce que tu viens')).toBe(true);
		expect(estInterrogativeSansPoint('Quel grand garçon')).toBe(false);
		expect(imperatifEnTete('Range ta chambre')).toBe('range');
		expect(imperatifEnTete('Ne cours pas dans le couloir')).toBe('ne');
		expect(imperatifEnTete("N'oublie pas ton sac")).toBe("n'");
		expect(imperatifEnTete('Regarde-moi')).toBe('regarde-moi');
		expect(imperatifEnTete("N'as-tu pas faim")).toBeNull();
		expect(imperatifEnTete('Quel grand garçon')).toBeNull();
		expect(imperatifEnTete('Il ne pleut pas')).toBeNull();
		expect(imperatifEnTete('Comme il fait beau')).toBeNull();
	});

	/* L'exemple du pédagogue (§4), tel quel : il doit passer. */
	const jardin = (consigne: string, reponse: string, choix?: string[]): Vue =>
		fab('« Ce jardin est beau. »', reponse, {
			consigne,
			choix: choix ?? [
				'Comme ce jardin est beau !',
				'Comme ce jardin est grand !',
				'Quel beau jardin !',
				'Quel grand jardin !',
			],
		});

	it('témoin : « Transforme en exclamative » — l’exemple du pédagogue passe (« comme », « quel », « que »)', () => {
		expect(
			ecartsTransfoExclamative(
				jardin('Transforme en phrase exclamative avec « comme ».', 'Comme ce jardin est beau !'),
			),
		).toEqual([]);
		expect(
			ecartsTransfoExclamative(
				jardin('Transforme en phrase exclamative avec « quel ».', 'Quel beau jardin !'),
			),
		).toEqual([]);
		const que = fab('« Il fait beau. »', "Qu'il fait beau !", {
			consigne: 'Transforme en phrase exclamative avec « que ».',
			choix: [
				"Qu'il fait beau !",
				"Qu'il faisait beau !",
				'Comme il fait beau !',
				'Comme il faisait beau !',
			],
		});
		expect(ecartsTransfoExclamative(que)).toEqual([]);
		expect(memeSensExclamatif('Comme ce film est drôle !', 'Ce film est très drôle.')).toBe(true);
		expect(memeSensExclamatif('Comme ce film était drôle !', 'Ce film est très drôle.')).toBe(
			false,
		);
	});

	it('témoin : « Transforme en exclamative » — chaque défaut est attrapé', () => {
		const comme = 'Transforme en phrase exclamative avec « comme ».';
		// « Ce jardin est beau ! » : exclamative sans mot exclamatif (proscrite par A2).
		expect(
			ecartsTransfoExclamative(
				jardin(comme, 'Comme ce jardin est beau !', [
					'Comme ce jardin est beau !',
					'Comme ce jardin est grand !',
					'Ce jardin est beau !',
					'Quel grand jardin !',
				]),
			).join(),
		).toContain('sans mot exclamatif');
		// Mauvaise réponse stockée (sens changé).
		expect(ecartsTransfoExclamative(jardin(comme, 'Comme ce jardin est grand !'))).not.toEqual([]);
		// Réponse qui ne commence pas par le mot demandé.
		expect(
			ecartsTransfoExclamative(
				jardin('Transforme en phrase exclamative avec « que ».', 'Comme ce jardin est beau !'),
			),
		).not.toEqual([]);
		// Aucun mot nommé.
		expect(
			ecartsTransfoExclamative(
				jardin('Transforme en phrase exclamative.', 'Comme ce jardin est beau !'),
			),
		).not.toEqual([]);
		// Une seule proposition en « comme » : le mot suffit à répondre.
		expect(
			ecartsTransfoExclamative(
				jardin(comme, 'Comme ce jardin est beau !', [
					'Comme ce jardin est beau !',
					'Que ce jardin est grand !',
					'Quel beau jardin !',
					'Quel grand jardin !',
				]),
			).join(),
		).toContain('grille');
	});

	it('témoin : l’item imprimé — la tournure ou le mot demandé se lit hors des propositions et du corrigé', () => {
		const choices = ['Aime-t-il le foot ?', "Est-ce qu'il aime le foot ?"];
		const avec: Item = {
			text: '« Il aime le foot. » Avec « est-ce que ».',
			answer: "Est-ce qu'il aime le foot ?",
			choices,
			parle: 'Transforme en question avec est-ce que.',
		};
		expect(tournuresDemandees(texteImprimable(avec))).toEqual(['est-ce que']);
		// La consigne seulement lue, ou seulement dans les cases : rien d'imprimé ne la nomme.
		const sans: Item = { ...avec, text: '« Il aime le foot. »' };
		expect(tournuresDemandees(texteImprimable(sans))).toEqual([]);
		const exclam: Item = {
			text: '« Ce jardin est beau. » (avec « comme »)',
			answer: 'Comme ce jardin est beau !',
			choices: ['Comme ce jardin est beau !', 'Quel beau jardin !'],
		};
		expect(famillesDemandees(texteImprimable(exclam))).toEqual(['comme']);
		expect(
			famillesDemandees(texteImprimable({ ...exclam, text: '« Ce jardin est beau. »' })),
		).toEqual([]);
	});
});

/* ============================================================
   Relecture qualité du 31/12 — les corrections (non-régression)
   ============================================================ */
/** Citations « … » d'un texte, contenu nettoyé. */
const citationsDe = (s: string): string[] =>
	[...net(s).matchAll(/«\s*([^«»]+?)\s*»/g)].map((m) => m[1].trim());
/** Le texte sans la citation de `cite` (la réponse recopiée dans la correction). */
const sansCitationDe = (s: string, cite: string): string =>
	net(s).replace(/«\s*([^«»]+?)\s*»/g, (m, c: string) => (c.trim() === cite ? ' ' : m));

/* « Exclamative ou non ? » cache le point final (A1) : rien de ce qui s'affiche ne dit si la
   phrase stockée finit par « ? » ou par « . ». Seule exception à l'accès par le catalogue :
   la banque, lue comme vérité sur le signe, jamais pour recopier une correction. */
const SIGNE_STOCKE = (() => {
	const m = new Map<string, string | null>();
	for (const p of PHRASES_EXCLAMATIVE_OU_NON) {
		const visible = net(p).replace(/\s*[.!?]$/, '');
		const signe = net(p).slice(-1);
		m.set(visible, m.has(visible) && m.get(visible) !== signe ? null : signe);
	}
	return m;
})();

function ecartsCorrectionTransfoInterro(v: Vue): string[] {
	const reponse = net(v.reponse);
	const porte = reponse.includes('-t-');
	const dit = sansCitationDe(v.explication, reponse).includes('-t-');
	if (porte === dit) return [];
	return [
		porte
			? `« ${reponse} » porte « -t- », la correction ne l'explique pas`
			: `« ${reponse} » sans « -t- », la correction en parle : « ${net(v.explication)} »`,
	];
}

function ecartsCorrectionExclam(v: Vue): string[] {
	const visible = phraseDe(v.brut);
	const signe = SIGNE_STOCKE.get(visible);
	const expl = net(v.explication);
	if (signe === undefined) return [`« ${visible} » : absente de la banque`];
	if (signe === null) return [`« ${visible} » : deux signes possibles dans la banque`];
	if (signe === '!') {
		const mot = citationsDe(expl)[0];
		const suite = mot === undefined ? '' : visible.slice(mot.length);
		const premier =
			mot !== undefined &&
			visible.startsWith(mot) &&
			(mot.endsWith("'") || /^(?:$|[\s,;:])/.test(suite));
		return premier
			? []
			: [`« ${visible} » : mot cité ${mot ? `« ${mot} »` : 'aucun'} — « ${expl} »`];
	}
	if (signe === '?')
		return expl.includes("C'est une question") ? [] : [`« ${visible} ? » : « ${expl} »`];
	return expl.includes("n'est pas exclamative") && !/question/i.test(expl)
		? []
		: [`« ${visible}. » : « ${expl} »`];
}

function ecartsCorrectionTournure(v: Vue): string[] {
	const t = tournureDeEtiquette(v.reponse);
	const phrase = phraseDe(v.brut);
	const expl = net(v.explication);
	if (t === 'inversion') {
		const sujet = citationsDe(expl)[0];
		const apresVerbe = inversions(phrase).some(
			(m) => sujet !== undefined && m[3].toLowerCase() === sujet.toLowerCase(),
		);
		return apresVerbe ? [] : [`« ${phrase} » : sujet cité ${sujet ?? 'aucun'} — « ${expl} »`];
	}
	if (t === 'est-ce que')
		return /«\s*Est-ce que\s*»/.test(expl) ? [] : [`« ${phrase} » : « ${expl} »`];
	if (t === 'point') return /«\s*\?\s*»/.test(expl) ? [] : [`« ${phrase} » : « ${expl} »`];
	return [`étiquette illisible : « ${v.reponse} »`];
}

function ecartsCorrectionTransfoExclam(v: Vue): string[] {
	const demandes = citationsDe(v.brut).filter((c) => !/[.!?…]$/.test(c));
	if (demandes.length !== 1) return [`mot demandé illisible : « ${net(v.brut)} »`];
	const cites = citationsDe(v.explication);
	const pb: string[] = [];
	if (!cites.includes(demandes[0])) pb.push(`« ${demandes[0]} » non cité`);
	if (!cites.includes(net(v.reponse))) pb.push(`« ${net(v.reponse)} » non citée`);
	return pb.map((p) => `${p} — « ${net(v.explication)} »`);
}

describe('#759 relecture qualité du 31/12 : les corrections des phrases', () => {
	it('« Transforme en question » : la correction parle du « -t- » si et seulement si la réponse le porte', () => {
		const vues = echantillon(TRANSFO_INTERRO);
		expect(
			vues.some((v) => net(v.reponse).includes('-t-')),
			'réponse en « -t- »',
		).toBe(true);
		expect(
			vues.some((v) => !net(v.reponse).includes('-t-')),
			'réponse sans « -t- »',
		).toBe(true);
		sansEcart(vues.flatMap(ecartsCorrectionTransfoInterro), TRANSFO_INTERRO);
	});

	it('« Exclamative ou non ? » : la correction suit le signe stocké (mot exclamatif cité tel qu’écrit, question, déclarative)', () => {
		const vues = echantillon(EXCLAM);
		const signes = new Set(vues.map((v) => SIGNE_STOCKE.get(phraseDe(v.brut))));
		for (const s of ['!', '?', '.']) expect(signes.has(s), `phrase stockée en « ${s} »`).toBe(true);
		sansEcart(vues.flatMap(ecartsCorrectionExclam), EXCLAM);
	});

	it('« Comment la question est-elle posée ? » : la correction cite le sujet inversé, « Est-ce que » ou « ? »', () => {
		const vues = echantillon(INTERRO);
		const tournures = new Set(vues.map((v) => tournureDeEtiquette(v.reponse)));
		for (const t of ['inversion', 'est-ce que', 'point'] as const)
			expect(tournures.has(t), t).toBe(true);
		sansEcart(vues.flatMap(ecartsCorrectionTournure), INTERRO);
	});

	it('« Transforme en exclamative » : la correction cite le mot demandé et la réponse', () => {
		sansEcart(echantillon(TRANSFO_EXCLAM).flatMap(ecartsCorrectionTransfoExclam), TRANSFO_EXCLAM);
	});
});
