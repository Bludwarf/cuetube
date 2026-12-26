import {ComponentFixture, TestBed} from '@angular/core/testing';

import {ItemComponent} from './item.component';

describe('ItemComponent', () => {
    let component: ItemComponent<any>;
    let fixture: ComponentFixture<ItemComponent<any>>;

    beforeEach(async () => {
        await TestBed.configureTestingModule({
            imports: [ItemComponent]
        })
            .compileComponents();

        fixture = TestBed.createComponent(ItemComponent);
        component = fixture.componentInstance;
        fixture.detectChanges();
    });

    it('should create', () => {
        expect(component).toBeTruthy();
    });
});
