/* ============================================================
   Espace encadrant (#821) — LEÇONS NON PROPOSÉES.
   ------------------------------------------------------------
   L'adulte écarte une leçon de tout ce que l'appli propose d'elle-même au profil consulté,
   puis la rétablit. Deux portes, un seul geste :
   - onglet Réglages : le bloc qui LISTE les leçons écartées, avec le sélecteur du catalogue
     pour en écarter une qui n'est pas en révision ;
   - onglet Suivi : un bouton sur chaque leçon du récap de révision, là où le parent constate
     qu'une notion revient (`boutonExclureHTML`, composé par `encadrant-revision`).
   Pas de confirmation : le geste est réversible, et son retour porte « Annuler ».
   La règle vit dans core/lecons-exclues.ts.
   ============================================================ */
import { exclureLeconFor, listProfiles, type Profile } from '../core/profiles';
import { chargerLeconsExcluesFor } from '../core/lecons-exclues';
import { getAllLessons, getLessonById } from '../core/catalog';
import { labelLecon } from '../core/levels';
import { niveauProfilMatiere, loadRevoirFor, isOrthoRevoirId } from '../core/encadrant-stats';
import { lireRevoirLecon } from '../core/revoir-cible';
import {
	activeTab,
	consulteUuid,
	container,
	onChangementProfilConsulte,
	renderEspace,
} from './encadrant-commun';
import {
	enregistrerSelecteur,
	oublierSelecteur,
	selecteurLeconHTML,
	type ActionLigne,
} from './selecteur-lecon';
import { DELAI_ANNONCE } from './annonce';
import { attribut, html, joindre, type SafeHtml, VIDE } from '../core/html';

const ID_SELECTEUR = 'exclusions';
const NE_PLUS_PROPOSER = 'Ne plus proposer';
const PROPOSER_A_NOUVEAU = 'Proposer à nouveau';

/* ---------- État de la section (module) ----------
   Le dernier geste, pour son message de retour : l'espace recrée tout son DOM à chaque
   action, un message posé dans le DOM disparaîtrait avec lui. */
interface Retour {
	lessonId: string;
	exclue: boolean;
	annulable: boolean;
}
let retour: Retour | null = null;
let selecteurOuvert = false;

function fermerSelecteur(): void {
	selecteurOuvert = false;
	oublierSelecteur(ID_SELECTEUR);
}

/** Oublie le message du dernier geste : il ne vaut que là où le geste vient d'être fait. */
export function oublierRetourExclusion(): void {
	retour = null;
}

onChangementProfilConsulte(() => {
	oublierRetourExclusion();
	fermerSelecteur();
});

/* Libellé dans la classe suivie par le profil : la décision vaut pour toutes les classes,
   mais l'adulte connaît la leçon sous ce nom-là. */
function nomLecon(lessonId: string, consulte: Profile): string {
	const lesson = getLessonById(lessonId);
	return lesson ? labelLecon(lesson, niveauProfilMatiere(consulte, lesson.subject)) : lessonId;
}

function estEpinglee(uuid: string, lessonId: string): boolean {
	return loadRevoirFor(uuid).some(
		(id) => !isOrthoRevoirId(id) && lireRevoirLecon(id).lessonId === lessonId,
	);
}

const NOTE_EPINGLEE = "Épinglée : elle reste proposée sur l'accueil, dans « À revoir ».";

function boutonHTML(lessonId: string, label: string, exclure: boolean): SafeHtml {
	const texte = exclure ? NE_PLUS_PROPOSER : PROPOSER_A_NOUVEAU;
	return html`<button type="button" class="enc-btn-sec" data-act="${exclure ? 'exclure' : 'retablir'}" data-lesson="${lessonId}" aria-label="${`${texte} « ${label} »`}">${texte}</button>`;
}

/** Bouton d'une ligne de leçon du récap de révision. */
export function boutonExclureHTML(lessonId: string, label: string): SafeHtml {
	return boutonHTML(lessonId, label, true);
}

/* « La leçon « X » » porte l'accord : le titre cité peut être masculin ou pluriel. */
function texteRetour(r: Retour, consulte: Profile): string {
	const lecon = `La leçon « ${nomLecon(r.lessonId, consulte)} »`;
	if (!r.exclue) return `${lecon} peut de nouveau être proposée.`;
	return estEpinglee(consulte.uuid, r.lessonId)
		? `${lecon} est écartée. Comme elle est épinglée, elle reste proposée sur l'accueil, dans « À revoir ».`
		: `${lecon} ne sera plus proposée.`;
}

/** Message du dernier geste (vide s'il n'y en a pas). Quand le focus y va (« Annuler », ou le
    texte lui-même), c'est ce qui l'annonce ; quand il reste ailleurs, la région `status`,
    créée vide puis remplie (`annoncer`), s'en charge. */
export function retourExclusionHTML(consulte: Profile): SafeHtml {
	if (!retour) return VIDE;
	const { exclue, annulable } = retour;
	const annuler = annulable
		? html`<button type="button" class="enc-btn-sec" data-act="exclusion-annuler" aria-describedby="encExcluTexte">Annuler</button>`
		: VIDE;
	const voir =
		exclue && activeTab() !== 'reglages'
			? html`<button type="button" class="enc-link" data-act="enc-tab" data-tab="reglages">Voir les leçons non proposées</button>`
			: VIDE;
	return html`<div class="enc-exclu-retour">
      <p id="encExcluTexte" tabindex="-1">${texteRetour(retour, consulte)}</p>
      ${annuler}${voir}
    </div>
    <p class="sr-only" id="encExcluStatus" role="status"></p>`;
}

function selecteurHTML(consulte: Profile, exclues: Set<string>): SafeHtml {
	const action: ActionLigne = {
		act: 'exclusion-selecteur',
		etat: (l) => {
			const on = exclues.has(l.id);
			return { label: on ? PROPOSER_A_NOUVEAU : NE_PLUS_PROPOSER, on };
		},
	};
	enregistrerSelecteur(ID_SELECTEUR, () => {
		const p = listProfiles().find((x) => x.uuid === consulteUuid());
		return p ? { consulte: p, action, sansDictees: true } : null;
	});
	return selecteurLeconHTML({ id: ID_SELECTEUR, consulte, action, sansDictees: true });
}

/** Le bloc de l'onglet Réglages : ce qui est écarté, et de quoi en écarter d'autres. */
export function exclusionsHTML(consulte: Profile): SafeHtml {
	const exclues = chargerLeconsExcluesFor(consulte.uuid);
	// Ordre du catalogue ; une leçon qui en est sortie n'a plus rien à rétablir.
	const lignes = getAllLessons()
		.filter((l) => exclues.has(l.id))
		.map((l) => {
			const nom = nomLecon(l.id, consulte);
			const note = estEpinglee(consulte.uuid, l.id)
				? html`<span class="enc-exclu-note">${NOTE_EPINGLEE}</span>`
				: VIDE;
			return html`<li class="enc-revoir-item enc-exclu-item" data-lesson="${l.id}">
        <span class="enc-revoir-main"><span class="enc-revoir-lab">${nom}</span>${note}</span>
        ${boutonHTML(l.id, nom, false)}
      </li>`;
		});
	const liste = lignes.length
		? html`<ul class="enc-revoir enc-exclu-list">${joindre(lignes)}</ul>`
		: html`<p class="enc-hint">Toutes les leçons peuvent être proposées.</p>`;
	return html`<div class="enc-block" id="encExcluBloc">
      <h3 class="enc-h3">Leçons non proposées</h3>
      <p class="enc-hint">L'application ne propose plus d'elle-même ces leçons à ${consulte.name} (révision, sprint, bilans express et complet, prochaine leçon, défi du jour). Elles ne comptent plus pour le diplôme de la matière, mais restent dans le catalogue. Une leçon épinglée, mise au programme ou choisie dans un bilan personnalisé reste proposée. Rien n'est effacé.</p>
      ${retourExclusionHTML(consulte)}
      ${liste}
      <button type="button" class="enc-btn-sec enc-exclu-choisir" data-act="exclusion-choisir" aria-expanded="${String(selecteurOuvert)}"${selecteurOuvert ? attribut('aria-controls', 'encExcluSel') : ''}>${selecteurOuvert ? 'Fermer le catalogue' : 'Choisir une leçon'}</button>
      ${selecteurOuvert ? html`<div id="encExcluSel">${selecteurHTML(consulte, exclues)}</div>` : VIDE}
    </div>`;
}

/* ---------- Handler délégué (aiguillé par l'orchestrateur) ---------- */
function focus(selecteur: string): void {
	container()?.querySelector<HTMLElement>(selecteur)?.focus({ preventScroll: true });
}

/* Écrit, puis re-rend en gardant ouverts les replis du récap de révision (`data-pli`) :
   refermer la catégorie où l'adulte est en train de trier l'obligerait à la rouvrir à
   chaque leçon. */
function appliquer(uuid: string, r: Retour): void {
	const ouverts = [
		...(container()?.querySelectorAll<HTMLElement>('details[data-pli][open]') ?? []),
	].map((d) => d.dataset.pli);
	exclureLeconFor(uuid, r.lessonId, r.exclue);
	retour = r;
	renderEspace();
	container()
		?.querySelectorAll<HTMLDetailsElement>('details[data-pli]')
		.forEach((d) => {
			if (ouverts.includes(d.dataset.pli)) d.open = true;
		});
}

/* Annonce le message sans y porter le focus. */
let annonceTimer: number | undefined;
function annoncer(): void {
	window.clearTimeout(annonceTimer);
	annonceTimer = window.setTimeout(() => {
		const status = document.getElementById('encExcluStatus');
		const texte = document.getElementById('encExcluTexte');
		if (status && texte) status.textContent = texte.textContent;
	}, DELAI_ANNONCE);
}

/* « Annuler » depuis le Suivi : la ligne est revenue, on y ramène l'adulte. */
function retourALaLigne(lessonId: string): boolean {
	const bouton = container()?.querySelector<HTMLElement>(
		`[data-act="exclure"][data-lesson="${CSS.escape(lessonId)}"]`,
	);
	if (!bouton) return false;
	for (let d = bouton.closest('details'); d; d = d.parentElement?.closest('details') ?? null)
		d.open = true;
	bouton.focus();
	annoncer();
	return true;
}

export function exclusionsClick(act: string, el: HTMLElement): boolean {
	const uuid = consulteUuid();
	const lessonId = el.dataset.lesson;
	switch (act) {
		case 'exclusion-choisir':
			if (selecteurOuvert) fermerSelecteur();
			else selecteurOuvert = true;
			renderEspace();
			focus('[data-act="exclusion-choisir"]');
			return true;
		case 'exclure':
		case 'retablir':
			if (!uuid || !lessonId) return true;
			appliquer(uuid, { lessonId, exclue: act === 'exclure', annulable: true });
			// Ici le défilement est VOULU : la ligne a disparu, le message est en tête de bloc.
			container()?.querySelector<HTMLElement>('[data-act="exclusion-annuler"]')?.focus();
			return true;
		case 'exclusion-annuler':
			if (!uuid || !retour) return true;
			appliquer(uuid, { lessonId: retour.lessonId, exclue: !retour.exclue, annulable: false });
			if (!retourALaLigne(retour.lessonId)) focus('#encExcluTexte');
			return true;
		case 'exclusion-selecteur': {
			if (!uuid || !lessonId) return true;
			const exclue = !chargerLeconsExcluesFor(uuid).has(lessonId);
			// On reste dans l'arbre, sur la même ligne (elle existe une fois par classe), et AU
			// MÊME ENDROIT de l'écran : le re-rendu remet à zéro le défilement du cadre, et la
			// liste qui s'allonge au-dessus décale la page.
			const corps = `#sel-corps-${ID_SELECTEUR}`;
			const defilement = container()?.querySelector(corps)?.scrollTop ?? 0;
			const haut = el.getBoundingClientRect().top;
			appliquer(uuid, { lessonId, exclue, annulable: true });
			const cadre = container()?.querySelector(corps);
			if (cadre) cadre.scrollTop = defilement;
			const bouton = container()?.querySelector<HTMLElement>(
				`[data-act="exclusion-selecteur"][data-lesson="${CSS.escape(lessonId)}"][data-niveau="${CSS.escape(el.dataset.niveau ?? '')}"]`,
			);
			if (bouton) {
				bouton.focus({ preventScroll: true });
				window.scrollBy({ top: bouton.getBoundingClientRect().top - haut, behavior: 'instant' });
			}
			annoncer();
			return true;
		}
	}
	return false;
}
