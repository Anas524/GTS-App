<?php

namespace App\Exports;

use Illuminate\Support\Collection;
use Maatwebsite\Excel\Concerns\FromCollection;
use Maatwebsite\Excel\Concerns\WithHeadings;
use Maatwebsite\Excel\Concerns\ShouldAutoSize;
use Maatwebsite\Excel\Concerns\WithTitle;

class GtsMaterialsExport implements
    FromCollection,
    WithHeadings,
    ShouldAutoSize,
    WithTitle
{
    protected Collection $materials;

    public function __construct(Collection $materials)
    {
        $this->materials = $materials;
    }

    public function title(): string
    {
        return 'GTS Materials';
    }

    public function headings(): array
    {
        return [
            'S.No',
            'Invoice Date',
            'Sales Order / Proforma Invoice',
            'Invoice No',
            'Supplier Name',
            'Brief Description',
            'Total Material',
            'Total Shipping Cost',
        ];
    }

    public function collection(): Collection
    {
        return $this->materials->values()->map(function ($material, $index) {
            return [
                $index + 1,
                $material->invoice_date?->format('Y-m-d'),
                $material->sales_order_proforma_invoice,
                $material->invoice_no,
                $material->supplier_name,
                $material->brief_description,
                $material->total_material,
                $material->total_shipping_cost,
            ];
        });
    }
}
