/* ============================================================
   Grandeurs et mesures — Lire l'heure (MES7, #88).
   Première leçon « cliente » du moteur de figures SVG
   (core/figures.ts) : une horloge à aiguilles est générée et
   affichée au-dessus de la question. Deux modes (#69) :
   - `saisie` (conseillé, compatible fiche imprimable & bilans) :
     l'enfant écrit l'heure (« 10 h 15 ») — parsing TOLÉRANT
     (10h15, 10:15, 8 / 8h / 8h00 pour les heures pile) ;
   - `qcm` : 4 propositions, distracteurs = erreurs classiques.

   Calibrage pédagogique CE2 (avis pedagogue-primaire) :
   - horloge 12 h pour l'AFFICHAGE et la forme canonique attendue ; mais comme un
     cadran sans repère matin/soir est ambigu, la SAISIE accepte aussi l'équivalent
     24 h de chaque heure (8 ↔ 20, 12 ↔ 0…) — toute lecture juste du cadran (#152) ;
   - 4 plages pondérées du simple au dur : heures pile (~40 %),
     demi-heures (~25 %), quarts 15/45 (~20 %), multiples de 5
     (~15 %) ; la minute près relève du CM1, écartée ;
   - aiguille des heures proportionnelle aux minutes (gérée par le
     rendu SVG) ; on écarte les positions où les deux aiguilles se
     superposent (dont 12 h 00) → lecture ambiguë.

   Au CM1 (#754, avis pedagogue-primaire du 24/12/2026, précisé le même jour sur
   l'issue) : la leçon est `calibrated`, le CE2 garde son générateur tel quel. Le CM1 lit
   l'heure À LA MINUTE PRÈS, dans les deux modes, et TOUTES ses minutes sont hors des
   multiples de 5 : une minute multiple de 5 serait un item du CE2 (critère 2, qui prévaut
   sur la « majorité » du critère 16). Répartition (les 20 % de multiples de 5 de l'avis
   reversés au prorata) :
   - 37,5 % à une minute d'un gros trait (7 h 39, 7 h 41), hors 51 à 59 ;
   - 25 % de 51 à 58 : la petite aiguille touche presque le chiffre suivant (7 h 56),
     lire le chiffre le plus proche donne une heure de trop (critère 17) ;
   - 12,5 % de 02 à 08 : un zéro à écrire (7 h 03) ;
   - 25 % les autres minutes (2 h 23, 9 h 37).
   La minute 59 est écartée (aiguille des heures quasi sur le chiffre suivant : lecture
   incertaine même pour un adulte). Le filtre des aiguilles superposées reste.
   Distracteurs du QCM CM1 (critère 18), par priorité : l'heure suivante avec les mêmes
   minutes, la minute du trait voisin (± 1), le chiffre pointé lu comme des minutes (grande
   aiguille entre le 8 et le 9 lue « 8 minutes »), puis ± 5 minutes.
   ============================================================ */
import type { Exercise, ExerciseType, ExerciseMode, ModeOption } from '../../core/exercise';
import { checkAnswer } from '../../core/exercise';
import { etayageRedige, MODE_QCM_POINT } from '../_shared';
import type { LessonInput } from '../_shared';
import { calibrated } from '../../core/level-combinators';
import { rnd, choice, sample } from '../../core/utils';
import { renderFigure } from '../../core/figures';

const MODES: ModeOption[] = [
	{
		id: 'saisie',
		label: "J'écris l'heure",
		hint: 'au clavier',
		icon: 'keyboard',
		recommended: true,
	},
	{ ...MODE_QCM_POINT, label: 'Je choisis la bonne heure', hint: 'parmi 4', recommended: false },
];

interface Heure {
	h: number; // 1..12
	m: number; // 0..59 (multiples de 5 ici)
}

/* Écart angulaire entre les deux aiguilles (degrés, 0..180). */
function ecartAiguilles(h: number, m: number): number {
	const minuteAngle = m * 6;
	const hourAngle = (h % 12) * 30 + m * 0.5;
	const gap = Math.abs(minuteAngle - hourAngle) % 360;
	return Math.min(gap, 360 - gap);
}

/* Tire une heure dans les 4 plages pondérées, en évitant les aiguilles quasi
   superposées (gap < 12° → lecture ambiguë : 12 h 00, ~1 h 05…). */
function genHeure(): Heure {
	for (;;) {
		const r = rnd(1, 100);
		const m =
			r <= 40
				? 0
				: r <= 65
					? 30
					: r <= 85
						? choice([15, 45])
						: choice([5, 10, 20, 25, 35, 40, 50, 55]);
		const h = rnd(1, 12);
		if (ecartAiguilles(h, m) >= 12) return { h, m };
	}
}

/* Forme canonique affichée : « H h MM » (minutes sur 2 chiffres). */
function fmtHeure(h: number, m: number): string {
	return `${h} h ${String(m).padStart(2, '0')}`;
}

/* Formes d'écriture acceptées en saisie (parsing tolérant, avis pédagogique) :
   séparateur « h » ou « : », minutes avec ou sans zéro ; pour les heures pile,
   on accepte aussi « 8 », « 8 h », « 8h00 », « 8 heures ». */
export function variantes(h: number, m: number): string[] {
	const set = new Set<string>();
	// Un cadran à 12 h sans repère matin/après-midi est ambigu : la même position
	// se lit aussi bien en heure « du matin » qu'en heure 24 h « du soir » (8 ↔ 20,
	// 1 ↔ 13…, et 12 ↔ 0 pour midi/minuit). On accepte donc, en saisie, la lecture
	// 12 h ET son équivalent 24 h pour CHAQUE heure (#152) — toute lecture correcte
	// du cadran est validée. La forme canonique affichée reste en 12 h (« H h MM »).
	const alt = h === 12 ? 0 : h + 12;
	const heureForms = [String(h), String(alt)];
	const minForms = m === 0 ? ['00', '0'] : [String(m).padStart(2, '0'), String(m)];
	for (const hf of heureForms) {
		for (const mf of minForms) {
			set.add(`${hf} h ${mf}`);
			set.add(`${hf}h${mf}`);
			set.add(`${hf}h ${mf}`);
			set.add(`${hf} h${mf}`);
			set.add(`${hf} H ${mf}`);
			set.add(`${hf}H${mf}`);
			set.add(`${hf}:${mf}`);
			set.add(`${hf} : ${mf}`);
		}
		if (m === 0) {
			set.add(`${hf}`);
			set.add(`${hf} h`);
			set.add(`${hf}h`);
			set.add(`${hf} heures`);
			set.add(`${hf}heures`);
		}
	}
	return [...set];
}

/* Distracteurs QCM = erreurs classiques d'un CE2 (avis pédagogique) :
   ±5/±10 min (comptage de 5 en 5), ±1 h (petite aiguille mal attribuée),
   confusion quart/demi, « minutes = chiffre pointé » (grande aiguille sur 3
   lue « 3 min »), et inversion des deux aiguilles. */
function distracteurs(h: number, m: number): Heure[] {
	const wrapH = (x: number) => ((x - 1 + 12) % 12) + 1;
	const cands: Heure[] = [];
	for (const dm of [5, -5, 10, -10]) {
		const nm = m + dm;
		if (nm >= 0 && nm < 60) cands.push({ h, m: nm });
	}
	cands.push({ h: wrapH(h + 1), m }, { h: wrapH(h - 1), m });
	if (m === 15) cands.push({ h, m: 45 }, { h, m: 30 });
	if (m === 45) cands.push({ h, m: 15 }, { h, m: 30 });
	if (m === 30) cands.push({ h, m: 15 }, { h, m: 45 });
	if (m % 5 === 0 && m !== 0) {
		cands.push({ h, m: m / 5 }); // « minutes = chiffre pointé »
		cands.push({ h: m / 5, m: (h % 12) * 5 }); // inversion des aiguilles
	}
	// Valides, distincts, jamais la bonne réponse.
	const seen = new Set([fmtHeure(h, m)]);
	const out: Heure[] = [];
	for (const c of cands) {
		if (c.h < 1 || c.h > 12 || c.m < 0 || c.m > 59) continue;
		const key = fmtHeure(c.h, c.m);
		if (seen.has(key)) continue;
		seen.add(key);
		out.push(c);
	}
	// Filet de sécurité : compléter si moins de 3 distracteurs trouvés.
	let dm = 5;
	while (out.length < 3 && dm <= 55) {
		for (const nm of [m + dm, m - dm]) {
			if (nm < 0 || nm >= 60) continue;
			const key = fmtHeure(h, nm);
			if (!seen.has(key)) {
				seen.add(key);
				out.push({ h, m: nm });
			}
		}
		dm += 5;
	}
	return out;
}

/* ---------- CM1 (#754) : la minute près ---------- */

const MINUTES_BORD = [1, 4, 6, 9, 11, 14, 16, 19, 21, 24, 26, 29, 31, 34, 36, 39, 41, 44, 46, 49];
const MINUTES_PRES_DU_SUIVANT = [51, 52, 53, 54, 56, 57, 58];
const MINUTES_ZERO = [2, 3, 4, 6, 7, 8];
const MINUTES_AUTRES = [12, 13, 17, 18, 22, 23, 27, 28, 32, 33, 37, 38, 42, 43, 47, 48];

/* Tire une heure du CM1 : minute jamais multiple de 5, aiguilles jamais superposées.
   Tirage sur 80, pas sur 100 : l'avis pédagogique répartissait 30/20/10/20 % et gardait
   20 % de multiples de 5, que le critère 2 écarte au CM1 (commentaire daté sur #754). Les
   quatre familles restantes gardent leurs proportions : 37,5 / 25 / 12,5 / 25 %. */
function genHeureCm1(): Heure {
	for (;;) {
		const r = rnd(1, 80);
		const m = choice(
			r <= 30
				? MINUTES_BORD
				: r <= 50
					? MINUTES_PRES_DU_SUIVANT
					: r <= 60
						? MINUTES_ZERO
						: MINUTES_AUTRES,
		);
		const h = rnd(1, 12);
		if (ecartAiguilles(h, m) >= 12) return { h, m };
	}
}

/* Distracteurs du CM1 (critère 18), dans l'ordre de priorité de l'avis : heure suivante,
   trait voisin (± 1, dans un sens tiré au hasard), chiffre pointé lu comme des minutes,
   puis ± 5. On garde les trois premiers valides et distincts : l'heure suivante et le
   trait voisin sont donc toujours là, le chiffre pointé dès que la grande aiguille a
   dépassé le 1. */
function distracteursCm1(h: number, m: number): Heure[] {
	const wrapH = (x: number) => ((x - 1 + 12) % 12) + 1;
	const sens = rnd(0, 1) === 0 ? 1 : -1;
	const pointe = Math.floor(m / 5);
	const cands: Heure[] = [
		{ h: wrapH(h + 1), m },
		{ h, m: m + sens },
		...(pointe >= 1 ? [{ h, m: pointe }] : []),
		{ h, m: m - sens },
		{ h, m: m + 5 },
		{ h, m: m - 5 },
		{ h: wrapH(h - 1), m },
	];
	const seen = new Set([fmtHeure(h, m)]);
	const out: Heure[] = [];
	for (const c of cands) {
		if (c.m < 0 || c.m > 59) continue;
		const key = fmtHeure(c.h, c.m);
		if (seen.has(key)) continue;
		seen.add(key);
		out.push(c);
		if (out.length === 3) break;
	}
	return out;
}

/* Paramètres d'un niveau : le tirage de l'heure et celui des trois distracteurs. Le CE2
   pioche 3 distracteurs parmi ses erreurs classiques ; le CM1 garde les trois premiers de
   sa liste de priorité (aucune pioche). */
interface ConfigHeure {
	heure: () => Heure;
	/** Les trois distracteurs du QCM pour l'heure h:m. */
	distracteursQcm: (h: number, m: number) => Heure[];
	/** Graduations des minutes renforcées (CM1, lecture à la minute près). */
	minutesMarquees?: boolean;
}

const CONFIG_CE2: ConfigHeure = {
	heure: genHeure,
	distracteursQcm: (h, m) => sample(distracteurs(h, m), 3),
};
const CONFIG_CM1: ConfigHeure = {
	heure: genHeureCm1,
	distracteursQcm: distracteursCm1,
	minutesMarquees: true,
};

function genExercise(config: ConfigHeure, mode?: ExerciseMode): Exercise {
	const { h, m } = config.heure();
	const figure = renderFigure({
		kind: 'horloge',
		heures: h,
		minutes: m,
		...(config.minutesMarquees ? { minutesMarquees: true } : {}),
	});
	if (mode === 'qcm') {
		const opts = [{ h, m }, ...config.distracteursQcm(h, m)];
		const choices = sample(opts, opts.length).map((o) => fmtHeure(o.h, o.m));
		return {
			type: 'qcm',
			question: 'Quelle heure est-il ?',
			answer: fmtHeure(h, m),
			choices,
			figure,
		};
	}
	return {
		type: 'text',
		question: 'Quelle heure est-il ? @',
		answer: fmtHeure(h, m),
		answers: variantes(h, m),
		figure,
		champHeure: true, // saisie en 2 champs [heures] h [minutes] (#88)
	};
}

export function heureType(config: ConfigHeure = CONFIG_CE2): ExerciseType {
	return {
		modes: MODES,
		consigne: "Lis l'heure sur l'horloge, en heures et minutes.", // #777, critère 4
		generate: (opts) => genExercise(config, opts?.mode),
		check: (exercise, input) => checkAnswer(exercise, input),
	};
}

export const HEURE_LESSONS: LessonInput[] = [
	{
		id: 'mes-lecture-heure',
		label: "Je lis l'heure",
		// Au CM1, la lecture se fait à la minute près (#754) : le libellé le dit.
		labelNiveau: { ce2: "Je lis l'heure", cm1: "Je lis l'heure à la minute près" },
		motsCles: ['lire', 'horloge', 'pendule', 'aiguilles', 'minutes'],
		exerciseType: calibrated<ConfigHeure>({ ce2: CONFIG_CE2, cm1: CONFIG_CM1 }, heureType),
		// « Le chiffre qu'elle vient de DÉPASSER » : la petite aiguille est presque toujours
		// entre deux chiffres, et lire le plus proche donne une heure de trop dès la demie.
		// Le comptage de 5 en 5 est ensuite la seule façon de lire les minutes sans les
		// confondre avec le chiffre pointé (la grande sur le 9, ce n'est pas 9 minutes).
		etayage: [
			etayageRedige(
				"Lire l'heure",
				"La petite aiguille donne les heures, la grande donne les minutes, et elle avance de 5 en 5 d'un chiffre au suivant.",
				[
					"Regarde la petite aiguille : l'heure est le chiffre qu'elle vient de dépasser.",
					'Regarde la grande aiguille et compte de 5 en 5 depuis le 12.',
					'La grande sur le 9 : 5, 10, 15, 20, 25, 30, 35, 40, 45. Il est donc 5 h 45.',
				],
			),
			// CM1 (#754) : l'exemple du CE2 tombe sur un chiffre (5 h 45), or aucune minute du
			// CM1 n'est un multiple de 5. L'exemple est posé dès le premier pas ; le dernier
			// pas vise l'erreur de l'heure suivante (7 h 56 lu 8 h 56).
			etayageRedige(
				"Lire l'heure à la minute près",
				"La grande aiguille avance de 5 minutes d'un chiffre au suivant, et d'une minute à chaque petit trait.",
				[
					'Exemple : la petite aiguille a dépassé le 2, et la grande est 4 petits traits après le 7.',
					"Compte de 5 en 5 jusqu'au 7, puis ajoute les petits traits un par un : 35, puis 36, 37, 38, 39. Il est 2 h 39.",
					"Quand la grande aiguille approche du 12, la petite touche presque le chiffre suivant sans l'avoir atteint : si elle touche presque le 8, il est 7 h 56, pas 8 h 56.",
				],
				'cm1',
			),
		],
	},
];
