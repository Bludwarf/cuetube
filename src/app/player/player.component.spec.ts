import {provideRouter} from '@angular/router';
import {ComponentFixture, TestBed, waitForAsync} from '@angular/core/testing';
import {provideHttpClient} from '@angular/common/http';
import {provideToastr} from 'ngx-toastr';

import {PlayerComponent} from './player.component';
import {GapiClientService} from '../gapi-client.service';
import {LocalStoragePrefsService} from '../local-storage-prefs.service';
import {imports} from '../app.module';

describe('PlayerComponent', () => {
    let component: PlayerComponent;
    let fixture: ComponentFixture<PlayerComponent>;

    beforeEach(waitForAsync(() => {
        TestBed.configureTestingModule({
            imports: [PlayerComponent, ...imports],
            providers: [
                provideHttpClient(),
                provideRouter([]),
                provideToastr(),
                GapiClientService,
                LocalStoragePrefsService,
            ]
        })
            .compileComponents();
    }));

    beforeEach(() => {
        fixture = TestBed.createComponent(PlayerComponent);
        component = fixture.componentInstance;
    });

    it('should create', () => {
        fixture.detectChanges();
        expect(component).toBeTruthy();
    });

    it('should round-trip collection names through the URL without splitting or decoding them twice', () => {
        const url = location.href;
        const state = history.state;
        const title = document.title;
        try {
            const names = ['Soul, Funk', 'R&B + 100%', 'Mix %2C'];
            component.currentCollectionNames = names;
            expect(new URLSearchParams(location.search).getAll('collection')).toEqual(names);
            expect(component.getCollectionParams()).toEqual(names);
            expect(component.getStateFromLocation(location).currentCollectionNames).toEqual(names);

            component.currentCollectionNames = ['Soul, Funk'];
            expect(component.getStateFromLocation(location).currentCollectionNames).toEqual(['Soul, Funk']);

            component.currentCollectionNames = [];
            expect(new URLSearchParams(location.search).has('collection')).toBe(false);
            expect(component.getCollectionParams()).toEqual([]);
        } finally {
            history.replaceState(state, '', url);
            document.title = title;
        }
    });
});
