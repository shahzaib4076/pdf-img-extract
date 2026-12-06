import { TestBed } from '@angular/core/testing';
import { persistChoice } from '../../../../core/util/theme';
import { TopBar } from './top-bar';

describe('TopBar', () => {
  beforeEach(async () => {
    persistChoice('system');
    document.documentElement.removeAttribute('data-theme');
    await TestBed.configureTestingModule({ imports: [TopBar] }).compileComponents();
  });

  it('links to the how it works section and GitHub with safe external attributes', async () => {
    const fixture = TestBed.createComponent(TopBar);
    await fixture.whenStable();
    const root = fixture.nativeElement as HTMLElement;
    const nav = root.querySelector('nav');

    expect(nav?.getAttribute('aria-label')).toBe('Primary');
    const brandIcon = root.querySelector<SVGSVGElement>('svg[data-brand-icon]');
    expect(brandIcon).not.toBeNull();
    expect(brandIcon?.getAttribute('aria-hidden')).toBe('true');
    expect(root.querySelector('a[href="#how-it-works"]')?.textContent).toContain('How it works');

    const links = root.querySelectorAll<HTMLAnchorElement>(
      'a[href="https://github.com/shahzaib4076/pdf-img-extract"]',
    );
    expect(links.length).toBe(2);
    links.forEach((link) => {
      expect(link.target).toBe('_blank');
      expect(link.rel).toContain('noreferrer');
      expect(link.rel).toContain('noopener');
    });
  });
});
