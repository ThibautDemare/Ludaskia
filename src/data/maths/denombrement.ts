/* ============================================================
   « Problèmes : compter et trouver le mieux » (#760, CM1) : dénombrement et
   optimisation, sur le runner de problèmes (une sous-question, réponse entière).
   Module PUR (aucun DOM, aucun effet de bord à l'import).

   Cinq familles, trois méthodes :
   - ASSOCIATIONS (tenues, menus, glaces) : `simple` (a × b), `interdit` (une association
     refusée : a × b − 1), `limite` (un élément ne va qu'avec un seul : (a − 1) × b + 1).
     Les deux dernières sont celles où multiplier les deux nombres de l'énoncé est FAUX
     (critère 10) : l'enfant doit lister, pas reconnaître une multiplication ;
   - PIÈCES ET BILLETS : payer une somme exacte avec le moins de pièces et de billets
     (1 €, 2 €, 5 €, 10 €, 20 €) ;
   - BOÎTES : ranger des œufs dans des boîtes PLEINES de 6 et de 4, le moins de boîtes.

   Aucun arbre, aucune factorielle, aucun rangement ordonné (critère 17). Aucune
   sous-question ne porte de `calcul` : le déroulé d'étayage montrerait « 3 × 2 = 6 »,
   exactement le réflexe que la leçon déjoue. L'étayage est celui de la MÉTHODE du
   problème (`familleEtayage`) : un par habillage pour les associations, un pour les
   pièces, un pour les boîtes. Textes validés par le pedagogue-primaire le 31/12/2026.

   Séries (`tirerSerieDenombrement`) : 3/4/3 (simples, avec contrainte, optimisations) au
   plus fort reste ; contraintes alternées interdit/limite, optimisations alternées
   pièces/boîtes, habillages en rotation, énoncés distincts. Tout l'aléa passe par `r`.
   ============================================================ */
import type { Exercise, ExerciseType } from '../../core/exercise';
import { indice, piocher, randFloat, repartirAuPlusFort, sample } from '../../core/utils';
import type { EtayageEntree } from '../../core/etayage';
import { etayageRedige } from '../_shared';
import type { LessonInput } from '../_shared';

/* ---------- Types ---------- */

export type FamilleDenombrement = 'simple' | 'interdit' | 'limite' | 'pieces' | 'boites';
export type GroupeDenombrement = 'simple' | 'contrainte' | 'optimisation';
export type HabillageId = 'tenues' | 'menus' | 'glaces';
/** Famille d'étayage d'un problème : la méthode à montrer. Les tenues n'en portent pas,
 *  elles ont l'entrée GÉNÉRALE de la leçon (celle du bouton de l'en-tête). */
export type FamilleEtayageDenombrement = 'menus' | 'glaces' | 'pieces' | 'boites';

export type ProblemeDenombrement =
	| { famille: 'simple' | 'interdit' | 'limite'; habillage: HabillageId; a: number; b: number }
	| { famille: 'pieces'; somme: number }
	| { famille: 'boites'; total: number };

type Association = Extract<ProblemeDenombrement, { habillage: HabillageId }>;

export const HABILLAGES: readonly HabillageId[] = ['tenues', 'menus', 'glaces'];
/** Pièces de 1 € et 2 €, billets de 5 €, 10 € et 20 €. */
export const VALEURS_EUROS: readonly number[] = [1, 2, 5, 10, 20];
export const BOITES = { grande: 6, petite: 4, objet: 'œufs' } as const;
/** Totaux de la banque : les totaux pairs ≤ 30 dont la solution optimale utilise les DEUX
 *  tailles (10 à 28), plus 18 et 24 (#760, correction B2), rangés avec des grandes boîtes
 *  seulement (3 et 4 boîtes) : ils démentent le réflexe « diviser par 6 puis ajouter 1 »,
 *  juste sur tous les autres. 12 et 30 (une seule taille aussi) restent hors banque. */
export const TOTAUX_BOITES: readonly number[] = [10, 14, 16, 18, 20, 22, 24, 26, 28];

export const groupeDe = (f: FamilleDenombrement): GroupeDenombrement =>
	f === 'simple' ? 'simple' : f === 'interdit' || f === 'limite' ? 'contrainte' : 'optimisation';

export function familleEtayageDe(p: ProblemeDenombrement): FamilleEtayageDenombrement | undefined {
	if (p.famille === 'pieces' || p.famille === 'boites') return p.famille;
	return p.habillage === 'tenues' ? undefined : p.habillage;
}

/* ---------- Réponses ---------- */

/** Décomposition d'une somme avec le moins de pièces et de billets, décroissante. Le
 *  système 1-2-5-10-20 est canonique : prendre d'abord ce qui vaut le plus (la méthode de
 *  l'étayage) donne le minimum. */
export function minPiecesBillets(somme: number): number[] {
	const out: number[] = [];
	let reste = Math.max(0, Math.floor(somme));
	for (const v of [...VALEURS_EUROS].sort((x, y) => y - x))
		while (reste >= v) {
			out.push(v);
			reste -= v;
		}
	return out;
}

/** Rangement en boîtes pleines avec le moins de boîtes, ou `null` s'il n'y en a pas.
 *  Une grande boîte de plus fait toujours une boîte de moins au total : on part du plus
 *  de grandes boîtes possible et on en retire une à la fois. */
export function minBoites(total: number): { grandes: number; petites: number } | null {
	if (!Number.isInteger(total) || total < 0) return null;
	for (let g = Math.floor(total / BOITES.grande); g >= 0; g--) {
		const reste = total - g * BOITES.grande;
		if (reste % BOITES.petite === 0) return { grandes: g, petites: reste / BOITES.petite };
	}
	return null;
}

/** `minBoites`, pour un total de la banque : un total sans rangement possible est une
 *  erreur de donnée, signalée plutôt que rendue en réponse vide. */
function boitesDe(total: number): { grandes: number; petites: number } {
	const m = minBoites(total);
	if (!m) throw new Error(`${total} ${BOITES.objet} : aucun rangement en boîtes pleines`);
	return m;
}

export function reponseDenombrement(p: ProblemeDenombrement): number {
	if (p.famille === 'pieces') return minPiecesBillets(p.somme).length;
	if (p.famille === 'boites') {
		const m = boitesDe(p.total);
		return m.grandes + m.petites;
	}
	if (p.famille === 'interdit') return p.a * p.b - 1;
	if (p.famille === 'limite') return (p.a - 1) * p.b + 1;
	return p.a * p.b;
}

/* ---------- Bornes (matériau du pédagogue, § 7 ; textes validés) ---------- */

/** De 2 à 6 par catégorie, au plus 30 cas à lister (critère 9), glaces à 2 ou 3 cornets ;
 *  `simple` ≤ 24, avec une contrainte ≤ 20 ; jamais une réponse égale à a + b, quelle que
 *  soit la famille (correction B1 : simple 2 et 2, interdit 2 et 3 ou 3 et 2, limite 3 et
 *  2 : additionner les deux nombres de l'énoncé réussirait). Pièces : de 6 à 49 €, en 2 à
 *  5 pièces et billets. Boîtes : les totaux de `TOTAUX_BOITES`. */
export function estAdmissibleDenombrement(p: ProblemeDenombrement): boolean {
	if (p.famille === 'pieces') {
		const n = minPiecesBillets(p.somme).length;
		return Number.isInteger(p.somme) && p.somme >= 6 && p.somme <= 49 && n >= 2 && n <= 5;
	}
	if (p.famille === 'boites') return TOTAUX_BOITES.includes(p.total);
	const { a, b } = p;
	if (!Number.isInteger(a) || !Number.isInteger(b)) return false;
	if (a < 2 || a > 6 || b < 2 || b > 6 || a * b > 30) return false;
	if (p.habillage === 'glaces' && b > 3) return false;
	const r = reponseDenombrement(p);
	if (r === a + b) return false;
	return r <= (p.famille === 'simple' ? 24 : 20);
}

/* ---------- Textes ---------- */

const MOINS = '\u2212';

/** Qui choisit sa tenue : un prénom et son pronom. */
interface Personne {
	prenom: string;
	pronom: 'elle' | 'il';
}
const PRENOMS: readonly Personne[] = [
	{ prenom: 'Lina', pronom: 'elle' },
	{ prenom: 'Tom', pronom: 'il' },
	{ prenom: 'Inès', pronom: 'elle' },
	{ prenom: 'Noé', pronom: 'il' },
];
const FAMILLES_ASSOCIATION: readonly Association['famille'][] = ['simple', 'interdit', 'limite'];

/** Le prénom d'un problème, FIXÉ par ses nombres et sa famille (l'exercice reste pur, et
 *  deux problèmes voisins ne mettent pas toujours en scène la même personne). */
function personneDuProbleme(p: Association): Personne {
	return PRENOMS[(p.a * 7 + p.b * 3 + FAMILLES_ASSOCIATION.indexOf(p.famille)) % PRENOMS.length];
}

/** Tous les textes d'un habillage : l'énoncé (les fonctions reçoivent la personne, que
 *  seules les tenues nomment), puis les mots de l'explication, accords compris. */
interface TextesHabillage {
	situation: (a: number, b: number, qui: Personne) => string;
	question: (qui: Personne) => string;
	interdit: (qui: Personne) => string;
	limite: string;
	chacun: string;
	elements: string;
	partenaires: string;
	resultats: string;
	un: string;
	interditAccorde: string;
	special: string;
	resultat: string;
	autre: string;
	autres: string;
	chacunFin: string;
}

const majuscule = (pronom: Personne['pronom']): string => (pronom === 'elle' ? 'Elle' : 'Il');

const HABILLAGE_TEXTES: Record<HabillageId, TextesHabillage> = {
	tenues: {
		situation: (a, b, qui) =>
			`${qui.prenom} a ${a} hauts différents et ${b} bas différents. Une tenue, c'est un haut et un bas.`,
		question: (qui) => `Combien de tenues différentes peut-${qui.pronom} faire ?`,
		interdit: (qui) => `${majuscule(qui.pronom)} refuse de mettre le haut rouge avec le bas vert.`,
		limite: 'Le haut rouge va seulement avec le bas noir.',
		chacun: 'Chacun',
		elements: 'hauts',
		partenaires: 'bas',
		resultats: 'tenues',
		un: 'une',
		interditAccorde: 'interdite',
		special: 'Le haut rouge',
		resultat: 'tenue',
		autre: "L'autre haut",
		autres: 'autres hauts',
		chacunFin: 'chacun',
	},
	menus: {
		situation: (a, b) =>
			`À la cantine, il y a ${a} entrées différentes et ${b} desserts différents. Un menu, c'est une entrée et un dessert.`,
		question: () => 'Combien de menus différents peut-on composer ?',
		interdit: () => 'On ne peut pas prendre la salade avec la tarte.',
		limite: 'Avec la salade, on peut seulement prendre la compote.',
		chacun: 'Chacune',
		elements: 'entrées',
		partenaires: 'desserts',
		resultats: 'menus',
		un: 'un',
		interditAccorde: 'interdit',
		special: 'La salade',
		resultat: 'menu',
		autre: "L'autre entrée",
		autres: 'autres entrées',
		chacunFin: 'chacune',
	},
	glaces: {
		situation: (a, b) =>
			`Le glacier propose ${a} parfums différents et ${b} cornets différents. Une glace, c'est un parfum dans un cornet.`,
		question: () => 'Combien de glaces différentes peut-on choisir ?',
		interdit: () => 'Le glacier ne met pas le citron dans le cornet au chocolat.',
		limite: 'Le citron va seulement dans le cornet nature.',
		chacun: 'Chacun',
		elements: 'parfums',
		partenaires: 'cornets',
		resultats: 'glaces',
		un: 'une',
		interditAccorde: 'interdite',
		special: 'Le citron',
		resultat: 'glace',
		autre: "L'autre parfum",
		autres: 'autres parfums',
		chacunFin: 'chacun',
	},
};

/** « 2 + 2 + 2 » : `v` écrit `n` fois. L'addition répétée, jamais « 3 × 2 ». */
const repete = (v: number, n: number): string =>
	Array.from({ length: n }, () => String(v)).join(' + ');

function explicationAssociation(p: Association): string {
	const w = HABILLAGE_TEXTES[p.habillage];
	const { a, b } = p;
	if (p.famille === 'simple')
		return `${w.chacun} des ${a} ${w.elements} va avec ${b} ${w.partenaires} : ${repete(b, a)} = ${a * b} ${w.resultats}.`;
	if (p.famille === 'interdit')
		return `On peut former ${a * b} ${w.resultats}, mais ${w.un} est ${w.interditAccorde} : ${a * b} ${MOINS} 1 = ${a * b - 1}.`;
	const suite =
		a === 2
			? `${w.autre} en donne ${b} : 1 + ${b} = ${b + 1}.`
			: `Les ${a - 1} ${w.autres} en donnent ${b} ${w.chacunFin} : 1 + ${repete(b, a - 1)} = ${(a - 1) * b + 1}.`;
	return `${w.special} donne 1 ${w.resultat}. ${suite}`;
}

/** « 30 € = 20 € + 10 € : il faut 2 billets. » avec un seul type (correction B3 : « 2
 *  billets, donc 2 » répétait le nombre) ; « 7 € = 5 € + 2 € : 1 billet et 1 pièce, donc
 *  2. » avec les deux, où le total n'est écrit nulle part ailleurs. */
function explicationPieces(somme: number): string {
	const d = minPiecesBillets(somme);
	const billets = d.filter((v) => v >= 5).length;
	const pieces = d.length - billets;
	const morceaux = [
		billets ? `${billets} billet${billets > 1 ? 's' : ''}` : '',
		pieces ? `${pieces} pièce${pieces > 1 ? 's' : ''}` : '',
	].filter(Boolean);
	const egalite = `${somme} € = ${d.map((v) => `${v} €`).join(' + ')}`;
	return morceaux.length === 1
		? `${egalite} : il faut ${morceaux[0]}.`
		: `${egalite} : ${morceaux.join(' et ')}, donc ${d.length}.`;
}

/** « 6 + 6 + 6 + 4 = 22 : il faut 4 boîtes. », grandes boîtes d'abord. */
function explicationBoites(total: number): string {
	const m = boitesDe(total);
	const termes = [
		...Array.from({ length: m.grandes }, () => BOITES.grande),
		...Array.from({ length: m.petites }, () => BOITES.petite),
	];
	return `${termes.join(' + ')} = ${total} : il faut ${termes.length} boîtes.`;
}

const Q_PIECES = 'Combien de pièces et de billets te faut-il au minimum ?';
const Q_BOITES = 'Combien de boîtes faut-il au minimum ?';

function texteProbleme(p: ProblemeDenombrement): {
	enonce: string;
	question: string;
	explication: string;
} {
	if (p.famille === 'pieces')
		return {
			enonce: `Tu veux payer ${p.somme} € exactement avec des pièces de 1 € et de 2 €, et des billets de 5 €, de 10 € et de 20 €. Tu en as autant que tu veux.`,
			question: Q_PIECES,
			explication: explicationPieces(p.somme),
		};
	if (p.famille === 'boites')
		return {
			enonce: `On range ${p.total} ${BOITES.objet} dans des boîtes de ${BOITES.grande} et des boîtes de ${BOITES.petite}. Toutes les boîtes utilisées doivent être pleines.`,
			question: Q_BOITES,
			explication: explicationBoites(p.total),
		};
	const t = HABILLAGE_TEXTES[p.habillage];
	const qui = personneDuProbleme(p);
	const contrainte =
		p.famille === 'interdit' ? ` ${t.interdit(qui)}` : p.famille === 'limite' ? ` ${t.limite}` : '';
	return {
		enonce: `${t.situation(p.a, p.b, qui)}${contrainte}`,
		question: t.question(qui),
		explication: explicationAssociation(p),
	};
}

export const CONSIGNE_DENOMBREMENT =
	'Résous le problème. Tu peux faire une liste sur ton brouillon.';

/** L'exercice d'un problème : pur, entièrement fixé par le problème. */
export function exerciceDenombrement(p: ProblemeDenombrement): Exercise {
	const { enonce, question, explication } = texteProbleme(p);
	const famille = familleEtayageDe(p);
	return {
		type: 'probleme',
		enonce,
		etapes: [{ question, answer: reponseDenombrement(p) }],
		parle: `${enonce} ${question}`,
		explication,
		...(famille !== undefined ? { familleEtayage: famille } : {}),
	};
}

/* ============================================================
   Tirages
   ============================================================ */

/** Problèmes admissibles d'une famille (et d'un habillage), dans un ordre fixe. */
function candidatsAssociation(
	famille: Association['famille'],
	habillage: HabillageId,
): ProblemeDenombrement[] {
	const out: ProblemeDenombrement[] = [];
	for (let a = 2; a <= 6; a++)
		for (let b = 2; b <= 6; b++) {
			const p: ProblemeDenombrement = { famille, habillage, a, b };
			if (estAdmissibleDenombrement(p)) out.push(p);
		}
	return out;
}
const SOMMES: ProblemeDenombrement[] = Array.from({ length: 44 }, (_, i) => i + 6)
	.map((somme): ProblemeDenombrement => ({ famille: 'pieces', somme }))
	.filter(estAdmissibleDenombrement);
const BOITES_CANDIDATS: ProblemeDenombrement[] = TOTAUX_BOITES.map((total) => ({
	famille: 'boites',
	total,
}));
const ASSOCIATIONS: Record<Association['famille'], Record<HabillageId, ProblemeDenombrement[]>> = {
	simple: {
		tenues: candidatsAssociation('simple', 'tenues'),
		menus: candidatsAssociation('simple', 'menus'),
		glaces: candidatsAssociation('simple', 'glaces'),
	},
	interdit: {
		tenues: candidatsAssociation('interdit', 'tenues'),
		menus: candidatsAssociation('interdit', 'menus'),
		glaces: candidatsAssociation('interdit', 'glaces'),
	},
	limite: {
		tenues: candidatsAssociation('limite', 'tenues'),
		menus: candidatsAssociation('limite', 'menus'),
		glaces: candidatsAssociation('limite', 'glaces'),
	},
};

const cleProbleme = (p: ProblemeDenombrement): string => JSON.stringify(p);

/** Un candidat absent de `pris`, à partir d'un indice tiré par `r` puis en avançant : le
 *  tirage termine même avec un `r` constant. */
function tirerParmi(
	candidats: readonly ProblemeDenombrement[],
	pris: Set<string>,
	r: () => number,
): ProblemeDenombrement | undefined {
	if (!candidats.length) return undefined;
	const depart = indice(r, candidats.length);
	for (let k = 0; k < candidats.length; k++) {
		const p = candidats[(depart + k) % candidats.length];
		if (!pris.has(cleProbleme(p))) return p;
	}
	return undefined;
}

/** Poids d'une série, dans l'ordre de départage : contrainte, optimisation, simple. */
const POIDS_SERIE: readonly number[] = [4, 3, 3];

/** Répartition d'une série : proportions 3/4/3 (simples, contraintes, optimisations) au
 *  plus fort reste ; à reste égal, contrainte puis optimisation puis simple. */
export function planSerieDenombrement(count: number): {
	simple: number;
	contrainte: number;
	optimisation: number;
} {
	const [contrainte, optimisation, simple] = repartirAuPlusFort(
		Math.max(0, Math.floor(count)),
		POIDS_SERIE,
	);
	return { contrainte, optimisation, simple };
}

/** Partage `n` en deux parts d'écart au plus un ; la part qui prend l'unité de plus (si
 *  `n` est impair) est tirée par `r`. */
function partager(n: number, r: () => number): [number, number] {
	const petit = Math.floor(n / 2);
	const grand = n - petit;
	return r() < 0.5 ? [grand, petit] : [petit, grand];
}

/** Une série de `count` problèmes, mélangée par `r`, aux garanties décrites en tête. */
export function tirerSerieDenombrement(
	count: number,
	r: () => number = randFloat,
): ProblemeDenombrement[] {
	const plan = planSerieDenombrement(count);
	const [nbInterdit, nbLimite] = partager(plan.contrainte, r);
	const [nbPieces, nbBoites] = partager(plan.optimisation, r);
	// Associations rangées par famille, habillages en rotation sur toute la suite : trois
	// associations consécutives couvrent les trois habillages, et chaque famille répartit
	// les siennes sur les trois (jamais plus d'un tiers arrondi au-dessus par habillage).
	const familles: Association['famille'][] = [
		...Array.from({ length: plan.simple }, (): Association['famille'] => 'simple'),
		...Array.from({ length: nbInterdit }, (): Association['famille'] => 'interdit'),
		...Array.from({ length: nbLimite }, (): Association['famille'] => 'limite'),
	];
	const decalage = indice(r, HABILLAGES.length);
	const pris = new Set<string>();
	const out: ProblemeDenombrement[] = [];
	const garder = (p: ProblemeDenombrement | undefined): void => {
		if (!p) return;
		pris.add(cleProbleme(p));
		out.push(p);
	};
	familles.forEach((f, i) => {
		const habillage = HABILLAGES[(decalage + i) % HABILLAGES.length];
		garder(tirerParmi(ASSOCIATIONS[f][habillage], pris, r));
	});
	for (let i = 0; i < nbPieces; i++) garder(tirerParmi(SOMMES, pris, r));
	for (let i = 0; i < nbBoites; i++) garder(tirerParmi(BOITES_CANDIDATS, pris, r));
	return sample(out, out.length, r);
}

/** Un problème isolé (révision, repli) : simple 30 %, interdit 20 %, limite 20 %,
 *  pièces 15 %, boîtes 15 % ; habillage et nombres uniformes parmi les admissibles. */
export function tirerProblemeDenombrement(r: () => number = randFloat): ProblemeDenombrement {
	const u = r();
	if (u < 0.7) {
		const famille: Association['famille'] = u < 0.3 ? 'simple' : u < 0.5 ? 'interdit' : 'limite';
		return piocher(r, ASSOCIATIONS[famille][piocher(r, HABILLAGES)]);
	}
	return piocher(r, u < 0.85 ? SOMMES : BOITES_CANDIDATS);
}

/* ---------- Étayage : une entrée par méthode ---------- */

const TITRE_ASSOCIATIONS = 'Compter toutes les associations';
const REGLE_ASSOCIATIONS =
	"Pour compter toutes les possibilités, écris-les dans l'ordre : n'en oublie aucune et n'écris pas deux fois la même.";
const ETAPE3_ASSOCIATIONS = "Barre ce qui n'est pas permis, s'il y en a, puis compte.";

const pourFamille = (f: FamilleEtayageDenombrement, e: EtayageEntree): EtayageEntree => ({
	...e,
	famille: f,
});

const ETAYAGE_DENOMBREMENT: EtayageEntree[] = [
	// Entrée GÉNÉRALE (bouton de l'en-tête, exemple d'avant-série, tenues) : en premier.
	etayageRedige(TITRE_ASSOCIATIONS, REGLE_ASSOCIATIONS, [
		'Prends le premier haut et écris-le avec chaque bas.',
		'Fais pareil avec les autres hauts, un par un.',
		ETAPE3_ASSOCIATIONS,
	]),
	pourFamille(
		'menus',
		etayageRedige(TITRE_ASSOCIATIONS, REGLE_ASSOCIATIONS, [
			'Prends la première entrée et écris-la avec chaque dessert.',
			'Fais pareil avec les autres entrées, une par une.',
			ETAPE3_ASSOCIATIONS,
		]),
	),
	pourFamille(
		'glaces',
		etayageRedige(TITRE_ASSOCIATIONS, REGLE_ASSOCIATIONS, [
			'Prends le premier parfum et écris-le avec chaque cornet.',
			'Fais pareil avec les autres parfums, un par un.',
			ETAPE3_ASSOCIATIONS,
		]),
	),
	pourFamille(
		'pieces',
		etayageRedige(
			'Payer avec le moins de pièces et de billets',
			"Pour utiliser le moins de pièces et de billets, prends d'abord ceux qui valent le plus.",
			[
				'Prends le billet ou la pièce qui vaut le plus, sans dépasser la somme.',
				'Regarde combien il reste à payer.',
				"Recommence jusqu'à 0, puis compte les billets et les pièces.",
			],
		),
	),
	pourFamille(
		'boites',
		etayageRedige(
			'Ranger avec le moins de boîtes',
			'Pour utiliser le moins de boîtes, remplis le plus possible de grandes boîtes. Toutes les boîtes doivent être pleines.',
			[
				'Essaie avec le plus possible de grandes boîtes.',
				'Si le reste ne remplit pas exactement des petites boîtes, enlève une grande boîte.',
				'Compte toutes les boîtes, les grandes et les petites.',
			],
		),
	),
];

/* ---------- Fabrique d'ExerciseType ---------- */

function denombrementType(): ExerciseType {
	return {
		// Format « problème » (#199) : classé sans appeler generate() (#348), exclu du sprint.
		exerciseKind: 'probleme',
		levels: ['cm1'],
		consigne: CONSIGNE_DENOMBREMENT,
		generate: (): Exercise => exerciceDenombrement(tirerProblemeDenombrement()),
		generateSession: (count: number): Exercise[] =>
			tirerSerieDenombrement(count).map(exerciceDenombrement),
		check: () => false, // corrigé par le runner dédié, jamais génériquement
	};
}

/* ---------- Catalogue ---------- */

export const DENOMBREMENT_LESSONS: LessonInput[] = [
	{
		id: 'math-prob-denombrement',
		label: 'Problèmes : compter et trouver le mieux',
		motsCles: [
			'compter',
			'combien de façons',
			'possibilités',
			'tenues',
			'menus',
			'le moins possible',
			'pièces',
			'billets',
			'boîtes',
		],
		exerciseType: denombrementType(),
		etayage: ETAYAGE_DENOMBREMENT,
	},
];
