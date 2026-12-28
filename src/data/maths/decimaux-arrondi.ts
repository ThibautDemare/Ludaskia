/* ============================================================
   Partie entière et arrondi à l'entier d'un décimal (#756, CM1).
   Rubrique « Nombres décimaux », Numération. Module PUR (aucun DOM, aucun effet de bord
   à l'import).

   Une seule demande par item (arbitrage 2) : la PARTIE ENTIÈRE (ce qui est écrit avant la
   virgule) ou l'ARRONDI À L'ENTIER LE PLUS PROCHE, moitié/moitié. Jamais d'arrondi au
   dixième, à la dizaine ni à la centaine (crit. 19) : toute question d'arrondi dit
   « entier », toute réponse est un entier.

   Domaine (crit. 7, 16) : partie entière de 0 à 99 ; un chiffre après la virgule (dixième
   de 1 à 9) ou deux (centième non nul, sauf x,50 qui est le « pile au milieu » écrit à
   deux chiffres). Convention des ,5 : on choisit l'entier le plus grand (4,5 → 5), portée
   par l'étayage (crit. 8).

   Série (crit. 6, arbitrages 1 et 2) : une moitié de dixièmes ≥ 5 (`nbDixiemesAuMoins5`),
   et dans chaque moitié, les deux demandes. Côté ≥ 5, environ un item sur cinq est pile
   au milieu (x,5 ou x,50). Côté < 5, au moins un dixième 0 (12,08) et des pièges
   « en deux temps » demandés à l'arrondi (4,45 → 4 : qui arrondit 4,45 à 4,5 puis à 5
   se trompe).

   Mauvaises réponses du QCM (crit. 9) : la partie entière, la partie entière + 1 et la
   partie décimale lue comme un entier (12,08 → 8) ; une valeur égale à la bonne réponse
   disparaît, sans remplissage — d'où 2 ou 3 choix.
   ============================================================ */
import type { Exercise, ExerciseMode, ExerciseType, ModeOption } from '../../core/exercise';
import { checkNumerique } from '../../core/check-helpers';
import type { LessonInput } from '../_shared';
import { etayageRedige, MODE_QCM_POINT } from '../_shared';
import { randFloat, rnd, sample } from '../../core/utils';

/* ---------- Le nombre ---------- */

/** Un décimal de la leçon : sa valeur en centièmes et le nombre de chiffres ÉCRITS après la
 *  virgule (1208/2 → « 12,08 » ; 1250/2 → « 12,50 » ; 450/1 → « 4,5 »). */
export interface DecimalArrondi {
	centiemes: number;
	decimales: 1 | 2;
}

export type DemandeArrondi = 'partieEntiere' | 'arrondi';

/** Écriture du nombre telle que l'énoncé la montre, zéro final compris (« 12,50 »). */
export function ecritureArrondi(d: DecimalArrondi): string {
	const ent = Math.floor(d.centiemes / 100);
	const dec = d.centiemes % 100;
	return d.decimales === 1 ? `${ent},${Math.floor(dec / 10)}` : `${ent},${pad2(dec)}`;
}

const pad2 = (n: number): string => String(n).padStart(2, '0');

export const partieEntiere = (d: DecimalArrondi): number => Math.floor(d.centiemes / 100);

export const chiffreDixiemes = (d: DecimalArrondi): number => Math.floor((d.centiemes % 100) / 10);

/** Arrondi à l'entier le plus proche, convention des ,5 comprise (4,5 → 5). */
export const arrondiEntier = (d: DecimalArrondi): number =>
	partieEntiere(d) + (chiffreDixiemes(d) >= 5 ? 1 : 0);

/** Partie décimale lue comme un entier, telle qu'écrite : 12,08 → 8 ; 12,50 → 50 ; 4,5 → 5. */
const decimaleCommeEntier = (d: DecimalArrondi): number =>
	d.decimales === 1 ? Math.floor((d.centiemes % 100) / 10) : d.centiemes % 100;

const reponseDe = (d: DecimalArrondi, demande: DemandeArrondi): number =>
	demande === 'arrondi' ? arrondiEntier(d) : partieEntiere(d);

/** Mauvaises réponses nommées (crit. 9) : la partie entière, la partie entière + 1, la
 *  partie décimale lue comme un entier ; sans la bonne réponse, sans doublon. */
export function distracteursArrondi(d: DecimalArrondi, demande: DemandeArrondi): string[] {
	const bonne = reponseDe(d, demande);
	const pe = partieEntiere(d);
	const candidats = [pe, pe + 1, decimaleCommeEntier(d)].filter((v) => v !== bonne);
	return [...new Set(candidats)].map(String);
}

/* ---------- Tirage ---------- */

/* Exemples de l'étayage : jamais posés (#490, « jamais la réponse de la question posée »). */
const EXEMPLES_ETAYAGE = new Set(['6,38', '6,5', '6,50']);

/** Familles de nombres. ≥ 5 : `milieu` (x,5 ou x,50), `haut` (autre dixième de 5 à 9).
 *  < 5 : `dixiemeZero` (x,0c), `piege` (x,45 à x,49, demandé à l'arrondi), `bas`. */
type Famille = 'milieu' | 'haut' | 'dixiemeZero' | 'piege' | 'bas';

function brouillon(famille: Famille): DecimalArrondi {
	const ent = rnd(0, 99);
	const deux = randFloat() < 0.5;
	switch (famille) {
		case 'milieu':
			return { centiemes: ent * 100 + 50, decimales: deux ? 2 : 1 };
		case 'haut':
			return deux
				? { centiemes: ent * 100 + rnd(5, 9) * 10 + rnd(1, 9), decimales: 2 }
				: { centiemes: ent * 100 + rnd(6, 9) * 10, decimales: 1 };
		case 'dixiemeZero':
			return { centiemes: ent * 100 + rnd(1, 9), decimales: 2 };
		case 'piege':
			return { centiemes: ent * 100 + 40 + rnd(5, 9), decimales: 2 };
		case 'bas':
			return deux
				? { centiemes: ent * 100 + rnd(1, 4) * 10 + rnd(1, 9), decimales: 2 }
				: { centiemes: ent * 100 + rnd(1, 4) * 10, decimales: 1 };
	}
}

/** Un nombre de la famille, hors exemples de l'étayage et hors VALEURS déjà prises dans la
 *  série (12,5 et 12,50 ne se suivent pas : c'est le même nombre). */
function tirerNombre(famille: Famille, pris: Set<number>): DecimalArrondi {
	let d = brouillon(famille);
	for (let essai = 0; essai < 100; essai++) {
		if (!pris.has(d.centiemes) && !EXEMPLES_ETAYAGE.has(ecritureArrondi(d))) break;
		d = brouillon(famille);
	}
	pris.add(d.centiemes);
	return d;
}

/** Nombre d'items à dixième ≥ 5 dans une série de `n` : la moitié, arrondie (arbitrage 1 :
 *  4 sur 8, 2 sur 3). */
export const nbDixiemesAuMoins5 = (n: number): number => Math.round(n / 2);

/** Nombre d'items pile au milieu : un sur cinq en moyenne, au moins un dès qu'il y a un
 *  dixième ≥ 5 (arbitrage 2), jamais plus que les dixièmes ≥ 5. */
function nbMilieux(n: number, k5: number): number {
	const base = Math.floor(n / 5) + (randFloat() < n / 5 - Math.floor(n / 5) ? 1 : 0);
	return Math.min(k5, Math.max(1, base));
}

export interface FaitArrondi {
	nombre: DecimalArrondi;
	demande: DemandeArrondi;
}

/** Série de `n` faits aux nombres distincts, dans un ordre mélangé (voir l'en-tête). */
export function tirerSerieArrondi(n: number): FaitArrondi[] {
	const k5 = nbDixiemesAuMoins5(n);
	const kb = n - k5;
	const pris = new Set<number>();
	const faits: FaitArrondi[] = [];
	// Dixièmes ≥ 5 : l'arrondi d'abord (c'est là que les deux demandes divergent).
	const milieux = nbMilieux(n, k5);
	for (let i = 0; i < k5; i++) {
		const demande: DemandeArrondi = i % 2 === 0 ? 'arrondi' : 'partieEntiere';
		faits.push({ nombre: tirerNombre(i < milieux ? 'milieu' : 'haut', pris), demande });
	}
	// Dixièmes < 5 : la partie entière d'abord, pour équilibrer les demandes sur la série.
	for (let i = 0; i < kb; i++) {
		const demande: DemandeArrondi = i % 2 === 0 ? 'partieEntiere' : 'arrondi';
		const famille: Famille =
			i === 0 ? 'dixiemeZero' : demande === 'arrondi' && randFloat() < 0.5 ? 'piege' : 'bas';
		faits.push({ nombre: tirerNombre(famille, pris), demande });
	}
	return sample(faits, faits.length);
}

/** Un fait tiré seul (sprint, révision) : mêmes proportions en espérance que la série. */
function tirerFaitSeul(): FaitArrondi {
	const demande: DemandeArrondi = randFloat() < 0.5 ? 'arrondi' : 'partieEntiere';
	const pris = new Set<number>();
	if (randFloat() < 0.5) {
		return { nombre: tirerNombre(randFloat() < 0.4 ? 'milieu' : 'haut', pris), demande };
	}
	const r = randFloat();
	const famille: Famille =
		r < 1 / 3 ? 'dixiemeZero' : demande === 'arrondi' && r < 2 / 3 ? 'piege' : 'bas';
	return { nombre: tirerNombre(famille, pris), demande };
}

/* ---------- Exercice ---------- */

/* Justification affichée après un QCM : le nombre écrit avant la virgule, ou les deux
   entiers qui l'encadrent et le chiffre des dixièmes qui tranche. */
function explicationArrondi({ nombre, demande }: FaitArrondi): string {
	const e = ecritureArrondi(nombre);
	const pe = partieEntiere(nombre);
	if (demande === 'partieEntiere')
		return `La partie entière est le nombre écrit avant la virgule : dans ${e}, c'est ${pe}.`;
	// Le seuil est DIT (avis pedagogue-primaire) : « moins de 5 » ou « 5 ou plus ». Un x,5
	// garde « juste au milieu » et dit aussi son seuil.
	const dix = chiffreDixiemes(nombre);
	const seuil = dix >= 5 ? '5 ou plus' : 'moins de 5';
	if (nombre.centiemes % 100 === 50)
		return `${e} est juste au milieu entre ${pe} et ${pe + 1}. Le chiffre des dixièmes est ${dix} (${seuil}) : on choisit le plus grand, ${pe + 1}.`;
	return `${e} est entre ${pe} et ${pe + 1}. Le chiffre des dixièmes est ${dix} (${seuil}) : l'arrondi est ${arrondiEntier(nombre)}.`;
}

/** La question, posée sur le nombre, qui nomme la demande (« partie entière » ou
 *  « arrondi […] entier »). Sert au QCM et au texte lu de la saisie. */
function questionArrondi({ nombre, demande }: FaitArrondi): string {
	const e = ecritureArrondi(nombre);
	return demande === 'partieEntiere'
		? `Quelle est la partie entière de ${e} ?`
		: `Quel est l'arrondi de ${e} à l'entier le plus proche ?`;
}

export function exerciceArrondi(fait: FaitArrondi, mode?: ExerciseMode): Exercise {
	const { nombre, demande } = fait;
	const answer = String(reponseDe(nombre, demande));
	if (mode === 'qcm') {
		const choix = [answer, ...distracteursArrondi(nombre, demande)];
		return {
			type: 'qcm',
			question: questionArrondi(fait),
			answer,
			choices: sample(choix, choix.length),
			explication: explicationArrondi(fait),
		};
	}
	const e = ecritureArrondi(nombre);
	// Espace INSÉCABLE avant le deux-points (\u00a0) : sur la fiche imprimée, une espace
	// ordinaire laisse passer le « : » seul en tête de ligne, devant le champ.
	return {
		type: 'text',
		question:
			demande === 'partieEntiere'
				? `La partie entière de ${e}\u00a0: @`
				: `${e} arrondi à l'entier le plus proche\u00a0: @`,
		answer,
		parle: questionArrondi(fait),
	};
}

const MODES: ModeOption[] = [
	{
		id: 'saisie',
		label: "J'écris la réponse",
		hint: 'au clavier',
		icon: 'keyboard',
		recommended: true,
	},
	{ ...MODE_QCM_POINT, recommended: false },
];

function arrondiType(): ExerciseType {
	return {
		modes: MODES,
		// « Donne » et non « Écris » : la réponse est un choix en QCM autant qu'un nombre écrit
		// (rejet écrit de la règle générale dans conventions-redaction.md).
		consigne: "Donne la partie entière du nombre, ou son arrondi à l'entier le plus proche.",
		generate: (opts) => exerciceArrondi(tirerFaitSeul(), opts?.mode),
		generateSession: (count, opts) =>
			tirerSerieArrondi(count).map((f) => exerciceArrondi(f, opts?.mode)),
		// Réponse toujours entière, en saisie comme en QCM : « 12,0 » et « 12.0 » valent 12.
		check: checkNumerique,
	};
}

/* ---------- Catalogue ---------- */
export const DECIMAUX_ARRONDI_LESSONS: LessonInput[] = [
	{
		id: 'num-dec-arrondi',
		label: "La partie entière et l'arrondi",
		motsCles: ['arrondir', 'arrondi', 'partie entière', 'entier le plus proche', 'virgule'],
		exerciseType: arrondiType(),
		// Texte du pédagogue (arbitrage 3), repris tel quel. Exemples (6,38 et 6,5) jamais posés.
		etayage: [
			etayageRedige(
				"La partie entière et l'arrondi",
				"Arrondir à l'entier, c'est choisir l'entier le plus proche. Quand le nombre est juste au milieu, comme 6,5, on choisit le plus grand : 7.",
				[
					"La partie entière est le nombre écrit avant la virgule : dans 6,38, c'est 6.",
					"6,38 est entre 6 et 7 : l'arrondi est l'un de ces deux entiers.",
					"Regarde le chiffre des dixièmes. De 0 à 4, on garde 6. De 5 à 9, on prend 7. Ici c'est 3 : l'arrondi est 6.",
				],
			),
		],
	},
];
