/* ============================================================
   Séance partagée (#734) — schéma de chaque format d'EXERCICE dans un lien.

   La table est typée `{ [K in Exercise['type']]: … }` : ajouter un format à
   l'union `Exercise` sans y déclarer son schéma casse `npm run typecheck`
   (critère 35). `tests/partage-gate.test.ts` refait la vérification à
   l'exécution, sur le source de l'union, pour que `npm test` la signale aussi.
   Et `objet` exige un schéma pour CHAQUE champ d'un format : un champ ajouté à un
   format existant casse aussi le typecheck, au lieu de disparaître du lien.

   Les invariants entre champs (`verifier`) sont ceux que les runners SUPPOSENT :
   un index de mot qui tombe dans la phrase, une réponse qui figure parmi les
   choix. Faux, ils lèveraient une erreur chez l'enfant au lieu d'un refus propre
   du lien (critère 29).
   ============================================================ */
import type {
	CalculEtape,
	ChoiceView,
	CorrectionSaisie,
	Exercise,
	ListeACocher,
	ProblemeEtape,
	TableauColonne,
	TacheDeplacement,
} from '../exercise';
import {
	dansGrille,
	estDeFamille,
	issueVersCible,
	memeCase,
	simuler,
	type CaseGrille,
	type Grille,
} from '../deplacement';
import {
	booleen,
	chaine,
	entier,
	facultatif,
	liste,
	nombre,
	objet,
	parmi,
	refuser,
	tuple,
	union,
	type Schema,
} from './schema';
import { fragment } from './fragments';
import { MOTIF_MOT } from './textes';
import {
	decimalesDe,
	depasseLesMilliers,
	resultatCentiemes,
	type OperationRang,
} from '../changement-rang';

export type SchemasExercice = { [K in Exercise['type']]: Schema<Extract<Exercise, { type: K }>> };

type Ex<K extends Exercise['type']> = Extract<Exercise, { type: K }>;

/* ---------- Pièces communes ---------- */

/** Texte libre d'un énoncé : borné, sans contrôle (cf. `chaine`). L'échappement à
 *  l'affichage fait le reste — un `<` est une réponse valable en numération. */
const texte = (max: number) => chaine({ max });
const nonVide = (max: number) => chaine({ min: 1, max });

const question = texte(600);
const reponse = texte(200);
const parle = texte(1000);
const explication = texte(1000);
const consigne = texte(300);

const valeur = nombre(-1e12, 1e12);
const intervalle = tuple<[number, number]>(valeur, valeur);

/** Opération × / ÷ par 10 ou 100 (#756), telle que le tableau de correction sait la montrer
 *  (`core/changement-rang.ts`) : une case par rang, des milliers aux centièmes. L'opérande et
 *  le résultat restent sous 10 000 (1 000 000 centièmes), et le résultat tombe sur un nombre
 *  ENTIER de centièmes (3,25 ÷ 100 = 0,0325 n'a pas de case). `decimales`, qui se déduit de
 *  l'opérande, sert de contrôle de cohérence du lien. */
const changementRang = objet<OperationRang>(
	{
		centiemes: entier(1, 999999),
		decimales: parmi(0, 1, 2),
		op: parmi('x', ':'),
		par: parmi(10, 100),
	},
	(o, chemin) => {
		const r = resultatCentiemes(o);
		if (!Number.isInteger(r) || depasseLesMilliers(r))
			refuser(chemin, 'résultat hors du tableau de correction');
		if (o.decimales !== decimalesDe(o.centiemes))
			refuser(chemin, "décimales qui ne disent pas l'écriture de l'opérande");
	},
);

const vueChoix = objet<ChoiceView>({ html: fragment, label: nonVide(200) });

/** Ce que porte une liste à cocher (#802), en plus de ses propositions. */
const listeACocher = objet<ListeACocher>({
	justifications: liste(nonVide(300), { min: 1, max: 8 }),
	bravo: nonVide(600),
	consignePapier: nonVide(300),
	corrigePapier: nonVide(600),
});

/** Mot de l'atelier d'orthographe (formats `motCache`, `tuiles`, `dictee`). */
const motOrtho = chaine({ min: 1, max: 40, motif: MOTIF_MOT });
/** Autres formes justes d'un mot (#797 : « il balaye » à côté de « il balaie »). Bornées : un
 *  verbe n'en a jamais plus d'une par personne dans le lexique. */
const autresFormes = facultatif(liste(motOrtho, { min: 1, max: 4 }));

const calculEtape = objet<CalculEtape>({
	op: parmi('+', '-', 'x', ':'),
	a: valeur,
	b: valeur,
	uniteA: facultatif(parmi('euro')),
	uniteB: facultatif(parmi('euro')),
	deA: facultatif(entier(0, 3)),
	deB: facultatif(entier(0, 3)),
});

const etape = objet<ProblemeEtape>({
	question: nonVide(300),
	answer: valeur,
	calcul: facultatif(calculEtape),
	unite: facultatif(parmi('euro')),
});

/** Correction rédigée d'une saisie fausse (#758). Elle voyage dans le lien pour que
 *  l'envoi revienne identique, même si la séance partagée ne l'affiche pas (arbitrage du
 *  29/12/2026 : fiche et révision seulement). Deux erreurs prévues par leçon aujourd'hui,
 *  quatre de marge. */
const correctionSaisie = objet<CorrectionSaisie>({
	generale: nonVide(600),
	ciblees: facultatif(
		liste(objet<{ reponse: string; texte: string }>({ reponse, texte: nonVide(600) }), {
			max: 4,
		}),
	),
});

const colonne = objet<TableauColonne>({
	unite: nonVide(8),
	nom: nonVide(40),
	transit: booleen,
	chiffres: chaine({ max: 4, motif: /^[0-9]*$/ }),
});

/* ---------- Invariants ---------- */

const contient = (liste: readonly string[], v: string) => liste.includes(v);

function intervalleOuvert(i: [number, number] | undefined, chemin: string): void {
	if (i && !(i[0] < i[1])) refuser(chemin, 'intervalle vide ou inversé');
}

const memesElements = (a: readonly string[], b: readonly string[]) =>
	a.length === b.length && [...a].sort().join('\u0000') === [...b].sort().join('\u0000');

/** Les tuiles d'un mot contiennent-elles chacune de ses lettres, autant de fois qu'il le
 *  faut ? Inclusion et non égalité : des lettres en trop (distracteurs) restent un
 *  exercice faisable ; une lettre manquante, non. Découpage NFC, comme `lettresDuMot`. */
function contientLesLettres(tuiles: readonly string[], mot: string): boolean {
	const reste = [...tuiles];
	for (const lettre of Array.from(mot.normalize('NFC'))) {
		const i = reste.indexOf(lettre);
		if (i < 0) return false;
		reste.splice(i, 1);
	}
	return true;
}

/* ---------- Déplacement sur grille (#762) ---------- */

const caseGrille = objet<CaseGrille>({ col: entier(0, 5), lig: entier(0, 5) });
const instruction = parmi(
	'haut',
	'bas',
	'gauche',
	'droite',
	'avance',
	'tourneGauche',
	'tourneDroite',
);
const suiteInstructions = liste(instruction, { min: 1, max: 10 });

const tacheDeplacement = union<'nature', TacheDeplacement>('nature', {
	suivre: objet<Extract<TacheDeplacement, { nature: 'suivre' }>>({
		nature: parmi('suivre'),
		suite: suiteInstructions,
		arrivee: caseGrille,
	}),
	programmer: objet<Extract<TacheDeplacement, { nature: 'programmer' }>>({
		nature: parmi('programmer'),
		cible: caseGrille,
		max: entier(1, 10),
		exemple: suiteInstructions,
	}),
});

/** Invariants qu'un widget de grille suppose : cases dans la grille, cases interdites
 *  distinctes et libres, une famille d'instructions, une arrivée ou un exemple qui
 *  correspondent à la simulation. Pas d'exigence N = plus court + 2 (contrat § 5.3). */
function verifierDeplacement(e: Ex<'deplacement'>, chemin: string): void {
	const g: Grille = { colonnes: e.colonnes, lignes: e.lignes, interdites: e.interdites };
	const depart = { case: e.depart, orientation: e.orientation };
	if (!dansGrille(g, e.depart)) refuser(chemin, 'départ hors de la grille');
	if (e.famille === 'absolue' && e.orientation !== 'haut')
		refuser(chemin, 'flèches avec un robot qui ne regarde pas vers le haut');
	e.interdites.forEach((c, i) => {
		if (!dansGrille(g, c)) refuser(chemin, 'case interdite hors de la grille');
		if (memeCase(c, e.depart)) refuser(chemin, 'case interdite sur le départ');
		if (e.interdites.slice(0, i).some((x) => memeCase(x, c)))
			refuser(chemin, 'case interdite en double');
	});
	const t = e.tache;
	if (t.nature === 'suivre') {
		if (e.interdites.length > 0) refuser(chemin, 'case interdite dans un « suivre »');
		if (!estDeFamille(t.suite, e.famille)) refuser(chemin, 'instruction d’une autre famille');
		const sim = simuler(g, depart, t.suite);
		if (sim.arret.type !== 'fin') refuser(chemin, 'trajet qui sort de la grille');
		const fin = sim.etats[sim.etats.length - 1].case;
		if (!memeCase(fin, t.arrivee)) refuser(chemin, 'arrivée stockée fausse');
		if (memeCase(fin, e.depart)) refuser(chemin, 'arrivée sur le départ');
		return;
	}
	if (!dansGrille(g, t.cible)) refuser(chemin, 'étoile hors de la grille');
	if (memeCase(t.cible, e.depart)) refuser(chemin, 'étoile sur le départ');
	if (e.interdites.some((c) => memeCase(c, t.cible)))
		refuser(chemin, 'case interdite sur l’étoile');
	if (!estDeFamille(t.exemple, e.famille)) refuser(chemin, 'instruction d’une autre famille');
	if (t.exemple.length > t.max) refuser(chemin, 'exemple plus long que N');
	if (issueVersCible(simuler(g, depart, t.exemple), t.cible).type !== 'atteint')
		refuser(chemin, 'exemple qui n’atteint pas l’étoile');
}

/* ---------- La table ---------- */

export const SCHEMAS_EXERCICE: SchemasExercice = {
	text: objet<Ex<'text'>>(
		{
			type: parmi('text'),
			question,
			answer: reponse,
			// La lecture de l'heure accepte une cinquantaine d'écritures (« 5 h 00 », « 17:00 »…).
			answers: facultatif(liste(reponse, { max: 200 })),
			figure: facultatif(fragment),
			champHeure: facultatif(booleen),
			champRomain: facultatif(booleen),
			champDecimal: facultatif(booleen),
			decomposition: facultatif(booleen),
			egalite: facultatif(booleen),
			programme: facultatif(booleen),
			suite: facultatif(booleen),
			changementRang: facultatif(changementRang),
			parle: facultatif(parle),
			intervalle: facultatif(intervalle),
			correction: facultatif(correctionSaisie),
		},
		(e, chemin) => intervalleOuvert(e.intervalle, chemin),
	),
	qcm: objet<Ex<'qcm'>>(
		{
			type: parmi('qcm'),
			question,
			answer: reponse,
			choices: liste(reponse, { min: 1, max: 12 }),
			choicesView: facultatif(liste(vueChoix, { max: 12 })),
			choicesEmpilees: facultatif(booleen),
			figure: facultatif(fragment),
			explication: facultatif(explication),
			parle: facultatif(parle),
			consigne: facultatif(consigne),
			picto: facultatif(texte(10)),
			ttsItems: facultatif(booleen),
			variante: facultatif(parmi('ponctuation')),
			// Mot complet lu à la demande (#799) : un mot ou une courte forme conjuguée.
			ecoute: facultatif(texte(200)),
		},
		(e, chemin) => {
			if (!contient(e.choices, e.answer)) refuser(chemin, 'réponse absente des choix');
			if (e.choicesView && e.choicesView.length !== e.choices.length)
				refuser(chemin, 'vues et choix désalignés');
		},
	),
	qcmMulti: objet<Ex<'qcmMulti'>>(
		{
			type: parmi('qcmMulti'),
			question,
			propositions: liste(nonVide(300), { min: 2, max: 8 }),
			// Vide admis pour une liste à cocher (#802) : « aucun » y est une réponse. Sans
			// liste, au moins une bonne proposition (vérifié ci-dessous).
			correctes: liste(nonVide(300), { max: 8 }),
			figure: facultatif(fragment),
			parle: facultatif(parle),
			liste: facultatif(listeACocher),
		},
		(e, chemin) => {
			if (!e.correctes.every((c) => contient(e.propositions, c)))
				refuser(chemin, 'bonne réponse hors des propositions');
			if (!e.liste && e.correctes.length === 0) refuser(chemin, 'aucune bonne réponse');
			// Le runner lit la preuve d'un nombre à SA place dans la liste.
			if (e.liste && e.liste.justifications.length !== e.propositions.length)
				refuser(chemin, 'preuves et propositions désalignées');
		},
	),
	tuilesNombre: objet<Ex<'tuilesNombre'>>(
		{
			type: parmi('tuilesNombre'),
			question,
			answer: nonVide(60),
			tuiles: liste(nonVide(60), { min: 1, max: 12 }),
			parle: facultatif(parle),
			intervalle: facultatif(intervalle),
		},
		(e, chemin) => {
			if (!contient(e.tuiles, e.answer)) refuser(chemin, 'réponse absente des tuiles');
			intervalleOuvert(e.intervalle, chemin);
		},
	),
	tuilesOrdre: objet<Ex<'tuilesOrdre'>>(
		{
			type: parmi('tuilesOrdre'),
			question,
			tuiles: liste(nonVide(60), { min: 2, max: 20 }),
			ordre: liste(nonVide(60), { min: 2, max: 20 }),
			nature: facultatif(parmi('mots', 'nombres')),
			parle: facultatif(parle),
		},
		(e, chemin) => {
			if (!memesElements(e.tuiles, e.ordre)) refuser(chemin, 'ordre attendu ≠ tuiles montrées');
		},
	),
	tuilesTri: objet<Ex<'tuilesTri'>>({
		type: parmi('tuilesTri'),
		question,
		categories: tuple<[string, string]>(nonVide(60), nonVide(60)),
		mots: liste(objet({ mot: nonVide(60), cat: parmi(0, 1) }), { min: 1, max: 30 }),
		parle: facultatif(parle),
	}),
	appariement: objet<Ex<'appariement'>>({
		type: parmi('appariement'),
		question,
		paires: liste(objet({ gauche: nonVide(60), droite: nonVide(60) }), { min: 1, max: 12 }),
		intrus: facultatif(liste(nonVide(60), { max: 12 })),
		// Ce que porte la colonne de droite (#731) : des mots, ou des étiquettes de classe.
		// N'accorde que la formulation de l'aide, jamais la correction — un lien partagé qui
		// l'omettrait reste jouable, l'enfant lirait seulement la notice de l'autre geste.
		colonneDroite: facultatif(parmi('mots', 'etiquettes')),
		parle: facultatif(parle),
	}),
	clicMot: objet<Ex<'clicMot'>>(
		{
			type: parmi('clicMot'),
			tokens: liste(nonVide(60), { min: 1, max: 80 }),
			cibleIndices: liste(entier(0, 79), { min: 1, max: 20 }),
			consigne,
			explication,
			parle,
			cibleLabel: facultatif(texte(100)),
			explicationNommeCible: facultatif(booleen),
			segment: facultatif(booleen),
			// Repère de la cible (#777, critère 27) : le repli écrit de la séance partagée le
			// cite, comme la fiche ordinaire.
			ancre: facultatif(nonVide(60)),
			// Face papier (#757) : sans effet à l'écran, mais l'exercice la porte, donc le
			// lien aussi (un schéma fermé refuserait sinon tout exercice des compléments).
			papier: facultatif(parmi('souligner')),
		},
		(e, chemin) => {
			if (e.cibleIndices.some((i) => i >= e.tokens.length))
				refuser(chemin, 'cible hors de la phrase');
			if (new Set(e.cibleIndices).size !== e.cibleIndices.length)
				refuser(chemin, 'cible en double');
			// L'ancre désigne le groupe attendu (« le groupe nominal qui contient le mot … ») :
			// hors de la cible, elle en désignerait un autre. Même règle que la banque
			// (`gn`, data/francais/grammaire-groupe-nominal.ts), casse comprise.
			const ancre = e.ancre?.toLowerCase();
			if (ancre !== undefined && !e.cibleIndices.some((i) => e.tokens[i].toLowerCase() === ancre))
				refuser(chemin, 'ancre hors de la cible');
		},
	),
	droiteGraduee: objet<Ex<'droiteGraduee'>>(
		{
			type: parmi('droiteGraduee'),
			min: valeur,
			max: valeur,
			pas: nombre(1e-6, 1e12),
			graduations: liste(objet({ valeur, label: nonVide(40) }), { min: 2, max: 401 }),
			bornes: liste(objet({ valeur, label: nonVide(40) }), { max: 60 }),
			cible: valeur,
			cibleLabel: nonVide(40),
			consigne,
			explication,
			parle,
			pasLabel: nonVide(40),
		},
		(e, chemin) => {
			if (!(e.max > e.min) || (e.max - e.min) / e.pas > 400) refuser(chemin, 'axe invalide');
			if (!e.graduations.some((g) => g.valeur === e.cible))
				refuser(chemin, 'cible hors graduations');
		},
	),
	posed: objet<Ex<'posed'>>(
		{
			type: parmi('posed'),
			op: parmi('+', '-', 'x'),
			a: entier(0, 10_000_000),
			b: entier(0, 10_000_000),
			variante: facultatif(parmi('cm1')),
		},
		(e, chemin) => {
			if (e.op === '-' && e.a < e.b) refuser(chemin, 'soustraction négative');
			// Multiplication CM1 (#800) : jusqu'à 4 chiffres × 3 chiffres, les bornes de la
			// leçon — au-delà, la grille dépasserait le seuil des 25 cases (critère 14). Un
			// multiplicateur sans chiffre non nul n'a aucune ligne à poser.
			if (e.variante === 'cm1') {
				if (e.op !== 'x') refuser(chemin, 'variante CM1 hors multiplication');
				if (e.a > 9999 || e.b > 999) refuser(chemin, 'multiplication CM1 hors bornes');
				if (e.b < 1) refuser(chemin, 'multiplicateur nul');
			} else if (e.op === 'x' && e.b >= 100)
				refuser(chemin, 'multiplicateur à plus de deux chiffres');
		},
	),
	// Déplacement sur grille CM1 (#762) : grilles de 3 à 6 cases de côté, au plus 8 cases
	// interdites, suites de 1 à 10 instructions.
	deplacement: objet<Ex<'deplacement'>>(
		{
			type: parmi('deplacement'),
			famille: parmi('absolue', 'relative'),
			colonnes: entier(3, 6),
			lignes: entier(3, 6),
			depart: caseGrille,
			orientation: parmi('haut', 'droite', 'bas', 'gauche'),
			interdites: liste(caseGrille, { max: 8 }),
			tache: tacheDeplacement,
		},
		verifierDeplacement,
	),
	// Division posée CM1 (#801) : les bornes de la leçon, diviseur à un chiffre (critère 16).
	divisionPosee: objet<Ex<'divisionPosee'>>({
		type: parmi('divisionPosee'),
		dividende: entier(10, 9999),
		diviseur: entier(2, 9),
	}),
	tableauConversion: objet<Ex<'tableauConversion'>>(
		{
			type: parmi('tableauConversion'),
			question,
			answer: nonVide(40),
			answerUnit: nonVide(8),
			uniteConnue: nonVide(8),
			colonnes: liste(colonne, { min: 1, max: 12 }),
			virguleApres: facultatif(entier(0, 11)),
			virguleLibre: facultatif(booleen),
			parle: facultatif(parle),
		},
		(e, chemin) => {
			if (e.virguleApres !== undefined && e.virguleApres >= e.colonnes.length)
				refuser(chemin, 'virgule hors du tableau');
		},
	),
	probleme: objet<Ex<'probleme'>>(
		{
			type: parmi('probleme'),
			enonce: nonVide(1500),
			etapes: liste(etape, { min: 1, max: 4 }),
			parle,
			figure: facultatif(fragment),
			explication: facultatif(explication),
		},
		(e, chemin) => {
			// Un opérande « issu d'une étape » ne peut venir que d'une étape PRÉCÉDENTE.
			e.etapes.forEach((et, i) => {
				const { deA, deB } = et.calcul ?? {};
				if ((deA !== undefined && deA >= i) || (deB !== undefined && deB >= i))
					refuser(chemin, 'chaînage vers une étape suivante');
			});
		},
	),
	motCache: objet<Ex<'motCache'>>({
		type: parmi('motCache'),
		answer: motOrtho,
		answers: autresFormes,
	}),
	tuiles: objet<Ex<'tuiles'>>(
		{
			type: parmi('tuiles'),
			answer: motOrtho,
			lettres: liste(chaine({ min: 1, max: 4 }), { min: 1, max: 40 }),
		},
		(e, chemin) => {
			if (!contientLesLettres(e.lettres, e.answer))
				refuser(chemin, 'mot impossible à reconstituer');
		},
	),
	dictee: objet<Ex<'dictee'>>({
		type: parmi('dictee'),
		answer: motOrtho,
		commeDans: facultatif(texte(200)),
		answers: autresFormes,
	}),
};

export const schemaExercice: Schema<Exercise> = union<'type', Exercise>('type', SCHEMAS_EXERCICE);
