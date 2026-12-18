/* ============================================================
   Multiples de 2, de 3 et de 5 — leçon CM1 « liste à cocher » (#802). Logique pure.
   ------------------------------------------------------------
   Écrits AVANT l'implémentation, depuis les critères d'acceptation de l'issue (gelés) et
   le contrat d'interface fixé par le fil principal : id `math-multiples-2-3-5`, mode
   `coche`, champ `liste` d'un `qcmMulti`. Chaque test nomme le critère qu'il traduit.

   Aucun attendu n'est lu dans la donnée : le nombre est relu dans la proposition, puis la
   divisibilité, le quotient et le reste sont recalculés ici (`%`, `Math.floor`). En
   particulier, `correctes` est VÉRIFIÉ contre ce calcul, jamais pris pour vérité.
   Échantillons de 1 000 listes sous graine fixe (`withSeed`) : reproductibles, et assez
   gros pour qu'un compte, un diviseur, une formulation ou un piège rare se voie.

   Ailleurs :
   - correction d'une liste et journal encadrant (`corrigerListe`, `erreursListe`) →
     `qcm-liste.test.ts` ;
   - critère 14 (`figures-proprietes` sans `liste`, 4 propositions) →
     `figures-proprietes.test.ts` et `catalogue-invariants.test.ts`.
   ============================================================ */
import { describe, it, expect } from 'vitest';
import {
	getLessonById,
	getLessonsByCategory,
	itemDepuisExercice,
	type LessonDef,
} from '../src/core/catalog';
import { consignePourNiveau, hasMode } from '../src/core/exercise';
import type { Exercise, GenerateOpts } from '../src/core/exercise';
import { createRenderContext, renderItem } from '../src/core/items';
import { buildPrintableDOM } from '../src/core/lessons';
import { etayagePour } from '../src/core/etayage';
import { texteParle } from '../src/core/tts-text';
import { withSeed } from '../src/core/utils';
import { premierGeste } from './gardes-gestes';

const LECON = 'math-multiples-2-3-5';
const ANCIENNE = 'math-divisibilite-2-5-10';
const N = 1000;
const COCHE: GenerateOpts = { mode: 'coche', level: 'cm1' };

type QcmMulti = Extract<Exercise, { type: 'qcmMulti' }>;
type Liste = NonNullable<QcmMulti['liste']>;
type Cote = 'multiples' | 'diviseur';

/** Une liste tirée, relue : diviseur et formulation lus dans la consigne, nombres lus
    dans les propositions. */
interface Lecture {
	ex: QcmMulti;
	liste: Liste;
	d: number;
	cote: Cote;
	valeurs: number[];
}

/* ---------- Lecture des textes ---------- */

/** Espaces unifiés (`\s` couvre l'insécable et l'espace fine). */
const espaces = (s: string): string => s.replace(/\s+/g, ' ').trim();

/** Forme de comparaison : espaces unifiés, groupes de milliers recollés (« 1 000 » →
    « 1000 »), signes `=`, `×`, `+` entourés d'une espace. */
const aplatir = (s: string): string =>
	espaces(
		espaces(s)
			.replace(/(\d) (?=\d{3}(?!\d))/g, '$1')
			.replace(/\s*([=×+])\s*/g, ' $1 '),
	);

/** Le nombre écrit dans une proposition, ou NaN si ce n'est pas un entier en chiffres. */
function valeur(p: string): number {
	const brut = p.replace(/\s+/g, '');
	return /^\d+$/.test(brut) ? Number(brut) : Number.NaN;
}

/** `n` figure dans le texte comme nombre entier (pas comme morceau de « 120 »). */
const mentionne = (texte: string, n: number): boolean =>
	new RegExp(`(?<!\\d)${n}(?!\\d)`).test(aplatir(texte));

/** Les deux consignes admises par le critère 2 (multiples) et le critère 8 (diviseur). */
function lireConsigne(question: string): { d: number; cote: Cote } | null {
	const q = espaces(question);
	const m = /^Coche les multiples de (\d+)\.$/.exec(q);
	if (m) return { d: Number(m[1]), cote: 'multiples' };
	const v = /^Coche les nombres dont (\d+) est un diviseur\.$/.exec(q);
	if (v) return { d: Number(v[1]), cote: 'diviseur' };
	return null;
}

/* ---------- Accès à la leçon et tirages ---------- */

function lecon(): LessonDef {
	const l = getLessonById(LECON);
	if (!l) throw new Error(`critère 1 : leçon « ${LECON} » absente du catalogue`);
	return l;
}

function tirer(n: number, graine: number, opts: GenerateOpts): Exercise[] {
	const type = lecon().exerciseType;
	return withSeed(graine, () => Array.from({ length: n }, () => type.generate(opts)));
}

function lire(ex: Exercise, ou: string): Lecture {
	if (ex.type !== 'qcmMulti') throw new Error(`${ou} : exercice « ${ex.type} », pas un qcmMulti`);
	if (!ex.liste) throw new Error(`${ou} : qcmMulti sans champ « liste »`);
	const c = lireConsigne(ex.question);
	if (!c) throw new Error(`${ou} : consigne inattendue « ${ex.question} »`);
	return { ex, liste: ex.liste, ...c, valeurs: ex.propositions.map(valeur) };
}

let cache: Lecture[] | null = null;
/** 1 000 listes du mode `coche` au CM1, graine fixe, relues une fois pour tout le fichier. */
function echantillon(): Lecture[] {
	if (!cache) cache = tirer(N, 802, COCHE).map((ex, i) => lire(ex, `liste ${i}`));
	return cache;
}

const estMultiple = (n: number, d: number): boolean => n % d === 0;
const nbMultiples = (L: Lecture): number => L.valeurs.filter((v) => estMultiple(v, L.d)).length;
const decrire = (L: Lecture, i: number): string =>
	`liste ${i} (${L.ex.question} ${L.ex.propositions.join(', ')})`;

/** Rapport d'échec lisible : le nombre de fautes et les dix premières. */
function sansFaute(fautes: string[]): void {
	expect(fautes.length, `${fautes.length} faute(s) :\n${fautes.slice(0, 10).join('\n')}`).toBe(0);
}

/* ============================================================ */

describe('critère 1 : une leçon CM1 distincte de math-divisibilite-2-5-10', () => {
	it('existe, en maths, au CM1 seulement, dans la catégorie de la leçon 2-5-10', () => {
		const l = lecon();
		const ancienne = getLessonById(ANCIENNE);
		expect(ancienne, 'la leçon 2-5-10 doit rester au catalogue').toBeDefined();
		expect(l.id).not.toBe(ANCIENNE);
		expect(l.subject).toBe('math');
		expect(l.levels).toEqual(['cm1']);
		expect(l.category).toBe(ancienne?.category);
		expect(l.label).toBe('Multiples de 2, de 3 et de 5');
	});

	it('listée dans sa catégorie au CM1, absente au CE2, rangée après la leçon 2-5-10', () => {
		const l = lecon();
		const cm1 = getLessonsByCategory(l.category, 'cm1').map((x) => x.id);
		expect(cm1).toContain(LECON);
		expect(cm1).toContain(ANCIENNE);
		expect(cm1.indexOf(LECON)).toBeGreaterThan(cm1.indexOf(ANCIENNE));
		expect(getLessonsByCategory(l.category, 'ce2').map((x) => x.id)).not.toContain(LECON);
	});

	it('déclare le mode « coche »', () => {
		expect(hasMode(lecon().exerciseType, 'coche')).toBe(true);
	});
});

describe('critère 2 : chaque question est une liste de 6 à 8 nombres compris entre 10 et 1 000', () => {
	it('consigne exacte « Coche les multiples de d. » (ou sa forme diviseur), d valant 2, 3 ou 5', () => {
		const fautes: string[] = [];
		tirer(N, 802, COCHE).forEach((ex, i) => {
			if (ex.type !== 'qcmMulti') {
				fautes.push(`tirage ${i} : type ${ex.type}`);
				return;
			}
			if (!ex.liste) fautes.push(`tirage ${i} : pas de champ liste`);
			const c = lireConsigne(ex.question);
			if (!c) fautes.push(`tirage ${i} : consigne « ${ex.question} »`);
			else if (![2, 3, 5].includes(c.d)) fautes.push(`tirage ${i} : diviseur ${c.d}`);
		});
		sansFaute(fautes);
	});

	it('6 à 8 nombres entiers distincts, tous dans [10 ; 1 000], dont un à 2 chiffres et un à 3 chiffres', () => {
		const fautes: string[] = [];
		echantillon().forEach((L, i) => {
			const ou = decrire(L, i);
			if (L.valeurs.length < 6 || L.valeurs.length > 8)
				fautes.push(`${ou} : ${L.valeurs.length} nombres`);
			L.ex.propositions.forEach((p, k) => {
				const v = L.valeurs[k];
				if (!Number.isInteger(v)) fautes.push(`${ou} : « ${p} » n'est pas un entier en chiffres`);
				else if (v < 10 || v > 1000) fautes.push(`${ou} : ${v} hors de [10 ; 1 000]`);
			});
			if (new Set(L.valeurs).size !== L.valeurs.length) fautes.push(`${ou} : nombre en double`);
			if (!L.valeurs.some((v) => v >= 10 && v <= 99))
				fautes.push(`${ou} : aucun nombre à 2 chiffres`);
			if (!L.valeurs.some((v) => v >= 100 && v <= 999))
				fautes.push(`${ou} : aucun nombre à 3 chiffres`);
		});
		sansFaute(fautes);
	});

	it('les nombres à cocher sont EXACTEMENT les multiples du diviseur (divisibilité recalculée ici)', () => {
		const fautes: string[] = [];
		echantillon().forEach((L, i) => {
			const attendues = L.ex.propositions.filter((_, k) => estMultiple(L.valeurs[k], L.d));
			const correctes = [...L.ex.correctes];
			if (new Set(correctes).size !== correctes.length) fautes.push(`${decrire(L, i)} : doublon`);
			if ([...correctes].sort().join('|') !== [...attendues].sort().join('|'))
				fautes.push(
					`${decrire(L, i)} : correctes [${correctes.join(', ')}], multiples de ${L.d} [${attendues.join(', ')}]`,
				);
		});
		sansFaute(fautes);
	});

	it('le mode par défaut (fiche, bilan, impression) pose lui aussi une liste', () => {
		// `genLessonItem` et l'impression génèrent sans mode : « chaque question » doit
		// rester une liste, sinon le papier imprime une autre tâche que l'écran.
		const fautes: string[] = [];
		tirer(200, 21, { level: 'cm1' }).forEach((ex, i) => {
			try {
				lire(ex, `tirage sans mode ${i}`);
			} catch (e) {
				fautes.push(String(e));
			}
		});
		sansFaute(fautes);
	});
});

describe('critère 3 : le nombre de multiples d’une liste varie de zéro à tous', () => {
	it('sur 1 000 listes, chaque compte possible apparaît, aucun ne dépasse 35 %', () => {
		const L = echantillon();
		const tailleMax = Math.max(...L.map((x) => x.valeurs.length));
		const comptes = new Map<number, number>();
		for (const x of L) comptes.set(nbMultiples(x), (comptes.get(nbMultiples(x)) ?? 0) + 1);
		const histo = [...comptes.entries()].sort((a, b) => a[0] - b[0]);
		for (let k = 0; k <= tailleMax; k++) {
			expect(
				comptes.get(k) ?? 0,
				`aucune liste à ${k} multiple(s) — histogramme ${JSON.stringify(histo)}`,
			).toBeGreaterThan(0);
		}
		for (const [k, n] of comptes) {
			expect(n / L.length, `${k} multiple(s) dans ${n} listes sur ${L.length}`).toBeLessThanOrEqual(
				0.35,
			);
		}
	});

	it('« aucun » et « tous » existent pour chaque diviseur', () => {
		for (const d of [2, 3, 5]) {
			const deD = echantillon().filter((x) => x.d === d);
			expect(
				deD.some((x) => nbMultiples(x) === 0),
				`d = ${d} : jamais de liste sans multiple`,
			).toBe(true);
			expect(
				deD.some((x) => nbMultiples(x) === x.valeurs.length),
				`d = ${d} : jamais de liste toute en multiples`,
			).toBe(true);
		}
	});
});

describe('critère 4 : le diviseur 3 occupe 40 à 60 % des listes', () => {
	it('sur 1 000 listes : 3 entre 40 % et 60 %, 2 et 5 se partagent le reste', () => {
		const L = echantillon();
		const part = (d: number): number => L.filter((x) => x.d === d).length / L.length;
		expect(part(3)).toBeGreaterThanOrEqual(0.4);
		expect(part(3)).toBeLessThanOrEqual(0.6);
		// « Se partagent » : chacun présent pour de bon (lecture du testeur : au moins 5 %).
		expect(part(2), 'diviseur 2 quasi absent').toBeGreaterThanOrEqual(0.05);
		expect(part(5), 'diviseur 5 quasi absent').toBeGreaterThanOrEqual(0.05);
		expect(part(2) + part(3) + part(5)).toBeCloseTo(1, 10);
	});
});

describe('critère 5 : toute liste mêlée porte le piège de son diviseur', () => {
	const piege: Record<number, (v: number, d: number) => boolean> = {
		// Le dernier chiffre trompe : un non-multiple fini par 3, 6 ou 9, ou un multiple
		// fini par un autre chiffre.
		3: (v, d) => (estMultiple(v, d) ? ![3, 6, 9].includes(v % 10) : [3, 6, 9].includes(v % 10)),
		// Fini par 5 : « impair », donc pas multiple de 2, malgré le 5 « rond ».
		2: (v) => v % 10 === 5,
		// Pair mais pas multiple de 5.
		5: (v) => v % 2 === 0 && v % 5 !== 0,
	};

	it('sur 1 000 listes, aucune liste mêlée sans son piège', () => {
		const fautes: string[] = [];
		const meleesParD = new Map<number, number>();
		echantillon().forEach((L, i) => {
			const m = nbMultiples(L);
			if (m === 0 || m === L.valeurs.length) return;
			meleesParD.set(L.d, (meleesParD.get(L.d) ?? 0) + 1);
			if (!L.valeurs.some((v) => piege[L.d](v, L.d)))
				fautes.push(`${decrire(L, i)} : pas de piège`);
		});
		// Plancher : l'assertion porte sur de vraies listes mêlées de chaque diviseur.
		for (const d of [2, 3, 5]) {
			expect(
				meleesParD.get(d) ?? 0,
				`trop peu de listes mêlées pour d = ${d}`,
			).toBeGreaterThanOrEqual(20);
		}
		sansFaute(fautes);
	});
});

/* Annonce d'un nombre de réponses : un compte en lettres, ou un nombre suivi de ce qu'on
   compte (« 3 multiples », « 2 nombres »). « un seul » de la ligne fixe n'en est pas un. */
const COMPTE_EN_LETTRES = /(?<!\p{L})(deux|trois|quatre|cinq|six|sept|huit)(?!\p{L})/iu;
const COMPTE_CHIFFRE = /(?<!\d)\d+\s+(multiples?|nombres?|réponses?|cases?|bonnes?)(?!\p{L})/iu;
const annonceUnCompte = (t: string): boolean =>
	COMPTE_EN_LETTRES.test(t) || COMPTE_CHIFFRE.test(espaces(t));
const nombresDe = (t: string): number[] =>
	[...aplatir(t).matchAll(/\d+/g)].map((m) => Number(m[0]));

describe('critère 6 : rien n’annonce combien de multiples attendre', () => {
	it('consigne de leçon : ni compte en lettres, ni nombre de réponses', () => {
		const consigne = consignePourNiveau(lecon().exerciseType, 'cm1') ?? '';
		expect(annonceUnCompte(consigne), consigne).toBe(false);
		for (const n of nombresDe(consigne)) expect([2, 3, 5], consigne).toContain(n);
	});

	it('sur 1 000 listes : consigne, texte lu et consigne papier ne citent que le diviseur', () => {
		const fautes: string[] = [];
		echantillon().forEach((L, i) => {
			const ou = decrire(L, i);
			for (const t of [L.ex.question, L.liste.consignePapier]) {
				if (annonceUnCompte(t)) fautes.push(`${ou} : « ${t} » annonce un compte`);
				const autres = nombresDe(t).filter((n) => n !== L.d);
				if (autres.length) fautes.push(`${ou} : « ${t} » cite ${autres.join(', ')}`);
			}
			// Le texte lu peut énumérer les nombres de la liste, jamais leur compte.
			if (L.ex.parle && annonceUnCompte(L.ex.parle)) fautes.push(`${ou} : parle « ${L.ex.parle} »`);
		});
		sansFaute(fautes);
	});
});

describe('critère 7 : chaque nombre porte sa preuve par la multiplication ou la division', () => {
	it('une justification par nombre, alignée sur la liste', () => {
		const fautes: string[] = [];
		echantillon().forEach((L, i) => {
			if (L.liste.justifications.length !== L.ex.propositions.length)
				fautes.push(`${decrire(L, i)} : ${L.liste.justifications.length} justifications`);
		});
		sansFaute(fautes);
	});

	it('multiple : « n = d × q » sans reste ; non-multiple : « n = d × q + r » et « Il reste r »', () => {
		const fautes: string[] = [];
		echantillon().forEach((L, i) => {
			L.valeurs.forEach((n, k) => {
				const j = aplatir(L.liste.justifications[k] ?? '');
				const ou = `${decrire(L, i)}, ${n} : « ${j} »`;
				const d = L.d;
				const q = Math.floor(n / d);
				const r = n % d;
				if (r === 0) {
					if (!new RegExp(`(?<!\\d)${n} = ${d} × ${q}(?!\\d)(?! \\+)`).test(j))
						fautes.push(`${ou} : attendu « ${n} = ${d} × ${q} » sans reste`);
					if (/Il reste/i.test(j)) fautes.push(`${ou} : un reste annoncé pour un multiple`);
					if (/(?<!\p{L})pas(?!\p{L})/u.test(j)) fautes.push(`${ou} : négation pour un multiple`);
				} else {
					if (!new RegExp(`(?<!\\d)${n} = ${d} × ${q} \\+ ${r}(?!\\d)`).test(j))
						fautes.push(`${ou} : attendu « ${n} = ${d} × ${q} + ${r} »`);
					if (!new RegExp(`Il reste ${r}(?!\\d)`).test(j))
						fautes.push(`${ou} : attendu « Il reste ${r} »`);
					if (!/(?<!\p{L})pas(?!\p{L})/u.test(j)) fautes.push(`${ou} : non-multiple non nié`);
				}
				// La justification parle la langue de la consigne.
				const mot = L.cote === 'diviseur' ? /diviseur/ : /multiple/;
				if (!mot.test(j))
					fautes.push(`${ou} : ne dit pas « ${L.cote === 'diviseur' ? 'diviseur' : 'multiple'} »`);
			});
		});
		sansFaute(fautes);
	});

	it('dernier chiffre : rappelé pour 2 et pour 5, jamais pour 3', () => {
		const fautes: string[] = [];
		echantillon().forEach((L, i) => {
			L.valeurs.forEach((n, k) => {
				const j = aplatir(L.liste.justifications[k] ?? '');
				const ou = `${decrire(L, i)}, ${n} : « ${j} »`;
				const u = n % 10;
				if (L.d === 3) {
					if (/finit/i.test(j)) fautes.push(`${ou} : le dernier chiffre invoqué pour 3`);
					return;
				}
				if (!/finit/i.test(j)) fautes.push(`${ou} : dernier chiffre non rappelé`);
				for (const m of j.matchAll(/finit par (\d)/g)) {
					if (Number(m[1]) !== u) fautes.push(`${ou} : dit « finit par ${m[1]} », finit par ${u}`);
				}
				if (L.d === 2) {
					const impair = /(?<!\p{L})impair(?!\p{L})/u.test(j);
					const pair = /(?<!\p{L})pair(?!\p{L})/u.test(j);
					if (estMultiple(n, 2) && (!pair || impair)) fautes.push(`${ou} : parité fausse`);
					if (!estMultiple(n, 2) && !impair) fautes.push(`${ou} : « impair » absent`);
				}
			});
		});
		sansFaute(fautes);
	});

	it('bravo et corrigé papier nomment exactement les multiples, ou « aucun »', () => {
		const fautes: string[] = [];
		echantillon().forEach((L, i) => {
			const multiples = L.valeurs.filter((v) => estMultiple(v, L.d)).sort((a, b) => a - b);
			for (const [nom, t] of [
				['bravo', L.liste.bravo],
				['corrigePapier', L.liste.corrigePapier],
			] as const) {
				const cites = nombresDe(t)
					.filter((n) => n >= 10)
					.sort((a, b) => a - b);
				if (cites.join(',') !== multiples.join(','))
					fautes.push(`${decrire(L, i)} : ${nom} « ${t} » cite [${cites.join(', ')}]`);
				if (multiples.length === 0 && !/aucun/i.test(t))
					fautes.push(`${decrire(L, i)} : ${nom} « ${t} » sans « aucun »`);
			}
		});
		sansFaute(fautes);
	});
});

describe('critère 8 : environ 20 % des listes formulées côté diviseur', () => {
	it('sur 1 000 listes, la formulation « dont d est un diviseur » est présente et entre 10 % et 30 %', () => {
		const L = echantillon();
		const part = L.filter((x) => x.cote === 'diviseur').length / L.length;
		expect(part).toBeGreaterThanOrEqual(0.1);
		expect(part).toBeLessThanOrEqual(0.3);
	});
});

/* ---------- Critère 10 : papier ---------- */

/** Texte imprimé : les nœuds texte joints par une espace (deux nombres dans deux `span`
    voisins ne se collent pas en un seul), puis espaces unifiés. */
function texteDe(balisage: string): string {
	const div = document.createElement('div');
	div.innerHTML = balisage;
	const morceaux: string[] = [];
	const parcourir = (n: Node): void => {
		if (n.nodeType === Node.TEXT_NODE) morceaux.push(n.textContent ?? '');
		n.childNodes.forEach(parcourir);
	};
	parcourir(div);
	return espaces(morceaux.join(' '));
}
/** Inclusion insensible au découpage en balises et aux espaces. */
const contientTexte = (texte: string, extrait: string): boolean =>
	texte.replace(/\s+/g, '').includes(extrait.replace(/\s+/g, ''));
/** « Coche », « valide » : gestes d'écran pour une liste (le papier n'a ni case dessinée
    ni bouton). Frontière de LETTRE (accents compris), pas `\b`. */
const COCHER = /(?<!\p{L})coch/iu;
const VALIDER = /(?<!\p{L})valid/iu;

describe('critère 10 : la fiche imprimée se remplit sur papier, le corrigé liste les multiples', () => {
	it('feuille d’une liste : consigne papier « Entoure », diviseur et TOUS les nombres, aucun geste d’écran', () => {
		const fautes: string[] = [];
		tirer(40, 1010, { level: 'cm1' }).forEach((ex, i) => {
			const L = lire(ex, `tirage ${i}`);
			const item = itemDepuisExercice(lecon(), ex);
			const feuille = texteDe(renderItem(item, createRenderContext({ printMode: true })).balisage);
			const ou = `${decrire(L, i)} — feuille « ${feuille} »`;
			const consigne = espaces(L.liste.consignePapier);
			if (!/^Entoure /.test(consigne)) fautes.push(`${ou} : consigne papier « ${consigne} »`);
			if (!mentionne(consigne, L.d)) fautes.push(`${ou} : la consigne papier ne nomme pas ${L.d}`);
			if (!contientTexte(feuille, consigne)) fautes.push(`${ou} : consigne papier absente`);
			for (const n of L.valeurs) if (!mentionne(feuille, n)) fautes.push(`${ou} : ${n} absent`);
			if (COCHER.test(feuille) || VALIDER.test(feuille))
				fautes.push(`${ou} : coche/valide sur papier`);
			const geste = premierGeste(feuille);
			if (geste) fautes.push(`${ou} : geste d'écran « ${geste} »`);
		});
		sansFaute(fautes);
	});

	it('corrigé d’une liste : il écrit le corrigé papier de LA liste', () => {
		const fautes: string[] = [];
		tirer(40, 1011, { level: 'cm1' }).forEach((ex, i) => {
			const L = lire(ex, `tirage ${i}`);
			const item = itemDepuisExercice(lecon(), ex);
			const corrige = texteDe(
				renderItem(item, createRenderContext({ printMode: true, corrigeMode: true })).balisage,
			);
			if (!contientTexte(corrige, L.liste.corrigePapier))
				fautes.push(`${decrire(L, i)} : corrigé « ${corrige} »`);
		});
		sansFaute(fautes);
	});

	it('document réel (fiche et bilan, avec corrigé) : « Entoure » sur la feuille, ni « Coche » ni « valide » nulle part', () => {
		// Le vrai pipeline d'impression : la consigne de FICHE vient du type d'exercice, et un
		// bilan coiffe d'office un QCM d'un « Coche la bonne réponse. ». Ni l'une ni l'autre ne
		// doit parler de cocher ou de valider une liste qu'on entoure.
		const fautes: string[] = [];
		for (const kind of ['fiches', 'bilan'] as const) {
			for (const graine of [1, 2, 3]) {
				const balisage = withSeed(graine, () =>
					buildPrintableDOM({
						title: 'Multiples',
						lessonIds: [LECON],
						kind,
						nbQ: 3,
						corrige: true,
						level: 'cm1',
					}),
				).balisage;
				const coupe = balisage.indexOf('cover-corrige');
				const feuille = texteDe(coupe < 0 ? balisage : balisage.slice(0, coupe));
				const tout = texteDe(balisage);
				const ou = `${kind}, graine ${graine}`;
				if (coupe < 0) fautes.push(`${ou} : pas de corrigé`);
				if (!/(?<!\p{L})Entoure(?!\p{L})/u.test(feuille)) fautes.push(`${ou} : pas de « Entoure »`);
				if (COCHER.test(tout)) fautes.push(`${ou} : « ${COCHER.exec(tout)?.[0]}… » imprimé`);
				if (VALIDER.test(tout)) fautes.push(`${ou} : « ${VALIDER.exec(tout)?.[0]}… » imprimé`);
				if (/Vrai ou faux/i.test(tout)) fautes.push(`${ou} : repli « Vrai ou faux » imprimé`);
			}
		}
		sansFaute(fautes);
	});

	it('même graine, même liste : la feuille et son corrigé portent les mêmes nombres', () => {
		// Le corrigé imprimé rejoue la génération sous la même graine (`withSeed`) : un
		// tirage qui échapperait à la source d'aléa du projet décalerait le corrigé.
		const a = tirer(20, 77, { level: 'cm1' });
		const b = tirer(20, 77, { level: 'cm1' });
		expect(b).toEqual(a);
		expect(new Set(a.map((ex) => JSON.stringify(ex))).size, 'générateur figé').toBeGreaterThan(1);
	});
});

/* ---------- Critère 12 : jamais la somme des chiffres ---------- */

const MOT_SOMME = /(?<!\p{L})(sommes?|additionn\p{L}*|ajout\p{L}*|total)(?!\p{L})/iu;
const MOT_CHIFFRE = /(?<!\p{L})chiffres?(?!\p{L})/iu;

/** Ce qui invoque la somme des chiffres, ou null. Deux façons de le faire : le dire (une
    phrase qui parle de somme, d'addition ou de total ET de chiffres), ou le poser (« 8 + 7 »
    écrit à côté de 87). « Une somme de multiples de 3 » (décomposition, procédure admise
    par l'issue) n'est pas visée : elle ne parle pas des chiffres. */
function invoqueSommeDesChiffres(texte: string): string | null {
	for (const phrase of espaces(texte).split(/(?<=[.!?])\s+/)) {
		if (MOT_SOMME.test(phrase) && MOT_CHIFFRE.test(phrase)) return phrase;
	}
	const plat = aplatir(texte);
	for (const m of plat.matchAll(/(?<!\d)\d{2,}(?!\d)/g)) {
		// Chiffres pris comme nombres ENTIERS : « 22 + 2 » (un quotient plus un reste) ne
		// contient pas « 2 + 2 ».
		const addition = new RegExp(`(?<!\\d)${[...m[0]].join(' \\+ ')}(?!\\d)`);
		if (addition.test(plat)) return `${m[0]} et « ${[...m[0]].join(' + ')} »`;
	}
	return null;
}

/** Toutes les chaînes d'une valeur (objets et tableaux parcourus, fonctions ignorées). */
function chaines(v: unknown, out: string[] = [], vus = new Set<unknown>()): string[] {
	if (typeof v === 'string') out.push(v);
	else if (Array.isArray(v)) v.forEach((x) => chaines(x, out, vus));
	else if (v !== null && typeof v === 'object' && !vus.has(v)) {
		vus.add(v);
		Object.values(v).forEach((x) => chaines(x, out, vus));
	}
	return out;
}

describe('critère 12 : aucun texte de la leçon n’invoque la somme des chiffres', () => {
	it('le détecteur attrape la règle, dite ou posée, et laisse passer la décomposition', () => {
		expect(invoqueSommeDesChiffres('La somme des chiffres de 87 est 15.')).not.toBeNull();
		expect(invoqueSommeDesChiffres('Additionne ses chiffres : 8 et 7.')).not.toBeNull();
		expect(
			invoqueSommeDesChiffres('87 : 8 + 7 = 15, et 15 est dans la table de 3.'),
		).not.toBeNull();
		expect(invoqueSommeDesChiffres('Pour 1 000, 1 + 0 + 0 + 0 = 1.')).not.toBeNull();
		// Témoins qui ne doivent PAS être signalés (textes de l'avis pédagogue).
		expect(
			invoqueSommeDesChiffres(
				"Pour 3, découpe le nombre avec les tables. Si tu peux l'écrire comme une somme de multiples de 3, c'est un multiple de 3. Exemple : 87 = 60 + 27. 60 et 27 sont des multiples de 3, donc 87 aussi.",
			),
		).toBeNull();
		expect(invoqueSommeDesChiffres('Par 3 : le dernier chiffre ne suffit pas.')).toBeNull();
		expect(
			invoqueSommeDesChiffres(
				"Coché à tort : 52 n'est pas un multiple de 3, car 52 = 3 × 17 + 1. Il reste 1.",
			),
		).toBeNull();
		expect(
			invoqueSommeDesChiffres('Bravo, la liste est juste : les multiples de 3 sont 12, 39 et 51.'),
		).toBeNull();
		// Un quotient suivi de son reste n'est pas une addition de chiffres.
		expect(
			invoqueSommeDesChiffres("68 n'est pas un multiple de 3, car 68 = 3 × 22 + 2. Il reste 2."),
		).toBeNull();
	});

	it('textes de la leçon : libellé, consigne, modes, étayage, mots-clés', () => {
		const l = lecon();
		expect(l.etayage?.length ?? 0, 'pas d’étayage à relire').toBeGreaterThan(0);
		const textes = [...chaines(l), consignePourNiveau(l.exerciseType, 'cm1') ?? ''];
		const fautes = textes.flatMap((t) => {
			const f = invoqueSommeDesChiffres(t);
			return f ? [`« ${t} » — ${f}`] : [];
		});
		sansFaute(fautes);
	});

	it('sur 1 000 listes : consignes, texte lu, justifications, bravo, papier', () => {
		const fautes: string[] = [];
		echantillon().forEach((L, i) => {
			for (const t of chaines(L.ex)) {
				const f = invoqueSommeDesChiffres(t);
				if (f) fautes.push(`${decrire(L, i)} : « ${t} » — ${f}`);
			}
		});
		sansFaute(fautes);
	});
});

/* ---------- Texte DICTÉ : un signe d'opération se dit en mots ---------- */

/* Ce que la synthèse vocale reçoit passe par `texteParle` (le panneau d'étayage, la consigne
   lue, le texte `parle`). Un signe que `texteParle` ne convertit pas (collé à ses nombres,
   « 87=60+27 ») est lu « égal » par un moteur, rien du tout par un autre : l'enfant qui
   écoute parce qu'il lit mal n'entendrait pas l'exemple. */
const SIGNES_DITS: [signe: string, mot: string][] = [
	['×', 'fois'],
	['=', 'égale'],
	['+', 'plus'],
];
const occurrences = (texte: string, signe: string): number => texte.split(signe).length - 1;
const motsDits = (texte: string, mot: string): number =>
	[...texte.matchAll(new RegExp(`(?<!\\p{L})${mot}(?!\\p{L})`, 'gu'))].length;

/** Fautes de lecture à voix haute d'un texte écrit : un signe qui reste tel quel, ou qui ne
    devient pas son mot. */
function fautesDictee(ecrit: string): string[] {
	const dit = texteParle(ecrit);
	const fautes: string[] = [];
	for (const [signe, mot] of SIGNES_DITS) {
		const n = occurrences(ecrit, signe);
		if (!n) continue;
		if (dit.includes(signe)) fautes.push(`« ${signe} » dicté tel quel : « ${dit} »`);
		else if (motsDits(dit, mot) - motsDits(ecrit, mot) < n)
			fautes.push(`« ${signe} » non dit « ${mot} » : « ${dit} »`);
	}
	return fautes;
}

describe('texte dicté : « × », « = » et « + » se disent « fois », « égale », « plus »', () => {
	it('le détecteur attrape un signe collé et laisse passer un signe espacé', () => {
		expect(fautesDictee('87 = 60 + 27. 39 = 3 × 13.')).toEqual([]);
		expect(fautesDictee('87=60+27')).toHaveLength(2);
		expect(fautesDictee('3×13')).toHaveLength(1);
	});

	it('panneau d’étayage, lu en entier (titre, règle, étapes), dans chaque mode', () => {
		const l = lecon();
		const fautes: string[] = [];
		for (const mode of [undefined, 'coche']) {
			const c = etayagePour(l, 'cm1', mode);
			if (!c) {
				fautes.push(`mode ${mode ?? '-'} : pas d'étayage`);
				continue;
			}
			// Le panneau dicte le titre, puis la règle et les étapes à la suite.
			const ecrit = [c.titre, c.regle ?? '', ...(c.etapes ?? [])].join(' ');
			for (const f of fautesDictee(ecrit)) fautes.push(`mode ${mode ?? '-'} : ${f}`);
		}
		sansFaute(fautes);
	});

	it('consignes et texte lu des 1 000 listes, questions et consignes du repli', () => {
		const l = lecon();
		const repli = l.exerciseType.repliListe;
		const fautes: string[] = [];
		const fixes = [
			consignePourNiveau(l.exerciseType, 'cm1') ?? '',
			repli?.consigneEcran ?? '',
			repli?.consigneFicheImprimee ?? '',
		];
		for (const t of fixes) for (const f of fautesDictee(t)) fautes.push(`« ${t} » : ${f}`);
		echantillon().forEach((L, i) => {
			const lus = [L.ex.parle ?? L.ex.question, itemDepuisExercice(l, L.ex).text];
			for (const t of lus) for (const f of fautesDictee(t)) fautes.push(`${decrire(L, i)} : ${f}`);
		});
		sansFaute(fautes);
	});
});

/* ---------- Règle #490 : l'étayage ne donne la réponse d'aucune liste ---------- */

describe('règle #490 : aucun nombre cité dans l’étayage ne sort dans une liste tirée', () => {
	/* Un nombre que le panneau tranche (« 12 est un multiple de 3, 13 non ») est une réponse
	   donnée d'avance s'il sort dans une liste. Les nombres sont LUS dans le texte réel de
	   chaque entrée d'étayage de la leçon (titre, règle, étapes), entiers ≥ 10 (une liste
	   n'a rien en dessous) : le test suit le panneau si son texte change. */
	function nombresDeLEtayage(): { texte: string; nombres: Set<number> } {
		const texte = (lecon().etayage ?? [])
			.map(({ contenu: c }) => [c.titre, c.regle ?? '', ...(c.etapes ?? [])].join(' '))
			.join(' ');
		const nombres = new Set(
			[...aplatir(texte).matchAll(/(?<!\d)\d+(?!\d)/g)]
				.map((m) => Number(m[0]))
				.filter((n) => n >= 10),
		);
		return { texte, nombres };
	}

	it('sur 1 000 listes (trois diviseurs, deux formulations), aucun nombre de l’étayage', () => {
		const { texte, nombres } = nombresDeLEtayage();
		expect(texte.trim(), 'précondition : la leçon a un panneau d’étayage').not.toBe('');
		const L = echantillon();
		// Précondition : l'échantillon couvre ce que le critère vise.
		expect(new Set(L.map((x) => x.d))).toEqual(new Set([2, 3, 5]));
		expect(new Set(L.map((x) => x.cote))).toEqual(new Set(['multiples', 'diviseur']));
		const fautes: string[] = [];
		L.forEach((x, i) => {
			const cites = x.valeurs.filter((v) => nombres.has(v));
			if (cites.length) fautes.push(`${decrire(x, i)} : ${cites.join(', ')} cité(s) par l’étayage`);
		});
		sansFaute(fautes);
	});
});
