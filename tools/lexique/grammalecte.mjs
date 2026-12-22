/*
 * Source ÉPINGLÉE du lexique français Grammalecte (#797 ; socle réutilisé par #662).
 *
 * Le lexique des formes fléchies de Grammalecte (Olivier R., Dicollecte) est publié
 * sous MPL 2.0 dans une archive zip. Ce module :
 *   - fixe la version, l'adresse et l'EMPREINTE SHA-256 de l'archive ;
 *   - la télécharge une fois dans un cache local non versionné, la vérifie AVANT
 *     de s'en servir (une archive modifiée ou corrompue fait échouer la génération,
 *     elle n'est jamais mise en cache) ;
 *   - en extrait le fichier texte (zip lu sans dépendance : répertoire central +
 *     `zlib.inflateRawSync`) et en découpe les lignes utiles.
 *
 * Utilisé au BUILD uniquement (scripts `tools/`) : rien de ce module n'est livré au
 * client. Les données dérivées (shards JSON committés) restent sous MPL 2.0, cf.
 * l'ATTRIBUTION.md écrit à côté d'elles.
 *
 * Monter de version : changer `version`, `url`, `fichier` ET `sha256` ensemble, puis
 * régénérer. L'empreinte se lit avec `node -e` sur l'archive téléchargée à la main,
 * après l'avoir vérifiée à la source.
 */
/* global fetch */ // fetch natif (Node ≥ 18)
import { Buffer } from 'node:buffer';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { inflateRawSync } from 'node:zlib';

export const GRAMMALECTE = Object.freeze({
	version: '7.7',
	auteur: 'Olivier R.',
	projet: 'Dicollecte / Grammalecte',
	licence: 'MPL 2.0',
	urlLicence: 'https://mozilla.org/MPL/2.0/',
	url: 'https://www.grammalecte.net/dic/lexique-grammalecte-fr-v7.7.zip',
	sha256: 'bdccf2065e252010253171000a38de84581407896b6bc60aca7d4d69dab7e4d2',
	fichier: 'lexique-grammalecte-fr-v7.7.txt',
});

/** Empreinte SHA-256 (hexadécimal minuscule) d'un contenu binaire. */
export function empreinte(octets) {
	return createHash('sha256').update(octets).digest('hex');
}

/** Lève une `Error` si l'empreinte de `octets` n'est pas `sha256Attendu`. */
export function verifierEmpreinte(octets, sha256Attendu) {
	const obtenue = empreinte(octets);
	if (obtenue !== String(sha256Attendu).toLowerCase()) {
		throw new Error(
			`Lexique Grammalecte : empreinte SHA-256 inattendue (${obtenue}, attendu ${sha256Attendu}). ` +
				`Archive modifiée, corrompue ou d'une autre version : génération refusée.`,
		);
	}
}

/** Contenu (décompressé) de l'entrée `nom` d'une archive zip. Gère les méthodes 0
    (stockée) et 8 (deflate), et lit les tailles dans le RÉPERTOIRE CENTRAL (fiables même
    quand l'en-tête local les laisse à zéro). Pas de zip64 : inutile sous 4 Go. */
export function extraireDuZip(zip, nom) {
	const buf = Buffer.from(zip.buffer, zip.byteOffset, zip.byteLength);
	let fin = -1;
	for (let i = buf.length - 22; i >= Math.max(0, buf.length - 22 - 0xffff); i--) {
		if (buf.readUInt32LE(i) === 0x06054b50) {
			fin = i;
			break;
		}
	}
	if (fin < 0) throw new Error('Archive zip illisible : fin du répertoire central introuvable.');
	const nbEntrees = buf.readUInt16LE(fin + 10);
	let p = buf.readUInt32LE(fin + 16);
	for (let k = 0; k < nbEntrees; k++) {
		if (buf.readUInt32LE(p) !== 0x02014b50)
			throw new Error('Archive zip illisible : répertoire central corrompu.');
		const methode = buf.readUInt16LE(p + 10);
		const tailleCompressee = buf.readUInt32LE(p + 20);
		const lgNom = buf.readUInt16LE(p + 28);
		const lgExtra = buf.readUInt16LE(p + 30);
		const lgCommentaire = buf.readUInt16LE(p + 32);
		const offsetLocal = buf.readUInt32LE(p + 42);
		const nomEntree = buf.toString('utf8', p + 46, p + 46 + lgNom);
		if (nomEntree === nom || nomEntree.endsWith('/' + nom)) {
			if (buf.readUInt32LE(offsetLocal) !== 0x04034b50)
				throw new Error('Archive zip illisible : en-tête local corrompu.');
			const debut =
				offsetLocal + 30 + buf.readUInt16LE(offsetLocal + 26) + buf.readUInt16LE(offsetLocal + 28);
			const donnees = buf.subarray(debut, debut + tailleCompressee);
			if (methode === 0) return Buffer.from(donnees);
			if (methode === 8) return inflateRawSync(donnees);
			throw new Error(`Archive zip : méthode de compression ${methode} non gérée.`);
		}
		p += 46 + lgNom + lgExtra + lgCommentaire;
	}
	throw new Error(`Archive zip : « ${nom} » introuvable.`);
}

/** Texte du lexique : archive lue dans `dossierCache` si elle y est, téléchargée sinon,
    TOUJOURS vérifiée par empreinte avant usage. N'écrit dans le cache qu'une archive vérifiée. */
export async function chargerLexique(dossierCache) {
	const chemin = join(dossierCache, GRAMMALECTE.url.split('/').pop());
	let octets;
	const enCache = existsSync(chemin);
	if (enCache) {
		octets = readFileSync(chemin);
	} else {
		const reponse = await fetch(GRAMMALECTE.url);
		if (!reponse.ok)
			throw new Error(
				`Téléchargement du lexique impossible (${reponse.status}) : ${GRAMMALECTE.url}`,
			);
		octets = new Uint8Array(await reponse.arrayBuffer());
	}
	verifierEmpreinte(octets, GRAMMALECTE.sha256);
	if (!enCache) {
		mkdirSync(dossierCache, { recursive: true });
		writeFileSync(chemin, octets);
	}
	return extraireDuZip(octets, GRAMMALECTE.fichier).toString('utf8');
}

/** Lignes de données du lexique : seules celles dont la 1re colonne est un nombre et qui
    portent les 20 colonnes (l'en-tête, les commentaires et la ligne de titres sont ignorés).
    Colonnes gardées : Flexion (3e), Lemme (4e), Étiquettes (5e), Sous-dictionnaire (11e),
    Indice de fréquence (20e, 0-9). */
export function* lireLignes(texte) {
	for (const brute of texte.split('\n')) {
		const c = brute.replace(/\r$/, '').split('\t');
		if (c.length < 20 || !/^\d+$/.test(c[0])) continue;
		yield {
			flexion: c[2].normalize('NFC'),
			lemme: c[3].normalize('NFC'),
			etiquettes: c[4],
			sousDico: c[10],
			indice: Number(c[19]) || 0,
		};
	}
}
