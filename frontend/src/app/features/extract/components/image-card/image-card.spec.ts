import { TestBed } from '@angular/core/testing';
import { makeImage } from '../results-panel/results-panel.fixture';
import { ImageCard } from './image-card';

describe('ImageCard', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [ImageCard] }).compileComponents();
  });

  it('renders the thumbnail, metadata and summarized page badges', async () => {
    const fixture = TestBed.createComponent(ImageCard);
    fixture.componentRef.setInput('image', makeImage({ pages: [3, 4, 5], bytes: 412330 }));
    fixture.detectChanges();

    const root = fixture.nativeElement as HTMLElement;
    const image = root.querySelector('img');
    expect(image?.getAttribute('src')).toContain('data:image/jpeg');
    expect(image?.getAttribute('alt')).toBe('');
    expect(root.textContent).toContain('page_3_img_1.png');
    expect(root.textContent).toContain('1600×900');
    expect(root.textContent).toContain('402.7 KB');
    expect(root.textContent).toContain('p. 3');
    expect(root.textContent).toContain('+2');
  });

  it('renders the placeholder when the thumbnail is null', async () => {
    const fixture = TestBed.createComponent(ImageCard);
    fixture.componentRef.setInput('image', makeImage({ thumbnail: null }));
    fixture.detectChanges();

    const root = fixture.nativeElement as HTMLElement;
    expect(root.querySelector('img')).toBeNull();
    expect(root.textContent).toContain('Preview unavailable');
  });

  it('gives the checkbox and download button specific accessible names', async () => {
    const fixture = TestBed.createComponent(ImageCard);
    fixture.componentRef.setInput('image', makeImage({ name: 'page_7_img_2.png' }));
    fixture.detectChanges();

    const root = fixture.nativeElement as HTMLElement;
    expect(root.querySelector('input[type="checkbox"]')?.getAttribute('aria-label')).toBe(
      'Select page_7_img_2.png',
    );
    expect(root.querySelector('button[aria-label]')?.getAttribute('aria-label')).toBe(
      'Download page_7_img_2.png',
    );
  });

  it('reflects selection and shows a busy, disabled download while running', async () => {
    const fixture = TestBed.createComponent(ImageCard);
    fixture.componentRef.setInput('image', makeImage());
    fixture.componentRef.setInput('selected', true);
    fixture.componentRef.setInput('downloading', true);
    fixture.detectChanges();

    const root = fixture.nativeElement as HTMLElement;
    const box = root.querySelector<HTMLInputElement>('input[type="checkbox"]');
    expect(box?.checked).toBe(true);

    const button = root.querySelector<HTMLButtonElement>('button[aria-label]');
    expect(button?.disabled).toBe(true);
    expect(button?.getAttribute('aria-busy')).toBe('true');
    expect(button?.querySelector('app-spinner')).not.toBeNull();
  });
});
