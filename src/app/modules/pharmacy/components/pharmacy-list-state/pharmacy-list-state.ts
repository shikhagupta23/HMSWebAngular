import { Component, input } from '@angular/core';
import { PagedList } from '../../services/paged-list';

/**
 * Wraps the table of a server-paged list: shows the loading, error and empty states, otherwise the
 * projected table followed by the pager.
 */
@Component({
  selector: 'app-pharmacy-list-state',
  standalone: false,
  templateUrl: './pharmacy-list-state.html',
})
export class PharmacyListState {
  readonly list = input.required<PagedList<any>>();
  readonly empty = input('Nothing to show.');

  go(page: number): void {
    const { totalPages } = this.list().pagination();
    if (page < 1 || page > totalPages || this.list().loading()) return;
    this.list().load(page);
  }
}
