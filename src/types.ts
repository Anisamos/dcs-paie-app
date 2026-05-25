export interface Employee {
  id: string;
  matricule: string;
  firstName: string;
  lastName: string;
  cin: string;
  poste: string;
  departement: string;
  dateEmbauche: string;
  dateDepart: string | null;
  statut: 'actif' | 'inactif';
  salaireBase: number;
  email: string;
  telephone: string;
}

export interface SalaryRecord {
  id: string;
  employeeId: string;
  year: number;
  month: number;
  salaireBrut: number;
  cnss: number;
  irpp: number;
  css: number;
  salaireNet: number;
  primes: number;
  retenues: number;
  motifDepart?: string;
}

export interface MonthlyData {
  month: number;
  monthName: string;
  totalBrut: number;
  totalNet: number;
  totalCNSS: number;
  totalIRPP: number;
  totalCSS: number;
  actifs: number;
  entrees: number;
  sorties: number;
}

export type Page = 'dashboard' | 'employees' | 'salaries' | 'turnover' | 'reports' | 'settings';

export const MONTHS = [
  'Janvier', 'Février', 'Mars', 'Avril', 'Mai', 'Juin',
  'Juillet', 'Août', 'Septembre', 'Octobre', 'Novembre', 'Décembre'
];

export const DEPARTEMENTS = [
  'Direction', 'Administration', 'Artistique', 'Communication',
  'Projets', 'Technique', 'Finance', 'Ressources Humaines', 'Logistique'
];
