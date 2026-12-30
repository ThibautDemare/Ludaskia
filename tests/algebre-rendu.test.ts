/* ============================================================
   Initiation à l'algèbre (#826, tranche A) : rendu des énoncés mis en forme.

   Deux familles de tests, écrites par un auteur distinct de l'intégrateur :
   - ROUGES avant correction, traduction des remontées de relecture du 30/12/2026 (R1 la
     marque hors de la ligne insécable de l'égalité, R4 l'indice `suite`, R5 « obtiens-tu »
     insécable) ;
   - VERTS dès l'écriture, sur du code livré mais non testé (propagation des indices,
     case dessinée, découpe des égalités et des programmes, sprint). Chacun dit en
     commentaire la mutation qui le fait rougir, jouée sur un témoin le 30/12/2026.

   Le test le plus utile est le COUPLAGE données / motifs : chaque mise en forme reconnaît
   l'énoncé par une expression régulière, et retombe en silence sur le rendu d'une ligne si
   elle ne le reconnaît pas. Une donnée qui change de forme passerait donc inaperçue.

   Le rendu passe par les entrées publiques (`renderItem`, `enonceMisEnFormeHTML`), jamais
   par une fonction de R4 qui n'existe pas encore. Le HTML est relu par le DOM (happy-dom).
   Les e2e (débordement à 360 px, sprint, impression) sont écrits par un autre agent.
   ============================================================ */
import { describe, it, expect } from 'vitest';
import {
	genLessonItem,
	genLessonSession,
	getLessonById,
	itemDepuisExercice,
} from '../src/core/catalog';
import type { LessonDef } from '../src/core/catalog';
import type { Exercise } from '../src/core/exercise';
import { brut, html } from '../src/core/html';
import type { SafeHtml } from '../src/core/html';
import {
	createRenderContext,
	dessinerCasesInconnues,
	egaliteHTML,
	enonceMisEnFormeHTML,
	lignesProgramme,
	nommerCasesInconnues,
	partiesEgalite,
	programmeHTML,
	renderItem,
} from '../src/core/items';
import type { Item } from '../src/core/items';
import { withSeed } from '../src/core/utils';
import { sprintQuestionBody } from '../src/ui/sprint';

const L1 = 'math-nombre-manquant';
const L2 = 'math-lettre-inconnue';
const L3 = 'math-programme-calcul';
const L4 = 'math-suite-nombres';

function lecon(id: string): LessonDef {
	const l = getLessonById(id);
	if (!l) throw new Error(`leçon ${id} absente du catalogue`);
	return l;
}
/** Le HTML relu par le DOM. */
function dom(s: SafeHtml): HTMLElement {
	const div = document.createElement('div');
	div.innerHTML = s.balisage;
	return div;
}
/** Texte visible d'un nœud, champs exclus, espaces ramenées à une seule (insécables compris). */
const texte = (n: Node): string => (n.textContent ?? '').replace(/[\s\u00a0\u202f]+/g, ' ').trim();
/** Un champ témoin, reconnaissable dans le HTML rendu. */
const CHAMP = html`<input class="ans" id="temoin">`;
/** Rendu d'écran d'un item (fiche), comme `gridHTML`. */
const rendu = (item: Item): HTMLElement =>
	dom(renderItem(item, createRenderContext({ lessonId: item._lesson ?? null })));
/** Items de la leçon : tirages isolés et séries, sous graines fixes. */
function items(id: string, graines = 120): Item[] {
	const l = lecon(id);
	const seuls = Array.from({ length: graines }, (_, g) =>
		withSeed(g + 1, () => genLessonItem(l, 'cm1')),
	);
	const series = Array.from({ length: 20 }, (_, g) =>
		withSeed(1000 + g, () => genLessonSession(l, 8, 'cm1') ?? []),
	).flat();
	return [...seuls, ...series];
}
const premiers = (ecarts: string[], n = 8): string[] => ecarts.slice(0, n);

/* ============================================================
   R1 (bloquant a11y) : la marque hors de la ligne insécable
   ============================================================ */

describe('R1 : après une erreur, la marque n’est plus dans la ligne insécable de l’égalité', () => {
	it.each([
		[L1, '.egalite-eq'],
		[L2, '.egalite-ligne'],
	])(
		'%s : la .mark est un enfant direct de .egalite, après %s qui porte le champ, et reste liée au champ',
		(id, ligne) => {
			const ecarts: string[] = [];
			for (const item of items(id, 30)) {
				const racine = rendu(item);
				const egalite = racine.querySelector('.egalite');
				const champ = racine.querySelector<HTMLInputElement>('input.ans');
				const marque = racine.querySelector<HTMLElement>('.mark');
				if (!egalite || !champ || !marque) {
					ecarts.push(`égalité, champ ou marque absent : ${item.text}`);
					continue;
				}
				if (marque.parentElement !== egalite)
					ecarts.push(`marque hors de .egalite directe : ${item.text}`);
				if (marque.closest('.egalite-eq, .egalite-ligne'))
					ecarts.push(`marque dans la ligne insécable : ${item.text}`);
				const porteChamp = champ.closest(ligne);
				if (!porteChamp) ecarts.push(`champ hors de ${ligne} : ${item.text}`);
				else if (!(porteChamp.compareDocumentPosition(marque) & Node.DOCUMENT_POSITION_FOLLOWING))
					ecarts.push(`marque avant la ligne du champ : ${item.text}`);
				if (marque.dataset.for !== champ.id)
					ecarts.push(`data-for « ${marque.dataset.for} » ≠ « ${champ.id} »`);
			}
			expect(premiers(ecarts)).toEqual([]);
		},
	);
});

/* ============================================================
   R4 : la suite de nombres, champ collé au dernier terme
   ============================================================ */

describe('R4 : indice `suite`, le dernier terme et le champ dans un même bloc insécable', () => {
	it('l’indice est propagé aux items de la suite de nombres, et à eux seuls parmi les leçons d’algèbre', () => {
		const suite = (item: Item): unknown => ('suite' in item ? item.suite : undefined);
		for (const item of items(L4, 20)) expect(suite(item), item.text).toBe(true);
		for (const id of [L1, L2, L3])
			for (const item of items(id, 5)) expect(suite(item), item.text).toBeFalsy();
	});

	it('propagé aussi par le second retour d’itemDepuisExercice (leçon hors maths)', () => {
		const indice = { suite: true };
		const ex = { type: 'text' as const, question: '3 ; 6 ; 9 ; 12 ; @', answer: '15', ...indice };
		const item = itemDepuisExercice({ ...lecon(L4), subject: 'francais' }, ex);
		expect('suite' in item ? item.suite : undefined).toBe(true);
	});

	it('rendu : « t0 ; t1 ; t2 ; » puis un bloc .suite-fin « t3 ; [champ] », coupé au dernier « ; », un seul champ', () => {
		const ecarts: string[] = [];
		for (const item of items(L4, 60)) {
			const termes = item.text.match(/\d+/g) ?? [];
			const racine = rendu(item);
			const suite = racine.querySelector('.suite');
			const fin = suite?.querySelector('.suite-fin');
			if (!suite || !fin) {
				ecarts.push(`.suite ou .suite-fin absent : ${item.text}`);
				continue;
			}
			if (racine.querySelectorAll('input.ans').length !== 1)
				ecarts.push(`pas un seul champ : ${item.text}`);
			if (!fin.querySelector('input.ans')) ecarts.push(`champ hors de .suite-fin : ${item.text}`);
			if (texte(fin) !== `${termes[3]} ;`)
				ecarts.push(`.suite-fin « ${texte(fin)} » : ${item.text}`);
			if (fin.parentElement !== suite) ecarts.push(`.suite-fin pas enfant direct : ${item.text}`);
			const avant = [...suite.childNodes]
				.filter((n) => n !== fin)
				.map((n) => n.textContent ?? '')
				.join('')
				.replace(/[\s\u00a0\u202f]+/g, ' ')
				.trim();
			const attendu = `${termes[0]} ; ${termes[1]} ; ${termes[2]} ;`;
			if (avant !== attendu) ecarts.push(`avant .suite-fin « ${avant} » au lieu de « ${attendu} »`);
		}
		expect(premiers(ecarts)).toEqual([]);
	});
});

/* ============================================================
   R5 : « obtiens-tu » ne se coupe pas
   ============================================================ */

describe('R5 : « obtiens-tu » insécable dans la question du programme', () => {
	it('programmeHTML enveloppe « obtiens-tu » dans un span.insecable, la question restant entière', () => {
		const racine = dom(
			programmeHTML(
				'Nombre de départ\u00a0: 5. Ajoute 2. Multiplie par 4. Quel nombre obtiens-tu à la fin ? @',
				CHAMP,
			) ?? html``,
		);
		const question = racine.querySelector('.programme-question');
		expect(question, 'question absente').not.toBeNull();
		expect([...racine.querySelectorAll('.insecable')].map((n) => n.textContent)).toEqual([
			'obtiens-tu',
		]);
		expect(question?.querySelector('.insecable')).not.toBeNull();
		expect(texte(question ?? document.createElement('p'))).toBe(
			'Quel nombre obtiens-tu à la fin ?',
		);
	});
});

/* ============================================================
   Couplage données / motifs (vert pour □, lettre et programme ; rouge pour la suite
   tant que R4 manque)
   ============================================================ */

describe('couplage : tout énoncé généré est reconnu par sa mise en forme (sinon il retombe sur une ligne)', () => {
	/* Rougit si la donnée change de forme sans le motif (mutations jouées : « , donc » écrit
	   « ; donc » dans la question de src/data/maths/egalites-trous.ts, rouge sur les deux
	   leçons et sur le sprint ; « Nombre de départ : » sans insécable dans
	   src/data/maths/programme-calcul.ts, rouge sur le programme). */
	it.each([[L1], [L2]])(
		'%s : partiesEgalite reconnaît chaque énoncé, et le rendu passe par .egalite',
		(id) => {
			const ecarts: string[] = [];
			for (const item of items(id)) {
				if (!item.egalite) ecarts.push(`indice egalite absent : ${item.text}`);
				if (!partiesEgalite(item.text)) ecarts.push(`non reconnu : ${item.text}`);
				if (!rendu(item).querySelector('.egalite')) ecarts.push(`rendu d'une ligne : ${item.text}`);
			}
			expect(premiers(ecarts)).toEqual([]);
		},
	);

	it('programme : lignesProgramme reconnaît chaque énoncé (2 ou 3 étapes), et le rendu passe par .programme', () => {
		const ecarts: string[] = [];
		for (const item of items(L3)) {
			const lignes = lignesProgramme(item.text);
			if (!item.programme) ecarts.push(`indice programme absent : ${item.text}`);
			if (!lignes) ecarts.push(`non reconnu : ${item.text}`);
			else if (lignes.etapes.length < 2 || lignes.etapes.length > 3)
				ecarts.push(`${lignes.etapes.length} étapes lues : ${item.text}`);
			if (!rendu(item).querySelector('.programme')) ecarts.push(`rendu d'une ligne : ${item.text}`);
		}
		expect(premiers(ecarts)).toEqual([]);
	});

	it('suite de nombres : chaque énoncé est mis en forme (R4)', () => {
		const ecarts: string[] = [];
		for (const item of items(L4)) {
			if (!enonceMisEnFormeHTML(item, CHAMP)) ecarts.push(`aucune mise en forme : ${item.text}`);
			if (!rendu(item).querySelector('.suite .suite-fin'))
				ecarts.push(`rendu d'une ligne : ${item.text}`);
		}
		expect(premiers(ecarts)).toEqual([]);
	});
});

/* ============================================================
   Propagation des indices `egalite` / `programme` (verts)
   ============================================================ */

describe('itemDepuisExercice : egalite et programme propagés dans les DEUX retours', () => {
	const exEgalite: Exercise = {
		type: 'text',
		question: '□ + 25 = 80, donc □ = @',
		answer: '55',
		egalite: true,
	};
	const exProgramme: Exercise = {
		type: 'text',
		question:
			'Nombre de départ\u00a0: 5. Ajoute 2. Multiplie par 4. Quel nombre obtiens-tu à la fin ? @',
		answer: '28',
		programme: true,
	};

	/* Rougit si l'un des deux retours perd l'indice (mutations jouées : `egalite,` retiré du
	   retour hors maths, rouge sur « hors maths » seulement ; `programme,` retiré du retour
	   maths, rouge sur « maths » et sur le couplage du programme). */
	it.each([
		['maths', 'math'],
		['hors maths', 'francais'],
	])('retour %s : les deux indices passent', (_nom, subject) => {
		const l = { ...lecon(L1), subject };
		expect(itemDepuisExercice(l, exEgalite).egalite).toBe(true);
		expect(itemDepuisExercice(l, exProgramme).programme).toBe(true);
	});

	/* Rougit si l'indice est posé sans condition (mutation jouée : `egalite: true` dans le
	   retour maths, rouge, et le programme perd sa liste au profit de l'égalité). */
	it('absents pour la suite de nombres et pour une leçon tierce', () => {
		for (const id of [L4, 'math-calcul-parentheses']) {
			const item = withSeed(3, () => genLessonItem(lecon(id), 'cm1'));
			expect(item.egalite, id).toBeFalsy();
			expect(item.programme, id).toBeFalsy();
		}
	});
});

/* ============================================================
   dessinerCasesInconnues (vert)
   ============================================================ */

describe('dessinerCasesInconnues : la case dessinée, annoncée « case »', () => {
	const cases = (s: SafeHtml): Element[] => [...dom(s).querySelectorAll('.case-inconnue')];

	/* Rougit si le lecteur d'écran perd l'annonce (mutations jouées : `aria-hidden` retiré,
	   rouge ; `<span class="sr-only">case</span>` retiré, rouge). */
	it('chaque □ devient une case cachée au lecteur d’écran, suivie de « case » pour lui seul', () => {
		const racine = dom(dessinerCasesInconnues(html`${'□ + □ = 8'}`));
		const dessin = [...racine.querySelectorAll('.case-inconnue')];
		expect(dessin).toHaveLength(2);
		for (const c of dessin) {
			expect(c.getAttribute('aria-hidden')).toBe('true');
			expect(c.textContent).toBe('');
			const voisin = c.nextElementSibling;
			expect(voisin?.classList.contains('sr-only')).toBe(true);
			expect(voisin?.textContent).toBe('case');
		}
		expect(racine.innerHTML).not.toContain('□');
	});

	/* Rougit si le remplacement ignore la garde des balises (mutation jouée : motif /□/g, rouge). */
	it('un □ dans un attribut reste intact ; seul celui du texte est dessiné', () => {
		const racine = dom(dessinerCasesInconnues(brut('<span title="□">x</span> □')));
		expect(racine.querySelector('span[title]')?.getAttribute('title')).toBe('□');
		expect(racine.querySelectorAll('.case-inconnue')).toHaveLength(1);
	});

	/* Rougit si le balisage est réenveloppé comme du texte (mutation jouée : la sortie
	   anticipée rend html`${texte.balisage}`, « &lt; » devient « &amp;lt; », rouge). */
	it('un texte sans □ est rendu à l’identique, échappements compris', () => {
		const s = html`${'7 > 3 et 3 < 7'}`;
		expect(dessinerCasesInconnues(s).balisage).toBe(s.balisage);
	});

	/* Rougit si le texte est déséchappé avant remplacement (mutation jouée : balisage passé
	   par un décodage d'entités, rouge). */
	it('l’échappement de « < » est conservé', () => {
		const s = dessinerCasesInconnues(html`${'3 < □'}`);
		expect(s.balisage).toContain('&lt;');
		expect(cases(s)).toHaveLength(1);
	});
});

/* ============================================================
   partiesEgalite et egaliteHTML (verts)
   ============================================================ */

describe('partiesEgalite : l’égalité et son inconnue', () => {
	/* Rougit si la lettre n'est plus reconnue (mutation jouée : `(□|[A-Za-z])` réduit à
	   `(□)`, rouge sur la lettre ici et dans egaliteHTML et le couplage). */
	it.each([
		['□ + 25 = 80, donc □ = @', '□ + 25 = 80', '□'],
		['80 = □ + 25, donc □ = @', '80 = □ + 25', '□'],
		['7 × n = 56, donc n = @', '7 × n = 56', 'n'],
	])('« %s » → « %s », inconnue %s', (t, egalite, symbole) => {
		expect(partiesEgalite(t)).toEqual({ egalite, symbole });
	});

	/* Rougit si le compte de l'inconnue saute (mutation jouée : condition `!== 1` retirée,
	   rouge sur les deux derniers cas). */
	it.each([
		['□ + 25 = 80', 'sans « donc »'],
		['7 × 8 = 56, donc n = @', 'inconnue absente de l’égalité'],
		['□ + □ = 80, donc □ = @', 'inconnue en double'],
	])('« %s » → null (%s)', (t) => {
		expect(partiesEgalite(t)).toBeNull();
	});
});

describe('egaliteHTML : le champ à la place de la case, ou sous l’égalité pour une lettre', () => {
	/* Rougit si la classe « en tête » est mal posée (mutations jouées : `avant ? caseChamp :
	   caseEnTete` inversé, rouge sur les trois ; toujours caseChamp, rouge sur le premier). */
	it.each([
		['□ ÷ 3 = 9, donc □ = @', true],
		['25 + □ = 80, donc □ = @', false],
		['80 = □ + 25, donc □ = @', false],
	])('« %s » : case en tête = %s', (t, tete) => {
		const racine = dom(egaliteHTML(t, CHAMP) ?? html``);
		expect(racine.querySelector('.egalite')).not.toBeNull();
		expect(racine.querySelector('.egalite-case--tete') !== null).toBe(tete);
	});

	/* Rougit si le champ est posé deux fois (mutation jouée : `${caseChamp}` ajouté devant la
	   case, rouge sur les deux formes □). */
	it.each([['□ + 25 = 80, donc □ = @'], ['80 = □ + 25, donc □ = @'], ['7 × n = 56, donc n = @']])(
		'« %s » : un seul champ, ni « donc » ni □ affichés',
		(t) => {
			const racine = dom(egaliteHTML(t, CHAMP) ?? html``);
			expect(racine.querySelectorAll('#temoin')).toHaveLength(1);
			expect(texte(racine)).not.toContain('donc');
			expect(racine.innerHTML).not.toContain('□');
		},
	);

	/* Rougit si la lettre de la ligne du champ n'est plus balisée (mutation jouée :
	   `${symbole} = ` au lieu de `${lettre} = `, rouge). */
	it('lettre : l’égalité puis « n = [champ] », la lettre balisée .lettre-inconnue', () => {
		const racine = dom(egaliteHTML('7 × n = 56, donc n = @', CHAMP) ?? html``);
		expect(racine.querySelector('.egalite--lettre')).not.toBeNull();
		expect(texte(racine.querySelector('.egalite-eq') ?? racine)).toBe('7 × n = 56');
		const ligne = racine.querySelector('.egalite-ligne');
		expect(ligne?.querySelector('#temoin')).not.toBeNull();
		expect(texte(ligne ?? racine)).toBe('n =');
		const lettres = [...racine.querySelectorAll('.lettre-inconnue')].map((n) => n.textContent);
		expect(lettres).toEqual(['n', 'n']);
	});

	/* Rougit si l'appelant ne peut plus retomber sur le rendu d'une ligne (mutation jouée :
	   html`` rendu au lieu de null, rouge). */
	it('un énoncé d’une autre forme rend null', () => {
		expect(egaliteHTML('3 + 4 = @', CHAMP)).toBeNull();
	});
});

/* ============================================================
   lignesProgramme et programmeHTML (verts)
   ============================================================ */

describe('programme : départ, étapes en liste, question, un seul champ', () => {
	const DEUX =
		'Nombre de départ\u00a0: 5. Ajoute 2. Multiplie par 4. Quel nombre obtiens-tu à la fin ? @';
	const TROIS =
		'Nombre de départ\u00a0: 4. Ajoute 3. Multiplie par 2. Soustrais 5. Quel nombre obtiens-tu à la fin ? @';

	/* Rougit si les étapes ne sont plus découpées (mutation jouée : `[suite.trim()]`, rouge
	   ici, sur la liste et sur le couplage). */
	it.each([
		[DEUX, '5', ['Ajoute 2.', 'Multiplie par 4.']],
		[TROIS, '4', ['Ajoute 3.', 'Multiplie par 2.', 'Soustrais 5.']],
	])('lignesProgramme(%s)', (t, depart, etapes) => {
		const l = lignesProgramme(t);
		expect(l?.depart).toBe(depart);
		expect(l?.etapes).toEqual(etapes);
		expect(l?.question).toBe('Quel nombre obtiens-tu à la fin ?');
	});

	/* Rougit si la liste perd une étape ou en dédouble une (mutation jouée : `etapes.slice(1)`,
	   rouge). */
	it.each([
		[DEUX, 2],
		[TROIS, 3],
	])('programmeHTML : autant de <li> que d’étapes, un seul champ, le départ affiché', (t, n) => {
		const racine = dom(programmeHTML(t, CHAMP) ?? html``);
		expect(racine.querySelectorAll('ol li')).toHaveLength(n);
		expect(racine.querySelectorAll('#temoin')).toHaveLength(1);
		expect(texte(racine.querySelector('.programme-depart') ?? racine)).toMatch(
			/^Nombre de départ : \d+$/,
		);
	});

	/* Moitié programmeHTML : rougit si html`` est rendu au lieu de null (mutation jouée,
	   rouge). Moitié lignesProgramme : aucune mutation d'une ligne trouvée ne la fait
	   rougir (l'énoncé d'égalité n'a pas de « . » et échoue au motif quoi qu'on retire) ;
	   elle documente le contrat, sans le garder. */
	it('hors forme : null', () => {
		expect(lignesProgramme('□ + 25 = 80, donc □ = @')).toBeNull();
		expect(programmeHTML('Calcule 3 + 4. @', CHAMP)).toBeNull();
	});
});

/* ============================================================
   Sprint (verts) : égalité sans « donc », champ nommé
   ============================================================ */

describe('sprint : l’égalité seule, case dessinée, champ nommé (D2, D11)', () => {
	/* Rougit si le sprint réaffiche le texte linéaire (mutation jouée : branche `egalite`
	   retirée de sprintQuestionBody, rouge : « donc » réaffiché). */
	it('nombre manquant : ni « donc » ni □ brut, une case dessinée, un seul champ #sprintInput', () => {
		for (let g = 1; g <= 20; g++) {
			const item = withSeed(g, () => genLessonItem(lecon(L1), 'cm1'));
			const racine = dom(sprintQuestionBody(item));
			expect(texte(racine), item.text).not.toContain('donc');
			expect(racine.innerHTML, item.text).not.toContain('□');
			expect(racine.querySelectorAll('.case-inconnue'), item.text).toHaveLength(1);
			expect(racine.querySelectorAll('#sprintInput')).toHaveLength(1);
		}
	});

	/* Rougit si le nom accessible saute d'une des deux branches (mutation jouée : `${nom}`
	   retiré du champ numérique, rouge sur le premier cas ; du champ texte, rouge sur le
	   second). */
	it.each([
		['numérique', (): Item => withSeed(4, () => genLessonItem(lecon(L1), 'cm1'))],
		[
			'texte',
			(): Item => ({
				text: 'Écris le pluriel de « cheval » : @',
				answer: 'chevaux',
				kind: 'text',
				_lesson: 'fr-test',
			}),
		],
	])('champ %s : aria-label non vide', (_nom, fabrique) => {
		const champ = dom(sprintQuestionBody(fabrique())).querySelector('#sprintInput');
		expect((champ?.getAttribute('aria-label') ?? '').trim()).not.toBe('');
	});
});

/* R3 (relecture accessibilité, 30/12/2026) : un aria-label qui cite l'énoncé du journal ne
   lit pas « carré blanc ». Le stockage garde U+25A1 ; seul le libellé le nomme « case ». */
describe('R3 : nommerCasesInconnues', () => {
	it('nomme chaque case « case » et laisse le reste intact', () => {
		expect(nommerCasesInconnues('□ + 25 = 80, donc □ = …')).toBe('case + 25 = 80, donc case = …');
		expect(nommerCasesInconnues('7 × n = 56')).toBe('7 × n = 56');
		expect(nommerCasesInconnues('')).toBe('');
	});
});
