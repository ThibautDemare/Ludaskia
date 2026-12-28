/* ============================================================
   Énoncé d'écran en un seul bloc (#757, relecture accessibilité C2) : `enonceEcranHTML`.

   Les conteneurs d'énoncé d'écran sont en `display: flex` (`.sprint-q`, `.rev-q`,
   `.bp-enonce`). Un énoncé à mot en gras (`**…**` rendu en `<strong>`) y devenait trois
   blocs (avant le gras, le gras, la suite), chacun passant à la ligne de son côté.
   Exigences, dérivées de ce problème et non de la fonction :
   - avec du gras dans le TEXTE : un seul enfant, `span.enonce-bloc`, qui contient tout,
     le champ posé à l'emplacement du `@`, entre le texte qui le précède et celui qui le
     suit ;
   - sans gras : rien ne change pour les autres leçons, le HTML est exactement celui
     d'avant (`poserAuTrou(enonceTexte(…))`, ce que les runners posaient) ;
   - des `**` dans le CHAMP seulement (une réponse, une vue riche) ne déclenchent rien :
     c'est l'énoncé qui se coupe, pas le champ ;
   - le résultat ne dépend pas des appels précédents (un motif à drapeau `g` lu avec
     `test` garderait son `lastIndex` d'un appel à l'autre).

   Verts dès l'écriture (le code existe) : la preuve qu'ils mordent est dans le dernier
   bloc, où les MÊMES contrôles sont joués sur des copies locales fautives de la
   fonction, chacune attrapée par le contrôle qui la vise.
   ============================================================ */
import { describe, it, expect } from 'vitest';
import { enonceEcranHTML, enonceTexte, poserAuTrou } from '../src/core/items';
import { html, type SafeHtml } from '../src/core/html';

type EnonceEcran = (text: string, champ: SafeHtml) => SafeHtml;

const CHAMP = html`<input class="ans" data-answer="mange">`;
/** Un champ dont le balisage porte des `**` et un `<strong>` : une vue de réponse riche. */
const CHAMP_GRAS = html`<span class="champ"><strong>**chat**</strong></span>`;

function dom(balisage: string): HTMLElement {
	const racine = document.createElement('div');
	racine.innerHTML = balisage;
	return racine;
}

/** Le texte lu avant et après le premier élément qui satisfait `estChamp`, dans l'ordre du
    document, sous `racine`. `null` si aucun champ. */
function autourDuChamp(
	racine: Element,
	estChamp: (e: Element) => boolean,
): { avant: string; apres: string } | null {
	const avant: string[] = [];
	const apres: string[] = [];
	let vu = false;
	let trouve = false;
	const parcourir = (n: Node): void => {
		if (n instanceof Element && !vu && estChamp(n)) {
			vu = true;
			trouve = true;
			return;
		}
		if (n.nodeType === 3) (vu ? apres : avant).push(n.textContent ?? '');
		n.childNodes.forEach(parcourir);
	};
	racine.childNodes.forEach(parcourir);
	return trouve ? { avant: avant.join(''), apres: apres.join('') } : null;
}

const estInput = (e: Element): boolean => e.tagName.toLowerCase() === 'input';

/* Énoncés d'épreuve. Les « sans gras » couvrent ce que `enonceTexte` sait déjà enrichir
   (fraction, grand nombre) et un `**` orphelin, qui ne produit aucun gras. */
const AVEC_GRAS = [
	{ text: 'Le chat **mange** la @ souris.', avant: 'Le chat mange la ', apres: ' souris.' },
	{
		text: '« Léa regarde **Paul**. » Quelle phrase convient ? @',
		avant: '« Léa regarde Paul. » Quelle phrase convient ? ',
		apres: '',
	},
	{ text: '@ : le **contraire** de grand', avant: '', apres: ' : le contraire de grand' },
];
const SANS_GRAS = [
	'Le chat mange la @ souris.',
	'Combien font 3/4 + 1/4 ? @',
	'Écris 1\u202f250\u202f000 en lettres : @',
	'Calcule 2 ** 3 = @',
	'Sans trou du tout.',
];

/** Défauts d'une implémentation d'`enonceEcranHTML` face aux exigences de l'en-tête. */
function defauts(f: EnonceEcran): string[] {
	const d: string[] = [];
	for (const { text, avant, apres } of AVEC_GRAS) {
		const racine = dom(f(text, CHAMP).balisage);
		const enfants = [...racine.childNodes].filter(
			(n) => !(n.nodeType === 3 && (n.textContent ?? '').trim() === ''),
		);
		const bloc = enfants[0];
		if (
			enfants.length !== 1 ||
			!(bloc instanceof Element) ||
			bloc.tagName.toLowerCase() !== 'span' ||
			!bloc.classList.contains('enonce-bloc')
		) {
			d.push(`bloc : « ${text} » ne tient pas dans un seul span.enonce-bloc`);
			continue;
		}
		if (bloc.querySelectorAll('strong').length !== 1) d.push(`gras : « ${text} »`);
		const autour = autourDuChamp(bloc, estInput);
		if (!autour) d.push(`champ : absent du bloc pour « ${text} »`);
		else if (autour.avant !== avant || autour.apres !== apres) {
			d.push(`place : « ${autour.avant} » [champ] « ${autour.apres} » pour « ${text} »`);
		}
		if ((bloc.textContent ?? '').includes('@')) d.push(`arobase : « ${text} »`);
	}
	for (const text of SANS_GRAS) {
		const attendu = poserAuTrou(enonceTexte(text), '@', CHAMP).balisage;
		if (f(text, CHAMP).balisage !== attendu) d.push(`sans gras : « ${text} » a changé`);
	}
	// Des `**` dans le champ seulement : comme sans gras.
	const text = 'Recopie le mot : @';
	if (f(text, CHAMP_GRAS).balisage !== poserAuTrou(enonceTexte(text), '@', CHAMP_GRAS).balisage) {
		d.push('champ gras : enveloppé alors que le texte n’a pas de gras');
	}
	// Indépendance des appels : le même énoncé à gras, deux fois de suite, puis après un
	// énoncé sans gras.
	const g = AVEC_GRAS[0].text;
	const premier = f(g, CHAMP).balisage;
	if (f(g, CHAMP).balisage !== premier) d.push('appels : le deuxième appel diffère du premier');
	f(SANS_GRAS[0], CHAMP);
	if (f(g, CHAMP).balisage !== premier) d.push('appels : un appel précédent change le résultat');
	return d;
}

describe('enonceEcranHTML : un énoncé d’écran à gras tient en un bloc (#757)', () => {
	it('avec gras, un seul span.enonce-bloc, champ à son @ ; sans gras, HTML inchangé ; ** du champ ignorés ; appels indépendants', () => {
		expect(defauts(enonceEcranHTML)).toEqual([]);
	});
});

/* ============================================================
   Preuve que les contrôles mordent : des copies locales FAUTIVES de la fonction.
   ============================================================ */

const cle = (d: string[]): string[] => [...new Set(d.map((x) => x.split(' :')[0]))].sort();
const MOTIF = /\*\*(.+?)\*\*/g;
const enveloppe = (pose: SafeHtml): SafeHtml => html`<span class="enonce-bloc">${pose}</span>`;

describe('Témoins : chaque contrôle attrape la copie fautive qui le vise', () => {
	it('motif à drapeau g lu avec test : l’appel suivant change de résultat', () => {
		const mutant: EnonceEcran = (text, champ) => {
			const pose = poserAuTrou(enonceTexte(text), '@', champ);
			return MOTIF.test(text) ? enveloppe(pose) : pose;
		};
		expect(cle(defauts(mutant))).toContain('appels');
		MOTIF.lastIndex = 0;
	});

	it('test lu sur le HTML posé (champ compris) : un champ à ** est enveloppé', () => {
		const mutant: EnonceEcran = (text, champ) => {
			const pose = poserAuTrou(enonceTexte(text), '@', champ);
			return /<strong>/u.test(pose.balisage) ? enveloppe(pose) : pose;
		};
		expect(cle(defauts(mutant))).toEqual(['champ gras']);
	});

	it('enveloppe systématique : les énoncés sans gras changent', () => {
		const mutant: EnonceEcran = (text, champ) =>
			enveloppe(poserAuTrou(enonceTexte(text), '@', champ));
		// Le champ à ** est enveloppé lui aussi : il n'est plus « comme sans gras ».
		expect(cle(defauts(mutant))).toEqual(['champ gras', 'sans gras']);
	});

	it('champ posé hors du bloc : signalé', () => {
		const mutant: EnonceEcran = (text, champ) => {
			if (text.search(/\*\*(.+?)\*\*/u) < 0) return poserAuTrou(enonceTexte(text), '@', champ);
			return html`<span class="enonce-bloc">${enonceTexte(text.replace('@', ''))}</span>${champ}`;
		};
		expect(cle(defauts(mutant))).toContain('bloc');
	});

	it('champ dans le bloc mais pas au @ (ajouté en fin) : signalé', () => {
		const mutant: EnonceEcran = (text, champ) => {
			if (text.search(/\*\*(.+?)\*\*/u) < 0) return poserAuTrou(enonceTexte(text), '@', champ);
			return html`<span class="enonce-bloc">${enonceTexte(text.replace('@', ''))}${champ}</span>`;
		};
		expect(cle(defauts(mutant))).toContain('place');
	});

	it('aucune enveloppe (l’état d’avant #757) : signalé', () => {
		const mutant: EnonceEcran = (text, champ) => poserAuTrou(enonceTexte(text), '@', champ);
		expect(cle(defauts(mutant))).toEqual(['bloc']);
	});
});
