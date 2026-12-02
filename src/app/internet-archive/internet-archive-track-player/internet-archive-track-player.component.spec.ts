import { ComponentFixture, TestBed } from '@angular/core/testing';

import { InternetArchiveTrackPlayerComponent } from './internet-archive-track-player.component';

describe('ArchiveOrgTrackPlayerComponent', () => {
  let component: InternetArchiveTrackPlayerComponent;
  let fixture: ComponentFixture<InternetArchiveTrackPlayerComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [InternetArchiveTrackPlayerComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(InternetArchiveTrackPlayerComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
