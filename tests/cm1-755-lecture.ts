/* ============================================================
   #755 — lecture d'un item, partagée par les tests `cm1-755-*.test.ts`.

   Module NON collecté (l'`include` de Vitest ne prend que les `.test.ts` / `.spec.ts`
   de `tests/`), même forme que `gardes-affixes.ts`. Ses témoins sont dans `cm1-755-lecture.test.ts`.

   On lit un exercice comme l'enfant le voit, pas comme la donnée le range : un énoncé
   (balises comprises), une réponse, des formes proposées ou non, une consigne, une
   correction, un texte lu. La « phrase » d'un item est la citation « … » qui porte le
   trou `@`, sinon l'énoncé entier ; ce qui précède le trou est la zone du sujet.
   ============================================================ */
import { expect } from 'vitest';
import { getLessonById, type LessonDef, type SchoolLevel } from '../src/core/catalog';
import type { Exercise, ExerciseMode } from '../src/core/exercise';
import { withSeed } from '../src/core/utils';

export interface Vue {
	mode?: ExerciseMode;
	format: 'qcm' | 'text' | 'clicMot';
	brut: string; // énoncé affiché, balises comprises (mots joints pour un « clic »)
	reponse: string;
	choix: string[] | null; // formes proposées (QCM), sinon null
	tokens: string[] | null; // mots cliquables (« clique sur le mot »), sinon null
	consigne: string;
	explication: string; // correction montrée après la réponse
	parle: string; // texte lu
}

export function vueDe(ex: Exercise, mode?: ExerciseMode): Vue {
	const vide = { mode, choix: null, tokens: null, consigne: '', explication: '', parle: '' };
	if (ex.type === 'qcm')
		return {
			...vide,
			format: 'qcm',
			brut: ex.question,
			reponse: ex.answer,
			choix: ex.choices,
			consigne: ex.consigne ?? '',
			explication: ex.explication ?? '',
			parle: ex.parle ?? '',
		};
	if (ex.type === 'text')
		return {
			...vide,
			format: 'text',
			brut: ex.question,
			reponse: ex.answer,
			parle: ex.parle ?? '',
		};
	if (ex.type === 'clicMot')
		return {
			...vide,
			format: 'clicMot',
			brut: ex.tokens.join(' '),
			reponse: ex.cibleIndices.map((i) => ex.tokens[i]).join(' '),
			tokens: ex.tokens,
			consigne: ex.consigne,
			explication: ex.explication,
			parle: ex.parle,
		};
	throw new Error(`format ${ex.type} non prévu par les tests #755`);
}

/** Item fabriqué pour les témoins (QCM sans choix par défaut). */
export const fab = (brut: string, reponse: string, autres: Partial<Vue> = {}): Vue => ({
	format: 'qcm',
	brut,
	reponse,
	choix: null,
	tokens: null,
	consigne: '',
	explication: '',
	parle: '',
	...autres,
});

/* ---------- Leçons et tirages ---------- */
export function lecon(id: string): LessonDef {
	const l = getLessonById(id);
	expect(l, `leçon ${id} absente du catalogue`).toBeDefined();
	return l!;
}
export function exigeNiveau(l: LessonDef, niveau: SchoolLevel): void {
	expect(l.levels, `${l.id} n'est pas ouverte au ${niveau.toUpperCase()}`).toContain(niveau);
}
export const modesDe = (l: LessonDef): (ExerciseMode | undefined)[] =>
	l.exerciseType.modes?.map((m) => m.id) ?? [undefined];

/** n exercices par mode déclaré, au niveau donné, sous une graine fixe (déterministe). */
export function tirer(l: LessonDef, niveau: SchoolLevel, n: number, graine = 755): Vue[] {
	return withSeed(graine, () =>
		modesDe(l).flatMap((mode) =>
			Array.from({ length: n }, () =>
				vueDe(l.exerciseType.generate({ level: niveau, mode }), mode),
			),
		),
	);
}

const caches = new Map<string, Vue[]>();
/** Échantillon CM1 d'une leçon, après la précondition (la leçon existe, ouverte au CM1). */
export function echantillonCm1(id: string, n: number): Vue[] {
	const l = lecon(id);
	exigeNiveau(l, 'cm1');
	const k = `${id}¦${n}`;
	if (!caches.has(k)) caches.set(k, tirer(l, 'cm1', n));
	return caches.get(k)!;
}

/* ---------- Texte ---------- */
export const sansBalises = (s: string): string => s.replace(/\*\*/g, '').replace(/<[^>]+>/g, '');

/** Minuscules, apostrophe droite détachée (« l'oiseau » → « l' oiseau »), balises,
    ponctuation et trou ôtés. */
export function norm(s: string): string {
	return sansBalises(s)
		.normalize('NFC')
		.replace(/[\u2019\u2018]/g, "'")
		.toLowerCase()
		.replace(/'/g, "' ")
		.replace(/[«»"\u201c\u201d.;:!?\u2026(),*@]/g, ' ')
		.replace(/\s+/g, ' ')
		.trim();
}
export const mots = (s: string): string[] => norm(s).split(' ').filter(Boolean);
/** Mots joints, bordés d'espaces : pour chercher une suite de mots entiers. */
export const enLigne = (s: string): string => ` ${mots(s).join(' ')} `;
export const citations = (s: string): string[] =>
	[...s.matchAll(/«\s*([^»]+?)\s*»/g)].map((m) => m[1]);

/** Phrase porteuse du trou : la citation « … » qui le contient, sinon l'énoncé. */
export function phraseBrute(v: Vue): string {
	const t = sansBalises(v.brut);
	return citations(t).find((c) => c.includes('@')) ?? t;
}
/** Ce qui précède le trou (indications entre parenthèses ôtées) ; '' sans trou. */
export function avantTrou(v: Vue): string {
	const p = phraseBrute(v);
	const i = p.indexOf('@');
	return i < 0 ? '' : p.slice(0, i).replace(/\([^)]*\)/g, ' ');
}

/** Phrases lues d'un énoncé une fois le trou rempli, normalisées (comparaisons CE2 /
    CM1). La citation d'au moins trois mots si elle existe (« Quel est l'adverbe ?
    « … » »), sinon l'énoncé ; indications entre parenthèses ôtées ; « → @ » est un
    renvoi, « → phrase » sépare deux phrases (« Il est parti. → Elle est @. ») ; une
    question sur un mot isolé (« « table » est un… ») n'a pas de phrase. */
export function phrasesDe(enonce: string, reponse: string): string[] {
	let t = sansBalises(enonce);
	const cites = citations(t);
	const longue = cites.find((c) => mots(c.replace(/@/g, 'x')).length >= 3);
	if (longue) t = longue;
	else if (cites.length) return [];
	t = t
		.replace(/\([^)]*\)/g, ' ')
		.replace(/→\s*@/g, '@')
		.replace(/@/g, reponse);
	return t
		.split('→')
		.map((p) => mots(p).join(' '))
		.filter((p) => p.split(' ').length >= 3);
}

/* ---------- Grammaire du groupe nominal ---------- */
export const DET =
	"le|la|les|l'|un|une|mon|ma|mes|ton|ta|tes|son|sa|ses|notre|nos|votre|vos|leur|leurs|ce|cet|cette|ces";
export const DET_PLURIEL = new Set([
	'les',
	'des',
	'mes',
	'tes',
	'ses',
	'nos',
	'vos',
	'leurs',
	'ces',
]);
export const DET_SINGULIER = new Set([
	'le',
	'la',
	"l'",
	'mon',
	'ma',
	'ton',
	'ta',
	'son',
	'sa',
	'ce',
	'cet',
	'cette',
	'notre',
	'votre',
	'leur',
]);
/** Complément du nom, sur des mots normalisés : « déterminant nom (adjectif) de|du|des|d'
    mot ». Groupe 1 : déterminant du noyau ; 2 : préposition ; 3 : mot qui la suit. */
export const RE_COMPLEMENT = new RegExp(`(?:^| )(${DET}) \\S+(?: \\S+)? (de|du|des|d') (\\S+)`);
/** Pronoms compléments et négation, entre un sujet et son verbe. */
export const CLITIQUES = new Set([
	'ne',
	"n'",
	'le',
	'la',
	'les',
	"l'",
	'lui',
	'leur',
	'se',
	"s'",
	'y',
	'en',
	'me',
	"m'",
	'te',
	"t'",
]);
