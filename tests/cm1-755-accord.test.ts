/* ============================================================
   #755 — accord sujet-verbe au CM1 (`fr-gram-accord-sujet-verbe`) : critères 5 à 9,
   22 et 23. Écrit AVANT l'implémentation : rouge à l'arrivée.

   Les attendus viennent des critères et de la langue, pas du code : les items CM1 sont
   tirés par l'API générique (`generate({ level: 'cm1', mode })`, sous graine fixe) et
   lus par `cm1-755-lecture.ts` : la phrase porte le trou `@` du verbe, ce qui le précède
   est la zone du sujet (le sujet inversé est exclu, critère 23). Pour un item « clique
   sur le sujet », la zone du sujet est la réponse. Chaque mode déclaré est joué ; un test
   qui ne vaut que pour un mode le dit dans son nom. Chaque détecteur a ses témoins (fin
   de fichier) : un cas qu'il doit signaler, un voisin qu'il ne doit pas signaler.

   Critère 22, « à l'oreille » — lecture retenue sur avis du pedagogue-primaire du
   24/12/2026 (consignée sur l'issue) :
   - en QCM, la forme juste a TOUJOURS au moins un homophone parmi les formes proposées
     (joue / jouent / joues ; jouait / jouaient ; joueront / jouerons ; jouera / joueras) :
     l'oreille élimine une forme, elle ne désigne pas la bonne ;
   - en saisie, la forme juste sonne comme celle de l'autre nombre (il joue / ils
     jouent), donc pas de futur en saisie ;
   - le futur existe dans la leçon (critère 8) : au moins un item au futur, tous modes
     confondus.
   L'oral est approché par l'écrit : les finales muettes d'une forme verbale tombent
   (-ent, -es, -e, -s, -t, -x, -d).

   Autres approximations : le temps (critère 8) se lit au paradigme de la base `VERBS`
   si le verbe y est, sinon du lexique (présent) avec un imparfait dérivé de « nous » et
   un futur dérivé de « je » (1er groupe) ou de l'infinitif (table des futurs
   irréguliers). Une forme absente de ce paradigme est hors présent/imparfait/futur ;
   un verbe sans paradigme est signalé, faute de pouvoir trancher. Pas de détection par
   la terminaison : « courent », « tirent », « préfèrent », « durent » sont des présents
   qui finissent comme des passés simples, et « tira » (passé simple) finit comme un
   futur. Les collectifs (critère 22) sont une liste fermée.

   LAISSÉ À LA RELECTURE (jugement de langue, non mécanisable honnêtement) :
   - critère 9 : « aucune mauvaise forme n'est juste pour une autre lecture plausible » ;
   - critère 5 : que l'enfant doive vraiment CHERCHER le sujet (au-delà de : phrase
     complète, rien en gras, sujet jamais cité à part) ;
   - critère 7 : que la correction dise bien ce que « qui » remplace (on vérifie
     seulement qu'elle cite « qui » et le nom qui le précède) ;
   - critère 22 : sujets collectifs hors de la liste.
   ============================================================ */
import { describe, it, expect } from 'vitest';
import { VERBS } from '../src/data/francais/conjugaison';
import { lookupConjugaison } from '../src/data/francais/verbs-lookup';
import { appartenance } from '../src/data/francais/lexique-lookup';
import {
	avantTrou,
	CLITIQUES,
	citations,
	DET,
	DET_PLURIEL,
	DET_SINGULIER,
	echantillonCm1,
	enLigne,
	fab,
	mots,
	norm,
	phraseBrute,
	RE_COMPLEMENT,
	sansBalises,
	type Vue,
} from './cm1-755-lecture';

const ID = 'fr-gram-accord-sujet-verbe';
const itemsCm1 = (): Vue[] => echantillonCm1(ID, 1200);

const phraseRemplie = (v: Vue): string =>
	phraseBrute(v)
		.replace(/\s*\([^)]*\)/g, '')
		.replace(/@/g, v.reponse)
		.replace(/\s+/g, ' ')
		.trim();
const zoneSujet = (v: Vue): string => (v.format === 'clicMot' ? v.reponse : avantTrou(v));
function motAvantTrou(v: Vue): string {
	const m = mots(zoneSujet(v));
	while (m.length && CLITIQUES.has(m[m.length - 1])) m.pop();
	return m[m.length - 1] ?? '';
}
const estQui = (v: Vue): boolean =>
	v.format === 'clicMot' ? norm(v.reponse) === 'qui' : motAvantTrou(v) === 'qui';

const COLLECTIFS =
	'foule|groupe|troupeau|bande|équipe|meute|essaim|nuée|multitude|majorité|plupart|totalité|moitié|dizaine|douzaine|centaine|quantité|tas|peuple|public|armée|horde|colonie|flotte|orchestre|chorale|assemblée|ensemble';

/* ---------- Détecteurs (chacun a ses témoins) ---------- */
const miseEnEvidence = (v: Vue): boolean => /\*\*|<\s*(b|strong|mark|u|em)\b/i.test(v.brut);

function phraseComplete(v: Vue): boolean {
	const p = phraseRemplie(v).replace(/\s*»\s*$/, '');
	return (
		/^[A-ZÀÂÄÇÉÈÊËÎÏÔÖÙÛÜ]/.test(p) &&
		/[.!?]$/.test(p) &&
		!p.includes('→') &&
		!/[.!?]\s+[A-ZÀÂÄÇÉÈÊËÎÏÔÖÙÛÜ]/.test(p)
	);
}

/** Citations « … » hors de la phrase (consigne, texte lu, reste de l'énoncé) qui
    reprennent tout ou partie de la zone du sujet. */
function sujetCiteAPart(v: Vue): string[] {
	const phrase = phraseBrute(v);
	const hors = `${v.consigne} ${v.parle} ${sansBalises(v.brut).replace(phrase, ' ')}`;
	const zone = enLigne(zoneSujet(v));
	const nPhrase = mots(phrase).length;
	return citations(hors).filter((q) => {
		const mq = mots(q.replace(/…/g, ' '));
		return mq.length > 0 && mq.length < nPhrase && zone.includes(` ${mq.join(' ')} `);
	});
}

function profilSujet(v: Vue): {
	complement: boolean;
	nombresDifferents: boolean;
	plusieursNoms: boolean;
} {
	const z = mots(zoneSujet(v)).join(' ');
	const m = z.match(RE_COMPLEMENT);
	let nombresDifferents = false;
	if (m) {
		const noyauPluriel = DET_PLURIEL.has(m[1]);
		const complPluriel = m[2] === 'des' || (m[2] === 'de' && DET_PLURIEL.has(m[3]));
		const complSingulier = m[2] === 'du' || (m[2] === 'de' && DET_SINGULIER.has(m[3]));
		nombresDifferents = (complPluriel && !noyauPluriel) || (complSingulier && noyauPluriel);
	}
	return { complement: !!m, nombresDifferents, plusieursNoms: / et /.test(` ${z} `) };
}

const RE_COLLECTIF_TETE = new RegExp(`^(?:${DET}) (?:\\S+ )?(?:${COLLECTIFS})(?= |$)`);
function sujetInterdit(v: Vue): string | null {
	const z = mots(zoneSujet(v)).join(' ');
	const p = mots(phraseRemplie(v)).join(' ');
	if (RE_COLLECTIF_TETE.test(z)) return 'collectif';
	if (/(^| )l' (un|une) et l' (autre|autres)( |$)|(^| )ni l' (un|une) ni l' autre( |$)/.test(p))
		return "l'un et l'autre";
	return null;
}

const RE_INVERSION =
	/^(dans|sur|sous|devant|derrière|près|au|aux|à|chez|vers|parmi|entre|ici|là|soudain|alors|ainsi|bientôt|puis|ensuite|enfin|partout|loin|dehors)(?=[\s,]|$)/i;
function sujetInverse(v: Vue): boolean {
	if (v.format === 'clicMot') return false;
	const z = zoneSujet(v).trim();
	return (
		(RE_INVERSION.test(z) && !z.includes(',')) ||
		/@\s*-\s*(t-)?(il|elle|ils|elles|on)\b/.test(v.brut)
	);
}

const INTERDITS_QUI: [string, RegExp][] = [
	['moi/toi qui', /(^| )(moi|toi|nous|vous) qui( |$)/],
	[
		'antécédent séparé',
		new RegExp(`(?:^| )(?:${DET}) \\S+ (?:de|des|du|d') (?:\\S+ ){0,2}qui( |$)`),
	],
	[
		'un des … qui',
		/(^| )(l' )?(un|une) (des|de ces|de mes|de tes|de ses|de nos|de vos|de leurs|d') (\S+ ){0,2}qui( |$)/,
	],
	['collectif + qui', new RegExp(`(?:^| )(?:${COLLECTIFS}) (?:\\S+ )?qui( |$)`)],
];
function quiInterdit(v: Vue): string | null {
	const p = mots(phraseRemplie(v)).join(' ');
	return INTERDITS_QUI.find(([, re]) => re.test(p))?.[0] ?? null;
}

/* ---------- Paradigmes (critères 8, 9, 22) ---------- */
type Temps = 'present' | 'imparfait' | 'futur';
type Paradigme = Record<Temps, string[]>; // une cellule = formes justes séparées par « | »
const FUTUR_IRREGULIER: Record<string, string> = {
	être: 'ser',
	avoir: 'aur',
	aller: 'ir',
	faire: 'fer',
	venir: 'viendr',
	devenir: 'deviendr',
	revenir: 'reviendr',
	tenir: 'tiendr',
	voir: 'verr',
	pouvoir: 'pourr',
	vouloir: 'voudr',
	savoir: 'saur',
	devoir: 'devr',
	recevoir: 'recevr',
	courir: 'courr',
	mourir: 'mourr',
	envoyer: 'enverr',
	cueillir: 'cueiller',
	pleuvoir: 'pleuvr',
	falloir: 'faudr',
	valoir: 'vaudr',
};
const FINS_IMPARFAIT = ['ais', 'ais', 'ait', 'ions', 'iez', 'aient'];
const FINS_FUTUR = ['ai', 'as', 'a', 'ons', 'ez', 'ont'];
const RE_FUTUR = /(rai|ras|ra|rons|rez|ront)$/;

const infinitifAffiche = (v: Vue): string | null =>
	[...v.brut.matchAll(/\(\s*([a-zàâäçéèêëîïôöùûüœ' -]+?(?:er|ir|re|oir))\s*\)/gi)].map((m) =>
		m[1].toLowerCase(),
	)[0] ?? null;

const paradigmes = new Map<string, Paradigme | null>();
async function paradigme(v: Vue): Promise<Paradigme | null> {
	const inf = infinitifAffiche(v);
	const connu = VERBS.find(
		(vb) => vb.infinitif === inf || (!inf && Object.values(vb.forms).flat().includes(v.reponse)),
	);
	const cle = connu?.infinitif ?? inf;
	if (!cle) return null;
	if (paradigmes.has(cle)) return paradigmes.get(cle)!;
	let p: Paradigme | null = null;
	if (connu) {
		p = {
			present: connu.forms.present,
			imparfait: connu.forms.imparfait,
			futur: connu.forms.futur,
		};
	} else {
		const c = await lookupConjugaison(cle, 'present');
		if (c) {
			const radImp = c.formes[3].replace(/ons$/, '');
			const radFut =
				FUTUR_IRREGULIER[cle] ??
				(cle.endsWith('er') ? c.formes[0] + 'r' : cle.endsWith('re') ? cle.slice(0, -1) : cle);
			p = {
				present: c.formes.map((f, i) => [f, ...c.variantes[i]].join('|')),
				imparfait: FINS_IMPARFAIT.map((f) => radImp + f),
				futur: FINS_FUTUR.map((f) => radFut + f),
			};
		}
	}
	paradigmes.set(cle, p);
	return p;
}
const formes = (cellule: string): string[] => cellule.split('|');
function tempsDe(forme: string, p: Paradigme): Temps | null {
	for (const t of ['present', 'imparfait', 'futur'] as Temps[])
		if (p[t].some((c) => formes(c).includes(forme))) return t;
	return null;
}
/** Temps de la forme attendue, lu au paradigme du verbe. La finale ne sert qu'à défaut
    de paradigme : un verbe connu dont la forme n'est pas dans ses trois temps n'est pas
    « rattrapé » par elle (« tira », passé simple de tirer, finit comme un futur). */
async function tempsAttendu(v: Vue): Promise<Temps | null> {
	if (v.format === 'clicMot') return null;
	const p = await paradigme(v);
	if (p) return tempsDe(v.reponse.trim(), p);
	return RE_FUTUR.test(v.reponse) ? 'futur' : null;
}
/** Critère 8 : la forme attendue n'est ni composée, ni hors du présent, de l'imparfait
    ou du futur de SON verbe. Rend la faute, ou null. Un verbe sans paradigme est une
    faute : rien ne permettrait de dire son temps. */
async function horsTemps(v: Vue): Promise<string | null> {
	if (v.format === 'clicMot') return null; // la réponse y est le sujet, pas le verbe
	const rep = v.reponse.trim();
	if (/\s/.test(rep)) return `${rep} : forme composée`;
	if (!(await paradigme(v))) return `${rep} (${phraseBrute(v)}) : verbe introuvable`;
	return (await tempsAttendu(v))
		? null
		: `${rep} (${phraseBrute(v)}) : hors présent/imparfait/futur`;
}
/** Oral approché : les finales muettes d'une forme verbale tombent. */
const oral = (f: string): string => f.replace(/(ent|es|e|s|t|x|d)$/, '');

/** Critère 22, QCM : la forme juste n'a aucun homophone parmi les autres formes
    proposées (l'oreille désignerait la bonne). Faux pour un item sans choix. */
const oreilleTrancheQcm = (v: Vue): boolean =>
	!!v.choix && !v.choix.some((c) => c !== v.reponse && oral(c) === oral(v.reponse));

/** Critère 22, saisie : la forme juste ne sonne pas comme celle de l'autre nombre au même
    temps (il/ils). Rend la paire fautive, ou null (conforme, ou item non jugé : à choix,
    clic, verbe ou personne hors paradigme). */
async function oreilleTrancheSaisie(v: Vue): Promise<string | null> {
	if (v.choix || v.format === 'clicMot') return null;
	const p = await paradigme(v);
	const t = p ? tempsDe(v.reponse, p) : null;
	if (!p || !t) return RE_FUTUR.test(v.reponse) ? `${v.reponse} (futur)` : null;
	const i = p[t].findIndex((c) => formes(c).includes(v.reponse));
	const autre = i === 2 ? 5 : i === 5 ? 2 : -1;
	if (autre < 0) return null; // je/tu/nous/vous : hors de cette règle
	return formes(p[t][autre]).some((f) => oral(f) === oral(v.reponse))
		? null
		: `${v.reponse} / ${formes(p[t][autre])[0]}`;
}

/* ============================================================ */

describe('#755 critère 5 : une phrase complète, sujet à trouver', () => {
	it('rien n’est mis en évidence dans l’énoncé (gras, balise)', () => {
		expect([
			...new Set(
				itemsCm1()
					.filter(miseEnEvidence)
					.map((v) => v.brut),
			),
		]).toEqual([]);
	});
	it('l’item est UNE phrase complète (majuscule, point final, pas de flèche)', () => {
		const fautes = itemsCm1()
			.filter((v) => !phraseComplete(v))
			.map(phraseRemplie);
		expect([...new Set(fautes)]).toEqual([]);
	});
	it('le sujet n’est jamais cité à part (consigne, texte lu, énoncé hors phrase)', () => {
		const fautes = itemsCm1().flatMap((v) =>
			sujetCiteAPart(v).map((q) => `« ${q} » / ${phraseBrute(v)}`),
		);
		expect([...new Set(fautes)]).toEqual([]);
	});
});

describe('#755 critère 6 : la banque CM1 contient les sujets attendus', () => {
	it('complément du nom, noyau et complément de nombres différents, plusieurs noms', () => {
		const profils = itemsCm1()
			.filter((v) => !estQui(v))
			.map(profilSujet);
		expect(profils.filter((p) => p.complement).length, 'complément du nom').toBeGreaterThan(0);
		expect(profils.filter((p) => p.nombresDifferents).length, 'nombres différents').toBeGreaterThan(
			0,
		);
		expect(profils.filter((p) => p.plusieursNoms).length, 'plusieurs noms').toBeGreaterThan(0);
	});
});

describe('#755 critère 7 : sujet « qui », borné', () => {
	it('au plus un item sur cinq dans chaque mode, et au moins un sur l’ensemble', () => {
		const items = itemsCm1();
		const parMode = new Map<string, Vue[]>();
		for (const v of items) parMode.set(String(v.mode), [...(parMode.get(String(v.mode)) ?? []), v]);
		for (const [mode, vs] of parMode) {
			const n = vs.filter(estQui).length;
			expect(n / vs.length, `mode ${mode} : ${n}/${vs.length}`).toBeLessThanOrEqual(0.2);
		}
		expect(items.filter(estQui).length, 'aucun sujet « qui » (décision : inclus)').toBeGreaterThan(
			0,
		);
	});
	it('la correction cite « qui » et le nom placé juste avant lui', () => {
		const fautes = new Set<string>();
		for (const v of itemsCm1().filter(estQui)) {
			const m = mots(phraseBrute(v));
			const antecedent = m[m.indexOf('qui') - 1] ?? '';
			const e = enLigne(v.explication);
			if (!e.includes(' qui ') || !e.includes(` ${antecedent} `))
				fautes.add(`${phraseBrute(v)} → ${v.explication}`);
		}
		expect([...fautes]).toEqual([]);
	});
});

describe('#755 critère 8 : présent, imparfait ou futur, et le futur existe', () => {
	it('la forme attendue est un présent, un imparfait ou un futur', async () => {
		const fautes = new Set<string>();
		for (const v of itemsCm1()) {
			const f = await horsTemps(v);
			if (f) fautes.add(f);
		}
		expect([...fautes]).toEqual([]);
	});
	it('au moins un item au futur sur l’échantillon, tous modes confondus', async () => {
		let futurs = 0;
		for (const v of itemsCm1()) if ((await tempsAttendu(v)) === 'futur') futurs++;
		expect(futurs).toBeGreaterThan(0);
	});
});

describe('#755 critère 9 : les mauvaises formes proposées (items à choix seulement)', () => {
	it('chaque mauvaise forme est le même verbe, au même temps, à une autre personne', async () => {
		const fautes = new Set<string>();
		for (const v of itemsCm1()) {
			if (!v.choix) continue;
			const p = await paradigme(v);
			const t = p ? tempsDe(v.reponse, p) : null;
			for (const c of v.choix) {
				if (c === v.reponse) continue;
				const memeRadical = c.slice(0, 3) === v.reponse.slice(0, 3);
				const ok =
					p && t
						? p[t].some((cel) => formes(cel).includes(c)) ||
							(t === 'futur' && RE_FUTUR.test(c) && memeRadical)
						: memeRadical;
				if (!ok) fautes.add(`${c} pour ${v.reponse} (${phraseBrute(v)})`);
			}
		}
		expect([...fautes]).toEqual([]);
	});
});

describe('#755 critère 22 : ce qui ne doit pas arriver (accord)', () => {
	it('aucun sujet collectif, ni « l’un et l’autre »', () => {
		const fautes = itemsCm1()
			.filter((v) => sujetInterdit(v))
			.map((v) => `${sujetInterdit(v)} : ${phraseRemplie(v)}`);
		expect([...new Set(fautes)]).toEqual([]);
	});
	it('aucune forme proposée qui n’existe pas (lexique Grammalecte)', async () => {
		const absentes: string[] = [];
		for (const f of new Set(itemsCm1().flatMap((v) => v.choix ?? []))) {
			const r = await appartenance(f);
			expect(r, `lexique illisible pour « ${f} »`).not.toBe('inconnu');
			if (r === 'absent') absentes.push(f);
		}
		expect(absentes).toEqual([]);
	});
	it('en QCM, la forme juste a toujours un homophone parmi les formes proposées', () => {
		const fautes = itemsCm1()
			.filter(oreilleTrancheQcm)
			.map((v) => `${v.reponse} parmi ${v.choix!.join(' / ')} (${phraseBrute(v)})`);
		expect([...new Set(fautes)]).toEqual([]);
	});
	it('en saisie, la forme juste sonne comme celle de l’autre nombre (donc pas de futur)', async () => {
		const fautes = new Set<string>();
		for (const v of itemsCm1()) {
			const f = await oreilleTrancheSaisie(v);
			if (f) fautes.add(`${f} (${phraseBrute(v)})`);
		}
		expect([...fautes]).toEqual([]);
	});
});

describe('#755 critère 23 : pas de sujet inversé, « qui » borné', () => {
	it('aucun sujet inversé', () => {
		expect([...new Set(itemsCm1().filter(sujetInverse).map(phraseBrute))]).toEqual([]);
	});
	it('ni « c’est moi/toi qui », ni antécédent séparé, ni « un des … qui », ni collectif + qui', () => {
		const fautes = itemsCm1()
			.filter((v) => quiInterdit(v))
			.map((v) => `${quiInterdit(v)} : ${phraseRemplie(v)}`);
		expect([...new Set(fautes)]).toEqual([]);
	});
});

/* ---------- Témoins des détecteurs (verts dès maintenant) ----------
   Ils garantissent que les tests ci-dessus pourront échouer pour la bonne raison, et
   ne signaleront pas un item correct. Chacun rougit si son détecteur devient trop
   permissif (cas « signalé ») ou trop strict (cas « non signalé »). */
describe('#755 accord — témoins des détecteurs', () => {
	const ok = fab('Les enfants de la voisine @ (jouer) dans la cour.', 'jouent');
	const saisie = (brut: string, reponse: string): Vue => fab(brut, reponse, { format: 'text' });
	it('mise en évidence et phrase complète', () => {
		expect(miseEnEvidence(fab('**Les oiseaux** (voir) → @', 'voient'))).toBe(true);
		expect(miseEnEvidence(ok)).toBe(false);
		expect(phraseComplete(fab('Les oiseaux (voir) → @', 'voient'))).toBe(false);
		expect(phraseComplete(ok)).toBe(true);
	});
	it('sujet cité à part', () => {
		const cite = fab('Le chat de Léa @ (dormir).', 'dort', {
			parle: 'Accorde avec « le chat de Léa ».',
		});
		expect(sujetCiteAPart(cite)).toEqual(['le chat de Léa']);
		const lu = fab('Le chat de Léa @ (dormir).', 'dort', {
			parle: 'Lis : « Le chat de Léa … (dormir). »',
		});
		expect(sujetCiteAPart(lu)).toEqual([]);
	});
	it('profil du sujet', () => {
		expect(profilSujet(ok)).toEqual({
			complement: true,
			nombresDifferents: true,
			plusieursNoms: false,
		});
		expect(profilSujet(fab('Le chien des voisins @ (aboyer).', 'aboie')).nombresDifferents).toBe(
			true,
		);
		expect(
			profilSujet(fab('Les amis de mes cousins @ (venir).', 'viennent')).nombresDifferents,
		).toBe(false);
		expect(profilSujet(fab('Paul et Léa @ (chanter).', 'chantent')).plusieursNoms).toBe(true);
		expect(profilSujet(fab('Les enfants @ (jouer) et rient.', 'jouent')).plusieursNoms).toBe(false);
	});
	it('« qui » sujet', () => {
		expect(estQui(fab('Les enfants qui @ (jouer) dans la cour sont contents.', 'jouent'))).toBe(
			true,
		);
		expect(estQui(fab('Le chat qui les @ (regarder) est noir.', 'regarde'))).toBe(true);
		expect(estQui(fab('Les enfants qui jouent dans la cour @ (être) contents.', 'sont'))).toBe(
			false,
		);
	});
	it('sujets interdits', () => {
		expect(sujetInterdit(fab('La foule des supporters @ (crier).', 'crie'))).toBe('collectif');
		expect(sujetInterdit(fab("L'un et l'autre @ (venir).", 'viennent'))).toBe("l'un et l'autre");
		expect(sujetInterdit(fab("Les joueurs de l'équipe @ (gagner).", 'gagnent'))).toBeNull();
	});
	it('sujet inversé', () => {
		expect(sujetInverse(fab('Dans la cour @ (jouer) les enfants.', 'jouent'))).toBe(true);
		expect(sujetInverse(fab('Dans la cour, les enfants @ (jouer).', 'jouent'))).toBe(false);
		expect(sujetInverse(ok)).toBe(false);
	});
	it('« qui » interdits', () => {
		expect(quiInterdit(fab("C'est moi qui @ (chanter).", 'chante'))).toBe('moi/toi qui');
		expect(quiInterdit(fab('Le chien des voisins qui @ (aboyer) est noir.', 'aboie'))).toBe(
			'antécédent séparé',
		);
		expect(quiInterdit(fab("C'est un des enfants qui @ (chanter).", 'chantent'))).toBe(
			'un des … qui',
		);
		expect(quiInterdit(fab('La foule qui @ (crier) est immense.', 'crie'))).toBe('collectif + qui');
		expect(quiInterdit(fab('Je vois des enfants qui @ (jouer).', 'jouent'))).toBeNull();
	});
	it('paradigme et temps', async () => {
		const jouer = (await paradigme(fab('Ils @ (jouer).', 'jouent')))!;
		expect(tempsDe('jouaient', jouer)).toBe('imparfait');
		expect(tempsDe('joueront', jouer)).toBe('futur');
		const elever = (await paradigme(fab('Ils @ (élever) des poules.', 'élèvent')))!;
		expect(tempsDe('élèveront', elever)).toBe('futur');
		expect(await tempsAttendu(fab('Ils @ (jouer) demain.', 'joueront'))).toBe('futur');
		expect(await tempsAttendu(ok)).toBe('present');
	});
	it('critère 8 : le temps se juge au paradigme du verbe, pas à la terminaison', async () => {
		const item = (brut: string, rep: string): Vue => fab(brut, rep, { format: 'text' });
		// Présents qui finissent comme des passés simples : ne pas signaler.
		expect(
			await horsTemps(item('Les enfants du quartier @ (courir) dans le parc.', 'courent')),
		).toBeNull();
		expect(
			await horsTemps(item('Les pêcheurs du port @ (tirer) les filets.', 'tirent')),
		).toBeNull();
		expect(await horsTemps(item('Les amis de Léa @ (courir) demain.', 'courront'))).toBeNull();
		expect(await horsTemps(item('Les amis de Léa @ (courir) vite.', 'couraient'))).toBeNull();
		// Vrais passés simples, dont un qui finit comme un futur : signaler.
		expect(
			await horsTemps(item('Les enfants du quartier @ (courir) dans le parc.', 'coururent')),
		).toMatch(/hors présent/);
		expect(await horsTemps(item('Le pêcheur du port @ (tirer) le filet.', 'tira'))).toMatch(
			/hors présent/,
		);
		expect(await horsTemps(item('Les enfants @ (jouer) dehors.', 'ont joué'))).toMatch(/composée/);
		expect(await horsTemps(item('Les enfants @ (bliquer) dehors.', 'bliquent'))).toMatch(
			/introuvable/,
		);
	});
	it('oreille en QCM : un homophone parmi les formes proposées', () => {
		const qcm = (rep: string, choix: string[]): Vue =>
			fab('Les enfants de la voisine @ (jouer).', rep, { choix });
		expect(oreilleTrancheQcm(qcm('jouent', ['joue', 'jouent', 'joues']))).toBe(false);
		expect(oreilleTrancheQcm(qcm('joueront', ['jouera', 'joueront', 'jouerons']))).toBe(false);
		expect(oreilleTrancheQcm(qcm('jouaient', ['jouait', 'jouaient', 'jouions']))).toBe(false);
		expect(oreilleTrancheQcm(qcm('joueront', ['jouera', 'joueront', 'joueras']))).toBe(true);
		expect(oreilleTrancheQcm(qcm('finissent', ['finit', 'finissent', 'finis']))).toBe(true);
		expect(oreilleTrancheQcm(ok)).toBe(false); // sans choix : jugé par la règle de saisie
	});
	it('oreille en saisie : la forme de l’autre nombre sonne pareil, pas de futur', async () => {
		expect(
			await oreilleTrancheSaisie(saisie('Les enfants de la voisine @ (jouer).', 'jouent')),
		).toBeNull();
		expect(
			await oreilleTrancheSaisie(saisie('Les enfants de la voisine @ (jouer).', 'jouaient')),
		).toBeNull();
		expect(
			await oreilleTrancheSaisie(saisie('Les enfants de la voisine @ (jouer).', 'joueront')),
		).not.toBeNull();
		expect(
			await oreilleTrancheSaisie(saisie('Les enfants de la voisine @ (finir).', 'finissent')),
		).not.toBeNull();
		const qcm = fab('Les enfants @ (jouer).', 'joueront', { choix: ['jouera', 'joueront'] });
		expect(await oreilleTrancheSaisie(qcm)).toBeNull(); // QCM : relève de l'autre règle
	});
});
