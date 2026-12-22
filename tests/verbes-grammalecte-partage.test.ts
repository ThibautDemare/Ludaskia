/* ============================================================
   #797 — verbes Grammalecte, SECONDE passe : ce que les autres formes justes
   (`variantes` / `answers`) deviennent hors du parcours de l'enfant.

   Attendus dérivés des critères gelés de #797 et du principe acté par le
   mainteneur, pas du code :
   - une forme PRODUITE par l'appli (conjugaison d'un verbe de liste) accepte
     toutes les formes justes du dictionnaire ; une forme TAPÉE par le parent est
     comparée à l'identique ;
   - la forme principale (affichée, lue, en tuiles) est la traditionnelle ;
   - critère 5 : l'une ou l'autre forme est comptée juste, en mot caché comme en
     dictée ; critère 6 (négatif) : rien d'autre ;
   - critère 7 : l'aperçu signale l'autre forme ; critère 8 : un pronom sans forme
     est expliqué (message qui se lit seul, pronoms dans l'ordre des puces) ;
   - critère 3 : une archive dont l'empreinte ne correspond pas est refusée, et
     jamais mise en cache.
   Pour le lien partagé, la règle de #734 (critère 39) : un champ hors liste
   blanche fait écarter et NOMMER le mot, ou refuser l'envoi chez l'encadrant ;
   jamais un lien refusé chez l'enfant, jamais une forme perdue en silence.

   Exemples réels du lexique : « étiqueter » (étiquette / étiquète), « payer »
   (paie / paye), « asseoir » (assied / assoit), « falloir » (il faut, seul).
   Indices de pronoms : 0 je, 1 tu, 2 il, 3 nous, 4 vous, 5 ils.
   ============================================================ */
import { Buffer } from 'node:buffer';
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { checkAnswer, type Exercise } from '../src/core/exercise';
import { genExerciseOrtho } from '../src/core/orthographe/exercise';
import { ciblesDeListe } from '../src/core/orthographe/dictee-cibles';
import { ciblesAbsentes, segmenterTexte } from '../src/core/orthographe/dictee-texte';
import { createListe, emptyOrthoState } from '../src/core/orthographe/store';
import type { ModeOrtho, MotOrtho, VerbeConfig } from '../src/core/orthographe/types';
import {
	libelleVariantes,
	messagePersonnesSansForme,
	personnesSansForme,
} from '../src/core/orthographe/verbes';
import { etatHorsRotation } from '../src/core/revision';
import { initProfiles, touchActiveProfile } from '../src/core/profiles';
import { setOnDataWrite } from '../src/core/storage';
import { encoder, type Decodage } from '../src/core/partage/codec';
import { composerDictee } from '../src/core/partage/composition';
import { motDicteeDepuis, motsDicteeListe } from '../src/core/partage/dictees';
import {
	decoderEnvoi,
	encoderEnvoi,
	envoiEnJson,
	type Envoi,
	type MotDictee,
} from '../src/core/partage/envoi';
import { preparerPassage } from '../src/core/partage/passage';
import { displayPronoun } from '../src/data/francais/conjugaison';
import {
	lookupConjugaison,
	type Conjugaison,
	type FormesConjuguees,
} from '../src/data/francais/verbs-lookup';

beforeEach(() => {
	localStorage.clear();
	setOnDataWrite(touchActiveProfile);
	initProfiles();
});

/* ---------- Outils ---------- */

async function conjugaison(infinitif: string): Promise<Conjugaison> {
	const c = await lookupConjugaison(infinitif, 'present');
	if (!c) throw new Error(`« ${infinitif} » introuvable dans le lexique`);
	return c;
}

const verbe = (infinitif: string, pronoms: number[], complement?: string): VerbeConfig => ({
	kind: 'verbe',
	infinitif,
	pronoms,
	temps: ['present'],
	...(complement ? { complement } : {}),
});

/** Cible verbe construite à la main (« il » + forme), indépendante du générateur. */
function cible(mot: string, variantes?: string[]): MotOrtho {
	return {
		id: 'v:test#present#2',
		mot,
		...(variantes !== undefined ? { variantes } : {}),
		contexte: { avant: 'il ', apres: '' },
		entourage: [],
		atelierFait: false,
		validation: { motCache: false, tuiles: false, dictee: false },
		revision: etatHorsRotation(),
		origine: 'verbe',
	};
}

/** Espaces insécables ramenés à l'espace simple : on lit le message, pas sa typographie. */
const lisible = (s: string): string => s.replace(/[\u00a0\u202f]/g, ' ');

const ID_ENVOI = 'VariantesT01';
const LIBELLE = 'Verbes de la semaine';

function envoiDictee(mots: MotDictee[]): Envoi {
	return { id: ID_ENVOI, libelle: LIBELLE, nature: 'dictee', mots };
}

function envoiLecon(exercices: Exercise[]): Envoi {
	return {
		id: ID_ENVOI,
		libelle: LIBELLE,
		nature: 'lecon',
		niveau: 'ce2',
		blocs: [{ lecon: 'fr-ortho-test', exercices }],
	};
}

const verdict = (d: Decodage<unknown>): string => (d.ok ? 'accepté' : `refusé (${d.raison})`);

/** Ce qu'un lien TRAFIQUÉ ferait arriver chez l'enfant : un JSON forgé, encodé tel quel. */
async function ouvrirForge(json: Record<string, unknown>): Promise<Decodage<Envoi>> {
	return decoderEnvoi(await encoder('envoi', json));
}

function jsonDictee(mot: Record<string, unknown>): Record<string, unknown> {
	return { id: ID_ENVOI, libelle: LIBELLE, nature: 'dictee', mots: [mot] };
}

function jsonLecon(exercice: Record<string, unknown>): Record<string, unknown> {
	return {
		id: ID_ENVOI,
		libelle: LIBELLE,
		nature: 'lecon',
		niveau: 'ce2',
		blocs: [{ lecon: 'fr-ortho-test', exercices: [exercice] }],
	};
}

/* ============================================================
   §1 Fonctions pures du formulaire (critères 7 et 8)
   ============================================================ */
describe('personnesSansForme — pronoms qu’un verbe ne conjugue pas', () => {
	it('« falloir » (vrai lexique) : tous sauf « il »', async () => {
		expect(personnesSansForme((await conjugaison('falloir')).formes)).toEqual([0, 1, 3, 4, 5]);
	});

	it('« pleuvoir » (vrai lexique) : « il » et « ils » ont une forme, les autres non', async () => {
		expect(personnesSansForme((await conjugaison('pleuvoir')).formes)).toEqual([0, 1, 3, 4]);
	});

	it('verbe complet : aucun ; six formes vides : les six, dans l’ordre', async () => {
		expect(personnesSansForme((await conjugaison('étiqueter')).formes)).toEqual([]);
		const vides: FormesConjuguees = ['', '', '', '', '', ''];
		expect(personnesSansForme(vides)).toEqual([0, 1, 2, 3, 4, 5]);
	});

	it('bornes : seule la première, puis seule la dernière personne sans forme', () => {
		expect(personnesSansForme(['', 'a', 'a', 'a', 'a', 'a'])).toEqual([0]);
		expect(personnesSansForme(['a', 'a', 'a', 'a', 'a', ''])).toEqual([5]);
	});
});

describe('messagePersonnesSansForme — critère 8 : le pronom grisé est expliqué', () => {
	const ATTENDU_FALLOIR = '« falloir » ne se conjugue pas avec : je, tu, nous, vous, ils.';

	it('« falloir » : le verbe et chaque pronom nommés, dans l’ordre des puces', async () => {
		const sans = personnesSansForme((await conjugaison('falloir')).formes);
		expect(lisible(messagePersonnesSansForme('falloir', sans))).toBe(ATTENDU_FALLOIR);
	});

	it('pronoms passés dans le désordre : rendus dans l’ordre je, tu, il, nous, vous, ils', () => {
		const desordre = Object.freeze([5, 0, 4, 1, 3]);
		expect(lisible(messagePersonnesSansForme('falloir', desordre))).toBe(ATTENDU_FALLOIR);
		// La liste de l'appelant n'est pas réordonnée sur place.
		expect(desordre).toEqual([5, 0, 4, 1, 3]);
	});

	it('le verbe est rogné : la saisie du parent garde ses espaces, pas le message', () => {
		expect(lisible(messagePersonnesSansForme('  falloir  ', [0, 1, 3, 4, 5]))).toBe(
			ATTENDU_FALLOIR,
		);
	});

	it('un seul pronom : nommé seul, sans virgule', () => {
		expect(lisible(messagePersonnesSansForme('pleuvoir', [3]))).toBe(
			'« pleuvoir » ne se conjugue pas avec : nous.',
		);
	});

	it('aucune personne sans forme : chaîne vide (aucun message affiché)', () => {
		expect(messagePersonnesSansForme('manger', [])).toBe('');
	});
});

describe('libelleVariantes — critère 7 : l’aperçu signale l’autre forme', () => {
	it('« étiqueter » (vrai lexique), il et ils : « il étiquète, ils étiquètent »', async () => {
		expect(libelleVariantes(await conjugaison('étiqueter'), [2, 5])).toBe(
			'il étiquète, ils étiquètent',
		);
	});

	it('« payer » (vrai lexique), je : « je paye » (la traditionnelle « paie » n’y figure pas)', async () => {
		expect(libelleVariantes(await conjugaison('payer'), [0])).toBe('je paye');
	});

	it('élision devant voyelle : « asseoir », je → « j’assois », pas « je assois »', () => {
		const asseoir: Conjugaison = {
			formes: ['assieds', 'assieds', 'assied', 'asseyons', 'asseyez', 'asseyent'],
			variantes: [['assois'], ['assois'], ['assoit'], ['assoyons'], ['assoyez'], ['assoient']],
		};
		expect(libelleVariantes(asseoir, [0, 2])).toBe("j'assois, il assoit");
	});

	it('seuls les pronoms demandés : « nous étiquetons » n’a pas de variante → chaîne vide', async () => {
		const etiqueter = await conjugaison('étiqueter');
		expect(libelleVariantes(etiqueter, [3])).toBe('');
		expect(libelleVariantes(etiqueter, [])).toBe('');
	});

	it('critère 6 : « sortir » n’a aucune autre forme, à aucune personne', async () => {
		expect(libelleVariantes(await conjugaison('sortir'), [0, 1, 2, 3, 4, 5])).toBe('');
	});

	it('plusieurs variantes pour une personne : toutes citées', () => {
		const deux: Conjugaison = {
			formes: ['a', 'b', 'c', 'd', 'e', 'f'],
			variantes: [[], [], ['cx', 'cy'], [], [], []],
		};
		expect(libelleVariantes(deux, [2])).toBe('il cx, il cy');
	});
});

/* ============================================================
   §2 Correction : `answers` sur dictée et mot caché, jamais en tuiles
   ============================================================ */
describe('checkAnswer — critères 5 et 6 sur un exercice construit à la main', () => {
	it.each(['dictee', 'motCache'] as const)(
		'%s : TOUTES les formes de `answers` sont justes, pas seulement la première',
		(type) => {
			const ex: Exercise = { type, answer: 'principale', answers: ['autre', 'troisieme'] };
			expect(checkAnswer(ex, 'principale')).toBe(true);
			expect(checkAnswer(ex, 'autre')).toBe(true);
			expect(checkAnswer(ex, 'troisieme')).toBe(true);
		},
	);

	it.each(['dictee', 'motCache'] as const)(
		'%s : rien d’autre n’est juste (préfixe, concaténation, liste vide)',
		(type) => {
			const ex: Exercise = { type, answer: 'paie', answers: ['paye'] };
			expect(checkAnswer(ex, 'pay')).toBe(false);
			expect(checkAnswer(ex, 'paiepaye')).toBe(false);
			expect(checkAnswer(ex, 'paye, paie')).toBe(false);
			expect(checkAnswer(ex, '')).toBe(false);
			const sansAutre: Exercise = { type, answer: 'paie', answers: [] };
			expect(checkAnswer(sansAutre, 'paye')).toBe(false);
		},
	);
});

describe('genExerciseOrtho — la cible porte ses variantes jusqu’à l’exercice', () => {
	const assied = cible('assied', ['assoit']);

	it.each<ModeOrtho>(['dictee', 'motCache'])(
		'%s : `answers` reprend les variantes, `answer` reste la traditionnelle',
		(mode) => {
			const ex = genExerciseOrtho(assied, mode);
			expect(ex).toMatchObject({ type: mode, answer: 'assied', answers: ['assoit'] });
			expect(checkAnswer(ex, 'assoit')).toBe(true);
			expect(checkAnswer(ex, 'assied')).toBe(true);
			expect(checkAnswer(ex, 'assoient')).toBe(false);
		},
	);

	it('tuiles : aucun `answers`, et la variante n’y est pas juste', () => {
		const ex = genExerciseOrtho(assied, 'tuiles');
		expect(ex.type).toBe('tuiles');
		expect(Object.keys(ex)).not.toContain('answers');
		expect(checkAnswer(ex, 'assoit')).toBe(false);
	});

	it.each<ModeOrtho>(['dictee', 'motCache'])(
		'%s : sans variante (absente ou []), aucune clé `answers` — une forme tapée par le parent reste unique',
		(mode) => {
			for (const mot of [cible('clé'), cible('clé', [])]) {
				const ex = genExerciseOrtho(mot, mode);
				expect(Object.keys(ex)).not.toContain('answers');
				expect(checkAnswer(ex, 'clef')).toBe(false);
			}
		},
	);

	it('l’exercice ne partage pas le tableau de la cible : le modifier ne touche pas la banque', () => {
		const mot = cible('paie', ['paye']);
		const ex = genExerciseOrtho(mot, 'dictee');
		if (ex.type !== 'dictee' || !ex.answers) throw new Error('answers attendu');
		ex.answers.push('pai');
		expect(mot.variantes).toEqual(['paye']);
	});
});

/* ============================================================
   §3 Partage par lien
   ============================================================ */
describe('lien « leçon » — un exercice à `answers` voyage sans rien perdre', () => {
	it.each<ModeOrtho>(['dictee', 'motCache', 'tuiles'])(
		'%s produit par genExerciseOrtho (avec, sans, ou [] variantes) : encodé puis décodé à l’identique',
		async (mode) => {
			const exercices = [cible('assied', ['assoit']), cible('clé'), cible('clé', [])].map((m) =>
				genExerciseOrtho(m, mode),
			);
			const envoi = envoiLecon(exercices);
			const lu = await decoderEnvoi(await encoderEnvoi(envoi));
			expect(verdict(lu)).toBe('accepté');
			if (!lu.ok) return;
			expect(lu.valeur).toEqual(envoi);
		},
	);

	it('décodé, l’exercice accepte encore la variante chez l’enfant', async () => {
		const envoi = envoiLecon([genExerciseOrtho(cible('étiquette', ['étiquète']), 'dictee')]);
		const lu = await decoderEnvoi(await encoderEnvoi(envoi));
		if (!lu.ok || lu.valeur.nature !== 'lecon') throw new Error(verdict(lu));
		const ex = lu.valeur.blocs[0].exercices[0];
		expect(checkAnswer(ex, 'étiquète')).toBe(true);
		expect(checkAnswer(ex, 'étiquete')).toBe(false);
	});

	it.each(['dictee', 'motCache'])(
		'%s : `answers` trafiqué (5 formes, forme vide, chiffre, balise, liste vide) → lien refusé',
		async (type) => {
			const cas: unknown[] = [['a', 'b', 'c', 'd', 'e'], [''], ['pay3'], ['<b>paye</b>'], []];
			for (const answers of cas) {
				const d = await ouvrirForge(jsonLecon({ type, answer: 'paie', answers }));
				expect(verdict(d), JSON.stringify(answers)).toBe('refusé (schema)');
			}
			// Témoin : la même forme, licite, passe — le refus vient bien de `answers`.
			const ok = await ouvrirForge(jsonLecon({ type, answer: 'paie', answers: ['paye'] }));
			expect(verdict(ok)).toBe('accepté');
		},
	);

	it('tuiles : `answers` n’est pas un champ du format, un lien qui en porte est refusé', async () => {
		const d = await ouvrirForge(
			jsonLecon({
				type: 'tuiles',
				answer: 'paie',
				lettres: ['p', 'a', 'i', 'e'],
				answers: ['paye'],
			}),
		);
		expect(verdict(d)).toBe('refusé (schema)');
	});
});

describe('lien « dictée » — un mot à variantes voyage sans rien perdre', () => {
	const MOTS: MotDictee[] = [
		{ mot: 'étiquette', contexte: { avant: 'il ', apres: ' les pots' }, variantes: ['étiquète'] },
		{ mot: 'assieds', contexte: { avant: "j'", apres: '' }, variantes: ['assois'] },
		{ mot: 'bateau' },
	];

	it('aller-retour encodage/décodage : variantes, contexte et ordre intacts', async () => {
		const envoi = envoiDictee(MOTS);
		const lu = await decoderEnvoi(await encoderEnvoi(envoi));
		expect(verdict(lu)).toBe('accepté');
		if (!lu.ok) return;
		expect(lu.valeur).toEqual(envoi);
	});

	it('le passage remet à l’enfant chaque mot avec ses variantes', async () => {
		const lu = await decoderEnvoi(await encoderEnvoi(envoiDictee(MOTS)));
		if (!lu.ok) throw new Error(verdict(lu));
		const p = preparerPassage(lu.valeur);
		if (!p.ok) throw new Error(`passage refusé (${p.raison})`);
		expect(p.dictee?.map((i) => i.mot.variantes)).toEqual([['étiquète'], ['assois'], undefined]);
	});

	it('variantes trafiquées (5 formes, forme vide, chiffre, espace en tête, liste vide) → lien refusé', async () => {
		const cas: unknown[] = [
			['paye', 'paies', 'payes', 'paient', 'payent'],
			[''],
			['pay3'],
			[' paye'],
			[],
		];
		for (const variantes of cas) {
			const d = await ouvrirForge(jsonDictee({ mot: 'paie', variantes }));
			expect(verdict(d), JSON.stringify(variantes)).toBe('refusé (schema)');
		}
		const ok = await ouvrirForge(jsonDictee({ mot: 'paie', variantes: ['paye'] }));
		expect(verdict(ok)).toBe('accepté');
	});

	it('motDicteeDepuis : apostrophe typographique et espaces d’une variante ramenés à la liste blanche', () => {
		expect(motDicteeDepuis({ mot: 'aujourd’hui', variantes: [' aujourd’hui-là '] })).toEqual({
			mot: "aujourd'hui",
			variantes: ["aujourd'hui-là"],
		});
	});

	it('motDicteeDepuis : une liste de variantes vide ne laisse aucune clé `variantes` (le lien l’exigerait non vide)', () => {
		expect(motDicteeDepuis({ mot: 'paie', variantes: [] })).toStrictEqual({ mot: 'paie' });
	});

	it('motDicteeDepuis : variante hors liste blanche ou vide → le mot est ÉCARTÉ (null), pas amputé', () => {
		expect(motDicteeDepuis({ mot: 'paie', variantes: ['pay3'] })).toBeNull();
		expect(motDicteeDepuis({ mot: 'paie', variantes: ['<i>paye</i>'] })).toBeNull();
		expect(motDicteeDepuis({ mot: 'paie', variantes: [''] })).toBeNull();
		expect(motDicteeDepuis({ mot: 'paie', variantes: ['paye', '   '] })).toBeNull();
	});

	// #734 critère 39 : un mot qu'un lien ne peut pas porter est ÉCARTÉ et NOMMÉ chez l'encadrant
	// (`ecartes`). `motDicteeDepuis` le promet en propres termes : « même décision que le
	// décodage ». Or le décodage refuse 5 variantes : le mot devrait donc être écarté.
	// Écart trouvé par ce test (le mot était GARDÉ, et tout l'envoi tombait ensuite en `format`
	// chez l'encadrant sans nommer le mot fautif), corrigé dans la même PR : la composition et le
	// décodage partagent désormais le schéma `variantesMot` (`core/partage/textes.ts`).
	it('critère 39 (#734) : 5 variantes → le mot est écarté, comme au décodage', () => {
		const m = motDicteeDepuis({ mot: 'paie', variantes: ['a', 'b', 'c', 'd', 'e'] });
		expect(m).toBeNull();
	});

	it('5 variantes : aucun lien ne sort — refus chez l’encadrant, jamais chez l’enfant', () => {
		const m = motDicteeDepuis({ mot: 'paie', variantes: ['a', 'b', 'c', 'd', 'e'] });
		if (m === null) return; // écarté : rien ne part, c'est l'issue attendue ci-dessus
		const c = composerDictee({ mots: [m], lecon: 'liste-test', libelle: LIBELLE, id: ID_ENVOI });
		expect(c.ok ? 'lien produit' : `refusé (${c.raison})`).toBe('refusé (format)');
	});
});

describe('liste personnalisée « étiqueter » (il, ils) → motsDicteeListe → lien', () => {
	it('les mots portent leurs variantes ; ecartes et nonConjugues restent vides', async () => {
		const state = emptyOrthoState();
		const liste = createListe(state, 'Verbes', [], undefined, [verbe('étiqueter', [2, 5])]);
		const r = await motsDicteeListe(state, liste.id);
		if (!r) throw new Error('liste introuvable');
		expect(r.mots).toMatchObject([
			{ mot: 'étiquette', variantes: ['étiquète'] },
			{ mot: 'étiquettent', variantes: ['étiquètent'] },
		]);
		expect(r.ecartes).toEqual([]);
		expect(r.nonConjugues).toEqual([]);
	});

	it('ces mots voyagent : composés, encodés, décodés à l’identique', async () => {
		const state = emptyOrthoState();
		const liste = createListe(state, 'Verbes', [], undefined, [verbe('étiqueter', [2, 5])]);
		const r = await motsDicteeListe(state, liste.id);
		if (!r) throw new Error('liste introuvable');
		const c = composerDictee({ mots: r.mots, lecon: liste.id, libelle: LIBELLE, id: ID_ENVOI });
		if (!c.ok) throw new Error(`composition refusée (${c.raison})`);
		const lu = await decoderEnvoi(await encoderEnvoi(c.envoi));
		expect(verdict(lu)).toBe('accepté');
		if (!lu.ok || lu.valeur.nature !== 'dictee') return;
		expect(lu.valeur.mots).toEqual(r.mots);
		expect(lu.valeur.mots.map((m) => m.variantes)).toEqual([['étiquète'], ['étiquètent']]);
	});

	it('un pronom SANS variante (nous) à côté : son mot n’a pas de `variantes`, et l’envoi passe', async () => {
		const state = emptyOrthoState();
		const liste = createListe(state, 'Verbes', [], undefined, [verbe('étiqueter', [2, 3, 5])]);
		const r = await motsDicteeListe(state, liste.id);
		if (!r) throw new Error('liste introuvable');
		const nous = r.mots.find((m) => m.mot === 'étiquetons');
		expect(nous, 'nous étiquetons').toBeDefined();
		expect(Object.keys(nous ?? {})).not.toContain('variantes');
		const c = composerDictee({ mots: r.mots, lecon: liste.id, libelle: LIBELLE, id: ID_ENVOI });
		expect(c.ok ? 'composé' : `refusé (${c.raison})`).toBe('composé');
	});

	it('critère 6 : « sortir » (il) n’emporte aucune variante dans le lien', async () => {
		const state = emptyOrthoState();
		const liste = createListe(state, 'Verbes', [], undefined, [verbe('sortir', [2])]);
		const r = await motsDicteeListe(state, liste.id);
		expect(r?.mots).toHaveLength(1);
		expect(r?.mots[0].mot).toBe('sort');
		expect(Object.keys(r?.mots[0] ?? {})).not.toContain('variantes');
	});
});

/* ---------- Gate : chaque forme du lexique livré peut voyager ---------- */

const DOSSIER_VERBES = 'src/data/francais/verbs';

interface EntreeLivree {
	present: string[];
	variantes?: { present: string[][] };
}

/** Écarts : une personne conjuguée dont la cible (forme + variantes) ne passerait pas le lien. */
function ecartsVoyage(shard: Record<string, EntreeLivree>): string[] {
	const ecarts: string[] = [];
	const mots: MotDictee[] = [];
	for (const [cle, e] of Object.entries(shard)) {
		e.present.forEach((forme, p) => {
			if (!forme) return;
			const variantes = e.variantes?.present[p] ?? [];
			const m = motDicteeDepuis({
				mot: forme,
				contexte: { avant: displayPronoun(p, forme), apres: '' },
				variantes,
			});
			if (!m) ecarts.push(`${cle} (${p}) : écarté par la liste blanche`);
			else if ((m.variantes ?? []).length !== variantes.length)
				ecarts.push(`${cle} (${p}) : variantes perdues`);
			else mots.push(m);
		});
	}
	// Le plafond de variantes ne se voit qu'à l'encodage : par paquets de 60 mots (plafond d'un envoi).
	for (let i = 0; i < mots.length; i += 60) {
		const paquet = mots.slice(i, i + 60);
		try {
			envoiEnJson(envoiDictee(paquet));
		} catch {
			for (const m of paquet) {
				try {
					envoiEnJson(envoiDictee([m]));
				} catch {
					ecarts.push(`${m.mot} : refusé à l'encodage`);
				}
			}
		}
	}
	return ecarts;
}

describe('gate — toute conjugaison du lexique livré peut partir dans un lien', () => {
	it('aucune forme ni variante écartée, aucun envoi refusé (plafond de 4 variantes compris)', () => {
		const ecarts: string[] = [];
		for (const f of readdirSync(DOSSIER_VERBES).filter((n) => /^verbs-\d+\.json$/.test(n))) {
			const shard = JSON.parse(readFileSync(join(DOSSIER_VERBES, f), 'utf8')) as Record<
				string,
				EntreeLivree
			>;
			ecarts.push(...ecartsVoyage(shard).map((e) => `${f} : ${e}`));
		}
		expect(ecarts.slice(0, 20)).toEqual([]);
	});

	it('la gate voit une variante hors liste blanche, et un verbe à 5 variantes', () => {
		const forge: Record<string, EntreeLivree> = {
			payer: {
				present: ['paie', 'paies', 'paie', 'payons', 'payez', 'paient'],
				variantes: { present: [['pay3'], [], [], [], [], []] },
			},
			trop: {
				present: ['', '', 'trope', '', '', ''],
				variantes: { present: [[], [], ['ta', 'tb', 'tc', 'td', 'te'], [], [], []] },
			},
		};
		const ecarts = ecartsVoyage(forge);
		expect(ecarts.some((e) => e.startsWith('payer (0)'))).toBe(true);
		expect(ecarts.some((e) => e.includes('trop'))).toBe(true);
	});
});

/* ============================================================
   §4 Dictée de texte : une variante écrite dans le texte compte
   ============================================================ */
describe('dictée de texte — la variante d’un pronom DEMANDÉ compte comme la cible', () => {
	it('« étiqueter » (il) : un texte qui écrit « il étiquète » contient le verbe', async () => {
		const cibles = await ciblesDeListe([], [verbe('étiqueter', [2])]);
		expect(ciblesAbsentes('Il étiquète les pots de confiture.', cibles)).toEqual([]);
		expect(ciblesAbsentes('Il étiquette les pots de confiture.', cibles)).toEqual([]);
		const marques = segmenterTexte('Il étiquète les pots.', cibles)
			.flat()
			.filter((s) => s.cible)
			.map((s) => s.texte);
		expect(marques).toEqual(['étiquète']);
	});

	it('« balayer » (il) : « il balaye » comme « il balaie »', async () => {
		const cibles = await ciblesDeListe([], [verbe('balayer', [2])]);
		expect(ciblesAbsentes('Le soir, il balaye la cour.', cibles)).toEqual([]);
		expect(ciblesAbsentes('Le soir, il balaie la cour.', cibles)).toEqual([]);
	});

	it('négatif : la variante d’un pronom NON demandé ne compte pas (« étiquète » pour nous)', async () => {
		const cibles = await ciblesDeListe([], [verbe('étiqueter', [3])]);
		expect(ciblesAbsentes('Il étiquète les pots.', cibles)).toHaveLength(1);
		expect(ciblesAbsentes('Nous étiquetons les pots.', cibles)).toEqual([]);
	});

	it('critère 6 : « sortir » (il) — « il sortit » ne compte pas', async () => {
		const cibles = await ciblesDeListe([], [verbe('sortir', [2])]);
		expect(ciblesAbsentes('Hier, il sortit du bois.', cibles)).toHaveLength(1);
		expect(ciblesAbsentes('Il sort du bois.', cibles)).toEqual([]);
	});
});

/* ============================================================
   §5 Source du lexique (tools/lexique/grammalecte.mjs) — critère 3
   ============================================================ */

const chargerModule = () => import('../tools/lexique/grammalecte.mjs');

/* CRC-32 (zip) : l'archive forgée est un VRAI zip, lisible. Sans ça, c'est l'illisibilité qui la
   ferait refuser, et un test « archive refusée » passerait même sans contrôle d'empreinte. */
function crc32(octets: Uint8Array): number {
	let c = ~0;
	for (const o of octets) {
		c ^= o;
		for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
	}
	return ~c >>> 0;
}

/** Zip minimal, une entrée STOCKÉE (méthode 0) : en-tête local, données, répertoire central. */
function zipUneEntree(nom: string, contenu: string): Uint8Array {
	const nomOctets = Buffer.from(nom, 'utf8');
	const donnees = Buffer.from(contenu, 'utf8');
	const crc = crc32(donnees);
	const local = Buffer.alloc(30);
	local.writeUInt32LE(0x04034b50, 0);
	local.writeUInt16LE(20, 4);
	local.writeUInt32LE(crc, 14);
	local.writeUInt32LE(donnees.length, 18);
	local.writeUInt32LE(donnees.length, 22);
	local.writeUInt16LE(nomOctets.length, 26);
	const central = Buffer.alloc(46);
	central.writeUInt32LE(0x02014b50, 0);
	central.writeUInt16LE(20, 4);
	central.writeUInt16LE(20, 6);
	central.writeUInt32LE(crc, 16);
	central.writeUInt32LE(donnees.length, 20);
	central.writeUInt32LE(donnees.length, 24);
	central.writeUInt16LE(nomOctets.length, 28);
	central.writeUInt32LE(0, 42);
	const debutCentral = local.length + nomOctets.length + donnees.length;
	const tailleCentral = central.length + nomOctets.length;
	const fin = Buffer.alloc(22);
	fin.writeUInt32LE(0x06054b50, 0);
	fin.writeUInt16LE(1, 8);
	fin.writeUInt16LE(1, 10);
	fin.writeUInt32LE(tailleCentral, 12);
	fin.writeUInt32LE(debutCentral, 16);
	return new Uint8Array(Buffer.concat([local, nomOctets, donnees, central, nomOctets, fin]));
}

const TEXTE_ALTERE = '# lexique altéré\nid\tfid\tFlexion\n1\t1\tpiégé\tpiéger\tv1 ipre 3sg\n';

describe('critère 3 — chargerLexique refuse une archive dont l’empreinte ne correspond pas', () => {
	let dossier = '';

	beforeEach(() => {
		dossier = mkdtempSync(join(tmpdir(), 'ludaskia-lexique-797-'));
	});

	afterEach(() => {
		vi.unstubAllGlobals();
		rmSync(dossier, { recursive: true, force: true });
	});

	it('précondition : l’archive forgée est un zip lisible qui contient bien le fichier attendu', async () => {
		const { GRAMMALECTE, extraireDuZip } = await chargerModule();
		const zip = zipUneEntree(GRAMMALECTE.fichier, TEXTE_ALTERE);
		expect(extraireDuZip(zip, GRAMMALECTE.fichier).toString('utf8')).toBe(TEXTE_ALTERE);
	});

	it('archive altérée EN CACHE : erreur, aucun texte rendu, aucun appel réseau', async () => {
		const { GRAMMALECTE, chargerLexique } = await chargerModule();
		const reseau = vi.fn(() => {
			throw new Error('réseau interdit dans ce test');
		});
		vi.stubGlobal('fetch', reseau);
		const nomArchive = String(GRAMMALECTE.url).split('/').pop() ?? '';
		writeFileSync(join(dossier, nomArchive), zipUneEntree(GRAMMALECTE.fichier, TEXTE_ALTERE));

		let texte: unknown = 'non appelé';
		await expect(
			(async () => {
				texte = await chargerLexique(dossier);
			})(),
		).rejects.toThrow(Error);
		expect(texte, 'aucun texte ne doit sortir').toBe('non appelé');
		// Le cache a été lu : s'il ne l'était pas, c'est le réseau qui aurait été tenté.
		expect(reseau).not.toHaveBeenCalled();
	});

	it('sans cache, octets altérés reçus du réseau : erreur, et RIEN n’est écrit dans le cache', async () => {
		const { GRAMMALECTE, chargerLexique } = await chargerModule();
		const zip = zipUneEntree(GRAMMALECTE.fichier, TEXTE_ALTERE);
		const reseau = vi.fn(async () => ({
			ok: true,
			status: 200,
			arrayBuffer: async () => zip.buffer.slice(zip.byteOffset, zip.byteOffset + zip.byteLength),
		}));
		vi.stubGlobal('fetch', reseau);
		const cache = join(dossier, 'cache');

		await expect(chargerLexique(cache)).rejects.toThrow(Error);
		expect(reseau).toHaveBeenCalledTimes(1);
		expect(existsSync(cache) ? readdirSync(cache) : [], 'cache après refus').toEqual([]);
		expect(readdirSync(dossier)).toEqual([]);
	});
});
