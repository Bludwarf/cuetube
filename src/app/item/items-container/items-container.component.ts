import {Component, computed, input, output} from '@angular/core';
import {Item} from '../item';
import {ItemComponent} from '../item/item.component';

@Component({
    selector: 'app-items-container',
    imports: [
        ItemComponent
    ],
    templateUrl: './items-container.component.html',
    styleUrl: './items-container.component.css',
})
export class ItemsContainerComponent<T extends Item> {
    items = input.required<T[]>();
    showDisabledItems = input<boolean>(false);
    show3Dots = input(true);
    click = output<T>();
    click3Dots = output<T>();
    protected hasMultipleSubTitles = computed(() => {
        const uniqueSubTitles = new Set([...this.items().map(item => item.subTitle)]);
        return uniqueSubTitles.size > 1;
    });

}
