import {provideRouter, RouterLink, RouterOutlet} from '@angular/router';
import {ComponentFixture, TestBed, waitForAsync} from '@angular/core/testing';

import {EditCueComponent} from './edit-cue.component';
import {AppComponent} from '../app.component';
import {BrowserModule} from '@angular/platform-browser';
import {provideHttpClient, withInterceptorsFromDi} from '@angular/common/http';
import {FormsModule} from '@angular/forms';
import {PlayerCollectionsComponent} from '../player-collections/player-collections.component';
import {EditCueFileComponent} from '../edit-cue-file/edit-cue-file.component';
import {MatButtonModule} from '@angular/material/button';
import {MatIconModule} from '@angular/material/icon';
import {PROVIDER_SPIES} from '../../utils/test-utils';
import {CueDisc} from '../../cue-disc';
import {DiscService} from '../disc/disc.service';

describe('EditCueComponent', () => {
    let component: EditCueComponent;
    let fixture: ComponentFixture<EditCueComponent>;

    beforeEach(waitForAsync(() => {
        TestBed.configureTestingModule({
            declarations: [
                AppComponent,
                EditCueComponent,
                EditCueFileComponent
            ],
            imports: [
                RouterOutlet, RouterLink, BrowserModule,
                FormsModule,
                MatButtonModule,
                MatIconModule,
                PlayerCollectionsComponent],
            providers: [
                provideRouter([]),
                provideHttpClient(withInterceptorsFromDi()),
                {provide: DiscService, useValue: {}},
                PROVIDER_SPIES.GapiClientService,
                PROVIDER_SPIES.LocalStoragePrefsService,
            ]
        })
            .compileComponents();
    }));

    beforeEach(() => {
        spyOn(window, 'alert'); // No disc id in the test URL.
        fixture = TestBed.createComponent(EditCueComponent);
        component = fixture.componentInstance;
        fixture.detectChanges();
    });

    it('should create', () => {
        expect(component).toBeTruthy();
    });

    it('should have no default submit button in the track editor', () => {
        component.disc = new CueDisc();
        component.disc.id = 'test';
        const file = component.disc.newFile();
        file.newTrack();
        file.newTrack();
        fixture.detectChanges();

        const titles: NodeListOf<HTMLInputElement> = fixture.nativeElement.querySelectorAll('.track input.title');
        expect(titles.length).toBe(2);
        const form = titles[1].form;
        // Enter activates the first submit button, including buttons with no explicit type.
        form.querySelectorAll('button').forEach(button => expect(button.type).toBe('button'));
    });
});
