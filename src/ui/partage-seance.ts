/* ============================================================
   Séance partagée (#734) — les écrans ENFANT d'un envoi reçu par lien.

   Accueil → séance (une fiche, les fiches d'un bilan, ou le runner « une question à la
   fois » du mode de la leçon) → fin. Le premier passage
   terminé est FIGÉ et produit le lien de résultat ; le même lien rouvert sur le même
   profil propose de recopier ce résultat ou de s'entraîner sans rien envoyer.

   Partis pris de rendu (avis designer-ux-enfant et specialiste-troubles-apprentissage,
   cadrage du lot) :
   - un seul bouton principal par écran ;
   - « Je ne sais pas » est une CASE À COCHER par question, pas un bouton d'action : c'est
     un état de la question, visible et réversible. Taper dans le champ la décoche ;
   - l'écran de fin REMPLACE la fiche : transmettre d'abord, la correction ensuite, à la
     demande. Une correction lue d'abord fait oublier de renvoyer ;
   - le lien de résultat n'est pas affiché comme texte à lire : un champ d'une ligne,
     sélectionné en entier au toucher, repli du copier-coller quand le presse-papiers
     n'est pas accessible.

   Ce que l'écran garantit, et où :
   - aucune exception ne finit en écran blanc : tout échec devient l'écran de refus
     (critère 29) ;
   - la correction n'est posée qu'APRÈS que le résultat est figé (critère 17) ;
   - pas de chrono, pas de modale de récompense (critères 8 et 23) ;
   - la correction passe par les mêmes fonctions que la fiche ordinaire (critère 11).

   Une leçon dont le mode se joue dans un runner d'écran se joue ici dans CE runner, avec
   les exercices de l'envoi (`runner-partage.ts` : ce qui change par rapport au jeu
   libre). L'écran garde la main sur tout le reste : le repère, la région d'annonce qui
   survit aux questions, le figeage, le journal et la fin. La correction d'une séance en
   runner est une LISTE (énoncé, réponse, attendu, statut), le contenu même du résultat
   (arbitrage du mainteneur) : redessiner chaque widget figé coûterait un rendu par format.

   Une DICTÉE se joue de la même façon, un mot à la fois (`dictee-partage.ts`). Sans voix
   française, elle ne démarre pas (critère 12) : l'accueil le dit, rien n'est écrit, et il
   se corrige de lui-même si la voix arrive après lui. Une voix perdue en cours de séance
   l'arrête sans rien garder, comme un abandon (critère 16).
   ============================================================ */
import { decoderEnvoi, type Envoi } from '../core/partage/envoi';
import { encoderResultat, type Resultat } from '../core/partage/resultat';
import {
	figerResultat,
	nouvelleCapture,
	noterReponse,
	type Capture,
} from '../core/partage/capture';
import { nouvelIdentifiant } from '../core/partage/liens';
import type { RaisonRefus } from '../core/partage/codec';
import {
	changerPseudo,
	MODE_PARTAGE,
	type JeuRunner,
	passageTermine,
	premierPassage,
	preparerPassage,
	normaliserPseudo,
	pseudoParDefaut,
	pseudoValide,
	statutItem,
	statutDeplacement,
	statutPotence,
	terminerPremierPassage,
	type BlocPassage,
	type ChampCorrige,
	type ItemDictee,
	type ItemPassage,
	type Passage,
	type RaisonInjouable,
} from '../core/partage/passage';
import type { ItemCapture } from '../core/partage/capture';
import type { StatutReponse } from '../core/partage/resultat';
import {
	createRenderContext,
	nommerCasesInconnues,
	renderItem,
	withLessonId,
	type RenderContext,
} from '../core/items';
import { ttsAttr } from '../core/tts-text';
import { formatReponseRevelee } from '../core/nombres';
import { attribut, html, joindre, VIDE, type SafeHtml } from '../core/html';
import { scoreItems } from '../core/scoring';
import { activeProfile } from '../core/profiles';
import { icon } from './icon';
import { capterErreur } from './erreur-capture';
import { analyserResultatPosee, saisieLisibleItem } from '../core/erreur-representation';
import { journalGrillesCm1 } from './posee-cm1';
import { blocCorrection, brancherPotence, hotePotenceHTML, type Potence } from './potence';
import {
	bindDeplacement,
	hoteDeplacementHTML,
	type DeplacementController,
} from './deplacement-vue';
import type { ReponseDeplacement } from '../core/deplacement-lecon';
import { corrigerDivision, egaliteDivision, type SaisieDivision } from '../core/division-posee';
import { bindConsigneTts } from './consigne-tts';
import { annoncer, causeRefus, copierTexte, urlDuLien } from './lien-partage';
import {
	afficherChoixAuTrou,
	champsIllisibles,
	lireSaisies,
	marquerChamps,
	rattacherMarqueAuChoix,
	signalerSaisiesIllisibles,
} from './session';
import { goHome, setCurrentLessonId, setCurrentMode, setRenderCtx, setToolbar } from './navigation';
import { itemsResultatHTML } from './partage-resultat';
import type { ErreurRunner, JeuSeance, SeanceRunner } from './runner-partage';
import type { TypeRunner } from '../core/exercise';
import type { SchoolLevel } from '../core/catalog';
import { jouerPartageQcm } from './lecon-qcm';
import { jouerPartageTuiles } from './lecon-tuiles';
import { jouerPartageOrdre } from './lecon-ordre';
import { jouerPartageTri } from './lecon-tri';
import { jouerPartageAppariement } from './lecon-appariement';
import { jouerPartageClicMot } from './lecon-clic-mot';
import { jouerPartageQcmMulti } from './lecon-qcm-multi';
import { jouerPartageTableau } from './lecon-tableau';
import { jouerPartageDroiteGraduee } from './lecon-droite-graduee';
import { jouerPartageDeplacement } from './lecon-deplacement';
import { jouerPartageDivisionPosee } from './lecon-division-posee';
import { jouerPartagePosee } from './lecon-posee';
import { jouerPartageProbleme } from './lecon-probleme';
import { jouerPartageDictee } from './dictee-partage';
import {
	annoncerVoix,
	causeSansVoix,
	focusRepris,
	oublierVoix,
	sansVoix,
	sansVoixHTML,
	statutVoixHTML,
	surveillerVoix,
} from './partage-voix';
import { ID_DICTEE_ENVOYEE } from '../core/orthographe/lessons';

/* Runner de chaque type, en séance partagée. Table typée sur `TypeRunner` : un type
   déclaré « runner » dans `JEU_PAR_TYPE` sans sa séance partagée ne compile pas, comme
   la table `RUNNERS` du jeu libre (`navigation.ts`). */
const RUNNERS_PARTAGE: Record<TypeRunner, (s: SeanceRunner) => void> = {
	qcm: jouerPartageQcm,
	tuilesNombre: jouerPartageTuiles,
	tuilesOrdre: jouerPartageOrdre,
	tuilesTri: jouerPartageTri,
	appariement: jouerPartageAppariement,
	clicMot: jouerPartageClicMot,
	qcmMulti: jouerPartageQcmMulti,
	tableauConversion: jouerPartageTableau,
	droiteGraduee: jouerPartageDroiteGraduee,
	deplacement: jouerPartageDeplacement,
	probleme: jouerPartageProbleme,
	divisionPosee: jouerPartageDivisionPosee,
	posed: jouerPartagePosee,
};

type PassageOk = Extract<Passage, { ok: true }>;

interface SeanceEnCours {
	envoi: Envoi;
	blocs: BlocPassage[];
	/** Rejeu après un premier passage : rien n'est figé ni envoyé (critère 15). */
	entrainement: boolean;
	ctx: RenderContext;
	/** Potences d'un bilan (#816), par question ; vide dans un runner. */
	potences: Map<HTMLElement, Potence>;
	/** Grilles d'un bilan (#762), par question ; vide dans un runner. */
	deplacements: Map<HTMLElement, DeplacementController>;
	capture: Capture;
	finie: boolean;
	/** Erreurs notées par un runner, journalisées à la fin du passage seulement : rien
	 *  n'est écrit si l'enfant quitte avant (la fiche, elle, ne corrige qu'à la fin). */
	erreurs: ErreurRunner[];
}

let seance: SeanceEnCours | null = null;

/* Jeton du décodage en cours : le décodage est asynchrone, et l'enfant peut avoir changé
   d'écran avant qu'il aboutisse. Un résultat arrivé après coup est jeté. */
let jeton = 0;

/** Une séance est-elle en cours, non terminée ? La quitter perd ce qui a été répondu
 *  (rien n'est repris) : `main.ts` demande alors confirmation, comme pour le sprint. */
export const partageEnCours = (): boolean => !!seance && !seance.finie;

/** Oublie la séance et annule un décodage en vol (appelé à chaque changement d'écran). */
export function partageCleanup(): void {
	jeton++;
	seance = null;
	oublierVoix();
}

/* ---------- Entrée : décodage, puis accueil, « déjà fait » ou refus ---------- */

export async function afficherEnvoi(code: string, el: HTMLElement): Promise<void> {
	const mien = ++jeton;
	el.innerHTML = html`<section class="partage-ecran" aria-busy="true">
      <p class="partage-texte">Ouverture de l'exercice…</p>
    </section>`.balisage;
	const dec = await decoderEnvoi(code).catch(() => ({
		ok: false as const,
		raison: 'illisible' as const,
	}));
	if (mien !== jeton) return;
	if (!dec.ok) {
		afficherRefus(el, dec.raison);
		return;
	}
	try {
		const passage = preparerPassage(dec.valeur);
		if (!passage.ok) {
			afficherRefus(el, passage.raison);
			return;
		}
		const deja = premierPassage(passage.envoi.id);
		if (deja) afficherDejaFait(el, passage, deja);
		else afficherAccueil(el, passage);
	} catch {
		// Un envoi conforme au schéma qui fait lever le rendu : refus propre plutôt qu'un
		// écran à moitié rempli (critère 29).
		afficherRefus(el, 'schema');
	}
}

/* Cause du refus, pour l'adulte (repliée sous « Pour l'adulte ») : l'enfant n'y peut
   rien, l'adulte doit pouvoir diagnostiquer — le plus souvent un lien coupé par une
   messagerie. */
const CAUSES_PASSAGE: Record<RaisonInjouable, string> = {
	lecon:
		"Une leçon de cet exercice n'existe pas dans cette version de Ludaskia. Mettez l'application à jour.",
	format: "Ce type d'exercice ne peut pas encore être joué depuis un lien.",
};

function cause(raison: RaisonRefus | RaisonInjouable): string {
	return raison === 'lecon' || raison === 'format'
		? CAUSES_PASSAGE[raison]
		: causeRefus(raison, 'envoi');
}

function afficherRefus(el: HTMLElement, raison: RaisonRefus | RaisonInjouable): void {
	seance = null;
	el.innerHTML = html`<section id="partageRefus" class="partage-ecran partage-refus">
      <h2 class="partage-titre" tabindex="-1">${icon('question')} Ce lien ne marche pas.</h2>
      <p class="partage-texte">Ce n'est pas de ta faute. Demande à la personne qui te l'a envoyé de te le renvoyer.</p>
      <details class="partage-adulte">
        <summary>Pour l'adulte</summary>
        <p>${cause(raison)}</p>
      </details>
      <button type="button" id="partageRetour" class="partage-btn partage-btn-principal">${icon('house')} Retour à l'accueil</button>
    </section>`.balisage;
	el.querySelector('#partageRetour')!.addEventListener('click', goHome);
	focusTitre(el);
}

function afficherAccueil(el: HTMLElement, p: PassageOk, annonce?: string): void {
	const muet = sansVoix(!!p.dictee);
	const consigne = p.dictee
		? html`<p class="partage-texte">Mets le son : tu vas entendre chaque mot.</p>`
		: VIDE;
	el.innerHTML = html`<section id="partageAccueil" class="partage-ecran">
      <p class="partage-surtitre">${icon('bookmark')} Exercice envoyé</p>
      <h2 class="partage-titre" tabindex="-1">${p.envoi.libelle}</h2>
      <p class="partage-encart">${icon('eye')}<span>La personne qui t'a envoyé cet exercice verra tes réponses.</span></p>
      ${statutVoixHTML(!!p.dictee)}
      ${
				muet
					? html`${sansVoixHTML('Tu pourras le faire plus tard : rouvre le lien quand le son marchera.')}
      <button type="button" id="partageRetour" class="partage-btn partage-btn-principal">${icon('house')} Retour à l'accueil</button>`
					: html`${consigne}
      <p class="partage-texte">Réponds comme tu peux. Si tu ne sais pas, coche « Je ne sais pas » : c'est une vraie réponse.</p>
      <button type="button" id="partageCommencer" class="partage-btn partage-btn-principal">Commencer</button>`
			}
    </section>`.balisage;
	el.querySelector('#partageCommencer')?.addEventListener('click', () => demarrer(el, p, false));
	el.querySelector('#partageRetour')?.addEventListener('click', goHome);
	surveillerVoix(el, !!p.dictee, (dispo) =>
		afficherAccueil(el, p, dispo ? 'Le son marche : tu peux commencer.' : 'Le son ne marche plus.'),
	);
	apresRendu(el, annonce);
}

function afficherDejaFait(
	el: HTMLElement,
	p: PassageOk,
	resultat: Resultat,
	annonce?: string,
): void {
	// Sans voix, recopier le résultat reste possible ; s'entraîner à une dictée, non.
	const muet = sansVoix(!!p.dictee);
	el.innerHTML = html`<section id="partageDejaFait" class="partage-ecran">
      <p class="partage-surtitre">${icon('bookmark')} Exercice envoyé</p>
      <h2 class="partage-titre" tabindex="-1">${p.envoi.libelle}</h2>
      <p class="partage-texte">Tu as déjà fait cet exercice.</p>
      ${statutVoixHTML(!!p.dictee)}
      <div class="partage-pile">
        <button type="button" id="partageRecopier" class="partage-btn partage-btn-principal">
          <span>Recopier mon résultat</span>
          <span class="partage-btn-sous">Pour le redonner à la personne qui t'a envoyé cet exercice.</span>
        </button>
        ${
					muet
						? VIDE
						: html`<button type="button" id="partageEntrainer" class="partage-btn partage-btn-secondaire">
          <span>M'entraîner</span>
          <span class="partage-btn-sous">Rien n'est envoyé.</span>
        </button>`
				}
      </div>
      ${muet ? sansVoixHTML("Pour t'entraîner, rouvre le lien quand le son marchera.") : VIDE}
    </section>`.balisage;
	el.querySelector('#partageRecopier')!.addEventListener('click', () => {
		oublierVoix();
		el.innerHTML = repereHTML(p.envoi, false).balisage;
		afficherFin(el, resultat, null);
	});
	el.querySelector('#partageEntrainer')?.addEventListener('click', () => demarrer(el, p, true));
	surveillerVoix(el, !!p.dictee, (dispo) =>
		afficherDejaFait(
			el,
			p,
			resultat,
			dispo ? "Le son marche : tu peux t'entraîner." : 'Le son ne marche plus.',
		),
	);
	apresRendu(el, annonce);
}

/* Fin du rendu d'un écran d'entrée : le focus sur son titre (sauf exception, cf.
   `focusRepris`), puis l'annonce d'un changement de voix. */
function apresRendu(el: HTMLElement, annonce?: string): void {
	if (focusRepris(annonce)) focusTitre(el);
	annoncerVoix(el, annonce);
}

/* La voix s'est tue PENDANT la dictée. Rien n'est figé ni journalisé : une saisie faite
   dans le silence n'est pas une faute d'orthographe (#391), et le premier passage reste à
   faire (critère 16). La séance est oubliée : quitter ne demande plus confirmation, il
   n'y a plus rien à perdre. */
function afficherSilence(el: HTMLElement, s: SeanceEnCours): void {
	if (seance !== s || s.finie) return;
	seance = null;
	const suite = s.entrainement
		? "Pour t'entraîner, rouvre le lien quand le son marchera."
		: 'Tu pourras le recommencer : rouvre le lien quand le son marchera.';
	el.innerHTML = html`<section id="partageSilence" class="partage-ecran">
      <h2 class="partage-titre" tabindex="-1">${icon('speaker')} La dictée a besoin du son</h2>
      <p class="partage-texte">${causeSansVoix()}</p>
      <p class="partage-texte">${suite}</p>
      <button type="button" id="partageRetour" class="partage-btn partage-btn-principal">${icon('house')} Retour à l'accueil</button>
    </section>`.balisage;
	el.querySelector('#partageRetour')!.addEventListener('click', goHome);
	focusTitre(el);
}

/* ---------- La séance ---------- */

/* Repère de séance (critère 7) : seul élément qui change par rapport au jeu libre, avec
   l'ABSENCE du chrono. Icône + texte, jamais la couleur seule. En entraînement, il dit
   que rien ne part : l'enfant ne cherche pas un lien qui ne viendra pas. Focalisable : il
   reçoit le focus au début de la séance (cf. `demarrer`). */
function repereHTML(envoi: Envoi, entrainement: boolean): SafeHtml {
	const quoi = entrainement ? "Entraînement : rien n'est envoyé" : 'Exercice envoyé';
	return html`<p id="partageRepere" tabindex="-1" class="partage-repere${entrainement ? ' partage-repere-entrainement' : ''}">${icon('bookmark')}<span class="partage-repere-quoi">${quoi}</span><span class="partage-repere-libelle">${envoi.libelle}</span></p>`;
}

function demarrer(el: HTMLElement, p: PassageOk, entrainement: boolean): void {
	oublierVoix();
	if (p.dictee) {
		// Une voix partie entre l'accueil et le geste n'est pas un cas à part : le premier
		// mot ne se fait pas entendre, et l'écran de silence prend la place.
		demarrerDictee(el, p, p.dictee, entrainement);
		return;
	}
	if (p.runner && p.envoi.nature === 'lecon') {
		demarrerEnRunner(el, p, p.runner, entrainement);
		return;
	}
	const ctx = createRenderContext();
	setRenderCtx(ctx);
	setCurrentMode(MODE_PARTAGE);
	setCurrentLessonId(null);
	// Après la pose du mode : `setToolbar` en dérive `session-active` (pied de page masqué).
	setToolbar({ verify: false, home: true, profile: false });
	const items = p.blocs.flatMap((b) => b.items);
	seance = {
		envoi: p.envoi,
		blocs: p.blocs,
		entrainement,
		ctx,
		potences: new Map(),
		deplacements: new Map(),
		capture: nouvelleCapture(items.map((i) => i.capture)),
		finie: false,
		erreurs: [],
	};
	let rang = 0;
	const fiches = joindre(
		p.blocs.map((b) => {
			const lignes = withLessonId(ctx, b.lecon.id, () =>
				joindre(b.items.map((ip) => itemHTML(ip, rang++, ctx))),
			);
			// Titre de bloc annoncé comme un titre : un bilan enchaîne plusieurs fiches, et la
			// navigation par titres est le seul repère d'un lecteur d'écran entre elles.
			return html`<div class="fiche partage-fiche">
          <div class="fiche-head"><p class="fiche-title partage-bloc-titre" role="heading" aria-level="3">${b.titre}</p></div>
          <p class="consigne-line"${ttsAttr(b.consigne)}>${b.consigne}</p>
          <div class="conj-list">${lignes}</div>
        </div>`;
		}),
	);
	// L'astuce de la fiche ordinaire (« tu peux laisser vide ») serait fausse ici : un champ
	// vide et « je ne sais pas » ne disent pas la même chose à l'encadrant (critère 9).
	el.innerHTML = html`${repereHTML(p.envoi, entrainement)}
    <div id="partageFiche">
      <p class="astuce-vide partage-astuce">${icon('feather')}<span>Tu ne sais pas ? Coche « Je ne sais pas ».</span></p>
      <div class="page">${fiches}</div>
      <div class="partage-actions">
        <p id="partageSeuil" class="partage-seuil" role="status" aria-live="polite"></p>
        <button type="button" id="partageFini" class="partage-btn partage-btn-principal">J'ai fini</button>
      </div>
    </div>`.balisage;
	brancherQuestions(el, items, seance.potences, seance.deplacements);
	el.querySelector('#partageFini')!.addEventListener('click', () => terminer(el));
	bindConsigneTts(el);
	// Focus sur le repère, pas sur le premier champ (relecture a11y) : sur tablette, un champ
	// focalisé ouvre le clavier virtuel avant que l'enfant ait lu la consigne, et une fiche
	// qui commence par un QCM n'a pas de champ à viser.
	el.querySelector<HTMLElement>('#partageRepere')?.focus({ preventScroll: true });
	window.scrollTo({ top: 0, behavior: 'smooth' });
}

/* Le rendu de la fiche ordinaire (`renderItem`), QCM compris : ses choix sont des boutons
   radio (`qcmChoixHTML`), et ceux d'un QCM à trou viennent se placer dans la phrase
   (`qcmTrouHTML`, #777). */
function itemHTML(ip: ItemPassage, rang: number, ctx: RenderContext): SafeHtml {
	const d = ip.item.division;
	// Une grille (#762, D14) : la vraie grille, où l'enfant touche la case d'arrivée.
	const grille = ip.item.deplacement?.exercice;
	const corps = d
		? hotePotenceHTML(d)
		: grille
			? hoteDeplacementHTML(grille, `p${rang}`)
			: renderItem(ip.item, ctx);
	// Nom de la case : l'énoncé, pas un numéro que rien n'affiche. Sur un bilan, un lecteur
	// d'écran entendrait sinon trente fois « Je ne sais pas » sans savoir de quelle question.
	// Une case d'égalité à trous (#826) y est dite « case », pas « carré blanc » (R3 du 30/12).
	// Une grille (#762, A10) fait exception : son énoncé est celui du journal, une description
	// complète écrite pour l'encadrant. Lu sur chaque case à cocher, il noierait le choix ; la
	// grille juste au-dessus dit déjà de quoi il s'agit.
	const quoi = grille
		? `question ${rang + 1}`
		: nommerCasesInconnues(ip.capture.enonce) || `question ${rang + 1}`;
	const nom = `Je ne sais pas : ${quoi}`;
	return html`<div class="conj-op partage-item"${attribut('data-index', rang)}>
      ${corps}
      <label class="partage-jnsp"><input type="checkbox"${attribut('aria-label', nom)}><span>Je ne sais pas</span></label>
    </div>`;
}

const PLACEHOLDER_JNSP = 'Je ne sais pas';

/* « Je ne sais pas » et les choix de QCM, question par question.
   Cocher met la saisie DE CÔTÉ et vide les champs (une seule réponse par question) ;
   décocher la restitue. Taper dans un champ décoche : un enfant de 8 ans ne fera pas le
   lien « il faut d'abord décocher », et un champ désactivé qui ne réagit pas au doigt le
   ferait se croire bloqué (avis designer). */
function brancherQuestions(
	el: HTMLElement,
	items: readonly ItemPassage[],
	potences: Map<HTMLElement, Potence>,
	deplacements: Map<HTMLElement, DeplacementController>,
): void {
	el.querySelectorAll<HTMLElement>('.partage-item').forEach((question, rang) => {
		const caseJnsp = question.querySelector<HTMLInputElement>('.partage-jnsp input')!;
		const champs = () => [
			...question.querySelectorAll<HTMLInputElement>('input:not([type="checkbox"]):not(.div-case)'),
		];
		const visibles = () =>
			[...question.querySelectorAll<HTMLInputElement>('input.ans')].filter(
				(c) => c.type !== 'hidden' && !c.classList.contains('posee-cell'),
			);
		let deCote: { valeur: string; coche: boolean }[] | null = null;
		let potenceDeCote: SaisieDivision | null = null;
		let grilleDeCote: ReponseDeplacement | null = null;
		const quitterJnsp = () => {
			question.classList.remove('partage-item-jnsp');
			for (const c of visibles()) c.removeAttribute('placeholder');
		};
		// Le trou d'un QCM à trou (#777) suit les boutons : vidé quand ils sont décochés,
		// rempli de nouveau quand la saisie mise de côté est restituée.
		const majTrous = () => {
			for (const c of question.querySelectorAll<HTMLInputElement>('input.ans[type="hidden"]'))
				afficherChoixAuTrou(c);
		};
		/* L'enfant répond : « Je ne sais pas » ne vaut plus, ce qui était de côté non plus. */
		const repondre = () => {
			if (!caseJnsp.checked) return;
			caseJnsp.checked = false;
			deCote = null;
			potenceDeCote = null;
			grilleDeCote = null;
			quitterJnsp();
		};
		const racine = question.querySelector<HTMLElement>('.div-potence');
		const division = items[rang]?.item.division;
		const potence =
			racine && division
				? brancherPotence(racine, division, {
						onChange: repondre,
						onFin: (complete) => {
							if (complete) allerQuestionSuivante(el, question);
							else potences.get(question)?.viser();
						},
					})
				: null;
		if (potence) potences.set(question, potence);
		const exGrille = items[rang]?.item.deplacement?.exercice;
		const racineGrille = question.querySelector<HTMLElement>('.dpl-widget');
		const grille =
			racineGrille && exGrille
				? bindDeplacement(racineGrille, exGrille, { onState: () => {}, onChange: repondre })
				: null;
		if (grille) deplacements.set(question, grille);
		caseJnsp.addEventListener('change', () => {
			if (caseJnsp.checked) {
				potenceDeCote = potence?.saisie() ?? null;
				potence?.vider();
				grilleDeCote = grille?.reponse() ?? null;
				grille?.vider();
				deCote = champs().map((c) => ({ valeur: c.value, coche: c.checked }));
				for (const c of champs()) {
					if (c.type === 'radio') c.checked = false;
					else c.value = '';
				}
				majTrous();
				question.classList.add('partage-item-jnsp');
				for (const c of visibles()) c.placeholder = PLACEHOLDER_JNSP;
				return;
			}
			const gardes = deCote;
			deCote = null;
			if (gardes)
				champs().forEach((c, i) => {
					if (c.type === 'radio') c.checked = gardes[i]?.coche ?? false;
					else c.value = gardes[i]?.valeur ?? '';
				});
			if (potenceDeCote) potence?.poser(potenceDeCote);
			potenceDeCote = null;
			if (grilleDeCote) grille?.poser(grilleDeCote);
			grilleDeCote = null;
			majTrous();
			quitterJnsp();
		});
		question.addEventListener('input', (e) => {
			if (e.target !== caseJnsp) repondre();
		});
	});
}

/* Entrée sur la dernière case d'une potence (#816) : la question suivante, sinon « J'ai fini ».
   Le parcours des autres champs est celui de la fiche (`ui/session.ts`). */
function allerQuestionSuivante(el: HTMLElement, question: HTMLElement): void {
	const questions = [...el.querySelectorAll<HTMLElement>('.partage-item')];
	const suivante = questions[questions.indexOf(question) + 1];
	const cible =
		suivante?.querySelector<HTMLElement>(
			'.div-chiffre:not(:disabled), .div-case, input:not([type="hidden"])',
		) ?? el.querySelector<HTMLElement>('#partageFini');
	cible?.focus();
}

const MESSAGE_SEUIL =
	'Il reste des questions sans réponse. Réponds-y, ou coche « Je ne sais pas ».';

/* `lignes` : multiplication posée CM1 fausse (#800), une entrée de journal par ligne fausse
   (et l'addition), comme sur la fiche ordinaire ; division posée (#816), une par étape. */
type Verdict = {
	statut: StatutReponse;
	saisie: string;
	lignes?: { text: string; donnee: string; attendue: string }[];
};

function terminer(el: HTMLElement): void {
	const s = seance;
	if (!s || s.finie) return;
	const inputs = [...el.querySelectorAll<HTMLInputElement>('#partageFiche input.ans')];
	// Même refus que la fiche ordinaire pour une saisie qui n'est pas un nombre (critère 11).
	const illisibles = champsIllisibles(inputs, s.ctx.items);
	if (illisibles.length) {
		signalerSaisiesIllisibles(illisibles);
		return;
	}
	const scored = lireSaisies(inputs, s.ctx.items);
	const { statuses } = scoreItems(scored);
	const parId = new Map(scored.map((x) => [x.id, x]));
	const questions = [...el.querySelectorAll<HTMLElement>('.partage-item')];
	const items = s.blocs.flatMap((b) => b.items);
	const verdicts = questions.map((question, i): Verdict => {
		const jnsp = question.querySelector<HTMLInputElement>('.partage-jnsp input')!.checked;
		const pot = s.potences.get(question);
		const division = items[i]?.item.division;
		if (pot && division) return statutPotence(division, pot.saisie(), jnsp);
		const grille = s.deplacements.get(question);
		const exGrille = items[i]?.item.deplacement?.exercice;
		if (grille && exGrille) return statutDeplacement(exGrille, grille.reponse(), jnsp);
		const champs = [...question.querySelectorAll<HTMLInputElement>('input.ans')].map(
			(inp): ChampCorrige => {
				const lu = parId.get(inp.id);
				const pos = lu?.item?.posedResult?.pos;
				return {
					saisie: lu?.saisie ?? '',
					correct: statuses[inp.id] === 'correct',
					...(pos !== undefined ? { pos } : {}),
				};
			},
		);
		const verdict = statutItem(champs, jnsp);
		const posed = items[i]?.item.posed;
		if (verdict.statut !== 'faux' || !posed) return verdict;
		if (posed.variante !== 'cm1') {
			// Opération posée CE2 (#808, critère 11) : l'adulte lit le RÉSULTAT écrit, jamais
			// mêlé aux chiffres des lignes intermédiaires (qui n'ont pas de rang) ; une ligne
			// fausse ou vide sous un résultat juste le dit, comme au journal de la fiche.
			const resultat = champs.flatMap((c) => (c.pos === undefined ? [] : [{ ...c, pos: c.pos }]));
			const lignes = champs.filter((c) => c.pos === undefined);
			return {
				...verdict,
				saisie: analyserResultatPosee(resultat, lignes).donnee || '(incomplet)',
			};
		}
		if (posed.op !== 'x') return verdict;
		// Multiplication CM1 (#800) : l'adulte lit le RÉSULTAT écrit (les lignes n'en font pas
		// partie), et le journal reçoit une entrée par ligne fausse, par le même découpage que
		// la fiche ordinaire (`journalGrillesCm1`), sur les champs lus de cette question.
		const lus = [...question.querySelectorAll<HTMLInputElement>('input.ans')].flatMap((inp) => {
			const lu = parId.get(inp.id);
			return lu ? [lu] : [];
		});
		const resultat = statutItem(
			champs.filter((c) => c.pos !== undefined),
			false,
		);
		return {
			...verdict,
			saisie: resultat.saisie || '(incomplet)',
			lignes: journalGrillesCm1(lus)[0]?.entrees ?? [],
		};
	});
	if (!passageTermine(verdicts.map((v) => v.statut))) {
		// Rien n'est figé, la fiche reste : le premier passage n'est pas consommé. L'enfant est
		// mené à la première question sans réponse — le message ne dit pas laquelle.
		annoncer(el.querySelector<HTMLElement>('#partageSeuil')!, MESSAGE_SEUIL);
		const premiere = questions[verdicts.findIndex((v) => v.statut === 'vide')];
		const pot = premiere && s.potences.get(premiere);
		const grille = premiere && s.deplacements.get(premiere);
		if (pot) pot.viser();
		else if (grille) grille.viser();
		else
			premiere
				?.querySelector<HTMLInputElement>('input:not([type="hidden"])')
				?.focus({ preventScroll: true });
		premiere?.scrollIntoView({ behavior: 'smooth', block: 'center' });
		return;
	}
	verdicts.forEach((v, i) => {
		if (v.statut !== 'vide')
			noterReponse(s.capture, i, {
				statut: v.statut,
				saisie: saisieLisibleItem(items[i].item, v.saisie),
			});
	});
	// Le résultat est figé AVANT que la correction soit posée (critère 17).
	const resultat = s.entrainement ? null : figerPremierPassage(s);
	s.finie = true;
	const fiche = el.querySelector<HTMLElement>('#partageFiche');
	try {
		journaliser(items, verdicts, s.envoi.niveau);
		marquerChamps(inputs, statuses, s.ctx.items);
		revelerQuestions(questions, verdicts);
		corrigerPotences(questions, items, verdicts, s.potences);
		corrigerGrilles(questions, verdicts, s.deplacements);
		figerFiche(el);
	} catch {
		// La correction est un confort ; le lien de résultat, lui, doit sortir quoi qu'il
		// arrive : on passe à l'écran de fin sans fiche corrigée.
		fiche?.remove();
		if (resultat) afficherFin(el, resultat, null);
		else afficherFinEntrainement(el, null);
		return;
	}
	if (resultat) afficherFin(el, resultat, fiche);
	else afficherFinEntrainement(el, fiche);
}

function figerPremierPassage(s: SeanceEnCours): Resultat {
	const o = {
		pseudo: pseudoParDefaut(activeProfile().name),
		date: Date.now(),
		id: nouvelIdentifiant(),
	};
	try {
		return terminerPremierPassage(s.envoi, s.capture, o);
	} catch {
		// Stockage indisponible : l'enfant a fini, son lien doit sortir quand même.
		return figerResultat(s.capture, { envoi: s.envoi, ...o });
	}
}

/* Journal d'erreurs (#391, critère 25) : une entrée par question fausse ou passée par
   « je ne sais pas » (marquée « n'a pas essayé », comme #467). Entraînement compris :
   tout chemin qui corrige une réponse d'enfant journalise. `niveau` = classe de l'envoi (#573) :
   la séance se joue à la classe choisie par l'adulte qui l'a composée, pas à celle que suit
   le profil qui la passe. */
function journaliser(
	items: ItemPassage[],
	verdicts: Verdict[],
	niveau: SchoolLevel | undefined,
): void {
	verdicts.forEach((v, i) => {
		if (v.statut !== 'faux' && v.statut !== 'jnsp') return;
		const ip = items[i];
		if (v.lignes?.length) {
			for (const e of v.lignes)
				capterErreur({ ...e, lessonId: ip.capture.lecon, mode: MODE_PARTAGE, niveau });
			return;
		}
		capterErreur({
			text: ip.capture.enonce,
			donnee: v.statut === 'jnsp' ? '' : saisieLisibleItem(ip.item, v.saisie),
			attendue: ip.capture.attendue,
			lessonId: ip.capture.lecon,
			mode: MODE_PARTAGE,
			sansTentative: v.statut === 'jnsp',
			niveau,
		});
	});
}

/* Ce que `marquerChamps` ne fait pas, parce que la fiche ordinaire n'en a pas besoin :
   une question passée par « je ne sais pas » a ses champs VIDES, donc ni marque ni
   réponse révélée ; or c'est précisément là que l'enfant a demandé à savoir. On révèle
   la réponse, sans croix : ce n'est pas une faute (même ton que #467). Le champ d'un QCM
   étant caché, la marque est rattachée au groupe de choix, comme dans `marquerChamps`. */
function revelerQuestions(questions: HTMLElement[], verdicts: Verdict[]): void {
	questions.forEach((question, i) => {
		if (verdicts[i].statut === 'jnsp') {
			for (const inp of question.querySelectorAll<HTMLInputElement>('input.ans')) {
				const mark = question.querySelector<HTMLElement>(`.mark[data-for="${inp.id}"]`);
				if (!mark) continue;
				const revelee = formatReponseRevelee(inp.dataset.attendue ?? inp.dataset.answer ?? '');
				mark.className = 'mark revelee';
				mark.id = `${inp.id}-mark`;
				mark.innerHTML = html`<span class="sol">→ ${revelee}</span>`.balisage;
				if (inp.type === 'hidden') rattacherMarqueAuChoix(inp, mark);
				else inp.setAttribute('aria-describedby', mark.id);
			}
		}
	});
}

/* Potences d'un bilan (#816) : marques et étape à revoir, comme en leçon ; après « je ne sais
   pas », l'égalité de la division seule, sans marque. Blocs muets : la correction s'ouvre
   d'un coup, et plusieurs régions live se couperaient la parole. */
function corrigerPotences(
	questions: HTMLElement[],
	items: readonly ItemPassage[],
	verdicts: readonly Verdict[],
	potences: ReadonlyMap<HTMLElement, Potence>,
): void {
	questions.forEach((question, i) => {
		const pot = potences.get(question);
		const d = items[i]?.item.division;
		if (!pot || !d) return;
		pot.figer();
		question.querySelector('.div-aide')?.remove();
		if (verdicts[i].statut === 'vide') return;
		if (verdicts[i].statut === 'jnsp') {
			const egalite = egaliteDivision(d.dividende, d.diviseur);
			pot.racine.insertAdjacentHTML(
				'afterend',
				html`<p class="div-egalite"><span>La réponse : </span><strong>${egalite}</strong></p>`
					.balisage,
			);
			return;
		}
		const c = corrigerDivision(d.dividende, d.diviseur, pot.saisie());
		pot.marquer(c);
		pot.racine.insertAdjacentElement('afterend', blocCorrection(c, { muet: true }));
	});
}

/* Grilles d'un bilan (#762) : le trajet tracé, coche et croix (`verify()`), ou le trajet
   seul après « je ne sais pas » (`reveler()`), comme en leçon. Une grille laissée vide
   reste telle quelle, comme une potence vide. Le figeage suit (`figerFiche`). */
function corrigerGrilles(
	questions: HTMLElement[],
	verdicts: readonly Verdict[],
	grilles: ReadonlyMap<HTMLElement, DeplacementController>,
): void {
	questions.forEach((question, i) => {
		const grille = grilles.get(question);
		const statut = verdicts[i].statut;
		if (!grille || statut === 'vide') return;
		if (statut === 'jnsp') grille.reveler();
		else grille.verify();
	});
}

/* La fiche corrigée ne se modifie plus : le résultat est figé, et une saisie retouchée
   effacerait la marque qu'on vient de poser. Cases et choix restent ATTEIGNABLES au
   clavier (`aria-disabled` plutôt que `disabled`) : l'enfant au lecteur d'écran doit
   pouvoir relire ce qu'il avait coché. */
function figerFiche(el: HTMLElement): void {
	const fiche = el.querySelector<HTMLElement>('#partageFiche');
	if (!fiche) return;
	fiche.querySelectorAll<HTMLInputElement>('input').forEach((c) => {
		if (c.type === 'checkbox' || c.type === 'radio') c.setAttribute('aria-disabled', 'true');
		else c.readOnly = true;
	});
	const bloquer = (e: Event) => {
		const cible = e.target;
		if (cible instanceof HTMLElement && cible.getAttribute('aria-disabled') === 'true')
			e.preventDefault();
	};
	fiche.addEventListener('click', bloquer, true);
	fiche.addEventListener(
		'keydown',
		(e) => {
			if (e.key.startsWith('Arrow')) bloquer(e);
		},
		true,
	);
	fiche.querySelectorAll<HTMLButtonElement>('button').forEach((b) => (b.disabled = true));
	fiche.querySelector('.partage-actions')?.remove();
	fiche.querySelector('.partage-astuce')?.remove();
	// Titre de la correction, focalisé quand elle s'affiche (« Voir ma correction ») : le
	// bouton qui la révèle disparaît, et le focus ne doit pas retomber sur la page.
	const entete = document.createElement('div');
	entete.className = 'partage-correction-entete';
	entete.innerHTML =
		html`<h2 id="partageCorrection" class="partage-titre" tabindex="-1">Ta correction</h2>
      <p class="partage-texte">La réponse attendue est écrite à côté de chaque erreur et de chaque « Je ne sais pas ».</p>`.balisage;
	fiche.prepend(entete);
}

/* ---------- La séance dans un runner, ou la dictée ---------- */

/* La séance ouverte, et ce que l'écran donne au jeu « une question à la fois » qui la joue
   (runner de leçon ou dictée). */
interface CadreSeance {
	s: SeanceEnCours;
	jeu: JeuSeance;
}

/* Le repère et la région d'annonce sont rendus ICI, hors du conteneur que le jeu réécrit
   à chaque question : le repère reste visible d'un bout à l'autre (critère 7), et une
   région live recréée à chaque question ne serait pas annoncée de façon fiable. */
function ouvrirCadre(
	el: HTMLElement,
	p: PassageOk,
	captures: ItemCapture[],
	entrainement: boolean,
): CadreSeance {
	setCurrentMode(MODE_PARTAGE);
	setCurrentLessonId(null);
	setToolbar({ verify: false, home: true, profile: false });
	const s: SeanceEnCours = {
		envoi: p.envoi,
		blocs: p.blocs,
		entrainement,
		ctx: createRenderContext(),
		potences: new Map(),
		deplacements: new Map(),
		capture: nouvelleCapture(captures),
		finie: false,
		erreurs: [],
	};
	seance = s;
	el.innerHTML = html`${repereHTML(p.envoi, entrainement)}
    <p id="partageAnnonce" class="sr-only" role="status" aria-live="polite" aria-atomic="true"></p>
    <div id="partageRunner"></div>`.balisage;
	const region = el.querySelector<HTMLElement>('#partageAnnonce')!;
	return {
		s,
		jeu: {
			scene: el.querySelector<HTMLElement>('#partageRunner')!,
			noter: (index, r) => {
				if (seance !== s || s.finie) return;
				const notee = noterReponse(s.capture, index, {
					statut: r.statut,
					saisie: r.saisie,
					...(r.attendue !== undefined ? { attendue: r.attendue } : {}),
				});
				if (notee) s.erreurs.push(...r.erreurs);
			},
			terminer: () => terminerEnRunner(el, s),
			annoncer: (texte) => annoncer(region, texte),
		},
	};
}

function demarrerEnRunner(
	el: HTMLElement,
	p: PassageOk,
	jeu: JeuRunner,
	entrainement: boolean,
): void {
	if (p.envoi.nature !== 'lecon') return;
	const items = p.blocs.flatMap((b) => b.items);
	const cadre = ouvrirCadre(
		el,
		p,
		items.map((i) => i.capture),
		entrainement,
	);
	RUNNERS_PARTAGE[jeu.type]({
		...cadre.jeu,
		lesson: p.blocs[0].lecon,
		mode: jeu.mode,
		niveau: p.envoi.niveau,
		exercices: p.envoi.blocs[0].exercices,
	});
	// Même départ que la fiche : focus sur le repère, qui dit où l'on est.
	el.querySelector<HTMLElement>('#partageRepere')?.focus({ preventScroll: true });
	window.scrollTo({ top: 0, behavior: 'smooth' });
}

/* La dictée garde le focus que son premier mot pose sur le champ, comme la dictée du jeu
   libre (#702) : le mot est dicté dès l'arrivée, et il n'y a rien à lire avant d'écrire. */
function demarrerDictee(
	el: HTMLElement,
	p: PassageOk,
	dictee: ItemDictee[],
	entrainement: boolean,
): void {
	const cadre = ouvrirCadre(
		el,
		p,
		dictee.map((i) => i.capture),
		entrainement,
	);
	jouerPartageDictee({
		...cadre.jeu,
		mots: dictee.map((i) => i.mot),
		lecon: (p.envoi.nature === 'dictee' && p.envoi.lecon) || ID_DICTEE_ENVOYEE,
		silence: () => afficherSilence(el, cadre.s),
	});
	window.scrollTo({ top: 0, behavior: 'smooth' });
}

/* Après la dernière question. Comme la fiche : le résultat est figé AVANT que la
   correction existe (critère 17), et le lien sort même si le journal ou la liste échouent. */
function terminerEnRunner(el: HTMLElement, s: SeanceEnCours): void {
	if (seance !== s || s.finie) return;
	const resultat = s.entrainement ? null : figerPremierPassage(s);
	s.finie = true;
	el.innerHTML = repereHTML(s.envoi, s.entrainement).balisage;
	try {
		journaliserRunner(s.erreurs, s.envoi.niveau);
	} catch {
		// Le journal est un confort pour l'adulte : il ne doit coûter ni le lien ni la correction.
	}
	let correction: HTMLElement | null;
	try {
		// En entraînement, rien n'est gardé : la liste se lit sur la capture figée à la volée.
		const lu =
			resultat ??
			figerResultat(s.capture, { envoi: s.envoi, pseudo: '', date: Date.now(), id: '' });
		correction = correctionRunner(el, lu);
	} catch {
		el.querySelector('#partageCorrectionRunner')?.remove();
		correction = null;
	}
	if (resultat) afficherFin(el, resultat, correction);
	else afficherFinEntrainement(el, correction);
}

/* Journal d'erreurs (critère 25) : les entrées notées par le runner, à la granularité de
   son format, sous le mode « séance partagée ». Entraînement compris, comme la fiche. Même
   classe que la fiche : celle de l'envoi (#573). */
function journaliserRunner(
	erreurs: readonly ErreurRunner[],
	niveau: SchoolLevel | undefined,
): void {
	for (const e of erreurs) capterErreur({ ...e, mode: MODE_PARTAGE, niveau });
}

/* La correction d'une séance en runner : la liste des réponses du résultat, comme
   l'adulte la lira, avec les mots de l'enfant. Même enveloppe que la fiche corrigée
   (titre focalisable `#partageCorrection`), pour que l'écran de fin la traite pareil. */
function correctionRunner(el: HTMLElement, r: Resultat): HTMLElement {
	const bloc = document.createElement('div');
	bloc.id = 'partageCorrectionRunner';
	bloc.className = 'partage-correction-runner';
	bloc.innerHTML = html`<div class="partage-correction-entete">
        <h2 id="partageCorrection" class="partage-titre" tabindex="-1">Ta correction</h2>
        <p class="partage-texte">Sous chaque question, tu vois ta réponse et la réponse attendue.</p>
      </div>
      <ol class="resultat-items" id="partageCorrectionItems">${itemsResultatHTML(r, 'enfant')}</ol>`.balisage;
	el.appendChild(bloc);
	return bloc;
}

/* ---------- Fin ---------- */

/* Insère un écran de fin au-dessus de la fiche (ou à la suite, sans fiche) et y met le
   focus. */
function insererEcran(
	el: HTMLElement,
	id: string,
	contenu: SafeHtml,
	fiche: HTMLElement | null,
): HTMLElement {
	const section = document.createElement('section');
	section.id = id;
	section.className = 'partage-ecran';
	section.innerHTML = contenu.balisage;
	el.insertBefore(section, fiche);
	section.querySelector('#partageAccueilFin')?.addEventListener('click', goHome);
	focusTitre(section);
	window.scrollTo({ top: 0, behavior: 'smooth' });
	return section;
}

/* Écran de fin d'un premier passage (critère 13), ou de sa recopie (critère 15, sans
   fiche ni correction). `fiche` : la fiche corrigée, masquée jusqu'à « Voir ma
   correction ». */
function afficherFin(el: HTMLElement, resultat: Resultat, fiche: HTMLElement | null): void {
	if (fiche) fiche.hidden = true;
	const natif = typeof navigator.share === 'function';
	const section = insererEcran(
		el,
		'partageFin',
		html`<h2 class="partage-titre" tabindex="-1">${icon('check-circle')} Bravo, tu as fini !</h2>
      <p class="partage-texte">Il reste une chose à faire : renvoyer ton lien à la personne qui t'a donné cet exercice.</p>
      <label class="partage-label" for="partagePseudo">Ton prénom ou ton pseudo</label>
      <input id="partagePseudo" class="partage-pseudo" maxlength="30" autocomplete="off" spellcheck="false" aria-describedby="partagePseudoAide"${attribut('value', resultat.pseudo)}>
      <p id="partagePseudoAide" class="partage-aide" aria-live="polite">${AIDE_PSEUDO}</p>
      <label class="partage-label" for="partageLien">Ton lien de résultat</label>
      <input id="partageLien" class="partage-lien" readonly>
      <div class="partage-boutons">
        ${natif ? html`<button type="button" id="partagePartager" class="partage-btn partage-btn-principal" disabled>${icon('export')} Partager</button>` : VIDE}
        <button type="button" id="partageCopier" class="partage-btn ${natif ? 'partage-btn-secondaire' : 'partage-btn-principal'}" disabled>Copier le lien</button>
      </div>
      <p id="partageCopie" class="partage-copie" role="status" aria-live="polite"></p>
      ${fiche ? html`<button type="button" id="partageVoirCorrection" class="partage-btn partage-btn-secondaire">${icon('eye')} Voir ma correction</button>` : VIDE}
      <button type="button" id="partageAccueilFin" class="partage-btn partage-btn-lien">${icon('house')} Retour à l'accueil</button>`,
		fiche,
	);
	brancherLien(section, resultat);
	section.querySelector('#partageVoirCorrection')?.addEventListener('click', (e) => {
		if (!fiche) return;
		fiche.hidden = false;
		(e.currentTarget as HTMLElement).remove();
		fiche.querySelector<HTMLElement>('#partageCorrection')?.focus({ preventScroll: true });
		fiche.scrollIntoView({ behavior: 'smooth', block: 'start' });
	});
}

const AIDE_PSEUDO =
	'Tu peux écrire des lettres, des chiffres, des espaces, des apostrophes et des tirets.';
const AIDE_PSEUDO_VIDE = 'Écris ton prénom ou ton pseudo pour fabriquer ton lien.';
const AIDE_PSEUDO_REFUSE =
	"Ce caractère n'est pas permis. Tu peux écrire des lettres, des chiffres, des espaces, des apostrophes et des tirets.";

/* Le lien de résultat suit le pseudo : il est refait à chaque frappe, sinon l'enfant
   copierait un lien qui porte l'ancien nom. Un pseudo hors liste blanche (critère 39)
   désactive la copie et le partage, et l'aide le dit en mots, pas par la couleur. Un champ
   VIDE n'est pas une erreur : quand le prénom du profil n'a pas pu être prérempli,
   l'écran ne s'ouvre pas sur un reproche, il demande. */
function brancherLien(section: HTMLElement, resultat: Resultat): void {
	const champ = section.querySelector<HTMLInputElement>('#partagePseudo')!;
	const lien = section.querySelector<HTMLInputElement>('#partageLien')!;
	const copier = section.querySelector<HTMLButtonElement>('#partageCopier')!;
	const partager = section.querySelector<HTMLButtonElement>('#partagePartager');
	const copie = section.querySelector<HTMLElement>('#partageCopie')!;
	const aide = section.querySelector<HTMLElement>('#partagePseudoAide')!;
	let url = '';
	let version = 0;
	const activer = (oui: boolean) => {
		copier.disabled = !oui;
		if (partager) partager.disabled = !oui;
	};
	const refaire = async () => {
		const mienne = ++version;
		const pseudo = normaliserPseudo(champ.value);
		const valide = pseudoValide(pseudo);
		const refuse = !valide && pseudo !== '';
		champ.setAttribute('aria-invalid', String(refuse));
		aide.classList.toggle('partage-aide-erreur', refuse);
		const texteAide = refuse ? AIDE_PSEUDO_REFUSE : pseudo === '' ? AIDE_PSEUDO_VIDE : AIDE_PSEUDO;
		if (aide.textContent !== texteAide) aide.textContent = texteAide;
		copie.textContent = '';
		url = '';
		lien.value = '';
		activer(false);
		if (!valide) return;
		const r = changerPseudo(resultat.envoi.id, pseudo) ?? { ...resultat, pseudo };
		try {
			const code = await encoderResultat(r);
			if (mienne !== version) return;
			url = urlDuLien('resultat', code);
			lien.value = url;
			activer(true);
		} catch {
			if (mienne === version) annoncer(copie, 'Cet appareil ne sait pas fabriquer le lien.');
		}
	};
	champ.addEventListener('input', () => void refaire());
	lien.addEventListener('focus', () => lien.select());
	copier.addEventListener('click', () => void copierLien(url, lien, copie));
	partager?.addEventListener('click', () => {
		if (!url) return;
		navigator.share({ title: `Mes réponses : ${resultat.envoi.libelle}`, url }).catch(() => {
			// Feuille de partage refermée sans choisir : rien à dire.
		});
	});
	void refaire();
}

/* Copie du lien. Faute de presse-papiers, la consigne d'appui long. La confirmation RESTE
   affichée : un message qui s'efface en deux secondes, un enfant ne le voit pas. */
async function copierLien(url: string, lien: HTMLInputElement, copie: HTMLElement): Promise<void> {
	if (!url) return;
	const ok = await copierTexte(url, lien);
	annoncer(
		copie,
		ok
			? 'Lien copié ! Tu peux le coller dans un message.'
			: 'Appuie longuement sur le lien pour le copier.',
	);
}

function afficherFinEntrainement(el: HTMLElement, fiche: HTMLElement | null): void {
	insererEcran(
		el,
		'partageFinEntrainement',
		html`<h2 class="partage-titre" tabindex="-1">${icon('check-circle')} Bravo, tu as fini l'entraînement !</h2>
      <p class="partage-texte">Rien n'a été envoyé. Ta correction est juste en dessous.</p>
      <button type="button" id="partageAccueilFin" class="partage-btn partage-btn-secondaire">${icon('house')} Retour à l'accueil</button>`,
		fiche,
	);
}

/* ---------- Utilitaires ---------- */

/* Focus sur le titre de chaque écran : un lecteur d'écran annonce où l'on est arrivé. */
function focusTitre(racine: ParentNode): void {
	racine.querySelector<HTMLElement>('.partage-titre')?.focus({ preventScroll: true });
}
