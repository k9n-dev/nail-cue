import { ChangeDetectionStrategy, Component, inject, OnDestroy, OnInit } from '@angular/core';
import { EngineHostService } from '../services/engine-host.service';

/** Headless host in the hidden detector window: no UI, it only runs the engine for main. */
@Component({
  selector: 'nc-detector-host',
  template: '',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DetectorHost implements OnInit, OnDestroy {
  private readonly engine = inject(EngineHostService);

  ngOnInit(): void {
    this.engine.attach();
  }

  ngOnDestroy(): void {
    this.engine.detach();
  }
}
