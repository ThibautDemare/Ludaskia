/* ============================================================
   #798 — mots d'une liste de dictée absents du dictionnaire
   (`src/core/orthographe/dictionnaire.ts`).
   ------------------------------------------------------------
   Tests écrits AVANT l'implémentation, depuis les critères gelés de l'issue et le contrat
   écrit dans les commentaires du module. Deux familles :
   - un `consulter` FACTICE injecté, à comparaison exacte : la mécanique (découpe,
     recoupage, majuscule, échec de consultation), sans dépendre des données ;
   - le VRAI lexique Grammalecte (paramètre par défaut) : les exemples des critères.

   Formes du vrai lexique relevées avec `appartenance` avant d'écrire :
   - absentes telles quelles : « ecole », « coeur », « l'école », « dis-moi », « Ecole »,
     « Loana » ;
   - connues : « école », « cœur », « l' », « dis », « moi », « parce », « ognon »,
     « aujourd’hui ».
   « Tim », « Loire » et « Éric » sont CONNUS du vrai lexique : sur eux, le critère 5 ne
   prouve rien. Il se teste donc au factice, et sur « Ecole » / « Loana » au vrai.
   ============================================================ */
import { describe, expect, it } from 'vitest';
import {
	annonceIntrouvables,
	motsHorsDictionnaire,
	motsAVerifier,
	texteNote,
	type Consulter,
} from '../src/core/orthographe/dictionnaire';
import { ORTHO_PREDEF } from '../src/data/francais/orthographe';

/** Dictionnaire factice : connaît exactement `connus` (aucune normalisation, pour que
    l'appelant doive passer la forme cherchée), rend `inconnu` ou rejette sur demande, et
    note chaque consultation. */
function dico(
	connus: readonly string[],
	panne: { inconnus?: readonly string[]; rejetes?: readonly string[] } = {},
): { consulter: Consulter; appels: string[] } {
	const appels: string[] = [];
	const consulter: Consulter = (mot) => {
		appels.push(mot);
		if (panne.rejetes?.includes(mot)) return Promise.reject(new Error('hors ligne'));
		if (panne.inconnus?.includes(mot)) return Promise.resolve('inconnu');
		return Promise.resolve(connus.includes(mot) ? 'connu' : 'absent');
	};
	return { consulter, appels };
}

/* ---------- motsAVerifier : quels mots chercher ---------- */

describe('motsAVerifier — les mots d’une saisie à chercher', () => {
	it('critère 4 : découpe sur les espaces, dans l’ordre de la saisie', () => {
		expect(motsAVerifier('tout à coup')).toEqual(['tout', 'à', 'coup']);
		expect(motsAVerifier('  tout   à\tcoup  ')).toEqual(['tout', 'à', 'coup']);
	});

	// Un mot collé depuis un traitement de texte peut porter une espace insécable : non
	// découpée, « tout à coup » deviendrait un seul jeton inconnu, donc une fausse note.
	it('critère 4 : une espace insécable sépare aussi les mots', () => {
		expect(motsAVerifier('tout\u00a0à\u00a0coup')).toEqual(['tout', 'à', 'coup']);
	});

	// « ecole, » doit être noté comme « ecole » ; la ponctuation ne doit pas, à l'inverse,
	// rendre absent un mot juste.
	it('critère 1 : retire la ponctuation de bord, garde apostrophes et traits d’union internes', () => {
		const cas: [saisie: string, attendu: string[]][] = [
			['ecole,', ['ecole']],
			['ecole.', ['ecole']],
			['(ecole)', ['ecole']],
			['«ecole»', ['ecole']],
			['"ecole"', ['ecole']],
			['ecole?!', ['ecole']],
			["c'est-à-dire,", ["c'est-à-dire"]],
			["l'école.", ["l'école"]],
			['(dis-moi)', ['dis-moi']],
		];
		for (const [saisie, attendu] of cas) expect(motsAVerifier(saisie), saisie).toEqual(attendu);
	});

	// Un nombre ou un symbole n'est pas un mot mal orthographié : il ne doit pas déclencher
	// de note.
	it('critère 3 : écarte un jeton sans lettre (nombre, symbole)', () => {
		for (const saisie of ['12', '!', '3,5', '\u2014', '?!', '12 !'])
			expect(motsAVerifier(saisie), saisie).toEqual([]);
		expect(motsAVerifier('12 ecoles !')).toEqual(['ecoles']);
	});

	it('critère 5 : écarte un mot à majuscule initiale, supposé nom propre', () => {
		expect(motsAVerifier('Tim')).toEqual([]);
		expect(motsAVerifier('la Loire')).toEqual(['la']);
		// Majuscule accentuée : un test `[A-Z]` la laisserait passer.
		expect(motsAVerifier('Éric')).toEqual([]);
		expect(motsAVerifier('Ecole')).toEqual([]);
		// La ponctuation de bord est retirée AVANT de regarder l'initiale.
		expect(motsAVerifier('(Tim)')).toEqual([]);
		expect(motsAVerifier('«Tim» court')).toEqual(['court']);
	});

	it('sans doublon, chaque mot à la place de sa première occurrence', () => {
		expect(motsAVerifier('ecole coeur ecole')).toEqual(['ecole', 'coeur']);
		// Deux graphies de la même forme cherchée ne font qu'un mot.
		expect(motsAVerifier("aujourd\u2019hui aujourd'hui")).toEqual(["aujourd'hui"]);
	});

	it('saisie vide ou blanche : rien à chercher', () => {
		for (const saisie of ['', '   ', '\t\n', '\u00a0'])
			expect(motsAVerifier(saisie), JSON.stringify(saisie)).toEqual([]);
	});

	it('critère 2 : rend la forme cherchée (apostrophe droite, NFC)', () => {
		expect(motsAVerifier('aujourd\u2019hui')).toEqual(["aujourd'hui"]);
		expect(motsAVerifier('l\u2019ecole')).toEqual(["l'ecole"]);
		// « e » + accent combinant devient « é » précomposé.
		expect(motsAVerifier('e\u0301cole')).toEqual(['\u00e9cole']);
	});
});

/* ---------- motsHorsDictionnaire : mécanique, dictionnaire factice ---------- */

describe('motsHorsDictionnaire — mécanique (dictionnaire factice)', () => {
	it('critère 1 : rend les mots inconnus du dictionnaire, dans l’ordre de la saisie', async () => {
		const { consulter } = dico(['vertes']);
		expect(await motsHorsDictionnaire('coeur vertes ecole', consulter)).toEqual(['coeur', 'ecole']);
	});

	it('critère 4 : vérifie mot par mot et ne nomme que le mot fautif', async () => {
		// Le factice ne connaît PAS « tout à coup » en bloc : seulement ses trois mots.
		const { consulter } = dico(['tout', 'à', 'coup']);
		expect(await motsHorsDictionnaire('tout à coup', consulter)).toEqual([]);
		expect(await motsHorsDictionnaire('tout à coupp', consulter)).toEqual(['coupp']);
	});

	it('recoupe après une élision : « l’école » est connu si « l’ » et « école » le sont', async () => {
		const { consulter } = dico(["l'", 'école']);
		expect(await motsHorsDictionnaire("l'école", consulter)).toEqual([]);
		// Le mot est rendu entier, sous sa forme cherchée.
		expect(await motsHorsDictionnaire("l'ecole", consulter)).toEqual(["l'ecole"]);
	});

	it('recoupe sur les traits d’union : « dis-moi » est connu si « dis » et « moi » le sont', async () => {
		const { consulter } = dico(['dis', 'moi']);
		expect(await motsHorsDictionnaire('dis-moi', consulter)).toEqual([]);
		expect(await motsHorsDictionnaire('dis-moa', consulter)).toEqual(['dis-moa']);
	});

	// Garde contre un recoupage systématique : « c' » et « à » inconnus du factice ne
	// doivent pas rendre absent un mot que le dictionnaire connaît en entier.
	it('critère 3 : un mot connu tel quel n’est pas recoupé', async () => {
		const { consulter } = dico(["c'est-à-dire"]);
		expect(await motsHorsDictionnaire("c'est-à-dire", consulter)).toEqual([]);
	});

	it('critère 2 : le mot absent est rendu sous sa forme cherchée', async () => {
		const { consulter } = dico([]);
		expect(await motsHorsDictionnaire('l\u2019ecole', consulter)).toEqual(["l'ecole"]);
		expect(await motsHorsDictionnaire('e\u0301colle', consulter)).toEqual(['\u00e9colle']);
	});

	it('critère 5 : un mot à majuscule initiale n’est ni cherché ni rendu absent', async () => {
		const { consulter, appels } = dico(['la']);
		expect(await motsHorsDictionnaire('la Loire', consulter)).toEqual([]);
		expect(await motsHorsDictionnaire('Tim', consulter)).toEqual([]);
		expect(appels).not.toContain('Loire');
		expect(appels).not.toContain('Tim');
	});

	it('critère 11 : rien à vérifier, le dictionnaire n’est pas consulté', async () => {
		const { consulter, appels } = dico([]);
		for (const saisie of ['', '   ', '12 !', 'Tim'])
			expect(await motsHorsDictionnaire(saisie, consulter), JSON.stringify(saisie)).toEqual([]);
		expect(appels).toEqual([]);
	});

	it('un mot répété n’est rendu qu’une fois', async () => {
		const { consulter } = dico([]);
		expect(await motsHorsDictionnaire('ecole ecole', consulter)).toEqual(['ecole']);
	});
});

/* ---------- motsHorsDictionnaire : dictionnaire indisponible (critère 12) ---------- */

describe('motsHorsDictionnaire — critère 12 : le dictionnaire ne répond pas, on ne conclut rien', () => {
	it('un seul mot `inconnu` suffit : null, ni liste partielle ni « tout est juste »', async () => {
		// « coeur » est absent, « ecole » inconnu : rendre ['coeur'] serait une conclusion.
		const a = dico(['vertes'], { inconnus: ['ecole'] });
		expect(await motsHorsDictionnaire('vertes ecole coeur', a.consulter)).toBeNull();
		// Tout connu sauf un inconnu : [] dirait « tout est juste », ce qu'on ignore.
		const b = dico(['tout', 'à'], { inconnus: ['coup'] });
		expect(await motsHorsDictionnaire('tout à coup', b.consulter)).toBeNull();
	});

	it('`inconnu` pendant un recoupage : null, jamais rendu absent', async () => {
		const { consulter } = dico(["l'"], { inconnus: ['école'] });
		expect(await motsHorsDictionnaire("l'école", consulter)).toBeNull();
	});

	it('une consultation qui rejette : null, et motsHorsDictionnaire ne rejette pas', async () => {
		const { consulter } = dico(['vertes'], { rejetes: ['ecole'] });
		await expect(motsHorsDictionnaire('vertes ecole', consulter)).resolves.toBeNull();
	});

	// « Ne rejette jamais » : même un `consulter` qui lève avant de rendre sa promesse.
	it('une consultation qui lève sans promesse : null, et motsHorsDictionnaire ne rejette pas', async () => {
		const leve: Consulter = () => {
			throw new Error('panne');
		};
		await expect(motsHorsDictionnaire('ecole', leve)).resolves.toBeNull();
	});
});

/* ---------- motsHorsDictionnaire : vrai lexique (exemples des critères) ---------- */

describe('motsHorsDictionnaire — vrai lexique Grammalecte', () => {
	it('critère 1 : « ecole » est absent', async () => {
		expect(await motsHorsDictionnaire('ecole')).toEqual(['ecole']);
	});

	it('critère 2 : comparaison exacte, « coeur » est absent', async () => {
		expect(await motsHorsDictionnaire('coeur')).toEqual(['coeur']);
	});

	it('critère 2 : les deux apostrophes et les accents décomposés comptent pour la même forme', async () => {
		expect(await motsHorsDictionnaire("aujourd'hui")).toEqual([]);
		expect(await motsHorsDictionnaire('aujourd\u2019hui')).toEqual([]);
		expect(await motsHorsDictionnaire('e\u0301cole')).toEqual([]);
	});

	it.each(['mangeait', 'vertes', 'parce', 'oignon', 'ognon'])(
		'critère 3 : « %s » est connu',
		async (mot) => {
			expect(await motsHorsDictionnaire(mot)).toEqual([]);
		},
	);

	it('critère 4 : « tout à coup » est connu, mot par mot', async () => {
		expect(await motsHorsDictionnaire('tout à coup')).toEqual([]);
	});

	// Absents tels quels du lexique : seul le recoupage les sauve.
	it('recoupements : « l’école » et « dis-moi » sont connus, « l’ecole » est absent', async () => {
		expect(await motsHorsDictionnaire("l'école")).toEqual([]);
		expect(await motsHorsDictionnaire('dis-moi')).toEqual([]);
		expect(await motsHorsDictionnaire("l'ecole")).toEqual(["l'ecole"]);
	});

	// Absents tels quels du lexique : seul le filtre de majuscule les écarte.
	it('critère 5 : « Ecole » et « Loana » ne produisent pas de note', async () => {
		expect(await motsHorsDictionnaire('Ecole')).toEqual([]);
		expect(await motsHorsDictionnaire('Loana')).toEqual([]);
	});
});

/* ---------- Critère 4 : les listes de dictée natives ---------- */

/** Champs natifs qui produisent une note, chacun avec sa raison. Clé : `id-leçon|champ`.
    Une exception qui ne sert plus fait échouer le test : on la retire. */
const EXCEPTIONS: Record<string, string> = {};

describe('critère 4 — aucune liste de dictée native ne produit de note', () => {
	it('chaque mot (et chaque forme) d’ORTHO_PREDEF est connu, hors exceptions écrites', async () => {
		const nonCouverts: string[] = [];
		const sansReponse: string[] = [];
		const notes = new Set<string>();
		let verifies = 0;
		for (const lecon of ORTHO_PREDEF) {
			for (const entree of lecon.mots) {
				const champs = [entree.mot, ...Object.values(entree.formes ?? {})].filter(
					(champ) => champ.trim() !== '',
				);
				for (const champ of champs) {
					verifies++;
					const cle = `${lecon.id}|${champ}`;
					const absents = await motsHorsDictionnaire(champ);
					if (absents === null) sansReponse.push(cle);
					else if (absents.length) {
						notes.add(cle);
						if (!(cle in EXCEPTIONS)) nonCouverts.push(`${cle} → ${absents.join(', ')}`);
					}
				}
			}
		}
		const perimees = Object.keys(EXCEPTIONS).filter((cle) => !notes.has(cle));
		// Témoin : le balayage lit bien les listes (527 champs au 22/12/2026).
		expect(verifies).toBeGreaterThanOrEqual(400);
		expect({ nonCouverts, sansReponse, perimees }).toEqual({
			nonCouverts: [],
			sansReponse: [],
			perimees: [],
		});
	});
});

/* ---------- Textes : la note et l'annonce ---------- */

/* Exigences du rédacteur (22/12/2026), tenues sans figer chaque texte à l'octet :
   - la note dit qu'un mot juste peut être GARDÉ, accordé au nombre de mots ;
   - elle n'affirme jamais une faute ;
   - note et annonce disent « n'est pas / ne sont pas dans le dictionnaire » ;
   - typographie française : espace avant « : », guillemets espacés.
   L'espace n'est pas imposée (ordinaire, insécable ou fine insécable). */
const ESPACE = '[ \\u00a0\\u202f]';
const APOSTROPHE = "['\\u2019]";

/** Le mot entre guillemets français espacés. */
const cite = (mot: string): RegExp => new RegExp(`«${ESPACE}${mot}${ESPACE}»`);

/** Ce qui enfreint la typographie française dans un texte (vide si rien). */
function fautesTypo(texte: string): string[] {
	const fautes: string[] = [];
	if (/(^|[^ \u00a0\u202f]):/.test(texte)) fautes.push('« : » sans espace avant');
	if (/«(?![ \u00a0\u202f])/.test(texte)) fautes.push('« sans espace après');
	if (/(?<![ \u00a0\u202f])»/.test(texte)) fautes.push('» sans espace avant');
	return fautes;
}

/** Ce qu'une note ne doit jamais dire : le mot n'est peut-être pas faux. */
const AFFIRME_UNE_FAUTE = /corrig|faute|fautif|erreur/i;
const SINGULIER = new RegExp(`n${APOSTROPHE}est pas dans le dictionnaire`);
const PLURIEL = /ne sont pas dans le dictionnaire/;

describe('texteNote — la note sous le champ', () => {
	it('critère 1 : au singulier, un mot juste peut être gardé (« garde-le s’il est juste »)', () => {
		const texte = texteNote(['ecole']);
		expect(texte).toMatch(new RegExp(`garde-le s${APOSTROPHE}il est juste`));
		expect(texte).not.toMatch(new RegExp(`garde-les|s${APOSTROPHE}ils|sont justes`));
	});

	it('critère 1 : au pluriel, l’accord suit (« garde-les s’ils sont justes »)', () => {
		const texte = texteNote(['a', 'coupp']);
		expect(texte).toMatch(new RegExp(`garde-les s${APOSTROPHE}ils sont justes`));
		// `\b` : « garde-le » seul, pas le début de « garde-les ».
		expect(texte).not.toMatch(new RegExp(`garde-le\\b|s${APOSTROPHE}il est`));
	});

	// Le parent ne doit pas croire son mot faux : il est peut-être juste et absent du lexique.
	it('critère 1 : la note invite à vérifier, elle n’affirme jamais une faute', () => {
		for (const texte of [texteNote(['ecole']), texteNote(['a', 'coupp'])])
			expect(texte).not.toMatch(AFFIRME_UNE_FAUTE);
	});

	it('la note dit « n’est pas » ou « ne sont pas dans le dictionnaire », selon le nombre de mots', () => {
		const un = texteNote(['ecole']);
		expect(un).toMatch(SINGULIER);
		expect(un).not.toMatch(PLURIEL);
		const deux = texteNote(['a', 'coupp']);
		expect(deux).toMatch(PLURIEL);
		expect(deux).not.toMatch(SINGULIER);
	});

	// « a » : un mot d'une lettre, qu'on retrouverait partout sans ses guillemets.
	it('typographie : chaque mot entre guillemets français espacés, espace avant « : »', () => {
		const un = texteNote(['ecole']);
		expect(un).toMatch(cite('ecole'));
		const deux = texteNote(['a', 'coupp']);
		for (const mot of ['a', 'coupp']) expect(deux).toMatch(cite(mot));
		expect({ un: fautesTypo(un), deux: fautesTypo(deux) }).toEqual({ un: [], deux: [] });
	});

	it('critère 1 : nomme le mot absent et invite à vérifier l’orthographe', () => {
		const texte = texteNote(['ecole']);
		expect(texte).toContain('ecole');
		expect(texte).toMatch(/orthographe/i);
	});

	it('critère 4 : nomme chacun des mots absents d’une entrée', () => {
		const texte = texteNote(['ecole', 'coeur']);
		expect(texte).toContain('ecole');
		expect(texte).toContain('coeur');
		expect(texte).toMatch(/orthographe/i);
	});
});

describe('annonceIntrouvables — l’annonce aux lecteurs d’écran', () => {
	it('rien d’introuvable : rien à annoncer', () => {
		expect(annonceIntrouvables([])).toBeNull();
	});

	it('critère 9 : un mot introuvable est nommé', () => {
		expect(annonceIntrouvables(['ecole'])).toContain('ecole');
	});

	it('critère 10 : plusieurs mots, une annonce qui les compte et les nomme tous', () => {
		const annonce = annonceIntrouvables(['ecole', 'coeur', 'plusieur']);
		expect(annonce).not.toBeNull();
		for (const mot of ['ecole', 'coeur', 'plusieur']) expect(annonce).toContain(mot);
		expect(annonce).toMatch(/\b3\b|trois/i);
	});

	it('critère 9 : un mot « n’est pas dans le dictionnaire », il n’est plus « introuvable »', () => {
		const annonce = annonceIntrouvables(['ecole']);
		expect(annonce).toMatch(cite('ecole'));
		expect(annonce).toMatch(SINGULIER);
		expect(annonce).not.toMatch(PLURIEL);
		expect(annonce).not.toMatch(/introuvable/i);
	});

	it('critère 10 : plusieurs mots « ne sont pas dans le dictionnaire », comptés, nommés, plus « introuvables »', () => {
		const annonce = annonceIntrouvables(['ecole', 'coeur']);
		expect(annonce).toMatch(PLURIEL);
		expect(annonce).not.toMatch(SINGULIER);
		expect(annonce).toMatch(/\b2\b|deux/i);
		for (const mot of ['ecole', 'coeur']) expect(annonce).toMatch(cite(mot));
		expect(annonce).not.toMatch(/introuvable/i);
	});

	it('typographie : chaque mot entre guillemets français espacés, espace avant « : »', () => {
		const un = annonceIntrouvables(['ecole']) ?? '';
		const deux = annonceIntrouvables(['ecole', 'coeur']) ?? '';
		expect(un).toMatch(cite('ecole'));
		for (const mot of ['ecole', 'coeur']) expect(deux).toMatch(cite(mot));
		expect({ un: fautesTypo(un), deux: fautesTypo(deux) }).toEqual({ un: [], deux: [] });
	});
});
