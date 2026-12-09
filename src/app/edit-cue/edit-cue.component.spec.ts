import {RouterOutlet} from '@angular/router';
import {ComponentFixture, TestBed, waitForAsync} from '@angular/core/testing';

import {EditCueComponent} from './edit-cue.component';
import {AppComponent} from '../app.component';
import {BrowserModule} from '@angular/platform-browser';
import {provideHttpClient, withInterceptorsFromDi} from '@angular/common/http';
import {FormsModule} from '@angular/forms';
import {PlayerCollectionsComponent} from '../player-collections/player-collections.component';
import {EditCueFileComponent} from '../edit-cue-file/edit-cue-file.component';
import {MatIconModule} from '@angular/material/icon';
import {PROVIDER_SPIES} from '../../utils/test-utils';
import {providers as appProviders} from '../app.module';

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
                RouterOutlet,BrowserModule,
                FormsModule,

                MatIconModule,
                PlayerCollectionsComponent],
            providers: [
                provideHttpClient(withInterceptorsFromDi()),
                PROVIDER_SPIES.GapiClientService,
                PROVIDER_SPIES.LocalStoragePrefsService,
            ]
        })
            .compileComponents();
    }));

    beforeEach(() => {
        fixture = TestBed.createComponent(EditCueComponent);
        component = fixture.componentInstance;
        fixture.detectChanges();
    });

    it('should create', () => {
        expect(component).toBeTruthy();
    });
});
