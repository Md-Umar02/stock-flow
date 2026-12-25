BEGIN;

ALTER TABLE stock_flow.tenants
    ADD COLUMN themekey varchar(50) NOT NULL DEFAULT 'default';

-- These names identify the sample companies in the PostgreSQL baseline.
-- Leave renamed, unknown, or ambiguous rows on the default palette.
WITH sample_companies AS (
    SELECT name COLLATE "C" AS name, min(id) AS id
    FROM stock_flow.tenants
    WHERE name COLLATE "C" IN ('StockFlow Company A', 'StockFlow Company B')
    GROUP BY name COLLATE "C"
    HAVING count(*) = 1
)
UPDATE stock_flow.tenants AS tenant
SET themekey = CASE sample_companies.name
    WHEN 'StockFlow Company A' THEN 'company-a'
    WHEN 'StockFlow Company B' THEN 'company-b'
END
FROM sample_companies
WHERE tenant.id = sample_companies.id;

COMMIT;
