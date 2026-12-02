import {Component, inject, OnInit} from '@angular/core';
import {RouterLink} from '@angular/router';
import {CollectionService} from '../collection/collection.service';
import {localComparing} from '../../utils/comparators';
import {hideLoader} from '../app.component';

@Component({
    selector: 'app-index',
    imports: [
        RouterLink
    ],
    templateUrl: './index.component.html',
    styleUrl: './index.component.css',
})
export class IndexComponent implements OnInit {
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
