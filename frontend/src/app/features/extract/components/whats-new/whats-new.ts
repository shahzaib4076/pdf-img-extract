import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  afterNextRender,
  output,
  viewChild,
} from '@angular/core';
import { hasSeenRelease, markReleaseSeen } from '../../../../core/util/release';
import { AppBadge } from '../../../../shared/ui/badge/badge';
import { AppButton } from '../../../../shared/ui/button/button';
import { AppIcon, type IconName } from '../../../../shared/ui/icon/icon';

interface ReleaseHighlight {
  readonly icon: IconName;
  readonly title: string;
  readonly detail: string;
}

const RELEASE_HIGHLIGHTS: readonly ReleaseHighlight[] = [
  {
    icon: 'image',
    title: 'Preview every image',
    detail: 'Inspect thumbnails, dimensions, format, size, and page badges before downloading.',
  },
  {
    icon: 'download',
    title: 'Download one, some, or all',
    detail: 'Export everything as a .zip, pick a custom selection, or grab a single image.',
  },
  {
    icon: 'check',
    title: 'Live progress and recovery',
    detail: 'Track uploads in real time, cancel mid-flight without losing your file, or retry.',
  },
  {
    icon: 'sun',
    title: 'Light and dark, desktop to mobile',
    detail: 'Switch themes with synced branding, sticky mobile controls, and full keyboard support.',
  },
];

@Component({
  selector: 'app-whats-new',
  imports: [AppBadge, AppButton, AppIcon],
  templateUrl: './whats-new.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block' },
})
export class WhatsNew {
  readonly dismissed = output<void>();
  protected readonly highlights = RELEASE_HIGHLIGHTS;

  private readonly dialog = viewChild<ElementRef<HTMLDialogElement>>('dialog');
  private isOpen = false;

  constructor() {
    afterNextRender(() => {
      if (!hasSeenRelease()) {
        this.open();
      }
    });
  }

  /** Opens the dialog. Safe to call again, including after a dismissal. */
  open(): void {
    const panel = this.dialog()?.nativeElement;
    if (!panel) {
      return;
    }

    if (this.isOpen) {
      this.focusDialogTop(panel);
      return;
    }

    try {
      if (typeof panel.showModal === 'function') {
        panel.showModal();
      } else {
        panel.setAttribute('open', '');
      }
    } catch {
      // jsdom and older engines may refuse showModal; the attribute still renders.
      panel.setAttribute('open', '');
    }

    this.isOpen = true;
    this.focusDialogTop(panel);
  }

  protected onPrimaryAction(): void {
    this.close();
  }

  protected onHowItWorks(): void {
    this.close();
  }

  protected onNativeClose(): void {
    this.finish();
  }

  private close(): void {
    const panel = this.dialog()?.nativeElement;
    if (panel) {
      try {
        if (typeof panel.close === 'function') {
          panel.close();
        } else {
          panel.removeAttribute('open');
        }
      } catch {
        panel.removeAttribute('open');
      }
    }
    // Emit after the dialog closes so the page's focus move is not undone by
    // the browser restoring focus to the element that was focused before.
    this.finish();
  }

  private finish(): void {
    if (!this.isOpen) {
      return;
    }
    this.isOpen = false;
    markReleaseSeen();
    this.dismissed.emit();
  }

  private focusDialogTop(panel: HTMLDialogElement): void {
    panel.scrollTop = 0;
    try {
      panel.focus({ preventScroll: true });
    } catch {
      panel.focus();
    }
    panel.scrollTop = 0;
  }
}
