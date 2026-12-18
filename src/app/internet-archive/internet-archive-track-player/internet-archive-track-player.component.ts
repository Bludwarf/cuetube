import {Component, computed, ElementRef, inject, input, model, output, ViewChild} from '@angular/core';
import {DomSanitizer, SafeResourceUrl} from '@angular/platform-browser';
import {InternetArchiveTrack} from '../track';
import {TrackEndedAction} from '../../jukebox/jukebox.service';
import {TrackPlayerComponent} from '../../player/track-player-component';

@Component({
    selector: 'app-internet-archive-track-player',
    imports: [],
    templateUrl: './internet-archive-track-player.component.html',
    styleUrl: './internet-archive-track-player.component.css',
})
export class InternetArchiveTrackPlayerComponent implements TrackPlayerComponent {
    readonly currentTrack = model<InternetArchiveTrack>();
    trackEndedAction = input<TrackEndedAction>();
    isPlayingChange = output<boolean>();
    next = output();

    @ViewChild('audio')
    audio: ElementRef<HTMLAudioElement>;

    protected safeUrl = computed<SafeResourceUrl>(() => {
        const track = this.currentTrack();
        if (!track) {
            return undefined;
        }

        // const field = 'embedUrl'; // Version telle que documentée
        const field = 'downloadUrl'; // Version fichier téléchargeable
        const url = track[field].toString();
        if (!url.startsWith('https://archive.org/')) {
            throw new Error(`URL non autorisée`);
        }
        return this.sanitizer.bypassSecurityTrustResourceUrl(url);
    });

    private readonly sanitizer = inject(DomSanitizer);

    protected readonly TrackEndedAction = TrackEndedAction;

    async play() {
        await this.audio.nativeElement.play();
        this.isPlayingChange.emit(true);
    }

    pause() {
        this.audio.nativeElement.pause();
        this.isPlayingChange.emit(false);
    }

    protected onTrackEnded() {
        switch (this.trackEndedAction()) {
            case TrackEndedAction.REPEAT:
                // L'élément audio est déjà en mode "loop"
                return;
            case TrackEndedAction.NEXT:
                return this.next.emit();
            case TrackEndedAction.PAUSE:
                // L'élément audio est déjà en pause
                return;
        }
    }
}
