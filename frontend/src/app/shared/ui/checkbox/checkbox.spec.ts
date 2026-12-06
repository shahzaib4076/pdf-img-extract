import { TestBed } from '@angular/core/testing';
import { AppCheckbox } from './checkbox';

describe('AppCheckbox', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [AppCheckbox] }).compileComponents();
  });

  it('applies the indeterminate state to the native input', () => {
    const fixture = TestBed.createComponent(AppCheckbox);
    fixture.componentRef.setInput('indeterminate', true);
    fixture.componentRef.setInput('ariaLabel', 'Select all images');
    fixture.detectChanges();
    const input = fixture.nativeElement.querySelector('input') as HTMLInputElement;

    expect(input.indeterminate).toBe(true);
    expect(input.getAttribute('aria-label')).toBe('Select all images');
  });

  it('emits the checked state on change', () => {
    const fixture = TestBed.createComponent(AppCheckbox);
    fixture.detectChanges();
    const input = fixture.nativeElement.querySelector('input') as HTMLInputElement;
    const states: boolean[] = [];

    fixture.componentInstance.checkedChange.subscribe((value) => states.push(value));
    input.click();

    expect(states).toEqual([true]);
  });
});
