import { useMemo } from 'react';
import { useApp } from '../context/AppContext';
import { MONTHS } from '../types';
import { formatTND, calculateTurnover } from '../utils/calculations';
import {
  BarChart, Bar, LineChart, Line, PieChart, Pie, Cell,
  XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, AreaChart, Area
} from 'recharts';
import { TrendingUp, Users, Wallet, ArrowUpRight, ArrowDownRight, Activity } from 'lucide-react';

const COLORS = ['#3B82F6', '#10B981', '#F59E0B', '#EF4444', '#8B5CF6', '#EC4899', '#06B6D4', '#84CC16'];

export default function Dashboard() {
  const { employees, salaries, selectedYear } = useApp();

  const stats = useMemo(() => {
    const yearSalaries = salaries.filter(s => s.year === selectedYear);
    const actifs = employees.filter(e => e.statut === 'actif');
    const inactifs = employees.filter(e => e.statut === 'inactif');

    const totalBrut = yearSalaries.reduce((s, r) => s + r.salaireBrut + (r.primes || 0), 0);
    const totalNet = yearSalaries.reduce((s, r) => s + r.salaireNet, 0);
    const totalCNSS = yearSalaries.reduce((s, r) => s + r.cnss, 0);
    const totalIRPP = yearSalaries.reduce((s, r) => s + r.irpp, 0);
    const totalCSS = yearSalaries.reduce((s, r) => s + r.css, 0);

    const entrees = employees.filter(e => {
      const d = new Date(e.dateEmbauche);
      return d.getFullYear() === selectedYear;
    }).length;

    const sorties = employees.filter(e => {
      if (!e.dateDepart) return false;
      const d = new Date(e.dateDepart);
      return d.getFullYear() === selectedYear;
    }).length;

    const effectifDebut = actifs.length - entrees + sorties;
    const turnover = calculateTurnover(entrees, sorties, effectifDebut || actifs.length);

    // Monthly data
    const monthlyData = MONTHS.map((name, i) => {
      const monthSals = yearSalaries.filter(s => s.month === i + 1);
      const monthEntrees = employees.filter(e => {
        const d = new Date(e.dateEmbauche);
        return d.getFullYear() === selectedYear && d.getMonth() === i;
      }).length;
      const monthSorties = employees.filter(e => {
        if (!e.dateDepart) return false;
        const d = new Date(e.dateDepart);
        return d.getFullYear() === selectedYear && d.getMonth() === i;
      }).length;

      return {
        name: name.substring(0, 3),
        brut: Math.round(monthSals.reduce((s, r) => s + r.salaireBrut + (r.primes || 0), 0)),
        net: Math.round(monthSals.reduce((s, r) => s + r.salaireNet, 0)),
        cnss: Math.round(monthSals.reduce((s, r) => s + r.cnss, 0)),
        irpp: Math.round(monthSals.reduce((s, r) => s + r.irpp, 0)),
        css: Math.round(monthSals.reduce((s, r) => s + r.css, 0)),
        actifs: monthSals.length,
        entrees: monthEntrees,
        sorties: monthSorties,
      };
    });

    // Department distribution
    const deptData = Object.entries(
      actifs.reduce((acc, e) => {
        acc[e.departement] = (acc[e.departement] || 0) + 1;
        return acc;
      }, {} as Record<string, number>)
    ).map(([name, value]) => ({ name, value }));

    // Gains/Pertes (cost comparison)
    const gainsPertes = MONTHS.map((name, i) => {
      const monthSals = yearSalaries.filter(s => s.month === i + 1);
      const totalCout = monthSals.reduce((s, r) => s + r.salaireBrut + (r.primes || 0), 0);

      // Cost of departed employees (what we saved)
      const departedThisMonth = employees.filter(e => {
        if (!e.dateDepart) return false;
        const d = new Date(e.dateDepart);
        return d.getFullYear() === selectedYear && d.getMonth() === i;
      });
      const pertes = departedThisMonth.reduce((s, e) => s + e.salaireBase, 0);

      // Cost of new employees
      const newThisMonth = employees.filter(e => {
        const d = new Date(e.dateEmbauche);
        return d.getFullYear() === selectedYear && d.getMonth() === i;
      });
      const gains = newThisMonth.reduce((s, e) => s + e.salaireBase, 0);

      return {
        name: name.substring(0, 3),
        cout: Math.round(totalCout),
        gains: Math.round(gains),
        pertes: Math.round(pertes),
        solde: Math.round(gains - pertes),
      };
    });

    return {
      totalBrut, totalNet, totalCNSS, totalIRPP, totalCSS,
      actifs: actifs.length, inactifs: inactifs.length,
      entrees, sorties, turnover,
      monthlyData, deptData, gainsPertes,
      avgSalary: actifs.length > 0 ? totalNet / 12 / actifs.length : 0,
    };
  }, [employees, salaries, selectedYear]);

  return (
    <div className="space-y-6">
      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-5">
          <div className="flex items-center justify-between mb-3">
            <div className="bg-blue-100 p-2 rounded-lg"><Users className="w-5 h-5 text-blue-600" /></div>
            <span className="text-xs text-green-600 bg-green-50 px-2 py-1 rounded-full font-medium">{stats.actifs} actifs</span>
          </div>
          <p className="text-2xl font-bold text-gray-900">{employees.length}</p>
          <p className="text-xs text-gray-500 mt-1">Total employés</p>
        </div>
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-5">
          <div className="flex items-center justify-between mb-3">
            <div className="bg-green-100 p-2 rounded-lg"><Wallet className="w-5 h-5 text-green-600" /></div>
            <span className="text-xs text-green-600 bg-green-50 px-2 py-1 rounded-full font-medium flex items-center gap-1">
              <ArrowUpRight className="w-3 h-3" /> Brut
            </span>
          </div>
          <p className="text-xl font-bold text-gray-900">{(stats.totalBrut / 1000).toFixed(1)}k</p>
          <p className="text-xs text-gray-500 mt-1">Masse salariale brute {selectedYear}</p>
        </div>
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-5">
          <div className="flex items-center justify-between mb-3">
            <div className="bg-purple-100 p-2 rounded-lg"><TrendingUp className="w-5 h-5 text-purple-600" /></div>
            <span className="text-xs text-blue-600 bg-blue-50 px-2 py-1 rounded-full font-medium flex items-center gap-1">
              <ArrowDownRight className="w-3 h-3" /> Net
            </span>
          </div>
          <p className="text-xl font-bold text-gray-900">{(stats.totalNet / 1000).toFixed(1)}k</p>
          <p className="text-xs text-gray-500 mt-1">Masse salariale nette {selectedYear}</p>
        </div>
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-5">
          <div className="flex items-center justify-between mb-3">
            <div className="bg-orange-100 p-2 rounded-lg"><Activity className="w-5 h-5 text-orange-600" /></div>
            <span className={`text-xs px-2 py-1 rounded-full font-medium ${stats.turnover > 15 ? 'bg-red-50 text-red-600' : 'bg-green-50 text-green-600'}`}>
              {stats.turnover > 15 ? 'Élevé' : 'Normal'}
            </span>
          </div>
          <p className="text-2xl font-bold text-gray-900">{stats.turnover}%</p>
          <p className="text-xs text-gray-500 mt-1">Taux de turnover {selectedYear}</p>
        </div>
      </div>

      {/* Secondary KPIs */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-4 text-center">
          <p className="text-lg font-bold text-green-600">{stats.entrees}</p>
          <p className="text-xs text-gray-500">Entrées {selectedYear}</p>
        </div>
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-4 text-center">
          <p className="text-lg font-bold text-red-600">{stats.sorties}</p>
          <p className="text-xs text-gray-500">Sorties {selectedYear}</p>
        </div>
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-4 text-center">
          <p className="text-lg font-bold text-orange-600">{formatTND(stats.totalCNSS)}</p>
          <p className="text-xs text-gray-500">Total CNSS</p>
        </div>
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-4 text-center">
          <p className="text-lg font-bold text-purple-600">{formatTND(stats.totalIRPP)}</p>
          <p className="text-xs text-gray-500">Total IRPP</p>
        </div>
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-4 text-center">
          <p className="text-lg font-bold text-blue-600">{formatTND(stats.avgSalary)}</p>
          <p className="text-xs text-gray-500">Salaire moyen/mois</p>
        </div>
      </div>

      {/* Charts Row 1 */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Evolution des salaires */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
          <h3 className="text-base font-bold text-gray-900 mb-4">Évolution de la masse salariale</h3>
          <ResponsiveContainer width="100%" height={300}>
            <AreaChart data={stats.monthlyData}>
              <defs>
                <linearGradient id="colorBrut" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#3B82F6" stopOpacity={0.1}/>
                  <stop offset="95%" stopColor="#3B82F6" stopOpacity={0}/>
                </linearGradient>
                <linearGradient id="colorNet" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#10B981" stopOpacity={0.1}/>
                  <stop offset="95%" stopColor="#10B981" stopOpacity={0}/>
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
              <XAxis dataKey="name" tick={{ fontSize: 12 }} />
              <YAxis tick={{ fontSize: 12 }} />
              <Tooltip formatter={(value: any) => formatTND(Number(value))} />
              <Legend />
              <Area type="monotone" dataKey="brut" name="Brut" stroke="#3B82F6" fill="url(#colorBrut)" strokeWidth={2} />
              <Area type="monotone" dataKey="net" name="Net" stroke="#10B981" fill="url(#colorNet)" strokeWidth={2} />
            </AreaChart>
          </ResponsiveContainer>
        </div>

        {/* Répartition des charges */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
          <h3 className="text-base font-bold text-gray-900 mb-4">Répartition des charges sociales</h3>
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={stats.monthlyData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
              <XAxis dataKey="name" tick={{ fontSize: 12 }} />
              <YAxis tick={{ fontSize: 12 }} />
              <Tooltip formatter={(value: any) => formatTND(Number(value))} />
              <Legend />
              <Bar dataKey="cnss" name="CNSS" fill="#F59E0B" radius={[2, 2, 0, 0]} />
              <Bar dataKey="irpp" name="IRPP" fill="#8B5CF6" radius={[2, 2, 0, 0]} />
              <Bar dataKey="css" name="CSS" fill="#EC4899" radius={[2, 2, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Charts Row 2 */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Department Distribution */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
          <h3 className="text-base font-bold text-gray-900 mb-4">Répartition par département</h3>
          <ResponsiveContainer width="100%" height={280}>
            <PieChart>
              <Pie data={stats.deptData} cx="50%" cy="50%" innerRadius={50} outerRadius={90}
                paddingAngle={5} dataKey="value" label={({ name, percent }) => `${name} ${((percent ?? 0) * 100).toFixed(0)}%`}>
                {stats.deptData.map((_, i) => (
                  <Cell key={i} fill={COLORS[i % COLORS.length]} />
                ))}
              </Pie>
              <Tooltip />
            </PieChart>
          </ResponsiveContainer>
        </div>

        {/* Gains & Pertes */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6 lg:col-span-2">
          <h3 className="text-base font-bold text-gray-900 mb-4">Gains & Pertes (impact entrées/sorties)</h3>
          <ResponsiveContainer width="100%" height={280}>
            <BarChart data={stats.gainsPertes}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
              <XAxis dataKey="name" tick={{ fontSize: 12 }} />
              <YAxis tick={{ fontSize: 12 }} />
              <Tooltip formatter={(value: any) => formatTND(Number(value))} />
              <Legend />
              <Bar dataKey="gains" name="Gains (nouveaux)" fill="#10B981" radius={[4, 4, 0, 0]} />
              <Bar dataKey="pertes" name="Pertes (départs)" fill="#EF4444" radius={[4, 4, 0, 0]} />
              <Line type="monotone" dataKey="solde" name="Solde" stroke="#3B82F6" strokeWidth={2} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Effectif Evolution */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
        <h3 className="text-base font-bold text-gray-900 mb-4">Évolution de l'effectif & mouvements</h3>
        <ResponsiveContainer width="100%" height={250}>
          <LineChart data={stats.monthlyData}>
            <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
            <XAxis dataKey="name" tick={{ fontSize: 12 }} />
            <YAxis tick={{ fontSize: 12 }} />
            <Tooltip />
            <Legend />
            <Line type="monotone" dataKey="actifs" name="Effectif" stroke="#3B82F6" strokeWidth={2} dot={{ r: 4 }} />
            <Line type="monotone" dataKey="entrees" name="Entrées" stroke="#10B981" strokeWidth={2} dot={{ r: 4 }} />
            <Line type="monotone" dataKey="sorties" name="Sorties" stroke="#EF4444" strokeWidth={2} dot={{ r: 4 }} />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
