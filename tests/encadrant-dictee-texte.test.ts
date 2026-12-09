/* ============================================================
   Dictée de texte (#719) — noms accessibles des outils de dictée côté encadrant
   (`outilsDicteeHTML`, `src/ui/encadrant-dictee-texte.ts`) et du panneau du prompt
   (`contenuPromptHTML`, `src/ui/dictee-prompt-panneau.ts`).
   ------------------------------------------------------------
   Correctifs de relecture a11y, tests écrits AVANT le correctif. L'espace encadrant
   rend une ligne PAR liste : sans le libellé dans les noms, un lecteur d'écran
   entend dix boutons « Enregistrer le texte » indiscernables. À l'inverse, un nom
   qui ne contient pas le texte visible casse la commande vocale (WCAG 2.5.3).

   « Nom » d'un élément, ici : `aria-labelledby` s'il y en a, sinon `aria-label`,
   sinon, pour un champ, son `<label for>`, sinon son texte (`.sr-only` compris),
   espaces compactés. Un `textarea` n'est jamais nommé par son contenu : c'est la
   saisie, pas un libellé. Ce calcul suit l'exigence (ce qu'entend le lecteur
   d'écran), pas un mécanisme : `aria-label` ou texte masqué conviennent tous deux.

   E — un enregistrement refusé par le stockage (quota) ne s'annonce pas comme
   réussi, et ne fait rien perdre de la saisie (constat de relecture : `lsSetRaw`
   avale l'exception de `setItem`). Tests écrits AVANT le correctif.
   F — `dicteePromptToggle` remplit le prompt à l'OUVERTURE, avec la classe et les
   mots du profil CONSULTÉ (jamais l'actif). Chemin joué jusque-là par l'e2e seul.
   ============================================================ */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
	dicteePromptToggle,
	dicteeTexteClick,
	outilsDicteeHTML,
} from '../src/ui/encadrant-dictee-texte';
import { contenuPromptHTML } from '../src/ui/dictee-prompt-panneau';
import { setConsulteUuid } from '../src/ui/encadrant-commun';
import { setOnDataWrite } from '../src/core/storage';
import {
	activeProfile,
	addProfile,
	initProfiles,
	setNiveauReferenceFor,
	touchActiveProfile,
} from '../src/core/profiles';
import { createListe, getListe, loadOrthoFor, saveOrthoFor } from '../src/core/orthographe/store';
import { ORTHO_PREDEF } from '../src/data/francais/orthographe';
import type { SafeHtml } from '../src/core/html';

/* ---------- Outils ---------- */

const compacte = (s: string) => s.replace(/\s+/gu, ' ').trim();

function rendre(...parts: SafeHtml[]): HTMLDivElement {
	const div = document.createElement('div');
	for (const p of parts) div.insertAdjacentHTML('beforeend', p.balisage);
	return div;
}

function nom(el: Element, racine: ParentNode): string {
	const ids = el.getAttribute('aria-labelledby')?.trim();
	if (ids)
		return compacte(
			ids
				.split(/\s+/u)
				.map((id) => racine.querySelector(`[id="${id}"]`)?.textContent ?? '')
				.join(' '),
		);
	const aria = el.getAttribute('aria-label');
	if (aria?.trim()) return compacte(aria);
	if (el.tagName === 'TEXTAREA') {
		const label = el.id ? racine.querySelector(`label[for="${el.id}"]`) : null;
		return compacte(label?.textContent ?? '');
	}
	return compacte(el.textContent ?? '');
}

/** Un seul élément pour ce sélecteur, sinon l'assertion échoue (pas de critère vacant). */
function unique<E extends Element = Element>(racine: ParentNode, selecteur: string): E {
	const trouves = racine.querySelectorAll<E>(selecteur);
	expect(trouves.length, `exactement un « ${selecteur} »`).toBe(1);
	return trouves[0];
}

/** Replis de premier niveau : les `details` qu'aucun autre `details` ne contient. */
const replisDePremierNiveau = (racine: Element) =>
	[...racine.querySelectorAll('details')].filter((d) => !d.parentElement?.closest('details'));

/* Le second libellé éprouve l'échappement : apostrophe, esperluette, chevrons. */
const LISTES = [
	{ id: 'liste-a', label: 'Liste A' },
	{ id: 'liste-b', label: "Mots d'été & <en>" },
];
const TEXTE = 'La table est mise. Le jardin est vert.';

/* ============================================================
   C — outilsDicteeHTML
   ============================================================ */

describe('outilsDicteeHTML : les summary contiennent leur texte visible (WCAG 2.5.3)', () => {
	it.each(LISTES)('aucun summary ne porte d’aria-label ($label)', ({ id, label }) => {
		for (const editable of [true, false]) {
			const r = rendre(outilsDicteeHTML(id, label, editable, undefined));
			const summaries = [...r.querySelectorAll('summary')];
			expect(summaries.length).toBeGreaterThan(0);
			for (const s of summaries)
				expect(s.hasAttribute('aria-label'), compacte(s.textContent ?? '')).toBe(false);
		}
	});

	it.each(LISTES)(
		'repli texte : le summary dit « Texte de la dictée » et le libellé ($label)',
		({ id, label }) => {
			const r = rendre(outilsDicteeHTML(id, label, true, TEXTE));
			const texte = compacte(unique(r, 'details.enc-dictee-texte > summary').textContent ?? '');
			expect(texte).toContain('Texte de la dictée');
			expect(texte).toContain(label);
		},
	);

	it.each(LISTES)(
		'repli prompt : le summary dit « Faire écrire le texte par un assistant IA » et le libellé ($label)',
		({ id, label }) => {
			for (const editable of [true, false]) {
				const r = rendre(outilsDicteeHTML(id, label, editable, TEXTE));
				const texte = compacte(unique(r, 'details.enc-dictee-prompt > summary').textContent ?? '');
				expect(texte).toContain('Faire écrire le texte par un assistant IA');
				expect(texte).toContain(label);
			}
		},
	);
});

describe('outilsDicteeHTML : état « (aucun) » du repli texte', () => {
	it('sans texte : le summary signale « (aucun) »', () => {
		const r = rendre(outilsDicteeHTML('liste-a', 'Liste A', true, undefined));
		expect(unique(r, 'details.enc-dictee-texte > summary').textContent).toContain('(aucun)');
	});

	it('[négatif] avec texte : le summary ne dit pas « (aucun) »', () => {
		const r = rendre(outilsDicteeHTML('liste-a', 'Liste A', true, TEXTE));
		expect(unique(r, 'details.enc-dictee-texte > summary').textContent).not.toContain('(aucun)');
	});
});

describe('outilsDicteeHTML : regroupement des replis', () => {
	it('liste du parent : le repli prompt est DANS le repli texte, un seul repli de premier niveau', () => {
		const r = rendre(outilsDicteeHTML('liste-a', 'Liste A', true, TEXTE));
		const hauts = replisDePremierNiveau(r);
		expect(hauts).toHaveLength(1);
		expect(hauts[0].matches('details.enc-dictee-texte')).toBe(true);
		expect(hauts[0].querySelector('details.enc-dictee-prompt')).not.toBeNull();
		expect(r.querySelectorAll('details.enc-dictee-prompt')).toHaveLength(1);
	});

	it('[négatif] prédéfinie : seul le repli prompt, à la racine, même si un texte est passé', () => {
		const r = rendre(outilsDicteeHTML('predef-x', 'Liste A', false, TEXTE));
		expect(r.querySelector('details.enc-dictee-texte')).toBeNull();
		const hauts = replisDePremierNiveau(r);
		expect(hauts).toHaveLength(1);
		expect(hauts[0].matches('details.enc-dictee-prompt')).toBe(true);
	});
});

describe('outilsDicteeHTML : noms distincts d’une ligne de liste à l’autre', () => {
	const deuxLignes = () =>
		rendre(
			outilsDicteeHTML('liste-a', 'Liste A', true, undefined),
			outilsDicteeHTML('liste-b', 'Liste B', true, undefined),
		);

	it('les deux boutons « Enregistrer le texte » ont des noms différents', () => {
		const r = deuxLignes();
		const boutons = [...r.querySelectorAll('[data-act="dictee-texte-enregistrer"]')];
		expect(boutons).toHaveLength(2);
		const noms = boutons.map((b) => nom(b, r));
		for (const n of noms) expect(n).toContain('Enregistrer le texte');
		expect(noms[0]).not.toBe(noms[1]);
	});

	it('les deux champs du texte ont des noms différents (et non vides)', () => {
		const r = deuxLignes();
		const champs = [...r.querySelectorAll('textarea.enc-dictee-texte-champ')];
		expect(champs).toHaveLength(2);
		const noms = champs.map((c) => nom(c, r));
		for (const n of noms) expect(n).not.toBe('');
		expect(noms[0]).not.toBe(noms[1]);
	});
});

/* ============================================================
   D — contenuPromptHTML, option `contexte`
   ============================================================ */

type OptsPrompt = Parameters<typeof contenuPromptHTML>[0];

const BASE: OptsPrompt = {
	prompt: 'Écris un texte de dictée en français.',
	consigne: 'Copiez ce prompt dans un assistant IA.',
	sansClasse: 'Choisissez d’abord une classe.',
	classeBouton: 'enc-btn-sec',
};

describe('contenuPromptHTML : le contexte (libellé de la liste) nomme le bouton et le champ', () => {
	it.each(['Liste A', "Mots d'été & <en>"])(
		'avec contexte « %s » : bouton « Copier le prompt » et champ portent le contexte',
		(contexte) => {
			const opts: OptsPrompt = { ...BASE, contexte };
			const r = rendre(contenuPromptHTML(opts));
			const bouton = nom(unique(r, '.dictee-prompt-copier'), r);
			expect(bouton).toContain('Copier le prompt');
			expect(bouton).toContain(contexte);
			expect(nom(unique(r, 'textarea.dictee-prompt-champ'), r)).toContain(contexte);
		},
	);

	it('[négatif] sans contexte (formulaire de liste, une seule instance) : noms inchangés', () => {
		const r = rendre(contenuPromptHTML(BASE));
		expect(nom(unique(r, '.dictee-prompt-copier'), r)).toBe('Copier le prompt');
		expect(nom(unique(r, 'textarea.dictee-prompt-champ'), r)).toBe('Prompt à copier');
	});
});

/* ============================================================
   Profil CONSULTÉ (E, F) : un enfant B, distinct du profil actif A
   ============================================================ */

const NOM_B = 'Zéphyrine';
const MOTS_B = ['table', 'jardin', 'toujours'];
const LABEL_B = "Mots d'été & <en>";

/** B, non actif, porte une liste du parent ; il devient le profil consulté. */
function semerProfilConsulte(avecClasse: boolean): { uuid: string; listeId: string } {
	const b = addProfile(NOM_B, undefined, { activer: false });
	expect(activeProfile().uuid, 'B ne doit pas être le profil actif').not.toBe(b.uuid);
	if (avecClasse) setNiveauReferenceFor(b.uuid, 'ce2');
	const st = loadOrthoFor(b.uuid);
	const liste = createListe(
		st,
		LABEL_B,
		MOTS_B.map((mot) => ({ mot })),
	);
	saveOrthoFor(b.uuid, st);
	setConsulteUuid(b.uuid);
	return { uuid: b.uuid, listeId: liste.id };
}

function monter(p: SafeHtml): HTMLDivElement {
	const div = rendre(p);
	document.body.append(div);
	return div;
}

function avecProfils(): void {
	beforeEach(() => {
		localStorage.clear();
		setOnDataWrite(touchActiveProfile);
		initProfiles();
	});
	afterEach(() => {
		setConsulteUuid(null);
		document.body.replaceChildren();
	});
}

/* ============================================================
   E — enregistrement du texte refusé par le stockage
   ============================================================ */

const SAISIE = 'La table est mise. Le jardin est vert.'; // déjà sous forme normalisée

/* Refus simulé sur l'INSTANCE `localStorage`, par `Object.defineProperty` : sous happy-dom,
   un espion sur `Storage.prototype` n'intercepte rien et `vi.spyOn(localStorage, …)` ne se
   restaure pas (constaté, cf. `edition-favori.test.ts`). */
let restaurerEcriture: (() => void) | null = null;
function refuserToutesLesEcritures(): void {
	const original = localStorage.setItem.bind(localStorage);
	const descripteur = Object.getOwnPropertyDescriptor(localStorage, 'setItem');
	const poser = (value: (cle: string, valeur: string) => void) =>
		Object.defineProperty(localStorage, 'setItem', { configurable: true, writable: true, value });
	poser(() => {
		throw new DOMException('Quota dépassé', 'QuotaExceededError');
	});
	restaurerEcriture = () => {
		if (descripteur) Object.defineProperty(localStorage, 'setItem', descripteur);
		else poser(original);
		restaurerEcriture = null;
	};
	expect(() => localStorage.setItem('ludaskia_sonde', '1'), 'le refus doit prendre').toThrow();
}

/** L'adulte saisit SAISIE et clique « Enregistrer le texte » ; attend l'annonce. */
async function enregistrerLeTexte(refuse: boolean) {
	const { uuid, listeId } = semerProfilConsulte(true);
	const r = monter(outilsDicteeHTML(listeId, LABEL_B, true, undefined));
	const champ = unique<HTMLTextAreaElement>(r, '.enc-dictee-texte-champ');
	const statut = unique<HTMLElement>(r, '.enc-dictee-texte-statut');
	const resume = unique(r, 'details.enc-dictee-texte > summary');
	const bouton = unique<HTMLElement>(r, '[data-act="dictee-texte-enregistrer"]');
	champ.value = SAISIE;
	if (refuse) refuserToutesLesEcritures();
	expect(dicteeTexteClick('dictee-texte-enregistrer', bouton)).toBe(true);
	// L'annonce arrive après coup (`annoncer` écrit 50 ms plus tard, après les mots absents).
	await vi.waitFor(() => expect(statut.textContent ?? '').not.toBe(''));
	restaurerEcriture?.();
	const stocke = getListe(loadOrthoFor(uuid), listeId)?.texte;
	return { champ, statut, resume, stocke };
}

describe('E — texte refusé par le stockage (quota) : rien ne s’annonce comme réussi', () => {
	avecProfils();
	afterEach(() => restaurerEcriture?.());

	it('prémisse : le texte n’est vraiment pas stocké', async () => {
		expect((await enregistrerLeTexte(true)).stocke).toBeUndefined();
	});

	it('le statut ne dit pas « Texte enregistré »', async () => {
		const { statut } = await enregistrerLeTexte(true);
		expect(statut.textContent).not.toContain('Texte enregistré');
	});

	it('le statut dit que le texte n’a pas pu être enregistré', async () => {
		const { statut } = await enregistrerLeTexte(true);
		expect(statut.textContent).toMatch(/n['’]a pas pu être enregistré/u);
	});

	it('le champ garde la saisie de l’adulte : rien n’est perdu', async () => {
		const { champ } = await enregistrerLeTexte(true);
		expect(champ.value).toBe(SAISIE);
	});

	it('le résumé garde « (aucun) » : il ne prétend pas qu’un texte existe', async () => {
		const { resume } = await enregistrerLeTexte(true);
		expect(resume.textContent).toContain('(aucun)');
	});

	it('contrôle, sans refus : annoncé, stocké chez le profil consulté, « (aucun) » disparaît', async () => {
		const { statut, resume, stocke } = await enregistrerLeTexte(false);
		expect(statut.textContent).toContain('Texte enregistré');
		expect(stocke).toBe(SAISIE);
		expect(resume.textContent).not.toContain('(aucun)');
	});
});

/* ============================================================
   F — dicteePromptToggle : prompt rempli à l'ouverture, pour le profil consulté
   ============================================================ */

function replisPrompt(lessonId: string, label: string, editable: boolean) {
	const r = monter(outilsDicteeHTML(lessonId, label, editable, undefined));
	const repli = unique<HTMLDetailsElement>(r, 'details.enc-dictee-prompt');
	const corps = unique<HTMLElement>(r, 'details.enc-dictee-prompt .dictee-prompt-corps');
	return { r, repli, corps };
}

function ouvrir(repli: HTMLDetailsElement): boolean {
	repli.open = true;
	return dicteePromptToggle(repli);
}

const champPrompt = (r: ParentNode) =>
	unique<HTMLTextAreaElement>(r, 'textarea.dictee-prompt-champ');

/** Lignes du prompt qui annoncent ce mot : « - mot », suivi ou non de ses contraintes. */
const lignesDuMot = (prompt: string, mot: string) =>
	prompt.split('\n').filter((l) => l === `- ${mot}` || l.startsWith(`- ${mot} :`));

describe('F — dicteePromptToggle : prompt rempli à l’ouverture, pour le profil consulté', () => {
	avecProfils();

	it('repli fermé : rien n’est rempli', () => {
		const { listeId } = semerProfilConsulte(true);
		const { repli, corps } = replisPrompt(listeId, LABEL_B, true);
		expect(repli.open).toBe(false);
		expect(dicteePromptToggle(repli)).toBe(true);
		expect(corps.innerHTML).toBe('');
	});

	it('ouvert : une ligne « - mot » par mot de la liste de B (l’actif n’a ni classe ni liste)', () => {
		expect(activeProfile().niveauReference).toBeUndefined();
		const { listeId } = semerProfilConsulte(true);
		const { r, repli } = replisPrompt(listeId, LABEL_B, true);
		expect(ouvrir(repli)).toBe(true);
		const prompt = champPrompt(r).value;
		for (const mot of MOTS_B) expect(lignesDuMot(prompt, mot), mot).toHaveLength(1);
	});

	it('ouvert : le nom du champ du prompt contient le libellé de la liste', () => {
		const { listeId } = semerProfilConsulte(true);
		const { r, repli } = replisPrompt(listeId, LABEL_B, true);
		ouvrir(repli);
		expect(nom(champPrompt(r), r)).toContain(LABEL_B);
	});

	it('dictée prédéfinie : le prompt porte les mots de la leçon', () => {
		semerProfilConsulte(true);
		const predef = ORTHO_PREDEF[0];
		const { r, repli } = replisPrompt(predef.id, predef.label, false);
		ouvrir(repli);
		const prompt = champPrompt(r).value;
		for (const { mot } of predef.mots) expect(lignesDuMot(prompt, mot), mot).toHaveLength(1);
	});

	it('B sans classe (l’actif en a une) : message sans classe, ni champ ni bouton', () => {
		setNiveauReferenceFor(activeProfile().uuid, 'ce2');
		const { listeId } = semerProfilConsulte(false);
		const { corps, repli } = replisPrompt(listeId, LABEL_B, true);
		ouvrir(repli);
		expect(corps.querySelector('.dictee-prompt-sans-classe')).not.toBeNull();
		expect(corps.querySelector('.dictee-prompt-champ')).toBeNull();
		expect(corps.querySelector('.dictee-prompt-copier')).toBeNull();
	});

	it('réouverture après réglage de la classe : le prompt remplace le message', () => {
		const { uuid, listeId } = semerProfilConsulte(false);
		const { corps, repli } = replisPrompt(listeId, LABEL_B, true);
		ouvrir(repli);
		expect(corps.querySelector('.dictee-prompt-sans-classe')).not.toBeNull();
		repli.open = false;
		dicteePromptToggle(repli);
		setNiveauReferenceFor(uuid, 'ce2');
		ouvrir(repli);
		expect(corps.querySelector('.dictee-prompt-sans-classe')).toBeNull();
		expect(corps.querySelector('.dictee-prompt-champ')).not.toBeNull();
	});

	it('[négatif] le prompt ne contient ni le nom ni l’uuid du profil', () => {
		const { uuid, listeId } = semerProfilConsulte(true);
		const { r, repli } = replisPrompt(listeId, LABEL_B, true);
		ouvrir(repli);
		const prompt = champPrompt(r).value;
		expect(prompt).not.toContain(NOM_B);
		expect(prompt).not.toContain(uuid);
	});

	it('un élément qui n’est pas un details.enc-dictee-prompt : false, rien n’est rempli', () => {
		const { listeId } = semerProfilConsulte(true);
		const { r, corps } = replisPrompt(listeId, LABEL_B, true);
		const repliTexte = unique<HTMLDetailsElement>(r, 'details.enc-dictee-texte');
		repliTexte.open = true;
		expect(dicteePromptToggle(repliTexte)).toBe(false);
		expect(corps.innerHTML).toBe('');
		const div = document.createElement('div');
		div.className = 'enc-dictee-prompt';
		div.innerHTML = '<div class="dictee-prompt-corps"></div>';
		expect(dicteePromptToggle(div)).toBe(false);
	});
});
