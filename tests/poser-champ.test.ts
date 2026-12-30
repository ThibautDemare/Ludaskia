/* ============================================================
   `poserChamp` : un champ et ce qui le suit ne se séparent pas en fin de ligne (#758, E3 de
   #826 tranche B, relectures du 30/12).

   Les lignes d'item sont des rangées flex à retour à la ligne : un champ et le texte qui le
   suit y sont deux éléments distincts, que le flex peut séparer. Depuis #758, un champ suivi
   de son UNITÉ (« @ € », « @ cm ») est posé avec elle dans un même `.champ-unite`. E3 étend
   la règle, de façon générique, au champ suivi du DERNIER MOT de l'énoncé (« … ? @ formes ») ;
   « formes » n'entre pas pour autant dans la liste des unités.

   Tenu ici, sur le balisage rendu :
   - champ + mot final dans un même `.champ-unite`, le champ d'abord, le mot une seule fois ;
   - un mot qui n'est pas le dernier de l'énoncé, ou suivi d'une ponctuation (« Il monte
     @ l'échelle. »), ne change rien : le champ prend la place du `@`, sans plus ;
   - les unités, elles, restent posées exactement comme avant E3.
   ============================================================ */
import { describe, it, expect } from 'vitest';
import { enonceTexte, poserChamp } from '../src/core/items';
import { brut } from '../src/core/html';

const CHAMP = brut('<input class="ans" data-answer="7">');

const sansInsecable = (s: string): string => s.replace(/[\u00a0\u202f]/g, ' ');
const poser = (texte: string): string => poserChamp(enonceTexte(texte), CHAMP).balisage;
function dom(balisage: string): HTMLElement {
	const div = document.createElement('div');
	div.innerHTML = balisage;
	return div;
}
const occurrences = (texte: string, mot: string): number =>
	sansInsecable(texte)
		.split(/[^\p{L}]+/u)
		.filter((m) => m === mot).length;

describe('E3 : un champ suivi du dernier mot de l’énoncé est posé avec lui', () => {
	it.each([
		["Combien de formes à l'étape 4 ? @ formes", 'formes'],
		["Combien de formes à l'étape 5 ?\u00a0@\u00a0formes", 'formes'],
		['Il en reste @ billes', 'billes'],
	])('« %s » : le champ et « %s » dans un même `.champ-unite`', (texte, mot) => {
		const d = dom(poser(texte));
		const blocs = [...d.querySelectorAll('.champ-unite')];
		expect(blocs.length, d.innerHTML).toBe(1);
		const bloc = blocs[0];
		expect(bloc.querySelector('input.ans'), 'champ hors du bloc').not.toBeNull();
		expect(sansInsecable(bloc.textContent ?? '').trim()).toBe(mot);
		// Le champ d'abord, le mot ensuite, et le mot n'est ni perdu ni doublé.
		expect(bloc.innerHTML.indexOf('<input')).toBeLessThan(bloc.innerHTML.indexOf(mot));
		expect(occurrences(d.textContent ?? '', mot)).toBe(occurrences(texte, mot));
		expect(d.textContent ?? '').not.toContain('@');
	});
});

describe('E3, ce qui ne change pas : le champ prend la place du `@`, sans plus', () => {
	it.each([
		["Il monte @ l'échelle."],
		['Il y a @ formes dans le sac.'],
		['Combien en reste-t-il ? @'],
		['@ et 3 font 10.'],
	])('« %s » : aucun `.champ-unite`, le reste de l’énoncé intact', (texte) => {
		const rendu = poser(texte);
		expect(rendu).not.toContain('champ-unite');
		expect(rendu).toBe(enonceTexte(texte).balisage.replace('@', CHAMP.balisage));
	});
});

describe('E3, les unités : posées exactement comme avant (#758)', () => {
	// Sortie d'avant E3, écrite en clair : le champ, puis le symbole dans son élément.
	const bloc = (symbole: string): string =>
		`<span class="champ-unite">${CHAMP.balisage}<span class="champ-unite-symbole">${symbole}</span></span>`;
	it.each([
		['Combien te reste-t-il ? @ €', /@ €/, '€'],
		['3 m = @ cm', /@ cm/, 'cm'],
		['Il a @ c.', /@ c/, 'c'],
	] as const)('« %s » : inchangé', (texte, trou, symbole) => {
		expect(poser(texte)).toBe(enonceTexte(texte).balisage.replace(trou, bloc(symbole)));
	});
});
