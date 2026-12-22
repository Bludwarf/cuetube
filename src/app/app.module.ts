import {BrowserModule} from '@angular/platform-browser';
import {inject, NgModule, provideAppInitializer} from '@angular/core';
import {provideRouter, RouterLink, RouterOutlet, withComponentInputBinding, withRouterConfig} from '@angular/router';
import {AppComponent} from './app.component';
import {GapiClientService} from './gapi-client.service';
import {FormsModule} from '@angular/forms';
import {EditCueComponent} from './edit-cue/edit-cue.component';
import {EditCueFileComponent} from './edit-cue-file/edit-cue-file.component';
import {PlayerCollectionDeleteDialogComponent, PlayerCollectionsComponent} from './player-collections/player-collections.component';
import {MatButtonModule} from '@angular/material/button';
import {MatDialogModule} from '@angular/material/dialog';
import {MatIconModule} from '@angular/material/icon';
import {MatSnackBarModule} from '@angular/material/snack-bar';
import {BrowserAnimationsModule} from '@angular/platform-browser/animations';
import {LocalStoragePrefsService} from './local-storage-prefs.service';
import {provideHttpClient} from '@angular/common/http';
import {DiscService} from './disc/disc.service';
import {PersistenceService} from './persistence/persistence.service';
import {CollectionService} from './collection/collection.service';
import {provideToastr} from 'ngx-toastr';
import {ROUTES} from './app.routes';

export const imports = [
    BrowserModule,
    FormsModule,
    BrowserAnimationsModule,
    MatButtonModule,
    MatIconModule,
    MatDialogModule,
    MatSnackBarModule,
    PlayerCollectionsComponent,
];
export const providers = [
    GapiClientService,
    LocalStoragePrefsService,
    provideHttpClient(),
    provideAppInitializer(async () => {
        const persistenceService = inject(PersistenceService);
        const collectionService = inject(CollectionService);
        const discService = inject(DiscService);

        await persistenceService.getCurrentPersistence().init();
        await collectionService.load();
        await discService.load();
    }),
    provideRouter(
        ROUTES,

        // Pour le DEBUG SEULEMENT
        // withDebugTracing(), // log tous les événements du Router dans la console

        // Attention : les inputs seront toujours de type "string" quelque-soit le type déclaré
        // Sauf si on utilise (exemple pour un number) : input<number, string>(0, {transform: Number})
        withComponentInputBinding(),

        withRouterConfig({paramsInheritanceStrategy: 'always'}),
    ),
    provideToastr(),
];

@NgModule({
    declarations: [
        AppComponent,
        EditCueComponent,
        EditCueFileComponent,
        PlayerCollectionDeleteDialogComponent
    ],
    imports: [
        ...imports,
        RouterLink,
        RouterOutlet,
    ],
    providers,
    bootstrap: [AppComponent]
})
export class AppModule {
}
