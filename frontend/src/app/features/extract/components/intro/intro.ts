import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { AppBadge } from '../../../../shared/ui/badge/badge';

@Component({
  selector: 'app-intro',
  imports: [AppBadge],
  templateUrl: './intro.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block' },
})
export class Intro {
  readonly limit = input('4 MB');
}
