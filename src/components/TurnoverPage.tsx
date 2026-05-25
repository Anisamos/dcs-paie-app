import { useMemo } from 'react';
import { useApp } from '../context/AppContext';
import { MONTHS } from '../types';
import { calculateTurnover, calculateTauxDepart, formatTND, formatPercent } from '../utils/calculations';
import { BarChart, Bar, LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import { TrendingUp, TrendingDown, Users, AlertTriangle, CheckCircle } from 'lucide-react';

export default function TurnoverPage() {
  const { employees, salaries, selectedYear } = useApp();

  const turnoverData = useMemo(() => {
    const monthly = MONTHS.map((name, i) => {
      const month = i + 1;

      // Actifs au début du mois
      const actifsDebut = employees.filter(e => {
        const embauche = new Date(e.dateEmbauche);
        const debutMois = new Date(selectedYear, month - 1, 1);
        if (embauche > debutMois) return false;
        if (e.dateDepart) {
          const depart = new Date(e.dateDepart);
          if (depart < debutMois) return false;
        }
        return true;
      }).length;

      // Entrées du mois
      const entrees = employees.filter(e => {
        const d = new Date(e.dateEmbauche);
        return d.getFullYear() === selectedYear && d.getMonth() === i;
      });

      // Sorties du mois
      const sorties = employees.filter(e => {
        if (!e.dateDepart) return false;
        const d = new Date(e.dateDepart);
        return d.getFullYear() === selectedYear && d.getMonth() === i;
      });

      // Actifs fin du mois
      const actifsFin = employees.filter(e => {
        const embauche = new Date(e.dateEmbauche);
        const finMois = new Date(selectedYear, month, 0);
        if (embauche > finMois) return false;
        if (e.dateDepart) {
          const depart = new Date(e.dateDepart);
          if (depart < finMois) return false;
        }
        return true;
      }).length;

      const effectifMoyen = (actifsDebut + actifsFin) / 2 || 1;
      const turnover = calculateTurnover(entrees.length, sorties.length, effectifMoyen);
      const tauxDepart = calculateTauxDepart(sorties.length, effectifMoyen);
      const tauxEntree = effectifMoyen > 0 ? (entrees.length / effectifMoyen) * 100 : 0;

      // Coût des départs (estimation: salaire moyen * 3 mois)
      const coutDeparts = sorties.reduce((s, e) => s + e.salaireBase * 3, 0);
      const coutEntrees = entrees.reduce((s, e) => s + e.salaireBase, 0);

      return {
        name: name.substring(0, 3),
        month,
        actifsDebut,
        actifsFin,
        entrees: entrees.length,
        sorties: sorties.length,
        effectifMoyen: Math.round(effectifMoyen),
        turnover: Math.round(turnover * 100) / 100,
        tauxDepart: Math.round(tauxDepart * 100) / 100,
        tauxEntree: Math.round(tauxEntree * 100) / 100,
        coutDeparts: Math.round(coutDeparts),
        coutEntrees: Math.round(coutEntrees),
        entreesDetail: entrees.map(e => `${e.firstName} ${e.lastName}`),
        sortiesDetail: sorties.map(e => `${e.firstName} ${e.lastName}`),
      };
    });

    const totalEntrees = monthly.reduce((s, m) => s + m.entrees, 0);
    const totalSorties = monthly.reduce((s, m) => s + m.sorties, 0);
    const effectifMoyen = monthly.reduce((s, m) => s + m.effectifMoyen, 0) / 12;
    const turnoverAnnuel = calculateTurnover(totalEntrees, totalSorties, effectifMoyen);
    const totalCoutDeparts = monthly.reduce((s, m) => s + m.coutDeparts, 0);

    return { monthly, totalEntrees, totalSorties, turnoverAnnuel, effectifMoyen, totalCoutDeparts };
  }, [employees, salaries, selectedYear]);

  const getTurnoverColor = (rate: number) => {
    if (rate < 5) return 'text-green-600 bg-green-50';
    if (rate < 15) return 'text-yellow-600 bg-yellow-50';
    return 'text-red-600 bg-red-50';
  };

  const getTurnoverLabel = (rate: number) => {
    if (rate < 5) return 'Excellent';
    if (rate < 10) return 'Bon';
    if (rate < 15) return 'Modéré';
    return 'Élevé';
  };

  return (
    <div className="space-y-6">
      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-5">
          <div className="flex items-center gap-3 mb-2">
            <div className="bg-blue-100 p-2 rounded-lg"><TrendingUp className="w-5 h-5 text-blue-600" /></div>
            <span className={`text-xs px-2 py-1 rounded-full font-medium ${getTurnoverColor(turnoverData.turnoverAnnuel)}`}>
              {getTurnoverLabel(turnoverData.turnoverAnnuel)}
            </span>
          </div>
          <p className="text-3xl font-bold text-gray-900">{formatPercent(turnoverData.turnoverAnnuel)}</p>
          <p className="text-xs text-gray-500 mt-1">Turnover annuel {selectedYear}</p>
        </div>
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-5">
          <div className="flex items-center gap-3 mb-2">
            <div className="bg-green-100 p-2 rounded-lg"><CheckCircle className="w-5 h-5 text-green-600" /></div>
          </div>
          <p className="text-3xl font-bold text-green-600">{turnoverData.totalEntrees}</p>
          <p className="text-xs text-gray-500 mt-1">Recrutements {selectedYear}</p>
        </div>
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-5">
          <div className="flex items-center gap-3 mb-2">
            <div className="bg-red-100 p-2 rounded-lg"><AlertTriangle className="w-5 h-5 text-red-600" /></div>
          </div>
          <p className="text-3xl font-bold text-red-600">{turnoverData.totalSorties}</p>
          <p className="text-xs text-gray-500 mt-1">Départs {selectedYear}</p>
        </div>
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-5">
          <div className="flex items-center gap-3 mb-2">
            <div className="bg-orange-100 p-2 rounded-lg"><TrendingDown className="w-5 h-5 text-orange-600" /></div>
          </div>
          <p className="text-2xl font-bold text-orange-600">{formatTND(turnoverData.totalCoutDeparts)}</p>
          <p className="text-xs text-gray-500 mt-1">Coût estimé des départs</p>
        </div>
      </div>

      {/* Turnover Chart */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
        <h3 className="text-base font-bold text-gray-900 mb-4">Évolution mensuelle du turnover</h3>
        <ResponsiveContainer width="100%" height={300}>
          <LineChart data={turnoverData.monthly}>
            <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
            <XAxis dataKey="name" tick={{ fontSize: 12 }} />
            <YAxis tick={{ fontSize: 12 }} unit="%" />
            <Tooltip formatter={(value: any) => `${value}%`} />
            <Legend />
            <Line type="monotone" dataKey="turnover" name="Turnover %" stroke="#3B82F6" strokeWidth={3} dot={{ r: 5 }} />
            <Line type="monotone" dataKey="tauxDepart" name="Taux de départ %" stroke="#EF4444" strokeWidth={2} dot={{ r: 4 }} />
            <Line type="monotone" dataKey="tauxEntree" name="Taux d'entrée %" stroke="#10B981" strokeWidth={2} dot={{ r: 4 }} />
          </LineChart>
        </ResponsiveContainer>
      </div>

      {/* Mouvements Chart */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
        <h3 className="text-base font-bold text-gray-900 mb-4">Mouvements du personnel par mois</h3>
        <ResponsiveContainer width="100%" height={300}>
          <BarChart data={turnoverData.monthly}>
            <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
            <XAxis dataKey="name" tick={{ fontSize: 12 }} />
            <YAxis tick={{ fontSize: 12 }} />
            <Tooltip />
            <Legend />
            <Bar dataKey="entrees" name="Entrées" fill="#10B981" radius={[4, 4, 0, 0]} />
            <Bar dataKey="sorties" name="Sorties" fill="#EF4444" radius={[4, 4, 0, 0]} />
            <Bar dataKey="effectifMoyen" name="Effectif moyen" fill="#3B82F6" radius={[4, 4, 0, 0]} opacity={0.3} />
          </BarChart>
        </ResponsiveContainer>
      </div>

      {/* Monthly Detail Table */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
        <div className="p-6 border-b border-gray-100">
          <h3 className="text-base font-bold text-gray-900">Détail mensuel du turnover</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 border-b border-gray-100">
              <tr>
                <th className="text-left px-4 py-3 font-semibold text-gray-600">Mois</th>
                <th className="text-center px-4 py-3 font-semibold text-gray-600">Effectif début</th>
                <th className="text-center px-4 py-3 font-semibold text-gray-600">Entrées</th>
                <th className="text-center px-4 py-3 font-semibold text-gray-600">Sorties</th>
                <th className="text-center px-4 py-3 font-semibold text-gray-600">Effectif fin</th>
                <th className="text-center px-4 py-3 font-semibold text-gray-600">Turnover</th>
                <th className="text-right px-4 py-3 font-semibold text-gray-600">Coût départs</th>
              </tr>
            </thead>
            <tbody>
              {turnoverData.monthly.map(m => (
                <tr key={m.month} className="border-b border-gray-50 hover:bg-gray-50/50 transition-colors">
                  <td className="px-4 py-3 font-medium text-gray-900">{MONTHS[m.month - 1]}</td>
                  <td className="text-center px-4 py-3 text-gray-600">{m.actifsDebut}</td>
                  <td className="text-center px-4 py-3">
                    <span className="text-green-600 font-medium">{m.entrees > 0 ? `+${m.entrees}` : '-'}</span>
                    {m.entreesDetail.length > 0 && (
                      <div className="text-xs text-gray-400 mt-1">{m.entreesDetail.join(', ')}</div>
                    )}
                  </td>
                  <td className="text-center px-4 py-3">
                    <span className="text-red-600 font-medium">{m.sorties > 0 ? `-${m.sorties}` : '-'}</span>
                    {m.sortiesDetail.length > 0 && (
                      <div className="text-xs text-gray-400 mt-1">{m.sortiesDetail.join(', ')}</div>
                    )}
                  </td>
                  <td className="text-center px-4 py-3 text-gray-600">{m.actifsFin}</td>
                  <td className="text-center px-4 py-3">
                    <span className={`px-2 py-1 rounded-full text-xs font-medium ${getTurnoverColor(m.turnover)}`}>
                      {formatPercent(m.turnover)}
                    </span>
                  </td>
                  <td className="text-right px-4 py-3 text-orange-600 font-medium">
                    {m.coutDeparts > 0 ? formatTND(m.coutDeparts) : '-'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Analysis */}
      <div className="bg-gradient-to-r from-blue-50 to-indigo-50 rounded-xl p-6 border border-blue-100">
        <h3 className="text-base font-bold text-gray-900 mb-3 flex items-center gap-2">
          <Users className="w-5 h-5 text-blue-600" /> Analyse du turnover
        </h3>
        <div className="space-y-2 text-sm text-gray-700">
          <p>• L'association DCS a enregistré <strong>{turnoverData.totalEntrees} recrutement(s)</strong> et <strong>{turnoverData.totalSorties} départ(s)</strong> en {selectedYear}.</p>
          <p>• Le taux de turnover annuel est de <strong>{formatPercent(turnoverData.turnoverAnnuel)}</strong>, ce qui est considéré comme <strong className={turnoverData.turnoverAnnuel > 15 ? 'text-red-600' : 'text-green-600'}>{getTurnoverLabel(turnoverData.turnoverAnnuel).toLowerCase()}</strong>.</p>
          <p>• L'effectif moyen sur l'année est de <strong>{Math.round(turnoverData.effectifMoyen)} employés</strong>.</p>
          <p>• Le coût estimé des départs (formation, recrutement, perte de productivité) s'élève à <strong>{formatTND(turnoverData.totalCoutDeparts)}</strong>.</p>
          {turnoverData.turnoverAnnuel > 15 && (
            <div className="mt-3 p-3 bg-red-50 rounded-lg border border-red-100 flex items-start gap-2">
              <AlertTriangle className="w-5 h-5 text-red-500 flex-shrink-0 mt-0.5" />
              <p className="text-red-700"><strong>Attention:</strong> Un taux de turnover supérieur à 15% peut indiquer des problèmes de rétention. Il est recommandé d'investiguer les causes de départ et de renforcer les actions de fidélisation.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
