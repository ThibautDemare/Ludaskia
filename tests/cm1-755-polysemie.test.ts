/* ============================================================
   #755 — nouvelle leçon CM1 « polysémie » (`fr-vocab-polysemie`, programme l.155-156) :
   critères 19, 20 et 27. Écrit AVANT l'implémentation : rouge à l'arrivée.

   Ce que l'enfant voit : une phrase où un mot est désigné (en gras, ou cité « … » dans
   la consigne), et des définitions courtes parmi lesquelles choisir le sens de ce mot
   DANS cette phrase. Le choix est inhérent au critère 19 (« choisir parmi des
   définitions ») : ces tests exigent des choix dans tous les modes. Un mot doit être
   désigné, sinon l'enfant ne sait pas de quel mot on parle.

   « Définition courte » : au plus 10 mots (« d'arbre », « de papier », « partie d'un
   clavier »). La polysémie « dans différents contextes » (programme) se lit dans la
   banque : au moins un mot y revient dans deux phrases avec deux sens différents ;
   sinon la leçon ne serait qu'un quiz de définitions.

   LAISSÉ À LA RELECTURE (jugement de langue) :
   - critère 20 : que chaque sens proposé soit un VRAI sens du mot, et que le contexte
     n'en rende qu'un possible (on vérifie seulement qu'une même phrase n'a qu'un sens
     attendu) ;
   - critère 19 : que les définitions soient justes et à la portée d'un CM1.
   ============================================================ */
import { describe, it, expect } from 'vitest';
import { consignePourNiveau } from '../src/core/exercise';
import { labelLecon } from '../src/core/levels';
import {
	citations,
	echantillonCm1,
	exigeNiveau,
	lecon,
	mots,
	sansBalises,
	type Vue,
} from './cm1-755-lecture';

const ID = 'fr-vocab-polysemie';
const MOTS_MAX_DEFINITION = 10;

/** Ce qu'un item de polysémie donne à lire. */
interface ItemPoly {
	brut: string;
	horsPhrase: string; // ce qui dit la tâche : consigne, texte lu, énoncé hors phrase
	phrase: string;
	cible: string | null; // mot désigné
	reponse: string;
	choix: string[] | null;
}
/** Lecture d'un énoncé : phrase (citation de trois mots ou plus, sinon l'énoncé sans
    balises) et mot désigné (en gras, sinon cité seul dans la consigne et présent dans
    la phrase). */
function lire(
	question: string,
	consigne: string,
	parle: string,
): Omit<ItemPoly, 'reponse' | 'choix'> {
	const gras = question.match(/\*\*([^*]+)\*\*|<(?:b|strong)>([^<]+)<\/(?:b|strong)>/);
	const texte = sansBalises(question);
	const phrase = citations(texte).find((c) => mots(c).length >= 3) ?? texte;
	const horsPhrase = `${consigne} ${parle} ${texte.replace(phrase, ' ')}`;
	let cible = gras ? (gras[1] ?? gras[2]).trim() : null;
	if (!cible) {
		const seuls = citations(`${consigne} ${texte.replace(phrase, ' ')}`).filter(
			(c) => mots(c).length === 1,
		);
		cible = seuls.find((c) => mots(phrase).includes(mots(c)[0])) ?? null;
	}
	return { brut: question, horsPhrase, phrase, cible };
}
const lirePoly = (v: Vue): ItemPoly => ({
	...lire(v.brut, v.consigne, v.parle),
	reponse: v.reponse,
	choix: v.choix,
});
const itemsCm1 = (): ItemPoly[] => echantillonCm1(ID, 1500).map(lirePoly);
function leconCm1() {
	const l = lecon(ID);
	exigeNiveau(l, 'cm1');
	return l;
}
const cle = (m: string): string => mots(m).join(' ');
/** Occurrences du mot désigné dans la phrase (singulier ou pluriel en -s / -x). */
function occurrences(v: ItemPoly): number {
	if (!v.cible) return 0;
	const c = cle(v.cible).replace(/[sx]$/, '');
	return mots(v.phrase).filter((m) => m === c || m === c + 's' || m === c + 'x').length;
}
const RE_EMPLOI =
	/emploi|employ|utilis|réemploi|invente|écris une phrase|fais une phrase|bien placé|correctement/i;

/* ============================================================ */

describe('#755 critère 19 : choisir le sens d’un mot dans sa phrase, parmi des définitions courtes', () => {
	it('chaque item : une phrase, un mot désigné présent dans la phrase, au moins deux définitions courtes et distinctes', () => {
		const fautes = new Set<string>();
		for (const v of itemsCm1()) {
			const ou = v.phrase;
			if (mots(v.phrase).length < 3) fautes.add(`pas de phrase : ${v.brut}`);
			if (!v.cible || occurrences(v) === 0) fautes.add(`mot non désigné : ${ou}`);
			if (!v.choix) fautes.add(`aucune définition proposée : ${ou}`);
			else {
				if (v.choix.length < 2 || new Set(v.choix.map(cle)).size !== v.choix.length)
					fautes.add(`choix : ${v.choix.join(' / ')}`);
				if (!v.choix.includes(v.reponse)) fautes.add(`réponse hors choix : ${ou}`);
				for (const c of v.choix)
					if (mots(c).length > MOTS_MAX_DEFINITION) fautes.add(`définition longue : ${c}`);
			}
		}
		expect([...fautes]).toEqual([]);
	});
	it('un même mot revient dans plusieurs phrases avec des sens différents', () => {
		const sens = new Map<string, Set<string>>();
		for (const v of itemsCm1())
			if (v.cible)
				sens.set(cle(v.cible), (sens.get(cle(v.cible)) ?? new Set()).add(cle(v.reponse)));
		expect([...sens.values()].filter((s) => s.size >= 2).length).toBeGreaterThan(0);
	});
});

describe('#755 critère 20 : le contexte n’en rend qu’un possible (partie mécanique)', () => {
	it('une même phrase, pour un même mot, attend toujours le même sens', () => {
		const attendus = new Map<string, Set<string>>();
		for (const v of itemsCm1()) {
			const k = `${cle(v.phrase)}¦${cle(v.cible ?? '')}`;
			attendus.set(k, (attendus.get(k) ?? new Set()).add(cle(v.reponse)));
		}
		expect([...attendus].filter(([, s]) => s.size > 1).map(([k]) => k)).toEqual([]);
	});
});

describe('#755 critère 27 : ce qui ne doit pas arriver (polysémie)', () => {
	it('jamais deux occurrences (donc deux sens) du mot dans la même phrase', () => {
		expect([
			...new Set(
				itemsCm1()
					.filter((v) => occurrences(v) > 1)
					.map((v) => v.phrase),
			),
		]).toEqual([]);
	});
	it('la consigne demande le sens, sans prétendre évaluer l’emploi du mot', () => {
		const l = leconCm1();
		const fiche = consignePourNiveau(l.exerciseType, 'cm1') ?? '';
		expect(labelLecon(l, 'cm1')).not.toMatch(RE_EMPLOI);
		expect(fiche).not.toMatch(RE_EMPLOI);
		const fautes = new Set<string>();
		for (const v of itemsCm1()) {
			const tache = `${v.horsPhrase} ${fiche}`;
			if (RE_EMPLOI.test(tache) || !mots(tache).includes('sens')) fautes.add(v.horsPhrase.trim());
		}
		expect([...fautes]).toEqual([]);
	});
});

describe('#755 polysémie — témoins des détecteurs', () => {
	it('mot désigné : en gras, ou cité dans la consigne', () => {
		expect(lire("La **feuille** de l'arbre est tombée.", '', '').cible).toBe('feuille');
		const cite = lire(
			"La feuille de l'arbre est tombée.",
			'Que veut dire « feuille » dans cette phrase ?',
			'',
		);
		expect(cite.cible).toBe('feuille');
		expect(lire("La feuille de l'arbre est tombée.", '', '').cible).toBeNull();
	});
	it('occurrences du mot', () => {
		const v = {
			...lire('Il prend une **feuille** et dessine des feuilles.', '', ''),
			reponse: '',
			choix: null,
		};
		expect(occurrences(v)).toBe(2);
		const w = {
			...lire("La **feuille** de l'arbre est tombée.", '', ''),
			reponse: '',
			choix: null,
		};
		expect(occurrences(w)).toBe(1);
	});
	it('consigne qui prétend évaluer l’emploi', () => {
		expect(RE_EMPLOI.test('Emploie ce mot dans une phrase.')).toBe(true);
		expect(RE_EMPLOI.test('Choisis le sens du mot dans cette phrase.')).toBe(false);
	});
});
