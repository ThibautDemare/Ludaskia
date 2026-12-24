/* ============================================================
   #755 — nouvelle leçon CM1 « nom ou verbe : -s ou -nt » (`fr-gram-nom-ou-verbe`,
   programme l.262-263) : critères 10 à 12 et 24. Écrit AVANT l'implémentation : rouge.

   Attendus dérivés de la langue, pas du code :
   - le mot travaillé a la MÊME forme au singulier comme nom et comme verbe (une élève /
     il élève) ; ses formes sont donc base, base+s, base+nt (élève, élèves, élèvent) ;
     « -es pour le verbe avec tu » impose une base en -e ;
   - la nature attendue se lit au mot qui précède le trou (oracle `natureAttendue`) :
     « tu » → verbe (-es) ; « ils / elles » → verbe (-nt) ; déterminant pluriel → nom
     (-s) ; déterminant singulier → nom sans marque ; « il / elle / on » → verbe sans
     marque. Entre le pronom et le trou, les pronoms compléments (les, lui, ne…) sont
     sautés. Un contexte que l'oracle ne sait pas classer (« Les élèves @ des poules »,
     sujet nominal ; un adjectif devant le nom) n'est pas jugé par lui ;
   - le lexique Grammalecte du dépôt (`lexique-lookup`, `verbs-lookup`) sert de témoin
     indépendant que le mot est un nom ET un verbe du 1er groupe de même singulier.

   Une « série » est ce que tire le runner QCM (`ui/lecon-qcm.ts`) : `generateSession`
   si la fabrique le propose, sinon des tirages indépendants, sur 8 questions
   (`QUESTIONS_PAR_FICHE`, même nombre que `NB_QUESTIONS` du runner).

   LAISSÉ À LA RELECTURE :
   - critère 24 : « aucune phrase où deux formes sont justes » au-delà de l'oracle (sens
     de la phrase, lecture alternative) ;
   - critère 12 : la justesse de ce que dit la correction (on vérifie qu'elle nomme la
     bonne nature quand l'oracle la connaît). Hors QCM, l'exercice « text » n'a pas de
     champ de correction : la vérification ne porte que sur les items à choix.
   ============================================================ */
import { describe, it, expect } from 'vitest';
import type { ExerciseMode } from '../src/core/exercise';
import { withSeed } from '../src/core/utils';
import { QUESTIONS_PAR_FICHE } from '../src/core/build';
import { lookupConjugaison } from '../src/data/francais/verbs-lookup';
import { formesNomAdj } from '../src/data/francais/lexique-lookup';
import {
	CLITIQUES,
	DET_PLURIEL,
	DET_SINGULIER,
	echantillonCm1,
	exigeNiveau,
	fab,
	lecon,
	modesDe,
	mots,
	phraseBrute,
	vueDe,
	type Vue,
} from './cm1-755-lecture';

const ID = 'fr-gram-nom-ou-verbe';
const SERIES = 1000;
const itemsCm1 = (): Vue[] => echantillonCm1(ID, 1200);
function leconCm1() {
	const l = lecon(ID);
	exigeNiveau(l, 'cm1');
	return l;
}
/** Séries telles que les tire le runner (session d'un coup si la fabrique le sait). */
function seriesCm1(mode: ExerciseMode | undefined): Vue[][] {
	const t = leconCm1().exerciseType;
	const opts = { level: 'cm1' as const, mode };
	return withSeed(11, () =>
		Array.from({ length: SERIES }, () =>
			(
				t.generateSession?.(QUESTIONS_PAR_FICHE, opts) ??
				Array.from({ length: QUESTIONS_PAR_FICHE }, () => t.generate(opts))
			).map((ex) => vueDe(ex, mode)),
		),
	);
}

/** Base (forme du singulier) : la plus courte des formes proposées, sinon la réponse
    privée de sa marque. */
function base(v: Vue): string {
	if (v.choix?.length) return [...v.choix].sort((a, b) => a.length - b.length)[0];
	return v.reponse.replace(/nt$/, '').replace(/s$/, '');
}
type Marque = '' | 's' | 'nt';
function marque(v: Vue): Marque | null {
	const b = base(v);
	return v.reponse === b ? '' : v.reponse === b + 's' ? 's' : v.reponse === b + 'nt' ? 'nt' : null;
}

type Nature = 'nom' | 'verbe';
interface Attendu {
	nature: Nature;
	marque: Marque;
	cas: 'nom-pluriel' | 'nom-singulier' | 'verbe-tu' | 'verbe-3pl' | 'verbe-3sg';
}
/* Déterminants qui annoncent un nom : ceux du groupe nominal, plus les quantifiants. */
const DET_PLURIEL_NOM = new Set([
	...DET_PLURIEL,
	'aux',
	'quelques',
	'plusieurs',
	'deux',
	'trois',
	'quatre',
	'cinq',
	'dix',
	'certains',
	'certaines',
]);
const DET_SINGULIER_NOM = new Set([...DET_SINGULIER, 'un', 'une', 'du', 'au', 'chaque']);
/** Oracle : nature et marque attendues, lues au mot qui précède le trou ; null si le
    contexte ne suffit pas à trancher. */
function natureAttendue(v: Vue): Attendu | null {
	const p = phraseBrute(v);
	const i = p.indexOf('@');
	if (i < 0) return null;
	const m = mots(p.slice(0, i).replace(/\([^)]*\)/g, ' '));
	let j = m.length - 1;
	while (j > 0 && CLITIQUES.has(m[j])) j--;
	const pronom = m[j];
	if (pronom === 'tu') return { nature: 'verbe', marque: 's', cas: 'verbe-tu' };
	if (pronom === 'ils' || pronom === 'elles')
		return { nature: 'verbe', marque: 'nt', cas: 'verbe-3pl' };
	if (pronom === 'il' || pronom === 'elle' || pronom === 'on')
		return { nature: 'verbe', marque: '', cas: 'verbe-3sg' };
	const dernier = m[m.length - 1];
	if (DET_PLURIEL_NOM.has(dernier)) return { nature: 'nom', marque: 's', cas: 'nom-pluriel' };
	if (DET_SINGULIER_NOM.has(dernier)) return { nature: 'nom', marque: '', cas: 'nom-singulier' };
	return null;
}
/** Nature dite par la correction (« nom » ou « verbe », pas les deux), sinon null. */
function natureDite(explication: string): Nature | null {
	const m = ` ${mots(explication).join(' ')} `;
	const nom = m.includes(' nom ');
	const verbe = m.includes(' verbe ');
	return nom === verbe ? null : nom ? 'nom' : 'verbe';
}
const natureDe = (v: Vue): Nature | null =>
	natureAttendue(v)?.nature ?? (marque(v) === 'nt' ? 'verbe' : natureDite(v.explication));

/* Mots dont le nom et le verbe s'écrivent différemment au singulier (critère 24). */
const RE_SINGULIERS_DIFFERENTS =
	/^(travail|conseil|réveil|sommeil|accueil|éveil|détail|recueil|appel|rappel|cri|oubli|envoi|essai|appui|ennui|pli)(l?e)?$/;

/** Témoin lexical : la base est un nom (ou adjectif) au singulier ET la 3e personne d'un
    verbe du 1er groupe (base+r), dont « tu » vaut base+s et « ils » base+nt. */
const verdicts = new Map<string, string | null>();
async function fauteLexicale(b: string): Promise<string | null> {
	if (verdicts.has(b)) return verdicts.get(b)!;
	let faute: string | null = null;
	// Infinitifs candidats : il porte / porter, il élève / élever, il cède / céder,
	// il jette / jeter, il appelle / appeler.
	const candidats = [
		b,
		b.replace(/è([^è]*)$/, 'e$1'),
		b.replace(/è([^è]*)$/, 'é$1'),
		b.replace(/(tt|ll)e$/, (m) => m[0] + 'e'),
	].map((x) => x + 'r');
	let c = null;
	for (const inf of new Set(candidats)) {
		const essai = await lookupConjugaison(inf, 'present');
		if (essai && essai.formes[2] === b) {
			c = essai;
			break;
		}
	}
	const n = await formesNomAdj(b);
	if (n.statut === 'inconnu') faute = 'lexique illisible';
	else if (!c) faute = `« ${b} » n'est la 3e personne d'aucun verbe en -er`;
	else if (
		c.formes[2] !== b ||
		![c.formes[1], ...c.variantes[1]].includes(b + 's') ||
		c.formes[5] !== b + 'nt'
	)
		faute = `« ${b} » n'est pas « il ${b} / tu ${b}s / ils ${b}nt »`;
	else if (n.statut === 'aucune') faute = `« ${b} » n'est pas un nom`;
	else if (
		n.statut === 'trouve' &&
		!(
			[...n.formes.ms, ...n.formes.fs].includes(b) &&
			[...n.formes.mp, ...n.formes.fp].includes(b + 's')
		)
	)
		faute = `le nom « ${b} » n'a pas « ${b}s » pour pluriel`;
	verdicts.set(b, faute);
	return faute;
}

/* ============================================================ */

describe('#755 critère 10 : écrire un mot nom-et-verbe avec la marque de sa nature', () => {
	it('chaque item est une phrase à trou dont la réponse est base, base+s ou base+nt (base en -e)', () => {
		const fautes = new Set<string>();
		for (const v of itemsCm1()) {
			const p = phraseBrute(v).trim();
			if (!p.includes('@') || !/^[A-ZÀÂÇÉÈÊÎÔÙÛ]/.test(p) || !/[.!?]\s*»?$/.test(p))
				fautes.add(`pas une phrase à trou : ${p}`);
			if (marque(v) === null) fautes.add(`${v.reponse} n'est pas une forme de ${base(v)}`);
			if (!base(v).endsWith('e')) fautes.add(`base sans -e : ${base(v)}`);
		}
		expect([...fautes]).toEqual([]);
	});

	it('les trois cas du programme sont travaillés : nom pluriel (-s), verbe avec tu (-es), verbe avec ils (-nt)', () => {
		const cas = new Set(itemsCm1().map((v) => natureAttendue(v)?.cas));
		for (const c of ['nom-pluriel', 'verbe-tu', 'verbe-3pl']) expect(cas, c).toContain(c);
	});

	it('quand le contexte tranche, la réponse porte la marque attendue', () => {
		const fautes = new Set<string>();
		for (const v of itemsCm1()) {
			const a = natureAttendue(v);
			if (a && marque(v) !== a.marque)
				fautes.add(`${phraseBrute(v)} → ${v.reponse} (attendu : ${a.cas})`);
		}
		expect([...fautes]).toEqual([]);
	});
});

describe('#755 critère 11 : dans une même série, un même mot comme nom et comme verbe', () => {
	it('chaque série de 8 contient un mot tiré une fois comme nom, une fois comme verbe', () => {
		const l = leconCm1();
		for (const mode of modesDe(l)) {
			const ratees: string[] = [];
			for (const serie of seriesCm1(mode)) {
				const natures = new Map<string, Set<Nature | null>>();
				for (const v of serie)
					natures.set(base(v), (natures.get(base(v)) ?? new Set()).add(natureDe(v)));
				const ok = [...natures.values()].some((s) => s.has('nom') && s.has('verbe'));
				if (!ok) ratees.push(serie.map((v) => `${phraseBrute(v)} [${v.reponse}]`).join(' | '));
			}
			expect(ratees.length, `mode ${mode ?? '-'} ; ex. : ${ratees[0] ?? ''}`).toBe(0);
		}
	});
});

describe('#755 critère 12 : formes proposées et correction (items à choix seulement)', () => {
	it('les formes proposées sont les formes du mot (base, base+s, base+nt), distinctes', () => {
		// Critère CONDITIONNEL (« quand des formes sont proposées ») : sans item à choix au
		// CM1, ce test ne garde rien, et c'est voulu.
		const fautes = new Set<string>();
		for (const v of itemsCm1()) {
			if (!v.choix) continue;
			const b = base(v);
			const permises = [b, b + 's', b + 'nt'];
			if (
				v.choix.length < 2 ||
				new Set(v.choix).size !== v.choix.length ||
				v.choix.some((c) => !permises.includes(c))
			)
				fautes.add(v.choix.join(' / '));
		}
		expect([...fautes]).toEqual([]);
	});

	it('la correction dit si le mot est un nom ou un verbe, et dit juste quand le contexte tranche', () => {
		const fautes = new Set<string>();
		for (const v of itemsCm1()) {
			if (!v.choix) continue;
			const dite = natureDite(v.explication);
			const attendue = natureAttendue(v)?.nature ?? (marque(v) === 'nt' ? 'verbe' : null);
			if (!dite || (attendue && dite !== attendue))
				fautes.add(`${phraseBrute(v)} → ${v.explication}`);
		}
		expect([...fautes]).toEqual([]);
	});
});

describe('#755 critère 24 : ce qui ne doit pas arriver (nom ou verbe)', () => {
	it('aucun mot dont le nom et le verbe diffèrent au singulier (liste connue)', () => {
		const fautifs = [...new Set(itemsCm1().map(base))].filter((b) =>
			RE_SINGULIERS_DIFFERENTS.test(b),
		);
		expect(fautifs).toEqual([]);
	});

	it('chaque mot est, au lexique, un nom et un verbe de même singulier', async () => {
		const fautes: string[] = [];
		for (const b of new Set(itemsCm1().map(base))) {
			const f = await fauteLexicale(b);
			if (f) fautes.push(f);
		}
		expect(fautes).toEqual([]);
	});
});

describe('#755 nom ou verbe — témoins des détecteurs', () => {
	it('oracle de nature', () => {
		expect(natureAttendue(fab('Tu @ des poules.', 'élèves'))?.cas).toBe('verbe-tu');
		expect(natureAttendue(fab('Tu les @ avec soin.', 'élèves'))?.cas).toBe('verbe-tu');
		expect(natureAttendue(fab('Elles ne @ pas.', 'dansent'))?.cas).toBe('verbe-3pl');
		expect(natureAttendue(fab('Les @ de la classe chantent.', 'élèves'))?.cas).toBe('nom-pluriel');
		expect(natureAttendue(fab('Une @ chante.', 'élève'))?.cas).toBe('nom-singulier');
		expect(natureAttendue(fab('Les élèves @ des poules.', 'élèvent'))).toBeNull();
	});
	it('base et marque', () => {
		const v = fab('Ils @ des poules.', 'élèvent', { choix: ['élèves', 'élève', 'élèvent'] });
		expect(base(v)).toBe('élève');
		expect(marque(v)).toBe('nt');
		expect(marque(fab('Ils @.', 'élèvont', { choix: ['élève', 'élèvont'] }))).toBeNull();
	});
	it('nature dite par la correction', () => {
		expect(natureDite('Ici, « élèves » est un nom au pluriel.')).toBe('nom');
		expect(natureDite('« élèvent » est le verbe élever.')).toBe('verbe');
		expect(natureDite('Bravo !')).toBeNull();
	});
	it('singuliers différents et témoin lexical', async () => {
		expect(RE_SINGULIERS_DIFFERENTS.test('travaille')).toBe(true);
		expect(RE_SINGULIERS_DIFFERENTS.test('crie')).toBe(true);
		expect(RE_SINGULIERS_DIFFERENTS.test('élève')).toBe(false);
		expect(await fauteLexicale('élève')).toBeNull();
		expect(await fauteLexicale('porte')).toBeNull();
		expect(await fauteLexicale('travaille')).not.toBeNull();
		expect(await fauteLexicale('chante')).not.toBeNull(); // verbe, mais « une chante » n'existe pas
	});
});
