import { ChangeDetectionStrategy, Component } from '@angular/core';
import { AppIcon } from '../../../../shared/ui/icon/icon';
import { ThemeToggle } from '../../../../shared/ui/theme-toggle/theme-toggle';

const GITHUB_URL = 'https://github.com/shahzaib4076/pdf-img-extract';

@Component({
  selector: 'app-top-bar',
  imports: [AppIcon, ThemeToggle],
  templateUrl: './top-bar.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block' },
})
export class TopBar {
  protected readonly githubUrl = GITHUB_URL;
}
