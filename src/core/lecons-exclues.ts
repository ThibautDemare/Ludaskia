/* ============================================================
   Leçons que l'appli ne propose plus d'elle-même (#821), par profil.
   ------------------------------------------------------------
   L'encadrant écarte une leçon qui a fait son temps (cas d'origine : les chiffres romains,
   travaillés une fois). Elle quitte alors tout ce que l'appli PROPOSE — révision, sprint,
   bilans express et complet, « Ta prochaine leçon », défi du jour — et ne compte plus pour le
   diplôme de sa matière.
   Un choix EXPLICITE (épingle, programme du jour, bilan ou sprint favori, catalogue) la
   sert toujours : ces chemins ne lisent donc pas ce module.

   Ids NUS, et non `lessonId@niveau` comme la progression : la décision porte sur la leçon,
   dans toutes les classes. Rien d'autre n'est écrit — paliers, étoiles et statistiques
   restent en place, ce qui rend l'exclusion réversible.

   Module FEUILLE (il n'importe que le stockage) : `progress.ts` le lit, et `profiles.ts`,
   qui importe `progress.ts`, porte l'écriture (`exclureLeconFor`).
   ============================================================ */
import { lsGet, lsGetRaw, lsSetRaw } from './storage';

export const LECONS_EXCLUES_KEY = 'ludaskia_leconsExclues';

/* Lecture DÉFENSIVE : la clé traverse l'export/import. */
function normaliser(brut: unknown): Set<string> {
	return new Set(Array.isArray(brut) ? brut.filter((x) => typeof x === 'string') : []);
}

/** Leçons exclues du profil ACTIF. */
export function chargerLeconsExclues(): Set<string> {
	return normaliser(lsGet(LECONS_EXCLUES_KEY, []));
}

/** Leçons exclues d'un profil donné par UUID (espace encadrant). */
export function chargerLeconsExcluesFor(uuid: string): Set<string> {
	return normaliser(lsGetRaw(uuid + '/' + LECONS_EXCLUES_KEY, []));
}

/** Écriture par UUID, SILENCIEUSE : passer par `exclureLeconFor` (profiles.ts), qui marque
    le profil modifié. */
export function enregistrerLeconsExcluesFor(uuid: string, exclues: Set<string>): void {
	lsSetRaw(uuid + '/' + LECONS_EXCLUES_KEY, JSON.stringify([...exclues]));
}
