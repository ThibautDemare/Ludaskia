/* ============================================================
   Division posée (#801) sur PAPIER : la potence d'une fiche ou d'un bilan imprimé
   (critère 12).
   ------------------------------------------------------------
   La feuille ne doit pas trahir le nombre d'étapes : sous le dividende, une zone d'écriture
   à nombre FIXE de rangées, le même pour toute division de la fiche — celui d'un dividende
   de 4 chiffres pris un chiffre à la fois (4 étapes, 8 rangées). Le premier dividende
   partiel, désigné à l'écran en touchant ses chiffres, se souligne à la main sur papier.
   Le corrigé remplit la même potence, forme courte pour un 0 au quotient (sans la ligne
   facultative « 0 × d = 0 »), et écrit l'égalité de la division.

   Ce qui distingue la feuille du corrigé n'est porté QUE par des éléments `.posee-corrige`
   ou `.ans-corrige` (valeurs, signes « − », trait sous chaque produit) : la règle du gate
   d'impression (critère 22, `tests/impression-gate.test.ts`) qui compare les énoncés.
   ============================================================ */
import { html, joindre, attribut, VIDE, type SafeHtml } from './html';
import {
	colonneBarre,
	colonnePartiel,
	colonneQuotient,
	egaliteDivision,
	resolutionDivision,
} from './division-posee';

/** Étapes réservées sur la feuille, quelle que soit la division (critère 12). */
export const ETAPES_PAPIER = 4;

const place = (rangee: number | string, colonne: number | string): string =>
	`grid-row: ${rangee}; grid-column: ${colonne}`;

/** La potence de `D ÷ v` sur papier : vide, ou complète au corrigé. */
export function potencePapierHTML(D: number, v: number, corrige: boolean): SafeHtml {
	const chiffres = String(D).split('');
	const n = chiffres.length;
	const rangees = 1 + 2 * ETAPES_PAPIER;
	const style = `grid-template-columns: repeat(${n}, var(--posee-col)) 3px repeat(${n}, var(--posee-col)); grid-template-rows: repeat(${rangees}, var(--posee-case))`;
	const fixes = joindre([
		...chiffres.map(
			(c, j) =>
				html`<span class="div-chiffre-papier"${attribut('style', place(1, j + 1))}>${c}</span>`,
		),
		html`<span class="div-barre"${attribut('style', place('1 / span 2', colonneBarre(n)))}></span>`,
		html`<span class="div-diviseur"${attribut('style', place(1, `${colonneQuotient(n, 0)} / -1`))}>${v}</span>`,
		// Lignes d'écriture sous le dividende : autant pour toutes les divisions.
		...Array.from(
			{ length: rangees - 1 },
			(_, i) =>
				html`<span class="div-ligne-papier"${attribut('style', place(i + 2, `1 / ${n + 1}`))}></span>`,
		),
	]);
	const potence = html`<div class="posee div-potence div-potence--papier"${attribut('style', style)}>${fixes}${corrige ? remplissage(D, v) : VIDE}</div>`;
	if (!corrige) return potence;
	return html`${potence}<p class="div-egalite-papier"><span class="ans-corrige">${egaliteDivision(D, v)}</span></p>`;
}

/* Un nombre du corrigé, un chiffre par colonne, son dernier chiffre sous la colonne `c`
   (0 = premier chiffre du dividende) : les chiffres restent alignés sur ceux du dividende,
   comme sur un cahier à carreaux. `moins` : le signe de la soustraction, devant. */
function enColonnes(
	valeur: number,
	c: number,
	rangee: number,
	classe: string,
	moins = false,
): SafeHtml[] {
	const ch = String(valeur).split('');
	return ch.map(
		(d, j) =>
			html`<span class="posee-corrige ${classe}"${attribut('style', place(rangee, c - ch.length + j + 2))}>${moins && j === 0 ? html`<span class="div-moins">−</span>` : VIDE}${d}</span>`,
	);
}

/* Les valeurs du corrigé, posées comme on les écrit à la main : chaque soustraction sous
   la précédente, et rien sous un 0 du quotient (forme courte) — le chiffre abaissé rejoint
   alors le reste déjà écrit. 4 étapes au plus, dont au moins une soustraction : jamais
   plus de 8 rangées sous le dividende. */
function remplissage(D: number, v: number): SafeHtml {
	const n = String(D).length;
	const s = resolutionDivision(D, v);
	const cases: SafeHtml[] = [];
	// Rangée du prochain produit ; le reste s'écrit juste en dessous.
	let rangee = 2;
	s.etapes.forEach((e, i) => {
		const c = colonnePartiel(s.k, i);
		cases.push(
			html`<span class="posee-corrige div-q-papier"${attribut('style', place(2, colonneQuotient(n, i)))}>${e.q}</span>`,
		);
		if (e.q !== 0) {
			cases.push(
				...enColonnes(e.p, c, rangee, 'div-p-papier', true),
				...enColonnes(e.r, c, rangee + 1, 'div-r-papier'),
			);
			rangee += 2;
		}
		if (e.b !== undefined)
			cases.push(
				html`<span class="posee-corrige div-b-papier"${attribut('style', place(rangee - 1, c + 2))}>${e.b}</span>`,
			);
	});
	return joindre(cases);
}
