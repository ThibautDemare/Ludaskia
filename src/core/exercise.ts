/* ============================================================
   Abstraction d'exercice : type générique + interface de génération/vérification.
   Utilisé par tous les types d'exercices (math, conjugaison, QCM, orthographe…).
   ============================================================ */
import { normalizeText } from './utils';
import type { IconName } from './icon-names';
import type { SchoolLevel } from './catalog';
import { type SafeHtml } from './html';
import type { OperationRang } from './changement-rang';
import type { CaseGrille, Direction, FamilleInstructions, Instruction } from './deplacement';

/** Affichage riche d'un choix de QCM (#200) : un fragment HTML/SVG DE CONFIANCE
    (généré par l'app, jamais une saisie utilisateur) et son libellé parlé pour
    l'accessibilité (lu par le lecteur d'écran / le TTS, jamais le balisage). */
export interface ChoiceView {
	html: SafeHtml;
	label: string;
}

/** Variante de PRÉSENTATION d'un QCM (#204), source unique du type (réutilisée par
    le runner et la révision). 'ponctuation' → trou en cadre pointillé + boutons-
    symboles. Petit enum fermé piloté par la donnée. */
export type QcmVariante = 'ponctuation';

/** Colonne d'un tableau de conversion (#394). L'ordre des colonnes est TOUJOURS
    grande→petite unité (position spatiale stable d'un exercice à l'autre, avis
    specialiste-troubles-apprentissage : retrouver une colonne par sa place mémorisée
    plutôt que par le décodage d'une abréviation proche — dam/dm, hg/kg). */
export interface TableauColonne {
	unite: string; // symbole affiché (« km », « hm », « dam », « m »)
	nom: string; // nom complet singulier (« kilomètre ») — en-tête visible + aria-label
	transit: boolean; // unité non exercée au niveau : en-tête démoté + case pointillés, mais saisissable
	chiffres: string; // chiffre(s) attendu(s) dans la case : 1 caractère, sauf la colonne de tête (1-2)
	// La colonne de tête est TOUJOURS la première (index 0) — inutile de la marquer.
}

/** Unité qui commande l'ÉCRITURE d'une valeur de sous-question (#542). Déclarée par le
    générateur, jamais devinée : un helper qui reconnaîtrait un prix « à sa tête » se
    tromperait sur la première mesure au dixième, et l'écriture monétaire n'est justement
    pas celle des autres décimaux (« 4,50 » toujours, « 3,5 m » jamais réécrit « 3,50 m »).
    Un enum fermé, et non un booléen : les mesures rejoindront la même porte le jour où
    elles auront besoin d'une graphie à elles. */
export type UniteEtape = 'euro';

/** Le calcul qui répond à une sous-question, dans les valeurs AFFICHÉES de l'énoncé
    (euros, mètres… — jamais les centimes ou les dixièmes internes). Ajouté pour l'étayage
    (#490) : sans lui, une résolution générée ne saurait que réciter les réponses, ce que la
    révélation (#467) montre déjà.

    OPTIONNEL, et c'est un refus explicite plutôt qu'un oubli : on ne le renseigne QUE
    lorsque le calcul est bien une opération à deux nombres dont le résultat EST la réponse
    de l'étape. Une division avec reste (« 17 ÷ 5 » ne fait pas 3) ou une durée décomposée
    en heures et minutes n'entrent pas dans ce moule ; leur étape reste sans calcul, et
    l'étayage se tait plutôt que d'énoncer une égalité fausse. */
export interface CalculEtape {
	op: '+' | '-' | 'x' | ':';
	a: number;
	b: number;
	/** Unité de chaque OPÉRANDE, séparément — et pas une unité pour tout le calcul (#542).
	    Une addition garde bien la même unité partout, mais une MULTIPLICATION mélange par
	    nature une quantité et un montant (« 3 stylos à 3,20 € »), et écrire « 3,00 × 3,20 »
	    serait faux. Invisible tant que les quantités sont entières (`formatEuros(3)` vaut
	    « 3 ») ; faux dès la première quantité décimale — constat de l'auteur-tests-logique,
	    qui a refusé la version « une unité par étape » de ce contrat. */
	uniteA?: UniteEtape;
	uniteB?: UniteEtape;
	/** Index de la sous-question DONT PROVIENT l'opérande, quand celui-ci n'est pas un
	    nombre de l'énoncé mais le résultat d'une étape précédente. C'est le chaînage d'un
	    problème à étapes, et il se DÉCLARE plutôt qu'il ne se devine : le retrouver en
	    comparant les valeurs marcherait par chance du calibrage actuel, annoncerait un
	    chaînage inexistant à la première coïncidence, et raterait celui d'un résultat
	    réutilisé transformé (constat de l'`auteur-tests-logique`). */
	deA?: number;
	deB?: number;
}

/** Une sous-question d'un problème (#199) : son intitulé, sa réponse numérique, et le
    calcul qui y mène quand il s'exprime simplement (#490). */
export interface ProblemeEtape {
	question: string; // ex. « Combien Léo a-t-il de billes maintenant ? »
	answer: number;
	calcul?: CalculEtape;
	/** Unité de la RÉPONSE de cette sous-question (#542) : posée par le générateur, elle
	    commande la graphie partout où la réponse s'affiche — case révélée, marque de
	    correction, journal encadrant, panneau d'étayage, repli fiche. */
	unite?: UniteEtape;
}

/** Lexique d'affichage du runner « problème » (#95). Permet à une leçon qui réutilise
    ce runner (ex. division avec reste) d'en adapter le vocabulaire sans toucher le
    runner. Défaut (si absent) = vocabulaire « problème » de #199. */
export interface ProbLexique {
	nom: string; // unité au singulier, capitalisée — progression « {nom} X / Y » (« Calcul »)
	nomPluriel: string; // unité au pluriel, minuscule — résultat « N {nomPluriel} réussis »
	badgeEtape?: boolean; // afficher le badge « Étape N » sur les sous-questions ? (défaut true)
}

/** Nature des éléments d'un rangement de suite (`tuilesOrdre`, #448) : des mots
 *  (ordre alphabétique, #108) ou des nombres (ordre croissant/décroissant). Pilote
 *  la formulation partagée (consigne du widget, aide contextuelle, aria-labels) et
 *  le séparateur de liste — jamais la logique de correction. */
export type NatureOrdre = 'mots' | 'nombres';

/** Séparateur de LISTE d'une suite rangée écrite en texte, accordé à sa nature
 *  (#448) : le POINT-VIRGULE pour des nombres, la virgule pour des mots. En français
 *  la virgule est le séparateur DÉCIMAL — « 450, 405 » se lirait comme un nombre à
 *  virgule. Source UNIQUE, partagée par les DEUX endroits où une suite se lit hors du
 *  widget : le repli texte du catalogue (fiche/bilan, lu par l'enfant) et le journal
 *  d'erreurs (espace encadrant, lu par le parent). Les avoir divergents faisait dire
 *  au même contenu deux choses différentes selon l'écran. */
export function separateurSuite(nature?: NatureOrdre): string {
	return nature === 'nombres' ? ' ; ' : ', ';
}

/** Ce que porte la colonne DROITE d'un appariement (#731) : des MOTS qui vont avec ceux
 *  de gauche (familles de mots, #392 — le défaut) ou des ÉTIQUETTES qu'on pose sur eux
 *  (les classes du groupe nominal : déterminant, nom, adjectif). Même geste, même widget,
 *  mais pas la même phrase à dire à l'enfant : « touche le mot qui va avec » décrirait
 *  une colonne de mots là où il n'y a que trois étiquettes. Pilote donc la FORMULATION
 *  (aide contextuelle du runner et de la révision), jamais la correction. */
export type ColonneDroiteAppariement = 'mots' | 'etiquettes';

/** Ce que porte une LISTE À COCHER (`qcmMulti` avec `liste`, #802) en plus des propositions.
 *  Tout est CALCULÉ puis STOCKÉ à la génération, jamais reconstruit au moment de corriger :
 *  le runner, la séance partagée et le papier lisent les mêmes phrases. */
export interface ListeACocher {
	/** Une phrase par proposition, ALIGNÉE sur `propositions` (même longueur, même ordre) :
	 *  la preuve, sans le libellé de tête. Pour un nombre à cocher, la phrase d'oubli
	 *  (« 39 est un multiple de 3, car 39 = 3 × 13. ») ; pour un nombre à laisser, la phrase
	 *  d'erreur (« 52 n'est pas un multiple de 3, car 52 = 3 × 17 + 1. Il reste 1. »). La
	 *  correction préfixe « Oublié : » ou « Coché à tort : » (`corrigerListe`). */
	justifications: string[];
	/** Message d'une liste juste, qui nomme les nombres à cocher (ou dit qu'il n'y en avait
	 *  aucun : sinon le retour serait vide). */
	bravo: string;
	/** Consigne de la feuille imprimée : le papier n'a ni case ni bouton, on y ENTOURE. */
	consignePapier: string;
	/** Corrigé imprimé : les nombres à entourer, ou « aucun ». */
	corrigePapier: string;
}

/** REPLI d'une liste à cocher hors de son runner (#802) : fiche, bilan guidé, révision,
 *  séance partagée, impression. Déclaré par la leçon, sur le modèle de `questionRelier` :
 *  le moteur ne sait pas de quoi parle la liste (des multiples de 3), la leçon si.
 *
 *  À l'écran, hors runner, il n'y a pas de grille à cocher : la liste devient UNE question
 *  oui/non sur UN de ses nombres, qui nomme le nombre ET la tâche (jamais un « Vrai ou faux ?
 *  39 » nu). Sur papier, la liste entière s'imprime et s'entoure. Les deux supports ont donc
 *  chacun leur consigne, et aucune n'est celle de la leçon, qui décrit le geste du runner
 *  (« Coche…, puis valide »). */
export interface RepliListe {
	/** Question oui/non sur `nombre`, pour la liste de consigne `consigne` (« 39 est-il un
	 *  multiple de 3 ? »). `undefined` si la consigne n'est pas l'une des siennes (lien
	 *  partagé d'une autre version) : le moteur pose alors une question générique. */
	question(consigne: string, nombre: string): string | undefined;
	/** Consigne de la question oui/non, à l'écran. */
	consigneEcran: string;
	/** Consigne d'une fiche IMPRIMÉE de listes, sans geste d'écran. */
	consigneFicheImprimee: string;
}

/** Correction RÉDIGÉE d'une saisie fausse (#758) : la phrase qui montre le calcul, là où
    la révélation seule (« ✗ → 5 ») ne dit pas comment on y arrivait. Calculée puis
    STOCKÉE à la génération, jamais reconstruite au moment de corriger : la fiche, la
    révision et le lien partagé lisent les mêmes phrases.

    `ciblees` : erreurs PRÉVUES par la leçon (« multiplier au lieu de diviser », « s'arrêter
    à la division »). Quand la saisie VAUT l'une de ces réponses (comparée comme un nombre),
    c'est son texte qui s'affiche à la place du texte général. Le choix vit dans
    `core/correction-saisie.ts` (`texteCorrection`), seul point de lecture. */
export interface CorrectionSaisie {
	generale: string;
	ciblees?: { reponse: string; texte: string }[];
}

// `parle` (#42) : texte LU à voix haute par le bouton « Écouter », quand
// l'énoncé affiché est télégraphique/symbolique et ne se lit pas tel quel
// (ex. « pouvoir · présent — je @ » → « Conjugue le verbe pouvoir au présent,
// avec je. »). Optionnel : si absent, la lecture dérive de l'énoncé affiché
// (core/tts-text → texteParle). Ne doit JAMAIS contenir la réponse ni un indice.
export type Exercise =
	// `figure` (#88) : fragment SVG optionnel (moteur core/figures.ts) affiché
	// au-dessus de la question — horloge, plus tard rectangle coté, polygone…
	// `champHeure` (#88) : la réponse est une heure « H h MM » → saisie en 2 champs
	// [heures] h [minutes] (item `kind: 'heure'`), fusionnés avant correction.
	// `intervalle` : numération « intercaler » — au CM1 aux grandes plages (#240) et au
	// CE2 sur toute sa plage (#446) — la réponse n'est plus une valeur unique mais TOUTE
	// valeur strictement comprise entre deux bornes [min, max] exclues (« un nombre entre
	// 610 000 et 620 000 »). `answer` reste une valeur valide (un exemple :
	// révélation/correction, mode tuiles). Absent ⇒ correction par comparaison à `answer`
	// (réponse unique) : c'est le cas de tous les autres exercices, intercalation exclue.
	// Propagé jusqu'à l'`Item` par `genLessonItem` (fiche, sprint, révision) et honoré par
	// `checkItemAnswer` ; les écrans de correction s'en servent aussi pour parler au
	// singulier INDÉFINI (« une réponse possible était X ») au lieu d'affirmer l'unicité.
	// `champRomain` (#717) : la réponse attendue est une ÉCRITURE ROMAINE (« XLVII »).
	// Drapeau porté par la donnée, pas deviné à la forme de la réponse — « DIX » est une
	// écriture romaine canonique parfaitement valide (509), et une leçon de français qui
	// répondrait « DIX » se verrait alors traitée comme de la numération romaine. Il
	// commande trois choses, toutes propagées jusqu'à l'`Item` : la mise en MAJUSCULES
	// de la saisie à la frappe, la correction insensible à la casse (arbitrage
	// mainteneur), et le feedback qui NOMME la règle enfreinte après une erreur.
	// `decomposition` : indice de PRÉSENTATION seul (ni la correction ni le champ n'en
	// dépendent). L'énoncé est une somme « N = t1 + t2 + … » (ou « t1 + … = @ »), que la
	// fiche rend terme par terme sans jamais couper un terme en fin de ligne
	// (`decompositionHTML`, core/items.ts). Absent ⇒ énoncé rendu d'un bloc, comme avant.
	// `egalite` et `programme` (#826) : deux autres indices de PRÉSENTATION, même régime que
	// `decomposition` (ni la correction ni le champ n'en dépendent). `egalite` : l'énoncé est
	// « □ + 25 = 80, donc □ = @ » (ou une lettre) ; l'écran et le papier dessinent le champ À
	// LA PLACE de la case, ou « n = [case] » sous l'égalité (`egaliteHTML`). `programme` :
	// l'énoncé est « Nombre de départ : 5. Ajoute 2. … ? @ » ; rendu en liste numérotée
	// (`programmeHTML`). `suite` (R4 du 30/12) : l'énoncé est « t0 ; t1 ; t2 ; t3 ; @ » ; le
	// dernier terme et le champ restent ensemble (`suiteHTML`). Le texte linéaire reste
	// celui du journal et du nom du champ.
	// `champDecimal` (#756) : le champ ouvre le clavier À VIRGULE même quand la réponse est
	// un entier (2,5 × 10 = 25). Sans lui, le clavier se choisit sur la forme de la réponse
	// et la soufflerait : clavier sans virgule ⇒ « le résultat est entier ». Propagé jusqu'à
	// l'`Item` (`saisieDecimale`), lu par `clavierDecimal` sur tous les écrans de saisie.
	// `changementRang` (#756, crit. 14) : l'opération × / ÷ par 10 ou 100 de l'item, en
	// DONNÉE. Après une erreur, l'écran en tire le tableau avant/après et la phrase
	// (`core/changement-rang.ts`) ; la correction, elle, n'en dépend pas.
	// `correction` (#758) : phrase montrée après une réponse FAUSSE, voir `CorrectionSaisie`.
	// Affichée par la fiche et la révision seulement (arbitrage du 29/12/2026) ; le sprint,
	// la séance partagée et le bilan guidé gardent la révélation seule. Absent ⇒ inchangé.
	| {
			type: 'text';
			question: string;
			answer: string;
			answers?: string[];
			figure?: SafeHtml;
			champHeure?: boolean;
			champRomain?: boolean;
			champDecimal?: boolean;
			decomposition?: boolean;
			egalite?: boolean;
			programme?: boolean;
			suite?: boolean;
			changementRang?: OperationRang;
			parle?: string;
			intervalle?: [number, number];
			correction?: CorrectionSaisie;
	  }
	// `explication` (#110) : justification pédagogique optionnelle affichée APRÈS
	// la réponse dans le runner QCM (ex. critère de substitution des homophones).
	// `choicesView` (#200) : affichage RICHE optionnel des choix (HTML/SVG de
	// confiance + libellé parlé), aligné par index sur `choices`. `choices` reste la
	// VALEUR comparée (clé de correction/déduplication) ; quand `choicesView` est
	// présent, le runner rend `html` (non échappé) avec `aria-label=label` au lieu du
	// texte brut. Sert p. ex. à écrire « 2/4 » en fraction empilée (barre horizontale)
	// ou, à terme, à proposer une figure SVG en choix.
	// `consigne`/`picto`/`ttsItems` (#203) : leçons « mots de sens proche / contraires ».
	// `consigne` est une question-consigne renforcée affichée en gras au-dessus de la
	// phrase (« Quel mot veut dire le contraire ? »), `picto` un symbole décoratif qui
	// la double sans en être l'unique indice (« = » sens proche, « ↔ » contraire) ;
	// `ttsItems` greffe un bouton « Écouter » sur le mot-cible et sur CHAQUE option
	// (lecture à la demande, jamais en rafale). Optionnels : les autres QCM ne les
	// fournissent pas et restent rendus à l'identique.
	// `choicesEmpilees` (#205) : disposition VERTICALE des options (le runner ajoute
	// `.sprint-choices--pile`). Pour des options quasi-homophones (allé/allée/allés),
	// une rangée serait piégeuse au doigt ; on les empile, en pleine largeur.
	// `variante` (#204) : indice de PRÉSENTATION lu par le runner QCM. 'ponctuation'
	// → trou final en cadre pointillé (pas un « ? »), boutons-symboles (gros glyphe
	// + mot), et réinjection du signe dans la phrase après la réponse. Absent = QCM
	// texte standard. Orthogonal à `choicesView` (le runner fabrique lui-même la vue
	// des symboles à partir de cette variante).
	// `ecoute` (#799) : texte d'un haut-parleur COMPACT posé sur l'énoncé, lu seulement
	// quand l'enfant le touche (jamais automatiquement). Sert quand ce qu'il faut entendre
	// n'est PAS la consigne : le mot complet d'un mot à trou (« pigeon » pour « pi@on »).
	// `parle`, lui, peut être lu d'office (lecture auto du profil) : il ne doit donc pas
	// contenir le mot complet. Absent = pas de haut-parleur, rendu inchangé.
	| {
			type: 'qcm';
			question: string;
			answer: string;
			choices: string[];
			choicesView?: ChoiceView[];
			choicesEmpilees?: boolean;
			figure?: SafeHtml;
			explication?: string;
			parle?: string;
			consigne?: string;
			picto?: string;
			ttsItems?: boolean;
			variante?: QcmVariante;
			ecoute?: string;
	  }
	// QCM MULTI-SÉLECTION (#253) — « Coche TOUTES les propriétés qui s'appliquent ». On
	// montre une figure codée et EXACTEMENT 4 affirmations ; l'enfant coche celles qui
	// sont vraies. Correction TOUT-OU-RIEN par le runner dédié (ui/lecon-qcm-multi.ts) :
	// juste ⇔ toutes les bonnes cochées ET aucune mauvaise.
	// `propositions` : les 4 affirmations, dans un ordre STABLE (jamais réordonné à
	//   l'affichage — un enfant dyspraxique planifie ses appuis par position).
	// `correctes` : le sous-ensemble VRAI, CALCULÉ puis STOCKÉ à la génération (jamais
	//   recalculé au check), garanti non vide ET de taille < 4 (au moins une vraie et une
	//   fausse). Le runner compare l'ensemble coché à cette liste.
	// `figure` : figure SVG codée ; `parle` : consigne lue à voix haute.
	// `liste` (#802) : variante « LISTE À COCHER » (multiples de 2, de 3 et de 5) — voir
	//   `ListeACocher`. Présent ⇒ 6 à 8 nombres, de ZÉRO à TOUS corrects (« aucun » est une
	//   réponse), rendu en tuiles, correction nombre par nombre avec sa preuve. Absent ⇒ la
	//   forme de #253 ci-dessus, strictement inchangée (4 affirmations, ≥ 1 vraie et ≥ 1
	//   fausse).
	| {
			type: 'qcmMulti';
			question: string;
			propositions: string[];
			correctes: string[];
			figure?: SafeHtml;
			parle?: string;
			liste?: ListeACocher;
	  }
	// Numération (#98) — l'enfant déplace LA bonne tuile (signe ou nombre) parmi
	// des distracteurs vers l'emplacement `@` de la question. Réponse = `answer`.
	// `intervalle` (#446) : INFORMATIF ici, pour une intercalation jouée en tuiles. La
	// correction reste « le libellé posé === answer » (une seule tuile est valide, les
	// autres sont hors intervalle), mais le runner a besoin de savoir que la question
	// admettait d'AUTRES nombres : il le dit à l'enfant après coup et journalise la bande
	// pour le parent, au lieu de laisser croire à une réponse unique.
	| {
			type: 'tuilesNombre';
			question: string;
			answer: string;
			tuiles: string[];
			parle?: string;
			intervalle?: [number, number];
	  }
	// Vocabulaire (#108) — l'enfant range une SUITE de tuiles-mots dans l'ordre
	// alphabétique. `tuiles` = la suite mélangée affichée ; `ordre` = la bonne
	// suite triée (calculée, jamais codée en dur). Mono-mode (runner dédié).
	// `nature` (#448) dit CE QU'ON RANGE (des mots, ou des nombres — numération CE2
	// « je range ») : le widget, l'aide contextuelle et le repli texte du catalogue en
	// dérivent leur formulation et leur séparateur. Absent = 'mots' (comportement #108).
	| {
			type: 'tuilesOrdre';
			question: string;
			tuiles: string[];
			ordre: string[];
			nature?: NatureOrdre;
			parle?: string;
	  }
	// Vocabulaire (#114) — champs lexicaux : l'enfant range des tuiles-mots FOURNIES
	// dans deux thèmes (catégories). `mots` porte la catégorie correcte de chaque
	// tuile (0 ou 1) ; corrigé tuile par tuile par son runner (ui/lecon-tri.ts).
	| {
			type: 'tuilesTri';
			question: string;
			categories: [string, string];
			mots: { mot: string; cat: 0 | 1 }[];
			parle?: string;
	  }
	// Vocabulaire (#392) — appariement : l'enfant RELIE chaque mot de la colonne
	// gauche à son correspondant de la colonne droite (familles de mots : mot de
	// base ↔ dérivé). `paires` porte les correspondances CORRECTES ; l'ordre des
	// deux colonnes est mélangé à l'affichage (jamais aligné). `intrus` = mots en
	// trop côté droite, sans correspondance (décoys, neutralise la réussite par
	// élimination). Corrigé par son runner (ui/lecon-appariement.ts), lien par lien.
	// `colonneDroite` (#731) dit CE QU'ON RELIE à droite — des mots (défaut) ou des
	// étiquettes de classe grammaticale —, sur le modèle de `nature` pour `tuilesOrdre` :
	// le runner et la révision en dérivent leur aide contextuelle, rien d'autre.
	| {
			type: 'appariement';
			question: string;
			paires: { gauche: string; droite: string }[];
			intrus?: string[];
			parle?: string;
			colonneDroite?: ColonneDroiteAppariement;
	  }
	// Grammaire (#259) — « Clique sur le mot » : l'enfant lit une phrase découpée en
	// TOKENS (mots + ponctuation) et SÉLECTIONNE le(s) mot(s) répondant à la consigne
	// (1re leçon : le verbe conjugué — 1 mot aux temps simples, 2 au passé composé :
	// auxiliaire + participe). `tokens` = la phrase mot à mot ; les tokens de
	// PONCTUATION (repérés par `estPonctuation`) ne sont pas cliquables. `cibleIndices`
	// = l'ensemble EXACT des indices attendus, STOCKÉ à la génération (jamais recalculé
	// au check ; le runner ui/lecon-clic-mot.ts compare par ÉGALITÉ D'ENSEMBLES). Hors
	// sprint. `consigne` = tâche visible + persistante ; `explication` = justification
	// courte affichée après « Vérifier » ; `parle` = phrase entière lue à voix haute.
	// `cibleLabel` (#437) NOMME la cible au singulier avec son article (« le verbe
	// conjugué », « l'article », « le nom noyau », « la conjonction de coordination »…) :
	// il alimente les aria-labels de correction du runner (« c'était ${cibleLabel} ») et
	// le repli non interactif du catalogue (« Recopie ${cibleLabel} : … »). Absent ⇒ repli
	// générique (« la bonne réponse »). `explicationNommeCible` (#436) dit que
	// l'`explication` ÉNONCE DÉJÀ les mots-cibles (« Les noms de la phrase sont « cour »,
	// « enfants » et « ballon » … ») : la région live de correction n'y ajoute alors pas son
	// « La bonne réponse : … », qui la répéterait mot pour mot. Porté par la DONNÉE (jamais
	// deviné en comparant les textes) ; absent ⇒ la bonne réponse est annoncée — le repli
	// doit toujours DIRE la réponse, jamais se taire.
	| {
			type: 'clicMot';
			tokens: string[];
			cibleIndices: number[];
			consigne: string;
			explication: string;
			parle: string;
			cibleLabel?: string;
			explicationNommeCible?: boolean;
			/** La cible est un SEGMENT à délimiter, pas un ensemble de mots à cocher (#716).
			    Change le GESTE, pas la donnée : l'enfant pose un début et une fin, et tout ce
			    qui est entre les deux entre dans la réponse (`ui/segment-mot-interaction.ts`)
			    au lieu de se cocher mot par mot (`ui/clic-mot-interaction.ts`). Porté par
			    l'exercice et non par la leçon, parce que c'est lui que le runner et la
			    révision reçoivent. Absent ⇒ sélection libre, comportement historique. */
			segment?: boolean;
			/** Mot de la cible qui la DÉSIGNE quand la phrase en porte plusieurs possibles
			    (deux groupes nominaux : « Le chien regarde les oiseaux. »), cité par la
			    consigne d'écran (« …qui contient le mot « oiseaux » », #716). Le repli écrit le
			    cite aussi (#777, critère 27) : sans lui, « Recopie le groupe nominal » y
			    laisserait deux réponses défendables, dont une comptée fausse. Porté par
			    l'exercice, comme la consigne, et pas reconstruit en relisant son texte.
			    Absent ⇒ la phrase n'a qu'une cible possible. */
			ancre?: string;
			/** Face PAPIER de l'exercice (#757, critère 3), opt-in. `'souligner'` ⇒ la fiche
			    et le bilan IMPRIMÉS demandent « Souligne <cible> : » puis la phrase, sans
			    champ, et le corrigé souligne le groupe attendu (`Item.souligner`) ; l'écran
			    (bilan guidé, séance partagée) garde le repli « Recopie ». Absent ⇒ repli
			    « Recopie » partout, y compris sur papier (comportement d'avant #757). */
			papier?: 'souligner';
	  }
	// Droite graduée (#256) — l'enfant PLACE un repère sur la graduation qui correspond
	// à la valeur cible (numération grands nombres, nombres décimaux). Interaction : une
	// portion de droite graduée aimantée (chaque graduation = un choix), runner d'écran
	// dédié (ui/lecon-droite-graduee.ts) qui s'auto-corrige. `min`/`max`/`pas` fixent la
	// fenêtre et le pavage ; `graduations` = TOUTES les graduations sélectionnables (valeur
	// + libellé formaté, pour l'axe et les aria-labels) ; `bornes` = le sous-ensemble
	// NUMÉROTÉ (traits renforcés + libellé) ; `cible` = la valeur à placer (STOCKÉE, ∈
	// graduations), `cibleLabel` son libellé formaté. `consigne` = tâche persistante,
	// `explication` = justification après correction, `parle` = énoncé lu. Hors sprint. Le
	// `check()` renvoie false (le runner corrige par égalité `graduation choisie === cible`).
	| {
			type: 'droiteGraduee';
			min: number;
			max: number;
			pas: number;
			graduations: { valeur: number; label: string }[];
			bornes: { valeur: number; label: string }[];
			cible: number;
			cibleLabel: string;
			consigne: string;
			explication: string;
			parle: string;
			// Ce que vaut UNE graduation, déjà écrit comme l'enfant l'écrirait (« 1 », « 0,1 »).
			// Stocké plutôt que recalculé : `pas` est en unité interne (centièmes entiers pour
			// les décimaux) et seul le générateur connaît le format de sa leçon. L'étayage (#490)
			// en fait son premier pas, et l'explication d'après-coup la même phrase.
			pasLabel: string;
	  }
	// Calcul posé (#97) — opération en colonnes ; le catalogue en fait un Item
	// `posed` (cellules-chiffres notées une à une). Pas de champ `answer` unique.
	// `variante: 'cm1'` (#800) : multiplication posée à la mode du CM1 (une ligne par
	// chiffre non nul du multiplicateur, zéros de décalage saisis), cf. `PosedSpec`.
	| { type: 'posed'; op: '+' | '-' | 'x'; a: number; b: number; variante?: 'cm1' }
	// Division posée CM1 (#801) — la potence, version longue, diviseur à un chiffre. Runner
	// d'écran dédié (ui/lecon-division-posee.ts) : l'enfant choisit le premier dividende
	// partiel, puis les étapes apparaissent une à une. Corrigée à la fin, sur ses propres
	// valeurs (core/division-posee.ts). Pas de réponse texte unique : quotient ET reste.
	| { type: 'divisionPosee'; dividende: number; diviseur: number }
	// Déplacement sur grille CM1 (#762) — voir `ExerciceDeplacement`. Runner dédié dans ses
	// deux modes (ui/lecon-deplacement.ts) ; hors leçon, le même widget est monté par la
	// révision, le parcours de bilan et le bilan partagé (ui/deplacement-vue.ts).
	| ExerciceDeplacement
	// Tableau de conversion (#394) — 2ᵉ mode des leçons de mesures : une colonne par
	// unité, l'enfant place un chiffre par case (zéros de transit compris) via un pavé
	// externe. Runner dédié (ui/lecon-tableau.ts), corrigé cellule par cellule comme
	// `posed` : pas de réponse texte unique. `question` porte l'énoncé (consigne / TTS,
	// même forme que la saisie) ; `answer` la valeur cible (révélation / filet). Les
	// colonnes vont TOUJOURS de la grande à la petite unité (ordre spatial stable, avis
	// dys). `virguleApres` = index de colonne après laquelle la virgule se place, avec
	// DEUX régimes selon `virguleLibre` (#711 lot 4) :
	//   - `virguleLibre` absent/faux (mode « tableau ») : l'application DESSINE la virgule,
	//     et seulement quand la réponse est décimale — `virguleApres` est alors absent sur
	//     les conversions entières ;
	//   - `virguleLibre` vrai (mode « virgule », CM1) : c'est l'ENFANT qui la place, et
	//     `virguleApres` porte la position ATTENDUE. Elle est définie sur TOUS les items,
	//     décimaux ou non : la règle de classe ne conditionne pas la virgule au résultat
	//     (« juste après la colonne de l'unité demandée »), et la conditionner ici
	//     apprendrait à l'enfant que l'absence de demande vaut réponse entière.
	| {
			type: 'tableauConversion';
			question: string;
			answer: string;
			answerUnit: string; // unité cible (celle du champ) — source unique, évite de re-parser `question`
			// Unité DONNÉE par l'énoncé (#711). Portée explicitement, et non déduite de la
			// géométrie : la tranche de colonnes étant désormais FIXE par leçon-niveau, l'unité
			// connue n'est plus l'extrémité opposée à la cible. La déduire échouerait en SILENCE —
			// soit plus d'étayage du tout, soit un déroulé qui montre une autre conversion.
			uniteConnue: string;
			colonnes: TableauColonne[];
			virguleApres?: number;
			virguleLibre?: boolean;
			parle?: string;
	  }
	// Résolution de problèmes (#199) — énoncé textuel + 1 sous-question (problème
	// simple) ou 2 (deux étapes, « chunking » ; ou résultat + reste d'une division
	// par le sens, #95). Chaque étape a sa réponse numérique, corrigée indépendamment.
	// Runner dédié (ui/lecon-probleme.ts) ; `parle` = énoncé complet lu à voix haute
	// (jamais la réponse). `figure` (#95) = situation de départ optionnelle. Hors sprint.
	// `explication` (#252) = stratégie affichée APRÈS la réponse (ex. le « pont » d'un
	// calcul de durée avec retenue). Optionnelle : absente = feedback inchangé.
	| {
			type: 'probleme';
			enonce: string;
			etapes: ProblemeEtape[];
			parle: string;
			figure?: SafeHtml;
			explication?: string;
	  }
	// Orthographe — interactions réutilisables (vérifiées comme du texte) :
	// `answers` (#797) : autres formes JUSTES acceptées (verbe à deux graphies : « il balaie » /
	// « il balaye »). `answer` reste la forme affichée, lue, et donnée en tuiles.
	| { type: 'motCache'; answer: string; answers?: string[] } // affiche/masque le mot puis saisie
	| { type: 'tuiles'; answer: string; lettres: string[] } // lettres mélangées à ordonner
	| { type: 'dictee'; answer: string; commeDans?: string; answers?: string[] }; // rien d'affiché, lu en TTS

/** Tâche d'un déplacement sur grille (#762). `arrivee` et `exemple` sont STOCKÉS : fixés au
 *  tirage (`data/maths/deplacements.ts`), revérifiés par le schéma du partage, jamais
 *  recalculés à la volée. `max` = N, le nombre d'instructions permis (plus court + 2). */
export type TacheDeplacement =
	| { nature: 'suivre'; suite: Instruction[]; arrivee: CaseGrille }
	| { nature: 'programmer'; cible: CaseGrille; max: number; exemple: Instruction[] };

/** Déplacement sur grille CM1 (#762) : suivre une suite d'instructions (toucher la case
 *  d'arrivée) ou programmer le robot jusqu'à l'étoile. Moteur pur `core/deplacement.ts`,
 *  logique de leçon `core/deplacement-lecon.ts`. `famille` : flèches absolues ou
 *  instructions relatives au robot. Pas de `parle` stocké : il se dérive de l'exercice. */
export interface ExerciceDeplacement {
	type: 'deplacement';
	famille: FamilleInstructions;
	colonnes: number;
	lignes: number;
	depart: CaseGrille;
	orientation: Direction;
	interdites: CaseGrille[];
	tache: TacheDeplacement;
}

/** Mode d'entraînement, pour les types d'exercices qui en proposent plusieurs. */
export type ExerciseMode = string;

/** Étiquette déclarative du format d'un `ExerciseType` (#348) pour les formats à
 *  runner d'écran dédié, incompatibles avec le sprint « une réponse à la fois » :
 *  opération posée (#97), rangement d'une suite (#108), tri par thème (#114),
 *  résolution de problèmes (#199), appariement (#392), « clique sur le mot » (#259).
 *  Sert à classer une leçon
 *  SANS appeler `generate()` (qui consomme l'aléatoire global). Absent = format
 *  standard (texte/QCM) éligible au sprint. Doit refléter le `type` que produit
 *  le `generate()` par défaut (sans mode) — invariant vérifié en test. */
export type ExerciseKind =
	| 'posed'
	| 'tuilesOrdre'
	| 'tuilesTri'
	| 'probleme'
	| 'appariement'
	| 'clicMot'
	| 'droiteGraduee'
	| 'divisionPosee'
	| 'deplacement';

/** Options de génération (#225). Le niveau est résolu UNE fois en amont (seam
 *  UI/catalogue via `effectiveLevel`) puis passé ici ; une fabrique mono-niveau
 *  l'ignore → comportement identique. `mode` reste l'option historique. */
export interface GenerateOpts {
	mode?: ExerciseMode;
	level?: SchoolLevel;
}

/* Descripteur d'un mode présentable à l'enfant (écran de choix depuis une leçon).
   Les modes sont listés dans l'ordre d'affichage (du plus conseillé/accessible au
   plus exigeant) ; chaque écran dérive ses choix d'ici, jamais en dur. */
export interface ModeOption {
	id: ExerciseMode;
	label: string; // libellé à l'action, lisible par un CE2 (« J'écris le verbe »)
	hint?: string; // sous-ligne d'aide optionnelle (« plus facile pour commencer »)
	icon?: IconName; // pictogramme (icône Phosphor, rendu par ui/icon.ts)
	recommended?: boolean; // mode par défaut / conseillé (mis en avant, choisi si aucun)
	/** Niveaux scolaires auxquels ce mode est PROPOSÉ (#711). Absent = tous les niveaux
	 *  de la leçon, ce qui reste le cas courant. Sert au mode « virgule » du tableau de
	 *  conversion, qui suppose l'écriture décimale et n'a donc rien à faire au CE2.
	 *
	 *  Pourquoi ici et pas dans la fabrique : `ExerciseType.modes` est un tableau STATIQUE,
	 *  et le combinateur `calibrated` (core/level-combinators.ts) étale les métadonnées du
	 *  niveau le plus BAS — conditionner la liste dans la fabrique ferait hériter au CM1
	 *  celle du CE2. Le niveau n'est connu qu'à la lecture, d'où un filtre au point de
	 *  lecture (`modesPourNiveau`) plutôt qu'une liste bâtie par niveau.
	 *
	 *  ATTENTION : c'est un filtre d'AFFICHAGE, pas une sécurité. Un mode masqué reste
	 *  atteignable par une URL directe ou un instantané de reprise périmé — le générateur
	 *  concerné doit donc le refuser lui-même. Les gates qui énumèrent `type.modes`
	 *  (couverture e2e #598, langue enfant) continuent de le voir, et c'est voulu : un mode
	 *  restreint à un niveau doit être joué par une spec comme les autres. */
	levels?: SchoolLevel[];
}

/** Consigne de fiche (#42), éventuellement DÉCLINÉE PAR NIVEAU (#436).
 *
 *  Une chaîne pour le cas courant (consigne invariante). La forme FONCTION sert aux
 *  leçons servies à plusieurs niveaux dont la tâche ne se formule pas pareil selon la
 *  classe (« Clique sur tous les déterminants » au CE2 vs « Clique sur le déterminant
 *  demandé » au CM1, qui sous-catégorise) : sans elle, un niveau lit forcément la
 *  consigne de l'autre.
 *
 *  Elle est résolue à la LECTURE (`consignePourNiveau`), pas figée à la construction :
 *  c'est ce qui lui permet de traverser sans effort les combinateurs qui RECOPIENT ou
 *  ÉTALENT les métadonnées d'un type de base (`calibrated`) — la fonction voyage, et
 *  c'est le niveau du lecteur qui la résout. Corollaire à respecter : une consigne
 *  fonction doit dériver du niveau REÇU EN ARGUMENT, jamais d'un niveau capturé à la
 *  construction (sinon la recopie la figerait de nouveau). */
export type ConsigneFiche = string | ((level?: SchoolLevel) => string | undefined);

/** Consigne de fiche d'un type d'exercice, résolue pour un niveau (#436). Point d'entrée
 *  UNIQUE des lecteurs (fiche/bilan `core/build.ts`, révision) : personne ne lit
 *  `type.consigne` en direct, sinon la forme fonction s'afficherait telle quelle. */
export function consignePourNiveau(
	type: Pick<ExerciseType, 'consigne'>,
	level?: SchoolLevel,
): string | undefined {
	return typeof type.consigne === 'function' ? type.consigne(level) : type.consigne;
}

/** Pose la consigne de fiche (#777, critère 4) sur un type bâti par une fabrique PARTAGÉE
 *  entre plusieurs leçons, qui ne peut donc pas la porter elle-même : la consigne s'écrit
 *  alors à côté de la leçon qu'elle décrit. Copie de surface, la mécanique (`generate`,
 *  `check`, modes…) est reprise telle quelle — même régime que l'étalement de `calibrated`,
 *  sûr tant qu'aucun type ne s'appuie sur `this`. */
export function avecConsigne(type: ExerciseType, consigne: ConsigneFiche): ExerciseType {
	return { ...type, consigne };
}

export interface ExerciseType {
	/** Modes proposés, dans l'ordre d'affichage (optionnel ; un type mono-mode l'ignore). */
	modes?: ModeOption[];
	/** Consigne de la fiche en saisie (#42) : phrase qui NOMME la tâche, propre à ce
	 *  type d'exercice (ex. « Conjugue le verbe au temps demandé. »). Remplace le
	 *  générique « Écris la forme correcte. » quand elle est définie. Déclinable par
	 *  niveau (#436) sous sa forme fonction — voir `ConsigneFiche` ; à LIRE via
	 *  `consignePourNiveau`, jamais en direct. */
	consigne?: ConsigneFiche;
	/** Le bilan imprimé affiche AUSSI cette consigne sous le titre du bloc (#755, opt-in).
	 *  Par défaut, un bloc du bilan n'a pas de consigne, sauf « Coche la bonne réponse. »
	 *  pour un QCM : la question de chaque item suffit le plus souvent. Pour une saisie dont
	 *  l'énoncé seul ne dit pas quoi écrire (« Tu ____ (place) les verres. »), on l'active.
	 *  Sans effet sur un bloc de QCM, qui garde sa consigne d'action. */
	consigneAuBilan?: boolean;
	/** Consigne de la fiche IMPRIMÉE quand ses items se soulignent (#757, exercice portant
	 *  `papier: 'souligner'`) : la feuille n'a pas de champ, la consigne d'écran (« Recopie… »)
	 *  y serait impossible. Nomme la tâche papier et la notion (« Souligne le COD ou le COI
	 *  demandé dans chaque phrase. »). Sans effet à l'écran ni sur une autre forme d'item. */
	consigneSouligner?: string;
	/** Consigne d'un QCM IMPRIMÉ (#824, opt-in), sur la fiche ET dans le bloc du bilan, à la
	 *  place du « Coche la bonne réponse. » que reçoit d'office tout QCM sur papier. Pour une
	 *  leçon dont la consigne d'écran fixe la MANIÈRE de répondre, et que la feuille perdrait :
	 *  « Estime sans calculer exactement, puis coche la bonne réponse. » (sans elle, l'enfant
	 *  pose l'opération exacte). Elle doit garder le geste papier (« coche »). Sans effet à
	 *  l'écran ni sur un item qui n'est pas un QCM. Absente ⇒ « Coche la bonne réponse. ». */
	consigneQcmImprimee?: string;
	/** Fiche IMPRIMÉE tirée dans un autre mode que celui de l'écran (#762, opt-in). Sur
	 *  papier, sans mode demandé, les items sont générés dans `mode` et la fiche affiche
	 *  `consigne`. Sert au déplacement sur grille : l'écran fait toucher une case (« suivre »),
	 *  la feuille fait écrire une suite d'instructions (« programmer »). Sans effet à l'écran
	 *  ni sur le bilan imprimé. Un `\n` dans `consigne` passe à la ligne sur la feuille. */
	ficheImprimee?: { mode: ExerciseMode; consigne: string };
	/** Lexique d'affichage du runner « problème » (#95) — voir `ProbLexique`. */
	probLexique?: ProbLexique;
	/** Question du REPLI d'un « relier » À MOTS hors de son widget (#777, critères 2 et 20) :
	 *  fiche, bilan, impression, où il n'y a plus deux colonnes à relier. Reçoit le mot de
	 *  gauche tiré et rend une question qui NOMME la tâche (« Quel mot est de la même famille
	 *  que « poisson » ? ») ; la réponse se choisit ensuite parmi la colonne de droite
	 *  (`itemDepuisExercice`). Absente ⇒ « Quel mot va avec « X » ? », qui ne dit pas selon
	 *  quoi : toute leçon « relier » à mots doit la déclarer. Sans objet pour un « relier » à
	 *  ÉTIQUETTES, dont les étiquettes proposées nomment la tâche. */
	questionRelier?: (mot: string) => string;
	/** Étiquettes que propose le REPLI d'un « relier » À ÉTIQUETTES hors de son widget
	 *  (#777, critère 2), TOUTES et dans cet ORDRE, quelle que soit la manche : une manche
	 *  sans adjectif n'en porte que deux, et ne proposer que celles-là soufflerait la
	 *  réponse par élimination. Ordre fixe, celui de la leçon (« déterminant, nom,
	 *  adjectif ») : l'enfant retrouve les étiquettes à la même place d'une question à
	 *  l'autre. Absente ⇒ les étiquettes de la manche, en ordre alphabétique. Sans objet
	 *  pour un « relier » à mots. */
	etiquettesRelier?: readonly string[];
	/** Repli d'une LISTE À COCHER hors de son runner (#802) — voir `RepliListe`. Toute leçon
	 *  dont un exercice porte une `liste` doit le déclarer ; sans objet ailleurs. */
	repliListe?: RepliListe;
	/** Niveaux scolaires couverts (#225), renseigné par les combinateurs multi-niveaux
	 *  (`calibrated`, `bankByLevel`) : le catalogue en dérive `LessonDef.levels`. */
	levels?: SchoolLevel[];
	/** Format à runner dédié, hors sprint (#348) — voir `ExerciseKind`. Renseigné
	 *  par les fabriques concernées ; lu par les helpers de classification du
	 *  catalogue au lieu d'appeler `generate()`. Absent pour les formats standard. */
	exerciseKind?: ExerciseKind;
	generate(opts?: GenerateOpts): Exercise;
	/** Tire une SESSION ENTIÈRE d'exercices en un seul appel (correctif des répétitions
	 *  de « Familles de mots à relier »). Réservé aux formats à runner MULTI-MANCHES qui
	 *  veulent garantir une propriété GLOBALE de la session — ici : aucune répétition
	 *  inter-manches. `count` = nombre de manches souhaitées. Optionnel : absent ⇒ le
	 *  runner retombe sur des `generate()` indépendants (comportement historique). Quand
	 *  il est présent, la garantie de non-répétition est portée par la fabrique, pas par
	 *  le runner (qui reste agnostique de la banque).
	 *  `null` : la fabrique n'a, pour CET appel, aucune propriété de série à garantir ;
	 *  l'appelant retombe sur des `generate()` indépendants, comme sans `generateSession`.
	 *  C'est le cas des irréguliers d'accords (#794) sans mot des listes à plafonner : la
	 *  leçon se comporte alors exactement comme avant. */
	generateSession?(count: number, opts?: GenerateOpts): Exercise[] | null;
	check(exercise: Exercise, input: string): boolean;
}

/** Exercice « tuiles » (#98), forme étroite : sert de paramètre aux helpers ci-dessous. */
export type ExerciseTuiles = Extract<Exercise, { type: 'tuilesNombre' }>;

/** Sous-ensemble « tuiles » qu'un runner garde dans son état local : TOUT l'exercice sauf
 *  son étiquette `type` (dont le runner n'a plus rien à faire, il a déjà aiguillé dessus).
 *  Dérivé de l'`Exercise` par `Omit`, donc jamais à re-déclarer : un champ ajouté à
 *  `tuilesNombre` apparaît ici tout seul. */
export type TuilesSpec = Omit<ExerciseTuiles, 'type'>;

/** Conversion UNIQUE « exercice tuiles → état local d'un runner ». À ÉTALER chez l'appelant
 *  (`{ ...depuisTuilesNombre(ex), … }`), jamais à réénumérer champ par champ.
 *
 *  Pourquoi ce mappeur existe : chaque runner recopiait l'exercice CHAMP PAR CHAMP, chacun
 *  chez soi, si bien que tout nouveau champ devait être re-recopié à N endroits — et l'oubli
 *  ne se voit pas à la lecture. C'est précisément d'où venait le trou de la révision en mode
 *  tuiles (#446) : l'`intervalle` d'une intercalation restait à quai, la révision annonçait
 *  « LA bonne réponse » et journalisait un nombre isolé là où une BANDE de valeurs était
 *  acceptée — en se contredisant avec la même leçon jouée hors révision. En passant par ici,
 *  un champ ajouté à `tuilesNombre` atteint les deux runners sans rien toucher.
 *
 *  Ne concerne PAS la conversion vers le spec du widget (`ui/tuile-interaction.ts:TuileSpec`),
 *  volontairement plus étroite : le widget rend et fige des tuiles, il n'a pas à connaître la
 *  règle de correction. `TuileSpec` ignore donc `intervalle` DÉLIBÉRÉMENT — ce n'est pas un
 *  oubli du même genre, et il ne faut pas l'y « rétablir » : c'est une frontière de
 *  responsabilité. Même raison pour la galerie visuelle (`ui/galerie.ts`), qui construit ce
 *  spec-là et ne corrige rien.
 *
 *  Le portage plus radical (que les états locaux PORTENT l'exercice au lieu d'en extraire des
 *  champs, ce qui supprimerait la classe d'erreur pour toutes les familles) est suivi par
 *  #507. */
export function depuisTuilesNombre({ type: _type, ...spec }: ExerciseTuiles): TuilesSpec {
	// Tout SAUF `type`, sans énumérer les champs restants : c'est ce qui rend l'oubli
	// impossible (un champ ajouté à `tuilesNombre` passe par le reste `...spec`).
	return spec;
}

/** Le type propose-t-il ce mode ? (remplace les `modes.includes(...)` codés en dur.) */
export function hasMode(type: ExerciseType, mode: ExerciseMode): boolean {
	return !!type.modes?.some((m) => m.id === mode);
}

/** Modes réellement PROPOSABLES à un niveau (#711) : la liste déclarée, moins ceux dont
 *  `levels` exclut ce niveau. Point de lecture UNIQUE des écrans qui présentent un choix
 *  à l'enfant — le compte de modes comme les boutons doivent sortir d'ici, sinon une leçon
 *  afficherait un écran de choix pour un mode qu'elle ne propose pas à cette classe.
 *  Sans niveau (appelants qui n'en ont pas sous la main), rien n'est filtré. */
export function modesPourNiveau(type: ExerciseType, niveau?: SchoolLevel): ModeOption[] {
	const ms = type.modes ?? [];
	if (!niveau) return ms;
	return ms.filter((m) => !m.levels || m.levels.includes(niveau));
}

/** Mode par défaut : le mode « recommended », sinon le premier listé, sinon aucun. */
export function defaultMode(type: ExerciseType): ExerciseMode | undefined {
	const ms = type.modes;
	if (!ms || ms.length === 0) return undefined;
	return (ms.find((m) => m.recommended) ?? ms[0]).id;
}

/** Comment un exercice d'une LEÇON se joue à l'écran (#734) : en fiche, ou dans un
 *  runner d'écran dédié — toujours (`runner`), ou dès qu'un mode est retenu
 *  (`runnerSiMode` : un type mono-mode reste en fiche). Table typée sur l'union : un
 *  nouveau `type` qui ne s'y déclare pas fait échouer le typecheck. Lue par `runLecon`
 *  (jeu libre) et par la séance partagée, qui doivent aiguiller pareil. */
export const JEU_PAR_TYPE = {
	text: 'fiche',
	// Une opération par écran depuis #808 (avant : huit grilles sur une fiche). Bilans,
	// révision et impression ne passent pas par cette table : ils gardent la grille.
	posed: 'runner',
	motCache: 'fiche',
	tuiles: 'fiche',
	dictee: 'fiche',
	probleme: 'runner',
	clicMot: 'runner',
	droiteGraduee: 'runner',
	divisionPosee: 'runner',
	deplacement: 'runner',
	qcm: 'runnerSiMode',
	qcmMulti: 'runnerSiMode',
	tuilesNombre: 'runnerSiMode',
	tuilesOrdre: 'runnerSiMode',
	tuilesTri: 'runnerSiMode',
	tableauConversion: 'runnerSiMode',
	appariement: 'runnerSiMode',
} as const satisfies Record<Exercise['type'], 'fiche' | 'runner' | 'runnerSiMode'>;

/** Types qu'un runner d'écran dédié sait jouer. */
export type TypeRunner = {
	[K in keyof typeof JEU_PAR_TYPE]: (typeof JEU_PAR_TYPE)[K] extends 'fiche' ? never : K;
}[keyof typeof JEU_PAR_TYPE];

/** Le type, dans ce mode, se joue-t-il dans un runner dédié plutôt qu'en fiche ? */
export function seJoueEnRunner(
	type: Exercise['type'],
	mode: ExerciseMode | undefined,
): type is TypeRunner {
	const jeu = JEU_PAR_TYPE[type];
	return jeu === 'runner' || (jeu === 'runnerSiMode' && !!mode);
}

/* Vérification générique pour les exercices texte (hors math).
   Normalisation partagée (`normalizeText`) : trim + espaces internes réduits + NFC.
   Accents et apostrophes exigés. Couvre tous les types : comparaison à `answer`
   (+ variantes `answers` pour 'text'). */
export function checkAnswer(exercise: Exercise, input: string): boolean {
	// Le calcul posé (corrigé cellule par cellule), le rangement d'une suite (#108),
	// le tri par thème (#114), l'appariement (#392) et « clique sur le mot » (#259) —
	// corrigés par leur runner — n'ont pas de réponse texte unique : ils ne passent
	// jamais par cette vérification générique.
	if (
		exercise.type === 'posed' ||
		exercise.type === 'tuilesOrdre' ||
		exercise.type === 'tuilesTri' ||
		exercise.type === 'probleme' ||
		exercise.type === 'tableauConversion' ||
		exercise.type === 'appariement' ||
		exercise.type === 'clicMot' ||
		exercise.type === 'droiteGraduee' ||
		exercise.type === 'divisionPosee' ||
		exercise.type === 'deplacement' ||
		exercise.type === 'qcmMulti'
	)
		return false;
	const normalized = normalizeText(input);
	if (normalized === normalizeText(exercise.answer)) return true;
	if (exercise.type === 'text' || exercise.type === 'motCache' || exercise.type === 'dictee') {
		return (exercise.answers ?? []).some((a) => normalizeText(a) === normalized);
	}
	return false;
}
