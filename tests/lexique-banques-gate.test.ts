import { beforeAll, describe, expect, it } from 'vitest';
import { appartenance, normaliserForme } from '../src/data/francais/lexique-lookup';

/* ============================================================
   Gate des banques de français (#662, critère 5) : chaque mot écrit dans une banque de
   `src/data/francais/` existe dans le lexique Grammalecte (`appartenance`).

   Une coquille dans une banque (« chevaus », « ecole ») est montrée à l'enfant comme
   modèle, ou acceptée comme bonne réponse. Rien d'autre ne la signale : la CI est verte,
   l'exercice fonctionne, et la faute ne se voit qu'à la lecture.

   ── Ce qui est lu ─────────────────────────────────────────────────────────────
   • TOUS les modules `src/data/francais/*.ts`, sans exception de fichier. Les trois
     modules de consultation (`lexique-lookup`, `verbs-lookup`, `shards`) n'exportent que
     des fonctions et des types : ils ne fournissent aucune chaîne, sans qu'il faille les
     écarter. Les shards JSON (`lexique/`, `verbs/`) ne sont pas des banques : c'est le
     dictionnaire lui-même.
   • Chaque valeur exportée, récursivement : tableaux, objets, `Set` et `Map` (les listes
     de mots grammaticaux de `grammaire-clic-mot-moteur.ts` sont des `Set`). Les fonctions
     sont ignorées : ce qu'un générateur fabrique à la volée n'est pas une banque.
   • Chaque chaîne, découpée en jetons (lettres, chiffres, `_`, apostrophe, trait d'union).

   ── Ce qui n'est pas vérifié (critère 5 : majuscules et nombres) ───────────────
   • un jeton à majuscule initiale : nom propre, ou premier mot d'une phrase ;
   • un jeton qui contient un chiffre ou `_` : nombre, ordinal (« 1er », « 3e »),
     identifiant (`passe_compose`). Le chiffre reste DANS le jeton pour cette raison :
     découper « 1er » donnerait « er », un faux inconnu.

   ── Règles d'exclusion : chacune a sa raison, et chacune doit encore servir ────
   Elles portent sur un NOM DE CLÉ ou une FORME précise, jamais sur un fichier entier ni
   sur une liste de jetons (une telle liste couvrirait aussi le jour où le même jeton
   arrive, fautif, dans une vraie phrase). Une règle qui ne s'applique plus nulle part
   fait échouer le gate : elle ne doit pas survivre à la donnée qu'elle décrivait.

   Deux règles RECONSTRUISENT le mot au lieu de l'ignorer, pour que le mot montré à
   l'enfant reste vérifié :
   • `{ mot, reponse }` avec un `@` dans `mot` (lettre-g, mbp) : le `@` marque la lettre
     à trouver, `reponse` la donne. On vérifie `mot` complété (« froma@e » + « g » →
     « fromage »), pas ses deux morceaux.
   • `{ base, terminaisons }` (participe-passe-etre) : le participe est stocké en pièces,
     « arriv » + « ée ». On vérifie chaque forme recomposée.

   ── Ce qui est recoupé avant de déclarer un jeton inconnu ──────────────────────
   Le lexique stocke des formes, pas des suites de formes. Un jeton absent tel quel est
   recoupé :
   • après une élision : « l'école » = « l' » + « école » (« aujourd'hui », lui, est une
     forme du lexique et n'est pas coupé) ;
   • sur ses traits d'union : « dis-moi » = « dis » + « moi » (le « t » de « a-t-il » est
     une forme du lexique, comme les lettres) ;
   • un morceau à majuscule initiale (« d'Orléans ») est ignoré, comme un jeton entier.

   ── Ce que ce gate laisse passer ──────────────────────────────────────────────
   • une forme qui existe mais n'est pas la bonne ici (« il mange » écrit « il manges »,
     « ces » pour « ses ») : le lexique dit si un mot existe, pas s'il est accordé ;
   • une faute dans un mot à majuscule (nom propre, début de phrase) ;
   • un composé fait de morceaux qui existent tous (« porte-feuille ») ;
   • ce que les générateurs assemblent à l'exécution (questions, consignes calculées).

   ── Éprouvé par mutation (22/12) ───────────────────────────────────────────────
   Chaque règle a été retirée ou élargie tour à tour : le témoin du critère (banque
   factice) ou un garde-fou échoue à chaque fois. Une coquille ajoutée à `ORTHO_PREDEF`
   en mémoire ressort bien du gate réel. Seul cas non éprouvé : un lexique injoignable
   (`inconnu`) fait échouer le `beforeAll`, donc tout le fichier, sans test dédié.
   ============================================================ */

/* ---------- Règles d'exclusion ---------- */

/** Clés écartées dans TOUTES les banques : elles portent des identifiants de code, jamais
 *  du texte montré à l'enfant. */
const CLES_STRUCTURELLES: Record<string, string> = {
	id:
		'identifiant de leçon, de mode, de thème ou de verbe (« fr-conj-aimer-futur », ' +
		'« meteo », « etre ») : une clé de code, sans accent par convention, jamais affichée.',
	icon: 'nom d’icône Phosphor (« check-circle », « pencil »), en anglais, jamais affiché.',
	type:
		'discriminant d’une union TypeScript (« qcm », « text », « declaratif », ' +
		'« prefixe ») : une valeur de code sans accent, jamais affichée telle quelle.',
	exerciseKind:
		'format de runner d’une leçon (« clicMot », « tuilesTri », « appariement ») : un ' +
		'identifiant de code, jamais affiché.',
};

/** Clés écartées dans UN fichier : ailleurs, le même nom de clé porte du texte affiché
 *  (« sens » est le sens d'un mot dans `familles.ts`), donc pas d'exclusion globale. Une
 *  entrée de premier niveau désigne un EXPORT du module. */
const CLES_PAR_FICHIER: Record<string, Record<string, string>> = {
	'accord-groupe-nominal.ts': {
		sens: 'direction de la transformation, union `SensGN` (« pluriel » | « feminin ») : une valeur de code.',
	},
	'phrases.ts': {
		forme:
			'forme de phrase, union `FormePhrase` (« affirmative » | « negative ») : une valeur de code.',
	},
	'accord-sujet-cm1.ts': {
		sorte:
			'gabarit de sujet, union `SorteSujet` (« complement » | « coordination » | « avant » | « qui ») : une valeur de code.',
	},
	'participe-passe-etre-cm1.ts': {
		forme:
			'genre et nombre du sujet, union `Forme` (« fs », « fp », « ms », « mp ») : une valeur de code.',
	},
	'grammaire-sujet.ts': {
		verbes:
			'liste d’identifiants de verbes (« etre », « avoir »), qui renvoient aux `id` de `VerbDef`.',
	},
	'conjugaison.ts': {
		TENSES: 'export : la liste des identifiants de temps (« present », « passe_compose »).',
		verbId: 'identifiant du verbe d’une leçon de conjugaison (« etre »), renvoie à `VerbDef.id`.',
		tense: 'identifiant du temps d’une leçon de conjugaison (« present »), union `Tense`.',
		temps: 'identifiant du temps dans la spec d’étayage (« present »), union `TempsConjugaison`.',
	},
	// #757 : champs d'analyse des phrases balisées, jamais affichés.
	'complements-banques.ts': {
		lecon:
			'leçon de l’entrée, union `Lecon` (« objet-cc » | « cod-coi » | « pronom ») : une valeur de code.',
		fonction:
			'fonction d’un groupe, union `Fonction` (« cod » | « coi » | « cc ») : une valeur de code.',
		position:
			'place d’un groupe, union `Position` (« debut » | « milieu » | « fin ») : une valeur de code.',
	},
	'complements-moteur.ts': {
		construction:
			'construction d’un verbe, union `Construction` (« cod », « coi-a-personne », « coi-de »…) : une valeur de code.',
	},
};

/** Règles de forme (hors noms de clé). Le libellé sert au garde-fou « règle qui ne sert
 *  plus » et au message d'échec. */
const REGLE_TROU = '`{ mot, reponse }` à trou `@` : mot reconstruit';
const REGLE_PARTICIPE = '`{ base, terminaisons }` : formes recomposées';
const REGLE_AFFIXE =
	'jeton qui commence ou finit par un trait d’union (« -eur », « re- », « -iez ») : un ' +
	'affixe cité comme tel dans une explication, pas un mot';

/* ---------- Exceptions ---------- */

/** Jetons encore inconnus après les règles, qui ne sont PAS des coquilles. Chacun avec sa
 *  raison : sans quoi cette table deviendrait le moyen le plus simple de faire taire le
 *  gate. Une coquille soupçonnée n'a rien à faire ici : elle se corrige dans la banque.
 *  Une exception vaut pour UN fichier : « ge » est un groupe de lettres dans `lettre-g.ts`,
 *  mais une coquille pour « je » partout ailleurs. */
const EXCEPTIONS: { mot: string; fichier: string; raison: string }[] = [
	{
		mot: 'gu',
		fichier: 'lettre-g.ts',
		raison: 'groupe de lettres cité par le libellé et les mots-clés (« g, gu ou ge »), pas un mot.',
	},
	{
		mot: 'ge',
		fichier: 'lettre-g.ts',
		raison: 'groupe de lettres cité par le libellé de la leçon (« g, gu ou ge »), pas un mot.',
	},
	{
		mot: 'è',
		fichier: 'conjugaison-radicaux.ts',
		raison:
			'son cité par le libellé et l’étayage (« Les verbes où l’on entend « è » »), pas un mot.',
	},
	{
		mot: 'ge',
		fichier: 'conjugaison-radicaux.ts',
		raison: 'graphie citée par l’étayage (« ge » devant a ou o), pas un mot.',
	},
	{
		mot: 'ç',
		fichier: 'conjugaison-radicaux.ts',
		raison: 'lettre citée par l’étayage (« ç » devant a ou o), pas un mot.',
	},
];

/* ---------- Collecte ---------- */

type Module = Record<string, unknown>;

interface Collecte {
	/** Jeton à vérifier → fichier → premier chemin où il y apparaît. */
	jetons: Map<string, Map<string, string>>;
	/** Nombre de jetons vérifiés, occurrences comprises (témoin de couverture). */
	total: number;
	/** Règles d'exclusion effectivement appliquées (garde-fou des règles mortes). */
	regles: Set<string>;
}

const SEPARATEURS = /[^\p{L}\p{M}\p{N}_'-]+/u;

function collecter(modules: Record<string, Module>): Collecte {
	const c: Collecte = { jetons: new Map(), total: 0, regles: new Set() };
	const vus = new WeakSet<object>();

	const decouper = (texte: string, fichier: string, chemin: string) => {
		for (const brut of normaliserForme(texte).split(SEPARATEURS)) {
			const jeton = brut.replace(/^'+/, ''); // apostrophe ouvrante d'une citation
			if (!/\p{L}/u.test(jeton)) continue; // séparateur isolé (« - », « ' »)
			if (/[\p{N}_]/u.test(jeton)) continue; // nombre, ordinal, identifiant
			if (/^\p{Lu}/u.test(jeton)) continue; // majuscule initiale
			if (/^-|-$/.test(jeton)) {
				c.regles.add(REGLE_AFFIXE);
				continue;
			}
			c.total++;
			const parFichier = c.jetons.get(jeton) ?? new Map<string, string>();
			if (!parFichier.has(fichier)) parFichier.set(fichier, chemin);
			c.jetons.set(jeton, parFichier);
		}
	};

	const visiter = (v: unknown, fichier: string, chemin: string) => {
		if (typeof v === 'string') return decouper(v, fichier, chemin);
		if (!v || typeof v !== 'object') return; // nombres, booléens, fonctions
		if (vus.has(v)) return;
		vus.add(v);
		if (Array.isArray(v) || v instanceof Set) {
			[...v].forEach((x, i) => visiter(x, fichier, `${chemin}[${i}]`));
			return;
		}
		if (v instanceof Map) {
			for (const [k, x] of v) {
				visiter(k, fichier, `${chemin}.clé`);
				visiter(x, fichier, `${chemin}[${String(k)}]`);
			}
			return;
		}
		const o = v as Record<string, unknown>;
		const faites = new Set<string>();
		if (typeof o.mot === 'string' && o.mot.includes('@') && typeof o.reponse === 'string') {
			decouper(o.mot.replace('@', o.reponse), fichier, `${chemin}.mot`);
			// `reponse` n'est qu'un morceau du mot (« gu », « ge ») : vérifié dans le mot complet.
			faites.add('mot').add('reponse');
			c.regles.add(REGLE_TROU);
		}
		const t = o.terminaisons;
		if (typeof o.base === 'string' && t && typeof t === 'object' && !Array.isArray(t)) {
			for (const [f, fin] of Object.entries(t))
				if (typeof fin === 'string') decouper(o.base + fin, fichier, `${chemin}.${f}`);
			faites.add('base').add('terminaisons');
			c.regles.add(REGLE_PARTICIPE);
		}
		for (const [k, x] of Object.entries(o)) {
			if (faites.has(k)) continue;
			if (k in CLES_STRUCTURELLES || CLES_PAR_FICHIER[fichier]?.[k] !== undefined) {
				c.regles.add(`${k in CLES_STRUCTURELLES ? '' : `${fichier} › `}${k}`);
				continue;
			}
			visiter(x, fichier, chemin ? `${chemin}.${k}` : k);
		}
	};

	// Un objet partagé entre deux modules n'est lu qu'une fois, sous le premier fichier qui
	// l'atteint (ordre alphabétique du glob, stable). Si cet ordre change, une exception ou
	// une règle par fichier se retrouve orpheline et le gate échoue : bruyant, pas muet.
	for (const [fichier, mod] of Object.entries(modules)) visiter(mod, fichier, '');
	return c;
}

/* ---------- Vérification ---------- */

class LexiqueInjoignable extends Error {}

/** Le jeton est-il reconnu, tel quel ou recoupé (élision, traits d'union) ? */
async function reconnu(jeton: string): Promise<boolean> {
	const r = await appartenance(jeton);
	// `inconnu` = lexique non consulté. Le compter comme connu rendrait le gate vert à
	// vide ; le compter comme absent noierait le vrai problème sous des milliers de mots.
	if (r === 'inconnu') throw new LexiqueInjoignable(`lexique non consulté pour « ${jeton} »`);
	if (r === 'connu') return true;
	const elision = /^(\p{Ll}+')(.+)$/u.exec(jeton);
	if (elision && (await reconnu(elision[1]))) return morceauReconnu(elision[2]);
	if (jeton.includes('-')) {
		for (const m of jeton.split('-')) if (!(await morceauReconnu(m))) return false;
		return true;
	}
	return false;
}

/** Morceau d'une élision ou d'un composé. Un morceau à majuscule initiale (« Orléans »
 *  dans « d'Orléans ») est ignoré comme un jeton entier : le lexique n'a pas les noms
 *  propres. */
async function morceauReconnu(m: string): Promise<boolean> {
	return /^\p{Lu}/u.test(m) || reconnu(m);
}

interface Inconnu {
	mot: string;
	fichier: string;
	chemin: string;
}

/** Jetons inconnus du lexique, un par fichier où ils apparaissent. */
async function inconnus(c: Collecte): Promise<Inconnu[]> {
	const verdicts = await Promise.all(
		[...c.jetons].map(async ([mot, ou]) => ({ mot, ou, ok: await reconnu(mot) })),
	);
	return verdicts
		.filter((v) => !v.ok)
		.flatMap(({ mot, ou }) => [...ou].map(([fichier, chemin]) => ({ mot, fichier, chemin })));
}

const estExcepte = (i: Inconnu) =>
	EXCEPTIONS.some((e) => e.mot === i.mot && e.fichier === i.fichier);

/* ---------- Les banques réelles ---------- */

const MODULES: Record<string, Module> = Object.fromEntries(
	Object.entries(import.meta.glob<Module>('../src/data/francais/*.ts', { eager: true })).map(
		([chemin, mod]) => [chemin.slice(chemin.lastIndexOf('/') + 1), mod],
	),
);

const COLLECTE = collecter(MODULES);
let INCONNUS: Inconnu[] = [];

beforeAll(async () => {
	INCONNUS = await inconnus(COLLECTE);
}, 120000);

describe('Banques de français : chaque mot existe dans le lexique (#662, critère 5)', () => {
	it('témoin de couverture : la collecte lit les banques', () => {
		// Un glob cassé ou un parcours qui ne descend plus dans les objets rendrait le test
		// suivant vert en ne vérifiant rien. Mesuré au 22/12 : 29 modules, 51 626 jetons
		// (3 873 distincts).
		expect(Object.keys(MODULES).length, 'modules de src/data/francais/ lus').toBeGreaterThanOrEqual(
			25,
		);
		expect(
			COLLECTE.total,
			'moins de 40 000 jetons vérifiés : la collecte ne lit plus les banques',
		).toBeGreaterThan(40000);
	});

	it('aucun mot inconnu du lexique, hors exceptions écrites', () => {
		const fautifs = INCONNUS.filter((i) => !estExcepte(i));
		expect(
			fautifs.map((i) => `${i.mot}\t${i.fichier} › ${i.chemin}`),
			`${fautifs.length} mot(s) des banques absent(s) du lexique.\n` +
				`Une COQUILLE se corrige dans la banque (avec un relecteur de la langue).\n` +
				`Un champ de CODE (identifiant, nom d'icône, valeur d'union) s'écarte par une ` +
				`règle de clé (CLES_STRUCTURELLES ou CLES_PAR_FICHIER), avec sa raison.\n` +
				`Un vrai mot absent du lexique va dans EXCEPTIONS, avec sa raison.`,
		).toEqual([]);
	});

	it('critère 5, cas d’échec : une coquille ajoutée à une banque ressort, où qu’elle soit', async () => {
		// Banque factice passée par la MÊME collecte et la MÊME vérification que les vraies.
		// Chaque coquille emprunte un chemin différent (phrase, élision, composé, `Set`, mot
		// à trou, participe recomposé, clé non structurelle, exception d'un AUTRE fichier) ;
		// chaque chemin porte aussi une forme JUSTE, qui ne doit pas ressortir. L'égalité
		// exacte tient les deux sens : un mot juste rejeté (règle cassée) échoue autant
		// qu'une coquille acceptée.
		const factice: Record<string, Module> = {
			'factice.ts': {
				PHRASES: [
					'Il a vu des chevaus dans le pré.',
					"Les enfants vont à l'ecole, l'oiseau chante.",
					'Un arc-en-cial, un arc-en-ciel ; a-t-il vu ?',
					"Les 3 chevaux du 1er rang, Paris, la route d'Orléans, le suffixe « -eur ».",
					// « ge » est une exception de lettre-g.ts seulement : ici, c'est « je » mal écrit.
					'Hier, ge mange une pomme.',
				],
				MOTS: new Set(['bateu', 'bateau']),
				ITEMS: [
					{ mot: 'froma@e', reponse: 'j' },
					{ mot: 'froma@e', reponse: 'g' },
					{ base: 'arriv', terminaisons: { ms: 'é', fs: 'éee' } },
					{
						id: 'meteo',
						icon: 'hand-pointing',
						type: 'qcm',
						levels: ['ce2'],
						label: 'une maizon',
					},
					// `sens` n'est écarté que dans accord-groupe-nominal.ts : ici, du texte.
					{ sens: 'aller très vitte' },
				],
			},
		};
		const r = (await inconnus(collecter(factice))).filter((i) => !estExcepte(i));
		expect(r.map((i) => i.mot).sort()).toEqual(
			[
				'arc-en-cial',
				'arrivéee',
				'bateu',
				'chevaus',
				'fromaje',
				'ge',
				"l'ecole",
				'maizon',
				'vitte',
			].sort(),
		);
	});

	it('aucune exception ne décrit un mot redevenu connu ou disparu des banques', () => {
		// Une exception orpheline (mot corrigé, ou entré au lexique) resterait à couvrir le
		// jour où le même jeton revient, fautif, dans une autre banque.
		for (const { mot, fichier } of EXCEPTIONS)
			expect(
				INCONNUS.some((i) => i.mot === mot && i.fichier === fichier),
				`« ${mot} » n'est plus un jeton inconnu de ${fichier} : retirer son entrée d'EXCEPTIONS.`,
			).toBe(true);
	});

	it('chaque règle d’exclusion sert encore', () => {
		// Même raison que les exceptions : une règle morte (clé renommée, fichier déplacé)
		// écarterait en silence le prochain champ qui prendrait ce nom.
		const attendues = [
			...Object.keys(CLES_STRUCTURELLES),
			...Object.entries(CLES_PAR_FICHIER).flatMap(([f, cles]) =>
				Object.keys(cles).map((k) => `${f} › ${k}`),
			),
			REGLE_TROU,
			REGLE_PARTICIPE,
			REGLE_AFFIXE,
		];
		for (const regle of attendues)
			expect(
				COLLECTE.regles.has(regle),
				`La règle « ${regle} » ne s'applique plus à aucune banque : la retirer.`,
			).toBe(true);
	});
});
