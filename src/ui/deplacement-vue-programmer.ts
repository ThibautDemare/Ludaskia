/* ============================================================
   Déplacements sur grille (#762) — le widget en « programmer ».
   ------------------------------------------------------------
   La grille (SVG `role="img"`), la suite à N emplacements, le compteur, la palette de la
   famille, les effacements, puis l'aide. Les commandes inactives passent par
   `aria-disabled` : le focus reste où il est, à N comme à 0. Après le verdict, les
   commandes disparaissent (styles) : la suite reste, avec sa case fautive, et la grille
   montre le trajet de l'enfant puis, s'il est faux, un chemin possible.
   ============================================================ */
import { INSTRUCTIONS, estVirage, type Instruction } from '../core/deplacement';
import {
	AIDE_FAMILLE,
	ANNONCES,
	LEGENDES,
	PHRASE_EXEMPLE,
	compteurTexte,
	corrigerDeplacement,
	ligneDepart,
	motInstruction,
	trajetLisible,
	type ExerciceProgrammer,
	type ReponseDeplacement,
	type ResultatDeplacement,
} from '../core/deplacement-lecon';
import type { TraceGrille } from '../core/figures/grille-deplacement';
import { attribut, html, joindre, VIDE, type SafeHtml } from '../core/html';
import {
	contenuCarte,
	plateauHTML,
	sceneCorrigee,
	type DeplacementController,
	type Legende,
	type OptionsDeplacement,
} from './deplacement-vue-commun';

/* ---------- Rendu ---------- */

function commandeHTML(i: Instruction): SafeHtml {
	const surPlace = estVirage(i) ? html`<span class="dpl-sur-place">sur place</span>` : VIDE;
	return html`<button type="button" class="dpl-cmd"${attribut('data-instruction', i)}>${contenuCarte(i)}${surPlace}</button>`;
}

/** La scène « programmer ». Seul id : celui du message « plein », préfixé par l'hôte. */
export function programmerHTML(ex: ExerciceProgrammer, prefixe: string): SafeHtml {
	const max = ex.tache.max;
	const emplacements = joindre(
		Array.from({ length: max }, () => html`<li class="dpl-emplacement" aria-hidden="true"></li>`),
	);
	const palette = joindre(INSTRUCTIONS[ex.famille].map(commandeHTML));
	return html`<div class="dpl-widget dpl-widget--programmer" data-nature="programmer"><p class="dpl-depart">${ligneDepart(ex)}</p><div class="dpl-zone">${plateauHTML(ex)}<div class="dpl-composition">
<ol class="dpl-suite" role="list" aria-label="Ta suite">${emplacements}</ol>
<p class="dpl-compteur">${compteurTexte(0, max)}</p>
<p class="dpl-plein"${attribut('id', `${prefixe}-plein`)} hidden>${ANNONCES.pleine(max)}</p>
<div${attribut('class', `dpl-palette dpl-palette--${ex.famille}`)} role="group" aria-label="Ajouter une instruction">${palette}</div>
<div class="dpl-effacements"><button type="button" class="dpl-effacer" aria-disabled="true">Effacer la dernière</button><button type="button" class="dpl-tout-effacer" aria-disabled="true">Tout effacer</button></div>
<p class="dpl-aide">${AIDE_FAMILLE[ex.famille]}</p>
</div></div><div class="dpl-resultat"></div></div>`;
}

/* ---------- Comportement ---------- */

export function bindProgrammer(
	widget: HTMLElement,
	ex: ExerciceProgrammer,
	opts: OptionsDeplacement,
): DeplacementController {
	const scene = sceneCorrigee(widget, ex, opts);
	const annoncer = (m: string): void => opts.annoncer?.(m);
	const max = ex.tache.max;
	let suite: Instruction[] = [];

	const reponse = (): ReponseDeplacement => ({ nature: 'programmer', suite: [...suite] });
	const emplacements = (): HTMLElement[] => [
		...widget.querySelectorAll<HTMLElement>('li.dpl-emplacement'),
	];

	function majSuite(): void {
		emplacements().forEach((li, k) => {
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
			li.innerHTML = contenuCarte(i).balisage;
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
		opts.onState(suite.length > 0);
		opts.onChange?.();
	}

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

	function verify(): ResultatDeplacement {
		const res = corrigerDeplacement(ex, reponse());
		const traces: TraceGrille[] = [];
		const legendes: Legende[] = [];
		if (suite.length > 0) {
			const t = scene.trace(suite, 'enfant');
			traces.push(t);
			legendes.push({ texte: LEGENDES.enfant, style: 'enfant' });
			// Carte de l'instruction fautive (sortie ou case interdite).
			const arret = t.arret;
			if (arret && arret.type !== 'fin')
				emplacements()[arret.index]?.classList.add('dpl-emplacement--fautive');
		}
		if (!res.juste) {
			// Avec le trajet de l'enfant : décalé, sans numéros (A3). Les deux passent souvent
			// par les mêmes cases, et leurs numéros se recouvriraient.
			const avecEnfant = traces.length > 0;
			traces.push({
				...scene.trace(ex.tache.exemple, 'exemple'),
				numeros: !avecEnfant,
				decale: avecEnfant,
			});
			legendes.push({ texte: LEGENDES.exemple, style: 'exemple' });
		}
		scene.dessiner(traces, []);
		const t = trajetLisible(ex, suite);
		const exemple = res.juste
			? undefined
			: `${LEGENDES.exemple} : ${ex.tache.exemple.map(motInstruction).join(', ')}.`;
		scene.ecrire(legendes, t.etapes, scene.conclusionApres(true, t.conclusion), exemple);
		return res;
	}

	function reveler(): void {
		const s = ex.tache.exemple;
		scene.dessiner([scene.trace(s, 'exemple')], []);
		const t = trajetLisible(ex, s);
		scene.ecrire(
			[{ texte: LEGENDES.exemple, style: 'exemple' }],
			t.etapes,
			t.conclusion,
			PHRASE_EXEMPLE,
		);
	}

	majSuite();

	return {
		racine: widget,
		reponse,
		juste: () => corrigerDeplacement(ex, reponse()).juste,
		verify,
		reveler,
		vider() {
			suite = [];
			majSuite();
		},
		poser(r) {
			if (r.nature !== 'programmer') return;
			suite = r.suite.filter((i) => INSTRUCTIONS[ex.famille].some((x) => x === i)).slice(0, max);
			majSuite();
		},
		viser() {
			widget.querySelector<HTMLButtonElement>('button.dpl-cmd')?.focus();
		},
	};
}
