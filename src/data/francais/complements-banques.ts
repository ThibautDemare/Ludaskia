/* ============================================================
   Compléments du verbe (#757, CM1) : les trois banques de phrases.

   Chaque phrase est écrite BALISÉE et analysée par `entree` (complements-moteur.ts), qui
   lève sur toute phrase hors des règles du cadrage : verbe exclu ou mal construit,
   virgule mal placée, groupe cible d'un seul mot, forme de verbe d'état, « en » ou « y »…
   Une banque qui se charge est donc déjà conforme aux gardes de construction.

   Ce que la banque tient en plus, et que les gardes ne voient pas (le sens) :
   - leçon 1 (critère 9) : autant de phrases qui FINISSENT par un complément d'objet que
     par un circonstanciel ; des circonstanciels en tête, au milieu, en fin, avec et sans
     préposition ; des objets de lieu ou de moment (« visitent le château »). Les
     compléments d'objet sont des COD seulement (commentaire daté du 28/12/2026 sur
     l'issue) : un objet indirect déplacé en tête reste correct (« À son maître le chien
     obéit »), la preuve « on ne dit pas » y serait fausse. Après un objet, seul un
     circonstanciel de temps ou de manière vient en fin (un lieu y serait lu comme
     complément du nom) ;
   - leçon 2 (critère 10) : une partie des phrases à COD ET COI (verbes à deux objets), le
     reste à COD seul ou COI seul ; aucun COD en « du » / « des » hors des verbes à deux
     objets (il ressemblerait à un COI en « de ») ;
   - leçon 3 (critères 12 à 15) : groupes définis seulement (un groupe indéfini se
     remplace par « en ») ; COI de personne ; les quatre formes le, la, l', les.

   Toutes les sorties générées (phrase déplacée, supprimée) se relisent avec
   `preuvesBanque()` ; une sortie qui sonne faux se corrige par une surcharge écrite à la
   main sur l'entrée, jamais en tordant le moteur.
   ============================================================ */
import {
	ciblesPossibles,
	entree,
	phraseClic,
	phraseDeplacee,
	phraseSupprimee,
	type EntreeComplement,
	type Lecon,
	type OptionsEntree,
} from './complements-moteur';
import type { PhraseClicMot } from './grammaire-clic-mot-moteur';

type Options = Omit<OptionsEntree, 'infinitif'>;
type Ligne = readonly [balisee: string, infinitif: string, options?: Options];

/* Drapeaux courants. */
const NP: Options = { sujetNomPropre: true };
const LM: Options = { objetLieuOuMoment: true };

const construire = (lecon: Lecon, lignes: readonly Ligne[]): EntreeComplement[] =>
	lignes.map(([balisee, infinitif, options]) => entree(lecon, balisee, { infinitif, ...options }));

/* ---------- Leçon 1 : complément d'objet ou circonstanciel ---------- */

const LIGNES_OBJET_CC: readonly Ligne[] = [
	// « CC, S V O » : finit par l'objet.
	['[CC Chaque soir], [S Léa] [V caresse] [COD son lapin].', 'caresser', NP],
	['[CC Sous le préau], [S Inès] [V attend] [COD son frère].', 'attendre', NP],
	['[CC Ce matin], [S Hugo] [V a réparé] [COD son vélo].', 'réparer', NP],
	['[CC Pendant la récréation], [S les élèves] [V ramassent] [COD les ballons].', 'ramasser'],
	['[CC Dans le jardin], [S Mamie] [V cueille] [COD des framboises].', 'cueillir', NP],
	['[CC Le mercredi], [S mon grand-père] [V promène] [COD son chien].', 'promener'],
	['[CC Au bord de la rivière], [S les enfants] [V aperçoivent] [COD un héron].', 'apercevoir'],
	["[CC D'un geste rapide], [S le gardien] [V attrape] [COD le ballon].", 'attraper'],
	['[CC Tous les jours], [S Noé] [V prépare] [COD son cartable].', 'préparer', NP],
	// « S, CC, V O » : finit par l'objet.
	['[S Le chat], [CC sans bruit], [V attrape] [COD la souris].', 'attraper'],
	['[S Tom], [CC ce matin], [V répare] [COD sa trottinette].', 'réparer', NP],
	['[S Les visiteurs], [CC avec curiosité], [V admirent] [COD le phare].', 'admirer', LM],
	['[S Mon oncle], [CC chaque été], [V taille] [COD la haie].', 'tailler'],
	['[S Le jardinier], [CC avec patience], [V soulève] [COD la grosse pierre].', 'soulever'],
	['[S Zoé], [CC le samedi], [V rencontre] [COD ses cousins].', 'rencontrer', NP],
	['[S Lucas], [CC chaque soir], [V promène] [COD sa chienne].', 'promener', NP],
	// « S V O » : finit par l'objet.
	['[S Ma petite sœur] [V adore] [COD le printemps].', 'adorer', LM],
	['[S Les touristes] [V visitent] [COD le château].', 'visiter', LM],
	['[S Les randonneurs] [V traversent] [COD la forêt].', 'traverser', LM],
	['[S Mon frère] [V attend] [COD la récréation].', 'attendre', LM],
	['[S Les explorateurs] [V découvrent] [COD une île].', 'découvrir', LM],
	['[S Papi] [V fabrique] [COD une cabane].', 'fabriquer', NP],
	['[S La maîtresse] [V salue] [COD les parents].', 'saluer'],
	['[S Les écureuils] [V ramassent] [COD des noisettes].', 'ramasser'],
	['[S Mon oncle] [V cueille] [COD des champignons].', 'cueillir'],
	['[S Nina] [V fabrique] [COD un bracelet].', 'fabriquer', NP],
	['[S Ma cousine] [V oublie] [COD son écharpe].', 'oublier'],
	['[S Les voisins] [V quittent] [COD leur maison].', 'quitter', LM],
	['[S Mes cousins] [V explorent] [COD le grenier].', 'explorer', LM],
	['[S Les élèves] [V regardent] [COD un film].', 'regarder'],
	// « S V O CC » : finit par le circonstanciel (temps ou manière après un objet).
	['[S Les élèves] [V découvrent] [COD le musée] [CC avec curiosité].', 'découvrir', LM],
	['[S Le jardinier] [V taille] [COD les rosiers] [CC avec soin].', 'tailler'],
	['[S Les enfants] [V ramassent] [COD les feuilles mortes] [CC après le goûter].', 'ramasser'],
	['[S Emma] [V épluche] [COD les carottes] [CC avec prudence].', 'éplucher', NP],
	['[S Mon père] [V secoue] [COD la nappe] [CC après le repas].', 'secouer'],
	['[S Le chiot] [V attrape] [COD la balle] [CC à toute vitesse].', 'attraper'],
	['[S Julie] [V enfile] [COD son manteau] [CC en silence].', 'enfiler', NP],
	['[S Léo] [V salue] [COD sa voisine] [CC chaque matin].', 'saluer', NP],
	['[S Les oiseaux] [V cherchent] [COD des graines] [CC tous les jours].', 'chercher'],
	['[S Le boulanger] [V prépare] [COD le pain] [CC chaque nuit].', 'préparer'],
	['[S Ma sœur] [V promène] [COD le chien] [CC le dimanche].', 'promener'],
	['[S Les pompiers] [V saluent] [COD la foule] [CC avec un grand sourire].', 'saluer'],
	['[S Mathis] [V soulève] [COD la valise] [CC avec prudence].', 'soulever', NP],
	// « S V CC » : finit par le circonstanciel (verbe sans objet).
	['[S Les enfants] [V dansent] [CC sous la pluie].', 'danser'],
	['[S Le bébé] [V dort] [CC dans la chambre].', 'dormir'],
	['[S Tom] [V nage] [CC à la piscine].', 'nager', NP],
	['[S Les élèves] [V courent] [CC dans la cour].', 'courir'],
	['[S Mes cousins] [V jouent] [CC derrière la maison].', 'jouer'],
	['[S La chorale] [V chante] [CC à la bibliothèque].', 'chanter'],
	['[S Papa] [V travaille] [CC chaque samedi].', 'travailler', NP],
	['[S Le public] [V rit] [CC à la fin du spectacle].', 'rire'],
	['[S Nina] [V marche] [CC sur le trottoir].', 'marcher', NP],
	['[S Les canards] [V nagent] [CC au bord de la rivière].', 'nager'],
	['[S Mon chien] [V dort] [CC près du portail].', 'dormir'],
	['[S Les danseurs] [V dansent] [CC avec légèreté].', 'danser'],
	['[S Ma tante] [V court] [CC tous les matins].', 'courir'],
	['[S Les grenouilles] [V chantent] [CC près de la mare].', 'chanter'],
	['[S Le marin] [V travaille] [CC en silence].', 'travailler'],
	['[S Les écoliers] [V jouent] [CC pendant la récréation].', 'jouer'],
	['[S Les loups] [V marchent] [CC dans la neige].', 'marcher'],
	// Finissent sur le verbe : « CC, S V » et « S, CC, V ».
	['[CC Au fond de la classe], [S Paul] [V dort].', 'dormir', NP],
	['[CC Chaque soir], [S ma sœur] [V chante].', 'chanter'],
	['[S Léna], [CC chaque mercredi], [V danse].', 'danser', NP],
	['[S Mon grand-père], [CC chaque matin], [V marche].', 'marcher'],
];

/* ---------- Leçon 2 : COD ou COI ---------- */

const LIGNES_COD_COI: readonly Ligne[] = [
	// COD et COI (verbes à deux objets).
	['[S Léa] [V offre] [COD des fleurs] [COI à sa mère].', 'offrir', NP],
	['[S Le maître] [V prête] [COD sa règle] [COI à Noah].', 'prêter'],
	['[S Mamie] [V envoie] [COD une carte] [COI à ses petits-enfants].', 'envoyer', NP],
	['[S Le guide] [V montre] [COD le chemin] [COI aux promeneurs].', 'montrer'],
	['[S Le serveur] [V apporte] [COD les desserts] [COI aux clients].', 'apporter'],
	['[S La maîtresse] [V distribue] [COD les cahiers] [COI aux élèves].', 'distribuer'],
	['[S Hugo] [V confie] [COD son secret] [COI à son meilleur ami].', 'confier', NP],
	['[S Le joueur] [V lance] [COD le ballon] [COI à son coéquipier].', 'lancer'],
	['[S Inès] [V rend] [COD le livre] [COI à la bibliothécaire].', 'rendre', NP],
	['[S Papa] [V donne] [COD une pomme] [COI à mon petit frère].', 'donner', NP],
	['[S Les enfants] [V offrent] [COD un dessin] [COI à leur maîtresse].', 'offrir'],
	['[S Tom] [V prête] [COD son vélo] [COI à sa cousine].', 'prêter', NP],
	['[S Le facteur] [V apporte] [COD un colis] [COI aux voisins].', 'apporter'],
	['[S Ma grand-mère] [V montre] [COD ses photos] [COI à ses amies].', 'montrer'],
	['[S Le capitaine] [V confie] [COD la carte] [COI à son matelot].', 'confier'],
	// COD seul.
	['[S Lina] [V caresse] [COD le petit lapin].', 'caresser', NP],
	['[S Le jardinier] [V taille] [COD les rosiers] [CC avec soin].', 'tailler'],
	['[S Les enfants] [V fabriquent] [COD un cerf-volant].', 'fabriquer'],
	["[S Le gardien] [V attrape] [COD la balle] [CC d'une seule main].", 'attraper'],
	['[S Maman] [V épluche] [COD les pommes de terre].', 'éplucher', NP],
	['[S Mon cousin] [V cherche] [COD ses lunettes] [CC chaque matin].', 'chercher'],
	['[S Les touristes] [V admirent] [COD la cathédrale].', 'admirer'],
	['[CC Ce matin], [S Noé] [V a rencontré] [COD son nouveau voisin].', 'rencontrer', NP],
	['[S Le vent] [V secoue] [COD les branches].', 'secouer'],
	['[S Le chevalier] [V soulève] [COD la lourde épée].', 'soulever'],
	['[S Les élèves] [V visitent] [COD le musée] [CC cet après-midi].', 'visiter'],
	['[S Les scientifiques] [V capturent] [COD un papillon rare].', 'capturer'],
	['[S Le roi] [V salue] [COD ses invités] [CC avec un grand sourire].', 'saluer'],
	['[S Ma petite sœur] [V enfile] [COD ses bottes].', 'enfiler'],
	['[S Les enfants] [V cueillent] [COD les cerises] [CC avec précaution].', 'cueillir'],
	['[S Le chiot] [V attend] [COD son maître].', 'attendre'],
	['[S Léon] [V promène] [COD son vieux chien] [CC chaque soir].', 'promener', NP],
	// COI en « à ».
	['[S Le chien] [V obéit] [COI à son maître].', 'obéir'],
	['[S Tom] [V ressemble] [COI à sa grand-mère].', 'ressembler', NP],
	['[S Cette histoire] [V plaît] [COI aux enfants].', 'plaire'],
	['[S Le bruit] [V déplaît] [COI à mon grand-père].', 'déplaire'],
	['[S Le bébé] [V sourit] [COI à sa maman].', 'sourire'],
	['[S Emma] [V téléphone] [COI à son grand-père] [CC chaque dimanche].', 'téléphoner', NP],
	['[S Pinocchio] [V ment] [COI à son papa].', 'mentir', NP],
	['[S Le petit chevreau] [V désobéit] [COI à sa mère].', 'désobéir'],
	['[S La chèvre] [V résiste] [COI au loup] [CC toute la nuit].', 'résister'],
	['[S Ce cartable] [V appartient] [COI à ma voisine].', 'appartenir'],
	['[S Le lapin] [V échappe] [COI au renard].', 'échapper'],
	['[S La fumée] [V nuit] [COI aux abeilles].', 'nuire'],
	['[S Les élèves] [V participent] [COI au spectacle].', 'participer'],
	['[S Les parents] [V assistent] [COI à la kermesse].', 'assister'],
	['[S Le champion] [V renonce] [COI à la course].', 'renoncer'],
	// COI en « de ».
	["[S Les voisins] [V s'occupent] [COI de notre chat].", "s'occuper"],
	['[S Mon frère] [V se moque] [COI de mes dessins].', 'se moquer'],
	['[S La souris] [V se méfie] [COI du gros matou].', 'se méfier'],
	["[S Le peintre] [V se sert] [COI d'un pinceau fin].", 'se servir'],
	['[S Grand-mère] [V se souvient] [COI de son enfance].', 'se souvenir', NP],
	['[S Les enfants] [V se débarrassent] [COI de leurs vieux jouets].', 'se débarrasser'],
	['[S Le client] [V se plaint] [COI du bruit].', 'se plaindre'],
	['[S Les parents] [V se soucient] [COI de leurs enfants].', 'se soucier'],
	["[S Le pirate] [V s'empare] [COI du trésor].", "s'emparer"],
	["[S Ma sœur] [V se contente] [COI d'un verre de lait].", 'se contenter'],
	['[S Les enfants] [V profitent] [COI du soleil] [CC chaque matin].', 'profiter'],
	['[S Mon petit frère] [V raffole] [COI des crêpes].', 'raffoler'],
	['[S La récolte] [V dépend] [COI de la pluie].', 'dépendre'],
	['[S Le chevalier] [V triomphe] [COI du dragon].', 'triompher'],
];

/* ---------- Leçon 3 : remplacer le complément par un pronom ---------- */

const MS: Options = { genre: 'm', nombre: 's' };
const FS: Options = { genre: 'f', nombre: 's' };
const MP: Options = { genre: 'm', nombre: 'p' };
const FP: Options = { genre: 'f', nombre: 'p' };
const np = (o: Options): Options => ({ ...o, sujetNomPropre: true });

const LIGNES_PRONOM: readonly Ligne[] = [
	// COD masculin singulier devant consonne : « le ».
	['[S Léa] [V regarde] [COD le match].', 'regarder', np(MS)],
	['[S Papa] [V répare] [COD le robinet].', 'réparer', np(MS)],
	['[S Le chiot] [V cherche] [COD son os].', 'chercher', MS],
	['[S Lucas] [V promène] [COD son chien].', 'promener', np(MS)],
	['[S La fermière] [V caresse] [COD le poulain].', 'caresser', MS],
	['[S Mon frère] [V soulève] [COD le carton].', 'soulever', MS],
	['[S Le jardinier] [V taille] [COD le buisson].', 'tailler', MS],
	['[S Zoé] [V salue] [COD le facteur].', 'saluer', np(MS)],
	['[S Les enfants] [V ramassent] [COD le ballon] [CC après la récréation].', 'ramasser', MS],
	// COD féminin singulier devant consonne : « la ».
	['[S Hugo] [V répare] [COD la roue].', 'réparer', np(FS)],
	['[S Le renard] [V capture] [COD la poule].', 'capturer', FS],
	['[S Maman] [V prépare] [COD la soupe] [CC chaque soir].', 'préparer', np(FS)],
	['[S Le vent] [V secoue] [COD la tente].', 'secouer', FS],
	['[S Inès] [V visite] [COD la ville].', 'visiter', np(FS)],
	['[S Paul] [V rencontre] [COD sa voisine].', 'rencontrer', np(FS)],
	['[S Les enfants] [V regardent] [COD la lune].', 'regarder', FS],
	['[S Le maître] [V cherche] [COD sa craie].', 'chercher', FS],
	// COD singulier devant voyelle : « l' ».
	['[S Nino] [V adore] [COD sa cabane].', 'adorer', np(FS)],
	['[S Léa] [V attrape] [COD le ballon] [CC chaque matin].', 'attraper', np(MS)],
	['[S Le chien] [V attend] [COD son maître].', 'attendre', MS],
	['[S Mamie] [V épluche] [COD la pomme].', 'éplucher', np(FS)],
	['[S Tom] [V enfile] [COD son pull].', 'enfiler', np(MS)],
	['[S Les touristes] [V admirent] [COD le paysage].', 'admirer', MS],
	['[S Le marin] [V aperçoit] [COD le phare].', 'apercevoir', MS],
	['[S Les pirates] [V explorent] [COD la grotte].', 'explorer', FS],
	['[S Ma sœur] [V oublie] [COD son parapluie].', 'oublier', MS],
	// COD pluriel : « les ».
	['[S Les enfants] [V ramassent] [COD les feuilles].', 'ramasser', FP],
	['[S Les élèves] [V admirent] [COD les tableaux].', 'admirer', MP],
	['[S Papi] [V taille] [COD les rosiers].', 'tailler', np(MP)],
	['[S Le singe] [V épluche] [COD les bananes].', 'éplucher', FP],
	['[S Grand-père] [V cueille] [COD les cerises].', 'cueillir', np(FP)],
	['[S Le chat] [V attrape] [COD les souris].', 'attraper', FP],
	['[S Lina] [V cherche] [COD ses lunettes].', 'chercher', np(FP)],
	['[S Le boulanger] [V prépare] [COD les croissants] [CC chaque matin].', 'préparer', MP],
	// COI singulier : « lui ».
	['[S Emma] [V téléphone] [COI à son grand-père].', 'téléphoner', np(MS)],
	['[S Tom] [V sourit] [COI à la boulangère].', 'sourire', np(FS)],
	['[S Le chien] [V obéit] [COI à son maître].', 'obéir', MS],
	['[S Ce cartable] [V appartient] [COI à Julie].', 'appartenir', FS],
	['[S Le lapin] [V échappe] [COI au renard].', 'échapper', MS],
	['[S Noé] [V ressemble] [COI à sa mère].', 'ressembler', np(FS)],
	['[S Ce film] [V plaît] [COI à ma sœur].', 'plaire', FS],
	['[S Le petit garçon] [V ment] [COI à sa maîtresse].', 'mentir', FS],
	['[S Le chevreau] [V désobéit] [COI à la chèvre].', 'désobéir', FS],
	// COI pluriel : « leur ».
	['[S Le chiot] [V désobéit] [COI à ses maîtres].', 'désobéir', MP],
	['[S Cette chanson] [V plaît] [COI aux enfants].', 'plaire', MP],
	['[S Les élèves] [V obéissent] [COI aux surveillants].', 'obéir', MP],
	['[S Le bébé] [V sourit] [COI à ses parents].', 'sourire', MP],
	['[S Ces jouets] [V appartiennent] [COI aux jumeaux].', 'appartenir', MP],
	['[S Mamie] [V téléphone] [COI à ses petites-filles].', 'téléphoner', np(FP)],
	['[S Le gâteau] [V plaît] [COI aux invités].', 'plaire', MP],
];

export const PHRASES_OBJET_CC: readonly EntreeComplement[] = construire(
	'objet-cc',
	LIGNES_OBJET_CC,
);
export const PHRASES_COD_COI: readonly EntreeComplement[] = construire('cod-coi', LIGNES_COD_COI);
export const PHRASES_PRONOM_OBJET: readonly EntreeComplement[] = construire(
	'pronom',
	LIGNES_PRONOM,
);

const BANQUES_CLIC: Record<Exclude<Lecon, 'pronom'>, readonly EntreeComplement[]> = {
	'objet-cc': PHRASES_OBJET_CC,
	'cod-coi': PHRASES_COD_COI,
};

/** Les items d'une leçon « montre le groupe » : chaque phrase dépliée en un item par
    complément à désigner. Une phrase à deux groupes sort donc deux fois plus souvent,
    voulu (critère 5 : c'est là que l'autre groupe est compté faux). */
export function itemsBanque(lecon: Exclude<Lecon, 'pronom'>): PhraseClicMot[] {
	return BANQUES_CLIC[lecon].flatMap((e) => ciblesPossibles(e).map((f) => phraseClic(e, f)));
}

/** Pour RELECTURE humaine (matériau §5, « relire toutes les sorties ») : la phrase
    déplacée et la phrase supprimée de chaque groupe de la leçon 1, telles que la
    correction les montre. */
export function preuvesBanque(): {
	phrase: string;
	groupe: string;
	deplacee: string;
	supprimee: string | null;
}[] {
	return PHRASES_OBJET_CC.flatMap((e) =>
		e.groupes.map((g) => ({
			phrase: e.texte,
			groupe: g.texte,
			deplacee: phraseDeplacee(e, g),
			supprimee: phraseSupprimee(e, g),
		})),
	);
}
