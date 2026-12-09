/* ============================================================
   Mode Orthographe — le « comme dans » d'un mot (#793).

   Un mot a UN « comme dans » actuel (`MotOrtho.commeDans`), lu partout : listes,
   révision, envoi d'une dictée. Il a aussi un DÉFAUT, qui survit au vidage de
   l'actuel et que le formulaire des listes repropose :
     - la valeur de la leçon native (ORTHO_PREDEF) qui contient le mot, si elle
       en donne une ;
     - sinon le dernier « comme dans » non vide saisi pour ce mot dans la banque
       du profil (précision datée du 2026-12-09 sur #793 : un mot natif SANS
       valeur native, tel « vers », retombe sur cette règle).
   Seule la banque du profil passé en argument sert de source (critère 14).

   Toutes les correspondances passent par `formeNormalisee` (trim + NFC + casse),
   la clé de déduplication de la banque : « Verre » et « verre » sont un seul mot.
   Logique pure, sans DOM ni stockage.
   ============================================================ */
import { ORTHO_PREDEF } from '../../data/francais/orthographe';
import { formeNormalisee } from './store';
import type { MotOrtho, OrthoState } from './types';

/* Index forme → « comme dans » natif, bâti au premier appel (pas d'effet de bord à l'import).
   La PREMIÈRE leçon déclarée gagne, même sans « comme dans » : c'est l'arbitrage de
   `indexPredef` (lessons.ts) pour le rattachement d'un mot à sa leçon, et le défaut d'un
   mot doit venir de la leçon à laquelle l'appli le rattache. */
let indexNatif: Map<string, string | undefined> | null = null;

function natifs(): Map<string, string | undefined> {
	if (indexNatif) return indexNatif;
	const index = new Map<string, string | undefined>();
	for (const l of ORTHO_PREDEF)
		for (const mi of l.mots) {
			const forme = formeNormalisee(mi.mot);
			if (!index.has(forme)) index.set(forme, mi.commeDans?.trim() ? mi.commeDans : undefined);
		}
	indexNatif = index;
	return index;
}

const nonVide = (s: string | undefined): string | undefined => s?.trim() || undefined;

function motEnBanque(state: OrthoState, mot: string): MotOrtho | undefined {
	const id = state.motIdParForme[formeNormalisee(mot)];
	return id ? state.banque[id] : undefined;
}

/* Dernier « comme dans » non vide saisi pour ce mot : l'actuel s'il est rempli, sinon la
   valeur mise de côté au vidage. Un état antérieur à #793 n'a que l'actuel, ce qui suffit
   (cf. `MotOrtho.dernierCommeDans`). */
function dernierSaisi(m: MotOrtho): string | undefined {
	return nonVide(m.commeDans) ?? nonVide(m.dernierCommeDans);
}

/** « comme dans » de la leçon native (ORTHO_PREDEF) qui contient cette forme, `undefined` si
    aucune ne la contient ou si sa première déclaration n'en donne pas. Correspondance trim +
    NFC + casse ; jamais par préfixe (« ve » ne trouve pas « verre »). */
export function commeDansNatif(mot: string): string | undefined {
	return natifs().get(formeNormalisee(mot));
}

/* LA règle du défaut, écrite ici seulement (#793, retour de relecture) : la valeur native de
   la forme, sinon le dernier « comme dans » saisi pour le mot de banque `m`. Les fonctions
   publiques ne diffèrent que par la façon d'obtenir `m` : retrouvé par la forme tapée
   (formulaire) ou donné tel quel (leçon native). */
function defaut(forme: string, m: MotOrtho | undefined): string | undefined {
	return commeDansNatif(forme) ?? (m ? dernierSaisi(m) : undefined);
}

/** Défaut d'un mot : sa valeur native s'il en a une, sinon le DERNIER « comme dans » non vide
    enregistré pour ce mot dans la banque du profil, sinon `undefined`. */
export function commeDansParDefaut(state: OrthoState, mot: string): string | undefined {
	return defaut(mot, motEnBanque(state, mot));
}

/** Ce que le formulaire propose pour un mot tapé : l'actuel non vide du mot en banque, sinon
    son défaut. L'actuel passe avant la valeur native : c'est le choix du parent (critère 1). */
export function commeDansPropose(state: OrthoState, mot: string): string | undefined {
	const m = motEnBanque(state, mot);
	return nonVide(m?.commeDans) ?? defaut(mot, m);
}

/** « comme dans » DICTÉ par une leçon native (critère 8) : l'actuel s'il est non vide, sinon
    le défaut du mot, calculé sur ce mot même (pas de banque à consulter). La page de relecture
    d'une leçon native affiche la même valeur ; la révision, elle, ne lit que l'actuel (hors
    périmètre de #793). */
export function commeDansLeconNative(mot: MotOrtho): string | undefined {
	return nonVide(mot.commeDans) ?? defaut(mot.mot, mot);
}
