/* ============================================================
   #757 critère 3 — « La fiche imprimée de chaque leçon a une consigne faisable sur papier
   (souligner, entourer) et un corrigé juste. »
   Arbitrage A1 du 28/12/2026 : option S (contrat, § 5).

   - L1 (`fr-gram-complement-objet-cc`) et L2 (`fr-gram-cod-coi`) : chaque exercice porte le
     drapeau opt-in `papier: 'souligner'` ; l'item de fiche et de bilan porte
     `souligner = { quoi, tokens, cibleIndices }`, repris de l'exercice ;
     · la FEUILLE imprime « Souligne <quoi> : » puis la phrase, sans champ, et rien n'y est
       souligné d'avance ;
     · le CORRIGÉ souligne exactement les mots attendus, par la FORME ;
     · l'ÉCRAN (bilan guidé, séance partagée) garde le repli « Recopie <quoi> : « phrase » »
       et son champ.
   - L3 (`fr-gram-pronom-objet`) : cases à cocher, « Coche », corrigé coché.

   « Par la forme » est lu ici comme la balise `<u>` : c'est le seul soulignement qui reste
   un trait sous le mot sans feuille de style (impression en noir et blanc, mode lecture,
   CSS absente), là où une couleur ou une classe stylée disparaît. Un soulignement porté par
   une classe devrait prouver sa forme dans la feuille de style : à décider par écrit, et à
   n'étendre qu'à un seul endroit, `estSoulignement`.

   Écrit AVANT l'implémentation, par un auteur distinct : rouge à l'arrivée (les trois
   leçons n'existent pas). Les attendus viennent du contrat et de l'exercice tiré (phrase,
   groupe attendu), validé par ailleurs contre l'oracle (`cm1-757-complements-*.test.ts`),
   jamais des chaînes du rendu. Chaque détecteur a ses TÉMOINS sur un rendu fabriqué : ce
   qu'il doit signaler, et le cas voisin qu'il ne doit pas signaler.

   Ce que ce fichier ne refait pas :
   - impression-gate.test.ts : gestes et marqueurs sur toute la page, zone de réponse et
     réponse révélée de toute question, corrigé fidèle (détecteurs étendus à la question
     « Souligne … : » pour #757) ;
   - impression-libelles.test.ts, section 4 : la consigne de FICHE des leçons « clique sur
     le mot » (recopie à l'écran ; « Souligne » sur papier quand l'exercice le demande) ;
   - cm1-757-empreintes.test.ts : `fr-gram-groupe-nominal`, `fr-gram-clic-pron` et
     `fr-gram-pronom-sujet` inchangés, fiche imprimée et corrigé compris (critère 23).
   ============================================================ */
import { describe, it, expect } from 'vitest';
import {
	getLessonById,
	itemDepuisExercice,
	type LessonDef,
	type SchoolLevel,
} from '../src/core/catalog';
import type { Exercise } from '../src/core/exercise';
import { buildLessonFiche, genItems, QUESTIONS_PAR_FICHE } from '../src/core/build';
import { buildPrintableDOM } from '../src/core/lessons';
import { checkItemAnswer, createRenderContext, renderItem, type Item } from '../src/core/items';
import { withSeed } from '../src/core/utils';
import { joindrePhrase } from '../src/data/francais/grammaire-clic-mot';
import { premierGeste } from './gardes-gestes';

const L1 = 'fr-gram-complement-objet-cc';
const L2 = 'fr-gram-cod-coi';
const L3 = 'fr-gram-pronom-objet';
const LECONS_SOULIGNER = [L1, L2];

/** Graines : items rendus un par un, documents imprimés (fiche de 8 questions, bilan de
    3), et tirages qui servent d'index pour retrouver l'exercice d'une question imprimée. */
const GRAINES_ITEM = 80;
const GRAINES_FICHE = Array.from({ length: 10 }, (_, k) => k + 1);
const GRAINES_BILAN = Array.from({ length: 8 }, (_, k) => k + 1);
const TIRAGES_INDEX = 3000;

function def(id: string): LessonDef {
	const l = getLessonById(id);
	expect(l, `leçon ${id} absente du catalogue`).toBeDefined();
	return l!;
}

/* ---------- Lecture d'un rendu (parcours d'arbre maison, sans sélecteur CSS : cf.
   l'en-tête d'impression-gate sur la mémoire de happy-dom) ---------- */

function dom(balisage: string): HTMLElement {
	const racine = document.createElement('div');
	racine.innerHTML = balisage;
	return racine;
}

type Predicat = (e: Element) => boolean;
const balise = (e: Element): string => e.tagName.toLowerCase();
const aClasse =
	(...noms: string[]): Predicat =>
	(e) =>
		noms.some((c) => e.classList.contains(c));

/** Descendants (racine exclue) qui satisfont `garder` ; avec `sansImbriques`, on ne
    descend pas sous un élément retenu. */
function chercher(racine: Element, garder: Predicat, sansImbriques = false): Element[] {
	const out: Element[] = [];
	const visiter = (e: Element): void => {
		for (const c of e.children) {
			if (garder(c)) {
				out.push(c);
				if (sansImbriques) continue;
			}
			visiter(c);
		}
	};
	visiter(racine);
	return out;
}

const estChampCache = (e: Element): boolean =>
	balise(e) === 'input' && e.getAttribute('type') === 'hidden';
const BALISES_INVISIBLES = new Set(['title', 'desc', 'script', 'style']);
const estInvisible = (e: Element): boolean =>
	BALISES_INVISIBLES.has(balise(e)) ||
	aClasse('screen-only', 'sr-only')(e) ||
	e.hasAttribute('hidden') ||
	estChampCache(e);

/** Ce qu'on remplit à la main : un champ visible, une case à compléter. */
const estChamp: Predicat = (e) =>
	((balise(e) === 'input' || balise(e) === 'textarea') && !estChampCache(e)) ||
	aClasse('cloze-box')(e);

/** Balises qui passent à la ligne : seules frontières qui séparent deux mots à la lecture.
    Un `<span>` ou un `<u>` ne coupe rien (« son <u>lapin</u>. » se lit « son lapin. »). */
const BLOCS = new Set(['div', 'p', 'li', 'ul', 'ol', 'br', 'table', 'tr', 'td', 'th']);

/** Espaces réduites, apostrophe droite, forme NFC. */
const normaliser = (s: string): string =>
	s.normalize('NFC').replace(/[’ʼ]/g, "'").replace(/\s+/g, ' ').trim();

/** Texte tel qu'on le lit sur la feuille, normalisé. */
function lu(racine: Node): string {
	const morceaux: string[] = [];
	const parcourir = (n: Node): void => {
		if (n.nodeType === 3) {
			morceaux.push(n.textContent ?? '');
			return;
		}
		if (!(n instanceof Element)) {
			n.childNodes.forEach(parcourir);
			return;
		}
		if (estInvisible(n)) return;
		const bloc = BLOCS.has(balise(n));
		if (bloc) morceaux.push(' ');
		n.childNodes.forEach(parcourir);
		if (bloc) morceaux.push(' ');
	};
	parcourir(racine);
	return normaliser(morceaux.join(''));
}

/** Comparaison de phrases insensible aux espaces (une espace insécable avant « ? » ou une
    frontière de bloc ne sont pas des différences de phrase). */
const sansEspaces = (s: string): string =>
	s.normalize('NFC').replace(/[’ʼ]/g, "'").replace(/\s+/g, '');
const sansGuillemets = (s: string): string => s.trim().replace(/^«\s*/u, '').replace(/\s*»$/u, '');

/** Soulignement par la FORME (cf. en-tête). */
const estSoulignement: Predicat = (e) => balise(e) === 'u';

/** Tâche d'écriture (même définition que dans impression-libelles) : la feuille « souligne »
    n'a pas de champ, demander d'y écrire serait une consigne impossible. */
const TACHE_ECRITE = /(?<!\p{L})(?:(?:re)?copi(?:e|es|ez|er)|écri(?:s|re|vez|t))(?!\p{L})/iu;

/** « Souligne <quoi> : <phrase> ». `quoi` s'arrête au premier deux-points. */
const DEMANDE = /^(.*?(?<!\p{L})Souligne(?!\p{L})\s+(.+?)\s*:)\s*(\S.*)$/u;

/* ---------- Détecteur d'une question « souligne » imprimée ---------- */

/** Ce qu'une question doit demander et ce que son corrigé doit souligner. */
interface Attendu {
	quoi: string;
	tokens: readonly string[];
	cibleIndices: readonly number[];
}

interface Faute {
	cle: string;
	texte: string;
}

type Partie = 'feuille' | 'corrigé';
const PARTIES: readonly Partie[] = ['feuille', 'corrigé'];

const motsAttendus = (a: Attendu): string =>
	normaliser(a.cibleIndices.map((i) => a.tokens[i]).join(' '));

function defautsSouligner(q: Element, a: Attendu, partie: Partie): Faute[] {
	const d: Faute[] = [];
	const texte = lu(q);
	if (chercher(q, estChamp).length > 0) {
		d.push({ cle: 'champ', texte: `champ à remplir sur une feuille à souligner : « ${texte} »` });
	}
	const m = DEMANDE.exec(texte);
	if (!m) {
		d.push({ cle: 'demande', texte: `ne demande pas « Souligne <quoi> : » : « ${texte} »` });
		return d;
	}
	const [, consigne, quoi, phrase] = m;
	const geste = premierGeste(consigne);
	if (geste) d.push({ cle: 'geste', texte: `geste d'écran « ${geste} » dans « ${consigne} »` });
	const ecrire = TACHE_ECRITE.exec(consigne);
	if (ecrire) {
		d.push({ cle: 'écrire', texte: `demande d'écrire (« ${ecrire[0]} ») : « ${consigne} »` });
	}
	if (quoi !== normaliser(a.quoi)) {
		d.push({ cle: 'quoi', texte: `demande « ${quoi} » au lieu de « ${a.quoi} »` });
	}
	if (sansEspaces(sansGuillemets(phrase)) !== sansEspaces(joindrePhrase([...a.tokens]))) {
		d.push({
			cle: 'phrase',
			texte: `phrase imprimée « ${phrase} » au lieu de « ${joindrePhrase([...a.tokens])} »`,
		});
	}
	const soulignes = chercher(q, estSoulignement, true)
		.map((u) => lu(u))
		.filter((s) => s !== '');
	if (partie === 'feuille') {
		if (soulignes.length > 0) {
			d.push({
				cle: 'révélée',
				texte: `la feuille souligne déjà « ${soulignes.join(' ')} » : la réponse est donnée`,
			});
		}
	} else if (soulignes.join(' ') !== motsAttendus(a)) {
		d.push({
			cle: 'soulignés',
			texte:
				soulignes.length === 0
					? `rien n'est souligné (balise <u>) au corrigé de « ${texte} »`
					: `souligne « ${soulignes.join(' ')} » au lieu de « ${motsAttendus(a)} »`,
		});
	}
	return d;
}

/* ---------- Retrouver l'exercice d'une question imprimée ----------
   Une fiche ou un bilan régénère ses items : on ne peut pas les apparier un à un. On
   indexe donc les exercices tirés par leur phrase ; « quoi » départage les cibles d'une
   même phrase (le complément d'objet ou le circonstanciel, le COD ou le COI). */

interface Entree extends Attendu {
	/** Clé de lecture : la phrase sans espaces. */
	phrase: string;
}

function indexDes(l: LessonDef, niveau: SchoolLevel): Map<string, Entree[]> {
	const index = new Map<string, Entree[]>();
	const vues = new Set<string>();
	for (let g = 1; g <= TIRAGES_INDEX; g++) {
		const ex = withSeed(g, () => l.exerciseType.generate({ level: niveau }));
		if (ex.type !== 'clicMot') continue;
		const quoi = itemDepuisExercice(l, ex).souligner?.quoi ?? '';
		const phrase = sansEspaces(joindrePhrase(ex.tokens));
		const cle = `${phrase}¦${quoi}¦${ex.cibleIndices.join(',')}`;
		if (vues.has(cle)) continue;
		vues.add(cle);
		const liste = index.get(phrase) ?? [];
		liste.push({ quoi, tokens: ex.tokens, cibleIndices: ex.cibleIndices, phrase });
		index.set(phrase, liste);
	}
	return index;
}

/** L'exercice dont vient la question, ou la raison pour laquelle on ne le retrouve pas. */
function retrouver(index: Map<string, Entree[]>, q: Element): Entree | string {
	const texte = lu(q);
	const m = DEMANDE.exec(texte);
	if (!m) return `ne demande pas « Souligne <quoi> : » : « ${texte} »`;
	const [, , quoi, phrase] = m;
	const candidats = (index.get(sansEspaces(sansGuillemets(phrase))) ?? []).filter(
		(e) => normaliser(e.quoi) === quoi,
	);
	if (candidats.length === 0)
		return `aucun exercice tiré ne demande « ${quoi} » dans « ${phrase} »`;
	if (candidats.length > 1) {
		return `question ambiguë : « ${quoi} » désigne ${candidats.length} groupes de « ${phrase} »`;
	}
	return candidats[0];
}

/** Sépare un document « avec corrigé » de part et d'autre de la page de garde du corrigé. */
function scinder(racine: HTMLElement): { vierge: HTMLElement; corrige: HTMLElement | null } {
	const pages = [...racine.children];
	const garde = pages.findIndex((p) => p.classList.contains('cover-corrige'));
	const vierge = document.createElement('div');
	const corrige = document.createElement('div');
	pages.forEach((p, i) => {
		if (garde < 0 || i < garde) vierge.appendChild(p);
		else if (i > garde) corrige.appendChild(p);
	});
	return { vierge, corrige: garde < 0 ? null : corrige };
}

const ficheImprimee = (
	id: string,
	niveau: SchoolLevel,
	graine: number,
	corrige: boolean,
): HTMLElement =>
	dom(
		withSeed(graine, () =>
			buildLessonFiche(id, niveau, createRenderContext({ printMode: true, corrigeMode: corrige })),
		).balisage,
	);

const bilanImprime = (
	id: string,
	niveau: SchoolLevel,
	graine: number,
): ReturnType<typeof scinder> =>
	scinder(
		dom(
			withSeed(graine, () =>
				buildPrintableDOM({
					title: 'Bilan',
					lessonIds: [id],
					kind: 'bilan',
					nbQ: 3,
					corrige: true,
					level: niveau,
				}),
			).balisage,
		),
	);

/** Feuille et corrigé, question par question, face à l'exercice retrouvé. */
function defautsDocument(
	index: Map<string, Entree[]>,
	vierge: Element,
	corrige: Element | null,
	question: Predicat,
): string[] {
	const qv = chercher(vierge, question, true);
	const qc = corrige ? chercher(corrige, question, true) : [];
	const d: string[] = [];
	if (qv.length === 0) d.push('aucune question imprimée');
	if (!corrige) d.push('pas de corrigé');
	else if (qc.length !== qv.length) {
		d.push(`${qc.length} question(s) au corrigé pour ${qv.length} sur la feuille`);
	}
	qv.forEach((q, i) => {
		const e = retrouver(index, q);
		if (typeof e === 'string') {
			d.push(e);
			return;
		}
		for (const f of defautsSouligner(q, e, 'feuille')) d.push(`feuille : ${f.texte}`);
		if (qc[i])
			for (const f of defautsSouligner(qc[i], e, 'corrigé')) d.push(`corrigé : ${f.texte}`);
	});
	return d;
}

/** Consigne de bloc d'un bilan imprimé : ni geste, ni écriture sans champ. */
function defautsConsignesDeBloc(vierge: Element): string[] {
	const d: string[] = [];
	for (const c of chercher(vierge, aClasse('bloc-consigne'))) {
		const texte = lu(c);
		const geste = premierGeste(texte);
		if (geste) d.push(`consigne de bloc, geste « ${geste} » : « ${texte} »`);
		if (TACHE_ECRITE.test(texte))
			d.push(`consigne de bloc qui fait écrire sans champ : « ${texte} »`);
	}
	return d;
}

/* ---------- Un item « clique sur le mot », tiré puis rendu ---------- */

type ClicMot = Extract<Exercise, { type: 'clicMot' }>;

/** Les exercices tirés sur `GRAINES_ITEM` graines ; un format autre que « clicMot » est
    une faute en soi. */
function tirages(l: LessonDef, niveau: SchoolLevel): { exercices: ClicMot[]; fautes: string[] } {
	const exercices: ClicMot[] = [];
	const fautes: string[] = [];
	for (let g = 1; g <= GRAINES_ITEM; g++) {
		const ex = withSeed(g, () => l.exerciseType.generate({ level: niveau }));
		if (ex.type === 'clicMot') exercices.push(ex);
		else fautes.push(`graine ${g} : format « ${ex.type} », pas « clicMot »`);
	}
	return { exercices, fautes };
}

/** Le drapeau de l'exercice et la face papier de l'item (contrat § 5). */
function defautsDrapeau(l: LessonDef, ex: ClicMot): Faute[] {
	const d: Faute[] = [];
	if (ex.papier !== 'souligner') {
		d.push({ cle: 'drapeau', texte: `drapeau papier : ${String(ex.papier)}` });
	}
	const s = itemDepuisExercice(l, ex).souligner;
	if (!s) return [...d, { cle: 'item', texte: 'item sans « souligner »' }];
	if (JSON.stringify(s.tokens) !== JSON.stringify(ex.tokens)) {
		d.push({
			cle: 'tokens',
			texte: `tokens ${JSON.stringify(s.tokens)} ≠ ${JSON.stringify(ex.tokens)}`,
		});
	}
	if (JSON.stringify(s.cibleIndices) !== JSON.stringify(ex.cibleIndices)) {
		d.push({
			cle: 'cibleIndices',
			texte: `cibleIndices ${JSON.stringify(s.cibleIndices)} ≠ ${JSON.stringify(ex.cibleIndices)}`,
		});
	}
	// Ce qu'on fait souligner nomme la cible de l'exercice (« le COD »…).
	if (!ex.cibleLabel || !s.quoi.includes(ex.cibleLabel)) {
		d.push({ cle: 'quoi', texte: `quoi « ${s.quoi} » ne nomme pas « ${String(ex.cibleLabel)} »` });
	}
	const geste = premierGeste(s.quoi);
	if (geste) d.push({ cle: 'geste', texte: `quoi « ${s.quoi} » : geste d'écran « ${geste} »` });
	return d;
}

/** L'écran (bilan guidé, séance partagée) garde le repli « Recopie » : un champ, la même
    cible que le papier, rien de souligné avant correction, le groupe accepté. */
function defautsEcran(l: LessonDef, ex: ClicMot): string[] {
	const it = itemDepuisExercice(l, ex);
	const quoi = it.souligner?.quoi ?? ex.cibleLabel ?? '?';
	const ecran = dom(renderItem(it, createRenderContext()).balisage);
	const texte = lu(ecran);
	const d: string[] = [];
	if (chercher(ecran, estChamp).length === 0) d.push(`aucun champ : « ${texte} »`);
	if (!texte.includes(`Recopie ${normaliser(quoi)}`)) {
		d.push(`ne demande pas « Recopie ${quoi} » : « ${texte} »`);
	}
	if (chercher(ecran, estSoulignement).length > 0) {
		d.push(`réponse soulignée à l'écran avant correction : « ${texte} »`);
	}
	const groupe = ex.cibleIndices.map((i) => ex.tokens[i]).join(' ');
	if (!checkItemAnswer(it, groupe)) d.push(`le groupe « ${groupe} » est refusé`);
	return d;
}

/** L'item rendu sur papier, feuille puis corrigé ; clés préfixées par la partie. */
function defautsPapier(l: LessonDef, ex: ClicMot): Faute[] {
	const it: Item = itemDepuisExercice(l, ex);
	const a: Attendu = {
		quoi: it.souligner?.quoi ?? '(item sans « souligner »)',
		tokens: ex.tokens,
		cibleIndices: ex.cibleIndices,
	};
	return PARTIES.flatMap((partie) => {
		const ctx = createRenderContext({ printMode: true, corrigeMode: partie === 'corrigé' });
		return defautsSouligner(dom(renderItem(it, ctx).balisage), a, partie).map((f) => ({
			cle: `${partie}|${f.cle}`,
			texte: `${partie} : ${f.texte}`,
		}));
	});
}

const premieres = (fautes: string[]): string[] => [...new Set(fautes)].slice(0, 8);
const textes = (fautes: Faute[]): string[] => fautes.map((f) => f.texte);

/* ============================================================
   L1 et L2 : l'item porte sa face papier.
   ============================================================ */

describe('#757 critère 3, option S — L1 et L2 : le drapeau et l’item « souligner »', () => {
	for (const id of LECONS_SOULIGNER) {
		it(`${id} : chaque exercice porte papier: 'souligner', et l'item souligner = { quoi, tokens, cibleIndices } de l'exercice`, () => {
			const l = def(id);
			const { exercices, fautes } = tirages(l, 'cm1');
			for (const ex of exercices) fautes.push(...textes(defautsDrapeau(l, ex)));
			expect(premieres(fautes)).toEqual([]);
		});

		it(`${id} : à l'écran (bilan guidé, séance partagée), l'item garde le repli « Recopie » : champ, même quoi, groupe accepté`, () => {
			const l = def(id);
			const { exercices, fautes } = tirages(l, 'cm1');
			for (const ex of exercices) fautes.push(...defautsEcran(l, ex));
			expect(premieres(fautes)).toEqual([]);
		});

		it(`${id} : sur papier, l'item demande « Souligne <quoi> : » puis la phrase, sans champ, sans rien de souligné ; au corrigé, <u> sur exactement le groupe attendu`, () => {
			const l = def(id);
			const { exercices, fautes } = tirages(l, 'cm1');
			for (const ex of exercices) fautes.push(...textes(defautsPapier(l, ex)));
			expect(premieres(fautes)).toEqual([]);
		});
	}
});

/* ============================================================
   L1 et L2 : la fiche et le bilan imprimés, avec leur corrigé.
   ============================================================ */

describe('#757 critère 3, option S — L1 et L2 : fiche et bilan imprimés, corrigé juste', () => {
	for (const id of LECONS_SOULIGNER) {
		it(`${id} : fiche imprimée (${GRAINES_FICHE.length} graines) : chaque question « Souligne », le corrigé souligne le groupe de son exercice`, () => {
			const index = indexDes(def(id), 'cm1');
			const fautes = GRAINES_FICHE.flatMap((g) =>
				defautsDocument(
					index,
					ficheImprimee(id, 'cm1', g, false),
					ficheImprimee(id, 'cm1', g, true),
					aClasse('conj-op'),
				).map((f) => `graine ${g} : ${f}`),
			);
			expect(premieres(fautes)).toEqual([]);
		});

		it(`${id} : bilan imprimé (${GRAINES_BILAN.length} graines) : mêmes exigences, et la consigne de bloc ne demande ni d'écrire ni un geste`, () => {
			const index = indexDes(def(id), 'cm1');
			const fautes: string[] = [];
			for (const g of GRAINES_BILAN) {
				const { vierge, corrige } = bilanImprime(id, 'cm1', g);
				for (const f of [
					...defautsDocument(index, vierge, corrige, aClasse('bop')),
					...defautsConsignesDeBloc(vierge),
				]) {
					fautes.push(`graine ${g} : ${f}`);
				}
			}
			expect(premieres(fautes)).toEqual([]);
		});
	}
});

/* ============================================================
   L1 et L2 : une série ne repose pas deux fois la même phrase (relecture impression).
   ------------------------------------------------------------
   Une phrase à deux compléments donne deux items, un par cible. Tirés dans la même série,
   l'un aide à résoudre l'autre : la fiche de la leçon 1 a proposé « Lucas, chaque soir,
   promène sa chienne. » deux fois, une fois pour chaque groupe. La fiche (8 questions)
   et le bilan (3) passent tous deux par `genItems`, qui doit rendre le compte demandé.
   La leçon 3 n'est pas concernée (une seule cible par phrase).
   ============================================================ */

const GRAINES_SERIE = 1000;
const SUPPORTS: [string, number][] = [
	['fiche', QUESTIONS_PAR_FICHE],
	['bilan', 3],
];

/** La phrase d'un item, sans sa cible : la citation qui suit « : » dans la question
    repliée (« Recopie <quoi> : « phrase » »). Lue dans le TEXTE, pas dans `souligner`. */
function phraseDeLItem(it: Item): string | null {
	const m = /:\s*«\s*(.+?)\s*»\s*@?\s*$/u.exec(it.text);
	return m ? m[1].trim() : null;
}

/** Les phrases qu'une série pose plus d'une fois ; une phrase illisible est une faute. */
function doublonsDePhrase(items: readonly Item[]): string[] {
	const vues = new Map<string, { phrase: string; n: number }>();
	const d: string[] = [];
	for (const it of items) {
		const p = phraseDeLItem(it);
		if (p === null) {
			d.push(`phrase illisible dans « ${it.text} »`);
			continue;
		}
		const cle = sansEspaces(p);
		const vue = vues.get(cle);
		vues.set(cle, { phrase: p, n: (vue?.n ?? 0) + 1 });
	}
	for (const { phrase, n } of vues.values()) if (n > 1) d.push(`« ${phrase} » × ${n}`);
	return d;
}

describe('#757 relecture impression — L1 et L2 : une série ne repose pas deux fois la même phrase', () => {
	for (const id of LECONS_SOULIGNER) {
		for (const [support, n] of SUPPORTS) {
			it(`${id} : ${support} (${n} questions, ${GRAINES_SERIE} graines) : ${n} items, aucune phrase deux fois`, () => {
				const l = def(id);
				const fautes: string[] = [];
				for (let g = 1; g <= GRAINES_SERIE; g++) {
					const items = withSeed(g, () => genItems(l, n, 'cm1'));
					if (items.length !== n) fautes.push(`graine ${g} : ${items.length} items pour ${n}`);
					for (const f of doublonsDePhrase(items)) fautes.push(`graine ${g} : ${f}`);
				}
				expect(premieres(fautes), `${fautes.length} faute(s)`).toEqual([]);
			});
		}
	}

	it('témoins : deux cibles sur la même phrase sont signalées, deux phrases différentes non', () => {
		const item = (quoi: string, phrase: string): Item => ({
			text: `Recopie ${quoi} : « ${phrase} » @`,
			answer: '',
			kind: 'text',
		});
		const lucas = 'Lucas, chaque soir, promène sa chienne.';
		expect(
			doublonsDePhrase([
				item("le complément d'objet", lucas),
				item('le complément circonstanciel', lucas),
			]),
		).toHaveLength(1);
		expect(
			doublonsDePhrase([
				item("le complément d'objet", lucas),
				item('le complément circonstanciel', 'Les enfants dansent sous la pluie.'),
			]),
		).toEqual([]);
		// Un repère « qui contient le mot « … » » dans la cible ne trompe pas la lecture.
		expect(phraseDeLItem(item('le groupe nominal qui contient le mot « chienne »', lucas))).toBe(
			lucas,
		);
		expect(doublonsDePhrase([{ text: 'Sans citation @', answer: '', kind: 'text' }])).toEqual([
			'phrase illisible dans « Sans citation @ »',
		]);
	});
});

/* ============================================================
   L3 : la fiche imprimée se coche.
   ============================================================ */

/** Une question à cocher est identifiée par son énoncé et ses choix (triés) : la clé de
    sa réponse. Le gras (`**`) et le trou (`@`) ne s'impriment pas tels quels. */
const cleQcm = (question: string, choix: readonly string[]): string =>
	JSON.stringify([
		normaliser(question.replace(/\*\*/g, '').replace(/@/g, ' ')),
		choix.map(normaliser).sort(),
	]);

function reponsesDe(l: LessonDef, niveau: SchoolLevel): Map<string, string> {
	const reponses = new Map<string, string>();
	for (let g = 1; g <= TIRAGES_INDEX; g++) {
		const ex = withSeed(g, () => l.exerciseType.generate({ level: niveau }));
		if (ex.type === 'qcm') reponses.set(cleQcm(ex.question, ex.choices), ex.answer);
	}
	return reponses;
}

const COCHE = /(?<!\p{L})Coche(?!\p{L})/u;
const estCase: Predicat = (e) => balise(e) === 'li' && aClasse('qcm-print-choice')(e);
const estCochee = (li: Element): boolean =>
	chercher(li, aClasse('qcm-print-box--checked')).length > 0;

/** Une fiche à cocher et son corrigé : consigne « Coche », `nbCases` cases par question,
    un groupe en gras, rien de coché sur la feuille ; au corrigé, une seule case cochée,
    celle de la réponse de l'exercice. */
function defautsCoche(
	reponses: Map<string, string>,
	feuille: Element,
	corrige: Element,
	nbCases: number,
): Faute[] {
	const d: Faute[] = [];
	const consignes = chercher(feuille, aClasse('consigne-line')).map((e) => lu(e));
	if (!consignes.some((t) => COCHE.test(t))) {
		d.push({ cle: 'consigne', texte: `consigne de fiche ${JSON.stringify(consignes)}` });
	}
	const qv = chercher(feuille, aClasse('conj-op'), true);
	const qc = chercher(corrige, aClasse('conj-op'), true);
	if (qv.length === 0) d.push({ cle: 'questions', texte: 'aucune question imprimée' });
	if (qc.length !== qv.length) {
		d.push({ cle: 'nombre', texte: `${qc.length} question(s) au corrigé pour ${qv.length}` });
	}
	qv.forEach((q, i) => {
		const cases = chercher(q, estCase);
		if (cases.length !== nbCases) {
			d.push({ cle: 'cases', texte: `${cases.length} case(s) pour « ${lu(q)} »` });
		}
		if (cases.some(estCochee)) {
			d.push({ cle: 'cochée-feuille', texte: `case cochée sur la feuille : « ${lu(q)} »` });
		}
		// « le groupe en gras » : la consigne de l'exercice le désigne ainsi.
		if (!chercher(q, (e) => ['strong', 'b'].includes(balise(e))).some((e) => lu(e) !== '')) {
			d.push({ cle: 'gras', texte: `aucun groupe en gras : « ${lu(q)} »` });
		}
		const qq = qc[i];
		if (!qq) return;
		const enonce = lu(chercher(q, aClasse('qcm-print-q'))[0] ?? q);
		const labels = chercher(q, aClasse('qcm-print-label')).map((e) => lu(e));
		const attendue = reponses.get(cleQcm(enonce, labels));
		const cochees = chercher(qq, estCase).filter(estCochee);
		if (attendue === undefined) {
			d.push({
				cle: 'introuvable',
				texte: `« ${enonce} » ${JSON.stringify(labels)} : jamais tiré`,
			});
		} else if (cochees.length !== 1) {
			d.push({
				cle: 'cochées',
				texte: `${cochees.length} case(s) cochée(s) au corrigé de « ${lu(qq)} »`,
			});
		} else {
			const lue = lu(chercher(cochees[0], aClasse('qcm-print-label'))[0] ?? cochees[0]);
			if (lue !== normaliser(attendue)) {
				d.push({ cle: 'coche', texte: `coche « ${lue} » au lieu de « ${attendue} »` });
			}
		}
	});
	return d;
}

describe('#757 critère 3 — L3 : cases à cocher, « Coche », corrigé coché', () => {
	it(`${L3} : fiche imprimée (${GRAINES_FICHE.length} graines) : « Coche », 4 cases par question, groupe en gras, rien de coché ; le corrigé coche la phrase attendue, une seule`, () => {
		const reponses = reponsesDe(def(L3), 'cm1');
		const fautes = GRAINES_FICHE.flatMap((g) =>
			defautsCoche(
				reponses,
				ficheImprimee(L3, 'cm1', g, false),
				ficheImprimee(L3, 'cm1', g, true),
				4,
			).map((f) => `graine ${g} : ${f.texte}`),
		);
		expect(premieres(fautes)).toEqual([]);
	});

	it(`${L3} : bilan imprimé : la consigne de bloc dit « Coche »`, () => {
		def(L3);
		const fautes: string[] = [];
		for (const g of GRAINES_BILAN) {
			const consignes = chercher(bilanImprime(L3, 'cm1', g).vierge, aClasse('bloc-consigne')).map(
				(e) => lu(e),
			);
			if (!consignes.some((t) => COCHE.test(t))) {
				fautes.push(`graine ${g} : consignes de bloc ${JSON.stringify(consignes)}`);
			}
		}
		expect(fautes).toEqual([]);
	});
});

/* ============================================================
   Témoins : les détecteurs, joués sur des rendus FABRIQUÉS.
   ============================================================ */

describe('Témoins des détecteurs de #757 critère 3', () => {
	const A: Attendu = {
		quoi: 'le COD',
		tokens: ['Léa', 'caresse', 'son', 'lapin', '.'],
		cibleIndices: [2, 3],
	};
	const q = (balisage: string): HTMLElement => dom(`<div class="conj-op">${balisage}</div>`);
	const cles = (balisage: string, partie: Partie, a: Attendu = A): string[] =>
		defautsSouligner(q(balisage), a, partie).map((f) => f.cle);

	it('ce qui ne doit PAS être signalé : feuille et corrigé conformes, phrase citée ou non, un <u> par mot', () => {
		expect(cles('Souligne le COD : Léa caresse son lapin.', 'feuille')).toEqual([]);
		expect(cles('<p>Souligne le COD :</p><p>« Léa caresse son lapin. »</p>', 'feuille')).toEqual(
			[],
		);
		// Un champ caché (QCM d'écran) n'est pas un champ à remplir.
		expect(
			cles('Souligne le COD : Léa caresse son lapin.<input type="hidden">', 'feuille'),
		).toEqual([]);
		expect(cles('Souligne le COD : Léa caresse <u>son lapin</u>.', 'corrigé')).toEqual([]);
		expect(cles('Souligne le COD : Léa caresse <u>son</u> <u>lapin</u>.', 'corrigé')).toEqual([]);
		// Élision : « l'école » est un seul mot de la phrase.
		const elision: Attendu = {
			quoi: 'le complément circonstanciel',
			tokens: ['Tom', 'court', 'à', "l'école", '.'],
			cibleIndices: [2, 3],
		};
		expect(
			cles(
				"Souligne le complément circonstanciel : Tom court <u>à l'école</u>.",
				'corrigé',
				elision,
			),
		).toEqual([]);
	});

	it('le repli d’écran sur papier (« Recopie », champ) est signalé', () => {
		expect(
			cles('Recopie le COD : « Léa caresse son lapin. » <input class="ans">', 'feuille'),
		).toEqual(['champ', 'demande']);
		expect(cles('Souligne le COD : Léa caresse son lapin. <input class="ans">', 'feuille')).toEqual(
			['champ'],
		);
		expect(
			cles('Souligne le COD : Léa caresse <span class="cloze-box"></span>.', 'feuille'),
		).toContain('champ');
	});

	it('une consigne qui fait un geste ou fait écrire, une autre cible, une autre phrase sont signalées', () => {
		expect(cles('Souligne le COD que tu touches : Léa caresse son lapin.', 'feuille')).toEqual([
			'geste',
			'quoi',
		]);
		expect(cles('Souligne puis recopie le COD : Léa caresse son lapin.', 'feuille')).toEqual([
			'écrire',
			'quoi',
		]);
		expect(cles('Souligne le COI : Léa caresse son lapin.', 'feuille')).toEqual(['quoi']);
		expect(cles('Souligne le COD : Léa caresse son chat.', 'feuille')).toEqual(['phrase']);
		expect(cles('Souligne le COD :', 'feuille')).toEqual(['demande']);
	});

	it('la feuille qui souligne d’avance, le corrigé en couleur seule, ou qui souligne autre chose, sont signalés', () => {
		expect(cles('Souligne le COD : Léa caresse <u>son lapin</u>.', 'feuille')).toEqual(['révélée']);
		expect(
			cles(
				'Souligne le COD : Léa caresse <span class="ans-corrige" style="color:#b00">son lapin</span>.',
				'corrigé',
			),
		).toEqual(['soulignés']);
		expect(cles('Souligne le COD : Léa caresse son lapin.', 'corrigé')).toEqual(['soulignés']);
		expect(cles('Souligne le COD : <u>Léa</u> caresse son lapin.', 'corrigé')).toEqual([
			'soulignés',
		]);
		expect(cles('Souligne le COD : Léa caresse <u>son</u> lapin.', 'corrigé')).toEqual([
			'soulignés',
		]);
		expect(cles('Souligne le COD : Léa caresse <u>son lapin.</u>', 'corrigé')).toEqual([
			'soulignés',
		]);
	});

	it('retrouver : la question est rattachée à SON exercice, une ambiguïté ou une absence est dite', () => {
		const objet: Entree = {
			quoi: 'le complément d’objet',
			tokens: ['Léa', 'lit', 'un', 'livre', 'le', 'soir', '.'],
			cibleIndices: [2, 3],
			phrase: sansEspaces('Léa lit un livre le soir.'),
		};
		const cc: Entree = { ...objet, quoi: 'le complément circonstanciel', cibleIndices: [4, 5] };
		const index = new Map([[objet.phrase, [objet, cc]]]);
		expect(
			retrouver(index, q('Souligne le complément circonstanciel : Léa lit un livre le soir.')),
		).toBe(cc);
		expect(retrouver(index, q("Souligne le complément d'objet : Léa lit un livre le soir."))).toBe(
			objet,
		);
		expect(typeof retrouver(index, q('Souligne le COD : Léa lit un livre le soir.'))).toBe(
			'string',
		);
		expect(typeof retrouver(index, q('Souligne le complément circonstanciel : Léa dort.'))).toBe(
			'string',
		);
		const doublon = new Map([[objet.phrase, [cc, { ...cc, cibleIndices: [0] }]]]);
		expect(
			retrouver(doublon, q('Souligne le complément circonstanciel : Léa lit un livre le soir.')),
		).toMatch(/ambiguë/u);
	});

	it('defautsDocument : une question en moins au corrigé, ou pas de corrigé, est signalée', () => {
		const e: Entree = { ...A, phrase: sansEspaces('Léa caresse son lapin.') };
		const index = new Map([[e.phrase, [e]]]);
		const feuille = dom('<div class="conj-op">Souligne le COD : Léa caresse son lapin.</div>');
		const juste = dom('<div class="conj-op">Souligne le COD : Léa caresse <u>son lapin</u>.</div>');
		const conj = aClasse('conj-op');
		expect(defautsDocument(index, feuille, juste, conj)).toEqual([]);
		expect(defautsDocument(index, feuille, dom(''), conj)).toEqual([
			'0 question(s) au corrigé pour 1 sur la feuille',
		]);
		expect(defautsDocument(index, feuille, null, conj)).toEqual(['pas de corrigé']);
		expect(defautsDocument(index, dom(''), dom(''), conj)).toEqual(['aucune question imprimée']);
	});
});

/* ============================================================
   Témoins RÉELS : les mêmes détecteurs, joués sur le rendu d'aujourd'hui.
   ------------------------------------------------------------
   Les tests de L1, L2 et L3 rougissent d'abord parce que les leçons n'existent pas : ça
   ne prouve pas qu'ils liraient le bon rendu une fois les leçons arrivées. D'où ces
   témoins, sur des leçons qui existent déjà et passent par les mêmes chemins :
   - « Repère le groupe nominal » est un « clique sur le mot » imprimé aujourd'hui en
     repli « Recopie » (option R) : il doit être refusé à chaque item et chaque question,
     ce qui montre que L1 et L2 rougiraient pour la bonne raison si elles s'imprimaient
     encore ainsi ; et son écran doit passer, ce qui montre que l'exigence d'écran est
     tenable telle quelle ;
   - « Le contraire (CM1) » est un QCM à mot en gras, à 3 choix : sa fiche imprimée doit
     passer le détecteur de L3 (avec 3 cases), et rougir dès qu'on lui demande 4 cases,
     qu'on prend la feuille pour le corrigé, ou le corrigé pour la feuille.
   ============================================================ */

describe('Témoins réels : les détecteurs lisent le rendu d’aujourd’hui', () => {
	const GN = 'fr-gram-groupe-nominal';
	const gn = (): { l: LessonDef; niveau: SchoolLevel } => {
		const l = def(GN);
		return { l, niveau: l.levels.includes('cm1') ? 'cm1' : l.levels[0] };
	};

	it('le groupe nominal (repli « Recopie ») : chaque item, imprimé, est refusé pour son champ et sa demande ; sans drapeau ni face « souligner »', () => {
		const { l, niveau } = gn();
		const { exercices } = tirages(l, niveau);
		expect(exercices.length).toBe(GRAINES_ITEM);
		for (const ex of exercices) {
			const cles = defautsPapier(l, ex).map((f) => f.cle);
			expect(cles).toEqual(
				expect.arrayContaining(['feuille|champ', 'feuille|demande', 'corrigé|demande']),
			);
			expect(defautsDrapeau(l, ex).map((f) => f.cle)).toEqual(['drapeau', 'item']);
		}
	});

	it('le groupe nominal : son écran passe le contrôle d’écran (l’exigence est tenable)', () => {
		const { l, niveau } = gn();
		const { exercices } = tirages(l, niveau);
		expect(exercices.flatMap((ex) => defautsEcran(l, ex))).toEqual([]);
	});

	it('le groupe nominal : sur sa fiche et son bilan imprimés, chaque question est refusée', () => {
		const { l, niveau } = gn();
		const index = indexDes(l, niveau);
		const v = ficheImprimee(GN, niveau, 1, false);
		const c = ficheImprimee(GN, niveau, 1, true);
		const nb = chercher(v, aClasse('conj-op'), true).length;
		expect(nb).toBeGreaterThan(0);
		const fiche = defautsDocument(index, v, c, aClasse('conj-op'));
		expect(fiche).toHaveLength(nb);
		for (const f of fiche) expect(f).toMatch(/ne demande pas « Souligne/u);
		const { vierge, corrige } = bilanImprime(GN, niveau, 1);
		const bilan = defautsDocument(index, vierge, corrige, aClasse('bop'));
		expect(bilan.length).toBe(chercher(vierge, aClasse('bop'), true).length);
		expect(bilan.length).toBeGreaterThan(0);
	});

	it('un QCM à mot en gras (« Le contraire », CM1) : sa fiche passe le détecteur de L3 à 3 cases, et rougit sur chaque altération', () => {
		const id = 'fr-vocab-contraires-cm1';
		const reponses = reponsesDe(def(id), 'cm1');
		for (const g of [1, 2, 3]) {
			const v = ficheImprimee(id, 'cm1', g, false);
			const c = ficheImprimee(id, 'cm1', g, true);
			expect(defautsCoche(reponses, v, c, 3), `graine ${g}`).toEqual([]);
			const sauf = (fautes: Faute[]): string[] => [...new Set(fautes.map((f) => f.cle))];
			expect(sauf(defautsCoche(reponses, v, c, 4))).toEqual(['cases']);
			expect(sauf(defautsCoche(reponses, v, v, 3))).toEqual(['cochées']);
			expect(sauf(defautsCoche(reponses, c, c, 3))).toEqual(['cochée-feuille']);
			expect(sauf(defautsCoche(new Map(), v, c, 3))).toEqual(['introuvable']);
		}
	});
});
