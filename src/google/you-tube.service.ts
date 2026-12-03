import {Injectable} from '@angular/core';
import {GoogleApiYouTubeVideoResource} from '../GoogleApiYouTubePatch';
import {HttpClient} from '@angular/common/http';
import {Disc} from '../refacto-2026/disc';
import {Track} from '../refacto-2026/track';
import {YouTubeTrack} from './youtube/track';

@Injectable({providedIn: 'root'})
export class YouTubeService {
    private loadPromise: Promise<void> | null = null;

    constructor(
        private readonly $http: HttpClient,
    ) {
    }

    public getVideo(videoId: string, GOOGLE_KEY: string): Promise<GoogleApiYouTubeVideoResource> {
        return new Promise((resolve, reject) => {
            // TODO : à mettre dans ytparser plutôt non ?
            this.$http.get<GoogleApiYouTubePageInfo<GoogleApiYouTubeVideoResource>>('https://www.googleapis.com/youtube/v3/videos', {
                params: {
                    key: GOOGLE_KEY,
                    part: 'snippet,contentDetails', // 'contentDetails', // contentDetails => durée
                    id: videoId,
                    maxResults: '1'
                }
            }).toPromise()
                // conversion success(data) -> then(res) {data = res.data}
                // conversion error(data) -> catch(res) {data = res.data}
                .then(res => {
                    // const data = res.data; // AngularJS
                    const data = res; // Angular5
                    if (!data.items || data.items.length !== 1) {
                        return reject(new Error('Items not found for videoId ' + videoId));
                    }
                    resolve(data.items[0]);
                }, resKO => {
                    reject(resKO.data);
                });
        });
    }

    public getPlaylistItems(playlistId: string, GOOGLE_KEY: string): Promise<GoogleApiYouTubePlaylistItemResource[]> {
        return new Promise((resolve, reject) => {
            // TODO : à mettre dans ytparser plutôt non ?
            this.$http.get<GoogleApiYouTubePaginationInfo<GoogleApiYouTubePlaylistItemResource>>(
                'https://www.googleapis.com/youtube/v3/playlistItems', {
                    params: {
                        key: GOOGLE_KEY,
                        part: 'snippet', // 'contentDetails',
                        playlistId: playlistId,
                        maxResults: '50' // TODO : YouTube n'autorise pas plus que 50
                    }
                }).toPromise()
                // conversion success(data) -> then(res) {data = res.data}
                .then(res => {
                    // const data: any = res.data; // AngularJS
                    const data = res; // Angular5
                    if (data.pageInfo && data.pageInfo.totalResults > data.pageInfo.resultsPerPage) {
                        return reject(new Error('Too much results (> 50)'));
                    }
                    // resolve(data); // AngularJS
                    resolve(data.items); // Angular5
                }, res => {
                    reject(res.data);
                });
        });
    }

    loadApi(): Promise<void> {
        // Déjà chargé globalement (ex: rechargé par une instance précédente)
        if ((<any>window).YT && (<any>window).YT.Player) {
            return Promise.resolve();
        }

        // Chargement déjà en cours : on retourne la MÊME promesse
        // pour TOUTES les instances de composants qui le demandent
        if (this.loadPromise) {
            return this.loadPromise;
        }

        this.loadPromise = new Promise<void>((resolve, reject) => {
            // Timeout de sécurité (ex: 10 secondes) pour éviter d'attendre indéfiniment
            const timeoutId = setTimeout(() => {
                this.loadPromise = null; // reset pour permettre une nouvelle tentative
                reject(new Error('Timeout: API YouTube non chargée après 10s'));
            }, 10000);

            // 3. This function creates an <iframe> (and YouTube player)
            //    after the API code downloads.
            // Appelé automatiquement par l'IFRAME YouTube.
            // Un seul enregistrement du callback global, quelle que soit
            // le nombre d'instances de composants qui ont demandé le chargement
            (<any>window).onYouTubeIframeAPIReady = () => {
                clearTimeout(timeoutId);
                resolve();
            };

            // 2. This code loads the IFrame Player API code asynchronously.
            const tag = document.createElement('script');
            tag.src = 'https://www.youtube.com/iframe_api';
            tag.onerror = () => {
                clearTimeout(timeoutId);
                this.loadPromise = null;
                reject(new Error('Impossible de charger le script YouTube'));
            };

            const firstScriptTag = document.getElementsByTagName('script')[0];
            firstScriptTag.parentNode?.insertBefore(tag, firstScriptTag);
        });

        return this.loadPromise;
    }

    // TODO cache ou service avec cache
    getDiscImage(disc: Disc, externalTracks: YouTubeTrack[], field: keyof Disc, otherField?: keyof Disc): URL | undefined {
        const discImage = disc[field];
        if (discImage) {
            return discImage as URL; // TODO typage ?
        }

        const firstExternalTrackWithImage = externalTracks
            .filter(Boolean) // TODO ce n'est pas normal qu'un disque sans mapping renvoie un tableau avec des éléments non définis
            .find(track => track[field]);
        const firstExternalTrackImage = firstExternalTrackWithImage[field];
        if (firstExternalTrackImage) {
            return firstExternalTrackImage;
        }

        if (otherField) {
            return this.getDiscImage(disc, externalTracks, otherField);
        }

        return undefined; // TODO renvoyer une image par défaut
    }

}
