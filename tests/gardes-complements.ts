/* ============================================================
   #757 — compléments du verbe : gardes et ORACLE partagés par les tests
   `cm1-757-*.test.ts`.

   Module NON collecté (l'`include` de Vitest ne prend que les `.test.ts`), même forme que
   `gardes-affixes.ts`. Ses témoins sont dans `gardes-complements.test.ts`, qui tourne
   DÈS MAINTENANT : il ne dépend d'aucun module de #757, si bien que l'oracle et les
   détecteurs sont éprouvés avant que le code existe.

   Deux familles de fonctions :

   1. L'ORACLE des transformations. Les tests de #757 comparent ce que produit le code
      (`phraseDeplacee`, `phraseSupprimee`, `phrasePronom`, `choixPronom`) à ce que
      produisent ces fonctions-ci, écrites depuis la SPÉCIFICATION et non depuis le
      code : critère 8 et arbitrage A4 (objet déplacé SANS virgule, les autres groupes
      retirés), critères 12, 13, 15 et le matériau du pédagogue (§4 et §6 : élision
      devant voyelle, « lui » des deux genres, forme pleine du pronom laissé derrière le
      verbe). L'oracle est épinglé sur les exemples EXACTS du matériau (les huit phrases
      modèles de la leçon 3, avec leurs trois mauvaises réponses) : s'il s'en écartait,
      ses témoins rougiraient avant qu'il ne serve à juger le code.

   2. Des DÉTECTEURS de texte : mots de classement des circonstanciels (critère 16),
      phrase citée dans une explication, négation autour d'une citation, étayage qui
      montre un déplacement PUIS une suppression (critère 7).

   L'oracle lit une entrée par sa FORME (`EntreeVue`), structurellement compatible avec
   `EntreeComplement` du contrat : rien ici n'importe le module testé.
   ============================================================ */
import { estPonctuation, joindrePhrase, tokeniser } from '../src/data/francais/grammaire-clic-mot';
import { lemmeEtat } from './gardes-adjectif-cm1';

/* ---------- Forme d'une entrée, telle que l'oracle la lit ---------- */

export type FonctionVue = 'cod' | 'coi' | 'cc';
export type PositionVue = 'debut' | 'milieu' | 'fin';

export interface GroupeVue {
	fonction: FonctionVue;
	texte: string;
	indices: readonly number[];
	position: PositionVue;
}

export interface EntreeVue {
	tokens: readonly string[];
	sujet: readonly number[];
	verbe: readonly number[];
	groupes: readonly GroupeVue[];
	sujetNomPropre: boolean;
	genre?: 'm' | 'f';
	nombre?: 's' | 'p';
	surcharges?: Readonly<Record<string, { deplacee?: string; supprimee?: string }>>;
}

export const estObjet = (g: Pick<GroupeVue, 'fonction'>): boolean =>
	g.fonction === 'cod' || g.fonction === 'coi';

const majuscule = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);
const minuscule = (s: string): string => s.charAt(0).toLowerCase() + s.slice(1);

/** Indice du dernier MOT de la phrase (ponctuation finale écartée), -1 si aucun. */
export function dernierMot(e: Pick<EntreeVue, 'tokens'>): number {
	for (let i = e.tokens.length - 1; i >= 0; i--) if (!estPonctuation(e.tokens[i])) return i;
	return -1;
}

/** Position d'un groupe, recalculée depuis les tokens : `debut` s'il ouvre la phrase,
    `fin` s'il porte son dernier mot, `milieu` sinon (contrat §2). */
export function positionDe(e: Pick<EntreeVue, 'tokens'>, indices: readonly number[]): PositionVue {
	if (indices[0] === 0) return 'debut';
	if (indices[indices.length - 1] === dernierMot(e)) return 'fin';
	return 'milieu';
}

/** Famille de fin de phrase (critère 9) : la fonction du groupe qui porte le dernier mot,
    `null` quand la phrase finit sur son verbe. */
export function familleDe(e: EntreeVue): 'objet' | 'cc' | null {
	const d = dernierMot(e);
	const g = e.groupes.find((x) => x.indices.includes(d));
	if (!g) return null;
	return estObjet(g) ? 'objet' : 'cc';
}

const ponctuationFinale = (e: EntreeVue): string => {
	const t = e.tokens[e.tokens.length - 1];
	return t !== undefined && estPonctuation(t) && t !== ',' ? t : '.';
};

const motsAux = (e: EntreeVue, indices: readonly number[]): string[] =>
	indices.filter((i) => !estPonctuation(e.tokens[i])).map((i) => e.tokens[i]);

/** Phrase lisible depuis une suite de mots : majuscule initiale, ponctuation finale. */
function phraseDe(mots: string[], fin: string): string {
	const m = [...mots];
	m[0] = majuscule(m[0]);
	return joindrePhrase([...m, fin]);
}

/** Les mots de la phrase hors du groupe `g` et hors de toute virgule, dans l'ordre ; le
    premier mot du sujet perd sa majuscule sauf nom propre (il peut quitter la tête). */
function resteSans(e: EntreeVue, g: GroupeVue): string[] {
	const exclus = new Set(g.indices);
	const premierSujet = e.sujet[0];
	const out: string[] = [];
	e.tokens.forEach((t, i) => {
		if (exclus.has(i) || estPonctuation(t)) return;
		out.push(i === premierSujet && !e.sujetNomPropre ? minuscule(t) : t);
	});
	return out;
}

/** Les mots d'un groupe ; le premier perd la majuscule de tête de phrase s'il l'ouvrait. */
function motsDuGroupe(e: EntreeVue, g: GroupeVue): string[] {
	const m = motsAux(e, g.indices);
	if (g.indices[0] === 0) m[0] = minuscule(m[0]);
	return m;
}

/** ORACLE — la phrase où le groupe est DÉPLACÉ (critère 8, arbitrage A4).
    - CC en tête → envoyé en fin, sans virgule ;
    - CC au milieu ou en fin → envoyé en tête, suivi d'une virgule ;
    - objet → envoyé en tête SANS virgule, les autres groupes retirés.
    Virgules orphelines retirées, majuscule recalculée, nom propre gardé. Une surcharge
    écrite à la main prime. */
export function deplaceeAttendue(e: EntreeVue, g: GroupeVue): string {
	const surcharge = e.surcharges?.[g.texte]?.deplacee;
	if (surcharge !== undefined) return surcharge;
	const fin = ponctuationFinale(e);
	const groupe = motsDuGroupe(e, g);
	if (estObjet(g)) {
		const sujet = motsAux(e, e.sujet);
		if (!e.sujetNomPropre) sujet[0] = minuscule(sujet[0]);
		return phraseDe([...groupe, ...sujet, ...motsAux(e, e.verbe)], fin);
	}
	const reste = resteSans(e, g);
	if (g.indices[0] === 0) return phraseDe([...reste, ...groupe], fin);
	return phraseDe([...groupe, ',', ...reste], fin);
}

/** Les sorties ACCEPTÉES pour un déplacement. Une seule pour un circonstanciel. Pour un
    objet, deux lectures écrites coexistent et ne se tranchent pas l'une l'autre :
    - le contrat (§4, arbitrage A4) retire les autres groupes : « Son lapin Léa caresse. » ;
    - le commentaire daté du 28/12/2026 sur l'issue garde le circonstanciel FINAL à sa
      place : « Sa pâtée le chat mange dans la cuisine ».
    Les deux montrent le même fait (l'objet ne quitte pas sa place sans casser la phrase) et
    s'accordent sur le point tranché (pas de virgule). On accepte donc la seconde quand la
    phrase a un circonstanciel en fin ; jamais un circonstanciel de tête ou du milieu laissé
    au milieu de la phrase ratée. */
export function variantesDeplacee(e: EntreeVue, g: GroupeVue): string[] {
	const principale = deplaceeAttendue(e, g);
	if (e.surcharges?.[g.texte]?.deplacee !== undefined || !estObjet(g)) return [principale];
	const ccFin = e.groupes.find((x) => x.fonction === 'cc' && x.position === 'fin');
	if (!ccFin) return [principale];
	const sujet = motsAux(e, e.sujet);
	if (!e.sujetNomPropre) sujet[0] = minuscule(sujet[0]);
	const gardee = phraseDe(
		[...motsDuGroupe(e, g), ...sujet, ...motsAux(e, e.verbe), ...motsAux(e, ccFin.indices)],
		ponctuationFinale(e),
	);
	return [principale, gardee];
}

/** ORACLE — la phrase où le groupe est SUPPRIMÉ : le CC retiré avec ses virgules ; `null`
    pour un objet (supprimer ne prouve rien : « Léa caresse. »). Une surcharge prime. */
export function supprimeeAttendue(e: EntreeVue, g: GroupeVue): string | null {
	const surcharge = e.surcharges?.[g.texte]?.supprimee;
	if (surcharge !== undefined) return surcharge;
	if (estObjet(g)) return null;
	return phraseDe(resteSans(e, g), ponctuationFinale(e));
}

/* ---------- Oracle de la leçon 3 (pronom objet) ---------- */

export type PronomObjet = 'le' | 'la' | 'les' | 'lui' | 'leur';
export type ErreurPronom = 'aucune' | 'sujet' | 'genre' | 'nombre' | 'position' | 'cod-pour-coi';

/* Voyelles qui font élider « le » / « la ». Le « h » n'y est pas : la leçon 3 refuse tout
   verbe à initiale « h » (contrat §2), justement parce que muet ou aspiré se décide mot à
   mot. */
const VOYELLE_INITIALE = /^[aeiouyéèêëàâäîïôöûüœæ]/iu;
export const commenceParVoyelle = (mot: string): boolean => VOYELLE_INITIALE.test(mot);

/** Le groupe remplacé : l'unique objet de l'entrée. */
export function groupeRemplace(e: EntreeVue): GroupeVue {
	const objets = e.groupes.filter(estObjet);
	if (objets.length !== 1) throw new Error(`leçon 3 : ${objets.length} objets dans l'entrée`);
	return objets[0];
}

const formeDuVerbe = (e: EntreeVue): string => motsAux(e, e.verbe).join(' ');

/** Pronom attendu (critères 12 et 13) : COD → le / la / les ; COI → lui / leur. */
export function pronomAttendu(e: EntreeVue): PronomObjet {
	if (groupeRemplace(e).fonction === 'coi') return e.nombre === 'p' ? 'leur' : 'lui';
	if (e.nombre === 'p') return 'les';
	return e.genre === 'f' ? 'la' : 'le';
}

/** Le pronom COD qui reprendrait le groupe (genre et nombre du groupe). */
const pronomCodDuGroupe = (e: EntreeVue): PronomObjet =>
	e.nombre === 'p' ? 'les' : e.genre === 'f' ? 'la' : 'le';

const pronomSujetDuGroupe = (e: EntreeVue): string =>
	e.genre === 'f' ? (e.nombre === 'p' ? 'elles' : 'elle') : e.nombre === 'p' ? 'ils' : 'il';

/** Mots d'un éventuel CC final (seule place tolérée en leçon 3). */
const ccFinal = (e: EntreeVue): string[] =>
	e.groupes.filter((g) => g.fonction === 'cc').flatMap((g) => motsAux(e, g.indices));

/** Phrase où `pronom` est placé DEVANT le verbe, le groupe retiré ; « le » et « la »
    s'élident en « l' » devant voyelle (critère 12). Le sujet garde sa casse : il reste en
    tête. */
export function avecPronomDevant(e: EntreeVue, pronom: string): string {
	const verbe = formeDuVerbe(e);
	const elide = (pronom === 'le' || pronom === 'la') && commenceParVoyelle(verbe);
	const tete = elide ? [`l'${verbe}`] : [pronom, verbe];
	return phraseDe([...motsAux(e, e.sujet), ...tete, ...ccFinal(e)], ponctuationFinale(e));
}

/** Phrase où `mot` prend la PLACE du groupe, derrière le verbe : pronom laissé après le
    verbe (« Léa regarde le. ») ou pronom sujet à la place du complément (« Léa regarde
    il. »). */
export function avecMotApres(e: EntreeVue, mot: string): string {
	return phraseDe(
		[...motsAux(e, e.sujet), ...motsAux(e, e.verbe), mot, ...ccFinal(e)],
		ponctuationFinale(e),
	);
}

/** ORACLE — les quatre phrases proposées, par type d'erreur (critère 15, contrat §3) :
    - COD : `sujet`, puis `genre` si la bonne réponse est « le » ou « la » non élidé
      (l'élision masque le genre), sinon `nombre`, puis `position` (forme pleine) ;
    - COI devant consonne : `cod-pour-coi` (« Tom la sourit »), `nombre`, `position` ;
    - COI devant voyelle : `sujet` (« la obéit » s'éliminerait à l'oreille), `nombre`,
      `position`.
    Jamais de distracteur de genre sur « lui » / « leur », qui valent pour les deux. */
export function choixAttendus(e: EntreeVue): Map<ErreurPronom, string> {
	const g = groupeRemplace(e);
	const voyelle = commenceParVoyelle(formeDuVerbe(e));
	const bon = pronomAttendu(e);
	const out = new Map<ErreurPronom, string>([['aucune', avecPronomDevant(e, bon)]]);
	if (g.fonction === 'cod') {
		out.set('sujet', avecMotApres(e, pronomSujetDuGroupe(e)));
		if (bon !== 'les' && !voyelle)
			out.set('genre', avecPronomDevant(e, bon === 'le' ? 'la' : 'le'));
		else
			out.set(
				'nombre',
				avecPronomDevant(e, bon === 'les' ? (e.genre === 'f' ? 'la' : 'le') : 'les'),
			);
	} else {
		if (voyelle) out.set('sujet', avecMotApres(e, pronomSujetDuGroupe(e)));
		else out.set('cod-pour-coi', avecPronomDevant(e, pronomCodDuGroupe(e)));
		out.set('nombre', avecPronomDevant(e, bon === 'lui' ? 'leur' : 'lui'));
	}
	out.set('position', avecMotApres(e, bon));
	return out;
}

/* ---------- Phrases modèles de la leçon 3 (matériau du pédagogue §4) ----------
   Recopiées TELLES QUELLES : bonne réponse et trois mauvaises, chacune rangée sous le type
   d'erreur que le contrat lui donne. Elles épinglent l'oracle (témoins) ET le code (tests
   `cm1-757-complements-exercices`) ; deux tables recopiées auraient fini par diverger. Les
   trois dernières, absentes du matériau, couvrent les cas que le contrat ajoute : COI
   devant voyelle (pronom sujet), CC final toléré, « les » devant voyelle. */
export interface ModeleL3 {
	balisee: string;
	infinitif: string;
	genre: 'm' | 'f';
	nombre: 's' | 'p';
	sujetNomPropre: boolean;
	choix: Partial<Record<ErreurPronom, string>>;
}

export const MODELES_L3: readonly ModeleL3[] = [
	{
		balisee: '[S Léa] [V regarde] [COD le match].',
		infinitif: 'regarder',
		genre: 'm',
		nombre: 's',
		sujetNomPropre: true,
		choix: {
			aucune: 'Léa le regarde.',
			sujet: 'Léa regarde il.',
			genre: 'Léa la regarde.',
			position: 'Léa regarde le.',
		},
	},
	{
		balisee: '[S Hugo] [V répare] [COD la roue].',
		infinitif: 'réparer',
		genre: 'f',
		nombre: 's',
		sujetNomPropre: true,
		choix: {
			aucune: 'Hugo la répare.',
			sujet: 'Hugo répare elle.',
			genre: 'Hugo le répare.',
			position: 'Hugo répare la.',
		},
	},
	{
		balisee: '[S Nino] [V adore] [COD sa cabane].',
		infinitif: 'adorer',
		genre: 'f',
		nombre: 's',
		sujetNomPropre: true,
		choix: {
			aucune: "Nino l'adore.",
			sujet: 'Nino adore elle.',
			nombre: 'Nino les adore.',
			position: 'Nino adore la.',
		},
	},
	{
		balisee: '[S Les enfants] [V ramassent] [COD les feuilles].',
		infinitif: 'ramasser',
		genre: 'f',
		nombre: 'p',
		sujetNomPropre: false,
		choix: {
			aucune: 'Les enfants les ramassent.',
			sujet: 'Les enfants ramassent elles.',
			nombre: 'Les enfants la ramassent.',
			position: 'Les enfants ramassent les.',
		},
	},
	{
		balisee: '[S Emma] [V téléphone] [COI à son grand-père].',
		infinitif: 'téléphoner',
		genre: 'm',
		nombre: 's',
		sujetNomPropre: true,
		choix: {
			aucune: 'Emma lui téléphone.',
			'cod-pour-coi': 'Emma le téléphone.',
			nombre: 'Emma leur téléphone.',
			position: 'Emma téléphone lui.',
		},
	},
	{
		balisee: '[S Tom] [V sourit] [COI à la boulangère].',
		infinitif: 'sourire',
		genre: 'f',
		nombre: 's',
		sujetNomPropre: true,
		choix: {
			aucune: 'Tom lui sourit.',
			'cod-pour-coi': 'Tom la sourit.',
			nombre: 'Tom leur sourit.',
			position: 'Tom sourit lui.',
		},
	},
	{
		balisee: '[S Le chiot] [V désobéit] [COI à ses maîtres].',
		infinitif: 'désobéir',
		genre: 'm',
		nombre: 'p',
		sujetNomPropre: false,
		choix: {
			aucune: 'Le chiot leur désobéit.',
			'cod-pour-coi': 'Le chiot les désobéit.',
			nombre: 'Le chiot lui désobéit.',
			position: 'Le chiot désobéit leur.',
		},
	},
	{
		balisee: '[S Cette chanson] [V plaît] [COI aux enfants].',
		infinitif: 'plaire',
		genre: 'm',
		nombre: 'p',
		sujetNomPropre: false,
		choix: {
			aucune: 'Cette chanson leur plaît.',
			'cod-pour-coi': 'Cette chanson les plaît.',
			nombre: 'Cette chanson lui plaît.',
			position: 'Cette chanson plaît leur.',
		},
	},
	// --- Hors matériau : cas ajoutés par le contrat (§3) ---
	{
		balisee: '[S Le chien] [V obéit] [COI à son maître].',
		infinitif: 'obéir',
		genre: 'm',
		nombre: 's',
		sujetNomPropre: false,
		choix: {
			aucune: 'Le chien lui obéit.',
			sujet: 'Le chien obéit il.',
			nombre: 'Le chien leur obéit.',
			position: 'Le chien obéit lui.',
		},
	},
	{
		balisee: '[S Léa] [V attrape] [COD le ballon] [CC chaque matin].',
		infinitif: 'attraper',
		genre: 'm',
		nombre: 's',
		sujetNomPropre: true,
		choix: {
			aucune: "Léa l'attrape chaque matin.",
			sujet: 'Léa attrape il chaque matin.',
			nombre: 'Léa les attrape chaque matin.',
			position: 'Léa attrape le chaque matin.',
		},
	},
	{
		balisee: '[S Les élèves] [V admirent] [COD les tableaux].',
		infinitif: 'admirer',
		genre: 'm',
		nombre: 'p',
		sujetNomPropre: false,
		choix: {
			aucune: 'Les élèves les admirent.',
			sujet: 'Les élèves admirent ils.',
			nombre: "Les élèves l'admirent.",
			position: 'Les élèves admirent les.',
		},
	},
];

/* ---------- Ouverture d'un groupe ---------- */

const INTRO_A = new Set(['à', 'au', 'aux']);
const INTRO_DE = new Set(['de', 'du', 'des']);
export const ouvreEnA = (mot: string): boolean => INTRO_A.has(mot.toLowerCase());
export const ouvreEnDe = (mot: string): boolean => {
	const b = mot.toLowerCase();
	return INTRO_DE.has(b) || b.startsWith("d'");
};
/** Le premier mot introduit-il un COI (critère 11) ? */
export const introduitCoi = (mot: string): boolean => ouvreEnA(mot) || ouvreEnDe(mot);

/* Prépositions (liste écrite à la main, fermée) : sert à repérer les circonstanciels SANS
   préposition du critère 9 (« chaque soir », « le mercredi », « l'été prochain »). */
const PREPOSITIONS = new Set(
	(
		'à au aux de du des dans sous sur derrière devant près chez avec sans en pendant ' +
		'après avant depuis vers par pour entre contre parmi dès'
	).split(' '),
);
export const ouvreParPreposition = (mot: string): boolean => {
	const b = mot.toLowerCase();
	return PREPOSITIONS.has(b) || b.startsWith("d'") || b.startsWith("jusqu'");
};

/* ---------- Verbes d'état (critère 17) ---------- */

/** Les formes de verbe d'état d'une suite de tokens (lemme), via la liste écrite à la
    main de `gardes-adjectif-cm1.ts`. */
export function verbesEtatDans(tokens: readonly string[]): string[] {
	const out: string[] = [];
	tokens.forEach((_, k) => {
		const l = lemmeEtat([...tokens], k);
		if (l) out.push(l);
	});
	return out;
}

/* ---------- Détecteurs de texte ---------- */

/** Le texte sans ses citations (« … », **…**, *…*) : ce qui reste est le MÉTALANGAGE, celui
    qui parle de la phrase sans la reproduire. */
export function sansCitations(texte: string): string {
	return texte
		.replace(/«[^»]*»/gu, ' ')
		.replace(/\*\*[^*]*\*\*/gu, ' ')
		.replace(/\*[^*]*\*/gu, ' ');
}

const CLASSEMENT = new Set(['lieu', 'lieux', 'temps', 'manière', 'manières', 'ccl', 'cct', 'ccm']);

/** Mots qui CLASSENT les circonstanciels (critère 16) dans un texte de métalangage :
    lieu, temps, manière, CCL, CCT, CCM. Les citations sont écartées (une phrase d'exemple
    peut contenir « temps » sans rien classer), et la locution « au lieu de » aussi :
    elle ne nomme aucune classe (« il » au lieu de « le »). */
export function motsDeClassement(texte: string): string[] {
	const t = sansCitations(texte).replace(/(^|[^\p{L}])au lieu d(?:e(?![\p{L}])|')/giu, '$1 ');
	return [...t.matchAll(/\p{L}+/gu)]
		.map((m) => m[0].toLowerCase())
		.filter((m) => CLASSEMENT.has(m));
}

/** L'explication dit-elle qu'un complément d'objet ne SE SUPPRIME pas ? C'est faux
    (« Léa lit. ») et le matériau du pédagogue l'interdit. */
export function ditObjetNonSupprimable(texte: string): boolean {
	return /non[\s-]supprimable|ne se supprime (?:pas|jamais)|ne peut pas (?:se |être |le |la )?supprim|impossible à supprimer|on ne peut pas (?:le |la |l')?(?:supprimer|enlever|effacer)/iu.test(
		texte,
	);
}

const normEspaces = (s: string): string => s.replace(/[\u00a0\u202f\s]+/gu, ' ');

/** Index où la phrase `phrase` est CITÉE dans `texte` (casse comprise, ponctuation finale
    facultative), ou -1. La citation doit être une phrase entière : ni précédée d'une
    lettre collée, ni suivie (espaces sautées) d'une lettre — sinon « Léa caresse son
    lapin » se croirait citée dans « Léa caresse son lapin chaque soir ». */
export function indexCitation(texte: string, phrase: string): number {
	const t = normEspaces(texte);
	const p = normEspaces(phrase)
		.trim()
		.replace(/\s*[.!?]$/u, '');
	if (!p) return -1;
	for (let i = t.indexOf(p); i >= 0; i = t.indexOf(p, i + 1)) {
		const avant = i > 0 ? t.charAt(i - 1) : '';
		const apres = t
			.slice(i + p.length)
			.trimStart()
			.charAt(0);
		if (!/\p{L}/u.test(avant) && !/\p{L}/u.test(apres)) return i;
	}
	return -1;
}

/* Une négation : « ne », « pas », « plus », « jamais » en mots entiers, ou « n' » élidé. */
const NEGATION = /(^|[^\p{L}])(?:(?:ne|pas|plus|jamais)(?![\p{L}])|n')/iu;

/** Une négation à moins de `fenetre` caractères d'une citation : la phrase ratée est
    présentée comme ratée, pas comme une phrase qui tient. */
export function nieAutour(texte: string, index: number, longueur: number, fenetre = 60): boolean {
	return NEGATION.test(texte.slice(Math.max(0, index - fenetre), index + longueur + fenetre));
}

/** Les segments cités entre guillemets français, dans l'ordre du texte. */
export function citationsDe(texte: string): string[] {
	return [...texte.matchAll(/«([^»]*)»/gu)].map((m) => m[1].trim()).filter((s) => s.length > 0);
}

const motsCitation = (s: string): string[] =>
	tokeniser(s)
		.filter((t) => !estPonctuation(t))
		.map((t) => t.toLowerCase());

const memeMots = (a: string[], b: string[]): boolean =>
	a.length === b.length && [...a].sort().join('|') === [...b].sort().join('|');

/** `petit` est `grand` privé d'UN bloc contigu de mots (un groupe supprimé). */
function retraitContigu(petit: string[], grand: string[]): boolean {
	if (petit.length === 0 || petit.length >= grand.length) return false;
	let p = 0;
	while (p < petit.length && petit[p] === grand[p]) p++;
	let s = 0;
	while (s < petit.length - p && petit[petit.length - 1 - s] === grand[grand.length - 1 - s]) s++;
	return p + s === petit.length;
}

/** Critère 7 : parmi des citations prises dans l'ordre, l'une est un DÉPLACEMENT d'une
    autre (mêmes mots, autre ordre), et une citation POSTÉRIEURE en est une SUPPRESSION
    (la même phrase privée d'un bloc de mots). Une phrase d'au moins quatre mots pour le
    déplacement, trois pour la suppression : ce sont des phrases, pas des groupes. */
export function montreDeplacementPuisSuppression(citations: readonly string[]): boolean {
	const m = citations.map(motsCitation);
	for (let i = 0; i < m.length; i++)
		for (let j = i + 1; j < m.length; j++) {
			if (m[i].length < 4 || !memeMots(m[i], m[j]) || m[i].join(' ') === m[j].join(' ')) continue;
			for (let k = j + 1; k < m.length; k++)
				if (m[k].length >= 3 && (retraitContigu(m[k], m[i]) || retraitContigu(m[k], m[j])))
					return true;
		}
	return false;
}

/** Critère 7 : un passage (hors citations) dit que le complément d'OBJET ne se déplace
    pas — il parle de l'objet, nie, et parle de place ou de déplacement. */
export function ditObjetNeSeDeplacePas(texte: string): boolean {
	return sansCitations(texte)
		.split(/[.!?;]/u)
		.some(
			(phrase) =>
				/objet/iu.test(phrase) && NEGATION.test(phrase) && /déplac|place|bouge/iu.test(phrase),
		);
}
