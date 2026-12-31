/* ============================================================
   Gate A6 (SC 1.1.1, relecture accessibilité de #762, règle #585) : aucun `content:` de
   feuille SCSS ne fait lire un glyphe à un lecteur d'écran.

   Un pseudo-élément `::before { content: '✗' }` entre dans le nom accessible : selon le
   lecteur, l'enfant entend « croix de multiplication », « triangle noir pointant vers la
   droite »… Correctif : un texte de remplacement, `content: '✗' / ''` (vide quand le sens
   est déjà porté ailleurs, par le texte ou un attribut ARIA).

   Ce qui compte comme GLYPHE : tout caractère hors ASCII (au-delà de U+007E) qui n'est ni
   une espace (`\s` Unicode : insécable U+00A0, fine U+202F…), ni un caractère de format
   invisible (`\p{Cf}`). Les échappements CSS sont décodés avant : `'\2713'` est une coche.
   L'ASCII n'en est pas (`','`, `'?'`, `counter(…)`) : de la ponctuation que les lecteurs
   taisent à leur réglage par défaut, ou du texte voulu. Les guillemets typographiques
   (« » “ ”) ne sont PAS exemptés : aucune feuille ne les génère aujourd'hui, et un guillemet
   produit par CSS pour encadrer une citation aurait, lui, un sens à dire : ce cas se
   jugera s'il arrive, il ne s'exempte pas d'avance.

   Ce qui est ACCEPTÉ :
   - un texte de remplacement sans glyphe après `/` (vide dans tous les cas actuels) ;
   - le REPLI : une déclaration sans remplacement suivie, dans la même règle, d'une autre
     `content` qui en a un. Un moteur qui ignore la syntaxe `/ ''` garde la première ; les
     autres prennent la seconde (motif commenté dans `catalog.scss`).
   Les déclarations sont lues par `declarations` (`aide-scss.ts`) : commentaires retirés,
   `justify-content` et consorts distincts de `content`.
   ============================================================ */
import { describe, expect, it } from 'vitest';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { declarations, type Declaration } from './aide-scss';

const RACINE = 'src/styles';

function feuilles(dir: string): string[] {
	return readdirSync(dir).flatMap((nom) => {
		const chemin = join(dir, nom);
		if (statSync(chemin).isDirectory()) return feuilles(chemin);
		return nom.endsWith('.scss') ? [chemin.replace(/\\/g, '/')] : [];
	});
}

/** Chaînes entre guillemets d'une valeur, échappements CSS décodés. */
function chaines(valeur: string): string[] {
	const trouvees: string[] = [];
	const re = /(['"])((?:\\[\s\S]|(?!\1)[^\\])*)\1/g;
	for (const m of valeur.matchAll(re)) {
		trouvees.push(
			m[2].replace(/\\(?:([0-9a-fA-F]{1,6})\s?|(\r\n|\n)|([\s\S]))/g, (_, hex, nl, autre) =>
				hex ? String.fromCodePoint(parseInt(hex, 16)) : nl ? '' : autre,
			),
		);
	}
	return trouvees;
}

/** Valeur coupée au `/` de premier niveau : contenu, puis texte de remplacement. */
function couper(valeur: string): { contenu: string; remplacement: string | null } {
	let guillemet = '';
	let profondeur = 0;
	for (let i = 0; i < valeur.length; i++) {
		const c = valeur[i];
		if (guillemet) {
			if (c === '\\') i++;
			else if (c === guillemet) guillemet = '';
		} else if (c === '"' || c === "'") guillemet = c;
		else if (c === '(') profondeur++;
		else if (c === ')') profondeur--;
		else if (c === '/' && profondeur === 0)
			return { contenu: valeur.slice(0, i), remplacement: valeur.slice(i + 1) };
	}
	return { contenu: valeur, remplacement: null };
}

const estGlyphe = (ch: string): boolean =>
	(ch.codePointAt(0) ?? 0) > 0x7e && !/[\s\p{Cf}]/u.test(ch);

const glyphes = (s: string[]): string[] => [...s.join('')].filter(estGlyphe);

/** Remplacement présent et sans glyphe lui-même. */
function remplacementValable(d: Declaration): boolean {
	const { remplacement } = couper(d.valeur);
	return remplacement !== null && glyphes(chaines(remplacement)).length === 0;
}

const memeRegle = (a: Declaration, b: Declaration): boolean =>
	a.fichier === b.fichier &&
	a.selecteurs.join(',') === b.selecteurs.join(',') &&
	a.conditions.join(',') === b.conditions.join(',');

/** Déclarations `content` qui feraient lire un glyphe, en `fichier:ligne  valeur`. */
function fautes(decls: readonly Declaration[]): string[] {
	return decls.flatMap((d, k) => {
		if (d.propriete !== 'content') return [];
		const lus = glyphes(chaines(couper(d.valeur).contenu));
		if (lus.length === 0 || remplacementValable(d)) return [];
		const suivante = decls[k + 1];
		if (
			suivante &&
			suivante.propriete === 'content' &&
			memeRegle(d, suivante) &&
			remplacementValable(suivante)
		)
			return [];
		return [`${d.fichier}:${d.ligne}  content: ${d.valeur}`];
	});
}

describe('A6 (SC 1.1.1) : aucun glyphe lu depuis un `content:` de feuille SCSS', () => {
	it('témoin : le détecteur signale les glyphes sans remplacement, et rien d’autre', () => {
		const temoin = [
			/* 1 */ ".croix::after { content: '✗'; }",
			/* 2 */ ".coche::before { content: '\\2713'; }",
			/* 3 */ ".chevron::before { content: '▸ '; }",
			/* 4 */ ".croix-muette::after { content: '✗' / ''; }",
			/* 5 */ '.boite { justify-content: center; align-content: start; }',
			/* 6 */ ".rang::before { content: counter(n) '.'; }",
			/* 7 */ ".blanc::before { content: '\\00a0'; }",
			/* 8 */ ".virgule::after { content: ','; }",
			/* 9 */ "/* content: '▸'; */ .x { color: red; } // content: '▾';",
			/* 10 */ ".repli::before { content: '✓\\00a0'; content: '✓\\00a0' / ''; }",
			/* 11 */ ".repli-casse::before { content: '✓'; color: red; }",
			/* 12 */ ".alt-glyphe::before { content: '·' / '·'; }",
			/* 13 */ '.multi::after {',
			/* 14 */ '  content:',
			/* 15 */ "    '★';",
			/* 16 */ '}',
		].join('\n');
		expect(fautes(declarations('temoin.scss', temoin)).map((f) => f.split('  ')[0])).toEqual([
			'temoin.scss:1',
			'temoin.scss:2',
			'temoin.scss:3',
			'temoin.scss:11',
			'temoin.scss:12',
			'temoin.scss:14',
		]);
	});

	it('A6 : les feuilles de src/styles ne font lire aucun glyphe', () => {
		const toutes = feuilles(RACINE);
		expect(toutes.length, 'précondition : des feuilles à lire').toBeGreaterThan(20);
		const trouvees = toutes.flatMap((f) => fautes(declarations(f, readFileSync(f, 'utf8'))));
		expect(trouvees).toEqual([]);
	});
});
