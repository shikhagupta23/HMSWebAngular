import { TestBed } from '@angular/core/testing';
import { CommonModule } from '@angular/common';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideZonelessChangeDetection } from '@angular/core';
import { provideRouter, Router, RouterModule, UrlTree } from '@angular/router';
import { Observable, of, Subject, throwError } from 'rxjs';
import { PharmacyAccessService } from './pharmacy-access-service';
import { PharmacyApiService } from './pharmacy-api-service';
import { PharmacyContextService } from './pharmacy-context-service';
import { AuthService } from '../../auth/services/auth-service';
import { pharmacyGuard, pharmacyLandingGuard, pharmacyPermissionGuard } from '../guards/pharmacy.guard';
import { MenuService } from '../../../shared/services/menu-service';
import { MenuItem } from '../../../shared/constants/menu.config';
import { AdminSidebar } from '../../../shared/components/admin-sidebar/admin-sidebar';
import { AsidebarService } from '../../../shared/components/asidebar/services/asidebar-service';
import { ApiEndpoints } from '../../../shared/constants/api-endpoints';
import { FeatureAccessKeys } from '../../../shared/constants/feature-access-keys';
import { ClinicalFormsAccessService } from '../../doctor/modules/clinical-forms/services/clinical-forms-access-service';
import { PharmacyAccess } from '../models/pharmacy.models';
import { PharmacyError } from './pharmacy-error';

describe('Pharmacy access', () => {
  let getAccess: jasmine.Spy<() => Observable<PharmacyAccess>>;
  let loadContext: jasmine.Spy<() => Observable<unknown[]>>;
  let token: string | null;
  let role: string | null;
  let access: PharmacyAccessService;

  beforeEach(() => {
    token = 'token-1';
    role = 'Doctor';
    getAccess = jasmine.createSpy('getAccess').and.returnValue(
      of({ isEnabled: true, permissions: ['Pharmacy.Medicines.View', 'Pharmacy.Inventory.View'] }),
    );
    loadContext = jasmine.createSpy('loadContext').and.returnValue(of([]));

    TestBed.configureTestingModule({
      providers: [
        provideZonelessChangeDetection(),
        provideRouter([]),
        { provide: PharmacyApiService, useValue: { getAccess } },
        { provide: PharmacyContextService, useValue: { load: loadContext } },
        { provide: ClinicalFormsAccessService, useValue: { isEnabled: () => false, has: () => false } },
        {
          provide: AuthService,
          useValue: {
            getToken: () => token,
            getUserRole: () => role,
            get role() {
              return role;
            },
            hasFeature: () => false,
            hasAnyExtendableFeature: () => false,
          },
        },
      ],
    });
    access = TestBed.inject(PharmacyAccessService);
  });

  describe('PharmacyAccessService', () => {
    it('loads access once per login and exposes permissions', () => {
      access.load().subscribe();
      access.load().subscribe();
      expect(getAccess).toHaveBeenCalledTimes(1);
      expect(access.isEnabled()).toBeTrue();
      expect(access.can('Pharmacy.Inventory.View')).toBeTrue();
      expect(access.can('Pharmacy.Billing.Create')).toBeFalse();
      expect(access.canAny('Pharmacy.Billing.Create', 'Pharmacy.Medicines.View')).toBeTrue();
    });

    it('reloads after a new login', () => {
      access.load().subscribe();
      token = 'token-2';
      access.load().subscribe();
      expect(getAccess).toHaveBeenCalledTimes(2);
    });

    it('means no access when the call fails or nobody is logged in', () => {
      getAccess.and.returnValue(throwError(() => new PharmacyError('forbidden', 403, 'FORBIDDEN', 'Forbidden')));
      access.load().subscribe();
      expect(access.isEnabled()).toBeFalse();

      token = null;
      let result: PharmacyAccess | undefined;
      access.load().subscribe((r) => (result = r));
      expect(result?.isEnabled).toBeFalse();
      expect(getAccess).toHaveBeenCalledTimes(1);
    });

    it('falls back to login featureList only when /api/pharmacy/access returns 404', () => {
      const auth = TestBed.inject(AuthService) as unknown as { hasFeature: (k: string) => boolean };
      spyOn(auth, 'hasFeature').and.callFake((k: string) => k === FeatureAccessKeys.Pharmacy);
      role = 'Admin';
      getAccess.and.returnValue(throwError(() => new PharmacyError('notFound', 404, 'NOT_FOUND', 'Not Found')));
      access.load().subscribe();
      expect(access.isEnabled()).toBeTrue();
      expect(access.can('Pharmacy.Locations.Manage')).toBeTrue();
    });
  });

  describe('pharmacyGuard', () => {
    function runGuard(): boolean | UrlTree {
      let result: boolean | UrlTree = false;
      TestBed.runInInjectionContext(() => {
        (pharmacyGuard({} as never, {} as never) as Observable<boolean | UrlTree>).subscribe((r) => (result = r));
      });
      return result;
    }

    it('allows entry and loads context when the feature is enabled', () => {
      expect(runGuard()).toBeTrue();
      expect(loadContext).toHaveBeenCalledTimes(1);
    });

    it('redirects to homeUrl without loading context when the feature is not enabled', () => {
      getAccess.and.returnValue(of({ isEnabled: false, permissions: [] }));
      const result = runGuard();
      expect(result instanceof UrlTree).toBeTrue();
      expect(TestBed.inject(Router).serializeUrl(result as UrlTree)).toBe('/dashboard');
      expect(loadContext).not.toHaveBeenCalled();

      access.reset();
      role = 'Admin';
      const adminResult = runGuard();
      expect(TestBed.inject(Router).serializeUrl(adminResult as UrlTree)).toBe('/superadmin');
    });
  });

  describe('pharmacyPermissionGuard & pharmacyLandingGuard', () => {
    function runPermissionGuard(): boolean | UrlTree {
      let result: boolean | UrlTree = false;
      TestBed.runInInjectionContext(() => {
        (pharmacyPermissionGuard('Pharmacy.Billing.Create')({} as never, {} as never) as Observable<boolean | UrlTree>).subscribe(
          (r) => (result = r),
        );
      });
      return result;
    }

    it('allows entry when the user has a required permission', () => {
      getAccess.and.returnValue(of({ isEnabled: true, permissions: ['Pharmacy.Billing.Create'] }));
      expect(runPermissionGuard()).toBeTrue();
    });

    it('redirects to landingUrl when missing required permissions', () => {
      const result = runPermissionGuard();
      expect(result instanceof UrlTree).toBeTrue();
      expect(TestBed.inject(Router).serializeUrl(result as UrlTree)).toBe('/pharmacy/inventory');
    });

    it('redirects /pharmacy to the first allowed landing page', () => {
      let result: boolean | UrlTree | undefined;
      TestBed.runInInjectionContext(() => {
        (pharmacyLandingGuard({} as never, {} as never) as Observable<boolean | UrlTree>).subscribe((r) => (result = r));
      });
      expect(result instanceof UrlTree).toBeTrue();
      expect(TestBed.inject(Router).serializeUrl(result as UrlTree)).toBe('/pharmacy/inventory');
    });
  });

  describe('menu visibility', () => {
    const items: MenuItem[] = [
      { label: 'Patients', icon: '', route: '/patient', roles: ['Doctor'] },
      {
        label: 'Pharmacy',
        icon: '',
        roles: ['Doctor'],
        requiresPharmacy: true,
        children: [
          { label: 'New Sale', icon: '', route: '/pharmacy/billing/new', roles: ['Doctor'], pharmacyPermissions: ['Pharmacy.Billing.Create'] },
          { label: 'Inventory', icon: '', route: '/pharmacy/inventory', roles: ['Doctor'], pharmacyPermissions: ['Pharmacy.Inventory.View'] },
        ],
      },
    ];

    it('hides Pharmacy until the server reports access, then shows permitted children', () => {
      const menu = TestBed.inject(MenuService);
      expect(menu.getFilteredMenu(items).map((i) => i.label)).toEqual(['Patients']);
      access.load().subscribe();
      const filtered = menu.getFilteredMenu(items);
      expect(filtered.map((i) => i.label)).toEqual(['Patients', 'Pharmacy']);
      expect(filtered[1].children?.map((c) => c.label)).toEqual(['Inventory']);
    });

    it('keeps Pharmacy hidden when the hospital does not have the feature', () => {
      getAccess.and.returnValue(of({ isEnabled: false, permissions: [] }));
      access.load().subscribe();
      expect(TestBed.inject(MenuService).getFilteredMenu(items).map((i) => i.label)).toEqual(['Patients']);
    });
  });
});

describe('PharmacyApiService.getAccess', () => {
  let api: PharmacyApiService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideZonelessChangeDetection(), provideHttpClient(), provideHttpClientTesting()],
    });
    api = TestBed.inject(PharmacyApiService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpMock.verify());

  it('unwraps success, isSuccess, and direct access payloads', () => {
    const results: PharmacyAccess[] = [];
    api.getAccess().subscribe((r) => results.push(r));
    httpMock.expectOne(ApiEndpoints.PHARMACY.ACCESS).flush({ success: true, data: { isEnabled: true, permissions: ['Pharmacy.Billing.View'] } });

    api.getAccess().subscribe((r) => results.push(r));
    httpMock.expectOne(ApiEndpoints.PHARMACY.ACCESS).flush({ isSuccess: true, data: { isEnabled: true, permissions: ['Pharmacy.Inventory.View'] } });

    api.getAccess().subscribe((r) => results.push(r));
    httpMock.expectOne(ApiEndpoints.PHARMACY.ACCESS).flush({ isEnabled: true, permissions: ['Pharmacy.Locations.Manage'] });

    expect(results).toEqual([
      { isEnabled: true, permissions: ['Pharmacy.Billing.View'] },
      { isEnabled: true, permissions: ['Pharmacy.Inventory.View'] },
      { isEnabled: true, permissions: ['Pharmacy.Locations.Manage'] },
    ]);
  });
});

describe('AdminSidebar pharmacy menu refresh', () => {
  it('renders Pharmacy menu for Admin after async pharmacyAccess.load() resolves in zoneless mode', async () => {
    const pharmacySubject = new Subject<PharmacyAccess>();
    const accessState = { enabled: false, perms: [] as string[] };
    await TestBed.configureTestingModule({
      declarations: [AdminSidebar],
      imports: [CommonModule, RouterModule],
      providers: [
        provideZonelessChangeDetection(),
        provideRouter([]),
        { provide: AsidebarService, useValue: { getDoctorDetailsById: () => of({}) } },
        { provide: ClinicalFormsAccessService, useValue: { load: () => of({ isEnabled: false, permissions: [] }), isEnabled: () => false, has: () => false } },
        {
          provide: PharmacyAccessService,
          useValue: {
            load: () => pharmacySubject.asObservable(),
            isEnabled: () => accessState.enabled,
            canAny: (...ps: string[]) => ps.some((p) => accessState.perms.includes(p)),
          },
        },
        {
          provide: AuthService,
          useValue: {
            getUserRole: () => 'Admin',
            get role() {
              return 'Admin';
            },
            currentUser: { userName: 'demohospitaladmin' },
            getLoggedInUserId: () => 'admin-1',
            hasFeature: () => false,
            hasAnyExtendableFeature: () => false,
          },
        },
      ],
    }).compileComponents();

    const fixture = TestBed.createComponent(AdminSidebar);
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).not.toContain('Pharmacy');

    accessState.enabled = true;
    accessState.perms = ['Pharmacy.Billing.View', 'Pharmacy.Locations.Manage'];
    pharmacySubject.next({ isEnabled: true, permissions: ['Pharmacy.Billing.View', 'Pharmacy.Locations.Manage'] });
    pharmacySubject.complete();

    await fixture.whenStable();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Pharmacy');
  });
});
