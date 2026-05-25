import { useMemo, useState } from 'react';
import { useApp } from '../context/AppContext';
import { MONTHS } from '../types';
import { formatTND } from '../utils/calculations';
import { FileText, Download, Calendar, Users, Printer, Filter } from 'lucide-react';

export default function Reports() {
  const { employees, salaries, selectedYear, getEmployeeById } = useApp();
  const [reportType, setReportType] = useState<'annuel' | 'mensuel' | 'individuel' | 'charges'>('annuel');
  const [selectedMonth, setSelectedMonth] = useState(1);
  const [selectedEmployee, setSelectedEmployee] = useState('');

  const annualReport = useMemo(() => {
    const yearSalaries = salaries.filter(s => s.year === selectedYear);
    return employees.map(emp => {
      const empSals = yearSalaries.filter(s => s.employeeId === emp.id);
      return {
        employee: emp,
        totalBrut: empSals.reduce((s, r) => s + r.salaireBrut, 0),
        totalPrimes: empSals.reduce((s, r) => s + (r.primes || 0), 0),
        totalCNSS: empSals.reduce((s, r) => s + r.cnss, 0),
        totalIRPP: empSals.reduce((s, r) => s + r.irpp, 0),
        totalCSS: empSals.reduce((s, r) => s + r.css, 0),
        totalRetenues: empSals.reduce((s, r) => s + (r.retenues || 0), 0),
        totalNet: empSals.reduce((s, r) => s + r.salaireNet, 0),
        moisTravailles: empSals.length,
      };
    }).filter(r => r.moisTravailles > 0);
  }, [employees, salaries, selectedYear]);

  const monthlyReport = useMemo(() => {
    return salaries.filter(s => s.year === selectedYear && s.month === selectedMonth).map(s => ({
      ...s,
      employee: getEmployeeById(s.employeeId),
    }));
  }, [salaries, selectedYear, selectedMonth, getEmployeeById]);

  const chargesReport = useMemo(() => {
    const yearSalaries = salaries.filter(s => s.year === selectedYear);
    return MONTHS.map((name, i) => {
      const monthSals = yearSalaries.filter(s => s.month === i + 1);
      return {
        month: name,
        brut: monthSals.reduce((s, r) => s + r.salaireBrut + (r.primes || 0), 0),
        cnss: monthSals.reduce((s, r) => s + r.cnss, 0),
        irpp: monthSals.reduce((s, r) => s + r.irpp, 0),
        css: monthSals.reduce((s, r) => s + r.css, 0),
        net: monthSals.reduce((s, r) => s + r.salaireNet, 0),
        nbBulletins: monthSals.length,
      };
    });
  }, [salaries, selectedYear]);

  const individualReport = useMemo(() => {
    if (!selectedEmployee) return null;
    const emp = employees.find(e => e.id === selectedEmployee);
    if (!emp) return null;
    const empSals = salaries.filter(s => s.employeeId === selectedEmployee && s.year === selectedYear);
    return {
      employee: emp,
      salaries: empSals.sort((a, b) => a.month - b.month),
      totalBrut: empSals.reduce((s, r) => s + r.salaireBrut, 0),
      totalPrimes: empSals.reduce((s, r) => s + (r.primes || 0), 0),
      totalCNSS: empSals.reduce((s, r) => s + r.cnss, 0),
      totalIRPP: empSals.reduce((s, r) => s + r.irpp, 0),
      totalCSS: empSals.reduce((s, r) => s + r.css, 0),
      totalNet: empSals.reduce((s, r) => s + r.salaireNet, 0),
    };
  }, [selectedEmployee, employees, salaries, selectedYear]);

  const exportCSV = () => {
    let csv = '';
    const bom = '\uFEFF';

    if (reportType === 'annuel') {
      csv = 'Matricule,Nom,Prénom,Poste,Département,Statut,Mois travaillés,Total Brut,Total Primes,Total CNSS,Total IRPP,Total CSS,Total Retenues,Total Net\n';
      annualReport.forEach(r => {
        csv += `${r.employee.matricule},${r.employee.lastName},${r.employee.firstName},${r.employee.poste},${r.employee.departement},${r.employee.statut},${r.moisTravailles},${r.totalBrut.toFixed(3)},${r.totalPrimes.toFixed(3)},${r.totalCNSS.toFixed(3)},${r.totalIRPP.toFixed(3)},${r.totalCSS.toFixed(3)},${r.totalRetenues.toFixed(3)},${r.totalNet.toFixed(3)}\n`;
      });
    } else if (reportType === 'mensuel') {
      csv = `Mois,Matricule,Nom,Prénom,Brut,Primes,CNSS,IRPP,CSS,Retenues,Net\n`;
      monthlyReport.forEach(r => {
        csv += `${MONTHS[r.month - 1]},${r.employee?.matricule},${r.employee?.lastName},${r.employee?.firstName},${r.salaireBrut.toFixed(3)},${(r.primes || 0).toFixed(3)},${r.cnss.toFixed(3)},${r.irpp.toFixed(3)},${r.css.toFixed(3)},${(r.retenues || 0).toFixed(3)},${r.salaireNet.toFixed(3)}\n`;
      });
    } else if (reportType === 'charges') {
      csv = 'Mois,Brut Total,CNSS,IRPP,CSS,Net Total,Nb Bulletins\n';
      chargesReport.forEach(r => {
        csv += `${r.month},${r.brut.toFixed(3)},${r.cnss.toFixed(3)},${r.irpp.toFixed(3)},${r.css.toFixed(3)},${r.net.toFixed(3)},${r.nbBulletins}\n`;
      });
    } else if (reportType === 'individuel' && individualReport) {
      csv = `Fiche individuelle - ${individualReport.employee.firstName} ${individualReport.employee.lastName}\n`;
      csv += `Matricule,${individualReport.employee.matricule}\nPoste,${individualReport.employee.poste}\nDépartement,${individualReport.employee.departement}\n\n`;
      csv += 'Mois,Brut,Primes,CNSS,IRPP,CSS,Retenues,Net\n';
      individualReport.salaries.forEach(s => {
        csv += `${MONTHS[s.month - 1]},${s.salaireBrut.toFixed(3)},${(s.primes || 0).toFixed(3)},${s.cnss.toFixed(3)},${s.irpp.toFixed(3)},${s.css.toFixed(3)},${(s.retenues || 0).toFixed(3)},${s.salaireNet.toFixed(3)}\n`;
      });
      csv += `\nTOTAL,,,${individualReport.totalCNSS.toFixed(3)},${individualReport.totalIRPP.toFixed(3)},${individualReport.totalCSS.toFixed(3)},,${individualReport.totalNet.toFixed(3)}\n`;
    }

    const blob = new Blob([bom + csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `DCS_Rapport_${reportType}_${selectedYear}${reportType === 'mensuel' ? '_' + MONTHS[selectedMonth - 1] : ''}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const printReport = () => {
    window.print();
  };

  const totals = useMemo(() => {
    if (reportType === 'annuel') {
      return {
        brut: annualReport.reduce((s, r) => s + r.totalBrut + r.totalPrimes, 0),
        cnss: annualReport.reduce((s, r) => s + r.totalCNSS, 0),
        irpp: annualReport.reduce((s, r) => s + r.totalIRPP, 0),
        css: annualReport.reduce((s, r) => s + r.totalCSS, 0),
        net: annualReport.reduce((s, r) => s + r.totalNet, 0),
      };
    }
    return null;
  }, [annualReport, reportType]);

  return (
    <div className="space-y-6">
      {/* Report Type Selector */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-4">
        <div className="flex flex-wrap gap-3 items-center">
          <div className="flex items-center gap-2 text-sm font-medium text-gray-600">
            <Filter className="w-4 h-4" /> Type de rapport:
          </div>
          {[
            { key: 'annuel' as const, label: 'Annuel Global', icon: Calendar },
            { key: 'mensuel' as const, label: 'Mensuel', icon: Calendar },
            { key: 'charges' as const, label: 'Charges Sociales', icon: Users },
            { key: 'individuel' as const, label: 'Fiche Individuelle', icon: FileText },
          ].map(({ key, label, icon: Icon }) => (
            <button key={key} onClick={() => setReportType(key)}
              className={`px-4 py-2 rounded-lg text-sm font-medium flex items-center gap-2 transition-all ${
                reportType === key
                  ? 'bg-blue-600 text-white shadow-md shadow-blue-200'
                  : 'bg-gray-50 text-gray-600 hover:bg-gray-100'
              }`}>
              <Icon className="w-4 h-4" /> {label}
            </button>
          ))}

          <div className="flex-1" />

          {reportType === 'mensuel' && (
            <select value={selectedMonth} onChange={e => setSelectedMonth(Number(e.target.value))}
              className="px-3 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500">
              {MONTHS.map((m, i) => <option key={i} value={i + 1}>{m}</option>)}
            </select>
          )}

          {reportType === 'individuel' && (
            <select value={selectedEmployee} onChange={e => setSelectedEmployee(e.target.value)}
              className="px-3 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500">
              <option value="">-- Sélectionner un employé --</option>
              {employees.map(e => <option key={e.id} value={e.id}>{e.firstName} {e.lastName}</option>)}
            </select>
          )}

          <button onClick={exportCSV}
            className="bg-green-600 hover:bg-green-700 text-white px-4 py-2 rounded-lg text-sm font-medium flex items-center gap-2 transition-colors">
            <Download className="w-4 h-4" /> Exporter CSV
          </button>
          <button onClick={printReport}
            className="bg-gray-600 hover:bg-gray-700 text-white px-4 py-2 rounded-lg text-sm font-medium flex items-center gap-2 transition-colors">
            <Printer className="w-4 h-4" /> Imprimer
          </button>
        </div>
      </div>

      {/* Report Header */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6 print:shadow-none">
        <div className="text-center mb-6 border-b border-gray-200 pb-4">
          <h2 className="text-xl font-bold text-gray-900">Association Danseurs Citoyens Sud (DCS)</h2>
          <p className="text-sm text-gray-500 mt-1">
            Rapport {reportType === 'annuel' ? 'Annuel' : reportType === 'mensuel' ? `Mensuel - ${MONTHS[selectedMonth - 1]}` : reportType === 'charges' ? 'des Charges Sociales' : 'Fiche Individuelle'} - Année {selectedYear}
          </p>
          <p className="text-xs text-gray-400 mt-1">Généré le {new Date().toLocaleDateString('fr-FR')}</p>
        </div>

        {/* Annual Report */}
        {reportType === 'annuel' && (
          <>
            {totals && (
              <div className="grid grid-cols-5 gap-3 mb-6">
                <div className="bg-blue-50 rounded-lg p-3 text-center">
                  <p className="text-xs text-gray-500">Total Brut</p>
                  <p className="text-sm font-bold text-blue-700">{formatTND(totals.brut)}</p>
                </div>
                <div className="bg-orange-50 rounded-lg p-3 text-center">
                  <p className="text-xs text-gray-500">Total CNSS</p>
                  <p className="text-sm font-bold text-orange-700">{formatTND(totals.cnss)}</p>
                </div>
                <div className="bg-purple-50 rounded-lg p-3 text-center">
                  <p className="text-xs text-gray-500">Total IRPP</p>
                  <p className="text-sm font-bold text-purple-700">{formatTND(totals.irpp)}</p>
                </div>
                <div className="bg-pink-50 rounded-lg p-3 text-center">
                  <p className="text-xs text-gray-500">Total CSS</p>
                  <p className="text-sm font-bold text-pink-700">{formatTND(totals.css)}</p>
                </div>
                <div className="bg-green-50 rounded-lg p-3 text-center">
                  <p className="text-xs text-gray-500">Total Net</p>
                  <p className="text-sm font-bold text-green-700">{formatTND(totals.net)}</p>
                </div>
              </div>
            )}
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead className="bg-gray-50 border-b border-gray-200">
                  <tr>
                    <th className="text-left px-3 py-2 font-semibold">Matricule</th>
                    <th className="text-left px-3 py-2 font-semibold">Employé</th>
                    <th className="text-left px-3 py-2 font-semibold">Poste</th>
                    <th className="text-center px-3 py-2 font-semibold">Mois</th>
                    <th className="text-right px-3 py-2 font-semibold">Brut</th>
                    <th className="text-right px-3 py-2 font-semibold">Primes</th>
                    <th className="text-right px-3 py-2 font-semibold">CNSS</th>
                    <th className="text-right px-3 py-2 font-semibold">IRPP</th>
                    <th className="text-right px-3 py-2 font-semibold">CSS</th>
                    <th className="text-right px-3 py-2 font-semibold">Retenues</th>
                    <th className="text-right px-3 py-2 font-bold">Net</th>
                  </tr>
                </thead>
                <tbody>
                  {annualReport.map(r => (
                    <tr key={r.employee.id} className="border-b border-gray-50 hover:bg-gray-50/50">
                      <td className="px-3 py-2 font-mono">{r.employee.matricule}</td>
                      <td className="px-3 py-2 font-medium">{r.employee.firstName} {r.employee.lastName}</td>
                      <td className="px-3 py-2">{r.employee.poste}</td>
                      <td className="px-3 py-2 text-center">{r.moisTravailles}</td>
                      <td className="px-3 py-2 text-right">{r.totalBrut.toFixed(3)}</td>
                      <td className="px-3 py-2 text-right">{r.totalPrimes.toFixed(3)}</td>
                      <td className="px-3 py-2 text-right text-orange-600">{r.totalCNSS.toFixed(3)}</td>
                      <td className="px-3 py-2 text-right text-purple-600">{r.totalIRPP.toFixed(3)}</td>
                      <td className="px-3 py-2 text-right text-pink-600">{r.totalCSS.toFixed(3)}</td>
                      <td className="px-3 py-2 text-right text-red-500">{r.totalRetenues.toFixed(3)}</td>
                      <td className="px-3 py-2 text-right font-bold text-green-700">{r.totalNet.toFixed(3)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}

        {/* Monthly Report */}
        {reportType === 'mensuel' && (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-gray-50 border-b border-gray-200">
                <tr>
                  <th className="text-left px-3 py-2 font-semibold">Matricule</th>
                  <th className="text-left px-3 py-2 font-semibold">Employé</th>
                  <th className="text-right px-3 py-2 font-semibold">Brut</th>
                  <th className="text-right px-3 py-2 font-semibold">Primes</th>
                  <th className="text-right px-3 py-2 font-semibold">CNSS</th>
                  <th className="text-right px-3 py-2 font-semibold">IRPP</th>
                  <th className="text-right px-3 py-2 font-semibold">CSS</th>
                  <th className="text-right px-3 py-2 font-semibold">Retenues</th>
                  <th className="text-right px-3 py-2 font-bold">Net</th>
                </tr>
              </thead>
              <tbody>
                {monthlyReport.map(r => (
                  <tr key={r.id} className="border-b border-gray-50 hover:bg-gray-50/50">
                    <td className="px-3 py-2 font-mono">{r.employee?.matricule}</td>
                    <td className="px-3 py-2 font-medium">{r.employee?.firstName} {r.employee?.lastName}</td>
                    <td className="px-3 py-2 text-right">{r.salaireBrut.toFixed(3)}</td>
                    <td className="px-3 py-2 text-right">{(r.primes || 0).toFixed(3)}</td>
                    <td className="px-3 py-2 text-right text-orange-600">{r.cnss.toFixed(3)}</td>
                    <td className="px-3 py-2 text-right text-purple-600">{r.irpp.toFixed(3)}</td>
                    <td className="px-3 py-2 text-right text-pink-600">{r.css.toFixed(3)}</td>
                    <td className="px-3 py-2 text-right text-red-500">{(r.retenues || 0).toFixed(3)}</td>
                    <td className="px-3 py-2 text-right font-bold text-green-700">{r.salaireNet.toFixed(3)}</td>
                  </tr>
                ))}
                {monthlyReport.length === 0 && (
                  <tr><td colSpan={9} className="text-center py-8 text-gray-400">Aucun bulletin pour ce mois</td></tr>
                )}
              </tbody>
              {monthlyReport.length > 0 && (
                <tfoot className="bg-gray-50 border-t-2 border-gray-200">
                  <tr className="font-bold">
                    <td colSpan={2} className="px-3 py-2">TOTAL</td>
                    <td className="px-3 py-2 text-right">{monthlyReport.reduce((s, r) => s + r.salaireBrut, 0).toFixed(3)}</td>
                    <td className="px-3 py-2 text-right">{monthlyReport.reduce((s, r) => s + (r.primes || 0), 0).toFixed(3)}</td>
                    <td className="px-3 py-2 text-right text-orange-600">{monthlyReport.reduce((s, r) => s + r.cnss, 0).toFixed(3)}</td>
                    <td className="px-3 py-2 text-right text-purple-600">{monthlyReport.reduce((s, r) => s + r.irpp, 0).toFixed(3)}</td>
                    <td className="px-3 py-2 text-right text-pink-600">{monthlyReport.reduce((s, r) => s + r.css, 0).toFixed(3)}</td>
                    <td className="px-3 py-2 text-right text-red-500">{monthlyReport.reduce((s, r) => s + (r.retenues || 0), 0).toFixed(3)}</td>
                    <td className="px-3 py-2 text-right text-green-700">{monthlyReport.reduce((s, r) => s + r.salaireNet, 0).toFixed(3)}</td>
                  </tr>
                </tfoot>
              )}
            </table>
          </div>
        )}

        {/* Charges Report */}
        {reportType === 'charges' && (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-gray-50 border-b border-gray-200">
                <tr>
                  <th className="text-left px-3 py-2 font-semibold">Mois</th>
                  <th className="text-center px-3 py-2 font-semibold">Nb Bulletins</th>
                  <th className="text-right px-3 py-2 font-semibold">Brut Total</th>
                  <th className="text-right px-3 py-2 font-semibold">CNSS (9.68%)</th>
                  <th className="text-right px-3 py-2 font-semibold">IRPP</th>
                  <th className="text-right px-3 py-2 font-semibold">CSS (0.5%)</th>
                  <th className="text-right px-3 py-2 font-semibold">Net Total</th>
                  <th className="text-right px-3 py-2 font-semibold">Total Charges</th>
                </tr>
              </thead>
              <tbody>
                {chargesReport.map(r => (
                  <tr key={r.month} className="border-b border-gray-50 hover:bg-gray-50/50">
                    <td className="px-3 py-2 font-medium">{r.month}</td>
                    <td className="px-3 py-2 text-center">{r.nbBulletins}</td>
                    <td className="px-3 py-2 text-right">{formatTND(r.brut)}</td>
                    <td className="px-3 py-2 text-right text-orange-600">{formatTND(r.cnss)}</td>
                    <td className="px-3 py-2 text-right text-purple-600">{formatTND(r.irpp)}</td>
                    <td className="px-3 py-2 text-right text-pink-600">{formatTND(r.css)}</td>
                    <td className="px-3 py-2 text-right font-medium text-green-700">{formatTND(r.net)}</td>
                    <td className="px-3 py-2 text-right font-bold text-red-600">{formatTND(r.cnss + r.irpp + r.css)}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot className="bg-gray-50 border-t-2 border-gray-200">
                <tr className="font-bold">
                  <td className="px-3 py-2">TOTAL ANNUEL</td>
                  <td className="px-3 py-2 text-center">{chargesReport.reduce((s, r) => s + r.nbBulletins, 0)}</td>
                  <td className="px-3 py-2 text-right">{formatTND(chargesReport.reduce((s, r) => s + r.brut, 0))}</td>
                  <td className="px-3 py-2 text-right text-orange-600">{formatTND(chargesReport.reduce((s, r) => s + r.cnss, 0))}</td>
                  <td className="px-3 py-2 text-right text-purple-600">{formatTND(chargesReport.reduce((s, r) => s + r.irpp, 0))}</td>
                  <td className="px-3 py-2 text-right text-pink-600">{formatTND(chargesReport.reduce((s, r) => s + r.css, 0))}</td>
                  <td className="px-3 py-2 text-right text-green-700">{formatTND(chargesReport.reduce((s, r) => s + r.net, 0))}</td>
                  <td className="px-3 py-2 text-right text-red-600">{formatTND(chargesReport.reduce((s, r) => s + r.cnss + r.irpp + r.css, 0))}</td>
                </tr>
              </tfoot>
            </table>
          </div>
        )}

        {/* Individual Report */}
        {reportType === 'individuel' && individualReport && (
          <>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6 bg-gray-50 rounded-lg p-4">
              <div><span className="text-xs text-gray-500">Matricule</span><p className="font-medium text-sm">{individualReport.employee.matricule}</p></div>
              <div><span className="text-xs text-gray-500">CIN</span><p className="font-medium text-sm">{individualReport.employee.cin}</p></div>
              <div><span className="text-xs text-gray-500">Poste</span><p className="font-medium text-sm">{individualReport.employee.poste}</p></div>
              <div><span className="text-xs text-gray-500">Département</span><p className="font-medium text-sm">{individualReport.employee.departement}</p></div>
              <div><span className="text-xs text-gray-500">Date d'embauche</span><p className="font-medium text-sm">{individualReport.employee.dateEmbauche}</p></div>
              <div><span className="text-xs text-gray-500">Statut</span><p className="font-medium text-sm capitalize">{individualReport.employee.statut}</p></div>
              <div><span className="text-xs text-gray-500">Email</span><p className="font-medium text-sm">{individualReport.employee.email}</p></div>
              <div><span className="text-xs text-gray-500">Téléphone</span><p className="font-medium text-sm">{individualReport.employee.telephone}</p></div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead className="bg-gray-50 border-b border-gray-200">
                  <tr>
                    <th className="text-left px-3 py-2 font-semibold">Mois</th>
                    <th className="text-right px-3 py-2 font-semibold">Brut</th>
                    <th className="text-right px-3 py-2 font-semibold">Primes</th>
                    <th className="text-right px-3 py-2 font-semibold">CNSS</th>
                    <th className="text-right px-3 py-2 font-semibold">IRPP</th>
                    <th className="text-right px-3 py-2 font-semibold">CSS</th>
                    <th className="text-right px-3 py-2 font-semibold">Retenues</th>
                    <th className="text-right px-3 py-2 font-bold">Net</th>
                  </tr>
                </thead>
                <tbody>
                  {individualReport.salaries.map(s => (
                    <tr key={s.id} className="border-b border-gray-50">
                      <td className="px-3 py-2 font-medium">{MONTHS[s.month - 1]}</td>
                      <td className="px-3 py-2 text-right">{s.salaireBrut.toFixed(3)}</td>
                      <td className="px-3 py-2 text-right">{(s.primes || 0).toFixed(3)}</td>
                      <td className="px-3 py-2 text-right text-orange-600">{s.cnss.toFixed(3)}</td>
                      <td className="px-3 py-2 text-right text-purple-600">{s.irpp.toFixed(3)}</td>
                      <td className="px-3 py-2 text-right text-pink-600">{s.css.toFixed(3)}</td>
                      <td className="px-3 py-2 text-right text-red-500">{(s.retenues || 0).toFixed(3)}</td>
                      <td className="px-3 py-2 text-right font-bold text-green-700">{s.salaireNet.toFixed(3)}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot className="bg-gray-50 border-t-2 border-gray-200">
                  <tr className="font-bold">
                    <td className="px-3 py-2">TOTAL</td>
                    <td className="px-3 py-2 text-right">{individualReport.totalBrut.toFixed(3)}</td>
                    <td className="px-3 py-2 text-right">{individualReport.totalPrimes.toFixed(3)}</td>
                    <td className="px-3 py-2 text-right text-orange-600">{individualReport.totalCNSS.toFixed(3)}</td>
                    <td className="px-3 py-2 text-right text-purple-600">{individualReport.totalIRPP.toFixed(3)}</td>
                    <td className="px-3 py-2 text-right text-pink-600">{individualReport.totalCSS.toFixed(3)}</td>
                    <td className="px-3 py-2 text-right text-red-500">0.000</td>
                    <td className="px-3 py-2 text-right text-green-700">{individualReport.totalNet.toFixed(3)}</td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </>
        )}

        {reportType === 'individuel' && !individualReport && (
          <div className="text-center py-12 text-gray-400">
            <FileText className="w-12 h-12 mx-auto mb-3 opacity-50" />
            <p>Sélectionnez un employé pour afficher sa fiche individuelle</p>
          </div>
        )}
      </div>
    </div>
  );
}
