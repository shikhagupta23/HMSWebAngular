import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { pharmacyLandingGuard, pharmacyPermissionGuard as can } from './guards/pharmacy.guard';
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

// The permission on each route mirrors the one the server requires for the page's main request.
const routes: Routes = [
  { path: '', pathMatch: 'full', canActivate: [pharmacyLandingGuard], children: [] },

  { path: 'expiry', component: ExpiryMonitor, canActivate: [can('Pharmacy.Inventory.View', 'Pharmacy.Reports.View')] },

  { path: 'billing/new', component: BillingPos, canActivate: [can('Pharmacy.Billing.Create')] },
  { path: 'billing', component: BillList, canActivate: [can('Pharmacy.Billing.View')] },
  { path: 'billing/:id', component: BillDetail, canActivate: [can('Pharmacy.Billing.View')] },
  { path: 'refunds', component: RefundList, canActivate: [can('Pharmacy.Refunds.Manage')] },

  { path: 'inventory', component: Inventory, canActivate: [can('Pharmacy.Inventory.View')] },

  { path: 'purchases', component: PurchaseList, canActivate: [can('Pharmacy.Purchases.Manage')] },
  { path: 'purchases/new', component: PurchaseEditor, canActivate: [can('Pharmacy.Purchases.Manage')] },
  { path: 'purchases/:id', component: PurchaseEditor, canActivate: [can('Pharmacy.Purchases.Manage')] },
  { path: 'suppliers', component: Suppliers, canActivate: [can('Pharmacy.Purchases.Manage')] },

  { path: 'medicines', component: MedicineList, canActivate: [can('Pharmacy.Medicines.View', 'Pharmacy.Medicines.Manage')] },
  { path: 'medicines/new', component: MedicineEditor, canActivate: [can('Pharmacy.Medicines.Manage')] },
  { path: 'medicines/:id/history', component: MedicineHistory, canActivate: [can('Pharmacy.Medicines.View', 'Pharmacy.Inventory.View', 'Pharmacy.Billing.View', 'Pharmacy.Reports.View')] },
  { path: 'medicines/:id', component: MedicineEditor, canActivate: [can('Pharmacy.Medicines.View', 'Pharmacy.Medicines.Manage')] },

  { path: 'locations', component: Locations, canActivate: [can('Pharmacy.Locations.Manage')] },
  { path: 'reports', component: Reports, canActivate: [can('Pharmacy.Reports.View')] },
  { path: 'reports/medicine-sales', component: MedicineSalesReport, canActivate: [can('Pharmacy.Reports.View', 'Pharmacy.Billing.View')] },
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule],
})
export class PharmacyRoutingModule {}
