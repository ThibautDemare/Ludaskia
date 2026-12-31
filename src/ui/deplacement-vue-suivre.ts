/* ============================================================
   Déplacements sur grille (#762) — le widget en « suivre ».
   ------------------------------------------------------------
   La ligne de départ, les instructions numérotées (cartes non cliquables), puis la
   grille. Le SVG est décoratif ; une superposition HTML `role="grid"` porte une
   case-bouton par case (un seul arrêt de tabulation, flèches en 2D sans bouclage,
   Début / Fin). Toucher une case la choisit, une autre déplace le choix, la case choisie
   le libère. Après validation : le trajet réel, la coche sur l'arrivée, la croix sur une
   case fausse, et les noms de case qui le disent.
   ============================================================ */
import {
	caseDepuisNom,
	lettreColonne,
	memeCase,
	nomCase,
	type CaseGrille,
	type Instruction,
} from '../core/deplacement';
import {
	LEGENDES,
	corrigerDeplacement,
	decrireGrille,
	ligneDepart,
	sensDe,
	trajetLisible,
	type ExerciceSuivre,
	type ReponseDeplacement,
	type ResultatDeplacement,
} from '../core/deplacement-lecon';
import type { Marque } from '../core/figures/grille-deplacement';
import { attribut, html, joindre, type SafeHtml } from '../core/html';
import {
	contenuCarte,
	plateauHTML,
	sceneCorrigee,
	type DeplacementController,
	type OptionsDeplacement,
} from './deplacement-vue-commun';

/* ---------- Rendu ---------- */

/** Nom accessible d'une case avant validation : jamais « arrivée » ni « trajet ». */
function nomBouton(ex: ExerciceSuivre, c: CaseGrille): string {
	const base = `Colonne ${lettreColonne(c.col)}, ligne ${c.lig + 1}`;
	return memeCase(c, ex.depart) ? `${base}, départ, tourné ${sensDe(ex.orientation)}` : base;
}

function casesHTML(ex: ExerciceSuivre, prefixe: string): SafeHtml {
	const rangees: SafeHtml[] = [];
	for (let lig = 0; lig < ex.lignes; lig++) {
		const cellules: SafeHtml[] = [];
		for (let col = 0; col < ex.colonnes; col++) {
			const c = { col, lig };
			cellules.push(
				html`<div role="gridcell" class="dpl-cellule"><button type="button" class="dpl-case"${attribut('data-case', nomCase(c))}${attribut('aria-label', nomBouton(ex, c))} aria-pressed="false"${attribut('tabindex', memeCase(c, ex.depart) ? 0 : -1)}></button></div>`,
			);
		}
		rangees.push(html`<div role="row" class="dpl-rangee">${joindre(cellules)}</div>`);
	}
	return html`<div class="dpl-cases" role="grid" aria-label="Grille, choisis la case d'arrivée"${attribut('aria-describedby', `${prefixe}-description`)}>${joindre(rangees)}</div>`;
}

function carteHTML(i: Instruction): SafeHtml {
	return html`<li class="dpl-carte"${attribut('data-instruction', i)}>${contenuCarte(i)}</li>`;
}

/** La scène « suivre ». Le seul id, celui de la description, porte le préfixe de l'hôte. */
export function suivreHTML(ex: ExerciceSuivre, prefixe: string): SafeHtml {
	const cartes = joindre(ex.tache.suite.map(carteHTML));
	return html`<div class="dpl-widget dpl-widget--suivre" data-nature="suivre"><p class="dpl-depart">${ligneDepart(ex)}</p><ol class="dpl-instructions" role="list" aria-label="Les instructions">${cartes}</ol>${plateauHTML(ex, casesHTML(ex, prefixe))}<p class="sr-only dpl-description"${attribut('id', `${prefixe}-description`)}>${decrireGrille(ex, 'ecrit')}</p><div class="dpl-resultat"></div></div>`;
}

/* ---------- Comportement ---------- */

export function bindSuivre(
	widget: HTMLElement,
	ex: ExerciceSuivre,
	opts: OptionsDeplacement,
): DeplacementController {
	const scene = sceneCorrigee(widget, ex, opts);
	let choisie: CaseGrille | null = null;
	let itinerante: CaseGrille = ex.depart;

	const reponse = (): ReponseDeplacement => ({ nature: 'suivre', case: choisie });
	const caseDe = (el: Element | null | undefined): CaseGrille | null =>
		caseDepuisNom(el?.getAttribute('data-case') ?? '', ex.colonnes, ex.lignes);
	const boutons = (): HTMLButtonElement[] => [
		...widget.querySelectorAll<HTMLButtonElement>('button.dpl-case'),
	];
	const bouton = (c: CaseGrille): HTMLButtonElement | null =>
		widget.querySelector<HTMLButtonElement>(`button.dpl-case[data-case="${nomCase(c)}"]`);

	function majCases(): void {
		for (const b of boutons()) {
			const c = caseDe(b);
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
		opts.onState(choisie !== null);
		opts.onChange?.();
	}

	function deplacerFocus(c: CaseGrille): void {
		itinerante = c;
		majCases();
		bouton(c)?.focus();
	}

	const grille = widget.querySelector<HTMLElement>('.dpl-cases');
	grille?.addEventListener('click', (e) => {
		const c = caseDe((e.target as Element | null)?.closest('button.dpl-case'));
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
		const c = caseDe(e.target as Element | null);
		if (c && !memeCase(c, itinerante)) {
			itinerante = c;
			majCases();
		}
	});

	/** Noms des cases après validation : l'arrivée, et la case choisie si elle est fausse
	 *  (alors bordée de `--ko` et non plus de `--accent`, G5). */
	function nommerCases(arrivee: CaseGrille, choix: CaseGrille | null): void {
		for (const b of boutons()) {
			const c = caseDe(b);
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

	/** Le trajet réel, la coche sur l'arrivée et la croix sur un choix faux. */
	function montrer(choix: CaseGrille | null, verdict: boolean): void {
		const { suite, arrivee } = ex.tache;
		const marques: Marque[] = [{ case: arrivee, type: 'juste' }];
		if (choix !== null && !memeCase(choix, arrivee)) marques.push({ case: choix, type: 'faux' });
		scene.dessiner([scene.trace(suite, 'solution')], marques);
		nommerCases(arrivee, choix);
		const t = trajetLisible(ex, suite);
		scene.ecrire(
			[{ texte: LEGENDES.solution, style: 'solution' }],
			t.etapes,
			scene.conclusionApres(verdict, t.conclusion),
		);
	}

	function verify(): ResultatDeplacement {
		const res = corrigerDeplacement(ex, reponse());
		montrer(choisie, true);
		return res;
	}

	function reveler(): void {
		// La case posée n'a pas été validée : elle perd son apparence « choisie », que son nom
		// ne dirait plus après le figeage (A11).
		for (const b of boutons()) b.classList.remove('dpl-case--choisie');
		montrer(null, false);
	}

	majCases();

	return {
		racine: widget,
		reponse,
		juste: () => corrigerDeplacement(ex, reponse()).juste,
		verify,
		reveler,
		vider() {
			choisie = null;
			majCases();
		},
		poser(r) {
			if (r.nature !== 'suivre') return;
			choisie = r.case;
			if (r.case) itinerante = r.case;
			majCases();
		},
		viser() {
			bouton(itinerante)?.focus();
		},
	};
}
