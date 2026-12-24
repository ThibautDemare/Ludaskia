/* ============================================================
   #755 — propriétés des fabriques CM1 : nom ou verbe, polysémie, accord sujet-verbe,
   participe passé avec être, adverbes.

   Complète les fichiers `cm1-755-*.test.ts` écrits avant le code (critère par critère) :
   ici, les propriétés de SÉRIE et de BANQUE que ces fichiers ne tiennent pas.

   Sources des attendus (jamais le code) :
   - contrat de `generateSession` (`core/exercise.ts`) : une série se rejoue à graine
     égale, et la fabrique porte la propriété globale de la série ;
   - critères de l'issue (11, 12, 18, 25) et avis du pedagogue-primaire du 24/12/2026 :
     couples nom/verbe, un item sur cinq sans marque, adverbe seul mot invariable, verbes
     exclus du participe ;
   - le lexique Grammalecte du dépôt (`verbs-lookup`, `lexique-lookup`), témoin
     indépendant des formes d'un mot et de sa variabilité ;
   - règle posée par l'intégrateur, à garder tant que le recouvrement n'est pas tranché :
     aucun mot de la leçon des homonymes CM1 dans la banque de polysémie.

   Nature d'un emploi (nom ou verbe) : lue à l'étiquette de sa phrase dans la banque.
   La justesse de ces étiquettes est tenue par `cm1-755-nom-verbe.test.ts` (critère 10,
   oracle du mot qui précède le trou) ; ici on juge l'ASSEMBLAGE de la série.
   ============================================================ */
import { describe, it, expect } from 'vitest';
import type { Exercise, ExerciseMode, ExerciseType } from '../src/core/exercise';
import { QUESTIONS_PAR_FICHE } from '../src/core/build';
import { withSeed } from '../src/core/utils';
import { lookupConjugaison } from '../src/data/francais/verbs-lookup';
import { appartenance, formesNomAdj } from '../src/data/francais/lexique-lookup';
import { MOTS_NOM_VERBE } from '../src/data/francais/nom-ou-verbe';
import { MOTS_POLYSEMIE } from '../src/data/francais/polysemie';
import { MOTS_HOMOGRAPHES } from '../src/data/francais/homonymie';
import { PHRASES_PARTICIPE_CM1 } from '../src/data/francais/participe-passe-etre-cm1';
import { VERBES_CM1 } from '../src/data/francais/participe-passe-etre';
import { citations, exigeNiveau, lecon, modesDe, norm, vueDe, type Vue } from './cm1-755-lecture';

const NOM_VERBE = 'fr-gram-nom-ou-verbe';
const POLYSEMIE = 'fr-vocab-polysemie';
const ACCORD = 'fr-gram-accord-sujet-verbe';
const PARTICIPE = 'fr-accords-participe-etre';
const ADVERBES = 'fr-gram-classes';
const FABRIQUES = [NOM_VERBE, POLYSEMIE, ACCORD, PARTICIPE, ADVERBES];
/** Fabriques qui doivent tirer leur série CM1 d'un coup (propriété de série à tenir). */
const A_SESSION = [NOM_VERBE, POLYSEMIE, ACCORD];

function typeCm1(id: string): ExerciseType {
	const l = lecon(id);
	exigeNiveau(l, 'cm1');
	return l.exerciseType;
}
const modes = (id: string): (ExerciseMode | undefined)[] => modesDe(lecon(id));

/** Série CM1 telle que la tire le runner : la session si la fabrique en a une, sinon des
    tirages indépendants. */
function serie(
	id: string,
	mode: ExerciseMode | undefined,
	count: number,
	graine: number,
): Exercise[] {
	const t = typeCm1(id);
	const opts = { level: 'cm1' as const, mode };
	return withSeed(
		graine,
		() => t.generateSession?.(count, opts) ?? Array.from({ length: count }, () => t.generate(opts)),
	);
}
const series = (id: string, mode: ExerciseMode | undefined, count: number, n: number): Vue[][] =>
	Array.from({ length: n }, (_, g) =>
		serie(id, mode, count, 1000 + g).map((ex) => vueDe(ex, mode)),
	);
function tirages(id: string, mode: ExerciseMode | undefined, n: number, graine: number): Vue[] {
	const t = typeCm1(id);
	return withSeed(graine, () =>
		Array.from({ length: n }, () => vueDe(t.generate({ level: 'cm1', mode }), mode)),
	);
}

/* ============================================================ */

describe('#755 generateSession : une série se rejoue à graine égale', () => {
	it('nom ou verbe, polysémie et accord tirent leur série CM1 d’un coup, de la longueur demandée (1 à 20)', () => {
		for (const id of A_SESSION)
			for (const mode of modes(id))
				for (let n = 1; n <= 20; n++) {
					const s = withSeed(n, () => typeCm1(id).generateSession?.(n, { level: 'cm1', mode }));
					expect(s?.length, `${id} ${mode ?? '-'} : série de ${n}`).toBe(n);
				}
	});
	it.each(FABRIQUES)(
		'%s : même graine, même série ; graines voisines, séries différentes (chaque mode)',
		(id) => {
			for (const mode of modes(id))
				for (let g = 1; g <= 30; g++) {
					const a = serie(id, mode, QUESTIONS_PAR_FICHE, g);
					expect(serie(id, mode, QUESTIONS_PAR_FICHE, g), `${mode} graine ${g}`).toEqual(a);
					expect(
						serie(id, mode, QUESTIONS_PAR_FICHE, g + 1),
						`${mode} graines ${g} et ${g + 1}`,
					).not.toEqual(a);
				}
		},
	);
});

/* ---------- Nom ou verbe ---------- */
type Nature = 'nom' | 'verbe';
const CAS_BANQUE = new Map(
	MOTS_NOM_VERBE.flatMap((m) => m.phrases.map((p) => [`${m.base}¦${p.phrase}`, p.cas] as const)),
);
/** Mot affiché entre parenthèses, et nature de l'emploi (étiquette de la phrase en banque). */
function emploi(v: Vue): { base: string; nature: Nature } {
	const base = /@\s*\(([^)]+)\)/.exec(v.brut)?.[1] ?? '';
	const cas = CAS_BANQUE.get(`${base}¦${v.brut.replace(/\s*\([^)]*\)/, '')}`);
	expect(cas, `phrase absente de la banque : ${v.brut}`).toBeDefined();
	return { base, nature: cas!.startsWith('nom') ? 'nom' : 'verbe' };
}

/** Infinitif du 1er groupe dont « il » vaut la base : base + r, avec l'alternance du
    radical (il élève → élever, il cède → céder). */
const infinitifsDuPremierGroupe = (base: string): string[] => [
	`${base}r`,
	`${base.replace(/è(?=[^è]*$)/, 'e')}r`,
	`${base.replace(/è(?=[^è]*$)/, 'é')}r`,
];
/** Les trois formes du mot, lues au lexique : il (= le nom au singulier), tu (= le nom au
    pluriel, en -s selon l'avis), ils. Rend la faute si le mot ne s'y prête pas. */
async function troisFormes(base: string): Promise<Set<string> | string> {
	for (const inf of new Set(infinitifsDuPremierGroupe(base))) {
		const c = await lookupConjugaison(inf, 'present');
		if (!c || c.formes[2] !== base) continue;
		const [, tu, il, , , ils] = c.formes;
		if (tu !== `${base}s`) return `${base} : tu ${tu}, différent du pluriel du nom ${base}s`;
		return new Set([il, tu, ils]);
	}
	return `${base} : aucun verbe du 1er groupe dont « il » s'écrit ainsi`;
}

describe('#755 nom ou verbe : série et formes proposées', () => {
	it('critère 11 : la série est faite de couples, chaque mot une fois nom et une fois verbe (un seul mot isolé en série impaire)', () => {
		const fautes = new Set<string>();
		for (const mode of modes(NOM_VERBE))
			for (const count of [QUESTIONS_PAR_FICHE, QUESTIONS_PAR_FICHE + 1])
				for (const s of series(NOM_VERBE, mode, count, 300)) {
					const parMot = new Map<string, Nature[]>();
					for (const v of s) {
						const e = emploi(v);
						parMot.set(e.base, [...(parMot.get(e.base) ?? []), e.nature]);
					}
					const emplois = [...parMot.values()];
					const couples = emplois.filter(
						(n) => n.length === 2 && n.includes('nom') && n.includes('verbe'),
					).length;
					const isoles = emplois.filter((n) => n.length === 1).length;
					if (couples !== Math.floor(count / 2) || isoles !== count % 2)
						fautes.add(`${mode} (${count}) : ${s.map((v) => v.reponse).join(' ')}`);
				}
		expect([...fautes].slice(0, 3)).toEqual([]);
	});

	it('critère 11 : les couples sont mélangés, ni toujours côte à côte ni toujours le nom d’abord', () => {
		let couples = 0;
		let voisins = 0;
		let nomDabord = 0;
		for (const mode of modes(NOM_VERBE))
			for (const s of series(NOM_VERBE, mode, QUESTIONS_PAR_FICHE, 300)) {
				const rang = new Map<string, Partial<Record<Nature, number>>>();
				s.forEach((v, i) => {
					const e = emploi(v);
					rang.set(e.base, { ...rang.get(e.base), [e.nature]: i });
				});
				for (const { nom, verbe } of rang.values()) {
					if (nom === undefined || verbe === undefined) continue;
					couples++;
					if (Math.abs(nom - verbe) === 1) voisins++;
					if (nom < verbe) nomDabord++;
				}
			}
		expect(couples).toBeGreaterThan(0);
		// Série de 8 mélangée au hasard : deux items donnés sont voisins une fois sur
		// quatre, et le nom passe d'abord une fois sur deux.
		expect(voisins / couples, 'couples côte à côte').toBeLessThan(0.5);
		expect(nomDabord / couples, 'nom avant le verbe').toBeGreaterThan(0.4);
		expect(nomDabord / couples, 'nom avant le verbe').toBeLessThan(0.6);
	});

	it('environ un item sur cinq sans marque (nom au singulier, verbe avec il ou elle), en série comme au tirage isolé', () => {
		for (const mode of modes(NOM_VERBE)) {
			const echantillons: [string, Vue[]][] = [
				['série', series(NOM_VERBE, mode, QUESTIONS_PAR_FICHE, 300).flat()],
				['tirage isolé', tirages(NOM_VERBE, mode, 2400, 7)],
			];
			for (const [quoi, vs] of echantillons) {
				const part = vs.filter((v) => v.reponse === emploi(v).base).length / vs.length;
				// « Environ un sur cinq » : entre un sur dix et trois sur dix.
				expect(part, `${mode}, ${quoi}`).toBeGreaterThanOrEqual(0.1);
				expect(part, `${mode}, ${quoi}`).toBeLessThanOrEqual(0.3);
			}
		}
	});

	it('critère 12 (QCM) : exactement les trois formes du mot, celles du lexique (il, tu = nom pluriel, ils), dont la réponse', async () => {
		const vs = [
			...series(NOM_VERBE, 'qcm', QUESTIONS_PAR_FICHE, 200).flat(),
			...tirages(NOM_VERBE, 'qcm', 600, 3),
		];
		const attendues = new Map<string, Set<string> | string>();
		const fautes = new Set<string>();
		for (const v of vs) {
			const { base } = emploi(v);
			if (!attendues.has(base)) attendues.set(base, await troisFormes(base));
			const a = attendues.get(base)!;
			const choix = v.choix ?? [];
			if (typeof a === 'string') fautes.add(a);
			else if (
				choix.length !== 3 ||
				new Set(choix).size !== 3 ||
				choix.some((c) => !a.has(c)) ||
				!choix.includes(v.reponse)
			)
				fautes.add(`${base} : ${choix.join(' / ')} (réponse ${v.reponse})`);
		}
		expect(attendues.size).toBeGreaterThan(10);
		expect([...fautes]).toEqual([]);
	});
});

/* ---------- Polysémie ---------- */
const formeEnGras = (phrase: string): string => /\*\*([^*]+)\*\*/.exec(phrase)?.[1] ?? '';
/** Phrase (gras compris, telle qu'en banque) et réponses d'un item. */
const lirePoly = (v: Vue): { phrase: string; reponse: string; choix: string[] } => ({
	phrase: citations(v.brut)[0] ?? '',
	reponse: v.reponse,
	choix: v.choix ?? [],
});

describe('#755 polysémie : série et choix', () => {
	it('pas deux fois la même phrase dans une série (séries de 8 et de 20)', () => {
		const fautes = new Set<string>();
		for (const count of [QUESTIONS_PAR_FICHE, 20])
			for (const s of series(POLYSEMIE, 'qcm', count, 500)) {
				const phrases = s.map((v) => norm(lirePoly(v).phrase));
				for (const p of phrases.filter((p, i) => phrases.indexOf(p) !== i)) fautes.add(p);
			}
		expect([...fautes]).toEqual([]);
	});

	it('aucun mot de la leçon des homonymes CM1 dans la banque, ni en entrée ni en gras dans une phrase (règle de l’intégrateur)', () => {
		const homonymes = new Set(
			MOTS_HOMOGRAPHES.flatMap((m) => [m.mot, `${m.mot}s`, `${m.mot}x`]).map((f) =>
				f.toLowerCase(),
			),
		);
		const repris = MOTS_POLYSEMIE.flatMap((m) => [
			m.mot,
			...m.sens.flatMap((s) => s.phrases.map(formeEnGras)),
		]).filter((f) => homonymes.has(f.toLowerCase()));
		expect(MOTS_HOMOGRAPHES.length).toBeGreaterThan(0);
		expect([...new Set(repris)]).toEqual([]);
	});

	it('les choix sont tous les sens du mot en banque, chacun une fois, et la réponse est le sens de la phrase', () => {
		const sensDe = new Map<string, { definitions: string[]; juste: string }[]>();
		for (const m of MOTS_POLYSEMIE)
			for (const s of m.sens)
				for (const p of s.phrases)
					sensDe.set(p, [
						...(sensDe.get(p) ?? []),
						{ definitions: m.sens.map((x) => x.definition), juste: s.definition },
					]);
		const vs = [
			...series(POLYSEMIE, 'qcm', QUESTIONS_PAR_FICHE, 200).flat(),
			...tirages(POLYSEMIE, 'qcm', 800, 5),
		];
		const fautes = new Set<string>();
		for (const v of vs) {
			const { phrase, reponse, choix } = lirePoly(v);
			const entrees = sensDe.get(phrase) ?? [];
			if (entrees.length !== 1) {
				fautes.add(`${phrase} : ${entrees.length} entrée(s) en banque`);
				continue;
			}
			const { definitions, juste } = entrees[0];
			if (
				choix.length !== definitions.length ||
				new Set(choix).size !== choix.length ||
				choix.some((c) => !definitions.includes(c)) ||
				reponse !== juste ||
				!choix.includes(reponse)
			)
				fautes.add(`${phrase} → ${reponse} parmi ${choix.join(' / ')}`);
		}
		expect([...fautes]).toEqual([]);
	});
});

/* ---------- Participe passé avec être ---------- */
/** Critère 25 et avis (règle 5) : double auxiliaire, double accord, thème ; leurs dérivés
    en re- partagent la propriété (remonter, ressortir, repasser, redevenir). */
const RE_VERBE_EXCLU =
	/^(?:re|res|r)?(?:monter|descendre|entrer|sortir|passer|devenir|mourir)$|^retourner$/;
const RE_PARTICIPE_EXCLU =
	/^(?:re|res|r)?(?:monté|descendu|entré|sorti|passé|devenu|mort)(?:e|s|es)?$|^retourné(?:e|s|es)?$/;
const RE_PRONOMINAL = /^(?:se\s|s')/;

describe('#755 participe passé avec être (CM1) : banque', () => {
	it('au moins 50 phrases distinctes, telles que l’enfant les voit', () => {
		const vues = new Set(tirages(PARTICIPE, 'qcm', 3000, 9).map((v) => norm(v.brut)));
		expect(vues.size).toBeGreaterThanOrEqual(50);
	});

	it('critère 25 : aucun verbe exclu (monter, descendre, rentrer, entrer, sortir, passer, retourner, devenir, mourir) ni pronominal', () => {
		const fautes = new Set<string>();
		for (const p of PHRASES_PARTICIPE_CM1)
			if (RE_VERBE_EXCLU.test(p.infinitif) || RE_PRONOMINAL.test(p.infinitif))
				fautes.add(`banque : ${p.infinitif} (${p.sujet})`);
		for (const v of VERBES_CM1)
			if (RE_VERBE_EXCLU.test(v.infinitif) || RE_PRONOMINAL.test(v.infinitif))
				fautes.add(`verbes du CM1 : ${v.infinitif}`);
		for (const v of tirages(PARTICIPE, 'qcm', 1500, 4)) {
			if (RE_PARTICIPE_EXCLU.test(v.reponse)) fautes.add(`réponse : ${v.reponse} (${v.brut})`);
			if (/(?:^|\s)(?:se\s+|s')(?:est|sont)\b/i.test(v.brut)) fautes.add(`pronominal : ${v.brut}`);
		}
		expect([...fautes]).toEqual([]);
	});
});

/* ---------- Adverbes : « ne change jamais de forme » ---------- */
/** Avis § 3 : l'adverbe proposé est sans ambiguïté de classe. */
const ADVERBES_SURS = new Set(
	'souvent toujours très trop beaucoup vraiment lentement partout bientôt maintenant'.split(' '),
);
/** Avis § 3 : ni mot de la table des paires adjectif/adverbe, ni adjectif invariable cité. */
const INTERDITS_EN_LEURRE = new Set(
	'fort bas haut dur droit faux juste cher clair lourd net bon mauvais marron orange chic'.split(
		' ',
	),
);
/** Infinitifs candidats d'une 3e personne du singulier du présent. */
const infinitifsCandidats = (f: string): string[] => [
	...new Set([
		`${f}r`, // chante → chanter
		f.replace(/t$/, 'r'), // finit → finir
		f.replace(/t$/, 're'), // lit → lire
		f.replace(/t$/, 'mir'), // dort → dormir
		f.replace(/t$/, 'tir'), // part → partir
	]),
];
type Variabilite =
	| { statut: 'varie'; comment: string }
	| { statut: 'invariable' }
	| { statut: 'indecidable'; raison: string };
/** Variabilité d'un mot au lexique. Un nom ou adjectif est jugé comme tel (« souris »,
    nom invariable, n'est pas repêché comme verbe) ; sinon on cherche un verbe conjugué. */
async function variabilite(mot: string): Promise<Variabilite> {
	const r = await formesNomAdj(mot);
	if (r.statut === 'inconnu') return { statut: 'indecidable', raison: 'lexique illisible' };
	if (r.statut === 'ambigu') return { statut: 'indecidable', raison: 'plusieurs tableaux' };
	if (r.statut === 'trouve') {
		const autres = Object.values(r.formes)
			.flat()
			.filter((f) => f !== mot);
		return autres.length
			? { statut: 'varie', comment: `nom/adjectif → ${autres[0]}` }
			: { statut: 'invariable' };
	}
	for (const inf of infinitifsCandidats(mot)) {
		const c = await lookupConjugaison(inf, 'present');
		if (!c || ![...c.formes, ...c.variantes.flat()].includes(mot)) continue;
		const autres = c.formes.filter((f) => f && f !== mot);
		if (autres.length) return { statut: 'varie', comment: `verbe ${inf} → ${autres[0]}` };
	}
	return { statut: 'invariable' };
}
const RE_INVARIABILITE = /ne change jamais de forme/i;

describe('#755 adverbes (CM1) : « Lequel de ces mots ne change jamais de forme ? »', () => {
	it('critère 18 : un seul mot invariable, l’adverbe ; les autres varient (nom au pluriel distinct, adjectif variable, verbe conjugué)', async () => {
		const items = tirages(ADVERBES, 'qcm', 2000, 18).filter((v) => RE_INVARIABILITE.test(v.brut));
		expect(items.length, 'aucun item d’invariabilité tiré').toBeGreaterThan(100);
		const cache = new Map<string, Variabilite>();
		const juger = async (m: string): Promise<Variabilite> => {
			if (!cache.has(m)) cache.set(m, await variabilite(m));
			return cache.get(m)!;
		};
		const fautes = new Set<string>();
		for (const v of items) {
			const choix = v.choix ?? [];
			if (choix.length !== 4 || new Set(choix).size !== 4 || !choix.includes(v.reponse))
				fautes.add(`choix : ${choix.join(' / ')} (réponse ${v.reponse})`);
			if (!ADVERBES_SURS.has(v.reponse))
				fautes.add(`réponse hors des adverbes sûrs : ${v.reponse}`);
			if (
				(await appartenance(v.reponse)) !== 'connu' ||
				(await juger(v.reponse)).statut !== 'invariable'
			)
				fautes.add(`réponse variable ou inconnue : ${v.reponse}`);
			for (const c of choix.filter((x) => x !== v.reponse)) {
				const j = await juger(c);
				if (j.statut !== 'varie')
					fautes.add(`leurre ${c} : ${j.statut === 'indecidable' ? j.raison : 'invariable'}`);
				if (INTERDITS_EN_LEURRE.has(c)) fautes.add(`leurre interdit par l’avis : ${c}`);
			}
		}
		expect([...fautes]).toEqual([]);
	});
});

/* ---------- Témoins des détecteurs (verts dès maintenant) ---------- */
describe('#755 fabriques — témoins des détecteurs', () => {
	it('variabilité au lexique : nom, adjectif, verbe conjugué ; nom en -s et adverbe invariables', async () => {
		expect((await variabilite('cheval')).statut).toBe('varie');
		expect((await variabilite('petit')).statut).toBe('varie');
		expect((await variabilite('dort')).statut).toBe('varie');
		expect((await variabilite('finit')).statut).toBe('varie');
		expect((await variabilite('souris')).statut).toBe('invariable');
		expect((await variabilite('nez')).statut).toBe('invariable');
		expect((await variabilite('souvent')).statut).toBe('invariable');
		expect((await variabilite('maintenant')).statut).toBe('invariable');
		expect((await variabilite('marron')).statut).toBe('indecidable');
	});
	it('trois formes au lexique : élève et porte oui, travail non', async () => {
		expect(await troisFormes('élève')).toEqual(new Set(['élève', 'élèves', 'élèvent']));
		expect(await troisFormes('porte')).toEqual(new Set(['porte', 'portes', 'portent']));
		expect(typeof (await troisFormes('travail'))).toBe('string');
	});
	it('verbes et participes exclus du participe CM1', () => {
		for (const inf of ['monter', 'rentrer', 'ressortir', 'retourner', 'devenir', 'mourir'])
			expect(RE_VERBE_EXCLU.test(inf), inf).toBe(true);
		for (const inf of ['venir', 'revenir', 'partir', 'arriver', 'rester', 'tomber'])
			expect(RE_VERBE_EXCLU.test(inf), inf).toBe(false);
		for (const p of ['montées', 'rentré', 'morte', 'devenus', 'retournée'])
			expect(RE_PARTICIPE_EXCLU.test(p), p).toBe(true);
		for (const p of ['venues', 'revenu', 'parties', 'arrivé', 'tombées'])
			expect(RE_PARTICIPE_EXCLU.test(p), p).toBe(false);
	});
});
