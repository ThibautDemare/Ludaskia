/* ============================================================
   Changement de rang des chiffres (#756, crit. 14) — logique PURE, sans DOM.

   Quand un enfant se trompe sur « 2,5 × 10 », on ne lui montre pas seulement « 25 » :
   on lui montre les chiffres qui CHANGENT DE RANG, dans un petit tableau de numération
   avant/après (virgule fixe), et on le dit en une phrase. C'est la lecture par la valeur
   (« chaque chiffre vaut 10 fois plus »), et jamais un geste d'écriture : aucun texte
   produit ici ne dit « on ajoute un zéro » ni « on déplace la virgule », raccourcis qui
   marchent sur les entiers et cassent au premier décimal (2,5 × 10 n'est pas 2,50).

   Ce module porte la DONNÉE (l'opération, `OperationRang`, que l'exercice transporte
   jusqu'à l'item) et ce qu'on en dérive : le tableau ligne par ligne, la forme de chaque
   chiffre d'une ligne à l'autre, la phrase. Le rendu HTML vit dans `ui/changement-rang.ts`.
   ============================================================ */
import { nomRang, parseNombreFr } from './nombres';

/** Rangs du tableau, du plus fort au plus faible. Jamais de millièmes : un décimal du CM1
 *  a au plus deux chiffres après la virgule (crit. 16). */
export type Rang = 'milliers' | 'centaines' | 'dizaines' | 'unites' | 'dixiemes' | 'centiemes';

export const RANGS: readonly Rang[] = [
	'milliers',
	'centaines',
	'dizaines',
	'unites',
	'dixiemes',
	'centiemes',
];

/** L'opération d'un item, en DONNÉE : l'opérande en centièmes (2,5 → 250 ; 45 → 4 500),
 *  le nombre de chiffres écrits après sa virgule, l'opération et le facteur. Le résultat ne
 *  s'y trouve pas : il se calcule, en arithmétique entière (`resultatCentiemes`). */
export interface OperationRang {
	centiemes: number;
	decimales: 0 | 1 | 2;
	op: 'x' | ':';
	par: 10 | 100;
}

/** Une ligne du tableau : le chiffre écrit à ce rang avant et après l'opération, `null`
 *  quand la case est vide. Un zéro nécessaire à l'écriture (le 0 des unités de 0,45) est
 *  bien un chiffre écrit : il vaut 0, pas `null`. */
export interface LigneRang {
	rang: Rang;
	avant: number | null;
	apres: number | null;
}

/** Une case du tableau telle que l'écran la montre : son chiffre, et la FORME qui le suit
 *  d'une ligne à l'autre (0, 1, 2 : rond, carré, pointillé). `forme: null` = zéro qui ne
 *  vient d'aucun chiffre déplacé — le 0 de tête de 0,34, le 0 qui garde la place dans 250. */
export interface CaseRang {
	chiffre: number;
	forme: 0 | 1 | 2 | null;
}

export interface LigneCases {
	rang: Rang;
	avant: CaseRang | null;
	apres: CaseRang | null;
}

/* Les trois formes, attribuées à tour de rôle aux chiffres déplacés. */
const FORMES = [0, 1, 2] as const;

/** Écriture CANONIQUE d'un nombre de centièmes, sans zéro final : 2 500 → « 25 »,
 *  32 → « 0,32 », 340 → « 3,4 », 7 → « 0,07 ». */
export function ecritureCentiemes(centiemes: number): string {
	const ent = Math.floor(centiemes / 100);
	const dec = String(centiemes % 100)
		.padStart(2, '0')
		.replace(/0+$/, '');
	return dec ? `${ent},${dec}` : String(ent);
}

/** Nombre de chiffres après la virgule de l'écriture canonique : 4 500 → 0 (45),
 *  250 → 1 (2,5), 7 → 2 (0,07). `OperationRang.decimales` doit le redire. */
export const decimalesDe = (centiemes: number): 0 | 1 | 2 =>
	centiemes % 100 === 0 ? 0 : centiemes % 10 === 0 ? 1 : 2;

/** Résultat de l'opération, en centièmes. Non entier quand le quotient aurait plus de deux
 *  chiffres après la virgule : c'est `estDansLeDomaine` (la leçon) qui l'écarte. */
export function resultatCentiemes(o: OperationRang): number {
	return o.op === 'x' ? o.centiemes * o.par : o.centiemes / o.par;
}

/** Signe affiché de l'opération. */
export const signeOperation = (o: OperationRang): string => (o.op === 'x' ? '×' : '÷');

/** De combien de rangs chaque chiffre se décale (en index de `RANGS`) : vers les rangs FORTS
 *  (index plus petit) pour une multiplication, vers les faibles pour une division. */
export function decalageRang(o: OperationRang): number {
	const pas = o.par === 10 ? 1 : 2;
	return o.op === 'x' ? -pas : pas;
}

/* Chiffre écrit à chaque rang dans l'écriture canonique, ou `null` si la case est vide. */
function chiffresParRang(centiemes: number): Record<Rang, number | null> {
	const [ent, dec = ''] = ecritureCentiemes(centiemes).split(',');
	const auRang = (r: Rang): number | null => {
		const i = RANGS.indexOf(r);
		const iUnites = RANGS.indexOf('unites');
		if (i <= iUnites) {
			const k = ent.length - 1 - (iUnites - i);
			return k >= 0 ? Number(ent[k]) : null;
		}
		const k = i - iUnites - 1;
		return k < dec.length ? Number(dec[k]) : null;
	};
	return {
		milliers: auRang('milliers'),
		centaines: auRang('centaines'),
		dizaines: auRang('dizaines'),
		unites: auRang('unites'),
		dixiemes: auRang('dixiemes'),
		centiemes: auRang('centiemes'),
	};
}

/** Le tableau avant/après : une ligne par rang affiché, du plus fort au plus faible, du
 *  premier au dernier rang où un chiffre est écrit (avant OU après), sans trou. Un nombre
 *  qui dépasserait les milliers n'a pas de case : la leçon ne le produit pas. */
export function tableauChangementRang(o: OperationRang): LigneRang[] {
	const avant = chiffresParRang(o.centiemes);
	const apres = chiffresParRang(resultatCentiemes(o));
	const occupes = RANGS.map((_, i) => i).filter(
		(i) => avant[RANGS[i]] !== null || apres[RANGS[i]] !== null,
	);
	if (occupes.length === 0) return [];
	const lignes: LigneRang[] = [];
	for (let i = occupes[0]; i <= occupes[occupes.length - 1]; i++) {
		const rang = RANGS[i];
		lignes.push({ rang, avant: avant[rang], apres: apres[rang] });
	}
	return lignes;
}

/** Le même tableau, chaque chiffre DÉPLACÉ portant sa forme sur les deux lignes (la couleur
 *  n'est jamais le seul indice, avis `designer-ux-enfant`). Porte une forme tout chiffre de
 *  l'opérande qui n'est pas un zéro de tête ET dont la case d'arrivée est écrite : un 0 qui
 *  bouge (4,05 × 10) en a une, le 0 final d'un entier divisé par 100 (40 ÷ 100 = 0,4) n'en a
 *  pas, puisque l'écriture du résultat laisse sa colonne d'arrivée vide. Un zéro qui ne fait
 *  que garder la place (250, 0,45) reste sans forme. Formes dans l'ordre, du rang le plus
 *  fort au plus faible. */
export function casesChangementRang(o: OperationRang): LigneCases[] {
	const lignes = tableauChangementRang(o);
	const d = decalageRang(o);
	const apresDe = new Map(lignes.map((l) => [l.rang, l.apres]));
	const formeAvant = new Map<Rang, 0 | 1 | 2>();
	let k = 0;
	let significatif = false;
	for (const l of lignes) {
		if (l.avant === null) continue;
		if (l.avant !== 0) significatif = true;
		const cible = RANGS[RANGS.indexOf(l.rang) + d];
		const arriveeEcrite = cible !== undefined && (apresDe.get(cible) ?? null) !== null;
		if (!significatif || !arriveeEcrite) continue;
		formeAvant.set(l.rang, FORMES[k % FORMES.length]);
		k++;
	}
	const formeApres = new Map<Rang, 0 | 1 | 2>();
	for (const [rang, forme] of formeAvant) {
		const cible = RANGS[RANGS.indexOf(rang) + d];
		if (cible) formeApres.set(cible, forme);
	}
	const enCase = (chiffre: number | null, forme: 0 | 1 | 2 | undefined): CaseRang | null =>
		chiffre === null ? null : { chiffre, forme: forme ?? null };
	return lignes.map((l) => ({
		rang: l.rang,
		avant: enCase(l.avant, formeAvant.get(l.rang)),
		apres: enCase(l.apres, formeApres.get(l.rang)),
	}));
}

/** Nombre de chiffres qui portent une forme : trois au plus, il n'y a que trois formes. */
export const nbFormes = (o: OperationRang): number =>
	casesChangementRang(o).filter((l) => l.avant !== null && l.avant.forme !== null).length;

/* Nom d'un rang, accordé à la quantité (« 1 unité », « 0 unité », « 5 unités »). Les rangs
   entiers viennent de la table partagée (`core/nombres.ts`) ; les rangs décimaux sont ici. */
function quantite(n: number, rang: Rang): string {
	const pluriel = n > 1;
	if (rang === 'dixiemes') return `${n} ${pluriel ? 'dixièmes' : 'dixième'}`;
	if (rang === 'centiemes') return `${n} ${pluriel ? 'centièmes' : 'centième'}`;
	const index = RANGS.indexOf('unites') - RANGS.indexOf(rang);
	return `${n} ${nomRang(index, pluriel) ?? ''}`.trim();
}

/* Nom d'un rang au singulier, pour dire qu'il est vide (« pas d'unité », « ni dixième »). */
const NOM_SINGULIER: Record<Rang, string> = {
	milliers: 'millier',
	centaines: 'centaine',
	dizaines: 'dizaine',
	unites: 'unité',
	dixiemes: 'dixième',
	centiemes: 'centième',
};

/** Nom d'un rang au pluriel : en-tête de colonne du tableau (`ui/changement-rang.ts`) et
 *  phrase (« le 0 des dixièmes passe aux unités »). Jamais d'abréviation (« U », « d »). */
export const nomPluriel = (rang: Rang): string => `${NOM_SINGULIER[rang]}s`;

/** La phrase sous le tableau. Elle donne le calcul et son résultat, le facteur (« 10 fois
 *  plus »), et chaque chiffre déplacé avec son rang d'avant et d'après. Un 0 qui change de
 *  colonne est nommé à part (« le 0 des dixièmes passe aux unités ») : « les 0 dixièmes
 *  deviennent 0 unités » ne se lit pas. Les zéros qui gardent la place (250, 0,45, 0,07) sont
 *  dits par le rang VIDE (« Il n'y a pas d'unité : on écrit 0 pour garder la place. ») et
 *  jamais par « il reste », qui ferait croire qu'il reste quelque chose.
 *
 *  `reponseDonnee` : la réponse de l'enfant. Quand elle a la VALEUR de l'opérande, écrite avec
 *  un zéro final après la virgule (2,50 pour 2,5 × 10 — l'erreur « des zéros »), une phrase de
 *  plus dit que c'est le même nombre. Une autre erreur, ou pas de réponse : rien de plus. */
export function explicationChangementRang(o: OperationRang, reponseDonnee?: string): string {
	const operande = ecritureCentiemes(o.centiemes);
	const resultat = resultatCentiemes(o);
	const phrases = [`${operande} ${signeOperation(o)} ${o.par} = ${ecritureCentiemes(resultat)}.`];
	const cases = casesChangementRang(o);
	const d = decalageRang(o);
	const deplacements: string[] = [];
	for (const l of cases) {
		if (!l.avant || l.avant.forme === null) continue;
		const cible = RANGS[RANGS.indexOf(l.rang) + d];
		if (!cible) continue;
		const c = l.avant.chiffre;
		deplacements.push(
			c === 0
				? `le 0 des ${nomPluriel(l.rang)} passe aux ${nomPluriel(cible)}`
				: c === 1
					? `${quantite(1, l.rang)} devient ${quantite(1, cible)}`
					: `les ${quantite(c, l.rang)} deviennent ${quantite(c, cible)}`,
		);
	}
	phrases.push(
		`Chaque chiffre vaut ${o.par} fois ${o.op === 'x' ? 'plus' : 'moins'} : ${deplacements.join(', ')}.`,
	);
	const places = cases.filter((l) => l.apres && l.apres.chiffre === 0 && l.apres.forme === null);
	if (places.length) phrases.push(phraseGardePlace(places.map((l) => l.rang)));
	const meme = phraseMemeNombre(o, reponseDonnee);
	if (meme) phrases.push(meme);
	return phrases.join(' ');
}

/* « Il n'y a pas d'unité : on écrit 0 pour garder la place. » ; à plusieurs rangs vides,
   « Il n'y a ni unité ni dixième : on écrit des 0 pour garder la place. » */
function phraseGardePlace(rangs: Rang[]): string {
	const noms = rangs.map((r) => NOM_SINGULIER[r]);
	if (noms.length === 1) {
		const de = /^[aeiouéè]/.test(noms[0]) ? "d'" : 'de ';
		return `Il n'y a pas ${de}${noms[0]} : on écrit 0 pour garder la place.`;
	}
	return `Il n'y a ni ${noms.join(' ni ')} : on écrit des 0 pour garder la place.`;
}

/* « 2,50, c'est le même nombre que 2,5. » — pour une multiplication seulement : écrire un
   zéro après le dernier chiffre ne multiplie pas. Seulement si la réponse a la valeur de
   l'opérande ET finit par un zéro après la virgule : « 02,5 » ou « +2,5 » ont bien cette
   valeur, mais ce n'est pas l'erreur des zéros, et la phrase n'y aurait pas de sens. La
   réponse est rappelée avec la virgule française, même si l'enfant a tapé un point. */
function phraseMemeNombre(o: OperationRang, reponseDonnee?: string): string | null {
	if (o.op !== 'x' || reponseDonnee === undefined) return null;
	const ecrite = reponseDonnee.trim().replace('.', ',');
	if (!/,\d*0$/.test(ecrite)) return null;
	const v = parseNombreFr(reponseDonnee);
	if (!Number.isFinite(v) || Math.abs(v * 100 - o.centiemes) > 1e-6) return null;
	const operande = ecritureCentiemes(o.centiemes);
	const zeros = /0+$/.exec(ecrite)?.[0].length ?? 0;
	return `${ecrite}, c'est le même nombre que ${operande}. Écrire ${zeros > 1 ? 'des zéros' : 'un zéro'} ici ne multiplie pas.`;
}

/** Le sens du déplacement, en mots (« 1 colonne vers la gauche »), et sa flèche. */
export function sensChangementRang(o: OperationRang): { fleche: string; texte: string } {
	const n = o.par === 10 ? 1 : 2;
	const gauche = o.op === 'x';
	return {
		fleche: gauche ? '←' : '→',
		texte: `${n} colonne${n > 1 ? 's' : ''} vers la ${gauche ? 'gauche' : 'droite'}`,
	};
}

/* 10 000, en centièmes : le premier nombre qui n'a plus de case dans le tableau. */
const DIX_MILLE_CENTIEMES = 1_000_000;

/** Le nombre a-t-il plus de rangs que ce que montre un tableau (au-delà des milliers) ? */
export const depasseLesMilliers = (centiemes: number): boolean => centiemes >= DIX_MILLE_CENTIEMES;
