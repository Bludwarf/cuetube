import { ComponentFixture, TestBed } from '@angular/core/testing';

import { PageWithJukeboxComponent } from './page-with-jukebox.component';

describe('PageWithPlayerComponent', () => {
  let component: PageWithJukeboxComponent;
  let fixture: ComponentFixture<PageWithJukeboxComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [PageWithJukeboxComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(PageWithJukeboxComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
