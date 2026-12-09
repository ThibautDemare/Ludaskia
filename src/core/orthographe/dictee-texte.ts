/* ============================================================
   Dictée de texte (#719) — comparaison d'un texte de dictée avec les
   mots de sa liste. Logique PURE (sans DOM), partagée par :
   - le formulaire de liste et l'espace encadrant (critère 3 : nommer les
     mots absents du texte à l'enregistrement) ;
   - la page « Lire le texte de la dictée » (critère 5 : révéler les mots de la liste
     en gras) ;
   - le gate des textes livrés avec les dictées prédéfinies (critères 20
     et 21 : présence des mots, longueur des phrases, cibles par phrase).

   Règles de comparaison (critère 3) : la casse et la ponctuation collée
   au mot sont ignorées ; les accents, eux, comptent (« a » ≠ « à »). Un
   mot est présent dès qu'UNE de ses formes admises apparaît : sa forme de
   référence, ses formes fléchies déclarées, ou pour un verbe paramétré
   l'une des formes conjuguées demandées (pronoms × temps).

   Précisions, valables pour toutes les fonctions de recherche ci-dessous :
   - l'apostrophe typographique (’) vaut l'apostrophe droite (') des listes ;
     un mot élidé est trouvé (« école » dans « l'école ») ;
   - un mot n'est jamais trouvé à l'intérieur d'un mot plus long (« an »
     dans « maman ») ni d'un mot composé à trait d'union (« être » dans
     « peut-être ») ; un mot composé de la liste (« dix-sept ») est cherché
     en entier ;
   - entre les mots d'une forme de plusieurs mots (« afin de »), n'importe
     quel blanc convient (espace, espace insécable, saut de ligne simple).
   ============================================================ */
import type { MotInput } from './types';

/** Un mot de la liste tel que le texte doit le contenir. `libelle` sert à le nommer au
    parent (forme de référence, ou infinitif d'un verbe) ; `formes` liste les formes ADMISES
    dans le texte (jamais vide). Le mot est présent dès qu'une de ces formes apparaît. */
export interface CibleTexte {
	libelle: string;
	formes: readonly string[];
}

/** Morceau d'un paragraphe : `cible` vaut `true` pour une occurrence d'une forme admise d'un
    mot de la liste, `false` pour le texte qui l'entoure. Concaténés dans l'ordre, les segments
    d'un paragraphe redonnent exactement le paragraphe (sauts de ligne simples compris). */
export interface SegmentTexte {
	texte: string;
	cible: boolean;
}

/* ---------- Recherche ----------
   La recherche se fait sur une COPIE du texte de même longueur (indices alignés) : minuscules,
   apostrophes ramenées à la droite. C'est ce qui permet à `segmenterTexte` de découper le texte
   D'ORIGINE, graphie et apostrophes comprises, aux positions trouvées dans la copie. */

/** Apostrophes à ramener à l'apostrophe droite : typographique (’), guillemet simple ouvrant
    (‘, souvent produit à la place de la précédente), lettre modificative (ʼ). */
const APOSTROPHES = /[’‘ʼ]/g;

/** Caractère qui prolonge un mot : lettre, marque combinante, chiffre, trait d'union. Une
    occurrence n'est reconnue qu'entre deux caractères qui n'en sont pas (ou les bords). */
const CAR_MOT = '[\\p{L}\\p{M}\\p{N}-]';

/** Copie de recherche, de même longueur : chaque caractère passe en minuscule quand sa
    minuscule a la même longueur (sinon il est gardé tel quel, pour ne pas décaler les indices). */
function versRecherche(texte: string): string {
	let out = '';
	for (const ch of texte) {
		const bas = ch.toLocaleLowerCase('fr');
		out += bas.length === ch.length ? bas : ch;
	}
	return out.replace(APOSTROPHES, "'");
}

/** Forme d'une liste prête à chercher : NFC, minuscules, apostrophe droite, blancs réduits. */
function formeCherchee(forme: string): string {
	return forme
		.normalize('NFC')
		.trim()
		.toLocaleLowerCase('fr')
		.replace(APOSTROPHES, "'")
		.replace(/\s+/gu, ' ');
}

const regexParForme = new Map<string, RegExp>();
/** Expression qui trouve une forme entière, n'importe quel blanc entre ses mots. Mise en cache :
    le gate des textes livrés compare des centaines de formes. */
function regexDe(forme: string): RegExp | null {
	const f = formeCherchee(forme);
	if (!f) return null;
	let re = regexParForme.get(f);
	if (!re) {
		const corps = f
			.split(' ')
			.map((m) => m.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
			.join('\\s+');
		re = new RegExp(`(?<!${CAR_MOT})${corps}(?!${CAR_MOT})`, 'gu');
		regexParForme.set(f, re);
	}
	re.lastIndex = 0;
	return re;
}

/** Paragraphes d'un texte : blocs séparés par au moins une ligne vide (ou faite de blancs),
    jamais vides. Le texte passe en NFC et en fins de ligne `\n` ; rien d'autre ne change. */
function paragraphes(texte: string): string[] {
	return texte
		.normalize('NFC')
		.replace(/\r\n?/g, '\n')
		.split(/\n(?:[^\S\n]*\n)+/)
		.filter((p) => p.trim() !== '');
}

interface Occurrence {
	debut: number;
	fin: number;
}

/** Toutes les occurrences des formes admises dans un paragraphe, sans chevauchement : à position
    égale la plus longue l'emporte, puis on avance de gauche à droite en écartant toute
    occurrence qui commence avant la fin de la précédente retenue. */
function occurrences(paragraphe: string, cibles: readonly CibleTexte[]): Occurrence[] {
	const recherche = versRecherche(paragraphe);
	const toutes: Occurrence[] = [];
	for (const c of cibles)
		for (const forme of c.formes) {
			const re = regexDe(forme);
			if (!re) continue;
			for (const m of recherche.matchAll(re))
				toutes.push({ debut: m.index, fin: m.index + m[0].length });
		}
	toutes.sort((a, b) => a.debut - b.debut || b.fin - a.fin);
	const retenues: Occurrence[] = [];
	for (const o of toutes)
		if (!retenues.length || o.debut >= retenues[retenues.length - 1].fin) retenues.push(o);
	return retenues;
}

/** La cible apparaît-elle dans l'un des paragraphes ? Testée SEULE : « à » est présent dans
    « à travers » même si, au surlignage, « à travers » l'emporte. */
function estPresente(cible: CibleTexte, recherches: readonly string[]): boolean {
	return cible.formes.some((forme) => {
		const re = regexDe(forme);
		return (
			!!re &&
			recherches.some((r) => {
				re.lastIndex = 0;
				return re.test(r);
			})
		);
	});
}

/* ---------- API ---------- */

/** Cible d'un mot simple : sa forme de référence, puis ses formes fléchies déclarées
    (`formes` : masc./fém. × sing./plur.), sans doublon ni forme vide. */
export function cibleDeMot(mot: Pick<MotInput, 'mot' | 'formes'>): CibleTexte {
	const f = mot.formes;
	const formes = [mot.mot, f?.mascSing, f?.femSing, f?.mascPlur, f?.femPlur]
		.map((x) => x?.trim().normalize('NFC') ?? '')
		.filter((x) => x !== '');
	const libelle = mot.mot.trim().normalize('NFC');
	return { libelle, formes: [...new Set(formes)] };
}

/** Cible d'un verbe paramétré : libellé = infinitif ; formes = formes conjuguées DEMANDÉES
    (une par couple pronom × temps), résolues par l'appelant. Sans forme connue (verbe absent
    du lexique), l'infinitif sert de seule forme admise. */
export function cibleDeVerbe(infinitif: string, formesConjuguees: readonly string[]): CibleTexte {
	const libelle = infinitif.trim().normalize('NFC');
	const formes = [...new Set(formesConjuguees.map((x) => x.trim().normalize('NFC')))].filter(
		(x) => x !== '',
	);
	return { libelle, formes: formes.length ? formes : [libelle] };
}

/** Texte prêt à stocker : NFC, fins de ligne en `\n`, blancs de fin de ligne retirés, suites
    de 3 sauts de ligne ou plus ramenées à une seule ligne vide, blancs de début et de fin du
    texte retirés. Un texte vide (ou fait de blancs) donne `undefined` : « vider le texte »
    revient à ne pas en avoir (critère 8). */
export function normaliserTexteDictee(brut: string | null | undefined): string | undefined {
	if (typeof brut !== 'string') return undefined;
	const texte = brut
		.normalize('NFC')
		.replace(/\r\n?/g, '\n')
		.split('\n')
		.map((ligne) => ligne.replace(/\s+$/u, ''))
		.join('\n')
		.replace(/\n{3,}/g, '\n\n')
		.trim();
	return texte === '' ? undefined : texte;
}

/** Mots de la liste ABSENTS du texte, dans l'ordre des cibles (critère 3). */
export function ciblesAbsentes(texte: string, cibles: readonly CibleTexte[]): CibleTexte[] {
	const recherches = paragraphes(texte).map(versRecherche);
	return cibles.filter((c) => !estPresente(c, recherches));
}

/** Message qui NOMME les mots absents (critère 3), `null` s'il n'en manque aucun. Sans
    tutoiement ni vouvoiement : il sert au formulaire de liste (qui tutoie) comme à l'espace
    encadrant (qui vouvoie). Ex. « 3 mots de la liste n'apparaissent pas dans le texte :
    alors, après et aussi. » */
export function messageMotsAbsents(absents: readonly CibleTexte[]): string | null {
	if (!absents.length) return null;
	const noms = absents.map((c) => c.libelle);
	const liste =
		noms.length === 1 ? noms[0] : `${noms.slice(0, -1).join(', ')} et ${noms[noms.length - 1]}`;
	return absents.length === 1
		? `1 mot de la liste n'apparaît pas dans le texte : ${liste}.`
		: `${absents.length} mots de la liste n'apparaissent pas dans le texte : ${liste}.`;
}

/** Découpe le texte en paragraphes (séparés par au moins une ligne vide), chacun en segments
    alternant texte courant et occurrences de mots de la liste (critère 5). Une forme de
    plusieurs mots (« à travers ») l'emporte sur une forme plus courte qui commence au même
    endroit (« à ») ; deux occurrences ne se chevauchent jamais. Les segments `cible` gardent
    la graphie du texte (majuscule de début de phrase comprise). */
export function segmenterTexte(texte: string, cibles: readonly CibleTexte[]): SegmentTexte[][] {
	return paragraphes(texte).map((p) => {
		const segments: SegmentTexte[] = [];
		let curseur = 0;
		for (const o of occurrences(p, cibles)) {
			if (o.debut > curseur) segments.push({ texte: p.slice(curseur, o.debut), cible: false });
			segments.push({ texte: p.slice(o.debut, o.fin), cible: true });
			curseur = o.fin;
		}
		if (curseur < p.length) segments.push({ texte: p.slice(curseur), cible: false });
		return segments;
	});
}

/** Fin de phrase : ponctuation forte (une ou plusieurs : « ?! », « ... »), guillemet fermant
    éventuel (collé ou après un blanc de la même ligne), puis un blanc ou la fin du texte. */
const FIN_PHRASE = /[.!?…]+(?:[^\S\n]*[»”])?(?=\s|$)/gu;

/** Phrases du texte, dans l'ordre, sans les blancs qui les entourent. Une phrase se termine
    par « . », « ! », « ? » ou « … » (guillemet fermant éventuel compris) suivi d'un blanc ou
    de la fin du texte ; un changement de paragraphe clôt aussi la phrase en cours. */
export function decouperPhrases(texte: string): string[] {
	const phrases: string[] = [];
	for (const p of paragraphes(texte)) {
		let debut = 0;
		for (const m of p.matchAll(FIN_PHRASE)) {
			const fin = m.index + m[0].length;
			phrases.push(p.slice(debut, fin).trim());
			debut = fin;
		}
		phrases.push(p.slice(debut).trim());
	}
	return phrases.filter((x) => x !== '');
}

/** Nombre de mots d'une phrase : jetons séparés par des blancs qui contiennent au moins une
    lettre ou un chiffre (« l'école » et « peut-être » comptent pour un mot ; un tiret de
    dialogue ou un guillemet isolé ne compte pas). */
export function compterMots(phrase: string): number {
	return phrase.split(/\s+/u).filter((jeton) => /[\p{L}\p{N}]/u.test(jeton)).length;
}

/** Nombre d'occurrences de mots de la liste dans un fragment (une phrase, en général), selon
    les mêmes règles que `segmenterTexte` : sans chevauchement, et chaque occurrence compte
    (un mot présent deux fois compte deux fois). */
export function compterOccurrencesCibles(fragment: string, cibles: readonly CibleTexte[]): number {
	return paragraphes(fragment).reduce((n, p) => n + occurrences(p, cibles).length, 0);
}
