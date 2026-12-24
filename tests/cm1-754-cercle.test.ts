/* ============================================================
   #754 — Cercle au CM1 (`geom-cercle`). Critères 10, 11, 12, 22, traduits AVANT le code.
   Attendus recalculés depuis l'énoncé, par la définition du programme (cm1-maths.md
   l.258-259 : le cercle est l'ensemble des points à une même distance du centre, le
   disque l'ensemble des points à une distance inférieure ou égale) :
   - distance au centre < rayon → dans le disque ; = rayon → sur le cercle ;
     > rayon → à l'extérieur ;
   - diamètre = 2 × rayon.
   Pas de DOM.
   ============================================================ */
import { describe, it, expect } from 'vitest';
import { getLessonById, type LessonDef } from '../src/core/catalog';
import type { Exercise } from '../src/core/exercise';
import { withSeed } from '../src/core/utils';

/** Formats de ces leçons : saisie (« text ») ou QCM. Tout autre format est une erreur. */
type Simple = Extract<Exercise, { type: 'text' | 'qcm' }>;
function simple(ex: Exercise): Simple {
	if (ex.type !== 'text' && ex.type !== 'qcm') throw new Error(`format inattendu : ${ex.type}`);
	return ex;
}

function lecon(id: string): LessonDef {
	const l = getLessonById(id);
	if (!l) throw new Error(`leçon absente : ${id}`);
	return l;
}
const CERCLE = lecon('geom-cercle');
const TIRAGES = 2_000;

function tirer(mode: 'qcm' | 'saisie', graine: number): Simple[] {
	return withSeed(graine, () =>
		Array.from({ length: TIRAGES }, () =>
			simple(CERCLE.exerciseType.generate({ level: 'cm1', mode })),
		),
	);
}
const qcm = tirer('qcm', 10_001);
const saisie = tirer('saisie', 10_002);

/* ---------- Critère 10 : situer un point d'après sa distance au centre ---------- */

type Position = 'dans' | 'sur' | 'exterieur';
function position(s: string): Position | null {
	if (/ext[ée]rieur|dehors/i.test(s)) return 'exterieur';
	if (/sur le cercle/i.test(s)) return 'sur';
	if (/disque|int[ée]rieur|dedans/i.test(s)) return 'dans';
	return null;
}

/** Rayon (ou moitié du diamètre) et distance au centre lus dans l'énoncé. */
function lireRayonDistance(q: string): { r: number; d: number } | null {
	const ray = /rayon[^\d@?]*?(\d+)\s*cm/i.exec(q);
	const dia = /diamètre[^\d@?]*?(\d+)\s*cm/i.exec(q);
	const dist = /(\d+)\s*cm\s+du\s+centre/i.exec(q) ?? /distance[^\d@?]*?(\d+)\s*cm/i.exec(q);
	const r = ray ? Number(ray[1]) : dia ? Number(dia[1]) / 2 : null;
	if (r === null || !dist) return null;
	return { r, d: Number(dist[1]) };
}

const situer = (ex: Simple): boolean =>
	ex.type === 'qcm' && ex.choices.some((c) => position(c) === 'exterieur');

describe('#754 critère 10 — au CM1, situer un point d’après sa distance au centre et le rayon', () => {
	const items = qcm.filter(situer);

	it('critère 10 : la leçon CM1 fait situer un point (dans le disque, sur le cercle, à l’extérieur)', () => {
		expect(items.length, 'aucune question de position au CM1').toBeGreaterThan(TIRAGES * 0.1);
	});

	it('critère 10 : chaque question propose les trois positions, et les trois sont attendues quelque part', () => {
		expect(items.length).toBeGreaterThan(0);
		const attendues = new Set<Position | null>();
		for (const ex of items) {
			if (ex.type !== 'qcm') continue;
			const proposees = new Set(ex.choices.map(position));
			for (const p of ['dans', 'sur', 'exterieur'] as const)
				expect(proposees.has(p), ex.question).toBe(true);
			attendues.add(position(ex.answer));
		}
		expect([...attendues].sort()).toEqual(['dans', 'exterieur', 'sur']);
	});

	it('critère 10 : la position attendue découle de la distance au centre comparée au rayon', () => {
		expect(items.length).toBeGreaterThan(0);
		for (const ex of items) {
			const rd = lireRayonDistance(ex.question);
			expect(rd, `rayon ou distance illisible : ${ex.question}`).not.toBeNull();
			const { r, d } = rd!;
			const attendue: Position = d < r ? 'dans' : d === r ? 'sur' : 'exterieur';
			expect(position(String(ex.answer)), `${ex.question} → ${ex.answer}`).toBe(attendue);
		}
	});
});

/* ---------- Critère 11 : cercle (la ligne) et disque (la surface) ---------- */

const NOM_CERCLE = /^(le |un )?cercle$/i;
const NOM_DISQUE = /^(le |un )?disque$/i;
const cercleOuDisque = (ex: Simple): boolean =>
	ex.type === 'qcm' &&
	!situer(ex) &&
	ex.choices.some((c) => NOM_CERCLE.test(c.trim())) &&
	ex.choices.some((c) => NOM_DISQUE.test(c.trim()));

describe('#754 critère 11 — au CM1, distinguer le cercle (la ligne) du disque (la surface)', () => {
	const items = qcm.filter(cercleOuDisque);

	it('critère 11 : des questions CM1 font choisir entre « cercle » et « disque », et les deux réponses sont attendues', () => {
		expect(items.length, 'aucune question cercle / disque au CM1').toBeGreaterThan(0);
		const reponses = new Set(
			items.map((ex) => (NOM_CERCLE.test(String(ex.answer).trim()) ? 'cercle' : 'disque')),
		);
		expect([...reponses].sort()).toEqual(['cercle', 'disque']);
	});

	it('critère 11 : quand l’énoncé parle sans ambiguïté de la ligne, c’est le cercle ; de la surface, c’est le disque', () => {
		const LIGNE = /ligne|trait|bord|contour/i;
		const SURFACE = /surface|colori|rempli|à l'intérieur|moins de/i;
		for (const ex of items) {
			const ligne = LIGNE.test(ex.question);
			const surface = SURFACE.test(ex.question);
			if (ligne === surface) continue; // formulation non tranchée par ces mots : jugement humain
			expect(NOM_CERCLE.test(String(ex.answer).trim()), `${ex.question} → ${ex.answer}`).toBe(
				ligne,
			);
		}
	});
});

/* ---------- Critère 12 : rayon ↔ diamètre restent ---------- */

describe('#754 critère 12 — les questions rayon ↔ diamètre de la version CM1 restent', () => {
	for (const [mode, items] of [
		['qcm', qcm],
		['saisie', saisie],
	] as const) {
		it(`critère 12 (${mode}) : rayon → diamètre et diamètre → rayon sont posés au CM1, avec la bonne réponse`, () => {
			let versDiametre = 0;
			let versRayon = 0;
			const rayons: number[] = [];
			for (const ex of items) {
				const r = /^Le rayon mesure (\d+) cm\. Quel est le diamètre \?/.exec(ex.question);
				const d = /^Le diamètre mesure (\d+) cm\. Quel est le rayon \?/.exec(ex.question);
				if (r) {
					versDiametre++;
					rayons.push(Number(r[1]));
					expect(Number(ex.answer)).toBe(2 * Number(r[1]));
				} else if (d) {
					versRayon++;
					rayons.push(Number(d[1]) / 2);
					expect(Number(ex.answer)).toBe(Number(d[1]) / 2);
				}
			}
			expect(versDiametre, 'rayon → diamètre absent au CM1').toBeGreaterThan(0);
			expect(versRayon, 'diamètre → rayon absent au CM1').toBeGreaterThan(0);
			// La version CM1 actuelle va jusqu'à un rayon de 50 : c'est elle qui reste.
			expect(Math.max(...rayons)).toBeGreaterThan(20);
			for (const ray of rayons) expect(Number.isInteger(ray)).toBe(true);
		});
	}
});

/* ---------- Critère 22 : ni π, ni longueur du cercle, ni compas ---------- */

const INTERDITS_CERCLE = [
	/π/,
	/(?<!\p{L})pi(?!\p{L})/iu,
	/3[,.]14/,
	/circonférence/i,
	/(longueur|périmètre|tour) du (cercle|disque)/i,
	/compas/i,
	/(?<!\p{L})trac(e|er|ez|é)(?!\p{L})/iu,
];
function texteItem(ex: Simple): string {
	const choix = ex.type === 'qcm' ? ex.choices.join(' | ') : '';
	const extra = 'explication' in ex ? (ex.explication ?? '') : '';
	return `${ex.question} ${String(ex.answer)} ${choix} ${extra}`;
}
const horsPerimetre = (ex: Simple): boolean =>
	INTERDITS_CERCLE.some((re) => re.test(texteItem(ex)));

describe('#754 critère 22 — ni π, ni longueur du cercle, ni tracé au compas', () => {
	for (const [mode, items] of [
		['qcm', qcm],
		['saisie', saisie],
	] as const) {
		it(`critère 22 (${mode}) : aucun item CM1 ne parle de π, de longueur du cercle ou de compas`, () => {
			expect(
				items
					.filter(horsPerimetre)
					.map((ex) => ex.question)
					.slice(0, 3),
			).toEqual([]);
		});
	}

	it('témoin : le détecteur voit π, la longueur du cercle et le compas', () => {
		const ex = (question: string): Simple => ({ type: 'text', question, answer: '0' });
		expect(horsPerimetre(ex('Calcule 2 × π × 3. @'))).toBe(true);
		expect(horsPerimetre(ex('Quelle est la longueur du cercle ? @'))).toBe(true);
		expect(horsPerimetre(ex('Trace un cercle de rayon 3 cm au compas. @'))).toBe(true);
		expect(horsPerimetre(ex('Le rayon mesure 6 cm. Quel est le diamètre ? @ cm'))).toBe(false);
	});
});
