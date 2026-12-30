/* ============================================================
   Suites de motifs (#826, tranche B) : « Je continue les dessins ».

   Tests écrits AVANT le code, par un auteur distinct de l'intégrateur. Sources : critères 7,
   8, 10 et 11 de l'issue (gelés), commentaire daté du 30/12/2026 « suites de motifs »,
   arbitrages du 30/12 (`826-decisions-B.md` : B1 boîte 5 × 5, B3 exclusions du QCM, B4
   textes mot pour mot, B9 composition des trois propositions du QCM), qui priment sur le
   contrat. Du contrat technique : noms et
   signatures, tableau des familles (§ 2), domaine (§ 2.1), proportions (§ 3), sortes de
   propositions (§ 4), grammaire des libellés (§ 5), questions (§ 6), `FigureSpec` (§ 7.1),
   étayage (§ 11).

   Rien n'est recalculé par le module : le dessin AFFICHÉ est relu dans la recette de la
   figure (`recetteDe`, la `FigureSpec` qui voyage aussi dans un lien), la suite est
   reconnue par une géométrie propre au test (le tableau des familles du contrat), puis la
   réponse, les propositions, les libellés et les textes attendus sont recalculés ici.
   Le rendu SVG / HTML et le CSS ne sont pas testés ici (après l'implémentation).
   ============================================================ */
import { describe, it, expect } from 'vitest';
import {
	cellulesTaille,
	correctionMotifs,
	decrireMotif,
	estExempleEtayageMotifs,
	estSuiteMotifsAdmissible,
	exerciceMotifsQcm,
	exerciceMotifsSaisie,
	tirerQcmMotifs,
	tirerSerieQcmMotifs,
	tirerSerieSuitesMotifs,
	tirerSuiteMotifs,
	troisiemesPossibles,
} from '../src/data/maths/suites-motifs';
import type { FamilleMotif, ModeMotifs, SuiteMotifs } from '../src/data/maths/suites-motifs';
import type { Cellule, FormeMotif } from '../src/core/figures/suite-motifs';
import { getLessonById } from '../src/core/catalog';
import type { LessonDef } from '../src/core/catalog';
import { texteCorrection } from '../src/core/correction-saisie';
import { etayagePour } from '../src/core/etayage';
import type { Exercise } from '../src/core/exercise';
import type { FigureSpec } from '../src/core/figures';
import type { SafeHtml } from '../src/core/html';
import { recetteDe } from '../src/core/recette-fragment';
import { randFloat, withSeed } from '../src/core/utils';

const ID = 'math-suite-motifs';

type SpecSuite = Extract<FigureSpec, { kind: 'suiteMotifs' }>;
type SpecPropose = Extract<FigureSpec, { kind: 'motifPropose' }>;
type Sorte = 'juste' | 'partielle' | 'disposition' | 'tropLoin';
/** B9 : la « disposition » est TOUJOURS là ; la troisième proposition est l'intrus, plus
 *  petit (« partielle ») ou plus grand (« trop loin »). */
type Troisieme = 'partielle' | 'tropLoin';

const FORMES: FormeMotif[] = ['carre', 'rond', 'triangle'];
const FAMILLES: FamilleMotif[] = [
	'ligne',
	'tour',
	'deuxRangees',
	'deuxTours',
	'equerre',
	'troisRangees',
	'troisTours',
	'carre',
	'escalier',
];
const DECALAGES = [0, 1] as const;
const MODES: ModeMotifs[] = ['saisie', 'qcm'];
const LETTRES = ['A', 'B', 'C'];
const CHOIX = ['le dessin A', 'le dessin B', 'le dessin C'];
/** B1 : 5 × 5 dans les deux modes. */
const BOITE_ATTENDUE = 5;

/* ---------- Géométrie propre au test (contrat § 2, tableau des familles) ---------- */

/** Cellules [colonne, rang] de la taille m, rang 0 en bas, ancrées en (0, 0). */
function mesCellules(f: FamilleMotif, m: number): Cellule[] {
	const c: Cellule[] = [];
	const rect = (largeur: number, hauteur: number): void => {
		for (let j = 0; j < hauteur; j++) for (let i = 0; i < largeur; i++) c.push([i, j]);
	};
	switch (f) {
		case 'ligne':
			rect(m, 1);
			break;
		case 'tour':
			rect(1, m);
			break;
		case 'deuxRangees':
			rect(m, 2);
			break;
		case 'deuxTours':
			rect(2, m);
			break;
		case 'troisRangees':
			rect(m, 3);
			break;
		case 'troisTours':
			rect(3, m);
			break;
		case 'carre':
			rect(m, m);
			break;
		case 'equerre':
			for (let i = 0; i < m; i++) c.push([i, 0]);
			for (let j = 1; j < m; j++) c.push([0, j]);
			break;
		case 'escalier':
			// Colonne i haute de i + 1 : l'escalier monte vers la droite.
			for (let i = 0; i < m; i++) for (let j = 0; j <= i; j++) c.push([i, j]);
			break;
	}
	return c;
}

const cle = (c: Cellule): string => `${c[0]},${c[1]}`;
const ensemble = (cs: Cellule[]): Set<string> => new Set(cs.map(cle));
const sansDoublon = (cs: Cellule[]): boolean => ensemble(cs).size === cs.length;
/** Même dessin : mêmes cellules, à la même place (l'ordre ne compte pas). */
function memes(a: Cellule[], b: Cellule[]): boolean {
	const sb = ensemble(b);
	return (
		sansDoublon(a) && sansDoublon(b) && a.length === b.length && a.every((c) => sb.has(cle(c)))
	);
}
/** `grand` contient `petit` à la même place. */
function contient(grand: Cellule[], petit: Cellule[]): boolean {
	const s = ensemble(grand);
	return petit.every((c) => s.has(cle(c)));
}
const tient = (cs: Cellule[], boite: number): boolean =>
	cs.every(
		([x, y]) =>
			Number.isInteger(x) && Number.isInteger(y) && x >= 0 && y >= 0 && x < boite && y < boite,
	);

const GROUPE: Record<FamilleMotif, string> = {
	ligne: '+1',
	tour: '+1',
	deuxRangees: '+2',
	deuxTours: '+2',
	equerre: '+2',
	troisRangees: '+3',
	troisTours: '+3',
	carre: 'carré',
	escalier: 'escalier',
};
const lineaire = (f: FamilleMotif): boolean => f !== 'carre' && f !== 'escalier';
/** Famille ramenée à sa forme non transposée : la clé de série porte sur les NOMBRES. */
const base = (f: FamilleMotif): FamilleMotif =>
	f === 'tour'
		? 'ligne'
		: f === 'deuxTours'
			? 'deuxRangees'
			: f === 'troisTours'
				? 'troisRangees'
				: f;
/** Trois étapes montrées, quatre pour l'escalier (1, 3, 6 se prolonge aussi en 10 ou en 11). */
const montrees = (f: FamilleMotif): number => (f === 'escalier' ? 4 : 3);
const plafond = (f: FamilleMotif): number => (f === 'carre' ? 25 : 20);

/** Domaine dérivé ici (contrat § 2.1, B1, B3) : toutes les étapes jusqu'à la cible tiennent
 *  dans la boîte, réponse sous son plafond ; au QCM, ni suite + 1 (B3 a), ni carré de
 *  décalage 1 (B3 b). */
function admissibleAttendu(f: FamilleMotif, d: 0 | 1, mode: ModeMotifs): boolean {
	const cible = montrees(f) + 1;
	for (let k = 1; k <= cible; k++) if (!tient(mesCellules(f, k + d), BOITE_ATTENDUE)) return false;
	if (mesCellules(f, cible + d).length > plafond(f)) return false;
	if (mode === 'qcm' && (GROUPE[f] === '+1' || (f === 'carre' && d === 1))) return false;
	return true;
}
const cleSuite = (f: FamilleMotif, d: number): string => `${base(f)}|${d}`;
function clesAttendues(mode: ModeMotifs): Set<string> {
	return new Set(
		FAMILLES.flatMap((f) =>
			DECALAGES.filter((d) => admissibleAttendu(f, d, mode)).map((d) => cleSuite(f, d)),
		),
	);
}

/** Intrus possible, par clé (B9, boîte 5) : « partielle » existe partout ; « trop loin »
 *  seulement si l'étape d'après tient dans la boîte, donc pour les quatre clés de décalage 0
 *  (+ 2 en rangées, équerre, + 3, carré), pas pour les trois décalages 1 ni l'escalier. */
const TROISIEMES: Record<string, Troisieme[]> = {
	'deuxRangees|0': ['partielle', 'tropLoin'],
	'equerre|0': ['partielle', 'tropLoin'],
	'troisRangees|0': ['partielle', 'tropLoin'],
	'carre|0': ['partielle', 'tropLoin'],
	'deuxRangees|1': ['partielle'],
	'equerre|1': ['partielle'],
	'troisRangees|1': ['partielle'],
	'escalier|0': ['partielle'],
};

/* ---------- Libellé accessible, propre au test (contrat § 5, B5) ---------- */

const NOMS: Record<FormeMotif, [string, string]> = {
	carre: ['carré', 'carrés'],
	rond: ['rond', 'ronds'],
	triangle: ['triangle', 'triangles'],
};
const enumerer = (ns: number[]): string =>
	ns.length === 1 ? `${ns[0]}` : `${ns.slice(0, -1).join(', ')} et ${ns[ns.length - 1]}`;

function decrire(cs: Cellule[], forme: FormeMotif): string {
	const n = cs.length;
	const nom = `${n} ${NOMS[forme][n === 1 ? 0 : 1]}`;
	if (n === 1) return nom;
	const rangs = [...new Set(cs.map((c) => c[1]))].sort((a, b) => a - b);
	const rangees = rangs.map((r) =>
		cs
			.filter((c) => c[1] === r)
			.map((c) => c[0])
			.sort((a, b) => a - b),
	);
	if (rangees.length === 1) return `${nom} en ligne`;
	if (new Set(cs.map((c) => c[0])).size === 1) return `${nom} en colonne`;
	const bas = rangees[0];
	const contigu = bas.every((x, i) => x === bas[0] + i);
	if (contigu && rangees.every((r) => r.join() === bas.join())) {
		const [r, c] = [rangees.length, bas.length];
		return c >= r ? `${nom}, ${r} rangées de ${c}` : `${nom}, ${c} colonnes de ${r}`;
	}
	const dessus = rangees.slice(1);
	if (dessus.every((r) => r.length === 1 && r[0] === dessus[0][0])) {
		const col = dessus[0][0];
		const cote = col === bas[0] ? 'à gauche' : col === bas[bas.length - 1] ? 'à droite' : '';
		// L2 (relectures du 30/12) : une seule forme au-dessus n'est pas « en colonne ».
		const dessusDit = dessus.length === 1 ? '1 au-dessus' : `${dessus.length} en colonne au-dessus`;
		if (cote) return `${nom}, ${bas.length} en bas et ${dessusDit}, ${cote}`;
	}
	let s = `${nom}, ${bas.length} en bas, puis ${enumerer(dessus.map((r) => r.length))} au-dessus`;
	if (rangees.every((r) => r[0] === 0)) s += ', à gauche';
	else if (rangees.every((r) => r[r.length - 1] === bas[bas.length - 1])) s += ', à droite';
	return s;
}

/* ---------- Lecture d'un exercice ---------- */

const sansInsecable = (s: string): string => s.replace(/[\u00a0\u202f]/g, ' ');
const premiers = (ecarts: string[], n = 8): string[] => ecarts.slice(0, n);
function essayer<T>(f: () => T): T | string {
	try {
		return f();
	} catch (err) {
		return err instanceof Error ? err.message : String(err);
	}
}

/** Textes arrêtés du 30/12 : « Réponse : » retiré. */
const RE_SAISIE = /^Combien de formes à l'étape (\d+) \? @ formes$/;
const RE_QCM = /^Quel dessin vient à l'étape (\d+) \?$/;

function specSuite(f: SafeHtml | undefined): SpecSuite {
	const r = f ? recetteDe(f) : undefined;
	if (r?.k !== 'figure') throw new Error('figure sans recette (renderFigure obligatoire)');
	const spec = r.spec;
	if (spec.kind !== 'suiteMotifs') throw new Error(`figure « ${spec.kind} », suiteMotifs attendue`);
	return spec;
}
function specPropose(f: SafeHtml): SpecPropose {
	const r = recetteDe(f);
	if (r?.k !== 'figure') throw new Error('proposition sans recette (renderFigure obligatoire)');
	const spec = r.spec;
	if (spec.kind !== 'motifPropose')
		throw new Error(`proposition « ${spec.kind} », motifPropose attendue`);
	return spec;
}
/** Critère 11, au niveau de la spec : aucune couleur ne voyage ni ne se dessine. */
const couleurDans = (spec: object): boolean =>
	Object.keys(spec).some((k) => /coul|colo|fill|teinte/i.test(k));

/** La suite telle que le test la RELIT dans la figure. */
interface Lu {
	forme: FormeMotif;
	boite: number;
	etapes: Cellule[][];
	solution: Cellule[];
	K: number;
	C: number;
	comptes: number[];
	/** Réponse déduite des comptes montrés (écart constant, ou écart qui grandit d'autant). */
	N: number;
	famille: FamilleMotif;
	decalage: 0 | 1;
}

function lire(spec: SpecSuite, C: number): Lu {
	const etapes = spec.etapes;
	const K = etapes.length;
	const comptes = etapes.map((e) => e.length);
	if (K < 3) throw new Error(`${K} étapes montrées (critère 7 : au moins trois)`);
	const trouvees = FAMILLES.flatMap((famille) =>
		DECALAGES.filter((d) => etapes.every((e, k) => memes(e, mesCellules(famille, k + 1 + d)))).map(
			(decalage) => ({ famille, decalage }),
		),
	);
	if (trouvees.length !== 1)
		throw new Error(
			`dessins reconnus par ${trouvees.length} familles : comptes ${comptes.join(', ')}`,
		);
	const e = comptes[K - 1] - comptes[K - 2];
	const ePrec = comptes[K - 2] - comptes[K - 3];
	const N = comptes[K - 1] + 2 * e - ePrec;
	return {
		forme: spec.forme,
		boite: spec.boite,
		etapes,
		solution: spec.solution,
		K,
		C,
		comptes,
		N,
		...trouvees[0],
	};
}
const nom = (lu: Lu): string => `${lu.famille}/${lu.decalage} (${lu.comptes.join(', ')})`;
const cleDe = (lu: Lu): string => cleSuite(lu.famille, lu.decalage);
const dernierCompte = (lu: Lu): number => lu.comptes[lu.K - 1];
const effectif = (lu: Lu, etape: number): number =>
	mesCellules(lu.famille, etape + lu.decalage).length;

/** Domaine et dessins (critères 7, 10, 11), quel que soit le mode. */
function ecartsSuite(lu: Lu, spec: SpecSuite, mode: ModeMotifs): string[] {
	const ec: string[] = [];
	const n = nom(lu);
	if (lu.boite !== BOITE_ATTENDUE) ec.push(`boîte ${lu.boite} au lieu de 5 (B1) : ${n}`);
	if (!FORMES.includes(lu.forme)) ec.push(`forme « ${lu.forme} » : ${n}`);
	if (couleurDans(spec)) ec.push(`la spec porte une couleur (critère 11) : ${n}`);
	for (const e of [...lu.etapes, lu.solution])
		if (!tient(e, lu.boite) || !sansDoublon(e))
			ec.push(`dessin hors boîte ou case en double : ${n}`);
	if (lu.K !== montrees(lu.famille)) ec.push(`${lu.K} étapes montrées : ${n}`);
	if (lu.C !== lu.K + 1)
		ec.push(`étape ${lu.C} demandée, ${lu.K + 1} attendue (critère 10) : ${n}`);
	const suite = [...lu.etapes, lu.solution];
	for (let k = 1; k < suite.length; k++)
		if (!contient(suite[k], suite[k - 1]) || suite[k].length <= suite[k - 1].length)
			ec.push(`l'étape ${k + 1} ne contient pas l'étape ${k} à la même place : ${n}`);
	if (!memes(lu.solution, mesCellules(lu.famille, lu.C + lu.decalage)))
		ec.push(`solution qui n'est pas l'étape ${lu.C} de la suite : ${n}`);
	if (lu.solution.length !== lu.N)
		ec.push(`solution de ${lu.solution.length} formes, ${lu.N} attendues : ${n}`);
	if (!admissibleAttendu(lu.famille, lu.decalage, mode))
		ec.push(`hors du domaine « ${mode} » : ${n}`);
	if (lu.comptes.join() === '2,5,8') ec.push(`exemple de l'étayage tiré (#490) : ${n}`);
	return ec;
}

interface AnalyseSaisie {
	lu?: Lu;
	ecarts: string[];
}
function analyserSaisie(ex: Exercise): AnalyseSaisie {
	if (ex.type !== 'text') return { ecarts: [`format « ${ex.type} », saisie attendue`] };
	// Une question qui n'a pas le texte arrêté est un écart, pas un arrêt : la suite dessinée
	// reste lue (étape demandée = la suivante), pour que seuls les tests du texte rougissent.
	const m = RE_SAISIE.exec(sansInsecable(ex.question));
	const ecartQuestion = m ? [] : [`question « ${ex.question} », texte arrêté non tenu`];
	const lecture = essayer(() => {
		const spec = specSuite(ex.figure);
		return { spec, lu: lire(spec, m ? Number(m[1]) : spec.etapes.length + 1) };
	});
	if (typeof lecture === 'string') return { ecarts: [...ecartQuestion, lecture] };
	const { spec, lu } = lecture;
	const ecarts = [...ecartQuestion, ...ecartsSuite(lu, spec, 'saisie')];
	if (ex.answer !== String(lu.N))
		ecarts.push(`réponse stockée « ${ex.answer} », ${lu.N} attendu : ${nom(lu)}`);
	return { lu, ecarts };
}

/** « Un seul élément ajouté » (+ 2, + 3) ou « le dernier écart répété » (carré, escalier) :
 *  l'étape montrée K, plus les premières cellules de l'ajout, rang par rang de bas en haut,
 *  puis de gauche à droite (contrat § 4, B3 d). */
function partielleAttendue(lu: Lu): Cellule[] {
	const dernier = lu.etapes[lu.K - 1];
	const juste = mesCellules(lu.famille, lu.C + lu.decalage);
	const ajout = juste
		.filter((c) => !contient(dernier, [c]))
		.sort((a, b) => a[1] - b[1] || a[0] - b[0]);
	const p = lineaire(lu.famille) ? 1 : dernierCompte(lu) - lu.comptes[lu.K - 2];
	return [...dernier, ...ajout.slice(0, p)];
}
/** Une « vraie » forme : ancrée en (0, 0), rangées contiguës, alignées à gauche (§ 4.1). */
function formePropre(cs: Cellule[]): boolean {
	const hauteur = Math.max(...cs.map((c) => c[1])) + 1;
	for (let r = 0; r < hauteur; r++) {
		const xs = cs
			.filter((c) => c[1] === r)
			.map((c) => c[0])
			.sort((a, b) => a - b);
		if (xs.length === 0 || xs.some((x, i) => x !== i)) return false;
	}
	return true;
}
/** Rangées alignées à gauche, lues de bas en haut. */
function rangees(largeurs: number[]): Cellule[] {
	return largeurs.flatMap((l, j) => Array.from({ length: l }, (_, i): Cellule => [i, j]));
}
/** B9 : le carré n'a aucune autre forme de 16 qui laisse l'étape 3 de côté ; pour lui seul,
 *  le filtre est levé et la disposition est EXACTEMENT les rangées 5, 5, 5 et 1. */
const DISPOSITION_CARRE = rangees([5, 5, 5, 1]);
function sorteDe(cs: Cellule[], lu: Lu): Sorte | null {
	if (memes(cs, mesCellules(lu.famille, lu.C + lu.decalage))) return 'juste';
	if (memes(cs, mesCellules(lu.famille, lu.C + 1 + lu.decalage))) return 'tropLoin';
	if (memes(cs, partielleAttendue(lu))) return 'partielle';
	if (lu.famille === 'carre') return memes(cs, DISPOSITION_CARRE) ? 'disposition' : null;
	if (cs.length === lu.N && !contient(cs, lu.etapes[lu.K - 1]) && formePropre(cs))
		return 'disposition';
	return null;
}

interface AnalyseQcm {
	lu?: Lu;
	sortes: (Sorte | null)[];
	ecarts: string[];
}
function analyserQcm(ex: Exercise): AnalyseQcm {
	if (ex.type !== 'qcm') return { sortes: [], ecarts: [`format « ${ex.type} », qcm attendu`] };
	const m = RE_QCM.exec(sansInsecable(ex.question));
	if (!m) return { sortes: [], ecarts: [`question illisible : « ${ex.question} »`] };
	const lecture = essayer(() => {
		const spec = specSuite(ex.figure);
		const vues = ex.choicesView ?? [];
		return {
			spec,
			lu: lire(spec, Number(m[1])),
			vues,
			props: vues.map((v) => specPropose(v.html)),
		};
	});
	if (typeof lecture === 'string') return { sortes: [], ecarts: [lecture] };
	const { spec, lu, vues, props } = lecture;
	const n = nom(lu);
	const ec = ecartsSuite(lu, spec, 'qcm');
	if (ex.choices.join('|') !== CHOIX.join('|')) ec.push(`choix ${ex.choices.join(', ')} : ${n}`);
	if (props.length !== 3)
		return { lu, sortes: [], ecarts: [...ec, `${props.length} propositions : ${n}`] };
	const libelles = vues.map((v) => sansInsecable(v.label));
	props.forEach((p, i) => {
		const L = LETTRES[i];
		if (p.lettre !== L) ec.push(`proposition ${L} : lettre « ${p.lettre} » : ${n}`);
		if (p.forme !== lu.forme)
			ec.push(`proposition ${L} : forme ${p.forme} ≠ ${lu.forme} (critère 11) : ${n}`);
		if (p.boite !== lu.boite) ec.push(`proposition ${L} : boîte ${p.boite} ≠ ${lu.boite} : ${n}`);
		if (couleurDans(p)) ec.push(`proposition ${L} : couleur dans la spec (critère 11) : ${n}`);
		if (!tient(p.cellules, lu.boite) || !sansDoublon(p.cellules))
			ec.push(`proposition ${L} hors boîte ou case en double : ${n}`);
		const attendu = `Dessin ${L} : ${decrire(p.cellules, lu.forme)}`;
		if (libelles[i] !== attendu) ec.push(`libellé « ${libelles[i]} » au lieu de « ${attendu} »`);
		if (vues[i].label.length >= 200) ec.push(`libellé de ${vues[i].label.length} caractères`);
	});
	for (const [a, b] of [
		[0, 1],
		[0, 2],
		[1, 2],
	]) {
		if (memes(props[a].cellules, props[b].cellules))
			ec.push(`propositions ${a} et ${b} identiques : ${n}`);
		if (libelles[a] === libelles[b]) ec.push(`libellés ${a} et ${b} identiques : ${n}`);
	}
	const sortes = props.map((p) => sorteDe(p.cellules, lu));
	const justes = sortes.filter((s) => s === 'juste').length;
	if (justes !== 1) ec.push(`${justes} propositions justes : ${n}`);
	else if (ex.answer !== `le dessin ${LETTRES[sortes.indexOf('juste')]}`)
		ec.push(`réponse « ${ex.answer} », juste en ${LETTRES[sortes.indexOf('juste')]} : ${n}`);
	if (!sortes.includes('disposition'))
		ec.push(`aucune « disposition », pourtant toujours due (B9) (${sortes.join(', ')}) : ${n}`);
	const troisieme = sortes.find((s): s is Troisieme => s === 'partielle' || s === 'tropLoin');
	if (!troisieme || sortes.includes(null))
		ec.push(`erreur visée introuvable (${sortes.join(', ')}) : ${n}`);
	else if (!(TROISIEMES[cleDe(lu)] ?? []).includes(troisieme))
		ec.push(`troisième « ${troisieme} » impossible pour ${cleDe(lu)}`);
	// Textes arrêtés du 30/12 : une seule phrase de place après la générale.
	const fin = `Le bon dessin garde celui de l'étape ${lu.K} à la même place.`;
	const explication = sansInsecable(ex.explication ?? '');
	if (explication !== `${generaleAttendue(lu)} ${fin}`)
		ec.push(`explication « ${explication} » : ${n}`);
	return { lu, sortes, ecarts: ec };
}

/** Nombre de formes de chaque proposition, la bonne repérée par `ex.answer` seul : aucune
 *  géométrie, aucune sorte (le test du défaut B9 ne dépend pas de `sorteDe`). */
function tailles(ex: Exercise): { juste: number; autres: number[] } | string {
	if (ex.type !== 'qcm') return `format « ${ex.type} », qcm attendu`;
	const i = CHOIX.indexOf(ex.answer);
	const vues = ex.choicesView ?? [];
	if (i < 0 || vues.length !== 3) return `réponse « ${ex.answer} », ${vues.length} propositions`;
	return essayer(() => {
		const n = vues.map((v) => specPropose(v.html).cellules.length);
		return { juste: n[i], autres: n.filter((_, k) => k !== i) };
	});
}

/* ---------- Textes attendus (contrat § 6.3, B4 ; écrits avec des espaces simples) ---------- */

function generaleAttendue(lu: Lu): string {
	const { comptes, C, N } = lu;
	const cK = dernierCompte(lu);
	if (lu.famille === 'carre') {
		const m = Math.sqrt(N);
		return `Les formes sont rangées en carré. À chaque étape, il y a une rangée et une colonne de plus. À l'étape ${C}, il y a ${m} rangées de ${m}. Cela fait ${N}.`;
	}
	const liste = comptes.join(', puis ');
	if (lu.famille === 'escalier') {
		const ajouts = comptes.slice(1).map((c, i) => c - comptes[i]);
		return `Compte les formes : ${liste}. On ajoute ${ajouts.join(', puis ')}. On ajoute chaque fois 1 de plus. À l'étape ${C}, on ajoute donc ${N - cK}. ${cK} + ${N - cK} = ${N}.`;
	}
	return `Compte les formes : ${liste}. Il y en a ${comptes[1] - comptes[0]} de plus à chaque étape. À l'étape ${C}, il y en a ${N}.`;
}

/** Réponse visée → texte ciblé (B4). Jamais sur N ; + 1 : pas de partielle. */
function cibleesAttendues(lu: Lu): Map<number, string> {
	const { comptes, C, N, K } = lu;
	const cK = dernierCompte(lu);
	const e = cK - comptes[K - 2];
	const d = N - cK;
	const ciblees = new Map<number, string>();
	if (lu.famille === 'carre') {
		const m = Math.sqrt(N);
		const ajouts = [...comptes.slice(1).map((c, i) => c - comptes[i]), d];
		ciblees.set(
			cK + e,
			`Tu as ajouté ${e} formes, comme à l'étape d'avant. Mais on ajoute ${ajouts.join(', puis ')}. À l'étape ${C}, il y a ${m} rangées de ${m}. Cela fait ${N}.`,
		);
	} else if (lu.famille === 'escalier') {
		ciblees.set(
			cK + e,
			`Tu as ajouté ${e} formes, comme à l'étape d'avant. Mais l'ajout grandit de 1 à chaque étape. Cette fois, on ajoute ${d}. ${cK} + ${d} = ${N}.`,
		);
	} else if (d > 1) {
		ciblees.set(
			cK + 1,
			`Tu as ajouté seulement 1 forme. À chaque étape, on en ajoute ${d}. ${cK} + ${d} = ${N}.`,
		);
	}
	ciblees.set(
		effectif(lu, C + 1),
		`Tu as trouvé le nombre de formes de l'étape ${C + 1}. On demande l'étape ${C} : il y en a ${N}.`,
	);
	return ciblees;
}

/* ---------- Tirages ---------- */

function prng(graine: number): () => number {
	let a = graine >>> 0;
	return () => {
		a = (a + 0x6d2b79f5) | 0;
		let t = Math.imul(a ^ (a >>> 15), 1 | a);
		t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}
const R_CONSTANTS: [string, () => number][] = [
	['0', () => 0],
	['0,5', () => 0.5],
	['1 - ε', () => 1 - Number.EPSILON],
];

function lecon(): LessonDef {
	const l = getLessonById(ID);
	if (!l) throw new Error(`leçon ${ID} absente du catalogue`);
	return l;
}
const suite = (
	famille: FamilleMotif,
	decalage: 0 | 1,
	forme: FormeMotif = 'carre',
): SuiteMotifs => ({
	famille,
	decalage,
	forme,
});
/** Toutes les suites admissibles d'un mode, d'après le domaine dérivé ici. */
function domaine(mode: ModeMotifs): SuiteMotifs[] {
	return FAMILLES.flatMap((f) =>
		DECALAGES.filter((d) => admissibleAttendu(f, d, mode)).flatMap((d) =>
			FORMES.map((fo) => suite(f, d, fo)),
		),
	);
}

function memo<T>(f: () => T): () => T {
	let v: T | undefined;
	return () => (v ??= f());
}
const SEULS = 3000;
const ech = {
	moduleSaisie: memo(() => {
		const r = prng(826);
		const seuls = Array.from({ length: SEULS }, () =>
			exerciceMotifsSaisie(tirerSuiteMotifs('saisie', r)),
		);
		const series = Array.from({ length: 100 }, (_, g) =>
			tirerSerieSuitesMotifs(8, 'saisie', prng(g + 1)).map(exerciceMotifsSaisie),
		).flat();
		return [...seuls, ...series];
	}),
	moduleQcm: memo(() => {
		const r = prng(827);
		const seuls = Array.from({ length: SEULS }, () =>
			exerciceMotifsQcm(tirerQcmMotifs(tirerSuiteMotifs('qcm', r), r)),
		);
		const series = Array.from({ length: 100 }, (_, g) =>
			tirerSerieQcmMotifs(8, prng(g + 1)).map(exerciceMotifsQcm),
		).flat();
		return [...seuls, ...series];
	}),
	catalogueSaisie: memo(() =>
		withSeed(826, () =>
			Array.from({ length: SEULS }, () =>
				lecon().exerciseType.generate({ level: 'cm1', mode: 'saisie' }),
			),
		),
	),
	catalogueQcm: memo(() =>
		withSeed(826, () =>
			Array.from({ length: SEULS }, () =>
				lecon().exerciseType.generate({ level: 'cm1', mode: 'qcm' }),
			),
		),
	),
};
const lus = (exs: Exercise[], analyser: (ex: Exercise) => { lu?: Lu }): Lu[] =>
	exs.map((ex) => {
		const lu = analyser(ex).lu;
		if (!lu) throw new Error('exercice illisible (voir le test des écarts)');
		return lu;
	});
const part = <T>(xs: T[], pred: (x: T) => boolean): number => xs.filter(pred).length / xs.length;

/* ============================================================
   Représentation (contrat § 2)
   ============================================================ */

describe('représentation : tailles qui s’emboîtent, boîte 5 × 5 (B1)', () => {
	it('la boîte affichée vaut 5 dans les deux modes, étapes comme propositions (B1)', () => {
		const saisie = exerciceMotifsSaisie(suite('equerre', 0));
		const qcm = exerciceMotifsQcm(tirerQcmMotifs(suite('equerre', 0), prng(1)));
		if (qcm.type !== 'qcm' || saisie.type !== 'text') throw new Error('format inattendu');
		expect(specSuite(saisie.figure).boite).toBe(5);
		expect(specSuite(qcm.figure).boite).toBe(5);
		expect((qcm.choicesView ?? []).map((v) => specPropose(v.html).boite)).toEqual([5, 5, 5]);
	});

	it('cellulesTaille suit le tableau des familles, de la taille 1 à 6', () => {
		for (const f of FAMILLES)
			for (let m = 1; m <= 6; m++)
				expect(memes(cellulesTaille(f, m), mesCellules(f, m)), `${f}, taille ${m}`).toBe(true);
	});

	it('chaque taille contient la précédente à la même place, ancrée en (0, 0)', () => {
		for (const f of FAMILLES)
			for (let m = 1; m <= 5; m++) {
				const a = cellulesTaille(f, m);
				const b = cellulesTaille(f, m + 1);
				expect(contient(b, a) && b.length > a.length, `${f}, ${m} → ${m + 1}`).toBe(true);
				expect(Math.min(...a.map((c) => c[0])), `${f}, ${m}`).toBe(0);
				expect(Math.min(...a.map((c) => c[1])), `${f}, ${m}`).toBe(0);
			}
	});
});

/* ============================================================
   Domaine (contrat § 2.1, B1, B3)
   ============================================================ */

describe('domaine : estSuiteMotifsAdmissible, par mode', () => {
	it('le domaine dérivé ici a 11 clés en saisie et 8 au QCM (contrat § 2.1, P10)', () => {
		expect(clesAttendues('saisie').size).toBe(11);
		expect(clesAttendues('qcm').size).toBe(8);
	});

	it.each(MODES)(
		'%s : admis exactement là où toutes les étapes tiennent et sous le plafond',
		(mode) => {
			const ecarts: string[] = [];
			for (const f of FAMILLES)
				for (const d of DECALAGES)
					for (const forme of FORMES) {
						const attendu = admissibleAttendu(f, d, mode);
						if (estSuiteMotifsAdmissible(suite(f, d, forme), mode) !== attendu)
							ecarts.push(`${f}/${d} ${forme} : ${attendu ? 'refusée' : 'admise'} à tort`);
					}
			expect(ecarts).toEqual([]);
		},
	);

	it('QCM : ni suite + 1 (B3 a), ni carré de décalage 1 (B3 b) ; saisie : les deux', () => {
		for (const f of ['ligne', 'tour'] as const)
			for (const d of DECALAGES) {
				expect(estSuiteMotifsAdmissible(suite(f, d), 'qcm'), `${f}/${d}`).toBe(false);
				expect(estSuiteMotifsAdmissible(suite(f, d), 'saisie'), `${f}/${d}`).toBe(true);
			}
		expect(estSuiteMotifsAdmissible(suite('carre', 1), 'qcm')).toBe(false);
		expect(estSuiteMotifsAdmissible(suite('carre', 1), 'saisie')).toBe(true);
	});

	it('troisiemesPossibles : l’intrus qui tient, par clé (B9 : partielle partout, trop loin en décalage 0)', () => {
		for (const s of domaine('qcm'))
			expect([...troisiemesPossibles(s)].sort(), `${s.famille}/${s.decalage}`).toEqual(
				[...(TROISIEMES[cleSuite(s.famille, s.decalage)] ?? [])].sort(),
			);
	});
});

/* ============================================================
   Saisie : énoncé, dessins, réponse (critères 7, 10, 11)
   ============================================================ */

describe('saisie : trois étapes (quatre pour l’escalier), puis le nombre de formes de la suivante', () => {
	it('tout le domaine, chaque forme : dessins emboîtés, étape suivante seule demandée, réponse juste', () => {
		const ecarts = domaine('saisie').flatMap((s) => analyserSaisie(exerciceMotifsSaisie(s)).ecarts);
		expect(premiers(ecarts), `${ecarts.length} écart(s)`).toEqual([]);
	});

	it.each([
		['equerre', 0, 4, '7'],
		['ligne', 1, 4, '5'],
		['carre', 1, 4, '25'],
		['escalier', 0, 5, '15'],
	] as const)('%s, décalage %s : étape %s, réponse %s', (f, d, etape, reponse) => {
		const ex = exerciceMotifsSaisie(suite(f, d));
		expect(ex.type).toBe('text');
		if (ex.type !== 'text') return;
		// Textes arrêtés du 30/12 : « Réponse : » retiré, le champ suivi de « formes ».
		expect(sansInsecable(ex.question)).toBe(`Combien de formes à l'étape ${etape} ? @ formes`);
		expect(ex.answer).toBe(reponse);
	});

	it.each([
		['module, r injecté', ech.moduleSaisie],
		['catalogue, generate', ech.catalogueSaisie],
	])('%s : aucun écart sur un large échantillon', (_nom, echantillon) => {
		const ecarts = echantillon().flatMap((ex) => analyserSaisie(ex).ecarts);
		expect(premiers(ecarts), `${ecarts.length} écart(s)`).toEqual([]);
	});

	it('la réponse juste est acceptée, une voisine refusée', () => {
		const l = lecon();
		for (const s of domaine('saisie')) {
			const ex = exerciceMotifsSaisie(s);
			if (ex.type !== 'text') throw new Error(`format ${ex.type}`);
			expect(l.exerciseType.check(ex, ex.answer), ex.answer).toBe(true);
			expect(l.exerciseType.check(ex, String(Number(ex.answer) + 1))).toBe(false);
		}
	});
});

/* ============================================================
   QCM : trois propositions, chacune visant une erreur (contrat § 4, B1, B3, B9)
   ============================================================ */

describe('QCM : trois propositions, une juste, deux erreurs visées, même boîte pour toutes', () => {
	it('tout le domaine, chaque forme, chaque troisième possible et chaque place : aucun écart', () => {
		const ecarts: string[] = [];
		for (const s of domaine('qcm'))
			for (const troisieme of TROISIEMES[cleSuite(s.famille, s.decalage)] ?? [])
				for (const position of [0, 1, 2] as const)
					for (let g = 1; g <= 4; g++) {
						const a = analyserQcm(
							exerciceMotifsQcm(tirerQcmMotifs(s, prng(g), troisieme, position)),
						);
						ecarts.push(...a.ecarts);
						if (a.sortes[position] !== 'juste')
							ecarts.push(`juste attendue en ${LETTRES[position]}`);
						if (a.ecarts.length === 0 && !a.sortes.includes(troisieme))
							ecarts.push(`troisième « ${troisieme} » demandée, ${a.sortes.join(', ')} reçues`);
					}
		expect(premiers(ecarts), `${ecarts.length} écart(s)`).toEqual([]);
	});

	it.each([
		['tropLoin', '9 carrés, 5 en bas et 4 en colonne au-dessus, à gauche'],
		['partielle', '6 carrés, 4 en bas et 2 en colonne au-dessus, à gauche'],
	] as const)(
		'équerre 1, 3, 5, intrus « %s » : juste 7 en B, une autre forme de 7, l’intrus %s',
		(troisieme, intrus) => {
			const ex = exerciceMotifsQcm(tirerQcmMotifs(suite('equerre', 0), prng(1), troisieme, 1));
			if (ex.type !== 'qcm') throw new Error(`format ${ex.type}`);
			expect(ex.answer).toBe('le dessin B');
			const libelles = (ex.choicesView ?? []).map((v) => sansInsecable(v.label));
			expect(libelles[1]).toBe('Dessin B : 7 carrés, 4 en bas et 3 en colonne au-dessus, à gauche');
			const autres = libelles
				.filter((_, i) => i !== 1)
				.map((l) => l.replace(/^Dessin [ABC] : /, ''));
			expect(autres).toContain(intrus);
			const disposition = autres.find((l) => l !== intrus) ?? '';
			expect(disposition.startsWith('7 carrés, '), disposition).toBe(true);
			expect(disposition).not.toBe('7 carrés, 4 en bas et 3 en colonne au-dessus, à gauche');
			const a = analyserQcm(ex);
			expect(a.ecarts).toEqual([]);
			expect([...a.sortes].sort()).toEqual(['disposition', 'juste', troisieme].sort());
		},
	);

	it.each([
		['tropLoin', '25 ronds, 5 rangées de 5'],
		['partielle', '14 ronds, 4 en bas, puis 4, 4 et 2 au-dessus, à gauche'],
	] as const)(
		'carré 1, 4, 9, intrus « %s » : juste 16, disposition 5, 5, 5 et 1 (B9), intrus %s',
		(troisieme, intrus) => {
			const ex = exerciceMotifsQcm(tirerQcmMotifs(suite('carre', 0, 'rond'), prng(2), troisieme));
			if (ex.type !== 'qcm') throw new Error(`format ${ex.type}`);
			const descriptions = (ex.choicesView ?? [])
				.map((v) => sansInsecable(v.label).replace(/^Dessin [ABC] : /, ''))
				.sort();
			expect(descriptions).toEqual(
				[
					intrus,
					'16 ronds, 4 rangées de 4',
					'16 ronds, 5 en bas, puis 5, 5 et 1 au-dessus, à gauche',
				].sort(),
			);
		},
	);

	it('escalier 1, 3, 6, 10 : juste 15, une autre forme de 15, et l’intrus « partielle » 14 (trop loin : 21 ne tient pas)', () => {
		const a = analyserQcm(
			exerciceMotifsQcm(tirerQcmMotifs(suite('escalier', 0, 'triangle'), prng(3))),
		);
		expect(a.ecarts).toEqual([]);
		expect([...a.sortes].sort()).toEqual(['disposition', 'juste', 'partielle']);
	});

	it.each([
		['module, r injecté', ech.moduleQcm],
		['catalogue, generate', ech.catalogueQcm],
	])('%s : aucun écart sur un large échantillon', (_nom, echantillon) => {
		const ecarts = echantillon().flatMap((ex) => analyserQcm(ex).ecarts);
		expect(premiers(ecarts), `${ecarts.length} écart(s)`).toEqual([]);
	});

	it('B9 : la bonne a toujours le nombre de formes d’une autre proposition ; l’intrus est tantôt plus petit, tantôt plus grand', () => {
		// Ce que verrait un enfant qui ne fait que compter : si la bonne était seule de son
		// nombre, ou toujours la plus grande, la plus petite ou celle du milieu, compter
		// suffirait à la trouver, sans regarder le dessin.
		const exs: Exercise[] = [
			...domaine('qcm').flatMap((s) =>
				Array.from({ length: 8 }, (_, g) => exerciceMotifsQcm(tirerQcmMotifs(s, prng(g + 1)))),
			),
			...ech.moduleQcm(),
			...ech.catalogueQcm(),
		];
		const ecarts: string[] = [];
		let plusPetit = 0;
		let plusGrand = 0;
		for (const ex of exs) {
			const t = tailles(ex);
			if (typeof t === 'string') {
				ecarts.push(t);
				continue;
			}
			const jumelles = t.autres.filter((n) => n === t.juste).length;
			const intrus = t.autres.find((n) => n !== t.juste);
			if (jumelles !== 1 || intrus === undefined) {
				ecarts.push(`bonne : ${t.juste} formes, les autres : ${t.autres.join(' et ')}`);
				continue;
			}
			if (intrus < t.juste) plusPetit++;
			else plusGrand++;
		}
		expect(premiers(ecarts), `${ecarts.length} écart(s) sur ${exs.length}`).toEqual([]);
		expect(plusPetit, 'items où l’intrus est plus petit').toBeGreaterThan(0);
		expect(plusGrand, 'items où l’intrus est plus grand').toBeGreaterThan(0);
	});

	it('Q7 : sans proposition juste, l’exercice lève une erreur au lieu de désigner A en silence', () => {
		const q = tirerQcmMotifs(suite('equerre', 0), prng(1), 'partielle', 1);
		const [a, b, c] = q.propositions;
		const sansJuste = (p: typeof a): typeof a =>
			p.sorte === 'juste' ? { ...p, sorte: 'disposition' } : p;
		// Le jumeau valide passe : seul le retrait de la juste fait lever.
		expect(() => exerciceMotifsQcm({ suite: q.suite, propositions: [a, b, c] })).not.toThrow();
		expect(() =>
			exerciceMotifsQcm({
				suite: q.suite,
				propositions: [sansJuste(a), sansJuste(b), sansJuste(c)],
			}),
		).toThrow();
	});

	it('la bonne lettre est acceptée, une autre refusée', () => {
		const l = lecon();
		const r = prng(9);
		for (const s of domaine('qcm')) {
			const ex = exerciceMotifsQcm(tirerQcmMotifs(s, r));
			if (ex.type !== 'qcm') throw new Error(`format ${ex.type}`);
			expect(l.exerciseType.check(ex, ex.answer)).toBe(true);
			const autre = CHOIX.find((c) => c !== ex.answer) ?? '';
			expect(l.exerciseType.check(ex, autre)).toBe(false);
		}
	});
});

/* ============================================================
   Libellés accessibles (critère 8, contrat § 5)
   ============================================================ */

describe('libellé accessible : le nombre ET la disposition des formes', () => {
	it.each([
		[[[0, 0]], 'carre', '1 carré'],
		[mesCellules('ligne', 4), 'carre', '4 carrés en ligne'],
		[mesCellules('tour', 4), 'rond', '4 ronds en colonne'],
		[mesCellules('deuxRangees', 4), 'carre', '8 carrés, 2 rangées de 4'],
		[mesCellules('deuxTours', 4), 'carre', '8 carrés, 2 colonnes de 4'],
		[mesCellules('carre', 4), 'carre', '16 carrés, 4 rangées de 4'],
		[mesCellules('equerre', 2), 'carre', '3 carrés, 2 en bas et 1 au-dessus, à gauche'],
		[mesCellules('equerre', 4), 'carre', '7 carrés, 4 en bas et 3 en colonne au-dessus, à gauche'],
		[mesCellules('escalier', 2), 'carre', '3 carrés, 2 en bas et 1 au-dessus, à droite'],
		[
			mesCellules('escalier', 4),
			'triangle',
			'10 triangles, 4 en bas, puis 3, 2 et 1 au-dessus, à droite',
		],
		[
			[...mesCellules('ligne', 4), [0, 1], [1, 1], [2, 1]],
			'carre',
			'7 carrés, 4 en bas, puis 3 au-dessus, à gauche',
		],
		[
			[...mesCellules('troisRangees', 4), [0, 3], [1, 3]],
			'rond',
			'14 ronds, 4 en bas, puis 4, 4 et 2 au-dessus, à gauche',
		],
	] as [Cellule[], FormeMotif, string][])('%j en %s : « %s »', (cs, forme, attendu) => {
		expect(decrireMotif(cs, forme)).toBe(attendu);
	});

	it('toute étape de toute famille (tailles 1 à 6), dans chaque forme, selon la grammaire du § 5', () => {
		const ecarts: string[] = [];
		for (const f of FAMILLES)
			for (let m = 1; m <= 6; m++)
				for (const forme of FORMES) {
					const cs = mesCellules(f, m);
					if (decrireMotif(cs, forme) !== decrire(cs, forme))
						ecarts.push(`${f} ${m} ${forme} : « ${decrireMotif(cs, forme)} »`);
				}
		expect(premiers(ecarts)).toEqual([]);
	});

	it('l’ordre des cellules ne change pas le libellé', () => {
		const cs = mesCellules('escalier', 4);
		expect(decrireMotif([...cs].reverse(), 'rond')).toBe(decrireMotif(cs, 'rond'));
	});

	it('les étapes d’une suite ont des libellés deux à deux différents', () => {
		for (const s of domaine('saisie')) {
			const { lu } = analyserSaisie(exerciceMotifsSaisie(s));
			if (!lu) throw new Error(`${s.famille}/${s.decalage} illisible`);
			const libelles = [...lu.etapes, lu.solution].map((e) => decrireMotif(e, lu.forme));
			expect(new Set(libelles).size, libelles.join(' | ')).toBe(libelles.length);
		}
	});
});

/* ============================================================
   Gates des relectures du 30/12 (826-corrections-B.md) : L2, A6
   ============================================================ */

/** Les `aria-label` de la figure d'un exercice (étapes montrées, carte à trouver, solution). */
function ariaDe(ex: Exercise): string[] {
	const f: SafeHtml | undefined = ex.type === 'text' || ex.type === 'qcm' ? ex.figure : undefined;
	if (!f) throw new Error(`exercice « ${ex.type} » sans figure`);
	return [...f.balisage.matchAll(/aria-label="([^"]*)"/g)].map((m) => m[1]);
}
/** Tout le domaine du QCM : chaque intrus possible, chaque place, quelques tirages. */
function qcmDuDomaine(graines = 4): Exercise[] {
	const exs: Exercise[] = [];
	for (const s of domaine('qcm'))
		for (const troisieme of TROISIEMES[cleSuite(s.famille, s.decalage)] ?? [])
			for (const position of [0, 1, 2] as const)
				for (let g = 1; g <= graines; g++)
					exs.push(exerciceMotifsQcm(tirerQcmMotifs(s, prng(g), troisieme, position)));
	return exs;
}

describe('relectures du 30/12 : libellés accessibles', () => {
	it('L2 : aucun libellé ne dit « 1 en colonne » (toutes familles, décalages, étapes, solutions et propositions)', () => {
		const libelles: string[] = [];
		for (const f of FAMILLES)
			for (let m = 1; m <= 6; m++)
				for (const forme of FORMES) libelles.push(decrireMotif(mesCellules(f, m), forme));
		for (const s of domaine('saisie')) libelles.push(...ariaDe(exerciceMotifsSaisie(s)));
		for (const ex of qcmDuDomaine(2)) {
			libelles.push(...ariaDe(ex));
			if (ex.type === 'qcm') libelles.push(...(ex.choicesView ?? []).map((v) => v.label));
		}
		const fautifs = libelles.filter((l) => sansInsecable(l).includes(' 1 en colonne'));
		expect(premiers([...new Set(fautifs)]), `${fautifs.length} libellé(s)`).toEqual([]);
		// Le cas que L2 corrige est bien rencontré, sinon le balayage ne garderait rien.
		expect(
			libelles.filter((l) => sansInsecable(l).includes(' et 1 au-dessus, ')).length,
		).toBeGreaterThan(0);
	});

	it('A6 : les trois libellés d’un QCM sont deux à deux distincts (tout le domaine, chaque intrus, chaque place, échantillons)', () => {
		const exs = [...qcmDuDomaine(), ...ech.moduleQcm(), ...ech.catalogueQcm()];
		const ecarts: string[] = [];
		for (const ex of exs) {
			if (ex.type !== 'qcm') {
				ecarts.push(`format ${ex.type}`);
				continue;
			}
			const libelles = (ex.choicesView ?? []).map((v) => sansInsecable(v.label).trim());
			if (libelles.length !== 3 || new Set(libelles).size !== 3) ecarts.push(libelles.join(' | '));
		}
		expect(premiers(ecarts), `${ecarts.length} écart(s) sur ${exs.length}`).toEqual([]);
	});
});

/* ============================================================
   Corrections (contrat § 6.3, B4), dérivées à la main
   ============================================================ */

describe('correction générale (B4) : une étape par phrase', () => {
	it.each([
		[
			'equerre',
			0,
			"Compte les formes : 1, puis 3, puis 5. Il y en a 2 de plus à chaque étape. À l'étape 4, il y en a 7.",
		],
		[
			'ligne',
			1,
			"Compte les formes : 2, puis 3, puis 4. Il y en a 1 de plus à chaque étape. À l'étape 4, il y en a 5.",
		],
		[
			'troisTours',
			1,
			"Compte les formes : 6, puis 9, puis 12. Il y en a 3 de plus à chaque étape. À l'étape 4, il y en a 15.",
		],
		[
			'carre',
			0,
			"Les formes sont rangées en carré. À chaque étape, il y a une rangée et une colonne de plus. À l'étape 4, il y a 4 rangées de 4. Cela fait 16.",
		],
		// B4 : attention au décalage du carré (4, 9, 16 → 5 rangées de 5).
		[
			'carre',
			1,
			"Les formes sont rangées en carré. À chaque étape, il y a une rangée et une colonne de plus. À l'étape 4, il y a 5 rangées de 5. Cela fait 25.",
		],
		[
			'escalier',
			0,
			"Compte les formes : 1, puis 3, puis 6, puis 10. On ajoute 2, puis 3, puis 4. On ajoute chaque fois 1 de plus. À l'étape 5, on ajoute donc 5. 10 + 5 = 15.",
		],
	] as const)('%s, décalage %s', (f, d, attendu) => {
		expect(sansInsecable(correctionMotifs(suite(f, d)).generale)).toBe(attendu);
	});
});

describe('corrections ciblées (B4) : la réponse visée reçoit son texte, toute autre erreur la générale', () => {
	it.each([
		[
			'equerre',
			0,
			'6',
			'Tu as ajouté seulement 1 forme. À chaque étape, on en ajoute 2. 5 + 2 = 7.',
		],
		[
			'equerre',
			0,
			'9',
			"Tu as trouvé le nombre de formes de l'étape 5. On demande l'étape 4 : il y en a 7.",
		],
		[
			'troisRangees',
			1,
			'13',
			'Tu as ajouté seulement 1 forme. À chaque étape, on en ajoute 3. 12 + 3 = 15.',
		],
		[
			'ligne',
			1,
			'6',
			"Tu as trouvé le nombre de formes de l'étape 5. On demande l'étape 4 : il y en a 5.",
		],
		[
			'carre',
			0,
			'14',
			"Tu as ajouté 5 formes, comme à l'étape d'avant. Mais on ajoute 3, puis 5, puis 7. À l'étape 4, il y a 4 rangées de 4. Cela fait 16.",
		],
		[
			'carre',
			1,
			'23',
			"Tu as ajouté 7 formes, comme à l'étape d'avant. Mais on ajoute 5, puis 7, puis 9. À l'étape 4, il y a 5 rangées de 5. Cela fait 25.",
		],
		[
			'carre',
			1,
			'36',
			"Tu as trouvé le nombre de formes de l'étape 5. On demande l'étape 4 : il y en a 25.",
		],
		[
			'escalier',
			0,
			'14',
			"Tu as ajouté 4 formes, comme à l'étape d'avant. Mais l'ajout grandit de 1 à chaque étape. Cette fois, on ajoute 5. 10 + 5 = 15.",
		],
		[
			'escalier',
			0,
			'21',
			"Tu as trouvé le nombre de formes de l'étape 6. On demande l'étape 5 : il y en a 15.",
		],
	] as const)('%s, décalage %s, réponse %s', (f, d, saisie, attendu) => {
		expect(sansInsecable(texteCorrection(correctionMotifs(suite(f, d)), saisie) ?? '')).toBe(
			attendu,
		);
	});

	it('suite + 1 : aucune ciblée « un seul ajouté » (elle tomberait sur la bonne réponse)', () => {
		const c = correctionMotifs(suite('ligne', 0));
		expect((c.ciblees ?? []).map((x) => x.reponse)).toEqual(['5']);
	});

	it('tout le domaine de la saisie : générale, ciblées, et la générale pour toute autre erreur de 1 à 40', () => {
		const ecarts: string[] = [];
		for (const s of domaine('saisie')) {
			const ex = exerciceMotifsSaisie(s);
			const { lu } = analyserSaisie(ex);
			if (!lu || ex.type !== 'text' || !ex.correction) {
				ecarts.push(`${s.famille}/${s.decalage} : illisible ou sans correction`);
				continue;
			}
			const n = nom(lu);
			const generale = generaleAttendue(lu);
			if (sansInsecable(ex.correction.generale) !== generale)
				ecarts.push(`générale « ${ex.correction.generale} » au lieu de « ${generale} »`);
			const ciblees = cibleesAttendues(lu);
			const reponses = (ex.correction.ciblees ?? []).map((c) => c.reponse);
			if (reponses.includes(String(lu.N))) ecarts.push(`ciblée sur la bonne réponse : ${n}`);
			if (new Set(reponses).size !== reponses.length)
				ecarts.push(`deux ciblées de même réponse : ${n}`);
			for (let v = 1; v <= 40; v++) {
				if (v === lu.N) continue;
				const attendu = ciblees.get(v) ?? generale;
				const recu = sansInsecable(texteCorrection(ex.correction, String(v)) ?? '');
				if (recu !== attendu)
					ecarts.push(`${n}, réponse ${v} : « ${recu} » au lieu de « ${attendu} »`);
			}
		}
		expect(premiers(ecarts), `${ecarts.length} écart(s)`).toEqual([]);
	});

	it('QCM : l’explication est la générale, puis « Le bon dessin garde celui de l’étape K à la même place. » (textes arrêtés)', () => {
		const ex = exerciceMotifsQcm(tirerQcmMotifs(suite('equerre', 0), prng(4)));
		if (ex.type !== 'qcm') throw new Error(`format ${ex.type}`);
		expect(sansInsecable(ex.explication ?? '')).toBe(
			"Compte les formes : 1, puis 3, puis 5. Il y en a 2 de plus à chaque étape. À l'étape 4, il y en a 7. Le bon dessin garde celui de l'étape 3 à la même place.",
		);
	});

	it('« : » toujours précédé d’une espace insécable (question, corrections, explication, libellés)', () => {
		const textes: string[] = [];
		for (const s of domaine('saisie')) {
			const ex = exerciceMotifsSaisie(s);
			if (ex.type !== 'text') continue;
			textes.push(
				ex.question,
				ex.correction?.generale ?? '',
				...(ex.correction?.ciblees ?? []).map((c) => c.texte),
			);
		}
		for (const s of domaine('qcm')) {
			const ex = exerciceMotifsQcm(tirerQcmMotifs(s, prng(5)));
			if (ex.type !== 'qcm') continue;
			textes.push(ex.explication ?? '', ...(ex.choicesView ?? []).map((v) => v.label));
		}
		const fautifs = textes.filter((t) => /(?<!\u00a0):/.test(t));
		expect(premiers(fautifs)).toEqual([]);
	});
});

/* ============================================================
   Tirages isolés (contrat § 3)
   ============================================================ */

describe('tirage isolé : proportions par règle, forme et décalage uniformes', () => {
	it.each([
		[
			'saisie',
			ech.catalogueSaisie,
			analyserSaisie,
			{ '+1': 1 / 4, '+2': 1 / 4, '+3': 1 / 4, carré: 1 / 8, escalier: 1 / 8 },
		],
		[
			'qcm',
			ech.catalogueQcm,
			analyserQcm,
			{ '+1': 0, '+2': 3 / 8, '+3': 3 / 8, carré: 1 / 8, escalier: 1 / 8 },
		],
	] as const)(
		'%s : parts des règles du contrat, à 0,04 près',
		(_mode, echantillon, analyser, parts) => {
			const l = lus(echantillon(), analyser);
			for (const [g, p] of Object.entries(parts)) {
				const obs = part(l, (x) => GROUPE[x.famille] === g);
				expect(Math.abs(obs - p), `${g} : ${obs}`).toBeLessThan(0.04);
			}
		},
	);

	it.each([
		['saisie', ech.catalogueSaisie, analyserSaisie],
		['qcm', ech.catalogueQcm, analyserQcm],
	] as const)(
		'%s : chaque forme un tiers, décalage moitié-moitié dans les règles linéaires',
		(_m, echantillon, analyser) => {
			const l = lus(echantillon(), analyser);
			for (const forme of FORMES) {
				const obs = part(l, (x) => x.forme === forme);
				expect(Math.abs(obs - 1 / 3), `${forme} : ${obs}`).toBeLessThan(0.04);
			}
			const lin = l.filter((x) => lineaire(x.famille));
			const d1 = part(lin, (x) => x.decalage === 1);
			expect(Math.abs(d1 - 1 / 2), `décalage 1 : ${d1}`).toBeLessThan(0.05);
		},
	);

	it('règle + 2 : équerre une fois sur deux (saisie et QCM réunis)', () => {
		const l = [
			...lus(ech.catalogueSaisie(), analyserSaisie),
			...lus(ech.catalogueQcm(), analyserQcm),
		].filter((x) => GROUPE[x.famille] === '+2');
		const obs = part(l, (x) => x.famille === 'equerre');
		expect(Math.abs(obs - 1 / 2), `équerre : ${obs}`).toBeLessThan(0.05);
	});

	it('QCM : la bonne réponse en A, B ou C un tiers chacune ; trop loin une fois sur deux là où les deux tiennent', () => {
		const analyses = ech.catalogueQcm().map(analyserQcm);
		for (let i = 0; i < 3; i++) {
			const obs = part(analyses, (a) => a.sortes[i] === 'juste');
			expect(Math.abs(obs - 1 / 3), `juste en ${LETTRES[i]} : ${obs}`).toBeLessThan(0.04);
		}
		const deux = analyses.filter((a) => a.lu && (TROISIEMES[cleDe(a.lu)] ?? []).length === 2);
		const loin = part(deux, (a) => a.sortes.includes('tropLoin'));
		expect(Math.abs(loin - 1 / 2), `trop loin : ${loin} sur ${deux.length}`).toBeLessThan(0.06);
	});

	it('mode absent (fiche, bilan, impression) : saisie ; mode qcm : QCM', () => {
		const l = lecon();
		withSeed(3, () => {
			expect(l.exerciseType.generate({ level: 'cm1' }).type).toBe('text');
			expect(l.exerciseType.generate().type).toBe('text');
			expect(l.exerciseType.generate({ level: 'cm1', mode: 'saisie' }).type).toBe('text');
			expect(l.exerciseType.generate({ level: 'cm1', mode: 'qcm' }).type).toBe('qcm');
		});
	});

	it.each(
		MODES.flatMap((mode) =>
			R_CONSTANTS.map(([n, r]): [ModeMotifs, string, () => number] => [mode, n, r]),
		),
	)('%s, r constant %s : tirerSuiteMotifs termine et rend une suite admissible', (mode, _n, r) => {
		for (let i = 0; i < 5; i++) {
			const s = tirerSuiteMotifs(mode, r);
			expect(admissibleAttendu(s.famille, s.decalage, mode), `${s.famille}/${s.decalage}`).toBe(
				true,
			);
		}
	});
});

/* ============================================================
   Séries (contrat § 3, § 4)
   ============================================================ */

const cleDeSuite = (s: SuiteMotifs): string => cleSuite(s.famille, s.decalage);
const compter = <T>(xs: T[], k: (x: T) => string): Map<string, number> => {
	const m = new Map<string, number>();
	for (const x of xs) m.set(k(x), (m.get(k(x)) ?? 0) + 1);
	return m;
};
/** Chaque valeur ⌊n/3⌋ ou ⌈n/3⌉ fois (absente compte pour 0). */
function tourniquet<T>(xs: T[], valeurs: string[], k: (x: T) => string): boolean {
	const c = compter(xs, k);
	const [bas, haut] = [Math.floor(xs.length / 3), Math.ceil(xs.length / 3)];
	return valeurs.every((v) => (c.get(v) ?? 0) >= bas && (c.get(v) ?? 0) <= haut);
}

describe('série : clés sans doublon, non linéaires exactes, formes et lettres en tourniquet', () => {
	it('saisie, 8 : huit clés différentes, un carré, un escalier, deux suites + 1, deux + 2, deux + 3', () => {
		for (let g = 1; g <= 40; g++) {
			const serie = tirerSerieSuitesMotifs(8, 'saisie', prng(g));
			expect(new Set(serie.map(cleDeSuite)).size, `graine ${g}`).toBe(8);
			const groupes = compter(serie, (s) => GROUPE[s.famille]);
			expect(Object.fromEntries(groupes), `graine ${g}`).toEqual({
				'+1': 2,
				'+2': 2,
				'+3': 2,
				carré: 1,
				escalier: 1,
			});
		}
	});

	it('saisie, 11 : les onze clés, chacune une fois', () => {
		for (let g = 1; g <= 20; g++) {
			const serie = tirerSerieSuitesMotifs(11, 'saisie', prng(g));
			expect(new Set(serie.map(cleDeSuite)), `graine ${g}`).toEqual(clesAttendues('saisie'));
		}
	});

	it('QCM, 8 : les huit clés du QCM, chacune une fois (P10)', () => {
		for (let g = 1; g <= 40; g++) {
			const serie = tirerSerieQcmMotifs(8, prng(g)).map((q) => cleDeSuite(q.suite));
			expect(new Set(serie), `graine ${g}`).toEqual(clesAttendues('qcm'));
		}
	});

	it.each([3, 4, 5, 7, 8])(
		'%i items : exactement round(n / 4) suites non linéaires, dans les deux modes',
		(n) => {
			for (let g = 1; g <= 20; g++) {
				const saisie = tirerSerieSuitesMotifs(n, 'saisie', prng(g));
				const qcm = tirerSerieQcmMotifs(n, prng(g)).map((q) => q.suite);
				for (const serie of [saisie, qcm]) {
					expect(serie).toHaveLength(n);
					expect(serie.filter((s) => !lineaire(s.famille)).length, `graine ${g}`).toBe(
						Math.round(n / 4),
					);
					expect(new Set(serie.map(cleDeSuite)).size, `graine ${g}`).toBe(n);
				}
			}
		},
	);

	it('formes en tourniquet (saisie de 1 à 11 items, QCM de 1 à 8)', () => {
		for (let g = 1; g <= 10; g++) {
			for (let n = 1; n <= 11; n++)
				expect(
					tourniquet(tirerSerieSuitesMotifs(n, 'saisie', prng(g)), FORMES, (s) => s.forme),
					`saisie ${n}`,
				).toBe(true);
			for (let n = 1; n <= 8; n++)
				expect(
					tourniquet(tirerSerieQcmMotifs(n, prng(g)), FORMES, (q) => q.suite.forme),
					`qcm ${n}`,
				).toBe(true);
		}
	});

	it('QCM : la bonne lettre en tourniquet, quelle que soit la longueur de la série', () => {
		for (let g = 1; g <= 30; g++)
			for (let n = 1; n <= 8; n++) {
				const analyses = tirerSerieQcmMotifs(n, prng(g)).map((q) =>
					analyserQcm(exerciceMotifsQcm(q)),
				);
				expect(
					analyses.flatMap((a) => a.ecarts),
					`graine ${g}, ${n}`,
				).toEqual([]);
				expect(
					tourniquet(analyses, LETTRES, (a) => LETTRES[a.sortes.indexOf('juste')]),
					`lettres, graine ${g}, ${n}`,
				).toBe(true);
			}
	});

	it('QCM, série de 8 (B9) : « trop loin » pour les 4 suites de décalage 0, « partielle » pour les 4 autres', () => {
		const DECALAGE_0 = ['deuxRangees|0', 'equerre|0', 'troisRangees|0', 'carre|0'];
		for (let g = 1; g <= 30; g++) {
			const analyses = tirerSerieQcmMotifs(8, prng(g)).map((q) =>
				analyserQcm(exerciceMotifsQcm(q)),
			);
			expect(
				analyses.flatMap((a) => a.ecarts),
				`graine ${g}`,
			).toEqual([]);
			const intrus = analyses.map((a) => {
				const cle = a.lu ? cleDe(a.lu) : '?';
				return `${cle} : ${a.sortes.includes('tropLoin') ? 'tropLoin' : 'partielle'}`;
			});
			const attendus = analyses.map((a) => {
				const cle = a.lu ? cleDe(a.lu) : '?';
				return `${cle} : ${DECALAGE_0.includes(cle) ? 'tropLoin' : 'partielle'}`;
			});
			expect(intrus, `graine ${g}`).toEqual(attendus);
			expect(
				intrus.filter((x) => x.endsWith('tropLoin')).length,
				`graine ${g} : 4 plus grands, 4 plus petits`,
			).toBe(4);
		}
	});

	it.each(MODES)('catalogue, %s : une session de 8 sans doublon, sans écart', (mode) => {
		const l = lecon();
		for (let g = 1; g <= 10; g++) {
			const session = withSeed(g, () =>
				l.exerciseType.generateSession?.(8, { level: 'cm1', mode }),
			);
			expect(session, 'generateSession absent').toBeTruthy();
			const analyses = (session ?? []).map((ex) =>
				mode === 'qcm' ? analyserQcm(ex) : analyserSaisie(ex),
			);
			expect(analyses).toHaveLength(8);
			expect(analyses.flatMap((a) => a.ecarts)).toEqual([]);
			expect(new Set(analyses.map((a) => (a.lu ? cleDe(a.lu) : ''))).size, `graine ${g}`).toBe(8);
		}
	});

	it('catalogue, mode absent : une session de saisie (fiche imprimée, critère 3)', () => {
		const session =
			withSeed(7, () => lecon().exerciseType.generateSession?.(8, { level: 'cm1' })) ?? [];
		expect(session.map((ex) => ex.type)).toEqual(Array(8).fill('text'));
	});

	it.each(R_CONSTANTS)(
		'r constant %s : les séries et les propositions terminent, sans doublon',
		(_n, r) => {
			const saisie = tirerSerieSuitesMotifs(8, 'saisie', r);
			expect(new Set(saisie.map(cleDeSuite)).size).toBe(8);
			const qcm = tirerSerieQcmMotifs(8, r);
			expect(qcm.flatMap((q) => analyserQcm(exerciceMotifsQcm(q)).ecarts)).toEqual([]);
			expect(new Set(qcm.map((q) => cleDeSuite(q.suite))).size).toBe(8);
			for (const s of domaine('qcm'))
				expect(analyserQcm(exerciceMotifsQcm(tirerQcmMotifs(s, r))).ecarts).toEqual([]);
		},
	);
});

/* ============================================================
   Étayage (contrat § 11, B4) : un exemple qu'aucune suite ne montre (#490)
   ============================================================ */

describe('consigne du type (textes arrêtés du 30/12, L1)', () => {
	it('mot pour mot, la même pour les deux modes (elle ne parle ni de nombre ni de dessin à choisir)', () => {
		expect(lecon().exerciseType.consigne).toBe(
			"Regarde comment les dessins grandissent pour trouver l'étape suivante.",
		);
	});
});

describe('étayage : 2, 5, 8, puis 11, hors du domaine', () => {
	it('titre, règle (B4 mot pour mot) et trois étapes (contrat § 11)', () => {
		const contenu = etayagePour(lecon(), 'cm1');
		expect(contenu?.titre).toBe('La suite de dessins');
		expect(sansInsecable(contenu?.regle ?? '')).toBe(
			"Chaque dessin garde le dessin d'avant à la même place et lui ajoute des formes : trouve combien il en ajoute, puis continue.",
		);
		expect((contenu?.etapes ?? []).map(sansInsecable)).toEqual([
			'Compte les formes de chaque étape : 2, puis 5, puis 8.',
			'Il y en a 3 de plus à chaque étape.',
			"À l'étape 4, il y en a 8 + 3 = 11.",
		]);
	});

	it('les comptes de l’exemple du panneau ne sont ceux d’aucune suite admissible, dans aucun mode', () => {
		const etapes = etayagePour(lecon(), 'cm1')?.etapes ?? [];
		const m = /(\d+), puis (\d+), puis (\d+)/.exec(etapes.join(' '));
		expect(m, 'exemple introuvable dans le panneau').not.toBeNull();
		const exemple = m ? [m[1], m[2], m[3]].join() : '';
		for (const mode of MODES)
			for (const s of domaine(mode)) {
				const comptes = Array.from(
					{ length: montrees(s.famille) },
					(_, k) => mesCellules(s.famille, k + 1 + s.decalage).length,
				);
				expect(comptes.slice(0, 3).join(), `${s.famille}/${s.decalage}`).not.toBe(exemple);
			}
	});

	it('estExempleEtayageMotifs : faux sur tout le domaine des deux modes', () => {
		for (const mode of MODES)
			for (const s of domaine(mode))
				expect(estExempleEtayageMotifs(s), `${s.famille}/${s.decalage}`).toBe(false);
	});
});

/* ============================================================
   Déterminisme
   ============================================================ */

describe('déterminisme du tirage', () => {
	it('même r injecté, même suite, même série, mêmes propositions', () => {
		for (const g of [1, 7, 826, 2026]) {
			for (const mode of MODES) {
				expect(tirerSuiteMotifs(mode, prng(g))).toEqual(tirerSuiteMotifs(mode, prng(g)));
				expect(tirerSerieSuitesMotifs(8, mode, prng(g))).toEqual(
					tirerSerieSuitesMotifs(8, mode, prng(g)),
				);
			}
			expect(tirerSerieQcmMotifs(8, prng(g))).toEqual(tirerSerieQcmMotifs(8, prng(g)));
			expect(tirerQcmMotifs(suite('equerre', 0), prng(g))).toEqual(
				tirerQcmMotifs(suite('equerre', 0), prng(g)),
			);
		}
	});

	it('le tirage injecté ne consomme pas l’aléa global', () => {
		const temoin = withSeed(5, () => randFloat());
		const apres = withSeed(5, () => {
			tirerSuiteMotifs('saisie', prng(9));
			tirerSerieSuitesMotifs(8, 'saisie', prng(9));
			tirerSerieQcmMotifs(8, prng(9));
			tirerQcmMotifs(suite('carre', 0), prng(9));
			return randFloat();
		});
		expect(apres).toBe(temoin);
	});

	it('la construction des exercices est pure (aucun aléa caché)', () => {
		const r = prng(3);
		for (let i = 0; i < 20; i++) {
			const s = tirerSuiteMotifs('qcm', r);
			const q = tirerQcmMotifs(s, r);
			const [a, ...autres] = [1, 4, 7].map((g) =>
				JSON.stringify(withSeed(g, () => [exerciceMotifsSaisie(s), exerciceMotifsQcm(q)])),
			);
			for (const x of autres) expect(x).toBe(a);
		}
	});
});

/* ---------- Typographie (constat du 30/12 après correctifs) ----------
   À 360 px, « Quel dessin vient à l'étape 4 ? » laissait le « ? » seul sur sa ligne :
   l'espace devant la ponctuation haute était ordinaire. Règle française : une insécable
   devant « ? », « ! », « : » et « ; », dans tout texte affiché de la leçon (question,
   consigne, explication, corrections, libellés des propositions). La voix (`parle`) et
   la réponse stockée (gate #578 : pas d'insécable dans une réponse) ne sont pas visées. */
describe('typographie : aucune espace ordinaire devant « ? », « ! », « : », « ; »', () => {
	const ESPACE_ORDINAIRE_PONCTUATION = / [?!:;]/;
	function textesAffiches(ex: Exercise): string[] {
		if (ex.type === 'text') {
			const c = ex.correction;
			return [ex.question, ...(c ? [c.generale, ...(c.ciblees ?? []).map((t) => t.texte)] : [])];
		}
		if (ex.type === 'qcm')
			return [ex.question, ex.explication ?? '', ...(ex.choicesView ?? []).map((v) => v.label)];
		throw new Error(`format « ${ex.type} » inattendu pour cette leçon`);
	}

	it('dans la consigne du type', () => {
		const consigne = lecon().exerciseType.consigne ?? '';
		expect(consigne).not.toMatch(ESPACE_ORDINAIRE_PONCTUATION);
	});

	for (const mode of MODES) {
		it(`dans tous les textes d'exercice, mode ${mode}, sur tout le domaine`, () => {
			const fautifs: string[] = [];
			for (const s of domaine(mode)) {
				const exs =
					mode === 'saisie'
						? [exerciceMotifsSaisie(s)]
						: [1, 2, 3].map((g) => exerciceMotifsQcm(tirerQcmMotifs(s, prng(g))));
				for (const ex of exs)
					for (const t of textesAffiches(ex))
						if (ESPACE_ORDINAIRE_PONCTUATION.test(t)) fautifs.push(t);
			}
			expect(premiers([...new Set(fautifs)])).toEqual([]);
		});
	}
});
