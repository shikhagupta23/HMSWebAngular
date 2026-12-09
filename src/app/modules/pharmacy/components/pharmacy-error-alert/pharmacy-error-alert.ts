import { Component, input } from '@angular/core';
import { PharmacyError } from '../../services/pharmacy-error';

/** Shows a failed pharmacy request: the server's message and, for validation failures, each field problem. */
@Component({
  selector: 'app-pharmacy-error-alert',
  standalone: false,
  template: `
    @if (error(); as e) {
      <div class="alert mb-3" [class.alert-warning]="e.kind === 'forbidden'" [class.alert-danger]="e.kind !== 'forbidden'" role="alert">
        <div>{{ e.message }}</div>
        @if (e.errors.length > 0) {
          <ul class="mb-0 mt-1 ps-3">
            @for (item of e.errors; track $index) {
              @if (item.message !== e.message) { <li>{{ item.message }}</li> }
            }
          </ul>
        }
      </div>
    }
  `,
})
export class PharmacyErrorAlert {
  readonly error = input<PharmacyError | null>(null);
}
