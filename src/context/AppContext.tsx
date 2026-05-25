import { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { Employee, SalaryRecord } from '../types';
import { sampleEmployees, generateSampleSalaries } from '../utils/sampleData';

// IDs des anciens employés de démo à détecter et remplacer automatiquement
const OLD_DEMO_MATRICULES = new Set([
  'DCS001','DCS002','DCS003','DCS004','DCS005','DCS006',
  'DCS007','DCS008','DCS009','DCS010','DCS011','DCS012',
]);
const OLD_DEMO_FIRSTNAMES = new Set([
  'Amira','Karim','Sarra','Mohamed','Fatma','Youssef',
  'Nadia','Ahmed','Leila','Rami','Ines','Slim',
]);

// Détecte si le localStorage contient les anciennes données de démo fictives
function isOldDemoData(employees: Employee[]): boolean {
  if (employees.length === 0) return false;
  // Si TOUS les employés ont des matricules DCS001-DCS012 ET des prénoms de démo → c'est l'ancien démo
  const allDemo = employees.every(
    e => OLD_DEMO_MATRICULES.has(e.matricule) && OLD_DEMO_FIRSTNAMES.has(e.firstName)
  );
  return allDemo;
}

function loadEmployees(): Employee[] {
  try {
    const saved = localStorage.getItem('dcs_employees');
    if (saved) {
      const parsed: Employee[] = JSON.parse(saved);
      // Si ce sont les anciennes données de démo, les remplacer par les vraies données DCS
      if (isOldDemoData(parsed)) {
        console.info('Ancien jeu de données de démo détecté → remplacement par les données DCS réelles.');
        return sampleEmployees;
      }
      return parsed;
    }
  } catch (_) { /* ignore */ }
  return sampleEmployees;
}

// Version des données intégrées — incrémenter à chaque nouvelle saisie de bulletins
const DATA_VERSION = '2026-apr-v1';

function loadSalaries(employees: Employee[]): SalaryRecord[] {
  try {
    const savedVersion = localStorage.getItem('dcs_data_version');
    const saved = localStorage.getItem('dcs_salaries');

    if (saved) {
      const parsed: SalaryRecord[] = JSON.parse(saved);
      const validIds = new Set(employees.map(e => e.id));
      const cleaned = parsed.filter(s => validIds.has(s.employeeId));

      // Si la version a changé ET que les bulletins intégrés sont plus nombreux
      // que ceux du localStorage → fusionner en gardant les saisies manuelles
      if (savedVersion !== DATA_VERSION) {
        const builtIn = generateSampleSalaries(employees);
        const existingIds = new Set(cleaned.map(s => s.id));
        // Ajouter seulement les bulletins intégrés qui n'existent pas encore
        const toAdd = builtIn.filter(s => !existingIds.has(s.id));
        const merged = [...cleaned, ...toAdd];
        localStorage.setItem('dcs_data_version', DATA_VERSION);
        return merged;
      }

      return cleaned;
    }
  } catch (_) { /* ignore */ }

  localStorage.setItem('dcs_data_version', DATA_VERSION);
  return generateSampleSalaries(employees);
}

interface AppContextType {
  employees: Employee[];
  salaries: SalaryRecord[];
  selectedYear: number;
  setSelectedYear: (year: number) => void;
  addEmployee: (emp: Employee) => void;
  updateEmployee: (emp: Employee) => void;
  deleteEmployee: (id: string) => void;
  addSalary: (sal: SalaryRecord) => void;
  updateSalary: (sal: SalaryRecord) => void;
  deleteSalary: (id: string) => void;
  getEmployeeById: (id: string) => Employee | undefined;
  getSalariesForMonth: (year: number, month: number) => SalaryRecord[];
  getSalariesForEmployee: (employeeId: string, year: number) => SalaryRecord[];
  availableYears: number[];
}

const AppContext = createContext<AppContextType | undefined>(undefined);

export function AppProvider({ children }: { children: ReactNode }) {
  const [employees, setEmployees] = useState<Employee[]>(() => {
    const loaded = loadEmployees();
    return loaded;
  });

  const [salaries, setSalaries] = useState<SalaryRecord[]>(() => {
    const loadedEmps = loadEmployees();
    return loadSalaries(loadedEmps);
  });

  // Année sélectionnée par défaut = année courante
  const [selectedYear, setSelectedYear] = useState(() => new Date().getFullYear());

  // Persister automatiquement dans localStorage à chaque changement
  useEffect(() => {
    localStorage.setItem('dcs_employees', JSON.stringify(employees));
  }, [employees]);

  useEffect(() => {
    localStorage.setItem('dcs_salaries', JSON.stringify(salaries));
  }, [salaries]);

  const addEmployee    = (emp: Employee) => setEmployees(prev => [...prev, emp]);
  const updateEmployee = (emp: Employee) => setEmployees(prev => prev.map(e => e.id === emp.id ? emp : e));
  const deleteEmployee = (id: string) => {
    setEmployees(prev => prev.filter(e => e.id !== id));
    setSalaries(prev => prev.filter(s => s.employeeId !== id));
  };

  const addSalary    = (sal: SalaryRecord) => setSalaries(prev => [...prev, sal]);
  const updateSalary = (sal: SalaryRecord) => setSalaries(prev => prev.map(s => s.id === sal.id ? sal : s));
  const deleteSalary = (id: string) => setSalaries(prev => prev.filter(s => s.id !== id));

  const getEmployeeById       = (id: string) => employees.find(e => e.id === id);
  const getSalariesForMonth   = (year: number, month: number) => salaries.filter(s => s.year === year && s.month === month);
  const getSalariesForEmployee = (employeeId: string, year: number) => salaries.filter(s => s.employeeId === employeeId && s.year === year);

  // Liste des années : de la plus ancienne date d'embauche jusqu'à année courante + 2
  const currentYear    = new Date().getFullYear();
  const yearsFromSals  = salaries.map(s => s.year);
  const yearsFromHires = employees
    .map(e => new Date(e.dateEmbauche).getFullYear())
    .filter(y => !isNaN(y) && y > 1990);
  const minYear = Math.min(2020, ...yearsFromSals, ...yearsFromHires);
  const maxYear = Math.max(currentYear + 2, ...yearsFromSals);
  const availableYears: number[] = [];
  for (let y = maxYear; y >= minYear; y--) availableYears.push(y);

  return (
    <AppContext.Provider value={{
      employees, salaries, selectedYear, setSelectedYear,
      addEmployee, updateEmployee, deleteEmployee,
      addSalary, updateSalary, deleteSalary,
      getEmployeeById, getSalariesForMonth, getSalariesForEmployee,
      availableYears,
    }}>
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used within AppProvider');
  return ctx;
}
