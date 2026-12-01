import {Component, effect, inject, OnInit} from '@angular/core';
import {injectCollection} from '../collection.resolver';
import {hideLoader} from '../../app.component';
import {FormArray, FormControl, FormGroup, ReactiveFormsModule, Validators} from '@angular/forms';
import Collection from '../../../Collection';
import {CollectionService} from '../collection.service';
import {notify} from '../../../utils/utils';
import {uniqueValidator} from '../../../utils/angular-utils';
import {CdkDrag, CdkDragDrop, CdkDropList} from '@angular/cdk/drag-drop';

@Component({
    selector: 'app-collection-editor',
    imports: [
        ReactiveFormsModule,
        CdkDropList,
        CdkDrag
    ],
    templateUrl: './collection-editor.component.html',
    styleUrl: './collection-editor.component.css',
})
export class CollectionEditorComponent implements OnInit {
    protected collection = injectCollection();
    protected formGroup = new FormGroup({
        name: new FormControl('', {nonNullable: true}),
        discIds: new FormArray<FormControl<string>>([], uniqueValidator()),
    });
    private readonly collectionService = inject(CollectionService);

    constructor() {
        effect(() => {
            const collection = this.collection();
            this.formGroup.patchValue({
                name: collection.name,
            });
            this.setDiscIds(collection.discIds);
        });
    }

    ngOnInit() {
        hideLoader();
    }

    get discIdsArray(): FormArray<FormControl<string>> {
        return this.formGroup.controls.discIds;
    }

    private setDiscIds(ids: string[]) {
        this.discIdsArray.clear();
        ids.forEach(id => this.discIdsArray.push(this.createDiscIdControl(id)));
    }

    private createDiscIdControl(id = ''): FormControl<string> {
        return new FormControl(id, {nonNullable: true, validators: [Validators.required]});
    }

    addDiscId(id = '') {
        this.discIdsArray.push(this.createDiscIdControl(id));
    }

    removeDiscId(index: number) {
        this.discIdsArray.removeAt(index);
    }

    protected onDrop(event: CdkDragDrop<string[]>) {
        console.log(this.discIdsArray.value)
        const control = this.discIdsArray.at(event.previousIndex);
        this.discIdsArray.removeAt(event.previousIndex);
        this.discIdsArray.insert(event.currentIndex, control);
        console.log(this.discIdsArray.value)
    }

    protected async save() {
        if (this.formGroup.invalid) {
            return;
        }

        const updatedCollection = new Collection(this.formGroup.controls.name.value);
        updatedCollection.discIds = this.formGroup.controls.discIds.value;

        this.collectionService.updateCollection(updatedCollection);
        await this.collectionService.save();
        notify(`Collection sauvegardée`);
    }

    protected stableIndex($index: number, discId: string): string {
        return `${$index}:${discId}`;
    }
}
