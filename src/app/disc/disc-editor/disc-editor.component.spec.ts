import { ComponentFixture, TestBed } from '@angular/core/testing';
import {ActivatedRoute, convertToParamMap} from '@angular/router';
import {of} from 'rxjs';

import { DiscEditorComponent } from './disc-editor.component';
import {providers as appProviders} from '../../app.module';
import {Disc} from '../disc';

describe('DiscEditorComponent', () => {
  let component: DiscEditorComponent;
  let fixture: ComponentFixture<DiscEditorComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
            providers: [
                ...appProviders,
                {provide: ActivatedRoute, useValue: {data: of({disc: new Disc('discId', 'title')}), paramMap: of(convertToParamMap({id: 'discId'})), queryParamMap: of(convertToParamMap({}))}},
            ],
      imports: [DiscEditorComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(DiscEditorComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
