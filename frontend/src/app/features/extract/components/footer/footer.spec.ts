import { TestBed } from '@angular/core/testing';
import { AppFooter } from './footer';

describe('AppFooter', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [AppFooter] }).compileComponents();
  });

  it('shows the hosted upload limit by default', () => {
    const fixture = TestBed.createComponent(AppFooter);
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;

    expect(root.textContent).toContain('4 MB limit');
  });

  it('shows a custom upload limit', () => {
    const fixture = TestBed.createComponent(AppFooter);
    fixture.componentRef.setInput('limit', '50 MB');
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;

    expect(root.textContent).toContain('50 MB limit');
  });

  it('emits whatsNewRequested when the release link is clicked', () => {
    const fixture = TestBed.createComponent(AppFooter);
    const emitted: void[] = [];
    fixture.componentInstance.whatsNewRequested.subscribe(() => emitted.push(undefined));
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;
    const button = root.querySelector<HTMLButtonElement>('button');

    expect(button?.textContent?.trim()).toBe("What's new");
    button?.click();

    expect(emitted.length).toBe(1);
  });

  it('links to the open-source repository', () => {
    const fixture = TestBed.createComponent(AppFooter);
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;

    expect(
      root.querySelector<HTMLAnchorElement>('a[href="https://github.com/shahzaib4076/pdf-img-extract"]'),
    ).not.toBeNull();
  });
});
