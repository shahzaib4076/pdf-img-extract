import { ComponentFixture, TestBed } from '@angular/core/testing';
import { RELEASE_ID, RELEASE_STORAGE_KEY } from '../../../../core/util/release';
import { WhatsNew } from './whats-new';

function dialogOf(fixture: ComponentFixture<WhatsNew>): HTMLDialogElement {
  const dialog = (fixture.nativeElement as HTMLElement).querySelector('dialog');
  if (!dialog) {
    throw new Error('The dialog was not rendered.');
  }
  return dialog as HTMLDialogElement;
}

function primaryOf(fixture: ComponentFixture<WhatsNew>): HTMLButtonElement {
  const button = (fixture.nativeElement as HTMLElement).querySelector('app-button button');
  if (!button) {
    throw new Error('The primary action was not rendered.');
  }
  return button as HTMLButtonElement;
}

async function render(): Promise<ComponentFixture<WhatsNew>> {
  const fixture = TestBed.createComponent(WhatsNew);
  await fixture.whenStable();
  return fixture;
}

describe('WhatsNew', () => {
  beforeEach(async () => {
    localStorage.clear();
    await TestBed.configureTestingModule({ imports: [WhatsNew] }).compileComponents();
  });

  it('stays closed when the release was already seen', async () => {
    localStorage.setItem(RELEASE_STORAGE_KEY, RELEASE_ID);
    const fixture = await render();

    expect(dialogOf(fixture).hasAttribute('open')).toBe(false);
  });

  it('opens with the release copy when the release is unseen', async () => {
    const fixture = await render();
    const root = fixture.nativeElement as HTMLElement;

    expect(dialogOf(fixture).hasAttribute('open')).toBe(true);
    expect(root.querySelector('#whats-new-title')?.textContent).toContain(
      'A ground-up rebuild of PDFExtract',
    );
    expect(root.querySelector('#whats-new-body')?.textContent).toContain(
      'rebuilt from the ground up',
    );
    expect(root.querySelectorAll('ul li').length).toBe(4);
    expect(root.textContent).toContain('Files are processed in memory and not stored.');
    expect(primaryOf(fixture).textContent).toContain('Start extracting');
    expect(root.querySelector('a[href="#how-it-works"]')?.textContent).toContain('How it works');
  });

  it('focuses the dialog at the top on open', async () => {
    const fixture = await render();
    const dialog = dialogOf(fixture);

    expect(document.activeElement).toBe(dialog);
    expect(dialog.scrollTop).toBe(0);
  });

  it('records the release and emits once when the primary action is used', async () => {
    const fixture = await render();
    let dismissals = 0;
    fixture.componentInstance.dismissed.subscribe(() => (dismissals += 1));

    primaryOf(fixture).click();
    await fixture.whenStable();

    expect(localStorage.getItem(RELEASE_STORAGE_KEY)).toBe(RELEASE_ID);
    expect(dismissals).toBe(1);
    expect(dialogOf(fixture).hasAttribute('open')).toBe(false);

    dialogOf(fixture).dispatchEvent(new Event('close'));
    expect(dismissals).toBe(1);
  });

  it('records the release and emits once when the top-right close button is used', async () => {
    const fixture = await render();
    let dismissals = 0;
    fixture.componentInstance.dismissed.subscribe(() => (dismissals += 1));

    (fixture.nativeElement as HTMLElement)
      .querySelector<HTMLButtonElement>('button[aria-label="Close"]')
      ?.click();
    await fixture.whenStable();

    expect(localStorage.getItem(RELEASE_STORAGE_KEY)).toBe(RELEASE_ID);
    expect(dismissals).toBe(1);
    expect(dialogOf(fixture).hasAttribute('open')).toBe(false);
  });

  it('records the release and emits once when the how it works link is used', async () => {
    const fixture = await render();
    let dismissals = 0;
    fixture.componentInstance.dismissed.subscribe(() => (dismissals += 1));

    (fixture.nativeElement as HTMLElement)
      .querySelector<HTMLAnchorElement>('a[href="#how-it-works"]')
      ?.click();

    expect(localStorage.getItem(RELEASE_STORAGE_KEY)).toBe(RELEASE_ID);
    expect(dismissals).toBe(1);
    expect(dialogOf(fixture).hasAttribute('open')).toBe(false);
  });

  it('records the release and emits once from the native close event', async () => {
    const fixture = await render();
    let dismissals = 0;
    fixture.componentInstance.dismissed.subscribe(() => (dismissals += 1));

    dialogOf(fixture).dispatchEvent(new Event('close'));
    dialogOf(fixture).dispatchEvent(new Event('close'));

    expect(localStorage.getItem(RELEASE_STORAGE_KEY)).toBe(RELEASE_ID);
    expect(dismissals).toBe(1);
  });

  it('reopens through open() after a dismissal without throwing', async () => {
    const fixture = await render();
    let dismissals = 0;
    fixture.componentInstance.dismissed.subscribe(() => (dismissals += 1));

    primaryOf(fixture).click();
    await fixture.whenStable();

    fixture.componentInstance.open();
    fixture.detectChanges();
    expect(dialogOf(fixture).hasAttribute('open')).toBe(true);

    expect(() => fixture.componentInstance.open()).not.toThrow();
    expect(dialogOf(fixture).hasAttribute('open')).toBe(true);

    primaryOf(fixture).click();
    await fixture.whenStable();
    expect(dismissals).toBe(2);
  });

  it('renders open through the fallback when showModal is missing', async () => {
    const original = HTMLDialogElement.prototype.showModal;
    Object.defineProperty(HTMLDialogElement.prototype, 'showModal', {
      configurable: true,
      value: undefined,
    });

    try {
      const fixture = await render();
      expect(dialogOf(fixture).hasAttribute('open')).toBe(true);
    } finally {
      Object.defineProperty(HTMLDialogElement.prototype, 'showModal', {
        configurable: true,
        value: original,
      });
    }
  });
});
