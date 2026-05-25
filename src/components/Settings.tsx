import { useRef, useState, useEffect } from 'react';
import { useApp } from '../context/AppContext';
import { Employee, SalaryRecord } from '../types';
import {
  Download, Upload, Database, AlertTriangle, CheckCircle,
  Shield, FileJson, Info, Cloud, Wifi, WifiOff,
  RefreshCw, ChevronRight, Server
} from 'lucide-react';

interface BackupData {
  version: string;
  exportDate: string;
  organization: string;
  employees: Employee[];
  salaries: SalaryRecord[];
}

interface DbStatus {
  connected: boolean;
  database?: string;
  stats?: { employes: number; bulletins: number; departements: number };
  checkedAt?: string;
  error?: string;
}

interface ImportResult {
  success: boolean;
  message?: string;
  stats?: {
    employes:  { total: number; insérés: number; mis_à_jour: number; ignorés: number };
    bulletins: { total: number; insérés: number; mis_à_jour: number; ignorés: number };
  };
  erreurs?: string[] | null;
  error?: string;
  detail?: string;
}

export default function Settings() {
  const { employees, salaries } = useApp();
  const fileInputRef    = useRef<HTMLInputElement>(null);
  const cloudFileRef    = useRef<HTMLInputElement>(null);

  const [message, setMessage]           = useState<{ type: 'success' | 'error' | 'info'; text: string } | null>(null);
  const [importPreview, setImportPreview] = useState<BackupData | null>(null);

  // Cloud / Neon states
  const [dbStatus, setDbStatus]           = useState<DbStatus | null>(null);
  const [checkingDb, setCheckingDb]       = useState(false);
  const [cloudPreview, setCloudPreview]   = useState<BackupData | null>(null);
  const [importing, setImporting]         = useState(false);
  const [importResult, setImportResult]   = useState<ImportResult | null>(null);

  const showMessage = (type: 'success' | 'error' | 'info', text: string) => {
    setMessage({ type, text });
    setTimeout(() => setMessage(null), 8000);
  };

  // ── Vérifier la connexion à Neon ──────────────────────────
  const checkDbStatus = async () => {
    setCheckingDb(true);
    setDbStatus(null);
    try {
      const res = await fetch('/api/db-status');
      const data: DbStatus = await res.json();
      setDbStatus(data);
    } catch {
      setDbStatus({ connected: false, error: 'Impossible de contacter l\'API. Vérifiez votre déploiement Netlify.' });
    } finally {
      setCheckingDb(false);
    }
  };

  // Vérifier au chargement si on est sur Netlify
  useEffect(() => {
    const isNetlify = window.location.hostname !== 'localhost' &&
                      !window.location.hostname.includes('127.0.0.1');
    if (isNetlify) checkDbStatus();
  }, []);

  // ── Export JSON local ─────────────────────────────────────
  const handleExport = () => {
    try {
      const backup: BackupData = {
        version: '1.0',
        exportDate: new Date().toISOString(),
        organization: 'Danseurs Citoyens Sud (DCS)',
        employees,
        salaries,
      };
      const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
      const url  = URL.createObjectURL(blob);
      const a    = document.createElement('a');
      const date = new Date().toISOString().split('T')[0];
      a.href     = url;
      a.download = `DCS_Sauvegarde_${date}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      showMessage('success', `✅ Sauvegarde exportée : ${employees.length} employés et ${salaries.length} bulletins.`);
    } catch (error) {
      showMessage('error', '❌ Erreur export : ' + (error as Error).message);
    }
  };

  // ── Import JSON → localStorage ────────────────────────────
  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.name.endsWith('.json')) {
      showMessage('error', '❌ Sélectionnez un fichier .json valide.');
      return;
    }
    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const data = JSON.parse(event.target?.result as string) as BackupData;
        if (!Array.isArray(data.employees) || !Array.isArray(data.salaries))
          throw new Error('Format invalide : employees/salaries manquants.');
        setImportPreview(data);
        setMessage(null);
      } catch (err) {
        showMessage('error', '❌ Fichier invalide : ' + (err as Error).message);
        setImportPreview(null);
      }
    };
    reader.readAsText(file);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleImportConfirm = (mode: 'replace' | 'merge') => {
    if (!importPreview) return;
    try {
      let newEmp: Employee[]     = [];
      let newSal: SalaryRecord[] = [];
      if (mode === 'replace') {
        newEmp = importPreview.employees;
        newSal = importPreview.salaries;
      } else {
        const existingEmpIds     = new Set(employees.map(e => e.id));
        const existingMatricules = new Set(employees.map(e => e.matricule));
        newEmp = [...employees, ...importPreview.employees.filter(
          e => !existingEmpIds.has(e.id) && !existingMatricules.has(e.matricule)
        )];
        const existingSalIds = new Set(salaries.map(s => s.id));
        newSal = [...salaries, ...importPreview.salaries.filter(s => !existingSalIds.has(s.id))];
      }
      localStorage.setItem('dcs_employees', JSON.stringify(newEmp));
      localStorage.setItem('dcs_salaries',  JSON.stringify(newSal));
      showMessage('success', '✅ Import local réussi ! Rechargement...');
      setTimeout(() => window.location.reload(), 1500);
    } catch (err) {
      showMessage('error', '❌ Erreur import : ' + (err as Error).message);
    }
  };

  const cancelImport = () => {
    setImportPreview(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  // ── Sélection du JSON pour import Cloud ──────────────────
  const handleCloudFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImportResult(null);
    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const data = JSON.parse(event.target?.result as string) as BackupData;
        if (!Array.isArray(data.employees) || !Array.isArray(data.salaries))
          throw new Error('Format invalide : employees/salaries manquants.');
        setCloudPreview(data);
        showMessage('info', `📂 Fichier chargé : ${data.employees.length} employés, ${data.salaries.length} bulletins — Prêt à envoyer vers Neon.`);
      } catch (err) {
        showMessage('error', '❌ Fichier invalide : ' + (err as Error).message);
        setCloudPreview(null);
      }
    };
    reader.readAsText(file);
    if (cloudFileRef.current) cloudFileRef.current.value = '';
  };

  // ── Envoi vers Netlify Function → Neon ───────────────────
  const handleCloudImport = async () => {
    if (!cloudPreview) return;
    setImporting(true);
    setImportResult(null);

    try {
      const res = await fetch('/api/db-import', {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify(cloudPreview),
      });

      const result: ImportResult = await res.json();
      setImportResult(result);

      if (result.success) {
        showMessage('success', '✅ Import Cloud réussi ! Vos données sont maintenant dans Neon.');
        setCloudPreview(null);
        // Rafraîchir les stats de la DB
        setTimeout(checkDbStatus, 1000);
      } else {
        showMessage('error', '❌ Import échoué : ' + (result.error || result.detail || 'Erreur inconnue'));
      }
    } catch (err) {
      showMessage('error', '❌ Impossible de contacter l\'API : ' + (err as Error).message);
      setImportResult({ success: false, error: (err as Error).message });
    } finally {
      setImporting(false);
    }
  };

  const storageSize = new Blob([
    localStorage.getItem('dcs_employees') || '',
    localStorage.getItem('dcs_salaries')  || '',
  ]).size;

  return (
    <div className="space-y-6 max-w-4xl">

      {/* Alerte locale */}
      <div className="bg-amber-50 border-2 border-amber-200 rounded-xl p-4 flex gap-3">
        <AlertTriangle className="w-5 h-5 text-amber-600 flex-shrink-0 mt-0.5" />
        <p className="text-sm text-amber-800">
          <strong>Rappel :</strong> Les données du navigateur (localStorage) sont <strong>locales</strong>.
          Utilisez la section Cloud ci-dessous pour les synchroniser avec votre base Neon permanente.
        </p>
      </div>

      {/* Notification */}
      {message && (
        <div className={`rounded-xl p-4 flex items-start gap-3 text-sm font-medium ${
          message.type === 'success' ? 'bg-green-50 border border-green-200 text-green-800' :
          message.type === 'error'   ? 'bg-red-50 border border-red-200 text-red-800' :
                                       'bg-blue-50 border border-blue-200 text-blue-800'
        }`}>
          {message.type === 'success' ? <CheckCircle className="w-5 h-5 flex-shrink-0" /> :
           message.type === 'error'   ? <AlertTriangle className="w-5 h-5 flex-shrink-0" /> :
                                        <Info className="w-5 h-5 flex-shrink-0" />}
          {message.text}
        </div>
      )}

      {/* ════════════════════════════════════════════════════
          SECTION 1 — SAUVEGARDE LOCALE
      ════════════════════════════════════════════════════ */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
        <div className="p-5 border-b border-gray-100 flex items-center gap-3">
          <div className="bg-blue-100 p-2.5 rounded-xl"><Database className="w-5 h-5 text-blue-600" /></div>
          <div>
            <h2 className="font-bold text-gray-900">Sauvegarde locale (JSON)</h2>
            <p className="text-xs text-gray-500">Export/Import depuis votre navigateur</p>
          </div>
        </div>
        <div className="p-5 space-y-4">
          {/* Stats */}
          <div className="grid grid-cols-3 gap-3">
            <div className="bg-gray-50 rounded-lg p-3 text-center">
              <p className="text-2xl font-bold text-gray-900">{employees.length}</p>
              <p className="text-xs text-gray-500 mt-0.5">Employés</p>
            </div>
            <div className="bg-gray-50 rounded-lg p-3 text-center">
              <p className="text-2xl font-bold text-gray-900">{salaries.length}</p>
              <p className="text-xs text-gray-500 mt-0.5">Bulletins</p>
            </div>
            <div className="bg-gray-50 rounded-lg p-3 text-center">
              <p className="text-2xl font-bold text-gray-900">{(storageSize / 1024).toFixed(1)} KB</p>
              <p className="text-xs text-gray-500 mt-0.5">Taille</p>
            </div>
          </div>

          <div className="grid md:grid-cols-2 gap-4">
            {/* Export */}
            <div className="border border-gray-200 rounded-xl p-4 hover:border-green-300 hover:bg-green-50/30 transition-all">
              <div className="flex items-center gap-2 mb-2">
                <div className="bg-green-100 p-1.5 rounded-lg"><Download className="w-4 h-4 text-green-600" /></div>
                <h3 className="font-semibold text-gray-900 text-sm">Exporter les données (JSON)</h3>
              </div>
              <p className="text-xs text-gray-500 mb-3">Télécharge un fichier JSON complet de toutes vos données.</p>
              <button onClick={handleExport}
                className="w-full bg-green-600 hover:bg-green-700 text-white py-2 rounded-lg text-sm font-medium flex items-center justify-center gap-2 transition-colors">
                <Download className="w-4 h-4" /> Télécharger la sauvegarde
              </button>
            </div>

            {/* Import local */}
            <div className="border border-gray-200 rounded-xl p-4 hover:border-blue-300 hover:bg-blue-50/30 transition-all">
              <div className="flex items-center gap-2 mb-2">
                <div className="bg-blue-100 p-1.5 rounded-lg"><Upload className="w-4 h-4 text-blue-600" /></div>
                <h3 className="font-semibold text-gray-900 text-sm">Importer une sauvegarde (JSON)</h3>
              </div>
              <p className="text-xs text-gray-500 mb-3">Restaure les données dans votre navigateur depuis un JSON.</p>
              <input ref={fileInputRef} type="file" accept=".json" onChange={handleFileSelect} className="hidden" />
              <button onClick={() => fileInputRef.current?.click()}
                className="w-full bg-blue-600 hover:bg-blue-700 text-white py-2 rounded-lg text-sm font-medium flex items-center justify-center gap-2 transition-colors">
                <Upload className="w-4 h-4" /> Choisir un fichier JSON
              </button>
            </div>
          </div>

          {/* Prévisualisation import local */}
          {importPreview && (
            <div className="bg-blue-50 border-2 border-blue-200 rounded-xl p-4 space-y-3">
              <div className="flex items-center gap-2">
                <FileJson className="w-5 h-5 text-blue-600" />
                <h3 className="font-bold text-blue-900 text-sm">Aperçu du fichier</h3>
              </div>
              <div className="grid grid-cols-2 gap-2 text-sm">
                <div className="bg-white rounded-lg p-2">
                  <p className="text-xs text-gray-400">Organisation</p>
                  <p className="font-medium text-sm">{importPreview.organization}</p>
                </div>
                <div className="bg-white rounded-lg p-2">
                  <p className="text-xs text-gray-400">Date d'export</p>
                  <p className="font-medium text-sm">{new Date(importPreview.exportDate).toLocaleString('fr-FR')}</p>
                </div>
                <div className="bg-white rounded-lg p-2 text-center">
                  <p className="text-xl font-bold text-blue-700">{importPreview.employees.length}</p>
                  <p className="text-xs text-gray-400">Employés</p>
                </div>
                <div className="bg-white rounded-lg p-2 text-center">
                  <p className="text-xl font-bold text-blue-700">{importPreview.salaries.length}</p>
                  <p className="text-xs text-gray-400">Bulletins</p>
                </div>
              </div>
              <div className="flex gap-2 flex-wrap">
                <button onClick={() => { if (confirm('⚠️ Remplacer TOUTES les données actuelles ?')) handleImportConfirm('replace'); }}
                  className="flex-1 bg-red-600 hover:bg-red-700 text-white py-2 rounded-lg text-sm font-medium transition-colors">
                  🔄 Remplacer
                </button>
                <button onClick={() => handleImportConfirm('merge')}
                  className="flex-1 bg-green-600 hover:bg-green-700 text-white py-2 rounded-lg text-sm font-medium transition-colors">
                  ➕ Fusionner
                </button>
                <button onClick={cancelImport}
                  className="px-4 py-2 border border-gray-200 rounded-lg text-sm text-gray-600 hover:bg-gray-50 transition-colors">
                  Annuler
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* ════════════════════════════════════════════════════
          SECTION 2 — IMPORT CLOUD (NEON / NETLIFY)
      ════════════════════════════════════════════════════ */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
        <div className="p-5 border-b border-gray-100 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="bg-purple-100 p-2.5 rounded-xl"><Cloud className="w-5 h-5 text-purple-600" /></div>
            <div>
              <h2 className="font-bold text-gray-900">Import Cloud → Base Neon (PostgreSQL)</h2>
              <p className="text-xs text-gray-500">Injecte votre fichier JSON directement dans la base de données cloud</p>
            </div>
          </div>
          <button onClick={checkDbStatus} disabled={checkingDb}
            className="flex items-center gap-2 px-3 py-1.5 bg-gray-50 hover:bg-gray-100 border border-gray-200 rounded-lg text-xs font-medium text-gray-600 transition-colors disabled:opacity-50">
            <RefreshCw className={`w-3.5 h-3.5 ${checkingDb ? 'animate-spin' : ''}`} />
            Tester la connexion
          </button>
        </div>

        <div className="p-5 space-y-5">

          {/* Statut connexion DB */}
          <div className={`rounded-xl p-4 border-2 flex items-start gap-4 ${
            dbStatus === null            ? 'bg-gray-50 border-gray-200' :
            dbStatus.connected           ? 'bg-green-50 border-green-200' :
                                           'bg-red-50 border-red-200'
          }`}>
            <div className={`p-2 rounded-lg flex-shrink-0 ${
              dbStatus === null ? 'bg-gray-200' :
              dbStatus.connected ? 'bg-green-200' : 'bg-red-200'
            }`}>
              {dbStatus === null        ? <Server  className="w-5 h-5 text-gray-500" /> :
               dbStatus.connected       ? <Wifi    className="w-5 h-5 text-green-700" /> :
                                          <WifiOff className="w-5 h-5 text-red-700" />}
            </div>
            <div className="flex-1 min-w-0">
              {dbStatus === null && !checkingDb && (
                <>
                  <p className="font-semibold text-gray-700 text-sm">Connexion non vérifiée</p>
                  <p className="text-xs text-gray-500 mt-0.5">Cliquez sur "Tester la connexion" pour vérifier votre base Neon.</p>
                </>
              )}
              {checkingDb && (
                <p className="font-semibold text-gray-600 text-sm flex items-center gap-2">
                  <RefreshCw className="w-4 h-4 animate-spin" /> Vérification en cours...
                </p>
              )}
              {dbStatus && !checkingDb && dbStatus.connected && (
                <>
                  <p className="font-bold text-green-800 text-sm">✅ Connecté à {dbStatus.database}</p>
                  {dbStatus.stats && (
                    <div className="flex gap-4 mt-2 text-xs text-green-700">
                      <span><strong>{dbStatus.stats.employes}</strong> employés</span>
                      <span><strong>{dbStatus.stats.bulletins}</strong> bulletins</span>
                      <span><strong>{dbStatus.stats.departements}</strong> départements</span>
                    </div>
                  )}
                  <p className="text-xs text-gray-400 mt-1">Vérifié le {dbStatus.checkedAt ? new Date(dbStatus.checkedAt).toLocaleString('fr-FR') : ''}</p>
                </>
              )}
              {dbStatus && !checkingDb && !dbStatus.connected && (
                <>
                  <p className="font-bold text-red-800 text-sm">❌ Connexion échouée</p>
                  <p className="text-xs text-red-600 mt-0.5 break-words">{dbStatus.error}</p>
                </>
              )}
            </div>
          </div>

          {/* Étapes */}
          <div className="space-y-2">
            <h3 className="text-sm font-bold text-gray-700 flex items-center gap-2">
              <ChevronRight className="w-4 h-4 text-purple-600" /> Comment importer votre sauvegarde vers Neon
            </h3>
            <ol className="space-y-2 text-sm text-gray-600 pl-4">
              {[
                { n:1, t:'Assurez-vous que votre base Neon est prête (schema.sql exécuté)' },
                { n:2, t:'Vérifiez que NETLIFY_DATABASE_URL est définie dans vos variables Netlify' },
                { n:3, t:'Testez la connexion avec le bouton ci-dessus' },
                { n:4, t:'Chargez votre fichier JSON de sauvegarde DCS' },
                { n:5, t:'Cliquez sur "Envoyer vers Neon" — l\'import s\'effectue en toute sécurité (upsert)' },
              ].map(({ n, t }) => (
                <li key={n} className="flex gap-3 items-start">
                  <span className="flex-shrink-0 w-5 h-5 bg-purple-100 text-purple-700 rounded-full flex items-center justify-center text-xs font-bold">{n}</span>
                  <span>{t}</span>
                </li>
              ))}
            </ol>
          </div>

          {/* Zone d'import Cloud */}
          <div className="border-2 border-dashed border-purple-200 rounded-xl p-5 bg-purple-50/30 space-y-4">
            <div className="flex items-center justify-between flex-wrap gap-3">
              <div>
                <p className="font-semibold text-gray-800 text-sm">Fichier de sauvegarde JSON</p>
                <p className="text-xs text-gray-500">Sélectionnez votre fichier DCS_Sauvegarde_AAAA-MM-JJ.json</p>
              </div>
              <input ref={cloudFileRef} type="file" accept=".json" onChange={handleCloudFileSelect} className="hidden" />
              <button onClick={() => cloudFileRef.current?.click()}
                className="flex items-center gap-2 px-4 py-2 bg-white border border-purple-300 hover:bg-purple-50 text-purple-700 rounded-lg text-sm font-medium transition-colors">
                <FileJson className="w-4 h-4" /> Choisir le fichier JSON
              </button>
            </div>

            {/* Aperçu du fichier Cloud */}
            {cloudPreview && (
              <div className="bg-white rounded-lg border border-purple-200 p-4 space-y-3">
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-center">
                  <div>
                    <p className="text-xs text-gray-400">Organisation</p>
                    <p className="text-sm font-semibold text-gray-800 truncate">{cloudPreview.organization}</p>
                  </div>
                  <div>
                    <p className="text-xs text-gray-400">Date export</p>
                    <p className="text-sm font-semibold text-gray-800">{new Date(cloudPreview.exportDate).toLocaleDateString('fr-FR')}</p>
                  </div>
                  <div>
                    <p className="text-xs text-gray-400">Employés</p>
                    <p className="text-2xl font-bold text-purple-700">{cloudPreview.employees.length}</p>
                  </div>
                  <div>
                    <p className="text-xs text-gray-400">Bulletins</p>
                    <p className="text-2xl font-bold text-purple-700">{cloudPreview.salaries.length}</p>
                  </div>
                </div>

                <div className="bg-amber-50 border border-amber-200 rounded-lg p-3 text-xs text-amber-800">
                  <strong>ℹ️ Mode Upsert sécurisé :</strong> Si un employé ou un bulletin existe déjà en base (même matricule / même mois),
                  il sera <strong>mis à jour</strong> sans créer de doublon. Aucune donnée existante ne sera supprimée.
                </div>

                <button
                  onClick={handleCloudImport}
                  disabled={importing || !dbStatus?.connected}
                  className="w-full bg-purple-600 hover:bg-purple-700 disabled:bg-gray-300 disabled:cursor-not-allowed text-white py-3 rounded-xl text-sm font-bold flex items-center justify-center gap-3 transition-colors">
                  {importing
                    ? <><RefreshCw className="w-5 h-5 animate-spin" /> Import en cours — veuillez patienter...</>
                    : <><Cloud className="w-5 h-5" /> Envoyer vers Neon ({cloudPreview.employees.length} employés + {cloudPreview.salaries.length} bulletins)</>
                  }
                </button>

                {!dbStatus?.connected && (
                  <p className="text-xs text-center text-red-500">
                    ⚠️ La connexion Neon n'est pas établie. Testez d'abord la connexion.
                  </p>
                )}
              </div>
            )}
          </div>

          {/* Résultat de l'import */}
          {importResult && (
            <div className={`rounded-xl border-2 p-5 space-y-3 ${
              importResult.success ? 'bg-green-50 border-green-200' : 'bg-red-50 border-red-200'
            }`}>
              <h3 className={`font-bold text-base flex items-center gap-2 ${importResult.success ? 'text-green-800' : 'text-red-800'}`}>
                {importResult.success
                  ? <><CheckCircle className="w-5 h-5" /> Import réussi dans Neon !</>
                  : <><AlertTriangle className="w-5 h-5" /> Import échoué</>
                }
              </h3>

              {importResult.success && importResult.stats && (
                <div className="grid grid-cols-2 gap-4">
                  {/* Employés */}
                  <div className="bg-white rounded-lg p-3 border border-green-100">
                    <p className="text-xs font-bold text-gray-600 mb-2 uppercase tracking-wide">👥 Employés</p>
                    <div className="space-y-1 text-sm">
                      <div className="flex justify-between"><span className="text-gray-500">Total traités</span><span className="font-bold">{importResult.stats.employes.total}</span></div>
                      <div className="flex justify-between"><span className="text-green-600">Insérés</span><span className="font-bold text-green-700">{importResult.stats.employes.insérés}</span></div>
                      <div className="flex justify-between"><span className="text-blue-600">Mis à jour</span><span className="font-bold text-blue-700">{importResult.stats.employes.mis_à_jour}</span></div>
                      <div className="flex justify-between"><span className="text-gray-400">Ignorés</span><span className="font-bold text-gray-500">{importResult.stats.employes.ignorés}</span></div>
                    </div>
                  </div>
                  {/* Bulletins */}
                  <div className="bg-white rounded-lg p-3 border border-green-100">
                    <p className="text-xs font-bold text-gray-600 mb-2 uppercase tracking-wide">📄 Bulletins de paie</p>
                    <div className="space-y-1 text-sm">
                      <div className="flex justify-between"><span className="text-gray-500">Total traités</span><span className="font-bold">{importResult.stats.bulletins.total}</span></div>
                      <div className="flex justify-between"><span className="text-green-600">Insérés</span><span className="font-bold text-green-700">{importResult.stats.bulletins.insérés}</span></div>
                      <div className="flex justify-between"><span className="text-blue-600">Mis à jour</span><span className="font-bold text-blue-700">{importResult.stats.bulletins.mis_à_jour}</span></div>
                      <div className="flex justify-between"><span className="text-gray-400">Ignorés</span><span className="font-bold text-gray-500">{importResult.stats.bulletins.ignorés}</span></div>
                    </div>
                  </div>
                </div>
              )}

              {importResult.error && (
                <div className="bg-white rounded-lg p-3 border border-red-100 text-sm text-red-700">
                  <strong>Erreur :</strong> {importResult.error}
                  {importResult.detail && <p className="mt-1 text-xs text-red-500">{importResult.detail}</p>}
                </div>
              )}

              {importResult.erreurs && importResult.erreurs.length > 0 && (
                <details className="bg-white rounded-lg border border-amber-200 p-3">
                  <summary className="text-sm font-semibold text-amber-700 cursor-pointer">
                    ⚠️ {importResult.erreurs.length} avertissement(s) — cliquer pour voir
                  </summary>
                  <ul className="mt-2 space-y-1">
                    {importResult.erreurs.map((e, i) => (
                      <li key={i} className="text-xs text-gray-600 flex gap-2">
                        <span className="text-amber-500 flex-shrink-0">•</span>{e}
                      </li>
                    ))}
                  </ul>
                </details>
              )}
            </div>
          )}
        </div>
      </div>

      {/* ════════════════════════════════════════════════════
          SECTION 3 — GUIDE TECHNIQUE
      ════════════════════════════════════════════════════ */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-5">
        <div className="flex items-center gap-3 mb-4">
          <div className="bg-gray-100 p-2 rounded-lg"><Shield className="w-5 h-5 text-gray-600" /></div>
          <h3 className="font-bold text-gray-900">Guide de configuration Netlify + Neon</h3>
        </div>
        <div className="space-y-3 text-sm text-gray-700">
          {[
            { label: 'Neon', text: 'Créez votre base PostgreSQL sur neon.tech, puis exécutez le fichier schema.sql dans l\'éditeur SQL.' },
            { label: 'Netlify', text: 'Dans Site Settings → Environment Variables, ajoutez NETLIFY_DATABASE_URL avec votre connection string Neon (format : postgresql://user:pass@host/db?sslmode=require).' },
            { label: 'Déploiement', text: 'Déclenchez un nouveau déploiement Netlify après avoir ajouté la variable. Les Netlify Functions seront automatiquement actives.' },
            { label: 'Import', text: 'Ouvrez votre site Netlify → Paramètres → Testez la connexion → Choisissez votre JSON → Envoyer vers Neon.' },
          ].map(({ label, text }) => (
            <div key={label} className="flex gap-3 items-start p-3 bg-gray-50 rounded-lg">
              <span className="flex-shrink-0 text-xs font-bold bg-gray-200 text-gray-700 px-2 py-0.5 rounded-full">{label}</span>
              <p className="text-xs text-gray-600">{text}</p>
            </div>
          ))}
        </div>
        <div className="mt-4 bg-blue-50 border border-blue-100 rounded-lg p-3 text-xs text-blue-800">
          💡 <strong>Important :</strong> L'import utilise le mode <strong>upsert</strong> — vous pouvez relancer l'import plusieurs fois sans créer de doublons. C'est idempotent et 100% sûr.
        </div>
      </div>
    </div>
  );
}
