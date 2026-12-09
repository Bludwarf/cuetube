import { ComponentFixture, TestBed } from '@angular/core/testing';
import {ActivatedRoute, convertToParamMap} from '@angular/router';
import {of} from 'rxjs';

import { TrackEloStatsComponent } from './track-elo-stats.component';
import {providers as appProviders} from '../../app.module';

describe('TrackEloStatsComponent', () => {
  let component: TrackEloStatsComponent;
  let fixture: ComponentFixture<TrackEloStatsComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
            providers: [
                ...appProviders,
                {provide: ActivatedRoute, useValue: {data: of({track: {disc: {title: 't'}} as any})}},
            ],
      imports: [TrackEloStatsComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(TrackEloStatsComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
