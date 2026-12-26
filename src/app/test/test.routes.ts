import {Routes} from '@angular/router';
import {TestComponent} from './test.component';
import {CollectionsMenuComponent} from './collections-menu/collections-menu.component';
import {EloMatchComponent} from './elo-match/elo-match.component';
import {AB_TRACKS, abTracksResolver} from './resolvers';
import {TrackEloStatsComponent} from './track-elo-stats/track-elo-stats.component';
import {QUERY_TRACK, queryTrackResolver} from '../track/track.resolver';
import {GlyphiconsComponent} from './glyphicons/glyphicons.component';
import {LocalStorageComponent} from './local-storage/local-storage.component';

export const ROUTES: Routes = [
    {
        path: '',
        component: TestComponent,
    },
    {
        path: 'collections-menu',
        component: CollectionsMenuComponent,
    },
    {
        path: 'elo-match',
        component: EloMatchComponent,
        resolve: {
            [AB_TRACKS]: abTracksResolver,
        },
        runGuardsAndResolvers: 'paramsOrQueryParamsChange',
    },
    {
        path: 'track-elo-stats',
        component: TrackEloStatsComponent,
        resolve: {
            [QUERY_TRACK]: queryTrackResolver,
        },
        runGuardsAndResolvers: 'paramsOrQueryParamsChange',
    },
    {
        path: 'glyphicons',
        component: GlyphiconsComponent,
    },
    {
        path: 'local-storage',
        component: LocalStorageComponent,
    },
];
