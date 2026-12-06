import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { markReleaseSeen } from './core/util/release';
import { persistChoice } from './core/util/theme';
import { App } from './app';

describe('App shell', () => {
  let http: HttpTestingController;

  beforeEach(async () => {
    localStorage.clear();
    markReleaseSeen();
    persistChoice('system');
    document.documentElement.removeAttribute('data-theme');
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('renders one heading, a skip link, and the workbench slot', async () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    http.match('/api/limits').forEach((request) =>
      request.flush({ max_upload_bytes: 52_428_800, max_pages: 500, max_images: 300 }),
    );
    await fixture.whenStable();
    const compiled = fixture.nativeElement as HTMLElement;

    expect(compiled.querySelectorAll('h1').length).toBe(1);
    expect(compiled.querySelector('a[href="#main"]')?.textContent).toContain('Skip to content');
    expect(compiled.querySelector('main')?.id).toBe('main');
    expect(compiled.querySelector('#workbench-slot')).not.toBeNull();
    expect(compiled.querySelector('#how-it-works')).not.toBeNull();
  });

  it('wires limits to intro and footer and reopens the release note from the footer', async () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    const compiled = fixture.nativeElement as HTMLElement;

    expect(compiled.querySelector('app-intro')?.textContent).toContain('Up to 4 MB');
    expect(compiled.querySelector('app-footer')?.textContent).toContain('4 MB limit');

    http.match('/api/limits').forEach((request) =>
      request.flush({ max_upload_bytes: 52_428_800, max_pages: 500, max_images: 300 }),
    );
    fixture.detectChanges();
    await fixture.whenStable();

    expect(compiled.querySelector('app-intro')?.textContent).toContain('Up to 50 MB');
    expect(compiled.querySelector('app-footer')?.textContent).toContain('50 MB limit');

    const dialog = compiled.querySelector<HTMLDialogElement>('app-whats-new dialog');
    expect(dialog?.hasAttribute('open')).toBe(false);

    const footerButtons = Array.from(
      compiled.querySelectorAll<HTMLButtonElement>('app-footer button'),
    );
    const whatsNewButton = footerButtons.find((button) =>
      button.textContent?.includes("What's new"),
    );
    whatsNewButton?.click();
    fixture.detectChanges();

    expect(dialog?.hasAttribute('open')).toBe(true);
  });

  it('switches theme from the top bar toggle', async () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    http.match('/api/limits').forEach((request) =>
      request.flush({ max_upload_bytes: 52_428_800, max_pages: 500, max_images: 300 }),
    );
    await fixture.whenStable();
    const button = fixture.nativeElement.querySelector(
      'app-theme-toggle button',
    ) as HTMLButtonElement;

    expect(button.getAttribute('aria-pressed')).toBe('false');

    button.click();
    fixture.detectChanges();

    expect(document.documentElement.dataset['theme']).toBe('dark');
    expect(button.getAttribute('aria-pressed')).toBe('true');
    expect(button.getAttribute('aria-label')).toBe('Switch to light theme');
  });
});
