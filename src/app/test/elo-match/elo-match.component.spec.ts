import {ComponentFixture, TestBed} from '@angular/core/testing';
import {ActivatedRoute, convertToParamMap} from '@angular/router';
import {of} from 'rxjs';

import {EloMatchComponent} from './elo-match.component';
import {providers as appProviders} from '../../app.module';

describe('EloMatchComponent', () => {
    let component: EloMatchComponent;
    let fixture: ComponentFixture<EloMatchComponent>;

    beforeEach(async () => {
        await TestBed.configureTestingModule({
            providers: [
                ...appProviders,
                {provide: ActivatedRoute, useValue: {data: of({abTracks: [{disc: {title: 'a'}}, {disc: {title: 'b'}}] as any}), paramMap: of(convertToParamMap({id: 'discId'})), queryParamMap: of(convertToParamMap({}))}},
            ],
            imports: [EloMatchComponent]
        })
            .compileComponents();

        fixture = TestBed.createComponent(EloMatchComponent);
        component = fixture.componentInstance;
        fixture.detectChanges();
    });

    it('should create', () => {
        expect(component).toBeTruthy();
    });
});
