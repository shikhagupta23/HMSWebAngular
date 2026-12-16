import { inject, Injectable } from '@angular/core';
import { HttpClient, HttpContext, HttpParams } from '@angular/common/http';
import { Observable, throwError } from 'rxjs';
import { catchError, map } from 'rxjs/operators';
import { ApiEndpoints } from '../../../shared/constants/api-endpoints';
import { SKIP_LOADER } from '../../../shared/interceptors/loader.interceptor';
import {
  Batch,
  Bill,
  BillListQuery,
  BillPaymentRequest,
  BillPreview,
  BillRequest,
  CancelBillRequest,
  ExpiryBatch,
  ExpiryQuery,
  ExpirySummary,
  InventoryQuery,
  InventorySummary,
  LedgerEntry,
  LedgerQuery,
  LocationSaveRequest,
  Medicine,
  MedicineHistoryEvent,
  MedicineHistoryQuery,
  MedicineListQuery,
  MedicineOverview,
  MedicineSaleHistory,
  MedicineSalesQuery,
  MedicineSalesSummary,
  MedicineSaveRequest,
  MedicineSearchResult,
  PageQuery,
  Paged,
  PharmacyAccess,
  PharmacyApiResponse,
  PharmacyDashboard,
  PharmacyDashboardQuery,
  PharmacyLocation,
  Purchase,
  PurchaseListQuery,
  PurchaseSaveRequest,
  PurchaseSchemeRequest,
  Refund,
  RefundListQuery,
  RefundRequest,
  SalesSummary,
  StockAdjustment,
  StockAdjustmentRequest,
  StockValuation,
  Supplier,
  SupplierListQuery,
  SupplierSaveRequest,
} from '../models/pharmacy.models';
import { PharmacyError, toPharmacyError } from './pharmacy-error';

type Query = object | null | undefined;

/**
 * Typed client for every Pharmacy endpoint. The global auth and loader interceptors apply. Each call
 * unwraps the response envelope and fails with a PharmacyError instead of a raw HttpErrorResponse.
 * No call sends a hospital id: the server always uses the authenticated user's hospital.
 */
@Injectable({ providedIn: 'root' })
export class PharmacyApiService {
  private readonly http = inject(HttpClient);
  private readonly urls = ApiEndpoints.PHARMACY;

  // ------------------------------------------------------------------ access

  getAccess(): Observable<PharmacyAccess> {
    return this.http
      .get<unknown>(this.urls.ACCESS, { context: contextFor(true) })
      .pipe(
        map((response) => unwrapAccessResponse(response)),
        catchError((error) => throwError(() => toPharmacyError(error))),
      );
  }

  // ------------------------------------------------------------------ locations

  getLocations(): Observable<PharmacyLocation[]> {
    return this.get(this.urls.LOCATIONS);
  }

  createLocation(request: LocationSaveRequest): Observable<PharmacyLocation> {
    return this.post(this.urls.LOCATIONS, request);
  }

  updateLocation(id: number, request: LocationSaveRequest): Observable<PharmacyLocation> {
    return this.put(this.urls.LOCATION(id), request);
  }

  getLocationUsers(id: number): Observable<string[]> {
    return this.get(this.urls.LOCATION_USERS(id));
  }

  /** Replaces the users assigned to a location. An empty list opens it to every pharmacy user. */
  setLocationUsers(id: number, userIds: string[]): Observable<string[]> {
    return this.put(this.urls.LOCATION_USERS(id), { userIds });
  }

  // ------------------------------------------------------------------ medicines

  getMedicines(query: MedicineListQuery): Observable<Paged<Medicine>> {
    return this.getPaged(this.urls.MEDICINES, query);
  }

  getMedicine(id: number): Observable<Medicine> {
    return this.get(this.urls.MEDICINE(id));
  }

  createMedicine(request: MedicineSaveRequest): Observable<Medicine> {
    return this.post(this.urls.MEDICINES, request);
  }

  updateMedicine(id: number, request: MedicineSaveRequest): Observable<Medicine> {
    return this.put(this.urls.MEDICINE(id), request);
  }

  setMedicineStatus(id: number, isActive: boolean): Observable<Medicine> {
    return this.unwrap(this.http.patch<PharmacyApiResponse<Medicine>>(this.urls.MEDICINE_STATUS(id), { isActive }));
  }

  /**
   * Searches by name, generic name, brand, SKU or barcode. Each result already carries its saleable
   * stock at the location, so no second request is needed for the stock label. Runs without the
   * full-screen loader because it is called while the user types.
   */
  searchMedicines(term: string, locationId: number, limit = 15): Observable<MedicineSearchResult[]> {
    return this.get(this.urls.MEDICINE_SEARCH, { term, locationId, limit }, true);
  }

  getMedicineOverview(
    medicineId: number,
    query?: { locationId?: number | null; from?: string | null; to?: string | null },
  ): Observable<MedicineOverview> {
    return this.get(this.urls.MEDICINE_OVERVIEW(medicineId), query);
  }

  getMedicineHistory(medicineId: number, query: MedicineHistoryQuery): Observable<Paged<MedicineHistoryEvent>> {
    return this.getPaged(this.urls.MEDICINE_HISTORY(medicineId), query);
  }

  getMedicineSalesByMedicine(medicineId: number, query: Omit<MedicineSalesQuery, 'medicineId'>): Observable<Paged<MedicineSaleHistory>> {
    return this.getPaged(this.urls.MEDICINE_SALES(medicineId), query);
  }

  // ------------------------------------------------------------------ suppliers

  getSuppliers(query: SupplierListQuery): Observable<Paged<Supplier>> {
    return this.getPaged(this.urls.SUPPLIERS, query);
  }

  getSupplier(id: number): Observable<Supplier> {
    return this.get(this.urls.SUPPLIER(id));
  }

  createSupplier(request: SupplierSaveRequest): Observable<Supplier> {
    return this.post(this.urls.SUPPLIERS, request);
  }

  updateSupplier(id: number, request: SupplierSaveRequest): Observable<Supplier> {
    return this.put(this.urls.SUPPLIER(id), request);
  }

  // ------------------------------------------------------------------ purchases

  getPurchases(query: PurchaseListQuery): Observable<Paged<Purchase>> {
    return this.getPaged(this.urls.PURCHASES, query);
  }

  getPurchase(id: number): Observable<Purchase> {
    return this.get(this.urls.PURCHASE(id));
  }

  /** Creates a draft. Stock is not affected until the draft is received. */
  createPurchase(request: PurchaseSaveRequest): Observable<Purchase> {
    return this.post(this.urls.PURCHASES, request);
  }

  updatePurchase(id: number, request: PurchaseSaveRequest): Observable<Purchase> {
    return this.put(this.urls.PURCHASE(id), request);
  }

  /** Receives the draft into stock (batches and ledger entries are created atomically). */
  receivePurchase(id: number): Observable<Purchase> {
    return this.post(this.urls.PURCHASE_RECEIVE(id), {});
  }

  cancelPurchase(id: number): Observable<Purchase> {
    return this.post(this.urls.PURCHASE_CANCEL(id), {});
  }

  updatePurchaseScheme(id: number, request: PurchaseSchemeRequest): Observable<Purchase> {
    return this.unwrap(this.http.patch<PharmacyApiResponse<Purchase>>(this.urls.PURCHASE_SCHEME(id), request));
  }

  // ------------------------------------------------------------------ inventory

  getInventory(query: InventoryQuery): Observable<Paged<InventorySummary>> {
    return this.getPaged(this.urls.INVENTORY, query);
  }

  getBatches(medicineId: number, locationId: number, includeEmpty = false): Observable<Batch[]> {
    return this.get(this.urls.INVENTORY_BATCHES(medicineId), { locationId, includeEmpty });
  }

  getLowStock(locationId: number, page: PageQuery): Observable<Paged<InventorySummary>> {
    return this.getPaged(this.urls.INVENTORY_LOW_STOCK, { locationId, ...page });
  }

  getNearExpiry(locationId: number, days: number, page: PageQuery): Observable<Paged<Batch>> {
    return this.getPaged(this.urls.INVENTORY_NEAR_EXPIRY, { locationId, days, ...page });
  }

  getExpired(locationId: number, page: PageQuery): Observable<Paged<Batch>> {
    return this.getPaged(this.urls.INVENTORY_EXPIRED, { locationId, ...page });
  }

  getExpiryBatches(query: ExpiryQuery): Observable<Paged<ExpiryBatch>> {
    return this.getPaged(this.urls.INVENTORY_EXPIRY, query);
  }

  getLedger(query: LedgerQuery): Observable<Paged<LedgerEntry>> {
    return this.getPaged(this.urls.INVENTORY_LEDGER, query);
  }

  /** Stock correction or batch status change. A reason is mandatory. */
  adjustStock(request: StockAdjustmentRequest): Observable<StockAdjustment> {
    return this.post(this.urls.INVENTORY_ADJUSTMENTS, request);
  }

  // ------------------------------------------------------------------ billing

  /** Validates a cart and returns batch allocation, prices, tax and totals. Commits nothing. */
  previewBill(request: BillRequest): Observable<BillPreview> {
    return this.post(this.urls.BILLING_PREVIEW, request, true);
  }

  /**
   * Creates the bill. `idempotencyKey` is required: sending the same request again with the same key
   * returns the bill that was already created instead of billing (and deducting stock) twice.
   */
  createBill(request: BillRequest): Observable<Bill> {
    return this.post(this.urls.BILLING, request);
  }

  getBills(query: BillListQuery): Observable<Paged<Bill>> {
    return this.getPaged(this.urls.BILLING, query);
  }

  getBill(id: number): Observable<Bill> {
    return this.get(this.urls.BILL(id));
  }

  /** Printable invoice as an HTML document. */
  getInvoiceHtml(id: number): Observable<string> {
    return this.http
      .get(this.urls.BILL_INVOICE(id), { params: toParams({ format: 'html' }), responseType: 'text' })
      .pipe(catchError((error) => throwError(() => toPharmacyError(error))));
  }

  cancelBill(id: number, request: CancelBillRequest): Observable<Bill> {
    return this.post(this.urls.BILL_CANCEL(id), request);
  }

  addPayment(id: number, request: BillPaymentRequest): Observable<Bill> {
    return this.post(this.urls.BILL_PAYMENTS(id), request);
  }

  // ------------------------------------------------------------------ refunds

  createRefund(request: RefundRequest): Observable<Refund> {
    return this.post(this.urls.REFUNDS, request);
  }

  getRefunds(query: RefundListQuery): Observable<Paged<Refund>> {
    return this.getPaged(this.urls.REFUNDS, query);
  }

  getRefund(id: number): Observable<Refund> {
    return this.get(this.urls.REFUND(id));
  }

  // ------------------------------------------------------------------ reports

  getSalesSummary(query: { locationId?: number | null; from?: string | null; to?: string | null }): Observable<SalesSummary> {
    return this.get(this.urls.REPORT_SALES_SUMMARY, query);
  }

  getStockValuation(locationId: number): Observable<StockValuation> {
    return this.get(this.urls.REPORT_STOCK_VALUATION, { locationId });
  }

  getExpirySummary(query?: { locationId?: number | null; pastDays?: number; upcomingDays?: number }): Observable<ExpirySummary> {
    return this.get(this.urls.REPORT_EXPIRY_SUMMARY, query);
  }

  getMedicineSales(query: MedicineSalesQuery): Observable<Paged<MedicineSaleHistory>> {
    return this.getPaged(this.urls.REPORT_MEDICINE_SALES, query);
  }

  getMedicineSalesSummary(query?: {
    locationId?: number | null;
    medicineId?: number | null;
    from?: string | null;
    to?: string | null;
    top?: number;
  }): Observable<MedicineSalesSummary> {
    return this.get(this.urls.REPORT_MEDICINE_SALES_SUMMARY, query);
  }

  getDashboard(query?: PharmacyDashboardQuery): Observable<PharmacyDashboard> {
    return this.get(this.urls.REPORT_DASHBOARD, query);
  }

  // ------------------------------------------------------------------ plumbing

  private get<T>(url: string, query?: Query, background = false): Observable<T> {
    return this.unwrap(this.http.get<PharmacyApiResponse<T>>(url, { params: toParams(query), context: contextFor(background) }));
  }

  private getPaged<T>(url: string, query?: Query): Observable<Paged<T>> {
    return this.http.get<PharmacyApiResponse<T[]>>(url, { params: toParams(query) }).pipe(
      map((response) => {
        if (!response?.success) throw failed(response);
        const items = response.data ?? [];
        return {
          items,
          pagination: response.pagination ?? { page: 1, pageSize: items.length, totalCount: items.length, totalPages: 1 },
        };
      }),
      catchError((error) => throwError(() => toPharmacyError(error))),
    );
  }

  private post<T>(url: string, body: unknown, background = false): Observable<T> {
    return this.unwrap(this.http.post<PharmacyApiResponse<T>>(url, body, { context: contextFor(background) }));
  }

  private put<T>(url: string, body: unknown): Observable<T> {
    return this.unwrap(this.http.put<PharmacyApiResponse<T>>(url, body));
  }

  private unwrap<T>(request: Observable<PharmacyApiResponse<T>>): Observable<T> {
    return request.pipe(
      map((response) => {
        if (!response?.success) throw failed(response);
        return response.data as T;
      }),
      catchError((error) => throwError(() => toPharmacyError(error))),
    );
  }
}

function failed(response: PharmacyApiResponse<unknown> | null | undefined): PharmacyError {
  return new PharmacyError('server', 200, response?.errorCode ?? 'UNEXPECTED_ERROR',
    response?.message || 'Something went wrong. Please try again later.', response?.errors ?? [], response?.details ?? null);
}

function contextFor(background: boolean): HttpContext {
  return new HttpContext().set(SKIP_LOADER, background);
}

function unwrapAccessResponse(response: unknown): PharmacyAccess {
  if (!response || typeof response !== 'object') {
    throw failed(undefined);
  }
  const body = response as Record<string, unknown>;
  const hasEnvelopeFlag = 'success' in body || 'isSuccess' in body || 'Success' in body || 'IsSuccess' in body;
  if (hasEnvelopeFlag) {
    const ok = body['success'] ?? body['isSuccess'] ?? body['Success'] ?? body['IsSuccess'];
    if (!ok) {
      throw failed(body as unknown as PharmacyApiResponse<unknown>);
    }
    const data = (body['data'] ?? body['Data']) as Record<string, unknown> | undefined;
    return normalizeAccess(data);
  }
  if ('isEnabled' in body || 'IsEnabled' in body) {
    return normalizeAccess(body);
  }
  throw failed(body as unknown as PharmacyApiResponse<unknown>);
}

function normalizeAccess(raw: Record<string, unknown> | undefined | null): PharmacyAccess {
  const isEnabled = Boolean(raw?.['isEnabled'] ?? raw?.['IsEnabled']);
  const permissions = (raw?.['permissions'] ?? raw?.['Permissions'] ?? []) as PharmacyAccess['permissions'];
  return { isEnabled, permissions: Array.isArray(permissions) ? permissions : [] };
}

/** Query string from an object, leaving out null, undefined and empty values. */
export function toParams(query: Query): HttpParams {
  let params = new HttpParams();
  for (const [key, value] of Object.entries(query ?? {})) {
    if (value === null || value === undefined || value === '') continue;
    params = params.set(key, String(value));
  }
  return params;
}
