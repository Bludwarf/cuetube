import {Component, computed, inject, input} from '@angular/core';
import {DomSanitizer, SafeResourceUrl} from '@angular/platform-browser';
import {InternetArchiveTrack} from '../track';

@Component({
    selector: 'app-archive-org-track-player',
    imports: [],
    templateUrl: './archive-org-track-player.component.html',
    styleUrl: './archive-org-track-player.component.css',
})
export class ArchiveOrgTrackPlayerComponent {
    trackToPlay = input<InternetArchiveTrack>();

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

    protected onTimeUpdate(currentTime: number) {
        console.log('currentTime', currentTime);
    }
}
