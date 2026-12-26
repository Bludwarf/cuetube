import {Routes} from '@angular/router';
import {PlayerComponent} from './player/player.component';
import {EditCueComponent} from './edit-cue/edit-cue.component';
import {CollectionComponent} from './collection/collection.component';
import {collectionResolver} from './collection/collection.resolver';
import {DiscListComponent} from './disc/list/disc-list.component';
import {PageWithJukeboxComponent} from './page-with-jukebox/page-with-jukebox.component';
import {DiscComponent} from './disc/disc/disc.component';
import {CollectionListComponent} from './collection/collection-list/collection-list.component';
import {CollectionEditorComponent} from './collection/collection-editor/collection-editor.component';
import {DiscEditorComponent} from './disc/disc-editor/disc-editor.component';
import {DISC, discResolver} from './disc/disc.resolver';
import {IndexComponent} from './index/index.component';
import {allPlaylistsResolver, playlistResolver} from './playlist/playlist.resolver';
import {PlaylistComponent} from './playlist/playlist/playlist.component';
import {PlaylistListComponent} from './playlist/playlist-list/playlist-list.component';
import {TrackPageComponent} from './track/track-page/track-page.component';
import {TRACK, trackResolver} from './track/track.resolver';

export const ROUTES: Routes = [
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
                                                path: 'tracks',
                                                children: [
                                                    {
                                                        path: ':number',
                                                        resolve: {
                                                            [TRACK]: trackResolver,
                                                        },
                                                        component: TrackPageComponent,
                                                    }
                                                ]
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
                    {
                        path: '',
                        resolve: {
                            allPlaylists: allPlaylistsResolver,
                        },
                        component: PlaylistListComponent,
                    },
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
