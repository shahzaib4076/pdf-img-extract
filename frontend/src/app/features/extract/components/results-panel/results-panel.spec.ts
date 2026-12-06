import { TestBed } from '@angular/core/testing';
import { ResultsPanel } from './results-panel';
import { makeImage, makeManifest } from './results-panel.fixture';

function findButton(root: HTMLElement, text: string): HTMLButtonElement | undefined {
  return Array.from(root.querySelectorAll('button')).find((button) =>
    button.textContent?.includes(text),
  );
}

describe('ResultsPanel', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [ResultsPanel] }).compileComponents();
  });

  it('renders the heading, source filename and summary for several images', async () => {
    const fixture = TestBed.createComponent(ResultsPanel);
    fixture.componentRef.setInput('manifest', makeManifest([makeImage(), makeImage({ id: 'x58', name: 'page_4_img_1.png' }), makeImage({ id: 'x59' })]));
    fixture.detectChanges();
    await fixture.whenStable();

    const root = fixture.nativeElement as HTMLElement;
    expect(root.querySelector('#results-heading')?.textContent?.trim()).toBe('3 images');
    expect(root.textContent).toContain('report.pdf');
    expect(root.textContent).toContain('3 images · 1.2 MB extracted');
    expect(root.querySelectorAll('app-image-card').length).toBe(3);
  });

  it('uses the singular heading for one image', async () => {
    const fixture = TestBed.createComponent(ResultsPanel);
    fixture.componentRef.setInput('manifest', makeManifest([makeImage()]));
    fixture.detectChanges();

    expect((fixture.nativeElement as HTMLElement).querySelector('#results-heading')?.textContent?.trim()).toBe('1 image');
  });

  it('marks select-all indeterminate for a partial selection', async () => {
    const manifest = makeManifest([makeImage(), makeImage({ id: 'x58' })]);
    const fixture = TestBed.createComponent(ResultsPanel);
    fixture.componentRef.setInput('manifest', manifest);
    fixture.componentRef.setInput('selected', new Set(['x57']));
    fixture.detectChanges();
    await fixture.whenStable();

    const box = (fixture.nativeElement as HTMLElement).querySelector<HTMLInputElement>(
      'input[aria-label="Select all images"]',
    );
    expect(box?.indeterminate).toBe(true);
    expect(box?.checked).toBe(false);
  });

  it('disables the selected download at zero and enables it with a selection', async () => {
    const manifest = makeManifest([makeImage(), makeImage({ id: 'x58' })]);
    const fixture = TestBed.createComponent(ResultsPanel);
    fixture.componentRef.setInput('manifest', manifest);
    fixture.detectChanges();

    const root = fixture.nativeElement as HTMLElement;
    expect(findButton(root, 'Download selected')?.disabled).toBe(true);

    fixture.componentRef.setInput('selected', new Set(['x57']));
    fixture.detectChanges();
    expect(findButton(root, 'Download selected (1)')?.disabled).toBe(false);
  });

  it('lists preview and truncation warnings', async () => {
    const manifest = makeManifest([
      makeImage({ thumbnail: null }),
      makeImage({ id: 'x58', thumbnail: null }),
    ]);
    manifest.truncated = true;
    const fixture = TestBed.createComponent(ResultsPanel);
    fixture.componentRef.setInput('manifest', manifest);
    fixture.componentRef.setInput('maxImages', 300);
    fixture.detectChanges();

    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Preview unavailable for 2 images.');
    expect(text).toContain('Showing the first 300 images.');
  });

  it('emits a reset request from the header', async () => {
    const fixture = TestBed.createComponent(ResultsPanel);
    fixture.componentRef.setInput('manifest', makeManifest([makeImage()]));
    fixture.detectChanges();

    let resets = 0;
    fixture.componentInstance.resetRequested.subscribe(() => (resets += 1));
    const button = findButton(fixture.nativeElement as HTMLElement, 'Reset');
    button?.click();
    expect(resets).toBe(1);
  });

  it('shows a persistent alert for download failures', async () => {
    const fixture = TestBed.createComponent(ResultsPanel);
    fixture.componentRef.setInput('manifest', makeManifest([makeImage()]));
    fixture.componentRef.setInput('downloadError', 'Server unavailable.');
    fixture.detectChanges();

    const alert = (fixture.nativeElement as HTMLElement).querySelector('[role="alert"]');
    expect(alert?.textContent).toContain('Server unavailable.');
  });
});
