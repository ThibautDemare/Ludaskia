/* ============================================================
   Compléments du verbe (#757, CM1) : moteur des trois leçons.
   - L1 « Complément d'objet ou circonstanciel » (`objet-cc`) et L2 « COD ou COI »
     (`cod-coi`) : format « clique sur le mot » au geste segment, une phrase dépliée en un
     item par complément à désigner ;
   - L3 « Remplace le complément par un pronom » (`pronom`) : QCM de quatre phrases.

   Pur, sans DOM. Ce module porte les TRANSFORMATIONS qui tranchent (déplacer, supprimer,
   pronominaliser) et les FABRIQUES d'item. Les autres morceaux du moteur :
   - `complements-verbes.ts` : la DONNÉE, verbes admis et exclus (matériau du
     `pedagogue-primaire` du 28/12/2026, critères 11, 17 à 19) ;
   - `complements-analyse.ts` : l'ANALYSE d'une phrase balisée (`entree`, avec ses gardes
     de construction nommées), qui lève à la construction de la banque, jamais devant
     l'enfant.
   Ce module réexporte leur surface publique : les banques (`complements-banques.ts`), les
   leçons (`complements.ts`) et les tests n'importent que d'ici. Même découpage que la
   famille « clique sur le mot », sans cycle d'import.
   ============================================================ */
import type { Exercise } from '../../core/exercise';
import { estPonctuation, joindrePhrase } from '../../core/phrase';
import { majusculeInitiale, sample } from '../../core/utils';
import { GESTE_SEGMENT, phraseSegment, type PhraseClicMot } from './grammaire-clic-mot-moteur';
import {
	ciblesPossibles,
	dernierIndice,
	dernierMotDe,
	entree,
	estObjet,
	type EntreeComplement,
	type Fonction,
	type Groupe,
	type Lecon,
	type OptionsEntree,
	type Position,
	type Surcharge,
} from './complements-analyse';
import {
	VERBES_COMPLEMENTS,
	VERBES_EXCLUS,
	type Construction,
	type VerbeComplement,
} from './complements-verbes';

/* La surface publique de l'analyse et de la table des verbes, réexportée telle quelle. */
export { ciblesPossibles, entree, estObjet, VERBES_COMPLEMENTS, VERBES_EXCLUS };
export type {
	Construction,
	EntreeComplement,
	Fonction,
	Groupe,
	Lecon,
	OptionsEntree,
	Position,
	Surcharge,
	VerbeComplement,
};

const VOYELLE_INITIALE = /^[aeiouyéèêëàâäîïôöûüœæ]/iu;
const minusculeInitiale = (s: string): string => s.charAt(0).toLowerCase() + s.slice(1);

/* ---------- Transformations (critère 8, matériau §5) ---------- */

const motsAux = (e: EntreeComplement, indices: readonly number[]): string[] =>
	indices.filter((i) => !estPonctuation(e.tokens[i])).map((i) => e.tokens[i]);

const ponctuationFinale = (e: EntreeComplement): string => e.tokens[e.tokens.length - 1];

/** Phrase lisible depuis une suite de mots : majuscule initiale, ponctuation finale. */
function phraseDe(mots: string[], finale: string): string {
	const m = [...mots];
	m[0] = majusculeInitiale(m[0]);
	return joindrePhrase([...m, finale]);
}

/** Le sujet, prêt à quitter la tête de la phrase (minuscule sauf nom propre). */
function sujetMobile(e: EntreeComplement): string[] {
	const s = motsAux(e, e.sujet);
	if (!e.sujetNomPropre) s[0] = minusculeInitiale(s[0]);
	return s;
}

/** Les mots d'un groupe ; le premier perd la majuscule de tête s'il ouvrait la phrase. */
function motsDuGroupe(e: EntreeComplement, g: Groupe): string[] {
	const m = motsAux(e, g.indices);
	if (g.indices[0] === 0) m[0] = minusculeInitiale(m[0]);
	return m;
}

/** Les mots hors du groupe `g` et hors des virgules, dans l'ordre. */
function resteSans(e: EntreeComplement, g: Groupe): string[] {
	const exclus = new Set(g.indices);
	return e.tokens.flatMap((t, i) => {
		if (exclus.has(i) || estPonctuation(t)) return [];
		return [i === e.sujet[0] && !e.sujetNomPropre ? minusculeInitiale(t) : t];
	});
}

/** La phrase où le groupe est DÉPLACÉ. CC de tête envoyé en fin ; CC du milieu ou de fin
    envoyé en tête, suivi d'une virgule ; objet envoyé en tête SANS virgule, les autres
    groupes retirés (« Son lapin Léa caresse. », arbitrage A4 : avec une virgule, la
    phrase ratée passerait). Une surcharge écrite à la main prime. */
export function phraseDeplacee(e: EntreeComplement, g: Groupe): string {
	const surcharge = e.surcharges?.[g.texte]?.deplacee;
	if (surcharge !== undefined) return surcharge;
	const finale = ponctuationFinale(e);
	const groupe = motsDuGroupe(e, g);
	if (estObjet(g)) return phraseDe([...groupe, ...sujetMobile(e), ...motsAux(e, e.verbe)], finale);
	const reste = resteSans(e, g);
	if (g.indices[0] === 0) return phraseDe([...reste, ...groupe], finale);
	return phraseDe([...groupe, ',', ...reste], finale);
}

/** La phrase où le groupe est SUPPRIMÉ : le CC retiré avec ses virgules. `null` pour un
    objet : sa suppression ne prouve rien (« Léa lit. » tient), elle n'est jamais montrée.
    Une surcharge écrite à la main prime. */
export function phraseSupprimee(e: EntreeComplement, g: Groupe): string | null {
	const surcharge = e.surcharges?.[g.texte]?.supprimee;
	if (surcharge !== undefined) return surcharge;
	if (estObjet(g)) return null;
	return phraseDe(resteSans(e, g), ponctuationFinale(e));
}

/** Famille de fin de phrase (critère 9) : la fonction du groupe qui porte le dernier mot,
    `null` quand la phrase finit sur son verbe. */
export function familleFin(e: EntreeComplement): 'objet' | 'cc' | null {
	const d = dernierMotDe(e.tokens);
	const g = e.groupes.find((x) => x.indices.includes(d));
	if (!g) return null;
	return estObjet(g) ? 'objet' : 'cc';
}

/* ---------- Leçons 1 et 2 : l'item « montre le groupe » ---------- */

const CIBLES: Record<Exclude<Lecon, 'pronom'>, Record<Fonction, string>> = {
	'objet-cc': {
		cod: "le complément d'objet",
		coi: "le complément d'objet",
		cc: 'le complément circonstanciel',
	},
	'cod-coi': { cod: 'le COD', coi: 'le COI', cc: 'le complément circonstanciel' },
};

/** Le groupe cité dans une explication, sans la majuscule de tête de phrase. */
const cite = (e: EntreeComplement, g: Groupe): string => `« ${motsDuGroupe(e, g).join(' ')} »`;

const groupeDe = (e: EntreeComplement, f: Fonction): Groupe => {
	const g = e.groupes.filter((x) => x.fonction === f);
	if (g.length !== 1)
		throw new Error(`compléments : ${g.length} groupe(s) ${f} dans « ${e.texte} »`);
	return g[0];
};

/* Les explications s'écrivent en phrases complètes, chacune avec sa ponctuation. Une
   citation de phrase entière garde la sienne quand elle finit la phrase (« Léa caresse
   son lapin. »), la perd quand la phrase continue derrière (« Léa caresse son lapin
   chaque soir », et même…). Aucune phrase ne s'ouvre sur un guillemet : elle
   s'ouvrirait sur un groupe en minuscule, ou sur une majuscule fabriquée. */

/** Une phrase citée au milieu d'une phrase : sans sa ponctuation finale. */
const sansFinale = (phrase: string): string => phrase.replace(/\s*[.!?…]$/u, '');

/** Preuve d'un groupe en leçon 1 : CC déplacé PUIS supprimé, la phrase tient ; objet
    déplacé, la phrase ne se dit pas « d'habitude » (« Le printemps ma petite sœur adore »
    s'entend à l'oral familier). `demande` : le groupe que l'item fait désigner. */
function preuveL1(e: EntreeComplement, g: Groupe, demande: boolean): string {
	const nom = estObjet(g) ? "complément d'objet" : 'complément circonstanciel';
	const tete = demande ? `Le ${nom} est ${cite(e, g)}` : `Le groupe ${cite(e, g)} est un ${nom}`;
	if (estObjet(g)) return `${tete}. On ne dit pas d'habitude : « ${phraseDeplacee(e, g)} »`;
	return (
		`${tete} : on peut le déplacer, « ${sansFinale(phraseDeplacee(e, g))} », ` +
		`et même le supprimer, « ${phraseSupprimee(e, g)} »`
	);
}

/** Explication d'un item de leçon 1 : la preuve du groupe demandé, puis celle de l'autre
    groupe quand la phrase en a deux (c'est elle qui tranche si l'enfant a désigné
    l'autre, critère 5). Jamais « l'objet ne se supprime pas » : c'est faux. */
function explicationL1(e: EntreeComplement, cible: Groupe): string {
	const autres = e.groupes.filter((g) => g !== cible);
	return [preuveL1(e, cible, true), ...autres.map((g) => preuveL1(e, g, false))].join(' ');
}

/** Explication d'un item de leçon 2 : la tournure du verbe avec « quelqu'un » ou
    « quelque chose » tranche (matériau §5), puis la fonction est nommée. Avec un verbe à
    deux objets, la tournure porte les deux : chaque groupe est rattaché à sa place dans
    la tournure, le demandé d'abord. Jamais « répond à « à quelqu'un » » (lu « à à »). */
function explicationL2(e: EntreeComplement, cible: Groupe): string {
	const tournure = VERBES_COMPLEMENTS[e.infinitif]?.tournure ?? '';
	const deuxObjets = VERBES_COMPLEMENTS[e.infinitif]?.construction === 'deux-objets';
	const nom = (g: Groupe): string => (g.fonction === 'cod' ? 'COD' : 'COI');
	// Le petit mot qui relie le COI au verbe, tel qu'il s'écrit : « à », « au », « aux »,
	// « de », « du », « des », ou « d' » élidé (« d'un pinceau » : le lien est « d' »).
	const intro = (g: Groupe): string => {
		const mot = e.tokens[g.indices[0]].toLowerCase();
		return mot.startsWith("d'") ? "d'" : mot;
	};
	const tete = `Ici, ${cite(e, cible)} complète le verbe : on dit « ${tournure} »`;
	if (deuxObjets) {
		// Le groupe demandé vient d'être cité : « Ce groupe » le reprend sans le répéter.
		const place = (g: Groupe): string => {
			const qui = g === cible ? 'Ce groupe' : `Le groupe ${cite(e, g)}`;
			return g.fonction === 'cod'
				? `${qui} prend la place de « quelque chose » : c'est le COD.`
				: `${qui} prend la place de « à quelqu'un » : c'est le COI.`;
		};
		const autres = e.groupes.filter((g) => estObjet(g) && g !== cible);
		return [`${tete}.`, place(cible), ...autres.map(place)].join(' ');
	}
	const lien =
		cible.fonction === 'cod'
			? `${tete}, sans « à » ni « de ».`
			: `${tete}. Le complément est relié au verbe par « ${intro(cible)} ».`;
	return `${lien} C'est le ${nom(cible)}.`;
}

/** L'item d'une phrase, pour la fonction `f` à désigner (leçons 1 et 2). */
export function phraseClic(e: EntreeComplement, f: Fonction): PhraseClicMot {
	if (e.lecon === 'pronom') throw new Error(`compléments : phraseClic en leçon 3 (${e.texte})`);
	if (!ciblesPossibles(e).includes(f))
		throw new Error(`compléments : « ${f} » n'est pas à désigner dans « ${e.texte} »`);
	const g = groupeDe(e, f);
	const cibleLabel = CIBLES[e.lecon][f];
	const explication = e.lecon === 'objet-cc' ? explicationL1(e, g) : explicationL2(e, g);
	return {
		...phraseSegment(e.texte, g.texte, {
			explication,
			consigne: `Montre ${cibleLabel} : ${GESTE_SEGMENT}.`,
			cibleLabel,
			explicationNommeCible: true,
		}),
		// Sur papier, on souligne le groupe (#757, critère 3, option S).
		papier: 'souligner',
	};
}

/* ---------- Leçon 3 : le pronom objet ---------- */

export type PronomObjet = 'le' | 'la' | 'les' | 'lui' | 'leur';
export type ErreurPronom = 'aucune' | 'sujet' | 'genre' | 'nombre' | 'position' | 'cod-pour-coi';

/** L'objet remplacé (leçon 3 : exactement un). */
function objetRemplace(e: EntreeComplement): Groupe {
	const o = e.groupes.filter(estObjet);
	if (o.length !== 1) throw new Error(`compléments : ${o.length} objet(s) dans « ${e.texte} »`);
	return o[0];
}

const formeDuVerbe = (e: EntreeComplement): string => motsAux(e, e.verbe).join(' ');

/** Pronom qui remplace l'objet : COD → le / la / les ; COI → lui / leur (critères 12-13). */
function pronomDe(e: EntreeComplement): PronomObjet {
	if (objetRemplace(e).fonction === 'coi') return e.nombre === 'p' ? 'leur' : 'lui';
	return pronomCod(e);
}

/** Le pronom COD qui reprendrait le groupe, selon son genre et son nombre. */
const pronomCod = (e: EntreeComplement): PronomObjet =>
	e.nombre === 'p' ? 'les' : e.genre === 'f' ? 'la' : 'le';

const pronomSujet = (e: EntreeComplement): string =>
	e.genre === 'f' ? (e.nombre === 'p' ? 'elles' : 'elle') : e.nombre === 'p' ? 'ils' : 'il';

const ccFinal = (e: EntreeComplement): string[] =>
	e.groupes.filter((g) => g.fonction === 'cc').flatMap((g) => motsAux(e, g.indices));

/** `pronom` placé DEVANT le verbe, le groupe retiré ; « le » / « la » élidés devant
    voyelle (critère 12). */
function avecPronomDevant(e: EntreeComplement, pronom: string): string {
	const verbe = formeDuVerbe(e);
	const elide = (pronom === 'le' || pronom === 'la') && VOYELLE_INITIALE.test(verbe);
	const tete = elide ? [`l'${verbe}`] : [pronom, verbe];
	return phraseDe([...motsAux(e, e.sujet), ...tete, ...ccFinal(e)], ponctuationFinale(e));
}

/** `mot` à la PLACE du groupe, derrière le verbe (pronom mal placé, pronom sujet). */
function avecMotApres(e: EntreeComplement, mot: string): string {
	return phraseDe(
		[...motsAux(e, e.sujet), ...motsAux(e, e.verbe), mot, ...ccFinal(e)],
		ponctuationFinale(e),
	);
}

/** La phrase où le groupe est remplacé par le bon pronom. */
export function phrasePronom(e: EntreeComplement): string {
	return avecPronomDevant(e, pronomDe(e));
}

/** Les quatre phrases proposées, chacune avec l'erreur qu'elle représente (critère 15) :
    - COD : pronom sujet (« Léa regarde il »), puis genre si la bonne réponse est « le »
      ou « la » devant consonne (l'élision le masque), sinon nombre, puis pronom laissé
      derrière le verbe (« Léa regarde le ») ;
    - COI devant consonne : pronom COD (« Tom la sourit »), nombre, position ;
    - COI devant voyelle : pronom sujet (« la obéit » s'éliminerait à l'oreille), nombre,
      position.
    Jamais de genre sur « lui » / « leur », qui valent pour les deux ; jamais « leurs »,
    « en » ni « y ». Le critère 15 exige ces phrases fautives : il prime ici sur la règle
    « jamais une faute affichée ». */
export function choixPronom(e: EntreeComplement): { phrase: string; erreur: ErreurPronom }[] {
	const g = objetRemplace(e);
	const voyelle = VOYELLE_INITIALE.test(formeDuVerbe(e));
	const bon = pronomDe(e);
	const out: { phrase: string; erreur: ErreurPronom }[] = [
		{ phrase: avecPronomDevant(e, bon), erreur: 'aucune' },
	];
	if (g.fonction === 'cod') {
		out.push({ phrase: avecMotApres(e, pronomSujet(e)), erreur: 'sujet' });
		if (bon !== 'les' && !voyelle)
			out.push({ phrase: avecPronomDevant(e, bon === 'le' ? 'la' : 'le'), erreur: 'genre' });
		else
			out.push({
				phrase: avecPronomDevant(e, bon === 'les' ? (e.genre === 'f' ? 'la' : 'le') : 'les'),
				erreur: 'nombre',
			});
	} else {
		if (voyelle) out.push({ phrase: avecMotApres(e, pronomSujet(e)), erreur: 'sujet' });
		else out.push({ phrase: avecPronomDevant(e, pronomCod(e)), erreur: 'cod-pour-coi' });
		out.push({ phrase: avecPronomDevant(e, bon === 'lui' ? 'leur' : 'lui'), erreur: 'nombre' });
	}
	out.push({ phrase: avecMotApres(e, bon), erreur: 'position' });
	return out;
}

/** Les quatre phrases proposées remplacent toutes le groupe par un pronom : la consigne
    demande celle où le BON pronom est à la BONNE place. */
export const CONSIGNE_PRONOM =
	'Choisis la phrase où le bon pronom remplace le groupe en gras, à la bonne place.';

/** Explication d'un item de leçon 3 : la fonction du groupe, le pronom et sa place, et,
    quand un pronom sujet est proposé, pourquoi il ne convient pas ICI (critère 14, A3) :
    jamais de règle absolue, « Je pense à elle » la contredirait. */
function explicationPronom(e: EntreeComplement): string {
	const g = objetRemplace(e);
	const bon = pronomDe(e);
	const choix = choixPronom(e);
	const elide = (bon === 'le' || bon === 'la') && VOYELLE_INITIALE.test(formeDuVerbe(e));
	const forme = elide ? `« l' » (c'est « ${bon} » devant une voyelle)` : `« ${bon} »`;
	const parts = [
		`Le groupe ${cite(e, g)} est un ${g.fonction === 'cod' ? 'COD' : 'COI'}.`,
		`On le remplace par ${forme}, placé devant le verbe : « ${phrasePronom(e)} »`,
	];
	if (bon === 'lui' && e.genre === 'f')
		parts.push('Le pronom « lui » sert au féminin comme au masculin.');
	if (choix.some((c) => c.erreur === 'sujet'))
		parts.push(
			`Ici, « ${pronomSujet(e)} » est un pronom sujet : ce pronom ne peut pas remplacer le complément.`,
		);
	return parts.join(' ');
}

/** L'exercice QCM d'une phrase de leçon 3 : la phrase avec le groupe en gras, quatre
    phrases à choisir (mélangées), la bonne réponse stockée. */
export function exercicePronom(e: EntreeComplement): Exercise {
	const g = objetRemplace(e);
	const avant = e.tokens.slice(0, g.indices[0]);
	const apres = e.tokens.slice(dernierIndice(g.indices) + 1);
	const phraseGras = joindrePhrase([...avant, `**${g.texte}**`, ...apres]);
	const demande = `Quelle phrase remplace correctement « ${g.texte} » par un pronom ?`;
	const choix = choixPronom(e).map((c) => c.phrase);
	return {
		type: 'qcm',
		consigne: CONSIGNE_PRONOM,
		question: `« ${phraseGras} » ${demande}`,
		answer: phrasePronom(e),
		choices: sample(choix, choix.length),
		choicesEmpilees: true,
		explication: explicationPronom(e),
		parle: `${e.texte} ${demande}`,
	};
}
