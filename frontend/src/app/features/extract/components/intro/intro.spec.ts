import { TestBed } from '@angular/core/testing';
import { Intro } from './intro';

describe('Intro', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [Intro] }).compileComponents();
  });

  function badges(): string[] {
    const fixture = TestBed.createComponent(Intro);
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;
    return Array.from(root.querySelectorAll('app-badge')).map((badge) =>
      (badge.textContent ?? '').trim(),
    );
  }

  it('shows the hosted upload limit by default', () => {
    expect(badges()).toContain('Up to 4 MB');
  });

  it('shows a custom upload limit', () => {
    const fixture = TestBed.createComponent(Intro);
    fixture.componentRef.setInput('limit', '50 MB');
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;
    const text = Array.from(root.querySelectorAll('app-badge')).map((badge) =>
      (badge.textContent ?? '').trim(),
    );

    expect(text).toContain('Up to 50 MB');
    expect(text).not.toContain('Up to 4 MB');
  });

  it('shows the author credit in the intro', () => {
    const fixture = TestBed.createComponent(Intro);
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;

    expect(root.textContent).toContain('Made with ❤️ by Muhammad Shahzaib Ali');
  });
});
