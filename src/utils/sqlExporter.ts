/**
 * DokanPro ERP - Comprehensive SQL Database Generator, Importer & Hosting Utility
 * Author: Md. Tarikul Islam (Phone: 01312305225, Sherpur, Sadar, Sherpur)
 * Generates 100% production-ready, fault-tolerant MySQL / MariaDB / SQLite / phpMyAdmin compatible SQL dumps
 * with complete DDL schema, proper UTF8MB4 encoding for Bengali/Unicode, and full live dataset INSERT statements.
 */

import {
  Product,
  Category,
  Party,
  SaleInvoice,
  SaleReturn,
  PurchaseInvoice,
  PurchaseReturn,
  InstallmentScheme,
  Wallet,
  ExpenseCategory,
  ExpenseVoucher,
  Employee,
  EmployeeAttendance,
  AdvanceSalary,
  PayrollEntry,
  UserAccount,
  CompanySettings,
  DayBookEntry,
  CashAdjustment,
  SmsLog,
  SmsConfig,
  ExpiredReturnLog,
  Quotation,
  PurchaseOrder,
  DeletedSaleInvoice,
  SalesOrder,
  ActivityLog,
  WarrantyPolicy,
  WarrantyRecord,
  WarrantyClaim,
} from '../types/index';

export interface FullAppStateForSql {
  companySettings: CompanySettings;
  users: UserAccount[];
  categories: Category[];
  products: Product[];
  parties: Party[];
  saleInvoices: SaleInvoice[];
  deletedSaleInvoices?: DeletedSaleInvoice[];
  saleReturns?: SaleReturn[];
  quotations?: Quotation[];
  purchaseInvoices: PurchaseInvoice[];
  deletedPurchaseInvoices?: any[];
  purchaseReturns?: PurchaseReturn[];
  purchaseOrders?: PurchaseOrder[];
  salesOrders?: SalesOrder[];
  installmentSchemes: InstallmentScheme[];
  wallets: Wallet[];
  expenseCategories: ExpenseCategory[];
  expenseVouchers: ExpenseVoucher[];
  employees: Employee[];
  employeeAttendances?: EmployeeAttendance[];
  advanceSalaries: AdvanceSalary[];
  payrollHistory: PayrollEntry[];
  dayBookEntries: DayBookEntry[];
  cashAdjustments: CashAdjustment[];
  activityLogs?: ActivityLog[];
  smsLogs?: SmsLog[];
  smsConfig?: SmsConfig;
  expiredReturnLogs?: ExpiredReturnLog[];
  warrantyPolicies?: WarrantyPolicy[];
  warrantyRecords?: WarrantyRecord[];
  warrantyClaims?: WarrantyClaim[];
  diseaseMaster?: any[];
  diseaseCategories?: any[];
}

export interface AdminDeletedRecord {
  archiveId: string;
  entityType: string;
  sourceTable: string;
  recordId: string;
  referenceNo?: string;
  title: string;
  amount?: number;
  deletedAt: string;
  deletedAtIso: string;
  deletedById: string;
  deletedByUsername: string;
  deletedByName: string;
  deletedByRole: 'ADMIN';
  deletionReason?: string;
  shopName?: string;
  recordSnapshot: any;
}

/**
 * Escapes SQL strings safely for MySQL / MariaDB / SQLite / phpMyAdmin
 * Preserves Bengali text and Unicode, handles JSON strings and special characters seamlessly.
 */
function sqlEscape(val: any): string {
  if (val === null || val === undefined) return 'NULL';
  if (typeof val === 'number') {
    if (isNaN(val) || !isFinite(val)) return '0';
    return val.toString();
  }
  if (typeof val === 'boolean') return val ? '1' : '0';
  if (typeof val === 'object') {
    try {
      val = JSON.stringify(val);
    } catch {
      val = '[]';
    }
  }
  const str = String(val);
  return "'" + str
    .replace(/\\/g, '\\\\')
    .replace(/'/g, "\\'")
    .replace(/\0/g, '\\0')
    .replace(/\n/g, '\\n')
    .replace(/\r/g, '\\r')
    .replace(/\t/g, '\\t')
    .replace(/\x1a/g, '\\Z') + "'";
}

/**
 * Helper to build chunked INSERT statements to prevent MySQL packet size limits
 */
function buildChunkedInserts(
  tableName: string,
  columns: string[],
  rows: string[][],
  chunkSize = 100
): string {
  if (!rows || rows.length === 0) return '';

  let output = `-- Dumping data for table \`${tableName}\` (${rows.length} records)\n`;
  const colsHeader = `INSERT INTO \`${tableName}\` (\`${columns.join('`, `')}\`) VALUES\n`;

  for (let i = 0; i < rows.length; i += chunkSize) {
    const chunk = rows.slice(i, i + chunkSize);
    output += colsHeader;
    output += chunk.map(row => `  (${row.join(', ')})`).join(',\n') + ';\n\n';
  }

  return output;
}

/**
 * Generates the complete, production-ready SQL database dump file (.sql)
 */
export function generateFullSqlDump(state: FullAppStateForSql): string {
  const timestamp = new Date().toISOString();
  const dateStr = new Date().toLocaleDateString('en-GB');

  let sql = `-- =========================================================================
-- DokanPro Enterprise ERP - Production-Grade MySQL/MariaDB Database Dump
-- Generated At : ${timestamp} (${dateStr})
-- Developer    : Md. Tarikul Islam
-- Phone        : 01312305225
-- Address      : Sherpur, Sadar, Sherpur
-- Engine       : InnoDB | Charset: UTF8MB4 (Full Bengali & Unicode Support)
-- Compatibility: MySQL 5.7+, MySQL 8.0+, MariaDB 10.3+, SQLite 3, phpMyAdmin, cPanel, XAMPP
-- =========================================================================

SET FOREIGN_KEY_CHECKS = 0;
SET SQL_MODE = "NO_AUTO_VALUE_ON_ZERO";
SET AUTOCOMMIT = 0;
START TRANSACTION;
SET time_zone = "+06:00";

/*!40101 SET @OLD_CHARACTER_SET_CLIENT=@@CHARACTER_SET_CLIENT */;
/*!40101 SET @OLD_CHARACTER_SET_RESULTS=@@CHARACTER_SET_RESULTS */;
/*!40101 SET @OLD_COLLATION_CONNECTION=@@COLLATION_CONNECTION */;
/*!40101 SET NAMES utf8mb4 */;

-- --------------------------------------------------------
-- Table structure for \`company_settings\`
-- --------------------------------------------------------
DROP TABLE IF EXISTS \`company_settings\`;
CREATE TABLE \`company_settings\` (
  \`id\` varchar(100) NOT NULL PRIMARY KEY,
  \`name\` varchar(255) NOT NULL,
  \`nameBn\` varchar(255) DEFAULT NULL,
  \`slogan\` varchar(255) DEFAULT NULL,
  \`phone\` varchar(50) DEFAULT NULL,
  \`email\` varchar(100) DEFAULT NULL,
  \`website\` varchar(150) DEFAULT NULL,
  \`address\` text DEFAULT NULL,
  \`taxNumber\` varchar(100) DEFAULT NULL,
  \`currencySymbol\` varchar(20) DEFAULT '৳',
  \`currencyCode\` varchar(20) DEFAULT 'BDT',
  \`logoUrl\` longtext DEFAULT NULL,
  \`signatureUrl\` longtext DEFAULT NULL,
  \`invoiceFooter\` text DEFAULT NULL,
  \`defaultVatPercent\` decimal(5,2) DEFAULT 0.00,
  \`invoicePrintType\` varchar(50) DEFAULT 'A4',
  \`invoiceTemplate\` varchar(50) DEFAULT 'MODERN_MINIMAL',
  \`invoiceColorTheme\` varchar(50) DEFAULT 'INDIGO_VIOLET',
  \`invoiceCustomPrimaryColor\` varchar(20) DEFAULT '#4F46E5',
  \`invoiceCustomAccentColor\` varchar(20) DEFAULT '#06B6D4',
  \`dashboardColorTheme\` varchar(50) DEFAULT 'INDIGO',
  \`sidebarColorTheme\` varchar(50) DEFAULT 'INDIGO',
  \`sidebarCustomColor\` varchar(20) DEFAULT '#4F46E5',
  \`smsSenderId\` varchar(100) DEFAULT NULL,
  \`apiEndpoint\` text DEFAULT NULL,
  \`autoSyncEnabled\` tinyint(1) DEFAULT 1,
  \`autoSyncIntervalSeconds\` int(11) DEFAULT 5,
  \`productGenerics_json\` longtext DEFAULT NULL,
  \`productManufacturers_json\` longtext DEFAULT NULL,
  \`productUnits_json\` longtext DEFAULT NULL,
  \`updated_at\` timestamp DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------
-- Table structure for \`users\`
-- --------------------------------------------------------
DROP TABLE IF EXISTS \`users\`;
CREATE TABLE \`users\` (
  \`id\` varchar(100) NOT NULL PRIMARY KEY,
  \`username\` varchar(100) NOT NULL UNIQUE,
  \`password\` varchar(255) NOT NULL,
  \`fullName\` varchar(150) NOT NULL,
  \`role\` varchar(50) NOT NULL DEFAULT 'CASHIER',
  \`email\` varchar(100) DEFAULT NULL,
  \`phone\` varchar(50) DEFAULT NULL,
  \`isActive\` tinyint(1) NOT NULL DEFAULT 1,
  \`permissions_json\` longtext DEFAULT NULL,
  \`subPermissions_json\` longtext DEFAULT NULL,
  \`avatar\` longtext DEFAULT NULL,
  \`lastLogin\` varchar(50) DEFAULT NULL,
  \`lowStockEmailAlerts\` tinyint(1) DEFAULT 0,
  \`lowStockSmsAlerts\` tinyint(1) DEFAULT 0,
  \`created_at\` timestamp DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------
-- Table structure for \`categories\`
-- --------------------------------------------------------
DROP TABLE IF EXISTS \`categories\`;
CREATE TABLE \`categories\` (
  \`id\` varchar(100) NOT NULL PRIMARY KEY,
  \`name\` varchar(150) NOT NULL,
  \`nameBn\` varchar(150) DEFAULT NULL,
  \`code\` varchar(50) DEFAULT NULL,
  \`description\` text DEFAULT NULL,
  \`icon\` varchar(50) DEFAULT 'folder',
  \`createdBy\` varchar(100) DEFAULT NULL,
  \`created_at\` timestamp DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------
-- Table structure for \`products\`
-- --------------------------------------------------------
DROP TABLE IF EXISTS \`products\`;
CREATE TABLE \`products\` (
  \`id\` varchar(100) NOT NULL PRIMARY KEY,
  \`sku\` varchar(100) NOT NULL UNIQUE,
  \`barcode\` varchar(100) DEFAULT NULL,
  \`name\` varchar(255) NOT NULL,
  \`nameBn\` varchar(255) DEFAULT NULL,
  \`medicine\` varchar(255) DEFAULT NULL,
  \`medicine_name\` varchar(255) DEFAULT NULL,
  \`categoryId\` varchar(50) DEFAULT NULL,
  \`categoryName\` varchar(255) DEFAULT NULL,
  \`purchasePrice\` decimal(12,2) NOT NULL DEFAULT 0.00,
  \`salesPrice\` decimal(12,2) NOT NULL DEFAULT 0.00,
  \`discount\` decimal(12,2) NOT NULL DEFAULT 0.00,
  \`discountType\` varchar(50) DEFAULT 'flat',
  \`expDate\` varchar(50) DEFAULT NULL,
  \`generic\` varchar(255) DEFAULT NULL,
  \`manufacturer\` varchar(255) DEFAULT NULL,
  \`dosageForm\` varchar(100) DEFAULT NULL,
  \`strength\` varchar(100) DEFAULT NULL,
  \`rackLocation\` varchar(100) DEFAULT NULL,
  \`stripSize\` int(11) DEFAULT NULL,
  \`diseases_json\` longtext DEFAULT NULL,
  \`dosageSchedule\` varchar(255) DEFAULT NULL,
  \`mealTiming\` varchar(255) DEFAULT NULL,
  \`duration\` varchar(100) DEFAULT NULL,
  \`instructions\` text DEFAULT NULL,
  \`precautions\` text DEFAULT NULL,
  \`reorderLevel\` decimal(12,2) NOT NULL DEFAULT 5.00,
  \`stock\` decimal(12,2) NOT NULL DEFAULT 0.00,
  \`unit\` varchar(50) DEFAULT 'Pcs',
  \`batchNumber\` varchar(100) DEFAULT NULL,
  \`batches_json\` longtext DEFAULT NULL,
  \`image\` longtext DEFAULT NULL,
  \`imageUrl\` longtext DEFAULT NULL,
  \`description\` text DEFAULT NULL,
  \`hasWarranty\` tinyint(1) DEFAULT 0,
  \`warrantyDuration\` int(11) DEFAULT NULL,
  \`warrantyUnit\` varchar(50) DEFAULT NULL,
  \`warrantyType\` varchar(50) DEFAULT NULL,
  \`warrantyTerms\` text DEFAULT NULL,
  \`requiresSerialNo\` tinyint(1) DEFAULT 0,
  \`createdBy\` varchar(100) DEFAULT NULL,
  \`created_at\` varchar(100) DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------
-- Table structure for \`medicines\`
-- --------------------------------------------------------
DROP TABLE IF EXISTS \`medicines\`;
CREATE TABLE \`medicines\` (
  \`id\` varchar(100) NOT NULL PRIMARY KEY,
  \`medicine\` varchar(255) NOT NULL,
  \`medicine_name\` varchar(255) NOT NULL,
  \`sku\` varchar(100) NOT NULL,
  \`barcode\` varchar(100) DEFAULT NULL,
  \`generic\` varchar(255) DEFAULT NULL,
  \`brand\` varchar(255) DEFAULT NULL,
  \`manufacturer\` varchar(255) DEFAULT NULL,
  \`strength\` varchar(100) DEFAULT NULL,
  \`dosage_form\` varchar(100) DEFAULT NULL,
  \`category\` varchar(255) DEFAULT NULL,
  \`purchase_price\` decimal(12,2) NOT NULL DEFAULT 0.00,
  \`sales_price\` decimal(12,2) NOT NULL DEFAULT 0.00,
  \`stock\` decimal(12,2) NOT NULL DEFAULT 0.00,
  \`unit\` varchar(50) DEFAULT 'Pcs',
  \`exp_date\` varchar(50) DEFAULT NULL,
  \`batch_no\` varchar(100) DEFAULT NULL,
  \`rack_location\` varchar(100) DEFAULT NULL,
  \`created_at\` varchar(100) DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------
-- Table structure for \`disease_categories\`
-- --------------------------------------------------------
DROP TABLE IF EXISTS \`disease_categories\`;
CREATE TABLE \`disease_categories\` (
  \`id\` varchar(100) NOT NULL PRIMARY KEY,
  \`name\` varchar(150) NOT NULL,
  \`nameBn\` varchar(150) NOT NULL,
  \`isDefault\` tinyint(1) DEFAULT 0
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------
-- Table structure for \`disease_master\`
-- --------------------------------------------------------
DROP TABLE IF EXISTS \`disease_master\`;
CREATE TABLE \`disease_master\` (
  \`id\` varchar(100) NOT NULL PRIMARY KEY,
  \`diseaseName\` varchar(255) NOT NULL,
  \`diseaseNameBn\` varchar(255) NOT NULL,
  \`category\` varchar(100) NOT NULL,
  \`categoryBn\` varchar(100) DEFAULT NULL,
  \`symptoms_json\` longtext DEFAULT NULL,
  \`description\` text DEFAULT NULL,
  \`recommendedMedicines_json\` longtext DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------
-- Table structure for \`parties\` (Customers & Suppliers)
-- --------------------------------------------------------
DROP TABLE IF EXISTS \`parties\`;
CREATE TABLE \`parties\` (
  \`id\` varchar(100) NOT NULL PRIMARY KEY,
  \`serialNumber\` varchar(50) DEFAULT NULL,
  \`type\` enum('CUSTOMER','SUPPLIER') NOT NULL DEFAULT 'CUSTOMER',
  \`name\` varchar(200) NOT NULL,
  \`nameBn\` varchar(200) DEFAULT NULL,
  \`phone\` varchar(50) NOT NULL,
  \`email\` varchar(100) DEFAULT NULL,
  \`companyName\` varchar(200) DEFAULT NULL,
  \`address\` text DEFAULT NULL,
  \`openingBalance\` decimal(12,2) NOT NULL DEFAULT 0.00,
  \`currentBalance\` decimal(12,2) NOT NULL DEFAULT 0.00,
  \`creditLimit\` decimal(12,2) DEFAULT 0.00,
  \`status\` varchar(50) DEFAULT 'ACTIVE',
  \`taxNumber\` varchar(100) DEFAULT NULL,
  \`bankDetails\` text DEFAULT NULL,
  \`createdBy\` varchar(100) DEFAULT NULL,
  \`created_at\` varchar(100) DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------
-- Table structure for \`wallets\` (Payment Accounts)
-- --------------------------------------------------------
DROP TABLE IF EXISTS \`wallets\`;
CREATE TABLE \`wallets\` (
  \`id\` varchar(100) NOT NULL PRIMARY KEY,
  \`name\` varchar(100) NOT NULL,
  \`nameBn\` varchar(100) DEFAULT NULL,
  \`type\` varchar(50) NOT NULL DEFAULT 'CASH',
  \`accountNumber\` varchar(100) DEFAULT NULL,
  \`bankName\` varchar(150) DEFAULT NULL,
  \`branch\` varchar(150) DEFAULT NULL,
  \`balance\` decimal(12,2) NOT NULL DEFAULT 0.00,
  \`isActive\` tinyint(1) DEFAULT 1,
  \`colorCode\` varchar(50) DEFAULT NULL,
  \`createdBy\` varchar(100) DEFAULT NULL,
  \`created_at\` timestamp DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------
-- Table structure for \`sales_invoices\`
-- --------------------------------------------------------
DROP TABLE IF EXISTS \`sales_invoices\`;
CREATE TABLE \`sales_invoices\` (
  \`id\` varchar(100) NOT NULL PRIMARY KEY,
  \`invoiceNumber\` varchar(100) NOT NULL UNIQUE,
  \`date\` varchar(50) NOT NULL,
  \`customerId\` varchar(50) DEFAULT NULL,
  \`customerName\` varchar(200) DEFAULT NULL,
  \`customerPhone\` varchar(50) DEFAULT NULL,
  \`customerAddress\` text DEFAULT NULL,
  \`subtotal\` decimal(12,2) NOT NULL DEFAULT 0.00,
  \`discount\` decimal(12,2) NOT NULL DEFAULT 0.00,
  \`discountType\` varchar(50) DEFAULT 'flat',
  \`vatAmount\` decimal(12,2) NOT NULL DEFAULT 0.00,
  \`grandTotal\` decimal(12,2) NOT NULL DEFAULT 0.00,
  \`paidAmount\` decimal(12,2) NOT NULL DEFAULT 0.00,
  \`dueAmount\` decimal(12,2) NOT NULL DEFAULT 0.00,
  \`paymentMethod\` varchar(50) DEFAULT 'CASH',
  \`walletId\` varchar(50) DEFAULT NULL,
  \`walletName\` varchar(150) DEFAULT NULL,
  \`status\` varchar(50) DEFAULT 'PAID',
  \`notes\` text DEFAULT NULL,
  \`cashierName\` varchar(150) DEFAULT NULL,
  \`isInstallmentSale\` tinyint(1) DEFAULT 0,
  \`installmentPlanId\` varchar(50) DEFAULT NULL,
  \`items_json\` longtext DEFAULT NULL,
  \`createdBy\` varchar(100) DEFAULT NULL,
  \`created_at\` varchar(100) DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------
-- Table structure for \`sales_returns\`
-- --------------------------------------------------------
DROP TABLE IF EXISTS \`sales_returns\`;
CREATE TABLE \`sales_returns\` (
  \`id\` varchar(100) NOT NULL PRIMARY KEY,
  \`returnNumber\` varchar(100) NOT NULL UNIQUE,
  \`originalInvoiceNumber\` varchar(100) NOT NULL,
  \`invoiceId\` varchar(50) NOT NULL,
  \`date\` varchar(50) NOT NULL,
  \`customerId\` varchar(50) DEFAULT NULL,
  \`customerName\` varchar(200) DEFAULT NULL,
  \`totalRefund\` decimal(12,2) NOT NULL DEFAULT 0.00,
  \`refundWalletId\` varchar(50) DEFAULT NULL,
  \`refundWalletName\` varchar(150) DEFAULT NULL,
  \`reason\` text DEFAULT NULL,
  \`items_json\` longtext DEFAULT NULL,
  \`createdBy\` varchar(100) DEFAULT NULL,
  \`created_at\` varchar(100) DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------
-- Table structure for \`quotations\` (Price Quotes)
-- --------------------------------------------------------
DROP TABLE IF EXISTS \`quotations\`;
CREATE TABLE \`quotations\` (
  \`id\` varchar(100) NOT NULL PRIMARY KEY,
  \`quotationNumber\` varchar(100) NOT NULL UNIQUE,
  \`date\` varchar(50) NOT NULL,
  \`validUntil\` varchar(50) DEFAULT NULL,
  \`customerId\` varchar(50) DEFAULT NULL,
  \`customerName\` varchar(200) DEFAULT NULL,
  \`customerPhone\` varchar(50) DEFAULT NULL,
  \`customerAddress\` text DEFAULT NULL,
  \`subtotal\` decimal(12,2) NOT NULL DEFAULT 0.00,
  \`discount\` decimal(12,2) NOT NULL DEFAULT 0.00,
  \`discountType\` varchar(50) DEFAULT 'flat',
  \`vatAmount\` decimal(12,2) NOT NULL DEFAULT 0.00,
  \`grandTotal\` decimal(12,2) NOT NULL DEFAULT 0.00,
  \`status\` varchar(50) DEFAULT 'DRAFT',
  \`salesPerson\` varchar(150) DEFAULT NULL,
  \`notes\` text DEFAULT NULL,
  \`items_json\` longtext DEFAULT NULL,
  \`createdBy\` varchar(100) DEFAULT NULL,
  \`created_at\` varchar(100) DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------
-- Table structure for \`sales_orders\`
-- --------------------------------------------------------
DROP TABLE IF EXISTS \`sales_orders\`;
CREATE TABLE \`sales_orders\` (
  \`id\` varchar(100) NOT NULL PRIMARY KEY,
  \`orderNumber\` varchar(100) NOT NULL UNIQUE,
  \`date\` varchar(50) NOT NULL,
  \`deliveryDate\` varchar(50) DEFAULT NULL,
  \`customerId\` varchar(50) NOT NULL,
  \`customerName\` varchar(200) NOT NULL,
  \`customerPhone\` varchar(50) NOT NULL,
  \`customerAddress\` text DEFAULT NULL,
  \`subtotal\` decimal(12,2) NOT NULL DEFAULT 0.00,
  \`discount\` decimal(12,2) NOT NULL DEFAULT 0.00,
  \`discountType\` varchar(50) DEFAULT 'flat',
  \`taxAmount\` decimal(12,2) NOT NULL DEFAULT 0.00,
  \`grandTotal\` decimal(12,2) NOT NULL DEFAULT 0.00,
  \`status\` varchar(50) NOT NULL DEFAULT 'PENDING',
  \`notes\` text DEFAULT NULL,
  \`walletId\` varchar(50) DEFAULT NULL,
  \`paidAmount\` decimal(12,2) DEFAULT 0.00,
  \`createdBy\` varchar(100) DEFAULT NULL,
  \`convertedSaleInvoiceId\` varchar(50) DEFAULT NULL,
  \`items_json\` longtext DEFAULT NULL,
  \`createdAt\` varchar(100) DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------
-- Table structure for \`purchase_invoices\`
-- --------------------------------------------------------
DROP TABLE IF EXISTS \`purchase_invoices\`;
CREATE TABLE \`purchase_invoices\` (
  \`id\` varchar(100) NOT NULL PRIMARY KEY,
  \`billNumber\` varchar(100) NOT NULL UNIQUE,
  \`supplierInvoiceNo\` varchar(100) DEFAULT NULL,
  \`date\` varchar(50) NOT NULL,
  \`supplierId\` varchar(50) DEFAULT NULL,
  \`supplierName\` varchar(200) DEFAULT NULL,
  \`supplierPhone\` varchar(50) DEFAULT NULL,
  \`subtotal\` decimal(12,2) NOT NULL DEFAULT 0.00,
  \`discount\` decimal(12,2) NOT NULL DEFAULT 0.00,
  \`taxAmount\` decimal(12,2) NOT NULL DEFAULT 0.00,
  \`grandTotal\` decimal(12,2) NOT NULL DEFAULT 0.00,
  \`paidAmount\` decimal(12,2) NOT NULL DEFAULT 0.00,
  \`dueAmount\` decimal(12,2) NOT NULL DEFAULT 0.00,
  \`paymentMethod\` varchar(50) DEFAULT 'CASH',
  \`walletId\` varchar(50) DEFAULT NULL,
  \`walletName\` varchar(150) DEFAULT NULL,
  \`status\` varchar(50) DEFAULT 'PAID',
  \`notes\` text DEFAULT NULL,
  \`items_json\` longtext DEFAULT NULL,
  \`createdBy\` varchar(100) DEFAULT NULL,
  \`created_at\` varchar(100) DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------
-- Table structure for \`purchase_returns\`
-- --------------------------------------------------------
DROP TABLE IF EXISTS \`purchase_returns\`;
CREATE TABLE \`purchase_returns\` (
  \`id\` varchar(100) NOT NULL PRIMARY KEY,
  \`returnNumber\` varchar(100) NOT NULL UNIQUE,
  \`originalBillNumber\` varchar(100) NOT NULL,
  \`purchaseId\` varchar(50) NOT NULL,
  \`date\` varchar(50) NOT NULL,
  \`supplierId\` varchar(50) DEFAULT NULL,
  \`supplierName\` varchar(200) DEFAULT NULL,
  \`totalAmount\` decimal(12,2) NOT NULL DEFAULT 0.00,
  \`refundWalletId\` varchar(50) DEFAULT NULL,
  \`refundWalletName\` varchar(150) DEFAULT NULL,
  \`reason\` text DEFAULT NULL,
  \`items_json\` longtext DEFAULT NULL,
  \`createdBy\` varchar(100) DEFAULT NULL,
  \`created_at\` varchar(100) DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------
-- Table structure for \`purchase_orders\` (PO)
-- --------------------------------------------------------
DROP TABLE IF EXISTS \`purchase_orders\`;
CREATE TABLE \`purchase_orders\` (
  \`id\` varchar(100) NOT NULL PRIMARY KEY,
  \`poNumber\` varchar(100) NOT NULL UNIQUE,
  \`supplierId\` varchar(50) DEFAULT NULL,
  \`supplierName\` varchar(200) DEFAULT NULL,
  \`supplierPhone\` varchar(50) DEFAULT NULL,
  \`date\` varchar(50) NOT NULL,
  \`expectedDeliveryDate\` varchar(50) DEFAULT NULL,
  \`totalAmount\` decimal(12,2) NOT NULL DEFAULT 0.00,
  \`status\` varchar(50) DEFAULT 'PENDING',
  \`notes\` text DEFAULT NULL,
  \`items_json\` longtext DEFAULT NULL,
  \`createdBy\` varchar(100) DEFAULT NULL,
  \`created_at\` varchar(100) DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------
-- Table structure for \`deleted_sales_invoices\`
-- --------------------------------------------------------
DROP TABLE IF EXISTS \`deleted_sales_invoices\`;
CREATE TABLE \`deleted_sales_invoices\` (
  \`id\` varchar(100) NOT NULL PRIMARY KEY,
  \`invoiceNumber\` varchar(100) DEFAULT NULL,
  \`deletedAt\` varchar(50) DEFAULT NULL,
  \`deletedBy\` varchar(150) DEFAULT NULL,
  \`reason\` text DEFAULT NULL,
  \`originalInvoice_json\` longtext DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------
-- Table structure for \`deleted_purchase_invoices\`
-- --------------------------------------------------------
DROP TABLE IF EXISTS \`deleted_purchase_invoices\`;
CREATE TABLE \`deleted_purchase_invoices\` (
  \`id\` varchar(100) NOT NULL PRIMARY KEY,
  \`billNumber\` varchar(100) DEFAULT NULL,
  \`deletedAt\` varchar(50) DEFAULT NULL,
  \`deletedBy\` varchar(150) DEFAULT NULL,
  \`reason\` text DEFAULT NULL,
  \`originalPurchase_json\` longtext DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------
-- Table structure for \`installment_schemes\` (EMI/Kisti)
-- --------------------------------------------------------
DROP TABLE IF EXISTS \`installment_schemes\`;
CREATE TABLE \`installment_schemes\` (
  \`id\` varchar(100) NOT NULL PRIMARY KEY,
  \`schemeNumber\` varchar(100) NOT NULL UNIQUE,
  \`customerId\` varchar(50) NOT NULL,
  \`customerName\` varchar(200) NOT NULL,
  \`customerPhone\` varchar(50) NOT NULL,
  \`invoiceId\` varchar(50) DEFAULT NULL,
  \`invoiceNumber\` varchar(100) DEFAULT NULL,
  \`productName\` varchar(255) NOT NULL,
  \`totalPrice\` decimal(12,2) NOT NULL DEFAULT 0.00,
  \`downPayment\` decimal(12,2) NOT NULL DEFAULT 0.00,
  \`principalAmount\` decimal(12,2) NOT NULL DEFAULT 0.00,
  \`interestRate\` decimal(5,2) NOT NULL DEFAULT 0.00,
  \`interestAmount\` decimal(12,2) NOT NULL DEFAULT 0.00,
  \`totalPayable\` decimal(12,2) NOT NULL DEFAULT 0.00,
  \`totalInstallments\` int(11) NOT NULL DEFAULT 6,
  \`frequency\` varchar(50) DEFAULT 'MONTHLY',
  \`emiAmount\` decimal(12,2) NOT NULL DEFAULT 0.00,
  \`startDate\` varchar(50) NOT NULL,
  \`status\` varchar(50) DEFAULT 'ACTIVE',
  \`guarantorName\` varchar(150) DEFAULT NULL,
  \`guarantorPhone\` varchar(50) DEFAULT NULL,
  \`guarantorNid\` varchar(50) DEFAULT NULL,
  \`notes\` text DEFAULT NULL,
  \`schedules_json\` longtext DEFAULT NULL,
  \`createdBy\` varchar(100) DEFAULT NULL,
  \`created_at\` varchar(100) DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------
-- Table structure for \`expense_categories\`
-- --------------------------------------------------------
DROP TABLE IF EXISTS \`expense_categories\`;
CREATE TABLE \`expense_categories\` (
  \`id\` varchar(100) NOT NULL PRIMARY KEY,
  \`name\` varchar(150) NOT NULL,
  \`nameBn\` varchar(150) DEFAULT NULL,
  \`code\` varchar(50) NOT NULL UNIQUE,
  \`description\` text DEFAULT NULL,
  \`budgetMonthly\` decimal(12,2) DEFAULT 0.00,
  \`createdBy\` varchar(100) DEFAULT NULL,
  \`created_at\` timestamp DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------
-- Table structure for \`expense_vouchers\`
-- --------------------------------------------------------
DROP TABLE IF EXISTS \`expense_vouchers\`;
CREATE TABLE \`expense_vouchers\` (
  \`id\` varchar(100) NOT NULL PRIMARY KEY,
  \`voucherNo\` varchar(100) NOT NULL,
  \`date\` varchar(50) NOT NULL,
  \`categoryId\` varchar(50) NOT NULL,
  \`categoryName\` varchar(150) NOT NULL,
  \`category\` varchar(150) DEFAULT NULL,
  \`amount\` decimal(12,2) NOT NULL DEFAULT 0.00,
  \`walletId\` varchar(50) DEFAULT NULL,
  \`walletName\` varchar(100) DEFAULT NULL,
  \`payee\` varchar(150) DEFAULT NULL,
  \`receiptNo\` varchar(100) DEFAULT NULL,
  \`note\` text DEFAULT NULL,
  \`remarks\` text DEFAULT NULL,
  \`createdBy\` varchar(100) DEFAULT NULL,
  \`created_at\` varchar(100) DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------
-- Table structure for \`employees\` (HR & Payroll)
-- --------------------------------------------------------
DROP TABLE IF EXISTS \`employees\`;
CREATE TABLE \`employees\` (
  \`id\` varchar(100) NOT NULL PRIMARY KEY,
  \`employeeCode\` varchar(50) NOT NULL UNIQUE,
  \`name\` varchar(150) NOT NULL,
  \`nameBn\` varchar(150) DEFAULT NULL,
  \`phone\` varchar(50) NOT NULL,
  \`email\` varchar(100) DEFAULT NULL,
  \`designation\` varchar(100) NOT NULL,
  \`department\` varchar(100) NOT NULL,
  \`joiningDate\` varchar(50) DEFAULT NULL,
  \`baseSalary\` decimal(12,2) NOT NULL DEFAULT 0.00,
  \`houseRentAllowance\` decimal(12,2) NOT NULL DEFAULT 0.00,
  \`medicalAllowance\` decimal(12,2) NOT NULL DEFAULT 0.00,
  \`conveyanceAllowance\` decimal(12,2) NOT NULL DEFAULT 0.00,
  \`status\` varchar(50) DEFAULT 'ACTIVE',
  \`bankAccount\` varchar(100) DEFAULT NULL,
  \`nid\` varchar(100) DEFAULT NULL,
  \`address\` text DEFAULT NULL,
  \`resignedDate\` varchar(50) DEFAULT NULL,
  \`resignationReason\` text DEFAULT NULL,
  \`settlementNotes\` text DEFAULT NULL,
  \`finalSettlementAmount\` decimal(12,2) DEFAULT 0.00,
  \`finalSettlementPaid\` tinyint(1) DEFAULT 0,
  \`settlementWalletId\` varchar(50) DEFAULT NULL,
  \`settlementWalletName\` varchar(150) DEFAULT NULL,
  \`createdBy\` varchar(100) DEFAULT NULL,
  \`created_at\` timestamp DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------
-- Table structure for \`employee_attendances\`
-- --------------------------------------------------------
DROP TABLE IF EXISTS \`employee_attendances\`;
CREATE TABLE \`employee_attendances\` (
  \`id\` varchar(80) NOT NULL PRIMARY KEY,
  \`employeeId\` varchar(50) NOT NULL,
  \`date\` varchar(50) NOT NULL,
  \`status\` varchar(30) NOT NULL DEFAULT 'PRESENT',
  \`checkInTime\` varchar(30) DEFAULT NULL,
  \`checkOutTime\` varchar(30) DEFAULT NULL,
  \`overtimeHours\` decimal(6,2) DEFAULT 0.00,
  \`note\` text DEFAULT NULL,
  \`markedBy\` varchar(100) DEFAULT NULL,
  \`updatedAt\` varchar(100) DEFAULT NULL,
  KEY \`idx_att_emp_date\` (\`employeeId\`, \`date\`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------
-- Table structure for \`advance_salaries\`
-- --------------------------------------------------------
DROP TABLE IF EXISTS \`advance_salaries\`;
CREATE TABLE \`advance_salaries\` (
  \`id\` varchar(100) NOT NULL PRIMARY KEY,
  \`voucherNo\` varchar(100) NOT NULL,
  \`employeeId\` varchar(50) NOT NULL,
  \`employeeName\` varchar(150) NOT NULL,
  \`amount\` decimal(12,2) NOT NULL DEFAULT 0.00,
  \`date\` varchar(50) NOT NULL,
  \`walletId\` varchar(50) DEFAULT NULL,
  \`walletName\` varchar(150) DEFAULT NULL,
  \`reason\` text DEFAULT NULL,
  \`isDeducted\` tinyint(1) NOT NULL DEFAULT 0,
  \`deductedInPayrollMonth\` varchar(50) DEFAULT NULL,
  \`createdBy\` varchar(100) DEFAULT NULL,
  \`created_at\` varchar(100) DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------
-- Table structure for \`payroll_history\`
-- --------------------------------------------------------
DROP TABLE IF EXISTS \`payroll_history\`;
CREATE TABLE \`payroll_history\` (
  \`id\` varchar(100) NOT NULL PRIMARY KEY,
  \`payrollMonth\` varchar(50) NOT NULL,
  \`employeeId\` varchar(50) NOT NULL,
  \`employeeName\` varchar(150) NOT NULL,
  \`employeeCode\` varchar(50) NOT NULL,
  \`designation\` varchar(100) NOT NULL,
  \`baseSalary\` decimal(12,2) NOT NULL DEFAULT 0.00,
  \`allowances\` decimal(12,2) NOT NULL DEFAULT 0.00,
  \`bonus\` decimal(12,2) NOT NULL DEFAULT 0.00,
  \`advanceDeduction\` decimal(12,2) NOT NULL DEFAULT 0.00,
  \`fineDeduction\` decimal(12,2) NOT NULL DEFAULT 0.00,
  \`grossPay\` decimal(12,2) NOT NULL DEFAULT 0.00,
  \`payableAmount\` decimal(12,2) NOT NULL DEFAULT 0.00,
  \`paidAmount\` decimal(12,2) NOT NULL DEFAULT 0.00,
  \`dueAmount\` decimal(12,2) NOT NULL DEFAULT 0.00,
  \`totalPaidSoFar\` decimal(12,2) NOT NULL DEFAULT 0.00,
  \`paymentType\` varchar(50) DEFAULT NULL,
  \`installmentNo\` int(11) DEFAULT 1,
  \`notes\` text DEFAULT NULL,
  \`netPay\` decimal(12,2) NOT NULL DEFAULT 0.00,
  \`paymentDate\` varchar(50) NOT NULL,
  \`walletId\` varchar(50) DEFAULT NULL,
  \`walletName\` varchar(150) DEFAULT NULL,
  \`status\` varchar(50) DEFAULT 'PAID',
  \`voucherNo\` varchar(100) NOT NULL,
  \`createdBy\` varchar(100) DEFAULT NULL,
  \`created_at\` varchar(100) DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------
-- Table structure for \`daybook_entries\`
-- --------------------------------------------------------
DROP TABLE IF EXISTS \`daybook_entries\`;
CREATE TABLE \`daybook_entries\` (
  \`id\` varchar(100) NOT NULL PRIMARY KEY,
  \`voucherNo\` varchar(100) NOT NULL,
  \`date\` varchar(50) NOT NULL,
  \`type\` varchar(50) NOT NULL,
  \`flow\` varchar(10) NOT NULL,
  \`partyId\` varchar(100) DEFAULT NULL,
  \`partyName\` varchar(200) DEFAULT NULL,
  \`partyType\` varchar(50) DEFAULT NULL,
  \`amount\` decimal(12,2) NOT NULL DEFAULT 0.00,
  \`walletId\` varchar(100) DEFAULT NULL,
  \`walletName\` varchar(150) DEFAULT NULL,
  \`referenceId\` varchar(100) DEFAULT NULL,
  \`referenceNo\` varchar(100) DEFAULT NULL,
  \`remarks\` text DEFAULT NULL,
  \`createdBy\` varchar(100) DEFAULT NULL,
  \`created_at\` varchar(100) DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------
-- Table structure for \`cash_adjustments\`
-- --------------------------------------------------------
DROP TABLE IF EXISTS \`cash_adjustments\`;
CREATE TABLE \`cash_adjustments\` (
  \`id\` varchar(100) NOT NULL PRIMARY KEY,
  \`voucherNo\` varchar(100) NOT NULL,
  \`date\` varchar(50) NOT NULL,
  \`type\` varchar(50) NOT NULL,
  \`amount\` decimal(12,2) NOT NULL DEFAULT 0.00,
  \`walletId\` varchar(100) NOT NULL,
  \`walletName\` varchar(150) DEFAULT NULL,
  \`reason\` text DEFAULT NULL,
  \`authorizedBy\` varchar(100) DEFAULT NULL,
  \`createdBy\` varchar(100) DEFAULT NULL,
  \`created_at\` varchar(100) DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------
-- Table structure for \`expired_return_logs\`
-- --------------------------------------------------------
DROP TABLE IF EXISTS \`expired_return_logs\`;
CREATE TABLE \`expired_return_logs\` (
  \`id\` varchar(100) NOT NULL PRIMARY KEY,
  \`date\` varchar(50) NOT NULL,
  \`productId\` varchar(50) NOT NULL,
  \`productName\` varchar(255) NOT NULL,
  \`sku\` varchar(100) NOT NULL,
  \`unit\` varchar(50) DEFAULT 'Pcs',
  \`quantity\` decimal(12,2) NOT NULL DEFAULT 0.00,
  \`purchasePrice\` decimal(12,2) NOT NULL DEFAULT 0.00,
  \`totalValue\` decimal(12,2) NOT NULL DEFAULT 0.00,
  \`actionType\` varchar(50) NOT NULL,
  \`notes\` text DEFAULT NULL,
  \`batchNumber\` varchar(100) DEFAULT NULL,
  \`purchaseInvoiceNo\` varchar(100) DEFAULT NULL,
  \`expDate\` varchar(50) DEFAULT NULL,
  \`createdBy\` varchar(100) DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------
-- Table structure for \`activity_logs\`
-- --------------------------------------------------------
DROP TABLE IF EXISTS \`activity_logs\`;
CREATE TABLE \`activity_logs\` (
  \`id\` varchar(100) NOT NULL PRIMARY KEY,
  \`timestamp\` varchar(50) NOT NULL,
  \`userId\` varchar(50) DEFAULT NULL,
  \`userName\` varchar(150) DEFAULT NULL,
  \`role\` varchar(50) DEFAULT NULL,
  \`action\` varchar(100) NOT NULL,
  \`module\` varchar(100) NOT NULL,
  \`details\` text DEFAULT NULL,
  \`ipAddress\` varchar(50) DEFAULT NULL,
  \`metadata_json\` longtext DEFAULT NULL,
  \`created_at\` timestamp DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------
-- Table structure for \`sms_config\`
-- --------------------------------------------------------
DROP TABLE IF EXISTS \`sms_config\`;
CREATE TABLE \`sms_config\` (
  \`id\` varchar(100) NOT NULL PRIMARY KEY,
  \`enabled\` tinyint(1) NOT NULL DEFAULT 0,
  \`provider\` varchar(100) NOT NULL,
  \`apiUrl\` text DEFAULT NULL,
  \`apiKey\` text DEFAULT NULL,
  \`senderId\` varchar(100) DEFAULT NULL,
  \`username\` varchar(150) DEFAULT NULL,
  \`password\` varchar(150) DEFAULT NULL,
  \`clientId\` varchar(150) DEFAULT NULL,
  \`httpMethod\` varchar(20) DEFAULT 'GET',
  \`requestFormat\` varchar(50) DEFAULT 'json',
  \`customProviders_json\` longtext DEFAULT NULL,
  \`customToParam\` varchar(100) DEFAULT NULL,
  \`customMsgParam\` varchar(100) DEFAULT NULL,
  \`customKeyParam\` varchar(100) DEFAULT NULL,
  \`customSenderParam\` varchar(100) DEFAULT NULL,
  \`customUserParam\` varchar(100) DEFAULT NULL,
  \`customPassParam\` varchar(100) DEFAULT NULL,
  \`customHeaders\` text DEFAULT NULL,
  \`autoSendOnSale\` tinyint(1) DEFAULT 1,
  \`autoSendOnPaymentIn\` tinyint(1) DEFAULT 1,
  \`autoSendOnInstallmentReminder\` tinyint(1) DEFAULT 1,
  \`autoSendOnWarrantyResolved\` tinyint(1) DEFAULT 1,
  \`saleTemplate\` text DEFAULT NULL,
  \`paymentInTemplate\` text DEFAULT NULL,
  \`dueReminderTemplate\` text DEFAULT NULL,
  \`warrantyResolvedTemplate\` text DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------
-- Table structure for \`sms_logs\`
-- --------------------------------------------------------
DROP TABLE IF EXISTS \`sms_logs\`;
CREATE TABLE \`sms_logs\` (
  \`id\` varchar(100) NOT NULL PRIMARY KEY,
  \`recipientPhone\` varchar(50) NOT NULL,
  \`recipientName\` varchar(150) DEFAULT NULL,
  \`message\` text NOT NULL,
  \`type\` varchar(50) NOT NULL,
  \`status\` varchar(50) NOT NULL,
  \`responseDetails\` text DEFAULT NULL,
  \`date\` varchar(50) NOT NULL,
  \`time\` varchar(50) DEFAULT NULL,
  \`created_at\` timestamp DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------
-- Table structure for \`warranty_policies\`
-- --------------------------------------------------------
DROP TABLE IF EXISTS \`warranty_policies\`;
CREATE TABLE \`warranty_policies\` (
  \`id\` varchar(100) NOT NULL PRIMARY KEY,
  \`name\` varchar(150) NOT NULL,
  \`nameBn\` varchar(150) DEFAULT NULL,
  \`duration\` int(11) NOT NULL DEFAULT 1,
  \`durationUnit\` varchar(50) NOT NULL DEFAULT 'MONTHS',
  \`terms\` text DEFAULT NULL,
  \`type\` varchar(50) NOT NULL DEFAULT 'REPAIR',
  \`isDefault\` tinyint(1) DEFAULT 0,
  \`created_at\` timestamp DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------
-- Table structure for \`warranty_records\`
-- --------------------------------------------------------
DROP TABLE IF EXISTS \`warranty_records\`;
CREATE TABLE \`warranty_records\` (
  \`id\` varchar(100) NOT NULL PRIMARY KEY,
  \`warrantyCode\` varchar(100) NOT NULL UNIQUE,
  \`invoiceId\` varchar(50) NOT NULL,
  \`invoiceNumber\` varchar(100) NOT NULL,
  \`saleDate\` varchar(50) NOT NULL,
  \`productId\` varchar(50) NOT NULL,
  \`productName\` varchar(255) NOT NULL,
  \`sku\` varchar(100) NOT NULL,
  \`serialNumber\` varchar(100) NOT NULL,
  \`customerId\` varchar(50) NOT NULL,
  \`customerName\` varchar(200) NOT NULL,
  \`customerPhone\` varchar(50) NOT NULL,
  \`warrantyType\` varchar(50) NOT NULL,
  \`duration\` int(11) NOT NULL DEFAULT 12,
  \`durationUnit\` varchar(50) NOT NULL DEFAULT 'MONTHS',
  \`startDate\` varchar(50) NOT NULL,
  \`expiryDate\` varchar(50) NOT NULL,
  \`status\` varchar(50) NOT NULL DEFAULT 'ACTIVE',
  \`terms\` text DEFAULT NULL,
  \`notes\` text DEFAULT NULL,
  \`createdBy\` varchar(100) DEFAULT NULL,
  \`createdAt\` varchar(50) DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------
-- Table structure for \`warranty_claims\`
-- --------------------------------------------------------
DROP TABLE IF EXISTS \`warranty_claims\`;
CREATE TABLE \`warranty_claims\` (
  \`id\` varchar(100) NOT NULL PRIMARY KEY,
  \`claimTicketNo\` varchar(100) NOT NULL UNIQUE,
  \`warrantyRecordId\` varchar(50) DEFAULT NULL,
  \`invoiceNumber\` varchar(100) NOT NULL,
  \`productId\` varchar(50) NOT NULL,
  \`productName\` varchar(255) NOT NULL,
  \`serialNumber\` varchar(100) NOT NULL,
  \`customerId\` varchar(50) NOT NULL,
  \`customerName\` varchar(200) NOT NULL,
  \`customerPhone\` varchar(50) NOT NULL,
  \`issueDescription\` text NOT NULL,
  \`physicalCondition\` text DEFAULT NULL,
  \`claimDate\` varchar(50) NOT NULL,
  \`expectedReturnDate\` varchar(50) DEFAULT NULL,
  \`status\` varchar(50) NOT NULL DEFAULT 'RECEIVED',
  \`claimType\` varchar(50) NOT NULL DEFAULT 'REPAIR',
  \`repairCost\` decimal(12,2) NOT NULL DEFAULT 0.00,
  \`customerCharge\` decimal(12,2) NOT NULL DEFAULT 0.00,
  \`replacementSerialNumber\` varchar(100) DEFAULT NULL,
  \`supplierId\` varchar(50) DEFAULT NULL,
  \`supplierName\` varchar(200) DEFAULT NULL,
  \`technicianNotes\` text DEFAULT NULL,
  \`actionsHistory_json\` longtext DEFAULT NULL,
  \`createdBy\` varchar(100) DEFAULT NULL,
  \`createdAt\` varchar(50) DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

\n`;

  // =========================================================================
  // INSERT LIVE DATA CHUNKS (FAULT-TOLERANT & HIGH PERFORMANCE)
  // =========================================================================

  // 1. Company Settings
  if (state.companySettings) {
    const cs = state.companySettings;
    sql += `-- Dumping data for table \`company_settings\`\n`;
    sql += `INSERT INTO \`company_settings\` (\`id\`, \`name\`, \`nameBn\`, \`slogan\`, \`phone\`, \`email\`, \`website\`, \`address\`, \`taxNumber\`, \`currencySymbol\`, \`currencyCode\`, \`logoUrl\`, \`signatureUrl\`, \`invoiceFooter\`, \`defaultVatPercent\`, \`invoicePrintType\`, \`invoiceTemplate\`, \`invoiceColorTheme\`, \`invoiceCustomPrimaryColor\`, \`invoiceCustomAccentColor\`, \`dashboardColorTheme\`, \`sidebarColorTheme\`, \`sidebarCustomColor\`, \`smsSenderId\`, \`apiEndpoint\`, \`autoSyncEnabled\`, \`autoSyncIntervalSeconds\`, \`productGenerics_json\`, \`productManufacturers_json\`, \`productUnits_json\`) VALUES (\n`;
    sql += `  'main_company',\n`;
    sql += `  ${sqlEscape(cs.name || '')},\n`;
    sql += `  ${sqlEscape(cs.nameBn || '')},\n`;
    sql += `  ${sqlEscape(cs.slogan || '')},\n`;
    sql += `  ${sqlEscape(cs.phone || '')},\n`;
    sql += `  ${sqlEscape(cs.email || '')},\n`;
    sql += `  ${sqlEscape(cs.website || '')},\n`;
    sql += `  ${sqlEscape(cs.address || '')},\n`;
    sql += `  ${sqlEscape(cs.taxNumber || '')},\n`;
    sql += `  ${sqlEscape(cs.currencySymbol || '৳')},\n`;
    sql += `  ${sqlEscape(cs.currencyCode || 'BDT')},\n`;
    sql += `  ${sqlEscape(cs.logoUrl || '')},\n`;
    sql += `  ${sqlEscape(cs.signatureUrl || '')},\n`;
    sql += `  ${sqlEscape(cs.invoiceFooter || '')},\n`;
    sql += `  ${cs.defaultVatPercent || 0},\n`;
    sql += `  ${sqlEscape(cs.invoicePrintType || 'A4')},\n`;
    sql += `  ${sqlEscape(cs.invoiceTemplate || 'MODERN_MINIMAL')},\n`;
    sql += `  ${sqlEscape(cs.invoiceColorTheme || 'INDIGO_VIOLET')},\n`;
    sql += `  ${sqlEscape(cs.invoiceCustomPrimaryColor || '#4F46E5')},\n`;
    sql += `  ${sqlEscape(cs.invoiceCustomAccentColor || '#06B6D4')},\n`;
    sql += `  ${sqlEscape(cs.dashboardColorTheme || 'INDIGO')},\n`;
    sql += `  ${sqlEscape(cs.sidebarColorTheme || 'INDIGO')},\n`;
    sql += `  ${sqlEscape(cs.sidebarCustomColor || '#4F46E5')},\n`;
    sql += `  ${sqlEscape(cs.smsSenderId || '')},\n`;
    sql += `  ${sqlEscape(cs.apiEndpoint || '')},\n`;
    sql += `  ${cs.autoSyncEnabled !== false ? 1 : 0},\n`;
    sql += `  ${cs.autoSyncIntervalSeconds || 5},\n`;
    sql += `  ${sqlEscape(cs.productGenerics || [])},\n`;
    sql += `  ${sqlEscape(cs.productManufacturers || [])},\n`;
    sql += `  ${sqlEscape(cs.productUnits || ['Pcs', 'CTN', 'Kg', 'Ltr', 'Box', 'Pack', 'Dozen', 'Meter', 'Bag'])}\n`;
    sql += `);\n\n`;
  }

  // 2. Users
  if (state.users && state.users.length > 0) {
    const userColumns = ['id', 'username', 'password', 'fullName', 'role', 'email', 'phone', 'isActive', 'permissions_json', 'subPermissions_json', 'avatar', 'lastLogin', 'lowStockEmailAlerts', 'lowStockSmsAlerts'];
    const userRows = state.users.map(u => [
      sqlEscape(u.id),
      sqlEscape(u.username),
      sqlEscape(u.password || ''),
      sqlEscape(u.fullName),
      sqlEscape(u.role),
      sqlEscape(u.email || ''),
      sqlEscape(u.phone || ''),
      u.isActive ? '1' : '0',
      sqlEscape(u.permissions || []),
      sqlEscape(u.subPermissions || []),
      sqlEscape(u.avatar || ''),
      sqlEscape(u.lastLogin || ''),
      u.lowStockEmailAlerts ? '1' : '0',
      u.lowStockSmsAlerts ? '1' : '0',
    ]);
    sql += buildChunkedInserts('users', userColumns, userRows);
  }

  // 3. Categories
  if (state.categories && state.categories.length > 0) {
    const catColumns = ['id', 'name', 'nameBn', 'code', 'description', 'icon', 'createdBy'];
    const catRows = state.categories.map(c => [
      sqlEscape(c.id),
      sqlEscape(c.name),
      sqlEscape(c.nameBn || ''),
      sqlEscape(c.code || ''),
      sqlEscape(c.description || ''),
      sqlEscape(c.icon || 'folder'),
      sqlEscape(c.createdBy || 'Admin'),
    ]);
    sql += buildChunkedInserts('categories', catColumns, catRows);
  }

  // 4. Products & Medicines
  if (state.products && state.products.length > 0) {
    const prodColumns = [
      'id', 'sku', 'barcode', 'name', 'nameBn', 'medicine', 'medicine_name', 'categoryId', 'categoryName',
      'purchasePrice', 'salesPrice', 'discount', 'discountType', 'expDate',
      'generic', 'manufacturer', 'dosageForm', 'strength', 'rackLocation', 'stripSize',
      'diseases_json', 'dosageSchedule', 'mealTiming', 'duration', 'instructions', 'precautions',
      'reorderLevel', 'stock', 'unit', 'batchNumber', 'batches_json',
      'image', 'imageUrl', 'description', 'hasWarranty', 'warrantyDuration',
      'warrantyUnit', 'warrantyType', 'warrantyTerms', 'requiresSerialNo',
      'createdBy', 'created_at'
    ];
    const prodRows = state.products.map(p => [
      sqlEscape(p.id),
      sqlEscape(p.sku),
      sqlEscape(p.barcode || p.sku),
      sqlEscape(p.name),
      sqlEscape(p.nameBn || ''),
      sqlEscape(p.name),
      sqlEscape(p.name),
      sqlEscape(p.categoryId || ''),
      sqlEscape(p.categoryName || ''),
      (p.purchasePrice || 0).toString(),
      (p.salesPrice || 0).toString(),
      (p.discount || 0).toString(),
      sqlEscape(p.discountType || 'flat'),
      sqlEscape(p.expDate || ''),
      sqlEscape(p.generic || ''),
      sqlEscape(p.manufacturer || ''),
      sqlEscape(p.dosageForm || ''),
      sqlEscape(p.strength || ''),
      sqlEscape(p.rackLocation || ''),
      p.stripSize ? p.stripSize.toString() : 'NULL',
      sqlEscape(p.diseases || []),
      sqlEscape(p.dosageSchedule || ''),
      sqlEscape(p.mealTiming || ''),
      sqlEscape(p.duration || ''),
      sqlEscape(p.instructions || ''),
      sqlEscape(p.precautions || ''),
      (p.reorderLevel || 5).toString(),
      (p.stock || 0).toString(),
      sqlEscape(p.unit || 'Pcs'),
      sqlEscape(p.batchNumber || ''),
      sqlEscape(p.batches || []),
      sqlEscape(p.image || p.imageUrl || ''),
      sqlEscape(p.imageUrl || p.image || ''),
      sqlEscape(p.description || ''),
      p.hasWarranty ? '1' : '0',
      p.warrantyDuration ? p.warrantyDuration.toString() : 'NULL',
      sqlEscape(p.warrantyUnit || ''),
      sqlEscape(p.warrantyType || ''),
      sqlEscape(p.warrantyTerms || ''),
      p.requiresSerialNo ? '1' : '0',
      sqlEscape(p.createdBy || 'Admin'),
      sqlEscape(p.createdAt || ''),
    ]);
    sql += buildChunkedInserts('products', prodColumns, prodRows);

    // Also populate dedicated medicines table
    const medColumns = [
      'id', 'medicine', 'medicine_name', 'sku', 'barcode', 'generic', 'brand',
      'manufacturer', 'strength', 'dosage_form', 'category', 'purchase_price',
      'sales_price', 'stock', 'unit', 'exp_date', 'batch_no', 'rack_location', 'created_at'
    ];
    const medRows = state.products.map(p => [
      sqlEscape(p.id),
      sqlEscape(p.name),
      sqlEscape(p.name),
      sqlEscape(p.sku),
      sqlEscape(p.barcode || p.sku),
      sqlEscape(p.generic || ''),
      sqlEscape(p.manufacturer || ''),
      sqlEscape(p.manufacturer || ''),
      sqlEscape(p.strength || ''),
      sqlEscape(p.dosageForm || ''),
      sqlEscape(p.categoryName || ''),
      (p.purchasePrice || 0).toString(),
      (p.salesPrice || 0).toString(),
      (p.stock || 0).toString(),
      sqlEscape(p.unit || 'Pcs'),
      sqlEscape(p.expDate || ''),
      sqlEscape(p.batchNumber || ''),
      sqlEscape(p.rackLocation || ''),
      sqlEscape(p.createdAt || ''),
    ]);
    sql += buildChunkedInserts('medicines', medColumns, medRows);
  }

  // 4b. Disease Categories
  if (state.diseaseCategories && state.diseaseCategories.length > 0) {
    const disCatColumns = ['id', 'name', 'nameBn', 'isDefault'];
    const disCatRows = state.diseaseCategories.map(dc => [
      sqlEscape(dc.id),
      sqlEscape(dc.name),
      sqlEscape(dc.nameBn),
      dc.isDefault ? '1' : '0'
    ]);
    sql += buildChunkedInserts('disease_categories', disCatColumns, disCatRows);
  }

  // 4c. Disease Master
  if (state.diseaseMaster && state.diseaseMaster.length > 0) {
    const disColumns = ['id', 'diseaseName', 'diseaseNameBn', 'category', 'categoryBn', 'symptoms_json', 'description', 'recommendedMedicines_json'];
    const disRows = state.diseaseMaster.map(d => [
      sqlEscape(d.id),
      sqlEscape(d.diseaseName),
      sqlEscape(d.diseaseNameBn),
      sqlEscape(d.category),
      sqlEscape(d.categoryBn || ''),
      sqlEscape(d.symptoms || []),
      sqlEscape(d.description || ''),
      sqlEscape(d.recommendedMedicines || [])
    ]);
    sql += buildChunkedInserts('disease_master', disColumns, disRows);
  }

  // 5. Parties (Customers & Suppliers)
  if (state.parties && state.parties.length > 0) {
    const partyColumns = ['id', 'serialNumber', 'type', 'name', 'nameBn', 'phone', 'email', 'companyName', 'address', 'openingBalance', 'currentBalance', 'creditLimit', 'status', 'taxNumber', 'bankDetails', 'createdBy', 'created_at'];
    const partyRows = state.parties.map(p => [
      sqlEscape(p.id),
      sqlEscape(p.serialNumber || ''),
      sqlEscape(p.type),
      sqlEscape(p.name),
      sqlEscape(p.nameBn || ''),
      sqlEscape(p.phone),
      sqlEscape(p.email || ''),
      sqlEscape(p.companyName || ''),
      sqlEscape(p.address || ''),
      (p.openingBalance || 0).toString(),
      (p.currentBalance || 0).toString(),
      (p.creditLimit || 0).toString(),
      sqlEscape(p.status || 'ACTIVE'),
      sqlEscape(p.taxNumber || ''),
      sqlEscape(p.bankDetails || ''),
      sqlEscape(p.createdBy || 'Admin'),
      sqlEscape(p.createdAt || ''),
    ]);
    sql += buildChunkedInserts('parties', partyColumns, partyRows);
  }

  // 6. Wallets
  if (state.wallets && state.wallets.length > 0) {
    const walletColumns = ['id', 'name', 'nameBn', 'type', 'accountNumber', 'bankName', 'branch', 'balance', 'isActive', 'colorCode', 'createdBy'];
    const walletRows = state.wallets.map(w => [
      sqlEscape(w.id),
      sqlEscape(w.name),
      sqlEscape(w.nameBn || ''),
      sqlEscape(w.type),
      sqlEscape(w.accountNumber || ''),
      sqlEscape(w.bankName || ''),
      sqlEscape(w.branch || ''),
      (w.balance || 0).toString(),
      w.isActive ? '1' : '0',
      sqlEscape(w.colorCode || ''),
      sqlEscape(w.createdBy || 'Admin'),
    ]);
    sql += buildChunkedInserts('wallets', walletColumns, walletRows);
  }

  // 7. Sales Invoices
  if (state.saleInvoices && state.saleInvoices.length > 0) {
    const saleColumns = ['id', 'invoiceNumber', 'date', 'customerId', 'customerName', 'customerPhone', 'customerAddress', 'subtotal', 'discount', 'discountType', 'vatAmount', 'grandTotal', 'paidAmount', 'dueAmount', 'paymentMethod', 'walletId', 'walletName', 'status', 'notes', 'cashierName', 'isInstallmentSale', 'installmentPlanId', 'items_json', 'createdBy', 'created_at'];
    const saleRows = state.saleInvoices.map(s => [
      sqlEscape(s.id),
      sqlEscape(s.invoiceNumber),
      sqlEscape(s.date),
      sqlEscape(s.customerId || ''),
      sqlEscape(s.customerName || ''),
      sqlEscape(s.customerPhone || ''),
      sqlEscape(s.customerAddress || ''),
      (s.subtotal || 0).toString(),
      (s.discount || 0).toString(),
      sqlEscape(s.discountType || 'flat'),
      (s.vatAmount || 0).toString(),
      (s.grandTotal || 0).toString(),
      (s.paidAmount || 0).toString(),
      (s.dueAmount || 0).toString(),
      sqlEscape(s.paymentMethod || 'CASH'),
      sqlEscape(s.walletId || ''),
      sqlEscape(s.walletName || ''),
      sqlEscape(s.status || 'PAID'),
      sqlEscape(s.notes || ''),
      sqlEscape(s.cashierName || ''),
      s.isInstallmentSale ? '1' : '0',
      sqlEscape(s.installmentPlanId || ''),
      sqlEscape(s.items || []),
      sqlEscape(s.createdBy || s.cashierName || 'Admin'),
      sqlEscape(s.createdAt || ''),
    ]);
    sql += buildChunkedInserts('sales_invoices', saleColumns, saleRows);
  }

  // 8. Sales Returns
  if (state.saleReturns && state.saleReturns.length > 0) {
    const sReturnColumns = ['id', 'returnNumber', 'originalInvoiceNumber', 'invoiceId', 'date', 'customerId', 'customerName', 'totalRefund', 'refundWalletId', 'refundWalletName', 'reason', 'items_json', 'createdBy', 'created_at'];
    const sReturnRows = state.saleReturns.map(r => [
      sqlEscape(r.id),
      sqlEscape(r.returnNumber),
      sqlEscape(r.originalInvoiceNumber),
      sqlEscape(r.invoiceId),
      sqlEscape(r.date),
      sqlEscape(r.customerId || ''),
      sqlEscape(r.customerName || ''),
      (r.totalRefund || 0).toString(),
      sqlEscape(r.refundWalletId || ''),
      sqlEscape(r.refundWalletName || ''),
      sqlEscape(r.reason || ''),
      sqlEscape(r.items || []),
      sqlEscape(r.createdBy || 'Admin'),
      sqlEscape(r.createdAt || ''),
    ]);
    sql += buildChunkedInserts('sales_returns', sReturnColumns, sReturnRows);
  }

  // 9. Quotations (Price Quotes)
  if (state.quotations && state.quotations.length > 0) {
    const quoteColumns = ['id', 'quotationNumber', 'date', 'validUntil', 'customerId', 'customerName', 'customerPhone', 'customerAddress', 'subtotal', 'discount', 'discountType', 'vatAmount', 'grandTotal', 'status', 'salesPerson', 'notes', 'items_json', 'createdBy', 'created_at'];
    const quoteRows = state.quotations.map(q => [
      sqlEscape(q.id),
      sqlEscape(q.quotationNumber),
      sqlEscape(q.date),
      sqlEscape((q as any).validUntil || q.expiryDate || ''),
      sqlEscape(q.customerId || ''),
      sqlEscape(q.customerName || ''),
      sqlEscape(q.customerPhone || ''),
      sqlEscape(q.customerAddress || ''),
      (q.subtotal || 0).toString(),
      (q.discount || 0).toString(),
      sqlEscape(q.discountType || 'flat'),
      (q.taxAmount || 0).toString(),
      (q.grandTotal || 0).toString(),
      sqlEscape(q.status || 'DRAFT'),
      sqlEscape((q as any).salesPerson || q.createdBy || ''),
      sqlEscape(q.notes || ''),
      sqlEscape(q.items || []),
      sqlEscape(q.createdBy || 'Admin'),
      sqlEscape((q as any).createdAt || q.date || ''),
    ]);
    sql += buildChunkedInserts('quotations', quoteColumns, quoteRows);
  }

  // 9b. Sales Orders
  if (state.salesOrders && state.salesOrders.length > 0) {
    const soColumns = [
      'id', 'orderNumber', 'date', 'deliveryDate', 'customerId', 'customerName', 
      'customerPhone', 'customerAddress', 'subtotal', 'discount', 'discountType', 
      'taxAmount', 'grandTotal', 'status', 'notes', 'walletId', 'paidAmount', 
      'createdBy', 'convertedSaleInvoiceId', 'items_json', 'createdAt'
    ];
    const soRows = state.salesOrders.map(so => [
      sqlEscape(so.id),
      sqlEscape(so.orderNumber),
      sqlEscape(so.date),
      sqlEscape(so.deliveryDate || ''),
      sqlEscape(so.customerId),
      sqlEscape(so.customerName),
      sqlEscape(so.customerPhone),
      sqlEscape(so.customerAddress || ''),
      (so.subtotal || 0).toString(),
      (so.discount || 0).toString(),
      sqlEscape(so.discountType || 'flat'),
      (so.taxAmount || 0).toString(),
      (so.grandTotal || 0).toString(),
      sqlEscape(so.status),
      sqlEscape(so.notes || ''),
      sqlEscape(so.walletId || ''),
      (so.paidAmount || 0).toString(),
      sqlEscape(so.createdBy || ''),
      sqlEscape(so.convertedSaleInvoiceId || ''),
      sqlEscape(so.items || []),
      sqlEscape(so.createdAt || '')
    ]);
    sql += buildChunkedInserts('sales_orders', soColumns, soRows);
  }

  // 10. Purchase Invoices
  if (state.purchaseInvoices && state.purchaseInvoices.length > 0) {
    const purColumns = ['id', 'billNumber', 'supplierInvoiceNo', 'date', 'supplierId', 'supplierName', 'supplierPhone', 'subtotal', 'discount', 'taxAmount', 'grandTotal', 'paidAmount', 'dueAmount', 'paymentMethod', 'walletId', 'walletName', 'status', 'notes', 'items_json', 'createdBy', 'created_at'];
    const purRows = state.purchaseInvoices.map(p => [
      sqlEscape(p.id),
      sqlEscape(p.billNumber),
      sqlEscape(p.supplierInvoiceNo || ''),
      sqlEscape(p.date),
      sqlEscape(p.supplierId || ''),
      sqlEscape(p.supplierName || ''),
      sqlEscape(p.supplierPhone || ''),
      (p.subtotal || 0).toString(),
      (p.discount || 0).toString(),
      (p.taxAmount || 0).toString(),
      (p.grandTotal || 0).toString(),
      (p.paidAmount || 0).toString(),
      (p.dueAmount || 0).toString(),
      sqlEscape(p.paymentMethod || 'CASH'),
      sqlEscape(p.walletId || ''),
      sqlEscape(p.walletName || ''),
      sqlEscape(p.status || 'PAID'),
      sqlEscape(p.notes || ''),
      sqlEscape(p.items || []),
      sqlEscape(p.createdBy || 'Admin'),
      sqlEscape(p.createdAt || ''),
    ]);
    sql += buildChunkedInserts('purchase_invoices', purColumns, purRows);
  }

  // 11. Purchase Returns
  if (state.purchaseReturns && state.purchaseReturns.length > 0) {
    const pReturnColumns = ['id', 'returnNumber', 'originalBillNumber', 'purchaseId', 'date', 'supplierId', 'supplierName', 'totalAmount', 'refundWalletId', 'refundWalletName', 'reason', 'items_json', 'createdBy', 'created_at'];
    const pReturnRows = state.purchaseReturns.map(r => [
      sqlEscape(r.id),
      sqlEscape(r.returnNumber),
      sqlEscape(r.originalBillNumber),
      sqlEscape(r.purchaseId),
      sqlEscape(r.date),
      sqlEscape(r.supplierId || ''),
      sqlEscape(r.supplierName || ''),
      (r.totalAmount || 0).toString(),
      sqlEscape(r.refundWalletId || ''),
      sqlEscape(r.refundWalletName || ''),
      sqlEscape(r.reason || ''),
      sqlEscape(r.items || []),
      sqlEscape(r.createdBy || 'Admin'),
      sqlEscape(r.createdAt || ''),
    ]);
    sql += buildChunkedInserts('purchase_returns', pReturnColumns, pReturnRows);
  }

  // 12. Purchase Orders (PO)
  if (state.purchaseOrders && state.purchaseOrders.length > 0) {
    const poColumns = ['id', 'poNumber', 'supplierId', 'supplierName', 'supplierPhone', 'date', 'expectedDeliveryDate', 'totalAmount', 'status', 'notes', 'items_json', 'createdBy', 'created_at'];
    const poRows = state.purchaseOrders.map(po => [
      sqlEscape(po.id),
      sqlEscape(po.poNumber),
      sqlEscape(po.supplierId || ''),
      sqlEscape(po.supplierName || ''),
      sqlEscape(po.supplierPhone || ''),
      sqlEscape(po.date),
      sqlEscape(po.expectedDeliveryDate || ''),
      (po.grandTotal || 0).toString(),
      sqlEscape(po.status || 'PENDING'),
      sqlEscape(po.notes || ''),
      sqlEscape(po.items || []),
      sqlEscape(po.createdBy || 'Admin'),
      sqlEscape(po.createdAt || ''),
    ]);
    sql += buildChunkedInserts('purchase_orders', poColumns, poRows);
  }

  // 13. Deleted Sales Invoices
  if (state.deletedSaleInvoices && state.deletedSaleInvoices.length > 0) {
    const delColumns = ['id', 'invoiceNumber', 'deletedAt', 'deletedBy', 'reason', 'originalInvoice_json'];
    const delRows = state.deletedSaleInvoices.map(d => [
      sqlEscape(d.id),
      sqlEscape(d.invoiceNumber || d.invoiceSnapshot?.invoiceNumber || ''),
      sqlEscape(d.deletedAt || ''),
      sqlEscape(typeof d.deletedBy === 'object' ? d.deletedBy?.fullName : (d.deletedBy || '')),
      sqlEscape(d.deletionReason || ''),
      sqlEscape(d.invoiceSnapshot || {}),
    ]);
    sql += buildChunkedInserts('deleted_sales_invoices', delColumns, delRows);
  }

  // 13b. Deleted Purchase Invoices
  if (state.deletedPurchaseInvoices && state.deletedPurchaseInvoices.length > 0) {
    const delPurColumns = ['id', 'billNumber', 'deletedAt', 'deletedBy', 'reason', 'originalPurchase_json'];
    const delPurRows = state.deletedPurchaseInvoices.map((d: any) => [
      sqlEscape(d.id),
      sqlEscape(d.billNumber || d.purchaseSnapshot?.billNumber || ''),
      sqlEscape(d.deletedAt || ''),
      sqlEscape(typeof d.deletedBy === 'object' ? d.deletedBy?.fullName : (d.deletedBy || '')),
      sqlEscape(d.deletionReason || ''),
      sqlEscape(d.purchaseSnapshot || d.invoiceSnapshot || {}),
    ]);
    sql += buildChunkedInserts('deleted_purchase_invoices', delPurColumns, delPurRows);
  }

  // 14. Installment Schemes (EMI)
  if (state.installmentSchemes && state.installmentSchemes.length > 0) {
    const emiColumns = ['id', 'schemeNumber', 'customerId', 'customerName', 'customerPhone', 'invoiceId', 'invoiceNumber', 'productName', 'totalPrice', 'downPayment', 'principalAmount', 'interestRate', 'interestAmount', 'totalPayable', 'totalInstallments', 'frequency', 'emiAmount', 'startDate', 'status', 'guarantorName', 'guarantorPhone', 'guarantorNid', 'notes', 'schedules_json', 'createdBy', 'created_at'];
    const emiRows = state.installmentSchemes.map(e => [
      sqlEscape(e.id),
      sqlEscape(e.schemeNumber),
      sqlEscape(e.customerId),
      sqlEscape(e.customerName),
      sqlEscape(e.customerPhone),
      sqlEscape(e.invoiceId || ''),
      sqlEscape(e.invoiceNumber || ''),
      sqlEscape(e.productName),
      (e.totalPrice || 0).toString(),
      (e.downPayment || 0).toString(),
      (e.principalAmount || 0).toString(),
      (e.interestRate || 0).toString(),
      (e.interestAmount || 0).toString(),
      (e.totalPayable || 0).toString(),
      (e.totalInstallments || 6).toString(),
      sqlEscape(e.frequency || 'MONTHLY'),
      (e.emiAmount || 0).toString(),
      sqlEscape(e.startDate),
      sqlEscape(e.status || 'ACTIVE'),
      sqlEscape(e.guarantorName || ''),
      sqlEscape(e.guarantorPhone || ''),
      sqlEscape(e.guarantorNid || ''),
      sqlEscape(e.notes || ''),
      sqlEscape(e.schedules || []),
      sqlEscape(e.createdBy || 'Admin'),
      sqlEscape(e.createdAt || ''),
    ]);
    sql += buildChunkedInserts('installment_schemes', emiColumns, emiRows);
  }

  // 15. Expense Categories
  if (state.expenseCategories && state.expenseCategories.length > 0) {
    const expCatColumns = ['id', 'name', 'nameBn', 'code', 'description', 'budgetMonthly', 'createdBy'];
    const expCatRows = state.expenseCategories.map(ec => [
      sqlEscape(ec.id),
      sqlEscape(ec.name),
      sqlEscape(ec.nameBn || ''),
      sqlEscape(ec.code),
      sqlEscape(ec.description || ''),
      (ec.budgetMonthly || 0).toString(),
      sqlEscape(ec.createdBy || 'Admin'),
    ]);
    sql += buildChunkedInserts('expense_categories', expCatColumns, expCatRows);
  }

  // 16. Expense Vouchers
  if (state.expenseVouchers && state.expenseVouchers.length > 0) {
    const expColumns = ['id', 'voucherNo', 'date', 'categoryId', 'categoryName', 'category', 'amount', 'walletId', 'walletName', 'payee', 'receiptNo', 'note', 'remarks', 'createdBy', 'created_at'];
    const expRows = state.expenseVouchers.map(ev => [
      sqlEscape(ev.id),
      sqlEscape(ev.voucherNo),
      sqlEscape(ev.date),
      sqlEscape(ev.categoryId),
      sqlEscape(ev.categoryName),
      sqlEscape(ev.category || ''),
      (ev.amount || 0).toString(),
      sqlEscape(ev.walletId || ''),
      sqlEscape(ev.walletName || ''),
      sqlEscape(ev.payee || ''),
      sqlEscape(ev.receiptNo || ''),
      sqlEscape(ev.note || ''),
      sqlEscape(ev.remarks || ''),
      sqlEscape(ev.createdBy || 'Admin'),
      sqlEscape(ev.createdAt || ''),
    ]);
    sql += buildChunkedInserts('expense_vouchers', expColumns, expRows);
  }

  // 17. Employees
  if (state.employees && state.employees.length > 0) {
    const empColumns = ['id', 'employeeCode', 'name', 'nameBn', 'phone', 'email', 'designation', 'department', 'joiningDate', 'baseSalary', 'houseRentAllowance', 'medicalAllowance', 'conveyanceAllowance', 'status', 'bankAccount', 'nid', 'address', 'resignedDate', 'resignationReason', 'settlementNotes', 'finalSettlementAmount', 'finalSettlementPaid', 'settlementWalletId', 'settlementWalletName', 'createdBy'];
    const empRows = state.employees.map(emp => [
      sqlEscape(emp.id),
      sqlEscape(emp.employeeCode),
      sqlEscape(emp.name),
      sqlEscape(emp.nameBn || ''),
      sqlEscape(emp.phone),
      sqlEscape(emp.email || ''),
      sqlEscape(emp.designation),
      sqlEscape(emp.department),
      sqlEscape(emp.joiningDate || ''),
      (emp.baseSalary || 0).toString(),
      (emp.houseRentAllowance || 0).toString(),
      (emp.medicalAllowance || 0).toString(),
      (emp.conveyanceAllowance || 0).toString(),
      sqlEscape(emp.status || 'ACTIVE'),
      sqlEscape(emp.bankAccount || ''),
      sqlEscape(emp.nid || ''),
      sqlEscape(emp.address || ''),
      sqlEscape(emp.resignedDate || ''),
      sqlEscape(emp.resignationReason || ''),
      sqlEscape(emp.settlementNotes || ''),
      (emp.finalSettlementAmount || 0).toString(),
      emp.finalSettlementPaid ? '1' : '0',
      sqlEscape(emp.settlementWalletId || ''),
      sqlEscape(emp.settlementWalletName || ''),
      sqlEscape(emp.createdBy || 'Admin'),
    ]);
    sql += buildChunkedInserts('employees', empColumns, empRows);
  }

  // 17b. Employee Attendances
  if (state.employeeAttendances && state.employeeAttendances.length > 0) {
    const attColumns = ['id', 'employeeId', 'date', 'status', 'checkInTime', 'checkOutTime', 'overtimeHours', 'note', 'markedBy', 'updatedAt'];
    const attRows = state.employeeAttendances.map(att => [
      sqlEscape(att.id),
      sqlEscape(att.employeeId),
      sqlEscape(att.date),
      sqlEscape(att.status || 'PRESENT'),
      sqlEscape(att.checkInTime || ''),
      sqlEscape(att.checkOutTime || ''),
      (att.overtimeHours || 0).toString(),
      sqlEscape(att.note || ''),
      sqlEscape(att.markedBy || att.updatedBy || att.createdBy || ''),
      sqlEscape(att.updatedAt || ''),
    ]);
    sql += buildChunkedInserts('employee_attendances', attColumns, attRows);
  }

  // 18. Advance Salaries
  if (state.advanceSalaries && state.advanceSalaries.length > 0) {
    const advColumns = ['id', 'voucherNo', 'employeeId', 'employeeName', 'amount', 'date', 'walletId', 'walletName', 'reason', 'isDeducted', 'deductedInPayrollMonth', 'createdBy', 'created_at'];
    const advRows = state.advanceSalaries.map(a => [
      sqlEscape(a.id),
      sqlEscape(a.voucherNo),
      sqlEscape(a.employeeId),
      sqlEscape(a.employeeName),
      (a.amount || 0).toString(),
      sqlEscape(a.date),
      sqlEscape(a.walletId || ''),
      sqlEscape(a.walletName || ''),
      sqlEscape(a.reason || ''),
      a.isDeducted ? '1' : '0',
      sqlEscape(a.deductedInPayrollMonth || ''),
      sqlEscape(a.createdBy || 'Admin'),
      sqlEscape(a.createdAt || ''),
    ]);
    sql += buildChunkedInserts('advance_salaries', advColumns, advRows);
  }

  // 19. Payroll History
  if (state.payrollHistory && state.payrollHistory.length > 0) {
    const payColumns = ['id', 'payrollMonth', 'employeeId', 'employeeName', 'employeeCode', 'designation', 'baseSalary', 'allowances', 'bonus', 'advanceDeduction', 'fineDeduction', 'grossPay', 'payableAmount', 'paidAmount', 'dueAmount', 'totalPaidSoFar', 'paymentType', 'installmentNo', 'notes', 'netPay', 'paymentDate', 'walletId', 'walletName', 'status', 'voucherNo', 'createdBy', 'created_at'];
    const payRows = state.payrollHistory.map(ph => [
      sqlEscape(ph.id),
      sqlEscape(ph.payrollMonth),
      sqlEscape(ph.employeeId),
      sqlEscape(ph.employeeName),
      sqlEscape(ph.employeeCode),
      sqlEscape(ph.designation),
      (ph.baseSalary || 0).toString(),
      (ph.allowances || 0).toString(),
      (ph.bonus || 0).toString(),
      (ph.advanceDeduction || 0).toString(),
      (ph.fineDeduction || 0).toString(),
      (ph.grossPay || 0).toString(),
      (ph.payableAmount || 0).toString(),
      (ph.paidAmount || 0).toString(),
      (ph.dueAmount || 0).toString(),
      (ph.totalPaidSoFar || 0).toString(),
      sqlEscape(ph.paymentType || ''),
      (ph.installmentNo || 1).toString(),
      sqlEscape(ph.notes || ''),
      (ph.netPay || 0).toString(),
      sqlEscape(ph.paymentDate),
      sqlEscape(ph.walletId || ''),
      sqlEscape(ph.walletName || ''),
      sqlEscape(ph.status || 'PAID'),
      sqlEscape(ph.voucherNo),
      sqlEscape(ph.createdBy || 'Admin'),
      sqlEscape(ph.createdAt || ''),
    ]);
    sql += buildChunkedInserts('payroll_history', payColumns, payRows);
  }

  // 20. DayBook Entries
  if (state.dayBookEntries && state.dayBookEntries.length > 0) {
    const dbColumns = ['id', 'voucherNo', 'date', 'type', 'flow', 'partyId', 'partyName', 'partyType', 'amount', 'walletId', 'walletName', 'referenceId', 'referenceNo', 'remarks', 'createdBy', 'created_at'];
    const dbRows = state.dayBookEntries.map(d => [
      sqlEscape(d.id),
      sqlEscape(d.voucherNo),
      sqlEscape(d.date),
      sqlEscape(d.type),
      sqlEscape(d.flow),
      sqlEscape(d.partyId || ''),
      sqlEscape(d.partyName || ''),
      sqlEscape(d.partyType || ''),
      (d.amount || 0).toString(),
      sqlEscape(d.walletId || ''),
      sqlEscape(d.walletName || ''),
      sqlEscape(d.referenceId || ''),
      sqlEscape(d.referenceNo || ''),
      sqlEscape(d.remarks || ''),
      sqlEscape(d.createdBy || 'Admin'),
      sqlEscape(d.createdAt || ''),
    ]);
    sql += buildChunkedInserts('daybook_entries', dbColumns, dbRows);
  }

  // 21. Cash Adjustments
  if (state.cashAdjustments && state.cashAdjustments.length > 0) {
    const caColumns = ['id', 'voucherNo', 'date', 'type', 'amount', 'walletId', 'walletName', 'reason', 'authorizedBy', 'createdBy', 'created_at'];
    const caRows = state.cashAdjustments.map(ca => [
      sqlEscape(ca.id),
      sqlEscape(ca.voucherNo),
      sqlEscape(ca.date),
      sqlEscape(ca.type),
      (ca.amount || 0).toString(),
      sqlEscape(ca.walletId),
      sqlEscape(ca.walletName || ''),
      sqlEscape(ca.reason || ''),
      sqlEscape(ca.authorizedBy || ''),
      sqlEscape(ca.createdBy || ca.authorizedBy || 'Admin'),
      sqlEscape(ca.createdAt || ''),
    ]);
    sql += buildChunkedInserts('cash_adjustments', caColumns, caRows);
  }

  // 22. Activity Logs
  if (state.activityLogs && state.activityLogs.length > 0) {
    const actColumns = ['id', 'timestamp', 'userId', 'userName', 'role', 'action', 'module', 'details', 'ipAddress', 'metadata_json'];
    const actRows = state.activityLogs.map(al => [
      sqlEscape(al.id),
      sqlEscape(al.timestamp),
      sqlEscape(al.userId || ''),
      sqlEscape(al.userName || ''),
      sqlEscape(al.role || ''),
      sqlEscape(al.actionType),
      sqlEscape(al.title),
      sqlEscape(al.description || ''),
      sqlEscape(al.ip || '103.145.74.22'),
      sqlEscape({ targetId: al.targetId, targetName: al.targetName, severity: al.severity, location: al.location, device: al.device }),
    ]);
    sql += buildChunkedInserts('activity_logs', actColumns, actRows);
  }

  // 23. Expired Return Logs
  if (state.expiredReturnLogs && state.expiredReturnLogs.length > 0) {
    const expLogColumns = ['id', 'date', 'productId', 'productName', 'sku', 'unit', 'quantity', 'purchasePrice', 'totalValue', 'actionType', 'notes', 'batchNumber', 'purchaseInvoiceNo', 'expDate', 'createdBy'];
    const expLogRows = state.expiredReturnLogs.map(l => [
      sqlEscape(l.id),
      sqlEscape(l.date),
      sqlEscape(l.productId),
      sqlEscape(l.productName),
      sqlEscape(l.sku),
      sqlEscape(l.unit || 'Pcs'),
      (l.quantity || 0).toString(),
      (l.purchasePrice || 0).toString(),
      (l.totalValue || 0).toString(),
      sqlEscape(l.actionType),
      sqlEscape(l.notes || ''),
      sqlEscape(l.batchNumber || ''),
      sqlEscape(l.purchaseInvoiceNo || ''),
      sqlEscape(l.expDate || ''),
      sqlEscape(l.createdBy || 'Admin'),
    ]);
    sql += buildChunkedInserts('expired_return_logs', expLogColumns, expLogRows);
  }

  // 24. SMS Config
  if (state.smsConfig) {
    const sc = state.smsConfig;
    sql += `-- Dumping data for table \`sms_config\`\n`;
    sql += `INSERT INTO \`sms_config\` (\`id\`, \`enabled\`, \`provider\`, \`apiUrl\`, \`apiKey\`, \`senderId\`, \`username\`, \`password\`, \`clientId\`, \`httpMethod\`, \`requestFormat\`, \`customProviders_json\`, \`customToParam\`, \`customMsgParam\`, \`customKeyParam\`, \`customSenderParam\`, \`customUserParam\`, \`customPassParam\`, \`customHeaders\`, \`autoSendOnSale\`, \`autoSendOnPaymentIn\`, \`autoSendOnInstallmentReminder\`, \`autoSendOnWarrantyResolved\`, \`saleTemplate\`, \`paymentInTemplate\`, \`dueReminderTemplate\`, \`warrantyResolvedTemplate\`) VALUES (\n`;
    sql += `  'main_sms_config',\n`;
    sql += `  ${sc.enabled ? 1 : 0},\n`;
    sql += `  ${sqlEscape(sc.provider)},\n`;
    sql += `  ${sqlEscape(sc.apiUrl || '')},\n`;
    sql += `  ${sqlEscape(sc.apiKey || '')},\n`;
    sql += `  ${sqlEscape(sc.senderId || '')},\n`;
    sql += `  ${sqlEscape(sc.username || '')},\n`;
    sql += `  ${sqlEscape(sc.password || '')},\n`;
    sql += `  ${sqlEscape(sc.clientId || '')},\n`;
    sql += `  ${sqlEscape(sc.httpMethod || 'GET')},\n`;
    sql += `  ${sqlEscape(sc.requestFormat || 'json')},\n`;
    sql += `  ${sqlEscape(sc.customProviders || [])},\n`;
    sql += `  ${sqlEscape(sc.customToParam || '')},\n`;
    sql += `  ${sqlEscape(sc.customMsgParam || '')},\n`;
    sql += `  ${sqlEscape(sc.customKeyParam || '')},\n`;
    sql += `  ${sqlEscape(sc.customSenderParam || '')},\n`;
    sql += `  ${sqlEscape(sc.customUserParam || '')},\n`;
    sql += `  ${sqlEscape(sc.customPassParam || '')},\n`;
    sql += `  ${sqlEscape(sc.customHeaders || '')},\n`;
    sql += `  ${sc.autoSendOnSale !== false ? 1 : 0},\n`;
    sql += `  ${sc.autoSendOnPaymentIn !== false ? 1 : 0},\n`;
    sql += `  ${sc.autoSendOnInstallmentReminder !== false ? 1 : 0},\n`;
    sql += `  ${sc.autoSendOnWarrantyResolved !== false ? 1 : 0},\n`;
    sql += `  ${sqlEscape(sc.saleTemplate || '')},\n`;
    sql += `  ${sqlEscape(sc.paymentInTemplate || '')},\n`;
    sql += `  ${sqlEscape(sc.dueReminderTemplate || '')},\n`;
    sql += `  ${sqlEscape(sc.warrantyResolvedTemplate || '')}\n`;
    sql += `);\n\n`;
  }

  // 25. SMS Logs
  if (state.smsLogs && state.smsLogs.length > 0) {
    const smsColumns = ['id', 'recipientPhone', 'recipientName', 'message', 'type', 'status', 'responseDetails', 'date', 'time'];
    const smsRows = state.smsLogs.map(sl => [
      sqlEscape(sl.id),
      sqlEscape(sl.recipientPhone),
      sqlEscape(sl.recipientName || ''),
      sqlEscape(sl.message),
      sqlEscape(sl.type || 'TEST'),
      sqlEscape(sl.status || 'SENT'),
      sqlEscape(sl.responseDetails || ''),
      sqlEscape(sl.date),
      sqlEscape(sl.time || ''),
    ]);
    sql += buildChunkedInserts('sms_logs', smsColumns, smsRows);
  }

  // 26. Warranty Policies
  if (state.warrantyPolicies && state.warrantyPolicies.length > 0) {
    const wpColumns = ['id', 'name', 'nameBn', 'duration', 'durationUnit', 'terms', 'type', 'isDefault'];
    const wpRows = state.warrantyPolicies.map(wp => [
      sqlEscape(wp.id),
      sqlEscape(wp.name),
      sqlEscape(wp.nameBn || ''),
      (wp.duration || 1).toString(),
      sqlEscape(wp.durationUnit || 'MONTHS'),
      sqlEscape(wp.terms || ''),
      sqlEscape(wp.type || 'REPAIR'),
      (wp.isDefault ? 1 : 0).toString(),
    ]);
    sql += buildChunkedInserts('warranty_policies', wpColumns, wpRows);
  }

  // 27. Warranty Records
  if (state.warrantyRecords && state.warrantyRecords.length > 0) {
    const wrColumns = ['id', 'warrantyCode', 'invoiceId', 'invoiceNumber', 'saleDate', 'productId', 'productName', 'sku', 'serialNumber', 'customerId', 'customerName', 'customerPhone', 'warrantyType', 'duration', 'durationUnit', 'startDate', 'expiryDate', 'status', 'terms', 'notes', 'createdBy', 'createdAt'];
    const wrRows = state.warrantyRecords.map(wr => [
      sqlEscape(wr.id),
      sqlEscape(wr.warrantyCode),
      sqlEscape(wr.invoiceId),
      sqlEscape(wr.invoiceNumber),
      sqlEscape(wr.saleDate),
      sqlEscape(wr.productId),
      sqlEscape(wr.productName),
      sqlEscape(wr.sku),
      sqlEscape(wr.serialNumber),
      sqlEscape(wr.customerId),
      sqlEscape(wr.customerName),
      sqlEscape(wr.customerPhone),
      sqlEscape(wr.warrantyType),
      (wr.duration || 12).toString(),
      sqlEscape(wr.durationUnit || 'MONTHS'),
      sqlEscape(wr.startDate),
      sqlEscape(wr.expiryDate),
      sqlEscape(wr.status),
      sqlEscape(wr.terms || ''),
      sqlEscape(wr.notes || ''),
      sqlEscape(wr.createdBy || 'Admin'),
      sqlEscape(wr.createdAt || ''),
    ]);
    sql += buildChunkedInserts('warranty_records', wrColumns, wrRows);
  }

  // 28. Warranty Claims
  if (state.warrantyClaims && state.warrantyClaims.length > 0) {
    const wcColumns = ['id', 'claimTicketNo', 'warrantyRecordId', 'invoiceNumber', 'productId', 'productName', 'serialNumber', 'customerId', 'customerName', 'customerPhone', 'issueDescription', 'physicalCondition', 'claimDate', 'expectedReturnDate', 'status', 'claimType', 'repairCost', 'customerCharge', 'replacementSerialNumber', 'supplierId', 'supplierName', 'technicianNotes', 'actionsHistory_json', 'createdBy', 'createdAt'];
    const wcRows = state.warrantyClaims.map(wc => [
      sqlEscape(wc.id),
      sqlEscape(wc.claimTicketNo),
      sqlEscape(wc.warrantyRecordId || ''),
      sqlEscape(wc.invoiceNumber),
      sqlEscape(wc.productId),
      sqlEscape(wc.productName),
      sqlEscape(wc.serialNumber),
      sqlEscape(wc.customerId),
      sqlEscape(wc.customerName),
      sqlEscape(wc.customerPhone),
      sqlEscape(wc.issueDescription),
      sqlEscape(wc.physicalCondition || ''),
      sqlEscape(wc.claimDate),
      sqlEscape(wc.expectedReturnDate || ''),
      sqlEscape(wc.status),
      sqlEscape(wc.claimType),
      (wc.repairCost || 0).toString(),
      (wc.customerCharge || 0).toString(),
      sqlEscape(wc.replacementSerialNumber || ''),
      sqlEscape(wc.supplierId || ''),
      sqlEscape(wc.supplierName || ''),
      sqlEscape(wc.technicianNotes || ''),
      sqlEscape(wc.actionsHistory || []),
      sqlEscape(wc.createdBy || 'Admin'),
      sqlEscape(wc.createdAt || ''),
    ]);
    sql += buildChunkedInserts('warranty_claims', wcColumns, wcRows);
  }

  sql += `
SET FOREIGN_KEY_CHECKS = 1;
COMMIT;

-- =========================================================================
-- End of SQL Dump
-- Developed By: Md. Tarikul Islam | Phone: 01312305225 | Sherpur, Sadar, Sherpur
-- =========================================================================
`;

  return sql;
}

/**
 * Generates a 100% fresh clean SQL database schema with zero transaction entries.
 * Ready for clean deployment on MySQL, phpMyAdmin, cPanel, VPS, or Localhost.
 */
export function generateFreshCleanSqlDump(customStoreName = 'My Dokan ERP Store'): string {
  const cleanState: FullAppStateForSql = {
    companySettings: {
      name: customStoreName,
      nameBn: 'আমার দোকান ইআরপি',
      slogan: 'Best Quality & Best Service',
      phone: '+880 1700-000000',
      email: 'info@mydokan.com',
      website: '',
      address: 'Dhaka, Bangladesh',
      taxNumber: '',
      currencySymbol: '৳',
      currencyCode: 'BDT',
      logoUrl: '',
      signatureUrl: '',
      invoiceFooter: 'Thank you for shopping with us! • আমাদের সাথে থাকার জন্য ধন্যবাদ।',
      defaultVatPercent: 0,
      invoicePrintType: 'A4',
      invoiceTemplate: 'MODERN_MINIMAL',
      invoiceColorTheme: 'INDIGO_VIOLET',
      invoiceCustomPrimaryColor: '#4F46E5',
      invoiceCustomAccentColor: '#06B6D4',
      dashboardColorTheme: 'INDIGO',
      smsSenderId: 'DOKANPRO',
      apiEndpoint: '',
      autoSyncEnabled: true,
      productGenerics: [],
      productManufacturers: [],
      productUnits: ['Pcs', 'CTN', 'Kg', 'Ltr', 'Box', 'Pack', 'Dozen', 'Meter', 'Bag'],
    },
    users: [
      {
        id: 'usr-admin',
        username: 'admin',
        password: '123',
        fullName: 'System Administrator (অ্যাডমিন)',
        email: 'admin@mydokan.com',
        role: 'ADMIN',
        phone: '01700000000',
        permissions: ['ALL'],
        isActive: true,
        avatar: '',
      },
    ],
    categories: [],
    products: [],
    parties: [],
    wallets: [
      {
        id: 'w-cash',
        name: 'Main Cash Drawer',
        nameBn: 'মূল ক্যাশ ড্রয়ার (নগদ)',
        type: 'CASH',
        balance: 0,
        isActive: true,
        colorCode: '#10B981',
      },
      {
        id: 'w-bank',
        name: 'Main Bank Account',
        nameBn: 'ব্যাংক হিসাব',
        type: 'BANK',
        accountNumber: '',
        bankName: 'Islami Bank / Dutch-Bangla Bank',
        branch: 'Main Branch',
        balance: 0,
        isActive: true,
        colorCode: '#0284C7',
      },
      {
        id: 'w-mfs',
        name: 'bKash / Nagad Wallet',
        nameBn: 'বিকাশ / নগদ ওয়ালেট',
        type: 'MFS',
        accountNumber: '',
        balance: 0,
        isActive: true,
        colorCode: '#E11D48',
      },
    ],
    saleInvoices: [],
    deletedSaleInvoices: [],
    saleReturns: [],
    quotations: [],
    purchaseInvoices: [],
    deletedPurchaseInvoices: [],
    purchaseReturns: [],
    purchaseOrders: [],
    installmentSchemes: [],
    expenseCategories: [
      { id: 'exp-cat-1', name: 'Shop Rent & Service Charge', nameBn: 'দোকান ভাড়া ও সার্ভিস চার্জ', code: 'RENT', budgetMonthly: 0 },
      { id: 'exp-cat-2', name: 'Electricity & Utility Bills', nameBn: 'বিদ্যুৎ ও অন্যান্য বিল', code: 'UTIL', budgetMonthly: 0 },
      { id: 'exp-cat-3', name: 'Entertainment & Tea', nameBn: 'আপ্যায়ন ও চা-নাস্তা', code: 'ENTR', budgetMonthly: 0 },
      { id: 'exp-cat-4', name: 'Packaging & Bags', nameBn: 'প্যাকেজিং ও ব্যাগ খরচ', code: 'PACK', budgetMonthly: 0 },
    ],
    expenseVouchers: [],
    employees: [],
    employeeAttendances: [],
    advanceSalaries: [],
    payrollHistory: [],
    dayBookEntries: [],
    cashAdjustments: [],
    expiredReturnLogs: [],
    activityLogs: [],
    smsLogs: [],
    smsConfig: {
      enabled: false,
      provider: 'onnorokom',
      apiUrl: '',
      apiKey: '',
      username: '',
      password: '',
      senderId: 'DOKANPRO',
      httpMethod: 'GET',
      requestFormat: 'json',
      autoSendOnSale: true,
      autoSendOnPaymentIn: true,
      autoSendOnInstallmentReminder: true,
      autoSendOnWarrantyResolved: true,
      saleTemplate: '',
      paymentInTemplate: '',
      dueReminderTemplate: '',
      warrantyResolvedTemplate: '',
    },
    warrantyPolicies: [],
    warrantyRecords: [],
    warrantyClaims: [],
  };

  return generateFullSqlDump(cleanState);
}

/**
 * Generates a completely separate, additive, phpMyAdmin/MySQL/MariaDB/SQLite compatible SQL archive file
 * (`admin_deleted_records.sql`) for records permanently deleted from Admin ID.
 * Uses CREATE TABLE IF NOT EXISTS and INSERT IGNORE so importing never drops or overwrites prior records.
 */
export function generateAdminDeletedSqlDump(
  records: AdminDeletedRecord[],
  shopName?: string
): string {
  const timestamp = new Date().toISOString();
  const dateStr = new Date().toLocaleDateString('en-GB');
  const safeRecords = Array.isArray(records) ? records : [];

  let sql = `-- =========================================================================
-- DokanPro Enterprise ERP - Separate Admin Deleted Records SQL Archive
-- File         : admin_deleted_records.sql
-- Generated At : ${timestamp} (${dateStr})
-- Shop Name    : ${(shopName || 'DokanPro ERP').replace(/[\r\n]+/g, ' ')}
-- Total Saved  : ${safeRecords.length} record(s)
-- Policy       : Records deleted from Admin ID are permanently removed from the
--                software UI and stored exclusively in this separate SQL file.
-- Engine       : InnoDB | Charset: UTF8MB4 (Full Bengali & Unicode Support)
-- Compatibility: MySQL 5.7+, MySQL 8.0+, MariaDB 10.3+, phpMyAdmin, cPanel, XAMPP
-- =========================================================================

SET FOREIGN_KEY_CHECKS = 0;
SET SQL_MODE = "NO_AUTO_VALUE_ON_ZERO";
SET AUTOCOMMIT = 0;
START TRANSACTION;
SET time_zone = "+06:00";

/*!40101 SET @OLD_CHARACTER_SET_CLIENT=@@CHARACTER_SET_CLIENT */;
/*!40101 SET @OLD_CHARACTER_SET_RESULTS=@@CHARACTER_SET_RESULTS */;
/*!40101 SET @OLD_COLLATION_CONNECTION=@@COLLATION_CONNECTION */;
/*!40101 SET NAMES utf8mb4 */;

-- --------------------------------------------------------
-- Table structure for \`admin_deleted_records\`
-- --------------------------------------------------------
CREATE TABLE IF NOT EXISTS \`admin_deleted_records\` (
  \`archive_id\` varchar(100) NOT NULL PRIMARY KEY,
  \`entity_type\` varchar(80) NOT NULL,
  \`source_table\` varchar(80) NOT NULL,
  \`record_id\` varchar(120) NOT NULL,
  \`reference_no\` varchar(150) DEFAULT NULL,
  \`title\` varchar(255) DEFAULT NULL,
  \`amount\` decimal(14,2) NOT NULL DEFAULT 0.00,
  \`deleted_at\` varchar(80) NOT NULL,
  \`deleted_at_iso\` varchar(80) NOT NULL,
  \`deleted_by_id\` varchar(80) DEFAULT NULL,
  \`deleted_by_username\` varchar(120) DEFAULT NULL,
  \`deleted_by_name\` varchar(180) DEFAULT NULL,
  \`deleted_by_role\` varchar(40) NOT NULL DEFAULT 'ADMIN',
  \`deletion_reason\` text DEFAULT NULL,
  \`shop_name\` varchar(255) DEFAULT NULL,
  \`record_snapshot_json\` longtext NOT NULL,
  \`archived_timestamp\` timestamp DEFAULT CURRENT_TIMESTAMP,
  KEY \`idx_admin_del_entity_type\` (\`entity_type\`),
  KEY \`idx_admin_del_record_id\` (\`record_id\`),
  KEY \`idx_admin_del_deleted_at\` (\`deleted_at_iso\`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

`;

  if (safeRecords.length > 0) {
    const columns = [
      'archive_id',
      'entity_type',
      'source_table',
      'record_id',
      'reference_no',
      'title',
      'amount',
      'deleted_at',
      'deleted_at_iso',
      'deleted_by_id',
      'deleted_by_username',
      'deleted_by_name',
      'deleted_by_role',
      'deletion_reason',
      'shop_name',
      'record_snapshot_json',
    ];

    const rows = safeRecords.map(rec => [
      sqlEscape(rec.archiveId || `adm-del-${Date.now()}`),
      sqlEscape(rec.entityType || 'UNKNOWN'),
      sqlEscape(rec.sourceTable || 'unknown'),
      sqlEscape(rec.recordId || ''),
      sqlEscape(rec.referenceNo || ''),
      sqlEscape(rec.title || ''),
      sqlEscape(Number(rec.amount || 0)),
      sqlEscape(rec.deletedAt || ''),
      sqlEscape(rec.deletedAtIso || new Date().toISOString()),
      sqlEscape(rec.deletedById || ''),
      sqlEscape(rec.deletedByUsername || 'admin'),
      sqlEscape(rec.deletedByName || 'Admin'),
      sqlEscape(rec.deletedByRole || 'ADMIN'),
      sqlEscape(rec.deletionReason || ''),
      sqlEscape(rec.shopName || shopName || ''),
      sqlEscape(rec.recordSnapshot ?? {}),
    ]);

    const chunkSize = 50;
    sql += `-- Archived Admin Deletions (${rows.length} record(s))\n`;
    const colsHeader = `INSERT IGNORE INTO \`admin_deleted_records\` (\`${columns.join('`, `')}\`) VALUES\n`;
    for (let i = 0; i < rows.length; i += chunkSize) {
      const chunk = rows.slice(i, i + chunkSize);
      sql += colsHeader;
      sql += chunk.map(row => `  (${row.join(', ')})`).join(',\n') + ';\n\n';
    }
  } else {
    sql += `-- No Admin deleted records archived yet.\n\n`;
  }

  sql += `SET FOREIGN_KEY_CHECKS = 1;
COMMIT;

/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;
/*!40101 SET CHARACTER_SET_RESULTS=@OLD_CHARACTER_SET_RESULTS */;
/*!40101 SET COLLATION_CONNECTION=@OLD_COLLATION_CONNECTION */;
`;

  return sql;
}

const DEFAULT_ADMIN_DELETED_COLUMNS = [
  'archive_id',
  'entity_type',
  'source_table',
  'record_id',
  'reference_no',
  'title',
  'amount',
  'deleted_at',
  'deleted_at_iso',
  'deleted_by_id',
  'deleted_by_username',
  'deleted_by_name',
  'deleted_by_role',
  'deletion_reason',
  'shop_name',
  'record_snapshot_json',
];

function unescapeSqlString(raw: string): string {
  let out = '';
  for (let i = 0; i < raw.length; i++) {
    const ch = raw[i];
    if (ch === '\\' && i + 1 < raw.length) {
      const next = raw[i + 1];
      i++;
      switch (next) {
        case '\\':
          out += '\\';
          break;
        case "'":
          out += "'";
          break;
        case '"':
          out += '"';
          break;
        case '0':
          out += '\0';
          break;
        case 'n':
          out += '\n';
          break;
        case 'r':
          out += '\r';
          break;
        case 't':
          out += '\t';
          break;
        case 'Z':
          out += '\x1a';
          break;
        default:
          out += next;
          break;
      }
    } else if (ch === "'" && i + 1 < raw.length && raw[i + 1] === "'") {
      out += "'";
      i++;
    } else {
      out += ch;
    }
  }
  return out;
}

function parseSqlTuples(valuesBlock: string): Array<Array<string | null>> {
  const rows: Array<Array<string | null>> = [];
  let i = 0;
  const len = valuesBlock.length;

  while (i < len) {
    // Skip until '('
    while (i < len && valuesBlock[i] !== '(') {
      i++;
    }
    if (i >= len) break;
    i++; // consume '('

    const row: Array<string | null> = [];
    while (i < len) {
      while (i < len && /\s/.test(valuesBlock[i])) i++;
      if (i >= len) break;

      if (valuesBlock[i] === ')') {
        i++;
        break;
      }

      if (valuesBlock[i] === "'") {
        i++; // consume opening quote
        let rawStr = '';
        while (i < len) {
          const c = valuesBlock[i];
          if (c === '\\' && i + 1 < len) {
            rawStr += c + valuesBlock[i + 1];
            i += 2;
            continue;
          }
          if (c === "'") {
            if (i + 1 < len && valuesBlock[i + 1] === "'") {
              rawStr += "''";
              i += 2;
              continue;
            }
            i++; // consume closing quote
            break;
          }
          rawStr += c;
          i++;
        }
        row.push(unescapeSqlString(rawStr));
      } else {
        let token = '';
        while (i < len && valuesBlock[i] !== ',' && valuesBlock[i] !== ')') {
          token += valuesBlock[i];
          i++;
        }
        const trimmed = token.trim();
        row.push(trimmed.toUpperCase() === 'NULL' ? null : trimmed);
      }

      while (i < len && /\s/.test(valuesBlock[i])) i++;
      if (i < len && valuesBlock[i] === ',') {
        i++;
      } else if (i < len && valuesBlock[i] === ')') {
        i++;
        break;
      }
    }
    if (row.length > 0) {
      rows.push(row);
    }
  }

  return rows;
}

/**
 * Parses an exported `admin_deleted_records.sql` file back into `AdminDeletedRecord[]`
 * so archived records can be inspected and restored into the ERP at any future time.
 */
export function parseAdminDeletedSqlDump(sqlText: string): AdminDeletedRecord[] {
  if (!sqlText || typeof sqlText !== 'string') return [];

  const byId = new Map<string, AdminDeletedRecord>();
  const insertRegex = /INSERT\s+(?:IGNORE\s+)?INTO\s+`?admin_deleted_records`?\s*(?:\(([^)]+)\))?\s*VALUES\s*/gi;
  let match: RegExpExecArray | null;

  while ((match = insertRegex.exec(sqlText)) !== null) {
    const colListRaw = match[1];
    const columns = colListRaw
      ? colListRaw.split(',').map(c => c.trim().replace(/^`|`$/g, '').toLowerCase())
      : DEFAULT_ADMIN_DELETED_COLUMNS;

    // Extract until the terminating semicolon outside single quotes
    let idx = insertRegex.lastIndex;
    let inQuote = false;
    while (idx < sqlText.length) {
      const ch = sqlText[idx];
      if (inQuote) {
        if (ch === '\\' && idx + 1 < sqlText.length) {
          idx += 2;
          continue;
        }
        if (ch === "'") {
          if (idx + 1 < sqlText.length && sqlText[idx + 1] === "'") {
            idx += 2;
            continue;
          }
          inQuote = false;
        }
      } else {
        if (ch === "'") {
          inQuote = true;
        } else if (ch === ';') {
          break;
        }
      }
      idx++;
    }

    const valuesSegment = sqlText.slice(insertRegex.lastIndex, idx);
    insertRegex.lastIndex = idx + 1;

    const tuples = parseSqlTuples(valuesSegment);
    for (const tuple of tuples) {
      const getVal = (colName: string): string => {
        const colIdx = columns.indexOf(colName);
        if (colIdx < 0 || colIdx >= tuple.length) return '';
        return tuple[colIdx] ?? '';
      };

      const archiveId = getVal('archive_id');
      const entityType = getVal('entity_type');
      const recordId = getVal('record_id');
      if (!archiveId || !entityType) continue;

      let parsedSnapshot: any = null;
      const snapRaw = getVal('record_snapshot_json');
      if (snapRaw) {
        try {
          parsedSnapshot = JSON.parse(snapRaw);
        } catch {
          parsedSnapshot = null;
        }
      }

      const amountNum = Number(getVal('amount'));
      const rec: AdminDeletedRecord = {
        archiveId,
        entityType,
        sourceTable: getVal('source_table') || 'unknown',
        recordId: recordId || archiveId,
        referenceNo: getVal('reference_no') || '',
        title: getVal('title') || `${entityType} (${recordId})`,
        amount: Number.isFinite(amountNum) ? amountNum : 0,
        deletedAt: getVal('deleted_at') || '',
        deletedAtIso: getVal('deleted_at_iso') || new Date().toISOString(),
        deletedById: getVal('deleted_by_id') || '',
        deletedByUsername: getVal('deleted_by_username') || 'admin',
        deletedByName: getVal('deleted_by_name') || 'Admin',
        deletedByRole: 'ADMIN',
        deletionReason: getVal('deletion_reason') || '',
        shopName: getVal('shop_name') || 'DokanPro ERP',
        recordSnapshot: parsedSnapshot,
      };
      byId.set(rec.archiveId, rec);
    }
  }

  return Array.from(byId.values());
}

/**
 * Downloads a string as a .sql file in browser with explicit UTF-8 BOM encoding to ensure no character corruption
 */
export function downloadSqlFile(sqlContent: string, fileName?: string): void {
  const defaultName = `dokanpro_erp_database_${new Date().toISOString().split('T')[0]}.sql`;
  // Prefix with UTF-8 BOM (\uFEFF) to guarantee proper encoding in Windows Notepad, phpMyAdmin, and cPanel text editors
  const blob = new Blob(['\uFEFF' + sqlContent], { type: 'application/sql;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', fileName || defaultName);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

/**
 * Generates ready-to-deploy PHP Backend (api.php) for cPanel, Shared Hosting, XAMPP, and Localhost
 */
export function generateApiPhpScript(): string {
  return "<?php\n/**\n * DokanPro Enterprise ERP - Universal PHP & MySQL REST API Connector\n * Developed By: Md. Tarikul Islam\n * Phone: 01312305225\n * Address: Sherpur, Sadar, Sherpur\n *\n * Deployment-Safe Persistent Architecture (v5.2):\n * - Separates DB credentials into persistent db_config.php (never overwritten by Git/cPanel updates)\n * - Stores live ERP snapshots in protected ./erp_storage/ AND off-webroot ../dokanpro_erp_data/ (if writable)\n * - Persists full lossless JSON state inside MySQL table `erp_state_store` AND syncs all 34 relational tables\n * - Generates complete database.sql across all 34 ERP tables on every sync & on-demand SQL download\n * - Works on: cPanel, Shared Hosting, XAMPP, WAMP, Laragon, VPS (PHP 7.4+, 8.0+)\n */\n\nheader('Access-Control-Allow-Origin: *');\nheader('Access-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS');\nheader('Access-Control-Allow-Headers: Content-Type, Authorization, X-Requested-With, x-client-id, x-admin-id, x-admin-username, x-admin-role, Cache-Control, Pragma');\nheader('Cache-Control: no-store, no-cache, must-revalidate, max-age=0');\nheader('Pragma: no-cache');\nheader('Expires: 0');\nheader('X-LiteSpeed-Cache-Control: no-cache');\nheader('Content-Type: application/json; charset=utf-8');\n\nif (($_SERVER['REQUEST_METHOD'] ?? 'GET') === 'OPTIONS') {\n    http_response_code(200);\n    exit();\n}\n\n// -------------------------------------------------------------\n// 1. Persistent Storage Directories (Safe across GitHub/cPanel updates)\n// -------------------------------------------------------------\n$storageDir = __DIR__ . '/erp_storage';\n$backupsDir = $storageDir . '/backups';\n$parentDir = dirname(__DIR__);\n$externalStorageDir = ($parentDir && is_dir($parentDir) && is_writable($parentDir))\n    ? ($parentDir . '/dokanpro_erp_data')\n    : null;\n\nfunction ensure_protected_storage_dir($dir) {\n    if (!$dir) return false;\n    if (!is_dir($dir)) {\n        @mkdir($dir, 0755, true);\n    }\n    if (!is_dir($dir)) return false;\n\n    $htaccess = $dir . '/.htaccess';\n    if (!file_exists($htaccess)) {\n        @file_put_contents($htaccess, \"<IfModule mod_authz_core.c>\\n  Require all denied\\n</IfModule>\\n<IfModule !mod_authz_core.c>\\n  Deny from all\\n</IfModule>\\n\");\n    }\n    $indexPhp = $dir . '/index.php';\n    if (!file_exists($indexPhp)) {\n        @file_put_contents($indexPhp, \"<?php http_response_code(403); exit('Forbidden');\\n\");\n    }\n    return true;\n}\n\nensure_protected_storage_dir($storageDir);\nensure_protected_storage_dir($backupsDir);\nif ($externalStorageDir) {\n    ensure_protected_storage_dir($externalStorageDir);\n}\n\n// -------------------------------------------------------------\n// 2. Database Configuration (External db_config.php preferred so updates never overwrite credentials)\n// -------------------------------------------------------------\n$configCandidates = [];\nif ($externalStorageDir) {\n    $configCandidates[] = $externalStorageDir . '/db_config.php';\n}\n$configCandidates[] = $storageDir . '/db_config.php';\n$configCandidates[] = __DIR__ . '/db_config.php';\n\nforeach ($configCandidates as $cfgFile) {\n    if (file_exists($cfgFile)) {\n        @include_once $cfgFile;\n        break;\n    }\n}\n\nif (!defined('DB_HOST')) define('DB_HOST', 'localhost');\nif (!defined('DB_USER')) define('DB_USER', 'renttop1_erp');\nif (!defined('DB_PASS')) define('DB_PASS', 'renttop1_erp');\nif (!defined('DB_NAME')) define('DB_NAME', 'renttop1_erp');\n\n// Connect to MySQL\n$pdo = null;\n$dbConnected = false;\n$dbError = null;\n\ntry {\n    $pdo = new PDO(\"mysql:host=\" . DB_HOST . \";dbname=\" . DB_NAME . \";charset=utf8mb4\", DB_USER, DB_PASS, [\n        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,\n        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,\n        PDO::ATTR_EMULATE_PREPARES => true,\n    ]);\n    $dbConnected = true;\n\n    // Ensure non-destructive persistent state table exists in MySQL\n    $pdo->exec(\"CREATE TABLE IF NOT EXISTS `erp_state_store` (\n        `store_key` varchar(64) NOT NULL PRIMARY KEY,\n        `state_json` longtext NOT NULL,\n        `last_updated_epoch` bigint(20) NOT NULL DEFAULT 0,\n        `updated_at` timestamp DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP\n    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci\");\n} catch (PDOException $e) {\n    // If DB doesn't exist yet or credentials not set, file-based persistent storage still works seamlessly\n    $dbConnected = false;\n    $dbError = $e->getMessage();\n}\n\n// -------------------------------------------------------------\n// 3. Helper Functions for JSON, Snapshot Scoring, Loading, Saving & SQL\n// -------------------------------------------------------------\nfunction now_epoch_ms() {\n    return (int)round(microtime(true) * 1000);\n}\n\nfunction safe_json_encode($val, $pretty = false) {\n    $flags = JSON_UNESCAPED_UNICODE;\n    if ($pretty) {\n        $flags |= JSON_PRETTY_PRINT;\n    }\n    if (defined('JSON_INVALID_UTF8_SUBSTITUTE')) {\n        $flags |= JSON_INVALID_UTF8_SUBSTITUTE;\n    }\n    $encoded = @json_encode($val, $flags);\n    if ($encoded === false) {\n        return $pretty ? '{}' : '[]';\n    }\n    return $encoded;\n}\n\nfunction p_esc($val) {\n    if ($val === null) return 'NULL';\n    if (is_bool($val)) return $val ? '1' : '0';\n    if ((is_int($val) || is_float($val)) && is_finite($val)) return (string)$val;\n    if (is_array($val) || is_object($val)) {\n        $val = safe_json_encode($val, false);\n    }\n    $s = (string)$val;\n    $s = str_replace(\n        [\"\\\\\", \"'\", \"\\0\", \"\\n\", \"\\r\", \"\\t\", \"\\x1a\"],\n        [\"\\\\\\\\\", \"\\\\'\", \"\\\\0\", \"\\\\n\", \"\\\\r\", \"\\\\t\", \"\\\\Z\"],\n        $s\n    );\n    return \"'\" . $s . \"'\";\n}\n\nfunction p_num($val, $default = 0) {\n    if ($val === null || $val === '') return (string)$default;\n    if (is_numeric($val)) {\n        $f = (float)$val;\n        return is_finite($f) ? (string)$f : (string)$default;\n    }\n    return (string)$default;\n}\n\nfunction p_int($val, $default = 0) {\n    if ($val === null || $val === '') return (string)(int)$default;\n    return (string)(int)$val;\n}\n\nfunction p_nullable_int($val) {\n    if ($val === null || $val === '') return 'NULL';\n    return (string)(int)$val;\n}\n\nfunction dedupe_rows_by_id($rows, $prefix = 'row') {\n    if (!is_array($rows)) return [];\n    $map = [];\n    $idx = 0;\n    foreach ($rows as $row) {\n        if (!is_array($row)) continue;\n        $idx++;\n        $id = isset($row['id']) && $row['id'] !== '' ? (string)$row['id'] : ($prefix . '-' . $idx);\n        $row['id'] = $id;\n        $map[$id] = $row;\n    }\n    return array_values($map);\n}\n\nfunction build_chunked_inserts_php($tableName, $columns, $rows, $chunkSize = 50) {\n    if (empty($rows)) return '';\n    $colList = '`' . implode('`, `', $columns) . '`';\n    $header = \"INSERT INTO `{$tableName}` ({$colList}) VALUES\\n\";\n    $out = \"-- Dumping data for table `{$tableName}` (\" . count($rows) . \" records)\\n\";\n    $chunks = array_chunk($rows, $chunkSize);\n    foreach ($chunks as $chunk) {\n        $tuples = [];\n        foreach ($chunk as $r) {\n            $tuples[] = '  (' . implode(', ', $r) . ')';\n        }\n        $out .= $header . implode(\",\\n\", $tuples) . \";\\n\\n\";\n    }\n    return $out;\n}\n\nfunction count_business_records($state) {\n    if (!is_array($state)) return 0;\n    $data = (isset($state['data']) && is_array($state['data']) && !isset($state['products'])) ? $state['data'] : $state;\n    $keys = [\n        'products', 'saleInvoices', 'purchaseInvoices', 'parties', 'expenseVouchers',\n        'salesOrders', 'dayBookEntries', 'cashAdjustments', 'installmentSchemes',\n        'employees', 'employeeAttendances', 'advanceSalaries', 'payrollHistory',\n        'categories', 'quotations', 'purchaseOrders', 'saleReturns', 'purchaseReturns'\n    ];\n    $count = 0;\n    foreach ($keys as $k) {\n        if (isset($data[$k]) && is_array($data[$k])) {\n            $count += count($data[$k]);\n        }\n    }\n    if (isset($data['wallets']) && is_array($data['wallets'])) {\n        foreach ($data['wallets'] as $w) {\n            if (is_array($w) && !empty($w['balance']) && (float)$w['balance'] != 0) {\n                $count++;\n            }\n        }\n    }\n    return $count;\n}\n\nfunction normalize_state_payload($parsed) {\n    if (!is_array($parsed)) return null;\n    if (isset($parsed['data']) && is_array($parsed['data']) && !isset($parsed['products'])) {\n        return $parsed['data'];\n    }\n    return $parsed;\n}\n\nfunction load_best_snapshot($pdo, $storageDir, $externalStorageDir, $rootDir) {\n    $candidates = [];\n\n    // Candidate A: MySQL persistent erp_state_store (survives full webroot wipe!)\n    if ($pdo) {\n        try {\n            $stmt = $pdo->prepare(\"SELECT state_json, last_updated_epoch FROM `erp_state_store` WHERE `store_key` = 'main' LIMIT 1\");\n            $stmt->execute();\n            $row = $stmt->fetch();\n            if ($row && !empty($row['state_json'])) {\n                $decoded = @json_decode($row['state_json'], true);\n                $norm = normalize_state_payload($decoded);\n                if (is_array($norm)) {\n                    $candidates[] = [\n                        'source' => 'mysql_state_store',\n                        'data' => $norm,\n                        'epoch' => max((int)($norm['lastUpdatedEpoch'] ?? 0), (int)($row['last_updated_epoch'] ?? 0)),\n                        'records' => count_business_records($norm),\n                    ];\n                }\n            }\n        } catch (Exception $e) {\n            // Ignore read error\n        }\n    }\n\n    // Candidate B: Off-webroot persistent storage\n    $fileSources = [];\n    if ($externalStorageDir) {\n        $fileSources['external_storage'] = $externalStorageDir . '/erp_data_snapshot.json';\n    }\n    // Candidate C: Protected ./erp_storage/\n    $fileSources['erp_storage'] = $storageDir . '/erp_data_snapshot.json';\n    // Candidate D: Legacy root ./erp_data_snapshot.json\n    $fileSources['legacy_root'] = $rootDir . '/erp_data_snapshot.json';\n    $fileSources['legacy_local'] = $rootDir . '/erp_local_backup.json';\n\n    foreach ($fileSources as $srcName => $filePath) {\n        if ($filePath && file_exists($filePath) && is_readable($filePath)) {\n            $raw = @file_get_contents($filePath);\n            if ($raw) {\n                $decoded = @json_decode($raw, true);\n                $norm = normalize_state_payload($decoded);\n                if (is_array($norm)) {\n                    $candidates[] = [\n                        'source' => $srcName,\n                        'data' => $norm,\n                        'epoch' => (int)($norm['lastUpdatedEpoch'] ?? 0),\n                        'records' => count_business_records($norm),\n                    ];\n                }\n            }\n        }\n    }\n\n    if (empty($candidates)) {\n        return ['source' => null, 'data' => []];\n    }\n\n    usort($candidates, function ($a, $b) {\n        $aHasRecords = ($a['records'] > 0) ? 1 : 0;\n        $bHasRecords = ($b['records'] > 0) ? 1 : 0;\n        if ($aHasRecords !== $bHasRecords) {\n            return $bHasRecords - $aHasRecords;\n        }\n        if ($a['epoch'] !== $b['epoch']) {\n            return ($b['epoch'] > $a['epoch']) ? 1 : -1;\n        }\n        if ($a['records'] !== $b['records']) {\n            return $b['records'] - $a['records'];\n        }\n        return 0;\n    });\n\n    return ['source' => $candidates[0]['source'], 'data' => $candidates[0]['data']];\n}\n\nfunction save_snapshot_everywhere($pdo, $jsonStr, $storageDir, $backupsDir, $externalStorageDir, $rootDir, $epoch, $isResetWipe = false) {\n    // 0. Save into MySQL erp_state_store table\n    if ($pdo) {\n        try {\n            $stmt = $pdo->prepare(\"INSERT INTO `erp_state_store` (`store_key`, `state_json`, `last_updated_epoch`) VALUES ('main', ?, ?) ON DUPLICATE KEY UPDATE `state_json` = VALUES(`state_json`), `last_updated_epoch` = VALUES(`last_updated_epoch`)\");\n            $stmt->execute([$jsonStr, (int)$epoch]);\n        } catch (Exception $e) {\n            // Ignore DB write exception if table locked\n        }\n    }\n\n    // 1. Primary protected storage\n    $primarySnapshot = $storageDir . '/erp_data_snapshot.json';\n    @file_put_contents($primarySnapshot, $jsonStr, LOCK_EX);\n    @chmod($primarySnapshot, 0640);\n\n    // 2. Daily rolling backup (keeps last 30 days)\n    if ($backupsDir && is_dir($backupsDir)) {\n        if ($isResetWipe && file_exists($primarySnapshot)) {\n            $preWipeFile = $backupsDir . '/pre_wipe_' . date('Y-m-d_His') . '.json';\n            @copy($primarySnapshot, $preWipeFile);\n        }\n        $dailyFile = $backupsDir . '/snapshot_' . date('Y-m-d') . '.json';\n        @file_put_contents($dailyFile, $jsonStr, LOCK_EX);\n        $allBackups = @glob($backupsDir . '/snapshot_*.json');\n        if (is_array($allBackups) && count($allBackups) > 30) {\n            sort($allBackups);\n            $toRemove = array_slice($allBackups, 0, count($allBackups) - 30);\n            foreach ($toRemove as $oldFile) {\n                @unlink($oldFile);\n            }\n        }\n    }\n\n    // 3. Off-webroot mirror\n    if ($externalStorageDir) {\n        $extSnapshot = $externalStorageDir . '/erp_data_snapshot.json';\n        @file_put_contents($extSnapshot, $jsonStr, LOCK_EX);\n        @chmod($extSnapshot, 0640);\n    }\n\n    // 4. Backward-compatible root snapshot mirror\n    $legacySnapshot = $rootDir . '/erp_data_snapshot.json';\n    @file_put_contents($legacySnapshot, $jsonStr, LOCK_EX);\n}\n\nfunction write_database_sql_everywhere($sqlContent, $storageDir, $externalStorageDir, $rootDir) {\n    $written = false;\n    if (@file_put_contents($storageDir . '/database.sql', $sqlContent, LOCK_EX) !== false) {\n        $written = true;\n    }\n    if ($externalStorageDir) {\n        if (@file_put_contents($externalStorageDir . '/database.sql', $sqlContent, LOCK_EX) !== false) {\n            $written = true;\n        }\n    }\n    if (@file_put_contents($rootDir . '/database.sql', $sqlContent, LOCK_EX) !== false) {\n        $written = true;\n    }\n    return $written;\n}\n\nfunction split_sql_statements($sql) {\n    $statements = [];\n    $len = strlen($sql);\n    $buf = '';\n    $inSingleQuote = false;\n    $inLineComment = false;\n    $inBlockComment = false;\n\n    for ($i = 0; $i < $len; $i++) {\n        $ch = $sql[$i];\n        $next = ($i + 1 < $len) ? $sql[$i + 1] : '';\n\n        if ($inLineComment) {\n            if ($ch === \"\\n\") {\n                $inLineComment = false;\n            }\n            continue;\n        }\n\n        if ($inBlockComment) {\n            if ($ch === '*' && $next === '/') {\n                $inBlockComment = false;\n                $i++;\n            }\n            continue;\n        }\n\n        if ($inSingleQuote) {\n            $buf .= $ch;\n            if ($ch === '\\\\' && $i + 1 < $len) {\n                $buf .= $sql[$i + 1];\n                $i++;\n                continue;\n            }\n            if ($ch === \"'\") {\n                if ($next === \"'\") {\n                    $buf .= \"'\";\n                    $i++;\n                    continue;\n                }\n                $inSingleQuote = false;\n            }\n            continue;\n        }\n\n        // Not in quote/comment\n        if ($ch === '-' && $next === '-') {\n            $inLineComment = true;\n            $i++;\n            continue;\n        }\n        if ($ch === '/' && $next === '*') {\n            $inBlockComment = true;\n            $i++;\n            continue;\n        }\n        if ($ch === \"'\") {\n            $inSingleQuote = true;\n            $buf .= $ch;\n            continue;\n        }\n        if ($ch === ';') {\n            $trimmed = trim($buf);\n            if ($trimmed !== '') {\n                $statements[] = $trimmed;\n            }\n            $buf = '';\n            continue;\n        }\n        $buf .= $ch;\n    }\n\n    $trimmed = trim($buf);\n    if ($trimmed !== '') {\n        $statements[] = $trimmed;\n    }\n    return $statements;\n}\n\nfunction execute_sql_dump_on_pdo($pdo, $sqlContent) {\n    if (!$pdo) {\n        return ['synced' => false, 'error' => 'PDO not connected', 'executed' => 0, 'failed' => 0];\n    }\n    $statements = split_sql_statements($sqlContent);\n    $executed = 0;\n    $failed = 0;\n    $firstError = null;\n\n    try {\n        $pdo->exec(\"SET FOREIGN_KEY_CHECKS = 0\");\n        $pdo->exec(\"SET NAMES utf8mb4\");\n    } catch (Exception $e) {\n        // Ignore session preamble errors\n    }\n\n    foreach ($statements as $stmt) {\n        $upper = strtoupper(ltrim($stmt));\n        if (\n            strpos($upper, 'START TRANSACTION') === 0 ||\n            strpos($upper, 'COMMIT') === 0 ||\n            strpos($upper, 'SET AUTOCOMMIT') === 0 ||\n            strpos($upper, 'SET TIME_ZONE') === 0\n        ) {\n            continue;\n        }\n        try {\n            $pdo->exec($stmt);\n            $executed++;\n        } catch (Exception $e) {\n            $failed++;\n            if ($firstError === null) {\n                $snippet = substr($stmt, 0, 120);\n                $firstError = $e->getMessage() . ' | Near: ' . $snippet;\n            }\n        }\n    }\n\n    try {\n        $pdo->exec(\"SET FOREIGN_KEY_CHECKS = 1\");\n    } catch (Exception $e) {\n        // Ignore cleanup error\n    }\n\n    return [\n        'synced' => ($failed === 0 && $executed > 0),\n        'error' => $firstError,\n        'executed' => $executed,\n        'failed' => $failed,\n    ];\n}\n\n// -------------------------------------------------------------\n// 4. Full 34-Table MySQL Dump Generator\n// -------------------------------------------------------------\nfunction generate_full_sql_dump_php($input) {\n    if (!is_array($input)) $input = [];\n\n    $sql = \"-- =========================================================================\\n\";\n    $sql .= \"-- DokanPro Enterprise ERP - Auto-Generated MySQL Database Dump\\n\";\n    $sql .= \"-- Last Updated : \" . date('Y-m-d H:i:s') . \"\\n\";\n    $sql .= \"-- Developer    : Md. Tarikul Islam (Phone: 01312305225, Sherpur)\\n\";\n    $sql .= \"-- Engine       : InnoDB | Charset: UTF8MB4 (Full Bengali & Unicode Support)\\n\";\n    $sql .= \"-- =========================================================================\\n\\n\";\n    $sql .= \"SET FOREIGN_KEY_CHECKS = 0;\\n\";\n    $sql .= \"SET SQL_MODE = \\\"NO_AUTO_VALUE_ON_ZERO\\\";\\n\";\n    $sql .= \"SET NAMES utf8mb4;\\n\\n\";\n\n    // 1. Company Settings\n    $sql .= \"-- --------------------------------------------------------\\n-- Table: company_settings\\n-- --------------------------------------------------------\\n\";\n    $sql .= \"DROP TABLE IF EXISTS `company_settings`;\\n\";\n    $sql .= \"CREATE TABLE `company_settings` (\\n\";\n    $sql .= \"  `id` varchar(100) NOT NULL PRIMARY KEY,\\n\";\n    $sql .= \"  `name` varchar(255) NOT NULL,\\n\";\n    $sql .= \"  `nameBn` varchar(255) DEFAULT NULL,\\n\";\n    $sql .= \"  `slogan` varchar(255) DEFAULT NULL,\\n\";\n    $sql .= \"  `phone` varchar(50) DEFAULT NULL,\\n\";\n    $sql .= \"  `email` varchar(100) DEFAULT NULL,\\n\";\n    $sql .= \"  `website` varchar(150) DEFAULT NULL,\\n\";\n    $sql .= \"  `address` text DEFAULT NULL,\\n\";\n    $sql .= \"  `taxNumber` varchar(100) DEFAULT NULL,\\n\";\n    $sql .= \"  `currencySymbol` varchar(20) DEFAULT '৳',\\n\";\n    $sql .= \"  `currencyCode` varchar(20) DEFAULT 'BDT',\\n\";\n    $sql .= \"  `logoUrl` longtext DEFAULT NULL,\\n\";\n    $sql .= \"  `signatureUrl` longtext DEFAULT NULL,\\n\";\n    $sql .= \"  `invoiceFooter` text DEFAULT NULL,\\n\";\n    $sql .= \"  `defaultVatPercent` decimal(5,2) DEFAULT 0.00,\\n\";\n    $sql .= \"  `invoicePrintType` varchar(50) DEFAULT 'A4',\\n\";\n    $sql .= \"  `invoiceTemplate` varchar(50) DEFAULT 'MODERN_MINIMAL',\\n\";\n    $sql .= \"  `invoiceColorTheme` varchar(50) DEFAULT 'INDIGO_VIOLET',\\n\";\n    $sql .= \"  `invoiceCustomPrimaryColor` varchar(20) DEFAULT '#4F46E5',\\n\";\n    $sql .= \"  `invoiceCustomAccentColor` varchar(20) DEFAULT '#06B6D4',\\n\";\n    $sql .= \"  `dashboardColorTheme` varchar(50) DEFAULT 'INDIGO',\\n\";\n    $sql .= \"  `sidebarColorTheme` varchar(50) DEFAULT 'INDIGO',\\n\";\n    $sql .= \"  `sidebarCustomColor` varchar(20) DEFAULT '#4F46E5',\\n\";\n    $sql .= \"  `smsSenderId` varchar(100) DEFAULT NULL,\\n\";\n    $sql .= \"  `apiEndpoint` text DEFAULT NULL,\\n\";\n    $sql .= \"  `autoSyncEnabled` tinyint(1) DEFAULT 1,\\n\";\n    $sql .= \"  `autoSyncIntervalSeconds` int(11) DEFAULT 5,\\n\";\n    $sql .= \"  `productGenerics_json` longtext DEFAULT NULL,\\n\";\n    $sql .= \"  `productManufacturers_json` longtext DEFAULT NULL,\\n\";\n    $sql .= \"  `productUnits_json` longtext DEFAULT NULL,\\n\";\n    $sql .= \"  `updated_at` timestamp DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP\\n\";\n    $sql .= \") ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;\\n\\n\";\n\n    if (isset($input['companySettings']) && is_array($input['companySettings'])) {\n        $cs = $input['companySettings'];\n        $sql .= \"INSERT INTO `company_settings` (`id`, `name`, `nameBn`, `slogan`, `phone`, `email`, `website`, `address`, `taxNumber`, `currencySymbol`, `currencyCode`, `logoUrl`, `signatureUrl`, `invoiceFooter`, `defaultVatPercent`, `invoicePrintType`, `invoiceTemplate`, `invoiceColorTheme`, `invoiceCustomPrimaryColor`, `invoiceCustomAccentColor`, `dashboardColorTheme`, `sidebarColorTheme`, `sidebarCustomColor`, `smsSenderId`, `apiEndpoint`, `autoSyncEnabled`, `autoSyncIntervalSeconds`, `productGenerics_json`, `productManufacturers_json`, `productUnits_json`) VALUES (\\n\";\n        $sql .= \"  \" . p_esc($cs['id'] ?? 'main_company') . \",\\n\";\n        $sql .= \"  \" . p_esc($cs['name'] ?? ($cs['companyName'] ?? 'DokanPro ERP')) . \",\\n\";\n        $sql .= \"  \" . p_esc($cs['nameBn'] ?? '') . \",\\n\";\n        $sql .= \"  \" . p_esc($cs['slogan'] ?? '') . \",\\n\";\n        $sql .= \"  \" . p_esc($cs['phone'] ?? '') . \",\\n\";\n        $sql .= \"  \" . p_esc($cs['email'] ?? '') . \",\\n\";\n        $sql .= \"  \" . p_esc($cs['website'] ?? '') . \",\\n\";\n        $sql .= \"  \" . p_esc($cs['address'] ?? '') . \",\\n\";\n        $sql .= \"  \" . p_esc($cs['taxNumber'] ?? '') . \",\\n\";\n        $sql .= \"  \" . p_esc($cs['currencySymbol'] ?? '৳') . \",\\n\";\n        $sql .= \"  \" . p_esc($cs['currencyCode'] ?? 'BDT') . \",\\n\";\n        $sql .= \"  \" . p_esc($cs['logoUrl'] ?? '') . \",\\n\";\n        $sql .= \"  \" . p_esc($cs['signatureUrl'] ?? '') . \",\\n\";\n        $sql .= \"  \" . p_esc($cs['invoiceFooter'] ?? '') . \",\\n\";\n        $sql .= \"  \" . p_num($cs['defaultVatPercent'] ?? 0) . \",\\n\";\n        $sql .= \"  \" . p_esc($cs['invoicePrintType'] ?? 'A4') . \",\\n\";\n        $sql .= \"  \" . p_esc($cs['invoiceTemplate'] ?? 'MODERN_MINIMAL') . \",\\n\";\n        $sql .= \"  \" . p_esc($cs['invoiceColorTheme'] ?? 'INDIGO_VIOLET') . \",\\n\";\n        $sql .= \"  \" . p_esc($cs['invoiceCustomPrimaryColor'] ?? '#4F46E5') . \",\\n\";\n        $sql .= \"  \" . p_esc($cs['invoiceCustomAccentColor'] ?? '#06B6D4') . \",\\n\";\n        $sql .= \"  \" . p_esc($cs['dashboardColorTheme'] ?? 'INDIGO') . \",\\n\";\n        $sql .= \"  \" . p_esc($cs['sidebarColorTheme'] ?? 'INDIGO') . \",\\n\";\n        $sql .= \"  \" . p_esc($cs['sidebarCustomColor'] ?? '#4F46E5') . \",\\n\";\n        $sql .= \"  \" . p_esc($cs['smsSenderId'] ?? '') . \",\\n\";\n        $sql .= \"  \" . p_esc($cs['apiEndpoint'] ?? '') . \",\\n\";\n        $sql .= \"  \" . (($cs['autoSyncEnabled'] ?? true) ? '1' : '0') . \",\\n\";\n        $sql .= \"  \" . p_int($cs['autoSyncIntervalSeconds'] ?? 5, 5) . \",\\n\";\n        $sql .= \"  \" . p_esc($cs['productGenerics'] ?? []) . \",\\n\";\n        $sql .= \"  \" . p_esc($cs['productManufacturers'] ?? []) . \",\\n\";\n        $sql .= \"  \" . p_esc($cs['productUnits'] ?? ['Pcs', 'CTN', 'Kg', 'Ltr', 'Box', 'Pack', 'Dozen', 'Meter', 'Bag']) . \"\\n);\\n\\n\";\n    }\n\n    // 2. Users\n    $sql .= \"-- --------------------------------------------------------\\n-- Table: users\\n-- --------------------------------------------------------\\n\";\n    $sql .= \"DROP TABLE IF EXISTS `users`;\\n\";\n    $sql .= \"CREATE TABLE `users` (\\n\";\n    $sql .= \"  `id` varchar(100) NOT NULL PRIMARY KEY,\\n\";\n    $sql .= \"  `username` varchar(100) NOT NULL,\\n\";\n    $sql .= \"  `password` varchar(255) NOT NULL,\\n\";\n    $sql .= \"  `fullName` varchar(150) NOT NULL,\\n\";\n    $sql .= \"  `role` varchar(50) NOT NULL DEFAULT 'CASHIER',\\n\";\n    $sql .= \"  `email` varchar(100) DEFAULT NULL,\\n\";\n    $sql .= \"  `phone` varchar(50) DEFAULT NULL,\\n\";\n    $sql .= \"  `isActive` tinyint(1) NOT NULL DEFAULT 1,\\n\";\n    $sql .= \"  `permissions_json` longtext DEFAULT NULL,\\n\";\n    $sql .= \"  `subPermissions_json` longtext DEFAULT NULL,\\n\";\n    $sql .= \"  `avatar` longtext DEFAULT NULL,\\n\";\n    $sql .= \"  `lastLogin` varchar(50) DEFAULT NULL,\\n\";\n    $sql .= \"  `lowStockEmailAlerts` tinyint(1) DEFAULT 0,\\n\";\n    $sql .= \"  `lowStockSmsAlerts` tinyint(1) DEFAULT 0,\\n\";\n    $sql .= \"  `created_at` timestamp DEFAULT CURRENT_TIMESTAMP,\\n\";\n    $sql .= \"  KEY `idx_users_username` (`username`)\\n\";\n    $sql .= \") ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;\\n\\n\";\n\n    $users = dedupe_rows_by_id($input['users'] ?? [], 'usr');\n    if (!empty($users)) {\n        $rows = [];\n        foreach ($users as $u) {\n            $rows[] = [\n                p_esc($u['id']),\n                p_esc($u['username'] ?? ''),\n                p_esc($u['password'] ?? ''),\n                p_esc($u['fullName'] ?? ''),\n                p_esc($u['role'] ?? 'CASHIER'),\n                p_esc($u['email'] ?? ''),\n                p_esc($u['phone'] ?? ''),\n                !empty($u['isActive']) ? '1' : '0',\n                p_esc($u['permissions'] ?? []),\n                p_esc($u['subPermissions'] ?? []),\n                p_esc($u['avatar'] ?? ''),\n                p_esc($u['lastLogin'] ?? ''),\n                !empty($u['lowStockEmailAlerts']) ? '1' : '0',\n                !empty($u['lowStockSmsAlerts']) ? '1' : '0',\n            ];\n        }\n        $sql .= build_chunked_inserts_php('users', ['id', 'username', 'password', 'fullName', 'role', 'email', 'phone', 'isActive', 'permissions_json', 'subPermissions_json', 'avatar', 'lastLogin', 'lowStockEmailAlerts', 'lowStockSmsAlerts'], $rows);\n    }\n\n    // 3. Categories\n    $sql .= \"-- --------------------------------------------------------\\n-- Table: categories\\n-- --------------------------------------------------------\\n\";\n    $sql .= \"DROP TABLE IF EXISTS `categories`;\\n\";\n    $sql .= \"CREATE TABLE `categories` (\\n\";\n    $sql .= \"  `id` varchar(100) NOT NULL PRIMARY KEY,\\n\";\n    $sql .= \"  `name` varchar(150) NOT NULL,\\n\";\n    $sql .= \"  `nameBn` varchar(150) DEFAULT NULL,\\n\";\n    $sql .= \"  `code` varchar(50) DEFAULT NULL,\\n\";\n    $sql .= \"  `description` text DEFAULT NULL,\\n\";\n    $sql .= \"  `icon` varchar(50) DEFAULT 'folder',\\n\";\n    $sql .= \"  `createdBy` varchar(100) DEFAULT NULL,\\n\";\n    $sql .= \"  `created_at` timestamp DEFAULT CURRENT_TIMESTAMP\\n\";\n    $sql .= \") ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;\\n\\n\";\n\n    $categories = dedupe_rows_by_id($input['categories'] ?? [], 'cat');\n    if (!empty($categories)) {\n        $rows = [];\n        foreach ($categories as $c) {\n            $rows[] = [\n                p_esc($c['id']),\n                p_esc($c['name'] ?? ''),\n                p_esc($c['nameBn'] ?? ''),\n                p_esc($c['code'] ?? ''),\n                p_esc($c['description'] ?? ''),\n                p_esc($c['icon'] ?? 'folder'),\n                p_esc($c['createdBy'] ?? 'Admin'),\n            ];\n        }\n        $sql .= build_chunked_inserts_php('categories', ['id', 'name', 'nameBn', 'code', 'description', 'icon', 'createdBy'], $rows);\n    }\n\n    // 4. Products & Medicines\n    $sql .= \"-- --------------------------------------------------------\\n-- Table: products\\n-- --------------------------------------------------------\\n\";\n    $sql .= \"DROP TABLE IF EXISTS `products`;\\n\";\n    $sql .= \"CREATE TABLE `products` (\\n\";\n    $sql .= \"  `id` varchar(100) NOT NULL PRIMARY KEY,\\n\";\n    $sql .= \"  `sku` varchar(100) NOT NULL,\\n\";\n    $sql .= \"  `barcode` varchar(100) DEFAULT NULL,\\n\";\n    $sql .= \"  `name` varchar(255) NOT NULL,\\n\";\n    $sql .= \"  `nameBn` varchar(255) DEFAULT NULL,\\n\";\n    $sql .= \"  `medicine` varchar(255) DEFAULT NULL,\\n\";\n    $sql .= \"  `medicine_name` varchar(255) DEFAULT NULL,\\n\";\n    $sql .= \"  `categoryId` varchar(50) DEFAULT NULL,\\n\";\n    $sql .= \"  `categoryName` varchar(255) DEFAULT NULL,\\n\";\n    $sql .= \"  `purchasePrice` decimal(12,2) NOT NULL DEFAULT 0.00,\\n\";\n    $sql .= \"  `salesPrice` decimal(12,2) NOT NULL DEFAULT 0.00,\\n\";\n    $sql .= \"  `discount` decimal(12,2) NOT NULL DEFAULT 0.00,\\n\";\n    $sql .= \"  `discountType` varchar(50) DEFAULT 'flat',\\n\";\n    $sql .= \"  `expDate` varchar(50) DEFAULT NULL,\\n\";\n    $sql .= \"  `generic` varchar(255) DEFAULT NULL,\\n\";\n    $sql .= \"  `manufacturer` varchar(255) DEFAULT NULL,\\n\";\n    $sql .= \"  `dosageForm` varchar(100) DEFAULT NULL,\\n\";\n    $sql .= \"  `strength` varchar(100) DEFAULT NULL,\\n\";\n    $sql .= \"  `rackLocation` varchar(100) DEFAULT NULL,\\n\";\n    $sql .= \"  `stripSize` int(11) DEFAULT NULL,\\n\";\n    $sql .= \"  `diseases_json` longtext DEFAULT NULL,\\n\";\n    $sql .= \"  `dosageSchedule` varchar(255) DEFAULT NULL,\\n\";\n    $sql .= \"  `mealTiming` varchar(255) DEFAULT NULL,\\n\";\n    $sql .= \"  `duration` varchar(100) DEFAULT NULL,\\n\";\n    $sql .= \"  `instructions` text DEFAULT NULL,\\n\";\n    $sql .= \"  `precautions` text DEFAULT NULL,\\n\";\n    $sql .= \"  `reorderLevel` decimal(12,2) NOT NULL DEFAULT 5.00,\\n\";\n    $sql .= \"  `stock` decimal(12,2) NOT NULL DEFAULT 0.00,\\n\";\n    $sql .= \"  `unit` varchar(50) DEFAULT 'Pcs',\\n\";\n    $sql .= \"  `batchNumber` varchar(100) DEFAULT NULL,\\n\";\n    $sql .= \"  `batches_json` longtext DEFAULT NULL,\\n\";\n    $sql .= \"  `image` longtext DEFAULT NULL,\\n\";\n    $sql .= \"  `imageUrl` longtext DEFAULT NULL,\\n\";\n    $sql .= \"  `description` text DEFAULT NULL,\\n\";\n    $sql .= \"  `hasWarranty` tinyint(1) DEFAULT 0,\\n\";\n    $sql .= \"  `warrantyDuration` int(11) DEFAULT NULL,\\n\";\n    $sql .= \"  `warrantyUnit` varchar(50) DEFAULT NULL,\\n\";\n    $sql .= \"  `warrantyType` varchar(50) DEFAULT NULL,\\n\";\n    $sql .= \"  `warrantyTerms` text DEFAULT NULL,\\n\";\n    $sql .= \"  `requiresSerialNo` tinyint(1) DEFAULT 0,\\n\";\n    $sql .= \"  `createdBy` varchar(100) DEFAULT NULL,\\n\";\n    $sql .= \"  `created_at` varchar(100) DEFAULT NULL,\\n\";\n    $sql .= \"  KEY `idx_products_sku` (`sku`)\\n\";\n    $sql .= \") ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;\\n\\n\";\n\n    $sql .= \"-- --------------------------------------------------------\\n-- Table: medicines\\n-- --------------------------------------------------------\\n\";\n    $sql .= \"DROP TABLE IF EXISTS `medicines`;\\n\";\n    $sql .= \"CREATE TABLE `medicines` (\\n\";\n    $sql .= \"  `id` varchar(100) NOT NULL PRIMARY KEY,\\n\";\n    $sql .= \"  `medicine` varchar(255) NOT NULL,\\n\";\n    $sql .= \"  `medicine_name` varchar(255) NOT NULL,\\n\";\n    $sql .= \"  `sku` varchar(100) NOT NULL,\\n\";\n    $sql .= \"  `barcode` varchar(100) DEFAULT NULL,\\n\";\n    $sql .= \"  `generic` varchar(255) DEFAULT NULL,\\n\";\n    $sql .= \"  `brand` varchar(255) DEFAULT NULL,\\n\";\n    $sql .= \"  `manufacturer` varchar(255) DEFAULT NULL,\\n\";\n    $sql .= \"  `strength` varchar(100) DEFAULT NULL,\\n\";\n    $sql .= \"  `dosage_form` varchar(100) DEFAULT NULL,\\n\";\n    $sql .= \"  `category` varchar(255) DEFAULT NULL,\\n\";\n    $sql .= \"  `purchase_price` decimal(12,2) NOT NULL DEFAULT 0.00,\\n\";\n    $sql .= \"  `sales_price` decimal(12,2) NOT NULL DEFAULT 0.00,\\n\";\n    $sql .= \"  `stock` decimal(12,2) NOT NULL DEFAULT 0.00,\\n\";\n    $sql .= \"  `unit` varchar(50) DEFAULT 'Pcs',\\n\";\n    $sql .= \"  `exp_date` varchar(50) DEFAULT NULL,\\n\";\n    $sql .= \"  `batch_no` varchar(100) DEFAULT NULL,\\n\";\n    $sql .= \"  `rack_location` varchar(100) DEFAULT NULL,\\n\";\n    $sql .= \"  `created_at` varchar(100) DEFAULT NULL\\n\";\n    $sql .= \") ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;\\n\\n\";\n\n    $products = dedupe_rows_by_id($input['products'] ?? [], 'prod');\n    if (!empty($products)) {\n        $prodRows = [];\n        $medRows = [];\n        foreach ($products as $p) {\n            $medName = !empty($p['name']) ? $p['name'] : (!empty($p['medicine']) ? $p['medicine'] : 'Item');\n            $imgVal = $p['image'] ?? ($p['imageUrl'] ?? '');\n            $imgUrlVal = $p['imageUrl'] ?? ($p['image'] ?? '');\n            $prodRows[] = [\n                p_esc($p['id']),\n                p_esc($p['sku'] ?? ''),\n                p_esc($p['barcode'] ?? ($p['sku'] ?? '')),\n                p_esc($medName),\n                p_esc($p['nameBn'] ?? ''),\n                p_esc($medName),\n                p_esc($medName),\n                p_esc($p['categoryId'] ?? ''),\n                p_esc($p['categoryName'] ?? ''),\n                p_num($p['purchasePrice'] ?? 0),\n                p_num($p['salesPrice'] ?? 0),\n                p_num($p['discount'] ?? 0),\n                p_esc($p['discountType'] ?? 'flat'),\n                p_esc($p['expDate'] ?? ''),\n                p_esc($p['generic'] ?? ($p['genericName'] ?? '')),\n                p_esc($p['manufacturer'] ?? ''),\n                p_esc($p['dosageForm'] ?? ''),\n                p_esc($p['strength'] ?? ''),\n                p_esc($p['rackLocation'] ?? ''),\n                p_nullable_int($p['stripSize'] ?? null),\n                p_esc($p['diseases'] ?? []),\n                p_esc($p['dosageSchedule'] ?? ''),\n                p_esc($p['mealTiming'] ?? ''),\n                p_esc($p['duration'] ?? ''),\n                p_esc($p['instructions'] ?? ''),\n                p_esc($p['precautions'] ?? ''),\n                p_num($p['reorderLevel'] ?? 5, 5),\n                p_num($p['stock'] ?? 0),\n                p_esc($p['unit'] ?? 'Pcs'),\n                p_esc($p['batchNumber'] ?? ''),\n                p_esc($p['batches'] ?? []),\n                p_esc($imgVal),\n                p_esc($imgUrlVal),\n                p_esc($p['description'] ?? ''),\n                !empty($p['hasWarranty']) ? '1' : '0',\n                p_nullable_int($p['warrantyDuration'] ?? null),\n                p_esc($p['warrantyUnit'] ?? ''),\n                p_esc($p['warrantyType'] ?? ''),\n                p_esc($p['warrantyTerms'] ?? ''),\n                !empty($p['requiresSerialNo']) ? '1' : '0',\n                p_esc($p['createdBy'] ?? 'Admin'),\n                p_esc($p['createdAt'] ?? ''),\n            ];\n            $medRows[] = [\n                p_esc($p['id']),\n                p_esc($medName),\n                p_esc($medName),\n                p_esc($p['sku'] ?? ''),\n                p_esc($p['barcode'] ?? ($p['sku'] ?? '')),\n                p_esc($p['generic'] ?? ($p['genericName'] ?? '')),\n                p_esc($p['manufacturer'] ?? ''),\n                p_esc($p['manufacturer'] ?? ''),\n                p_esc($p['strength'] ?? ''),\n                p_esc($p['dosageForm'] ?? ''),\n                p_esc($p['categoryName'] ?? ''),\n                p_num($p['purchasePrice'] ?? 0),\n                p_num($p['salesPrice'] ?? 0),\n                p_num($p['stock'] ?? 0),\n                p_esc($p['unit'] ?? 'Pcs'),\n                p_esc($p['expDate'] ?? ''),\n                p_esc($p['batchNumber'] ?? ''),\n                p_esc($p['rackLocation'] ?? ''),\n                p_esc($p['createdAt'] ?? ''),\n            ];\n        }\n        $sql .= build_chunked_inserts_php('products', [\n            'id', 'sku', 'barcode', 'name', 'nameBn', 'medicine', 'medicine_name', 'categoryId', 'categoryName',\n            'purchasePrice', 'salesPrice', 'discount', 'discountType', 'expDate', 'generic', 'manufacturer',\n            'dosageForm', 'strength', 'rackLocation', 'stripSize', 'diseases_json', 'dosageSchedule',\n            'mealTiming', 'duration', 'instructions', 'precautions', 'reorderLevel', 'stock', 'unit',\n            'batchNumber', 'batches_json', 'image', 'imageUrl', 'description', 'hasWarranty',\n            'warrantyDuration', 'warrantyUnit', 'warrantyType', 'warrantyTerms', 'requiresSerialNo',\n            'createdBy', 'created_at'\n        ], $prodRows);\n        $sql .= build_chunked_inserts_php('medicines', [\n            'id', 'medicine', 'medicine_name', 'sku', 'barcode', 'generic', 'brand', 'manufacturer',\n            'strength', 'dosage_form', 'category', 'purchase_price', 'sales_price', 'stock', 'unit',\n            'exp_date', 'batch_no', 'rack_location', 'created_at'\n        ], $medRows);\n    }\n\n    // 5. Disease Categories\n    $sql .= \"-- --------------------------------------------------------\\n-- Table: disease_categories\\n-- --------------------------------------------------------\\n\";\n    $sql .= \"DROP TABLE IF EXISTS `disease_categories`;\\n\";\n    $sql .= \"CREATE TABLE `disease_categories` (\\n\";\n    $sql .= \"  `id` varchar(100) NOT NULL PRIMARY KEY,\\n\";\n    $sql .= \"  `name` varchar(150) NOT NULL,\\n\";\n    $sql .= \"  `nameBn` varchar(150) NOT NULL,\\n\";\n    $sql .= \"  `isDefault` tinyint(1) DEFAULT 0\\n\";\n    $sql .= \") ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;\\n\\n\";\n\n    $disCats = dedupe_rows_by_id($input['diseaseCategories'] ?? [], 'dcat');\n    if (!empty($disCats)) {\n        $rows = [];\n        foreach ($disCats as $dc) {\n            $rows[] = [p_esc($dc['id']), p_esc($dc['name'] ?? ''), p_esc($dc['nameBn'] ?? ''), !empty($dc['isDefault']) ? '1' : '0'];\n        }\n        $sql .= build_chunked_inserts_php('disease_categories', ['id', 'name', 'nameBn', 'isDefault'], $rows);\n    }\n\n    // 6. Disease Master\n    $sql .= \"-- --------------------------------------------------------\\n-- Table: disease_master\\n-- --------------------------------------------------------\\n\";\n    $sql .= \"DROP TABLE IF EXISTS `disease_master`;\\n\";\n    $sql .= \"CREATE TABLE `disease_master` (\\n\";\n    $sql .= \"  `id` varchar(100) NOT NULL PRIMARY KEY,\\n\";\n    $sql .= \"  `diseaseName` varchar(255) NOT NULL,\\n\";\n    $sql .= \"  `diseaseNameBn` varchar(255) NOT NULL,\\n\";\n    $sql .= \"  `category` varchar(100) NOT NULL,\\n\";\n    $sql .= \"  `categoryBn` varchar(100) DEFAULT NULL,\\n\";\n    $sql .= \"  `symptoms_json` longtext DEFAULT NULL,\\n\";\n    $sql .= \"  `description` text DEFAULT NULL,\\n\";\n    $sql .= \"  `recommendedMedicines_json` longtext DEFAULT NULL\\n\";\n    $sql .= \") ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;\\n\\n\";\n\n    $disMaster = dedupe_rows_by_id($input['diseaseMaster'] ?? [], 'dis');\n    if (!empty($disMaster)) {\n        $rows = [];\n        foreach ($disMaster as $d) {\n            $rows[] = [\n                p_esc($d['id']),\n                p_esc($d['diseaseName'] ?? ''),\n                p_esc($d['diseaseNameBn'] ?? ''),\n                p_esc($d['category'] ?? ''),\n                p_esc($d['categoryBn'] ?? ''),\n                p_esc($d['symptoms'] ?? []),\n                p_esc($d['description'] ?? ''),\n                p_esc($d['recommendedMedicines'] ?? []),\n            ];\n        }\n        $sql .= build_chunked_inserts_php('disease_master', ['id', 'diseaseName', 'diseaseNameBn', 'category', 'categoryBn', 'symptoms_json', 'description', 'recommendedMedicines_json'], $rows);\n    }\n\n    // 7. Parties (Customers & Suppliers)\n    $sql .= \"-- --------------------------------------------------------\\n-- Table: parties\\n-- --------------------------------------------------------\\n\";\n    $sql .= \"DROP TABLE IF EXISTS `parties`;\\n\";\n    $sql .= \"CREATE TABLE `parties` (\\n\";\n    $sql .= \"  `id` varchar(100) NOT NULL PRIMARY KEY,\\n\";\n    $sql .= \"  `serialNumber` varchar(50) DEFAULT NULL,\\n\";\n    $sql .= \"  `type` varchar(50) NOT NULL DEFAULT 'CUSTOMER',\\n\";\n    $sql .= \"  `name` varchar(200) NOT NULL,\\n\";\n    $sql .= \"  `nameBn` varchar(200) DEFAULT NULL,\\n\";\n    $sql .= \"  `phone` varchar(50) NOT NULL,\\n\";\n    $sql .= \"  `email` varchar(100) DEFAULT NULL,\\n\";\n    $sql .= \"  `companyName` varchar(200) DEFAULT NULL,\\n\";\n    $sql .= \"  `address` text DEFAULT NULL,\\n\";\n    $sql .= \"  `openingBalance` decimal(12,2) NOT NULL DEFAULT 0.00,\\n\";\n    $sql .= \"  `currentBalance` decimal(12,2) NOT NULL DEFAULT 0.00,\\n\";\n    $sql .= \"  `creditLimit` decimal(12,2) DEFAULT 0.00,\\n\";\n    $sql .= \"  `status` varchar(50) DEFAULT 'ACTIVE',\\n\";\n    $sql .= \"  `taxNumber` varchar(100) DEFAULT NULL,\\n\";\n    $sql .= \"  `bankDetails` text DEFAULT NULL,\\n\";\n    $sql .= \"  `createdBy` varchar(100) DEFAULT NULL,\\n\";\n    $sql .= \"  `created_at` varchar(100) DEFAULT NULL\\n\";\n    $sql .= \") ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;\\n\\n\";\n\n    $parties = dedupe_rows_by_id($input['parties'] ?? [], 'pty');\n    if (!empty($parties)) {\n        $rows = [];\n        foreach ($parties as $pty) {\n            $rows[] = [\n                p_esc($pty['id']),\n                p_esc($pty['serialNumber'] ?? ''),\n                p_esc($pty['type'] ?? 'CUSTOMER'),\n                p_esc($pty['name'] ?? ''),\n                p_esc($pty['nameBn'] ?? ''),\n                p_esc($pty['phone'] ?? ''),\n                p_esc($pty['email'] ?? ''),\n                p_esc($pty['companyName'] ?? ''),\n                p_esc($pty['address'] ?? ''),\n                p_num($pty['openingBalance'] ?? 0),\n                p_num($pty['currentBalance'] ?? 0),\n                p_num($pty['creditLimit'] ?? 0),\n                p_esc($pty['status'] ?? 'ACTIVE'),\n                p_esc($pty['taxNumber'] ?? ''),\n                p_esc($pty['bankDetails'] ?? ''),\n                p_esc($pty['createdBy'] ?? 'Admin'),\n                p_esc($pty['createdAt'] ?? ''),\n            ];\n        }\n        $sql .= build_chunked_inserts_php('parties', ['id', 'serialNumber', 'type', 'name', 'nameBn', 'phone', 'email', 'companyName', 'address', 'openingBalance', 'currentBalance', 'creditLimit', 'status', 'taxNumber', 'bankDetails', 'createdBy', 'created_at'], $rows);\n    }\n\n    // 8. Wallets\n    $sql .= \"-- --------------------------------------------------------\\n-- Table: wallets\\n-- --------------------------------------------------------\\n\";\n    $sql .= \"DROP TABLE IF EXISTS `wallets`;\\n\";\n    $sql .= \"CREATE TABLE `wallets` (\\n\";\n    $sql .= \"  `id` varchar(100) NOT NULL PRIMARY KEY,\\n\";\n    $sql .= \"  `name` varchar(100) NOT NULL,\\n\";\n    $sql .= \"  `nameBn` varchar(100) DEFAULT NULL,\\n\";\n    $sql .= \"  `type` varchar(50) NOT NULL DEFAULT 'CASH',\\n\";\n    $sql .= \"  `accountNumber` varchar(100) DEFAULT NULL,\\n\";\n    $sql .= \"  `bankName` varchar(150) DEFAULT NULL,\\n\";\n    $sql .= \"  `branch` varchar(150) DEFAULT NULL,\\n\";\n    $sql .= \"  `balance` decimal(14,2) NOT NULL DEFAULT 0.00,\\n\";\n    $sql .= \"  `isActive` tinyint(1) DEFAULT 1,\\n\";\n    $sql .= \"  `colorCode` varchar(50) DEFAULT NULL,\\n\";\n    $sql .= \"  `createdBy` varchar(100) DEFAULT NULL,\\n\";\n    $sql .= \"  `created_at` timestamp DEFAULT CURRENT_TIMESTAMP\\n\";\n    $sql .= \") ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;\\n\\n\";\n\n    $wallets = dedupe_rows_by_id($input['wallets'] ?? [], 'wal');\n    if (!empty($wallets)) {\n        $rows = [];\n        foreach ($wallets as $w) {\n            $rows[] = [\n                p_esc($w['id']),\n                p_esc($w['name'] ?? ''),\n                p_esc($w['nameBn'] ?? ''),\n                p_esc($w['type'] ?? 'CASH'),\n                p_esc($w['accountNumber'] ?? ''),\n                p_esc($w['bankName'] ?? ''),\n                p_esc($w['branch'] ?? ''),\n                p_num($w['balance'] ?? 0),\n                !empty($w['isActive']) ? '1' : '0',\n                p_esc($w['colorCode'] ?? ''),\n                p_esc($w['createdBy'] ?? 'Admin'),\n            ];\n        }\n        $sql .= build_chunked_inserts_php('wallets', ['id', 'name', 'nameBn', 'type', 'accountNumber', 'bankName', 'branch', 'balance', 'isActive', 'colorCode', 'createdBy'], $rows);\n    }\n\n    // 9. Sales Invoices\n    $sql .= \"-- --------------------------------------------------------\\n-- Table: sales_invoices\\n-- --------------------------------------------------------\\n\";\n    $sql .= \"DROP TABLE IF EXISTS `sales_invoices`;\\n\";\n    $sql .= \"CREATE TABLE `sales_invoices` (\\n\";\n    $sql .= \"  `id` varchar(100) NOT NULL PRIMARY KEY,\\n\";\n    $sql .= \"  `invoiceNumber` varchar(100) NOT NULL,\\n\";\n    $sql .= \"  `date` varchar(50) NOT NULL,\\n\";\n    $sql .= \"  `customerId` varchar(50) DEFAULT NULL,\\n\";\n    $sql .= \"  `customerName` varchar(200) DEFAULT NULL,\\n\";\n    $sql .= \"  `customerPhone` varchar(50) DEFAULT NULL,\\n\";\n    $sql .= \"  `customerAddress` text DEFAULT NULL,\\n\";\n    $sql .= \"  `subtotal` decimal(12,2) NOT NULL DEFAULT 0.00,\\n\";\n    $sql .= \"  `discount` decimal(12,2) NOT NULL DEFAULT 0.00,\\n\";\n    $sql .= \"  `discountType` varchar(50) DEFAULT 'flat',\\n\";\n    $sql .= \"  `vatAmount` decimal(12,2) NOT NULL DEFAULT 0.00,\\n\";\n    $sql .= \"  `grandTotal` decimal(12,2) NOT NULL DEFAULT 0.00,\\n\";\n    $sql .= \"  `paidAmount` decimal(12,2) NOT NULL DEFAULT 0.00,\\n\";\n    $sql .= \"  `dueAmount` decimal(12,2) NOT NULL DEFAULT 0.00,\\n\";\n    $sql .= \"  `paymentMethod` varchar(50) DEFAULT 'CASH',\\n\";\n    $sql .= \"  `walletId` varchar(50) DEFAULT NULL,\\n\";\n    $sql .= \"  `walletName` varchar(150) DEFAULT NULL,\\n\";\n    $sql .= \"  `status` varchar(50) DEFAULT 'PAID',\\n\";\n    $sql .= \"  `notes` text DEFAULT NULL,\\n\";\n    $sql .= \"  `cashierName` varchar(150) DEFAULT NULL,\\n\";\n    $sql .= \"  `isInstallmentSale` tinyint(1) DEFAULT 0,\\n\";\n    $sql .= \"  `installmentPlanId` varchar(50) DEFAULT NULL,\\n\";\n    $sql .= \"  `items_json` longtext DEFAULT NULL,\\n\";\n    $sql .= \"  `createdBy` varchar(100) DEFAULT NULL,\\n\";\n    $sql .= \"  `created_at` varchar(100) DEFAULT NULL,\\n\";\n    $sql .= \"  KEY `idx_sales_inv_no` (`invoiceNumber`)\\n\";\n    $sql .= \") ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;\\n\\n\";\n\n    $saleInvoices = dedupe_rows_by_id($input['saleInvoices'] ?? [], 'sinv');\n    if (!empty($saleInvoices)) {\n        $rows = [];\n        foreach ($saleInvoices as $s) {\n            $rows[] = [\n                p_esc($s['id']),\n                p_esc($s['invoiceNumber'] ?? ''),\n                p_esc($s['date'] ?? ''),\n                p_esc($s['customerId'] ?? ''),\n                p_esc($s['customerName'] ?? ''),\n                p_esc($s['customerPhone'] ?? ''),\n                p_esc($s['customerAddress'] ?? ''),\n                p_num($s['subtotal'] ?? ($s['subTotal'] ?? 0)),\n                p_num($s['discount'] ?? ($s['discountAmount'] ?? 0)),\n                p_esc($s['discountType'] ?? 'flat'),\n                p_num($s['vatAmount'] ?? 0),\n                p_num($s['grandTotal'] ?? 0),\n                p_num($s['paidAmount'] ?? 0),\n                p_num($s['dueAmount'] ?? 0),\n                p_esc($s['paymentMethod'] ?? 'CASH'),\n                p_esc($s['walletId'] ?? ''),\n                p_esc($s['walletName'] ?? ''),\n                p_esc($s['status'] ?? 'PAID'),\n                p_esc($s['notes'] ?? ''),\n                p_esc($s['cashierName'] ?? ''),\n                !empty($s['isInstallmentSale']) ? '1' : '0',\n                p_esc($s['installmentPlanId'] ?? ''),\n                p_esc($s['items'] ?? []),\n                p_esc($s['createdBy'] ?? ($s['cashierName'] ?? 'Admin')),\n                p_esc($s['createdAt'] ?? ''),\n            ];\n        }\n        $sql .= build_chunked_inserts_php('sales_invoices', ['id', 'invoiceNumber', 'date', 'customerId', 'customerName', 'customerPhone', 'customerAddress', 'subtotal', 'discount', 'discountType', 'vatAmount', 'grandTotal', 'paidAmount', 'dueAmount', 'paymentMethod', 'walletId', 'walletName', 'status', 'notes', 'cashierName', 'isInstallmentSale', 'installmentPlanId', 'items_json', 'createdBy', 'created_at'], $rows);\n    }\n\n    // 10. Sales Returns\n    $sql .= \"-- --------------------------------------------------------\\n-- Table: sales_returns\\n-- --------------------------------------------------------\\n\";\n    $sql .= \"DROP TABLE IF EXISTS `sales_returns`;\\n\";\n    $sql .= \"CREATE TABLE `sales_returns` (\\n\";\n    $sql .= \"  `id` varchar(100) NOT NULL PRIMARY KEY,\\n\";\n    $sql .= \"  `returnNumber` varchar(100) NOT NULL,\\n\";\n    $sql .= \"  `originalInvoiceNumber` varchar(100) NOT NULL,\\n\";\n    $sql .= \"  `invoiceId` varchar(50) NOT NULL,\\n\";\n    $sql .= \"  `date` varchar(50) NOT NULL,\\n\";\n    $sql .= \"  `customerId` varchar(50) DEFAULT NULL,\\n\";\n    $sql .= \"  `customerName` varchar(200) DEFAULT NULL,\\n\";\n    $sql .= \"  `totalRefund` decimal(12,2) NOT NULL DEFAULT 0.00,\\n\";\n    $sql .= \"  `refundWalletId` varchar(50) DEFAULT NULL,\\n\";\n    $sql .= \"  `refundWalletName` varchar(150) DEFAULT NULL,\\n\";\n    $sql .= \"  `reason` text DEFAULT NULL,\\n\";\n    $sql .= \"  `items_json` longtext DEFAULT NULL,\\n\";\n    $sql .= \"  `createdBy` varchar(100) DEFAULT NULL,\\n\";\n    $sql .= \"  `created_at` varchar(100) DEFAULT NULL\\n\";\n    $sql .= \") ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;\\n\\n\";\n\n    $saleReturns = dedupe_rows_by_id($input['saleReturns'] ?? [], 'sret');\n    if (!empty($saleReturns)) {\n        $rows = [];\n        foreach ($saleReturns as $r) {\n            $rows[] = [\n                p_esc($r['id']),\n                p_esc($r['returnNumber'] ?? ''),\n                p_esc($r['originalInvoiceNumber'] ?? ''),\n                p_esc($r['invoiceId'] ?? ''),\n                p_esc($r['date'] ?? ''),\n                p_esc($r['customerId'] ?? ''),\n                p_esc($r['customerName'] ?? ''),\n                p_num($r['totalRefund'] ?? 0),\n                p_esc($r['refundWalletId'] ?? ''),\n                p_esc($r['refundWalletName'] ?? ''),\n                p_esc($r['reason'] ?? ''),\n                p_esc($r['items'] ?? []),\n                p_esc($r['createdBy'] ?? 'Admin'),\n                p_esc($r['createdAt'] ?? ''),\n            ];\n        }\n        $sql .= build_chunked_inserts_php('sales_returns', ['id', 'returnNumber', 'originalInvoiceNumber', 'invoiceId', 'date', 'customerId', 'customerName', 'totalRefund', 'refundWalletId', 'refundWalletName', 'reason', 'items_json', 'createdBy', 'created_at'], $rows);\n    }\n\n    // 11. Quotations\n    $sql .= \"-- --------------------------------------------------------\\n-- Table: quotations\\n-- --------------------------------------------------------\\n\";\n    $sql .= \"DROP TABLE IF EXISTS `quotations`;\\n\";\n    $sql .= \"CREATE TABLE `quotations` (\\n\";\n    $sql .= \"  `id` varchar(100) NOT NULL PRIMARY KEY,\\n\";\n    $sql .= \"  `quotationNumber` varchar(100) NOT NULL,\\n\";\n    $sql .= \"  `date` varchar(50) NOT NULL,\\n\";\n    $sql .= \"  `validUntil` varchar(50) DEFAULT NULL,\\n\";\n    $sql .= \"  `customerId` varchar(50) DEFAULT NULL,\\n\";\n    $sql .= \"  `customerName` varchar(200) DEFAULT NULL,\\n\";\n    $sql .= \"  `customerPhone` varchar(50) DEFAULT NULL,\\n\";\n    $sql .= \"  `customerAddress` text DEFAULT NULL,\\n\";\n    $sql .= \"  `subtotal` decimal(12,2) NOT NULL DEFAULT 0.00,\\n\";\n    $sql .= \"  `discount` decimal(12,2) NOT NULL DEFAULT 0.00,\\n\";\n    $sql .= \"  `discountType` varchar(50) DEFAULT 'flat',\\n\";\n    $sql .= \"  `vatAmount` decimal(12,2) NOT NULL DEFAULT 0.00,\\n\";\n    $sql .= \"  `grandTotal` decimal(12,2) NOT NULL DEFAULT 0.00,\\n\";\n    $sql .= \"  `status` varchar(50) DEFAULT 'DRAFT',\\n\";\n    $sql .= \"  `salesPerson` varchar(150) DEFAULT NULL,\\n\";\n    $sql .= \"  `notes` text DEFAULT NULL,\\n\";\n    $sql .= \"  `items_json` longtext DEFAULT NULL,\\n\";\n    $sql .= \"  `createdBy` varchar(100) DEFAULT NULL,\\n\";\n    $sql .= \"  `created_at` varchar(100) DEFAULT NULL\\n\";\n    $sql .= \") ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;\\n\\n\";\n\n    $quotations = dedupe_rows_by_id($input['quotations'] ?? [], 'qt');\n    if (!empty($quotations)) {\n        $rows = [];\n        foreach ($quotations as $q) {\n            $rows[] = [\n                p_esc($q['id']),\n                p_esc($q['quotationNumber'] ?? ''),\n                p_esc($q['date'] ?? ''),\n                p_esc($q['validUntil'] ?? ($q['expiryDate'] ?? '')),\n                p_esc($q['customerId'] ?? ''),\n                p_esc($q['customerName'] ?? ''),\n                p_esc($q['customerPhone'] ?? ''),\n                p_esc($q['customerAddress'] ?? ''),\n                p_num($q['subtotal'] ?? 0),\n                p_num($q['discount'] ?? 0),\n                p_esc($q['discountType'] ?? 'flat'),\n                p_num($q['taxAmount'] ?? ($q['vatAmount'] ?? 0)),\n                p_num($q['grandTotal'] ?? 0),\n                p_esc($q['status'] ?? 'DRAFT'),\n                p_esc($q['salesPerson'] ?? ($q['createdBy'] ?? '')),\n                p_esc($q['notes'] ?? ''),\n                p_esc($q['items'] ?? []),\n                p_esc($q['createdBy'] ?? 'Admin'),\n                p_esc($q['createdAt'] ?? ($q['date'] ?? '')),\n            ];\n        }\n        $sql .= build_chunked_inserts_php('quotations', ['id', 'quotationNumber', 'date', 'validUntil', 'customerId', 'customerName', 'customerPhone', 'customerAddress', 'subtotal', 'discount', 'discountType', 'vatAmount', 'grandTotal', 'status', 'salesPerson', 'notes', 'items_json', 'createdBy', 'created_at'], $rows);\n    }\n\n    // 12. Sales Orders\n    $sql .= \"-- --------------------------------------------------------\\n-- Table: sales_orders\\n-- --------------------------------------------------------\\n\";\n    $sql .= \"DROP TABLE IF EXISTS `sales_orders`;\\n\";\n    $sql .= \"CREATE TABLE `sales_orders` (\\n\";\n    $sql .= \"  `id` varchar(100) NOT NULL PRIMARY KEY,\\n\";\n    $sql .= \"  `orderNumber` varchar(100) NOT NULL,\\n\";\n    $sql .= \"  `date` varchar(50) NOT NULL,\\n\";\n    $sql .= \"  `deliveryDate` varchar(50) DEFAULT NULL,\\n\";\n    $sql .= \"  `customerId` varchar(50) NOT NULL,\\n\";\n    $sql .= \"  `customerName` varchar(200) NOT NULL,\\n\";\n    $sql .= \"  `customerPhone` varchar(50) NOT NULL,\\n\";\n    $sql .= \"  `customerAddress` text DEFAULT NULL,\\n\";\n    $sql .= \"  `subtotal` decimal(12,2) NOT NULL DEFAULT 0.00,\\n\";\n    $sql .= \"  `discount` decimal(12,2) NOT NULL DEFAULT 0.00,\\n\";\n    $sql .= \"  `discountType` varchar(50) DEFAULT 'flat',\\n\";\n    $sql .= \"  `taxAmount` decimal(12,2) NOT NULL DEFAULT 0.00,\\n\";\n    $sql .= \"  `grandTotal` decimal(12,2) NOT NULL DEFAULT 0.00,\\n\";\n    $sql .= \"  `status` varchar(50) NOT NULL DEFAULT 'PENDING',\\n\";\n    $sql .= \"  `notes` text DEFAULT NULL,\\n\";\n    $sql .= \"  `walletId` varchar(50) DEFAULT NULL,\\n\";\n    $sql .= \"  `paidAmount` decimal(12,2) DEFAULT 0.00,\\n\";\n    $sql .= \"  `createdBy` varchar(100) DEFAULT NULL,\\n\";\n    $sql .= \"  `convertedSaleInvoiceId` varchar(50) DEFAULT NULL,\\n\";\n    $sql .= \"  `items_json` longtext DEFAULT NULL,\\n\";\n    $sql .= \"  `createdAt` varchar(100) DEFAULT NULL\\n\";\n    $sql .= \") ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;\\n\\n\";\n\n    $salesOrders = dedupe_rows_by_id($input['salesOrders'] ?? [], 'so');\n    if (!empty($salesOrders)) {\n        $rows = [];\n        foreach ($salesOrders as $so) {\n            $rows[] = [\n                p_esc($so['id']),\n                p_esc($so['orderNumber'] ?? ''),\n                p_esc($so['date'] ?? ''),\n                p_esc($so['deliveryDate'] ?? ''),\n                p_esc($so['customerId'] ?? ''),\n                p_esc($so['customerName'] ?? ''),\n                p_esc($so['customerPhone'] ?? ''),\n                p_esc($so['customerAddress'] ?? ''),\n                p_num($so['subtotal'] ?? 0),\n                p_num($so['discount'] ?? 0),\n                p_esc($so['discountType'] ?? 'flat'),\n                p_num($so['taxAmount'] ?? 0),\n                p_num($so['grandTotal'] ?? 0),\n                p_esc($so['status'] ?? 'PENDING'),\n                p_esc($so['notes'] ?? ''),\n                p_esc($so['walletId'] ?? ''),\n                p_num($so['paidAmount'] ?? 0),\n                p_esc($so['createdBy'] ?? ''),\n                p_esc($so['convertedSaleInvoiceId'] ?? ''),\n                p_esc($so['items'] ?? []),\n                p_esc($so['createdAt'] ?? ''),\n            ];\n        }\n        $sql .= build_chunked_inserts_php('sales_orders', ['id', 'orderNumber', 'date', 'deliveryDate', 'customerId', 'customerName', 'customerPhone', 'customerAddress', 'subtotal', 'discount', 'discountType', 'taxAmount', 'grandTotal', 'status', 'notes', 'walletId', 'paidAmount', 'createdBy', 'convertedSaleInvoiceId', 'items_json', 'createdAt'], $rows);\n    }\n\n    // 13. Purchase Invoices\n    $sql .= \"-- --------------------------------------------------------\\n-- Table: purchase_invoices\\n-- --------------------------------------------------------\\n\";\n    $sql .= \"DROP TABLE IF EXISTS `purchase_invoices`;\\n\";\n    $sql .= \"CREATE TABLE `purchase_invoices` (\\n\";\n    $sql .= \"  `id` varchar(100) NOT NULL PRIMARY KEY,\\n\";\n    $sql .= \"  `billNumber` varchar(100) NOT NULL,\\n\";\n    $sql .= \"  `supplierInvoiceNo` varchar(100) DEFAULT NULL,\\n\";\n    $sql .= \"  `date` varchar(50) NOT NULL,\\n\";\n    $sql .= \"  `supplierId` varchar(50) DEFAULT NULL,\\n\";\n    $sql .= \"  `supplierName` varchar(200) DEFAULT NULL,\\n\";\n    $sql .= \"  `supplierPhone` varchar(50) DEFAULT NULL,\\n\";\n    $sql .= \"  `subtotal` decimal(12,2) NOT NULL DEFAULT 0.00,\\n\";\n    $sql .= \"  `discount` decimal(12,2) NOT NULL DEFAULT 0.00,\\n\";\n    $sql .= \"  `taxAmount` decimal(12,2) NOT NULL DEFAULT 0.00,\\n\";\n    $sql .= \"  `grandTotal` decimal(12,2) NOT NULL DEFAULT 0.00,\\n\";\n    $sql .= \"  `paidAmount` decimal(12,2) NOT NULL DEFAULT 0.00,\\n\";\n    $sql .= \"  `dueAmount` decimal(12,2) NOT NULL DEFAULT 0.00,\\n\";\n    $sql .= \"  `paymentMethod` varchar(50) DEFAULT 'CASH',\\n\";\n    $sql .= \"  `walletId` varchar(50) DEFAULT NULL,\\n\";\n    $sql .= \"  `walletName` varchar(150) DEFAULT NULL,\\n\";\n    $sql .= \"  `status` varchar(50) DEFAULT 'PAID',\\n\";\n    $sql .= \"  `notes` text DEFAULT NULL,\\n\";\n    $sql .= \"  `items_json` longtext DEFAULT NULL,\\n\";\n    $sql .= \"  `createdBy` varchar(100) DEFAULT NULL,\\n\";\n    $sql .= \"  `created_at` varchar(100) DEFAULT NULL,\\n\";\n    $sql .= \"  KEY `idx_pur_bill_no` (`billNumber`)\\n\";\n    $sql .= \") ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;\\n\\n\";\n\n    $purchaseInvoices = dedupe_rows_by_id($input['purchaseInvoices'] ?? [], 'pinv');\n    if (!empty($purchaseInvoices)) {\n        $rows = [];\n        foreach ($purchaseInvoices as $pinv) {\n            $rows[] = [\n                p_esc($pinv['id']),\n                p_esc($pinv['billNumber'] ?? ''),\n                p_esc($pinv['supplierInvoiceNo'] ?? ''),\n                p_esc($pinv['date'] ?? ''),\n                p_esc($pinv['supplierId'] ?? ''),\n                p_esc($pinv['supplierName'] ?? ''),\n                p_esc($pinv['supplierPhone'] ?? ''),\n                p_num($pinv['subtotal'] ?? 0),\n                p_num($pinv['discount'] ?? 0),\n                p_num($pinv['taxAmount'] ?? 0),\n                p_num($pinv['grandTotal'] ?? 0),\n                p_num($pinv['paidAmount'] ?? 0),\n                p_num($pinv['dueAmount'] ?? 0),\n                p_esc($pinv['paymentMethod'] ?? 'CASH'),\n                p_esc($pinv['walletId'] ?? ''),\n                p_esc($pinv['walletName'] ?? ''),\n                p_esc($pinv['status'] ?? 'PAID'),\n                p_esc($pinv['notes'] ?? ''),\n                p_esc($pinv['items'] ?? []),\n                p_esc($pinv['createdBy'] ?? 'Admin'),\n                p_esc($pinv['createdAt'] ?? ''),\n            ];\n        }\n        $sql .= build_chunked_inserts_php('purchase_invoices', ['id', 'billNumber', 'supplierInvoiceNo', 'date', 'supplierId', 'supplierName', 'supplierPhone', 'subtotal', 'discount', 'taxAmount', 'grandTotal', 'paidAmount', 'dueAmount', 'paymentMethod', 'walletId', 'walletName', 'status', 'notes', 'items_json', 'createdBy', 'created_at'], $rows);\n    }\n\n    // 14. Purchase Returns\n    $sql .= \"-- --------------------------------------------------------\\n-- Table: purchase_returns\\n-- --------------------------------------------------------\\n\";\n    $sql .= \"DROP TABLE IF EXISTS `purchase_returns`;\\n\";\n    $sql .= \"CREATE TABLE `purchase_returns` (\\n\";\n    $sql .= \"  `id` varchar(100) NOT NULL PRIMARY KEY,\\n\";\n    $sql .= \"  `returnNumber` varchar(100) NOT NULL,\\n\";\n    $sql .= \"  `originalBillNumber` varchar(100) NOT NULL,\\n\";\n    $sql .= \"  `purchaseId` varchar(50) NOT NULL,\\n\";\n    $sql .= \"  `date` varchar(50) NOT NULL,\\n\";\n    $sql .= \"  `supplierId` varchar(50) DEFAULT NULL,\\n\";\n    $sql .= \"  `supplierName` varchar(200) DEFAULT NULL,\\n\";\n    $sql .= \"  `totalAmount` decimal(12,2) NOT NULL DEFAULT 0.00,\\n\";\n    $sql .= \"  `refundWalletId` varchar(50) DEFAULT NULL,\\n\";\n    $sql .= \"  `refundWalletName` varchar(150) DEFAULT NULL,\\n\";\n    $sql .= \"  `reason` text DEFAULT NULL,\\n\";\n    $sql .= \"  `items_json` longtext DEFAULT NULL,\\n\";\n    $sql .= \"  `createdBy` varchar(100) DEFAULT NULL,\\n\";\n    $sql .= \"  `created_at` varchar(100) DEFAULT NULL\\n\";\n    $sql .= \") ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;\\n\\n\";\n\n    $purchaseReturns = dedupe_rows_by_id($input['purchaseReturns'] ?? [], 'pret');\n    if (!empty($purchaseReturns)) {\n        $rows = [];\n        foreach ($purchaseReturns as $r) {\n            $rows[] = [\n                p_esc($r['id']),\n                p_esc($r['returnNumber'] ?? ''),\n                p_esc($r['originalBillNumber'] ?? ''),\n                p_esc($r['purchaseId'] ?? ''),\n                p_esc($r['date'] ?? ''),\n                p_esc($r['supplierId'] ?? ''),\n                p_esc($r['supplierName'] ?? ''),\n                p_num($r['totalAmount'] ?? 0),\n                p_esc($r['refundWalletId'] ?? ''),\n                p_esc($r['refundWalletName'] ?? ''),\n                p_esc($r['reason'] ?? ''),\n                p_esc($r['items'] ?? []),\n                p_esc($r['createdBy'] ?? 'Admin'),\n                p_esc($r['createdAt'] ?? ''),\n            ];\n        }\n        $sql .= build_chunked_inserts_php('purchase_returns', ['id', 'returnNumber', 'originalBillNumber', 'purchaseId', 'date', 'supplierId', 'supplierName', 'totalAmount', 'refundWalletId', 'refundWalletName', 'reason', 'items_json', 'createdBy', 'created_at'], $rows);\n    }\n\n    // 15. Purchase Orders\n    $sql .= \"-- --------------------------------------------------------\\n-- Table: purchase_orders\\n-- --------------------------------------------------------\\n\";\n    $sql .= \"DROP TABLE IF EXISTS `purchase_orders`;\\n\";\n    $sql .= \"CREATE TABLE `purchase_orders` (\\n\";\n    $sql .= \"  `id` varchar(100) NOT NULL PRIMARY KEY,\\n\";\n    $sql .= \"  `poNumber` varchar(100) NOT NULL,\\n\";\n    $sql .= \"  `supplierId` varchar(50) DEFAULT NULL,\\n\";\n    $sql .= \"  `supplierName` varchar(200) DEFAULT NULL,\\n\";\n    $sql .= \"  `supplierPhone` varchar(50) DEFAULT NULL,\\n\";\n    $sql .= \"  `date` varchar(50) NOT NULL,\\n\";\n    $sql .= \"  `expectedDeliveryDate` varchar(50) DEFAULT NULL,\\n\";\n    $sql .= \"  `totalAmount` decimal(12,2) NOT NULL DEFAULT 0.00,\\n\";\n    $sql .= \"  `status` varchar(50) DEFAULT 'PENDING',\\n\";\n    $sql .= \"  `notes` text DEFAULT NULL,\\n\";\n    $sql .= \"  `items_json` longtext DEFAULT NULL,\\n\";\n    $sql .= \"  `createdBy` varchar(100) DEFAULT NULL,\\n\";\n    $sql .= \"  `created_at` varchar(100) DEFAULT NULL\\n\";\n    $sql .= \") ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;\\n\\n\";\n\n    $purchaseOrders = dedupe_rows_by_id($input['purchaseOrders'] ?? [], 'po');\n    if (!empty($purchaseOrders)) {\n        $rows = [];\n        foreach ($purchaseOrders as $po) {\n            $rows[] = [\n                p_esc($po['id']),\n                p_esc($po['poNumber'] ?? ''),\n                p_esc($po['supplierId'] ?? ''),\n                p_esc($po['supplierName'] ?? ''),\n                p_esc($po['supplierPhone'] ?? ''),\n                p_esc($po['date'] ?? ''),\n                p_esc($po['expectedDeliveryDate'] ?? ''),\n                p_num($po['grandTotal'] ?? ($po['totalAmount'] ?? 0)),\n                p_esc($po['status'] ?? 'PENDING'),\n                p_esc($po['notes'] ?? ''),\n                p_esc($po['items'] ?? []),\n                p_esc($po['createdBy'] ?? 'Admin'),\n                p_esc($po['createdAt'] ?? ''),\n            ];\n        }\n        $sql .= build_chunked_inserts_php('purchase_orders', ['id', 'poNumber', 'supplierId', 'supplierName', 'supplierPhone', 'date', 'expectedDeliveryDate', 'totalAmount', 'status', 'notes', 'items_json', 'createdBy', 'created_at'], $rows);\n    }\n\n    // 16. Deleted Sales Invoices\n    $sql .= \"-- --------------------------------------------------------\\n-- Table: deleted_sales_invoices\\n-- --------------------------------------------------------\\n\";\n    $sql .= \"DROP TABLE IF EXISTS `deleted_sales_invoices`;\\n\";\n    $sql .= \"CREATE TABLE `deleted_sales_invoices` (\\n\";\n    $sql .= \"  `id` varchar(100) NOT NULL PRIMARY KEY,\\n\";\n    $sql .= \"  `invoiceNumber` varchar(100) DEFAULT NULL,\\n\";\n    $sql .= \"  `deletedAt` varchar(50) DEFAULT NULL,\\n\";\n    $sql .= \"  `deletedBy` varchar(150) DEFAULT NULL,\\n\";\n    $sql .= \"  `reason` text DEFAULT NULL,\\n\";\n    $sql .= \"  `originalInvoice_json` longtext DEFAULT NULL\\n\";\n    $sql .= \") ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;\\n\\n\";\n\n    $delSales = dedupe_rows_by_id($input['deletedSaleInvoices'] ?? [], 'delsale');\n    if (!empty($delSales)) {\n        $rows = [];\n        foreach ($delSales as $d) {\n            $delBy = is_array($d['deletedBy'] ?? null) ? ($d['deletedBy']['fullName'] ?? '') : ($d['deletedBy'] ?? '');\n            $rows[] = [\n                p_esc($d['id']),\n                p_esc($d['invoiceNumber'] ?? ($d['invoiceSnapshot']['invoiceNumber'] ?? '')),\n                p_esc($d['deletedAt'] ?? ''),\n                p_esc($delBy),\n                p_esc($d['deletionReason'] ?? ''),\n                p_esc($d['invoiceSnapshot'] ?? []),\n            ];\n        }\n        $sql .= build_chunked_inserts_php('deleted_sales_invoices', ['id', 'invoiceNumber', 'deletedAt', 'deletedBy', 'reason', 'originalInvoice_json'], $rows);\n    }\n\n    // 17. Deleted Purchase Invoices\n    $sql .= \"-- --------------------------------------------------------\\n-- Table: deleted_purchase_invoices\\n-- --------------------------------------------------------\\n\";\n    $sql .= \"DROP TABLE IF EXISTS `deleted_purchase_invoices`;\\n\";\n    $sql .= \"CREATE TABLE `deleted_purchase_invoices` (\\n\";\n    $sql .= \"  `id` varchar(100) NOT NULL PRIMARY KEY,\\n\";\n    $sql .= \"  `billNumber` varchar(100) DEFAULT NULL,\\n\";\n    $sql .= \"  `deletedAt` varchar(50) DEFAULT NULL,\\n\";\n    $sql .= \"  `deletedBy` varchar(150) DEFAULT NULL,\\n\";\n    $sql .= \"  `reason` text DEFAULT NULL,\\n\";\n    $sql .= \"  `originalPurchase_json` longtext DEFAULT NULL\\n\";\n    $sql .= \") ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;\\n\\n\";\n\n    $delPurchases = dedupe_rows_by_id($input['deletedPurchaseInvoices'] ?? [], 'delpur');\n    if (!empty($delPurchases)) {\n        $rows = [];\n        foreach ($delPurchases as $d) {\n            $delBy = is_array($d['deletedBy'] ?? null) ? ($d['deletedBy']['fullName'] ?? '') : ($d['deletedBy'] ?? '');\n            $rows[] = [\n                p_esc($d['id']),\n                p_esc($d['billNumber'] ?? ($d['purchaseSnapshot']['billNumber'] ?? '')),\n                p_esc($d['deletedAt'] ?? ''),\n                p_esc($delBy),\n                p_esc($d['deletionReason'] ?? ''),\n                p_esc($d['purchaseSnapshot'] ?? ($d['invoiceSnapshot'] ?? [])),\n            ];\n        }\n        $sql .= build_chunked_inserts_php('deleted_purchase_invoices', ['id', 'billNumber', 'deletedAt', 'deletedBy', 'reason', 'originalPurchase_json'], $rows);\n    }\n\n    // 18. Installment Schemes\n    $sql .= \"-- --------------------------------------------------------\\n-- Table: installment_schemes\\n-- --------------------------------------------------------\\n\";\n    $sql .= \"DROP TABLE IF EXISTS `installment_schemes`;\\n\";\n    $sql .= \"CREATE TABLE `installment_schemes` (\\n\";\n    $sql .= \"  `id` varchar(100) NOT NULL PRIMARY KEY,\\n\";\n    $sql .= \"  `schemeNumber` varchar(100) NOT NULL,\\n\";\n    $sql .= \"  `customerId` varchar(50) NOT NULL,\\n\";\n    $sql .= \"  `customerName` varchar(200) NOT NULL,\\n\";\n    $sql .= \"  `customerPhone` varchar(50) NOT NULL,\\n\";\n    $sql .= \"  `invoiceId` varchar(50) DEFAULT NULL,\\n\";\n    $sql .= \"  `invoiceNumber` varchar(100) DEFAULT NULL,\\n\";\n    $sql .= \"  `productName` varchar(255) NOT NULL,\\n\";\n    $sql .= \"  `totalPrice` decimal(12,2) NOT NULL DEFAULT 0.00,\\n\";\n    $sql .= \"  `downPayment` decimal(12,2) NOT NULL DEFAULT 0.00,\\n\";\n    $sql .= \"  `principalAmount` decimal(12,2) NOT NULL DEFAULT 0.00,\\n\";\n    $sql .= \"  `interestRate` decimal(5,2) NOT NULL DEFAULT 0.00,\\n\";\n    $sql .= \"  `interestAmount` decimal(12,2) NOT NULL DEFAULT 0.00,\\n\";\n    $sql .= \"  `totalPayable` decimal(12,2) NOT NULL DEFAULT 0.00,\\n\";\n    $sql .= \"  `totalInstallments` int(11) NOT NULL DEFAULT 6,\\n\";\n    $sql .= \"  `frequency` varchar(50) DEFAULT 'MONTHLY',\\n\";\n    $sql .= \"  `emiAmount` decimal(12,2) NOT NULL DEFAULT 0.00,\\n\";\n    $sql .= \"  `startDate` varchar(50) NOT NULL,\\n\";\n    $sql .= \"  `status` varchar(50) DEFAULT 'ACTIVE',\\n\";\n    $sql .= \"  `guarantorName` varchar(150) DEFAULT NULL,\\n\";\n    $sql .= \"  `guarantorPhone` varchar(50) DEFAULT NULL,\\n\";\n    $sql .= \"  `guarantorNid` varchar(50) DEFAULT NULL,\\n\";\n    $sql .= \"  `notes` text DEFAULT NULL,\\n\";\n    $sql .= \"  `schedules_json` longtext DEFAULT NULL,\\n\";\n    $sql .= \"  `createdBy` varchar(100) DEFAULT NULL,\\n\";\n    $sql .= \"  `created_at` varchar(100) DEFAULT NULL\\n\";\n    $sql .= \") ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;\\n\\n\";\n\n    $installments = dedupe_rows_by_id($input['installmentSchemes'] ?? [], 'emi');\n    if (!empty($installments)) {\n        $rows = [];\n        foreach ($installments as $e) {\n            $rows[] = [\n                p_esc($e['id']),\n                p_esc($e['schemeNumber'] ?? ''),\n                p_esc($e['customerId'] ?? ''),\n                p_esc($e['customerName'] ?? ''),\n                p_esc($e['customerPhone'] ?? ''),\n                p_esc($e['invoiceId'] ?? ''),\n                p_esc($e['invoiceNumber'] ?? ''),\n                p_esc($e['productName'] ?? ''),\n                p_num($e['totalPrice'] ?? 0),\n                p_num($e['downPayment'] ?? 0),\n                p_num($e['principalAmount'] ?? 0),\n                p_num($e['interestRate'] ?? 0),\n                p_num($e['interestAmount'] ?? 0),\n                p_num($e['totalPayable'] ?? 0),\n                p_int($e['totalInstallments'] ?? 6, 6),\n                p_esc($e['frequency'] ?? 'MONTHLY'),\n                p_num($e['emiAmount'] ?? 0),\n                p_esc($e['startDate'] ?? ''),\n                p_esc($e['status'] ?? 'ACTIVE'),\n                p_esc($e['guarantorName'] ?? ''),\n                p_esc($e['guarantorPhone'] ?? ''),\n                p_esc($e['guarantorNid'] ?? ''),\n                p_esc($e['notes'] ?? ''),\n                p_esc($e['schedules'] ?? []),\n                p_esc($e['createdBy'] ?? 'Admin'),\n                p_esc($e['createdAt'] ?? ''),\n            ];\n        }\n        $sql .= build_chunked_inserts_php('installment_schemes', ['id', 'schemeNumber', 'customerId', 'customerName', 'customerPhone', 'invoiceId', 'invoiceNumber', 'productName', 'totalPrice', 'downPayment', 'principalAmount', 'interestRate', 'interestAmount', 'totalPayable', 'totalInstallments', 'frequency', 'emiAmount', 'startDate', 'status', 'guarantorName', 'guarantorPhone', 'guarantorNid', 'notes', 'schedules_json', 'createdBy', 'created_at'], $rows);\n    }\n\n    // 19. Expense Categories\n    $sql .= \"-- --------------------------------------------------------\\n-- Table: expense_categories\\n-- --------------------------------------------------------\\n\";\n    $sql .= \"DROP TABLE IF EXISTS `expense_categories`;\\n\";\n    $sql .= \"CREATE TABLE `expense_categories` (\\n\";\n    $sql .= \"  `id` varchar(100) NOT NULL PRIMARY KEY,\\n\";\n    $sql .= \"  `name` varchar(150) NOT NULL,\\n\";\n    $sql .= \"  `nameBn` varchar(150) DEFAULT NULL,\\n\";\n    $sql .= \"  `code` varchar(50) NOT NULL,\\n\";\n    $sql .= \"  `description` text DEFAULT NULL,\\n\";\n    $sql .= \"  `budgetMonthly` decimal(12,2) DEFAULT 0.00,\\n\";\n    $sql .= \"  `createdBy` varchar(100) DEFAULT NULL,\\n\";\n    $sql .= \"  `created_at` timestamp DEFAULT CURRENT_TIMESTAMP\\n\";\n    $sql .= \") ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;\\n\\n\";\n\n    $expCats = dedupe_rows_by_id($input['expenseCategories'] ?? [], 'ecat');\n    if (!empty($expCats)) {\n        $rows = [];\n        foreach ($expCats as $ec) {\n            $rows[] = [\n                p_esc($ec['id']),\n                p_esc($ec['name'] ?? ''),\n                p_esc($ec['nameBn'] ?? ''),\n                p_esc($ec['code'] ?? ''),\n                p_esc($ec['description'] ?? ''),\n                p_num($ec['budgetMonthly'] ?? 0),\n                p_esc($ec['createdBy'] ?? 'Admin'),\n            ];\n        }\n        $sql .= build_chunked_inserts_php('expense_categories', ['id', 'name', 'nameBn', 'code', 'description', 'budgetMonthly', 'createdBy'], $rows);\n    }\n\n    // 20. Expense Vouchers\n    $sql .= \"-- --------------------------------------------------------\\n-- Table: expense_vouchers\\n-- --------------------------------------------------------\\n\";\n    $sql .= \"DROP TABLE IF EXISTS `expense_vouchers`;\\n\";\n    $sql .= \"CREATE TABLE `expense_vouchers` (\\n\";\n    $sql .= \"  `id` varchar(100) NOT NULL PRIMARY KEY,\\n\";\n    $sql .= \"  `voucherNo` varchar(100) NOT NULL,\\n\";\n    $sql .= \"  `date` varchar(50) NOT NULL,\\n\";\n    $sql .= \"  `categoryId` varchar(50) NOT NULL,\\n\";\n    $sql .= \"  `categoryName` varchar(150) NOT NULL,\\n\";\n    $sql .= \"  `category` varchar(150) DEFAULT NULL,\\n\";\n    $sql .= \"  `amount` decimal(12,2) NOT NULL DEFAULT 0.00,\\n\";\n    $sql .= \"  `walletId` varchar(50) DEFAULT NULL,\\n\";\n    $sql .= \"  `walletName` varchar(100) DEFAULT NULL,\\n\";\n    $sql .= \"  `payee` varchar(150) DEFAULT NULL,\\n\";\n    $sql .= \"  `receiptNo` varchar(100) DEFAULT NULL,\\n\";\n    $sql .= \"  `note` text DEFAULT NULL,\\n\";\n    $sql .= \"  `remarks` text DEFAULT NULL,\\n\";\n    $sql .= \"  `createdBy` varchar(100) DEFAULT NULL,\\n\";\n    $sql .= \"  `created_at` varchar(100) DEFAULT NULL\\n\";\n    $sql .= \") ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;\\n\\n\";\n\n    $expVouchers = dedupe_rows_by_id($input['expenseVouchers'] ?? [], 'exp');\n    if (!empty($expVouchers)) {\n        $rows = [];\n        foreach ($expVouchers as $ev) {\n            $rows[] = [\n                p_esc($ev['id']),\n                p_esc($ev['voucherNo'] ?? ''),\n                p_esc($ev['date'] ?? ''),\n                p_esc($ev['categoryId'] ?? ''),\n                p_esc($ev['categoryName'] ?? ''),\n                p_esc($ev['category'] ?? ''),\n                p_num($ev['amount'] ?? 0),\n                p_esc($ev['walletId'] ?? ''),\n                p_esc($ev['walletName'] ?? ''),\n                p_esc($ev['payee'] ?? ''),\n                p_esc($ev['receiptNo'] ?? ''),\n                p_esc($ev['note'] ?? ($ev['description'] ?? '')),\n                p_esc($ev['remarks'] ?? ''),\n                p_esc($ev['createdBy'] ?? 'Admin'),\n                p_esc($ev['createdAt'] ?? ''),\n            ];\n        }\n        $sql .= build_chunked_inserts_php('expense_vouchers', ['id', 'voucherNo', 'date', 'categoryId', 'categoryName', 'category', 'amount', 'walletId', 'walletName', 'payee', 'receiptNo', 'note', 'remarks', 'createdBy', 'created_at'], $rows);\n    }\n\n    // 21. Employees\n    $sql .= \"-- --------------------------------------------------------\\n-- Table: employees\\n-- --------------------------------------------------------\\n\";\n    $sql .= \"DROP TABLE IF EXISTS `employees`;\\n\";\n    $sql .= \"CREATE TABLE `employees` (\\n\";\n    $sql .= \"  `id` varchar(100) NOT NULL PRIMARY KEY,\\n\";\n    $sql .= \"  `employeeCode` varchar(50) NOT NULL,\\n\";\n    $sql .= \"  `name` varchar(150) NOT NULL,\\n\";\n    $sql .= \"  `nameBn` varchar(150) DEFAULT NULL,\\n\";\n    $sql .= \"  `phone` varchar(50) NOT NULL,\\n\";\n    $sql .= \"  `email` varchar(100) DEFAULT NULL,\\n\";\n    $sql .= \"  `designation` varchar(100) NOT NULL,\\n\";\n    $sql .= \"  `department` varchar(100) NOT NULL,\\n\";\n    $sql .= \"  `joiningDate` varchar(50) DEFAULT NULL,\\n\";\n    $sql .= \"  `baseSalary` decimal(12,2) NOT NULL DEFAULT 0.00,\\n\";\n    $sql .= \"  `houseRentAllowance` decimal(12,2) NOT NULL DEFAULT 0.00,\\n\";\n    $sql .= \"  `medicalAllowance` decimal(12,2) NOT NULL DEFAULT 0.00,\\n\";\n    $sql .= \"  `conveyanceAllowance` decimal(12,2) NOT NULL DEFAULT 0.00,\\n\";\n    $sql .= \"  `status` varchar(50) DEFAULT 'ACTIVE',\\n\";\n    $sql .= \"  `bankAccount` varchar(100) DEFAULT NULL,\\n\";\n    $sql .= \"  `nid` varchar(100) DEFAULT NULL,\\n\";\n    $sql .= \"  `address` text DEFAULT NULL,\\n\";\n    $sql .= \"  `resignedDate` varchar(50) DEFAULT NULL,\\n\";\n    $sql .= \"  `resignationReason` text DEFAULT NULL,\\n\";\n    $sql .= \"  `settlementNotes` text DEFAULT NULL,\\n\";\n    $sql .= \"  `finalSettlementAmount` decimal(12,2) DEFAULT 0.00,\\n\";\n    $sql .= \"  `finalSettlementPaid` tinyint(1) DEFAULT 0,\\n\";\n    $sql .= \"  `settlementWalletId` varchar(50) DEFAULT NULL,\\n\";\n    $sql .= \"  `settlementWalletName` varchar(150) DEFAULT NULL,\\n\";\n    $sql .= \"  `createdBy` varchar(100) DEFAULT NULL,\\n\";\n    $sql .= \"  `created_at` timestamp DEFAULT CURRENT_TIMESTAMP\\n\";\n    $sql .= \") ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;\\n\\n\";\n\n    $employees = dedupe_rows_by_id($input['employees'] ?? [], 'emp');\n    if (!empty($employees)) {\n        $rows = [];\n        foreach ($employees as $emp) {\n            $rows[] = [\n                p_esc($emp['id']),\n                p_esc($emp['employeeCode'] ?? ''),\n                p_esc($emp['name'] ?? ''),\n                p_esc($emp['nameBn'] ?? ''),\n                p_esc($emp['phone'] ?? ''),\n                p_esc($emp['email'] ?? ''),\n                p_esc($emp['designation'] ?? ''),\n                p_esc($emp['department'] ?? ''),\n                p_esc($emp['joiningDate'] ?? ''),\n                p_num($emp['baseSalary'] ?? 0),\n                p_num($emp['houseRentAllowance'] ?? 0),\n                p_num($emp['medicalAllowance'] ?? 0),\n                p_num($emp['conveyanceAllowance'] ?? 0),\n                p_esc($emp['status'] ?? 'ACTIVE'),\n                p_esc($emp['bankAccount'] ?? ''),\n                p_esc($emp['nid'] ?? ''),\n                p_esc($emp['address'] ?? ''),\n                p_esc($emp['resignedDate'] ?? ''),\n                p_esc($emp['resignationReason'] ?? ''),\n                p_esc($emp['settlementNotes'] ?? ''),\n                p_num($emp['finalSettlementAmount'] ?? 0),\n                !empty($emp['finalSettlementPaid']) ? '1' : '0',\n                p_esc($emp['settlementWalletId'] ?? ''),\n                p_esc($emp['settlementWalletName'] ?? ''),\n                p_esc($emp['createdBy'] ?? 'Admin'),\n            ];\n        }\n        $sql .= build_chunked_inserts_php('employees', ['id', 'employeeCode', 'name', 'nameBn', 'phone', 'email', 'designation', 'department', 'joiningDate', 'baseSalary', 'houseRentAllowance', 'medicalAllowance', 'conveyanceAllowance', 'status', 'bankAccount', 'nid', 'address', 'resignedDate', 'resignationReason', 'settlementNotes', 'finalSettlementAmount', 'finalSettlementPaid', 'settlementWalletId', 'settlementWalletName', 'createdBy'], $rows);\n    }\n\n    // 22. Employee Attendances\n    $sql .= \"-- --------------------------------------------------------\\n-- Table: employee_attendances\\n-- --------------------------------------------------------\\n\";\n    $sql .= \"DROP TABLE IF EXISTS `employee_attendances`;\\n\";\n    $sql .= \"CREATE TABLE `employee_attendances` (\\n\";\n    $sql .= \"  `id` varchar(80) NOT NULL PRIMARY KEY,\\n\";\n    $sql .= \"  `employeeId` varchar(50) NOT NULL,\\n\";\n    $sql .= \"  `date` varchar(50) NOT NULL,\\n\";\n    $sql .= \"  `status` varchar(30) NOT NULL DEFAULT 'PRESENT',\\n\";\n    $sql .= \"  `checkInTime` varchar(30) DEFAULT NULL,\\n\";\n    $sql .= \"  `checkOutTime` varchar(30) DEFAULT NULL,\\n\";\n    $sql .= \"  `overtimeHours` decimal(6,2) DEFAULT 0.00,\\n\";\n    $sql .= \"  `note` text DEFAULT NULL,\\n\";\n    $sql .= \"  `markedBy` varchar(100) DEFAULT NULL,\\n\";\n    $sql .= \"  `updatedAt` varchar(100) DEFAULT NULL,\\n\";\n    $sql .= \"  KEY `idx_att_emp_date` (`employeeId`, `date`)\\n\";\n    $sql .= \") ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;\\n\\n\";\n\n    $attendances = dedupe_rows_by_id($input['employeeAttendances'] ?? [], 'att');\n    if (!empty($attendances)) {\n        $rows = [];\n        foreach ($attendances as $att) {\n            $rows[] = [\n                p_esc($att['id']),\n                p_esc($att['employeeId'] ?? ''),\n                p_esc($att['date'] ?? ''),\n                p_esc($att['status'] ?? 'PRESENT'),\n                p_esc($att['checkInTime'] ?? ''),\n                p_esc($att['checkOutTime'] ?? ''),\n                p_num($att['overtimeHours'] ?? 0),\n                p_esc($att['note'] ?? ''),\n                p_esc($att['markedBy'] ?? ''),\n                p_esc($att['updatedAt'] ?? ''),\n            ];\n        }\n        $sql .= build_chunked_inserts_php('employee_attendances', ['id', 'employeeId', 'date', 'status', 'checkInTime', 'checkOutTime', 'overtimeHours', 'note', 'markedBy', 'updatedAt'], $rows);\n    }\n\n    // 23. Advance Salaries\n    $sql .= \"-- --------------------------------------------------------\\n-- Table: advance_salaries\\n-- --------------------------------------------------------\\n\";\n    $sql .= \"DROP TABLE IF EXISTS `advance_salaries`;\\n\";\n    $sql .= \"CREATE TABLE `advance_salaries` (\\n\";\n    $sql .= \"  `id` varchar(100) NOT NULL PRIMARY KEY,\\n\";\n    $sql .= \"  `voucherNo` varchar(100) NOT NULL,\\n\";\n    $sql .= \"  `employeeId` varchar(50) NOT NULL,\\n\";\n    $sql .= \"  `employeeName` varchar(150) NOT NULL,\\n\";\n    $sql .= \"  `amount` decimal(12,2) NOT NULL DEFAULT 0.00,\\n\";\n    $sql .= \"  `date` varchar(50) NOT NULL,\\n\";\n    $sql .= \"  `walletId` varchar(50) DEFAULT NULL,\\n\";\n    $sql .= \"  `walletName` varchar(150) DEFAULT NULL,\\n\";\n    $sql .= \"  `reason` text DEFAULT NULL,\\n\";\n    $sql .= \"  `isDeducted` tinyint(1) NOT NULL DEFAULT 0,\\n\";\n    $sql .= \"  `deductedInPayrollMonth` varchar(50) DEFAULT NULL,\\n\";\n    $sql .= \"  `createdBy` varchar(100) DEFAULT NULL,\\n\";\n    $sql .= \"  `created_at` varchar(100) DEFAULT NULL\\n\";\n    $sql .= \") ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;\\n\\n\";\n\n    $advSalaries = dedupe_rows_by_id($input['advanceSalaries'] ?? [], 'adv');\n    if (!empty($advSalaries)) {\n        $rows = [];\n        foreach ($advSalaries as $a) {\n            $rows[] = [\n                p_esc($a['id']),\n                p_esc($a['voucherNo'] ?? ''),\n                p_esc($a['employeeId'] ?? ''),\n                p_esc($a['employeeName'] ?? ''),\n                p_num($a['amount'] ?? 0),\n                p_esc($a['date'] ?? ''),\n                p_esc($a['walletId'] ?? ''),\n                p_esc($a['walletName'] ?? ''),\n                p_esc($a['reason'] ?? ''),\n                !empty($a['isDeducted']) ? '1' : '0',\n                p_esc($a['deductedInPayrollMonth'] ?? ''),\n                p_esc($a['createdBy'] ?? 'Admin'),\n                p_esc($a['createdAt'] ?? ''),\n            ];\n        }\n        $sql .= build_chunked_inserts_php('advance_salaries', ['id', 'voucherNo', 'employeeId', 'employeeName', 'amount', 'date', 'walletId', 'walletName', 'reason', 'isDeducted', 'deductedInPayrollMonth', 'createdBy', 'created_at'], $rows);\n    }\n\n    // 24. Payroll History\n    $sql .= \"-- --------------------------------------------------------\\n-- Table: payroll_history\\n-- --------------------------------------------------------\\n\";\n    $sql .= \"DROP TABLE IF EXISTS `payroll_history`;\\n\";\n    $sql .= \"CREATE TABLE `payroll_history` (\\n\";\n    $sql .= \"  `id` varchar(100) NOT NULL PRIMARY KEY,\\n\";\n    $sql .= \"  `payrollMonth` varchar(50) NOT NULL,\\n\";\n    $sql .= \"  `employeeId` varchar(50) NOT NULL,\\n\";\n    $sql .= \"  `employeeName` varchar(150) NOT NULL,\\n\";\n    $sql .= \"  `employeeCode` varchar(50) NOT NULL,\\n\";\n    $sql .= \"  `designation` varchar(100) NOT NULL,\\n\";\n    $sql .= \"  `baseSalary` decimal(12,2) NOT NULL DEFAULT 0.00,\\n\";\n    $sql .= \"  `allowances` decimal(12,2) NOT NULL DEFAULT 0.00,\\n\";\n    $sql .= \"  `bonus` decimal(12,2) NOT NULL DEFAULT 0.00,\\n\";\n    $sql .= \"  `advanceDeduction` decimal(12,2) NOT NULL DEFAULT 0.00,\\n\";\n    $sql .= \"  `fineDeduction` decimal(12,2) NOT NULL DEFAULT 0.00,\\n\";\n    $sql .= \"  `grossPay` decimal(12,2) NOT NULL DEFAULT 0.00,\\n\";\n    $sql .= \"  `payableAmount` decimal(12,2) NOT NULL DEFAULT 0.00,\\n\";\n    $sql .= \"  `paidAmount` decimal(12,2) NOT NULL DEFAULT 0.00,\\n\";\n    $sql .= \"  `dueAmount` decimal(12,2) NOT NULL DEFAULT 0.00,\\n\";\n    $sql .= \"  `totalPaidSoFar` decimal(12,2) NOT NULL DEFAULT 0.00,\\n\";\n    $sql .= \"  `paymentType` varchar(50) DEFAULT NULL,\\n\";\n    $sql .= \"  `installmentNo` int(11) DEFAULT 1,\\n\";\n    $sql .= \"  `notes` text DEFAULT NULL,\\n\";\n    $sql .= \"  `netPay` decimal(12,2) NOT NULL DEFAULT 0.00,\\n\";\n    $sql .= \"  `paymentDate` varchar(50) NOT NULL,\\n\";\n    $sql .= \"  `walletId` varchar(50) DEFAULT NULL,\\n\";\n    $sql .= \"  `walletName` varchar(150) DEFAULT NULL,\\n\";\n    $sql .= \"  `status` varchar(50) DEFAULT 'PAID',\\n\";\n    $sql .= \"  `voucherNo` varchar(100) NOT NULL,\\n\";\n    $sql .= \"  `createdBy` varchar(100) DEFAULT NULL,\\n\";\n    $sql .= \"  `created_at` varchar(100) DEFAULT NULL\\n\";\n    $sql .= \") ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;\\n\\n\";\n\n    $payroll = dedupe_rows_by_id($input['payrollHistory'] ?? [], 'pay');\n    if (!empty($payroll)) {\n        $rows = [];\n        foreach ($payroll as $ph) {\n            $rows[] = [\n                p_esc($ph['id']),\n                p_esc($ph['payrollMonth'] ?? ''),\n                p_esc($ph['employeeId'] ?? ''),\n                p_esc($ph['employeeName'] ?? ''),\n                p_esc($ph['employeeCode'] ?? ''),\n                p_esc($ph['designation'] ?? ''),\n                p_num($ph['baseSalary'] ?? 0),\n                p_num($ph['allowances'] ?? 0),\n                p_num($ph['bonus'] ?? 0),\n                p_num($ph['advanceDeduction'] ?? 0),\n                p_num($ph['fineDeduction'] ?? 0),\n                p_num($ph['grossPay'] ?? 0),\n                p_num($ph['payableAmount'] ?? 0),\n                p_num($ph['paidAmount'] ?? 0),\n                p_num($ph['dueAmount'] ?? 0),\n                p_num($ph['totalPaidSoFar'] ?? 0),\n                p_esc($ph['paymentType'] ?? ''),\n                p_int($ph['installmentNo'] ?? 1, 1),\n                p_esc($ph['notes'] ?? ''),\n                p_num($ph['netPay'] ?? 0),\n                p_esc($ph['paymentDate'] ?? ''),\n                p_esc($ph['walletId'] ?? ''),\n                p_esc($ph['walletName'] ?? ''),\n                p_esc($ph['status'] ?? 'PAID'),\n                p_esc($ph['voucherNo'] ?? ''),\n                p_esc($ph['createdBy'] ?? 'Admin'),\n                p_esc($ph['createdAt'] ?? ''),\n            ];\n        }\n        $sql .= build_chunked_inserts_php('payroll_history', ['id', 'payrollMonth', 'employeeId', 'employeeName', 'employeeCode', 'designation', 'baseSalary', 'allowances', 'bonus', 'advanceDeduction', 'fineDeduction', 'grossPay', 'payableAmount', 'paidAmount', 'dueAmount', 'totalPaidSoFar', 'paymentType', 'installmentNo', 'notes', 'netPay', 'paymentDate', 'walletId', 'walletName', 'status', 'voucherNo', 'createdBy', 'created_at'], $rows);\n    }\n\n    // 25. DayBook Entries\n    $sql .= \"-- --------------------------------------------------------\\n-- Table: daybook_entries\\n-- --------------------------------------------------------\\n\";\n    $sql .= \"DROP TABLE IF EXISTS `daybook_entries`;\\n\";\n    $sql .= \"CREATE TABLE `daybook_entries` (\\n\";\n    $sql .= \"  `id` varchar(100) NOT NULL PRIMARY KEY,\\n\";\n    $sql .= \"  `voucherNo` varchar(100) NOT NULL,\\n\";\n    $sql .= \"  `date` varchar(50) NOT NULL,\\n\";\n    $sql .= \"  `type` varchar(50) NOT NULL,\\n\";\n    $sql .= \"  `flow` varchar(10) NOT NULL,\\n\";\n    $sql .= \"  `partyId` varchar(100) DEFAULT NULL,\\n\";\n    $sql .= \"  `partyName` varchar(200) DEFAULT NULL,\\n\";\n    $sql .= \"  `partyType` varchar(50) DEFAULT NULL,\\n\";\n    $sql .= \"  `amount` decimal(14,2) NOT NULL DEFAULT 0.00,\\n\";\n    $sql .= \"  `walletId` varchar(100) DEFAULT NULL,\\n\";\n    $sql .= \"  `walletName` varchar(150) DEFAULT NULL,\\n\";\n    $sql .= \"  `referenceId` varchar(100) DEFAULT NULL,\\n\";\n    $sql .= \"  `referenceNo` varchar(100) DEFAULT NULL,\\n\";\n    $sql .= \"  `remarks` text DEFAULT NULL,\\n\";\n    $sql .= \"  `createdBy` varchar(100) DEFAULT NULL,\\n\";\n    $sql .= \"  `created_at` varchar(100) DEFAULT NULL\\n\";\n    $sql .= \") ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;\\n\\n\";\n\n    $dayBook = dedupe_rows_by_id($input['dayBookEntries'] ?? [], 'db');\n    if (!empty($dayBook)) {\n        $rows = [];\n        foreach ($dayBook as $d) {\n            $rows[] = [\n                p_esc($d['id']),\n                p_esc($d['voucherNo'] ?? ''),\n                p_esc($d['date'] ?? ''),\n                p_esc($d['type'] ?? ''),\n                p_esc($d['flow'] ?? ''),\n                p_esc($d['partyId'] ?? ''),\n                p_esc($d['partyName'] ?? ''),\n                p_esc($d['partyType'] ?? ''),\n                p_num($d['amount'] ?? 0),\n                p_esc($d['walletId'] ?? ''),\n                p_esc($d['walletName'] ?? ''),\n                p_esc($d['referenceId'] ?? ''),\n                p_esc($d['referenceNo'] ?? ''),\n                p_esc($d['remarks'] ?? ''),\n                p_esc($d['createdBy'] ?? 'Admin'),\n                p_esc($d['createdAt'] ?? ''),\n            ];\n        }\n        $sql .= build_chunked_inserts_php('daybook_entries', ['id', 'voucherNo', 'date', 'type', 'flow', 'partyId', 'partyName', 'partyType', 'amount', 'walletId', 'walletName', 'referenceId', 'referenceNo', 'remarks', 'createdBy', 'created_at'], $rows);\n    }\n\n    // 26. Cash Adjustments\n    $sql .= \"-- --------------------------------------------------------\\n-- Table: cash_adjustments\\n-- --------------------------------------------------------\\n\";\n    $sql .= \"DROP TABLE IF EXISTS `cash_adjustments`;\\n\";\n    $sql .= \"CREATE TABLE `cash_adjustments` (\\n\";\n    $sql .= \"  `id` varchar(100) NOT NULL PRIMARY KEY,\\n\";\n    $sql .= \"  `voucherNo` varchar(100) NOT NULL,\\n\";\n    $sql .= \"  `date` varchar(50) NOT NULL,\\n\";\n    $sql .= \"  `type` varchar(50) NOT NULL,\\n\";\n    $sql .= \"  `amount` decimal(14,2) NOT NULL DEFAULT 0.00,\\n\";\n    $sql .= \"  `walletId` varchar(100) NOT NULL,\\n\";\n    $sql .= \"  `walletName` varchar(150) DEFAULT NULL,\\n\";\n    $sql .= \"  `reason` text DEFAULT NULL,\\n\";\n    $sql .= \"  `authorizedBy` varchar(100) DEFAULT NULL,\\n\";\n    $sql .= \"  `createdBy` varchar(100) DEFAULT NULL,\\n\";\n    $sql .= \"  `created_at` varchar(100) DEFAULT NULL\\n\";\n    $sql .= \") ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;\\n\\n\";\n\n    $cashAdjs = dedupe_rows_by_id($input['cashAdjustments'] ?? [], 'cadj');\n    if (!empty($cashAdjs)) {\n        $rows = [];\n        foreach ($cashAdjs as $ca) {\n            $rows[] = [\n                p_esc($ca['id']),\n                p_esc($ca['voucherNo'] ?? ''),\n                p_esc($ca['date'] ?? ''),\n                p_esc($ca['type'] ?? ''),\n                p_num($ca['amount'] ?? 0),\n                p_esc($ca['walletId'] ?? ''),\n                p_esc($ca['walletName'] ?? ''),\n                p_esc($ca['reason'] ?? ''),\n                p_esc($ca['authorizedBy'] ?? ''),\n                p_esc($ca['createdBy'] ?? ($ca['authorizedBy'] ?? 'Admin')),\n                p_esc($ca['createdAt'] ?? ''),\n            ];\n        }\n        $sql .= build_chunked_inserts_php('cash_adjustments', ['id', 'voucherNo', 'date', 'type', 'amount', 'walletId', 'walletName', 'reason', 'authorizedBy', 'createdBy', 'created_at'], $rows);\n    }\n\n    // 27. Expired Return Logs\n    $sql .= \"-- --------------------------------------------------------\\n-- Table: expired_return_logs\\n-- --------------------------------------------------------\\n\";\n    $sql .= \"DROP TABLE IF EXISTS `expired_return_logs`;\\n\";\n    $sql .= \"CREATE TABLE `expired_return_logs` (\\n\";\n    $sql .= \"  `id` varchar(100) NOT NULL PRIMARY KEY,\\n\";\n    $sql .= \"  `date` varchar(50) NOT NULL,\\n\";\n    $sql .= \"  `productId` varchar(50) NOT NULL,\\n\";\n    $sql .= \"  `productName` varchar(255) NOT NULL,\\n\";\n    $sql .= \"  `sku` varchar(100) NOT NULL,\\n\";\n    $sql .= \"  `unit` varchar(50) DEFAULT 'Pcs',\\n\";\n    $sql .= \"  `quantity` decimal(12,2) NOT NULL DEFAULT 0.00,\\n\";\n    $sql .= \"  `purchasePrice` decimal(12,2) NOT NULL DEFAULT 0.00,\\n\";\n    $sql .= \"  `totalValue` decimal(12,2) NOT NULL DEFAULT 0.00,\\n\";\n    $sql .= \"  `actionType` varchar(50) NOT NULL,\\n\";\n    $sql .= \"  `notes` text DEFAULT NULL,\\n\";\n    $sql .= \"  `batchNumber` varchar(100) DEFAULT NULL,\\n\";\n    $sql .= \"  `purchaseInvoiceNo` varchar(100) DEFAULT NULL,\\n\";\n    $sql .= \"  `expDate` varchar(50) DEFAULT NULL,\\n\";\n    $sql .= \"  `createdBy` varchar(100) DEFAULT NULL\\n\";\n    $sql .= \") ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;\\n\\n\";\n\n    $expiredLogs = dedupe_rows_by_id($input['expiredReturnLogs'] ?? [], 'exp');\n    if (!empty($expiredLogs)) {\n        $rows = [];\n        foreach ($expiredLogs as $l) {\n            $rows[] = [\n                p_esc($l['id']),\n                p_esc($l['date'] ?? ''),\n                p_esc($l['productId'] ?? ''),\n                p_esc($l['productName'] ?? ''),\n                p_esc($l['sku'] ?? ''),\n                p_esc($l['unit'] ?? 'Pcs'),\n                p_num($l['quantity'] ?? 0),\n                p_num($l['purchasePrice'] ?? 0),\n                p_num($l['totalValue'] ?? 0),\n                p_esc($l['actionType'] ?? ''),\n                p_esc($l['notes'] ?? ''),\n                p_esc($l['batchNumber'] ?? ''),\n                p_esc($l['purchaseInvoiceNo'] ?? ''),\n                p_esc($l['expDate'] ?? ''),\n                p_esc($l['createdBy'] ?? 'Admin'),\n            ];\n        }\n        $sql .= build_chunked_inserts_php('expired_return_logs', ['id', 'date', 'productId', 'productName', 'sku', 'unit', 'quantity', 'purchasePrice', 'totalValue', 'actionType', 'notes', 'batchNumber', 'purchaseInvoiceNo', 'expDate', 'createdBy'], $rows);\n    }\n\n    // 28. Activity Logs\n    $sql .= \"-- --------------------------------------------------------\\n-- Table: activity_logs\\n-- --------------------------------------------------------\\n\";\n    $sql .= \"DROP TABLE IF EXISTS `activity_logs`;\\n\";\n    $sql .= \"CREATE TABLE `activity_logs` (\\n\";\n    $sql .= \"  `id` varchar(100) NOT NULL PRIMARY KEY,\\n\";\n    $sql .= \"  `timestamp` varchar(50) NOT NULL,\\n\";\n    $sql .= \"  `userId` varchar(50) DEFAULT NULL,\\n\";\n    $sql .= \"  `userName` varchar(150) DEFAULT NULL,\\n\";\n    $sql .= \"  `role` varchar(50) DEFAULT NULL,\\n\";\n    $sql .= \"  `action` varchar(100) NOT NULL,\\n\";\n    $sql .= \"  `module` varchar(100) NOT NULL,\\n\";\n    $sql .= \"  `details` text DEFAULT NULL,\\n\";\n    $sql .= \"  `ipAddress` varchar(50) DEFAULT NULL,\\n\";\n    $sql .= \"  `metadata_json` longtext DEFAULT NULL,\\n\";\n    $sql .= \"  `created_at` timestamp DEFAULT CURRENT_TIMESTAMP\\n\";\n    $sql .= \") ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;\\n\\n\";\n\n    $actLogs = dedupe_rows_by_id($input['activityLogs'] ?? [], 'act');\n    if (!empty($actLogs)) {\n        $rows = [];\n        foreach ($actLogs as $al) {\n            $meta = [\n                'targetId' => $al['targetId'] ?? null,\n                'targetName' => $al['targetName'] ?? null,\n                'severity' => $al['severity'] ?? null,\n                'location' => $al['location'] ?? null,\n                'device' => $al['device'] ?? null,\n            ];\n            $rows[] = [\n                p_esc($al['id']),\n                p_esc($al['timestamp'] ?? ''),\n                p_esc($al['userId'] ?? ''),\n                p_esc($al['userName'] ?? ''),\n                p_esc($al['role'] ?? ''),\n                p_esc($al['actionType'] ?? ($al['action'] ?? '')),\n                p_esc($al['title'] ?? ($al['module'] ?? '')),\n                p_esc($al['description'] ?? ($al['details'] ?? '')),\n                p_esc($al['ip'] ?? ($al['ipAddress'] ?? '127.0.0.1')),\n                p_esc($meta),\n            ];\n        }\n        $sql .= build_chunked_inserts_php('activity_logs', ['id', 'timestamp', 'userId', 'userName', 'role', 'action', 'module', 'details', 'ipAddress', 'metadata_json'], $rows);\n    }\n\n    // 29. SMS Config\n    $sql .= \"-- --------------------------------------------------------\\n-- Table: sms_config\\n-- --------------------------------------------------------\\n\";\n    $sql .= \"DROP TABLE IF EXISTS `sms_config`;\\n\";\n    $sql .= \"CREATE TABLE `sms_config` (\\n\";\n    $sql .= \"  `id` varchar(100) NOT NULL PRIMARY KEY,\\n\";\n    $sql .= \"  `enabled` tinyint(1) NOT NULL DEFAULT 0,\\n\";\n    $sql .= \"  `provider` varchar(100) NOT NULL,\\n\";\n    $sql .= \"  `apiUrl` text DEFAULT NULL,\\n\";\n    $sql .= \"  `apiKey` text DEFAULT NULL,\\n\";\n    $sql .= \"  `senderId` varchar(100) DEFAULT NULL,\\n\";\n    $sql .= \"  `username` varchar(150) DEFAULT NULL,\\n\";\n    $sql .= \"  `password` varchar(150) DEFAULT NULL,\\n\";\n    $sql .= \"  `clientId` varchar(150) DEFAULT NULL,\\n\";\n    $sql .= \"  `httpMethod` varchar(20) DEFAULT 'GET',\\n\";\n    $sql .= \"  `requestFormat` varchar(50) DEFAULT 'json',\\n\";\n    $sql .= \"  `customProviders_json` longtext DEFAULT NULL,\\n\";\n    $sql .= \"  `customToParam` varchar(100) DEFAULT NULL,\\n\";\n    $sql .= \"  `customMsgParam` varchar(100) DEFAULT NULL,\\n\";\n    $sql .= \"  `customKeyParam` varchar(100) DEFAULT NULL,\\n\";\n    $sql .= \"  `customSenderParam` varchar(100) DEFAULT NULL,\\n\";\n    $sql .= \"  `customUserParam` varchar(100) DEFAULT NULL,\\n\";\n    $sql .= \"  `customPassParam` varchar(100) DEFAULT NULL,\\n\";\n    $sql .= \"  `customHeaders` text DEFAULT NULL,\\n\";\n    $sql .= \"  `autoSendOnSale` tinyint(1) DEFAULT 1,\\n\";\n    $sql .= \"  `autoSendOnPaymentIn` tinyint(1) DEFAULT 1,\\n\";\n    $sql .= \"  `autoSendOnInstallmentReminder` tinyint(1) DEFAULT 1,\\n\";\n    $sql .= \"  `autoSendOnWarrantyResolved` tinyint(1) DEFAULT 1,\\n\";\n    $sql .= \"  `saleTemplate` text DEFAULT NULL,\\n\";\n    $sql .= \"  `paymentInTemplate` text DEFAULT NULL,\\n\";\n    $sql .= \"  `dueReminderTemplate` text DEFAULT NULL,\\n\";\n    $sql .= \"  `warrantyResolvedTemplate` text DEFAULT NULL\\n\";\n    $sql .= \") ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;\\n\\n\";\n\n    if (isset($input['smsConfig']) && is_array($input['smsConfig'])) {\n        $sc = $input['smsConfig'];\n        $sql .= \"INSERT INTO `sms_config` (`id`, `enabled`, `provider`, `apiUrl`, `apiKey`, `senderId`, `username`, `password`, `clientId`, `httpMethod`, `requestFormat`, `customProviders_json`, `customToParam`, `customMsgParam`, `customKeyParam`, `customSenderParam`, `customUserParam`, `customPassParam`, `customHeaders`, `autoSendOnSale`, `autoSendOnPaymentIn`, `autoSendOnInstallmentReminder`, `autoSendOnWarrantyResolved`, `saleTemplate`, `paymentInTemplate`, `dueReminderTemplate`, `warrantyResolvedTemplate`) VALUES (\" .\n            \"'main_sms_config', \" .\n            (!empty($sc['enabled']) ? '1' : '0') . \", \" .\n            p_esc($sc['provider'] ?? 'onnorokom') . \", \" .\n            p_esc($sc['apiUrl'] ?? '') . \", \" .\n            p_esc($sc['apiKey'] ?? '') . \", \" .\n            p_esc($sc['senderId'] ?? '') . \", \" .\n            p_esc($sc['username'] ?? '') . \", \" .\n            p_esc($sc['password'] ?? '') . \", \" .\n            p_esc($sc['clientId'] ?? '') . \", \" .\n            p_esc($sc['httpMethod'] ?? 'GET') . \", \" .\n            p_esc($sc['requestFormat'] ?? 'json') . \", \" .\n            p_esc($sc['customProviders'] ?? []) . \", \" .\n            p_esc($sc['customToParam'] ?? '') . \", \" .\n            p_esc($sc['customMsgParam'] ?? '') . \", \" .\n            p_esc($sc['customKeyParam'] ?? '') . \", \" .\n            p_esc($sc['customSenderParam'] ?? '') . \", \" .\n            p_esc($sc['customUserParam'] ?? '') . \", \" .\n            p_esc($sc['customPassParam'] ?? '') . \", \" .\n            p_esc($sc['customHeaders'] ?? '') . \", \" .\n            (($sc['autoSendOnSale'] ?? true) ? '1' : '0') . \", \" .\n            (($sc['autoSendOnPaymentIn'] ?? true) ? '1' : '0') . \", \" .\n            (($sc['autoSendOnInstallmentReminder'] ?? true) ? '1' : '0') . \", \" .\n            (($sc['autoSendOnWarrantyResolved'] ?? true) ? '1' : '0') . \", \" .\n            p_esc($sc['saleTemplate'] ?? '') . \", \" .\n            p_esc($sc['paymentInTemplate'] ?? '') . \", \" .\n            p_esc($sc['dueReminderTemplate'] ?? '') . \", \" .\n            p_esc($sc['warrantyResolvedTemplate'] ?? '') . \");\\n\\n\";\n    }\n\n    // 30. SMS Logs\n    $sql .= \"-- --------------------------------------------------------\\n-- Table: sms_logs\\n-- --------------------------------------------------------\\n\";\n    $sql .= \"DROP TABLE IF EXISTS `sms_logs`;\\n\";\n    $sql .= \"CREATE TABLE `sms_logs` (\\n\";\n    $sql .= \"  `id` varchar(100) NOT NULL PRIMARY KEY,\\n\";\n    $sql .= \"  `recipientPhone` varchar(50) NOT NULL,\\n\";\n    $sql .= \"  `recipientName` varchar(150) DEFAULT NULL,\\n\";\n    $sql .= \"  `message` text NOT NULL,\\n\";\n    $sql .= \"  `type` varchar(50) NOT NULL,\\n\";\n    $sql .= \"  `status` varchar(50) NOT NULL,\\n\";\n    $sql .= \"  `responseDetails` text DEFAULT NULL,\\n\";\n    $sql .= \"  `date` varchar(50) NOT NULL,\\n\";\n    $sql .= \"  `time` varchar(50) DEFAULT NULL,\\n\";\n    $sql .= \"  `created_at` timestamp DEFAULT CURRENT_TIMESTAMP\\n\";\n    $sql .= \") ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;\\n\\n\";\n\n    $smsLogs = dedupe_rows_by_id($input['smsLogs'] ?? [], 'sms');\n    if (!empty($smsLogs)) {\n        $rows = [];\n        foreach ($smsLogs as $sl) {\n            $rows[] = [\n                p_esc($sl['id']),\n                p_esc($sl['recipientPhone'] ?? ''),\n                p_esc($sl['recipientName'] ?? ''),\n                p_esc($sl['message'] ?? ''),\n                p_esc($sl['type'] ?? 'TEST'),\n                p_esc($sl['status'] ?? 'SENT'),\n                p_esc($sl['responseDetails'] ?? ''),\n                p_esc($sl['date'] ?? ''),\n                p_esc($sl['time'] ?? ''),\n            ];\n        }\n        $sql .= build_chunked_inserts_php('sms_logs', ['id', 'recipientPhone', 'recipientName', 'message', 'type', 'status', 'responseDetails', 'date', 'time'], $rows);\n    }\n\n    // 31. Warranty Policies\n    $sql .= \"-- --------------------------------------------------------\\n-- Table: warranty_policies\\n-- --------------------------------------------------------\\n\";\n    $sql .= \"DROP TABLE IF EXISTS `warranty_policies`;\\n\";\n    $sql .= \"CREATE TABLE `warranty_policies` (\\n\";\n    $sql .= \"  `id` varchar(100) NOT NULL PRIMARY KEY,\\n\";\n    $sql .= \"  `name` varchar(150) NOT NULL,\\n\";\n    $sql .= \"  `nameBn` varchar(150) DEFAULT NULL,\\n\";\n    $sql .= \"  `duration` int(11) NOT NULL DEFAULT 1,\\n\";\n    $sql .= \"  `durationUnit` varchar(50) NOT NULL DEFAULT 'MONTHS',\\n\";\n    $sql .= \"  `terms` text DEFAULT NULL,\\n\";\n    $sql .= \"  `type` varchar(50) NOT NULL DEFAULT 'REPAIR',\\n\";\n    $sql .= \"  `isDefault` tinyint(1) DEFAULT 0,\\n\";\n    $sql .= \"  `created_at` timestamp DEFAULT CURRENT_TIMESTAMP\\n\";\n    $sql .= \") ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;\\n\\n\";\n\n    $wPolicies = dedupe_rows_by_id($input['warrantyPolicies'] ?? [], 'wp');\n    if (!empty($wPolicies)) {\n        $rows = [];\n        foreach ($wPolicies as $wp) {\n            $rows[] = [\n                p_esc($wp['id']),\n                p_esc($wp['name'] ?? ''),\n                p_esc($wp['nameBn'] ?? ''),\n                p_int($wp['duration'] ?? 1, 1),\n                p_esc($wp['durationUnit'] ?? 'MONTHS'),\n                p_esc($wp['terms'] ?? ''),\n                p_esc($wp['type'] ?? 'REPAIR'),\n                !empty($wp['isDefault']) ? '1' : '0',\n            ];\n        }\n        $sql .= build_chunked_inserts_php('warranty_policies', ['id', 'name', 'nameBn', 'duration', 'durationUnit', 'terms', 'type', 'isDefault'], $rows);\n    }\n\n    // 32. Warranty Records\n    $sql .= \"-- --------------------------------------------------------\\n-- Table: warranty_records\\n-- --------------------------------------------------------\\n\";\n    $sql .= \"DROP TABLE IF EXISTS `warranty_records`;\\n\";\n    $sql .= \"CREATE TABLE `warranty_records` (\\n\";\n    $sql .= \"  `id` varchar(100) NOT NULL PRIMARY KEY,\\n\";\n    $sql .= \"  `warrantyCode` varchar(100) NOT NULL,\\n\";\n    $sql .= \"  `invoiceId` varchar(50) NOT NULL,\\n\";\n    $sql .= \"  `invoiceNumber` varchar(100) NOT NULL,\\n\";\n    $sql .= \"  `saleDate` varchar(50) NOT NULL,\\n\";\n    $sql .= \"  `productId` varchar(50) NOT NULL,\\n\";\n    $sql .= \"  `productName` varchar(255) NOT NULL,\\n\";\n    $sql .= \"  `sku` varchar(100) NOT NULL,\\n\";\n    $sql .= \"  `serialNumber` varchar(100) NOT NULL,\\n\";\n    $sql .= \"  `customerId` varchar(50) NOT NULL,\\n\";\n    $sql .= \"  `customerName` varchar(200) NOT NULL,\\n\";\n    $sql .= \"  `customerPhone` varchar(50) NOT NULL,\\n\";\n    $sql .= \"  `warrantyType` varchar(50) NOT NULL,\\n\";\n    $sql .= \"  `duration` int(11) NOT NULL DEFAULT 12,\\n\";\n    $sql .= \"  `durationUnit` varchar(50) NOT NULL DEFAULT 'MONTHS',\\n\";\n    $sql .= \"  `startDate` varchar(50) NOT NULL,\\n\";\n    $sql .= \"  `expiryDate` varchar(50) NOT NULL,\\n\";\n    $sql .= \"  `status` varchar(50) NOT NULL DEFAULT 'ACTIVE',\\n\";\n    $sql .= \"  `terms` text DEFAULT NULL,\\n\";\n    $sql .= \"  `notes` text DEFAULT NULL,\\n\";\n    $sql .= \"  `createdBy` varchar(100) DEFAULT NULL,\\n\";\n    $sql .= \"  `createdAt` varchar(50) DEFAULT NULL\\n\";\n    $sql .= \") ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;\\n\\n\";\n\n    $wRecords = dedupe_rows_by_id($input['warrantyRecords'] ?? [], 'wr');\n    if (!empty($wRecords)) {\n        $rows = [];\n        foreach ($wRecords as $wr) {\n            $rows[] = [\n                p_esc($wr['id']),\n                p_esc($wr['warrantyCode'] ?? ''),\n                p_esc($wr['invoiceId'] ?? ''),\n                p_esc($wr['invoiceNumber'] ?? ''),\n                p_esc($wr['saleDate'] ?? ''),\n                p_esc($wr['productId'] ?? ''),\n                p_esc($wr['productName'] ?? ''),\n                p_esc($wr['sku'] ?? ''),\n                p_esc($wr['serialNumber'] ?? ''),\n                p_esc($wr['customerId'] ?? ''),\n                p_esc($wr['customerName'] ?? ''),\n                p_esc($wr['customerPhone'] ?? ''),\n                p_esc($wr['warrantyType'] ?? 'REPAIR'),\n                p_int($wr['duration'] ?? 12, 12),\n                p_esc($wr['durationUnit'] ?? 'MONTHS'),\n                p_esc($wr['startDate'] ?? ''),\n                p_esc($wr['expiryDate'] ?? ''),\n                p_esc($wr['status'] ?? 'ACTIVE'),\n                p_esc($wr['terms'] ?? ''),\n                p_esc($wr['notes'] ?? ''),\n                p_esc($wr['createdBy'] ?? 'Admin'),\n                p_esc($wr['createdAt'] ?? ''),\n            ];\n        }\n        $sql .= build_chunked_inserts_php('warranty_records', ['id', 'warrantyCode', 'invoiceId', 'invoiceNumber', 'saleDate', 'productId', 'productName', 'sku', 'serialNumber', 'customerId', 'customerName', 'customerPhone', 'warrantyType', 'duration', 'durationUnit', 'startDate', 'expiryDate', 'status', 'terms', 'notes', 'createdBy', 'createdAt'], $rows);\n    }\n\n    // 33. Warranty Claims\n    $sql .= \"-- --------------------------------------------------------\\n-- Table: warranty_claims\\n-- --------------------------------------------------------\\n\";\n    $sql .= \"DROP TABLE IF EXISTS `warranty_claims`;\\n\";\n    $sql .= \"CREATE TABLE `warranty_claims` (\\n\";\n    $sql .= \"  `id` varchar(100) NOT NULL PRIMARY KEY,\\n\";\n    $sql .= \"  `claimTicketNo` varchar(100) NOT NULL,\\n\";\n    $sql .= \"  `warrantyRecordId` varchar(50) DEFAULT NULL,\\n\";\n    $sql .= \"  `invoiceNumber` varchar(100) NOT NULL,\\n\";\n    $sql .= \"  `productId` varchar(50) NOT NULL,\\n\";\n    $sql .= \"  `productName` varchar(255) NOT NULL,\\n\";\n    $sql .= \"  `serialNumber` varchar(100) NOT NULL,\\n\";\n    $sql .= \"  `customerId` varchar(50) NOT NULL,\\n\";\n    $sql .= \"  `customerName` varchar(200) NOT NULL,\\n\";\n    $sql .= \"  `customerPhone` varchar(50) NOT NULL,\\n\";\n    $sql .= \"  `issueDescription` text NOT NULL,\\n\";\n    $sql .= \"  `physicalCondition` text DEFAULT NULL,\\n\";\n    $sql .= \"  `claimDate` varchar(50) NOT NULL,\\n\";\n    $sql .= \"  `expectedReturnDate` varchar(50) DEFAULT NULL,\\n\";\n    $sql .= \"  `status` varchar(50) NOT NULL DEFAULT 'RECEIVED',\\n\";\n    $sql .= \"  `claimType` varchar(50) NOT NULL DEFAULT 'REPAIR',\\n\";\n    $sql .= \"  `repairCost` decimal(12,2) NOT NULL DEFAULT 0.00,\\n\";\n    $sql .= \"  `customerCharge` decimal(12,2) NOT NULL DEFAULT 0.00,\\n\";\n    $sql .= \"  `replacementSerialNumber` varchar(100) DEFAULT NULL,\\n\";\n    $sql .= \"  `supplierId` varchar(50) DEFAULT NULL,\\n\";\n    $sql .= \"  `supplierName` varchar(200) DEFAULT NULL,\\n\";\n    $sql .= \"  `technicianNotes` text DEFAULT NULL,\\n\";\n    $sql .= \"  `actionsHistory_json` longtext DEFAULT NULL,\\n\";\n    $sql .= \"  `createdBy` varchar(100) DEFAULT NULL,\\n\";\n    $sql .= \"  `createdAt` varchar(50) DEFAULT NULL\\n\";\n    $sql .= \") ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;\\n\\n\";\n\n    $wClaims = dedupe_rows_by_id($input['warrantyClaims'] ?? [], 'wc');\n    if (!empty($wClaims)) {\n        $rows = [];\n        foreach ($wClaims as $wc) {\n            $rows[] = [\n                p_esc($wc['id']),\n                p_esc($wc['claimTicketNo'] ?? ''),\n                p_esc($wc['warrantyRecordId'] ?? ''),\n                p_esc($wc['invoiceNumber'] ?? ''),\n                p_esc($wc['productId'] ?? ''),\n                p_esc($wc['productName'] ?? ''),\n                p_esc($wc['serialNumber'] ?? ''),\n                p_esc($wc['customerId'] ?? ''),\n                p_esc($wc['customerName'] ?? ''),\n                p_esc($wc['customerPhone'] ?? ''),\n                p_esc($wc['issueDescription'] ?? ''),\n                p_esc($wc['physicalCondition'] ?? ''),\n                p_esc($wc['claimDate'] ?? ''),\n                p_esc($wc['expectedReturnDate'] ?? ''),\n                p_esc($wc['status'] ?? 'RECEIVED'),\n                p_esc($wc['claimType'] ?? 'REPAIR'),\n                p_num($wc['repairCost'] ?? 0),\n                p_num($wc['customerCharge'] ?? 0),\n                p_esc($wc['replacementSerialNumber'] ?? ''),\n                p_esc($wc['supplierId'] ?? ''),\n                p_esc($wc['supplierName'] ?? ''),\n                p_esc($wc['technicianNotes'] ?? ''),\n                p_esc($wc['actionsHistory'] ?? []),\n                p_esc($wc['createdBy'] ?? 'Admin'),\n                p_esc($wc['createdAt'] ?? ''),\n            ];\n        }\n        $sql .= build_chunked_inserts_php('warranty_claims', ['id', 'claimTicketNo', 'warrantyRecordId', 'invoiceNumber', 'productId', 'productName', 'serialNumber', 'customerId', 'customerName', 'customerPhone', 'issueDescription', 'physicalCondition', 'claimDate', 'expectedReturnDate', 'status', 'claimType', 'repairCost', 'customerCharge', 'replacementSerialNumber', 'supplierId', 'supplierName', 'technicianNotes', 'actionsHistory_json', 'createdBy', 'createdAt'], $rows);\n    }\n\n    $sql .= \"SET FOREIGN_KEY_CHECKS = 1;\\n\";\n    $sql .= \"-- End of DokanPro Enterprise ERP Database Dump\\n\";\n    return $sql;\n}\n\n$action = isset($_GET['action']) ? $_GET['action'] : 'health';\n\nswitch ($action) {\n    case 'health':\n        $primarySnapshot = $storageDir . '/erp_data_snapshot.json';\n        $legacySnapshot = __DIR__ . '/erp_data_snapshot.json';\n        $backupsList = is_dir($backupsDir) ? @glob($backupsDir . '/*.json') : [];\n        $best = load_best_snapshot($pdo, $storageDir, $externalStorageDir, __DIR__);\n\n        $sqlCandidates = array_filter([\n            $storageDir . '/database.sql',\n            $externalStorageDir ? ($externalStorageDir . '/database.sql') : null,\n            __DIR__ . '/database.sql',\n        ]);\n        $activeSqlPath = null;\n        $bestSqlMtime = -1;\n        foreach ($sqlCandidates as $cand) {\n            if ($cand && file_exists($cand)) {\n                $mt = (int)@filemtime($cand);\n                if ($mt >= $bestSqlMtime) {\n                    $bestSqlMtime = $mt;\n                    $activeSqlPath = $cand;\n                }\n            }\n        }\n        $sqlWritable = is_writable($storageDir) || is_writable(__DIR__);\n\n        echo safe_json_encode([\n            'status' => 'online',\n            'app' => 'DokanPro Enterprise ERP API',\n            'version' => '5.2.0',\n            'developer' => 'Md. Tarikul Islam (Phone: 01312305225, Sherpur, Sadar, Sherpur)',\n            'db_connected' => $dbConnected,\n            'db_error' => $dbError,\n            'sql_file_connected' => ($activeSqlPath !== null || $sqlWritable),\n            'sql_file_exists' => ($activeSqlPath !== null),\n            'sql_file_size' => $activeSqlPath ? (int)@filesize($activeSqlPath) : 0,\n            'sql_file_updated_at' => ($activeSqlPath && $bestSqlMtime > 0) ? date('Y-m-d H:i:s', $bestSqlMtime) : null,\n            'storage_protected' => is_dir($storageDir) && is_writable($storageDir),\n            'external_backup_active' => $externalStorageDir !== null && is_dir($externalStorageDir),\n            'active_snapshot_source' => $best['source'],\n            'has_snapshot' => file_exists($primarySnapshot) || file_exists($legacySnapshot) || !empty($best['data']),\n            'last_updated_epoch' => (int)($best['data']['lastUpdatedEpoch'] ?? 0),\n            'record_count' => count_business_records($best['data']),\n            'backup_count' => is_array($backupsList) ? count($backupsList) : 0,\n            'server_time' => date('Y-m-d H:i:s')\n        ]);\n        break;\n\n    case 'sync_all':\n        if (($_SERVER['REQUEST_METHOD'] ?? 'GET') === 'POST') {\n            $rawInput = file_get_contents('php://input');\n            $input = json_decode($rawInput, true);\n            if (!$input || !is_array($input)) {\n                echo safe_json_encode(['success' => false, 'message' => 'Invalid JSON payload received']);\n                exit();\n            }\n            if (isset($input['data']) && is_array($input['data']) && !isset($input['products'])) {\n                $input = array_merge($input['data'], $input);\n            }\n\n            // Multi-device smart union merge function with deletion support\n            $mergeEntities = function($existingList, $incomingList, $deletedIds = []) {\n                if (!is_array($existingList) && !is_array($incomingList)) return [];\n                $delSet = array_flip(array_map('strval', is_array($deletedIds) ? $deletedIds : []));\n                if (!is_array($existingList)) {\n                    return array_values(array_filter(is_array($incomingList) ? $incomingList : [], function($i) use ($delSet) {\n                        return is_array($i) && !isset($delSet[(string)($i['id'] ?? '')]);\n                    }));\n                }\n                if (!is_array($incomingList) || empty($incomingList)) {\n                    return array_values(array_filter($existingList, function($i) use ($delSet) {\n                        return is_array($i) && !isset($delSet[(string)($i['id'] ?? '')]);\n                    }));\n                }\n\n                $map = [];\n                foreach ($existingList as $item) {\n                    if (is_array($item) && isset($item['id'])) {\n                        $id = (string)$item['id'];\n                        if (!isset($delSet[$id])) {\n                            $map[$id] = $item;\n                        }\n                    }\n                }\n                foreach ($incomingList as $item) {\n                    if (is_array($item) && isset($item['id'])) {\n                        $id = (string)$item['id'];\n                        if (!isset($delSet[$id])) {\n                            $map[$id] = isset($map[$id]) ? array_merge($map[$id], $item) : $item;\n                        }\n                    }\n                }\n                return array_values($map);\n            };\n\n            $changedKeysRaw = $input['changedKeys'] ?? ($input['data']['changedKeys'] ?? null);\n            $changedSet = null;\n\n            unset($input['sourceClientId'], $input['changedKeys'], $input['baseServerEpoch']);\n            if (isset($input['data']) && is_array($input['data'])) {\n                unset($input['data']['sourceClientId'], $input['data']['changedKeys'], $input['data']['baseServerEpoch']);\n            }\n\n            $isResetWipe = !empty($input['is_reset_wipe']) || !empty($input['data']['is_reset_wipe']) || !empty($_GET['is_reset_wipe']);\n\n            $bestLoaded = load_best_snapshot($pdo, $storageDir, $externalStorageDir, __DIR__);\n            $existing = (!$isResetWipe && is_array($bestLoaded['data'])) ? $bestLoaded['data'] : [];\n\n            if (!$isResetWipe && !empty($existing) && is_array($changedKeysRaw) && count($changedKeysRaw) > 0) {\n                $changedSet = array_flip(array_map('strval', $changedKeysRaw));\n            }\n\n            if ($isResetWipe) {\n                if (!empty($bestLoaded['data']) && is_dir($backupsDir)) {\n                    @file_put_contents(\n                        $backupsDir . '/pre_wipe_' . date('Y-m-d_His') . '.json',\n                        safe_json_encode($bestLoaded['data'], true)\n                    );\n                }\n\n                $input['is_reset_wipe'] = false;\n                if (isset($input['data']) && is_array($input['data'])) {\n                    $input['data']['is_reset_wipe'] = false;\n                }\n                $input['products'] = is_array($input['products'] ?? null) ? $input['products'] : [];\n                $input['saleInvoices'] = is_array($input['saleInvoices'] ?? null) ? $input['saleInvoices'] : [];\n                $input['purchaseInvoices'] = is_array($input['purchaseInvoices'] ?? null) ? $input['purchaseInvoices'] : [];\n                $input['parties'] = is_array($input['parties'] ?? null) ? $input['parties'] : [];\n                $input['salesOrders'] = is_array($input['salesOrders'] ?? null) ? $input['salesOrders'] : [];\n                $input['deletedProductIds'] = [];\n                $input['deletedSaleInvoices'] = [];\n                $input['deletedPurchaseInvoices'] = [];\n                $input['deletedEntityIds'] = [];\n                $input['lastUpdatedEpoch'] = max(now_epoch_ms(), isset($input['lastUpdatedEpoch']) ? (int)$input['lastUpdatedEpoch'] : 0);\n            } else {\n                $existingSettings = isset($existing['companySettings']) && is_array($existing['companySettings']) ? $existing['companySettings'] : [];\n                $incomingSettings = (!$changedSet || isset($changedSet['companySettings']))\n                    ? (isset($input['companySettings']) && is_array($input['companySettings']) ? $input['companySettings'] : [])\n                    : [];\n                $mergedSettings = array_merge($existingSettings, $incomingSettings);\n                if (!empty($incomingSettings['companyName']) && empty($mergedSettings['name'])) {\n                    $mergedSettings['name'] = $incomingSettings['companyName'];\n                }\n                foreach (['name', 'phone', 'address', 'email', 'logoUrl'] as $reqField) {\n                    if (empty($mergedSettings[$reqField]) && !empty($existingSettings[$reqField])) {\n                        $mergedSettings[$reqField] = $existingSettings[$reqField];\n                    }\n                }\n\n                $existingTombstones = isset($existing['deletedEntityIds']) && is_array($existing['deletedEntityIds']) ? $existing['deletedEntityIds'] : [];\n                $incomingTombstones = isset($input['deletedEntityIds']) && is_array($input['deletedEntityIds']) ? $input['deletedEntityIds'] : [];\n                $mergedTombstones = [];\n                $allTombKeys = array_unique(array_merge(array_keys($existingTombstones), array_keys($incomingTombstones)));\n                foreach ($allTombKeys as $tk) {\n                    $exList = isset($existingTombstones[$tk]) && is_array($existingTombstones[$tk]) ? array_map('strval', $existingTombstones[$tk]) : [];\n                    $inList = isset($incomingTombstones[$tk]) && is_array($incomingTombstones[$tk]) ? array_map('strval', $incomingTombstones[$tk]) : [];\n                    $combined = array_values(array_unique(array_filter(array_merge($exList, $inList))));\n                    if (!empty($combined)) {\n                        $mergedTombstones[$tk] = $combined;\n                    }\n                }\n                $input['deletedEntityIds'] = $mergedTombstones;\n\n                $deletedSaleIds = array_values(array_unique(array_filter(array_merge(\n                    $mergedTombstones['saleInvoices'] ?? [],\n                    isset($existing['deletedSaleInvoices']) && is_array($existing['deletedSaleInvoices']) ? array_column($existing['deletedSaleInvoices'], 'originalInvoiceId') : [],\n                    isset($existing['deletedSaleInvoices']) && is_array($existing['deletedSaleInvoices']) ? array_column($existing['deletedSaleInvoices'], 'id') : [],\n                    isset($input['deletedSaleInvoices']) && is_array($input['deletedSaleInvoices']) ? array_column($input['deletedSaleInvoices'], 'originalInvoiceId') : [],\n                    isset($input['deletedSaleInvoices']) && is_array($input['deletedSaleInvoices']) ? array_column($input['deletedSaleInvoices'], 'id') : []\n                ))));\n\n                $deletedPurchaseIds = array_values(array_unique(array_filter(array_merge(\n                    $mergedTombstones['purchaseInvoices'] ?? [],\n                    isset($existing['deletedPurchaseInvoices']) && is_array($existing['deletedPurchaseInvoices']) ? array_column($existing['deletedPurchaseInvoices'], 'originalPurchaseId') : [],\n                    isset($existing['deletedPurchaseInvoices']) && is_array($existing['deletedPurchaseInvoices']) ? array_column($existing['deletedPurchaseInvoices'], 'id') : [],\n                    isset($input['deletedPurchaseInvoices']) && is_array($input['deletedPurchaseInvoices']) ? array_column($input['deletedPurchaseInvoices'], 'originalPurchaseId') : [],\n                    isset($input['deletedPurchaseInvoices']) && is_array($input['deletedPurchaseInvoices']) ? array_column($input['deletedPurchaseInvoices'], 'id') : []\n                ))));\n\n                $deletedProductIds = array_values(array_unique(array_filter(array_merge(\n                    $mergedTombstones['products'] ?? [],\n                    isset($existing['deletedProductIds']) && is_array($existing['deletedProductIds']) ? $existing['deletedProductIds'] : [],\n                    isset($input['deletedProductIds']) && is_array($input['deletedProductIds']) ? $input['deletedProductIds'] : []\n                ))));\n\n                $collectionsToMerge = [\n                    'categories', 'parties', 'wallets',\n                    'deletedSaleInvoices', 'saleReturns', 'deletedPurchaseInvoices',\n                    'purchaseReturns', 'purchaseOrders', 'quotations', 'salesOrders', 'expiredReturnLogs',\n                    'installmentSchemes', 'employees', 'employeeAttendances', 'advanceSalaries', 'payrollHistory',\n                    'expenseCategories', 'expenseVouchers', 'dayBookEntries', 'cashAdjustments',\n                    'activityLogs', 'users', 'warrantyPolicies', 'warrantyRecords',\n                    'warrantyClaims', 'smsLogs', 'diseaseMaster', 'diseaseCategories'\n                ];\n\n                $input['products'] = $mergeEntities(\n                    isset($existing['products']) ? $existing['products'] : [],\n                    (!$changedSet || isset($changedSet['products'])) ? (isset($input['products']) ? $input['products'] : []) : [],\n                    $deletedProductIds\n                );\n                $input['deletedProductIds'] = $deletedProductIds;\n\n                $input['saleInvoices'] = $mergeEntities(\n                    isset($existing['saleInvoices']) ? $existing['saleInvoices'] : [],\n                    (!$changedSet || isset($changedSet['saleInvoices'])) ? (isset($input['saleInvoices']) ? $input['saleInvoices'] : []) : [],\n                    $deletedSaleIds\n                );\n\n                $input['purchaseInvoices'] = $mergeEntities(\n                    isset($existing['purchaseInvoices']) ? $existing['purchaseInvoices'] : [],\n                    (!$changedSet || isset($changedSet['purchaseInvoices'])) ? (isset($input['purchaseInvoices']) ? $input['purchaseInvoices'] : []) : [],\n                    $deletedPurchaseIds\n                );\n\n                foreach ($collectionsToMerge as $key) {\n                    $existCol = isset($existing[$key]) ? $existing[$key] : [];\n                    $inCol = (!$changedSet || isset($changedSet[$key])) ? (isset($input[$key]) ? $input[$key] : []) : [];\n                    $tombForKey = $mergedTombstones[$key] ?? [];\n                    $input[$key] = $mergeEntities($existCol, $inCol, $tombForKey);\n                }\n\n                $input['smsConfig'] = (!$changedSet || isset($changedSet['smsConfig']))\n                    ? array_merge(\n                        isset($existing['smsConfig']) && is_array($existing['smsConfig']) ? $existing['smsConfig'] : [],\n                        isset($input['smsConfig']) && is_array($input['smsConfig']) ? $input['smsConfig'] : []\n                    )\n                    : (isset($existing['smsConfig']) && is_array($existing['smsConfig']) ? $existing['smsConfig'] : []);\n\n                if ($changedSet) {\n                    if (!isset($changedSet['language']) && isset($existing['language'])) {\n                        $input['language'] = $existing['language'];\n                    }\n                    if (!isset($changedSet['theme']) && isset($existing['theme'])) {\n                        $input['theme'] = $existing['theme'];\n                    }\n                }\n\n                $input['companySettings'] = $mergedSettings;\n                $existingEpoch = isset($existing['lastUpdatedEpoch']) ? (int)$existing['lastUpdatedEpoch'] : 0;\n                $input['lastUpdatedEpoch'] = max(\n                    now_epoch_ms(),\n                    isset($input['lastUpdatedEpoch']) ? (int)$input['lastUpdatedEpoch'] : 0,\n                    $existingEpoch + 1\n                );\n            }\n\n            // 1. Save merged state snapshot across all persistent locations & MySQL erp_state_store\n            $epoch = (int)($input['lastUpdatedEpoch'] ?? now_epoch_ms());\n            $jsonStr = safe_json_encode($input, true);\n            save_snapshot_everywhere($pdo, $jsonStr, $storageDir, $backupsDir, $externalStorageDir, __DIR__, $epoch, $isResetWipe);\n\n            // 2. Generate complete 34-table MySQL database.sql & write everywhere\n            $sqlContent = generate_full_sql_dump_php($input);\n            $sqlFileWritten = write_database_sql_everywhere($sqlContent, $storageDir, $externalStorageDir, __DIR__);\n\n            // 3. Persist all relational tables cleanly into MySQL statement-by-statement\n            $sqlExec = execute_sql_dump_on_pdo($pdo, $sqlContent);\n            $dbSynced = $sqlExec['synced'];\n            if (!$dbSynced && !empty($sqlExec['error'])) {\n                $dbError = $sqlExec['error'];\n            }\n\n            echo safe_json_encode([\n                'success' => true,\n                'message' => 'All ERP data synced, protected snapshot saved, and MySQL/database.sql updated successfully.',\n                'db_synced' => $dbSynced,\n                'sql_file_synced' => $sqlFileWritten,\n                'db_error' => $dbError,\n                'sql_statements_executed' => $sqlExec['executed'],\n                'sql_statements_failed' => $sqlExec['failed'],\n                'storage_protected' => true,\n                'lastUpdatedEpoch' => $input['lastUpdatedEpoch'],\n                'updated_at' => date('Y-m-d H:i:s'),\n                'data' => $input\n            ]);\n        } else {\n            // GET: Return best authoritative snapshot across MySQL + erp_storage + off-webroot + legacy\n            $best = load_best_snapshot($pdo, $storageDir, $externalStorageDir, __DIR__);\n            $resolved = $best['data'];\n\n            if (!empty($resolved)) {\n                $primarySnapshot = $storageDir . '/erp_data_snapshot.json';\n                if (!file_exists($primarySnapshot) || $best['source'] === 'mysql_state_store' || $best['source'] === 'external_storage') {\n                    $healedJson = safe_json_encode($resolved, true);\n                    @file_put_contents($primarySnapshot, $healedJson, LOCK_EX);\n                }\n\n                $responsePayload = array_merge($resolved, [\n                    'success' => true,\n                    'data' => $resolved,\n                    'source' => $best['source'],\n                    'lastUpdatedEpoch' => (int)($resolved['lastUpdatedEpoch'] ?? now_epoch_ms()),\n                    'updated_at' => date('Y-m-d H:i:s'),\n                ]);\n                echo safe_json_encode($responsePayload);\n            } else {\n                echo safe_json_encode(['success' => true, 'data' => null, 'empty' => true]);\n            }\n        }\n        break;\n\n    case 'sync_activity':\n        if (($_SERVER['REQUEST_METHOD'] ?? 'GET') !== 'POST') {\n            http_response_code(405);\n            echo safe_json_encode(['success' => false, 'message' => 'Method not allowed']);\n            break;\n        }\n        $rawInput = file_get_contents('php://input');\n        $body = json_decode($rawInput, true);\n        $log = is_array($body['activityLog'] ?? null) ? $body['activityLog'] : null;\n        if (!$log || empty($log['id']) || empty($log['actionType'])) {\n            http_response_code(400);\n            echo safe_json_encode(['success' => false, 'message' => 'Invalid activityLog payload']);\n            break;\n        }\n        $best = load_best_snapshot($pdo, $storageDir, $externalStorageDir, __DIR__);\n        $state = is_array($best['data'] ?? null) ? $best['data'] : [];\n        $existingLogs = is_array($state['activityLogs'] ?? null) ? $state['activityLogs'] : [];\n        $logId = (string)$log['id'];\n        $filteredLogs = array_values(array_filter($existingLogs, function($item) use ($logId) {\n            return is_array($item) && (string)($item['id'] ?? '') !== $logId;\n        }));\n        array_unshift($filteredLogs, $log);\n        $state['activityLogs'] = array_slice($filteredLogs, 0, 1000);\n        $prevEpoch = (int)($state['lastUpdatedEpoch'] ?? 0);\n        $state['lastUpdatedEpoch'] = max(now_epoch_ms(), $prevEpoch + 1);\n\n        $jsonStr = safe_json_encode($state, true);\n        save_snapshot_everywhere($pdo, $jsonStr, $storageDir, $backupsDir, $externalStorageDir, __DIR__, (int)$state['lastUpdatedEpoch'], false);\n\n        // Keep database.sql and MySQL activity_logs in sync\n        $sqlContent = generate_full_sql_dump_php($state);\n        write_database_sql_everywhere($sqlContent, $storageDir, $externalStorageDir, __DIR__);\n\n        $dbSynced = false;\n        if ($pdo) {\n            try {\n                $pdo->exec(\"CREATE TABLE IF NOT EXISTS `activity_logs` (\n                    `id` varchar(100) NOT NULL PRIMARY KEY,\n                    `timestamp` varchar(50) NOT NULL,\n                    `userId` varchar(100) DEFAULT NULL,\n                    `userName` varchar(150) DEFAULT NULL,\n                    `role` varchar(50) DEFAULT NULL,\n                    `action` varchar(100) NOT NULL,\n                    `module` varchar(100) NOT NULL,\n                    `details` text DEFAULT NULL,\n                    `ipAddress` varchar(50) DEFAULT NULL,\n                    `metadata_json` longtext DEFAULT NULL,\n                    `created_at` timestamp DEFAULT CURRENT_TIMESTAMP\n                ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci\");\n                $metaJson = safe_json_encode([\n                    'targetId' => $log['targetId'] ?? null,\n                    'targetName' => $log['targetName'] ?? null,\n                    'severity' => $log['severity'] ?? null,\n                    'location' => $log['location'] ?? null,\n                    'device' => $log['device'] ?? null,\n                ], false);\n                $stmt = $pdo->prepare(\n                    \"INSERT INTO `activity_logs` (`id`, `timestamp`, `userId`, `userName`, `role`, `action`, `module`, `details`, `ipAddress`, `metadata_json`)\n                     VALUES (:id, :ts, :uid, :uname, :role, :act, :mod, :det, :ip, :meta)\n                     ON DUPLICATE KEY UPDATE `timestamp`=VALUES(`timestamp`), `details`=VALUES(`details`), `metadata_json`=VALUES(`metadata_json`)\"\n                );\n                $stmt->execute([\n                    ':id' => (string)$log['id'],\n                    ':ts' => (string)($log['timestamp'] ?? ''),\n                    ':uid' => (string)($log['userId'] ?? ''),\n                    ':uname' => (string)($log['userName'] ?? ''),\n                    ':role' => (string)($log['role'] ?? ''),\n                    ':act' => (string)($log['actionType'] ?? ''),\n                    ':mod' => (string)($log['title'] ?? ''),\n                    ':det' => (string)($log['description'] ?? ''),\n                    ':ip' => (string)($log['ip'] ?? '127.0.0.1'),\n                    ':meta' => $metaJson,\n                ]);\n                $dbSynced = true;\n            } catch (Exception $e) {\n                $dbError = $e->getMessage();\n            }\n        }\n\n        echo safe_json_encode(array_merge($state, [\n            'success' => true,\n            'db_synced' => $dbSynced,\n            'data' => $state,\n            'lastUpdatedEpoch' => (int)$state['lastUpdatedEpoch'],\n            'updated_at' => date('Y-m-d H:i:s'),\n        ]));\n        break;\n\n    case 'download_sql':\n        // Always ensure database.sql reflects the latest authoritative snapshot\n        $best = load_best_snapshot($pdo, $storageDir, $externalStorageDir, __DIR__);\n        $sqlPath = null;\n\n        if (!empty($best['data'])) {\n            $freshSql = generate_full_sql_dump_php($best['data']);\n            write_database_sql_everywhere($freshSql, $storageDir, $externalStorageDir, __DIR__);\n            header('Content-Type: application/sql; charset=utf-8');\n            header('Content-Disposition: attachment; filename=\"dokanpro_database.sql\"');\n            echo $freshSql;\n            exit();\n        }\n\n        $sqlCandidates = [\n            $storageDir . '/database.sql',\n            $externalStorageDir ? ($externalStorageDir . '/database.sql') : null,\n            __DIR__ . '/database.sql',\n        ];\n        $bestMtime = -1;\n        foreach ($sqlCandidates as $cand) {\n            if ($cand && file_exists($cand)) {\n                $mt = @filemtime($cand);\n                if ($mt >= $bestMtime) {\n                    $bestMtime = $mt;\n                    $sqlPath = $cand;\n                }\n            }\n        }\n        if ($sqlPath && file_exists($sqlPath)) {\n            header('Content-Type: application/sql; charset=utf-8');\n            header('Content-Disposition: attachment; filename=\"dokanpro_database.sql\"');\n            readfile($sqlPath);\n            exit();\n        } else {\n            echo safe_json_encode(['success' => false, 'message' => 'database.sql not found on server']);\n        }\n        break;\n\n    case 'archive_admin_deleted':\n        if (($_SERVER['REQUEST_METHOD'] ?? 'GET') !== 'POST') {\n            http_response_code(405);\n            echo safe_json_encode(['success' => false, 'message' => 'Method not allowed']);\n            break;\n        }\n        $rawInput = file_get_contents('php://input');\n        $input = json_decode($rawInput, true);\n        $incomingRaw = [];\n        if (isset($input['records']) && is_array($input['records'])) {\n            $incomingRaw = $input['records'];\n        } elseif (isset($input['record']) && is_array($input['record'])) {\n            $incomingRaw = [$input['record']];\n        }\n\n        $bestSnap = load_best_snapshot($pdo, $storageDir, $externalStorageDir, __DIR__);\n        $snapData = is_array($bestSnap['data'] ?? null) ? $bestSnap['data'] : [];\n        $knownAdmins = [];\n        if (isset($snapData['users']) && is_array($snapData['users'])) {\n            foreach ($snapData['users'] as $u) {\n                if (is_array($u) && strtoupper((string)($u['role'] ?? '')) === 'ADMIN') {\n                    $knownAdmins[] = $u;\n                }\n            }\n        }\n\n        $validRecords = [];\n        foreach ($incomingRaw as $rec) {\n            if (!is_array($rec)) continue;\n            if (empty($rec['archiveId']) || empty($rec['entityType']) || empty($rec['recordId'])) continue;\n            if (strtoupper((string)($rec['deletedByRole'] ?? '')) !== 'ADMIN') continue;\n            if (!empty($knownAdmins)) {\n                $recId = (string)($rec['deletedById'] ?? '');\n                $recUser = strtolower((string)($rec['deletedByUsername'] ?? ''));\n                $matched = false;\n                foreach ($knownAdmins as $adm) {\n                    if (($recId !== '' && (string)($adm['id'] ?? '') === $recId) ||\n                        ($recUser !== '' && strtolower((string)($adm['username'] ?? '')) === $recUser)) {\n                        $matched = true;\n                        break;\n                    }\n                }\n                if (!$matched) continue;\n            }\n            $validRecords[] = $rec;\n        }\n\n        if (empty($validRecords)) {\n            http_response_code(403);\n            echo safe_json_encode(['success' => false, 'message' => 'Admin authorization required for separate SQL archive']);\n            break;\n        }\n\n        $archivePaths = array_filter([\n            $storageDir . '/admin_deleted_archive.json',\n            $externalStorageDir ? ($externalStorageDir . '/admin_deleted_archive.json') : null,\n            __DIR__ . '/admin_deleted_archive.json',\n        ]);\n        $existingArchive = [];\n        foreach ($archivePaths as $ap) {\n            if (file_exists($ap) && is_readable($ap)) {\n                $decoded = @json_decode(@file_get_contents($ap), true);\n                if (is_array($decoded) && count($decoded) > count($existingArchive)) {\n                    $existingArchive = $decoded;\n                }\n            }\n        }\n\n        $byId = [];\n        foreach ($existingArchive as $item) {\n            if (is_array($item) && !empty($item['archiveId'])) {\n                $byId[(string)$item['archiveId']] = $item;\n            }\n        }\n        foreach ($validRecords as $item) {\n            $byId[(string)$item['archiveId']] = $item;\n        }\n        $mergedArchive = array_values($byId);\n\n        $archiveJsonStr = safe_json_encode($mergedArchive, true);\n        @file_put_contents($storageDir . '/admin_deleted_archive.json', $archiveJsonStr, LOCK_EX);\n        @chmod($storageDir . '/admin_deleted_archive.json', 0640);\n        if ($externalStorageDir) {\n            @file_put_contents($externalStorageDir . '/admin_deleted_archive.json', $archiveJsonStr, LOCK_EX);\n            @chmod($externalStorageDir . '/admin_deleted_archive.json', 0640);\n        }\n\n        $shopName = $validRecords[0]['shopName'] ?? ($snapData['companySettings']['name'] ?? 'DokanPro ERP');\n        $safeShopName = preg_replace('/[\\r\\n]+/', ' ', (string)$shopName);\n\n        $delSql = \"-- =========================================================================\\n\";\n        $delSql .= \"-- DokanPro Enterprise ERP - Separate Admin Deleted Records SQL Archive\\n\";\n        $delSql .= \"-- File         : admin_deleted_records.sql\\n\";\n        $delSql .= \"-- Generated At : \" . date('Y-m-d H:i:s') . \"\\n\";\n        $delSql .= \"-- Shop Name    : \" . $safeShopName . \"\\n\";\n        $delSql .= \"-- Total Saved  : \" . count($mergedArchive) . \" record(s)\\n\";\n        $delSql .= \"-- =========================================================================\\n\\n\";\n        $delSql .= \"SET FOREIGN_KEY_CHECKS = 0;\\nSET SQL_MODE = \\\"NO_AUTO_VALUE_ON_ZERO\\\";\\nSTART TRANSACTION;\\nSET NAMES utf8mb4;\\n\\n\";\n        $delSql .= \"CREATE TABLE IF NOT EXISTS `admin_deleted_records` (\\n\";\n        $delSql .= \"  `archive_id` varchar(100) NOT NULL PRIMARY KEY,\\n\";\n        $delSql .= \"  `entity_type` varchar(80) NOT NULL,\\n\";\n        $delSql .= \"  `source_table` varchar(80) NOT NULL,\\n\";\n        $delSql .= \"  `record_id` varchar(120) NOT NULL,\\n\";\n        $delSql .= \"  `reference_no` varchar(150) DEFAULT NULL,\\n\";\n        $delSql .= \"  `title` varchar(255) DEFAULT NULL,\\n\";\n        $delSql .= \"  `amount` decimal(14,2) NOT NULL DEFAULT 0.00,\\n\";\n        $delSql .= \"  `deleted_at` varchar(80) NOT NULL,\\n\";\n        $delSql .= \"  `deleted_at_iso` varchar(80) NOT NULL,\\n\";\n        $delSql .= \"  `deleted_by_id` varchar(80) DEFAULT NULL,\\n\";\n        $delSql .= \"  `deleted_by_username` varchar(120) DEFAULT NULL,\\n\";\n        $delSql .= \"  `deleted_by_name` varchar(180) DEFAULT NULL,\\n\";\n        $delSql .= \"  `deleted_by_role` varchar(40) NOT NULL DEFAULT 'ADMIN',\\n\";\n        $delSql .= \"  `deletion_reason` text DEFAULT NULL,\\n\";\n        $delSql .= \"  `shop_name` varchar(255) DEFAULT NULL,\\n\";\n        $delSql .= \"  `record_snapshot_json` longtext NOT NULL,\\n\";\n        $delSql .= \"  `archived_timestamp` timestamp DEFAULT CURRENT_TIMESTAMP,\\n\";\n        $delSql .= \"  KEY `idx_admin_del_entity_type` (`entity_type`),\\n\";\n        $delSql .= \"  KEY `idx_admin_del_record_id` (`record_id`),\\n\";\n        $delSql .= \"  KEY `idx_admin_del_deleted_at` (`deleted_at_iso`)\\n\";\n        $delSql .= \") ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;\\n\\n\";\n\n        foreach ($mergedArchive as $r) {\n            $snapJson = safe_json_encode($r['recordSnapshot'] ?? [], false);\n            $delSql .= \"INSERT IGNORE INTO `admin_deleted_records` (`archive_id`, `entity_type`, `source_table`, `record_id`, `reference_no`, `title`, `amount`, `deleted_at`, `deleted_at_iso`, `deleted_by_id`, `deleted_by_username`, `deleted_by_name`, `deleted_by_role`, `deletion_reason`, `shop_name`, `record_snapshot_json`) VALUES (\" .\n                p_esc($r['archiveId'] ?? '') . \", \" .\n                p_esc($r['entityType'] ?? 'UNKNOWN') . \", \" .\n                p_esc($r['sourceTable'] ?? 'unknown') . \", \" .\n                p_esc($r['recordId'] ?? '') . \", \" .\n                p_esc($r['referenceNo'] ?? '') . \", \" .\n                p_esc($r['title'] ?? '') . \", \" .\n                p_num($r['amount'] ?? 0) . \", \" .\n                p_esc($r['deletedAt'] ?? '') . \", \" .\n                p_esc($r['deletedAtIso'] ?? date('c')) . \", \" .\n                p_esc($r['deletedById'] ?? '') . \", \" .\n                p_esc($r['deletedByUsername'] ?? 'admin') . \", \" .\n                p_esc($r['deletedByName'] ?? 'Admin') . \", \" .\n                \"'ADMIN', \" .\n                p_esc($r['deletionReason'] ?? '') . \", \" .\n                p_esc($r['shopName'] ?? $safeShopName) . \", \" .\n                p_esc($snapJson) . \");\\n\";\n        }\n        $delSql .= \"\\nSET FOREIGN_KEY_CHECKS = 1;\\nCOMMIT;\\n\";\n\n        @file_put_contents($storageDir . '/admin_deleted_records.sql', $delSql, LOCK_EX);\n        if ($externalStorageDir) {\n            @file_put_contents($externalStorageDir . '/admin_deleted_records.sql', $delSql, LOCK_EX);\n        }\n        @file_put_contents(__DIR__ . '/admin_deleted_records.sql', $delSql, LOCK_EX);\n\n        $dbArchived = false;\n        if ($pdo) {\n            try {\n                $pdo->exec(\"CREATE TABLE IF NOT EXISTS `admin_deleted_records` (\n                    `archive_id` varchar(100) NOT NULL PRIMARY KEY,\n                    `entity_type` varchar(80) NOT NULL,\n                    `source_table` varchar(80) NOT NULL,\n                    `record_id` varchar(120) NOT NULL,\n                    `reference_no` varchar(150) DEFAULT NULL,\n                    `title` varchar(255) DEFAULT NULL,\n                    `amount` decimal(14,2) NOT NULL DEFAULT 0.00,\n                    `deleted_at` varchar(80) NOT NULL,\n                    `deleted_at_iso` varchar(80) NOT NULL,\n                    `deleted_by_id` varchar(80) DEFAULT NULL,\n                    `deleted_by_username` varchar(120) DEFAULT NULL,\n                    `deleted_by_name` varchar(180) DEFAULT NULL,\n                    `deleted_by_role` varchar(40) NOT NULL DEFAULT 'ADMIN',\n                    `deletion_reason` text DEFAULT NULL,\n                    `shop_name` varchar(255) DEFAULT NULL,\n                    `record_snapshot_json` longtext NOT NULL,\n                    `archived_timestamp` timestamp DEFAULT CURRENT_TIMESTAMP\n                ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci\");\n\n                $insStmt = $pdo->prepare(\n                    \"INSERT IGNORE INTO `admin_deleted_records`\n                     (`archive_id`, `entity_type`, `source_table`, `record_id`, `reference_no`, `title`, `amount`, `deleted_at`, `deleted_at_iso`, `deleted_by_id`, `deleted_by_username`, `deleted_by_name`, `deleted_by_role`, `deletion_reason`, `shop_name`, `record_snapshot_json`)\n                     VALUES (:archive_id, :entity_type, :source_table, :record_id, :reference_no, :title, :amount, :deleted_at, :deleted_at_iso, :deleted_by_id, :deleted_by_username, :deleted_by_name, :deleted_by_role, :deletion_reason, :shop_name, :record_snapshot_json)\"\n                );\n                foreach ($validRecords as $r) {\n                    $insStmt->execute([\n                        ':archive_id' => (string)($r['archiveId'] ?? ''),\n                        ':entity_type' => (string)($r['entityType'] ?? 'UNKNOWN'),\n                        ':source_table' => (string)($r['sourceTable'] ?? 'unknown'),\n                        ':record_id' => (string)($r['recordId'] ?? ''),\n                        ':reference_no' => (string)($r['referenceNo'] ?? ''),\n                        ':title' => (string)($r['title'] ?? ''),\n                        ':amount' => (float)($r['amount'] ?? 0),\n                        ':deleted_at' => (string)($r['deletedAt'] ?? ''),\n                        ':deleted_at_iso' => (string)($r['deletedAtIso'] ?? date('c')),\n                        ':deleted_by_id' => (string)($r['deletedById'] ?? ''),\n                        ':deleted_by_username' => (string)($r['deletedByUsername'] ?? 'admin'),\n                        ':deleted_by_name' => (string)($r['deletedByName'] ?? 'Admin'),\n                        ':deleted_by_role' => 'ADMIN',\n                        ':deletion_reason' => (string)($r['deletionReason'] ?? ''),\n                        ':shop_name' => (string)($r['shopName'] ?? $safeShopName),\n                        ':record_snapshot_json' => safe_json_encode($r['recordSnapshot'] ?? [], false),\n                    ]);\n                }\n                $dbArchived = true;\n            } catch (Exception $e) {\n                $dbError = $e->getMessage();\n            }\n        }\n\n        echo safe_json_encode([\n            'success' => true,\n            'archivedCount' => count($mergedArchive),\n            'addedCount' => count($validRecords),\n            'db_archived' => $dbArchived,\n            'fileName' => 'admin_deleted_records.sql',\n            'updated_at' => date('Y-m-d H:i:s'),\n        ]);\n        break;\n\n    case 'get_admin_deleted_archive':\n        $adminRoleHeader = strtoupper((string)($_SERVER['HTTP_X_ADMIN_ROLE'] ?? ''));\n        if ($adminRoleHeader !== 'ADMIN') {\n            http_response_code(403);\n            echo safe_json_encode(['success' => false, 'message' => 'Admin authorization required']);\n            break;\n        }\n        $archivePaths = array_filter([\n            $storageDir . '/admin_deleted_archive.json',\n            $externalStorageDir ? ($externalStorageDir . '/admin_deleted_archive.json') : null,\n            __DIR__ . '/admin_deleted_archive.json',\n        ]);\n        $existingArchive = [];\n        foreach ($archivePaths as $ap) {\n            if (file_exists($ap) && is_readable($ap)) {\n                $decoded = @json_decode(@file_get_contents($ap), true);\n                if (is_array($decoded) && count($decoded) > count($existingArchive)) {\n                    $existingArchive = $decoded;\n                }\n            }\n        }\n        echo safe_json_encode([\n            'success' => true,\n            'records' => array_values($existingArchive),\n            'totalCount' => count($existingArchive),\n            'fileName' => 'admin_deleted_records.sql',\n        ]);\n        break;\n\n    case 'remove_admin_deleted_archive':\n        if (($_SERVER['REQUEST_METHOD'] ?? 'GET') !== 'POST') {\n            http_response_code(405);\n            echo safe_json_encode(['success' => false, 'message' => 'Method not allowed']);\n            break;\n        }\n        $adminRoleHeader = strtoupper((string)($_SERVER['HTTP_X_ADMIN_ROLE'] ?? ''));\n        if ($adminRoleHeader !== 'ADMIN') {\n            http_response_code(403);\n            echo safe_json_encode(['success' => false, 'message' => 'Admin authorization required']);\n            break;\n        }\n        $rawInput = file_get_contents('php://input');\n        $input = json_decode($rawInput, true) ?: [];\n        $idsToRemove = [];\n        if (isset($input['archiveIds']) && is_array($input['archiveIds'])) {\n            $idsToRemove = $input['archiveIds'];\n        } elseif (!empty($input['archiveId'])) {\n            $idsToRemove = [$input['archiveId']];\n        }\n        $removeMap = array_flip(array_map('strval', $idsToRemove));\n\n        $archiveJsonPath = $storageDir . '/admin_deleted_archive.json';\n        $existingArchive = file_exists($archiveJsonPath) ? (json_decode(@file_get_contents($archiveJsonPath), true) ?: []) : [];\n        $remainingArchive = array_values(array_filter($existingArchive, function($r) use ($removeMap) {\n            return is_array($r) && !isset($removeMap[(string)($r['archiveId'] ?? '')]);\n        }));\n\n        $archiveJsonStr = safe_json_encode($remainingArchive, true);\n        @file_put_contents($archiveJsonPath, $archiveJsonStr, LOCK_EX);\n        if ($externalStorageDir) {\n            @file_put_contents($externalStorageDir . '/admin_deleted_archive.json', $archiveJsonStr, LOCK_EX);\n        }\n\n        if ($pdo && !empty($idsToRemove)) {\n            try {\n                $delStmt = $pdo->prepare(\"DELETE FROM `admin_deleted_records` WHERE `archive_id` = :aid\");\n                foreach ($idsToRemove as $aid) {\n                    $delStmt->execute([':aid' => (string)$aid]);\n                }\n            } catch (Exception $e) {}\n        }\n\n        $sql = \"-- DokanPro ERP Separate Admin Deleted Records SQL Archive\\nSET NAMES utf8mb4;\\n\";\n        $sql .= \"CREATE TABLE IF NOT EXISTS `admin_deleted_records` (`archive_id` varchar(100) NOT NULL PRIMARY KEY, `entity_type` varchar(80) NOT NULL, `source_table` varchar(80) NOT NULL, `record_id` varchar(120) NOT NULL, `reference_no` varchar(150) DEFAULT NULL, `title` varchar(255) DEFAULT NULL, `amount` decimal(14,2) NOT NULL DEFAULT 0.00, `deleted_at` varchar(80) NOT NULL, `deleted_at_iso` varchar(80) NOT NULL, `deleted_by_id` varchar(80) DEFAULT NULL, `deleted_by_username` varchar(120) DEFAULT NULL, `deleted_by_name` varchar(180) DEFAULT NULL, `deleted_by_role` varchar(40) NOT NULL DEFAULT 'ADMIN', `deletion_reason` text DEFAULT NULL, `shop_name` varchar(255) DEFAULT NULL, `record_snapshot_json` longtext NOT NULL, `archived_timestamp` timestamp DEFAULT CURRENT_TIMESTAMP) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;\\n\\n\";\n        foreach ($remainingArchive as $r) {\n            $snap = safe_json_encode($r['recordSnapshot'] ?? [], false);\n            $sql .= \"INSERT IGNORE INTO `admin_deleted_records` (`archive_id`, `entity_type`, `source_table`, `record_id`, `reference_no`, `title`, `amount`, `deleted_at`, `deleted_at_iso`, `deleted_by_id`, `deleted_by_username`, `deleted_by_name`, `deleted_by_role`, `deletion_reason`, `shop_name`, `record_snapshot_json`) VALUES (\" .\n                p_esc($r['archiveId'] ?? '') . \", \" .\n                p_esc($r['entityType'] ?? '') . \", \" .\n                p_esc($r['sourceTable'] ?? '') . \", \" .\n                p_esc($r['recordId'] ?? '') . \", \" .\n                p_esc($r['referenceNo'] ?? '') . \", \" .\n                p_esc($r['title'] ?? '') . \", \" .\n                p_num($r['amount'] ?? 0) . \", \" .\n                p_esc($r['deletedAt'] ?? '') . \", \" .\n                p_esc($r['deletedAtIso'] ?? '') . \", \" .\n                p_esc($r['deletedById'] ?? '') . \", \" .\n                p_esc($r['deletedByUsername'] ?? 'admin') . \", \" .\n                p_esc($r['deletedByName'] ?? 'Admin') . \", 'ADMIN', \" .\n                p_esc($r['deletionReason'] ?? '') . \", \" .\n                p_esc($r['shopName'] ?? '') . \", \" .\n                p_esc($snap) . \");\\n\";\n        }\n        @file_put_contents($storageDir . '/admin_deleted_records.sql', $sql, LOCK_EX);\n        if ($externalStorageDir) {\n            @file_put_contents($externalStorageDir . '/admin_deleted_records.sql', $sql, LOCK_EX);\n        }\n        @file_put_contents(__DIR__ . '/admin_deleted_records.sql', $sql, LOCK_EX);\n\n        echo safe_json_encode([\n            'success' => true,\n            'remainingCount' => count($remainingArchive),\n            'records' => $remainingArchive,\n            'fileName' => 'admin_deleted_records.sql',\n        ]);\n        break;\n\n    case 'download_admin_deleted_sql':\n        $adminRoleHeader = strtoupper((string)($_SERVER['HTTP_X_ADMIN_ROLE'] ?? ''));\n        if ($adminRoleHeader !== 'ADMIN') {\n            http_response_code(403);\n            header('Content-Type: text/plain; charset=utf-8');\n            echo \"-- Error: Admin authorization required to download admin_deleted_records.sql\\n\";\n            exit();\n        }\n        $delCandidates = [\n            $storageDir . '/admin_deleted_records.sql',\n            $externalStorageDir ? ($externalStorageDir . '/admin_deleted_records.sql') : null,\n            __DIR__ . '/admin_deleted_records.sql',\n        ];\n        $delSqlPath = null;\n        $bestMtime = -1;\n        foreach ($delCandidates as $cand) {\n            if ($cand && file_exists($cand)) {\n                $mt = @filemtime($cand);\n                if ($mt >= $bestMtime) {\n                    $bestMtime = $mt;\n                    $delSqlPath = $cand;\n                }\n            }\n        }\n        header('Content-Type: application/sql; charset=utf-8');\n        header('Content-Disposition: attachment; filename=\"admin_deleted_records.sql\"');\n        if ($delSqlPath && file_exists($delSqlPath)) {\n            readfile($delSqlPath);\n        } else {\n            echo \"-- DokanPro Enterprise ERP - Separate Admin Deleted Records SQL Archive\\n\";\n            echo \"-- Generated At: \" . date('Y-m-d H:i:s') . \"\\n\";\n            echo \"CREATE TABLE IF NOT EXISTS `admin_deleted_records` (`archive_id` varchar(100) NOT NULL PRIMARY KEY, `entity_type` varchar(80) NOT NULL, `source_table` varchar(80) NOT NULL, `record_id` varchar(120) NOT NULL, `reference_no` varchar(150) DEFAULT NULL, `title` varchar(255) DEFAULT NULL, `amount` decimal(14,2) NOT NULL DEFAULT 0.00, `deleted_at` varchar(80) NOT NULL, `deleted_at_iso` varchar(80) NOT NULL, `deleted_by_id` varchar(80) DEFAULT NULL, `deleted_by_username` varchar(120) DEFAULT NULL, `deleted_by_name` varchar(180) DEFAULT NULL, `deleted_by_role` varchar(40) NOT NULL DEFAULT 'ADMIN', `deletion_reason` text DEFAULT NULL, `shop_name` varchar(255) DEFAULT NULL, `record_snapshot_json` longtext NOT NULL, `archived_timestamp` timestamp DEFAULT CURRENT_TIMESTAMP) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;\\n\";\n            echo \"-- No Admin deleted records archived yet.\\n\";\n        }\n        exit();\n\n    case 'get_ip':\n        $ip = '';\n        if (function_exists('curl_init')) {\n            $ch = curl_init('https://api.ipify.org?format=json');\n            curl_setopt($ch, CURLOPT_RETURNTRANSFER, true);\n            curl_setopt($ch, CURLOPT_TIMEOUT, 3);\n            curl_setopt($ch, CURLOPT_SSL_VERIFYPEER, false);\n            $res = curl_exec($ch);\n            curl_close($ch);\n            if ($res) {\n                $data = json_decode($res, true);\n                $ip = $data['ip'] ?? '';\n            }\n        }\n        if (!$ip) {\n            $ip = $_SERVER['SERVER_ADDR'] ?? $_SERVER['LOCAL_ADDR'] ?? $_SERVER['REMOTE_ADDR'] ?? '127.0.0.1';\n        }\n        echo safe_json_encode([\n            'success' => true,\n            'ip' => $ip,\n            'serverIp' => $ip,\n            'clientIp' => $_SERVER['REMOTE_ADDR'] ?? '127.0.0.1'\n        ]);\n        break;\n\n    case 'send_sms':\n        if (($_SERVER['REQUEST_METHOD'] ?? 'GET') === 'POST') {\n            $rawInput = file_get_contents('php://input');\n            $input = json_decode($rawInput, true);\n            $targetUrl = $input['url'] ?? '';\n            $method = strtoupper($input['method'] ?? 'POST');\n            $format = $input['format'] ?? 'form';\n            $payload = $input['payload'] ?? [];\n            $headers = $input['headers'] ?? [];\n\n            if (!$targetUrl) {\n                echo safe_json_encode(['success' => false, 'message' => 'URL is required']);\n                exit();\n            }\n\n            $parsedTarget = @parse_url($targetUrl);\n            $scheme = strtolower($parsedTarget['scheme'] ?? '');\n            $host = strtolower($parsedTarget['host'] ?? '');\n            $isBlockedHost = !$host || $host === 'localhost' || $host === '127.0.0.1' || $host === '::1' ||\n                strpos($host, '169.254.') === 0 || strpos($host, '10.') === 0 || strpos($host, '192.168.') === 0 ||\n                $host === '0.0.0.0';\n            if (!in_array($scheme, ['http', 'https'], true) || $isBlockedHost) {\n                http_response_code(400);\n                echo safe_json_encode(['success' => false, 'message' => 'Invalid SMS gateway URL']);\n                exit();\n            }\n\n            if ($method === 'GET') {\n                $queryString = http_build_query($payload);\n                if ($queryString) {\n                    $targetUrl .= (strpos($targetUrl, '?') === false ? '?' : '&') . $queryString;\n                }\n            }\n\n            $ch = curl_init();\n            curl_setopt($ch, CURLOPT_URL, $targetUrl);\n            curl_setopt($ch, CURLOPT_RETURNTRANSFER, true);\n            curl_setopt($ch, CURLOPT_TIMEOUT, 15);\n            curl_setopt($ch, CURLOPT_SSL_VERIFYPEER, false);\n\n            $reqHeaders = ['User-Agent: DokanPro ERP SMS PHP Client'];\n            foreach ($headers as $k => $v) {\n                $reqHeaders[] = \"$k: $v\";\n            }\n\n            if ($method === 'POST') {\n                curl_setopt($ch, CURLOPT_POST, true);\n                if ($format === 'json') {\n                    $reqHeaders[] = 'Content-Type: application/json';\n                    curl_setopt($ch, CURLOPT_POSTFIELDS, safe_json_encode($payload, false));\n                } else {\n                    $reqHeaders[] = 'Content-Type: application/x-www-form-urlencoded';\n                    curl_setopt($ch, CURLOPT_POSTFIELDS, http_build_query($payload));\n                }\n            }\n\n            curl_setopt($ch, CURLOPT_HTTPHEADER, $reqHeaders);\n            $responseText = curl_exec($ch);\n            $httpCode = curl_getinfo($ch, CURLINFO_HTTP_CODE);\n            $curlError = curl_error($ch);\n            curl_close($ch);\n\n            if ($responseText === false) {\n                echo safe_json_encode([\n                    'success' => false,\n                    'error' => $curlError,\n                    'responseText' => 'PHP cURL Error: ' . $curlError\n                ]);\n                exit();\n            }\n\n            $lowerText = strtolower($responseText);\n            $isSuccess = ($httpCode >= 200 && $httpCode < 300);\n\n            if (\n                strpos($lowerText, 'invalid') !== false ||\n                strpos($lowerText, 'fail') !== false ||\n                strpos($lowerText, 'error') !== false ||\n                strpos($lowerText, 'missing') !== false ||\n                strpos($lowerText, 'denied') !== false ||\n                strpos($lowerText, 'not whitelisted') !== false\n            ) {\n                $isSuccess = false;\n            }\n\n            if (\n                strpos($lowerText, 'status\":\"sent\"') !== false ||\n                strpos($lowerText, 'status\":\"success\"') !== false ||\n                strpos($lowerText, '1900') !== false ||\n                strpos($lowerText, 'success') !== false\n            ) {\n                $isSuccess = true;\n            }\n\n            echo safe_json_encode([\n                'success' => $isSuccess,\n                'httpStatus' => $httpCode,\n                'responseText' => $responseText,\n                'targetUrl' => $targetUrl\n            ]);\n        }\n        break;\n\n    default:\n        http_response_code(404);\n        echo safe_json_encode(['success' => false, 'message' => 'Action not found']);\n        break;\n}\n";
}
