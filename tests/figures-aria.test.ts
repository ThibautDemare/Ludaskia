/* ============================================================
   Garde-fou aria-label / <title> des figures SVG (nettoyage #353).
   ------------------------------------------------------------
   `svgCanvas` a désormais `ariaLabel` par défaut = `title` (title placé AVANT
   ariaLabel dans la signature). Comme `title`/`desc`/`ariaLabel` sont tous des
   `string`, une transposition d'arguments passerait le typecheck : ces tests
   verrouillent donc explicitement (1) le défaut `ariaLabel = title` et l'override,
   (2) que les figures dont l'aria-label DIFFÈRE du titre gardent les bonnes valeurs,
   (3) que le rendu décoratif ne pose ni role, ni aria-label, ni <title>.
   ============================================================ */
import { describe, it, expect } from 'vitest';
import {
	svgCanvas,
	renderAngle,
	renderFractionBarre,
	renderFractionSomme,
	renderFractionCollection,
	renderGroupes,
	renderHorloge,
	renderPolygoneCote,
	renderSymJuger,
	renderSymMiroir,
	renderSymImage,
} from '../src/core/figures';
import { enveloppeSvg } from '../src/core/figures/primitives';

const ariaOf = (svg: string) => svg.match(/aria-label="([^"]*)"/)?.[1];
const titleOf = (svg: string) => svg.match(/<title>(.*?)<\/title>/)?.[1];

describe('svgCanvas : contrat aria-label / title', () => {
	it('ariaLabel omis → défaut = title', () => {
		const svg = svgCanvas(10, 10, 'Titre', 'Description', '<g/>');
		expect(svg).toContain('role="img"');
		expect(ariaOf(svg)).toBe('Titre');
		expect(titleOf(svg)).toBe('Titre');
		expect(svg).toContain('<desc>Description</desc>');
	});

	it('ariaLabel explicite → prime sur title', () => {
		const svg = svgCanvas(10, 10, 'Titre', 'Description', '<g/>', 'cls', 'Libellé riche');
		expect(ariaOf(svg)).toBe('Libellé riche');
		expect(titleOf(svg)).toBe('Titre');
	});

	it('décoratif → ni role, ni aria-label, ni <title> (aria-hidden)', () => {
		const svg = svgCanvas(10, 10, '', '', '<g/>', 'cls', '', true);
		expect(svg).toContain('aria-hidden="true"');
		expect(svg).not.toContain('role="img"');
		expect(svg).not.toContain('aria-label');
		expect(svg).not.toContain('<title>');
	});
});

describe('figures : aria-label ≠ title là où il doit différer', () => {
	const cas = [
		{
			nom: 'renderAngle',
			svg: renderAngle(90, 105),
			aria: 'Angle formé par deux demi-droites',
			title: 'Angle',
		},
		{
			nom: 'renderFractionSomme',
			svg: renderFractionSomme([1, 4], [2, 4]),
			aria: 'Addition de deux fractions',
			title: 'Addition de fractions',
		},
		{
			nom: 'renderFractionCollection',
			svg: renderFractionCollection(1, 2, 4),
			aria: 'Collection en parts égales',
			title: 'Collection',
		},
		{
			nom: 'renderGroupes',
			svg: renderGroupes(3, 12),
			aria: '12 jetons à partager dans 3 paniers',
			title: 'Partage de jetons',
		},
		{
			nom: 'renderHorloge',
			svg: renderHorloge(10, 15),
			aria: 'Horloge à aiguilles',
			title: 'Horloge',
		},
		{
			nom: 'renderPolygoneCote',
			svg: renderPolygoneCote(
				[
					[0, 0],
					[5, 0],
					[5, 3],
					[0, 3],
				],
				['5', '3', '5', '3'],
			),
			aria: 'Figure géométrique cotée',
			title: 'Figure cotée',
		},
		{
			nom: 'renderSymJuger',
			svg: renderSymJuger('coeur'),
			aria: 'Figure de symétrie',
			title: 'Figure',
		},
		{
			nom: 'renderSymMiroir',
			svg: renderSymMiroir('drapeau', 'v'),
			aria: 'Une figure devant un miroir',
			title: 'Figure et miroir',
		},
	];

	it.each(cas)('$nom : aria-label et title distincts et corrects', ({ svg, aria, title }) => {
		expect(ariaOf(svg)).toBe(aria);
		expect(titleOf(svg)).toBe(title);
		expect(aria).not.toBe(title);
	});
});

describe('figures : aria-label = title (défaut) là où ils coïncident', () => {
	it('renderFractionBarre : aria-label == title', () => {
		const svg = renderFractionBarre(1, 2);
		expect(ariaOf(svg)).toBe('Fraction');
		expect(titleOf(svg)).toBe('Fraction');
	});
});

describe('renderSymImage : rendu décoratif (figure DANS un bouton-choix QCM)', () => {
	it('ne pose ni role, ni aria-label, ni <title>', () => {
		const svg = renderSymImage('drapeau', 'v', 'reflet');
		expect(svg).toContain('aria-hidden="true"');
		expect(svg).not.toContain('role="img"');
		expect(svg).not.toContain('aria-label');
		expect(svg).not.toContain('<title>');
	});
});

/* ---------- Enveloppe partagée (#826, tranche B) ----------
   `svgCanvas` passe désormais par `enveloppeSvg`, que la suite de motifs appelle sans
   `figure-svg` ni `<title>`. Deux exigences : l'enveloppe tient son contrat dans chaque
   combinaison d'options, et la sortie de `svgCanvas` reste celle d'avant la refonte (les
   chaînes ci-dessous sont celles que produisait `svgCanvas` sur `main` avant #826). */

const XMLNS = 'xmlns="http://www.w3.org/2000/svg"';

describe('enveloppeSvg : contrat de l’enveloppe accessible', () => {
	it('titre et desc : role img, aria-label = titre par défaut, <title> puis <desc>, classe telle quelle', () => {
		const svg = enveloppeSvg(
			{ w: 10, h: 20, classe: 'motif-svg x', titre: 'T', desc: 'D' },
			'<g/>',
		);
		expect(svg).toContain('class="motif-svg x"');
		expect(svg).toContain('viewBox="0 0 10 20"');
		expect(svg).toContain('role="img"');
		expect(ariaOf(svg)).toBe('T');
		expect(svg).toContain('<title>T</title><desc>D</desc><g/></svg>');
	});

	it('ariaLabel explicite : prime sur le titre', () => {
		const svg = enveloppeSvg({ w: 10, h: 20, classe: 'c', titre: 'T', ariaLabel: 'Libellé' }, '');
		expect(ariaOf(svg)).toBe('Libellé');
		expect(titleOf(svg)).toBe('T');
	});

	it('sans titre ni desc : ni <title> ni <desc>, le SVG est nommé par son seul aria-label', () => {
		const svg = enveloppeSvg({ w: 10, h: 20, classe: 'motif-svg', ariaLabel: 'Étape 1' }, '<g/>');
		expect(svg).toContain('role="img"');
		expect(ariaOf(svg)).toBe('Étape 1');
		expect(svg).not.toContain('<title');
		expect(svg).not.toContain('<desc');
	});

	it('décoratif : aria-hidden, ni role, ni aria-label, ni <title>/<desc>, même si on les fournit', () => {
		const svg = enveloppeSvg(
			{ w: 10, h: 20, classe: 'c', titre: 'T', desc: 'D', ariaLabel: 'L', decoratif: true },
			'<g/>',
		);
		expect(svg).toContain('aria-hidden="true"');
		for (const absent of ['role=', 'aria-label', '<title', '<desc'])
			expect(svg).not.toContain(absent);
		expect(svg).toContain('<g/>');
	});

	it.each([false, true])(
		'intrinsèque, décoratif %s : width/height = viewBox ; sans intrinsèque, ni l’un ni l’autre',
		(decoratif) => {
			const avec = enveloppeSvg(
				{ w: 12, h: 34, classe: 'c', ariaLabel: 'L', decoratif, intrinseque: true },
				'',
			);
			expect(avec).toContain('width="12" height="34"');
			const sans = enveloppeSvg({ w: 12, h: 34, classe: 'c', ariaLabel: 'L', decoratif }, '');
			expect(sans).not.toMatch(/\s(width|height)=/);
		},
	);

	it('échappement : titre, desc et aria-label échappés ; le corps, non', () => {
		const svg = enveloppeSvg(
			{ w: 10, h: 10, classe: 'c', titre: `A<B & "C"`, desc: `l'été > 0`, ariaLabel: `x"y<z` },
			'<rect x="1"/>',
		);
		expect(svg).toContain('<title>A&lt;B &amp; &quot;C&quot;</title>');
		expect(svg).toContain('<desc>l&#39;été &gt; 0</desc>');
		expect(svg).toContain('aria-label="x&quot;y&lt;z"');
		expect(svg).toContain('<rect x="1"/>');
	});
});

describe('svgCanvas : sortie inchangée par la refonte (chaînes d’avant #826)', () => {
	it.each([
		[
			'titre et desc à échapper',
			svgCanvas(10, 20, 'T<1>', 'D&"2"', '<g/>'),
			`<svg class="figure-svg" viewBox="0 0 10 20" role="img" aria-label="T&lt;1&gt;" ${XMLNS}><title>T&lt;1&gt;</title><desc>D&amp;&quot;2&quot;</desc><g/></svg>`,
		],
		[
			'classe, aria-label explicite, intrinsèque',
			svgCanvas(10, 20, 'T', 'D', '<g/>', 'cls', "L'étiquette", false, true),
			`<svg class="figure-svg cls" width="10" height="20" viewBox="0 0 10 20" role="img" aria-label="L&#39;étiquette" ${XMLNS}><title>T</title><desc>D</desc><g/></svg>`,
		],
		[
			'décoratif',
			svgCanvas(10, 20, 'T', 'D', '<g/>', 'cls', 'T', true),
			`<svg class="figure-svg cls" viewBox="0 0 10 20" aria-hidden="true" ${XMLNS}><g/></svg>`,
		],
		[
			'décoratif et intrinsèque',
			svgCanvas(10, 20, 'T', 'D', '<g/>', '', 'T', true, true),
			`<svg class="figure-svg" width="10" height="20" viewBox="0 0 10 20" aria-hidden="true" ${XMLNS}><g/></svg>`,
		],
		[
			'desc vide : <desc></desc> gardé',
			svgCanvas(10, 20, 'T', '', '<g/>'),
			`<svg class="figure-svg" viewBox="0 0 10 20" role="img" aria-label="T" ${XMLNS}><title>T</title><desc></desc><g/></svg>`,
		],
		[
			'titre vide : <title></title> et aria-label vide gardés',
			svgCanvas(10, 20, '', '', '<g/>'),
			`<svg class="figure-svg" viewBox="0 0 10 20" role="img" aria-label="" ${XMLNS}><title></title><desc></desc><g/></svg>`,
		],
	])('%s', (_nom, recu, attendu) => {
		expect(recu).toBe(attendu);
	});
});
