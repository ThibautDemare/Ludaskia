/* ============================================================
   Grandeurs et mesures — Choisir l'unité qui convient (#754, CE2 et CM1).
   Programme (ce2-maths.md, cm1-maths.md) : choisir l'unité adaptée pour exprimer une
   longueur, une masse ou une contenance. Une leçon QCM `mes-choisir-unite`, calibrée
   par niveau (`calibrated`) : chaque classe a sa liste d'unités (critère 13).
   - CE2 : cm, m, km ; g, kg ; L. 3 propositions.
   - CM1 : mm, cm, m, km ; mg, g, kg, t ; mL, cL, L, hL. 4 propositions.
   Jamais dam, hm, dg, cg ni dL (critère 25), ni en réponse ni en leurre.

   Tirage : la grandeur (CE2 45/40/15 %, CM1 40/35/25 %), puis l'unité, puis l'objet.
   La RÉPONSE est STOCKÉE avec l'objet (une banque par unité), jamais déduite à la volée.
   Les leurres : les autres unités de la même grandeur, moins celles que l'objet rend
   DÉFENDABLES (`exclus` : 1,5 L d'eau se dit aussi 150 cL, d'où cL écarté pour la
   grande bouteille). Un leurre d'une autre grandeur n'est ajouté VOLONTAIREMENT que dans
   une petite part des items (`partIntrus` : 0 % au CE2, 10 % au CM1, avis pédagogique de
   relecture) : il vient surtout quand la grandeur n'offre pas assez de leurres (au CE2, le
   litre est la seule contenance et g, kg les seules masses ; au CM1, le centimètre sans
   millimètre, le litre, le millilitre, le centilitre, l'hectolitre). Le critère 15 est
   tenu par ces items-là.

   Banques : avis du `pedagogue-primaire` du 24/12/2026, objets courants et sans
   ambiguïté. Écartés volontairement (critère 25 et avis) : arbre, stylo, enfant,
   baignoire, éléphant, yaourt, pièce de monnaie ; piscine (m³), biberon, petite
   bouteille d'eau, porte, voiture, vache, cheval.

   Une série (`generateSession`) ne répète pas un objet et mélange au moins deux
   grandeurs (critère 13).
   ============================================================ */
import type { Exercise, ExerciseType } from '../../core/exercise';
import { checkAnswer } from '../../core/exercise';
import { calibrated } from '../../core/level-combinators';
import { choice, rnd, sample } from '../../core/utils';
import type { LessonInput } from '../_shared';
import { etayageRedige, MODE_QCM_POINT } from '../_shared';

type Grandeur = 'longueur' | 'masse' | 'contenance';
type Unite = 'mm' | 'cm' | 'm' | 'km' | 'mg' | 'g' | 'kg' | 't' | 'mL' | 'cL' | 'L' | 'hL';

/* Nom et grandeur de chaque unité. La proposition affichée : « centimètre (cm) ». */
const UNITES: Record<Unite, { nom: string; grandeur: Grandeur; explication: string }> = {
	mm: {
		nom: 'millimètre',
		grandeur: 'longueur',
		explication: "C'est tout petit, plus petit qu'un centimètre : on compte en millimètres.",
	},
	cm: {
		nom: 'centimètre',
		grandeur: 'longueur',
		explication: "C'est plus petit qu'un mètre : on compte en centimètres.",
	},
	m: {
		nom: 'mètre',
		grandeur: 'longueur',
		explication: "C'est grand, mais bien plus petit qu'un kilomètre : on compte en mètres.",
	},
	km: {
		nom: 'kilomètre',
		grandeur: 'longueur',
		explication: "C'est une très grande distance : on compte en kilomètres.",
	},
	mg: {
		nom: 'milligramme',
		grandeur: 'masse',
		explication: "C'est très léger, bien moins qu'un gramme : on compte en milligrammes.",
	},
	g: {
		nom: 'gramme',
		grandeur: 'masse',
		explication: "C'est léger, bien moins qu'un kilogramme : on compte en grammes.",
	},
	kg: {
		nom: 'kilogramme',
		grandeur: 'masse',
		explication: "C'est lourd, plusieurs kilogrammes : on compte en kilogrammes.",
	},
	t: {
		nom: 'tonne',
		grandeur: 'masse',
		explication: "C'est très lourd, des milliers de kilogrammes : on compte en tonnes.",
	},
	mL: {
		nom: 'millilitre',
		grandeur: 'contenance',
		explication: "C'est une très petite contenance : on compte en millilitres.",
	},
	cL: {
		nom: 'centilitre',
		grandeur: 'contenance',
		explication:
			"C'est moins d'un litre, mais bien plus qu'une cuillère : on compte en centilitres.",
	},
	L: {
		nom: 'litre',
		grandeur: 'contenance',
		explication: 'Ça contient un litre ou davantage : on compte en litres.',
	},
	hL: {
		nom: 'hectolitre',
		grandeur: 'contenance',
		explication:
			"C'est une énorme quantité : on compte en hectolitres (1 hectolitre, c'est 100 litres).",
	},
};

const proposition = (u: Unite): string => `${UNITES[u].nom} (${u})`;

/* Un objet de la banque : ce qu'on mesure (la grandeur est dans la phrase) et les
   unités à NE PAS proposer, parce qu'elles seraient défendables pour lui. */
interface Objet {
	quoi: string;
	exclus?: Unite[];
}

const o = (quoi: string, exclus?: Unite[]): Objet => (exclus ? { quoi, exclus } : { quoi });
const liste = (quois: string[], exclus?: Unite[]): Objet[] => quois.map((q) => o(q, exclus));

/* ---------- Banque commune CE2 et CM1 (le CM1 reprend tout) ---------- */

const BANQUE_COMMUNE: Partial<Record<Unite, Objet[]>> = {
	// Ne jamais proposer mm à côté du centimètre (une gomme fait aussi 40 mm).
	cm: liste(
		[
			"la longueur d'une gomme",
			"la longueur d'un trombone",
			"la longueur d'une cuillère à soupe",
			"la longueur d'une fourchette",
			"la longueur d'une brosse à dents",
			"la longueur d'une banane",
			"la longueur d'une carotte",
			"la longueur d'une clé",
			"la longueur d'un doigt",
			"la longueur d'un cahier",
			"la longueur d'un téléphone portable",
			"la longueur d'une paire de ciseaux",
			"la longueur d'un clavier d'ordinateur",
			"la longueur d'une télécommande",
			"la longueur d'une chaussure d'adulte",
			"la largeur d'un cahier",
			"la largeur d'une main d'adulte",
			"la largeur d'une enveloppe",
			"la hauteur d'un verre",
			"la hauteur d'une canette",
			"la hauteur d'une bouteille d'eau",
		],
		['mm'],
	),
	m: [
		o("la longueur d'une salle de classe", ['cm']),
		...liste([
			"la longueur d'un autocar",
			"la longueur d'un terrain de football",
			"la longueur d'un terrain de handball",
			"la longueur d'une piscine olympique",
			"la longueur d'un train",
			"la longueur d'un avion de ligne",
			"la longueur d'une baleine bleue",
			"la longueur d'un grand paquebot",
			"la longueur d'une cour d'école",
			"la hauteur d'un immeuble de dix étages",
			'la hauteur de la tour Eiffel',
			"la hauteur d'un phare",
			"la hauteur d'un clocher d'église",
		]),
	],
	km: liste([
		'la distance entre Paris et Marseille',
		'la distance entre Paris et Lyon',
		'la distance entre Lille et Toulouse',
		'la distance entre la France et le Canada',
		'la distance entre la Terre et la Lune',
		'la longueur de la Loire',
		'la longueur de la Seine',
		'la longueur du tunnel sous la Manche',
		'la longueur du Tour de France',
		'la longueur du tour de la Terre',
		'la distance parcourue en avion de Paris à New York',
		"la distance d'un long trajet en voiture pour aller en vacances",
	]),
	g: liste([
		"la masse d'une lettre dans son enveloppe",
		"la masse d'un œuf",
		"la masse d'une pomme",
		"la masse d'une banane",
		"la masse d'une orange",
		"la masse d'un kiwi",
		"la masse d'une fraise",
		"la masse d'une tablette de chocolat",
		"la masse d'un croissant",
		"la masse d'un morceau de sucre",
		"la masse d'une balle de tennis",
		"la masse d'une balle de ping-pong",
		"la masse d'un téléphone portable",
		"la masse d'un hamster",
		"la masse d'un moineau",
		"la masse d'une feuille de papier",
		"la masse d'une brosse à dents",
	]),
	kg: liste([
		"la masse d'un chat adulte",
		"la masse d'un cartable rempli",
		"la masse d'une pastèque",
		"la masse d'un vélo d'adulte",
		"la masse d'une valise pleine",
		"la masse d'un adulte",
		"la masse d'une machine à laver",
		"la masse d'un réfrigérateur",
		"la masse d'un sac de ciment",
		"la masse d'un mouton",
		"la masse d'un cochon",
		"la masse d'un lion",
		"la masse d'un piano",
		"la masse d'une moto",
	]),
	// Au CM1 : pas de hL pour le tonneau et le chauffe-eau (2 hL se défendent), ni de cL
	// pour la brique de lait et la grande bouteille (150 cL se défend). Au CE2, ces unités
	// n'existent pas : l'exclusion n'y change rien.
	// Rejet écrit (relecture des tests, décembre 2026) : le mL reste un leurre pour la
	// brique de lait. Son étiquette porte « 1 L » ; 1 000 mL ne se dit pas, le millilitre
	// n'y est pas défendable.
	L: [
		...liste([
			"la contenance d'un seau",
			"la contenance d'un arrosoir",
			"la contenance du réservoir d'essence d'une voiture",
			"la contenance d'un jerrican",
			"la contenance d'un sac à dos de randonnée",
			"la contenance d'une glacière",
			"la contenance d'un lavabo",
		]),
		// 100 L = 1 hL : l'hectolitre se défendrait pour ces deux grands contenants.
		...liste(
			["la contenance d'un grand sac-poubelle", "la contenance d'une grande marmite de cantine"],
			['hL'],
		),
		...liste(["la contenance d'un tonneau", "la contenance d'un chauffe-eau"], ['hL']),
		...liste(
			["la contenance d'une brique de lait", "la contenance d'une grande bouteille d'eau"],
			['cL'],
		),
	],
};

/* ---------- Ajouts CM1 ---------- */

const AJOUTS_CM1: Partial<Record<Unite, Objet[]>> = {
	mm: liste([
		"la longueur d'une fourmi noire",
		"la longueur d'une coccinelle",
		"la longueur d'un grain de riz",
		"la longueur d'un pou",
		"la longueur d'une puce",
		"la longueur d'un pépin de pomme",
		"la largeur d'une lentille verte",
		"l'épaisseur d'une vitre",
		"l'épaisseur d'une clé",
		"l'épaisseur d'une règle en plastique",
	]),
	mg: liste([
		"la masse d'une fourmi",
		"la masse d'un moustique",
		"la masse d'une mouche",
		"la masse d'un grain de riz",
		"la masse d'une graine de sésame",
		"la masse d'un pépin de pomme",
		"la masse d'une coccinelle",
		"la masse d'une abeille",
	]),
	// Pas de kg pour les objets de quelques tonnes (13 000 kg se défend pour un autocar).
	t: [
		...liste([
			"la masse d'une baleine bleue",
			"la masse d'une locomotive",
			"la masse d'un avion de ligne",
			'la masse de la tour Eiffel',
			"la masse d'un grand paquebot",
			"la masse d'une fusée au décollage",
		]),
		...liste(
			[
				"la masse d'un camion chargé",
				"la masse d'un wagon chargé",
				"la masse d'un autocar",
				"la masse d'une grosse pelleteuse",
			],
			['kg'],
		),
	],
	mL: liste(
		[
			"la contenance d'une cuillère à café",
			"la contenance d'une cuillère à soupe",
			"la contenance d'une pipette de sirop",
			"la contenance d'un flacon de gouttes pour le nez",
			"la contenance d'un flacon de gouttes pour les yeux",
			"la contenance d'un petit flacon de parfum",
			"la contenance d'un tube de dentifrice",
		],
		['cL'],
	),
	cL: liste(
		[
			"la contenance d'un verre",
			"la contenance d'une canette",
			"la contenance d'un bol",
			"la contenance d'une tasse",
			"la contenance d'un gobelet",
			"la contenance d'une brique de jus individuelle",
			"la contenance d'une louche",
			"la contenance d'un ramequin",
		],
		['mL'],
	),
	hL: liste(
		[
			"la contenance d'une grande cuve de vigneron",
			"la contenance d'une cuve de brasserie",
			"la contenance d'une cuve de laiterie",
			"la contenance d'un camion-citerne qui transporte du lait",
			"la contenance d'un camion-citerne qui transporte de l'essence",
			"la contenance de la citerne à eau d'un agriculteur",
		],
		['L'],
	),
};

/* ---------- Calibrage par niveau ---------- */

interface Config {
	unites: Unite[]; // unités de la classe (réponses ET leurres)
	poids: Record<Grandeur, number>; // tirage de la grandeur, en %
	nbChoix: number; // propositions affichées
	partIntrus: number; // % d'items à leurre d'une autre grandeur ajouté sans y être forcé
	banque: Partial<Record<Unite, Objet[]>>;
}

const CONFIG_CE2: Config = {
	unites: ['cm', 'm', 'km', 'g', 'kg', 'L'],
	poids: { longueur: 45, masse: 40, contenance: 15 },
	nbChoix: 3,
	partIntrus: 0,
	banque: BANQUE_COMMUNE,
};

const UNITES_CM1: Unite[] = ['mm', 'cm', 'm', 'km', 'mg', 'g', 'kg', 't', 'mL', 'cL', 'L', 'hL'];

/* Le CM1 reprend toute la banque commune et y ajoute la sienne. */
function banqueCm1(): Partial<Record<Unite, Objet[]>> {
	const out: Partial<Record<Unite, Objet[]>> = {};
	for (const u of UNITES_CM1) out[u] = [...(BANQUE_COMMUNE[u] ?? []), ...(AJOUTS_CM1[u] ?? [])];
	return out;
}

const CONFIG_CM1: Config = {
	unites: UNITES_CM1,
	poids: { longueur: 40, masse: 35, contenance: 25 },
	nbChoix: 4,
	partIntrus: 10,
	banque: banqueCm1(),
};

const GRANDEURS: Grandeur[] = ['longueur', 'masse', 'contenance'];

/* ---------- Tirage ---------- */

function tirerGrandeur(config: Config, sauf?: Grandeur): Grandeur {
	const candidates = GRANDEURS.filter((g) => g !== sauf);
	const total = candidates.reduce((s, g) => s + config.poids[g], 0);
	let r = rnd(1, total);
	for (const g of candidates) {
		if (r <= config.poids[g]) return g;
		r -= config.poids[g];
	}
	return candidates[candidates.length - 1];
}

function unitesDe(config: Config, g: Grandeur): Unite[] {
	return config.unites.filter((u) => UNITES[u].grandeur === g);
}

/* Leurres : d'abord la même grandeur (moins la réponse et les unités défendables pour
   l'objet), puis, s'il en manque ou dans `partIntrus` % des cas, une autre grandeur. */
function leurres(config: Config, reponse: Unite, objet: Objet): Unite[] {
	const g = UNITES[reponse].grandeur;
	const exclus = new Set<Unite>([reponse, ...(objet.exclus ?? [])]);
	const memes = unitesDe(config, g).filter((u) => !exclus.has(u));
	const autres = config.unites.filter((u) => UNITES[u].grandeur !== g);
	const n = config.nbChoix - 1;
	const nbMemes =
		memes.length >= n && rnd(1, 100) > config.partIntrus ? n : Math.min(memes.length, n - 1);
	return [...sample(memes, nbMemes), ...sample(autres, n - nbMemes)];
}

function exercice(config: Config, reponse: Unite, objet: Objet): Exercise {
	const choix = [reponse, ...leurres(config, reponse, objet)];
	return {
		type: 'qcm',
		question: `Quelle unité choisis-tu pour mesurer ${objet.quoi} ?`,
		answer: proposition(reponse),
		choices: sample(choix, choix.length).map(proposition),
		explication: UNITES[reponse].explication,
	};
}

function objetsDe(config: Config, u: Unite): Objet[] {
	return config.banque[u] ?? [];
}

/* Une unité de la grandeur, puis un objet de cette unité pas encore vu (s'il en reste). */
function tirerDans(config: Config, g: Grandeur, vus: Set<string>): [Unite, Objet] {
	const unites = unitesDe(config, g).filter((u) => objetsDe(config, u).length > 0);
	const u = choice(unites);
	const neufs = objetsDe(config, u).filter((ob) => !vus.has(ob.quoi));
	const ob = choice(neufs.length > 0 ? neufs : objetsDe(config, u));
	return [u, ob];
}

function choisirUniteType(config: Config): ExerciseType {
	return {
		modes: [MODE_QCM_POINT],
		consigne: "Choisis l'unité qui convient.",
		generate(): Exercise {
			const [u, ob] = tirerDans(config, tirerGrandeur(config), new Set());
			return exercice(config, u, ob);
		},
		generateSession(count: number): Exercise[] {
			const grandeurs = Array.from({ length: count }, () => tirerGrandeur(config));
			// Au moins deux grandeurs par série (critère 13).
			if (count >= 2 && grandeurs.every((g) => g === grandeurs[0]))
				grandeurs[count - 1] = tirerGrandeur(config, grandeurs[0]);
			const vus = new Set<string>();
			return grandeurs.map((g) => {
				const [u, ob] = tirerDans(config, g, vus);
				vus.add(ob.quoi);
				return exercice(config, u, ob);
			});
		},
		check: checkAnswer,
	};
}

/* ---------- Catalogue ---------- */

export const CHOISIR_UNITE_LESSONS: LessonInput[] = [
	{
		id: 'mes-choisir-unite',
		label: "Je choisis l'unité qui convient",
		motsCles: ['unité', 'longueur', 'masse', 'contenance', 'mesurer'],
		exerciseType: calibrated<Config>({ ce2: CONFIG_CE2, cm1: CONFIG_CM1 }, choisirUniteType),
		// Le premier pas fait trouver la grandeur, parce que c'est l'erreur la plus grosse
		// (le kilogramme pour une longueur) ; l'exemple est nommé dès ce premier pas. Les
		// objets des exemples ne sont pas dans la banque : le panneau ne souffle aucun item.
		// Les unités y sont écrites en toutes lettres, pour la lecture à voix haute.
		etayage: [
			etayageRedige(
				"Choisir l'unité",
				"Chaque unité mesure une seule grandeur : la longueur, la masse ou la contenance. Ensuite, choisis une unité adaptée à la taille de l'objet.",
				[
					"Exemple : la longueur d'un crayon de couleur. Tu mesures une longueur : ce sera le centimètre, le mètre ou le kilomètre.",
					"Un crayon est petit : il mesure bien moins qu'un mètre.",
					'Le centimètre convient : un crayon mesure une quinzaine de centimètres.',
				],
				'ce2',
			),
			etayageRedige(
				"Choisir l'unité",
				"Chaque unité mesure une seule grandeur : la longueur, la masse ou la contenance. Ensuite, choisis une unité adaptée à la taille de l'objet.",
				[
					"Exemple : la masse d'un camion de pompiers. Tu mesures une masse : ce sera le milligramme, le gramme, le kilogramme ou la tonne.",
					'Un camion de pompiers est très lourd : il pèse des milliers de kilogrammes.',
					'La tonne convient : il pèse une quinzaine de tonnes.',
				],
				'cm1',
			),
		],
	},
];
