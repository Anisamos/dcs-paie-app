/**
 * Netlify Function : db-status
 * GET /api/db-status
 *
 * Vérifie la connexion à la base Neon et retourne les compteurs.
 */

import { neon } from '@netlify/neon';
import type { Handler } from '@netlify/functions';

export const handler: Handler = async () => {
  const headers = {
    'Access-Control-Allow-Origin': '*',
    'Content-Type': 'application/json',
  };

  if (!process.env.NETLIFY_DATABASE_URL && !process.env.DATABASE_URL) {
    return {
      statusCode: 500,
      headers,
      body: JSON.stringify({
        connected: false,
        error: 'Variable NETLIFY_DATABASE_URL ou DATABASE_URL manquante.',
      }),
    };
  }

  try {
    const sql = process.env.NETLIFY_DATABASE_URL
      ? neon()
      : neon(process.env.DATABASE_URL!);

    const [empCount]  = await sql`SELECT COUNT(*)::int AS total FROM employes`;
    const [salCount]  = await sql`SELECT COUNT(*)::int AS total FROM bulletins_paie`;
    const [deptCount] = await sql`SELECT COUNT(*)::int AS total FROM departements`;

    // Dernière connexion
    await sql`
      UPDATE utilisateurs SET derniere_cnx = NOW()
      WHERE email = 'rh@dcs.tn'
    `;

    return {
      statusCode: 200,
      headers,
      body: JSON.stringify({
        connected: true,
        database: 'Neon PostgreSQL',
        stats: {
          employes:   empCount.total,
          bulletins:  salCount.total,
          departements: deptCount.total,
        },
        checkedAt: new Date().toISOString(),
      }),
    };
  } catch (err) {
    return {
      statusCode: 500,
      headers,
      body: JSON.stringify({
        connected: false,
        error: (err as Error).message,
      }),
    };
  }
};
