import {Component, inject, OnInit} from '@angular/core';
import {YoutubeTrackPlayerComponent} from '../youtube/youtube-track-player/youtube-track-player.component';
import {JukeboxService} from './jukebox.service';
import {YouTubeTrack} from '../../google/youtube/track';
import {DiscService} from '../../refacto-2026/disc.service';
import {YouTubeMappedDiscService} from '../../refacto-2026/you-tube-mapped-disc.service';
import {ArchiveOrgTrackPlayerComponent} from '../archive-org/archive-org-track-player/archive-org-track-player.component';
import {InternetArchiveTrack} from '../archive-org/track';
import {Track} from '../../refacto-2026/track';
import {SoundCloudTrack} from '../soundcloud/track';

@Component({
    selector: 'app-jukebox',
    imports: [
        YoutubeTrackPlayerComponent,
        ArchiveOrgTrackPlayerComponent
    ],
    templateUrl: './jukebox.component.html',
    styleUrl: './jukebox.component.css',
    standalone: true,
})
export class JukeboxComponent implements OnInit {

    protected internetArchiveTrack: InternetArchiveTrack;
    protected youtubeTrack: YouTubeTrack;

    private readonly jukeboxService = inject(JukeboxService);
    private readonly discService = inject(DiscService);
    private readonly youTubeMappedDiscService = inject(YouTubeMappedDiscService);

    ngOnInit() {

        this.jukeboxService.playedTrack$.subscribe(playedTrack => {
            const discId = this.discService.getDiscId(playedTrack.disc);

            this.internetArchiveTrack = this.getInternetArchiveTrack(playedTrack, discId);

            // TODO ne chercher la piste YouTube que si la précédente n'a pas été trouvée
            // YouTube
            const youTubeMappedDisc = this.youTubeMappedDiscService.getMappedDisc(discId, playedTrack.disc);
            const trackIndex = playedTrack.number - 1; // TODO embêtant d'avoir à faire ça, alors qu'on voulait éviter ces manipulations extérieures
            const mappedTracks = youTubeMappedDisc.mappedTracksByTrackIndex[trackIndex];
            const youtubeTracks = mappedTracks.filter(mappedTrack => mappedTrack instanceof YouTubeTrack);
            if (youtubeTracks.length === 0) {
                throw new Error(`Aucune piste YouTube mappée à la piste ${playedTrack.toString()}`);
            }
            this.youtubeTrack = youtubeTracks[0];

        });

    }

    // Internet Archive (archive.org)
    private getInternetArchiveTrack(track: Track, discId: string): InternetArchiveTrack | undefined {
        // TODO service de mapping
        if (discId.match(/minecraft/i)) {
            const folder = 'gs_c418-minecraft-volume-alpha';
            const files = [
                '1-01+Key.flac',
                '1-03+Subwoofer+Lullaby.flac',
                '1-05+Living+Mice.flac',
                '1-07+Haggstrom.flac',
                '1-08+Minecraft.flac',
                '1-09+Oxygène.flac',
                '1-11+Mice+on+Venus.flac',
            ];
            const file = files[track.number - 1];
            if (file) {
                return new InternetArchiveTrack(folder, file);
            }
        }
        return undefined;
    }

    private getSoundCloudTrack(playedTrack: Track, discId: string): SoundCloudTrack {
        // TODO Service de mapping : Exemple avec https://soundcloud.com/gforce-software/the-mighty-cs-80
        return new SoundCloudTrack(new URL('https://cf-media.sndcdn.com/ET63ReAdjjYa?Policy=eyJTdGF0ZW1lbnQiOlt7IlJlc291cmNlIjoiKjovL2NmLW1lZGlhLnNuZGNkbi5jb20vRVQ2M1JlQWRqallhKiIsIkNvbmRpdGlvbiI6eyJEYXRlTGVzc1RoYW4iOnsiQVdTOkVwb2NoVGltZSI6MTc5NjAzMTcxOH19fV19&Signature=IkE~~L-YT5lxoaOnhKEVzX5rLXf~GD7dzFEoUclvJI41IMzm~rdogkV35zvdRv5rOqBYPJj9q-YEBCg2ckO438YvJ8BkYiITrcyoUE5fFPiS8glPZOaubTZ8DMfyZ5i1IG7E6De91XeZrBmulZwtEzUgoQFWRqNeKp547WPr3B2RmtRxPoAAJXh2mJXi5B4~ElPfiLjmdsJ1J~pP0CQKTELCtOXve~zjsNoPyIdBMUR2cTF3qAfsHBKWZSalWpY1pjolh3B5tGAs8dCqTSrLBYblD16c4TlnNTwi3qIfd5k8LN9e0h38GDi4EInMWsj1tRs7SmZpr-pf42TiIJCGtQ__&Key-Pair-Id=APKAI6TU7MMXM5DG6EPQ'));
    }
}
