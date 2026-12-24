-- Step 1: Add nullable columns
ALTER TABLE `Roles`
ADD COLUMN `titleKey` VARCHAR(50) NULL,
ADD COLUMN `displayName` VARCHAR(50) NULL;

-- Step 2: Copy existing role names
UPDATE `Roles`
SET
    `titleKey` = `name`,
    `displayName` = `name`;

-- Step 3: Make columns mandatory
ALTER TABLE `Roles`
MODIFY COLUMN `titleKey` VARCHAR(50) NOT NULL,
MODIFY COLUMN `displayName` VARCHAR(50) NOT NULL;

-- Step 4: Remove old unique index
DROP INDEX `Roles_name_key` ON `Roles`;

-- Step 5: Remove old column
ALTER TABLE `Roles`
DROP COLUMN `name`;

-- Step 6: Create new unique indexes
CREATE UNIQUE INDEX `Roles_titleKey_key`
ON `Roles`(`titleKey`);

CREATE UNIQUE INDEX `Roles_displayName_key`
ON `Roles`(`displayName`);