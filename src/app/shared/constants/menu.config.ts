import { FeatureAccessKeys } from "./feature-access-keys";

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
