/* ============================================================
   Mode Orthographe — formulaire de création/édition d'une liste.
   Saisie en tableau dynamique : chaque ligne = un champ « mot » + un
   champ « comme dans… » + un panneau dépliable « accords » (facultatif :
   les 4 formes fléchies masc/fém × sing/plur, #109). Une ligne vide est
   toujours présente en bas (elle apparaît dès qu'on remplit la dernière).
   Un copier-coller multi-lignes éclate chaque ligne dans son propre champ.
   Le « comme dans » d'un mot tapé ou collé est proposé d'après la banque du
   profil et les leçons natives (#793, `core/orthographe/comme-dans.ts`), et
   la proposition est annoncée aux lecteurs d'écran dans `#orthoStatut`.
   Un mot absent du dictionnaire (« Mot » ou forme ✍️) reçoit une note sous son champ quand
   le parent quitte le champ (#798, `core/orthographe/dictionnaire.ts`) ; rien n'est bloqué.
   Ouvrir ✍️ remplit les champs vides avec les formes connues du mot, banque du profil
   d'abord, dictionnaire sinon (#794, `core/orthographe/formes-proposees.ts`).
   ============================================================ */
import { ORTHO_CATEGORY_ID } from '../core/catalog';
import {
	loadOrtho,
	saveOrtho,
	createListe,
	updateListe,
	deleteListe,
	getListe,
	motsDeListe,
	supprimerMot,
	formeNormalisee,
} from '../core/orthographe/store';
import { commeDansPropose } from '../core/orthographe/comme-dans';
import {
	motsHorsDictionnaire,
	texteNote,
	annonceIntrouvables,
} from '../core/orthographe/dictionnaire';
import {
	formesProposees,
	champsARemplir,
	annonceFormesAjoutees,
	texteFormesAmbigues,
} from '../core/orthographe/formes-proposees';
import { motsDevenusOrphelins } from '../core/orthographe/banque';
import type { MotInput, FormesAccord, VerbeConfig, OrthoState } from '../core/orthographe/types';
import { lookupConjugaison, type Conjugaison, type VerbTense } from '../data/francais/verbs-lookup';
import { PRONOUNS, displayPronoun } from '../data/francais/conjugaison';
import {
	TEMPS_LABEL,
	libellePronoms,
	libelleVariantes,
	messagePersonnesSansForme,
	personnesSansForme,
} from '../core/orthographe/verbes';
import { goCategorie } from './navigation';
import { dicteeDisponible } from './tts';
import { icon } from './icon';
import { DELAI_ANNONCE } from './annonce';
import { uiAlert, uiConfirm } from './ui-modal';
import { enumererFr } from '../core/utils';
import { html, joindre } from '../core/html';
import {
	brancherPromptListe,
	outilsDicteeFormHTML,
	signalerMotsAbsents,
	type LignesListe,
} from './ortho-liste-dictee';

interface RowData {
	mot: string;
	commeDans: string;
	formes?: FormesAccord;
	verbe?: VerbeConfig; // ligne verbe (#261) : pronoms/temps/complément préréglés
}

/* Ce que le formulaire sait d'une ligne au-delà de ses champs (#793). L'enregistrement relit
   les lignes dans le DOM, où un champ vide ne dit pas s'il l'a toujours été : seul le PARENT
   peut effacer. Un « comme dans » ou des formes qu'il n'a pas touchés ne partent pas, sans
   quoi ajouter à une nouvelle liste un mot déjà réglé effacerait ses réglages. */
interface SuiviLigne {
	/** Repropose le « comme dans » du mot de la ligne, si le mot a changé (frappe, collage), et
	    dit ce que le champ y a gagné ou perdu, pour l'annonce. */
	proposer: () => EffetProposition;
	/** Le parent a modifié le « comme dans » depuis que le formulaire l'a écrit. */
	commeTouche: boolean;
	/** Le parent a modifié au moins un champ de formes ✍️. */
	formesTouchees: boolean;
}

/* Ce qu'une proposition a changé dans le champ « comme dans » d'une ligne (#793) : un exemple
   posé, une proposition retirée, ou rien qui vaille d'être dit. */
type EffetProposition = { quoi: 'posee'; exemple: string } | { quoi: 'retiree' } | null;

/* Texte annoncé pour les effets d'un geste : une frappe (un effet) ou un collage (un par ligne
   créée). Plusieurs exemples posés sont comptés plutôt qu'énumérés ; `null` : rien à dire. */
function texteAnnonce(effets: readonly EffetProposition[]): string | null {
	const exemples = effets.flatMap((e) => (e?.quoi === 'posee' ? [e.exemple] : []));
	if (exemples.length > 1) return `${exemples.length} exemples proposés`;
	if (exemples.length === 1) return `Comme dans proposé : ${exemples[0]}`;
	return effets.some((e) => e?.quoi === 'retiree') ? 'Proposition retirée' : null;
}

/* Suivi d'une ligne (#793) : ce que le formulaire y a proposé, et ce que le parent y a touché.
   `chargee` : ligne lue dans la liste éditée, dont le mot compte comme déjà proposé (son actuel
   reste affiché tel quel tant que le parent ne change pas le mot).
   `commeProposee` : le champ porte un texte que le formulaire y a mis et que le parent n'a pas
   retouché. Ce texte SUIT le mot (critère 11) : « un ver de terre » ne doit pas rester sur la
   ligne devenue « verre ». L'actuel d'une ligne chargée compte comme tel, pour la même raison.
   Le lookup est en mémoire (`state`) : la proposition est synchrone. */
function creerSuiviLigne(
	state: OrthoState,
	champs: { mot: HTMLInputElement; comme: HTMLInputElement; formes: HTMLElement },
	chargee: boolean,
): SuiviLigne {
	const { mot, comme, formes } = champs;
	let commeProposee = comme.value !== '';
	let formeProposee = chargee ? formeNormalisee(mot.value) : '';
	const suivi: SuiviLigne = {
		commeTouche: false,
		formesTouchees: false,
		proposer: () => {
			// Même mot à la normalisation près : rien à reproposer, et un champ que le parent
			// vient de vider pour CE mot doit le rester.
			const forme = formeNormalisee(mot.value);
			if (forme === formeProposee) return null;
			formeProposee = forme;
			// Un texte tapé par le parent n'est jamais remplacé (critère 10).
			if (comme.value.trim() !== '' && !commeProposee) return null;
			const avant = comme.value;
			const etaitProposee = commeProposee;
			const propose = commeDansPropose(state, mot.value) ?? '';
			comme.value = propose;
			commeProposee = propose !== '';
			suivi.commeTouche = false; // le champ est de nouveau celui du formulaire
			if (propose === avant) return null;
			if (propose !== '') return { quoi: 'posee', exemple: propose };
			return etaitProposee ? { quoi: 'retiree' } : null;
		},
	};
	comme.addEventListener('input', () => {
		commeProposee = false;
		suivi.commeTouche = true;
	});
	formes.addEventListener('input', () => {
		suivi.formesTouchees = true;
	});
	return suivi;
}

/* Vérification d'un champ contre le dictionnaire (#798). Rend les mots introuvables
   NOUVELLEMENT constatés, à annoncer ; `null` s'il n'y a rien à dire. */
type VerifierChamp = () => Promise<string[] | null>;

/* Ce que le dictionnaire vérifie sur une ligne : son « Mot » (infinitif compris) et ses quatre
   formes ✍️. Le « comme dans », phrase libre, n'est pas vérifié (hors périmètre #798). */
interface VerifsLigne {
	mot: VerifierChamp;
	formes: VerifierChamp[];
}

let compteurNotes = 0;

/* Note « introuvable dans le dictionnaire » d'un champ (#798), et de quoi la tenir à jour.
   La note est reliée au champ par `aria-describedby` tant qu'elle est visible (critère 9).
   `verifier()` ne refait rien sur une valeur déjà vérifiée (un blur sans changement ne
   réannonce pas) et jette un résultat périmé par une frappe, comme `detect()`. Dictionnaire
   injoignable (critère 12) : pas de note, et la valeur sera revérifiée au prochain blur. */
function noteDictionnaire(
	champ: HTMLInputElement,
	balise: 'p' | 'span',
): { note: HTMLElement; verifier: VerifierChamp } {
	const note = document.createElement(balise);
	note.className = 'ortho-note-dico';
	note.id = `orthoNoteDico${++compteurNotes}`;
	note.hidden = true;
	let verifiee: string | null = null;
	let seq = 0;
	const afficher = (absents: readonly string[]): void => {
		note.textContent = absents.length ? texteNote(absents) : '';
		note.hidden = absents.length === 0;
		if (absents.length) champ.setAttribute('aria-describedby', note.id);
		else champ.removeAttribute('aria-describedby');
	};
	const verifier: VerifierChamp = async () => {
		const valeur = champ.value;
		if (valeur === verifiee) return null;
		const n = ++seq;
		const absents = await motsHorsDictionnaire(valeur);
		// Périmé par une frappe, ou ligne retirée entre-temps : rien à afficher ni à annoncer.
		if (n !== seq || champ.value !== valeur || !champ.isConnected) return null;
		if (absents === null) {
			// La note précédente ne vaut plus pour cette valeur : on l'efface, et on oublie la
			// valeur vérifiée, pour qu'un retour à l'ancienne valeur soit revérifié.
			verifiee = null;
			afficher([]);
			return null;
		}
		verifiee = valeur;
		afficher(absents);
		return absents;
	};
	return { note, verifier };
}

/* Champs ✍️ d'une ligne, par case de `FormesAccord`. */
const CLASSES_FORMES: Record<keyof FormesAccord, string> = {
	mascSing: '.ortho-f-ms',
	femSing: '.ortho-f-fs',
	mascPlur: '.ortho-f-mp',
	femPlur: '.ortho-f-fp',
};
const CLES_FORMES = Object.keys(CLASSES_FORMES) as (keyof FormesAccord)[];

/* Remplissage du panneau ✍️ à son ouverture (#794, `core/orthographe/formes-proposees.ts`).
   Rend la fonction à appeler quand le parent OUVRE le panneau : c'est le seul moment où les
   formes sont cherchées (critère 12).
   Une tentative par mot (`formeNormalisee`) : refermer puis rouvrir sans changer le mot ne
   remplit pas de nouveau ce que le parent a vidé (critère 9). Une ligne chargée qui a déjà
   des formes compte comme tentée pour son mot, pour la même raison. Un dictionnaire
   injoignable (`inconnu`) ne compte pas : la prochaine ouverture réessaie.
   Seuls les champs vides sont remplis (critère 8), et `formesEcrites` les fait compter comme
   touchés : ce que le parent voit à l'enregistrement est écrit (critère 3). */
function creerRemplissageFormes(
	state: OrthoState,
	ligne: { mot: HTMLInputElement; panel: HTMLElement; ambigu: HTMLElement },
	dejaTente: boolean,
	effets: { formesEcrites: () => void; annoncer: (texte: string | null) => void },
): () => Promise<void> {
	const { mot, panel, ambigu } = ligne;
	let tentePour: string | null = dejaTente ? formeNormalisee(mot.value) : null;
	let seq = 0;
	// La ligne « plusieurs mots » parle du mot tapé : elle tombe dès qu'il change.
	mot.addEventListener('input', () => {
		ambigu.hidden = true;
	});
	const champ = (k: keyof FormesAccord) =>
		panel.querySelector(CLASSES_FORMES[k]) as HTMLInputElement;
	return async () => {
		const valeur = mot.value.trim();
		const forme = formeNormalisee(valeur);
		if (!valeur || forme === tentePour) return;
		const n = ++seq;
		const r = await formesProposees(state, valeur);
		// Périmé (nouvelle ouverture, mot changé), panneau refermé ou ligne retirée : rien.
		if (n !== seq || mot.value.trim() !== valeur || panel.hidden || !panel.isConnected) return;
		if (r.statut === 'inconnu') return;
		tentePour = forme;
		if (r.statut === 'ambigu') {
			ambigu.textContent = texteFormesAmbigues(valeur);
			ambigu.hidden = false;
			effets.annoncer(ambigu.textContent);
			return;
		}
		if (r.statut !== 'trouve') return;
		const actuelles: FormesAccord = {};
		for (const k of CLES_FORMES) actuelles[k] = champ(k).value;
		const aEcrire = champsARemplir(actuelles, r.formes);
		const cles = CLES_FORMES.filter((k) => aEcrire[k]);
		for (const k of cles) champ(k).value = aEcrire[k]!;
		if (cles.length) effets.formesEcrites();
		effets.annoncer(annonceFormesAjoutees(cles.length, r.source));
	};
}

/* Pronoms cochés d'office sur une ligne qui passe en mode verbe (#793, critère 9) : « il » et
   « ils », ceux que le parent travaille le plus — il en décochait quatre sur six à chaque
   verbe. Indices de PRONOUNS. Un verbe déjà réglé garde les siens. */
const PRONOMS_PAR_DEFAUT = [2, 5];
/* Pronom coché d'office quand un verbe incomplet n'en laisse aucun de ceux choisis (#797) :
   ceux du défaut d'abord, puis les autres dans l'ordre des puces. */
const ORDRE_REPLI_PRONOMS = [
	...PRONOMS_PAR_DEFAUT,
	...PRONOUNS.map((_, p) => p).filter((p) => !PRONOMS_PAR_DEFAUT.includes(p)),
];

/* Temps proposés pour un verbe (#261). v1 : le présent seul ; la rangée de chips
   est prête à en accueillir d'autres (futur, imparfait…) sans refonte. Les libellés
   viennent de core (TEMPS_LABEL) : ce formulaire et les aperçus de mots décrivent le
   même objet, ils ne doivent pas en donner deux vocabulaires (#441). */
const TEMPS_OPTIONS: { id: VerbTense; label: string }[] = (['present'] as VerbTense[]).map(
	(id) => ({ id, label: TEMPS_LABEL[id] }),
);

/* Aperçu : jusqu'à 2 phrases générées pour les pronoms cochés (forme réelle du lexique). */
function apercuPhrases(conj: Conjugaison, pronoms: number[], complement: string): string {
	const apres = complement.trim() ? ' ' + complement.trim() : '';
	return pronoms
		.slice(0, 2)
		.map((p) => `${displayPronoun(p, conj.formes[p])}${conj.formes[p]}${apres}`)
		.join(' · ');
}

/* Ids uniques du message des pronoms qu'un verbe ne conjugue pas (#797, critère 8), une
   par panneau de verbe du formulaire. */
let compteurPanneauxVerbe = 0;

/* Résumé compact d'un verbe configuré : « manger · je, tu, il · présent ». Même
   vocabulaire de pronoms et de temps que l'aperçu des mots (core/orthographe/verbes),
   seule la mise en forme diffère (ce formulaire sépare en « · », l'aperçu parenthèse). */
function resumeVerbe(infinitif: string, pronoms: number[], temps: VerbTense[]): string {
	const tps = temps.map((t) => TEMPS_LABEL[t]).join(', ');
	return `${infinitif || 'verbe'} · ${libellePronoms(pronoms)} · ${tps}`;
}

/* Mots cités en clair dans la confirmation ; au-delà, on compte (une modale ne doit pas
   devenir une liste à faire défiler). */
const MAX_MOTS_CITES = 8;

/* Après l'enregistrement d'une liste : les mots qu'on vient d'en retirer et que plus
   AUCUNE liste ne référence désormais deviennent invisibles pour l'adulte alors qu'ils
   restent en rotation de révision (#496). On propose donc de les supprimer pour de bon,
   en UNE fois — et non ligne à ligne au moment du retrait, où le formulaire n'est pas
   encore enregistré et où le mot peut encore être remis. Ne rien proposer est un choix
   valable : le corpus de l'année a du sens (l'orthographe est cumulative, avis pédago),
   d'où le libellé de refus explicite. Les mots d'une dictée livrée avec l'appli sont
   écartés par `motsDevenusOrphelins` (les supprimer ne tiendrait pas). */
async function proposerSuppressionOrphelins(candidats: string[]): Promise<void> {
	if (candidats.length === 0) return;
	const orphelins = motsDevenusOrphelins(loadOrtho(), candidats, dicteeDisponible());
	if (orphelins.length === 0) return;
	const noms = orphelins.map((e) => `« ${e.contexte ?? e.mot} »`);
	const reste = noms.length - MAX_MOTS_CITES;
	const liste =
		reste > 0
			? `${noms.slice(0, MAX_MOTS_CITES).join(', ')} et ${reste} autre${reste > 1 ? 's' : ''}`
			: enumererFr(noms);
	const plur = noms.length > 1;
	const ok = await uiConfirm({
		title: plur ? 'Supprimer aussi ces mots ?' : 'Supprimer aussi ce mot ?',
		message: `${liste} ${plur ? 'ne sont' : "n'est"} plus dans aucune liste. Sans suppression, ${plur ? 'ils continueront' : 'il continuera'} de revenir en révision.`,
		confirmLabel: plur ? 'Supprimer ces mots' : 'Supprimer ce mot',
		// « Non, je garde » : invariable, et c'est le libellé de refus employé partout ailleurs
		// dans l'appli (y compris par la suppression de liste, quelques lignes plus bas).
		cancelLabel: 'Non, je garde',
		destructive: true,
		confirmIcon: 'trash',
		emoji: '🗑️',
	});
	if (!ok) return;
	// Relecture au moment d'écrire : la projection ci-dessus a pu être calculée il y a
	// plusieurs secondes (le temps de la modale).
	const st = loadOrtho();
	for (const e of orphelins) supprimerMot(st, e.id);
	saveOrtho(st);
}

/** Rend le formulaire dans `el`. listeId null = création ; sinon édition. */
export function renderOrthoListeForm(el: HTMLElement, listeId: string | null): void {
	const state = loadOrtho();
	const liste = listeId ? getListe(state, listeId) : undefined;
	const editing = !!liste;

	const initialRows: RowData[] = liste
		? [
				...motsDeListe(state, liste).map((mo) => ({
					mot: mo.mot,
					commeDans: mo.commeDans ?? '',
					formes: mo.formes,
				})),
				...(liste.verbes ?? []).map((v) => ({ mot: v.infinitif, commeDans: '', verbe: v })),
			]
		: [];

	el.innerHTML = html`
    <div class="ortho-form">
      <label class="ortho-field">
        <span>Nom de la liste</span>
        <input id="orthoLabel" type="text" placeholder="ex. Mots de la semaine" />
      </label>
      <label class="ortho-field">
        <span>Date du contrôle (facultatif)</span>
        <input id="orthoDate" type="date" />
      </label>
      <div class="ortho-rows-head"><span>Mot ou verbe</span><span>Comme dans… (facultatif)</span><span></span></div>
      <div class="ortho-rows" id="orthoRows"></div>
      <p id="orthoStatut" class="sr-only" role="status"></p>
      <p class="ortho-hint">Astuce : tu peux coller une liste de mots (un par ligne) dans la case « Mot ». Le bouton ✍️ d'une ligne ajoute, en option, le pluriel et le féminin (leçon « Les accords »). Si tu saisis un <b>verbe</b>, l'application te proposera de régler sa conjugaison (pronoms, temps, complément) pour le travailler dans une phrase.</p>
      ${outilsDicteeFormHTML()}
      <div class="ortho-form-actions">
        <button class="btn-primary" id="orthoSave">${icon('check')} Enregistrer</button>
        ${editing ? html`<button class="ortho-del" id="orthoDelete">${icon('trash')} Supprimer la liste</button>` : ''}
      </div>
    </div>`.balisage;

	(el.querySelector('#orthoLabel') as HTMLInputElement).value = liste?.label ?? '';
	(el.querySelector('#orthoDate') as HTMLInputElement).value = liste?.dateControle ?? '';
	const texteEl = el.querySelector('#orthoTexte') as HTMLTextAreaElement;
	texteEl.value = liste?.texte ?? '';
	const rowsEl = el.querySelector('#orthoRows') as HTMLElement;
	const statutEl = el.querySelector('#orthoStatut') as HTMLElement;
	const suivis = new WeakMap<Element, SuiviLigne>();
	const verifs = new WeakMap<Element, VerifsLigne>();

	/* Un champ quitté (#798) : sa note est mise à jour, et des mots introuvables nouvellement
	   constatés sont annoncés dans `#orthoStatut` (critère 9) ; le focus ne bouge pas. */
	async function verifierEtAnnoncer(verifier: VerifierChamp): Promise<void> {
		annoncerTexte(annonceIntrouvables((await verifier()) ?? []));
	}

	/** `chargee` : ligne lue dans la liste éditée. Elle montre l'actuel du mot, sans
	    proposition, tant que le parent ne change pas le mot (#793). */
	function makeRow(data: RowData = { mot: '', commeDans: '' }, chargee = false): HTMLElement {
		const wrap = document.createElement('div');
		wrap.className = 'ortho-row-wrap';

		const row = document.createElement('div');
		row.className = 'ortho-row';

		const inMot = document.createElement('input');
		inMot.className = 'ortho-mot';
		inMot.type = 'text';
		inMot.value = data.mot;
		inMot.setAttribute('aria-label', 'Mot ou verbe');

		const inComme = document.createElement('input');
		inComme.className = 'ortho-comme';
		inComme.type = 'text';
		inComme.value = data.commeDans;
		inComme.placeholder = 'comme dans…';
		inComme.setAttribute('aria-label', 'Comme dans');

		const aFormes = !!(
			data.formes &&
			(data.formes.mascSing || data.formes.femSing || data.formes.mascPlur || data.formes.femPlur)
		);

		const toggle = document.createElement('button');
		toggle.className = 'ortho-formes-toggle' + (aFormes ? ' actif' : '');
		toggle.type = 'button';
		toggle.textContent = '✍️';
		toggle.title = 'Pluriel et féminin (facultatif)';
		toggle.setAttribute('aria-label', 'Ajouter le pluriel et le féminin');
		toggle.setAttribute('aria-expanded', aFormes ? 'true' : 'false');

		const del = document.createElement('button');
		del.className = 'ortho-row-del';
		del.type = 'button';
		del.textContent = '×';
		del.setAttribute('aria-label', 'Supprimer la ligne');

		row.append(inMot, inComme, toggle, del);
		const dicoMot = noteDictionnaire(inMot, 'p');

		// Panneau « accords » : 4 formes fléchies facultatives.
		const panel = document.createElement('div');
		panel.className = 'ortho-formes';
		panel.hidden = !aFormes;
		const verifsFormes: VerifierChamp[] = [];
		const mkForme = (cls: string, label: string, ph: string, val?: string) => {
			const f = document.createElement('label');
			f.className = 'ortho-forme';
			f.innerHTML = html`<span>${label}</span>`.balisage;
			const inp = document.createElement('input');
			inp.className = cls;
			inp.type = 'text';
			inp.value = val ?? '';
			inp.placeholder = ph;
			inp.setAttribute('aria-label', label);
			// Dans un <label>, une note en <span> : un <p> n'y est pas permis.
			const dico = noteDictionnaire(inp, 'span');
			inp.addEventListener('blur', () => void verifierEtAnnoncer(dico.verifier));
			verifsFormes.push(dico.verifier);
			f.append(inp, dico.note);
			return f;
		};
		// Mot à plusieurs entrées (#794, critère 5) : rien n'est rempli, cette ligne le dit.
		const ambigu = document.createElement('p');
		ambigu.className = 'ortho-hint ortho-formes-ambigu';
		ambigu.hidden = true;
		panel.append(
			ambigu,
			mkForme('ortho-f-ms', 'Masculin singulier', 'grand', data.formes?.mascSing),
			mkForme('ortho-f-fs', 'Féminin singulier', 'grande', data.formes?.femSing),
			mkForme('ortho-f-mp', 'Masculin pluriel', 'grands', data.formes?.mascPlur),
			mkForme('ortho-f-fp', 'Féminin pluriel', 'grandes', data.formes?.femPlur),
		);

		// « comme dans » proposé et champs touchés (#793).
		const suivi = creerSuiviLigne(state, { mot: inMot, comme: inComme, formes: panel }, chargee);
		suivis.set(wrap, suivi);
		verifs.set(wrap, { mot: dicoMot.verifier, formes: verifsFormes });
		const remplirFormes = creerRemplissageFormes(state, { mot: inMot, panel, ambigu }, aFormes, {
			formesEcrites: () => {
				suivi.formesTouchees = true;
			},
			annoncer: (texte) => annoncerTexte(texte),
		});

		// ----- Verbe (#261) : détection + panneau de paramétrage -----
		let mode: 'mot' | 'verbe' = data.verbe ? 'verbe' : 'mot';
		let conjPresent: Conjugaison | null = null;

		// Barre « ce mot est un verbe ? » (mode mot, non bloquante).
		const suggest = document.createElement('button');
		suggest.type = 'button';
		suggest.className = 'ortho-verbe-suggest';
		suggest.hidden = true;

		// Barre-résumé repliable (mode verbe) : « manger · je, tu, il · présent ».
		const resumeBtn = document.createElement('button');
		resumeBtn.type = 'button';
		resumeBtn.className = 'ortho-verbe-resume';
		resumeBtn.hidden = true;
		resumeBtn.setAttribute('aria-expanded', 'false');

		const pronomsSel = new Set<number>(data.verbe ? data.verbe.pronoms : PRONOMS_PAR_DEFAUT);
		const tempsSel = new Set<VerbTense>(data.verbe ? data.verbe.temps : ['present']);
		const idMessage = `orthoVerbeIncomplet${++compteurPanneauxVerbe}`;
		const verbePanel = document.createElement('div');
		verbePanel.className = 'ortho-verbe';
		verbePanel.hidden = true;
		verbePanel.innerHTML = html`
      <div class="ortho-verbe-grp">
        <span class="ortho-verbe-grp-label">Pronoms à entraîner</span>
        <div class="ortho-chips" role="group" aria-label="Pronoms à entraîner">
          ${joindre(
						PRONOUNS.map(
							(lbl, i) =>
								html`<button type="button" class="ortho-chip ortho-chip-pronom${pronomsSel.has(i) ? ' actif' : ''}" data-p="${i}" aria-pressed="${String(pronomsSel.has(i))}">${lbl}</button>`,
						),
					)}
        </div>
        <p class="ortho-hint ortho-verbe-incomplet" id="${idMessage}"></p>
      </div>
      <div class="ortho-verbe-grp">
        <span class="ortho-verbe-grp-label">Temps</span>
        <div class="ortho-chips" role="group" aria-label="Temps">
          ${joindre(
						TEMPS_OPTIONS.map(
							(t) =>
								html`<button type="button" class="ortho-chip ortho-chip-temps${tempsSel.has(t.id) ? ' actif' : ''}" data-t="${t.id}" aria-pressed="${String(tempsSel.has(t.id))}">${t.label}</button>`,
						),
					)}
        </div>
      </div>
      <label class="ortho-verbe-comp">
        <span>Complément (facultatif)</span>
        <input class="ortho-complement" type="text" placeholder="une pomme" aria-label="Complément du verbe" />
      </label>
      <p class="ortho-hint ortho-verbe-aide">Choisis un complément qui marche avec tous les pronoms : « une pomme », « à la balle »… (évite « ma… », « notre… »). Tu peux le laisser vide.</p>
      <p class="ortho-verbe-apercu" aria-live="polite"></p>
      <button type="button" class="ortho-verbe-notverb">Ce n'est pas un verbe</button>`.balisage;
		(verbePanel.querySelector('.ortho-complement') as HTMLInputElement).value =
			data.verbe?.complement ?? '';

		const apercuEl = verbePanel.querySelector('.ortho-verbe-apercu') as HTMLElement;
		const messageEl = verbePanel.querySelector('.ortho-verbe-incomplet') as HTMLElement;
		const complementInput = verbePanel.querySelector('.ortho-complement') as HTMLInputElement;
		const selPronoms = (): number[] =>
			[...verbePanel.querySelectorAll<HTMLElement>('.ortho-chip-pronom.actif')].map((b) =>
				Number(b.dataset.p),
			);
		const selTemps = (): VerbTense[] =>
			[...verbePanel.querySelectorAll<HTMLElement>('.ortho-chip-temps.actif')].map(
				(b) => b.dataset.t as VerbTense,
			);

		function refreshApercu(): void {
			const pr = selPronoms();
			apercuEl.textContent =
				conjPresent && pr.length ? apercuPhrases(conjPresent, pr, complementInput.value) : '';
			// Autres formes justes des pronoms cochés (#797, critère 7) : le parent sait d'avance
			// que « il étiquète » sera compté juste à côté de « il étiquette ».
			const autres = conjPresent ? libelleVariantes(conjPresent, pr) : '';
			if (autres) {
				const ligne = document.createElement('span');
				ligne.className = 'ortho-verbe-variantes';
				ligne.textContent = `L'enfant peut aussi écrire : ${autres}`;
				apercuEl.append(ligne);
			}
		}
		/* Pronoms sans forme dans le lexique (« je » avec « falloir », #797 critère 8) : grisés,
		   décochés, reliés au message. Si plus aucun pronom coché ne reste, on coche le premier
		   disponible (« il » d'abord) : la ligne garde toujours au moins un pronom.
		   Le message n'est PAS une région live : il passe de masqué à visible avec son texte,
		   ce que NVDA et VoiceOver taisent souvent. Il est lu par `aria-describedby` quand le
		   focus arrive sur un pronom grisé, et l'aperçu (région live) annonce déjà le verbe. */
		function sansFormeCourant(): Set<number> {
			return new Set(conjPresent ? personnesSansForme(conjPresent.formes) : []);
		}
		const cocher = (chip: HTMLElement | undefined, actif: boolean): void => {
			chip?.classList.toggle('actif', actif);
			chip?.setAttribute('aria-pressed', String(actif));
		};
		/* `pronomsSel` garde le CHOIX du parent, pronoms grisés compris : celui qu'un verbe
		   incomplet a décoché revient quand le parent passe à un verbe qui le conjugue
		   (« falloir » puis « manger » rend « ils »). Les puces ne font que le refléter. */
		function appliquerPersonnes(): void {
			const sansForme = sansFormeCourant();
			const chips = [...verbePanel.querySelectorAll<HTMLElement>('.ortho-chip-pronom')];
			for (const chip of chips) {
				const p = Number(chip.dataset.p);
				if (sansForme.has(p)) {
					chip.setAttribute('aria-disabled', 'true');
					chip.setAttribute('aria-describedby', idMessage);
				} else {
					chip.removeAttribute('aria-disabled');
					chip.removeAttribute('aria-describedby');
				}
				cocher(chip, pronomsSel.has(p) && !sansForme.has(p));
			}
			if (conjPresent && !chips.some((c) => c.classList.contains('actif'))) {
				const premier = ORDRE_REPLI_PRONOMS.find((p) => !sansForme.has(p));
				cocher(
					chips.find((c) => Number(c.dataset.p) === premier),
					true,
				);
			}
			messageEl.textContent = messagePersonnesSansForme(inMot.value, [...sansForme]);
		}
		/* Après un clic du parent : les puces disponibles disent son choix, et les pronoms
		   grisés qu'il avait voulus restent voulus. */
		function memoriserPronoms(): void {
			const sansForme = sansFormeCourant();
			for (const p of [...pronomsSel]) if (!sansForme.has(p)) pronomsSel.delete(p);
			for (const p of selPronoms()) pronomsSel.add(p);
		}
		function refreshResume(): void {
			resumeBtn.textContent = '✏️ ' + resumeVerbe(inMot.value.trim(), selPronoms(), selTemps());
		}

		function switchToVerbe(expand: boolean): void {
			mode = 'verbe';
			wrap.classList.add('is-verbe');
			suggest.hidden = true;
			panel.hidden = true; // ferme le panneau accords (exclusif)
			resumeBtn.hidden = false;
			verbePanel.hidden = !expand;
			resumeBtn.setAttribute('aria-expanded', verbePanel.hidden ? 'false' : 'true');
			refreshResume();
			if (conjPresent) refreshApercu();
			else void detect();
			// Pas d'ensureTrailingBlank ici : basculer en verbe ne change pas le mot, et à
			// l'édition d'une liste la ligne n'est pas encore attachée à #orthoRows, et l'appel
			// insérait alors une ligne vide AVANT chaque verbe, recréée à chaque ouverture.
			// Le bouton de suggestion qui avait le focus vient d'être masqué : on déplace
			// le focus dans le panneau (sinon il retombe sur <body>). Jamais à l'init
			// (édition d'une liste : expand=false), pour ne pas voler le focus au chargement.
			if (expand) verbePanel.querySelector<HTMLElement>('.ortho-chip')?.focus();
		}
		function switchToMot(): void {
			mode = 'mot';
			wrap.classList.remove('is-verbe');
			resumeBtn.hidden = true;
			verbePanel.hidden = true;
			if (conjPresent) showSuggest(); // toujours un verbe → on reproposse
			inMot.focus(); // « Ce n'est pas un verbe » masque le panneau : on rend le focus au champ
		}
		function showSuggest(): void {
			const v = inMot.value.trim();
			suggest.innerHTML =
				html`${icon('lightbulb')} « ${v} » est un verbe — Régler la conjugaison`.balisage;
			suggest.hidden = false;
		}

		let detectTimer: number | undefined;
		let detectSeq = 0;
		async function detect(): Promise<void> {
			const v = inMot.value.trim();
			const seq = ++detectSeq;
			if (!v) {
				conjPresent = null;
				appliquerPersonnes();
				suggest.hidden = true;
				return;
			}
			const conj = await lookupConjugaison(v, 'present');
			// Jeton de séquence : une détection plus récente (frappe rapide, input+blur)
			// a pris la main → on abandonne ce résultat périmé.
			if (seq !== detectSeq || inMot.value.trim() !== v) return;
			conjPresent = conj;
			appliquerPersonnes();
			if (mode === 'verbe') {
				refreshApercu();
				refreshResume();
			} else if (conj) showSuggest();
			else suggest.hidden = true;
		}
		const scheduleDetect = (): void => {
			window.clearTimeout(detectTimer);
			detectTimer = window.setTimeout(() => void detect(), 450);
		};

		inMot.addEventListener('input', () => {
			annoncer([suivi.proposer()]);
			ensureTrailingBlank();
			if (mode === 'mot') suggest.hidden = true;
			else refreshResume();
			scheduleDetect();
		});
		inMot.addEventListener('blur', () => void detect());
		inMot.addEventListener('blur', () => void verifierEtAnnoncer(dicoMot.verifier));
		inMot.addEventListener('paste', onPasteMot);
		toggle.addEventListener('click', () => {
			panel.hidden = !panel.hidden;
			toggle.setAttribute('aria-expanded', panel.hidden ? 'false' : 'true');
			if (!panel.hidden && mode === 'mot') void remplirFormes(); // #794 : à l'ouverture seule
		});
		del.addEventListener('click', () => {
			wrap.remove();
			ensureTrailingBlank();
		});
		suggest.addEventListener('click', () => switchToVerbe(true));
		resumeBtn.addEventListener('click', () => {
			verbePanel.hidden = !verbePanel.hidden;
			resumeBtn.setAttribute('aria-expanded', verbePanel.hidden ? 'false' : 'true');
		});
		verbePanel.addEventListener('click', (e) => {
			const target = e.target as HTMLElement;
			if (target.closest('.ortho-verbe-notverb')) {
				switchToMot();
				return;
			}
			const chip = target.closest('.ortho-chip') as HTMLElement | null;
			if (!chip || chip.getAttribute('aria-disabled') === 'true') return; // pronom sans forme
			const grp = chip.classList.contains('ortho-chip-pronom')
				? '.ortho-chip-pronom'
				: '.ortho-chip-temps';
			const actifs = verbePanel.querySelectorAll(grp + '.actif');
			if (chip.classList.contains('actif') && actifs.length <= 1) return; // garde-fou : au moins 1
			chip.classList.toggle('actif');
			chip.setAttribute('aria-pressed', chip.classList.contains('actif') ? 'true' : 'false');
			if (grp === '.ortho-chip-pronom') memoriserPronoms();
			refreshApercu();
			refreshResume();
		});
		complementInput.addEventListener('input', refreshApercu);

		wrap.append(row, dicoMot.note, suggest, resumeBtn, panel, verbePanel);
		if (mode === 'verbe') switchToVerbe(false); // édition d'un verbe : replié, résumé affiché
		return wrap;
	}

	/* Annonce aux lecteurs d'écran ce qu'un geste a proposé (#793, WCAG 4.1.3). Le focus reste
	   où il est ; le champ « comme dans » ne porte pas d'`aria-live`, seule `#orthoStatut` parle.
	   Région vidée tout de suite puis remplie après la temporisation : une frappe qui suit annule
	   l'annonce en vol (seul le mot fini est dit, pas « ver » puis « verr »), et un même texte
	   redit (« Proposition retirée » deux fois) est relu. Le délai est la constante partagée
	   `DELAI_ANNONCE` : c'est le cas « résumé recalculé à chaque lettre » qu'elle couvre déjà. */
	let minuteurAnnonce: number | undefined;
	function annoncer(effets: readonly EffetProposition[]): void {
		annoncerTexte(texteAnnonce(effets));
	}
	function annoncerTexte(texte: string | null): void {
		if (texte === null) return;
		window.clearTimeout(minuteurAnnonce);
		statutEl.textContent = '';
		minuteurAnnonce = window.setTimeout(() => {
			if (statutEl.isConnected) statutEl.textContent = texte;
		}, DELAI_ANNONCE);
	}

	// Garantit qu'une (et une seule) ligne vide est présente en bas.
	function ensureTrailingBlank(): void {
		const rows = [...rowsEl.querySelectorAll('.ortho-row-wrap')];
		const last = rows[rows.length - 1] as HTMLElement | undefined;
		const lastMot = last ? (last.querySelector('.ortho-mot') as HTMLInputElement).value.trim() : '';
		if (!last || lastMot !== '') rowsEl.appendChild(makeRow());
	}

	// Collage multi-lignes : une ligne de texte → un champ « mot ».
	function onPasteMot(e: ClipboardEvent): void {
		const text = e.clipboardData?.getData('text') ?? '';
		if (!/[\r\n]/.test(text)) return; // collage simple → comportement par défaut
		e.preventDefault();
		const lignes = text
			.split(/\r?\n/)
			.map((s) => s.trim())
			.filter((s) => s !== '');
		if (!lignes.length) return;
		const target = e.target as HTMLInputElement;
		const wrap = target.closest('.ortho-row-wrap') as HTMLElement;
		target.value = lignes[0];
		// Une valeur posée par script ne lève pas d'`input` : on propose à la main, pour la
		// ligne collée comme pour chaque ligne créée (critère 4), et on annonce le tout en une
		// fois (« 3 exemples proposés ») plutôt que ligne à ligne.
		const effets = [suivis.get(wrap)?.proposer() ?? null];
		const collees: Element[] = [wrap];
		let after: Element = wrap;
		for (const mot of lignes.slice(1)) {
			const r = makeRow({ mot, commeDans: '' });
			after.after(r);
			after = r;
			collees.push(r);
			effets.push(suivis.get(r)?.proposer() ?? null);
		}
		ensureTrailingBlank();
		// Une seule annonce pour tout le collage (#798, critère 10) : les exemples proposés, puis
		// les mots introuvables, comptés et nommés, une fois le dictionnaire consulté.
		const texteComme = texteAnnonce(effets);
		void Promise.all(collees.map((l) => verifs.get(l)?.mot() ?? null)).then((resultats) => {
			const absents = [...new Set(resultats.flatMap((r) => r ?? []))];
			const textes = [texteComme, annonceIntrouvables(absents)].filter((t) => t !== null);
			annoncerTexte(textes.length ? textes.join('. ') : null);
		});
	}

	for (const data of initialRows) {
		const r = makeRow(data, true);
		rowsEl.appendChild(r);
		// Liste rouverte (#798, critère 8) : ses mots introuvables portent leur note d'emblée,
		// SANS annonce. Une nouvelle liste n'a pas de ligne ici : rien n'est chargé (critère 11).
		const v = verifs.get(r);
		if (v) for (const verifier of [v.mot, ...v.formes]) void verifier();
	}
	ensureTrailingBlank();

	/* Les lignes du formulaire, telles qu'elles sont À L'INSTANT : lues par l'enregistrement et
	   par le panneau du prompt (#719), qui décrit la liste en cours de saisie, pas celle qui a
	   été enregistrée la dernière fois.
	   Deux lectures d'un même écran (#793 × #719). Par défaut, CE QUE L'ÉCRAN MONTRE : le prompt
	   et le bilan des mots absents veulent les formes affichées, même chargées et jamais
	   retouchées. Avec `pourEcrire`, ce qu'il faut ÉCRIRE en banque : un champ que le parent n'a
	   pas touché ne part pas, sinon on effacerait le réglage d'un mot déjà configuré. */
	function lireLignes(pourEcrire = false): LignesListe {
		const val = (row: Element, cls: string) =>
			(row.querySelector(cls) as HTMLInputElement | null)?.value.trim() ?? '';
		// Deux passes sur les lignes : mots classiques d'un côté, verbes de l'autre (#261).
		const mots: MotInput[] = [];
		const verbes: VerbeConfig[] = [];
		for (const row of [...rowsEl.querySelectorAll('.ortho-row-wrap')]) {
			const motVal = val(row, '.ortho-mot');
			if (!motVal) continue;
			if (row.classList.contains('is-verbe')) {
				const pronoms = [...row.querySelectorAll<HTMLElement>('.ortho-chip-pronom.actif')].map(
					(b) => Number(b.dataset.p),
				);
				const temps = [...row.querySelectorAll<HTMLElement>('.ortho-chip-temps.actif')].map(
					(b) => b.dataset.t as VerbTense,
				);
				verbes.push({
					kind: 'verbe',
					infinitif: motVal,
					pronoms,
					temps,
					complement: val(row, '.ortho-complement') || undefined,
				});
				continue;
			}
			const suivi = suivis.get(row);
			const formes: FormesAccord = {
				mascSing: val(row, '.ortho-f-ms') || undefined,
				femSing: val(row, '.ortho-f-fs') || undefined,
				mascPlur: val(row, '.ortho-f-mp') || undefined,
				femPlur: val(row, '.ortho-f-fp') || undefined,
			};
			// À l'écriture, toutes vides, elles effacent les formes du mot (critère 7) : seulement
			// si le parent en a modifié une, sinon on effacerait celles d'un mot qu'on ajoute.
			const avecFormes = pourEcrire ? !!suivi?.formesTouchees : Object.values(formes).some(Boolean);
			mots.push({
				mot: motVal,
				// Vide : `''` efface l'actuel du mot si le PARENT a vidé le champ (critère 6) ;
				// resté vide sans qu'il y touche, il ne dit rien (critère 16).
				commeDans: val(row, '.ortho-comme') || (pourEcrire && suivi?.commeTouche ? '' : undefined),
				formes: avecFormes ? formes : undefined,
			});
		}
		return { mots, verbes };
	}

	brancherPromptListe(el, () => lireLignes()); // repli du prompt (#719, lot B)

	el.querySelector('#orthoSave')!.addEventListener('click', async () => {
		const label =
			(el.querySelector('#orthoLabel') as HTMLInputElement).value.trim() || 'Liste de mots';
		const date = (el.querySelector('#orthoDate') as HTMLInputElement).value || undefined;
		const lignes = lireLignes();
		const { mots, verbes } = lireLignes(true);
		const texte = texteEl.value;
		if (!mots.length && !verbes.length) {
			await uiAlert({ title: 'Écris au moins un mot ou un verbe.', emoji: '✏️' });
			return;
		}
		const st = loadOrtho();
		if (editing && listeId) {
			// Mots référencés AVANT la mise à jour : ceux qu'on vient de retirer du formulaire
			// n'appartiendront peut-être plus à aucune liste, et resteraient alors en révision
			// à l'insu de l'adulte (#496) — on lui propose de s'en débarrasser pour de bon.
			const avant = [...(getListe(st, listeId)?.motIds ?? [])];
			updateListe(st, listeId, label, mots, date, verbes, texte);
			saveOrtho(st);
			await signalerMotsAbsents(texte, lignes);
			await proposerSuppressionOrphelins(avant);
		} else {
			createListe(st, label, mots, date, verbes, texte);
			saveOrtho(st);
			await signalerMotsAbsents(texte, lignes);
		}
		goCategorie(ORTHO_CATEGORY_ID);
	});

	if (editing && listeId) {
		el.querySelector('#orthoDelete')!.addEventListener('click', async () => {
			const ok = await uiConfirm({
				title: 'Supprimer cette liste ?',
				message: 'Les mots resteront dans la banque.',
				confirmLabel: 'Supprimer',
				cancelLabel: 'Non, je garde',
				destructive: true,
				confirmIcon: 'trash',
				emoji: '🗑️',
			});
			if (!ok) return;
			const st = loadOrtho();
			deleteListe(st, listeId);
			saveOrtho(st);
			goCategorie(ORTHO_CATEGORY_ID);
		});
	}
}
