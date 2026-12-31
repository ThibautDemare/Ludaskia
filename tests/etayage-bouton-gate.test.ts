import { describe, it, expect } from 'vitest';
import { existsSync, readFileSync, readdirSync } from 'node:fs';

/* ============================================================
   Gate STATIQUE du bouton d'étayage persistant (#760).

   Le bouton « méthode » (`.etayage-btn`) est monté UNE fois, par `demarrerRunner` →
   `brancherEtayageEcran`, dans `#sheets .sprint-stage`. Or chaque runner `lecon-*.ts`
   réécrit `sheets().innerHTML` à chaque question : le bouton disparaît dès la question 2,
   sans que rien ne casse (les exercices marchent, la CI est verte). L'enfant qui bute à la
   question 3 n'a plus son aide, et personne ne le voit avant l'usage.

   Correctif retenu : chaque runner rappelle `remonterEtayage(famille?)`
   (src/ui/lecon-runner-shared.ts) à la fin de son rendu de question ; le runner de
   problèmes lui passe la famille du problème affiché (#760 : la méthode des pièces n'est
   pas celle des boîtes).

   Ce test lit les fichiers de `src/ui` comme du TEXTE, sur le modèle de
   tests/erreurs-journal-gate.test.ts : tout module qui APPELLE `demarrerRunner(` doit
   aussi appeler `remonterEtayage(`, hors commentaires. Toute exception s'écrit ICI avec
   sa raison.

   CE QU'IL NE PROUVE PAS : que l'appel est fait au bon endroit (à CHAQUE question, après
   la réécriture de `#sheets`, et pas une seule fois au démarrage), ni que le bouton
   remonté ouvre le bon contenu. C'est le geste réel qui le montre : une spec e2e qui
   passe à la question 2 et y trouve encore `.etayage-btn`.
   ============================================================ */

const DIR = 'src/ui';
const lire = (fichier: string): string => readFileSync(`${DIR}/${fichier}`, 'utf8');

/** Le source sans ses commentaires : un appel qu'un commentaire suffirait à simuler ne
 *  garderait rien. (`://` épargné : une URL n'est pas un commentaire.) */
const sansCommentaires = (source: string): string =>
	source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1');

/** Le module APPELLE `demarrerRunner` (sa définition, `function demarrerRunner(`, ne
 *  compte pas : le module qui le définit n'est pas un runner). */
const appelleDemarrerRunner = (source: string): boolean =>
	/(^|[^\w.])demarrerRunner\s*\(/m.test(
		sansCommentaires(source).replace(/\bfunction\s+demarrerRunner\s*\(/g, ''),
	);

/** Le module appelle `remonterEtayage` (définition exclue, comme ci-dessus). */
const appelleRemonterEtayage = (source: string): boolean =>
	/(^|[^\w.])remonterEtayage\s*\(/m.test(
		sansCommentaires(source).replace(/\bfunction\s+remonterEtayage\s*\(/g, ''),
	);

/* Runners qui démarrent par `demarrerRunner` sans remonter le bouton, avec leur raison.
   Aucune prévue : un runner qui réécrit `#sheets` perd le bouton comme les autres. Une
   entrée ici est une dette relue, pas un oubli (vérifiée plus bas). */
const EXCEPTIONS: Record<string, string> = {};

/* Périmètre : TOUT `src/ui`, pas seulement `lecon-*.ts`. Un runner nommé hors convention
   qui démarrerait par `demarrerRunner` perdrait le bouton de la même façon. */
const MODULES = readdirSync(DIR).filter((f) => f.endsWith('.ts'));
const RUNNERS = MODULES.filter((f) => appelleDemarrerRunner(lire(f)));
const A_VERIFIER = RUNNERS.filter((f) => !(f in EXCEPTIONS));

describe('Gate du bouton d’étayage persistant (#760)', () => {
	it('trouve bien des runners à vérifier (garde contre un it.each vide qui passerait à vide)', () => {
		expect(RUNNERS.length).toBeGreaterThan(5);
		expect(RUNNERS, 'le module qui DÉFINIT demarrerRunner n’est pas un runner').not.toContain(
			'lecon-runner-shared.ts',
		);
	});

	it.each(A_VERIFIER)('%s remonte le bouton d’étayage (remonterEtayage)', (fichier) => {
		expect(
			appelleRemonterEtayage(lire(fichier)),
			`${fichier} démarre par demarrerRunner mais n'appelle pas remonterEtayage.\n` +
				`Le bouton d'étayage, monté une fois au démarrage dans #sheets .sprint-stage, disparaît ` +
				`dès que le runner réécrit #sheets pour la question suivante : l'enfant perd son aide.\n` +
				`À faire : appeler remonterEtayage() (src/ui/lecon-runner-shared.ts) à la FIN du rendu de ` +
				`chaque question, en lui passant la famille d'étayage de la question si elle en a une.\n` +
				`Si ce runner ne réécrit vraiment jamais #sheets, l'ajouter à EXCEPTIONS avec sa raison.`,
		).toBe(true);
	});

	it('le runner de problèmes passe la famille du problème affiché', () => {
		const src = sansCommentaires(lire('lecon-probleme.ts'));
		const appels = [...src.matchAll(/(^|[^\w.])remonterEtayage\s*\(\s*([^)]*)\)/gm)].map((m) =>
			m[2].trim(),
		);
		expect(
			appels.length > 0 && appels.every((arg) => arg !== ''),
			`lecon-probleme.ts doit appeler remonterEtayage(<famille du problème affiché>) : ` +
				`sans argument, le bouton rouvre l'étayage général, et un enfant sur un problème de ` +
				`pièces lit la méthode des associations. Appels trouvés : ${JSON.stringify(appels)}`,
		).toBe(true);
	});

	it('remonterEtayage est exporté par lecon-runner-shared.ts', () => {
		expect(
			/export\s+function\s+remonterEtayage\s*\(/.test(
				sansCommentaires(lire('lecon-runner-shared.ts')),
			),
			'remonterEtayage(famille?: string): void doit être exporté par src/ui/lecon-runner-shared.ts, ' +
				'à côté de demarrerRunner qui monte le bouton la première fois.',
		).toBe(true);
	});

	it('chaque exception reste justifiée : le fichier existe, démarre par demarrerRunner, et ne remonte toujours pas le bouton', () => {
		for (const [fichier, raison] of Object.entries(EXCEPTIONS)) {
			expect(
				existsSync(`${DIR}/${fichier}`),
				`${fichier} (exception : ${raison}) n'existe plus`,
			).toBe(true);
			const source = lire(fichier);
			expect(
				appelleDemarrerRunner(source),
				`${fichier} ne démarre plus par demarrerRunner : retirer son exception.`,
			).toBe(true);
			expect(
				appelleRemonterEtayage(source),
				`${fichier} remonte maintenant le bouton, alors qu'il est exempté au motif : « ${raison} ». ` +
					`Retirer son entrée d'EXCEPTIONS, sinon elle masquerait sa prochaine régression.`,
			).toBe(false);
		}
	});

	it('témoins : la règle voit un runner fautif, et laisse passer un runner conforme', () => {
		// Modules FICTIFS écrits d'après le contrat, pas d'après un runner existant.
		const conforme = [
			"import { demarrerRunner, remonterEtayage } from './lecon-runner-shared';",
			'function renderQuestion(): void {',
			'	sheets().innerHTML = html`<div class="sprint-stage">…</div>`;',
			'	remonterEtayage(q.familleEtayage);',
			'}',
			'export function runLeconExemple(lesson: LessonDef): void {',
			'	demarrerRunner({ runner: "exemple", lesson, render: renderQuestion });',
			'}',
		].join('\n');
		expect(appelleDemarrerRunner(conforme)).toBe(true);
		expect(appelleRemonterEtayage(conforme), 'le module conforme doit passer').toBe(true);

		const sansAppel = conforme.replace('\tremonterEtayage(q.familleEtayage);\n', '');
		expect(appelleDemarrerRunner(sansAppel)).toBe(true);
		expect(appelleRemonterEtayage(sansAppel), 'runner sans remonterEtayage').toBe(false);

		const importSeul = sansAppel; // l'import nomme remonterEtayage, sans parenthèse d'appel
		expect(appelleRemonterEtayage(importSeul), 'un import ne vaut pas un appel').toBe(false);

		const enCommentaire = sansAppel.replace(
			'function renderQuestion',
			'// TODO remonterEtayage(famille) ici\n/* remonterEtayage() */\nfunction renderQuestion',
		);
		expect(appelleRemonterEtayage(enCommentaire), 'un commentaire ne vaut pas un appel').toBe(
			false,
		);

		const definitionSeule = 'export function demarrerRunner(o: Opts): void {\n\to.render();\n}';
		expect(appelleDemarrerRunner(definitionSeule), 'la définition n’est pas un appel').toBe(false);

		const methodeHomonyme = 'autre.demarrerRunner({});';
		expect(appelleDemarrerRunner(methodeHomonyme), 'une méthode homonyme n’est pas l’appel').toBe(
			false,
		);
	});
});
