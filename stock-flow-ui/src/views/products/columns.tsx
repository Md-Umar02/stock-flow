import type { DataColumn } from '../../ui-component/table/DataTable';

export interface ProductTableRow {
  id: number;
  serialNumber: number;
  sku: string;
  productName: string;
  category: string;
  costPrice: string;
  sellingPrice: string;
  currentStock: string;
  reorderLevel: string;
  approvalStatus: string;
}

export function getProductColumns(
  categories: readonly string[],
): readonly DataColumn<ProductTableRow>[] {
  return [
    { id: 'serial', label: 'S.No.', value: (row) => row.serialNumber },
    { id: 'sku', label: 'SKU', value: (row) => row.sku },
    { id: 'productName', label: 'Product Name', value: (row) => row.productName },
    {
      id: 'category',
      label: 'Category',
      value: (row) => row.category,
      filterOptions: categories,
    },
    { id: 'costPrice', label: 'Cost Price', value: (row) => row.costPrice },
    { id: 'sellingPrice', label: 'Selling Price', value: (row) => row.sellingPrice },
    { id: 'currentStock', label: 'Current Stock', value: (row) => row.currentStock },
    { id: 'reorderLevel', label: 'Reorder Level', value: (row) => row.reorderLevel },
    {
      id: 'approvalStatus',
      label: 'Approval Status',
      value: (row) => row.approvalStatus,
      filterOptions: ['Pending', 'Approved', 'Rejected'],
    },
    { id: 'actions', label: 'Actions' },
  ];
}
