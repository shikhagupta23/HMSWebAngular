// Types for the Pharmacy API (/api/pharmacy). They mirror the server DTOs one to one.
// Quantities are always in the medicine's base unit unless a property name says otherwise.

// ------------------------------------------------------------------ envelope

export interface PharmacyPagination {
  page: number;
  pageSize: number;
  totalCount: number;
  totalPages: number;
}

export interface PharmacyFieldError {
  code: string;
  message: string;
  field?: string;
}

/** The one envelope every pharmacy endpoint returns, on success and on failure. */
export interface PharmacyApiResponse<T> {
  success: boolean;
  message?: string;
  data?: T;
  pagination?: PharmacyPagination;
  errorCode?: string;
  errors?: PharmacyFieldError[];
  details?: unknown;
}

export interface Paged<T> {
  items: T[];
  pagination: PharmacyPagination;
}

export interface PageQuery {
  page?: number;
  pageSize?: number;
}

// ------------------------------------------------------------------ enums (sent and received as text)

export type BatchStatus = 'Saleable' | 'Quarantined' | 'Damaged' | 'Recalled' | 'Blocked' | 'Inactive';
export type PurchaseStatus = 'Draft' | 'Received' | 'Cancelled';
export type StockMovementType = 'PurchaseReceipt' | 'Sale' | 'SaleCancellation' | 'RefundReturn' | 'Adjustment' | 'StatusChange';
export type StockBucket = 'Available' | 'Quarantine';
export type BillStatus = 'Posted' | 'Cancelled' | 'PartiallyRefunded' | 'Refunded';
export type BillPaymentStatus = 'Unpaid' | 'Partial' | 'Paid';
export type PaymentStatus = 'Received' | 'Reversed';
export type StockDisposition = 'ReturnToSaleable' | 'Quarantine' | 'Dispose';
export type AdjustmentType = 'Quantity' | 'Status';
export type ExpiryFilterMode =
  | 'ExpiringAndRecentlyExpired'
  | 'RecentlyExpired'
  | 'AllExpired'
  | 'ExpiringSoon'
  | 'All';
export type ExpiryState = 'EXPIRED' | 'EXPIRES_TODAY' | 'EXPIRING_SOON' | 'IN_DATE';
export type MedicineHistoryEventType =
  | 'Purchase'
  | 'Sale'
  | 'SaleCancellation'
  | 'Refund'
  | 'Adjustment'
  | 'StatusChange';

export const BATCH_STATUSES: BatchStatus[] = ['Saleable', 'Quarantined', 'Damaged', 'Recalled', 'Blocked', 'Inactive'];
export const MOVEMENT_TYPES: StockMovementType[] = ['PurchaseReceipt', 'Sale', 'SaleCancellation', 'RefundReturn', 'Adjustment', 'StatusChange'];
export const PAYMENT_MODES = ['CASH', 'CARD', 'UPI', 'NETBANKING', 'CHEQUE', 'WALLET', 'OTHER'] as const;
export const MEDICINE_HISTORY_EVENT_TYPES: MedicineHistoryEventType[] = [
  'Purchase',
  'Sale',
  'SaleCancellation',
  'Refund',
  'Adjustment',
  'StatusChange',
];

export const DISPOSITION_LABELS: Record<StockDisposition, string> = {
  ReturnToSaleable: 'Return to saleable stock',
  Quarantine: 'Quarantine (hold back from sale)',
  Dispose: 'Dispose (no stock added)',
};

// ------------------------------------------------------------------ locations

export interface PharmacyLocation {
  id: number;
  name: string;
  code?: string | null;
  address?: string | null;
  phone?: string | null;
  taxNumber?: string | null;
  drugLicenseNumber?: string | null;
  isActive: boolean;
  /** True when the location is limited to assigned users. */
  isRestricted: boolean;
}

export interface LocationSaveRequest {
  name: string;
  code?: string | null;
  address?: string | null;
  phone?: string | null;
  taxNumber?: string | null;
  drugLicenseNumber?: string | null;
  isActive: boolean;
}

// ------------------------------------------------------------------ medicines

export interface MedicineUnit {
  id: number;
  unitName: string;
  baseUnitQuantity: number;
  isSellable: boolean;
  isBaseUnit: boolean;
  isActive: boolean;
}

export interface Medicine {
  id: number;
  name: string;
  genericName?: string | null;
  brandName?: string | null;
  strength?: string | null;
  dosageForm?: string | null;
  baseUnit: string;
  sku?: string | null;
  barcode?: string | null;
  hsnCode?: string | null;
  taxPercent: number;
  reorderLevel: number;
  allowFractionalQuantity: boolean;
  requiresPrescription: boolean;
  isControlled: boolean;
  isActive: boolean;
  /** Present on the details endpoint only. */
  units?: MedicineUnit[];
}

export interface MedicineUnitRequest {
  id?: number | null;
  unitName: string;
  baseUnitQuantity: number;
  isSellable: boolean;
}

export interface MedicineSaveRequest {
  name: string;
  genericName?: string | null;
  brandName?: string | null;
  strength?: string | null;
  dosageForm?: string | null;
  baseUnit: string;
  sku?: string | null;
  barcode?: string | null;
  hsnCode?: string | null;
  taxPercent: number;
  reorderLevel: number;
  allowFractionalQuantity: boolean;
  requiresPrescription: boolean;
  isControlled: boolean;
  isActive: boolean;
  /** Pack units other than the base unit (the server manages the base unit itself). */
  units: MedicineUnitRequest[];
}

export interface MedicineListQuery extends PageQuery {
  term?: string;
  isActive?: boolean | null;
}

/** One medicine of a search, with its saleable stock at the requested location in the same response. */
export interface MedicineSearchResult {
  medicineId: number;
  medicineName: string;
  genericName?: string | null;
  brandName?: string | null;
  strength?: string | null;
  dosageForm?: string | null;
  baseUnit: string;
  sku?: string | null;
  barcode?: string | null;
  requiresPrescription: boolean;
  allowFractionalQuantity: boolean;
  taxPercent: number;
  sellableStockBaseUnits: number;
  hasSellableStock: boolean;
  /** Pack label such as "90 STRIP"; only present when it cannot misstate the stock. */
  sellableStockDisplay?: string;
  nextExpiryDate?: string;
  saleRatePerBaseUnit?: number;
  mrpPerBaseUnit?: number;
  sellableUnits: MedicineUnit[];
  stockAsOf: string;
}

// ------------------------------------------------------------------ suppliers

export interface Supplier {
  id: number;
  name: string;
  contactPerson?: string | null;
  phone?: string | null;
  email?: string | null;
  taxNumber?: string | null;
  drugLicenseNumber?: string | null;
  addressLine?: string | null;
  city?: string | null;
  state?: string | null;
  postalCode?: string | null;
  scheme?: string | null;
  isActive: boolean;
}

export type SupplierSaveRequest = Omit<Supplier, 'id'>;

export interface SupplierListQuery extends PageQuery {
  term?: string;
  isActive?: boolean | null;
}

// ------------------------------------------------------------------ purchases

export interface PurchaseItemRequest {
  medicineId: number;
  batchNumber: string;
  /** yyyy-MM-dd */
  expiryDate: string;
  unitId?: number | null;
  packUnitId?: number | null;
  quantity: number;
  freeQuantity: number;
  /** Rates are per invoiced unit. */
  purchaseRate: number;
  mrp: number;
  saleRate?: number | null;
  taxPercent?: number | null;
}

export interface PurchaseSaveRequest {
  pharmacyLocationId: number;
  supplierId: number;
  supplierInvoiceNumber?: string | null;
  invoiceDate?: string | null;
  scheme?: string | null;
  updateSupplierScheme?: boolean;
  notes?: string | null;
  items: PurchaseItemRequest[];
}

export interface PurchaseSchemeRequest {
  scheme?: string | null;
  updateSupplierScheme?: boolean;
}

export interface PurchaseItem {
  id: number;
  medicineId: number;
  medicineName: string;
  baseUnit: string;
  batchNumber: string;
  expiryDate: string;
  unitId: number;
  unitName: string;
  baseUnitsPerUnit: number;
  packUnitName?: string | null;
  packSizeBaseUnits?: number | null;
  quantity: number;
  freeQuantity: number;
  purchaseRate: number;
  mrp: number;
  saleRate: number;
  taxPercent: number;
  taxAmount: number;
  lineTotal: number;
  receivedQtyBaseUnits: number;
  batchId?: number | null;
}

export interface Purchase {
  id: number;
  purchaseNumber: string;
  pharmacyLocationId: number;
  locationName?: string | null;
  supplierId: number;
  supplierName: string;
  supplierScheme?: string | null;
  supplierInvoiceNumber?: string | null;
  invoiceDate: string;
  status: PurchaseStatus;
  subTotal: number;
  taxTotal: number;
  grandTotal: number;
  scheme?: string | null;
  notes?: string | null;
  createdAt: string;
  receivedAt?: string | null;
  receivedBy?: string | null;
  /** Present on the details endpoint or when includeItems=true. */
  items?: PurchaseItem[];
}

export interface PurchaseListQuery extends PageQuery {
  locationId?: number | null;
  supplierId?: number | null;
  medicineId?: number | null;
  status?: PurchaseStatus | null;
  from?: string | null;
  to?: string | null;
  term?: string;
  includeItems?: boolean;
}

// ------------------------------------------------------------------ inventory

export interface InventorySummary {
  medicineId: number;
  medicineName: string;
  genericName?: string | null;
  strength?: string | null;
  dosageForm?: string | null;
  baseUnit: string;
  isActive: boolean;
  reorderLevel: number;
  /** Everything physically recorded in batches, saleable or not. */
  onHandBaseUnits: number;
  /** The part of on-hand stock that can be sold today. */
  sellableStockBaseUnits: number;
  nonSellableBaseUnits: number;
  quarantinedBaseUnits: number;
  isLowStock: boolean;
  nextExpiryDate?: string | null;
}

export interface Batch {
  batchId: number;
  medicineId: number;
  medicineName: string;
  baseUnit: string;
  pharmacyLocationId: number;
  batchNumber: string;
  expiryDate: string;
  daysToExpiry: number;
  receivedQtyBaseUnits: number;
  availableQtyBaseUnits: number;
  quarantinedQtyBaseUnits: number;
  packUnitName?: string | null;
  packSizeBaseUnits?: number | null;
  purchaseRate: number;
  mrp: number;
  saleRate: number;
  batchStatus: BatchStatus;
  isSellable: boolean;
  /** EXPIRED, OUT_OF_STOCK or the batch status when the batch is not saleable. */
  nonSellableReason?: string;
}

export interface InventoryQuery extends PageQuery {
  locationId: number;
  term?: string;
  inStockOnly?: boolean;
}

export interface LedgerQuery extends PageQuery {
  locationId?: number | null;
  medicineId?: number | null;
  batchId?: number | null;
  movementType?: StockMovementType | null;
  from?: string | null;
  to?: string | null;
}

export interface LedgerEntry {
  id: number;
  occurredAt: string;
  pharmacyLocationId: number;
  medicineId: number;
  medicineName: string;
  batchId: number;
  batchNumber: string;
  movementType: StockMovementType;
  bucket: StockBucket;
  quantityBaseUnits: number;
  balanceAfterBaseUnits: number;
  referenceType: string;
  referenceId: number;
  referenceNumber?: string | null;
  reason?: string | null;
  actorUserId: string;
}

export interface StockAdjustmentRequest {
  pharmacyLocationId: number;
  batchId: number;
  adjustmentType: AdjustmentType;
  /** Signed change of the available quantity (Quantity adjustments). */
  quantityBaseUnits?: number | null;
  newStatus?: BatchStatus | null;
  reason: string;
}

export interface StockAdjustment {
  adjustmentId: number;
  adjustmentType: AdjustmentType;
  quantityBaseUnits: number;
  oldStatus?: BatchStatus | null;
  newStatus?: BatchStatus | null;
  reason: string;
  batch: Batch;
}

// ------------------------------------------------------------------ billing

export interface BillItemRequest {
  medicineId: number;
  /** Quantity in the unit given by unitId. */
  quantity: number;
  unitId?: number | null;
  discountPercent?: number | null;
}

export interface BillPaymentRequest {
  paymentMode: string;
  amount: number;
  reference?: string | null;
}

/** A cart. Batches, prices, tax and totals are always worked out by the server. */
export interface BillRequest {
  pharmacyLocationId: number;
  patientId?: string | null;
  customerName?: string | null;
  customerPhone?: string | null;
  prescriptionReference?: string | null;
  notes?: string | null;
  items: BillItemRequest[];
  payments: BillPaymentRequest[];
  idempotencyKey?: string;
}

export interface BillTotals {
  subTotal: number;
  discountTotal: number;
  taxableTotal: number;
  taxTotal: number;
  roundOff: number;
  grandTotal: number;
}

export interface StockShortage {
  medicineId: number;
  medicineName: string;
  baseUnit: string;
  requestedBaseUnits: number;
  availableBaseUnits: number;
  shortBaseUnits: number;
}

export interface BillAllocation {
  batchId: number;
  batchNumber: string;
  expiryDate: string;
  quantityBaseUnits: number;
  ratePerBaseUnit: number;
  mrpPerBaseUnit: number;
  grossAmount: number;
  discountAmount: number;
  taxableAmount: number;
  taxAmount: number;
  lineTotal: number;
}

export interface BillLinePreview {
  lineNumber: number;
  medicineId: number;
  medicineName: string;
  baseUnit: string;
  unitId: number;
  unitName: string;
  quantity: number;
  quantityBaseUnits: number;
  discountPercent: number;
  taxPercent: number;
  grossAmount: number;
  discountAmount: number;
  taxAmount: number;
  lineTotal: number;
  shortBaseUnits: number;
  allocations: BillAllocation[];
}

export interface BillPreview {
  isFulfillable: boolean;
  pricesIncludeTax: boolean;
  lines: BillLinePreview[];
  shortages: StockShortage[];
  totals: BillTotals;
  stockAsOf: string;
}

export interface BillItem {
  id: number;
  lineNumber: number;
  medicineId: number;
  medicineName: string;
  batchId: number;
  batchNumber: string;
  expiryDate: string;
  hsnCode?: string | null;
  unitId: number;
  unitName: string;
  baseUnitsPerUnit: number;
  quantity: number;
  quantityBaseUnits: number;
  ratePerBaseUnit: number;
  mrpPerBaseUnit: number;
  grossAmount: number;
  discountPercent: number;
  discountAmount: number;
  taxPercent: number;
  taxableAmount: number;
  taxAmount: number;
  lineTotal: number;
  refundedQtyBaseUnits: number;
  refundableQtyBaseUnits: number;
  refundedAmount: number;
}

export interface BillPayment {
  id: number;
  paymentMode: string;
  amount: number;
  reference?: string | null;
  status: PaymentStatus;
  receivedAt: string;
}

export interface Bill extends BillTotals {
  id: number;
  billNumber: string;
  pharmacyLocationId: number;
  locationName?: string | null;
  patientId?: string | null;
  customerName?: string | null;
  customerPhone?: string | null;
  prescriptionReference?: string | null;
  notes?: string | null;
  billDate: string;
  status: BillStatus;
  paymentStatus: BillPaymentStatus;
  paidAmount: number;
  balanceAmount: number;
  refundedAmount: number;
  createdBy: string;
  cancelledAt?: string | null;
  cancelledBy?: string | null;
  cancellationReason?: string | null;
  /** True when the response repeats an earlier bill because the idempotency key was reused. */
  idempotentReplay: boolean;
  /** Present on the details endpoint or when includeDetails=true. */
  items?: BillItem[];
  payments?: BillPayment[];
}

export interface BillListQuery extends PageQuery {
  locationId?: number | null;
  status?: BillStatus | null;
  paymentStatus?: BillPaymentStatus | null;
  paymentMode?: string | null;
  medicineId?: number | null;
  batchId?: number | null;
  patientId?: string | null;
  createdBy?: string | null;
  term?: string;
  from?: string | null;
  to?: string | null;
  includeDetails?: boolean;
}

export interface CancelBillRequest {
  reason: string;
  stockDisposition: StockDisposition;
}

// ------------------------------------------------------------------ refunds

export interface RefundItemRequest {
  billItemId: number;
  quantityBaseUnits: number;
  stockDisposition: StockDisposition;
  remarks?: string | null;
}

export interface RefundRequest {
  billId: number;
  reason: string;
  refundMode: string;
  refundReference?: string | null;
  idempotencyKey?: string;
  items: RefundItemRequest[];
}

export interface RefundItem {
  id: number;
  billItemId: number;
  medicineId: number;
  medicineName: string;
  batchId: number;
  batchNumber: string;
  quantityBaseUnits: number;
  amount: number;
  stockDisposition: StockDisposition;
  remarks?: string | null;
}

export interface Refund {
  id: number;
  refundNumber: string;
  billId: number;
  billNumber: string;
  pharmacyLocationId: number;
  locationName?: string | null;
  reason: string;
  refundMode: string;
  refundReference?: string | null;
  totalAmount: number;
  createdAt: string;
  createdBy: string;
  idempotentReplay: boolean;
  /** Present on the details endpoint or when includeItems=true. */
  items?: RefundItem[];
}

export interface RefundListQuery extends PageQuery {
  locationId?: number | null;
  billId?: number | null;
  medicineId?: number | null;
  term?: string;
  from?: string | null;
  to?: string | null;
  includeItems?: boolean;
}

// ------------------------------------------------------------------ reports

export interface SalesSummary {
  from: string;
  to: string;
  billCount: number;
  cancelledBillCount: number;
  subTotal: number;
  discountTotal: number;
  taxTotal: number;
  grossSales: number;
  refundedAmount: number;
  netSales: number;
  paymentsByMode: { paymentMode: string; amount: number }[];
}

export interface StockValuation {
  locationId: number;
  asOf: string;
  onHandValueAtPurchaseRate: number;
  sellableValueAtPurchaseRate: number;
  sellableValueAtSaleRate: number;
  nonSellableValueAtPurchaseRate: number;
}

// ------------------------------------------------------------------ expiry & medicine 360 & dashboard

export interface ExpiryQuery extends PageQuery {
  locationId?: number | null;
  medicineId?: number | null;
  mode?: ExpiryFilterMode;
  pastDays?: number;
  upcomingDays?: number;
  includeOutOfStock?: boolean;
  term?: string;
}

export interface ExpiryBatch {
  batchId: number;
  medicineId: number;
  medicineName: string;
  genericName?: string | null;
  brandName?: string | null;
  strength?: string | null;
  dosageForm?: string | null;
  baseUnit: string;
  pharmacyLocationId: number;
  locationName: string;
  batchNumber: string;
  expiryDate: string;
  daysToExpiry: number;
  expiryState: ExpiryState;
  batchStatus: BatchStatus;
  isSellable: boolean;
  nonSellableReason?: string | null;
  receivedQtyBaseUnits: number;
  availableQtyBaseUnits: number;
  quarantinedQtyBaseUnits: number;
  packUnitName?: string | null;
  packSizeBaseUnits?: number | null;
  packDisplay?: string | null;
  purchaseRate: number;
  mrp: number;
  saleRate: number;
  stockValueAtPurchaseRate: number;
  stockValueAtSaleRate: number;
  stockValueAtMrp: number;
}

export interface ExpiryBucketSummary {
  batchCount: number;
  medicineCount: number;
  totalAvailableQtyBaseUnits: number;
  totalQuarantinedQtyBaseUnits: number;
  valueAtPurchaseRate: number;
  valueAtSaleRate: number;
  valueAtMrp: number;
}

export interface ExpirySummary {
  asOfDate: string;
  locationId?: number | null;
  pastDays: number;
  upcomingDays: number;
  allExpired: ExpiryBucketSummary;
  recentlyExpired: ExpiryBucketSummary;
  expiringIn7Days: ExpiryBucketSummary;
  expiringIn30Days: ExpiryBucketSummary;
  expiringInUpcomingDays: ExpiryBucketSummary;
}

export interface MedicineSalesQuery extends PageQuery {
  locationId?: number | null;
  medicineId?: number | null;
  batchId?: number | null;
  patientId?: string | null;
  billStatus?: BillStatus | null;
  paymentStatus?: BillPaymentStatus | null;
  includeCancelled?: boolean;
  from?: string | null;
  to?: string | null;
  term?: string;
}

export interface MedicineSaleHistory {
  billItemId: number;
  billId: number;
  billNumber: string;
  billDate: string;
  lineNumber: number;
  billStatus: BillStatus;
  paymentStatus: BillPaymentStatus;
  pharmacyLocationId: number;
  locationName: string;
  medicineId: number;
  medicineName: string;
  genericName?: string | null;
  brandName?: string | null;
  baseUnit: string;
  batchId: number;
  batchNumber: string;
  expiryDate: string;
  unitId: number;
  unitName: string;
  baseUnitsPerUnit: number;
  quantity: number;
  quantityBaseUnits: number;
  ratePerBaseUnit: number;
  mrpPerBaseUnit: number;
  grossAmount: number;
  discountPercent: number;
  discountAmount: number;
  taxPercent: number;
  taxableAmount: number;
  taxAmount: number;
  lineTotal: number;
  refundedQtyBaseUnits: number;
  refundedAmount: number;
  netQuantityBaseUnits: number;
  netAmount: number;
  patientId?: string | null;
  customerName?: string | null;
  customerPhone?: string | null;
  prescriptionReference?: string | null;
  soldBy: string;
}

export interface MedicineSalesBreakdown {
  medicineId: number;
  medicineName: string;
  genericName?: string | null;
  baseUnit: string;
  billCount: number;
  soldQtyBaseUnits: number;
  refundedQtyBaseUnits: number;
  netQtyBaseUnits: number;
  grossSales: number;
  refundedAmount: number;
  netSales: number;
  lastSoldAt?: string | null;
}

export interface LocationSalesBreakdown {
  locationId: number;
  locationName: string;
  billCount: number;
  soldQtyBaseUnits: number;
  grossSales: number;
  refundedAmount: number;
  netSales: number;
}

export interface DailySalesBreakdown {
  date: string;
  billCount: number;
  soldQtyBaseUnits: number;
  grossSales: number;
  refundedAmount: number;
  netSales: number;
}

export interface MedicineSalesSummary {
  from: string;
  to: string;
  locationId?: number | null;
  medicineId?: number | null;
  totalBills: number;
  totalLinesSold: number;
  totalQuantityBaseUnits: number;
  totalGrossAmount: number;
  totalDiscountAmount: number;
  totalTaxAmount: number;
  totalGrossSales: number;
  totalRefundedAmount: number;
  totalNetSales: number;
  byMedicine: MedicineSalesBreakdown[];
  byLocation: LocationSalesBreakdown[];
  byDate: DailySalesBreakdown[];
}

export interface MedicineHistoryQuery extends PageQuery {
  locationId?: number | null;
  batchId?: number | null;
  eventType?: MedicineHistoryEventType | null;
  from?: string | null;
  to?: string | null;
  term?: string;
}

export interface MedicineHistoryEvent {
  occurredAt: string;
  eventType: MedicineHistoryEventType;
  pharmacyLocationId: number;
  locationName: string;
  medicineId: number;
  medicineName: string;
  baseUnit: string;
  batchId: number;
  batchNumber: string;
  expiryDate?: string | null;
  quantityBaseUnits: number;
  unitName?: string | null;
  unitQuantity?: number | null;
  balanceAfterBaseUnits?: number | null;
  ratePerBaseUnit?: number | null;
  mrpPerBaseUnit?: number | null;
  discountAmount?: number | null;
  taxAmount?: number | null;
  amount?: number | null;
  referenceType: string;
  referenceId: number;
  referenceNumber?: string | null;
  relatedReferenceNumber?: string | null;
  partyType: 'Supplier' | 'Patient' | 'WalkIn' | 'Internal';
  partyId?: string | null;
  partyName?: string | null;
  partyPhone?: string | null;
  prescriptionReference?: string | null;
  documentStatus?: string | null;
  paymentStatus?: string | null;
  stockDisposition?: string | null;
  actorUserId: string;
  reason?: string | null;
}

export interface MedicineLocationStock {
  locationId: number;
  locationName: string;
  isActive: boolean;
  onHandBaseUnits: number;
  sellableBaseUnits: number;
  nonSellableBaseUnits: number;
  quarantinedBaseUnits: number;
  activeBatchCount: number;
  expiredBatchCount: number;
  nextExpiryDate?: string | null;
}

export interface MedicineOverview {
  medicine: Medicine;
  locationId?: number | null;
  from?: string | null;
  to?: string | null;
  stock: {
    totalOnHandBaseUnits: number;
    totalSellableBaseUnits: number;
    totalNonSellableBaseUnits: number;
    totalQuarantinedBaseUnits: number;
    nextExpiryDate?: string | null;
    stockValueAtPurchaseRate: number;
    stockValueAtSaleRate: number;
    byLocation: MedicineLocationStock[];
  };
  activity: {
    purchaseCount: number;
    purchasedQtyBaseUnits: number;
    freeQtyBaseUnits: number;
    totalPurchaseAmount: number;
    lastPurchasedAt?: string | null;
    billCount: number;
    cancelledBillCount: number;
    soldQtyBaseUnits: number;
    cancelledQtyBaseUnits: number;
    totalGrossSales: number;
    totalDiscountAmount: number;
    totalTaxAmount: number;
    totalNetSales: number;
    lastSoldAt?: string | null;
    refundCount: number;
    refundedQtyBaseUnits: number;
    totalRefundedAmount: number;
    lastRefundedAt?: string | null;
    adjustmentCount: number;
    netAdjustedQtyBaseUnits: number;
    estimatedCostOfSoldGoods: number;
    estimatedGrossProfit: number;
  };
}

export interface PharmacyDashboardQuery {
  locationId?: number | null;
  from?: string | null;
  to?: string | null;
  nearExpiryDays?: number;
  recentExpiredDays?: number;
}

export interface PharmacyDashboard {
  asOfUtc: string;
  businessDate: string;
  from: string;
  to: string;
  locationId?: number | null;
  locations: PharmacyLocation[];
  catalog: {
    totalMedicines: number;
    activeMedicines: number;
    activeSuppliers: number;
    totalAccessibleLocations: number;
    activeAccessibleLocations: number;
  };
  stockHealth: {
    onHandValueAtPurchaseRate: number;
    sellableValueAtPurchaseRate: number;
    sellableValueAtSaleRate: number;
    nonSellableValueAtPurchaseRate: number;
    lowStockMedicineCount: number;
    outOfStockMedicineCount: number;
    expiredBatchCount: number;
    recentlyExpiredBatchCount: number;
    nearExpiryBatchCount: number;
    expiredStockValueAtPurchaseRate: number;
    nearExpiryStockValueAtPurchaseRate: number;
  };
  sales: SalesSummary;
  purchases: {
    draftCount: number;
    receivedCount: number;
    cancelledCount: number;
    receivedGrandTotal: number;
  };
  refunds: {
    refundCount: number;
    totalRefundAmount: number;
  };
  topSellingMedicines: MedicineSalesBreakdown[];
  recentBills: Bill[];
  urgentExpiryBatches: ExpiryBatch[];
}

// ------------------------------------------------------------------ permissions

export interface PharmacyAccess {
  isEnabled: boolean;
  permissions: PharmacyPermission[];
}

/** Permission names checked by the server. The client reads them from GET /api/pharmacy/access to hide what would be refused. */
export type PharmacyPermission =
  | 'Pharmacy.Medicines.View'
  | 'Pharmacy.Medicines.Manage'
  | 'Pharmacy.Purchases.Manage'
  | 'Pharmacy.Inventory.View'
  | 'Pharmacy.Inventory.Adjust'
  | 'Pharmacy.Billing.Create'
  | 'Pharmacy.Billing.View'
  | 'Pharmacy.Billing.Cancel'
  | 'Pharmacy.Refunds.Manage'
  | 'Pharmacy.Reports.View'
  | 'Pharmacy.Locations.Manage';
