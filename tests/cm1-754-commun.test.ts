/* ============================================================
   #754 — Rouvrir au CM1 les leçons CE2 de grandeurs et de géométrie, et créer
   « choisir l'unité ». Critères COMMUNS de l'issue, traduits AVANT le code :
   - critère 1 : chaque leçon figure au catalogue CM1 de sa catégorie ; « choisir
     l'unité » figure aussi au catalogue CE2 ;
   - critère 2 : aucun item tiré au CM1 n'est un item que la version CE2 de la même
     leçon peut tirer ;
   - critère 19 : aucune leçon rouverte ne change au CE2 (items, libellés, consignes,
     fiche) — sortie CE2 FIGÉE ici sous graines fixes, à la date du cadrage.

   Méthode du critère 2 : l'espace CE2 de chaque leçon est petit et fini (quelques
   dizaines à quelques centaines d'items) ; on l'ÉNUMÈRE par un grand tirage CE2 sous
   graine fixe, puis on confronte un échantillon CM1. Un item QCM est « tirable au
   CE2 » quand tout, sauf l'ordre et la sélection des choix, coïncide avec un item CE2,
   ET que chacun de ses choix fait partie des choix que le CE2 propose pour cet item.
   ============================================================ */
import { describe, it, expect } from 'vitest';
import { getLessonById, getLessonsByCategory, genLessonItem } from '../src/core/catalog';
import type { CategoryId, LessonDef, SchoolLevel } from '../src/core/catalog';
import { consignePourNiveau, modesPourNiveau } from '../src/core/exercise';
import type { Exercise, ExerciseMode } from '../src/core/exercise';
import { labelLecon, labelImpressionLecon } from '../src/core/levels';
import { withSeed } from '../src/core/utils';

/* ---------- Outils ---------- */

/** Forme canonique d'une valeur : clés triées, `undefined` omis, `toJSON` honoré
    (les fragments SVG `SafeHtml` se sérialisent en `{ __html }`). Une réécriture qui
    réordonne les clés d'un littéral ne doit pas passer pour un changement d'item. */
function canon(v: unknown): unknown {
	if (v === null || typeof v !== 'object') return v;
	const avecJson = v as { toJSON?: () => unknown };
	if (typeof avecJson.toJSON === 'function') return canon(avecJson.toJSON());
	if (Array.isArray(v)) return v.map(canon);
	const out: Record<string, unknown> = {};
	for (const k of Object.keys(v).sort()) {
		const x = (v as Record<string, unknown>)[k];
		if (x !== undefined) out[k] = canon(x);
	}
	return out;
}
const json = (v: unknown): string => JSON.stringify(canon(v));

/** FNV-1a 32 bits, en hexadécimal : empreinte courte d'une sortie complète. */
function fnv(s: string): string {
	let h = 0x811c9dc5;
	for (let i = 0; i < s.length; i++) {
		h ^= s.charCodeAt(i);
		h = Math.imul(h, 0x01000193) >>> 0;
	}
	return h.toString(16).padStart(8, '0');
}

/** Question et réponse lisibles, quel que soit le format de l'exercice. */
const question = (ex: Exercise): string => ('question' in ex ? ex.question : `[${ex.type}]`);
const reponse = (ex: Exercise): string => ('answer' in ex ? String(ex.answer) : `[${ex.type}]`);

function lecon(id: string): LessonDef {
	const l = getLessonById(id);
	if (!l) throw new Error(`leçon absente du catalogue : ${id}`);
	return l;
}

/** Modes d'une leçon pour un niveau (`[undefined]` pour une leçon mono-mode sans liste). */
function modes(l: LessonDef, niveau: SchoolLevel): (ExerciseMode | undefined)[] {
	const m = modesPourNiveau(l.exerciseType, niveau).map((o) => o.id);
	return m.length > 0 ? m : [undefined];
}

/* Base d'un item (tout sauf les choix) et paires choix/vue (le reflet de symétrie
   aligne une figure par choix). */
function base(ex: Exercise): string {
	if (ex.type !== 'qcm') return json(ex);
	const reste: Record<string, unknown> = { ...ex };
	delete reste.choices;
	delete reste.choicesView;
	return json(reste);
}
function paires(ex: Exercise): string[] {
	if (ex.type !== 'qcm') return [];
	return ex.choices.map((c, i) => json({ c, v: ex.choicesView?.[i] }));
}

/** Espace CE2 d'une leçon dans un mode : base → choix que le CE2 propose pour cette base. */
const cacheEspaces = new Map<string, Map<string, Set<string>>>();
function espaceCe2(
	l: LessonDef,
	mode: ExerciseMode | undefined,
	n: number,
): Map<string, Set<string>> {
	const cle = `${l.id}|${mode ?? '-'}|${n}`;
	const connu = cacheEspaces.get(cle);
	if (connu) return connu;
	const espace = new Map<string, Set<string>>();
	cacheEspaces.set(cle, espace);
	withSeed(754_002, () => {
		for (let i = 0; i < n; i++) {
			const ex = l.exerciseType.generate({ level: 'ce2', mode });
			const b = base(ex);
			const pool = espace.get(b) ?? new Set<string>();
			for (const p of paires(ex)) pool.add(p);
			espace.set(b, pool);
		}
	});
	return espace;
}

function tirableAuCe2(espace: Map<string, Set<string>>, ex: Exercise): boolean {
	const pool = espace.get(base(ex));
	if (!pool) return false;
	return paires(ex).every((p) => pool.has(p));
}

/* ---------- Critère 1 : catalogue ---------- */

const GRANDEURS: CategoryId = 'math-grandeurs-mesures';
const GEOMETRIE: CategoryId = 'math-geometrie';

const ROUVERTES: { id: string; categorie: CategoryId }[] = [
	{ id: 'mes-perimetre-cotes', categorie: GRANDEURS },
	{ id: 'geo-symetrie-axiale', categorie: GEOMETRIE },
	{ id: 'geom-cercle', categorie: GEOMETRIE },
	{ id: 'mes-lecture-heure', categorie: GRANDEURS },
];

describe('#754 critère 1 — les leçons figurent au catalogue CM1 de leur catégorie', () => {
	for (const { id, categorie } of ROUVERTES) {
		it(`critère 1 : « ${id} » est au catalogue CM1 (${categorie}) et reste au CE2`, () => {
			const l = lecon(id);
			expect(l.category).toBe(categorie);
			expect(getLessonsByCategory(categorie, 'cm1').map((x) => x.id)).toContain(id);
			expect(getLessonsByCategory(categorie, 'ce2').map((x) => x.id)).toContain(id);
		});
	}

	it('critère 1 : « mes-choisir-unite » est aux catalogues CE2 ET CM1 des grandeurs et mesures', () => {
		const l = lecon('mes-choisir-unite');
		expect(l.subject).toBe('math');
		expect(l.category).toBe(GRANDEURS);
		expect([...l.levels].sort()).toEqual(['ce2', 'cm1']);
		expect(getLessonsByCategory(GRANDEURS, 'ce2').map((x) => x.id)).toContain('mes-choisir-unite');
		expect(getLessonsByCategory(GRANDEURS, 'cm1').map((x) => x.id)).toContain('mes-choisir-unite');
	});
});

/* ---------- Critère 2 : aucun item CM1 tirable au CE2 ---------- */

/* Tailles d'énumération : de quoi couvrir l'espace CE2 (le plus vaste, le périmètre,
   compte ~650 items, dont les moins probables sortent ~1 fois sur 3 500). */
const ENUM_CE2: Record<string, number> = {
	'mes-perimetre-cotes': 40_000,
	'geo-symetrie-axiale': 6_000,
	'geom-cercle': 6_000,
	'mes-lecture-heure': 12_000,
};
const ECHANTILLON_CM1 = 1_500;

describe('#754 critère 2 — aucun item tiré au CM1 n’est un item que le CE2 peut tirer', () => {
	for (const { id } of ROUVERTES) {
		const l = lecon(id);
		for (const mode of modes(l, 'ce2')) {
			it(`critère 2 : « ${id} »${mode ? ` (mode ${mode})` : ''} — aucun tirage CM1 n’appartient à l’espace CE2`, () => {
				const espace = espaceCe2(l, mode, ENUM_CE2[id]);
				const fautifs: string[] = [];
				withSeed(754_003, () => {
					for (let i = 0; i < ECHANTILLON_CM1; i++) {
						const ex = l.exerciseType.generate({ level: 'cm1', mode });
						if (tirableAuCe2(espace, ex)) fautifs.push(`${question(ex)} → ${reponse(ex)}`);
					}
				});
				expect(
					fautifs.length,
					`${fautifs.length}/${ECHANTILLON_CM1} items CM1 déjà tirables au CE2, ex. : ${fautifs.slice(0, 3).join(' | ')}`,
				).toBe(0);
			});
		}
	}

	it("témoin : l'énumération CE2 de l'heure couvre tout l'espace (heures × multiples de 5, aiguilles écartées)", () => {
		// Recompté depuis le cadran : 12 heures × 12 multiples de 5, moins les positions
		// où les aiguilles sont à moins de 12° (la règle CE2 « superposées »).
		let attendu = 0;
		for (let h = 1; h <= 12; h++) {
			for (let m = 0; m < 60; m += 5) {
				const ecart = Math.abs(m * 6 - ((h % 12) * 30 + m * 0.5)) % 360;
				if (Math.min(ecart, 360 - ecart) >= 12) attendu++;
			}
		}
		const l = lecon('mes-lecture-heure');
		expect(espaceCe2(l, 'saisie', ENUM_CE2['mes-lecture-heure']).size).toBe(attendu);
	});

	it('témoin : la confrontation repère bien un item CE2 rejoué tel quel (et pas un item modifié)', () => {
		const l = lecon('mes-lecture-heure');
		const espace = espaceCe2(l, 'qcm', ENUM_CE2['mes-lecture-heure']);
		const ex = withSeed(1, () => l.exerciseType.generate({ level: 'ce2', mode: 'qcm' }));
		expect(tirableAuCe2(espace, ex)).toBe(true);
		// Même horloge, même réponse, mais un choix que le CE2 ne propose jamais :
		// ce n'est plus un item CE2 (critère 18 : distracteurs propres au CM1).
		if (ex.type !== 'qcm') throw new Error('attendu qcm');
		const modifie: Exercise = { ...ex, choices: [...ex.choices.slice(0, 3), '1 h 01'] };
		expect(tirableAuCe2(espace, modifie)).toBe(false);
	});
});

/* ---------- Critère 19 : le CE2 ne change pas ---------- */

/* Sortie CE2 figée le 24/12/2026 (avant toute implémentation de #754). Pour chaque
   leçon × mode CE2 et chaque graine : [question, réponse, empreinte de l'exercice
   complet (figure et choix compris), empreinte de l'item de fiche (genLessonItem)].
   La question et la réponse sont en clair pour qu'un échec se lise ; l'empreinte
   attrape tout le reste. */
type Fige = [question: string, reponse: string, exercice: string, item: string];

interface LeconFigee {
	label: string;
	labelImpression: string;
	consigne: string | undefined;
	modes: string[];
	tirages: Record<string, Fige[]>; // clé : mode (« - » pour une leçon sans mode)
}

const GRAINES = [1, 2, 3, 5, 8, 13, 21, 34, 55, 89, 144, 233];

function capture(l: LessonDef): LeconFigee {
	const tirages: Record<string, Fige[]> = {};
	for (const mode of modes(l, 'ce2')) {
		tirages[mode ?? '-'] = GRAINES.map((g) => {
			const ex = withSeed(g, () => l.exerciseType.generate({ level: 'ce2', mode }));
			const item = withSeed(g, () => genLessonItem(l, 'ce2', mode));
			return [question(ex), reponse(ex), fnv(json(ex)), fnv(json(item))];
		});
	}
	return {
		label: labelLecon(l, 'ce2'),
		labelImpression: labelImpressionLecon(l, 'ce2'),
		consigne: consignePourNiveau(l.exerciseType, 'ce2'),
		modes: modesPourNiveau(l.exerciseType, 'ce2').map((o) => `${o.id}:${o.label}`),
		tirages,
	};
}

const FIGE: Record<string, LeconFigee> = {
	'mes-perimetre-cotes': {
		label: 'Je calcule le périmètre',
		labelImpression: 'Je calcule le périmètre',
		consigne: 'Calcule le périmètre de la figure, en centimètres.',
		modes: [],
		tirages: {
			'-': [
				["Le périmètre, c'est le tour : ajoute tous les côtés. @ cm", '28', '0f6b14c0', '683ec981'],
				["Le périmètre, c'est le tour : ajoute tous les côtés. @ cm", '22', 'ed20a03b', '86381d16'],
				["Le périmètre, c'est le tour : ajoute tous les côtés. @ cm", '22', '3d034c14', 'dcea1fdd'],
				["Le périmètre, c'est le tour : ajoute tous les côtés. @ cm", '26', 'e21e1354', '15699403'],
				["Le périmètre, c'est le tour : ajoute tous les côtés. @ cm", '26', '75d75eaf', '1b32840e'],
				["Le périmètre, c'est le tour : ajoute tous les côtés. @ cm", '17', '672ffcac', '29927b35'],
				["Le périmètre, c'est le tour : ajoute tous les côtés. @ cm", '22', '92e6cb7b', '5bbe8ad2'],
				["Le périmètre, c'est le tour : ajoute tous les côtés. @ cm", '25', '272592f5', '10cc3ca8'],
				["Le périmètre, c'est le tour : ajoute tous les côtés. @ cm", '36', 'c0ef9a2e', 'db34c2d1'],
				["Le périmètre, c'est le tour : ajoute tous les côtés. @ cm", '28', '8231d67e', '9dffdfb1'],
				["Le périmètre, c'est le tour : ajoute tous les côtés. @ cm", '26', '5fc17792', 'cb519cbd'],
				["Le périmètre, c'est le tour : ajoute tous les côtés. @ cm", '26', '5973241e', '30bda8fd'],
			],
		},
	},
	'geo-symetrie-axiale': {
		label: 'Le miroir magique (symétrie)',
		labelImpression: 'Le miroir magique (symétrie)',
		consigne: 'Observe la figure et réponds à la question sur la symétrie.',
		modes: ['qcm:Je choisis la bonne réponse'],
		tirages: {
			qcm: [
				[
					'Quelle image montre le vrai reflet de la figure dans le miroir ?',
					'la première image',
					'f49e32a2',
					'0680a761',
				],
				[
					'Quelle image montre le vrai reflet de la figure dans le miroir ?',
					'la première image',
					'cf87be58',
					'7af3a8a9',
				],
				[
					'Quelle image montre le vrai reflet de la figure dans le miroir ?',
					'la troisième image',
					'07bc65e4',
					'047396fd',
				],
				[
					'Quelle image montre le vrai reflet de la figure dans le miroir ?',
					'la deuxième image',
					'4000d128',
					'5a8104bc',
				],
				['Le trait en pointillé est-il un axe de symétrie ?', 'Non', '44eac7e4', '84354cd5'],
				[
					'Quelle image montre le vrai reflet de la figure dans le miroir ?',
					'la troisième image',
					'ea4e0f3e',
					'd51c478b',
				],
				[
					'Quelle image montre le vrai reflet de la figure dans le miroir ?',
					'la deuxième image',
					'91409904',
					'f9eb70cc',
				],
				[
					'Quelle image montre le vrai reflet de la figure dans le miroir ?',
					'la deuxième image',
					'6cd2851b',
					'b8dbefef',
				],
				[
					'Quelle image montre le vrai reflet de la figure dans le miroir ?',
					'la deuxième image',
					'44c09ad6',
					'a7932d68',
				],
				[
					'Quelle image montre le vrai reflet de la figure dans le miroir ?',
					'la deuxième image',
					'e4b9d9da',
					'74ce6596',
				],
				['Cette figure a-t-elle un axe de symétrie ?', 'Oui', 'f5685bd6', '907f94c0'],
				['Le trait en pointillé est-il un axe de symétrie ?', 'Oui', '5dd49690', '8edbadc2'],
			],
		},
	},
	'geom-cercle': {
		label: 'Le cercle',
		labelImpression: 'Le cercle',
		consigne: 'Observe le cercle et réponds à la question.',
		modes: ['qcm:Je choisis la bonne réponse', "saisie:J'écris la réponse"],
		tirages: {
			qcm: [
				['Le diamètre mesure 4 cm. Quel est le rayon ?', '2', 'f2691b53', '85ae529b'],
				[
					"Comment s'appelle le segment qui va du centre jusqu'au bord ?",
					'rayon',
					'0d10198e',
					'7bbf7571',
				],
				[
					"Comment s'appelle le segment qui va du centre jusqu'au bord ?",
					'rayon',
					'd28e71f6',
					'1af7b8e9',
				],
				['Le diamètre mesure 32 cm. Quel est le rayon ?', '16', '34a5651c', '0c200e8c'],
				['Le rayon mesure 13 cm. Quel est le diamètre ?', '26', '46c6c45f', 'fa7a2d9d'],
				['Le diamètre mesure 16 cm. Quel est le rayon ?', '8', '004dffb4', '1280d0cc'],
				['Le diamètre mesure 20 cm. Quel est le rayon ?', '10', '7ed6cf1c', '1c79019a'],
				['Le diamètre mesure 34 cm. Quel est le rayon ?', '17', 'a53075d2', 'bd5ef0da'],
				['Le diamètre mesure 36 cm. Quel est le rayon ?', '18', '0a32d2ee', '0d2b36c2'],
				[
					"Comment s'appelle le segment qui va du centre jusqu'au bord ?",
					'rayon',
					'4f1f74be',
					'2ab84f81',
				],
				['Le rayon mesure 11 cm. Quel est le diamètre ?', '22', 'd021e0e5', '881213f7'],
				['Le rayon mesure 6 cm. Quel est le diamètre ?', '12', '9e007a0f', '7769642f'],
			],
			saisie: [
				['Le diamètre mesure 4 cm. Quel est le rayon ? @ cm', '2', 'c4497caa', '9678b664'],
				[
					"Comment s'appelle le segment qui va du centre jusqu'au bord ? @",
					'rayon',
					'1153b542',
					'aea42d85',
				],
				[
					"Comment s'appelle le segment qui va du centre jusqu'au bord ? @",
					'rayon',
					'1153b542',
					'aea42d85',
				],
				['Le diamètre mesure 32 cm. Quel est le rayon ? @ cm', '16', 'fef2095a', '00a431b4'],
				['Le rayon mesure 13 cm. Quel est le diamètre ? @ cm', '26', 'c9c5f632', 'eed28286'],
				['Le diamètre mesure 16 cm. Quel est le rayon ? @ cm', '8', 'f7f2e36e', 'b246c2e0'],
				['Le diamètre mesure 20 cm. Quel est le rayon ? @ cm', '10', '292c5006', '42c08386'],
				['Le diamètre mesure 34 cm. Quel est le rayon ? @ cm', '17', '18887b5a', '4bb76838'],
				['Le diamètre mesure 36 cm. Quel est le rayon ? @ cm', '18', 'e972cd36', '20cc7bd8'],
				[
					"Comment s'appelle le segment qui va du centre jusqu'au bord ? @",
					'rayon',
					'1153b542',
					'aea42d85',
				],
				['Le rayon mesure 11 cm. Quel est le diamètre ? @ cm', '22', '15e4f31e', '4732837e'],
				['Le rayon mesure 6 cm. Quel est le diamètre ? @ cm', '12', '0b60e780', 'ad291bfa'],
			],
		},
	},
	'mes-lecture-heure': {
		label: "Je lis l'heure",
		labelImpression: "Je lis l'heure",
		consigne: "Lis l'heure sur l'horloge, en heures et minutes.",
		modes: ["saisie:J'écris l'heure", 'qcm:Je choisis la bonne heure'],
		tirages: {
			saisie: [
				['Quelle heure est-il ? @', '1 h 30', '01ad32e3', '1773787b'],
				['Quelle heure est-il ? @', '4 h 15', 'd56a959a', 'dfc4a1e2'],
				['Quelle heure est-il ? @', '6 h 15', 'babc97bb', '1eaccc2d'],
				['Quelle heure est-il ? @', '3 h 45', 'd2836525', '86fbf1ff'],
				['Quelle heure est-il ? @', '8 h 00', '1ddafea7', 'acf1496b'],
				['Quelle heure est-il ? @', '5 h 30', '9eb6e95d', 'ef92d49f'],
				['Quelle heure est-il ? @', '6 h 30', '8e077401', '96df49fd'],
				['Quelle heure est-il ? @', '10 h 30', 'edfc006b', '1a205d5b'],
				['Quelle heure est-il ? @', '11 h 30', '16f9723f', '53fb58eb'],
				['Quelle heure est-il ? @', '11 h 10', '549358d2', '86bd9778'],
				['Quelle heure est-il ? @', '7 h 00', '258db099', 'bd1895d7'],
				['Quelle heure est-il ? @', '4 h 00', '2f3ab98d', 'dd82ed11'],
			],
			qcm: [
				['Quelle heure est-il ?', '1 h 30', '1d8a2c13', '57a73225'],
				['Quelle heure est-il ?', '4 h 15', '444c4a12', '57f722e8'],
				['Quelle heure est-il ?', '6 h 15', '5f248d29', 'dacbaa15'],
				['Quelle heure est-il ?', '3 h 45', '0076605d', '28358ec9'],
				['Quelle heure est-il ?', '8 h 00', '53c2714f', '1c57495f'],
				['Quelle heure est-il ?', '5 h 30', 'c917d741', 'ca946d39'],
				['Quelle heure est-il ?', '6 h 30', '7a8a0ddf', '0907427d'],
				['Quelle heure est-il ?', '10 h 30', 'b3cc1f6e', '4f9623ea'],
				['Quelle heure est-il ?', '11 h 30', '542e93a3', 'adb6354f'],
				['Quelle heure est-il ?', '11 h 10', 'bcce4a4a', 'a97be4b4'],
				['Quelle heure est-il ?', '7 h 00', '761093ba', '41a170ae'],
				['Quelle heure est-il ?', '4 h 00', '8596bc36', '71c559dc'],
			],
		},
	},
};

describe('#754 critère 19 — aucune leçon rouverte ne change au CE2', () => {
	for (const { id } of ROUVERTES) {
		it(`critère 19 : « ${id} » — mêmes items, libellés, consignes et fiche au CE2`, () => {
			expect(capture(lecon(id))).toEqual(FIGE[id]);
		});
	}
});
