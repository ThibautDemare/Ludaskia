/* ============================================================
   Témoins du lecteur d'union (`aide-union-source.ts`), partagé par les gates
   `journal-couverture.test.ts` et `partage-gate.test.ts`.

   Le défaut corrigé (#762, PR #847) : le lecteur coupait l'union à la première ligne vide.
   En CRLF (working tree Windows), il n'en trouvait aucune et lisait tout le fichier : un
   `type` retiré de l'union mais présent dans une autre interface passait encore, le gate
   ne rougissait plus. Et un membre nommé (`| ExerciceDeplacement`) était ignoré.
   Les sources ci-dessous sont SYNTHÉTIQUES et en CRLF : le témoin vaut sous Linux comme
   sous Windows, quel que soit l'état du working tree.
   ============================================================ */
import { describe, expect, it } from 'vitest';
import { discriminantsUnion } from './aide-union-source';

const crlf = (lignes: string[]): string => lignes.join('\r\n');

/** Union à trois membres, dont un nommé ; une interface sans rapport la suit, qui porte
    elle aussi un `type: 'a'` : un lecteur qui déborde de l'union le ramasserait. */
function source(avecA: boolean): string {
	return crlf([
		'export type Exercise =',
		'\t// commentaire ; avec { une accolade',
		...(avecA ? ["\t| { type: 'a'; x: number }"] : []),
		'\t| Nomme',
		"\t| { type: 'c'; op: '+' | '-'; rappel: () => void; liste: Array<string> };",
		'',
		'/** Membre nommé. */',
		'export interface Nomme {',
		"\ttype: 'b';",
		'\tn: number;',
		'}',
		'',
		'interface Ailleurs {',
		"\ttype: 'a';",
		'}',
	]);
}

describe('Lecture d’une union dans le source (aide-union-source)', () => {
	it('précondition : le source synthétique est en CRLF, sans « \\n\\n » (la coupe d’avant échouait)', () => {
		expect(source(true)).toContain('\r\n');
		expect(source(true).includes('\n\n')).toBe(false);
	});

	it('lit les membres littéraux et résout le membre nommé, en CRLF comme en LF', () => {
		expect(discriminantsUnion(source(true), 'Exercise', 'type')).toEqual(['a', 'b', 'c']);
		expect(discriminantsUnion(source(true).replace(/\r\n/g, '\n'), 'Exercise', 'type')).toEqual([
			'a',
			'b',
			'c',
		]);
	});

	it('témoin : un `type` retiré de l’union disparaît de la lecture, même présent ailleurs (CRLF)', () => {
		expect(discriminantsUnion(source(false), 'Exercise', 'type')).toEqual(['b', 'c']);
	});

	it('un membre nommé introuvable fait échouer la lecture, au lieu d’être ignoré', () => {
		const s = source(true).replace('export interface Nomme', 'export interface Autre');
		expect(() => discriminantsUnion(s, 'Exercise', 'type')).toThrow(/« Nomme » non résolu/);
	});

	it('un membre nommé sans discriminant lisible fait échouer la lecture', () => {
		const s = source(true).replace("\ttype: 'b';", '\ttype: string;');
		expect(() => discriminantsUnion(s, 'Exercise', 'type')).toThrow(/« Nomme » : aucun/);
	});

	it('un membre d’une autre forme (générique, intersection) fait échouer la lecture', () => {
		const s = source(true).replace('\t| Nomme', '\t| Partial<Nomme>');
		expect(() => discriminantsUnion(s, 'Exercise', 'type')).toThrow(/non pris en charge/);
	});

	it('une union absente fait échouer la lecture', () => {
		expect(() => discriminantsUnion(source(true), 'FigureSpec', 'kind')).toThrow(/introuvable/);
	});
});
