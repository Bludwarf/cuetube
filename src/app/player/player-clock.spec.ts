import {NgZone} from '@angular/core';
import {ComponentFixture, TestBed} from '@angular/core/testing';
import {provideHttpClient} from '@angular/common/http';
import {provideRouter} from '@angular/router';
import {PlayerComponent} from './player.component';
import {SliderComponent} from '../slider/slider.component';
import {LocalStoragePrefsService} from '../local-storage-prefs.service';
import {PersistenceService} from '../persistence/persistence.service';
import {CollectionService} from '../collection/collection.service';
import {DiscService} from '../disc/disc.service';
import {YouTubeService} from '../../google/you-tube.service';
import {EloLogService} from '../test/elo/elo-log.service';

describe('PlayerComponent playback clock', () => {
    let fixture: ComponentFixture<PlayerComponent>;
    let player: PlayerComponent;
    let hidden: jasmine.Spy;
    let getTime: jasmine.Spy;
    let scheduledInAngular: boolean;
    const timer = 4242;

    beforeEach(() => {
        TestBed.configureTestingModule({
            imports: [PlayerComponent],
            providers: [
                provideHttpClient(), provideRouter([]),
                ...[LocalStoragePrefsService, PersistenceService, CollectionService, DiscService, YouTubeService,
                    EloLogService].map(provide => ({provide, useValue: {}}))
            ]
        }).overrideComponent(PlayerComponent, {
            set: {imports: [SliderComponent], template: '<app-slider></app-slider>'}
        });
        spyOn(PlayerComponent.prototype, 'ngOnInit').and.returnValue(Promise.resolve());
        fixture = TestBed.createComponent(PlayerComponent);
        player = fixture.componentInstance;
        fixture.detectChanges();
        getTime = jasmine.createSpy('getCurrentTime').and.returnValue(3);
        player['player'] = {getCurrentTime: getTime} as unknown as YT.Player;
        player.slider.max = 8;
        hidden = spyOnProperty(document, 'hidden', 'get').and.returnValue(true);
        spyOn(window, 'setTimeout').and.callFake(() => {
            scheduledInAngular = NgZone.isInAngularZone();
            return timer;
        });
    });

    it('keeps the position but does not request a redraw for a hidden second', () => {
        const mark = spyOn(player['changeDetector'], 'markForCheck');
        TestBed.inject(NgZone).run(() => player.checkCurrentTime());
        expect(player.slider.value).toBe(3);
        expect(mark).not.toHaveBeenCalled();
        expect(scheduledInAngular).toBe(false);
        hidden.and.returnValue(false);
        getTime.and.returnValue(4);
        player.checkCurrentTime();
        expect(mark).toHaveBeenCalledTimes(1);
    });

    it('still handles a track boundary once in the background', () => {
        const ended = spyOn(player, 'onTrackEnded');
        getTime.and.returnValue(8);
        player.checkCurrentTime();
        player.checkCurrentTime();
        expect(ended).toHaveBeenCalledTimes(1);
    });

    it('resamples immediately when shown, replacing the pending timer', () => {
        player.checkCurrentTime();
        const clear = spyOn(window, 'clearTimeout').and.callThrough();
        hidden.and.returnValue(false);
        getTime.and.returnValue(7);
        document.dispatchEvent(new Event('visibilitychange'));
        expect(clear).toHaveBeenCalledWith(timer);
        expect(player.slider.value).toBe(7);
    });

    it('does not start a clock on visibility alone and clears a live clock on destroy', () => {
        hidden.and.returnValue(false);
        document.dispatchEvent(new Event('visibilitychange'));
        expect(getTime).not.toHaveBeenCalled();
        player.checkCurrentTime();
        const clear = spyOn(window, 'clearTimeout').and.callThrough();
        fixture.destroy();
        expect(clear).toHaveBeenCalledWith(timer);
        document.dispatchEvent(new Event('visibilitychange'));
        expect(getTime).toHaveBeenCalledTimes(1);
    });
});
