import {Component, inject, OnInit} from '@angular/core';
import {CollectionService} from '../collection.service';
import {hideLoader} from '../../app.component';
import {RouterLink} from '@angular/router';
import {localCompare, localComparing} from '../../../utils/comparators';

@Component({
    selector: 'app-collection-list',
    imports: [
        RouterLink
    ],
    templateUrl: './collection-list.component.html',
    styleUrl: './collection-list.component.css',
})
export class CollectionListComponent implements OnInit {
    private collectionService = inject(CollectionService);
    protected collectionNames: string[];

    ngOnInit() {
        this.initCollections();
        hideLoader();
    }

    private initCollections() {
        this.collectionNames = this.collectionService.getCollections().map(collection => collection.name);
        this.collectionNames.sort(localCompare);
        console.log('Collections chargées', this.collectionNames);
    }

    protected changeCollectionName(name: string) {
        const newName = prompt(`Nouveau nom`, name);
        if (newName) {
            this.collectionService.changeCollectionName(name, newName);
            this.initCollections();
        }
    }

    protected removeCollection(name: string) {
        this.collectionService.removeCollection(name);
        this.initCollections();
    }

    protected async save() {
        await this.collectionService.save();
    }
}
