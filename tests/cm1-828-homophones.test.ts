/* ============================================================
   #828 — trois paires d'homophones grammaticaux au CM1 : ce/se, leur/leurs, ces/ses.
   Écrit AVANT l'implémentation, à partir des critères gelés de l'issue (cadrage du
   24/12/2026) et des gates de forme de l'avis `pedagogue-primaire` du 30/12/2026 :
   rouge à l'arrivée, sauf les témoins marqués « (vert) ».

   Contrat fixé par le cadrage : un export `HOMOPHONE_PAIRS_CM1` (même interface
   `PaireHomophone` que le CE2) dans `src/data/francais/homophones.ts`, et trois leçons
   CM1 seulement, rubrique « Les homophones » de l'Orthographe. Tant que l'export
   n'existe pas, on le lit par l'espace de noms du module, pour que `typecheck` reste
   vert et que l'absence rougisse ici, proprement.

   Ce qui n'est PAS testé ici : le journal (critère 3, spec e2e), la fiche imprimée côté
   rendu (critère 4, relecture impression) et le SENS des phrases (critères 5, 7, 9,
   relecture humaine). Les gates de forme ci-dessous ne remplacent pas cette relecture :
   ils écartent les phrases que la forme suffit à rendre fausses ou ambiguës.
   ============================================================ */
import { createHash } from 'node:crypto';
import { describe, it, expect } from 'vitest';
import { getLessonsByCategory, type LessonDef } from '../src/core/catalog';
import { consignePourNiveau } from '../src/core/exercise';
import * as H from '../src/data/francais/homophones';
import { HOMOPHONE_PAIRS, type PaireHomophone } from '../src/data/francais/homophones';
import { exigeNiveau, lecon, tirer } from './cm1-755-lecture';

const ORTHO = 'fr-orthographe';
const RUBRIQUE = 'Les homophones';
const TIRAGES = 400;

/* Le contrat, dans l'ordre exigé. */
const CONTRAT: { id: string; options: [string, string]; motCle: string }[] = [
	{ id: 'fr-homophones-ce', options: ['ce', 'se'], motCle: 'ce ou se' },
	{ id: 'fr-homophones-leur', options: ['leur', 'leurs'], motCle: 'leur ou leurs' },
	{ id: 'fr-homophones-ces', options: ['ces', 'ses'], motCle: 'ces ou ses' },
];
const IDS_CE2 = ['a', 'et', 'on', 'son', 'ou'].map((p) => `fr-homophones-${p}`);

/* ---------- Accès à l'export à venir ---------- */
const PAIRES_CM1 = (H as Record<string, unknown>).HOMOPHONE_PAIRS_CM1 as
	PaireHomophone[] | undefined;

function pairesCm1(): PaireHomophone[] {
	expect(PAIRES_CM1, 'export HOMOPHONE_PAIRS_CM1 absent de homophones.ts').toBeDefined();
	return PAIRES_CM1!;
}
function paire(id: string): PaireHomophone {
	const p = pairesCm1().find((x) => x.id === id);
	expect(p, `paire ${id} absente de HOMOPHONE_PAIRS_CM1`).toBeDefined();
	return p!;
}
/** Les phrases des deux côtés d'une paire. */
const toutes = (p: PaireHomophone): string[] => [...p.phrasesA, ...p.phrasesB];

/* ---------- Lecture d'une phrase à trou ---------- */
const ESP = '[\\s\\u00a0\\u202f]';
/** Minuscules, NFC, apostrophes typographiques ramenées à l'apostrophe droite. */
const minus = (s: string): string =>
	s
		.normalize('NFC')
		.replace(/[\u2019\u2018]/g, "'")
		.toLowerCase();
const sansAccents = (s: string): string => s.normalize('NFD').replace(/\p{M}/gu, '');
const nbTrous = (s: string): number => s.split('@').length - 1;

/** Le mot qui suit le trou (élision comprise : « qu'il » → « qu' »), '' s'il n'y en a pas.
    Un trait d'union coupe le mot : « grands-parents » → « grands ». */
function motApres(phrase: string): string {
	const reste = minus(phrase.slice(phrase.indexOf('@') + 1));
	return new RegExp(`^${ESP}*(\\p{L}+'?)`, 'u').exec(reste)?.[1] ?? '';
}
/** Le mot qui précède le trou, '' s'il n'y en a pas. */
function motAvant(phrase: string): string {
	const debut = minus(phrase.slice(0, phrase.indexOf('@')));
	return new RegExp(`(\\p{L}+'?)${ESP}*$`, 'u').exec(debut)?.[1] ?? '';
}
/** Le mot cité entre guillemets français, espaces insécables tolérées. */
const citeEntreGuillemets = (texte: string, mot: string): boolean =>
	new RegExp(`«${ESP}*${mot}${ESP}*»`, 'u').test(texte);
/** Le mot employé seul (« leur » ne se lit pas dans « leurs »). */
const contientMot = (texte: string, mot: string): boolean =>
	new RegExp(`(?<!\\p{L})${mot}(?!\\p{L})`, 'iu').test(texte);

/* Gestes d'écran, par radicaux : une consigne de fiche doit rester faisable sur papier. */
const GESTE_ECRAN = /(?<!\p{L})(touch|cliqu|clic|gliss|appui|appuy|tap|s[ée]lectionn)/iu;
/* « ce » pronom : interdit dans toute la paire ce/se (critère 10), « parce que » exclu. */
const CE_PRONOM = /(?<!\p{L})(c'est|ce\s+sont|ce\s+qu(?:i|e)(?!\p{L})|ce\s+qu')/u;
/** Casse ignorée, apostrophe droite ou typographique. */
const cePronom = (phrase: string): boolean => CE_PRONOM.test(minus(phrase));
/* Mot qui suit « ce » et en ferait un pronom (« ce qui », « ce sont », « ce n'est »…). */
const APRES_CE_PRONOM = [
	'qui',
	'que',
	"qu'",
	'sont',
	'fut',
	'furent',
	'sera',
	'seront',
	'serait',
	'seraient',
	'était',
	"n'",
	'ne',
	'dont',
	'doit',
	'peut',
];
/* Élision : devant voyelle ou h muet, on écrirait « cet » ou « s' » : aucune des deux
   options ne serait juste. */
const commenceParVoyelleOuH = (mot: string): boolean => /^[aeiouyhœæ]/.test(sansAccents(mot));
/* Exceptions à la garde d'élision : un mot à h ASPIRÉ, devant lequel « ce » et « se »
   restent entiers (« ce héros », « il se hâte »), peut entrer ici, avec sa raison en
   commentaire. Liste vide à l'écriture du test. */
const H_ASPIRE: string[] = [];
/* Le mot qui suit un déterminant pluriel porte la marque du pluriel : s ou x (nom, ou
   adjectif intercalé), z pour les rares noms invariables en -z (« ces nez »). Un
   cardinal est pluriel sans marque écrite (« ses quatre pattes ») : il compte aussi. */
const CARDINAUX = [
	'quatre',
	'cinq',
	'sept',
	'huit',
	'neuf',
	'onze',
	'douze',
	'treize',
	'quatorze',
	'quinze',
	'seize',
	'vingt',
	'trente',
	'quarante',
	'cinquante',
	'soixante',
	'cent',
	'mille',
];
const marqueLePluriel = (mot: string): boolean => /[sxz]$/.test(mot) || dansListe(mot, CARDINAUX);

/* Infinitifs qui sont aussi des noms (gate B, avis du 30/12) : après le trou, « ce » et
   « se » deviennent défendables tous les deux (« ce lever de soleil » / « se lever »), et
   le test « remplacer par un » se fausse. Liste extensible : y ajouter tout infinitif
   employé comme nom, avec sa raison si elle n'est pas évidente. Comparaison sans accents
   (« diner », « gouter » en orthographe rectifiée). */
const INFINITIFS_NOMS = [
	'rire',
	'sourire',
	'souvenir',
	'déjeuner',
	'dîner',
	'goûter',
	'devoir',
	'coucher',
	'lever',
];
/* Pronoms qui suivraient « se » (gate C) : « il se le demande », hors de la tâche. */
const APRES_SE_PRONOM = ['le', 'la', 'les', "l'", 'lui', 'leur'];
/* Noms invariables au pluriel (gate D, avis du 30/12) : après le trou, « leur » et
   « leurs » sont justes tous les deux (« leur bras » / « leurs bras »), la forme ne
   tranche plus. Liste extensible : y ajouter tout nom en -s, -x ou -z invariable. */
const NOMS_INVARIABLES = [
	'souris',
	'bras',
	'nez',
	'repas',
	'prix',
	'voix',
	'tapis',
	'os',
	'croix',
	'noix',
	'pays',
	'colis',
	'puits',
	'fois',
	'corps',
	'temps',
	'poids',
	'choix',
	'avis',
	'jus',
	'riz',
	'bois',
	'mois',
	'dos',
	'cours',
	'gaz',
];
/* Déterminants qui feraient de « leur(s) » un pronom possessif (« le leur », « les
   leurs ») : hors périmètre (gate E). */
const AVANT_LEUR_POSSESSIF = ['le', 'la', 'les'];
/* Suffixe démonstratif « -là » (gate F) : il donne la réponse « ces ». « -ci » joue le
   même rôle (« ces livres-ci »), il est écarté pour la même raison. */
const SUFFIXE_DEMONSTRATIF = /[-\u2010\u2011](là|ci)(?!\p{L})/iu;
/* Mots-signaux de « ces » (gate G) : « regarde » (radical), « là-bas », « ! ». */
const SIGNAL_CES = /(?<!\p{L})regard|là[-\u2010\u2011]bas|!/iu;
/* Seuil de garde, pas un objectif : au-delà de la moitié des phrases « ces », le signal
   remplace le raisonnement (l'enfant répond « ces » dès qu'il voit « regarde »). */
const SEUIL_SIGNAL_CES = 0.5;

/* Gates H, I, J : relecture du pédagogue du 30/12, après implémentation. */
const MIN_CE_MOMENT = 4;
/** Noms de moment qui suivent « ce » sans élision (« week-end » est lu « week »). */
const MOMENTS = [
	'matin',
	'soir',
	'midi',
	'week',
	'mois',
	'printemps',
	'jour',
	'moment',
	'trimestre',
	'lundi',
	'mardi',
	'mercredi',
	'jeudi',
	'vendredi',
	'samedi',
	'dimanche',
];
const MIN_CROISEMENT_PERSONNE = 6;
/** Pronoms de 1re et 2e personne (« toi », « moi » : « Méfie-toi », « Montre-moi »). */
const PRONOMS_1_2 = ['je', "j'", 'tu', 'nous', 'vous', 'toi', 'moi'];
const aPronomPersonnel12 = (phrase: string): boolean =>
	(minus(phrase).match(/\p{L}+'?/gu) ?? []).some((m) => PRONOMS_1_2.includes(m));
/** Impératifs qui ouvrent une phrase « ces » sans pronom écrit. Liste de garde, à
    compléter si la banque en emploie un autre : un impératif absent d'ici serait compté à
    tort comme une 3e personne (le gate J passerait alors trop facilement). */
const IMPERATIFS = [
	'regarde',
	'regardez',
	'regardons',
	'admire',
	'admirez',
	'admirons',
	'observe',
	'observez',
	'observons',
	'méfie',
	'méfiez',
	'vois',
	'voyez',
	'écoute',
	'écoutez',
	'sens',
	'sentez',
	'compte',
	'comptez',
	'cueille',
	'cueillez',
	'ramasse',
	'ramassez',
	'prends',
	'prenez',
];
const premierMot = (phrase: string): string => minus(phrase).match(/\p{L}+'?/u)?.[0] ?? '';
/** Le trou est-il le premier mot (ponctuation d'ouverture et tiret de dialogue ôtés) ? */
const trouEnTete = (phrase: string): boolean => /^[\s\u00a0\u202f«»"“”‹›—–-]*@/u.test(phrase);

const dansListe = (mot: string, liste: string[]): boolean =>
	liste.some((x) => sansAccents(minus(x)) === sansAccents(mot));

/** Phrases d'une paire qui violent un prédicat, pour un message d'échec lisible. */
const fautives = (phrases: string[], viole: (phrase: string) => boolean): string[] =>
	phrases.filter(viole);

/* ---------- Empreintes du CE2 (critère 12) ---------- */
const sha256 = (v: unknown): string => createHash('sha256').update(JSON.stringify(v)).digest('hex');
const empreintePaires = (paires: PaireHomophone[]): string =>
	sha256(paires.map((p) => [p.id, p.label, p.options, p.explication, p.phrasesA, p.phrasesB]));
const empreinteLecons = (lecons: LessonDef[]): string =>
	sha256(
		lecons.map((l) => [
			l.id,
			l.label,
			l.levels,
			l.rubrique,
			// La consigne telle qu'on la LIT à chaque niveau, pas sa forme (texte ou fonction).
			consignePourNiveau(l.exerciseType, 'ce2'),
			consignePourNiveau(l.exerciseType, 'cm1'),
			l.etayage,
			l.motsCles,
		]),
	);
/* Relevées sur `main` AVANT #828 (31/12/2026, commit 347f8e2). Elles ne doivent pas bouger :
   une phrase, une explication, une consigne, un étayage ou un mot-clé des cinq leçons du
   CE2 qui change fait rougir le test. Si un changement du CE2 est VOULU plus tard (hors
   #828), on relève la nouvelle valeur et on dit pourquoi dans le commit. */
const EMPREINTE_PAIRES_CE2 = '6270c1b3188c6b906a8f258bab1f0d304c6eea04535726ed0cea0399e0c5bf20';
const EMPREINTE_LECONS_CE2 = 'f6fb90077ea9f2c2d17922c88b26e55046470732955d3eab6f6f308b4168a6c8';

/* ============================================================ */

describe('#828 témoins des outils de lecture (vert)', () => {
	it('mot qui suit / précède le trou, élision et trait d’union compris', () => {
		expect(motApres('Il @ lave les mains.')).toBe('lave');
		expect(motApres('Je sais @ qu’il veut.')).toBe("qu'");
		expect(motApres('Ils aiment @ grands-parents.')).toBe('grands');
		expect(motApres('Le livre est à @.')).toBe('');
		expect(motAvant('Ce sont les @ amis.')).toBe('les');
		expect(motAvant('@ chien aboie.')).toBe('');
		expect(dansListe(motApres('Il @ l’achète.'), APRES_SE_PRONOM)).toBe(true);
		expect(dansListe(motApres('Je sais @ qu’il veut.'), APRES_CE_PRONOM)).toBe(true);
		expect(dansListe(motAvant('Ce sont les @.'), AVANT_LEUR_POSSESSIF)).toBe(true);
	});

	it('les gardes de forme attrapent la faute qu’elles visent', () => {
		expect(citeEntreGuillemets('Écris « leur » ou « leurs ».', 'leur')).toBe(true);
		expect(citeEntreGuillemets('Écris « leurs ».', 'leur')).toBe(false);
		expect(contientMot('Écris leurs ou leur.', 'leur')).toBe(true);
		expect(contientMot('Écris leurs.', 'leur')).toBe(false);
		expect(GESTE_ECRAN.test('Touche le bon mot.')).toBe(true);
		expect(GESTE_ECRAN.test('Clique sur la bonne étiquette.')).toBe(true);
		expect(GESTE_ECRAN.test('Complète la phrase avec le bon mot : « a » ou « à ».')).toBe(false);
		expect(GESTE_ECRAN.test('Relis chaque étape.')).toBe(false); // « étape » n'est pas « tape »
		expect(cePronom('C’est l’heure.')).toBe(true);
		expect(cePronom('Je veux ce que tu as.')).toBe(true);
		expect(cePronom('Il rit parce que tu chantes.')).toBe(false);
		expect(commenceParVoyelleOuH('arbre')).toBe(true);
		expect(commenceParVoyelleOuH('écureuil')).toBe(true);
		expect(commenceParVoyelleOuH('habille')).toBe(true);
		expect(commenceParVoyelleOuH('chien')).toBe(false);
		expect(dansListe('diner', INFINITIFS_NOMS)).toBe(true);
		expect(marqueLePluriel('chevaux')).toBe(true);
		expect(marqueLePluriel('quatre')).toBe(true);
		expect(marqueLePluriel('chien')).toBe(false);
		expect(SUFFIXE_DEMONSTRATIF.test('Regarde @ nuages-là.')).toBe(true);
		expect(SUFFIXE_DEMONSTRATIF.test('Il part là-bas.')).toBe(false);
		expect(SIGNAL_CES.test('Regardez @ oiseaux.')).toBe(true);
		expect(trouEnTete('  @ chien aboie.')).toBe(true);
		expect(trouEnTete('— @ chien aboie !')).toBe(true);
		expect(trouEnTete('Regarde @ chiens.')).toBe(false);
	});

	it('l’empreinte change dès qu’un caractère d’une phrase CE2 change', () => {
		const copie = structuredClone(HOMOPHONE_PAIRS);
		copie[0].phrasesA[0] = copie[0].phrasesA[0] + ' ';
		expect(empreintePaires(copie)).not.toBe(empreintePaires(HOMOPHONE_PAIRS));
	});

	it('l’empreinte des leçons change dès qu’un mot-clé ou l’étayage d’une leçon CE2 change', () => {
		const ce2 = IDS_CE2.map(lecon);
		const ref = empreinteLecons(ce2);
		expect(empreinteLecons([{ ...ce2[0], motsCles: ['autre'] }, ...ce2.slice(1)])).not.toBe(ref);
		expect(empreinteLecons([...ce2.slice(0, 4), { ...ce2[4], etayage: [] }])).not.toBe(ref);
	});
});

describe('#828 critère 1 : trois leçons CM1, au format des homophones du CE2', () => {
	for (const { id, options } of CONTRAT) {
		it(id, () => {
			const l = lecon(id);
			expect(getLessonsByCategory(ORTHO, 'cm1').map((x) => x.id)).toContain(id);
			expect(getLessonsByCategory(ORTHO, 'ce2').map((x) => x.id)).not.toContain(id);
			expect(l.levels).toEqual(['cm1']);
			expect(l.rubrique).toBe(RUBRIQUE);
			exigeNiveau(l, 'cm1');

			const vues = tirer(l, 'cm1', TIRAGES, 828);
			const attendus = [...options].sort();
			for (const v of vues) {
				expect(v.format, `${id} : item qui n'est pas un QCM`).toBe('qcm');
				expect([...(v.choix ?? [])].sort(), `${id} : choix ≠ les deux graphies`).toEqual(attendus);
				expect(options, `${id} : réponse hors des deux graphies`).toContain(v.reponse);
				expect(nbTrous(v.brut), `${id} : « ${v.brut} »`).toBe(1);
				expect(v.explication.trim(), `${id} : pas de critère après la réponse`).not.toBe('');
				for (const o of options)
					expect(
						citeEntreGuillemets(v.explication, o),
						`${id} : l'explication ne cite pas « ${o} »`,
					).toBe(true);
			}
			const reponses = new Set(vues.map((v) => v.reponse));
			for (const o of options) expect(reponses, `${id} : « ${o} » jamais tiré`).toContain(o);
		});
	}
});

describe('#828 critère 2 : une banque d’au moins 50 phrases par paire, équilibrée', () => {
	it('l’export suit l’ordre du contrat', () => {
		expect(pairesCm1().map((p) => p.id)).toEqual(CONTRAT.map((c) => c.id));
	});

	for (const { id } of CONTRAT) {
		it(id, () => {
			const p = paire(id);
			const total = p.phrasesA.length + p.phrasesB.length;
			expect(total, `${id} : banque trop petite`).toBeGreaterThanOrEqual(50);
			// « À peu près également » : chaque graphie porte au moins 40 % de la banque.
			expect(
				p.phrasesA.length / total,
				`${id} : trop peu de « ${p.options[0]} »`,
			).toBeGreaterThanOrEqual(0.4);
			expect(
				p.phrasesB.length / total,
				`${id} : trop peu de « ${p.options[1]} »`,
			).toBeGreaterThanOrEqual(0.4);
			const liste = toutes(p);
			expect(
				fautives(liste, (s) => nbTrous(s) !== 1),
				`${id} : pas exactement un trou`,
			).toEqual([]);
			// Doublon = même phrase à la casse, aux espaces et à l'apostrophe près, dans une
			// liste ou entre A et B (une phrase des deux côtés aurait deux réponses).
			const cle = (s: string): string => minus(s).replace(/\s+/g, ' ').trim();
			const vues = new Set<string>();
			const doublons = liste.filter((s) => {
				const k = cle(s);
				if (vues.has(k)) return true;
				vues.add(k);
				return false;
			});
			expect(doublons, `${id} : phrases en double`).toEqual([]);
		});
	}
});

describe('#828 critère 4 (partie mécanisable) : consigne de fiche faisable sur papier', () => {
	for (const { id, options } of CONTRAT) {
		it(id, () => {
			const consigne = consignePourNiveau(lecon(id).exerciseType, 'cm1') ?? '';
			for (const o of options)
				expect(citeEntreGuillemets(consigne, o), `consigne sans « ${o} » : ${consigne}`).toBe(true);
			expect(GESTE_ECRAN.test(consigne), `geste d'écran dans : ${consigne}`).toBe(false);
		});
	}
});

describe('#828 critère 8 : les deux options sont les deux graphies du contrat', () => {
	for (const { id, options } of CONTRAT)
		it(id, () => {
			expect(paire(id).options).toEqual(options);
		});
});

describe('#828 gate A : aucune phrase ne commence par le trou', () => {
	// Les boutons affichent les graphies en minuscules, et en tête de phrase la réponse
	// serait toujours « ce » (« Se » ne commence pas une phrase déclarative du CM1).
	for (const { id } of CONTRAT)
		it(id, () => {
			const p = paire(id);
			expect(fautives(toutes(p), trouEnTete)).toEqual([]);
		});
});

describe('#828 ce/se : forme des phrases', () => {
	const ID = 'fr-homophones-ce';

	it('critère 10 : après le trou d’une phrase « ce », jamais un mot qui en ferait un pronom', () => {
		const p = paire(ID);
		expect(fautives(p.phrasesA, (s) => dansListe(motApres(s), APRES_CE_PRONOM))).toEqual([]);
	});

	it('critère 10 : aucune phrase ne contient « c’est », « ce sont », « ce qui », « ce que »', () => {
		const p = paire(ID);
		expect(fautives(toutes(p), cePronom)).toEqual([]);
	});

	it('élision : le mot après le trou ne commence ni par une voyelle ni par h', () => {
		const p = paire(ID);
		const viole = (s: string): boolean => {
			const m = motApres(s);
			return m === '' || (commenceParVoyelleOuH(m) && !dansListe(m, H_ASPIRE));
		};
		expect(fautives(toutes(p), viole)).toEqual([]);
	});

	it('gate B : le mot après le trou n’est pas un infinitif qui est aussi un nom', () => {
		const p = paire(ID);
		expect(fautives(toutes(p), (s) => dansListe(motApres(s), INFINITIFS_NOMS))).toEqual([]);
	});

	it('gate C : après le trou d’une phrase « se », ni le, la, les, l’, lui, leur', () => {
		const p = paire(ID);
		expect(fautives(p.phrasesB, (s) => dansListe(motApres(s), APRES_SE_PRONOM))).toEqual([]);
	});

	/* Relecture du pédagogue (30/12) : « ce » + moment (« ce soir », « ce matin ») est
	   l'emploi le plus fréquent du démonstratif, et la banque n'en avait pas. */
	it(`gate H : au moins ${MIN_CE_MOMENT} phrases « ce » devant un nom de moment`, () => {
		const p = paire(ID);
		const moments = p.phrasesA.filter((s) => dansListe(motApres(s), MOMENTS));
		expect(moments.length, moments.join(' | ')).toBeGreaterThanOrEqual(MIN_CE_MOMENT);
	});
});

describe('#828 leur/leurs : forme des phrases', () => {
	const ID = 'fr-homophones-leur';

	it('critère 6 : après le trou d’une phrase « leurs », un mot qui marque le pluriel', () => {
		const p = paire(ID);
		expect(fautives(p.phrasesB, (s) => !marqueLePluriel(motApres(s)))).toEqual([]);
	});

	it('gate D : le mot après le trou n’est pas un nom invariable au pluriel', () => {
		const p = paire(ID);
		expect(fautives(toutes(p), (s) => dansListe(motApres(s), NOMS_INVARIABLES))).toEqual([]);
	});

	it('gate E : le mot avant le trou n’est pas le, la, les (pas de pronom possessif)', () => {
		const p = paire(ID);
		expect(fautives(toutes(p), (s) => dansListe(motAvant(s), AVANT_LEUR_POSSESSIF))).toEqual([]);
	});
});

describe('#828 ces/ses : forme des phrases', () => {
	const ID = 'fr-homophones-ces';

	it('déterminant pluriel des deux côtés : le mot après le trou marque le pluriel', () => {
		const p = paire(ID);
		expect(fautives(toutes(p), (s) => !marqueLePluriel(motApres(s)))).toEqual([]);
	});

	it('gate F : aucune phrase ne contient « -là » (ni « -ci »)', () => {
		const p = paire(ID);
		expect(fautives(toutes(p), (s) => SUFFIXE_DEMONSTRATIF.test(s))).toEqual([]);
	});

	it('gate G : au plus la moitié des phrases « ces » portent un mot-signal', () => {
		const p = paire(ID);
		const signalees = fautives(p.phrasesA, (s) => SIGNAL_CES.test(s));
		expect(p.phrasesA.length).toBeGreaterThan(0);
		expect(
			signalees.length / p.phrasesA.length,
			`${signalees.length} / ${p.phrasesA.length}`,
		).toBeLessThanOrEqual(SEUIL_SIGNAL_CES);
	});

	/* Relecture du pédagogue (30/12), biais bloquant : la PERSONNE du sujet donnait la
	   réponse. Tous les « ses » avaient un sujet nominal à la 3e personne, presque tous les
	   « ces » un sujet je, tu, nous, vous ou un impératif. Chaque côté doit donc porter
	   aussi la personne de l'autre. Seuil : environ un sixième d'une banque de 34. */
	it(`gate I : au moins ${MIN_CROISEMENT_PERSONNE} phrases « ses » avec je, tu, nous ou vous`, () => {
		const p = paire(ID);
		const croisees = p.phrasesB.filter(aPronomPersonnel12);
		expect(croisees.length, croisees.join(' | ')).toBeGreaterThanOrEqual(MIN_CROISEMENT_PERSONNE);
	});

	it(`gate J : au moins ${MIN_CROISEMENT_PERSONNE} phrases « ces » sans je, tu, nous, vous ni impératif`, () => {
		const p = paire(ID);
		const croisees = p.phrasesA.filter(
			(s) => !aPronomPersonnel12(s) && !dansListe(premierMot(s), IMPERATIFS),
		);
		expect(croisees.length, croisees.join(' | ')).toBeGreaterThanOrEqual(MIN_CROISEMENT_PERSONNE);
	});
});

describe('#828 critère 11 : aucune autre paire que les huit prévues', () => {
	it('rubrique « Les homophones » au CM1 : les cinq du CE2 et les trois nouvelles', () => {
		const ids = getLessonsByCategory(ORTHO, 'cm1')
			.filter((l) => l.rubrique === RUBRIQUE)
			.map((l) => l.id);
		expect([...ids].sort()).toEqual([...IDS_CE2, ...CONTRAT.map((c) => c.id)].sort());
	});

	it('aucune graphie des paires du CM2 ou de la 6e dans les options', () => {
		const INTERDITS = [
			"c'est",
			"s'est",
			'la',
			"l'a",
			'là',
			'quel',
			"qu'elle",
			'sans',
			"s'en",
			'dont',
			'donc',
		];
		const options = [...HOMOPHONE_PAIRS, ...pairesCm1()].flatMap((p) =>
			p.options.map((o) => `${p.id} : ${minus(o)}`),
		);
		expect(options.filter((o) => INTERDITS.some((x) => o.endsWith(`: ${x}`)))).toEqual([]);
	});
});

describe('#828 critère 12 : les cinq leçons du CE2 ne changent pas (vert)', () => {
	it('cinq paires CE2, données identiques à celles d’avant #828', () => {
		expect(HOMOPHONE_PAIRS.map((p) => p.id)).toEqual(IDS_CE2);
		expect(empreintePaires(HOMOPHONE_PAIRS)).toBe(EMPREINTE_PAIRES_CE2);
	});

	it('libellé, niveaux, consigne, étayage et mots-clés des cinq leçons CE2 identiques', () => {
		expect(empreinteLecons(IDS_CE2.map(lecon))).toBe(EMPREINTE_LECONS_CE2);
	});
});

describe('#828 étayage et mots-clés des trois leçons', () => {
	for (const { id, options, motCle } of CONTRAT)
		it(id, () => {
			const l = lecon(id);
			expect(l.etayage?.length ?? 0, `${id} : pas d'étayage`).toBeGreaterThan(0);
			for (const e of l.etayage ?? []) {
				const c = e.contenu;
				const texte = [c.titre, c.regle ?? '', ...(c.etapes ?? [])].join(' ');
				expect(texte.trim()).not.toBe('');
				for (const o of options)
					expect(contientMot(texte, o), `${id} : l'étayage ne cite pas « ${o} »`).toBe(true);
			}
			expect(l.motsCles?.[0]).toBe(motCle);
		});
});
