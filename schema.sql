-- ============================================================
--  DCS — Danseurs Citoyens Sud
--  Schéma PostgreSQL — Gestion RH & Paie
--  Version : 1.0
--  Date    : 2026
-- ============================================================

-- ────────────────────────────────────────────────────────────
-- 0. EXTENSIONS
-- ────────────────────────────────────────────────────────────
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";   -- uuid_generate_v4()
CREATE EXTENSION IF NOT EXISTS "pgcrypto";    -- crypt() pour les mots de passe futurs


-- ────────────────────────────────────────────────────────────
-- 1. ÉNUMÉRATIONS (TYPES)
-- ────────────────────────────────────────────────────────────

CREATE TYPE statut_employe AS ENUM ('actif', 'inactif');

CREATE TYPE type_contrat AS ENUM (
  'CDI',
  'CDD',
  'Temps partiel',
  'Bénévole',
  'Stage',
  'Autre'
);

CREATE TYPE type_mouvement AS ENUM ('entree', 'sortie');

CREATE TYPE type_document AS ENUM (
  'contrat',
  'avenant',
  'attestation',
  'bulletin_paie',
  'autre'
);


-- ────────────────────────────────────────────────────────────
-- 2. TABLE : departements
-- ────────────────────────────────────────────────────────────
CREATE TABLE departements (
  id          UUID        PRIMARY KEY DEFAULT uuid_generate_v4(),
  nom         VARCHAR(100) NOT NULL UNIQUE,
  description TEXT,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

COMMENT ON TABLE departements IS 'Départements de l''association DCS';

INSERT INTO departements (nom) VALUES
  ('Direction'),
  ('Administration'),
  ('Artistique'),
  ('Communication'),
  ('Projets'),
  ('Technique'),
  ('Finance'),
  ('Ressources Humaines'),
  ('Logistique');


-- ────────────────────────────────────────────────────────────
-- 3. TABLE : employes
-- ────────────────────────────────────────────────────────────
CREATE TABLE employes (
  id               UUID          PRIMARY KEY DEFAULT uuid_generate_v4(),
  matricule        VARCHAR(20)   NOT NULL UNIQUE,
  prenom           VARCHAR(100)  NOT NULL,
  nom              VARCHAR(100)  NOT NULL,
  cin              VARCHAR(20),
  email            VARCHAR(150),
  telephone        VARCHAR(30),
  poste            VARCHAR(150),
  departement_id   UUID          REFERENCES departements(id) ON DELETE SET NULL,
  type_contrat     type_contrat  NOT NULL DEFAULT 'CDI',
  date_embauche    DATE          NOT NULL,
  date_depart      DATE,
  motif_depart     TEXT,
  statut           statut_employe NOT NULL DEFAULT 'actif',
  salaire_base     NUMERIC(12,3) NOT NULL DEFAULT 0,
  rib              VARCHAR(30),
  adresse          TEXT,
  date_naissance   DATE,
  lieu_naissance   VARCHAR(100),
  nationalite      VARCHAR(60)   DEFAULT 'Tunisienne',
  created_at       TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
  updated_at       TIMESTAMPTZ   NOT NULL DEFAULT NOW(),

  CONSTRAINT chk_dates        CHECK (date_depart IS NULL OR date_depart >= date_embauche),
  CONSTRAINT chk_salaire_base CHECK (salaire_base >= 0)
);

COMMENT ON TABLE  employes               IS 'Registre complet des employés de l''association DCS';
COMMENT ON COLUMN employes.matricule     IS 'Identifiant unique RH ex: DCS001';
COMMENT ON COLUMN employes.salaire_base  IS 'Salaire brut mensuel de référence en TND';
COMMENT ON COLUMN employes.rib           IS 'Relevé d''Identité Bancaire pour le virement';

CREATE INDEX idx_employes_statut        ON employes(statut);
CREATE INDEX idx_employes_departement   ON employes(departement_id);
CREATE INDEX idx_employes_date_embauche ON employes(date_embauche);
CREATE INDEX idx_employes_matricule     ON employes(matricule);


-- ────────────────────────────────────────────────────────────
-- 4. TABLE : bulletins_paie
-- ────────────────────────────────────────────────────────────
CREATE TABLE bulletins_paie (
  id              UUID          PRIMARY KEY DEFAULT uuid_generate_v4(),
  employe_id      UUID          NOT NULL REFERENCES employes(id) ON DELETE CASCADE,
  annee           SMALLINT      NOT NULL CHECK (annee BETWEEN 2000 AND 2100),
  mois            SMALLINT      NOT NULL CHECK (mois  BETWEEN 1    AND 12),

  -- Rémunération brute
  salaire_brut    NUMERIC(12,3) NOT NULL DEFAULT 0,
  primes          NUMERIC(12,3) NOT NULL DEFAULT 0,

  -- Cotisations sociales (part salariale)
  cnss            NUMERIC(12,3) NOT NULL DEFAULT 0,   -- 9,68 % du brut
  irpp            NUMERIC(12,3) NOT NULL DEFAULT 0,   -- barème progressif
  css             NUMERIC(12,3) NOT NULL DEFAULT 0,   -- 0,50 % du brut

  -- Autres retenues (avances, absences...)
  retenues_autres NUMERIC(12,3) NOT NULL DEFAULT 0,

  -- Salaire net à payer
  salaire_net     NUMERIC(12,3) NOT NULL DEFAULT 0,

  -- Méta
  valide          BOOLEAN       NOT NULL DEFAULT TRUE,
  note            TEXT,
  created_at      TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ   NOT NULL DEFAULT NOW(),

  -- Un seul bulletin par employé et par mois
  CONSTRAINT uq_bulletin_employe_mois UNIQUE (employe_id, annee, mois),

  CONSTRAINT chk_salaire_brut  CHECK (salaire_brut  >= 0),
  CONSTRAINT chk_primes        CHECK (primes        >= 0),
  CONSTRAINT chk_cnss          CHECK (cnss          >= 0),
  CONSTRAINT chk_css           CHECK (css           >= 0),
  CONSTRAINT chk_salaire_net   CHECK (salaire_net   >= 0)
);

COMMENT ON TABLE  bulletins_paie             IS 'Bulletins de paie mensuels — saisie manuelle des montants';
COMMENT ON COLUMN bulletins_paie.cnss        IS 'CNSS salariale 9,68 % (saisie manuelle)';
COMMENT ON COLUMN bulletins_paie.irpp        IS 'IRPP selon barème progressif tunisien (saisie manuelle)';
COMMENT ON COLUMN bulletins_paie.css         IS 'CSS 0,50 % (saisie manuelle)';
COMMENT ON COLUMN bulletins_paie.salaire_net IS 'Montant net à virer à l''employé';

CREATE INDEX idx_bulletins_employe    ON bulletins_paie(employe_id);
CREATE INDEX idx_bulletins_annee_mois ON bulletins_paie(annee, mois);
CREATE INDEX idx_bulletins_annee      ON bulletins_paie(annee);


-- ────────────────────────────────────────────────────────────
-- 5. TABLE : mouvements_personnel
--    Historique entrées / sorties pour le calcul du turnover
-- ────────────────────────────────────────────────────────────
CREATE TABLE mouvements_personnel (
  id            UUID              PRIMARY KEY DEFAULT uuid_generate_v4(),
  employe_id    UUID              NOT NULL REFERENCES employes(id) ON DELETE CASCADE,
  type          type_mouvement    NOT NULL,
  date_mouv     DATE              NOT NULL,
  motif         TEXT,
  created_at    TIMESTAMPTZ       NOT NULL DEFAULT NOW()
);

COMMENT ON TABLE mouvements_personnel IS 'Historique des entrées et sorties pour le calcul du turnover mensuel';

CREATE INDEX idx_mouvements_employe ON mouvements_personnel(employe_id);
CREATE INDEX idx_mouvements_date    ON mouvements_personnel(date_mouv);
CREATE INDEX idx_mouvements_type    ON mouvements_personnel(type);


-- ────────────────────────────────────────────────────────────
-- 6. TABLE : taux_cotisations
--    Paramètres des taux — modifiables sans toucher au code
-- ────────────────────────────────────────────────────────────
CREATE TABLE taux_cotisations (
  id            UUID          PRIMARY KEY DEFAULT uuid_generate_v4(),
  code          VARCHAR(20)   NOT NULL UNIQUE,  -- 'CNSS', 'CSS', etc.
  libelle       VARCHAR(100)  NOT NULL,
  taux          NUMERIC(6,4)  NOT NULL,          -- ex: 0.0968 pour 9,68 %
  date_debut    DATE          NOT NULL,
  date_fin      DATE,                            -- NULL = taux encore en vigueur
  created_at    TIMESTAMPTZ   NOT NULL DEFAULT NOW(),

  CONSTRAINT chk_taux_positif CHECK (taux >= 0),
  CONSTRAINT chk_dates_taux   CHECK (date_fin IS NULL OR date_fin > date_debut)
);

COMMENT ON TABLE taux_cotisations IS 'Historique des taux légaux de cotisations sociales (CNSS, CSS, IRPP...)';

-- Taux actuellement en vigueur
INSERT INTO taux_cotisations (code, libelle, taux, date_debut) VALUES
  ('CNSS_SAL',  'CNSS part salariale',                  0.0968, '2024-01-01'),
  ('CSS',       'Contribution Sociale de Solidarité',   0.0050, '2024-01-01'),
  ('CNSS_PATR', 'CNSS part patronale',                  0.1672, '2024-01-01');


-- ────────────────────────────────────────────────────────────
-- 7. TABLE : bareme_irpp
--    Tranches IRPP tunisien (barème annuel)
-- ────────────────────────────────────────────────────────────
CREATE TABLE bareme_irpp (
  id              UUID          PRIMARY KEY DEFAULT uuid_generate_v4(),
  annee           SMALLINT      NOT NULL,
  tranche_min     NUMERIC(12,3) NOT NULL,   -- revenu annuel minimum de la tranche
  tranche_max     NUMERIC(12,3),            -- NULL = tranche supérieure sans plafond
  taux            NUMERIC(5,4)  NOT NULL,   -- ex: 0.26 pour 26 %
  created_at      TIMESTAMPTZ   NOT NULL DEFAULT NOW(),

  CONSTRAINT chk_bareme_taux CHECK (taux BETWEEN 0 AND 1)
);

COMMENT ON TABLE bareme_irpp IS 'Barème progressif tunisien de l''IRPP (tranches annuelles)';

-- Barème IRPP 2024 (revenus annuels en TND)
INSERT INTO bareme_irpp (annee, tranche_min, tranche_max, taux) VALUES
  (2024,     0.000,  5000.000, 0.0000),
  (2024,  5000.001, 20000.000, 0.2600),
  (2024, 20000.001, 30000.000, 0.2800),
  (2024, 30000.001, 50000.000, 0.3200),
  (2024, 50000.001,       NULL, 0.3500);


-- ────────────────────────────────────────────────────────────
-- 8. TABLE : conges
--    Suivi des congés et absences
-- ────────────────────────────────────────────────────────────
CREATE TABLE conges (
  id            UUID          PRIMARY KEY DEFAULT uuid_generate_v4(),
  employe_id    UUID          NOT NULL REFERENCES employes(id) ON DELETE CASCADE,
  type_conge    VARCHAR(60)   NOT NULL,  -- 'Annuel', 'Maladie', 'Maternité', 'Sans solde'...
  date_debut    DATE          NOT NULL,
  date_fin      DATE          NOT NULL,
  nb_jours      SMALLINT      NOT NULL CHECK (nb_jours > 0),
  approuve      BOOLEAN       NOT NULL DEFAULT FALSE,
  note          TEXT,
  created_at    TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
  updated_at    TIMESTAMPTZ   NOT NULL DEFAULT NOW(),

  CONSTRAINT chk_dates_conge CHECK (date_fin >= date_debut)
);

COMMENT ON TABLE conges IS 'Gestion des congés et absences des employés';

CREATE INDEX idx_conges_employe ON conges(employe_id);
CREATE INDEX idx_conges_dates   ON conges(date_debut, date_fin);


-- ────────────────────────────────────────────────────────────
-- 9. TABLE : documents
--    Fichiers liés aux employés (contrats, attestations…)
-- ────────────────────────────────────────────────────────────
CREATE TABLE documents (
  id            UUID           PRIMARY KEY DEFAULT uuid_generate_v4(),
  employe_id    UUID           NOT NULL REFERENCES employes(id) ON DELETE CASCADE,
  type_doc      type_document  NOT NULL,
  titre         VARCHAR(200)   NOT NULL,
  url_fichier   TEXT,          -- URL de stockage (Supabase Storage, S3, etc.)
  date_doc      DATE,
  created_at    TIMESTAMPTZ    NOT NULL DEFAULT NOW()
);

COMMENT ON TABLE documents IS 'Documents RH liés aux employés (contrats, bulletins PDF, attestations...)';

CREATE INDEX idx_documents_employe ON documents(employe_id);


-- ────────────────────────────────────────────────────────────
-- 10. TABLE : utilisateurs
--     Accès sécurisé à l'application
-- ────────────────────────────────────────────────────────────
CREATE TABLE utilisateurs (
  id            UUID          PRIMARY KEY DEFAULT uuid_generate_v4(),
  email         VARCHAR(150)  NOT NULL UNIQUE,
  nom_complet   VARCHAR(200)  NOT NULL,
  role          VARCHAR(30)   NOT NULL DEFAULT 'lecteur',  -- 'admin', 'rh', 'lecteur'
  actif         BOOLEAN       NOT NULL DEFAULT TRUE,
  derniere_cnx  TIMESTAMPTZ,
  created_at    TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
  updated_at    TIMESTAMPTZ   NOT NULL DEFAULT NOW(),

  CONSTRAINT chk_role CHECK (role IN ('admin', 'rh', 'lecteur'))
);

COMMENT ON TABLE utilisateurs IS 'Comptes utilisateurs autorisés à accéder à l''application DCS RH';

INSERT INTO utilisateurs (email, nom_complet, role) VALUES
  ('rh@dcs.tn', 'Responsable RH - DCS', 'admin');


-- ────────────────────────────────────────────────────────────
-- 11. TABLE : journal_audit
--     Traçabilité de toutes les modifications
-- ────────────────────────────────────────────────────────────
CREATE TABLE journal_audit (
  id              UUID          PRIMARY KEY DEFAULT uuid_generate_v4(),
  utilisateur_id  UUID          REFERENCES utilisateurs(id) ON DELETE SET NULL,
  table_cible     VARCHAR(60)   NOT NULL,
  enregistrement_id UUID,
  action          VARCHAR(10)   NOT NULL CHECK (action IN ('INSERT','UPDATE','DELETE')),
  anciennes_vals  JSONB,
  nouvelles_vals  JSONB,
  created_at      TIMESTAMPTZ   NOT NULL DEFAULT NOW()
);

COMMENT ON TABLE journal_audit IS 'Journal d''audit — trace toutes les modifications critiques (paie, employés)';

CREATE INDEX idx_audit_table    ON journal_audit(table_cible);
CREATE INDEX idx_audit_date     ON journal_audit(created_at);
CREATE INDEX idx_audit_user     ON journal_audit(utilisateur_id);


-- ────────────────────────────────────────────────────────────
-- 12. VUES ANALYTIQUES
-- ────────────────────────────────────────────────────────────

-- Vue : masse salariale mensuelle
CREATE OR REPLACE VIEW v_masse_salariale_mensuelle AS
SELECT
  bp.annee,
  bp.mois,
  COUNT(bp.id)                            AS nb_bulletins,
  SUM(bp.salaire_brut + bp.primes)        AS total_brut,
  SUM(bp.cnss)                            AS total_cnss,
  SUM(bp.irpp)                            AS total_irpp,
  SUM(bp.css)                             AS total_css,
  SUM(bp.retenues_autres)                 AS total_retenues,
  SUM(bp.salaire_net)                     AS total_net
FROM bulletins_paie bp
WHERE bp.valide = TRUE
GROUP BY bp.annee, bp.mois
ORDER BY bp.annee, bp.mois;

COMMENT ON VIEW v_masse_salariale_mensuelle IS 'Agrégats mensuels de la masse salariale';


-- Vue : fiche annuelle par employé
CREATE OR REPLACE VIEW v_recap_annuel_employe AS
SELECT
  e.id               AS employe_id,
  e.matricule,
  e.prenom || ' ' || e.nom AS nom_complet,
  e.poste,
  d.nom              AS departement,
  e.statut,
  bp.annee,
  COUNT(bp.id)                            AS mois_travailles,
  SUM(bp.salaire_brut)                    AS total_brut,
  SUM(bp.primes)                          AS total_primes,
  SUM(bp.cnss)                            AS total_cnss,
  SUM(bp.irpp)                            AS total_irpp,
  SUM(bp.css)                             AS total_css,
  SUM(bp.retenues_autres)                 AS total_retenues,
  SUM(bp.salaire_net)                     AS total_net
FROM employes e
LEFT JOIN departements d    ON d.id = e.departement_id
LEFT JOIN bulletins_paie bp ON bp.employe_id = e.id AND bp.valide = TRUE
GROUP BY e.id, e.matricule, e.prenom, e.nom, e.poste, d.nom, e.statut, bp.annee
ORDER BY bp.annee, e.matricule;

COMMENT ON VIEW v_recap_annuel_employe IS 'Récapitulatif annuel des salaires par employé';


-- Vue : taux de turnover mensuel
CREATE OR REPLACE VIEW v_turnover_mensuel AS
WITH
entrees AS (
  SELECT
    EXTRACT(YEAR  FROM date_embauche)::SMALLINT AS annee,
    EXTRACT(MONTH FROM date_embauche)::SMALLINT AS mois,
    COUNT(*) AS nb_entrees
  FROM employes
  GROUP BY 1, 2
),
sorties AS (
  SELECT
    EXTRACT(YEAR  FROM date_depart)::SMALLINT AS annee,
    EXTRACT(MONTH FROM date_depart)::SMALLINT AS mois,
    COUNT(*) AS nb_sorties
  FROM employes
  WHERE date_depart IS NOT NULL
  GROUP BY 1, 2
),
effectif AS (
  SELECT
    bp.annee,
    bp.mois,
    COUNT(DISTINCT bp.employe_id) AS effectif_mois
  FROM bulletins_paie bp
  WHERE bp.valide = TRUE
  GROUP BY bp.annee, bp.mois
)
SELECT
  ef.annee,
  ef.mois,
  ef.effectif_mois,
  COALESCE(en.nb_entrees, 0)   AS entrees,
  COALESCE(so.nb_sorties, 0)   AS sorties,
  CASE
    WHEN ef.effectif_mois = 0 THEN 0
    ELSE ROUND(
      (COALESCE(en.nb_entrees,0) + COALESCE(so.nb_sorties,0))::NUMERIC
      / (2.0 * ef.effectif_mois) * 100, 2
    )
  END AS taux_turnover_pct
FROM effectif ef
LEFT JOIN entrees en ON en.annee = ef.annee AND en.mois = ef.mois
LEFT JOIN sorties so ON so.annee = ef.annee AND so.mois = ef.mois
ORDER BY ef.annee, ef.mois;

COMMENT ON VIEW v_turnover_mensuel IS 'Calcul automatique du taux de turnover mensuel';


-- Vue : charges sociales annuelles
CREATE OR REPLACE VIEW v_charges_sociales_annuelles AS
SELECT
  bp.annee,
  SUM(bp.cnss)                             AS total_cnss_sal,
  SUM(bp.css)                              AS total_css,
  SUM(bp.irpp)                             AS total_irpp,
  SUM(bp.cnss + bp.css + bp.irpp)          AS total_charges_sal,
  SUM(bp.salaire_brut + bp.primes)         AS masse_brute,
  SUM(bp.salaire_net)                      AS masse_nette,
  ROUND(
    SUM(bp.cnss + bp.css + bp.irpp) /
    NULLIF(SUM(bp.salaire_brut + bp.primes), 0) * 100, 2
  )                                         AS pct_charges_sur_brut
FROM bulletins_paie bp
WHERE bp.valide = TRUE
GROUP BY bp.annee
ORDER BY bp.annee;

COMMENT ON VIEW v_charges_sociales_annuelles IS 'Synthèse annuelle des charges sociales et fiscales';


-- ────────────────────────────────────────────────────────────
-- 13. FONCTIONS & TRIGGERS
-- ────────────────────────────────────────────────────────────

-- Trigger : met à jour updated_at automatiquement
CREATE OR REPLACE FUNCTION fn_update_timestamp()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_employes_updated
  BEFORE UPDATE ON employes
  FOR EACH ROW EXECUTE FUNCTION fn_update_timestamp();

CREATE TRIGGER trg_bulletins_updated
  BEFORE UPDATE ON bulletins_paie
  FOR EACH ROW EXECUTE FUNCTION fn_update_timestamp();

CREATE TRIGGER trg_departements_updated
  BEFORE UPDATE ON departements
  FOR EACH ROW EXECUTE FUNCTION fn_update_timestamp();

CREATE TRIGGER trg_conges_updated
  BEFORE UPDATE ON conges
  FOR EACH ROW EXECUTE FUNCTION fn_update_timestamp();

CREATE TRIGGER trg_utilisateurs_updated
  BEFORE UPDATE ON utilisateurs
  FOR EACH ROW EXECUTE FUNCTION fn_update_timestamp();


-- Trigger : crée automatiquement un mouvement à l'embauche
CREATE OR REPLACE FUNCTION fn_mouvement_entree()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  IF (TG_OP = 'INSERT') THEN
    INSERT INTO mouvements_personnel (employe_id, type, date_mouv, motif)
    VALUES (NEW.id, 'entree', NEW.date_embauche, 'Embauche initiale');
  END IF;

  -- Départ enregistré
  IF (TG_OP = 'UPDATE' AND NEW.date_depart IS NOT NULL AND OLD.date_depart IS NULL) THEN
    INSERT INTO mouvements_personnel (employe_id, type, date_mouv, motif)
    VALUES (NEW.id, 'sortie', NEW.date_depart, NEW.motif_depart);
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_employe_mouvement
  AFTER INSERT OR UPDATE ON employes
  FOR EACH ROW EXECUTE FUNCTION fn_mouvement_entree();


-- Fonction : calcul du salaire net théorique (aide à la saisie)
CREATE OR REPLACE FUNCTION fn_calcul_net(
  p_brut    NUMERIC,
  p_primes  NUMERIC DEFAULT 0
)
RETURNS TABLE (
  brut_total  NUMERIC,
  cnss        NUMERIC,
  css         NUMERIC,
  net         NUMERIC
) LANGUAGE plpgsql AS $$
DECLARE
  v_taux_cnss NUMERIC;
  v_taux_css  NUMERIC;
  v_brut_tot  NUMERIC;
  v_cnss      NUMERIC;
  v_css       NUMERIC;
BEGIN
  SELECT taux INTO v_taux_cnss FROM taux_cotisations
  WHERE code = 'CNSS_SAL' AND date_fin IS NULL LIMIT 1;

  SELECT taux INTO v_taux_css FROM taux_cotisations
  WHERE code = 'CSS' AND date_fin IS NULL LIMIT 1;

  v_brut_tot := p_brut + COALESCE(p_primes, 0);
  v_cnss     := ROUND(v_brut_tot * v_taux_cnss, 3);
  v_css      := ROUND(v_brut_tot * v_taux_css,  3);

  RETURN QUERY SELECT
    v_brut_tot,
    v_cnss,
    v_css,
    ROUND(v_brut_tot - v_cnss - v_css, 3);
END;
$$;

COMMENT ON FUNCTION fn_calcul_net IS
  'Calcule CNSS et CSS à partir du brut — IRPP à saisir manuellement selon barème';


-- ────────────────────────────────────────────────────────────
-- 14. DONNÉES INITIALES — EMPLOYÉS DCS
-- ────────────────────────────────────────────────────────────

DO $$
DECLARE
  d_dir  UUID; d_adm UUID; d_art UUID; d_com UUID;
  d_pro  UUID; d_tec UUID; d_fin UUID; d_rh  UUID; d_log UUID;
BEGIN
  SELECT id INTO d_dir FROM departements WHERE nom = 'Direction';
  SELECT id INTO d_adm FROM departements WHERE nom = 'Administration';
  SELECT id INTO d_art FROM departements WHERE nom = 'Artistique';
  SELECT id INTO d_com FROM departements WHERE nom = 'Communication';
  SELECT id INTO d_pro FROM departements WHERE nom = 'Projets';
  SELECT id INTO d_tec FROM departements WHERE nom = 'Technique';
  SELECT id INTO d_fin FROM departements WHERE nom = 'Finance';
  SELECT id INTO d_rh  FROM departements WHERE nom = 'Ressources Humaines';
  SELECT id INTO d_log FROM departements WHERE nom = 'Logistique';

  INSERT INTO employes
    (matricule, prenom, nom, poste, departement_id, date_embauche, date_depart, statut, salaire_base)
  VALUES
    ('DCS001','Ahmed',         'Guerfel',        'Directeur Exécutif',  d_dir, '2023-06-01', NULL,         'actif',   4404.070),
    ('DCS002','Anis',          'Amorri',          'Responsable',         d_rh,  '2024-07-11', NULL,         'actif',   1300.000),
    ('DCS003','Hedia',         'Wannen',          'Responsable',         d_fin, '2023-07-01', NULL,         'actif',   2421.446),
    ('DCS004','Jassem',        'Belayadi',        'Responsable',         d_log, '2023-07-01', NULL,         'actif',   1601.008),
    ('DCS005','Ayadia',        'Dhahri',          'Service Ménage',      d_tec, '2024-05-16', NULL,         'actif',    300.000),
    ('DCS006','Roua',          'Amor',            'Coordinatrice',       d_com, '2024-11-04', NULL,         'inactif', 1000.382),
    ('DCS007','Iheb',          'Ghrairi',         'IT & DATA',           d_tec, '2025-04-01', NULL,         'inactif', 1300.000),
    ('DCS008','Amira',         'Bouallègue',      'Assistante',          d_fin, '2025-03-17', NULL,         'actif',   1071.490),
    ('DCS009','Dhouha',        'Nahali',          'Coordinatrice',       d_com, '2025-03-17', NULL,         'inactif', 1000.380),
    ('DCS010','Rahma',         'Ouhibi',          'Assistante',          d_log, '2025-03-17', NULL,         'inactif', 1000.380),
    ('DCS011','Mohamed',       'Ghouma',          'Graphiste',           d_art, '2025-05-01', NULL,         'inactif',  948.915),
    ('DCS012','Mohamed Ali',   'Choura',          'Assistant',           d_log, '2025-08-01', NULL,         'inactif', 1155.550),
    ('DCS013','Mohamed Taher', 'Belayadi',        'Responsable',         d_com, '2025-09-01', NULL,         'actif',    700.000),
    ('DCS014','Beya',          'Ben Abdallah',    'Coordinatrice',       d_pro, '2025-10-15', NULL,         'inactif',  884.582),
    ('DCS015','Ameni',         'Belgacem',        'Coordinatrice',       d_pro, '2025-12-01', NULL,         'actif',    948.915),
    ('DCS016','Abdallah',      'Jradi',           'Coordinateur',        d_com, '2024-11-04', NULL,         'inactif',    0.000);
END;
$$;


-- ────────────────────────────────────────────────────────────
-- 15. COMMENTAIRES GÉNÉRAUX
-- ────────────────────────────────────────────────────────────

COMMENT ON DATABASE CURRENT_CATALOG IS
  'Base de données DCS — Gestion RH & Paie de l''association Danseurs Citoyens Sud';


-- ────────────────────────────────────────────────────────────
-- FIN DU SCRIPT
-- ────────────────────────────────────────────────────────────
