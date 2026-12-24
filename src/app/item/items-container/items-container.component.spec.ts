import {ComponentFixture, TestBed} from '@angular/core/testing';

import {ItemsContainerComponent} from './items-container.component';

describe('ItemsContainerComponent', () => {
    let component: ItemsContainerComponent<any>;
    let fixture: ComponentFixture<ItemsContainerComponent<any>>;

    beforeEach(async () => {
        await TestBed.configureTestingModule({
            imports: [ItemsContainerComponent]
        })
            .compileComponents();

        fixture = TestBed.createComponent(ItemsContainerComponent);
        component = fixture.componentInstance;
        fixture.detectChanges();
    });

    it('should create', () => {
        expect(component).toBeTruthy();
    });
});
