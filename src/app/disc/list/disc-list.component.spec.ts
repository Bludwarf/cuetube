import { ComponentFixture, TestBed } from '@angular/core/testing';

import { DiscListComponent } from './disc-list.component';
import {providers as appProviders} from '../../app.module';

describe('ListComponent', () => {
  let component: DiscListComponent;
  let fixture: ComponentFixture<DiscListComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
            providers: appProviders,
      imports: [DiscListComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(DiscListComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
