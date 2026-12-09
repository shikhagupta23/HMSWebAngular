import { Component, inject, input } from '@angular/core';
import { PharmacyAccessService } from '../../services/pharmacy-access-service';
import { PharmacyContextService } from '../../services/pharmacy-context-service';

/**
 * Title bar shared by the pharmacy pages: title, subtitle, the location the user is working in and
 * (projected) page actions. Pages read the selected location from PharmacyContextService.
 */
@Component({
  selector: 'app-pharmacy-header',
  standalone: false,
  templateUrl: './pharmacy-header.html',
})
export class PharmacyHeader {
  readonly ctx = inject(PharmacyContextService);
  readonly access = inject(PharmacyAccessService);

  readonly title = input.required<string>();
  readonly subtitle = input('');
  /** False on pages that are not tied to a location (medicines, suppliers, locations). */
  readonly showLocation = input(true);

  onSelect(value: string): void {
    this.ctx.select(Number(value));
  }

  retry(): void {
    this.ctx.load(true).subscribe();
  }
}
