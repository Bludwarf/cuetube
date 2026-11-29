import { ComponentFixture, TestBed } from '@angular/core/testing';

import { YoutubeTrackPlayerComponent } from './youtube-track-player.component';

describe('YoutubeTrackPlayerComponent', () => {
  let component: YoutubeTrackPlayerComponent;
  let fixture: ComponentFixture<YoutubeTrackPlayerComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [YoutubeTrackPlayerComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(YoutubeTrackPlayerComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
