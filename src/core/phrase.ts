/* ============================================================
   Phrase mot à mot : ponctuation et recomposition (#757).
   ------------------------------------------------------------
   Utilitaires PURS sur une phrase découpée en tokens (mots + ponctuation), sans aucune
   connaissance d'une leçon. Ils vivaient dans le moteur « Clique sur le mot »
   (`data/francais/grammaire-clic-mot-moteur.ts`), qui les réexporte toujours ; ils sont
   ici parce que le cœur en a besoin (`core/items.ts` pour le corrigé imprimé qui souligne
   un groupe, `core/erreur-representation.ts` pour le journal d'erreurs) et qu'un module
   de `core` n'a pas à dépendre d'une banque de français pour recoller une virgule.
   La tokenisation (`tokeniser`) reste dans le moteur : elle n'a pas d'appelant dans `core`.
   ============================================================ */

/* Un token de ponctuation : uniquement des signes (jamais une lettre ni un chiffre). */
const PONCT_RE = /^[.,;:!?…«»]+$/u;

/** Ponctuation « haute » précédée d'une espace en typographie française. */
export const PONCT_ESPACE_AVANT: ReadonlySet<string> = new Set([';', ':', '!', '?']);

/** Un token est-il de la ponctuation (donc NON cliquable dans le runner) ? */
export function estPonctuation(token: string): boolean {
	return PONCT_RE.test(token);
}

/** Recompose la phrase lisible depuis ses tokens (colle la ponctuation au mot qui
    précède, espace française avant « ; : ! ? »). Sert au texte LU (TTS) et au repli
    non interactif (bilan/révision). */
export function joindrePhrase(tokens: string[]): string {
	let out = '';
	for (const t of tokens) out += separateurAvant(t, out === '') + t;
	return out;
}

/** Ce que `joindrePhrase` place DEVANT le token `t` : rien en tête de phrase ni devant une
    ponctuation basse, une espace devant un mot ou devant « ; : ! ? ». Exposé pour qui doit
    recomposer la phrase en y insérant du balisage (le corrigé imprimé qui souligne un
    groupe, #757) sans redire la règle : la phrase lue et la phrase imprimée restent la
    même chaîne. */
export function separateurAvant(t: string, enTete: boolean): string {
	if (enTete) return '';
	if (estPonctuation(t)) return PONCT_ESPACE_AVANT.has(t) ? ' ' : '';
	return ' ';
}
