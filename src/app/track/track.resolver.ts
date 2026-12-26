import {ActivatedRoute, ActivatedRouteSnapshot, ResolveFn} from '@angular/router';
import {getRouteOrQueryParam, injectActivatedRouteData} from '../../utils/angular-utils';
import {inject, Signal} from '@angular/core';
import {DiscService} from '../disc/disc.service';
import {discToCueDisc} from '../disc/cue-disc.mapper';
import {CueDisc} from '../../cue-disc';
import {injectDisc, injectDiscFromSnapshot} from '../disc/disc.resolver';
import {Track} from './track';

export const queryTrackResolver: ResolveFn<CueDisc.Track> = async (
    route: ActivatedRouteSnapshot,
) => {
    const discId = getRouteOrQueryParam('discId', route);
    const discService = inject(DiscService);
    const disc = discToCueDisc(discService.getDisc(discId));

    const trackNumber = Number(getRouteOrQueryParam('trackNumber', route));
    return disc.getTrackByNumber(trackNumber);
};
export const QUERY_TRACK = 'track';

// Alternative sans injection de provider à injectCollection()
export function injectQueryTrack(): Signal<CueDisc.Track> {
    return injectActivatedRouteData(QUERY_TRACK);
}

export const trackResolver: ResolveFn<Track | undefined> = async (
    route: ActivatedRouteSnapshot,
) => {
    const disc = injectDiscFromSnapshot(route);
    if (!disc) {
        return undefined;
    }
    const trackNumber = Number(getRouteOrQueryParam('number', route));
    return disc.getTrackByNumber(trackNumber);
};
export const TRACK = 'track';

export function injectTrack(): Signal<Track | undefined> {
    return injectActivatedRouteData(TRACK);
}
