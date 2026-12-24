/* ============================================================
   #754 — Longueur du nom accessible de la figure de périmètre CM1.
   Un devoir partagé par lien transporte la RECETTE de chaque figure, validée à l'arrivée
   par le schéma de lien (`src/core/partage/figures.ts`) : le nom accessible (`libelle`) et
   la description (`desc`) d'un polygone coté y sont bornés à 300 caractères. Au-delà,
   l'item est refusé : un devoir qui le contient ne s'envoie pas. Le nom accessible du CM1
   énumère tout ce que l'enfant voyant lit sur le dessin (mesures, côtés sans mesure,
   petits traits, angles droits) : c'est lui qui s'approche de la borne.
   Deux preuves : sur un large échantillon (toutes familles), le nom accessible du SVG tient
   dans 300 caractères ET la recette passe le schéma de lien ; et le pire cas, construit à
   la main, tient lui aussi.
   ============================================================ */
import { describe, it, expect } from 'vitest';
import { getLessonById } from '../src/core/catalog';
import type { Exercise } from '../src/core/exercise';
import { SCHEMAS_FIGURE } from '../src/core/partage/figures';
import { recetteDe } from '../src/core/recette-fragment';
import { withSeed } from '../src/core/utils';
import { libelleFigureCm1 } from '../src/data/maths/perimetre';

/** Borne du schéma de lien pour `libelle` et `desc` (règle d'entrée du devoir partagé). */
const BORNE = 300;

const PERIMETRE = getLessonById('mes-perimetre-cotes');
if (!PERIMETRE) throw new Error('leçon absente : mes-perimetre-cotes');
const LECON = PERIMETRE;

const ENTITES: Record<string, string> = {
	'&amp;': '&',
	'&lt;': '<',
	'&gt;': '>',
	'&quot;': '"',
	'&#39;': "'",
};
const texteBrut = (s: string): string => s.replace(/&(?:amp|lt|gt|quot|#39);/g, (e) => ENTITES[e]);

/** Nom accessible d'une figure : l'`aria-label` de la racine, à défaut le `<title>`. */
function nomAccessible(svg: string): string | null {
	const racine = /<svg\b[^>]*>/.exec(svg)?.[0] ?? '';
	const aria = /\saria-label="([^"]*)"/.exec(racine);
	if (aria) return texteBrut(aria[1]);
	const titre = /<title>([^<]*)<\/title>/.exec(svg);
	return titre ? texteBrut(titre[1]) : null;
}

interface FigureTiree {
	svg: string;
	spec: unknown;
	/** Polygone codé de 4 côtés, deux familles de traits, tous les angles droits. */
	rectangleCode: boolean;
	cotes: number;
}

function figuresTirees(graine: number, n: number): FigureTiree[] {
	const items = withSeed(graine, () =>
		Array.from({ length: n }, (): Exercise => LECON.exerciseType.generate({ level: 'cm1' })),
	);
	const out: FigureTiree[] = [];
	for (const ex of items) {
		if (!('figure' in ex) || !ex.figure) continue;
		const recette = recetteDe(ex.figure);
		const spec = recette?.k === 'figure' ? recette.spec : undefined;
		const poly = spec?.kind === 'polygoneCote' ? spec : undefined;
		const familles = new Set((poly?.marques ?? []).filter((m) => m > 0));
		out.push({
			svg: ex.figure.balisage,
			spec,
			cotes: poly?.points.length ?? 0,
			rectangleCode:
				poly !== undefined &&
				poly.points.length === 4 &&
				familles.size === 2 &&
				(poly.anglesDroits ?? []).length === 4,
		});
	}
	return out;
}

describe('#754 — nom accessible de la figure de périmètre CM1 : au plus 300 caractères', () => {
	const figures = figuresTirees(7541, 3_000);

	it('sur l’échantillon (toutes familles), le nom accessible tient dans la borne du lien', () => {
		const trop = figures
			.map((f) => nomAccessible(f.svg) ?? '')
			.filter((nom) => nom.length > BORNE)
			.map((nom) => `${nom.length} : ${nom}`);
		expect(trop.slice(0, 3), `${trop.length} noms trop longs`).toEqual([]);
		// Planchers : l'échantillon contient bien des figures, chacune nommée, et les plus
		// bavardes (rectangle codé : deux familles de traits ET tous les angles droits, puis
		// les figures en L à six côtés).
		expect(figures.length).toBeGreaterThan(1_500);
		expect(figures.every((f) => (nomAccessible(f.svg) ?? '').length > 0)).toBe(true);
		expect(figures.filter((f) => f.rectangleCode).length).toBeGreaterThan(50);
		expect(figures.filter((f) => f.cotes === 6).length).toBeGreaterThan(300);
	});

	it('chaque recette de figure passe le schéma du devoir partagé', () => {
		const refus: string[] = [];
		for (const f of figures) {
			try {
				SCHEMAS_FIGURE.polygoneCote.lire(f.spec, 'figure');
			} catch (e) {
				refus.push(`${e instanceof Error ? e.message : String(e)} — ${nomAccessible(f.svg)}`);
			}
		}
		expect(refus.slice(0, 3), `${refus.length} recettes refusées`).toEqual([]);
	});

	it('témoin : le schéma refuse bien un nom accessible de 301 caractères', () => {
		const spec = figures.find((f) => f.rectangleCode)?.spec;
		if (!spec || typeof spec !== 'object') throw new Error('aucun rectangle codé tiré');
		const trop = { ...spec, libelle: 'x'.repeat(BORNE + 1) };
		const juste = { ...spec, libelle: 'x'.repeat(BORNE) };
		expect(() => SCHEMAS_FIGURE.polygoneCote.lire(juste, 'figure')).not.toThrow();
		expect(() => SCHEMAS_FIGURE.polygoneCote.lire(trop, 'figure')).toThrow();
	});

	it('pire cas construit : rectangle codé, deux familles de traits, quatre angles droits, un côté inconnu', () => {
		// Le plus long des cas résolubles : les mesures les plus longues (deux chiffres), le
		// côté inconnu, et les deux côtés que les petits traits rendent égaux sans mesure.
		const nom = libelleFigureCm1({
			points: [
				[0, 0],
				[30, 0],
				[30, 12],
				[0, 12],
			],
			labels: ['30', '?', '', ''],
			marques: [1, 2, 1, 2],
			anglesDroits: [0, 1, 2, 3],
		});
		expect(nom).toContain('côté inconnu');
		expect(nom).toMatch(/petits traits/);
		expect(nom.length, `${nom.length} caractères : ${nom}`).toBeLessThanOrEqual(BORNE);
	});
});
