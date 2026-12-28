/* ============================================================
   #757 — témoins de `gardes-complements.ts` (oracle et détecteurs partagés par les
   tests `cm1-757-*.test.ts`).

   Ce fichier tourne AVANT que le code de #757 existe : il n'en importe rien. Il éprouve
   l'oracle sur des entrées FABRIQUÉES ici, avec des attendus recopiés de l'issue (critère
   8 et son commentaire daté), du contrat (exemple « Son lapin Léa caresse. ») et du
   matériau du pédagogue (§4 : les huit phrases modèles de la leçon 3 avec leurs trois
   mauvaises réponses). Chaque détecteur est joué sur un texte qui porte exactement la
   violation annoncée, et sur un témoin qui ne doit PAS être signalé : sans ce dernier, un
   détecteur devenu trop permissif laisserait les vrais textes verts en silence.
   ============================================================ */
import { describe, it, expect } from 'vitest';
import { tokeniser } from '../src/data/francais/grammaire-clic-mot';
import {
	choixAttendus,
	citationsDe,
	deplaceeAttendue,
	ditObjetNeSeDeplacePas,
	ditObjetNonSupprimable,
	familleDe,
	indexCitation,
	MODELES_L3,
	montreDeplacementPuisSuppression,
	motsDeClassement,
	nieAutour,
	ouvreEnA,
	ouvreEnDe,
	ouvreParPreposition,
	positionDe,
	pronomAttendu,
	supprimeeAttendue,
	variantesDeplacee,
	verbesEtatDans,
	type EntreeVue,
	type FonctionVue,
	type GroupeVue,
} from './gardes-complements';

/* ---------- Fabrique d'entrée (témoins seulement) ----------
   Lecture minimale du balisage du contrat (`[S …]`, `[V …]`, `[COD …]`, `[COI …]`,
   `[CC …]`), sans aucune garde : elle sert à poser des entrées que l'on CONNAÎT, pas à
   juger la banque. */
const FONCTIONS: Record<string, FonctionVue> = { COD: 'cod', COI: 'coi', CC: 'cc' };

function fab(
	balisee: string,
	opts: Partial<Pick<EntreeVue, 'sujetNomPropre' | 'genre' | 'nombre' | 'surcharges'>> = {},
): EntreeVue {
	const tokens: string[] = [];
	const sujet: number[] = [];
	const verbe: number[] = [];
	const bruts: { fonction: FonctionVue; texte: string; indices: number[] }[] = [];
	for (const m of balisee.matchAll(/\[(S|V|COD|COI|CC) ([^\]]+)\]|([^[\]\s]+)/gu)) {
		if (m[1] === undefined) {
			tokens.push(...tokeniser(m[3]));
			continue;
		}
		const toks = tokeniser(m[2]);
		const idx = toks.map((_, k) => tokens.length + k);
		tokens.push(...toks);
		if (m[1] === 'S') sujet.push(...idx);
		else if (m[1] === 'V') verbe.push(...idx);
		else bruts.push({ fonction: FONCTIONS[m[1]], texte: m[2], indices: idx });
	}
	const groupes: GroupeVue[] = bruts.map((b) => ({
		...b,
		position: positionDe({ tokens }, b.indices),
	}));
	return { tokens, sujet, verbe, groupes, sujetNomPropre: opts.sujetNomPropre ?? false, ...opts };
}

const groupe = (e: EntreeVue, f: FonctionVue): GroupeVue => {
	const g = e.groupes.find((x) => x.fonction === f);
	expect(g, `aucun groupe ${f}`).toBeDefined();
	return g!;
};

/* ============================================================
   Oracle du critère 8 — déplacer, supprimer.
   ============================================================ */
describe('oracle du critère 8 : la phrase transformée', () => {
	it('exemple du contrat : CC de tête envoyé en fin, objet envoyé en tête sans virgule', () => {
		const e = fab('[CC Chaque soir], [S Léa] [V caresse] [COD son lapin].', {
			sujetNomPropre: true,
		});
		expect(deplaceeAttendue(e, groupe(e, 'cc'))).toBe('Léa caresse son lapin chaque soir.');
		expect(supprimeeAttendue(e, groupe(e, 'cc'))).toBe('Léa caresse son lapin.');
		expect(deplaceeAttendue(e, groupe(e, 'cod'))).toBe('Son lapin Léa caresse.');
		expect(supprimeeAttendue(e, groupe(e, 'cod'))).toBeNull();
	});

	it('exemple du critère 8 : CC final envoyé en tête avec virgule ; objet sans virgule', () => {
		// « manger » n'est pas un verbe de la banque : l'entrée est fabriquée, sans garde.
		const e = fab('[S Le chat] [V mange] [COD sa pâtée] [CC dans la cuisine].');
		expect(deplaceeAttendue(e, groupe(e, 'cc'))).toBe('Dans la cuisine, le chat mange sa pâtée.');
		expect(supprimeeAttendue(e, groupe(e, 'cc'))).toBe('Le chat mange sa pâtée.');
		// Les deux lectures écrites (contrat et commentaire daté), aucune à virgule.
		expect(variantesDeplacee(e, groupe(e, 'cod'))).toEqual([
			'Sa pâtée le chat mange.',
			'Sa pâtée le chat mange dans la cuisine.',
		]);
	});

	it('CC du milieu envoyé en tête, ses deux virgules retirées', () => {
		const e = fab('[S Le chat], [CC sans bruit], [V attrape] [COD la souris].');
		expect(groupe(e, 'cc').position).toBe('milieu');
		expect(deplaceeAttendue(e, groupe(e, 'cc'))).toBe('Sans bruit, le chat attrape la souris.');
		expect(supprimeeAttendue(e, groupe(e, 'cc'))).toBe('Le chat attrape la souris.');
		// CC du milieu : il n'est PAS gardé dans la phrase ratée de l'objet.
		expect(variantesDeplacee(e, groupe(e, 'cod'))).toEqual(['La souris le chat attrape.']);
	});

	it('nom propre : garde sa majuscule en quittant la tête', () => {
		const e = fab('[S Hugo], [CC ce matin], [V répare] [COD son vélo].', { sujetNomPropre: true });
		expect(deplaceeAttendue(e, groupe(e, 'cc'))).toBe('Ce matin, Hugo répare son vélo.');
		expect(supprimeeAttendue(e, groupe(e, 'cc'))).toBe('Hugo répare son vélo.');
	});

	it('majuscule recalculée dans les deux sens (le CC la perd, le sujet la prend)', () => {
		const e = fab('[CC Après le repas], [S les enfants] [V ramassent] [COD les feuilles].');
		expect(deplaceeAttendue(e, groupe(e, 'cc'))).toBe(
			'Les enfants ramassent les feuilles après le repas.',
		);
		expect(supprimeeAttendue(e, groupe(e, 'cc'))).toBe('Les enfants ramassent les feuilles.');
		expect(deplaceeAttendue(e, groupe(e, 'cod'))).toBe('Les feuilles les enfants ramassent.');
	});

	it('objet indirect déplacé : « À son maître le chien obéit. » ; verbe en deux mots', () => {
		const coi = fab('[S Le chien] [V obéit] [COI à son maître].');
		expect(deplaceeAttendue(coi, groupe(coi, 'coi'))).toBe('À son maître le chien obéit.');
		expect(supprimeeAttendue(coi, groupe(coi, 'coi'))).toBeNull();
		const pc = fab('[CC Ce matin], [S Hugo] [V a réparé] [COD son vélo].', {
			sujetNomPropre: true,
		});
		expect(deplaceeAttendue(pc, groupe(pc, 'cc'))).toBe('Hugo a réparé son vélo ce matin.');
		expect(deplaceeAttendue(pc, groupe(pc, 'cod'))).toBe('Son vélo Hugo a réparé.');
	});

	it('une surcharge écrite à la main prime sur la génération', () => {
		const e = fab('[S Le jardinier] [V taille] [COD les rosiers] [CC avec soin].', {
			surcharges: { 'avec soin': { deplacee: 'Avec soin, le jardinier taille ses rosiers.' } },
		});
		expect(deplaceeAttendue(e, groupe(e, 'cc'))).toBe(
			'Avec soin, le jardinier taille ses rosiers.',
		);
		expect(variantesDeplacee(e, groupe(e, 'cc'))).toEqual([
			'Avec soin, le jardinier taille ses rosiers.',
		]);
		// Sans surcharge pour lui, l'objet reste généré.
		expect(deplaceeAttendue(e, groupe(e, 'cod'))).toBe('Les rosiers le jardinier taille.');
	});

	it('positions et famille de fin (critère 9)', () => {
		const e = fab('[CC Chaque soir], [S Léa] [V caresse] [COD son lapin].');
		expect(groupe(e, 'cc').position).toBe('debut');
		expect(groupe(e, 'cod').position).toBe('fin');
		expect(familleDe(e)).toBe('objet');
		expect(familleDe(fab('[S Les enfants] [V dansent] [CC sous la pluie].'))).toBe('cc');
		expect(familleDe(fab('[CC Chaque soir], [S Léa] [V danse].'))).toBeNull();
	});
});

/* ============================================================
   Oracle des critères 12, 13 et 15 — épinglé sur le matériau du pédagogue (§4).
   ============================================================ */
describe('oracle des critères 12, 13 et 15 : les huit modèles du matériau', () => {
	for (const m of MODELES_L3) {
		it(`${m.balisee} → ${m.choix.aucune}`, () => {
			const e = fab(m.balisee, {
				genre: m.genre,
				nombre: m.nombre,
				sujetNomPropre: m.sujetNomPropre,
			});
			expect(Object.fromEntries(choixAttendus(e))).toEqual(m.choix);
		});
	}

	it('les modèles couvrent COD et COI, consonne et voyelle, singulier et pluriel', () => {
		expect(MODELES_L3.length).toBeGreaterThanOrEqual(11);
		const erreurs = new Set(MODELES_L3.flatMap((m) => Object.keys(m.choix)));
		expect([...erreurs].sort()).toEqual(
			['aucune', 'cod-pour-coi', 'genre', 'nombre', 'position', 'sujet'].sort(),
		);
	});

	it('critère 12 (exemple de l’issue) : « Léa regarde Paul » → « Léa le regarde »', () => {
		const e = fab('[S Léa] [V regarde] [COD Paul].', { genre: 'm', nombre: 's' });
		expect(pronomAttendu(e)).toBe('le');
		expect(choixAttendus(e).get('aucune')).toBe('Léa le regarde.');
	});
});

/* ============================================================
   Détecteurs de texte.
   ============================================================ */
describe('détecteurs de texte (critères 7, 8, 16)', () => {
	it('critère 16 : les mots qui classent les circonstanciels sont signalés', () => {
		expect(motsDeClassement('Le complément circonstanciel de lieu.')).toEqual(['lieu']);
		expect(motsDeClassement('Un CCT ou un CCM ?')).toEqual(['cct', 'ccm']);
		expect(motsDeClassement('Complément de temps, de manière.')).toEqual(['temps', 'manière']);
		expect(motsDeClassement('Le lieu')).toEqual(['lieu']);
	});

	it('critère 16 : témoins non signalés (citation, « au lieu de », mot plus long)', () => {
		expect(motsDeClassement('« il » au lieu de « le »')).toEqual([]);
		expect(motsDeClassement("Au lieu d'écrire, dis-le.")).toEqual([]);
		expect(motsDeClassement('Déplace « en même temps » en tête.')).toEqual([]);
		expect(motsDeClassement('Il y a longtemps.')).toEqual([]);
	});

	it('jamais « non supprimable » : la formule est signalée, la preuve honnête ne l’est pas', () => {
		expect(ditObjetNonSupprimable("Le complément d'objet est non supprimable.")).toBe(true);
		expect(ditObjetNonSupprimable('Il ne se supprime pas.')).toBe(true);
		expect(ditObjetNonSupprimable('On ne peut pas le supprimer.')).toBe(true);
		expect(ditObjetNonSupprimable('On peut le supprimer : la phrase tient.')).toBe(false);
		expect(ditObjetNonSupprimable('Supprimer « son lapin » ne prouve rien.')).toBe(false);
	});

	it('une phrase citée se retrouve, même suffixe ou préfixe d’une autre', () => {
		const t = 'On dit « Léa caresse son lapin chaque soir. » puis « Léa caresse son lapin. »';
		expect(indexCitation(t, 'Léa caresse son lapin chaque soir.')).toBe(t.indexOf('Léa'));
		expect(indexCitation(t, 'Léa caresse son lapin.')).toBe(t.lastIndexOf('Léa'));
		// Casse comprise : la phrase supprimée n'est pas « citée » dans la phrase déplacée.
		const u = '« Avec soin, le jardinier taille les rosiers. »';
		expect(indexCitation(u, 'Le jardinier taille les rosiers.')).toBe(-1);
		expect(indexCitation('Sans guillemets : Son lapin Léa caresse', 'Son lapin Léa caresse.')).toBe(
			18,
		);
	});

	it('négation autour d’une citation', () => {
		const ratee = 'On ne dit pas : « Son lapin Léa caresse. »';
		const i = indexCitation(ratee, 'Son lapin Léa caresse.');
		expect(nieAutour(ratee, i, 21)).toBe(true);
		const tient = 'La phrase « Son lapin Léa caresse » tient.';
		expect(nieAutour(tient, indexCitation(tient, 'Son lapin Léa caresse'), 21)).toBe(false);
		expect(nieAutour("« Son lapin Léa caresse » n'est pas une phrase.", 2, 21)).toBe(true);
	});

	it('critère 7 : un déplacement PUIS une suppression, sur des phrases', () => {
		const ordre = [
			'Le chat mange sa pâtée dans la cuisine.',
			'Dans la cuisine, le chat mange sa pâtée.',
			'Le chat mange sa pâtée.',
		];
		expect(montreDeplacementPuisSuppression(ordre)).toBe(true);
		// Suppression montrée AVANT le déplacement : l'ordre du critère n'est pas tenu.
		expect(montreDeplacementPuisSuppression([ordre[0], ordre[2], ordre[1]])).toBe(false);
		// Déplacement seul, ou suppression seule.
		expect(montreDeplacementPuisSuppression([ordre[0], ordre[1]])).toBe(false);
		expect(montreDeplacementPuisSuppression([ordre[0], ordre[2]])).toBe(false);
		// Mots retirés non contigus : ce n'est pas un groupe supprimé.
		expect(
			montreDeplacementPuisSuppression([ordre[0], ordre[1], 'Le chat mange dans la cuisine.']),
		).toBe(true);
		expect(montreDeplacementPuisSuppression([ordre[0], ordre[1], 'Chat mange sa cuisine.'])).toBe(
			false,
		);
		// Des groupes cités seuls ne font pas un exemple.
		expect(montreDeplacementPuisSuppression(['dans la cuisine', 'la cuisine dans', 'la'])).toBe(
			false,
		);
	});

	it('critère 7 : « l’objet ne se déplace pas » est reconnu, pas ses contrefaçons', () => {
		expect(ditObjetNeSeDeplacePas("Le complément d'objet, lui, ne se déplace pas.")).toBe(true);
		expect(
			ditObjetNeSeDeplacePas("Le complément d'objet reste à sa place : il ne bouge pas."),
		).toBe(true);
		expect(ditObjetNeSeDeplacePas("Déplace le complément d'objet.")).toBe(false);
		expect(ditObjetNeSeDeplacePas('Le circonstanciel ne se déplace pas.')).toBe(false);
		expect(ditObjetNeSeDeplacePas("« L'objet ne se déplace pas » est une phrase.")).toBe(false);
	});

	it('citations entre guillemets français, dans l’ordre', () => {
		expect(citationsDe('« un » puis « deux »')).toEqual(['un', 'deux']);
		expect(citationsDe('rien')).toEqual([]);
	});

	it('ouverture d’un groupe : à / de (critère 11), préposition (critère 9)', () => {
		expect(ouvreEnA('Au')).toBe(true);
		expect(ouvreEnA('aux')).toBe(true);
		expect(ouvreEnA('avec')).toBe(false);
		expect(ouvreEnDe("d'un")).toBe(true);
		expect(ouvreEnDe('des')).toBe(true);
		expect(ouvreEnDe('dans')).toBe(false);
		expect(ouvreParPreposition('près')).toBe(true);
		expect(ouvreParPreposition("d'un")).toBe(true);
		expect(ouvreParPreposition('chaque')).toBe(false);
		expect(ouvreParPreposition("l'été")).toBe(false);
		expect(ouvreParPreposition('le')).toBe(false);
	});

	it('critère 17 : une forme de verbe d’état est repérée, un passé composé ne l’est pas', () => {
		expect(verbesEtatDans(tokeniser('Léa caresse le chat qui est roux.'))).toEqual(['être']);
		expect(verbesEtatDans(tokeniser("Tom a l'air content."))).toEqual(["avoir l'air"]);
		expect(verbesEtatDans(tokeniser('Hugo a réparé son vélo.'))).toEqual([]);
	});
});
