import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { AppIcon } from '../../../../shared/ui/icon/icon';

const GITHUB_URL = 'https://github.com/shahzaib4076/pdf-img-extract';

@Component({
  selector: 'app-footer',
  imports: [AppIcon],
  templateUrl: './footer.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block' },
})
export class AppFooter {
  readonly limit = input('4 MB');
  readonly whatsNewRequested = output<void>();

  protected readonly githubUrl = GITHUB_URL;
}
