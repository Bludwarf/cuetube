import { ComponentFixture, TestBed } from '@angular/core/testing';
import {ActivatedRoute, convertToParamMap} from '@angular/router';
import {of} from 'rxjs';

import { DiscComponent } from './disc.component';
import {providers as appProviders} from '../../app.module';
import {Disc} from '../disc';

describe('DiscComponent', () => {
  let component: DiscComponent;
  let fixture: ComponentFixture<DiscComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
            providers: [
                ...appProviders,
                {provide: ActivatedRoute, useValue: {data: of({disc: new Disc('discId', 'title')}), paramMap: of(convertToParamMap({id: 'discId'})), queryParamMap: of(convertToParamMap({}))}},
            ],
      imports: [DiscComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(DiscComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
