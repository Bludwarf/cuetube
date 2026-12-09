import {ActivatedRouteSnapshot, ResolveFn} from '@angular/router';
import {getRouteOrQueryParam, injectActivatedRouteData} from '../../utils/angular-utils';
import {inject, Signal} from '@angular/core';
import {DiscService} from '../disc/disc.service';
import {discToCueDisc} from '../disc/cue-disc.mapper';
import {CueDisc} from '../../cue-disc';
import Track = CueDisc.Track;

export const trackResolver: ResolveFn<Track> = async (
    route: ActivatedRouteSnapshot,
) => {
    const discId = getRouteOrQueryParam('discId', route);
    const discService = inject(DiscService);
    const disc = discToCueDisc(discService.getDisc(discId));

    const trackNumber = Number(getRouteOrQueryParam('trackNumber', route));
    return disc.getTrackByNumber(trackNumber);
};
export const TRACK = 'track';

// Alternative sans injection de provider à injectCollection()
export function injectTrack(): Signal<Track> {
    return injectActivatedRouteData(TRACK);
}
