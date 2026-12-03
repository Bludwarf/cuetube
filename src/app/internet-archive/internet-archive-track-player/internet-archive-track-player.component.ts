import {Component, computed, ElementRef, inject, input, OnInit, output, ViewChild} from '@angular/core';
import {DomSanitizer, SafeResourceUrl} from '@angular/platform-browser';
import {InternetArchiveTrack} from '../track';
import {TrackEndedAction} from '../../jukebox/jukebox.service';

@Component({
    selector: 'app-internet-archive-track-player',
    imports: [],
    templateUrl: './internet-archive-track-player.component.html',
    styleUrl: './internet-archive-track-player.component.css',
})
export class InternetArchiveTrackPlayerComponent implements OnInit {
    trackToPlay = input<InternetArchiveTrack>();
    trackEndedAction = input<TrackEndedAction>();
    isPlayingChange = output<boolean>();
    next = output<void>();

    @ViewChild('audio')
    audio: ElementRef<HTMLAudioElement>;

    protected safeUrl = computed<SafeResourceUrl>(() => {
        const track = this.trackToPlay();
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

    ngOnInit() {
        this.isPlayingChange.emit(true);
    }

    async play() {
        await this.audio.nativeElement.play();
    }

    pause() {
        this.audio.nativeElement.pause();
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
                return this.isPlayingChange.emit(false);
        }
    }
}
