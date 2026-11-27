<?php

require __DIR__ . '/vendor/autoload.php';

use PhpOffice\PhpSpreadsheet\Spreadsheet;
use PhpOffice\PhpSpreadsheet\Writer\Xlsx;

try {
    $spreadsheet = new Spreadsheet();

    $sheet = $spreadsheet->getActiveSheet();
    $sheet->setTitle('GTS Materials');

    $sheet->fromArray([
        ['S.No', 'Invoice Date', 'Supplier Name', 'Total Material'],
        [1, '2026-11-27', 'Test Supplier', 1500],
        [2, '2026-11-26', 'Another Supplier', 2500],
    ]);

    foreach (range('A', 'D') as $column) {
        $sheet->getColumnDimension($column)->setAutoSize(true);
    }

    $writer = new Xlsx($spreadsheet);
    $writer->save(__DIR__ . '/test-output.xlsx');

    echo "SUCCESS: Excel file generated!";
} catch (Throwable $e) {
    echo "FAILED: " . $e->getMessage();
}
