import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import { PharmacyApiService } from './pharmacy-api-service';

/**
 * Prints a bill's invoice. The invoice endpoint needs the login token, so the HTML is fetched through
 * HttpClient and printed from a hidden frame instead of opening the URL in a new tab.
 */
@Injectable({ providedIn: 'root' })
export class PharmacyInvoiceService {
  private readonly api = inject(PharmacyApiService);

  print(billId: number): Observable<void> {
    return this.api.getInvoiceHtml(billId).pipe(map((html) => this.printHtml(html)));
  }

  private printHtml(html: string): void {
    const frame = document.createElement('iframe');
    frame.setAttribute('aria-hidden', 'true');
    frame.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;';
    // No scripts run in the frame; same-origin is needed only so this page can ask it to print.
    frame.setAttribute('sandbox', 'allow-same-origin allow-modals');
    frame.onload = () => {
      const view = frame.contentWindow;
      if (!view) return;
      view.onafterprint = () => frame.remove();
      view.focus();
      view.print();
      // Browsers that never fire afterprint still get the frame removed.
      setTimeout(() => frame.remove(), 5 * 60 * 1000);
    };
    frame.srcdoc = html;
    document.body.appendChild(frame);
  }
}
