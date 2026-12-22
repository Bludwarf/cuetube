import {RouterModule} from '@angular/router';
import {NgModule} from '@angular/core';
import {ROUTES} from './test.routes';

@NgModule({
    declarations: [],
    imports: [
        RouterModule.forChild(ROUTES),
    ],
})
export class TestModule {

    constructor() {
        console.log(`Chargement du module "test"`);
    }
}
