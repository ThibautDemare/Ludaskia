/* ============================================================
   Suites de motifs (#826, CM1, catégorie « Algèbre ») : « Je continue les dessins ».
   Module PUR (aucun DOM, aucun effet de bord à l'import).

   Programme CM1 (`cm1-maths.md` § 1.7, « L'algèbre (initiation) ») : repérer comment une
   suite de dessins grandit et la prolonger. Trois étapes montrées (quatre pour l'escalier,
   dont 1, 3, 6 se prolongerait aussi en 10 ou en 11), seule l'étape suivante est demandée
   (critère 10). Chaque étape garde la précédente à la même place et lui ajoute des formes ;
   une seule forme (carré, rond ou triangle) par suite.

   Deux modes : choisir le bon dessin parmi trois (conseillé), écrire le nombre de formes.

   Familles (taille m, cases [colonne, rang], rang 0 en bas, ancrées en (0, 0)) :
   - + 1 : une ligne, ou une tour (la ligne debout) ;
   - + 2 : deux rangées, deux tours, ou une équerre (2m - 1) ;
   - + 3 : trois rangées, ou trois tours ;
   - non linéaires : le carré (m²) et l'escalier (m(m + 1) / 2, monte vers la droite).
   L'étape k est la taille k + décalage (0 ou 1).

   Domaine (`estSuiteMotifsAdmissible`, contrat § 2.1, B1, B3) : toutes les étapes jusqu'à
   la cible tiennent dans une boîte de 5 sur 5, réponse jusqu'à 20 (25 pour le carré). Au
   QCM, ni suite + 1 (« une seule forme ajoutée » y serait la bonne réponse) ni carré de 25
   (aucun autre dessin de 25 formes ne tient dans la boîte).

   Trois propositions au QCM (B9) : la bonne, une « disposition » (même nombre de formes,
   rangées autrement, TOUJOURS là), et un intrus qui alterne entre « partielle » (une forme
   ajoutée au lieu de k, ou le dernier ajout répété quand l'ajout grandit) et « trop loin »
   (l'étape d'après). La bonne partage donc toujours son nombre avec un distracteur : compter
   ne suffit pas, il faut regarder le dessin.

   Tirages (contrat § 3) : isolé, en huitièmes, saisie + 1 2, + 2 2, + 3 2, carré 1,
   escalier 1 ; QCM + 2 3, + 3 3, carré 1, escalier 1. Série : round(count / 4) non
   linéaires, le reste réparti entre les règles linéaires à un près, jamais deux fois les
   mêmes nombres (clé : famille sans son orientation, et décalage), formes et bonne lettre en
   tourniquet ; au QCM, « trop loin » pour la moitié de la série quand il tient.

   Exclusions de tirage (#490) : l'exemple du panneau d'aide compte 2, puis 5, puis 8 ;
   aucune famille ne le produit, et `estExempleEtayageMotifs` l'écarte si une famille
   ajoutée plus tard le faisait.

   Testabilité : tout l'aléa passe par un `r` injecté (`randFloat` par défaut, donc rejoué
   par `withSeed` pour le corrigé). Chaque tirage pioche dans une liste déjà admissible : un
   `r` constant termine.
   ============================================================ */
import type {
	CorrectionSaisie,
	Exercise,
	ExerciseType,
	GenerateOpts,
	ModeOption,
} from '../../core/exercise';
import { checkNumeriqueOuTexte } from '../../core/check-helpers';
import {
	decrireMotif,
	renderFigure,
	type Cellule,
	type FormeMotif,
	type LettreMotif,
} from '../../core/figures';
import type { SafeHtml } from '../../core/html';
import { indice, piocher, randFloat, sample } from '../../core/utils';
import { etayageRedige, MODE_QCM_POINT, type LessonInput } from '../_shared';

export { decrireMotif };

/* ---------- Représentation ---------- */

export type FamilleMotif =
	| 'ligne'
	| 'tour'
	| 'deuxRangees'
	| 'deuxTours'
	| 'equerre'
	| 'troisRangees'
	| 'troisTours'
	| 'carre'
	| 'escalier';
export interface SuiteMotifs {
	famille: FamilleMotif;
	decalage: 0 | 1;
	forme: FormeMotif;
}
export type ModeMotifs = 'saisie' | 'qcm';

/** Côté de la boîte, en cases : le même dans les deux modes, pour les étapes comme pour les
 *  propositions (B1). */
export const BOITE = 5;

const FORMES: readonly FormeMotif[] = ['carre', 'rond', 'triangle'];
const DECALAGES: readonly (0 | 1)[] = [0, 1];

const cle = ([c, r]: Cellule): string => `${c},${r}`;
/** Ordre canonique : rangée par rangée de bas en haut, puis de gauche à droite. */
const canonique = (cs: Cellule[]): Cellule[] => [...cs].sort((a, b) => a[1] - b[1] || a[0] - b[0]);
/** Mêmes cases, à la même place (l'ordre ne compte pas). */
function memes(a: readonly Cellule[], b: readonly Cellule[]): boolean {
	return a.length === b.length && contient(a, b);
}
/** `grand` contient `petit` à la même place. */
function contient(grand: readonly Cellule[], petit: readonly Cellule[]): boolean {
	const s = new Set(grand.map(cle));
	return petit.every((c) => s.has(cle(c)));
}

/** Rectangle de `largeur` × `hauteur` ancré en (0, 0), en ordre canonique. */
function rectangle(largeur: number, hauteur: number): Cellule[] {
	const cs: Cellule[] = [];
	for (let j = 0; j < hauteur; j++) for (let i = 0; i < largeur; i++) cs.push([i, j]);
	return cs;
}
/** Rangées alignées à gauche, lues de bas en haut. */
function rangees(largeurs: readonly number[]): Cellule[] {
	return largeurs.flatMap((l, j) => Array.from({ length: l }, (_, i): Cellule => [i, j]));
}
/** Colonnes posées de gauche à droite, chacune partant du bas. */
function colonnes(hauteurs: readonly number[]): Cellule[] {
	return canonique(
		hauteurs.flatMap((h, i) => Array.from({ length: h }, (_, j): Cellule => [i, j])),
	);
}

/** Les cases de la taille `m` d'une famille (tableau de l'en-tête), en ordre canonique. */
export function cellulesTaille(f: FamilleMotif, m: number): Cellule[] {
	switch (f) {
		case 'ligne':
			return rectangle(m, 1);
		case 'tour':
			return rectangle(1, m);
		case 'deuxRangees':
			return rectangle(m, 2);
		case 'deuxTours':
			return rectangle(2, m);
		case 'troisRangees':
			return rectangle(m, 3);
		case 'troisTours':
			return rectangle(3, m);
		case 'carre':
			return rectangle(m, m);
		case 'equerre':
			return canonique([
				...rectangle(m, 1),
				...Array.from({ length: m - 1 }, (_, j): Cellule => [0, j + 1]),
			]);
		case 'escalier':
			return colonnes(Array.from({ length: m }, (_, i) => i + 1));
	}
}

type Groupe = '+1' | '+2' | '+3' | 'carre' | 'escalier';
const GROUPE: Record<FamilleMotif, Groupe> = {
	ligne: '+1',
	tour: '+1',
	deuxRangees: '+2',
	deuxTours: '+2',
	equerre: '+2',
	troisRangees: '+3',
	troisTours: '+3',
	carre: 'carre',
	escalier: 'escalier',
};
const FAMILLES_DU_GROUPE: Record<Groupe, readonly FamilleMotif[]> = {
	'+1': ['ligne', 'tour'],
	'+2': ['deuxRangees', 'deuxTours', 'equerre'],
	'+3': ['troisRangees', 'troisTours'],
	carre: ['carre'],
	escalier: ['escalier'],
};
const estLineaire = (f: FamilleMotif): boolean => f !== 'carre' && f !== 'escalier';
/** La famille sans son orientation : la clé de série porte sur les NOMBRES montrés. */
const BASE: Record<FamilleMotif, FamilleMotif> = {
	ligne: 'ligne',
	tour: 'ligne',
	deuxRangees: 'deuxRangees',
	deuxTours: 'deuxRangees',
	equerre: 'equerre',
	troisRangees: 'troisRangees',
	troisTours: 'troisRangees',
	carre: 'carre',
	escalier: 'escalier',
};

/** Trois étapes montrées, quatre pour l'escalier. */
export const etapesMontrees = (s: SuiteMotifs): 3 | 4 => (s.famille === 'escalier' ? 4 : 3);
/** L'étape demandée : celle qui suit la dernière montrée. */
export const etapeCible = (s: SuiteMotifs): number => etapesMontrees(s) + 1;
export const cellulesEtape = (s: SuiteMotifs, k: number): Cellule[] =>
	cellulesTaille(s.famille, k + s.decalage);
export const comptesMontres = (s: SuiteMotifs): number[] =>
	Array.from({ length: etapesMontrees(s) }, (_, i) => cellulesEtape(s, i + 1).length);
export const reponseMotifs = (s: SuiteMotifs): number => cellulesEtape(s, etapeCible(s)).length;

export function tientDansBoite(cs: readonly Cellule[], boite: number): boolean {
	return cs.every(([x, y]) => x >= 0 && y >= 0 && x < boite && y < boite);
}

/* ---------- Propositions du QCM (B9) ---------- */

export type SorteProposition = 'juste' | 'partielle' | 'disposition' | 'tropLoin';
export type TroisiemeMotif = 'partielle' | 'tropLoin';
export interface PropositionMotif {
	sorte: SorteProposition;
	cellules: Cellule[];
}
export interface QcmMotifs {
	suite: SuiteMotifs;
	/** Dans l'ordre A, B, C. */
	propositions: [PropositionMotif, PropositionMotif, PropositionMotif];
}

/** « Une seule forme ajoutée » (+ 2, + 3) ou « le dernier ajout répété » (carré, escalier) :
 *  la dernière étape montrée, plus les premières cases de l'ajout, rangée par rangée de bas
 *  en haut, puis de gauche à droite (contrat § 4, B3 d). */
export function propositionPartielle(s: SuiteMotifs): Cellule[] {
	const K = etapesMontrees(s);
	const dernier = cellulesEtape(s, K);
	const pris = new Set(dernier.map(cle));
	const ajout = cellulesEtape(s, K + 1).filter((c) => !pris.has(cle(c)));
	const comptes = comptesMontres(s);
	const p = estLineaire(s.famille) ? 1 : comptes[K - 1] - comptes[K - 2];
	return canonique([...dernier, ...ajout.slice(0, p)]);
}

/** Rangées pleines de largeur `w`, la dernière incomplète. */
function rangeesPleines(n: number, w: number): number[] {
	const pleines: number[] = Array.from({ length: Math.floor(n / w) }, () => w);
	return n % w === 0 ? pleines : [...pleines, n % w];
}

/** Autres formes « propres » de `n` cases (rangées alignées à gauche), par priorité :
 *  palier 1, rectangles, équerre (n impair) et escalier montant vers la gauche (n
 *  triangulaire) ; palier 2, rangées pleines de largeur w (de la boîte à 2), et les mêmes
 *  en colonnes (contrat § 4.1). */
function formesDe(n: number, boite: number): Cellule[][][] {
	const palier1: Cellule[][] = [];
	for (let r = 1; r <= boite; r++) if (n % r === 0) palier1.push(rectangle(n / r, r));
	if (n % 2 === 1) palier1.push(cellulesTaille('equerre', (n + 1) / 2));
	const t = Math.round((Math.sqrt(8 * n + 1) - 1) / 2);
	if ((t * (t + 1)) / 2 === n) palier1.push(rangees(Array.from({ length: t }, (_, j) => t - j)));
	const palier2: Cellule[][] = [];
	for (let w = boite; w >= 2; w--) {
		const largeurs = rangeesPleines(n, w);
		palier2.push(rangees(largeurs), colonnes(largeurs));
	}
	return [palier1, palier2];
}

/** Dessins de « disposition » : autant de formes que la bonne réponse, rangées autrement.
 *  Chacun tient dans la boîte, n'est pas la bonne réponse, a un autre libellé, et ne contient
 *  PAS la dernière étape montrée à la même place (sinon il se défendrait). Le carré n'en a
 *  aucun qui passe ce dernier filtre : pour lui seul, il est levé, et la disposition est les
 *  rangées pleines de la boîte (5, 5, 5 et 1 pour 16 formes, B9). */
export function dispositionsAlternatives(s: SuiteMotifs): Cellule[][] {
	const boite = BOITE;
	const K = etapesMontrees(s);
	const juste = cellulesEtape(s, K + 1);
	const dernier = cellulesEtape(s, K);
	const libelle = decrireMotif(juste, s.forme);
	const valide = (cs: Cellule[], filtrer: boolean): boolean =>
		tientDansBoite(cs, boite) &&
		!memes(cs, juste) &&
		!(filtrer && contient(cs, dernier)) &&
		decrireMotif(cs, s.forme) !== libelle;
	if (s.famille === 'carre')
		return [rangees(rangeesPleines(juste.length, boite))].filter((cs) => valide(cs, false));
	for (const palier of formesDe(juste.length, boite)) {
		const vus = new Set<string>();
		const retenus = palier.filter((cs) => {
			const k = canonique(cs).map(cle).join(' ');
			if (vus.has(k) || !valide(cs, true)) return false;
			vus.add(k);
			return true;
		});
		if (retenus.length > 0) return retenus;
	}
	return [];
}

/** L'intrus qui tient, à côté de la bonne et de la disposition : « partielle » partout où
 *  elle diffère de la bonne (pas en + 1), « trop loin » si l'étape d'après tient. */
export function troisiemesPossibles(s: SuiteMotifs): TroisiemeMotif[] {
	const C = etapeCible(s);
	const possibles: TroisiemeMotif[] = [];
	if (!memes(propositionPartielle(s), cellulesEtape(s, C))) possibles.push('partielle');
	if (tientDansBoite(cellulesEtape(s, C + 1), BOITE)) possibles.push('tropLoin');
	return possibles;
}

/* ---------- Domaine ---------- */

const plafond = (f: FamilleMotif): number => (f === 'carre' ? 25 : 20);

/** Vrai ssi la suite respecte le domaine du mode (voir l'en-tête). Ne regarde pas l'exemple
 *  du panneau d'aide : le tirage l'écarte à part. */
export function estSuiteMotifsAdmissible(s: SuiteMotifs, mode: ModeMotifs): boolean {
	for (let k = 1; k <= etapeCible(s); k++)
		if (!tientDansBoite(cellulesEtape(s, k), BOITE)) return false;
	if (reponseMotifs(s) > plafond(s.famille)) return false;
	if (mode === 'saisie') return true;
	return (
		GROUPE[s.famille] !== '+1' &&
		dispositionsAlternatives(s).length > 0 &&
		troisiemesPossibles(s).length > 0
	);
}

/* ---------- Exemple du panneau d'aide (#490) ---------- */

const EXEMPLE_ETAYAGE = [2, 5, 8];

/** Vrai si les trois premières étapes comptent 2, puis 5, puis 8 : les nombres écrits dans
 *  le panneau d'aide. Aucune famille actuelle ne les produit. */
export function estExempleEtayageMotifs(s: SuiteMotifs): boolean {
	return comptesMontres(s).slice(0, 3).join() === EXEMPLE_ETAYAGE.join();
}

const estTirable = (s: SuiteMotifs, mode: ModeMotifs): boolean =>
	estSuiteMotifsAdmissible(s, mode) && !estExempleEtayageMotifs(s);

/* ---------- Tirage isolé ---------- */

/** Huit parts égales : la part de chaque règle (contrat § 3). */
const PLAN_ISOLE: Record<ModeMotifs, readonly Groupe[]> = {
	saisie: ['+1', '+1', '+2', '+2', '+3', '+3', 'carre', 'escalier'],
	qcm: ['+2', '+2', '+2', '+3', '+3', '+3', 'carre', 'escalier'],
};

/** Une famille du groupe ; en + 2, l'équerre une fois sur deux, sinon deux rangées ou deux
 *  tours. */
function familleDuGroupe(g: Groupe, r: () => number): FamilleMotif {
	if (g === '+2') return r() < 1 / 2 ? 'equerre' : piocher(r, ['deuxRangees', 'deuxTours']);
	return piocher(r, FAMILLES_DU_GROUPE[g]);
}

function decalagesTirables(famille: FamilleMotif, mode: ModeMotifs): (0 | 1)[] {
	return DECALAGES.filter((decalage) => estTirable({ famille, decalage, forme: 'carre' }, mode));
}

/** Tirage isolé (révision, `generate`) : règle, famille, forme, puis décalage parmi ceux que
 *  le mode admet. */
export function tirerSuiteMotifs(mode: ModeMotifs, r: () => number = randFloat): SuiteMotifs {
	const famille = familleDuGroupe(piocher(r, PLAN_ISOLE[mode]), r);
	const forme = piocher(r, FORMES);
	const decalages = decalagesTirables(famille, mode);
	if (decalages.length === 0) throw new Error(`suite de motifs : ${famille} hors du domaine`);
	return { famille, decalage: piocher(r, decalages), forme };
}

/* ---------- Série ---------- */

interface CleSerie {
	cle: string;
	decalage: 0 | 1;
	/** Les orientations de la clé (deux rangées ou deux tours, par exemple). */
	familles: FamilleMotif[];
}

/** Les clés tirables d'un groupe, dans un ordre fixe. */
function clesDuGroupe(g: Groupe, mode: ModeMotifs): CleSerie[] {
	const cles: CleSerie[] = [];
	for (const famille of FAMILLES_DU_GROUPE[g])
		for (const decalage of decalagesTirables(famille, mode)) {
			const k = `${BASE[famille]}|${decalage}`;
			const deja = cles.find((c) => c.cle === k);
			if (deja) deja.familles.push(famille);
			else cles.push({ cle: k, decalage, familles: [famille] });
		}
	return cles;
}

/** `total` réparti entre les `groupes` à un près (surplus tiré par `r`), sans dépasser l'offre
 *  de chacun : l'excédent passe au premier groupe de la liste qui a encore de la place, puis,
 *  au-delà de toute l'offre, en tourniquet (des clés se répéteront). */
function repartir(
	total: number,
	groupes: readonly Groupe[],
	offre: (g: Groupe) => number,
	r: () => number,
): number[] {
	const k = groupes.length;
	const quotas = groupes.map(() => Math.floor(total / k));
	const indices = groupes.map((_, i) => i);
	for (const i of sample(indices, total - Math.floor(total / k) * k, r)) quotas[i]++;
	let excedent = 0;
	quotas.forEach((q, i) => {
		const o = offre(groupes[i]);
		if (q > o) {
			excedent += q - o;
			quotas[i] = o;
		}
	});
	for (let i = 0; i < k && excedent > 0; i++) {
		const pris = Math.min(offre(groupes[i]) - quotas[i], excedent);
		quotas[i] += pris;
		excedent -= pris;
	}
	for (let i = 0; excedent > 0; i = (i + 1) % k) {
		quotas[i]++;
		excedent--;
	}
	return quotas;
}

/** Règles linéaires d'une série, dans l'ordre où elles reçoivent l'excédent (contrat § 3). */
const LINEAIRES: Record<ModeMotifs, readonly Groupe[]> = {
	saisie: ['+2', '+3', '+1'],
	qcm: ['+2', '+3'],
};

/** Série de `count` suites (fiche, bilan, impression, lien partagé, contrat § 3) :
 *  round(count / 4) non linéaires (un carré et un escalier tant que les deux ont une clé
 *  libre), le reste réparti entre les règles linéaires du mode ; jamais deux fois la même
 *  clé tant que l'offre suffit ; formes en tourniquet ; ordre mélangé. */
export function tirerSerieSuitesMotifs(
	count: number,
	mode: ModeMotifs,
	r: () => number = randFloat,
): SuiteMotifs[] {
	const n = Math.max(0, Math.floor(count));
	const offre = (g: Groupe): number => clesDuGroupe(g, mode).length;
	const nonLineaires = sample(['carre', 'escalier'] as const, 2, r);
	const quotasNL = repartir(Math.round(n / 4), nonLineaires, offre, r);
	const quotasL = repartir(n - Math.round(n / 4), LINEAIRES[mode], offre, r);
	const plan: Groupe[] = [
		...nonLineaires.flatMap((g, i) => Array.from({ length: quotasNL[i] }, () => g)),
		...LINEAIRES[mode].flatMap((g, i) => Array.from({ length: quotasL[i] }, () => g)),
	];
	const poses = new Set<string>();
	const formes = sample(FORMES, FORMES.length, r);
	const serie = plan.map((g, i): SuiteMotifs => {
		const cles = clesDuGroupe(g, mode);
		const libres = cles.filter((c) => !poses.has(c.cle));
		const choisie = piocher(r, libres.length > 0 ? libres : cles);
		poses.add(choisie.cle);
		return {
			famille: piocher(r, choisie.familles),
			decalage: choisie.decalage,
			forme: formes[i % formes.length],
		};
	});
	return sample(serie, serie.length, r);
}

/* ---------- QCM ---------- */

const LETTRES: readonly LettreMotif[] = ['A', 'B', 'C'];

/** Les trois propositions d'une suite du QCM : la bonne en `position` (tirée sinon), la
 *  disposition, et l'intrus `troisieme` (tiré à pile ou face quand les deux tiennent). */
export function tirerQcmMotifs(
	s: SuiteMotifs,
	r: () => number = randFloat,
	troisieme?: TroisiemeMotif,
	position?: 0 | 1 | 2,
): QcmMotifs {
	const dispositions = dispositionsAlternatives(s);
	const possibles = troisiemesPossibles(s);
	if (dispositions.length === 0 || possibles.length === 0)
		throw new Error(`suite de motifs hors du domaine du QCM : ${s.famille}/${s.decalage}`);
	const sorte =
		troisieme ?? (possibles.length === 2 ? (r() < 1 / 2 ? 'partielle' : 'tropLoin') : possibles[0]);
	if (!possibles.includes(sorte))
		throw new Error(`« ${sorte} » impossible pour ${s.famille}/${s.decalage}`);
	const C = etapeCible(s);
	const juste: PropositionMotif = { sorte: 'juste', cellules: cellulesEtape(s, C) };
	const disposition: PropositionMotif = {
		sorte: 'disposition',
		cellules: canonique(piocher(r, dispositions)),
	};
	const intrus: PropositionMotif = {
		sorte,
		cellules: sorte === 'partielle' ? propositionPartielle(s) : cellulesEtape(s, C + 1),
	};
	const place = position ?? indice(r, 3);
	const autres = r() < 1 / 2 ? [disposition, intrus] : [intrus, disposition];
	const [a, b, c] = [0, 1, 2].map((i) => (i === place ? juste : autres[i < place ? i : i - 1]));
	return { suite: s, propositions: [a, b, c] };
}

/** Série de `count` QCM : les suites de `tirerSerieSuitesMotifs`, la bonne lettre en
 *  tourniquet, et « trop loin » pour la moitié de la série, pris parmi les suites où il
 *  tient (B9 : sur une série de 8, les quatre suites de décalage 0). */
export function tirerSerieQcmMotifs(count: number, r: () => number = randFloat): QcmMotifs[] {
	const suites = tirerSerieSuitesMotifs(count, 'qcm', r);
	const n = suites.length;
	const lettres = sample([0, 1, 2] as const, 3, r);
	const positions = sample(
		suites.map((_, i) => lettres[i % 3]),
		n,
		r,
	);
	const possibles = suites.map(troisiemesPossibles);
	const deux = possibles.flatMap((p, i) => (p.length === 2 ? [i] : []));
	const viseLoin = Math.floor(n / 2) + (n % 2 === 1 && r() < 1 / 2 ? 1 : 0);
	const loin = new Set(sample(deux, Math.min(deux.length, viseLoin), r));
	return suites.map((s, i) =>
		tirerQcmMotifs(
			s,
			r,
			possibles[i].length === 2 ? (loin.has(i) ? 'tropLoin' : 'partielle') : possibles[i][0],
			positions[i],
		),
	);
}

/* ---------- Correction et exercices ---------- */

/** Correction rédigée (B4, pédagogue, mot pour mot ; une étape par phrase ; espace
 *  insécable avant « : ») et ciblée sur l'intrus de la saisie : « une forme ajoutée » (+ 2,
 *  + 3), « le dernier ajout répété » (carré, escalier), « l'étape d'après » (toutes). */
export function correctionMotifs(s: SuiteMotifs): CorrectionSaisie {
	const comptes = comptesMontres(s);
	const K = comptes.length;
	const C = etapeCible(s);
	const N = reponseMotifs(s);
	const cK = comptes[K - 1];
	const e = cK - comptes[K - 2];
	const d = N - cK;
	const ajouts = comptes.slice(1).map((c, i) => c - comptes[i]);
	const liste = comptes.join(', puis ');
	const m = C + s.decalage;
	const carre = `À l'étape ${C}, il y a ${m} rangées de ${m}. Cela fait ${N}.`;
	const ciblees: { reponse: string; texte: string }[] = [];
	let generale: string;
	if (s.famille === 'carre') {
		generale = `Les formes sont rangées en carré. À chaque étape, il y a une rangée et une colonne de plus. ${carre}`;
		ciblees.push({
			reponse: String(cK + e),
			texte: `Tu as ajouté ${e} formes, comme à l'étape d'avant. Mais on ajoute ${[...ajouts, d].join(', puis ')}. ${carre}`,
		});
	} else if (s.famille === 'escalier') {
		generale = `Compte les formes\u00a0: ${liste}. On ajoute ${ajouts.join(', puis ')}. On ajoute chaque fois 1 de plus. À l'étape ${C}, on ajoute donc ${d}. ${cK} + ${d} = ${N}.`;
		ciblees.push({
			reponse: String(cK + e),
			texte: `Tu as ajouté ${e} formes, comme à l'étape d'avant. Mais l'ajout grandit de 1 à chaque étape. Cette fois, on ajoute ${d}. ${cK} + ${d} = ${N}.`,
		});
	} else {
		generale = `Compte les formes\u00a0: ${liste}. Il y en a ${d} de plus à chaque étape. À l'étape ${C}, il y en a ${N}.`;
		// En + 1, « une seule forme ajoutée » EST la bonne réponse : pas de ciblée.
		if (d > 1)
			ciblees.push({
				reponse: String(cK + 1),
				texte: `Tu as ajouté seulement 1 forme. À chaque étape, on en ajoute ${d}. ${cK} + ${d} = ${N}.`,
			});
	}
	ciblees.push({
		reponse: String(cellulesEtape(s, C + 1).length),
		texte: `Tu as trouvé le nombre de formes de l'étape ${C + 1}. On demande l'étape ${C}\u00a0: il y en a ${N}.`,
	});
	return { generale, ciblees };
}

/** La suite dessinée : les étapes montrées et, cachée jusqu'à la réponse, la suivante. */
function figureSuite(s: SuiteMotifs): SafeHtml {
	const K = etapesMontrees(s);
	return renderFigure({
		kind: 'suiteMotifs',
		forme: s.forme,
		boite: BOITE,
		etapes: Array.from({ length: K }, (_, i) => cellulesEtape(s, i + 1)),
		solution: cellulesEtape(s, K + 1),
	});
}

const parleDebut = (s: SuiteMotifs): string =>
	`Regarde les dessins des étapes 1 à ${etapesMontrees(s)}.`;

/** L'exercice de saisie d'une suite. Pure : la même suite donne le même exercice. */
export function exerciceMotifsSaisie(s: SuiteMotifs): Exercise {
	const C = etapeCible(s);
	return {
		type: 'text',
		// Textes arrêtés du 30/12 : le champ suivi de « formes », que `poserChamp` pose avec lui
		// (dernier mot de l'énoncé, E3). Insécable devant « ? » : il ne reste jamais seul sur
		// sa ligne (N1).
		question: `Combien de formes à l'étape ${C}\u00a0? @ formes`,
		answer: String(reponseMotifs(s)),
		figure: figureSuite(s),
		parle: `${parleDebut(s)} Combien de formes y a-t-il à l'étape ${C} ?`,
		correction: correctionMotifs(s),
	};
}

/** L'exercice de choix d'une suite et de ses trois propositions. Pure. */
export function exerciceMotifsQcm(q: QcmMotifs): Exercise {
	const s = q.suite;
	const K = etapesMontrees(s);
	const C = K + 1;
	// Invariant : une proposition juste, toujours. Sans elle, « A » deviendrait la bonne réponse
	// en silence (Q7) : mieux vaut que le tirage casse.
	const juste = q.propositions.findIndex((p) => p.sorte === 'juste');
	if (juste < 0) throw new Error('Suite de motifs : aucune proposition juste parmi les trois.');
	return {
		type: 'qcm',
		question: `Quel dessin vient à l'étape ${C}\u00a0?`,
		answer: `le dessin ${LETTRES[juste]}`,
		choices: LETTRES.map((l) => `le dessin ${l}`),
		choicesView: q.propositions.map((p, i) => ({
			html: renderFigure({
				kind: 'motifPropose',
				forme: s.forme,
				boite: BOITE,
				cellules: p.cellules,
				lettre: LETTRES[i],
			}),
			label: `Dessin ${LETTRES[i]}\u00a0: ${decrireMotif(p.cellules, s.forme)}`,
		})),
		figure: figureSuite(s),
		// Textes arrêtés du 30/12 : la générale donne déjà l'ajout et le total ; reste la place,
		// seule à départager la bonne réponse de la « disposition » (même nombre de formes, B9).
		explication: `${correctionMotifs(s).generale} Le bon dessin garde celui de l'étape ${K} à la même place.`,
		parle: `${parleDebut(s)} Quel dessin vient à l'étape ${C} ? Choisis le dessin A, B ou C.`,
	};
}

/* ---------- Type d'exercice ---------- */

const MODES: ModeOption[] = [
	{ ...MODE_QCM_POINT, label: 'Je choisis le bon dessin', hint: 'parmi 3' },
	{ id: 'saisie', label: "J'écris le nombre de formes", hint: 'au clavier', icon: 'keyboard' },
];

function motifsType(): ExerciseType {
	return {
		modes: MODES,
		// Textes arrêtés du 30/12 (L1) : valable pour les deux modes, elle ne nomme ni le
		// nombre ni le dessin à choisir.
		consigne: "Regarde comment les dessins grandissent pour trouver l'étape suivante.",
		// Mode absent (fiche imprimée, bilan) : la saisie.
		generate: (opts?: GenerateOpts) =>
			opts?.mode === 'qcm'
				? exerciceMotifsQcm(tirerQcmMotifs(tirerSuiteMotifs('qcm')))
				: exerciceMotifsSaisie(tirerSuiteMotifs('saisie')),
		generateSession: (count: number, opts?: GenerateOpts) =>
			opts?.mode === 'qcm'
				? tirerSerieQcmMotifs(count).map(exerciceMotifsQcm)
				: tirerSerieSuitesMotifs(count, 'saisie').map(exerciceMotifsSaisie),
		check: checkNumeriqueOuTexte,
		levels: ['cm1'],
	};
}

/* ---------- Catalogue ---------- */
export const SUITES_MOTIFS_LESSONS: (LessonInput & { excludeFromSprint?: boolean })[] = [
	{
		id: 'math-suite-motifs',
		label: 'Je continue les dessins',
		motsCles: ['suite de motifs', 'dessins', 'formes', 'étape suivante', 'algèbre'],
		exerciseType: motifsType(),
		// Exemple jamais posé : aucune famille ne compte 2, puis 5, puis 8
		// (`estExempleEtayageMotifs`). Les mots de la correction d'une suite + 3.
		etayage: [
			etayageRedige(
				'La suite de dessins',
				"Chaque dessin garde le dessin d'avant à la même place et lui ajoute des formes\u00a0: trouve combien il en ajoute, puis continue.",
				[
					'Compte les formes de chaque étape\u00a0: 2, puis 5, puis 8.',
					'Il y en a 3 de plus à chaque étape.',
					"À l'étape 4, il y en a 8 + 3 = 11.",
				],
			),
		],
		// Des dessins à observer et une règle à trouver : hors chrono (commentaire du 29/12).
		excludeFromSprint: true,
	},
];
