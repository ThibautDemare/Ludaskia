/* ============================================================
   Dictée de texte (#719) — cibles de comparaison d'une liste ou d'une
   leçon, VERBES RÉSOLUS. Séparé de `dictee-texte.ts` (pur et synchrone) :
   les formes conjuguées d'un verbe paramétré viennent du lexique, chargé
   paresseusement (`lookupConjugaison`), donc de façon asynchrone.

   Ne matérialise RIEN en banque (critère 23) : une leçon prédéfinie est
   lue dans ses données statiques, jamais via `motsDeLecon`.
   ============================================================ */
import { ORTHO_PREDEF } from '../../data/francais/orthographe';
import { lookupConjugaison } from '../../data/francais/verbs-lookup';
import { cibleDeMot, cibleDeVerbe, type CibleTexte } from './dictee-texte';
import { getListe, motsDeListe } from './store';
import type { MotInput, OrthoState, VerbeConfig } from './types';
import type { ListePrompt } from './dictee-prompt';
import { formesJustes } from './verbes';

/** Formes conjuguées DEMANDÉES d'un verbe (pronoms × temps), sans doublon. Vide si le verbe
    est absent du lexique : `cibleDeVerbe` retombe alors sur l'infinitif.
    Un lexique qui ne se CHARGE pas (fragment refusé hors ligne) compte comme un verbe absent :
    sinon la promesse rejetée laisserait la bascule de « Lire le texte de la dictée » désactivée pour de bon,
    et l'enregistrement d'un texte sans son bilan. Rien n'est mémorisé : l'appel suivant
    retente. */
async function formesDemandees(v: VerbeConfig): Promise<string[]> {
	const out = new Set<string>();
	for (const temps of v.temps) {
		const conj = await lookupConjugaison(v.infinitif, temps).catch(() => null);
		if (!conj) continue;
		// Les autres formes justes comptent aussi (#797) : un texte qui écrit « il balaye »
		// contient bien le verbe « balayer » demandé avec « il ».
		for (const p of v.pronoms) for (const f of formesJustes(conj, p)) out.add(f);
	}
	return [...out];
}

/** Cibles d'une liste en cours de saisie ou enregistrée : un mot = une cible (forme + formes
    fléchies déclarées), un verbe = une cible (une seule de ses formes demandées suffit). */
export async function ciblesDeListe(
	mots: readonly Pick<MotInput, 'mot' | 'formes'>[],
	verbes: readonly VerbeConfig[] = [],
): Promise<CibleTexte[]> {
	const cibles = mots.filter((m) => m.mot.trim() !== '').map(cibleDeMot);
	for (const v of verbes) cibles.push(cibleDeVerbe(v.infinitif, await formesDemandees(v)));
	return cibles;
}

/** Cibles d'une leçon d'orthographe par id : liste du profil (mots de la banque, verbes
    résolus) ou leçon prédéfinie (ses données). `[]` pour un id inconnu. */
export async function ciblesDeLecon(state: OrthoState, id: string): Promise<CibleTexte[]> {
	const liste = getListe(state, id);
	if (liste) return ciblesDeListe(motsDeListe(state, liste), liste.verbes ?? []);
	const predef = ORTHO_PREDEF.find((l) => l.id === id);
	return predef ? ciblesDeListe(predef.mots) : [];
}

/** Ce que le prompt (#719, lot B) doit savoir d'une leçon par id : mots de la liste du profil
    (avec leurs indices : « comme dans », homophone, formes fléchies) et verbes paramétrés, ou
    mots d'une leçon prédéfinie. `null` pour un id inconnu. Ne matérialise rien en banque. */
export function listePromptDeLecon(state: OrthoState, id: string): ListePrompt | null {
	const liste = getListe(state, id);
	if (liste) return { mots: motsDeListe(state, liste), verbes: liste.verbes ?? [] };
	const predef = ORTHO_PREDEF.find((l) => l.id === id);
	return predef ? { mots: predef.mots } : null;
}
