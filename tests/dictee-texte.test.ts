/* ============================================================
   #719 — dictée de texte : comparaison du texte avec les mots de la liste.
   ------------------------------------------------------------
   Tests écrits AVANT l'implémentation, depuis les critères de l'issue et le
   contrat écrit en tête de `src/core/orthographe/dictee-texte.ts` :
   - critère 3 : les mots de la liste absents du texte sont nommés ; casse et
     ponctuation collée ignorées, accents significatifs, formes fléchies déclarées
     admises, une seule forme conjuguée demandée suffit pour un verbe ;
   - critère 5 : lecture par paragraphes, mots de la liste révélables en gras ;
   - critère 8 : vider le texte revient à ne plus en avoir ;
   - critères 20-21 : outils du gate des textes livrés (phrases, mots, cibles).

   Les attendus sont écrits à la main (lecture du français, pas de la formule).
   Les segments sont comparés sous une forme lisible : `[mot]` pour un segment
   `cible`, texte nu sinon. Cette vue fige les mots repérés, leur graphie et la
   concaténation, sans dépendre de la façon dont l'implémentation découpe le
   texte courant (segments vides, fusion).

   Caractères invisibles ou confondables (apostrophe typographique U+2019,
   espace insécable U+00A0, accent combinant U+0301) : construits par
   `String.fromCharCode`, jamais écrits en littéral (ESLint, et lisibilité).
   ============================================================ */
import { describe, it, expect } from 'vitest';
import {
	cibleDeMot,
	cibleDeVerbe,
	ciblesAbsentes,
	compterMots,
	compterOccurrencesCibles,
	decouperPhrases,
	messageMotsAbsents,
	normaliserTexteDictee,
	segmenterTexte,
} from '../src/core/orthographe/dictee-texte';
import type { CibleTexte, SegmentTexte } from '../src/core/orthographe/dictee-texte';

/** Apostrophe typographique (’), celle des textes copiés-collés. */
const APO = String.fromCharCode(0x2019);
/** Espace insécable. */
const NBSP = String.fromCharCode(0xa0);
/** Accent aigu combinant (forme décomposée NFD de « é » = « e » + U+0301). */
const AIGU_COMBINANT = String.fromCharCode(0x301);
/** « é » précomposé (NFC). */
const E_AIGU = String.fromCharCode(0xe9);

/** Cible écrite à la main (sans passer par `cibleDeMot`) : la première forme sert de libellé. */
function mot(forme: string, ...autres: string[]): CibleTexte {
	return { libelle: forme, formes: [forme, ...autres] };
}

const libelles = (cibles: readonly CibleTexte[]): string[] => cibles.map((c) => c.libelle);

/** Vue lisible d'un paragraphe : segments `cible` entre crochets. */
const vue = (paragraphe: readonly SegmentTexte[]): string =>
	paragraphe.map((s) => (s.cible ? `[${s.texte}]` : s.texte)).join('');

const vues = (texte: string, cibles: readonly CibleTexte[]): string[] =>
	segmenterTexte(texte, cibles).map(vue);

const nbSegmentsCibles = (texte: string, cibles: readonly CibleTexte[]): number =>
	segmenterTexte(texte, cibles)
		.flat()
		.filter((s) => s.cible).length;

describe('dictée de texte — cibleDeMot', () => {
	it('sans formes déclarées : la forme de référence est la seule forme admise', () => {
		expect(cibleDeMot({ mot: 'chat' })).toEqual({ libelle: 'chat', formes: ['chat'] });
	});

	it('formes fléchies déclarées : référence en tête, chaque forme une seule fois', () => {
		const c = cibleDeMot({
			mot: 'grand',
			formes: { mascSing: 'grand', femSing: 'grande', mascPlur: 'grands', femPlur: 'grandes' },
		});
		expect(c.libelle).toBe('grand');
		expect(c.formes[0]).toBe('grand');
		expect([...c.formes].sort()).toEqual(['grand', 'grande', 'grandes', 'grands']);
	});

	it('formes identiques au masculin et au féminin (rapide/rapide) : pas de doublon', () => {
		const c = cibleDeMot({
			mot: 'rapide',
			formes: { mascSing: 'rapide', femSing: 'rapide', mascPlur: 'rapides', femPlur: 'rapides' },
		});
		expect([...c.formes].sort()).toEqual(['rapide', 'rapides']);
	});

	it('une forme fléchie vide est ignorée', () => {
		const c = cibleDeMot({ mot: 'grand', formes: { femSing: '', femPlur: 'grandes' } });
		expect(c.formes).not.toContain('');
		expect([...c.formes].sort()).toEqual(['grand', 'grandes']);
	});
});

describe('dictée de texte — cibleDeVerbe', () => {
	it("libellé = infinitif ; formes admises = formes demandées, sans l'infinitif", () => {
		const c = cibleDeVerbe('finir', ['finis', 'finit', 'finis']);
		expect(c.libelle).toBe('finir');
		expect(new Set(c.formes)).toEqual(new Set(['finis', 'finit']));
		expect(c.formes).not.toContain('finir');
	});

	it("sans forme connue (verbe absent du lexique) : l'infinitif est la seule forme admise", () => {
		expect(cibleDeVerbe('ébahir', [])).toEqual({ libelle: 'ébahir', formes: ['ébahir'] });
	});
});

describe('dictée de texte — ciblesAbsentes (critère 3)', () => {
	it('casse ignorée : « Alors, » en début de phrase vaut « alors »', () => {
		expect(ciblesAbsentes('Alors, le chat dort.', [mot('alors')])).toEqual([]);
	});

	it('ponctuation collée ignorée (virgule, guillemets, parenthèses, points de suspension)', () => {
		const texte = '«Bonjour», dit le chien (Rex). Il dort… Fin.';
		expect(
			ciblesAbsentes(texte, [mot('bonjour'), mot('rex'), mot('chien'), mot('dort'), mot('fin')]),
		).toEqual([]);
	});

	it('les accents comptent : « a » ≠ « à », dans les deux sens', () => {
		expect(libelles(ciblesAbsentes('Il a faim.', [mot('à'), mot('a')]))).toEqual(['à']);
		// « À » majuscule redescend en « à », jamais en « a ».
		expect(libelles(ciblesAbsentes('À demain, Léo.', [mot('a'), mot('à')]))).toEqual(['a']);
	});

	it('les accents comptent : « ou » ≠ « où », dans les deux sens', () => {
		expect(libelles(ciblesAbsentes('Tu viens ou tu restes ?', [mot('où'), mot('ou')]))).toEqual([
			'où',
		]);
		expect(libelles(ciblesAbsentes('Où est le chat ?', [mot('ou'), mot('où')]))).toEqual(['ou']);
	});

	it("apostrophe typographique dans le texte, droite dans la liste : « aujourd'hui » est trouvé", () => {
		expect(ciblesAbsentes(`Aujourd${APO}hui, il pleut.`, [mot("aujourd'hui")])).toEqual([]);
	});

	it("mot élidé trouvé : « école » dans « l'école », apostrophe typographique ou droite", () => {
		expect(ciblesAbsentes(`Je vais à l${APO}école.`, [mot('école')])).toEqual([]);
		expect(ciblesAbsentes("Je vais à l'école.", [mot('école')])).toEqual([]);
	});

	it('jamais trouvé dans un mot plus long : « an » dans « maman », « chat » dans « chaton »', () => {
		const absents = ciblesAbsentes('Ma maman achète un chaton.', [
			mot('an'),
			mot('chat'),
			mot('un'),
		]);
		expect(libelles(absents)).toEqual(['an', 'chat']);
	});

	it("trait d'union : « être » absent de « peut-être », « dix-sept » trouvé en entier", () => {
		const absents = ciblesAbsentes('Il viendra peut-être à dix-sept heures.', [
			mot('être'),
			mot('peut-être'),
			mot('peut'),
			mot('dix-sept'),
			mot('dix'),
			mot('sept'),
		]);
		expect(libelles(absents)).toEqual(['être', 'peut', 'dix', 'sept']);
	});

	it('forme de plusieurs mots séparée par une espace insécable', () => {
		expect(ciblesAbsentes(`Il court afin${NBSP}de gagner.`, [mot('afin de')])).toEqual([]);
	});

	it('forme de plusieurs mots coupée par un saut de ligne simple', () => {
		expect(ciblesAbsentes('Il court afin\nde gagner.', [mot('afin de')])).toEqual([]);
	});

	it('forme de plusieurs mots : le dernier mot ne se prolonge pas (« à traverser »)', () => {
		const absents = ciblesAbsentes('Il aide à traverser la rue.', [mot('à travers')]);
		expect(libelles(absents)).toEqual(['à travers']);
	});

	it('« à » présent dans « à travers » compte pour le mot « à » (présence, pas surlignage)', () => {
		// Le non-chevauchement règle le gras (segmenterTexte), pas la présence : le mot « à »
		// est bien écrit dans le texte. Lecture du contrat à confirmer (cf. rapport #719).
		expect(ciblesAbsentes('Il marche à travers bois.', [mot('à travers'), mot('à')])).toEqual([]);
	});

	it('forme fléchie déclarée : « grandes » suffit pour le mot « grand »', () => {
		const grand = cibleDeMot({ mot: 'grand', formes: { femPlur: 'grandes' } });
		expect(ciblesAbsentes('Les grandes vacances commencent.', [grand])).toEqual([]);
	});

	it('forme fléchie NON déclarée : « grandes » ne suffit pas pour le mot « grand »', () => {
		const grand = cibleDeMot({ mot: 'grand' });
		expect(libelles(ciblesAbsentes('Les grandes vacances commencent.', [grand]))).toEqual([
			'grand',
		]);
	});

	it('verbe : une seule des formes conjuguées demandées suffit', () => {
		const finir = cibleDeVerbe('finir', ['finis', 'finit']);
		expect(ciblesAbsentes('Il finit son repas.', [finir])).toEqual([]);
	});

	it("verbe : l'infinitif seul ne suffit pas quand des formes sont demandées ; le verbe est nommé par son infinitif", () => {
		const finir = cibleDeVerbe('finir', ['finis', 'finit']);
		expect(libelles(ciblesAbsentes('Il faut finir son repas.', [finir]))).toEqual(['finir']);
	});

	it('verbe : une forme conjuguée non demandée ne suffit pas', () => {
		const finir = cibleDeVerbe('finir', ['finis', 'finit']);
		expect(libelles(ciblesAbsentes('Nous finissons le repas.', [finir]))).toEqual(['finir']);
	});

	it("verbe : forme conjuguée élidée trouvée (« aime » dans « J'aime »)", () => {
		const aimer = cibleDeVerbe('aimer', ['aime']);
		expect(ciblesAbsentes(`J${APO}aime le chocolat.`, [aimer])).toEqual([]);
	});

	it("verbe sans forme connue : l'infinitif suffit", () => {
		const ebahir = cibleDeVerbe('ébahir', []);
		expect(ciblesAbsentes('Il veut ébahir ses amis.', [ebahir])).toEqual([]);
	});

	it("les absents sont rendus dans l'ordre des cibles (pas triés)", () => {
		const cibles = [mot('zèbre'), mot('chat'), mot('girafe'), mot('chien')];
		expect(ciblesAbsentes('Le chat et le chien jouent.', cibles)).toEqual([cibles[0], cibles[2]]);
	});

	it("texte vide : tous les mots sont absents, dans l'ordre", () => {
		const cibles = [mot('chat'), mot('alors'), mot('afin de')];
		expect(libelles(ciblesAbsentes('', cibles))).toEqual(['chat', 'alors', 'afin de']);
	});

	it('liste vide : aucun absent', () => {
		expect(ciblesAbsentes('Le chat dort.', [])).toEqual([]);
	});

	it('texte en forme décomposée (NFD) : « école » est trouvé quand même', () => {
		const texte = `Je vais à l${APO}e${AIGU_COMBINANT}cole.`;
		expect(texte.includes('école')).toBe(false); // garde : sans NFC, la chaîne ne s'y trouve pas
		expect(ciblesAbsentes(texte, [mot('école')])).toEqual([]);
	});
});

describe('dictée de texte — segmenterTexte (critère 5)', () => {
	it('une ligne vide sépare deux paragraphes', () => {
		expect(vues('Le chat dort.\n\nLe chien court.', [mot('chat')])).toEqual([
			'Le [chat] dort.',
			'Le chien court.',
		]);
	});

	it('un saut de ligne simple reste dans le paragraphe', () => {
		expect(vues('Le chat dort.\nLe chien court.', [mot('chat')])).toEqual([
			'Le [chat] dort.\nLe chien court.',
		]);
	});

	it('plusieurs lignes vides : toujours deux paragraphes, aucun paragraphe vide', () => {
		expect(vues('Le chat dort.\n\n\n\nIl rêve.', [mot('chat')])).toEqual([
			'Le [chat] dort.',
			'Il rêve.',
		]);
	});

	it('graphie du texte conservée (majuscules), ponctuation hors du gras', () => {
		expect(vues('Alors, le CHAT dort.', [mot('alors'), mot('chat')])).toEqual([
			'[Alors], le [CHAT] dort.',
		]);
	});

	it('apostrophe typographique conservée, mot élidé en gras sans son article', () => {
		const cibles = [mot("aujourd'hui"), mot('école'), mot('à')];
		expect(vues(`Aujourd${APO}hui, je vais à l${APO}école.`, cibles)).toEqual([
			`[Aujourd${APO}hui], je vais [à] l${APO}[école].`,
		]);
	});

	it("« à travers » l'emporte sur « à » au même endroit, quel que soit l'ordre des cibles", () => {
		const texte = 'Il marche à travers la forêt, à pied.';
		const attendu = ['Il marche [à travers] la forêt, [à] pied.'];
		expect(vues(texte, [mot('à'), mot('à travers')])).toEqual(attendu);
		expect(vues(texte, [mot('à travers'), mot('à')])).toEqual(attendu);
	});

	it("forme de plusieurs mots : un seul segment, qui garde l'espace insécable du texte", () => {
		expect(vues(`Il court afin${NBSP}de gagner.`, [mot('afin de')])).toEqual([
			`Il court [afin${NBSP}de] gagner.`,
		]);
	});

	it('forme de plusieurs mots coupée par un saut de ligne simple : un seul segment', () => {
		expect(vues('Il court afin\nde gagner.', [mot('afin de')])).toEqual([
			'Il court [afin\nde] gagner.',
		]);
	});

	it('une forme de plusieurs mots ne franchit jamais un changement de paragraphe', () => {
		expect(vues('Il court afin\n\nde gagner.', [mot('afin de')])).toEqual([
			'Il court afin',
			'de gagner.',
		]);
	});

	it('deux formes qui se recouvrent sans commencer au même endroit : une seule en gras', () => {
		const texte = 'Il travaille afin de gagner.';
		const paragraphes = segmenterTexte(texte, [mot('afin de'), mot('de gagner')]);
		expect(paragraphes).toHaveLength(1);
		expect(paragraphes[0].map((s) => s.texte).join('')).toBe(texte);
		expect(paragraphes[0].filter((s) => s.cible)).toHaveLength(1);
	});

	it('ni mot inclus dans un plus long, ni morceau de mot composé', () => {
		const cibles = [mot('an'), mot('être'), mot('dix'), mot('dix-sept')];
		expect(vues('Ma maman viendra peut-être à dix-sept heures.', cibles)).toEqual([
			'Ma maman viendra peut-être à [dix-sept] heures.',
		]);
	});

	it('chaque occurrence est en gras', () => {
		expect(vues('Le chat voit le chat.', [mot('chat')])).toEqual(['Le [chat] voit le [chat].']);
	});

	it('texte complet : paragraphes, gras attendus, concaténation exacte de chaque paragraphe', () => {
		const p1 =
			'Alors, le petit chat traverse la rue à travers les voitures.\nIl a peur, mais il avance.';
		const p2 = `« Aujourd${APO}hui, je suis grand ! » dit-il à sa maman.`;
		const cibles = [
			mot('alors'),
			mot('chat'),
			mot('à'),
			mot('à travers'),
			mot('a'),
			mot('grand'),
			mot("aujourd'hui"),
			mot('an'),
		];
		const paragraphes = segmenterTexte(`${p1}\n\n${p2}`, cibles);
		expect(paragraphes.map((p) => p.map((s) => s.texte).join(''))).toEqual([p1, p2]);
		expect(paragraphes.map(vue)).toEqual([
			'[Alors], le petit [chat] traverse la rue [à travers] les voitures.\nIl [a] peur, mais il avance.',
			`« [Aujourd${APO}hui], je suis [grand] ! » dit-il [à] sa maman.`,
		]);
	});

	it('texte vide : aucun segment en gras, aucun texte', () => {
		const segments = segmenterTexte('', [mot('chat')]).flat();
		expect(segments.every((s) => !s.cible && s.texte === '')).toBe(true);
	});
});

describe('dictée de texte — normaliserTexteDictee (critère 8)', () => {
	it.each([
		['undefined', undefined],
		['null', null],
		['chaîne vide', ''],
		['blancs seulement', '  \n\t \r\n  '],
	])('vider le texte revient à ne pas en avoir : %s → undefined', (_nom, brut) => {
		expect(normaliserTexteDictee(brut)).toBeUndefined();
	});

	it('fins de ligne CRLF ramenées à LF', () => {
		expect(normaliserTexteDictee('Il pleut.\r\nLe chat dort.')).toBe('Il pleut.\nLe chat dort.');
	});

	it('forme NFC : « é » décomposé (e + accent combinant) recomposé', () => {
		const decompose = `L${APO}e${AIGU_COMBINANT}cole`;
		const compose = `L${APO}${E_AIGU}cole`;
		expect(decompose).not.toBe(compose); // garde : l'entrée est bien en NFD
		expect(normaliserTexteDictee(decompose)).toBe(compose);
	});

	it('blancs de fin de ligne retirés', () => {
		expect(normaliserTexteDictee('Il pleut.  \t\nLe chat dort.   ')).toBe(
			'Il pleut.\nLe chat dort.',
		);
	});

	it('trois sauts de ligne ou plus ramenés à une seule ligne vide', () => {
		expect(normaliserTexteDictee('Il pleut.\n\n\n\nIl rêve.')).toBe('Il pleut.\n\nIl rêve.');
	});

	it('une ligne faite de blancs entre deux lignes vides compte comme vide', () => {
		expect(normaliserTexteDictee('Il pleut.\n  \n\nIl rêve.')).toBe('Il pleut.\n\nIl rêve.');
	});

	it('lignes vides en CRLF : une seule ligne vide au final', () => {
		expect(normaliserTexteDictee('Il pleut.\r\n\r\n\r\nIl rêve.')).toBe('Il pleut.\n\nIl rêve.');
	});

	it('saut de ligne simple et ligne vide unique conservés', () => {
		const texte = 'Il pleut.\nLe chat dort.\n\nIl rêve.';
		expect(normaliserTexteDictee(texte)).toBe(texte);
	});

	it('blancs de début et de fin du texte retirés', () => {
		expect(normaliserTexteDictee('\n\n  Il pleut.  \n\n')).toBe('Il pleut.');
	});

	it('idempotente : normaliser deux fois ne change plus rien', () => {
		const bruts = [
			'  Il pleut.\r\n\r\n\r\n  \r\nLe chat dort.  ',
			`L${APO}e${AIGU_COMBINANT}cole\n\n\n`,
			'Un.\nDeux.\n\n\n\n\nTrois.\t',
		];
		for (const brut of bruts) {
			const une = normaliserTexteDictee(brut);
			expect(une).toBeDefined();
			expect(normaliserTexteDictee(une)).toBe(une);
		}
	});
});

describe('dictée de texte — decouperPhrases (critères 20-21)', () => {
	it("point, point d'exclamation, point d'interrogation (espace insécable avant)", () => {
		expect(decouperPhrases(`Tu viens${NBSP}? Oui${NBSP}! Alors partons.`)).toEqual([
			`Tu viens${NBSP}?`,
			`Oui${NBSP}!`,
			'Alors partons.',
		]);
	});

	it('points de suspension « … » (un caractère) et « ... » (trois points)', () => {
		expect(decouperPhrases('Il attend… Puis il part.')).toEqual(['Il attend…', 'Puis il part.']);
		expect(decouperPhrases('Il attend... Puis il part.')).toEqual([
			'Il attend...',
			'Puis il part.',
		]);
	});

	it("« ?! » ne fait qu'une fin de phrase", () => {
		expect(decouperPhrases(`Tu es là${NBSP}?! Viens vite.`)).toEqual([
			`Tu es là${NBSP}?!`,
			'Viens vite.',
		]);
	});

	it.each([
		['collé', '«Viens ici.» Il obéit.', '«Viens ici.»'],
		['espace insécable', `«${NBSP}Viens ici.${NBSP}» Il obéit.`, `«${NBSP}Viens ici.${NBSP}»`],
		['espace ordinaire', '« Viens ici. » Il obéit.', '« Viens ici. »'],
	])('le guillemet fermant après le point reste dans la phrase (%s)', (_nom, texte, phrase) => {
		expect(decouperPhrases(texte)).toEqual([phrase, 'Il obéit.']);
	});

	it('un changement de paragraphe clôt une phrase sans point final', () => {
		expect(decouperPhrases('Il était une fois\n\nUn chat.')).toEqual([
			'Il était une fois',
			'Un chat.',
		]);
	});

	it('un saut de ligne simple ne coupe pas la phrase', () => {
		expect(decouperPhrases('Le petit chat\ndort.')).toEqual(['Le petit chat\ndort.']);
	});

	it('dernière phrase sans ponctuation finale gardée ; blancs autour retirés', () => {
		expect(decouperPhrases('  Le chat dort.   Il rêve  ')).toEqual(['Le chat dort.', 'Il rêve']);
	});

	it('plusieurs lignes vides : aucune phrase vide', () => {
		expect(decouperPhrases('Il pleut.\n\n\n\nIl rêve.')).toEqual(['Il pleut.', 'Il rêve.']);
	});

	it('texte vide ou fait de blancs : aucune phrase', () => {
		expect(decouperPhrases('')).toEqual([]);
		expect(decouperPhrases('  \n\n ')).toEqual([]);
	});
});

describe('dictée de texte — compterMots (critères 20-21)', () => {
	it.each([
		['phrase simple', 'Le chat dort.', 3],
		['élision, apostrophe typographique', `L${APO}école est fermée.`, 3],
		['élision, apostrophe droite', "L'école est fermée.", 3],
		["mot à trait d'union", 'Il viendra peut-être.', 3],
		['tiret de dialogue et « ! » isolés', '— Viens ici !', 2],
		['guillemets isolés', '« Bonjour » dit Léa.', 3],
		['nombre en chiffres', 'Il a 17 ans.', 4],
		['lettre accentuée majuscule seule', `À l${APO}eau !`, 2],
		['blancs multiples et saut de ligne', 'Le  chat\ndort', 3],
		['chaîne vide', '', 0],
		['ponctuation seule', '… !', 0],
	])('%s : « %s » → %i', (_nom, phrase, attendu) => {
		expect(compterMots(phrase)).toBe(attendu);
	});
});

describe('dictée de texte — compterOccurrencesCibles (critères 20-21)', () => {
	it('un mot présent deux fois compte deux fois (casse ignorée)', () => {
		expect(compterOccurrencesCibles('Le chat voit un autre Chat.', [mot('chat')])).toBe(2);
	});

	it('plusieurs mots de la liste : chaque occurrence compte, les absents ne comptent pas', () => {
		const cibles = [mot('chat'), mot('chien'), mot('lapin')];
		expect(compterOccurrencesCibles('Le chat et le chien.', cibles)).toBe(2);
	});

	it('chaque forme admise compte (« grand » et « grandes »)', () => {
		const grand = cibleDeMot({ mot: 'grand', formes: { femPlur: 'grandes' } });
		expect(compterOccurrencesCibles('Les grandes et le grand.', [grand])).toBe(2);
	});

	it('pas de chevauchement : « à travers » compte une fois, pas trois', () => {
		const cibles = [mot('à'), mot('à travers'), mot('travers')];
		expect(compterOccurrencesCibles('Il marche à travers bois.', cibles)).toBe(1);
	});

	it('pas de chevauchement entre formes décalées (« afin de » / « de gagner »)', () => {
		const cibles = [mot('afin de'), mot('de gagner')];
		expect(compterOccurrencesCibles('Il travaille afin de gagner.', cibles)).toBe(1);
	});

	it('ni mot inclus dans un plus long, ni morceau de mot composé', () => {
		const cibles = [mot('an'), mot('être'), mot('sept')];
		expect(compterOccurrencesCibles('Ma maman a dix-sept ans, peut-être.', cibles)).toBe(0);
	});

	it('fragment vide ou liste vide : zéro', () => {
		expect(compterOccurrencesCibles('', [mot('chat')])).toBe(0);
		expect(compterOccurrencesCibles('Le chat dort.', [])).toBe(0);
	});

	it("mêmes règles que segmenterTexte : autant d'occurrences que de segments en gras", () => {
		const cibles = [
			mot('à'),
			mot('à travers'),
			mot('alors'),
			mot('école'),
			mot("aujourd'hui"),
			mot('afin de'),
		];
		const fragments = [
			'Alors, il marche à travers la cour, à pied.',
			`Aujourd${APO}hui, je vais à l${APO}école afin${NBSP}de lire.`,
			'Ma maman viendra peut-être.',
		];
		for (const fragment of fragments) {
			expect(compterOccurrencesCibles(fragment, cibles)).toBe(nbSegmentsCibles(fragment, cibles));
		}
	});
});

/* messageMotsAbsents : le message ne fige pas sa phrase exacte. On tient l'exigence :
   les mots absents NOMMÉS par leur libellé, énumérés à la française dans l'ordre reçu,
   l'accord singulier/pluriel, aucune adresse (le formulaire tutoie, l'encadrant vouvoie). */

/** Adresse à la 2e personne : pronoms et possessifs, tutoiement comme vouvoiement. */
const ADRESSE = new RegExp(
	`(?<!\\p{L})(?:tu|te|toi|ton|ta|tes|vous|votre|vos)(?!\\p{L})|(?<!\\p{L})t['${APO}]`,
	'iu',
);
/** Verbe conjugué au pluriel devant la négation (« n'apparaissent pas », « ne sont pas »). */
const VERBE_PLURIEL = /(?:ent|ont)\s+pas(?!\p{L})/u;

function attendreSingulier(message: string | null): void {
	expect(message).toMatch(/(?<!\p{L})mot(?!\p{L})/u);
	expect(message).not.toMatch(/(?<!\p{L})mots(?!\p{L})/u);
	expect(message).not.toMatch(VERBE_PLURIEL);
}

function attendrePluriel(message: string | null, nombre: number): void {
	expect(message).toMatch(new RegExp(`(?<!\\d)${nombre}\\smots(?!\\p{L})`, 'u'));
	expect(message).toMatch(VERBE_PLURIEL);
}

describe('dictée de texte — messageMotsAbsents (critère 3)', () => {
	it('rien ne manque : null', () => {
		expect(messageMotsAbsents([])).toBeNull();
	});

	it('un seul mot absent : nommé, accord au singulier', () => {
		const message = messageMotsAbsents([mot('chat')]);
		expect(message).toContain('chat');
		attendreSingulier(message);
	});

	it('plusieurs mots absents : nombre annoncé, accord au pluriel', () => {
		attendrePluriel(messageMotsAbsents([mot('chat'), mot('chien')]), 2);
		attendrePluriel(messageMotsAbsents([mot('zèbre'), mot('chat'), mot('girafe')]), 3);
	});

	it("énumération française dans l'ordre reçu : « a et b », « a, b et c », sans virgule avant « et »", () => {
		expect(messageMotsAbsents([mot('chat'), mot('chien')])).toContain('chat et chien');
		const trois = messageMotsAbsents([mot('zèbre'), mot('chat'), mot('girafe')]);
		expect(trois).toContain('zèbre, chat et girafe');
		const quatre = messageMotsAbsents([mot('zèbre'), mot('chat'), mot('girafe'), mot('chien')]);
		expect(quatre).toContain('zèbre, chat, girafe et chien');
		expect(quatre).not.toContain(', et');
	});

	it('chaque mot est nommé par son libellé : infinitif du verbe, forme de référence du mot', () => {
		const finir = cibleDeVerbe('finir', ['finis', 'finit']);
		const grand = cibleDeMot({ mot: 'grand', formes: { femPlur: 'grandes' } });
		const message = messageMotsAbsents([finir, grand]);
		expect(message).toContain('finir et grand');
		expect(message).not.toMatch(/(?<!\p{L})(?:finis|finit|grandes)(?!\p{L})/u);
	});

	it('ni tutoiement ni vouvoiement, au singulier comme au pluriel', () => {
		expect(messageMotsAbsents([mot('chat')])).not.toMatch(ADRESSE);
		expect(messageMotsAbsents([mot('zèbre'), mot('chat'), mot('girafe')])).not.toMatch(ADRESSE);
	});

	it('de bout en bout : seuls les mots absents du texte sont nommés', () => {
		const cibles = [mot('alors'), mot('chat'), mot('après'), mot('aussi')];
		const message = messageMotsAbsents(ciblesAbsentes('Le chat dort.', cibles));
		expect(message).toContain('alors, après et aussi');
		expect(message).not.toContain('chat');
		attendrePluriel(message, 3);
	});
});
