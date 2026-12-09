/* ============================================================
   Données statiques des leçons d'orthographe prédéfinies (CE2, puis
   CM1 #243). Mots invariables et nombres en lettres, découpés en leçons
   courtes et numérotées. Proposés en complément des listes du parent.
   Chaque leçon porte un `niveau` ; la visibilité est CUMULATIVE (un CM1
   voit les leçons CE2 ET CM1 — cf. listOrthoLecons).
   ------------------------------------------------------------
   Conventions : mots en MINUSCULES (on les écrit ainsi dans une
   phrase ; la vérification est stricte, trim + NFC). Apostrophe
   DROITE (') = celle tapée au clavier.
   ============================================================ */
import type { SchoolLevel } from '../../core/catalog';
import type { MotInput } from '../../core/orthographe/types';

export interface LeconOrthoPredef {
	id: string;
	label: string;
	niveau: SchoolLevel;
	mots: MotInput[];
	/** Texte de dictée livré avec la leçon (#719, lot C) : affiché par « Lire le texte de la dictée ».
	    Contient chaque mot de la liste, respecte les bornes du niveau (gate Vitest). */
	texte?: string;
}

/** Raccourci : liste de mots -> MotInput[]. */
const m = (...mots: string[]): MotInput[] => mots.map((mot) => ({ mot }));

/** Mot homophone : la dictée doit lire une phrase d'exemple pour lever l'ambiguïté. */
const h = (mot: string, commeDans: string): MotInput => ({ mot, commeDans, homophone: true });

/** Mot accompagné d'une phrase d'exemple en dictée (sans drapeau homophone). */
const c = (mot: string, commeDans: string): MotInput => ({ mot, commeDans });

export const ORTHO_PREDEF: LeconOrthoPredef[] = [
	{
		id: 'fr-ortho-invariables-1',
		label: 'Mots invariables (1)',
		niveau: 'ce2',
		mots: m(
			'afin de',
			'ailleurs',
			'ainsi',
			'alors',
			'après',
			'assez',
			'à travers',
			"aujourd'hui",
			'auparavant',
			'auprès',
			'aussi',
			'aussitôt',
		),
		texte:
			"Léa se promène aujourd'hui en forêt auprès de son grand-père. Auparavant, elle a rempli un sac assez lourd de fruits et d'eau. Le chemin passe à travers les arbres, alors il fait frais. Un écureuil surgit tout près, puis il file aussitôt ailleurs. Après la marche, Léa a faim et son grand-père aussi. Ils s'installent sur une souche afin de partager les fruits. Ainsi, ils gardent des forces pour le retour à la maison.",
	},
	{
		id: 'fr-ortho-invariables-2',
		label: 'Mots invariables (2)',
		niveau: 'ce2',
		mots: m(
			'autant',
			'autour',
			'autre',
			'autrefois',
			'autrement',
			'avant',
			'avec',
			'beaucoup',
			'bien',
			'bientôt',
			'car',
			'cependant',
		),
		texte:
			"Ce soir, Tom regarde de vieilles photos avec Mamie, sa grand-mère. Mamie aime beaucoup ces images d'autrefois. Sur une photo, des enfants dansent autour d'un grand feu. Sur une autre, le village semble bien calme. Tom pose autant de questions qu'un journaliste, car il est curieux. Mamie explique que les gens s'amusent autrement aujourd'hui. Cependant, elle trouve que les rires restent les mêmes. Tom range tout dans une boite avant d'aller au lit. Mamie veut lui montrer bientôt ses souvenirs de vacances.",
	},
	{
		id: 'fr-ortho-invariables-3',
		label: 'Mots invariables (3)',
		niveau: 'ce2',
		mots: m(
			'certes',
			"c'est-à-dire",
			'chaque',
			'chez',
			'combien',
			'comme',
			'comment',
			'contre',
			"d'abord",
			"d'accord",
			"d'ailleurs",
			'dans',
		),
		texte:
			"Ce mercredi, Nina prépare un gâteau chez son oncle. D'abord, elle lui demande combien d'œufs utiliser. Il lui montre comment casser un œuf contre le bol. Nina pèse la farine dans un saladier, comme une vraie cuisinière. Elle mélange bien chaque fois qu'elle ajoute du lait. Certes, la table est collante, mais la pâte semble parfaite. Son oncle verse la pâte dans un moule. Puis il glisse le tout au four. Après la cuisson, le gâteau refroidit sur la table. Bientôt, il est tiède, c'est-à-dire ni chaud ni froid. Nina veut le gouter tout de suite. D'ailleurs, elle a très faim. Son oncle est d'accord, et ils goutent ensemble une belle part.",
	},
	{
		id: 'fr-ortho-invariables-4',
		label: 'Mots invariables (4)',
		niveau: 'ce2',
		mots: m(
			'davantage',
			'debout',
			'dedans',
			'dehors',
			'déjà',
			'demain',
			'depuis',
			'derrière',
			'dès',
			'désormais',
			'dessous',
			'devant',
		),
		texte:
			"Depuis lundi, Hugo fabrique une cabane au fond du jardin. Ce matin, il est debout dès le lever du soleil. Derrière la haie, la cabane est déjà presque finie. Il accroche un vieux rideau devant l'entrée. Dedans, il pose un tapis et cache sa boite à trésors dessous. Dehors, le vent souffle, mais Hugo reste au chaud. Hugo veut désormais passer davantage de temps dans sa cabane. Demain, il invite sa sœur pour un gouter.",
	},
	{
		id: 'fr-ortho-invariables-5',
		label: 'Mots invariables (5)',
		niveau: 'ce2',
		mots: m(
			'donc',
			'dont',
			'dorénavant',
			'durant',
			'en vain',
			'encore',
			'enfin',
			'ensuite',
			'entre',
			'envers',
			'exprès',
			'guère',
		),
		texte:
			"Ce matin, Léo aide son père à passer l'aspirateur. Le chat de Léo n'aime guère le bruit, donc il se cache. Léo cherche son chat en vain dans toute la maison. Il regarde encore sous le lit et entre les cartons. Il appelle ensuite sa sœur, dont les yeux voient tout. Ils fouillent chaque pièce durant un long moment. Enfin, ils trouvent le chat roulé en boule sur le linge. Léo se demande si le chat joue à cache-cache exprès. Mais le pauvre chat tremble encore de peur. Dorénavant, Léo veut être plus attentif envers son chat.",
	},
	{
		id: 'fr-ortho-invariables-6',
		label: 'Mots invariables (6)',
		niveau: 'ce2',
		mots: m(
			'hélas',
			'hier',
			'hors',
			'ici',
			'jadis',
			'jamais',
			"jusqu'à",
			'jusque',
			'là-bas',
			'la plupart',
			'loin',
			'longtemps',
		),
		texte:
			"Depuis hier, la classe parle de la sortie au château. Ce matin, le bus roule longtemps, car le château est loin. Le guide du château raconte qu'on y danse encore comme jadis. La plupart des enfants veulent grimper jusqu'à la terrasse de la tour. Hélas, la terrasse est fermée : personne n'y monte jamais. Les élèves vont alors jusque dans le grand jardin. Là-bas, un paon se promène en liberté, hors de son enclos. Le soir venu, chacun veut rester ici un peu plus.",
	},
	{
		id: 'fr-ortho-invariables-7',
		label: 'Mots invariables (7)',
		niveau: 'ce2',
		mots: m(
			'lorsque',
			'maintenant',
			'mais',
			'malgré',
			'mieux',
			'moins',
			'naguère',
			'néanmoins',
			'nonobstant',
			'or',
			'où',
			'parce que',
		),
		texte:
			"Lorsque la pluie tombe, Sami joue quand même au football. Il continue malgré le froid, parce que son équipe compte sur lui. Sur le terrain, où l'herbe est mouillée, le ballon glisse. Or, l'autre équipe marque un but. Sami tire moins bien que naguère. Néanmoins, il ne baisse pas les bras. Il frappe maintenant très fort, et le ballon entre dans le but. Les parents applaudissent nonobstant la pluie, mais Sami a froid. Il rentre vite au chaud, et ça va mieux.",
	},
	{
		id: 'fr-ortho-invariables-8',
		label: 'Mots invariables (8)',
		niveau: 'ce2',
		mots: m(
			'parfois',
			'parmi',
			'partout',
			'pas',
			'pendant',
			'peut-être',
			'plus',
			'plusieurs',
			'plutôt',
			'pour',
			'pourquoi',
			'pourtant',
		),
		texte:
			"Le samedi, Inès va parfois au marché avec sa mère. Il y a des stands partout, et beaucoup de monde. Parmi les fruits, Inès choisit plusieurs pommes rouges. Pendant ce temps, sa mère achète du pain pour le diner. Inès aime les fraises plus que tout. Elle demande pourquoi il n'y en a pas. Le marchand de fruits explique que c'est trop tôt dans l'année. Pourtant, il fait déjà très chaud ! Inès prend plutôt une grosse poire bien juteuse. Les fraises arrivent peut-être le mois prochain.",
	},
	{
		id: 'fr-ortho-invariables-9',
		label: 'Mots invariables (9)',
		niveau: 'ce2',
		mots: m(
			'pourvu que',
			'près',
			'presque',
			'puis',
			'puisque',
			'quand',
			'quelquefois',
			'quoi',
			'quoique',
			'rien',
			'sans',
			'sauf',
		),
		texte:
			"Aujourd'hui, Malo essaie de rouler à vélo sans petites roues. Son père reste près de lui, puis il lâche la selle. Malo avance presque droit, quoique très prudent. Quand il voit un trou, il freine doucement. La roue glisse quelquefois, mais rien de grave. Malo réussit tout, sauf les virages un peu serrés. Puisque tout va bien, son père propose une balade. Il demande à Malo : « À quoi penses-tu ? » Malo dit : « À la balade ! Pourvu que le soleil brille jusqu'au soir ! »",
	},
	{
		id: 'fr-ortho-invariables-10',
		label: 'Mots invariables (10)',
		niveau: 'ce2',
		mots: m(
			'selon',
			'seulement',
			'sinon',
			'sitôt',
			'soudain',
			'sous',
			'souvent',
			'suivant',
			'sur',
			'surtout',
			'tandis que',
			'tant',
		),
		texte:
			"Ce soir, Lina campe sous une tente avec son frère. Sitôt le repas fini, ils regardent le ciel. Il y a souvent des étoiles filantes en été, selon son frère. Soudain, un bruit étrange résonne dans la forêt. Lina tremble, tandis que son frère reste très calme. C'est seulement une chouette perchée sur une branche. Lina aime tant les oiseaux qu'elle l'observe longtemps. Elle murmure : « Surtout, pas de bruit, sinon la chouette s'envole ! » Suivant le conseil de son frère, Lina dessine la chouette.",
	},
	{
		id: 'fr-ortho-invariables-11',
		label: 'Mots invariables (11)',
		niveau: 'ce2',
		mots: m(
			'tant pis',
			'tantôt',
			'tard',
			'tellement',
			'tôt',
			'toujours',
			'tout à coup',
			'toutefois',
			'très',
			'trop',
			'vers',
			'via',
		),
		texte:
			"Ce matin, Zoé se lève très tôt pour aller chez sa tante. Son train va vers la mer, via une grande ville. Zoé regarde le paysage, tantôt des champs, tantôt des forêts. Tout à coup, le train s'arrête au milieu de nulle part. Elle a peur d'arriver trop tard. Toutefois, le train redémarre bien vite. Sa tante est sur le quai, toujours joyeuse. Zoé est tellement contente qu'elle saute dans ses bras. Pour le retard, tant pis : les vacances commencent !",
	},
	{
		id: 'fr-ortho-invariables-12',
		label: 'Mots invariables (12)',
		niveau: 'ce2',
		mots: m('voici', 'voilà', 'volontiers', 'vraiment', 'vite', 'vu'),
		texte:
			'Voici Filou, le nouveau chiot de Paul. Il saute partout et grandit très vite. Vu son âge, il fait encore des bêtises. Paul invite son amie Jade, qui accepte volontiers. Il montre Filou à Jade : « Voilà mon meilleur ami ! » Jade le trouve vraiment adorable. Ensemble, les enfants lancent une balle au chiot.',
	},
	{
		id: 'fr-ortho-nombres-1',
		label: 'Les nombres (0 à 10)',
		niveau: 'ce2',
		mots: m('zéro', 'un', 'deux', 'trois', 'quatre', 'cinq', 'six', 'sept', 'huit', 'neuf', 'dix'),
		texte:
			"Aujourd'hui, Nora fête ses huit ans avec ses amis. Elle invite six filles et cinq garçons de sa classe. Sur la table, son père pose trois pizzas et deux tartes. Les enfants jouent ensuite aux quilles dans le jardin. Nora renverse sept quilles d'un seul coup ! Son frère, lui, marque zéro point et fait la grimace. À la fin, il reste quatre parts de tarte. Nora déballe neuf cadeaux avec joie. Le soir, elle rêve déjà de fêter ses dix ans.",
	},
	{
		id: 'fr-ortho-nombres-2',
		label: 'Les nombres (11 à 20)',
		niveau: 'ce2',
		mots: m(
			'onze',
			'douze',
			'treize',
			'quatorze',
			'quinze',
			'seize',
			'dix-sept',
			'dix-huit',
			'dix-neuf',
			'vingt',
		),
		texte:
			"Dans la classe de Max, il y a vingt élèves. Aujourd'hui, ils visitent une ferme à quinze minutes de l'école. Le fermier possède douze vaches et seize moutons. Max compte treize poules et quatorze canards près de la mare. Dans un enclos, onze lapins grignotent des carottes. La plus vieille vache a dix-sept ans, un record ! Les élèves ramassent dix-huit œufs dans le poulailler. Le soir, Max dessine dix-neuf animaux sur une grande feuille.",
	},
	{
		id: 'fr-ortho-nombres-3',
		label: 'Les nombres (les dizaines)',
		niveau: 'ce2',
		mots: m(
			'trente',
			'quarante',
			'cinquante',
			'soixante',
			'soixante-dix',
			'quatre-vingts',
			'quatre-vingt-dix',
		),
		texte:
			"Ce dimanche, Papi fête ses quatre-vingts ans. Sa grande sœur Rose a déjà quatre-vingt-dix ans. La famille prépare une fête pour trente invités. Léo, le petit-fils de Papi, gonfle quarante ballons. Sa cousine en gonfle cinquante. Dans un vieil album, Papi montre une photo de ses soixante ans. Sur une autre, il danse à son anniversaire de soixante-dix ans. Tout le monde chante, et Papi souffle les bougies d'un coup.",
	},
	{
		id: 'fr-ortho-nombres-4',
		label: 'Les nombres (centaines et mille)',
		niveau: 'ce2',
		mots: m(
			'cent',
			'deux-cents',
			'trois-cents',
			'trois-cent-cinquante-deux',
			'quatre-cents',
			'mille',
		),
		texte:
			"L'école de Sam compte deux-cents élèves. La bibliothèque possède mille livres rangés avec soin. Il y a cent albums dans le coin des petits. Les grands préfèrent les romans : on en compte trois-cents. Les documentaires sont encore plus nombreux : quatre-cents ! Sam choisit le plus gros livre : il a trois-cent-cinquante-deux pages !",
	},
	/* ----------------------------------------------------------------
	   Mots « irréguliers » : l'orthographe ne reflète pas la
	   prononciation. Liste fournie par une orthophoniste, regroupée par
	   type de piège pour aider l'enfant à généraliser. Les mots déjà
	   présents ailleurs (cent, dix, sept, vingt → leçons « Les nombres »)
	   ne sont pas redonnés ici : un mot est unique dans toute la banque.
	   ---------------------------------------------------------------- */
	{
		id: 'fr-ortho-irreguliers-ch',
		label: 'Mots irréguliers — « ch » qui se prononce « k »',
		niveau: 'ce2',
		mots: [
			...m('chorale', 'chronomètre', 'orchidée', 'orchestre', 'technique'),
			c('choristes', 'les choristes chantent'),
		],
		texte:
			"Ce soir, la chorale de l'école donne un concert. Avant le concert, les enfants répètent une technique pour bien respirer. La maitresse regarde son chronomètre : c'est l'heure ! Les choristes chantent avec un petit orchestre. À la fin, une petite fille apporte une orchidée à la directrice.",
	},
	{
		id: 'fr-ortho-irreguliers-finale-1',
		label: 'Mots irréguliers — la lettre muette à la fin (1)',
		niveau: 'ce2',
		mots: [
			h('sang', 'le sang coule'),
			h('temps', "le temps qu'il fait dehors"),
			h('corps', 'les parties du corps'),
			h('cerf', 'le cerf a de grands bois'),
			h('paix', 'faire la paix avec un ami'),
			h('poids', 'le poids du cartable'),
			h('étang', "le canard nage dans l'étang"),
			...m('tronc', 'tabac', 'respect'),
		],
		texte:
			"Le temps est doux, alors Jules se promène avec son grand-père. Ils passent devant le bureau de tabac, puis entrent en forêt. Près de l'étang, ils voient un cerf immobile. Son corps puissant porte de grands bois. Le grand-père demande à Jules de rester calme, par respect pour l'animal. Plus loin, Jules grimpe sur un vieux tronc couché. Il glisse et se blesse au genou : un peu de sang coule. Son grand-père pose un pansement sur la plaie. Il porte ensuite le sac de Jules, malgré le poids. Le soir, Jules repense à cette forêt pleine de paix.",
	},
	{
		id: 'fr-ortho-irreguliers-finale-2',
		label: 'Mots irréguliers — la lettre muette à la fin (2)',
		niveau: 'ce2',
		mots: [
			h('long', 'un train très long'),
			h('puits', "je tire de l'eau du puits"),
			...m('fusil', 'outil', 'bourg', 'héros', 'sirop', 'nid', 'escroc', 'galop'),
		],
		texte:
			'Pendant les vacances, Tim habite chez sa tante, dans un petit bourg. Au milieu de la place, il y a un vieux puits. Tim y remplit son fusil à eau. Avec ses amis, il joue au héros qui attrape un escroc. Les enfants traversent la place au galop, comme des cavaliers. Dans un arbre, ils voient un nid de merles. Le jeu est long, et la chaleur est forte. Sa tante pose son outil de jardinage et prépare du sirop.',
	},
	{
		id: 'fr-ortho-irreguliers-interne',
		label: 'Mots irréguliers — la lettre cachée dans le mot',
		niveau: 'ce2',
		mots: [
			h('compter', "compter jusqu'à dix"),
			h('compteur', 'le compteur de vitesse'),
			h('fils', 'le fils de mes parents'),
			h('doigt', 'le doigt de la main'),
			...m('sculpture', 'baptême', 'automne', 'août'),
		],
		texte:
			"En août, Lucas fait son baptême de l'air dans un petit avion. Le pilote est le fils de sa voisine. Lucas regarde le compteur de vitesse qui grimpe très vite. Du doigt, il montre les maisons, les champs et une grande sculpture. Il essaie de compter les vaches, mais elles sont trop petites. Lucas veut recommencer dès l'automne.",
	},
	{
		id: 'fr-ortho-irreguliers-sons',
		label: 'Mots irréguliers — les lettres qui changent de son',
		niveau: 'ce2',
		mots: [
			h('paon', 'le paon ouvre sa queue'),
			h('faon', 'le faon est le petit de la biche'),
			h('seconde', 'attends une seconde'),
			...m('ville', 'million', 'aiguille', 'oignon', 'sixième', 'crayon', 'acrobatie'),
		],
		texte:
			"Mia habite en ville, au sixième étage d'un grand immeuble. Le dimanche, elle visite un parc animalier avec son père. Un paon fait la roue devant elle. Plus loin, un faon se repose contre sa mère, la biche. Un hérisson montre ses piquants, fins comme une aiguille. Sur une branche, un singe fait une acrobatie. Le père de Mia photographie le singe en une seconde. Mia prend son crayon pour dessiner les animaux. À midi, Mia enlève l'oignon de son sandwich. Le soir, Mia a la tête pleine d'un million d'images.",
	},
	{
		id: 'fr-ortho-irreguliers-quotidien',
		label: 'Mots irréguliers — des mots-pièges de tous les jours',
		niveau: 'ce2',
		mots: [
			h('net', 'le ciel est net, sans nuage'),
			h('poêle', 'la poêle pour cuire les œufs'),
			...m('monsieur', 'femme', 'lycée', 'musée'),
		],
		texte:
			"Ce dimanche, le ciel est net, sans un seul nuage. Chez Léna, son père fait chauffer la poêle pour les œufs. Après le repas, toute la famille va au musée de la ville. Il se trouve juste à côté du grand lycée. À l'entrée, un monsieur et une femme distribuent les plans. Léna admire les tableaux en silence.",
	},
	{
		id: 'fr-ortho-irreguliers-ailleurs',
		label: "Mots irréguliers — des mots venus d'ailleurs",
		niveau: 'ce2',
		mots: m('parfum', 'aquarelle', 'aquarium', 'podium', 'toast', 'cake', 'dolmen'),
		texte:
			"Au petit déjeuner, Élise beurre un toast avec gourmandise. Ensuite, elle termine une aquarelle pour le concours de l'école. Son aquarelle montre un vieux dolmen au bord de la mer. L'après-midi, le jury appelle Élise sur le podium. Elle gagne une visite de l'aquarium de la ville ! Pour fêter ça, sa grand-mère prépare un cake au citron. Un doux parfum sucré remplit la maison.",
	},
	/* ----------------------------------------------------------------
	   Leçons « Thème : … » — banques de mots regroupées par sujet (#106).
	   13 listes tirées des dictées de l'année (2 dictées scindées en deux :
	   « Sur la mer »+« Le clan et le courage », « Fuir et se cacher »+
	   « Devenir libre ») + 5 listes du quotidien. Toutes préfixées
	   « Thème : » pour les distinguer des autres leçons. Graphie réforme
	   1990 (naitre, s'entrainer, entraineur, maitresse, gouter ; « sûr »
	   garde son accent circonflexe). Mots minuscules et au singulier ;
	   les homographes (sort, flotter, article) portent un « commeDans »
	   pour lever l'ambiguïté en dictée. La déduplication entre listes est
	   automatique (motIdParForme) : un mot partagé garde un seul historique.
	   ---------------------------------------------------------------- */
	{
		id: 'fr-ortho-theme-medecin',
		label: 'Thème : Le métier de médecin',
		niveau: 'ce2',
		mots: m('femme', 'médecin', 'rôle', 'praticien', 'savoir', 'tenir', 'ancienne', 'autre'),
		texte:
			"Dans le village de Tom, le médecin est une femme. Elle soigne les enfants dans une ancienne maison près de l'école. Son rôle est important : elle écoute et rassure les malades. Comme tout bon praticien, elle veut savoir d'où vient la douleur. Tom a mal au bras : il ne peut plus tenir son crayon. Le médecin examine un bras, puis l'autre, avec douceur. Ce n'est rien de grave, et Tom rentre chez lui soulagé.",
	},
	{
		id: 'fr-ortho-theme-evasion',
		label: 'Thème : Une évasion la nuit',
		niveau: 'ce2',
		mots: m(
			'nuit',
			'prisonnier',
			'plan',
			'être',
			'entendre',
			'chuchoter',
			'dire',
			'préparer',
			"s'enfuir",
			'chaque',
			'autre',
			'jeune',
		),
		texte:
			"Dans la tour du château, un jeune prisonnier s'ennuie. Chaque soir, il dessine un plan sur le mur. Il rêve d'être libre et de s'enfuir loin d'ici. Son voisin de cellule, un autre garçon, l'aide à tout préparer. Pour ne pas se faire entendre, les garçons préfèrent chuchoter. Surtout, ils ne veulent rien dire au gardien. Enfin, par une nuit sans lune, ils glissent le long d'une corde. Au matin, les cellules sont vides !",
	},
	{
		id: 'fr-ortho-theme-navires',
		label: 'Thème : Une reine et ses navires',
		niveau: 'ce2',
		mots: [
			...m('reine', 'être', 'vivre', 'près', 'matin', 'carte', 'conseiller', 'navire'),
			c('sort', 'jeter un sort'),
			...m('peuple', 'voir', 'consulter', 'dire', 'préparer', 'veiller', 'avec'),
		],
		texte:
			"Une reine aime vivre au bord de la mer. Son palais, tout près du port, a une haute tour. Chaque matin, elle monte sur la tour pour voir ses navires. Un jour, son conseiller lui montre une carte du monde. Il veut préparer un grand voyage avec toute la flotte. Mais une sorcière jalouse jette un sort au plus beau navire. Aussitôt, la coque du navire se fendille. La reine décide alors de consulter une vieille sage. Celle-ci lui conseille de veiller sur le navire toute la nuit. À l'aube, le sort se brise. Le navire peut enfin être réparé. Pour fêter ça, tout le peuple vient dire merci.",
	},
	{
		id: 'fr-ortho-theme-course-chevaux',
		label: 'Thème : La course de chevaux',
		niveau: 'ce2',
		mots: m(
			'princesse',
			'cité',
			'jour',
			'cheval',
			'entraineur',
			'course',
			'être',
			'vivre',
			'voir',
			'soigner',
			'parier',
			'préparer',
			'grande',
		),
		texte:
			"Dans une grande cité, tout le monde aime les chevaux. Un jour par an, une course traverse les rues. Une princesse possède un cheval blanc très rapide. Un entraineur passe des heures à le soigner. Avec l'entraineur, elle aime le préparer pour le grand départ. Le matin de la course, tous les habitants viennent voir les cavaliers. Des enfants veulent parier une glace sur le vainqueur. La princesse rêve d'être en tête à l'arrivée. Son cheval galope comme le vent et gagne la course ! Elle veut vivre ce moment de bonheur pour toujours.",
	},
	{
		id: 'fr-ortho-theme-reine-guerriere',
		label: 'Thème : Une reine guerrière',
		niveau: 'ce2',
		mots: [
			...m(
				'reine',
				'guerrier',
				'être',
				'vivre',
				'près',
				'matin',
				'cavalier',
				'chaussée',
				'bannière',
				'campement',
				'voir',
				"s'entrainer",
			),
			c('flotter', 'le drapeau flotte au vent'),
			...m('au-dessus'),
		],
		texte:
			"Une reine aime vivre parmi ses soldats. Son campement borde une large chaussée. On voit la bannière royale flotter au vent. Un aigle tourne au-dessus du campement. Chaque matin, les soldats vont s'entrainer dans un champ. Elle veut être aussi forte qu'un guerrier. Elle monte à cheval mieux que n'importe quel cavalier. Le soir, ses soldats viennent la voir près du feu.",
	},
	{
		id: 'fr-ortho-theme-caravanes',
		label: 'Thème : La reine et les caravanes',
		niveau: 'ce2',
		mots: m(
			'reine',
			'route',
			'être',
			'vivre',
			'caravanier',
			'près',
			'jour',
			'soldat',
			'conseiller',
			'rempart',
			'chameau',
			'porte',
			'marché',
			'voir',
			'inspecter',
			'attendre',
		),
		texte:
			"Une reine aime vivre dans une ville du désert. Sur le rempart, un soldat guette l'horizon. Un jour, une caravane arrive par la route du sud. Le caravanier tire son chameau par une corde. Devant la porte, les marchands acceptent d'attendre leur tour. La reine vient elle-même inspecter les marchandises. Son conseiller veut voir les tissus et les épices. Tout semble être en règle, et les chameaux peuvent entrer. Bientôt, le marché près de la fontaine déborde de couleurs.",
	},
	{
		id: 'fr-ortho-theme-reine-genereuse',
		label: 'Thème : Une reine généreuse',
		niveau: 'ce2',
		mots: m(
			'reine',
			'souveraine',
			'pauvre',
			'école',
			'lettre',
			'paix',
			'charité',
			'vivre',
			'aider',
			'visiter',
			'écrire',
			'encourager',
			'jeune',
		),
		texte:
			"Une reine très généreuse règne sur un petit pays. Elle veut aider chaque famille pauvre du royaume. Souvent, elle va visiter l'école du village. Là, elle vient encourager chaque jeune élève. Aux enfants, elle montre comment écrire une lettre. La charité de la reine touche tout le peuple. Chacun admire cette souveraine au grand cœur. Grâce à elle, le pays peut vivre en paix.",
	},
	{
		id: 'fr-ortho-theme-mer',
		label: 'Thème : Sur la mer',
		niveau: 'ce2',
		mots: m(
			'bateau',
			'côte',
			'navire',
			'flotte',
			'raid',
			'naviguer',
			'pêcher',
			'commander',
			'défendre',
			'protéger',
			'mener',
			'nuit',
			'siècle',
			'après',
		),
		texte:
			"Un petit port existe sur la côte depuis un siècle. Le matin, chaque habitant monte dans son bateau pour pêcher. Tous aiment naviguer même par mauvais temps. Une nuit, une flotte ennemie approche du rivage. À bord, des pirates préparent un raid contre le port. Le chef du port veut défendre les maisons et protéger les enfants. Il monte sur le plus grand navire pour commander ses marins. Il réussit à mener ses bateaux face aux pirates. Après une longue nuit, les pirates abandonnent et s'éloignent.",
	},
	{
		id: 'fr-ortho-theme-clan',
		label: 'Thème : Le clan et le courage',
		niveau: 'ce2',
		mots: m(
			'chef',
			'clan',
			'famille',
			'seigneur',
			'habitant',
			'courage',
			'force',
			'loyauté',
			'négocier',
			'respecter',
			'souvent',
			'brillamment',
			'contre',
		),
		texte:
			"Un chef de clan veille sur son village. Il aide chaque famille et chaque habitant. Un jour, un seigneur voisin veut prendre les terres du village. Le chef refuse la guerre contre lui. Avec courage, il va lui parler seul à seul. Il préfère négocier, et il le fait brillamment. Sa force, c'est la loyauté de tout son peuple. Le seigneur admire ce chef si calme. Il accepte alors de respecter les terres du clan. Au village, les anciens racontent souvent cette belle histoire.",
	},
	{
		id: 'fr-ortho-theme-fuir',
		label: 'Thème : Fuir et se cacher',
		niveau: 'ce2',
		mots: m(
			'esclave',
			'fugitif',
			'refuge',
			"s'enfuir",
			'échapper',
			'cacher',
			'avancer',
			'guider',
			'retourner',
		),
		texte:
			"Un jeune esclave veut s'enfuir de la plantation. Une nuit, il réussit à échapper aux gardiens. Désormais fugitif, il essaie de se cacher dans les bois. Une femme courageuse vient le guider vers un pays sans esclaves. Ensemble, ils préfèrent avancer la nuit, sans bruit. Enfin, ils trouvent un refuge chez des amis. Le voilà libre : il ne veut jamais retourner à la plantation.",
	},
	{
		id: 'fr-ortho-theme-libre',
		label: 'Thème : Devenir libre',
		niveau: 'ce2',
		mots: m(
			'personne',
			'famille',
			'voyage',
			'naitre',
			'devenir',
			'aider',
			'trouver',
			'travailler',
			'libre',
			'courageuse',
			'autre',
			'sûr',
			'pendant',
		),
		texte:
			"Une femme courageuse travaille comme esclave dans une grande plantation. Elle refuse cette vie, car personne ne choisit de naitre esclave. Elle prend la route d'un pays où l'esclavage est interdit. Pendant ce long voyage, elle marche surtout la nuit. Elle regarde les étoiles pour trouver le chemin. Là-bas, elle peut enfin devenir libre. Elle commence à travailler pour gagner sa vie. Mais elle retourne souvent à la plantation pour aider sa famille. Chaque fois, elle ramène une autre personne vers la liberté. Grâce à elle, beaucoup d'esclaves trouvent un endroit sûr.",
	},
	{
		id: 'fr-ortho-theme-apprendre',
		label: 'Thème : Apprendre malgré les obstacles',
		niveau: 'ce2',
		mots: [
			...m('obstacle', 'famille', 'âge'),
			c('article', 'un article de journal'),
			...m(
				'naitre',
				'aimer',
				'lire',
				'apprendre',
				'étudier',
				'aider',
				'travailler',
				'seul',
				'jeune',
				'dès',
				'dans',
				'malgré',
			),
		],
		texte:
			"Nour est une jeune fille d'un village très pauvre. Dès son enfance, elle rêve d'aller à l'école. Mais dans sa famille, les filles restent à la maison. Les garçons de son âge, eux, vont à l'école. Malgré cet obstacle, Nour ne renonce pas. Elle a un seul livre, mais elle aime lire. Un voisin accepte de l'aider à apprendre. Pendant la journée, elle garde les chèvres. Le soir, elle peut enfin étudier. Elle n'a pas peur de travailler, même le dimanche. Un jour, un journal publie un article sur elle. Pour elle, naitre pauvre n'empêche pas d'aimer les livres.",
	},
	{
		id: 'fr-ortho-theme-cinema',
		label: 'Thème : Le cinéma',
		niveau: 'ce2',
		mots: m(
			'cinéma',
			'film',
			'acteur',
			'imagination',
			'énergie',
			'talent',
			'naitre',
			'travailler',
			'découvrir',
			'réaliser',
			'diriger',
			'petit',
			'très',
			'vite',
			'beaucoup',
		),
		texte:
			"Depuis tout petit, Arthur adore le cinéma. Il a beaucoup d'imagination et invente sans cesse des histoires. Son rêve : réaliser un film avec ses amis. Chaque mercredi, il aime diriger ses camarades comme un vrai réalisateur. Son cousin Noé, l'acteur principal, a un talent fou. Les enfants aiment travailler avec énergie et bonne humeur. Grâce à eux, le tournage avance très vite. Un soir, les parents viennent découvrir le résultat. Tout le monde applaudit : un grand cinéaste vient de naitre !",
	},
	{
		id: 'fr-ortho-theme-ecole',
		label: "Thème : À l'école",
		niveau: 'ce2',
		mots: m(
			'cartable',
			'cahier',
			'récréation',
			'maitresse',
			'tableau',
			'crayon',
			'leçon',
			'dictée',
			'écrire',
			'apprendre',
			'ranger',
			'lever',
			'attentif',
			'sage',
			'ensemble',
			'parfois',
		),
		texte:
			"Le matin, Léo arrive avec son cartable sur le dos. La maitresse écrit la date au tableau. Aujourd'hui, les élèves vont apprendre une leçon sur les volcans. Léo reste attentif et sage pendant toute l'heure. Il aime lever le doigt pour poser une question. Il prend un crayon et son cahier rouge. Pour la dictée, Léo essaie d'écrire sans faute. À la récréation, les enfants jouent ensemble dans la cour. Parfois, Léo oublie de ranger ses affaires.",
	},
	{
		id: 'fr-ortho-theme-animaux',
		label: 'Thème : Les animaux',
		niveau: 'ce2',
		mots: m(
			'écureuil',
			'hérisson',
			'grenouille',
			'papillon',
			'oiseau',
			'museau',
			'queue',
			'griffe',
			'sauvage',
			'rapide',
			'grimper',
			'ronger',
			'voler',
			'bondir',
			'doucement',
		),
		texte:
			"Clara se promène dans un bois sauvage. Un écureuil rapide passe devant elle. Clara marche doucement derrière lui pour ne pas l'effrayer. Il plante chaque griffe dans l'écorce pour grimper. Sur une branche, il s'arrête pour ronger une noisette. Sa queue rousse bouge sans cesse. Puis il continue à bondir d'arbre en arbre jusqu'à la mare. Clara arrive au bord de l'eau, où une grenouille plonge. Sous les feuilles, un hérisson pointe son museau. Un papillon danse au-dessus de l'eau. Plus haut, un oiseau s'amuse à voler en rond. Clara reste là, sans bruit, jusqu'au soir.",
	},
	{
		id: 'fr-ortho-theme-nature',
		label: 'Thème : La nature et la météo',
		niveau: 'ce2',
		mots: m(
			'forêt',
			'rivière',
			'nuage',
			'orage',
			'tempête',
			'brouillard',
			'feuille',
			'racine',
			'pluvieux',
			'glissant',
			'pleuvoir',
			'souffler',
			'geler',
			'briller',
			'dehors',
			'soudain',
		),
		texte:
			"Un matin d'automne, Tim et sa sœur jouent dehors. Un épais brouillard flotte encore sur la rivière. Peu à peu, le soleil fait briller la forêt. Tim trébuche sur une racine, car le sentier est glissant. Soudain, un gros nuage noir cache le soleil. Le vent commence à souffler et arrache une feuille. Un orage approche : il va pleuvoir très fort. Tim et sa sœur rentrent vite avant la tempête. Derrière la fenêtre, Tim regarde ce ciel pluvieux. La flaque du jardin ne va pas geler : l'air est trop doux.",
	},
	{
		id: 'fr-ortho-theme-table',
		label: 'Thème : À table',
		niveau: 'ce2',
		mots: m(
			'légume',
			'fromage',
			'dessert',
			'gâteau',
			'yaourt',
			'cuisine',
			'assiette',
			'fourchette',
			'sucré',
			'salé',
			'gouter',
			'cuisiner',
			'partager',
			'déguster',
			'miam',
			'ensemble',
		),
		texte:
			"Ce dimanche, toute la famille se retrouve dans la cuisine. Le grand-père aime cuisiner chaque légume du jardin. Sa petite-fille Lou pose une fourchette près de chaque assiette. Le plat salé est une tarte au fromage. Pour le dessert, la grand-mère apporte un gâteau au chocolat. Il est très sucré, mais tout le monde veut le gouter. Miam, quel régal ! Lou préfère un yaourt à la fraise. Tous prennent le temps de déguster ce bon repas. C'est si agréable de partager un moment ensemble !",
	},
	{
		id: 'fr-ortho-theme-natation',
		label: 'Thème : La natation',
		niveau: 'ce2',
		mots: m(
			'piscine',
			'maillot',
			'bonnet',
			'bassin',
			'brasse',
			'plongeon',
			'bras',
			'épaule',
			'souffle',
			'nager',
			'plonger',
			'respirer',
			'glisser',
			"s'entrainer",
			'mouillé',
			'sportif',
		),
		texte:
			"Le mercredi, Adam va à la piscine pour s'entrainer. Il enfile son maillot et son bonnet bleu. Dans le grand bassin, il commence par nager. En brasse, il écarte les bras comme une grenouille. Adam garde son souffle, puis relève la tête pour respirer. Il monte ensuite sur le bord pour plonger. Après son plongeon, il aime glisser sous l'eau. À la fin, il a mal à l'épaule, mais il est content. Tout mouillé, Adam file sous la douche, en vrai sportif.",
	},
	/* ----------------------------------------------------------------
	   Orthographe lexicale CM1 (#243) — 4 leçons regroupées par type de
	   piège, dans la continuité des leçons ce2. Filtrage CUMULATIF
	   (listOrthoLecons) : visibles au CM1, jamais au CE2. Aucun mot déjà
	   présent dans une liste ce2 n'est redonné (un mot est unique dans toute
	   la banque) : « longtemps » (déjà invariable ce2) écarté de la liste
	   « lettres internes » → remplacé par « comptine » (p muet interne, dans
	   la lignée de compter/compteur ce2) ; « vers » (déjà invariable ce2)
	   écarté de la liste « homophones ».
	   ---------------------------------------------------------------- */
	{
		id: 'fr-ortho-cm1-invariables',
		label: 'Mots invariables (CM1)',
		niveau: 'cm1',
		mots: m(
			'à présent',
			'à peine',
			'afin que',
			'bien que',
			"c'est pourquoi",
			'en effet',
			'en revanche',
			'par conséquent',
			'par exemple',
			'grâce à',
			'quant à',
			'tout à fait',
		),
		texte:
			"À présent, la classe de Jade cultive un potager derrière l'école. Chaque élève s'occupe d'une plante, par exemple des tomates ou des radis. Tout le monde participe avec plaisir, bien que le travail soit fatigant. Les enfants aiment en effet voir pousser leurs légumes. Grâce à l'ombre du mur, les salades sont tout à fait réussies. Les carottes, en revanche, poussent à peine. Au soleil, la terre est trop sèche, c'est pourquoi Jade arrose les carottes chaque soir. Par conséquent, la terre reste humide et les carottes grandissent enfin. Quant à son ami Tom, il installe un épouvantail afin que les oiseaux restent loin.",
	},
	{
		id: 'fr-ortho-cm1-finales',
		label: 'Lettres finales muettes (CM1)',
		niveau: 'cm1',
		mots: [
			...m('accord', 'aspect'),
			c('bond', 'un bond en avant'),
			c('bord', "le bord de l'eau"),
			c('champ', 'le champ de blé'),
			c('début', 'au début du film'),
			...m('effort'),
			c('fond', 'le fond de la mer'),
			...m('récit', 'repas', 'succès'),
			c('tort', 'avoir tort'),
		],
		texte:
			"Au début des vacances, Mila et sa famille pique-niquent au bord de l'eau. Pendant le repas, son grand-père fait le récit de sa jeunesse. Dans son histoire, un enfant traverse un champ de blé pour aller pêcher. Au fond de la rivière, il voit briller un objet. D'un bond, il saute dans l'eau, malgré le courant. Avec un gros effort, il remonte un vieux coffre. Ce coffre a l'aspect d'un trésor de pirate, mais il est vide ! Mila pense que son grand-père invente tout. Pourtant, il jure que le coffre existe vraiment. Ils trouvent un accord : personne n'a tort, l'histoire est en partie vraie. Le récit du grand-père remporte quand même un grand succès.",
	},
	{
		id: 'fr-ortho-cm1-internes',
		label: 'Lettres muettes dans le mot (CM1)',
		niveau: 'cm1',
		// Uniquement des mots à lettre INTERNE muette avérée (relecture langue) :
		// p muet (sculpteur, comptine, comptable, dompter), c muet du digramme « sc »
		// (scène), h muet de « th »/« rh » et h interne (thème, rythme, rhume,
		// rhinocéros, bonheur, malheur). Les pièges d'accent/de graphie (bâtiment,
		// gymnase, mystère, programme) et les lettres FINALES muettes (nœud) ont été
		// écartés : ils ne relèvent pas du critère « lettre muette DANS le mot ».
		mots: [
			...m('sculpteur', 'comptine', 'comptable'),
			c('dompter', 'dompter un lion'),
			c('scène', 'la scène de théâtre'),
			...m('thème', 'rythme', 'rhume', 'rhinocéros', 'bonheur', 'malheur'),
		],
		texte:
			"Cette année, le thème du spectacle de l'école est le cirque. Quel malheur : le matin du spectacle, un élève, Lucas, a un gros rhume. Il éternue sans arrêt, mais il veut jouer quand même. Sur la scène, les petits chantent d'abord une comptine. Les grands frappent dans leurs mains en rythme avec la musique. Puis Lucas, en dompteur, essaie de dompter un rhinocéros en carton. Ce rhinocéros est l'œuvre d'un sculpteur, le père d'une élève. Dans la salle, la mère de Lucas, qui est comptable, compte les spectateurs. À la fin, Lucas salue le public avec bonheur, malgré son nez rouge.",
	},
	{
		id: 'fr-ortho-cm1-homophones',
		label: 'Mots qui se ressemblent (CM1)',
		niveau: 'cm1',
		mots: [
			h('verre', 'boire dans un verre'),
			h('ver', 'un ver de terre'),
			h('vert', 'un crayon vert'),
			h('cou', 'tendre le cou'),
			h('coup', 'donner un coup'),
			h('cout', 'le cout du billet'),
			h('signe', 'faire un signe de la main'),
			h('cygne', 'le cygne sur le lac'),
			h('chœur', 'chanter en chœur'),
			h('cœur', 'le cœur qui bat'),
			h('bal', 'aller au bal'),
			h('balle', 'lancer la balle'),
		],
		texte:
			"Ce samedi, tout le village se prépare pour le bal au bord du lac. Le cout du billet pour le bal est modeste, donc les familles viennent nombreuses. Sur l'eau, un cygne blanc allonge le cou vers les promeneurs. Près du kiosque, la petite Inès lance la balle à son chien. Son frère trouve un ver de terre sous un banc vert. Plus tard, Inès retrouve sa chorale pour chanter en chœur. Elle a le trac, et son cœur cogne dans sa poitrine. Pour se calmer, elle prend un verre d'eau fraiche. Dans le public, sa mère lui fait un signe de la main. Au coup de tambour, la musique commence et tout le monde danse.",
	},
];
