/* ============================================================
   #755 — gates des remontées de relecture retenues (règle de sortie #585, destin 1).

   Chaque bloc tient UNE remontée, sur la banque entière quand elle est exportée et sur
   un échantillon large tiré par l'API publique (`generate` / `generateSession`, sous
   graine fixe). Les attendus viennent de la règle énoncée par la relecture, pas du code :
   - 1. accord CM1 : jamais de « qui » au futur (la principale de ces phrases est au
     présent), et le futur reste présent ailleurs ;
   - 2. polysémie : deux phrases du même mot ne se suivent jamais dans une série ;
   - 3. polysémie : une définition ne reprend aucun mot plein d'une phrase rangée sous
     son sens (l'enfant trouverait par écho de mot, pas par le sens) ;
   - 4. nom ou verbe : aucune phrase n'écrit une forme d'un AUTRE mot de la banque (sur
     une fiche, elle donnerait la réponse d'un autre item) ;
   - 5. explications assemblées (accord et participe CM1) : pas de segment
     « au masculin pluriel » répété, pas de phrase ouverte sur « « minuscule », plus de
     jargon « pas de marque » ;
   - 6. bilan imprimé : la consigne d'une leçon qui l'a demandée (`consigneAuBilan`).

   Le temps d'une forme (gate 1) se lit à la morphologie du futur : radical du futur
   (infinitif, infinitif sans son -e pour -re, table des irréguliers) + -a / -ont. Pas de
   lecture du code de la banque.
   ============================================================ */
import { describe, it, expect } from 'vitest';
import type { Exercise } from '../src/core/exercise';
import { buildPrintableDOM } from '../src/core/lessons';
import { withSeed } from '../src/core/utils';
import { exercicePhraseAccord, PHRASES_ACCORD_CM1 } from '../src/data/francais/accord-sujet-cm1';
import { MOTS_POLYSEMIE, type MotPolysemie } from '../src/data/francais/polysemie';
import { MOTS_NOM_VERBE } from '../src/data/francais/nom-ou-verbe';
import { VERBES_CM1 } from '../src/data/francais/participe-passe-etre';
import {
	exercicePhraseParticipe,
	PHRASES_PARTICIPE_CM1,
} from '../src/data/francais/participe-passe-etre-cm1';
import {
	avantTrou,
	citations,
	lecon,
	mots,
	sansBalises,
	tirer,
	vueDe,
	type Vue,
} from './cm1-755-lecture';

const GRAINES = Array.from({ length: 200 }, (_, i) => 7550 + i);

/** Série d'une leçon au CM1, par son entrée publique, sous une graine fixe. */
function serie(id: string, count: number, graine: number): Exercise[] {
	const type = lecon(id).exerciseType;
	const s = withSeed(graine, () => type.generateSession?.(count, { level: 'cm1' }) ?? null);
	expect(s, `${id} : pas de série au CM1`).not.toBeNull();
	return s!;
}

/* ============================================================
   1. Accord CM1 : pas de « qui » au futur
   ============================================================ */
const ACCORD = 'fr-gram-accord-sujet-verbe';

/** Radical du futur : infinitif (1er groupe, -ir réguliers), infinitif sans son -e (-re),
    sauf irréguliers. Morphologie du français, pas la table de la banque. */
const FUTUR_IRREGULIER: Record<string, string> = {
	courir: 'courr',
	voir: 'verr',
	cueillir: 'cueiller',
	aller: 'ir',
	venir: 'viendr',
	faire: 'fer',
	être: 'ser',
	avoir: 'aur',
};
const radicalFutur = (inf: string): string =>
	FUTUR_IRREGULIER[inf] ?? (inf.endsWith('re') ? inf.slice(0, -1) : inf);
const infinitifAffiche = (v: Vue): string => /\(\s*([^)]+?)\s*\)/.exec(v.brut)?.[1] ?? '';

/** La forme attendue est un futur de la 3e personne (radical du futur + -a / -ont). */
function auFutur(v: Vue): boolean {
	const r = radicalFutur(infinitifAffiche(v));
	return v.reponse === `${r}a` || v.reponse === `${r}ont`;
}
/** Version large pour l'interdit : radical du futur, OU finale du futur (un verbe hors de
    la table des irréguliers ne doit pas passer entre les mailles). */
const peutEtreFutur = (v: Vue): boolean => auFutur(v) || /(ra|ront)$/.test(v.reponse);

const estQui = (v: Vue): boolean => mots(avantTrou(v)).at(-1) === 'qui';
const phraseRemplie = (v: Vue): string =>
	sansBalises(v.brut)
		.replace(/\s*\([^)]*\)/, '')
		.replace('@', v.reponse);

const isoles = (): Vue[] => tirer(lecon(ACCORD), 'cm1', 2000);
const seriesAccord = (): Vue[] =>
	[5, 8, 10, 20].flatMap((n) => GRAINES.flatMap((g) => serie(ACCORD, n, g).map((ex) => vueDe(ex))));

describe('#755 gate 1 : accord CM1, jamais de sujet « qui » au futur', () => {
	it('tirage isolé : des sujets « qui » tirés, aucun au futur', () => {
		const items = isoles();
		const qui = items.filter(estQui);
		expect(qui.length, 'précondition : aucun sujet « qui » tiré').toBeGreaterThan(50);
		expect(qui.filter(peutEtreFutur).map(phraseRemplie)).toEqual([]);
	});

	it('série (5, 8, 10, 20 items, 200 graines) : des sujets « qui », aucun au futur', () => {
		const items = seriesAccord();
		const qui = items.filter(estQui);
		expect(qui.length, 'précondition : aucun sujet « qui » en série').toBeGreaterThan(200);
		expect([...new Set(qui.filter(peutEtreFutur).map(phraseRemplie))]).toEqual([]);
	});

	it('le futur reste présent sur les autres sortes (environ un sur cinq, isolé comme en série)', () => {
		for (const [nom, items] of [
			['tirage isolé', isoles()],
			['série', seriesAccord()],
		] as const) {
			const autres = items.filter((v) => !estQui(v));
			const part = autres.filter(auFutur).length / autres.length;
			expect(part, `${nom} : part du futur hors « qui » = ${part.toFixed(3)}`).toBeGreaterThan(0.1);
			expect(part, `${nom} : part du futur hors « qui » = ${part.toFixed(3)}`).toBeLessThan(0.35);
		}
	});

	it('témoins du détecteur de futur et de « qui »', () => {
		const v = (brut: string, reponse: string): Vue => ({
			format: 'qcm',
			brut,
			reponse,
			choix: null,
			tokens: null,
			consigne: '',
			explication: '',
			parle: '',
		});
		expect(auFutur(v('Les élèves qui @ (jouer) dans la cour.', 'joueront'))).toBe(true);
		expect(auFutur(v('La fillette qui @ (rire) avec Léa.', 'rira'))).toBe(true);
		expect(auFutur(v('Les enfants qui @ (courir) vite.', 'courront'))).toBe(true);
		expect(auFutur(v('Le chat des voisins @ (voir) un oiseau.', 'verra'))).toBe(true);
		expect(auFutur(v('Les enfants qui @ (courir) vite.', 'courent'))).toBe(false);
		expect(auFutur(v('Le garçon qui @ (parler) au maître.', 'parlait'))).toBe(false);
		expect(peutEtreFutur(v('Le lapin qui @ (bondir) dans le pré.', 'bondira'))).toBe(true);
		expect(estQui(v('Les élèves qui @ (jouer) dans la cour sont mes amis.', 'jouent'))).toBe(true);
		expect(estQui(v('Les enfants de la voisine @ (jouer) dans la cour.', 'jouent'))).toBe(false);
	});
});

/* ============================================================
   2. Polysémie : deux phrases du même mot jamais voisines dans une série
   ============================================================ */
const POLYSEMIE = 'fr-vocab-polysemie';

/** Phrase citée de l'énoncé (gras compris) : « Dans « … », le mot … ». */
const phraseCitee = (ex: Exercise): string =>
	ex.type === 'qcm' ? (citations(ex.question)[0] ?? '') : '';
const MOT_DE_PHRASE = new Map<string, MotPolysemie>(
	MOTS_POLYSEMIE.flatMap((m) => m.sens.flatMap((s) => s.phrases.map((p) => [p, m] as const))),
);
function motDe(ex: Exercise): string {
	const m = MOT_DE_PHRASE.get(phraseCitee(ex));
	expect(m, `phrase hors banque : ${phraseCitee(ex)}`).toBeDefined();
	return m!.mot;
}

/** Positions où le même mot revient juste après lui-même. */
function voisinsDuMemeMot(serieMots: string[]): string[] {
	return serieMots.flatMap((m, i) => (i > 0 && serieMots[i - 1] === m ? [`${i}:${m}`] : []));
}

describe('#755 gate 2 : polysémie, deux phrases du même mot ne se suivent jamais', () => {
	for (const n of [8, 20])
		it(`séries de ${n}, sur 200 graines`, () => {
			let doubles = 0;
			const fautes: string[] = [];
			for (const g of GRAINES) {
				const serieMots = serie(POLYSEMIE, n, g).map(motDe);
				doubles += serieMots.length - new Set(serieMots).size;
				const v = voisinsDuMemeMot(serieMots);
				if (v.length) fautes.push(`graine ${g} : ${serieMots.join(' ')} (${v.join(', ')})`);
			}
			// Sans mot qui revient, la règle ne garderait rien.
			expect(doubles, 'précondition : aucun mot ne revient dans les séries').toBeGreaterThan(0);
			expect(fautes).toEqual([]);
		});

	it('témoin du détecteur de voisins', () => {
		expect(voisinsDuMemeMot(['clé', 'bois', 'bois', 'col'])).toEqual(['2:bois']);
		expect(voisinsDuMemeMot(['clé', 'bois', 'clé', 'bois'])).toEqual([]);
	});
});

/* ============================================================
   3. Polysémie : une définition ne reprend aucun mot plein de ses phrases
   ============================================================ */
/** Mots outils (classes fermées : déterminants, pronoms, prépositions, conjonctions,
    adverbes grammaticaux, auxiliaires), sans accents, de 4 lettres et plus. Liste écrite
    d'après la grammaire, pas d'après les définitions de la banque. */
const MOTS_OUTILS = new Set(
	(
		'dans avec pour sans sous vers chez entre contre depuis pendant avant apres devant ' +
		'derriere parmi selon jusqu jusque durant malgre ' +
		'elle elles nous vous leur leurs cette ceux celle celles celui cela ceci quoi dont ' +
		'lequel laquelle lesquels lesquelles quel quelle quels quelles chaque certain ' +
		'certains certaine certaines plusieurs aucun aucune autre autres meme memes notre ' +
		'votre toute tout tous toutes deux trois quatre cinq ' +
		'quand comme mais donc puis alors ainsi parce lorsque puisque quoique ' +
		'plus moins tres aussi encore jamais toujours souvent assez trop ' +
		'sont etre avoir suis sommes etes etait etaient avons avez avait avaient'
	).split(' '),
);
const sansAccents = (s: string): string => s.normalize('NFD').replace(/\p{M}/gu, '');
/** Radicaux des mots pleins : minuscules, sans accents, 4 lettres et plus, 5 premières
    lettres. Rend radical → mot d'origine (pour le message d'erreur). */
function radicaux(texte: string): Map<string, string> {
	const out = new Map<string, string>();
	for (const brut of sansBalises(texte).split(/[^\p{L}]+/u)) {
		const m = sansAccents(brut.toLowerCase());
		if (m.length < 4 || MOTS_OUTILS.has(m)) continue;
		out.set(m.slice(0, 5), brut);
	}
	return out;
}

/** Échos jugés acceptables par la relecture #755 : `mot|mot de la définition|mot de la
    phrase`. Toute nouvelle exception se discute à la relecture et s'écrit ici. */
const ECHOS_ADMIS: Record<string, string> = {
	'prise|pêche|pêcheur':
		"« à la pêche ou à la chasse » est le contexte même du sens ; « pêcheur » nomme la personne, pas l'animal attrapé, et les deux autres sens de « prise » n'ont aucun rapport avec la pêche.",
	'droite|tracée|Trace':
		"tracer est le geste de la géométrie, il ne désigne aucun objet ; l'autre sens (« côté opposé à la gauche ») ne se trace pas, donc l'écho ne trahit pas le sens par élimination.",
};

function echosDefinitionPhrase(): string[] {
	const out: string[] = [];
	for (const m of MOTS_POLYSEMIE)
		for (const s of m.sens) {
			const def = radicaux(s.definition);
			for (const phrase of s.phrases)
				for (const [rad, motPhrase] of radicaux(phrase))
					if (def.has(rad)) out.push(`${m.mot}|${def.get(rad)}|${motPhrase}`);
		}
	return out;
}

describe('#755 gate 3 : polysémie, une définition ne reprend aucun mot plein de ses phrases', () => {
	it('aucun écho hors des exceptions écrites', () => {
		expect(echosDefinitionPhrase().filter((e) => !(e in ECHOS_ADMIS))).toEqual([]);
	});

	it('chaque exception écrite correspond encore à un écho réel (pas de liste morte)', () => {
		const echos = new Set(echosDefinitionPhrase());
		expect(Object.keys(ECHOS_ADMIS).filter((e) => !echos.has(e))).toEqual([]);
	});

	it('témoins du radical', () => {
		expect([...radicaux("Le facteur m'apporte une **lettre**.").keys()]).toEqual([
			'facte',
			'appor',
			'lettr',
		]);
		// accents ôtés, 5 lettres suffisent, mots outils et mots courts ignorés
		expect(radicaux('animal attrapé à la pêche').has('peche')).toBe(true);
		expect(radicaux('Le pêcheur montre sa prise').has('peche')).toBe(true);
		expect(radicaux('dans avec pour une').size).toBe(0);
		expect(radicaux('Trace une droite').has('trace')).toBe(true);
	});
});

/* ============================================================
   4. Nom ou verbe : aucune phrase n'écrit une forme d'un autre mot de la banque
   ============================================================ */
/** Échos admis : `mot de l'item|forme d'un autre mot écrite dans sa phrase`. */
const FORMES_ADMISES: Record<string, string> = {};

function formesEtrangeres(): string[] {
	const out: string[] = [];
	for (const m of MOTS_NOM_VERBE)
		for (const p of m.phrases) {
			const lus = new Set(mots(p.phrase));
			for (const autre of MOTS_NOM_VERBE) {
				if (autre === m) continue;
				for (const f of [autre.base, `${autre.base}s`, `${autre.base}nt`])
					if (lus.has(f)) out.push(`${m.base}|${f} : ${p.phrase}`);
			}
		}
	return out;
}

describe('#755 gate 4 : nom ou verbe, aucune phrase ne donne la réponse d’un autre item', () => {
	it('aucune forme (base, base+s, base+nt) d’un autre mot de la banque dans une phrase', () => {
		expect(formesEtrangeres().filter((e) => !(e.split(' : ')[0] in FORMES_ADMISES))).toEqual([]);
	});

	it('témoin : la forme est cherchée en mot entier, accents compris', () => {
		const lus = (s: string): Set<string> => new Set(mots(s));
		expect(lus('Les vendeurs @ les fruits sur la table du marché.').has('marche')).toBe(false);
		expect(lus("Les élèves @ jusqu'à la plage.").has('élèves')).toBe(true);
		expect(lus('Les danseurs @ sur scène.').has('danse')).toBe(false);
	});
});

/* ============================================================
   5. Explications assemblées (accord CM1, participe CM1)
   ============================================================ */
const PARTICIPE = 'fr-accords-participe-etre';

const explicationDe = (ex: Exercise): string => (ex.type === 'qcm' ? (ex.explication ?? '') : '');

function explicationsAccord(): string[] {
	const banque = withSeed(755, () =>
		PHRASES_ACCORD_CM1.flatMap((p) =>
			(['present', 'imparfait', 'futur'] as const).map((t) => exercicePhraseAccord(p, t)),
		),
	);
	return [
		...banque.map(explicationDe),
		...tirer(lecon(ACCORD), 'cm1', 400).map((v) => v.explication),
	];
}
function explicationsParticipe(): string[] {
	const banque = withSeed(755, () =>
		PHRASES_PARTICIPE_CM1.map((p) => exercicePhraseParticipe(p, VERBES_CM1)),
	);
	return [
		...banque.map(explicationDe),
		...tirer(lecon(PARTICIPE), 'cm1', 400).map((v) => v.explication),
	];
}

/** Segment de genre et de nombre (« au masculin pluriel », « au pluriel ») répété. */
function segmentRepete(e: string): string | null {
	const vus = new Set<string>();
	for (const m of e.matchAll(/\bau (?:(?:masculin|féminin) )?(?:singulier|pluriel)\b/gi)) {
		const k = m[0].toLowerCase();
		if (vus.has(k)) return k;
		vus.add(k);
	}
	return null;
}
/** Phrase ouverte sur un guillemet suivi d'une minuscule (« « le pommier » n'est… »). */
const ouvreSurMinuscule = (e: string): boolean =>
	e.split(/(?<=[.!?…])\s+/).some((phrase) => /^«\s*\p{Ll}/u.test(phrase.trim()));
const jargon = (e: string): boolean => /pas de marque/i.test(e);

describe('#755 gate 5 : explications assemblées de l’accord et du participe CM1', () => {
	for (const [nom, lire] of [
		['accord CM1', explicationsAccord],
		['participe CM1', explicationsParticipe],
	] as const) {
		it(`${nom} : toutes les explications sont lues (précondition)`, () => {
			const es = lire();
			expect(es.length).toBeGreaterThan(50);
			expect(es.filter((e) => !e.trim())).toEqual([]);
		});
		it(`${nom} : aucun segment « au … singulier/pluriel » répété`, () => {
			expect([...new Set(lire().filter((e) => segmentRepete(e)))]).toEqual([]);
		});
		it(`${nom} : aucune phrase ne commence par « suivi d’une minuscule`, () => {
			expect([...new Set(lire().filter(ouvreSurMinuscule))]).toEqual([]);
		});
		it(`${nom} : aucun « pas de marque »`, () => {
			expect([...new Set(lire().filter(jargon))]).toEqual([]);
		});
	}

	it('témoins des détecteurs', () => {
		expect(
			segmentRepete(
				'Le sujet est « Paul et son père », au masculin pluriel, au masculin pluriel : on ajoute un -s.',
			),
		).toBe('au masculin pluriel');
		expect(
			segmentRepete('Le sujet est « les amies », au féminin pluriel : on ajoute un -e et un -s.'),
		).toBeNull();
		expect(segmentRepete('Le sujet est au pluriel. Le nom noyau est au pluriel.')).toBe(
			'au pluriel',
		);
		expect(ouvreSurMinuscule('Le sujet est « le chien ». « le pommier » n’est pas le sujet.')).toBe(
			true,
		);
		expect(ouvreSurMinuscule('« le pommier » n’est pas le sujet.')).toBe(true);
		expect(ouvreSurMinuscule('Attention : « le pommier » n’est pas le sujet.')).toBe(false);
		expect(ouvreSurMinuscule('« Paul et Léa » chantent.')).toBe(false);
		expect(jargon('Au singulier : pas de marque.')).toBe(true);
		expect(jargon("Au singulier : on n'ajoute rien.")).toBe(false);
	});
});

/* ============================================================
   6. Consigne au bilan imprimé (`consigneAuBilan`)
   ============================================================ */
const NOM_OU_VERBE = 'fr-gram-nom-ou-verbe';
/** Saisie ouverte au CM1, avec une consigne de fiche, SANS l'option. */
const SAISIE_SANS_OPTION = 'fr-conj-etre-futur';
/** QCM ouvert au CM1. */
const QCM = POLYSEMIE;

interface BlocLu {
	theme: string;
	consignes: string[];
	nbCasesQcm: number;
}
function blocsDuBilan(lessonIds: string[], graine = 755): BlocLu[] {
	const dom = withSeed(graine, () =>
		buildPrintableDOM({ title: 'Bilan #755', lessonIds, kind: 'bilan', nbQ: 3, level: 'cm1' }),
	);
	const hote = document.createElement('div');
	hote.innerHTML = dom.balisage;
	return [...hote.querySelectorAll('.bloc')].map((b) => ({
		theme: b.querySelector('.btheme')?.textContent?.trim() ?? '',
		consignes: [...b.querySelectorAll('.bloc-consigne')].map((c) => c.textContent?.trim() ?? ''),
		nbCasesQcm: b.querySelectorAll('.qcm-print-box').length,
	}));
}
/** Consigne que la FICHE imprimée de la leçon donne à l'enfant. */
function consigneDeFiche(id: string): string {
	const dom = withSeed(755, () =>
		buildPrintableDOM({ title: 'Fiche', lessonIds: [id], kind: 'fiches', level: 'cm1' }),
	);
	const hote = document.createElement('div');
	hote.innerHTML = dom.balisage;
	return hote.querySelector('.consigne-line')?.textContent?.trim() ?? '';
}
const blocDe = (blocs: BlocLu[], id: string): BlocLu => {
	const theme = blocsDuBilan([id])[0]?.theme;
	const b = blocs.find((x) => x.theme === theme);
	expect(b, `bloc de ${id} absent du bilan`).toBeDefined();
	return b!;
};

describe('#755 gate 6 : consigne au bilan imprimé', () => {
	const ids = [NOM_OU_VERBE, SAISIE_SANS_OPTION, QCM];

	it('le bilan contient un bloc par leçon (précondition)', () => {
		expect(blocsDuBilan(ids)).toHaveLength(3);
	});

	it('« Nom ou verbe ? » (saisie) : son bloc porte la consigne de sa fiche, une seule fois', () => {
		const consigne = consigneDeFiche(NOM_OU_VERBE);
		expect(consigne, 'précondition : la fiche de la leçon a une consigne').not.toBe('');
		for (const g of [755, 756, 757]) {
			const b = blocDe(blocsDuBilan(ids, g), NOM_OU_VERBE);
			expect(b.nbCasesQcm, 'précondition : le bilan de la leçon est en saisie').toBe(0);
			expect(b.consignes).toEqual([consigne]);
		}
	});

	it('une saisie d’une autre leçon, sans l’option : aucune consigne dans son bloc', () => {
		expect(consigneDeFiche(SAISIE_SANS_OPTION), 'précondition : sa fiche a une consigne').not.toBe(
			'',
		);
		const b = blocDe(blocsDuBilan(ids), SAISIE_SANS_OPTION);
		expect(b.nbCasesQcm, 'précondition : bloc en saisie').toBe(0);
		expect(b.consignes).toEqual([]);
	});

	it('un bloc de QCM garde « Coche la bonne réponse. », et rien d’autre', () => {
		const b = blocDe(blocsDuBilan(ids), QCM);
		expect(b.nbCasesQcm, 'précondition : bloc de QCM').toBeGreaterThan(0);
		expect(b.consignes).toEqual(['Coche la bonne réponse.']);
	});
});
