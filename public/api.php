<?php
/**
 * DokanPro Enterprise ERP - Universal PHP & MySQL REST API Connector
 * Developed By: Md. Tarikul Islam
 * Phone: 01312305225
 * Address: Sherpur, Sadar, Sherpur
 *
 * Deployment-Safe Persistent Architecture (v5.2):
 * - Separates DB credentials into persistent db_config.php (never overwritten by Git/cPanel updates)
 * - Stores live ERP snapshots in protected ./erp_storage/ AND off-webroot ../dokanpro_erp_data/ (if writable)
 * - Persists full lossless JSON state inside MySQL table `erp_state_store` AND syncs all 34 relational tables
 * - Generates complete database.sql across all 34 ERP tables on every sync & on-demand SQL download
 * - Works on: cPanel, Shared Hosting, XAMPP, WAMP, Laragon, VPS (PHP 7.4+, 8.0+)
 */

header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type, Authorization, X-Requested-With, x-client-id, x-admin-id, x-admin-username, x-admin-role, Cache-Control, Pragma');
header('Cache-Control: no-store, no-cache, must-revalidate, max-age=0');
header('Pragma: no-cache');
header('Expires: 0');
header('X-LiteSpeed-Cache-Control: no-cache');
header('Content-Type: application/json; charset=utf-8');

if (($_SERVER['REQUEST_METHOD'] ?? 'GET') === 'OPTIONS') {
    http_response_code(200);
    exit();
}

// -------------------------------------------------------------
// 1. Persistent Storage Directories (Safe across GitHub/cPanel updates)
// -------------------------------------------------------------
$storageDir = __DIR__ . '/erp_storage';
$backupsDir = $storageDir . '/backups';
$parentDir = dirname(__DIR__);
$externalStorageDir = ($parentDir && is_dir($parentDir) && is_writable($parentDir))
    ? ($parentDir . '/dokanpro_erp_data')
    : null;

function ensure_protected_storage_dir($dir) {
    if (!$dir) return false;
    if (!is_dir($dir)) {
        @mkdir($dir, 0755, true);
    }
    if (!is_dir($dir)) return false;

    $htaccess = $dir . '/.htaccess';
    if (!file_exists($htaccess)) {
        @file_put_contents($htaccess, "<IfModule mod_authz_core.c>\n  Require all denied\n</IfModule>\n<IfModule !mod_authz_core.c>\n  Deny from all\n</IfModule>\n");
    }
    $indexPhp = $dir . '/index.php';
    if (!file_exists($indexPhp)) {
        @file_put_contents($indexPhp, "<?php http_response_code(403); exit('Forbidden');\n");
    }
    return true;
}

ensure_protected_storage_dir($storageDir);
ensure_protected_storage_dir($backupsDir);
if ($externalStorageDir) {
    ensure_protected_storage_dir($externalStorageDir);
}

// -------------------------------------------------------------
// 2. Database Configuration (External db_config.php preferred so updates never overwrite credentials)
// -------------------------------------------------------------
$configCandidates = [];
if ($externalStorageDir) {
    $configCandidates[] = $externalStorageDir . '/db_config.php';
}
$configCandidates[] = $storageDir . '/db_config.php';
$configCandidates[] = __DIR__ . '/db_config.php';

foreach ($configCandidates as $cfgFile) {
    if (file_exists($cfgFile)) {
        @include_once $cfgFile;
        break;
    }
}

if (!defined('DB_HOST')) define('DB_HOST', 'localhost');
if (!defined('DB_USER')) define('DB_USER', 'renttop1_erp');
if (!defined('DB_PASS')) define('DB_PASS', 'renttop1_erp');
if (!defined('DB_NAME')) define('DB_NAME', 'renttop1_erp');

// Connect to MySQL
$pdo = null;
$dbConnected = false;
$dbError = null;

try {
    $pdo = new PDO("mysql:host=" . DB_HOST . ";dbname=" . DB_NAME . ";charset=utf8mb4", DB_USER, DB_PASS, [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        PDO::ATTR_EMULATE_PREPARES => true,
    ]);
    $dbConnected = true;

    // Ensure non-destructive persistent state table exists in MySQL
    $pdo->exec("CREATE TABLE IF NOT EXISTS `erp_state_store` (
        `store_key` varchar(64) NOT NULL PRIMARY KEY,
        `state_json` longtext NOT NULL,
        `last_updated_epoch` bigint(20) NOT NULL DEFAULT 0,
        `updated_at` timestamp DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci");
} catch (PDOException $e) {
    // If DB doesn't exist yet or credentials not set, file-based persistent storage still works seamlessly
    $dbConnected = false;
    $dbError = $e->getMessage();
}

// -------------------------------------------------------------
// 3. Helper Functions for JSON, Snapshot Scoring, Loading, Saving & SQL
// -------------------------------------------------------------
function now_epoch_ms() {
    return (int)round(microtime(true) * 1000);
}

function safe_json_encode($val, $pretty = false) {
    $flags = JSON_UNESCAPED_UNICODE;
    if ($pretty) {
        $flags |= JSON_PRETTY_PRINT;
    }
    if (defined('JSON_INVALID_UTF8_SUBSTITUTE')) {
        $flags |= JSON_INVALID_UTF8_SUBSTITUTE;
    }
    $encoded = @json_encode($val, $flags);
    if ($encoded === false) {
        return $pretty ? '{}' : '[]';
    }
    return $encoded;
}

function p_esc($val) {
    if ($val === null) return 'NULL';
    if (is_bool($val)) return $val ? '1' : '0';
    if ((is_int($val) || is_float($val)) && is_finite($val)) return (string)$val;
    if (is_array($val) || is_object($val)) {
        $val = safe_json_encode($val, false);
    }
    $s = (string)$val;
    $s = str_replace(
        ["\\", "'", "\0", "\n", "\r", "\t", "\x1a"],
        ["\\\\", "\\'", "\\0", "\\n", "\\r", "\\t", "\\Z"],
        $s
    );
    return "'" . $s . "'";
}

function p_num($val, $default = 0) {
    if ($val === null || $val === '') return (string)$default;
    if (is_numeric($val)) {
        $f = (float)$val;
        return is_finite($f) ? (string)$f : (string)$default;
    }
    return (string)$default;
}

function p_int($val, $default = 0) {
    if ($val === null || $val === '') return (string)(int)$default;
    return (string)(int)$val;
}

function p_nullable_int($val) {
    if ($val === null || $val === '') return 'NULL';
    return (string)(int)$val;
}

function dedupe_rows_by_id($rows, $prefix = 'row') {
    if (!is_array($rows)) return [];
    $map = [];
    $idx = 0;
    foreach ($rows as $row) {
        if (!is_array($row)) continue;
        $idx++;
        $id = isset($row['id']) && $row['id'] !== '' ? (string)$row['id'] : ($prefix . '-' . $idx);
        $row['id'] = $id;
        $map[$id] = $row;
    }
    return array_values($map);
}

function build_chunked_inserts_php($tableName, $columns, $rows, $chunkSize = 50) {
    if (empty($rows)) return '';
    $colList = '`' . implode('`, `', $columns) . '`';
    $header = "INSERT INTO `{$tableName}` ({$colList}) VALUES\n";
    $out = "-- Dumping data for table `{$tableName}` (" . count($rows) . " records)\n";
    $chunks = array_chunk($rows, $chunkSize);
    foreach ($chunks as $chunk) {
        $tuples = [];
        foreach ($chunk as $r) {
            $tuples[] = '  (' . implode(', ', $r) . ')';
        }
        $out .= $header . implode(",\n", $tuples) . ";\n\n";
    }
    return $out;
}

function count_business_records($state) {
    if (!is_array($state)) return 0;
    $data = (isset($state['data']) && is_array($state['data']) && !isset($state['products'])) ? $state['data'] : $state;
    $keys = [
        'products', 'saleInvoices', 'purchaseInvoices', 'parties', 'expenseVouchers',
        'salesOrders', 'dayBookEntries', 'cashAdjustments', 'installmentSchemes',
        'employees', 'employeeAttendances', 'advanceSalaries', 'payrollHistory',
        'categories', 'quotations', 'purchaseOrders', 'saleReturns', 'purchaseReturns'
    ];
    $count = 0;
    foreach ($keys as $k) {
        if (isset($data[$k]) && is_array($data[$k])) {
            $count += count($data[$k]);
        }
    }
    if (isset($data['wallets']) && is_array($data['wallets'])) {
        foreach ($data['wallets'] as $w) {
            if (is_array($w) && !empty($w['balance']) && (float)$w['balance'] != 0) {
                $count++;
            }
        }
    }
    return $count;
}

function normalize_state_payload($parsed) {
    if (!is_array($parsed)) return null;
    if (isset($parsed['data']) && is_array($parsed['data']) && !isset($parsed['products'])) {
        return $parsed['data'];
    }
    return $parsed;
}

function load_best_snapshot($pdo, $storageDir, $externalStorageDir, $rootDir) {
    $candidates = [];

    // Candidate A: MySQL persistent erp_state_store (survives full webroot wipe!)
    if ($pdo) {
        try {
            $stmt = $pdo->prepare("SELECT state_json, last_updated_epoch FROM `erp_state_store` WHERE `store_key` = 'main' LIMIT 1");
            $stmt->execute();
            $row = $stmt->fetch();
            if ($row && !empty($row['state_json'])) {
                $decoded = @json_decode($row['state_json'], true);
                $norm = normalize_state_payload($decoded);
                if (is_array($norm)) {
                    $candidates[] = [
                        'source' => 'mysql_state_store',
                        'data' => $norm,
                        'epoch' => max((int)($norm['lastUpdatedEpoch'] ?? 0), (int)($row['last_updated_epoch'] ?? 0)),
                        'records' => count_business_records($norm),
                    ];
                }
            }
        } catch (Exception $e) {
            // Ignore read error
        }
    }

    // Candidate B: Off-webroot persistent storage
    $fileSources = [];
    if ($externalStorageDir) {
        $fileSources['external_storage'] = $externalStorageDir . '/erp_data_snapshot.json';
    }
    // Candidate C: Protected ./erp_storage/
    $fileSources['erp_storage'] = $storageDir . '/erp_data_snapshot.json';
    // Candidate D: Legacy root ./erp_data_snapshot.json
    $fileSources['legacy_root'] = $rootDir . '/erp_data_snapshot.json';
    $fileSources['legacy_local'] = $rootDir . '/erp_local_backup.json';

    foreach ($fileSources as $srcName => $filePath) {
        if ($filePath && file_exists($filePath) && is_readable($filePath)) {
            $raw = @file_get_contents($filePath);
            if ($raw) {
                $decoded = @json_decode($raw, true);
                $norm = normalize_state_payload($decoded);
                if (is_array($norm)) {
                    $candidates[] = [
                        'source' => $srcName,
                        'data' => $norm,
                        'epoch' => (int)($norm['lastUpdatedEpoch'] ?? 0),
                        'records' => count_business_records($norm),
                    ];
                }
            }
        }
    }

    if (empty($candidates)) {
        return ['source' => null, 'data' => []];
    }

    usort($candidates, function ($a, $b) {
        $aHasRecords = ($a['records'] > 0) ? 1 : 0;
        $bHasRecords = ($b['records'] > 0) ? 1 : 0;
        if ($aHasRecords !== $bHasRecords) {
            return $bHasRecords - $aHasRecords;
        }
        if ($a['epoch'] !== $b['epoch']) {
            return ($b['epoch'] > $a['epoch']) ? 1 : -1;
        }
        if ($a['records'] !== $b['records']) {
            return $b['records'] - $a['records'];
        }
        return 0;
    });

    return ['source' => $candidates[0]['source'], 'data' => $candidates[0]['data']];
}

function save_snapshot_everywhere($pdo, $jsonStr, $storageDir, $backupsDir, $externalStorageDir, $rootDir, $epoch, $isResetWipe = false) {
    // 0. Save into MySQL erp_state_store table
    if ($pdo) {
        try {
            $stmt = $pdo->prepare("INSERT INTO `erp_state_store` (`store_key`, `state_json`, `last_updated_epoch`) VALUES ('main', ?, ?) ON DUPLICATE KEY UPDATE `state_json` = VALUES(`state_json`), `last_updated_epoch` = VALUES(`last_updated_epoch`)");
            $stmt->execute([$jsonStr, (int)$epoch]);
        } catch (Exception $e) {
            // Ignore DB write exception if table locked
        }
    }

    // 1. Primary protected storage
    $primarySnapshot = $storageDir . '/erp_data_snapshot.json';
    @file_put_contents($primarySnapshot, $jsonStr, LOCK_EX);
    @chmod($primarySnapshot, 0640);

    // 2. Daily rolling backup (keeps last 30 days)
    if ($backupsDir && is_dir($backupsDir)) {
        if ($isResetWipe && file_exists($primarySnapshot)) {
            $preWipeFile = $backupsDir . '/pre_wipe_' . date('Y-m-d_His') . '.json';
            @copy($primarySnapshot, $preWipeFile);
        }
        $dailyFile = $backupsDir . '/snapshot_' . date('Y-m-d') . '.json';
        @file_put_contents($dailyFile, $jsonStr, LOCK_EX);
        $allBackups = @glob($backupsDir . '/snapshot_*.json');
        if (is_array($allBackups) && count($allBackups) > 30) {
            sort($allBackups);
            $toRemove = array_slice($allBackups, 0, count($allBackups) - 30);
            foreach ($toRemove as $oldFile) {
                @unlink($oldFile);
            }
        }
    }

    // 3. Off-webroot mirror
    if ($externalStorageDir) {
        $extSnapshot = $externalStorageDir . '/erp_data_snapshot.json';
        @file_put_contents($extSnapshot, $jsonStr, LOCK_EX);
        @chmod($extSnapshot, 0640);
    }

    // 4. Backward-compatible root snapshot mirror
    $legacySnapshot = $rootDir . '/erp_data_snapshot.json';
    @file_put_contents($legacySnapshot, $jsonStr, LOCK_EX);
}

function write_database_sql_everywhere($sqlContent, $storageDir, $externalStorageDir, $rootDir) {
    $written = false;
    if (@file_put_contents($storageDir . '/database.sql', $sqlContent, LOCK_EX) !== false) {
        $written = true;
    }
    if ($externalStorageDir) {
        if (@file_put_contents($externalStorageDir . '/database.sql', $sqlContent, LOCK_EX) !== false) {
            $written = true;
        }
    }
    if (@file_put_contents($rootDir . '/database.sql', $sqlContent, LOCK_EX) !== false) {
        $written = true;
    }
    return $written;
}

function split_sql_statements($sql) {
    $statements = [];
    $len = strlen($sql);
    $buf = '';
    $inSingleQuote = false;
    $inLineComment = false;
    $inBlockComment = false;

    for ($i = 0; $i < $len; $i++) {
        $ch = $sql[$i];
        $next = ($i + 1 < $len) ? $sql[$i + 1] : '';

        if ($inLineComment) {
            if ($ch === "\n") {
                $inLineComment = false;
            }
            continue;
        }

        if ($inBlockComment) {
            if ($ch === '*' && $next === '/') {
                $inBlockComment = false;
                $i++;
            }
            continue;
        }

        if ($inSingleQuote) {
            $buf .= $ch;
            if ($ch === '\\' && $i + 1 < $len) {
                $buf .= $sql[$i + 1];
                $i++;
                continue;
            }
            if ($ch === "'") {
                if ($next === "'") {
                    $buf .= "'";
                    $i++;
                    continue;
                }
                $inSingleQuote = false;
            }
            continue;
        }

        // Not in quote/comment
        if ($ch === '-' && $next === '-') {
            $inLineComment = true;
            $i++;
            continue;
        }
        if ($ch === '/' && $next === '*') {
            $inBlockComment = true;
            $i++;
            continue;
        }
        if ($ch === "'") {
            $inSingleQuote = true;
            $buf .= $ch;
            continue;
        }
        if ($ch === ';') {
            $trimmed = trim($buf);
            if ($trimmed !== '') {
                $statements[] = $trimmed;
            }
            $buf = '';
            continue;
        }
        $buf .= $ch;
    }

    $trimmed = trim($buf);
    if ($trimmed !== '') {
        $statements[] = $trimmed;
    }
    return $statements;
}

function execute_sql_dump_on_pdo($pdo, $sqlContent) {
    if (!$pdo) {
        return ['synced' => false, 'error' => 'PDO not connected', 'executed' => 0, 'failed' => 0];
    }
    $statements = split_sql_statements($sqlContent);
    $executed = 0;
    $failed = 0;
    $firstError = null;

    try {
        $pdo->exec("SET FOREIGN_KEY_CHECKS = 0");
        $pdo->exec("SET NAMES utf8mb4");
    } catch (Exception $e) {
        // Ignore session preamble errors
    }

    foreach ($statements as $stmt) {
        $upper = strtoupper(ltrim($stmt));
        if (
            strpos($upper, 'START TRANSACTION') === 0 ||
            strpos($upper, 'COMMIT') === 0 ||
            strpos($upper, 'SET AUTOCOMMIT') === 0 ||
            strpos($upper, 'SET TIME_ZONE') === 0
        ) {
            continue;
        }
        try {
            $pdo->exec($stmt);
            $executed++;
        } catch (Exception $e) {
            $failed++;
            if ($firstError === null) {
                $snippet = substr($stmt, 0, 120);
                $firstError = $e->getMessage() . ' | Near: ' . $snippet;
            }
        }
    }

    try {
        $pdo->exec("SET FOREIGN_KEY_CHECKS = 1");
    } catch (Exception $e) {
        // Ignore cleanup error
    }

    return [
        'synced' => ($failed === 0 && $executed > 0),
        'error' => $firstError,
        'executed' => $executed,
        'failed' => $failed,
    ];
}

// -------------------------------------------------------------
// 4. Full 34-Table MySQL Dump Generator
// -------------------------------------------------------------
function generate_full_sql_dump_php($input) {
    if (!is_array($input)) $input = [];

    $sql = "-- =========================================================================\n";
    $sql .= "-- DokanPro Enterprise ERP - Auto-Generated MySQL Database Dump\n";
    $sql .= "-- Last Updated : " . date('Y-m-d H:i:s') . "\n";
    $sql .= "-- Developer    : Md. Tarikul Islam (Phone: 01312305225, Sherpur)\n";
    $sql .= "-- Engine       : InnoDB | Charset: UTF8MB4 (Full Bengali & Unicode Support)\n";
    $sql .= "-- =========================================================================\n\n";
    $sql .= "SET FOREIGN_KEY_CHECKS = 0;\n";
    $sql .= "SET SQL_MODE = \"NO_AUTO_VALUE_ON_ZERO\";\n";
    $sql .= "SET NAMES utf8mb4;\n\n";

    // 1. Company Settings
    $sql .= "-- --------------------------------------------------------\n-- Table: company_settings\n-- --------------------------------------------------------\n";
    $sql .= "DROP TABLE IF EXISTS `company_settings`;\n";
    $sql .= "CREATE TABLE `company_settings` (\n";
    $sql .= "  `id` varchar(100) NOT NULL PRIMARY KEY,\n";
    $sql .= "  `name` varchar(255) NOT NULL,\n";
    $sql .= "  `nameBn` varchar(255) DEFAULT NULL,\n";
    $sql .= "  `slogan` varchar(255) DEFAULT NULL,\n";
    $sql .= "  `phone` varchar(50) DEFAULT NULL,\n";
    $sql .= "  `email` varchar(100) DEFAULT NULL,\n";
    $sql .= "  `website` varchar(150) DEFAULT NULL,\n";
    $sql .= "  `address` text DEFAULT NULL,\n";
    $sql .= "  `taxNumber` varchar(100) DEFAULT NULL,\n";
    $sql .= "  `currencySymbol` varchar(20) DEFAULT '৳',\n";
    $sql .= "  `currencyCode` varchar(20) DEFAULT 'BDT',\n";
    $sql .= "  `logoUrl` longtext DEFAULT NULL,\n";
    $sql .= "  `signatureUrl` longtext DEFAULT NULL,\n";
    $sql .= "  `invoiceFooter` text DEFAULT NULL,\n";
    $sql .= "  `defaultVatPercent` decimal(5,2) DEFAULT 0.00,\n";
    $sql .= "  `invoicePrintType` varchar(50) DEFAULT 'A4',\n";
    $sql .= "  `invoiceTemplate` varchar(50) DEFAULT 'MODERN_MINIMAL',\n";
    $sql .= "  `invoiceColorTheme` varchar(50) DEFAULT 'INDIGO_VIOLET',\n";
    $sql .= "  `invoiceCustomPrimaryColor` varchar(20) DEFAULT '#4F46E5',\n";
    $sql .= "  `invoiceCustomAccentColor` varchar(20) DEFAULT '#06B6D4',\n";
    $sql .= "  `dashboardColorTheme` varchar(50) DEFAULT 'INDIGO',\n";
    $sql .= "  `sidebarColorTheme` varchar(50) DEFAULT 'INDIGO',\n";
    $sql .= "  `sidebarCustomColor` varchar(20) DEFAULT '#4F46E5',\n";
    $sql .= "  `smsSenderId` varchar(100) DEFAULT NULL,\n";
    $sql .= "  `apiEndpoint` text DEFAULT NULL,\n";
    $sql .= "  `autoSyncEnabled` tinyint(1) DEFAULT 1,\n";
    $sql .= "  `autoSyncIntervalSeconds` int(11) DEFAULT 5,\n";
    $sql .= "  `productGenerics_json` longtext DEFAULT NULL,\n";
    $sql .= "  `productManufacturers_json` longtext DEFAULT NULL,\n";
    $sql .= "  `productUnits_json` longtext DEFAULT NULL,\n";
    $sql .= "  `updated_at` timestamp DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP\n";
    $sql .= ") ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;\n\n";

    if (isset($input['companySettings']) && is_array($input['companySettings'])) {
        $cs = $input['companySettings'];
        $sql .= "INSERT INTO `company_settings` (`id`, `name`, `nameBn`, `slogan`, `phone`, `email`, `website`, `address`, `taxNumber`, `currencySymbol`, `currencyCode`, `logoUrl`, `signatureUrl`, `invoiceFooter`, `defaultVatPercent`, `invoicePrintType`, `invoiceTemplate`, `invoiceColorTheme`, `invoiceCustomPrimaryColor`, `invoiceCustomAccentColor`, `dashboardColorTheme`, `sidebarColorTheme`, `sidebarCustomColor`, `smsSenderId`, `apiEndpoint`, `autoSyncEnabled`, `autoSyncIntervalSeconds`, `productGenerics_json`, `productManufacturers_json`, `productUnits_json`) VALUES (\n";
        $sql .= "  " . p_esc($cs['id'] ?? 'main_company') . ",\n";
        $sql .= "  " . p_esc($cs['name'] ?? ($cs['companyName'] ?? 'DokanPro ERP')) . ",\n";
        $sql .= "  " . p_esc($cs['nameBn'] ?? '') . ",\n";
        $sql .= "  " . p_esc($cs['slogan'] ?? '') . ",\n";
        $sql .= "  " . p_esc($cs['phone'] ?? '') . ",\n";
        $sql .= "  " . p_esc($cs['email'] ?? '') . ",\n";
        $sql .= "  " . p_esc($cs['website'] ?? '') . ",\n";
        $sql .= "  " . p_esc($cs['address'] ?? '') . ",\n";
        $sql .= "  " . p_esc($cs['taxNumber'] ?? '') . ",\n";
        $sql .= "  " . p_esc($cs['currencySymbol'] ?? '৳') . ",\n";
        $sql .= "  " . p_esc($cs['currencyCode'] ?? 'BDT') . ",\n";
        $sql .= "  " . p_esc($cs['logoUrl'] ?? '') . ",\n";
        $sql .= "  " . p_esc($cs['signatureUrl'] ?? '') . ",\n";
        $sql .= "  " . p_esc($cs['invoiceFooter'] ?? '') . ",\n";
        $sql .= "  " . p_num($cs['defaultVatPercent'] ?? 0) . ",\n";
        $sql .= "  " . p_esc($cs['invoicePrintType'] ?? 'A4') . ",\n";
        $sql .= "  " . p_esc($cs['invoiceTemplate'] ?? 'MODERN_MINIMAL') . ",\n";
        $sql .= "  " . p_esc($cs['invoiceColorTheme'] ?? 'INDIGO_VIOLET') . ",\n";
        $sql .= "  " . p_esc($cs['invoiceCustomPrimaryColor'] ?? '#4F46E5') . ",\n";
        $sql .= "  " . p_esc($cs['invoiceCustomAccentColor'] ?? '#06B6D4') . ",\n";
        $sql .= "  " . p_esc($cs['dashboardColorTheme'] ?? 'INDIGO') . ",\n";
        $sql .= "  " . p_esc($cs['sidebarColorTheme'] ?? 'INDIGO') . ",\n";
        $sql .= "  " . p_esc($cs['sidebarCustomColor'] ?? '#4F46E5') . ",\n";
        $sql .= "  " . p_esc($cs['smsSenderId'] ?? '') . ",\n";
        $sql .= "  " . p_esc($cs['apiEndpoint'] ?? '') . ",\n";
        $sql .= "  " . (($cs['autoSyncEnabled'] ?? true) ? '1' : '0') . ",\n";
        $sql .= "  " . p_int($cs['autoSyncIntervalSeconds'] ?? 5, 5) . ",\n";
        $sql .= "  " . p_esc($cs['productGenerics'] ?? []) . ",\n";
        $sql .= "  " . p_esc($cs['productManufacturers'] ?? []) . ",\n";
        $sql .= "  " . p_esc($cs['productUnits'] ?? ['Pcs', 'CTN', 'Kg', 'Ltr', 'Box', 'Pack', 'Dozen', 'Meter', 'Bag']) . "\n);\n\n";
    }

    // 2. Users
    $sql .= "-- --------------------------------------------------------\n-- Table: users\n-- --------------------------------------------------------\n";
    $sql .= "DROP TABLE IF EXISTS `users`;\n";
    $sql .= "CREATE TABLE `users` (\n";
    $sql .= "  `id` varchar(100) NOT NULL PRIMARY KEY,\n";
    $sql .= "  `username` varchar(100) NOT NULL,\n";
    $sql .= "  `password` varchar(255) NOT NULL,\n";
    $sql .= "  `fullName` varchar(150) NOT NULL,\n";
    $sql .= "  `role` varchar(50) NOT NULL DEFAULT 'CASHIER',\n";
    $sql .= "  `email` varchar(100) DEFAULT NULL,\n";
    $sql .= "  `phone` varchar(50) DEFAULT NULL,\n";
    $sql .= "  `isActive` tinyint(1) NOT NULL DEFAULT 1,\n";
    $sql .= "  `permissions_json` longtext DEFAULT NULL,\n";
    $sql .= "  `subPermissions_json` longtext DEFAULT NULL,\n";
    $sql .= "  `avatar` longtext DEFAULT NULL,\n";
    $sql .= "  `lastLogin` varchar(50) DEFAULT NULL,\n";
    $sql .= "  `lowStockEmailAlerts` tinyint(1) DEFAULT 0,\n";
    $sql .= "  `lowStockSmsAlerts` tinyint(1) DEFAULT 0,\n";
    $sql .= "  `created_at` timestamp DEFAULT CURRENT_TIMESTAMP,\n";
    $sql .= "  KEY `idx_users_username` (`username`)\n";
    $sql .= ") ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;\n\n";

    $users = dedupe_rows_by_id($input['users'] ?? [], 'usr');
    if (!empty($users)) {
        $rows = [];
        foreach ($users as $u) {
            $rows[] = [
                p_esc($u['id']),
                p_esc($u['username'] ?? ''),
                p_esc($u['password'] ?? ''),
                p_esc($u['fullName'] ?? ''),
                p_esc($u['role'] ?? 'CASHIER'),
                p_esc($u['email'] ?? ''),
                p_esc($u['phone'] ?? ''),
                !empty($u['isActive']) ? '1' : '0',
                p_esc($u['permissions'] ?? []),
                p_esc($u['subPermissions'] ?? []),
                p_esc($u['avatar'] ?? ''),
                p_esc($u['lastLogin'] ?? ''),
                !empty($u['lowStockEmailAlerts']) ? '1' : '0',
                !empty($u['lowStockSmsAlerts']) ? '1' : '0',
            ];
        }
        $sql .= build_chunked_inserts_php('users', ['id', 'username', 'password', 'fullName', 'role', 'email', 'phone', 'isActive', 'permissions_json', 'subPermissions_json', 'avatar', 'lastLogin', 'lowStockEmailAlerts', 'lowStockSmsAlerts'], $rows);
    }

    // 3. Categories
    $sql .= "-- --------------------------------------------------------\n-- Table: categories\n-- --------------------------------------------------------\n";
    $sql .= "DROP TABLE IF EXISTS `categories`;\n";
    $sql .= "CREATE TABLE `categories` (\n";
    $sql .= "  `id` varchar(100) NOT NULL PRIMARY KEY,\n";
    $sql .= "  `name` varchar(150) NOT NULL,\n";
    $sql .= "  `nameBn` varchar(150) DEFAULT NULL,\n";
    $sql .= "  `code` varchar(50) DEFAULT NULL,\n";
    $sql .= "  `description` text DEFAULT NULL,\n";
    $sql .= "  `icon` varchar(50) DEFAULT 'folder',\n";
    $sql .= "  `createdBy` varchar(100) DEFAULT NULL,\n";
    $sql .= "  `created_at` timestamp DEFAULT CURRENT_TIMESTAMP\n";
    $sql .= ") ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;\n\n";

    $categories = dedupe_rows_by_id($input['categories'] ?? [], 'cat');
    if (!empty($categories)) {
        $rows = [];
        foreach ($categories as $c) {
            $rows[] = [
                p_esc($c['id']),
                p_esc($c['name'] ?? ''),
                p_esc($c['nameBn'] ?? ''),
                p_esc($c['code'] ?? ''),
                p_esc($c['description'] ?? ''),
                p_esc($c['icon'] ?? 'folder'),
                p_esc($c['createdBy'] ?? 'Admin'),
            ];
        }
        $sql .= build_chunked_inserts_php('categories', ['id', 'name', 'nameBn', 'code', 'description', 'icon', 'createdBy'], $rows);
    }

    // 4. Products & Medicines
    $sql .= "-- --------------------------------------------------------\n-- Table: products\n-- --------------------------------------------------------\n";
    $sql .= "DROP TABLE IF EXISTS `products`;\n";
    $sql .= "CREATE TABLE `products` (\n";
    $sql .= "  `id` varchar(100) NOT NULL PRIMARY KEY,\n";
    $sql .= "  `sku` varchar(100) NOT NULL,\n";
    $sql .= "  `barcode` varchar(100) DEFAULT NULL,\n";
    $sql .= "  `name` varchar(255) NOT NULL,\n";
    $sql .= "  `nameBn` varchar(255) DEFAULT NULL,\n";
    $sql .= "  `medicine` varchar(255) DEFAULT NULL,\n";
    $sql .= "  `medicine_name` varchar(255) DEFAULT NULL,\n";
    $sql .= "  `categoryId` varchar(50) DEFAULT NULL,\n";
    $sql .= "  `categoryName` varchar(255) DEFAULT NULL,\n";
    $sql .= "  `purchasePrice` decimal(12,2) NOT NULL DEFAULT 0.00,\n";
    $sql .= "  `salesPrice` decimal(12,2) NOT NULL DEFAULT 0.00,\n";
    $sql .= "  `discount` decimal(12,2) NOT NULL DEFAULT 0.00,\n";
    $sql .= "  `discountType` varchar(50) DEFAULT 'flat',\n";
    $sql .= "  `expDate` varchar(50) DEFAULT NULL,\n";
    $sql .= "  `generic` varchar(255) DEFAULT NULL,\n";
    $sql .= "  `manufacturer` varchar(255) DEFAULT NULL,\n";
    $sql .= "  `dosageForm` varchar(100) DEFAULT NULL,\n";
    $sql .= "  `strength` varchar(100) DEFAULT NULL,\n";
    $sql .= "  `rackLocation` varchar(100) DEFAULT NULL,\n";
    $sql .= "  `stripSize` int(11) DEFAULT NULL,\n";
    $sql .= "  `diseases_json` longtext DEFAULT NULL,\n";
    $sql .= "  `dosageSchedule` varchar(255) DEFAULT NULL,\n";
    $sql .= "  `mealTiming` varchar(255) DEFAULT NULL,\n";
    $sql .= "  `duration` varchar(100) DEFAULT NULL,\n";
    $sql .= "  `instructions` text DEFAULT NULL,\n";
    $sql .= "  `precautions` text DEFAULT NULL,\n";
    $sql .= "  `reorderLevel` decimal(12,2) NOT NULL DEFAULT 5.00,\n";
    $sql .= "  `stock` decimal(12,2) NOT NULL DEFAULT 0.00,\n";
    $sql .= "  `unit` varchar(50) DEFAULT 'Pcs',\n";
    $sql .= "  `batchNumber` varchar(100) DEFAULT NULL,\n";
    $sql .= "  `batches_json` longtext DEFAULT NULL,\n";
    $sql .= "  `image` longtext DEFAULT NULL,\n";
    $sql .= "  `imageUrl` longtext DEFAULT NULL,\n";
    $sql .= "  `description` text DEFAULT NULL,\n";
    $sql .= "  `hasWarranty` tinyint(1) DEFAULT 0,\n";
    $sql .= "  `warrantyDuration` int(11) DEFAULT NULL,\n";
    $sql .= "  `warrantyUnit` varchar(50) DEFAULT NULL,\n";
    $sql .= "  `warrantyType` varchar(50) DEFAULT NULL,\n";
    $sql .= "  `warrantyTerms` text DEFAULT NULL,\n";
    $sql .= "  `requiresSerialNo` tinyint(1) DEFAULT 0,\n";
    $sql .= "  `createdBy` varchar(100) DEFAULT NULL,\n";
    $sql .= "  `created_at` varchar(100) DEFAULT NULL,\n";
    $sql .= "  KEY `idx_products_sku` (`sku`)\n";
    $sql .= ") ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;\n\n";

    $sql .= "-- --------------------------------------------------------\n-- Table: medicines\n-- --------------------------------------------------------\n";
    $sql .= "DROP TABLE IF EXISTS `medicines`;\n";
    $sql .= "CREATE TABLE `medicines` (\n";
    $sql .= "  `id` varchar(100) NOT NULL PRIMARY KEY,\n";
    $sql .= "  `medicine` varchar(255) NOT NULL,\n";
    $sql .= "  `medicine_name` varchar(255) NOT NULL,\n";
    $sql .= "  `sku` varchar(100) NOT NULL,\n";
    $sql .= "  `barcode` varchar(100) DEFAULT NULL,\n";
    $sql .= "  `generic` varchar(255) DEFAULT NULL,\n";
    $sql .= "  `brand` varchar(255) DEFAULT NULL,\n";
    $sql .= "  `manufacturer` varchar(255) DEFAULT NULL,\n";
    $sql .= "  `strength` varchar(100) DEFAULT NULL,\n";
    $sql .= "  `dosage_form` varchar(100) DEFAULT NULL,\n";
    $sql .= "  `category` varchar(255) DEFAULT NULL,\n";
    $sql .= "  `purchase_price` decimal(12,2) NOT NULL DEFAULT 0.00,\n";
    $sql .= "  `sales_price` decimal(12,2) NOT NULL DEFAULT 0.00,\n";
    $sql .= "  `stock` decimal(12,2) NOT NULL DEFAULT 0.00,\n";
    $sql .= "  `unit` varchar(50) DEFAULT 'Pcs',\n";
    $sql .= "  `exp_date` varchar(50) DEFAULT NULL,\n";
    $sql .= "  `batch_no` varchar(100) DEFAULT NULL,\n";
    $sql .= "  `rack_location` varchar(100) DEFAULT NULL,\n";
    $sql .= "  `created_at` varchar(100) DEFAULT NULL\n";
    $sql .= ") ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;\n\n";

    $products = dedupe_rows_by_id($input['products'] ?? [], 'prod');
    if (!empty($products)) {
        $prodRows = [];
        $medRows = [];
        foreach ($products as $p) {
            $medName = !empty($p['name']) ? $p['name'] : (!empty($p['medicine']) ? $p['medicine'] : 'Item');
            $imgVal = $p['image'] ?? ($p['imageUrl'] ?? '');
            $imgUrlVal = $p['imageUrl'] ?? ($p['image'] ?? '');
            $prodRows[] = [
                p_esc($p['id']),
                p_esc($p['sku'] ?? ''),
                p_esc($p['barcode'] ?? ($p['sku'] ?? '')),
                p_esc($medName),
                p_esc($p['nameBn'] ?? ''),
                p_esc($medName),
                p_esc($medName),
                p_esc($p['categoryId'] ?? ''),
                p_esc($p['categoryName'] ?? ''),
                p_num($p['purchasePrice'] ?? 0),
                p_num($p['salesPrice'] ?? 0),
                p_num($p['discount'] ?? 0),
                p_esc($p['discountType'] ?? 'flat'),
                p_esc($p['expDate'] ?? ''),
                p_esc($p['generic'] ?? ($p['genericName'] ?? '')),
                p_esc($p['manufacturer'] ?? ''),
                p_esc($p['dosageForm'] ?? ''),
                p_esc($p['strength'] ?? ''),
                p_esc($p['rackLocation'] ?? ''),
                p_nullable_int($p['stripSize'] ?? null),
                p_esc($p['diseases'] ?? []),
                p_esc($p['dosageSchedule'] ?? ''),
                p_esc($p['mealTiming'] ?? ''),
                p_esc($p['duration'] ?? ''),
                p_esc($p['instructions'] ?? ''),
                p_esc($p['precautions'] ?? ''),
                p_num($p['reorderLevel'] ?? 5, 5),
                p_num($p['stock'] ?? 0),
                p_esc($p['unit'] ?? 'Pcs'),
                p_esc($p['batchNumber'] ?? ''),
                p_esc($p['batches'] ?? []),
                p_esc($imgVal),
                p_esc($imgUrlVal),
                p_esc($p['description'] ?? ''),
                !empty($p['hasWarranty']) ? '1' : '0',
                p_nullable_int($p['warrantyDuration'] ?? null),
                p_esc($p['warrantyUnit'] ?? ''),
                p_esc($p['warrantyType'] ?? ''),
                p_esc($p['warrantyTerms'] ?? ''),
                !empty($p['requiresSerialNo']) ? '1' : '0',
                p_esc($p['createdBy'] ?? 'Admin'),
                p_esc($p['createdAt'] ?? ''),
            ];
            $medRows[] = [
                p_esc($p['id']),
                p_esc($medName),
                p_esc($medName),
                p_esc($p['sku'] ?? ''),
                p_esc($p['barcode'] ?? ($p['sku'] ?? '')),
                p_esc($p['generic'] ?? ($p['genericName'] ?? '')),
                p_esc($p['manufacturer'] ?? ''),
                p_esc($p['manufacturer'] ?? ''),
                p_esc($p['strength'] ?? ''),
                p_esc($p['dosageForm'] ?? ''),
                p_esc($p['categoryName'] ?? ''),
                p_num($p['purchasePrice'] ?? 0),
                p_num($p['salesPrice'] ?? 0),
                p_num($p['stock'] ?? 0),
                p_esc($p['unit'] ?? 'Pcs'),
                p_esc($p['expDate'] ?? ''),
                p_esc($p['batchNumber'] ?? ''),
                p_esc($p['rackLocation'] ?? ''),
                p_esc($p['createdAt'] ?? ''),
            ];
        }
        $sql .= build_chunked_inserts_php('products', [
            'id', 'sku', 'barcode', 'name', 'nameBn', 'medicine', 'medicine_name', 'categoryId', 'categoryName',
            'purchasePrice', 'salesPrice', 'discount', 'discountType', 'expDate', 'generic', 'manufacturer',
            'dosageForm', 'strength', 'rackLocation', 'stripSize', 'diseases_json', 'dosageSchedule',
            'mealTiming', 'duration', 'instructions', 'precautions', 'reorderLevel', 'stock', 'unit',
            'batchNumber', 'batches_json', 'image', 'imageUrl', 'description', 'hasWarranty',
            'warrantyDuration', 'warrantyUnit', 'warrantyType', 'warrantyTerms', 'requiresSerialNo',
            'createdBy', 'created_at'
        ], $prodRows);
        $sql .= build_chunked_inserts_php('medicines', [
            'id', 'medicine', 'medicine_name', 'sku', 'barcode', 'generic', 'brand', 'manufacturer',
            'strength', 'dosage_form', 'category', 'purchase_price', 'sales_price', 'stock', 'unit',
            'exp_date', 'batch_no', 'rack_location', 'created_at'
        ], $medRows);
    }

    // 5. Disease Categories
    $sql .= "-- --------------------------------------------------------\n-- Table: disease_categories\n-- --------------------------------------------------------\n";
    $sql .= "DROP TABLE IF EXISTS `disease_categories`;\n";
    $sql .= "CREATE TABLE `disease_categories` (\n";
    $sql .= "  `id` varchar(100) NOT NULL PRIMARY KEY,\n";
    $sql .= "  `name` varchar(150) NOT NULL,\n";
    $sql .= "  `nameBn` varchar(150) NOT NULL,\n";
    $sql .= "  `isDefault` tinyint(1) DEFAULT 0\n";
    $sql .= ") ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;\n\n";

    $disCats = dedupe_rows_by_id($input['diseaseCategories'] ?? [], 'dcat');
    if (!empty($disCats)) {
        $rows = [];
        foreach ($disCats as $dc) {
            $rows[] = [p_esc($dc['id']), p_esc($dc['name'] ?? ''), p_esc($dc['nameBn'] ?? ''), !empty($dc['isDefault']) ? '1' : '0'];
        }
        $sql .= build_chunked_inserts_php('disease_categories', ['id', 'name', 'nameBn', 'isDefault'], $rows);
    }

    // 6. Disease Master
    $sql .= "-- --------------------------------------------------------\n-- Table: disease_master\n-- --------------------------------------------------------\n";
    $sql .= "DROP TABLE IF EXISTS `disease_master`;\n";
    $sql .= "CREATE TABLE `disease_master` (\n";
    $sql .= "  `id` varchar(100) NOT NULL PRIMARY KEY,\n";
    $sql .= "  `diseaseName` varchar(255) NOT NULL,\n";
    $sql .= "  `diseaseNameBn` varchar(255) NOT NULL,\n";
    $sql .= "  `category` varchar(100) NOT NULL,\n";
    $sql .= "  `categoryBn` varchar(100) DEFAULT NULL,\n";
    $sql .= "  `symptoms_json` longtext DEFAULT NULL,\n";
    $sql .= "  `description` text DEFAULT NULL,\n";
    $sql .= "  `recommendedMedicines_json` longtext DEFAULT NULL\n";
    $sql .= ") ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;\n\n";

    $disMaster = dedupe_rows_by_id($input['diseaseMaster'] ?? [], 'dis');
    if (!empty($disMaster)) {
        $rows = [];
        foreach ($disMaster as $d) {
            $rows[] = [
                p_esc($d['id']),
                p_esc($d['diseaseName'] ?? ''),
                p_esc($d['diseaseNameBn'] ?? ''),
                p_esc($d['category'] ?? ''),
                p_esc($d['categoryBn'] ?? ''),
                p_esc($d['symptoms'] ?? []),
                p_esc($d['description'] ?? ''),
                p_esc($d['recommendedMedicines'] ?? []),
            ];
        }
        $sql .= build_chunked_inserts_php('disease_master', ['id', 'diseaseName', 'diseaseNameBn', 'category', 'categoryBn', 'symptoms_json', 'description', 'recommendedMedicines_json'], $rows);
    }

    // 7. Parties (Customers & Suppliers)
    $sql .= "-- --------------------------------------------------------\n-- Table: parties\n-- --------------------------------------------------------\n";
    $sql .= "DROP TABLE IF EXISTS `parties`;\n";
    $sql .= "CREATE TABLE `parties` (\n";
    $sql .= "  `id` varchar(100) NOT NULL PRIMARY KEY,\n";
    $sql .= "  `serialNumber` varchar(50) DEFAULT NULL,\n";
    $sql .= "  `type` varchar(50) NOT NULL DEFAULT 'CUSTOMER',\n";
    $sql .= "  `name` varchar(200) NOT NULL,\n";
    $sql .= "  `nameBn` varchar(200) DEFAULT NULL,\n";
    $sql .= "  `phone` varchar(50) NOT NULL,\n";
    $sql .= "  `email` varchar(100) DEFAULT NULL,\n";
    $sql .= "  `companyName` varchar(200) DEFAULT NULL,\n";
    $sql .= "  `address` text DEFAULT NULL,\n";
    $sql .= "  `openingBalance` decimal(12,2) NOT NULL DEFAULT 0.00,\n";
    $sql .= "  `currentBalance` decimal(12,2) NOT NULL DEFAULT 0.00,\n";
    $sql .= "  `creditLimit` decimal(12,2) DEFAULT 0.00,\n";
    $sql .= "  `status` varchar(50) DEFAULT 'ACTIVE',\n";
    $sql .= "  `taxNumber` varchar(100) DEFAULT NULL,\n";
    $sql .= "  `bankDetails` text DEFAULT NULL,\n";
    $sql .= "  `createdBy` varchar(100) DEFAULT NULL,\n";
    $sql .= "  `created_at` varchar(100) DEFAULT NULL\n";
    $sql .= ") ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;\n\n";

    $parties = dedupe_rows_by_id($input['parties'] ?? [], 'pty');
    if (!empty($parties)) {
        $rows = [];
        foreach ($parties as $pty) {
            $rows[] = [
                p_esc($pty['id']),
                p_esc($pty['serialNumber'] ?? ''),
                p_esc($pty['type'] ?? 'CUSTOMER'),
                p_esc($pty['name'] ?? ''),
                p_esc($pty['nameBn'] ?? ''),
                p_esc($pty['phone'] ?? ''),
                p_esc($pty['email'] ?? ''),
                p_esc($pty['companyName'] ?? ''),
                p_esc($pty['address'] ?? ''),
                p_num($pty['openingBalance'] ?? 0),
                p_num($pty['currentBalance'] ?? 0),
                p_num($pty['creditLimit'] ?? 0),
                p_esc($pty['status'] ?? 'ACTIVE'),
                p_esc($pty['taxNumber'] ?? ''),
                p_esc($pty['bankDetails'] ?? ''),
                p_esc($pty['createdBy'] ?? 'Admin'),
                p_esc($pty['createdAt'] ?? ''),
            ];
        }
        $sql .= build_chunked_inserts_php('parties', ['id', 'serialNumber', 'type', 'name', 'nameBn', 'phone', 'email', 'companyName', 'address', 'openingBalance', 'currentBalance', 'creditLimit', 'status', 'taxNumber', 'bankDetails', 'createdBy', 'created_at'], $rows);
    }

    // 8. Wallets
    $sql .= "-- --------------------------------------------------------\n-- Table: wallets\n-- --------------------------------------------------------\n";
    $sql .= "DROP TABLE IF EXISTS `wallets`;\n";
    $sql .= "CREATE TABLE `wallets` (\n";
    $sql .= "  `id` varchar(100) NOT NULL PRIMARY KEY,\n";
    $sql .= "  `name` varchar(100) NOT NULL,\n";
    $sql .= "  `nameBn` varchar(100) DEFAULT NULL,\n";
    $sql .= "  `type` varchar(50) NOT NULL DEFAULT 'CASH',\n";
    $sql .= "  `accountNumber` varchar(100) DEFAULT NULL,\n";
    $sql .= "  `bankName` varchar(150) DEFAULT NULL,\n";
    $sql .= "  `branch` varchar(150) DEFAULT NULL,\n";
    $sql .= "  `balance` decimal(14,2) NOT NULL DEFAULT 0.00,\n";
    $sql .= "  `isActive` tinyint(1) DEFAULT 1,\n";
    $sql .= "  `colorCode` varchar(50) DEFAULT NULL,\n";
    $sql .= "  `createdBy` varchar(100) DEFAULT NULL,\n";
    $sql .= "  `created_at` timestamp DEFAULT CURRENT_TIMESTAMP\n";
    $sql .= ") ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;\n\n";

    $wallets = dedupe_rows_by_id($input['wallets'] ?? [], 'wal');
    if (!empty($wallets)) {
        $rows = [];
        foreach ($wallets as $w) {
            $rows[] = [
                p_esc($w['id']),
                p_esc($w['name'] ?? ''),
                p_esc($w['nameBn'] ?? ''),
                p_esc($w['type'] ?? 'CASH'),
                p_esc($w['accountNumber'] ?? ''),
                p_esc($w['bankName'] ?? ''),
                p_esc($w['branch'] ?? ''),
                p_num($w['balance'] ?? 0),
                !empty($w['isActive']) ? '1' : '0',
                p_esc($w['colorCode'] ?? ''),
                p_esc($w['createdBy'] ?? 'Admin'),
            ];
        }
        $sql .= build_chunked_inserts_php('wallets', ['id', 'name', 'nameBn', 'type', 'accountNumber', 'bankName', 'branch', 'balance', 'isActive', 'colorCode', 'createdBy'], $rows);
    }

    // 9. Sales Invoices
    $sql .= "-- --------------------------------------------------------\n-- Table: sales_invoices\n-- --------------------------------------------------------\n";
    $sql .= "DROP TABLE IF EXISTS `sales_invoices`;\n";
    $sql .= "CREATE TABLE `sales_invoices` (\n";
    $sql .= "  `id` varchar(100) NOT NULL PRIMARY KEY,\n";
    $sql .= "  `invoiceNumber` varchar(100) NOT NULL,\n";
    $sql .= "  `date` varchar(50) NOT NULL,\n";
    $sql .= "  `customerId` varchar(50) DEFAULT NULL,\n";
    $sql .= "  `customerName` varchar(200) DEFAULT NULL,\n";
    $sql .= "  `customerPhone` varchar(50) DEFAULT NULL,\n";
    $sql .= "  `customerAddress` text DEFAULT NULL,\n";
    $sql .= "  `subtotal` decimal(12,2) NOT NULL DEFAULT 0.00,\n";
    $sql .= "  `discount` decimal(12,2) NOT NULL DEFAULT 0.00,\n";
    $sql .= "  `discountType` varchar(50) DEFAULT 'flat',\n";
    $sql .= "  `vatAmount` decimal(12,2) NOT NULL DEFAULT 0.00,\n";
    $sql .= "  `grandTotal` decimal(12,2) NOT NULL DEFAULT 0.00,\n";
    $sql .= "  `paidAmount` decimal(12,2) NOT NULL DEFAULT 0.00,\n";
    $sql .= "  `dueAmount` decimal(12,2) NOT NULL DEFAULT 0.00,\n";
    $sql .= "  `paymentMethod` varchar(50) DEFAULT 'CASH',\n";
    $sql .= "  `walletId` varchar(50) DEFAULT NULL,\n";
    $sql .= "  `walletName` varchar(150) DEFAULT NULL,\n";
    $sql .= "  `status` varchar(50) DEFAULT 'PAID',\n";
    $sql .= "  `notes` text DEFAULT NULL,\n";
    $sql .= "  `cashierName` varchar(150) DEFAULT NULL,\n";
    $sql .= "  `isInstallmentSale` tinyint(1) DEFAULT 0,\n";
    $sql .= "  `installmentPlanId` varchar(50) DEFAULT NULL,\n";
    $sql .= "  `items_json` longtext DEFAULT NULL,\n";
    $sql .= "  `createdBy` varchar(100) DEFAULT NULL,\n";
    $sql .= "  `created_at` varchar(100) DEFAULT NULL,\n";
    $sql .= "  KEY `idx_sales_inv_no` (`invoiceNumber`)\n";
    $sql .= ") ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;\n\n";

    $saleInvoices = dedupe_rows_by_id($input['saleInvoices'] ?? [], 'sinv');
    if (!empty($saleInvoices)) {
        $rows = [];
        foreach ($saleInvoices as $s) {
            $rows[] = [
                p_esc($s['id']),
                p_esc($s['invoiceNumber'] ?? ''),
                p_esc($s['date'] ?? ''),
                p_esc($s['customerId'] ?? ''),
                p_esc($s['customerName'] ?? ''),
                p_esc($s['customerPhone'] ?? ''),
                p_esc($s['customerAddress'] ?? ''),
                p_num($s['subtotal'] ?? ($s['subTotal'] ?? 0)),
                p_num($s['discount'] ?? ($s['discountAmount'] ?? 0)),
                p_esc($s['discountType'] ?? 'flat'),
                p_num($s['vatAmount'] ?? 0),
                p_num($s['grandTotal'] ?? 0),
                p_num($s['paidAmount'] ?? 0),
                p_num($s['dueAmount'] ?? 0),
                p_esc($s['paymentMethod'] ?? 'CASH'),
                p_esc($s['walletId'] ?? ''),
                p_esc($s['walletName'] ?? ''),
                p_esc($s['status'] ?? 'PAID'),
                p_esc($s['notes'] ?? ''),
                p_esc($s['cashierName'] ?? ''),
                !empty($s['isInstallmentSale']) ? '1' : '0',
                p_esc($s['installmentPlanId'] ?? ''),
                p_esc($s['items'] ?? []),
                p_esc($s['createdBy'] ?? ($s['cashierName'] ?? 'Admin')),
                p_esc($s['createdAt'] ?? ''),
            ];
        }
        $sql .= build_chunked_inserts_php('sales_invoices', ['id', 'invoiceNumber', 'date', 'customerId', 'customerName', 'customerPhone', 'customerAddress', 'subtotal', 'discount', 'discountType', 'vatAmount', 'grandTotal', 'paidAmount', 'dueAmount', 'paymentMethod', 'walletId', 'walletName', 'status', 'notes', 'cashierName', 'isInstallmentSale', 'installmentPlanId', 'items_json', 'createdBy', 'created_at'], $rows);
    }

    // 10. Sales Returns
    $sql .= "-- --------------------------------------------------------\n-- Table: sales_returns\n-- --------------------------------------------------------\n";
    $sql .= "DROP TABLE IF EXISTS `sales_returns`;\n";
    $sql .= "CREATE TABLE `sales_returns` (\n";
    $sql .= "  `id` varchar(100) NOT NULL PRIMARY KEY,\n";
    $sql .= "  `returnNumber` varchar(100) NOT NULL,\n";
    $sql .= "  `originalInvoiceNumber` varchar(100) NOT NULL,\n";
    $sql .= "  `invoiceId` varchar(50) NOT NULL,\n";
    $sql .= "  `date` varchar(50) NOT NULL,\n";
    $sql .= "  `customerId` varchar(50) DEFAULT NULL,\n";
    $sql .= "  `customerName` varchar(200) DEFAULT NULL,\n";
    $sql .= "  `totalRefund` decimal(12,2) NOT NULL DEFAULT 0.00,\n";
    $sql .= "  `refundWalletId` varchar(50) DEFAULT NULL,\n";
    $sql .= "  `refundWalletName` varchar(150) DEFAULT NULL,\n";
    $sql .= "  `reason` text DEFAULT NULL,\n";
    $sql .= "  `items_json` longtext DEFAULT NULL,\n";
    $sql .= "  `createdBy` varchar(100) DEFAULT NULL,\n";
    $sql .= "  `created_at` varchar(100) DEFAULT NULL\n";
    $sql .= ") ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;\n\n";

    $saleReturns = dedupe_rows_by_id($input['saleReturns'] ?? [], 'sret');
    if (!empty($saleReturns)) {
        $rows = [];
        foreach ($saleReturns as $r) {
            $rows[] = [
                p_esc($r['id']),
                p_esc($r['returnNumber'] ?? ''),
                p_esc($r['originalInvoiceNumber'] ?? ''),
                p_esc($r['invoiceId'] ?? ''),
                p_esc($r['date'] ?? ''),
                p_esc($r['customerId'] ?? ''),
                p_esc($r['customerName'] ?? ''),
                p_num($r['totalRefund'] ?? 0),
                p_esc($r['refundWalletId'] ?? ''),
                p_esc($r['refundWalletName'] ?? ''),
                p_esc($r['reason'] ?? ''),
                p_esc($r['items'] ?? []),
                p_esc($r['createdBy'] ?? 'Admin'),
                p_esc($r['createdAt'] ?? ''),
            ];
        }
        $sql .= build_chunked_inserts_php('sales_returns', ['id', 'returnNumber', 'originalInvoiceNumber', 'invoiceId', 'date', 'customerId', 'customerName', 'totalRefund', 'refundWalletId', 'refundWalletName', 'reason', 'items_json', 'createdBy', 'created_at'], $rows);
    }

    // 11. Quotations
    $sql .= "-- --------------------------------------------------------\n-- Table: quotations\n-- --------------------------------------------------------\n";
    $sql .= "DROP TABLE IF EXISTS `quotations`;\n";
    $sql .= "CREATE TABLE `quotations` (\n";
    $sql .= "  `id` varchar(100) NOT NULL PRIMARY KEY,\n";
    $sql .= "  `quotationNumber` varchar(100) NOT NULL,\n";
    $sql .= "  `date` varchar(50) NOT NULL,\n";
    $sql .= "  `validUntil` varchar(50) DEFAULT NULL,\n";
    $sql .= "  `customerId` varchar(50) DEFAULT NULL,\n";
    $sql .= "  `customerName` varchar(200) DEFAULT NULL,\n";
    $sql .= "  `customerPhone` varchar(50) DEFAULT NULL,\n";
    $sql .= "  `customerAddress` text DEFAULT NULL,\n";
    $sql .= "  `subtotal` decimal(12,2) NOT NULL DEFAULT 0.00,\n";
    $sql .= "  `discount` decimal(12,2) NOT NULL DEFAULT 0.00,\n";
    $sql .= "  `discountType` varchar(50) DEFAULT 'flat',\n";
    $sql .= "  `vatAmount` decimal(12,2) NOT NULL DEFAULT 0.00,\n";
    $sql .= "  `grandTotal` decimal(12,2) NOT NULL DEFAULT 0.00,\n";
    $sql .= "  `status` varchar(50) DEFAULT 'DRAFT',\n";
    $sql .= "  `salesPerson` varchar(150) DEFAULT NULL,\n";
    $sql .= "  `notes` text DEFAULT NULL,\n";
    $sql .= "  `items_json` longtext DEFAULT NULL,\n";
    $sql .= "  `createdBy` varchar(100) DEFAULT NULL,\n";
    $sql .= "  `created_at` varchar(100) DEFAULT NULL\n";
    $sql .= ") ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;\n\n";

    $quotations = dedupe_rows_by_id($input['quotations'] ?? [], 'qt');
    if (!empty($quotations)) {
        $rows = [];
        foreach ($quotations as $q) {
            $rows[] = [
                p_esc($q['id']),
                p_esc($q['quotationNumber'] ?? ''),
                p_esc($q['date'] ?? ''),
                p_esc($q['validUntil'] ?? ($q['expiryDate'] ?? '')),
                p_esc($q['customerId'] ?? ''),
                p_esc($q['customerName'] ?? ''),
                p_esc($q['customerPhone'] ?? ''),
                p_esc($q['customerAddress'] ?? ''),
                p_num($q['subtotal'] ?? 0),
                p_num($q['discount'] ?? 0),
                p_esc($q['discountType'] ?? 'flat'),
                p_num($q['taxAmount'] ?? ($q['vatAmount'] ?? 0)),
                p_num($q['grandTotal'] ?? 0),
                p_esc($q['status'] ?? 'DRAFT'),
                p_esc($q['salesPerson'] ?? ($q['createdBy'] ?? '')),
                p_esc($q['notes'] ?? ''),
                p_esc($q['items'] ?? []),
                p_esc($q['createdBy'] ?? 'Admin'),
                p_esc($q['createdAt'] ?? ($q['date'] ?? '')),
            ];
        }
        $sql .= build_chunked_inserts_php('quotations', ['id', 'quotationNumber', 'date', 'validUntil', 'customerId', 'customerName', 'customerPhone', 'customerAddress', 'subtotal', 'discount', 'discountType', 'vatAmount', 'grandTotal', 'status', 'salesPerson', 'notes', 'items_json', 'createdBy', 'created_at'], $rows);
    }

    // 12. Sales Orders
    $sql .= "-- --------------------------------------------------------\n-- Table: sales_orders\n-- --------------------------------------------------------\n";
    $sql .= "DROP TABLE IF EXISTS `sales_orders`;\n";
    $sql .= "CREATE TABLE `sales_orders` (\n";
    $sql .= "  `id` varchar(100) NOT NULL PRIMARY KEY,\n";
    $sql .= "  `orderNumber` varchar(100) NOT NULL,\n";
    $sql .= "  `date` varchar(50) NOT NULL,\n";
    $sql .= "  `deliveryDate` varchar(50) DEFAULT NULL,\n";
    $sql .= "  `customerId` varchar(50) NOT NULL,\n";
    $sql .= "  `customerName` varchar(200) NOT NULL,\n";
    $sql .= "  `customerPhone` varchar(50) NOT NULL,\n";
    $sql .= "  `customerAddress` text DEFAULT NULL,\n";
    $sql .= "  `subtotal` decimal(12,2) NOT NULL DEFAULT 0.00,\n";
    $sql .= "  `discount` decimal(12,2) NOT NULL DEFAULT 0.00,\n";
    $sql .= "  `discountType` varchar(50) DEFAULT 'flat',\n";
    $sql .= "  `taxAmount` decimal(12,2) NOT NULL DEFAULT 0.00,\n";
    $sql .= "  `grandTotal` decimal(12,2) NOT NULL DEFAULT 0.00,\n";
    $sql .= "  `status` varchar(50) NOT NULL DEFAULT 'PENDING',\n";
    $sql .= "  `notes` text DEFAULT NULL,\n";
    $sql .= "  `walletId` varchar(50) DEFAULT NULL,\n";
    $sql .= "  `paidAmount` decimal(12,2) DEFAULT 0.00,\n";
    $sql .= "  `createdBy` varchar(100) DEFAULT NULL,\n";
    $sql .= "  `convertedSaleInvoiceId` varchar(50) DEFAULT NULL,\n";
    $sql .= "  `items_json` longtext DEFAULT NULL,\n";
    $sql .= "  `createdAt` varchar(100) DEFAULT NULL\n";
    $sql .= ") ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;\n\n";

    $salesOrders = dedupe_rows_by_id($input['salesOrders'] ?? [], 'so');
    if (!empty($salesOrders)) {
        $rows = [];
        foreach ($salesOrders as $so) {
            $rows[] = [
                p_esc($so['id']),
                p_esc($so['orderNumber'] ?? ''),
                p_esc($so['date'] ?? ''),
                p_esc($so['deliveryDate'] ?? ''),
                p_esc($so['customerId'] ?? ''),
                p_esc($so['customerName'] ?? ''),
                p_esc($so['customerPhone'] ?? ''),
                p_esc($so['customerAddress'] ?? ''),
                p_num($so['subtotal'] ?? 0),
                p_num($so['discount'] ?? 0),
                p_esc($so['discountType'] ?? 'flat'),
                p_num($so['taxAmount'] ?? 0),
                p_num($so['grandTotal'] ?? 0),
                p_esc($so['status'] ?? 'PENDING'),
                p_esc($so['notes'] ?? ''),
                p_esc($so['walletId'] ?? ''),
                p_num($so['paidAmount'] ?? 0),
                p_esc($so['createdBy'] ?? ''),
                p_esc($so['convertedSaleInvoiceId'] ?? ''),
                p_esc($so['items'] ?? []),
                p_esc($so['createdAt'] ?? ''),
            ];
        }
        $sql .= build_chunked_inserts_php('sales_orders', ['id', 'orderNumber', 'date', 'deliveryDate', 'customerId', 'customerName', 'customerPhone', 'customerAddress', 'subtotal', 'discount', 'discountType', 'taxAmount', 'grandTotal', 'status', 'notes', 'walletId', 'paidAmount', 'createdBy', 'convertedSaleInvoiceId', 'items_json', 'createdAt'], $rows);
    }

    // 13. Purchase Invoices
    $sql .= "-- --------------------------------------------------------\n-- Table: purchase_invoices\n-- --------------------------------------------------------\n";
    $sql .= "DROP TABLE IF EXISTS `purchase_invoices`;\n";
    $sql .= "CREATE TABLE `purchase_invoices` (\n";
    $sql .= "  `id` varchar(100) NOT NULL PRIMARY KEY,\n";
    $sql .= "  `billNumber` varchar(100) NOT NULL,\n";
    $sql .= "  `supplierInvoiceNo` varchar(100) DEFAULT NULL,\n";
    $sql .= "  `date` varchar(50) NOT NULL,\n";
    $sql .= "  `supplierId` varchar(50) DEFAULT NULL,\n";
    $sql .= "  `supplierName` varchar(200) DEFAULT NULL,\n";
    $sql .= "  `supplierPhone` varchar(50) DEFAULT NULL,\n";
    $sql .= "  `subtotal` decimal(12,2) NOT NULL DEFAULT 0.00,\n";
    $sql .= "  `discount` decimal(12,2) NOT NULL DEFAULT 0.00,\n";
    $sql .= "  `taxAmount` decimal(12,2) NOT NULL DEFAULT 0.00,\n";
    $sql .= "  `grandTotal` decimal(12,2) NOT NULL DEFAULT 0.00,\n";
    $sql .= "  `paidAmount` decimal(12,2) NOT NULL DEFAULT 0.00,\n";
    $sql .= "  `dueAmount` decimal(12,2) NOT NULL DEFAULT 0.00,\n";
    $sql .= "  `paymentMethod` varchar(50) DEFAULT 'CASH',\n";
    $sql .= "  `walletId` varchar(50) DEFAULT NULL,\n";
    $sql .= "  `walletName` varchar(150) DEFAULT NULL,\n";
    $sql .= "  `status` varchar(50) DEFAULT 'PAID',\n";
    $sql .= "  `notes` text DEFAULT NULL,\n";
    $sql .= "  `items_json` longtext DEFAULT NULL,\n";
    $sql .= "  `createdBy` varchar(100) DEFAULT NULL,\n";
    $sql .= "  `created_at` varchar(100) DEFAULT NULL,\n";
    $sql .= "  KEY `idx_pur_bill_no` (`billNumber`)\n";
    $sql .= ") ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;\n\n";

    $purchaseInvoices = dedupe_rows_by_id($input['purchaseInvoices'] ?? [], 'pinv');
    if (!empty($purchaseInvoices)) {
        $rows = [];
        foreach ($purchaseInvoices as $pinv) {
            $rows[] = [
                p_esc($pinv['id']),
                p_esc($pinv['billNumber'] ?? ''),
                p_esc($pinv['supplierInvoiceNo'] ?? ''),
                p_esc($pinv['date'] ?? ''),
                p_esc($pinv['supplierId'] ?? ''),
                p_esc($pinv['supplierName'] ?? ''),
                p_esc($pinv['supplierPhone'] ?? ''),
                p_num($pinv['subtotal'] ?? 0),
                p_num($pinv['discount'] ?? 0),
                p_num($pinv['taxAmount'] ?? 0),
                p_num($pinv['grandTotal'] ?? 0),
                p_num($pinv['paidAmount'] ?? 0),
                p_num($pinv['dueAmount'] ?? 0),
                p_esc($pinv['paymentMethod'] ?? 'CASH'),
                p_esc($pinv['walletId'] ?? ''),
                p_esc($pinv['walletName'] ?? ''),
                p_esc($pinv['status'] ?? 'PAID'),
                p_esc($pinv['notes'] ?? ''),
                p_esc($pinv['items'] ?? []),
                p_esc($pinv['createdBy'] ?? 'Admin'),
                p_esc($pinv['createdAt'] ?? ''),
            ];
        }
        $sql .= build_chunked_inserts_php('purchase_invoices', ['id', 'billNumber', 'supplierInvoiceNo', 'date', 'supplierId', 'supplierName', 'supplierPhone', 'subtotal', 'discount', 'taxAmount', 'grandTotal', 'paidAmount', 'dueAmount', 'paymentMethod', 'walletId', 'walletName', 'status', 'notes', 'items_json', 'createdBy', 'created_at'], $rows);
    }

    // 14. Purchase Returns
    $sql .= "-- --------------------------------------------------------\n-- Table: purchase_returns\n-- --------------------------------------------------------\n";
    $sql .= "DROP TABLE IF EXISTS `purchase_returns`;\n";
    $sql .= "CREATE TABLE `purchase_returns` (\n";
    $sql .= "  `id` varchar(100) NOT NULL PRIMARY KEY,\n";
    $sql .= "  `returnNumber` varchar(100) NOT NULL,\n";
    $sql .= "  `originalBillNumber` varchar(100) NOT NULL,\n";
    $sql .= "  `purchaseId` varchar(50) NOT NULL,\n";
    $sql .= "  `date` varchar(50) NOT NULL,\n";
    $sql .= "  `supplierId` varchar(50) DEFAULT NULL,\n";
    $sql .= "  `supplierName` varchar(200) DEFAULT NULL,\n";
    $sql .= "  `totalAmount` decimal(12,2) NOT NULL DEFAULT 0.00,\n";
    $sql .= "  `refundWalletId` varchar(50) DEFAULT NULL,\n";
    $sql .= "  `refundWalletName` varchar(150) DEFAULT NULL,\n";
    $sql .= "  `reason` text DEFAULT NULL,\n";
    $sql .= "  `items_json` longtext DEFAULT NULL,\n";
    $sql .= "  `createdBy` varchar(100) DEFAULT NULL,\n";
    $sql .= "  `created_at` varchar(100) DEFAULT NULL\n";
    $sql .= ") ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;\n\n";

    $purchaseReturns = dedupe_rows_by_id($input['purchaseReturns'] ?? [], 'pret');
    if (!empty($purchaseReturns)) {
        $rows = [];
        foreach ($purchaseReturns as $r) {
            $rows[] = [
                p_esc($r['id']),
                p_esc($r['returnNumber'] ?? ''),
                p_esc($r['originalBillNumber'] ?? ''),
                p_esc($r['purchaseId'] ?? ''),
                p_esc($r['date'] ?? ''),
                p_esc($r['supplierId'] ?? ''),
                p_esc($r['supplierName'] ?? ''),
                p_num($r['totalAmount'] ?? 0),
                p_esc($r['refundWalletId'] ?? ''),
                p_esc($r['refundWalletName'] ?? ''),
                p_esc($r['reason'] ?? ''),
                p_esc($r['items'] ?? []),
                p_esc($r['createdBy'] ?? 'Admin'),
                p_esc($r['createdAt'] ?? ''),
            ];
        }
        $sql .= build_chunked_inserts_php('purchase_returns', ['id', 'returnNumber', 'originalBillNumber', 'purchaseId', 'date', 'supplierId', 'supplierName', 'totalAmount', 'refundWalletId', 'refundWalletName', 'reason', 'items_json', 'createdBy', 'created_at'], $rows);
    }

    // 15. Purchase Orders
    $sql .= "-- --------------------------------------------------------\n-- Table: purchase_orders\n-- --------------------------------------------------------\n";
    $sql .= "DROP TABLE IF EXISTS `purchase_orders`;\n";
    $sql .= "CREATE TABLE `purchase_orders` (\n";
    $sql .= "  `id` varchar(100) NOT NULL PRIMARY KEY,\n";
    $sql .= "  `poNumber` varchar(100) NOT NULL,\n";
    $sql .= "  `supplierId` varchar(50) DEFAULT NULL,\n";
    $sql .= "  `supplierName` varchar(200) DEFAULT NULL,\n";
    $sql .= "  `supplierPhone` varchar(50) DEFAULT NULL,\n";
    $sql .= "  `date` varchar(50) NOT NULL,\n";
    $sql .= "  `expectedDeliveryDate` varchar(50) DEFAULT NULL,\n";
    $sql .= "  `totalAmount` decimal(12,2) NOT NULL DEFAULT 0.00,\n";
    $sql .= "  `status` varchar(50) DEFAULT 'PENDING',\n";
    $sql .= "  `notes` text DEFAULT NULL,\n";
    $sql .= "  `items_json` longtext DEFAULT NULL,\n";
    $sql .= "  `createdBy` varchar(100) DEFAULT NULL,\n";
    $sql .= "  `created_at` varchar(100) DEFAULT NULL\n";
    $sql .= ") ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;\n\n";

    $purchaseOrders = dedupe_rows_by_id($input['purchaseOrders'] ?? [], 'po');
    if (!empty($purchaseOrders)) {
        $rows = [];
        foreach ($purchaseOrders as $po) {
            $rows[] = [
                p_esc($po['id']),
                p_esc($po['poNumber'] ?? ''),
                p_esc($po['supplierId'] ?? ''),
                p_esc($po['supplierName'] ?? ''),
                p_esc($po['supplierPhone'] ?? ''),
                p_esc($po['date'] ?? ''),
                p_esc($po['expectedDeliveryDate'] ?? ''),
                p_num($po['grandTotal'] ?? ($po['totalAmount'] ?? 0)),
                p_esc($po['status'] ?? 'PENDING'),
                p_esc($po['notes'] ?? ''),
                p_esc($po['items'] ?? []),
                p_esc($po['createdBy'] ?? 'Admin'),
                p_esc($po['createdAt'] ?? ''),
            ];
        }
        $sql .= build_chunked_inserts_php('purchase_orders', ['id', 'poNumber', 'supplierId', 'supplierName', 'supplierPhone', 'date', 'expectedDeliveryDate', 'totalAmount', 'status', 'notes', 'items_json', 'createdBy', 'created_at'], $rows);
    }

    // 16. Deleted Sales Invoices
    $sql .= "-- --------------------------------------------------------\n-- Table: deleted_sales_invoices\n-- --------------------------------------------------------\n";
    $sql .= "DROP TABLE IF EXISTS `deleted_sales_invoices`;\n";
    $sql .= "CREATE TABLE `deleted_sales_invoices` (\n";
    $sql .= "  `id` varchar(100) NOT NULL PRIMARY KEY,\n";
    $sql .= "  `invoiceNumber` varchar(100) DEFAULT NULL,\n";
    $sql .= "  `deletedAt` varchar(50) DEFAULT NULL,\n";
    $sql .= "  `deletedBy` varchar(150) DEFAULT NULL,\n";
    $sql .= "  `reason` text DEFAULT NULL,\n";
    $sql .= "  `originalInvoice_json` longtext DEFAULT NULL\n";
    $sql .= ") ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;\n\n";

    $delSales = dedupe_rows_by_id($input['deletedSaleInvoices'] ?? [], 'delsale');
    if (!empty($delSales)) {
        $rows = [];
        foreach ($delSales as $d) {
            $delBy = is_array($d['deletedBy'] ?? null) ? ($d['deletedBy']['fullName'] ?? '') : ($d['deletedBy'] ?? '');
            $rows[] = [
                p_esc($d['id']),
                p_esc($d['invoiceNumber'] ?? ($d['invoiceSnapshot']['invoiceNumber'] ?? '')),
                p_esc($d['deletedAt'] ?? ''),
                p_esc($delBy),
                p_esc($d['deletionReason'] ?? ''),
                p_esc($d['invoiceSnapshot'] ?? []),
            ];
        }
        $sql .= build_chunked_inserts_php('deleted_sales_invoices', ['id', 'invoiceNumber', 'deletedAt', 'deletedBy', 'reason', 'originalInvoice_json'], $rows);
    }

    // 17. Deleted Purchase Invoices
    $sql .= "-- --------------------------------------------------------\n-- Table: deleted_purchase_invoices\n-- --------------------------------------------------------\n";
    $sql .= "DROP TABLE IF EXISTS `deleted_purchase_invoices`;\n";
    $sql .= "CREATE TABLE `deleted_purchase_invoices` (\n";
    $sql .= "  `id` varchar(100) NOT NULL PRIMARY KEY,\n";
    $sql .= "  `billNumber` varchar(100) DEFAULT NULL,\n";
    $sql .= "  `deletedAt` varchar(50) DEFAULT NULL,\n";
    $sql .= "  `deletedBy` varchar(150) DEFAULT NULL,\n";
    $sql .= "  `reason` text DEFAULT NULL,\n";
    $sql .= "  `originalPurchase_json` longtext DEFAULT NULL\n";
    $sql .= ") ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;\n\n";

    $delPurchases = dedupe_rows_by_id($input['deletedPurchaseInvoices'] ?? [], 'delpur');
    if (!empty($delPurchases)) {
        $rows = [];
        foreach ($delPurchases as $d) {
            $delBy = is_array($d['deletedBy'] ?? null) ? ($d['deletedBy']['fullName'] ?? '') : ($d['deletedBy'] ?? '');
            $rows[] = [
                p_esc($d['id']),
                p_esc($d['billNumber'] ?? ($d['purchaseSnapshot']['billNumber'] ?? '')),
                p_esc($d['deletedAt'] ?? ''),
                p_esc($delBy),
                p_esc($d['deletionReason'] ?? ''),
                p_esc($d['purchaseSnapshot'] ?? ($d['invoiceSnapshot'] ?? [])),
            ];
        }
        $sql .= build_chunked_inserts_php('deleted_purchase_invoices', ['id', 'billNumber', 'deletedAt', 'deletedBy', 'reason', 'originalPurchase_json'], $rows);
    }

    // 18. Installment Schemes
    $sql .= "-- --------------------------------------------------------\n-- Table: installment_schemes\n-- --------------------------------------------------------\n";
    $sql .= "DROP TABLE IF EXISTS `installment_schemes`;\n";
    $sql .= "CREATE TABLE `installment_schemes` (\n";
    $sql .= "  `id` varchar(100) NOT NULL PRIMARY KEY,\n";
    $sql .= "  `schemeNumber` varchar(100) NOT NULL,\n";
    $sql .= "  `customerId` varchar(50) NOT NULL,\n";
    $sql .= "  `customerName` varchar(200) NOT NULL,\n";
    $sql .= "  `customerPhone` varchar(50) NOT NULL,\n";
    $sql .= "  `invoiceId` varchar(50) DEFAULT NULL,\n";
    $sql .= "  `invoiceNumber` varchar(100) DEFAULT NULL,\n";
    $sql .= "  `productName` varchar(255) NOT NULL,\n";
    $sql .= "  `totalPrice` decimal(12,2) NOT NULL DEFAULT 0.00,\n";
    $sql .= "  `downPayment` decimal(12,2) NOT NULL DEFAULT 0.00,\n";
    $sql .= "  `principalAmount` decimal(12,2) NOT NULL DEFAULT 0.00,\n";
    $sql .= "  `interestRate` decimal(5,2) NOT NULL DEFAULT 0.00,\n";
    $sql .= "  `interestAmount` decimal(12,2) NOT NULL DEFAULT 0.00,\n";
    $sql .= "  `totalPayable` decimal(12,2) NOT NULL DEFAULT 0.00,\n";
    $sql .= "  `totalInstallments` int(11) NOT NULL DEFAULT 6,\n";
    $sql .= "  `frequency` varchar(50) DEFAULT 'MONTHLY',\n";
    $sql .= "  `emiAmount` decimal(12,2) NOT NULL DEFAULT 0.00,\n";
    $sql .= "  `startDate` varchar(50) NOT NULL,\n";
    $sql .= "  `status` varchar(50) DEFAULT 'ACTIVE',\n";
    $sql .= "  `guarantorName` varchar(150) DEFAULT NULL,\n";
    $sql .= "  `guarantorPhone` varchar(50) DEFAULT NULL,\n";
    $sql .= "  `guarantorNid` varchar(50) DEFAULT NULL,\n";
    $sql .= "  `notes` text DEFAULT NULL,\n";
    $sql .= "  `schedules_json` longtext DEFAULT NULL,\n";
    $sql .= "  `createdBy` varchar(100) DEFAULT NULL,\n";
    $sql .= "  `created_at` varchar(100) DEFAULT NULL\n";
    $sql .= ") ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;\n\n";

    $installments = dedupe_rows_by_id($input['installmentSchemes'] ?? [], 'emi');
    if (!empty($installments)) {
        $rows = [];
        foreach ($installments as $e) {
            $rows[] = [
                p_esc($e['id']),
                p_esc($e['schemeNumber'] ?? ''),
                p_esc($e['customerId'] ?? ''),
                p_esc($e['customerName'] ?? ''),
                p_esc($e['customerPhone'] ?? ''),
                p_esc($e['invoiceId'] ?? ''),
                p_esc($e['invoiceNumber'] ?? ''),
                p_esc($e['productName'] ?? ''),
                p_num($e['totalPrice'] ?? 0),
                p_num($e['downPayment'] ?? 0),
                p_num($e['principalAmount'] ?? 0),
                p_num($e['interestRate'] ?? 0),
                p_num($e['interestAmount'] ?? 0),
                p_num($e['totalPayable'] ?? 0),
                p_int($e['totalInstallments'] ?? 6, 6),
                p_esc($e['frequency'] ?? 'MONTHLY'),
                p_num($e['emiAmount'] ?? 0),
                p_esc($e['startDate'] ?? ''),
                p_esc($e['status'] ?? 'ACTIVE'),
                p_esc($e['guarantorName'] ?? ''),
                p_esc($e['guarantorPhone'] ?? ''),
                p_esc($e['guarantorNid'] ?? ''),
                p_esc($e['notes'] ?? ''),
                p_esc($e['schedules'] ?? []),
                p_esc($e['createdBy'] ?? 'Admin'),
                p_esc($e['createdAt'] ?? ''),
            ];
        }
        $sql .= build_chunked_inserts_php('installment_schemes', ['id', 'schemeNumber', 'customerId', 'customerName', 'customerPhone', 'invoiceId', 'invoiceNumber', 'productName', 'totalPrice', 'downPayment', 'principalAmount', 'interestRate', 'interestAmount', 'totalPayable', 'totalInstallments', 'frequency', 'emiAmount', 'startDate', 'status', 'guarantorName', 'guarantorPhone', 'guarantorNid', 'notes', 'schedules_json', 'createdBy', 'created_at'], $rows);
    }

    // 19. Expense Categories
    $sql .= "-- --------------------------------------------------------\n-- Table: expense_categories\n-- --------------------------------------------------------\n";
    $sql .= "DROP TABLE IF EXISTS `expense_categories`;\n";
    $sql .= "CREATE TABLE `expense_categories` (\n";
    $sql .= "  `id` varchar(100) NOT NULL PRIMARY KEY,\n";
    $sql .= "  `name` varchar(150) NOT NULL,\n";
    $sql .= "  `nameBn` varchar(150) DEFAULT NULL,\n";
    $sql .= "  `code` varchar(50) NOT NULL,\n";
    $sql .= "  `description` text DEFAULT NULL,\n";
    $sql .= "  `budgetMonthly` decimal(12,2) DEFAULT 0.00,\n";
    $sql .= "  `createdBy` varchar(100) DEFAULT NULL,\n";
    $sql .= "  `created_at` timestamp DEFAULT CURRENT_TIMESTAMP\n";
    $sql .= ") ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;\n\n";

    $expCats = dedupe_rows_by_id($input['expenseCategories'] ?? [], 'ecat');
    if (!empty($expCats)) {
        $rows = [];
        foreach ($expCats as $ec) {
            $rows[] = [
                p_esc($ec['id']),
                p_esc($ec['name'] ?? ''),
                p_esc($ec['nameBn'] ?? ''),
                p_esc($ec['code'] ?? ''),
                p_esc($ec['description'] ?? ''),
                p_num($ec['budgetMonthly'] ?? 0),
                p_esc($ec['createdBy'] ?? 'Admin'),
            ];
        }
        $sql .= build_chunked_inserts_php('expense_categories', ['id', 'name', 'nameBn', 'code', 'description', 'budgetMonthly', 'createdBy'], $rows);
    }

    // 20. Expense Vouchers
    $sql .= "-- --------------------------------------------------------\n-- Table: expense_vouchers\n-- --------------------------------------------------------\n";
    $sql .= "DROP TABLE IF EXISTS `expense_vouchers`;\n";
    $sql .= "CREATE TABLE `expense_vouchers` (\n";
    $sql .= "  `id` varchar(100) NOT NULL PRIMARY KEY,\n";
    $sql .= "  `voucherNo` varchar(100) NOT NULL,\n";
    $sql .= "  `date` varchar(50) NOT NULL,\n";
    $sql .= "  `categoryId` varchar(50) NOT NULL,\n";
    $sql .= "  `categoryName` varchar(150) NOT NULL,\n";
    $sql .= "  `category` varchar(150) DEFAULT NULL,\n";
    $sql .= "  `amount` decimal(12,2) NOT NULL DEFAULT 0.00,\n";
    $sql .= "  `walletId` varchar(50) DEFAULT NULL,\n";
    $sql .= "  `walletName` varchar(100) DEFAULT NULL,\n";
    $sql .= "  `payee` varchar(150) DEFAULT NULL,\n";
    $sql .= "  `receiptNo` varchar(100) DEFAULT NULL,\n";
    $sql .= "  `note` text DEFAULT NULL,\n";
    $sql .= "  `remarks` text DEFAULT NULL,\n";
    $sql .= "  `createdBy` varchar(100) DEFAULT NULL,\n";
    $sql .= "  `created_at` varchar(100) DEFAULT NULL\n";
    $sql .= ") ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;\n\n";

    $expVouchers = dedupe_rows_by_id($input['expenseVouchers'] ?? [], 'exp');
    if (!empty($expVouchers)) {
        $rows = [];
        foreach ($expVouchers as $ev) {
            $rows[] = [
                p_esc($ev['id']),
                p_esc($ev['voucherNo'] ?? ''),
                p_esc($ev['date'] ?? ''),
                p_esc($ev['categoryId'] ?? ''),
                p_esc($ev['categoryName'] ?? ''),
                p_esc($ev['category'] ?? ''),
                p_num($ev['amount'] ?? 0),
                p_esc($ev['walletId'] ?? ''),
                p_esc($ev['walletName'] ?? ''),
                p_esc($ev['payee'] ?? ''),
                p_esc($ev['receiptNo'] ?? ''),
                p_esc($ev['note'] ?? ($ev['description'] ?? '')),
                p_esc($ev['remarks'] ?? ''),
                p_esc($ev['createdBy'] ?? 'Admin'),
                p_esc($ev['createdAt'] ?? ''),
            ];
        }
        $sql .= build_chunked_inserts_php('expense_vouchers', ['id', 'voucherNo', 'date', 'categoryId', 'categoryName', 'category', 'amount', 'walletId', 'walletName', 'payee', 'receiptNo', 'note', 'remarks', 'createdBy', 'created_at'], $rows);
    }

    // 21. Employees
    $sql .= "-- --------------------------------------------------------\n-- Table: employees\n-- --------------------------------------------------------\n";
    $sql .= "DROP TABLE IF EXISTS `employees`;\n";
    $sql .= "CREATE TABLE `employees` (\n";
    $sql .= "  `id` varchar(100) NOT NULL PRIMARY KEY,\n";
    $sql .= "  `employeeCode` varchar(50) NOT NULL,\n";
    $sql .= "  `name` varchar(150) NOT NULL,\n";
    $sql .= "  `nameBn` varchar(150) DEFAULT NULL,\n";
    $sql .= "  `phone` varchar(50) NOT NULL,\n";
    $sql .= "  `email` varchar(100) DEFAULT NULL,\n";
    $sql .= "  `designation` varchar(100) NOT NULL,\n";
    $sql .= "  `department` varchar(100) NOT NULL,\n";
    $sql .= "  `joiningDate` varchar(50) DEFAULT NULL,\n";
    $sql .= "  `baseSalary` decimal(12,2) NOT NULL DEFAULT 0.00,\n";
    $sql .= "  `houseRentAllowance` decimal(12,2) NOT NULL DEFAULT 0.00,\n";
    $sql .= "  `medicalAllowance` decimal(12,2) NOT NULL DEFAULT 0.00,\n";
    $sql .= "  `conveyanceAllowance` decimal(12,2) NOT NULL DEFAULT 0.00,\n";
    $sql .= "  `status` varchar(50) DEFAULT 'ACTIVE',\n";
    $sql .= "  `bankAccount` varchar(100) DEFAULT NULL,\n";
    $sql .= "  `nid` varchar(100) DEFAULT NULL,\n";
    $sql .= "  `address` text DEFAULT NULL,\n";
    $sql .= "  `resignedDate` varchar(50) DEFAULT NULL,\n";
    $sql .= "  `resignationReason` text DEFAULT NULL,\n";
    $sql .= "  `settlementNotes` text DEFAULT NULL,\n";
    $sql .= "  `finalSettlementAmount` decimal(12,2) DEFAULT 0.00,\n";
    $sql .= "  `finalSettlementPaid` tinyint(1) DEFAULT 0,\n";
    $sql .= "  `settlementWalletId` varchar(50) DEFAULT NULL,\n";
    $sql .= "  `settlementWalletName` varchar(150) DEFAULT NULL,\n";
    $sql .= "  `createdBy` varchar(100) DEFAULT NULL,\n";
    $sql .= "  `created_at` timestamp DEFAULT CURRENT_TIMESTAMP\n";
    $sql .= ") ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;\n\n";

    $employees = dedupe_rows_by_id($input['employees'] ?? [], 'emp');
    if (!empty($employees)) {
        $rows = [];
        foreach ($employees as $emp) {
            $rows[] = [
                p_esc($emp['id']),
                p_esc($emp['employeeCode'] ?? ''),
                p_esc($emp['name'] ?? ''),
                p_esc($emp['nameBn'] ?? ''),
                p_esc($emp['phone'] ?? ''),
                p_esc($emp['email'] ?? ''),
                p_esc($emp['designation'] ?? ''),
                p_esc($emp['department'] ?? ''),
                p_esc($emp['joiningDate'] ?? ''),
                p_num($emp['baseSalary'] ?? 0),
                p_num($emp['houseRentAllowance'] ?? 0),
                p_num($emp['medicalAllowance'] ?? 0),
                p_num($emp['conveyanceAllowance'] ?? 0),
                p_esc($emp['status'] ?? 'ACTIVE'),
                p_esc($emp['bankAccount'] ?? ''),
                p_esc($emp['nid'] ?? ''),
                p_esc($emp['address'] ?? ''),
                p_esc($emp['resignedDate'] ?? ''),
                p_esc($emp['resignationReason'] ?? ''),
                p_esc($emp['settlementNotes'] ?? ''),
                p_num($emp['finalSettlementAmount'] ?? 0),
                !empty($emp['finalSettlementPaid']) ? '1' : '0',
                p_esc($emp['settlementWalletId'] ?? ''),
                p_esc($emp['settlementWalletName'] ?? ''),
                p_esc($emp['createdBy'] ?? 'Admin'),
            ];
        }
        $sql .= build_chunked_inserts_php('employees', ['id', 'employeeCode', 'name', 'nameBn', 'phone', 'email', 'designation', 'department', 'joiningDate', 'baseSalary', 'houseRentAllowance', 'medicalAllowance', 'conveyanceAllowance', 'status', 'bankAccount', 'nid', 'address', 'resignedDate', 'resignationReason', 'settlementNotes', 'finalSettlementAmount', 'finalSettlementPaid', 'settlementWalletId', 'settlementWalletName', 'createdBy'], $rows);
    }

    // 22. Employee Attendances
    $sql .= "-- --------------------------------------------------------\n-- Table: employee_attendances\n-- --------------------------------------------------------\n";
    $sql .= "DROP TABLE IF EXISTS `employee_attendances`;\n";
    $sql .= "CREATE TABLE `employee_attendances` (\n";
    $sql .= "  `id` varchar(80) NOT NULL PRIMARY KEY,\n";
    $sql .= "  `employeeId` varchar(50) NOT NULL,\n";
    $sql .= "  `date` varchar(50) NOT NULL,\n";
    $sql .= "  `status` varchar(30) NOT NULL DEFAULT 'PRESENT',\n";
    $sql .= "  `checkInTime` varchar(30) DEFAULT NULL,\n";
    $sql .= "  `checkOutTime` varchar(30) DEFAULT NULL,\n";
    $sql .= "  `overtimeHours` decimal(6,2) DEFAULT 0.00,\n";
    $sql .= "  `note` text DEFAULT NULL,\n";
    $sql .= "  `markedBy` varchar(100) DEFAULT NULL,\n";
    $sql .= "  `updatedAt` varchar(100) DEFAULT NULL,\n";
    $sql .= "  KEY `idx_att_emp_date` (`employeeId`, `date`)\n";
    $sql .= ") ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;\n\n";

    $attendances = dedupe_rows_by_id($input['employeeAttendances'] ?? [], 'att');
    if (!empty($attendances)) {
        $rows = [];
        foreach ($attendances as $att) {
            $rows[] = [
                p_esc($att['id']),
                p_esc($att['employeeId'] ?? ''),
                p_esc($att['date'] ?? ''),
                p_esc($att['status'] ?? 'PRESENT'),
                p_esc($att['checkInTime'] ?? ''),
                p_esc($att['checkOutTime'] ?? ''),
                p_num($att['overtimeHours'] ?? 0),
                p_esc($att['note'] ?? ''),
                p_esc($att['markedBy'] ?? ''),
                p_esc($att['updatedAt'] ?? ''),
            ];
        }
        $sql .= build_chunked_inserts_php('employee_attendances', ['id', 'employeeId', 'date', 'status', 'checkInTime', 'checkOutTime', 'overtimeHours', 'note', 'markedBy', 'updatedAt'], $rows);
    }

    // 23. Advance Salaries
    $sql .= "-- --------------------------------------------------------\n-- Table: advance_salaries\n-- --------------------------------------------------------\n";
    $sql .= "DROP TABLE IF EXISTS `advance_salaries`;\n";
    $sql .= "CREATE TABLE `advance_salaries` (\n";
    $sql .= "  `id` varchar(100) NOT NULL PRIMARY KEY,\n";
    $sql .= "  `voucherNo` varchar(100) NOT NULL,\n";
    $sql .= "  `employeeId` varchar(50) NOT NULL,\n";
    $sql .= "  `employeeName` varchar(150) NOT NULL,\n";
    $sql .= "  `amount` decimal(12,2) NOT NULL DEFAULT 0.00,\n";
    $sql .= "  `date` varchar(50) NOT NULL,\n";
    $sql .= "  `walletId` varchar(50) DEFAULT NULL,\n";
    $sql .= "  `walletName` varchar(150) DEFAULT NULL,\n";
    $sql .= "  `reason` text DEFAULT NULL,\n";
    $sql .= "  `isDeducted` tinyint(1) NOT NULL DEFAULT 0,\n";
    $sql .= "  `deductedInPayrollMonth` varchar(50) DEFAULT NULL,\n";
    $sql .= "  `createdBy` varchar(100) DEFAULT NULL,\n";
    $sql .= "  `created_at` varchar(100) DEFAULT NULL\n";
    $sql .= ") ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;\n\n";

    $advSalaries = dedupe_rows_by_id($input['advanceSalaries'] ?? [], 'adv');
    if (!empty($advSalaries)) {
        $rows = [];
        foreach ($advSalaries as $a) {
            $rows[] = [
                p_esc($a['id']),
                p_esc($a['voucherNo'] ?? ''),
                p_esc($a['employeeId'] ?? ''),
                p_esc($a['employeeName'] ?? ''),
                p_num($a['amount'] ?? 0),
                p_esc($a['date'] ?? ''),
                p_esc($a['walletId'] ?? ''),
                p_esc($a['walletName'] ?? ''),
                p_esc($a['reason'] ?? ''),
                !empty($a['isDeducted']) ? '1' : '0',
                p_esc($a['deductedInPayrollMonth'] ?? ''),
                p_esc($a['createdBy'] ?? 'Admin'),
                p_esc($a['createdAt'] ?? ''),
            ];
        }
        $sql .= build_chunked_inserts_php('advance_salaries', ['id', 'voucherNo', 'employeeId', 'employeeName', 'amount', 'date', 'walletId', 'walletName', 'reason', 'isDeducted', 'deductedInPayrollMonth', 'createdBy', 'created_at'], $rows);
    }

    // 24. Payroll History
    $sql .= "-- --------------------------------------------------------\n-- Table: payroll_history\n-- --------------------------------------------------------\n";
    $sql .= "DROP TABLE IF EXISTS `payroll_history`;\n";
    $sql .= "CREATE TABLE `payroll_history` (\n";
    $sql .= "  `id` varchar(100) NOT NULL PRIMARY KEY,\n";
    $sql .= "  `payrollMonth` varchar(50) NOT NULL,\n";
    $sql .= "  `employeeId` varchar(50) NOT NULL,\n";
    $sql .= "  `employeeName` varchar(150) NOT NULL,\n";
    $sql .= "  `employeeCode` varchar(50) NOT NULL,\n";
    $sql .= "  `designation` varchar(100) NOT NULL,\n";
    $sql .= "  `baseSalary` decimal(12,2) NOT NULL DEFAULT 0.00,\n";
    $sql .= "  `allowances` decimal(12,2) NOT NULL DEFAULT 0.00,\n";
    $sql .= "  `bonus` decimal(12,2) NOT NULL DEFAULT 0.00,\n";
    $sql .= "  `advanceDeduction` decimal(12,2) NOT NULL DEFAULT 0.00,\n";
    $sql .= "  `fineDeduction` decimal(12,2) NOT NULL DEFAULT 0.00,\n";
    $sql .= "  `grossPay` decimal(12,2) NOT NULL DEFAULT 0.00,\n";
    $sql .= "  `payableAmount` decimal(12,2) NOT NULL DEFAULT 0.00,\n";
    $sql .= "  `paidAmount` decimal(12,2) NOT NULL DEFAULT 0.00,\n";
    $sql .= "  `dueAmount` decimal(12,2) NOT NULL DEFAULT 0.00,\n";
    $sql .= "  `totalPaidSoFar` decimal(12,2) NOT NULL DEFAULT 0.00,\n";
    $sql .= "  `paymentType` varchar(50) DEFAULT NULL,\n";
    $sql .= "  `installmentNo` int(11) DEFAULT 1,\n";
    $sql .= "  `notes` text DEFAULT NULL,\n";
    $sql .= "  `netPay` decimal(12,2) NOT NULL DEFAULT 0.00,\n";
    $sql .= "  `paymentDate` varchar(50) NOT NULL,\n";
    $sql .= "  `walletId` varchar(50) DEFAULT NULL,\n";
    $sql .= "  `walletName` varchar(150) DEFAULT NULL,\n";
    $sql .= "  `status` varchar(50) DEFAULT 'PAID',\n";
    $sql .= "  `voucherNo` varchar(100) NOT NULL,\n";
    $sql .= "  `createdBy` varchar(100) DEFAULT NULL,\n";
    $sql .= "  `created_at` varchar(100) DEFAULT NULL\n";
    $sql .= ") ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;\n\n";

    $payroll = dedupe_rows_by_id($input['payrollHistory'] ?? [], 'pay');
    if (!empty($payroll)) {
        $rows = [];
        foreach ($payroll as $ph) {
            $rows[] = [
                p_esc($ph['id']),
                p_esc($ph['payrollMonth'] ?? ''),
                p_esc($ph['employeeId'] ?? ''),
                p_esc($ph['employeeName'] ?? ''),
                p_esc($ph['employeeCode'] ?? ''),
                p_esc($ph['designation'] ?? ''),
                p_num($ph['baseSalary'] ?? 0),
                p_num($ph['allowances'] ?? 0),
                p_num($ph['bonus'] ?? 0),
                p_num($ph['advanceDeduction'] ?? 0),
                p_num($ph['fineDeduction'] ?? 0),
                p_num($ph['grossPay'] ?? 0),
                p_num($ph['payableAmount'] ?? 0),
                p_num($ph['paidAmount'] ?? 0),
                p_num($ph['dueAmount'] ?? 0),
                p_num($ph['totalPaidSoFar'] ?? 0),
                p_esc($ph['paymentType'] ?? ''),
                p_int($ph['installmentNo'] ?? 1, 1),
                p_esc($ph['notes'] ?? ''),
                p_num($ph['netPay'] ?? 0),
                p_esc($ph['paymentDate'] ?? ''),
                p_esc($ph['walletId'] ?? ''),
                p_esc($ph['walletName'] ?? ''),
                p_esc($ph['status'] ?? 'PAID'),
                p_esc($ph['voucherNo'] ?? ''),
                p_esc($ph['createdBy'] ?? 'Admin'),
                p_esc($ph['createdAt'] ?? ''),
            ];
        }
        $sql .= build_chunked_inserts_php('payroll_history', ['id', 'payrollMonth', 'employeeId', 'employeeName', 'employeeCode', 'designation', 'baseSalary', 'allowances', 'bonus', 'advanceDeduction', 'fineDeduction', 'grossPay', 'payableAmount', 'paidAmount', 'dueAmount', 'totalPaidSoFar', 'paymentType', 'installmentNo', 'notes', 'netPay', 'paymentDate', 'walletId', 'walletName', 'status', 'voucherNo', 'createdBy', 'created_at'], $rows);
    }

    // 25. DayBook Entries
    $sql .= "-- --------------------------------------------------------\n-- Table: daybook_entries\n-- --------------------------------------------------------\n";
    $sql .= "DROP TABLE IF EXISTS `daybook_entries`;\n";
    $sql .= "CREATE TABLE `daybook_entries` (\n";
    $sql .= "  `id` varchar(100) NOT NULL PRIMARY KEY,\n";
    $sql .= "  `voucherNo` varchar(100) NOT NULL,\n";
    $sql .= "  `date` varchar(50) NOT NULL,\n";
    $sql .= "  `type` varchar(50) NOT NULL,\n";
    $sql .= "  `flow` varchar(10) NOT NULL,\n";
    $sql .= "  `partyId` varchar(100) DEFAULT NULL,\n";
    $sql .= "  `partyName` varchar(200) DEFAULT NULL,\n";
    $sql .= "  `partyType` varchar(50) DEFAULT NULL,\n";
    $sql .= "  `amount` decimal(14,2) NOT NULL DEFAULT 0.00,\n";
    $sql .= "  `walletId` varchar(100) DEFAULT NULL,\n";
    $sql .= "  `walletName` varchar(150) DEFAULT NULL,\n";
    $sql .= "  `referenceId` varchar(100) DEFAULT NULL,\n";
    $sql .= "  `referenceNo` varchar(100) DEFAULT NULL,\n";
    $sql .= "  `remarks` text DEFAULT NULL,\n";
    $sql .= "  `createdBy` varchar(100) DEFAULT NULL,\n";
    $sql .= "  `created_at` varchar(100) DEFAULT NULL\n";
    $sql .= ") ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;\n\n";

    $dayBook = dedupe_rows_by_id($input['dayBookEntries'] ?? [], 'db');
    if (!empty($dayBook)) {
        $rows = [];
        foreach ($dayBook as $d) {
            $rows[] = [
                p_esc($d['id']),
                p_esc($d['voucherNo'] ?? ''),
                p_esc($d['date'] ?? ''),
                p_esc($d['type'] ?? ''),
                p_esc($d['flow'] ?? ''),
                p_esc($d['partyId'] ?? ''),
                p_esc($d['partyName'] ?? ''),
                p_esc($d['partyType'] ?? ''),
                p_num($d['amount'] ?? 0),
                p_esc($d['walletId'] ?? ''),
                p_esc($d['walletName'] ?? ''),
                p_esc($d['referenceId'] ?? ''),
                p_esc($d['referenceNo'] ?? ''),
                p_esc($d['remarks'] ?? ''),
                p_esc($d['createdBy'] ?? 'Admin'),
                p_esc($d['createdAt'] ?? ''),
            ];
        }
        $sql .= build_chunked_inserts_php('daybook_entries', ['id', 'voucherNo', 'date', 'type', 'flow', 'partyId', 'partyName', 'partyType', 'amount', 'walletId', 'walletName', 'referenceId', 'referenceNo', 'remarks', 'createdBy', 'created_at'], $rows);
    }

    // 26. Cash Adjustments
    $sql .= "-- --------------------------------------------------------\n-- Table: cash_adjustments\n-- --------------------------------------------------------\n";
    $sql .= "DROP TABLE IF EXISTS `cash_adjustments`;\n";
    $sql .= "CREATE TABLE `cash_adjustments` (\n";
    $sql .= "  `id` varchar(100) NOT NULL PRIMARY KEY,\n";
    $sql .= "  `voucherNo` varchar(100) NOT NULL,\n";
    $sql .= "  `date` varchar(50) NOT NULL,\n";
    $sql .= "  `type` varchar(50) NOT NULL,\n";
    $sql .= "  `amount` decimal(14,2) NOT NULL DEFAULT 0.00,\n";
    $sql .= "  `walletId` varchar(100) NOT NULL,\n";
    $sql .= "  `walletName` varchar(150) DEFAULT NULL,\n";
    $sql .= "  `reason` text DEFAULT NULL,\n";
    $sql .= "  `authorizedBy` varchar(100) DEFAULT NULL,\n";
    $sql .= "  `createdBy` varchar(100) DEFAULT NULL,\n";
    $sql .= "  `created_at` varchar(100) DEFAULT NULL\n";
    $sql .= ") ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;\n\n";

    $cashAdjs = dedupe_rows_by_id($input['cashAdjustments'] ?? [], 'cadj');
    if (!empty($cashAdjs)) {
        $rows = [];
        foreach ($cashAdjs as $ca) {
            $rows[] = [
                p_esc($ca['id']),
                p_esc($ca['voucherNo'] ?? ''),
                p_esc($ca['date'] ?? ''),
                p_esc($ca['type'] ?? ''),
                p_num($ca['amount'] ?? 0),
                p_esc($ca['walletId'] ?? ''),
                p_esc($ca['walletName'] ?? ''),
                p_esc($ca['reason'] ?? ''),
                p_esc($ca['authorizedBy'] ?? ''),
                p_esc($ca['createdBy'] ?? ($ca['authorizedBy'] ?? 'Admin')),
                p_esc($ca['createdAt'] ?? ''),
            ];
        }
        $sql .= build_chunked_inserts_php('cash_adjustments', ['id', 'voucherNo', 'date', 'type', 'amount', 'walletId', 'walletName', 'reason', 'authorizedBy', 'createdBy', 'created_at'], $rows);
    }

    // 27. Expired Return Logs
    $sql .= "-- --------------------------------------------------------\n-- Table: expired_return_logs\n-- --------------------------------------------------------\n";
    $sql .= "DROP TABLE IF EXISTS `expired_return_logs`;\n";
    $sql .= "CREATE TABLE `expired_return_logs` (\n";
    $sql .= "  `id` varchar(100) NOT NULL PRIMARY KEY,\n";
    $sql .= "  `date` varchar(50) NOT NULL,\n";
    $sql .= "  `productId` varchar(50) NOT NULL,\n";
    $sql .= "  `productName` varchar(255) NOT NULL,\n";
    $sql .= "  `sku` varchar(100) NOT NULL,\n";
    $sql .= "  `unit` varchar(50) DEFAULT 'Pcs',\n";
    $sql .= "  `quantity` decimal(12,2) NOT NULL DEFAULT 0.00,\n";
    $sql .= "  `purchasePrice` decimal(12,2) NOT NULL DEFAULT 0.00,\n";
    $sql .= "  `totalValue` decimal(12,2) NOT NULL DEFAULT 0.00,\n";
    $sql .= "  `actionType` varchar(50) NOT NULL,\n";
    $sql .= "  `notes` text DEFAULT NULL,\n";
    $sql .= "  `batchNumber` varchar(100) DEFAULT NULL,\n";
    $sql .= "  `purchaseInvoiceNo` varchar(100) DEFAULT NULL,\n";
    $sql .= "  `expDate` varchar(50) DEFAULT NULL,\n";
    $sql .= "  `createdBy` varchar(100) DEFAULT NULL\n";
    $sql .= ") ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;\n\n";

    $expiredLogs = dedupe_rows_by_id($input['expiredReturnLogs'] ?? [], 'exp');
    if (!empty($expiredLogs)) {
        $rows = [];
        foreach ($expiredLogs as $l) {
            $rows[] = [
                p_esc($l['id']),
                p_esc($l['date'] ?? ''),
                p_esc($l['productId'] ?? ''),
                p_esc($l['productName'] ?? ''),
                p_esc($l['sku'] ?? ''),
                p_esc($l['unit'] ?? 'Pcs'),
                p_num($l['quantity'] ?? 0),
                p_num($l['purchasePrice'] ?? 0),
                p_num($l['totalValue'] ?? 0),
                p_esc($l['actionType'] ?? ''),
                p_esc($l['notes'] ?? ''),
                p_esc($l['batchNumber'] ?? ''),
                p_esc($l['purchaseInvoiceNo'] ?? ''),
                p_esc($l['expDate'] ?? ''),
                p_esc($l['createdBy'] ?? 'Admin'),
            ];
        }
        $sql .= build_chunked_inserts_php('expired_return_logs', ['id', 'date', 'productId', 'productName', 'sku', 'unit', 'quantity', 'purchasePrice', 'totalValue', 'actionType', 'notes', 'batchNumber', 'purchaseInvoiceNo', 'expDate', 'createdBy'], $rows);
    }

    // 28. Activity Logs
    $sql .= "-- --------------------------------------------------------\n-- Table: activity_logs\n-- --------------------------------------------------------\n";
    $sql .= "DROP TABLE IF EXISTS `activity_logs`;\n";
    $sql .= "CREATE TABLE `activity_logs` (\n";
    $sql .= "  `id` varchar(100) NOT NULL PRIMARY KEY,\n";
    $sql .= "  `timestamp` varchar(50) NOT NULL,\n";
    $sql .= "  `userId` varchar(50) DEFAULT NULL,\n";
    $sql .= "  `userName` varchar(150) DEFAULT NULL,\n";
    $sql .= "  `role` varchar(50) DEFAULT NULL,\n";
    $sql .= "  `action` varchar(100) NOT NULL,\n";
    $sql .= "  `module` varchar(100) NOT NULL,\n";
    $sql .= "  `details` text DEFAULT NULL,\n";
    $sql .= "  `ipAddress` varchar(50) DEFAULT NULL,\n";
    $sql .= "  `metadata_json` longtext DEFAULT NULL,\n";
    $sql .= "  `created_at` timestamp DEFAULT CURRENT_TIMESTAMP\n";
    $sql .= ") ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;\n\n";

    $actLogs = dedupe_rows_by_id($input['activityLogs'] ?? [], 'act');
    if (!empty($actLogs)) {
        $rows = [];
        foreach ($actLogs as $al) {
            $meta = [
                'targetId' => $al['targetId'] ?? null,
                'targetName' => $al['targetName'] ?? null,
                'severity' => $al['severity'] ?? null,
                'location' => $al['location'] ?? null,
                'device' => $al['device'] ?? null,
            ];
            $rows[] = [
                p_esc($al['id']),
                p_esc($al['timestamp'] ?? ''),
                p_esc($al['userId'] ?? ''),
                p_esc($al['userName'] ?? ''),
                p_esc($al['role'] ?? ''),
                p_esc($al['actionType'] ?? ($al['action'] ?? '')),
                p_esc($al['title'] ?? ($al['module'] ?? '')),
                p_esc($al['description'] ?? ($al['details'] ?? '')),
                p_esc($al['ip'] ?? ($al['ipAddress'] ?? '127.0.0.1')),
                p_esc($meta),
            ];
        }
        $sql .= build_chunked_inserts_php('activity_logs', ['id', 'timestamp', 'userId', 'userName', 'role', 'action', 'module', 'details', 'ipAddress', 'metadata_json'], $rows);
    }

    // 29. SMS Config
    $sql .= "-- --------------------------------------------------------\n-- Table: sms_config\n-- --------------------------------------------------------\n";
    $sql .= "DROP TABLE IF EXISTS `sms_config`;\n";
    $sql .= "CREATE TABLE `sms_config` (\n";
    $sql .= "  `id` varchar(100) NOT NULL PRIMARY KEY,\n";
    $sql .= "  `enabled` tinyint(1) NOT NULL DEFAULT 0,\n";
    $sql .= "  `provider` varchar(100) NOT NULL,\n";
    $sql .= "  `apiUrl` text DEFAULT NULL,\n";
    $sql .= "  `apiKey` text DEFAULT NULL,\n";
    $sql .= "  `senderId` varchar(100) DEFAULT NULL,\n";
    $sql .= "  `username` varchar(150) DEFAULT NULL,\n";
    $sql .= "  `password` varchar(150) DEFAULT NULL,\n";
    $sql .= "  `clientId` varchar(150) DEFAULT NULL,\n";
    $sql .= "  `httpMethod` varchar(20) DEFAULT 'GET',\n";
    $sql .= "  `requestFormat` varchar(50) DEFAULT 'json',\n";
    $sql .= "  `customProviders_json` longtext DEFAULT NULL,\n";
    $sql .= "  `customToParam` varchar(100) DEFAULT NULL,\n";
    $sql .= "  `customMsgParam` varchar(100) DEFAULT NULL,\n";
    $sql .= "  `customKeyParam` varchar(100) DEFAULT NULL,\n";
    $sql .= "  `customSenderParam` varchar(100) DEFAULT NULL,\n";
    $sql .= "  `customUserParam` varchar(100) DEFAULT NULL,\n";
    $sql .= "  `customPassParam` varchar(100) DEFAULT NULL,\n";
    $sql .= "  `customHeaders` text DEFAULT NULL,\n";
    $sql .= "  `autoSendOnSale` tinyint(1) DEFAULT 1,\n";
    $sql .= "  `autoSendOnPaymentIn` tinyint(1) DEFAULT 1,\n";
    $sql .= "  `autoSendOnInstallmentReminder` tinyint(1) DEFAULT 1,\n";
    $sql .= "  `autoSendOnWarrantyResolved` tinyint(1) DEFAULT 1,\n";
    $sql .= "  `saleTemplate` text DEFAULT NULL,\n";
    $sql .= "  `paymentInTemplate` text DEFAULT NULL,\n";
    $sql .= "  `dueReminderTemplate` text DEFAULT NULL,\n";
    $sql .= "  `warrantyResolvedTemplate` text DEFAULT NULL\n";
    $sql .= ") ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;\n\n";

    if (isset($input['smsConfig']) && is_array($input['smsConfig'])) {
        $sc = $input['smsConfig'];
        $sql .= "INSERT INTO `sms_config` (`id`, `enabled`, `provider`, `apiUrl`, `apiKey`, `senderId`, `username`, `password`, `clientId`, `httpMethod`, `requestFormat`, `customProviders_json`, `customToParam`, `customMsgParam`, `customKeyParam`, `customSenderParam`, `customUserParam`, `customPassParam`, `customHeaders`, `autoSendOnSale`, `autoSendOnPaymentIn`, `autoSendOnInstallmentReminder`, `autoSendOnWarrantyResolved`, `saleTemplate`, `paymentInTemplate`, `dueReminderTemplate`, `warrantyResolvedTemplate`) VALUES (" .
            "'main_sms_config', " .
            (!empty($sc['enabled']) ? '1' : '0') . ", " .
            p_esc($sc['provider'] ?? 'onnorokom') . ", " .
            p_esc($sc['apiUrl'] ?? '') . ", " .
            p_esc($sc['apiKey'] ?? '') . ", " .
            p_esc($sc['senderId'] ?? '') . ", " .
            p_esc($sc['username'] ?? '') . ", " .
            p_esc($sc['password'] ?? '') . ", " .
            p_esc($sc['clientId'] ?? '') . ", " .
            p_esc($sc['httpMethod'] ?? 'GET') . ", " .
            p_esc($sc['requestFormat'] ?? 'json') . ", " .
            p_esc($sc['customProviders'] ?? []) . ", " .
            p_esc($sc['customToParam'] ?? '') . ", " .
            p_esc($sc['customMsgParam'] ?? '') . ", " .
            p_esc($sc['customKeyParam'] ?? '') . ", " .
            p_esc($sc['customSenderParam'] ?? '') . ", " .
            p_esc($sc['customUserParam'] ?? '') . ", " .
            p_esc($sc['customPassParam'] ?? '') . ", " .
            p_esc($sc['customHeaders'] ?? '') . ", " .
            (($sc['autoSendOnSale'] ?? true) ? '1' : '0') . ", " .
            (($sc['autoSendOnPaymentIn'] ?? true) ? '1' : '0') . ", " .
            (($sc['autoSendOnInstallmentReminder'] ?? true) ? '1' : '0') . ", " .
            (($sc['autoSendOnWarrantyResolved'] ?? true) ? '1' : '0') . ", " .
            p_esc($sc['saleTemplate'] ?? '') . ", " .
            p_esc($sc['paymentInTemplate'] ?? '') . ", " .
            p_esc($sc['dueReminderTemplate'] ?? '') . ", " .
            p_esc($sc['warrantyResolvedTemplate'] ?? '') . ");\n\n";
    }

    // 30. SMS Logs
    $sql .= "-- --------------------------------------------------------\n-- Table: sms_logs\n-- --------------------------------------------------------\n";
    $sql .= "DROP TABLE IF EXISTS `sms_logs`;\n";
    $sql .= "CREATE TABLE `sms_logs` (\n";
    $sql .= "  `id` varchar(100) NOT NULL PRIMARY KEY,\n";
    $sql .= "  `recipientPhone` varchar(50) NOT NULL,\n";
    $sql .= "  `recipientName` varchar(150) DEFAULT NULL,\n";
    $sql .= "  `message` text NOT NULL,\n";
    $sql .= "  `type` varchar(50) NOT NULL,\n";
    $sql .= "  `status` varchar(50) NOT NULL,\n";
    $sql .= "  `responseDetails` text DEFAULT NULL,\n";
    $sql .= "  `date` varchar(50) NOT NULL,\n";
    $sql .= "  `time` varchar(50) DEFAULT NULL,\n";
    $sql .= "  `created_at` timestamp DEFAULT CURRENT_TIMESTAMP\n";
    $sql .= ") ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;\n\n";

    $smsLogs = dedupe_rows_by_id($input['smsLogs'] ?? [], 'sms');
    if (!empty($smsLogs)) {
        $rows = [];
        foreach ($smsLogs as $sl) {
            $rows[] = [
                p_esc($sl['id']),
                p_esc($sl['recipientPhone'] ?? ''),
                p_esc($sl['recipientName'] ?? ''),
                p_esc($sl['message'] ?? ''),
                p_esc($sl['type'] ?? 'TEST'),
                p_esc($sl['status'] ?? 'SENT'),
                p_esc($sl['responseDetails'] ?? ''),
                p_esc($sl['date'] ?? ''),
                p_esc($sl['time'] ?? ''),
            ];
        }
        $sql .= build_chunked_inserts_php('sms_logs', ['id', 'recipientPhone', 'recipientName', 'message', 'type', 'status', 'responseDetails', 'date', 'time'], $rows);
    }

    // 31. Warranty Policies
    $sql .= "-- --------------------------------------------------------\n-- Table: warranty_policies\n-- --------------------------------------------------------\n";
    $sql .= "DROP TABLE IF EXISTS `warranty_policies`;\n";
    $sql .= "CREATE TABLE `warranty_policies` (\n";
    $sql .= "  `id` varchar(100) NOT NULL PRIMARY KEY,\n";
    $sql .= "  `name` varchar(150) NOT NULL,\n";
    $sql .= "  `nameBn` varchar(150) DEFAULT NULL,\n";
    $sql .= "  `duration` int(11) NOT NULL DEFAULT 1,\n";
    $sql .= "  `durationUnit` varchar(50) NOT NULL DEFAULT 'MONTHS',\n";
    $sql .= "  `terms` text DEFAULT NULL,\n";
    $sql .= "  `type` varchar(50) NOT NULL DEFAULT 'REPAIR',\n";
    $sql .= "  `isDefault` tinyint(1) DEFAULT 0,\n";
    $sql .= "  `created_at` timestamp DEFAULT CURRENT_TIMESTAMP\n";
    $sql .= ") ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;\n\n";

    $wPolicies = dedupe_rows_by_id($input['warrantyPolicies'] ?? [], 'wp');
    if (!empty($wPolicies)) {
        $rows = [];
        foreach ($wPolicies as $wp) {
            $rows[] = [
                p_esc($wp['id']),
                p_esc($wp['name'] ?? ''),
                p_esc($wp['nameBn'] ?? ''),
                p_int($wp['duration'] ?? 1, 1),
                p_esc($wp['durationUnit'] ?? 'MONTHS'),
                p_esc($wp['terms'] ?? ''),
                p_esc($wp['type'] ?? 'REPAIR'),
                !empty($wp['isDefault']) ? '1' : '0',
            ];
        }
        $sql .= build_chunked_inserts_php('warranty_policies', ['id', 'name', 'nameBn', 'duration', 'durationUnit', 'terms', 'type', 'isDefault'], $rows);
    }

    // 32. Warranty Records
    $sql .= "-- --------------------------------------------------------\n-- Table: warranty_records\n-- --------------------------------------------------------\n";
    $sql .= "DROP TABLE IF EXISTS `warranty_records`;\n";
    $sql .= "CREATE TABLE `warranty_records` (\n";
    $sql .= "  `id` varchar(100) NOT NULL PRIMARY KEY,\n";
    $sql .= "  `warrantyCode` varchar(100) NOT NULL,\n";
    $sql .= "  `invoiceId` varchar(50) NOT NULL,\n";
    $sql .= "  `invoiceNumber` varchar(100) NOT NULL,\n";
    $sql .= "  `saleDate` varchar(50) NOT NULL,\n";
    $sql .= "  `productId` varchar(50) NOT NULL,\n";
    $sql .= "  `productName` varchar(255) NOT NULL,\n";
    $sql .= "  `sku` varchar(100) NOT NULL,\n";
    $sql .= "  `serialNumber` varchar(100) NOT NULL,\n";
    $sql .= "  `customerId` varchar(50) NOT NULL,\n";
    $sql .= "  `customerName` varchar(200) NOT NULL,\n";
    $sql .= "  `customerPhone` varchar(50) NOT NULL,\n";
    $sql .= "  `warrantyType` varchar(50) NOT NULL,\n";
    $sql .= "  `duration` int(11) NOT NULL DEFAULT 12,\n";
    $sql .= "  `durationUnit` varchar(50) NOT NULL DEFAULT 'MONTHS',\n";
    $sql .= "  `startDate` varchar(50) NOT NULL,\n";
    $sql .= "  `expiryDate` varchar(50) NOT NULL,\n";
    $sql .= "  `status` varchar(50) NOT NULL DEFAULT 'ACTIVE',\n";
    $sql .= "  `terms` text DEFAULT NULL,\n";
    $sql .= "  `notes` text DEFAULT NULL,\n";
    $sql .= "  `createdBy` varchar(100) DEFAULT NULL,\n";
    $sql .= "  `createdAt` varchar(50) DEFAULT NULL\n";
    $sql .= ") ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;\n\n";

    $wRecords = dedupe_rows_by_id($input['warrantyRecords'] ?? [], 'wr');
    if (!empty($wRecords)) {
        $rows = [];
        foreach ($wRecords as $wr) {
            $rows[] = [
                p_esc($wr['id']),
                p_esc($wr['warrantyCode'] ?? ''),
                p_esc($wr['invoiceId'] ?? ''),
                p_esc($wr['invoiceNumber'] ?? ''),
                p_esc($wr['saleDate'] ?? ''),
                p_esc($wr['productId'] ?? ''),
                p_esc($wr['productName'] ?? ''),
                p_esc($wr['sku'] ?? ''),
                p_esc($wr['serialNumber'] ?? ''),
                p_esc($wr['customerId'] ?? ''),
                p_esc($wr['customerName'] ?? ''),
                p_esc($wr['customerPhone'] ?? ''),
                p_esc($wr['warrantyType'] ?? 'REPAIR'),
                p_int($wr['duration'] ?? 12, 12),
                p_esc($wr['durationUnit'] ?? 'MONTHS'),
                p_esc($wr['startDate'] ?? ''),
                p_esc($wr['expiryDate'] ?? ''),
                p_esc($wr['status'] ?? 'ACTIVE'),
                p_esc($wr['terms'] ?? ''),
                p_esc($wr['notes'] ?? ''),
                p_esc($wr['createdBy'] ?? 'Admin'),
                p_esc($wr['createdAt'] ?? ''),
            ];
        }
        $sql .= build_chunked_inserts_php('warranty_records', ['id', 'warrantyCode', 'invoiceId', 'invoiceNumber', 'saleDate', 'productId', 'productName', 'sku', 'serialNumber', 'customerId', 'customerName', 'customerPhone', 'warrantyType', 'duration', 'durationUnit', 'startDate', 'expiryDate', 'status', 'terms', 'notes', 'createdBy', 'createdAt'], $rows);
    }

    // 33. Warranty Claims
    $sql .= "-- --------------------------------------------------------\n-- Table: warranty_claims\n-- --------------------------------------------------------\n";
    $sql .= "DROP TABLE IF EXISTS `warranty_claims`;\n";
    $sql .= "CREATE TABLE `warranty_claims` (\n";
    $sql .= "  `id` varchar(100) NOT NULL PRIMARY KEY,\n";
    $sql .= "  `claimTicketNo` varchar(100) NOT NULL,\n";
    $sql .= "  `warrantyRecordId` varchar(50) DEFAULT NULL,\n";
    $sql .= "  `invoiceNumber` varchar(100) NOT NULL,\n";
    $sql .= "  `productId` varchar(50) NOT NULL,\n";
    $sql .= "  `productName` varchar(255) NOT NULL,\n";
    $sql .= "  `serialNumber` varchar(100) NOT NULL,\n";
    $sql .= "  `customerId` varchar(50) NOT NULL,\n";
    $sql .= "  `customerName` varchar(200) NOT NULL,\n";
    $sql .= "  `customerPhone` varchar(50) NOT NULL,\n";
    $sql .= "  `issueDescription` text NOT NULL,\n";
    $sql .= "  `physicalCondition` text DEFAULT NULL,\n";
    $sql .= "  `claimDate` varchar(50) NOT NULL,\n";
    $sql .= "  `expectedReturnDate` varchar(50) DEFAULT NULL,\n";
    $sql .= "  `status` varchar(50) NOT NULL DEFAULT 'RECEIVED',\n";
    $sql .= "  `claimType` varchar(50) NOT NULL DEFAULT 'REPAIR',\n";
    $sql .= "  `repairCost` decimal(12,2) NOT NULL DEFAULT 0.00,\n";
    $sql .= "  `customerCharge` decimal(12,2) NOT NULL DEFAULT 0.00,\n";
    $sql .= "  `replacementSerialNumber` varchar(100) DEFAULT NULL,\n";
    $sql .= "  `supplierId` varchar(50) DEFAULT NULL,\n";
    $sql .= "  `supplierName` varchar(200) DEFAULT NULL,\n";
    $sql .= "  `technicianNotes` text DEFAULT NULL,\n";
    $sql .= "  `actionsHistory_json` longtext DEFAULT NULL,\n";
    $sql .= "  `createdBy` varchar(100) DEFAULT NULL,\n";
    $sql .= "  `createdAt` varchar(50) DEFAULT NULL\n";
    $sql .= ") ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;\n\n";

    $wClaims = dedupe_rows_by_id($input['warrantyClaims'] ?? [], 'wc');
    if (!empty($wClaims)) {
        $rows = [];
        foreach ($wClaims as $wc) {
            $rows[] = [
                p_esc($wc['id']),
                p_esc($wc['claimTicketNo'] ?? ''),
                p_esc($wc['warrantyRecordId'] ?? ''),
                p_esc($wc['invoiceNumber'] ?? ''),
                p_esc($wc['productId'] ?? ''),
                p_esc($wc['productName'] ?? ''),
                p_esc($wc['serialNumber'] ?? ''),
                p_esc($wc['customerId'] ?? ''),
                p_esc($wc['customerName'] ?? ''),
                p_esc($wc['customerPhone'] ?? ''),
                p_esc($wc['issueDescription'] ?? ''),
                p_esc($wc['physicalCondition'] ?? ''),
                p_esc($wc['claimDate'] ?? ''),
                p_esc($wc['expectedReturnDate'] ?? ''),
                p_esc($wc['status'] ?? 'RECEIVED'),
                p_esc($wc['claimType'] ?? 'REPAIR'),
                p_num($wc['repairCost'] ?? 0),
                p_num($wc['customerCharge'] ?? 0),
                p_esc($wc['replacementSerialNumber'] ?? ''),
                p_esc($wc['supplierId'] ?? ''),
                p_esc($wc['supplierName'] ?? ''),
                p_esc($wc['technicianNotes'] ?? ''),
                p_esc($wc['actionsHistory'] ?? []),
                p_esc($wc['createdBy'] ?? 'Admin'),
                p_esc($wc['createdAt'] ?? ''),
            ];
        }
        $sql .= build_chunked_inserts_php('warranty_claims', ['id', 'claimTicketNo', 'warrantyRecordId', 'invoiceNumber', 'productId', 'productName', 'serialNumber', 'customerId', 'customerName', 'customerPhone', 'issueDescription', 'physicalCondition', 'claimDate', 'expectedReturnDate', 'status', 'claimType', 'repairCost', 'customerCharge', 'replacementSerialNumber', 'supplierId', 'supplierName', 'technicianNotes', 'actionsHistory_json', 'createdBy', 'createdAt'], $rows);
    }

    $sql .= "SET FOREIGN_KEY_CHECKS = 1;\n";
    $sql .= "-- End of DokanPro Enterprise ERP Database Dump\n";
    return $sql;
}

$action = isset($_GET['action']) ? $_GET['action'] : 'health';

switch ($action) {
    case 'health':
        $primarySnapshot = $storageDir . '/erp_data_snapshot.json';
        $legacySnapshot = __DIR__ . '/erp_data_snapshot.json';
        $backupsList = is_dir($backupsDir) ? @glob($backupsDir . '/*.json') : [];
        $best = load_best_snapshot($pdo, $storageDir, $externalStorageDir, __DIR__);

        $sqlCandidates = array_filter([
            $storageDir . '/database.sql',
            $externalStorageDir ? ($externalStorageDir . '/database.sql') : null,
            __DIR__ . '/database.sql',
        ]);
        $activeSqlPath = null;
        $bestSqlMtime = -1;
        foreach ($sqlCandidates as $cand) {
            if ($cand && file_exists($cand)) {
                $mt = (int)@filemtime($cand);
                if ($mt >= $bestSqlMtime) {
                    $bestSqlMtime = $mt;
                    $activeSqlPath = $cand;
                }
            }
        }
        $sqlWritable = is_writable($storageDir) || is_writable(__DIR__);

        echo safe_json_encode([
            'status' => 'online',
            'app' => 'DokanPro Enterprise ERP API',
            'version' => '5.2.0',
            'developer' => 'Md. Tarikul Islam (Phone: 01312305225, Sherpur, Sadar, Sherpur)',
            'db_connected' => $dbConnected,
            'db_error' => $dbError,
            'sql_file_connected' => ($activeSqlPath !== null || $sqlWritable),
            'sql_file_exists' => ($activeSqlPath !== null),
            'sql_file_size' => $activeSqlPath ? (int)@filesize($activeSqlPath) : 0,
            'sql_file_updated_at' => ($activeSqlPath && $bestSqlMtime > 0) ? date('Y-m-d H:i:s', $bestSqlMtime) : null,
            'storage_protected' => is_dir($storageDir) && is_writable($storageDir),
            'external_backup_active' => $externalStorageDir !== null && is_dir($externalStorageDir),
            'active_snapshot_source' => $best['source'],
            'has_snapshot' => file_exists($primarySnapshot) || file_exists($legacySnapshot) || !empty($best['data']),
            'last_updated_epoch' => (int)($best['data']['lastUpdatedEpoch'] ?? 0),
            'record_count' => count_business_records($best['data']),
            'backup_count' => is_array($backupsList) ? count($backupsList) : 0,
            'server_time' => date('Y-m-d H:i:s')
        ]);
        break;

    case 'sync_all':
        if (($_SERVER['REQUEST_METHOD'] ?? 'GET') === 'POST') {
            $rawInput = file_get_contents('php://input');
            $input = json_decode($rawInput, true);
            if (!$input || !is_array($input)) {
                echo safe_json_encode(['success' => false, 'message' => 'Invalid JSON payload received']);
                exit();
            }
            if (isset($input['data']) && is_array($input['data']) && !isset($input['products'])) {
                $input = array_merge($input['data'], $input);
            }

            // Multi-device smart union merge function with deletion support
            $mergeEntities = function($existingList, $incomingList, $deletedIds = []) {
                if (!is_array($existingList) && !is_array($incomingList)) return [];
                $delSet = array_flip(array_map('strval', is_array($deletedIds) ? $deletedIds : []));
                if (!is_array($existingList)) {
                    return array_values(array_filter(is_array($incomingList) ? $incomingList : [], function($i) use ($delSet) {
                        return is_array($i) && !isset($delSet[(string)($i['id'] ?? '')]);
                    }));
                }
                if (!is_array($incomingList) || empty($incomingList)) {
                    return array_values(array_filter($existingList, function($i) use ($delSet) {
                        return is_array($i) && !isset($delSet[(string)($i['id'] ?? '')]);
                    }));
                }

                $map = [];
                foreach ($existingList as $item) {
                    if (is_array($item) && isset($item['id'])) {
                        $id = (string)$item['id'];
                        if (!isset($delSet[$id])) {
                            $map[$id] = $item;
                        }
                    }
                }
                foreach ($incomingList as $item) {
                    if (is_array($item) && isset($item['id'])) {
                        $id = (string)$item['id'];
                        if (!isset($delSet[$id])) {
                            $map[$id] = isset($map[$id]) ? array_merge($map[$id], $item) : $item;
                        }
                    }
                }
                return array_values($map);
            };

            $changedKeysRaw = $input['changedKeys'] ?? ($input['data']['changedKeys'] ?? null);
            $changedSet = null;

            unset($input['sourceClientId'], $input['changedKeys'], $input['baseServerEpoch']);
            if (isset($input['data']) && is_array($input['data'])) {
                unset($input['data']['sourceClientId'], $input['data']['changedKeys'], $input['data']['baseServerEpoch']);
            }

            $isResetWipe = !empty($input['is_reset_wipe']) || !empty($input['data']['is_reset_wipe']) || !empty($_GET['is_reset_wipe']);

            $bestLoaded = load_best_snapshot($pdo, $storageDir, $externalStorageDir, __DIR__);
            $existing = (!$isResetWipe && is_array($bestLoaded['data'])) ? $bestLoaded['data'] : [];

            if (!$isResetWipe && !empty($existing) && is_array($changedKeysRaw) && count($changedKeysRaw) > 0) {
                $changedSet = array_flip(array_map('strval', $changedKeysRaw));
            }

            if ($isResetWipe) {
                if (!empty($bestLoaded['data']) && is_dir($backupsDir)) {
                    @file_put_contents(
                        $backupsDir . '/pre_wipe_' . date('Y-m-d_His') . '.json',
                        safe_json_encode($bestLoaded['data'], true)
                    );
                }

                $input['is_reset_wipe'] = false;
                if (isset($input['data']) && is_array($input['data'])) {
                    $input['data']['is_reset_wipe'] = false;
                }
                $input['products'] = is_array($input['products'] ?? null) ? $input['products'] : [];
                $input['saleInvoices'] = is_array($input['saleInvoices'] ?? null) ? $input['saleInvoices'] : [];
                $input['purchaseInvoices'] = is_array($input['purchaseInvoices'] ?? null) ? $input['purchaseInvoices'] : [];
                $input['parties'] = is_array($input['parties'] ?? null) ? $input['parties'] : [];
                $input['salesOrders'] = is_array($input['salesOrders'] ?? null) ? $input['salesOrders'] : [];
                $input['deletedProductIds'] = [];
                $input['deletedSaleInvoices'] = [];
                $input['deletedPurchaseInvoices'] = [];
                $input['deletedEntityIds'] = [];
                $input['lastUpdatedEpoch'] = max(now_epoch_ms(), isset($input['lastUpdatedEpoch']) ? (int)$input['lastUpdatedEpoch'] : 0);
            } else {
                $existingSettings = isset($existing['companySettings']) && is_array($existing['companySettings']) ? $existing['companySettings'] : [];
                $incomingSettings = (!$changedSet || isset($changedSet['companySettings']))
                    ? (isset($input['companySettings']) && is_array($input['companySettings']) ? $input['companySettings'] : [])
                    : [];
                $mergedSettings = array_merge($existingSettings, $incomingSettings);
                if (!empty($incomingSettings['companyName']) && empty($mergedSettings['name'])) {
                    $mergedSettings['name'] = $incomingSettings['companyName'];
                }
                foreach (['name', 'phone', 'address', 'email', 'logoUrl'] as $reqField) {
                    if (empty($mergedSettings[$reqField]) && !empty($existingSettings[$reqField])) {
                        $mergedSettings[$reqField] = $existingSettings[$reqField];
                    }
                }

                $existingTombstones = isset($existing['deletedEntityIds']) && is_array($existing['deletedEntityIds']) ? $existing['deletedEntityIds'] : [];
                $incomingTombstones = isset($input['deletedEntityIds']) && is_array($input['deletedEntityIds']) ? $input['deletedEntityIds'] : [];
                $mergedTombstones = [];
                $allTombKeys = array_unique(array_merge(array_keys($existingTombstones), array_keys($incomingTombstones)));
                foreach ($allTombKeys as $tk) {
                    $exList = isset($existingTombstones[$tk]) && is_array($existingTombstones[$tk]) ? array_map('strval', $existingTombstones[$tk]) : [];
                    $inList = isset($incomingTombstones[$tk]) && is_array($incomingTombstones[$tk]) ? array_map('strval', $incomingTombstones[$tk]) : [];
                    $combined = array_values(array_unique(array_filter(array_merge($exList, $inList))));
                    if (!empty($combined)) {
                        $mergedTombstones[$tk] = $combined;
                    }
                }
                $input['deletedEntityIds'] = $mergedTombstones;

                $deletedSaleIds = array_values(array_unique(array_filter(array_merge(
                    $mergedTombstones['saleInvoices'] ?? [],
                    isset($existing['deletedSaleInvoices']) && is_array($existing['deletedSaleInvoices']) ? array_column($existing['deletedSaleInvoices'], 'originalInvoiceId') : [],
                    isset($existing['deletedSaleInvoices']) && is_array($existing['deletedSaleInvoices']) ? array_column($existing['deletedSaleInvoices'], 'id') : [],
                    isset($input['deletedSaleInvoices']) && is_array($input['deletedSaleInvoices']) ? array_column($input['deletedSaleInvoices'], 'originalInvoiceId') : [],
                    isset($input['deletedSaleInvoices']) && is_array($input['deletedSaleInvoices']) ? array_column($input['deletedSaleInvoices'], 'id') : []
                ))));

                $deletedPurchaseIds = array_values(array_unique(array_filter(array_merge(
                    $mergedTombstones['purchaseInvoices'] ?? [],
                    isset($existing['deletedPurchaseInvoices']) && is_array($existing['deletedPurchaseInvoices']) ? array_column($existing['deletedPurchaseInvoices'], 'originalPurchaseId') : [],
                    isset($existing['deletedPurchaseInvoices']) && is_array($existing['deletedPurchaseInvoices']) ? array_column($existing['deletedPurchaseInvoices'], 'id') : [],
                    isset($input['deletedPurchaseInvoices']) && is_array($input['deletedPurchaseInvoices']) ? array_column($input['deletedPurchaseInvoices'], 'originalPurchaseId') : [],
                    isset($input['deletedPurchaseInvoices']) && is_array($input['deletedPurchaseInvoices']) ? array_column($input['deletedPurchaseInvoices'], 'id') : []
                ))));

                $deletedProductIds = array_values(array_unique(array_filter(array_merge(
                    $mergedTombstones['products'] ?? [],
                    isset($existing['deletedProductIds']) && is_array($existing['deletedProductIds']) ? $existing['deletedProductIds'] : [],
                    isset($input['deletedProductIds']) && is_array($input['deletedProductIds']) ? $input['deletedProductIds'] : []
                ))));

                $collectionsToMerge = [
                    'categories', 'parties', 'wallets',
                    'deletedSaleInvoices', 'saleReturns', 'deletedPurchaseInvoices',
                    'purchaseReturns', 'purchaseOrders', 'quotations', 'salesOrders', 'expiredReturnLogs',
                    'installmentSchemes', 'employees', 'employeeAttendances', 'advanceSalaries', 'payrollHistory',
                    'expenseCategories', 'expenseVouchers', 'dayBookEntries', 'cashAdjustments',
                    'activityLogs', 'users', 'warrantyPolicies', 'warrantyRecords',
                    'warrantyClaims', 'smsLogs', 'diseaseMaster', 'diseaseCategories'
                ];

                $input['products'] = $mergeEntities(
                    isset($existing['products']) ? $existing['products'] : [],
                    (!$changedSet || isset($changedSet['products'])) ? (isset($input['products']) ? $input['products'] : []) : [],
                    $deletedProductIds
                );
                $input['deletedProductIds'] = $deletedProductIds;

                $input['saleInvoices'] = $mergeEntities(
                    isset($existing['saleInvoices']) ? $existing['saleInvoices'] : [],
                    (!$changedSet || isset($changedSet['saleInvoices'])) ? (isset($input['saleInvoices']) ? $input['saleInvoices'] : []) : [],
                    $deletedSaleIds
                );

                $input['purchaseInvoices'] = $mergeEntities(
                    isset($existing['purchaseInvoices']) ? $existing['purchaseInvoices'] : [],
                    (!$changedSet || isset($changedSet['purchaseInvoices'])) ? (isset($input['purchaseInvoices']) ? $input['purchaseInvoices'] : []) : [],
                    $deletedPurchaseIds
                );

                foreach ($collectionsToMerge as $key) {
                    $existCol = isset($existing[$key]) ? $existing[$key] : [];
                    $inCol = (!$changedSet || isset($changedSet[$key])) ? (isset($input[$key]) ? $input[$key] : []) : [];
                    $tombForKey = $mergedTombstones[$key] ?? [];
                    $input[$key] = $mergeEntities($existCol, $inCol, $tombForKey);
                }

                $input['smsConfig'] = (!$changedSet || isset($changedSet['smsConfig']))
                    ? array_merge(
                        isset($existing['smsConfig']) && is_array($existing['smsConfig']) ? $existing['smsConfig'] : [],
                        isset($input['smsConfig']) && is_array($input['smsConfig']) ? $input['smsConfig'] : []
                    )
                    : (isset($existing['smsConfig']) && is_array($existing['smsConfig']) ? $existing['smsConfig'] : []);

                if ($changedSet) {
                    if (!isset($changedSet['language']) && isset($existing['language'])) {
                        $input['language'] = $existing['language'];
                    }
                    if (!isset($changedSet['theme']) && isset($existing['theme'])) {
                        $input['theme'] = $existing['theme'];
                    }
                }

                $input['companySettings'] = $mergedSettings;
                $existingEpoch = isset($existing['lastUpdatedEpoch']) ? (int)$existing['lastUpdatedEpoch'] : 0;
                $input['lastUpdatedEpoch'] = max(
                    now_epoch_ms(),
                    isset($input['lastUpdatedEpoch']) ? (int)$input['lastUpdatedEpoch'] : 0,
                    $existingEpoch + 1
                );
            }

            // 1. Save merged state snapshot across all persistent locations & MySQL erp_state_store
            $epoch = (int)($input['lastUpdatedEpoch'] ?? now_epoch_ms());
            $jsonStr = safe_json_encode($input, true);
            save_snapshot_everywhere($pdo, $jsonStr, $storageDir, $backupsDir, $externalStorageDir, __DIR__, $epoch, $isResetWipe);

            // 2. Generate complete 34-table MySQL database.sql & write everywhere
            $sqlContent = generate_full_sql_dump_php($input);
            $sqlFileWritten = write_database_sql_everywhere($sqlContent, $storageDir, $externalStorageDir, __DIR__);

            // 3. Persist all relational tables cleanly into MySQL statement-by-statement
            $sqlExec = execute_sql_dump_on_pdo($pdo, $sqlContent);
            $dbSynced = $sqlExec['synced'];
            if (!$dbSynced && !empty($sqlExec['error'])) {
                $dbError = $sqlExec['error'];
            }

            echo safe_json_encode([
                'success' => true,
                'message' => 'All ERP data synced, protected snapshot saved, and MySQL/database.sql updated successfully.',
                'db_synced' => $dbSynced,
                'sql_file_synced' => $sqlFileWritten,
                'db_error' => $dbError,
                'sql_statements_executed' => $sqlExec['executed'],
                'sql_statements_failed' => $sqlExec['failed'],
                'storage_protected' => true,
                'lastUpdatedEpoch' => $input['lastUpdatedEpoch'],
                'updated_at' => date('Y-m-d H:i:s'),
                'data' => $input
            ]);
        } else {
            // GET: Return best authoritative snapshot across MySQL + erp_storage + off-webroot + legacy
            $best = load_best_snapshot($pdo, $storageDir, $externalStorageDir, __DIR__);
            $resolved = $best['data'];

            if (!empty($resolved)) {
                $primarySnapshot = $storageDir . '/erp_data_snapshot.json';
                if (!file_exists($primarySnapshot) || $best['source'] === 'mysql_state_store' || $best['source'] === 'external_storage') {
                    $healedJson = safe_json_encode($resolved, true);
                    @file_put_contents($primarySnapshot, $healedJson, LOCK_EX);
                }

                $responsePayload = array_merge($resolved, [
                    'success' => true,
                    'data' => $resolved,
                    'source' => $best['source'],
                    'lastUpdatedEpoch' => (int)($resolved['lastUpdatedEpoch'] ?? now_epoch_ms()),
                    'updated_at' => date('Y-m-d H:i:s'),
                ]);
                echo safe_json_encode($responsePayload);
            } else {
                echo safe_json_encode(['success' => true, 'data' => null, 'empty' => true]);
            }
        }
        break;

    case 'sync_activity':
        if (($_SERVER['REQUEST_METHOD'] ?? 'GET') !== 'POST') {
            http_response_code(405);
            echo safe_json_encode(['success' => false, 'message' => 'Method not allowed']);
            break;
        }
        $rawInput = file_get_contents('php://input');
        $body = json_decode($rawInput, true);
        $log = is_array($body['activityLog'] ?? null) ? $body['activityLog'] : null;
        if (!$log || empty($log['id']) || empty($log['actionType'])) {
            http_response_code(400);
            echo safe_json_encode(['success' => false, 'message' => 'Invalid activityLog payload']);
            break;
        }
        $best = load_best_snapshot($pdo, $storageDir, $externalStorageDir, __DIR__);
        $state = is_array($best['data'] ?? null) ? $best['data'] : [];
        $existingLogs = is_array($state['activityLogs'] ?? null) ? $state['activityLogs'] : [];
        $logId = (string)$log['id'];
        $filteredLogs = array_values(array_filter($existingLogs, function($item) use ($logId) {
            return is_array($item) && (string)($item['id'] ?? '') !== $logId;
        }));
        array_unshift($filteredLogs, $log);
        $state['activityLogs'] = array_slice($filteredLogs, 0, 1000);
        $prevEpoch = (int)($state['lastUpdatedEpoch'] ?? 0);
        $state['lastUpdatedEpoch'] = max(now_epoch_ms(), $prevEpoch + 1);

        $jsonStr = safe_json_encode($state, true);
        save_snapshot_everywhere($pdo, $jsonStr, $storageDir, $backupsDir, $externalStorageDir, __DIR__, (int)$state['lastUpdatedEpoch'], false);

        // Keep database.sql and MySQL activity_logs in sync
        $sqlContent = generate_full_sql_dump_php($state);
        write_database_sql_everywhere($sqlContent, $storageDir, $externalStorageDir, __DIR__);

        $dbSynced = false;
        if ($pdo) {
            try {
                $pdo->exec("CREATE TABLE IF NOT EXISTS `activity_logs` (
                    `id` varchar(100) NOT NULL PRIMARY KEY,
                    `timestamp` varchar(50) NOT NULL,
                    `userId` varchar(100) DEFAULT NULL,
                    `userName` varchar(150) DEFAULT NULL,
                    `role` varchar(50) DEFAULT NULL,
                    `action` varchar(100) NOT NULL,
                    `module` varchar(100) NOT NULL,
                    `details` text DEFAULT NULL,
                    `ipAddress` varchar(50) DEFAULT NULL,
                    `metadata_json` longtext DEFAULT NULL,
                    `created_at` timestamp DEFAULT CURRENT_TIMESTAMP
                ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci");
                $metaJson = safe_json_encode([
                    'targetId' => $log['targetId'] ?? null,
                    'targetName' => $log['targetName'] ?? null,
                    'severity' => $log['severity'] ?? null,
                    'location' => $log['location'] ?? null,
                    'device' => $log['device'] ?? null,
                ], false);
                $stmt = $pdo->prepare(
                    "INSERT INTO `activity_logs` (`id`, `timestamp`, `userId`, `userName`, `role`, `action`, `module`, `details`, `ipAddress`, `metadata_json`)
                     VALUES (:id, :ts, :uid, :uname, :role, :act, :mod, :det, :ip, :meta)
                     ON DUPLICATE KEY UPDATE `timestamp`=VALUES(`timestamp`), `details`=VALUES(`details`), `metadata_json`=VALUES(`metadata_json`)"
                );
                $stmt->execute([
                    ':id' => (string)$log['id'],
                    ':ts' => (string)($log['timestamp'] ?? ''),
                    ':uid' => (string)($log['userId'] ?? ''),
                    ':uname' => (string)($log['userName'] ?? ''),
                    ':role' => (string)($log['role'] ?? ''),
                    ':act' => (string)($log['actionType'] ?? ''),
                    ':mod' => (string)($log['title'] ?? ''),
                    ':det' => (string)($log['description'] ?? ''),
                    ':ip' => (string)($log['ip'] ?? '127.0.0.1'),
                    ':meta' => $metaJson,
                ]);
                $dbSynced = true;
            } catch (Exception $e) {
                $dbError = $e->getMessage();
            }
        }

        echo safe_json_encode(array_merge($state, [
            'success' => true,
            'db_synced' => $dbSynced,
            'data' => $state,
            'lastUpdatedEpoch' => (int)$state['lastUpdatedEpoch'],
            'updated_at' => date('Y-m-d H:i:s'),
        ]));
        break;

    case 'download_sql':
        // Always ensure database.sql reflects the latest authoritative snapshot
        $best = load_best_snapshot($pdo, $storageDir, $externalStorageDir, __DIR__);
        $sqlPath = null;

        if (!empty($best['data'])) {
            $freshSql = generate_full_sql_dump_php($best['data']);
            write_database_sql_everywhere($freshSql, $storageDir, $externalStorageDir, __DIR__);
            header('Content-Type: application/sql; charset=utf-8');
            header('Content-Disposition: attachment; filename="dokanpro_database.sql"');
            echo $freshSql;
            exit();
        }

        $sqlCandidates = [
            $storageDir . '/database.sql',
            $externalStorageDir ? ($externalStorageDir . '/database.sql') : null,
            __DIR__ . '/database.sql',
        ];
        $bestMtime = -1;
        foreach ($sqlCandidates as $cand) {
            if ($cand && file_exists($cand)) {
                $mt = @filemtime($cand);
                if ($mt >= $bestMtime) {
                    $bestMtime = $mt;
                    $sqlPath = $cand;
                }
            }
        }
        if ($sqlPath && file_exists($sqlPath)) {
            header('Content-Type: application/sql; charset=utf-8');
            header('Content-Disposition: attachment; filename="dokanpro_database.sql"');
            readfile($sqlPath);
            exit();
        } else {
            echo safe_json_encode(['success' => false, 'message' => 'database.sql not found on server']);
        }
        break;

    case 'archive_admin_deleted':
        if (($_SERVER['REQUEST_METHOD'] ?? 'GET') !== 'POST') {
            http_response_code(405);
            echo safe_json_encode(['success' => false, 'message' => 'Method not allowed']);
            break;
        }
        $rawInput = file_get_contents('php://input');
        $input = json_decode($rawInput, true);
        $incomingRaw = [];
        if (isset($input['records']) && is_array($input['records'])) {
            $incomingRaw = $input['records'];
        } elseif (isset($input['record']) && is_array($input['record'])) {
            $incomingRaw = [$input['record']];
        }

        $bestSnap = load_best_snapshot($pdo, $storageDir, $externalStorageDir, __DIR__);
        $snapData = is_array($bestSnap['data'] ?? null) ? $bestSnap['data'] : [];
        $knownAdmins = [];
        if (isset($snapData['users']) && is_array($snapData['users'])) {
            foreach ($snapData['users'] as $u) {
                if (is_array($u) && strtoupper((string)($u['role'] ?? '')) === 'ADMIN') {
                    $knownAdmins[] = $u;
                }
            }
        }

        $validRecords = [];
        foreach ($incomingRaw as $rec) {
            if (!is_array($rec)) continue;
            if (empty($rec['archiveId']) || empty($rec['entityType']) || empty($rec['recordId'])) continue;
            if (strtoupper((string)($rec['deletedByRole'] ?? '')) !== 'ADMIN') continue;
            if (!empty($knownAdmins)) {
                $recId = (string)($rec['deletedById'] ?? '');
                $recUser = strtolower((string)($rec['deletedByUsername'] ?? ''));
                $matched = false;
                foreach ($knownAdmins as $adm) {
                    if (($recId !== '' && (string)($adm['id'] ?? '') === $recId) ||
                        ($recUser !== '' && strtolower((string)($adm['username'] ?? '')) === $recUser)) {
                        $matched = true;
                        break;
                    }
                }
                if (!$matched) continue;
            }
            $validRecords[] = $rec;
        }

        if (empty($validRecords)) {
            http_response_code(403);
            echo safe_json_encode(['success' => false, 'message' => 'Admin authorization required for separate SQL archive']);
            break;
        }

        $archivePaths = array_filter([
            $storageDir . '/admin_deleted_archive.json',
            $externalStorageDir ? ($externalStorageDir . '/admin_deleted_archive.json') : null,
            __DIR__ . '/admin_deleted_archive.json',
        ]);
        $existingArchive = [];
        foreach ($archivePaths as $ap) {
            if (file_exists($ap) && is_readable($ap)) {
                $decoded = @json_decode(@file_get_contents($ap), true);
                if (is_array($decoded) && count($decoded) > count($existingArchive)) {
                    $existingArchive = $decoded;
                }
            }
        }

        $byId = [];
        foreach ($existingArchive as $item) {
            if (is_array($item) && !empty($item['archiveId'])) {
                $byId[(string)$item['archiveId']] = $item;
            }
        }
        foreach ($validRecords as $item) {
            $byId[(string)$item['archiveId']] = $item;
        }
        $mergedArchive = array_values($byId);

        $archiveJsonStr = safe_json_encode($mergedArchive, true);
        @file_put_contents($storageDir . '/admin_deleted_archive.json', $archiveJsonStr, LOCK_EX);
        @chmod($storageDir . '/admin_deleted_archive.json', 0640);
        if ($externalStorageDir) {
            @file_put_contents($externalStorageDir . '/admin_deleted_archive.json', $archiveJsonStr, LOCK_EX);
            @chmod($externalStorageDir . '/admin_deleted_archive.json', 0640);
        }

        $shopName = $validRecords[0]['shopName'] ?? ($snapData['companySettings']['name'] ?? 'DokanPro ERP');
        $safeShopName = preg_replace('/[\r\n]+/', ' ', (string)$shopName);

        $delSql = "-- =========================================================================\n";
        $delSql .= "-- DokanPro Enterprise ERP - Separate Admin Deleted Records SQL Archive\n";
        $delSql .= "-- File         : admin_deleted_records.sql\n";
        $delSql .= "-- Generated At : " . date('Y-m-d H:i:s') . "\n";
        $delSql .= "-- Shop Name    : " . $safeShopName . "\n";
        $delSql .= "-- Total Saved  : " . count($mergedArchive) . " record(s)\n";
        $delSql .= "-- =========================================================================\n\n";
        $delSql .= "SET FOREIGN_KEY_CHECKS = 0;\nSET SQL_MODE = \"NO_AUTO_VALUE_ON_ZERO\";\nSTART TRANSACTION;\nSET NAMES utf8mb4;\n\n";
        $delSql .= "CREATE TABLE IF NOT EXISTS `admin_deleted_records` (\n";
        $delSql .= "  `archive_id` varchar(100) NOT NULL PRIMARY KEY,\n";
        $delSql .= "  `entity_type` varchar(80) NOT NULL,\n";
        $delSql .= "  `source_table` varchar(80) NOT NULL,\n";
        $delSql .= "  `record_id` varchar(120) NOT NULL,\n";
        $delSql .= "  `reference_no` varchar(150) DEFAULT NULL,\n";
        $delSql .= "  `title` varchar(255) DEFAULT NULL,\n";
        $delSql .= "  `amount` decimal(14,2) NOT NULL DEFAULT 0.00,\n";
        $delSql .= "  `deleted_at` varchar(80) NOT NULL,\n";
        $delSql .= "  `deleted_at_iso` varchar(80) NOT NULL,\n";
        $delSql .= "  `deleted_by_id` varchar(80) DEFAULT NULL,\n";
        $delSql .= "  `deleted_by_username` varchar(120) DEFAULT NULL,\n";
        $delSql .= "  `deleted_by_name` varchar(180) DEFAULT NULL,\n";
        $delSql .= "  `deleted_by_role` varchar(40) NOT NULL DEFAULT 'ADMIN',\n";
        $delSql .= "  `deletion_reason` text DEFAULT NULL,\n";
        $delSql .= "  `shop_name` varchar(255) DEFAULT NULL,\n";
        $delSql .= "  `record_snapshot_json` longtext NOT NULL,\n";
        $delSql .= "  `archived_timestamp` timestamp DEFAULT CURRENT_TIMESTAMP,\n";
        $delSql .= "  KEY `idx_admin_del_entity_type` (`entity_type`),\n";
        $delSql .= "  KEY `idx_admin_del_record_id` (`record_id`),\n";
        $delSql .= "  KEY `idx_admin_del_deleted_at` (`deleted_at_iso`)\n";
        $delSql .= ") ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;\n\n";

        foreach ($mergedArchive as $r) {
            $snapJson = safe_json_encode($r['recordSnapshot'] ?? [], false);
            $delSql .= "INSERT IGNORE INTO `admin_deleted_records` (`archive_id`, `entity_type`, `source_table`, `record_id`, `reference_no`, `title`, `amount`, `deleted_at`, `deleted_at_iso`, `deleted_by_id`, `deleted_by_username`, `deleted_by_name`, `deleted_by_role`, `deletion_reason`, `shop_name`, `record_snapshot_json`) VALUES (" .
                p_esc($r['archiveId'] ?? '') . ", " .
                p_esc($r['entityType'] ?? 'UNKNOWN') . ", " .
                p_esc($r['sourceTable'] ?? 'unknown') . ", " .
                p_esc($r['recordId'] ?? '') . ", " .
                p_esc($r['referenceNo'] ?? '') . ", " .
                p_esc($r['title'] ?? '') . ", " .
                p_num($r['amount'] ?? 0) . ", " .
                p_esc($r['deletedAt'] ?? '') . ", " .
                p_esc($r['deletedAtIso'] ?? date('c')) . ", " .
                p_esc($r['deletedById'] ?? '') . ", " .
                p_esc($r['deletedByUsername'] ?? 'admin') . ", " .
                p_esc($r['deletedByName'] ?? 'Admin') . ", " .
                "'ADMIN', " .
                p_esc($r['deletionReason'] ?? '') . ", " .
                p_esc($r['shopName'] ?? $safeShopName) . ", " .
                p_esc($snapJson) . ");\n";
        }
        $delSql .= "\nSET FOREIGN_KEY_CHECKS = 1;\nCOMMIT;\n";

        @file_put_contents($storageDir . '/admin_deleted_records.sql', $delSql, LOCK_EX);
        if ($externalStorageDir) {
            @file_put_contents($externalStorageDir . '/admin_deleted_records.sql', $delSql, LOCK_EX);
        }
        @file_put_contents(__DIR__ . '/admin_deleted_records.sql', $delSql, LOCK_EX);

        $dbArchived = false;
        if ($pdo) {
            try {
                $pdo->exec("CREATE TABLE IF NOT EXISTS `admin_deleted_records` (
                    `archive_id` varchar(100) NOT NULL PRIMARY KEY,
                    `entity_type` varchar(80) NOT NULL,
                    `source_table` varchar(80) NOT NULL,
                    `record_id` varchar(120) NOT NULL,
                    `reference_no` varchar(150) DEFAULT NULL,
                    `title` varchar(255) DEFAULT NULL,
                    `amount` decimal(14,2) NOT NULL DEFAULT 0.00,
                    `deleted_at` varchar(80) NOT NULL,
                    `deleted_at_iso` varchar(80) NOT NULL,
                    `deleted_by_id` varchar(80) DEFAULT NULL,
                    `deleted_by_username` varchar(120) DEFAULT NULL,
                    `deleted_by_name` varchar(180) DEFAULT NULL,
                    `deleted_by_role` varchar(40) NOT NULL DEFAULT 'ADMIN',
                    `deletion_reason` text DEFAULT NULL,
                    `shop_name` varchar(255) DEFAULT NULL,
                    `record_snapshot_json` longtext NOT NULL,
                    `archived_timestamp` timestamp DEFAULT CURRENT_TIMESTAMP
                ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci");

                $insStmt = $pdo->prepare(
                    "INSERT IGNORE INTO `admin_deleted_records`
                     (`archive_id`, `entity_type`, `source_table`, `record_id`, `reference_no`, `title`, `amount`, `deleted_at`, `deleted_at_iso`, `deleted_by_id`, `deleted_by_username`, `deleted_by_name`, `deleted_by_role`, `deletion_reason`, `shop_name`, `record_snapshot_json`)
                     VALUES (:archive_id, :entity_type, :source_table, :record_id, :reference_no, :title, :amount, :deleted_at, :deleted_at_iso, :deleted_by_id, :deleted_by_username, :deleted_by_name, :deleted_by_role, :deletion_reason, :shop_name, :record_snapshot_json)"
                );
                foreach ($validRecords as $r) {
                    $insStmt->execute([
                        ':archive_id' => (string)($r['archiveId'] ?? ''),
                        ':entity_type' => (string)($r['entityType'] ?? 'UNKNOWN'),
                        ':source_table' => (string)($r['sourceTable'] ?? 'unknown'),
                        ':record_id' => (string)($r['recordId'] ?? ''),
                        ':reference_no' => (string)($r['referenceNo'] ?? ''),
                        ':title' => (string)($r['title'] ?? ''),
                        ':amount' => (float)($r['amount'] ?? 0),
                        ':deleted_at' => (string)($r['deletedAt'] ?? ''),
                        ':deleted_at_iso' => (string)($r['deletedAtIso'] ?? date('c')),
                        ':deleted_by_id' => (string)($r['deletedById'] ?? ''),
                        ':deleted_by_username' => (string)($r['deletedByUsername'] ?? 'admin'),
                        ':deleted_by_name' => (string)($r['deletedByName'] ?? 'Admin'),
                        ':deleted_by_role' => 'ADMIN',
                        ':deletion_reason' => (string)($r['deletionReason'] ?? ''),
                        ':shop_name' => (string)($r['shopName'] ?? $safeShopName),
                        ':record_snapshot_json' => safe_json_encode($r['recordSnapshot'] ?? [], false),
                    ]);
                }
                $dbArchived = true;
            } catch (Exception $e) {
                $dbError = $e->getMessage();
            }
        }

        echo safe_json_encode([
            'success' => true,
            'archivedCount' => count($mergedArchive),
            'addedCount' => count($validRecords),
            'db_archived' => $dbArchived,
            'fileName' => 'admin_deleted_records.sql',
            'updated_at' => date('Y-m-d H:i:s'),
        ]);
        break;

    case 'get_admin_deleted_archive':
        $adminRoleHeader = strtoupper((string)($_SERVER['HTTP_X_ADMIN_ROLE'] ?? ''));
        if ($adminRoleHeader !== 'ADMIN') {
            http_response_code(403);
            echo safe_json_encode(['success' => false, 'message' => 'Admin authorization required']);
            break;
        }
        $archivePaths = array_filter([
            $storageDir . '/admin_deleted_archive.json',
            $externalStorageDir ? ($externalStorageDir . '/admin_deleted_archive.json') : null,
            __DIR__ . '/admin_deleted_archive.json',
        ]);
        $existingArchive = [];
        foreach ($archivePaths as $ap) {
            if (file_exists($ap) && is_readable($ap)) {
                $decoded = @json_decode(@file_get_contents($ap), true);
                if (is_array($decoded) && count($decoded) > count($existingArchive)) {
                    $existingArchive = $decoded;
                }
            }
        }
        echo safe_json_encode([
            'success' => true,
            'records' => array_values($existingArchive),
            'totalCount' => count($existingArchive),
            'fileName' => 'admin_deleted_records.sql',
        ]);
        break;

    case 'remove_admin_deleted_archive':
        if (($_SERVER['REQUEST_METHOD'] ?? 'GET') !== 'POST') {
            http_response_code(405);
            echo safe_json_encode(['success' => false, 'message' => 'Method not allowed']);
            break;
        }
        $adminRoleHeader = strtoupper((string)($_SERVER['HTTP_X_ADMIN_ROLE'] ?? ''));
        if ($adminRoleHeader !== 'ADMIN') {
            http_response_code(403);
            echo safe_json_encode(['success' => false, 'message' => 'Admin authorization required']);
            break;
        }
        $rawInput = file_get_contents('php://input');
        $input = json_decode($rawInput, true) ?: [];
        $idsToRemove = [];
        if (isset($input['archiveIds']) && is_array($input['archiveIds'])) {
            $idsToRemove = $input['archiveIds'];
        } elseif (!empty($input['archiveId'])) {
            $idsToRemove = [$input['archiveId']];
        }
        $removeMap = array_flip(array_map('strval', $idsToRemove));

        $archiveJsonPath = $storageDir . '/admin_deleted_archive.json';
        $existingArchive = file_exists($archiveJsonPath) ? (json_decode(@file_get_contents($archiveJsonPath), true) ?: []) : [];
        $remainingArchive = array_values(array_filter($existingArchive, function($r) use ($removeMap) {
            return is_array($r) && !isset($removeMap[(string)($r['archiveId'] ?? '')]);
        }));

        $archiveJsonStr = safe_json_encode($remainingArchive, true);
        @file_put_contents($archiveJsonPath, $archiveJsonStr, LOCK_EX);
        if ($externalStorageDir) {
            @file_put_contents($externalStorageDir . '/admin_deleted_archive.json', $archiveJsonStr, LOCK_EX);
        }

        if ($pdo && !empty($idsToRemove)) {
            try {
                $delStmt = $pdo->prepare("DELETE FROM `admin_deleted_records` WHERE `archive_id` = :aid");
                foreach ($idsToRemove as $aid) {
                    $delStmt->execute([':aid' => (string)$aid]);
                }
            } catch (Exception $e) {}
        }

        $sql = "-- DokanPro ERP Separate Admin Deleted Records SQL Archive\nSET NAMES utf8mb4;\n";
        $sql .= "CREATE TABLE IF NOT EXISTS `admin_deleted_records` (`archive_id` varchar(100) NOT NULL PRIMARY KEY, `entity_type` varchar(80) NOT NULL, `source_table` varchar(80) NOT NULL, `record_id` varchar(120) NOT NULL, `reference_no` varchar(150) DEFAULT NULL, `title` varchar(255) DEFAULT NULL, `amount` decimal(14,2) NOT NULL DEFAULT 0.00, `deleted_at` varchar(80) NOT NULL, `deleted_at_iso` varchar(80) NOT NULL, `deleted_by_id` varchar(80) DEFAULT NULL, `deleted_by_username` varchar(120) DEFAULT NULL, `deleted_by_name` varchar(180) DEFAULT NULL, `deleted_by_role` varchar(40) NOT NULL DEFAULT 'ADMIN', `deletion_reason` text DEFAULT NULL, `shop_name` varchar(255) DEFAULT NULL, `record_snapshot_json` longtext NOT NULL, `archived_timestamp` timestamp DEFAULT CURRENT_TIMESTAMP) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;\n\n";
        foreach ($remainingArchive as $r) {
            $snap = safe_json_encode($r['recordSnapshot'] ?? [], false);
            $sql .= "INSERT IGNORE INTO `admin_deleted_records` (`archive_id`, `entity_type`, `source_table`, `record_id`, `reference_no`, `title`, `amount`, `deleted_at`, `deleted_at_iso`, `deleted_by_id`, `deleted_by_username`, `deleted_by_name`, `deleted_by_role`, `deletion_reason`, `shop_name`, `record_snapshot_json`) VALUES (" .
                p_esc($r['archiveId'] ?? '') . ", " .
                p_esc($r['entityType'] ?? '') . ", " .
                p_esc($r['sourceTable'] ?? '') . ", " .
                p_esc($r['recordId'] ?? '') . ", " .
                p_esc($r['referenceNo'] ?? '') . ", " .
                p_esc($r['title'] ?? '') . ", " .
                p_num($r['amount'] ?? 0) . ", " .
                p_esc($r['deletedAt'] ?? '') . ", " .
                p_esc($r['deletedAtIso'] ?? '') . ", " .
                p_esc($r['deletedById'] ?? '') . ", " .
                p_esc($r['deletedByUsername'] ?? 'admin') . ", " .
                p_esc($r['deletedByName'] ?? 'Admin') . ", 'ADMIN', " .
                p_esc($r['deletionReason'] ?? '') . ", " .
                p_esc($r['shopName'] ?? '') . ", " .
                p_esc($snap) . ");\n";
        }
        @file_put_contents($storageDir . '/admin_deleted_records.sql', $sql, LOCK_EX);
        if ($externalStorageDir) {
            @file_put_contents($externalStorageDir . '/admin_deleted_records.sql', $sql, LOCK_EX);
        }
        @file_put_contents(__DIR__ . '/admin_deleted_records.sql', $sql, LOCK_EX);

        echo safe_json_encode([
            'success' => true,
            'remainingCount' => count($remainingArchive),
            'records' => $remainingArchive,
            'fileName' => 'admin_deleted_records.sql',
        ]);
        break;

    case 'download_admin_deleted_sql':
        $adminRoleHeader = strtoupper((string)($_SERVER['HTTP_X_ADMIN_ROLE'] ?? ''));
        if ($adminRoleHeader !== 'ADMIN') {
            http_response_code(403);
            header('Content-Type: text/plain; charset=utf-8');
            echo "-- Error: Admin authorization required to download admin_deleted_records.sql\n";
            exit();
        }
        $delCandidates = [
            $storageDir . '/admin_deleted_records.sql',
            $externalStorageDir ? ($externalStorageDir . '/admin_deleted_records.sql') : null,
            __DIR__ . '/admin_deleted_records.sql',
        ];
        $delSqlPath = null;
        $bestMtime = -1;
        foreach ($delCandidates as $cand) {
            if ($cand && file_exists($cand)) {
                $mt = @filemtime($cand);
                if ($mt >= $bestMtime) {
                    $bestMtime = $mt;
                    $delSqlPath = $cand;
                }
            }
        }
        header('Content-Type: application/sql; charset=utf-8');
        header('Content-Disposition: attachment; filename="admin_deleted_records.sql"');
        if ($delSqlPath && file_exists($delSqlPath)) {
            readfile($delSqlPath);
        } else {
            echo "-- DokanPro Enterprise ERP - Separate Admin Deleted Records SQL Archive\n";
            echo "-- Generated At: " . date('Y-m-d H:i:s') . "\n";
            echo "CREATE TABLE IF NOT EXISTS `admin_deleted_records` (`archive_id` varchar(100) NOT NULL PRIMARY KEY, `entity_type` varchar(80) NOT NULL, `source_table` varchar(80) NOT NULL, `record_id` varchar(120) NOT NULL, `reference_no` varchar(150) DEFAULT NULL, `title` varchar(255) DEFAULT NULL, `amount` decimal(14,2) NOT NULL DEFAULT 0.00, `deleted_at` varchar(80) NOT NULL, `deleted_at_iso` varchar(80) NOT NULL, `deleted_by_id` varchar(80) DEFAULT NULL, `deleted_by_username` varchar(120) DEFAULT NULL, `deleted_by_name` varchar(180) DEFAULT NULL, `deleted_by_role` varchar(40) NOT NULL DEFAULT 'ADMIN', `deletion_reason` text DEFAULT NULL, `shop_name` varchar(255) DEFAULT NULL, `record_snapshot_json` longtext NOT NULL, `archived_timestamp` timestamp DEFAULT CURRENT_TIMESTAMP) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;\n";
            echo "-- No Admin deleted records archived yet.\n";
        }
        exit();

    case 'get_ip':
        $ip = '';
        if (function_exists('curl_init')) {
            $ch = curl_init('https://api.ipify.org?format=json');
            curl_setopt($ch, CURLOPT_RETURNTRANSFER, true);
            curl_setopt($ch, CURLOPT_TIMEOUT, 3);
            curl_setopt($ch, CURLOPT_SSL_VERIFYPEER, false);
            $res = curl_exec($ch);
            curl_close($ch);
            if ($res) {
                $data = json_decode($res, true);
                $ip = $data['ip'] ?? '';
            }
        }
        if (!$ip) {
            $ip = $_SERVER['SERVER_ADDR'] ?? $_SERVER['LOCAL_ADDR'] ?? $_SERVER['REMOTE_ADDR'] ?? '127.0.0.1';
        }
        echo safe_json_encode([
            'success' => true,
            'ip' => $ip,
            'serverIp' => $ip,
            'clientIp' => $_SERVER['REMOTE_ADDR'] ?? '127.0.0.1'
        ]);
        break;

    case 'send_sms':
        if (($_SERVER['REQUEST_METHOD'] ?? 'GET') === 'POST') {
            $rawInput = file_get_contents('php://input');
            $input = json_decode($rawInput, true);
            $targetUrl = $input['url'] ?? '';
            $method = strtoupper($input['method'] ?? 'POST');
            $format = $input['format'] ?? 'form';
            $payload = $input['payload'] ?? [];
            $headers = $input['headers'] ?? [];

            if (!$targetUrl) {
                echo safe_json_encode(['success' => false, 'message' => 'URL is required']);
                exit();
            }

            $parsedTarget = @parse_url($targetUrl);
            $scheme = strtolower($parsedTarget['scheme'] ?? '');
            $host = strtolower($parsedTarget['host'] ?? '');
            $isBlockedHost = !$host || $host === 'localhost' || $host === '127.0.0.1' || $host === '::1' ||
                strpos($host, '169.254.') === 0 || strpos($host, '10.') === 0 || strpos($host, '192.168.') === 0 ||
                $host === '0.0.0.0';
            if (!in_array($scheme, ['http', 'https'], true) || $isBlockedHost) {
                http_response_code(400);
                echo safe_json_encode(['success' => false, 'message' => 'Invalid SMS gateway URL']);
                exit();
            }

            if ($method === 'GET') {
                $queryString = http_build_query($payload);
                if ($queryString) {
                    $targetUrl .= (strpos($targetUrl, '?') === false ? '?' : '&') . $queryString;
                }
            }

            $ch = curl_init();
            curl_setopt($ch, CURLOPT_URL, $targetUrl);
            curl_setopt($ch, CURLOPT_RETURNTRANSFER, true);
            curl_setopt($ch, CURLOPT_TIMEOUT, 15);
            curl_setopt($ch, CURLOPT_SSL_VERIFYPEER, false);

            $reqHeaders = ['User-Agent: DokanPro ERP SMS PHP Client'];
            foreach ($headers as $k => $v) {
                $reqHeaders[] = "$k: $v";
            }

            if ($method === 'POST') {
                curl_setopt($ch, CURLOPT_POST, true);
                if ($format === 'json') {
                    $reqHeaders[] = 'Content-Type: application/json';
                    curl_setopt($ch, CURLOPT_POSTFIELDS, safe_json_encode($payload, false));
                } else {
                    $reqHeaders[] = 'Content-Type: application/x-www-form-urlencoded';
                    curl_setopt($ch, CURLOPT_POSTFIELDS, http_build_query($payload));
                }
            }

            curl_setopt($ch, CURLOPT_HTTPHEADER, $reqHeaders);
            $responseText = curl_exec($ch);
            $httpCode = curl_getinfo($ch, CURLINFO_HTTP_CODE);
            $curlError = curl_error($ch);
            curl_close($ch);

            if ($responseText === false) {
                echo safe_json_encode([
                    'success' => false,
                    'error' => $curlError,
                    'responseText' => 'PHP cURL Error: ' . $curlError
                ]);
                exit();
            }

            $lowerText = strtolower($responseText);
            $isSuccess = ($httpCode >= 200 && $httpCode < 300);

            if (
                strpos($lowerText, 'invalid') !== false ||
                strpos($lowerText, 'fail') !== false ||
                strpos($lowerText, 'error') !== false ||
                strpos($lowerText, 'missing') !== false ||
                strpos($lowerText, 'denied') !== false ||
                strpos($lowerText, 'not whitelisted') !== false
            ) {
                $isSuccess = false;
            }

            if (
                strpos($lowerText, 'status":"sent"') !== false ||
                strpos($lowerText, 'status":"success"') !== false ||
                strpos($lowerText, '1900') !== false ||
                strpos($lowerText, 'success') !== false
            ) {
                $isSuccess = true;
            }

            echo safe_json_encode([
                'success' => $isSuccess,
                'httpStatus' => $httpCode,
                'responseText' => $responseText,
                'targetUrl' => $targetUrl
            ]);
        }
        break;

    default:
        http_response_code(404);
        echo safe_json_encode(['success' => false, 'message' => 'Action not found']);
        break;
}
