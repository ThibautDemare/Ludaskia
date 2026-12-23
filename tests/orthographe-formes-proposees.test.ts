/* ============================================================
   #794 — formes proposées à l'ouverture du panneau ✍️ d'une ligne de liste
   (`src/core/orthographe/formes-proposees.ts`).
   ------------------------------------------------------------
   Tests écrits AVANT l'implémentation, depuis les critères de l'issue (commentaires datés
   du 09/12, du 22/12 et du 23/12 compris) ; le contrat d'implémentation en fixe les noms.
   - `formesProposees` : la banque du profil d'abord (par le mot, puis par n'importe
     laquelle de ses formes : critère 2), le lexique ensuite (critère 1). Deux familles :
     un `consulter` FACTICE injecté pour la mécanique, le VRAI lexique Grammalecte pour les
     exemples de l'issue ;
   - `champsARemplir` : jamais un champ déjà rempli (critère 8) ;
   - les textes de l'annonce et de la ligne « homographe », épinglés tels que validés par le
     rédacteur (apostrophe droite, espaces ordinaires).

   Formes du vrai lexique relevées avec `formesNomAdj` avant d'écrire (23/12) :
   - « belles » → ms [beau, bel], fs [belle], mp [beaux, bels], fp [belles] ;
   - « fin », « porte », « ferme » → ambigu ;
   - « livre » → livre / livre / livres / livres (épicène, lecture du 22/12 du critère 5) ;
   - « cheval » → ms [cheval], fs [], mp [chevaux], fp [] ;
   - « mange », « Belles », « xyzzy » → aucune.
   ============================================================ */
import { describe, expect, it } from 'vitest';
import {
	annonceFormesAjoutees,
	champsARemplir,
	formesProposees,
	texteFormesAmbigues,
	type ConsulterFormes,
	type SourceFormes,
} from '../src/core/orthographe/formes-proposees';
import { addOrGetMot, emptyOrthoState } from '../src/core/orthographe/store';
import type { FormesAccord, OrthoState } from '../src/core/orthographe/types';
import type { ResultatFormes } from '../src/data/francais/lexique-lookup';

/* ---------- Outillage ---------- */

/** Banque d'un profil, posée par l'entrée publique du store (dédup, normalisation). */
function banque(...mots: { mot: string; formes?: FormesAccord }[]): OrthoState {
	const s = emptyOrthoState();
	for (const m of mots) addOrGetMot(s, m);
	return s;
}

/** Lexique factice : rend la réponse prévue pour un mot (comparaison exacte après trim + NFC,
    la casse compte, comme dans le vrai), `aucune` sinon ; rejette sur demande ; note chaque
    consultation. */
function lexique(
	reponses: Record<string, ResultatFormes> = {},
	panne: { rejette?: boolean } = {},
): { consulter: ConsulterFormes; appels: string[] } {
	const table = new Map(Object.entries(reponses));
	const appels: string[] = [];
	const consulter: ConsulterFormes = (mot) => {
		appels.push(mot);
		if (panne.rejette) return Promise.reject(new Error('hors ligne'));
		return Promise.resolve(table.get(mot.trim().normalize('NFC')) ?? { statut: 'aucune' });
	};
	return { consulter, appels };
}

const trouve = (ms: string[], fs: string[], mp: string[], fp: string[]): ResultatFormes => ({
	statut: 'trouve',
	formes: { ms, fs, mp, fp },
});

const BEAU_LEXIQUE = trouve(['beau', 'bel'], ['belle'], ['beaux', 'bels'], ['belles']);
const CHEVAL_LEXIQUE = trouve(['cheval'], [], ['chevaux'], []);
const LIVRE_LEXIQUE = trouve(['livre'], ['livre'], ['livres'], ['livres']);

const BEAU: FormesAccord = {
	mascSing: 'beau',
	femSing: 'belle',
	mascPlur: 'beaux',
	femPlur: 'belles',
};

/* ---------- Mot vide ---------- */

describe('formesProposees — mot vide', () => {
	it('mot vide ou blanc : « aucune », sans consulter le lexique ni la banque', async () => {
		const s = banque({ mot: 'beau', formes: BEAU });
		const { consulter, appels } = lexique({ '': BEAU_LEXIQUE });
		for (const mot of ['', '   ', '\t\n', '\u00a0'])
			expect(await formesProposees(s, mot, consulter), JSON.stringify(mot)).toEqual({
				statut: 'aucune',
			});
		expect(appels).toEqual([]);
	});
});

/* ---------- Critère 1 : la banque du profil d'abord ---------- */

describe('formesProposees — critère 1 : la banque du profil d’abord', () => {
	it('le mot est en banque avec ses formes : elles sont reprises, source « banque », lexique non consulté', async () => {
		const s = banque({ mot: 'beau', formes: BEAU });
		const { consulter, appels } = lexique({ beau: BEAU_LEXIQUE });
		expect(await formesProposees(s, 'beau', consulter)).toEqual({
			statut: 'trouve',
			source: 'banque',
			formes: BEAU,
		});
		expect(appels).toEqual([]);
	});

	// Le parent a gardé « le livre » et effacé les formes féminines (critère 3, lecture du
	// 22/12) : les lui reproposer depuis le lexique annulerait son choix à chaque ouverture.
	it('formes partielles en banque : les cases vides restent vides, le lexique ne les complète pas', async () => {
		const s = banque({ mot: 'livre', formes: { mascSing: 'livre', mascPlur: 'livres' } });
		const { consulter, appels } = lexique({ livre: LIVRE_LEXIQUE });
		const r = await formesProposees(s, 'livre', consulter);
		expect(r).toEqual({
			statut: 'trouve',
			source: 'banque',
			formes: { mascSing: 'livre', mascPlur: 'livres' },
		});
		expect(appels).toEqual([]);
	});

	// La banque est dédupliquée sur trim + NFC + casse : un « Élève » tapé en tête de ligne,
	// ou collé avec ses accents décomposés, est le même mot que « élève ».
	it('le mot tapé retrouve son entrée à la casse, aux espaces et aux accents décomposés près', async () => {
		const formes = { mascSing: 'élève', mascPlur: 'élèves' };
		const s = banque({ mot: 'élève', formes });
		const { consulter, appels } = lexique();
		for (const mot of ['  élève ', 'E\u0301le\u0300ve', 'ÉLÈVE'])
			expect(await formesProposees(s, mot, consulter), mot).toEqual({
				statut: 'trouve',
				source: 'banque',
				formes,
			});
		expect(appels).toEqual([]);
	});

	it('le mot est en banque SANS formes : la recherche continue jusqu’au lexique', async () => {
		const s = banque({ mot: 'cheval' });
		const { consulter, appels } = lexique({ cheval: CHEVAL_LEXIQUE });
		expect(await formesProposees(s, 'cheval', consulter)).toEqual({
			statut: 'trouve',
			source: 'lexique',
			formes: { mascSing: 'cheval', mascPlur: 'chevaux' },
		});
		expect(appels).toHaveLength(1);
	});
});

/* ---------- Critère 2 : n'importe quelle forme du mot suffit ---------- */

describe('formesProposees — critère 2 : n’importe quelle forme suffit', () => {
	it('« belles » retrouve les quatre formes rangées sous « beau » dans la banque', async () => {
		const s = banque({ mot: 'beau', formes: BEAU });
		const { consulter, appels } = lexique({ belles: BEAU_LEXIQUE });
		expect(await formesProposees(s, 'belles', consulter)).toEqual({
			statut: 'trouve',
			source: 'banque',
			formes: BEAU,
		});
		expect(appels).toEqual([]);
	});

	// Cas réel : « belles » a été tapé seul dans une liste (une entrée sans formes), « beau »
	// porte les siennes dans une autre. L'entrée vide ne doit pas masquer celle qui sait.
	it('même quand le mot tapé est lui-même en banque, sans formes', async () => {
		const s = banque({ mot: 'belles' }, { mot: 'beau', formes: BEAU });
		const { consulter, appels } = lexique({ belles: BEAU_LEXIQUE });
		expect(await formesProposees(s, 'belles', consulter)).toEqual({
			statut: 'trouve',
			source: 'banque',
			formes: BEAU,
		});
		expect(appels).toEqual([]);
	});

	it('la forme se compare comme la clé de la banque (casse, accents décomposés)', async () => {
		const s = banque({ mot: 'beau', formes: BEAU });
		const { consulter, appels } = lexique();
		for (const mot of ['Belles', 'BELLE', ' beaux '])
			expect(await formesProposees(s, mot, consulter), mot).toEqual({
				statut: 'trouve',
				source: 'banque',
				formes: BEAU,
			});
		const eleve = banque({ mot: 'élève', formes: { mascSing: 'élève', mascPlur: 'élèves' } });
		expect(await formesProposees(eleve, 'e\u0301le\u0300ves', consulter)).toMatchObject({
			statut: 'trouve',
			source: 'banque',
		});
		expect(appels).toEqual([]);
	});

	it('plusieurs entrées aux MÊMES formes : trouvé dans la banque', async () => {
		const s = banque({ mot: 'beau', formes: BEAU }, { mot: 'bel', formes: BEAU });
		const { consulter, appels } = lexique();
		expect(await formesProposees(s, 'belles', consulter)).toEqual({
			statut: 'trouve',
			source: 'banque',
			formes: BEAU,
		});
		expect(appels).toEqual([]);
	});

	// « le tour » / « la tour » : la banque ne sait pas lequel des deux le parent veut. Elle
	// ne tranche pas, elle passe la main au lexique.
	it('plusieurs entrées aux formes DIFFÉRENTES : la banque ne choisit pas, le lexique est consulté', async () => {
		const s = banque(
			{ mot: 'le tour', formes: { mascSing: 'tour', mascPlur: 'tours' } },
			{ mot: 'la tour', formes: { femSing: 'tour', femPlur: 'tours' } },
		);
		const { consulter, appels } = lexique({ tours: { statut: 'ambigu' } });
		expect(await formesProposees(s, 'tours', consulter)).toEqual({ statut: 'ambigu' });
		expect(appels).toHaveLength(1);
	});
});

/* ---------- Le lexique ensuite ---------- */

describe('formesProposees — le lexique, à défaut de la banque', () => {
	it('trouvé : la forme la plus fréquente de chaque case (« beau » avant « bel »)', async () => {
		const { consulter, appels } = lexique({ belles: BEAU_LEXIQUE });
		expect(await formesProposees(emptyOrthoState(), 'belles', consulter)).toEqual({
			statut: 'trouve',
			source: 'lexique',
			formes: BEAU,
		});
		// Une seule consultation, pour le mot tapé.
		expect(appels.map((m) => m.trim())).toEqual(['belles']);
	});

	// Le lexique n'a pas de « chevale » : la case reste vide, jamais une forme inventée.
	it('une case vide du lexique reste vide', async () => {
		const { consulter } = lexique({ cheval: CHEVAL_LEXIQUE });
		const r = await formesProposees(emptyOrthoState(), 'cheval', consulter);
		expect(r).toEqual({
			statut: 'trouve',
			source: 'lexique',
			formes: { mascSing: 'cheval', mascPlur: 'chevaux' },
		});
	});

	it('trouvé mais les quatre cases vides : « aucune »', async () => {
		const { consulter } = lexique({ vide: trouve([], [], [], []) });
		expect(await formesProposees(emptyOrthoState(), 'vide', consulter)).toEqual({
			statut: 'aucune',
		});
	});

	it('ambigu, aucune et inconnu : repris tels quels', async () => {
		const { consulter } = lexique({
			fin: { statut: 'ambigu' },
			mange: { statut: 'aucune' },
			loin: { statut: 'inconnu' },
		});
		const s = emptyOrthoState();
		expect(await formesProposees(s, 'fin', consulter)).toEqual({ statut: 'ambigu' });
		expect(await formesProposees(s, 'mange', consulter)).toEqual({ statut: 'aucune' });
		expect(await formesProposees(s, 'loin', consulter)).toEqual({ statut: 'inconnu' });
	});

	// Dictionnaire injoignable : on ne conclut rien sur le mot, et l'appelant (le panneau) ne
	// doit pas recevoir d'exception.
	it('une consultation qui rejette : « inconnu », et formesProposees ne rejette pas', async () => {
		const { consulter } = lexique({}, { rejette: true });
		await expect(formesProposees(emptyOrthoState(), 'belles', consulter)).resolves.toEqual({
			statut: 'inconnu',
		});
	});

	it('une consultation qui lève sans promesse : « inconnu », et formesProposees ne rejette pas', async () => {
		const leve: ConsulterFormes = () => {
			throw new Error('panne');
		};
		await expect(formesProposees(emptyOrthoState(), 'belles', leve)).resolves.toEqual({
			statut: 'inconnu',
		});
	});
});

/* ---------- Vrai lexique Grammalecte (exemples de l'issue) ---------- */

describe('formesProposees — vrai lexique Grammalecte', () => {
	it('critère 2 : « belles » remplit beau, belle, beaux, belles', async () => {
		expect(await formesProposees(emptyOrthoState(), 'belles')).toEqual({
			statut: 'trouve',
			source: 'lexique',
			formes: BEAU,
		});
	});

	it.each(['fin', 'porte', 'ferme'])(
		'critère 5 (lecture du 22/12) : « %s » appartient à plusieurs entrées, ambigu',
		async (mot) => {
			expect(await formesProposees(emptyOrthoState(), mot)).toEqual({ statut: 'ambigu' });
		},
	);

	it('critère 5 (lecture du 22/12) : « livre » remplit ses formes épicènes', async () => {
		expect(await formesProposees(emptyOrthoState(), 'livre')).toEqual({
			statut: 'trouve',
			source: 'lexique',
			formes: { mascSing: 'livre', femSing: 'livre', mascPlur: 'livres', femPlur: 'livres' },
		});
	});

	it('« cheval » : masculin seul, les cases féminines restent vides', async () => {
		expect(await formesProposees(emptyOrthoState(), 'cheval')).toEqual({
			statut: 'trouve',
			source: 'lexique',
			formes: { mascSing: 'cheval', mascPlur: 'chevaux' },
		});
	});

	// « Belles » : la banque compare sans la casse, le lexique à l'exact. Passer au lexique
	// la clé de banque (en minuscules) trouverait « belles » : ce n'est pas le contrat.
	it.each(['mange', 'xyzzy', 'Belles'])('critère 4 : « %s » ne propose rien', async (mot) => {
		expect(await formesProposees(emptyOrthoState(), mot)).toEqual({ statut: 'aucune' });
	});

	// Lecture du critère 1 du 23/12 (mot par mot, pas champ par champ), son exemple d'échec :
	// le lexique connaît chienne / chiennes, la banque non, et elle seule remplit.
	it('critère 1 (lecture du 23/12) : « chien » en banque avec chien / chiens ne reçoit pas « chienne »', async () => {
		const s = banque({ mot: 'chien', formes: { mascSing: 'chien', mascPlur: 'chiens' } });
		const r = await formesProposees(s, 'chien');
		expect(r).toEqual({
			statut: 'trouve',
			source: 'banque',
			formes: { mascSing: 'chien', mascPlur: 'chiens' },
		});
	});

	it('critère 1 : la banque passe avant le vrai lexique, même incomplète', async () => {
		const s = banque({ mot: 'livre', formes: { mascSing: 'livre', mascPlur: 'livres' } });
		expect(await formesProposees(s, 'livre')).toEqual({
			statut: 'trouve',
			source: 'banque',
			formes: { mascSing: 'livre', mascPlur: 'livres' },
		});
	});
});

/* ---------- champsARemplir : critère 8 ---------- */

describe('champsARemplir — critère 8 : un champ rempli n’est jamais remplacé', () => {
	it('tous les champs vides : toutes les formes proposées', () => {
		expect(champsARemplir({}, BEAU)).toEqual(BEAU);
	});

	it('un champ rempli n’est jamais proposé, même quand la proposition diffère', () => {
		expect(champsARemplir({ mascSing: 'grand' }, BEAU)).toEqual({
			femSing: 'belle',
			mascPlur: 'beaux',
			femPlur: 'belles',
		});
		expect(champsARemplir({ femSing: 'belle', femPlur: 'jolies' }, BEAU)).toEqual({
			mascSing: 'beau',
			mascPlur: 'beaux',
		});
	});

	it('vide veut dire absent, chaîne vide ou blanc', () => {
		expect(champsARemplir({ mascSing: '', femSing: '   ', mascPlur: undefined }, BEAU)).toEqual(
			BEAU,
		);
	});

	it('une proposition vide ou absente ne remplit rien', () => {
		expect(champsARemplir({}, { mascSing: 'cheval', mascPlur: 'chevaux', femSing: '' })).toEqual({
			mascSing: 'cheval',
			mascPlur: 'chevaux',
		});
	});

	it('tout est déjà rempli : rien à remplir', () => {
		const actuelles = { mascSing: 'a', femSing: 'b', mascPlur: 'c', femPlur: 'd' };
		expect(champsARemplir(actuelles, BEAU)).toEqual({});
	});

	// Le nombre de clés du résultat est le n de l'annonce (« 2 formes ajoutées… ») : une clé
	// portée sans valeur ferait annoncer un champ qui n'a rien reçu.
	it('le résultat ne porte QUE les champs à remplir', () => {
		const r = champsARemplir({ mascSing: 'grand', femSing: '' }, { femSing: 'belle', femPlur: '' });
		expect(Object.keys(r)).toEqual(['femSing']);
	});

	it('ne modifie ni les formes actuelles ni les formes proposées', () => {
		const actuelles: FormesAccord = { mascSing: 'grand', femSing: '' };
		const proposees: FormesAccord = { ...BEAU };
		champsARemplir(actuelles, proposees);
		expect(actuelles).toEqual({ mascSing: 'grand', femSing: '' });
		expect(proposees).toEqual(BEAU);
	});
});

/* ---------- Textes (validés par le rédacteur, épinglés) ---------- */

describe('annonceFormesAjoutees — l’annonce du remplissage', () => {
	it('depuis le dictionnaire : singulier et pluriel', () => {
		expect(annonceFormesAjoutees(1, 'lexique')).toBe(
			'Une forme ajoutée depuis le dictionnaire : vérifie-la.',
		);
		expect(annonceFormesAjoutees(2, 'lexique')).toBe(
			'2 formes ajoutées depuis le dictionnaire : vérifie-les.',
		);
		expect(annonceFormesAjoutees(4, 'lexique')).toBe(
			'4 formes ajoutées depuis le dictionnaire : vérifie-les.',
		);
	});

	it('depuis les listes du profil : singulier et pluriel', () => {
		expect(annonceFormesAjoutees(1, 'banque')).toBe(
			'Une forme reprise de tes listes : vérifie-la.',
		);
		expect(annonceFormesAjoutees(3, 'banque')).toBe(
			'3 formes reprises de tes listes : vérifie-les.',
		);
	});

	it('aucun champ rempli : rien à annoncer', () => {
		const sources: SourceFormes[] = ['lexique', 'banque'];
		for (const source of sources) {
			expect(annonceFormesAjoutees(0, source)).toBeNull();
			expect(annonceFormesAjoutees(-1, source)).toBeNull();
		}
	});
});

describe('texteFormesAmbigues — critère 5 : la ligne qui dit de remplir à la main', () => {
	it('texte exact, mot entre guillemets, apostrophe droite', () => {
		expect(texteFormesAmbigues('porte')).toBe(
			"Plusieurs mots différents s'écrivent « porte » : remplis toi-même les formes utiles.",
		);
		expect(texteFormesAmbigues('fin')).toBe(
			"Plusieurs mots différents s'écrivent « fin » : remplis toi-même les formes utiles.",
		);
	});
});
