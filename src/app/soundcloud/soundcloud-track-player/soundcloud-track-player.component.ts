import {Component, computed, inject, input} from '@angular/core';
import {SoundCloudTrack} from '../track';
import {DomSanitizer, SafeResourceUrl} from '@angular/platform-browser';

@Component({
    selector: 'app-soundcloud-track-player',
    imports: [],
    templateUrl: './soundcloud-track-player.component.html',
    styleUrl: './soundcloud-track-player.component.css',
})
export class SoundcloudTrackPlayerComponent {
    trackToPlay = input<SoundCloudTrack>();

    protected safeUrl = computed<SafeResourceUrl>(() => {
        const track = this.trackToPlay();
        if (!track) {
            return undefined;
        }
        return this.sanitizer.bypassSecurityTrustResourceUrl(track.downloadUrl.toString());
    });

    private readonly sanitizer = inject(DomSanitizer);
}
