import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ExtractStore } from '../../core/state/extract.store';
import { markReleaseSeen } from '../../core/util/release';
import { ExtractPage } from './extract.page';

const LIMITS = { max_upload_bytes: 52_428_800, max_pages: 500, max_images: 300 };

describe('ExtractPage', () => {
  let http: HttpTestingController;

  beforeEach(async () => {
    localStorage.clear();
    markReleaseSeen();
    await TestBed.configureTestingModule({
      imports: [ExtractPage],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  async function createPage() {
    const fixture = TestBed.createComponent(ExtractPage);
    fixture.detectChanges();
    await fixture.whenStable();
    http.match('/api/limits').forEach((request) => request.flush(LIMITS));
    fixture.detectChanges();
    return fixture;
  }

  it('starts with the dropzone, specimen sheet and a disabled primary action', async () => {
    const fixture = await createPage();
    const root = fixture.nativeElement as HTMLElement;

    expect(root.querySelector('app-dropzone')).not.toBeNull();
    expect(root.querySelector('app-specimen-sheet')).not.toBeNull();
    expect(root.querySelector('app-results-panel')).toBeNull();
    expect(root.querySelector('app-action-bar button')?.hasAttribute('disabled')).toBe(true);
  });

  it('shows the file card and enables extraction after choosing a valid PDF', async () => {
    const fixture = await createPage();
    const store = TestBed.inject(ExtractStore);

    await store.selectFile(
      new File(['%PDF-1.4'], 'report.pdf', { type: 'application/pdf' }),
    );
    fixture.detectChanges();
    await fixture.whenStable();

    const root = fixture.nativeElement as HTMLElement;
    expect(root.querySelector('app-file-card')).not.toBeNull();
    expect(root.textContent).toContain('report.pdf');

    const action = root.querySelector<HTMLButtonElement>('app-action-bar button');
    expect(action?.disabled).toBe(false);
    expect(action?.textContent).toContain('Extract images');
  });

  it('derives dropzone help from limits and focuses the dropzone when the release note closes', async () => {
    const fixture = await createPage();
    const root = fixture.nativeElement as HTMLElement;

    expect(root.querySelector('#dropzone-help')?.textContent).toContain('PDF only · Up to 50 MB');

    fixture.componentInstance.openWhatsNew();
    fixture.detectChanges();
    const dialog = root.querySelector<HTMLDialogElement>('app-whats-new dialog');
    expect(dialog?.hasAttribute('open')).toBe(true);

    root.querySelector<HTMLButtonElement>('app-whats-new app-button button')?.click();
    fixture.detectChanges();
    await fixture.whenStable();

    expect(dialog?.hasAttribute('open')).toBe(false);
    expect(document.activeElement).toBe(root.querySelector('app-dropzone button'));
  });
});
