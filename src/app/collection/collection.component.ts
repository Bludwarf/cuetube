import {Component, effect, inject, OnInit, Signal} from '@angular/core';
import {toObservable, toSignal} from '@angular/core/rxjs-interop';
import Collection from '../../Collection';
import {FormsModule, ReactiveFormsModule} from '@angular/forms';
import {map} from 'rxjs/internal/operators';
import {injectCollection} from './collection.resolver';
import {DiscService} from '../../refacto-2026/disc.service';
import {YouTubeMappedDiscService} from '../../refacto-2026/you-tube-mapped-disc.service';
import {Title} from '@angular/platform-browser';
import {Disc} from '../../refacto-2026/disc';
import {hideLoader} from '../app.component';
import {isYouTubeTrack, YouTubeTrack} from '../../google/youtube/track';
import {RouterLink} from '@angular/router';
import {YouTubeService} from '../../google/you-tube.service';
import {JukeboxService} from '../jukebox/jukebox.service';

@Component({
    selector: 'app-collection',
    imports: [
        ReactiveFormsModule,
        FormsModule,
        RouterLink
    ],
    templateUrl: './collection.component.html',
    styleUrl: './collection.component.css',
    standalone: true,
})
export class CollectionComponent implements OnInit {

    private readonly discService = inject(DiscService);
    private readonly youTubeMappedDiscService = inject(YouTubeMappedDiscService);
    private readonly youTubeService = inject(YouTubeService);
    private readonly title = inject(Title);
    private readonly jukeboxService = inject(JukeboxService);
    protected readonly collection = injectCollection();
    protected readonly currentDisc = toSignal(this.jukeboxService.currentTrack.pipe(map(playedTrack => playedTrack?.disc)));
    discs: Signal<DiscInCollection[]>;

    // private readonly checkboxSelector: CheckboxSelector<Track>;

    constructor() {
        this.discs = toSignal(
            toObservable(this.collection).pipe(
                map(collection => this.findDiscs(collection))
            )
        );
        effect(() => {
            this.title.setTitle(this.collection().name);
        });
    }

    async ngOnInit() {
        hideLoader();
    }

    findDiscs(collection: Collection): DiscInCollection[] {
        return collection.discIds.map(discId => {
            const disc = this.discService.getDisc(discId);
            // TODO duplication avec DiscComponent
            const externalTracks = this.youTubeMappedDiscService.getExternalTracks(discId);
            return {
                collection,
                id: discId,
                disc,
                icon: this.youTubeService.getDiscImage(disc, externalTracks, 'icon', 'cover'),
                cover: this.youTubeService.getDiscImage(disc, externalTracks, 'cover', 'icon'),
            };
        });
    }

    /**
     * Création d'un nouveau disque à partir d'une vidéo ou d'une playlist YouTube
     * @param url URL de la vidéo/playlist, si vide alors, on demande à l'utilisateur
     * @param cb callback
     */
    async createNewDiscFromVideoOrPlaylist(url?: string, cb?: { (collection: Collection) }) {
        // TODO
    }

}

interface DiscInCollection {
    collection: Collection;
    id: string;
    disc: Disc;
    icon: URL;
}
