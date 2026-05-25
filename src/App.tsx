import { useState } from 'react';
import { AppProvider, useApp } from './context/AppContext';
import { Page } from './types';
import Dashboard from './components/Dashboard';
import EmployeeList from './components/EmployeeList';
import SalaryManager from './components/SalaryManager';
import TurnoverPage from './components/TurnoverPage';
import Reports from './components/Reports';
import Settings from './components/Settings';
import {
  LayoutDashboard, Users, Wallet, TrendingUp, FileText, ChevronDown,
  Building2, Calendar, RotateCcw, Settings as SettingsIcon, Download
} from 'lucide-react';

function AppContent() {
  const [currentPage, setCurrentPage] = useState<Page>('dashboard');
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const { selectedYear, setSelectedYear, availableYears, employees, salaries } = useApp();
  const [showYearMenu, setShowYearMenu] = useState(false);
  const [customYear, setCustomYear] = useState('');

  // Années qui ont effectivement des bulletins de paie
  const yearsWithData = new Set(salaries.map(s => s.year));
  const currentYear = new Date().getFullYear();

  const handleCustomYear = () => {
    const y = parseInt(customYear);
    if (y >= 1990 && y <= 2100) {
      setSelectedYear(y);
      setCustomYear('');
      setShowYearMenu(false);
    } else {
      alert('Veuillez saisir une année valide (entre 1990 et 2100)');
    }
  };

  const quickExport = () => {
    const backup = {
      version: '1.0',
      exportDate: new Date().toISOString(),
      organization: 'Danseurs Citoyens Sud (DCS)',
      employees,
      salaries,
    };
    const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const date = new Date().toISOString().split('T')[0];
    a.href = url;
    a.download = `DCS_Sauvegarde_${date}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const navItems: { key: Page; label: string; icon: typeof LayoutDashboard }[] = [
    { key: 'dashboard', label: 'Tableau de bord', icon: LayoutDashboard },
    { key: 'employees', label: 'Employés', icon: Users },
    { key: 'salaries', label: 'Salaires & Paie', icon: Wallet },
    { key: 'turnover', label: 'Turnover', icon: TrendingUp },
    { key: 'reports', label: 'Rapports', icon: FileText },
    { key: 'settings', label: 'Paramètres', icon: SettingsIcon },
  ];

  const resetData = () => {
    if (confirm('Réinitialiser toutes les données ? Cette action supprimera toutes les modifications.')) {
      localStorage.removeItem('dcs_employees');
      localStorage.removeItem('dcs_salaries');
      window.location.reload();
    }
  };

  const renderPage = () => {
    switch (currentPage) {
      case 'dashboard': return <Dashboard />;
      case 'employees': return <EmployeeList />;
      case 'salaries': return <SalaryManager />;
      case 'turnover': return <TurnoverPage />;
      case 'reports': return <Reports />;
      case 'settings': return <Settings />;
      default: return <Dashboard />;
    }
  };

  const pageTitle = navItems.find(n => n.key === currentPage)?.label || '';

  return (
    <div className="min-h-screen bg-gray-50 flex">
      {/* Sidebar */}
      <aside className={`${sidebarOpen ? 'w-64' : 'w-20'} bg-white border-r border-gray-100 flex flex-col transition-all duration-300 flex-shrink-0 print:hidden`}>
        {/* Logo */}
        <div className="p-4 border-b border-gray-100">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-gradient-to-br from-blue-600 to-indigo-600 rounded-xl flex items-center justify-center flex-shrink-0">
              <Building2 className="w-6 h-6 text-white" />
            </div>
            {sidebarOpen && (
              <div className="overflow-hidden">
                <h1 className="text-sm font-bold text-gray-900 leading-tight">DCS</h1>
                <p className="text-[10px] text-gray-400 leading-tight">Gestion RH & Paie</p>
              </div>
            )}
          </div>
        </div>

        {/* Navigation */}
        <nav className="flex-1 p-3 space-y-1">
          {navItems.map(({ key, label, icon: Icon }) => (
            <button
              key={key}
              onClick={() => setCurrentPage(key)}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all ${
                currentPage === key
                  ? 'bg-blue-50 text-blue-700 shadow-sm'
                  : 'text-gray-500 hover:bg-gray-50 hover:text-gray-700'
              }`}
              title={!sidebarOpen ? label : undefined}
            >
              <Icon className="w-5 h-5 flex-shrink-0" />
              {sidebarOpen && <span>{label}</span>}
            </button>
          ))}
        </nav>

        {/* Bottom */}
        <div className="p-3 border-t border-gray-100 space-y-2">
          <button onClick={resetData}
            className="w-full flex items-center gap-3 px-3 py-2 rounded-xl text-xs text-gray-400 hover:text-red-500 hover:bg-red-50 transition-colors"
            title="Réinitialiser les données">
            <RotateCcw className="w-4 h-4 flex-shrink-0" />
            {sidebarOpen && <span>Réinitialiser</span>}
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 flex flex-col min-w-0">
        {/* Top Bar */}
        <header className="bg-white border-b border-gray-100 px-6 py-4 flex items-center justify-between print:hidden">
          <div className="flex items-center gap-4">
            <button onClick={() => setSidebarOpen(!sidebarOpen)}
              className="p-2 hover:bg-gray-100 rounded-lg transition-colors">
              <ChevronDown className={`w-5 h-5 text-gray-400 transition-transform ${sidebarOpen ? 'rotate-90' : '-rotate-90'}`} />
            </button>
            <div>
              <h2 className="text-lg font-bold text-gray-900">{pageTitle}</h2>
              <p className="text-xs text-gray-400">Association Danseurs Citoyens Sud</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <button onClick={quickExport}
              title="Sauvegarde rapide (JSON)"
              className="flex items-center gap-2 bg-green-50 hover:bg-green-100 text-green-700 rounded-lg px-3 py-2 text-sm font-medium transition-colors">
              <Download className="w-4 h-4" />
              <span className="hidden sm:inline">Sauvegarder</span>
            </button>
            <div className="relative">
              <button onClick={() => setShowYearMenu(!showYearMenu)}
                className="flex items-center gap-2 bg-gray-50 hover:bg-gray-100 rounded-lg px-3 py-2 text-sm font-medium text-gray-700 transition-colors">
                <Calendar className="w-4 h-4 text-gray-400" />
                <span>Année {selectedYear}</span>
                {yearsWithData.has(selectedYear) && (
                  <span className="w-2 h-2 bg-green-500 rounded-full" title="Contient des données"></span>
                )}
                <ChevronDown className={`w-4 h-4 text-gray-400 transition-transform ${showYearMenu ? 'rotate-180' : ''}`} />
              </button>

              {showYearMenu && (
                <>
                  {/* Backdrop */}
                  <div className="fixed inset-0 z-40" onClick={() => setShowYearMenu(false)}></div>

                  {/* Dropdown */}
                  <div className="absolute right-0 mt-2 w-72 bg-white rounded-xl shadow-xl border border-gray-100 z-50 overflow-hidden">
                    <div className="p-3 border-b border-gray-100 bg-gray-50">
                      <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Sélectionner une année</p>
                      <div className="flex items-center gap-3 mt-2 text-[10px] text-gray-400">
                        <span className="flex items-center gap-1"><span className="w-2 h-2 bg-green-500 rounded-full"></span> Avec données</span>
                        <span className="flex items-center gap-1"><span className="w-2 h-2 bg-gray-300 rounded-full"></span> Vide</span>
                        <span className="flex items-center gap-1"><span className="w-2 h-2 bg-blue-500 rounded-full"></span> Actuelle</span>
                      </div>
                    </div>

                    {/* Liste des années - scrollable */}
                    <div className="max-h-72 overflow-y-auto p-2">
                      <div className="grid grid-cols-3 gap-1.5">
                        {availableYears.map(y => {
                          const hasData = yearsWithData.has(y);
                          const isCurrent = y === currentYear;
                          const isSelected = y === selectedYear;
                          return (
                            <button key={y} onClick={() => { setSelectedYear(y); setShowYearMenu(false); }}
                              className={`relative px-3 py-2 rounded-lg text-sm font-medium transition-all ${
                                isSelected
                                  ? 'bg-blue-600 text-white shadow-md'
                                  : hasData
                                    ? 'bg-green-50 text-green-700 hover:bg-green-100'
                                    : 'bg-gray-50 text-gray-500 hover:bg-gray-100'
                              }`}>
                              {y}
                              {isCurrent && !isSelected && (
                                <span className="absolute top-0.5 right-0.5 w-1.5 h-1.5 bg-blue-500 rounded-full"></span>
                              )}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Saisie manuelle */}
                    <div className="p-3 border-t border-gray-100 bg-gray-50">
                      <p className="text-xs font-semibold text-gray-500 mb-2">Aller à une année spécifique</p>
                      <div className="flex gap-2">
                        <input type="number" min="1990" max="2100" placeholder="Ex: 2030"
                          value={customYear}
                          onChange={e => setCustomYear(e.target.value)}
                          onKeyDown={e => e.key === 'Enter' && handleCustomYear()}
                          className="flex-1 px-2 py-1.5 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
                        <button onClick={handleCustomYear}
                          className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-medium transition-colors">
                          Aller
                        </button>
                      </div>
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>
        </header>

        {/* Page Content */}
        <div className="flex-1 p-6 overflow-auto">
          {renderPage()}
        </div>
      </main>
    </div>
  );
}

export default function App() {
  return (
    <AppProvider>
      <AppContent />
    </AppProvider>
  );
}
