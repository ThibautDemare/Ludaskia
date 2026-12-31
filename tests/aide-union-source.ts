/* ============================================================
   Lecture statique d'une union TypeScript dans un SOURCE, partagée par les gates qui
   comparent une table à une union fermée (`journal-couverture.test.ts` pour `Exercise`,
   `partage-gate.test.ts` pour `Exercise` et `FigureSpec`). Pas une suite : le nom sans
   `.test.` la tient hors de l'include de Vitest. Témoins : `union-source.test.ts`.

   Pourquoi pas une coupe « à la première ligne vide » (l'ancien lecteur, copié dans deux
   gates) : sous Windows le working tree est en CRLF (`* text=auto`), `'\n\n'` n'y existe
   pas, et la lecture englobait TOUT le fichier : les `type: '…'` d'autres interfaces
   passaient pour des formats, le gate devenait permissif. Sous Linux, la coupe tenait,
   mais un membre NOMMÉ (`| ExerciceDeplacement`) ne portait aucun `type: '…'` lisible et
   disparaissait : la CI échouait là où Windows passait (#762, PR #847).

   Ce que fait la lecture :
   - fins de ligne normalisées (`\r\n` → `\n`) et commentaires retirés, chaînes épargnées ;
   - union bornée de `export type <Nom> =` au premier `;` hors de toute accolade, crochet,
     parenthèse ou chevron ;
   - membres coupés aux `|` de premier niveau ; un membre littéral `{ … }` donne ses
     valeurs `champ: '…'` ; un membre NOMMÉ est résolu dans le même fichier
     (`interface Nom { … }` ou `type Nom = …`, récursivement) ;
   - tout ce qui ne se lit pas ainsi (membre nommé introuvable, sans discriminant, ou d'une
     autre forme : générique, intersection…) fait ÉCHOUER la lecture, en le disant. Un
     membre ignoré en silence, c'est le défaut qu'on corrige ici.
   ============================================================ */

/** Commentaires `/* … *\/` et `// …` remplacés par des espaces (sauts de ligne gardés),
 *  sans toucher aux chaînes `'…'`, `"…"` et `` `…` ``. */
function sansCommentairesTs(source: string): string {
	let sortie = '';
	let guillemet = '';
	for (let i = 0; i < source.length; i++) {
		const c = source[i];
		if (guillemet) {
			sortie += c;
			if (c === '\\') {
				sortie += source.charAt(i + 1);
				i++;
			} else if (c === guillemet) guillemet = '';
		} else if (c === "'" || c === '"' || c === '`') {
			guillemet = c;
			sortie += c;
		} else if (c === '/' && source[i + 1] === '*') {
			const fin = source.indexOf('*/', i + 2);
			const bout = fin === -1 ? source.length : fin + 2;
			sortie += source.slice(i, bout).replace(/[^\n]/g, ' ');
			i = bout - 1;
		} else if (c === '/' && source[i + 1] === '/') {
			const fin = source.indexOf('\n', i);
			const bout = fin === -1 ? source.length : fin;
			sortie += ' '.repeat(bout - i);
			i = bout - 1;
		} else sortie += c;
	}
	return sortie;
}

/** Parcourt `texte` en suivant la profondeur (accolades, crochets, parenthèses, chevrons)
 *  hors des chaînes ; `visite(c, i)` est appelé pour chaque caractère de premier niveau
 *  et arrête le parcours s'il rend `true`. Rend l'indice d'arrêt, ou -1. */
function parcourirPremierNiveau(texte: string, visite: (c: string, i: number) => boolean): number {
	let profondeur = 0;
	let guillemet = '';
	for (let i = 0; i < texte.length; i++) {
		const c = texte[i];
		if (guillemet) {
			if (c === '\\') i++;
			else if (c === guillemet) guillemet = '';
		} else if (c === "'" || c === '"' || c === '`') guillemet = c;
		else if ('{[(<'.includes(c)) profondeur++;
		else if ('}])>'.includes(c) && !(c === '>' && texte[i - 1] === '=')) profondeur--;
		else if (profondeur === 0 && visite(c, i)) return i;
	}
	return -1;
}

/** Corps de `export type <nom> =` (ou `type <nom> =`) jusqu'au `;` qui le ferme. */
function corpsDuType(source: string, nom: string): string | null {
	const m = new RegExp(`(?:^|\\n)\\s*(?:export\\s+)?type\\s+${nom}\\s*=`).exec(source);
	if (!m) return null;
	const suite = source.slice(m.index + m[0].length);
	const fin = parcourirPremierNiveau(suite, (c) => c === ';');
	if (fin < 0) throw new Error(`fin de l'union ${nom} introuvable (aucun « ; » de premier niveau)`);
	return suite.slice(0, fin);
}

/** Corps `{ … }` de `interface <nom> … {`, accolades comprises. */
function corpsInterface(source: string, nom: string): string | null {
	const m = new RegExp(`(?:^|\\n)\\s*(?:export\\s+)?interface\\s+${nom}\\b[^{]*\\{`).exec(source);
	if (!m) return null;
	const debut = m.index + m[0].length - 1;
	// L'intérieur de l'interface : jusqu'au `}` qui ramène la profondeur sous zéro.
	let fin = -1;
	let profondeur = 0;
	parcourirTout(source.slice(debut + 1), (c, i) => {
		if (c === '{') profondeur++;
		else if (c === '}' && profondeur-- === 0) fin = i;
		return fin >= 0;
	});
	if (fin < 0) throw new Error(`fin de l'interface ${nom} introuvable`);
	return source.slice(debut, debut + 1 + fin + 1);
}

/** Chaque caractère hors des chaînes ; s'arrête quand `visite` rend `true`. */
function parcourirTout(texte: string, visite: (c: string, i: number) => boolean): void {
	let guillemet = '';
	for (let i = 0; i < texte.length; i++) {
		const c = texte[i];
		if (guillemet) {
			if (c === '\\') i++;
			else if (c === guillemet) guillemet = '';
		} else if (c === "'" || c === '"' || c === '`') guillemet = c;
		else if (visite(c, i)) return;
	}
}

function valeursDuChamp(texte: string, champ: string): string[] {
	return [...texte.matchAll(new RegExp(`\\b${champ}\\??:\\s*'([A-Za-z]+)'`, 'g'))].map((m) => m[1]);
}

function membres(corps: string): string[] {
	const coupes: number[] = [];
	parcourirPremierNiveau(corps, (c, i) => {
		if (c === '|') coupes.push(i);
		return false;
	});
	const morceaux: string[] = [];
	let debut = 0;
	for (const i of [...coupes, corps.length]) {
		morceaux.push(corps.slice(debut, i).trim());
		debut = i + 1;
	}
	return morceaux.filter((m) => m !== '');
}

function discriminants(source: string, nom: string, champ: string, vus: Set<string>): string[] {
	if (vus.has(nom)) throw new Error(`référence circulaire sur « ${nom} »`);
	vus.add(nom);
	const corps = corpsDuType(source, nom);
	if (corps !== null) return depuisCorps(source, nom, corps, champ, vus);
	const iface = corpsInterface(source, nom);
	if (iface !== null) {
		const v = valeursDuChamp(iface, champ);
		if (v.length === 0)
			throw new Error(`membre nommé « ${nom} » : aucun « ${champ}: '…' » lisible`);
		return v;
	}
	throw new Error(`membre nommé « ${nom} » non résolu dans le source`);
}

function depuisCorps(
	source: string,
	nom: string,
	corps: string,
	champ: string,
	vus: Set<string>,
): string[] {
	return membres(corps).flatMap((m) => {
		if (m.startsWith('{')) {
			const v = valeursDuChamp(m, champ);
			if (v.length === 0)
				throw new Error(`membre de ${nom} sans « ${champ}: '…' » : ${m.slice(0, 60)}`);
			return v;
		}
		if (/^[A-Z]\w*$/.test(m)) return discriminants(source, m, champ, vus);
		throw new Error(`membre de ${nom} non pris en charge par la lecture : ${m.slice(0, 60)}`);
	});
}

/** Valeurs du discriminant `champ` (`type`, `kind`…) des membres de l'union
 *  `export type <nomUnion> =` de `source`, sans doublon, dans l'ordre du source. */
export function discriminantsUnion(source: string, nomUnion: string, champ: string): string[] {
	const propre = sansCommentairesTs(source.replace(/\r\n/g, '\n'));
	if (!new RegExp(`export\\s+type\\s+${nomUnion}\\s*=`).test(propre))
		throw new Error(`union ${nomUnion} introuvable`);
	return [...new Set(discriminants(propre, nomUnion, champ, new Set()))];
}
