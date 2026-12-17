import {
  ChangeDetectorRef,
  Directive,
  ElementRef,
  Input,
  OnDestroy,
  AfterViewInit,
  forwardRef
} from '@angular/core';
import {
  ControlValueAccessor,
  NG_VALUE_ACCESSOR
} from '@angular/forms';

declare var $: any;

@Directive({
  selector: '[appSelect2]',
    standalone: false,
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: forwardRef(() => Select2Directive),
      multi: true
    }
  ]
})
export class Select2Directive
  implements ControlValueAccessor, AfterViewInit, OnDestroy {

  @Input() placeholder = 'Select option';
  @Input() allowClear = true;

  private onChange = (_: any) => {};
  private onTouched = () => {};
  private pendingValue: any = null;
  private observer?: MutationObserver;
  private initialized = false;

  constructor(private el: ElementRef, private cdr: ChangeDetectorRef) {}

  ngAfterViewInit(): void {
    if (typeof window === 'undefined' || typeof $ === 'undefined' || typeof $.fn?.select2 !== 'function') {
      return;
    }

    const element = this.el.nativeElement;
    const modal = $(element).closest('.modal');

    $(element).select2({
      theme: 'bootstrap-5',
      width: '100%',
      placeholder: this.placeholder,
      allowClear: this.allowClear,
      minimumResultsForSearch: 0,
      dropdownParent: modal.length ? modal : $(document.body),
      templateResult: (data: any) => {
        if (!data) return null;
        const text = (data.text ?? '').toString().trim();
        if (!text) return null;
        if (this.allowClear && data.id === '') return null;
        return data.text;
      }
    });
    this.initialized = true;

    $(element).on('select2:open', () => {
      setTimeout(() => {
        const searchField = document.querySelector<HTMLInputElement>(
          '.select2-container--open .select2-search__field',
        );
        searchField?.focus();
      }, 0);
    });

    // 🔥 OBSERVE OPTION CHANGES
    this.observer = new MutationObserver(() => {
      if (this.pendingValue !== null) {
        $(element)
          .val(this.pendingValue)
          .trigger('change.select2');
      }
    });

    this.observer.observe(element, {
      childList: true,
      subtree: true
    });

    $(element).on('change', () => {
      const value = $(element).val();
      this.onChange(value);
      this.onTouched();
      this.cdr.markForCheck();
    });
  }

  writeValue(value: any): void {
    this.pendingValue = value;
    if (!this.initialized || typeof $ === 'undefined') {
      this.el.nativeElement.value = value ?? '';
      return;
    }

    $(this.el.nativeElement)
      .val(value ?? '')
      .trigger('change.select2');
  }

  registerOnChange(fn: any): void {
    this.onChange = fn;
  }

  registerOnTouched(fn: any): void {
    this.onTouched = fn;
  }

  setDisabledState(isDisabled: boolean): void {
    if (!this.initialized || typeof $ === 'undefined') {
      this.el.nativeElement.disabled = isDisabled;
      return;
    }
    $(this.el.nativeElement).prop('disabled', isDisabled);
  }

  ngOnDestroy(): void {
    this.observer?.disconnect();
    if (!this.initialized || typeof $ === 'undefined') return;
    const $el = $(this.el.nativeElement);
    $el.off('change select2:open');
    if ($el.data('select2')) {
      $el.select2('destroy');
    }
    this.initialized = false;
  }
}
