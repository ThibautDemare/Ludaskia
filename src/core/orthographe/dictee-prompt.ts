/* ============================================================
   Dictée de texte (#719, lot B) — prompt prêt à coller dans un
   assistant IA pour qu'il rédige le texte d'une liste de dictée.
   Logique PURE : aucun appel réseau, aucun fournisseur nommé
   (critère 17). Le prompt ne porte QUE les mots, leurs indices et la
   classe (critère 16) : ni prénom, ni identifiant de profil.

   Bornes par classe (critère 12, amendé le 2026-12-08) : un seul texte,
   toujours (critère 13). La fourchette de la classe s'applique tant que
   la liste y tient à raison de 2 mots-cibles par phrase au plus ; au-delà
   le texte s'allonge (au moins ⌈n / 2⌉ phrases), la longueur maximale
   d'une phrase restant celle de la classe.
   ============================================================ */
import type { SchoolLevel } from '../catalog';
import type { Profile } from '../profiles';
import { LEVEL_LABEL } from '../levels';
import { TEMPS_LABEL, libellePronoms } from './verbes';
import type { MotInput, VerbeConfig } from './types';

/** Bornes d'un texte de dictée pour une classe (table du critère 12). `phrases` vaut `null`
    pour la 6e, dont la longueur se dit « un paragraphe » et non en nombre de phrases. */
export interface BornesClasse {
	phrases: { min: number; max: number } | null;
	mots: { min: number; max: number };
	motsParPhraseMax: number;
}

export const BORNES_DICTEE: Record<SchoolLevel, BornesClasse> = {
	cp: { phrases: { min: 1, max: 1 }, mots: { min: 5, max: 8 }, motsParPhraseMax: 8 },
	ce1: { phrases: { min: 1, max: 3 }, mots: { min: 15, max: 30 }, motsParPhraseMax: 8 },
	ce2: { phrases: { min: 3, max: 5 }, mots: { min: 35, max: 50 }, motsParPhraseMax: 12 },
	cm1: { phrases: { min: 4, max: 6 }, mots: { min: 40, max: 70 }, motsParPhraseMax: 15 },
	cm2: { phrases: { min: 5, max: 8 }, mots: { min: 70, max: 90 }, motsParPhraseMax: 15 },
	'6e': { phrases: null, mots: { min: 90, max: 120 }, motsParPhraseMax: 18 },
};

/** Mots-cibles par phrase, au plus (critère 14). */
export const CIBLES_PAR_PHRASE_MAX = 2;

/** Nombre de phrases tenu par « un paragraphe » (6e) pour décider si la liste y tient. La
    table ne donne pas de fourchette de phrases à ce niveau ; 10 phrases à 2 mots-cibles
    redonnent les 20 mots-cibles qu'elle admettait pour la 6e avant l'amendement. */
export const PHRASES_MAX_PARAGRAPHE = 10;

/** Bornes EFFECTIVES d'un texte pour une classe et un nombre de mots-cibles.
    - `allonge` : `false` tant que la liste tient dans la fourchette de la classe
      (⌈n / 2⌉ ≤ phrases max) ; les fourchettes de la classe s'appliquent alors telles quelles
      (`phrasesMin`/`phrasesMax` = celles de la table, `null` pour la 6e).
    - `true` au-delà : `phrasesMin` = ⌈n / 2⌉, `phrasesMax`, `motsMin` et `motsMax` valent
      `null` (le texte s'allonge autant que la liste l'exige).
    `motsParPhraseMax` est toujours celui de la classe. `n` < 1 est traité comme 1. */
export interface BornesTexte {
	allonge: boolean;
	phrasesMin: number | null;
	phrasesMax: number | null;
	motsMin: number | null;
	motsMax: number | null;
	motsParPhraseMax: number;
}
export function bornesTexte(classe: SchoolLevel, nbCibles: number): BornesTexte {
	const b = BORNES_DICTEE[classe];
	const phrasesNecessaires = Math.ceil(Math.max(1, nbCibles) / CIBLES_PAR_PHRASE_MAX);
	if (phrasesNecessaires <= (b.phrases?.max ?? PHRASES_MAX_PARAGRAPHE))
		return {
			allonge: false,
			phrasesMin: b.phrases?.min ?? null,
			phrasesMax: b.phrases?.max ?? null,
			motsMin: b.mots.min,
			motsMax: b.mots.max,
			motsParPhraseMax: b.motsParPhraseMax,
		};
	return {
		allonge: true,
		phrasesMin: phrasesNecessaires,
		phrasesMax: null,
		motsMin: null,
		motsMax: null,
		motsParPhraseMax: b.motsParPhraseMax,
	};
}

/** Classe d'un profil POUR LE FRANÇAIS : l'ajustement par matière s'il existe, sinon la classe
    de référence. `null` quand le profil n'a pas de classe (créé par le parent, jamais ouvert
    par l'enfant) : jamais de classe de repli (critère 15). */
export function classeFrancais(
	profil: Pick<Profile, 'niveauReference' | 'niveauParMatiere'>,
): SchoolLevel | null {
	return profil.niveauParMatiere?.francais ?? profil.niveauReference ?? null;
}

/** Ce que le prompt sait d'une liste : ses mots (avec leurs indices) et ses verbes
    paramétrés. Une leçon prédéfinie n'a pas de verbes. */
export interface ListePrompt {
	mots: readonly Pick<MotInput, 'mot' | 'commeDans' | 'homophone' | 'formes'>[];
	verbes?: readonly VerbeConfig[];
}

/** Prompt à coller dans un assistant IA (critères 11 à 14, 16).
    - Chaque mot sur sa propre ligne. Un mot à « comme dans » (homophone ou non) porte sa
      phrase comme contrainte de sens et de nature, à employer une seule fois. Un verbe porte
      son infinitif, son temps et ses pronoms. Un mot à formes fléchies porte ses formes
      déclarées comme seules formes admises.
    - La classe en clair (« CE2 ») et les bornes de `bornesTexte(classe, n)`, n = nombre de
      mots + nombre de verbes (un verbe compte pour UNE cible : une seule de ses formes
      suffit). Un seul texte, toujours.
    - Les règles d'écriture du critère 14, puis la demande d'une liste de contrôle des
      mots-cibles cochés en fin de réponse.

    Repères STABLES du texte produit (ce sur quoi un test peut s'appuyer ; le reste de la
    formulation peut évoluer) :
    - chaque mot occupe une ligne qui commence par « - » suivi du mot exact (la forme de la
      liste, apostrophe droite comprise) ; sa phrase « comme dans » et ses formes fléchies
      sont sur CETTE ligne, et sur aucune autre ;
    - un verbe occupe une ligne « - <infinitif> (verbe) … » qui porte aussi le libellé de son
      temps (`TEMPS_LABEL`) et celui de ses pronoms (`libellePronoms`) ;
    - la classe apparaît par son libellé (`LEVEL_LABEL`, ex. « CE2 ») ;
    - les bornes apparaissent en chiffres : fourchettes de phrases et de mots de la classe
      quand la liste y tient, nombre minimal de phrases (⌈n / 2⌉) sinon, et toujours la
      longueur maximale d'une phrase et le « 2 » des mots-cibles par phrase ;
    - les huit verbes du 3e groupe admis (faire, aller, dire, venir, pouvoir, voir, vouloir,
      prendre) sont nommés ;
    - le temps dominant est nommé (« présent », ou le temps des verbes de la liste) ;
    - les règles du critère 14 portent chacune son mot-clé : « scène concrète », « mots
      courants », « temps dominant », « nombre écrit en lettres », « nom propre composé »,
      « mot de liaison » (avec « alors » et « puis » en exemples) ; la règle du 3e groupe
      admet « ceux de la liste » ; la demande finale contient « coche » et l'en-tête
      « Contrôle : », une seule fois dans tout le prompt ;
    - un « comme dans » s'accompagne de « une seule fois » sur la ligne du mot, et l'introduction
      « Mots à placer » annonce alors l'exception « une seule fois » (et seulement alors) ;
    - la 6e, quand sa liste tient, demande « un paragraphe » ;
    - « un seul texte » figure toujours, et jamais « textes » au pluriel ;
    - aucune URL, aucun nom d'assistant ou de fournisseur. */
export function promptDictee(liste: ListePrompt, classe: SchoolLevel): string {
	const verbes = liste.verbes ?? [];
	const nomClasse = LEVEL_LABEL[classe];
	const b = bornesTexte(classe, liste.mots.length + verbes.length);
	const temps = verbes[0]?.temps[0];
	// « au moins une fois » contredirait la contrainte « une seule fois » d'un homophone ou d'un
	// mot à « comme dans » : l'exception est annoncée dès l'introduction quand elle existe.
	const uneSeuleFois = liste.mots.some((m) => !!m.commeDans?.trim() || m.homophone);
	return [
		`Écris un texte de dictée en français pour un enfant de ${nomClasse}.`,
		'',
		uneSeuleFois
			? 'Mots à placer, chacun au moins une fois (une seule fois quand sa ligne le précise), écrits exactement comme ci-dessous :'
			: 'Mots à placer, chacun au moins une fois, écrits exactement comme ci-dessous :',
		...liste.mots.map(ligneMot),
		...verbes.map(ligneVerbe),
		'',
		`Longueur : ${longueur(b)}`,
		`Chaque phrase compte ${b.motsParPhraseMax} mots au plus et contient 1 ou ${CIBLES_PAR_PHRASE_MAX} mots de la liste, bien intégrés au sens de la phrase.`,
		'',
		"Règles d'écriture :",
		'- Raconte une scène concrète et facile à comprendre, où les phrases se suivent : pas une suite de phrases sans lien entre elles.',
		`- En dehors des mots de la liste, n'emploie que des mots courants, qu'un enfant de ${nomClasse} connaît déjà.`,
		`- Un seul temps dominant : le ${temps ? TEMPS_LABEL[temps] : 'présent'}.`,
		"- Chaque pronom (il, elle, son, les…) renvoie sans hésitation possible à quelqu'un ou à quelque chose déjà nommé.",
		"- Pas de point-virgule : à la dictée, il ne s'entend pas.",
		"- Aucun nombre écrit en lettres, sauf s'il fait partie de la liste.",
		'- Aucun nom propre composé (prénom double, nom de lieu en plusieurs mots).',
		'- Aucun autre verbe du 3e groupe que ceux de la liste et faire, aller, dire, venir, pouvoir, voir, vouloir et prendre.',
		'- Ne commence pas plusieurs phrases de suite par un mot de liaison (alors, puis, ensuite, mais…).',
		'',
		// « Contrôle : » sépare la liste de contrôle du texte : l'adulte sait quoi ne pas coller.
		'Réponds avec le texte seul. Puis, à la fin de ta réponse, écris « Contrôle : », reprends la liste des mots à placer et coche chacun de ceux que tu as employés.',
	].join('\n');
}

/* Ligne d'un mot : le mot exact, puis ses contraintes (sens, formes), toutes sur SA ligne. */
function ligneMot(m: ListePrompt['mots'][number]): string {
	const contraintes: string[] = [];
	const commeDans = m.commeDans?.trim();
	if (commeDans)
		contraintes.push(
			`à employer une seule fois, dans le même sens et avec la même nature que dans « ${commeDans} »`,
		);
	else if (m.homophone) contraintes.push('attention, mot homophone : une seule fois');
	const f = m.formes;
	const formes = [
		...new Set(
			[m.mot, f?.mascSing, f?.femSing, f?.mascPlur, f?.femPlur].filter((x) => !!x?.trim()),
		),
	];
	if (formes.length > 1)
		contraintes.push(`seulement sous l'une de ces formes : ${formes.join(', ')}`);
	return `- ${m.mot}${contraintes.length ? ' : ' + contraintes.join(' ; ') : ''}`;
}

/* Ligne d'un verbe : infinitif, temps, pronoms. Une seule forme conjuguée suffit. */
function ligneVerbe(v: VerbeConfig): string {
	const temps = v.temps.map((t) => TEMPS_LABEL[t]).join(' ou ');
	const pronoms = libellePronoms(v.pronoms);
	const sujets =
		pronoms === 'tous les pronoms'
			? 'à la personne de ton choix (tous les pronoms conviennent)'
			: `avec l'un de ces pronoms : ${pronoms}`;
	return `- ${v.infinitif} (verbe) : conjugué au ${temps}, ${sujets}`;
}

/* Longueur demandée : la fourchette de la classe quand la liste y tient, sinon un minimum
   de phrases (critère 13). Toujours « un seul texte ». */
function longueur(b: BornesTexte): string {
	if (b.allonge)
		return `un seul texte, d'au moins ${b.phrasesMin} phrases. La liste est longue : allonge le texte autant qu'il le faut pour que chaque mot y trouve sa place, sans allonger les phrases.`;
	const mots = `de ${b.motsMin} à ${b.motsMax} mots en tout`;
	if (b.phrasesMin === null || b.phrasesMax === null)
		return `un seul texte, en un paragraphe ${mots}.`;
	const phrases =
		b.phrasesMin === b.phrasesMax
			? `${b.phrasesMin} phrase${b.phrasesMin > 1 ? 's' : ''}`
			: `${b.phrasesMin} à ${b.phrasesMax} phrases`;
	return `un seul texte, de ${phrases} et ${mots}.`;
}
