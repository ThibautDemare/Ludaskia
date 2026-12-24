/* ============================================================
   #754 — Lire l'heure à la minute près au CM1 (`mes-lecture-heure` rouverte).
   Critères 16, 17, 18, 24, traduits AVANT le code. Attendus recalculés depuis le cadran
   (premiers principes), jamais depuis le générateur :
   - grande aiguille (la plus longue) : m × 6° depuis midi ; petite : (h mod 12) × 30° +
     m × 0,5° ;
   - « aiguilles superposées » : écart < 12° (règle déjà retenue au CE2) ;
   - erreurs visées (critère 18) : minute du trait voisin (h, m ± 1) ; heure suivante
     (h + 1, m) ; chiffre pointé lu comme des minutes (grande aiguille entre le 8 et
     le 9 → « 8 minutes », soit (h, ⌊m / 5⌋)).
   Pas de DOM.
   ============================================================ */
import { describe, it, expect } from 'vitest';
import { getLessonById, type LessonDef } from '../src/core/catalog';
import { modesPourNiveau, type Exercise } from '../src/core/exercise';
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
const HEURE = lecon('mes-lecture-heure');
const TIRAGES = 2_000;

function tirer(mode: 'saisie' | 'qcm', graine: number): Simple[] {
	return withSeed(graine, () =>
		Array.from({ length: TIRAGES }, () =>
			simple(HEURE.exerciseType.generate({ level: 'cm1', mode })),
		),
	);
}
const saisie = tirer('saisie', 16_001);
const qcm = tirer('qcm', 16_002);
const PAR_MODE = [
	['saisie', saisie],
	['qcm', qcm],
] as const;

interface Heure {
	h: number;
	m: number;
}
function lireHeure(s: string): Heure | null {
	const r = /^(\d{1,2})\s*[hH:]\s*(\d{1,2})$/.exec(s.trim());
	return r ? { h: Number(r[1]), m: Number(r[2]) } : null;
}
function heureDe(ex: Simple): Heure {
	const h = lireHeure(String(ex.answer));
	if (!h) throw new Error(`heure illisible : ${String(ex.answer)}`);
	return h;
}
const memeHeure = (a: Heure, b: Heure): boolean => a.h % 12 === b.h % 12 && a.m === b.m;

function ecartAiguilles({ h, m }: Heure): number {
	const e = Math.abs(m * 6 - ((h % 12) * 30 + m * 0.5)) % 360;
	return Math.min(e, 360 - e);
}

/* ---------- Critère 16 : la minute près, dans les deux modes ---------- */

describe('#754 critère 16 — au CM1, des heures à la minute près, majoritairement hors multiples de 5', () => {
	it('critère 16 : les deux modes (saisie et QCM) sont proposés au CM1', () => {
		const ids = modesPourNiveau(HEURE.exerciseType, 'cm1').map((o) => o.id);
		expect(ids).toContain('saisie');
		expect(ids).toContain('qcm');
	});

	for (const [mode, items] of PAR_MODE) {
		it(`critère 16 (${mode}) : une majorité de minutes ne sont pas des multiples de 5, sur un large éventail`, () => {
			const heures = items.map(heureDe);
			const horsCinq = heures.filter(({ m }) => m % 5 !== 0);
			expect(horsCinq.length / heures.length).toBeGreaterThan(0.5);
			expect(new Set(horsCinq.map(({ m }) => m)).size).toBeGreaterThanOrEqual(40);
			for (const { h, m } of heures) {
				expect(h).toBeGreaterThanOrEqual(1);
				expect(h).toBeLessThanOrEqual(12);
				expect(m).toBeGreaterThanOrEqual(0);
				expect(m).toBeLessThanOrEqual(59);
			}
		});
	}
});

/* ---------- Critère 17 : les pièges de lecture ---------- */

describe('#754 critère 17 — grande aiguille au bord d’un gros trait, petite aiguille tout près du chiffre suivant', () => {
	const heures = [...saisie, ...qcm].map(heureDe);

	it('critère 17 : une partie des items met la grande aiguille juste avant ou juste après un gros trait (7 h 39, 7 h 41)', () => {
		const bord = heures.filter(({ m }) => m % 5 === 1 || m % 5 === 4);
		expect(bord.length / heures.length).toBeGreaterThanOrEqual(0.02);
		expect(bord.some(({ m }) => m % 5 === 4)).toBe(true);
		expect(bord.some(({ m }) => m % 5 === 1)).toBe(true);
	});

	it('critère 17 : une partie des items met la petite aiguille tout près du chiffre suivant (7 h 56)', () => {
		// À m ≥ 50, la petite aiguille a parcouru 5/6 de l'intervalle : elle est à moins
		// de 5° du chiffre suivant, que lire « le plus proche » prendrait pour l'heure.
		const presDuSuivant = heures.filter(({ m }) => m >= 50 && m % 5 !== 0);
		expect(presDuSuivant.length / heures.length).toBeGreaterThanOrEqual(0.02);
	});
});

/* ---------- Critère 18 : les distracteurs du QCM ---------- */

const plusUneHeure = (h: number): number => (h % 12) + 1;

function erreursVisees({ h, m }: Heure): { famille: string; heure: Heure }[] {
	const out: { famille: string; heure: Heure }[] = [];
	if (m + 1 <= 59) out.push({ famille: 'trait voisin', heure: { h, m: m + 1 } });
	if (m - 1 >= 0) out.push({ famille: 'trait voisin', heure: { h, m: m - 1 } });
	out.push({ famille: 'heure suivante', heure: { h: plusUneHeure(h), m } });
	const pointe = Math.floor(m / 5);
	if (m % 5 !== 0 && pointe >= 1) out.push({ famille: 'chiffre pointé', heure: { h, m: pointe } });
	return out;
}

describe('#754 critère 18 — au QCM, les mauvaises propositions contiennent les erreurs visées', () => {
	it('critère 18 : propositions valides, distinctes, la bonne réponse une seule fois', () => {
		for (const ex of qcm) {
			if (ex.type !== 'qcm') throw new Error('attendu qcm');
			const lues = ex.choices.map(lireHeure);
			for (const [i, l] of lues.entries())
				expect(l, `proposition illisible : ${ex.choices[i]}`).not.toBeNull();
			expect(new Set(ex.choices).size).toBe(ex.choices.length);
			expect(ex.choices.filter((c) => c === ex.answer)).toHaveLength(1);
		}
	});

	it('critère 18 : chaque item contient au moins une erreur visée parmi ses mauvaises propositions', () => {
		for (const ex of qcm) {
			if (ex.type !== 'qcm') continue;
			const juste = heureDe(ex);
			const visees = erreursVisees(juste);
			const fausses = ex.choices.filter((c) => c !== ex.answer).map((c) => lireHeure(c)!);
			expect(
				fausses.some((f) => visees.some((v) => memeHeure(v.heure, f))),
				`${ex.answer} : ${ex.choices.join(', ')}`,
			).toBe(true);
		}
	});

	it('critère 18 : chacune des trois erreurs (trait voisin, heure suivante, chiffre pointé) revient régulièrement', () => {
		const presence: Record<string, { vus: number; possibles: number }> = {
			'trait voisin': { vus: 0, possibles: 0 },
			'heure suivante': { vus: 0, possibles: 0 },
			'chiffre pointé': { vus: 0, possibles: 0 },
		};
		for (const ex of qcm) {
			if (ex.type !== 'qcm') continue;
			const fausses = ex.choices.filter((c) => c !== ex.answer).map((c) => lireHeure(c)!);
			const visees = erreursVisees(heureDe(ex));
			for (const fam of Object.keys(presence)) {
				const candidates = visees.filter((v) => v.famille === fam);
				if (candidates.length === 0) continue;
				presence[fam].possibles++;
				if (fausses.some((f) => candidates.some((v) => memeHeure(v.heure, f)))) presence[fam].vus++;
			}
		}
		for (const [fam, { vus, possibles }] of Object.entries(presence)) {
			expect(possibles, fam).toBeGreaterThan(0);
			expect(vus / possibles, `${fam} : ${vus}/${possibles}`).toBeGreaterThanOrEqual(0.1);
		}
	});

	it('témoin : « 7 h 43 » a pour erreurs visées 7 h 42, 7 h 44, 8 h 43 et 7 h 08', () => {
		const v = erreursVisees({ h: 7, m: 43 }).map(
			({ heure }) => `${heure.h} h ${String(heure.m).padStart(2, '0')}`,
		);
		expect(v.sort()).toEqual(['7 h 08', '7 h 42', '7 h 44', '8 h 43']);
		expect(erreursVisees({ h: 12, m: 56 }).some((x) => x.heure.h === 1 && x.heure.m === 56)).toBe(
			true,
		);
	});
});

/* ---------- Critère 24 : ni aiguilles superposées, ni trotteuse, ni durée, ni réglage ---------- */

interface Aiguille {
	angle: number; // degrés depuis midi, sens horaire
	longueur: number;
}
/** Aiguilles : traits partant du centre du cadran (centre = premier cercle dessiné). */
function aiguilles(svg: string): Aiguille[] {
	const c = /<circle cx="([-\d.]+)" cy="([-\d.]+)"/.exec(svg);
	if (!c) return [];
	const cx = Number(c[1]);
	const cy = Number(c[2]);
	const out: Aiguille[] = [];
	for (const m of svg.matchAll(
		/<line x1="([-\d.]+)" y1="([-\d.]+)" x2="([-\d.]+)" y2="([-\d.]+)"/g,
	)) {
		const [x1, y1, x2, y2] = m.slice(1, 5).map(Number);
		if (Math.abs(x1 - cx) > 0.01 || Math.abs(y1 - cy) > 0.01) continue;
		const angle = ((Math.atan2(x2 - cx, cy - y2) * 180) / Math.PI + 360) % 360;
		out.push({ angle, longueur: Math.hypot(x2 - cx, y2 - cy) });
	}
	return out;
}
const ecartAngle = (a: number, b: number): number => {
	const e = Math.abs(a - b) % 360;
	return Math.min(e, 360 - e);
};

describe('#754 critère 24 — ni aiguilles superposées, ni trotteuse, ni durée, ni réglage des aiguilles', () => {
	for (const [mode, items] of PAR_MODE) {
		it(`critère 24 (${mode}) : jamais les deux aiguilles à moins de 12° l’une de l’autre`, () => {
			const fautifs = items.map(heureDe).filter((h) => ecartAiguilles(h) < 12);
			expect(fautifs.map(({ h, m }) => `${h} h ${m}`).slice(0, 5)).toEqual([]);
		});

		it(`critère 24 (${mode}) : deux aiguilles exactement (pas de trotteuse), placées selon l’heure attendue`, () => {
			for (const ex of items) {
				const a = aiguilles(ex.figure?.balisage ?? '');
				expect(a, `${String(ex.answer)} : aiguilles`).toHaveLength(2);
				const [grande, petite] = [...a].sort((x, y) => y.longueur - x.longueur);
				const { h, m } = heureDe(ex);
				expect(
					ecartAngle(grande.angle, m * 6),
					`grande aiguille, ${String(ex.answer)}`,
				).toBeLessThan(0.5);
				expect(
					ecartAngle(petite.angle, (h % 12) * 30 + m * 0.5),
					`petite aiguille, ${String(ex.answer)}`,
				).toBeLessThan(0.5);
			}
		});

		it(`critère 24 (${mode}) : aucune durée, aucun réglage d’aiguilles — on lit l’heure, au clavier ou parmi des propositions`, () => {
			for (const ex of items) {
				expect(['text', 'qcm']).toContain(ex.type);
				expect(ex.question).not.toMatch(
					/durée|combien de temps|plus tard|plus tôt|s'est écoulé|dans \d+ min/i,
				);
				expect(ex.question).not.toMatch(/place|dessine|règle|déplace|tourne/i);
			}
		});
	}

	it('témoin : l’écart des aiguilles repère 12 h 00 et 7 h 38 (superposées), pas 7 h 43', () => {
		expect(ecartAiguilles({ h: 12, m: 0 })).toBe(0);
		expect(ecartAiguilles({ h: 7, m: 38 })).toBeLessThan(12); // 229° contre 228°
		expect(ecartAiguilles({ h: 7, m: 43 })).toBeGreaterThanOrEqual(12); // 231,5° contre 258°
	});

	it('témoin : la lecture des aiguilles retrouve l’heure d’une horloge CE2', () => {
		const ex = withSeed(1, () =>
			simple(HEURE.exerciseType.generate({ level: 'ce2', mode: 'saisie' })),
		);
		const a = aiguilles(ex.figure?.balisage ?? '');
		expect(a).toHaveLength(2);
		const [grande, petite] = [...a].sort((x, y) => y.longueur - x.longueur);
		const { h, m } = heureDe(ex);
		expect(ecartAngle(grande.angle, m * 6)).toBeLessThan(0.5);
		expect(ecartAngle(petite.angle, (h % 12) * 30 + m * 0.5)).toBeLessThan(0.5);
		// Une heure fausse d'une minute ne passe pas.
		expect(ecartAngle(grande.angle, (m + 1) * 6)).toBeGreaterThan(0.5);
	});
});
