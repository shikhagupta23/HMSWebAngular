import { FeatureAccessKeys } from "./feature-access-keys";
import { PharmacyPermission } from "../../modules/pharmacy/models/pharmacy.models";

export interface MenuItem {
  label: string;
  icon: string;
  route?: string | ((role: string) => string);  roles: string[];
  hidden?: boolean;
  action?: string;   
  expanded?: boolean;
  children?: MenuItem[]; 
  featureKey?: string; 
  /** Shown only when the server's Clinical Forms access check (getAccess) reports the feature enabled. */
  requiresClinicalForms?: boolean;
  /** Additionally requires this server-reported Clinical Forms permission (e.g. 'ManageHospitalTemplates'). */
  clinicalFormsPermission?: string;
  /** Shown only when the server's Pharmacy access check reports the feature enabled. */
  requiresPharmacy?: boolean;
  /** Shown only when the user has at least one of these Pharmacy permissions. */
  pharmacyPermissions?: PharmacyPermission[];
}

export const MENU_ITEMS: MenuItem[] = [
  {
    label: "Dashboard",
    icon: "fa-solid fa-shapes",
    route: "/dashboard",
    roles: [ "Doctor", "Receptionist"]
  },
  {
    label: "Dashboard",
    icon: "fa-solid fa-shapes",
    route: "/superadmin",
    roles: ["Admin", "SuperAdmin"]
  },
  {
    label: "Hospital",
    icon: "fa-solid fa-hospital",
    route: "/superadmin/hospital",
    roles: ["SuperAdmin"]
  },
  {
    label: "Users",
    icon: "fa-solid fa-users",
    route: "/superadmin/user",
    roles: ["Admin"]
  },
  {
    label: "Patients",
    icon: "fa-solid fa-user-injured",
    route: "/patient/allpatient",
    roles: ["Doctor", "Receptionist", "Admin"]
  },
  {
    label: "Today's Appointments",
    icon: "fa-solid fa-calendar-days",
    route: "/appointment/todayappointments",
    roles: ["Doctor", "Receptionist", "Admin"]
  },
  {
    label: "All Appointments",
    icon: "fa-solid fa-calendar-check",
    route: "/appointment/allappointments",
    roles: ["Doctor", "Receptionist", "Admin"]
  },
  {
    label: "FollowUp Appointments",
    icon: "fa-solid fa-clock-rotate-left",
    route: "/superadmin/upcoming-followup",
    roles: ["Admin", "Receptionist", "Doctor"],
    featureKey: FeatureAccessKeys.UpcomingFollowUp
  },  
  {
    label: "Clinical Forms",
    icon: "fa-solid fa-file-waveform",
    route: "/clinical-forms",
    roles: ["Doctor", "Receptionist", "Admin"],
    requiresClinicalForms: true
  },
  {
    label: "Clinical Forms Configuration",
    icon: "fa-solid fa-sliders",
    route: "/clinical-forms/configuration",
    roles: ["Admin"],
    requiresClinicalForms: true,
    clinicalFormsPermission: "ManageHospitalTemplates"
  },
  {
    label: "Invoice",
    icon: "fa-solid fa-receipt",
    route: "/invoice",
    roles: ["Admin", "Receptionist"]
  },
  {
    label: "Pharmacy",
    icon: "fa-solid fa-prescription-bottle-medical",
    roles: ["Admin", "Pharmacist", "Receptionist", "Doctor"],
    requiresPharmacy: true,
    children: [
      {
        label: "New Sale",
        icon: "fa-solid fa-cash-register",
        route: "/pharmacy/billing/new",
        roles: ["Admin", "Pharmacist", "Receptionist"],
        pharmacyPermissions: ["Pharmacy.Billing.Create"]
      },
      {
        label: "Bills",
        icon: "fa-solid fa-file-invoice-dollar",
        route: "/pharmacy/billing",
        roles: ["Admin", "Pharmacist", "Receptionist"],
        pharmacyPermissions: ["Pharmacy.Billing.View"]
      },
      {
        label: "Refunds",
        icon: "fa-solid fa-rotate-left",
        route: "/pharmacy/refunds",
        roles: ["Admin", "Pharmacist"],
        pharmacyPermissions: ["Pharmacy.Refunds.Manage"]
      },
      {
        label: "Inventory",
        icon: "fa-solid fa-boxes-stacked",
        route: "/pharmacy/inventory",
        roles: ["Admin", "Pharmacist", "Receptionist", "Doctor"],
        pharmacyPermissions: ["Pharmacy.Inventory.View"]
      },
      {
        label: "Expiry Monitor",
        icon: "fa-solid fa-calendar-xmark",
        route: "/pharmacy/expiry",
        roles: ["Admin", "Pharmacist", "Receptionist", "Doctor"],
        pharmacyPermissions: ["Pharmacy.Inventory.View", "Pharmacy.Reports.View"]
      },
      {
        label: "Purchases",
        icon: "fa-solid fa-cart-flatbed",
        route: "/pharmacy/purchases",
        roles: ["Admin", "Pharmacist"],
        pharmacyPermissions: ["Pharmacy.Purchases.Manage"]
      },
      {
        label: "Suppliers",
        icon: "fa-solid fa-truck-field",
        route: "/pharmacy/suppliers",
        roles: ["Admin", "Pharmacist"],
        pharmacyPermissions: ["Pharmacy.Purchases.Manage"]
      },
      {
        label: "Medicines",
        icon: "fa-solid fa-capsules",
        route: "/pharmacy/medicines",
        roles: ["Admin", "Pharmacist", "Receptionist", "Doctor"],
        pharmacyPermissions: ["Pharmacy.Medicines.View", "Pharmacy.Medicines.Manage"]
      },
      {
        label: "Medicine Sales",
        icon: "fa-solid fa-chart-column",
        route: "/pharmacy/reports/medicine-sales",
        roles: ["Admin", "Pharmacist", "Receptionist"],
        pharmacyPermissions: ["Pharmacy.Reports.View", "Pharmacy.Billing.View"]
      },
      {
        label: "Locations",
        icon: "fa-solid fa-location-dot",
        route: "/pharmacy/locations",
        roles: ["Admin"],
        pharmacyPermissions: ["Pharmacy.Locations.Manage"]
      },
      {
        label: "Reports",
        icon: "fa-solid fa-chart-line",
        route: "/pharmacy/reports",
        roles: ["Admin", "Pharmacist"],
        pharmacyPermissions: ["Pharmacy.Reports.View"]
      }
    ]
  },
    {
    label: "Prescription Helper Values",
    icon: "fa-solid fa-file-medical",
    route: "/prescription/prescriptionhelepervalues",
    roles: ["Doctor"]
  },
 {
  label: "Drug Management",
  icon: "fas fa-pills",
  roles: ["Admin", "Receptionist", "Doctor"],
  children: [
    {
      label: "Drug",
      icon: "fas fa-pills",
      route: "/drugmanagement/drug",
      roles: ["Admin","Receptionist", "Doctor"]
    },
    {
      label: "Drug Dose",
      icon: "fas fa-syringe",
      route: "/drugmanagement/drugdose",
      roles: ["Admin","Receptionist", "Doctor"]
    },
    {
      label: "Drug Advice",
      icon: "fas fa-notes-medical",
      route: "/drugmanagement/drugadvice",
      roles: ["Admin","Receptionist", "Doctor"]
    },
    {
      label: "Drug Strength",
      icon: "fas fa-weight-hanging",
      route: "/drugmanagement/drugstrength",
      roles: ["Admin","Receptionist", "Doctor"]
    },
    {
      label: "Drug Type",
      icon: "fas fa-capsules",
      route: "/drugmanagement/drugtype",
      roles: ["Admin","Receptionist", "Doctor"]
    },
    {
      label: "Drug Duration",
      icon: "fas fa-hourglass-half",
      route: "/drugmanagement/drugduration",
      roles: ["Admin","Receptionist", "Doctor"]
    }
  ]
},

  {
    label: "Lab Tests",
    icon: "fas fa-flask",
    route: "/superadmin/labtest",
    roles: ["Admin", "Receptionist"]
  }, 
  {
    label: "Print Settings",
    icon: "fas fa-pills",
    route: "/superadmin/print-setting",
    roles: ["Admin"]
  },
  {
    label: "WhatsApp Settings",
    icon: "fa-brands fa-whatsapp",
    route: "/superadmin/whatsapp-settings",
    roles: ["Admin", "SuperAdmin"]
  }, 
  {
    label: "Create Feature",
    icon: "fa-solid fa-square-plus",
    route: "/superadmin/create-feature",
    roles: ["SuperAdmin"]
  },
  {
    label: "Feature Assignment",
    icon: "fa-solid fa-user-gear",
    route: "/superadmin/feature-assignment",
    roles: ["SuperAdmin", "Admin"]
  },
  {
    label: "Package Management",
    icon: "fa-solid fa-kit-medical",
    route: "/superadmin/package",
    roles: ["SuperAdmin"]
  },
  {
    label: "Form Builder",
    icon: "fa-solid fa-pen-ruler",
    route: "/superadmin/clinical-forms",
    roles: ["SuperAdmin"]
  },
  {
    label: "Assign Package",
    icon: "fa-solid fa-file-medical",
    route: "/superadmin/assign-package",
    roles: ["SuperAdmin"]
  },
  {
    label: "Form Packages",
    icon: "fa-solid fa-boxes-stacked",
    route: "/superadmin/form-packages",
    roles: ["SuperAdmin"]
  }
];
