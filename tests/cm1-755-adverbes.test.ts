/* ============================================================
   #755 — adverbes au CM1 (`fr-gram-classes`) : critères 17, 18 et 26. Écrit AVANT
   l'implémentation : rouge à l'arrivée.

   Deux sortes d'items CM1, reconnues sur ce que l'enfant lit (pas sur la donnée) :
   - REPÉRAGE : la tâche parle d'« adverbe » et l'item porte une phrase (citation « … »
     d'au moins trois mots, ou les mots d'un « clique sur le mot ») dont la réponse est
     un mot ;
   - INVARIABILITÉ : la tâche demande quel mot « ne change jamais de forme » (ou « est
     invariable », « ne varie pas », « ne s'accorde pas »).
   Les mots parmi lesquels on choisit sont les choix (QCM), les mots de la phrase
   (clic, saisie). Le CM1 peut garder les questions « classe / article » du CE2 : elles ne
   sont ni exigées ni interdites ici.

   « Adjectif de même forme » (critère 17), lu sans lexique : un mot qui est la réponse
   d'un repérage ET un mauvais choix dans un autre (« Il parle fort » / « un vent fort »).

   APPROXIMATIONS : « deux adverbes dans la phrase » (critère 26) se détecte avec une liste
   d'adverbes fréquents (`ADVERBES_REF`), les adverbes répondus ailleurs dans la banque, et
   la négation (« ne … pas » est un adverbe) ; les adjectifs de même forme proposés comme
   pièges en sont exclus. Sonde sur la banque CE2 du 24/12/2026 : un seul cas signalé, et
   c'est un vrai (« mon frère ne ment jamais »). Les mots de liaison retenus sont `LIAISON`.
   « avant, après, depuis » sont refusés partout, phrase comprise (lecture stricte :
   l'enfant les y prendrait pour l'adverbe) ; « tout » seulement en réponse ou en choix
   (« tous les jours » est un déterminant).

   LAISSÉ À LA RELECTURE : que les mauvais choix soient bien « de classes variées », et
   qu'aucun mot de la phrase hors liste ne soit un second adverbe.
   ============================================================ */
import { describe, it, expect } from 'vitest';
import { citations, echantillonCm1, fab, mots, sansBalises, type Vue } from './cm1-755-lecture';

const ID = 'fr-gram-classes';

/** Ce qu'un item d'adverbes donne à lire. */
interface ItemAdv {
	tache: string; // ce qui dit la tâche (énoncé hors clic, consigne, texte lu)
	phrase: string[] | null; // mots de la phrase porteuse, null s'il n'y en a pas
	reponse: string;
	parmi: string[]; // mots parmi lesquels on choisit
}
function lireAdv(v: Vue): ItemAdv {
	const reponse = v.reponse.toLowerCase();
	if (v.format === 'clicMot') {
		const phrase = mots(v.brut);
		return { tache: `${v.consigne} ${v.parle}`, phrase, reponse, parmi: phrase };
	}
	const phrase =
		citations(sansBalises(v.brut))
			.map(mots)
			.find((m) => m.length >= 3) ?? null;
	return {
		tache: `${v.brut} ${v.consigne} ${v.parle}`,
		phrase,
		reponse,
		parmi: v.choix ? v.choix.map((c) => c.toLowerCase()) : (phrase ?? []),
	};
}
const itemsCm1 = (): ItemAdv[] => echantillonCm1(ID, 1500).map(lireAdv);

const RE_INVARIABLE =
	/ne change (jamais|pas) de forme|invariable|ne varie (jamais|pas)|ne s.accorde (jamais|pas)/;
const estInvariabilite = (a: ItemAdv): boolean => RE_INVARIABLE.test(a.tache.toLowerCase());
const estReperage = (a: ItemAdv): boolean =>
	mots(a.tache).includes('adverbe') &&
	!!a.phrase &&
	a.phrase.includes(a.reponse) &&
	!estInvariabilite(a);
const leurres = (a: ItemAdv): string[] => a.parmi.filter((m) => m !== a.reponse);

/* Adverbes fréquents (hors adjectifs de même forme : fort, bas, haut, clair, juste…). */
const ADVERBES_REF = new Set(
	"très trop bien mal vite souvent toujours jamais déjà encore beaucoup peu assez hier demain aujourd' ici là partout tard tôt longtemps parfois ensemble aussi maintenant bientôt dehors dedans loin plus moins autant presque vraiment lentement doucement rapidement calmement gentiment facilement tranquillement prudemment bruyamment".split(
		' ',
	),
);
const LIAISON = [
	'pourtant',
	'alors',
	'cependant',
	'toutefois',
	'néanmoins',
	'donc',
	'puis',
	'ensuite',
];
const PREP_ADV = ['avant', 'après', 'depuis'];
const TOUT = ['tout', 'toute', 'tous', 'toutes'];

/** Adverbes répondus dans la banque, et ceux qui y servent aussi de piège (adjectifs de
    même forme). */
function inventaire(items: ItemAdv[]): { repondus: Set<string>; pieges: Set<string> } {
	const rep = items.filter(estReperage);
	const repondus = new Set(rep.map((a) => a.reponse));
	return { repondus, pieges: new Set(rep.flatMap(leurres).filter((m) => repondus.has(m))) };
}
/** Mots de la phrase, autres que la réponse, qui sont aussi des adverbes. */
function autresAdverbes(a: ItemAdv, repondus: Set<string>, pieges: Set<string>): string[] {
	return (a.phrase ?? []).filter(
		(m) =>
			m !== a.reponse &&
			(m === 'ne' || m === "n'" || ((ADVERBES_REF.has(m) || repondus.has(m)) && !pieges.has(m))),
	);
}
const decrit = (a: ItemAdv): string => `${a.reponse} parmi ${a.parmi.join('/')}`;

/* ============================================================ */

describe('#755 critère 17 : repérer l’adverbe parmi des mots de classes variées', () => {
	it('il y a des items de repérage, dont la réponse est un mot de la phrase, parmi au moins trois mots', () => {
		const rep = itemsCm1().filter(estReperage);
		expect(rep.length, 'aucun item de repérage au CM1').toBeGreaterThan(0);
		const fautes = rep.filter(
			(a) => new Set(a.parmi).size < 3 || a.parmi.some((m) => !a.phrase!.includes(m)),
		);
		expect(fautes.map(decrit)).toEqual([]);
	});
	it('des adverbes qui ne finissent pas en -ment', () => {
		expect(
			itemsCm1()
				.filter(estReperage)
				.filter((a) => !a.reponse.endsWith('ment')).length,
		).toBeGreaterThan(0);
	});
	it('des adjectifs de même forme qu’un adverbe parmi les mauvais choix', () => {
		expect(
			[...inventaire(itemsCm1()).pieges].length,
			'aucun mot à la fois adverbe ici et piège ailleurs',
		).toBeGreaterThan(0);
	});
});

describe('#755 critère 18 : l’adverbe ne varie pas', () => {
	it('des items demandent quel mot ne change jamais de forme ; la réponse est un adverbe, les autres choix n’en sont pas', () => {
		const items = itemsCm1();
		const inv = items.filter(estInvariabilite);
		expect(inv.length, 'aucun item sur l’invariabilité').toBeGreaterThan(0);
		const { repondus } = inventaire(items);
		const adverbe = (m: string): boolean =>
			ADVERBES_REF.has(m) || repondus.has(m) || m.endsWith('ment');
		const fautes = inv.filter(
			(a) => !a.parmi.includes(a.reponse) || !adverbe(a.reponse) || leurres(a).some(adverbe),
		);
		expect(fautes.map(decrit)).toEqual([]);
	});
});

describe('#755 critère 26 : ce qui ne doit pas arriver (adverbes)', () => {
	it('ni « tout », ni avant / après / depuis, ni adverbe de liaison, en réponse ou en choix', () => {
		const interdits = new Set([...TOUT, ...PREP_ADV, ...LIAISON]);
		const fautes = itemsCm1()
			.filter((a) => estReperage(a) || estInvariabilite(a))
			.filter((a) => interdits.has(a.reponse) || a.parmi.some((m) => interdits.has(m)));
		expect([...new Set(fautes.map(decrit))]).toEqual([]);
	});
	it('ni avant / après / depuis, ni adverbe de liaison, dans la phrase d’un repérage', () => {
		const interdits = new Set([...PREP_ADV, ...LIAISON]);
		const fautes = itemsCm1()
			.filter(estReperage)
			.filter((a) => a.phrase!.some((m) => interdits.has(m)));
		expect([...new Set(fautes.map((a) => a.phrase!.join(' ')))]).toEqual([]);
	});
	it('(approximation) jamais deux adverbes dans la phrase d’un repérage', () => {
		const items = itemsCm1();
		const { repondus, pieges } = inventaire(items);
		const fautes = items
			.filter(estReperage)
			.map((a) => ({ a, autres: autresAdverbes(a, repondus, pieges) }))
			.filter(({ autres }) => autres.length > 0)
			.map(({ a, autres }) => `${a.phrase!.join(' ')} [${autres.join(', ')}]`);
		expect([...new Set(fautes)]).toEqual([]);
	});
});

describe('#755 adverbes — témoins des détecteurs', () => {
	const fort = lireAdv(
		fab("Quel est l'adverbe ? « Le chien aboie fort. » : @", 'fort', {
			choix: ['chien', 'aboie', 'fort'],
		}),
	);
	const vent = lireAdv(
		fab("Quel est l'adverbe ? « Un vent fort souffle doucement. » : @", 'doucement', {
			choix: ['vent', 'fort', 'doucement'],
		}),
	);
	it('reconnaissance des sortes d’items', () => {
		expect(estReperage(fort)).toBe(true);
		expect(
			estReperage(lireAdv(fab('« table » est un… : @', 'nom', { choix: ['nom', 'verbe'] }))),
		).toBe(false);
		const inv = lireAdv(
			fab('Lequel de ces mots ne change jamais de forme ? @', 'vite', {
				choix: ['vite', 'rapide', 'courir'],
			}),
		);
		expect(estInvariabilite(inv)).toBe(true);
		expect(estReperage(inv)).toBe(false);
		const clic = lireAdv(
			fab('Il parle fort .', 'fort', {
				format: 'clicMot',
				tokens: ['Il', 'parle', 'fort', '.'],
				consigne: "Clique sur l'adverbe.",
			}),
		);
		expect(estReperage(clic)).toBe(true);
	});
	it('adjectif de même forme : réponse ici, piège ailleurs', () => {
		expect([...inventaire([fort, vent]).pieges]).toEqual(['fort']);
		expect([...inventaire([fort]).pieges]).toEqual([]);
	});
	it('second adverbe dans la phrase', () => {
		const repondus = new Set(['fort', 'doucement']);
		const pieges = new Set(['fort']);
		expect(autresAdverbes(vent, repondus, pieges)).toEqual([]);
		const deux = lireAdv(
			fab("Quel est l'adverbe ? « Il court très vite. » : @", 'vite', {
				choix: ['court', 'très', 'vite'],
			}),
		);
		expect(autresAdverbes(deux, repondus, pieges)).toEqual(['très']);
		const neg = lireAdv(
			fab("Quel est l'adverbe ? « Il ne parle pas fort. » : @", 'fort', {
				choix: ['parle', 'pas', 'fort'],
			}),
		);
		expect(autresAdverbes(neg, repondus, pieges)).toEqual(['ne']);
	});
});
