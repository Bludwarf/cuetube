import {Component, inject, OnInit} from '@angular/core';
import {DiscService} from '../disc.service';
import {hideLoader} from '../../app.component';
import {RouterLink} from '@angular/router';
import {Disc} from '../disc';

@Component({
    selector: 'app-list',
    imports: [
        RouterLink
    ],
    templateUrl: './disc-list.component.html',
    styleUrl: './disc-list.component.css',
})
export class DiscListComponent implements OnInit {
    private discService = inject(DiscService);
    protected discsIds: string[];

    async ngOnInit() {
        this.initDiscIds();
        hideLoader();
    }

    private initDiscIds() {
        this.discsIds = this.discService.getDiscIds();
        this.discsIds.sort();
    }

    protected changeDiscId(discId: string) {
        let newDiscId = prompt(`Nouveau discId`, discId);
        if (newDiscId) {
            newDiscId = Disc.normalizeId(newDiscId);
            this.discService.changeDiscId(discId, newDiscId);
            this.initDiscIds();
        }
    }

    protected removeDisc(discId: string) {
        this.discService.removeDisc(discId);
        this.initDiscIds();
    }

    protected async save() {
        await this.discService.save();
    }

    protected export() {
        this.discService.export();
    }

}
