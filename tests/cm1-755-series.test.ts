/* ============================================================
   #755 — SÉRIES (`generateSession`) de trois leçons CM1 : polysémie, accord du verbe
   avec un sujet éloigné, nom ou verbe.

   Ce qui est tenu ici, et d'où vient l'attendu :
   - LONGUEUR : une série demandée de `count` exercices en contient `count`, pour tout
     `count` jusqu'au plafond d'un envoi (`MAX_EXERCICES_PAR_BLOC`, 40). Une série plus
     courte que demandée casse le bilan et le partage, sans erreur visible.
   - POLYSÉMIE : un mot revient au plus deux fois (deux contextes), un sur quatre en
     revient, davantage quand la série dépasse la banque ; deux exercices consécutifs ne
     portent jamais sur le même mot (la seconde phrase se lirait sur la première), et
     l'ORDRE n'est pas figé (sinon l'enfant anticipe la répétition).
   - DÉTERMINISME : même graine, même série (corrigé imprimable, #41).

   Le mot d'un exercice de polysémie se lit dans sa question, entre `**…**`. Sa forme
   peut être fléchie (« aiguilles ») : on la rattache au mot de la banque par l'index
   forme → mot construit sur les DONNÉES, jamais par la fonction testée.
   ============================================================ */
import { describe, it, expect } from 'vitest';
import type { Exercise } from '../src/core/exercise';
import { withSeed } from '../src/core/utils';
import { MAX_EXERCICES_PAR_BLOC } from '../src/core/partage/envoi';
import {
	MOTS_POLYSEMIE,
	nbDoublesPolysemie,
	sessionPolysemie,
} from '../src/data/francais/polysemie';
import { sessionAccordCm1 } from '../src/data/francais/accord-sujet-cm1';
import { sessionNomVerbe } from '../src/data/francais/nom-ou-verbe';

const BANQUE = MOTS_POLYSEMIE.length;
/** Au-delà de deux fois la banque, aucune série ne peut tenir « au plus deux fois ». */
const MAX_POLYSEMIE = 2 * BANQUE;
const graines = (n: number): number[] => Array.from({ length: n }, (_, i) => i * 7919 + 1);

/* ---------- Lecture du mot d'un exercice de polysémie ---------- */

const formeEnGras = (texte: string): string | undefined => /\*\*([^*]+)\*\*/.exec(texte)?.[1];

/** Forme en gras → mot de la banque (index tiré des données seules). */
const MOT_DE_LA_FORME = new Map<string, Set<string>>();
for (const m of MOTS_POLYSEMIE)
	for (const sens of m.sens)
		for (const phrase of sens.phrases) {
			const forme = formeEnGras(phrase);
			if (forme === undefined) continue;
			const mots = MOT_DE_LA_FORME.get(forme) ?? new Set<string>();
			mots.add(m.mot);
			MOT_DE_LA_FORME.set(forme, mots);
		}

/** La question d'un exercice ; un exercice sans question n'a rien à faire dans ces séries. */
function questionDe(ex: Exercise): string {
	if (!('question' in ex) || typeof ex.question !== 'string')
		throw new Error(`Exercice sans question : ${JSON.stringify(ex)}`);
	return ex.question;
}

function motDe(ex: Exercise): string {
	const question = questionDe(ex);
	const forme = formeEnGras(question);
	const mots = forme === undefined ? undefined : MOT_DE_LA_FORME.get(forme);
	if (!mots || mots.size !== 1) throw new Error(`Mot introuvable ou ambigu dans : ${question}`);
	return [...mots][0];
}

const memo = new Map<string, string[]>();
/** Les mots d'une série de polysémie, dans l'ordre (mis en cache : plusieurs tests les lisent). */
function motsDeLaSerie(count: number, graine: number): string[] {
	const cle = `${count}:${graine}`;
	const deja = memo.get(cle);
	if (deja) return deja;
	const mots = withSeed(graine, () => sessionPolysemie(count)).map(motDe);
	memo.set(cle, mots);
	return mots;
}

/** Premier indice `i` tel que `mots[i] === mots[i + 1]`, ou -1. */
const premierVoisinDuMemeMot = (mots: string[]): number =>
	mots.findIndex((m, i) => i + 1 < mots.length && m === mots[i + 1]);

const occurrences = (mots: string[]): Map<string, number[]> => {
	const pos = new Map<string, number[]>();
	mots.forEach((m, i) => pos.set(m, [...(pos.get(m) ?? []), i]));
	return pos;
};

/** Mots doublés attendus, dérivés de la règle « un sur quatre, davantage quand la série
    dépasse la banque » : ⌊count/4⌋ doublés demandent `count - ⌊count/4⌋` mots distincts ;
    si la banque n'en a pas assez, on prend tous ses mots et le surplus revient. */
function doublesAttendus(count: number): number {
	const unSurQuatre = Math.floor(count / 4);
	return count - unSurQuatre <= BANQUE ? unSurQuatre : count - BANQUE;
}

describe('#755, séries CM1 : longueur', () => {
	const SERIES: [string, (count: number) => Exercise[]][] = [
		['polysémie', (c) => sessionPolysemie(c)],
		['accord sujet éloigné', (c) => sessionAccordCm1(c)],
		['nom ou verbe (saisie)', (c) => sessionNomVerbe(c, false)],
		['nom ou verbe (QCM)', (c) => sessionNomVerbe(c, true)],
	];

	it.each(SERIES)(
		'%s : une série de count exercices en contient count, de 1 au plafond d’un envoi',
		(_nom, serie) => {
			expect(MAX_EXERCICES_PAR_BLOC).toBe(40);
			const ecarts: string[] = [];
			for (let count = 1; count <= MAX_EXERCICES_PAR_BLOC; count++)
				for (const g of graines(12)) {
					try {
						const n = withSeed(g, () => serie(count)).length;
						if (n !== count) ecarts.push(`count ${count}, graine ${g} : ${n} exercices`);
					} catch (e) {
						ecarts.push(`count ${count}, graine ${g} : lève ${String(e)}`);
					}
				}
			expect(ecarts.slice(0, 5)).toEqual([]);
		},
	);
});

describe('#755, série de polysémie : ordre et contenu', () => {
	it('la banque permet de rattacher chaque forme en gras à un seul mot', () => {
		for (const [forme, mots] of MOT_DE_LA_FORME) expect([forme, mots.size]).toEqual([forme, 1]);
		expect(BANQUE).toBeGreaterThanOrEqual(20);
	});

	it('témoin : le contrôle des voisins repère deux exercices consécutifs du même mot', () => {
		// Série réelle où tous les mots reviennent ; on rapproche une paire à la main.
		const mots = [...motsDeLaSerie(MAX_POLYSEMIE, 1)];
		expect(premierVoisinDuMemeMot(mots)).toBe(-1);
		const [premier, second] = occurrences(mots).get(mots[0]) ?? [];
		mots.splice(second, 1);
		mots.splice(premier + 1, 0, mots[premier]);
		expect(premierVoisinDuMemeMot(mots)).toBe(premier);
	});

	it('deux exercices consécutifs ne portent jamais sur le même mot (count 2 à 44, 200 graines)', () => {
		const fautes: string[] = [];
		for (let count = 2; count <= MAX_POLYSEMIE; count++)
			for (const g of graines(200)) {
				const mots = motsDeLaSerie(count, g);
				if (mots.length !== count)
					fautes.push(`count ${count}, graine ${g} : ${mots.length} items`);
				const i = premierVoisinDuMemeMot(mots);
				if (i >= 0) fautes.push(`count ${count}, graine ${g} : « ${mots[i]} » en ${i} et ${i + 1}`);
			}
		expect(fautes.slice(0, 5)).toEqual([]);
	}, 60_000);

	it('le nombre de mots doublés suit « un sur quatre, davantage au-delà de la banque »', () => {
		for (let count = 1; count <= MAX_POLYSEMIE; count++)
			expect([count, nbDoublesPolysemie(count)]).toEqual([count, doublesAttendus(count)]);
		// Jusqu'à la taille de la banque, c'est exactement un sur quatre.
		for (let count = 1; count <= BANQUE; count++)
			expect([count, nbDoublesPolysemie(count)]).toEqual([count, Math.floor(count / 4)]);
	});

	it('un mot au plus deux fois, jamais deux fois la même phrase, autant de doublés que prévu', () => {
		const fautes: string[] = [];
		for (let count = 1; count <= MAX_POLYSEMIE; count++)
			for (const g of graines(count > BANQUE ? 200 : 50)) {
				const serie = withSeed(g, () => sessionPolysemie(count));
				const questions = serie.map(questionDe);
				if (new Set(questions).size !== questions.length)
					fautes.push(`count ${count}, graine ${g} : phrase répétée`);
				const pos = occurrences(motsDeLaSerie(count, g));
				const plus = [...pos].filter(([, p]) => p.length > 2).map(([m]) => m);
				if (plus.length) fautes.push(`count ${count}, graine ${g} : plus de deux fois ${plus}`);
				const doubles = [...pos.values()].filter((p) => p.length === 2).length;
				if (doubles !== doublesAttendus(count))
					fautes.push(
						`count ${count}, graine ${g} : ${doubles} doublés, ${doublesAttendus(count)} attendus`,
					);
			}
		expect(fautes.slice(0, 5)).toEqual([]);
	}, 60_000);

	it('l’ordre n’est pas figé : l’écart entre les deux phrases d’un mot varie, la reprise n’est pas toujours en fin de série', () => {
		const COUNT = 20;
		const ecarts = new Set<number>();
		let repriseEnPremiereMoitie = 0;
		for (const g of graines(300))
			for (const p of occurrences(motsDeLaSerie(COUNT, g)).values())
				if (p.length === 2) {
					ecarts.add(p[1] - p[0]);
					if (p[1] < COUNT / 2) repriseEnPremiereMoitie++;
				}
		// Un ordre construit (paires à distance fixe) ne donnerait qu'un écart.
		expect(ecarts.size).toBeGreaterThanOrEqual(8);
		expect(Math.max(...ecarts)).toBeGreaterThanOrEqual(COUNT / 2);
		// Des reprises toutes rejetées en fin de série seraient prévisibles.
		expect(repriseEnPremiereMoitie).toBeGreaterThan(0);
	});
});

describe('#755, séries CM1 : déterminisme du tirage', () => {
	const SERIES: [string, (count: number) => Exercise[]][] = [
		['polysémie', (c) => sessionPolysemie(c)],
		['accord sujet éloigné', (c) => sessionAccordCm1(c)],
		['nom ou verbe (saisie)', (c) => sessionNomVerbe(c, false)],
		['nom ou verbe (QCM)', (c) => sessionNomVerbe(c, true)],
	];
	const questions = (graine: number, serie: (c: number) => Exercise[]): string[] =>
		withSeed(graine, () => serie(20)).map(questionDe);

	it.each(SERIES)(
		'%s : même graine, même série ; graines différentes, séries différentes',
		(_nom, serie) => {
			for (const g of graines(5)) expect(questions(g, serie)).toEqual(questions(g, serie));
			// Sans cette moitié, une série constante passerait le déterminisme.
			const distinctes = new Set(graines(5).map((g) => questions(g, serie).join('|')));
			expect(distinctes.size).toBeGreaterThan(1);
		},
	);
});
