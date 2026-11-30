import { ComponentFixture, TestBed } from '@angular/core/testing';

import { SoundcloudTrackPlayerComponent } from './soundcloud-track-player.component';

describe('SoundcloudTrackPlayerComponent', () => {
  let component: SoundcloudTrackPlayerComponent;
  let fixture: ComponentFixture<SoundcloudTrackPlayerComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [SoundcloudTrackPlayerComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(SoundcloudTrackPlayerComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
