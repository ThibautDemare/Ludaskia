/* ============================================================
   Liste à cocher HORS de son runner (#802) — le repli en question oui/non. Logique pure.
   ------------------------------------------------------------
   Une fiche, un bilan guidé, une révision ou une séance partagée jouée en fiche n'ont pas
   de grille à cocher : la liste y devient UNE question oui/non sur un de ses nombres. Ce
   que ce fichier exige, quel que soit le chemin :
   - la question nomme le nombre ET le diviseur (« 39 est-il un multiple de 3 ? »,
     « 3 est-il un diviseur de 39 ? »), jamais un « Vrai ou faux ? 39 » nu ;
   - la réponse est exacte : relue dans la question, la divisibilité est recalculée ici
     par `%`, jamais lue dans `correctes` ;
   - le nombre interrogé ne dépend QUE de la liste : ni de l'aléa du moment, ni de l'objet
     (un lien partagé relu, une feuille et son corrigé posent la même question) ;
   - la consigne de l'écran est « Indique par oui ou par non. », pas celle du runner
     (« Coche…, puis vérifie »), qui décrit une grille absente.

   Hors d'ici : la feuille imprimée et son corrigé (`multiples.test.ts`, critère 10), le
   schéma du lien (`partage-qcm-liste.test.ts`).
   ============================================================ */
import { beforeEach, describe, it, expect } from 'vitest';
import { getLessonById, itemDepuisExercice, type LessonDef } from '../src/core/catalog';
import type { Exercise } from '../src/core/exercise';
import { buildLessonFiche } from '../src/core/build';
import { questionDeRevision } from '../src/core/revision-question';
import { preparerPassage } from '../src/core/partage/passage';
import type { Envoi } from '../src/core/partage/envoi';
import { withSeed } from '../src/core/utils';
import { initProfiles, touchActiveProfile } from '../src/core/profiles';
import { setOnDataWrite } from '../src/core/storage';

beforeEach(() => {
	localStorage.clear();
	setOnDataWrite(touchActiveProfile);
	initProfiles();
});

const LECON = 'math-multiples-2-3-5';
const CONSIGNE_ECRAN = 'Indique par oui ou par non.';
const OUI_NON = ['Non', 'Oui'];

type QcmMulti = Extract<Exercise, { type: 'qcmMulti' }>;
type Cote = 'multiples' | 'diviseur';

/* ---------- Lecture des textes ---------- */

/** Espaces unifiés (`\s` couvre l'insécable et l'espace fine), groupes de milliers recollés. */
const plat = (s: string): string =>
	s
		.replace(/\s+/g, ' ')
		.trim()
		.replace(/(\d) (?=\d{3}(?!\d))/g, '$1');

/** Le nombre écrit dans une proposition, ou NaN. */
function valeur(p: string): number {
	const brut = p.replace(/\s+/g, '');
	return /^\d+$/.test(brut) ? Number(brut) : Number.NaN;
}

/** Tous les entiers écrits dans un texte. */
const entiersDe = (t: string): number[] => [...plat(t).matchAll(/\d+/g)].map((m) => Number(m[0]));

/** Diviseur et formulation d'une liste, lus dans sa consigne (critères 2 et 8). */
function lireConsigne(question: string): { d: number; cote: Cote } {
	const q = plat(question);
	const m = /^Coche les multiples de (\d+)\.$/.exec(q);
	if (m) return { d: Number(m[1]), cote: 'multiples' };
	const v = /^Coche les nombres dont (\d+) est un diviseur\.$/.exec(q);
	if (v) return { d: Number(v[1]), cote: 'diviseur' };
	throw new Error(`consigne de liste inattendue : « ${question} »`);
}

/** La réponse oui/non juste pour « n est-il un multiple de d ? », calculée ici. */
const ouiNon = (n: number, d: number): string => (n % d === 0 ? 'Oui' : 'Non');

/** Nombre et diviseur d'une question oui/non lue SEULE (révision : la liste n'est plus là).
    Deux entiers exactement ; le diviseur est le plus petit (2, 3 ou 5, les nombres d'une
    liste valant au moins 10). */
function lireQuestionSeule(texte: string): { n: number; d: number } | null {
	const e = entiersDe(texte);
	if (e.length !== 2) return null;
	const [d, n] = [...e].sort((a, b) => a - b);
	return [2, 3, 5].includes(d) && n >= 10 && n <= 1000 ? { n, d } : null;
}

/* ---------- Accès à la leçon et tirages ---------- */

function lecon(): LessonDef {
	const l = getLessonById(LECON);
	if (!l) throw new Error(`leçon « ${LECON} » absente du catalogue`);
	return l;
}

function liste(ex: Exercise, ou: string): QcmMulti {
	if (ex.type !== 'qcmMulti' || !ex.liste) throw new Error(`${ou} : pas une liste à cocher`);
	return ex;
}

function tirer(n: number, graine: number): QcmMulti[] {
	const type = lecon().exerciseType;
	return withSeed(graine, () =>
		Array.from({ length: n }, (_, i) => liste(type.generate({ level: 'cm1' }), `tirage ${i}`)),
	);
}

let cache: QcmMulti[] | null = null;
/** 300 listes sous graine fixe, tirées comme la fiche les tire (sans mode). */
function echantillon(): QcmMulti[] {
	if (!cache) cache = tirer(300, 8021);
	return cache;
}

const decrire = (ex: QcmMulti, i: number): string =>
	`liste ${i} (${ex.question} ${ex.propositions.join(', ')})`;

function sansFaute(fautes: string[]): void {
	expect(fautes.length, `${fautes.length} faute(s) :\n${fautes.slice(0, 10).join('\n')}`).toBe(0);
}

/** Le nombre de la liste que nomme la question, ou une faute. */
function nombreInterroge(ex: QcmMulti, texte: string): number | string {
	const nommes = entiersDe(texte);
	const interroges = ex.propositions.map(valeur).filter((v) => nommes.includes(v));
	return interroges.length === 1
		? interroges[0]
		: `${interroges.length} nombre(s) de la liste nommé(s) dans « ${texte} »`;
}

/** Fautes d'une question de repli posée sur la liste `ex` : elle nomme le nombre ET le
    diviseur, et rien d'autre ; elle est une vraie question ; côté diviseur, elle a la forme
    fixée par l'issue. */
function fautesQuestion(ex: QcmMulti, texte: string): string[] {
	const { d, cote } = lireConsigne(ex.question);
	const t = plat(texte);
	const fautes: string[] = [];
	const n = nombreInterroge(ex, t);
	if (typeof n === 'string') return [n];
	if ([...entiersDe(t)].sort((a, b) => a - b).join() !== [d, n].sort((a, b) => a - b).join())
		fautes.push(`« ${t} » : attendu le diviseur ${d} et le nombre ${n}, et eux seuls`);
	if (/vrai ou faux/i.test(t)) fautes.push(`« ${t} » : « Vrai ou faux »`);
	if (!t.endsWith('?')) fautes.push(`« ${t} » : pas une question`);
	if (cote === 'diviseur' && t !== `${d} est-il un diviseur de ${n} ?`)
		fautes.push(`« ${t} » : attendu « ${d} est-il un diviseur de ${n} ? »`);
	if (cote === 'multiples' && !new RegExp(`(?<!\\p{L})multiple de ${d}(?!\\d)`, 'u').test(t))
		fautes.push(`« ${t} » : ne parle pas de « multiple de ${d} »`);
	return fautes;
}

/* ============================================================ */

describe('repli d’une liste (itemDepuisExercice) : une question oui/non sur un de ses nombres', () => {
	it('sur 300 listes : la question nomme le nombre ET le diviseur, jamais un « Vrai ou faux » nu', () => {
		const fautes: string[] = [];
		const cotes = new Set<Cote>();
		echantillon().forEach((ex, i) => {
			cotes.add(lireConsigne(ex.question).cote);
			const item = itemDepuisExercice(lecon(), ex);
			for (const f of fautesQuestion(ex, item.text)) fautes.push(`${decrire(ex, i)} : ${f}`);
		});
		sansFaute(fautes);
		// Les deux formulations sont passées au crible, pas une seule.
		expect([...cotes].sort()).toEqual(['diviseur', 'multiples']);
	});

	it('la réponse est exacte : « Oui » si et seulement si le nombre est un multiple du diviseur', () => {
		const fautes: string[] = [];
		const vues = new Set<string>();
		echantillon().forEach((ex, i) => {
			const { d } = lireConsigne(ex.question);
			const item = itemDepuisExercice(lecon(), ex);
			const n = nombreInterroge(ex, item.text);
			if (typeof n === 'string') return void fautes.push(`${decrire(ex, i)} : ${n}`);
			const attendu = ouiNon(n, d);
			vues.add(String(item.answer));
			if (item.answer !== attendu)
				fautes.push(
					`${decrire(ex, i)} : « ${item.text} » → ${String(item.answer)}, attendu ${attendu}`,
				);
		});
		sansFaute(fautes);
		// Une question dont la réponse serait toujours la même se devinerait.
		expect([...vues].sort()).toEqual(OUI_NON);
	});

	it('le nombre interrogé ne dépend que de la liste : ni de l’aléa du moment, ni de l’objet relu', () => {
		// Le repli doit être une fonction de la liste seule : la séance partagée fige les
		// listes dans le lien et les relit plus tard (un objet NEUF, sous un aléa quelconque),
		// la feuille et son corrigé rejouent les mêmes items.
		const fautes: string[] = [];
		echantillon()
			.slice(0, 60)
			.forEach((ex, i) => {
				const a = withSeed(1, () => itemDepuisExercice(lecon(), ex));
				const relue = JSON.parse(JSON.stringify(ex)) as QcmMulti;
				const b = withSeed(4242, () => itemDepuisExercice(lecon(), relue));
				const c = itemDepuisExercice(lecon(), structuredClone(ex));
				for (const autre of [b, c])
					if (autre.text !== a.text || autre.answer !== a.answer)
						fautes.push(`${decrire(ex, i)} : « ${a.text} » puis « ${autre.text} »`);
			});
		sansFaute(fautes);
	});

	it('consigne inconnue (lien d’une autre version) : la question générique nomme encore le nombre et la tâche', () => {
		// 7 n'est pas un diviseur de la leçon : sa table de questions ne connaît pas cette
		// consigne, le moteur doit poser une question générique, pas une question vide de sens.
		const ex: QcmMulti = {
			type: 'qcmMulti',
			question: 'Coche les multiples de 7.',
			propositions: ['14', '20', '35', '41', '63', '90'],
			correctes: ['14', '35', '63'],
			liste: {
				justifications: [
					'14 = 7 × 2.',
					'20 = 7 × 2 + 6.',
					'35 = 7 × 5.',
					'41 = 7 × 5 + 6.',
					'63 = 7 × 9.',
					'90 = 7 × 12 + 6.',
				],
				bravo: 'Bravo.',
				consignePapier: 'Entoure les multiples de 7.',
				corrigePapier: 'Multiples de 7 : 14, 35 et 63.',
			},
		};
		const item = itemDepuisExercice(lecon(), ex);
		const t = plat(item.text);
		const n = nombreInterroge(ex, t);
		expect(typeof n, `« ${t} »`).toBe('number');
		expect(t).toMatch(/multiples? de 7(?!\d)/);
		expect(t).not.toMatch(/vrai ou faux/i);
		expect(t.endsWith('?'), `« ${t} »`).toBe(true);
		expect(item.answer).toBe(ouiNon(Number(n), 7));
	});
});

describe('consigne d’écran « Indique par oui ou par non. » là où la liste est repliée', () => {
	it('fiche à l’écran : la consigne, et chaque question se répond par Oui ou Non, avec la bonne réponse', () => {
		const racine = document.createElement('div');
		racine.innerHTML = withSeed(5, () => buildLessonFiche(LECON, 'cm1')).balisage;
		const consigne = plat(racine.querySelector('.consigne-line')?.textContent ?? '');
		expect(consigne).toBe(CONSIGNE_ECRAN);
		const questions = [...racine.querySelectorAll('.conj-op')];
		expect(questions.length, 'fiche vide').toBeGreaterThan(0);
		const fautes: string[] = [];
		questions.forEach((q, i) => {
			const texte = plat(q.querySelector('.fiche-question')?.textContent ?? '');
			const lue = lireQuestionSeule(texte);
			const ans = q.querySelector<HTMLInputElement>('input.ans');
			const choix = [...q.querySelectorAll<HTMLInputElement>('input[type="radio"]')].map(
				(r) => r.value,
			);
			const saisies = q.querySelectorAll('input:not([type="radio"]):not([type="hidden"])');
			const ou = `question ${i} « ${texte} »`;
			if (!lue) fautes.push(`${ou} : ne nomme pas un nombre et un diviseur`);
			if (choix.sort().join() !== OUI_NON.join()) fautes.push(`${ou} : choix ${choix.join('/')}`);
			if (saisies.length) fautes.push(`${ou} : champ à écrire`);
			if (lue && ans?.dataset.answer !== ouiNon(lue.n, lue.d))
				fautes.push(`${ou} : réponse ${ans?.dataset.answer}, attendu ${ouiNon(lue.n, lue.d)}`);
		});
		sansFaute(fautes);
	});

	it('révision : question oui/non, choix Oui et Non, consigne d’écran, réponse exacte', () => {
		const fautes: string[] = [];
		const vues = new Set<string>();
		for (let graine = 1; graine <= 60; graine++) {
			const q = withSeed(graine, () => questionDeRevision(lecon(), 'cm1'));
			const ou = `graine ${graine}`;
			if (q?.kind !== 'qcm') {
				fautes.push(`${ou} : révision « ${q?.kind ?? 'null'} », attendu un QCM`);
				continue;
			}
			const texte = plat(q.item.text);
			const lue = lireQuestionSeule(texte);
			if (q.consigneRenforcee !== CONSIGNE_ECRAN)
				fautes.push(`${ou} : consigne « ${q.consigneRenforcee ?? ''} »`);
			if ([...q.choices].sort().join() !== OUI_NON.join())
				fautes.push(`${ou} : choix ${q.choices.join('/')}`);
			if (!lue) {
				fautes.push(`${ou} : « ${texte} » ne nomme pas un nombre et un diviseur`);
				continue;
			}
			if (/vrai ou faux/i.test(texte)) fautes.push(`${ou} : « ${texte} »`);
			vues.add(String(q.item.answer));
			if (q.item.answer !== ouiNon(lue.n, lue.d))
				fautes.push(`${ou} : « ${texte} » → ${String(q.item.answer)}`);
		}
		sansFaute(fautes);
		expect([...vues].sort()).toEqual(OUI_NON);
	});

	it('séance partagée jouée en fiche (bilan) : consigne d’écran, énoncé et attendu du résultat exacts', () => {
		const listes = tirer(8, 734);
		const envoi: Envoi = {
			id: 'EnvoiTest001',
			libelle: 'Bilan de la semaine',
			nature: 'bilan',
			variante: 'express',
			niveau: 'cm1',
			blocs: [{ lecon: LECON, exercices: listes }],
		};
		const p = preparerPassage(envoi);
		expect(p.ok).toBe(true);
		if (!p.ok) return;
		expect('runner' in p, 'un bilan se joue en fiche').toBe(false);
		const [bloc] = p.blocs;
		expect(bloc.consigne).toBe(CONSIGNE_ECRAN);
		const fautes: string[] = [];
		bloc.items.forEach(({ item, capture }, i) => {
			const ex = listes[i];
			const { d } = lireConsigne(ex.question);
			// L'encadrant lit l'énoncé et l'attendu du résultat : la question posée, et SA
			// réponse, pas une réponse sur un autre nombre.
			for (const f of fautesQuestion(ex, capture.enonce))
				fautes.push(`${decrire(ex, i)} : énoncé ${f}`);
			const n = nombreInterroge(ex, capture.enonce);
			if (typeof n === 'number' && capture.attendue !== ouiNon(n, d))
				fautes.push(`${decrire(ex, i)} : « ${capture.enonce} » attendu « ${capture.attendue} »`);
			if (plat(capture.enonce) !== plat(item.text))
				fautes.push(`${decrire(ex, i)} : énoncé « ${capture.enonce} », question « ${item.text} »`);
		});
		sansFaute(fautes);
	});

	it('séance partagée jouée dans le runner : l’énoncé du résultat porte la consigne et TOUS les nombres', () => {
		// Critère 9 côté séance partagée : « Coche les multiples de 3 » sans ses nombres ne dit
		// pas à l'encadrant sur quoi portait la liste.
		const listes = tirer(8, 735);
		const envoi: Envoi = {
			id: 'EnvoiTest001',
			libelle: 'Fiche du lundi',
			nature: 'lecon',
			niveau: 'cm1',
			blocs: [{ lecon: LECON, mode: 'coche', exercices: listes }],
		};
		const p = preparerPassage(envoi);
		expect(p.ok).toBe(true);
		if (!p.ok) return;
		expect(p.runner, 'précondition : la liste se joue dans son runner').toEqual({
			type: 'qcmMulti',
			mode: 'coche',
		});
		const fautes: string[] = [];
		p.blocs[0].items.forEach(({ capture }, i) => {
			const ex = listes[i];
			const enonce = plat(capture.enonce);
			const tache = plat(ex.question).replace(/\.$/, '');
			if (!enonce.includes(tache))
				fautes.push(`${decrire(ex, i)} : « ${enonce} » sans « ${tache} »`);
			const nommes = entiersDe(enonce);
			for (const v of ex.propositions.map(valeur))
				if (!nommes.includes(v)) fautes.push(`${decrire(ex, i)} : « ${enonce} » sans ${v}`);
		});
		sansFaute(fautes);
	});

	it('séance partagée jouée dans le runner : l’attendu déclaré dit QUELS nombres cocher, jamais « Oui » ni « Non »', () => {
		// L'énoncé du résultat est la liste entière : l'attendu qui l'accompagne doit parler de
		// la liste entière (les multiples, ou « aucun »), pas répondre par oui ou par non à une
		// question sur UN nombre que l'encadrant ne voit nulle part.
		const listes = tirer(60, 736);
		const envoi: Envoi = {
			id: 'EnvoiTest001',
			libelle: 'Fiche du lundi',
			nature: 'lecon',
			niveau: 'cm1',
			blocs: [{ lecon: LECON, mode: 'coche', exercices: listes }],
		};
		const p = preparerPassage(envoi);
		expect(p.ok).toBe(true);
		if (!p.ok) return;
		expect(p.runner, 'précondition : la liste se joue dans son runner').toEqual({
			type: 'qcmMulti',
			mode: 'coche',
		});
		let sansMultiple = 0;
		const fautes: string[] = [];
		p.blocs[0].items.forEach(({ capture }, i) => {
			const ex = listes[i];
			const { d } = lireConsigne(ex.question);
			const attendue = plat(capture.attendue);
			const ou = `${decrire(ex, i)} : attendu « ${attendue} »`;
			// Les multiples de la liste, recalculés ici ; l'attendu les nomme tous, et eux seuls
			// (entiers ≥ 10 : le diviseur, qui vaut 2, 3 ou 5, peut y figurer).
			const multiples = ex.propositions
				.map(valeur)
				.filter((v) => v % d === 0)
				.sort((a, b) => a - b);
			const nommes = [...new Set(entiersDe(attendue).filter((v) => v >= 10))].sort((a, b) => a - b);
			if (/^(oui|non)\.?$/i.test(attendue)) fautes.push(`${ou} : un oui/non`);
			else if (nommes.join() !== multiples.join())
				fautes.push(
					`${ou} : nomme [${nommes.join(', ')}], multiples de ${d} [${multiples.join(', ')}]`,
				);
			if (multiples.length === 0) {
				sansMultiple++;
				if (!/(?<!\p{L})aucun/iu.test(attendue)) fautes.push(`${ou} : ne dit pas « aucun »`);
			}
		});
		sansFaute(fautes);
		expect(sansMultiple, 'précondition : au moins une liste sans multiple').toBeGreaterThan(0);
	});
});
