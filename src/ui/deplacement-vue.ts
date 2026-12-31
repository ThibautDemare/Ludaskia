/* ============================================================
   Déplacements sur grille (#762) — LE widget de la grille.
   ------------------------------------------------------------
   Une seule vue pour les quatre hôtes (D14) : la leçon (`lecon-deplacement.ts`),
   la révision espacée (`revision.ts`), le parcours de bilan
   (`bilan-parcours-question.ts`) et le bilan partagé (`partage-seance.ts`).
   Chaque hôte garde sa consigne, son bloc de décision, sa région d'annonce et son
   verdict ; le widget rend la scène et expose un contrôleur.

   - « suivre » : la ligne de départ, les instructions numérotées (cartes non
     cliquables), puis la grille. Le SVG est décoratif ; une superposition HTML
     `role="grid"` porte une case-bouton par case (un seul arrêt de tabulation,
     flèches en 2D sans bouclage, Début / Fin). Toucher une case la choisit, une
     autre déplace le choix, la case choisie le libère.
   - « programmer » : la grille (SVG `role="img"`), la suite à N emplacements, le
     compteur, la palette de la famille, les effacements, puis l'aide. Les commandes
     inactives passent par `aria-disabled` : le focus reste où il est, à N comme à 0.
     Après le verdict, les commandes disparaissent (styles) : la suite reste, avec sa case
     fautive.

   Classes et non id (un bilan partagé monte plusieurs grilles sur une page) : le seul
   id, celui de la description, porte le préfixe de l'hôte.

   Le contrôleur expose `verify()` : le widget est donc un BINDER au sens du gate de
   figeage (#543). Il MARQUE (tracés, coche, croix, noms de case) et ne fige jamais
   lui-même : chaque hôte fige ensuite (`figerQuestion`, `figerCarte`, `figerFiche`).
   Aucune position n'est annoncée avant la validation (critère 14).
   ============================================================ */
import { INSTRUCTIONS, simuler, type CaseGrille, type Instruction } from '../core/deplacement';
import {
	AIDE_FAMILLE,
	ANNONCES,
	LEGENDES,
	PHRASE_EXEMPLE,
	TITRE_GRILLE,
	compteurTexte,
	corrigerDeplacement,
	decrireGrille,
	departDe,
	estProgrammer,
	estSuivre,
	grilleDe,
	libelleInstruction,
	ligneDepart,
	motInstruction,
	nomCase,
	sensDe,
	trajetLisible,
	type ReponseDeplacement,
	type ResultatDeplacement,
} from '../core/deplacement-lecon';
import type { ExerciceDeplacement } from '../core/exercise';
import {
	geometrieGrille,
	pictoInstruction,
	renderGrilleDeplacement,
	type TraceGrille,
} from '../core/figures/grille-deplacement';
import { attribut, brut, html, joindre, VIDE, type SafeHtml } from '../core/html';

export interface OptionsDeplacement {
	/** Réponse complète ou non : suivre, une case choisie ; programmer, au moins une instruction. */
	onState(pret: boolean): void;
	/** Toute modification de la réponse (bilan partagé : la question est répondue). */
	onChange?(): void;
	/** Annonces de composition (programmer) : chaque hôte les écrit dans sa région. */
	annoncer?(message: string): void;
	/** L'hôte affiche le retour de la correction (`message`, `resume`) : `verify()` n'écrit
	 *  pas la conclusion du trajet, qui le redirait (#762). « Je ne sais pas » la garde, et un
	 *  hôte sans retour écrit (bilan partagé) aussi. */
	retourAffiche?: boolean;
}

export interface DeplacementController {
	racine: HTMLElement;
	/** État courant, sans effet. */
	reponse(): ReponseDeplacement;
	/** `corrigerDeplacement(ex, reponse()).juste`, sans effet. */
	juste(): boolean;
	/** Trace le trajet, pose les marques, nomme les cases. Idempotent ; NE FIGE PAS. */
	verify(): ResultatDeplacement;
	/** « Je ne sais pas » : le trajet réel (suivre) ou l'exemple (programmer), sans croix. */
	reveler(): void;
	/** Case libérée / suite effacée, sans prévenir l'hôte. */
	vider(): void;
	/** Remet une réponse lue par `reponse()`, sans prévenir l'hôte. */
	poser(r: ReponseDeplacement): void;
	/** Focus : case itinérante (suivre) ou première commande (programmer). */
	viser(): void;
}

/* ---------- Rendu ---------- */

const listeNoms = (cases: readonly CaseGrille[]): string => cases.map(nomCase).join(' ');

/** Nom accessible d'une case avant validation : jamais « arrivée » ni « trajet ». */
function nomBouton(ex: ExerciceDeplacement, c: CaseGrille): string {
	const base = `Colonne ${String.fromCharCode(65 + c.col)}, ligne ${c.lig + 1}`;
	return c.col === ex.depart.col && c.lig === ex.depart.lig
		? `${base}, départ, tourné ${sensDe(ex.orientation)}`
		: base;
}

function svgGrille(
	ex: ExerciceDeplacement,
	traces: readonly TraceGrille[] = [],
	marques: { case: CaseGrille; type: 'juste' | 'faux' }[] = [],
): SafeHtml {
	// Après validation, le robot est au bout du trajet montré en premier (celui de l'enfant,
	// sinon l'exemple ou le trajet réel) ; avant, au départ (G1).
	const fin = traces[0]?.etats[traces[0].etats.length - 1];
	return brut(
		renderGrilleDeplacement({
			colonnes: ex.colonnes,
			lignes: ex.lignes,
			depart: ex.depart,
			orientation: ex.orientation,
			interdites: ex.interdites,
			cible: estProgrammer(ex) ? ex.tache.cible : undefined,
			robot: fin,
			traces,
			marques,
			titre: TITRE_GRILLE,
			description: decrireGrille(ex, 'ecrit'),
			decorative: estSuivre(ex),
		}),
	);
}

function picto(i: Instruction): SafeHtml {
	return brut(pictoInstruction(i));
}

/** Attributs de données de `.dpl-grille` (repères stables pour l'e2e). */
function attributsGrille(ex: ExerciceDeplacement): SafeHtml {
	const communs = [
		attribut('data-colonnes', ex.colonnes),
		attribut('data-lignes', ex.lignes),
		attribut('data-depart', nomCase(ex.depart)),
		attribut('data-orientation', ex.orientation),
		attribut('data-interdites', listeNoms(ex.interdites)),
	];
	if (estProgrammer(ex))
		communs.push(
			attribut('data-cible', nomCase(ex.tache.cible)),
			attribut('data-exemple', ex.tache.exemple.join(' ')),
		);
	if (estSuivre(ex)) communs.push(attribut('data-answer', nomCase(ex.tache.arrivee)));
	return joindre(communs);
}

function casesHTML(ex: ExerciceDeplacement, prefixe: string): SafeHtml {
	const rangees: SafeHtml[] = [];
	for (let lig = 0; lig < ex.lignes; lig++) {
		const cellules: SafeHtml[] = [];
		for (let col = 0; col < ex.colonnes; col++) {
			const c = { col, lig };
			const depart = col === ex.depart.col && lig === ex.depart.lig;
			cellules.push(
				html`<div role="gridcell" class="dpl-cellule"><button type="button" class="dpl-case"${attribut('data-case', nomCase(c))}${attribut('aria-label', nomBouton(ex, c))} aria-pressed="false"${attribut('tabindex', depart ? 0 : -1)}></button></div>`,
			);
		}
		rangees.push(html`<div role="row" class="dpl-rangee">${joindre(cellules)}</div>`);
	}
	return html`<div class="dpl-cases" role="grid" aria-label="Grille, choisis la case d'arrivée"${attribut('aria-describedby', `${prefixe}-description`)}>${joindre(rangees)}</div>`;
}

function plateauHTML(ex: ExerciceDeplacement, prefixe: string): SafeHtml {
	const g = geometrieGrille(ex.colonnes, ex.lignes);
	const style =
		`--dpl-largeur: ${g.largeur}; --dpl-hauteur: ${g.hauteur}; ` +
		`--dpl-zone-gauche: ${g.zone.gauche}%; --dpl-zone-haut: ${g.zone.haut}%; ` +
		`--dpl-zone-largeur: ${g.zone.largeur}%; --dpl-zone-hauteur: ${g.zone.hauteur}%`;
	return html`<div class="dpl-grille"${attributsGrille(ex)}><div class="dpl-plateau"${attribut('style', style)}>${svgGrille(ex)}${estSuivre(ex) ? casesHTML(ex, prefixe) : VIDE}</div></div>`;
}

function carteHTML(i: Instruction, classe: string): SafeHtml {
	return html`<li${attribut('class', classe)}${attribut('data-instruction', i)}><span class="dpl-picto-boite" aria-hidden="true">${picto(i)}</span><span class="dpl-mot">${libelleInstruction(i)}</span></li>`;
}

function commandeHTML(i: Instruction): SafeHtml {
	const surPlace =
		i === 'tourneGauche' || i === 'tourneDroite'
			? html`<span class="dpl-sur-place">sur place</span>`
			: VIDE;
	return html`<button type="button" class="dpl-cmd"${attribut('data-instruction', i)}><span class="dpl-picto-boite" aria-hidden="true">${picto(i)}</span><span class="dpl-mot">${libelleInstruction(i)}</span>${surPlace}</button>`;
}

/** La scène du widget, sans bloc de décision ni région de verdict (chaque hôte a les siens). */
export function hoteDeplacementHTML(ex: ExerciceDeplacement, prefixe: string): SafeHtml {
	const description = html`<p class="sr-only dpl-description"${attribut('id', `${prefixe}-description`)}>${decrireGrille(ex, 'ecrit')}</p>`;
	const depart = html`<p class="dpl-depart">${ligneDepart(ex)}</p>`;
	const resultat = html`<div class="dpl-resultat"></div>`;
	if (estSuivre(ex)) {
		const cartes = joindre(ex.tache.suite.map((i) => carteHTML(i, 'dpl-carte')));
		return html`<div class="dpl-widget dpl-widget--suivre" data-nature="suivre">${depart}<ol class="dpl-instructions" role="list" aria-label="Les instructions">${cartes}</ol>${plateauHTML(ex, prefixe)}${description}${resultat}</div>`;
	}
	if (!estProgrammer(ex)) return VIDE;
	const max = ex.tache.max;
	const emplacements = joindre(
		Array.from({ length: max }, () => html`<li class="dpl-emplacement" aria-hidden="true"></li>`),
	);
	const palette = joindre(INSTRUCTIONS[ex.famille].map(commandeHTML));
	return html`<div class="dpl-widget dpl-widget--programmer" data-nature="programmer">${depart}<div class="dpl-zone">${plateauHTML(ex, prefixe)}<div class="dpl-composition">
<ol class="dpl-suite" role="list" aria-label="Ta suite">${emplacements}</ol>
<p class="dpl-compteur">${compteurTexte(0, max)}</p>
<p class="dpl-plein"${attribut('id', `${prefixe}-plein`)} hidden>${ANNONCES.pleine(max)}</p>
<div${attribut('class', `dpl-palette dpl-palette--${ex.famille}`)} role="group" aria-label="Ajouter une instruction">${palette}</div>
<div class="dpl-effacements"><button type="button" class="dpl-effacer" aria-disabled="true">Effacer la dernière</button><button type="button" class="dpl-tout-effacer" aria-disabled="true">Tout effacer</button></div>
<p class="dpl-aide">${AIDE_FAMILLE[ex.famille]}</p>
</div></div>${resultat}</div>`;
}

/** Écrit une annonce dans une région live : on la vide, puis on la réécrit à la frame
 *  suivante, pour qu'un même message répété soit relu. */
export function annoncerDans(region: HTMLElement | null): (message: string) => void {
	return (message) => {
		if (!region) return;
		region.textContent = '';
		requestAnimationFrame(() => {
			region.textContent = message;
		});
	};
}

/* ---------- Comportement ---------- */

const memeCase = (a: CaseGrille, b: CaseGrille): boolean => a.col === b.col && a.lig === b.lig;
const caseDeNom = (nom: string | null): CaseGrille | null => {
	const m = nom ? /^([A-Z])(\d+)$/.exec(nom) : null;
	return m ? { col: m[1].charCodeAt(0) - 65, lig: Number(m[2]) - 1 } : null;
};

export function bindDeplacement(
	racine: HTMLElement,
	ex: ExerciceDeplacement,
	opts: OptionsDeplacement,
): DeplacementController {
	const widget = racine.matches('.dpl-widget')
		? racine
		: (racine.querySelector<HTMLElement>('.dpl-widget') ?? racine);
	const plateau = widget.querySelector<HTMLElement>('.dpl-plateau');
	const resultat = widget.querySelector<HTMLElement>('.dpl-resultat');
	const annoncer = (m: string): void => opts.annoncer?.(m);

	let choisie: CaseGrille | null = null;
	let itinerante: CaseGrille = ex.depart;
	let suite: Instruction[] = [];

	const pret = (): boolean => (estSuivre(ex) ? choisie !== null : suite.length > 0);
	const reponse = (): ReponseDeplacement =>
		estSuivre(ex)
			? { nature: 'suivre', case: choisie }
			: { nature: 'programmer', suite: [...suite] };

	/* ----- Suivre : cases ----- */
	const boutons = (): HTMLButtonElement[] => [
		...widget.querySelectorAll<HTMLButtonElement>('button.dpl-case'),
	];
	const bouton = (c: CaseGrille): HTMLButtonElement | null =>
		widget.querySelector<HTMLButtonElement>(`button.dpl-case[data-case="${nomCase(c)}"]`);

	function majCases(): void {
		for (const b of boutons()) {
			const c = caseDeNom(b.getAttribute('data-case'));
			if (!c) continue;
			const estChoisie = choisie !== null && memeCase(c, choisie);
			b.setAttribute('aria-pressed', String(estChoisie));
			b.classList.toggle('dpl-case--choisie', estChoisie);
			b.setAttribute('tabindex', memeCase(c, itinerante) ? '0' : '-1');
		}
	}

	function choisir(c: CaseGrille): void {
		choisie = choisie !== null && memeCase(c, choisie) ? null : c;
		itinerante = c;
		majCases();
		opts.onState(pret());
		opts.onChange?.();
	}

	function deplacerFocus(c: CaseGrille): void {
		itinerante = c;
		majCases();
		bouton(c)?.focus();
	}

	if (estSuivre(ex)) {
		const grille = widget.querySelector<HTMLElement>('.dpl-cases');
		grille?.addEventListener('click', (e) => {
			const b = (e.target as Element | null)?.closest<HTMLButtonElement>('button.dpl-case');
			const c = caseDeNom(b?.getAttribute('data-case') ?? null);
			if (c) choisir(c);
		});
		grille?.addEventListener('keydown', (e) => {
			// Alt, Méta et Ctrl appartiennent au navigateur (Alt + Flèche gauche = page
			// précédente), sauf Ctrl + Début / Fin, raccourcis de la grille (A9).
			if (e.altKey || e.metaKey || (e.ctrlKey && e.key !== 'Home' && e.key !== 'End')) return;
			const { col, lig } = itinerante;
			const derniereCol = ex.colonnes - 1;
			const derniereLig = ex.lignes - 1;
			let vers: CaseGrille;
			switch (e.key) {
				case 'ArrowLeft':
					vers = { col: Math.max(0, col - 1), lig };
					break;
				case 'ArrowRight':
					vers = { col: Math.min(derniereCol, col + 1), lig };
					break;
				case 'ArrowUp':
					vers = { col, lig: Math.max(0, lig - 1) };
					break;
				case 'ArrowDown':
					vers = { col, lig: Math.min(derniereLig, lig + 1) };
					break;
				case 'Home':
					vers = e.ctrlKey ? { col: 0, lig: 0 } : { col: 0, lig };
					break;
				case 'End':
					vers = e.ctrlKey ? { col: derniereCol, lig: derniereLig } : { col: derniereCol, lig };
					break;
				default:
					return;
			}
			e.preventDefault();
			deplacerFocus(vers);
		});
		// Un clic au doigt ou à la souris déplace aussi la case itinérante.
		grille?.addEventListener('focusin', (e) => {
			const c = caseDeNom((e.target as Element | null)?.getAttribute('data-case') ?? null);
			if (c && !memeCase(c, itinerante)) {
				itinerante = c;
				majCases();
			}
		});
	}

	/* ----- Programmer : suite et commandes ----- */
	const max = estProgrammer(ex) ? ex.tache.max : 0;

	function majSuite(): void {
		const emplacements = [...widget.querySelectorAll<HTMLElement>('li.dpl-emplacement')];
		emplacements.forEach((li, k) => {
			const i = suite[k];
			li.classList.remove('dpl-emplacement--fautive');
			if (i === undefined) {
				li.removeAttribute('data-instruction');
				li.setAttribute('aria-hidden', 'true');
				li.innerHTML = '';
				return;
			}
			li.setAttribute('data-instruction', i);
			li.removeAttribute('aria-hidden');
			li.innerHTML =
				html`<span class="dpl-picto-boite" aria-hidden="true">${picto(i)}</span><span class="dpl-mot">${libelleInstruction(i)}</span>`.balisage;
		});
		const compteur = widget.querySelector<HTMLElement>('.dpl-compteur');
		if (compteur) compteur.textContent = compteurTexte(suite.length, max);
		const plein = suite.length >= max;
		const message = widget.querySelector<HTMLElement>('.dpl-plein');
		if (message) message.hidden = !plein;
		// Commande inactive : elle dit POURQUOI (le message visible), et plus rien dès qu'on
		// efface (A7).
		for (const b of widget.querySelectorAll<HTMLButtonElement>('button.dpl-cmd')) {
			b.setAttribute('aria-disabled', String(plein));
			if (plein && message?.id) b.setAttribute('aria-describedby', message.id);
			else b.removeAttribute('aria-describedby');
		}
		for (const b of widget.querySelectorAll<HTMLButtonElement>(
			'button.dpl-effacer, button.dpl-tout-effacer',
		))
			b.setAttribute('aria-disabled', String(suite.length === 0));
	}

	function changer(): void {
		majSuite();
		opts.onState(pret());
		opts.onChange?.();
	}

	if (estProgrammer(ex)) {
		widget.querySelector('.dpl-palette')?.addEventListener('click', (e) => {
			const b = (e.target as Element | null)?.closest<HTMLButtonElement>('button.dpl-cmd');
			const i = b?.getAttribute('data-instruction');
			const instruction = INSTRUCTIONS[ex.famille].find((x) => x === i);
			if (!instruction) return;
			if (suite.length >= max) {
				annoncer(ANNONCES.pleine(max));
				return;
			}
			suite = [...suite, instruction];
			changer();
			annoncer(ANNONCES.ajout(instruction, suite.length, max));
		});
		widget.querySelector('button.dpl-effacer')?.addEventListener('click', () => {
			const derniere = suite[suite.length - 1];
			if (derniere === undefined) {
				annoncer(ANNONCES.vide());
				return;
			}
			suite = suite.slice(0, -1);
			changer();
			annoncer(ANNONCES.effacement(derniere, suite.length, max));
		});
		widget.querySelector('button.dpl-tout-effacer')?.addEventListener('click', () => {
			if (suite.length === 0) {
				annoncer(ANNONCES.vide());
				return;
			}
			suite = [];
			changer();
			annoncer(ANNONCES.toutEffacer(max));
		});
	}

	/* ----- Résultat : tracés, marques, trajet en texte ----- */
	function dessiner(
		traces: TraceGrille[],
		marques: { case: CaseGrille; type: 'juste' | 'faux' }[],
	): void {
		// Grille corrigée : le voile et le « ? » de la case choisie s'effacent (styles), pour
		// laisser lire la coche, la croix et le robot ; sa bordure dit encore « ta réponse ».
		widget.classList.add('dpl-widget--corrige');
		const ancien = plateau?.querySelector('svg.dpl-svg');
		if (!ancien) return;
		const modele = document.createElement('template');
		modele.innerHTML = svgGrille(ex, traces, marques).balisage;
		const neuf = modele.content.firstElementChild;
		if (neuf) ancien.replaceWith(neuf);
	}

	const trace = (s: readonly Instruction[], style: TraceGrille['style']): TraceGrille => {
		const sim = simuler(grilleDe(ex), departDe(ex), s);
		return { etats: sim.etats, style, numeros: true, arret: sim.arret, suite: s };
	};

	function ecrireResultat(
		legendes: { texte: string; style: TraceGrille['style'] }[],
		etapes: string[],
		conclusion: string | null,
		complement?: string,
	): void {
		if (!resultat) return;
		const lis = joindre(
			legendes.map(
				(l) =>
					html`<li${attribut('class', `dpl-legende-item dpl-legende-item--${l.style}`)}>${l.texte}</li>`,
			),
		);
		resultat.innerHTML =
			html`<ul class="dpl-legende" role="list">${lis}</ul><ol class="dpl-trajet">${joindre(etapes.map((e) => html`<li>${e}</li>`))}</ol>${conclusion === null ? VIDE : html`<p class="dpl-conclusion">${conclusion}</p>`}${complement ? html`<p class="dpl-complement">${complement}</p>` : VIDE}`.balisage;
	}

	/** Noms des cases après validation : l'arrivée, et la case choisie si elle est fausse
	 *  (alors bordée de `--ko` et non plus de `--accent`, G5). */
	function nommerCases(arrivee: CaseGrille, choix: CaseGrille | null): void {
		for (const b of boutons()) {
			const c = caseDeNom(b.getAttribute('data-case'));
			if (!c) continue;
			const base = nomBouton(ex, c);
			const estArrivee = memeCase(c, arrivee);
			const estChoix = choix !== null && memeCase(c, choix);
			let nom = base;
			if (estChoix && estArrivee) nom = `${base}, ta réponse, case d'arrivée`;
			else if (estChoix) nom = `${base}, ta réponse, ce n'est pas l'arrivée`;
			else if (estArrivee) nom = `${base}, case d'arrivée`;
			b.setAttribute('aria-label', nom);
			b.classList.toggle('dpl-case--fausse', estChoix && !estArrivee);
		}
	}

	/** Conclusion du trajet en texte : tue après un verdict que l'hôte affiche déjà. */
	const conclusionApres = (verdict: boolean, conclusion: string): string | null =>
		verdict && opts.retourAffiche ? null : conclusion;

	function montrerSuivre(choix: CaseGrille | null, verdict: boolean): void {
		if (!estSuivre(ex)) return;
		const { suite: s, arrivee } = ex.tache;
		const marques: { case: CaseGrille; type: 'juste' | 'faux' }[] = [
			{ case: arrivee, type: 'juste' },
		];
		if (choix !== null && !memeCase(choix, arrivee)) marques.push({ case: choix, type: 'faux' });
		dessiner([trace(s, 'solution')], marques);
		nommerCases(arrivee, choix);
		const t = trajetLisible(ex, s);
		ecrireResultat(
			[{ texte: LEGENDES.solution, style: 'solution' }],
			t.etapes,
			conclusionApres(verdict, t.conclusion),
		);
	}

	function verify(): ResultatDeplacement {
		const r = reponse();
		const res = corrigerDeplacement(ex, r);
		if (estSuivre(ex)) {
			montrerSuivre(choisie, true);
			return res;
		}
		if (!estProgrammer(ex)) return res;
		const traces: TraceGrille[] = [];
		const legendes: { texte: string; style: TraceGrille['style'] }[] = [];
		if (suite.length > 0) {
			const t = trace(suite, 'enfant');
			traces.push(t);
			legendes.push({ texte: LEGENDES.enfant, style: 'enfant' });
			// Carte de l'instruction fautive (sortie ou case interdite).
			const arret = t.arret;
			if (arret && arret.type !== 'fin')
				widget
					.querySelectorAll<HTMLElement>('li.dpl-emplacement')
					[arret.index]?.classList.add('dpl-emplacement--fautive');
		}
		if (!res.juste) {
			// Avec le trajet de l'enfant : décalé, sans numéros (A3). Les deux passent souvent
			// par les mêmes cases, et leurs numéros se recouvriraient.
			const avecEnfant = traces.length > 0;
			traces.push({
				...trace(ex.tache.exemple, 'exemple'),
				numeros: !avecEnfant,
				decale: avecEnfant,
			});
			legendes.push({ texte: LEGENDES.exemple, style: 'exemple' });
		}
		dessiner(traces, []);
		const t = trajetLisible(ex, suite);
		const exemple = res.juste
			? undefined
			: `${LEGENDES.exemple} : ${ex.tache.exemple.map(motInstruction).join(', ')}.`;
		ecrireResultat(legendes, t.etapes, conclusionApres(true, t.conclusion), exemple);
		return res;
	}

	function reveler(): void {
		if (estSuivre(ex)) {
			// La case posée n'a pas été validée : elle perd son apparence « choisie », que son
			// nom ne dirait plus après le figeage (A11).
			for (const b of boutons()) b.classList.remove('dpl-case--choisie');
			montrerSuivre(null, false);
			return;
		}
		if (!estProgrammer(ex)) return;
		const s = ex.tache.exemple;
		dessiner([trace(s, 'exemple')], []);
		const t = trajetLisible(ex, s);
		ecrireResultat(
			[{ texte: LEGENDES.exemple, style: 'exemple' }],
			t.etapes,
			t.conclusion,
			PHRASE_EXEMPLE,
		);
	}

	function vider(): void {
		choisie = null;
		suite = [];
		if (estSuivre(ex)) majCases();
		else majSuite();
	}

	function poser(r: ReponseDeplacement): void {
		if (r.nature === 'suivre' && estSuivre(ex)) {
			choisie = r.case;
			if (r.case) itinerante = r.case;
			majCases();
		} else if (r.nature === 'programmer' && estProgrammer(ex)) {
			suite = r.suite.filter((i) => INSTRUCTIONS[ex.famille].some((x) => x === i)).slice(0, max);
			majSuite();
		}
	}

	function viser(): void {
		if (estSuivre(ex)) bouton(itinerante)?.focus();
		else widget.querySelector<HTMLButtonElement>('button.dpl-cmd')?.focus();
	}

	if (estSuivre(ex)) majCases();
	else majSuite();

	return {
		racine: widget,
		reponse,
		juste: () => corrigerDeplacement(ex, reponse()).juste,
		verify,
		reveler,
		vider,
		poser,
		viser,
	};
}
