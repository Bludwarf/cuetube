import { ComponentFixture, TestBed } from '@angular/core/testing';

import { SingleVideoTrackPlayerComponent } from './single-video-track-player.component';
import {providers as appProviders} from '../../app.module';

describe('YoutubeTrackPlayerComponent', () => {
  let component: SingleVideoTrackPlayerComponent;
  let fixture: ComponentFixture<SingleVideoTrackPlayerComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
            providers: appProviders,
      imports: [SingleVideoTrackPlayerComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(SingleVideoTrackPlayerComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
