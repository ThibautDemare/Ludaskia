/* ============================================================
   Opérations posées une par écran (#808) — logique pure, sans DOM.
   ------------------------------------------------------------
   Les quatre leçons d'opérations posées (addition, soustraction, multiplication CE2,
   multiplication CM1) se jouent une opération à la fois, corrigée avant la suivante, comme
   la division posée (#801). Ce module dit ce qui se décide sans écran :
   - la série : `OPERATIONS_PAR_SERIE` opérations DISTINCTES (`tirerOperations`) ;
   - le verdict d'une opération corrigée (`verdictOperation`) : juste, presque (une seule
     case notée fausse ou vide), à revoir, ou rien d'écrit (pas de verdict).
   Le runner (`ui/lecon-posee.ts`) lit les cases, pose le verdict et compte 1 point par
   opération juste (décision du 22/12/2026, avis `gamification-enfant`).
   ============================================================ */
import type { Exercise } from './exercise';
import type { PosedSpec } from './items';

/** Opérations par série, pour les quatre leçons (décision du mainteneur, 22/12/2026). */
export const OPERATIONS_PAR_SERIE = 4;

/** Identité d'une opération dans une série : même opérateur, mêmes nombres, DANS L'ORDRE.
    « 345 + 278 » et « 278 + 345 » restent deux opérations : la grille ne pose pas les
    mêmes chiffres en haut. Le séparateur tient « 12 + 3 » et « 1 + 23 » distincts. */
export function cleOperation(spec: PosedSpec): string {
	return `${spec.op}|${spec.a}|${spec.b}`;
}

/** Tire jusqu'à `n` opérations posées DISTINCTES (au sens de `cleOperation`) avec `tirer`
    (le `generate` de la leçon). La variante CM1 est conservée. S'arrête au premier
    exercice qui n'est pas `posed` (ce qui a été tiré jusque-là est renvoyé), ou après
    `essais` doublons consécutifs (série plus courte plutôt qu'une boucle sans fin). */
export function tirerOperations(
	tirer: () => Exercise,
	n: number = OPERATIONS_PAR_SERIE,
	essais = 80,
): PosedSpec[] {
	const serie: PosedSpec[] = [];
	const vues = new Set<string>();
	let doublons = 0;
	while (serie.length < n && doublons < essais) {
		const ex = tirer();
		if (ex.type !== 'posed') break; // une leçon posée ne tire que des opérations posées
		const spec: PosedSpec = {
			op: ex.op,
			a: ex.a,
			b: ex.b,
			...(ex.variante ? { variante: ex.variante } : {}),
		};
		const cle = cleOperation(spec);
		if (vues.has(cle)) {
			doublons++;
			continue;
		}
		vues.add(cle);
		serie.push(spec);
		doublons = 0;
	}
	return serie;
}

/** Une case NOTÉE d'une opération corrigée (jamais une retenue, qui n'est qu'une aide) :
    ce que l'enfant y a écrit (`''` si vide) et si c'est juste. */
export interface CaseNotee {
	saisie: string;
	correct: boolean;
}

/** Verdict d'une opération : toutes les cases notées justes ; une seule fausse ou vide ;
    plus d'une. */
export type VerdictOperation = 'juste' | 'presque' | 'aRevoir';

/** Verdict d'une opération d'après ses cases notées. `null` quand aucune case notée n'est
    remplie : une opération vide n'est pas corrigée (critère 5). Une case vide compte comme
    une erreur dès qu'au moins une autre est remplie. */
export function verdictOperation(cases: readonly CaseNotee[]): VerdictOperation | null {
	if (cases.every((c) => c.saisie === '')) return null; // liste vide comprise
	const erreurs = cases.filter((c) => c.saisie === '' || !c.correct).length;
	return erreurs === 0 ? 'juste' : erreurs === 1 ? 'presque' : 'aRevoir';
}
