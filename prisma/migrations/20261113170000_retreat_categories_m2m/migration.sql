-- Additive many-to-many Retreat <-> RetreatCategory.
-- Restore plan: restore C:\Users\Utente\TamraghtRetreats\backups\tamraght_retreats_before_m2m_categories_20261113.sql if this fails.
-- Non-destructive: keep Retreat.categoryId as optional primary after backfill (not dropped).

-- CreateTable
CREATE TABLE "_RetreatCategories" (
    "A" TEXT NOT NULL,
    "B" TEXT NOT NULL,

    CONSTRAINT "_RetreatCategories_AB_pkey" PRIMARY KEY ("A","B")
);

-- CreateIndex
CREATE INDEX "_RetreatCategories_B_index" ON "_RetreatCategories"("B");

-- AddForeignKey
ALTER TABLE "_RetreatCategories" ADD CONSTRAINT "_RetreatCategories_A_fkey" FOREIGN KEY ("A") REFERENCES "retreats"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "_RetreatCategories" ADD CONSTRAINT "_RetreatCategories_B_fkey" FOREIGN KEY ("B") REFERENCES "retreat_categories"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Official marketplace categories (8 real rows). Other seed categories remain.
INSERT INTO "retreat_categories" ("id", "slug", "name", "sortOrder", "isActive")
SELECT 'categ_official_surf_yoga', 'surf-yoga', 'Surf & Yoga', 3, true
WHERE NOT EXISTS (SELECT 1 FROM "retreat_categories" WHERE "slug" = 'surf-yoga');

UPDATE "retreat_categories" SET "name" = 'Surf', "sortOrder" = 1 WHERE "slug" = 'surf';
UPDATE "retreat_categories" SET "name" = 'Yoga', "sortOrder" = 2 WHERE "slug" = 'yoga';
UPDATE "retreat_categories" SET "name" = 'Surf & Yoga', "sortOrder" = 3 WHERE "slug" = 'surf-yoga';
UPDATE "retreat_categories" SET "name" = 'Wellness', "sortOrder" = 4 WHERE "slug" = 'wellness';
UPDATE "retreat_categories" SET "name" = 'Fitness', "sortOrder" = 5 WHERE "slug" = 'fitness';
UPDATE "retreat_categories" SET "name" = 'Creative', "sortOrder" = 6 WHERE "slug" = 'creative';
UPDATE "retreat_categories" SET "name" = 'Women''s Retreat', "sortOrder" = 7 WHERE "slug" = 'womens';
UPDATE "retreat_categories" SET "name" = 'Mindfulness', "sortOrder" = 8 WHERE "slug" = 'mindfulness';

-- Backfill join rows from the existing single categoryId so no listing loses its category.
INSERT INTO "_RetreatCategories" ("A", "B")
SELECT r."id", r."categoryId"
FROM "retreats" r
WHERE r."categoryId" IS NOT NULL
ON CONFLICT DO NOTHING;
