// Calcul CNSS (part salariale) - 9.68%
export function calculateCNSS(salaireBrut: number): number {
  return Math.round(salaireBrut * 0.0968 * 1000) / 1000;
}

// Calcul CSS (Contribution Sociale de Solidarité) - 0.5%
export function calculateCSS(salaireBrut: number): number {
  return Math.round(salaireBrut * 0.005 * 1000) / 1000;
}

// Calcul IRPP (Impôt sur le Revenu des Personnes Physiques) - Barème tunisien annuel
export function calculateIRPP(salaireBrutMensuel: number): number {
  const salaireAnnuel = salaireBrutMensuel * 12;
  const cnssAnnuelle = calculateCNSS(salaireBrutMensuel) * 12;
  const revenuImposable = salaireAnnuel - cnssAnnuelle;

  let impot = 0;

  if (revenuImposable <= 5000) {
    impot = 0;
  } else if (revenuImposable <= 20000) {
    impot = (revenuImposable - 5000) * 0.26;
  } else if (revenuImposable <= 30000) {
    impot = (15000 * 0.26) + (revenuImposable - 20000) * 0.28;
  } else if (revenuImposable <= 50000) {
    impot = (15000 * 0.26) + (10000 * 0.28) + (revenuImposable - 30000) * 0.32;
  } else {
    impot = (15000 * 0.26) + (10000 * 0.28) + (20000 * 0.32) + (revenuImposable - 50000) * 0.35;
  }

  return Math.round((impot / 12) * 1000) / 1000;
}

// Calcul du salaire net
export function calculateSalaireNet(salaireBrut: number, primes: number = 0, retenues: number = 0): {
  cnss: number;
  irpp: number;
  css: number;
  salaireNet: number;
} {
  const brutTotal = salaireBrut + primes;
  const cnss = calculateCNSS(brutTotal);
  const css = calculateCSS(brutTotal);
  const irpp = calculateIRPP(brutTotal);
  const salaireNet = Math.round((brutTotal - cnss - irpp - css - retenues) * 1000) / 1000;

  return { cnss, irpp, css, salaireNet: Math.max(0, salaireNet) };
}

// Calcul du taux de turnover
export function calculateTurnover(
  entrees: number,
  sorties: number,
  effectifDebut: number
): number {
  if (effectifDebut === 0) return 0;
  return Math.round(((entrees + sorties) / (2 * effectifDebut)) * 10000) / 100;
}

// Calcul du taux de départ
export function calculateTauxDepart(sorties: number, effectifMoyen: number): number {
  if (effectifMoyen === 0) return 0;
  return Math.round((sorties / effectifMoyen) * 10000) / 100;
}

// Formater un montant en TND
export function formatTND(montant: number): string {
  return new Intl.NumberFormat('fr-TN', {
    style: 'decimal',
    minimumFractionDigits: 3,
    maximumFractionDigits: 3,
  }).format(montant) + ' TND';
}

// Formater un pourcentage
export function formatPercent(value: number): string {
  return value.toFixed(2) + '%';
}
