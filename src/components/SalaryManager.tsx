import { useState } from 'react';
import { useApp } from '../context/AppContext';
import { MONTHS } from '../types';
import { calculateSalaireNet, formatTND } from '../utils/calculations';
import { X, Plus, Calculator, FileText, ChevronDown } from 'lucide-react';

export default function SalaryManager() {
  const { employees, salaries, selectedYear, addSalary, updateSalary, getEmployeeById } = useApp();
  const [selectedMonth, setSelectedMonth] = useState(1);
  const [showForm, setShowForm] = useState(false);
  const [selectedEmployeeId, setSelectedEmployeeId] = useState('');

  // Tous les champs sont en saisie manuelle
  const [brutInput, setBrutInput] = useState('');
  const [primesInput, setPrimesInput] = useState('0');
  const [cnssInput, setCnssInput] = useState('');
  const [irppInput, setIrppInput] = useState('');
  const [cssInput, setCssInput] = useState('');
  const [retenuesInput, setRetenuesInput] = useState('0');
  const [netInput, setNetInput] = useState('');

  const [editingId, setEditingId] = useState<string | null>(null);
  const [expandedEmployee, setExpandedEmployee] = useState<string | null>(null);

  const activeEmployees = employees.filter(e => e.statut === 'actif');
  const monthSalaries = salaries.filter(s => s.year === selectedYear && s.month === selectedMonth);

  // Bouton optionnel : calcul automatique pour aider l'utilisateur
  const handleAutoCalculate = () => {
    const brut = parseFloat(brutInput) || 0;
    const primes = parseFloat(primesInput) || 0;
    const retenues = parseFloat(retenuesInput) || 0;
    const calc = calculateSalaireNet(brut, primes, retenues);
    setCnssInput(calc.cnss.toFixed(3));
    setIrppInput(calc.irpp.toFixed(3));
    setCssInput(calc.css.toFixed(3));
    setNetInput(calc.salaireNet.toFixed(3));
  };

  const handleSave = () => {
    if (!selectedEmployeeId || !brutInput) {
      alert('Veuillez sélectionner un employé et saisir le salaire brut.');
      return;
    }

    const record = {
      id: editingId || Math.random().toString(36).substr(2, 9),
      employeeId: selectedEmployeeId,
      year: selectedYear,
      month: selectedMonth,
      salaireBrut: parseFloat(brutInput) || 0,
      primes: parseFloat(primesInput) || 0,
      cnss: parseFloat(cnssInput) || 0,
      irpp: parseFloat(irppInput) || 0,
      css: parseFloat(cssInput) || 0,
      retenues: parseFloat(retenuesInput) || 0,
      salaireNet: parseFloat(netInput) || 0,
    };

    if (editingId) {
      updateSalary(record);
    } else {
      addSalary(record);
    }
    resetForm();
  };

  const resetForm = () => {
    setShowForm(false);
    setEditingId(null);
    setSelectedEmployeeId('');
    setBrutInput('');
    setPrimesInput('0');
    setCnssInput('');
    setIrppInput('');
    setCssInput('');
    setRetenuesInput('0');
    setNetInput('');
  };

  const openEdit = (sal: typeof salaries[0]) => {
    setEditingId(sal.id);
    setSelectedEmployeeId(sal.employeeId);
    setBrutInput(String(sal.salaireBrut));
    setPrimesInput(String(sal.primes || 0));
    setCnssInput(String(sal.cnss));
    setIrppInput(String(sal.irpp));
    setCssInput(String(sal.css));
    setRetenuesInput(String(sal.retenues || 0));
    setNetInput(String(sal.salaireNet));
    setShowForm(true);
  };

  const openAddForMonth = () => {
    resetForm();
    setShowForm(true);
  };

  const totalBrut = monthSalaries.reduce((s, r) => s + r.salaireBrut + (r.primes || 0), 0);
  const totalNet = monthSalaries.reduce((s, r) => s + r.salaireNet, 0);
  const totalCNSS = monthSalaries.reduce((s, r) => s + r.cnss, 0);
  const totalIRPP = monthSalaries.reduce((s, r) => s + r.irpp, 0);

  const getEmployeeSalaries = (empId: string) =>
    salaries.filter(s => s.employeeId === empId && s.year === selectedYear).sort((a, b) => a.month - b.month);

  return (
    <div className="space-y-6">
      {/* Month Selector */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-4">
        <div className="flex flex-wrap gap-2">
          {MONTHS.map((m, i) => (
            <button key={m} onClick={() => setSelectedMonth(i + 1)}
              className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${
                selectedMonth === i + 1
                  ? 'bg-blue-600 text-white shadow-md shadow-blue-200'
                  : 'bg-gray-50 text-gray-600 hover:bg-gray-100'
              }`}>
              {m}
            </button>
          ))}
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-gradient-to-br from-blue-500 to-blue-600 rounded-xl p-4 text-white">
          <p className="text-blue-100 text-xs font-medium">Total Brut</p>
          <p className="text-xl font-bold mt-1">{formatTND(totalBrut)}</p>
        </div>
        <div className="bg-gradient-to-br from-green-500 to-green-600 rounded-xl p-4 text-white">
          <p className="text-green-100 text-xs font-medium">Total Net</p>
          <p className="text-xl font-bold mt-1">{formatTND(totalNet)}</p>
        </div>
        <div className="bg-gradient-to-br from-orange-500 to-orange-600 rounded-xl p-4 text-white">
          <p className="text-orange-100 text-xs font-medium">Total CNSS</p>
          <p className="text-xl font-bold mt-1">{formatTND(totalCNSS)}</p>
        </div>
        <div className="bg-gradient-to-br from-purple-500 to-purple-600 rounded-xl p-4 text-white">
          <p className="text-purple-100 text-xs font-medium">Total IRPP</p>
          <p className="text-xl font-bold mt-1">{formatTND(totalIRPP)}</p>
        </div>
      </div>

      {/* Action Bar */}
      <div className="flex items-center justify-between">
        <h3 className="text-lg font-bold text-gray-900">
          Bulletins de paie - {MONTHS[selectedMonth - 1]} {selectedYear}
          <span className="text-sm font-normal text-gray-400 ml-2">({monthSalaries.length} bulletins)</span>
        </h3>
        <button onClick={openAddForMonth}
          className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg text-sm font-medium flex items-center gap-2 transition-colors">
          <Plus className="w-4 h-4" /> Nouveau bulletin
        </button>
      </div>

      {/* Salary Table */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 border-b border-gray-100">
              <tr>
                <th className="text-left px-4 py-3 font-semibold text-gray-600">Employé</th>
                <th className="text-right px-4 py-3 font-semibold text-gray-600">Brut</th>
                <th className="text-right px-4 py-3 font-semibold text-gray-600">Primes</th>
                <th className="text-right px-4 py-3 font-semibold text-gray-600">CNSS</th>
                <th className="text-right px-4 py-3 font-semibold text-gray-600">IRPP</th>
                <th className="text-right px-4 py-3 font-semibold text-gray-600">CSS</th>
                <th className="text-right px-4 py-3 font-semibold text-gray-600">Retenues</th>
                <th className="text-right px-4 py-3 font-semibold text-gray-900">Net</th>
                <th className="text-center px-4 py-3 font-semibold text-gray-600">Détails</th>
              </tr>
            </thead>
            <tbody>
              {monthSalaries.map(sal => {
                const emp = getEmployeeById(sal.employeeId);
                if (!emp) return null;
                const isExpanded = expandedEmployee === sal.id;
                return (
                  <>
                    <tr key={sal.id} className="border-b border-gray-50 hover:bg-gray-50/50 transition-colors">
                      <td className="px-4 py-3">
                        <div className="font-medium text-gray-900">{emp.firstName} {emp.lastName}</div>
                        <div className="text-xs text-gray-400">{emp.poste}</div>
                      </td>
                      <td className="px-4 py-3 text-right text-gray-700">{formatTND(sal.salaireBrut + (sal.primes || 0))}</td>
                      <td className="px-4 py-3 text-right text-gray-500">{sal.primes > 0 ? formatTND(sal.primes) : '-'}</td>
                      <td className="px-4 py-3 text-right text-orange-600">{formatTND(sal.cnss)}</td>
                      <td className="px-4 py-3 text-right text-purple-600">{formatTND(sal.irpp)}</td>
                      <td className="px-4 py-3 text-right text-yellow-600">{formatTND(sal.css)}</td>
                      <td className="px-4 py-3 text-right text-red-500">{sal.retenues > 0 ? formatTND(sal.retenues) : '-'}</td>
                      <td className="px-4 py-3 text-right font-bold text-green-700">{formatTND(sal.salaireNet)}</td>
                      <td className="px-4 py-3 text-center">
                        <button onClick={() => setExpandedEmployee(isExpanded ? null : sal.id)}
                          className="p-1 hover:bg-gray-100 rounded-lg transition-colors inline-flex items-center gap-1 text-xs text-gray-500">
                          <ChevronDown className={`w-4 h-4 transition-transform ${isExpanded ? 'rotate-180' : ''}`} />
                        </button>
                      </td>
                    </tr>
                    {isExpanded && (
                      <tr key={`${sal.id}-detail`} className="bg-blue-50/30">
                        <td colSpan={9} className="px-4 py-3">
                          <div className="flex items-center justify-between">
                            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-xs">
                              <div><span className="text-gray-500">Matricule:</span> <span className="font-medium">{emp.matricule}</span></div>
                              <div><span className="text-gray-500">CIN:</span> <span className="font-medium">{emp.cin}</span></div>
                              <div><span className="text-gray-500">Département:</span> <span className="font-medium">{emp.departement}</span></div>
                              <div><span className="text-gray-500">Date embauche:</span> <span className="font-medium">{emp.dateEmbauche}</span></div>
                            </div>
                            <button onClick={() => openEdit(sal)}
                              className="text-blue-600 hover:bg-blue-100 px-3 py-1 rounded-lg text-xs font-medium transition-colors">
                              Modifier
                            </button>
                          </div>
                        </td>
                      </tr>
                    )}
                  </>
                );
              })}
              {monthSalaries.length === 0 && (
                <tr><td colSpan={9} className="text-center py-8 text-gray-400">
                  Aucun bulletin de paie pour {MONTHS[selectedMonth - 1]} {selectedYear}
                </td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Annual Summary per Employee */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
        <h3 className="text-lg font-bold text-gray-900 mb-4 flex items-center gap-2">
          <FileText className="w-5 h-5 text-blue-600" />
          Résumé annuel par employé - {selectedYear}
        </h3>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 border-b border-gray-100">
              <tr>
                <th className="text-left px-4 py-2 font-semibold text-gray-600">Employé</th>
                {MONTHS.map(m => (
                  <th key={m} className="text-right px-2 py-2 font-semibold text-gray-600 text-xs">{m.substring(0, 3)}</th>
                ))}
                <th className="text-right px-4 py-2 font-bold text-gray-900">Total Annuel</th>
              </tr>
            </thead>
            <tbody>
              {activeEmployees.map(emp => {
                const empSals = getEmployeeSalaries(emp.id);
                const annualTotal = empSals.reduce((s, r) => s + r.salaireNet, 0);
                return (
                  <tr key={emp.id} className="border-b border-gray-50 hover:bg-gray-50/50">
                    <td className="px-4 py-2 font-medium text-gray-900 whitespace-nowrap">{emp.firstName} {emp.lastName}</td>
                    {MONTHS.map((_, i) => {
                      const sal = empSals.find(s => s.month === i + 1);
                      return (
                        <td key={i} className="text-right px-2 py-2 text-xs text-gray-600">
                          {sal ? sal.salaireNet.toFixed(0) : '-'}
                        </td>
                      );
                    })}
                    <td className="text-right px-4 py-2 font-bold text-blue-700">{annualTotal.toFixed(0)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal Form */}
      {showForm && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between p-6 border-b border-gray-100 sticky top-0 bg-white z-10">
              <h3 className="text-lg font-bold text-gray-900">
                {editingId ? 'Modifier le bulletin' : 'Nouveau bulletin de paie'}
              </h3>
              <button onClick={resetForm} className="p-2 hover:bg-gray-100 rounded-lg transition-colors">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 space-y-4">
              {/* Info banner */}
              <div className="bg-blue-50 border border-blue-100 rounded-lg p-3 text-xs text-blue-800">
                💡 <strong>Saisie manuelle :</strong> Tous les montants (Brut, CNSS, IRPP, CSS, Net) doivent être saisis manuellement.
                Vous pouvez utiliser le bouton <strong>"Calcul auto"</strong> pour obtenir une suggestion basée sur le barème tunisien standard.
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Employé *</label>
                <select value={selectedEmployeeId} onChange={e => setSelectedEmployeeId(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500">
                  <option value="">-- Sélectionner un employé --</option>
                  {employees.map(e => (
                    <option key={e.id} value={e.id}>{e.firstName} {e.lastName} ({e.matricule})</option>
                  ))}
                </select>
              </div>

              {/* Section Salaire de base */}
              <div className="bg-gray-50 rounded-xl p-4 space-y-3">
                <h4 className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Salaire & Primes</h4>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Salaire Brut (TND) *</label>
                    <input type="number" step="0.001" value={brutInput} onChange={e => setBrutInput(e.target.value)}
                      placeholder="0.000"
                      className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Primes (TND)</label>
                    <input type="number" step="0.001" value={primesInput} onChange={e => setPrimesInput(e.target.value)}
                      placeholder="0.000"
                      className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
                  </div>
                </div>
              </div>

              {/* Section Retenues - Saisie manuelle */}
              <div className="bg-orange-50/50 rounded-xl p-4 space-y-3 border border-orange-100">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-semibold text-orange-700 uppercase tracking-wide">Retenues sociales & fiscales (saisie manuelle)</h4>
                  <button type="button" onClick={handleAutoCalculate}
                    className="text-xs bg-white hover:bg-orange-100 text-orange-700 border border-orange-200 px-3 py-1 rounded-lg font-medium flex items-center gap-1 transition-colors">
                    <Calculator className="w-3 h-3" /> Calcul auto (suggestion)
                  </button>
                </div>
                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">CNSS (TND) *</label>
                    <input type="number" step="0.001" value={cnssInput} onChange={e => setCnssInput(e.target.value)}
                      placeholder="0.000"
                      className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-orange-500" />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">IRPP (TND) *</label>
                    <input type="number" step="0.001" value={irppInput} onChange={e => setIrppInput(e.target.value)}
                      placeholder="0.000"
                      className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-purple-500" />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">CSS (TND) *</label>
                    <input type="number" step="0.001" value={cssInput} onChange={e => setCssInput(e.target.value)}
                      placeholder="0.000"
                      className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-yellow-500" />
                  </div>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Autres retenues (TND)</label>
                  <input type="number" step="0.001" value={retenuesInput} onChange={e => setRetenuesInput(e.target.value)}
                    placeholder="0.000"
                    className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-red-500" />
                </div>
              </div>

              {/* Section Net - Saisie manuelle */}
              <div className="bg-green-50 rounded-xl p-4 space-y-3 border border-green-100">
                <h4 className="text-xs font-semibold text-green-700 uppercase tracking-wide">Salaire Net (saisie manuelle)</h4>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Salaire Net à payer (TND) *</label>
                  <input type="number" step="0.001" value={netInput} onChange={e => setNetInput(e.target.value)}
                    placeholder="0.000"
                    className="w-full px-3 py-3 border-2 border-green-300 rounded-lg text-lg font-bold text-green-700 focus:outline-none focus:ring-2 focus:ring-green-500" />
                </div>
              </div>
            </div>
            <div className="flex justify-end gap-3 p-6 border-t border-gray-100 sticky bottom-0 bg-white">
              <button onClick={resetForm}
                className="px-4 py-2 border border-gray-200 rounded-lg text-sm font-medium text-gray-700 hover:bg-gray-50 transition-colors">
                Annuler
              </button>
              <button onClick={handleSave}
                className="px-6 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm font-medium transition-colors">
                {editingId ? 'Modifier' : 'Enregistrer'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
