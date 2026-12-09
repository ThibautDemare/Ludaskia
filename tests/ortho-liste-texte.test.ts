/* ============================================================
   Dictée de texte (#719, lot A) — le TEXTE attaché à une liste d'orthographe.
   ------------------------------------------------------------
   Tests écrits AVANT l'implémentation : ils traduisent les critères de l'issue
   (numéro cité dans le nom), pas le code. Attendus dérivés du contrat écrit :
     - le texte est stocké NORMALISÉ (doc de `normaliserTexteDictee`) : NFC, fins
       de ligne en `\n`, blancs de fin de ligne retirés, 3 sauts de ligne ou plus
       ramenés à une seule ligne vide, blancs de début et de fin retirés ; vide ou
       fait de blancs = PAS de champ (jamais de chaîne vide stockée) ;
     - il vit DANS l'état ortho du profil : il suit donc la sauvegarde et part
       avec le profil supprimé ;
     - ses mots n'entrent JAMAIS dans la banque (critère 23).
   Les textes normalisés attendus sont écrits EN DUR, jamais recalculés par
   `normaliserTexteDictee` : sinon un normaliseur faux validerait le stockage.
   Les états « venus d'ailleurs » sont fabriqués en JSON brut relu par
   `loadOrtho`/`loadOrthoFor`, seul chemin réel d'une donnée importée.
   ============================================================ */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { setOnDataWrite, lsSetRaw, lsGetItemRaw, lsKeysRaw } from '../src/core/storage';
import {
	initProfiles,
	touchActiveProfile,
	activeProfile,
	addProfile,
	deleteProfile,
	exportProfiles,
	importProfiles,
	loadProfilesMeta,
} from '../src/core/profiles';
import {
	emptyOrthoState,
	createListe,
	updateListe,
	definirTexteListe,
	getListe,
	loadOrtho,
	saveOrtho,
	loadOrthoFor,
	saveOrthoFor,
	ORTHO_KEY,
} from '../src/core/orthographe/store';
import { texteDeLecon } from '../src/core/orthographe/lessons';
import { ORTHO_PREDEF } from '../src/data/francais/orthographe';
import type { ListeOrtho, MotInput, OrthoState, VerbeConfig } from '../src/core/orthographe/types';

beforeEach(() => {
	localStorage.clear();
	setOnDataWrite(touchActiveProfile);
	initProfiles();
});

/* ---------- Données ---------- */

const MOTS: MotInput[] = [{ mot: 'toujours' }, { mot: 'beaucoup' }, { mot: 'hiver' }];
const VERBES: VerbeConfig[] = [
	{ kind: 'verbe', infinitif: 'tomber', pronoms: [2, 5], temps: ['present'] },
];
const DATE = '2026-12-15';

/** Texte déjà propre : deux paragraphes, le premier sur deux lignes. Il contient les mots
    de la liste ET des mots qui n'y sont pas (« neige », « élèves », « flocons »…).
    « élèves » est écrit en forme COMPOSÉE (NFC), par échappement pour ne dépendre d'aucun
    éditeur. */
const TEXTE =
	'En hiver, la neige tombe toujours sur le village.\n' +
	"Les \u00e9l\u00e8ves l'attendent beaucoup.\n" +
	'\n' +
	'Les flocons dansent dans la cour.';

/** Le même texte tel qu'un parent le colle : CRLF, blancs en tête et en fin de texte et de
    lignes, ligne faite d'espaces, sauts de ligne en trop, « élèves » en forme DÉCOMPOSÉE
    (lettre + accent combinant). Normalisé selon le contrat, il doit redonner exactement TEXTE. */
const TEXTE_BRUT =
	'  En hiver, la neige tombe toujours sur le village.  \r\n' +
	"Les e\u0301le\u0300ves l'attendent beaucoup.\t\r\n" +
	' \r\n\r\n\r\n' +
	'Les flocons dansent dans la cour.\r\n\r\n   ';

const T0 = Date.UTC(2026, 11, 1, 9, 0, 0);
const T1 = T0 + 60_000;

/* ---------- Outils ---------- */

function listeRelue(state: OrthoState, id: string): ListeOrtho {
	const l = getListe(state, id);
	if (!l) throw new Error('liste introuvable : ' + id);
	return l;
}

/** La liste telle qu'elle est RÉELLEMENT écrite dans le stockage d'un profil (ce que
    l'export recopiera) — pour distinguer « champ absent » de « chaîne vide stockée ». */
function listeStockee(uuid: string, id: string): Record<string, unknown> {
	const brut = lsGetItemRaw(uuid + '/' + ORTHO_KEY);
	if (brut == null) throw new Error('aucun état ortho stocké pour ' + uuid);
	const etat: unknown = JSON.parse(brut);
	if (typeof etat !== 'object' || etat === null || !('listes' in etat))
		throw new Error('état ortho illisible');
	const listes: unknown = etat.listes;
	if (!Array.isArray(listes)) throw new Error('listes illisibles');
	for (const l of listes) {
		if (typeof l === 'object' && l !== null && 'id' in l && l.id === id)
			return Object.fromEntries(Object.entries(l));
	}
	throw new Error('liste absente du stockage : ' + id);
}

function auMoment<T>(t: number, geste: () => T): T {
	const spy = vi.spyOn(Date, 'now').mockReturnValue(t);
	try {
		return geste();
	} finally {
		spy.mockRestore();
	}
}

/** Une liste complète (mots, date, verbes, texte) dans l'état du profil actif. La
    précondition sur le texte empêche les tests « on retire le texte » de passer à vide. */
function listeAvecTexte(): { s: OrthoState; l: ListeOrtho } {
	const s = emptyOrthoState();
	const l = createListe(s, 'Dictée du 15', MOTS, DATE, VERBES, TEXTE);
	expect(texteDeLecon(s, l.id)).toBe(TEXTE);
	return { s, l };
}

/* ============================================================
   Critère 1 — enregistré avec la liste, retrouvé tel quel
   ============================================================ */
describe('critère 1 — le texte est enregistré avec la liste et retrouvé à la réouverture', () => {
	it('création : un texte multi-paragraphes déjà propre revient à l’identique après sauvegarde', () => {
		const s = emptyOrthoState();
		const l = createListe(s, 'Dictée du 15', MOTS, DATE, VERBES, TEXTE);
		saveOrtho(s);

		expect(listeRelue(loadOrtho(), l.id).texte).toBe(TEXTE);
	});

	it('création : le texte collé est STOCKÉ normalisé (CRLF, blancs, sauts en trop, NFC)', () => {
		const s = emptyOrthoState();
		const l = createListe(s, 'Dictée du 15', MOTS, DATE, VERBES, TEXTE_BRUT);
		saveOrtho(s);

		expect(listeRelue(loadOrtho(), l.id).texte).toBe(TEXTE);
		// Stocké normalisé, pas seulement relu normalisé : c'est ce que l'export recopie.
		expect(listeStockee(activeProfile().uuid, l.id).texte).toBe(TEXTE);
	});

	it('édition : updateListe ajoute un texte à une liste qui n’en avait pas, puis le remplace', () => {
		const s = emptyOrthoState();
		const l = createListe(s, 'Dictée du 15', MOTS, DATE, VERBES);
		saveOrtho(s);

		const s2 = loadOrtho();
		expect(updateListe(s2, l.id, 'Dictée du 15', MOTS, DATE, VERBES, TEXTE_BRUT)).not.toBeNull();
		saveOrtho(s2);
		expect(listeRelue(loadOrtho(), l.id).texte).toBe(TEXTE);

		const s3 = loadOrtho();
		updateListe(s3, l.id, 'Dictée du 15', MOTS, DATE, VERBES, "Il neige.\r\n\r\nC'est l'hiver.");
		saveOrtho(s3);
		expect(listeRelue(loadOrtho(), l.id).texte).toBe("Il neige.\n\nC'est l'hiver.");
	});

	it.each([
		['vide', ''],
		['fait d’espaces', '   '],
		['fait de blancs et de sauts de ligne', ' \r\n\t\n '],
	])(
		'texte %s à la création : aucun champ `texte`, ni en mémoire ni dans le stockage',
		(_, vide) => {
			const s = emptyOrthoState();
			const l = createListe(s, 'Sans texte', MOTS, DATE, [], vide);
			expect(l.texte).toBeUndefined();
			saveOrtho(s);

			expect('texte' in listeStockee(activeProfile().uuid, l.id)).toBe(false);
			expect(listeRelue(loadOrtho(), l.id).texte).toBeUndefined();
		},
	);
});

/* ============================================================
   Critère 2 — édition depuis l'espace encadrant, profil CONSULTÉ
   ============================================================ */
describe('critère 2 — definirTexteListe sur le profil consulté, sans bascule du profil actif', () => {
	/** Situation réelle de l'espace encadrant : le profil consulté n'est pas l'actif. */
	function deuxProfils(): { vise: string; actif: string } {
		const vise = activeProfile().uuid;
		const actif = addProfile('Profil B').uuid; // devient l'actif
		return { vise, actif };
	}

	it('pose le texte normalisé ; mots, date, verbes et banque intacts ; updatedAt avance', () => {
		const { vise } = deuxProfils();
		const s = emptyOrthoState();
		const l = auMoment(T0, () => createListe(s, 'Dictée du 15', MOTS, DATE, VERBES));
		saveOrthoFor(vise, s);
		const avant = listeRelue(loadOrthoFor(vise), l.id);

		const consulte = loadOrthoFor(vise);
		const banqueAvant = JSON.stringify({ b: consulte.banque, i: consulte.motIdParForme });
		expect(auMoment(T1, () => definirTexteListe(consulte, l.id, TEXTE_BRUT))).toBe(true);
		expect(JSON.stringify({ b: consulte.banque, i: consulte.motIdParForme })).toBe(banqueAvant);
		saveOrthoFor(vise, consulte);

		const apres = listeRelue(loadOrthoFor(vise), l.id);
		expect(apres.texte).toBe(TEXTE);
		expect(apres.updatedAt).toBeGreaterThan(avant.updatedAt);
		expect(apres.label).toBe(avant.label);
		expect(apres.motIds).toEqual(avant.motIds);
		expect(apres.dateControle).toBe(DATE);
		expect(apres.verbes).toEqual(avant.verbes);
	});

	it('le profil actif reste actif et son propre état orthographe n’est pas touché', () => {
		const { vise, actif } = deuxProfils();
		const sActif = emptyOrthoState();
		createListe(sActif, 'Liste de B', [{ mot: 'demain' }], undefined, [], 'Demain, il neigera.');
		saveOrtho(sActif); // écrit chez l'actif (préfixe courant)
		const brutActif = lsGetItemRaw(actif + '/' + ORTHO_KEY);
		expect(brutActif).not.toBeNull();

		const s = emptyOrthoState();
		const l = createListe(s, 'Dictée du 15', MOTS);
		saveOrthoFor(vise, s);

		const consulte = loadOrthoFor(vise);
		expect(definirTexteListe(consulte, l.id, TEXTE)).toBe(true);
		saveOrthoFor(vise, consulte);

		expect(listeRelue(loadOrthoFor(vise), l.id).texte).toBe(TEXTE);
		expect(loadProfilesMeta()?.active).toBe(actif);
		expect(activeProfile().uuid).toBe(actif);
		expect(lsGetItemRaw(actif + '/' + ORTHO_KEY)).toBe(brutActif);
	});

	it('liste introuvable → false, et l’état n’est pas modifié', () => {
		const s = emptyOrthoState();
		createListe(s, 'Dictée du 15', MOTS, DATE, [], 'Un texte.');
		const avant = JSON.stringify(s);

		expect(definirTexteListe(s, 'liste-inexistante', TEXTE)).toBe(false);
		expect(JSON.stringify(s)).toBe(avant);
	});
});

/* ============================================================
   Critère 6 — sauvegarde : export / import, suppression du profil
   ============================================================ */
describe('critère 6 — le texte suit la sauvegarde et disparaît avec le profil', () => {
	it('export puis import sur un stockage vidé : le texte de la liste est retrouvé à l’identique', () => {
		const uuid = activeProfile().uuid;
		const s = emptyOrthoState();
		const l = createListe(s, 'Dictée du 15', MOTS, DATE, VERBES, TEXTE);
		saveOrtho(s);

		const payload = exportProfiles([uuid]);
		expect(payload).not.toBeNull();
		const fichier: unknown = JSON.parse(JSON.stringify(payload)); // ce qui transite par le fichier

		localStorage.clear();
		initProfiles(); // appareil neuf : un autre profil par défaut
		expect(loadOrthoFor(uuid).listes).toEqual([]); // plus rien de l'ancien stockage

		expect(importProfiles(fichier)?.added).toBe(1);
		const relue = listeRelue(loadOrthoFor(uuid), l.id);
		expect(relue.texte).toBe(TEXTE);
		expect(relue.motIds).toHaveLength(MOTS.length);
	});

	it('supprimer le profil efface son texte : plus aucune valeur stockée ne le contient', () => {
		const garde = activeProfile().uuid;
		const parti = addProfile('Lou', undefined, { activer: false }).uuid;
		const MARQUE = 'Zorglub'; // mot introuvable ailleurs dans le stockage
		const s = emptyOrthoState();
		createListe(s, 'Dictée de Lou', MOTS, undefined, [], `Le lutin ${MARQUE} glisse toujours.`);
		saveOrthoFor(parti, s);

		const clesPortantLeTexte = () =>
			lsKeysRaw().filter((k) => (lsGetItemRaw(k) ?? '').includes(MARQUE));
		expect(clesPortantLeTexte()).not.toEqual([]); // précondition : le texte est bien stocké

		expect(deleteProfile(parti)).toBe(true);
		expect(clesPortantLeTexte()).toEqual([]);
		expect(loadOrthoFor(parti).listes).toEqual([]);
		expect(activeProfile().uuid).toBe(garde);
	});
});

/* ============================================================
   Critère 8 [négatif] — vider le texte le retire, rien d'autre ne bouge
   ============================================================ */
describe('critère 8 [négatif] — vider le texte le retire sans toucher aux mots, à la date, aux verbes', () => {
	it.each([
		['sans argument texte', undefined],
		['avec un texte vide', ''],
		['avec un texte fait de blancs', ' \r\n\t '],
	])('updateListe %s → plus de texte', (_, vide) => {
		const { s, l } = listeAvecTexte();
		const motIds = [...l.motIds];
		const verbes = JSON.stringify(l.verbes);

		const r =
			vide === undefined
				? updateListe(s, l.id, l.label, MOTS, DATE, VERBES)
				: updateListe(s, l.id, l.label, MOTS, DATE, VERBES, vide);
		expect(r).not.toBeNull();
		expect(texteDeLecon(s, l.id)).toBeUndefined();
		saveOrtho(s);

		const relu = loadOrtho();
		expect(texteDeLecon(relu, l.id)).toBeUndefined();
		expect('texte' in listeStockee(activeProfile().uuid, l.id)).toBe(false);
		const lr = listeRelue(relu, l.id);
		expect(lr.motIds).toEqual(motIds);
		expect(lr.dateControle).toBe(DATE);
		expect(JSON.stringify(lr.verbes)).toBe(verbes);
	});

	it.each([
		['vide', ''],
		['fait de blancs', ' \r\n\t '],
	])('definirTexteListe avec un texte %s → plus de texte', (_, vide) => {
		const { s, l } = listeAvecTexte();
		const motIds = [...l.motIds];
		const verbes = JSON.stringify(l.verbes);

		expect(definirTexteListe(s, l.id, vide)).toBe(true);
		expect(texteDeLecon(s, l.id)).toBeUndefined();
		saveOrtho(s);

		const relu = loadOrtho();
		expect(texteDeLecon(relu, l.id)).toBeUndefined();
		expect('texte' in listeStockee(activeProfile().uuid, l.id)).toBe(false);
		const lr = listeRelue(relu, l.id);
		expect(lr.label).toBe('Dictée du 15');
		expect(lr.motIds).toEqual(motIds);
		expect(lr.dateControle).toBe(DATE);
		expect(JSON.stringify(lr.verbes)).toBe(verbes);
	});
});

/* ============================================================
   Robustesse de lecture — un `texte` stocké inattendu
   ============================================================ */
describe('lecture robuste — un champ texte inattendu (import, version antérieure)', () => {
	/** Écrit en JSON brut, chez le profil actif, un état dont chaque liste porte `texte`. */
	function poserEtatBrut(valeurs: ReadonlyArray<readonly [string, unknown]>): string {
		const uuid = activeProfile().uuid;
		const s = emptyOrthoState();
		for (const [nom] of valeurs) createListe(s, nom, MOTS);
		const brut = { ...s, listes: s.listes.map((l, i) => ({ ...l, texte: valeurs[i][1] })) };
		lsSetRaw(uuid + '/' + ORTHO_KEY, JSON.stringify(brut));
		return uuid;
	}

	it('texte non chaîne (nombre, objet, null, tableau, booléen) : lu sans erreur, champ ignoré', () => {
		const uuid = poserEtatBrut([
			['nombre', 42],
			['objet', { contenu: 'Un texte.' }],
			['null', null],
			['tableau', ['Un', 'texte.']],
			['booléen', true],
		]);

		for (const relu of [loadOrtho(), loadOrthoFor(uuid)]) {
			expect(relu.listes).toHaveLength(5); // aucune liste perdue
			for (const l of relu.listes) {
				expect(l.texte, l.label).toBeUndefined();
				expect(texteDeLecon(relu, l.id), l.label).toBeUndefined();
				expect(l.motIds, l.label).toHaveLength(MOTS.length);
			}
		}
	});

	it('chaîne stockée non normalisée : relue normalisée ; vide ou faite de blancs : absente', () => {
		const uuid = poserEtatBrut([
			['brut', TEXTE_BRUT],
			['vide', ''],
			['blancs', ' \n\t '],
		]);

		for (const relu of [loadOrtho(), loadOrthoFor(uuid)]) {
			const parLabel = new Map(relu.listes.map((l) => [l.label, l.texte]));
			expect(parLabel.get('brut')).toBe(TEXTE);
			expect(parLabel.get('vide')).toBeUndefined();
			expect(parLabel.get('blancs')).toBeUndefined();
		}
	});
});

/* ============================================================
   texteDeLecon — liste du profil, sinon leçon prédéfinie
   ============================================================ */
describe('texteDeLecon — texte de la liste du profil, sinon celui de la leçon prédéfinie', () => {
	it('liste du profil qui porte un texte → ce texte', () => {
		const s = emptyOrthoState();
		const l = createListe(s, 'Dictée du 15', MOTS, DATE, [], TEXTE);
		expect(texteDeLecon(s, l.id)).toBe(TEXTE);
	});

	it('liste du profil sans texte → undefined', () => {
		const s = emptyOrthoState();
		const l = createListe(s, 'Dictée du 15', MOTS, DATE);
		expect(texteDeLecon(s, l.id)).toBeUndefined();
	});

	// Rouge tant qu'aucune leçon prédéfinie ne livre de texte (prévu au lot C) : voulu.
	it('leçon prédéfinie qui livre un texte → ce texte', () => {
		const avec = ORTHO_PREDEF.find((l) => l.texte);
		expect(avec, 'aucune leçon prédéfinie ne livre encore de texte (lot C)').toBeDefined();
		if (!avec) return;
		expect(texteDeLecon(emptyOrthoState(), avec.id)).toBe(avec.texte);
	});

	// Sauté (visible dans le rapport Vitest) le jour où TOUTES les prédéfinies auraient un texte.
	it.skipIf(!ORTHO_PREDEF.some((l) => !l.texte))('leçon prédéfinie sans texte → undefined', () => {
		const sans = ORTHO_PREDEF.find((l) => !l.texte);
		if (!sans) return;
		expect(texteDeLecon(emptyOrthoState(), sans.id)).toBeUndefined();
	});

	it('id inconnu → undefined', () => {
		const s = emptyOrthoState();
		createListe(s, 'Dictée du 15', MOTS, DATE, [], TEXTE);
		expect(texteDeLecon(s, 'lecon-inexistante')).toBeUndefined();
	});
});

/* ============================================================
   Critère 23 [négatif] — les mots d'un texte n'entrent jamais en banque
   ============================================================ */
describe('critère 23 [négatif] — les mots d’un texte n’entrent jamais dans la banque', () => {
	it('texteDeLecon sur une liste ne crée aucune entrée en banque ni dans l’index', () => {
		const s = emptyOrthoState();
		const l = createListe(s, 'Dictée du 15', MOTS, DATE, [], TEXTE);
		const avant = JSON.stringify({ b: s.banque, i: s.motIdParForme });

		expect(texteDeLecon(s, l.id)).toBe(TEXTE);
		expect(JSON.stringify({ b: s.banque, i: s.motIdParForme })).toBe(avant);
	});

	it('texteDeLecon sur les leçons prédéfinies ne matérialise rien (contrairement à motsDeLecon)', () => {
		const s = emptyOrthoState();
		for (const lecon of ORTHO_PREDEF) texteDeLecon(s, lecon.id);
		expect(s.banque).toEqual({});
		expect(s.motIdParForme).toEqual({});
	});

	it('créer puis éditer une liste avec un texte n’ajoute en banque que les mots de la liste', () => {
		const attendus = MOTS.map((m) => m.mot).sort();
		const motsEnBanque = (s: OrthoState) =>
			Object.values(s.banque)
				.map((m) => m.mot)
				.sort();
		const s = emptyOrthoState();
		const l = createListe(s, 'Dictée du 15', MOTS, DATE, [], TEXTE);
		expect(l.texte).toBe(TEXTE); // précondition : sans texte attaché, le test ne prouverait rien
		expect(motsEnBanque(s)).toEqual(attendus);
		expect(Object.keys(s.motIdParForme)).toHaveLength(MOTS.length);

		updateListe(s, l.id, l.label, MOTS, DATE, [], 'Le sapin brille.\n\nLa guirlande clignote.');
		expect(listeRelue(s, l.id).texte).toBe('Le sapin brille.\n\nLa guirlande clignote.');
		expect(motsEnBanque(s)).toEqual(attendus);
		expect(Object.keys(s.motIdParForme)).toHaveLength(MOTS.length);
	});
});
