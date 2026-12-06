import { ChangeDetectionStrategy, Component } from '@angular/core';
import { AppIcon } from '../../../../shared/ui/icon/icon';

@Component({
  selector: 'app-specimen-sheet',
  imports: [AppIcon],
  templateUrl: './specimen-sheet.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block' },
})
export class SpecimenSheet {
  protected readonly frames: readonly string[] = ['01', '02', '03', '04'];
}
