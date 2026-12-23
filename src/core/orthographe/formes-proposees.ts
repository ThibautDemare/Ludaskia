/* ============================================================
   Mode Orthographe — formes proposées pour le panneau ✍️ d'une ligne (#794).

   Quand le parent ouvre ✍️, le formulaire remplit les champs vides avec les formes
   masculin/féminin × singulier/pluriel du mot. Deux sources, dans cet ordre :
     1. la banque du profil : le mot y a déjà des formes (saisies ou remplies dans une
        autre liste). Elles passent avant le dictionnaire, et une case laissée vide par le
        parent n'y est PAS complétée : il l'a voulue vide ;
     2. le lexique Grammalecte (#662, `formesNomAdj`).
   N'importe quelle forme du mot suffit (critère 2) : « belles » trouve beau, belle, beaux,
   belles, dans la banque comme dans le lexique.

   Un mot qui appartient à plusieurs tableaux aux formes différentes (« fin », « porte »)
   est `ambigu` : rien n'est rempli (critère 5). Le lexique ne distingue pas les sens d'une
   entrée épicène unique (« livre », « rose ») : elle est remplie, le parent efface.

   Logique pure : ni DOM ni stockage. Le lexique est injectable (`consulter`) pour les tests.
   ============================================================ */
import { formesNomAdj, type ResultatFormes } from '../../data/francais/lexique-lookup';
import { formeNormalisee } from './store';
import type { FormesAccord, MotOrtho, OrthoState } from './types';

export type SourceFormes = 'banque' | 'lexique';

/** Réponse à « quelles formes proposer pour ce mot ? ». `inconnu` : le lexique n'a pas pu
    être consulté ; ce n'est jamais une absence, et le formulaire réessaiera. */
export type FormesProposees =
	| { statut: 'trouve'; source: SourceFormes; formes: FormesAccord }
	| { statut: 'ambigu' }
	| { statut: 'aucune' }
	| { statut: 'inconnu' };

export type ConsulterFormes = (mot: string) => Promise<ResultatFormes>;

const CLES = ['mascSing', 'femSing', 'mascPlur', 'femPlur'] as const;

/* Les formes non vides d'un jeu, et elles seules. `null` s'il n'en a aucune. */
function nonVides(f: FormesAccord | undefined): FormesAccord | null {
	if (!f) return null;
	const out: FormesAccord = {};
	for (const k of CLES) if (f[k]?.trim()) out[k] = f[k];
	return Object.keys(out).length ? out : null;
}

const memesFormes = (a: FormesAccord, b: FormesAccord): boolean =>
	CLES.every((k) => formeNormalisee(a[k] ?? '') === formeNormalisee(b[k] ?? ''));

/* Les formes que la banque du profil connaît pour ce mot : celles de son entrée, sinon
   celles de l'entrée dont il est une forme, si toutes celles qui le contiennent concordent.
   Plusieurs jeux différents (deux mots du profil partagent une forme) : la banque ne sait
   pas trancher, le lexique prend la main. */
function formesDeBanque(state: OrthoState, mot: string): FormesAccord | null {
	const forme = formeNormalisee(mot);
	const id = state.motIdParForme[forme];
	const propre = nonVides(id ? state.banque[id]?.formes : undefined);
	if (propre) return propre;
	const candidats = Object.values(state.banque)
		.map((m: MotOrtho) => nonVides(m.formes))
		.filter(
			(f): f is FormesAccord => !!f && CLES.some((k) => formeNormalisee(f[k] ?? '') === forme),
		);
	if (!candidats.length) return null;
	return candidats.every((f) => memesFormes(f, candidats[0])) ? candidats[0] : null;
}

/** Formes à proposer pour `mot` : banque du profil d'abord, lexique sinon. Ne rejette
    jamais : un lexique injoignable rend `inconnu`. */
export async function formesProposees(
	state: OrthoState,
	mot: string,
	consulter: ConsulterFormes = formesNomAdj,
): Promise<FormesProposees> {
	if (!mot.trim()) return { statut: 'aucune' };
	const banque = formesDeBanque(state, mot);
	if (banque) return { statut: 'trouve', source: 'banque', formes: banque };
	let r: ResultatFormes;
	try {
		r = await consulter(mot);
	} catch {
		return { statut: 'inconnu' };
	}
	if (r.statut !== 'trouve') return { statut: r.statut };
	// La plus fréquente de chaque case (« beau » avant « bel ») ; une case vide reste absente.
	const formes = nonVides({
		mascSing: r.formes.ms[0],
		femSing: r.formes.fs[0],
		mascPlur: r.formes.mp[0],
		femPlur: r.formes.fp[0],
	});
	return formes ? { statut: 'trouve', source: 'lexique', formes } : { statut: 'aucune' };
}

/** Ce qu'il faut écrire dans le panneau : les formes proposées des seules cases VIDES. Une
    case remplie, par le parent ou plus tôt, n'est jamais remplacée (critère 8). */
export function champsARemplir(actuelles: FormesAccord, proposees: FormesAccord): FormesAccord {
	const out: FormesAccord = {};
	for (const k of CLES) if (!actuelles[k]?.trim() && proposees[k]?.trim()) out[k] = proposees[k];
	return out;
}

/** Annonce aux lecteurs d'écran après un remplissage : le parent ne voit pas les champs
    changer, d'où l'invitation à vérifier. « Une » en lettres : une voix lirait « un forme ».
    `null` : rien n'a été rempli. */
export function annonceFormesAjoutees(n: number, source: SourceFormes): string | null {
	if (n <= 0) return null;
	const [un, plusieurs] =
		source === 'banque'
			? ['Une forme reprise de tes listes', `${n} formes reprises de tes listes`]
			: ['Une forme ajoutée depuis le dictionnaire', `${n} formes ajoutées depuis le dictionnaire`];
	return n === 1 ? `${un} : vérifie-la.` : `${plusieurs} : vérifie-les.`;
}

/** Ligne du panneau, et son annonce, pour un mot ambigu (critère 5). */
export function texteFormesAmbigues(mot: string): string {
	return `Plusieurs mots différents s'écrivent « ${mot} » : remplis toi-même les formes utiles.`;
}
