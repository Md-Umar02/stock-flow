/*
  Warnings:

  - A unique constraint covering the columns `[employeeId]` on the table `Users` will be added. If there are existing duplicate values, this will fail.
  - A unique constraint covering the columns `[phoneNumber]` on the table `Users` will be added. If there are existing duplicate values, this will fail.
  - Added the required column `employeeId` to the `Users` table without a default value. This is not possible if the table is not empty.

*/
-- AlterTable
ALTER TABLE `users` ADD COLUMN `createdBy` INTEGER NULL,
    ADD COLUMN `employeeId` VARCHAR(150) NOT NULL,
    ADD COLUMN `phoneNumber` VARCHAR(150) NULL;

-- CreateTable
CREATE TABLE `Tenants` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `name` VARCHAR(150) NOT NULL,
    `isActive` BOOLEAN NOT NULL DEFAULT true,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `UserTenants` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `userId` INTEGER NOT NULL,
    `tenantId` INTEGER NOT NULL,
    `isActive` BOOLEAN NOT NULL DEFAULT true,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `UserTenants_tenantId_idx`(`tenantId`),
    UNIQUE INDEX `UserTenants_userId_tenantId_key`(`userId`, `tenantId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateIndex
CREATE UNIQUE INDEX `Users_employeeId_key` ON `Users`(`employeeId`);

-- CreateIndex
CREATE UNIQUE INDEX `Users_phoneNumber_key` ON `Users`(`phoneNumber`);

-- AddForeignKey
ALTER TABLE `UserTenants` ADD CONSTRAINT `UserTenants_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `Users`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `UserTenants` ADD CONSTRAINT `UserTenants_tenantId_fkey` FOREIGN KEY (`tenantId`) REFERENCES `Tenants`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

INSERT INTO Roles (name, description, createdAt, updatedAt)
VALUES
('ADMIN', 'Manages users and application access', NOW(), NOW()),
('MANAGER', 'Can access and switch between assigned tenants', NOW(), NOW()),
('STAFF', 'Standard application user', NOW(), NOW());

INSERT INTO Tenants (name, isActive, createdAt, updatedAt)
VALUES
('StockFlow Company A', TRUE, NOW(), NOW()),
('StockFlow Company B', TRUE, NOW(), NOW());