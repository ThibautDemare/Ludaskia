/* ============================================================
   #755 — témoins du module de lecture partagé `cm1-755-lecture.ts` (verts dès
   maintenant). Chaque lecture est jouée sur un énoncé fabriqué, aux formats d'aujourd'hui
   (« Le chat (voir) → @ ») comme aux formats CM1 attendus (phrase à trou, citation,
   clic sur le mot) : une lecture qui se dérègle fausserait en silence les tests des sept
   fichiers, qui comparent ou filtrent sur elle.
   ============================================================ */
import { describe, it, expect } from 'vitest';
import type { Exercise } from '../src/core/exercise';
import {
	avantTrou,
	fab,
	mots,
	phraseBrute,
	phrasesDe,
	RE_COMPLEMENT,
	vueDe,
} from './cm1-755-lecture';

describe('#755 lecture — vueDe', () => {
	it('lit un QCM, une saisie et un clic sur le mot', () => {
		const qcm: Exercise = {
			type: 'qcm',
			question: 'Ils @ (jouer).',
			answer: 'jouent',
			choices: ['joue', 'jouent'],
			explication: 'Le sujet est « ils ».',
		};
		expect(vueDe(qcm, 'qcm')).toMatchObject({
			format: 'qcm',
			choix: ['joue', 'jouent'],
			explication: 'Le sujet est « ils ».',
			mode: 'qcm',
		});
		expect(vueDe({ type: 'text', question: 'Ils @ (jouer).', answer: 'jouent' }).choix).toBeNull();
		const clic: Exercise = {
			type: 'clicMot',
			tokens: ['Il', 'parle', 'fort', '.'],
			cibleIndices: [2],
			consigne: "Clique sur l'adverbe.",
			explication: '',
			parle: '',
		};
		expect(vueDe(clic)).toMatchObject({
			format: 'clicMot',
			reponse: 'fort',
			brut: 'Il parle fort .',
		});
	});
});

describe('#755 lecture — texte et phrase', () => {
	it('normalise : apostrophe détachée, ponctuation, balises et trou ôtés', () => {
		expect(mots("**L'oiseau** chante, @ !")).toEqual(["l'", 'oiseau', 'chante']);
	});
	it('la phrase est la citation qui porte le trou, sinon l’énoncé', () => {
		expect(phraseBrute(fab('Trouve le verbe : « Les enfants @ (jouer). »', 'jouent'))).toBe(
			'Les enfants @ (jouer).',
		);
		expect(phraseBrute(fab('Les **enfants** @ (jouer).', 'jouent'))).toBe('Les enfants @ (jouer).');
		expect(avantTrou(fab('Les enfants de la voisine (jouer) @.', 'jouent')).trim()).toBe(
			'Les enfants de la voisine',
		);
		expect(avantTrou(fab('Il parle fort.', 'fort'))).toBe('');
	});
	it('phrasesDe lit les formats CE2 et CM1', () => {
		expect(phrasesDe('Le chat (voir) → @', 'voit')).toEqual(['le chat voit']);
		expect(phrasesDe('Il est parti. → **Elle** est @.', 'partie')).toEqual([
			'il est parti',
			'elle est partie',
		]);
		expect(phrasesDe('Les enfants de la voisine @ (jouer) dans la cour.', 'jouent')).toEqual([
			'les enfants de la voisine jouent dans la cour',
		]);
		expect(phrasesDe("Quel est l'adverbe ? « Il court vite. » : @", 'vite')).toEqual([
			'il court vite',
		]);
		expect(phrasesDe('« table » est un… : @', 'nom')).toEqual([]);
	});
	it('complément du nom : déterminant du noyau, préposition, mot suivant', () => {
		const m = mots('Les enfants de la voisine').join(' ').match(RE_COMPLEMENT);
		expect(m?.slice(1, 4)).toEqual(['les', 'de', 'la']);
		expect(mots('Les enfants jouent').join(' ').match(RE_COMPLEMENT)).toBeNull();
	});
});
