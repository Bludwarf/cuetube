import {RouterModule} from '@angular/router';
import {NgModule} from '@angular/core';
import {ROUTES} from './test.routes';
import {hideLoader} from '../app.component';

@NgModule({
    declarations: [],
    imports: [
        RouterModule.forChild(ROUTES),
    ],
})
export class TestModule {

    constructor() {
        console.log(`Chargement du module "test"`);
        hideLoader();
    }
}
