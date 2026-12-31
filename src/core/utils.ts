/* ============================================================
   Utilitaires : aléatoire, déduplication, échappement, temps
   ============================================================ */
import type { Item } from './items';

/* Source d'aléa indirecte (#41). Par défaut `Math.random` ; `withSeed` la remplace
   temporairement par un PRNG DÉTERMINISTE. Sert au corrigé imprimable : la feuille et
   son corrigé doivent contenir EXACTEMENT les mêmes items, or le pipeline régénère à
   chaque appel — on rejoue donc la génération avec la même graine. INVARIANT : tout
   l'aléa de GÉNÉRATION (`rnd`/`choice`/`sample` ET les générateurs de leçons) doit
   passer par `randFloat()`, JAMAIS par `Math.random` direct, sinon le corrigé diverge
   de la feuille. */
let randomSource: () => number = Math.random;
/* Réel dans [0,1), équivalent de `Math.random` mais déroutable par `withSeed`. */
export const randFloat = (): number => randomSource();

/* PRNG déterministe (mulberry32) : rapide, sans dépendance, suffisant pour varier des
   exercices (pas un usage cryptographique). */
function mulberry32(seed: number): () => number {
	let a = seed >>> 0;
	return () => {
		a = (a + 0x6d2b79f5) | 0;
		let t = Math.imul(a ^ (a >>> 15), 1 | a);
		t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

/* Graine aléatoire (tirée AVANT tout seed → varie d'une impression à l'autre). */
export const randomSeed = (): number => Math.floor(randFloat() * 0x100000000) >>> 0;

/* Exécute `fn` avec un RNG déterministe : deux appels de même graine produisent la
   MÊME suite de tirages. La source précédente est restaurée même si `fn` lève (et les
   appels imbriqués sont gérés : on restaure la source englobante, pas Math.random).
   USAGE SYNCHRONE uniquement — un tirage asynchrone après le retour ne serait pas seedé. */
export function withSeed<T>(seed: number, fn: () => T): T {
	const prev = randomSource;
	randomSource = mulberry32(seed);
	try {
		return fn();
	} finally {
		randomSource = prev;
	}
}

export const rnd = (min: number, max: number) => Math.floor(randFloat() * (max - min + 1)) + min;
/* Tirage d'une fabrique à `r` INJECTÉ (testable par échantillon, rejouée par `withSeed`
   quand `r` vaut `randFloat`) : un indice uniforme dans [0, n), protégé d'un `r` qui
   rendrait 1 (un `r` constant ou dégénéré reste dans le tableau). Copie unique (#825) :
   la fraction d'une grandeur (#758), l'estimation d'une somme (#824) et les calculs avec
   parenthèses (#825) en portaient chacune la leur. */
export const indice = (r: () => number, n: number): number => Math.min(n - 1, Math.floor(r() * n));
/* Élément de `t` tiré par `r`, avec la même garde que `indice`. */
export function piocher<T>(r: () => number, t: readonly T[]): T {
	return t[indice(r, t.length)];
}
/* Entier de [min, max] tiré par `r`, avec la même garde que `indice`. Copie unique (#826) :
   les calculs avec parenthèses (#825) et les trois modules d'algèbre en portaient chacun la
   leur. */
export const entre = (r: () => number, min: number, max: number): number =>
	min + indice(r, max - min + 1);
/* `n` est-il un entier de [min, max] ? Copie unique (#826, trois modules d'algèbre). */
export const entierDans = (n: number, min: number, max: number): boolean =>
	Number.isInteger(n) && n >= min && n <= max;

/* Brouillons tirés par `tirerOuEnumerer` avant de passer aux candidats. */
const ESSAIS_TIRAGE = 50;

/* Tirage par rejet qui termine toujours, même pour un `r` constant (#826). Trois temps :
   1. jusqu'à `ESSAIS_TIRAGE` brouillons (chacun tire ses nombres par le `r` qu'il tient en
      fermeture) : le premier que `accepte` retient gagne ;
   2. sinon, les `candidats` dans leur ordre fixe, toujours filtrés par `accepte` ;
   3. sinon, le premier candidat que `secours` retient : une série qui a déjà posé tous les
      items de la forme accepte un doublon plutôt que rien (`secours` relâche la contrainte
      de série, jamais le domaine).
   Aucun repli écrit en dur : le dernier mot revient toujours à un candidat du domaine. Lève
   une erreur si aucun candidat n'est admissible (domaine vide : erreur de programmation,
   qu'un test à `r` constant fait apparaître aussitôt). Partagé par les égalités à trous, les
   programmes de calcul et les suites de nombres. */
export function tirerOuEnumerer<T>(
	brouillon: () => T,
	accepte: (x: T) => boolean,
	candidats: () => Iterable<T>,
	secours: (x: T) => boolean = accepte,
): T {
	for (let essai = 0; essai < ESSAIS_TIRAGE; essai++) {
		const x = brouillon();
		if (accepte(x)) return x;
	}
	for (const x of candidats()) if (accepte(x)) return x;
	if (secours !== accepte) for (const x of candidats()) if (secours(x)) return x;
	throw new Error('tirerOuEnumerer : aucun candidat admissible (domaine vide).');
}
export const choice = <T>(a: T[]): T => a[Math.floor(randFloat() * a.length)];
/* `r` : source d'aléa injectable (une fabrique qui tire son item avec un `r` reçu mélange
   ses choix avec le même, #824). Par défaut `randFloat`, donc la suite de tirages des
   appelants existants ne change pas. */
export function sample<T>(arr: readonly T[], n: number, r: () => number = randFloat): T[] {
	const c = [...arr];
	for (let i = c.length - 1; i > 0; i--) {
		const j = Math.floor(r() * (i + 1));
		[c[i], c[j]] = [c[j], c[i]];
	}
	return c.slice(0, n);
}
/* Mélange une suite en garantissant un ordre DIFFÉRENT de celui d'origine : un
   exercice de rangement « déjà rangé » n'aurait aucun intérêt. Partagé par les
   rangements de suites (mots dans l'ordre alphabétique #108, nombres dans l'ordre
   croissant/décroissant #448). Repli déterministe (suite inversée) si le tirage
   retombe 20 fois sur l'ordre d'origine (cas d'une suite de 2 éléments). Une suite
   de moins de 2 éléments est renvoyée telle quelle (aucun autre ordre possible). */
export function melangerDifferemment<T>(suite: T[]): T[] {
	const memeSuite = (a: T[], b: T[]) => a.length === b.length && a.every((x, i) => x === b[i]);
	if (suite.length < 2) return [...suite];
	let melange = sample(suite, suite.length);
	for (let essais = 0; memeSuite(melange, suite) && essais < 20; essais++) {
		melange = sample(suite, suite.length);
	}
	if (memeSuite(melange, suite)) melange = [...suite].reverse();
	return melange;
}

export const commKey = (op: string) => {
	const m = op.match(/(\d+)\s*([+×])\s*(\d+)/);
	if (m) {
		const a = +m[1],
			s = m[2],
			b = +m[3];
		return `${s}${Math.min(a, b)}-${Math.max(a, b)}`;
	}
	return op;
};
export function uniqueComm(gen: () => Item, n: number, mt = 10000): Item[] {
	const k: string[] = [],
		o: Item[] = [];
	let t = 0;
	while (o.length < n && t < mt) {
		const it = gen();
		const key = commKey(it.text);
		if (!k.includes(key)) {
			k.push(key);
			o.push(it);
		}
		t++;
	}
	return o;
}
export function uniqueExact(gen: () => Item, n: number, mt = 10000): Item[] {
	const k: string[] = [],
		o: Item[] = [];
	let t = 0;
	while (o.length < n && t < mt) {
		const it = gen();
		if (!k.includes(it.text)) {
			k.push(it.text);
			o.push(it);
		}
		t++;
	}
	return o;
}
/* Réordonnancement pur d'un tableau d'index (aucune mutation en place : renvoie
   toujours un NOUVEAU tableau, index bornés). Utilisés par les tuiles d'orthographe
   (ui/ortho-runner) où `assembled` — l'ordre des lettres posées — est la source de
   vérité (cf. #68), mais logique agnostique et testable sans DOM (#374). */
export function insertAt(arr: number[], pos: number, value: number): number[] {
	const p = Math.max(0, Math.min(arr.length, pos));
	return [...arr.slice(0, p), value, ...arr.slice(p)];
}
export function removeAt(arr: number[], pos: number): number[] {
	if (pos < 0 || pos >= arr.length) return arr.slice();
	return [...arr.slice(0, pos), ...arr.slice(pos + 1)];
}
export function moveAt(arr: number[], from: number, to: number): number[] {
	if (from < 0 || from >= arr.length) return arr.slice();
	return insertAt(removeAt(arr, from), to, arr[from]);
}

/* Échappement HTML : les CINQ caractères qui changent le sens du markup, et pas seulement
   `&` et `<`. Les guillemets comptent autant que le reste, parce qu'une bonne part des appels
   interpolent dans une VALEUR D'ATTRIBUT (`aria-label="…"`, `value="…"`, `title="…"`) : un `"`
   y referme l'attribut, et tout ce qui suit est relu comme de NOUVEAUX attributs (un
   `onmouseover=`, au hasard) sans avoir eu besoin du moindre `<`. Le cas se produit sans
   malveillance — une liste nommée « Mots "difficiles" » suffit à casser le libellé accessible
   d'un bouton — et l'espace encadrant IMPORTE des sauvegardes JSON (`importProfiles`) dont le
   contenu n'est pas nécessairement le nôtre.
   L'apostrophe part en `&#39;` et non `&apos;` : cette entité n'existe pas en HTML 4, et rien
   n'oblige à parier sur le mode de rendu. Ordre garanti par le remplacement en UN passage :
   traiter `&` séparément le ferait réécrire les `&` produits par les autres. */
const ECHAPPEMENTS_HTML: Record<string, string> = {
	'&': '&amp;',
	'<': '&lt;',
	'>': '&gt;',
	'"': '&quot;',
	"'": '&#39;',
};
export const escapeHTML = (s: string) => s.replace(/[&<>"']/g, (c) => ECHAPPEMENTS_HTML[c]);

/* Élision de la préposition « de » devant un mot à initiale vocalique : « d'images »,
   « d'arêtes », « d'œufs » — sinon « de billes », « de faces ». Classe = voyelles simples,
   accentuées et ligatures `œ`/`æ` ; PAS `y` (« de yaourts », `y` consonantique) ni `h`
   (ambigu : « d'homme » vs « de hibou ») — ces cas restent volontairement non élidés. Règle
   unique partagée par les fabriques de contenu (données, géométrie…) pour éviter les
   divergences. */
export const elisionDe = (mot: string) =>
	/^[aeiouàâäéèêëïîôöùûüœæ]/i.test(mot) ? `d'${mot}` : `de ${mot}`;

/* Énumération à la française : « A », « A et B », « A, B et C ». Le `join(', ')` brut, qui
   donnerait « A, B », se lit comme une liste tronquée dans une phrase — or ces énumérations
   apparaissent dans des messages de confirmation, là où l'adulte doit comprendre du premier
   coup CE QUI va être touché. Pur. */
export function enumererFr(items: string[]): string {
	if (items.length <= 1) return items[0] ?? '';
	return `${items.slice(0, -1).join(', ')} et ${items[items.length - 1]}`;
}

/** Première lettre en majuscule, le reste inchangé : « les enfants » → « Les enfants ». */
export const majusculeInitiale = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);

/* Clôt une phrase par un point SANS doubler la ponctuation finale (#760) : une réponse qui
   est déjà une phrase finie (« On obtient 6. ») donnait « La bonne réponse était On obtient
   6.. ». Seule la FIN décide (un point au milieu ne compte pas) :
   - blancs de fin retirés d'abord, insécables comprises ; vide ou blanc → '' (pas de point
     orphelin) ;
   - fin en « . ! ? … » (ou « ... ») : laissée telle quelle ;
   - fin en « » » : laissée si la citation se clôt déjà par l'une de ces ponctuations, sinon
     le point vient APRÈS le guillemet (« Le mot « chat ». »).
   Idempotente. Pur. */
export function cloreParPoint(s: string): string {
	const t = s.replace(/\s+$/u, '');
	if (!t) return '';
	const finie = (x: string): boolean => /[.!?…]$/u.test(x);
	if (finie(t)) return t;
	if (t.endsWith('»') && finie(t.slice(0, -1).replace(/\s+$/u, ''))) return t;
	return `${t}.`;
}

/** Le point que `cloreParPoint` ajouterait à `s` ('.' ou '') : pour clore une phrase dont
 *  la fin est balisée à part (« <strong>On obtient 6.</strong> », sans second point). */
export const pointFinal = (s: string): string =>
	cloreParPoint(s).slice(s.replace(/\s+$/u, '').length);

/* Répartition de `n` en parts entières proportionnelles à `poids`, « au plus fort reste »
   (#760) : chaque part reçoit la partie entière de son quota n × poids / somme, puis les
   unités restantes vont aux plus forts restes ; à reste égal, l'ordre du tableau départage.
   Un poids nul reçoit toujours 0. Calcul en entiers (restes de division exacts), donc ne
   dépend que des proportions. Ne modifie pas `poids`. Pur.
   Entrées contrôlées AVANT tout calcul, série vide comprise : un poids négatif ou non
   entier, un effectif négatif ou non entier (NaN, infini) lèvent ; une table de poids
   fausse ne passe donc pas inaperçue derrière une série vide. Des poids de somme nulle ne
   lèvent que s'il y a quelque chose à répartir (n > 0). */
export function repartirAuPlusFort(n: number, poids: readonly number[]): number[] {
	if (poids.some((p) => !Number.isInteger(p) || p < 0))
		throw new Error(`repartirAuPlusFort : poids invalides (${poids.join(', ')})`);
	if (!Number.isInteger(n) || n < 0)
		throw new Error(`repartirAuPlusFort : effectif invalide (${n})`);
	if (n === 0) return poids.map(() => 0);
	const total = poids.reduce((s, p) => s + p, 0);
	if (total === 0)
		throw new Error(`repartirAuPlusFort : poids de somme nulle (${poids.join(', ')})`);
	const parts = poids.map((p) => Math.floor((n * p) / total));
	let reste = n - parts.reduce((s, x) => s + x, 0);
	const ordre = poids
		.map((p, i) => ({ i, frac: (n * p) % total, nul: p === 0 }))
		.filter((x) => !x.nul)
		.sort((x, y) => y.frac - x.frac || x.i - y.i);
	for (const { i } of ordre) {
		if (reste <= 0) break;
		parts[i]++;
		reste--;
	}
	return parts;
}

/* Normalisation d'une réponse TEXTE pour comparaison (conjugaison, orthographe…) :
   - trim des bords,
   - toute suite d'espaces internes réduite à une seule (une double espace entre
     l'auxiliaire et le verbe — « a  mangé » — ne doit pas être comptée fausse),
   - NFC (accents et apostrophes exigés).
   Ne concerne PAS la correction numérique (calcul). */
export const normalizeText = (s: string) => s.trim().replace(/\s+/g, ' ').normalize('NFC');

/* Clé de RECHERCHE d'un texte libre (banque de mots #496, sélecteur de leçon #556) :
   minuscules, espaces normalisés, ligatures dépliées, diacritiques retirés. Sur un clavier
   tactile où le circonflexe est fastidieux, taper « etre » doit trouver « être » et
   « geometrie » « Géométrie » — l'exiger rendrait la recherche inutile là où elle sert le
   plus. NFD décompose la lettre accentuée en base + diacritique combinant, que l'on retire
   (NFC, lui, COMPOSE : il ne retirerait rien) ; les ligatures ne sont pas des diacritiques,
   d'où leur dépliage explicite avant.

   À NE PAS confondre avec `normalizeText`, qui sert la CORRECTION des réponses et doit, elle,
   exiger les accents — ni avec `formeNormalisee` (orthographe), clé de DÉDUP de la banque :
   y replier les accents fusionnerait « cote » et « côté » en une seule entrée.

   Apostrophes (#718) : la typographique « ’ » (posée par le clavier d'iOS, ou présente
   dans un libellé) et la droite « ' » (convention des données) sont repliées sur la
   droite — taper « l'heure » doit trouver « l’heure » et réciproquement. Pur. */
export function cleRecherche(s: string): string {
	return normalizeText(s)
		.toLocaleLowerCase('fr')
		.replace(/[’‘]/g, "'")
		.replace(/œ/g, 'oe')
		.replace(/æ/g, 'ae')
		.normalize('NFD')
		.replace(/\p{Diacritic}/gu, '');
}

/* Début du jour LOCAL d'un horodatage (ms) — socle de tous les raisonnements en jours
   CALENDAIRES de l'app (« dernière fois travaillée », graphe d'activité, délai d'ici une
   révision, filtre de période des erreurs). Passe par `setHours` plutôt qu'un modulo de
   86400000 : les jours locaux ne durent pas tous 24 h (changement d'heure). Pur. */
export function startOfDay(ts = Date.now()): number {
	const d = new Date(ts);
	d.setHours(0, 0, 0, 0);
	return d.getTime();
}

/* Début du jour LOCAL, `joursAvant` jours plus tôt — borne basse INCLUSIVE des fenêtres
   « N derniers jours » de l'espace encadrant (filtre de période des erreurs, leçons
   travaillées récemment). Via `setDate` plutôt qu'une soustraction de N × 86400000 :
   reste minuit local même en travers d'un changement d'heure. Pur. */
export function debutJourLocal(ts: number, joursAvant: number): number {
	const d = new Date(startOfDay(ts));
	d.setDate(d.getDate() - joursAvant);
	return d.getTime();
}

/* Formatage mm:ss d'une durée en millisecondes */
export function fmt(ms: number) {
	const s = Math.floor(ms / 1000),
		m = Math.floor(s / 60),
		r = s % 60;
	return String(m).padStart(2, '0') + ':' + String(r).padStart(2, '0');
}
