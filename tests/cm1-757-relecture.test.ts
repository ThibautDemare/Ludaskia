/* ============================================================
   #757 — gates issus des relectures du 28/12/2026 (règle de sortie #585, destin « gate »).

   Sources : `pedagogue-primaire`, `redacteur-contenu-francais`, `relecteur-accessibilite`,
   consignées dans la liste de corrections du 28/12/2026. Seules les remontées
   MÉCANISABLES sont ici ; celles qui relèvent du jugement (B2, B4, B5, B10) ou de l'e2e
   (C2) n'y sont pas. La lecture « COD » du TTS (C1) est dans `tts-text.test.ts`.

   - B1 : aucune règle absolue sur les pronoms sujets (« ils ne remplacent jamais un
     complément » est faux : « Je pense à elle ») ; l'explication du distracteur sujet
     parle de CETTE phrase (« ici ») ;
   - B3 : les quatre phrases proposées remplacent toutes le groupe par un pronom : la
     question demande laquelle le fait « correctement » (ou « bien ») ;
   - B6 : pas de « à « à quelqu'un » » (lu « à à quelqu'un ») ; l'explication de la
     leçon 2 dit « « groupe » complète le verbe : on dit « tournure » » ;
   - B7 : une citation de phrase entière ne garde pas son point devant une virgule
     (« … chaque soir. », et ») ;
   - B8 : aucune phrase ne s'ouvre sur un groupe cité en minuscule (« « son filet » est un
     COD. »), ni sur un groupe dont on a fabriqué la majuscule (« « Sa pâtée » est… »,
     quand la phrase cite ailleurs « sa pâtée ») ;
   - B9 : deux phrases de banque à double lecture retirées.

   Écrit AVANT la correction, par un auteur distinct : rouge à l'arrivée. Chaque
   détecteur a ses témoins sur des textes fabriqués : ce qu'il doit signaler, et le cas
   voisin qu'il ne doit pas signaler.
   ============================================================ */
import { describe, it, expect } from 'vitest';
import { getLessonById, type LessonDef } from '../src/core/catalog';
import {
	choixPronom,
	ciblesPossibles,
	exercicePronom,
	phraseClic,
	VERBES_COMPLEMENTS,
	type EntreeComplement,
	type Fonction,
} from '../src/data/francais/complements-moteur';
import {
	PHRASES_COD_COI,
	PHRASES_OBJET_CC,
	PHRASES_PRONOM_OBJET,
} from '../src/data/francais/complements-banques';
import { sansCitations } from './gardes-complements';

const LECONS = ['fr-gram-complement-objet-cc', 'fr-gram-cod-coi', 'fr-gram-pronom-objet'];

/* ---------- Les textes lus par l'enfant ---------- */

interface Texte {
	ou: string;
	texte: string;
}

interface ItemClic {
	e: EntreeComplement;
	f: Fonction;
	explication: string;
}

const itemsClic = (banque: readonly EntreeComplement[]): ItemClic[] =>
	banque.flatMap((e) =>
		ciblesPossibles(e).map((f) => ({ e, f, explication: phraseClic(e, f).explication })),
	);

function explicationPronom(e: EntreeComplement): string {
	const ex = exercicePronom(e);
	if (ex.type !== 'qcm') throw new Error(`leçon 3 : format ${ex.type}`);
	return ex.explication ?? '';
}

/** Toutes les explications générées, leçons 1, 2 et 3. */
function explications(): Texte[] {
	return [
		...[...itemsClic(PHRASES_OBJET_CC), ...itemsClic(PHRASES_COD_COI)].map((x) => ({
			ou: `${x.e.texte} [${x.f}]`,
			texte: x.explication,
		})),
		...PHRASES_PRONOM_OBJET.map((e) => ({ ou: e.texte, texte: explicationPronom(e) })),
	];
}

function def(id: string): LessonDef {
	const l = getLessonById(id);
	expect(l, `leçon ${id} absente du catalogue`).toBeDefined();
	return l!;
}

/** Les étayages des trois leçons : titre, règle, étapes. */
function etayages(): Texte[] {
	return LECONS.flatMap((id) =>
		(def(id).etayage ?? []).flatMap((et) =>
			[et.contenu.titre, et.contenu.regle ?? '', ...(et.contenu.etapes ?? [])].map((s) => ({
				ou: `${id} étayage`,
				texte: s,
			})),
		),
	);
}

/* ---------- Détecteurs ---------- */

/** Phrases d'un texte : une phrase s'ouvre au début, ou après un point final (éventuellement
    suivi d'un guillemet fermant) et une espace, sur une majuscule ou un guillemet ouvrant.
    « … chat mange. » devient » ne coupe pas : le point est celui de la citation, et la
    suite repart en minuscule. */
function phrases(texte: string): string[] {
	return texte
		.split(/(?<=[.!?…](?:\s*»)?)\s+(?=[\p{Lu}«])/u)
		.map((s) => s.trim())
		.filter((s) => s !== '');
}

const PRONOM_SUJET_CITE = /«\s*(?:il|elle|ils|elles)\s*»/iu;
const JAMAIS = /(?<!\p{L})jamais(?!\p{L})/iu;
const ANCRE = /(?<!\p{L})ici(?!\p{L})|dans cette phrase/iu;

/** B1 : la phrase qui affirme qu'un pronom sujet ne remplace JAMAIS un complément. */
function regleAbsolueSujet(texte: string): string | null {
	return (
		phrases(texte).find(
			(p) => PRONOM_SUJET_CITE.test(p) && JAMAIS.test(p) && /remplac/iu.test(p),
		) ?? null
	);
}

/** B1 : les phrases qui parlent d'un pronom sujet sans les ancrer dans CETTE phrase. */
function sujetSansAncre(texte: string): string[] {
	return phrases(texte).filter(
		(p) => PRONOM_SUJET_CITE.test(p) && (!ANCRE.test(p) || JAMAIS.test(p)),
	);
}

/** B3 : la question (hors citations) demande la phrase « correcte ». */
const DIT_CORRECTEMENT = /(?<!\p{L})(?:correctement|bien)(?!\p{L})/iu;

/** B6 : « à » suivi d'une citation qui s'ouvre sur « à », « au » ou « aux ». */
const A_A = /(?<!\p{L})à\s*«\s*(?:à|au|aux)(?!\p{L})/iu;

/** B7 : une citation terminée par un point final, puis une virgule. */
const POINT_VIRGULE = /[.!?…]\s*»\s*,/u;

/** B8 : les phrases qui s'ouvrent sur un groupe cité en minuscule, ou sur un groupe dont
    la majuscule est fabriquée (le même groupe est cité ailleurs avec sa minuscule). Une
    citation de phrase entière (« Le chat mange sa pâtée. ») n'est pas visée. */
function ouvertParGroupeCite(texte: string): string[] {
	return phrases(texte).filter((p) => {
		const m = /^«\s*([^»]*?)\s*»/u.exec(p);
		if (!m) return false;
		const cite = m[1];
		if (/^\p{Ll}/u.test(cite)) return true;
		if (!/^\p{Lu}/u.test(cite) || /[.!?…]$/u.test(cite)) return false;
		const enMinuscule = cite[0].toLowerCase() + cite.slice(1);
		return new RegExp(`«\\s*${enMinuscule.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*»`, 'u').test(
			texte,
		);
	});
}

const fautes = (textes: Texte[], detecte: (t: string) => string | null): string[] =>
	textes.flatMap(({ ou, texte }) => {
		const d = detecte(texte);
		return d === null ? [] : [`${ou} : « ${d} »`];
	});

const premieres = (xs: string[]): string[] => xs.slice(0, 8);

/* ============================================================
   Les gates.
   ============================================================ */

describe('#757 relecture B1 : pas de règle absolue sur les pronoms sujets', () => {
	it('B1 : aucune explication ni aucun étayage ne dit qu’un pronom sujet ne remplace « jamais » un complément', () => {
		expect(premieres(fautes([...explications(), ...etayages()], regleAbsolueSujet))).toEqual([]);
	});

	it('B1 : quand le pronom sujet est proposé, l’explication parle de cette phrase (« ici »), sans « jamais »', () => {
		const d: string[] = [];
		let proposes = 0;
		for (const e of PHRASES_PRONOM_OBJET) {
			if (!choixPronom(e).some((c) => c.erreur === 'sujet')) continue;
			proposes++;
			const texte = explicationPronom(e);
			if (!PRONOM_SUJET_CITE.test(texte)) d.push(`${e.texte} : le pronom sujet n'est pas expliqué`);
			for (const p of sujetSansAncre(texte)) d.push(`${e.texte} : « ${p} »`);
		}
		expect(proposes, 'aucun item ne propose le pronom sujet').toBeGreaterThan(0);
		expect(premieres(d)).toEqual([]);
	});
});

describe('#757 relecture B3 : la question de la leçon 3 demande la phrase correcte', () => {
	it('B3 : la question affichée et la question lue disent « correctement » (ou « bien »), hors de la phrase citée', () => {
		const d: string[] = [];
		for (const e of PHRASES_PRONOM_OBJET) {
			const ex = exercicePronom(e);
			if (ex.type !== 'qcm') throw new Error(`leçon 3 : format ${ex.type}`);
			if (!DIT_CORRECTEMENT.test(sansCitations(ex.question))) d.push(`question : ${ex.question}`);
			const lue = (ex.parle ?? '').replace(e.texte, ' ');
			if (!DIT_CORRECTEMENT.test(lue)) d.push(`lue : ${ex.parle ?? ''}`);
		}
		expect(premieres(d)).toEqual([]);
	});
});

describe('#757 relecture B6 : la tournure se lit sans « à à »', () => {
	it('B6 : aucune explication ni aucun étayage ne contient « à « à … »', () => {
		const detecte = (t: string): string | null => A_A.exec(t)?.[0] ?? null;
		expect(premieres(fautes([...explications(), ...etayages()], detecte))).toEqual([]);
	});

	it('B6 : l’explication de la leçon 2 dit « « groupe » complète le verbe : on dit « tournure » »', () => {
		const d: string[] = [];
		for (const { e, f, explication } of itemsClic(PHRASES_COD_COI)) {
			const g = e.groupes.find((x) => x.fonction === f);
			const tournure = VERBES_COMPLEMENTS[e.infinitif]?.tournure ?? '';
			const forme = `« ${g?.texte ?? '?'} » complète le verbe : on dit « ${tournure} »`;
			if (!explication.includes(forme)) d.push(`${e.texte} [${f}] : « ${explication} »`);
		}
		expect(premieres(d)).toEqual([]);
	});
});

describe('#757 relecture B7 et B8 : ponctuation des citations', () => {
	it('B7 : aucune explication ne laisse le point d’une citation devant une virgule (« . », »)', () => {
		const detecte = (t: string): string | null => POINT_VIRGULE.exec(t)?.[0] ?? null;
		expect(premieres(fautes(explications(), detecte))).toEqual([]);
	});

	it('B8 : aucune phrase d’explication ni d’étayage ne s’ouvre sur un groupe cité en minuscule (ou à majuscule fabriquée)', () => {
		const detecte = (t: string): string | null => ouvertParGroupeCite(t)[0] ?? null;
		expect(premieres(fautes([...explications(), ...etayages()], detecte))).toEqual([]);
	});
});

describe('#757 relecture B9 : phrases de banque à double lecture retirées', () => {
	/* « rit à chaque blague » se lit comme un COI (« rire à quelque chose ») ; « nuit » se
	   lit comme le nom avant le verbe. */
	const RETIREES = ['Le public rit à chaque blague.', 'Le froid nuit aux jeunes plantes.'];
	it('B9 : aucune des trois banques ne contient plus ces phrases', () => {
		const textes = [...PHRASES_OBJET_CC, ...PHRASES_COD_COI, ...PHRASES_PRONOM_OBJET].map(
			(e) => e.texte,
		);
		expect(textes.filter((t) => RETIREES.includes(t))).toEqual([]);
	});
});

/* ============================================================
   Témoins des détecteurs, sur des textes fabriqués.
   ============================================================ */

describe('Témoins des détecteurs de relecture #757', () => {
	it('phrases : le point d’une citation n’ouvre pas une phrase, celui d’après le guillemet si', () => {
		expect(
			phrases('Déplace : « Le chat mange. » devient « Il mange. » La phrase tient. Bien !'),
		).toEqual(['Déplace : « Le chat mange. » devient « Il mange. »', 'La phrase tient.', 'Bien !']);
	});

	it('B1 : la règle absolue est signalée, la règle restreinte ou ancrée ne l’est pas', () => {
		expect(
			regleAbsolueSujet(
				'Un COD devient « le ». « il », « elle », « ils » et « elles » sont des pronoms sujets : ils ne remplacent jamais un complément.',
			),
		).toMatch(/jamais/u);
		expect(
			regleAbsolueSujet(
				'« il », « elle », « ils » et « elles » ne remplacent pas un COD : on ne dit pas « Le pêcheur répare il ».',
			),
		).toBeNull();
		expect(regleAbsolueSujet('Le pronom ne se place jamais après le verbe.')).toBeNull();
		// Explication du distracteur sujet.
		expect(
			sujetSansAncre('Le mot « il » est un pronom sujet : il ne remplace pas un complément.'),
		).toHaveLength(1);
		expect(
			sujetSansAncre(
				'Le mot « il » est un pronom sujet : ici, il ne peut pas remplacer le complément.',
			),
		).toEqual([]);
		expect(
			sujetSansAncre(
				'Le mot « elle » est un pronom sujet : dans cette phrase, il ne convient pas.',
			),
		).toEqual([]);
		expect(
			sujetSansAncre(
				'Le mot « il » est un pronom sujet : ici comme ailleurs, il ne remplace jamais un complément.',
			),
		).toHaveLength(1);
	});

	it('B3 : « correctement » ou « bien » hors citation ; un « bien » de la phrase citée ne compte pas', () => {
		const q = (s: string): boolean => DIT_CORRECTEMENT.test(sansCitations(s));
		expect(
			q('« Léa regarde **Paul**. » Quelle phrase remplace correctement « Paul » par un pronom ?'),
		).toBe(true);
		expect(q('« Léa aime bien **Paul**. » Quelle phrase remplace « Paul » par un pronom ?')).toBe(
			false,
		);
		expect(q('Quelle phrase remplace « Paul » par un pronom ?')).toBe(false);
		// « combien » n'est pas « bien ».
		expect(q('Combien de phrases remplacent « Paul » par un pronom ?')).toBe(false);
	});

	it('B6 : « à « à » signalé, « par « à » » et la tournure citée ne le sont pas', () => {
		expect(A_A.test("Le groupe « à sa mère » est le COI : il répond à « à quelqu'un ».")).toBe(
			true,
		);
		expect(A_A.test('il répond à « au jardin ».')).toBe(true);
		expect(
			A_A.test("on dit « obéir à quelqu'un ». Le complément est relié au verbe par « à »."),
		).toBe(false);
		expect(A_A.test('Il pense à « Léa ».')).toBe(false);
	});

	it('B7 : « . », » signalé, la citation sans point ou en fin de phrase ne l’est pas', () => {
		expect(
			POINT_VIRGULE.test('on peut le déplacer, « Léa caresse son lapin chaque soir. », et même'),
		).toBe(true);
		expect(
			POINT_VIRGULE.test('on peut le déplacer, « Léa caresse son lapin chaque soir », et même'),
		).toBe(false);
		expect(POINT_VIRGULE.test('et même le supprimer : « Léa caresse son lapin. »')).toBe(false);
	});

	it('B8 : groupe cité en minuscule ou à majuscule fabriquée en tête de phrase signalé ; « Ici, « … » » et une phrase citée ne le sont pas', () => {
		expect(
			ouvertParGroupeCite('On dit « réparer quelque chose ». « son filet » est un COD.'),
		).toEqual(['« son filet » est un COD.']);
		expect(
			ouvertParGroupeCite(
				"Essaie avec « sa pâtée » : on ne dit pas « Sa pâtée le chat mange. » « Sa pâtée » est le complément d'objet.",
			),
		).toEqual(["« Sa pâtée » est le complément d'objet."]);
		expect(ouvertParGroupeCite('Ici, « son filet » est un COD.')).toEqual([]);
		expect(
			ouvertParGroupeCite('« Le pêcheur répare son filet » : on dit « réparer quelque chose ».'),
		).toEqual([]);
		expect(ouvertParGroupeCite('Supprime-le : « Le chat mange. » La phrase tient.')).toEqual([]);
		expect(
			ouvertParGroupeCite('« Le chat mange sa pâtée. » tient ; « le chat » est le sujet.'),
		).toEqual([]);
	});
});
