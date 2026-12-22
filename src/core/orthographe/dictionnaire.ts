/* ============================================================
   Mots d'une liste de dictée absents du dictionnaire (#798).
   ------------------------------------------------------------
   L'enfant est corrigé contre la saisie EXACTE du parent : une faute de frappe
   (« ecole », « coeur ») fait compter faux l'enfant qui écrit juste. Le formulaire
   de liste prévient donc le parent, sans rien bloquer, quand un mot n'est pas dans le
   lexique Grammalecte (#662). Ici, la partie pure : quels mots chercher, lesquels
   manquent, et ce qu'on en dit. Le rendu (note sous le champ, annonce) est dans
   `ui/ortho-liste.ts`.
   Ni suggestion de correction, ni tolérance oe ≡ œ, ni graphie proche : refusées par le
   mainteneur le 11/12/2026 (rejet écrit dans docs/architecture/core.md).
   ============================================================ */
import {
	appartenance,
	normaliserForme,
	type Appartenance,
} from '../../data/francais/lexique-lookup';
import { enumererFr } from '../utils';

/** Consultation du dictionnaire, injectable (les tests passent la leur). */
export type Consulter = (mot: string) => Promise<Appartenance>;

/* Ponctuation de bord : tout ce qui n'est ni lettre ni chiffre au début ; à la fin, on garde
   en plus l'apostrophe, pour qu'une élision tapée seule (« l' ») reste ce qu'elle est. */
const BORD_DEBUT = /^[^\p{L}\p{N}]+/u;
const BORD_FIN = /[^\p{L}\p{N}']+$/u;
const LETTRE = /\p{L}/u;
const MAJUSCULE_INITIALE = /^\p{Lu}/u;

/** Les mots d'une saisie à chercher dans le dictionnaire, dans l'ordre, sans doublon.
    - découpe sur les espaces ;
    - retire la ponctuation de bord (« ecole, » → « ecole »), garde apostrophes et traits
      d'union internes ;
    - écarte un jeton sans lettre (nombre, symbole) ;
    - écarte un jeton à majuscule initiale, supposé nom propre (critère 5).
    Chaque mot est rendu sous sa forme cherchée (`normaliserForme` du lexique). */
export function motsAVerifier(saisie: string): string[] {
	const mots = new Set<string>();
	for (const brut of normaliserForme(saisie).split(/\s+/u)) {
		const mot = brut.replace(BORD_DEBUT, '').replace(BORD_FIN, '');
		if (LETTRE.test(mot) && !MAJUSCULE_INITIALE.test(mot)) mots.add(mot);
	}
	return [...mots];
}

/* Le mot est-il connu, tel quel ou recoupé ? `null` : le dictionnaire n'a pas répondu.
   Recoupages, seulement si le mot entier est absent :
   - à la première apostrophe : l'élision et le reste (« l'école ») ;
   - sur les traits d'union : chaque morceau (« dis-moi »).
   Un morceau peut lui-même se recouper (« l'arc-en-ciel » si le lexique ne l'avait pas). */
async function estConnu(mot: string, consulter: Consulter): Promise<boolean | null> {
	const r = await consulter(mot);
	if (r === 'inconnu') return null;
	if (r === 'connu') return true;
	const apostrophe = mot.indexOf("'");
	if (apostrophe > 0 && apostrophe < mot.length - 1) {
		const parties = await Promise.all([
			estConnu(mot.slice(0, apostrophe + 1), consulter),
			estConnu(mot.slice(apostrophe + 1), consulter),
		]);
		if (parties.includes(null)) return null;
		if (parties.every(Boolean)) return true;
	}
	const morceaux = mot.split('-').filter(Boolean);
	if (morceaux.length > 1) {
		const parties = await Promise.all(morceaux.map((m) => estConnu(m, consulter)));
		if (parties.includes(null)) return null;
		if (parties.every(Boolean)) return true;
	}
	return false;
}

/** Les mots d'une saisie que le dictionnaire ne connaît pas, dans l'ordre de
    `motsAVerifier`. Un mot inconnu tel quel est recoupé avant d'être déclaré absent :
    - après une élision (« l'école » : « l' » et « école ») ;
    - sur ses traits d'union (« dis-moi » : « dis » et « moi »).
    Les mots rendus sont sous leur forme cherchée (`normaliserForme` : NFC, apostrophe
    droite).
    `null` si le dictionnaire n'a pas pu répondre pour au moins un mot (`inconnu`, ou une
    consultation qui rejette) : on ne conclut alors rien (critère 12). Ne rejette jamais. */
export async function motsHorsDictionnaire(
	saisie: string,
	consulter: Consulter = appartenance,
): Promise<string[] | null> {
	try {
		const mots = motsAVerifier(saisie);
		const connus = await Promise.all(mots.map((mot) => estConnu(mot, consulter)));
		if (connus.includes(null)) return null;
		return mots.filter((_, i) => !connus[i]);
	} catch {
		return null;
	}
}

const guillemets = (mots: readonly string[]): string[] => mots.map((m) => `« ${m} »`);

/* « n'est pas / ne sont pas dans le dictionnaire » : la même tournure dans la note et dans
   l'annonce, pour qu'un lecteur d'écran n'entende pas deux informations différentes. */
const horsDictionnaire = (n: number): string =>
	`${n > 1 ? 'ne sont pas' : "n'est pas"} dans le dictionnaire`;

/** Texte de la note affichée sous un champ (critère 1) : nomme le ou les mots absents et
    invite à vérifier l'orthographe. Ne dit jamais que le mot est faux : un mot juste peut
    manquer au dictionnaire (mot rare), et le parent peut le garder. `absents` n'est jamais
    vide. */
export function texteNote(absents: readonly string[]): string {
	const garder = absents.length > 1 ? "garde-les s'ils sont justes" : "garde-le s'il est juste";
	return `${enumererFr(guillemets(absents))} ${horsDictionnaire(absents.length)} : vérifie l'orthographe, ou ${garder}.`;
}

/** Texte annoncé aux lecteurs d'écran pour les mots absents d'un geste : une frappe (un
    champ) ou un collage (toutes les lignes collées, en UNE annonce qui compte et nomme les
    mots, critère 10). `null` s'il n'y a rien à dire. */
export function annonceIntrouvables(absents: readonly string[]): string | null {
	if (absents.length === 0) return null;
	if (absents.length === 1) return `« ${absents[0]} » ${horsDictionnaire(1)}`;
	return `${absents.length} mots ${horsDictionnaire(absents.length)} : ${enumererFr(guillemets(absents))}`;
}
