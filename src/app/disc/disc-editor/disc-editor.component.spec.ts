import { TestBed } from '@angular/core/testing';
import {ActivatedRoute, convertToParamMap} from '@angular/router';
import {of} from 'rxjs';

import { DiscEditorComponent } from './disc-editor.component';
import {providers as appProviders} from '../../app.module';
import {Disc} from '../disc';

describe('DiscEditorComponent', () => {
  let disc: Disc;

  beforeEach(async () => {
    disc = new Disc('discId', 'title');
    await TestBed.configureTestingModule({
            providers: [
                ...appProviders,
                {provide: ActivatedRoute, useValue: {data: of({disc}), paramMap: of(convertToParamMap({id: 'discId'})), queryParamMap: of(convertToParamMap({}))}},
            ],
      imports: [DiscEditorComponent]
    })
    .compileComponents();
  });

  function editorTracks() {
    const fixture = TestBed.createComponent(DiscEditorComponent);
    fixture.detectChanges();
    return fixture.debugElement.componentInstance.formGroup.controls.tracks;
  }

  it('creates an editable track when the disc has none', () => {
    const tracks = editorTracks();
    expect(tracks.length).toBe(1);
    expect(tracks.at(0).controls.title.value).toBeNull();
  });

  it('preserves existing tracks when editing a disc', () => {
    disc.newTrack('Existing track');
    const tracks = editorTracks();
    expect(tracks.length).toBe(1);
    expect(tracks.at(0).controls.title.value).toBe('Existing track');
  });
});
