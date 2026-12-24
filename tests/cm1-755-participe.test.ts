/* ============================================================
   #755 — participe passé avec être au CM1 (`fr-accords-participe-etre`) : critères 13,
   14 et 25. Écrit AVANT l'implémentation : rouge à l'arrivée.

   Lecture d'un item (`cm1-755-lecture.ts`), dérivée de la langue : le trou `@` reçoit le
   participe (ou « auxiliaire + participe ») ; l'auxiliaire est le mot qui précède le
   trou, adverbes sautés (pas, déjà, bien…) ; la zone du sujet est ce qui précède
   l'auxiliaire. Genre et nombre de la réponse se lisent à sa finale : -es féminin
   pluriel, -e féminin, -s masculin pluriel (aucun participe d'un verbe à « être » ne
   finit par -s au singulier).

   « Les erreurs visées » (critère 14) se lisent dans les formes PROPOSÉES : ce test ne
   porte que sur les items à choix et exige qu'il y en ait au CM1 (la leçon n'a
   aujourd'hui qu'un mode QCM). Si l'implémentation passe en saisie seule, le critère 14
   sera à revoir, pas ce test à contourner.

   Critère 25 : « monter, sortir, passer, retourner » est lu comme une liste d'exemples ;
   descendre, rentrer et entrer, aussi à double auxiliaire (« elle a descendu la valise »,
   « il a entré le code »), sont tenus dans un test séparé, nommé « extension » (avis du
   pedagogue-primaire du 24/12/2026). Un sujet je / tu / nous / vous / on n'est accepté que
   si la phrase porte une virgule (apostrophe ou apposition qui donne l'indice : « Léa, tu
   es partie ») ; approximation signalée.

   LAISSÉ À LA RELECTURE : que le genre et le nombre du sujet se lisent vraiment dans la
   phrase (au-delà des pronoms), et la justesse de l'indice quand il y en a un.
   ============================================================ */
import { describe, it, expect } from 'vitest';
import {
	citations,
	DET_PLURIEL,
	echantillonCm1,
	fab,
	mots,
	norm,
	phraseBrute,
	RE_COMPLEMENT,
	type Vue,
} from './cm1-755-lecture';

const ID = 'fr-accords-participe-etre';
const itemsCm1 = (): Vue[] => echantillonCm1(ID, 1200);
const phraseRemplie = (v: Vue): string => phraseBrute(v).replace(/@/g, v.reponse);

const ETRE = new Set(
	'suis es est sommes êtes sont étais était étions étiez étaient serai seras sera serons serez seront fut furent'.split(
		' ',
	),
);
const AVOIR = new Set(
	'ai as a avons avez ont avais avait avions aviez avaient aurai auras aura aurons aurez auront eut eurent'.split(
		' ',
	),
);
const ADVERBES = new Set(
	"ne n' pas plus jamais déjà bien vite tôt tard enfin toujours encore souvent tous toutes très".split(
		' ',
	),
);

/** Auxiliaire, zone du sujet et participe d'un item. */
function lecture(v: Vue): { aux: string; zone: string[]; participe: string } {
	const avant = mots(phraseBrute(v).split('@')[0] ?? '');
	const rep = v.reponse.trim().split(/\s+/);
	const participe = rep[rep.length - 1];
	if (rep.length > 1) return { aux: norm(rep[0]), zone: avant, participe };
	let j = avant.length - 1;
	while (j > 0 && ADVERBES.has(avant[j])) j--;
	// « ne » se place AVANT l'auxiliaire : « Elles ne sont pas venues ».
	const zone = avant.slice(0, j);
	while (zone.length && ADVERBES.has(zone[zone.length - 1])) zone.pop();
	return { aux: avant[j] ?? '', zone, participe };
}
type GenreNombre = 'ms' | 'fs' | 'mp' | 'fp';
const genreNombre = (p: string): GenreNombre =>
	/es$/.test(p) ? 'fp' : /e$/.test(p) ? 'fs' : /s$/.test(p) ? 'mp' : 'ms';
/** Participe au masculin singulier (forme de référence). */
const msDe = (p: string): string => p.replace(/(es|e|s)$/, '');

const DET_FEMININ = new Set(['la', 'une', 'cette', 'ma', 'ta', 'sa']);
const DET_MASCULIN = new Set(['le', 'un', 'ce', 'cet', 'du']);

/** Formes qui s'accorderaient avec le complément du nom au lieu du noyau (« Les filles de
    la classe sont @ » → « partie »), ou null si la zone n'a pas de complément lisible. */
function formeMauvaisMot(v: Vue): string[] | null {
	const { zone, participe } = lecture(v);
	const m = zone.join(' ').match(RE_COMPLEMENT);
	if (!m) return null;
	const det = m[2] === 'des' || m[2] === 'du' ? m[2] : m[3];
	const pl = DET_PLURIEL.has(det);
	const genres = DET_FEMININ.has(det) ? ['e'] : DET_MASCULIN.has(det) ? [''] : ['', 'e'];
	return genres.map((g) => msDe(participe) + g + (pl ? 's' : ''));
}

const RE_PRONOMINAL =
	/(^| )(se|s'|me|m'|te|t'|nous|vous) (ne |n' )?(suis|es|est|sommes|êtes|sont|étais|était|étions|étiez|étaient|serai|seras|sera|serons|serez|seront)( |$)/;
const RE_DOUBLE_AUX = /^(re|res)?(mont|sort|pass|retourn)(é|i)(e|s|es)?$/;
const RE_DOUBLE_AUX_EXTENSION = /^((re)?descendu|r?entré)(e|s|es)?$/;
function sujetIlisible(v: Vue): boolean {
	const { zone } = lecture(v);
	const sujet = zone[zone.length - 1];
	return ['on', 'je', "j'", 'tu', 'nous', 'vous'].includes(sujet) && !phraseBrute(v).includes(',');
}

/* ============================================================ */

describe('#755 critère 13 : sujet non mis en évidence, parfois séparé de l’auxiliaire', () => {
	it('rien n’est en gras ni balisé dans l’énoncé', () => {
		const fautes = itemsCm1()
			.filter((v) => /\*\*|<\s*(b|strong|mark|u|em)\b/i.test(v.brut))
			.map((v) => v.brut);
		expect([...new Set(fautes)]).toEqual([]);
	});
	it('le sujet n’est pas cité à part (consigne, texte lu)', () => {
		const fautes = new Set<string>();
		for (const v of itemsCm1()) {
			const zone = ` ${lecture(v).zone.join(' ')} `;
			for (const q of citations(`${v.consigne} ${v.parle}`)) {
				const mq = mots(q);
				if (
					mq.length &&
					mq.length < mots(phraseBrute(v)).length &&
					zone.includes(` ${mq.join(' ')} `)
				)
					fautes.add(`« ${q} » / ${phraseBrute(v)}`);
			}
		}
		expect([...fautes]).toEqual([]);
	});
	it('la banque contient des sujets séparés de l’auxiliaire par un complément', () => {
		expect(
			itemsCm1().filter((v) => RE_COMPLEMENT.test(lecture(v).zone.join(' '))).length,
		).toBeGreaterThan(0);
	});
});

describe('#755 critère 14 : genres, nombres et erreurs visées', () => {
	it('sujets féminins, pluriels et féminins pluriels', () => {
		const vus = new Set(itemsCm1().map((v) => genreNombre(lecture(v).participe)));
		for (const g of ['fs', 'mp', 'fp']) expect(vus, g).toContain(g);
	});
	it('(items à choix) on propose le -e sans le -s, l’accord avec le mauvais mot, et l’infinitif en -er', () => {
		const qcm = itemsCm1().filter((v) => v.choix);
		expect(qcm.length, 'aucun item à choix au CM1').toBeGreaterThan(0);
		const sansS = qcm.filter((v) => {
			const p = lecture(v).participe;
			return (
				genreNombre(p) === 'fp' &&
				v.choix!.some((c) => c.endsWith(p.slice(0, -1)) && !c.endsWith(p))
			);
		});
		const infinitif = qcm.filter((v) => {
			const p = lecture(v).participe;
			return (
				/é(e|s|es)?$/.test(p) && v.choix!.some((c) => c.endsWith(p.replace(/é(e|s|es)?$/, 'er')))
			);
		});
		const mauvaisMot = qcm.filter((v) => {
			const f = formeMauvaisMot(v);
			const p = lecture(v).participe;
			return (
				!!f && v.choix!.some((c) => f.some((x) => c.endsWith(x) && !c.endsWith(` ${p}`) && c !== p))
			);
		});
		expect(sansS.length, '-e sans le -s').toBeGreaterThan(0);
		expect(infinitif.length, 'infinitif en -er').toBeGreaterThan(0);
		expect(mauvaisMot.length, 'accord avec le mauvais mot').toBeGreaterThan(0);
	});
});

describe('#755 critère 25 : ce qui ne doit pas arriver (participe)', () => {
	it('l’auxiliaire est toujours être, jamais avoir', () => {
		const fautes = itemsCm1()
			.filter((v) => !ETRE.has(lecture(v).aux) || AVOIR.has(lecture(v).aux))
			.map((v) => `[${lecture(v).aux}] ${phraseRemplie(v)}`);
		expect([...new Set(fautes)]).toEqual([]);
	});
	it('aucun verbe à double auxiliaire (monter, sortir, passer, retourner)', () => {
		const fautes = itemsCm1()
			.filter((v) => RE_DOUBLE_AUX.test(lecture(v).participe))
			.map(phraseRemplie);
		expect([...new Set(fautes)]).toEqual([]);
	});
	it('(extension) ni descendre, ni rentrer, ni entrer, aussi à double auxiliaire', () => {
		const fautes = itemsCm1()
			.filter((v) => RE_DOUBLE_AUX_EXTENSION.test(lecture(v).participe))
			.map(phraseRemplie);
		expect([...new Set(fautes)]).toEqual([]);
	});
	it('aucun verbe pronominal', () => {
		const fautes = itemsCm1()
			.filter((v) => RE_PRONOMINAL.test(mots(phraseRemplie(v)).join(' ')))
			.map(phraseRemplie);
		expect([...new Set(fautes)]).toEqual([]);
	});
	it('(approximation) aucun sujet on / je / tu / nous / vous sans indice', () => {
		expect([...new Set(itemsCm1().filter(sujetIlisible).map(phraseRemplie))]).toEqual([]);
	});
});

describe('#755 participe — témoins des détecteurs', () => {
	const filles = fab('Les filles de la classe sont @.', 'parties', {
		choix: ['partie', 'parties', 'partis'],
	});
	it('lecture de l’auxiliaire et de la zone du sujet', () => {
		expect(lecture(filles)).toEqual({
			aux: 'sont',
			zone: ['les', 'filles', 'de', 'la', 'classe'],
			participe: 'parties',
		});
		expect(lecture(fab('Elles ne sont pas encore @.', 'venues')).aux).toBe('sont');
		expect(lecture(fab('Les filles @.', 'sont parties')).aux).toBe('sont');
		expect(lecture(fab('Elle a @ la valise.', 'descendu')).aux).toBe('a');
	});
	it('genre et nombre, forme avec le mauvais mot', () => {
		expect(['née', 'nés', 'nées', 'né'].map(genreNombre)).toEqual(['fs', 'mp', 'fp', 'ms']);
		expect(formeMauvaisMot(filles)).toEqual(['partie']);
		expect(formeMauvaisMot(fab('Le frère des filles est @.', 'arrivé'))).toEqual([
			'arrivés',
			'arrivées',
		]);
		expect(formeMauvaisMot(fab('Les filles sont @.', 'parties'))).toBeNull();
	});
	it('détecteurs du critère 25', () => {
		expect(RE_DOUBLE_AUX.test('sorties')).toBe(true);
		expect(RE_DOUBLE_AUX.test('retournés')).toBe(true);
		expect(RE_DOUBLE_AUX.test('parties')).toBe(false);
		for (const p of ['descendues', 'redescendu', 'rentrée', 'entrés'])
			expect(RE_DOUBLE_AUX_EXTENSION.test(p), p).toBe(true);
		for (const p of ['arrivées', 'tombé', 'venue'])
			expect(RE_DOUBLE_AUX_EXTENSION.test(p), p).toBe(false);
		expect(RE_PRONOMINAL.test(mots("Elle s'est levée.").join(' '))).toBe(true);
		expect(RE_PRONOMINAL.test(mots('Elle est levée tôt.').join(' '))).toBe(false);
		expect(sujetIlisible(fab('Nous sommes @.', 'partis'))).toBe(true);
		expect(sujetIlisible(fab('Léa, tu es @.', 'partie'))).toBe(false);
		expect(sujetIlisible(filles)).toBe(false);
	});
});
