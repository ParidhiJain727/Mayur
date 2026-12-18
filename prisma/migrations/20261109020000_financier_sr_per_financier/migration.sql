-- Financier sr nos. now run per financier (1, 2, 3 … across all of that
-- financier's tickets) instead of restarting at 1 on every ticket. Renumber the
-- existing mappings to match: per financier (name compared without case), in
-- the order the tickets were created, then by their old number.
-- Two steps (negative first) so the per-ticket unique index never clashes.
WITH ranked AS (
  SELECT m."id",
         ROW_NUMBER() OVER (
           PARTITION BY LOWER(TRIM(t."financierName"))
           ORDER BY t."createdAt", t."id", m."financierItemNo"
         ) AS sr
  FROM "FinancierCollateralMapping" m
  JOIN "FinancierGirviTicket" t ON t."id" = m."ticketId"
)
UPDATE "FinancierCollateralMapping" m SET "financierItemNo" = -ranked.sr
FROM ranked WHERE ranked."id" = m."id";

UPDATE "FinancierCollateralMapping" SET "financierItemNo" = -"financierItemNo" WHERE "financierItemNo" < 0;
