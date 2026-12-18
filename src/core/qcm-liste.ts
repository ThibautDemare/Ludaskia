/* ============================================================
   Liste à cocher (#802) — correction, logique pure.
   ------------------------------------------------------------
   Une liste à cocher est un `qcmMulti` qui porte une `liste` (core/exercise.ts) : 6 à 8
   nombres, de ZÉRO à TOUS à cocher. À la différence des propriétés de figures (#253), la
   correction ne dit pas seulement « juste » ou « faux » : elle sépare les OUBLIS (nombre
   à cocher laissé) des ERREURS (nombre coché à tort), et donne pour chacun sa preuve par
   la multiplication ou la division (critère 7).

   Zéro coché est une réponse comme une autre : la liste est juste si aucun nombre n'était
   à cocher. Le runner, la séance partagée et le journal encadrant lisent tous cette même
   correction, nombre par nombre et dans l'ordre de la LISTE (pas les oublis puis les
   erreurs) : l'enfant relit ses tuiles de gauche à droite.
   ============================================================ */
import type { Exercise, ListeACocher } from './exercise';

/** Un QCM multi-sélection, avec ou sans liste. */
export type QcmMulti = Extract<Exercise, { type: 'qcmMulti' }>;

/** Un `qcmMulti` qui porte une liste. */
export type ExerciceListe = QcmMulti & { liste: ListeACocher };

/** L'exercice est-il une liste à cocher ? */
export function estListe(ex: Exercise): ex is ExerciceListe {
	return ex.type === 'qcmMulti' && ex.liste !== undefined;
}

/** Ligne fixe, sans compteur, sous une liste : rend « aucun » licite sans rien annoncer
 *  (critère 6). Partagée par l'écran, le texte lu et la consigne papier. */
export const LIGNE_COMBIEN = 'Il peut y en avoir plusieurs, un seul ou aucun.';

/** Choix de la question oui/non qui remplace une liste hors de son runner (repli #802 :
 *  bilan guidé, révision, séance partagée), dans cet ordre. */
export const OUI = 'Oui';
export const NON = 'Non';
export const REPONSES_OUI_NON: readonly string[] = [OUI, NON];

/** Libellés de tête d'une ligne de correction (avis pedagogue-primaire), repris en
 *  minuscules par la légende des tuiles après validation. */
export const LIBELLE_OUBLI = 'Oublié';
export const LIBELLE_A_TORT = 'Coché à tort';

/** Ce qui est arrivé à un nombre de la liste. */
export type SorteNombre = 'bien' | 'oubli' | 'erreur';

/** Un nombre mal traité : sa place dans la liste, et sa ligne de correction. */
export interface NombreEnCause {
	index: number;
	nombre: string;
	sorte: Exclude<SorteNombre, 'bien'>;
	/** La preuve seule (`liste.justifications`), sans libellé. */
	preuve: string;
	/** « Oublié : <preuve> » ou « Coché à tort : <preuve> ». */
	ligne: string;
}

export interface CorrectionListe {
	juste: boolean;
	/** Propositions à cocher NON cochées, dans l'ordre de la liste. */
	oublis: string[];
	/** Propositions à laisser COCHÉES, dans l'ordre de la liste. */
	erreurs: string[];
	/** Une ligne par nombre en cause, dans l'ordre de la LISTE. Vide si juste. */
	lignes: string[];
}

/** Sorte de chaque proposition, alignée sur `propositions` : la règle unique que lisent le
 *  marquage des tuiles, la correction écrite et le journal. Ce qui est à cocher est LU dans
 *  `correctes` (stocké à la génération), jamais recalculé. */
export function sortesListe(ex: QcmMulti, cochees: readonly string[]): SorteNombre[] {
	const bonnes = new Set(ex.correctes);
	const coche = new Set(cochees);
	return ex.propositions.map((p) => {
		const aCocher = bonnes.has(p);
		if (aCocher === coche.has(p)) return 'bien';
		return aCocher ? 'oubli' : 'erreur';
	});
}

/** Les nombres mal traités, dans l'ordre de la liste, chacun avec sa ligne de correction.
 *  Sans `liste` (forme de #253), la preuve est vide : ce format ne s'en sert pas. */
export function nombresEnCause(ex: QcmMulti, cochees: readonly string[]): NombreEnCause[] {
	const out: NombreEnCause[] = [];
	sortesListe(ex, cochees).forEach((sorte, index) => {
		if (sorte === 'bien') return;
		const libelle = sorte === 'oubli' ? LIBELLE_OUBLI : LIBELLE_A_TORT;
		const preuve = ex.liste?.justifications[index] ?? '';
		out.push({
			index,
			nombre: ex.propositions[index],
			sorte,
			preuve,
			ligne: `${libelle} : ${preuve}`,
		});
	});
	return out;
}

/** Correction d'une liste cochée (critère 7). */
export function corrigerListe(ex: QcmMulti, cochees: readonly string[]): CorrectionListe {
	const enCause = nombresEnCause(ex, cochees);
	return {
		juste: enCause.length === 0,
		oublis: enCause.filter((n) => n.sorte === 'oubli').map((n) => n.nombre),
		erreurs: enCause.filter((n) => n.sorte === 'erreur').map((n) => n.nombre),
		lignes: enCause.map((n) => n.ligne),
	};
}
