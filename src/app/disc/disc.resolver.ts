import {ActivatedRouteSnapshot, ResolveFn} from '@angular/router';
import {Disc} from './disc';
import {inject, Signal} from '@angular/core';
import {DiscService} from './disc.service';
import {getRouteOrQueryParam, injectActivatedRouteData, injectActivatedRouteSnapshotData} from '../../utils/angular-utils';

export const DISC = 'disc';
export const discResolver: ResolveFn<Disc> = async (
    route: ActivatedRouteSnapshot,
): Promise<Disc> => {
    const discService = inject(DiscService);
    const discId = getRouteOrQueryParam('id', route);
    return discService.getDisc(discId, true);
};

// Alternative sans injection de provider à injectCollection()
export function injectDisc(): Signal<Disc> {
    return injectActivatedRouteData(DISC);
}

export function injectDiscFromSnapshot(route: ActivatedRouteSnapshot): Disc {
    return injectActivatedRouteSnapshotData(DISC, route);
}
