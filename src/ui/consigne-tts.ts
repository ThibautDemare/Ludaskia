/* ============================================================
   Bouton « Écouter la consigne » (#42) — greffe générique.
   Tout runner d'exercice pose un attribut `data-tts="<texte parlé>"` sur son
   élément de consigne/énoncé (via core/tts-text → ttsAttr), puis appelle
   bindConsigneTts(conteneur) après rendu. Ici on injecte le bouton APRÈS la
   consigne et on câble la lecture.

   Règles d'accessibilité (avis « dys » / TDAH) :
   - lecture À LA DEMANDE ; jamais en rafale (cancel() avant chaque relance) ;
   - PAS de voix FR sur l'appareil → aucun bouton (on ne pollue pas l'écran) ;
   - lecture automatique seulement si le profil l'a activée, et seulement la
     PREMIÈRE consigne de l'écran (best-effort : bloquée hors geste sur iOS).

   Le sprint chronométré (#630) passe par la MÊME greffe, avec deux réglages :
   `auto: false` (aucune lecture spontanée sous chrono) et `exclusif: true` (un
   clic pendant la lecture ne relance pas). Il a longtemps été le seul écran
   d'exercice sans accès à l'oral — non par décision, mais par défaut de câblage.

   `bindItemTts` (#203) applique les mêmes règles à un bouton « haut-parleur »
   COMPACT, posé sur le mot-cible et sur chaque option d'un QCM (lecture mot à mot,
   jamais automatique). `bindEcouteMot` (#799) en est le cas « mot à trou » : il lit
   le mot COMPLET sous un nom qui ne le cite pas.
   ============================================================ */
import { dicteeDisponible, dicterConsigne } from './tts';
import { lectureConsigneAuto } from '../core/profiles';
import { icon } from './icon';
import { focaliserChamp } from './anti-suggestion';
import { html } from '../core/html';

const MARQUE = 'ttsDone'; // dataset flag : élément déjà équipé de son bouton

/* `onLecture` encadre la lecture : `true` au démarrage, `false` à la fin (ou à
   l'échec, ou sur coupure). UN seul point de code pose et retire donc à la fois
   l'état visuel « ça parle » du bouton et ce que l'appelant y accroche — le gel du
   compte à rebours du sprint (#630). Deux états tenus en synchro à la main
   finiraient par diverger, et c'est le décompte qui resterait figé. */
function parler(btn: HTMLElement, texte: string, onLecture?: (enCours: boolean) => void): void {
	btn.classList.add('speaking');
	onLecture?.(true);
	dicterConsigne(texte, () => {
		btn.classList.remove('speaking');
		onLecture?.(false);
	});
}

/* ---------- Rendre la main au champ après une écoute (#702) ----------
   Écouter n'est pas une fin : sur tout écran où l'enfant écrit, c'est le préalable à
   écrire. Or un navigateur donne le focus au `<button>` dès l'appui, si bien qu'il fallait
   RECLIQUER dans le champ après chaque écoute — sur la fiche d'exercice, le problème à
   étapes, le sprint, la révision espacée et la dictée. Relevé sur une séance réelle, où
   le geste se répète des dizaines de fois.

   La règle est UNE, et elle ne devine rien : on rend la main à l'élément de SAISIE qui
   avait le focus juste avant le clic. Aucun champ focalisé avant (écran sans saisie,
   consigne écoutée avant la moindre frappe) → rien ne bouge. C'est ce qui permet de la
   poser sur TOUS les boutons sans câblage par appelant, et sans qu'un écran de QCM ou de
   tuiles ait à s'en protéger : ce qu'il faut ne pas faire découle de la règle au lieu
   d'être une exception à tenir à jour. */

/** Un champ où l'enfant tape sa réponse — ni case à cocher, ni bouton, ni champ inerte.
    `password` est dans la liste et ce n'est pas une coquille : les champs de réponse
    NAISSENT ainsi pour couper la barre de suggestions des claviers mobiles, et ne sont
    démasqués qu'ensuite (cf. `ui/anti-suggestion.ts`). */
function estChampDeSaisie(el: Element | null): el is HTMLInputElement | HTMLTextAreaElement {
	if (el instanceof HTMLTextAreaElement) return !el.disabled && !el.readOnly;
	if (!(el instanceof HTMLInputElement)) return false;
	if (el.disabled || el.readOnly) return false;
	return ['text', 'password', 'number', 'search', 'tel'].includes(el.type);
}

/** Fait rendre à un bouton « Écouter » la main au champ qui avait le focus avant le clic. */
export function rendreLaMainApresEcoute(btn: HTMLElement): void {
	let avant: HTMLInputElement | HTMLTextAreaElement | null = null;
	// `pointerdown` et surtout PAS `click` : quand le clic arrive, le bouton a déjà le
	// focus, et `activeElement` ne dit plus d'où l'on venait.
	btn.addEventListener('pointerdown', () => {
		const el = document.activeElement;
		avant = estChampDeSaisie(el) ? el : null;
	});
	btn.addEventListener('click', (e) => {
		// Activation au CLAVIER (`detail` nul sur Entrée ou Espace) : on ne déplace rien.
		// Qui navigue au clavier vient d'atteindre ce bouton et s'attend à y rester, ne
		// serait-ce que pour réécouter ; l'en éjecter serait un changement de contexte non
		// sollicité (WCAG 3.2). C'est aussi ce qui distingue ce retour de main d'un vol de
		// focus : il ne sert que le geste tactile ou souris, qui n'a pas de focus à perdre.
		if (e.detail === 0) return;
		const cible = avant;
		// `focaliserChamp` et non `focus()` : c'est une ENTRÉE de focus sur un champ de réponse,
		// donc l'instant où Firefox Android relit le type du champ (cf. ui/anti-suggestion.ts).
		if (cible?.isConnected) focaliserChamp(cible);
	});
}

/** Nom accessible par défaut : ce que lit un bouton greffé sur une consigne. */
const LIBELLE_DEFAUT = 'Écouter la consigne';

function fabriquerBouton(
	texte: string,
	opts: ConsigneTtsOptions,
	libelle: string = LIBELLE_DEFAUT,
): HTMLButtonElement {
	const btn = document.createElement('button');
	btn.type = 'button';
	btn.className = 'consigne-tts';
	btn.setAttribute('aria-label', libelle);
	btn.title = libelle;
	btn.innerHTML = html`${icon('speaker')}<span class="consigne-tts-lab">Écouter</span>`.balisage;
	btn.addEventListener('click', () => {
		// `exclusif` : un clic pendant que ça parle est SANS EFFET, au lieu de couper
		// pour relancer. Sur un écran chronométré, relancer empilerait un second gel du
		// décompte sur la fin du premier — le temps repartirait au milieu de l'audio.
		if (opts.exclusif && btn.classList.contains('speaking')) return;
		parler(btn, texte, opts.onLecture);
	});
	rendreLaMainApresEcoute(btn);
	return btn;
}

/** Réglages de la greffe. Les valeurs par défaut reproduisent le comportement
 *  d'origine : tout écran qui appelle `bindConsigneTts(root)` sans options est
 *  strictement inchangé. */
export interface ConsigneTtsOptions {
	/** Lire automatiquement la 1re consigne si le profil l'a activé (défaut : oui).
	 *  Le sprint le refuse : il réécrit son écran à CHAQUE question, donc chacune
	 *  serait « la première » et le réglage lirait 20 à 60 énoncés en 5 minutes. */
	auto?: boolean;
	/** Ignorer un clic pendant qu'une lecture joue, au lieu de la relancer. */
	exclusif?: boolean;
	/** Appelé au démarrage (`true`) et à la fin (`false`) de chaque lecture. */
	onLecture?: (enCours: boolean) => void;
}

/** Équipe d'un bouton « Écouter » chaque consigne (`[data-tts]`) du conteneur. */
export function bindConsigneTts(root: ParentNode = document, opts: ConsigneTtsOptions = {}): void {
	if (!dicteeDisponible()) return; // pas de voix → pas de bouton
	let premier: HTMLButtonElement | null = null;
	let premierTexte = '';
	root.querySelectorAll<HTMLElement>('[data-tts]').forEach((el) => {
		if (el.dataset[MARQUE]) return; // idempotent (re-rendu partiel)
		el.dataset[MARQUE] = '1';
		const texte = el.dataset.tts || '';
		if (!texte.trim()) return;
		// `data-tts-label` (#470) : nom accessible SUR MESURE, pour un écran qui greffe
		// DEUX boutons. « Clique sur le mot » en pose un sur la consigne d'action et un
		// sur la phrase entière ; sans ça, un lecteur d'écran annonce deux fois « Écouter
		// la consigne » à la suite, pour deux textes différents (WCAG 2.4.6 et 4.1.2).
		// Attribut plutôt qu'option de `bindConsigneTts` : l'appelant équipe TOUT un
		// conteneur d'un coup, il ne peut pas nommer chaque bouton à ce niveau — c'est
		// l'élément lu qui sait ce qu'il est. Même mécanique que `data-tts-pos`.
		const btn = fabriquerBouton(texte, opts, el.dataset.ttsLabel?.trim() || LIBELLE_DEFAUT);
		// Par défaut le bouton suit la consigne (inline) ; `data-tts-pos="start"`
		// l'ancre EN TÊTE (énoncés longs : il reste rattaché au texte, jamais isolé).
		if (el.dataset.ttsPos === 'start') el.prepend(btn);
		else el.append(btn);
		if (!premier) {
			premier = btn;
			premierTexte = texte;
		}
	});
	// Lecture auto (opt-in profil) : seulement la 1re consigne, best-effort.
	if (premier && opts.auto !== false && lectureConsigneAuto())
		parler(premier, premierTexte, opts.onLecture);
}

/** Cible d'un bouton « haut-parleur » compact (#203). */
export interface ItemTtsCible {
	anchor: Element; // élément d'ancrage du bouton
	texte: string; // mot lu à voix haute
	dans?: boolean; // true : bouton ajouté DANS l'ancre (option) ; sinon JUSTE APRÈS (mot inline)
	// Nom accessible (et `title`) sur mesure. Par défaut « Écouter le mot <texte> » : juste
	// quand le mot est déjà à l'écran (contraires), mais une FUITE quand le texte lu est la
	// réponse — le mot complet d'un mot à trou (#799) s'afficherait au survol et serait
	// annoncé par le lecteur d'écran avant même l'écoute.
	libelle?: string;
}

/** Greffe un bouton « haut-parleur » compact (icône seule) lisant UN mot, sur le
    mot-cible (en gras) et sur CHAQUE option d'un QCM (#203, leçons contraires /
    sens proche). Mêmes règles que la consigne : lecture à la demande, jamais en
    rafale (dicterConsigne coupe la lecture en cours), jamais automatique ; aucun
    bouton si l'appareil n'a pas de voix française. Le clic n'enclenche pas le choix
    sous-jacent (stopPropagation). */
export function bindItemTts(cibles: ItemTtsCible[]): void {
	if (!dicteeDisponible()) return; // pas de voix → pas de bouton
	for (const { anchor, texte, dans, libelle } of cibles) {
		if (!texte.trim()) continue;
		const nom = libelle ?? `Écouter le mot ${texte}`;
		const btn = document.createElement('button');
		btn.type = 'button';
		btn.className = 'item-tts';
		btn.setAttribute('aria-label', nom);
		btn.title = nom;
		btn.innerHTML = icon('speaker').balisage;
		btn.addEventListener('click', (e) => {
			e.preventDefault();
			e.stopPropagation();
			parler(btn, texte);
		});
		// Sans effet sur les écrans d'aujourd'hui (un QCM n'a pas de champ de saisie), mais
		// posé quand même : c'est la MÊME règle pour tous les boutons « Écouter », et le
		// jour où un écran mêlera un mot à écouter et un champ à remplir, elle y sera déjà.
		rendreLaMainApresEcoute(btn);
		if (dans) anchor.append(btn);
		else anchor.insertAdjacentElement('afterend', btn);
	}
}

/** Nom du haut-parleur d'un mot à trou : il ne cite pas le mot, qui est la réponse. */
export const LIBELLE_ECOUTE_MOT = 'Écouter le mot à compléter';

/** Haut-parleur compact du mot COMPLET d'un mot à trou (#799, champ `ecoute` d'un QCM),
    posé DANS l'énoncé. Point d'entrée unique du runner de leçon, de la révision et du
    bilan de parcours, pour que les trois écrans nomment et placent le bouton pareil.
    Mêmes règles que `bindItemTts` (jamais automatique, aucun bouton sans voix
    française) ; sans texte ou sans ancre, ne fait rien. */
export function bindEcouteMot(anchor: Element | null, texte: string | undefined): void {
	if (!anchor || !texte) return;
	bindItemTts([{ anchor, texte, dans: true, libelle: LIBELLE_ECOUTE_MOT }]);
}
