/* ============================================================
   Gate : chaque dictée prédéfinie livre UN texte, conforme à sa liste et à sa
   classe (#719, lot C ; critères 19, 20 et 21, amendés le 2026-12-08).

   Écrit AVANT les textes et avant les outils de comparaison (skill /cadrer) :
   rouge à l'arrivée, d'abord faute de texte (critère 19), ensuite tant que les
   outils de `dictee-texte.ts` sont des coquilles.

   Ce que le gate exige, leçon par leçon :
   - critère 19 : un texte non vide ;
   - critère 20 : chaque mot de la liste y figure au moins une fois, selon les
     règles de comparaison du module (`cibleDeMot` puis `ciblesAbsentes`) ;
   - critère 21 : bornes de la classe de la leçon (`BORNES_DICTEE[niveau]`) :
     aucune phrase plus longue que `motsParPhraseMax`, au plus
     `CIBLES_PAR_PHRASE_MAX` occurrences de mots-cibles par phrase, et le
     PLANCHER de la classe atteint (phrases et mots). Pas de plafond de longueur
     totale ni de densité : l'amendement les a retirés (une liste de 12 mots en
     CE2 exige au moins 6 phrases, au-delà des 5 de la fourchette) ;
   - conventions du fichier de données : texte stocké déjà normalisé, apostrophe
     droite uniquement ;
   - critère 22 (relecture), sa part mécanisable, ajoutée après la relecture du
     lot C (règle de sortie #585, destin « gate ») :
     · graphie 1990 : aucun mot avec « î » ou « û », sauf une forme d'un mot de
       la liste (la liste prime : « août ») ou une exception de la réforme qui
       garde son accent (sûr, mûr et leurs formes, dû, jeûne/jeûner). Sinon
       l'enfant écrit « boîte » dans la dictée et « gouter » dans la liste ;
     · liste oubliée : au plus DEUX phrases de suite sans mot-cible (des phrases
       de transition, pas une dérive qui fait oublier la liste) ;
     · point-virgule : aucun. Il ne s'entend pas à la dictée (on le confond avec
       une virgule) et sort du programme de CE2.

   Inventaire LU (`ORTHO_PREDEF`), jamais recopié : une leçon ajoutée plus tard est
   couverte d'office. Un plancher empêche un inventaire effondré de passer à vide.

   Ce que le gate ne juge pas : la qualité du texte (sens, registre CE2/CM1,
   vocabulaire hors liste), relue par pedagogue-primaire et
   redacteur-contenu-francais.
   ============================================================ */
import { describe, it, expect } from 'vitest';
import type { SchoolLevel } from '../src/core/catalog';
import type { MotInput } from '../src/core/orthographe/types';
import { BORNES_DICTEE, CIBLES_PAR_PHRASE_MAX } from '../src/core/orthographe/dictee-prompt';
import {
	type CibleTexte,
	cibleDeMot,
	ciblesAbsentes,
	compterMots,
	compterOccurrencesCibles,
	decouperPhrases,
	normaliserTexteDictee,
} from '../src/core/orthographe/dictee-texte';
import { ORTHO_PREDEF, type LeconOrthoPredef } from '../src/data/francais/orthographe';

/* Construite par son code : la convention du fichier interdit ce caractère. */
const APOSTROPHE_COURBE = String.fromCharCode(0x2019);

/* Plancher : 45 leçons prédéfinies au 2026-12-08. On tolère des retraits, pas un effondrement. */
const PLANCHER_LECONS = 40;

/* ---------- Critère 22, graphie 1990 ----------
   Un « mot » est une suite de lettres : l'apostrophe et le trait d'union séparent
   (« l'île » donne « île », « connaît-il » donne « connaît »). Les formes de la
   liste sont découpées de la même façon, pour qu'une expression de la liste couvre
   ses propres mots. Comparaison en minuscules, après NFC. */
const LETTRES = /[\p{L}\p{M}]+/gu;
const motsEnMinuscules = (s: string): string[] =>
	(s.normalize('NFC').match(LETTRES) ?? []).map((m) => m.toLowerCase());
const CIRCONFLEXE_I_U = /[îû]/u;
/** Exceptions de la réforme : l'accent y est gardé pour distinguer (sûr/sur, mûr/mur, dû/du, jeûne/jeune). */
const GARDENT_LEUR_ACCENT = new Set([
	'sûr',
	'sûre',
	'sûrs',
	'sûres',
	'mûr',
	'mûre',
	'mûrs',
	'mûres',
	'dû',
]);
const gardeSonAccent = (mot: string): boolean =>
	GARDENT_LEUR_ACCENT.has(mot) || mot.startsWith('jeûn');

/** Mots du texte qui portent « î » ou « û » hors liste et hors exceptions, sans doublon, tels qu'écrits. */
function horsGraphie1990(texte: string, cibles: readonly CibleTexte[]): string[] {
	const deLaListe = new Set(cibles.flatMap((c) => c.formes.flatMap(motsEnMinuscules)));
	const fautifs = new Map<string, string>();
	for (const ecrit of texte.normalize('NFC').match(LETTRES) ?? []) {
		const mot = ecrit.toLowerCase();
		if (!CIRCONFLEXE_I_U.test(mot) || deLaListe.has(mot) || gardeSonAccent(mot) || fautifs.has(mot))
			continue;
		fautifs.set(mot, ecrit);
	}
	return [...fautifs.values()];
}

/* ---------- Critère 22, liste oubliée ---------- */
const PHRASES_SANS_CIBLE_MAX = 2;

/** Séries de plus de `PHRASES_SANS_CIBLE_MAX` phrases consécutives sans mot-cible : première phrase et longueur. */
function seriesSansCible(
	phrases: readonly string[],
	cibles: readonly CibleTexte[],
): { premiere: string; longueur: number }[] {
	const series: { premiere: string; longueur: number }[] = [];
	let serie: string[] = [];
	const clore = (): void => {
		const premiere = serie[0];
		if (premiere !== undefined && serie.length > PHRASES_SANS_CIBLE_MAX) {
			series.push({ premiere, longueur: serie.length });
		}
		serie = [];
	};
	for (const phrase of phrases) {
		if (compterOccurrencesCibles(phrase, cibles) === 0) serie.push(phrase);
		else clore();
	}
	clore(); // une série qui court jusqu'à la fin du texte compte aussi
	return series;
}

/** Défauts du texte d'une leçon, chacun préfixé du critère qu'il enfreint. Vide = conforme. */
function defauts(lecon: LeconOrthoPredef): string[] {
	const texte = lecon.texte;
	// Sans texte, rien d'autre n'a de sens à mesurer.
	if (texte === undefined || texte.trim() === '') return ['critère 19 : aucun texte'];

	const d: string[] = [];
	if (normaliserTexteDictee(texte) !== texte) {
		d.push('convention : texte non normalisé (normaliserTexteDictee le modifie)');
	}
	if (texte.includes(APOSTROPHE_COURBE)) {
		d.push(
			`convention : apostrophe courbe (${APOSTROPHE_COURBE}), l'apostrophe droite (') est attendue`,
		);
	}

	const cibles = lecon.mots.map((mot) => cibleDeMot(mot));
	const absents = ciblesAbsentes(texte, cibles);
	if (absents.length > 0) {
		d.push(`critère 20 : mot(s) absent(s) du texte : ${absents.map((c) => c.libelle).join(', ')}`);
	}

	const bornes = BORNES_DICTEE[lecon.niveau];
	const phrases = decouperPhrases(texte);
	for (const phrase of phrases) {
		const nbMots = compterMots(phrase);
		if (nbMots > bornes.motsParPhraseMax) {
			d.push(
				`critère 21 : phrase de ${nbMots} mots (${bornes.motsParPhraseMax} au plus en ${lecon.niveau}) : « ${phrase} »`,
			);
		}
		const nbCibles = compterOccurrencesCibles(phrase, cibles);
		if (nbCibles > CIBLES_PAR_PHRASE_MAX) {
			d.push(
				`critère 21 : ${nbCibles} mots-cibles dans la phrase (${CIBLES_PAR_PHRASE_MAX} au plus) : « ${phrase} »`,
			);
		}
		if (phrase.includes(';')) {
			d.push(`critère 22, point-virgule : il ne s'entend pas à la dictée : « ${phrase} »`);
		}
	}
	for (const { premiere, longueur } of seriesSansCible(phrases, cibles)) {
		d.push(
			`critère 22, liste oubliée : ${longueur} phrases de suite sans mot de la liste (${PHRASES_SANS_CIBLE_MAX} au plus), dès « ${premiere} »`,
		);
	}
	const fautifs = horsGraphie1990(texte, cibles);
	if (fautifs.length > 0) {
		d.push(
			`critère 22, graphie 1990 : circonflexe sur i ou u, hors liste et hors exceptions : ${fautifs.map((m) => `« ${m} »`).join(', ')}`,
		);
	}
	if (bornes.phrases !== null && phrases.length < bornes.phrases.min) {
		d.push(
			`critère 21 : ${phrases.length} phrase(s), sous le plancher de ${bornes.phrases.min} en ${lecon.niveau}`,
		);
	}
	const total = compterMots(texte);
	if (total < bornes.mots.min) {
		d.push(
			`critère 21 : ${total} mots au total, sous le plancher de ${bornes.mots.min} en ${lecon.niveau}`,
		);
	}
	return d;
}

/** Message d'échec : nomme la leçon, puis chaque défaut sur sa ligne. */
function rapport(lecon: LeconOrthoPredef, d: readonly string[]): string {
	const lignes = d.map((x) => `  - ${x}`).join('\n');
	return `${lecon.id} « ${lecon.label} » (${lecon.niveau}) : ${d.length} défaut(s)\n${lignes}`;
}

describe('Critères 19 à 22 : texte livré avec chaque dictée prédéfinie (#719)', () => {
	it("l'inventaire des leçons prédéfinies n'est pas effondré", () => {
		expect(ORTHO_PREDEF.length).toBeGreaterThanOrEqual(PLANCHER_LECONS);
	});

	it.each(ORTHO_PREDEF)(
		'$id ($niveau) : un texte qui contient la liste et tient les bornes',
		(lecon) => {
			const d = defauts(lecon);
			expect(d, rapport(lecon, d)).toEqual([]);
		},
	);
});

/* ------------------------------------------------------------
   Témoins. Une fois les textes écrits, le gate sera vert : seuls ces témoins
   diront alors qu'il garde quelque chose. Leçons fabriquées ; les comptes de mots
   ci-dessous sont faits à la main selon la doc de `compterMots` (jeton séparé par
   des blancs, contenant une lettre ou un chiffre : « matin, » et « l'école »
   comptent pour un).
   ------------------------------------------------------------ */

const MOTS_TEMOIN: MotInput[] = ['alors', 'après', 'aussi', 'ainsi'].map((mot) => ({ mot }));

function temoin(
	niveau: SchoolLevel,
	texte: string | undefined,
	mots: MotInput[] = MOTS_TEMOIN,
	id = 'temoin',
): LeconOrthoPredef {
	const base = { id, label: 'Témoin', niveau, mots };
	return texte === undefined ? base : { ...base, texte: texte.normalize('NFC') };
}

const texteDe = (...phrases: string[]): string => phrases.join(' ');

/* Texte au plus juste des bornes CE2 : 3 phrases (plancher), 12 + 12 + 11 = 35 mots
   (plancher), deux phrases à 12 mots (maximum), une phrase à 2 mots-cibles (maximum). */
const P_ALORS = 'Le matin, Léa prend son vélo et file alors vers son école.'; // 12 mots, 1 cible
const P_APRES_AUSSI = 'Après la classe, son frère Tom rentre aussi avec elle à pied.'; // 12 mots, 2 cibles
const P_AINSI = 'Ainsi, la longue soirée passe très vite et chacun dort bien.'; // 11 mots, 1 cible
const AU_PLUS_JUSTE_CE2 = texteDe(P_ALORS, P_APRES_AUSSI, P_AINSI);

/* Phrases sans aucun mot-cible (ni alors, ni après, ni aussi, ni ainsi). */
const SANS_CIBLE_1 = 'Puis il aide sa petite sœur à ranger toute la chambre.'; // 11 mots
const SANS_CIBLE_2 = 'Le chien attend sagement près de la porte du jardin.'; // 10 mots
const SANS_CIBLE_3 = 'Tout le monde mange enfin autour de la grande table.'; // 10 mots
const SANS_CIBLE_4 = 'Tom range ensuite ses livres.'; // 5 mots

/** Phrase citée entre « » à la fin d'un défaut, ou `undefined`. */
const citee = (defaut: string | undefined): string | undefined =>
	/« (.*) »$/u.exec(defaut ?? '')?.[1];

describe('Témoins du gate : il signale chaque défaut, et seulement lui', () => {
	it('un texte posé exactement sur les bornes de la classe passe (bornes incluses)', () => {
		expect(defauts(temoin('ce2', AU_PLUS_JUSTE_CE2))).toEqual([]);
	});

	it('pas de plafond de longueur : 6 phrases et 66 mots en CE2 passent (amendement du 2026-12-08)', () => {
		// Phrases sans cible intercalées (jamais trois de suite) et « mange » plutôt que
		// « dîne » : ce témoin garde l'absence de plafond, pas les règles du critère 22.
		const long = texteDe(P_ALORS, SANS_CIBLE_1, SANS_CIBLE_2, P_APRES_AUSSI, SANS_CIBLE_3, P_AINSI);
		expect(defauts(temoin('ce2', long))).toEqual([]);
	});

	it('critère 19 : absent, vide ou fait de blancs, le texte manque', () => {
		const critere19 = [expect.stringMatching(/^critère 19/)];
		expect(defauts(temoin('ce2', undefined))).toEqual(critere19);
		expect(defauts(temoin('ce2', ''))).toEqual(critere19);
		expect(defauts(temoin('ce2', ' \n\t '))).toEqual(critere19);
	});

	it('critère 20 : les mots absents sont nommés, avec la leçon', () => {
		const mots = [...MOTS_TEMOIN, { mot: 'auprès' }, { mot: 'autour' }];
		const lecon = temoin('ce2', AU_PLUS_JUSTE_CE2, mots, 'temoin-absents');
		const d = defauts(lecon);
		expect(d, d.join(' | ')).toEqual([expect.stringMatching(/^critère 20 :.*auprès.*autour/)]);
		expect(rapport(lecon, d)).toContain('temoin-absents');
	});

	it('critère 20 : une forme fléchie déclarée suffit (« grande » pour « grand »)', () => {
		const grand: MotInput = {
			mot: 'grand',
			formes: { mascSing: 'grand', femSing: 'grande', mascPlur: 'grands', femPlur: 'grandes' },
		};
		const texte = texteDe(
			"Le matin, Léa prend sa grande trottinette et file alors vers l'école.", // 12 mots, 2 cibles
			P_APRES_AUSSI,
			P_AINSI,
		);
		expect(defauts(temoin('ce2', texte, [...MOTS_TEMOIN, grand]))).toEqual([]);
	});

	it('critère 21 : la longueur de phrase se lit au niveau de la leçon (13 mots : trop en CE2, admis en CM1)', () => {
		const texte = texteDe(
			'Le matin, Léa prend son vélo rouge et file alors vers son école.', // 13 mots
			P_APRES_AUSSI,
			P_AINSI,
			'Tom range ensuite ses livres.', // 5 mots ; total 41 mots, 4 phrases
		);
		const ce2 = defauts(temoin('ce2', texte));
		expect(ce2, ce2.join(' | ')).toEqual([
			expect.stringMatching(/^critère 21 : phrase de 13 mots.*vélo rouge/),
		]);
		expect(defauts(temoin('cm1', texte))).toEqual([]);
	});

	it('critère 21 : trois mots-cibles dans une phrase, la phrase est citée', () => {
		const texte = texteDe(
			P_ALORS,
			'Après la classe, son frère rentre alors aussi avec elle à pied.', // 12 mots, 3 cibles
			P_AINSI,
		);
		const d = defauts(temoin('ce2', texte));
		expect(d, d.join(' | ')).toEqual([
			expect.stringMatching(/^critère 21 : 3 mots-cibles.*rentre alors aussi/),
		]);
	});

	it('critère 21 : un mot-cible répété dans la phrase compte à chaque occurrence', () => {
		const texte = texteDe(
			P_ALORS,
			'Après la classe, son frère Tom rentre aussi, après elle, à pied.', // 12 mots, 3 occurrences de 2 mots
			P_AINSI,
		);
		const d = defauts(temoin('ce2', texte));
		expect(d, d.join(' | ')).toEqual([
			expect.stringMatching(/^critère 21 : 3 mots-cibles.*aussi, après elle/),
		]);
	});

	it('critère 21 : 34 mots en CE2 restent sous le plancher de 35', () => {
		const texte = texteDe(
			P_ALORS,
			P_APRES_AUSSI,
			'Ainsi, la longue soirée passe vite et chacun dort bien.',
		); // 12 + 12 + 10
		const d = defauts(temoin('ce2', texte));
		expect(d, d.join(' | ')).toEqual([expect.stringMatching(/^critère 21 : 34 mots au total/)]);
	});

	it('critère 21 : 3 phrases en CM1 restent sous le plancher de 4, même avec assez de mots', () => {
		const texte = texteDe(
			'Le matin, Léa prend son vélo rouge et file alors vers son école du village.', // 15 mots
			'Après la classe, son frère Tom rentre aussi avec elle à pied vers la maison.', // 15 mots
			P_AINSI, // 11 mots ; total 41
		);
		const d = defauts(temoin('cm1', texte));
		expect(d, d.join(' | ')).toEqual([expect.stringMatching(/^critère 21 : 3 phrase/)]);
	});

	it("convention : l'apostrophe courbe est signalée, la droite passe", () => {
		const phrase = (apostrophe: string): string =>
			`Le matin, Léa prend son vélo rouge et file alors vers l${apostrophe}école.`; // 12 mots
		const courbe = defauts(
			temoin('ce2', texteDe(phrase(APOSTROPHE_COURBE), P_APRES_AUSSI, P_AINSI)),
		);
		expect(courbe, courbe.join(' | ')).toEqual([
			expect.stringMatching(/^convention : apostrophe courbe/),
		]);
		expect(defauts(temoin('ce2', texteDe(phrase("'"), P_APRES_AUSSI, P_AINSI)))).toEqual([]);
	});

	it('convention : un texte qui ne sort pas normalisé est signalé', () => {
		const d = defauts(temoin('ce2', `${AU_PLUS_JUSTE_CE2} `));
		expect(d, d.join(' | ')).toEqual([expect.stringMatching(/^convention : texte non normalisé/)]);
	});
});

describe('Témoins du critère 22 (part mécanisable de la relecture)', () => {
	const CIBLES_TEMOIN = MOTS_TEMOIN.map((mot) => cibleDeMot(mot));

	/* ---------- Graphie 1990 ---------- */

	it('graphie 1990 : « boîte » est signalé et nommé, « boite » passe', () => {
		const phrase = (mot: string): string =>
			`Le matin, Léa prend sa ${mot} et file alors vers son école.`; // 12 mots
		const d = defauts(temoin('ce2', texteDe(phrase('boîte'), P_APRES_AUSSI, P_AINSI)));
		expect(d, d.join(' | ')).toEqual([
			expect.stringMatching(/^critère 22, graphie 1990 :.*« boîte »/),
		]);
		expect(defauts(temoin('ce2', texteDe(phrase('boite'), P_APRES_AUSSI, P_AINSI)))).toEqual([]);
	});

	it.each([
		'Le matin, Léa est bien sûre de filer alors vers son école.',
		"Sûr de lui, Tom prend son vélo et file alors à l'école.",
		"Le matin, Léa cueille des pommes mûres et file alors à l'école.",
		'Tom a dû prendre son vélo et filer alors vers son école.',
	])('graphie 1990 : une exception de la réforme garde son accent et passe : %s', (phrase) => {
		// Chaque phrase : 12 mots, 1 cible.
		const d = defauts(temoin('ce2', texteDe(phrase, P_APRES_AUSSI, P_AINSI)));
		expect(d, d.join(' | ')).toEqual([]);
	});

	it('graphie 1990 : un mot de la liste avec circonflexe passe dans son texte, même en tête de phrase', () => {
		const texte = texteDe(
			"Août arrive, Léa prend son vélo rouge et file alors vers l'école.",
			P_APRES_AUSSI,
			P_AINSI,
		); // 12 mots, 2 cibles
		expect(defauts(temoin('ce2', texte, [...MOTS_TEMOIN, { mot: 'août' }]))).toEqual([]);
		// Contre-épreuve : hors liste, le même mot est signalé.
		const horsListe = defauts(temoin('ce2', texte));
		expect(horsListe, horsListe.join(' | ')).toEqual([
			expect.stringMatching(/^critère 22, graphie 1990 :.*« Août »/),
		]);
	});

	it("graphie 1990 : l'apostrophe sépare (« l'île » cite « île », et « île » de la liste le couvre)", () => {
		const texte = texteDe(
			"Le matin, Léa quitte l'île en bateau et file alors au port.",
			P_APRES_AUSSI,
			P_AINSI,
		); // 12 mots
		const horsListe = defauts(temoin('ce2', texte));
		expect(horsListe, horsListe.join(' | ')).toEqual([
			expect.stringMatching(/^critère 22, graphie 1990 :.*« île »$/),
		]);
		expect(defauts(temoin('ce2', texte, [...MOTS_TEMOIN, { mot: 'île' }]))).toEqual([]);
	});

	/* ---------- Liste oubliée ---------- */

	it('liste oubliée : deux phrases sans cible encadrées de phrases avec cible passent', () => {
		const texte = texteDe(P_ALORS, SANS_CIBLE_1, SANS_CIBLE_2, P_APRES_AUSSI, P_AINSI);
		expect(defauts(temoin('ce2', texte))).toEqual([]);
	});

	it.each([
		{
			ou: 'en tête du texte',
			texte: texteDe(SANS_CIBLE_1, SANS_CIBLE_2, SANS_CIBLE_3, AU_PLUS_JUSTE_CE2),
			n: 3,
		},
		{
			ou: 'au milieu',
			texte: texteDe(P_ALORS, SANS_CIBLE_1, SANS_CIBLE_2, SANS_CIBLE_3, P_APRES_AUSSI, P_AINSI),
			n: 3,
		},
		{
			ou: 'en fin de texte, quatre de suite',
			texte: texteDe(AU_PLUS_JUSTE_CE2, SANS_CIBLE_1, SANS_CIBLE_2, SANS_CIBLE_3, SANS_CIBLE_4),
			n: 4,
		},
	])('liste oubliée : $n phrases sans cible $ou sont signalées UNE fois', ({ texte, n }) => {
		const d = defauts(temoin('ce2', texte));
		expect(d, d.join(' | ')).toEqual([
			expect.stringMatching(new RegExp(`^critère 22, liste oubliée : ${n} phrases`)),
		]);
	});

	it('[négatif] liste oubliée : la phrase citée est la première de la série, jamais une phrase avec cible', () => {
		const texte = texteDe(
			P_ALORS,
			SANS_CIBLE_1,
			SANS_CIBLE_2,
			SANS_CIBLE_3,
			P_APRES_AUSSI,
			P_AINSI,
		);
		const phrase = citee(defauts(temoin('ce2', texte))[0]);
		expect(phrase).toBe(SANS_CIBLE_1);
		expect(compterOccurrencesCibles(phrase ?? '', CIBLES_TEMOIN)).toBe(0);
	});

	/* ---------- Point-virgule ---------- */

	it('point-virgule : « Il pleut ; elle reste. » est signalé, et cette phrase seule est citée', () => {
		const d = defauts(temoin('ce2', texteDe(AU_PLUS_JUSTE_CE2, 'Il pleut ; elle reste.')));
		expect(d, d.join(' | ')).toEqual([expect.stringMatching(/^critère 22, point-virgule/)]);
		expect(citee(d[0])).toBe('Il pleut ; elle reste.');
	});

	it('[négatif] point-virgule : « Il pleut, elle reste. » passe', () => {
		expect(defauts(temoin('ce2', texteDe(AU_PLUS_JUSTE_CE2, 'Il pleut, elle reste.')))).toEqual([]);
	});
});
