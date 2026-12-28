/* ============================================================
   × 10, × 100, ÷ 10, ÷ 100 avec des décimaux (#756, CM1) — leçon de calcul mental.
   Module PUR (aucun DOM, aucun effet de bord à l'import).

   Nouvelle leçon, et non une extension de « Diviser par 10, par 100 »
   (`math-diviser-10-100`, crit. 20) : celle-ci reste sur le moteur historique, avec ses
   entiers à quotient entier et sa fiche figée.

   Domaine (crit. 10, 11, 16, 17, arbitrages du 28/12/2026) :
   - × 10 et × 100 portent TOUJOURS sur un décimal non entier (le × des entiers relève de
     #753) ;
   - ÷ 10 porte sur un entier ou un décimal à UNE décimale, ÷ 100 sur un entier seulement :
     au-delà, le quotient aurait trois chiffres après la virgule ;
   - le quotient n'est jamais entier (c'est l'autre leçon) ; jamais de 1 000 ; un × 100 a
     un résultat inférieur à 1 000 (avis pedagogue-primaire) ;
   - au plus trois chiffres significatifs et cinq colonnes de tableau : la correction
     montre chaque chiffre avec sa forme (trois formes, avis `designer-ux-enfant`).

   Série (`generateSession`) : au moins deux items sur trois portent sur 10 (crit. 12), une
   partie passe par un zéro des unités (crit. 13 : 0,34 × 10 ; 3,2 ÷ 10 ; 7 ÷ 100), au moins
   un × porte sur un décimal à une décimale (le piège « 2,50 »).

   Correction (crit. 4 et 14) : la réponse stockée est l'écriture canonique du résultat
   (« 25 », « 0,32 ») et la comparaison est NUMÉRIQUE (`checkNumerique`) — « 25,0 » et
   « 0,320 » passent, « 2,50 » pour 2,5 × 10 ne vaut pas 25 et ne passe pas : aucune règle
   spéciale. L'exercice porte son opération en donnée (`changementRang`), d'où l'écran tire
   le tableau avant/après et la phrase de `core/changement-rang.ts`. `champDecimal` ouvre le
   clavier à virgule même quand le résultat est entier : sinon le clavier soufflerait la
   réponse, et l'enfant ne pourrait même pas écrire « 2,50 ».
   ============================================================ */
import type { Exercise, ExerciseType } from '../../core/exercise';
import { checkNumerique } from '../../core/check-helpers';
import type { LessonInput } from '../_shared';
import { etayageRedige } from '../_shared';
import { randFloat, rnd, sample } from '../../core/utils';
import {
	casesChangementRang,
	depasseLesMilliers,
	nbFormes,
	ecritureCentiemes,
	resultatCentiemes,
	signeOperation,
	type OperationRang,
} from '../../core/changement-rang';

export {
	explicationChangementRang,
	tableauChangementRang,
	type OperationRang,
	type Rang,
} from '../../core/changement-rang';

/* ---------- Domaine ---------- */

/** L'opération est-elle dans le domaine de la leçon ? (voir l'en-tête) */
export function estDansLeDomaine(o: OperationRang): boolean {
	const c = o.centiemes;
	if (!Number.isInteger(c) || c <= 0) return false;
	if (o.par !== 10 && o.par !== 100) return false;
	// `decimales` doit dire l'écriture canonique de l'opérande (pas de zéro final).
	const decimalesReelles = c % 100 === 0 ? 0 : c % 10 === 0 ? 1 : 2;
	if (o.decimales !== decimalesReelles) return false;
	const r = resultatCentiemes(o);
	if (!Number.isInteger(r)) return false; // plus de deux chiffres après la virgule
	if (o.op === 'x') {
		if (o.decimales === 0) return false; // × d'un entier : #753
	} else {
		if (o.par === 100 && o.decimales !== 0) return false;
		if (o.par === 10 && o.decimales > 1) return false;
		if (r % 100 === 0) return false; // quotient entier : math-diviser-10-100
	}
	if (depasseLesMilliers(c) || depasseLesMilliers(r)) return false;
	if (casesChangementRang(o).length > 5) return false;
	// Trois formes seulement (rond, carré, pointillé) : au plus trois chiffres déplacés. Un 0
	// qui disparaît du résultat (le 0 de 40 dans 40 ÷ 100 = 0,4) n'en porte pas.
	if (nbFormes(o) > 3) return false;
	// × 100 : résultat sous 1 000 (avis pedagogue-primaire) — 42,5 × 100 = 4 250 sort du
	// calcul mental du CM1.
	return !(o.op === 'x' && o.par === 100 && r >= 100000);
}

/* ---------- Tirage d'une opération ---------- */

/** Familles tirées : × 10 / × 100 sur un décimal à 1 ou 2 décimales, ÷ 10 d'un entier ou
 *  d'un décimal à une décimale, ÷ 100 d'un entier. */
type Famille = 'x-d1' | 'x-d2' | ':-d0' | ':-d1';

/* Exemples de l'étayage : jamais posés (#490, « jamais la réponse de la question posée »). */
const EXEMPLES_ETAYAGE = new Set([370, 4600]); // 3,7 et 46

const dixiemeNonNul = (): number => rnd(1, 9) * 10;
const centiemesSansZeroFinal = (): number => {
	const f = rnd(1, 99);
	return f % 10 === 0 ? f + 1 : f;
};
const entierNonMultiple = (min: number, max: number, de: number): number => {
	const n = rnd(min, max);
	return n % de === 0 ? n + 1 : n;
};

/** Une opération de la famille donnée. `zero` : vrai = elle passe par un zéro des unités
 *  (opérande ou résultat de partie entière 0), faux = elle n'y passe pas, absent = au hasard. */
function tirerOperation(famille: Famille, par: 10 | 100, zero?: boolean): OperationRang {
	for (let essai = 0; essai < 200; essai++) {
		const o = brouillon(famille, par, zero);
		if (!estDansLeDomaine(o) || EXEMPLES_ETAYAGE.has(o.centiemes)) continue;
		if (zero !== undefined && passeParZeroDesUnites(o) !== zero) continue;
		return o;
	}
	// Repli sûr, dans le domaine : 2,5 × 10 ou 3,2 ÷ 10 selon la famille.
	return famille.startsWith('x')
		? { centiemes: 250, decimales: 1, op: 'x', par }
		: { centiemes: 320, decimales: 1, op: ':', par: 10 };
}

function brouillon(famille: Famille, par: 10 | 100, zero?: boolean): OperationRang {
	const z = zero ?? randFloat() < 1 / 3;
	switch (famille) {
		case 'x-d1': {
			// Par 100, partie entière à un chiffre : le résultat reste sous 1 000 (7,5 × 100).
			const ent = z ? 0 : par === 100 ? rnd(1, 9) : rnd(1, 99);
			return { centiemes: ent * 100 + dixiemeNonNul(), decimales: 1, op: 'x', par };
		}
		case 'x-d2': {
			const ent = z ? 0 : rnd(1, 9);
			return { centiemes: ent * 100 + centiemesSansZeroFinal(), decimales: 2, op: 'x', par };
		}
		case ':-d1': {
			// Partie entière < 10 : le quotient commence par 0 (3,2 ÷ 10 = 0,32).
			const ent = z ? rnd(0, 9) : rnd(10, 99);
			return { centiemes: ent * 100 + dixiemeNonNul(), decimales: 1, op: ':', par: 10 };
		}
		case ':-d0': {
			// ÷ 100 : un tiers à un chiffre (7 ÷ 100 = 0,07), un tiers à deux, un tiers à trois.
			let n: number;
			if (par === 100) {
				const taille = z ? rnd(1, 2) : 3;
				n =
					taille === 1
						? rnd(1, 9)
						: taille === 2
							? entierNonMultiple(10, 99, 100)
							: entierNonMultiple(101, 999, 100);
			} else {
				n = z ? rnd(1, 9) : entierNonMultiple(11, 999, 10);
			}
			return { centiemes: n * 100, decimales: 0, op: ':', par };
		}
	}
}

/** Passe par un zéro des unités : la partie entière de l'opérande ou du résultat vaut 0. */
export function passeParZeroDesUnites(o: OperationRang): boolean {
	return Math.floor(o.centiemes / 100) === 0 || Math.floor(resultatCentiemes(o) / 100) === 0;
}

/** Nombre d'items sur 100 dans une série de `n` : au plus un sur trois (crit. 12). */
export const nbSur100 = (n: number): number => Math.floor(n / 3);

/** Nombre d'items par 10 qui passent par un zéro des unités : au moins un, au moins deux
 *  sur une série de 8, et jamais tous quand il y en a plusieurs (crit. 13). */
export function nbZeroDesUnites(nSur10: number, n: number): number {
	if (nSur10 <= 1) return nSur10;
	return Math.min(Math.max(1, Math.round(n / 4)), nSur10 - 1);
}

/** Série de `n` opérations distinctes, dans un ordre mélangé (voir l'en-tête). */
export function tirerSerieDecalage(n: number): OperationRang[] {
	const n100 = nbSur100(n);
	const n10 = n - n100;
	const nFois = Math.ceil(n10 / 2);
	// Par 10 : les × d'abord, puis les ÷ ; le premier × porte sur un décimal à une décimale.
	const plan: { famille: Famille; par: 10 | 100; zero?: boolean }[] = [];
	for (let i = 0; i < n10; i++) {
		const fois = i < nFois;
		const famille: Famille = fois
			? i === 0 || randFloat() < 0.5
				? 'x-d1'
				: 'x-d2'
			: randFloat() < 0.5
				? ':-d0'
				: ':-d1';
		plan.push({ famille, par: 10 });
	}
	// Zéros des unités, alternés entre × et ÷ (0,34 × 10 ; 3,2 ÷ 10) ; les autres n'y passent pas.
	const ordreZero: number[] = [];
	for (let i = 0; i < Math.max(nFois, n10 - nFois); i++) {
		if (i < nFois) ordreZero.push(i);
		if (nFois + i < n10) ordreZero.push(nFois + i);
	}
	const nZero = nbZeroDesUnites(n10, n);
	ordreZero.forEach((idx, rang) => {
		plan[idx].zero = rang < nZero;
	});
	// Par 100 : alternés × et ÷, sans contrainte de zéro.
	const premierFois = randFloat() < 0.5;
	for (let i = 0; i < n100; i++) {
		const fois = i % 2 === 0 ? premierFois : !premierFois;
		plan.push({
			famille: fois ? (randFloat() < 0.5 ? 'x-d1' : 'x-d2') : ':-d0',
			par: 100,
		});
	}
	const vus = new Set<string>();
	const serie: OperationRang[] = [];
	for (const p of plan) {
		let o = tirerOperation(p.famille, p.par, p.zero);
		for (let essai = 0; essai < 50 && vus.has(cle(o)); essai++)
			o = tirerOperation(p.famille, p.par, p.zero);
		vus.add(cle(o));
		serie.push(o);
	}
	return sample(serie, serie.length);
}

const cle = (o: OperationRang): string => `${o.centiemes}${o.op}${o.par}`;

/** Une opération tirée seule (sprint, révision) : par 100 une fois sur quatre (crit. 12). */
function tirerOperationSeule(): OperationRang {
	if (randFloat() < 0.25) {
		return randFloat() < 0.5
			? tirerOperation(randFloat() < 0.5 ? 'x-d1' : 'x-d2', 100)
			: tirerOperation(':-d0', 100);
	}
	const fois = randFloat() < 0.5;
	const famille: Famille = fois
		? randFloat() < 0.5
			? 'x-d1'
			: 'x-d2'
		: randFloat() < 0.5
			? ':-d0'
			: ':-d1';
	return tirerOperation(famille, 10);
}

/* ---------- Exercice ---------- */

/** L'écriture de l'opérande, telle que l'énoncé la montre. */
export const operandeEcrit = (o: OperationRang): string => ecritureCentiemes(o.centiemes);

/** L'exercice d'une opération : saisie, réponse canonique, opération portée en donnée. */
export function exerciceDecalage(o: OperationRang): Exercise {
	return {
		type: 'text',
		question: `${operandeEcrit(o)} ${signeOperation(o)} ${o.par} = @`,
		answer: ecritureCentiemes(resultatCentiemes(o)),
		champDecimal: true,
		// Clés dans l'ordre de `OperationRang` : la donnée voyage telle quelle (item, lien partagé).
		changementRang: { centiemes: o.centiemes, decimales: o.decimales, op: o.op, par: o.par },
	};
}

function decalageType(): ExerciseType {
	return {
		consigne: 'Calcule de tête : multiplie ou divise le nombre par 10 ou par 100.',
		generate: () => exerciceDecalage(tirerOperationSeule()),
		generateSession: (count: number) => tirerSerieDecalage(count).map(exerciceDecalage),
		check: checkNumerique,
	};
}

/* ---------- Catalogue ---------- */
export const DECIMAUX_10_100_LESSONS: LessonInput[] = [
	{
		id: 'math-decimaux-10-100',
		// « Diviser un décimal par 100 » promettait ce que la leçon ne pose pas : ÷ 100 ne porte
		// que sur des entiers (avis pedagogue-primaire).
		label: 'Par 10, par 100 avec les nombres à virgule',
		motsCles: ['fois 10', 'fois 100', 'divisé par', 'virgule', 'décimaux'],
		exerciseType: decalageType(),
		// Le tableau de numération porte la notion : la virgule reste à sa place, ce sont les
		// chiffres qui changent de colonne. Exemples (3,7 et 46) jamais posés par la leçon.
		etayage: [
			etayageRedige(
				'Multiplier ou diviser par 10, par 100',
				"Multiplier par 10, c'est donner à chaque chiffre une valeur 10 fois plus grande : il passe dans la colonne de gauche. Diviser par 10, c'est l'inverse : chaque chiffre vaut 10 fois moins et passe dans la colonne de droite.",
				[
					'Écris le nombre dans un tableau : centaines, dizaines, unités, la virgule, dixièmes, centièmes.',
					"× 10 : chaque chiffre avance d'une colonne vers la gauche. × 100 : de deux colonnes. ÷ 10 : il recule d'une colonne vers la droite. ÷ 100 : de deux colonnes. La virgule reste à sa place.",
					"3,7 × 10 = 37 : les 3 unités deviennent 3 dizaines, les 7 dixièmes deviennent 7 unités. Et 46 ÷ 100 = 0,46. Il n'y a pas d'unité : on écrit 0 pour garder la place.",
				],
			),
		],
	},
];
