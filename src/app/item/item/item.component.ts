import {Component, HostBinding, HostListener, inject, input, output} from '@angular/core';
import {stopPropagation} from '../../../utils/utils';
import {Item} from '../item';
import {JukeboxService} from '../../jukebox/jukebox.service';

@Component({
    selector: 'app-item',
    imports: [],
    templateUrl: './item.component.html',
    styleUrl: './item.component.css',
})
export class ItemComponent<T extends Item> {

    item = input.required<T>();
    showSubTitle = input(true);
    show3Dots = input(true);
    click3Dots = output();
    protected readonly stopPropagation = stopPropagation;
    private readonly jukeboxService = inject(JukeboxService);

    @HostBinding('class.disabled') get disabled(): boolean {
        return this.item().disabled;
    }

    @HostBinding('class.active') get active(): boolean {
        return this.item().isActive(this.jukeboxService);
    }

    @HostListener('click')
    click() {
        const item = this.item();
        return item.click?.();
    }
}
