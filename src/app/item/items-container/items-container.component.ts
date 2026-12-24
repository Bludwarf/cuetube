import {Component, computed, inject, input, output} from '@angular/core';
import {Item} from '../item';
import {JukeboxService} from '../../jukebox/jukebox.service';

@Component({
    selector: 'app-items-container',
    imports: [],
    templateUrl: './items-container.component.html',
    styleUrl: './items-container.component.css',
})
export class ItemsContainerComponent<T extends Item> {
    items = input.required<T[]>();
    showDisabledItems = input<boolean>(false);
    click = output<T>();
    protected hasMultipleSubTitles = computed(() => {
        const uniqueSubTitles = new Set([...this.items().map(item => item.subTitle)]);
        return uniqueSubTitles.size > 1;
    });
    private readonly jukeboxService = inject(JukeboxService);

    isActive(item: T): boolean {
        return item.isActive(this.jukeboxService);
    }
}
