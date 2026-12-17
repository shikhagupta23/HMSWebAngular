import { Component, OnInit, inject, signal } from '@angular/core';
import { ToastService } from '../../../../shared/services/toast-service';
import { AppointmentService } from '../../services/appointment-service';

@Component({
  selector: 'app-upcoming-followup',
  standalone: false,
  templateUrl: './upcoming-followup.html',
  styleUrls: ['./upcoming-followup.scss'],
})
export class UpcomingFollowup implements OnInit {
  dataList: any[] = [];
  pageNumber = 1;
  pageSize = 10;
  totalPages = 0;
  totalCount = 0;
  pages: number[] = [];

  searchTerm = '';
 fromDateInput: string = '';   // yyyy-mm-dd
toDateInput: string = '';     // yyyy-mm-dd
noOfDays: number | '' = '';

  loading = false;

  activeTab: 'upcoming' | 'past' = 'upcoming';


  private api = inject(AppointmentService);
  private toast = inject(ToastService);

  readonly sendingReminderIds = signal<ReadonlySet<string>>(new Set());

  constructor() {}

  ngOnInit(): void {
    this.fetchData();
  }

  formatDate(d: Date): string {
    const dd = String(d.getDate()).padStart(2, '0');
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const yy = d.getFullYear();
    return `${dd}-${mm}-${yy}`;
  }

  formatDateInput(d: Date): string {
    const dd = String(d.getDate()).padStart(2, '0');
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const yy = d.getFullYear();
    return `${yy}-${mm}-${dd}`;
  }

  formatDateFromInputToApi(input?: string): string {
    // If no date provided, return empty string so API receives empty filter
    if (!input) return '';
    const parts = input.split('-');
    if (parts.length !== 3) return '';
    // Convert from yyyy-mm-dd (input) to MM-DD-YYYY as requested (e.g., 12-17-2025)
    return `${parts[1]}-${parts[2]}-${parts[0]}`; // mm-dd-yyyy
  }

fetchData(): void {
  this.loading = true;

  const dateForApi = this.formatDateFromInputToApi(this.fromDateInput);
  const daysForApi = this.noOfDays || '';

  if (this.activeTab === 'upcoming') {
    this.api
      .getUpcomingFollowUps(
        this.pageNumber,
        this.pageSize,
        this.searchTerm || '',
        2,
        dateForApi,
        daysForApi
      )
      .subscribe({
        next: res => this.handleResponse(res),
        error: () => this.handleError(),
      });
    return;
  }

  this.api
    .getPastFollowUps(
      this.pageNumber,
      this.pageSize,
      this.searchTerm || '',
      3,
      dateForApi,
      daysForApi
    )
    .subscribe({
      next: res => this.handleResponse(res),
      error: () => this.handleError(),
    });
}


  private handleResponse(res: any) {
    this.dataList = res?.dataList || [];
    this.pageNumber = (res?.pageNumber && res.pageNumber > 0) ? res.pageNumber : this.pageNumber;
    this.pageSize = (res?.pageSize && res.pageSize > 0) ? res.pageSize : this.pageSize;
    this.totalCount = res?.totalCount || (this.dataList.length);
    this.totalPages = res?.totalPages || Math.ceil(this.totalCount / this.pageSize) || 1;
    this.buildPages();
    this.loading = false;
  }

  private handleError() {
    this.loading = false;
    this.dataList = [];
    this.totalPages = 0;
    this.totalCount = 0;
    this.buildPages();
  }

  buildPages(): void {
    this.pages = [];
    for (let i = 1; i <= this.totalPages; i++) {
      this.pages.push(i);
    }
  }

  onPageSizeChange(): void {
    this.pageNumber = 1;
    this.fetchData();
  }

  onSearch(): void {
    this.pageNumber = 1;
    this.fetchData();
  }

  applyFilters(): void {
    this.pageNumber = 1;
    this.fetchData();
  }

  setTab(tab: 'upcoming' | 'past') {
    if (this.activeTab === tab) return;
    this.activeTab = tab;
    this.pageNumber = 1;
    this.fetchData();
  }

  goToPage(p: number): void {
    if (p === this.pageNumber) return;
    this.pageNumber = p;
    this.fetchData();
  }

  previousPage(): void {
    if (this.pageNumber > 1) {
      this.pageNumber--;
      this.fetchData();
    }
  }

  nextPage(): void {
    if (this.pageNumber < this.totalPages) {
      this.pageNumber++;
      this.fetchData();
    }
  }

  trackById(index: number, item: any) {
    return item?.id || index;
  }

  getAppointmentId(item: any): string {
    return String(
      item?.appointmentId ?? item?.AppointmentId ?? item?.id ?? item?.Id ?? '',
    ).trim();
  }

  isSendingReminder(item: any): boolean {
    const id = this.getAppointmentId(item);
    return !!id && this.sendingReminderIds().has(id);
  }

  sendFollowUpReminder(item: any): void {
    const appointmentId = this.getAppointmentId(item);
    if (!appointmentId || this.sendingReminderIds().has(appointmentId)) {
      return;
    }

    this.sendingReminderIds.update((set) => new Set(set).add(appointmentId));

    this.api.sendFollowUpReminder(appointmentId).subscribe({
      next: (res) => {
        this.clearSendingReminder(appointmentId);
        if (res?.data) {
          if (res.data.sent) {
            this.toast.success(res.data.message || 'Follow-up reminder sent via WhatsApp.');
          } else if (res.data.skipped) {
            this.toast.warning(res.data.message || 'WhatsApp reminder skipped (check hospital WhatsApp config).');
          } else {
            this.toast.error(res.data.message || 'Failed to send follow-up reminder.');
          }
          return;
        }
        if (res?.isSuccess) {
          this.toast.success(res.message || 'Follow-up reminder triggered.');
        } else {
          this.toast.error(res?.message || 'Failed to send follow-up reminder.');
        }
      },
      error: (err) => {
        this.clearSendingReminder(appointmentId);
        this.toast.error(
          err?.error?.message || err?.message || 'Failed to send follow-up reminder.',
        );
      },
    });
  }

  private clearSendingReminder(appointmentId: string): void {
    this.sendingReminderIds.update((set) => {
      const next = new Set(set);
      next.delete(appointmentId);
      return next;
    });
  }
onDateRangeChange(): void {
  if (!this.fromDateInput || !this.toDateInput) {
    this.noOfDays = '';
    return;
  }

  const from = new Date(this.fromDateInput);
  const to = new Date(this.toDateInput);

  if (to < from) {
    this.noOfDays = '';
    return;
  }

  const diffTime = to.getTime() - from.getTime();
  const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24)) + 1;

  this.noOfDays = diffDays;
}
switchToDate(event: Event): void {
  const input = event.target as HTMLInputElement;
  input.type = 'date';
}

switchToTextIfEmpty(event: Event): void {
  const input = event.target as HTMLInputElement;
  if (!input.value) {
    input.type = 'text';
  }
}

}
