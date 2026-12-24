/* ============================================================
   Gate — l'espace des milliers est l'espace fine insécable U+202F (#753).
   ------------------------------------------------------------
   Auteur des tests distinct de l'auteur du code. Convention du projet : un nombre groupé
   par milliers s'écrit avec U+202F (écrit `\u202F` dans le code), jamais avec une espace
   ordinaire. Deux
   raisons, toutes deux observables par l'enfant :
   - la synthèse vocale (`texteParle`) ne recolle que U+202F : un millier écrit avec une
     espace ordinaire s'entend comme deux nombres (« un, cent ») ;
   - à l'affichage, une espace ordinaire est sécable : le nombre peut se couper en fin de
     ligne, « 1 » d'un côté, « 000 » de l'autre.

   Le gate balaie, sur TOUT le catalogue et à CHAQUE niveau servi par la leçon, les textes
   qu'un enfant lit ou entend avant de répondre : libellé (et ses déclinaisons par niveau et
   d'impression), consigne résolue au niveau, étayage de calcul mental (titre, règle,
   étapes), en-tête des fiches de calcul mental (titre, sous-titre, consigne) au CE2 et au
   CM1. Chaque faute est listée avec la leçon, le champ et la chaîne fautive.

   Motif fautif : un chiffre, une espace U+0020, exactement trois chiffres non suivis d'un
   quatrième. Il ne vise pas « 2 à 9 » ni « de 10 en 10 » ; il vise un millier ou un
   grand nombre groupé à l'espace ordinaire.

   Ce qui ferait rougir le gate (mutation jouée, cf. compte rendu de l'auteur) : remplacer,
   dans `src/core/catalog.ts`, le `\u202F` de la consigne CM1 de `math-multiplier-10-100`
   par une espace ordinaire.
   ============================================================ */
import { beforeEach, describe, expect, it } from 'vitest';
import { getAllLessons } from '../src/core/catalog';
import type { SchoolLevel } from '../src/core/catalog';
import { consignePourNiveau } from '../src/core/exercise';
import { ficheCalculMental, LESSONS_CALCUL_MENTAL } from '../src/core/lessons';
import { ETAYAGES_CALCUL_MENTAL } from '../src/data/maths/calcul-mental-etayage';
import { initProfiles, touchActiveProfile } from '../src/core/profiles';
import { setOnDataWrite } from '../src/core/storage';

beforeEach(() => {
	localStorage.clear();
	setOnDataWrite(touchActiveProfile);
	initProfiles();
});

/* Chiffre, espace ORDINAIRE (U+0020), trois chiffres, pas de quatrième. */
const ESPACE_ORDINAIRE_MILLIERS = /\d \d{3}(?!\d)/;

interface Texte {
	ou: string;
	champ: string;
	valeur: string | undefined;
}

const fautes = (textes: Texte[]): string[] =>
	textes
		.filter((t) => t.valeur !== undefined && ESPACE_ORDINAIRE_MILLIERS.test(t.valeur))
		.map((t) => `${t.ou} · ${t.champ} · « ${t.valeur} »`);

describe('témoin du motif', () => {
	it('repère « 1 000 » à espace ordinaire, laisse passer U+202F, « 2 à 9 » et « 10 000 » collé', () => {
		expect(ESPACE_ORDINAIRE_MILLIERS.test('par 1 000')).toBe(true);
		expect(ESPACE_ORDINAIRE_MILLIERS.test("jusqu'à 12 345.")).toBe(true);
		expect(ESPACE_ORDINAIRE_MILLIERS.test('par 1\u202F000')).toBe(false);
		expect(ESPACE_ORDINAIRE_MILLIERS.test('de 2 à 9')).toBe(false);
		expect(ESPACE_ORDINAIRE_MILLIERS.test('10000')).toBe(false);
		// « 3 1234 » : un nombre de 4 chiffres après une espace n'est pas une classe de mille.
		expect(ESPACE_ORDINAIRE_MILLIERS.test('3 1234')).toBe(false);
	});
});

describe('espace fine des milliers — textes du catalogue, à chaque niveau servi', () => {
	const lessons = getAllLessons();

	it("le catalogue énuméré n'est pas vide (plancher)", () => {
		expect(lessons.length).toBeGreaterThan(150);
	});

	it('libellés (label, labelNiveau, labelImpression, labelImpressionNiveau)', () => {
		const textes: Texte[] = lessons.flatMap((l) => [
			{ ou: l.id, champ: 'label', valeur: l.label },
			...Object.entries(l.labelNiveau ?? {}).map(([n, v]) => ({
				ou: l.id,
				champ: `labelNiveau.${n}`,
				valeur: v,
			})),
			{ ou: l.id, champ: 'labelImpression', valeur: l.labelImpression },
			...Object.entries(l.labelImpressionNiveau ?? {}).map(([n, v]) => ({
				ou: l.id,
				champ: `labelImpressionNiveau.${n}`,
				valeur: v,
			})),
		]);
		expect(fautes(textes)).toEqual([]);
	});

	it("consigne du type d'exercice, résolue à chacun des niveaux de la leçon", () => {
		const textes: Texte[] = lessons.flatMap((l) =>
			l.levels.map((n: SchoolLevel) => ({
				ou: l.id,
				champ: `consigne@${n}`,
				valeur: consignePourNiveau(l.exerciseType, n),
			})),
		);
		// Plancher : la plupart des leçons ont une consigne ; un balayage qui n'en lirait
		// aucune serait vert à vide.
		expect(textes.filter((t) => t.valeur !== undefined).length).toBeGreaterThan(200);
		expect(fautes(textes)).toEqual([]);
	});
});

describe('espace fine des milliers — calcul mental', () => {
	it('étayages : titre, règle et chaque étape, toutes entrées et tous niveaux', () => {
		const ids = Object.keys(ETAYAGES_CALCUL_MENTAL);
		// 15 leçons CE2 + 2 CM1 (#241) : un inventaire effondré se verrait.
		expect(ids.length).toBeGreaterThanOrEqual(17);
		const textes: Texte[] = ids.flatMap((id) =>
			ETAYAGES_CALCUL_MENTAL[id].flatMap((e, i) => {
				const ou = `${id} [entrée ${i}${e.niveau ? ` ${e.niveau}` : ''}]`;
				return [
					{ ou, champ: 'titre', valeur: e.contenu.titre },
					{ ou, champ: 'règle', valeur: e.contenu.regle },
					...(e.contenu.etapes ?? []).map((v, k) => ({ ou, champ: `étape ${k + 1}`, valeur: v })),
				];
			}),
		);
		expect(fautes(textes)).toEqual([]);
	});

	it('fiches : titre, sous-titre et consigne, au CE2 et au CM1', () => {
		const ids = LESSONS_CALCUL_MENTAL.map((l) => l.id);
		expect(ids.length).toBeGreaterThanOrEqual(17);
		const textes: Texte[] = ids.flatMap((id) =>
			(['ce2', 'cm1'] as const).flatMap((n) => {
				const f = ficheCalculMental(id, n);
				if (!f) return [];
				const ou = `${id} (fiche ${n})`;
				return [
					{ ou, champ: 'titre', valeur: f.title },
					{ ou, champ: 'sous-titre', valeur: f.sub },
					{ ou, champ: 'consigne', valeur: f.consigne },
				];
			}),
		);
		expect(fautes(textes)).toEqual([]);
	});
});
