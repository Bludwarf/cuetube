import {provideRouter, RouterOutlet} from '@angular/router';
import {ComponentFixture, TestBed, waitForAsync} from '@angular/core/testing';
import {provideHttpClient} from '@angular/common/http';

import {PlayerComponent} from './player.component';
import {AppComponent} from '../app.component';
import {SliderComponent} from '../slider/slider.component';
import {PlayerCollectionsComponent} from '../player-collections/player-collections.component';
import {GoogleDriveButtonComponent} from '../google-drive/google-drive-button/google-drive-button.component';
import {GapiClientService} from '../gapi-client.service';
import {LocalStoragePrefsService} from '../local-storage-prefs.service';
import {imports} from '../app.module';

describe('PlayerComponent', () => {
    let component: PlayerComponent;
    let fixture: ComponentFixture<PlayerComponent>;

    beforeEach(waitForAsync(() => {
        TestBed.configureTestingModule({
            declarations: [
                AppComponent,
                PlayerComponent,
                SliderComponent
      ],
      imports: [
          RouterOutlet,

        PlayerCollectionsComponent,
        GoogleDriveButtonComponent,
                ...imports
            ],
            providers: [
                provideHttpClient(),
                provideRouter([]),
                GapiClientService,
                LocalStoragePrefsService,
            ]
        })
            .compileComponents();
    }));

    beforeEach(() => {
        fixture = TestBed.createComponent(PlayerComponent);
        component = fixture.componentInstance;
        fixture.detectChanges();
    });

    it('should create', () => {
        expect(component).toBeTruthy();
    });
});
