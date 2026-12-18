/* ============================================================
   Calcul mental CM1 — Multiples de 2, de 3 et de 5 (#802).
   ------------------------------------------------------------
   « Trouver, dans une liste, les multiples de 2, de 3 et de 5 » : la tâche donnée en
   classe de CM1, sur des nombres jusqu'à 1 000. Une LISTE À COCHER (`qcmMulti` avec
   `liste`, core/exercise.ts) de 6 à 8 nombres, UN seul diviseur par liste. Leçon distincte
   de `math-divisibilite-2-5-10` (#250), qui reconnaît un multiple de 2, 5 ou 10 à son
   écriture, un nombre à la fois : celle-ci ajoute 3, qui se décide par le calcul.

   Ce que le cadrage fixe (issue #802, critères gelés), et où c'est tenu ici :
   - diviseur 3 sur la moitié des listes, 2 et 5 sur le reste (critère 4,
     `tirerDiviseur`) : 2 et 5 sont déjà entraînés ailleurs, ils servent ici de cas
     faciles en contraste avec 3 ;
   - nombres entre 10 et 1 000, au moins un à 2 chiffres et un à 3 (critère 2) ;
   - de ZÉRO à TOUS les nombres à cocher, sans compte qui domine (critère 3,
     `tirerCompte`) : une proportion devinable dispenserait de calculer ;
   - dans toute liste mêlée, le PIÈGE de son diviseur (critère 5, `piegeDe`) ;
   - une liste sur cinq formulée côté diviseur (critère 8, programme CM1 l.41-42) ;
   - preuve de chaque nombre par la multiplication ou la division (critère 7), et JAMAIS
     la somme des chiffres (critère 12 : le critère par 3 est au programme du CM2) ;
     pour 2 et 5 seulement, le rappel du dernier chiffre.
   Textes : avis pedagogue-primaire du 18/12/2026, repris tels quels.

   INVARIANT PROJET : ce qui est à cocher (`correctes`) et chaque preuve sont CALCULÉS
   puis STOCKÉS à la génération ; le runner ne recalcule rien. Tout l'aléa passe par
   `randFloat` (via `rnd`/`sample`) : le corrigé imprimé rejoue la feuille sous la même
   graine (`withSeed`).
   ============================================================ */
import type { Exercise, ExerciseType, ModeOption, RepliListe } from '../../core/exercise';
import { checkAnswer } from '../../core/exercise';
import type { SchoolLevel } from '../../core/catalog';
import { formatNombre } from '../../core/nombres';
import { LIGNE_COMBIEN } from '../../core/qcm-liste';
import { enumererFr, randFloat, rnd, sample } from '../../core/utils';
import { etayageRedige, type LessonInput } from '../_shared';

const NIVEAUX: SchoolLevel[] = ['cm1'];

/** Diviseurs entraînés (critère 2). 4, 6 et 9 sont hors périmètre (lot suivant possible). */
export type Diviseur = 2 | 3 | 5;

/** Formulation de la consigne : côté multiples (« Coche les multiples de 3. »), ou côté
    diviseur (« Coche les nombres dont 3 est un diviseur. »). */
export type CoteListe = 'multiples' | 'diviseur';

/* ---------- Textes (avis pedagogue-primaire, 18/12/2026) ---------- */

const consigneListe = (d: Diviseur, cote: CoteListe): string =>
	cote === 'multiples'
		? `Coche les multiples de ${d}.`
		: `Coche les nombres dont ${d} est un diviseur.`;

const consignePapier = (d: Diviseur, cote: CoteListe): string =>
	cote === 'multiples'
		? `Entoure les multiples de ${d}. ${LIGNE_COMBIEN}`
		: `Entoure les nombres dont ${d} est un diviseur. ${LIGNE_COMBIEN}`;

/* Rappel du dernier chiffre, pour 2 et pour 5 SEULEMENT : par 3, le dernier chiffre ne dit
   rien, et la leçon n'enseigne pas le critère par 3 (CM2). */
function suffixeDernierChiffre(n: number, d: Diviseur): string {
	const u = n % 10;
	const multiple = n % d === 0;
	if (d === 2)
		return multiple
			? ` Il finit par ${u}, un chiffre pair.`
			: ` Il finit par ${u}, un chiffre impair.`;
	if (d === 5) return multiple ? ` Il finit par ${u}.` : ' Il ne finit ni par 0 ni par 5.';
	return '';
}

/** Preuve d'un nombre de la liste, SANS le libellé de tête (« Oublié : », « Coché à
    tort : »), que pose la correction. Quotient et reste calculés ici, une fois. Exportée
    pour que le testeur dérive ses attendus de premiers principes, pas de cette fonction. */
export function justificationNombre(n: number, d: Diviseur, cote: CoteListe): string {
	const nf = formatNombre(n);
	const q = formatNombre(Math.floor(n / d));
	const r = n % d;
	const phrase =
		r === 0
			? cote === 'multiples'
				? `${nf} est un multiple de ${d}, car ${nf} = ${d} × ${q}.`
				: `${d} est un diviseur de ${nf}, car ${nf} = ${d} × ${q}.`
			: cote === 'multiples'
				? `${nf} n'est pas un multiple de ${d}, car ${nf} = ${d} × ${q} + ${r}. Il reste ${r}.`
				: `${d} n'est pas un diviseur de ${nf}, car ${nf} = ${d} × ${q} + ${r}. Il reste ${r}.`;
	return phrase + suffixeDernierChiffre(n, d);
}

function bravoListe(d: Diviseur, cote: CoteListe, aCocher: string[]): string {
	if (aCocher.length === 0)
		return cote === 'multiples'
			? `Bravo, aucun de ces nombres n'est un multiple de ${d}.`
			: `Bravo, aucun de ces nombres n'a ${d} pour diviseur.`;
	if (aCocher.length === 1)
		return cote === 'multiples'
			? `Bravo, la liste est juste : le seul multiple de ${d} est ${aCocher[0]}.`
			: `Bravo, la liste est juste : le seul nombre dont ${d} est un diviseur est ${aCocher[0]}.`;
	return cote === 'multiples'
		? `Bravo, la liste est juste : les multiples de ${d} sont ${enumererFr(aCocher)}.`
		: `Bravo, la liste est juste : les nombres dont ${d} est un diviseur sont ${enumererFr(aCocher)}.`;
}

/* Corrigé papier : les nombres à entourer, sans preuve (avis pedagogue-primaire). */
function corrigePapier(d: Diviseur, cote: CoteListe, aCocher: string[]): string {
	if (aCocher.length === 0)
		return cote === 'multiples'
			? `Aucun multiple de ${d} dans cette liste.`
			: `Aucun nombre de cette liste n'a ${d} pour diviseur.`;
	return cote === 'multiples'
		? `Multiples de ${d} : ${enumererFr(aCocher)}.`
		: `Nombres dont ${d} est un diviseur : ${enumererFr(aCocher)}.`;
}

/* ---------- Tirage d'une liste ---------- */

/* Diviseur 3 sur la moitié des listes, 2 et 5 sur un quart chacun (critère 4 : 3 entre
   40 et 60 %, 2 et 5 se partagent le reste). */
function tirerDiviseur(): Diviseur {
	const x = randFloat();
	return x < 0.5 ? 3 : x < 0.75 ? 2 : 5;
}

/* Une liste sur cinq formulée côté diviseur (critère 8 : environ 20 %). */
const PART_COTE_DIVISEUR = 0.2;

/* Nombre de multiples d'une liste de `taille` nombres : de zéro à tous. Poids égaux, sauf
   « aucun » et « tous », à demi-poids : assez fréquents pour qu'aucun des deux ne devienne
   suspect (critère 3 : chaque compte doit sortir), assez rares pour que la plupart des
   listes soient MÊLÉES, là où se joue le piège (critère 5). Aucun compte ne dépasse ainsi
   le sixième des listes, loin du plafond de 35 %. */
function tirerCompte(taille: number): number {
	const poids = (k: number): number => (k === 0 || k === taille ? 0.5 : 1);
	let x = randFloat() * taille; // somme des poids : (taille - 1) + 2 × 0,5
	for (let k = 0; k < taille; k++) {
		x -= poids(k);
		if (x < 0) return k;
	}
	return taille;
}

/* Les deux classes de taille (critère 2 : au moins un nombre à 2 chiffres, au moins un à
   3 ; jusqu'à 1 000 compris). */
const PETITS: [number, number] = [10, 99];
const GRANDS: [number, number] = [100, 1000];

/** Une place de la liste, avant tirage de son nombre. */
interface Place {
	multiple: boolean;
	petit: boolean;
	/** Piège à poser sur cette place (critère 5), ou rien. */
	piege?: (n: number) => boolean;
}

const finitPar = (n: number, chiffres: readonly number[]): boolean => chiffres.includes(n % 10);

/* Le piège d'un diviseur, et la sorte de nombre qui le porte (critère 5) :
   - par 3, le dernier chiffre trompe : un non-multiple fini par 3, 6 ou 9 (13, 26), ou un
     multiple fini par un autre chiffre (12, 51) ;
   - par 2, un nombre fini par 5 (donc impair, malgré le 5 « rond ») ;
   - par 5, un nombre pair qui n'est pas un multiple de 5.
   Une liste sans non-multiple n'a pas de piège possible par 2 ni par 5 : le critère ne vise
   que les listes mêlées. Par 3, on pose le piège dès qu'une sorte de nombre le permet. */
function piegeDe(
	d: Diviseur,
	nbMultiples: number,
	taille: number,
): { multiple: boolean; test: (n: number) => boolean } | null {
	const avecNonMultiple = nbMultiples < taille;
	if (d === 2) return avecNonMultiple ? { multiple: false, test: (n) => finitPar(n, [5]) } : null;
	if (d === 5)
		return avecNonMultiple ? { multiple: false, test: (n) => finitPar(n, [2, 4, 6, 8]) } : null;
	const pieges = [
		...(avecNonMultiple ? [{ multiple: false, test: (n: number) => finitPar(n, [3, 6, 9]) }] : []),
		...(nbMultiples > 0 ? [{ multiple: true, test: (n: number) => !finitPar(n, [3, 6, 9]) }] : []),
	];
	return pieges.length ? pieges[rnd(0, pieges.length - 1)] : null;
}

/* Étayage de la leçon (avis pedagogue-primaire), déclaré ici parce que le tirage en dépend :
   règle #490, un exemple de l'aide ne donne jamais la réponse d'un nombre de la liste. Les
   entiers ≥ 10 cités par le panneau (12, 13, 87, 60, 27, 52, 17) sont exclus du tirage, lus
   dans le texte même pour suivre une réécriture. Tenu par `tests/multiples.test.ts`. */
const ETAYAGE_TITRE = 'Multiples et diviseurs de 2, de 3 et de 5';
const ETAYAGE_REGLE =
	"Un nombre est un multiple de 3 quand on peut l'écrire 3 × un nombre entier. On dit alors que 3 est un diviseur de ce nombre.";
const ETAYAGE_ETAPES = [
	'Par 2 et par 5 : regarde le dernier chiffre. Un multiple de 2 finit par 0, 2, 4, 6 ou 8. Un multiple de 5 finit par 0 ou 5.',
	'Par 3, le dernier chiffre ne suffit pas : 12 est un multiple de 3, 13 non. Découpe le nombre avec les tables. Exemple : 87 = 60 + 27. 60 et 27 sont des multiples de 3, donc 87 aussi.',
	"Tu peux aussi diviser par 3. S'il ne reste rien, c'est un multiple. Exemple : 52 divisé par 3 donne 17 et il reste 1, donc 52 n'est pas un multiple de 3.",
];
const NOMBRES_ETAYAGE: ReadonlySet<number> = new Set(
	[ETAYAGE_TITRE, ETAYAGE_REGLE, ...ETAYAGE_ETAPES]
		.flatMap((texte) => texte.match(/\d+/g) ?? [])
		.map(Number)
		.filter((n) => n >= 10),
);

/* Le nombre d'une place : dans sa classe de taille, multiple ou non selon la place, piège
   respecté, jamais cité par l'étayage, jamais déjà dans la liste. Tirage au hasard, puis, si la chance ne suffit pas,
   balayage de la classe depuis un point tiré : il reste toujours un candidat (une liste
   n'a que 8 nombres, chaque classe en offre des dizaines de chaque sorte). */
function tirerNombre(place: Place, d: Diviseur, deja: ReadonlySet<number>): number {
	const [lo, hi] = place.petit ? PETITS : GRANDS;
	const convient = (n: number): boolean =>
		(n % d === 0) === place.multiple &&
		(place.piege?.(n) ?? true) &&
		!deja.has(n) &&
		!NOMBRES_ETAYAGE.has(n);
	for (let essai = 0; essai < 200; essai++) {
		const n = rnd(lo, hi);
		if (convient(n)) return n;
	}
	const etendue = hi - lo + 1;
	const depart = rnd(0, etendue - 1);
	for (let i = 0; i < etendue; i++) {
		const n = lo + ((depart + i) % etendue);
		if (convient(n)) return n;
	}
	throw new Error(`multiples : aucun nombre libre dans [${lo} ; ${hi}] pour d = ${d}`);
}

/** Tire les nombres d'une liste (exportée pour les tests) : `taille` nombres distincts,
    dont `nbMultiples` multiples de `d`, piège posé quand la liste le permet. */
export function tirerNombres(d: Diviseur, taille: number, nbMultiples: number): number[] {
	// Deux ou trois nombres à 2 chiffres (au moins un), le reste à 3 chiffres ou 1 000 :
	// il reste toujours au moins trois grandes places, donc au moins deux nombres à 3
	// chiffres même si 1 000 sort.
	const nbPetits = rnd(1, 3);
	const petits = new Set(sample([...Array(taille).keys()], nbPetits));
	const places: Place[] = Array.from({ length: taille }, (_, i) => ({
		multiple: i < nbMultiples,
		petit: petits.has(i),
	}));
	const piege = piegeDe(d, nbMultiples, taille);
	if (piege) {
		const candidates = places.filter((p) => p.multiple === piege.multiple);
		candidates[rnd(0, candidates.length - 1)].piege = piege.test;
	}
	const deja = new Set<number>();
	const valeurs = places.map((p) => {
		const n = tirerNombre(p, d, deja);
		deja.add(n);
		return n;
	});
	// Ordre d'affichage mélangé UNE fois, puis stable (le runner ne réordonne jamais).
	return sample(valeurs, valeurs.length);
}

/** Construit l'exercice d'une liste (exportée pour les tests) : ce qui est à cocher et
    chaque preuve sont calculés ici, puis stockés. */
export function exerciceListe(d: Diviseur, cote: CoteListe, valeurs: readonly number[]): Exercise {
	const propositions = valeurs.map(formatNombre);
	const correctes = propositions.filter((_, i) => valeurs[i] % d === 0);
	const question = consigneListe(d, cote);
	return {
		type: 'qcmMulti',
		question,
		propositions,
		correctes,
		parle: `${question} ${LIGNE_COMBIEN}`,
		liste: {
			justifications: valeurs.map((n) => justificationNombre(n, d, cote)),
			bravo: bravoListe(d, cote, correctes),
			consignePapier: consignePapier(d, cote),
			corrigePapier: corrigePapier(d, cote, correctes),
		},
	};
}

/** Tire une liste complète. */
export function genererListe(): Exercise {
	const d = tirerDiviseur();
	const cote: CoteListe = randFloat() < PART_COTE_DIVISEUR ? 'diviseur' : 'multiples';
	const taille = rnd(6, 8);
	return exerciceListe(d, cote, tirerNombres(d, taille, tirerCompte(taille)));
}

/* ---------- Repli hors runner (#802) ---------- */

/* Question oui/non sur UN nombre, par consigne connue. Table des six consignes (trois
   diviseurs × deux formulations) plutôt qu'une lecture de la consigne : un lien partagé
   d'une autre version qui porterait une consigne inconnue retombe sur la question
   générique du moteur, au lieu d'une question fabriquée de travers. */
const QUESTIONS_REPLI = new Map<string, (nombre: string) => string>(
	([2, 3, 5] as const).flatMap((d) => [
		[consigneListe(d, 'multiples'), (n: string) => `${n} est-il un multiple de ${d} ?`],
		[consigneListe(d, 'diviseur'), (n: string) => `${d} est-il un diviseur de ${n} ?`],
	]),
);

const REPLI: RepliListe = {
	question: (consigne, nombre) => QUESTIONS_REPLI.get(consigne)?.(nombre),
	consigneEcran: 'Indique par oui ou par non.',
	consigneFicheImprimee: 'Entoure les nombres qui conviennent.',
};

/* ---------- Fabrique d'ExerciseType ---------- */

const MODE_COCHE: ModeOption = {
	id: 'coche',
	label: 'Je coche les bons nombres',
	icon: 'check-square',
	recommended: true,
};

function multiplesType(): ExerciseType {
	return {
		levels: NIVEAUX,
		modes: [MODE_COCHE],
		// #777, critère 4 (avis pedagogue-primaire).
		consigne: `Coche les nombres qui conviennent, puis vérifie. ${LIGNE_COMBIEN}`,
		repliListe: REPLI,
		// Toujours une liste, mode ou pas : la fiche, le bilan et l'impression génèrent sans
		// mode, et doivent poser la même tâche que l'écran (critère 2, « chaque question »).
		generate(): Exercise {
			return genererListe();
		},
		check: checkAnswer,
	};
}

/* Étend `LessonInput` pour porter l'exclusion du sprint (comme la divisibilité). */
export interface MultiplesLessonDef extends LessonInput {
	excludeFromSprint?: boolean;
}

export const MULTIPLES_LESSONS: MultiplesLessonDef[] = [
	{
		id: 'math-multiples-2-3-5',
		label: 'Multiples de 2, de 3 et de 5',
		motsCles: ['diviseur', 'divisible', 'tables', 'reste', 'table de 3'],
		exerciseType: multiplesType(),
		// Trois pas (plafond de `etayage-redige.test.ts`) : 2 et 5 par le dernier chiffre,
		// puis 3 par le calcul, découpe en tables ou division. Jamais la somme des chiffres.
		etayage: [etayageRedige(ETAYAGE_TITRE, ETAYAGE_REGLE, ETAYAGE_ETAPES)],
		// Une liste à cocher entière ne se joue pas « une réponse à la fois » sous le chrono.
		excludeFromSprint: true,
	},
];
