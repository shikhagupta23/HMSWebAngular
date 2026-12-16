import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { PharmacyRoutingModule } from './pharmacy-routing-module';
import { PharmacyErrorAlert } from './components/pharmacy-error-alert/pharmacy-error-alert';
import { PharmacyHeader } from './components/pharmacy-header/pharmacy-header';
import { PharmacyListState } from './components/pharmacy-list-state/pharmacy-list-state';
import { PharmacyMedicineSearch } from './components/pharmacy-medicine-search/pharmacy-medicine-search';
import { BillDetail } from './pages/bill-detail/bill-detail';
import { BillList } from './pages/bill-list/bill-list';
import { BillingPos } from './pages/billing-pos/billing-pos';
import { ExpiryMonitor } from './pages/expiry-monitor/expiry-monitor';
import { Inventory } from './pages/inventory/inventory';
import { Locations } from './pages/locations/locations';
import { MedicineEditor } from './pages/medicine-editor/medicine-editor';
import { MedicineHistory } from './pages/medicine-history/medicine-history';
import { MedicineList } from './pages/medicine-list/medicine-list';
import { MedicineSalesReport } from './pages/medicine-sales-report/medicine-sales-report';
import { PurchaseEditor } from './pages/purchase-editor/purchase-editor';
import { PurchaseList } from './pages/purchase-list/purchase-list';
import { RefundList } from './pages/refund-list/refund-list';
import { Reports } from './pages/reports/reports';
import { Suppliers } from './pages/suppliers/suppliers';

/**
 * Lazy-loaded Pharmacy feature (route: /pharmacy, guarded by pharmacyGuard). It talks only to the
 * MediPilot.Pharmacy API (/api/pharmacy) through PharmacyApiService and shares no state with other modules.
 */
@NgModule({
  declarations: [
    PharmacyErrorAlert,
    PharmacyHeader,
    PharmacyListState,
    PharmacyMedicineSearch,
    BillingPos,
    BillList,
    BillDetail,
    ExpiryMonitor,
    RefundList,
    Inventory,
    PurchaseList,
    PurchaseEditor,
    Suppliers,
    MedicineList,
    MedicineEditor,
    MedicineHistory,
    MedicineSalesReport,
    Locations,
    Reports,
  ],
  imports: [CommonModule, FormsModule, PharmacyRoutingModule],
})
export class PharmacyModule {}
