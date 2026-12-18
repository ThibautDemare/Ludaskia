/* ============================================================
   La lettre g (#799) — défauts remontés en relecture, tenus AVANT leur correction.
   Rouges à l'écriture, sauf les témoins de non-régression (signalés comme tels).

   1. Corrigé imprimé d'un QCM à trou (relecture impression) : au corrigé, le trou est
      rempli par la réponse, le mot se lit en entier ; sur la feuille, le rectangle reste.
      Commun à tous les QCM à trou : `fr-lettre-g` ET `fr-mbp`.
   2. Trou dit au lecteur d'écran (relecture accessibilité) : en leçon et en révision,
      le trou d'un QCM à `@` se lit « (trou) » (`MARQUE_TROU`, comme le bilan de
      parcours), jamais « point d'interrogation ».
   3. Haut-parleur du mot (relecture accessibilité) : son nom est « Écouter le mot à
      compléter », identique en `aria-label` et en `title`, et ne cite jamais le mot.
   4. Banque (relecture pédagogique) : au moins trois formes de verbes en -ger prennent
      « g », sinon l'enfant apprend « verbe en -ger = ge ».

   Attendus dérivés de ce que l'enfant voit ou entend, pas du balisage d'aujourd'hui :
   le texte accessible d'un énoncé est calculé ici (texte hors `aria-hidden`), et le mot
   complet est l'énoncé dont le `@` est rempli par la bonne réponse.
   ============================================================ */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
	genLessonItem,
	getLessonById,
	type LessonDef,
	type SchoolLevel,
} from '../src/core/catalog';
import { createRenderContext, MARQUE_TROU, renderItem, type Item } from '../src/core/items';
import { initProfiles, touchActiveProfile } from '../src/core/profiles';
import { LESSON_REVISION_KEY } from '../src/core/progress';
import { etatNeuf, JOUR } from '../src/core/revision';
import { lsSet, setOnDataWrite } from '../src/core/storage';
import { withSeed } from '../src/core/utils';
import { LETTRE_G_BANK, motCompletG } from '../src/data/francais/lettre-g';
import { bindEcouteMot, LIBELLE_ECOUTE_MOT } from '../src/ui/consigne-tts';
import { runLeconQcm } from '../src/ui/lecon-qcm';
import { revisionCleanup, runRevisionEspacee } from '../src/ui/revision';
import { initTts } from '../src/ui/tts';

const ID_G = 'fr-lettre-g';
const ID_MBP = 'fr-mbp';
const LECONS_A_TROU = [ID_G, ID_MBP];

function lecon(id: string): LessonDef {
	const l = getLessonById(id);
	if (!l) throw new Error(`leçon ${id} absente du catalogue`);
	return l;
}

const norm = (s: string): string => s.normalize('NFC').toLowerCase();
const espaces = (s: string): string => s.replace(/\s+/g, ' ').trim();

/* Le seul mot à trou, complété (« nous man@ons » → « mangeons »). */
function motComplete(enonce: string, reponse: string | number): string {
	expect(enonce.split('@').length - 1, `un seul trou dans « ${enonce} »`).toBe(1);
	const jeton = enonce.split(' ').find((m) => m.includes('@')) ?? enonce;
	return jeton.replace('@', () => String(reponse));
}

function dom(balisage: string): HTMLElement {
	const racine = document.createElement('div');
	racine.innerHTML = balisage;
	return racine;
}

/* Ce qu'un lecteur d'écran lit d'un énoncé : le texte hors `aria-hidden` et hors `hidden`,
   sans les boutons posés dedans (contrôles à part, avec leur propre nom). */
function texteAccessible(n: Node): string {
	if (n instanceof Text) return n.data;
	if (!(n instanceof Element)) return '';
	if (n.getAttribute('aria-hidden') === 'true' || n.hasAttribute('hidden')) return '';
	if (n.tagName === 'BUTTON') return '';
	return [...n.childNodes].map(texteAccessible).join('');
}

/* ---------- 1. Corrigé imprimé d'un QCM à trou ---------- */

const GRAINES = Array.from({ length: 20 }, (_, i) => 799_700 + i);

function tirerItem(l: LessonDef, niveau: SchoolLevel, graine: number): Item {
	const it = withSeed(graine, () => genLessonItem(l, niveau));
	expect(it.choices?.length ?? 0, `${l.id} : QCM attendu`).toBeGreaterThan(0);
	return it;
}

/* L'énoncé imprimé, sans la liste des choix (qui contient les lettres proposées). */
function enonceImprime(it: Item, corrige: boolean): HTMLElement {
	const racine = dom(
		renderItem(it, createRenderContext({ printMode: true, corrigeMode: corrige })).balisage,
	);
	for (const liste of [...racine.querySelectorAll('ul, ol')]) liste.remove();
	return racine;
}

const rectanglesVides = (racine: Element): Element[] =>
	[...racine.querySelectorAll('.cloze-box')].filter((e) => (e.textContent ?? '').trim() === '');

describe('1. corrigé imprimé d’un QCM à trou', () => {
	for (const id of LECONS_A_TROU) {
		const l = lecon(id);
		for (const niveau of l.levels) {
			it(`${id} (${niveau}) : au corrigé, le mot se lit en entier et aucun rectangle ne reste vide`, () => {
				for (const graine of GRAINES) {
					const it = tirerItem(l, niveau, graine);
					const racine = enonceImprime(it, true);
					const mot = motComplete(it.text, it.answer);
					expect(espaces(racine.textContent ?? ''), `graine ${graine} : ${it.text}`).toContain(mot);
					expect(rectanglesVides(racine).length, `graine ${graine} : ${it.text}`).toBe(0);
				}
			});

			// Témoin de non-régression (vert aujourd'hui) : la feuille ne donne pas la réponse.
			it(`${id} (${niveau}) : sur la feuille, le rectangle reste et le mot complet n’apparaît pas`, () => {
				for (const graine of GRAINES) {
					const it = tirerItem(l, niveau, graine);
					const racine = enonceImprime(it, false);
					const mot = motComplete(it.text, it.answer);
					expect(espaces(racine.textContent ?? ''), `graine ${graine}`).not.toContain(mot);
					expect(rectanglesVides(racine).length, `graine ${graine} : ${it.text}`).toBe(1);
				}
			});
		}
	}
});

/* ---------- 2. Trou annoncé au lecteur d'écran (leçon, révision) ---------- */

function mondeNeuf(): void {
	localStorage.clear();
	setOnDataWrite(touchActiveProfile);
	initProfiles();
	document.body.innerHTML =
		'<button id="btnVerify"></button><button id="btnHome"></button><div id="sheets"></div>';
}

/* L'énoncé du QCM affiché, et ce qu'en lit un lecteur d'écran. */
function enonceAffiche(selecteur: string): string {
	const el = document.querySelector(selecteur);
	if (!el) throw new Error(`énoncé ${selecteur} absent de l'écran : ${document.body.textContent}`);
	return espaces(texteAccessible(el));
}

function attendreTrouLu(lu: string): void {
	expect(lu, `lu : « ${lu} »`).toContain(MARQUE_TROU);
	expect(lu.split(MARQUE_TROU).length - 1, `lu : « ${lu} »`).toBe(1);
	expect(lu, `lu : « ${lu} »`).not.toContain('?');
}

describe('2. le trou d’un QCM à « @ » se lit « (trou) »', () => {
	beforeEach(() => {
		vi.unstubAllGlobals();
		mondeNeuf();
	});
	afterEach(() => revisionCleanup());

	it.each(LECONS_A_TROU)('en leçon (%s)', (id) => {
		withSeed(799_800, () => runLeconQcm(id, 'qcm'));
		attendreTrouLu(enonceAffiche('.sprint-q'));
	});

	it.each(LECONS_A_TROU)('en révision (%s)', (id) => {
		const l = lecon(id);
		// Due à tous ses niveaux : la vue scopée retient celui du profil.
		const du = etatNeuf(Date.now() - 2 * JOUR);
		lsSet(LESSON_REVISION_KEY, Object.fromEntries(l.levels.map((n) => [`${id}@${n}`, du])));
		withSeed(799_900, () => runRevisionEspacee());
		attendreTrouLu(enonceAffiche('.rev-q'));
	});
});

/* ---------- 3. Nom du haut-parleur du mot ---------- */

describe('3. le haut-parleur du mot à compléter ne cite pas le mot', () => {
	beforeEach(() => {
		document.body.innerHTML = '';
		// `bindEcouteMot` ne pose rien sans voix française.
		vi.stubGlobal('speechSynthesis', {
			getVoices: () => [{ lang: 'fr-FR', localService: true, name: 'Amélie (locale)' }],
			addEventListener: () => {},
			removeEventListener: () => {},
			cancel: () => {},
			speak: () => {},
		});
		initTts();
	});
	afterEach(() => vi.unstubAllGlobals());

	it('nom exact « Écouter le mot à compléter », identique en aria-label et en title, sans le mot', () => {
		expect(LIBELLE_ECOUTE_MOT).toBe('Écouter le mot à compléter');
		for (const item of LETTRE_G_BANK) {
			const ancre = document.createElement('p');
			ancre.textContent = item.mot;
			document.body.append(ancre);
			const mot = motCompletG(item);
			bindEcouteMot(ancre, mot);
			const boutons = ancre.querySelectorAll('button');
			expect(boutons.length, item.mot).toBe(1);
			const btn = boutons[0];
			expect(btn.getAttribute('aria-label'), item.mot).toBe('Écouter le mot à compléter');
			expect(btn.title, item.mot).toBe(btn.getAttribute('aria-label'));
			for (const lu of [btn.getAttribute('aria-label') ?? '', btn.title, btn.textContent ?? ''])
				expect(norm(lu), `${item.mot} : « ${lu} »`).not.toContain(
					norm(motComplete(item.mot, item.reponse)),
				);
			ancre.remove();
		}
	});
});

/* ---------- 4. Banque : -ger ne veut pas dire « ge » ---------- */

describe('4. banque : formes de verbes en -ger', () => {
	it('au moins trois formes de verbes en -ger (hors -guer) prennent « g »', () => {
		const ger = LETTRE_G_BANK.filter(
			(it) => it.verbe !== undefined && it.verbe.endsWith('ger') && !it.verbe.endsWith('guer'),
		);
		expect(ger.length).toBeGreaterThan(0);
		const enG = ger.filter((it) => it.reponse === 'g').map((it) => it.mot);
		expect(enG.length, `formes en -ger avec « g » : ${enG.join(', ')}`).toBeGreaterThanOrEqual(3);
	});
});
