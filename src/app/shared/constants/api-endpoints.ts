import { environment } from '../../../environment/environment.delvelopment';

const API_BASE_URL = environment.baseUrl;

export const ApiEndpoints = {
  HOSPITAL: {
    GET: (page: number, pageSize: number, search: string) =>
      `${API_BASE_URL}/HospitalAPI/Get?page=${page}&pageSize=${pageSize}&searchTerm=${search}`,
    ADD: `${API_BASE_URL}/HospitalAPI/Post`,
    UPDATE: `${API_BASE_URL}/HospitalAPI/Put`,
    UPDATE_STATUS: `${API_BASE_URL}/HospitalAPI/togglehospitalstatus`,
    GETUSERSBYHOPITALID: `${API_BASE_URL}/ApplicationUserAPI/getUserListByHospitalId`,
  },
  User: {
    GET: (page: number, pageSize: number, search: string, role: string) =>
      `${API_BASE_URL}/ApplicationUserAPI/Get?page=${page}&pageSize=${pageSize}&searchTerm=${search}&filterRole=${role}`,
    ADD: `${API_BASE_URL}/ApplicationUserAPI/CreateUser`,
    UPDATE_STATUS: `${API_BASE_URL}/ApplicationUserAPI/toggleuserstatus`,
    UPDATE: `${API_BASE_URL}/ApplicationUserAPI/UpdateUser`,
     GET_BY_ID: (id: string) =>
    `${API_BASE_URL}/ApplicationUserAPI/Get/${id}`,
  },
  AUTH: {
    LOGIN: `${API_BASE_URL}/Auth/login`,
    REGISTER: `${API_BASE_URL}/auth/register`,
    REFRESH_TOKEN: `${API_BASE_URL}/auth/refresh-token`,
     FORGOT_PASSWORD: `${API_BASE_URL}/Auth/forgotPassword`,
    VERIFY_OTP: `${API_BASE_URL}/Auth/verifyOTP`
  },
  USER_DEVICE: {
    REGISTER: `${API_BASE_URL}/UserDevice/register`,
    LOGOUT: `${API_BASE_URL}/Auth/logout`
  },
  APPOINTMENT: {
    GET: `${API_BASE_URL}/AppointmentAPI/Get`,
    POST: `${API_BASE_URL}/AppointmentAPI/POST`,
    UPCOMING_FOLLOWUP: (
      page: number,
      pageSize: number,
      search: string,
      status: number,
      date: string,
      todays: number
    ) =>
      `${API_BASE_URL}/AppointmentAPI/getUpcomingFollowUpAppointment?page=${page}&pageSize=${pageSize}&search=${encodeURIComponent(
        search || ''
      )}&status=${status}&date=${encodeURIComponent(date || '')}&todays=${encodeURIComponent(
        todays ?? ''
      )}`,
    UPCOMING_FOLLOWUP_BASE: `${API_BASE_URL}/AppointmentAPI/getUpcomingFollowUpAppointment`,
    PAST_FOLLOWUP_BASE: `${API_BASE_URL}/AppointmentAPI/getPastFollowUpAppointment`,
    SEND_FOLLOWUP_REMINDER: (appointmentId: string) =>
      `${API_BASE_URL}/AppointmentAPI/sendFollowUpReminder/${encodeURIComponent(appointmentId)}`,
  },
  PATIENT: {
    GET: (page: number, pageSize: number, search: string) =>
      `${API_BASE_URL}/SelectAPI/getUserList?role=patient&page=${page}&pageSize=${pageSize}&search=${search}`,
    GET_BY_NAME_OR_PHONE: `${API_BASE_URL}/SelectAPI/getUserListbyTerm`,
    GETPATIENTAPPOINTMENTLISTS: `${API_BASE_URL}/AppointmentAPI/getPatientAppointmentHistoryByPatientId`
  },
  USER: {
    GET_ROLE_ID: (roleName?: string) =>
      `${API_BASE_URL}/ApplicationUserAPI/getRoleId${
        roleName ? '?roleName=' + encodeURIComponent(roleName) : ''
      }`,

    CREATE: `${API_BASE_URL}/ApplicationUserAPI/CreateUser`,
    CHANGE_PASSWORD: `${API_BASE_URL}/ApplicationUserAPI/ChangePassword`,
    GET_BY_HOSPITAL_ID: (hospitalId: string) =>
    `${API_BASE_URL}/ApplicationUserAPI/GetbyHospitalId/${hospitalId}`
  },
  MEDICINE: {
    GET: `${API_BASE_URL}/MedicineAPI/getMedicineAsPerHospitalId`,

    GET_MEDICINE_TYPE: `${API_BASE_URL}/MedicineAPI/getMedicineType`,

    POST: `${API_BASE_URL}/MedicineAPI/Post`,
  },
  LABTEST: {
    GET: `${API_BASE_URL}/LabTest/Get`,
  },

  DOCTOR: {
    GET: `${API_BASE_URL}/SelectAPI/getUserList?role=doctor`,
    GETFee: `${API_BASE_URL}/DoctorAPI/getDoctorFee?DoctorId=`,
    GetPatientAsPerDoctor: `${API_BASE_URL}/DoctorAPI/getPatientAsPerDoctorId`,
    GetAllPatientAsPerDoctor: `${API_BASE_URL}/DoctorAPI/getALLPatientByDoctorId`,
    GetDoctorById: `${API_BASE_URL}/DoctorAPI/getDoctorsById?id=`,
    GetMedicineType: `${API_BASE_URL}/DrugManagement/getAllDrugType`,
    GetMedicineList: `${API_BASE_URL}/MedicineAPI/getMedicine?medicineTypeId=`,
    GetLabTest: `${API_BASE_URL}/LabTest/getLabTest`,
    GetFrequency: `${API_BASE_URL}/DoctorAPI/getMedicineFrequency`,
    GetMedicineTimings: `${API_BASE_URL}/DoctorAPI/getMedicineTiming`,
    GetMedicineInstructions: `${API_BASE_URL}/DoctorAPI/getMedicineInstruction`,
    SavePrescription: `${API_BASE_URL}/DoctorAPI/savePrescription`,
    GetPrescriptionByAppointmentId: `${API_BASE_URL}/PrescriptionApi/prescription`,
    UpdateAppointment: `${API_BASE_URL}/Hub/UpdateAppointmentStatus`,
    SAVE_DEPARTMENT: `${API_BASE_URL}/DoctorAPI/saveDoctorDepartment`,
    updateDoctorProfile: `${API_BASE_URL}/DoctorAPI/updateDoctorProfile`,
  },
  DASHBOARD: {
    GETDASHBOARDDATA: `${API_BASE_URL}/DashboardAPI/dashBoardSummary`,
    DASHBOARDSUMMARY: `${API_BASE_URL}/DashboardAPI/dashBoardSummary`,
    GETINACTIVE_USER: `${API_BASE_URL}/ApplicationUserAPI/getInActiveUser`,
  },
  INVOICE: {
    GETINVOICEDATA: `${API_BASE_URL}/Invoice/getAll`,
    GETDELETEINVOICE: `${API_BASE_URL}/Invoice/deleteInvoice`,
    PAYMENTREPORT: `${API_BASE_URL}/Invoice/paymentReport`,
    GET_DOCTOR_APPOINTMENT_BY_STATUS: `${API_BASE_URL}/AppointmentAPI/getDoctorAppointmentByStatus`,
    GET_APPOINTMENT_FEES_BY_ID: `${API_BASE_URL}/AppointmentAPI/getAppointmentFeesById`,
    GET_LAB_FEES_BY_ID: `${API_BASE_URL}/LabTest/getLabFeesById`,
    GET_LAB_FEES_BY_AppointmentID: `${API_BASE_URL}/LabTest/getLabFeesByAppointmentId`,
    CREATE_INVOICE: `${API_BASE_URL}/Invoice/createInvoice`,
    CREATE_PAYMENT: `${API_BASE_URL}/Invoice/createPayment`,
    PRINT_INVOICE: `${API_BASE_URL}/Invoice/print-invoice`,
    GET_REMAINING_AMOUNT: `${API_BASE_URL}/Invoice/getRemainingAmount`
  },
  PROFILE: {
    GETPROFILE: `${API_BASE_URL}/ProfileAPI/getProfile`,
    UPDATEPROFILE: `${API_BASE_URL}/ProfileAPI/updateProfile`,
  },

  PRESCRIPTION: {
    GET_MASTER: `${API_BASE_URL}/SelectAPI/getPrescriptionHelperMaster`,
    GET_VALUES: (masterId: string) =>
      `${API_BASE_URL}/PrescriptionApi/getPrescriptionHelperValues/${masterId}`,
    SAVE: `${API_BASE_URL}/PrescriptionApi/savePrescription`,
    PRINT_HTML: (appointmentId: string) =>`${API_BASE_URL}/PrescriptionApi/print/html/${appointmentId}`,
    SAVE_PRESCRIPTION_HELPER_VALUES: `${API_BASE_URL}/PrescriptionApi/savePrescriptionHelperValues`,
    UPDATE_PRESCRIPTION_HELPER_VALUES:
      `${API_BASE_URL}/PrescriptionApi/prescription-update`,

    DELETE_PRESCRIPTION_HELPER_VALUES: (id: string) =>
      `${API_BASE_URL}/PrescriptionApi/prescription-helper/${id}`,
  },
  FEATURE: {
    GET: (page: number, pageSize: number, search?: string) =>
      `${API_BASE_URL}/FeatureAPI/getFeatures?page=${page}&pageSize=${pageSize}${
        search ? '&searchTerm=' + encodeURIComponent(search) : ''
      }`,
    SAVE: `${API_BASE_URL}/FeatureAPI/save`,
    UPDATE: `${API_BASE_URL}/FeatureAPI/updateFeature`,
    DELETE: (featureId: string) =>
      `${API_BASE_URL}/FeatureAPI/deleteFeature?featureId=${featureId}`,
  },
  FEATURE_ACCESS: {
    GET: (page: number, pageSize: number, search?: string) =>
      `${API_BASE_URL}/FeatureAccessAPI/getFeatureAccess?page=${page}&pageSize=${pageSize}${
        search ? '&searchTerm=' + encodeURIComponent(search) : ''
      }`,
    SAVE: `${API_BASE_URL}/FeatureAccessAPI/saveFeatureAccess`,
    UPDATE_STATUS: `${API_BASE_URL}/FeatureAccessAPI/updateStatus`,
    SAVE_WHATSAPP_FEATURE_DETAIL: `${API_BASE_URL}/FeatureAccessAPI/saveWhatsAppFeatureDetail`,
    GET_WHATSAPP_FEATURE_DETAIL: `${API_BASE_URL}/FeatureAccessAPI/getWhatsAppFeatureDetail`,
  },
  WHATSAPP_CONFIG: {
    METADATA: `${API_BASE_URL}/WhatsAppConfig/metadata`,
    GET: `${API_BASE_URL}/WhatsAppConfig`,
    SAVE: `${API_BASE_URL}/WhatsAppConfig/save`,
    SAVE_TEMPLATE: `${API_BASE_URL}/WhatsAppConfig/template/save`,
    DELETE_TEMPLATE: (eventKey: string) =>
      `${API_BASE_URL}/WhatsAppConfig/template/${encodeURIComponent(eventKey)}`,
    TEST: `${API_BASE_URL}/WhatsAppConfig/test`,
  },
  SELECT: {
    GET_HOSPITAL_LIST: `${API_BASE_URL}/SelectAPI/getHospital?role=admin`,
    GET_FEATURE_LIST: `${API_BASE_URL}/SelectAPI/getFeatureList`,
    GET_SYSTEM_ROLE: `${API_BASE_URL}/SelectAPI/getSystemRole`,
    GET_USER_LIST: (role: string, page: number, pageSize: number, search?: string) =>
      `${API_BASE_URL}/SelectAPI/getUserList?role=${role}&page=${page}&pageSize=${pageSize}${
        search ? '&searchTerm=' + encodeURIComponent(search) : ''
      }`,
    GET_USER_AS_PER_HOSPITAL_FEATURE: (hospitalId: string, featureId: string, role: string) =>
      `${API_BASE_URL}/SelectAPI/getUserAsPerHospitalId` +
      `?hospitalId=${hospitalId}` +
      `&featureId=${featureId}` +
      `&role=${role}`,
      GET_DOCTOR_DEPARTMENT_LIST: `${API_BASE_URL}/SelectAPI/getDoctorDepartmentList`,
  },
    DRUG: {
    SEARCH_BY_NAME: `${API_BASE_URL}/DrugManagement/getDrugByName`,
    GET_DETAILS: `${API_BASE_URL}/DrugManagement/getMedicineDetails`,
  },
   LAB_TEST: {
    GET: (page: number, pageSize: number) =>
      `${API_BASE_URL}/LabTest/Get?page=${page}&pageSize=${pageSize}`,

    ADD: `${API_BASE_URL}/LabTest/Post`,

    UPDATE: `${API_BASE_URL}/LabTest/UpdateLabTest`,

    DELETE: (labTestId: string) =>
      `${API_BASE_URL}/LabTest/DeleteLabTest?labTestId=${labTestId}`,
  },
   PACKAGE: {
    GET: (page: number, pageSize: number) =>
      `${API_BASE_URL}/Package/GetAll?page=${page}&pageSize=${pageSize}`,

    ADD: `${API_BASE_URL}/Package/createPackage`,

    UPDATE: `${API_BASE_URL}/Package/updatePackage`,

    CHANGE_STATUS: (id: string, isActive: boolean) =>
      `${API_BASE_URL}/Package/activate-deactivate?id=${id}&isActive=${isActive}`,

    GET_HOSPITAL_DROPDOWN: 
      `${API_BASE_URL}/HospitalPackage/GetAllHospitalDropdown`,

    GET_PACKAGE_DROPDOWN: 
      `${API_BASE_URL}/HospitalPackage/GetAllPackageDropdown`,

    GET_ACTIVE_PACKAGE: 
      `${API_BASE_URL}/Package/getAllActivePackages`,  
  },

  HOSPITAL_PACKAGE: {
    GET: (page: number, pageSize: number) =>
      `${API_BASE_URL}/HospitalPackage/GetAll?page=${page}&pageSize=${pageSize}`,

    GET_BY_ID: (id: string) =>
      `${API_BASE_URL}/HospitalPackage/${id}`,

    GET_BY_HOSPITAL: (hospitalId: string) =>
      `${API_BASE_URL}/HospitalPackage/hospital/${hospitalId}`,

    GET_ACTIVE_BY_HOSPITAL: (hospitalId: string) =>
      `${API_BASE_URL}/HospitalPackage/active/${hospitalId}`,

    GET_HOSPITAL_DROPDOWN: 
      `${API_BASE_URL}/HospitalPackage/GetAllHospitalDropdown`,

    GET_PACKAGE_DROPDOWN: 
      `${API_BASE_URL}/HospitalPackage/GetAllPackageDropdown`,

    ASSIGN: `${API_BASE_URL}/HospitalPackage`,

    UPDATE: (id: string) =>
      `${API_BASE_URL}/HospitalPackage/${id}`,

    DELETE: (id: string) =>
      `${API_BASE_URL}/HospitalPackage/${id}`,

    CHANGE_STATUS: (id: string, isActive: boolean) =>
      `${API_BASE_URL}/HospitalPackage/activate-deactivate?id=${id}&isActive=${isActive}`,

    GET_ALL: (page: number, pageSize: number) =>
      `${API_BASE_URL}/HospitalPackage/GetAllHospitalPackages?page=${page}&pageSize=${pageSize}`,

  },

  // Clinical Forms global templates (SuperAdmin form builder; platform-level, never hospital-scoped).
  CLINICAL_FORM_TEMPLATES: {
    TEMPLATES: `${API_BASE_URL}/ClinicalFormTemplateAPI/getTemplates`,
    TEMPLATE: (id: string) => `${API_BASE_URL}/ClinicalFormTemplateAPI/getTemplate/${encodeURIComponent(id)}`,
    CREATE_TEMPLATE: `${API_BASE_URL}/ClinicalFormTemplateAPI/createTemplate`,
    UPDATE_TEMPLATE: (id: string) => `${API_BASE_URL}/ClinicalFormTemplateAPI/updateTemplate/${encodeURIComponent(id)}`,
    SET_TEMPLATE_STATUS: (id: string) => `${API_BASE_URL}/ClinicalFormTemplateAPI/setTemplateStatus/${encodeURIComponent(id)}`,
    VERSION: (id: string) => `${API_BASE_URL}/ClinicalFormTemplateAPI/getVersion/${encodeURIComponent(id)}`,
    CREATE_DRAFT_VERSION: (templateId: string) => `${API_BASE_URL}/ClinicalFormTemplateAPI/createDraftVersion/${encodeURIComponent(templateId)}`,
    UPDATE_DRAFT_VERSION: (id: string) => `${API_BASE_URL}/ClinicalFormTemplateAPI/updateDraftVersion/${encodeURIComponent(id)}`,
    DELETE_DRAFT_VERSION: (id: string, rowVersion: string) =>
      `${API_BASE_URL}/ClinicalFormTemplateAPI/deleteDraftVersion/${encodeURIComponent(id)}?rowVersion=${encodeURIComponent(rowVersion)}`,
    PUBLISH_VERSION: (id: string) => `${API_BASE_URL}/ClinicalFormTemplateAPI/publishVersion/${encodeURIComponent(id)}`,
    ARCHIVE_VERSION: (id: string) => `${API_BASE_URL}/ClinicalFormTemplateAPI/archiveVersion/${encodeURIComponent(id)}`,
  },

  // Clinical Forms (hospital/user context always comes from the JWT; no hospitalId is ever sent).
  CLINICAL_FORMS: {
    ACCESS: `${API_BASE_URL}/ClinicalFormAccessAPI/getAccess`,

    ENABLED_FORMS: `${API_BASE_URL}/HospitalClinicalFormAPI/getEnabledForms`,
    EFFECTIVE_FORM: (templateId: string) => `${API_BASE_URL}/HospitalClinicalFormAPI/getEffectiveForm/${encodeURIComponent(templateId)}`,
    AVAILABLE_FORMS: `${API_BASE_URL}/HospitalClinicalFormAPI/getAvailableForms`,
    ENABLE_FORM: `${API_BASE_URL}/HospitalClinicalFormAPI/enableForm`,
    DISABLE_FORM: (templateId: string) => `${API_BASE_URL}/HospitalClinicalFormAPI/disableForm/${encodeURIComponent(templateId)}`,
    UPDATE_CONFIGURATION: (templateId: string) => `${API_BASE_URL}/HospitalClinicalFormAPI/updateConfiguration/${encodeURIComponent(templateId)}`,
    PREVIEW_CONFIGURATION: (templateId: string) => `${API_BASE_URL}/HospitalClinicalFormAPI/previewConfiguration/${encodeURIComponent(templateId)}`,

    CREATE_DRAFT: (patientId: string) => `${API_BASE_URL}/ClinicalFormSubmissionAPI/createDraft/${encodeURIComponent(patientId)}`,
    SUBMISSION: (id: string) => `${API_BASE_URL}/ClinicalFormSubmissionAPI/getSubmission/${encodeURIComponent(id)}`,
    SAVE_DRAFT: (id: string) => `${API_BASE_URL}/ClinicalFormSubmissionAPI/saveDraft/${encodeURIComponent(id)}`,
    CHECK_SUBMISSION: (id: string) => `${API_BASE_URL}/ClinicalFormSubmissionAPI/checkSubmission/${encodeURIComponent(id)}`,
    SUBMIT: (id: string) => `${API_BASE_URL}/ClinicalFormSubmissionAPI/submit/${encodeURIComponent(id)}`,
    AMEND: (id: string) => `${API_BASE_URL}/ClinicalFormSubmissionAPI/amend/${encodeURIComponent(id)}`,
    VOID: (id: string) => `${API_BASE_URL}/ClinicalFormSubmissionAPI/void/${encodeURIComponent(id)}`,
    PATIENT_SUBMISSIONS: (patientId: string) => `${API_BASE_URL}/ClinicalFormSubmissionAPI/getPatientSubmissions/${encodeURIComponent(patientId)}`,
    REVISIONS: (id: string) => `${API_BASE_URL}/ClinicalFormSubmissionAPI/getRevisions/${encodeURIComponent(id)}`,
    REVISION: (id: string, revisionNumber: number) => `${API_BASE_URL}/ClinicalFormSubmissionAPI/getRevision/${encodeURIComponent(id)}/${revisionNumber}`,
    RECORD_CONSENT: (id: string) => `${API_BASE_URL}/ClinicalFormSubmissionAPI/recordConsent/${encodeURIComponent(id)}`,
    CONSENTS: (id: string) => `${API_BASE_URL}/ClinicalFormSubmissionAPI/getConsents/${encodeURIComponent(id)}`,

    UPLOAD_ATTACHMENT: (submissionId: string) => `${API_BASE_URL}/ClinicalFormAttachmentAPI/upload/${encodeURIComponent(submissionId)}`,
    ATTACHMENTS: (submissionId: string) => `${API_BASE_URL}/ClinicalFormAttachmentAPI/getAttachments/${encodeURIComponent(submissionId)}`,
    DOWNLOAD_ATTACHMENT: (attachmentId: string) => `${API_BASE_URL}/ClinicalFormAttachmentAPI/download/${encodeURIComponent(attachmentId)}`,
    DELETE_ATTACHMENT: (attachmentId: string) => `${API_BASE_URL}/ClinicalFormAttachmentAPI/delete/${encodeURIComponent(attachmentId)}`,
    PDF: (submissionId: string) => `${API_BASE_URL}/ClinicalFormPdfAPI/submission/${encodeURIComponent(submissionId)}`,
    REVISION_PDF: (submissionId: string, revisionNumber: number) => `${API_BASE_URL}/ClinicalFormPdfAPI/submission/${encodeURIComponent(submissionId)}/revision/${revisionNumber}`,
  },

  // Clinical Form Packages (per-form packages like Silver/Golden/Diamond with price & form treatments; SuperAdmin sets defaults & grants Admin permission).
  CLINICAL_FORM_PACKAGES: {
    GET_FORM_PACKAGE_CONFIGS: `${API_BASE_URL}/ClinicalFormPackageAPI/getFormPackageConfigs`,
    SAVE_FORM_PACKAGE_CONFIG: (templateId: string) =>
      `${API_BASE_URL}/ClinicalFormPackageAPI/saveFormPackageConfig/${encodeURIComponent(templateId)}`,
    GET_HOSPITAL_PERMISSIONS: `${API_BASE_URL}/ClinicalFormPackageAPI/getHospitalPermissions`,
    SET_HOSPITAL_PERMISSION: `${API_BASE_URL}/ClinicalFormPackageAPI/setHospitalPermission`,
    GET_MY_HOSPITAL_FORM_PACKAGES: `${API_BASE_URL}/ClinicalFormPackageAPI/getMyHospitalFormPackages`,
    SAVE_MY_FORM_PACKAGE_CONFIG: (templateId: string) =>
      `${API_BASE_URL}/ClinicalFormPackageAPI/saveMyFormPackageConfig/${encodeURIComponent(templateId)}`,
    GET_SUBMISSION_PACKAGE: (submissionId: string) =>
      `${API_BASE_URL}/ClinicalFormPackageAPI/getSubmissionPackage/${encodeURIComponent(submissionId)}`,
    SET_SUBMISSION_PACKAGE: (submissionId: string) =>
      `${API_BASE_URL}/ClinicalFormPackageAPI/setSubmissionPackage/${encodeURIComponent(submissionId)}`,
  },

  // Clinical Form Sitting Charges & Package Installments (per-submission treatment sitting tracking linked to Invoices & Payments).
  CLINICAL_FORM_SITTINGS: {
    GET_SUBMISSION_SITTINGS: (submissionId: string) =>
      `${API_BASE_URL}/ClinicalFormSittingAPI/getSubmissionSittings/${encodeURIComponent(submissionId)}`,
    ADD_SUBMISSION_SITTING: (submissionId: string) =>
      `${API_BASE_URL}/ClinicalFormSittingAPI/addSubmissionSitting/${encodeURIComponent(submissionId)}`,
    RECORD_SITTING_PAYMENT: (submissionId: string) =>
      `${API_BASE_URL}/ClinicalFormSittingAPI/recordSittingPayment/${encodeURIComponent(submissionId)}`,
    DELETE_SUBMISSION_SITTING: (entryId: string) =>
      `${API_BASE_URL}/ClinicalFormSittingAPI/deleteSubmissionSitting/${encodeURIComponent(entryId)}`,
  },

  PHARMACY: {
    ACCESS: `${API_BASE_URL}/pharmacy/access`,

    LOCATIONS: `${API_BASE_URL}/pharmacy/locations`,
    LOCATION: (id: number) => `${API_BASE_URL}/pharmacy/locations/${id}`,
    LOCATION_USERS: (id: number) => `${API_BASE_URL}/pharmacy/locations/${id}/users`,

    MEDICINES: `${API_BASE_URL}/pharmacy/medicines`,
    MEDICINE: (id: number) => `${API_BASE_URL}/pharmacy/medicines/${id}`,
    MEDICINE_STATUS: (id: number) => `${API_BASE_URL}/pharmacy/medicines/${id}/status`,
    MEDICINE_SEARCH: `${API_BASE_URL}/pharmacy/medicines/search`,
    MEDICINE_OVERVIEW: (id: number) => `${API_BASE_URL}/pharmacy/medicines/${id}/overview`,
    MEDICINE_HISTORY: (id: number) => `${API_BASE_URL}/pharmacy/medicines/${id}/history`,
    MEDICINE_SALES: (id: number) => `${API_BASE_URL}/pharmacy/medicines/${id}/sales`,

    SUPPLIERS: `${API_BASE_URL}/pharmacy/suppliers`,
    SUPPLIER: (id: number) => `${API_BASE_URL}/pharmacy/suppliers/${id}`,

    PURCHASES: `${API_BASE_URL}/pharmacy/purchases`,
    PURCHASE: (id: number) => `${API_BASE_URL}/pharmacy/purchases/${id}`,
    PURCHASE_RECEIVE: (id: number) => `${API_BASE_URL}/pharmacy/purchases/${id}/receive`,
    PURCHASE_CANCEL: (id: number) => `${API_BASE_URL}/pharmacy/purchases/${id}/cancel`,
    PURCHASE_SCHEME: (id: number) => `${API_BASE_URL}/pharmacy/purchases/${id}/scheme`,

    INVENTORY: `${API_BASE_URL}/pharmacy/inventory`,
    INVENTORY_BATCHES: (medicineId: number) => `${API_BASE_URL}/pharmacy/inventory/batches/${medicineId}`,
    INVENTORY_LOW_STOCK: `${API_BASE_URL}/pharmacy/inventory/low-stock`,
    INVENTORY_NEAR_EXPIRY: `${API_BASE_URL}/pharmacy/inventory/near-expiry`,
    INVENTORY_EXPIRED: `${API_BASE_URL}/pharmacy/inventory/expired`,
    INVENTORY_EXPIRY: `${API_BASE_URL}/pharmacy/inventory/expiry`,
    INVENTORY_LEDGER: `${API_BASE_URL}/pharmacy/inventory/ledger`,
    INVENTORY_ADJUSTMENTS: `${API_BASE_URL}/pharmacy/inventory/adjustments`,

    BILLING_PREVIEW: `${API_BASE_URL}/pharmacy/billing/preview`,
    BILLING: `${API_BASE_URL}/pharmacy/billing`,
    BILL: (id: number) => `${API_BASE_URL}/pharmacy/billing/${id}`,
    BILL_INVOICE: (id: number) => `${API_BASE_URL}/pharmacy/billing/${id}/invoice`,
    BILL_CANCEL: (id: number) => `${API_BASE_URL}/pharmacy/billing/${id}/cancel`,
    BILL_PAYMENTS: (id: number) => `${API_BASE_URL}/pharmacy/billing/${id}/payments`,

    REFUNDS: `${API_BASE_URL}/pharmacy/refunds`,
    REFUND: (id: number) => `${API_BASE_URL}/pharmacy/refunds/${id}`,

    REPORT_SALES_SUMMARY: `${API_BASE_URL}/pharmacy/reports/sales-summary`,
    REPORT_STOCK_VALUATION: `${API_BASE_URL}/pharmacy/reports/stock-valuation`,
    REPORT_DASHBOARD: `${API_BASE_URL}/pharmacy/reports/dashboard`,
    REPORT_EXPIRY_SUMMARY: `${API_BASE_URL}/pharmacy/reports/expiry-summary`,
    REPORT_MEDICINE_SALES: `${API_BASE_URL}/pharmacy/reports/medicine-sales`,
    REPORT_MEDICINE_SALES_SUMMARY: `${API_BASE_URL}/pharmacy/reports/medicine-sales/summary`,
  },

};
