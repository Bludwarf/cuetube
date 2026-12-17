import { ComponentFixture, TestBed } from '@angular/core/testing';

import { AlbumVideoTrackPlayerComponent } from './album-video-track-player.component';
import {providers as appProviders} from '../../app.module';

describe('YoutubeTrackPlayerComponent', () => {
  let component: AlbumVideoTrackPlayerComponent;
  let fixture: ComponentFixture<AlbumVideoTrackPlayerComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
            providers: appProviders,
      imports: [AlbumVideoTrackPlayerComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(AlbumVideoTrackPlayerComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
