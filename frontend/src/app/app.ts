import { ChangeDetectionStrategy, Component, inject, viewChild } from '@angular/core';
import { ExtractStore } from './core/state/extract.store';
import { AppFooter } from './features/extract/components/footer/footer';
import { HowItWorks } from './features/extract/components/how-it-works/how-it-works';
import { Intro } from './features/extract/components/intro/intro';
import { ExtractPage } from './features/extract/extract.page';
import { TopBar } from './features/extract/components/top-bar/top-bar';

@Component({
  selector: 'app-root',
  imports: [TopBar, Intro, ExtractPage, HowItWorks, AppFooter],
  templateUrl: './app.html',
  styleUrl: './app.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class App {
  protected readonly store = inject(ExtractStore);
  private readonly page = viewChild(ExtractPage);

  protected openWhatsNew(): void {
    this.page()?.openWhatsNew();
  }
}
