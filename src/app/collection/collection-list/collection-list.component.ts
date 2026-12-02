import {Component, inject, OnInit} from '@angular/core';
import {CollectionService} from '../collection.service';
import {hideLoader} from '../../app.component';
import {RouterLink} from '@angular/router';
import {localComparing} from '../../../utils/comparators';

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
    protected collections: SortedCollection[];

    ngOnInit() {
        this.collections = this.collectionService.getCollections().map(collection => ({
            name: collection.name,
            discIds: [...collection.discIds].sort(),
        }));
        this.collections.sort(localComparing('name'));
        console.log('Collections chargées', this.collections);
        hideLoader();
    }
}

// Pour éviter de trier la collection originale
interface SortedCollection {
    name: string;
    discIds: string[];
}
