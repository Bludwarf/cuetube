import {BrowserModule} from '@angular/platform-browser';
import {inject, NgModule, provideAppInitializer} from '@angular/core';
import {provideRouter, RouterLink, RouterOutlet, Routes, withComponentInputBinding, withRouterConfig} from '@angular/router';
import {AppComponent} from './app.component';
import {PlayerComponent} from './player/player.component';
import {GapiClientService} from './gapi-client.service';
import {SliderComponent} from './slider/slider.component';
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
import {CollectionComponent} from './collection/collection.component';
import {collectionResolver} from './collection/collection.resolver';
import {GoogleDriveButtonComponent} from './google-drive/google-drive-button/google-drive-button.component';
import {DiscListComponent} from './disc/list/disc-list.component';
import {CUE, cueResolver} from './test/cue.resolver';
import {ConvertCueComponent} from './test/convert-cue/convert-cue.component';
import {DiscService} from '../refacto-2026/disc.service';
import {PersistenceService} from './persistence/persistence.service';
import {ConvertAllCuesComponent} from './convert-all-cues/convert-all-cues.component';
import {PageWithJukeboxComponent} from './page-with-jukebox/page-with-jukebox.component';
import {DiscComponent} from './disc/disc/disc.component';
import {ConvertAllCollectionsComponent} from './convert-all-collections/convert-all-collections.component';
import {CollectionService} from './collection/collection.service';
import {CollectionListComponent} from './collection/collection-list/collection-list.component';
import {CollectionEditorComponent} from './collection/collection-editor/collection-editor.component';
import {DiscEditorComponent} from './disc/disc-editor/disc-editor.component';
import {DISC, discResolver, MAPPED_DISC, mappedDiscResolver} from './disc/disc.resolver';
import {IndexComponent} from './index/index.component';
import {CompoundMappedDiscService} from '../refacto-2026/compound-mapped-disc.service';

const appRoutes: Routes = [
    {
        path: '',
        component: PlayerComponent
        // redirectTo: 'player', pathMatch: 'full' },
    },
    {
        path: 'player',
        component: PlayerComponent
    },
    {
        path: 'play',
        component: PageWithJukeboxComponent,
        children: [
            {
                path: '',
                component: IndexComponent,
            },
            {
                path: 'collections',
                children: [
                    {
                        path: '',
                        component: CollectionListComponent
                    },
                    {
                        path: ':name',
                        resolve: {
                            collection: collectionResolver,
                        },
                        runGuardsAndResolvers: 'paramsOrQueryParamsChange',
                        children: [
                            {
                                path: '',
                                component: CollectionComponent
                            },
                            {
                                path: 'edit',
                                component: CollectionEditorComponent
                            },
                            {
                                path: 'discs',
                                children: [
                                    {
                                        path: ':id',
                                        resolve: {
                                            [DISC]: discResolver,
                                            [MAPPED_DISC]: mappedDiscResolver,
                                        },
                                        data: {
                                            backRouterLink: '../..',
                                        },
                                        children: [
                                            {path: '', component: DiscComponent},
                                            {path: 'edit', component: DiscEditorComponent},
                                        ]
                                    },
                                ]
                            },
                        ]
                    },
                ]
            },
            {
                path: 'discs',
                children: [
                    {
                        path: '',
                        component: DiscListComponent,
                    },
                    {
                        path: ':id',
                        resolve: {
                            [DISC]: discResolver,
                            [MAPPED_DISC]: mappedDiscResolver,
                        },
                        data: {
                            backRouterLink: '..',
                        },
                        children: [
                            {path: '', component: DiscComponent},
                            {path: 'edit', component: DiscEditorComponent},
                        ]
                    },
                ]
            },
        ],
    },
    {path: 'edit-cue', component: EditCueComponent},
    {
        path: 'collection/:name',
        component: CollectionComponent,
        resolve: {
            collection: collectionResolver,
        },
    },
    {
        path: 'convert-cue',
        component: ConvertCueComponent,
        resolve: {
            [CUE]: cueResolver,
        },
        runGuardsAndResolvers: 'paramsOrQueryParamsChange',
    },
    {
        path: 'convert-all-cues',
        component: ConvertAllCuesComponent,
    },
    {
        path: 'convert-all-collections',
        component: ConvertAllCollectionsComponent,
    },
    {
        path: 'collections',
        component: CollectionListComponent,
    },
    {
        path: 'discs',
        component: DiscListComponent,
    },
    {
        path: 'discs/:id/edit',
        component: DiscEditorComponent,
        resolve: {
            [DISC]: discResolver,
        },
        runGuardsAndResolvers: 'paramsOrQueryParamsChange',
    },
    {
        path: 'test',
        loadChildren: () => import('./test/test.module').then(m => m.TestModule),
    },
];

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
        const compoundMappedDiscService = inject(CompoundMappedDiscService);

        await persistenceService.getCurrentPersistence().init();
        await collectionService.load();
        await discService.load();
        await compoundMappedDiscService.load();
    }),
    provideRouter(
        appRoutes,

        // Pour le DEBUG SEULEMENT
        // withDebugTracing(), // log tous les événements du Router dans la console

        // Attention : les inputs seront toujours de type "string" quelque-soit le type déclaré
        // Sauf si on utilise (exemple pour un number) : input<number, string>(0, {transform: Number})
        withComponentInputBinding(),

        withRouterConfig({paramsInheritanceStrategy: 'always'}),
    ),
];

@NgModule({
    declarations: [
        AppComponent,
        PlayerComponent,
        SliderComponent,
        EditCueComponent,
        EditCueFileComponent,
        PlayerCollectionDeleteDialogComponent
    ],
    imports: [
        ...imports,
        GoogleDriveButtonComponent,
        RouterLink,
        RouterOutlet
    ],
    providers,
    bootstrap: [AppComponent]
})
export class AppModule {
}
