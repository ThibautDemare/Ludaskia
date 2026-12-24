/* ============================================================
   Suite de grands nombres rangés (#753, critère 9) — lecture, correction, rendu.
   ------------------------------------------------------------
   Auteur des tests distinct de l'auteur du code. Les attendus viennent de l'issue et du
   bon sens, pas du code :
   - critère 9 : « 12 345 » est lu comme UN nombre, jamais comme deux, qu'il soit écrit avec
     l'espace fine, une espace ordinaire ou sans espace ;
   - un enfant qui a appris au CE2 à séparer les nombres d'une suite par de simples espaces
     (c'est la forme canonique du CE2) doit voir la même écriture acceptée au CM1 ;
   - la virgule est le séparateur DÉCIMAL en français : « 22,316 » n'est pas 22 316 ;
   - un nombre ne s'écrit pas avec un zéro de tête, quelle que soit la façon de grouper.

   Ce fichier ne refait pas les cas déjà tenus par `cm1-reouverture-calcul.test.ts`
   (réponse juste acceptée, avec ou sans espace, sur les items réels de chaque chemin) : il
   prend les bords de `memeSuiteDeNombres`, le contrat « la règle est portée par l'item » de
   `checkItemAnswer`, et le drapeau `.ans-suite` de `renderItem`.
   ============================================================ */
import { beforeEach, describe, expect, it } from 'vitest';
import { genLessonItem, getLessonById } from '../src/core/catalog';
import type { LessonDef, SchoolLevel } from '../src/core/catalog';
import { checkItemAnswer, createRenderContext, renderItem } from '../src/core/items';
import type { Item } from '../src/core/items';
import { memeSuiteDeNombres } from '../src/core/nombres';
import { withSeed } from '../src/core/utils';
import { initProfiles, touchActiveProfile } from '../src/core/profiles';
import { setOnDataWrite } from '../src/core/storage';

beforeEach(() => {
	localStorage.clear();
	setOnDataWrite(touchActiveProfile);
	initProfiles();
});

const FINE = '\u202F';
const INSECABLE = '\u00A0';
const ATTENDUS = [617741, 22316, 22305, 9402];

/* ============================================================
   memeSuiteDeNombres — cas limites
   ============================================================ */
describe('memeSuiteDeNombres — écritures justes de [617 741, 22 316, 22 305, 9 402]', () => {
	const justes: [string, string][] = [
		['espace fine, « ; »', `617${FINE}741 ; 22${FINE}316 ; 22${FINE}305 ; 9402`],
		['espace fine aussi sur 9 402', `617${FINE}741 ; 22${FINE}316 ; 22${FINE}305 ; 9${FINE}402`],
		[
			'espace insécable U+00A0',
			`617${INSECABLE}741 ; 22${INSECABLE}316 ; 22${INSECABLE}305 ; 9402`,
		],
		['espace ordinaire dans les milliers', '617 741 ; 22 316 ; 22 305 ; 9 402'],
		['sans espace des milliers', '617741 ; 22316 ; 22305 ; 9402'],
		['« ; » collés', '617741;22316;22305;9402'],
		['virgules espacées', '617741, 22316, 22305, 9402'],
		['virgules collées', '617741,22316,22305,9402'],
		['séparateurs mélangés, collés ou non', '617 741;22 316 , 22305 ;9402'],
		// La forme canonique du CE2 : de simples espaces. La suite attendue lève l'ambiguïté.
		['espaces seules, milliers groupés (« 22 316 22 305 »)', '617 741 22 316 22 305 9 402'],
		['espaces seules, sans groupement', '617741 22316 22305 9402'],
		['blancs en tête et en fin', '   617741 ; 22316 ; 22305 ; 9402  '],
		['blancs multiples et tabulation', '617 741  ;  22 316\t22 305 ; 9402'],
		// Un « ; » final n'ajoute aucun nombre : ce n'est pas une erreur de rangement.
		['séparateur final', '617741 ; 22316 ; 22305 ; 9402 ;'],
	];
	for (const [cas, saisie] of justes) {
		it(`acceptée — ${cas}`, () => {
			expect(memeSuiteDeNombres(saisie, ATTENDUS)).toBe(true);
		});
	}
});

describe('memeSuiteDeNombres — écritures fausses de [617 741, 22 316, 22 305, 9 402]', () => {
	const fausses: [string, string][] = [
		['deux nombres échangés', '617741 ; 22305 ; 22316 ; 9402'],
		['ordre inverse', '9402 ; 22305 ; 22316 ; 617741'],
		['ordre inverse, espaces seules', '9 402 22 305 22 316 617 741'],
		['un nombre manquant', '617741 ; 22316 ; 22305'],
		['un nombre en trop', '617741 ; 22316 ; 22305 ; 9402 ; 1'],
		['un nombre répété', '617741 ; 22316 ; 22316 ; 22305 ; 9402'],
		['chaîne vide', ''],
		['blancs seuls', '   '],
		['séparateurs seuls', ' ; , ; '],
		// Critère 9, sens inverse : un « ; » coupe toujours, même au milieu d'un nombre attendu.
		['un nombre coupé par « ; »', '617 ; 741 ; 22316 ; 22305 ; 9402'],
		// La virgule est décimale en français : « 617,741 » n'est pas 617 741.
		["virgule à la place de l'espace des milliers", '617,741 ; 22,316 ; 22,305 ; 9,402'],
		['groupement faux (classe de 4 chiffres)', '6177 41 ; 22 316 ; 22 305 ; 9 402'],
		['groupement faux (classe de 2 chiffres)', '617 74 1 ; 22 316 ; 22 305 ; 9 402'],
		['espaces seules, découpage faux', '617 741 2231 622 305 9 402'],
		['point comme séparateur de milliers', '617.741 ; 22.316 ; 22.305 ; 9.402'],
		['un mot en trop', '617741 ; 22316 ; 22305 ; 9402 fin'],
	];
	for (const [cas, saisie] of fausses) {
		it(`refusée — ${cas}`, () => {
			expect(memeSuiteDeNombres(saisie, ATTENDUS)).toBe(false);
		});
	}
});

describe('memeSuiteDeNombres — zéros', () => {
	/* Un nombre ne s'écrit pas avec un zéro de tête : la suite est corrigée comme une
	   ÉCRITURE (le repli texte du CE2 refuse déjà « 09402 »), et la règle ne doit pas
	   dépendre de la façon de grouper. « 0 617 741 », c'est 617 741 précédé d'un zéro de tête
	   posé comme une classe : même faute que « 0617741 ». */
	const zeroDeTete: [string, string][] = [
		['collé (« 09402 »)', '617741 ; 22316 ; 22305 ; 09402'],
		['groupé (« 09 402 »)', '617 741 ; 22 316 ; 22 305 ; 09 402'],
		['collé sur un nombre à 6 chiffres (« 0617741 »)', '0617741 ; 22316 ; 22305 ; 9402'],
		['posé comme une classe (« 0 617 741 »)', '0 617 741 ; 22 316 ; 22 305 ; 9 402'],
		['posé comme une classe, espaces seules', '0 617 741 22 316 22 305 9 402'],
	];
	for (const [cas, saisie] of zeroDeTete) {
		it(`zéro de tête refusé — ${cas}`, () => {
			expect(memeSuiteDeNombres(saisie, ATTENDUS)).toBe(false);
		});
	}

	it('une classe de milliers peut commencer par 0 (100 002, 100 020)', () => {
		const attendus = [100002, 100020];
		expect(memeSuiteDeNombres('100 002 ; 100 020', attendus)).toBe(true);
		expect(memeSuiteDeNombres(`100${FINE}002 100${FINE}020`, attendus)).toBe(true);
		expect(memeSuiteDeNombres('100002;100020', attendus)).toBe(true);
		expect(memeSuiteDeNombres('100 020 ; 100 002', attendus)).toBe(false);
	});

	it('le nombre 0 lui-même reste lisible', () => {
		expect(memeSuiteDeNombres('0 ; 5', [0, 5])).toBe(true);
		expect(memeSuiteDeNombres('0 5', [0, 5])).toBe(true);
		expect(memeSuiteDeNombres('5 ; 0', [0, 5])).toBe(false);
	});
});

/* ============================================================
   checkItemAnswer — la règle est portée par l'item (`nombresAttendus`)
   ============================================================ */
describe('checkItemAnswer — `nombresAttendus` présent : correction nombre par nombre', () => {
	const item: Item = {
		text: 'Range ces nombres du plus grand au plus petit. (9402 ; 22 305 ; 617 741 ; 22 316) @',
		answer: `617${FINE}741 ; 22${FINE}316 ; 22${FINE}305 ; 9402`,
		kind: 'text',
		nombresAttendus: ATTENDUS,
	};

	it('accepte la réponse lisible, et la même suite sans espace des milliers ni « ; »', () => {
		expect(checkItemAnswer(item, String(item.answer))).toBe(true);
		expect(checkItemAnswer(item, '617741;22316;22305;9402')).toBe(true);
		expect(checkItemAnswer(item, '617 741 22 316 22 305 9 402')).toBe(true);
	});

	it('refuse un ordre faux et un nombre coupé en deux par « ; »', () => {
		expect(checkItemAnswer(item, '617741 ; 22305 ; 22316 ; 9402')).toBe(false);
		expect(checkItemAnswer(item, '617 ; 741 ; 22316 ; 22305 ; 9402')).toBe(false);
	});
});

describe('checkItemAnswer — sans `nombresAttendus`, la correction textuelle ne change pas', () => {
	it('une réponse TEXTE qui contient un nombre groupé reste comparée comme du texte', () => {
		// Garde contre une règle « devinée » à la forme de la réponse : un lecteur de nombres
		// appliqué ici refuserait la réponse exacte (des lettres y figurent).
		const it1: Item = {
			text: 'Écris la longueur en mètres. @',
			answer: `1${FINE}000 mètres`,
			kind: 'text',
		};
		expect(checkItemAnswer(it1, `1${FINE}000 mètres`)).toBe(true);
		expect(checkItemAnswer(it1, `1${FINE}000 litres`)).toBe(false);
	});
});

/* ============================================================
   renderItem — `.ans-suite` (ligne d'écriture pleine largeur)
   ============================================================ */
const aLaLigneSuite = (it: Item, printMode: boolean): boolean =>
	/class="[^"]*\bans-suite\b[^"]*"/.test(
		renderItem(it, createRenderContext({ printMode })).balisage,
	);

const tirer = (niveau: SchoolLevel, n: number, graine: number): Item[] => {
	const lesson = getLessonById('num-ranger') as LessonDef;
	return withSeed(graine, () => Array.from({ length: n }, () => genLessonItem(lesson, niveau)));
};

describe('renderItem — `.ans-suite` seulement sur un item porteur de `nombresAttendus`', () => {
	const avec: Item = {
		text: 'Range ces nombres. (22 305 ; 617 741) @',
		answer: `22${FINE}305 ; 617${FINE}741`,
		kind: 'text',
		nombresAttendus: [22305, 617741],
	};
	const sans: Item = { ...avec, nombresAttendus: undefined };

	for (const printMode of [false, true]) {
		const support = printMode ? "à l'impression" : "à l'écran";
		it(`item construit : présent avec le champ, absent sans (${support})`, () => {
			expect(aLaLigneSuite(avec, printMode)).toBe(true);
			expect(aLaLigneSuite(sans, printMode)).toBe(false);
		});
	}

	it("num-ranger au CM1 : chaque item porteur la reçoit, à l'écran et à l'impression", () => {
		const items = tirer('cm1', 300, 7531);
		const porteurs = items.filter((it) => it.nombresAttendus);
		// Plancher : au CM1 les séries dépassent 9 999, donc ont un nombre groupé.
		expect(porteurs.length).toBeGreaterThan(250);
		const ecarts = items.flatMap((it) =>
			[false, true]
				.filter((p) => aLaLigneSuite(it, p) !== !!it.nombresAttendus)
				.map((p) => `${p ? 'impression' : 'écran'} : ${it.text}`),
		);
		expect(ecarts.slice(0, 5)).toEqual([]);
	});

	it('num-ranger au CE2 : aucun item ne la reçoit (500 tirages, écran et impression)', () => {
		const items = tirer('ce2', 500, 7532);
		const fautifs = items.filter((it) => aLaLigneSuite(it, false) || aLaLigneSuite(it, true));
		expect(fautifs.map((it) => it.text).slice(0, 5)).toEqual([]);
	});
});
