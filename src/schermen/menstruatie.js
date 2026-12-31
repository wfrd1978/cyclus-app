// Een dag menstruatie aan- of uitzetten, vanaf Vandaag en vanuit de kalender.
import { zetMenstruatie, zetWaarde } from '../gegevens.js';
import { staat, wijzig } from '../scherm.js';

// Uitzetten haalt ook de sterkte weg. Was het een vergissing, dan komt die bij het terugzetten weer mee.
let vorige = null;

export function wisselMenstruatie(dag, aan) {
  const g = staat.gegevens;
  let nieuw = zetMenstruatie(g, dag, aan, staat.nu);
  if (!aan) vorige = { dag, sterkte: g.dagen[dag]?.bloedverlies };
  else if (vorige?.dag === dag && !nieuw.dagen[dag]?.bloedverlies) nieuw = zetWaarde(nieuw, dag, 'bloedverlies', vorige.sterkte);
  wijzig(nieuw);
}
