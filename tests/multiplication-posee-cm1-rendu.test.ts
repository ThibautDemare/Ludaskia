/* ============================================================
   Multiplication posée CM1 (#800) — RENDU, ÉTAYAGE et SÉANCE PARTAGÉE.

   Écrits AVANT l'implémentation, par un auteur distinct, depuis le contrat d'interface
   de l'issue (sections 4, 6 et 7). Rouges tant que la variante `cm1` n'est pas branchée :
   c'est attendu. Les sections 1, 2 et 5 (générateur, lignes, diagnostic) sont tenues par
   `multiplication-posee-cm1.test.ts` et `posee-lignes.test.ts`.

   Les attendus sont des CALCULS FAITS À LA MAIN, jamais relus dans le code :
   - 389 × 804 : ligne de 389 × 4 = 1556 ; ligne de 389 × 8 décalée de deux rangs =
     311200 (le 0 des dizaines du multiplicateur n'a pas de ligne) ; somme 312756 ;
   - 307 × 205 (exemple d'étayage) : 307 × 5 = 1535 ; 307 × 2 décalé de deux rangs =
     61400 ; somme 62935 ;
   - 47 × 26 (CE2, témoin) : 47 × 6 = 282 ; 47 × 2 = 94 suivi du 0 fourni ; somme 1222.

   Volontairement, ce fichier n'importe PAS `core/posee-lignes` : l'échantillon recalcule
   les lignes depuis les premiers principes (un chiffre non nul du multiplicateur = une
   ligne, décalée de son rang), pour ne pas juger le déroulé avec l'outil qu'il utilise.
   ============================================================ */
import { beforeEach, describe, expect, it } from 'vitest';
import { genLessonItem, getLessonById, type LessonDef } from '../src/core/catalog';
import { etayagePour } from '../src/core/etayage';
import { cibleChiffrePosee, deroulePosee } from '../src/core/etayage-posee';
import type { Exercise } from '../src/core/exercise';
import { createRenderContext, renderItem, type PosedSpec } from '../src/core/items';
import { decoderEnvoi, encoderEnvoi, type Envoi } from '../src/core/partage/envoi';
import { schemaExercice } from '../src/core/partage/exercices';
import { preparerPassage } from '../src/core/partage/passage';
import { RefusSchema } from '../src/core/partage/schema';
import { initProfiles, touchActiveProfile } from '../src/core/profiles';
import { setOnDataWrite } from '../src/core/storage';
import { withSeed } from '../src/core/utils';

const ID_CM1 = 'calc-multiplication-posee-cm1';

beforeEach(() => {
	localStorage.clear();
	setOnDataWrite(touchActiveProfile);
	initProfiles();
});

/* ---------- Outils (aucune règle métier ici) ---------- */

function lecon(id: string): LessonDef {
	const l = getLessonById(id);
	if (!l) throw new Error(`leçon absente du catalogue : ${id}`);
	return l;
}

/** La grille rendue, parsée dans un conteneur (happy-dom) pour l'interroger comme le DOM. */
function grille(spec: PosedSpec, corrige = false): HTMLElement {
	const ctx = createRenderContext(corrige ? { printMode: true, corrigeMode: true } : {});
	const rendu = renderItem({ text: '', answer: spec.a * spec.b, kind: 'posed', posed: spec }, ctx);
	const div = document.createElement('div');
	div.innerHTML = rendu.balisage;
	return div;
}

function classes(el: Element): string[] {
	return [...el.classList].sort();
}

/** Lignes attendues d'une multiplication posée « à la CM1 », calculées à la main : une ligne
    par chiffre NON NUL du multiplicateur, des unités vers la gauche, suivie de `rang` zéros ;
    puis la somme s'il y a au moins deux lignes (sinon la ligne unique est le résultat). */
function lignesAttendues(a: number, b: number): string[] {
	const lignes: string[] = [];
	[...String(b)].reverse().forEach((c, rang) => {
		const d = Number(c);
		if (d !== 0) lignes.push(String(a * d) + '0'.repeat(rang));
	});
	return lignes.length >= 2 ? [...lignes, String(a * b)] : lignes;
}

/** Écarts entre ce que le déroulé écrit et les lignes attendues ; [] si tout concorde. */
function ecartsDeroule(spec: PosedSpec): string[] {
	const ecrit = new Map<string, Set<string>>();
	for (const pas of deroulePosee(spec).pas)
		for (const e of pas.ecritures ?? []) {
			const deja = ecrit.get(e.cible) ?? new Set<string>();
			deja.add(e.texte);
			ecrit.set(e.cible, deja);
		}
	const op = `${spec.a} × ${spec.b}`;
	const ecarts: string[] = [];
	const attendues = lignesAttendues(spec.a, spec.b);
	attendues.forEach((attendue, i) => {
		const L = attendue.length;
		for (let rang = 0; rang < L; rang++) {
			const textes = ecrit.get(cibleChiffrePosee(i, rang));
			const voulu = attendue[L - 1 - rang];
			if (!textes) ecarts.push(`${op} : ligne ${i}, rang ${rang} jamais écrit (attendu ${voulu})`);
			else if (textes.size !== 1 || !textes.has(voulu))
				ecarts.push(
					`${op} : ligne ${i}, rang ${rang} = ${[...textes].join('/')}, attendu ${voulu}`,
				);
		}
		// Rien à gauche de la ligne (pas de zéro de tête ni de chiffre en trop).
		for (let rang = L; rang < L + 4; rang++)
			if (ecrit.has(cibleChiffrePosee(i, rang)))
				ecarts.push(`${op} : ligne ${i} écrit au rang ${rang}, au-delà de ${attendue}`);
	});
	// Aucune ligne de plus (en particulier aucune pour un 0 du multiplicateur).
	for (let rang = 0; rang < 12; rang++)
		if (ecrit.has(cibleChiffrePosee(attendues.length, rang)))
			ecarts.push(`${op} : ligne ${attendues.length} en trop (rang ${rang})`);
	return ecarts;
}

/* ---------- Section 4 : rendu ---------- */

describe('multiplication posée CM1 — rendu de 389 × 804 (critères 4, 11)', () => {
	const SPEC: PosedSpec = { op: 'x', a: 389, b: 804, variante: 'cm1' };
	// Cases notées dans l'ordre de la grille, de haut en bas : ligne de 389 × 4, ligne de
	// 389 × 8 (zéros de décalage compris), résultat.
	const L0 = '1556';
	const L1 = '311200';
	const RES = '312756';

	it('en jeu, les deux zéros de décalage sont des cases vides, identiques aux autres cases de leur ligne', () => {
		const g = grille(SPEC);
		const cases = [...g.querySelectorAll('input.ans')];
		expect(cases.map((c) => c.getAttribute('data-answer')).join('')).toBe(L0 + L1 + RES);
		const ligne1 = cases.slice(L0.length, L0.length + L1.length);
		const zeros = ligne1.slice(-2);
		const autres = ligne1.slice(0, -2);
		for (const z of zeros) {
			if (!(z instanceof HTMLInputElement)) throw new Error('case de décalage : <input> attendu');
			expect(z.value, 'la case de décalage ne doit rien montrer').toBe('');
			expect(z.hasAttribute('value')).toBe(false);
			expect(z.hasAttribute('placeholder')).toBe(false);
			expect(z.getAttribute('data-answer'), 'la case de décalage est notée : 0').toBe('0');
			for (const o of autres) expect(classes(z)).toEqual(classes(o));
			expect(z.getAttribute('aria-label') ?? '').not.toMatch(/z[ée]ro|d[ée]calage/i);
		}
		expect(g.querySelector('.posee-zero'), 'aucun zéro fourni en CM1').toBeNull();
	});

	it('en corrigé, les zéros de décalage sont montrés (0), comme les autres chiffres', () => {
		const g = grille(SPEC, true);
		const cases = [...g.querySelectorAll('.posee-input')];
		expect(cases.map((c) => c.textContent?.trim()).join('')).toBe(L0 + L1 + RES);
		const zeros = cases.slice(L0.length + L1.length - 2, L0.length + L1.length);
		for (const z of zeros) {
			expect(z.tagName, 'un corrigé montre, il ne demande pas').not.toBe('INPUT');
			expect(z.textContent?.trim()).toBe('0');
		}
	});

	it('chaque ligne porte sa marque de marge : texte ×4 / ×800 et nom lisible au lecteur d’écran', () => {
		// G3 (relecture #800) : un aria-label sur un span sans rôle est ignoré. Le nom passe
		// par un texte `.sr-only`, et la marque visible est masquée au lecteur d'écran.
		const marques = [...grille(SPEC).querySelectorAll('.posee-marque')].map((m) => {
			const lu = [...m.querySelectorAll('.sr-only')].map((s) => s.textContent?.trim()).join(' ');
			const visibles = [...m.querySelectorAll('[aria-hidden="true"]')].filter(
				(h) => !h.closest('.sr-only'),
			);
			return {
				visible: visibles.map((h) => h.textContent?.trim()).join(''),
				lu,
				ariaLabel: m.getAttribute('aria-label'),
			};
		});
		expect(marques).toEqual([
			{ visible: '×4', lu: 'ligne de 389 × 4', ariaLabel: null },
			{ visible: '×800', lu: 'ligne de 389 × 8', ariaLabel: null },
		]);
	});

	it('sans variante, la grille CE2 de 47 × 26 garde son 0 fourni et n’a aucune marque', () => {
		const g = grille({ op: 'x', a: 47, b: 26 });
		const zeros = [...g.querySelectorAll('.posee-zero')];
		expect(zeros).toHaveLength(1);
		expect(zeros[0].textContent?.trim()).toBe('0');
		// 282, puis 94 (le 0 fourni n'est pas une case), puis 1222.
		const notees = [...g.querySelectorAll('input.ans')].map((c) => c.getAttribute('data-answer'));
		expect(notees.join('')).toBe('282' + '94' + '1222');
		expect(g.querySelector('.posee-marque')).toBeNull();
	});
});

/* ---------- Section 6 : étayage ---------- */

describe('multiplication posée CM1 — étayage (critère 8)', () => {
	it('l’exemple servi au CM1 est 307 × 205 en variante CM1', () => {
		const ex = etayagePour(lecon(ID_CM1), 'cm1')?.exemple;
		if (ex?.moteur !== 'posee') throw new Error('exemple posé attendu pour la leçon CM1');
		expect(ex.spec).toEqual({ op: 'x', a: 307, b: 205, variante: 'cm1' });
	});

	it('le déroulé de 307 × 205 écrit 1535, 61400 (zéros compris) puis 62935, et rien d’autre', () => {
		const spec: PosedSpec = { op: 'x', a: 307, b: 205, variante: 'cm1' };
		expect(lignesAttendues(307, 205), 'calcul à la main').toEqual(['1535', '61400', '62935']);
		expect(ecartsDeroule(spec)).toEqual([]);
	});

	it('sur 200 tirages de la leçon, le déroulé reconstitue chaque ligne et la somme', () => {
		const lesson = lecon(ID_CM1);
		const ecarts: string[] = [];
		let avecZero = 0;
		let uneSeuleLigne = 0;
		let troisLignes = 0;
		for (let seed = 1; seed <= 200; seed++) {
			const item = withSeed(800_000 + seed, () => genLessonItem(lesson, 'cm1'));
			const spec = item.posed;
			if (!spec) throw new Error(`item non posé (graine ${seed})`);
			expect(spec.variante, `graine ${seed} : variante recopiée dans l'Item`).toBe('cm1');
			if (String(spec.b).includes('0')) avecZero++;
			const n = [...String(spec.b)].filter((c) => c !== '0').length;
			if (n === 1) uneSeuleLigne++;
			if (n === 3) troisLignes++;
			ecarts.push(...ecartsDeroule(spec));
		}
		// L'échantillon a bien rencontré les cas qui comptent, sinon il ne prouve rien.
		expect(avecZero, 'multiplicateurs contenant un 0').toBeGreaterThan(0);
		expect(uneSeuleLigne, 'une seule ligne (résultat direct)').toBeGreaterThan(0);
		expect(troisLignes, 'trois lignes').toBeGreaterThan(0);
		expect(ecarts.slice(0, 10)).toEqual([]);
	});
});

/* ---------- Section 7 : séance partagée ---------- */

function verdict(ex: unknown): string {
	try {
		schemaExercice.lire(ex, '');
		return 'accepté';
	} catch (e) {
		if (e instanceof RefusSchema) return 'refusé';
		throw e;
	}
}

describe('multiplication posée CM1 — séance partagée', () => {
	it('le schéma accepte 4 chiffres × 3 chiffres avec la variante, et la garde', () => {
		for (const [a, b] of [
			[9876, 543],
			[9999, 999],
			[1000, 101],
		]) {
			const ex = { type: 'posed', op: 'x', a, b, variante: 'cm1' };
			expect(schemaExercice.lire(ex, ''), `${a} × ${b}`).toEqual(ex);
		}
	});

	it('sans variante, un multiplicateur de 100 ou plus reste refusé', () => {
		expect(verdict({ type: 'posed', op: 'x', a: 389, b: 100 })).toBe('refusé');
		expect(verdict({ type: 'posed', op: 'x', a: 389, b: 804 })).toBe('refusé');
		// Témoin : le CE2 à deux chiffres passe toujours.
		expect(verdict({ type: 'posed', op: 'x', a: 47, b: 99 })).toBe('accepté');
	});

	it('une variante inconnue est refusée (elle sortirait du type `variante?: "cm1"`)', () => {
		expect(verdict({ type: 'posed', op: 'x', a: 389, b: 804, variante: 'cm2' })).toBe('refusé');
	});

	it('la variante survit au lien puis au passage : l’enfant joue la grille CM1', async () => {
		const ex: Exercise = { type: 'posed', op: 'x', a: 389, b: 804, variante: 'cm1' };
		const envoi: Envoi = {
			id: 'EnvoiTest800',
			libelle: 'Multiplications',
			nature: 'lecon',
			niveau: 'cm1',
			blocs: [{ lecon: ID_CM1, exercices: [ex] }],
		};
		const d = await decoderEnvoi(await encoderEnvoi(envoi));
		if (!d.ok) throw new Error(`lien refusé : ${d.raison}`);
		expect(d.valeur).toEqual(envoi);
		const p = preparerPassage(d.valeur);
		if (!p.ok) throw new Error(`passage refusé : ${p.raison}`);
		const { item } = p.blocs[0].items[0];
		expect(item.posed).toEqual({ op: 'x', a: 389, b: 804, variante: 'cm1' });
		expect(Number(item.answer)).toBe(312756);
	});
});
