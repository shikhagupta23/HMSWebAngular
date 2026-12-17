import { inject } from '@angular/core';
import { NgModule } from '@angular/core';
import { CanActivateFn, Router, RouterModule, Routes } from '@angular/router';
import { AuthService } from '../auth/services/auth-service';
import { Dashboard } from './components/dashboard/dashboard';
import { Hospital } from './components/hospital/hospital';
import { Users } from './components/users/users';
import { CreateFeature } from './components/create-feature/create-feature';
import { FeatureAssignment } from './components/feature-assignment/feature-assignment';
import { ChangePassword } from './components/change-password/change-password';
import { ProfileSetting } from './components/profile-setting/profile-setting';
import { UpcomingFollowup } from './components/upcoming-followup/upcoming-followup';
import { LabtestComponent } from '../superadmin/components/labtest/labtest';
import { PrintSettingComponent } from './components/print-setting/print-setting';
import { HospitalDetails } from './components/hospital-details/hospital-details';
import { Package } from './components/package/package';
import { AssignPackage } from './components/assign-package/assign-package';
import { FormPackageManagement } from './components/form-package-management/form-package-management';
import { WhatsAppSettingsComponent } from './components/whatsapp-settings/whatsapp-settings';

const whatsappSettingsGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  const router = inject(Router);
  const role = (auth.getUserRole() ?? '').toLowerCase();
  if (role === 'admin' || role === 'superadmin') {
    return true;
  }
  return router.parseUrl(role === 'pharmacist' ? '/pharmacy' : '/dashboard');
};

const routes: Routes = [
  { path: '', component: Dashboard },
  { path: 'hospital', component: Hospital },
  { path: 'user', component: Users },
  { path: 'create-feature', component: CreateFeature },
  { path: 'feature-assignment', component: FeatureAssignment },
  { path: 'change-password', component: ChangePassword },
  { path: 'profile-setting', component: ProfileSetting },
  { path: 'upcoming-followup', component: UpcomingFollowup },
  { path: 'labtest', component: LabtestComponent },
  { path: 'print-setting', component: PrintSettingComponent },
  {
    path: 'whatsapp-settings',
    component: WhatsAppSettingsComponent,
    canActivate: [whatsappSettingsGuard],
  },
  { path: 'package', component: Package},
  { path: 'assign-package', component: AssignPackage},
  { path: 'form-packages', component: FormPackageManagement },
  // Clinical Forms global template builder (SuperAdmin; the server authorizes every call).
  { path: 'clinical-forms', loadChildren: () => import('./form-builder/form-builder-module').then((m) => m.FormBuilderModule) },
  {path: 'hospital-details/:hospitalName', component: HospitalDetails}
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule],
})
export class SuperadminRoutingModule {}
