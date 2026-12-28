/* ============================================================
   Correction rédigée d'une saisie (#758, commentaire du 29/12/2026).

   Le format `text` gagne un champ optionnel `correction` : un texte général et des
   textes CIBLÉS sur une erreur prévue (« multiplier au lieu de diviser », « arrêt à la
   division »). `texteCorrection` choisit lequel montrer après une réponse fausse.

   Exigence éprouvée ici, sur des corrections fabriquées (indépendantes de la leçon) :
   - le texte ciblé ne sort que si la saisie VAUT la réponse prévue, y compris écrite
     autrement (espaces autour, espace des milliers, zéro de tête) ;
   - toute autre saisie fausse reçoit le texte général ;
   - rien du tout sans correction ou sur une saisie vide ;
   - la correction voyage intacte dans le lien de séance partagée.
   Les textes réels de la fraction d'une grandeur sont éprouvés dans
   `fraction-grandeur.test.ts`.
   ============================================================ */
import { describe, it, expect } from 'vitest';
import { texteCorrection } from '../src/core/correction-saisie';
import type { CorrectionSaisie, Exercise } from '../src/core/exercise';
import { decoderEnvoi, encoderEnvoi } from '../src/core/partage/envoi';
import type { Envoi } from '../src/core/partage/envoi';

const GENERALE = 'Trois quarts (3/4) de 20 €, c’est 20 ÷ 4 = 5, puis 5 × 3 = 15, donc 15 €.';
const ARRET = '5 €, c’est un seul quart (20 ÷ 4 = 5). Il en faut trois : 5 × 3 = 15, donc 15 €.';
const MILLE = 'Texte ciblé sur 10000.';

const CORRECTION: CorrectionSaisie = {
	generale: GENERALE,
	ciblees: [
		{ reponse: '5', texte: ARRET },
		{ reponse: '10000', texte: MILLE },
	],
};

describe('texteCorrection : quel texte après une réponse fausse', () => {
	it('sans correction : aucun texte, quelle que soit la saisie', () => {
		expect(texteCorrection(undefined, '5')).toBeUndefined();
		expect(texteCorrection(undefined, '')).toBeUndefined();
	});

	it('saisie vide : aucun texte (rien n’a été répondu)', () => {
		expect(texteCorrection(CORRECTION, '')).toBeUndefined();
	});

	it('la saisie vaut la réponse prévue : le texte ciblé', () => {
		expect(texteCorrection(CORRECTION, '5')).toBe(ARRET);
		expect(texteCorrection(CORRECTION, '10000')).toBe(MILLE);
	});

	it('la même valeur écrite autrement reste ciblée (espaces autour, espace des milliers, zéro de tête)', () => {
		expect(texteCorrection(CORRECTION, ' 5 ')).toBe(ARRET);
		expect(texteCorrection(CORRECTION, '05')).toBe(ARRET);
		expect(texteCorrection(CORRECTION, '10 000')).toBe(MILLE);
		expect(texteCorrection(CORRECTION, '10\u202f000')).toBe(MILLE);
	});

	it('toute autre saisie fausse : le texte général (nombre voisin, multiple, préfixe, non-nombre, négatif, zéro)', () => {
		for (const saisie of ['6', '50', '55', '1000', '100000', 'x', '-5', '0']) {
			expect(texteCorrection(CORRECTION, saisie), `saisie « ${saisie} »`).toBe(GENERALE);
		}
	});

	it('une correction sans texte ciblé rend toujours le texte général', () => {
		const seule: CorrectionSaisie = { generale: GENERALE };
		expect(texteCorrection(seule, '5')).toBe(GENERALE);
		expect(texteCorrection(seule, '15')).toBe(GENERALE);
	});
});

function enJson(x: unknown): unknown {
	return JSON.parse(JSON.stringify(x));
}

async function allerRetour(exercices: Exercise[]): Promise<void> {
	const envoi: Envoi = {
		id: 'AAAAAAAAAAAA',
		libelle: 'Correction rédigée',
		nature: 'lecon',
		niveau: 'cm1',
		blocs: [{ lecon: 'num-frac-grandeur-parts', exercices }],
	};
	const attendu = enJson(envoi);
	const decodage = await decoderEnvoi(await encoderEnvoi(envoi));
	expect(decodage.ok).toBe(true);
	if (decodage.ok) expect(enJson(decodage.valeur)).toEqual(attendu);
}

describe('séance partagée : la correction survit au lien', () => {
	it('un exercice de saisie avec correction générale ET ciblée revient identique', async () => {
		await allerRetour([
			{
				type: 'text',
				question: 'Combien font 3/4 de 20 € ? @ €',
				answer: '15',
				parle: 'Combien font trois quarts de 20 euros ?',
				correction: CORRECTION,
			},
		]);
	});

	it('une correction sans texte ciblé revient identique, et un exercice sans correction aussi', async () => {
		await allerRetour([
			{
				type: 'text',
				question: 'Combien fait 1/4 de 20 € ? @ €',
				answer: '5',
				correction: { generale: GENERALE },
			},
			{ type: 'text', question: 'Combien fait 1/5 de 20 € ? @ €', answer: '4' },
		]);
	});

	it('après le lien, le texte ciblé se retrouve encore', async () => {
		const envoi: Envoi = {
			id: 'AAAAAAAAAAAA',
			libelle: 'Correction rédigée',
			nature: 'lecon',
			niveau: 'cm1',
			blocs: [
				{
					lecon: 'num-frac-grandeur-parts',
					exercices: [
						{
							type: 'text',
							question: 'Combien font 3/4 de 20 € ? @ €',
							answer: '15',
							correction: CORRECTION,
						},
					],
				},
			],
		};
		const decodage = await decoderEnvoi(await encoderEnvoi(envoi));
		expect(decodage.ok).toBe(true);
		if (!decodage.ok || decodage.valeur.nature !== 'lecon') throw new Error('envoi non relu');
		const [ex] = decodage.valeur.blocs[0].exercices;
		expect(ex.type).toBe('text');
		if (ex.type === 'text') expect(texteCorrection(ex.correction, '5')).toBe(ARRET);
	});
});
