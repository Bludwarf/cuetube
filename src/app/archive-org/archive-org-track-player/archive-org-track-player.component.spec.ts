import { ComponentFixture, TestBed } from '@angular/core/testing';

import { ArchiveOrgTrackPlayerComponent } from './archive-org-track-player.component';

describe('ArchiveOrgTrackPlayerComponent', () => {
  let component: ArchiveOrgTrackPlayerComponent;
  let fixture: ComponentFixture<ArchiveOrgTrackPlayerComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ArchiveOrgTrackPlayerComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(ArchiveOrgTrackPlayerComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
