import {ComponentFixture, TestBed} from '@angular/core/testing';
import {ActivatedRoute, convertToParamMap} from '@angular/router';
import {of} from 'rxjs';

import {CollectionComponent} from './collection.component';
import {providers as appProviders} from '../app.module';
import Collection from '../../Collection';

describe('CollectionComponent', () => {
    let component: CollectionComponent;
    let fixture: ComponentFixture<CollectionComponent>;

    beforeEach(async () => {
        await TestBed.configureTestingModule({
            providers: [
                ...appProviders,
                {provide: ActivatedRoute, useValue: {data: of({collection: new Collection('test')}), paramMap: of(convertToParamMap({id: 'discId'})), queryParamMap: of(convertToParamMap({}))}},
            ],
            imports: [CollectionComponent]
        })
            .compileComponents();

        fixture = TestBed.createComponent(CollectionComponent);
        component = fixture.componentInstance;
        fixture.detectChanges();
    });

    it('should create', () => {
        expect(component).toBeTruthy();
    });
});
