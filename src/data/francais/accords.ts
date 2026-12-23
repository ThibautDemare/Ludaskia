/* ============================================================
   Orthographe grammaticale — accords en nombre et en genre (#109).
   ------------------------------------------------------------
   Exercices de TRANSFORMATION (« Mets au pluriel : grand → @ »,
   « Mets au féminin : grand → @ »). La bonne réponse est la forme
   STOCKÉE (jamais une règle déduite) : on couvre ainsi aussi bien les
   transformations régulières (chat → chats, grand → grande) que les
   irrégulières (cheval → chevaux, beau → belle, œil → yeux).

   Deux leçons distinctes (avis pédagogique : ne jamais mélanger règle et
   exception tant que le régulier n'est pas stabilisé) :
   - « Pluriel et féminin — réguliers »   (+ s, + e)
   - « Pluriel et féminin — irréguliers » (-aux, -eaux, féminins spéciaux…)

   Réutilise le moteur deux-modes saisie/QCM de la conjugaison : les
   distracteurs du QCM sont de VRAIES formes (jamais une faute affichée,
   cf. risque d'ancrage). Repli QCM automatique pour les formes longues.

   Les deux leçons CE2 piochent AUSSI les mots de la banque du profil qui ont
   des formes renseignées (listes du parent, #109 ; remplies depuis le
   dictionnaire, #794), triés TRANSFORMATION par transformation pour ne pas
   mélanger règle et exception (`estTransfoReguliere`) :
   - les régulières (+ s, + e) vont aux réguliers, tirées comme les natives ;
   - les autres vont aux irréguliers, en SÉRIE seulement (`generateSession`),
     au plus 40 % des questions, pour garder le taux de réussite.
   ============================================================ */
import type { Exercise, ExerciseType, ModeOption, GenerateOpts } from '../../core/exercise';
import { checkAnswer } from '../../core/exercise';
import { choice, sample } from '../../core/utils';
import type { FormesAccord } from '../../core/orthographe/types';
import { loadOrtho } from '../../core/orthographe/store';
import { etayageRedige, MODE_QCM_CHECK } from '../_shared';
import type { LessonInput } from '../_shared';

export interface AccordLessonDef extends LessonInput {
	rubrique: string;
}

/* Mots variables réguliers : adjectifs (féminin + e, pluriel + s) et noms
   (pluriel + s, parfois féminin). */
const ACCORDS_REGULIERS: FormesAccord[] = [
	// Adjectifs réguliers (4 formes).
	{ mascSing: 'grand', femSing: 'grande', mascPlur: 'grands', femPlur: 'grandes' },
	{ mascSing: 'petit', femSing: 'petite', mascPlur: 'petits', femPlur: 'petites' },
	{ mascSing: 'vert', femSing: 'verte', mascPlur: 'verts', femPlur: 'vertes' },
	{ mascSing: 'joli', femSing: 'jolie', mascPlur: 'jolis', femPlur: 'jolies' },
	{ mascSing: 'fort', femSing: 'forte', mascPlur: 'forts', femPlur: 'fortes' },
	{ mascSing: 'lent', femSing: 'lente', mascPlur: 'lents', femPlur: 'lentes' },
	{ mascSing: 'bleu', femSing: 'bleue', mascPlur: 'bleus', femPlur: 'bleues' },
	{ mascSing: 'noir', femSing: 'noire', mascPlur: 'noirs', femPlur: 'noires' },
	// Ajouts #285 (variété) : adjectifs PARFAITEMENT réguliers (féminin + e, pluriel + s).
	{ mascSing: 'rond', femSing: 'ronde', mascPlur: 'ronds', femPlur: 'rondes' },
	{ mascSing: 'plat', femSing: 'plate', mascPlur: 'plats', femPlur: 'plates' },
	{ mascSing: 'dur', femSing: 'dure', mascPlur: 'durs', femPlur: 'dures' },
	{ mascSing: 'lourd', femSing: 'lourde', mascPlur: 'lourds', femPlur: 'lourdes' },
	{ mascSing: 'froid', femSing: 'froide', mascPlur: 'froids', femPlur: 'froides' },
	{ mascSing: 'haut', femSing: 'haute', mascPlur: 'hauts', femPlur: 'hautes' },
	// Noms réguliers avec masculin/féminin.
	{ mascSing: 'ami', femSing: 'amie', mascPlur: 'amis', femPlur: 'amies' },
	{ mascSing: 'voisin', femSing: 'voisine', mascPlur: 'voisins', femPlur: 'voisines' },
	{ mascSing: 'marchand', femSing: 'marchande', mascPlur: 'marchands', femPlur: 'marchandes' },
	{ mascSing: 'client', femSing: 'cliente', mascPlur: 'clients', femPlur: 'clientes' },
	// Noms réguliers, pluriel seul (+ s).
	{ mascSing: 'chien', mascPlur: 'chiens' },
	{ mascSing: 'fleur', mascPlur: 'fleurs' },
	{ mascSing: 'maison', mascPlur: 'maisons' },
];

/* Mots variables CM1 (#243) : adjectifs à terminaisons plus subtiles (-er/-ère,
   -f/-ve, -et/-ète sans doublement, -eur/-euse & -teur/-trice, -al/-aux) et
   quelques noms à pluriel -aux (avec l'exception « festival/festivals » pour le
   piège). Banque plus exigeante que le CE2 ; elle NE MIXE PAS les mots fléchis du
   profil (réservés aux deux leçons CE2). Aucun mot déjà présent en CE2. */
const ACCORDS_CM1: FormesAccord[] = [
	// Adjectifs -er / -ère.
	{ mascSing: 'léger', femSing: 'légère', mascPlur: 'légers', femPlur: 'légères' },
	{ mascSing: 'premier', femSing: 'première', mascPlur: 'premiers', femPlur: 'premières' },
	{ mascSing: 'dernier', femSing: 'dernière', mascPlur: 'derniers', femPlur: 'dernières' },
	{ mascSing: 'entier', femSing: 'entière', mascPlur: 'entiers', femPlur: 'entières' },
	{ mascSing: 'fier', femSing: 'fière', mascPlur: 'fiers', femPlur: 'fières' },
	{ mascSing: 'étranger', femSing: 'étrangère', mascPlur: 'étrangers', femPlur: 'étrangères' },
	{ mascSing: 'régulier', femSing: 'régulière', mascPlur: 'réguliers', femPlur: 'régulières' },
	// Adjectifs -f / -ve.
	{ mascSing: 'actif', femSing: 'active', mascPlur: 'actifs', femPlur: 'actives' },
	{ mascSing: 'vif', femSing: 'vive', mascPlur: 'vifs', femPlur: 'vives' },
	{ mascSing: 'neuf', femSing: 'neuve', mascPlur: 'neufs', femPlur: 'neuves' },
	{ mascSing: 'bref', femSing: 'brève', mascPlur: 'brefs', femPlur: 'brèves' },
	{ mascSing: 'positif', femSing: 'positive', mascPlur: 'positifs', femPlur: 'positives' },
	{ mascSing: 'négatif', femSing: 'négative', mascPlur: 'négatifs', femPlur: 'négatives' },
	{ mascSing: 'attentif', femSing: 'attentive', mascPlur: 'attentifs', femPlur: 'attentives' },
	// Adjectifs -et / -ète (exceptions sans doublement du t).
	{ mascSing: 'secret', femSing: 'secrète', mascPlur: 'secrets', femPlur: 'secrètes' },
	{ mascSing: 'discret', femSing: 'discrète', mascPlur: 'discrets', femPlur: 'discrètes' },
	{ mascSing: 'inquiet', femSing: 'inquiète', mascPlur: 'inquiets', femPlur: 'inquiètes' },
	{ mascSing: 'complet', femSing: 'complète', mascPlur: 'complets', femPlur: 'complètes' },
	{ mascSing: 'incomplet', femSing: 'incomplète', mascPlur: 'incomplets', femPlur: 'incomplètes' },
	// Adjectifs -eur / -euse & -teur / -trice.
	{ mascSing: 'joueur', femSing: 'joueuse', mascPlur: 'joueurs', femPlur: 'joueuses' },
	{ mascSing: 'menteur', femSing: 'menteuse', mascPlur: 'menteurs', femPlur: 'menteuses' },
	{ mascSing: 'trompeur', femSing: 'trompeuse', mascPlur: 'trompeurs', femPlur: 'trompeuses' },
	{ mascSing: 'directeur', femSing: 'directrice', mascPlur: 'directeurs', femPlur: 'directrices' },
	{ mascSing: 'lecteur', femSing: 'lectrice', mascPlur: 'lecteurs', femPlur: 'lectrices' },
	{ mascSing: 'acteur', femSing: 'actrice', mascPlur: 'acteurs', femPlur: 'actrices' },
	// Adjectifs -al / -aux.
	{ mascSing: 'national', femSing: 'nationale', mascPlur: 'nationaux', femPlur: 'nationales' },
	{ mascSing: 'local', femSing: 'locale', mascPlur: 'locaux', femPlur: 'locales' },
	{ mascSing: 'spécial', femSing: 'spéciale', mascPlur: 'spéciaux', femPlur: 'spéciales' },
	{ mascSing: 'principal', femSing: 'principale', mascPlur: 'principaux', femPlur: 'principales' },
	{ mascSing: 'royal', femSing: 'royale', mascPlur: 'royaux', femPlur: 'royales' },
	{ mascSing: 'amical', femSing: 'amicale', mascPlur: 'amicaux', femPlur: 'amicales' },
	{ mascSing: 'légal', femSing: 'légale', mascPlur: 'légaux', femPlur: 'légales' },
	// Noms à pluriel -aux (pluriel seul).
	{ mascSing: 'général', mascPlur: 'généraux' },
	{ mascSing: 'végétal', mascPlur: 'végétaux' },
	{ mascSing: 'minéral', mascPlur: 'minéraux' },
	{ mascSing: 'canal', mascPlur: 'canaux' },
	// Exception : pluriel régulier en -s malgré la finale -al (le piège).
	{ mascSing: 'festival', mascPlur: 'festivals' },
];

/* Mots variables irréguliers : pluriels en -aux/-eaux/-eux, féminins spéciaux. */
const ACCORDS_IRREGULIERS: FormesAccord[] = [
	// Pluriels en -aux.
	{ mascSing: 'cheval', mascPlur: 'chevaux' },
	{ mascSing: 'animal', mascPlur: 'animaux' },
	{ mascSing: 'journal', mascPlur: 'journaux' },
	{ mascSing: 'hôpital', mascPlur: 'hôpitaux' },
	{ mascSing: 'bocal', mascPlur: 'bocaux' },
	// Pluriels en -eaux.
	{ mascSing: 'bateau', mascPlur: 'bateaux' },
	{ mascSing: 'gâteau', mascPlur: 'gâteaux' },
	{ mascSing: 'château', mascPlur: 'châteaux' },
	{ mascSing: 'oiseau', mascPlur: 'oiseaux' },
	{ mascSing: 'chapeau', mascPlur: 'chapeaux' },
	// Pluriels en -eux.
	{ mascSing: 'jeu', mascPlur: 'jeux' },
	{ mascSing: 'cheveu', mascPlur: 'cheveux' },
	// Pluriel très irrégulier.
	{ mascSing: 'œil', mascPlur: 'yeux' },
	// Adjectifs à féminin/pluriel irréguliers (4 formes).
	{ mascSing: 'beau', femSing: 'belle', mascPlur: 'beaux', femPlur: 'belles' },
	{ mascSing: 'nouveau', femSing: 'nouvelle', mascPlur: 'nouveaux', femPlur: 'nouvelles' },
	{ mascSing: 'doux', femSing: 'douce', mascPlur: 'doux', femPlur: 'douces' },
	{ mascSing: 'long', femSing: 'longue', mascPlur: 'longs', femPlur: 'longues' },
	{ mascSing: 'gros', femSing: 'grosse', mascPlur: 'gros', femPlur: 'grosses' },
	{ mascSing: 'heureux', femSing: 'heureuse', mascPlur: 'heureux', femPlur: 'heureuses' },
	// Adjectif long → exerce le repli QCM (forme cible > seuil).
	{
		mascSing: 'merveilleux',
		femSing: 'merveilleuse',
		mascPlur: 'merveilleux',
		femPlur: 'merveilleuses',
	},
	// Ajouts #285 (variété) : adjectifs à féminin/pluriel irréguliers, sans risque.
	{ mascSing: 'blanc', femSing: 'blanche', mascPlur: 'blancs', femPlur: 'blanches' },
	{ mascSing: 'frais', femSing: 'fraîche', mascPlur: 'frais', femPlur: 'fraîches' },
	{ mascSing: 'vieux', femSing: 'vieille', mascPlur: 'vieux', femPlur: 'vieilles' },
	{ mascSing: 'épais', femSing: 'épaisse', mascPlur: 'épais', femPlur: 'épaisses' },
	// (« gris » retiré : une fois les transformations triviales filtrées, il ne
	//  produirait que des transformations régulières — rien d'irrégulier à montrer.)
	// Noms à pluriel irrégulier supplémentaires (-eaux, -aux).
	{ mascSing: 'cadeau', mascPlur: 'cadeaux' },
	{ mascSing: 'manteau', mascPlur: 'manteaux' },
	{ mascSing: 'tableau', mascPlur: 'tableaux' },
	{ mascSing: 'métal', mascPlur: 'métaux' },
];

/* Nature d'une transformation : la marque que la consigne demande. */
export type NatureTransfo = 'pluriel' | 'feminin';

/* Une transformation possible : consigne + forme de départ → forme cible. */
export interface Transfo {
	nature: NatureTransfo;
	consigne: string;
	source: string;
	answer: string;
}

const CONSIGNE_TRANSFO: Record<NatureTransfo, string> = {
	pluriel: 'Mets au pluriel',
	feminin: 'Mets au féminin',
};
const CONSIGNE_FEMININ_SINGULIER = 'Mets au féminin singulier';

const norm = (s: string) => s.normalize('NFC');

/* Transformations disponibles pour un mot, d'après les formes renseignées.
   On écarte les transformations triviales (source === cible, à la normalisation NFC près :
   « gris » au pluriel reste « gris », l'épicène « élève » au féminin reste « élève »). Elles
   n'apprennent rien, dans aucune des deux leçons (#794, critère 13). */
export function transfosDisponibles(f: FormesAccord): Transfo[] {
	const out: Transfo[] = [];
	const push = (nature: NatureTransfo, source?: string, answer?: string) => {
		if (source && answer && norm(source) !== norm(answer))
			out.push({ nature, consigne: CONSIGNE_TRANSFO[nature], source, answer });
	};
	push('pluriel', f.mascSing, f.mascPlur);
	push('pluriel', f.femSing, f.femPlur);
	push('feminin', f.mascSing, f.femSing);
	push('feminin', f.mascPlur, f.femPlur);
	return out;
}

/** Transformations d'un mot DES LISTES du parent (#794) : celles de `transfosDisponibles`,
    sans le doublon de féminin d'un masculin qui ne marque pas le nombre (heureux, gris).
    Sans ce tri, « Mets au féminin : heureux → @ » serait posé deux fois, attendant tantôt
    « heureuse », tantôt « heureuses » : un enfant qui écrit juste serait compté faux. Avis
    pédagogique du 23/12 (commentaire daté sur #794) :
    - masculin singulier en -s / -x, ou égal au masculin pluriel : la question de féminin
      précise « singulier » (« heureuses » devient un vrai distracteur du QCM) ;
    - masculin pluriel égal au singulier : pas de masculin pluriel → féminin pluriel ; le
      pluriel féminin reste travaillé par « Mets au pluriel : heureuse → heureuses ».
    Les banques NATIVES ont le même défaut (doux, gros, heureux…) mais ne passent pas par
    ici : les corriger changerait les leçons natives, ce que #794 s'interdit (critère 11). */
export function transfosDesListes(f: FormesAccord): Transfo[] {
	const ms = norm(f.mascSing ?? '');
	const invariable = ms !== '' && ms === norm(f.mascPlur ?? '');
	const sansNombre = invariable || /[sx]$/.test(ms);
	// Un invariable perd son masculin pluriel : plus de « masculin pluriel → féminin pluriel »
	// (son « Mets au pluriel » était déjà écarté, la cible y valant la source).
	const formes: FormesAccord = invariable
		? { mascSing: f.mascSing, femSing: f.femSing, femPlur: f.femPlur }
		: f;
	const vues = new Set<string>();
	return transfosDisponibles(formes).flatMap((t) => {
		// Un épicène (« livre », « élève ») pose deux fois « Mets au pluriel : livre → livres » :
		// une seule suffit, sinon le mot pèserait double dans le tirage.
		const cle = cleDe(t);
		if (vues.has(cle)) return [];
		vues.add(cle);
		const auSingulier = sansNombre && t.nature === 'feminin' && t.source === f.mascSing;
		return [auSingulier ? { ...t, consigne: CONSIGNE_FEMININ_SINGULIER } : t];
	});
}

/* Clé d'une transformation : nature, source et cible (NFC). PAS la consigne : « Mets au
   féminin singulier : heureux » d'une liste est la native « Mets au féminin : heureux ». */
const cleDe = (t: Transfo): string => `${t.nature}¦${norm(t.source)}¦${norm(t.answer)}`;

/** Une transformation est RÉGULIÈRE si la marque s'ajoute sans rien changer au mot (#794,
    règle du 09/12 adoptée le 23/12) : pluriel = source + « s » ; féminin = source + « e »,
    ou, depuis un pluriel en « s », le « e » glissé avant ce « s » (« verts » → « vertes »).
    Tout le reste est irrégulier : -x, consonne doublée (bon → bonne), accent (cher → chère).
    C'est ce qui trie les mots des listes entre les deux leçons ; la banque native des
    réguliers respecte déjà cette règle sur ses 75 transformations. */
export function estTransfoReguliere(t: Pick<Transfo, 'nature' | 'source' | 'answer'>): boolean {
	const source = norm(t.source);
	const cible = norm(t.answer);
	if (t.nature === 'pluriel') return cible === source + 's';
	return cible === source + 'e' || (source.endsWith('s') && cible === source.slice(0, -1) + 'es');
}

/** Part maximale des questions d'une série de la leçon des irréguliers venue des mots des
    listes (#794, critère 7 ; avis pédagogique du 09/12 : garder le taux de réussite). */
export const PART_MAX_PERSO_IRREGULIERS = 0.4;

/* Au-delà de cette longueur, la forme cible est pénible à taper sans faute de
   frappe : on bascule en QCM même en mode saisie (repli « mots longs », #109). */
const LONG_SEUIL = 9;
const QCM_CHOICES = 4;

const ACCORD_MODE_OPTIONS: ModeOption[] = [
	{ id: 'saisie', label: "J'écris la forme", icon: 'pencil', recommended: true },
	{ ...MODE_QCM_CHECK, hint: 'plus facile pour commencer', recommended: false },
];

/* Toutes les formes connues d'un mot (pour les distracteurs : de VRAIES formes). */
const formesDe = (f: FormesAccord): string[] =>
	[f.mascSing, f.femSing, f.mascPlur, f.femPlur].filter((x): x is string => !!x);

/* Distracteurs d'un QCM : d'abord les autres formes du même mot (teste le bon
   accord), puis des formes d'autres mots du pool. Toutes de VRAIES formes
   correctement orthographiées (jamais une faute affichée). */
function distracteurs(mot: FormesAccord, answer: string, pool: FormesAccord[]): string[] {
	const seen = new Set<string>([norm(answer)]);
	const picked: string[] = [];
	const add = (f: string) => {
		const n = norm(f);
		if (!seen.has(n)) {
			seen.add(n);
			picked.push(f);
		}
	};
	formesDe(mot).forEach(add); // 1. autres formes du même mot
	for (const autre of sample(pool, pool.length)) {
		if (picked.length >= QCM_CHOICES - 1) break;
		formesDe(autre).forEach((f) => {
			if (picked.length < QCM_CHOICES - 1) add(f);
		});
	}
	return picked.slice(0, QCM_CHOICES - 1);
}

/* Mots de la banque du profil ayant des formes renseignées : listes du parent, formes tapées
   à la main ou remplies depuis le dictionnaire (#794). Robuste hors navigateur. */
function banqueFlechies(): FormesAccord[] {
	try {
		return Object.values(loadOrtho().banque)
			.map((m) => m.formes)
			.filter((f): f is FormesAccord => !!f);
	} catch {
		return [];
	}
}

/* Une question possible : le mot (pour ses distracteurs) et la transformation demandée. */
interface Paire {
	f: FormesAccord;
	t: Transfo;
}

const pairesDe = (banque: FormesAccord[], transfos = transfosDisponibles): Paire[] =>
	banque.flatMap((f) => transfos(f).map((t) => ({ f, t })));

/* Repli « mots longs » (#109) : en saisie, une forme cible longue (pénible à taper sans faute
   de frappe) n'est proposée qu'en QCM. Chaque mode reste ainsi STABLE en type d'exercice (le
   routage du runner sonde generate(mode).type). */
const tenable = (enQcm: boolean) => (p: Paire) => enQcm || p.t.answer.length <= LONG_SEUIL;

/* L'exercice d'une paire, en saisie ou en QCM (distracteurs : de VRAIES formes de `pool`). */
function exerciceDe({ f, t }: Paire, enQcm: boolean, pool: FormesAccord[]): Exercise {
	const question = `${t.consigne} : ${t.source} → @`;
	if (enQcm) {
		const choices = sample([t.answer, ...distracteurs(f, t.answer, pool)], QCM_CHOICES);
		return { type: 'qcm', question, answer: t.answer, choices };
	}
	return { type: 'text', question, answer: t.answer };
}

/* Configuration d'une leçon d'accords (#243) : la banque de mots PRÉDÉFINIE de la leçon et,
   optionnellement, la part des mots des listes du parent qu'elle reçoit (#794) :
   - `regulieres` : leurs transformations régulières (critère 6), tirées comme les natives ;
   - `irregulieres` : toutes les autres, en série seulement, au plus 40 % (critère 7).
   La leçon CM1 garde une banque PRÉDÉFINIE pure, sans mots du profil. */
interface AccordConfig {
	banque: FormesAccord[];
	listes?: 'regulieres' | 'irregulieres';
}

/* Série ENTIÈRE de la leçon des irréguliers (#794, critère 7) : exactement
   k = min(⌊count × 40 %⌋, transformations des listes disponibles) questions des listes, le reste
   natif, sans doublon, ordre mélangé. `null` quand k = 0 : rien des listes à placer, l'appelant
   retombe sur des `generate()` indépendants, comme avant ce lot (critère 11). Une transformation
   des listes déjà native n'est pas comptée : elle n'a rien de personnel, et la tirer deux fois
   doublerait une question. */
function sessionIrregulieres(
	banque: FormesAccord[],
	natives: Paire[],
	count: number,
	opts?: GenerateOpts,
): Exercise[] | null {
	const enQcm = opts?.mode === 'qcm';
	const flechies = banqueFlechies();
	const vues = new Set(natives.map((p) => cleDe(p.t)));
	const perso = pairesDe(flechies, transfosDesListes).filter((p) => {
		const cle = cleDe(p.t);
		if (estTransfoReguliere(p.t) || !tenable(enQcm)(p) || vues.has(cle)) return false;
		vues.add(cle);
		return true;
	});
	const k = Math.min(Math.floor(count * PART_MAX_PERSO_IRREGULIERS), perso.length);
	if (k === 0) return null;
	const serie = [...sample(perso, k), ...sample(natives.filter(tenable(enQcm)), count - k)];
	const pool = [...banque, ...flechies];
	return sample(serie, serie.length).map((p) => exerciceDe(p, enQcm, pool));
}

/* Fabrique l'ExerciseType d'une leçon d'accords à partir de sa banque. */
function accordType(config: AccordConfig): ExerciseType {
	const natives = pairesDe(config.banque);
	return {
		modes: ACCORD_MODE_OPTIONS,
		consigne: 'Écris chaque mot à la forme demandée.', // #42 : nomme la tâche
		/* Tirage ISOLÉ : fiche ou QCM sans série à tenir, révision, sprint, bilan court. La
		   leçon des irréguliers n'y met jamais de mot des listes : un tirage isolé ne connaît
		   pas sa série, et ne saurait pas tenir le plafond de 40 % (une question sur deux d'un
		   bilan court en ferait déjà 50). */
		generate(opts?: GenerateOpts): Exercise {
			const enQcm = opts?.mode === 'qcm';
			const flechies = config.listes === 'regulieres' ? banqueFlechies() : [];
			const paires = [
				...natives,
				...pairesDe(flechies, transfosDesListes).filter((p) => estTransfoReguliere(p.t)),
			];
			const candidates = paires.filter(tenable(enQcm));
			const pool = [...config.banque, ...flechies];
			return exerciceDe(choice(candidates.length ? candidates : paires), enQcm, pool);
		},
		...(config.listes === 'irregulieres'
			? {
					generateSession: (count: number, opts?: GenerateOpts) =>
						sessionIrregulieres(config.banque, natives, count, opts),
				}
			: {}),
		check: (exercise, input) => checkAnswer(exercise, input),
	};
}

const RUBRIQUE_ACCORDS = 'Les accords';

/* ---------- Étayage de la notion (#490) ----------
   Trois leçons sur le même moteur, mais trois notions différentes, donc trois
   panneaux : la marque qui s'AJOUTE (CE2 réguliers), la fin qui CHANGE (CE2
   irréguliers), et la terminaison qui commande sa propre transformation (CM1). Le
   panneau des réguliers est le seul à pouvoir énoncer une règle unique ; les deux
   autres disent d'abord de ne PAS l'appliquer par réflexe, ce qui est l'erreur que
   la leçon travaille.

   Une seule entrée par leçon, valable dans les deux modes : saisie et QCM demandent
   la même chose (la forme transformée), l'un en l'écrivant, l'autre en la
   reconnaissant.

   Deux détails que la BANQUE impose, et qu'une rédaction « de mémoire » raterait :
   - `transfosDisponibles` génère aussi le masculin PLURIEL → féminin pluriel (un bon
     quart des tirages des réguliers) : « ajoute un e à la fin » y donnerait « voisinse ».
     D'où le e du féminin placé AVANT le s, et pas « à la fin » ;
   - au CM1, les mots en -al/-aux pèsent autant que les autres familles et portent en
     plus l'exception délibérée (« festival »). Les taire priverait l'étape 3 de la règle
     dont cette exception est l'exception. */
const ETAYAGE_REGULIERS = etayageRedige(
	'Mettre un mot au pluriel ou au féminin',
	'On garde le mot entier, et on lui ajoute la marque qui manque.',
	[
		"Regarde ce qu'on te demande : le pluriel, ou le féminin ?",
		'Écris le mot sans rien changer à son début.',
		'Ajoute le e du féminin avant le s du pluriel quand il y en a déjà un, sinon tout à la fin.',
	],
);

const ETAYAGE_IRREGULIERS = etayageRedige(
	'Les pluriels et les féminins qui changent',
	"Certains mots ne se contentent pas d'un s ou d'un e : c'est leur fin qui change.",
	[
		"N'ajoute pas un s par réflexe : regarde d'abord la fin du mot.",
		'Une fin en -al devient souvent -aux, une fin en -eau prend un x.',
		"Les autres changements s'apprennent un par un ; dis le mot à voix haute pour t'aider.",
	],
);

const ETAYAGE_ACCORDS_CM1 = etayageRedige(
	'Pluriels et féminins au CM1',
	"C'est la fin du mot qui commande sa transformation.",
	[
		'Regarde bien la fin du mot avant de le transformer.',
		'Un mot en -er fait -ère, un mot en -f fait -ve, un mot en -al fait -aux au pluriel.',
		"Méfie-toi : quelques mots ne suivent pas leur famille, ceux-là s'apprennent par cœur.",
	],
);

export const ACCORD_LESSONS: AccordLessonDef[] = [
	{
		id: 'fr-accords-reguliers',
		label: 'Pluriel et féminin — réguliers',
		motsCles: ['mettre au pluriel', 'mettre au féminin', 'ajouter un s', 'ajouter un e'],
		rubrique: RUBRIQUE_ACCORDS,
		exerciseType: accordType({ banque: ACCORDS_REGULIERS, listes: 'regulieres' }),
		etayage: [ETAYAGE_REGULIERS],
	},
	{
		id: 'fr-accords-irreguliers',
		label: 'Pluriel et féminin — irréguliers',
		motsCles: ['exceptions du pluriel', 'pluriel en x', 'cas particuliers'],
		rubrique: RUBRIQUE_ACCORDS,
		exerciseType: accordType({ banque: ACCORDS_IRREGULIERS, listes: 'irregulieres' }),
		etayage: [ETAYAGE_IRREGULIERS],
	},
];

/* Leçon CM1 (#243) : terminaisons d'adjectifs plus subtiles + noms à pluriel -aux,
   sur le MÊME moteur deux-modes que le CE2, mais sans mixer les mots fléchis du
   profil (banque prédéfinie pure). Déclarée à part pour la taguer levels:['cm1']
   au catalogue (les deux leçons ci-dessus restent CE2). */
export const ACCORD_CM1_LESSONS: AccordLessonDef[] = [
	{
		id: 'fr-accords-cm1',
		label: 'Pluriel et féminin — au CM1',
		motsCles: ['adjectifs en -al -eur -f', 'féminin des adjectifs', 'pluriel en -aux'],
		rubrique: RUBRIQUE_ACCORDS,
		exerciseType: accordType({ banque: ACCORDS_CM1 }),
		etayage: [ETAYAGE_ACCORDS_CM1],
	},
];

/* Exposées pour les tests (vérifier le contenu des banques et l'invariant
   « CE2 inchangé »). Pas consommées par le catalogue (qui passe par ACCORD_LESSONS). */
export { ACCORDS_REGULIERS, ACCORDS_IRREGULIERS, ACCORDS_CM1 };
