/* ============================================================
   Grammaire — « Clique sur le mot » : MOTEUR + vocabulaire partagé (#259, #437, #530).
   ------------------------------------------------------------
   Module FEUILLE de la famille `grammaire-clic-mot-*` : il n'importe aucune banque, et
   toutes les banques l'importent. Il porte ce qui ne dépend d'AUCUNE nature :

   - le modèle de données (`PhraseClicMot`) et la tokenisation (`tokeniser`) ; les
     utilitaires de phrase (`estPonctuation`, `joindrePhrase`, `separateurAvant`) vivent
     dans `core/phrase.ts` depuis #757 et sont réexportés ici ;
   - les constructeurs de phrase à GARDE-FOU générique (`phrase` pour une cible
     contiguë, `phraseMots` pour un ensemble de mots isolés) : ce sont eux qui refusent
     à la CONSTRUCTION une cible ambiguë ou introuvable ;
   - la façon d'énoncer une cible (`cibleContigue`, `libelleCible`), source unique
     partagée par le widget, le repli fiche/bilan et le journal d'erreurs ;
   - la fabrique d'`ExerciseType` (`clicMotType`, `itemClicMot`, `MODE_CLIC`,
     `VarianteClicMot`) ;
   - le VOCABULAIRE grammatical partagé entre classes (`DET_SETS`, `PRON_SUJET` &
     compagnie, en bas de fichier).

   Pourquoi le vocabulaire vit ICI et pas dans la banque qui l'a introduit (#530) : les
   leçons CE2 (« tous les déterminants », « le pronom sujet ») se définissent sur les
   MÊMES ensembles de mots que les leçons CM1 (« l'article / le possessif / le
   démonstratif », « sujet vs complément »). Tant que tout tenait dans un seul fichier,
   les fonctions CE2 lisaient simplement les constantes déclarées dans la section CM1 ;
   à la découpe, ce couplage aurait forcé soit un import de banque à banque, soit une
   COPIE des ensembles dans chaque module — et deux listes de déterminants qui divergent
   se traduisent par un garde-fou qui accepte au CE2 ce qu'il refuse au CM1. Le
   vocabulaire est donc un tiers dont les deux dépendent, jamais l'inverse.
   ============================================================ */
import type { Exercise, ExerciseType, GenerateOpts, ModeOption } from '../../core/exercise';
import type { SchoolLevel } from '../../core/catalog';
import { choice, enumererFr, sample } from '../../core/utils';
import { LEVEL_ORDER, closestSupported } from '../../core/levels';
import { estPonctuation, joindrePhrase, separateurAvant } from '../../core/phrase';

/* Utilitaires de phrase du cœur (#757), réexportés : les banques, la façade
   `grammaire-clic-mot.ts` et les tests les importent d'ici depuis #259. */
export { estPonctuation, joindrePhrase, separateurAvant };

/** Les trois patrons de groupe nominal du programme CM1 (§5.1) : `DN` fait 2 mots
    (Dét + Nom), `DNA` et `DAN` en font 3 (Dét + Nom + Adj ; Dét + Adj + Nom).

    Le type vit ICI, et non dans la banque qui l'a introduit (#716) : deux leçons s'en
    servent désormais — « Repère le groupe nominal » pour borner ce qu'elle s'autorise à
    construire, « Nomme les mots du groupe » (#731) pour savoir QUEL mot est le nom et
    quel mot est l'adjectif. Même raison que `DET_SETS` (cf. en-tête) : un vocabulaire
    partagé par deux banques appartient au moteur, sinon l'une importe l'autre. */
export type PatronGN = 'DN' | 'DNA' | 'DAN';

/** Une phrase annotée prête à jouer. `tokens` = la phrase mot à mot (mots +
    ponctuation) ; `cibleIndices` = l'ensemble EXACT des indices attendus (1, 2 ou
    plus — adjacents ou non) ; `explication` = justification courte affichée après
    « Vérifier ». `consigne`/`cibleLabel` (#437) surchargent, PAR PHRASE, les valeurs
    par défaut du type d'exercice (leçons « déterminant »/« pronom » où la tâche varie
    d'un item à l'autre). Absents ⇒ valeurs par défaut du type. */
export interface PhraseClicMot {
	tokens: string[];
	cibleIndices: number[];
	explication: string;
	consigne?: string;
	cibleLabel?: string;
	/** L'`explication` ÉNONCE DÉJÀ le(s) mot(s)-cible (#436) : l'annonce générique « La
	    bonne réponse : … » de la région live la répéterait alors mot pour mot — deux
	    énumérations d'affilée pour un enfant au lecteur d'écran. Drapeau porté par la
	    DONNÉE (jamais deviné en comparant des textes) ; absent ⇒ la bonne réponse est
	    annoncée, comportement par défaut (ne JAMAIS se taire sur la réponse).
	    #529 l'a généralisé : posé en #436 sur les deux seules banques livrées alors (nom
	    et déterminant, à cible plurielle), il manquait sur TOUTES les autres, qui citent
	    pourtant la cible elles aussi — verbe, conjonction, déterminant, pronom, nom
	    noyau, sujet, adjectif, pronom sujet. La redondance qu'il corrige subsistait donc
	    partout sauf aux deux endroits où on l'avait vue.
	    C'est ce qui rend un drapeau manuel fragile : rien ne relie l'explication qu'on
	    rédige au drapeau qu'on oublie de poser. La cohérence des deux est désormais
	    VÉRIFIÉE — si une explication cite ses mots-cibles sans porter le drapeau (ou
	    l'inverse), `npm test` échoue. Écrire l'explication suffit ; le test réclame le
	    drapeau. */
	explicationNommeCible?: boolean;
	/** La cible est un SEGMENT contigu que l'enfant DÉLIMITE (deux bornes), et non un
	    ensemble de mots qu'il coche un par un (#716). Posé par les constructeurs de
	    segment (`phraseSegment`), jamais deviné en constatant que les indices se
	    suivent : une cible contiguë par hasard — le verbe « a mangé » — reste une
	    sélection libre. Absent ⇒ comportement historique. */
	segment?: boolean;
	/** Mot de la cible qui la désigne quand la phrase en porte plusieurs possibles (#716),
	    recopié dans l'exercice (`Exercise` clicMot, champ `ancre`) pour le repli écrit
	    (#777, critère 27). Posé par le constructeur de la banque (`gn`). */
	ancre?: string;
	/** Patron du groupe nominal ciblé (#731), posé par le constructeur de la banque du
	    groupe nominal (`gn`). Jusqu'ici le patron était DÉCLARÉ à la construction, servait
	    à vérifier le nombre de mots du groupe, puis il était jeté — si bien que la donnée
	    ne disait plus quel mot était le nom et lequel l'adjectif. « la lune » se déduit,
	    « le petit chien » et « un grand tableau » non : c'est exactement ce que la leçon
	    « Nomme les mots du groupe » doit savoir pour fabriquer ses paires, et ce qu'elle ne
	    peut pas redeviner sans un lexique d'adjectifs (liste finie, donc faillible).
	    Le RETENIR ne change rien au comportement de #716, qui ne le lit pas. Absent ⇒ la
	    cible n'est pas un groupe nominal (toutes les autres banques de la famille). */
	patron?: PatronGN;
	/** Face papier de l'exercice (#757) : recopiée telle quelle dans l'`Exercise` (champ
	    `papier`, cf. sa doc). Absent ⇒ l'exercice n'a pas le champ, forme d'avant #757. */
	papier?: 'souligner';
}

/* Découpage : une suite de lettres/chiffres (avec apostrophe droite ou trait
   d'union internes : « l'oiseau », « grand-mère ») OU un signe de ponctuation
   isolé. L'apostrophe retenue est la DROITE (choix d'accessibilité clavier). */
const TOKEN_RE = /[\p{L}\p{N}]+(?:['-][\p{L}\p{N}]+)*|[.,;:!?…«»]/gu;

export function tokeniser(texte: string): string[] {
	return texte.match(TOKEN_RE) ?? [];
}

/** Énumération à la française (« a », « a et b », « a, b et c ») — RÉ-EXPORT de la règle
    du cœur (`core/utils`), surtout pas une seconde implémentation : les deux se seraient
    désynchronisées. Ré-exportée ici parce que c'est la règle que les consommateurs de ce
    module attendent (libellé lu, explications). */
export { enumererFr };

/** La cible forme-t-elle UN SEUL groupe de mots (indices consécutifs) ? Règle UNIQUE de
    la contiguïté d'une cible : le verbe au passé composé (« a mangé ») est un groupe,
    alors qu'un sujet composé (« Paul … Léa »), « ni … ni » ou tous les noms d'une phrase
    sont des mots SÉPARÉS. Départage la façon de les énoncer (`libelleCible`) ET la
    tolérance de recopie du repli fiche/bilan (`Item.motsAttendus`, posé par le catalogue) :
    les deux doivent trancher pareil, d'où le prédicat partagé plutôt que deux `every`. */
export function cibleContigue(cibleIndices: number[]): boolean {
	return cibleIndices.every((v, k) => k === 0 || v === cibleIndices[k - 1] + 1);
}

/** Libellé LU / RECOPIÉ des mots-cibles d'un item (joint les tokens ciblés). Cible
    CONTIGUË (verbe « a mangé ») → espace, c'est UN groupe de mots ; cible NON contiguë
    (sujet composé « Paul … Léa », « ni … ni », tous les noms d'une phrase) → énumération
    française (`enumererFr`), pour ne produire ni « Paul Léa », ni « ni ni », ni « cour et
    enfants et ballon ». SOURCE UNIQUE de cette jointure, partagée par le widget (annonce
    live), le repli non interactif du catalogue (réponse STOCKÉE du bilan/fiche) et le
    journal d'erreurs : tous les consommateurs de `cibleIndices` doivent énoncer la même
    chose. */
export function libelleCible(tokens: string[], cibleIndices: number[]): string {
	const mots = cibleIndices.map((i) => tokens[i]);
	return cibleContigue(cibleIndices) ? mots.join(' ') : enumererFr(mots);
}

/* Toutes les positions de départ où la suite `mots` apparaît dans `tokens`
   (comparaison insensible à la casse — le mot-cible peut ouvrir la phrase en
   majuscule, ex. un impératif ou un nom propre). Sert au garde-fou d'unicité. */
function positionsSuite(tokens: string[], mots: string[]): number[] {
	const out: number[] = [];
	for (let i = 0; i + mots.length <= tokens.length; i++) {
		let ok = true;
		for (let k = 0; k < mots.length; k++) {
			if (tokens[i + k].toLowerCase() !== mots[k].toLowerCase()) {
				ok = false;
				break;
			}
		}
		if (ok) out.push(i);
	}
	return out;
}

/* Construit une phrase annotée depuis (texte, verbe) — cible CONTIGUË (1 mot aux
   temps simples, 2 au passé composé). L'explication est dérivée du nombre de mots.
   Erreur de construction si le verbe ne se trouve PAS exactement une fois : garde-fou
   contre une cible ambiguë (deux occurrences) ou une faute de frappe (zéro).
   Exportée (comme `phraseMots`/`det`/`pron`) pour tester DIRECTEMENT son chemin `throw`. */
export function phrase(texte: string, verbe: string): PhraseClicMot {
	const tokens = tokeniser(texte);
	const motsVerbe = tokeniser(verbe);
	const positions = positionsSuite(tokens, motsVerbe);
	if (positions.length !== 1) {
		throw new Error(
			`grammaire-clic-mot : « ${verbe} » doit apparaître exactement une fois dans ` +
				`« ${texte} » (trouvé ${positions.length}×).`,
		);
	}
	const start = positions[0];
	const cibleIndices = motsVerbe.map((_, k) => start + k);
	const texteVerbe = cibleIndices.map((i) => tokens[i]).join(' ');
	const explication =
		cibleIndices.length > 1
			? `Le verbe conjugué est en deux mots : « ${texteVerbe} » (l'auxiliaire et le participe passé).`
			: `Le verbe, c'est le mot qui dit l'action ou l'état : ici « ${texteVerbe} ».`;
	// Les deux formulations CITENT le verbe : la région live n'a pas à le redire (#529).
	return { tokens, cibleIndices, explication, explicationNommeCible: true };
}

/** Construit une phrase annotée en ciblant un ENSEMBLE de mots ISOLÉS, éventuellement
    NON ADJACENTS (sujet composé « Paul … Léa » en sautant « et » ; « ni … ni »). Chaque
    entrée de `cibles` est UN mot (un token) ; un même mot répété volontairement dans
    `cibles` (« ni », « ni ») cible TOUTES ses occurrences (autant que de répétitions).
    Garde-fou d'unicité : chaque mot doit apparaître EXACTEMENT autant de fois qu'il est
    listé (sinon erreur de construction — cible ambiguë). L'ensemble d'indices peut
    « sauter » un mot (le runner corrige par égalité d'ensembles, pas par contiguïté). */
export function phraseMots(
	texte: string,
	cibles: string[],
	opts: {
		explication: string;
		consigne?: string;
		cibleLabel?: string;
		explicationNommeCible?: boolean;
	},
): PhraseClicMot {
	const tokens = tokeniser(texte);
	// Multiplicité attendue par mot (insensible à la casse).
	const attendu = new Map<string, number>();
	for (const c of cibles) {
		const mots = tokeniser(c);
		if (mots.length !== 1) {
			throw new Error(
				`grammaire-clic-mot : « ${c} » doit être UN seul mot (phraseMots cible des mots isolés).`,
			);
		}
		const cle = mots[0].toLowerCase();
		attendu.set(cle, (attendu.get(cle) ?? 0) + 1);
	}
	const cibleIndices: number[] = [];
	for (const [mot, n] of attendu) {
		const positions: number[] = [];
		tokens.forEach((t, i) => {
			if (t.toLowerCase() === mot) positions.push(i);
		});
		if (positions.length !== n) {
			throw new Error(
				`grammaire-clic-mot : « ${mot} » doit apparaître exactement ${n} fois dans ` +
					`« ${texte} » (trouvé ${positions.length}).`,
			);
		}
		cibleIndices.push(...positions);
	}
	cibleIndices.sort((a, b) => a - b);
	return {
		tokens,
		cibleIndices,
		explication: opts.explication,
		consigne: opts.consigne,
		cibleLabel: opts.cibleLabel,
		explicationNommeCible: opts.explicationNommeCible,
	};
}

/** Construit une phrase annotée dont la cible est un SEGMENT : une suite de mots
    CONTIGUS, que l'enfant délimitera par ses deux bornes (#716). Même garde-fou
    d'unicité que `phrase` — le groupe doit apparaître exactement une fois, sinon la
    cible est ambiguë et l'erreur remonte à l'écriture de la banque, pas à l'usage.

    Ce qui le distingue de `phraseMots` n'est pas la contiguïté des indices (le verbe
    « a mangé » est contigu lui aussi) mais le drapeau `segment` qu'il pose : c'est lui
    qui contraindra le GESTE côté interface. La comparaison, insensible à la casse,
    permet d'écrire le groupe en minuscules même quand il ouvre la phrase. */
export function phraseSegment(
	texte: string,
	groupe: string,
	opts: {
		explication: string;
		consigne?: string;
		cibleLabel?: string;
		explicationNommeCible?: boolean;
	},
): PhraseClicMot {
	const tokens = tokeniser(texte);
	const motsGroupe = tokeniser(groupe);
	if (!motsGroupe.length) {
		throw new Error(`grammaire-clic-mot : segment vide dans « ${texte} ».`);
	}
	const positions = positionsSuite(tokens, motsGroupe);
	if (positions.length !== 1) {
		throw new Error(
			`grammaire-clic-mot : le segment « ${groupe} » doit apparaître exactement une fois ` +
				`dans « ${texte} » (trouvé ${positions.length}×).`,
		);
	}
	const start = positions[0];
	return {
		tokens,
		cibleIndices: motsGroupe.map((_, k) => start + k),
		segment: true,
		explication: opts.explication,
		consigne: opts.consigne,
		cibleLabel: opts.cibleLabel,
		explicationNommeCible: opts.explicationNommeCible,
	};
}

/* Fabrique l'Exercise « clique sur le mot » depuis une phrase annotée. `consigne` et
   `cibleLabel` de la PHRASE priment sur les valeurs par défaut du type (leçons à tâche
   variable). Partagé par toutes les fabriques de la famille (`clicMotType` ici,
   `clicVerbeType` dans le module « verbe »). */
export function itemClicMot(
	p: PhraseClicMot,
	consigneDefaut: string,
	cibleLabelDefaut?: string,
): Exercise {
	return {
		type: 'clicMot',
		tokens: [...p.tokens],
		cibleIndices: [...p.cibleIndices],
		consigne: p.consigne ?? consigneDefaut,
		explication: p.explication,
		parle: joindrePhrase(p.tokens),
		cibleLabel: p.cibleLabel ?? cibleLabelDefaut,
		explicationNommeCible: p.explicationNommeCible,
		segment: p.segment,
		// Posé seulement s'il existe : un exercice sans repère garde sa forme d'avant #777.
		...(p.ancre !== undefined ? { ancre: p.ancre } : {}),
		// Même règle : la face papier n'apparaît que sur les banques qui la demandent.
		...(p.papier !== undefined ? { papier: p.papier } : {}),
	};
}

/* Mode unique (comme l'appariement / le tri) : lancement direct du runner dédié,
   pas d'écran de choix de mode (#69). Le libellé du mode reste invisible (mono-mode :
   pas d'écran de choix) — il est neutre pour être réutilisé par les 5 natures. */
export const MODE_CLIC: ModeOption[] = [
	{ id: 'clic', label: 'Clique sur le mot', recommended: true },
];

/* Mode unique lui aussi (pas d'écran de choix), mais d'id DISTINCT : le geste n'est pas
   le même — on délimite un bloc par ses deux bornes au lieu de cocher des mots (#716).
   Ce n'est pas qu'une question de libellé : l'id de mode est la maille de couverture de
   `tests/couverture-e2e-gate.test.ts`, si bien qu'un geste neuf réutilisant l'id `clic`
   serait réputé couvert par la spec d'un geste qu'il ne partage pas. */
export const MODE_SEGMENT: ModeOption[] = [
	{ id: 'segment', label: 'Montre le groupe', recommended: true },
];

/* Le GESTE du mode segment, que la consigne de chaque item énonce, et pas seulement la
   tâche. C'est une exigence d'accessibilité, pas un confort : un `<button aria-pressed>`
   promet implicitement qu'on décoche un mot en le retouchant, alors qu'ici retoucher
   repart d'une borne. L'ARIA ne peut pas porter cette règle ; la consigne, affichée et lue
   par la synthèse vocale, le peut (cf. `ui/segment-mot-interaction.ts`,
   docs/architecture/ui.md). Partagé par toutes les banques à segment (groupe nominal,
   compléments du verbe #757) : un même geste, une même phrase pour le dire. */
export const GESTE_SEGMENT = 'touche son premier mot, puis son dernier mot';

/** Ce qu'un niveau apporte à une leçon « clique sur le mot » : sa banque, sa consigne et
    le nom de sa cible. Une leçon mono-niveau n'en a qu'une.

    Deux consignes, parce que deux supports (#777, critère 19) :
    - `consigne` est celle du GESTE, portée par l'exercice et affichée par le runner (« Clique
      sur le verbe conjugué de la phrase. ») ;
    - `consigneEcrite` est celle de la FORME ÉCRITE, exposée comme consigne de fiche
      (`ExerciseType.consigne`) : hors runner — fiche, bilan, impression —, la phrase est
      repliée en « Recopie le verbe conjugué : « … » » (`itemDepuisExercice`), et « Clique »
      y serait faux, à l'écran comme sur papier. Absente ⇒ dérivée du nom de la cible
      (`consigneEcriteClicMot`). */
export interface VarianteClicMot {
	banque: PhraseClicMot[];
	consigne: string;
	consigneEcrite?: string;
	cibleLabel?: string;
}

/** Consigne de fiche d'une variante (forme écrite, cf. `VarianteClicMot`) : la sienne, à
    défaut une phrase dérivée du nom de la cible, qui dit la même chose que le repli
    (« Recopie <cible> : « … » »). Jamais la consigne du geste. */
export function consigneEcriteClicMot(v: VarianteClicMot): string {
	return (
		v.consigneEcrite ??
		(v.cibleLabel ? `Recopie ${v.cibleLabel} de chaque phrase.` : 'Recopie le mot demandé.')
	);
}

/* ---------- Fabrique GÉNÉRIQUE des natures « clique sur le mot » (#437, #436) ----------
   Une banque par défaut + une `consigne`/`cibleLabel` par défaut, chaque phrase pouvant
   les surcharger. Paramétrise proprement les leçons de natures (déterminant, conjonction,
   pronom, nom noyau, sujet, adjectif) sans dupliquer la mécanique. `check` renvoie toujours
   false (le runner corrige).

   Leçon SERVIE À DEUX NIVEAUX (#436) : `ce2` porte la variante CE2 (banque + consigne +
   `cibleLabel` PROPRES — au CE2 on nomme les classes en bloc, sans les sous-catégoriser),
   la banque par défaut restant celle du CM1. Même patron que `clicVerbeType` : branchement
   INLINE sur le niveau, repli sur le CE2 quand le niveau n'est pas transmis (on ne sert
   jamais du contenu CM1 à un CE2 par défaut), et consigne de FICHE exposée sous sa forme
   FONCTION pour que la fiche du niveau parle comme l'exercice joué à ce niveau. */
export function clicMotType(opts: {
	banque: PhraseClicMot[];
	consigne: string;
	/** Consigne de la forme ÉCRITE (fiche, bilan, impression), cf. `VarianteClicMot`. */
	consigneEcrite?: string;
	cibleLabel?: string;
	levels?: SchoolLevel[];
	ce2?: VarianteClicMot;
	/** Mode(s) déclaré(s) par la leçon. Par défaut `MODE_CLIC` (« clique sur le mot »),
	    qui vaut pour toutes les natures. Une leçon au GESTE différent déclare le sien
	    (#716, `MODE_SEGMENT`) : l'id de mode est la maille de la couverture e2e
	    (`tests/couverture-e2e-gate.test.ts`), donc un geste neuf servi sous l'id du geste
	    historique n'aurait réclamé aucune spec. */
	modes?: ModeOption[];
	/** Une SÉRIE (fiche, bilan) ne pose jamais deux fois la même phrase (#757). Pour une
	    banque où une phrase porte plusieurs cibles (« le complément d'objet » puis « le
	    complément circonstanciel » de la même phrase) : deux items sur la même phrase,
	    l'un aiderait à résoudre l'autre. Active `generateSession` (`serieSansPhraseRepetee`) ;
	    absent, la leçon tire item par item comme avant. Le runner d'écran déduplique déjà
	    par phrase, la révision et le bilan guidé tirent un seul item à la fois. */
	seriePhrasesDistinctes?: boolean;
}): ExerciseType {
	const {
		banque,
		consigne,
		consigneEcrite,
		cibleLabel,
		ce2,
		levels = ['cm1'],
		modes = MODE_CLIC,
		seriePhrasesDistinctes = false,
	} = opts;
	const defaut: VarianteClicMot = { banque, consigne, consigneEcrite, cibleLabel };
	// Niveaux triés par ordre scolaire (comme `calibrated`) : `niveaux[0]` est le plus bas
	// déclaré, c'est le repli quand aucun niveau n'est transmis.
	const niveaux = LEVEL_ORDER.filter((l) => levels.includes(l));
	const variante = (level?: SchoolLevel): VarianteClicMot => {
		if (!ce2) return defaut;
		// Résolution par le MÉCANISME DU MOTEUR (`closestSupported`), le même que
		// `effectiveLevel`/`labelLecon` : un niveau non déclaré (CM2) doit recevoir la
		// variante du niveau vers lequel le catalogue le replie, sinon le titre de la leçon
		// (résolu, lui, par `labelLecon`) contredirait le contenu servi.
		return closestSupported(niveaux, level ?? niveaux[0]) === 'ce2' ? ce2 : defaut;
	};
	return {
		modes,
		// Consigne de FICHE = forme écrite (#777) ; l'exercice garde la consigne du geste.
		consigne: (level) => consigneEcriteClicMot(variante(level)),
		exerciseKind: 'clicMot',
		levels,
		generate(gen?: GenerateOpts): Exercise {
			const v = variante(gen?.level);
			return itemClicMot(choice(v.banque), v.consigne, v.cibleLabel);
		},
		...(seriePhrasesDistinctes
			? {
					generateSession: (count: number, gen?: GenerateOpts): Exercise[] =>
						serieSansPhraseRepetee(variante(gen?.level), count),
				}
			: {}),
		check: () => false,
	};
}

/** Série de `count` items sur des phrases TOUTES différentes (#757) : les phrases de la
    banque sont mélangées, et chacune donne UNE de ses cibles, tirée au hasard. Une banque
    qui a moins de phrases que la série rend une série plus courte plutôt que de reposer
    une phrase : l'appelant (`genItems`) accepte une série incomplète, et une phrase
    répétée viderait l'item suivant. Pas de boucle : un seul passage sur la banque. */
export function serieSansPhraseRepetee(v: VarianteClicMot, count: number): Exercise[] {
	const parPhrase = new Map<string, PhraseClicMot[]>();
	for (const p of v.banque) {
		const cle = p.tokens.join('|');
		const groupe = parPhrase.get(cle);
		if (groupe) groupe.push(p);
		else parPhrase.set(cle, [p]);
	}
	return sample([...parPhrase.values()], Math.max(0, count)).map((groupe) =>
		itemClicMot(choice(groupe), v.consigne, v.cibleLabel),
	);
}

/* ============================================================
   Vocabulaire grammatical PARTAGÉ entre classes (#530).
   ------------------------------------------------------------
   Les ensembles de mots ci-dessous sont lus par des banques de DEUX classes (cf. l'en-tête
   de ce module) : ils appartiennent donc au moteur, pas à la première leçon qui les a
   introduits. Ce sont des ensembles de FORMES, sans consigne ni libellé — ceux-là restent
   dans la banque de la nature concernée, où ils se lisent avec ses garde-fous.
   ============================================================ */

/* Sous-catégories de déterminant demandées au CM1 (#437). Le CE2, lui, travaille les
   déterminants EN BLOC (#436) : il lit l'UNION de ces trois ensembles (`DET_CE2`). */
export type SousCatDet = 'article' | 'possessif' | 'demonstratif';

export const DET_SETS: Record<SousCatDet, Set<string>> = {
	article: new Set(['le', 'la', 'les', 'un', 'une', 'des']),
	possessif: new Set([
		'mon',
		'ma',
		'mes',
		'ton',
		'ta',
		'tes',
		'son',
		'sa',
		'ses',
		'notre',
		'nos',
		'votre',
		'vos',
		'leur',
		'leurs',
	]),
	demonstratif: new Set(['ce', 'cet', 'cette', 'ces']),
};

/* Rôles de pronom personnel distingués au CM1 (#437). Au CE2 (#436), seul le rôle SUJET
   est travaillé, mais `PRON_SUJET` sert aux DEUX classes — et même à une troisième leçon :
   le garde-fou des déterminants CE2 s'en sert pour écarter le « leur » PRONOM (« je leur
   parle ») du « leur » DÉTERMINANT (« leur maison »). */
export type RolePron = 'sujet' | 'complement';

export const PRON_SUJET = new Set(['je', 'tu', 'il', 'elle', 'on', 'nous', 'vous', 'ils', 'elles']);
export const PRON_COMPL = new Set(['me', 'te', 'lui', 'leur', 'se', 'nous', 'vous']);
/* Formes NON ambiguës (un seul rôle) — nous/vous exclus (partagés par les deux rôles). */
export const PRON_SUJET_STRICT = new Set(['je', 'tu', 'il', 'elle', 'on', 'ils', 'elles']);
export const PRON_COMPL_STRICT = new Set(['me', 'te', 'lui', 'leur', 'se']);

/* ---------- Adjectif : vocabulaire partagé CE2 / CM1 (#436, #528) ----------
   Au CE2 l'adjectif est une NATURE à reconnaître ; au CM1 on lui demande sa FONCTION
   (épithète ou attribut, programme §5.1). Les deux banques se défendent des mêmes
   formes trompeuses et comparent les mots avec la même heuristique de radical : ces
   deux briques-LÀ vivent ici, par la règle énoncée en tête de ce module. Deux listes
   d'interdits qui divergeraient reviendraient à accepter au CM1 ce qu'on refuse au CE2 —
   et c'est le CM1 qui en pâtirait, lui qui doit en plus NOMMER la fonction.

   CE QUI N'Y EST PLUS, et la raison vaut pour le prochain ajout : `FonctionAdj` et
   `VERBES_ETAT_FORMES` ont vécu ici un temps, alors qu'aucune banque CE2 ne les lit. Ils
   sont descendus dans `grammaire-clic-mot-adjectif.ts`, où ils servent. Une règle
   « vocabulaire PARTAGÉ entre classes » ne tient que si on ne la relâche pas au cas par
   cas : le jour où elle admet « partagé ou pas, c'est du vocabulaire », elle ne dit plus
   rien sur ce qu'on trouve ici, et chaque banque reprend l'habitude de copier. */

/* Garde-fou, pas une liste exhaustive : les formes qu'aucune banque d'adjectif ne veut
   voir apparaître — participes passés à valeur adjectivale (ils rouvrent la confusion
   avec le passé composé, auxiliaire invisible) et nationalités, qui se substantivent
   (« un Anglais »). Vaut pour la cible comme pour un simple distracteur de la phrase. */
export const ADJ_INTERDITS = new Set([
	'fatigué',
	'fatiguée',
	'fatigués',
	'fatiguées',
	'cassé',
	'cassée',
	'cassés',
	'cassées',
	'fermé',
	'fermée',
	'ouvert',
	'ouverte',
	'rempli',
	'remplie',
	'mouillé',
	'mouillée',
	'trempé',
	'trempée',
	'endormi',
	'endormie',
	'assis',
	'assise',
	'couché',
	'couchée',
	'allumé',
	'allumée',
	'éteint',
	'éteinte',
	'rangé',
	'rangée',
	'perdu',
	'perdue',
	'blessé',
	'blessée',
	'gelé',
	'gelée',
	'sucré',
	'sucrée',
	'salé',
	'salée',
	'coloré',
	'colorée',
	'doré',
	'dorée',
	'poli',
	'polie',
	'cuit',
	'cuite',
	'brûlé',
	'brûlée',
	'déchiré',
	'déchirée',
	'fané',
	'fanée',
	'français',
	'française',
	'anglais',
	'anglaise',
	'espagnol',
	'espagnole',
	'italien',
	'italienne',
	'chinois',
	'chinoise',
	'allemand',
	'allemande',
]);

/** Radical GROSSIER (minuscule, marque du pluriel puis du féminin retirées) : sert
    uniquement à rapprocher, dans une même phrase, deux mots de la même famille que
    l'adjectif visé (« grand » / « grande », « calme » / « calmement »). Heuristique
    assumée, pas une analyse morphologique. */
export function radicalAdj(mot: string): string {
	let r = mot.toLowerCase();
	if (r.endsWith('s')) r = r.slice(0, -1);
	if (r.endsWith('e')) r = r.slice(0, -1);
	return r;
}

/** Tous les déterminants reconnus : l'UNION des trois sous-catégories, et la SEULE
    source de cette union. Quatre banques en ont besoin pour des raisons différentes —
    l'adjectif CM1 (un adjectif collé derrière un déterminant ouvre un groupe nominal, il
    ne peut donc pas être attribut), les déterminants CE2 (qui les travaillent EN BLOC,
    la sous-catégorisation étant un attendu CM1), « Repère le groupe nominal » et
    « Nomme les mots du groupe » (où le déterminant ouvre le groupe à délimiter). Les
    quatre recopiaient le même `new Set([...article, ...possessif, ...demonstratif])` :
    quatre listes identiques par chance, que rien n'obligeait à le rester. */
export const DET_TOUS = new Set<string>([
	...DET_SETS.article,
	...DET_SETS.possessif,
	...DET_SETS.demonstratif,
]);
