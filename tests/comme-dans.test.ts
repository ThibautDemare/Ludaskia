/* ============================================================
   « comme dans » (#793) : actuel unique par mot, défaut qui survit au vidage,
   proposition à la saisie, leçons natives qui n'écrasent plus le choix du parent.
   Les attendus viennent des critères de l'issue et des données natives
   (ORTHO_PREDEF), pas de l'implémentation. Le formulaire est couvert en e2e.
   ============================================================ */
import { beforeEach, describe, test, expect } from 'vitest';
import { setOnDataWrite, lsSet } from '../src/core/storage';
import {
	initProfiles,
	touchActiveProfile,
	activeProfile,
	addProfile,
	setActiveProfile,
} from '../src/core/profiles';
import {
	ORTHO_KEY,
	emptyOrthoState,
	loadOrtho,
	saveOrtho,
	addOrGetMot,
	createListe,
	updateListe,
	motsDeListe,
	formeNormalisee,
} from '../src/core/orthographe/store';
import { motsDeLecon, estLeconNative } from '../src/core/orthographe/lessons';
import {
	commeDansNatif,
	commeDansParDefaut,
	commeDansPropose,
	commeDansLeconNative,
} from '../src/core/orthographe/comme-dans';
import { ORTHO_PREDEF } from '../src/data/francais/orthographe';
import { etatHorsRotation } from '../src/core/revision';
import type { MotOrtho, OrthoState, ListeOrtho } from '../src/core/orthographe/types';

const HOMOPHONES_CM1 = 'fr-ortho-cm1-homophones';

beforeEach(() => {
	localStorage.clear();
	setOnDataWrite(touchActiveProfile);
	initProfiles();
});

const actuel = (m: MotOrtho | undefined): string => m?.commeDans ?? '';

function motDe(s: OrthoState, mot: string): MotOrtho {
	const m = Object.values(s.banque).find((x) => formeNormalisee(x.mot) === formeNormalisee(mot));
	if (!m) throw new Error(`mot absent de la banque : ${mot}`);
	return m;
}

function motDansListe(s: OrthoState, liste: ListeOrtho, mot: string): MotOrtho | undefined {
	return motsDeListe(s, liste).find((m) => formeNormalisee(m.mot) === formeNormalisee(mot));
}

describe('« comme dans » — banque (addOrGetMot)', () => {
	test("critère 6 : un « comme dans » vidé efface l'actuel, dans toutes les listes du mot", () => {
		const s = emptyOrthoState();
		const a = createListe(s, 'Semaine 1', [{ mot: 'château', commeDans: 'le château fort' }]);
		const b = createListe(s, 'Semaine 2', [{ mot: 'château', commeDans: 'le château fort' }]);
		updateListe(s, b.id, 'Semaine 2', [{ mot: 'château', commeDans: '' }]);
		expect(actuel(motDansListe(s, a, 'château'))).toBe('');
		expect(actuel(motDansListe(s, b, 'château'))).toBe('');
	});

	test("non-régression : un « comme dans » non fourni (undefined) ne touche pas l'actuel", () => {
		const s = emptyOrthoState();
		createListe(s, 'Semaine 1', [{ mot: 'château', commeDans: 'le château fort' }]);
		createListe(s, 'Semaine 2', [{ mot: 'château' }]);
		expect(actuel(motDe(s, 'château'))).toBe('le château fort');
	});

	test("critère 12 : jouer la leçon native ne remplace pas l'actuel choisi par le parent", () => {
		const s = emptyOrthoState();
		createListe(s, 'Semaine 1', [{ mot: 'verre', commeDans: "un verre d'eau" }]);
		motsDeLecon(s, HOMOPHONES_CM1);
		expect(actuel(motDe(s, 'verre'))).toBe("un verre d'eau");
	});

	test("critère 12 : origine 'predefini' ne modifie pas le « comme dans » d'un mot déjà en banque", () => {
		const s = emptyOrthoState();
		addOrGetMot(s, { mot: 'verre', commeDans: "un verre d'eau" });
		addOrGetMot(
			s,
			{ mot: 'verre', commeDans: 'boire dans un verre', homophone: true },
			'predefini',
		);
		expect(actuel(motDe(s, 'verre'))).toBe("un verre d'eau");
	});

	test('critères 6 et 12 : la leçon native ne remet pas un actuel que le parent a vidé', () => {
		const s = emptyOrthoState();
		const l = createListe(s, 'Semaine 1', [{ mot: 'verre', commeDans: "un verre d'eau" }]);
		updateListe(s, l.id, 'Semaine 1', [{ mot: 'verre', commeDans: '' }]);
		motsDeLecon(s, HOMOPHONES_CM1);
		// La révision lit l'actuel : il doit rester vide pour que le mot soit dicté seul.
		expect(actuel(motDe(s, 'verre'))).toBe('');
	});

	test('non-régression : un mot NOUVEAU créé par une leçon native reçoit sa valeur native', () => {
		const s = emptyOrthoState();
		motsDeLecon(s, HOMOPHONES_CM1);
		expect(actuel(motDe(s, 'ver'))).toBe('un ver de terre');
	});

	test('critère 7 : quatre formes vidées effacent les formes, partagées entre listes', () => {
		const s = emptyOrthoState();
		const formes = { mascSing: 'grand', femSing: 'grande', mascPlur: 'grands', femPlur: 'grandes' };
		const a = createListe(s, 'Semaine 1', [{ mot: 'grand', formes }]);
		const b = createListe(s, 'Semaine 2', [{ mot: 'grand' }]);
		updateListe(s, b.id, 'Semaine 2', [
			{ mot: 'grand', formes: { mascSing: '', femSing: '', mascPlur: '', femPlur: '' } },
		]);
		expect(motDansListe(s, a, 'grand')?.formes).toBeUndefined();
	});

	test('non-régression critère 7 : formes non fournies (undefined) = formes inchangées', () => {
		const s = emptyOrthoState();
		const formes = { mascSing: 'grand', femSing: 'grande', mascPlur: 'grands', femPlur: 'grandes' };
		createListe(s, 'Semaine 1', [{ mot: 'grand', formes }]);
		createListe(s, 'Semaine 2', [{ mot: 'grand' }]);
		expect(motDe(s, 'grand').formes).toEqual(formes);
	});
});

describe('« comme dans » — valeur native (commeDansNatif)', () => {
	test('les homophones natifs gardent chacun le leur : verre, ver, vert', () => {
		expect(commeDansNatif('verre')).toBe('boire dans un verre');
		expect(commeDansNatif('ver')).toBe('un ver de terre');
		expect(commeDansNatif('vert')).toBe('un crayon vert');
	});

	test('ni préfixe ni voisin : « vers » (natif sans « comme dans »), « ve », « verres », « château »', () => {
		expect(commeDansNatif('vers')).toBeUndefined();
		expect(commeDansNatif('ve')).toBeUndefined();
		expect(commeDansNatif('verres')).toBeUndefined();
		expect(commeDansNatif('château')).toBeUndefined();
	});

	test('critère 3 : casse, espaces autour et forme Unicode décomposée sont ignorés', () => {
		expect(commeDansNatif('  Verre ')).toBe('boire dans un verre');
		expect(commeDansNatif('VERRE')).toBe('boire dans un verre');
		expect(commeDansNatif('e\u0301tang')).toBe("le canard nage dans l'étang");
	});

	test("une leçon plus tardive SANS « comme dans » n'efface pas la valeur native (paix)", () => {
		// « paix » : « faire la paix avec un ami » dans une leçon, nu dans une leçon déclarée après.
		expect(commeDansNatif('paix')).toBe('faire la paix avec un ami');
	});

	test('tout mot natif retrouve le « comme dans » de sa première déclaration, même en capitales', () => {
		const premiere = new Map<string, string | undefined>();
		for (const l of ORTHO_PREDEF)
			for (const mi of l.mots) {
				const f = formeNormalisee(mi.mot);
				if (!premiere.has(f)) premiere.set(f, mi.commeDans);
			}
		for (const [forme, attendu] of premiere)
			expect(commeDansNatif(` ${forme.toLocaleUpperCase('fr')} `), forme).toBe(attendu);
	});
});

describe('« comme dans » — proposition à la saisie (commeDansPropose)', () => {
	test("critère 2 : mot inconnu du profil → défaut natif s'il existe, sinon rien", () => {
		const s = emptyOrthoState();
		expect(commeDansPropose(s, 'verre')).toBe('boire dans un verre');
		expect(commeDansPropose(s, 'château')).toBeUndefined();
	});

	test('critère 2 : mot connu sans actuel → défaut natif ; mot connu sans rien → rien', () => {
		const s = emptyOrthoState();
		createListe(s, 'Semaine 1', [{ mot: 'verre' }, { mot: 'maison' }]);
		expect(commeDansPropose(s, 'verre')).toBe('boire dans un verre');
		expect(commeDansPropose(s, 'maison')).toBeUndefined();
	});

	test('critère 11 : la proposition suit le mot exact (« ver » ne prête pas le sien à « verre »)', () => {
		const s = emptyOrthoState();
		createListe(s, 'Semaine 1', [{ mot: 'ver', commeDans: 'un ver de terre' }]);
		expect(commeDansPropose(s, 'ver')).toBe('un ver de terre');
		expect(commeDansPropose(s, 'verre')).toBe('boire dans un verre');
		expect(commeDansPropose(s, 'verres')).toBeUndefined();
	});

	test("critères 1 et 5 : l'actuel du parent passe avant le défaut natif", () => {
		const s = emptyOrthoState();
		createListe(s, 'Semaine 1', [{ mot: 'verre', commeDans: "un verre d'eau" }]);
		expect(commeDansPropose(s, 'verre')).toBe("un verre d'eau");
	});

	test('critère 3 : casse, espaces et forme décomposée retrouvent le mot de la banque', () => {
		const s = emptyOrthoState();
		createListe(s, 'Semaine 1', [{ mot: 'château', commeDans: 'le château de sable' }]);
		expect(commeDansPropose(s, '  CHÂTEAU ')).toBe('le château de sable');
		expect(commeDansPropose(s, 'cha\u0302teau')).toBe('le château de sable');
	});

	test('critère 13 : après vidage, une nouvelle liste propose encore le défaut (château)', () => {
		const s = emptyOrthoState();
		const l = createListe(s, 'Semaine 1', [{ mot: 'château', commeDans: 'le château fort' }]);
		updateListe(s, l.id, 'Semaine 1', [{ mot: 'château', commeDans: '' }]);
		expect(actuel(motDe(s, 'château'))).toBe('');
		expect(commeDansPropose(s, 'château')).toBe('le château fort');
		// Le défaut est une donnée du profil : il survit à l'écriture puis à la relecture.
		saveOrtho(s);
		expect(commeDansPropose(loadOrtho(), 'château')).toBe('le château fort');
	});

	test('critère 13 : un mot natif vidé repropose sa valeur native (verre)', () => {
		const s = emptyOrthoState();
		const l = createListe(s, 'Semaine 1', [{ mot: 'verre', commeDans: "un verre d'eau" }]);
		updateListe(s, l.id, 'Semaine 1', [{ mot: 'verre', commeDans: '' }]);
		expect(commeDansPropose(s, 'verre')).toBe('boire dans un verre');
	});
});

describe('« comme dans » — défaut (commeDansParDefaut)', () => {
	test('mot non natif : le DERNIER « comme dans » non vide enregistré', () => {
		const s = emptyOrthoState();
		const l = createListe(s, 'Semaine 1', [{ mot: 'château', commeDans: 'le château fort' }]);
		updateListe(s, l.id, 'Semaine 1', [{ mot: 'château', commeDans: 'le château de sable' }]);
		updateListe(s, l.id, 'Semaine 1', [{ mot: 'château', commeDans: '' }]);
		expect(commeDansParDefaut(s, 'château')).toBe('le château de sable');
	});

	test("un « comme dans » fait d'espaces vide l'actuel sans devenir le défaut", () => {
		const s = emptyOrthoState();
		addOrGetMot(s, { mot: 'château', commeDans: 'le château fort' });
		addOrGetMot(s, { mot: 'château', commeDans: '   ' });
		expect(actuel(motDe(s, 'château'))).toBe('');
		expect(commeDansParDefaut(s, 'château')).toBe('le château fort');
	});

	test('mot natif : le défaut reste la valeur native, quoi que le parent ait saisi', () => {
		const s = emptyOrthoState();
		const l = createListe(s, 'Semaine 1', [{ mot: 'verre', commeDans: "un verre d'eau" }]);
		expect(commeDansParDefaut(s, 'verre')).toBe('boire dans un verre');
		updateListe(s, l.id, 'Semaine 1', [{ mot: 'verre', commeDans: '' }]);
		expect(commeDansParDefaut(s, 'verre')).toBe('boire dans un verre');
	});

	test("rien d'inventé : mot jamais muni d'un « comme dans », mot inconnu", () => {
		const s = emptyOrthoState();
		createListe(s, 'Semaine 1', [{ mot: 'maison' }]);
		expect(commeDansParDefaut(s, 'maison')).toBeUndefined();
		expect(commeDansParDefaut(s, 'château')).toBeUndefined();
	});

	test('mot natif SANS « comme dans » natif (vers) : défaut = dernier non vide enregistré', () => {
		// Arbitrage daté sur #793 : la valeur native ne fait défaut que si elle existe.
		const s = emptyOrthoState();
		expect(commeDansParDefaut(s, 'vers')).toBeUndefined();
		const l = createListe(s, 'Semaine 1', [{ mot: 'vers', commeDans: 'je vais vers la maison' }]);
		updateListe(s, l.id, 'Semaine 1', [{ mot: 'vers', commeDans: '' }]);
		expect(actuel(motDe(s, 'vers'))).toBe('');
		expect(commeDansParDefaut(s, 'vers')).toBe('je vais vers la maison');
		expect(commeDansPropose(s, 'vers')).toBe('je vais vers la maison');
		// Sa leçon native (sans « comme dans ») ne fait pas oublier ce défaut.
		motsDeLecon(s, 'fr-ortho-invariables-11');
		expect(commeDansPropose(s, 'vers')).toBe('je vais vers la maison');
	});
});

describe('« comme dans » — lu par une leçon native (critère 8)', () => {
	test("critère 8 : l'actuel non vide est dicté tel quel", () => {
		const s = emptyOrthoState();
		createListe(s, 'Semaine 1', [{ mot: 'verre', commeDans: "un verre d'eau" }]);
		const verre = motsDeLecon(s, HOMOPHONES_CM1).find((m) => m.mot === 'verre');
		expect(verre && commeDansLeconNative(verre)).toBe("un verre d'eau");
	});

	test('critère 8 : actuel vidé par le parent → la leçon native dicte son défaut', () => {
		const s = emptyOrthoState();
		const l = createListe(s, 'Semaine 1', [{ mot: 'verre', commeDans: "un verre d'eau" }]);
		updateListe(s, l.id, 'Semaine 1', [{ mot: 'verre', commeDans: '' }]);
		const verre = motsDeLecon(s, HOMOPHONES_CM1).find((m) => m.mot === 'verre');
		expect(verre && commeDansLeconNative(verre)).toBe('boire dans un verre');
		// …sans que l'actuel, lu par la révision, en soit rempli (hors périmètre : dicté seul).
		expect(actuel(verre)).toBe('');
	});

	test('critère 8 : actuel vide, quelle que soit sa représentation (absent ou chaîne vide)', () => {
		const s = emptyOrthoState();
		const verre = addOrGetMot(s, { mot: 'verre' });
		expect(commeDansLeconNative({ ...verre, commeDans: undefined })).toBe('boire dans un verre');
		expect(commeDansLeconNative({ ...verre, commeDans: '' })).toBe('boire dans un verre');
	});
});

describe('« comme dans » — un seul actuel partout (critère 5)', () => {
	test("critère 5 : le texte enregistré devient l'actuel de toutes les listes et de la leçon native", () => {
		const s = emptyOrthoState();
		const a = createListe(s, 'Semaine 1', [{ mot: 'verre' }]);
		const b = createListe(s, 'Semaine 2', [{ mot: 'verre' }]);
		updateListe(s, b.id, 'Semaine 2', [{ mot: 'verre', commeDans: "un verre d'eau" }]);
		const natif = motsDeLecon(s, HOMOPHONES_CM1).find((m) => m.mot === 'verre');
		expect(actuel(motDansListe(s, a, 'verre'))).toBe("un verre d'eau");
		expect(actuel(motDansListe(s, b, 'verre'))).toBe("un verre d'eau");
		expect(natif && commeDansLeconNative(natif)).toBe("un verre d'eau");
		expect(commeDansPropose(s, 'verre')).toBe("un verre d'eau");
	});
});

/** État écrit AVANT #793 : MotOrtho sans aucun champ de défaut (forme brute du stockage). */
function etatAncienFormat() {
	const mot = (id: string, m: string, extra: Record<string, unknown> = {}) => ({
		id,
		mot: m,
		entourage: [],
		atelierFait: true,
		validation: { motCache: true, tuiles: false, dictee: false },
		revision: etatHorsRotation(),
		origine: 'liste',
		...extra,
	});
	return {
		banque: {
			m1: mot('m1', 'château', { commeDans: 'le château fort' }),
			m2: mot('m2', 'verre', { commeDans: "un verre d'eau", homophone: true }),
			m3: mot('m3', 'maison'),
			m4: mot('m4', 'vert'),
		},
		listes: [
			{
				id: 'l1',
				label: 'Semaine 1',
				motIds: ['m1', 'm2', 'm3', 'm4'],
				createdAt: 1,
				updatedAt: 1,
			},
			{ id: 'l2', label: 'Semaine 2', motIds: ['m1', 'm2'], createdAt: 2, updatedAt: 2 },
		],
		motIdParForme: { château: 'm1', verre: 'm2', maison: 'm3', vert: 'm4' },
	};
}

describe('« comme dans » — état antérieur à #793 (critère 17)', () => {
	test('critère 17 : chaque mot garde exactement son « comme dans » dans toutes les listes', () => {
		lsSet(ORTHO_KEY, etatAncienFormat());
		const s = loadOrtho();
		for (const liste of s.listes) {
			expect(actuel(motDansListe(s, liste, 'château'))).toBe('le château fort');
			expect(actuel(motDansListe(s, liste, 'verre'))).toBe("un verre d'eau");
		}
		// Un mot sans « comme dans » n'en reçoit pas, même s'il est natif (vert).
		expect(actuel(motDe(s, 'maison'))).toBe('');
		expect(actuel(motDe(s, 'vert'))).toBe('');
		// Et la leçon native jouée après la mise à jour ne change rien (critère 12).
		motsDeLecon(s, HOMOPHONES_CM1);
		expect(actuel(motDe(s, 'verre'))).toBe("un verre d'eau");
		expect(actuel(motDe(s, 'vert'))).toBe('');
	});

	test("critères 17 et 13 : vider après la mise à jour laisse l'ancienne valeur en défaut", () => {
		lsSet(ORTHO_KEY, etatAncienFormat());
		const s = loadOrtho();
		updateListe(s, 'l2', 'Semaine 2', [
			{ mot: 'château', commeDans: '' },
			{ mot: 'verre', commeDans: '' },
		]);
		expect(actuel(motDe(s, 'château'))).toBe('');
		expect(commeDansParDefaut(s, 'château')).toBe('le château fort');
		// Mot natif : son défaut reste la valeur native, pas l'ancienne saisie du parent.
		expect(commeDansParDefaut(s, 'verre')).toBe('boire dans un verre');
		// Une relecture de plus ne perd rien (migration à la lecture idempotente).
		saveOrtho(s);
		expect(commeDansPropose(loadOrtho(), 'château')).toBe('le château fort');
	});
});

describe('« comme dans » — aucun autre profil comme source (critère 14)', () => {
	test("critère 14 : donné puis vidé dans l'état A, ni proposé ni défaut dans l'état B", () => {
		const a = emptyOrthoState();
		const la = createListe(a, 'Semaine 1', [
			{ mot: 'château', commeDans: 'le château fort' },
			{ mot: 'vers', commeDans: 'je vais vers la maison' },
		]);
		updateListe(a, la.id, 'Semaine 1', [
			{ mot: 'château', commeDans: '' },
			{ mot: 'vers', commeDans: '' },
		]);
		// Témoin : dans A, ces valeurs sont bien devenues des défauts.
		expect(commeDansParDefaut(a, 'château')).toBe('le château fort');
		expect(commeDansParDefaut(a, 'vers')).toBe('je vais vers la maison');
		// A est aussi écrit en stockage : une lecture du stockage au lieu de l'état passé fuirait.
		saveOrtho(a);

		const b = emptyOrthoState();
		expect(commeDansPropose(b, 'château')).toBeUndefined();
		// B connaît les mêmes mots, sans « comme dans » : « château » par une liste, « vers » par
		// sa leçon native (qui n'en donne pas).
		createListe(b, 'Semaine 1', [{ mot: 'château' }]);
		const versB = motsDeLecon(b, 'fr-ortho-invariables-11').find((m) => m.mot === 'vers');
		for (const mot of ['château', 'vers']) {
			expect(commeDansPropose(b, mot), mot).toBeUndefined();
			expect(commeDansParDefaut(b, mot), mot).toBeUndefined();
		}
		expect(versB).toBeDefined();
		expect(versB && commeDansLeconNative(versB)).toBeUndefined();
	});

	test("critère 14 : un autre profil n'hérite pas du défaut, qui reste intact chez le premier", () => {
		const premier = activeProfile();
		const a = loadOrtho();
		const l = createListe(a, 'Semaine 1', [{ mot: 'château', commeDans: 'le château fort' }]);
		updateListe(a, l.id, 'Semaine 1', [{ mot: 'château', commeDans: '' }]);
		saveOrtho(a);

		addProfile('Deuxième'); // devient le profil actif
		const b = loadOrtho();
		createListe(b, 'Semaine 1', [{ mot: 'château' }]);
		expect(commeDansPropose(b, 'château')).toBeUndefined();
		expect(commeDansParDefaut(b, 'château')).toBeUndefined();
		saveOrtho(b);

		// Témoin : le premier profil retrouve son défaut, la séance de B ne l'a pas effacé.
		if (!premier) throw new Error('profil initial absent');
		setActiveProfile(premier.uuid);
		expect(commeDansPropose(loadOrtho(), 'château')).toBe('le château fort');
	});
});

describe('« comme dans » — estLeconNative', () => {
	test('estLeconNative : tout id de ORTHO_PREDEF est une leçon native', () => {
		const s = emptyOrthoState();
		expect(ORTHO_PREDEF.length).toBeGreaterThan(0);
		for (const l of ORTHO_PREDEF) expect(estLeconNative(s, l.id), l.id).toBe(true);
	});

	test('estLeconNative : id inconnu, vide, tronqué ou prolongé → false', () => {
		const s = emptyOrthoState();
		expect(estLeconNative(s, 'fr-ortho-inexistant')).toBe(false);
		expect(estLeconNative(s, '')).toBe(false);
		expect(estLeconNative(s, HOMOPHONES_CM1.slice(0, -1))).toBe(false);
		expect(estLeconNative(s, `${HOMOPHONES_CM1}-2`)).toBe(false);
	});

	test("estLeconNative : l'id d'une liste du profil → false", () => {
		const s = emptyOrthoState();
		const l = createListe(s, 'Semaine 1', [{ mot: 'château' }]);
		expect(estLeconNative(s, l.id)).toBe(false);
	});

	test("estLeconNative : une liste du profil portant un id natif passe d'abord, comme dans motsDeLecon", () => {
		const s = emptyOrthoState();
		const l = createListe(s, 'Semaine 1', [{ mot: 'château' }]);
		l.id = HOMOPHONES_CM1;
		expect(estLeconNative(s, HOMOPHONES_CM1)).toBe(false);
		// motsDeLecon sert bien la liste du profil pour cet id, pas la leçon native.
		expect(motsDeLecon(s, HOMOPHONES_CM1).map((m) => m.mot)).toEqual(['château']);
		// Témoin : sans cette liste, le même id est natif.
		expect(estLeconNative(emptyOrthoState(), HOMOPHONES_CM1)).toBe(true);
	});
});
