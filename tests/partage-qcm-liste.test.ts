/* ============================================================
   Séance partagée (#734) × liste à cocher (#802) — le schéma du lien. Logique pure.
   ------------------------------------------------------------
   Un `qcmMulti` voyage désormais sous deux formes, et le décodeur d'un lien doit tenir les
   deux sans les confondre :
   - AVEC `liste` (#802) : « aucun » est une réponse, donc `correctes` peut être vide ; une
     preuve par proposition, à SA place (le runner lit la preuve d'un nombre à l'index de ce
     nombre) ; toute bonne réponse est une des propositions ;
   - SANS `liste` (propriétés de figures, #253) : les règles d'avant, au moins une bonne
     réponse, toutes parmi les propositions (critère 14).
   Chaque refus est vérifié à la LECTURE (lien forgé, via `encoderTexte`, qui ne valide rien)
   et à l'ÉCRITURE (`encoderEnvoi` : l'appli ne doit pas émettre un lien que l'enfant
   refuserait). Chaque refus a son pendant accepté : un décodeur qui refuse tout passerait
   la moitié de ce fichier.
   ============================================================ */
import { describe, expect, it } from 'vitest';
import { encoderTexte, type Decodage } from '../src/core/partage/codec';
import { decoderEnvoi, encoderEnvoi, type Envoi } from '../src/core/partage/envoi';
import { getLessonById } from '../src/core/catalog';
import type { Exercise } from '../src/core/exercise';
import { withSeed } from '../src/core/utils';

type QcmMulti = Extract<Exercise, { type: 'qcmMulti' }>;

const LECON = 'math-multiples-2-3-5';
const FIGURES = 'geo-cm1-figures-proprietes';

function envoiDe(lecon: string, exercices: Exercise[]): Envoi {
	return {
		id: 'AbCdEfGhIj_-',
		libelle: 'Dictee 3',
		nature: 'lecon',
		niveau: 'cm1',
		blocs: [{ lecon, exercices }],
	};
}

/** Lien FORGÉ : le JSON passe tel quel, sans la validation de l'écriture. */
async function ouvrirForge(lecon: string, exercices: Exercise[]): Promise<Decodage<Envoi>> {
	return decoderEnvoi(await encoderTexte('envoi', JSON.stringify(envoiDe(lecon, exercices))));
}

const verdict = <T>(d: Decodage<T>): string => (d.ok ? 'accepté' : `refusé (${d.raison})`);

/** Refusé des deux côtés : à la lecture d'un lien forgé, et à l'écriture par l'appli. */
async function attendreRefus(lecon: string, ex: Exercise, cas: string): Promise<void> {
	expect(verdict(await ouvrirForge(lecon, [ex])), `${cas} (lecture)`).toBe('refusé (schema)');
	await expect(encoderEnvoi(envoiDe(lecon, [ex])), `${cas} (écriture)`).rejects.toThrow();
}

/** Accepté des deux côtés, et relu à l'identique. */
async function attendreAcceptation(
	lecon: string,
	exercices: Exercise[],
	cas: string,
): Promise<void> {
	const forge = await ouvrirForge(lecon, exercices);
	expect(verdict(forge), `${cas} (lien forgé)`).toBe('accepté');
	const emis = await decoderEnvoi(await encoderEnvoi(envoiDe(lecon, exercices)));
	expect(verdict(emis), `${cas} (lien émis par l'appli)`).toBe('accepté');
	if (!emis.ok || emis.valeur.nature === 'dictee') throw new Error(`${cas} : envoi illisible`);
	expect(emis.valeur.blocs[0].exercices, `${cas} : relu autrement qu'émis`).toEqual(exercices);
}

/** Preuve d'un nombre pour le diviseur 5, calculée ici. */
const preuve5 = (n: string): string => {
	const v = Number(n);
	const [q, r] = [Math.floor(v / 5), v % 5];
	return r === 0
		? `5 est un diviseur de ${n}, car ${n} = 5 × ${q}.`
		: `5 n'est pas un diviseur de ${n}, car ${n} = 5 × ${q} + ${r}. Il reste ${r}.`;
};

/** Une liste « diviseur 5 » de ces nombres, cohérente : à cocher = multiples de 5. */
function listeDe5(nombres: string[]): QcmMulti {
	const correctes = nombres.filter((n) => Number(n) % 5 === 0);
	return {
		type: 'qcmMulti',
		question: 'Coche les nombres dont 5 est un diviseur.',
		propositions: nombres,
		correctes,
		parle:
			'Coche les nombres dont 5 est un diviseur. Il peut y en avoir plusieurs, un seul ou aucun.',
		liste: {
			justifications: nombres.map(preuve5),
			bravo: correctes.length
				? `Bravo, la liste est juste : les nombres dont 5 est un diviseur sont ${correctes.join(', ')}.`
				: "Bravo, aucun de ces nombres n'a 5 pour diviseur.",
			consignePapier:
				'Entoure les nombres dont 5 est un diviseur. Il peut y en avoir plusieurs, un seul ou aucun.',
			corrigePapier: correctes.length
				? `Nombres dont 5 est un diviseur : ${correctes.join(', ')}.`
				: "Aucun nombre de cette liste n'a 5 pour diviseur.",
		},
	};
}

/* Huit nombres, aucun multiple de 5 (aucun ne finit par 0 ni par 5) : la liste la plus
   longue que la leçon tire, avec la réponse « aucun ». */
const AUCUN_SUR_HUIT = listeDe5(['12', '41', '98', '23', '76', '304', '871', '999']);

/* Témoin des refus : valide, avec UN nombre à cocher (25). Chaque refus n'y change qu'une
   chose ; une autre faute (un `correctes` vide, par exemple) ne peut donc pas le masquer. */
const UN_SUR_HUIT = listeDe5(['12', '41', '98', '25', '76', '304', '871', '999']);

/** Le témoin, avec d'autres propositions, bonnes réponses ou preuves. */
function variante(o: {
	propositions?: string[];
	correctes?: string[];
	justifications?: string[];
}): QcmMulti {
	const liste = UN_SUR_HUIT.liste;
	if (!liste) throw new Error('témoin sans liste');
	return {
		...UN_SUR_HUIT,
		propositions: o.propositions ?? UN_SUR_HUIT.propositions,
		correctes: o.correctes ?? UN_SUR_HUIT.correctes,
		liste: { ...liste, justifications: o.justifications ?? liste.justifications },
	};
}

/* La forme de #253 : quatre affirmations, au moins une vraie, sans liste. */
const PROPRIETES: QcmMulti = {
	type: 'qcmMulti',
	question: 'Coche toutes les propriétés vraies.',
	propositions: [
		'Elle a un angle droit.',
		'Elle a quatre côtés égaux.',
		'Elle a trois côtés.',
		'Elle a un côté courbe.',
	],
	correctes: ['Elle a un angle droit.', 'Elle a trois côtés.'],
};

describe('lien d’une liste à cocher (qcmMulti avec liste, #802)', () => {
	it('accepte une liste de 8 nombres SANS nombre à cocher, et la relit à l’identique', async () => {
		await attendreAcceptation(LECON, [AUCUN_SUR_HUIT], 'aucun multiple sur 8');
	});

	it('accepte 200 listes réelles de la leçon : les bornes du schéma tiennent la donnée tirée', async () => {
		// Plafonds de longueur (preuves, bravo, corrigé) et de nombre de propositions : une
		// borne trop serrée refuserait chez l'enfant un lien que l'encadrant vient d'émettre.
		const type = getLessonById(LECON)?.exerciseType;
		if (!type) throw new Error(`leçon ${LECON} absente`);
		for (let lot = 0; lot < 5; lot++) {
			const listes = withSeed(900 + lot, () =>
				Array.from({ length: 40 }, () => type.generate({ mode: 'coche', level: 'cm1' })),
			);
			await attendreAcceptation(LECON, listes, `lot ${lot}`);
		}
	});

	it('refuse des preuves désalignées sur les propositions, plus courtes comme plus longues', async () => {
		const nombres = UN_SUR_HUIT.propositions;
		await attendreAcceptation(LECON, [UN_SUR_HUIT], 'témoin aligné');
		await attendreRefus(
			LECON,
			variante({ justifications: nombres.slice(0, 7).map(preuve5) }),
			'7 preuves pour 8 nombres',
		);
		await attendreRefus(
			LECON,
			variante({
				propositions: nombres.slice(0, 6),
				justifications: nombres.slice(0, 7).map(preuve5),
			}),
			'7 preuves pour 6 nombres',
		);
	});

	it('refuse une bonne réponse qui n’est pas dans la liste', async () => {
		await attendreAcceptation(LECON, [UN_SUR_HUIT], 'témoin : 25 à cocher, dans la liste');
		await attendreRefus(LECON, variante({ correctes: ['45'] }), '45 à cocher, absent de la liste');
	});

	it('refuse une liste de 9 nombres : le plafond du schéma est celui de la leçon (6 à 8)', async () => {
		// Remontée relecteur-qualite (#802) : le 8 du schéma est écrit en dur ; ce test le
		// relie à la fourchette de la leçon, des deux côtés de la borne.
		await attendreAcceptation(LECON, [UN_SUR_HUIT], 'témoin : 8 nombres');
		const neuf = [...UN_SUR_HUIT.propositions, '1000'];
		await attendreRefus(
			LECON,
			variante({ propositions: neuf, justifications: neuf.map(preuve5) }),
			'9 nombres',
		);
	});
});

describe('lien d’un qcmMulti SANS liste : les règles d’avant #802 (critère 14)', () => {
	it('accepte la forme des propriétés de figures : 4 propositions, au moins une vraie', async () => {
		await attendreAcceptation(FIGURES, [PROPRIETES], 'propriétés de figures');
	});

	it('refuse zéro bonne réponse : « aucun » n’est une réponse que pour une liste', async () => {
		await attendreRefus(
			FIGURES,
			{ ...PROPRIETES, correctes: [] },
			'sans liste, aucune bonne réponse',
		);
	});

	it('refuse une bonne réponse hors des propositions', async () => {
		await attendreRefus(
			FIGURES,
			{ ...PROPRIETES, correctes: ['Elle a cinq côtés.'] },
			'sans liste, bonne réponse inventée',
		);
	});
});
