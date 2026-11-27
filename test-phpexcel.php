
<?php

error_reporting(E_ALL);
ini_set('display_errors', '1');

require __DIR__ . '/phpexcel-test/phpexcel/Classes/PHPExcel.php';

try {
    $excel = new PHPExcel();

    $excel->getProperties()
        ->setCreator('GTS Logistics')
        ->setTitle('PHPExcel Compatibility Test');

    $sheet = $excel->setActiveSheetIndex(0);
    $sheet->setTitle('GTS Materials');

    $sheet->fromArray([
        ['S.No', 'Invoice Date', 'Supplier Name', 'Total Material'],
        [1, '2026-11-27', 'Test Supplier', 1500],
        [2, '2026-11-26', 'Another Supplier', 2500],
    ]);

    foreach (range('A', 'D') as $column) {
        $sheet->getColumnDimension($column)->setAutoSize(true);
    }

    $writer = PHPExcel_IOFactory::createWriter($excel, 'Excel2007');

    $writer->save(__DIR__ . '/phpexcel-test-output.xlsx');

    echo "SUCCESS: Excel file generated successfully.";

} catch (Throwable $e) {
    echo "FAILED: " . $e->getMessage();
}
