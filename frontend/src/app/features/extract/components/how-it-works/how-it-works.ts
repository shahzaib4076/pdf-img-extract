import { ChangeDetectionStrategy, Component } from '@angular/core';

interface HowItWorksStep {
  readonly number: string;
  readonly title: string;
}

@Component({
  selector: 'app-how-it-works',
  templateUrl: './how-it-works.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block' },
})
export class HowItWorks {
  protected readonly steps: readonly HowItWorksStep[] = [
    { number: '01', title: 'Choose a PDF' },
    { number: '02', title: 'We read every page' },
    { number: '03', title: 'Download what you need' },
  ];
}
