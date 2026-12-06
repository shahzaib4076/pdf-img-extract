import { TestBed } from '@angular/core/testing';
import { EmptyResult } from './empty-result';

describe('EmptyResult', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [EmptyResult] }).compileComponents();
  });

  it('renders the zero-image copy and emits both actions', async () => {
    const fixture = TestBed.createComponent(EmptyResult);
    fixture.detectChanges();
    await fixture.whenStable();

    const root = fixture.nativeElement as HTMLElement;
    expect(root.querySelector('#empty-heading')?.textContent?.trim()).toBe(
      'No embedded images found',
    );
    expect(root.textContent).toContain('This PDF may contain only text or vector graphics.');

    let chose = 0;
    let reset = 0;
    fixture.componentInstance.chooseAnother.subscribe(() => (chose += 1));
    fixture.componentInstance.resetRequested.subscribe(() => (reset += 1));

    const buttons = Array.from(root.querySelectorAll('button'));
    buttons.find((button) => button.textContent?.includes('Choose another PDF'))?.click();
    buttons.find((button) => button.textContent?.trim() === 'Reset')?.click();

    expect(chose).toBe(1);
    expect(reset).toBe(1);
  });
});
