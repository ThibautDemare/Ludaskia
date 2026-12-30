/* ============================================================
   Suites de motifs (#826, tranche B) : les deux `FigureSpec` dans un lien partagé.

   Tests écrits AVANT le code, par un auteur distinct de l'intégrateur. Source : contrat
   technique § 7.1 (les deux sortes de figure) et § 7.3 (schéma : cellules dans la boîte,
   aucune case en double, aucun texte libre), critère 11 de l'issue (aucune couleur).

   Fichier séparé du module de données : il n'importe que le décodeur, donc ses échecs
   disent « schéma absent ou trop permissif », jamais « module introuvable ».

   Chaque refus est écrit avec son pendant ACCEPTÉ, dans le même test : avant que le
   schéma existe, un décodeur qui refuse la sorte inconnue passerait sinon tous les refus.
   Le lien est forgé en texte JSON (motif de `partage-schemas.test.ts`) ; le bloc porte
   une leçon déjà au catalogue, pour que seul le schéma de la figure soit en jeu.
   ============================================================ */
import { describe, expect, it } from 'vitest';
import { encoderTexte, type Decodage } from '../src/core/partage/codec';
import { decoderEnvoi, type Envoi } from '../src/core/partage/envoi';

type Cellule = [number, number];
type Objet = Record<string, unknown>;

const j = (v: unknown): string => JSON.stringify(v);

/** Équerre 1, 3, 5, puis 7 (contrat § 4, premier exemple). */
const ETAPES: Cellule[][] = [
	[[0, 0]],
	[
		[0, 0],
		[1, 0],
		[0, 1],
	],
	[
		[0, 0],
		[1, 0],
		[2, 0],
		[0, 1],
		[0, 2],
	],
];
const JUSTE: Cellule[] = [
	[0, 0],
	[1, 0],
	[2, 0],
	[3, 0],
	[0, 1],
	[0, 2],
	[0, 3],
];
const PARTIELLE: Cellule[] = [
	[0, 0],
	[1, 0],
	[2, 0],
	[3, 0],
	[0, 1],
	[0, 2],
];
const DISPOSITION: Cellule[] = [
	[0, 0],
	[1, 0],
	[2, 0],
	[3, 0],
	[0, 1],
	[1, 1],
	[2, 1],
];

const specSuite = (o: Objet = {}): Objet => ({
	kind: 'suiteMotifs',
	forme: 'carre',
	boite: 5,
	etapes: ETAPES,
	solution: JUSTE,
	...o,
});
const specPropose = (lettre: string, cellules: Cellule[], o: Objet = {}): Objet => ({
	kind: 'motifPropose',
	forme: 'carre',
	boite: 5,
	cellules,
	lettre,
	...o,
});
const recette = (spec: Objet): Objet => ({ k: 'figure', spec });

const exerciceSaisie = (spec: Objet): Objet => ({
	type: 'text',
	question: "Combien de formes à l'étape 4 ? Réponse\u00a0: @ formes",
	answer: '7',
	figure: recette(spec),
});
const exerciceQcm = (propositions: Objet[], figure: Objet = specSuite()): Objet => ({
	type: 'qcm',
	question: "Quel dessin vient à l'étape 4 ?",
	answer: 'le dessin A',
	choices: ['le dessin A', 'le dessin B', 'le dessin C'],
	choicesView: propositions.map((spec, i) => ({
		html: recette(spec),
		label: `Dessin ${'ABC'[i]}\u00a0: un dessin de carrés`,
	})),
	figure: recette(figure),
});
const PROPOSITIONS = (): Objet[] => [
	specPropose('A', JUSTE),
	specPropose('B', PARTIELLE),
	specPropose('C', DISPOSITION),
];

async function ouvrir(exercice: Objet): Promise<Decodage<Envoi>> {
	const json = j({
		id: 'AbCdEfGhIj_-',
		libelle: 'Les dessins',
		nature: 'lecon',
		niveau: 'cm1',
		blocs: [{ lecon: 'math-tables-addition', exercices: [exercice] }],
	});
	return decoderEnvoi(await encoderTexte('envoi', json));
}
const verdict = <T>(d: Decodage<T>): string => (d.ok ? 'accepté' : `refusé (${d.raison})`);

/** Le pendant valide est accepté, la variante est refusée par le schéma. */
async function refuseeContreValide(valide: Objet, variante: Objet): Promise<void> {
	expect(verdict(await ouvrir(valide)), 'pendant valide').toBe('accepté');
	expect(verdict(await ouvrir(variante)), 'variante').toBe('refusé (schema)');
}

describe('lien partagé : la suite de dessins (suiteMotifs) et les propositions (motifPropose)', () => {
	it('accepte la figure d’une saisie, et la rend telle quelle', async () => {
		const d = await ouvrir(exerciceSaisie(specSuite()));
		expect(verdict(d)).toBe('accepté');
		if (!d.ok || d.valeur.nature === 'dictee') return;
		const ex = d.valeur.blocs[0]?.exercices[0];
		expect(ex?.type).toBe('text');
		if (ex?.type === 'text') expect(ex.figure, 'figure non rebâtie').toBeDefined();
	});

	it('accepte un QCM : la suite en figure, trois dessins proposés en choix', async () => {
		expect(verdict(await ouvrir(exerciceQcm(PROPOSITIONS())))).toBe('accepté');
	});

	it('accepte l’escalier (quatre étapes montrées) et le carré de 25 (boîte pleine)', async () => {
		const escalier = (m: number): Cellule[] =>
			Array.from({ length: m }, (_, i) =>
				Array.from({ length: i + 1 }, (_, jj): Cellule => [i, jj]),
			).flat();
		const carre = (m: number): Cellule[] =>
			Array.from({ length: m * m }, (_, k): Cellule => [k % m, Math.floor(k / m)]);
		expect(
			verdict(
				await ouvrir(
					exerciceSaisie(specSuite({ etapes: [1, 2, 3, 4].map(escalier), solution: escalier(5) })),
				),
			),
			'escalier',
		).toBe('accepté');
		expect(
			verdict(
				await ouvrir(
					exerciceSaisie(specSuite({ etapes: [2, 3, 4].map(carre), solution: carre(5) })),
				),
			),
			'carré 25',
		).toBe('accepté');
	});

	it.each([
		['une cellule hors de la boîte (colonne 5, boîte 5)', { solution: [...JUSTE, [5, 0]] }],
		['une cellule négative', { solution: [...JUSTE.slice(1), [-1, 0]] }],
		[
			'une case en double dans une étape',
			{ etapes: [...ETAPES.slice(0, 2), [...ETAPES[2], [0, 0]]] },
		],
		['une forme inconnue', { forme: 'etoile' }],
		['une couleur glissée dans la spec (critère 11)', { couleur: 'rouge' }],
		['une boîte absurde', { boite: 1000 }],
		['une coordonnée non entière', { solution: [...JUSTE.slice(1), [0.5, 0]] }],
	])('suiteMotifs : refuse %s', async (_cas, variante) => {
		await refuseeContreValide(exerciceSaisie(specSuite()), exerciceSaisie(specSuite(variante)));
	});

	it.each([
		['une lettre hors de A, B, C', 'D', {}],
		['une cellule hors de sa boîte', 'C', { cellules: [...DISPOSITION, [0, 5]] }],
		['une case en double', 'C', { cellules: [...DISPOSITION, [1, 1]] }],
		['une couleur glissée dans la spec (critère 11)', 'C', { couleur: 'vert' }],
	])('motifPropose : refuse %s', async (_cas, lettre, variante) => {
		const avec = (dernier: Objet): Objet => exerciceQcm([...PROPOSITIONS().slice(0, 2), dernier]);
		await refuseeContreValide(
			avec(specPropose('C', DISPOSITION)),
			avec(specPropose(lettre, DISPOSITION, variante)),
		);
	});
});
