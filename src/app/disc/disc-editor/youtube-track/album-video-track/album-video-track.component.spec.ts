import { ComponentFixture, TestBed } from '@angular/core/testing';

import { AlbumVideoTrackComponent } from './album-video-track.component';
import {providers as appProviders} from '../../../../app.module';

describe('TimeMarkerComponent', () => {
  let component: AlbumVideoTrackComponent;
  let fixture: ComponentFixture<AlbumVideoTrackComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
            providers: appProviders,
      imports: [AlbumVideoTrackComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(AlbumVideoTrackComponent);
    fixture.componentRef.setInput('track', {url: 'https://www.youtube.com/watch?v=Dg0IjOzopYU'} as any);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
