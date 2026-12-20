/* ============================================================
   #800 — Gates des remontées de relecture (règle #585) : G1 (chemin bilan-parcours),
   G3, G4, G5, G6. G8 est dans `posee-lignes.test.ts` ; G2, G7 et les chemins révision et
   séance partagée de G1 relèvent de l'e2e.

   Écrits AVANT les correctifs : G3, G4, G5 sont rouges tant que la grille CM1 n'a pas
   reçu ses noms accessibles. Attendus posés à la main :
     389 × 804 : 1556 (× 4) + 311200 (× 800) = 312756
   Une case d'une ligne se nomme par son RANG compté depuis la droite de la ligne.

   Le « texte lu » est modélisé selon ARIA : un sous-arbre `aria-hidden="true"` n'est pas
   lu, et un `aria-label` n'est retenu que sur un élément qui a un rôle (natif ou
   explicite) — sur un `span` générique, il est ignoré (nommage interdit, ARIA 1.2).
   ============================================================ */
import { beforeEach, describe, expect, it } from 'vitest';
import { corrigerQuestion, type Correction } from '../src/core/bilan-parcours';
import { genLessonItem, getLessonById, type LessonDef } from '../src/core/catalog';
import { etayagePour } from '../src/core/etayage';
import { createRenderContext, renderItem, type PosedSpec } from '../src/core/items';
import { initProfiles, touchActiveProfile } from '../src/core/profiles';
import type { QuestionRevision } from '../src/core/revision-question';
import { setOnDataWrite } from '../src/core/storage';
import { withSeed } from '../src/core/utils';
import { exemplePoseeRejouable } from '../src/ui/etayage-panneau';

const ID_CM1 = 'calc-multiplication-posee-cm1';
const SPEC: PosedSpec = { op: 'x', a: 389, b: 804, variante: 'cm1' };
const L0 = '1556';
const L1 = '311200';
const RES = '312756';

beforeEach(() => {
	localStorage.clear();
	setOnDataWrite(touchActiveProfile);
	initProfiles();
});

/* ---------- Outils (aucune règle métier ici) ---------- */

function lecon(id: string): LessonDef {
	const l = getLessonById(id);
	if (!l) throw new Error(`leçon absente du catalogue : ${id}`);
	return l;
}

/** Espaces (insécables compris) réduits à une espace simple. */
const norm = (s: string): string => s.replace(/[\s\u00a0\u202f]+/g, ' ').trim();

function grille(spec: PosedSpec): HTMLElement {
	const ctx = createRenderContext({});
	const rendu = renderItem({ text: '', answer: spec.a * spec.b, kind: 'posed', posed: spec }, ctx);
	const div = document.createElement('div');
	div.innerHTML = rendu.balisage;
	return div;
}

const NOMMABLES_NATIFS = new Set(['INPUT', 'BUTTON', 'SELECT', 'TEXTAREA', 'A', 'IMG']);
const nommable = (el: Element): boolean =>
	el.hasAttribute('role') || NOMMABLES_NATIFS.has(el.tagName);

/** Nom accessible d'un élément nommable : `aria-labelledby`, sinon `aria-label`, sinon un
    `<label>` associé. Chaîne vide si rien. */
function nomAccessible(el: Element, racine: ParentNode): string {
	const par = el.getAttribute('aria-labelledby');
	if (par)
		return norm(
			par
				.split(/\s+/)
				.map((id) => racine.querySelector(`#${id}`)?.textContent ?? '')
				.join(' '),
		);
	const label = el.getAttribute('aria-label');
	if (label && nommable(el)) return norm(label);
	const id = el.getAttribute('id');
	const assoc = id ? racine.querySelector(`label[for="${id}"]`) : el.closest('label');
	return norm(assoc?.textContent ?? '');
}

/** Ce qu'un lecteur d'écran lit en parcourant le texte (hors champs, annoncés à part). */
function texteLu(n: Node, racine: ParentNode): string {
	if (n.nodeType === Node.TEXT_NODE) return n.textContent ?? '';
	if (!(n instanceof Element)) return '';
	if (n.getAttribute('aria-hidden') === 'true') return '';
	if (NOMMABLES_NATIFS.has(n.tagName)) return ' ';
	if (nommable(n) && n !== racine && nomAccessible(n, racine))
		return ` ${nomAccessible(n, racine)} `;
	return [...n.childNodes].map((c) => ` ${texteLu(c, racine)} `).join('');
}

/** Cases notées, dans l'ordre de la grille (ligne × 4, ligne × 8, résultat). */
function casesNotees(g: HTMLElement): HTMLInputElement[] {
	return [...g.querySelectorAll('input.ans')].filter(
		(c): c is HTMLInputElement => c instanceof HTMLInputElement,
	);
}

/* ============================================================
   G3 — Marque de ligne
   ============================================================ */
describe('G3 — la marque de chaque ligne CM1 est lue « ligne de 389 × … »', () => {
	it('aucun aria-label sur un élément sans rôle dans la grille CM1 (il serait ignoré)', () => {
		const g = grille(SPEC);
		const ignores = [...g.querySelectorAll('[aria-label]')]
			.filter((el) => !nommable(el))
			.map(
				(el) =>
					`<${el.tagName.toLowerCase()} class="${el.className}"> ${el.getAttribute('aria-label')}`,
			);
		expect(ignores).toEqual([]);
	});

	it('le texte lu de la grille nomme les deux lignes, et ne lit pas « ×4 » / « ×800 »', () => {
		const g = grille(SPEC);
		const poseeEl = g.querySelector('.posee');
		if (!poseeEl) throw new Error('.posee absente');
		// On lit le CONTENU de la grille, pas son propre nom (G4, testé à part).
		const lu = norm([...poseeEl.childNodes].map((c) => texteLu(c, g)).join(' '));
		expect(lu).toContain('ligne de 389 × 4');
		expect(lu).toContain('ligne de 389 × 8');
		const jetons = lu.split(' ');
		expect(jetons).not.toContain('×4');
		expect(jetons).not.toContain('×800');
	});

	it('les marques ×4 et ×800 restent dans la grille pour l’enfant qui voit', () => {
		const texte = grille(SPEC).textContent ?? '';
		expect(texte).toContain('×4');
		expect(texte).toContain('×800');
	});
});

/* ============================================================
   G4 — La grille CM1 est un groupe nommé par l'opération
   ============================================================ */
describe('G4 — la grille CM1 est un groupe nommé par ses opérandes', () => {
	it('389 × 804 : role="group", nom « Multiplication posée : 389 × 804 »', () => {
		const g = grille(SPEC);
		const p = g.querySelector('.posee');
		if (!p) throw new Error('.posee absente');
		expect(p.getAttribute('role')).toBe('group');
		expect(nomAccessible(p, g)).toBe('Multiplication posée : 389 × 804');
	});

	it('sur 100 tirages de la leçon, le nom porte les deux opérandes, jamais le résultat', () => {
		const ecarts: string[] = [];
		for (let seed = 1; seed <= 100; seed++) {
			const spec = withSeed(802_000 + seed, () => genLessonItem(lecon(ID_CM1), 'cm1')).posed;
			if (!spec) throw new Error(`item non posé (graine ${seed})`);
			const g = grille(spec);
			const p = g.querySelector('.posee');
			const nom = p ? nomAccessible(p, g).replace(/\s/g, '') : '';
			const op = `${spec.a} × ${spec.b}`;
			if (p?.getAttribute('role') !== 'group') ecarts.push(`${op} : pas de role="group"`);
			if (!nom.includes(`${spec.a}×${spec.b}`)) ecarts.push(`${op} : nom « ${nom} »`);
			if (nom.includes(String(spec.a * spec.b))) ecarts.push(`${op} : le nom donne le résultat`);
		}
		expect(ecarts.slice(0, 5)).toEqual([]);
	});
});

/* ============================================================
   G5 — Chaque case d'une ligne dit son rang et sa ligne
   ============================================================ */
const RANGS = [
	'unités',
	'dizaines',
	'centaines',
	'unités de mille',
	'dizaines de mille',
	'centaines de mille',
	'unités de million',
];

/** Rangs cités dans un nom, sans compter « unités » quand c'est « unités de mille ». */
function rangsCites(nom: string): string[] {
	const trouves = RANGS.filter((r) => new RegExp(`\\b${r}\\b`).test(nom));
	return trouves.filter((r) => !trouves.some((autre) => autre !== r && autre.includes(r)));
}

describe('G5 — les cases d’une ligne CM1 disent leur rang et leur ligne', () => {
	it('389 × 804 : chaque case de 1556 et de 311200 nomme son rang, de droite à gauche', () => {
		const g = grille(SPEC);
		const cases = casesNotees(g);
		expect(cases.map((c) => c.getAttribute('data-answer')).join('')).toBe(L0 + L1 + RES);
		const lignes: [string, string, HTMLInputElement[]][] = [
			[L0, 'ligne de 389 × 4', cases.slice(0, L0.length)],
			[L1, 'ligne de 389 × 8', cases.slice(L0.length, L0.length + L1.length)],
		];
		const ecarts: string[] = [];
		for (const [ligne, libelle, cs] of lignes)
			cs.forEach((c, i) => {
				const rang = RANGS[ligne.length - 1 - i];
				const nom = nomAccessible(c, g);
				if (!nom.includes(libelle)) ecarts.push(`« ${nom} » : ${libelle} absent`);
				const cites = rangsCites(nom);
				if (cites.length !== 1 || cites[0] !== rang)
					ecarts.push(`« ${nom} » : rang attendu « ${rang} », cité ${JSON.stringify(cites)}`);
			});
		expect(ecarts).toEqual([]);
	});

	it('exemple de la remontée : la 4ᵉ case de 311200 est « chiffre des centaines, ligne de 389 × 8 »', () => {
		const g = grille(SPEC);
		const c = casesNotees(g)[L0.length + 3];
		expect(nomAccessible(c, g)).toBe('chiffre des centaines, ligne de 389 × 8');
	});
});

/* ============================================================
   G6 — Exemple rejouable dans le panneau d'étayage
   ============================================================ */
describe('G6 — exemplePoseeRejouable', () => {
	it('9999 × 999 CM1 (déroulé trop long) n’est pas rejoué', () => {
		expect(exemplePoseeRejouable({ op: 'x', a: 9999, b: 999, variante: 'cm1' })).toBeUndefined();
	});

	it('307 × 205 CM1 est rejoué tel quel', () => {
		const spec: PosedSpec = { op: 'x', a: 307, b: 205, variante: 'cm1' };
		expect(exemplePoseeRejouable(spec)).toEqual({ moteur: 'posee', spec });
	});

	it('l’exemple fixe de la leçon CM1, montré à la place d’une opération trop longue, est lui-même rejouable', () => {
		const ex = etayagePour(lecon(ID_CM1), 'cm1')?.exemple;
		if (ex?.moteur !== 'posee') throw new Error('exemple posé attendu');
		expect(exemplePoseeRejouable(ex.spec)).toBeDefined();
	});

	it('au CE2, toute opération tirée reste rejouable (le plafond n’y change rien)', () => {
		const refus: string[] = [];
		for (const id of [
			'calc-addition-posee',
			'calc-soustraction-posee',
			'calc-multiplication-posee',
		])
			for (let seed = 1; seed <= 100; seed++) {
				const spec = withSeed(803_000 + seed, () => genLessonItem(lecon(id), 'ce2')).posed;
				if (!spec) throw new Error(`${id} : item non posé (graine ${seed})`);
				if (!exemplePoseeRejouable(spec)) refus.push(`${id} : ${spec.a} ${spec.op} ${spec.b}`);
			}
		expect(refus.slice(0, 5)).toEqual([]);
	});
});

/* ============================================================
   G1 — Chemin bilan-parcours : une erreur par ligne fausse (critère 7)
   ============================================================ */
describe('G1 — bilan-parcours : la multiplication CM1 journalise ligne par ligne', () => {
	const Q: QuestionRevision = {
		kind: 'num',
		lessonId: ID_CM1,
		item: { text: '', answer: 312756, kind: 'posed', posed: SPEC },
	};
	/** Cases notées telles que l'enfant les remplit, `_` pour une case vide. */
	const corriger = (l0: string, l1: string, res: string): Correction => {
		const chiffres = (l0 + l1 + res).split('').map((c) => (c === '_' ? '' : c));
		expect(chiffres, '4 + 6 + 6 cases notées').toHaveLength(16);
		const c = corrigerQuestion(Q, { kind: 'posee', chiffres });
		return {
			...c,
			erreurs: c.erreurs.map((e) => ({
				...e,
				enonce: norm(e.enonce),
				donnee: norm(e.donnee),
				attendue: norm(e.attendue),
			})),
		};
	};

	it('grille juste : réussi, aucune erreur', () => {
		expect(corriger(L0, L1, RES)).toEqual({ reussi: true, erreurs: [] });
	});

	it('une ligne fausse, somme cohérente : UNE erreur, la ligne, avec la nature de la faute', () => {
		// 1546 + 311200 = 312746 : l'enfant a additionné ce qu'il a écrit.
		const c = corriger('1546', L1, '312746');
		expect(c.reussi).toBe(false);
		expect(c.erreurs).toHaveLength(1);
		expect(c.erreurs[0]).toMatchObject({
			enonce: '389 × 804 : ligne de 389 × 4',
			donnee: '1546 (calcul faux)',
			attendue: '1556',
		});
	});

	it('résultat juste mais zéros de décalage laissés vides : la ligne est quand même journalisée', () => {
		const c = corriger(L0, '3112__', RES);
		expect(c.reussi).toBe(false);
		expect(c.erreurs.map((e) => [e.enonce, e.attendue])).toEqual([
			['389 × 804 : ligne de 389 × 8', '311200'],
		]);
		expect(c.erreurs[0].donnee).toMatch(/décalage/);
	});

	it('ligne fausse et somme incohérente : deux erreurs, la ligne puis l’addition', () => {
		const c = corriger('1546', L1, '312700');
		expect(c.erreurs.map((e) => e.enonce)).toEqual([
			'389 × 804 : ligne de 389 × 4',
			'389 × 804 : addition des lignes',
		]);
		for (const e of c.erreurs) expect(e.donnee !== '' && e.attendue !== '').toBe(true);
	});

	it('cas type « ligne non décalée » : la somme écrite (4668) est plus courte, c’est une réponse, pas une non-tentative', () => {
		// La ligne de 389 × 8 posée sous les unités (3112), additionnée de façon cohérente :
		// 1556 + 3112 = 4668, écrit dans les 4 cases de droite du résultat. Même entrée que
		// la fiche (`journalMultiplication`, posee-lignes.test.ts).
		const c = corriger(L0, '__3112', '__4668');
		expect(c.reussi).toBe(false);
		expect(c.erreurs).toHaveLength(1);
		expect(c.erreurs[0]).toMatchObject({
			enonce: '389 × 804 : ligne de 389 × 8',
			donnee: '3112 (décalage faux)',
			attendue: '311200',
		});
		expect(c.erreurs[0].sansTentative).not.toBe(true);
	});

	/* Décision du 21/12 (G1) : en CM1, seule une grille ENTIÈREMENT vide est une
	   non-tentative, comme dans `journalMultiplication`. Un résultat incomplet ou vide,
	   lignes écrites, reste une réponse à corriger. */
	it('lignes justes, résultat vide : il reste l’addition, ce n’est pas une non-tentative', () => {
		const c = corriger(L0, L1, '______');
		expect(c.reussi).toBe(false);
		expect(c.erreurs).toHaveLength(1);
		expect(c.erreurs[0]).toMatchObject({
			enonce: '389 × 804 : addition des lignes',
			donnee: '(vide)',
			attendue: RES,
		});
		expect(c.erreurs[0].sansTentative).not.toBe(true);
	});

	it('ligne fausse, résultat vide : la ligne fausse est journalisée', () => {
		const c = corriger('1546', L1, '______');
		expect(c.reussi).toBe(false);
		expect(c.erreurs.map((e) => e.enonce)).toContain('389 × 804 : ligne de 389 × 4');
		expect(c.erreurs.every((e) => e.sansTentative !== true)).toBe(true);
	});

	it('grille entièrement vide : UNE non-tentative, attendue = le résultat', () => {
		const c = corriger('____', '______', '______');
		expect(c.reussi).toBe(false);
		expect(c.erreurs).toHaveLength(1);
		expect(c.erreurs[0].sansTentative).toBe(true);
		expect(c.erreurs[0].attendue.replace(/\D/g, '')).toBe(RES);
	});
});

describe('G1 — bilan-parcours : le CE2 garde sa règle (résultat incomplet = non-tentative)', () => {
	/* 12 × 24 posée à la main : 48 | 24 (suivi du 0 fourni) | 288. */
	const Q_CE2: QuestionRevision = {
		kind: 'num',
		lessonId: 'calc-multiplication-posee',
		item: { text: '', answer: 288, kind: 'posed', posed: { op: 'x', a: 12, b: 24 } },
	};

	it('produit partiel faux et résultat incomplet : UNE non-tentative, pas d’erreur de ligne', () => {
		const chiffres = ['4', '9', '2', '4', '', '8', '8'];
		const c = corrigerQuestion(Q_CE2, { kind: 'posee', chiffres });
		expect(c.reussi).toBe(false);
		expect(c.erreurs).toHaveLength(1);
		expect(c.erreurs[0].sansTentative).toBe(true);
		expect(c.erreurs[0].attendue.replace(/\D/g, '')).toBe('288');
	});
});
