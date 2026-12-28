/* ============================================================
   #756 — Partie entière et arrondi à l'entier (CM1), leçon `num-dec-arrondi`.

   Écrit AVANT l'implémentation (skill /cadrer) : rouge à l'arrivée, le module de la leçon
   n'existe pas encore.

   Critères tenus ici : 1 et 4 (communs, pour cette leçon), 5 à 9, 16, 19 ; arbitrages du
   28/12/2026 n° 1 (crit. 6 lu sur la série de 8), 2 (une demande par item, ,5 en QCM même
   à 2 choix, pièges 4,45), 3 (étayage du pédagogue) et 7 (ordre CM1).

   D'où viennent les attendus : du NOMBRE LU DANS L'ÉNONCÉ, chiffre par chiffre.
   - partie entière = ce qui est écrit avant la virgule ;
   - arrondi à l'entier = la partie entière, plus 1 si le chiffre des dixièmes vaut 5 ou
     plus (convention des ,5 : 4,5 → 5) ;
   - mauvaises réponses (crit. 9) : la partie entière (pour l'arrondi), la partie entière
     + 1 (« arrondi supérieur systématique »), la partie décimale lue comme un entier
     (12,08 → 8 ; 12,50 → 50). Une valeur égale à la bonne réponse disparaît, les doublons
     aussi, sans distracteur de remplissage (arbitrage 2).
   Jamais à partir des fonctions de la leçon : celles qui sont appelées directement le sont
   sur des cas calculés à la main.

   Hors de ce fichier : crit. 2 (journal) et 3 (impression), tenus par les gates
   `journal-couverture` / `impression-gate` et les specs e2e.
   ============================================================ */
import { describe, it, expect } from 'vitest';
import { genItems } from '../src/core/build';
import { getLessonById, getLessonsByCategory, type LessonDef } from '../src/core/catalog';
import { etayagePour } from '../src/core/etayage';
import { defaultMode, hasMode, type Exercise } from '../src/core/exercise';
import { checkItemAnswer, type Item } from '../src/core/items';
import { withSeed } from '../src/core/utils';
import { ORDRE_LECONS } from '../src/data/ordre-pedagogique';
import {
	arrondiEntier,
	distracteursArrondi,
	ecritureArrondi,
	type DecimalArrondi,
} from '../src/data/maths/decimaux-arrondi';

const ID = 'num-dec-arrondi';
const graines = (n: number): number[] => Array.from({ length: n }, (_, i) => i * 7919 + 1);

function lecon(): LessonDef {
	const l = getLessonById(ID);
	if (!l) throw new Error(`Leçon ${ID} absente du catalogue`);
	return l;
}

/* ---------- Lecture d'un item : le nombre et la demande, tirés de l'énoncé ---------- */

type Demande = 'partieEntiere' | 'arrondi';
interface Fait {
	ecrit: string; // « 12,08 », tel qu'affiché
	entier: number; // partie avant la virgule
	decimales: string; // chiffres après la virgule, tels qu'écrits (« 08 », « 5 », « 50 »)
	demande: Demande;
}

function lireFait(question: string): Fait {
	const m = /(\d+),(\d+)/.exec(question);
	if (!m) throw new Error(`Aucun nombre à virgule dans : ${question}`);
	const pe = /partie entière/i.test(question);
	const ar = /arrondi/i.test(question);
	if (pe === ar) throw new Error(`Demande illisible (partie entière ou arrondi ?) : ${question}`);
	return {
		ecrit: m[0],
		entier: Number(m[1]),
		decimales: m[2],
		demande: pe ? 'partieEntiere' : 'arrondi',
	};
}

const dixiemes = (f: Fait): number => Number(f.decimales[0]);
const auMoins5 = (f: Fait): boolean => dixiemes(f) >= 5;
const attendu = (f: Fait): number =>
	f.demande === 'partieEntiere' ? f.entier : f.entier + (auMoins5(f) ? 1 : 0);
/** Partie décimale lue comme un entier : 12,08 → 8 ; 12,50 → 50 ; 4,5 → 5. */
const decimaleCommeEntier = (f: Fait): number => Number(f.decimales);
/** Pile au milieu : x,5 ou x,50. */
const estMilieu = (f: Fait): boolean => f.decimales === '5' || f.decimales === '50';
/** Dixième 0 : x,0c (12,08). */
const dixiemeZero = (f: Fait): boolean => f.decimales.length === 2 && f.decimales[0] === '0';

/** Choix attendus d'un QCM (crit. 9 + arbitrage 2), en ensemble trié. */
function choixAttendus(f: Fait): string[] {
	const pe = f.entier;
	const candidats =
		f.demande === 'arrondi'
			? [attendu(f), pe, pe + 1, decimaleCommeEntier(f)]
			: [pe, pe + 1, decimaleCommeEntier(f)];
	return [...new Set(candidats.map(String))].sort();
}

/* ---------- Tirages ---------- */

type ModeLecon = 'saisie' | 'qcm' | undefined;

function questionDe(ex: Exercise): string {
	if (ex.type === 'text' || ex.type === 'qcm') return ex.question;
	throw new Error(`Format inattendu pour ${ID} : ${ex.type}`);
}

/** Textes d'un exercice que l'enfant voit ou entend. */
function textesDe(ex: Exercise): string[] {
	if (ex.type === 'text') return [ex.question, ex.answer, ...(ex.answers ?? []), ex.parle ?? ''];
	if (ex.type === 'qcm')
		return [
			ex.question,
			ex.answer,
			...ex.choices,
			ex.explication ?? '',
			ex.parle ?? '',
			...(ex.choicesView ?? []).map((v) => v.label),
		];
	throw new Error(`Format inattendu pour ${ID} : ${ex.type}`);
}

function serie(n: number, mode: ModeLecon, graine: number): Exercise[] {
	const type = lecon().exerciseType;
	const s = withSeed(graine, () => type.generateSession?.(n, { level: 'cm1', mode }));
	if (!s) throw new Error(`${ID} : pas de série (generateSession absent ou null)`);
	return s;
}

/** La série telle que la fiche ou le bilan la reçoit (doublons écartés). */
const items = (n: number, mode: ModeLecon, graine: number): Item[] =>
	withSeed(graine, () => genItems(lecon(), n, 'cm1', mode));

const unAUn = (n: number, mode: ModeLecon, graine: number): Exercise[] =>
	withSeed(graine, () =>
		Array.from({ length: n }, () => lecon().exerciseType.generate({ level: 'cm1', mode })),
	);

/** Banque observée : séries de 8 dans les deux modes, plus des tirages à l'unité (sprint). */
function banque(): Exercise[] {
	const out: Exercise[] = [];
	for (const g of graines(150)) out.push(...serie(8, 'saisie', g), ...serie(8, 'qcm', g));
	out.push(...unAUn(600, 'qcm', 4242), ...unAUn(600, 'saisie', 4243));
	return out;
}
let memoBanque: Exercise[] | undefined;
const banqueMemo = (): Exercise[] => (memoBanque ??= banque());

/* ---------- Détecteurs (témoins plus bas) ---------- */

/** Nombres écrits avec plus de deux chiffres après la virgule (crit. 16). */
const tropDeDecimales = (t: string): string[] =>
	(t.match(/\d+[,.]\d+/g) ?? []).filter((n) => (n.split(/[,.]/)[1] ?? '').length > 2);
/** Un point décimal (« 3.4 ») : en français, la virgule. */
const pointDecimal = (t: string): boolean => /\d\.\d/.test(t);
/** Arrondi à une autre précision que l'entier (crit. 19). */
const ARRONDI_INTERDIT =
	/(arrondi|approch)[^.?!]*?\s(au|à la|aux)\s+(dixièmes?|centièmes?|dizaines?|centaines?)(?![a-zé])|\s(au|à la)\s+(dixième|centième|dizaine|centaine)\s+(près|la plus proche|le plus proche)/i;

/* ============================================================ */

describe('#756 arrondi, crit. 1 et arbitrage 7 : catalogue CM1', () => {
	it('crit. 1 : la leçon est au catalogue CM1 de Numération, rubrique « Nombres décimaux », CM1 seulement', () => {
		const l = lecon();
		expect(l.label).toBe("La partie entière et l'arrondi");
		expect(l.subject).toBe('math');
		expect(l.category).toBe('math-numeration');
		expect(l.rubrique).toBe('Nombres décimaux');
		expect(l.levels).toEqual(['cm1']);
		expect(getLessonsByCategory('math-numeration', 'cm1').map((x) => x.id)).toContain(ID);
		expect(getLessonsByCategory('math-numeration', 'ce2').map((x) => x.id)).not.toContain(ID);
	});

	it('arbitrage 7 : dans l’ordre CM1, juste après « num-droite-decimaux »', () => {
		const ordre = ORDRE_LECONS.math?.cm1 ?? [];
		const avant = ordre.indexOf('num-droite-decimaux');
		expect(avant).toBeGreaterThanOrEqual(0);
		expect(ordre.indexOf(ID)).toBe(avant + 1);
	});
});

describe('#756 arrondi, crit. 5 : partie entière ou arrondi d’un décimal à 1 ou 2 chiffres après la virgule', () => {
	it('crit. 5 : deux modes, saisie (recommandée) et QCM ; sans mode, une saisie (fiche, bilan, impression)', () => {
		const type = lecon().exerciseType;
		expect(hasMode(type, 'saisie')).toBe(true);
		expect(hasMode(type, 'qcm')).toBe(true);
		expect(defaultMode(type)).toBe('saisie');
		for (const g of graines(20)) {
			expect(withSeed(g, () => type.generate({ level: 'cm1' })).type).toBe('text');
			expect(withSeed(g, () => type.generate({ level: 'cm1', mode: 'saisie' })).type).toBe('text');
			expect(withSeed(g, () => type.generate({ level: 'cm1', mode: 'qcm' })).type).toBe('qcm');
		}
	});

	it('crit. 5 : chaque item attend la valeur recalculée depuis les chiffres du nombre (banque entière)', () => {
		const fautes: string[] = [];
		const demandes = new Set<Demande>();
		const longueurs = new Set<number>();
		for (const ex of banqueMemo()) {
			const q = questionDe(ex);
			const f = lireFait(q);
			demandes.add(f.demande);
			longueurs.add(f.decimales.length);
			if (ex.type !== 'text' && ex.type !== 'qcm') continue;
			if (ex.answer !== String(attendu(f)))
				fautes.push(`« ${q} » : ${ex.answer}, attendu ${attendu(f)}`);
		}
		expect(fautes.slice(0, 5)).toEqual([]);
		expect([...demandes].sort()).toEqual(['arrondi', 'partieEntiere']);
		// Des décimaux à un ET à deux chiffres après la virgule.
		expect([...longueurs].sort()).toEqual([1, 2]);
	});

	it('crit. 5 : sur la fiche (série d’items), la bonne valeur est acceptée', () => {
		const fautes: string[] = [];
		for (const g of graines(100))
			for (const it of items(8, 'saisie', g)) {
				const f = lireFait(it.text);
				if (!checkItemAnswer(it, String(attendu(f))))
					fautes.push(`« ${it.text} » refuse ${attendu(f)}`);
			}
		expect(fautes.slice(0, 5)).toEqual([]);
	});

	it('crit. 5 : arrondiEntier et ecritureArrondi sur des cas calculés à la main', () => {
		const d = (centiemes: number, decimales: 1 | 2): DecimalArrondi => ({ centiemes, decimales });
		// 4,45 : l'enfant qui arrondit « en deux temps » (4,45 → 4,5 → 5) se trompe ; c'est 4.
		expect(arrondiEntier(d(445, 2))).toBe(4);
		expect(arrondiEntier(d(450, 1))).toBe(5); // pile au milieu : l'entier supérieur
		expect(arrondiEntier(d(49, 2))).toBe(0); // 0,49
		expect(arrondiEntier(d(1208, 2))).toBe(12); // dixième 0
		expect(arrondiEntier(d(9950, 1))).toBe(100); // 99,5 : l'arrondi passe à trois chiffres
		expect(ecritureArrondi(d(1208, 2))).toBe('12,08');
		expect(ecritureArrondi(d(1250, 2))).toBe('12,50');
		expect(ecritureArrondi(d(450, 1))).toBe('4,5');
		expect(ecritureArrondi(d(30, 1))).toBe('0,3');
	});
});

describe('#756 arrondi, crit. 4 : saisie', () => {
	it('crit. 4 : l’entier attendu est accepté avec les graphies admises (« 12,0 », « 12.0 ») ; le nombre recopié et l’autre entier sont refusés', () => {
		const fautes: string[] = [];
		let vuDivergent = 0;
		for (const g of graines(100))
			for (const it of items(8, 'saisie', g)) {
				const f = lireFait(it.text);
				const v = attendu(f);
				for (const ok of [String(v), `${v},0`, `${v}.0`])
					if (!checkItemAnswer(it, ok)) fautes.push(`« ${it.text} » refuse ${ok}`);
				if (checkItemAnswer(it, f.ecrit)) fautes.push(`« ${it.text} » accepte ${f.ecrit}`);
				// Là où partie entière et arrondi diffèrent, l'autre réponse est fausse.
				if (auMoins5(f)) {
					vuDivergent++;
					const autre = f.demande === 'arrondi' ? f.entier : f.entier + 1;
					if (checkItemAnswer(it, String(autre))) fautes.push(`« ${it.text} » accepte ${autre}`);
				}
			}
		expect(fautes.slice(0, 5)).toEqual([]);
		expect(vuDivergent).toBeGreaterThan(0);
	});
});

describe('#756 arrondi, crit. 6 : 40 à 60 % de dixièmes ≥ 5 dans une série (arbitrage 1)', () => {
	const nbAuMoins5 = (exs: Exercise[]): number =>
		exs.map((ex) => lireFait(questionDe(ex))).filter(auMoins5).length;

	it('crit. 6 : série de 8 (fiche en saisie, QCM) : exactement 4 dixièmes ≥ 5, sur 200 graines', () => {
		const fautes: string[] = [];
		for (const mode of ['saisie', 'qcm'] as const)
			for (const g of graines(200)) {
				const s = serie(8, mode, g);
				if (s.length !== 8) fautes.push(`${mode}, graine ${g} : ${s.length} items`);
				const k = nbAuMoins5(s);
				if (k !== 4) fautes.push(`${mode}, graine ${g} : ${k} dixièmes ≥ 5 sur 8`);
			}
		expect(fautes.slice(0, 5)).toEqual([]);
	});

	it('crit. 6 : la fiche garde ses 8 items distincts (aucun doublon retiré par genItems)', () => {
		const fautes: string[] = [];
		for (const g of graines(200)) {
			const its = items(8, 'saisie', g);
			if (its.length !== 8) fautes.push(`graine ${g} : ${its.length} items`);
			const k = its.map((it) => lireFait(it.text)).filter(auMoins5).length;
			if (k !== 4) fautes.push(`graine ${g} : ${k} dixièmes ≥ 5 sur la fiche`);
		}
		expect(fautes.slice(0, 5)).toEqual([]);
	});

	it('crit. 6 (arbitrage 1) : bloc de bilan de 3 : 2 dixièmes ≥ 5 sur 3', () => {
		const fautes: string[] = [];
		for (const g of graines(200)) {
			const its = items(3, undefined, g);
			if (its.length !== 3) fautes.push(`graine ${g} : ${its.length} items`);
			const k = its.map((it) => lireFait(it.text)).filter(auMoins5).length;
			if (k !== 2) fautes.push(`graine ${g} : ${k} dixièmes ≥ 5 sur 3`);
		}
		expect(fautes.slice(0, 5)).toEqual([]);
	});

	it('crit. 6 : pour toute longueur de 2 à 40 (séance partagée), la part reste entre 40 et 60 %', () => {
		const fautes: string[] = [];
		for (let n = 2; n <= 40; n++) {
			if (n === 3) continue; // aucun entier entre 1,2 et 1,8 : cas de l'arbitrage 1, ci-dessus
			const min = Math.ceil(0.4 * n);
			const max = Math.floor(0.6 * n);
			for (const g of graines(15)) {
				const s = serie(n, 'saisie', g);
				if (s.length !== n) fautes.push(`n ${n}, graine ${g} : ${s.length} items`);
				const k = nbAuMoins5(s);
				if (k < min || k > max) fautes.push(`n ${n}, graine ${g} : ${k} (attendu ${min}-${max})`);
			}
		}
		expect(fautes.slice(0, 5)).toEqual([]);
	});

	it('crit. 6 : tirés un à un (sprint), la part des dixièmes ≥ 5 reste entre 40 et 60 %', () => {
		const exs = unAUn(2000, 'qcm', 99);
		const part = nbAuMoins5(exs) / exs.length;
		expect(part).toBeGreaterThanOrEqual(0.4);
		expect(part).toBeLessThanOrEqual(0.6);
	});

	it('crit. 6 (arbitrage 2) : série de 8, 4 partie entière et 4 arrondi, chaque demande avec des dixièmes < 5 et ≥ 5', () => {
		const fautes: string[] = [];
		for (const mode of ['saisie', 'qcm'] as const)
			for (const g of graines(200)) {
				const faits = serie(8, mode, g).map((ex) => lireFait(questionDe(ex)));
				for (const d of ['partieEntiere', 'arrondi'] as const) {
					const de = faits.filter((f) => f.demande === d);
					if (de.length !== 4) fautes.push(`${mode}, graine ${g} : ${de.length} « ${d} »`);
					if (!de.some(auMoins5) || de.every(auMoins5))
						fautes.push(`${mode}, graine ${g} : « ${d} » sans les deux cas`);
				}
			}
		expect(fautes.slice(0, 5)).toEqual([]);
	});

	it('crit. 6 : série de 8, nombres distincts', () => {
		const fautes: string[] = [];
		for (const g of graines(200)) {
			const nombres = serie(8, 'qcm', g).map((ex) => lireFait(questionDe(ex)).ecrit);
			if (new Set(nombres).size !== 8) fautes.push(`graine ${g} : ${nombres.join(' ; ')}`);
		}
		expect(fautes.slice(0, 5)).toEqual([]);
	});
});

describe('#756 arrondi, crit. 7 : dixième 0 et ,5 (arbitrage 2)', () => {
	it('crit. 7 : chaque série de 8 contient au moins un x,5 ou x,50 et au moins un x,0c', () => {
		const fautes: string[] = [];
		for (const mode of ['saisie', 'qcm'] as const)
			for (const g of graines(200)) {
				const faits = serie(8, mode, g).map((ex) => lireFait(questionDe(ex)));
				if (!faits.some(estMilieu)) fautes.push(`${mode}, graine ${g} : aucun ,5`);
				if (!faits.some(dixiemeZero)) fautes.push(`${mode}, graine ${g} : aucun dixième 0`);
			}
		expect(fautes.slice(0, 5)).toEqual([]);
	});

	it('crit. 7 : la banque a des ,5 à un chiffre (4,5) ET à deux chiffres (12,50)', () => {
		const faits = banqueMemo().map((ex) => lireFait(questionDe(ex)));
		expect(faits.some((f) => f.decimales === '5')).toBe(true);
		expect(faits.some((f) => f.decimales === '50')).toBe(true);
		expect(faits.some(dixiemeZero)).toBe(true);
	});

	it('crit. 7 (domaine) : partie entière de 0 à 99 ; un chiffre : dixième 1 à 9 ; deux chiffres : centième non nul, sauf x,50', () => {
		const fautes: string[] = [];
		for (const ex of banqueMemo()) {
			const f = lireFait(questionDe(ex));
			const ok =
				f.entier >= 0 &&
				f.entier <= 99 &&
				((f.decimales.length === 1 && f.decimales !== '0') ||
					(f.decimales.length === 2 && (f.decimales[1] !== '0' || f.decimales === '50')));
			if (!ok) fautes.push(f.ecrit);
		}
		expect(fautes.slice(0, 5)).toEqual([]);
	});

	it('arbitrage 2 : environ un item sur cinq est pile au milieu (moyenne entre 10 et 30 %)', () => {
		let milieu = 0;
		let total = 0;
		for (const g of graines(200)) {
			const faits = serie(8, 'saisie', g).map((ex) => lireFait(questionDe(ex)));
			milieu += faits.filter(estMilieu).length;
			total += faits.length;
		}
		expect(milieu / total).toBeGreaterThanOrEqual(0.1);
		expect(milieu / total).toBeLessThanOrEqual(0.3);
	});

	it('arbitrage 2 : la banque pose des pièges à arrondir « en deux temps » (x,45 à x,49 demandés à l’arrondi)', () => {
		const pieges = banqueMemo()
			.map((ex) => lireFait(questionDe(ex)))
			.filter(
				(f) =>
					f.demande === 'arrondi' &&
					f.decimales.length === 2 &&
					f.decimales[0] === '4' &&
					Number(f.decimales[1]) >= 5,
			);
		expect(pieges.length).toBeGreaterThan(0);
	});
});

describe('#756 arrondi, crit. 8 : la convention des ,5 est dans l’étayage (arbitrage 3)', () => {
	const TEXTE_PEDAGOGUE = {
		titre: "La partie entière et l'arrondi",
		regle:
			"Arrondir à l'entier, c'est choisir l'entier le plus proche. Quand le nombre est juste au milieu, comme 6,5, on choisit le plus grand : 7.",
		etapes: [
			"La partie entière est le nombre écrit avant la virgule : dans 6,38, c'est 6.",
			"6,38 est entre 6 et 7 : l'arrondi est l'un de ces deux entiers.",
			"Regarde le chiffre des dixièmes. De 0 à 4, on garde 6. De 5 à 9, on prend 7. Ici c'est 3 : l'arrondi est 6.",
		],
	};

	it.each(['saisie', 'qcm'] as const)(
		'crit. 8 : mode %s, une phrase de l’étayage dit qu’un nombre pile au milieu (x,5) s’arrondit à l’entier supérieur',
		(mode) => {
			const contenu = etayagePour(lecon(), 'cm1', mode);
			expect(contenu).toBeDefined();
			const phrases = [contenu?.regle ?? '', ...(contenu?.etapes ?? [])]
				.join(' ')
				.split(/(?<=[.!?])\s+/);
			const convention = phrases.find((p) => {
				const m = /(\d+),5(?!\d)/.exec(p);
				if (!m) return false;
				const superieur = String(Number(m[1]) + 1);
				return (
					/milieu/i.test(p) &&
					/plus grand|supérieur/i.test(p) &&
					new RegExp(`(?<![\\d,])${superieur}(?![\\d,])`).test(p.slice(m.index + m[0].length))
				);
			});
			expect(convention, phrases.join('\n')).toBeDefined();
		},
	);

	it('arbitrage 3 : le texte du pédagogue est repris tel quel', () => {
		for (const mode of ['saisie', 'qcm'] as const) {
			const contenu = etayagePour(lecon(), 'cm1', mode);
			expect(contenu?.titre).toBe(TEXTE_PEDAGOGUE.titre);
			expect(contenu?.regle).toBe(TEXTE_PEDAGOGUE.regle);
			expect(contenu?.etapes).toEqual(TEXTE_PEDAGOGUE.etapes);
		}
	});

	it('règle de l’étayage (#490, « jamais la réponse de la question posée ») : la banque ne demande ni 6,38 ni 6,5', () => {
		const exemples = new Set(['6,38', '6,5', '6,50']);
		const poses = banqueMemo()
			.map((ex) => lireFait(questionDe(ex)).ecrit)
			.filter((e) => exemples.has(e));
		expect(poses).toEqual([]);
	});
});

describe('#756 arrondi, crit. 9 : les mauvaises réponses proposées', () => {
	const trie = (xs: string[]): string[] => [...xs].sort();
	const d = (centiemes: number, decimales: 1 | 2): DecimalArrondi => ({ centiemes, decimales });

	it('crit. 9 : distracteursArrondi sur des cas calculés à la main', () => {
		// 12,08 arrondi (12) : partie entière (12, = la réponse, retirée), 13, 8.
		expect(trie(distracteursArrondi(d(1208, 2), 'arrondi'))).toEqual(trie(['13', '8']));
		// 12,50 arrondi (13) : 12, 13 (= la réponse, retiré), 50.
		expect(trie(distracteursArrondi(d(1250, 2), 'arrondi'))).toEqual(trie(['12', '50']));
		// 4,5 arrondi (5) : 4, 5 (retiré), 5 (retiré) → il ne reste que 4.
		expect(distracteursArrondi(d(450, 1), 'arrondi')).toEqual(['4']);
		// 12,08 partie entière (12) : 13 et 8.
		expect(trie(distracteursArrondi(d(1208, 2), 'partieEntiere'))).toEqual(trie(['13', '8']));
		// 4,45 arrondi (4) : 5 (l'arrondi en deux temps tombe aussi sur 5) et 45.
		expect(trie(distracteursArrondi(d(445, 2), 'arrondi'))).toEqual(trie(['5', '45']));
		// 5,05 partie entière (5) : 6 ; la partie décimale lue comme un entier vaut 5, retirée.
		expect(distracteursArrondi(d(505, 2), 'partieEntiere')).toEqual(['6']);
	});

	it('crit. 9 : chaque QCM propose exactement la bonne réponse et ses mauvaises nommées, sans remplissage ni doublon', () => {
		const fautes: string[] = [];
		let qcm = 0;
		for (const ex of banqueMemo()) {
			if (ex.type !== 'qcm') continue;
			qcm++;
			const f = lireFait(ex.question);
			const attendus = choixAttendus(f);
			if (JSON.stringify(trie(ex.choices)) !== JSON.stringify(attendus))
				fautes.push(`« ${ex.question} » : [${ex.choices}] au lieu de [${attendus}]`);
			if (!ex.choices.includes(ex.answer)) fautes.push(`« ${ex.question} » : réponse absente`);
			if (ex.choices.length < 2 || ex.choices.length > 3)
				fautes.push(`« ${ex.question} » : ${ex.choices.length} choix`);
		}
		expect(fautes.slice(0, 5)).toEqual([]);
		expect(qcm).toBeGreaterThan(500);
	});

	it('crit. 9 (arbitrage 2) : un x,5 demandé à l’arrondi reste en QCM, sans remplissage (4,5 : 4 ou 5 ; 43,5 : 43, 44 ou 5)', () => {
		// Deux choix seulement quand la partie décimale lue comme un entier (5) coïncide avec
		// la partie entière ou l'arrondi : 4,5 et 5,5. Ailleurs, elle reste une mauvaise réponse.
		const milieux = banqueMemo().filter(
			(ex) =>
				ex.type === 'qcm' &&
				lireFait(ex.question).demande === 'arrondi' &&
				estMilieu(lireFait(ex.question)),
		);
		expect(milieux.length).toBeGreaterThan(0);
		for (const ex of milieux) {
			if (ex.type !== 'qcm') continue;
			expect([ex.question, trie(ex.choices)]).toEqual([
				ex.question,
				choixAttendus(lireFait(ex.question)),
			]);
		}
		expect(choixAttendus(lireFait("4,5 arrondi à l'entier le plus proche"))).toEqual(['4', '5']);
		expect(choixAttendus(lireFait("43,5 arrondi à l'entier le plus proche"))).toEqual([
			'43',
			'44',
			'5',
		]);
	});

	it('crit. 9 : la place de la bonne réponse varie parmi les choix', () => {
		const places = new Set<number>();
		for (const ex of banqueMemo())
			if (ex.type === 'qcm' && ex.choices.length === 3) places.add(ex.choices.indexOf(ex.answer));
		expect(places.size).toBe(3);
	});
});

describe('#756 arrondi, crit. 16 : jamais plus de deux chiffres après la virgule', () => {
	it('témoin : le détecteur repère « 2,505 » et le point décimal, pas « 12,08 »', () => {
		expect(tropDeDecimales('Arrondis 2,505 à l’entier')).toEqual(['2,505']);
		expect(tropDeDecimales('La partie entière de 12,08 : @')).toEqual([]);
		expect(pointDecimal('12.08')).toBe(true);
		expect(pointDecimal('12,08')).toBe(false);
	});

	it('crit. 16 : énoncés, réponses, choix et explications de toute la banque', () => {
		const fautes: string[] = [];
		for (const ex of banqueMemo())
			for (const t of textesDe(ex)) {
				const trop = tropDeDecimales(t);
				if (trop.length || pointDecimal(t)) fautes.push(t);
			}
		expect(fautes.slice(0, 5)).toEqual([]);
	});
});

describe('#756 arrondi, crit. 19 : aucun arrondi au dixième, à la dizaine ou à la centaine', () => {
	it('témoin : le détecteur repère un arrondi au dixième ou à la dizaine, pas « le chiffre des dixièmes »', () => {
		expect(ARRONDI_INTERDIT.test('Arrondis 12,08 au dixième.')).toBe(true);
		expect(ARRONDI_INTERDIT.test('12,08 arrondi à la dizaine la plus proche : @')).toBe(true);
		expect(ARRONDI_INTERDIT.test('Donne 46 à la centaine près')).toBe(true);
		expect(ARRONDI_INTERDIT.test('Regarde le chiffre des dixièmes.')).toBe(false);
		expect(ARRONDI_INTERDIT.test('Pour arrondir, on regarde le chiffre des dixièmes.')).toBe(false);
		expect(ARRONDI_INTERDIT.test('Pour arrondir, on s’intéresse au chiffre des dixièmes.')).toBe(
			false,
		);
		expect(ARRONDI_INTERDIT.test("12,08 arrondi à l'entier le plus proche : @")).toBe(false);
	});

	it('crit. 19 : aucun texte ne parle d’un autre arrondi ; toute question d’arrondi dit « entier »', () => {
		const fautes: string[] = [];
		for (const ex of banqueMemo()) {
			for (const t of textesDe(ex)) if (ARRONDI_INTERDIT.test(t)) fautes.push(t);
			const q = questionDe(ex);
			if (lireFait(q).demande === 'arrondi' && !/entier/i.test(q))
				fautes.push(`sans « entier » : ${q}`);
		}
		expect(fautes.slice(0, 5)).toEqual([]);
	});

	it('crit. 19 : toute réponse et tout choix est un entier (un arrondi au dixième en aurait une virgule)', () => {
		const fautes: string[] = [];
		for (const ex of banqueMemo()) {
			if (ex.type !== 'text' && ex.type !== 'qcm') continue;
			const valeurs = ex.type === 'qcm' ? [ex.answer, ...ex.choices] : [ex.answer];
			for (const v of valeurs) if (!/^\d+$/.test(v)) fautes.push(`« ${ex.question} » : ${v}`);
		}
		expect(fautes.slice(0, 5)).toEqual([]);
	});
});

describe('#756 arrondi : déterminisme du tirage (corrigé imprimable)', () => {
	it('même graine, même série ; graines différentes, séries différentes', () => {
		const q = (g: number): string => serie(8, 'saisie', g).map(questionDe).join('|');
		for (const g of graines(5)) expect(q(g)).toBe(q(g));
		expect(new Set(graines(5).map(q)).size).toBeGreaterThan(1);
	});
});

/* Gate issu de la relecture du pédagogue (28/12/2026), écrit AVANT la correction. Portée
   retenue : les items qui demandent l'ARRONDI. Une explication de partie entière n'a pas de
   seuil à dire (les dixièmes n'y comptent pas) ; elle n'est donc pas visée. */
describe('#756 arrondi, pédagogue : en QCM, l’explication d’un arrondi dit le seuil des dixièmes', () => {
	it('« moins de 5 » si le chiffre des dixièmes est inférieur à 5, « 5 ou plus » sinon, et jamais l’autre (300 séries + 600 tirages)', () => {
		const exs = [...graines(300).flatMap((g) => serie(8, 'qcm', g)), ...unAUn(600, 'qcm', 756)];
		const fautes: string[] = [];
		const vus = { moins: 0, plus: 0, milieu: 0 };
		for (const ex of exs) {
			if (ex.type !== 'qcm') {
				fautes.push(`format ${ex.type} en mode QCM`);
				continue;
			}
			const f = lireFait(ex.question);
			if (f.demande !== 'arrondi') continue;
			const plus = auMoins5(f);
			vus[estMilieu(f) ? 'milieu' : plus ? 'plus' : 'moins']++;
			const t = (ex.explication ?? '').replace(/[\u00a0\u202f]/g, ' ');
			const [bon, autre] = plus ? ['5 ou plus', 'moins de 5'] : ['moins de 5', '5 ou plus'];
			if (!t.includes(bon) || t.includes(autre))
				fautes.push(`${f.ecrit} (dixièmes ${dixiemes(f)}, attendu « ${bon} ») → « ${t} »`);
		}
		for (const [cas, n] of Object.entries(vus)) expect([cas, n > 0]).toEqual([cas, true]);
		expect({ total: fautes.length, exemples: fautes.slice(0, 5) }).toEqual({
			total: 0,
			exemples: [],
		});
	});
});
