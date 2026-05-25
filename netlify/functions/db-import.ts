/**
 * Netlify Function : db-import
 * POST /api/db-import
 *
 * Reçoit le JSON de sauvegarde DCS et l'injecte dans PostgreSQL (Neon).
 * Utilise @netlify/neon qui lit automatiquement NETLIFY_DATABASE_URL.
 */

import { neon } from '@netlify/neon';
import type { Handler, HandlerEvent } from '@netlify/functions';

// ─── Types identiques à src/types.ts ────────────────────────
interface Employee {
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

interface SalaryRecord {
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
}

interface BackupPayload {
  version: string;
  exportDate: string;
  organization: string;
  employees: Employee[];
  salaries: SalaryRecord[];
}

// ─── Utilitaire : valeur nulle si chaîne vide ───────────────
const nullIfEmpty = (v: string | null | undefined) =>
  v && v.trim() !== '' ? v.trim() : null;

const parseDate = (d: string | null | undefined): string | null => {
  if (!d) return null;
  const date = new Date(d);
  return isNaN(date.getTime()) ? null : date.toISOString().split('T')[0];
};

// ─── Handler principal ───────────────────────────────────────
export const handler: Handler = async (event: HandlerEvent) => {
  // CORS
  const headers = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Content-Type': 'application/json',
  };

  if (event.httpMethod === 'OPTIONS') {
    return { statusCode: 204, headers, body: '' };
  }

  if (event.httpMethod !== 'POST') {
    return {
      statusCode: 405,
      headers,
      body: JSON.stringify({ error: 'Méthode non autorisée. Utilisez POST.' }),
    };
  }

  // Vérification de la variable d'environnement
  if (!process.env.NETLIFY_DATABASE_URL && !process.env.DATABASE_URL) {
    return {
      statusCode: 500,
      headers,
      body: JSON.stringify({
        error: 'Variable NETLIFY_DATABASE_URL ou DATABASE_URL manquante dans les variables d\'environnement Netlify.',
      }),
    };
  }

  // Connexion Neon
  const sql = process.env.NETLIFY_DATABASE_URL
    ? neon()
    : neon(process.env.DATABASE_URL!);

  try {
    // ── Parse du body ──────────────────────────────────────
    if (!event.body) {
      return {
        statusCode: 400,
        headers,
        body: JSON.stringify({ error: 'Corps de la requête vide.' }),
      };
    }

    const payload: BackupPayload = JSON.parse(event.body);

    if (!payload.employees || !Array.isArray(payload.employees)) {
      return {
        statusCode: 400,
        headers,
        body: JSON.stringify({ error: 'Format invalide : employees manquant ou incorrect.' }),
      };
    }
    if (!payload.salaries || !Array.isArray(payload.salaries)) {
      return {
        statusCode: 400,
        headers,
        body: JSON.stringify({ error: 'Format invalide : salaries manquant ou incorrect.' }),
      };
    }

    const { employees, salaries } = payload;

    // ── Compteurs de résultats ─────────────────────────────
    let empInserted = 0;
    let empUpdated  = 0;
    let empSkipped  = 0;
    let salInserted = 0;
    let salUpdated  = 0;
    let salSkipped  = 0;
    const errors: string[] = [];

    // ══════════════════════════════════════════════════════
    // 1. IMPORT DES EMPLOYÉS
    //    Upsert par matricule : si existe → UPDATE, sinon INSERT
    // ══════════════════════════════════════════════════════
    for (const emp of employees) {
      try {
        if (!emp.matricule || !emp.firstName || !emp.lastName) {
          empSkipped++;
          errors.push(`Employé ignoré (données incomplètes) : ${JSON.stringify(emp).substring(0, 80)}`);
          continue;
        }

        // Résoudre le département_id depuis le nom
        let deptId: string | null = null;
        if (emp.departement) {
          const deptResult = await sql`
            SELECT id FROM departements
            WHERE LOWER(nom) = LOWER(${emp.departement})
            LIMIT 1
          `;
          if (deptResult.length > 0) {
            deptId = deptResult[0].id as string;
          } else {
            // Créer le département s'il n'existe pas
            const newDept = await sql`
              INSERT INTO departements (nom)
              VALUES (${emp.departement})
              ON CONFLICT (nom) DO UPDATE SET nom = EXCLUDED.nom
              RETURNING id
            `;
            deptId = newDept[0].id as string;
          }
        }

        // Vérifier si l'employé existe déjà (par matricule)
        const existing = await sql`
          SELECT id FROM employes WHERE matricule = ${emp.matricule} LIMIT 1
        `;

        if (existing.length > 0) {
          // UPDATE
          await sql`
            UPDATE employes SET
              prenom          = ${emp.firstName},
              nom             = ${emp.lastName},
              cin             = ${nullIfEmpty(emp.cin)},
              email           = ${nullIfEmpty(emp.email)},
              telephone       = ${nullIfEmpty(emp.telephone)},
              poste           = ${nullIfEmpty(emp.poste)},
              departement_id  = ${deptId},
              date_embauche   = ${parseDate(emp.dateEmbauche)},
              date_depart     = ${parseDate(emp.dateDepart)},
              statut          = ${emp.statut}::statut_employe,
              salaire_base    = ${emp.salaireBase || 0},
              updated_at      = NOW()
            WHERE matricule = ${emp.matricule}
          `;
          empUpdated++;
        } else {
          // INSERT
          await sql`
            INSERT INTO employes (
              matricule, prenom, nom, cin, email, telephone,
              poste, departement_id, date_embauche, date_depart,
              statut, salaire_base
            ) VALUES (
              ${emp.matricule},
              ${emp.firstName},
              ${emp.lastName},
              ${nullIfEmpty(emp.cin)},
              ${nullIfEmpty(emp.email)},
              ${nullIfEmpty(emp.telephone)},
              ${nullIfEmpty(emp.poste)},
              ${deptId},
              ${parseDate(emp.dateEmbauche)},
              ${parseDate(emp.dateDepart)},
              ${emp.statut}::statut_employe,
              ${emp.salaireBase || 0}
            )
          `;
          empInserted++;
        }
      } catch (err) {
        empSkipped++;
        errors.push(`Erreur employé ${emp.matricule} : ${(err as Error).message}`);
      }
    }

    // ══════════════════════════════════════════════════════
    // 2. IMPORT DES BULLETINS DE PAIE
    //    Upsert par (employe_id_db, annee, mois)
    //    On résout l'employe_id JSON → id PostgreSQL via matricule
    // ══════════════════════════════════════════════════════

    // Construire un Map jsonId → matricule depuis le JSON
    const empIdToMatricule = new Map<string, string>(
      employees.map(e => [e.id, e.matricule])
    );

    for (const sal of salaries) {
      try {
        // Résoudre matricule depuis l'ID JSON
        const matricule = empIdToMatricule.get(sal.employeeId);
        if (!matricule) {
          salSkipped++;
          errors.push(`Bulletin ignoré : employeeId inconnu ${sal.employeeId}`);
          continue;
        }

        // Trouver l'id PostgreSQL de l'employé
        const empRow = await sql`
          SELECT id FROM employes WHERE matricule = ${matricule} LIMIT 1
        `;
        if (empRow.length === 0) {
          salSkipped++;
          errors.push(`Bulletin ignoré : employé ${matricule} introuvable en base`);
          continue;
        }
        const empDbId = empRow[0].id as string;

        // Vérifier si le bulletin existe déjà
        const existingBul = await sql`
          SELECT id FROM bulletins_paie
          WHERE employe_id = ${empDbId}
            AND annee = ${sal.year}
            AND mois  = ${sal.month}
          LIMIT 1
        `;

        if (existingBul.length > 0) {
          // UPDATE
          await sql`
            UPDATE bulletins_paie SET
              salaire_brut    = ${sal.salaireBrut  || 0},
              primes          = ${sal.primes       || 0},
              cnss            = ${sal.cnss         || 0},
              irpp            = ${sal.irpp         || 0},
              css             = ${sal.css          || 0},
              retenues_autres = ${sal.retenues     || 0},
              salaire_net     = ${sal.salaireNet   || 0},
              updated_at      = NOW()
            WHERE employe_id = ${empDbId}
              AND annee = ${sal.year}
              AND mois  = ${sal.month}
          `;
          salUpdated++;
        } else {
          // INSERT
          await sql`
            INSERT INTO bulletins_paie (
              employe_id, annee, mois,
              salaire_brut, primes,
              cnss, irpp, css, retenues_autres, salaire_net
            ) VALUES (
              ${empDbId},
              ${sal.year},
              ${sal.month},
              ${sal.salaireBrut  || 0},
              ${sal.primes       || 0},
              ${sal.cnss         || 0},
              ${sal.irpp         || 0},
              ${sal.css          || 0},
              ${sal.retenues     || 0},
              ${sal.salaireNet   || 0}
            )
          `;
          salInserted++;
        }
      } catch (err) {
        salSkipped++;
        errors.push(`Erreur bulletin ${sal.employeeId} ${sal.year}/${sal.month} : ${(err as Error).message}`);
      }
    }

    // ── Réponse finale ─────────────────────────────────────
    return {
      statusCode: 200,
      headers,
      body: JSON.stringify({
        success: true,
        message: 'Import terminé avec succès.',
        stats: {
          employes: {
            total:    employees.length,
            insérés:  empInserted,
            mis_à_jour: empUpdated,
            ignorés:  empSkipped,
          },
          bulletins: {
            total:    salaries.length,
            insérés:  salInserted,
            mis_à_jour: salUpdated,
            ignorés:  salSkipped,
          },
        },
        erreurs: errors.length > 0 ? errors : null,
      }),
    };
  } catch (err) {
    console.error('[db-import] Erreur critique :', err);
    return {
      statusCode: 500,
      headers,
      body: JSON.stringify({
        success: false,
        error: 'Erreur interne du serveur.',
        detail: (err as Error).message,
      }),
    };
  }
};
