/* ============================================================
   Lookup runtime des formes conjuguées (#261, source Grammalecte depuis #797).
   ------------------------------------------------------------
   Les ~8200 verbes du lexique Grammalecte sont pré-générés au build en shards
   JSON (tools/verbs/generate-verbs.mjs) dans `./verbs/`. Ce module en charge UN
   seul à la demande : recherche dichotomique du shard via le manifeste, puis
   `import()` paresseux (chunk Vite séparé, mis en cache après le 1er accès).
   Le lexique brut (55 Mo) n'est jamais embarqué.

   Format d'une entrée : `{ present: [6 formes], variantes?: { present: [6 × [...]] } }`.
   Une personne sans forme (verbe incomplet : « il faut ») vaut `''`. `variantes`
   liste les AUTRES formes justes (« il balaye » à côté de « il balaie »), acceptées
   à la correction ; la forme principale est celle qu'on affiche et qu'on lit.

   ⚠ JUMELAGE : `stripPronominal` / `normVerbKey` / `cleLexique` DOIVENT rester
   byte-identiques à leurs jumelles de tools/verbs/generate-verbs.mjs, et la
   comparaison de clés DOIT être la même (chaînes NFC brutes, jamais
   `localeCompare`). Sinon la dichotomie échoue silencieusement. Couvert par
   tests/verbs-lookup.test.ts et tests/verbes-grammalecte.test.ts.
   ============================================================ */

import manifestRaw from './verbs/manifest.json';

/** Temps couverts par la bibliothèque (extensible : futur, imparfait…). */
export type VerbTense = 'present';

/** Formes d'un temps, dans l'ordre des personnes : je, tu, il, nous, vous, ils.
    `''` pour une personne sans forme (verbe incomplet). */
export type FormesConjuguees = [string, string, string, string, string, string];

/** Conjugaison d'un verbe à un temps : la forme PRINCIPALE de chaque personne (affichée,
    lue, donnée en tuiles) et, à côté, les autres formes justes acceptées à la correction
    (`variantes[p]` ne contient jamais `formes[p]` ; `[]` si aucune). */
export interface Conjugaison {
	formes: FormesConjuguees;
	variantes: string[][];
}

interface ShardEntry {
	present?: FormesConjuguees;
	variantes?: { present?: string[][] };
}
type Shard = Record<string, ShardEntry | undefined>;
interface ManifestEntry {
	first: string;
	file: string;
}

const MANIFEST = manifestRaw as ManifestEntry[];

/* Loaders paresseux des shards (chunks séparés). On exclut `manifest.json` du
   glob en ne ciblant que `verbs-*.json`. */
const SHARDS = import.meta.glob<{ default: Shard }>('./verbs/verbs-*.json');

const shardCache = new Map<string, Shard>();

/* ---------- Normalisation JUMELÉE (cf. generate-verbs.mjs) ---------- */

/* Retire le préfixe pronominal d'une saisie : « se laver » → « laver »,
   « s'enfuir » → « enfuir ». Les infinitifs du lexique n'ont ni espace ni apostrophe,
   donc un vrai verbe (« semer », « séduire ») n'est jamais amputé. */
export function stripPronominal(inf: string): string {
	const s = inf.trimStart();
	if (/^se\s+/.test(s)) return s.replace(/^se\s+/, '');
	if (/^s['’]/.test(s)) return s.replace(/^s['’]/, '');
	return s;
}

/* Clé d'un verbe : NFC + minuscules (locale fr) + sans pronominal. Sert aussi aux ids de
   cibles (`cibleVerbeId`) : ne pas la changer, sous peine de perdre la progression. */
export function normVerbKey(inf: string): string {
	return stripPronominal(inf.normalize('NFC').toLocaleLowerCase('fr')).trim();
}

/* Clé de RECHERCHE dans les shards : `normVerbKey` sans ligatures (œ → oe, æ → ae), pour
   que « oeuvrer » tapé sans ligature retrouve « œuvrer ». Les accents, eux, comptent :
   « connaitre » et « connaître » sont deux verbes du lexique, chacun dans sa graphie. */
export function cleLexique(inf: string): string {
	return normVerbKey(inf).replace(/œ/g, 'oe').replace(/æ/g, 'ae');
}

/* Ligatures repliées : un parent qui tape « oeuvrer » reçoit « il oeuvre », dans SA graphie. */
const sansLigature = (f: string): string => f.replace(/œ/g, 'oe').replace(/æ/g, 'ae');

/* ---------- Recherche du shard (dichotomie sur le manifeste) ---------- */

/* Renvoie le nom du shard susceptible de contenir `key` : le dernier shard dont
   la clé-frontière `first` est <= key. null si `key` précède tout le lexique. */
function shardFileFor(key: string): string | null {
	if (MANIFEST.length === 0 || key < MANIFEST[0].first) return null;
	let lo = 0;
	let hi = MANIFEST.length - 1;
	while (lo < hi) {
		const mid = (lo + hi + 1) >> 1;
		if (MANIFEST[mid].first <= key) lo = mid;
		else hi = mid - 1;
	}
	return MANIFEST[lo].file;
}

async function loadShard(file: string): Promise<Shard> {
	const cached = shardCache.get(file);
	if (cached) return cached;
	const loader = SHARDS[`./verbs/${file}`];
	if (!loader) return {};
	const mod = await loader();
	const shard = mod.default ?? {};
	shardCache.set(file, shard);
	return shard;
}

/* ---------- API publique ---------- */

/** Conjugaison d'un verbe à un temps donné, ou null si le verbe est absent du lexique
    (= « ce n'est pas un verbe connu »). La requête est normalisée (casse, NFC, préfixe
    pronominal, ligatures) ; les formes suivent la graphie de la saisie pour les ligatures.
    Les formes viennent STRICTEMENT du lexique. */
export async function lookupConjugaison(
	infinitif: string,
	temps: VerbTense,
): Promise<Conjugaison | null> {
	const saisie = normVerbKey(infinitif);
	if (!saisie) return null;
	const key = cleLexique(infinitif);
	const file = shardFileFor(key);
	if (!file) return null;
	const shard = await loadShard(file);
	const entree = shard[key];
	const formes = entree?.[temps];
	if (!formes || formes.length !== 6 || formes.every((f) => !f)) return null;
	const variantes = entree.variantes?.[temps] ?? formes.map(() => []);
	const replier = !/[œæ]/.test(saisie);
	const graphie = (f: string): string => (replier ? sansLigature(f) : f);
	return {
		formes: formes.map(graphie) as FormesConjuguees,
		variantes: variantes.map((vs) => vs.map(graphie)),
	};
}

/* Formes principales d'un verbe à un temps donné (`''` pour une personne sans forme), ou
   null si le verbe est absent du lexique. */
export async function lookupConjugatedForms(
	infinitif: string,
	temps: VerbTense,
): Promise<FormesConjuguees | null> {
	return (await lookupConjugaison(infinitif, temps))?.formes ?? null;
}

/* Détection : la saisie correspond-elle à un verbe connu du lexique ? */
export async function estVerbe(infinitif: string): Promise<boolean> {
	return (await lookupConjugaison(infinitif, 'present')) !== null;
}
