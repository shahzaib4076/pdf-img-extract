import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { AppButton } from '../../../../shared/ui/button/button';

@Component({
  selector: 'app-action-bar',
  imports: [AppButton],
  templateUrl: './action-bar.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ActionBar {
  readonly label = input.required<string>();
  readonly loading = input(false);
  readonly disabled = input(false);
  readonly showReset = input(false);

  readonly primary = output<void>();
  readonly resetRequested = output<void>();
}
