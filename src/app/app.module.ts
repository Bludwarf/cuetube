import {BrowserModule} from '@angular/platform-browser';
import {inject, NgModule, provideAppInitializer} from '@angular/core';
import {provideRouter, RouterLink, RouterOutlet, Routes, withComponentInputBinding, withRouterConfig} from '@angular/router';
import {AppComponent} from './app.component';
import {PlayerComponent} from './player/player.component';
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
import {CollectionComponent} from './collection/collection.component';
import {collectionResolver} from './collection/collection.resolver';
import {DiscListComponent} from './disc/list/disc-list.component';
import {DiscService} from './disc/disc.service';
import {PersistenceService} from './persistence/persistence.service';
import {PageWithJukeboxComponent} from './page-with-jukebox/page-with-jukebox.component';
import {DiscComponent} from './disc/disc/disc.component';
import {CollectionService} from './collection/collection.service';
import {CollectionListComponent} from './collection/collection-list/collection-list.component';
import {CollectionEditorComponent} from './collection/collection-editor/collection-editor.component';
import {DiscEditorComponent} from './disc/disc-editor/disc-editor.component';
import {DISC, discResolver} from './disc/disc.resolver';
import {IndexComponent} from './index/index.component';
import {provideToastr} from 'ngx-toastr';
import {allPlaylistsResolver, playlistResolver} from './playlist/playlist.resolver';
import {PlaylistComponent} from './playlist/playlist/playlist.component';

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
                                        path: 'create',
                                        data: {
                                            backRouterLink: '..',
                                        },
                                        resolve: {
                                            allPlaylists: allPlaylistsResolver,
                                        },
                                        component: DiscEditorComponent,
                                    },
                                    {
                                        path: ':id',
                                        resolve: {
                                            [DISC]: discResolver,
                                        },
                                        data: {
                                            backRouterLink: '../..',
                                        },
                                        children: [
                                            {
                                                path: '',
                                                component: DiscComponent
                                            },
                                            {
                                                path: 'edit',
                                                resolve: {
                                                    allPlaylists: allPlaylistsResolver,
                                                },
                                                component: DiscEditorComponent
                                            },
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
                        path: 'create',
                        data: {
                            backRouterLink: '..',
                        },
                        resolve: {
                            allPlaylists: allPlaylistsResolver,
                        },
                        component: DiscEditorComponent,
                    },
                    {
                        path: ':id',
                        resolve: {
                            [DISC]: discResolver,
                        },
                        data: {
                            backRouterLink: '..',
                        },
                        children: [
                            {path: '', component: DiscComponent},
                            {
                                path: 'edit',
                                resolve: {
                                    allPlaylists: allPlaylistsResolver,
                                },
                                component: DiscEditorComponent
                            },
                        ]
                    },
                ]
            },
            {
                path: 'playlists',
                children: [
                    // {
                    //     path: '',
                    //     component: PlaylistListComponent
                    // },
                    {
                        path: ':name',
                        resolve: {
                            playlist: playlistResolver,
                        },
                        runGuardsAndResolvers: 'paramsOrQueryParamsChange',
                        children: [
                            {
                                path: '',
                                component: PlaylistComponent
                            },
                        ]
                    }
                ]
            }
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
            allPlaylists: allPlaylistsResolver,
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

        await persistenceService.getCurrentPersistence().init();
        await collectionService.load();
        await discService.load();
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
